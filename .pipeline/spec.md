# Project spec

## Purpose

Turn public Nigerian business directories into clean, deduplicated outreach
lists: crawl configured directory pages through Crawl4AI, extract public
contact signals with deterministic code, classify entities and sectors, and
append records to `business_contacts` for human-approved outreach.

## Guardrails

- Public sources only. Never bypass logins or paywalls, never harvest private
  emails or phones, never auto-contact.
- Extraction stays deterministic. No LLM node in the scrape path.
- Only `active=TRUE` sources with valid `http(s)` URLs are crawled.
- Keep the workflow inactive until launch authorization.
- Single Contabo instance. Live canvas is runtime source of truth. Snapshot
  into the repo at session end.
- Test appends are bounded (one source) and cleaned up afterwards.

## Current working copy

No phase spec is open. 2026-12-01 work was repo scaffolding plus the Phase 1
reliability spec (`docs/phase1_spec.md`): run logging, per-run idempotency,
challenge and dead-source handling, and one bounded test discipline.

## Success measures to define

- Clean record rate (share of appended rows with a real business name plus at
  least one contact signal).
- Duplicate row rate on repeat runs of the same source.
- Source success rate and challenge/dead-source detection rate.
- Time per source and contacts per run.
- Human review pass rate before outreach.
