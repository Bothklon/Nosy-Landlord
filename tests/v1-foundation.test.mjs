// V.1 ชุดใหญ่ ช่วง 1: ตรวจซองตัวละคร 22+13, ฐานแบต, 42 วัน, 15 ห้อง + 404 สุ่ม, ชั้นรับรองแยกขาย, เฟอร์นิเจอร์ 11 ชิ้น, ย้าย/สลับห้อง, ห้องดูจน, และแปลงเซฟ v4->v5
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { E, data } from '../tools/load.mjs';
import { createEngine, SAVE_VERSION, FURN_SLOTS } from '../src/engine.js';
import { loadCharacterEnvelopes, validateEnvelope } from '../src/characters.js';
import { exportSaveCode, exportSaveCodeV1, importSaveCode, packLocalSave, unpackLocalSave, sanityCheck } from '../src/save.js';

const readText = rel => fs.readFileSync(new URL('../' + rel, import.meta.url), 'utf8');
const readJson = rel => JSON.parse(readText(rel));

test('ซองตัวละคร V.1: 29 ตัวเข้าห้อง active + 7 แขก active + 2 เทมเพลต ครบทุกช่องและผ่าน validateEnvelope', async () => {
  const res = await loadCharacterEnvelopes(f => readJson('data/characters/' + f), { includePlanned: true });
  assert.equal(res.list.length, 35);
  assert.equal(res.visitors.length, 8);
  assert.equal(res.planned.length, 0);
  for (const c of [...res.list, ...res.visitors]) {
    assert.deepEqual(validateEnvelope(c), [], c.id);
    assert.equal(c.status, 'active', c.id);
  }
  // ตรวจชื่อ 13 ตัวใหม่ V.1 ที่เลื่อนขึ้น active ครบ (6 เข้าห้อง + 7 แขก)
  const roomIds = new Set(res.list.map(c => c.id));
  for (const id of ['pa_somsri', 'chang_tum', 'noo_na', 'sia_peng', 'lung_sak', 'madam_chaba', 'nong_cha']) {
    assert.ok(roomIds.has(id) && E.T[id], 'missing active room tenant ' + id);
  }
  const visIds = new Set(res.visitors.map(c => c.id));
  for (const id of ['lung_chai', 'khun_rin', 'phi_jack', 'coach_ken', 'jae_pook', 'rider_pub', 'pa_muay', 'hia_tom']) {
    assert.ok(visIds.has(id) && E.V[id], 'missing active visitor ' + id);
  }
  // ตรวจว่าทุกแขกใน E.V มีทางออกฟรีเมื่อเงิน ฿0 (ไม่เกิด soft-lock)
  for (const [vid, v] of Object.entries(E.V)) {
    assert.ok(v.choices.some(ch => (ch.effects?.cash || 0) >= 0 && !ch.requires), 'visitor soft-lock at 0 cash: ' + vid);
  }
  // เทมเพลตพร้อมใช้และมีช่องเสียง lifeSfx / caseSfx
  const rt = readJson('data/characters/_template.room.json');
  const vt = readJson('data/characters/_template.visitor.json');
  assert.ok(rt.audio && 'lifeSfx' in rt.audio && 'caseSfx' in rt.audio);
  assert.ok(vt.audio && 'entrySfx' in vt.audio);
  // ตัวเข้าห้องทุกตัวมี lifeSfx และแขกทุกตัวมี entrySfx
  for (const c of res.list) assert.ok(c.audio?.lifeSfx, 'missing lifeSfx ' + c.id);
  for (const c of res.visitors) assert.ok(c.audio?.entrySfx, 'missing entrySfx ' + c.id);
  // กัน Soft-lock: สุ่มผู้สมัครแต่ละวันต้องมีสายธรรมดา (minRoomGrade === 0) อย่างน้อย 1 คนเสมอ และห้ามย้ายตอนมีเคสค้าง
  for (let seed = 1; seed <= 30; seed++) {
    const s = E.newGame('ตรวจสุ่ม', seed);
    s.day = 30; E.endDay({ ...s, phase: 'evening', incidents: [], visitor: null, bill: null });
    assert.ok(s.applicants.some(id => (E.T[id]?.roomPrefs?.minRoomGrade || 0) === 0), 'no normal applicant seed ' + seed);
  }
  const mv = E.newGame('ตรวจย้าย', 9); mv.cash = 9999;
  E.room(mv, '101').tenantId = 'dr_ton'; E.info(mv, 'dr_ton').joined = 1;
  mv.incidents = [{ source: 'dr_ton', victim: 'dr_ton', channel: 'noise', severity: 1, combo: null, tpl: null, done: null }];
  assert.equal(E.moveTenant(mv, '101', '102').ok, false, 'should block move with pending incident');
  mv.incidents = [];
  assert.ok(E.moveTenant(mv, '101', '102').ok);
  assert.equal(mv.stats.moves, 1);
  // ป้อมยาม queue chat_29_guard_booth_installed ไม่โดน chat_30 ทับ
  const gb = E.newGame('ป้อมยาม', 11); gb.cash = 99999;
  assert.ok(E.buyB(gb, 'guard_booth').ok);
  assert.ok(gb.queue.includes('chat_29_guard_booth_installed'));
});

