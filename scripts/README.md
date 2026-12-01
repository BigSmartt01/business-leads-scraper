# Scripts

`snapshot_live.js` writes `workflows/<workflow name>.json` from a
`get_workflow_details` dump. It does not call n8n.

```
node scripts/snapshot_live.js <liveJsonPath>
```

The snapshot keeps nodes, connections, settings, pinData, meta, and node
groups. It copies live `active`, drops instance metadata (`id`, `versionId`,
scopes), strips credential IDs and webhook IDs, and keeps credential names so
Contabo rebinding is obvious. Do not run this as a substitute for a live edit.

Add other local checks only when they are deterministic and documented. Do not
run code that mutates n8n or writes Sheets as part of local validation.
