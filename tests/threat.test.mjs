// M5 รอบ 3: ปรับแล้วลูกบ้านขู่แจ้งเพจแฉ ปุ่มตัดบท pageRisk และแขกเพจแฉ
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { E, data } from '../tools/load.mjs';

const set = (m, seed = 1) => { const s = E.newGame('ทดสอบ', seed); for (const [r, t] of Object.entries(m)) { E.room(s, r).tenantId = t; E.info(s, t).joined = 1; } s.applicants = []; return s; };
const evening = s => { s.phase = 'evening'; s.incidents = []; s.visitor = null; };
const fineCase = s => { s.incidents.push({ source: 'beam', victim: 'dr_ton', channel: 'noise', severity: 1, combo: null, tpl: null, done: null }); return s.incidents.length - 1; };
// หา seed ที่บีม (hothead) ขู่เพจหลังโดนปรับ
function threatened(from = 1) {
  for (let seed = from; seed < from + 300; seed++) {
    const s = set({ 201: 'beam', 202: 'dr_ton' }, seed); evening(s); const i = fineCase(s), cash = s.cash;
    const r = E.respond(s, i, 'fine'); assert.ok(r.ok);
    if (r.delta.threat) return { s, i, r, cash };
  }
  throw Error('ไม่มี seed ที่ขู่');
}

test('followUps.json: บท threat ครบทุกนิสัย เจ้าของหอพูดกลาง ไม่มีตัวเลขเงินตายตัว', () => {
  const raw = readFileSync(new URL('../data/followUps.json', import.meta.url), 'utf8'), F = data.followUps;
  assert.ok(!raw.includes('โ' + 'ยม'));
  assert.ok(F.fine.outcomes.threat.lines.any.length);
  for (const c of E.THREAT) { assert.ok(F.threat.owner[c].length, c); assert.ok(F.threat.answer[c].any.length, c); assert.ok(F.threat.fx[c], c); }
  for (const k of Object.keys(F.fine.odds)) if (F.fine.odds[k].threat) assert.ok(F.threat.post[k] > 0 && F.threat.post[k] <= 1, k);
  assert.ok(F.page.decay > 0 && F.page.caption.length);
  const lines = JSON.stringify([F.fine.outcomes.threat, F.threat.owner, F.threat.answer, F.page.caption]);
  assert.ok(!/\d{3,}/.test(lines), 'ใช้ {fine} แทนตัวเลขเงิน');
  assert.ok(!/ครับ|ค่ะ/.test(JSON.stringify(F.threat.owner)), 'เจ้าของหอพูดกลาง');
});

test('ขู่เพจ: เงินไม่เข้า มีบทขู่ในเคสเดิม และขึ้นเคสตัดบทต่อท้ายคืนเดียวกัน ต้องตอบก่อนนอน', () => {
  const { s, i, r, cash } = threatened();
  assert.equal(s.cash, cash, 'ขู่แล้วเงินยังไม่เข้า'); assert.equal(s.owed.length, 0);
  assert.equal(s.stats.fineCash || 0, 0, 'ยังไม่นับเป็นค่าปรับที่เก็บได้');
  const said = s.chat.filter(c => c.k === i && c.from === 'beam'); assert.ok(said.length);
  assert.ok(said.at(-1).text.includes(r.delta.threat.toLocaleString('en-US')), 'บทขู่ใช้ยอดจริง');
  const t = s.incidents.length - 1, x = s.incidents[t];
  assert.equal(x.sub, 'threat'); assert.equal(x.source, 'beam'); assert.equal(x.amount, r.delta.threat); assert.equal(x.done, null);
  assert.equal(E.endDay(s).ok, false, 'ยังไม่ตัดบท นอนไม่ได้');
  assert.equal(E.respond(s, t, 'fine').ok, false, 'เคสขู่ใช้ปุ่มปกติไม่ได้');
  assert.equal(E.respondFollow(s, t, 'soft').ok, false, 'เคสขู่ใช้ปุ่มทวงไม่ได้');
});

test('ขอคุยกันก่อน: ยกค่าปรับ ลดความเสี่ยงเพจที่มีอยู่ (ไม่ต่ำกว่า 0)', () => {
  const { s } = threatened(), t = s.incidents.length - 1, peace = s.peace, mood = E.info(s, 'beam').mood; s.pageRisk = .5;
  const r = E.respondFollow(s, t, 'talk'); assert.ok(r.ok);
  assert.equal(s.owed.length, 0); assert.equal(s.peace, Math.min(100, peace + data.followUps.threat.fx.talk.peace));
  assert.equal(s.pageRisk, .3); assert.ok(E.info(s, 'beam').mood >= mood);
  assert.equal(s.chat.filter(c => c.k === t).map(c => c.from).join(','), 'me,beam');
  assert.ok(E.endDay(s).ok);
});

