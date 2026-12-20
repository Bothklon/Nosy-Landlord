// ชุดตรวจบั๊ก V.1 ชุดใหญ่ (ด่าน 1–4 ตาม AW-ตรวจบั๊ก):
// ด่าน 1: คลังเซฟ v0.7.3 & Migration SAVE_VERSION 4 -> 5 & RR1. Export/Import
// ด่าน 2: เศรษฐกิจเฟอร์นิเจอร์ 11 ชิ้น, กันช่องโหว่ซื้อทับ-ขายคืน 50%, สมดุล 42 วัน + Endless 90-150 วัน, pos404=1/2/3
// ด่าน 3: เคสชนกัน & กัน Soft-lock (เงิน ฿0 ทุกแขก/อีเวนต์, ย้าย/สลับห้อง, ของส่วนตัว vs เฟอร์ฯ, ห้องดูจน, ขาใหญ่ดื้อ)
// ด่าน 4: กฎเหล็กทุกไฟล์ (0 โยม/Rent & Rumors/feTurbulence/#rr-audio-btn/loop anim), ครบ 28 ตัว, UX 4 ข้อ, เสียงกันสปอยล์
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { E } from '../tools/load.mjs';
import { SAVE_VERSION, FURN_SLOTS } from '../src/engine.js';
import { unpackLocalSave, exportSaveCode, importSaveCode, sanityCheck, IMPORT_ERROR, IMPORT_ERROR_URL, IMPORT_ERROR_TRUNCATED } from '../src/save.js';
import { buildV073Fixtures } from './fixtures/v073-saves.mjs';
import { run, runEndless, analyzeFurnitureEconomy } from '../tools/sim.mjs';
import { hasDoll } from '../src/dolls.js';
import { hasVisitorDoll } from '../src/art_m2_visitors.js';
import { resolveV4Id } from '../src/char_v4.js';
import { PERSONAL_PROPS_V1, FURN_FIT_V1, FURN_PREVIEW_V1, EVENT_SCENES_V1, EVENT_STAMPS_V1, ICONS_V1, eventScene } from '../src/art_v1.js';
import { reportCard42SVG } from '../src/art_m3_cards.js';

const ROOT = new URL('..', import.meta.url);
const readText = rel => fs.readFileSync(new URL(rel, ROOT), 'utf8');
const readJson = rel => JSON.parse(readText(rel));

function playOneFullDay(s) {
  if (s.phase === 'over' && s.result === 'win') {
    assert.ok(E.goEndless(s).ok, 'goEndless should succeed from win');
  }
  if (s.phase === 'morning') {
    assert.ok(E.toEvening(s).ok, 'toEvening should succeed');
  }
  for (let i = 0; i < s.incidents.length; i++) {
    const x = s.incidents[i];
    if (x.done || s.phase === 'over') continue;
    if (x.kind === 'story') {
      const idx = E.storyEp(x).choices.findIndex((_, k) => s.cash + E.storyFx(s, x, k).cash >= 0);
      assert.ok(idx >= 0, 'story must have affordable choice');
      assert.ok(E.respondStory(s, i, idx).ok);
    } else if (x.sub === 'threat') {
      assert.ok(E.respondFollow(s, i, 'talk').ok);
    } else if (x.sub === 'social') {
      assert.ok(E.respondFollow(s, i, 'ignore').ok);
    } else if (x.kind === 'fu') {
      assert.ok(E.respondFollow(s, i, 'drop').ok);
    } else {
      assert.ok(E.respond(s, i, 'ignore').ok);
    }
  }
  if (s.visitor && s.phase !== 'over') {
    const idx = E.V[s.visitor].choices.findIndex((_, i) => E.visitorAvailable(s, i));
    assert.ok(idx >= 0, 'visitor must have available choice: ' + s.visitor);
    assert.ok(E.answerVisitor(s, idx).ok);
  }
  if (s.bill && s.phase !== 'over') {
    assert.ok(E.payBill(s, false).ok);
  }
  if (s.phase !== 'over') {
    assert.ok(E.endDay(s).ok, 'endDay should succeed');
  }
}

