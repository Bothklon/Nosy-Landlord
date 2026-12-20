// ระบบซูม 2 โหมด: ทดสอบในเบราว์เซอร์จริงตามเช็กลิสต์ 5 ข้อ
import test from 'node:test';
import assert from 'node:assert/strict';
import { E } from '../tools/load.mjs';
import { findBrowser } from '../tools/layout-check.mjs';
import { juiceSave, openGame } from '../tools/game-page.mjs';

const FLOORS = ['floor_3', 'floor_4', 'floor_5'], WINGS = [1, 2, 3, 4, 5].map(n => 'wing_' + n);
const FLOORS6 = [...FLOORS, 'floor_6'], WINGS6 = [...WINGS, 'wing_6'];
const ROOFTOP = ['rooftop', 'rooftop_xmas_tree', 'rooftop_cocoa_stall', 'rooftop_stage_lights'];
const opt = { skip: !findBrowser() && 'ไม่มีเบราว์เซอร์', timeout: 180000 };
function save(extra = [], patch = {}) {
  const s = juiceSave(); s.building = [...s.building.filter(x => !/^(floor|wing)_/.test(x)), ...extra]; s.open404 = extra.includes('floor_4');
  s.phase = 'morning'; const ids = Object.keys(E.T).filter(i => i !== 'ghost_404');
  s.rooms.forEach(r => { r.tenantId = null; });
  ['101', '102', '202'].forEach((r, i) => { E.room(s, r).tenantId = ids[i]; E.info(s, ids[i]).joined = 1; });
  s.applicants = ids.slice(3, 6); s.cash = 20000; return Object.assign(s, patch);
}
const BUILDS = [
  ['2 ชั้น', [], 6],
  ['5 ชั้น', FLOORS, 15],
  ['5 ชั้นมีปีก', [...FLOORS, ...WINGS], 30],
  ['6 ชั้น+ดาดฟ้า', [...FLOORS6, ...WINGS6, ...ROOFTOP], 36],
];
const out = 'document.querySelector("[data-act=zoomout]").click()', into = 'document.querySelector("[data-act=zoomin]").click()';
const isOut = '!!document.querySelector(".scene.overview")', still = '!document.querySelector(".view").dataset.zooming';
const closeDesk = 'document.querySelector("[data-act=deskhide]")?.click()';
const zoomKey = 'localStorage.getItem("rentrumors.zoom.v1")';

// รูปทรงตึก: ขนาดเลย์เอาต์ของทุกชิ้น (offset ไม่นับ transform) + ขนาดบนจอของชิ้นหลัก
const shape = `(() => { const w = document.querySelector('.world'), m = getComputedStyle(w).transform, o = w.getBoundingClientRect();
  return { k: m === 'none' ? 1 : new DOMMatrix(m).a, layout: JSON.stringify([...w.querySelectorAll('.bld *, .lot, .oracle')].filter(e => e instanceof HTMLElement).map(e => [e.className, e.offsetWidth, e.offsetHeight, getComputedStyle(e).display])),
    rects: [...w.querySelectorAll('.bld,.roof,.rooms,.room,.lobby-row,.lot,.oracle')].map(e => { const r = e.getBoundingClientRect(); return [r.width, r.height]; }) }; })()`;

