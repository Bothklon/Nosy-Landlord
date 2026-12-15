// V.1.1: น้องชา (สตรีมเมอร์กลางคืน) เข้าเกม + อีเวนต์ "ข้อกังขา" กับป้าสมศรี 5 ฉาก (ไลฟ์ดึก > สงสัย > มาม่า > ดูบันทึกส่งของ > ตู้ปิดหน้าต่าง)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { E } from '../tools/load.mjs';
import { hasDoll } from '../src/dolls.js';
import { PERSONAL_PROPS_V1 } from '../src/art_v1.js';
import { loadCharacterEnvelopes, validateEnvelope } from '../src/characters.js';
import { exportSaveCode, importSaveCode } from '../src/save.js';

const readJson = rel => JSON.parse(fs.readFileSync(new URL('../' + rel, import.meta.url), 'utf8'));
const R = () => E.REL.somsri_cha;
const mk = (day = 20, seed = 7) => {
  const s = E.newGame('ทดสอบ', seed);
  for (const [r, t] of [['101', 'pa_somsri'], ['203', 'nong_cha']]) { E.room(s, r).tenantId = t; E.info(s, t).joined = 1; E.info(s, t).mood = 50; }
  s.applicants = []; s.day = day; s.cash = 99999; return s;
};
const freeIdx = ep => ep.choices.findIndex(c => (c.fx?.cash || 0) >= 0);

test('น้องชา: ซองตัวละครผ่าน validateEnvelope เป็น active และมีของครบทุกช่อง', async () => {
  const res = await loadCharacterEnvelopes(f => readJson('data/characters/' + f), { includePlanned: true });
  const c = res.list.find(x => x.id === 'nong_cha'); assert.ok(c, 'ไม่มีน้องชาใน active');
  assert.deepEqual(validateEnvelope(c), []); assert.equal(c.status, 'active'); assert.equal(c.minDay, 15);
  assert.equal(res.planned.length, 0);
  assert.ok(E.T.nong_cha && E.CHAR.nong_cha, 'ไม่เข้า E.T');
  assert.equal(E.T.nong_cha.gender, 'f');
  assert.ok(hasDoll('nong_cha')); assert.equal(PERSONAL_PROPS_V1.nong_cha.length, 3);
  assert.ok(E.arc.almanacEntries.nong_cha?.th); assert.ok(E.CHAR.nong_cha.oracle.accurate.th && E.CHAR.nong_cha.oracle.bluff.th);
  assert.ok(E.CHAR.nong_cha.audio.lifeSfx);
});

test('น้องชา: ไม่มีแฟน (คำว่าแฟนในอีเวนต์มีแต่การปฏิเสธ) และบทสัมภาษณ์ไม่เฉลยว่าเป็นสายสืบหรือไม่', () => {
  const ev = JSON.stringify(R());
  for (const m of ev.matchAll(/แฟน/g)) assert.ok(ev.slice(Math.max(0, m.index - 6), m.index) === 'ไม่ใช่', 'แฟนที่ไม่ใช่การปฏิเสธ: ' + ev.slice(m.index - 12, m.index + 8));
  const txt = JSON.stringify(readJson('data/characters/nong_cha.json').interview);
  assert.ok(!/เป็นสายสืบจริง|ใช่สายสืบ|ไม่ใช่สายสืบ/.test(txt));
  assert.ok(!/เป็นสายสืบจริง|ใช่สายสืบ|ไม่ใช่สายสืบ/.test(ev), 'อีเวนต์ห้ามยืนยันเรื่องสายสืบ');
});

