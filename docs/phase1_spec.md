# phase1_spec.md — Run logging, idempotency, dead-source handling, bounded tests

**Status:** Draft, awaiting Ayodele's acceptance. No live change authorized yet.
**Depends on:** Repo scaffold of 2026-12-01 (this folder mirrors
EcoMini_AutoCloser; live workflow `NuDkkcjDEZjcYDW7` baselined, inactive).
**Live baseline:** 8 nodes, one group, `executionOrder: v1`. Sheet
`Crawl4AI Business Contacts`: `sources` holds 10 active directory URLs,
`business_contacts` is header-only (zero verified records end to end).

## Goal

Make every run observable, repeatable without duplicates, and honest about
failures, while keeping extraction deterministic (regex Code node, no LLM in
the scrape path) and the workflow inactive until Ayodele approves a schedule.

## Hard constraints (restated)

- Public sources only. No logins, no paywalls, no private emails or phones,
  no auto-contact. Extracted lists are for human-approved outreach.
- `Extract Contacts` stays a deterministic Code node. No model calls in the
  crawl loop. AI enrichment, if ever wanted, lives in a separate downstream
  workflow.
- `sources` tab is protected: tests never wipe tabs, only their own appended
  rows by row count.
- Bounded tests: one source, bounded wait. Slow run earns an execution ID and
  a pause, never blind retries.

## Problems this phase fixes (all observed in the live graph)

1. **Silent runs.** Challenge pages, dead sources, and contact-free pages all
   emit zero items and vanish. A finished run leaves no trace of what
   succeeded, failed, or was skipped.
2. **Loop stall on empty sources.** `Extract Contacts` emits nothing for a
   failed or empty source, so `Append Extracted Contacts` never fires and the
   loop-back to `Loop Over Sources` never signals. Sources after the first
   empty one may never be attempted. (Verify on the first test run; the
   redesign below removes the condition regardless.)
3. **No dedupe.** Re-running a source re-appends identical rows.
4. **No test isolation.** There is no safe way to run one source without
   editing the registry.
5. **No run identity.** Rows cannot be traced to the run that created them.

## Design

### New Sheet tab: `run_log`

Create tab `run_log` in the same spreadsheet (frozen header row). Columns:

`run_id` · `run_started_at` · `source_name` · `source_url` · `status` ·
`contacts_found` · `error` · `workflow_execution_id`

Statuses: `started` (one row per run, written before the loop) ·
`ok_contacts` · `ok_empty` · `challenged` · `crawl_failed` ·
`skipped_inactive` (written once at start for invalid registry rows, not per
loop iteration).

### Node changes (smallest set that closes the five problems)

1. `Scrape Config`: add two expression fields, evaluated once per run:
   `run_id` = `run_` plus timestamp (`{{ 'run_' + $now.toFormat('yyyyLLdd_HHmmss') }}`),
   `run_started_at` = `{{ $now.toISO() }}`. Also add `limit_sources`
   (number, empty default = all sources). Test runs set it to `1`.
2. `Filter Active Sources`: honor `limit_sources` by slicing the valid list.
   Attach the skipped-row list (invalid URL or inactive) to a single
   `started` summary carried on the valid items' metadata, so the next node
   can log it without a second output branch.
3. New `Append Run Started` (Google Sheets append to `run_log`): one
   `started` row per run with source count and skipped count, written between
   Filter and Loop. Failure to write it aborts the run loudly (default error
   behavior, no continue), because a run without identity is worse than no
   run.
4. `Extract Contacts`: keep all current extraction logic unchanged, but
   **always emit exactly one summary item per source** in addition to contact
   items. Contact items gain `_row_kind: 'contact'` and a new `record_key`
   (lowercased business name plus first email or phone, hashed or joined).
   The summary item carries `_row_kind: 'summary'`, `status` per the table
   above, `contact_count`, and `error` text. Crawl errors become
   `crawl_failed`, challenge pages become `challenged`, clean pages with no
   contacts become `ok_empty`. This also fixes the loop stall: every source
   now produces at least one item, so the loop-back always fires.
5. New `Is Contact Row` (IF): `_row_kind === 'contact'` goes to append,
   otherwise to logging.
6. `Append Extracted Contacts`: map the new `record_key` column too (add the
   column to `business_contacts` first). Before it, add a Sheets lookup
   (`Lookup Record Key`) plus IF (`Row Exists?`) so repeats are skipped, not
   re-appended. Skipped duplicates increment the summary's `contact_count`
   separately from appended counts where cheap to do so; at minimum they must
   not create rows.
7. New `Append Run Log` (Google Sheets append to `run_log`): one row per
   source from each summary item, including `run_id`, `execution_id`
   (`{{ $execution.id }}`), and error text.
8. Loop-back connections from **both** append nodes to `Loop Over Sources`,
   so contact and summary paths each advance the loop.
9. Group update: extend `Crawl, Extract & Store Contacts` in
   `docs/node_groups.md` with the new nodes in the same change. No AI nodes
   enter the group.

### What is NOT authorized in this phase

- No schedule trigger, no webhook, no activation. Manual runs only.
- No detail-page crawling, no pagination, no new sources.
- No outreach sending of any kind.
- No changes to extraction regexes or sector rules beyond adding `record_key`
  and the summary item. Tuning those rules is a later phase with real batch
  data to test against.

## Acceptance (implementer runs these, bounded)

1. Prep: record `business_contacts` and `run_log` row counts. Set
   `limit_sources = 1`.
2. Execute manual run. If slow, report execution ID and stop; do not retry
   blindly.
3. Confirm: one `started` row plus one per-source row in `run_log`; contact
   rows (if any) carry `record_key`; `Is Contact Row` routed correctly;
   loop completed the single source.
4. Re-run same source: zero new `business_contacts` rows (dedupe holds), new
   `run_log` rows with a new `run_id`.
5. Remove all test rows from both tabs by row count. Reset `limit_sources`
   to empty. Snapshot live into `workflows/`.
6. Record execution IDs, node path, and row counts in
   `.pipeline/test-results.md`.

OPEN QUESTION for Ayodele: is a content hash (stable across re-crawls) or a
name-plus-contact join (simpler, readable) preferred for `record_key`? Default
if unanswered: name-plus-first-contact join, documented in the Sheet header
comment.
