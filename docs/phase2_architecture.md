# Phase 2 Architecture: from 25 scraped contacts to qualified outreach

**Status:** Design only. No live change authorized. No n8n edits, no Sheet edits, no activations.
**Date:** 2026-12-01
**Baseline:** Workflow `NuDkkcjDEZjcYDW7`, 13 nodes, INACTIVE, manual trigger only. Sheet `Crawl4AI Business Contacts` (`1WZfd5l8_9zkNHS-MSE7RBPxbUsLciR0GJZ6FRz7JK8E`): tabs `sources`, `business_contacts` (20 columns ending in `record_key`), `run_log`. Proven yield: LCCI 15 rows, ELAN 10 rows. 2 working sources out of 10.
**Rule that survives all of Phase 2:** the crawl workflow stays deterministic and AI free. No LLM node inside it, ever.

## 1. Verdict on the 5-stage proposal

| Stage as proposed | Verdict | Reason |
|---|---|---|
| Stage 1: multi-source discovery and crawl | Keep, narrowed | The problem is yield, not source count. 2 of 10 sources work. Adding more untested sources repeats the current failure pattern (Cloudflare, client rendered pages, junk rows). The smallest version that earns its keep: fix the 2 working parsers, vet 2 to 3 replacement sources by hand, then stop. |
| Stage 2: deep website and footprint enrichment (/about, /team, /projects, /contact) | Merge and shrink | Crawling 4 subpages for every raw contact is over engineering at 25 leads. Most raw rows will never qualify. Shrink to: homepage plus /contact, only for leads that already passed deterministic scoring, capped at 2 pages per domain. Defer /team and /projects until reply data shows they change outcomes. |
| Stage 3: LLM structuring and fit scoring | Keep, split in two | Underspecified as proposed (no rubric, no schema, no cost cap). Split into 3a deterministic scoring in Code (free, always runs) and 3b LLM judgment calls only (capped, downstream workflow). Archive poor fits before any enrichment spend. This is the highest value stage and should be built first after Stage 1 yield is proven. |
| Stage 4: decision maker, email enrichment, verification | Mostly defer | This is where the proposal is most dangerous. Decision maker names, LinkedIn profiles, and deliverability verification are the exact point where public source rules break and costs start. Defer LinkedIn entirely (login wall, against public source rule). Defer paid verifiers. Build only: contact page role extraction plus syntax, MX, and disposable domain checks, all free and local. |
| Stage 5: review gate, cold email dispatch, cadence, CRM handoff | Keep the gate, defer the machine | A human review gate is required and should be built now (it is cheap: a Sheet tab plus a status column). Automated dispatch, follow up cadence, and CRM handoff are deferred until at least 100 qualified leads exist and the first 50 first touch emails have been sent by hand. Building sending automation for 25 leads is premature. |

What I would not build in Phase 2: LinkedIn enrichment, paid email verification, automated follow up sequences, a CRM migration, pagination across all directories, stealth browser infrastructure to beat Cloudflare, or any new schedule trigger on the crawl workflow. Each of these costs money or risk and none of them is justified before Stage 1 produces 100 plus clean rows from 4 plus working sources.

## 2. Target architecture: four small workflows, not one monolith

The live crawl workflow (`W1`) is untouched except for parser fixes. Every new stage is a separate workflow so a failure in scoring, enrichment, or outreach can never break extraction, and so AI nodes never share a canvas with the deterministic crawl loop.

### Workflow map

```
W1 CRAWL (exists, deterministic, manual) 
  sources -> Crawl4AI -> Extract Contacts -> business_contacts (status=new) -> run_log

W2 SCORE (new, manual, deterministic first + capped LLM)
  business_contacts where status=new -> Code score -> leads with fit_score and band
  -> poor fits archived in place, no further spend

W3 ENRICH (new, manual, qualified only, bounded)
  leads where band=qualified -> homepage + /contact crawl -> Code extract
  -> syntax/MX/disposable checks -> outreach_queue rows (status=enriched)

W4 OUTREACH (new, deferred build, manual approval only)
  outreach_queue where status=approved -> generate draft -> human sends by hand (Phase 2a)
  -> automated send only in Phase 2b after 50 manual sends prove the copy
```