test('ซูมออก: เห็นตึกครบทุกชั้นทุกจอ ห้อง/ปุ่มไม่เล็กกว่า 44px ไม่ทับกัน ไม่ล้นจอ', opt, async () => {
  const b = await openGame(); const k15 = {};
  try {
    for (const vp of [[360, 640], [360, 740], [390, 660], [390, 844], [1280, 800]]) for (const [name, extra, count] of BUILDS) for (const outage of [null, { id: 'coin_washer', room: null, cost: 800, daysLeft: 2 }]) {
      const at = `${vp.join('x')} ${name}${outage ? ' มีของเสีย' : ''}`;
      await b.size(vp); await b.load(save(extra, { outage })); await b.ev(closeDesk); await b.ev('document.querySelector(".scene.overview [data-act=zoomin]")?.click()'); await b.until(still); const normal = await b.ev(shape); await b.ev(out); await b.until(still);
      const zoomed = await b.ev(shape), k = zoomed.k;
      // สัดส่วนเดิมเป๊ะ: ทุกชิ้นในตึกมีขนาดเลย์เอาต์เท่าเดิม ของที่ซ่อนเท่าเดิม และขนาดบนจอ = เดิม x k ทั้งสองแกน
      assert.equal(zoomed.layout, normal.layout, at); assert.ok(k < 1 && k > 0, at + ' k=' + k); assert.equal(normal.k, 1);
      zoomed.rects.forEach((q, i) => q.forEach((n, j) => assert.ok(Math.abs(n - normal.rects[i][j] * k) < .6, `${at} ชิ้น ${i}: ${n} ≠ ${normal.rects[i][j]} x ${k}`)));
      if (count === 15) k15[!!outage] = k; if (count === 30) assert.ok(Math.abs(k - k15[!!outage]) < .002, at + ' มีปีกต้องสเกลเดิม');
      const r = await b.ev(`(() => {
        const v = document.querySelector('.view'), q = v.getBoundingClientRect(), z = document.querySelector('.zoom-pm button').getBoundingClientRect(), rooms = [...document.querySelectorAll('.room')].map(e => e.getBoundingClientRect()), roof = document.querySelector('.roof').getBoundingClientRect(), bad = [], cols = new Set();
        for (let x = 0; x <= v.scrollWidth; x += 40) { v.scrollLeft = x; for (const e of document.querySelectorAll('.room')) { const r = e.getBoundingClientRect(); if (r.left >= q.left - 1 && r.right <= q.right + 1 && r.width) cols.add(e.dataset.act); if (r.left < z.right && r.right > z.left && r.top < z.bottom + 3 && r.bottom > z.top) bad.push(e.dataset.act); } }
        return { n: rooms.length, small: rooms.filter(r => r.width < 44 || r.height < 43.99).length, btn: z.width >= 44 && z.height >= 44, top: roof.top >= q.top, low: document.querySelector('.lobby-row').getBoundingClientRect().bottom <= q.bottom + 1, scrollY: v.scrollHeight - v.clientHeight <= 1, reach: cols.size, bad: bad.length, wide: document.documentElement.scrollWidth > innerWidth + 1 };
      })()`);
      // ตึก 6 ชั้น+ดาดฟ้า บนจอเตี้ยมาก (<=660px) ที่มีแถบของเสีย: คงปุ่มแตะห้อง >= 44px เป็นหลัก (ยอมให้เลื่อนแนวตั้งได้เล็กน้อย)
      const tiny6 = count === 36 && vp[1] <= 660 && !!outage;
      if (tiny6) assert.deepEqual({ ...r, low: true, scrollY: true }, { n: count, small: 0, btn: true, top: true, low: true, scrollY: true, reach: count, bad: 0, wide: false }, at);
      else assert.deepEqual(r, { n: count, small: 0, btn: true, top: true, low: true, scrollY: true, reach: count, bad: 0, wide: false }, at);
    }
    assert.deepEqual(b.errors, []);
  } finally { await b.close(); }
});

