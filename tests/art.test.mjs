import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DOLLS_VISITORS, visitorFace } from '../src/art_m2_visitors.js';
import { DOLLS_M2 } from '../src/art_m2.js';

const events = JSON.parse(fs.readFileSync(new URL('../data/combosAndEvents.json', import.meta.url), 'utf8'));
const visitorIds = events.uninvitedVisitors.map(v => v.id);

// แขกที่ไม่มีตุ๊กตาจะตกไปใช้หน้าตำรวจ ทำให้การ์ดหน้าซ้ำกัน
test('แขกไม่ได้รับเชิญทุกรายมีตุ๊กตาของตัวเอง ไม่ตกไปใช้หน้าตำรวจ', () => {
  assert.ok(visitorIds.length >= 8, 'จำนวนแขก ' + visitorIds.length);
  for (const id of visitorIds) assert.ok(DOLLS_VISITORS[id], 'ไม่มีตุ๊กตา ' + id);
  const police = visitorFace('visitor_police');
  for (const id of visitorIds.filter(id => id !== 'visitor_police')) assert.notEqual(visitorFace(id), police, id + ' หน้าเหมือนตำรวจ');
});

test('หน้าแขกทั้งหมดไม่ซ้ำกัน', () => {
  const faces = visitorIds.map(id => visitorFace(id));
  assert.equal(new Set(faces).size, faces.length);
});

test('ลูกบ้านใหม่ 6 คนมีหุ่นกระดาษของตัวเอง', () => {
  for (const id of ['chef_toon', 'pang', 'jon', 'tim', 'moo', 'tonkla']) {
    const d = DOLLS_M2[id];
    assert.ok(d, 'ไม่มีหุ่น ' + id);
    for (const k of ['skin', 'hair', 'top', 'dark', 'leg']) assert.ok(d[k], `${id}.${k}`);
  }
});
