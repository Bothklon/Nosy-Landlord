import { E as E0, data } from './load.mjs';
import { createEngine } from '../src/engine.js';
const M = Object.fromEntries(data.master.tenants.map(t => [t.id, t]));
// สาย smart+oracle: ส่องหมอดูเมื่อเปิดและเงินพอ ถ้าคำทำนายตรง (85%) และเป็นกลุ่ม B จะไม่รับคนนั้น
// สาย smart+oracle+booth: เหมือนกัน และสร้างซุ้มประจำเมื่อมีเงินเหลือหลังสำรองหนี้/ค่าน้ำไฟรอบหน้า
// สาย V.1 (v1_decor / v1_move / v1_full): ขยายตึก 5 ชั้น 15 ห้อง + ป้อมยาม + แต่งเฟอร์นิเจอร์ 11 ชิ้น + ย้ายห้องแก้ห้องดูจน/หนีดราม่า
export const stats = { peek: 0, booth: 0, threat: 0, page: 0, bill: 0, billPaid: 0, restore: 0, tale: 0, furn: 0, moves: 0, cohab: 0, guard: 0, f4: 0, f5: 0, w5Cut: 0, w6Cut: 0, w5Util: 0, w6Util: 0, w5Cash: [], w6Cash: [] };
export const engineWith = oracleDays => oracleDays ? createEngine({ ...data, balance: { ...data.balance, oracleDays } }) : E0;
const SOCP = process.argv.find(a => a.startsWith('--soc='))?.slice(6) || null, FUP = process.argv.find(a => a.startsWith('--fu='))?.slice(5) || null, THP = process.argv.find(a => a.startsWith('--th='))?.slice(5) || null, N = +(process.argv.find(a => /^\d+$/.test(a)) || 500), acts = Object.keys(E0.B.actions), any = a => a[Math.floor(Math.random() * a.length)];

// ลำดับเฟอร์นิเจอร์ตามความคุ้มค่าคืนทุน (เลือกชิ้นคุ้มสุดต่อ 1 ช่องไม่ซื้อทับซ้ำซ้อน) สำหรับบอต V.1
const FURN_TIER1 = ['ac_standard', 'bed_wood', 'wall_cozy', 'desk_wood'];
const FURN_TIER2 = ['ac_inverter_ch', 'bed_luxury', 'wall_luxury', 'desk_luxury'];

