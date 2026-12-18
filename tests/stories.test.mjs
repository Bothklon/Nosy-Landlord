import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { E } from '../tools/load.mjs';

const ui = fs.readFileSync(new URL('../src/ui.js', import.meta.url), 'utf8');
const MALE = ['dr_ton', 'ek', 'beam', 'dj_kong', 'boss_k', 'ja_khem', 'oat', 'aj_kong', 'lung_somchai', 'chef_toon', 'jon', 'moo', 'tonkla', 'chang_tum', 'sia_peng', 'lung_sak', 'engineer', 'kru_pleng'];
const FEMALE = ['pa_toi', 'mind', 'pam', 'noey', 'nuch', 'ghost_404', 'prae', 'pang', 'tim', 'noo_na', 'madam_chaba', 'nong_fah', 'ae_pae', 'pi_ploy', 'je_noi'];
// วางลูกบ้านลงห้องตรงๆ (101 กับ 203 ไม่ติดกัน)
const mk = (m, day = 5, seed = 7) => { const s = E.newGame('ทดสอบ', seed); for (const [r, t] of Object.entries(m)) { E.room(s, r).tenantId = t; E.info(s, t).joined = 1; E.info(s, t).mood = 50; } s.applicants = []; s.day = day; return s; };
const tale = (sid, ep, a, b = a) => ({ kind: 'story', sid, ep, source: a, victim: b, channel: 'story', severity: 0, combo: null, tpl: null, done: null });
const eve = (s, xs) => { s.phase = 'evening'; s.incidents = xs; s.visitor = null; s.bill = null; return s; };
const sayOk = (who, text) => !(MALE.includes(who) && /ค่ะ|คะ(?!แนน)|ดิฉัน/.test(text) || FEMALE.includes(who) && /ครับ/.test(text));

test('ข้อมูลเรื่องต่อเนื่อง: ลูกบ้านใน tenantStories ครบ 33 คน คนละ 3 ตอนขึ้นไป ทุกตอนมีทางเลือกที่ไม่เสียเงิน', () => {
  assert.equal(MALE.length + FEMALE.length, 33);
  assert.equal(Object.keys(E.ARC).length, 33);
  for (const id of Object.keys(E.ARC)) {
    assert.ok(E.T[id], id + ' ไม่อยู่ใน E.T');
    const eps = E.ARC[id]; assert.ok(eps && eps.length >= 3, id + ' มีไม่ถึง 3 ตอน');
    for (const [n, ep] of eps.entries()) {
      assert.ok(ep.title && ep.lines.length && ep.choices.length >= 2, id + ' ตอน ' + n);
      assert.ok(ep.choices.some(c => (c.fx?.cash || 0) >= 0), id + ' ตอน ' + n + ' ไม่มีทางเลือกฟรี');
      for (const [w, t] of ep.lines) { assert.ok(E.T[w], id + ' ผู้พูดไม่มีจริง ' + w); assert.ok(sayOk(w, t), w + ': ' + t); }
      for (const c of ep.choices) { assert.ok(c.label && c.me && c.reply); assert.ok(sayOk(id, c.reply), id + ': ' + c.reply); assert.ok(!/ครับ|ค่ะ/.test(c.me), 'เจ้าของหอพูดกลาง: ' + c.me); }
    }
  }
});

test('ข้อมูลความสัมพันธ์: คู่มีจริง ประเภทถูก ผู้ตอบเป็นหนึ่งในคู่ และเปลี่ยนประเภทได้เฉพาะประเภทที่มี', () => {
  assert.ok(Object.keys(E.REL).length >= 10);
  const ty = new Set();
  for (const R of Object.values(E.REL)) {
    assert.ok(E.T[R.a] && E.T[R.b] && R.a !== R.b, R.id); assert.ok(E.RT[R.type], R.id); assert.ok(R.eps.length >= 1, R.id); ty.add(R.type);
    for (const ep of R.eps) {
      assert.ok(ep.choices.some(c => (c.fx?.cash || 0) >= 0), R.id + ' ไม่มีทางเลือกฟรี');
      for (const [w, t] of ep.lines) { assert.ok([R.a, R.b].includes(w), R.id + ' ผู้พูดนอกคู่ ' + w); assert.ok(sayOk(w, t), w + ': ' + t); }
      for (const c of ep.choices) {
        const by = c.by || R.a; assert.ok([R.a, R.b].includes(by), R.id); assert.ok(sayOk(by, c.reply), by + ': ' + c.reply);
        assert.ok(!c.then || E.RT[c.then], R.id + ' then ' + c.then); assert.ok(!/ครับ|ค่ะ/.test(c.me));
      }
    }
  }
  for (const k of ['friend', 'rival', 'crush']) assert.ok(ty.has(k), 'ยังไม่มีคู่แบบ ' + k);
  // บทคุยรายคืนใช้ได้กับทุกคู่ จึงห้ามมีคำลงท้ายตามเพศ
  for (const [k, t] of Object.entries(E.RT)) for (const [w, text] of t.talk || []) { assert.ok(['a', 'b'].includes(w), k); assert.ok(!/ครับ|ค่ะ|คะ/.test(text), k + ': ' + text); }
});

