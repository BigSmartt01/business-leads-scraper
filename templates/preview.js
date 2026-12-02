// Local preview generator. Renders the template with sample data so the
// design can be reviewed in a browser without touching n8n or sending anything.
const fs = require('fs');
const path = require('path');
const { renderLead } = require('./render.js');

const TEMPLATE = fs.readFileSync(path.join(__dirname, 'outreach_email.html'), 'utf8');

const cfg = {
  senderFirstName: 'Ayodele',
  senderRole: 'Founder',
  companyName: 'Smart Automations',
  offerLine: 'I build practical automation workflows that connect the tools a business already uses, so routine steps like lead routing, follow-ups, and record keeping happen in the background while the team stays on customers.',
  painLine: 'With most businesses I speak to, the bottleneck is not demand. It is what happens after an enquiry arrives: it sits in WhatsApp or a form, gets copied into a sheet by hand, and someone chases the update.',
  ask: 'Want me to send the 90 second demo?',
  postalAddress: 'Lagos, Nigeria',
  unsubscribeLine: 'Reply stop and I will not contact you again.',
  demoUrl: ''
};

const lead = {
  firstName: 'Chelsea',
  email: 'c.obi@harbourlinefreight.ng',
  company: 'Harbourline Freight',
  observation: 'I saw Harbourline listed under freight forwarding and your site mentions clearing and forwarding for importers.'
};

const withDemo = renderLead(lead, Object.assign({}, cfg, { demoUrl: 'https://drive.google.com/file/d/EXAMPLE/view' }), TEMPLATE);
const withoutDemo = renderLead(lead, cfg, TEMPLATE);
const bare = renderLead({ firstName: '', email: 'info@example.ng', company: 'Example Trading Co' }, cfg, TEMPLATE);

fs.writeFileSync(path.join(__dirname, 'preview-with-demo.html'), withDemo.html);
fs.writeFileSync(path.join(__dirname, 'preview.html'), withoutDemo.html);
fs.writeFileSync(path.join(__dirname, 'preview-bare.html'), bare.html);
fs.writeFileSync(path.join(__dirname, 'preview.txt'), withoutDemo.text);

console.log('subject        :', withoutDemo.subject);
console.log('no-demo tokens :', (withoutDemo.html.match(/\{\{/g) || []).length);
console.log('bare greeting  :', /Hi,/.test(bare.html) ? 'Hi,' : 'BAD');
