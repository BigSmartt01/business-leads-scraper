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