test('เกมหลัก 42 วัน (6 สัปดาห์) + ข่าวเช้าน้ำไฟวันที่ 6 + Data-driven event rule', () => {
  assert.equal(E.B.days, 42);
  assert.equal(E.arc.weeks.length, 6);

  // วันที่ 28 ยังไม่จบเกม ต้องครบวันที่ 42 ถึงชนะ
  const s = E.newGame('หอทดสอบ', 5);
  s.day = 28; s.phase = 'evening'; s.incidents = []; s.visitor = null; s.bill = null;
  E.endDay(s);
  assert.equal(s.result, null);
  assert.equal(s.day, 29);
  assert.ok(s.news.some(n => n.includes('สัปดาห์ที่ 5')));

  s.day = 42; s.phase = 'evening'; s.incidents = []; s.visitor = null; s.bill = null;
  E.endDay(s);
  assert.equal(s.result, 'win');

  // ข่าวเช้าน้ำไฟวันที่ 6 (AB-โค้ด)
  const u = E.newGame('หอน้ำไฟ', 7);
  E.room(u, '101').tenantId = 'beam'; E.info(u, 'beam').joined = 1;
  u.day = 5; u.phase = 'evening'; u.incidents = []; u.visitor = null; u.bill = null;
  E.endDay(u);
  assert.equal(u.day, 6);
  assert.ok(u.lastUtilHint && u.lastUtilHint.roomId === '101' && u.lastUtilHint.tenantId === 'beam');
  assert.ok(u.news.some(n => n.includes('ข่าวเช้าน้ำไฟ:') && n.includes('101')));

  // Data-driven visitor rule ทำงานจริงโดยไม่ต้องแก้ engine.js
  const customEvents = {
    ...data.events,
    uninvitedVisitors: [
      ...data.events.uninvitedVisitors,
      {
        id: 'visitor_test_w5',
        name: { th: 'อีเวนต์ทดสอบสัปดาห์ 5', en: 'Test W5' },
        rule: { exactDay: 30, cooldown: 7, buildingWide: true },
        entryLine: { th: 'ทดสอบอีเวนต์วันที่ 30', en: 'Test' },
        choices: [{ id: 'ok', label: { th: 'ตกลง', en: 'OK' }, effects: { cash: 0, peace: 2 } }],
      },
    ],
  };
  const E2 = createEngine({ ...data, events: customEvents });
  const evs = E2.newGame('หออีเวนต์', 3);
  evs.day = 30; evs.heat = 10; evs.peace = 80;
  E2.toEvening(evs);
  assert.equal(evs.visitor, 'test_w5');
});

test('ตึก 5 ชั้น 15 ห้อง + สุ่มตำแหน่ง 404 ซ้าย/กลาง/ขวาคงที่ทั้งเกม + ปลด 404 ใน 1-2 คืน', () => {
  // สุ่มออกครบทั้ง 3 ตำแหน่ง (1=ซ้าย, 2=กลาง, 3=ขวา) และเพื่อนบ้านสมมาตรทุกผัง
  const seenPos = new Set();
  const opp = { left: 'right', right: 'left', up: 'down', down: 'up' };
  for (let seed = 1; seed <= 40; seed++) {
    const s = E.newGame('ตึก5ชั้น', seed);
    seenPos.add(s.pos404);
    assert.equal(s.rooms.length, 36);
    const nb = E.neighborsOf(s);
    for (const a in nb) for (const d in nb[a]) assert.equal(nb[nb[a][d]][opp[d]], a);
    const col404 = E.layoutOf(s)['404'].col;
    assert.equal(col404, s.pos404);
  }
  assert.deepEqual([...seenPos].sort(), [1, 2, 3]);

  // ซื้อชั้น 4 -> 2 ห้องปกติเปิดทันที ส่วน 404 เปิดอัตโนมัติใน 1-2 คืน และซื้อชั้น 5 ต่อได้ไม่ต้องรอ 404
  const s = E.newGame('ตึก5ชั้น', 10);
  s.cash = 100000;
  assert.ok(E.buyB(s, 'floor_3').ok);
  const b4 = E.buyB(s, 'floor_4');
  assert.ok(b4.ok);
  assert.ok(b4.unlock404Day === s.day + 1 || b4.unlock404Day === s.day + 2);
  const f4Normal = s.rooms.filter(r => E.layoutOf(s)[r.id].floor === 4 && r.id !== '404' && !E.layoutOf(s)[r.id].wing);
  assert.equal(f4Normal.length, 2);
  for (const r of f4Normal) assert.equal(E.isOpen(s, r.id), true);
  assert.equal(E.isOpen(s, '404'), false);
  // ชั้น 5 ซื้อต่อจากชั้น 4 ได้เลยไม่ติดล็อกรอ 404
  assert.ok(E.buyB(s, 'floor_5').ok);
  assert.equal(E.isOpen(s, '501'), true);
  // ข้ามไปวันปลด 404 -> 404 เปิดเองและตำแหน่ง pos404 ยังคงที่
  const origPos = s.pos404;
  while (!E.isOpen(s, '404') && s.day < 5) {
    s.phase = 'evening'; s.incidents = []; s.visitor = null; s.bill = null;
    E.endDay(s);
  }
  assert.equal(E.isOpen(s, '404'), true);
  assert.equal(s.pos404, origPos);
});