| Workflow | Purpose | Trigger |
|---|---|---|
| W1 Crawl | Fetch active sources, deterministic extract, upsert contacts, log run | Manual Trigger only. No schedule without explicit approval. |
| W2 Score | Deterministic fit score every new row; LLM pass only for ambiguous rows | Manual Trigger, run by operator after each crawl. Reads `business_contacts` where `lifecycle_status=new`. |
| W3 Enrich | Fetch up to 2 public pages per qualified domain, extract role and contact facts, run local verification | Manual Trigger, run by operator on qualified rows only. Hard cap per run (default 10 domains). |
| W4 Outreach | Hold drafts, record approval, send first touch, stop on reply | Manual Trigger in Phase 2a (draft generation only, human sends). No auto send node is added until Phase 2b gates pass. |

### W1 Crawl: node level design (changes only, rest stays)

W1 keeps its current 13 nodes. Phase 2 authorizes only these bounded changes:

1. `Extract Contacts` (Code): fix two known gaps. Strip address tails from ELAN names (text after last comma plus city pattern goes to a location hint, not the name). Flag LCCI member ID names (`LCCI/2019/00002` pattern) with `name_quality=member_id` instead of pretending the ID is a business name.
2. `Upsert Contact` (Google Sheets, `appendOrUpdate` on `record_key`): add `lifecycle_status` (default `new`) and `name_quality` to the column map. No other mapping changes.
3. `Read Sources Sheet` plus `Filter Active Sources`: no logic change. New sources are added only through the vetting protocol in section 8.

Data contract out of W1 (per contact row, unchanged plus two fields): all 20 current columns plus `lifecycle_status` (`new` on insert, never overwritten on update) and `name_quality` (`clean`, `member_id`, `address_tail`, `weak`).

Error behavior: unchanged. Crawl failures log `crawl_failed` or `challenged` summaries and the loop continues. A Sheets write failure aborts loudly.

Cost per 100 leads: zero marginal cost. VPS and Sheets API only.

### W2 Score: node level design

Purpose: turn raw rows into scored leads without spending on enrichment for poor fits.

Nodes:

1. `Start Scoring` (Manual Trigger).
2. `Load Config` (Set): `sheetDocumentId`, `contactsTabName`, `batch_cap` (default 100), `llm_enabled` (default false until approved), `llm_cap_per_run` (default 20).
3. `Read New Rows` (Google Sheets, read): range over `business_contacts`, filter in Code to `lifecycle_status=new`, slice to `batch_cap`.
4. `Deterministic Score` (Code): applies the rubric in section 4. Emits `fit_score` (0 to 100), `score_band` (`A`, `B`, `C`, `D`), `score_reasons` (short code list, e.g. `has_domain_email,has_mobile,sector_match`), and `needs_llm` (true only for ambiguous category or capacity signals).
5. `Needs LLM?` (IF): `needs_llm == true AND llm_enabled == true AND band in (B, C)`. Band A never calls the LLM (already qualified). Band D never calls the LLM (already archived). This is the cost control.
6. `LLM Judge` (OpenAI or Anthropic chat model node, downstream workflow only): strict JSON output, schema in section 4. One call per row, capped by `llm_cap_per_run`. On any error or timeout, the row keeps its deterministic score and `llm_status=skipped_error`. The workflow never fails the batch for one LLM failure.
7. `Write Scores` (Google Sheets, update by `record_key`): writes `fit_score`, `score_band`, `score_reasons`, `llm_status`, and moves `lifecycle_status` from `new` to `scored`, `qualified` (bands A and B), or `archived_poor_fit` (band D). Band C stays `scored` for operator review.
8. `Append Score Log` (Google Sheets, append to `run_log`): one row per W2 run with counts per band and LLM calls used.

Data contract in: `record_key`, `company_or_product_name`, `entity_type`, `business_category`, contact columns, `source_name`, `name_quality`.
Data contract out: same row plus `fit_score`, `score_band`, `score_reasons`, `llm_status` (`not_needed`, `done`, `skipped_cap`, `skipped_error`).

Error behavior: LLM down means deterministic scores stand and the run log records `llm_status=skipped_error` for affected rows. Sheets update failure aborts with the execution ID reported; no partial band moves are retried blindly.

Cost per 100 leads: deterministic pass is free. LLM pass at current small model pricing is roughly 0.50 to 2.00 USD per 100 rows if every ambiguous row is judged; with the band gate above, typical spend is 20 to 40 calls per 100 rows, under 1.00 USD. Hard cap in config prevents overruns.

