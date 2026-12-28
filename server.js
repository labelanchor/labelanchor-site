// labelanchor.com website.
// Serves the static site in ./labelwell and handles the contact form (sends via Brevo).
// This is the same behaviour the site had when it was served by the pagesnap app.
const express = require('express');
const path = require('path');

const SITE_DIR = path.join(__dirname, 'labelwell');
const TO = process.env.LABELWELL_TO || 'contact@labelanchor.com';
const FROM = process.env.ALERT_FROM || 'PageSnap Alerts <alerts@pagesnap-wo8r.onrender.com>';
const KEY = () => process.env.BREVO_API_KEY || '';

const hits = new Map(); // ip -> [timestamps]
const WINDOW = 3600 * 1000, LIMIT = 5;

function allow(ip) {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter(t => now - t < WINDOW);
  if (arr.length >= LIMIT) { hits.set(ip, arr); return false; }
  arr.push(now); hits.set(ip, arr);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some(t => now - t < WINDOW)) hits.delete(k);
  return true;
}

const clean = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, max);

function clientIp(req) {
  return (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || 'unknown';
}

async function contact(req, res) {
  const b = req.body || {};
  if (b.website) return res.status(200).json({ ok: true }); // honeypot: silently drop
  const name = clean(b.name, 100), email = clean(b.email, 150), service = clean(b.service, 60), message = clean(b.message, 2000);
  const company = clean(b.company, 120), volume = clean(b.volume, 60), timeline = clean(b.timeline, 60), source = clean(b.source, 80);
  if (!name || !message || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || String(b.name || '').length > 100 || String(b.email || '').length > 150 || String(b.message || '').length > 2000) {
    return res.status(400).json({ ok: false, error: 'Please check the form fields.' });
  }
  if (!allow(clientIp(req))) return res.status(429).json({ ok: false, error: 'Too many requests. Try again later.' });
  if (!KEY()) return res.status(503).json({ ok: false, error: 'Email is not configured.' });
  const m = FROM.match(/^(.*?)\s*<([^>]+)>$/);
  const sender = m ? { name: 'LabelAnchor site', email: m[2] } : { email: FROM };
  const text = `New message from the contact form on labelanchor.com (contact@labelanchor.com)\n\nName: ${name}\nEmail: ${email}\nCompany: ${company}\nService: ${service}\nItem volume: ${volume}\nTimeline: ${timeline}\nHow they found us: ${source}\n\nMessage:\n${message}\n`;
  try {
    const r = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': KEY(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ sender, to: [{ email: TO }], replyTo: { email, name }, subject: 'LabelAnchor contact form: ' + name, textContent: text }),
      signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) { console.log('[labelanchor] brevo failed HTTP', r.status); return res.status(502).json({ ok: false, error: 'Could not send. Please try again.' }); }
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.log('[labelanchor] send error', e.message);
    return res.status(502).json({ ok: false, error: 'Could not send. Please try again.' });
  }
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '200kb' }));
app.use(express.urlencoded({ extended: false }));

const stat = express.static(SITE_DIR, { extensions: ['html'], maxAge: '5m' });

app.use((req, res, next) => {
  // www -> apex
  if (/^www\./i.test(req.hostname || '')) return res.redirect(301, 'https://labelanchor.com' + req.originalUrl);
  // old /labelwell/... paths -> clean paths
  if (req.path === '/labelwell' || req.path.startsWith('/labelwell/')) return res.redirect(301, req.originalUrl.replace(/^\/labelwell/, '') || '/');
  // contact form
  if (req.method === 'POST' && req.path === '/contact') return contact(req, res);
  // .html -> clean URL
  if ((req.method === 'GET' || req.method === 'HEAD') && /\.html$/i.test(req.path)) {
    const p = req.path.replace(/\/index\.html$/i, '/').replace(/\.html$/i, '');
    const q = req.originalUrl.includes('?') ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : '';
    return res.redirect(301, (p || '/') + q);
  }
  if (req.method === 'GET' || req.method === 'HEAD') return stat(req, res, () => res.status(404).sendFile(path.join(SITE_DIR, '404.html')));
  return next();
});

app.use((req, res) => res.status(404).type('text/plain').send('Not found'));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('LabelAnchor site listening on :' + PORT));