test('ชั้นรับรองแยกขาย parcel_booth กับ guard_booth และทำงานแยกกันจริง', () => {
  assert.equal(E.U.parcel_booth.lobbySlot, 'parcel');
  assert.equal(E.U.guard_booth.lobbySlot, 'guard');
  assert.equal(E.U.coin_washer.lobbySlot, 'laundry');
  const s = E.newGame('หอรับรอง', 1); s.cash = 50000; s.heat = 40; s.peace = 50;
  assert.ok(E.buyB(s, 'guard_booth').ok);
  assert.equal(E.has(s, 'parcel_booth'), false);
  s.phase = 'evening'; s.incidents = []; s.visitor = null; s.bill = null;
  E.endDay(s);
  assert.equal(s.peace, 55); // +3 daily +2 guard_booth
  assert.equal(s.heat, 37); // -2 dailyCool -1 guard_booth
});

test('แยก 2 หมวดอัปเกรดห้อง + เฟอร์นิเจอร์ 11 ชิ้น 4 ช่อง (ซื้อทับคืนเงิน 50% ไม่มีคลัง) + เกรดห้อง + ห้องดูจน + ย้าย/สลับห้อง', () => {
  const def = Object.values(E.U).filter(u => u.cat === 'room' && u.subcat === 'defense');
  const comf = Object.values(E.U).filter(u => u.cat === 'room' && u.subcat === 'comfort');
  assert.equal(def.length, 5);
  assert.equal(comf.length, 2);
  assert.equal(Object.keys(E.F).length, 27);
  assert.deepEqual(FURN_SLOTS, ['bed', 'ac', 'desk', 'decor', 'sofa', 'kitchen']);

  const s = E.newGame('หอเฟอร์', 3); s.cash = 50000;
  assert.equal(E.roomGrade(E.room(s, '101')), 0);
  // ซื้อเตียงไม้ (1400) -> ซื้อทับด้วยเตียงหรู (3600) ได้เงินคืน 50% = 700 จ่ายสุทธิ 2900
  const c0 = s.cash;
  const f1 = E.buyFurn(s, '101', 'bed_wood');
  assert.ok(f1.ok && f1.refund === 0 && f1.netCost === 1400);
  const f2 = E.buyFurn(s, '101', 'bed_luxury');
  assert.ok(f2.ok && f2.replaced === 'bed_wood' && f2.refund === 700 && f2.netCost === 2900);
  assert.equal(s.cash, c0 - 1400 - 2900);
  // แต่งครบเกรดหรู (gradeScore >= 5)
  assert.ok(E.buyFurn(s, '101', 'wall_luxury').ok);
  assert.ok(E.buyFurn(s, '101', 'desk_wood').ok);
  assert.equal(E.roomGrade(E.room(s, '101')), 2);

  // ห้อง 404 ห้ามทาสีผนังทับ แต่ใส่หิ้งสายมูได้
  E.buyB(s, 'floor_3'); E.buyB(s, 'attic_404');
  assert.equal(E.buyFurn(s, '404', 'wall_luxury').ok, false);
  assert.ok(E.buyFurn(s, '404', 'decor_shrine').ok);

  // กติกาห้องดูจน (AR): รับคุณหนูแพรเข้าห้องโล่ง 102 ได้ แต่เตือน+บ่น และอารมณ์ร่วงใน endDay
  s.applicants = ['prae', 'dr_ton'];
  const acc = E.accept(s, 'prae', '102');
  assert.ok(acc.ok && acc.warning?.warn);
  const mood0 = E.info(s, 'prae').mood;
  s.phase = 'evening'; s.incidents = []; s.visitor = null; s.bill = null;
  E.endDay(s);
  assert.ok(E.info(s, 'prae').mood < mood0);

  // ย้ายคุณหนูแพรไปห้องหรู 101 (ห้องว่าง เสีย ฿400) -> เฟอร์นิเจอร์ติดห้อง 101 ถาวร + แพรอารมณ์ดีขึ้น + จ่าย 2 เท่า!
  const beforeMove = s.cash;
  const mv = E.moveTenant(s, '102', '101');
  assert.ok(mv.ok && mv.mode === 'empty' && mv.cost === E.B.move.emptyCost);
  assert.equal(s.cash, beforeMove - E.B.move.emptyCost);
  assert.equal(E.room(s, '101').tenantId, 'prae');
  assert.equal(E.room(s, '101').furn.bed, 'bed_luxury');
  assert.ok(E.rentOf(s, 'prae') > E.dayRent('prae') * 2);

  // สลับห้อง 2 คน (dr_ton <-> pa_toi) เสียแพงกว่า (฿900) และโดนบ่น
  E.room(s, '201').tenantId = 'dr_ton'; E.info(s, 'dr_ton').joined = 1;
  E.room(s, '202').tenantId = 'pa_toi'; E.info(s, 'pa_toi').joined = 1;
  const sw = E.moveTenant(s, '201', '202');
  assert.ok(sw.ok && sw.mode === 'swap' && sw.cost === E.B.move.swapCost && sw.complaints.length >= 2);
  assert.equal(E.room(s, '201').tenantId, 'pa_toi');
  assert.equal(E.room(s, '202').tenantId, 'dr_ton');

  // ตัวดื้อ (boss_k) ไม่ยอมย้าย/สลับห้องเด็ดขาด
  E.room(s, '203').tenantId = 'boss_k'; E.info(s, 'boss_k').joined = 1;
  assert.equal(E.moveTenant(s, '203', '103').ok, false);
  assert.equal(E.moveTenant(s, '201', '203').ok, false);
});

