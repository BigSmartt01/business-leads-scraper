# Workflow architecture

**Reference:** Contabo n8n workflow `Smart Automations Business Contact
Scraper` (`NuDkkcjDEZjcYDW7`), read on 2026-12-01 at version
`358c4909-636b-488c-93c4-278e541cd264`. Live canvas is the runtime source of
truth. This document records observed behavior; it is not an executable
export.

Shape: 12 nodes, one manual trigger, one loop, no AI nodes.

## Entry points

| Entry point | Node | Notes |
|---|---|---|
| Manual run | `Start Scraper` (Manual Trigger) | Only trigger. No schedule, no webhook. Runs must be started by hand until Ayodele approves automation. |

## Config

`Scrape Config` (Set) holds every runtime value in one place:

| Field | Value | Purpose |
|---|---|---|
| `crawl4aiUrl` | `http://crawl4ai:11235/crawl` | Crawl4AI endpoint |
| `sheetDocumentId` | `1WZfd5l8_9zkNHS-MSE7RBPxbUsLciR0GJZ6FRz7JK8E` | Sheet document |
| `sourcesTabName` | `sources` | Registry tab |
| `contactsTabName` | `business_contacts` | Output tab |
| `run_id` | `run_{{ $now.toFormat('yyyyLLdd_HHmmss') }}` | Run identity for logs |
| `run_started_at` | `{{ $now.toISO() }}` | Run start timestamp |
| `limit_sources` | `0` | `0` = all active sources, `N` = first N |
| `source_filter` | empty | Optional name substring; empty = no filter |

`limit_sources` and `source_filter` exist so a bounded test can target one
source without editing the registry.

## Source registry

`Read Sources Sheet` loads the full `sources` tab. Columns: `source_name`,
`category`, `url`, `notes`, `active`, `parser`.

`Filter Active Sources` (Code):

- keeps rows where `active` is a truthy variant (`true`, `1`, `yes`,
  case-insensitive) and `url` matches `http(s)`;
- applies `source_filter` when set;
- honours `limit_sources`;
- renames `category` to `directory_category`, defaults missing names to the
  URL, and defaults `parser` to `auto`;
- attaches `_run_id`, `_run_started_at`, `_valid_count`, `_skipped_count`,
  `_skipped_detail` to every item;
- when nothing survives, emits one sentinel item with `_no_sources: true` plus
  a `skipped_inactive` summary so the run still logs a reason.

## Empty-registry guard

`Has Valid Sources?` (IF) tests `String($json._no_sources) != 'true'`.

- true branch: `Loop Over Sources`;
- false branch: `Append Run Log` directly, so a run with no usable source
  writes one `skipped_inactive` row and ends. Nothing is crawled.

`Filter Active Sources` also feeds `Append Run Started` on a side branch, so
the run header is written even when the guard trips.

## Crawl loop

`Loop Over Sources` (SplitInBatches, batch size 1) walks the filtered list.
Body: `Crawl Target Page` to `Extract Contacts` to `Is Contact Row`, then back
to the loop. True output of `Is Contact Row` writes through `Upsert Contact`;
false output writes through `Append Run Log`; both re-enter the loop.

`Crawl Target Page` (HTTP Request) POSTs
`{ urls: [$json.url], word_count_threshold: 15,
exclude_external_links: false, remove_overlay_elements: true }` with a 90s
timeout, 3 retries, 3s spacing, and `onError: continueRegularOutput` so one
dead source cannot kill the run.

## Extraction (deterministic, no LLM)

`Extract Contacts` (Code) resolves the current source from
`$('Loop Over Sources')` (paired item, then last batch item, then first) and
reads `$input.all()` for the crawl result.

1. Crawl failure: `error`/`errorMessage`, `success: false`, or no result emits
   a `crawl_failed` summary instead of crashing.
2. Markdown comes from `fit_markdown`, `raw_markdown`,
   `markdown_with_citations`, then `extracted_content`/`text`. Empty body
   emits `ok_empty`.
3. Cloudflare/challenge wording in the title or first 800 characters emits
   `challenged`.
4. Lines are cleaned of directory UI noise (`JARGON_LINE_RE`).
5. A parser strategy is chosen from the source's `parser` column:
   - `table`: markdown pipe tables, header-aware name column, one row per
     business;
   - `numbered`: split on `1.`, `2.` list markers (ELAN style);
   - `profile_links`: `[Name](profile-url)` anchors, text between consecutive
     anchors belongs to that business (BusinessList style); also reads
     Crawl4AI `links.internal`;
   - `headings`: heading and horizontal-rule blocks (legacy default);
   - `auto`: table, numbered, profile links, then headings, merged.
   A non-auto strategy that finds nothing falls back to `headings`.
6. Per block, regex-extracts emails, Nigerian phones (`+234`/`0` mobile and
   landline shapes), and URLs; drops asset URLs, junk emails, tracker and
   shortener domains; sorts URLs into websites, Instagram, X, LinkedIn.
   Directory-internal URLs and the source's own social handles are excluded.
7. Business name is cleaned (markdown, list prefix, city/verified suffixes,
   nav words, sentence-like lines, phone-only and email-only strings).
8. `entity_type` is Company vs Product by signal scoring. `business_category`
   is the best of 12 sector rules, else the source category, else
   `General Business`.
9. Dedupes by lowercase name within the page, builds `record_key` as
   `name|first-contact`, and emits one item per entity.

Every source emits exactly one summary item (`_row_kind: summary`) carrying
`run_id`, `run_started_at`, `source_name`, `source_url`, `status`
(`ok_contacts`, `ok_empty`, `challenged`, `crawl_failed`, `skipped_inactive`),
`contact_count`, and `error`.

## Storage

- `Append Run Started` (Google Sheets, `append`, `executeOnce`) writes the run
  header row to `run_log`: `run_id`, `run_started_at`, `source_name=started`,
  `status=started`, `contacts_found=_valid_count`, `error=_skipped_detail`,
  `workflow_execution_id`.
- `Append Run Log` writes one row per source summary to `run_log`, including
  the status and error text.
- `Upsert Contact` (Google Sheets, `appendOrUpdate`, match column
  `record_key`) writes the 20 contact columns, so re-running a source updates
  instead of duplicating.

## Error behavior

- Crawl HTTP errors: retried 3 times, then a `crawl_failed` summary is logged
  and the loop continues.
- Challenge pages, empty pages, and contact-free pages: logged as
  `challenged` / `ok_empty`, never as silent success.
- A write failure in either Sheets node surfaces as an execution error.

## Observed source limits (2026-12-01)

| Source | Result |
|---|---|
| LCCI | works, markdown table, emails and phones |
| ELAN | works, numbered list, emails and phones |
| BusinessList Nigeria | Cloudflare JS challenge blocks Crawl4AI from the Contabo host; deactivated pending stealth/browser config |
| ConnectNigeria | client-rendered, server HTML has no business contacts; deactivated |
| NGContacts | front page has no contacts without a state URL; deactivated |
| Nigeria Yellow Pages | 403 to datacenter clients; deactivated |
| Lagos Innovates, StartupMapHub, TechNaija | listing index carries no contact fields or times out; deactivated |
| 9jaDirectory | server HTML has names and some phones; parser `auto`, untested end to end |
