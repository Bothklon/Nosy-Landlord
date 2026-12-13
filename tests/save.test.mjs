// v0.7.3: ย้ายเซฟข้ามเครื่อง (RR1.) + ตรวจจับการแก้เซฟแบบ 1 + รองรับเซฟเก่า v0.7.2 + ตรวจหน้าจอ 320–390px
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
import {
  SAVE_CODE_PREFIX,
  TAMPER_BADGE,
  IMPORT_ERROR,
  signPayload,
  sanityCheck,
  packLocalSave,
  unpackLocalSave,
  exportSaveCode,
  importSaveCode,
} from '../src/save.js';
import { reportCard28SVG } from '../src/art_m3_cards.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url)).replace(/[\\/]$/, '');
const CUR_VER = JSON.parse(fs.readFileSync(new URL('../version.json', import.meta.url), 'utf8')).version;

function richSave() {
  const s = E.newGame('หอพักเจ๊แดงซอยเก้า', 42);
  s.day = 12;
  s.cash = 18500;
  s.peace = 74;
  s.heat = 28;
  E.room(s, '101').tenantId = 'pa_toi';
  E.room(s, '102').tenantId = 'dr_ton';
  E.room(s, '101').upgrades.push('vent');
  E.info(s, 'pa_toi').joined = 1;
  E.info(s, 'pa_toi').mood = 82;
  E.info(s, 'pa_toi').known = true;
  E.info(s, 'dr_ton').joined = 2;
  E.info(s, 'dr_ton').mood = 68;
  s.arcs = { pa_toi: { ep: 2, at: 8 } };
  const rel = Object.values(E.REL)[0];
  s.rel = { [rel.id]: { type: rel.type, ep: 1, at: 7 } };
  s.taleDay = 8;
  s.building.push('cctv_hallway');
  return s;
}

test('export -> import รหัสเซฟข้ามเครื่องครบทุกค่า (รวมชื่อหอภาษาไทย ความสัมพันธ์ เรื่องเล่า สมุดลูกบ้าน โปสการ์ด)', () => {
  const s = richSave();
  const code = exportSaveCode(s, {
    almanac: ['pa_toi', 'dr_ton'],
    postcards: ['title_survivor'],
  });
  assert.ok(code.startsWith(SAVE_CODE_PREFIX), 'ต้องขึ้นต้นด้วย RR1.');

  // จำลองการส่งผ่าน LINE/Messenger ที่อาจมีเว้นวรรคหรือตัดบรรทัดแทรก
  const wrapped = code.slice(0, 40) + '\n  ' + code.slice(40, 120) + '\r\n' + code.slice(120);
  const res = importSaveCode(wrapped, E);
  assert.equal(res.ok, true);
  assert.equal(res.tampered, false);
  assert.deepEqual(res.state, s);
  assert.deepEqual(res.almanac, ['pa_toi', 'dr_ton']);
  assert.deepEqual(res.postcards, ['title_survivor']);
});

test('แก้รหัสเซฟเพียง 1 ตัวอักษร หรือแก้ cash แล้วสร้าง base64 ใหม่ ต้องถูกปฏิเสธตอน import', () => {
  const s = richSave();
  const code = exportSaveCode(s);

  // 1. แก้ตัวอักษรในลายเซ็น 1 ตัว
  const flipHex = c => (c === 'a' ? 'b' : 'a');
  const badSig = code.slice(0, 6) + flipHex(code[6]) + code.slice(7);
  const r1 = importSaveCode(badSig, E);
  assert.equal(r1.ok, false);
  assert.equal(r1.error, IMPORT_ERROR);

  // 2. แก้ตัวอักษรใน payload 1 ตัว
  const dot2 = code.indexOf('.', SAVE_CODE_PREFIX.length);
  const mid = dot2 + 10;
  const badPayload = code.slice(0, mid) + (code[mid] === 'A' ? 'B' : 'A') + code.slice(mid + 1);
  const r2 = importSaveCode(badPayload, E);
  assert.equal(r2.ok, false);
  assert.equal(r2.error, IMPORT_ERROR);

  // 3. แก้ cash ใน JSON แล้ว encode base64 กลับโดยใช้ลายเซ็นเดิม
  const cheated = structuredClone(s);
  cheated.cash = 999999;
  const forgedB64 = Buffer.from(JSON.stringify({ v: 1, s: cheated }), 'utf8').toString('base64url');
  const oldSig = code.slice(SAVE_CODE_PREFIX.length, dot2);
  const r3 = importSaveCode(SAVE_CODE_PREFIX + oldSig + '.' + forgedB64, E);
  assert.equal(r3.ok, false);
  assert.equal(r3.error, IMPORT_ERROR);

  // 4. รหัสมั่ว / ว่าง / prefix ผิด
  for (const bad of ['', '   ', 'hello', 'RR2.0000000000000000.e30', 'RR1.zzzzzzzzzzzzzzzz.e30']) {
    const r = importSaveCode(bad, E);
    assert.equal(r.ok, false);
    assert.equal(r.error, IMPORT_ERROR);
  }
});

