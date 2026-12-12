import test from 'node:test';
import assert from 'node:assert/strict';
import { E } from '../tools/load.mjs';
test('ถามได้วันละ 2 ข้อรวมทุกคน ครบแล้วถามใครไม่ได้อีก วันใหม่ถามได้ใหม่', () => {
  const s = E.newGame('ทดสอบ', 1); const [a, b] = s.applicants; assert.ok(a && b);
  assert.equal(s.asksLeft, 2);
  assert.equal(E.ask(s, a, 0).ok, true);
  assert.equal(E.ask(s, b, 0).ok, true);
  assert.equal(E.asksFor(s), 0);
  assert.equal(E.ask(s, a, 1).ok, false);
  assert.equal(E.ask(s, b, 1).ok, false);
  E.toEvening(s); E.endDay(s);
  assert.equal(E.asksFor(s), 2);
});
