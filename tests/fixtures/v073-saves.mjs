// คลังเซฟตัวอย่างสังเคราะห์รุ่นเว็บจริง v0.7.3 (SAVE_VERSION 4, 10 ห้อง) สำหรับด่าน 1 (Migration v4 -> v5 & RR1.)
// โครงสร้างตรงกับ origin/main (v0.7.3): rooms 10 ห้อง ไม่มี furn/pos404/open404/unlock404Day/floor_4/floor_5/guard_booth
import { packLocalSave, exportSaveCodeV1 } from '../../src/save.js';

const V4_ROOM_IDS = ['201', '202', '203', '101', '102', '103', '301', '302', '303', '404'];

function baseV4(overrides = {}) {
  const rooms = V4_ROOM_IDS.map(id => ({
    id,
    tenantId: null,
    upgrades: [],
    broken: 0,
  }));
  return {
    saveVersion: 4,
    seed: 7073,
    dormName: 'หอสุขใจ v073',
    day: 1,
    phase: 'morning',
    cash: 3000,
    peace: 70,
    heat: 10,
    rooms,
    building: [],
    queue: [],
    visitor: null,
    bill: null,
    cut: null,
    vcool: {},
    endless: false,
    weekFines: 0,
    people: {},
    gone: [],
    followUps: [],
    owed: [],
    pageRisk: 0,
    fuSeq: 0,
    arcs: {},
    rel: {},
    taleDay: -99,
    applicants: ['dr_ton', 'pa_toi'],
    notice: null,
    asksLeft: 2,
    oracleUsed: false,
    charm: null,
    freeIgnore: true,
    peeped: false,
    blamed: false,
    evicted: false,
    incidents: [],
    chat: [],
    seen: [],
    news: [],
    result: null,
    stats: { fines: 0, stirs: 0, combos: [], rent: 0, paid: 0, visitors: 0 },
    ...overrides,
  };
}

function putTenant(save, roomId, tenantId, { mood = 72, joined = 1, known = false, upgrades = [] } = {}) {
  const r = save.rooms.find(x => x.id === roomId);
  if (!r) throw new Error('unknown v4 room ' + roomId);
  r.tenantId = tenantId;
  r.upgrades = [...upgrades];
  save.people[tenantId] = { mood, joined, known, reading: null, asked: [] };
}