test('SAVE_VERSION 4 -> 5 migration + RR1. export/import ของ v0.7.3 ใช้ได้ครบ', () => {
  assert.equal(SAVE_VERSION, 6);
  // จำลองเซฟจริงจาก v0.7.3 (saveVersion 4, 10 ห้อง, ซื้อ attic_404 และ parcel_booth ไว้แล้ว)
  const v4 = {
    saveVersion: 4,
    seed: 12345,
    dormName: 'หอเก่า v073',
    day: 18,
    phase: 'morning',
    cash: 14200,
    peace: 72,
    heat: 25,
    rooms: ['201', '202', '203', '101', '102', '103', '301', '302', '303', '404'].map(id => ({
      id,
      tenantId: id === '101' ? 'pa_toi' : id === '404' ? 'ghost_404' : null,
      upgrades: id === '101' ? ['vent'] : [],
      broken: 0,
    })),
    building: ['floor_3', 'attic_404', 'parcel_booth'],
    queue: [],
    visitor: null,
    bill: null,
    cut: null,
    vcool: {},
    endless: false,
    weekFines: 0,
    people: {
      pa_toi: { mood: 80, joined: 1, known: true, reading: null, asked: [] },
      ghost_404: { mood: 75, joined: 15, known: true, reading: null, asked: [] },
    },
    gone: [],
    followUps: [],
    owed: [],
    pageRisk: 0,
    fuSeq: 0,
    arcs: {},
    rel: {},
    taleDay: -99,
    applicants: ['dr_ton'],
    notice: null,
    asksLeft: 2,
    oracleUsed: false,
    charm: null,
    freeIgnore: true,
    peeped: false,
    blamed: false,
    evicted: false,
    incidents: [],
    chat: [],
    seen: [],
    news: [],
    result: null,
    stats: { fines: 2, stirs: 1, combos: [], rent: 12000, paid: 2, visitors: 1 },
  };

  // 1) โหลดผ่าน unpackLocalSave (ทั้งแบบ JSON ดิบ v0.7.2 และแบบมีลายเซ็น v0.7.3)
  const u1 = unpackLocalSave(JSON.stringify(v4), E);
  assert.equal(u1.ok, true);
  assert.equal(u1.tampered, false);
  const st = u1.state;
  assert.equal(st.saveVersion, 6);
  assert.equal(st.pos404, 2); // เซฟเก่าคง 404 ช่องกลาง
  assert.equal(st.rooms.length, 36);
  assert.equal(st.open404, true);
  assert.ok(st.building.includes('floor_4'), 'เคยซื้อ 404 ต้องปลดชั้น 4 ฟรี');
  assert.ok(st.building.includes('parcel_booth') && st.building.includes('guard_booth'), 'เคยซื้อชุดรวมต้องได้ทั้ง parcel_booth และ guard_booth');
  assert.equal(E.room(st, '404').tenantId, 'ghost_404');
  assert.deepEqual(E.room(st, '101').furn, { bed: null, ac: null, desk: null, decor: null, sofa: null, kitchen: null });

  // 2) รหัสเก่า RR1. (v0.7.3) และรหัสใหม่ RR2. ที่สร้างจากเซฟ v4 ต้อง import เข้า V.1 ได้สมบูรณ์ทั้งคู่
  const codeV4RR1 = exportSaveCodeV1(v4, { almanac: ['pa_toi', 'ghost_404'], postcards: ['title_survivor'] });
  assert.ok(codeV4RR1.startsWith('RR1.'));
  const imp1 = importSaveCode(codeV4RR1, E);
  assert.equal(imp1.ok, true);
  assert.equal(imp1.format, 'RR1');
  assert.equal(imp1.state.saveVersion, 6);
  assert.equal(imp1.state.rooms.length, 36);
  assert.equal(imp1.state.pos404, 2);
  assert.ok(imp1.state.building.includes('floor_4') && imp1.state.building.includes('guard_booth'));

  const codeV4RR2 = exportSaveCode(v4, { almanac: ['pa_toi', 'ghost_404'], postcards: ['title_survivor'] });
  assert.ok(codeV4RR2.startsWith('RR2.'));
  assert.ok(codeV4RR2.length < codeV4RR1.length);
  const imp2 = importSaveCode(codeV4RR2, E);
  assert.equal(imp2.ok, true);
  assert.equal(imp2.format, 'RR2');
  assert.deepEqual(imp2.state, imp1.state);
  assert.deepEqual(imp2.almanac, ['pa_toi', 'ghost_404']);
  assert.deepEqual(imp2.postcards, ['title_survivor']);

  // 3) sanityCheck ปฏิเสธ pos404 หรือ furn ที่ผิดรูป
  const bad1 = structuredClone(st); bad1.pos404 = 9;
  assert.equal(sanityCheck(bad1), false);
  const bad2 = structuredClone(st); bad2.rooms[0].furn.bed = 123;
  assert.equal(sanityCheck(bad2), false);
});

