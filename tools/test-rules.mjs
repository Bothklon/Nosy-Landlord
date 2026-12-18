import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { E, data } from './load.mjs';
import { run } from './sim.mjs';
const set = m => { const s = E.newGame('ทดสอบ', 1); for (const [r, t] of Object.entries(m)) { E.room(s, r).tenantId = t; E.info(s, t).joined = 1; } s.applicants = []; s.taleDay = 1e9; return s; }; // ปิดเรื่องต่อเนื่อง ให้เทสกติกาเดิมวัดเฉพาะระบบของมัน (เทสเรื่องต่อเนื่องอยู่ใน tests/stories.test.mjs)
// ปิดเคสและแขกของคืนนี้: แขกบางรายล็อกตัวเลือกตามเงื่อนไข จึงเลือกตัวแรกที่กดได้
const close = s => { s.incidents.forEach((_, i) => E.respond(s, i, 'ignore')); while (s.visitor) { const i = E.V[s.visitor].choices.findIndex((_, i) => E.visitorAvailable(s, i)); if (i < 0 || !E.answerVisitor(s, i).ok) s.visitor = null; } };
test('เพื่อนบ้าน 4 ทิศครบและสมมาตร', () => {
  assert.deepEqual(E.neighbors['202'], { left: '201', right: '203', down: '102', up: '302' });
  assert.deepEqual(E.neighbors['101'], { up: '201', right: '102' });
  const o = { left: 'right', right: 'left', up: 'down', down: 'up' };
  for (const a in E.neighbors) for (const d in E.neighbors[a]) assert.equal(E.neighbors[E.neighbors[a][d]][o[d]], a);
});
test('เสียงบีม: ลงล่าง+ข้าง ไม่ขึ้นบน และหมอต้นแพ้ 2 เท่า', () => {
  let s = set({ 202: 'beam', 102: 'dr_ton', 201: 'ek' });
  assert.equal(E.received(s, '102').noise, 6); assert.equal(E.received(s, '201').noise, 3);
  s = set({ 102: 'beam', 202: 'dr_ton' }); assert.equal(E.received(s, '202').noise, 0);
});
test('ผนังกันเสียง 50/100% กันเสียงและปิดสงครามเคาะเพดาน', () => {
  const s = set({ 202: 'beam', 102: 'dr_ton' }); s.cash = 9999;
  assert.equal(E.buy(s, '102', 'sound2').ok, false); E.buy(s, '102', 'sound1'); assert.equal(E.received(s, '102').noise, 3);
  E.buy(s, '102', 'sound2'); assert.equal(E.received(s, '102').noise, 0); E.toEvening(s); assert.equal(s.incidents.length, 0);
});
test('คอมโบ: สงครามต้องบน-ล่าง / ปลาร้าหาย / รวบตึงคืนถัดไป', () => {
  let s = set({ 202: 'beam', 102: 'dr_ton' }); E.toEvening(s); assert.equal(s.incidents[0].combo, 'ceiling_war');
  s = set({ 102: 'beam', 202: 'dr_ton' }); assert.equal(E.comboPairs(s).length, 0);
  s = set({ 101: 'pa_toi', 102: 'noey' }); E.toEvening(s); assert.equal(s.incidents[0].combo, 'fish_case');
  s = set({ 101: 'ja_khem', 102: 'boss_k' }); E.toEvening(s); s.incidents.forEach((_, i) => E.respond(s, i, 'ignore')); E.endDay(s); assert.ok(E.roomOf(s, 'boss_k'));
  E.toEvening(s); s.incidents.forEach((_, i) => E.respond(s, i, 'ignore')); const c = s.cash, r0 = s.stats.rent; E.endDay(s); assert.ok(!E.roomOf(s, 'boss_k')); assert.equal(s.cash, c + 4000 + s.stats.rent - r0); assert.equal(E.room(s, '102').broken, 2);
});
test('พี่เอกติดสายเทา Heat +6', () => {
  const s = set({ 101: 'ek', 102: 'boss_k' }); E.toEvening(s); s.incidents.forEach((_, i) => E.respond(s, i, 'ignore')); const h = s.heat; E.endDay(s); assert.equal(s.heat, h + 14 - E.B.dailyCool);
});
test('แกล้งตายฟรีครั้งเดียว / ค้างเรื่องจบวันไม่ได้ / ตอบซ้ำไม่ได้', () => {
  const s = set({ 202: 'beam', 102: 'dr_ton', 103: 'pa_toi', 101: 'noey' }); E.toEvening(s); assert.equal(s.incidents.length, 2); assert.equal(E.endDay(s).ok, false);
  const p = s.peace; E.respond(s, 0, 'ignore'); assert.equal(s.peace, p); E.respond(s, 1, 'ignore'); assert.ok(s.peace < p); assert.equal(E.respond(s, 0, 'fine').ok, false);
});
test('หมอดูวันละครั้งและเงินไม่ติดลบ', () => {
  const s = E.newGame('x', 5); assert.ok(E.oraclePeek(s, s.applicants[0]).ok); assert.equal(E.oracleCharm(s, 'toy').ok, false);
  const b = E.newGame('x', 5); b.cash = 10; assert.equal(E.oracleCharm(b, 'toy').ok, false); assert.equal(b.cash, 10);
});
test('ไม่มีหนี้แล้ว: ครบวันสุดท้าย (42 วัน) เงิน 0 ก็ชนะ / ค่าเช่าเก็บทุกคืน', () => {
  const s = E.newGame('x', 1); s.day = E.B.days; s.cash = 0; E.toEvening(s); s.bill = null; E.endDay(s); assert.equal(s.result, 'win');
  const t = set({ 101: 'dr_ton', 102: 'pa_toi' }), want = E.rentToday(t); assert.ok(want > 0); assert.equal(want, E.rentOf(t, 'dr_ton') + E.rentOf(t, 'pa_toi'));
  assert.equal(E.dayRent('dr_ton'), Math.round(E.T.dr_ton.rent / 70) * 10);
  E.toEvening(t); close(t); t.bill = null; const c = t.cash; E.endDay(t); assert.equal(t.cash, c + want); assert.ok(t.news.some(n => n.includes('เก็บค่าเช่า')));
});
test('บิลจ่ายแทน: จ่าย=เสียเงิน / ผัด=โดนผล / ไม่ตอบ=ผัดอัตโนมัติ / เงินไม่พอจ่ายไม่ได้', () => {
  const b = E.BILL.list[0], mk = () => { const s = E.newGame('x', 1); s.tutorial = false; s.day = 5; E.toEvening(s); close(s); s.bill = { id: b.id, cost: 800 }; return s; };
  let s = mk(); s.cash = 1000; assert.ok(E.payBill(s, true).ok); assert.equal(s.cash, 200); assert.equal(s.bill, null); assert.equal(E.payBill(s, true).ok, false);
  s = mk(); s.cash = 799; assert.equal(E.payBill(s, true).ok, false); assert.ok(s.bill);
  const p = s.peace, h = s.heat; assert.ok(E.payBill(s, false).ok); assert.equal(s.cash, 799); assert.equal(s.peace, Math.max(0, Math.min(100, p + (b.skipFx.peace || 0)))); assert.equal(s.heat, Math.max(0, Math.min(100, h + (b.skipFx.heat || 0))));
  s = mk(); s.cash = 5000; E.endDay(s); assert.equal(s.bill, null); assert.equal(s.stats.billsSkipped, 1);
  s = mk(); assert.deepEqual(E.load(JSON.stringify(s)), s); assert.equal(E.load(JSON.stringify({ ...s, bill: { id: 'zz', cost: 1 } })), null);
});
test('ค่าน้ำค่าไฟรายสัปดาห์: เงินพอหักเอง / ไม่พอโดนตัดไฟไม่แพ้ / ค้างสะสม / จ่ายต่อกลับ', () => {
  const mk = (cash, day = 7) => { const s = set({ 101: 'dr_ton', 102: 'pa_toi' }); s.day = day; s.cash = cash; E.toEvening(s); close(s); s.bill = null; return s; };
  let s = mk(50000); const cost = E.utilCost(s), c = s.cash, rent = E.rentToday(s); assert.equal(cost, E.UT.base + E.UT.perTenant * 2);
  E.endDay(s); assert.equal(s.cut, null); assert.equal(s.cash, c + rent - cost); assert.equal(s.stats.util, cost);
  s = mk(0); E.endDay(s); assert.equal(s.phase, 'morning'); assert.equal(s.cut.kind, 'power'); assert.equal(s.cut.owed, cost); assert.ok(s.news.some(n => n.includes(cost.toLocaleString('en-US'))));
  assert.ok(s.news.some(n => n.includes('ยังไม่มีไฟ') || n.includes('ยังโดนตัด'))); assert.deepEqual(E.load(JSON.stringify(s)), s); assert.equal(E.load(JSON.stringify({ ...s, cut: { kind: 'gas', owed: 1 } })), null);
  const p = s.peace; E.toEvening(s); close(s); s.bill = null; E.endDay(s); assert.ok(s.peace <= p + 3 + E.UT.cutPeace + 5);
  s.cash = 0; assert.equal(E.restoreUtil(s).ok, false); s.cash = E.restoreCost(s); const r = E.restoreUtil(s); assert.ok(r.ok && r.line); assert.equal(s.cash, 0); assert.equal(s.cut, null); assert.equal(E.restoreUtil(s).ok, false);
  s = mk(0, 14); s.cut = { kind: 'power', owed: 900 }; const w2 = E.utilCost(s); E.endDay(s); assert.equal(s.cut.owed, 900 + w2); assert.ok(w2 > E.UT.base + E.UT.perTenant * 2 - 1);
  s = mk(0, 14); E.endDay(s); assert.equal(s.cut.kind, 'water');
  s = E.newGame('x', 1, true); s.day = 3; s.cash = 0; E.toEvening(s); close(s); E.endDay(s); assert.equal(s.cut, null);
});
test('ลูกบ้านชายไม่พูด คะ/ค่ะ และลูกบ้านหญิงไม่พูด ครับ ในแชตจริง', () => {
  const male = ['dr_ton', 'ek', 'beam', 'dj_kong', 'boss_k', 'ja_khem', 'oat', 'aj_kong', 'lung_somchai'], female = ['pa_toi', 'mind', 'pam', 'noey', 'nuch', 'ghost_404', 'prae'];
  const bad = [];
  for (const k of ['random', 'stir', 'smart', 'fine']) for (let i = 0; i < 40; i++) { const s = run(k, i * 31 + 5); for (const c of s.chat) { const t = c.text.replace(/'[^']*'|"[^"]*"|“[^”]*”/g, ''); if (male.includes(c.from) && /ค่ะ|คะ(?!แนน)|ดิฉัน/.test(t) || female.includes(c.from) && /ครับ/.test(t)) bad.push(c.from + ': ' + c.text); } }
  assert.deepEqual([...new Set(bad)].slice(0, 5), []);
});
test('บิล: ไม่มีตอนสอนเล่น / เกมจริงมีมาบ้าง / ไม่มาติดกันทุกวัน', () => {
  let n = 0;
  for (let i = 1; i <= 60; i++) { const t = E.newGame('x', i, true); E.toEvening(t); assert.equal(t.bill, null); const s = E.newGame('x', i); E.toEvening(s); if (s.bill) n++; }
  assert.ok(n > 5, 'บิลมาบ้าง ' + n);
  const s = E.newGame('x', 7); let last = -9;
  for (let d = 0; d < 27 && s.phase !== 'over'; d++) { E.toEvening(s); if (s.bill) { assert.ok(s.day - last >= E.BILL.gap); last = s.day; } close(s); E.endDay(s); }
});
test('เซฟ: โหลดกลับเท่าเดิม เซฟเสียไม่พัง', () => {
  const s = E.newGame('x', 3); E.accept(s, s.applicants[0], '101'); assert.deepEqual(E.load(JSON.stringify(s)), s);
  for (const x of [null, '', '{', '{}', '{"saveVersion":9}', JSON.stringify({ ...s, cash: null }), JSON.stringify({ ...s, applicants: ['xx'] })]) assert.equal(E.load(x), null);
});
test('สุ่มเล่น 1,400 เกมจนจบ ค่าไม่หลุดและไม่มีคนซ้ำห้อง', () => {
  for (const k of ['idle', 'random', 'picky', 'greedy', 'fine', 'stir', 'smart']) for (let i = 0; i < 200; i++) {
    const s = run(k, i), ids = E.active(s).map(r => r.tenantId); assert.ok(s.result); assert.equal(new Set(ids).size, ids.length);
    assert.ok(s.cash >= 0 && s.peace >= 0 && s.heat <= 100 && !/null|NaN|undefined|\{[a-z]+\}/.test(s.chat.map(c => c.text).join()));
  }
});
test('กฎเหล็ก: ไม่มีคำต้องห้ามในเกม + ข้อมูลอ้าง id ถูก', () => {
  for (const d of ['../data/', '../src/']) for (const f of readdirSync(new URL(d, import.meta.url))) if (/\.(json|js)$/.test(f)) assert.ok(!readFileSync(new URL(d + f, import.meta.url), 'utf8').replace(/"strictRule":.*/g, '').includes('โ' + 'ยม'), f);
  for (const c of data.adjacency.combos) assert.ok(E.T[c.a] && (E.T[c.b] || E.U[c.b] || c.relation === 'group'));
  for (const t of data.story.templates) assert.ok(E.S[t.id]); assert.equal(Object.keys(E.S).length, 36);
});

test('ไม่มีระบบหนี้แล้ว: ข้อความที่ผู้เล่นเห็นไม่พูดถึงหนี้ธนาคาร/ปลดหนี้/งวดหนี้ (แก๊งทวงหนี้ของโอ๊ตยังมีได้)', () => {
  const old = /ปลดหนี้|หนี้ธนาคาร|งวดหนี้|หนี้ 4 งวด|จ่ายหนี้|debt[- ]free|bank[- ]debt/i, bad = [];
  const walk = (v, at) => { if (typeof v === 'string') { if (old.test(v)) bad.push(at + ': ' + v.slice(0, 60)); } else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) if (k !== 'id' && !k.startsWith('_')) walk(x, at + '.' + k); };
  for (const f of readdirSync(new URL('../data/', import.meta.url))) if (f.endsWith('.json')) walk(JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url), 'utf8')), f);
  for (const f of ['ui.js', 'art_m3_cards.js']) for (const m of readFileSync(new URL('../src/' + f, import.meta.url), 'utf8').matchAll(/(['"`])((?:(?!\1).)*)\1/g)) if (old.test(m[2]) && !/s\.result === 'debt'/.test(m[0])) bad.push(f + ': ' + m[2].slice(0, 60));
  assert.deepEqual(bad, []);
});
test('ครบ 7 วัน: ไม่มีหนี้ เพ่งเล็งเย็นลง เกมเดินต่อแม้เงิน 0', () => {
  const s = E.newGame('x', 1); s.day = 7; s.cash = 0; s.heat = 50; E.toEvening(s); s.bill = null; E.endDay(s);
  assert.equal(s.phase, 'morning'); assert.equal(s.day, 8); assert.equal(s.stats.paid, 1); assert.ok(s.heat <= 50 - E.B.weeklyCool + 5); assert.ok(s.news.some(n => n.includes('สัปดาห์ที่ 1')));
  assert.equal(E.B.debt, undefined);
});

test('V1: ลูกบ้านครบ 35 คน มีข้อมูลพอเล่น', () => {
  assert.equal(Object.keys(E.T).length, 35);
  for (const t of Object.values(E.T)) assert.ok(t.name && t.qa.length >= 2 && t.traits.length && t.secret && Number.isFinite(t.rent), t.id);
});
test('M2: ชั้น 3 และห้อง 404 ต้องสร้างก่อนถึงเข้าได้', () => {
  const s = E.newGame('x', 1); s.cash = 99999; const id = s.applicants[0] === 'ghost_404' ? s.applicants[1] : s.applicants[0];
  assert.equal(E.accept(s, id, '301').ok, false); assert.equal(E.buyB(s, 'attic_404').ok, false);
  assert.ok(E.buyB(s, 'floor_3').ok); assert.ok(E.accept(s, id, '301').ok); assert.ok(E.buyB(s, 'attic_404').ok); assert.equal(E.buyB(s, 'floor_3').ok, false);
  assert.ok(s.queue.includes('chat_25_floor3_grand_opening'));
});
test('M2: หมอดูกลับมาหลังวันที่ 7 ก็ต่อเมื่อสร้างโต๊ะประจำ', () => {
  const s = E.newGame('x', 2); s.day = 8; assert.equal(E.oraclePeek(s, s.applicants[0]).ok, false);
  s.cash = 9999; E.buyB(s, 'oracle_stall_upgrade'); assert.ok(E.oraclePeek(s, s.applicants[0]).ok);
});
test('M2: ตำรวจมาเมื่อเพ่งเล็งสูง ต้องตอบก่อนจบวัน', () => {
  const s = E.newGame('x', 3); s.heat = 70; E.toEvening(s); assert.equal(s.visitor, 'police'); assert.equal(E.endDay(s).ok, false);
  const c = s.cash; E.answerVisitor(s, 0); assert.equal(s.cash, c - 1500); assert.equal(s.heat, 40); assert.ok(E.endDay(s).ok);
});
test('M2: ปรับเงินถี่ๆ ได้เงินลดลง ความเพ่งเล็งไม่ต่ำกว่า 2', () => {
  const s = E.newGame('x', 1), x = { source: 'beam', victim: 'dr_ton', severity: 2, tpl: null };
  const a = E.effects(s, x, 'fine'); s.weekFines = 4; const b = E.effects(s, x, 'fine'); assert.ok(b.cash < a.cash && b.heat >= 2);
});
test('M2: รอดครบ 42 วันแล้วเล่นต่อแบบไม่จบได้', () => {
  const s = E.newGame('x', 1); s.day = E.B.days; s.cash = 0; E.toEvening(s); close(s); E.endDay(s); assert.equal(s.result, 'win');
  assert.ok(E.goEndless(s).ok); assert.equal(s.day, E.B.days + 1); assert.equal(s.endless, true); assert.deepEqual(E.load(JSON.stringify(s)), s);
  s.day = E.B.days + 7; s.cash = 0; E.toEvening(s); close(s); E.endDay(s); assert.equal(s.phase, 'morning'); assert.equal(s.day, E.B.days + 8);
});
test('V1: คอมโบผีแอร์ฟรี + ลุงสมชายส่อง + คอมโบตัวละครใหม่ครบ 19 ชุด', () => {
  assert.equal(data.adjacency.combos.length, 19);
  const s = set({}); const under404 = E.neighborsOf(s)['404'].down;
  E.room(s, under404).tenantId = 'pam'; E.info(s, 'pam').joined = 1;
  E.room(s, '201').tenantId = 'lung_somchai'; E.info(s, 'lung_somchai').joined = 1;
  s.building.push('floor_3', 'attic_404'); E.room(s, '404').tenantId = 'ghost_404'; E.info(s, 'ghost_404').joined = 1;
  E.room(s, under404).upgrades.push('secondhand_ac'); E.room(s, '101').tenantId = 'boss_k'; E.info(s, 'boss_k').joined = 1;
  const ids = E.comboPairs(s).map(k => k.id); for (const k of ['free_ghost_ac', 'ghost_hunt', 'peephole_spy']) assert.ok(ids.includes(k), k);
  // ตรวจคอมโบใหม่ V.1 ทั้ง 5 ชุด
  const s2 = set({ 101: 'madam_chaba', 102: 'noey', 201: 'noo_na', 202: 'mind', 103: 'lung_sak', 203: 'aj_kong' });
  const ids2 = E.comboPairs(s2).map(k => k.id);
  for (const k of ['cat_club', 'live_parcel_chaos', 'herbal_shrine']) assert.ok(ids2.includes(k), k);
  const s3 = set({ 101: 'chang_tum', 102: 'pa_somsri', 103: 'lung_somchai' });
  E.room(s3, '102').upgrades.push('secondhand_ac');
  const ids3 = E.comboPairs(s3).map(k => k.id);
  for (const k of ['tum_ac_fix', 'somsri_meter_alliance']) assert.ok(ids3.includes(k), k);
});
test('M2: น้องลดาเข้าได้เฉพาะห้อง 404 เท่านั้น', () => {
  const s = E.newGame('x', 1); s.cash = 99999; E.buyB(s, 'floor_3'); E.buyB(s, 'attic_404'); s.applicants = ['ghost_404'];
  assert.equal(E.accept(s, 'ghost_404', '101').ok, false);
  assert.ok(E.accept(s, 'ghost_404', '404').ok);
});
test('M2: อัปเกรดครบ 3 หมวด (ห้อง / ส่วนกลาง / สกิลเจ้าของหอ) ทำงานจริง', () => {
  const cats = new Set(Object.values(E.U).map(u => u.cat));
  assert.ok(cats.has('room') && cats.has('building') && cats.has('perk'));
  // ห้อง: luxury_room คูณค่าเช่าแพร 2 เท่า + 1500, ghost_ward กัน weird
  const s = set({ 201: 'prae', 202: 'aj_kong' }); s.cash = 99999;
  const basePrae = E.rentOf(s, 'prae'); E.buy(s, '201', 'luxury_room'); assert.equal(basePrae, E.dayRent('prae')); assert.equal(E.rentOf(s, 'prae'), Math.round((E.T.prae.rent * 2 + 1500) / 70) * 10);
  E.buy(s, '201', 'ghost_ward'); assert.equal(E.received(s, '201').weird, 0);
  // ส่วนกลาง: coin_washer (+400/วัน), parcel_booth (+5 peace), cctv_hallway (-2 heat)
  E.buyB(s, 'coin_washer'); E.buyB(s, 'parcel_booth'); E.buyB(s, 'cctv_hallway');
  // สกิลเจ้าของหอ: peephole_glass + blame_shift_skill + overcharge_utilities
  E.buyB(s, 'peephole_glass'); assert.ok(E.peep(s, 'prae').ok); assert.equal(E.info(s, 'prae').known, true); assert.equal(E.peep(s, 'aj_kong').ok, false);
  E.buyB(s, 'blame_shift_skill'); E.toEvening(s); const h0 = s.heat; assert.ok(E.blame(s).ok); assert.equal(s.heat, Math.max(0, h0 - 10)); assert.equal(E.blame(s).ok, false);
  const cashBefore = s.cash; close(s); E.endDay(s); assert.ok(s.cash >= cashBefore + 400);
  assert.equal(s.asksLeft, E.B.asksPerDay + 1);
});
test('M2: แขกไม่ได้รับเชิญครบ 4 แบบ มีทางออกฟรีไม่ล็อกเกม และกลอนเหล็กกันทวงหนี้ได้', () => {
  for (const id of ['police', 'loan_shark', 'exorcist', 'exposer_page']) {
    assert.ok(E.V[id], 'missing visitor ' + id);
    assert.ok(E.V[id].choices.some(c => (c.effects.cash || 0) >= 0), 'visitor soft-lock if cash=0: ' + id);
  }
  // กลอนเหล็กกันแก๊งทวงหนี้เมื่อมีโอ๊ต
  const s = set({ 101: 'oat' }); E.room(s, '101').upgrades.push('steel_lock');
  for (let i = 0; i < 30; i++) { const c = structuredClone(s); c.seed = i * 97 + 1; E.toEvening(c); assert.notEqual(c.visitor, 'loan_shark'); }
  // ไม่มีกลอนเหล็ก -> loan_shark มาได้, มี ghost_404 -> exorcist มาได้, peace<=35 -> exposer_page มาได้
  const seen = new Set();
  for (let i = 0; i < 80; i++) {
    const c1 = set({ 101: 'oat' }); c1.seed = i * 31 + 3; E.toEvening(c1); if (c1.visitor) seen.add(c1.visitor);
    const c2 = E.newGame('x', i * 31 + 7); c2.building.push('floor_3', 'attic_404'); E.room(c2, '404').tenantId = 'ghost_404'; E.info(c2, 'ghost_404').joined = 1; E.toEvening(c2); if (c2.visitor) seen.add(c2.visitor);
    const c3 = E.newGame('x', i * 31 + 11); c3.peace = 20; E.toEvening(c3); if (c3.visitor) seen.add(c3.visitor);
  }
  for (const id of ['loan_shark', 'exorcist', 'exposer_page']) assert.ok(seen.has(id), 'visitor never triggered: ' + id);
});

test('every report card title is reachable, shady kingpin needs 3 C-group tenants living in the dorm', () => {
  const ids = (E.reportTitle(E.newGame('x', 1)) && E.TITLE_RULES) ? Object.keys(E.TITLE_RULES) : [];
  assert.equal(E.reportTitle(E.newGame('x', 1)).id, 'title_survivor');
  const shady = Object.values(E.T).filter(t => t.group === 'C').map(t => t.id);
  assert.ok(shady.length >= 3);
  const k = E.newGame('x', 1); k.peace = 50; k.stats.heatMax = 60; shady.slice(0, 2).forEach((id, n) => { k.rooms[n].tenantId = id; });
  assert.notEqual(E.reportTitle(k).id, 'title_shady_kingpin');
  k.rooms[2].tenantId = shady[2]; assert.equal(E.reportTitle(k).id, 'title_shady_kingpin');
  const g = E.newGame('x', 1); g.stats.fineCash = 15000; g.stats.stirs = 5; g.stats.heatMax = 60; assert.equal(E.reportTitle(g).id, 'title_gossip_mogul');
  const p = E.newGame('x', 1); p.stats.peaceSum = 80 * 42; p.stats.peaceDays = 42; p.stats.heatMax = 30; p.heat = 10; assert.equal(E.reportTitle(p).id, 'title_saint_landlord');
  const h = E.newGame('x', 1); h.stats.heatMax = 60; h.stats.combos = ['a', 'b', 'c']; E.info(h, 'ghost_404').joined = 5; assert.equal(E.reportTitle(h).id, 'title_ghost_whisperer');
  const f = E.newGame('x', 1); f.stats.heatMax = 60; ['101', '102', '103'].forEach(rid => { E.room(f, rid).upgrades.push('luxury_room'); }); E.room(f, '101').tenantId = 'dr_ton'; E.info(f, 'dr_ton').mood = 80; assert.equal(E.reportTitle(f).id, 'title_five_star_dorm');
  const mv = E.newGame('x', 1); mv.stats.heatMax = 60; mv.stats.moves = 3; assert.equal(E.reportTitle(mv).id, 'title_room_shuffler');
  assert.deepEqual(ids.sort(), ['title_five_star_dorm', 'title_ghost_whisperer', 'title_gossip_mogul', 'title_room_shuffler', 'title_saint_landlord', 'title_shady_kingpin']);
});

test('real play feeds title stats: fine cash, average peace and max heat', () => {
  const s = E.newGame('x', 3); E.toEvening(s);
  const i = s.incidents.findIndex(x => !x.done); if (i >= 0) E.respond(s, i, 'fine');
  s.incidents.forEach((x, j) => { if (!x.done) E.respond(s, j, 'ignore'); }); if (s.visitor) E.answerVisitor(s, 0);
  const heat = s.heat, peace = s.peace; E.endDay(s);
  if (i >= 0) assert.ok(s.stats.fineCash > 0);
  assert.equal(s.stats.peaceDays, 1); assert.equal(s.stats.peaceSum, peace); assert.equal(s.stats.heatMax, heat);
});
