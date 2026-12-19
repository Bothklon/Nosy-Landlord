// v0.7.2: ลดอาการกินแบต/เครื่องร้อนบนมือถือ (iPhone 16 Pro ตึก 3 ชั้น) + ปุ่มเลี้ยงกาแฟผู้พัฒนาบนหน้าปก/หน้าจบเกม/ตั้งค่า
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { E } from '../tools/load.mjs';
import { findBrowser } from '../tools/layout-check.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url)).replace(/[\\/]$/, '');
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = fs.readFileSync(new URL('../src/style.css', import.meta.url), 'utf8') + '\n' + fs.readFileSync(new URL('../src/paper.css', import.meta.url), 'utf8');
const ui = fs.readFileSync(new URL('../src/ui.js', import.meta.url), 'utf8');
const audio = fs.readFileSync(new URL('../src/audio.js', import.meta.url), 'utf8');

test('ไม่มีฟิลเตอร์ SVG หนัก (feTurbulence / feMorphology / mix-blend-mode) และไม่มีแอนิเมชัน background-position ตลอดเวลา', () => {
  assert.ok(!/feTurbulence|feMorphology/i.test(html + css + ui), 'ยังมี feTurbulence หรือ feMorphology หลงเหลือ');
  assert.ok(!/mix-blend-mode\s*:/i.test(css), 'ยังมี mix-blend-mode ใน CSS');
  assert.ok(!/@keyframes\s+flow\b|background-position\s*:/i.test(css), 'ยังมีแอนิเมชัน background-position บนแถบค่า HUD');
  assert.ok(!/drop-shadow\(/i.test(css), 'ยังมี filter: drop-shadow() ใน CSS ที่ทำให้ Safari iOS ร้อน');
});

test('CSS หยุดแอนิเมชันฉากหลังอัตโนมัติเมื่อเปิดแชตหรือหน้าต่างทับ และห้องแยกชั้นเรนเดอร์', () => {
  assert.match(css, /\.scene\[inert\][^{]*\{[^}]*animation-play-state\s*:\s*paused/);
  assert.match(css, /dlg-open[^{]*\{[^}]*animation-play-state\s*:\s*paused/);
  assert.match(css, /\.scene\s+\.room\{[^}]*contain\s*:\s*layout\s+style\s+paint/);
  assert.ok(ui.includes("classList.add('dlg-open')") && ui.includes("classList.remove('dlg-open')"));
});

test('audio.js ไม่เฝ้าการเปลี่ยน style ตอนปัดตึก และพักระบบเสียงเมื่อพับจอหรือปิดเสียง', () => {
  assert.ok(!/attributeFilter\s*:\s*\[[^\]]*'style'/.test(audio), 'MutationObserver ยังจับ style ตอนปัดตึก');
  assert.match(audio, /observe\(appEl,\s*\{\s*childList:\s*true\s*\}\)/);
  assert.match(audio, /document\.hidden[\s\S]*?ctx\.suspend\(\)/);
  assert.match(audio, /toggleMute[\s\S]*?ctx\.suspend\(\)/);
});

test('ปุ่มค่ากาแฟผู้พัฒนาและไฟล์ QR พร้อมใช้งานบนหน้าปก หน้าจบเกม และตั้งค่า', () => {
  const qrPath = new URL('../src/assets/support/qr.png', import.meta.url);
  assert.ok(fs.existsSync(qrPath), 'ไม่พบไฟล์ src/assets/support/qr.png');
  assert.ok(fs.statSync(qrPath).size > 1000, 'ไฟล์ QR ว่างหรือเล็กผิดปกติ');
  assert.ok(!/fetch\(QR,\s*\{\s*method:\s*'HEAD'/.test(ui), 'ไม่ควรรอ HEAD request กว่าจะโชว์ปุ่มค่ากาแฟ');
  const coffeeCalls = (ui.match(/\$\{coffeeBtn\(\)\}/g) || []).length;
  assert.ok(coffeeCalls >= 3, `ควรแสดงปุ่มค่ากาแฟอย่างน้อย 3 จุด (ปก/จบเกม/ตั้งค่า) แต่พบ ${coffeeCalls}`);
});

const browser = findBrowser();
test('เบราว์เซอร์จริง: ตึก 3 ชั้นหยุดแอนิเมชันเมื่อแชตเปิด + ปุ่มค่ากาแฟกดเปิด QR ได้ทั้งหน้าปก ตั้งค่า และหน้าจบเกม', { skip: !browser && 'ไม่เจอ Edge/Chrome ในเครื่อง', timeout: 120000 }, async () => {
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
  const prof = mkdtempSync(join(tmpdir(), 'rr-v072-')), port = 9450 + Math.floor(Math.random() * 350);
  const proc = spawn(browser, ['--headless=new', '--edge-skip-compat-layer-relaunch', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, '--no-first-run', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  let ws;
  try {
    let page;
    for (let i = 0; i < 75 && !page; i++) { try { page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page'); } catch {} if (!page) await sleep(200); }
    assert.ok(page, 'เปิดเบราว์เซอร์ไม่ขึ้น');
    ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
    let id = 0; const pend = new Map();
    ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
    const send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
    const ev = async expr => { const m = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (m.result?.exceptionDetails) throw new Error(m.result.exceptionDetails.exception?.description || 'eval'); return m.result?.result?.value; };
    const go = async () => { await send('Page.navigate', { url: base }); for (let i = 0; i < 40; i++) { await sleep(150); if (await ev('document.readyState === "complete" && !!document.querySelector("#app button")').catch(() => false)) break; } await ev('document.fonts.ready.then(() => 1)'); await sleep(200); };
    const shot = async name => { if (!process.env.V072_SHOTS) return; const m = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(join(process.env.V072_SHOTS, name), Buffer.from(m.result.data, 'base64')); };

    await send('Page.enable'); await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
    await go();

    // 1. หน้าปกมีปุ่มค่ากาแฟและกดเปิด QR ได้
    const coverBtn = await ev('(() => { const b = document.querySelector("[data-act=coffee]"); if (!b) return null; const r = b.getBoundingClientRect(); return { text: b.innerText.trim(), h: Math.round(r.height), overflow: document.documentElement.scrollWidth > innerWidth + 1 }; })()');
    assert.ok(coverBtn, 'ไม่เจอปุ่มค่ากาแฟบนหน้าปก');
    assert.ok(coverBtn.h >= 44, `ปุ่มค่ากาแฟสูง ${coverBtn.h}px น้อยกว่า 44px`);
    assert.ok(!coverBtn.overflow, 'หน้าปกล้นแนวนอน');
    await shot('01-cover-coffee.png');

    await ev('document.querySelector("[data-act=coffee]").click()');
    await sleep(300);
    const qrInfo = await ev('(() => { const img = document.querySelector("#dlg img.qr"); return img ? { complete: img.complete, nw: img.naturalWidth, nh: img.naturalHeight, open: document.querySelector("#dlg").open } : null; })()');
    assert.ok(qrInfo && qrInfo.open && qrInfo.complete && qrInfo.nw > 100, 'QR ในหน้าต่างค่ากาแฟโหลดไม่ขึ้น');
    await shot('02-coffee-qr.png');
    await ev('document.querySelector("#dlg [data-act=close]").click()');

    // 2. ตึก 3 ชั้น (9 ห้องมีลูกบ้านครบ) ตอนเช้า vs ตอนเปิดแชตเย็น
    const s = E.newGame('หอสุขใจ', 11); s.tutorial = null; s.day = 15; s.cash = 50000; E.buyB(s, 'floor_3');
    const tids = Object.keys(E.T).filter(k => k !== 'ghost_404').slice(0, 9);
    s.rooms.filter(r => E.isOpen(s, r.id) && r.id !== '404').forEach((r, idx) => { r.tenantId = tids[idx]; });
    s.phase = 'morning';
    const curVer = JSON.parse(fs.readFileSync(new URL('../version.json', import.meta.url), 'utf8')).version;
    await ev(`(localStorage.setItem('rentrumors.seenVersion', ${JSON.stringify(curVer)}), localStorage.setItem('rentrumors.save.v2', ${JSON.stringify(JSON.stringify(s))}), 1)`);
    await go();
    await ev('document.querySelector("[data-act=cont]").click()');
    await sleep(400);
    await shot('03-3floor-morning.png');

    const morningStats = await ev(`(() => {
      const running = document.getAnimations({ subtree: true }).filter(a => a.playState === 'running').length;
      return { rooms: document.querySelectorAll('.scene .room.lit').length, running, filters: document.querySelectorAll('feTurbulence,feMorphology').length };
    })()`);
    assert.equal(morningStats.rooms, 9, 'ต้องมีลูกบ้าน 9 ห้องบนตึก 3 ชั้น');
    assert.equal(morningStats.filters, 0, 'ต้องไม่มี SVG filter หนักใน DOM');
    assert.ok(morningStats.running <= 20, `แอนิเมชันรันพร้อมกันมากเกินไป (${morningStats.running})`);

    // เปิดหน้าต่างตั้งค่า -> แอนิเมชันฉากหลังต้องหยุดหมด (0 running ใน .scene)
    await ev('document.querySelector("[data-act=set]").click()');
    await sleep(250);
    const dlgPaused = await ev(`(() => {
      const sc = document.querySelector('.scene');
      const runningInScene = document.getAnimations({ subtree: true }).filter(a => a.playState === 'running' && sc.contains(a.effect?.target)).length;
      return { runningInScene, hasCoffee: !!document.querySelector('#dlg [data-act=coffee]') };
    })()`);
    assert.equal(dlgPaused.runningInScene, 0, 'เปิดหน้าต่างทับแล้วฉากหลังยังไม่หยุดแอนิเมชัน');
    assert.ok(dlgPaused.hasCoffee, 'หน้าตั้งค่าต้องมีปุ่มค่ากาแฟ');
    await ev('document.querySelector("#dlg [data-act=close]").click()');

    // ตอนค่ำเปิดแชต -> แอนิเมชันฉากหลังต้องหยุดหมด
    s.phase = 'evening'; s.incidents = [];
    await ev(`(localStorage.setItem('rentrumors.save.v2', ${JSON.stringify(JSON.stringify(s))}), 1)`);
    await go();
    await ev('document.querySelector("[data-act=cont]").click()');
    await sleep(400);
    const evePaused = await ev(`(() => {
      const sc = document.querySelector('.scene');
      return document.getAnimations({ subtree: true }).filter(a => a.playState === 'running' && sc.contains(a.effect?.target)).length;
    })()`);
    assert.equal(evePaused, 0, 'เปิดแชตตอนค่ำแล้วฉากหลังยังไม่หยุดแอนิเมชัน');

    // 3. หน้าจบเกมมีปุ่มค่ากาแฟ (เข้าวันสุดท้ายค่ำแล้วกดจบวันให้ขึ้นหน้าชนะจริง)
    s.day = E.B.days; s.phase = 'evening'; s.incidents = []; s.visitor = null; s.bill = null; s.cash = 50000;
    await ev(`(localStorage.setItem('rentrumors.save.v2', ${JSON.stringify(JSON.stringify(s))}), 1)`);
    await go();
    await ev('document.querySelector("[data-act=cont]").click()');
    await sleep(350);
    await ev('document.querySelector("[data-act=end]").click()');
    await sleep(400);
    const overCoffee = await ev('!!document.querySelector(".end [data-act=coffee]")');
    assert.ok(overCoffee, 'หน้าจบเกมต้องมีปุ่มค่ากาแฟ');
    await shot('04-ending-coffee.png');
  } finally {
    try { ws?.close(); } catch {}
    proc.kill(); srv.close(); await sleep(400);
    try { rmSync(prof, { recursive: true, force: true }); } catch {}
  }
});