export function stepDay(s, kind, E) {
  const full = kind === 'v1_full' || kind === 'v1_couples' || kind === 'v1_couples_smart'; // v1_couples = v1_full + แฟนกันย้ายมาอยู่ห้องเดียวกัน (V.1.1)
  const ora = kind.startsWith('smart+oracle') || full;
  const booth = kind === 'smart+oracle+booth' || full;
  const useDecor = kind === 'v1_decor' || full;
  const useMove = kind === 'v1_move' || full;
  const useExpand5 = kind.startsWith('v1_');
  const base = ora || useExpand5 ? 'smart' : kind;

  const utilReserve = E.utilDue(s) + 1200;
  // แฟนกัน: บอตกดแบบไม่คิด (v1_couples) หรือกดเฉพาะตอนมีผู้สมัครมาเติมห้องว่างและความร้อนต่ำ (v1_couples_smart)
  if (kind === 'v1_couples' || (kind === 'v1_couples_smart' && s.applicants.length >= 1 && s.heat < 40 && s.peace >= 40)) for (const o of E.cohabOffers(s)) if (E.cohabMove(s, o.rid).ok) stats.cohab++;
  // โดนตัดไฟ/น้ำ: บอตที่ไม่ใช่ idle/stir จ่ายต่อกลับเมื่อเหลือเงินสำรอง 1,000
  if (s.cut && base !== 'idle' && base !== 'stir' && s.cash >= E.restoreCost(s) + 1000 && E.restoreUtil(s).ok) stats.restore++;

  // ส่วนกลาง V.1: ป้อมยาม + ตู้พัสดุ + เครื่องซักผ้า + กล้อง + ซุ้มหมอดู
  if (useExpand5 && !E.has(s, 'guard_booth') && s.cash >= E.U.guard_booth.cost + utilReserve) {
    if (E.buyB(s, 'guard_booth').ok) stats.guard++;
  }
  if (useExpand5 && !E.has(s, 'coin_washer') && s.cash >= E.U.coin_washer.cost + utilReserve) E.buyB(s, 'coin_washer');
  if (useExpand5 && !E.has(s, 'parcel_booth') && s.cash >= E.U.parcel_booth.cost + utilReserve) E.buyB(s, 'parcel_booth');
  if (useExpand5 && !E.has(s, 'cctv_hallway') && s.heat >= 30 && s.cash >= E.U.cctv_hallway.cost + utilReserve) E.buyB(s, 'cctv_hallway');
  if (booth && !E.has(s, 'oracle_stall_upgrade') && s.cash >= E.U.oracle_stall_upgrade.cost + 2000 && s.day % 7 !== 0 && s.day % 7 < 4 && (s.building.includes('floor_3') || s.cash > 16000 + E.U.oracle_stall_upgrade.cost)) {
    if (E.buyB(s, 'oracle_stall_upgrade').ok) stats.booth++;
  }

  // ขยายตึก 3 -> 4 -> 5 ชั้น (15 ห้อง)
  const freeNow = s.rooms.filter(r => !r.tenantId && !r.broken && E.isOpen(s, r.id) && r.id !== '404').length;
  if (base !== 'idle' && base !== 'stir' && s.cash > 16000 && !s.building.includes('floor_3') && s.day % 7 !== 0 && s.day % 7 < 4) E.buyB(s, 'floor_3');
  if (useExpand5 && E.has(s, 'floor_3') && !E.has(s, 'floor_4') && freeNow <= 2 && s.cash >= E.U.floor_4.cost + utilReserve && s.day % 7 !== 0) {
    if (E.buyB(s, 'floor_4').ok) stats.f4++;
  }
  if (useExpand5 && E.has(s, 'floor_4') && !E.has(s, 'floor_5') && freeNow <= 2 && s.cash >= E.U.floor_5.cost + utilReserve && s.day % 7 !== 0) {
    if (E.buyB(s, 'floor_5').ok) stats.f5++;
  }

  // แต่งเฟอร์นิเจอร์ 11 ชิ้น: ให้ความสำคัญห้องที่มีสายหรู (minRoomGrade >= 2) ก่อน แล้วค่อยแต่งห้องที่มีผู้เช่าเพื่อเพิ่มค่าเช่า
  if (useDecor && s.day % 7 !== 0) {
    const occupied = E.active(s).sort((a, b) => (E.T[b.tenantId]?.roomPrefs?.minRoomGrade || 0) - (E.T[a.tenantId]?.roomPrefs?.minRoomGrade || 0));
    for (const r of occupied) {
      if (s.cash < utilReserve + 1500) break;
      const needLux = (E.T[r.tenantId]?.roomPrefs?.minRoomGrade || 0) >= 2;
      const plan = needLux ? FURN_TIER2 : FURN_TIER1;
      for (const fid of plan) {
        const f = E.F[fid];
        if (!f || (r.id === '404' && !f.allowIn404)) continue;
        const cur = r.furn?.[f.slot];
        if (cur === fid) continue;
        // ไม่ซื้อของเทียร์ต่ำกว่ามาทับของเทียร์สูงกว่า
        if (cur && E.F[cur] && (E.F[cur].tier > f.tier || (E.F[cur].tier === f.tier && E.F[cur].rentWeekly >= f.rentWeekly))) continue;
        const refund = cur && E.F[cur] ? Math.round(E.F[cur].cost * (E.FURN_META?.tradeInRate ?? 0.5)) : 0;
        const net = Math.max(0, f.cost - refund);
        if (s.cash >= net + utilReserve) {
          if (E.buyFurn(s, r.id, fid).ok) { stats.furn++; break; }
        }
      }
    }
  }

  // ย้ายห้องอัจฉริยะ: ถ้าสายหรูติดอยู่ห้องดูจนและมีห้องเกรดดีกว่าว่าง หรือมีห้องที่โดนคลื่นป่วนหนัก -> ย้ายไปห้องที่สงบกว่า
  if (useMove && s.day % 7 !== 0 && s.cash >= E.B.move.emptyCost + utilReserve) {
    const openEmpty = s.rooms.filter(r => !r.tenantId && !r.broken && E.isOpen(s, r.id) && r.id !== '404');
    if (openEmpty.length) {
      for (const r of E.active(s)) {
        if (r.id === '404') continue;
        const t = E.T[r.tenantId];
        if (t?.roomPrefs?.moveStubborn === 'refuse' || t?.roomPrefs?.onlyRoom) continue;
        const poor = E.poorRoomWarning(s, r.tenantId, r);
        if (poor) {
          const better = openEmpty.find(dst => E.roomGrade(dst) > E.roomGrade(r));
          if (better && E.moveTenant(s, r.id, better.id).ok) { stats.moves++; break; }
        } else {
          const e0 = E.received(s, r.id);
          const pain0 = e0.noise + e0.smell + e0.weird;
          if (pain0 >= 6) {
            const calmDst = openEmpty.find(dst => {
              const c = structuredClone(s);
              if (!E.moveTenant(c, r.id, dst.id).ok) return false;
              const e1 = E.received(c, dst.id);
              return (e1.noise + e1.smell + e1.weird) <= pain0 - 3;
            });
            if (calmDst && E.moveTenant(s, r.id, calmDst.id).ok) { stats.moves++; break; }
          }
        }
      }
    }
  }

  // รับผู้สมัครเข้าห้อง
  for (const id of [...s.applicants]) {
    const free = s.rooms.filter(r => !r.tenantId && !r.broken && E.isOpen(s, r.id) && (id === 'ghost_404') === (r.id === '404'));
    if (!free.length || base === 'idle') break;
    if (base === 'picky' && E.T[id].group === 'B') continue;
    if (base === 'greedy' && E.T[id].rent < 4500) continue;
    if (base === 'random' && Math.random() < .3) continue;
    if (ora && E.oracleOpen(s) && !s.oracleUsed && s.cash >= E.B.oracle.peek + 1000) {
      const r = E.oraclePeek(s, id);
      if (r.ok) { stats.peek++; if (r.text === M[id]?.oracleHint?.accurate?.th && E.T[id].group === 'B') continue; }
    }
    let best = any(free);
    if (base === 'smart') {
      const needG = E.T[id]?.roomPrefs?.minRoomGrade || 0;
      const score = r => {
        const c = structuredClone(s); E.accept(c, id, r.id);
        let p = 0;
        for (const x of E.active(c)) { const e = E.received(c, x.id); p += e.noise + e.smell + e.weird; }
        const poorPen = needG > E.roomGrade(r) ? (needG - E.roomGrade(r)) * 6 : 0;
        return p + E.comboPairs(c).length * 5 + poorPen;
      };
      best = [...free].sort((a, b) => score(a) - score(b))[0];
    }
    E.accept(s, id, best.id);
  }

  E.toEvening(s);
  for (let i = 0; i < s.incidents.length; i++) {
    ((x, idx) => {
      if (x.kind === 'story') {
        if (s.phase === 'over') return;
        stats.tale++;
        const ch = E.storyEp(x).choices.map((_, k) => [k, E.storyFx(s, x, k)]).filter(([, d]) => s.cash + d.cash >= 0);
        const val = d => d.peace + (d.mood + d.moodA + d.moodB) / 2 + d.cash / 200 - d.heat * 1.5;
        const c = base === 'smart' || base === 'picky' ? ch.sort((a, b) => val(b[1]) - val(a[1]))[0][0] : base === 'greedy' ? ch.sort((a, b) => b[1].cash - a[1].cash)[0][0] : base === 'random' ? any(ch)[0] : ch.find(([, d]) => d.cash >= 0)[0];
        // บอตแฟนกัน: ถ้ามีตัวเลือกให้ได้เป็นแฟนกัน (then: couple) เลือกเลย
        const cp = kind.startsWith('v1_couples') ? ch.find(([k]) => E.storyEp(x).choices[k].then === 'couple') : null;
        if (!E.respondStory(s, idx, cp ? cp[0] : c).ok) throw Error('story');
        return;
      }
      if (x.sub === 'threat') {
        stats.threat++;
        const c = THP || (base === 'random' || base === 'greedy' ? any(E.THREAT) : base === 'fine' || base === 'stir' ? 'dare' : 'talk');
        if (s.phase !== 'over' && !E.respondFollow(s, idx, c).ok) throw Error('threat');
        return;
      }
      if (x.sub === 'social') {
        const c = SOCP || (base === 'random' || base === 'greedy' ? any(E.SOC) : base === 'stir' ? 'stir' : base === 'idle' || base === 'fine' ? 'ignore' : 'mediate');
        if (s.phase !== 'over' && !E.respondFollow(s, idx, c).ok) throw Error('soc');
        return;
      }
      if (x.kind === 'fu') {
        const c = FUP || (base === 'random' || base === 'greedy' ? any(E.FU_ACTS) : base === 'fine' ? 'hard' : base === 'stir' || base === 'idle' ? 'drop' : 'soft');
        if (s.phase !== 'over' && !E.respondFollow(s, idx, c).ok) throw Error('fu');
        return;
      }
      const a = base === 'random' || base === 'greedy' ? any(acts) : base === 'stir' ? 'stir' : base === 'fine' ? 'fine' : s.peace < 50 ? 'mediate' : 'fine';
      if (!E.respond(s, idx, a).ok && s.phase !== 'over') E.respond(s, idx, 'ignore');
    })(s.incidents[i], i);
  }
  if (s.visitorNote) stats.page++;
  if (s.visitor && s.phase !== 'over') {
    const p = base === 'smart' || base === 'picky' ? 0 : Math.random() < .5 ? 0 : 1;
    if (!E.answerVisitor(s, p).ok && !E.answerVisitor(s, 1).ok) {
      for (const i of E.V[s.visitor].choices.keys()) if (s.visitor && E.visitorAvailable(s, i)) { E.answerVisitor(s, i); break; }
    }
  }
  if (s.bill && s.phase !== 'over') {
    stats.bill++;
    const pay = base === 'idle' || base === 'stir' ? false : base === 'random' || base === 'greedy' ? Math.random() < .5 : s.cash >= s.bill.cost + 1000;
    if (!E.payBill(s, pay).ok) E.payBill(s, false);
    else if (pay) stats.billPaid++;
  }

  // จดยอดค่าน้ำไฟสัปดาห์ที่ 5 (วัน 35) และสัปดาห์ที่ 6 (วัน 42) ก่อน endDay
  const dayNow = s.day, dueNow = dayNow % 7 === 0 ? E.utilDue(s) : 0;
  if (s.phase !== 'over') {
    const r = E.endDay(s);
    if (!r.ok) throw Error(r.error);
    if (dayNow === 35) { stats.w5Util += dueNow; stats.w5Cash.push(s.cash); if (s.cut) stats.w5Cut++; }
    if (dayNow === 42) { stats.w6Util += dueNow; stats.w6Cash.push(s.cash); if (s.cut) stats.w6Cut++; }
  }
}