### W3 Enrich: node level design

Purpose: add public contact facts for qualified leads only.

Nodes:

1. `Start Enrichment` (Manual Trigger).
2. `Load Enrich Config` (Set): `sheetDocumentId`, `domain_cap_per_run` (default 10), `pages_per_domain` (fixed 2: homepage and /contact), `http_timeout` (30s), `allowed_hosts` (derived from the lead website column, no new discovery).
3. `Read Qualified` (Google Sheets, read): rows where `lifecycle_status=qualified` and `enrich_status` is empty, sliced to `domain_cap_per_run`.
4. `Loop Domains` (SplitInBatches, batch size 1).
5. `Fetch Homepage` (HTTP Request, GET, 30s timeout, 1 retry, `continueRegularOutput`): only the URL already stored on the lead row. No search engine, no new domain discovery.
6. `Fetch Contact Page` (HTTP Request, GET, same policy): `website + /contact`. If homepage had a contact anchor pointing elsewhere on the same host, that URL may substitute. Cross host links are never followed.
7. `Extract Enrichment` (Code, deterministic): regex for public role titles (Managing Director, CEO, Founder, Sales, Admin), public emails and phones on those two pages, WhatsApp link (`wa.me`) if publicly linked. Drops anything behind a login or form. Emits `decision_maker_role`, `public_email_2`, `public_phone_2`, `whatsapp_url`, `enrich_sources` (the two URLs fetched).
8. `Local Verify` (Code): syntax check, MX lookup via DNS (no SMTP handshake, no RCPT probing), disposable domain list match, role address flag (`info@`, `sales@` noted as role based, not penalized at this scale). Emits `verify_status` (`ok`, `risky`, `bad_syntax`, `disposable`, `no_mx`).
9. `Write Enrichment` (Google Sheets, update by `record_key`): writes enrichment columns, sets `enrich_status`, moves `lifecycle_status` to `enriched` (verify `ok` or `risky`) or `archived_unverifiable` (verify `bad_syntax`, `disposable`, `no_mx` with no other contact).
10. `Append Enrich Log` (Google Sheets, append to `run_log`).

Data contract in: `record_key`, website URL, existing contact columns.
Data contract out: plus `decision_maker_role`, `public_email_2`, `public_phone_2`, `whatsapp_url`, `verify_status`, `enrich_status`, `enrich_sources`.

Error behavior: one dead domain logs and continues. No retries beyond 1. No fallback to search engines or social scraping.

Cost per 100 leads: zero marginal cost (local Code plus DNS). Paid verification is explicitly deferred.

### W4 Outreach: node level design (Phase 2a: drafts and approval only)

Purpose: hold first touch drafts where a human approves or rejects each one. No automatic sending in Phase 2a.

Nodes:

1. `Start Outreach Prep` (Manual Trigger).
2. `Read Enriched` (Google Sheets, read): rows where `lifecycle_status=enriched` and `outreach_status` is empty, cap 20 per run.
3. `Draft First Touch` (Code template, no LLM in 2a): fills a short template with business name, observed footprint (source directory, sector, one public fact from enrichment), and a plain ask. Template lives in Drive `02_Copy_and_Templates/`, not hardcoded in the node, so copy edits do not require workflow edits.
4. `Write Drafts` (Google Sheets, update): writes `draft_subject`, `draft_body`, sets `outreach_status=draft_ready`. Moves nothing to queued until a human acts.
5. Approval happens in the Sheet (section 6), not in n8n. The operator sets `outreach_status` to `approved` or `rejected`. Sending in Phase 2a is manual (copy from Sheet, send from the operator mailbox). Phase 2b adds a send node only after the gates in section 7 pass.

Data contract out: `draft_subject`, `draft_body`, `outreach_status` (`draft_ready`, `approved`, `rejected`, `sent`, `replied`, `bounced`, `unsubscribed`).

Cost per 100 leads in 2a: zero. LLM drafted variants are deferred to 2b and capped the same way as W2.

## 3. Data model: Sheets stays, with additive columns and one new queue tab

