// M5 รอบ 1: ผลตามหลังการปรับ ค้างปรับ ปุ่มทวง เซฟ v4
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { E, data } from '../tools/load.mjs';

const set = (m, seed = 1) => { const s = E.newGame('ทดสอบ', seed); for (const [r, t] of Object.entries(m)) { E.room(s, r).tenantId = t; E.info(s, t).joined = 1; } s.applicants = []; return s; };
const evening = s => { s.phase = 'evening'; s.incidents = []; s.visitor = null; };
const fineCase = (s, src, vic, cash = 1000) => { s.incidents.push({ source: src, victim: vic, channel: 'noise', severity: 1, combo: null, tpl: null, done: null }); return s.incidents.length - 1; };
const owe = (s, tenant, amount, since = s.day, due = s.day) => { const id = ++s.fuSeq; s.owed.push({ id, tenant, amount, since, nag: 0 }); s.followUps.push({ id, kind: 'owed', tenant, due, late: 0 }); return id; };
// แชตที่ผู้เล่นเห็นตอนนี้ (ตรรกะเดียวกับ caseChat ใน ui.js)
const shown = s => { const cur = s.incidents.findIndex(x => !x.done), c = cur < 0 ? Infinity : cur; return s.chat.filter(m => !(m.day === s.day && m.k != null && m.k > c)); };

test('trait ของลูกบ้าน 22 คนตรงตาราง และทุก trait มีสัดส่วน', () => {
  const want = { dr_ton: 'polite', pa_toi: 'grumbler', mind: 'broke', ek: 'proud', beam: 'hothead', dj_kong: 'polite', pam: 'hothead', noey: 'polite', boss_k: 'hush', ja_khem: 'proud', oat: 'broke', nuch: 'grumbler', ghost_404: 'polite', aj_kong: 'hothead', prae: 'proud', lung_somchai: 'grumbler', chef_toon: 'polite', pang: 'polite', jon: 'broke', tim: 'grumbler', moo: 'hush', tonkla: 'hush' };
  assert.equal(data.master.tenants.length, 22);
  for (const t of data.master.tenants) { assert.equal(t.trait, want[t.id], t.id); assert.equal(E.traitOf(t.id), want[t.id]); }
  for (const k of new Set(Object.values(want))) { const o = data.followUps.fine.odds[k]; assert.ok(o && o.paid + o.owed + o.threat === 100, k); }
  assert.deepEqual(data.followUps.fine.odds.polite, { paid: 85, owed: 13, threat: 2 });
  assert.deepEqual(data.followUps.fine.odds.hush, { paid: 90, owed: 10, threat: 0 });
});

test('followUps.json: บทที่รอบ 1 ใช้มีครบ ไม่มีคำต้องห้าม ไม่มีตัวเลขเงินตายตัว', () => {
  const raw = readFileSync(new URL('../data/followUps.json', import.meta.url), 'utf8'), F = data.followUps;
  assert.ok(!raw.includes('โ' + 'ยม'));
  for (const o of ['paid', 'owed']) assert.ok(F.fine.outcomes[o].lines.any.length, o);
  for (const c of ['soft', 'hard', 'drop']) { assert.ok(F.owner[c].length, c); assert.ok(F.collect[c], c); }
  for (const k of ['softPaid', 'softStall', 'hardPaid', 'drop']) assert.ok(F.answer[k].any.length, k);
  assert.ok(F.remind.any.length && F.selfPay.any.length);
  const lines = JSON.stringify([F.fine.outcomes, F.remind, F.answer, F.selfPay, F.owner]);
  assert.ok(!/\d{3,}/.test(lines.replace(/0x[0-9A-F]+/g, '')), 'ใช้ {fine} แทนตัวเลขเงิน');
  assert.ok(!/ครับ|ค่ะ/.test(JSON.stringify(F.owner)), 'เจ้าของหอพูดกลาง');
});

test('ปรับแล้วทอยผล: ค้าง = เงินยังไม่เข้า มีบทลูกบ้าน และขึ้นเป็นเคสค่ำถัดไป', () => {
  let hit = 0;
  for (let seed = 1; seed < 80 && !hit; seed++) {
    const s = set({ 201: 'oat', 202: 'dr_ton' }, seed); evening(s); const i = fineCase(s, 'oat', 'dr_ton'), cash = s.cash;
    const r = E.respond(s, i, 'fine'); assert.ok(r.ok);
    if (!r.delta.owed) { assert.equal(s.cash, cash + r.delta.cash); continue; }
    hit++; assert.equal(s.cash, cash, 'ค้างแล้วเงินไม่เข้า'); assert.equal(s.owed.length, 1); assert.equal(s.owed[0].amount, r.delta.owed);
    assert.equal(s.chat.at(-1).from, 'oat'); assert.equal(s.chat.at(-1).k, i, 'บทตอบอยู่ในเคสเดิม');
    assert.ok(E.endDay(s).ok); s.applicants = []; assert.ok(E.toEvening(s).ok);
    const fu = s.incidents.findIndex(x => x.kind === 'fu'); assert.ok(fu >= 0); assert.equal(s.incidents[fu].amount, r.delta.owed);
    assert.equal(E.respond(s, fu, 'fine').ok, false, 'เคสค้างปรับใช้ปุ่มปกติไม่ได้');
  }
  assert.ok(hit, 'โอ๊ต (broke) ต้องมี seed ที่ค้าง');
});

