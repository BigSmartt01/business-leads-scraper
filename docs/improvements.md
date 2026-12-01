# Improvement backlog

Items are observations from workflow review, not claims that changes have been
made.

## Data correctness (priority)

- [ ] End-to-end proof: `business_contacts` is header-only. No record has ever
  been verified through the full crawl, extract, append path.
- [ ] Re-run dedupe: repeating a source re-appends identical rows. Phase 1
  adds a per-run record key plus a pre-append check.
- [ ] Name quality on listing pages: category and pagination pages may yield
  weak entity names. Review the first real batch by hand before treating names
  as outreach-ready.
- [ ] Phone regex covers Nigerian mobile and landline shapes but untested
  against real directory text. Validate against the first batch.
- [ ] Sector classifier is keyword-count only and untested. Expect
  mislabels on mixed-description listings.

## Workflow reliability

- [ ] No run log. Add `run_log` tab (Phase 1): one row per source per run
  with `run_id`, status, contacts found, error text.
- [ ] Challenge pages and dead sources are skipped silently. Surface them in
  the run log with distinct statuses.
- [ ] No per-source time bound beyond the 90s HTTP timeout. A hung crawl
  blocks the loop.
- [ ] `Filter Active Sources` drops bad rows silently. Log skipped rows so a
  typo in `sources` does not look like a clean run.
- [ ] No schedule trigger yet. Do not add one live without explicit approval.

## Compliance and outreach

- [ ] Human approval gate before any outreach use of extracted contacts.
- [ ] Confirm each directory's terms permit this kind of automated reading
  before scaling beyond test runs.
- [ ] Decide retention and redaction policy for scraped contact data in repo
  docs and Drive reports.

## Later upgrades (not Phase 1)

- [ ] Detail-page crawl: follow directory-internal listing URLs for richer
  per-business contact blocks.
- [ ] Pagination handling for multi-page category listings.
- [ ] Separate enrichment workflow (AI-assisted classification or scoring),
  kept out of the crawl loop.
- [ ] Daily summary of new contacts added, modeled on the EcoMini summary
  pattern.