test('sanityCheck ปฏิเสธค่าผิดปกติ (NaN/Infinity/เงินติดลบ/peace หรือ heat นอก 0..100/day < 1) แม้ปลอมลายเซ็นได้', () => {
  const s = richSave();
  assert.equal(sanityCheck(s), true);

  const cases = [
    x => { x.cash = -100; },
    x => { x.cash = Number.NaN; },
    x => { x.cash = Infinity; },
    x => { x.peace = -1; },
    x => { x.peace = 101; },
    x => { x.heat = -5; },
    x => { x.heat = 120; },
    x => { x.day = 0; },
    x => { x.people.pa_toi.mood = 150; },
  ];
  for (const mutate of cases) {
    const bad = structuredClone(s);
    mutate(bad);
    assert.equal(sanityCheck(bad), false);
    // แม้สร้างโค้ดที่มีลายเซ็นตรงสำหรับค่าผิดปกติ importSaveCode ก็ต้องปฏิเสธ
    const b64 = Buffer.from(JSON.stringify({ v: 1, s: bad }), 'utf8').toString('base64url');
    const signedBad = SAVE_CODE_PREFIX + signPayload('X1', b64) + '.' + b64;
    const res = importSaveCode(signedBad, E);
    assert.equal(res.ok, false);
    assert.equal(res.error, IMPORT_ERROR);
  }
});

test('เซฟเก่า v0.7.2 (JSON ดิบไม่มีลายเซ็น) โหลดได้ปกติไม่ติดธง tampered และเซฟใหม่มีลายเซ็นอัตโนมัติ', () => {
  const legacy = richSave();
  const rawLegacy = JSON.stringify(legacy);
  const res = unpackLocalSave(rawLegacy, E);
  assert.equal(res.ok, true);
  assert.equal(res.legacy, true);
  assert.equal(res.tampered, false);
  assert.equal(res.justDetected, false);
  assert.deepEqual(res.state, legacy);

  // เซฟกลับเป็นรูปแบบมีลายเซ็น -> โหลดได้ปกติไม่ติดธง
  const packed = packLocalSave(res.state, false);
  const env = JSON.parse(packed);
  assert.equal(env._rr, 1);
  assert.match(env.sig, /^[0-9a-f]{16}$/);
  const res2 = unpackLocalSave(packed, E);
  assert.equal(res2.ok, true);
  assert.equal(res2.legacy, false);
  assert.equal(res2.tampered, false);
  assert.equal(res2.justDetected, false);
  assert.deepEqual(res2.state, legacy);
});

