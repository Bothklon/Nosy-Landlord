// ด่าน 5: เทสต์เบราว์เซอร์จริงจอเล็กแนวตั้ง (360×740 & 390×844) & Desktop (1280×800)
// ตรวจครบทุกฟีเจอร์ใหม่ V.1: Spotlight วันแรก 3 ก้าว, ชั้นรับรอง 3 จุด + ซุ้มหมอดูซ้าย + ซูมตึก 5 ชั้น (.scene.overview),
// หน้าต่างห้อง 2 แท็บ (กันป่วน vs แต่งห้อง 11 ชิ้น + พรีวิว + เกรดห้อง + คืน 50% + ล็อกผนัง 404), ย้าย/สลับห้อง + เตือนสายหรูห้องดูจน,
// ภาพฉากนิ่งอีเวนต์ใหญ่สัปดาห์ 5-6 / คืนปลด 404, ปุ่มเสียง 3 จังหวะ + คำใบ้ iPhone + กันสปอยล์, ปุ่มเซฟ RR1. + แจ้งบั๊ก,
// การ์ดแชร์ 5 ชั้น 15 ห้อง 42 วัน (pos404 = 1/2/3, ตราประทับไม่ทับคำว่า "อยู่"), และ 0 console/page error + ไม่มีป้ายบังหน้าหุ่น/ล้นจอ
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { E } from '../tools/load.mjs';
import { findBrowser } from '../tools/layout-check.mjs';
import { packLocalSave } from '../src/save.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url)).replace(/[\\/]$/, '');
const CUR_VER = JSON.parse(fs.readFileSync(new URL('../version.json', import.meta.url), 'utf8')).version;
const SNAP_DIR = process.env.V1_QA_SNAP_DIR || '';
const browser = findBrowser();

function full5FloorSave(pos404 = 2) {
  let s;
  for (let seed = 1; seed < 50; seed++) {
    const g = E.newGame('หอห้าชั้นทดสอบ', seed);
    if (g.pos404 === pos404) { s = g; break; }
  }
  s.day = 32;
  s.cash = 85000;
  s.peace = 78;
  s.heat = 22;
  E.buyB(s, 'floor_3');
  E.buyB(s, 'floor_4');
  E.buyB(s, 'floor_5');
  E.buyB(s, 'coin_washer');
  E.buyB(s, 'parcel_booth');
  E.buyB(s, 'guard_booth');
  E.buyB(s, 'oracle_stall_upgrade');
  s.open404 = true;
  s.unlock404Day = null;

  const assignments = [
    ['101', 'pa_toi'], ['102', 'dr_ton'], ['103', 'pa_somsri'],
    ['201', 'beam'], ['202', 'noey'], ['203', 'chang_tum'],
    ['301', 'noo_na'], ['302', 'boss_k'], ['303', 'lung_sak'],
    ['404', 'ghost_404'], ['501', 'madam_chaba'], ['502', 'sia_peng'],
  ];
  for (const [rid, tid] of assignments) {
    const r = E.room(s, rid);
    if (!r) continue;
    r.tenantId = tid;
    E.info(s, tid).joined = 1;
    E.info(s, tid).mood = 80;
  }
  E.buyFurn(s, '501', 'wall_luxury');
  E.buyFurn(s, '501', 'bed_cat_condo');
  E.buyFurn(s, '501', 'desk_luxury');
  E.buyFurn(s, '501', 'ac_inverter_ch');
  s.applicants = ['prae', 'mind'];
  return s;
}

