# docs/node_groups.md

## Canvas groups for Smart Automations Business Contact Scraper

One group exists on the live canvas. It is a single connected subgraph
(crawl, extract, append in a line), so n8n keeps it across re-imports. Keep
it as the only group. Do not add AI nodes inside it; AI connections break
group validity on n8n 2.x and extraction must stay deterministic anyway.

```json
[
  {
    "name": "Crawl, Extract & Store Contacts",
    "nodeNames": [
      "Crawl Target Page",
      "Extract Contacts",
      "Append Extracted Contacts"
    ]
  }
]
```

After any approved re-import, re-apply this group with one `setNodeGroups`
call. `setNodeGroups` replaces the entire group set.

If a future phase adds nodes (run logging, dedupe lookup, dead-source
handling), update this file in the same change. Do not let it drift from
`workflows/Smart Automations Business Contact Scraper.json`.
