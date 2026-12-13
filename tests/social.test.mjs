// M5 รอบ 2: ตอนต่อของ ไกล่เกลี่ย / ยุ / เมิน
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createEngine } from '../src/engine.js';
import { E, data } from '../tools/load.mjs';

const F = data.followUps, TRAITS = ['polite', 'grumbler', 'hothead', 'proud', 'broke', 'hush'];
// เอนจินที่บังคับผลทอย: force({ stir: 'caught' })
const force = m => createEngine({ ...data, followUps: { ...F, ...Object.fromEntries(Object.entries(m).map(([a, o]) => [a, { ...F[a], odds: Object.fromEntries(TRAITS.map(t => [t, { [o]: 1 }])) }])) } });
const set = (G, m, seed = 1) => { const s = G.newGame('ทดสอบ', seed); for (const [r, t] of Object.entries(m)) { G.room(s, r).tenantId = t; G.info(s, t).joined = 1; G.info(s, t).mood = 50; } s.applicants = []; return s; };
const evening = s => { s.phase = 'evening'; s.incidents = []; s.visitor = null; };
const kase = (s, src, vic) => { s.incidents.push({ source: src, victim: vic, channel: 'noise', severity: 1, combo: null, tpl: null, done: null }); return s.incidents.length - 1; };
const shown = s => { const cur = s.incidents.findIndex(x => !x.done), c = cur < 0 ? Infinity : cur; return s.chat.filter(m => !(m.day === s.day && m.k != null && m.k > c)); };
// ห้อง 101 กับ 303 ไม่ติดกัน: ไม่มีเคสปกติมาแทรก
const QUIET = { 101: 'beam', 303: 'dr_ton' };

test('ข้อมูลรอบ 2: odds ครบ 6 นิสัย ทุกผลมีบท เจ้าของหอพูดกลาง ไม่มีคำต้องห้าม', () => {
  const raw = readFileSync(new URL('../data/followUps.json', import.meta.url), 'utf8');
  assert.ok(!raw.includes('โ' + 'ยม'));
  for (const t of data.master.tenants) assert.ok(TRAITS.includes(t.trait), t.id);
  for (const a of E.SOC) {
    const A = F[a]; assert.ok(['source', 'victim'].includes(A.who), a); assert.ok(A.owner.length, a);
    assert.ok(!/ครับ|ค่ะ/.test(A.owner.join()), a + ' เจ้าของหอเสียงกลาง');
    for (const t of TRAITS) { const o = A.odds[t]; assert.ok(o, a + t); for (const k in o) assert.ok(A.outcomes[k], a + '.' + k); }
    for (const [k, o] of Object.entries(A.outcomes)) {
      assert.ok(o.summary.any.length && o.lines.any.length, a + '.' + k);
      if (o.case) assert.ok(o.open.any.length, a + '.' + k + ' ต้องมีบทเปิดเคส');
      for (const v of Object.values(o.fx)) assert.ok(Number.isFinite(v));
    }
  }
  assert.deepEqual(F.stir.outcomes.caught.fx, { heat: 5, mood: -10 }, 'ยุแล้วโดนจับได้ ตามที่ผู้ใช้ตัดสิน');
  // ธีม: ใจดีไกล่เกลี่ยได้ผล ใจร้อนยุแล้วระเบิด/โดนจับง่าย
  const p = (a, t, k) => F[a].odds[t][k] / Object.values(F[a].odds[t]).reduce((x, y) => x + y);
  assert.ok(p('mediate', 'polite', 'thanks') > p('mediate', 'hothead', 'thanks'));
  assert.ok(p('stir', 'hothead', 'caught') + p('stir', 'hothead', 'blowup') > p('stir', 'polite', 'caught') + p('stir', 'polite', 'blowup'));
});

