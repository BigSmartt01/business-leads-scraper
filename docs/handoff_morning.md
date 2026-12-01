# Morning handoff

Everything below was done overnight. Nothing is activated, nothing sends. The live workflows stay inactive until you publish them.

## What is waiting for you

48 review-ready cold emails in the `outreach_queue` tab of `Crawl4AI Business Contacts`, each with company, email, phone, fit score and a written draft. Open the tab, read a few, set `outreach_status` to `approved` or `rejected` in the row itself.

I seeded LCCI pages 14 to 30 to go past 48, but that crawl was still running when I stopped working, and pages past 13 came back at roughly 4 minutes each instead of 9 seconds. A scoring run was queued behind it. So in the morning: check whether execution 268 finished, then run `Smart Automations Lead Scoring and Drafts` once. The cap is now 60, so the queue will fill to 60 from the larger pool without any other change.

## Three decisions only you can make

1. **Sending identity.** Do not send 48 cold emails from your main mailbox on day one. Pick a separate sending domain, set SPF, DKIM and DMARC, then warm it for 2 to 4 weeks at 10 to 15 sends a day. `w4_daily_send_cap` is already 15 for that reason.
2. **Demo video.** Drop the 90 second file into Drive `04_Video_and_Audio/Automation Demos/`, named `lead-scraper_20261202_90s.mp4`, share as anyone-with-link viewer, then paste that URL into `demo_library` (or into a new `config` row `demo_url`). Drafts currently ask "Want me to send the 90 second demo?" with no link, which still works: you reply with the link when someone says yes.
3. **Twenty CRM.** See `docs/crm_twenty_integration.md`. I need your base URL and an API token, and I need to confirm two field names on your instance.

## What changed on the live canvas

| Workflow | ID | Nodes | State |
|---|---|---|---|
| Smart Automations Business Contact Scraper | `NuDkkcjDEZjcYDW7` | 13 | inactive, deterministic only |
| Smart Automations Sheet Setup | `I7m34OLoZ9fSSnTY` | 6 | inactive, setup utility |
| Smart Automations Lead Scoring and Drafts | `pOZL8OwnGnNZSlWl` | 7 | inactive, manual |

Sheet: `business_contacts` now carries `lifecycle_status`, `name_quality`, `fit_score`, `score_band`, `score_reasons`, `verify_status`, `enrich_status` in `U` to `AA`. New tabs `config`, `demo_library`, `outreach_queue`. `sources` untouched apart from additive rows.

## How to run the chain by hand

1. `Smart Automations Business Contact Scraper` > Start Scraper. Crawls every active source, upserts contacts, writes one summary row per source into `run_log`.
2. `Smart Automations Lead Scoring and Drafts` > Start Scoring. Scores every row, then writes drafts into `outreach_queue`.
3. Read the queue, approve rows, send from your mailbox.

Kill switch: set `config.kill_switch` to `stop_all`. Scoring then writes a single halted row and drafts nothing.

## Known rough edges

- Draft bodies share one structure: observation, pain, offer, ask. They vary by category and by one of three frames, not by research. That is deliberate while there is no website enrichment. Replies will tell us whether it is enough.
- Two ELAN rows had address tails and were dropped from the queue. Re-crawl ELAN before the next scoring run and archive the pre-fix rows.
- Only one directory carries the volume. If LCCI changes its markup, the batch falls to ELAN's 10.
- `name_quality` is `clean` for almost everything, because the extractor now cleans names. Treat it as a filter, not a proof.
- Crawl speed collapsed on LCCI pages past 13: about 4 minutes per page against 9 seconds for the first batch. Suspect Crawl4AI concurrency or a per-request timeout, not the parser. Investigate before seeding more pages.

## What the repo records

- `docs/changelog.md` dated changes and verified executions.
- `docs/phase2_architecture.md` the staged design, including what not to build.
- `docs/email_outreach_templates.md` copy rules and merge contract.
- `docs/crm_twenty_integration.md` CRM plan with placeholders.
- `claude.md` session notes and next steps.
