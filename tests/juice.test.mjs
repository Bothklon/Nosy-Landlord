// ภาพ juice V1.3 (src/juice.js) อ่านคำจากหน้าจอ: ถ้าใครแก้ชื่อฤดู/ของพัง/ตัดน้ำไฟ ต้องรู้ทันทีว่าภาพจะหาย
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { E } from '../tools/load.mjs';
import { findBrowser, playedSave } from '../tools/layout-check.mjs';
import { juiceSave, openGame } from '../tools/game-page.mjs';

const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const js = read('src/juice.js'), css = read('src/juice.css');

test('juice: ไม่แตะเซฟ ไม่รับแตะ ไม่มีไล่สี/เบลอ และมีภาพนิ่งสำหรับคนลดการเคลื่อนไหว', () => {
  assert.doesNotMatch(js, /localStorage|rentrumors|engine\.js|save\.js/);
  assert.match(css, /pointer-events:none/);
  assert.doesNotMatch(css, /gradient|blur|backdrop-filter|filter:/);
  assert.match(css, /prefers-reduced-motion:reduce/);
  for (const m of css.matchAll(/font-size:(\d+)px/g)) assert.ok(+m[1] >= 14);
});

const SEASON = { heatwave: '.jz-tint', monsoon: '.jz-puddle', crackdown: '.jz-siren', festival: '.jz-flags' };
const OUT = ['coin_washer', 'parcel_booth', 'guard_booth', 'cctv_hallway', 'room_defense'];
test('juice: ทุกฤดู ของพังทุกชิ้น และตัดน้ำไฟ ขึ้นภาพจริงในเบราว์เซอร์', { skip: !findBrowser() && 'ไม่มีเบราว์เซอร์', timeout: 120000 }, async () => {
  assert.deepEqual(Object.keys(E.SEASONS).sort(), Object.keys(SEASON).sort());
  assert.deepEqual(Object.keys(E.OUTAGES).sort(), [...OUT].sort());
  const room = juiceSave().rooms.find(r => r.tenantId).id;
  const cases = [
    ...Object.entries(SEASON).map(([id, sel]) => ({ name: id, save: juiceSave({ season: { id, daysLeft: 3 } }), sel })),
    ...OUT.map(id => ({ name: id, save: juiceSave({ outage: { id, room: id === 'room_defense' ? room : null, cost: 800, daysLeft: 2 } }), sel: '.jz-broken .jz-sign' })),
    { name: 'ตัดไฟ', save: juiceSave({ cut: { kind: 'power', owed: 900 } }), sel: '.scene.jz-dark .room.lit .jz-shade svg' },
    { name: 'ตัดน้ำ', save: juiceSave({ cut: { kind: 'water', owed: 900 } }), sel: '.jz-nowater' },
  ];
  const b = await openGame();
  try {
    for (const c of cases) {
      await b.load(c.save);
      const r = await b.ev(`(() => { const e = document.querySelector(${JSON.stringify(c.sel)}), q = e?.getBoundingClientRect(); return { ok: !!e && q.width > 4 && q.height > 4, wide: document.documentElement.scrollWidth > innerWidth + 1 }; })()`);
      assert.deepEqual(r, { ok: true, wide: false }, c.name);
    }
    // ฝนเดินต่อเมื่อวาดจอใหม่ ไม่กลับไปเฟรมแรก
    await b.load(juiceSave({ season: { id: 'monsoon', daysLeft: 3 } }));
    const t = await b.ev(`(async () => {
      const raf = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))), get = () => document.querySelector('.jz-rain i').getAnimations()[0];
      document.querySelector('[data-act=hide]').click(); await raf(); const n1 = document.querySelector('.jz-rain'), run = get().playState;
      document.querySelector('[data-act=chat]').click(); await raf(); const n2 = document.querySelector('.jz-rain');
      const paused = get().playState; document.querySelector('[data-act=hide]').click(); await raf();
      return { redrawn: n1 !== n2, run, paused, gap: Math.abs(document.timeline.currentTime - get().currentTime) };
    })()`);
    assert.equal(t.redrawn, true); assert.equal(t.run, 'running'); assert.equal(t.paused, 'paused'); assert.ok(t.gap < 50, 'gap ' + t.gap);
    // ห้องมีเรื่อง + ห้อง 404
    const s = playedSave('case'); s.open404 = true; if (!s.building.includes('floor_4')) s.building.push('floor_4');
    await b.load(s);
    assert.deepEqual(await b.ev(`({ shake: !!document.querySelector('.room.jz-shake .bang'), mist: !!document.querySelector('.room[data-act="room:404"] .jz-mist') })`), { shake: true, mist: true });
    // เงินลอย: จ่ายซ่อมแล้วตัวเลขต้องเท่ากับเงินที่หายจริง
    await b.load(juiceSave({ outage: { id: 'cctv_hallway', room: null, cost: 800, daysLeft: 2 } }));
    const cash = '+document.querySelector("header .money b").textContent.replace(/[^\\d-]/g, "")', c0 = await b.ev(cash);
    await b.ev('document.querySelector(".outage-bar button").click()');
    await b.until(cash + ' !== ' + c0, 'เงินเปลี่ยน');
    const c1 = await b.ev(cash);
    assert.equal(await b.ev('document.querySelector("#jz-float .cash")?.textContent'), '-฿' + (c0 - c1).toLocaleString('en-US'));
    assert.equal(await b.ev('!!document.querySelector(".jz-broken")'), false, 'ซ่อมแล้วป้ายเสียต้องหาย');
    // ลดการเคลื่อนไหว: ไม่มีอนิเมชัน juice เหลือ แต่ยังเห็นแอ่งน้ำ
    await b.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await b.load(juiceSave({ season: { id: 'monsoon', daysLeft: 3 } }));
    assert.deepEqual(await b.ev(`({ n: document.querySelector('#app').getAnimations({ subtree: true }).filter(a => a.animationName?.startsWith('jz-')).length, puddle: !!document.querySelector('.jz-puddle'), rain: getComputedStyle(document.querySelector('.jz-rain')).display })`), { n: 0, puddle: true, rain: 'none' });
    assert.deepEqual(b.errors, []);
  } finally { await b.close(); }
});

