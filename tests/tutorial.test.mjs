import test from 'node:test';
import assert from 'node:assert/strict';
import { E } from '../tools/load.mjs';
// เล่นช่วงสอนแบบแย่ที่สุด: รับทุกคน ปรับเงิน/ปั่นทุกเรื่อง ตอบแขกทางเสี่ยง
function playWorst(s) {
  while (s.phase !== 'tutdone') {
    assert.notEqual(s.phase, 'over', 'ช่วงสอนต้องไม่มีทางแพ้');
    for (const id of [...s.applicants]) { const r = s.rooms.find(x => !x.tenantId && !x.broken && E.isOpen(s, x.id) && (id === 'ghost_404') === (x.id === '404')); if (r) E.accept(s, id, r.id); }
    E.toEvening(s);
    for (let k = 0; k < 20 && s.phase === 'evening'; k++) {
      const i = s.incidents.findIndex(x => !x.done);
      if (i >= 0) { if (!E.respond(s, i, k % 2 ? 'stir' : 'fine').ok) E.respond(s, i, 'ignore'); }
      else if (s.visitor) { const n = E.V[s.visitor].choices.length; for (let c = n - 1; c >= 0 && s.visitor; c--) E.answerVisitor(s, c); }
      else break;
    }
    s.heat = 99; s.peace = 0; s.cash = 0; for (const r of E.active(s)) E.info(s, r.tenantId).mood = 0; // ดันให้สุดทาง
    const before = E.active(s).length; E.endDay(s);
    assert.notEqual(s.phase, 'over'); assert.ok(s.heat < 100); assert.equal(E.active(s).length, before, 'ลูกบ้านไม่ย้ายออกช่วงสอน');
  }
}
test('ช่วงสอน 3 วัน ไม่มีทางแพ้ แล้วจบที่ tutdone', () => {
  for (const seed of [1, 2, 3, 7, 42, 99]) {
    const s = E.newTutorial('ทดสอบ', seed); assert.ok(s.tutorial); assert.equal(s.day, 1);
    playWorst(s); assert.equal(s.phase, 'tutdone'); assert.equal(s.day, E.TUT_DAYS);
    assert.ok(E.load(JSON.stringify(s)), 'เซฟตอนจบสอนโหลดได้');
  }
});
test('จบสอนแล้วเกมจริงเริ่มวันที่ 1 เงินและหนี้เท่าเกมใหม่ ไม่ยกของจากช่วงสอน', () => {
  const t = E.newTutorial('หอทดลอง', 5); playWorst(t);
  const s = E.newGame(t.dormName, 6);
  assert.equal(s.day, 1); assert.equal(s.cash, E.B.startCash); assert.equal(s.peace, E.B.startPeace); assert.equal(s.heat, E.B.startHeat);
  assert.equal(s.tutorial, undefined); assert.equal(E.active(s).length, 0); assert.equal(s.stats.paid, 0); assert.deepEqual(s.building, []);
});
test('เซฟรุ่น 3 เดิมที่มี tut:{oracle} โหลดได้ และเล่นต่อเป็นเกมจริง', () => {
  const old = E.newGame('หอเก่า', 3); delete old.tutorial; old.tut = { oracle: 1 }; old.day = 2;
  const s = E.load(JSON.stringify(old)); assert.ok(s); assert.equal(s.day, 2); assert.equal(s.tut, undefined); assert.equal(s.tutorial, undefined);
  assert.equal(E.load(JSON.stringify({ ...E.newGame('x', 1), phase: 'tutdone' })), null, 'tutdone ต้องมาคู่กับช่วงสอน');
});

// วันสอนที่ 1 ต้องมีเรื่องให้ตัดสินเสมอ แม้รับแค่คนเดียว ส่วนเกมจริงไม่ถูกบังคับ
test('tutorial day 1 always has an incident to judge', () => {
  let tut = 0, real = 0;
  for (let seed = 1; seed <= 300; seed++) {
    for (const mk of ['newTutorial', 'newGame']) {
      const s = E[mk]('t', seed), id = s.applicants[0], r = s.rooms.find(x => !x.tenantId && E.isOpen(s, x.id));
      assert.equal(E.accept(s, id, r.id).ok, true); E.toEvening(s);
      const n = s.incidents.filter(x => !x.done).length;
      if (mk === 'newTutorial') { assert.ok(n >= 1, 'seed ' + seed); tut++; } else if (n) real++;
      for (const a of Object.keys(E.B.actions)) assert.ok(E.effects(s, s.incidents[0] || { severity: 1 }, a));
    }
  }
  assert.equal(tut, 300); assert.equal(real, 0);
});
