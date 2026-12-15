// V.1.1 ส่วนที่ 2: คู่รักทะเลาะเสียงดัง (ขี้หึง → กระซิบ → ตะโกน → ของแตก + เสียงยามดึกตอนอยู่ห้องเดียวกัน)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { E } from '../tools/load.mjs';
import { exportSaveCode, exportSaveCodeV1, importSaveCode, sanityCheck } from '../src/save.js';

const PAIRS = [['kong_prae', 'dj_kong', 'prae'], ['ton_pang', 'dr_ton', 'pang'], ['oat_nuch', 'oat', 'nuch']];
const seg = new Intl.Segmenter('th', { granularity: 'word' });
const words = t => [...seg.segment(t)].filter(x => x.isWordLike).length;

// วางคู่ที่ 101 กับ 203 (ไม่ติดกัน) และคนห้องข้างของ 101 ถ้าขอ
function mk({ pair = PAIRS[0], neighbor = 'tonkla', cash = 50000, day = 20, seed = 11 } = {}) {
  const [rid, a, b] = pair, s = E.newGame('ทดสอบ', seed);
  const put = (r, t) => { E.room(s, r).tenantId = t; E.info(s, t).joined = 1; E.info(s, t).mood = 60; };
  put('101', a); put('203', b);
  let nroom = null;
  if (neighbor) { nroom = Object.values(E.neighborsOf(s)['101'] || {})[0]; put(nroom, neighbor); }
  s.day = day; s.phase = 'evening'; s.cash = cash; s.peace = 60; s.tutorial = false; s.applicants = []; s.visitor = null; s.bill = null; s.taleDay = -99;
  s.rel[rid] = { type: 'couple', ep: 3, at: day - 1 };
  return { s, rid, a, b, nroom, neighbor };
}
// เล่นหนึ่งคืน: เปิดเรื่อง (ถ้ามี) แล้วตอบด้วยตัวเลือกที่เลือก
const preOf = s => 'rel:' + (PAIRS.find(p => s.rel[p[0]])?.[0]) + '_';
// เล่นหนึ่งคืน: เรื่องของคนอื่นตอบแบบฟรีแล้วข้าม (คืนนั้นนับว่าไม่มีเรื่องทะเลาะ) เรื่องทะเลาะตอบตามที่เลือก
function play(s, pick = 0, { day } = {}) {
  s.incidents = []; s.phase = 'evening'; s.visitor = null; s.bill = null; if (day) s.day = day;
  const fired = E.storyCase(s); if (!fired) return null;
  const i = s.incidents.length - 1, x = s.incidents[i];
  if (!x.sid.startsWith(preOf(s))) { const fr = E.storyEp(x).choices.findIndex(c => !c.fx?.cash && !c.fx?.wall); E.respondStory(s, i, Math.max(0, fr)); return null; }
  const ch = typeof pick === 'function' ? pick(E.storyEp(x), x) : pick;
  const r = E.respondStory(s, i, ch); assert.ok(r.ok, r.error);
  return { x, r };
}
// เปิดเรื่องของคู่ไว้ยังไม่ตอบ (เรื่องของคนอื่นตอบฟรีแล้วข้าม)
function openOurs(s, from, to) {
  for (let d = from; d < to; d++) {
    s.incidents = []; s.phase = 'evening'; s.visitor = null; s.bill = null; s.day = d;
    if (!E.storyCase(s)) continue;
    const i = s.incidents.length - 1, x = s.incidents[i];
    if (x.sid.startsWith(preOf(s))) return { x, i };
    E.respondStory(s, i, Math.max(0, E.storyEp(x).choices.findIndex(c => !c.fx?.cash && !c.fx?.wall)));
  }
  return null;
}
function runFights(c, pick = 0) {
  const log = [];
  for (let d = c.s.day; d < c.s.day + 40 && log.length < 4; d++) { const p = play(c.s, pick, { day: d }); if (p) { p.x.delta = p.r.delta; log.push(p.x); } }
  return log;
}