test('ยุแล้วโดนจับได้: ไม่เป็นเคส ขึ้นสรุปเมื่อวาน เพ่งเล็ง +5 อารมณ์สองคน -10', () => {
  const G = force({ stir: 'caught' }), s = set(G, QUIET); evening(s); s.heat = 20;
  assert.ok(G.respond(s, kase(s, 'beam', 'dr_ton'), 'stir').ok);
  assert.equal(s.followUps.length, 1); assert.equal(s.followUps[0].sum, true);
  const h = s.heat, a = G.info(s, 'beam').mood, b = G.info(s, 'dr_ton').mood; s.news = [];
  G.socialSummary(s);
  assert.equal(s.heat, h + 5); assert.equal(G.info(s, 'beam').mood, a - 10); assert.equal(G.info(s, 'dr_ton').mood, b - 10);
  assert.equal(s.news.length, 1); assert.ok(s.news[0].startsWith('สรุปเมื่อวาน: ')); assert.ok(!/\{[sv]\}/.test(s.news[0]));
  assert.equal(s.followUps.length, 0);
  // ผ่านทั้งวันจริง: เช้ามีบรรทัดเดียว และค่ำไม่มีเคสตอนต่อ
  const t = set(G, QUIET); evening(t); G.respond(t, kase(t, 'beam', 'dr_ton'), 'stir'); G.respond(t, kase(t, 'dr_ton', 'beam'), 'stir');
  assert.ok(G.endDay(t).ok); assert.equal(t.news.filter(n => n.startsWith('สรุปเมื่อวาน')).length, 1, 'หลายเรื่องรวมเป็นบรรทัดเดียว');
  t.applicants = []; assert.ok(G.toEvening(t).ok); assert.ok(!t.incidents.some(x => x.kind === 'fu'));
});

test('ไกล่เกลี่ยแล้วหาว่าลำเอียง: ขึ้นเป็นเคสค่ำถัดไป ปุ่มไกล่เกลี่ย/ยุ/เมิน กดยุแล้วโดนจับได้ทันที', () => {
  const G = force({ mediate: 'bias', stir: 'caught' }), s = set(G, QUIET); evening(s);
  assert.ok(G.respond(s, kase(s, 'beam', 'dr_ton'), 'mediate').ok);
  assert.equal(s.followUps[0].sum, false); assert.equal(s.followUps[0].tenant, 'dr_ton', 'ไกล่เกลี่ยทอยตามนิสัยผู้เสียหาย');
  assert.ok(G.endDay(s).ok); s.applicants = []; assert.ok(G.toEvening(s).ok);
  const i = s.incidents.findIndex(x => x.sub === 'social'), x = s.incidents[i]; assert.ok(i >= 0);
  assert.equal(x.act, 'mediate'); assert.equal(x.out, 'bias');
  assert.ok(s.chat.some(c => c.k === i && c.from === 'dr_ton'), 'บทเปิดเคสของผู้เสียหาย');
  assert.equal(G.respond(s, i, 'mediate').ok, false, 'ปุ่มปกติใช้ไม่ได้');
  assert.equal(G.respondFollow(s, i, 'soft').ok, false, 'ปุ่มทวงใช้ไม่ได้');
  s.heat = 30; const a = G.info(s, 'beam').mood, b = G.info(s, 'dr_ton').mood, n = s.followUps.length;
  const r = G.respondFollow(s, i, 'stir'); assert.ok(r.ok); assert.equal(r.out, 'caught');
  assert.equal(s.heat, 35); assert.equal(G.info(s, 'beam').mood, a - 10); assert.equal(G.info(s, 'dr_ton').mood, b - 10);
  assert.equal(s.followUps.length, n, 'กดในเคสตอนต่อแล้วไม่ต่อเป็นตอนใหม่');
  assert.ok(['me', 'beam'].every(w => s.chat.some(c => c.k === i && c.from === w)));
  assert.ok(G.load(JSON.stringify(s)), 'เซฟกลางค่ำที่มีเคสตอนต่อโหลดได้');
});

