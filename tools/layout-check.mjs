// ตรวจเลย์เอาต์การ์ดในแชตเย็นบนจอมือถือจริงด้วย Edge/Chrome แบบไม่มีหน้าจอ (ไม่ต้องลงแพ็กเกจเพิ่ม)
// ใช้: node tools/layout-check.mjs [url]   (ไม่ใส่ url จะเปิดเซิร์ฟเวอร์ในเครื่องจากโฟลเดอร์นี้)
// เทสต์ tests/v071.test.mjs เรียก checkLayout() และข้ามเองถ้าเครื่องไม่มีเบราว์เซอร์
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { E } from './load.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url)).replace(/[\\/]$/, '');
const KEY = 'rentrumors.save.v2';
// 390x664 = iPhone ที่ Safari มีแถบบนล่างกินจอ
export const VIEWPORTS = [[320, 568], [375, 667], [390, 664], [390, 844]];

export function findBrowser() {
  const c = [process.env.CHROME_PATH, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'];
  return c.find(p => p && existsSync(p)) || null;
}

// เซฟเย็นวันหนึ่งที่เคสลูกบ้านจบหมดแล้ว เหลือการ์ดเดียวที่อยากตรวจ
export function eveningSave(kind = 'visitor', { note = true, longNote = false } = {}) {
  const s = E.newGame('หอสุขใจ', 31); s.tutorial = null; s.day = 9; s.phase = 'evening'; s.incidents = []; s.cash = 20000;
  if (kind === 'visitor') {
    s.visitor = 'exposer_page';
    const cap = E.FU?.page?.caption || [], base = cap.reduce((a, b) => (b.length > a.length ? b : a), 'โพสต์ใหม่ของเพจ: หอนี้เสียงดังทุกคืน');
    if (note) s.visitorNote = longNote ? Array(6).fill(base).join(' ') : base; else delete s.visitorNote;
  }
  return s;
}

// เล่นจริงจนเย็นที่มีการ์ดชนิดที่ต้องการ (story = การ์ดเรื่องสีเขียว, case = เคสปัญหาลูกบ้าน) แล้วปิดเคสก่อนหน้าให้การ์ดนั้นขึ้นก่อน
export function playedSave(kind = 'story') {
  const want = x => (kind === 'story' ? x.kind === 'story' : !x.sub && x.kind !== 'fu' && x.kind !== 'story');
  for (let seed = 1; seed < 200; seed++) {
    const s = E.newGame('หอสุขใจ', seed); s.tutorial = null;
    for (let d = 0; d < 12 && s.phase !== 'over'; d++) {
      for (const id of [...s.applicants]) { const r = s.rooms.find(r => !r.tenantId && !r.broken && E.isOpen(s, r.id) && (id === 'ghost_404') === (r.id === '404')); if (r) E.accept(s, id, r.id); }
      E.toEvening(s);
      const k = s.incidents.findIndex(want);
      if (k >= 0 && s.day >= 3) { s.incidents.forEach((x, i) => { if (i < k) x.done = true; }); return s; }
      s.incidents.forEach(x => { x.done = true; }); s.visitor = null; delete s.visitorNote; s.bill = null;
      E.endDay(s);
    }
  }
  throw new Error('หาเซฟการ์ด ' + kind + ' ไม่เจอ');
}

// วัดในหน้าเว็บ: ข้อความไม่ถูกบีบ และทุกปุ่มเลื่อนมาเห็นในชีตแล้วกดโดนจริง (เลื่อนได้เฉพาะกล่องที่ผู้เล่นเลื่อนเองได้)
const MEASURE = `(() => {
  const card = document.querySelector('.sheet .case'), sheet = document.querySelector('.sheet.paper');
  if (!card || !sheet) return { error: 'ไม่เจอการ์ดในชีตแชต' };
  const r = e => e.getBoundingClientRect(), cw = card.clientWidth, say = card.querySelector('.say'), news = card.querySelector(':scope > .news');
  const scroller = el => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p).overflowY; if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight + 1) return p; } return null; };
  const sr = r(sheet), vh = innerHeight, vw = innerWidth, buttons = [...card.querySelectorAll('.acts button')];
  const out = { cardWidth: cw, sayWidth: say ? say.getBoundingClientRect().width : null, newsWidth: news ? news.getBoundingClientRect().width : null,
    sayLines: say ? Math.round(say.getBoundingClientRect().height / parseFloat(getComputedStyle(say).lineHeight || 20)) : null,
    hOverflow: document.documentElement.scrollWidth > vw + 1, buttons: [] };
  for (const b of buttons) {
    const b0 = r(b), noScroll = b0.top >= Math.max(sr.top, 0) - 1 && b0.bottom <= Math.min(sr.bottom, vh) + 1;
    const sc = scroller(b); if (sc) { const br = r(b), cr = r(sc); if (br.bottom > cr.bottom) sc.scrollTop += br.bottom - cr.bottom + 4; if (br.top < cr.top) sc.scrollTop -= cr.top - br.top + 4; }
    const br = r(b), x = br.left + br.width / 2, y = br.top + br.height / 2, hit = document.elementFromPoint(x, y);
    out.buttons.push({ text: b.innerText.split('\\n')[0], noScroll, top: Math.round(br.top), bottom: Math.round(br.bottom), sheetBottom: Math.round(Math.min(sr.bottom, vh)),
      inView: br.top >= Math.max(sr.top, 0) - 1 && br.bottom <= Math.min(sr.bottom, vh) + 1 && br.left >= 0 && br.right <= vw + 1, hit: !!hit && (hit === b || b.contains(hit)) });
  }
  return out;
})()`;

const sleep = ms => new Promise(r => setTimeout(r, ms));
export function serve() {
  const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
  const srv = createServer(async (q, res) => {
    try {
      const p = decodeURIComponent(q.url.split('?')[0]), f = resolve(ROOT, '.' + (p === '/' ? '/index.html' : p));
      if (!f.startsWith(ROOT + sep) || f.includes(sep + '.git')) throw 0;
      const body = await readFile(f), m = mime[extname(f)] || 'application/octet-stream';
      res.writeHead(200, { 'content-type': /text|json/.test(m) ? m + '; charset=utf-8' : m, 'cache-control': 'no-store' }); res.end(body);
    } catch { res.writeHead(404); res.end(); }
  });
  return new Promise(ok => srv.listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${srv.address().port}/`, close: () => srv.close() })));
}

// cases: [{ name, save, viewport:[w,h] }] → [{ name, viewport, ...ผลวัด }]
export async function checkLayout(cases, { url, browser = findBrowser() } = {}) {
  if (!browser) throw new Error('ไม่เจอ Edge/Chrome');
  const local = url ? null : await serve(), base = url || local.url;
  const prof = mkdtempSync(join(tmpdir(), 'rr-layout-')), port = 9400 + Math.floor(Math.random() * 400);
  const proc = spawn(browser, ['--headless=new', '--edge-skip-compat-layer-relaunch', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, '--no-first-run', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
  let ws;
  try {
    let page;
    for (let i = 0; i < 75 && !page; i++) { try { page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page'); } catch {} if (!page) await sleep(200); }
    if (!page) throw new Error('เปิดเบราว์เซอร์ไม่ขึ้น');
    ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
    let id = 0; const pend = new Map();
    ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
    const send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
    const ev = async expr => { const m = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (m.result?.exceptionDetails) throw new Error(m.result.exceptionDetails.exception?.description || 'eval'); return m.result?.result?.value; };
    const go = async () => { await send('Page.navigate', { url: base }); for (let i = 0; i < 40; i++) { await sleep(150); if (await ev('document.readyState === "complete" && !!document.querySelector("#app button")').catch(() => false)) break; } await ev('document.fonts.ready.then(() => 1)'); await sleep(200); };
    await send('Page.enable'); await send('Runtime.enable');
    const out = [];
    for (const c of cases) {
      const [w, h] = c.viewport;
      await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: true });
      await go();
      const ver = await ev('fetch("version.json",{cache:"no-store"}).then(r=>r.json()).then(j=>j.version).catch(()=>null)');
      await ev(`(localStorage.clear(), localStorage.setItem('rentrumors.seenVersion', ${JSON.stringify(ver || '')}), localStorage.setItem(${JSON.stringify(KEY)}, ${JSON.stringify(JSON.stringify(c.save))}), 1)`);
      await go();
      await ev(`(() => { const b = document.querySelector('[data-act=cont]'); if (b) b.click(); return 1; })()`); await sleep(600);
      if (c.shot) { const m = await send('Page.captureScreenshot', { format: 'png' }); (await import('node:fs')).writeFileSync(c.shot, Buffer.from(m.result.data, 'base64')); }
      out.push({ name: c.name, viewport: `${w}x${h}`, version: ver, ...(await ev(MEASURE)) });
    }
    return out;
  } finally {
    try { ws?.close(); } catch {}
    proc.kill(); local?.close(); await sleep(500);
    try { rmSync(prof, { recursive: true, force: true }); } catch {}
  }
}

export function defaultCases() {
  const cs = [];
  for (const vp of VIEWPORTS) {
    cs.push({ name: 'แขกมีโน้ตเพจ', viewport: vp, save: eveningSave('visitor', { note: true }) });
    cs.push({ name: 'แขกไม่มีโน้ต', viewport: vp, save: eveningSave('visitor', { note: false }) });
    cs.push({ name: 'แขกโน้ตยาวมาก', viewport: vp, save: eveningSave('visitor', { note: true, longNote: true }) });
    cs.push({ name: 'การ์ดเรื่องเล่า', viewport: vp, save: playedSave('story') });
    cs.push({ name: 'เคสลูกบ้าน', viewport: vp, save: playedSave('case') });
  }
  return cs;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const shots = process.env.SHOTS, cases = defaultCases();
  if (shots) cases.forEach((c, i) => { c.shot = join(shots, `${String(i).padStart(2, '0')}-${c.viewport.join('x')}.png`); });
  const res = await checkLayout(cases, { url: process.argv[2] });
  let bad = 0;
  for (const r of res) {
    const okSay = r.sayWidth == null || r.sayWidth >= r.cardWidth * 0.6, okBtn = r.buttons.length > 0 && r.buttons.every(b => b.inView && b.hit);
    if (!okSay || !okBtn || r.error) bad++;
    console.log(`${okSay && okBtn ? 'ผ่าน' : 'ไม่ผ่าน'} ${r.viewport} ${r.name} v${r.version}: การ์ด ${r.cardWidth}px คำพูด ${Math.round(r.sayWidth)}px ปุ่ม ${r.buttons.map(b => (b.inView && b.hit ? (b.noScroll ? '✓' : '↕') : '✗') + b.bottom + '/' + b.sheetBottom).join(' ')}${r.error ? ' ' + r.error : ''}`);
  }
  process.exit(bad ? 1 : 0);
}
