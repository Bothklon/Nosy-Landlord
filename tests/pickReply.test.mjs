import test from 'node:test';
import assert from 'node:assert/strict';
import { E, data } from '../tools/load.mjs';
test('pickReply ไม่คืน undefined ทุก seed/วัน/ความยาวแชต รวมค่าที่ hash ติดลบ', () => {
  const s = E.newGame('ทดสอบ', 1); const acts = Object.keys(data.chat?.replies ?? data.chatTemplates?.replies ?? {});
  assert.ok(acts.length); let n = 0;
  for (const seed of [0, 1, 7, 123456, 0x7fffffff, 0xffffffff, -1, -987654321, 2 ** 31]) for (let day = 0; day < 40; day++) for (let len = 0; len < 30; len++) {
    s.seed = seed; s.day = day; s.chat = Array(len).fill({});
    for (const a of acts) { const v = E.pickReply(s, a); assert.equal(typeof v, 'string', `${seed}/${day}/${len}/${a}`); assert.ok(v.length); n++; }
  }
  assert.ok(n > 1000);
});