test('ลำดับและการซ่อน: ตอนต่อต่อท้ายเคสปกติ ค้างปรับมาก่อน วันละกดได้ 1 ที่เหลือเลื่อน แล้วหมดอายุเป็นสรุป', () => {
  const G = force({ ignore: 'worse' });
  for (let seed = 1; seed < 30; seed++) {
    const s = set(G, { 202: 'beam', 102: 'dr_ton', 201: 'pam', 103: 'mind' }, seed); s.day = 4; evening(s);
    const o = ++s.fuSeq; s.owed.push({ id: o, tenant: 'mind', amount: 800, since: 4, nag: 0 }); s.followUps.push({ id: o, kind: 'owed', tenant: 'mind', due: 5, late: 0 });
    assert.ok(G.respond(s, kase(s, 'pam', 'beam'), 'ignore').ok);
    assert.ok(G.endDay(s).ok); s.applicants = []; assert.ok(G.toEvening(s).ok);
    const fu = s.incidents.map((x, i) => [x, i]).filter(([x]) => x.kind === 'fu');
    assert.equal(fu.length, 1, 'กดได้วันละ 1 เรื่อง'); assert.ok(!fu[0][0].sub, 'ค้างปรับมาก่อน');
    assert.ok(s.incidents.slice(fu[0][1]).every(x => x.kind === 'fu'), 'ตอนต่ออยู่ท้ายคิว');
    const soc = s.followUps.find(f => f.kind === 'social'); assert.equal(soc.late, 1); assert.equal(soc.due, 6);
    // วันถัดไปถึงคิว: ซ่อนจนเคสก่อนหน้าจบ
    s.incidents.forEach((x, i) => x.kind === 'fu' ? G.respondFollow(s, i, 'hard') : G.respond(s, i, 'mediate'));
    s.followUps = s.followUps.filter(f => f.kind !== 'social' || f.act === 'ignore');
    if (!G.endDay(s).ok || s.phase !== 'morning') continue; s.applicants = []; G.toEvening(s);
    const j = s.incidents.findIndex(x => x.sub === 'social'); if (j < 0) continue;
    assert.equal(j, s.incidents.length - 1);
    const mine = s.chat.filter(c => c.day === s.day && c.k === j); assert.ok(mine.length);
    if (j > 0) assert.ok(mine.every(c => !shown(s).includes(c)), 'ยังไม่เห็นก่อนจบเคสก่อนหน้า');
    s.incidents.forEach((x, i) => { if (i < j) G.respond(s, i, 'ignore'); });
    assert.ok(mine.every(c => shown(s).includes(c)));
  }
  // เลื่อนครบ 2 วัน: หมดอายุ ใช้ผลปริยายในสรุปเมื่อวาน
  const s = set(G, QUIET); s.day = 6; s.followUps = [{ id: ++s.fuSeq, kind: 'social', act: 'ignore', out: 'worse', tenant: 'dr_ton', src: 'beam', vic: 'dr_ton', due: 6, late: 2, sum: false }];
  s.followUps.push({ id: ++s.fuSeq, kind: 'owed', tenant: 'beam', due: 6, late: 0 }); s.owed.push({ id: s.fuSeq, tenant: 'beam', amount: 500, since: 6, nag: 0 });
  assert.ok(G.toEvening(s).ok); assert.ok(!s.incidents.some(x => x.sub === 'social'));
  assert.equal(s.followUps.find(f => f.kind === 'social').sum, true);
  s.incidents.forEach((x, i) => G.respondFollow(s, i, 'drop')); s.visitor = null;
  const p = s.peace; s.news = []; G.socialSummary(s); assert.equal(s.peace, Math.max(0, p - 3)); assert.ok(s.news[0].includes('หนักกว่าเดิม'));
});

