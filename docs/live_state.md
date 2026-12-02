# Live state, 2026-12-02

Read this before editing anything. The n8n canvas is the source of truth. This file records what it contains so the repo does not drift from it. The JSON in `workflows/` is a review snapshot, not a re-import source.

## Instance

Contabo VPS, one n8n instance, MCP server `n8n-contabo`, timezone `Africa/Lagos`.
Personal project `6axhe6NiXWWhDlxD`. Team projects are not licensed.

## Workflows

### 1. Smart Automations Business Contact Scraper

ID `NuDkkcjDEZjcYDW7`. 13 nodes. Inactive. `executionOrder: v1`, `availableInMCP: true`, `binaryMode: separate`.

Groups: `Setup & Source Registry`, `Crawl & Extract Contacts`.

Nodes in order:

| Node | Type | Role |
|---|---|---|
| Start Scraper | Manual Trigger | entry |
| Scrape Config | Set | `crawl4aiUrl`, `sheetDocumentId`, `sourcesTabName`, `contactsTabName`, `run_id`, `run_started_at`, `limit_sources`, `source_filter` |
| Get Sources | Google Sheets read | `sources` tab |
| Filter Active Sources | Code | honours `active`, `limit_sources`, `source_filter`, carries skipped count |
| Has Valid Sources? | If | empty registry guard |
| Append Run Started | Google Sheets append | `run_log` sentinel row |
| Loop Over Sources | Split In Batches | batch size 1 |
| Crawl Source | HTTP | `POST http://crawl4ai:11235/crawl`, header auth credential `Crawl4AI Local` |
| Normalize Markdown | Code | strips bold list markers before parsing |
| Extract Contacts | Code | **extractor v2**, deterministic, one summary row per source |
| Is Contact Row | If | routes on `_row_kind` |
| Upsert Contact | Google Sheets appendOrUpdate | `business_contacts` on `record_key` |
| Append Run Log | Google Sheets append | `run_log` per-source summary |

Credentials: `Crawl4AI Local` (`httpBackup` header auth, `bkSBEM4xFQf24Qec`), `Google Sheets account` (`googleSheetsOAuth2Api`, `vBYGqwZZrVR1UbAV`).

### 2. Smart Automations Sheet Setup

ID `I7m34OLoZ9fSSnTY`. 6 nodes. Inactive, one-off utility.
Trigger `Start Setup` > `Append Source Rows` (disabled after seeding) > `Write Config` > `Write Demo Header` > `Write Queue Header` > `Write Contact Score Header`. All HTTP nodes against Sheets API v4, all `executeOnce`.

### 3. Smart Automations Lead Scoring and Drafts

ID `pOZL8OwnGnNZSlWl`. 7 nodes. Inactive.
`Start Scoring` > `Read Config` > `Read Contacts` > `Score Contacts` > `Write Scores`, and `Score Contacts` > `Build Drafts` > `Write Drafts To Queue`.


### 4. Smart Automations Twenty Sync

ID `tpYqbhWtE1alzFcQ`. 6 nodes. Inactive. Placeholder only, never run.
`Start Twenty Sync` > `Read Config` > `Read Queue` > `Pick Approved` > `Create Company` > `Create Person`.
Reads `config.twenty_base_url` and the quality queue; processes at most 10 rows with `outreach_status=approved`. Needs a `Twenty API` Header Auth credential (Authorization: Bearer <token>) before it can run. It halts with a reason if the base URL is empty, the kill switch is on, or nothing is approved. Node bodies are unverified against the live Twenty version.

## Sheet `Crawl4AI Business Contacts`

ID `1WZfd5l8_9zkNHS-MSE7RBPxbUsLciR0GJZ6FRz7JK8E`.

