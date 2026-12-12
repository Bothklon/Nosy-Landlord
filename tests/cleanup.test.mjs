import test from 'node:test';
import assert from 'node:assert/strict';
import { E } from '../tools/load.mjs';
const fill = s => { for (const id of [...s.applicants]) { const r = s.rooms.find(x => !x.tenantId && !x.broken && E.isOpen(s, x.id) && (id === 'ghost_404') === (x.id === '404')); if (r) E.accept(s, id, r.id); } };
const evening = s => { s.phase = 'evening'; s.incidents = []; s.visitor = null; };

test('สงบเหลือ 0: คนที่อารมณ์แย่สุดย้ายออก และห้องจดเหตุไว้', () => {
  const s = E.newGame('ทดสอบ', 5); fill(s);
  const ids = E.active(s).map(r => r.tenantId); assert.ok(ids.length >= 2);
  E.info(s, ids[0]).mood = 50; E.info(s, ids[1]).mood = 30;
  evening(s); s.peace = 0;
  assert.ok(E.endDay(s).ok);
  if (s.phase === 'morning') {
    const r = s.rooms.find(x => x.left?.id === ids[1]);
    assert.ok(r && !r.tenantId, 'คนอารมณ์ต่ำสุดย้ายออก');
    assert.ok(['zero', 'mad', 'calm'].includes(r.left.why));
    assert.ok(E.load(JSON.stringify(s)), 'เซฟที่มีเหตุห้องว่างโหลดได้');
  }
});

test('ค่าปรับก้อนเล็กไม่นับเป็นปรับถี่ และไม่ดันเพ่งเล็งเพิ่ม', () => {
  const s = E.newGame('ทดสอบ', 7); fill(s); evening(s);
  const [a, b] = E.active(s).map(r => r.tenantId);
  s.weekFines = 4;
  const x = { source: a, victim: b, channel: 'noise', severity: 1, combo: null, tpl: null, done: null };
  const d = E.effects(s, x, 'fine');
  assert.equal(d.heat, E.B.actions.fine.heat, 'ค่าปรับ 200 ใช้เพ่งเล็งพื้นฐาน');
  s.incidents = [x]; const w = s.weekFines; assert.ok(E.respond(s, 0, 'fine').ok);
  assert.equal(s.weekFines, w, 'ไม่นับเพิ่ม');
  const big = { ...x, severity: 3, done: null }; s.incidents = [big];
  assert.ok(E.effects(s, big, 'fine').heat >= 2 + Math.floor(w / 2), 'ก้อนใหญ่ยังโดนเพิ่มตามจำนวนครั้ง');
  assert.ok(E.respond(s, 0, 'fine').ok); assert.equal(s.weekFines, w + 1);
});

test('บทสอนไม่สุ่มกลุ่มบอสเค', () => {
  for (let seed = 1; seed < 200; seed++) {
    const s = E.newTutorial('ทดสอบ', seed);
    for (let d = 0; d < E.TUT_DAYS && s.phase === 'morning'; d++) {
      assert.ok(!s.applicants.includes('boss_k'), 'seed ' + seed);
      fill(s); E.toEvening(s);
      for (let k = 0; k < 9; k++) { const i = s.incidents.findIndex(x => !x.done); if (i >= 0) E.respond(s, i, 'mediate'); else if (s.visitor) E.answerVisitor(s, 0); else break; }
      E.endDay(s);
    }
  }
});

test('บทของลูกบ้านใช้เฉพาะช่องที่ตรงกับเรื่อง: กลิ่นจากดีเจก้องไม่ใช่บทปาร์ตี้', () => {
  let hit = 0;
  for (let seed = 1; seed < 300; seed++) {
    const s = E.newGame('ทดสอบ', seed); s.applicants = [];
    E.room(s, '101').tenantId = 'dj_kong'; E.room(s, '102').tenantId = 'nuch';
    E.toEvening(s);
    for (const x of s.incidents) if (x.source === 'dj_kong' && !x.combo) { if (x.channel !== 'noise') assert.notEqual(x.tpl, 'chat_06_dj_friday_party'); hit++; }
  }
  assert.ok(hit > 0);
});

test('คำตอบเจ้าของหอไม่ซ้ำกับสองข้อความล่าสุด', () => {
  const s = E.newGame('ทดสอบ', 9);
  for (let n = 0; n < 40; n++) {
    const last = s.chat.filter(c => c.from === 'me').slice(-2).map(c => c.text), r = E.pickReply(s, 'fine');
    assert.ok(!last.includes(r), r);
    s.chat.push({ day: s.day, from: 'me', text: r }); if (n % 3 === 0) s.day++;
  }
});

test('ยอดเงินในบทปรับตามเงินจริง ไม่แตะเลขห้อง', () => {
  assert.equal(E.money('ปรับ 800 บาท ส่วนอีกห้อง 500', 1300, 910), 'ปรับ 560 บาท ส่วนอีกห้อง 350');
  assert.equal(E.money('ปรับ 600 นะ... ห้อง 201 ผิดจริง', 1000, 700), 'ปรับ 420 นะ... ห้อง 201 ผิดจริง');
  assert.equal(E.money('ปรับ 2,000 บาท', 2000, 1700), 'ปรับ 1,700 บาท');
});

test('ป้ายแขกไม่ได้รับเชิญไม่มีตัวเลขเงินตายตัว (ปุ่มโชว์ยอดจริงแยก)', () => {
  for (const v of Object.values(E.V)) for (const c of v.choices) assert.ok(!/\d[\d,]*\s*(บาท|THB)/.test(c.label.th + c.label.en), c.label.th);
});
