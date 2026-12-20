// ระบบเชิญออก (evict) ใน v0.7.2: กติกาเอนจิน + โหลดเซฟเก่า + ปุ่มและหน้ายืนยันบนจอ 320–390px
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

function setup(map, { cash = 20000, day = 4, tutorial = false } = {}) {
  const s = tutorial ? E.newTutorial('หอทดสอบ', 7) : E.newGame('หอทดสอบ', 7);
  s.day = day;
  s.cash = cash;
  s.applicants = [];
  for (const [roomId, tenantId] of Object.entries(map)) {
    E.room(s, roomId).tenantId = tenantId;
    E.info(s, tenantId).joined = 1;
    E.info(s, tenantId).mood = 70;
  }
  return s;
}

test('เชิญออกตอนเช้า: หักมัดจำ 2 วัน + เพ่งเล็ง +5 + ห้องว่าง + คูลดาวน์ 3 วัน + เคลียร์หนี้/เคส + ข่าวเช้า', () => {
  const s = setup({ 101: 'aj_kong', 102: 'dr_ton' }, { cash: 10000, day: 5 });
  const cost = E.evictCost(s, 'aj_kong');
  assert.equal(cost, E.dayRent('aj_kong') * 2);
  assert.ok(cost > 0);
  // ใส่หนี้ค้างและตอนต่อค้างไว้เพื่อตรวจว่าถูกเคลียร์
  s.owed.push({ id: 1, tenant: 'aj_kong', amount: 500, since: 4, nag: 0 });
  s.followUps.push({ id: 1, kind: 'owed', tenant: 'aj_kong', due: 5, late: 0 });
  const cash0 = s.cash, heat0 = s.heat;

  const r = E.evict(s, '101');
  assert.equal(r.ok, true);
  assert.equal(r.id, 'aj_kong');
  assert.equal(r.cost, cost);
  assert.equal(s.cash, cash0 - cost);
  assert.equal(s.heat, Math.min(100, heat0 + 5));
  assert.equal(s.evicted, true);
  assert.equal(E.room(s, '101').tenantId, null);
  assert.deepEqual(E.room(s, '101').left, { id: 'aj_kong', why: 'evict', day: 5 });
  assert.equal(E.info(s, 'aj_kong').leftDay, 5);
  assert.ok(s.gone.includes('aj_kong'));
  assert.equal(s.owed.length, 0);
  assert.equal(s.followUps.length, 0);
  assert.ok(E.LEFT.evict && !E.LEFT.evict.includes('โยม'));
  assert.ok(s.news.some(n => n.includes(E.T.aj_kong.name) && n.includes(E.LEFT.evict)));

  // วันละ 1 ครั้ง: เชิญออกคนที่สองในวันเดียวกันไม่ได้
  const r2 = E.evict(s, '102');
  assert.equal(r2.ok, false);
  assert.equal(E.room(s, '102').tenantId, 'dr_ton');

  // จบวัน -> เช้าวันถัดไปรีเซ็ต s.evicted = false และคูลดาวน์ 3 วันไม่ให้ aj_kong โผล่สมัครก่อนวันที่ 8
  E.toEvening(s);
  s.incidents = []; s.visitor = null; s.bill = null;
  assert.ok(E.endDay(s).ok);
  assert.equal(s.day, 6);
  assert.equal(s.evicted, false);
  assert.ok(!s.applicants.includes('aj_kong'), 'ยังไม่ครบ 3 วันต้องไม่กลับมาสมัคร');
  assert.ok(E.evict(s, '102').ok, 'เช้าวันใหม่ต้องเชิญออกอีกคนได้');
});

test('เชิญออกกระตุ้นปฏิกิริยาคู่สัมพันธ์ (เพื่อนซี้ใจหาย / คู่กัดโล่งใจ)', () => {
  const friendRel = Object.values(E.REL).find(r => r.type === 'friend');
  const rivalRel = Object.values(E.REL).find(r => r.type === 'rival');
  assert.ok(friendRel && rivalRel, 'ต้องมีคู่เพื่อนซี้และคู่กัดในข้อมูล');

  // เพื่อนซี้: อารมณ์ลด + ข่าวใจหาย
  const sf = setup({ 101: friendRel.a, 102: friendRel.b }, { cash: 20000, day: 5 });
  sf.rel[friendRel.id] = { type: 'friend', ep: 1, at: 3 };
  const moodF0 = E.info(sf, friendRel.b).mood;
  assert.ok(E.evict(sf, '101').ok);
  assert.ok(E.info(sf, friendRel.b).mood < moodF0, 'เพื่อนซี้ต้องอารมณ์ลด');
  assert.ok(sf.news.some(n => n.includes(E.T[friendRel.b].name) && n.includes('ใจหาย')));

  // คู่กัด: อารมณ์เพิ่ม + ข่าวแอบโล่งใจ
  const sr = setup({ 101: rivalRel.a, 102: rivalRel.b }, { cash: 20000, day: 5 });
  sr.rel[rivalRel.id] = { type: 'rival', ep: 1, at: 3 };
  const moodR0 = E.info(sr, rivalRel.b).mood;
  assert.ok(E.evict(sr, '101').ok);
  assert.ok(E.info(sr, rivalRel.b).mood > moodR0, 'คู่กัดต้องอารมณ์ดีขึ้น');
  assert.ok(sr.news.some(n => n.includes(E.T[rivalRel.b].name) && n.includes('โล่งใจ')));
});

