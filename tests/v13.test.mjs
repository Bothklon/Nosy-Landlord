// V1.3 เล่นยาว: ตรวจ Phase 9 ทั้ง 8 ข้อ + รหัส RR2 ใหม่/เก่า
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { E } from '../tools/load.mjs';
import { exportSaveCode, importSaveCode } from '../src/save.js';

const ids = Object.keys(E.T).filter(id => id !== 'ghost_404');
const openRooms = s => s.rooms.filter(r => E.isOpen(s, r.id) && r.id !== '404' && !r.tenantId && !r.broken);
function fill(s, n) {
  const free = openRooms(s), put = [];
  for (const id of ids) {
    if (put.length >= n || !free.length) break;
    if (E.roomOf(s, id)) continue;
    const r = free.shift(); r.tenantId = id; const p = E.info(s, id); p.joined = s.day; p.mood = 70; put.push(id);
  }
  return put;
}
function wideGame(seed = 7) {
  const s = E.newGame('ทดสอบ', seed);
  s.cash = 999999;
  s.building.push('wing_1', 'wing_2', 'floor_3', 'wing_3', 'floor_4', 'wing_4', 'floor_5', 'wing_5');
  return s;
}
// ข้ามค่ำแบบไม่ต้องเล่น: ปิดทุกเรื่อง ไล่แขก แล้วนอน
function nextDay(s) {
  if (s.phase === 'morning') E.toEvening(s);
  for (const x of s.incidents) x.done = x.done || 'skip';
  s.visitor = null; s.bill = null;
  const r = E.endDay(s); assert.ok(r.ok !== false, 'endDay ' + JSON.stringify(r) + ' phase ' + s.phase + ' day ' + s.day);
}

test('1. เซฟเก่าก่อน V1.3 โหลดได้ ไม่มี error และเติมค่าตั้งต้น', () => {
  const s = E.newGame('เก่า', 3); s.day = 15;
  for (const k of ['outage', 'season', 'tenantDays', 'leaseCooldown', 'lastOutageDay', 'lastGraduationDay', 'lastBlameShiftDay', 'lastHighPeaceVisitorDay', 'lastSeasonId', 'graduation', 'lastHighPeaceVisitorId']) delete s[k];
  const raw = JSON.parse(JSON.stringify(s));
  assert.doesNotThrow(() => E.migrateSaveV13(raw));
  assert.equal(raw.outage, null); assert.equal(raw.season, null);
  assert.equal(typeof raw.tenantDays, 'object'); assert.equal(typeof raw.leaseCooldown, 'object');
  assert.equal(E.blameWait(raw), 0);
  const bad = { ...raw, outage: { id: 'nope' }, season: { id: 'x' }, tenantDays: 5 };
  assert.doesNotThrow(() => E.migrateSaveV13(bad));
  assert.equal(bad.outage, null); assert.equal(bad.season, null);
});

test('2. คนเยอะลดสงบ 6/9/15 ห้อง = 0/-1/-3 และบวกสงบแฝงไม่เกิน 4 ต่อคืน', () => {
  assert.equal(E.crowdDrag(6), 0); assert.equal(E.crowdDrag(9), -1); assert.equal(E.crowdDrag(15), -3);
  assert.equal(E.LP.passivePeaceCap, 4);
  // เทียบคืนเดียวกัน (seed เดียวกัน) มีของบวกสงบครบทุกอย่าง กับไม่มีเลย ส่วนต่างต้องไม่เกินเพดาน
  const night = extra => { const s = wideGame(5); fill(s, 4); s.day = 5; s.building.push(...extra); s.peace = 50; E.toEvening(s); for (const x of s.incidents) x.done = 'skip'; s.visitor = null; s.bill = null; E.endDay(s); return s.peace; };
  const diff = night(['parcel_booth', 'guard_booth']) - night([]);
  assert.ok(diff <= 4, 'สงบแฝงเกินเพดาน ' + diff);
  assert.ok(diff > 0, 'ของบวกสงบไม่ทำงาน');
});

test('3. โยนความผิด: เพ่งเล็ง -10 สงบ -4 พักใช้ 3 วัน', () => {
  const s = wideGame(); fill(s, 3); s.day = 10; s.building.push('blame_shift_skill');
  E.toEvening(s); s.heat = 50; s.peace = 60;
  const r = E.blame(s); assert.notEqual(r.ok, false, JSON.stringify(r));
  assert.equal(s.heat, 40); assert.equal(s.peace, 56);
  assert.equal(E.blameWait(s), 3);
  nextDay(s); E.toEvening(s);
  assert.equal(E.blameWait(s), 2);
  const r2 = E.blame(s); assert.equal(r2.ok, false); assert.match(r2.error || r2.msg || JSON.stringify(r2), /รออีก 2 วัน/);
  s.day += 2; s.blamed = false; assert.equal(E.blameWait(s), 0);
});

