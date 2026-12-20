import test from 'node:test';
import assert from 'node:assert/strict';
import { FURN_FIT_V1, furnPreview, rooftopArt } from '../src/art.js';
import { visitorDoll, visitorFace } from '../src/art_m2_visitors.js';
import { findBrowser } from '../tools/layout-check.mjs';
import { juiceSave, openGame } from '../tools/game-page.mjs';

const FORBIDDEN = /drop-shadow|mix-blend-mode|feTurbulence|linearGradient|radialGradient/i;

test('v1.4.0 Phase 3: rooftopArt วาดฐานดาดฟ้าและพร็อพ 3 ชิ้นครบเมื่อซื้อแล้ว และไม่มี filter/gradient ต้องห้าม', () => {
  assert.equal(rooftopArt([]), '');
  const base = rooftopArt(['rooftop']);
  assert.ok(base.includes('class="rooftop-deck"') && base.includes('<svg') && base.length > 200);
  assert.doesNotMatch(base, FORBIDDEN);

  const withTree = rooftopArt(['rooftop', 'rooftop_xmas_tree']);
  const withCocoa = rooftopArt(['rooftop', 'rooftop_cocoa_stall']);
  const withStage = rooftopArt(['rooftop', 'rooftop_stage_lights']);
  const full = rooftopArt(['rooftop', 'rooftop_xmas_tree', 'rooftop_cocoa_stall', 'rooftop_stage_lights']);

  assert.ok(withTree.length > base.length, 'rooftop_xmas_tree must add SVG');
  assert.ok(withCocoa.length > base.length, 'rooftop_cocoa_stall must add SVG');
  assert.ok(withStage.length > base.length, 'rooftop_stage_lights must add SVG');
  assert.ok(full.length > withTree.length && full.length > withCocoa.length && full.length > withStage.length);
  assert.doesNotMatch(full, FORBIDDEN);
});

test('v1.4.0 Phase 3: เฟอร์นิเจอร์คริสต์มาส 4 ชิ้นและแขก 4 ตัวมี SVG ครบ คม และปลอด filter/gradient ต้องห้าม', () => {
  for (const id of ['desk_cocoa_bar', 'wall_xmas_garland', 'bed_winter_quilt', 'ac_xmas_breeze']) {
    assert.ok(FURN_FIT_V1[id] && FURN_FIT_V1[id].length > 150, 'FURN_FIT_V1 too empty: ' + id);
    assert.doesNotMatch(FURN_FIT_V1[id], FORBIDDEN, 'forbidden in FURN_FIT_V1: ' + id);
    const prev = furnPreview(id);
    assert.ok(prev.includes('<svg') && prev.length > 120, 'furnPreview missing: ' + id);
    assert.doesNotMatch(prev, FORBIDDEN, 'forbidden in furnPreview: ' + id);
  }
  const faces = [];
  for (const id of ['visitor_santa_scam', 'visitor_xmas_gift_drama', 'visitor_carol_noise', 'visitor_rooftop_party']) {
    const d = visitorDoll(id), f = visitorFace(id);
    assert.ok(d.includes('<svg') && d.length > 300, 'visitorDoll missing: ' + id);
    assert.ok(f.includes('<svg') && f.length > 200, 'visitorFace missing: ' + id);
    assert.doesNotMatch(d, FORBIDDEN);
    faces.push(f);
  }
  assert.equal(new Set(faces).size, 4, '4 xmas visitor faces must be unique');
});

test('v1.4.0 Phase 3: เบราว์เซอร์จริง — ปุ่มสลับ xmasMode (rentrumors.xmas.v1), .jz-xmas, และ .rooftop-deck render ครบไม่ล้นจอ', { skip: !findBrowser() && 'ไม่มีเบราว์เซอร์', timeout: 60000 }, async () => {
  const b = await openGame({ viewport: [390, 844] });
  try {
    const s = juiceSave({ season: { id: 'festival', daysLeft: 3 } });
    s.building = [...new Set([...s.building, 'floor_3', 'floor_4', 'floor_5', 'floor_6', 'rooftop', 'rooftop_xmas_tree', 'rooftop_cocoa_stall', 'rooftop_stage_lights'])];
    await b.load(s);

    // ตรวจดาดฟ้า render จริง
    const deck = await b.ev(`(() => { const e = document.querySelector('.rooftop-deck svg'); const r = e?.getBoundingClientRect(); return { ok: !!e && r.width > 100 && r.height > 30 }; })()`);
    assert.equal(deck.ok, true, 'rooftop-deck must render visibly');

    // เปิดหน้าตั้งค่า -> ตรวจปุ่มสลับธีมคริสต์มาส >= 44px -> สลับเปิด/ปิด และเช็ก .jz-xmas + localStorage + .season-b ไม่เพี้ยน
    await b.ev('document.querySelector("[data-act=set]").click()');
    const btnInfo = await b.ev(`(() => { const x = document.querySelector('#dlg [data-act=xmas]'); const r = x?.getBoundingClientRect(); return { text: x?.textContent || '', h: r?.height || 0 }; })()`);
    assert.ok(btnInfo.text.includes('ธีมคริสต์มาส:'), 'missing xmas toggle button');
    assert.ok(btnInfo.h >= 44, 'xmas toggle button height < 44px: ' + btnInfo.h);

    // สลับ 1 ครั้ง -> ปิดหรือเปิดตามสถานะเดิม แล้วสลับกลับให้ทดสอบครบทั้งเปิดและปิด
    for (let step = 0; step < 2; step++) {
      await b.ev('document.querySelector("#dlg [data-act=xmas]").click()');
      const st = await b.ev(`(() => {
        const key = localStorage.getItem('rentrumors.xmas.v1');
        const on = key === '1';
        const sc = document.querySelector('.scene');
        const sb = document.querySelector('.season-b')?.textContent || '';
        return { key, hasCls: sc.classList.contains('jz-xmas'), snow: !!sc.querySelector('.jz-snow'), flags: !!sc.querySelector('.jz-xmas-flags'), seasonOk: sb.includes('เทศกาล'), on };
      })()`);
      assert.equal(st.hasCls, st.on, 'scene.jz-xmas mismatch');
      assert.equal(st.snow, st.on, 'jz-snow mismatch');
      assert.equal(st.flags, st.on, 'jz-xmas-flags mismatch');
      assert.equal(st.seasonOk, true, '.season-b text must remain untouched');
    }
    assert.deepEqual(b.errors, []);
  } finally { await b.close(); }
});