test('ขอคุยกันก่อนตอนไม่มีความเสี่ยง: pageRisk ไม่ติดลบ', () => {
  const { s } = threatened(), t = s.incidents.length - 1;
  assert.ok(E.respondFollow(s, t, 'talk').ok); assert.equal(s.pageRisk, 0);
});

test('เชิญตามสบาย: ค่าปรับกลายเป็นค้าง (ทวงค่ำถัดไปได้) สงบขึ้น ความเสี่ยงเพจขึ้นตามนิสัย', () => {
  const { s } = threatened(), t = s.incidents.length - 1, amt = s.incidents[t].amount, peace = s.peace;
  assert.ok(E.respondFollow(s, t, 'dare').ok); assert.equal(s.peace, Math.min(100, peace + data.followUps.threat.fx.dare.peace));
  assert.equal(s.owed.length, 1); assert.equal(s.owed[0].tenant, 'beam'); assert.equal(s.owed[0].amount, amt);
  assert.equal(s.pageRisk, data.followUps.threat.post.hothead);
  assert.ok(E.endDay(s).ok);
});

test('pageRisk: ทอยออก = เพจแฉมาแม้หอสงบ รีเซ็ตความเสี่ยง มีแคปชั่นบนการ์ดแขก ตอบแล้วหาย', () => {
  const s = set({ 201: 'beam', 202: 'dr_ton' }); s.peace = 90; s.pageRisk = 1; s.heat = 0;
  assert.ok(E.toEvening(s).ok);
  assert.equal(s.visitor, 'exposer_page'); assert.equal(s.pageRisk, 0); assert.ok(s.heat >= data.followUps.page.heat, 'เพจโพสต์จริง เพ่งเล็งขึ้น'); assert.ok(data.followUps.page.caption.includes(s.visitorNote));
  s.incidents.forEach((x, i) => E.respond(s, i, 'mediate').ok || E.respond(s, i, 'ignore'));
  assert.ok(E.answerVisitor(s, 1).ok); assert.equal(s.visitorNote, undefined);
});

test('ทวงแรงเสี่ยงเพจ ทวงดีๆ/ช่างมันไม่เสี่ยง', () => {
  for (const [c, want] of [['hard', data.followUps.collect.hard.risk], ['soft', 0], ['drop', 0]]) {
    const s = set({ 201: 'beam', 202: 'dr_ton' }); evening(s); const id = ++s.fuSeq;
    s.owed.push({ id, tenant: 'beam', amount: 500, since: 1, nag: 0 });
    s.incidents.push({ kind: 'fu', fu: id, source: 'beam', victim: 'beam', channel: 'fu', severity: 0, combo: null, tpl: null, done: null, amount: 500 });
    assert.ok(E.respondFollow(s, 0, c).ok); assert.equal(s.pageRisk, want, c);
  }
});

test('ปรับซ้ำคนที่ยังค้างอยู่ โอกาสขู่เพิ่ม reFineThreat แต้ม', () => {
  const n = (owing) => { let k = 0; for (let seed = 1; seed <= 400; seed++) { const s = set({ 201: 'dr_ton', 202: 'beam' }, seed); if (owing) s.owed.push({ id: ++s.fuSeq, tenant: 'dr_ton', amount: 300, since: 1, nag: 0 }); if (E.fineOut(s, 'dr_ton') === 'threat') k++; } return k; };
  const a = n(false), b = n(true);
  assert.ok(a < 30, 'สุภาพปกติขู่น้อย ' + a); assert.ok(b > a + 40, 'ค้างอยู่แล้วโดนปรับซ้ำขู่บ่อยขึ้น ' + a + ' -> ' + b);
});

test('pageRisk: ทอยไม่ออก ความเสี่ยงลดลงวันละ decay จนหมด', () => {
  let n = 0;
  for (let seed = 1; seed <= 60 && n < 3; seed++) {
    const s = set({ 201: 'beam', 202: 'dr_ton' }, seed); s.peace = 90; s.pageRisk = .5;
    assert.ok(E.toEvening(s).ok); if (s.visitor === 'exposer_page') continue; n++;
    assert.equal(s.pageRisk, .2);
    s.phase = 'morning'; s.visitor = null; assert.ok(E.toEvening(s).ok);
    if (s.visitor !== 'exposer_page') assert.equal(s.pageRisk, 0);
  }
  assert.ok(n >= 1);
});

