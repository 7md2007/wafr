// node barber-bot/test/queue.test.js
const assert = require('assert');
const Q = require('../src/queue');

const cfg = { avgMin: 20 };
const A = '971500000001', B = '971500000002'; // barbers
const c1 = '971551111111', c2 = '971552222222', c3 = '971553333333';
let s = Q.newState([{ phone: A, name: 'أحمد' }, { phone: B, name: 'سالم' }]);
const say = (p, t, n = '') => Q.handle(s, p, n, t, cfg);
const to = (msgs, p) => msgs.filter(m => m.to === p).map(m => m.text).join('\n');
let n = 0; const ok = (c, m) => { assert(c, m); n++; };

// unknown text → menu
ok(to(say(c1, 'مرحبا'), c1).includes('حجز دور'), 'menu');

// two free barbers: first two customers are called straight away
let m = say(c1, '1', 'محمد');
ok(to(m, c1).includes('رقمك 1') && to(m, c1).includes('جاهز'), 'c1 called');
m = say(c2, 'حجز', 'خالد');
ok(to(m, c2).includes('سالم') && to(m, c2).includes('جاهز'), 'c2 called to B');

// third waits
m = say(c3, '١', 'سعيد');
ok(to(m, c3).includes('رقمك 3') && !to(m, c3).includes('جاهز لك'), 'c3 waits');
ok(to(say(c3, 'دوري'), c3).includes('التالي'), 'c3 is next');

// booking twice does not add a second entry
say(c3, '1'); ok(s.queue.length === 3, 'no duplicate');

// barber A finishes → c3 gets "barber ready"
m = say(A, 'خلصت');
ok(to(m, c3).includes('أحمد جاهز'), 'c3 told barber ready');
ok(to(m, A).includes('سعيد'), 'barber told who is next');
ok(!s.queue.find(q => q.phone === c1), 'c1 removed');

// A finishes again → nobody waiting
m = say(A, 'خلصت');
ok(to(m, A).includes('ما في أحد'), 'empty');
ok(s.barbers[A].current === null, 'A free');

// new customer → goes straight to free A
m = say(c1, '1', 'محمد');
ok(to(m, c1).includes('أحمد'), 'free chair used');

// called customer cancels → A free again
m = say(c1, 'الغاء');
ok(to(m, c1).includes('إلغاء') && s.barbers[A].current === null, 'cancel while called');

// skip (no-show)
say(c1, '1');
m = say(A, 'تخطي');
ok(to(m, c1).includes('فاتك'), 'no-show told');

// closed shop
say(B, 'سكر');
ok(to(say(c1, '1'), c1).includes('مسكر'), 'closed');
say(B, 'افتح');

// list
ok(to(say(B, 'القائمة'), B).includes('خالد'), 'list');

console.log(`✅ ${n} checks passed`);
