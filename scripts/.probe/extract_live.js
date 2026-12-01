// Deterministic contact extractor with per-source parser strategies.
// No model calls. Emits contact items plus exactly one summary item per source.
const cfg = $('Scrape Config').first().json || {};
const runId = String(cfg.run_id || '');
const runStartedAt = String(cfg.run_started_at || '');

function currentSource() {
  try { const paired = $('Loop Over Sources').item; if (paired && paired.json) return paired.json; } catch (e) {}
  try { const all = $('Loop Over Sources').all(); if (all && all.length) return all[all.length - 1].json || {}; } catch (e) {}
  try { return $('Loop Over Sources').first().json || {}; } catch (e) {}
  return {};
}

const src = currentSource();
const sourceUrl = String(src.url || '');
const sourceName = String(src.source_name || '');
const directoryCategory = String(src.directory_category || '');
const parserStrategy = String(src.parser || 'auto').toLowerCase();

let sourceHost = '';
try { sourceHost = new URL(sourceUrl).hostname.replace(/^www\./i, '').toLowerCase(); } catch (e) {}

function summary(status, count, err) {
  return { json: {
    _row_kind: 'summary', run_id: runId, run_started_at: runStartedAt,
    source_name: sourceName || '(unnamed source)', source_url: sourceUrl,
    status: status, contact_count: count, error: String(err || '')
  } };
}

const JARGON_LINE_RE = /^(skip to (main )?content|home|about( us)?|contact( us)?|login|log in|sign in|sign up|register|search|filter|browse|categories|all categories|locations|states|cities|advertise( with us)?|add (your )?business|add listing|submit listing|privacy policy|terms( & conditions| of service| of use)?|cookie policy|faq|help|support|blog|news|careers|jobs|events|copyright|all rights reserved|follow us|share|read more|view more|learn more|see all|load more|next|previous|prev|menu|close|accept|decline|powered by|claim this business|write a review|verified|featured|sponsored|back to top)$/i;
const JARGON_NAME_RE = /^(home|login|register|sign up|sign in|search|contact us|about us|privacy policy|terms|categories|listings|directory|businesses|startups|vendors|nigeria|lagos|abuja|rivers|kano|unknown|untitled|menu|navigation|cookie|copyright|vconnect|connectnigeria|businesslist|ngcontacts|9jadirectory|nigeriayponline|lagoschamber|elannigeria|lagosinnovates|startupmaphub|technaija|read more|view profile|apply filters|select state|select business type|stay updated|subscribe|newsletter|install app|download app|get the app|follow us|share this)$/i;
const JUNK_EMAIL_RE = /(noreply|no-reply|donotreply|mailer-daemon|postmaster|webmaster|hostmaster|abuse|privacy|dmca|example\.com|sentry\.io|wixpress\.com|wordpress|cloudflare|w3\.org|schema\.org|googleapis|gstatic|jquery|bootstrap|fontawesome)/i;
const JUNK_DOMAIN_RE = /(google\.com|googleapis\.com|gstatic\.com|googletagmanager\.com|google-analytics\.com|doubleclick\.net|facebook\.com\/sharer|facebook\.com\/tr|connect\.facebook\.net|w3\.org|schema\.org|cloudflare\.com|jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com|gravatar\.com|wp-content|wp-includes|youtube\.com\/embed|vimeo\.com|apple\.com\/app-store|play\.google\.com|whatsapp\.com\/send|api\.whatsapp\.com|t\.me\/share)/i;
const CHALLENGE_PAGE_RE = /(just a moment\.\.\.|performing security verification|enable javascript and cookies to continue|cf-browser-verification|attention required!? \| cloudflare|ddos-guard|bot protection|access denied|403 forbidden|request blocked)/i;
const PROFILE_PATH_RE = /\/(company|companies|business|businesses|listing|listings|vendor|vendors|profile|profiles|startup|startups|member|members|directory)\//i;