test('บล็อกการเชิญออก: ตอนค่ำ / ช่วงสอน / เงินไม่พอ / ห้องว่าง + เพ่งเล็งแตะ 100 โดนปิดหอ', () => {
  // ตอนค่ำ
  const eve = setup({ 101: 'pa_toi' });
  E.toEvening(eve);
  assert.equal(E.evict(eve, '101').ok, false);
  assert.equal(E.room(eve, '101').tenantId, 'pa_toi');

  // ช่วงสอน
  const tut = setup({ 101: 'pa_toi' }, { tutorial: true, day: 2 });
  assert.equal(E.evict(tut, '101').ok, false);
  assert.equal(E.room(tut, '101').tenantId, 'pa_toi');

  // เงินไม่พอ
  const poor = setup({ 101: 'pa_toi' }, { cash: E.evictCost({}, 'pa_toi') - 1 });
  assert.equal(E.evict(poor, '101').ok, false);
  assert.equal(E.room(poor, '101').tenantId, 'pa_toi');

  // ห้องว่าง
  const empty = setup({});
  assert.equal(E.evict(empty, '101').ok, false);

  // เพ่งเล็ง 96 + 5 -> 100 จบเกมตำรวจ
  const hot = setup({ 101: 'pa_toi' }, { cash: 20000 });
  hot.heat = 96;
  assert.ok(E.evict(hot, '101').ok);
  assert.equal(hot.heat, 100);
  assert.equal(hot.phase, 'over');
  assert.equal(hot.result, 'police');
});

test('เซฟเก่า v0.7.0 / v0.7.1 ที่ไม่มีช่อง evicted โหลดได้ปกติ และเซฟใหม่จำสถานะ evicted ได้', () => {
  const old = setup({ 101: 'dr_ton' }, { cash: 15000, day: 6 });
  delete old.evicted;
  const loaded = E.load(JSON.stringify(old));
  assert.ok(loaded, 'เซฟเก่าที่ไม่มี evicted ต้องโหลดได้');
  assert.equal(loaded.evicted, false);
  assert.ok(E.evict(loaded, '101').ok);

  const saved = E.load(JSON.stringify(loaded));
  assert.ok(saved);
  assert.equal(saved.evicted, true);
  assert.equal(E.load(JSON.stringify({ ...saved, evicted: 'yes' })), null, 'ค่า evicted ผิดชนิดต้องไม่ผ่าน');
});

test('whatsNew.json ตรงกับ version.json มีครบเรื่องเด่น V.1.4 และไม่มีคำต้องห้าม', () => {
  const ver = JSON.parse(fs.readFileSync(new URL('../version.json', import.meta.url), 'utf8')).version;
  const wn = JSON.parse(fs.readFileSync(new URL('../data/whatsNew.json', import.meta.url), 'utf8'));
  assert.equal(wn.version, ver);
  const txt = wn.items.join('\n');
  assert.ok(txt.includes('ชั้น 6') && txt.includes('ดาดฟ้า'), 'ต้องมีเรื่องชั้น 6 และดาดฟ้า');
  assert.ok(txt.includes('หิมะตก') && txt.includes('คริสต์มาส'), 'ต้องมีเรื่องธีมคริสต์มาส');
  assert.ok(txt.includes('จ้อน') && txt.includes('น้องลดา'), 'ต้องมีเรื่องจ้อน×น้องลดา');
  assert.ok(txt.includes('ยึดหอ'), 'ต้องมีเรื่องปรับบาลานซ์ยึดหอ');
  assert.ok(Array.isArray(wn.items_en) && wn.items_en.length >= 5, 'ต้องมีโน้ตภาษาอังกฤษครบ');
  assert.ok(!/โยม|ครับ|ค่ะ|Rent & Rumors/i.test(txt), 'โน้ตต้องเป็นกลางและไม่มีคำต้องห้าม');
});


