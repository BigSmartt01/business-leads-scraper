# docs/node_groups.md

## Canvas groups for Smart Automations Business Contact Scraper

Updated 2026-12-01. The live canvas carries two groups. Both are single
connected subgraphs with one entry and one exit, which is the only shape n8n
accepts; `setNodeGroups` rejects anything else and reports the group under
`skippedOperations`.

```json
[
  {
    "name": "Setup & Source Registry",
    "description": "Creates the run identity and reads the source registry.",
    "nodeNames": ["Scrape Config", "Read Sources Sheet"]
  },
  {
    "name": "Crawl & Extract Contacts",
    "description": "Deterministic crawl and per-source contact extraction. No model calls.",
    "nodeNames": ["Crawl Target Page", "Extract Contacts"]
  }
]
```

## Why the rest cannot be grouped

n8n requires a group to be one connected subgraph with a single entry and a
single exit, and refuses a group whose non-leaf node has an outgoing edge.
These nodes are branch points, so grouping them fails validation:

| Node | Why it cannot join a group |
|---|---|
| `Filter Active Sources` | two outgoing edges: `Append Run Started` and `Has Valid Sources?` |
| `Has Valid Sources?` | IF node, two outputs |
| `Loop Over Sources` | SplitInBatches, two outputs |
| `Is Contact Row` | IF node, two outputs |
| `Append Run Started` | single side-branch node |
| `Append Run Log` | two incoming paths, no internal partner |
| `Upsert Contact` | loop write-back, single node |

The canvas therefore sits at 10 collapsed top-level boxes, above n8n's
soft target of 7. That warning is expected and is not an error.

After any approved re-import, re-apply both groups with one `setNodeGroups`
call. `setNodeGroups` replaces the entire group set.

Do not add AI nodes to either group; extraction must stay deterministic.
When nodes change, update this file in the same change so it does not drift
from `workflows/Smart Automations Business Contact Scraper.json`.