const emailRe = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const phoneRe = /(?:\+?234|0)[\s.-]?[789][01]\d[\s.-]?\d{3}[\s.-]?\d{4}|\+234[\s.-]?\d{1,3}[\s.-]?\d{3}[\s.-]?\d{3,4}|\b0[1-9]\d[\s.-]?\d{3,4}[\s.-]?\d{3,4}\b/g;
const urlRe = /https?:\/\/[^\s)"'<>\]]+/gi;

const SECTOR_RULES = [
  { label: 'FinTech & Financial Services', re: /\b(fintech|bank|banking|payment|wallet|lending|loan|credit|insurtech|insurance|microfinance|investment|wealth|capital|finance|financial)\b/i },
  { label: 'Logistics, Transport & Supply Chain', re: /\b(logistics|freight|cargo|haulage|courier|delivery|shipping|supply chain|fleet|transport|warehousing|clearing)\b/i },
  { label: 'Energy, Solar & Power', re: /\b(solar|inverter|renewable|energy|power|battery|generator|oil & gas|petroleum|electrical)\b/i },
  { label: 'Software, IT & AI', re: /\b(software|saas|ai\b|artificial intelligence|cloud|cybersecurity|data|analytics|tech|technology|it solutions|web development|mobile app|erp|automation)\b/i },
  { label: 'HealthTech & Healthcare', re: /\b(health|healthtech|hospital|clinic|pharma|pharmaceutical|medical|diagnostic|dental|wellness|telemedicine)\b/i },
  { label: 'AgriTech & Agriculture', re: /\b(agritech|agric|agriculture|farm|farming|agro|livestock|poultry|food processing|commodity)\b/i },
  { label: 'Real Estate & Construction', re: /\b(real estate|property|properties|construction|engineering|architect|building|estate|facility management|housing)\b/i },
  { label: 'E-Commerce & Retail', re: /\b(e-commerce|ecommerce|retail|store|marketplace|wholesale|supermarket|consumer goods|fmcg|fashion|apparel)\b/i },
  { label: 'EdTech & Education', re: /\b(edtech|education|school|academy|training|learning|university|institute|tutoring)\b/i },
  { label: 'Manufacturing & Industrial', re: /\b(manufacturing|manufacturer|factory|industrial|equipment|machinery|packaging|plastics|chemical)\b/i },
  { label: 'Media, Marketing & Creative', re: /\b(marketing|advertising|media|agency|branding|pr\b|public relations|creative|studio|production|digital marketing)\b/i },
  { label: 'Consulting & Professional Services', re: /\b(consulting|consultancy|legal|law firm|accounting|audit|tax|hr\b|human resources|recruitment|advisory)\b/i }
];

function detectBusinessCategory(text, fallbackCategory) {
  let bestLabel = '';
  let bestScore = 0;
  for (const rule of SECTOR_RULES) {
    const matches = text.match(new RegExp(rule.re.source, 'gi'));
    const score = matches ? matches.length : 0;
    if (score > bestScore) { bestScore = score; bestLabel = rule.label; }
  }
  return bestLabel || fallbackCategory || 'General Business';
}

function classifyEntity(text, name) {
  const productSignals = /\b(product|pricing|buy now|add to cart|plan|starter|pro|enterprise|subscription|feature|version|v\d+|app|platform|tool|kit|device|model|pack|bundle|api|sdk)\b/i;
  const companySignals = /\b(ltd|limited|llc|inc|plc|corp|company|enterprise|group|holdings|solutions|services|agency|consultancy|studio|ventures|associates|partners|nigeria)\b/i;
  const prodScore = (text.match(new RegExp(productSignals.source, 'gi')) || []).length + (productSignals.test(name) ? 2 : 0);
  const compScore = (text.match(new RegExp(companySignals.source, 'gi')) || []).length + (companySignals.test(name) ? 2 : 0);
  return prodScore > compScore ? 'Product' : 'Company';
}