test('ตอนต่อต่อท้ายเคสปกติ ไม่แทรกกลางเคส และแชตของตอนต่อซ่อนจนเคสก่อนหน้าจบ', () => {
  for (let seed = 1; seed < 40; seed++) {
    const s = set({ 202: 'beam', 102: 'dr_ton', 201: 'pam' }, seed); s.day = 2; owe(s, 'pam', 1700, 1, 2);
    assert.ok(E.toEvening(s).ok);
    const fu = s.incidents.findIndex(x => x.kind === 'fu'); assert.equal(fu, s.incidents.length - 1, 'ตอนต่ออยู่ท้ายคิว');
    const mine = s.chat.filter(c => c.day === s.day && c.k === fu); assert.ok(mine.length && mine.every(c => c.from === 'pam'));
    if (fu > 0) assert.ok(mine.every(c => !shown(s).includes(c)), 'ยังไม่เห็นก่อนจบเคสแรก');
    s.incidents.forEach((x, i) => { if (!x.kind) assert.ok(E.respond(s, i, 'mediate').ok || E.respond(s, i, 'ignore').ok); });
    assert.ok(mine.every(c => shown(s).includes(c)), 'จบเคสปกติแล้วเห็นตอนต่อ');
  }
});

test('วันละไม่เกิน 2 ตอน กดได้ 1 เรื่อง ที่เหลือเลื่อนไม่เกิน 2 วันแล้วใช้ผลปริยาย', () => {
  const s = set({ 101: 'oat', 103: 'mind', 303: 'nuch' }); s.day = 5;
  E.room(s, '303').tenantId = null; E.room(s, '102').tenantId = 'nuch'; // ไม่ติดกัน เลี่ยงเคสปกติ
  owe(s, 'oat', 800, 4, 5); owe(s, 'mind', 600, 4, 5);
  s.followUps.push({ id: ++s.fuSeq, kind: 'selfPay', tenant: 'nuch', amount: 300, due: 5, late: 0 });
  assert.ok(E.toEvening(s).ok);
  assert.equal(s.incidents.filter(x => x.kind === 'fu').length, 1, 'กดได้วันละเรื่อง');
  const left = s.followUps.find(f => f.tenant === 'mind'); assert.ok(left); assert.equal(left.due, 6); assert.equal(left.late, 1);
  // เลื่อนครบ 2 วันแล้วหาย (หนี้ยังอยู่ ไปเข้ากติกาจ่ายเอง)
  left.late = 2; left.due = 5; s.phase = 'morning'; s.incidents = []; s.followUps = [left]; s.owed = s.owed.filter(o => o.tenant === 'mind');
  assert.ok(E.toEvening(s).ok); assert.equal(s.followUps.length, 0); assert.equal(s.owed.length, 1);
  assert.equal(s.incidents.filter(x => x.kind === 'fu').length, 1, 'เรื่องเดียวที่ถึงวันได้ขึ้น');
});

test('ทวงแรง: ได้เงินแน่ สงบลด / ช่างมัน: ตัดหนี้ สงบเพิ่ม / ทวงดีๆ: ได้หรือค้างต่อ', () => {
  const C = data.followUps.collect;
  const mk = seed => { const s = set({ 201: 'oat' }, seed); evening(s); s.peace = 50; owe(s, 'oat', 1000); s.incidents.push({ kind: 'fu', fu: s.fuSeq, source: 'oat', victim: 'oat', channel: 'fu', severity: 0, combo: null, tpl: null, done: null, amount: 1000 }); return s; };
  let s = mk(1), c = s.cash, r = E.respondFollow(s, 0, 'hard');
  assert.ok(r.ok && r.paid); assert.equal(s.cash, c + 1000); assert.equal(s.peace, 50 + C.hard.peace); assert.equal(s.owed.length, 0); assert.equal(s.incidents[0].done, 'hard');
  s = mk(1); c = s.cash; r = E.respondFollow(s, 0, 'drop');
  assert.ok(r.ok && !r.paid); assert.equal(s.cash, c); assert.equal(s.peace, 50 + C.drop.peace); assert.equal(s.owed.length, 0);
  let paid = 0, stall = 0;
  for (let seed = 1; seed < 60; seed++) {
    s = mk(seed); c = s.cash; r = E.respondFollow(s, 0, 'soft'); assert.ok(r.ok); assert.equal(s.peace, 50);
    if (r.paid) { paid++; assert.equal(s.cash, c + 1000); assert.equal(s.owed.length, 0); } else { stall++; assert.equal(s.cash, c); assert.equal(s.owed[0].nag, 1); }
  }
  assert.ok(paid > stall && stall > 0, 'ทวงดีๆ ส่วนใหญ่ได้ แต่ไม่ใช่ทุกครั้ง');
  assert.equal(E.respondFollow(s, 0, 'hard').ok, false, 'กดซ้ำไม่ได้');
  for (const b of ['me', 'oat']) assert.ok(s.chat.some(m => m.from === b && m.k === 0));
});

