// v0.7.1: การ์ดแขกที่มีข่าวเพจแฉ (visitorNote) ต้องไม่บีบคำพูดลงคอลัมน์รูป และปุ่มต้องกดได้เสมอบนจอมือถือเตี้ย
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { E } from '../tools/load.mjs';
import { checkLayout, eveningSave, playedSave, findBrowser, VIEWPORTS } from '../tools/layout-check.mjs';

const css = fs.readFileSync(new URL('../src/paper.css', import.meta.url), 'utf8') + fs.readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
const ui = fs.readFileSync(new URL('../src/ui.js', import.meta.url), 'utf8');
const rule = sel => { const m = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].filter(m => m[1].split(',').map(x => x.trim()).includes(sel)); return m.map(x => x[2]).join(';'); };

test('เพจแฉตั้ง visitorNote ได้จริง และการ์ดแขกเรนเดอร์ข่าวก่อนคำพูด', () => {
  assert.ok(E.FU?.page?.caption?.length, 'ไม่มีข่าวเพจแฉให้ทดสอบ');
  const s = eveningSave('visitor', { note: true });
  assert.equal(s.visitor, 'exposer_page'); assert.ok(s.visitorNote);
  assert.ok(ui.includes('<p class="news">${esc(s.visitorNote)}</p>` : \'\'}<p class="say">'), 'ลำดับในการ์ดแขกเปลี่ยน ต้องตรวจ CSS .case.visit ใหม่');
});

test('CSS การ์ดแขก: ไม่มีคอลัมน์รูปแคบที่คำพูดจะตกลงไปได้อีก', () => {
  assert.ok(!/\.case\.visit\{[^}]*grid-template-columns/.test(css), 'กลับไปใช้ grid คอลัมน์รูปที่บีบคำพูดได้');
  assert.match(rule('.case.visit>.vf'), /float:left/);
  assert.match(rule('.case.visit>.news+.say'), /clear:left/);
  assert.match(rule('.case.visit>.acts'), /clear:both/);
});

test('CSS ชีตแชต: การ์ดยาวเลื่อนในตัวได้ และแถวปุ่มติดขอบล่างเสมอ', () => {
  const c = rule('.sheet .case');
  assert.match(c, /min-height:0/); assert.match(c, /overflow-y:auto/);
  const a = rule('.sheet .case>.acts');
  assert.match(a, /position:sticky/); assert.match(a, /bottom:0/);
});

const browser = findBrowser();
test('จอมือถือจริง: คำพูดแขกกางเต็มการ์ด และทุกปุ่มอยู่ในชีตกดโดน (ทั้งมี/ไม่มีข่าวเพจ การ์ดเรื่องเล่า เคสลูกบ้าน)', { skip: !browser && 'ไม่เจอ Edge/Chrome ในเครื่อง', timeout: 180000 }, async () => {
  const cases = [];
  for (const vp of VIEWPORTS) {
    cases.push({ name: 'note', viewport: vp, save: eveningSave('visitor', { note: true }) });
    cases.push({ name: 'nonote', viewport: vp, save: eveningSave('visitor', { note: false }) });
    cases.push({ name: 'longnote', viewport: vp, save: eveningSave('visitor', { note: true, longNote: true }) });
  }
  cases.push({ name: 'story', viewport: [320, 568], save: playedSave('story') });
  cases.push({ name: 'case', viewport: [320, 568], save: playedSave('case') });
  const res = await checkLayout(cases, { browser });
  for (const r of res) {
    const tag = `${r.viewport} ${r.name}`;
    assert.ok(!r.error, tag + ': ' + r.error);
    assert.ok(!r.hOverflow, tag + ': หน้าเว็บล้นแนวนอน');
    if (r.name !== 'story' && r.name !== 'case') {
      assert.ok(r.sayWidth >= r.cardWidth * 0.6, `${tag}: คำพูดแขกกว้าง ${r.sayWidth}px จากการ์ด ${r.cardWidth}px (ถูกบีบ)`);
      if (r.name !== 'nonote') assert.ok(r.sayWidth >= r.cardWidth - 2, `${tag}: มีข่าวเพจแล้วคำพูดต้องกางเต็มการ์ด`);
    }
    assert.ok(r.buttons.length >= 2, tag + ': ไม่เจอปุ่ม');
    for (const b of r.buttons) {
      assert.ok(b.noScroll, `${tag}: ปุ่ม "${b.text}" ต้องเห็นโดยไม่ต้องเลื่อน (ล่าง ${b.bottom} / ชีต ${b.sheetBottom})`);
      assert.ok(b.inView && b.hit, `${tag}: ปุ่ม "${b.text}" หลุดขอบหรือกดไม่โดน`);
    }
  }
});
