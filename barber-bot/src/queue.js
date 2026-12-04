// Barber queue logic. No WhatsApp code here: every function takes the state
// and returns the messages to send as [{to, text}], so it is easy to test.

const fs = require('fs');

function newState(barbers) {
  return {
    open: true,
    nextNo: 1,
    queue: [], // {no, phone, name, at, status:'waiting'|'called', barber}
    barbers: Object.fromEntries(barbers.map(b => [b.phone, { name: b.name, current: null }])),
  };
}

function load(file, barbers) {
  let s;
  try { s = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { s = newState(barbers); }
  // keep barbers in sync with the config (added / renamed / removed)
  const old = s.barbers || {};
  s.barbers = {};
  for (const b of barbers) s.barbers[b.phone] = { name: b.name, current: old[b.phone]?.current ?? null };
  return s;
}

function save(file, s) {
  fs.writeFileSync(file + '.tmp', JSON.stringify(s, null, 2));
  fs.renameSync(file + '.tmp', file);
}

// ---------- helpers ----------
const norm = t => String(t || '').trim().toLowerCase()
  .replace(/[إأآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
  .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));

const has = (t, words) => words.some(w => t === w || t.startsWith(w + ' '));

const waiting = s => s.queue.filter(q => q.status === 'waiting');
const freeBarbers = s => Object.entries(s.barbers).filter(([, b]) => !b.current);
const find = (s, phone) => s.queue.find(q => q.phone === phone);

function aheadOf(s, entry) {
  return waiting(s).filter(q => q.no < entry.no).length;
}

function waitMin(s, ahead, avg) {
  const n = Math.max(1, Object.keys(s.barbers).length);
  return Math.ceil((ahead + 1) / n) * avg;
}

const MENU = (shop) =>
  `هلا والله بك في ${shop || 'المحل'} 💈\n` +
  'اكتب رقم:\n' +
  '1️⃣ حجز دور\n' +
  '2️⃣ كم باقي على دوري؟\n' +
  '3️⃣ إلغاء الحجز';

// Call the next waiting customer to this barber. Returns messages.
function callNext(s, barberPhone) {
  const b = s.barbers[barberPhone];
  const next = waiting(s)[0];
  if (!next) {
    b.current = null;
    return [{ to: barberPhone, text: '✅ تمام. ما في أحد بالانتظار الحين.' }];
  }
  next.status = 'called';
  next.barber = barberPhone;
  next.calledAt = Date.now();
  b.current = next.no;
  const out = [
    { to: next.phone, text: `💈 الحلاق ${b.name} جاهز لك الحين!\nتفضل يا ${next.name || 'الغالي'} (رقمك ${next.no}).` },
    { to: barberPhone, text: `👤 التالي: رقم ${next.no} - ${next.name || next.phone}\nلما تخلص اكتب: خلصت` },
  ];
  const after = waiting(s)[0];
  if (after) out.push({ to: after.phone, text: `⏳ استعد، أنت التالي (رقمك ${after.no}).` });
  return out;
}

// Fill every free chair from the queue.
function fillChairs(s) {
  const out = [];
  for (const [phone] of freeBarbers(s)) {
    if (!waiting(s).length) break;
    out.push(...callNext(s, phone));
  }
  return out;
}

// ---------- customer ----------
function customer(s, phone, name, text, cfg) {
  const t = norm(text);
  const me = find(s, phone);

  if (has(t, ['1', 'حجز', 'احجز', 'ابي احجز', 'book'])) {
    if (me) return status(s, me, cfg);
    if (!s.open) return [{ to: phone, text: '🔒 المحل مسكر الحين، ما نقدر نحجز. جرب بعدين.' }];
    const entry = { no: s.nextNo++, phone, name, at: Date.now(), status: 'waiting', barber: null };
    s.queue.push(entry);
    const ahead = aheadOf(s, entry);
    const out = [{
      to: phone,
      text: `✅ تم حجزك! رقمك ${entry.no}\n` +
        (ahead ? `قدامك ${ahead}، تقريباً ${waitMin(s, ahead, cfg.avgMin)} دقيقة.\n` : '') +
        'بنرسل لك أول ما يكون الحلاق جاهز 👍',
    }];
    return out.concat(fillChairs(s));
  }

  if (has(t, ['2', 'دوري', 'كم باقي', 'status'])) {
    if (!me) return [{ to: phone, text: 'ما عندك حجز. اكتب 1 عشان تحجز.' }];
    return status(s, me, cfg);
  }

  if (has(t, ['3', 'الغاء', 'كنسل', 'cancel'])) {
    if (!me) return [{ to: phone, text: 'ما عندك حجز أصلاً 🙂' }];
    s.queue = s.queue.filter(q => q !== me);
    const out = [{ to: phone, text: '❌ تم إلغاء حجزك. حياك أي وقت.' }];
    if (me.status === 'called') {
      out.push({ to: me.barber, text: `ℹ️ رقم ${me.no} لغى الحجز.` });
      out.push(...callNext(s, me.barber));
    }
    return out;
  }

  return [{ to: phone, text: MENU(cfg.shop) }];
}

function status(s, me, cfg) {
  if (me.status === 'called') {
    return [{ to: me.phone, text: `💈 الحلاق ${s.barbers[me.barber].name} جاهز لك الحين، تفضل!` }];
  }
  const ahead = aheadOf(s, me);
  return [{
    to: me.phone,
    text: ahead
      ? `رقمك ${me.no}. قدامك ${ahead}، تقريباً ${waitMin(s, ahead, cfg.avgMin)} دقيقة.`
      : `رقمك ${me.no}. أنت التالي! ⏳`,
  }];
}

// ---------- barber ----------
function barber(s, phone, text) {
  const t = norm(text);
  const b = s.barbers[phone];

  if (has(t, ['خلصت', 'خلص', 'تم', 'التالي', 'done', 'next'])) {
    if (b.current != null) s.queue = s.queue.filter(q => q.no !== b.current);
    b.current = null;
    return callNext(s, phone);
  }

  if (has(t, ['تخطي', 'ما جا', 'غايب', 'skip'])) {
    const cur = s.queue.find(q => q.no === b.current);
    const out = [];
    if (cur) {
      s.queue = s.queue.filter(q => q !== cur);
      out.push({ to: cur.phone, text: '⌛ فاتك الدور. تقدر تحجز من جديد: اكتب 1' });
    }
    b.current = null;
    return out.concat(callNext(s, phone));
  }

  if (has(t, ['القائمه', 'list', 'الدور'])) {
    const lines = s.queue.map(q =>
      `${q.no}. ${q.name || q.phone} ${q.status === 'called' ? `(عند ${s.barbers[q.barber]?.name})` : ''}`.trim());
    return [{ to: phone, text: lines.length ? '📋 القائمة:\n' + lines.join('\n') : '📋 القائمة فاضية.' }];
  }

  if (has(t, ['سكر', 'close'])) { s.open = false; return [{ to: phone, text: '🔒 وقفنا الحجز.' }]; }
  if (has(t, ['افتح', 'open'])) { s.open = true; return [{ to: phone, text: '🔓 الحجز مفتوح.' }]; }

  return [{
    to: phone,
    text: `هلا ${b.name} ✂️\nالأوامر:\n• خلصت ← ينادي الزبون التالي\n• تخطي ← الزبون ما جا\n• القائمة\n• سكر / افتح`,
  }];
}

// Entry point for any incoming message.
function handle(s, phone, name, text, cfg) {
  if (s.barbers[phone]) return barber(s, phone, text);
  return customer(s, phone, name, text, cfg);
}

module.exports = { newState, load, save, handle, barber, MENU };