test('เคสเรื่องต่อเนื่องโผล่ตั้งแต่วันที่ 2 ไม่โผล่ในบทสอน และสุ่มซ้ำได้ผลเดิม', () => {
  const a = mk({ 101: 'pa_toi', 203: 'noey' }), b = structuredClone(a);
  assert.ok(E.toEvening(a).ok); assert.ok(E.toEvening(b).ok);
  const x = a.incidents.find(v => v.kind === 'story'); assert.ok(x, 'ไม่มีเคสเรื่องต่อเนื่อง');
  assert.deepEqual(b.incidents.find(v => v.kind === 'story'), x);
  assert.ok(E.storyEp(x)); assert.equal(a.taleDay, 5);
  assert.ok(a.chat.some(c => c.day === a.day && c.from === x.source), 'ตอนนี้ไม่มีบทพูด');
  const d1 = mk({ 101: 'pa_toi', 203: 'noey' }, 1); E.toEvening(d1); assert.ok(!d1.incidents.some(v => v.kind === 'story'));
  const t = E.newTutorial('สอน'); t.taleDay = -99; E.toEvening(t); assert.ok(!t.incidents.some(v => v.kind === 'story'));
});

test('ตอบเรื่องต่อเนื่อง: ตอนเดินหน้า ตอบซ้ำไม่ได้ ปุ่มเคสปกติใช้กับเคสนี้ไม่ได้ และยังไม่ตอบห้ามนอน', () => {
  const s = eve(mk({ 101: 'pa_toi' }), [tale('arc:pa_toi', 0, 'pa_toi')]); s.cash = 9999;
  assert.ok(!E.endDay(s).ok, 'ยังไม่ตอบแต่นอนได้');
  assert.ok(!E.respond(s, 0, 'ignore').ok); assert.ok(!E.respondFollow(s, 0, 'soft').ok);
  const free = E.ARC.pa_toi[0].choices.findIndex(c => (c.fx?.cash || 0) >= 0);
  const r = E.respondStory(s, 0, free); assert.ok(r.ok, r.error);
  assert.equal(s.arcs.pa_toi.ep, 1); assert.equal(s.arcs.pa_toi.at, 5); assert.equal(s.incidents[0].done, 'story'); assert.equal(s.incidents[0].pick, free);
  assert.ok(!E.respondStory(s, 0, free).ok, 'ตอบซ้ำได้');
  assert.ok(E.endDay(s).ok);
});

test('ทางเลือกที่ต้องจ่ายเงิน กดไม่ได้ถ้าเงินไม่พอ', () => {
  let hit = null;
  for (const [id, eps] of Object.entries(E.ARC)) if (id !== 'ghost_404') for (const [n, ep] of eps.entries()) { const c = ep.choices.findIndex(c => (c.fx?.cash || 0) < 0); if (c >= 0 && !hit) hit = { id, n, c }; }
  assert.ok(hit, 'ไม่มีตอนที่ต้องจ่ายเงินเลย');
  const s = eve(mk({ 101: hit.id }), []);
  s.incidents = [tale('arc:' + hit.id, hit.n, hit.id)]; s.cash = 0;
  assert.ok(!E.respondStory(s, 0, hit.c).ok); assert.equal(s.cash, 0); assert.equal(s.incidents[0].done, null);
});

test('จบตอนสุดท้ายแล้วเป็นลูกบ้านขาประจำ และไม่ย้ายออกเพราะหอวุ่น', () => {
  const n = E.ARC.pa_toi.length, s = eve(mk({ 101: 'pa_toi' }), [tale('arc:pa_toi', n - 1, 'pa_toi')]); s.cash = 9999;
  const c = E.ARC.pa_toi[n - 1].choices.findIndex(c => (c.fx?.cash || 0) >= 0), r = E.respondStory(s, 0, c);
  assert.ok(r.ok && r.last && r.loyal); assert.ok(E.info(s, 'pa_toi').loyal);
  // ป้าต้อยกลุ่ม A ปกติมีโอกาสออกเมื่อสงบต่ำกว่า 25: ขาประจำต้องไม่ออกเลย
  let gone = 0, base = 0;
  for (let seed = 1; seed <= 40; seed++) {
    for (const loyal of [true, false]) {
      const g = eve(mk({ 101: 'pa_toi' }, 6, seed), []); g.peace = 10; g.taleDay = 1e9; E.info(g, 'pa_toi').mood = 80; E.info(g, 'pa_toi').loyal = loyal;
      E.endDay(g); if (!E.roomOf(g, 'pa_toi')) loyal ? gone++ : base++;
    }
  }
  assert.equal(gone, 0); assert.ok(base > 0, 'เทสนี้ไม่ได้วัดอะไร (คนธรรมดาก็ไม่ออก)');
});

