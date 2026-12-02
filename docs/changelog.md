# Changelog

## 2026-12-01 — Repository scaffold and Phase 1 spec

- Built this folder to mirror EcoMini_AutoCloser: AGENTS, README, claude and
  grok mailboxes, prompt inbox, `.claude/` agent contracts, `.pipeline/`
  handoffs, docs, scripts, workflows.
- Baselined live workflow `NuDkkcjDEZjcYDW7` (8 nodes, one group, inactive,
  `executionOrder: v1`) into
  `workflows/Smart Automations Business Contact Scraper.json` with credential
  IDs stripped.
- Confirmed Sheet `Crawl4AI Business Contacts`: `sources` holds 10 active
  directory URLs, `business_contacts` is header-only with zero records.
- Created Drive subfolders `00_Admin_and_Logs` through
  `05_Campaigns_and_Reports` inside the project folder.
- Wrote `docs/phase1_spec.md` (run logging, per-run idempotency, challenge
  and dead-source handling, bounded test discipline). No live change, no
  activation, no execution.

## 2026-12-01 — Deterministic multi-source extraction, run logging, dedupe

Live workflow `NuDkkcjDEZjcYDW7`, version `358c4909-636b-488c-93c4-278e541cd264`.
No activation, no schedule.

### What changed on the canvas

- `Extract Contacts` rewritten as a per-source deterministic parser. Strategies:
  `table` (markdown pipe tables), `numbered` (1. 2. list pages), `profile_links`
  (`[Name](profile-url)` cards), `headings`, plus `auto`. No model calls.
- Every source now emits exactly one summary row with a real status:
  `ok_contacts`, `ok_empty`, `challenged`, `crawl_failed`, `skipped_inactive`.
- `Filter Active Sources` rewritten: honours `limit_sources` and the new
  `source_filter`, carries run metadata, and emits a `_no_sources` sentinel
  instead of a placeholder row.
- Added `Has Valid Sources?` (IF). An empty registry now logs one
  `skipped_inactive` row and never crawls a placeholder.
- Removed `Tag Row Kind`; `Extract Contacts` connects straight to
  `Is Contact Row`, which routes contact rows to `Upsert Contact` and summary
  rows to `Append Run Log`.
- `Scrape Config` holds `crawl4aiUrl`, `sheetDocumentId`, `sourcesTabName`,
  `contactsTabName`, `run_id`, `run_started_at`, `limit_sources`,
  `source_filter`.
- Groups: `Setup & Source Registry` and `Crawl & Extract Contacts`.
  See `docs/node_groups.md` for why the branch nodes cannot be grouped.

### Sheet changes

- `sources` gained a `parser` column (F) with `auto`, `profile_links`, `table`,
  `numbered` per source.
- `sources` deactivated 7 sources proven unusable on 2026-12-01: ConnectNigeria
  (client-rendered), BusinessList Nigeria (Cloudflare JS challenge blocks
  Crawl4AI from the Contabo host), NGContacts (no contacts on the index),
  Nigeria Yellow Pages (403), Lagos Innovates, StartupMapHub, TechNaija.
  Reasons are appended to each `notes` cell.
- `business_contacts` gained a `record_key` column (T) so `Upsert Contact`
  can dedupe with `appendOrUpdate`.

### Evidence

- Execution `236`: guard fired correctly but every crawl failed with
  `URL parameter must be a string, got undefined`. Cause: rewriting
  `Scrape Config` had dropped `crawl4aiUrl`. Restored from execution `228`
  node output.
- Execution `237`: crawl reached BusinessList and returned
  `crawl_failed: Blocked by anti-bot protection: Cloudflare JS challenge`.
  Source deactivated.
- Execution `238`, bounded to one source via `source_filter=Lagos Chamber`:
  status `success` in 16s. `business_contacts` rows 2 to 16 are 15 LCCI
  members with real emails and phones, each with a `record_key`. `run_log`
  rows 8 and 9 record the run header and the per-source `ok_contacts`
  summary.
- Known data-quality gap: 8 of those 15 rows are named by member ID
  (`LCCI/2019/00002`) because the LCCI table leaves the business-name cell
  empty for those members. Not yet resolved.

### Open