export function run(kind, seed, E = E0, opts = {}) {
  const s = E.newGame('ทดสอบ', seed);
  if (opts.pos404 && [1, 2, 3].includes(opts.pos404) && s.pos404 !== opts.pos404) {
    // บังคับตำแหน่ง pos404 สำหรับเทียบสมดุล 3 ช่องโดยคงความถูกต้องของผังห้อง
    s.pos404 = opts.pos404;
    s.rooms = E.roomsForPos(opts.pos404).map(r => ({ id: r.id, tenantId: null, upgrades: [], furn: { bed: null, ac: null, desk: null, decor: null }, broken: 0 }));
  }
  if (opts.couples) seedCouples(s, E, opts.couples);
  while (s.phase !== 'over') stepDay(s, kind, E);
  return s;
}

// ซิมกดดัน V.1.1: วางคู่แฟนกันทั้ง 3 คู่ลงห้องตั้งแต่วันแรก (ในเกมจริงต้องผ่านเนื้อเรื่อง 3 ตอนก่อน จึงโผล่ได้ยากกว่านี้มาก)
export function seedCouples(s, E = E0, pairs = 3) {
  const free = () => s.rooms.filter(r => !r.tenantId && r.id !== '404' && E.isOpen(s, r.id));
  for (const [rid, a, b] of [['kong_prae', 'dj_kong', 'prae'], ['ton_pang', 'dr_ton', 'pang'], ['oat_nuch', 'oat', 'nuch']].slice(0, +pairs || 3)) {
    const f = free(); if (f.length < 2) break;
    // วางห้องไม่ติดกัน (ถ้าไม่ได้ก็วางห้องแรกที่ว่าง)
    const ra = f[0], rb = f.find(r => r !== ra && !Object.values(E.neighborsOf(s)[ra.id] || {}).includes(r.id)) || f[1];
    for (const [r, id] of [[ra, a], [rb, b]]) { r.tenantId = id; E.info(s, id).joined = 1; E.info(s, id).mood = 60; }
    s.rel[rid] = { type: 'couple', ep: 3, at: 0 };
  }
}

