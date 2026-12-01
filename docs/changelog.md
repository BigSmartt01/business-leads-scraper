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
