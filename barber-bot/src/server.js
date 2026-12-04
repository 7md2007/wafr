// WhatsApp barber bot (WhatsApp Cloud API by Meta). Node 18+, no packages.
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const Q = require('./queue');

const env = process.env;
const cfg = {
  port: +env.PORT || 3000,
  token: env.WA_TOKEN,            // WhatsApp access token
  phoneId: env.WA_PHONE_ID,       // WhatsApp phone number ID
  verify: env.VERIFY_TOKEN || 'barber',
  appSecret: env.APP_SECRET,      // optional: checks Meta's signature
  adminKey: env.ADMIN_KEY || '',  // password for the barber page
  shop: env.SHOP_NAME || '',      // e.g. صالون انطاليا
  avgMin: +env.AVG_MIN || 20,     // average haircut minutes
  dataFile: env.DATA_FILE || path.join(__dirname, '..', 'data.json'),
  // "971501234567:أحمد,971507654321:سالم"
  barbers: (env.BARBERS || '').split(',').filter(Boolean).map(x => {
    const [phone, name] = x.split(':');
    return { phone: phone.replace(/\D/g, ''), name: name || 'الحلاق' };
  }),
};

let state = Q.load(cfg.dataFile, cfg.barbers);

async function send(msgs) {
  for (const m of msgs) {
    if (!cfg.token) { console.log('[no WA_TOKEN] →', m.to, m.text); continue; }
    const r = await fetch(`https://graph.facebook.com/v21.0/${cfg.phoneId}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${cfg.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', to: m.to, type: 'text', text: { body: m.text } }),
    });
    if (!r.ok) console.error('send failed', m.to, r.status, await r.text());
  }
}

function run(fn) {
  const msgs = fn(state);
  Q.save(cfg.dataFile, state);
  send(msgs).catch(e => console.error(e));
  return msgs;
}

function readBody(req) {
  return new Promise(res => { let b = ''; req.on('data', c => (b += c)); req.on('end', () => res(b)); });
}

const json = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');

  // Meta checks the webhook once when you set it up
  if (req.method === 'GET' && url.pathname === '/webhook') {
    if (url.searchParams.get('hub.verify_token') === cfg.verify) {
      res.writeHead(200); return res.end(url.searchParams.get('hub.challenge'));
    }
    res.writeHead(403); return res.end();
  }

  // Incoming WhatsApp messages
  if (req.method === 'POST' && url.pathname === '/webhook') {
    const raw = await readBody(req);
    if (cfg.appSecret) {
      const sig = 'sha256=' + crypto.createHmac('sha256', cfg.appSecret).update(raw).digest('hex');
      const got = req.headers['x-hub-signature-256'] || '';
      if (sig.length !== got.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(got))) {
        res.writeHead(401); return res.end();
      }
    }
    res.writeHead(200); res.end(); // answer Meta fast
    let body; try { body = JSON.parse(raw); } catch { return; }
    for (const e of body.entry || []) for (const c of e.changes || []) {
      const v = c.value || {};
      const names = Object.fromEntries((v.contacts || []).map(k => [k.wa_id, k.profile?.name]));
      for (const m of v.messages || []) {
        const text = m.text?.body || m.button?.text || m.interactive?.button_reply?.title || '';
        run(s => Q.handle(s, m.from, names[m.from] || '', text, cfg));
      }
    }
    return;
  }

  // Barber page (tap "Done" instead of typing on WhatsApp)
  const authed = !cfg.adminKey || url.searchParams.get('key') === cfg.adminKey;
  if (url.pathname === '/api/state') {
    if (!authed) return json(res, 401, {});
    return json(res, 200, state);
  }
  if (req.method === 'POST' && url.pathname === '/api/barber') {
    if (!authed) return json(res, 401, {});
    const phone = url.searchParams.get('phone');
    const cmd = url.searchParams.get('cmd'); // done | skip | open | close
    if (!state.barbers[phone]) return json(res, 404, {});
    const words = { done: 'خلصت', skip: 'تخطي', open: 'افتح', close: 'سكر' };
    run(s => Q.barber(s, phone, words[cmd] || ''));
    return json(res, 200, state);
  }
  if (url.pathname === '/' || url.pathname === '/barber') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(fs.readFileSync(path.join(__dirname, '..', 'public', 'barber.html')));
  }

  res.writeHead(404); res.end();
});

if (require.main === module) {
  if (!cfg.barbers.length) console.warn('⚠️  BARBERS is empty. Example: BARBERS="971501234567:أحمد"');
  server.listen(cfg.port, () => console.log(`Barber bot on :${cfg.port}`));
}

module.exports = { server, cfg };