test('ค้างครบ 3 วันไม่ได้เงิน: จ่ายเอง 30% ที่เหลือหาย ไม่หักเงินสดที่มี', () => {
  const s = set({ 101: 'oat' }); s.day = 2; evening(s); owe(s, 'oat', 1700, 2, 99);
  s.cash = 5000;
  for (let d = 2; d <= 5; d++) { const before = s.cash; assert.equal(s.owed.length, 1, 'วัน ' + d + ' ยังค้าง'); assert.ok(E.endDay(s).ok); assert.ok(s.cash >= before, 'ไม่หักเงินสด'); evening(s); }
  assert.equal(s.owed.length, 0); assert.ok(s.news.some(n => n.includes('510')), s.news.join('|'));
  assert.equal(s.stats.fineCash, 510);
  assert.ok(s.followUps.some(f => f.kind === 'selfPay' && f.amount === 510));
});

test('ค้างพร้อมกันไม่เกิน 2 รายการ รายการที่ 3 จ่ายทันที / ลูกบ้านย้ายออก หนี้หาย', () => {
  const s = set({ 201: 'oat', 202: 'mind', 203: 'pam' }); evening(s); owe(s, 'oat', 500); owe(s, 'mind', 500);
  for (let k = 0; k < 30; k++) assert.equal(E.fineOut(s, 'pam'), 'paid');
  s.owed.pop(); s.followUps.pop(); let o = 0; for (let k = 0; k < 200; k++) if (E.fineOut(s, 'mind') === 'owed') o++;
  assert.ok(o > 100, 'broke ค้างบ่อย'); // 65+5 จาก 100
  let h = set({ 201: 'boss_k' }); evening(h); let ho = 0; for (let k = 0; k < 200; k++) if (E.fineOut(h, 'boss_k') === 'owed') ho++;
  assert.ok(ho < 50, 'hush จ่ายเกือบทุกครั้ง');
});

test('ช่วงสอนปิดระบบนี้ และน้องลดาไม่โดนปรับ', () => {
  for (let seed = 1; seed < 40; seed++) {
    const s = E.newTutorial('t', seed); for (const [r, t] of Object.entries({ 201: 'oat', 202: 'mind' })) { E.room(s, r).tenantId = t; E.info(s, t).joined = 1; }
    evening(s); fineCase(s, 'oat', 'mind'); const r = E.respond(s, 0, 'fine'); assert.ok(r.ok); assert.ok(!r.delta.owed); assert.equal(s.owed.length, 0);
  }
  const s = set({ 404: 'ghost_404', 303: 'oat' }); evening(s); fineCase(s, 'ghost_404', 'oat');
  assert.equal(E.canFine(s.incidents[0]), false); assert.equal(E.respond(s, 0, 'fine').ok, false); assert.ok(E.respond(s, 0, 'mediate').ok);
});

test('เซฟ v5: โหลดเซฟ v2/v3/v4 ได้ เติมช่องใหม่ และ load() ตรวจรูปแบบ', () => {
  const curV = E.newGame('x', 1).saveVersion;
  assert.ok(curV >= 4);
  for (const v of [2, 3, 4]) {
    const old = E.newGame('x', 5); old.saveVersion = v; for (const k of ['followUps', 'owed', 'pageRisk', 'fuSeq']) delete old[k];
    const s = E.load(JSON.stringify(old)); assert.ok(s, 'v' + v);
    assert.equal(s.saveVersion, curV); assert.deepEqual([s.followUps, s.owed, s.pageRisk, s.fuSeq], [[], [], 0, 0]);
  }
  const g = E.newGame('x', 5); owe(g, 'oat', 900); assert.ok(E.load(JSON.stringify(g)), 'เซฟที่มีค้างปรับโหลดได้');
  const bad = [x => { x.owed = {}; }, x => { x.owed[0].tenant = 'nobody'; }, x => { x.owed[0].amount = 'a'; }, x => { x.followUps[0].kind = 'zzz'; }, x => { x.pageRisk = 5; }, x => { x.fuSeq = -1; }, x => { x.incidents = [{ kind: 'fu', source: 'oat', victim: 'oat' }]; }, x => { x.saveVersion = curV + 1; }];
  for (const f of bad) { const c = structuredClone(g); f(c); assert.equal(E.load(JSON.stringify(c)), null, f.toString()); }
});

test('เล่นจริงทั้งเกม: เคสค้างปรับปิดได้ทุกค่ำ ไม่มีบทว่าง/ตัวแปรหลุด', async () => {
  const { run } = await import('../tools/sim.mjs');
  let fu = 0;
  for (let i = 0; i < 60; i++) {
    const s = run('smart', i * 31);
    assert.ok(!/null|undefined|NaN|\{fine\}/.test(s.chat.map(c => c.text).join('|')));
    fu += s.chat.filter(c => /ค่าปรับ/.test(c.text)).length;
    assert.ok(E.load(JSON.stringify(s)) || s.phase === 'over');
  }
  assert.ok(fu > 0);
});
