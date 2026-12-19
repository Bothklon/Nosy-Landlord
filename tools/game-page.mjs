// เปิดเกมจริงในเบราว์เซอร์ไม่มีหน้าจอ โหลดเซฟที่กำหนด แล้วสั่ง/ถ่ายภาพได้ (ใช้ในเทสต์ juice)
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { E } from './load.mjs';
import { findBrowser, serve } from './layout-check.mjs';

const KEY = 'rentrumors.save.v2', sleep = ms => new Promise(r => setTimeout(r, ms));
const version = JSON.parse(readFileSync(new URL('../version.json', import.meta.url), 'utf8')).version;

// หอวันที่ 31 ตอนค่ำ มีลูกบ้าน 4 ห้อง ไม่มีเคสค้าง
export function juiceSave(patch = {}) {
  const ids = Object.keys(E.T).filter(i => i !== 'ghost_404');
  const s = E.newGame('หอสุขใจ', 31); s.tutorial = null; s.day = 31; s.phase = 'evening'; s.incidents = []; s.cash = 20000;
  s.building = [...new Set([...s.building, 'cctv_hallway', 'guard_booth', 'coin_washer', 'parcel_booth'])];
  s.rooms.filter(r => E.isOpen(s, r.id) && r.id !== '404').slice(0, 4).forEach((r, i) => { r.tenantId = ids[i]; E.info(s, ids[i]).joined = 1; });
  E.migrateSaveV13(s); return Object.assign(s, patch);
}

export async function openGame({ viewport = [390, 844], url = '' } = {}) {
  const local = await serve(), prof = mkdtempSync(join(tmpdir(), 'rr-page-')), errors = [];
  const proc = spawn(findBrowser(), ['--headless=new', '--edge-skip-compat-layer-relaunch', '--remote-debugging-port=0', `--user-data-dir=${prof}`, '--no-first-run', '--hide-scrollbars', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const port = await new Promise((ok, no) => { let t = ''; proc.stderr.on('data', d => { const m = (t += d).match(/ws:\/\/127\.0\.0\.1:(\d+)/); if (m) ok(m[1]); }); proc.on('error', no); proc.on('exit', () => no(new Error('เบราว์เซอร์ปิดเอง'))); }).catch(e => { local.close(); throw e; });
  let page; for (let i = 0; i < 100 && !page; i++) { page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page'); if (!page) await sleep(50); }
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  let id = 0; const pend = new Map();
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); if (pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
  const send = (method, params = {}) => new Promise(r => { pend.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const ev = async expression => { const m = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); const x = m.error || m.result.exceptionDetails; if (x) throw new Error(x.exception?.description || x.message || x.text); return m.result.result.value; };
  const until = async (expr, what = expr) => { for (let i = 0; i < 200; i++) { if (await ev(expr).catch(() => false)) return; await sleep(50); } throw new Error('รอไม่เจอ: ' + what); };
  const go = async () => { await ev('window.__old = 1').catch(() => {}); await send('Page.navigate', { url: url || local.url }); await until('!window.__old && document.readyState === "complete" && !!document.querySelector("#app button")', 'หน้าแรก'); };
  const size = ([width, height]) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: true });
  await send('Page.enable'); await send('Runtime.enable'); await size(viewport);
  // เครื่องที่ปิดอนิเมชันของ Windows ไว้จะรายงาน reduce เอง จึงกำหนดค่าให้ชัด
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] }); await go();
  return {
    errors, send, ev, until, size,
    async fresh() { await ev('(localStorage.clear(), 1)'); await go(); },
    async load(save) {
      await ev(`(localStorage.clear(), localStorage.setItem('rentrumors.seenVersion', ${JSON.stringify(version)}), localStorage.setItem('${KEY}', ${JSON.stringify(JSON.stringify(save))}), 1)`);
      await go(); await ev(`(document.querySelector('[data-act=cont]')?.click(), document.fonts.ready.then(() => 1))`);
      await until('!!document.querySelector(".scene")', 'ฉากหอ');
    },
    async shot(file) { const m = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(file, Buffer.from(m.result.data, 'base64')); },
    async close() { const gone = new Promise(r => proc.once('exit', r)); send('Browser.close'); await Promise.race([gone, sleep(2000)]); ws.close(); proc.kill(); local.close(); await Promise.race([gone, sleep(3000)]); try { rmSync(prof, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch {} },
  };
}