test('ช่วงสอน 3 วันไม่มีตอนต่อ / เคสลูกบ้านคนเดียวไม่มีตอนต่อ / ย้ายออกแล้วตอนต่อหาย', () => {
  for (let seed = 1; seed < 20; seed++) {
    const s = E.newTutorial('t', seed); for (const [r, t] of Object.entries(QUIET)) { E.room(s, r).tenantId = t; E.info(s, t).joined = 1; }
    evening(s); for (const a of E.SOC) E.respond(s, kase(s, 'beam', 'dr_ton'), a);
    assert.equal(s.followUps.length, 0);
  }
  const s = set(E, QUIET); evening(s); E.respond(s, kase(s, 'beam', 'beam'), 'mediate'); assert.equal(s.followUps.length, 0);
  const G = force({ ignore: 'worse' }), t = set(G, QUIET); evening(t); G.respond(t, kase(t, 'beam', 'dr_ton'), 'ignore'); assert.equal(t.followUps.length, 1);
  G.room(t, '303').tenantId = null; t.phase = 'morning'; assert.ok(G.toEvening(t).ok); assert.equal(t.followUps.length, 0);
});

test('เซฟ v4: ตอนต่อรอบ 2 โหลดได้ เซฟรอบ 1 และ v2/v3 ยังโหลดได้ รูปแบบเพี้ยนไม่โหลด', () => {
  const G = force({ ignore: 'vent', mediate: 'bias' }), s = set(G, QUIET); evening(s);
  G.respond(s, kase(s, 'beam', 'dr_ton'), 'ignore'); G.respond(s, kase(s, 'dr_ton', 'beam'), 'mediate');
  assert.equal(s.saveVersion, 4); assert.ok(E.load(JSON.stringify(s)));
  for (const v of [2, 3]) { const o = E.newGame('x', 3); o.saveVersion = v; for (const k of ['followUps', 'owed', 'pageRisk', 'fuSeq']) delete o[k]; assert.ok(E.load(JSON.stringify(o)), 'v' + v); }
  const r1 = E.newGame('x', 9); r1.owed.push({ id: 1, tenant: 'oat', amount: 700, since: 1, nag: 0 }); r1.followUps.push({ id: 1, kind: 'owed', tenant: 'oat', due: 2, late: 0 }); r1.fuSeq = 1;
  assert.ok(E.load(JSON.stringify(r1)), 'เซฟรอบ 1');
  const bad = [f => { f.act = 'fine'; }, f => { f.out = 'nope'; }, f => { f.src = 'nobody'; }, f => { delete f.sum; }];
  for (const b of bad) { const c = structuredClone(s); b(c.followUps[0]); assert.equal(E.load(JSON.stringify(c)), null, b.toString()); }
  const c = structuredClone(s); c.incidents = [{ kind: 'fu', sub: 'social', fu: 1, act: 'stir', out: 'bias', source: 'beam', victim: 'dr_ton' }];
  assert.equal(E.load(JSON.stringify(c)), null, 'ผลต้องอยู่ในชุดของแอคชั่นนั้น');
});

test('เล่นจริงทั้งเกม: บังคับผลเป็นเคสทุกครั้ง / เป็นสรุปทุกครั้ง เล่นจบได้ ไม่มีตัวแปรหลุด', async () => {
  const { run } = await import('../tools/sim.mjs');
  const engines = [E, force({ mediate: 'bias', stir: 'blowup', ignore: 'worse' }), force({ mediate: 'thanks', stir: 'caught', ignore: 'vent' })];
  let pending = 0;
  for (const G of engines) for (let i = 0; i < 20; i++) {
    const s = run(['smart', 'random', 'stir', 'idle'][i % 4], i * 37 + 5, G);
    const txt = s.chat.map(c => c.text).join('|') + s.news.join('|');
    assert.ok(!/\{[sv]\}|\{fine\}|undefined|NaN/.test(txt));
    pending += s.followUps.filter(f => f.kind === 'social').length;
    assert.ok(s.phase === 'over' || G.load(JSON.stringify(s)));
  }
  assert.ok(pending > 0, 'ตอนต่อรอบ 2 เกิดจริงในเกม');
});
