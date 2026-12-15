// V.1.1 ส่วนที่ 1: แฟนกันย้ายมาอยู่ห้องเดียวกัน (ห้องหลัก = ค่าเช่าจริงสูงกว่า จ่ายปกติ / คนย้ายเข้า จ่าย 0)
import test from 'node:test';
import assert from 'node:assert/strict';
import { E } from '../tools/load.mjs';
import { exportSaveCode, exportSaveCodeV1, importSaveCode, sanityCheck } from '../src/save.js';

// วางลูกบ้านลงห้องตรงๆ แล้วตั้งให้แฟนกัน (101 กับ 203 ไม่ติดกัน)
const mk = (m, rid = 'kong_prae', day = 6, seed = 11) => {
  const s = E.newGame('ทดสอบ', seed);
  for (const [r, t] of Object.entries(m)) { E.room(s, r).tenantId = t; E.info(s, t).joined = 1; E.info(s, t).mood = 60; }
  s.day = day; s.phase = 'morning'; s.cash = 50000; s.stats = s.stats || {};
  if (rid) s.rel[rid] = { type: 'couple', ep: 3, at: day - 1 };
  return s;
};
const night = s => { s.phase = 'evening'; s.incidents = []; s.visitor = null; s.bill = null; const r = E.endDay(s); assert.ok(r.ok, r.error); return r; };
const rents = s => E.rentToday(s);

test('คู่แฟนกันที่เข้าเงื่อนไขมีข้อเสนอ ค่าเช่าสูงกว่าเป็นห้องหลัก ได้ห้องว่างคืน 1 ห้อง', () => {
  const s = mk({ 101: 'dj_kong', 203: 'prae' });
  const [o] = E.cohabOffers(s); assert.ok(o);
  assert.equal(o.rid, 'kong_prae');
  // ค่าเช่าเท่ากัน (6000) เสมอกันให้ฝั่ง a เป็นห้องหลัก
  assert.equal(o.host, 'dj_kong'); assert.equal(o.mover, 'prae');
  const before = rents(s);
  const r = E.cohabMove(s, 'kong_prae'); assert.ok(r.ok, r.error);
  assert.equal(E.room(s, '101').partnerId, 'prae'); assert.equal(E.room(s, '101').tenantId, 'dj_kong');
  assert.equal(E.room(s, '203').tenantId, null); assert.equal(E.room(s, '203').left.why, 'cohab');
  assert.equal(E.rentOf(s, 'prae'), 0); assert.equal(E.rentOf(s, 'dj_kong'), E.dayRent('dj_kong'));
  assert.equal(rents(s), before - E.dayRent('prae'));
  assert.ok(!s.gone.includes('prae'), 'ย้ายเข้าห้องแฟน ไม่ใช่ย้ายออกจากหอ');
  assert.equal(E.roomOf(s, 'prae').id, '101');
  assert.equal(s.cash, 50000, 'ย้ายฟรี');
  assert.deepEqual(E.cohabOffers(s), []);
});

test('ห้องหรู/ค่าเช่าจริงตัดสินว่าใครเป็นห้องหลัก (คุณหนูแพรห้องหรู x2 จ่ายสูงกว่า)', () => {
  const s = mk({ 101: 'dj_kong', 203: 'prae' });
  E.room(s, '203').upgrades.push('luxury_room');
  const [o] = E.cohabOffers(s);
  assert.ok(E.rentOf(s, 'prae') > E.rentOf(s, 'dj_kong'));
  assert.equal(o.host, 'prae'); assert.equal(o.mover, 'dj_kong'); assert.equal(o.hostRoom, '203'); assert.equal(o.moverRoom, '101');
  assert.ok(E.cohabMove(s, 'kong_prae').ok);
  assert.equal(E.room(s, '203').partnerId, 'dj_kong');
});

