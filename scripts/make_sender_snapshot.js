// Writes workflows/Smart Automations Outreach Sender.json.
//
// The live canvas is the source of truth. This script mirrors the definition
// that was installed on it, and it reads the renderer from
// templates/renderer_node.js, which templates/build_node.js generates from
// templates/render.js plus templates/outreach_email.html. Regenerate the
// renderer first, then this file, and always diff against the live canvas
// before importing anything.
//
// Usage:
//   node templates/build_node.js
//   node scripts/make_sender_snapshot.js
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const jsCode = fs.readFileSync(path.join(root, 'templates', 'renderer_node.js'), 'utf8');

const SHEET_ID = '1WZfd5l8_9zkNHS-MSE7RBPxbUsLciR0GJZ6FRz7JK8E';
const TWENTY_GQL =
  '{"query":"query { people(first: 60) { totalCount edges { node { id name { firstName lastName } jobTitle emails { primaryEmail } company { id name } } } } }"}';

const nodes = [
  {
    name: 'Start Sender',
    type: 'n8n-nodes-base.manualTrigger',
    typeVersion: 1,
    position: [0, 0],
    parameters: {}
  },
  {
    name: 'Sender Test Hook',
    type: 'n8n-nodes-base.webhook',
    typeVersion: 2,
    position: [0, 200],
    parameters: {
      httpMethod: 'GET',
      path: 'outreach-sender-test',
      responseMode: 'lastNode',
      options: {}
    },
    webhookId: ''
  },
  {
    name: 'Read Config',
    type: 'n8n-nodes-base.httpRequest',
    typeVersion: 4.3,
    position: [240, 0],
    executeOnce: true,
    parameters: {
      method: 'GET',
      url: `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values/config!A1:C200`,
      authentication: 'predefinedCredentialType',
      nodeCredentialType: 'googleSheetsOAuth2Api',
      options: {}
    },
    credentials: { googleSheetsOAuth2Api: { name: 'Google Sheets account' } }
  },
  {
    name: 'Read Twenty People',
    type: 'n8n-nodes-base.httpRequest',
    typeVersion: 4.3,
    position: [480, 0],
    executeOnce: true,
    parameters: {
      method: 'POST',
      url: 'https://crm.62.171.144.94.sslip.io/graphql',
      authentication: 'predefinedCredentialType',
      nodeCredentialType: 'httpHeaderAuth',
      sendBody: true,
      specifyBody: 'json',
      jsonBody: TWENTY_GQL,
      options: {}
    },
    credentials: { httpHeaderAuth: { name: 'Twenty CRM API' } }
  },
  {
    name: 'Render Outreach Email',
    type: 'n8n-nodes-base.code',
    typeVersion: 2,
    position: [720, 0],
    parameters: { mode: 'runOnceForAllItems', jsCode }
  },
  {
    name: 'Gate Send Enabled',
    type: 'n8n-nodes-base.if',
    typeVersion: 2.2,
    position: [960, 0],
    parameters: {
      conditions: {
        combinator: 'and',
        conditions: [
          {
            id: 'send-allowed',
            leftValue: '={{ $json.send_allowed ? "yes" : "no" }}',
            operator: { operation: 'equals', type: 'string' },
            rightValue: 'yes'
          }
        ],
        options: {
          caseSensitive: true,
          leftValue: '',
          typeValidation: 'strict',
          version: 2
        }
      }
    }
  },
  {
    name: 'Send Via Gmail',
    type: 'n8n-nodes-base.gmail',
    typeVersion: 2.1,
    position: [1200, -120],
    parameters: {
      emailType: 'html',
      message: '={{ $json.html }}',
      operation: 'send',
      options: { appendAttribution: false },
      resource: 'message',
      sendTo: '={{ $json.to }}',
      subject: '={{ $json.subject }}'
    },
    credentials: { gmailOAuth2: { name: 'Gmail account' } }
  },
  {
    name: 'Preview Only',
    type: 'n8n-nodes-base.noOp',
    typeVersion: 1,
    position: [1200, 120],
    parameters: {}
  }
];

const connections = {
  'Start Sender': { main: [[{ node: 'Read Config', type: 'main', index: 0 }]] },
  'Sender Test Hook': { main: [[{ node: 'Read Config', type: 'main', index: 0 }]] },
  'Read Config': { main: [[{ node: 'Read Twenty People', type: 'main', index: 0 }]] },
  'Read Twenty People': { main: [[{ node: 'Render Outreach Email', type: 'main', index: 0 }]] },
  'Render Outreach Email': { main: [[{ node: 'Gate Send Enabled', type: 'main', index: 0 }]] },
  'Gate Send Enabled': {
    main: [
      [{ node: 'Send Via Gmail', type: 'main', index: 0 }],
      [{ node: 'Preview Only', type: 'main', index: 0 }]
    ]
  }
};

const out = {
  name: 'Smart Automations Outreach Sender',
  active: false,
  description:
    'Reads config from the Sheet and People from Twenty, renders the outreach email per lead, and sends only when w4_send_enabled is true. Sample workspace domains are hard-blocked. Never publish without Ayodele approving.',
  nodes,
  connections,
  settings: { executionOrder: 'v1', availableInMCP: true },
  pinData: {},
  nodeGroups: [],
  meta: { builderVariant: 'mcp' }
};

const target = path.join(root, 'workflows', 'Smart Automations Outreach Sender.json');
fs.writeFileSync(target, JSON.stringify(out, null, 2) + '\n');
console.log('wrote', path.relative(root, target), '-', nodes.length, 'nodes,', jsCode.length, 'bytes of jsCode');