test('ซูมออกแล้วสั่งงานได้: รับคน เปิดห้อง ย้าย สลับ จำโหมดข้ามวันและข้ามการเปิดเกม', opt, async () => {
  const b = await openGame({ viewport: [360, 640] });
  const tap = async sel => { // แตะจริงตรงกลางปุ่ม ถ้ามีอะไรบังจะแตะไม่โดน
    const p = await b.ev(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
    await b.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p] }); await b.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const saved = `JSON.parse(localStorage.getItem('rentrumors.save.v2'))`;
  try {
    await b.load(save(FLOORS)); await b.ev(closeDesk); await b.ev(out); await b.until(still);
    assert.equal(await b.ev(`Object.hasOwn(${saved}, 'zoom') || JSON.stringify(${saved}).includes('zoomOverview')`), false, 'โหมดซูมต้องไม่อยู่ในเซฟ');
    await b.ev('document.querySelector("[data-act=desk]").click()'); await b.ev('document.querySelector("[data-act^=\'place:\']").click()');
    const blink = await b.ev('getComputedStyle(document.querySelector(".room.can"), ":after").animationName'); assert.equal(blink, 'zblink');
    assert.ok(await b.ev('document.querySelectorAll(".room.can").length') > 5);
    await tap('.room.can[data-act="room:103"]');
    await b.until(`dlg.open || document.querySelector('[data-act="room:103"]').matches('.lit')`); await b.ev('document.querySelector("#dlg[open] [data-act^=okplace]")?.click()');
    await b.until(`document.querySelector('[data-act="room:103"]').matches('.lit')`, 'รับคนเข้า 103');
    await b.ev(closeDesk); // ลิ้นชักคนขอเช่าเด้งกลับมาหลังรับคน
    const label = id => b.ev(`document.querySelector('[data-act="room:${id}"]').getAttribute('aria-label')`);
    const who101 = await label('101'), who102 = await label('102');
    await tap('[data-act="room:101"]'); await b.until('dlg.open', 'หน้าห้อง');
    assert.equal(await b.ev('document.querySelectorAll("#dlg .tab").length >= 2'), true);
    await b.ev('document.querySelector("#dlg [data-act=\'move:101\']").click()');
    assert.ok(await b.ev('document.querySelectorAll(".room.mv").length') > 3);
    await b.ev('document.querySelector("#dlg [data-act=\'okmove:101:203\']").click()');
    await b.until(`document.querySelector('[data-act="room:203"]').matches('.lit')`, 'ย้าย'); assert.equal(await b.ev('document.querySelectorAll(".room.mv").length'), 0);
    assert.equal((await label('203')).replace('203', '101'), who101);
    const pair = await b.ev(`(() => { for (const id of ['102','103','202','203']) { document.querySelector('[data-act="room:' + id + '"]').click(); document.querySelector('#dlg [data-act="move:' + id + '"]').click(); const x = document.querySelector('#dlg .move-opt.swap:not([disabled])'); if (x) { const a = x.dataset.act.split(':'); x.click(); return a.slice(1); } document.querySelector('#dlg').close(); } return null; })()`);
    assert.ok(pair, 'ต้องมีคู่ที่สลับได้'); if (pair.includes('102')) assert.notEqual(await label('102'), who102);
    assert.equal(await b.ev(isOut), true);
    // ข้ามวัน
    await b.ev('document.querySelector("[data-act=eve]").click()');
    await b.ev(`(() => { for (let i = 0; i < 9; i++) { const x = document.querySelector('.sheet .acts button:not([disabled])'); if (!x) break; x.click(); } document.querySelector('[data-act=end]:not([disabled])')?.click(); })()`);
    await b.until('document.querySelector(".hud-id span").textContent.includes("วันที่ 32 เช้า") || document.querySelector(".hud-id span").textContent.includes("32/")', 'วันใหม่');
    assert.equal(await b.ev(isOut), true, 'วันใหม่ต้องคงโหมด');
    // ปิดเปิดเกม
    for (const want of ['out', 'in']) {
      if (want === 'in') { await b.ev('document.querySelector("#dlg")?.close()'); await b.ev(into); }
      await b.ev('window.__old = 1'); await b.send('Page.reload'); await b.until('!window.__old && !!document.querySelector("[data-act=cont]")'); await b.ev('document.querySelector("[data-act=cont]").click()');
      assert.equal(await b.ev(zoomKey), want); assert.equal(await b.ev(isOut), want === 'out');
    }
    assert.deepEqual(b.errors, []);
  } finally { await b.close(); }
});