test('ข้อมูล: 3 คู่ มีเรื่องทะเลาะ 4 ตอน + เสียงยามดึก 1 ตอน ทุกตอนมีทางออกฟรี ป้ายสั้น ไม่มีคำต้องห้าม', () => {
  const raw = readFileSync(new URL('../data/tenantStories.json', import.meta.url), 'utf8');
  assert.ok(!/โยม|Rent & Rumors|feTurbulence|animation/.test(raw));
  for (const [rid, a, b] of PAIRS) {
    const F = E.REL[rid + '_fight'], N = E.REL[rid + '_night'];
    assert.ok(F && N, rid);
    assert.deepEqual([F.a, F.b, N.a, N.b], [a, b, a, b]);
    assert.equal(F.eps.length, 4); assert.equal(N.eps.length, 1);
    assert.deepEqual(F.when, { rel: rid, type: 'couple' }); assert.equal(N.when.cohab, true); assert.equal(N.when.rel, rid + '_fight');
    assert.ok(E.REL[F.when.rel] && E.REL[N.when.rel]);
    for (const R of [F, N]) {
      assert.ok(E.RT[R.type], R.type);
      R.eps.forEach((ep, k) => {
        assert.ok(ep.choices.length >= 1);
        assert.ok(ep.choices.some(c => !(c.fx?.cash || 0) && !c.fx?.wall), R.id + ' ตอน ' + k + ' ไม่มีทางออกฟรี');
        for (const c of ep.choices) {
          assert.ok(words(c.label) <= 8, c.label); assert.ok(!c.then || E.RT[c.then], c.then);
          assert.ok(!c.fx?.wall || [F.eps.length - 1, 0].includes(k), 'ซื้อผนังได้เฉพาะขั้นของแตก/เสียงยามดึก');
          assert.ok([R.a, R.b].includes(c.by || R.a));
          assert.ok(!/ครับ|ค่ะ/.test(c.me));
        }
        for (const [w] of ep.lines) assert.ok([R.a, R.b].includes(w));
        for (const n of ep.sfx || []) assert.equal(typeof n, 'string');
        assert.ok(!(ep.noise > 0) || ep.hear, 'มีเสียงดังต้องมีบรรทัดห้องข้าง');
      });
    }
    // ขั้นเสียงไล่ระดับ: กระซิบ 0 → ตะโกน → ของแตก
    assert.deepEqual(F.eps.map(e => e.noise || 0), [0, 0, 2, 4]);
    assert.ok(F.eps[3].choices.every(c => c.then === 'makeup'));
  }
});

test('เรื่องทะเลาะเริ่มได้เฉพาะคู่ที่เป็นแฟนกันแล้วเท่านั้น และรอหลังเป็นแฟนอย่างน้อย 4 วัน', () => {
  const due = s => E.storyDue(s).filter(q => q.sid.startsWith(preOf(s)));
  for (const type of ['crush', 'friend']) {
    const c = mk(); c.s.rel[c.rid] = { type, ep: 2, at: 18 };
    for (let d = 20; d < 60; d++) { c.s.day = d; assert.equal(due(c.s).length, 0, type); }
  }
  const k = mk(); k.s.rel[k.rid].at = 20; const first = [];
  for (let d = 20; d < 40; d++) { k.s.day = d; if (due(k.s).length) { first.push(d); break; } }
  assert.equal(first[0], 24, 'เป็นแฟนวันที่ 20 → ทะเลาะได้วันที่ 24');
  assert.equal(due(k.s)[0].sid, 'rel:' + k.rid + '_fight');
});

test('เล่นครบ 4 ขั้นตามลำดับ ขี้หึง → กระซิบ → ตะโกน → ของแตก แล้วคืนดีกัน (ทุกคู่ ทางออกฟรีล้วน ไม่มีเงิน)', () => {
  for (const pair of PAIRS) {
    const c = mk({ pair, cash: 0 });
    // ตัวเลือกฟรีตัวแรกเสมอ (ไม่ใช่ซื้อผนัง)
    const log = runFights(c, ep => ep.choices.findIndex(x => !x.fx?.wall && !(x.fx?.cash)));
    assert.deepEqual(log.map(x => x.ep), [0, 1, 2, 3], pair[0]);
    assert.ok(log.every(x => x.sid === 'rel:' + pair[0] + '_fight'));
    assert.equal(E.relOf(c.s, pair[0] + '_fight').type, 'makeup');
    assert.ok(log.every(x => x.delta.cash === 0), 'เรื่องทะเลาะไม่หักเงินเมื่อเลือกทางฟรี');
  }
});