Sheets is the correct store at this scale. Hundreds of rows, one operator, batch manual runs: Sheets gives free review UI, filtering, and approval without building anything. Move off Sheets only when one of these is true: over 10,000 contact rows, concurrent writers colliding on `appendOrUpdate`, or formula and lookup latency blocking runs. None of those is near. Recommendation: stay on Sheets through all of Phase 2.

### Tabs

| Tab | Source of truth for | Key | Who writes |
|---|---|---|---|
| `sources` | Which directories are crawled | `url` | Human only. Protected. Tests never wipe it. W1 reads it. |
| `business_contacts` | Every extracted entity and its lifecycle state | `record_key` | W1 inserts (status `new`). W2 scores. W3 enriches. Human may correct names and categories. |
| `outreach_queue` | Draft, approval, send, and reply state per lead | `record_key` | W4 writes drafts. Human approves or rejects. Send step (2b) writes send state. Reply monitor writes reply state. |
| `run_log` | What every run of every workflow did | `run_id` | All workflows append. Nobody updates or deletes. |
| `config` (new, small) | Caps, kill switch, template version | `key` | Human only. Workflows read it each run. |

`business_contacts` keeps its 20 columns in order. New columns are appended, never inserted in the middle:

`lifecycle_status`, `name_quality`, `fit_score`, `score_band`, `score_reasons`, `llm_status`, `decision_maker_role`, `public_email_2`, `public_phone_2`, `whatsapp_url`, `verify_status`, `enrich_status`, `enrich_sources`

`outreach_queue` columns: `record_key`, `company_or_product_name`, `best_email`, `best_phone`, `fit_score`, `score_band`, `verify_status`, `draft_subject`, `draft_body`, `template_version`, `outreach_status`, `approved_by`, `approved_at`, `sent_at`, `send_message_id`, `reply_status`, `notes`

`config` rows (key/value): `kill_switch` (`off` or `stop_all`), `w2_batch_cap`, `w2_llm_enabled`, `w2_llm_cap_per_run`, `w3_domain_cap_per_run`, `w4_send_enabled` (stays `false` through 2a), `w4_daily_send_cap`, `template_version`.

### Lifecycle status enum and who may move a row

`business_contacts.lifecycle_status`:

| Status | Meaning | Set by |
|---|---|---|
| `new` | Extracted, not yet scored | W1 on insert only. Never overwritten on upsert. |
| `scored` | Deterministic score written, band C awaiting operator call | W2 |
| `qualified` | Bands A and B, eligible for enrichment | W2 |
| `enriched` | Enrichment attempted, verifiable contact present | W3 |
| `archived_poor_fit` | Band D, no further spend | W2, or human |
| `archived_unverifiable` | No usable contact after enrichment | W3, or human |
| `archived_duplicate` | Human judged duplicate across different record keys | Human only |

`outreach_queue.outreach_status`:

| Status | Meaning | Set by |
|---|---|---|
| `draft_ready` | Draft written, awaiting review | W4 |
| `approved` | Human approved for sending | Human only |
| `rejected` | Human rejected, with reason in `notes` | Human only |
| `sent` | First touch sent | Send step (manual log in 2a, node in 2b) |
| `replied` | Any reply detected | Reply monitor or human |
| `bounced` | Hard bounce recorded | Bounce handling (2b) or human |
| `unsubscribed` | Opt out recorded, never contact again | Human or opt out handler, terminal |

Rules: workflows never move a row backward. Only a human may move `rejected` back to `draft_ready` (after copy fix) or mark `archived_duplicate`. `replied` and `unsubscribed` are terminal for automation; no workflow may send to them again.

## 4. Fit scoring rubric

Target: Nigerian SMEs and mid market firms likely to buy automation or operational help from a one person consultancy. Signals must come from data W1 and W2 actually hold, not from data we wish we had.

### Deterministic rubric (Code node, no LLM, always runs)

Total 100 points. Each rule is a plain check on stored fields.