test('ความสัมพันธ์มีผลทุกคืนแม้ไม่ได้อยู่ห้องติดกัน และยังไม่เริ่มก็ไม่มีผล', () => {
  const run = st => { const s = eve(mk({ 101: 'pa_toi', 203: 'noey' }, 6, 11), []); s.taleDay = 1e9; s.peace = 50; if (st) s.rel = { toi_noey: st }; E.endDay(s); return s; };
  const none = run(null), idle = run({ type: 'friend', ep: 0, at: null }), cp = run({ type: 'couple', ep: 1, at: 2 });
  const m = (s, id) => E.info(s, id).mood, T = E.RT.couple;
  assert.equal(m(idle, 'pa_toi'), m(none, 'pa_toi')); assert.equal(idle.peace, none.peace);
  assert.equal(m(cp, 'pa_toi') - m(none, 'pa_toi'), T.mood[0]); assert.equal(m(cp, 'noey') - m(none, 'noey'), T.mood[1]); assert.equal(cp.peace - none.peace, T.peace);
});

test('ตอนสุดท้ายของคู่เปลี่ยนประเภทความสัมพันธ์ได้', () => {
  const R = Object.values(E.REL).find(r => r.a !== 'ghost_404' && r.b !== 'ghost_404' && r.eps[2].choices.some(c => c.then && c.then !== r.type)); assert.ok(R);
  const c = R.eps[2].choices.findIndex(c => c.then && c.then !== R.type);
  const rooms = { 101: R.a, 203: R.b };
  const s = eve(mk(rooms), [tale('rel:' + R.id, 2, R.a, R.b)]); s.cash = 99999; s.rel = { [R.id]: { type: R.type, ep: 2, at: 3 } };
  const r = E.respondStory(s, 0, c); assert.ok(r.ok, r.error); assert.ok(r.last); assert.equal(s.rel[R.id].type, R.eps[2].choices[c].then); assert.equal(r.type, s.rel[R.id].type);
  assert.ok(!E.info(s, R.a).loyal, 'เรื่องของคู่ไม่ทำให้เป็นขาประจำ');
});

test('ลูกบ้านย้ายออก: คู่ของเขาอารมณ์เปลี่ยนตามความสัมพันธ์ และมีข่าวตอนเช้า', () => {
  const s = eve(mk({ 101: 'pa_toi', 203: 'noey' }, 6, 13), []); s.taleDay = 1e9; s.rel = { toi_noey: { type: 'friend', ep: 1, at: 2 } };
  E.info(s, 'pa_toi').mood = 0; E.info(s, 'noey').mood = 50; s.peace = 60;
  // ดันให้ป้าต้อยอารมณ์หมดคืนนี้แน่ๆ (ชั่วคราวในเทสนี้) เพื่อดูผลตอนย้ายออก
  const keep = E.RT.friend.mood; E.RT.friend.mood = [-20, 0];
  try { E.endDay(s); } finally { E.RT.friend.mood = keep; }
  assert.ok(!E.roomOf(s, 'pa_toi'), 'ป้าต้อยไม่ได้ย้ายออก');
  assert.ok(s.news.some(n => n.includes('น้องเนย ใจหายที่ป้าต้อยย้ายออก')), s.news.join(' | '));
});

test('เซฟ/โหลด: เคสเรื่องต่อเนื่องค้างอยู่โหลดได้ และเรื่องที่ไม่มีจริงโหลดไม่ได้', () => {
  const s = eve(mk({ 101: 'pa_toi', 203: 'noey' }), [tale('arc:pa_toi', 0, 'pa_toi')]); s.rel = { toi_noey: { type: 'friend', ep: 1, at: 2 } }; s.arcs = { noey: { ep: 2, at: 4 } };
  const back = E.load(JSON.stringify(s)); assert.ok(back); assert.deepEqual(back.rel, s.rel); assert.deepEqual(back.arcs, s.arcs);
  const bad1 = structuredClone(s); bad1.incidents[0].sid = 'arc:nobody'; assert.equal(E.load(JSON.stringify(bad1)), null);
  const bad2 = structuredClone(s); bad2.rel = { nope: { type: 'friend', ep: 1 } }; assert.equal(E.load(JSON.stringify(bad2)), null);
  const bad3 = structuredClone(s); bad3.incidents[0].done = 'story'; assert.equal(E.load(JSON.stringify(bad3)), null, 'ตอบแล้วต้องมี pick');
  const old = structuredClone(s); delete old.arcs; delete old.rel; delete old.taleDay; old.incidents = []; assert.ok(E.load(JSON.stringify(old)), 'เซฟเก่าก่อนมีระบบนี้ต้องยังเปิดได้');
});

test('หน้าจอ: โหลดข้อมูลเรื่องต่อเนื่องแบบไม่บังคับ มีการ์ดเคส และปุ่มตอบ', () => {
  assert.ok(ui.includes("get('tenantStories').catch(() => null)"));
  assert.ok(ui.includes("x && x.kind === 'story' ? storyCard(i, x)"));
  assert.ok(ui.includes('E.respondStory(s, +i, +c)'));
  assert.ok(ui.indexOf("x.kind === 'story'") < ui.indexOf(': x ? `<article class="case paper"><h3>${caseTitle(x)}'), 'การ์ดเรื่องต่อเนื่องต้องมาก่อนการ์ดเคสทั่วไป');
});