test('เซฟในเครื่องที่มีลายเซ็นแล้วถูกแก้ใน DevTools โหลดต่อได้ไม่หาย แต่ติดธง tampered และห้ามลบธงเอง', () => {
  const s = richSave();
  const packed = packLocalSave(s, false);

  // แก้ cash ใน localStorage JSON โดยตรงเหมือนแก้ใน DevTools
  const edited = JSON.parse(packed);
  edited.data.cash = 999999;
  const res = unpackLocalSave(JSON.stringify(edited), E);
  assert.equal(res.ok, true, 'ต้องไม่ลบเซฟทิ้ง ยังโหลดเล่นต่อได้');
  assert.equal(res.tampered, true);
  assert.equal(res.justDetected, true);
  assert.equal(res.state.cash, 999999);

  // บันทึกต่อด้วยธง tampered=true -> โหลดใหม่ธงยังอยู่ และถ้าคนแก้พยายามลบธง tampered ใน JSON ลายเซ็นจะพังจนติดธงเหมือนเดิม
  const repacked = packLocalSave(res.state, true);
  const resKeep = unpackLocalSave(repacked, E);
  assert.equal(resKeep.ok, true);
  assert.equal(resKeep.tampered, true);
  assert.equal(resKeep.justDetected, false);

  const stripped = JSON.parse(repacked);
  delete stripped.tampered;
  const resStrip = unpackLocalSave(JSON.stringify(stripped), E);
  assert.equal(resStrip.ok, true);
  assert.equal(resStrip.tampered, true, 'ลบธง tampered ใน DevTools เองต้องหลบไม่ได้');

  // ส่งออกเซฟที่ติดธงแล้วนำไปนำเข้าอีกเครื่อง -> สถานะ tampered ต้องติดไปด้วย
  const code = exportSaveCode(res.state, { tampered: true });
  const imp = importSaveCode(code, E);
  assert.equal(imp.ok, true);
  assert.equal(imp.tampered, true);
});

test('ใบสรุป reportCard28SVG แสดงป้าย "ปรับแต่งเซฟ" เฉพาะเมื่อ tampered=true และ version/whatsNew เป็น 0.7.3', () => {
  const cleanSvg = reportCard28SVG({ dormName: 'หอสุขใจ', cash: 10000, peace: 80, heat: 10, days: 28, tampered: false });
  assert.ok(!cleanSvg.includes(TAMPER_BADGE), 'เซฟปกติต้องไม่มีป้ายปรับแต่งเซฟ');

  const modSvg = reportCard28SVG({ dormName: 'หอสุขใจ', cash: 999999, peace: 80, heat: 10, days: 28, tampered: true });
  assert.ok(modSvg.includes(TAMPER_BADGE), 'เซฟที่ถูกปรับแต่งต้องมีป้ายปรับแต่งเซฟบนใบสรุป');

  assert.equal(CUR_VER, '0.7.3');
  const wn = JSON.parse(fs.readFileSync(new URL('../data/whatsNew.json', import.meta.url), 'utf8'));
  assert.equal(wn.version, '0.7.3');
  assert.ok(wn.items.join('\n').includes('ย้ายเซฟข้ามเครื่อง'));
  assert.ok(!/โยม|ครับ|ค่ะ/.test(wn.items.join('\n')));
});