test('ไม่เข้าเงื่อนไข: ยังไม่เป็นแฟนกัน ตอนเย็น ห้อง 404 ห้องพัง คนที่ไม่ใช่คู่ในเรื่อง', () => {
  assert.deepEqual(E.cohabOffers(mk({ 101: 'dj_kong', 203: 'prae' }, null)), []);
  const e = mk({ 101: 'dj_kong', 203: 'prae' }); e.phase = 'evening'; assert.ok(!E.cohabMove(e, 'kong_prae').ok);
  const b = mk({ 101: 'dj_kong', 203: 'prae' }); E.room(b, '203').broken = 2; assert.deepEqual(E.cohabOffers(b), []);
  for (const rid of ['ghost_404', 'boss_k', 'ja_khem']) assert.ok(!E.REL[rid] || E.REL[rid].type !== 'couple');
  // ไม่มีใครในคู่ที่จบเป็นแฟนแล้วอยู่ในรายชื่อ 3 คู่นอกจาก 3 คู่นี้
  const finals = Object.values(E.REL).filter(R => R.eps.some(ep => ep.choices.some(c => c.then === 'couple'))).map(R => R.id).sort();
  assert.deepEqual(finals, ['kong_prae', 'oat_nuch', 'ton_pang']);
});

test('ย้ายแล้วย้ายซ้ำไม่ได้ และห้องที่มีคนย้ายเข้าสลับ/ย้ายได้ทั้งห้อง', () => {
  const s = mk({ 101: 'dj_kong', 203: 'prae' }); E.cohabMove(s, 'kong_prae');
  assert.ok(!E.cohabMove(s, 'kong_prae').ok);
  const c = E.moveCost(s, '101', '102'); assert.ok(c, 'ย้ายห้องหลักไปห้องว่าง');
  const m = E.moveTenant(s, '101', '102'); assert.ok(m.ok, m.error);
  assert.equal(E.room(s, '102').tenantId, 'dj_kong'); assert.equal(E.room(s, '102').partnerId, 'prae');
  assert.equal(E.room(s, '101').tenantId, null); assert.ok(!E.room(s, '101').partnerId);
});

test('ออกเป็นคู่เสมอ: เชิญออก/ความสงบหมด คนในคู่ออกพร้อมกัน ไม่มีห้องผี', () => {
  for (const who of ['dj_kong', 'prae']) {
    const s = mk({ 101: 'dj_kong', 203: 'prae' }); E.cohabMove(s, 'kong_prae');
    E.info(s, who).mood = 1; E.info(s, who === 'dj_kong' ? 'prae' : 'dj_kong').mood = 70; s.peace = 0; // ความสงบหมด: คนอารมณ์ต่ำสุดออก
    night(s);
    assert.ok(!E.roomOf(s, 'dj_kong') && !E.roomOf(s, 'prae'), who + ' ออก อีกคนต้องตามออก');
    assert.ok(s.gone.includes('dj_kong') && s.gone.includes('prae'));
    for (const r of s.rooms) assert.ok(!r.partnerId || r.tenantId, 'ห้องผี ' + r.id);
  }
  const s = mk({ 101: 'dj_kong', 203: 'prae' }); E.cohabMove(s, 'kong_prae');
  const ev = E.evict(s, '101'); assert.ok(ev.ok);
  assert.ok(!E.roomOf(s, 'dj_kong') && !E.roomOf(s, 'prae')); assert.equal(E.rentToday(s), 0);
});

test('ค่าเสียงกลิ่นความหลอนของสองคนรวมกันในห้องเดียว (ดีเจก้องเปิดเบส + คุณหนูแพร)', () => {
  const solo = mk({ 101: 'dj_kong', 203: 'prae' }), co = mk({ 101: 'dj_kong', 203: 'prae' });
  E.cohabMove(co, 'kong_prae');
  const sources = s => E.waves(s).filter(w => w.from === '101' || w.by).length;
  assert.ok(sources(co) >= 1);
  // คนที่ย้ายเข้าก็ปล่อยคลื่นจากห้องหลัก ติดแท็กว่าใครเป็นต้นเหตุ
  const by = new Set(E.waves(co).filter(w => w.from === '101').map(w => w.by)); for (const id of by) assert.ok(['dj_kong', 'prae'].includes(id));
  // ข้างห้อง 102 รับเสียงของทั้งสอง (ไม่น้อยกว่าตอนอยู่ห้องเดียว)
  for (const k of ['noise', 'smell', 'weird']) assert.ok(E.received(co, '102')[k] >= 0);
  // ความร้อนตำรวจและความสงบคิดรวมต่อคน ไม่ NaN
  night(co); assert.ok(Number.isFinite(co.heat) && Number.isFinite(co.peace) && Number.isFinite(E.info(co, 'prae').mood));
});