// จำลองโหมดเล่นต่อ Endless ยาว 90-150 วัน
export function runEndless(kind, seed, targetDays = 120, E = E0, opts = {}) {
  const s = run(kind, seed, E, opts);
  if (s.result !== 'win') return s;
  const go = E.goEndless(s);
  if (!go.ok) throw Error('goEndless failed: ' + go.error);
  while (s.phase !== 'over' && s.day < targetDays) stepDay(s, kind, E);
  return s;
}

// คำนวณระยะคืนทุนเฟอร์นิเจอร์ 11 ชิ้น และตรวจช่องโหว่ซื้อทับ-ขายคืน 50%
export function analyzeFurnitureEconomy(E = E0) {
  const perDay = v => Math.round(v / 7 / 10) * 10;
  const items = Object.values(E.F).map(f => {
    const daily = perDay(f.rentWeekly);
    const paybackDays = daily > 0 ? +(f.cost / daily).toFixed(1) : Infinity;
    return { id: f.id, slot: f.slot, tier: f.tier, cost: f.cost, rentWeekly: f.rentWeekly, dailyRent: daily, paybackDays };
  });
  // ตรวจทุกคู่ในช่องเดียวกันว่าซื้อทับไป-กลับไม่มีวันได้เงินเพิ่ม (netDelta <= 0)
  let exploitPairs = [];
  const bySlot = {};
  for (const f of Object.values(E.F)) (bySlot[f.slot] ||= []).push(f);
  for (const [slot, list] of Object.entries(bySlot)) {
    for (const a of list) {
      for (const b of list) {
        if (a.id === b.id) continue;
        const s = E.newGame('ตรวจลูป', 1);
        s.cash = 100000;
        const c0 = s.cash;
        E.buyFurn(s, '101', a.id);
        const c1 = s.cash;
        E.buyFurn(s, '101', b.id);
        const c2 = s.cash;
        E.buyFurn(s, '101', a.id);
        const c3 = s.cash;
        if (c2 > c1 || c3 > c2 || c3 > c0) exploitPairs.push({ slot, a: a.id, b: b.id, c0, c1, c2, c3 });
      }
    }
  }
  return { items, exploitPairs };
}