test('ห้องข้างได้ยิน: บรรทัดในกลุ่มจากคนห้องข้าง และอารมณ์ลดตามขั้น ผนังกันเสียงลดตามจริง', () => {
  const run = ups => {
    const c = mk(); if (ups) E.room(c.s, c.nroom).upgrades.push(...ups);
    const mood = () => E.info(c.s, c.neighbor).mood, m0 = mood(), steps = [];
    for (let d = 20; d < 60 && steps.length < 4; d++) {
      const before = mood(), p = play(c.s, 0, { day: d }); if (!p) continue;
      steps.push(before - mood());
      if (p.x.ep >= 1) assert.ok(c.s.chat.some(m => m.from === c.neighbor && m.day === c.s.day), 'ห้องข้างต้องพูดในกลุ่ม ตอน ' + p.x.ep);
      assert.equal(p.x.hear, p.x.ep >= 1 ? c.neighbor : undefined);
    }
    return steps;
  };
  assert.deepEqual(run(null), [0, 0, 2, 4]);
  assert.deepEqual(run(['sound1']), [0, 0, 1, 2]);
  assert.deepEqual(run(['sound1', 'sound2']), [0, 0, 0, 0]);
});

test('ไม่มีคนห้องข้าง: ทะเลาะได้ตามปกติ แต่ไม่มีเสียงห้องข้างและซื้อผนังไม่ได้ (ตัวเลือกซ่อน) เสียงยามดึกไม่เปิด', () => {
  const c = mk({ neighbor: null });
  const log = runFights(c, ep => ep.choices.findIndex(x => !x.fx?.wall));
  assert.equal(log.length, 4); assert.ok(log.every(x => !x.hear));
  const x3 = log[3]; const wallIdx = E.storyEp(x3).choices.findIndex(x => x.fx?.wall);
  assert.equal(E.storyAvail(c.s, x3, wallIdx), false);
  assert.equal(c.s.chat.filter(m => /ผนังบาง|ตำรวจมา|กระซิบ/.test(m.text)).length, 0);
  // เป็นห้องเดียวกันแล้วก็ยังไม่เปิดตอนเสียงยามดึก เพราะไม่มีใครได้ยิน
  c.s.phase = 'morning'; assert.ok(E.cohabMove(c.s, c.rid).ok);
  for (let d = 40; d < 70; d++) assert.equal(play(c.s, 0, { day: d }), null);
});

test('ซื้อผนังกันเสียงให้ห้องข้าง: ราคาจริงของ sound1 ติดตั้งถาวร เงินไม่พอกดไม่ได้ ติดตั้งแล้วตัวเลือกหาย', () => {
  const c = mk(); let last = null;
  for (let d = 20; d < 60 && (!last || last.x.ep < 3); d++) {
    const s = c.s; s.incidents = []; s.phase = 'evening'; s.day = d;
    if (!E.storyCase(s)) continue;
    const i = s.incidents.length - 1, x = s.incidents[i];
    if (!x.sid.startsWith(preOf(s)) || x.ep < 3) { assert.ok(E.respondStory(s, i, 0).ok); continue; }
    const wi = E.storyEp(x).choices.findIndex(q => q.fx?.wall), d0 = E.storyFx(s, x, wi);
    assert.equal(d0.cash, -E.U.sound1.cost + 0); assert.equal(d0.wall, 1); assert.equal(d0.peace, 1);
    assert.equal(E.storyAvail(s, x, wi), true);
    s.cash = E.U.sound1.cost - 1; const poor = E.respondStory(s, i, wi); assert.equal(poor.ok, false);
    assert.ok(!E.room(s, c.nroom).upgrades.includes('sound1'));
    s.cash = 10000; const ok = E.respondStory(s, i, wi); assert.ok(ok.ok, ok.error);
    assert.ok(E.room(s, c.nroom).upgrades.includes('sound1')); assert.equal(s.cash, 10000 - E.U.sound1.cost);
    assert.equal(E.storyAvail(s, x, wi), false);
    last = { x };
  }
  assert.ok(last, 'ต้องถึงขั้นของแตก');
  // ห้องที่มีผนังกันเสียงอยู่แล้ว ไม่ต้องซื้อซ้ำ
  const c2 = mk(); E.room(c2.s, c2.nroom).upgrades.push('sound1');
  const log = runFights(c2, ep => ep.choices.findIndex(x => !x.fx?.wall));
  const wi2 = E.storyEp(log[3]).choices.findIndex(q => q.fx?.wall); assert.equal(E.storyAvail(c2.s, log[3], wi2), false);
});

