import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { E } from '../tools/load.mjs';
import { run } from '../tools/sim.mjs';

const dataDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data');

const freshRooms = (s, occupants) => {
  const rooms = ['201', '203', '101', '103', '202', '102'];
  for (const [i, id] of occupants.entries()) {
    E.room(s, rooms[i]).tenantId = id;
    E.info(s, id).joined = s.day;
  }
};

test('ตัวละครใหม่ครบ 6 คน มี minDay และข้อมูลภาษา/สัมภาษณ์ครบ', () => {
  const expected = { chef_toon: 1, pang: 5, jon: 8, tim: 9, moo: 10, tonkla: 12 };
  for (const [id, day] of Object.entries(expected)) {
    const t = E.T[id];
    assert.ok(t, id); assert.equal(t.minDay, day); assert.ok(t.name && t.qa.length && t.traits.length && t.secret, id);
    assert.ok(E.arc.almanacEntries[id], `almanac ${id}`);
  }
});

test('ตัวละครใหม่ทยอยเข้าคิวได้ตรงวัน โดยไม่ต้องต่อเติมตึก', () => {
  for (const [id, day] of Object.entries({ chef_toon: 1, pang: 5, jon: 8, tim: 9, moo: 10, tonkla: 12 })) {
    const s = E.newGame('test', day + 11); s.endless = true; s.day = day - 1; s.phase = 'evening'; s.incidents = []; s.applicants = [];
    if (day === 1) { const start = E.newGame('test', 12); assert.ok(start.applicants.includes(id), id); continue; }
    assert.ok(E.endDay(s).ok); assert.ok(s.applicants.includes(id), `${id} Day ${day}`);
  }
});

test('ลูกบ้านที่ย้ายออกกลับมาสมัครได้หลังพักครบ 3 วัน', () => {
  const limit = E.B.applicantsPerDay; E.B.applicantsPerDay = 22;
  try {
    const s = E.newGame('test', 5); s.endless = true; s.gone = ['chef_toon']; E.info(s, 'chef_toon').leftDay = 1;
    s.day = 2; s.phase = 'evening'; s.incidents = []; assert.ok(E.endDay(s).ok); assert.equal(s.day, 3); assert.ok(!s.applicants.includes('chef_toon'));
    s.phase = 'evening'; assert.ok(E.endDay(s).ok); assert.equal(s.day, 4); assert.ok(s.applicants.includes('chef_toon'));
  } finally { E.B.applicantsPerDay = limit; }
});

test('หมูกระทะสุ่มเมื่อหอตึงและมีอย่างน้อย 4 คน พร้อมตัวเลือกฮีล (มีเคสประจำวันค้างอยู่ด้วย)', () => {
  let picked;
  for (let seed = 1; seed <= 250 && !picked; seed++) {
    // เส้นทางเล่นจริง: ไม่เคลียร์เคส ให้ toEvening สร้างเคสประจำวันก่อนแล้วค่อยสุ่มแขก
    const s = E.newGame('test', seed); s.day = 8; s.peace = 40; freshRooms(s, ['dr_ton', 'beam', 'dj_kong', 'prae']);
    for (const r of E.active(s)) E.info(s, r.tenantId).mood = 40;
    E.toEvening(s); if (s.visitor === 'mookata' && s.incidents.length) picked = s;
  }
  assert.ok(picked, 'event should roll alongside daily cases in 250 deterministic seeds');
  assert.equal(picked.vcool.mookata, 15);
  const cash = picked.cash, mood = E.info(picked, 'dr_ton').mood, peace = picked.peace;
  assert.ok(E.answerVisitor(picked, 0).ok); assert.equal(picked.cash, cash - 800); assert.equal(E.info(picked, 'dr_ton').mood, mood + 12); assert.equal(picked.peace, peace + 10);
});

test('หมูกระทะเกิดจริงในเกมเต็มของซิม และเว้นอย่างน้อย 7 วัน', () => {
  const log = []; let game = 0;
  // นับครั้งละหนึ่งค่ำ แม้บอตจะลองกดหลายตัวเลือกจนเจอตัวที่จ่ายไหว (s.seed เปลี่ยนทุกครั้งที่สุ่ม จึงใช้เลขเกมแทน)
  const spy = { ...E, answerVisitor: (s, i) => { const last = log.at(-1); if (s.visitor === 'mookata' && !(last?.seed === game && last.day === s.day)) log.push({ seed: game, day: s.day, cases: s.incidents.length }); return E.answerVisitor(s, i); } };
  for (game = 0; game < 80; game++) run('smart', game * 7919, spy);
  assert.ok(log.length >= 10, `mookata should happen in real play, got ${log.length}`);
  assert.ok(log.some(x => x.cases > 0), 'should appear on evenings that already have cases');
  const bySeed = Object.groupBy(log, x => x.seed);
  for (const runs of Object.values(bySeed)) {
    for (const x of runs) assert.ok(x.day >= 8 && x.day <= E.B.days, `day ${x.day}`);
    for (let k = 1; k < runs.length; k++) assert.ok(runs[k].day - runs[k - 1].day >= 7, 'cooldown 7 days');
  }
});