test('คูลดาวน์เพจแฉ: ความเสี่ยงค้างไว้ ไม่ลดและไม่ทอย พ้นคูลดาวน์ค่อยทอย', () => {
  const s = set({ 201: 'beam', 202: 'dr_ton' }); s.peace = 90; s.pageRisk = .6; s.vcool.exposer_page = s.day + 3;
  assert.ok(E.toEvening(s).ok); assert.notEqual(s.visitor, 'exposer_page'); assert.equal(s.pageRisk, .6);
  const t = set({ 201: 'beam', 202: 'dr_ton' }); t.peace = 90; t.pageRisk = 1; t.vcool.exposer_page = t.day;
  assert.ok(E.toEvening(t).ok); assert.equal(t.visitor, 'exposer_page');
});

test('ทอย pageRisk ไม่ออกแล้ว ไม่ทอยเพจแฉซ้ำผ่านเงื่อนไขสงบต่ำ / มาทางเงื่อนไขเดิมแล้วความเสี่ยงถูกใช้หมด', () => {
  let missed = 0, viaCond = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const s = set({ 201: 'beam', 202: 'dr_ton' }, seed); s.peace = 10; s.pageRisk = .05;
    assert.ok(E.toEvening(s).ok);
    if (s.visitor === 'exposer_page') { assert.ok(!s.visitorNote && s.pageRisk === 0 || s.visitorNote); if (!s.visitorNote) viaCond++; } else missed++;
  }
  assert.ok(missed > 0 && viaCond === 0, 'ทอยแล้วไม่ออกในคืนเดียวกันต้องไม่ทอยซ้ำ ' + viaCond);
  const c = set({ 201: 'beam', 202: 'dr_ton' }, 3); c.peace = 10; c.pageRisk = 0;
  for (let k = 0; k < 40 && c.visitor !== 'exposer_page'; k++) { c.phase = 'morning'; c.visitor = null; c.vcool = {}; E.toEvening(c); }
  assert.equal(c.visitor, 'exposer_page'); assert.equal(c.pageRisk, 0);
});

test('เซฟแปลก: pageRisk NaN ถูกปฏิเสธ visitorNote ที่ไม่มีแขกถูกล้าง', () => {
  const s = set({ 201: 'beam', 202: 'dr_ton' }); s.visitorNote = 'ค้าง';
  assert.equal(E.load(JSON.stringify({ ...s, pageRisk: null })), null);
  const l = E.load(JSON.stringify(s)); assert.ok(l); assert.equal(l.visitorNote, undefined);
});

test('ไม่มีความเสี่ยง ไม่ทอยเพิ่ม ลำดับสุ่มของเกมเหมือนเดิม', () => {
  const a = set({ 201: 'beam', 202: 'dr_ton' }, 5), b = structuredClone(a);
  b.pageRisk = 0; assert.ok(E.toEvening(a).ok && E.toEvening(b).ok);
  assert.deepEqual(a, b);
});

test('เซฟระหว่างเคสขู่ค้าง โหลดกลับได้ และช่วงสอนไม่มีการขู่', () => {
  const { s } = threatened(); s.pageRisk = .4;
  const l = E.load(JSON.stringify(s)); assert.ok(l, 'โหลดได้'); assert.equal(l.incidents.at(-1).sub, 'threat');
  assert.equal(E.load(JSON.stringify({ ...s, incidents: [...s.incidents, { ...s.incidents.at(-1), sub: 'bogus' }] })), null);
  for (let seed = 1; seed < 60; seed++) {
    const t = E.newTutorial ? E.newTutorial('สอน', seed) : null; if (!t) break;
    for (const r of ['201', '202']) E.room(t, r).tenantId = null;
    E.room(t, '201').tenantId = 'beam'; E.info(t, 'beam').joined = 1; E.room(t, '202').tenantId = 'dr_ton'; E.info(t, 'dr_ton').joined = 1;
    evening(t); const i = fineCase(t); const r = E.respond(t, i, 'fine');
    if (r.ok) assert.ok(!r.delta.threat && !t.incidents.some(x => x.sub === 'threat'));
  }
});