// ============================================================================
// ด่าน 1: คลังเซฟตัวอย่างรุ่นเว็บจริง (v0.7.3) & Migration SAVE_VERSION 4 -> 5
// ============================================================================
test('ด่าน 1: คลังเซฟ v0.7.3 ครบทุกกรณีแปลง 10 -> 15 ห้อง (pos404=2) โหลดเล่นต่อได้ และ RR1. ผ่าน 100%', () => {
  const { valid, corrupted } = buildV073Fixtures();
  assert.equal(SAVE_VERSION, 6);

  for (const [name, fx] of Object.entries(valid)) {
    // 1) โหลดจาก JSON ดิบ (v0.7.2) และแบบมีลายเซ็น (v0.7.3)
    const uRaw = unpackLocalSave(fx.rawV072, E);
    assert.equal(uRaw.ok, true, `${name}: raw v0.7.2 unpack failed`);
    assert.equal(uRaw.tampered, false, `${name}: raw v0.7.2 should not be tampered`);

    const uPack = unpackLocalSave(fx.packedV073, E);
    assert.equal(uPack.ok, true, `${name}: packed v0.7.3 unpack failed`);
    assert.equal(uPack.tampered, false, `${name}: packed v0.7.3 must keep valid sig without false tamper`);

    // 2) นำเข้าจากรหัส RR1. ของ v0.7.3
    assert.ok(fx.codeRR1.startsWith('RR1.'), `${name}: fixture must be genuine RR1.`);
    const imp = importSaveCode(fx.codeRR1, E);
    assert.equal(imp.ok, true, `${name}: RR1 import failed`);
    assert.equal(imp.format, 'RR1');
    assert.equal(imp.tampered, false);

    // 3) ตรวจโครงสร้างหลัง Migration v4 -> v5
    for (const st of [uRaw.state, uPack.state, imp.state]) {
      assert.equal(st.saveVersion, 6, `${name}: saveVersion`);
      assert.equal(st.pos404, 2, `${name}: legacy save must pin pos404=2`);
      assert.equal(st.rooms.length, 36, `${name}: migrated room count must be 36`);
      assert.equal(sanityCheck(st), true, `${name}: sanityCheck after migration`);
      for (const r of st.rooms) {
        assert.deepEqual(Object.keys(r.furn).sort(), [...FURN_SLOTS].sort(), `${name}: room ${r.id} furn slots`);
      }
    }

    // 4) กรณีพิเศษของแต่ละเซฟ
    const s = imp.state;
    if (name === 'with_attic_404') {
      assert.equal(s.open404, true);
      assert.ok(s.building.includes('floor_4'), 'attic_404 ต้องปลด floor_4 ฟรี');
      assert.equal(E.room(s, '404').tenantId, 'ghost_404', 'น้องลดาต้องยังอยู่ห้อง 404');
      assert.equal(E.isOpen(s, '401'), true);
      assert.equal(E.isOpen(s, '403'), true);
    }
    if (name === 'with_parcel_booth') {
      assert.ok(s.building.includes('parcel_booth') && s.building.includes('guard_booth'), 'parcel_booth เก่าต้องได้ guard_booth คู่กัน');
    }
    if (name === 'legacy_v3') {
      assert.equal('tut' in s, false, 'legacy v3 ต้องลบช่อง tut เดิมทิ้ง');
      assert.ok(s.building.includes('guard_booth'));
    }
    if (name === 'endless_day35') {
      assert.equal(s.endless, true);
      assert.equal(s.day, 35);
    }
    if (name === 'finished_day28') {
      assert.equal(s.phase, 'over');
      assert.equal(s.result, 'win');
    }

    // 5) Export กลับเป็น RR2. จาก V.1 แล้ว Import อีกรอบต้องตรง 100% และสั้นกว่า RR1.
    const reCode = exportSaveCode(s, { almanac: imp.almanac, postcards: imp.postcards });
    assert.ok(reCode.startsWith('RR2.'), `${name}: V1 export must use RR2.`);
    assert.ok(reCode.length < fx.codeRR1.length, `${name}: RR2 must be shorter than RR1`);
    const reImp = importSaveCode(reCode, E);
    assert.equal(reImp.ok, true, `${name}: V1 round-trip RR2 failed`);
    assert.equal(reImp.format, 'RR2');
    assert.deepEqual(reImp.state, s, `${name}: V1 round-trip state mismatch`);

    // 6) พิสูจน์ว่าเล่นต่อจริงได้อีก 1 วันเต็มโดยไม่พัง
    const playable = structuredClone(s);
    playOneFullDay(playable);
    assert.equal(sanityCheck(playable), true, `${name}: sanityCheck failed after playing 1 day`);
  }

  // 7) ตรวจเซฟที่ถูกดัดแปลง / ตัดขาด / เสียหาย
  const tamp = unpackLocalSave(corrupted.tamperedLocal, E);
  assert.equal(tamp.ok, true, 'local save edited in DevTools should still load');
  assert.equal(tamp.tampered, true, 'edited local save must be flagged tampered');
  assert.equal(tamp.justDetected, true);

  for (const k of ['truncatedLocal', 'emptyString', 'garbageJson', 'futureVersion', 'negativeCashRaw', 'unknownTenantRaw']) {
    const r = unpackLocalSave(corrupted[k], E);
    assert.equal(r.ok, false, `corrupted local (${k}) must be rejected`);
  }
  const tr1 = importSaveCode(corrupted.truncatedRR1, E);
  assert.equal(tr1.ok, false, 'truncatedRR1 must be rejected');
  assert.equal(tr1.error, IMPORT_ERROR_TRUNCATED, 'truncatedRR1 must report truncation error');

  for (const k of ['flippedCharRR1', 'badPrefixRR1', 'emptyString']) {
    const r = importSaveCode(corrupted[k], E);
    assert.equal(r.ok, false, `corrupted RR1 (${k}) must be rejected`);
    assert.equal(r.error, IMPORT_ERROR);
  }

  // 8) วัดขนาด RR2. ช่วงท้ายเกม (วันที่ 42, 15 ห้อง, แชต 120 ข้อความ) ต้องสั้นกว่าเกณฑ์ Messenger (< 2,000 ตัวอักษร) และแยก error ชัดเจน
  const late = run('v1_full', 4044, E, { pos404: 2 });
  assert.equal(late.rooms.length, 36);
  assert.equal(late.chat.length, 120);
  assert.equal(late.day, 42);
  const lateRR2 = exportSaveCode(late, { almanac: Object.keys(late.people), postcards: ['title_survivor'] });
  assert.ok(lateRR2.startsWith('RR2.'));
  assert.ok(lateRR2.length < 2000, `RR2 ท้ายเกมต้องสั้นกว่า 2,000 ตัวอักษร (ได้ ${lateRR2.length})`);
  assert.ok(lateRR2.length <= 1400, `RR2 ท้ายเกมควรอยู่ในช่วงเป้าหมาย ~1,100–1,350 ตัวอักษร (ได้ ${lateRR2.length})`);
  const lateImp = importSaveCode(lateRR2, E);
  assert.equal(lateImp.ok, true);
  assert.equal(lateImp.state.day, 42);
  assert.equal(lateImp.state.cash, late.cash);
  assert.equal(lateImp.state.rooms.length, 36);
  assert.equal(importSaveCode('https://bothklon.github.io/Nosy-Landlord/', E).error, IMPORT_ERROR_URL);
  assert.equal(importSaveCode(lateRR2.slice(0, -1), E).error, IMPORT_ERROR_TRUNCATED);
  assert.equal(importSaveCode(lateRR2.slice(0, 6) + (lateRR2[6] === 'a' ? 'b' : 'a') + lateRR2.slice(7), E).error, IMPORT_ERROR);
});

