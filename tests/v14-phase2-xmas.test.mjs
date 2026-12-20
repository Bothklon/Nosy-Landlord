import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { E } from '../tools/load.mjs';
import { exportSaveCode, importSaveCode } from '../src/save.js';

const XMAS_FURN_IDS = [
  ['desk_cocoa_bar', 'desk', 1, 3200, 1, 450],
  ['wall_xmas_garland', 'decor', 2, 4500, 2, 650],
  ['bed_winter_quilt', 'bed', 2, 5200, 2, 750],
  ['ac_xmas_breeze', 'ac', 2, 5800, 2, 800],
];

test('v1.4.0 Phase 2: เฟอร์นิเจอร์คริสต์มาส 4 ชิ้นครบสเปก ใส่ห้องปกติได้ ห้ามใส่ 404 และ export/import RR2. อยู่ครบไม่หาย', () => {
  const s = E.newGame('หอคริสต์มาส', 42);
  s.cash = 100000;
  E.buyB(s, 'floor_3');
  E.buyB(s, 'attic_404');

  for (const [id, slot, tier, cost, gradeScore, rentWeekly] of XMAS_FURN_IDS) {
    const f = E.F[id];
    assert.ok(f, 'missing furniture: ' + id);
    assert.equal(f.slot, slot);
    assert.equal(f.tier, tier);
    assert.equal(f.cost, cost);
    assert.equal(f.gradeScore, gradeScore);
    assert.equal(f.rentWeekly, rentWeekly);
    assert.equal(f.allowIn404, false);
    assert.ok(f.tags.includes('cozy') && f.tags.includes('festive'), id + ' missing tags');

    assert.ok(E.buyFurn(s, '101', id).ok, 'buyFurn 101 failed: ' + id);
    assert.equal(E.buyFurn(s, '404', id).ok, false, 'should block in 404: ' + id);
  }

  // ทดสอบ export/import RR2. ว่าเฟอร์นิเจอร์คริสต์มาสทั้ง 4 ชิ้นอยู่ครบไม่หาย
  const code = exportSaveCode(s);
  assert.ok(code.startsWith('RR2.'));
  const imp = importSaveCode(code, E);
  assert.ok(imp.ok, imp.error);
  const r101 = E.room(imp.state, '101');
  assert.equal(r101.furn.desk, 'desk_cocoa_bar');
  assert.equal(r101.furn.decor, 'wall_xmas_garland');
  assert.equal(r101.furn.bed, 'bed_winter_quilt');
  assert.equal(r101.furn.ac, 'ac_xmas_breeze');
});

test('v1.4.0 Phase 2: แขก/อีเวนต์คริสต์มาส 4 เหตุการณ์ ทริกเกอร์ตามเงื่อนไขเฉพาะช่วง xmasMode หรือฤดู festival และไม่เกิดซ้ำรัวๆ', () => {
  const ids = ['santa_scam', 'xmas_gift_drama', 'carol_noise', 'rooftop_party'];
  for (const id of ids) {
    const v = E.V[id];
    assert.ok(v, 'missing visitor: ' + id);
    assert.ok(v.name?.th && v.name?.en, id + ' missing name');
    assert.ok(v.entryLine?.th && v.entryLine?.en, id + ' missing entryLine');
    assert.equal(v.choices.length, 3, id + ' should have 3 choices');
    assert.ok(v.choices.some(c => (c.effects.cash || 0) >= 0), id + ' needs free/positive cash choice');
    for (const c of v.choices) {
      assert.ok(c.label?.th && c.label?.en, id + ' choice missing label');
      assert.ok(c.result?.th && c.result?.en, id + ' choice missing result');
    }
  }

  // นอกช่วง xmasMode และไม่ใช่ฤดู festival -> ต้องไม่ทริกเกอร์
  for (let seed = 1; seed <= 40; seed++) {
    const s = E.newGame('ปกติ', seed);
    s.day = 15; s.heat = 40; s.season = null; s.xmasMode = false;
    s.building.push('floor_3', 'floor_4', 'floor_5', 'floor_6', 'rooftop', 'rooftop_xmas_tree');
    ['dr_ton', 'pa_toi', 'noey', 'mind'].forEach((t, idx) => {
      const rid = ['101', '102', '103', '201'][idx];
      E.room(s, rid).tenantId = t; E.info(s, t).joined = 1;
    });
    s.taleDay = 1e9;
    E.toEvening(s);
    assert.ok(!ids.includes(s.visitor), 'festive visitor fired outside festive mode: ' + s.visitor);
  }

  // ตรวจทริกเกอร์ทีละเหตุการณ์เมื่อเปิด xmasMode หรืออยู่ในฤดู festival
  const checkTrigger = (targetId, setup) => {
    let hit = false;
    for (let seed = 1; seed <= 80 && !hit; seed++) {
      const s = E.newGame('คริสต์มาส', seed);
      s.taleDay = 1e9;
      // ใส่ cooldown แขกอื่นที่อาจชนเพื่อให้เช็ก targetId ชัดๆ
      for (const vid of Object.keys(E.V)) if (vid !== targetId) s.vcool[vid] = 999;
      setup(s);
      E.toEvening(s);
      if (s.visitor === targetId) {
        hit = true;
        // ยืนยัน cooldown >= 42 วัน เพื่อไม่ให้เกิดซ้ำรัวๆ
        assert.ok((s.vcool[targetId] || 0) >= s.day + 42, targetId + ' cooldown too short');
        // ทดสอบตอบตัวเลือกแรก (หรือตัวเลือกที่เงินพอ)
        s.cash = 50000;
        const moodBefore = E.resIds(s).length ? E.info(s, E.resIds(s)[0]).mood : null;
        const choiceIdx = E.V[targetId].choices.findIndex(c => (c.effects.moodAll || 0) > 0);
        const pick = choiceIdx >= 0 ? choiceIdx : 0;
        const res = E.answerVisitor(s, pick);
        assert.ok(res.ok, targetId + ' answerVisitor failed: ' + res.error);
        if (choiceIdx >= 0 && moodBefore != null) {
          assert.ok(E.info(s, E.resIds(s)[0]).mood > moodBefore, targetId + ' moodAll did not apply');
        }
      }
    }
    assert.ok(hit, 'visitor never triggered: ' + targetId);
  };

  checkTrigger('santa_scam', s => { s.day = 8; s.xmasMode = true; });
  checkTrigger('xmas_gift_drama', s => {
    s.day = 12; s.season = { id: 'festival', daysLeft: 5 };
    ['dr_ton', 'pa_toi', 'noey', 'mind'].forEach((t, i) => {
      const rid = ['101', '102', '103', '201'][i];
      E.room(s, rid).tenantId = t; E.info(s, t).joined = 1;
    });
  });
  checkTrigger('carol_noise', s => { s.day = 10; s.heat = 40; s.xmasMode = true; });
  checkTrigger('rooftop_party', s => {
    s.day = 20; s.season = { id: 'festival', daysLeft: 4 };
    s.building.push('floor_3', 'floor_4', 'floor_5', 'floor_6', 'rooftop', 'rooftop_xmas_tree');
    E.room(s, '101').tenantId = 'dr_ton'; E.info(s, 'dr_ton').joined = 1;
  });
});