| Signal | Points | Rule |
|---|---|---|
| Reachable email | 30 | 30 for a domain email (name@companydomain) on the row or enrichment; 20 for any other syntactically valid email; 0 for none. Role addresses (`info@`, `hello@`, `sales@`) get full points at this scale; penalizing them loses real SME leads. |
| Reachable phone | 20 | 20 for a valid Nigerian mobile (`+234` or `0` plus 10 digits, valid prefixes); 10 for landline shape; 0 for none. |
| Website present | 15 | 15 if a company website URL is stored and starts with http; 0 otherwise. Social only scores 5. |
| Sector fit | 15 | 15 if `business_category` matches the priority list below; 7 if `General Business` with a sector keyword in the name; 0 for known poor fit sectors. |
| Name quality | 10 | 10 for `clean`; 4 for `address_tail` (fixable); 0 for `member_id` or `weak` (needs human correction before outreach). |
| Entity type | 5 | 5 for Company; 2 for Product or unknown. Outreach targets firms, not product listings. |
| Source trust | 5 | 5 for LCCI and ELAN (proven parsers); 3 for any source with 2 plus clean runs; 0 for a source on its first run. |

Priority sectors (15 points): professional services, technology and IT, manufacturing, logistics and trade, hospitality, healthcare, education, energy and solar, real estate, financial services. Poor fit (0 points, flag for review): listings that are clearly job posts, events, or products rather than firms; rows with no name after cleaning.

### Score bands and triggers

| Band | Range | Trigger |
|---|---|---|
| A | 75 to 100 | Auto `qualified`. Eligible for W3 enrichment immediately. |
| B | 55 to 74 | `qualified`, but enrichment cap applies first to A rows. |
| C | 35 to 54 | Stays `scored`. Operator reviews by hand; may promote to `qualified` or archive. Never auto enriched. |
| D | 0 to 34 | `archived_poor_fit`. No enrichment, no draft, no further spend. |

Calibration note: with current data, an LCCI row with domain email, mobile, and website should land in A. An ELAN row with Gmail plus phone and no website should land in B. A 9ja style junk row with no contact should land in D. If the first scored batch disagrees with hand judgment on more than 1 in 5 rows, retune the weights before building anything else.

### LLM judgment calls only (capped)

The LLM never rescores from scratch. It receives the deterministic score plus the raw fields and answers only these questions as strict JSON:

```json
{
  "category_fix": "suggested business_category or null",
  "capacity_signal": "none | weak | solid",
  "capacity_evidence": "short quote from the stored text or empty",
  "role_guess": "owner | manager | staff | unknown",
  "band_adjust": "up | same | down",
  "reason": "one sentence"
}
```

Rules: `band_adjust=up` moves a row at most one band and never from D to B in one step. `category_fix` is a suggestion written to a review column; it does not overwrite `business_category` without human approval. Max input is the stored row text (no fresh crawling inside the LLM call). Hard cap: `llm_cap_per_run` rows per W2 run (default 20), and a monthly spend ceiling recorded in `config` (default 10 USD; the run log carries cumulative LLM calls so the operator can see the burn rate).

## 5. Enrichment and verification rules, with technical enforcement

### Allowed

1. Fetching the company homepage and one contact page whose URLs are already stored on the lead row, or `website + /contact` on the same host.
2. Extracting publicly displayed business emails, phones, WhatsApp links, office addresses, and role titles from those pages.
3. Directory data already collected by W1.
4. Local verification: syntax check, DNS MX lookup, disposable domain list match, role address labeling.

### Banned

1. Any login, session cookie, paywall bypass, or CAPTCHA solving service.
2. LinkedIn, Facebook, or any profile that requires authentication, plus any scraping of personal (non business) emails or phones.
3. Purchased lists or third party data appends.
4. SMTP inbox probing: no `RCPT TO` checks, no catch all pings, no seed list sends to test deliverability. These burn sender reputation and look like abuse from a small VPS host.
5. Any automated contacting (email, form fill, WhatsApp message) from an enrichment workflow.
6. Following links off the company host during enrichment (no search results, no social profiles, no aggregator rabbit holes).

### Technical enforcement (not policy text)

1. W3 has no credential except Google Sheets and plain HTTP. No LinkedIn, no verifier API, no mailbox credential is attached to W3, so the workflow cannot call what it cannot reach.
2. `Fetch Contact Page` (HTTP Request) pins the host: a Code node before it compares the target host to the stored website host and aborts the item on mismatch. Cross host fetches are impossible by construction, not by instruction.
3. The enrichment Code node drops any page containing login, paywall, or challenge markers (same marker list style as W1 `challenged` detection) and records `enrich_status=blocked_page` instead of extracting.
4. `Local Verify` uses DNS MX only. There is no SMTP node in W3. A reviewer can confirm this by reading the workflow JSON: if no SMTP, IMAP, or verifier credential exists, probing cannot happen.
5. `record_key` and `lifecycle_status` transitions are the only write paths, both by `record_key` match. W3 cannot create new contact rows and cannot touch `sources`.
6. Per run caps (`domain_cap_per_run` default 10, `pages_per_domain` fixed 2) bound both load and blast radius.