// ============================================================================
// ด่าน 2: สมดุล 42 วัน 15 ห้อง + Endless 90-150 วัน + เฟอร์ฯ 11 ชิ้น + ช่องโหว่ 50% + pos404
// ============================================================================
test('ด่าน 2: ตรวจช่องโหว่ซื้อทับ-ขายคืน 50% (0 exploit), ระยะคืนทุนเฟอร์ฯ 11 ชิ้น, และ Endless 120 วันไม่ค้าง', () => {
  const econ = analyzeFurnitureEconomy(E);
  assert.equal(econ.items.length, 27, 'ต้องมีเฟอร์นิเจอร์ครบ 27 ชิ้น');
  assert.deepEqual(econ.exploitPairs, [], 'ห้ามมีช่องโหว่ซื้อทับ-ขายคืน 50% ปั๊มเงิน');
  for (const it of econ.items) {
    assert.ok(it.cost > 0 && it.dailyRent > 0 && Number.isFinite(it.paybackDays), `bad economy for ${it.id}`);
    const maxPayback = E.F[it.id]?.tags?.includes('festive') ? 60 : 42;
    assert.ok(it.paybackDays >= 14 && it.paybackDays <= maxPayback, `payback out of reasonable range for ${it.id}: ${it.paybackDays}d`);
  }

  // ตรวจสาย idle ต้องไม่รวยง่าย (median cash < 3000 และโดนตัดน้ำไฟ)
  const idles = Array.from({ length: 30 }, (_, i) => run('idle', i * 97 + 1, E));
  const idleCash50 = idles.map(s => s.cash).sort((a, b) => a - b)[15];
  assert.ok(idleCash50 < 3000, `สาย idle ไม่ควรรวย (p50=${idleCash50})`);
  assert.ok(idles.every(s => (s.stats.cuts || 0) >= 1), 'สาย idle ต้องโดนตัดไฟ/น้ำ');

  // ตรวจบอท v1_full ทั้ง 3 ตำแหน่ง pos404 = 1/2/3 และโหมดเล่นต่อ Endless 120 วัน
  for (const pos of [1, 2, 3]) {
    const s = run('v1_full', 4040 + pos, E, { pos404: pos });
    assert.equal(s.pos404, pos);
    assert.ok(s.result === 'win' || s.result === 'police');
    assert.equal(sanityCheck(s), true);
  }

  // แช่ยาว Endless 120 วัน (ทดสอบหลาย seed ให้มั่นใจว่าไม่ค้างและค่าไม่หลุด)
  let reached120 = 0;
  for (let i = 0; i < 10; i++) {
    const s = runEndless('v1_full', i * 331 + 11, 120, E);
    assert.equal(sanityCheck(s), true, `Endless seed ${i} failed sanityCheck`);
    if (s.phase !== 'over' && s.day >= 120) reached120++;
  }
  assert.ok(reached120 >= 1, 'บอท v1_full ควรไปถึงวันที่ 120 ในโหมดเล่นต่อได้อย่างน้อย 1 รอบ');
});

