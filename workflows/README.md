# Workflow mirror policy

The live Contabo canvas named **Smart Automations Business Contact Scraper**
is the runtime source of truth. `Smart Automations Business Contact
Scraper.json` is a snapshot pulled on 2026-12-01: 8 nodes, one compatible
group, inactive, `executionOrder: v1`.

Do not import this file over live unless Ayodele explicitly asks. Import can
drop credentials and change activation. After any approved import, re-apply
the group from `docs/node_groups.md` in one `setNodeGroups` call.

Refresh the snapshot with:

```
node scripts/snapshot_live.js <get_workflow_details dump>
```

Redaction notes for this snapshot:

- Credential objects keep names only. IDs and webhook IDs are stripped.
- No execution payloads are stored.
- The Sheet ID and Drive folder ID stay in `AGENTS.md` (operational
  references), not in this file beyond what n8n needs to rebind.