const browser = findBrowser();
test('เบราว์เซอร์จริง: ปุ่มย้ายเซฟบนหน้าปก/ตั้งค่าไม่ล้น 320–390px + นำเข้า/ปฏิเสธรหัสเสีย + ป้ายปรับแต่งเซฟบนหน้าจบเกมและใบสรุป', { skip: !browser && 'ไม่เจอ Edge/Chrome ในเครื่อง', timeout: 120000 }, async () => {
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
  const prof = mkdtempSync(join(tmpdir(), 'rr-save-')), port = 9650 + Math.floor(Math.random() * 200);
  const proc = spawn(browser, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, '--no-first-run', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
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
    const go = async () => { await send('Page.navigate', { url: base }); for (let i = 0; i < 40; i++) { await sleep(150); if (await ev('document.readyState === "complete" && !!document.querySelector("#app button")').catch(() => false)) break; } await ev('document.fonts.ready.then(() => 1)'); await sleep(180); };

    await send('Page.enable'); await send('Runtime.enable');
    await go();

    // 1. ตรวจเลย์เอาต์ปุ่มหน้าปก + หน้าตั้งค่า + หน้าคัดลอก/นำเข้า บนจอ 320 / 360 / 390px
    const s = richSave();
    const packed = packLocalSave(s, false);
    for (const [w, h] of [[320, 568], [360, 740], [390, 844]]) {
      await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: true });
      await ev(`(localStorage.clear(), localStorage.setItem('rentrumors.seenVersion', ${JSON.stringify(CUR_VER)}), localStorage.setItem('rentrumors.save.v2', ${JSON.stringify(packed)}), 1)`);
      await go();

      const cov = await ev(`(() => {
        const b = document.querySelector('[data-act=import]');
        if (!b) return null;
        const r = b.getBoundingClientRect();
        return { h: Math.round(r.height), out: r.right > innerWidth + 1 || document.documentElement.scrollWidth > innerWidth + 1 };
      })()`);
      assert.ok(cov && cov.h >= 44 && !cov.out, `จอ ${w}px ปุ่มนำเข้าหน้าปกล้นหรือเตี้ย: ${JSON.stringify(cov)}`);

      // เปิดตั้งค่า -> ตรวจปุ่มคัดลอกและนำเข้า
      await ev('document.querySelector("[data-act=set]").click()');
      await sleep(150);
      const setInfo = await ev(`(() => {
        const d = document.querySelector('#dlg .dl'), ex = document.querySelector('#dlg [data-act=export]'), im = document.querySelector('#dlg [data-act=import]');
        if (!d || !ex || !im) return null;
        const dr = d.getBoundingClientRect(), er = ex.getBoundingClientRect(), ir = im.getBoundingClientRect();
        return { exH: Math.round(er.height), imH: Math.round(ir.height), dis: ex.disabled, over: d.scrollWidth > d.clientWidth + 1 || er.right > dr.right + 1 || ir.right > dr.right + 1 };
      })()`);
      assert.ok(setInfo && !setInfo.dis && setInfo.exH >= 44 && setInfo.imH >= 44 && !setInfo.over, `จอ ${w}px ปุ่มในหน้าตั้งค่าล้น: ${JSON.stringify(setInfo)}`);

      // กดคัดลอกรหัสเซฟ -> เปิดหน้าต่างมี textarea รหัส RR1. ไม่ล้น
      await ev('document.querySelector("#dlg [data-act=export]").click()');
      await sleep(150);
      const exDlg = await ev(`(() => {
        const d = document.querySelector('#dlg .dl'), ta = document.querySelector('#savecode'), cp = document.querySelector('#dlg [data-act=copycode]');
        if (!d || !ta || !cp) return null;
        const dr = d.getBoundingClientRect(), tr = ta.getBoundingClientRect(), cr = cp.getBoundingClientRect();
        return { val: ta.value.slice(0, 6), len: ta.value.length, cpH: Math.round(cr.height), over: d.scrollWidth > d.clientWidth + 1 || tr.right > dr.right + 1 || cr.right > dr.right + 1 };
      })()`);
      assert.ok(exDlg && exDlg.val.startsWith('RR1.') && exDlg.len > 60 && exDlg.cpH >= 44 && !exDlg.over, `จอ ${w}px หน้าคัดลอกรหัสล้น: ${JSON.stringify(exDlg)}`);
    }

    // 2. ส่งออกรหัสจริงจากเบราว์เซอร์ แล้วนำเข้าไปยังเครื่องใหม่ที่ localStorage ว่าง (รวมเทสปฏิเสธรหัสที่แก้ 1 ตัว)
    const exportedCode = await ev('document.querySelector("#savecode").value');
    assert.ok(exportedCode.startsWith('RR1.'));

    // ล้างเครื่องใหม่ (ใส่เซฟเริ่มต้นเดิมไว้ตรวจว่าถ้านำเข้าผิดต้องไม่ทับของเดิม)
    const other = E.newGame('หอเดิมในเครื่อง', 1);
    const otherPacked = packLocalSave(other, false);
    await ev(`(localStorage.clear(), localStorage.setItem('rentrumors.seenVersion', ${JSON.stringify(CUR_VER)}), localStorage.setItem('rentrumors.save.v2', ${JSON.stringify(otherPacked)}), 1)`);
    await go();
    await ev('document.querySelector("[data-act=import]").click()');
    await sleep(150);

    // วางรหัสที่แก้ 1 ตัว -> ต้องขึ้นข้อความปฏิเสธและไม่ทับหอเดิม
    const tamperedCode = exportedCode.slice(0, 25) + (exportedCode[25] === 'A' ? 'B' : 'A') + exportedCode.slice(26);
    await ev(`(document.querySelector('#impcode').value = ${JSON.stringify(tamperedCode)}, document.querySelector('[data-act=tryimport]').click(), 1)`);
    await sleep(150);
    const badRes = await ev('({ err: document.querySelector("#imperr")?.innerText.trim(), saved: localStorage.getItem("rentrumors.save.v2") })');
    assert.equal(badRes.err, IMPORT_ERROR);
    assert.equal(badRes.saved, otherPacked, 'รหัสผิดต้องไม่ทับเซฟเดิมในเครื่อง');

    // วางรหัสที่ถูกต้อง -> ขึ้นหน้ายืนยัน -> กดยืนยัน -> เปิดเข้าหอพักเจ๊แดงซอยเก้า วันที่ 12 เงิน 18,500
    await ev(`(document.querySelector('#impcode').value = ${JSON.stringify(exportedCode)}, document.querySelector('[data-act=tryimport]').click(), 1)`);
    await sleep(150);
    const hasConfirm = await ev('!!document.querySelector("#dlg [data-act=okimport]") && document.querySelector("#dlg").innerText.includes("หอพักเจ๊แดงซอยเก้า")');
    assert.ok(hasConfirm, 'ต้องขึ้นหน้ายืนยันพร้อมชื่อหอที่นำเข้า');
    await ev('document.querySelector("#dlg [data-act=okimport]").click()');
    await sleep(250);
    const importedHud = await ev('document.querySelector("header")?.innerText || ""');
    assert.ok(importedHud.includes('หอพักเจ๊แดงซอยเก้า') && importedHud.includes('12') && importedHud.includes('18,500'), `นำเข้าแล้ว HUD ต้องตรง: ${importedHud}`);

    // 3. เซฟเก่า v0.7.2 (JSON ดิบไม่มีลายเซ็น) ตอนจบเกมต้องไม่มีป้าย "ปรับแต่งเซฟ"
    const legacyWin = richSave();
    legacyWin.day = 28; legacyWin.phase = 'over'; legacyWin.result = 'win';
    await ev(`(localStorage.clear(), localStorage.setItem('rentrumors.seenVersion', ${JSON.stringify(CUR_VER)}), localStorage.setItem('rentrumors.save.v2', ${JSON.stringify(JSON.stringify(legacyWin))}), 1)`);
    await go();
    const legacyOver = await ev('({ tag: document.querySelector(".tamper-tag")?.innerText || "", svgHas: window.rrCards.report().includes("ปรับแต่งเซฟ") })');
    assert.equal(legacyOver.tag, '', 'เซฟเก่า v0.7.2 ต้องไม่ติดป้ายปรับแต่งเซฟ');
    assert.equal(legacyOver.svgHas, false, 'ใบสรุปของเซฟเก่า v0.7.2 ต้องไม่มีป้ายปรับแต่งเซฟ');

    // 4. เซฟที่มีลายเซ็นแล้วถูกแก้ค่าใน localStorage (DevTools) -> โหลดได้ ขึ้นป้าย "ปรับแต่งเซฟ" ทั้งหน้าจบเกมและใบสรุป
    const signedWin = JSON.parse(packLocalSave(legacyWin, false));
    signedWin.data.cash = 999999;
    await ev(`(localStorage.clear(), localStorage.setItem('rentrumors.seenVersion', ${JSON.stringify(CUR_VER)}), localStorage.setItem('rentrumors.save.v2', ${JSON.stringify(JSON.stringify(signedWin))}), 1)`);
    await go();
    const modOver = await ev('({ tag: document.querySelector(".tamper-tag")?.innerText.trim() || "", cashOk: document.querySelector(".end")?.innerText.includes("999,999"), svgHas: window.rrCards.report().includes("ปรับแต่งเซฟ") })');
    assert.equal(modOver.tag, TAMPER_BADGE, 'หน้าจบเกมต้องขึ้นป้ายปรับแต่งเซฟ');
    assert.equal(modOver.cashOk, true, 'ต้องไม่ลบเซฟทิ้งและยังแสดงค่าที่เล่นมาได้');
    assert.equal(modOver.svgHas, true, 'ใบสรุป reportCard ต้องมีป้ายปรับแต่งเซฟ');
  } finally {
    try { ws?.close(); } catch {}
    proc.kill(); srv.close(); await sleep(400);
    try { rmSync(prof, { recursive: true, force: true }); } catch {}
  }
});