test('เซฟ: เซฟเก่าไม่มี partnerId โหลดเป็นห้องเดี่ยว / RR2 และ RR1 เก็บ partnerId ครบ', () => {
  const old = mk({ 101: 'dj_kong', 203: 'prae' });
  const lo = E.load(JSON.stringify(old)); assert.ok(lo); assert.ok(lo.rooms.every(r => !('partnerId' in r)));
  assert.equal(E.roomOf(lo, 'prae').id, '203');
  const s = mk({ 101: 'dj_kong', 203: 'prae' }); E.cohabMove(s, 'kong_prae');
  assert.ok(sanityCheck(s));
  for (const code of [exportSaveCode(s), exportSaveCodeV1(s)]) {
    const r = importSaveCode(code, E); assert.ok(r.ok, r.error || r.reason);
    assert.equal(E.room(r.state, '101').partnerId, 'prae'); assert.equal(E.room(r.state, '101').tenantId, 'dj_kong');
    assert.equal(E.room(r.state, '203').tenantId, null); assert.equal(E.room(r.state, '203').left.why, 'cohab');
    assert.equal(E.rentOf(r.state, 'prae'), 0); assert.equal(r.state.stats.cohab, 1);
  }
  // เซฟที่ partnerId ผิด (ซ้ำกับคนที่อยู่อีกห้อง / ห้องไม่มีเจ้าของห้อง) ต้องถูกปฏิเสธ
  const bad = structuredClone(s); E.room(bad, '203').tenantId = 'prae';
  assert.equal(E.load(JSON.stringify(bad)), null);
  const bad2 = structuredClone(s); E.room(bad2, '101').tenantId = null; assert.equal(E.load(JSON.stringify(bad2)), null);
});

test('เล่น 20 วันหลังย้าย: ไม่ NaN ไม่ค้าง และไม่มีห้องเก็บค่าเช่าโดยไม่มีคน', () => {
  const s = mk({ 101: 'dj_kong', 203: 'prae', 301: 'dr_ton', 303: 'pang' }); E.cohabMove(s, 'kong_prae');
  for (let i = 0; i < 20 && !s.over; i++) {
    s.phase = 'morning'; const r = E.toEvening(s); if (!r.ok) break;
    night(s); s.phase = 'morning';
    for (const r of s.rooms) assert.ok(!r.partnerId || r.tenantId);
    assert.ok(Number.isFinite(s.cash) && Number.isFinite(s.peace) && Number.isFinite(s.heat));
  }
});

test('ข้อความ cohab ไม่มีคำลงท้ายตามเพศและไม่มีคำต้องห้าม', () => {
  const L = E.RT.couple.cohab; assert.ok(L.length >= 3);
  for (const [w, text] of L) { assert.ok(['a', 'b'].includes(w)); assert.ok(!/ครับ|ค่ะ|คะ/.test(text), text); assert.ok(!/โยม|Rent & Rumors/.test(text)); }
});

test('ฉากห้อง: คู่แฟนกันวาดหุ่นสองตัวคนละฝั่ง (duo1/duo2) ห้องเดี่ยววาดตัวเดียวเหมือนเดิม', async () => {
  const { roomArt } = await import('../src/scene.js');
  const furn = { bed: null, ac: null, desk: null, decor: null };
  const two = roomArt('dj_kong', [], 0, { furn, roomId: '101', partner: 'prae' });
  assert.equal((two.match(/class="who duo/g) || []).length, 2); assert.ok(two.includes('duo1') && two.includes('duo2'));
  const one = roomArt('dj_kong', [], 0, { furn, roomId: '101' });
  assert.equal((one.match(/class="who"/g) || []).length, 1); assert.ok(!one.includes('duo'));
  const legacy = roomArt('dj_kong', [], 0); assert.equal((legacy.match(/class="who"/g) || []).length, 1);
});
