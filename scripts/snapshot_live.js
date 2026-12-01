const fs = require('fs');
const path = require('path');
// Snapshot the live Contabo Business Contact Scraper workflow into the repo
// without mutating n8n. Usage:
// node scripts/snapshot_live.js <liveJsonPath>
// liveJsonPath is a get_workflow_details payload (with or without a
// wrapping { workflow: ... } object).
const root = path.resolve(__dirname, '..');
const livePath = process.argv[2];
if (!livePath) {
  console.error('Usage: node scripts/snapshot_live.js <liveJsonPath>');
  process.exit(1);
}
const raw = fs.readFileSync(livePath, 'utf8');
const d = JSON.parse(raw);
const wf = d.workflow || d;

const dropMetaKeys = [
  'id',
  'isArchived',
  'versionId',
  'activeVersionId',
  'activeVersion',
  'triggerCount',
  'nodeCount',
  'createdAt',
  'updatedAt',
  'parentFolderId',
  'scopes',
  'canExecute',
  'canStar',
  'triggerInfo',
];
const out = {
  name: wf.name || 'Smart Automations Business Contact Scraper',
  active: wf.active === true,
};
if (wf.description) out.description = wf.description;
for (const k of ['nodes', 'connections', 'settings', 'pinData', 'meta', 'nodeGroups']) {
  if (wf[k] !== undefined) out[k] = JSON.parse(JSON.stringify(wf[k]));
}
if (Array.isArray(wf.tags)) out.tags = wf.tags.map((t) => t.name || t);
else out.tags = [];

function sanitizeNodes(nodes) {
  if (!Array.isArray(nodes)) return;
  for (const n of nodes) {
    if (n && n.webhookId) delete n.webhookId;
    if (n && n.credentials && typeof n.credentials === 'object') {
      for (const key of Object.keys(n.credentials)) {
        const cred = n.credentials[key];
        if (cred && typeof cred === 'object') {
          n.credentials[key] = { name: cred.name || key };
        }
      }
    }
  }
}
sanitizeNodes(out.nodes);

const destName = (out.name || 'workflow').replace(/[<>:"/\\|?*]/g, '_') + '.json';
const dest = path.join(root, 'workflows', destName);
fs.writeFileSync(dest, JSON.stringify(out, null, 2) + '\n');
console.log(
  'wrote',
  dest,
  'nodes:',
  (out.nodes || []).length,
  'groups:',
  (out.nodeGroups || []).length,
  'bytes:',
  fs.statSync(dest).size
);
for (const k of dropMetaKeys) {
  if (k in out) throw new Error('refused to write metadata key ' + k);
}