test('เสียงยามดึกเปิดเฉพาะคู่ที่ย้ายมาอยู่ห้องเดียวกันและจบเรื่องทะเลาะแล้ว ต้องมีห้องข้าง เล่นได้ฟรี', () => {
  const c = mk({ cash: 0 });
  runFights(c, ep => ep.choices.findIndex(x => !x.fx?.wall && !x.fx?.cash));
  for (let d = 40; d < 70; d++) assert.equal(play(c.s, 0, { day: d }), null, 'ยังแยกห้องอยู่ ไม่มีเสียงยามดึก');
  c.s.cash = 0; c.s.phase = 'morning'; assert.ok(E.cohabMove(c.s, c.rid).ok, 'ย้ายมาอยู่ด้วยกัน');
  let got = null;
  for (let d = 70; d < 100 && !got; d++) got = play(c.s, 0, { day: d });
  assert.ok(got, 'ต้องเกิดตอนเสียงยามดึก'); assert.equal(got.x.sid, 'rel:' + c.rid + '_night'); assert.equal(got.x.hear, c.neighbor);
  assert.ok(c.s.chat.some(m => m.from === c.neighbor && /ผนังสั่น/.test(m.text)));
  assert.equal(c.s.cash, 0);
  for (let d = 100; d < 130; d++) assert.equal(play(c.s, 0, { day: d }), null, 'เล่นครั้งเดียวต่อคู่');
});

test('ผลเงิน/ความสงบ/อารมณ์ของตัวเลือกบนปุ่มตรงกับที่เกิดจริง', () => {
  const c = mk(); let n = 0;
  for (let d = 20; d < 80 && n < 4; d++) {
    const o = openOurs(c.s, d, d + 1); if (!o) continue;
    const { s } = c, ep = E.storyEp(o.x);
    let ch = ep.choices.length - 1; if (ep.choices[ch].fx?.wall) ch--; // ซื้อผนังทดสอบแยกแล้ว
    const fx = E.storyFx(s, o.x, ch), cash0 = s.cash, peace0 = s.peace;
    assert.ok(E.respondStory(s, o.i, ch).ok);
    assert.equal(s.cash - cash0, fx.cash); assert.equal(s.peace, Math.max(0, Math.min(100, peace0 + fx.peace))); n++;
  }
  assert.equal(n, 4);
});

test('เซฟ/โหลด RR2: ค่าที่เก็บ (ห้องข้างที่ได้ยิน, ความคืบหน้าเรื่องทะเลาะ) กลับมาครบ และเซฟเก่าที่ไม่มีเรื่องทะเลาะโหลดได้', () => {
  const c = mk(); const s = c.s;
  for (let d = 20; d < 40 && !(E.relOf(s, c.rid + '_fight')?.ep >= 2); d++) play(s, 0, { day: d });
  s.taleDay = -99; const o = openOurs(s, 40, 90); assert.ok(o, 'ต้องมีเรื่องเปิดค้าง'); const x = o.x; assert.ok(x.ep >= 2); assert.equal(x.hear, c.neighbor);
  const code = exportSaveCode(s); assert.ok(code.startsWith('RR2.'));
  const back = importSaveCode(code, E); assert.ok(back.ok, back.error || back.reason);
  assert.equal(back.state.incidents.at(-1).hear, c.neighbor);
  assert.equal(back.state.rel[c.rid + '_fight'].ep, s.rel[c.rid + '_fight'].ep);
  assert.ok(sanityCheck(back.state)); assert.ok(E.load(JSON.stringify(back.state)));
  const v1 = importSaveCode(exportSaveCodeV1(s), E); assert.ok(v1.ok, v1.error || v1.reason); assert.equal(v1.state.incidents.at(-1).hear, c.neighbor);
  // เซฟเก่า: ไม่มี rel เรื่องทะเลาะ ไม่มี hear
  const old = mk(); delete old.s.rel[old.rid + '_fight'];
  assert.ok(E.load(JSON.stringify(old.s)));
});
