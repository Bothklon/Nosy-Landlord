// คืนติดกันไม่ควรได้บทเดิม (ผู้ใช้เจอบีมกับจ่าเข้มเล่นบทเดิมทุกคืนในช่วงสอน)
import test from 'node:test';
import assert from 'node:assert/strict';
import { E, data } from '../tools/load.mjs';
import { createEngine } from '../src/engine.js';

const tutorialE = createEngine({ ...data, tenants: data.tenants.map(t => ({ ...t, emits: [] })), master: { ...data.master, tenants: data.master.tenants.map(t => ({ ...t, adjacency: { ...t.adjacency, emits: { noise: 0, smell: 0, weird: 0, safety: 0 } } })) }, story: { templates: [] } });

const tutorialDayOneText = (tenants, seed) => {
  const s = tutorialE.newTutorial('ทดสอบ', seed);
  for (const [room, tenantId] of Object.entries(tenants)) { tutorialE.room(s, room).tenantId = tenantId; tutorialE.info(s, tenantId).joined = 1; }
  s.applicants = []; s.queue = [];
  assert.ok(tutorialE.toEvening(s).ok);
  return s.chat.filter(c => c.day === 1).map(c => c.text).join('|');
};

test('บทสอนวันแรก 2 คน: ใช้ประโยคหลากหลายตาม seed และแทนตัวแปรครบ', () => {
  const lines = new Set();
  for (let seed = 1; seed <= 60; seed++) {
    const text = tutorialDayOneText({ 101: 'dr_ton', 303: 'ek' }, seed);
    lines.add(text);
    assert.doesNotMatch(text, /\{(?:v|s|sr)\}/, 'seed ' + seed);
  }
  assert.ok(lines.size > 0);
});

test('บทสอนวันแรก 1 คน: ไม่ให้ลูกบ้านเอ่ยชื่อตัวเอง และเลือกได้หลายแบบ', () => {
  const lines = new Set(), name = E.T.beam.name;
  for (let seed = 1; seed <= 60; seed++) {
    const text = tutorialDayOneText({ 101: 'beam' }, seed);
    lines.add(text);
    assert.doesNotMatch(text, /\{(?:v|s|sr)\}/, 'seed ' + seed);
    assert.ok(!text.includes(name), 'ลูกบ้านไม่ควรบ่นชื่อตัวเอง seed ' + seed);
  }
  assert.ok(lines.size > 1, 'บทวันแรกแบบคนเดียวควรมีหลายแบบ');
});

test('ช่วงสอน 2 คน: คืนติดกันไม่ซ้ำบทเดิม และบทเต็มไม่กลับมาภายใน 7 วัน', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const s = E.newTutorial('t', seed);
    for (const [r, t] of [['101', 'beam'], ['102', 'ja_khem']]) { E.room(s, r).tenantId = t; E.info(s, t).joined = 1; }
    s.applicants = []; let prev = null; const tpls = [];
    for (let d = 1; d <= 3; d++) {
      assert.ok(E.toEvening(s).ok);
      const txt = s.chat.filter(c => c.day === s.day && c.k != null).map(c => c.text).join('|');
      if (txt) assert.notEqual(txt, prev, 'seed ' + seed + ' day ' + d); prev = txt;
      for (const x of s.incidents) if (x.tpl) { assert.ok(!tpls.includes(x.tpl), 'บทเต็มซ้ำ ' + x.tpl); tpls.push(x.tpl); }
      s.incidents.forEach((x, i) => E.respond(s, i, 'mediate')); s.visitor = null; E.endDay(s); s.applicants = [];
    }
  }
});

test('เซฟเก่าที่ไม่มี storyDay/lastShort ยังโหลดและเล่นต่อได้', () => {
  const s = E.newGame('x', 5); s.seen = ['chat_05_beam_rage_stream']; delete s.storyDay; delete s.lastShort;
  const t = E.load(JSON.stringify(s)); assert.ok(t); t.applicants = []; assert.ok(E.toEvening(t).ok);
});