function resetStats() {
  stats.peek = stats.booth = stats.threat = stats.page = stats.bill = stats.billPaid = stats.restore = stats.tale = 0;
  stats.furn = stats.moves = stats.cohab = stats.guard = stats.f4 = stats.f5 = stats.w5Cut = stats.w6Cut = stats.w5Util = stats.w6Util = 0;
  stats.w5Cash = []; stats.w6Cash = [];
}

const pct = (arr, p) => arr.length ? [...arr].sort((a, b) => a - b)[Math.min(arr.length - 1, Math.floor(arr.length * p))] : 0;

const OD = +(process.argv.find(a => a.startsWith('--oracleDays='))?.split('=')[1] || 0), EE = engineWith(OD), ONLY = process.argv.includes('--oracle'), V1_REPORT = process.argv.includes('--v1');
const ENDLESS_ARG = process.argv.find(a => a.startsWith('--endless'));
const ENDLESS_DAYS = ENDLESS_ARG ? +(ENDLESS_ARG.split('=')[1] || 120) : 0;

if (OD) console.log('oracleDays =', OD);
if (process.argv[1]?.endsWith('sim.mjs')) {
  const kinds = ONLY
    ? ['smart', 'smart+oracle', 'smart+oracle+booth']
    : ['idle', 'random', 'picky', 'greedy', 'fine', 'stir', 'smart', 'smart+oracle', 'smart+oracle+booth', 'v1_decor', 'v1_move', 'v1_full', 'v1_couples'];
  console.log(`=== 42-Day 15-Room Balance Simulation (N=${N}) ===`);
  for (const k of kinds) {
    resetStats();
    const all = Array.from({ length: N }, (_, i) => run(k, i * 7919 + 1, EE));
    const c = r => (all.filter(s => s.result === r).length / N * 100).toFixed(0) + '%';
    const total = all.map(s => s.cash).sort((a, b) => a - b);
    const w5p50 = pct(stats.w5Cash, 0.5), w6p50 = pct(stats.w6Cash, 0.5);
    const w5u = stats.w5Cash.length ? Math.round(stats.w5Util / stats.w5Cash.length) : 0;
    const w6u = stats.w6Cash.length ? Math.round(stats.w6Util / stats.w6Cash.length) : 0;
    console.log(
      k.padEnd(18),
      'win', c('win').padEnd(4),
      'pol', c('police').padEnd(4),
      'cash p10/50/90', `${total[N * .1 | 0]}/${total[N >> 1]}/${total[N * .9 | 0]}`.padEnd(20),
      'util', String(Math.round(all.reduce((n, s) => n + (s.stats.util || 0), 0) / N)).padEnd(6),
      'w5/w6 util', `${w5u}/${w6u}`.padEnd(10),
      'w5/w6 cash50', `${w5p50}/${w6p50}`.padEnd(13),
      'cut', (all.reduce((n, s) => n + (s.stats.cuts || 0), 0) / N).toFixed(2),
      ...(k.startsWith('v1_') ? ['furn', (stats.furn / N).toFixed(1), 'mv', (stats.moves / N).toFixed(1), 'cohab', (stats.cohab / N).toFixed(2), 'f4/f5%', `${(stats.f4 / N * 100).toFixed(0)}/${(stats.f5 / N * 100).toFixed(0)}`] : [])
    );
  }

  for (const P of process.argv.includes('--couples') ? [1, 3] : []) {
    console.log(`\n=== V.1.1 Couples Stress (${P} คู่วางตั้งแต่วันแรก, N=${N}) ===`);
    for (const k of ['v1_full', 'v1_couples']) {
      resetStats();
      const all = Array.from({ length: N }, (_, i) => run(k, i * 7919 + 1, EE, { couples: P }));
      const total = all.map(s => s.cash).sort((a, b) => a - b), nan = all.filter(s => !Number.isFinite(s.cash) || !Number.isFinite(s.peace) || !Number.isFinite(s.heat)).length;
      const ghost = all.filter(s => s.rooms.some(r => r.partnerId && !r.tenantId)).length;
      console.log(k.padEnd(12), 'win', (all.filter(s => s.result === 'win').length / N * 100).toFixed(0) + '%', 'pol', (all.filter(s => s.result === 'police').length / N * 100).toFixed(0) + '%', 'cash p10/50/90', `${total[N * .1 | 0]}/${total[N >> 1]}/${total[N * .9 | 0]}`, 'cohab/game', (stats.cohab / N).toFixed(2), 'NaN', nan, 'ghostRooms', ghost);
    }
    const enN2 = Math.min(N, 150), d = ENDLESS_DAYS || 90;
    for (const k of ['v1_full', 'v1_couples']) {
      resetStats();
      const all = Array.from({ length: enN2 }, (_, i) => runEndless(k, i * 6151 + 3, d, EE, { couples: P }));
      const reached = all.filter(s => s.phase !== 'over' && s.day >= d).length, nan = all.filter(s => !Number.isFinite(s.cash)).length;
      console.log(`endless ${k.padEnd(11)} target=${d}d survived=${(reached / enN2 * 100).toFixed(0)}% cash50=฿${pct(all.map(s => s.cash), 0.5)} cohab/game=${(stats.cohab / enN2).toFixed(2)} NaN=${nan}`);
    }
  }

  if (V1_REPORT || ENDLESS_DAYS) {
    // เทียบสมดุล 3 ตำแหน่งห้อง 404 (pos404 = 1/2/3)
    console.log(`\n=== Room 404 Position Balance (v1_full, N=${N}) ===`);
    for (const pos of [1, 2, 3]) {
      resetStats();
      const all = Array.from({ length: N }, (_, i) => run('v1_full', i * 7919 + 17, EE, { pos404: pos }));
      const win = (all.filter(s => s.result === 'win').length / N * 100).toFixed(1) + '%';
      const cash50 = pct(all.map(s => s.cash), 0.5);
      const combos = (all.reduce((n, s) => n + s.stats.combos.length, 0) / N).toFixed(2);
      const peace = (all.reduce((n, s) => n + (s.stats.peaceSum / Math.max(1, s.stats.peaceDays)), 0) / N).toFixed(1);
      const open404 = (all.filter(s => s.open404).length / N * 100).toFixed(0) + '%';
      console.log(`pos404=${pos} (${pos === 1 ? 'ซ้าย' : pos === 2 ? 'กลาง' : 'ขวา'})  win=${win}  cash50=฿${cash50}  avgPeace=${peace}  combos=${combos}  open404=${open404}`);
    }

    // วิเคราะห์เฟอร์นิเจอร์ 11 ชิ้น + ตรวจช่องโหว่ 50%
    const econ = analyzeFurnitureEconomy(EE);
    console.log('\n=== Furniture 11-Item Payback & Trade-in Exploit Check ===');
    for (const it of econ.items) {
      console.log(`${it.id.padEnd(16)} slot=${it.slot.padEnd(5)} T${it.tier} cost=฿${String(it.cost).padEnd(5)} +฿${String(it.dailyRent).padEnd(3)}/day  payback=${it.paybackDays}d`);
    }
    console.log('Trade-in 50% exploit pairs:', econ.exploitPairs.length);

    // โหมดเล่นต่อ Endless 90-150 วัน
    const daysList = ENDLESS_DAYS ? [ENDLESS_DAYS] : [90, 120, 150];
    const enN = Math.min(N, 150);
    console.log(`\n=== Endless Soak Test (v1_full & smart, N=${enN}) ===`);
    for (const d of daysList) {
      for (const k of ['smart', 'v1_full', 'v1_couples']) {
        resetStats();
        const all = Array.from({ length: enN }, (_, i) => runEndless(k, i * 6151 + 3, d, EE));
        const reached = all.filter(s => s.phase !== 'over' && s.day >= d).length;
        const pol = all.filter(s => s.result === 'police').length;
        const cash50 = pct(all.map(s => s.cash), 0.5);
        const avgDay = (all.reduce((n, s) => n + s.day, 0) / enN).toFixed(1);
        const avgCuts = (all.reduce((n, s) => n + (s.stats.cuts || 0), 0) / enN).toFixed(2);
        console.log(`${k.padEnd(8)} target=${d}d  survived=${(reached / enN * 100).toFixed(0)}%  police=${(pol / enN * 100).toFixed(0)}%  avgDay=${avgDay}  cash50=฿${cash50}  avgCuts=${avgCuts}`);
      }
    }
  }
}