test('ประโยคเปิดหมูกระทะ: เจ๊ติ๋มพูดเฉพาะตอนอยู่ในหอ', () => {
  const s = E.newGame('test', 3); s.visitor = 'mookata';
  assert.equal(E.visitorLine(s), E.V.mookata.entryLineFallback.th); assert.ok(!E.visitorLine(s).includes('เจ๊ติ๋ม'));
  E.room(s, '201').tenantId = 'tim';
  assert.equal(E.visitorLine(s), E.V.mookata.entryLine.th); assert.ok(E.visitorLine(s).startsWith('เจ๊ติ๋ม'));
});

test('เฮียชัยมาตรวจแน่นอนวันที่ 22 และล็อกตัวเลือกทัวร์ตามเงื่อนไข', () => {
  const s = E.newGame('test', 8); s.day = 22; s.cash = 99999; s.peace = 50; freshRooms(s, ['dr_ton', 'ek', 'mind', 'prae']);
  assert.ok(E.toEvening(s).ok); assert.equal(s.visitor, 'hia_chai_check'); assert.equal(E.visitorAvailable(s, 0), false);
  assert.equal(E.answerVisitor(s, 0).ok, false); assert.ok(E.visitorAvailable(s, 2));
  assert.ok(E.answerVisitor(s, 2).ok); assert.equal(s.billCut, 1000); assert.equal(s.peace, 56);
});

test('แขกพิเศษบอดี้การ์ดและแฟนคลับปลดตามลูกบ้านพร้อมคูลดาวน์', () => {
  for (const [visitor, tenant, day] of [['prae_bodyguard', 'prae', 12], ['aj_kong_fans', 'aj_kong', 10]]) {
    let found = false;
    for (let seed = 1; seed <= 250 && !found; seed++) {
      const s = E.newGame('test', seed); s.day = day; freshRooms(s, [tenant]); E.toEvening(s);
      if (s.visitor === visitor) { found = true; assert.equal(s.vcool[visitor], day + 10); }
    }
    assert.ok(found, visitor);
  }
});

test('เคล็ดลับเฮียชัยลดยอดจ่ายรอบสัปดาห์ถัดไป ฿1,000 จริง', () => {
  const play = cut => {
    const s = E.newGame('test', 31); s.day = 28; s.phase = 'evening'; s.incidents = []; s.cash = 50000; s.billCut = cut;
    assert.ok(E.endDay(s).ok); return s;
  };
  const base = play(0), cut = play(1000);
  assert.equal(cut.cash - base.cash, 1000); assert.equal(cut.billCut, 0);
  assert.ok(cut.news.some(n => n.includes('เฮียชัย')));
});

test('ข้อมูลภาษาไทยไม่มีตัวอักษรเสียเป็น ? หรือ �', () => {
  const bad = [];
  for (const f of fs.readdirSync(dataDir).filter(f => f.endsWith('.json'))) {
    const walk = (v, at) => {
      if (typeof v === 'string') { if (/\?{2,}|�|[A-Za-z]\?[a-z]/.test(v)) bad.push(`${f}:${at}`); }
      else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, at + '.' + k);
    };
    walk(JSON.parse(fs.readFileSync(path.join(dataDir, f), 'utf8')), '');
  }
  assert.deepEqual(bad, []);
});

test('พี่หมูมีคอมโบผังกับคุณหนูแพรและจ่าเข้ม', () => {
  const ids = E.combos.filter(k => k.a === 'moo' || k.b === 'moo').map(k => k.id).sort();
  assert.deepEqual(ids, ['moo_khem_standoff', 'moo_prae_tail']);
  const s = E.newGame('test', 41); E.room(s, '201').tenantId = 'moo'; E.info(s, 'moo').joined = 1; E.room(s, '202').tenantId = 'prae'; E.info(s, 'prae').joined = 1;
  s.phase = 'evening'; s.incidents = []; const cash = s.cash;
  assert.ok(E.endDay(s).ok); assert.ok(s.stats.combos.includes('moo_prae_tail')); assert.ok(s.cash >= cash + 1500);
});

test('คอมโบตัวละครใหม่ให้ผลรายคืนและโบนัสครั้งเดียว', () => {
  const s = E.newGame('test', 21); E.room(s, '201').tenantId = 'dr_ton'; E.info(s, 'dr_ton').joined = 1; E.room(s, '202').tenantId = 'chef_toon'; E.info(s, 'chef_toon').joined = 1;
  const mood = E.info(s, 'dr_ton').mood, peace = s.peace;
  s.phase = 'evening'; s.incidents = []; assert.ok(E.endDay(s).ok);
  assert.equal(E.info(s, 'dr_ton').mood, mood + 7); // ความปลอดภัยและกลิ่นอาหาร + คอมโบ
  assert.equal(s.peace, peace + 7); // ความสงบประจำวันปัดเศษ + คอมโบ
  const g = E.newGame('test', 22); const under404 = E.neighborsOf(g)['404'].down; E.room(g, under404).tenantId = 'jon'; E.info(g, 'jon').joined = 1; E.room(g, '404').tenantId = 'ghost_404'; E.info(g, 'ghost_404').joined = 1;
  g.building.push('attic_404'); g.phase = 'evening'; g.incidents = []; const cash = g.cash, rent = E.rentToday(g); // ค่าเช่ารายวันเข้าตอนนอน แยกจากโบนัสคอมโบ
  assert.ok(E.endDay(g).ok); assert.equal(g.cash, cash + rent + 600); assert.ok(g.stats.combos.includes('jon_lada_duet'));
});
