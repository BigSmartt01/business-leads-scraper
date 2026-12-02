// Generates the exact jsCode for the n8n "Render Outreach Email" Code node.
// Keeps one design source (outreach_email.html) and one logic source (render.js).
const fs = require('fs');
const path = require('path');

const template = fs.readFileSync(path.join(__dirname, 'outreach_email.html'), 'utf8');
const renderer = fs.readFileSync(path.join(__dirname, 'render.js'), 'utf8')
  .replace(/module\.exports\s*=\s*\{[\s\S]*?\};\s*$/, '')
  .replace(/^\/\*[\s\S]*?\*\/\s*/, ''); // drop the file header comment

const nodeBody = `
// ---------------------------------------------------------------------------
// Node body. Runs once for all items.
// Deterministic: no model call, no network. Reads config + Twenty people.
// ---------------------------------------------------------------------------

const DEMO_DOMAINS = ['notion.com', 'anthropic.com', 'airbnb.com', 'figma.com', 'stripe.com'];

function cfgMap(rows) {
  const out = {};
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i] || [];
    if (r && r[0]) out[String(r[0]).trim()] = String(r[1] === undefined ? '' : r[1]);
  }
  return out;
}

const rawCfg = (($('Read Config').first().json || {}).values) || [];
const c = cfgMap(rawCfg);

const cfg = {
  senderFirstName: c.sender_first_name,
  senderRole: c.sender_role,
  companyName: c.company_name,
  offerLine: c.offer_line,
  ask: c.ask,
  painLine: c.pain_line,
  postalAddress: c.postal_address,
  unsubscribeLine: c.unsubscribe_line,
  demoUrl: c.demo_url
};

const sendEnabled = String(c.w4_send_enabled || 'false').trim().toLowerCase() === 'true';
const killSwitch = String(c.kill_switch || 'off').trim().toLowerCase() === 'stop_all';
const dailyCap = parseInt(String(c.w4_daily_send_cap || '15'), 10) || 15;

const edges = (((($('Read Twenty People').first().json || {}).data || {}).people || {}).edges) || [];

const out = [];
for (let i = 0; i < edges.length; i++) {
  const n = (edges[i] || {}).node || {};
  const nm = n.name || {};
  const em = (n.emails || {}).primaryEmail || '';
  const co = n.company || {};
  const company = String(co.name || '').trim();
  const firstName = String(nm.firstName || '').trim();
  const email = String(em || '').trim();
  const domain = email.indexOf('@') >= 0 ? email.split('@')[1].toLowerCase() : '';

  if (!email) { out.push({ json: { status: 'skipped', reason: 'no email', company: company, personId: n.id } }); continue; }
  if (!company) { out.push({ json: { status: 'skipped', reason: 'no company', email: email, personId: n.id } }); continue; }
  if (DEMO_DOMAINS.indexOf(domain) >= 0) {
    out.push({ json: { status: 'skipped', reason: 'twenty sample data, never send', email: email, company: company, personId: n.id } });
    continue;
  }
  if (out.filter(function (o) { return o.json.status === 'ready'; }).length >= dailyCap) {
    out.push({ json: { status: 'skipped', reason: 'daily cap reached', email: email, company: company, personId: n.id } });
    continue;
  }

  const lead = { firstName: firstName, email: email, company: company, observation: String(c.default_observation || '') };
  const r = renderLead(lead, cfg, TEMPLATE);
  if (r.skip) { out.push({ json: { status: 'skipped', reason: r.skip, email: email, company: company, personId: n.id } }); continue; }

  out.push({
    json: {
      status: 'ready',
      send_allowed: sendEnabled && !killSwitch,
      hold_reason: killSwitch ? 'kill_switch on' : (sendEnabled ? '' : 'w4_send_enabled is false'),
      to: email,
      subject: r.subject,
      html: r.html,
      text: r.text,
      company: company,
      firstName: firstName,
      personId: n.id
    }
  });
}

if (out.length === 0) {
  return [{ json: { status: 'skipped', reason: 'no people returned by Twenty' } }];
}
return out;
`;

// Emit the template as an array of single-line strings so no generated line is
// enormous. join('\n') restores the file byte for byte, trailing newline included.
const tplLines = template
  .split('\n')
  .map(function (l) {
    if (l.indexOf('`') >= 0 || l.indexOf('${') >= 0 || /\$/.test(l)) {
      throw new Error('template line cannot be emitted as a backtick literal: ' + l);
    }
    return '  `' + l + '`';
  })
  .join(',\n');
const code = renderer + '\n\nconst TEMPLATE = [\n' + tplLines + '\n].join(\'\\n\');\n' + nodeBody;

fs.writeFileSync(path.join(__dirname, 'renderer_node.js'), code);
console.log('node jsCode bytes:', code.length);