- Multi-source attribution (per-iteration `$('Loop Over Sources')`) still
  needs one full run to confirm; execution `239` was started for that.
- `record_key` uses name plus first contact, so a company that changes email
  writes a second row.
- `appendOrUpdate` does one lookup per row; fine at LCCI scale, slow at
  thousands of rows.

## 2026-12-01 — Phase 2 architecture and outreach templates (docs only)

- Added `docs/phase2_architecture.md`: verdict on the five stage proposal,
  workflow map for W1 to W4, Sheets data model with `outreach_queue` and
  `config` tabs, deterministic fit rubric, enrichment limits, sending setup,
  gates, and a build order with acceptance tests. No live change.
- Added `docs/email_outreach_templates.md`: first touch, one follow-up,
  reply close-outs, subject lines, merge contract against `outreach_queue`,
  renderer rules, compliance, and the pre-send checklist.
- Both are design artefacts. Workflow remains 13 nodes, inactive, with no
  send node and no AI node.

## 2026-12-01 — Extractor v2, source expansion, scoring and drafts

Live workflow `NuDkkcjDEZjcYDW7` stays inactive. Two new manual-only
workflows added. No schedule, no sending, no AI call anywhere in the chain.

### Extractor v2 (`Extract Contacts`)

- LCCI tables have five cells per row with the member id first and no
  matching header cell, so the id was being stored as the business name.
  Names now shift to the first non-id cell, which recovers 11 PLC,
  1844 Solutions and the rest.
- `trimAddressTail` cuts street tails, contact-person fragments and
  digit-led address segments from names, which fixes the ELAN rows
  (`Metropolitan Motors Limited 1, Joel Ogunnaike Street GRA, Ikeja` to
  `Metropolitan Motors Limited`).
- Field contract unchanged: same 20 contact columns, same single summary
  row per source, same statuses. Verified on three LCCI pages before the
  full batch.

### Sources

- Seeded LCCI pages 2 to 13 (12 rows, `sources!A12:F23`). LCCI paginates at
  15 members per page and goes well past page 30, so this is a repeatable
  way to raise volume without adding new directories that need a new parser.

### Sheet structure

- New tabs: `config` (22 key/value rows), `demo_library` (7 columns),
  `outreach_queue` (17 columns).
- `business_contacts` gained `lifecycle_status`, `name_quality`, `fit_score`,
  `score_band`, `score_reasons`, `verify_status`, `enrich_status` in
  `U1:AA1`. Existing 20 columns untouched and in order.
- The MCP cell writer rejects every write call, so Sheet writes go through
  n8n HTTP nodes using the existing Google Sheets OAuth credential.

### New workflows

- `Smart Automations Sheet Setup` (`I7m34OLoZ9fSSnTY`), 6 nodes, manual,
  inactive after use. Seeds sources, writes config and the new headers.
- `Smart Automations Lead Scoring and Drafts` (`pOZL8OwnGnNZSlWl`), 7 nodes,
  manual, inactive. Deterministic fit scoring into `business_contacts` and
  plain-text draft generation into `outreach_queue`. Kill switch honoured
  from `config.kill_switch`.

### Docs

- `docs/phase2_architecture.md`, `docs/email_outreach_templates.md`.
- Drive: `04_Video_and_Audio/Automation Demos/` created for demo video
  files, named `<project-slug>_<yyyymmdd>_<n>s.mp4`, indexed by the
  `demo_library` tab.

### Verified this session (executions)

| Exec | Workflow | Result |
|---|---|---|
| 255 | Sheet Setup | sources appended (12 rows), config write failed on quote escaping |
| 257 | Sheet Setup | config, demo header, queue header written |
| 260 | Scraper | 3 LCCI pages bounded test, 45 contacts, member-id names fixed |
| 261 to 262 | Sheet Setup then Scraper | header extended to `AA`, full batch over 14 sources in 2m12s |
| 263 to 266 | Scoring and Drafts | drafts written, then rewritten as copy v2 and v2.1 |

Final state of `outreach_queue`: 48 drafts, `outreach_status=draft_ready`.
Each has a title-cased company, a real category line, one of two pain
sentences, one of three observation frames, and the demo ask. Two ELAN rows
carried address tails and were removed; they re-enter only if scoring runs
again before ELAN is re-crawled with extractor v2 names.

