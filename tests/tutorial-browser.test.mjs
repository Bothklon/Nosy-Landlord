// เล่นบทสอนครบ 3 วันในเบราว์เซอร์จริงด้วยการแตะตำแหน่งบนจอ ของที่มีอะไรบังอยู่จะแตะไม่โดน
// ตรวจเว็บจริงหลังปล่อย: TUT_URL=https://... node --test tests/tutorial-browser.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { findBrowser } from '../tools/layout-check.mjs';
import { openGame } from '../tools/game-page.mjs';

const opt = { skip: !findBrowser() && 'ไม่มีเบราว์เซอร์', timeout: 180000 };
const desk = '!!document.querySelector(".sheet.desk")', saved = `JSON.parse(localStorage.getItem('rentrumors.save.v2')).data`;

async function play(b, at, zoomed) {
  // จุดกลางของชิ้นแรกที่แตะโดนจริง รอให้หยุดขยับก่อน
  const find = sel => b.ev(`(async () => {
    const list = [...document.querySelectorAll(${JSON.stringify(sel)})].filter(e => !e.disabled), spot = e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
    const hit = e => { const p = spot(e), t = document.elementFromPoint(p.x, p.y); return t && e.contains(t) && p; };
    for (const e of list) { if (!hit(e) && e.closest('.sheet,dialog')) e.scrollIntoView({ block: 'center', behavior: 'instant' }); const a = spot(e); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); const p = hit(e); if (p && Math.abs(p.x - a.x) + Math.abs(p.y - a.y) < .5) return p; }
    return null; })()`);
  const tap = async (sel, what = sel) => {
    let p = null; for (let i = 0; i < 80 && !p; i++) { p = await find(sel); if (!p) await new Promise(r => setTimeout(r, 25)); }
    if (!p) assert.fail(`${at}: แตะไม่โดน ${what} (ขั้น: ${await b.ev('document.querySelector(".tut p")?.textContent')})`);
    await tapAt(p);
  };
  // ปุ่มแถบล่างต้องกดได้จริง ไม่โดนกล่องสอนเบียด กล่องสอนต้องไม่ทับปุ่มและไม่ล้นจอ
  const dockOk = async when => { assert.equal(await b.ev(`(() => { const t = document.querySelector('.tut').getBoundingClientRect(), bs = [...document.querySelectorAll('.dock button')].map(e => e.getBoundingClientRect()); return bs.length >= 3 && bs.every(r => r.width >= 44 && r.height >= 44 && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && r.top >= t.bottom) && t.top >= 0 && t.left >= 0 && t.right <= innerWidth; })()`), true, at + ' แถบล่างเพี้ยน: ' + when); if (process.env.TUT_SHOT) await b.shot(`${process.env.TUT_SHOT}-${at.replaceAll(' ', '-')}-${when}.png`); };
  const tapAt = async p => { for (const type of ['mousePressed', 'mouseReleased']) await b.send('Input.dispatchMouseEvent', { type, x: p.x, y: p.y, button: 'left', clickCount: 1 }); };
  const is = (expr, what) => b.until(expr, `${at}: ${what || expr}`);
  const closeDlg = async () => { await is('dlg.open', 'หน้าต่างเปิด'); await tap('#dlg [data-act=close]', 'ปุ่มปิดหน้าต่าง'); await is('!dlg.open', 'หน้าต่างปิด'); };
  const rent = async () => { await tap('.tut-hi[data-act^="place:"]'); await is('!!document.querySelector(".place-strip")'); const n = await b.ev(`${saved}.rooms.filter(r => r.tenantId).length`); await tap('.room.can'); await is(`dlg.open || ${saved}.rooms.filter(r => r.tenantId).length > ${n}`, 'รับคนเข้า'); if (await b.ev('dlg.open')) await tap('#dlg [data-act^=okplace]'); await is(`${saved}.rooms.filter(r => r.tenantId).length > ${n}`, 'รับคนเข้า'); };
  const night = async day => {
    await is(`${saved}.phase === 'evening'`, 'เข้าตอนค่ำวัน ' + day);
    for (let i = 0; i < 20; i++) {
      if (await b.ev('dlg.open')) { await closeDlg(); continue; }
      if (await b.ev('!!document.querySelector(".sheet [data-act=end].tut-hi")')) break;
      const before = await b.ev('JSON.stringify([localStorage.getItem("rentrumors.save.v2"), !!document.querySelector(".sheet")])');
      await tap('.tut-hi[data-act], .tut-hi [data-act]', 'ตัวเลือกตอนค่ำ');
      await is(`dlg.open || JSON.stringify([localStorage.getItem("rentrumors.save.v2"), !!document.querySelector(".sheet")]) !== ${JSON.stringify(before)}`, 'กดแล้วเกมเดิน');
    }
    await tap('.sheet [data-act=end].tut-hi', 'นอน จบวัน');
  };
  await b.fresh(); assert.equal(await b.ev('document.querySelector("#tut").checked'), true);
  await tap('[data-act=new]'); await is('!!document.querySelector(".tut")', 'บทสอนเริ่ม');
  if (zoomed) { await b.ev('document.querySelector("[data-act=zoomout]").click()'); await is('!!document.querySelector(".scene.overview") && !document.querySelector(".view").dataset.zooming'); }
  // วันที่ 1: ถาม > ให้เช่า > ลิ้นชักพับเอง > ตอนค่ำ
  await tap('.card .q.tut-hi'); await is(`Object.keys(${saved}.askUsed || {}).length > 0`); await rent();
  assert.equal(await b.ev(desk), false, at + ' วัน 1 ลิ้นชักต้องไม่บังปุ่มเข้าสู่ตอนค่ำ');
  await dockOk('day1'); await tap('[data-act=eve].tut-hi'); await night(1);
  // วันที่ 2: หมอดู > รับอีกคน > ตอนค่ำ
  await is(`${saved}.day === 2 && ${saved}.phase === 'morning'`); if (await b.ev('dlg.open')) await closeDlg();
  assert.equal(await b.ev(desk), false); await dockOk('day2'); await tap('.oracle.tut-hi'); await closeDlg();
  await is(desk, 'ลิ้นชักกางให้รับคน'); await rent(); assert.equal(await b.ev(desk), false); await tap('[data-act=eve].tut-hi'); await night(2);
  // วันที่ 3: ต่อเติม > ขั้นอิสระ เปิดปิดลิ้นชักเองได้ทั้งขีดจับและฉากหลัง > ตอนค่ำ
  await is(`${saved}.day === 3 && ${saved}.phase === 'morning'`); if (await b.ev('dlg.open')) await closeDlg();
  assert.equal(await b.ev(desk), false); await dockOk('day3'); await tap('[data-act=shop].tut-hi'); await closeDlg(); await is('!!document.querySelector("[data-act=eve].tut-hi")'); assert.equal(await b.ev(desk), false);
  await dockOk('free'); await tap('[data-act=desk]'); await is(desk); await tap('.grab'); await is('!' + desk, 'ปิดด้วยขีดจับ');
  await tap('[data-act=desk]'); await is(desk); await is('document.querySelector(".sheet").getAnimations().every(a => a.playState === "finished")');
  const gap = await b.ev(`(() => { const q = document.querySelector('.scrim').getBoundingClientRect(), t = document.querySelector('.sheet').getBoundingClientRect(); for (let y = t.top - 4; y > q.top; y -= 4) if (document.elementFromPoint(innerWidth / 2, y)?.matches('.scrim')) return { x: innerWidth / 2, y }; return null; })()`);
  assert.ok(gap, at + ' ต้องมีที่ให้แตะฉากหลัง'); await tapAt(gap); await is('!' + desk, 'ปิดด้วยฉากหลัง');
  await tap('[data-act=desk]'); await is(desk); await rent(); if (await b.ev(desk)) await tap('.grab'); await is('!' + desk);
  await tap('[data-act=eve].tut-hi'); await night(3);
  await is(`${saved}.phase === 'tutdone'`, 'จบบทสอน'); if (await b.ev('dlg.open')) await closeDlg();
  assert.match(await b.ev('document.querySelector(".end").textContent'), /จบบทสอน/);
  await tap('[data-act=real]'); await is(`${saved}.day === 1 && !${saved}.tutorial`, 'เริ่มเกมจริง'); assert.equal(await b.ev(desk), true, at + ' เกมจริงเริ่มด้วยลิ้นชักกางเหมือนเดิม');
}

for (const vp of [[390, 844], [390, 660]]) for (const zoomed of [false, true]) {
  const at = `${vp.join('x')} ${zoomed ? 'ซูมออก' : 'ปกติ'}`;
  test('บทสอนเล่นจบ 3 วันด้วยการแตะจริง ' + at, opt, async () => {
    const b = await openGame({ viewport: vp, url: process.env.TUT_URL });
    try { await play(b, at, zoomed); assert.deepEqual(b.errors, []); }
    catch (e) { if (process.env.TUT_SHOT) await b.shot(`${process.env.TUT_SHOT}-${vp[1]}-${zoomed ? 'out' : 'in'}.png`); throw e; }
    finally { await b.close(); }
  });
}