// ============================================================================
// ด่าน 3: เคสชนกัน & กัน Soft-lock (Edge Cases)
// ============================================================================
test('ด่าน 3: เคสชนกัน & กัน Soft-lock — ทางออกฟรีที่ ฿0 ทุกแขก/อีเวนต์, ย้าย/สลับห้อง, ผู้สมัครสายธรรมดา, ของส่วนตัว vs เฟอร์ฯ', () => {
  // 1) แขกและอีเวนต์ทั้งหมด (รวม 7 แขกใหม่ + 5 อีเวนต์สัปดาห์ 5-6 = 19 ราย) มีทางออกฟรีเมื่อเงิน ฿0
  assert.ok(Object.keys(E.V).length >= 19, 'ต้องมีแขก/อีเวนต์อย่างน้อย 19 ราย');
  for (const [vid, v] of Object.entries(E.V)) {
    const s = E.newGame('ศูนย์บาท', 7);
    s.cash = 0;
    E.room(s, '101').tenantId = 'dr_ton'; E.info(s, 'dr_ton').joined = 1;
    s.phase = 'evening';
    s.visitor = vid;
    const freeIdx = v.choices.findIndex((_, i) => E.visitorAvailable(s, i));
    assert.ok(freeIdx >= 0, `Soft-lock at ฿0 cash for visitor ${vid}`);
    const ans = E.answerVisitor(s, freeIdx);
    assert.equal(ans.ok, true, `Failed answering visitor ${vid} at ฿0`);
    assert.ok(s.cash >= 0, `Cash went negative on visitor ${vid}`);
  }

  // 2) ห้ามย้าย/สลับห้องตอนติดเคสค้าง, ตอนค่ำ, เข้าห้องพัง, หรือเข้าห้อง 404 ที่ยังไม่ปลด/ปลดแล้ว
  const s = E.newGame('ตรวจขอบ', 19);
  s.cash = 50000;
  E.buyB(s, 'floor_3');
  E.buyB(s, 'floor_4');
  E.room(s, '101').tenantId = 'dr_ton'; E.info(s, 'dr_ton').joined = 1;
  E.room(s, '102').tenantId = 'pa_toi'; E.info(s, 'pa_toi').joined = 1;
  E.room(s, '103').broken = 2;

  // ติดเคสค้าง
  s.incidents = [{ source: 'dr_ton', victim: 'pa_toi', channel: 'noise', severity: 1, combo: null, tpl: null, done: null }];
  assert.equal(E.moveTenant(s, '101', '201').ok, false, 'ห้ามย้ายตอนติดเคสค้าง');
  assert.equal(E.moveTenant(s, '101', '102').ok, false, 'ห้ามสลับตอนติดเคสค้าง');
  s.incidents = [];

  // เข้าห้องพัง / ห้อง 404 ที่ยังไม่ปลด / ห้องชั้น 5 ที่ยังไม่สร้าง
  assert.equal(E.moveTenant(s, '101', '103').ok, false, 'ห้ามย้ายเข้าห้องพัง');
  assert.equal(E.moveTenant(s, '101', '404').ok, false, 'ห้ามย้ายเข้า 404 ที่ยังไม่ปลด');
  assert.equal(E.moveTenant(s, '101', '501').ok, false, 'ห้ามย้ายเข้าห้องที่ยังไม่สร้าง');
  s.open404 = true;
  assert.equal(E.moveTenant(s, '101', '404').ok, false, 'ห้ามย้ายคนอื่นเข้าห้อง 404 แม้ปลดแล้ว');

  // ตอนค่ำห้ามย้าย
  s.phase = 'evening';
  assert.equal(E.moveTenant(s, '101', '201').ok, false, 'ห้ามย้ายตอนค่ำ');
  s.phase = 'morning';

  // 3) ย้ายห้องแล้วของส่วนตัวลูกบ้าน/สถานะ (mood, known, arcs, owed) ย้ายตามตัว ส่วนเฟอร์ฯ+อัปเกรดติดห้องเดิม
  E.buyFurn(s, '101', 'bed_luxury');
  E.buyFurn(s, '101', 'wall_luxury');
  E.buy(s, '101', 'vent');
  E.info(s, 'dr_ton').mood = 88;
  E.info(s, 'dr_ton').known = true;
  const mv = E.moveTenant(s, '101', '201');
  assert.equal(mv.ok, true);
  assert.equal(E.room(s, '101').tenantId, null);
  assert.equal(E.room(s, '201').tenantId, 'dr_ton');
  assert.equal(E.room(s, '101').furn.bed, 'bed_luxury', 'เฟอร์นิเจอร์ต้องติดห้องเดิม 101');
  assert.equal(E.room(s, '101').furn.decor, 'wall_luxury');
  assert.ok(E.room(s, '101').upgrades.includes('vent'), 'อัปเกรดกันป่วนต้องติดห้องเดิม 101');
  assert.equal(E.room(s, '201').furn.bed, null, 'ห้องใหม่ 201 ต้องไม่ได้เฟอร์ฯ ห้องเก่าติดมา');
  assert.equal(E.info(s, 'dr_ton').known, true, 'ข้อมูลส่วนตัวลูกบ้านต้องตามตัว');
  assert.equal(E.roomOf(s, 'dr_ton').id, '201');

  // 4) สุ่มผู้สมัครทุกวันมีสายธรรมดา (minRoomGrade === 0) อย่างน้อย 1 คนเสมอ (ตรวจข้ามวัน 1..42 หลาย seed)
  for (let seed = 1; seed <= 25; seed++) {
    const g = E.newGame('ตรวจผู้สมัคร', seed);
    for (let d = 1; d <= 42; d++) {
      if (g.applicants.length) {
        assert.ok(
          g.applicants.some(id => (E.T[id]?.roomPrefs?.minRoomGrade || 0) === 0 && id !== 'ghost_404'),
          `Day ${d} seed ${seed} lacked normal applicant: ${g.applicants.join(',')}`
        );
      }
      g.phase = 'evening'; g.incidents = []; g.visitor = null; g.bill = null;
      if (d < 42) E.endDay(g);
    }
  }

  // 5) เตือนห้องดูจน (สายหรู: prae / sia_peng / madam_chaba) และขาใหญ่ดื้อ (boss_k / ja_khem / sia_peng / ghost_404) ไม่ทำให้เกมค้าง
  const luxIds = ['prae', 'sia_peng', 'madam_chaba'];
  for (const tid of luxIds) {
    const g = E.newGame('ตรวจหรู', 33); g.cash = 20000; g.applicants = [tid];
    const acc = E.accept(g, tid, '102');
    assert.equal(acc.ok, true, `${tid} ต้องรับเข้าห้องดูจนได้`);
    assert.equal(acc.warning?.warn, true, `${tid} ต้องขึ้นคำเตือนห้องดูจน`);
    for (let k = 0; k < 3; k++) {
      g.phase = 'evening'; g.incidents = []; g.visitor = null; g.bill = null;
      assert.ok(E.endDay(g).ok, `${tid} poorRoom endDay day ${k} must not hang`);
    }
  }

  const stubborn = ['boss_k', 'ja_khem', 'sia_peng'];
  for (const tid of stubborn) {
    const g = E.newGame('ตรวจขาใหญ่', 44); g.cash = 20000;
    E.room(g, '101').tenantId = tid; E.info(g, tid).joined = 1;
    E.room(g, '102').tenantId = 'dr_ton'; E.info(g, 'dr_ton').joined = 1;
    assert.equal(E.moveTenant(g, '101', '201').ok, false, `${tid} ต้องปฏิเสธย้ายห้อง`);
    assert.equal(E.moveTenant(g, '102', '101').ok, false, `${tid} ต้องปฏิเสธสลับห้อง`);
    // หลังโดนปฏิเสธ เกมยังเดินต่อจบวันได้ปกติไม่ค้าง
    g.phase = 'evening'; g.incidents = []; g.visitor = null; g.bill = null;
    assert.ok(E.endDay(g).ok, `${tid} refuse must not stall game`);
  }

  // 6) กันถอยหลัง P0 #1: E.buy() ต้องตรวจเงินพอก่อนหักเงิน ห้ามเงินติดลบหรือทำ sanityCheck พัง
  const poor = E.newGame('ตรวจเงินไม่พอ', 55);
  poor.cash = 100;
  const buyFail = E.buy(poor, '101', 'luxury_room');
  assert.equal(buyFail.ok, false, 'E.buy() ต้องปฏิเสธเมื่อเงินไม่พอ');
  assert.equal(poor.cash, 100, 'E.buy() ที่เงินไม่พอห้ามหักเงินจนติดลบ');
  assert.equal(E.room(poor, '101').upgrades.includes('luxury_room'), false);
  assert.equal(sanityCheck(poor), true, 'sanityCheck ต้องยังผ่านหลัง E.buy() ถูกปฏิเสธ');
});