### Known gaps

- `setNodeParameter` on a Code node's `jsCode` silently does not apply.
  Use `updateNodeParameters` with the full `jsCode` instead. Hit twice.
- Drive has no demo video yet, so drafts ask "Want me to send the 90 second
  demo?" with no link. `demo_library` is ready for the URL.
- 48 drafts, not 50. The two dropped rows were address-tail duplicates.
- Sending 48 cold emails in one day from a fresh mailbox will land in spam.
  Warm the sending domain and cap at 10 to 15 per day.

### Overnight additions

- Seeded LCCI pages 14 to 30 (17 rows) after pages 2 to 13 proved reliable, so the batch now covers 31 active sources.
- Config bumped: `w4_draft_cap_per_run=60`, `w2_batch_cap=400`, `template_version=v2.1`. Added `demo_url` and `twenty_base_url` keys.
- New workflow `Smart Automations Twenty Sync` (`tpYqbhWtE1alzFcQ`), 6 nodes, inactive, placeholder only. Creates a Twenty company then person for approved queue rows, capped at 10 per run, guarded by `config.twenty_base_url` and the kill switch.
- Added `docs/handoff_morning.md`, `docs/crm_twenty_integration.md`, `docs/live_state.md`.

### End of session

- `outreach_queue` holds 48 drafts. Scoring execution 271 was queued behind
  crawl 268 and left to finish; cap is 60 so a morning re-run fills the queue
  from the wider contact pool.
- Execution 268 (full batch over 31 sources) failed at `Append Run Log`:
  `Quota exceeded for quota metric 'Read requests', limit 60 per minute per
  user` on sheets.googleapis.com. Cause is structural, not a slow crawler:
  `appendOrUpdate` reads per row, and scoring was reading the whole sheet in
  parallel. Pages 14 to 26 never landed. Fix is batched writes, tracked as
  the top open task.
- Scoring filled the queue to the 60 cap after the crawl stopped.

## 2026-12-02, outreach email template and sender canvas

### Design source

- `templates/outreach_email.html` is the one design source. Warm paper
  background, white card, single deep green accent, thin rules. No images, so
  nothing to block and no attachment weight.
- `templates/render.js` renders a lead into `{subject, html, text, skip}`. It
  returns plain text as well as HTML, because the plain text part is what
  avoids a spam score and what a reply-only mailbox still shows.
- `templates/preview.js` renders three local previews. Screenshots at desktop
  and 390px are in `docs/assets/`.

### Sender canvas

- New workflow `Smart Automations Outreach Sender` (`KaciGY89MJh6OJlX`), 8
  nodes, inactive, never published.
  `Start Sender` and `Sender Test Hook` feed `Read Config` (Sheet `config`
  tab), then `Read Twenty People` (Twenty GraphQL), then
  `Render Outreach Email`, then `Gate Send Enabled`. True goes to
  `Send Via Gmail`, false goes to `Preview Only`.
- `templates/build_node.js` generates the Code node from `render.js` plus the
  HTML template, so the design is edited in one place. `templates/renderer_node.js`
  is the generated artifact.
- `scripts/make_sender_snapshot.js` writes `workflows/Smart Automations Outreach Sender.json`.

### Run evidence

- Execution 307, live read: config and 5 Twenty people returned, all 5 skipped
  with reason `twenty sample data, never send`.
- Execution 309, pinned input with one synthetic lead: status `ready`,
  `send_allowed` false, `hold_reason` `w4_send_enabled is false`, full HTML and
  text produced, routed to `Preview Only`. Gmail was never called.
- Bug caught by 309: the ask line rendered empty because the code read
  `config.task` while the sheet key is `ask`. Fixed in the generator, then
  reposted. A second pinned run confirmed the question renders.

### Twenty holds no real leads

`totalCount` is 5, and they are the default sample workspace: Ivan Zhao,
Dario Amodei, Brian Chesky, Dylan Field, Patrick Collison on notion.com,
anthropic.com, airbnb.com, figma.com and stripe.com. Those are real strangers'
work addresses. The renderer hard-blocks all five domains before rendering,
so no template change can ever mail them. Real leads are in the Sheet, in
`business_contacts` and `outreach_queue`.
