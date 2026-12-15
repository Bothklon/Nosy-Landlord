import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { E } from '../tools/load.mjs';

const ui = fs.readFileSync(new URL('../src/ui.js', import.meta.url), 'utf8');

test('ยอดน้ำไฟที่โชว์ก่อนจ่าย หักส่วนลดเฮียชัยแล้ว และตรงกับที่หักจริงตอนนอน', () => {
  const s = E.newGame('test', 31); s.day = 28; s.phase = 'evening'; s.incidents = []; s.cash = 50000; s.billCut = 1000;
  const full = E.utilCost(s), shown = E.utilDue(s);
  assert.equal(E.utilCut(s), 1000); assert.equal(shown, full - 1000);
  const before = s.cash, rent = E.rentToday(s);
  assert.ok(E.endDay(s).ok);
  assert.equal(before + rent - s.cash, shown);
  // ไม่มีส่วนลด ยอดโชว์ = ยอดเต็ม และส่วนลดใหญ่กว่าบิลไม่ทำให้ติดลบ
  const t = E.newGame('test', 31); assert.equal(E.utilDue(t), E.utilCost(t)); assert.equal(E.utilCut(t), 0);
  t.billCut = 999999; assert.equal(E.utilDue(t), 0);
});

test('หน้าจอใช้ยอดสุทธิทุกจุดที่โชว์ค่าน้ำไฟรอบหน้า', () => {
  assert.ok(!/fmt\(E\.utilCost\(s\)\)\}`;/.test(ui), 'แถบเงินยังใช้ยอดเต็ม');
  assert.ok(ui.includes('cost: E.utilDue(s)'), 'ใบแจ้งยังใช้ยอดเต็ม');
  assert.ok(ui.includes('after < E.utilDue(s)'), 'คำเตือนตอนซื้อยังใช้ยอดเต็ม');
});

test('ข้อความปลดล็อกโหมดไม่รู้จบไม่ระบุจำนวนลูกบ้านหรือคอมโบที่ล้าสมัย', () => {
  const d = E.arc.endlessMode.desc;
  for (const t of [d.th, d.en]) assert.ok(!/\b(6|16)\b|ครบ (6|16)/.test(t), t);
  assert.equal(Object.keys(E.T).length, 29);
});

test('จอสรุปนับคอมโบจากจำนวนจริง ไม่ใช่ /6 ตายตัว', () => {
  assert.ok(!ui.includes('combos.length}/6'));
  assert.ok(ui.includes('/${E.combos.length}'));
  assert.ok(E.combos.length >= 14);
});

test('ชื่อแขกในการ์ดไม่ถูกตัดกลางคำ', () => {
  assert.ok(ui.includes('แขกไม่ได้รับเชิญ: <span class="nw">'));
  const css = fs.readFileSync(new URL('../src/paper.css', import.meta.url), 'utf8');
  assert.ok(css.includes('.case.visit h3 .nw{display:inline-block}'));
});