test('ฐานประหยัดแบตและกฎแบรนด์: ไม่มี feTurbulence ไม่มี filter:brightness ไม่มี Rent & Rumors ในส่วนที่ผู้เล่นเห็น', () => {
  const html = readText('index.html');
  assert.ok(!html.includes('feTurbulence'), 'ต้องไม่มี feTurbulence');
  assert.ok(html.includes('Nosy Landlord') && html.includes('og:image'));
  assert.ok(!/Rent\s*&\s*Rumors/i.test(html));

  const paper = readText('src/paper.css');
  assert.ok(!paper.includes('filter:brightness'), 'ต้องไม่ใช้ filter:brightness บนฉาก');
  assert.ok(paper.includes('.scene.overview'));

  const ui = readText('src/ui.js');
  assert.ok(!/Rent\s*&\s*Rumors|Rent\s*&amp;\s*Rumors/i.test(ui), 'ui.js ต้องไม่แสดงชื่อ Rent & Rumors');
  assert.ok(ui.includes("KEY = 'rentrumors.save.v2'"), 'ต้องคง localStorage key เดิม');

  const arcTxt = readText('data/storyArc_28days.json');
  assert.ok(!/Rent\s*&\s*Rumors/i.test(arcTxt), 'storyArc ต้องไม่แสดงชื่อ Rent & Rumors');
  const cardsTxt = readText('src/art_m3_cards.js');
  assert.ok(!/Rent\s*&\s*Rumors|Rent\s*&amp;\s*Rumors/i.test(cardsTxt), 'art_m3_cards ต้องไม่แสดงชื่อ Rent & Rumors');
});

