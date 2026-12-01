# Smart Automations Business Contact Scraper

Deterministic scraper that turns public Nigerian business directories into
clean, human-approved outreach lists. n8n on Contabo drives the loop,
self-hosted Crawl4AI fetches pages, a Code node extracts contacts with regex
(no LLM guessing), and Google Sheets stores sources and results.

## What it does

1. Manual Trigger starts a run. `Scrape Config` holds the Crawl4AI URL, the
   Sheet ID, and both tab names in one editable place.
2. `Read Sources Sheet` loads the `sources` registry. `Filter Active Sources`
   keeps only rows with `active=TRUE` and a valid `http(s)` URL.
3. `Loop Over Sources` walks the active list one page at a time.
4. `Crawl Target Page` POSTs each URL to Crawl4AI (90s timeout, 3 retries).
5. `Extract Contacts` parses the markdown: strips directory UI noise, drops
   junk emails and tracker domains, skips challenge pages, splits the page
   into per-business blocks, keeps only blocks with real contact signals, and
   classifies each as Company or Product plus one of 12 sector labels.
6. `Append Extracted Contacts` writes the records to `business_contacts`,
   then the loop continues with the next source.

## Live system

- n8n MCP: `n8n-contabo`
- Workflow name: **Smart Automations Business Contact Scraper** (resolve by
  name; currently `NuDkkcjDEZjcYDW7`)
- Status: inactive unless Ayodele publishes it
- n8n settings: `executionOrder: v1`
- 8 nodes, one group (`Crawl, Extract & Store Contacts`). See
  [workflow architecture](docs/workflow_architecture.md) and
  [node groups](docs/node_groups.md).

The live canvas is the runtime source of truth.
`workflows/Smart Automations Business Contact Scraper.json` is a snapshot for
review and session continuity. Do not re-import it over live without review.
Re-import drops credentials and can strip groups.

Supporting live assets on the same instance:

- Credential `Crawl4AI Local` (header auth)
- Credential `Google Sheets account`
- Sheet `Crawl4AI Business Contacts` with tabs `sources` and
  `business_contacts`

## Project files

- `AGENTS.md` — conventions, hard constraints, Claude / Grok role split,
  Contabo rules
- `claude.md` — architect mailbox
- `grok.md` — implementer mailbox
- `prompt.txt` — standing inbox
- `docs/changelog.md` — dated record of workflow and documentation changes
- `docs/improvements.md` — open backlog
- `docs/node_groups.md` — the group to re-apply after an approved re-import
- `docs/phase1_spec.md` — the approved reliability and observability upgrade
- `workflows/Smart Automations Business Contact Scraper.json` — sanitized
  snapshot of the live graph
- `scripts/snapshot_live.js` — writes that snapshot from a
  `get_workflow_details` dump
- `.claude/` — planner, coder, tester, reviewer contracts and `/ship`
- `.pipeline/` — working handoff for the current phase

## Working safely

1. Record the requested outcome in `.pipeline/changes.md`.
2. Inspect the live draft and the `sources` tab before proposing edits.
3. Keep the workflow inactive unless launch approval is explicit.
4. Before a test run, note the `business_contacts` row count so test rows can
   be removed afterwards. Never wipe the tab; `sources` shares the file.
5. Run the smallest representative test: one source, bounded wait. If the run
   is slow, report the execution ID and stop. Do not hammer retries.
6. Update `docs/changelog.md`, `.pipeline/test-results.md`, and
   `.pipeline/review.md`.
7. Snapshot live into `workflows/` before ending the session.

## Repository hygiene

- Do not commit credential secrets, private contact data, execution payloads,
  or raw page dumps.
- Prefer Sheet tab names over live IDs in public-facing examples. The Sheet ID
  and Drive folder ID stay in `AGENTS.md` because sessions need them.
- Keep the snapshot in `workflows/` only after it is pulled from live and
  reviewed.