test('4. เรื่องส่วนกลางโผล่ได้ตอนสงบ ≥75 แม้กันป่วนเต็มทุกห้อง', () => {
  let hit = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const s = wideGame(seed); fill(s, 6);
    for (const r of s.rooms) if (r.tenantId) r.upgrades = ['sound1', 'sound2', 'vent'].filter(u => E.U?.[u] || true);
    s.day = 10; s.peace = 90; E.toEvening(s);
    if (s.incidents.some(i => i.ca)) hit++;
  }
  assert.ok(hit > 0, 'ไม่มีเรื่องส่วนกลางเลยใน 30 seed');
});

test('5. ของพัง: ซ่อมด่วนหักเงินตรง เงินไม่พอซ่อมไม่ได้ ไม่ซ่อม 2 คืนโดนผลเสีย', () => {
  const s = wideGame(); fill(s, 3); s.day = 30;
  s.outage = { id: 'cctv_hallway', room: null, cost: E.OUTAGES.cctv_hallway.cost, daysLeft: 2 };
  s.cash = 100; const no = E.repairOutage(s); assert.equal(no.ok, false); assert.ok(s.outage);
  s.cash = 5000; const ok = E.repairOutage(s); assert.notEqual(ok.ok, false);
  assert.equal(s.cash, 5000 - 800); assert.equal(s.outage, null);
  s.outage = { id: 'cctv_hallway', room: null, cost: 800, daysLeft: 2 }; s.heat = 20;
  nextDay(s); assert.equal(s.outage?.daysLeft, 1, 'คืนแรกยังไม่โดน');
  const h = s.heat; nextDay(s);
  assert.equal(s.outage, null); assert.equal(s.lastOutageDay, s.day - 1);
  assert.ok(s.heat >= h, 'ผลเสียเพ่งเล็งไม่ขึ้น');
});

test('6. ฤดูเริ่มวัน 15 อยู่ 5 วันแล้วหาย', () => {
  const s = wideGame(); s.day = 13; s.cash = 999999; s.heat = 0;
  nextDay(s); assert.equal(s.day, 14); assert.equal(s.season, null);
  nextDay(s); assert.equal(s.day, 15); assert.ok(s.season && E.SEASONS[s.season.id], 'ไม่เข้าฤดู');
  assert.equal(s.season.daysLeft, 5);
  for (let i = 0; i < 4; i++) { nextDay(s); assert.ok(s.season, 'หายก่อนครบ วัน ' + s.day); }
  nextDay(s); assert.equal(s.season, null, 'วัน ' + s.day);
});

test('6.1 เข้าฤดูวัน 15 25 35 ไม่ซ้ำกันทุก seed และวัน 45 ครบ 4 ฤดู', () => {
  const firsts = new Set();
  for (let seed = 1; seed <= 40; seed++) {
    const s = wideGame(); s.seed = seed; s.day = 10; s.endless = true; const seen = [];
    while (s.day < 45) { s.cash = 999999; s.heat = 0; s.peace = 70; const was = s.season; nextDay(s); if (s.season && !was) seen.push([s.day, s.season.id]); }
    assert.deepEqual(seen.map(x => x[0]), [15, 25, 35, 45], 'seed ' + seed);
    assert.equal(new Set(seen.map(x => x[1])).size, 4, 'ฤดูซ้ำ seed ' + seed); firsts.add(seen[0][1]);
  }
  assert.equal(firsts.size, 4, 'ฤดูแรกต้องสุ่มได้ทั้ง 4 แบบ');
});

test('7. ลูกบ้านเรียนจบ: อวยพร +1000 ห้องว่าง ไม่กลับมาสมัคร 14 วัน / ต่อรอง -500 อยู่ต่อ', () => {
  const s = wideGame(); const [a, b] = fill(s, 3); s.day = 15; s.phase = 'morning';
  s.graduation = { id: a, room: E.roomOf(s, a).id };
  const cash = s.cash; const r = E.graduate(s, true); assert.notEqual(r.ok, false);
  assert.equal(s.cash, cash + 1000);
  assert.ok(!E.roomOf(s, a), 'ยังอยู่ในห้อง');
  assert.equal(s.leaseCooldown[a], 15 + 14);
  for (let i = 0; i < 13; i++) { nextDay(s); assert.ok(!s.applicants.includes(a), 'กลับมาสมัครวัน ' + s.day); }
  s.phase = 'morning'; s.graduation = { id: b, room: E.roomOf(s, b).id }; s.cash = 600;
  assert.notEqual(E.graduate(s, false).ok, false);
  assert.equal(s.cash, 100); assert.ok(E.roomOf(s, b)); assert.equal(s.tenantDays[b], 7);
  s.graduation = { id: b, room: E.roomOf(s, b).id }; s.cash = 100;
  assert.equal(E.graduate(s, false).ok, false, 'เงินไม่พอต้องต่อรองไม่ได้');
});