test('v1.4.0 Phase 2: เนื้อเรื่องจ้อน×น้องลดา (jon_lada_xmas) ทำงานครบ 3 ชอยส์เมื่ออยู่หอพร้อมกัน', () => {
  const R = E.REL.jon_lada_xmas;
  assert.ok(R, 'missing relation jon_lada_xmas');
  assert.equal(R.a, 'jon');
  assert.equal(R.b, 'ghost_404');
  assert.equal(R.eps[0].choices.length, 3);

  const s = E.newGame('จ้อนลดา', 7);
  s.cash = 50000;
  E.buyB(s, 'floor_3');
  E.buyB(s, 'attic_404');
  E.room(s, '101').tenantId = 'jon'; E.info(s, 'jon').joined = 1; E.info(s, 'jon').mood = 60;
  E.room(s, '404').tenantId = 'ghost_404'; E.info(s, 'ghost_404').joined = 1; E.info(s, 'ghost_404').mood = 60;
  s.day = 5;
  // ปิด arc ส่วนตัวเพื่อทดสอบการตอบ rel:jon_lada_xmas โดยตรง
  s.phase = 'evening';
  s.incidents = [{ kind: 'story', sid: 'rel:jon_lada_xmas', ep: 0, source: 'jon', victim: 'ghost_404', channel: 'story', severity: 0, combo: null, tpl: null, done: null }];
  s.visitor = null; s.bill = null;

  const r = E.respondStory(s, 0, 0);
  assert.ok(r.ok, r.error);
  assert.equal(s.rel.jon_lada_xmas.ep, 1);
  assert.equal(s.rel.jon_lada_xmas.type, 'friend');
  assert.ok(E.info(s, 'jon').mood > 60 && E.info(s, 'ghost_404').mood > 60);
});

test('v1.4.0 Phase 2: แชตกลุ่มคริสต์มาส 10 แม่แบบ + บทหมอดูเทศกาล 3 บทครบ TH/EN และปลอดคำต้องห้าม', () => {
  const chatIds = [
    'chat_37_xmas_blinking_lights',
    'chat_38_xmas_santa_laundry',
    'chat_39_xmas_red_parcel',
    'chat_40_xmas_midnight_mariah',
    'chat_41_xmas_cat_tree',
    'chat_42_xmas_cocoa_thief',
    'chat_43_xmas_reindeer_parking',
    'chat_44_xmas_secret_santa_leak',
    'chat_45_xmas_incense_pine',
    'chat_46_xmas_countdown_karaoke',
  ];
  for (const id of chatIds) {
    const t = E.S[id];
    assert.ok(t, 'missing chat template: ' + id);
    assert.ok(t.messages.length >= 2);
    for (const m of t.messages) assert.ok(m.th && m.en, id + ' message missing th/en');
    for (const k of ['mediate', 'stir', 'fine', 'ghost']) {
      assert.ok(t.responses[k]?.reply?.th && t.responses[k]?.reply?.en, `${id}.${k} missing th/en`);
    }
  }

  const oracle = JSON.parse(fs.readFileSync(new URL('../data/oracleScripts.json', import.meta.url), 'utf8'));
  assert.ok(Array.isArray(oracle.festiveReadings) && oracle.festiveReadings.length >= 3);
  for (const item of oracle.festiveReadings) {
    assert.ok(item.id && item.title?.th && item.title?.en && item.line?.th && item.line?.en, 'invalid festive reading');
    assert.ok(!item.line.th.includes('โ' + 'ยม'), 'forbidden word in oracle festive reading');
  }
});