test('ดูทั้งตึก 5 ชั้น: เปิดมาเห็นยอดตึก ปุ่มซูมไม่ทับห้องทั้งตอนเปิดและตอนเลื่อน ซูมกลับได้ที่เดิม', { skip: !findBrowser() && 'ไม่มีเบราว์เซอร์', timeout: 60000 }, async () => {
  const s = juiceSave(); s.building = [...new Set([...s.building, 'floor_3', 'floor_4', 'floor_5'])]; s.open404 = true;
  const b = await openGame({ viewport: [360, 740] });
  // นับเฉพาะส่วนของห้องที่มองเห็นจริง (ตัดด้วยกรอบ .view) รวมเงาปุ่ม 3px
  const look = `(() => { const z = document.querySelector('.zoom-pm').getBoundingClientRect(), v = document.querySelector('.view'), q = v.getBoundingClientRect(), hit = clip => [...document.querySelectorAll('.room')].filter(e => { const r = e.getBoundingClientRect(), t = clip ? Math.max(r.top, q.top) : r.top; return r.left < z.right && r.right > z.left && t < z.bottom + 3 && r.bottom > Math.max(z.top, clip ? q.top : 0); }).length;
    const open = hit(false), top = v.scrollTop; let moved = 0; for (let y = 0; y <= v.scrollHeight; y += 40) { v.scrollTop = y; moved = Math.max(moved, hit(true)); } return { open, top, moved, wide: document.documentElement.scrollWidth > innerWidth + 1 }; })()`;
  try {
    for (const vp of [[360, 640], [360, 740], [390, 660], [390, 844]]) {
      await b.size(vp); await b.load(s); await b.ev('document.querySelector("[data-act=hide]")?.click()');
      const y = 'Math.round(document.querySelector(".view").scrollTop)', y0 = await b.ev(y);
      await b.ev('document.querySelector("[data-act=zoomout]").click()'); await b.until("!document.querySelector(\".view\").dataset.zooming");
      assert.deepEqual(await b.ev(look), { open: 0, top: 0, moved: 0, wide: false }, vp.join('x'));
      await b.ev('document.querySelector("[data-act=zoomin]").click()'); await b.until("!document.querySelector(\".view\").dataset.zooming");
      assert.ok(Math.abs(await b.ev(y) - y0) <= 2, 'ซูมกลับไม่ได้ที่เดิม ' + vp.join('x'));
    }
    assert.deepEqual(b.errors, []);
  } finally { await b.close(); }
});