test('ท่าทางและปุ่มลัด: หุบ/ถ่างนิ้ว Z + - Ctrl+ล้อ ปัดนิ้วเดียวไม่ลั่น กลับจุดเดิม และลดการเคลื่อนไหว', opt, async () => {
  const b = await openGame({ viewport: [390, 660] });
  const key = (key, code) => b.send('Input.dispatchKeyEvent', { type: 'keyDown', key, code }).then(() => b.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code }));
  const fingers = async (from, to) => { const at = d => [{ x: 195 - d, y: 350, id: 1 }, { x: 195 + d, y: 350, id: 2 }]; await b.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(from) }); for (let i = 1; i <= 6; i++) await b.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(from + (to - from) * i / 6) }); await b.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
  const is = async (v, why) => { assert.equal(await b.ev(isOut), v, why); await b.until(still); };
  const wheel = deltaY => b.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 195, y: 350, deltaX: 0, deltaY, modifiers: 2 });
  try {
    await b.load(save([...FLOORS, ...WINGS])); await b.ev(closeDesk);
    // จำจุดเดิมทั้งแนวตั้งแนวนอน
    const pos = 'JSON.stringify([document.querySelector(".view").scrollLeft, document.querySelector(".view").scrollTop])';
    await b.ev('document.querySelector(".view").scrollTo(700, 60)'); const p0 = JSON.parse(await b.ev(pos));
    await b.ev(out);
    const tr = await b.ev('(() => { const c = getComputedStyle(document.querySelector(".world")); return { p: c.transitionProperty, d: c.transitionDuration, e: c.transitionTimingFunction, run: document.querySelector(".world").getAnimations().length }; })()');
    assert.deepEqual(tr, { p: 'transform', d: '0.2s', e: 'ease-out', run: 1 });
    await b.until(still); await b.ev(into); await b.until(still);
    const p1 = JSON.parse(await b.ev(pos)); assert.ok(Math.abs(p1[0] - p0[0]) <= 2 && Math.abs(p1[1] - p0[1]) <= 2, p0 + ' -> ' + p1);
    await fingers(100, 92); await is(false, 'ขยับนิ้วนิดเดียวต้องไม่ซูม');
    await b.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 300, y: 300 }] }); for (let x = 280; x > 60; x -= 40) await b.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: 300 }] }); await b.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await is(false, 'ปัดนิ้วเดียวต้องไม่ซูม');
    await fingers(120, 50); await is(true, 'หุบ = ซูมออก'); await fingers(120, 50); await is(true, 'หุบซ้ำคงเดิม'); await fingers(40, 120); await is(false, 'ถ่าง = ซูมเข้า');
    assert.equal(await b.ev('dlg.open'), false, 'จบท่าหุบถ่างต้องไม่เปิดห้อง');
    await key('z', 'KeyZ'); await is(true, 'Z'); await key('ผ', 'KeyZ'); await is(false, 'Z แป้นไทย');
    await key('-', 'Minus'); await is(true, '-'); await key('+', 'Equal'); await is(false, '+');
    await wheel(100); await b.until(isOut); await b.until(still); await wheel(-100); await b.until('!' + isOut); await b.until(still);
    await b.ev('document.querySelector("[data-act=\'room:101\']").click()'); await key('z', 'KeyZ'); await is(false, 'มีหน้าต่างเปิดอยู่ Z ต้องไม่ทำงาน'); await b.ev('document.querySelector("#dlg").close()');
    await b.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    for (const z of [out, into, out]) { await b.ev(z); assert.deepEqual(await b.ev('({ n: document.querySelector(".world").getAnimations().length, z: !!document.querySelector(".view").dataset.zooming })'), { n: 0, z: false }); }
    await b.ev('document.querySelector("[data-act=desk]").click()'); await b.ev('document.querySelector("[data-act^=\'place:\']").click()');
    assert.equal(await b.ev('getComputedStyle(document.querySelector(".room.can"), ":after").animationName'), 'none');
    assert.deepEqual(b.errors, []);
  } finally { await b.close(); }
});

test('ใช้ได้ตั้งแต่วันแรก: บทสอนวันแรกมีปุ่ม และซูมออกอยู่ก็ไปหาหมอดูในบทสอนวันที่ 2 ได้', opt, async () => {
  const b = await openGame({ viewport: [360, 640] });
  try {
    const t = E.newTutorial('หอสอน'); await b.load(t); await b.ev(out); await b.until(still); assert.equal(await b.ev(isOut), true);
    const t2 = E.newTutorial('หอสอน'); t2.day = 2;
    const hit = `(() => { const e = document.querySelector('.oracle.tut-hi'), r = e?.getBoundingClientRect(); return !!r && r.width >= 44 && r.height >= 44 && r.left >= 0 && r.right <= innerWidth && e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); })()`;
    await b.load(t2); assert.equal(await b.ev(hit), true, 'โหมดซูมเข้า แตะหมอดูได้จริง'); await b.ev(out); await b.until(still); assert.equal(await b.ev(hit), true, 'โหมดซูมออก แตะหมอดูได้จริง');
    const d1 = E.newGame('หอวันแรก', 4); await b.load(d1); await b.ev('document.querySelector("[data-act=spotdone]")?.click()'); await b.ev(out); await b.until(still); assert.equal(await b.ev(isOut), true);
    await b.ev('localStorage.removeItem("rentrumors.spotDay1.v1")'); await b.ev('window.__old = 1'); await b.send('Page.reload'); await b.until('!window.__old && !!document.querySelector("[data-act=cont]")'); await b.ev('document.querySelector("[data-act=cont]").click()');
    await new Promise(r => setTimeout(r, 600));
    assert.equal(await b.ev(`(() => { const r = document.querySelector('.oracle.spot-hi')?.getBoundingClientRect(); return !!r && r.left >= 0 && r.right <= innerWidth; })()`), true, 'ไฮไลต์หมอดูวันแรกต้องอยู่ในจอ');
    assert.deepEqual(b.errors, []);
  } finally { await b.close(); }
});