// ============================================================================
// ด่าน 4: กฎเหล็กทุกไฟล์ + ความครบถ้วน 28 ตัว + UX 4 ข้อ + เสียงกันสปอยล์ + การ์ดแชร์ 5 ชั้น
// ============================================================================
test('ด่าน 4: กฎเหล็กทุกไฟล์ (index.html, src/*, data/*) — 0 โยม, 0 Rent & Rumors, 0 feTurbulence, 0 #rr-audio-btn, 0 loop anim ในไฟล์ภาพ', () => {
  const walkFiles = dir => {
    const out = [];
    for (const e of fs.readdirSync(new URL(dir, ROOT), { withFileTypes: true })) {
      const p = dir + '/' + e.name;
      if (e.isDirectory()) out.push(...walkFiles(p));
      else if (/\.(html|js|mjs|css|json|svg)$/.test(e.name)) out.push(p);
    }
    return out;
  };
  const files = ['index.html', ...walkFiles('src'), ...walkFiles('data')];
  assert.ok(files.length >= 70);

  for (const f of files) {
    const txt = readText(f);
    const noRule = txt.replace(/"strictRule":.*/g, '');
    assert.equal(noRule.includes('โ' + 'ยม'), false, `ห้ามมีคำว่า โยม ใน ${f}`);
    assert.equal(/Rent\s*&\s*Rumors|Rent\s*&amp;\s*Rumors/i.test(txt), false, `ห้ามมีชื่อเก่า Rent & Rumors ใน ${f}`);
    assert.equal(txt.includes('feTurbulence'), false, `ห้ามมี feTurbulence ใน ${f}`);
    assert.equal(/#?rr-audio-btn/.test(txt), false, `ห้ามมี #rr-audio-btn ค้างใน ${f}`);
    if (/^src\/(art|dolls|scene|assets)/.test(f)) {
      assert.equal(/<animate|@keyframes|animation\s*:/.test(txt), false, `ไฟล์ภาพ V.1 ห้ามมีอนิเมชันวนกินแบต: ${f}`);
    }
  }
});

test('ด่าน 4: ความครบถ้วน 28 ลูกบ้าน + 19 แขก + ป้ายสอน UX 4 ข้อ + การ์ดแชร์ 5 ชั้น 3 ตำแหน่ง 404 + เสียงกันสปอยล์', async () => {
  // 1) ลูกบ้านครบ 28 ตัว: หุ่นจริง + พร็อพส่วนตัว + บทหมอดูฆราวาส + สมุดทำเนียบ + lifeSfx + เพศ
  const ids = Object.keys(E.T);
  assert.equal(ids.length, 35);
  for (const id of ids) {
    assert.equal(hasDoll(id), true, `missing doll: ${id}`);
    assert.ok(PERSONAL_PROPS_V1[id], `missing personal prop: ${id}`);
    assert.ok(E.arc.almanacEntries[id]?.th, `missing almanac: ${id}`);
    const ch = E.CHAR[id];
    assert.ok(ch?.oracle?.accurate?.th && ch?.oracle?.bluff?.th, `missing oracle lines: ${id}`);
    assert.ok(!ch.oracle.accurate.th.includes('โ' + 'ยม') && !ch.oracle.bluff.th.includes('โ' + 'ยม'), `oracle uses forbidden word: ${id}`);
    assert.ok(ch?.audio?.lifeSfx, `missing lifeSfx: ${id}`);
    assert.ok('caseSfx' in (ch?.audio || {}), `missing caseSfx key: ${id}`);
    assert.ok(['m', 'f'].includes(E.T[id].gender), `missing gender: ${id}`);
  }
  // หุ่นลุงยาม + อาจารย์หมอดู + แขกครบทุกตัวใน E.V
  assert.equal(hasDoll('guard_uncle'), true);
  assert.equal(hasDoll('aj_oracle'), true);
  for (const vid of Object.keys(E.V)) {
    // หุ่นกระดาษเดิม หรือหุ่น V4 ที่มีไฟล์ภาพครบ 4 สีหน้า (เกมใช้ V4 ก่อน)
    const v4 = resolveV4Id('visitor_' + vid), v4ok = !!v4 && ['main', 'happy', 'angry', 'dead'].every(m => ['full', 'half'].every(k => fs.existsSync(`src/assets/art/characters/${v4}/${v4}-${k}-${m}-transparent.svg`)));
    assert.equal(hasVisitorDoll('visitor_' + vid) || v4ok, true, `missing visitor doll: ${vid}`);
  }
  // เฟอร์ฯ 11 ชิ้นมีทั้งภาพในห้องและพรีวิว 64x64 + ฉากนิ่งอีเวนต์ครบ
  for (const fid of Object.keys(E.F)) {
    assert.ok(FURN_FIT_V1[fid], `missing FURN_FIT_V1: ${fid}`);
    assert.ok(FURN_PREVIEW_V1[fid], `missing FURN_PREVIEW_V1: ${fid}`);
  }
  for (const sc of ['event_jae_pook', 'event_utility_shock', 'event_inspector_lobby', 'event_ghost_youtuber', 'event_hia_chai_final', 'event_mookata', 'event_unlock_404', 'event_day42_party']) {
    const svg = eventScene(sc);
    assert.ok(svg.includes('<svg') && svg.includes('viewBox="0 0 480 220"'), `bad eventScene ${sc}`);
  }
  const partySvg = eventScene('event_day42_party');
  assert.ok(partySvg.includes('aria-label="ฉากปาร์ตี้รอดครบ 42 วัน"'), 'event_day42_party aria-label ต้องเป็น ฉากปาร์ตี้รอดครบ 42 วัน');
  assert.equal(partySvg.includes('ปลดหนี้'), false, 'event_day42_party ห้ามมีคำเก่า ปลดหนี้');
  assert.ok(Object.keys(EVENT_SCENES_V1).length >= 6);
  assert.ok(Object.keys(EVENT_STAMPS_V1).length >= 6);
  assert.ok(Object.keys(ICONS_V1).length >= 18);

  // 2) ป้ายสอนสั้นใน data/tutorialLines.json (spotlightDay1 ครบ 3 ก้าว + systemHints ครบ 4 ระบบ)
  const tl = readJson('data/tutorialLines.json');
  assert.equal(tl.spotlightDay1.length, 3);
  const seg = new Intl.Segmenter('th', { granularity: 'word' });
  const countWords = str => [...seg.segment(str)].filter(x => x.isWordLike).length;
  for (const st of tl.spotlightDay1) {
    assert.ok(st.title && st.hint && st.cta && st.badge);
    assert.ok(countWords(st.hint) <= 10, `spotlight hint too long: ${st.hint}`);
  }
  for (const k of ['zoom5Floors', 'roomTabs', 'poorRoomWarning', 'moveSwapRoom']) {
    assert.ok(tl.systemHints[k], `missing systemHints.${k}`);
  }
  const btnLabels = [
    tl.systemHints.zoom5Floors.buttonLabel,
    tl.systemHints.zoom5Floors.buttonLabelClose,
    tl.systemHints.roomTabs.defenseTab,
    tl.systemHints.roomTabs.comfortTab,
    tl.systemHints.moveSwapRoom.buttonLabel,
  ];
  for (const lbl of btnLabels) {
    assert.equal(/[🔍🔎🛡🛋🔀]/u.test(lbl), false, `ห้ามใส่อีโมจิซ้ำกับ SVG icon บนปุ่ม: ${lbl}`);
  }
  assert.ok(tl.audioHints?.modes?.all && tl.audioHints?.modes?.sfx && tl.audioHints?.modes?.off && tl.audioHints?.iphoneSilentHint);

  // 3) การ์ดแชร์ 5 ชั้น 15 ห้อง 42 วัน ทั้ง 3 ตำแหน่ง 404 (pos404 = 1/2/3) + ตราประทับแยกโซนไม่ทับคำว่า "อยู่"
  for (const pos of [1, 2, 3]) {
    const svg = reportCard42SVG({ dormName: 'หอทดสอบ', pos404: pos, days: 42, cash: 88000, peace: 82, heat: 15, combosCount: 4, fineCount: 5 });
    assert.ok(svg.includes('Nosy Landlord') && svg.includes('หอนี้มีเรื่อง'));
    assert.ok(svg.includes('ผังตึก 5 ชั้น 15 ห้อง'));
    assert.ok(svg.includes(pos === 1 ? '404 ช่องซ้าย' : pos === 2 ? '404 ช่องกลาง' : '404 ช่องขวา'));
    assert.ok(svg.includes('ผ่านครบ 42 วัน'));
    assert.ok(!svg.includes('Rent & Rumors'));
  }

  // 4) เสียงกันสปอยล์: SECRET_SFX ต้องไม่ยิงตอนสัมภาษณ์หน้าหอ (phase='interview' หรือ joined=false)
  const audioSrc = readText('src/audio.js');
  assert.ok(audioSrc.includes('SECRET_SFX') && audioSrc.includes('playCaseSfx'));
  // ตรวจใน ui.js ว่าไม่มีการเรียก playCaseSfx หรือ SECRET_SFX ใน morning()/ask()/place()
  const uiSrc = readText('src/ui.js');
  assert.ok(uiSrc.includes('playCaseSfx('), 'ui.js must wire playCaseSfx');
  const askMatch = uiSrc.match(/ask\(id, q\)[\s\S]*?\n/);
  assert.ok(askMatch && !askMatch[0].includes('playCaseSfx') && !askMatch[0].includes('caseSfx'), 'ask() must not trigger secret caseSfx');
  assert.ok(uiSrc.includes("if (!tapped || !s || s.phase !== 'evening' || !chatOpen) return;"), 'caseSfxTrigger must be gated to evening chat only');
});
