import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createEngine } from '../src/engine.js';
import { exportSaveCode, importSaveCode } from '../src/save.js';

const j = f => JSON.parse(readFileSync(new URL('../data/' + f + '.json', import.meta.url), 'utf8'));
const E = createEngine({
  tenants: j('tenants'), adjacency: j('adjacencyRules'), upgrades: j('upgrades_catalog_v1'),
  chat: j('runtimeChat'), story: j('chatTemplates'), extra: j('chatTemplates_m2_extra'),
  master: j('tenants_master_16'), balance: j('balance'), events: j('combosAndEvents'),
  arc: j('storyArc_28days'), followUps: j('followUps'), utility: j('utilityLines'),
  stories: j('tenantStories'), furniture: j('furniture_catalog_v1')
});

test('โหมด Endless: จบสัปดาห์ลดเพ่งเล็ง 30 (จากเดิม 15) ส่วนเกมหลัก 42 วันยังลด 40 ตามเดิม', () => {
  assert.equal(E.LP.endlessHeatWeeklyDecay, 30);
  const s = E.newGame('หอทดสอบ', 77);
  s.cash = 50000; s.endless = true; s.day = 49; s.heat = 60; s.phase = 'evening';
  s.incidents = []; s.visitor = null; s.bill = null;
  const r = E.endDay(s);
  assert.equal(r.ok, true);
  assert.equal(s.day, 50);
  // 60 - 2 (dailyCool) - 30 (endlessHeatWeeklyDecay) = 28
  assert.equal(s.heat, 28);
  assert.ok(s.news.some(n => n.includes('เพ่งเล็งลดลง 30')));
});

test('สกิลขูดค่าน้ำไฟ: กดเลิกได้ฟรี หยุดบวกเพ่งเล็ง +3/คืน ค่าเช่ากลับปกติ และเซฟ RR2. ถูกต้อง', () => {
  const s = E.newGame('หอทดสอบ', 88);
  s.cash = 20000;
  const r101 = E.room(s, '101'); r101.tenantId = 'beam'; s.people.beam = { mood: 70, known: false, joined: 1 };
  const baseRent = E.rentOf(s, 'beam');
  assert.equal(E.buyB(s, 'overcharge_utilities').ok, true);
  assert.equal(E.has(s, 'overcharge_utilities'), true);
  assert.ok(E.rentOf(s, 'beam') > baseRent, 'ขูดค่าน้ำไฟต้องเพิ่มค่าเช่า');

  assert.equal(E.stopOvercharge(s).ok, true);
  assert.equal(E.has(s, 'overcharge_utilities'), false);
  assert.equal(E.rentOf(s, 'beam'), baseRent, 'เลิกขูดแล้วค่าเช่าต้องกลับปกติ');
  assert.equal(E.stopOvercharge(s).ok, false, 'กดซ้ำเมื่อปิดอยู่ต้องไม่ผ่าน');

  // ตรวจ RR2. round-trip
  const code = exportSaveCode(s);
  const loaded = importSaveCode(code, E);
  assert.equal(loaded.ok, true);
  assert.equal(E.has(loaded.state, 'overcharge_utilities'), false);
});