test('8. ข้อความผู้เล่นไม่มี โยม / ลิฟต์ / Rent & Rumors', () => {
  const bad = /โยม|ลิฟต์|Rent & Rumors/;
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(d + '/' + e.name) : [d + '/' + e.name]);
  const files = [...walk('data').filter(f => f.endsWith('.json')), 'src/ui.js', 'index.html'];
  const hits = [];
  for (const f of files) {
    const txt = fs.readFileSync(f, 'utf8');
    for (const [i, line] of txt.split('\n').entries()) if (bad.test(line) && !/strictRule|NEVER|"en"|<title>/.test(line)) hits.push(f + ':' + (i + 1));
  }
  // ข้อความใน engine ที่ผู้เล่นเห็น (ฤดู/ของพัง/แขก)
  for (const o of [...Object.values(E.SEASONS), ...Object.values(E.OUTAGES)]) assert.doesNotMatch(o.name + o.fx, bad);
  for (const v of Object.values(E.HPV)) assert.doesNotMatch(JSON.stringify(v), bad);
  assert.deepEqual(hits, []);
});

test('9. รหัส RR2 ใหม่ เก็บข้อมูลเล่นยาวกลับมาครบ', () => {
  const s = wideGame(11); const [a, b] = fill(s, 3); s.day = 33;
  s.outage = { id: 'coin_washer', room: null, cost: 600, daysLeft: 1 };
  s.season = { id: 'monsoon', daysLeft: 3 }; s.lastSeasonId = 'monsoon';
  s.tenantDays = { [a]: 31, [b]: 12 }; s.leaseCooldown = { tim: 45 };
  s.lastOutageDay = 25; s.lastGraduationDay = 26; s.lastBlameShiftDay = 31; s.lastHighPeaceVisitorDay = 30; s.lastHighPeaceVisitorId = 'viral_review';
  s.graduation = { id: a, room: E.roomOf(s, a).id };
  const code = exportSaveCode(s);
  const back = importSaveCode(code, E); const t = back.state || back.s || back;
  assert.ok(t && t.day === 33, 'ถอดรหัสไม่ได้ ' + JSON.stringify(back).slice(0, 200));
  for (const k of ['outage', 'season', 'tenantDays', 'leaseCooldown', 'lastOutageDay', 'lastGraduationDay', 'lastBlameShiftDay', 'lastHighPeaceVisitorDay', 'lastSeasonId', 'graduation', 'lastHighPeaceVisitorId'])
    assert.deepEqual(t[k], s[k], k);
});

test('10. รหัส RR2 เก่าที่ไม่มีแท็ก 53–59 ถอดได้และผ่าน migrateSaveV13', () => {
  const s = wideGame(12); fill(s, 2); s.day = 9;
  for (const k of ['outage', 'season', 'tenantDays', 'leaseCooldown', 'lastOutageDay', 'lastGraduationDay', 'lastBlameShiftDay', 'lastHighPeaceVisitorDay', 'lastSeasonId', 'graduation', 'lastHighPeaceVisitorId']) delete s[k];
  const code = exportSaveCode(s);
  let t; assert.doesNotThrow(() => { const back = importSaveCode(code, E); t = back.state || back.s || back; });
  assert.ok(t && t.day === 9);
  assert.doesNotThrow(() => E.migrateSaveV13(t));
  assert.equal(t.outage, null); assert.equal(t.season, null); assert.equal(typeof t.tenantDays, 'object');
});

test('11. บทเสริมจากทีมเนื้อเรื่องต่อเข้าเกม: บทลา ผลบอกลา ข่าวซ่อม แขกหอสงบ', () => {
  const s = wideGame(21); const [a] = fill(s, 3); s.day = 15; s.phase = 'morning';
  s.graduation = { id: a, room: E.roomOf(s, a).id };
  assert.ok(E.gradLine(s).length > 5, 'ไม่มีบทลารายตัว');
  const r = E.graduate(s, true); assert.match(r.line, new RegExp(E.T[a].name));
  s.outage = { id: 'cctv_hallway', room: null, cost: 800, daysLeft: 2 };
  assert.doesNotMatch(E.repairOutage(s).line, /^ซ่อมเรียบร้อย/);
  assert.match(E.V.viral_review.entryLine.th, /“/);
});