test('ช่วง 1: ปีกห้อง 4-6 ซื้อเพิ่มทีละชั้น เพื่อนบ้าน 4 ทิศต่อกัน และเซฟ v5 แปลงเป็น 30 ห้อง', () => {
  const s = E.newGame('ปีกใหม่', 7);
  assert.equal(s.rooms.filter(r => E.isOpen(s, r.id)).length, 6);
  assert.equal(E.isOpen(s, '104'), false);
  s.cash = 200000;
  assert.equal(E.buyB(s, 'wing_2').ok, false); // ต้องมีปีกชั้น 1 ก่อน
  assert.ok(E.buyB(s, 'wing_1').ok);
  for (const id of ['104', '105', '106']) assert.equal(E.isOpen(s, id), true);
  assert.equal(E.neighborsOf(s)['103'].right, '104');
  assert.equal(E.neighborsOf(s)['104'].up, '204');
  assert.ok(E.buyB(s, 'wing_2').ok);
  assert.equal(E.buyB(s, 'wing_3').ok, false); // ต้องมีชั้น 3 ก่อน
  assert.ok(E.buyB(s, 'floor_3').ok && E.buyB(s, 'wing_3').ok && E.buyB(s, 'floor_4').ok && E.buyB(s, 'wing_4').ok);
  assert.equal(E.isOpen(s, '405'), true);
  const c3 = Object.values(E.layoutOf(s)).find(L => L.floor === 4 && L.col === 3).id;
  assert.equal(E.neighborsOf(s)[c3].right, '405');
  const old = JSON.parse(JSON.stringify(E.newGame('เซฟเก่า', 9)));
  old.saveVersion = 5; old.rooms = old.rooms.filter(r => !E.layoutOf(old)[r.id].wing);
  old.rooms[0].tenantId = 'ek';
  const back = E.load(JSON.stringify(old));
  assert.ok(back);
  assert.equal(back.saveVersion, 6);
  assert.equal(back.rooms.length, 36);
  assert.equal(back.rooms[0].tenantId, 'ek');
});

test('ช่วง 2: ทุบรวมห้องว่างติดกัน ค่าทุบ 5,000 ห้าม 404 ค่าเช่า x2.5 เพื่อนบ้านรวมกัน และเซฟโหลดกลับได้', () => {
  const s = E.newGame('ทุบรวม', 11);
  s.cash = 100000; s.phase = 'morning';
  assert.ok(E.buyB(s, 'wing_1').ok);
  assert.deepEqual(E.mergeTargets(s, '102').sort(), ['101', '103']);
  assert.equal(E.mergeRooms(s, '101', '201').ok, false); // ข้ามชั้นไม่ได้
  assert.equal(E.mergeRooms(s, '101', '103').ok, false); // ไม่ติดกัน
  E.room(s, '101').tenantId = 'ek';
  assert.equal(E.mergeRooms(s, '101', '102').ok, false); // ห้องมีคน
  E.room(s, '101').tenantId = null;
  const cash = s.cash, x = E.mergeRooms(s, '103', '102');
  assert.ok(x.ok); assert.equal(x.host, '102'); assert.equal(s.cash, cash - 5000);
  assert.equal(E.isOpen(s, '103'), false); assert.equal(E.room(s, '102').big, '103');
  assert.deepEqual(E.mergeTargets(s, '102'), []); // รวมซ้ำไม่ได้
  const nb = E.neighborsOf(s);
  assert.equal(nb['102'].left, '101'); assert.equal(nb['102'].right, '104'); assert.equal(nb['104'].left, '102'); assert.equal(nb['101'].right, '102');
  assert.equal(nb['103'], undefined);
  s.applicants = ['ek'];
  assert.equal(E.accept(s, 'ek', '103').ok, false);
  assert.ok(E.accept(s, 'ek', '102').ok);
  const big = E.rentOf(s, 'ek'); E.room(s, '102').big = undefined; const small = E.rentOf(s, 'ek'); E.room(s, '102').big = '103';
  assert.ok(Math.abs(big - small * 2.5) <= 10, big + ' vs ' + small);
  s.open404 = true; s.building.push('floor_3', 'floor_4');
  const c404 = Object.values(E.layoutOf(s)).find(L => L.id === '404');
  assert.deepEqual(E.mergeTargets(s, '404'), []);
  for (const id of Object.values(E.neighborsOf(s)['404'] || {})) assert.ok(!E.mergeTargets(s, id).includes('404'));
  assert.ok(c404);
  const back = E.load(JSON.stringify(s));
  assert.ok(back); assert.equal(back.rooms.find(r => r.id === '102').big, '103');
  assert.equal(E.isOpen(back, '103'), false);
});