const browser = findBrowser();
test('เบราว์เซอร์จริง: ปุ่มเชิญออก หน้ายืนยัน เหตุผลตอนกดไม่ได้ และไม่ล้นบนจอ 320/360/390px', { skip: !browser && 'ไม่เจอ Edge/Chrome ในเครื่อง', timeout: 120000 }, async () => {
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
  const prof = mkdtempSync(join(tmpdir(), 'rr-evict-')), port = 9550 + Math.floor(Math.random() * 250);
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
    const go = async () => { await send('Page.navigate', { url: base }); for (let i = 0; i < 40; i++) { await sleep(150); if (await ev('document.readyState === "complete" && !!document.querySelector("#app button")').catch(() => false)) break; } await ev('document.fonts.ready.then(() => 1)'); await sleep(180); };
    const curVer = JSON.parse(fs.readFileSync(new URL('../version.json', import.meta.url), 'utf8')).version;
    const loadSave = async s => {
      await ev(`(localStorage.setItem('rentrumors.seenVersion', ${JSON.stringify(curVer)}), localStorage.setItem('rentrumors.save.v2', ${JSON.stringify(JSON.stringify(s))}), 1)`);
      await go();
      await ev('document.querySelector("[data-act=cont]").click()');
      await sleep(300);
    };

    await send('Page.enable'); await send('Runtime.enable');
    await go();

    // ตรวจขนาดจอ 320 / 360 / 390px: ปุ่มเชิญออกและหน้ายืนยันไม่ล้น
    const s1 = setup({ 101: 'aj_kong', 102: 'dr_ton' }, { cash: 15000, day: 5 });
    for (const [w, h] of [[320, 568], [360, 740], [390, 844]]) {
      await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: true });
      await loadSave(s1);
      await ev('document.querySelector("[data-act=\\"room:101\\"]").click()');
      await sleep(200);
      const roomBtn = await ev(`(() => {
        const d = document.querySelector('#dlg .dl'), b = document.querySelector('#dlg [data-act="evict:101"]');
        if (!d || !b) return null;
        const dr = d.getBoundingClientRect(), br = b.getBoundingClientRect();
        return { text: b.innerText.trim(), dis: b.disabled, h: Math.round(br.height), overflowX: d.scrollWidth > d.clientWidth + 1, btnOut: br.right > dr.right + 1 || br.left < dr.left - 1, pageOut: document.documentElement.scrollWidth > innerWidth + 1 };
      })()`);
      assert.ok(roomBtn && !roomBtn.dis, `จอ ${w}px ต้องมีปุ่มเชิญออกที่กดได้`);
      assert.ok(roomBtn.text.includes('คืนมัดจำ') && roomBtn.text.includes('เพ่งเล็ง +5'), `จอ ${w}px ปุ่มต้องบอกผลชัด: ${roomBtn.text}`);
      assert.ok(roomBtn.h >= 44, `จอ ${w}px ปุ่มสูง ${roomBtn.h}px น้อยกว่า 44px`);
      assert.ok(!roomBtn.overflowX && !roomBtn.btnOut && !roomBtn.pageOut, `จอ ${w}px ปุ่มเชิญออกล้นกรอบ: ${JSON.stringify(roomBtn)}`);

      // เปิดหน้ายืนยัน
      await ev('document.querySelector("#dlg [data-act=\\"evict:101\\"]").click()');
      await sleep(180);
      const conf = await ev(`(() => {
        const d = document.querySelector('#dlg .dl'), ok = document.querySelector('#dlg [data-act="okevict:101"]'), back = document.querySelector('#dlg [data-act="rdlg:101"]');
        if (!d || !ok || !back) return null;
        const dr = d.getBoundingClientRect(), or = ok.getBoundingClientRect(), br = back.getBoundingClientRect();
        return { okH: Math.round(or.height), backH: Math.round(br.height), overflowX: d.scrollWidth > d.clientWidth + 1, out: or.right > dr.right + 1 || br.right > dr.right + 1 };
      })()`);
      assert.ok(conf, `จอ ${w}px ต้องเปิดหน้ายืนยันพร้อมปุ่มยืนยันและยกเลิก`);
      assert.ok(conf.okH >= 44 && conf.backH >= 44 && !conf.overflowX && !conf.out, `จอ ${w}px หน้ายืนยันล้นกรอบ: ${JSON.stringify(conf)}`);
    }

    // กด "ยกเลิก" -> กลับหน้าห้อง ลูกบ้านยังอยู่
    await ev('document.querySelector("#dlg [data-act=\\"rdlg:101\\"]").click()');
    await sleep(180);
    const backStill = await ev('!!document.querySelector("#dlg [data-act=\\"evict:101\\"]")');
    assert.ok(backStill, 'กดยกเลิกแล้วต้องกลับมาหน้าห้องเดิมและลูกบ้านยังอยู่');

    // กด "เชิญออก" -> "ยืนยัน เชิญออก" -> ห้องว่าง + ข่าวเช้า + ห้องอื่นวันนี้กดไม่ได้แล้ว
    await ev('document.querySelector("#dlg [data-act=\\"evict:101\\"]").click()');
    await sleep(150);
    await ev('document.querySelector("#dlg [data-act=\\"okevict:101\\"]").click()');
    await sleep(250);
    const afterEvict = await ev(`(() => ({
      dlgOpen: document.querySelector('#dlg').open,
      room101: document.querySelector('[data-act="room:101"]')?.innerText.trim(),
      news: [...document.querySelectorAll('.panel .news, .desk .news')].map(n => n.innerText.trim()).join(' | ')
    }))()`);
    assert.equal(afterEvict.dlgOpen, false, 'เชิญออกแล้วหน้าต่างต้องปิด');
    assert.ok(afterEvict.room101.includes('ถูกเชิญออก'), `ห้อง 101 ต้องขึ้นว่าถูกเชิญออก: ${afterEvict.room101}`);
    assert.ok(afterEvict.news.includes(E.LEFT.evict), `ข่าวเช้าต้องขึ้นข้อความเชิญออก: ${afterEvict.news}`);

    // เปิดห้อง 102 ในวันเดียวกัน -> ปุ่มต้องกดไม่ได้พร้อมเหตุผล "วันนี้เชิญออกไปแล้ว"
    await ev('document.querySelector("[data-act=\\"room:102\\"]").click()');
    await sleep(180);
    const usedBtn = await ev('(() => { const b = document.querySelector("#dlg [data-act=\\"evict:102\\"]"); return b ? { dis: b.disabled, text: b.innerText.trim() } : null; })()');
    assert.ok(usedBtn && usedBtn.dis && usedBtn.text.includes('วันนี้เชิญออกไปแล้ว'), `ต้องบล็อกคนที่สองของวัน: ${JSON.stringify(usedBtn)}`);

    // เงินไม่พอ -> ปุ่มกดไม่ได้พร้อมบอกเหตุผล
    const poor = setup({ 101: 'aj_kong' }, { cash: 10, day: 5 });
    await loadSave(poor);
    await ev('document.querySelector("[data-act=\\"room:101\\"]").click()');
    await sleep(180);
    const poorBtn = await ev('(() => { const b = document.querySelector("#dlg [data-act=\\"evict:101\\"]"); return b ? { dis: b.disabled, text: b.innerText.trim() } : null; })()');
    assert.ok(poorBtn && poorBtn.dis && poorBtn.text.includes('เงินไม่พอ'), `เงินไม่พอต้องบล็อกและบอกเหตุผล: ${JSON.stringify(poorBtn)}`);

    // ตอนค่ำ -> ปุ่มกดไม่ได้พร้อมบอกเหตุผล "เชิญออกได้เฉพาะตอนเช้า"
    const eve = setup({ 101: 'aj_kong' }, { cash: 20000, day: 5 });
    eve.phase = 'evening'; eve.incidents = [];
    await loadSave(eve);
    await ev('document.querySelector("[data-act=hide]")?.click()');
    await sleep(200);
    await ev('document.querySelector("[data-act=\\"room:101\\"]").click()');
    await sleep(180);
    const eveBtn = await ev('(() => { const b = document.querySelector("#dlg [data-act=\\"evict:101\\"]"); return b ? { dis: b.disabled, text: b.innerText.trim() } : null; })()');
    assert.ok(eveBtn && eveBtn.dis && eveBtn.text.includes('ตอนเช้า'), `ตอนค่ำต้องบล็อกและบอกเหตุผล: ${JSON.stringify(eveBtn)}`);

    // บทสอน -> ไม่แสดงปุ่มเชิญออกเลย
    const tut = setup({ 101: 'pa_toi' }, { cash: 20000, day: 3, tutorial: true });
    tut.tutorial.shop = 1;
    await loadSave(tut);
    await ev('document.querySelector("[data-act=\\"room:101\\"]").classList.remove("tut-off"); document.querySelector("[data-act=\\"room:101\\"]").click()');
    await sleep(180);
    const tutBtn = await ev('document.querySelector("#dlg [data-act^=\\"evict:\\"]")');
    assert.equal(tutBtn, null, 'ช่วงสอนต้องไม่แสดงปุ่มเชิญออก');
  } finally {
    try { ws?.close(); } catch {}
    proc.kill(); srv.close(); await sleep(400);
    try { rmSync(prof, { recursive: true, force: true }); } catch {}
  }
});
