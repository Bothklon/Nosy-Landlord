import test from 'node:test';
import assert from 'node:assert/strict';
import { E } from '../tools/load.mjs';
// กติกาเดียวกับหน้าแชต (ui.js evening): ข้อความของเคสที่ยังไม่ถึงคิวต้องซ่อน
const key = (s, c) => c.day === s.day && c.k != null ? c.k : -1;
const shown = s => { const i = s.incidents.findIndex(x => !x.done), cur = i < 0 ? Infinity : i; return s.chat.filter(c => c.day >= s.day - 1 && !(key(s, c) > cur)).map((c, n) => [c, n]).sort((a, b) => key(s, a[0]) - key(s, b[0]) || a[1] - b[1]).map(x => x[0]); };
const fill = s => { for (const id of [...s.applicants]) { const r = s.rooms.find(x => !x.tenantId && !x.broken && E.isOpen(s, x.id) && (id === 'ghost_404') === (x.id === '404')); if (r) E.accept(s, id, r.id); } };
// หาเซฟเกมจริงที่ค่ำวัน 2 มี 2 เคส
function twoCases() {
  for (let seed = 1; seed < 400; seed++) {
    const s = E.newGame('ทดสอบ', seed); fill(s); E.toEvening(s);
    for (let k = 0; k < 9 && s.phase === 'evening'; k++) { const i = s.incidents.findIndex(x => !x.done); if (i >= 0) E.respond(s, i, 'mediate'); else if (s.visitor) E.answerVisitor(s, 0); else break; }
    E.endDay(s); if (s.phase !== 'morning') continue; fill(s); E.toEvening(s);
    // เคสปกติสองเคส (ไม่นับเคสตอนต่อของ M5)
    if (s.incidents.length === 2 && s.incidents.every(x => x.kind !== 'fu')) return s;
  }
}
test('บทสอนค่ำวัน 1: เคสบังคับมีแชตของตัวเองและเห็นทันที', () => {
  for (const seed of [1, 2, 3, 42]) {
    const s = E.newTutorial('ทดสอบ', seed); fill(s); E.toEvening(s);
    assert.ok(s.incidents.length >= 1);
    const mine = s.chat.filter(c => c.day === 1 && c.k === 0);
    assert.ok(mine.length >= 2, 'แชตเคสแรกติดป้ายเคส 0');
    for (const c of mine) assert.ok(shown(s).includes(c));
  }
});
test('ค่ำวัน 2 สองเคส: แชตเคสสองรอจนตัดสินเคสแรก แล้วคำตอบเจ้าของหออยู่ก่อนแชตเคสสอง', () => {
  const s = twoCases(); assert.ok(s, 'มีเซฟที่ได้ 2 เคส');
  const second = s.chat.filter(c => c.day === s.day && c.k === 1);
  assert.ok(second.length > 0, 'เคสสองมีแชต');
  for (const c of second) assert.ok(!shown(s).includes(c), 'ยังไม่ถึงคิว ต้องซ่อน');
  assert.ok(E.respond(s, 0, 'fine').ok);
  const view = shown(s), reply = view.findIndex(c => c.from === 'me' && c.day === s.day && c.k === 0), first2 = view.findIndex(c => c.day === s.day && c.k === 1);
  assert.ok(reply >= 0 && first2 >= 0, 'ตัดสินแล้วเห็นแชตเคสสอง');
  assert.ok(reply < first2, 'คำตอบเคสแรกอยู่ก่อนแชตเคสสอง');
  assert.ok(E.respond(s, 1, 'ignore').ok);
  assert.ok(s.chat.filter(c => c.day === s.day && c.k != null).every(c => shown(s).includes(c)), 'จบทุกเคสแล้วเห็นครบ');
  assert.ok(E.load(JSON.stringify(s)), 'เซฟที่มีป้ายเคสโหลดได้');
});
test('เงินปรับในแชตตรงกับเงินที่ได้จริง', () => {
  let checked = 0;
  for (const sid of Object.keys(E.S || {})) {
    const st = E.S[sid].responses?.fine, from = st?.effects.cash, nums = x => (x.match(/\d{1,3}(?:,\d{3})+|\d{3,}/g) || []).map(v => +v.replace(/,/g, '')).filter(v => v % 10 === 0);
    // บทที่ระบุยอดรวมไว้ (มีเลขเท่ายอดรวม หรือหลายยอดรวมกันได้ยอดรวม)
    if (!st || !(nums(st.reply.th).includes(from) || nums(st.reply.th).reduce((p, q) => p + q, 0) === from)) continue;
    const s = E.newGame('ทดสอบ', 3); fill(s); s.phase = 'evening'; s.weekFines = 2;
    const [a, b] = E.active(s).map(r => r.tenantId); if (!b) continue;
    s.incidents = [{ source: a, victim: b, channel: 'noise', severity: 1, combo: null, tpl: sid, done: null }];
    const r = E.respond(s, 0, 'fine'); assert.ok(r.ok);
    // M5: ค้างปรับ = ยอดเดียวกันแต่ยังไม่เข้า (delta.owed) และหลังคำตอบเจ้าของหอมีบทลูกบ้านต่อท้าย
    const amt = r.delta.cash || r.delta.owed || 0, me = s.chat.filter(c => c.from === 'me').at(-1).text;
    if (amt > 0) { const got = nums(me); assert.ok(got.includes(amt) || got.reduce((p, q) => p + q, 0) === amt, sid + ': ' + me + ' / ' + amt); checked++; }
  }
  if (E.S) assert.ok(checked > 0, 'มีบทที่ระบุเงินให้ตรวจอย่างน้อยหนึ่งบท');
});