test('อีเวนต์น้องชา: ข้อมูล 5 ฉาก ผู้พูดเป็นป้าสมศรี/น้องชา ทุกฉากมีทางเลือกฟรี ป้ายสั้น และไม่มีคำต้องห้าม', () => {
  const rel = R(); assert.ok(rel, 'ไม่มีความสัมพันธ์ somsri_cha');
  assert.equal(rel.a, 'pa_somsri'); assert.equal(rel.b, 'nong_cha'); assert.equal(rel.type, 'doubt'); assert.ok(E.RT.doubt);
  assert.deepEqual(rel.eps.map(e => e.title), ['ไลฟ์ดึกจนห้องข้างบ่น', 'ห้องข้างเริ่มสงสัย', 'คืนซื้อมาม่าตีหนึ่งครึ่ง', 'ดูบันทึกการส่งของ', 'ตู้ปิดหน้าต่าง']);
  const all = JSON.stringify(rel) + JSON.stringify(E.RT.doubt);
  assert.ok(!all.includes('โ' + 'ยม')); assert.ok(!/Rent\s*&\s*Rumors/i.test(all));
  assert.ok(!/ไรเดอร์[^"]*(ชื่อ|ชื่อว่า)/.test(all), 'ไรเดอร์ต้องไม่มีชื่อ');
  for (const [n, ep] of rel.eps.entries()) {
    assert.ok(freeIdx(ep) >= 0, 'ฉาก ' + n + ' ไม่มีทางเลือกฟรี');
    assert.ok(ep.choices.length >= 2);
    for (const [w, t] of ep.lines) { assert.ok(['pa_somsri', 'nong_cha'].includes(w), w); assert.ok(!/ครับ/.test(t), t); }
    for (const c of ep.choices) {
      assert.ok([...c.label].length <= 28 && c.label.split(/\s+/).length <= 8, 'ป้ายยาวไป: ' + c.label);
      assert.ok(!/ครับ|ค่ะ|คะ/.test(c.me), c.me); assert.ok(['pa_somsri', 'nong_cha'].includes(c.by || 'pa_somsri'));
      assert.ok(!c.then || E.RT[c.then]);
    }
  }
  for (const [w, t] of E.RT.doubt.talk) { assert.ok(['a', 'b'].includes(w)); assert.ok(!/ครับ|ค่ะ|คะ/.test(t), t); }
  // ฉากที่มีราคา: ผนังกันเสียง (A) กับม่านกันแสง (E) เท่านั้น
  const paid = rel.eps.flatMap((e, n) => e.choices.filter(c => c.fx?.cash < 0).map(() => n));
  assert.deepEqual(paid, [0, 4]);
});

test('อีเวนต์น้องชา: เล่นจริง ฉากโผล่ตามลำดับ A > E เมื่อทั้งสองคนอยู่หอ และปิดท้ายเป็นเพื่อน', () => {
  const s = mk(); const seen = [];
  for (let d = 20; d < 80 && seen.length < 5; d++) {
    s.day = d; s.phase = 'evening'; s.incidents = []; s.visitor = null; s.bill = null;
    if (!E.storyCase(s)) continue;
    const x = s.incidents[0]; assert.equal(x.sid, 'rel:somsri_cha'); seen.push(x.ep);
    const r = E.respondStory(s, 0, freeIdx(E.storyEp(x))); assert.ok(r.ok, r.error);
  }
  assert.deepEqual(seen, [0, 1, 2, 3, 4]);
  assert.equal(s.rel.somsri_cha.type, 'friend'); assert.equal(s.rel.somsri_cha.ep, 5);
  assert.ok(seen.length === 5 && s.day <= 40, 'อีเวนต์ใช้เวลานานเกินไป วันที่ ' + s.day);
});

test('อีเวนต์น้องชา: ทุกทางเลือกกดได้ (ฟรีไม่ต้องมีเงิน), จ่ายเงินไม่พอกดไม่ได้, ไม่ผูกตัวละครอื่น', () => {
  const rel = R();
  for (const [n, ep] of rel.eps.entries()) for (const [c, ch] of ep.choices.entries()) {
    const s = mk(); s.rel = { somsri_cha: { type: n ? 'doubt' : rel.type, ep: n, at: 15 } };
    s.phase = 'evening'; s.incidents = [{ kind: 'story', sid: 'rel:somsri_cha', ep: n, source: 'pa_somsri', victim: 'nong_cha', channel: 'story', severity: 0, combo: null, tpl: null, done: null }];
    const cost = ch.fx?.cash || 0; s.cash = cost < 0 ? -cost - 1 : 0;
    const r = E.respondStory(s, 0, c);
    if (cost < 0) { assert.equal(r.ok, false, `ฉาก ${n} ตัวเลือก ${c} ต้องกดไม่ได้เมื่อเงินไม่พอ`); s.cash = -cost; assert.ok(E.respondStory(s, 0, c).ok); }
    else assert.ok(r.ok, `ฉาก ${n} ตัวเลือก ${c}: ${r.error}`);
    assert.equal(s.rel.somsri_cha.ep, n + 1);
    for (const id of Object.keys(s.people)) assert.ok(E.info(s, id).mood >= 0 && E.info(s, id).mood <= 100);
  }
});

test('อีเวนต์น้องชา: ถ้าป้าสมศรีไม่อยู่หอ ไม่มีฉากโผล่และเกมไม่พัง (น้องชาอยู่คนเดียว)', () => {
  const s = mk(); E.room(s, '101').tenantId = null;
  for (let d = 20; d < 60; d++) { s.day = d; s.phase = 'evening'; s.incidents = []; s.visitor = null; s.bill = null; assert.equal(E.storyCase(s), false); }
  s.rel = { somsri_cha: { type: 'doubt', ep: 2, at: 10 } }; assert.ok(E.endDay(s).ok);
});

test('อีเวนต์น้องชา: ความสัมพันธ์ข้อกังขามีผลลบเบาๆ ต่ออารมณ์ แล้วหายเมื่อเป็นเพื่อน เซฟ/โหลดและรหัส RR2 ผ่าน', () => {
  assert.deepEqual(E.RT.doubt.mood, [-1, -1]); assert.equal(E.RT.doubt.peace, 0);
  const s = mk(); s.phase = 'evening'; s.rel = { somsri_cha: { type: 'doubt', ep: 3, at: 21 } }; s.arcs = {}; s.incidents = [];
  const back = E.load(JSON.stringify(s)); assert.ok(back); assert.deepEqual(back.rel, s.rel);
  const code = exportSaveCode(s, { almanac: ['nong_cha'], postcards: [] });
  const imp = importSaveCode(code, E); assert.equal(imp.ok, true, imp.error); assert.deepEqual(imp.state.rel, s.rel);
  assert.equal(imp.state.rooms.find(r => r.id === '203').tenantId, 'nong_cha');
});

test('น้องชา: ไฟล์ที่เพิ่มไม่มี feTurbulence / อนิเมชันวน / ชื่อเก่า', () => {
  for (const f of ['src/art_v1.js', 'data/characters/nong_cha.json', 'data/tenantStories.json']) {
    const t = fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
    assert.ok(!t.includes('feTurbulence'), f); assert.ok(!/<animate|@keyframes|animation\s*:/.test(t), f);
    assert.ok(!/Rent\s*&\s*Rumors/i.test(t.replace(/"strictRule":.*/g, '')), f);
  }
});