test('ช่วง 3: เฟอร์ 6 ช่อง มุมโซฟา/ครัวเฉพาะห้องใหญ่ ซื้อทับคืน 50% เซฟเก่าได้ช่องว่าง และทุบรวมคืนเงินของห้องขวา 50%', () => {
  const s = E.newGame('หกช่อง', 13);
  s.cash = 100000; s.phase = 'morning';
  assert.equal(E.F.sofa_corner.slot, 'sofa'); assert.equal(E.F.kitchen_corner.slot, 'kitchen');
  assert.equal(E.room(s, '101').furn.sofa, null);
  assert.equal(E.buyFurn(s, '101', 'sofa_corner').ok, false); // ห้องธรรมดาซื้อไม่ได้
  E.room(s, '102').furn.bed = 'bed_wood'; E.room(s, '102').upgrades.push('sound1');
  const exp = Math.round((E.F.bed_wood.cost + E.U.sound1.cost) * 0.5);
  assert.equal(E.mergeRefund(s, '101', '102'), exp);
  const c0 = s.cash, x = E.mergeRooms(s, '101', '102');
  assert.ok(x.ok); assert.equal(x.refund, exp); assert.equal(s.cash, c0 - 5000 + exp);
  assert.equal(E.room(s, '102').furn.bed, null); assert.deepEqual(E.room(s, '102').upgrades, []);
  const g0 = E.roomGradeScore(E.room(s, '101'));
  assert.ok(E.buyFurn(s, '101', 'sofa_corner').ok && E.buyFurn(s, '101', 'kitchen_corner').ok);
  assert.equal(E.roomGradeScore(E.room(s, '101')), g0 + 5); // 2+2 และโบนัสครบคู่ +1
  assert.equal(E.roomGrade(E.room(s, '101')), 2);
  const old = JSON.parse(JSON.stringify(E.newGame('เซฟ 4 ช่อง', 3)));
  for (const r of old.rooms) { delete r.furn.sofa; delete r.furn.kitchen; }
  old.rooms[0].furn.bed = 'bed_wood';
  const back = E.load(JSON.stringify(old));
  assert.ok(back); assert.equal(back.saveVersion, 6);
  assert.equal(back.rooms[0].furn.bed, 'bed_wood'); assert.equal(back.rooms[0].furn.sofa, null); assert.equal(back.rooms[0].furn.kitchen, null);
  const re = E.load(JSON.stringify(s));
  assert.equal(re.rooms.find(r => r.id === '101').furn.kitchen, 'kitchen_corner');
});

test('วิศวกร: ต่อชั้น/ปีก/ดาดฟ้าลด 20% เมื่ออยู่ในหอ', async () => {
  const s = E.newGame('หอวิศวกร', 4);
  const uid = Object.keys(E.U).find(k => /^(floor_|wing_)/.test(k));
  const full = E.U[uid].cost;
  assert.equal(E.buildCost(s, uid), full);
  const r = s.rooms.find(r => !r.tenantId && !r.part); r.tenantId = 'engineer';
  assert.equal(E.buildCost(s, uid), Math.round(full * 0.8 / 100) * 100);
  assert.equal(E.buildCost(s, 'rooftop'), Math.round(E.U.rooftop.cost * 0.8 / 100) * 100);
});

