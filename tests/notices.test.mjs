// แจ้งเตือนแบบ Paper Oracle: version.json กับ data/whatsNew.json ต้องตรงกัน ทุกครั้งที่ปล่อยเวอร์ชันใหม่
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('version.json ตรงกับ whatsNew และมีรายการใหม่', () => {
  const v = JSON.parse(read('version.json')).version, w = JSON.parse(read('data/whatsNew.json'));
  assert.match(v, /^\d+\.\d+(\.\d+)?$/);
  assert.equal(w.version, v, 'bump version.json กับ data/whatsNew.json พร้อมกัน');
  assert.ok(Array.isArray(w.items) && w.items.length >= 1 && w.items.every(t => typeof t === 'string' && t.trim()));
  assert.ok(!/ครับ|ค่ะ|โ(?=ยม)/.test(JSON.stringify(w.items)), 'เสียงกลาง ไม่มีคำต้องห้าม');
});

test('หน้าเว็บมีที่วางแถบเวอร์ชันใหม่', () => {
  assert.ok(read('index.html').includes('id="update"'));
  assert.ok(read('src/ui.js').includes("'version.json?t='"));
});

test('meta game-version ใน index.html ตรงกับ version.json', () => {
  assert.equal(read('index.html').match(/name="game-version" content="([^"]+)"/)?.[1], JSON.parse(read('version.json')).version);
});