function cleanTextLines(raw) {
  return String(raw || '').split(/\r?\n/)
    .map(function (l) { return l.replace(/\s+/g, ' ').trim(); })
    .filter(function (l) {
      if (!l || l.length < 3) return false;
      if (JARGON_LINE_RE.test(l)) return false;
      if (/^[\W_]+$/.test(l)) return false;
      return true;
    });
}

function uniqClean(arr, normalizer) {
  const outArr = [];
  const seen = new Set();
  for (const raw of arr) {
    const val = normalizer ? normalizer(raw) : String(raw || '').trim();
    if (!val) continue;
    const key = val.toLowerCase();
    if (!seen.has(key)) { seen.add(key); outArr.push(val); }
  }
  return outArr;
}

function hasContact(c) {
  return c.emails.length > 0 || c.phones.length > 0 || c.websites.length > 0 || c.instagram.length > 0 || c.xAccounts.length > 0 || c.linkedin.length > 0;
}

function extractContactsFromBlock(blockText) {
  const emails = uniqClean(blockText.match(emailRe) || [], function (e) { return e.replace(/[.,;:!?)\"']+$/, '').trim(); })
    .filter(function (e) { return !/\.(png|jpg|jpeg|gif|webp|svg|css|js|woff|ttf)$/i.test(e); })
    .filter(function (e) { return !JUNK_EMAIL_RE.test(e); });
  const phones = uniqClean(blockText.match(phoneRe) || [], function (p) { return p.replace(/[.,;:!?)\"']+$/, '').replace(/\s+/g, ' ').trim(); })
    .filter(function (p) {
      const digits = p.replace(/\D/g, '');
      if (digits.length < 10 || digits.length > 14) return false;
      if (/^(\d)\1+$/.test(digits)) return false;
      return true;
    });
  const urls = uniqClean(blockText.match(urlRe) || [], function (u) { return u.replace(/[.,;:!?)\"'\]]+$/, '').trim(); })
    .filter(function (u) { return !/\.(png|jpg|jpeg|gif|webp|svg|css|js|ico|woff2?|ttf|pdf|zip)(\?.*)?$/i.test(u); })
    .filter(function (u) { return !JUNK_DOMAIN_RE.test(u); });

  const websites = [];
  const instagram = [];
  const xAccounts = [];
  const linkedin = [];
  const brand = sourceHost ? sourceHost.split('.')[0] : '';
  const isOwnSocial = function (u) { return brand && String(u).toLowerCase().indexOf(brand) !== -1; };
  for (const u of urls) {
    try {
      const parsed = new URL(u);
      const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();
      if (host.includes('instagram.com') || host.includes('facebook.com') || host.includes('tiktok.com') || host.includes('youtube.com')) {
        if (isOwnSocial(u)) continue;
        if (host.includes('instagram.com') && !/\/(p|reel|explore|accounts)\//i.test(parsed.pathname) && parsed.pathname.length > 1) instagram.push(u);
      } else if (host === 'x.com' || host.endsWith('.x.com') || host === 'twitter.com' || host.endsWith('.twitter.com')) {
        if (isOwnSocial(u)) continue;
        if (!/\/(intent|share|home|search|hashtag)\b/i.test(parsed.pathname) && parsed.pathname.length > 1) xAccounts.push(u);
      } else if (host.includes('linkedin.com')) {
        if (isOwnSocial(u)) continue;
        if (/\/(company|in|showcase)\//i.test(parsed.pathname)) linkedin.push(u);
      } else if (sourceHost && (host === sourceHost || host.endsWith('.' + sourceHost))) {
        continue;
      } else {
        websites.push(u);
      }
    } catch (e) {}
  }
  return { emails: emails, phones: phones, websites: websites, instagram: instagram, xAccounts: xAccounts, linkedin: linkedin };
}

function cleanEntityName(raw) {
  let cleaned = String(raw || '')
    .replace(/^#{1,6}\s*/, '')
    .replace(/^\s*\d{1,3}\\?[.)]\s+/, '')
    .replace(/^\[([^\]]{2,90})\]\([^)]*\)$/, '$1')
    .replace(/^[-*â€¢]\s+/, '')
    .replace(/\*\*/g, '')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .trim();
  cleaned = cleaned.replace(/\s*[-|â€“â€”:]\s*(lagos|abuja|nigeria|verified|sponsored|featured|view profile|contact us)\b.*$/i, '').trim();
  cleaned = cleaned.replace(/[|,;.]+$/, '').trim();
  if (cleaned.length < 3 || cleaned.length > 90) return '';
  if (/^https?:\/\//i.test(cleaned)) return '';
  if (/@/.test(cleaned)) return '';
  if (/^\+?\d[\d\s()-]{6,}$/.test(cleaned)) return '';
  if (/^\d+$/.test(cleaned)) return '';
  if (JARGON_NAME_RE.test(cleaned)) return '';
  const stopWords = (cleaned.match(/\b(the|and|for|with|from|that|this|are|our|your|we)\b/gi) || []).length;
  if (stopWords >= 3) return '';
  return cleaned;
}

function nameFromEntry(text) {
  let s = String(text || '').replace(/^\s*\d{1,3}\\?[.)]\s*/, '').trim();
  s = s.split(/\b(?:Nature of Business|Contact Person|Contact|Address|Email|Phone|Website|Location)\s*:/i)[0];
  s = s.split(/\s+[â€“â€”-]\s+/)[0];
  s = s.replace(/^(.+?)\s+\d{1,4}[A-Za-z]{0,3}[,.]?\s+.*$/, '$1');
  if (s.split(/\s+/).length > 9) s = s.split(/\s+/).slice(0, 9).join(' ');
  return cleanEntityName(s);
}

function extractNameFromBlock(lines, fallbackTitle) {
  for (const line of lines.slice(0, 6)) {
    const cleaned = cleanEntityName(line);
    if (cleaned) return cleaned;
  }
  return cleanEntityName(fallbackTitle) || '';
}

const candidates = [];
function addCandidate(rawName, blockText) {
  const name = trimAddressTail(cleanEntityName(rawName));
  if (!name) return;
  const contacts = extractContactsFromBlock(blockText);
  if (!hasContact(contacts)) return;
  candidates.push({ name: name, text: blockText, contacts: contacts });
}


const ID_CELL_RE = /^(?:[A-Z]{2,6}[\/\-]\d{2,4}[\/\-]\d{2,6}|[A-Z]{1,5}\d{4,})$/i;

function trimAddressTail(raw) {
  let t = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!t) return t;
  const suf = t.match(/\b(limited|ltd|plc|company|enterprises|incorporated|inc)\b\.?/i);
  if (suf && suf.index > 2) {
    t = t.slice(0, suf.index + suf[0].length);
  } else {
    t = t.split(/\s+(?:street|road|avenue|close|crescent|bus[\s-]?stop|roundabout|expressway|plaza|estate|layout|drive|lane)\b.*$/i)[0];
    t = t.split(/\s+(?:Mr|Mrs|Miss|Ms|Dr|Chief|Engr|Alhaji)\.?\s+[A-Z]\w*\b.*$/)[0];
    const lead = t.match(/^(.{4,}?)\s+\d{1,4}[A-Z]?(?:[\/,]\d{1,4})?\s+/);
    if (lead) t = lead[1];
  }
  return t.replace(/[\s,;:-]+$/, '').trim();
}

function parseTables(text) {
  const lines = String(text || '').split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].indexOf('|') === -1) continue;
    const run = [];
    let j = i;
    while (j < lines.length && lines[j].indexOf('|') !== -1) { run.push(lines[j]); j++; }
    i = j - 1;
    if (run.length < 2) continue;
    const rows = run.map(function (l) {
      return l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(function (c) { return c.trim(); });
    });
    const header = rows[0].map(function (h) { return h.toLowerCase(); });
    let nameIdx = -1;
    for (let h = 0; h < header.length; h++) {
      if (/(business|company|name|vendor|startup|member|organisation|organization)/.test(header[h]) && !/(id|number|no\.?|phone|email|location)/.test(header[h])) { nameIdx = h; break; }
    }
    if (nameIdx < 0) nameIdx = 0;
    for (let r = 1; r < rows.length; r++) {
      const cells = rows[r];
      if (!cells.length) continue;
      let blank = true;
      for (const c of cells) { if (c && !/^:?-{2,}:?$/.test(c)) { blank = false; break; } }
      if (blank) continue;
      const block = cells.join(' | ');
      let name = String(cells[nameIdx] || '').trim();
      if (ID_CELL_RE.test(name)) {
        for (const c of cells) {
          if (!c || c === name) continue;
          if (ID_CELL_RE.test(c)) continue;
          if (/@/.test(c)) continue;
          if (/^https?:\/\//i.test(c)) continue;
          if (/^[+\d(][\d\s()\/-]{5,}$/.test(c)) continue;
          if (c.length < 3 || c.length > 90) continue;
          name = c;
          break;
        }
      }
      if (!name || /@/.test(name) || /^[+\d(]/.test(name) || name.length > 90) {
        name = '';
        for (const c of cells) {
          if (!c || /@/.test(c)) continue;
          if (/^[+\d(][\d\s()\-]{6,}$/.test(c)) continue;
          if (c.length >= 3 && c.length <= 90) { name = c; break; }
        }
      }
      addCandidate(name, block);
    }
  }
}

function parseNumbered(text) {
  const parts = String(text || '').split(/\n(?=\s*\d{1,3}\\?[.)]\s+[A-Z0-9])/);
  for (const p of parts) {
    const clean = p.trim();
    if (clean.length < 25) continue;
    const name = nameFromEntry(clean);
    if (!name) continue;
    addCandidate(name, clean);
  }
}

function parseProfileLinks(text, linksObj) {
  const matches = [];
  const re = /\[([^\]\n]{2,90})\]\((https?:\/\/[^) \n]+)\)/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    if (PROFILE_PATH_RE.test(m[2])) matches.push({ index: m.index, end: m.index + m[0].length, name: m[1] });
  }
  for (let i = 0; i < matches.length; i++) {
    const anchor = matches[i];
    const start = anchor.end;
    const stop = i + 1 < matches.length ? matches[i + 1].index : Math.min(text.length, start + 900);
    const block = anchor.name + '\n' + text.slice(start, Math.min(stop, start + 900));
    addCandidate(anchor.name, block);
  }
  if (linksObj && Array.isArray(linksObj.internal)) {
    for (const l of linksObj.internal) {
      if (!l || !l.text || !PROFILE_PATH_RE.test(String(l.href || ''))) continue;
      const idx = text.indexOf(l.text);
      const block = idx >= 0 ? text.slice(idx, idx + 700) : l.text;
      addCandidate(l.text, block);
    }
  }
}

function parseHeadings(text) {
  const blocks = String(text || '').split(/\n(?=#{1,4}\s+)|(?:\n-{3,}\n)|(?:\n\*{3,}\n)/)
    .map(function (b) { return b.trim(); })
    .filter(function (b) { return b.length >= 25; });
  for (const b of blocks) {
    const lines = cleanTextLines(b);
    const name = extractNameFromBlock(lines, '');
    if (!name) continue;
    const probe = extractContactsFromBlock(b);
    const totalContacts = probe.emails.length + probe.phones.length;
    if (totalContacts > 3 && b.split(/\r?\n/).length > 20) continue;
    addCandidate(name, b);
  }
}

function recordKey(name, c) {
  const norm = String(name || '').toLowerCase().replace(/\s+/g, ' ').trim();
  const first = c.emails[0] || c.phones[0] || c.websites[0] || c.instagram[0] || c.xAccounts[0] || c.linkedin[0] || '';
  return norm + '|' + String(first).toLowerCase();
}

const items = $input.all();
let resultObj = null;
let crawlError = '';
for (const it of items) {
  const j = it.json || {};
  if (j.error || j.errorMessage) crawlError = String((j.error && (j.error.message || j.error)) || j.errorMessage || 'crawl error');
  let candidate = null;
  if (Array.isArray(j.results) && j.results[0]) candidate = j.results[0];
  else if (j.markdown || j.html || j.cleaned_html || j.fit_html) candidate = j;
  if (candidate) { resultObj = candidate; break; }
}
if (!resultObj) return [summary('crawl_failed', 0, crawlError || 'no crawl result')];
if (resultObj.success === false) return [summary('crawl_failed', 0, String(resultObj.error_message || 'crawl success=false'))];

const mdObj = resultObj.markdown;
let md = '';
if (mdObj && typeof mdObj === 'object') md = mdObj.fit_markdown || mdObj.raw_markdown || mdObj.markdown_with_citations || '';
else if (typeof mdObj === 'string') md = mdObj;
if (!md) md = typeof resultObj.extracted_content === 'string' ? resultObj.extracted_content : (resultObj.text || '');
md = String(md || '');
if (!md.trim()) return [summary('ok_empty', 0, 'empty page body')];

const pageTitle = String((resultObj.metadata && (resultObj.metadata.title || resultObj.metadata['og:title'])) || resultObj.title || '');
if (CHALLENGE_PAGE_RE.test(pageTitle) || CHALLENGE_PAGE_RE.test(md.slice(0, 800))) {
  return [summary('challenged', 0, ('challenge page: ' + pageTitle).slice(0, 120))];
}

const cleanedLines = cleanTextLines(md);
const cleanedFullText = cleanedLines.join('\n');
if (!cleanedFullText.trim()) return [summary('ok_empty', 0, 'no readable text')];

if (parserStrategy === 'table') parseTables(cleanedFullText);
else if (parserStrategy === 'numbered') parseNumbered(cleanedFullText);
else if (parserStrategy === 'profile_links') parseProfileLinks(cleanedFullText, resultObj.links);
else if (parserStrategy === 'headings') parseHeadings(cleanedFullText);
else { parseTables(cleanedFullText); parseNumbered(cleanedFullText); parseProfileLinks(cleanedFullText, resultObj.links); parseHeadings(cleanedFullText); }
if (candidates.length === 0 && parserStrategy !== 'auto' && parserStrategy !== 'headings') parseHeadings(cleanedFullText);

const out = [];
const seen = new Set();
for (const rec of candidates) {
  const normKey = rec.name.toLowerCase().replace(/\s+/g, ' ').trim();
  if (!normKey || seen.has(normKey)) continue;
  seen.add(normKey);
  const entityType = classifyEntity(rec.text, rec.name);
  const businessCategory = detectBusinessCategory(rec.text, directoryCategory);
  const c = rec.contacts;
  out.push({ json: {
    date_scraped: new Date().toISOString(),
    source_name: sourceName,
    directory_category: directoryCategory,
    source_url: sourceUrl,
    company_or_product_name: rec.name,
    entity_type: entityType,
    business_category: businessCategory,
    emails: c.emails.join(' | '),
    phone_numbers: c.phones.join(' | '),
    websites: c.websites.join(' | '),
    instagram: c.instagram.join(' | '),
    x_accounts: c.xAccounts.join(' | '),
    linkedin: c.linkedin.join(' | '),
    email_count: c.emails.length,
    phone_count: c.phones.length,
    website_count: c.websites.length,
    instagram_count: c.instagram.length,
    x_count: c.xAccounts.length,
    linkedin_count: c.linkedin.length,
    record_key: recordKey(rec.name, c),
    _row_kind: 'contact'
  }});
}
out.push(summary(out.length > 0 ? 'ok_contacts' : 'ok_empty', out.length, ''));
return out;