## 6. Sending and follow up design, including warmup and caps

Phase 2a (now): manual sending. Phase 2b (later, gated): assisted sending. Do not skip 2a.

### The concrete recommendation for a one person operation

1. Sending identity: a separate sending domain, not the main business domain and not a subdomain of it. Example pattern: if the brand lives on `smartautomations.ng`, send from `smartautomationsmail.com` or similar, with the brand name in the signature. Reason: cold outreach burns reputation; a subdomain shares enough reputation with the root to put the main mailbox at risk, while a separate domain isolates it. Cost is one cheap domain registration per year.
2. Provider class in 2a: the operator's existing Google Workspace mailbox, manual sends only, max 10 to 15 per day. No bulk tool yet. This proves copy and targeting before spending on infrastructure.
3. Provider class in 2b (only after 50 manual sends and a reply rate review): a dedicated cold email tool in the Instantly or Smartlead class, or a second Workspace on the sending domain with API sends from n8n. Either way the sending domain stays separate from the main brand domain.
4. Authentication before any 2b send: SPF, DKIM, and DMARC (`p=quarantine` minimum) on the sending domain, plus a custom tracking domain if open tracking is used. No authentication means no sending node gets built. This is a build gate, not a suggestion.
5. Warmup: 2 to 4 weeks on the sending domain before any campaign, ramping from 5 to 10 per day to the cap below. New domains that send 100 on day one get throttled or burned. There is no shortcut.
6. Daily caps (2b): 20 to 30 first touch sends per day, max 100 per week, one active campaign at a time. Follow ups count toward the same cap.

| Item | 2a value (now) | 2b value (gated) |
|---|---|---|
| Sending domain | Main mailbox, manual | Separate sending domain, authenticated |
| Daily first touch cap | 10 to 15 | 20 to 30 |
| Follow ups | Manual, max 1 | Max 1 automated, then human |
| Warmup | Not applicable | 2 to 4 weeks ramp |
| Auth | Existing mailbox auth | SPF plus DKIM plus DMARC enforced |

### Copy approach

First touch is short, specific, and grounded in one observed footprint: the directory where the business was found, its sector, and one public fact from enrichment (e.g. a contact page, a service line, a location). Template structure: one line of proof the sender looked, one line linking an operational pain to the offer, one low friction ask (a 15 minute call or a yes to receive a one page note). No attachments on first touch. No links except an optional plain URL signature. Follow up (one only): a two line bump referencing the first note, sent 4 to 7 days later, then the lead rests unless they reply.

### Approval queue mechanics in n8n and Sheets

1. W4 writes drafts to `outreach_queue` with `outreach_status=draft_ready`. No send node exists in 2a, so approval is physically enforced: there is nothing to fire.
2. The operator reviews each draft row, edits copy in place if needed, and sets `approved` or `rejected` with a note. Only `approved` rows are eligible for any future send node.
3. In 2b, the send workflow reads `outreach_queue` where `outreach_status=approved`, sends one at a time with a wait between sends, writes `sent_at` and `send_message_id`, and moves the row to `sent`. It never reads `business_contacts` directly, so unapproved rows cannot leak into a send.
4. Reply stops the cadence immediately: a reply monitor (Gmail trigger on the sending mailbox, or a daily manual label check in 2a) matches by thread or by recipient address to `outreach_queue`, sets `replied`, and any pending follow up for that `record_key` is skipped by a pre send check (`outreach_status` must still be `sent`, never `replied`). In 2a this check is the operator glancing at the inbox before sending; in 2b it is an IF node that re reads the row right before sending.
5. `unsubscribed` and `replied` rows are excluded from every send query by filter, and a resend to either requires a human to change the status back with a written reason.

## 7. Gates, kill switch, failure modes

### Human approval gates (required, in order)

