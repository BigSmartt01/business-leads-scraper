# Claude working log

Durable record of live changes and their evidence. Architecture lives in
`docs/workflow_architecture.md`; the change narrative lives in
`docs/changelog.md`. This file answers "what was proven, on which run".

## Rules in force

- Live canvas is the runtime source of truth. Snapshot live into the repo;
  never re-import repo JSON over live unless Ayodele explicitly asks.
- `Extract Contacts` stays deterministic. No LLM in the scrape path.
- Public sources only. No logins, paywalls, private data, auto-contact.
- Bounded tests: one source first, then a small full run. Never poll a slow
  execution; report the execution ID and hand it to Ayodele.
- No activation, no schedule, no publish without explicit approval.
- `sources` tab is protected: tests append only their own rows and never wipe
  tabs.

## 2026-12-01 session

### Live changes

Workflow `NuDkkcjDEZjcYDW7`, currently 13 nodes:

`Start Scraper` to `Scrape Config` to `Read Sources Sheet` to
`Filter Active Sources`, which fans to `Append Run Started` (side branch) and
`Has Valid Sources?`; true to `Loop Over Sources`, false to `Append Run Log`.
Loop body: `Crawl Target Page` to `Normalize Markdown` to `Extract Contacts`
to `Is Contact Row`; true to `Upsert Contact`, false to `Append Run Log`;
both return to the loop.

`Scrape Config` fields: `crawl4aiUrl`, `sheetDocumentId`, `sourcesTabName`,
`contactsTabName`, `run_id`, `run_started_at`, `limit_sources`,
`source_filter`.

### Evidence

| Execution | Scope | Result |
|---|---|---|
| 228 | older baseline, ConnectNigeria | `ok_empty`, 0 contacts (source has no server-rendered contacts) |
| 236 | BusinessList | guard and logging correct, all crawls failed: `Scrape Config` rewrite had dropped `crawl4aiUrl` |
| 237 | BusinessList | `crawl_failed: Blocked by anti-bot protection: Cloudflare JS challenge` |
| 238 | LCCI only (`source_filter`) | success in 16s, `ok_contacts`, 15 rows with emails and phones in `business_contacts` |
| 239 | ELAN, LCCI, 9ja | success in 31s, per-source attribution correct (3 summary rows, correct URL and status each); LCCI re-ran and updated 15 rows in place instead of duplicating; ELAN `ok_empty`; 9ja produced 2 junk rows |
| 240 | ELAN only | success in 10s, `ok_contacts`, 10 vendors with emails and phones after `Normalize Markdown` stripped bold list markers |

`business_contacts` gained `record_key` (column T); `Upsert Contact` matches
on it, which is what kept execution 239 from duplicating the 15 LCCI rows.

### Source registry state (2026-12-01)

Active: LCCI (`table`, 13 rows: the index plus pages 2 to 13), ELAN
(`numbered`). Inactive with reasons in `notes`: ConnectNigeria, BusinessList
Nigeria (Cloudflare), NGContacts, 9jaDirectory (low-quality cards), Nigeria
Yellow Pages (403), Lagos Innovates, StartupMapHub, TechNaija.

### Known gaps

- The member-id name problem is fixed in extractor v2. The 15 pre-fix LCCI
  rows from the first run still sit in `business_contacts` with member-id
  names; they score as `archived_duplicate` and never reach the queue.
- Pre-fix ELAN rows keep address tails until ELAN is re-crawled.
- `record_key` is name plus first contact, so an email change creates a new
  row.
- `appendOrUpdate` does one lookup per row; fine now, slow at thousands.


## 2026-12-01 session: 50-lead push

Reached 48 review-ready drafts in `outreach_queue`.

What made volume possible: LCCI paginates at 15 members per page and runs
past page 30. Seeding pages 2 to 13 lifted the batch from 25 contacts to
roughly 200 without a new parser. The `table` strategy was picking cell 0 as
the name, which is the member id in those rows, so 8 of 15 early rows had no
usable company name. Fixing that (plus cutting address tails) recovered them.

Where the next hour of work should go, in order:

1. Re-crawl ELAN with extractor v2 and archive the pre-fix rows, so the two
   dropped address-tail names stop coming back.
2. Add a real second source. One directory is a single point of failure, and
   LCCI duplicates across pages are only stopped by `record_key`.
3. Wire `demo_library` into the draft renderer once the video lands. Drafts
   currently ask to send the demo without a link.
4. Only then think about automated sending. Nothing in this phase sends.

### Correction: quota, not crawl speed

Execution 268 died with a Sheets read-quota error (60 reads per minute per
user), not a slow crawler. `Upsert Contact` uses `appendOrUpdate`, which
reads once per row, so each 15-row page costs 15 reads; running scoring at
the same time added whole-sheet reads and pushed the project over the limit.
Never run scoring and a crawl concurrently. The durable fix is replacing the
per-row upsert with a batched write, which is now the top open task.

Queue ended the session at the 60 cap.

## Session log, 2026-12-02

### Outreach email template

`templates/outreach_email.html` holds the design: warm paper page, white
card at 600px, one deep green accent, hairline rules, no images. Restricted
on purpose. It reads like a plain letter, not a campaign.

`templates/render.js` is the renderer. `templates/build_node.js` combines the
two into `templates/renderer_node.js`, which is the exact code installed in
the n8n Code node. Edit the template or the renderer, run the build script,
then post the generated file to the canvas. Do not hand-edit the Code node in
the editor, it will silently drift.

Preview with `node templates/preview.js`. Screenshots in `docs/assets/`.

### Sender canvas

`Smart Automations Outreach Sender` (`KaciGY89MJh6OJlX`), 8 nodes, inactive.
Renders per lead and stops unless `w4_send_enabled` is true. Proved with
executions 307 and 309.

### The CRM does not hold leads yet

Twenty is running the default sample workspace: 5 people, 5 companies, all
demo rows on real corporate domains. The renderer blocks
notion.com, anthropic.com, airbnb.com, figma.com and stripe.com outright. The
real prospects are still in the Sheet, `business_contacts` and
`outreach_queue`.

So the honest next step is one of: point the sender at `outreach_queue`
instead of Twenty, or import the approved queue rows into Twenty first and
then send. Either way it is Ayodele's call, and neither happens without it.