test('ด่าน 5: เบราว์เซอร์จริง 360×740, 390×844 และ Desktop 1280×800 — ตรวจครบทุกฟีเจอร์ V.1 และ 0 console/page error', { skip: !browser && 'ไม่เจอ Edge/Chrome ในเครื่อง', timeout: 150000 }, async () => {
  const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
  const srv = createServer(async (q, res) => {
    try {
      const p = decodeURIComponent(q.url.split('?')[0]), f = resolve(ROOT, '.' + (p === '/' ? '/index.html' : p));
      if (!f.startsWith(ROOT + sep) || f.includes(sep + '.git')) throw 0;
      const m = mime[extname(f)] || 'application/octet-stream';
      res.writeHead(200, { 'content-type': /text|json/.test(m) ? m + '; charset=utf-8' : m, 'cache-control': 'no-store' });
      res.end(await readFile(f));
    } catch { res.writeHead(404); res.end(); }
  });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${srv.address().port}/`;
  const prof = mkdtempSync(join(tmpdir(), 'rr-v1-qa-')), port = 9750 + Math.floor(Math.random() * 200);
  const proc = spawn(browser, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, '--no-first-run', '--hide-scrollbars', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: 'ignore' });
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  let ws;
  const pageErrors = [];
  const consoleErrors = [];

  try {
    let page;
    for (let i = 0; i < 75 && !page; i++) {
      try { page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page'); } catch {}
      if (!page) await sleep(200);
    }
    assert.ok(page, 'เปิดเบราว์เซอร์ไม่ขึ้น');
    ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
    let id = 0;
    const pend = new Map();
    ws.onmessage = e => {
      const m = JSON.parse(e.data);
      if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); return; }
      if (m.method === 'Runtime.exceptionThrown') pageErrors.push(m.params?.exceptionDetails?.text || m.params?.exceptionDetails?.exception?.description || 'exception');
      if (m.method === 'Runtime.consoleAPICalled' && m.params?.type === 'error') consoleErrors.push(m.params.args?.map(a => a.value || a.description).join(' ') || 'console.error');
    };
    const send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
    const ev = async expr => {
      const m = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
      if (m.result?.exceptionDetails) throw new Error(m.result.exceptionDetails.exception?.description || 'eval');
      return m.result?.result?.value;
    };
    const snap = async name => {
      if (!SNAP_DIR) return;
      mkdirSync(SNAP_DIR, { recursive: true });
      const res = await send('Page.captureScreenshot', { format: 'png' });
      if (res.result?.data) writeFileSync(join(SNAP_DIR, `${name}.png`), Buffer.from(res.result.data, 'base64'));
    };
    const go = async () => {
      await send('Page.navigate', { url: base });
      for (let i = 0; i < 50; i++) {
        await sleep(150);
        if (await ev('document.readyState === "complete" && !!document.querySelector("#app button")').catch(() => false)) break;
      }
      await ev('document.fonts.ready.then(() => 1)');
      await sleep(200);
    };

    await send('Page.enable');
    await send('Runtime.enable');

    // ========================================================================
    // 1) Spotlight วันแรก 3 ก้าว (ทั้งกดต่อและกดข้าม) บนจอเล็ก 360×740
    // ========================================================================
    await send('Emulation.setDeviceMetricsOverride', { width: 360, height: 740, deviceScaleFactor: 2, mobile: true });
    await go();
    await ev(`(localStorage.clear(), localStorage.setItem('rentrumors.seenVersion', ${JSON.stringify(CUR_VER)}), 1)`);
    await go();

    // เริ่มเกมใหม่ค่าเริ่มต้น (#tut ติ๊กไว้) -> บทสอนเฮียชัยต้องไม่ชน Spotlight และห้ามมี .tut-off + .spot-hi ซ้อนกัน
    await ev('document.querySelector("#tut").checked = true; document.querySelector("[data-act=new]").click();');
    await sleep(250);
    const tutVsSpot = await ev(`(() => ({
      hasTut: !!document.querySelector('.tut'),
      hasSpot: !!document.querySelector('.spot-card, .spot-scrim'),
      conflictCount: document.querySelectorAll('.tut-off.spot-hi').length,
    }))()`);
    assert.equal(tutVsSpot.hasTut, true, 'เริ่มเกมค่าเริ่มต้น (#tut ติ๊กไว้) ต้องขึ้นบทสอนเฮียชัย');
    assert.equal(tutVsSpot.hasSpot, false, 'ห้ามขึ้น Spotlight ซ้อนทับขณะเปิดบทสอน 3 วัน');
    assert.equal(tutVsSpot.conflictCount, 0, 'ห้ามมีปุ่มที่ติด .tut-off และ .spot-hi พร้อมกัน');

    // เริ่มเกมจริงวันแรก (ไม่ติ๊กบทสอน) -> ตรวจ Spotlight ก้าว 1/3 -> 2/3 -> 3/3
    await ev(`(localStorage.clear(), localStorage.setItem('rentrumors.seenVersion', ${JSON.stringify(CUR_VER)}), 1)`);
    await go();
    await ev('document.querySelector("#tut").checked = false; document.querySelector("[data-act=new]").click();');
    await sleep(250);
    const sp1 = await ev(`(() => {
      const card = document.querySelector('.spot-card'), hi = document.querySelector('.spot-hi');
      if (!card || !hi) return null;
      const r = card.getBoundingClientRect();
      return { badge: card.querySelector('.spot-badge')?.textContent, title: card.querySelector('h3')?.textContent, cta: card.querySelector('[data-act^=spotgo]')?.dataset.act, out: r.right > innerWidth + 1 || r.left < -1, hasOracleHi: hi.classList.contains('oracle'), conflict: document.querySelectorAll('.tut-off.spot-hi').length };
    })()`);
    assert.ok(sp1 && sp1.badge.includes('1/3') && sp1.cta === 'spotgo:0' && sp1.hasOracleHi && !sp1.out && sp1.conflict === 0, 'Spotlight ก้าว 1 ผิดพลาด: ' + JSON.stringify(sp1));
    await snap('01_spotlight_step1_360');

    // กด CTA ก้าว 1 -> เปิดโต๊ะหมอดู -> ปิด -> ก้าว 2/3 ต้องโผล่ต่อทันที
    await ev('document.querySelector(".spot-card [data-act=\'spotgo:0\']").click()');
    await sleep(200);
    assert.equal(await ev('document.querySelector("#dlg").open'), true, 'ก้าว 1 ต้องเปิดหน้าต่างหมอดู');
    await ev('document.querySelector("#dlg [data-act=close]").click()');
    await sleep(200);
    const sp2Check = await ev(`(() => {
      const card = document.querySelector('.spot-card');
      return card ? { badge: card.querySelector('.spot-badge')?.textContent, cta: card.querySelector('[data-act^=spotgo]')?.dataset.act } : null;
    })()`);
    assert.ok(sp2Check && sp2Check.badge.includes('2/3') && sp2Check.cta === 'spotgo:1', 'ปิดหมอดูแล้ว Spotlight ก้าว 2/3 ต้องโผล่: ' + JSON.stringify(sp2Check));
    // กดข้ามด้วยปุ่มข้ามในอีกเกมหนึ่งเพื่อทดสอบทั้งสองเส้นทาง
    await ev(`(localStorage.clear(), localStorage.setItem('rentrumors.seenVersion', ${JSON.stringify(CUR_VER)}), 1)`);
    await go();
    await ev('document.querySelector("#tut").checked = false; document.querySelector("[data-act=new]").click();');
    await sleep(200);
    await ev('document.querySelector(".spot-card [data-act=spotdone]").click()');
    await sleep(150);
    assert.equal(await ev('!!document.querySelector(".spot-card") || localStorage.getItem("rentrumors.spotDay1.v1") !== "1"'), false, 'กดข้าม Spotlight ต้องปิดและจำสถานะ');

    // ========================================================================
    // 2) ตึก 5 ชั้น 15 ห้อง + ชั้นรับรอง 3 จุด + ซุ้มหมอดูซ้าย + ปุ่มซูม (.scene.overview)
    //    ตรวจทั้ง 360×740, 390×844 และ Desktop 1280×800 + ไม่มีป้ายบังหน้าหุ่น / ไม่ล้นจอ
    // ========================================================================
    const s5 = full5FloorSave(2);
    const packed5 = packLocalSave(s5, false);

    for (const [w, h, mobile, tag] of [[360, 740, true, '360'], [390, 844, true, '390'], [1280, 800, false, '1280']]) {
      await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: mobile ? 2 : 1, mobile });
      await ev(`(localStorage.clear(), localStorage.setItem('rentrumors.seenVersion', ${JSON.stringify(CUR_VER)}), localStorage.setItem('rentrumors.spotDay1.v1', '1'), localStorage.setItem('rentrumors.save.v2', ${JSON.stringify(packed5)}), 1)`);
      await go();
      await ev('document.querySelector("[data-act=cont]").click()');
      await sleep(300);

      const layout = await ev(`(() => {
        const overflow = document.documentElement.scrollWidth > innerWidth + 1;
        const rooms = [...document.querySelectorAll('.room')];
        const lobby = document.querySelector('.lobby-row');
        const floor1 = document.querySelector('[data-act="room:101"]');
        const oracle = document.querySelector('.lot.l .oracle');
        const zoomBtn = document.querySelector('.zoom-pm');
        const lobbySlots = lobby ? lobby.querySelectorAll('.lobby-slot').length : 0;
        const lobbyBelowFloor1 = lobby && floor1 ? lobby.getBoundingClientRect().top >= floor1.getBoundingClientRect().bottom - 4 : false;
        const oracleLeftOfBld = oracle && floor1 ? oracle.getBoundingClientRect().right <= floor1.getBoundingClientRect().left + 12 : false;
        // ตรวจว่าป้ายสถานะ (.tags) ไม่ทับหน้าหุ่น (.doll .head) ในห้องที่มีผู้เช่า + ความสูงห้องโหมดปกติ >= 96px + ปุ่มซูมไม่ทับห้อง
        const zr = zoomBtn ? zoomBtn.getBoundingClientRect() : null;
        const vr = document.querySelector('.view')?.getBoundingClientRect();
        let faceOverlap = [], zoomOverlap = [], minRoomH = Infinity;
        for (const rm of rooms) {
          const rr = rm.getBoundingClientRect();
          if (rr.height < minRoomH) minRoomH = Math.round(rr.height);
          if (zr && vr) {
            const topVis = Math.max(rr.top, vr.top), botVis = Math.min(rr.bottom, vr.bottom);
            const leftVis = Math.max(rr.left, vr.left), rightVis = Math.min(rr.right, vr.right);
            const zix = Math.max(0, Math.min(zr.right, rightVis) - Math.max(zr.left, leftVis));
            const ziy = Math.max(0, Math.min(zr.bottom, botVis) - Math.max(zr.top, topVis));
            if (zix * ziy > 1) zoomOverlap.push({ room: rm.dataset.act, area: Math.round(zix * ziy) });
          }
          const tags = rm.querySelector('.tags'), head = rm.querySelector('.doll .head');
          if (!tags || !head || !tags.children.length) continue;
          const tr = tags.getBoundingClientRect(), hr = head.getBoundingClientRect();
          const ix = Math.max(0, Math.min(tr.right, hr.right) - Math.max(tr.left, hr.left));
          const iy = Math.max(0, Math.min(tr.bottom, hr.bottom) - Math.max(tr.top, hr.top));
          if (ix * iy > 12) faceOverlap.push({ room: rm.dataset.act, area: Math.round(ix * iy) });
        }
        const zoomHasEmoji = zoomBtn ? /[🔍🔎]/u.test(zoomBtn.textContent) : false;
        return { overflow, roomCount: rooms.length, hasLobby: !!lobby, lobbySlots, lobbyBelowFloor1, oracleLeftOfBld, hasZoomBtn: !!zoomBtn, faceOverlap, zoomOverlap, minRoomH, zoomHasEmoji };
      })()`);

      assert.equal(layout.overflow, false, `จอ ${tag} ล้นแนวนอน`);
      assert.equal(layout.roomCount, 15, `จอ ${tag} ต้องแสดงครบ 15 ห้อง`);
      assert.equal(layout.hasLobby && layout.lobbySlots === 3, true, `จอ ${tag} ต้องมีชั้นรับรองครบ 3 จุด (got ${layout.lobbySlots})`);
      assert.equal(layout.lobbyBelowFloor1, true, `จอ ${tag} ชั้นรับรองต้องอยู่ใต้ชั้น 1`);
      assert.equal(layout.oracleLeftOfBld, true, `จอ ${tag} ซุ้มหมอดูต้องอยู่ฝั่งซ้าย`);
      assert.equal(layout.hasZoomBtn, true, `จอ ${tag} ต้องมีปุ่มซูม 5 ชั้น`);
      assert.equal(layout.zoomHasEmoji, false, `จอ ${tag} ปุ่มซูมห้ามมีอีโมจิซ้อน SVG`);
      assert.ok(layout.minRoomH >= 96, `จอ ${tag} โหมดปกติความสูงห้องต้อง >= 96px (got ${layout.minRoomH}px)`);
      assert.deepEqual(layout.faceOverlap, [], `จอ ${tag} ป้ายสถานะ (.tags) ห้ามทับหน้าหุ่น (.doll .head): ${JSON.stringify(layout.faceOverlap)}`);
      assert.deepEqual(layout.zoomOverlap, [], `จอ ${tag} ปุ่มซูม (.zoom-btn) ห้ามทับห้อง: ${JSON.stringify(layout.zoomOverlap)}`);
      if (tag === '360' || tag === '390' || tag === '1280') await snap(`02_building_5floors_${tag}`);

      // กดปุ่มซูม -> เช็ก .scene.overview + audioState().overview === true + ซ่อน .wave + ปุ่มซูมไม่ทับห้อง
      await ev('document.querySelector("[data-act=zoomout]").click()');
      await sleep(250);
      const ov = await ev(`(() => {
        const wavesVisible = [...document.querySelectorAll('.scene.overview .wave')].filter(w => getComputedStyle(w).display !== 'none').length;
        const zr = document.querySelector('.zoom-pm')?.getBoundingClientRect();
        const vr = document.querySelector('.view')?.getBoundingClientRect();
        const zOver = zr && vr ? [...document.querySelectorAll('.room')].filter(rm => {
          // โหมด overview เลื่อนได้ (V.1.2) ห้องที่เลื่อนพ้นกรอบ .view ถูกตัดทิ้ง จึงนับเฉพาะส่วนที่มองเห็นจริง
          const b = rm.getBoundingClientRect();
          const rr = { left: Math.max(b.left, vr.left), right: Math.min(b.right, vr.right), top: Math.max(b.top, vr.top), bottom: Math.min(b.bottom, vr.bottom) };
          const ix = Math.max(0, Math.min(zr.right, rr.right) - Math.max(zr.left, rr.left));
          const iy = Math.max(0, Math.min(zr.bottom, rr.bottom) - Math.max(zr.top, rr.top));
          return ix * iy > 1;
        }).length : 0;
        const zoomHasEmoji = /[🔍🔎]/u.test(document.querySelector('.zoom-pm')?.textContent || '');
        return {
          hasOverview: !!document.querySelector('.scene.overview'),
          audioOv: window.rrAudio?.getState()?.overview === true,
          overflow: document.documentElement.scrollWidth > innerWidth + 1,
          wavesVisible,
          zOver,
          zoomHasEmoji,
        };
      })()`);
      assert.equal(ov.hasOverview, true, `จอ ${tag} กดซูมแล้วต้องเข้า .scene.overview`);
      assert.equal(ov.audioOv, true, `จอ ${tag} audio overview flag ต้องเป็น true`);
      assert.equal(ov.overflow, false, `จอ ${tag} โหมด overview ห้ามล้นแนวนอน`);
      assert.equal(ov.wavesVisible, 0, `จอ ${tag} โหมด overview ต้องซ่อน .wave`);
      assert.equal(ov.zOver, 0, `จอ ${tag} โหมด overview ปุ่มซูมห้ามทับห้อง`);
      assert.equal(ov.zoomHasEmoji, false, `จอ ${tag} โหมด overview ปุ่มซูมห้ามมีอีโมจิซ้อน SVG`);
      if (tag === '360' || tag === '390') await snap(`03_overview_5floors_${tag}`);
      // กดซูมกลับ
      await ev('document.querySelector("[data-act=zoomin]").click()');
      await sleep(200);
    }

    // ใช้จอ 360×740 สำหรับทดสอบฟีเจอร์ย่อยทั้งหมด (จอเล็กที่สุดในด่าน 5)
    await send('Emulation.setDeviceMetricsOverride', { width: 360, height: 740, deviceScaleFactor: 2, mobile: true });
    await sleep(150);

    // ========================================================================
    // 3) หน้าต่างจัดการห้อง 2 แท็บ (กันป่วน vs แต่งห้อง 11 ชิ้น + พรีวิว + เกรดห้อง + คืน 50% + ล็อก 404)
    // ========================================================================
    await ev('document.querySelector("[data-act=\'room:101\']").click()');
    await sleep(200);
    const tabDef = await ev(`(() => {
      const d = document.querySelector('#dlg .dl');
      const tabs = [...d.querySelectorAll('.tab')].map(t => t.textContent.trim());
      const defItems = d.querySelectorAll('[data-act^="buy:101:"]').length;
      const mvBtn = d.querySelector('.move-btn');
      const mvDir = mvBtn ? getComputedStyle(mvBtn).flexDirection : '';
      const mvEmoji = mvBtn ? /[🔀]/u.test(mvBtn.textContent) : false;
      const tabEmoji = tabs.some(t => /[🛡🛋]/u.test(t));
      return { tabs, defItems, over: d.scrollWidth > d.clientWidth + 1, hasGrade: !!d.querySelector('.grade-pill'), mvDir, mvEmoji, tabEmoji };
    })()`);
    assert.equal(tabDef.tabs.length, 2, 'หน้าต่างห้องต้องมี 2 แท็บ');
    assert.equal(tabDef.defItems, 5, 'แท็บกันป่วนต้องมี 5 ชิ้น');
    assert.equal(tabDef.hasGrade, true, 'ต้องมีป้ายเกรดห้อง');
    assert.equal(tabDef.over, false, 'หน้าต่างห้องแท็บกันป่วนล้นขอบ 360px');
    assert.equal(tabDef.mvDir, 'column', 'ปุ่มย้าย/สลับห้อง (.move-btn) ต้องเรียงแนวตั้ง flex-direction:column');
    assert.equal(tabDef.mvEmoji, false, 'ปุ่มย้าย/สลับห้องห้ามมีอีโมจิซ้อน SVG');
    assert.equal(tabDef.tabEmoji, false, 'แท็บห้องห้ามมีอีโมจิซ้อน SVG');

    // สลับไปแท็บแต่งห้อง -> ตรวจเฟอร์ฯ 11 ชิ้น + พรีวิว SVG -> ซื้อเตียงไม้แล้วซื้อเตียงหรูทับ (คืน 50%)
    await ev('document.querySelector("#dlg [data-act=\'rtab:101:comfort\']").click()');
    await sleep(200);
    const tabComf = await ev(`(() => {
      const d = document.querySelector('#dlg .dl');
      const furnBtns = [...d.querySelectorAll('[data-act^="buyf:101:"]')];
      const svgPreviews = furnBtns.filter(b => b.querySelector('svg')).length;
      return { count: furnBtns.length, svgPreviews, over: d.scrollWidth > d.clientWidth + 1 };
    })()`);
    assert.equal(tabComf.count, 17, 'แท็บแต่งห้องต้องมีเฟอร์นิเจอร์ครบ 17 ชิ้น');
    assert.equal(tabComf.svgPreviews, 17, 'เฟอร์นิเจอร์ทั้ง 17 ชิ้นต้องมีภาพพรีวิว SVG');
    assert.equal(tabComf.over, false, 'หน้าต่างห้องแท็บแต่งห้องล้นขอบ 360px');
    await snap('04_room_comfort_11furn_360');

    // ซื้อ bed_wood -> ยืนยัน -> เช็กข้อความขายคืน 50% บนปุ่ม bed_luxury
    await ev('document.querySelector("#dlg [data-act=\'buyf:101:bed_wood\']").click()');
    await sleep(150);
    await ev('document.querySelector("#dlg [data-act=\'okbuyf:101:bed_wood\']").click()');
    await sleep(200);
    const refundTxt = await ev('document.querySelector("#dlg [data-act=\'buyf:101:bed_luxury\']")?.innerText || ""');
    assert.ok(refundTxt.includes('คืน 50%') && refundTxt.includes('700'), 'ต้องแจ้งขายชิ้นเก่าคืน 50% (฿700): ' + refundTxt);
    await ev('document.querySelector("#dlg [data-act=close]").click()');
    await sleep(150);

    // ตรวจห้อง 404 ล็อกผนังสีสด แต่ซื้อ decor_shrine ได้
    await ev('document.querySelector("[data-act=\'room:404\']").click()');
    await sleep(200);
    const lock404 = await ev(`(() => {
      const wallBtn = document.querySelector("#dlg [data-act='buyf:404:wall_luxury']");
      const shrineBtn = document.querySelector("#dlg [data-act='buyf:404:decor_shrine']");
      return { wallDis: !!wallBtn?.disabled, wallTxt: wallBtn?.innerText || '', shrineDis: !!shrineBtn?.disabled };
    })()`);
    assert.equal(lock404.wallDis, true, 'ห้อง 404 ต้องล็อกผนังสีสด');
    assert.ok(lock404.wallTxt.includes('404'), 'ห้อง 404 ต้องแจ้งเหตุล็อกผนัง');
    assert.equal(lock404.shrineDis, false, 'ห้อง 404 ต้องซื้อหิ้งสายมูได้');
    await ev('document.querySelector("#dlg [data-act=close]").click()');
    await sleep(150);

    // ========================================================================
    // 4) ย้าย/สลับห้อง + เตือนสายหรูห้องดูจน
    // ========================================================================
    await ev('document.querySelector("[data-act=\'room:101\']").click()');
    await sleep(150);
    await ev('document.querySelector("#dlg [data-act=\'move:101\']").click()');
    await sleep(200);
    const moveInfo = await ev(`(() => {
      const d = document.querySelector('#dlg .dl');
      const dr = d.getBoundingClientRect();
      const culprits = [...d.querySelectorAll('*')].filter(el => el.getBoundingClientRect().right > dr.right + 0.5).map(el => ({ tag: el.tagName, cls: el.className, w: Math.round(el.getBoundingClientRect().width), right: Math.round(el.getBoundingClientRect().right), dRight: Math.round(dr.right), txt: el.textContent.slice(0, 30) }));
      const bossBtn = d.querySelector("[data-act='okmove:101:302']");
      const emptyBtn = d.querySelector("[data-act='okmove:101:401']");
      return { over: d.scrollWidth > d.clientWidth + 1, sw: d.scrollWidth, cw: d.clientWidth, culprits: culprits.slice(0, 5), bossRefuse: bossBtn?.classList.contains('refuse'), hasEmpty: !!emptyBtn };
    })()`);
    await snap('05_move_swap_dialog_360');
    assert.equal(moveInfo.over, false, 'หน้าต่างย้ายห้อง (moveDlg) ห้ามล้นขอบแนวนอนบนจอ 360px: ' + JSON.stringify(moveInfo));
    assert.equal(moveInfo.bossRefuse, true, 'บอสเคต้องขึ้นป้ายไม่ยอมย้าย');
    assert.equal(moveInfo.hasEmpty, true, 'ต้องมีห้องว่าง 401 ให้ย้ายได้');

    // ย้ายป้าต้อยจาก 101 -> 401
    await ev('document.querySelector("#dlg [data-act=\'okmove:101:401\']").click()');
    await sleep(200);
    assert.ok(await ev('document.querySelector("[data-act=\'room:401\']")?.innerText.includes("ป้าต้อย")'), 'ป้าต้อยต้องย้ายไปห้อง 401');

    // รับคุณหนูแพร (สายหรู) เข้าห้อง 403 (ห้องดูจน) -> ต้องเด้งเตือนก่อน แต่ยังกดรับเข้าได้
    await ev('document.querySelector("[data-act=\'place:prae\']").click()');
    await sleep(150);
    await ev('document.querySelector("[data-act=\'room:403\']").click()');
    await sleep(200);
    const poorWarn = await ev(`(() => {
      const d = document.querySelector('#dlg .dl');
      const closeBtns = d ? d.querySelectorAll('[data-act="close"]').length : 0;
      const tipText = d?.querySelector('.jit-tip span')?.textContent?.trim() || '';
      const hintText = d?.querySelector('p.hint')?.textContent?.trim() || '';
      return { open: document.querySelector('#dlg').open, txt: d?.innerText || '', hasOk: !!d?.querySelector('[data-act="okplace:prae:403"]'), over: d ? d.scrollWidth > d.clientWidth + 1 : true, closeBtns, dupHint: !!tipText && tipText === hintText };
    })()`);
    assert.equal(poorWarn.open && poorWarn.hasOk && !poorWarn.over, true, 'ป๊อปอัปเตือนห้องดูจนต้องขึ้นและไม่ล้น: ' + JSON.stringify(poorWarn));
    assert.equal(poorWarn.closeBtns, 1, 'ป๊อปอัปเตือนห้องดูจนห้ามมีปุ่มปิดซ้ำ (got ' + poorWarn.closeBtns + ')');
    assert.equal(poorWarn.dupHint, false, 'ป๊อปอัปเตือนห้องดูจนห้ามแสดงข้อความแนะนำซ้ำ 2 บรรทัดติดกัน');
    await snap('06_poor_room_warning_360');
    await ev('document.querySelector("#dlg [data-act=\'okplace:prae:403\']").click()');
    await sleep(200);
    assert.ok(await ev('document.querySelector("[data-act=\'room:403\']")?.innerText.includes("แพร")'), 'หลังกดยืนยัน คุณหนูแพรต้องเข้าห้อง 403');

    // ========================================================================
    // 5) ภาพฉากนิ่งอีเวนต์ใหญ่สัปดาห์ 5-6 (เจ๊ปุ๊ก / บิลช็อก) & คืนปลด 404 — ตรวจทั้ง 360×740 และ 390×844
    // ========================================================================
    const evSave = full5FloorSave(1);
    evSave.phase = 'evening';
    evSave.incidents = [];
    evSave.visitor = 'jae_pook';
    for (const [ew, eh, etag] of [[360, 740, '360'], [390, 844, '390']]) {
      await send('Emulation.setDeviceMetricsOverride', { width: ew, height: eh, deviceScaleFactor: 2, mobile: true });
      await ev(`(localStorage.setItem('rentrumors.save.v2', ${JSON.stringify(packLocalSave(evSave, false))}), 1)`);
      await go();
      await ev('document.querySelector("[data-act=cont]").click()');
      await sleep(300);
      const evSceneCheck = await ev(`(() => {
        const wrap = document.querySelector('.sheet .ev-scene-wrap');
        const svg = wrap?.querySelector('.event-scene');
        const stamp = wrap?.querySelector('.ev-stamp');
        const sheet = document.querySelector('.sheet');
        const cs = document.querySelector('.sheet .case');
        const vf = cs?.querySelector('.vf');
        const h3 = cs?.querySelector('h3');
        const say = cs?.querySelector('p.say');
        const acts = cs?.querySelector('.acts');
        if (!wrap || !cs || !vf || !h3 || !say || !acts) return { ok: false };
        const wr = wrap.getBoundingClientRect(), cr = cs.getBoundingClientRect();
        const vfr = vf.getBoundingClientRect(), h3r = h3.getBoundingClientRect(), sr = say.getBoundingClientRect(), ar = acts.getBoundingClientRect();
        return {
          ok: true,
          hasWrap: !!wrap, hasSvg: !!svg, hasStamp: !!stamp,
          over: sheet ? sheet.scrollWidth > sheet.clientWidth + 1 : true,
          wrapH: Math.round(wr.height),
          actsPos: getComputedStyle(acts).position,
          sayAboveActs: ar.top >= sr.bottom - 1 && ar.top >= h3r.bottom - 1 && ar.top >= vfr.bottom - 1,
          sayVisibleInCase: sr.top >= cr.top - 1 && sr.bottom <= cr.bottom + 1 && h3r.top >= cr.top - 1 && vfr.height > 10,
        };
      })()`);
      assert.equal(evSceneCheck.ok && evSceneCheck.hasWrap && evSceneCheck.hasSvg && evSceneCheck.hasStamp && !evSceneCheck.over, true, `ฉากนิ่งอีเวนต์เจ๊ปุ๊ก (${etag}) ผิดพลาด: ` + JSON.stringify(evSceneCheck));
      assert.ok(evSceneCheck.wrapH <= 116, `จอ ${etag} ความสูง .ev-scene-wrap ต้อง <= 116px (got ${evSceneCheck.wrapH}px)`);
      assert.notEqual(evSceneCheck.actsPos, 'sticky', `จอ ${etag} .acts ในอีเวนต์ฉากนิ่งห้ามติด sticky ทับบทพูด`);
      assert.equal(evSceneCheck.sayAboveActs, true, `จอ ${etag} ปุ่ม .acts ห้ามบังหน้า/ชื่อ/บทพูดแขก: ` + JSON.stringify(evSceneCheck));
      assert.equal(evSceneCheck.sayVisibleInCase, true, `จอ ${etag} หน้า/ชื่อ/บทพูด .say ต้องมองเห็นได้ในกรอบการ์ด: ` + JSON.stringify(evSceneCheck));
      if (etag === '360') await snap('07_event_scene_jae_pook_360');
    }
    await send('Emulation.setDeviceMetricsOverride', { width: 360, height: 740, deviceScaleFactor: 2, mobile: true });

    // คืนปลดห้อง 404: ใส่ justUnlocked404 ในเซฟแล้วโหลด -> ต้องเปิด modal ฉาก event_unlock_404
    const u4Save = full5FloorSave(3);
    u4Save.justUnlocked404 = { day: u4Save.day, pos404: 3, title: 'คืนอาถรรพ์: ประตูห้อง 404 แง้มเปิดเอง!', banner: 'ลมเย็นวูบออกมาจากชั้น 4', oracleComment: 'อาจารย์ว่าคืนนี้มีแขกพิเศษนะคุณน้อง' };
    await ev(`(localStorage.setItem('rentrumors.save.v2', ${JSON.stringify(packLocalSave(u4Save, false))}), 1)`);
    await go();
    await ev('document.querySelector("[data-act=cont]").click()');
    await sleep(300);
    const u4Dlg = await ev(`(() => ({ open: document.querySelector('#dlg').open, hasScene: !!document.querySelector('#dlg .event-scene'), hasStamp: !!document.querySelector('#dlg .ev-stamp'), txt: document.querySelector('#dlg')?.innerText || '' }))()`);
    assert.equal(u4Dlg.open && u4Dlg.hasScene && u4Dlg.hasStamp && u4Dlg.txt.includes('404'), true, 'ฉากคืนปลด 404 ไม่แสดง');
    await ev('document.querySelector("#dlg [data-act=close]").click()');
    await sleep(150);

    // ========================================================================
    // 6) ปุ่มเสียง 3 จังหวะ + คำใบ้ iPhone + เสียงกันสปอยล์ + ปุ่มแจ้งบั๊ก + RR2./ไฟล์เซฟ (ตรวจทั้ง 360×740 และ 390×844)
    // ========================================================================
    for (const [sw, sh, stag] of [[360, 740, '360'], [390, 844, '390']]) {
      await send('Emulation.setDeviceMetricsOverride', { width: sw, height: sh, deviceScaleFactor: 2, mobile: true });
      await sleep(100);
      await ev('document.querySelector("[data-act=set]").click()');
      await sleep(180);
      const setCheck = await ev(`(() => {
        const d = document.querySelector('#dlg .dl');
        const m0 = window.rrAudio.getState().mode;
        const hint = d.querySelector('.audio-hint')?.textContent || '';
        const saveNote = d.querySelector('.save-note')?.textContent || '';
        const hasBug = !!d.querySelector('[data-act=bug]');
        const hasExp = !!d.querySelector('[data-act=export]');
        const hasImp = !!d.querySelector('[data-act=import]');
        return { m0, hint, saveNote, hasBug, hasExp, hasImp, over: d.scrollWidth > d.clientWidth + 1 };
      })()`);
      assert.equal(setCheck.m0, 'all');
      assert.ok(setCheck.hint.includes('iPhone'), `จอ ${stag} ต้องมีคำใบ้ iPhone ในหน้าตั้งค่า`);
      assert.ok(setCheck.saveNote.includes('เกมเซฟอัตโนมัติในเบราว์เซอร์นี้'), `จอ ${stag} ต้องมีป้ายแจ้งเตือนเซฟอัตโนมัติในหน้าตั้งค่า`);
      assert.equal(setCheck.hasBug && setCheck.hasExp && setCheck.hasImp && !setCheck.over, true, `จอ ${stag} หน้าตั้งค่าไม่ครบหรือล้น`);

      // ตรวจหน้าคัดลอกรหัส/บันทึกไฟล์เซฟ (RR2. + ปุ่ม savefile ไม่ล้น)
      await ev('document.querySelector("#dlg [data-act=export]").click()');
      await sleep(150);
      const expCheck = await ev(`(() => {
        const d = document.querySelector('#dlg .dl'), ta = document.querySelector('#savecode'), sf = d?.querySelector('[data-act=savefile]');
        return { prefix: ta?.value.slice(0, 4) || '', len: ta?.value.length || 0, hasSaveFile: !!sf, over: d ? d.scrollWidth > d.clientWidth + 1 : true };
      })()`);
      assert.equal(expCheck.prefix, 'RR2.', `จอ ${stag} รหัสเซฟต้องขึ้นต้นด้วย RR2.`);
      assert.ok(expCheck.len < 2000, `จอ ${stag} รหัส RR2. ต้องสั้นกว่า 2,000 ตัวอักษร (ได้ ${expCheck.len})`);
      assert.equal(expCheck.hasSaveFile && !expCheck.over, true, `จอ ${stag} หน้าบันทึกไฟล์เซฟไม่ครบหรือล้น`);

      // ตรวจหน้านำเข้า (ปุ่ม loadfile ไม่ล้น)
      await ev('document.querySelector("#dlg [data-act=close]").click()');
      await sleep(100);
      await ev('document.querySelector("[data-act=set]").click()');
      await sleep(120);
      await ev('document.querySelector("#dlg [data-act=import]").click()');
      await sleep(150);
      const impCheck = await ev(`(() => {
        const d = document.querySelector('#dlg .dl'), lf = d?.querySelector('[data-act=loadfile]');
        return { hasLoadFile: !!lf, over: d ? d.scrollWidth > d.clientWidth + 1 : true };
      })()`);
      assert.equal(impCheck.hasLoadFile && !impCheck.over, true, `จอ ${stag} หน้านำเข้าไฟล์เซฟไม่ครบหรือล้น`);
      await ev('document.querySelector("#dlg [data-act=close]").click()');
      await sleep(100);
    }
    await send('Emulation.setDeviceMetricsOverride', { width: 360, height: 740, deviceScaleFactor: 2, mobile: true });
    await ev('document.querySelector("[data-act=set]").click()');
    await sleep(180);
    await snap('08_settings_audio_rr2_bug_360');

    // วนปุ่มเสียง 3 จังหวะ all -> sfx -> off -> all
    const modesSeen = [];
    for (let k = 0; k < 3; k++) {
      await ev('document.querySelector("#dlg [data-act=mute]").click()');
      await sleep(120);
      modesSeen.push(await ev('window.rrAudio.getState().mode'));
    }
    assert.deepEqual(modesSeen, ['sfx', 'off', 'all'], 'ปุ่มเสียงต้องวน 3 จังหวะครบ');

    // ตรวจเสียงกันสปอยล์ใน Web Audio จริง (fallback:null ต้องถูกบล็อก return false และ isSecretSfx=true)
    const audioGuard = await ev(`(() => ({
      isSecret: window.rrAudio.isSecretSfx('siren') && window.rrAudio.isSecretSfx('ghost'),
      interviewBlocked: window.rrAudio.playCaseSfx('siren', { phase: 'interview', joined: false, known: false, fallback: null }),
      unjoinedBlocked: window.rrAudio.playCaseSfx('ghost', { joined: false, known: false, fallback: null }),
      joinedAllowed: window.rrAudio.playCaseSfx('ghost', { joined: true, known: false, col: 1 }),
    }))()`);
    assert.equal(audioGuard.isSecret, true, 'siren/ghost ต้องอยู่ใน SECRET_SFX');
    assert.equal(audioGuard.interviewBlocked, false, 'SECRET_SFX ห้ามดังตอนสัมภาษณ์');
    assert.equal(audioGuard.unjoinedBlocked, false, 'SECRET_SFX ห้ามดังก่อนย้ายเข้า');
    assert.equal(audioGuard.joinedAllowed, true, 'SECRET_SFX ต้องดังได้หลังย้ายเข้า');

    // ปุ่มแจ้งบั๊ก: ไม่มีทั้งรหัส RR1. และ RR2. หรือข้อมูลลับหลุด
    await ev('document.querySelector("#dlg [data-act=bug]").click()');
    await sleep(150);
    const bugTxt = await ev('document.querySelector("#bugbox")?.value || ""');
    assert.ok(bugTxt.includes('หอนี้มีเรื่อง') && bugTxt.includes('5 ชั้น') && !bugTxt.includes('RR1.') && !bugTxt.includes('RR2.'), 'ข้อมูลแจ้งบั๊กไม่ถูกต้อง: ' + bugTxt);
    await ev('document.querySelector("#dlg [data-act=close]").click()');
    await sleep(150);

    // ========================================================================
    // 7) การ์ดแชร์ 5 ชั้น 15 ห้อง 42 วัน (pos404 = 1/2/3) — วัดพิกัดตราประทับไม่ทับคำว่า "อยู่" หรือกล่องสถิติ
    // ========================================================================
    for (const pos of [1, 2, 3]) {
      const winSave = full5FloorSave(pos);
      winSave.day = 42;
      winSave.phase = 'over';
      winSave.result = 'win';
      await ev(`(localStorage.setItem('rentrumors.save.v2', ${JSON.stringify(packLocalSave(winSave, false))}), 1)`);
      await go();
      await sleep(250);
      const cardGeom = await ev(`(() => {
        const svgStr = window.rrCards.report();
        const host = document.createElement('div');
        host.style.cssText = 'position:fixed;left:0;top:0;width:540px;height:960px;z-index:99999;background:#fff';
        host.innerHTML = svgStr;
        document.body.appendChild(host);
        const svg = host.querySelector('svg');
        const stampG = [...svg.querySelectorAll('g')].find(g => (g.getAttribute('transform') || '').includes('rotate(-5'));
        const sr = stampG.getBoundingClientRect();
        const texts = [...svg.querySelectorAll('text')].filter(t => !stampG.contains(t));
        const overlaps = [];
        for (const t of texts) {
          const tr = t.getBoundingClientRect();
          const ix = Math.max(0, Math.min(sr.right, tr.right) - Math.max(sr.left, tr.left));
          const iy = Math.max(0, Math.min(sr.bottom, tr.bottom) - Math.max(sr.top, tr.top));
          if (ix * iy > 1) overlaps.push({ text: t.textContent, area: Math.round(ix * iy) });
        }
        const txtAll = svg.textContent;
        host.remove();
        return { overlaps, has404Pos: txtAll.includes(${JSON.stringify(pos === 1 ? '404 ช่องซ้าย' : pos === 2 ? '404 ช่องกลาง' : '404 ช่องขวา')}), has42: txtAll.includes('42'), hasBrand: txtAll.includes('Nosy Landlord') };
      })()`);
      assert.deepEqual(cardGeom.overlaps, [], `pos404=${pos} ตราประทับทับตัวหนังสือ: ${JSON.stringify(cardGeom.overlaps)}`);
      assert.equal(cardGeom.has404Pos && cardGeom.has42 && cardGeom.hasBrand, true, `pos404=${pos} การ์ดแชร์ขาดข้อมูล`);
      if (pos === 2) {
        // แคปภาพการ์ดแชร์จริงขนาด 540x960 เพื่อตรวจตาเปล่า
        await send('Emulation.setDeviceMetricsOverride', { width: 540, height: 960, deviceScaleFactor: 1, mobile: false });
        await ev(`(() => { const h = document.createElement('div'); h.id='qa-card'; h.style.cssText='position:fixed;inset:0;z-index:99999;background:#fff'; h.innerHTML=window.rrCards.report(); document.body.appendChild(h); })()`);
        await sleep(150);
        await snap('09_share_card_42days_pos2');
        await ev('document.querySelector("#qa-card")?.remove()');
      }
    }

    assert.deepEqual(pageErrors, [], 'พบ uncaught page error: ' + JSON.stringify(pageErrors));
    assert.deepEqual(consoleErrors, [], 'พบ console.error: ' + JSON.stringify(consoleErrors));
  } finally {
    try { ws?.close(); } catch {}
    proc.kill();
    srv.close();
    await sleep(400);
    try { rmSync(prof, { recursive: true, force: true }); } catch {}
  }
});