| Tab | Columns | Notes |
|---|---|---|
| `sources` | A to F: `source_name`, `category`, `url`, `notes`, `active`, `parser` | protected, additive changes only |
| `business_contacts` | A to T original 20 columns, U to AA: `lifecycle_status`, `name_quality`, `fit_score`, `score_band`, `score_reasons`, `verify_status`, `enrich_status` | key `record_key` in column T |
| `run_log` | `run_id`, `run_started_at`, `source_name`, `source_url`, `status`, `contacts_found`, `error`, `workflow_execution_id` | append only |
| `config` | `key`, `value`, `notes`, 21 keys | human edits only |
| `demo_library` | `demo_key`, `project_name`, `file_name`, `drive_url`, `duration_s`, `status`, `added_at` | header only, no demo yet |
| `outreach_queue` | 17 columns, key `record_key` | holds the drafts |

## Config values currently set

`kill_switch=off`, `w2_batch_cap=200`, `w2_llm_enabled=false`, `w2_llm_cap_per_run=20`, `w3_domain_cap_per_run=10`, `w3_page_cap_per_domain=2`, `w4_draft_cap_per_run=50`, `w4_send_enabled=false`, `w4_daily_send_cap=15`, `template_version=v1`, `default_demo_key=lead-scraper-demo`, sender facts filled, `proof_line` and `booking_url` empty.

## Drift warning

`workflows/Smart Automations Business Contact Scraper.json` predates extractor v2. It still holds the v1 extractor code and the old `Scrape Config` defaults. Regenerate it with `scripts/snapshot_live.js` from a fresh `get_workflow_details` payload before trusting it. The node list, connections and credentials above are current.

## Twenty CRM, verified live on 2026-12-02

- Base URL `https://crm.62.171.144.94.sslip.io`, GraphQL at `POST /graphql`.
  Response headers show Caddy and Express, so this is a normal Twenty deploy.
- Credential `Twenty CRM API` (`zMCNlLildQRM8QYc`), type `httpHeaderAuth`.
- Confirmed schema: `Person` has `name { firstName lastName }`, `jobTitle`,
  `emails { primaryEmail }`, `phones { primaryPhoneNumber }`, `company { id name }`.
  The flat `name` field is null, so read the object. `Company` has `name`,
  `domainName` and `createdAt`; `domainName` is null in current data.
- Query shape: `people(first: N) { totalCount edges { node { ... } } }`.

**The instance holds only the default sample workspace:** 5 people and 5
companies created in one batch. Ivan Zhao (Notion), Dario Amodei (Anthropic),
Brian Chesky (Airbnb), Dylan Field (Figma), Patrick Collison (Stripe). These
are real people's work addresses and must never be mailed. The renderer
blocks those five domains explicitly.

Real leads live in the Sheet: `business_contacts` and `outreach_queue`.

`config.twenty_base_url` is still empty. The sender node carries the URL
directly instead of reading that key, so the Sheet and the canvas disagree
about where the CRM lives. Fix one or the other before a second environment
exists.

## Workflow `Smart Automations Outreach Sender`

ID `KaciGY89MJh6OJlX`. 8 nodes. Inactive. Never published.

`Start Sender` and `Sender Test Hook` > `Read Config` > `Read Twenty People`
> `Render Outreach Email` > `Gate Send Enabled`. Output 0, send allowed, goes
to `Send Via Gmail`. Output 1 goes to `Preview Only`.

Reads the Sheet `config` tab for copy and for `w4_send_enabled`,
`kill_switch` and `w4_daily_send_cap`. Sends only when `w4_send_enabled` is
true and the kill switch is not `stop_all`. Both are false and off today, so
the canvas renders and stops.

Executions 307 and 309 proved the chain end to end. 307 read live data and
skipped all five sample people. 309 used pinned input and rendered one
complete email.

`workflows/Smart Automations Outreach Sender.json` is generated by
`scripts/make_sender_snapshot.js` from `templates/renderer_node.js`. It
mirrors what was installed. Diff it against the live canvas before any import.

`TEMP Twenty Probe` (`0HGwFuYNVi5Kljxq`) is archived.
