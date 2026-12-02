function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function sentenceCase(s) {
  var t = String(s || '').trim();
  if (!t) return t;
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function oneLine(s) {
  return String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
}

function renderLead(lead, cfg, TEMPLATE) {
  cfg = cfg || {};
  var company = oneLine(lead.company);
  var email = oneLine(lead.email);
  var firstName = oneLine(lead.firstName);

  if (!company) return { skip: 'no company name' };
  if (!email || email.indexOf('@') < 0) return { skip: 'no usable email' };

  var senderName = oneLine(cfg.senderFirstName) || 'Ayodele';
  var senderRole = oneLine(cfg.senderRole) || 'Founder';
  var senderCompany = oneLine(cfg.companyName) || 'Smart Automations';
  var offerLine = oneLine(cfg.offerLine);
  var painLine = oneLine(cfg.painLine);
  var ask = oneLine(cfg.ask);
  var postal = oneLine(cfg.postalAddress);
  var unsub = oneLine(cfg.unsubscribeLine);
  var demoUrl = oneLine(cfg.demoUrl);
  var observation = oneLine(lead.observation);

  var subject = oneLine(cfg.subjectLine) || ('Enquiry follow-up at ' + company);

  var greeting = firstName ? ('Hi ' + esc(firstName) + ',') : 'Hi,';

  var observationBlock = observation
    ? ('              <p style="margin:0 0 18px 0;">' + esc(observation) + '</p>\n')
    : '';

  var ctaBlock;
  if (demoUrl) {
    ctaBlock = [
      '          <tr>',
      '            <td class="pad" style="padding:28px 40px 0 40px;">',
      '              <table role="presentation" cellpadding="0" cellspacing="0" border="0" class="btn-cell">',
      '                <tr>',
      '                  <td bgcolor="#15524A" style="background-color:#15524A; border-radius:6px;">',
      '                    <a class="btn" href="' + esc(demoUrl) + '" target="_blank" style="display:inline-block; padding:13px 26px; font-family:-apple-system,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif; font-size:15px; line-height:20px; font-weight:600; color:#FFFFFF; text-decoration:none; border-radius:6px;">Watch the 90 second demo</a>',
      '                  </td>',
      '                </tr>',
      '              </table>',
      '              <p style="margin:12px 0 0 0; font-family:-apple-system,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif; font-size:13px; line-height:20px; color:#8A939D;">Sound off is fine. It reads from the screen.</p>',
      '            </td>',
      '          </tr>',
      ''
    ].join('\n');
  } else {
    ctaBlock = [
      '          <tr>',
      '            <td class="pad" style="padding:26px 40px 0 40px;">',
      '              <p style="margin:0; font-family:-apple-system,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif; font-size:15px; line-height:24px; color:#15524A; font-weight:600;">Just reply to this email and I will send it over.</p>',
      '            </td>',
      '          </tr>',
      ''
    ].join('\n');
  }

  var html = TEMPLATE
    .replace(/\{\{SUBJECT\}\}/g, esc(subject))
    .replace(/\{\{COMPANY_NAME\}\}/g, esc(senderCompany))
    .replace(/\{\{SENDER_ROLE\}\}/g, esc(senderRole))
    .replace(/\{\{HEADLINE\}\}/g, esc(sentenceCase(subject)))
    .replace(/\{\{GREETING\}\}/g, greeting)
    .replace(/\{\{OBSERVATION_BLOCK\}\}/g, observationBlock)
    .replace(/\{\{PAIN_LINE\}\}/g, esc(painLine))
    .replace(/\{\{OFFER_LINE\}\}/g, esc(offerLine))
    .replace(/\{\{ASK\}\}/g, esc(ask))
    .replace(/\{\{CTA_BLOCK\}\}/g, ctaBlock)
    .replace(/\{\{SENDER_NAME\}\}/g, esc(senderName))
    .replace(/\{\{POSTAL_ADDRESS\}\}/g, esc(postal))
    .replace(/\{\{UNSUBSCRIBE_LINE\}\}/g, esc(unsub))
    .replace(/\{\{PREHEADER\}\}/g, esc(sentenceCase(subject)));

  html = html.replace(/\n{3,}/g, '\n\n');

  var textLines = [];
  textLines.push(sentenceCase(subject));
  textLines.push('');
  textLines.push(greeting);
  textLines.push('');
  if (observation) { textLines.push(observation); textLines.push(''); }
  if (painLine) { textLines.push(painLine); textLines.push(''); }
  if (offerLine) { textLines.push(offerLine); textLines.push(''); }
  if (ask) { textLines.push(ask); textLines.push(''); }
  if (demoUrl) { textLines.push('Demo: ' + demoUrl); textLines.push(''); }
  textLines.push(senderName);
  textLines.push(senderRole + ', ' + senderCompany);
  textLines.push('');
  textLines.push(postal);
  textLines.push(unsub);

  var text = textLines.join('\n').replace(/\n{3,}/g, '\n\n');

  return { subject: subject, html: html, text: text, skip: null };
}



const TEMPLATE = [
  `<!doctype html>`,
  `<html lang="en" dir="ltr" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">`,
  `<head>`,
  `  <meta charset="utf-8">`,
  `  <meta name="viewport" content="width=device-width, initial-scale=1">`,
  `  <meta http-equiv="X-UA-Compatible" content="IE=edge">`,
  `  <meta name="format-detection" content="telephone=no,address=no,email=no,date=no">`,
  `  <meta name="color-scheme" content="light only">`,
  `  <meta name="supported-color-schemes" content="light">`,
  `  <title>{{SUBJECT}}</title>`,
  `  <!--[if mso]>`,
  `  <noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript>`,
  `  <![endif]-->`,
  `  <style>`,
  `    /* Progressive enhancement only. Every rule below has an inline twin,`,
  `       because Gmail strips most <style> blocks and Outlook ignores most of it. */`,
  `    body { margin:0 !important; padding:0 !important; width:100% !important; }`,
  `    table { border-collapse:collapse; }`,
  `    img { border:0; line-height:100%; outline:none; text-decoration:none; }`,
  `    a { text-decoration:none; }`,
  `    .btn:hover { background-color:#1C6B60 !important; }`,
  `    @media screen and (max-width:600px) {`,
  `      .wrap { width:100% !important; }`,
  `      .pad { padding-left:24px !important; padding-right:24px !important; }`,
  `      .h1 { font-size:19px !important; line-height:27px !important; }`,
  `      .btn-cell { width:100% !important; }`,
  `      .btn { display:block !important; }`,
  `    }`,
  `  </style>`,
  `</head>`,
  `<body style="margin:0; padding:0; width:100%; background-color:#F2F0EB; -webkit-text-size-adjust:100%; -ms-text-size-adjust:100%;">`,
  ``,
  `  <div style="display:none; font-size:1px; color:#F2F0EB; line-height:1px; max-height:0; max-width:0; opacity:0; overflow:hidden;">{{PREHEADER}}</div>`,
  ``,
  `  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#F2F0EB" style="background-color:#F2F0EB;">`,
  `    <tr>`,
  `      <td align="center" style="padding:32px 12px;">`,
  ``,
  `        <table role="presentation" class="wrap" width="600" cellpadding="0" cellspacing="0" border="0" bgcolor="#FFFFFF" style="width:600px; max-width:600px; background-color:#FFFFFF; border:1px solid #E6E2D9; border-radius:10px;">`,
  ``,
  `          <!-- Masthead -->`,
  `          <tr>`,
  `            <td class="pad" style="padding:32px 40px 0 40px;">`,
  `              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">`,
  `                <tr>`,
  `                  <td align="left" style="font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif; font-size:15px; line-height:20px; font-weight:700; letter-spacing:0.2px; color:#1A2129;">`,
  `                    {{COMPANY_NAME}}`,
  `                  </td>`,
  `                </tr>`,
  `              </table>`,
  `              <table role="presentation" cellpadding="0" cellspacing="0" border="0">`,
  `                <tr><td height="16" style="height:16px; line-height:16px; font-size:0;">&nbsp;</td></tr>`,
  `                <tr><td width="44" height="2" bgcolor="#15524A" style="width:44px; height:2px; line-height:2px; font-size:0; background-color:#15524A;">&nbsp;</td></tr>`,
  `              </table>`,
  `            </td>`,
  `          </tr>`,
  ``,
  `          <!-- Subject, repeated as the headline -->`,
  `          <tr>`,
  `            <td class="pad" style="padding:28px 40px 0 40px;">`,
  `              <h1 class="h1" style="margin:0; font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif; font-size:21px; line-height:30px; font-weight:600; letter-spacing:-0.1px; color:#1A2129;">`,
  `                {{HEADLINE}}`,
  `              </h1>`,
  `            </td>`,
  `          </tr>`,
  ``,
  `          <!-- Body -->`,
  `          <tr>`,
  `            <td class="pad" style="padding:22px 40px 0 40px; font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif; font-size:16px; line-height:27px; color:#3F4854;">`,
  `              <p style="margin:0 0 18px 0;">{{GREETING}}</p>`,
  `{{OBSERVATION_BLOCK}}`,
  `              <p style="margin:0 0 18px 0;">{{PAIN_LINE}}</p>`,
  `              <p style="margin:0 0 18px 0;">{{OFFER_LINE}}</p>`,
  `              <p style="margin:0;">{{ASK}}</p>`,
  `            </td>`,
  `          </tr>`,
  ``,
  `{{CTA_BLOCK}}`,
  ``,
  `          <!-- Signature -->`,
  `          <tr>`,
  `            <td class="pad" style="padding:32px 40px 0 40px;">`,
  `              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">`,
  `                <tr><td height="1" bgcolor="#E6E2D9" style="height:1px; line-height:1px; font-size:0; background-color:#E6E2D9;">&nbsp;</td></tr>`,
  `              </table>`,
  `            </td>`,
  `          </tr>`,
  `          <tr>`,
  `            <td class="pad" style="padding:20px 40px 0 40px; font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">`,
  `              <p style="margin:0; font-size:15px; line-height:22px; font-weight:600; color:#1A2129;">{{SENDER_NAME}}</p>`,
  `              <p style="margin:2px 0 0 0; font-size:14px; line-height:21px; color:#8A939D;">{{SENDER_ROLE}}, {{COMPANY_NAME}}</p>`,
  `            </td>`,
  `          </tr>`,
  ``,
  `          <!-- Footer -->`,
  `          <tr>`,
  `            <td class="pad" style="padding:28px 40px 32px 40px;">`,
  `              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">`,
  `                <tr><td height="1" bgcolor="#E6E2D9" style="height:1px; line-height:1px; font-size:0; background-color:#E6E2D9;">&nbsp;</td></tr>`,
  `              </table>`,
  `              <p style="margin:16px 0 0 0; font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif; font-size:12px; line-height:19px; color:#969EA7;">`,
  `                {{POSTAL_ADDRESS}}<br>`,
  `                {{UNSUBSCRIBE_LINE}}`,
  `              </p>`,
  `            </td>`,
  `          </tr>`,
  ``,
  `        </table>`,
  ``,
  `      </td>`,
  `    </tr>`,
  `  </table>`,
  `</body>`,
  `</html>`,
  ``
].join('\n');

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