1. Gate 1 before W2 LLM spend: operator sets `w2_llm_enabled=true` in `config`. Default false. No LLM call can fire while false.
2. Gate 2 before any W3 run: operator confirms at least 4 working sources and 100 clean rows (section 8 evidence). Enrichment on 25 rows is allowed as a bounded test (cap 10) but full enrichment waits.
3. Gate 3 before any first send: operator approves each draft row individually in `outreach_queue`. No bulk approve.
4. Gate 4 before 2b automation: 50 manual sends logged, reply and bounce rates reviewed, sending domain authenticated, caps set. Only then is a send node added, and only after explicit approval.

### Kill switch

One cell: `config.kill_switch`. Every workflow reads it first. If the value is `stop_all`, each workflow writes a `killed` row to `run_log` and ends before any fetch, score, enrich, or send step. Additional layers: deactivating any workflow stops it entirely; pausing the sending tool or removing its credential stops 2b sends even if n8n is running. The Sheet cell is the fast path (seconds, no n8n login needed); deactivation is the certain path.

### Per run caps

| Workflow | Cap | Default | Behavior on hit |
|---|---|---|---|
| W1 | `limit_sources`, `source_filter` | Bounded tests only | Stops after N sources, logs the rest as skipped |
| W2 | `batch_cap`, `llm_cap_per_run` | 100 rows, 20 LLM calls | Scores the rest deterministically, marks `llm_status=skipped_cap` |
| W3 | `domain_cap_per_run` | 10 domains | Leaves the rest for the next run |
| W4 (2b) | `daily_send_cap` | 20 to 30 | Stops, logs `cap_reached`, resumes next day by hand |

### Failure modes (fail safe table)

| Failure | Safe behavior |
|---|---|
| Crawl4AI down | W1 logs `crawl_failed` per source, ends cleanly. W2 and W3 still work on stored rows. |
| Sheets API down or quota hit | Run aborts loudly with execution ID. No in memory state is treated as saved. Next run resumes by status filter (rows already moved stay moved). |
| LLM credential missing or call fails | W2 keeps deterministic scores, marks `skipped_error`, continues the batch. No row is left unscored. |
| Sending provider down (2b) | Send node errors on the current item, row stays `approved` (never marked `sent` without a message ID), run stops, operator investigates. |
| Reply monitor misses a reply | Pre send re read of `outreach_status` plus the daily manual inbox glance catch it. A reply that arrives mid batch stops that lead's follow up at the next check. |
| Operator error (wrong status set) | Status moves are append only in `run_log` via the log rows each workflow writes, so the history shows who moved what. Only a human can move backward, with a note. |

## 8. Build order with acceptance tests and evidence required

Rule: no stage starts until the previous stage produced its evidence. Evidence is a row count, an execution ID, or a Sheet state the operator can see, not a claim.

### Step 0: W1 parser fixes (first, small, bounded)

Build: ELAN address tail strip, LCCI member ID flag, two new columns (`lifecycle_status`, `name_quality`) appended to `business_contacts`, backfill existing 25 rows by hand or one bounded update run.

Acceptance: one source test per fixed parser (LCCI only, then ELAN only, `source_filter` set, `limit_sources=1`). Each run shows correct names or honest `member_id` flags, `lifecycle_status=new` on new rows, no duplicates on re run, `run_log` rows written. Evidence: execution IDs plus before and after row counts, recorded in `claude.md`.

### Step 1: prove Stage 1 yield (before anything else)

Build: vet 2 to 3 candidate replacement directories by hand (fetch one page each, inspect for server rendered names plus emails or phones). Add only sources that show real contact blocks in server HTML. Deactivate the rest with reasons in `notes`, as done before.

Acceptance: 4 plus working sources, 100 plus clean contact rows total, re run of all actives creates zero duplicates, `run_log` shows per source `ok_contacts` with counts. Evidence: source list, row count, one full bounded run execution ID. If this fails, stop. No scoring, no enrichment, no sending design gets built.

### Step 2: W2 deterministic scoring (highest value, free)

Build: `business_contacts` score columns, W2 workflow without the LLM node (`llm_enabled=false`), `config` tab with caps.

Acceptance: one W2 run over the 100 plus rows. Band distribution recorded. Hand check 20 rows across bands; fewer than 1 in 5 disagreements. All D rows archived, no enrichment attempted on them. Evidence: execution ID, band counts, the 20 row hand check notes.

### Step 3: W2 LLM pass (capped, only if Step 2 shows ambiguity)