export function buildV073Fixtures() {
  // 1. เซฟใหม่วันที่ 1 (v0.7.3 เพิ่งเริ่มหอ)
  const fresh_day1 = baseV4({
    seed: 101,
    dormName: 'หอใหม่เอี่ยม',
    day: 1,
    applicants: ['dr_ton', 'mind'],
  });

  // 2. เซฟกลางเกมวันที่ 15 (มีลูกบ้าน 5 ห้อง, อัปเกรดห้อง, เรื่องต่อเนื่อง, ค้างปรับ, บิลค่าน้ำไฟที่โดนตัด)
  const midgame_day15 = baseV4({
    seed: 1515,
    dormName: 'หอป้าต้อยซอยเก้า',
    day: 15,
    cash: 9650,
    peace: 64,
    heat: 31,
    building: ['floor_3', 'cctv_hallway', 'coin_washer'],
    applicants: ['pam', 'oat'],
    seen: ['chat_01_ceiling_war', 'chat_02_2am_somtum'],
    arcs: { pa_toi: { ep: 2, at: 11 } },
    rel: {},
    taleDay: 11,
    fuSeq: 2,
    owed: [{ id: 1, tenant: 'beam', amount: 400, since: 14, nag: 0 }],
    followUps: [{ id: 1, kind: 'owed', tenant: 'beam', due: 15, late: 0 }],
    stats: { fines: 4, fineCash: 1600, stirs: 2, combos: ['ceiling_war'], rent: 24500, paid: 2, visitors: 2, peaceSum: 960, peaceDays: 14, heatMax: 42 },
  });
  putTenant(midgame_day15, '101', 'pa_toi', { mood: 78, joined: 1, known: true, upgrades: ['vent'] });
  putTenant(midgame_day15, '102', 'dr_ton', { mood: 66, joined: 1, known: true, upgrades: ['sound1'] });
  putTenant(midgame_day15, '202', 'beam', { mood: 58, joined: 2, known: true });
  putTenant(midgame_day15, '201', 'noey', { mood: 80, joined: 4, known: false, upgrades: ['secondhand_ac'] });
  putTenant(midgame_day15, '301', 'ek', { mood: 74, joined: 10, known: false });

  // 3. เซฟจบ 28 วัน (v0.7.3 ชนะที่วันที่ 28, phase: 'over', result: 'win', endless: false)
  const finished_day28 = baseV4({
    seed: 2828,
    dormName: 'หอรอดครบ28',
    day: 28,
    phase: 'over',
    result: 'win',
    endless: false,
    cash: 26400,
    peace: 84,
    heat: 18,
    building: ['floor_3', 'cctv_hallway', 'coin_washer', 'oracle_stall_upgrade'],
    applicants: [],
    stats: { fines: 6, fineCash: 3200, stirs: 3, combos: ['ceiling_war', 'fish_case'], rent: 68400, paid: 4, visitors: 5, peaceSum: 2240, peaceDays: 28, heatMax: 35, util: 12400, bills: 3800 },
  });
  putTenant(finished_day28, '101', 'pa_toi', { mood: 88, joined: 1, known: true, upgrades: ['vent'] });
  putTenant(finished_day28, '102', 'dr_ton', { mood: 82, joined: 1, known: true, upgrades: ['sound1', 'sound2'] });
  putTenant(finished_day28, '201', 'prae', { mood: 91, joined: 12, known: true, upgrades: ['luxury_room'] });
  putTenant(finished_day28, '302', 'lung_somchai', { mood: 79, joined: 14, known: true });

  // 4. เซฟโหมดเล่นต่อ Endless (วันที่ 35 เกิน 28 วันไปแล้วใน v0.7.3)
  const endless_day35 = baseV4({
    seed: 3535,
    dormName: 'หออมตะ35',
    day: 35,
    phase: 'morning',
    result: null,
    endless: true,
    cash: 41200,
    peace: 76,
    heat: 24,
    building: ['floor_3', 'cctv_hallway', 'coin_washer', 'peephole_glass', 'free_ghost_mode'],
    applicants: ['pang', 'chef_toon'],
    stats: { fines: 9, fineCash: 5100, stirs: 4, combos: ['ceiling_war', 'peephole_spy'], rent: 95000, paid: 4, visitors: 7, peaceSum: 2590, peaceDays: 34, heatMax: 52, util: 18900, bills: 6200 },
  });
  putTenant(endless_day35, '101', 'pa_toi', { mood: 85, joined: 1, known: true });
  putTenant(endless_day35, '201', 'lung_somchai', { mood: 77, joined: 10, known: true });
  putTenant(endless_day35, '202', 'boss_k', { mood: 70, joined: 12, known: true, upgrades: ['steel_lock'] });
  putTenant(endless_day35, '301', 'aj_kong', { mood: 80, joined: 15, known: true });
  putTenant(endless_day35, '303', 'jon', { mood: 74, joined: 22, known: false });

  // 5. เซฟที่ซื้อ attic_404 แล้ว (มีน้องลดาอยู่ในห้อง 404 -> แปลงเป็น V.1 ต้องปลด floor_4 ฟรี + open404=true + pos404=2)
  const with_attic_404 = baseV4({
    seed: 4044,
    dormName: 'หออาถรรพ์404',
    day: 21,
    cash: 15800,
    peace: 71,
    heat: 22,
    building: ['floor_3', 'attic_404'],
    applicants: ['dr_ton', 'tim'],
    stats: { fines: 3, stirs: 1, combos: ['free_ghost_ac'], rent: 42000, paid: 3, visitors: 3 },
  });
  putTenant(with_attic_404, '302', 'pam', { mood: 75, joined: 8, known: true, upgrades: ['secondhand_ac'] });
  putTenant(with_attic_404, '404', 'ghost_404', { mood: 84, joined: 16, known: true });

  // 6. เซฟที่ซื้อ parcel_booth แล้ว (ชุดรวมเดิมของ v0.7.3 -> แปลงเป็น V.1 ต้องได้ guard_booth คู่กันอัตโนมัติ)
  const with_parcel_booth = baseV4({
    seed: 6060,
    dormName: 'หอตู้พัสดุครบ',
    day: 14,
    cash: 11200,
    peace: 80,
    heat: 19,
    building: ['parcel_booth', 'coin_washer'],
    applicants: ['mind', 'ek'],
    stats: { fines: 1, stirs: 0, combos: [], rent: 19500, paid: 2, visitors: 1 },
  });
  putTenant(with_parcel_booth, '101', 'mind', { mood: 82, joined: 2, known: true });
  putTenant(with_parcel_booth, '102', 'pa_toi', { mood: 79, joined: 1, known: true });

  // 7. เซฟรุ่นเก่ามาก v3 (มีช่อง tut เดิมแบบซ้อนเกมจริง)
  const legacy_v3 = baseV4({
    saveVersion: 3,
    seed: 303,
    dormName: 'หอรุ่น3ดั้งเดิม',
    day: 9,
    cash: 6400,
    tut: { oracle: 1 },
    building: ['parcel_booth'],
  });
  delete legacy_v3.evicted;
  delete legacy_v3.arcs;
  delete legacy_v3.rel;
  delete legacy_v3.followUps;
  delete legacy_v3.owed;

  const valid = {
    fresh_day1,
    midgame_day15,
    finished_day28,
    endless_day35,
    with_attic_404,
    with_parcel_booth,
    legacy_v3,
  };

  // สร้างรหัส RR1. และ localStorage envelope ของรุ่น v0.7.3 สำหรับทุกเคส
  const packaged = Object.fromEntries(
    Object.entries(valid).map(([name, state]) => [
      name,
      {
        state,
        rawV072: JSON.stringify(state),
        packedV073: packLocalSave(state, false),
        codeRR1: exportSaveCodeV1(state, {
          almanac: Object.keys(state.people),
          postcards: state.result === 'win' ? ['title_survivor'] : [],
        }),
      },
    ])
  );

  // เคสเซฟดัดแปลง / ตัดขาด / เสียหาย
  const baseCode = packaged.midgame_day15.codeRR1;
  const tamperedLocalObj = JSON.parse(packaged.midgame_day15.packedV073);
  tamperedLocalObj.data.cash = 888888;

  const corrupted = {
    tamperedLocal: JSON.stringify(tamperedLocalObj), // โหลดต่อได้แต่ต้องติดธง tampered=true
    truncatedLocal: packaged.midgame_day15.packedV073.slice(0, 120),
    truncatedRR1: baseCode.slice(0, Math.floor(baseCode.length / 2)),
    flippedCharRR1: baseCode.slice(0, 30) + (baseCode[30] === 'A' ? 'B' : 'A') + baseCode.slice(31),
    badPrefixRR1: 'RR9.' + baseCode.slice(4),
    emptyString: '',
    garbageJson: '{"saveVersion":4,"cash":"not_a_number"}',
    futureVersion: JSON.stringify({ ...fresh_day15Clone(midgame_day15), saveVersion: 99 }),
    negativeCashRaw: JSON.stringify({ ...fresh_day15Clone(midgame_day15), cash: -500 }),
    unknownTenantRaw: JSON.stringify({ ...fresh_day15Clone(midgame_day15), applicants: ['ghost_unknown_999'] }),
  };

  return { valid: packaged, corrupted };
}

function fresh_day15Clone(s) {
  return JSON.parse(JSON.stringify(s));
}
