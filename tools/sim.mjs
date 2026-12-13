import { E as E0, data } from './load.mjs';
import { createEngine } from '../src/engine.js';
const M = Object.fromEntries(data.master.tenants.map(t => [t.id, t]));
// สาย smart+oracle: ส่องหมอดูเมื่อเปิดและเงินพอ ถ้าคำทำนายตรง (85%) และเป็นกลุ่ม B จะไม่รับคนนั้น
// สาย smart+oracle+booth: เหมือนกัน และสร้างซุ้มประจำเมื่อมีเงินเหลือหลังสำรองหนี้งวดหน้า
export const stats = { peek: 0, booth: 0, threat: 0, page: 0, bill: 0, billPaid: 0, restore: 0, tale: 0 };
export const engineWith = oracleDays => oracleDays ? createEngine({ ...data, balance: { ...data.balance, oracleDays } }) : E0;
const SOCP = process.argv.find(a => a.startsWith('--soc='))?.slice(6) || null, FUP = process.argv.find(a => a.startsWith('--fu='))?.slice(5) || null, THP = process.argv.find(a => a.startsWith('--th='))?.slice(5) || null, N = +process.argv[2] || 500, acts = Object.keys(E0.B.actions), any = a => a[Math.floor(Math.random() * a.length)];
export function run(kind, seed, E = E0) {
  const ora = kind.startsWith('smart+oracle'), booth = kind === 'smart+oracle+booth', base = ora ? 'smart' : kind;
  const s = E.newGame('ทดสอบ', seed);
  while (s.phase !== 'over') {
    // โดนตัดไฟ/น้ำ: บอตที่ไม่ใช่ idle/stir จ่ายต่อกลับเมื่อเหลือเงินสำรอง 1,000
    if (s.cut && base !== 'idle' && base !== 'stir' && s.cash >= E.restoreCost(s) + 1000 && E.restoreUtil(s).ok) stats.restore++;
    if (booth && !E.has(s, 'oracle_stall_upgrade') && s.cash >= E.U.oracle_stall_upgrade.cost + 2000 && s.day % 7 !== 0 && s.day % 7 < 4 && (s.building.includes('floor_3') || s.cash > 16000 + E.U.oracle_stall_upgrade.cost)) { if (E.buyB(s, 'oracle_stall_upgrade').ok) stats.booth++; }
    if (base !== 'idle' && base !== 'stir' && s.cash > 16000 && !s.building.includes('floor_3') && s.day % 7 !== 0 && s.day % 7 < 4) E.buyB(s, 'floor_3');
    for (const id of [...s.applicants]) {
      const free = s.rooms.filter(r => !r.tenantId && !r.broken && E.isOpen(s, r.id) && (id === 'ghost_404') === (r.id === '404')); if (!free.length || base === 'idle') break;
      if (base === 'picky' && E.T[id].group === 'B') continue;
      if (base === 'greedy' && E.T[id].rent < 4500) continue;
      if (base === 'random' && Math.random() < .3) continue;
      if (ora && E.oracleOpen(s) && !s.oracleUsed && s.cash >= E.B.oracle.peek + 1000) { const r = E.oraclePeek(s, id); if (r.ok) { stats.peek++; if (r.text === M[id].oracleHint.accurate.th && E.T[id].group === 'B') continue; } }
      let best = any(free);
      if (base === 'smart') { const score = r => { const c = structuredClone(s); E.accept(c, id, r.id); let p = 0; for (const x of E.active(c)) { const e = E.received(c, x.id); p += e.noise + e.smell + e.weird; } return p + E.comboPairs(c).length * 5; }; best = free.sort((a, b) => score(a) - score(b))[0]; }
      E.accept(s, id, best.id);
    }
    E.toEvening(s);
    // ตอนต่อไกล่เกลี่ย/ยุ/เมิน: smart/picky ไกล่เกลี่ย สาย stir ยุ สาย idle/fine เมิน random สุ่ม (เลือกเองได้ด้วย --soc=mediate|stir|ignore)
    // ขู่เพจแฉ (เคสต่อท้ายคืนเดียวกัน วนตามความยาวจริงของคิว): smart/picky ขอคุยก่อน สาย fine/stir ท้า random สุ่ม (--th=talk|dare)
    // ตอนต่อค้างปรับ: บอตทวงดีๆ เป็นค่าเริ่ม สาย fine ทวงแรง สาย stir/idle ช่างมัน random สุ่ม (เลือกเองได้ด้วย --fu=soft|hard|drop)
    // เรื่องส่วนตัว/ความสัมพันธ์: smart/picky เลือกทางที่คุ้มสุด (สงบ อารมณ์ เงิน หักเพ่งเล็ง) greedy เอาเงินมากสุด random สุ่ม ที่เหลือเลือกทางไม่เสียเงินทางแรก
    for (let i = 0; i < s.incidents.length; i++) ((x, i) => { if (x.kind === 'story') { if (s.phase === 'over') return; stats.tale++; const ch = E.storyEp(x).choices.map((_, k) => [k, E.storyFx(s, x, k)]).filter(([, d]) => s.cash + d.cash >= 0), val = d => d.peace + (d.mood + d.moodA + d.moodB) / 2 + d.cash / 200 - d.heat * 1.5; const c = base === 'smart' || base === 'picky' ? ch.sort((a, b) => val(b[1]) - val(a[1]))[0][0] : base === 'greedy' ? ch.sort((a, b) => b[1].cash - a[1].cash)[0][0] : base === 'random' ? any(ch)[0] : ch.find(([, d]) => d.cash >= 0)[0]; if (!E.respondStory(s, i, c).ok) throw Error('story'); return; } if (x.sub === 'threat') { stats.threat++; const c = THP || (base === 'random' || base === 'greedy' ? any(E.THREAT) : base === 'fine' || base === 'stir' ? 'dare' : 'talk'); if (s.phase !== 'over' && !E.respondFollow(s, i, c).ok) throw Error('threat'); return; } if (x.sub === 'social') { const c = SOCP || (base === 'random' || base === 'greedy' ? any(E.SOC) : base === 'stir' ? 'stir' : base === 'idle' || base === 'fine' ? 'ignore' : 'mediate'); if (s.phase !== 'over' && !E.respondFollow(s, i, c).ok) throw Error('soc'); return; } if (x.kind === 'fu') { const c = FUP || (base === 'random' || base === 'greedy' ? any(E.FU_ACTS) : base === 'fine' ? 'hard' : base === 'stir' || base === 'idle' ? 'drop' : 'soft'); if (s.phase !== 'over' && !E.respondFollow(s, i, c).ok) throw Error('fu'); return; } const a = base === 'random' || base === 'greedy' ? any(acts) : base === 'stir' ? 'stir' : base === 'fine' ? 'fine' : s.peace < 50 ? 'mediate' : 'fine'; if (!E.respond(s, i, a).ok && s.phase !== 'over') E.respond(s, i, 'ignore'); })(s.incidents[i], i);
    if (s.visitorNote) stats.page++;
    if (s.visitor && s.phase !== 'over') { const p = base === 'smart' || base === 'picky' ? 0 : Math.random() < .5 ? 0 : 1; if (!E.answerVisitor(s, p).ok && !E.answerVisitor(s, 1).ok) for (const i of E.V[s.visitor].choices.keys()) if (s.visitor) E.answerVisitor(s, i); }
    // บิล: smart/picky/fine จ่ายเมื่อเหลือเงินสำรอง 1,000 สาย idle/stir ผัดตลอด random/greedy สุ่ม
    if (s.bill && s.phase !== 'over') { stats.bill++; const pay = base === 'idle' || base === 'stir' ? false : base === 'random' || base === 'greedy' ? Math.random() < .5 : s.cash >= s.bill.cost + 1000; if (!E.payBill(s, pay).ok) E.payBill(s, false); else if (pay) stats.billPaid++; }
    if (s.phase !== 'over') { const r = E.endDay(s); if (!r.ok) throw Error(r.error); }
  }
  return s;
}
const OD = +(process.argv.find(a => a.startsWith('--oracleDays='))?.split('=')[1] || 0), EE = engineWith(OD), ONLY = process.argv.includes('--oracle');
if (OD) console.log('oracleDays =', OD);
if (process.argv[1]?.endsWith('sim.mjs')) for (const k of ONLY ? ['smart', 'smart+oracle', 'smart+oracle+booth'] : ['idle', 'random', 'picky', 'greedy', 'fine', 'stir', 'smart', 'smart+oracle', 'smart+oracle+booth']) {
  stats.peek = stats.booth = stats.threat = stats.page = stats.bill = stats.billPaid = stats.restore = stats.tale = 0;
  const all = Array.from({ length: N }, (_, i) => run(k, i * 7919, EE)), c = r => (all.filter(s => s.result === r).length / N * 100).toFixed(0) + '%';
  const total = all.map(s => s.cash + (s.result === 'win' ? 0 : 0)).sort((a, b) => a - b);
  console.log(k.padEnd(7), 'win', c('win'), 'debt', c('debt'), 'police', c('police'), 'cash p10/50/90', total[N * .1 | 0], total[N >> 1], total[N * .9 | 0], 'left', (all.reduce((n, s) => n + s.gone.length, 0) / N).toFixed(1), 'threat/page', (stats.threat / N).toFixed(2) + '/' + (stats.page / N).toFixed(2), 'bill/paid', (stats.bill / N).toFixed(1) + '/' + (stats.billPaid / N).toFixed(1), 'cut/restore', (all.reduce((n, s) => n + (s.stats.cuts || 0), 0) / N).toFixed(2) + '/' + (stats.restore / N).toFixed(2), 'util', Math.round(all.reduce((n, s) => n + (s.stats.util || 0), 0) / N), 'tales', (stats.tale / N).toFixed(1), ...(k.includes('oracle') ? ['peek/game', (stats.peek / N).toFixed(2), 'booth%', (stats.booth / N * 100).toFixed(0)] : []));
}