Build: add the LLM node behind `llm_enabled` and `llm_cap_per_run`. Strict JSON schema only.

Acceptance: one run with cap 20. Every LLM row has valid JSON or `skipped_error`. No band moved more than one step. Spend logged and under the monthly ceiling. Evidence: execution ID, LLM calls used, sample of 5 LLM judgments with operator agree or disagree noted. If deterministic scores already separate well, skip this step entirely and keep `llm_enabled=false`.

### Step 4: W3 bounded enrichment test (qualified only)

Build: W3 with cap 10, 2 pages per domain, local verification only.

Acceptance: 10 qualified domains enriched. Each row shows the two fetched URLs, extracted facts or honest empties, and a verify status. Zero cross host fetches in the log. Zero login or paywall pages extracted (blocked pages logged as blocked). Evidence: execution ID, the 10 rows, operator review of fact accuracy.

### Step 5: review gate and manual outreach (2a)

Build: `outreach_queue` tab, W4 draft generation, one approved copy template in Drive `02_Copy_and_Templates/`.

Acceptance: 20 drafts generated, each reviewed by hand, each either approved or rejected with a reason. 50 manual sends logged over time with reply, bounce, and opt out columns filled. Evidence: queue state, send log, reply rate. This evidence is the entry ticket to any automation discussion.

### Step 6 (deferred): assisted sending (2b)

Not built until Step 5 evidence exists plus sending domain authentication (SPF, DKIM, DMARC verified), warmup completed, and explicit approval to add a send node. Acceptance for 2b is its own future spec; this document does not authorize it.

## 9. Risks and open decisions for Ayodele, each with a recommended default

| # | Decision | Options | Recommended default | Why |
|---|---|---|---|---|
| 1 | How many new sources to vet | 2 to 3, or 10 plus | 2 to 3, stop at 4 working total | Yield is the bottleneck, not coverage. Each dead source adds maintenance without leads. |
| 2 | Cloudflare blocked sources (BusinessList) | Stealth browser setup, or drop | Drop for Phase 2 | Stealth infrastructure on a small VPS is fragile and high maintenance. Replace with open directories instead. |
| 3 | `record_key` stability (email change creates a new row) | Keep name plus first contact, or move to content hash | Keep current key for Phase 2, add `archived_duplicate` for human merges | A hash change touches dedupe, upsert, and history. Not worth it at 100 rows; revisit past 1,000. |
| 4 | LCCI member ID names | Leave, or hand correct top leads | Hand correct only bands A and B; leave the rest archived | Correction effort follows value. Do not clean rows that will never be contacted. |
| 5 | LLM provider and model for W2 | Small cheap model, or skip LLM | Small cheap model, capped, or skip if Step 2 separates well | The deterministic rubric carries this project. The LLM is a tiebreaker, not the engine. |
| 6 | Paid email verification | Buy now, or local checks only | Local checks only (syntax, MX, disposable) | Paid verification pays off at volume with automated sending. At manual scale it is spend without return. |
| 7 | LinkedIn enrichment | Build, or drop | Drop | Requires login, breaks the public source rule, and needs maintenance. Company contact pages give enough for first touch. |
| 8 | Sending domain | Subdomain of brand, or separate domain | Separate sending domain | Isolates reputation risk from the main brand mailbox. Cheap insurance. |
| 9 | When to automate sending | Now, after 50 manual sends, or later | After 50 manual sends plus auth plus warmup | Copy and targeting are unproven. Automation now would scale untested copy to cold inboxes. |
| 10 | Store: Sheets or database | Stay on Sheets, or move to Postgres or Airtable | Stay on Sheets through Phase 2 | Move only past 10,000 rows or on concurrent write pain. A database adds ops load for a single operator with no payoff yet. |
| 11 | Schedule triggers | Add now, or stay manual | Stay manual through Phase 2a | Every workflow runs by hand until yield, scoring, and copy are proven. Schedules come with 2b, with explicit approval. |

**Bottom line:** fix the two working parsers, prove 4 sources and 100 clean rows, score deterministically, enrich only qualified leads from their own public pages, review every draft by hand, and send the first 50 manually from the existing mailbox. Defer LinkedIn, paid verification, Cloudflare evasion, follow up automation, and any schedule trigger until the evidence earns them.
