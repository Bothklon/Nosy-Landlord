import test from 'node:test';
import assert from 'node:assert/strict';
import { E } from '../tools/load.mjs';
test('ถามผู้สมัครคนแรกครบแล้ว ยังถามคนที่สองได้ (โควตาแยกรายคน)', () => {
  const s = E.newGame('ทดสอบ', 1); const [a, b] = s.applicants; assert.ok(a && b);
  for (let i = 0; i < s.asksLeft; i++) assert.equal(E.ask(s, a, i).ok, true);
  assert.equal(E.ask(s, a, s.asksLeft).ok, false);
  assert.equal(E.asksFor(s, b), s.asksLeft);
  for (let i = 0; i < s.asksLeft; i++) assert.equal(E.ask(s, b, i).ok, true);
});
