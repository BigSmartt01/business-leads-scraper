# Workflow architecture

**Reference:** Contabo n8n workflow named `Smart Automations Business Contact
Scraper`, read on 2026-12-01. Draft was inactive; 8 nodes and one compatible
group. This document records observed behavior and is not an executable
export.

## Entry points

| Entry point | Node | Notes |
|---|---|---|
| Manual run | `Start Scraper` (Manual Trigger) | Only trigger. No schedule, no webhook. Runs must be started by hand until Ayodele approves automation. |

## Config

`Scrape Config` (Set) holds four values in one place: `crawl4aiUrl`
(`http://crawl4ai:11235/crawl`), `sheetDocumentId`
(`Crawl4AI Business Contacts`), `sourcesTabName` (`sources`),
`contactsTabName` (`business_contacts`). Every downstream node reads these by
name. Changing a tab name or endpoint means editing this node only.

## Source registry

`Read Sources Sheet` loads the full `sources` tab (10 rows observed, all
`active=TRUE`). `Filter Active Sources` (Code) keeps rows where `active` is a
truthy variant (`true`, `1`, `yes`, case-insensitive) and `url` matches
`http(s)`. It renames `category` to `directory_category` and defaults missing
names to the URL itself. Rows failing either test are silently dropped.

Observed sources (10 active on 2026-12-01): ConnectNigeria, BusinessList
Nigeria, NGContacts, 9jaDirectory, Nigeria Yellow Pages Online, LCCI
Directory, ELAN Vendor Directory, Lagos Innovates Startup Directory,
StartupMapHub Nigeria, TechNaija Startup Directory.

## Crawl loop

`Loop Over Sources` (SplitInBatches) walks the filtered list one item at a
time. The loop body is `Crawl Target Page` then `Extract Contacts` then
`Append Extracted Contacts`, which wires back to the loop node to continue.
`Crawl Target Page` (HTTP Request) POSTs `{ urls: [$url],
word_count_threshold: 15, exclude_external_links: false,
remove_overlay_elements: true }` to Crawl4AI with a 90s timeout, 3 retries,
3s between tries, and `onError: continueRegularOutput` so one dead source
does not kill the run (its item simply yields no contacts downstream).

## Extraction (deterministic, no LLM)

`Extract Contacts` (Code) reads `$('Loop Over Sources')` for the current
source and `$input.all()` for the crawl result. Behavior:

1. Takes the first result object, tolerates `success: false` or error by
   skipping the item.
2. Reads markdown (`fit_markdown`, `raw_markdown`, `extracted_content`, or
   `text`). Skips empty pages and Cloudflare/challenge pages by title and
   head-text match.
3. Strips directory UI noise line by line (nav, login, cookie, pagination
   boilerplate via `JARGON_LINE_RE`).
4. Splits the page into per-business blocks on headings and rules, drops
   blocks under 25 chars.
5. Per block, regex-extracts emails, Nigerian phones (`+234`/`0` mobile plus
   landline shapes), and URLs; filters image/asset URLs, junk emails
   (`noreply`, `example.com`, analytics vendors), and tracker/share domains;
   sorts URLs into websites versus Instagram, X, and LinkedIn profile links
   (directory-internal listing URLs are excluded from websites).
6. Extracts a business name from the first 6 lines (heading cleanup, strips
   trailing city/verified suffixes, rejects nav words and sentence-like
   lines), classifies Company vs Product by signal scoring, and picks the best
   of 12 sector labels by keyword hits (falls back to the source category,
   then `General Business`).
7. Dedupes by lowercase name within the page and emits one item per entity
   with pipe-joined contact columns plus per-channel counts.

Failed crawls and contact-free pages emit zero items, so the Sheets node
receives nothing for that source.

## Storage

`Append Extracted Contacts` (Google Sheets, `append`) maps all 19 output
fields column-for-column into `business_contacts`. No dedupe against existing
rows exists yet: re-running a source re-appends the same records. That is the
main Phase 1 fix.

## Error behavior

- Crawl HTTP errors: retried 3 times, then the item continues with no output.
- Challenge pages and empty markdown: skipped silently.
- The Sheets append has no error branch; a write failure surfaces as an
  execution error.

## Open issues

- No run log: a finished run leaves no trace of which sources succeeded,
  failed, or were skipped.
- No dedupe: repeats append duplicates.
- No per-source timeout isolation beyond the 90s HTTP timeout; a hung crawl
  blocks the loop.
- `business_contacts` is header-only as of 2026-12-01: the pipeline has never
  produced a verified record end to end.