test('v1.4.0: ชั้น 6 (601-606 +15% rent) + ดาดฟ้า + พร็อพ 3 ชิ้น + บัฟหมอดู + bankrupt + เซฟเก่า v1.3.2', () => {
  const s = E.newGame('ตึกหกชั้น', 42);
  s.cash = 500000;
  // prereq chain: floor_3 -> floor_4 -> floor_5 -> floor_6 -> wing_6 & rooftop -> 3 props
  assert.equal(E.buyB(s, 'floor_6').ok, false);
  assert.ok(E.buyB(s, 'floor_3').ok && E.buyB(s, 'floor_4').ok && E.buyB(s, 'floor_5').ok);
  assert.equal(E.buyB(s, 'wing_6').ok, false);
  assert.equal(E.buyB(s, 'rooftop').ok, false);
  assert.ok(E.buyB(s, 'floor_6').ok);
  for (const id of ['601', '602', '603']) assert.equal(E.isOpen(s, id), true);
  assert.equal(E.isOpen(s, '604'), false);
  assert.ok(E.buyB(s, 'wing_6').ok);
  for (const id of ['604', '605', '606']) assert.equal(E.isOpen(s, id), true);

  // adjacency แนวตั้ง 501<->601 และแนวนอน 601<->602<->603<->604
  const nb = E.neighborsOf(s);
  assert.equal(nb['501'].up, '601');
  assert.equal(nb['601'].down, '501');
  assert.equal(nb['502'].up, '602');
  assert.equal(nb['503'].up, '603');
  assert.equal(nb['601'].right, '602');
  assert.equal(nb['602'].right, '603');
  assert.equal(nb['603'].right, '604');

  // โบนัสค่าเช่าชั้น 6 +15%
  E.room(s, '101').tenantId = 'dr_ton';
  const rentF1 = E.rentOf(s, 'dr_ton');
  E.room(s, '101').tenantId = null;
  E.room(s, '601').tenantId = 'dr_ton';
  const rentF6 = E.rentOf(s, 'dr_ton');
  assert.ok(rentF6 > rentF1, `ชั้น 6 ควรได้ค่าเช่าสูงกว่าชั้น 1 (${rentF6} vs ${rentF1})`);

  // ดาดฟ้า + พร็อพ 3 ชิ้น + crowdDrag
  assert.equal(E.crowdDrag(15, false), -3);
  assert.equal(E.crowdDrag(15, true), -1);
  assert.equal(E.buyB(s, 'rooftop_xmas_tree').ok, false);
  assert.ok(E.buyB(s, 'rooftop').ok);
  assert.ok(E.buyB(s, 'rooftop_xmas_tree').ok);
  assert.ok(E.buyB(s, 'rooftop_cocoa_stall').ok);
  assert.ok(E.buyB(s, 'rooftop_stage_lights').ok);
  assert.ok(E.buyB(s, 'oracle_stall_upgrade').ok);

  // ทดสอบผลคืนเดียว: ซุ้มหมอดู (+390, -1 heat), โกโก้ (+600, mood +1), ต้นสน (-1 heat)
  E.info(s, 'dr_ton').mood = 50;
  s.heat = 30;
  const cashBefore = s.cash;
  s.phase = 'evening'; s.incidents = []; s.visitor = null; s.bill = null;
  assert.ok(E.endDay(s).ok);
  assert.ok(s.cash >= cashBefore + rentF6 + 390 + 600, 'รายได้ซุ้มหมอดู +390 และโกโก้ +600 ต้องเข้า');
  assert.ok(s.heat <= 30 - (E.B.dailyCool + 1 + 1), 'ต้นสนและซุ้มหมอดูต้องช่วยลดเพ่งเล็งเพิ่ม');

  // ทดสอบแพ้ bankrupt เมื่อค้างค่าน้ำไฟ 2 สัปดาห์ติด (idle exploit fix)
  const b = E.newGame('หอปล่อยร้าง', 100);
  b.cash = 0; b.day = 7; b.phase = 'evening'; b.incidents = []; b.visitor = null; b.bill = null;
  assert.ok(E.endDay(b).ok);
  assert.equal(b.utilUnpaidWeeks, 1);
  assert.notEqual(b.result, 'bankrupt', 'ค้างสัปดาห์แรกยังไม่แพ้');
  b.cash = 0; b.day = 14; b.phase = 'evening'; b.incidents = []; b.visitor = null; b.bill = null;
  assert.ok(E.endDay(b).ok);
  assert.equal(b.utilUnpaidWeeks, 2);
  assert.equal(b.result, 'bankrupt', 'ค้างค่าน้ำไฟ 2 สัปดาห์ติดต้องแพ้ bankrupt');

  // ทดสอบแพ้ bankrupt เมื่อเงินติดลบ 14 วันติด
  const b2 = E.newGame('หอติดลบ', 101);
  b2.cash = -100; b2.negCashDays = 13; b2.day = 15; b2.phase = 'evening'; b2.incidents = []; b2.visitor = null; b2.bill = null;
  assert.ok(E.endDay(b2).ok);
  assert.equal(b2.result, 'bankrupt');

  // ทดสอบ RR2. round-trip กับ utilUnpaidWeeks + negCashDays + เซฟ v1.3.2 เก่า (30 ห้อง ไม่มีฟิลด์ใหม่)
  const v132 = JSON.parse(JSON.stringify(E.newGame('เซฟ132', 77)));
  v132.rooms = v132.rooms.slice(0, 30);
  delete v132.utilUnpaidWeeks; delete v132.negCashDays;
  const loaded132 = E.load(JSON.stringify(v132));
  assert.ok(loaded132);
  assert.equal(loaded132.rooms.length, 36);
  assert.equal(loaded132.utilUnpaidWeeks, 0);
  assert.equal(loaded132.negCashDays, 0);

  s.utilUnpaidWeeks = 1;
  const rr2 = exportSaveCode(s);
  const imp = importSaveCode(rr2, E);
  assert.equal(imp.ok, true);
  assert.equal(imp.state.utilUnpaidWeeks, 1);
  assert.ok(imp.state.building.includes('floor_6') && imp.state.building.includes('rooftop'));
  assert.equal(sanityCheck(imp.state), true);
});
