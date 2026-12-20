// กติกาเกมล้วนๆ ไม่แตะหน้าจอ: ใช้ร่วมกันทั้งเกม ชุดเทส และตัวจำลอง
import { buildCharacterViews } from './characters.js';
export const SAVE_VERSION = 6;
export const FURN_SLOTS = ['bed', 'ac', 'desk', 'decor', 'sofa', 'kitchen']; // ช่วง 3: sofa/kitchen ใช้ได้เฉพาะห้องใหญ่ (ทุบรวม)
const emptyFurn = () => ({ bed: null, ac: null, desk: null, decor: null, sofa: null, kitchen: null });
const clamp = v => Math.max(0, Math.min(100, Math.round(v)));
const ok = (extra) => ({ ok: true, ...extra }), no = error => ({ ok: false, error });
const OPP = { left: 'right', right: 'left', up: 'down', down: 'up' };
// ผลของอัปเกรดที่คิดในกติกา (ชื่อ ราคา คำอธิบายมาจาก upgrades_catalog_v1.json)
const FX = { sound1: { blocks: 'noise', factor: .5 }, sound2: { blocks: 'noise', factor: 0 }, vent: { blocks: 'smell', factor: 0 }, ghost_ward: { blocks: 'weird', factor: 0 } };
// ลูกบ้านชุด 2 ที่สร้างจากตารางหลัก: ความเพ่งเล็งต่อวัน
const HEAT = { oat: 4, nuch: 5, aj_kong: 2, tim: 1, moo: 3 };
// สร้างผังตึก 6 ชั้น 18 ห้อง (+ปีก 18 ห้อง = 36 ห้อง) ตามตำแหน่งห้อง 404 บนชั้น 4 (1=ซ้าย, 2=กลาง, 3=ขวา)
function roomsForPos(pos = 2) {
  const f4 = pos === 1
    ? [{ id: '404', floor: 4, col: 1, needs: 'floor_4', special: 'ghost_404' }, { id: '402', floor: 4, col: 2, needs: 'floor_4' }, { id: '403', floor: 4, col: 3, needs: 'floor_4' }]
    : pos === 3
      ? [{ id: '401', floor: 4, col: 1, needs: 'floor_4' }, { id: '402', floor: 4, col: 2, needs: 'floor_4' }, { id: '404', floor: 4, col: 3, needs: 'floor_4', special: 'ghost_404' }]
      : [{ id: '401', floor: 4, col: 1, needs: 'floor_4' }, { id: '404', floor: 4, col: 2, needs: 'floor_4', special: 'ghost_404' }, { id: '403', floor: 4, col: 3, needs: 'floor_4' }];
  return [
    { id: '201', floor: 2, col: 1 }, { id: '202', floor: 2, col: 2 }, { id: '203', floor: 2, col: 3 },
    { id: '101', floor: 1, col: 1 }, { id: '102', floor: 1, col: 2 }, { id: '103', floor: 1, col: 3 },
    { id: '301', floor: 3, col: 1, needs: 'floor_3' }, { id: '302', floor: 3, col: 2, needs: 'floor_3' }, { id: '303', floor: 3, col: 3, needs: 'floor_3' },
    ...f4,
    { id: '501', floor: 5, col: 1, needs: 'floor_5' }, { id: '502', floor: 5, col: 2, needs: 'floor_5' }, { id: '503', floor: 5, col: 3, needs: 'floor_5' },
    { id: '601', floor: 6, col: 1, needs: 'floor_6' }, { id: '602', floor: 6, col: 2, needs: 'floor_6' }, { id: '603', floor: 6, col: 3, needs: 'floor_6' },
    // ปีกใหม่ห้อง 4-6 ของแต่ละชั้น (ชั้น 4 ใช้ 405-407 เพราะ 404 เป็นห้องพิเศษ) ซื้อเพิ่มทีละชั้น
    ...[1, 2, 3, 4, 5, 6].flatMap(f => [4, 5, 6].map(c => ({ id: String(f * 100 + (f === 4 ? c + 1 : c)), floor: f, col: c, wing: true, needs: f <= 2 ? 'wing_' + f : ['floor_' + f, 'wing_' + f] }))),
  ];
}
function buildGrid(rooms) {
  const layout = Object.fromEntries(rooms.map(r => [r.id, r]));
  const neighbors = {};
  for (const r of rooms) {
    neighbors[r.id] = {};
    for (const n of rooms) {
      const dc = n.col - r.col, df = n.floor - r.floor;
      const dir = df === 0 && dc === -1 ? 'left' : df === 0 && dc === 1 ? 'right' : dc === 0 && df === 1 ? 'up' : dc === 0 && df === -1 ? 'down' : null;
      if (dir) neighbors[r.id][dir] = n.id;
    }
  }
  return { rooms, layout, neighbors };
}
const GRIDS = { 1: buildGrid(roomsForPos(1)), 2: buildGrid(roomsForPos(2)), 3: buildGrid(roomsForPos(3)) };

export function createEngine({ tenants, adjacency, upgrades, chat, story, master, balance: B, events = { uninvitedVisitors: [] }, arc = null, followUps: FU = null, tutorialLines = null, utility: UL = null, stories: ST = null, characters = null, furniture = null }) {
  const charViews = characters ? buildCharacterViews(characters, { master, arc }) : null;
  const effMaster = charViews ? charViews.master : master;
  const effArc = charViews && arc ? { ...arc, almanacEntries: charViews.almanacEntries } : arc;
  const CHAR = charViews ? charViews.byId : {};
  const fromMaster = m => {
    const a = m.adjacency;
    return { id: m.id, name: m.name.th, group: m.group[0], rent: m.rentWeekly, minDay: m.minDay || 1, traits: m.visibleTraits.map(t => t.th), secret: m.secretTrait.name.th,
      emits: Object.entries(a.emits).filter(([k, v]) => k === 'safety' ? v !== 0 : v > 0).map(([type, v]) => ({ type, level: type === 'safety' && v < 0 ? v / 2 : v, dirs: a.emitDirections })),
      sens: a.sensitivities, heat: HEAT[m.id] || 0, qa: m.interview.baitQuestions.map(q => [q.question.th, q.reply.th]),
      roomPrefs: m.roomPrefs || { minRoomGrade: m.id === 'prae' ? 2 : 0, luxuryBonus: m.id === 'prae', favFurnTags: [], moveStubborn: ['ghost_404', 'boss_k', 'ja_khem'].includes(m.id) ? 'refuse' : m.id === 'prae' ? 'warn' : 'normal', onlyRoom: m.id === 'ghost_404' ? '404' : null } };
  };
  const all = charViews
    ? charViews.tenants
    : [...tenants.map(t => ({ ...t, roomPrefs: t.roomPrefs || { minRoomGrade: t.id === 'prae' ? 2 : 0, luxuryBonus: t.id === 'prae', favFurnTags: [], moveStubborn: ['ghost_404', 'boss_k', 'ja_khem'].includes(t.id) ? 'refuse' : t.id === 'prae' ? 'warn' : 'normal', onlyRoom: t.id === 'ghost_404' ? '404' : null } })),
      ...effMaster.tenants.filter(m => !tenants.some(t => t.id === m.id)).map(fromMaster)];
  const T = Object.fromEntries(all.map(t => [t.id, t]));
  const items = Array.isArray(upgrades) ? upgrades : upgrades.items;
  const U = Object.fromEntries(items.map(u => [u.id, { id: u.id, cat: u.category || 'room', subcat: u.subcat || (u.category === 'room' ? 'defense' : null), lobbySlot: u.lobbySlot || null, legacy: !!u.legacy, name: u.name.th ?? u.name, cost: u.cost, requires: u.requires, desc: u.desc?.th ?? '', quip: u.installQuip?.th ?? '', ...FX[u.id], ...(u.blocks ? { blocks: u.blocks, factor: u.factor } : {}) }]));
  const FURN_META = furniture || { tradeInRate: 0.5, slots: {}, gradeThresholds: {}, items: [] };
  const F = Object.fromEntries((FURN_META.items || []).map(f => [f.id, { id: f.id, slot: f.slot, tier: f.tier || 1, cost: f.cost, gradeScore: f.gradeScore || 0, rentWeekly: f.rentWeekly || 0, tags: f.tags || [], special: !!f.special, allowIn404: f.allowIn404 !== false, bigOnly: !!f.bigOnly, name: f.name?.th ?? f.name, desc: f.desc?.th ?? '', quip: f.installQuip?.th ?? '' }]));
  const M = Object.fromEntries(effMaster.tenants.map(t => [t.id, t]));
  const S = Object.fromEntries((story.templates || story).map(t => [t.id, t]));
  const STORY = { ceiling_war: 'chat_01_ceiling_war', fish_case: 'chat_09_plara_cat_heist', ghost_hunt: 'chat_15_ghost_hunt_viral', pa_toi: 'chat_02_2am_somtum', beam: 'chat_05_beam_rage_stream', noey: 'chat_08_noey_secret_cats', boss_k: 'chat_10_boss_k_scam_calls', ek: 'chat_04_ek_calls_191',
    mind: 'chat_03_parcel_missing', dj_kong: 'chat_06_dj_friday_party', oat: 'chat_12_oat_loan_sharks', nuch: 'chat_13_nuch_chemical_fumes', ghost_404: 'chat_14_ghost_404_chill', aj_kong: 'chat_17_aj_kong_3am_chant', prae: 'chat_18_prae_luxury_complaint',
    cat_club: 'chat_32_cat_club', live_parcel_chaos: 'chat_33_live_parcel_chaos', herbal_shrine: 'chat_34_herbal_shrine', tum_ac_fix: 'chat_35_tum_ac_fix', somsri_meter_alliance: 'chat_36_somsri_meter_alliance' };
  // ช่องที่บทของลูกบ้านแต่ละคนเล่าถึง (ไม่มีในนี้ = ใช้ได้ทุกช่อง)
  const STORY_CH = { pa_toi: ['smell', 'noise'], beam: ['noise'], noey: ['smell', 'noise'], boss_k: ['noise', 'weird'], mind: ['weird'], dj_kong: ['noise'], oat: ['weird', 'noise'], nuch: ['smell'], ghost_404: ['weird'] };
  // แชตที่เกิดจากการซื้อของหรือถึงวันสำคัญ (เฉพาะ building_upgrade / landlord_perk ไม่ให้ guard_block_visitor ทับ)
  const ON_BUY = Object.fromEntries(Object.values(S).filter(t => (t.trigger?.type === 'building_upgrade' && t.trigger.upgrade) || (t.trigger?.type === 'landlord_perk' && t.trigger.perk)).map(t => [t.trigger.upgrade || t.trigger.perk, t.id]));
  // รวมแขกจาก combosAndEvents.json และซองตัวละคร kind: "visitor" (ซองเติม audio/art/origin/role ให้ครบ)
  const V = Object.fromEntries((events.uninvitedVisitors || []).map(v => [v.id.replace('visitor_', ''), { ...v, hasScene: !!v.rule?.buildingWide || ['visitor_jae_pook', 'visitor_utility_shock', 'visitor_inspector_lobby', 'visitor_ghost_youtuber', 'visitor_hia_chai_final', 'visitor_mookata'].includes(v.id) }]));
  if (charViews?.visitors) {
    for (const [vid, envV] of Object.entries(charViews.visitors)) {
      if (V[vid]) {
        V[vid] = { ...V[vid], origin: envV.origin, role: envV.role, art: { ...(V[vid].art || {}), ...(envV.art || {}) }, audio: { ...(V[vid].audio || {}), ...(envV.audio || {}) }, hasScene: V[vid].hasScene || envV.hasScene };
      } else {
        V[vid] = envV;
      }
    }
  }
  const layout = GRIDS[2].layout;
  const neighbors = GRIDS[2].neighbors;
  const posOf = s => [1, 2, 3].includes(s?.pos404) ? s.pos404 : 2;
  const layoutOf = s => GRIDS[posOf(s)].layout;
  // ช่วง 2 ทุบรวมห้อง: ห้องหลัก r.big = id ห้องขวาที่ถูกรวม / ห้องที่ถูกรวม r.part = id ห้องหลัก (เซฟเก่าไม่มีฟิลด์ = ไม่มีห้องรวม)
  const neighborsOf = s => {
    const base = GRIDS[posOf(s)].neighbors, ms = (s?.rooms || []).filter(r => r.big);
    if (!ms.length) return base;
    const alias = {}, out = {}; for (const r of ms) alias[r.big] = r.id;
    const put = (o, id, d) => { for (const [k, v] of Object.entries(d || {})) { const to = alias[v] ?? v; if (to !== id && !(k in o)) o[k] = to; } };
    for (const [id, d] of Object.entries(base)) if (!alias[id]) put(out[id] = {}, id, d);
    for (const r of ms) put(out[r.id], r.id, base[r.big]);
    return out;
  };
  const MERGE_COST = B.mergeCost || 5000, MERGE_RENT = B.mergeRent || 2.5;
  // ตัวสุ่มเก็บเลขไว้ในเซฟ โหลดใหม่แล้วผลไม่เปลี่ยน
  function rand(s) { s.seed = (s.seed + 0x6D2B79F5) | 0; let t = Math.imul(s.seed ^ s.seed >>> 15, 1 | s.seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  const pick = (s, a) => a[Math.floor(rand(s) * a.length)];
  // V.1.1 คู่แฟนกันอยู่ห้องเดียวกัน: ห้องหลัก tenantId = คนค่าเช่าสูงกว่า (จ่ายปกติ) / partnerId = คนย้ายเข้า (จ่าย 0) เซฟเก่าไม่มี partnerId = ห้องเดี่ยว
  const roomOf = (s, tid) => s.rooms.find(r => r.tenantId === tid || (tid != null && r.partnerId === tid));
  const room = (s, id) => s.rooms.find(r => r.id === id);
  const active = s => s.rooms.filter(r => r.tenantId);
  const occ = r => r ? (r.partnerId && r.tenantId ? [r.tenantId, r.partnerId] : r.tenantId ? [r.tenantId] : []) : [];
  const resIds = s => s.rooms.flatMap(occ);
  const sensOf = ids => { if (ids.length < 2) return T[ids[0]]?.sens ?? {}; const o = {}; for (const k of ['noise', 'smell', 'weird']) o[k] = Math.max(...ids.map(i => T[i]?.sens?.[k] ?? 1)); return o; };
  const has = (s, id) => s.building.includes(id);
  const isOpen = (s, id) => {
    const L = layoutOf(s)[id];
    if (!L) return false;
    if (id === '404') return has(s, 'attic_404') || (has(s, 'floor_4') && !!s.open404);
    if (s.rooms?.find(r => r.id === id)?.part) return false; // ถูกทุบรวมเข้าห้องข้าง ๆ แล้ว
    return !L.needs || [].concat(L.needs).every(n => has(s, n));
  };
  const ORACLE_DAYS = B.oracleDays || 3, SMALL_FINE = B.smallFine || 500;
  const oracleOpen = s => s.day <= ORACLE_DAYS || has(s, 'oracle_stall_upgrade');
  // k = เลขเคสของคืนนี้ ให้หน้าแชตปล่อยข้อความทีละเคส
  let tagK = null;
  const say = (s, from, text) => { s.chat.push(tagK == null ? { day: s.day, from, text } : { day: s.day, from, text, k: tagK }); if (s.chat.length > 120) s.chat.shift(); };
  const info = (s, id) => s.people[id] ??= { mood: B.startMood, joined: 0, known: false, reading: null, asked: [] };
  const fill = (text, src, vic, s) => text.replaceAll('{s}', T[src].name).replaceAll('{v}', T[vic].name).replaceAll('{sr}', roomOf(s, src)?.id ?? '');
  const block = (r, type) => r.defOff ? 1 : Math.min(1, ...r.upgrades.filter(u => U[u]?.blocks === type).map(u => U[u].factor));
  const near = (s, r) => Object.values(neighborsOf(s)[r.id] || {}).map(n => room(s, n)).filter(Boolean);
  // คะแนนและเกรดห้องจากเฟอร์นิเจอร์ 4 ช่อง + แอร์เดิม (0=ดูจน, 1=ธรรมดา, 2=หรูดูดี)
  function roomGradeScore(r) {
    if (!r) return 0;
    let sc = 0;
    for (const sl of FURN_SLOTS) { const fid = r.furn?.[sl]; if (fid && F[fid]) sc += F[fid].gradeScore || 0; }
    if (r.upgrades?.includes('secondhand_ac') && !r.furn?.ac) sc += 1;
    if (r.big && r.furn?.sofa && r.furn?.kitchen) sc += 1; // ห้องใหญ่แต่งมุมโซฟา+ครัวครบ ได้โบนัสเกรด
    if (r.upgrades?.includes('luxury_room')) sc = Math.max(sc, 5);
    return sc;
  }
  const roomGrade = r => { const sc = roomGradeScore(r); return sc >= 5 ? 2 : sc >= 2 ? 1 : 0; };
  function poorRoomWarning(s, tid, roomOrId) {
    const r = typeof roomOrId === 'string' ? room(s, roomOrId) : roomOrId;
    const minG = T[tid]?.roomPrefs?.minRoomGrade || 0;
    if (!r || !minG) return null;
    const g = roomGrade(r);
    if (g >= minG) return null;
    return { warn: true, tenantId: tid, roomId: r.id, roomGrade: g, neededGrade: minG, text: T[tid].name + ' มองห้อง ' + r.id + ' แล้วส่ายหน้า (ห้องดูจนไป อาจบ่นและขู่ย้ายออกถ้าไม่รีบแต่งเพิ่ม)' };
  }
  // M5 ผลตามหลังการปรับ: นิสัยจาก tenants_master_16 (trait) สัดส่วนและบทจาก data/followUps.json
  const FR = { maxOwed: 2, selfPayDays: 3, selfPayShare: .3, perDay: 2, actPerDay: 1, maxDelay: 2, noFine: [], ...FU?.rules };
  const traitOf = id => M[id]?.trait || T[id]?.trait || 'polite';
  // เพศของลูกบ้าน (ข้อมูลยังไม่มีช่อง gender ใช้รายชื่อตามบทไปก่อน ถ้าไฟล์ใส่ gender: 'm'/'f' มาจะใช้ของไฟล์)
  const MALE = ['dr_ton', 'ek', 'beam', 'dj_kong', 'boss_k', 'ja_khem', 'oat', 'aj_kong', 'lung_somchai'];
  const male = id => (M[id]?.gender ?? T[id]?.gender) ? (M[id]?.gender ?? T[id]?.gender) === 'm' : MALE.includes(id);
  const canFine = x => !FR.noFine.includes(x.source);
  // บทตามลำดับ: ของตัวละคร > ของนิสัย > กลาง เลือกแบบแฮชตายตัว ไม่เรียก rand() ลำดับสุ่มของเกมไม่เลื่อน
  const fuLine = (s, set, id, amount = 0, x = null) => {
    const p = set && (set[id]?.length ? set[id] : set[traitOf(id)]?.length ? set[traitOf(id)] : set.any) || [];
    if (!p.length) return null;
    const h = Math.imul((s.seed ^ Math.imul(s.day, 0x9E3779B1) ^ Math.imul(s.chat.length + 7, 0x85EBCA6B)) >>> 0, 0x27D4EB2F) >>> 0;
    const l = p[((h ^ h >>> 15) >>> 0) % p.length].replaceAll('{fine}', Math.round(amount).toLocaleString('en-US'));
    return x ? l.replaceAll('{s}', T[x.source].name).replaceAll('{v}', T[x.victim].name) : l;
  };
  // M5 รอบ 2: ไกล่เกลี่ย/ยุ/เมิน มีตอนต่อ ทอยตามนิสัยของลูกบ้านที่ data ระบุ (who) เปิดเมื่อมี odds ในไฟล์
  const SOC = ['mediate', 'stir', 'ignore'], socOn = a => SOC.includes(a) && !!FU?.[a]?.outcomes && Object.keys(FU[a].odds || {}).length > 0;
  const whoOf = (a, x) => FU[a].who === 'source' ? x.source : x.victim;
  // M5 รอบ 3: ปรับแล้วลูกบ้านขู่แจ้งเพจแฉ ตัดบทได้สองทาง เปิดเมื่อไฟล์มีบท threat
  const THREAT = ['talk', 'dare'], thOn = () => !!FU?.threat?.fx && !!FU.fine?.outcomes?.threat?.lines;
  const PAGE = { decay: .3, ...FU?.page };
  const found = (s, id) => { if (s.stats.combos.includes(id)) return false; s.stats.combos.push(id); return true; };
  // บิล (อีเวนต์จ่ายเงินแทนระบบหนี้): ทอยด้วยแฮชตายตัว ไม่เรียก rand() ลำดับสุ่มเดิมของเกมไม่เลื่อน
  const BILL = { chance: .4, gap: 2, grow: .25, list: [], ...B.bills }, billOf = id => BILL.list.find(b => b.id === id);
  const hr = (s, salt) => (Math.imul((s.seed ^ Math.imul(s.day, 0x9E3779B1) ^ Math.imul(salt, 0x85EBCA6B)) >>> 0, 0x27D4EB2F) >>> 0) / 4294967296;
  // V1.3 เล่นยาว: ค่าคุมจาก balance.json longPlay (ไม่มีไฟล์ใช้ค่าเดียวกับสเปก)
  const LP = { crowdingStart: 6, crowdingStep: 3, crowdingPeacePerStep: -1, passivePeaceCap: 4, endlessHeatWeeklyDecay: 30, blameShiftCooldownDays: 3, blameShiftPeaceCost: -4, commonAreaPeaceThreshold: 75, commonAreaChance: .4,
    highPeaceVisitorMinDay: 22, highPeaceVisitorPeaceThreshold: 80, highPeaceVisitorChance: .3, highPeaceVisitorCooldownDays: 5, outageMinDay: 29, outageChance: .25, outageCooldownDays: 4, outageDurationDays: 2,
    seasonStartDay: 15, seasonIntervalDays: 10, seasonDurationDays: 5, graduationMinDays: 28, graduationPostArcDays: 7, graduationChance: .25, graduationCooldownDays: 7, graduationApplicantCooldownDays: 14, graduationStayExtensionDays: 21, ...B.longPlay };
  const SEASONS = {
    heatwave: { name: 'หน้าร้อนนรกแตก', short: 'หน้าร้อน', fx: 'ค่าน้ำไฟ +25%, อารมณ์ลูกบ้าน -2/คืน' },
    monsoon: { name: 'หน้าฝนน้ำรอระบาย', short: 'หน้าฝน', fx: 'บิลซ่อมบ่อยขึ้น, สงบ -2/คืน, คนขอเช่าเหลือ 1/วัน' },
    crackdown: { name: 'ช่วงกวดขันพื้นที่', short: 'กวดขัน', fx: 'เพ่งเล็งขึ้นแรง 1.5x, ลดเองเหลือ -1/วัน' },
    festival: { name: 'เทศกาลซอยคึกคัก', short: 'เทศกาล', fx: 'รายได้สิ่งอำนวยความสะดวก +20%, สงบ -3/คืน' },
  };
  const OUTAGES = {
    cctv_hallway: { name: 'กล้องวงจรปิดดับ', cost: 800, fx: 'ไม่ลดค่าเพ่งเล็งรายวัน', pen: { heat: 5 } },
    guard_booth: { name: 'ป้อมยามไฟช็อต/ยามลาป่วย', cost: 700, fx: 'ไม่บวกสงบและไม่ลดเพ่งเล็ง', pen: { peace: -5 } },
    coin_washer: { name: 'เครื่องซักผ้าหยอดเหรียญค้าง', cost: 600, fx: 'ไม่ได้รายได้ ฿400/วัน', pen: { moodAll: -3 } },
    parcel_booth: { name: 'ตู้พัสดุกลอนพัง', cost: 500, fx: 'ไม่บวกสงบและเสี่ยงพัสดุหาย', pen: { peace: -6 } },
    room_defense: { name: 'อุปกรณ์กันป่วนห้อง {room} ชำรุด', cost: 600, fx: 'ห้องนี้กลับมาก่อเรื่องได้ชั่วคราว', pen: { adjacentMood: -6 } },
  };
  const DEF_UP = ['sound1', 'sound2', 'vent'];
  // V1.3 บทเสริมจากทีมเนื้อเรื่อง (runtimeChat.v13) ไม่มีก็ใช้ข้อความระบบเดิม
  const L13 = chat.v13 || {}, l13 = (o, rep = {}) => o?.th ? Object.entries(rep).reduce((t, [k, v]) => t.replaceAll('{' + k + '}', v), o.th) : '';
  const OUT_KEY = { cctv_hallway: 'outage_cctv', guard_booth: 'outage_guard', coin_washer: 'outage_washer', parcel_booth: 'outage_parcel', room_defense: 'outage_room' };
  const seasonIs = (s, id) => !s.tutorial && s.season?.id === id;
  const isDown = (s, id) => s.outage?.id === id;
  const heatUp = (s, v) => v > 0 && seasonIs(s, 'crackdown') ? Math.round(v * 1.5) : v;
  const billCost = (s, b) => Math.round(b.cost * (1 + BILL.grow * Math.min(5, Math.floor((s.day - 1) / 7))) / 50) * 50;
  // ค่าน้ำค่าไฟรายสัปดาห์ (บทจาก data/utilityLines.json ถ้าไม่มีไฟล์ใช้ข้อความสำรอง)
  const UT = { base: 1000, perTenant: 400, grow: .15, maxGrowWeek: 5, fee: 500, cutPeace: -6, cutMood: -3, ...B.utility };
  const utilCost = s => Math.round((UT.base + UT.perTenant * active(s).length) * (1 + UT.grow * Math.min(UT.maxGrowWeek ?? 5, Math.max(0, Math.ceil(s.day / 7) - 1))) * (seasonIs(s, 'heatwave') ? 1.25 : 1) / 50) * 50;
  // ส่วนลดเฮียชัยที่จะหักรอบถัดไป กับยอดสุทธิที่ต้องจ่ายจริง (ใช้โชว์ให้ตรงกับที่หักตอนนอน)
  const utilCut = s => Math.min(utilCost(s), s.billCut || 0);
  const utilDue = s => utilCost(s) - utilCut(s);
  const restoreCost = s => s.cut ? s.cut.owed + UT.fee : 0;
  const uFill = (t, v) => Object.entries(v).reduce((a, [k, x]) => a.replaceAll('{' + k + '}', typeof x === 'number' ? x.toLocaleString('en-US') : x), t);
  const uPick = (s, a, salt) => Array.isArray(a) && a.length ? a[Math.floor(hr(s, salt) * a.length)] : null;
  // เรื่องส่วนตัวของลูกบ้าน (arcs) กับความสัมพันธ์ที่ตามตัวคน (relations) จาก data/tenantStories.json
  // ทอยด้วยแฮชตายตัว ไม่เรียก rand() ลำดับสุ่มเดิมของเกมไม่เลื่อน ไม่มีไฟล์ = ปิดทั้งระบบ
  const TR = { gap: 1, firstDay: 2, busy: 3, talkChance: .4, loyalMood: 1, ...ST?.rules };
  const ARC = ST?.arcs || {}, REL = Object.fromEntries((ST?.relations || []).map(r => [r.id, r])), RT = ST?.types || {};
  const taleKey = sid => [sid.slice(0, 3), sid.slice(4)];
  const storyEps = sid => { const [k, id] = taleKey(sid); return k === 'arc' ? ARC[id] : k === 'rel' ? REL[id]?.eps : null; };
  const storyEp = x => x && x.kind === 'story' ? storyEps(x.sid)?.[x.ep] ?? null : null;
  // สถานะ: s.arcs[id] = { ep ตอนถัดไป, at วันที่จบตอนล่าสุด } / s.rel[id] = { type, ep, at }
  const taleState = (s, sid) => { const [k, id] = taleKey(sid); return k === 'arc' ? s.arcs?.[id] : s.rel?.[id]; };
  const relOf = (s, rid) => REL[rid] ? { ...REL[rid], ep: s.rel?.[rid]?.ep || 0, type: s.rel?.[rid]?.type || REL[rid].type } : null;
  // ความสัมพันธ์ที่เริ่มแล้ว (เล่นไปอย่างน้อยหนึ่งตอน) ของลูกบ้านคนนี้
  const relsOf = (s, id) => Object.keys(s.rel || {}).map(rid => relOf(s, rid)).filter(r => r && r.ep > 0 && (r.a === id || r.b === id));
  const taleFill = (s, text, a, b) => String(text).replaceAll('{a}', T[a]?.name ?? '').replaceAll('{b}', T[b]?.name ?? '').replaceAll('{dorm}', s.dormName);

  function newGame(dormName = 'หอสุขใจ', seed = Date.now(), tut = false) {
    const s0 = seed | 0;
    const h404 = Math.imul((s0 ^ 0x9E3779B1) >>> 0, 0x85EBCA6B) >>> 0;
    const pos404 = (h404 % 3) + 1;
    const s = { saveVersion: SAVE_VERSION, seed: s0, dormName: String(dormName).trim().slice(0, 24) || 'หอสุขใจ', day: 1, phase: 'morning', cash: B.startCash, peace: B.startPeace, heat: B.startHeat,
      pos404, open404: false, unlock404Day: null, justUnlocked404: null, lastUtilHint: null,
      rooms: GRIDS[pos404].rooms.map(r => ({ id: r.id, tenantId: null, upgrades: [], furn: emptyFurn(), broken: 0 })), building: [], queue: [], visitor: null, bill: null, cut: null, utilUnpaidWeeks: 0, negCashDays: 0, vcool: {}, endless: false, weekFines: 0,
      people: {}, gone: [], followUps: [], owed: [], pageRisk: 0, fuSeq: 0, arcs: {}, rel: {}, taleDay: -99, applicants: [], notice: null, asksLeft: 0, oracleUsed: false, charm: null, freeIgnore: true, peeped: false, blamed: false, evicted: false, incidents: [], chat: [], seen: [], news: [], result: null, stats: { fines: 0, stirs: 0, combos: [], rent: 0, paid: 0, visitors: 0, moves: 0 } };
    if (tut) s.tutorial = { oracle: 0, shop: 0 };
    migrateSaveV13(s); morning(s); return s;
  }
  // ข่าวเช้าน้ำไฟวันที่ 6 ของสัปดาห์ (AB-โค้ด): ใบ้ชื่อ/ห้องลูกบ้านที่ใช้น้ำไฟผิดปกติ (เลือกคนที่ยังไม่รู้ความลับก่อน)
  function utilHint(s) {
    const act = resIds(s).map(id => ({ tenantId: id, id: roomOf(s, id).id }));
    if (!act.length) return null;
    const hidden = act.filter(r => !info(s, r.tenantId).known);
    const pool = hidden.length ? hidden : act;
    const r = pool[Math.floor(hr(s, 67) * pool.length)];
    const tid = r.tenantId, t = T[tid];
    const custom = UL?.roomHints?.[tid] || t?.utilityHint?.th;
    const text = custom
      ? uFill(custom, { room: r.id, name: t.name })
      : `มิเตอร์น้ำไฟห้อง ${r.id} (${t.name}) พุ่งผิดปกติสัปดาห์นี้ ลองสังเกตดูให้ดี`;
    return { day: s.day, roomId: r.id, tenantId: tid, text };
  }
  // ช่วงสอน 3 วัน: state แยกจากเกมจริง ไม่มีทางแพ้ จบแล้ว UI เริ่ม newGame ใหม่ทั้งหมด
  const TUT_DAYS = 3;
  // ช่วงสอนไม่สุ่มกลุ่มบอสเค: ชื่อเป็นกลุ่มหลายคน ประโยคบังคับวันแรกอ่านแปลก
  const TUT_SKIP = ['boss_k'];
  function newTutorial(dormName, seed) { return newGame(dormName, seed, true); }
  function safe(s) {
    if (!s.tutorial) return;
    s.cash = Math.max(500, s.cash); s.peace = Math.max(30, s.peace); s.heat = Math.min(60, s.heat);
    for (const id of resIds(s)) info(s, id).mood = Math.max(20, info(s, id).mood);
  }
  function morning(s) {
    s.phase = 'morning'; s.asksLeft = B.asksPerDay + (has(s, 'peephole_glass') ? 1 : 0); s.askUsed = {}; s.oracleUsed = false; s.charm = null; s.freeIgnore = true; s.peeped = s.blamed = s.evicted = false; s.incidents = []; s.visitor = null; s.bill = null;
    // ปลดล็อกห้อง 404 อัตโนมัติใน 1-2 คืนหลังต่อเติมชั้น 4
    s.justUnlocked404 = null;
    if (has(s, 'floor_4') && !s.open404 && s.unlock404Day != null && s.day >= s.unlock404Day) {
      s.open404 = true; s.unlock404Day = null;
      const u4 = UL?.unlock404 || {};
      const uNews = uPick(s, u4.news, 107) || 'เหตุการณ์อาถรรพ์ชั้น 4: ประตูห้อง 404 แง้มเปิดเองเมื่อคืน!';
      s.news.push(uNews);
      if (u4.oracleComment) s.news.push(u4.oracleComment);
      s.justUnlocked404 = { day: s.day, pos404: s.pos404, title: u4.title || 'คืนอาถรรพ์: ประตูห้อง 404 แง้มเปิดเอง!', banner: u4.banner || uNews, oracleComment: u4.oracleComment || '' };
      queue(s, 'chat_26_attic_404_unlock');
    }
    // ลูกบ้านที่ย้ายออกกลับมาสมัครได้หลังพัก 3 วัน ป้องกันผู้สมัครหมดในเกมยาว 42 วัน
    const pool = all.map(t => t.id).filter(id => !roomOf(s, id) && (M[id]?.minDay || 1) <= s.day && (!s.gone.includes(id) || s.day - (info(s, id).leftDay ?? 0) >= 3) && (id !== 'ghost_404' || isOpen(s, '404')) && !(s.tutorial && TUT_SKIP.includes(id)) && !((s.leaseCooldown?.[id] || 0) > s.day));
    // สุ่มผู้สมัครตามเดิมก่อน แล้วแทนช่องสุดท้ายด้วยตัวใหม่ที่เปิดรับวันนี้ เพื่อให้เจอแน่นอน
    s.applicants = [];
    while (pool.length && s.applicants.length < (seasonIs(s, 'monsoon') ? 1 : B.applicantsPerDay)) s.applicants.push(pool.splice(Math.floor(rand(s) * pool.length), 1)[0]);
    const isDebutToday = id => (M[id]?.debutGuaranteed !== undefined ? M[id].debutGuaranteed : true) && M[id]?.minDay === s.day;
    for (const id of pool.concat(s.applicants).filter(isDebutToday)) if (!s.applicants.includes(id)) s.applicants[s.applicants.length - 1] = id;
    // ผีห้อง 404 มาเคาะเองเมื่อห้อง 404 เปิดและว่าง
    if (pool.includes('ghost_404') && !roomOf(s, 'ghost_404') && room(s, '404') && !room(s, '404').tenantId && !s.applicants.includes('ghost_404') && !s.applicants.some(isDebutToday)) s.applicants[s.applicants.length - 1] = 'ghost_404';
    // กัน Soft-lock: ผู้สมัครแต่ละวันต้องมีสายธรรมดา (minRoomGrade === 0) อย่างน้อย 1 คนเสมอ
    if (s.applicants.length && !s.applicants.some(id => (T[id]?.roomPrefs?.minRoomGrade || 0) === 0 && id !== 'ghost_404')) {
      const normalPool = pool.filter(id => (T[id]?.roomPrefs?.minRoomGrade || 0) === 0 && id !== 'ghost_404' && !s.applicants.includes(id));
      const fallbackNormal = normalPool.length ? normalPool : all.map(t => t.id).filter(id => !roomOf(s, id) && id !== 'ghost_404' && (M[id]?.minDay || 1) <= s.day && (T[id]?.roomPrefs?.minRoomGrade || 0) === 0 && !s.applicants.includes(id));
      if (fallbackNormal.length) {
        const chosen = fallbackNormal[Math.floor(hr(s, 121) * fallbackNormal.length)];
        const slotIdx = s.applicants.findIndex(id => !isDebutToday(id) && id !== 'ghost_404');
        s.applicants[slotIdx >= 0 ? slotIdx : 0] = chosen;
      }
    }
    const w = (s.day - 1) / 7;
    if (effArc && Number.isInteger(w) && effArc.weeks[w] && !s.endless) s.news.push(effArc.weeks[w].title.th);
    if (s.cut) s.news.push(uFill(UL?.cut?.[s.cut.kind]?.morning || 'ยังโดนตัดอยู่ จ่ายค้าง ฿{cost} กับค่าต่อ ฿{fee} เพื่อต่อกลับ', { cost: s.cut.owed, fee: UT.fee }));
    // ข่าวเช้าน้ำไฟวันที่ 6 ของแต่ละสัปดาห์ (AB-โค้ด)
    if (!s.tutorial && s.day % 7 === 6 && active(s).length) {
      const h = utilHint(s);
      if (h) { s.lastUtilHint = h; s.news.push('ข่าวเช้าน้ำไฟ: ' + h.text); }
    }
    s.graduation = null;
    if (!s.tutorial) { seasonTick(s); rollOutage(s); rollGraduation(s); }
  }
  // V1.3 ฤดูกาล: เริ่มวันที่ 15 แล้วทุก 10 วัน อยู่ 5 วัน สุ่มฤดูแรกแล้วเรียงต่อกันไป ครบ 4 ฤดูก่อนซ้ำ (ไม่เลื่อนลำดับสุ่มเดิม)
  function seasonTick(s) {
    if (s.season) {
      if (--s.season.daysLeft <= 0) { s.news.push('หมดช่วง' + SEASONS[s.season.id].name + 'แล้ว ' + (l13(L13.seasonNews?.[s.season.id]?.end) || 'บรรยากาศหอกลับสู่ปกติ')); s.season = null; }
      return;
    }
    if (s.day >= LP.seasonStartDay && (s.day - LP.seasonStartDay) % LP.seasonIntervalDays === 0) {
      const ids = Object.keys(SEASONS), last = ids.indexOf(s.lastSeasonId), id = ids[last < 0 ? Math.floor(hr(s, 131) * ids.length) : (last + 1) % ids.length];
      s.season = { id, daysLeft: LP.seasonDurationDays }; s.lastSeasonId = id;
      s.news.push('เข้าสู่' + SEASONS[id].name + ': ' + SEASONS[id].fx); const sl = l13(L13.seasonNews?.[id]?.start); if (sl) s.news.push(sl);
    }
  }
  // V1.3 ของส่วนกลางพัง: เฉพาะของที่มีอยู่ ซ่อมด่วนได้ ไม่ซ่อมภายใน 2 วันโดนผลเสีย
  function outagePool(s) {
    const out = ['cctv_hallway', 'guard_booth', 'coin_washer', 'parcel_booth'].filter(id => has(s, id)).map(id => ({ id }));
    for (const r of s.rooms) if (isOpen(s, r.id) && r.upgrades.some(u => DEF_UP.includes(u))) out.push({ id: 'room_defense', room: r.id });
    return out;
  }
  function setDefOff(s) { for (const r of s.rooms || []) { if (s.outage?.id === 'room_defense' && s.outage.room === r.id) r.defOff = true; else delete r.defOff; } }
  function rollOutage(s) {
    if (s.outage || s.day < LP.outageMinDay || s.day - (s.lastOutageDay || 0) < LP.outageCooldownDays || hr(s, 137) >= LP.outageChance) return;
    const pool = outagePool(s); if (!pool.length) return;
    const o = pool[Math.floor(hr(s, 139) * pool.length)], d = OUTAGES[o.id];
    s.outage = { id: o.id, room: o.room || null, cost: d.cost, daysLeft: LP.outageDurationDays }; setDefOff(s);
    s.news.push('ของพัง: ' + outageName(s) + ' (' + d.fx + ')'); const ol = l13(L13.outageNews?.[OUT_KEY[o.id]], { room: o.room || '' }); if (ol) s.news.push(ol);
  }
  const outageName = s => s.outage && OUTAGES[s.outage.id] ? OUTAGES[s.outage.id].name.replace('{room}', s.outage.room || '') : '';
  function repairOutage(s) {
    if (!s.outage || (s.phase !== 'morning' && s.phase !== 'evening')) return no('ไม่มีของพัง');
    if (s.cash < s.outage.cost) return no('เงินไม่พอ ขาดอีก ฿' + (s.outage.cost - s.cash).toLocaleString('en-US'));
    const cost = s.outage.cost; s.cash -= cost; s.outage = null; s.lastOutageDay = s.day; setDefOff(s);
    return ok({ cost, line: l13(L13.outageNews?.repaired) || 'ซ่อมเรียบร้อย กลับมาใช้งานปกติแล้ว' });
  }
  function outageNight(s) {
    if (!s.outage || --s.outage.daysLeft > 0) return;
    const o = s.outage, p = OUTAGES[o.id]?.pen || {};
    if (p.heat) s.heat = clamp(s.heat + p.heat);
    if (p.peace) s.peace = clamp(s.peace + p.peace);
    if (p.moodAll) for (const id of resIds(s)) info(s, id).mood = clamp(info(s, id).mood + p.moodAll);
    if (p.adjacentMood && room(s, o.room)) for (const n of near(s, room(s, o.room))) for (const id of occ(n)) info(s, id).mood = clamp(info(s, id).mood + p.adjacentMood);
    s.news.push('ไม่ได้ซ่อม' + outageName(s) + ' ทันเวลา โดนผลเสียแล้ว' + (L13.outageNews?.expired ? ' · ' + l13(L13.outageNews.expired) : ''));
    s.outage = null; s.lastOutageDay = s.day; setDefOff(s);
  }
  // V1.3 ย้ายออกแบบจบดี: ลูกบ้านอยู่นานหรือจบเรื่องส่วนตัวแล้วมาขอลา
  function rollGraduation(s) {
    if (s.day - (s.lastGraduationDay || 0) < LP.graduationCooldownDays) return;
    const pool = resIds(s).filter(id => {
      if (id === 'ghost_404' || !roomOf(s, id)) return false;
      const a = s.arcs?.[id], eps = ARC[id]?.length || 0;
      if (a && a.ep > 0 && a.ep < eps) return false; // ยังอยู่กลางเรื่องส่วนตัว
      const arcDone = !!eps && !!a && a.ep >= eps && s.day - (a.at || 0) >= LP.graduationPostArcDays;
      return (s.tenantDays?.[id] || 0) >= LP.graduationMinDays || arcDone;
    });
    if (!pool.length || hr(s, 149) >= LP.graduationChance) return;
    const id = pool[Math.floor(hr(s, 151) * pool.length)];
    s.graduation = { id, room: roomOf(s, id).id }; s.lastGraduationDay = s.day;
  }
  // bless = อวยพรปล่อยย้ายออก / ไม่ bless = ลดค่าเช่าพิเศษให้อยู่ต่อ (-฿500) ไม่ตอบแล้วเข้าค่ำ = อยู่ต่อเฉยๆ
  function graduate(s, bless) {
    const g = s.graduation; if (!g || s.phase !== 'morning' || !roomOf(s, g.id)) return no('ไม่มีลูกบ้านมาบอกลา');
    if (bless) {
      s.cash += 1000; s.peace = clamp(s.peace + 4);
      for (const id of resIds(s)) if (id !== g.id) info(s, id).mood = clamp(info(s, id).mood + 3);
      leave(s, g.id, 'graduate'); (s.leaseCooldown ||= {})[g.id] = s.day + LP.graduationApplicantCooldownDays; delete s.tenantDays?.[g.id];
    } else {
      if (s.cash < 500) return no('เงินไม่พอ');
      s.cash -= 500; info(s, g.id).mood = clamp(info(s, g.id).mood + 8); (s.tenantDays ||= {})[g.id] = 7;
    }
    s.lastGraduationDay = s.day; s.graduation = null; return ok({ bless, id: g.id, line: l13(bless ? L13.graduation?.farewellResult : L13.graduation?.stayResult, { name: T[g.id].name }) });
  }
  // แรงที่ส่งจากห้อง -> เพื่อนบ้าน
  function waves(s) {
    const out = [], nb = neighborsOf(s);
    for (const r of active(s)) for (const by of occ(r)) for (const e of T[by].emits) for (const dir of e.dirs) {
      const to = room(s, nb[r.id]?.[dir]); if (!to || !isOpen(s, to.id)) continue;
      const level = e.level * (e.type === 'safety' ? 1 : block(r, e.type) * block(to, e.type));
      if (level !== 0 && (level > 0 || e.type === 'safety')) out.push({ from: r.id, to: to.id, dir, enters: OPP[dir], type: e.type, level, by });
    }
    return out;
  }
  // tid = คนในห้องที่รับ (ไม่ใส่ = ห้องคู่ใช้ความไวสูงสุดของสองคน)
  function received(s, roomId, tid) {
    const r = { noise: 0, smell: 0, weird: 0, safety: 0 }, sens = tid ? T[tid]?.sens ?? {} : sensOf(occ(room(s, roomId)));
    for (const w of waves(s)) if (w.to === roomId) r[w.type] += w.type === 'safety' ? w.level : w.level * (sens[w.type] ?? 1);
    return r;
  }
  // คอมโบผังห้อง: above / adjacent / upgrade (ติดห้องที่มีของชิ้นนี้) / group (ติดลูกบ้านกลุ่มนี้)
  function comboPairs(s) {
    const nb = neighborsOf(s);
    return adjacency.combos.filter(c => {
      const a = roomOf(s, c.a); if (!a) return false;
      if (c.relation === 'upgrade') return near(s, a).some(r => r.upgrades.includes(c.b));
      if (c.relation === 'group') return near(s, a).some(r => occ(r).some(id => T[id]?.group === c.b));
      const b = roomOf(s, c.b); if (!b) return false;
      const n = nb[a.id] || {};
      return c.relation === 'above' ? n.down === b.id : Object.values(n).includes(b.id);
    });
  }
  function ask(s, id, q) {
    const p = info(s, id);
    if (s.phase !== 'morning' || !s.applicants.includes(id) || !T[id].qa[q]) return no('ถามตอนนี้ไม่ได้');
    if (asksFor(s, id) < 1) return no('วันนี้ถามครบแล้ว'); if (p.asked.includes(q)) return no('ถามไปแล้ว');
    p.asked.push(q); (s.askUsed ||= {})[id] = (s.askUsed[id] || 0) + 1; return ok();
  }
  // โควตาคำถามรวมทั้งวัน (ทีมเจ้าของเลือกกลับไปแบบเดิม) id เก็บไว้ให้ที่เรียกเดิมใช้ได้
  function asksFor(s, id) { return Math.max(0, s.asksLeft - Object.values(s.askUsed || {}).reduce((a, b) => a + b, 0));
  }
  function accept(s, id, roomId) {
    const r = room(s, roomId);
    if (s.phase !== 'morning' || !s.applicants.includes(id)) return no('รับคนนี้ตอนนี้ไม่ได้');
    if (!r || !isOpen(s, roomId)) return no('ห้องนี้ยังไม่ได้สร้าง');
    if (r.tenantId || r.broken) return no('ห้องไม่ว่าง');
    if (id === 'ghost_404' && roomId !== '404') return no('น้องลดาอยู่ได้แค่ห้อง 404');
    if (roomId === '404' && id !== 'ghost_404') return no('ห้อง 404 มีเจ้าของอาถรรพ์อยู่แล้ว');
    const warning = poorRoomWarning(s, id, r);
    r.tenantId = id; delete r.left; const p = info(s, id); p.joined = s.day; p.mood = B.startMood; p.poorDays = 0;
    s.applicants = s.applicants.filter(x => x !== id); say(s, id, 'ย้ายเข้าห้อง ' + roomId + ' แล้ว ฝากตัวด้วย');
    if (warning) {
      const warnLine = uFill(uPick(s, chat.poorRoom?.acceptWarning, 131) || 'ห้อง {room} นี่สภาพดูจนไปหน่อยนะ รีบหาเฟอร์นิเจอร์มาแต่งเพิ่มด้วยล่ะ!', { room: roomId });
      say(s, id, warnLine);
    }
    if (id === 'aj_kong' && has(s, 'oracle_stall_upgrade')) queue(s, 'chat_27_oracle_vs_ajkong_chat');
    return ok(warning ? { warning } : undefined);
  }
  const queue = (s, id) => { if (S[id] && !s.seen.includes(id) && !s.queue.includes(id)) s.queue.push(id); };
  function buy(s, roomId, uid) {
    const u = U[uid];
    if (s.phase !== 'morning' && s.phase !== 'evening') return no('ซื้อตอนนี้ไม่ได้');
    if (u && u.cat !== 'room') return buyB(s, uid);
    const r = room(s, roomId);
    if (!r || !u || !isOpen(s, roomId) || r.upgrades.includes(uid) || u.requires && !r.upgrades.includes(u.requires)) return no('ซื้อชิ้นนี้ไม่ได้');
    if (s.cash < u.cost) return no('เงินไม่พอ');
    const prevGrade = roomGrade(r);
    s.cash -= u.cost; r.upgrades.push(uid);
    const newGrade = roomGrade(r);
    for (const oid of occ(r)) if (newGrade > prevGrade && (T[oid]?.roomPrefs?.minRoomGrade || 0) > 0 && newGrade >= T[oid].roomPrefs.minRoomGrade) {
      const p = info(s, oid); p.mood = clamp(p.mood + 6); p.poorDays = 0;
      say(s, oid, uFill(uPick(s, chat.poorRoom?.upgradeHappy, 133) || 'ห้อง {room} ค่อยสมฐานะหน่อย แบบนี้สิค่อยน่าอยู่!', { room: roomId }));
    }
    return ok({ quip: u.quip, grade: newGrade, gradeUp: newGrade > prevGrade });
  }
  // ซื้อ/เปลี่ยนเฟอร์นิเจอร์รายห้อง (4 ช่อง bed/ac/desk/decor, ซื้อทับขายชิ้นเก่าคืนเงิน 50% ไม่มีคลัง)
  function buyFurn(s, roomId, furnId) {
    if (s.phase !== 'morning' && s.phase !== 'evening') return no('ซื้อตอนนี้ไม่ได้');
    const r = room(s, roomId), f = F[furnId];
    if (!r || !f || !isOpen(s, roomId)) return no('ติดตั้งเฟอร์นิเจอร์ชิ้นนี้ไม่ได้');
    if (roomId === '404' && !f.allowIn404) return no('ห้อง 404 คงธีมอาถรรพ์ เปลี่ยนผนังสีสดไม่ได้');
    if (f.bigOnly && !r.big) return no('ชิ้นนี้ต้องใช้ห้องใหญ่ (ทุบผนังรวม 2 ห้องก่อน)');
    r.furn ||= emptyFurn();
    const oldId = r.furn[f.slot];
    if (oldId === furnId) return no('ติดตั้งชิ้นนี้อยู่แล้ว');
    const rate = FURN_META.tradeInRate ?? 0.5;
    const refund = oldId && F[oldId] ? Math.round(F[oldId].cost * rate) : 0;
    const netCost = Math.max(0, f.cost - refund);
    if (s.cash < netCost) return no('เงินไม่พอ');
    const prevGrade = roomGrade(r);
    s.cash -= netCost;
    r.furn[f.slot] = furnId;
    const newGrade = roomGrade(r);
    for (const oid of occ(r)) if (newGrade > prevGrade && (T[oid]?.roomPrefs?.minRoomGrade || 0) > 0 && newGrade >= T[oid].roomPrefs.minRoomGrade) {
      const p = info(s, oid); p.mood = clamp(p.mood + 6); p.poorDays = 0;
      say(s, oid, uFill(uPick(s, chat.poorRoom?.upgradeHappy, 137) || 'ห้อง {room} ค่อยสมฐานะหน่อย แบบนี้สิค่อยน่าอยู่!', { room: roomId }));
    }
    return ok({ slot: f.slot, replaced: oldId || null, refund, netCost, grade: newGrade, prevGrade, gradeUp: newGrade > prevGrade, quip: f.quip });
  }
  // ทุบรวมห้องว่างติดกันซ้าย-ขวาในชั้นเดียว ห้องซ้ายเป็นห้องหลัก
  function mergeTargets(s, roomId) {
    const r = room(s, roomId), nb = GRIDS[posOf(s)].neighbors[roomId] || {};
    if (!r || roomId === '404' || !isOpen(s, roomId) || r.tenantId || r.big || r.broken) return [];
    return [nb.left, nb.right].filter(id => { const o = room(s, id); return o && id !== '404' && isOpen(s, id) && !o.tenantId && !o.big && !o.broken; });
  }
  // ของในห้องขวาที่ถูกทุบ ขายคืน 50% (อัตราเดียวกับซื้อทับ)
  function mergeRefund(s, aId, bId) {
    const L = layoutOf(s); if (!L[aId] || !L[bId]) return 0;
    const pr = room(s, L[aId].col < L[bId].col ? bId : aId), rate = FURN_META.tradeInRate ?? 0.5;
    if (!pr) return 0;
    const v = FURN_SLOTS.reduce((t, k) => t + (F[pr.furn?.[k]]?.cost || 0), 0) + (pr.upgrades || []).reduce((t, u) => t + (U[u]?.cost || 0), 0);
    return Math.round(v * rate);
  }
  function mergeRooms(s, aId, bId) {
    if (s.phase !== 'morning' && s.phase !== 'evening') return no('ทุบผนังตอนนี้ไม่ได้');
    if (!mergeTargets(s, aId).includes(bId)) return no('ต้องเป็นห้องว่างติดกันในชั้นเดียว (ยกเว้น 404)');
    if (s.cash < MERGE_COST) return no('เงินไม่พอ');
    const L = layoutOf(s), [h, p] = L[aId].col < L[bId].col ? [aId, bId] : [bId, aId];
    const refund = mergeRefund(s, aId, bId), pr = room(s, p);
    s.cash += refund - MERGE_COST; room(s, h).big = p; pr.part = h; pr.upgrades = []; pr.furn = emptyFurn();
    return ok({ host: h, part: p, cost: MERGE_COST, refund });
  }
  // วิศวกรโบ๊ทอยู่ในหอ: ต่อชั้น/ต่อปีก/ต่อดาดฟ้าลด 20% (ปัดหลักร้อย)
  const ENG_OFF = B.engineerDiscount ?? 0.2;
  const engDiscount = (s, uid) => /^(floor_|wing_|rooftop$)/.test(uid) && resIds(s).includes('engineer');
  const buildCost = (s, uid) => { const u = U[uid]; if (!u) return 0; return engDiscount(s, uid) ? Math.round(u.cost * (1 - ENG_OFF) / 100) * 100 : u.cost; };
  // ของส่วนกลาง ขยายตึก และสกิลเจ้าของหอ
  function buyB(s, uid) {
    const u = U[uid];
    if (s.phase !== 'morning' && s.phase !== 'evening') return no('ซื้อตอนนี้ไม่ได้');
    if (!u || u.cat === 'room' || has(s, uid) || u.requires && !has(s, u.requires)) return no('ซื้อชิ้นนี้ไม่ได้');
    const cost = buildCost(s, uid);
    if (s.cash < cost) return no('เงินไม่พอ'); s.cash -= cost; s.building.push(uid);
    if (cost < u.cost) say(s, 'engineer', 'ผมคุยร้านวัสดุให้แล้วครับ ประหยัดไป ฿' + (u.cost - cost).toLocaleString());
    if (uid === 'floor_4' && !s.open404) {
      s.unlock404Day = s.day + (hr(s, 104) < 0.5 ? 1 : 2);
    }
    if (uid === 'attic_404') { s.open404 = true; s.unlock404Day = null; }
    if (uid === 'guard_booth') {
      const gl = uPick(s, chat.guardBooth?.installed, 109);
      if (gl) s.news.push(gl);
    }
    if (uid === 'oracle_stall_upgrade') s.news = s.news.filter(n => !n.startsWith('อาจารย์หมอดูเก็บโต๊ะ'));
    if (ON_BUY[uid]) queue(s, ON_BUY[uid]);
    if (uid === 'oracle_stall_upgrade' && roomOf(s, 'aj_kong')) queue(s, 'chat_27_oracle_vs_ajkong_chat');
    return ok({ quip: u.quip, ...(uid === 'floor_4' ? { unlock404Day: s.unlock404Day } : {}) });
  }
  function stopOvercharge(s) {
    if (s.phase !== 'morning' && s.phase !== 'evening') return no('ปรับตอนนี้ไม่ได้');
    if (!has(s, 'overcharge_utilities')) return no('ไม่ได้เปิดขูดค่าน้ำไฟอยู่');
    s.building = s.building.filter(id => id !== 'overcharge_utilities');
    s.news.push('เลิกขูดค่าน้ำค่าไฟแล้ว คืนนี้ไม่โดนเพ่งเล็ง +3 แล้ว');
    return ok();
  }
  // ระบบย้าย/สลับห้อง (AS): ย้ายไปห้องว่างเสียเงินปกติ / สลับ 2 คนเสียแพงกว่า+บ่น/ขู่/บางตัวไม่ยอมย้าย
  const MV = { emptyCost: 400, swapCost: 900, grumbleMood: -6, warnMood: -10, ...B.move };
  function moveCost(s, fromId, toId) {
    const rA = room(s, fromId), rB = room(s, toId);
    if (!rA || !rB || !rA.tenantId || fromId === toId || !isOpen(s, fromId) || !isOpen(s, toId) || rA.broken || rB.broken) return null;
    const swap = !!rB.tenantId;
    const ids = swap ? [...occ(rA), ...occ(rB)] : occ(rA);
    const refusedBy = ids.filter(id => T[id]?.roomPrefs?.moveStubborn === 'refuse' || T[id]?.roomPrefs?.onlyRoom);
    const warnings = [];
    if (poorRoomWarning(s, rA.tenantId, rB)) warnings.push(poorRoomWarning(s, rA.tenantId, rB));
    if (rA.partnerId && poorRoomWarning(s, rA.partnerId, rB)) warnings.push(poorRoomWarning(s, rA.partnerId, rB));
    if (swap && poorRoomWarning(s, rB.tenantId, rA)) warnings.push(poorRoomWarning(s, rB.tenantId, rA));
    if (swap && rB.partnerId && poorRoomWarning(s, rB.partnerId, rA)) warnings.push(poorRoomWarning(s, rB.partnerId, rA));
    return { mode: swap ? 'swap' : 'empty', cost: swap ? MV.swapCost : MV.emptyCost, refusedBy, warnings };
  }
  function moveTenant(s, fromId, toId) {
    if (s.phase !== 'morning') return no('ย้ายห้องได้เฉพาะตอนเช้า');
    if (s.tutorial) return no('ช่วงสอนยังย้ายห้องไม่ได้');
    if (s.incidents.some(x => !x.done)) return no('ยังมีเรื่องค้างในกลุ่ม ย้ายห้องไม่ได้');
    if (fromId === toId) return no('เลือกห้องปลายทางห้องอื่น');
    const rA = room(s, fromId), rB = room(s, toId);
    if (!rA || !rB || !isOpen(s, fromId) || !isOpen(s, toId)) return no('ห้องนี้ยังไม่ได้สร้าง');
    if (rA.broken || rB.broken) return no('ห้องกำลังซ่อมอยู่ ย้ายไม่ได้');
    const tA = rA.tenantId, tB = rB.tenantId;
    if (!tA) return no('ห้องต้นทางไม่มีลูกบ้านอยู่');
    if (fromId === '404' || toId === '404') return no('ห้อง 404 มีอาถรรพ์ประจำห้อง ย้ายหรือสลับไม่ได้');
    const swap = !!tB;
    const checkRefuse = id => T[id]?.roomPrefs?.moveStubborn === 'refuse' || !!T[id]?.roomPrefs?.onlyRoom;
    const pA = rA.partnerId || null, pB = rB.partnerId || null;
    if (pA && checkRefuse(pA)) {
      say(s, pA, uFill(uPick(s, chat.roomMove?.refuseMove, 145) || 'ไม่ย้ายเด็ดขาด! ของในห้อง {room} จัดไว้ลงตัวหมดแล้ว', { room: fromId }));
      return no(T[pA].name + ' ไม่ยอมย้ายห้องเด็ดขาด');
    }
    if (swap && pB && checkRefuse(pB)) {
      say(s, pB, uFill(uPick(s, chat.roomMove?.refuseMove, 147) || 'ไม่สลับห้องเด็ดขาด! มุมห้อง {room} จัดไว้ลงตัวหมดแล้ว', { room: toId }));
      return no(T[pB].name + ' ไม่ยอมสลับห้องเด็ดขาด');
    }
    if (checkRefuse(tA)) {
      say(s, tA, uFill(uPick(s, chat.roomMove?.refuseMove, 141) || 'ไม่ย้ายเด็ดขาด! ของในห้อง {room} จัดไว้ลงตัวหมดแล้ว', { room: fromId }));
      return no(T[tA].name + ' ไม่ยอมย้ายห้องเด็ดขาด');
    }
    if (swap && checkRefuse(tB)) {
      say(s, tB, uFill(uPick(s, chat.roomMove?.refuseMove, 143) || 'ไม่สลับห้องเด็ดขาด! มุมห้อง {room} จัดไว้ลงตัวหมดแล้ว', { room: toId }));
      return no(T[tB].name + ' ไม่ยอมสลับห้องเด็ดขาด');
    }
    const cost = swap ? MV.swapCost : MV.emptyCost;
    if (s.cash < cost) return no('เงินไม่พอค่าย้ายห้อง');
    s.cash -= cost;
    s.stats.moves = (s.stats.moves || 0) + 1;
    rA.tenantId = tB || null; rB.tenantId = tA;
    if (pB) rA.partnerId = pB; else delete rA.partnerId;
    if (pA) rB.partnerId = pA; else delete rB.partnerId;
    delete rB.left;
    const complaints = [];
    const applyAfterMove = (id, dest, prev, salt) => {
      const p = info(s, id), stub = T[id]?.roomPrefs?.moveStubborn || 'normal';
      const poor = poorRoomWarning(s, id, dest);
      if (poor) {
        p.mood = clamp(p.mood + MV.warnMood);
        const line = T[id].name + ' บ่นยับหลังย้ายเข้าห้อง ' + dest.id + ' (ห้องดูจนเกินไป!)';
        complaints.push(line);
        say(s, id, uFill(uPick(s, chat.roomMove?.swapWarn, salt) || 'ย้ายมาห้อง {room} อะไรกันเนี่ย ห้องดูจนกว่าเดิมอีก!', { room: dest.id }));
      } else if (swap) {
        const pen = stub === 'warn' ? MV.warnMood : MV.grumbleMood;
        p.mood = clamp(p.mood + pen);
        const line = T[id].name + ' บ่นเหนื่อยขนของตอนสลับมาห้อง ' + dest.id;
        complaints.push(line);
        say(s, id, uFill(uPick(s, stub === 'warn' ? chat.roomMove?.swapWarn : chat.roomMove?.swapGrumble, salt) || 'อยู่ดีๆ ให้ขนของสลับห้อง {room} เหนื่อยนะเจ้าของหอ!', { room: dest.id }));
      } else if (roomGrade(dest) > roomGrade(prev) && (T[id]?.roomPrefs?.minRoomGrade || 0) > 0) {
        p.mood = clamp(p.mood + 6); p.poorDays = 0;
        say(s, id, uFill(uPick(s, chat.poorRoom?.upgradeHappy, salt) || 'ห้อง {room} ค่อยสมฐานะหน่อย ค่อยน่าอยู่ขึ้นเยอะ!', { room: dest.id }));
      } else {
        say(s, id, uFill(uPick(s, chat.roomMove?.emptyMove, salt) || 'ย้ายเข้าห้อง {room} เรียบร้อย กำลังจัดของเข้ามุม', { room: dest.id }));
      }
    };
    applyAfterMove(tA, rB, rA, 149);
    if (pA) applyAfterMove(pA, rB, rA, 153);
    if (swap) {
      applyAfterMove(tB, rA, rB, 151);
      if (pB) applyAfterMove(pB, rA, rB, 155);
      queue(s, 'chat_31_room_swap_drama');
    }
    s.news.push(swap ? `สลับห้อง ${T[tA].name} (${fromId}↔${toId}) กับ ${T[tB].name} (-฿${cost})` : `ย้าย ${T[tA].name} จากห้อง ${fromId} ไปห้อง ${toId} (-฿${cost})`);
    return ok({ mode: swap ? 'swap' : 'empty', cost, from: fromId, to: toId, moved: swap ? [tA, ...(pA ? [pA] : []), tB, ...(pB ? [pB] : [])] : [tA, ...(pA ? [pA] : [])], complaints });
  }
  function oraclePeek(s, id) {
    if (!oracleOpen(s)) return no('หมอดูย้ายไปแล้ว ต้องสร้างโต๊ะประจำก่อน');
    if (s.phase !== 'morning' || !s.applicants.includes(id) || s.oracleUsed) return no('วันนี้ดูไม่ได้แล้ว');
    if (s.cash < B.oracle.peek) return no('เงินไม่พอ');
    s.cash -= B.oracle.peek; s.oracleUsed = true;
    const wrong = rand(s) < B.oracle.wrongChance, text = M[id].oracleHint[wrong ? 'bluff' : 'accurate'].th;
    info(s, id).reading = text;
    if (wrong) { const r = resIds(s); if (r.length) say(s, pick(s, r), chat.oracleWrong.replace('{t}', T[id].name).replace('{x}', 'จะ' + pick(s, all.filter(t => t.id !== id)).secret)); }
    return ok({ text });
  }
  function oracleCharm(s, id) {
    if (!oracleOpen(s)) return no('หมอดูย้ายไปแล้ว ต้องสร้างโต๊ะประจำก่อน');
    if (s.phase !== 'morning' || s.oracleUsed || !B.charms[id]) return no('วันนี้เช่าไม่ได้แล้ว');
    if (s.cash < B.oracle.charm) return no('เงินไม่พอ');
    s.cash -= B.oracle.charm; s.oracleUsed = true; s.charm = id; if (id === 'toy') s.peace = clamp(s.peace + 8); return ok();
  }
  // กระจกส่องห้อง: เฉลยนิสัยลับวันละห้อง แลกความเพ่งเล็ง
  function peep(s, id) {
    if (!has(s, 'peephole_glass') || s.peeped || !roomOf(s, id) || s.phase === 'over') return no('ส่องตอนนี้ไม่ได้');
    s.peeped = true; info(s, id).known = true; s.heat = clamp(s.heat + 4); return ok({ text: T[id].secret });
  }
  // โยนความผิดให้ห้องข้างๆ วันละครั้ง
  const blameWait = s => Math.max(0, (s.lastBlameShiftDay ?? -99) + LP.blameShiftCooldownDays - s.day);
  function blame(s) {
    if (!has(s, 'blame_shift_skill') || blameWait(s) > 0 || s.phase !== 'evening' || !active(s).length) return no(blameWait(s) > 0 ? 'รออีก ' + blameWait(s) + ' วัน' : 'ใช้ตอนนี้ไม่ได้');
    s.blamed = true; s.lastBlameShiftDay = s.day; const id = pick(s, resIds(s)); s.heat = clamp(s.heat - 10); s.peace = clamp(s.peace + LP.blameShiftPeaceCost);
    say(s, 'me', 'เรื่องนี้ห้อง ' + roomOf(s, id).id + ' เป็นคนเริ่มนะ ไม่ใช่หอ'); return ok({ who: id });
  }
  // บทเต็มที่เคยเห็นแล้วจะกลับมาได้อีกเมื่อห่างอย่างน้อย STORY_GAP วัน บทสั้นไม่ซ้ำกับครั้งก่อนของช่องเดียวกัน
  const STORY_GAP = 7;
  function shortPick(s, ch) {
    const list = chat.incidents[ch] || chat.incidents.weird, key = chat.incidents[ch] ? ch : 'weird', last = (s.lastShort ||= {})[key];
    const idx = list.map((_, i) => i).filter(i => list.length < 2 || i !== last), i = pick(s, idx);
    s.lastShort[key] = i; return list[i];
  }
  function incident(s, x, sid) {
    const tpl = S[sid]; tagK = s.incidents.length; s.incidents.push({ ...x, tpl: sid, done: null }); if (!s.seen.includes(sid)) s.seen.push(sid); (s.storyDay ||= {})[sid] = s.day;
    for (const m of tpl.messages) {
      let from = m.sender === 'neighbor' ? x.victim : m.sender === 'paper_oracle_master' ? 'oracle' : T[m.sender] && roomOf(s, m.sender) ? m.sender : x.source;
      // คนในบทไม่อยู่หอ: ให้คนเพศเดียวกันพูดแทน (บทผู้ชายไม่ไปออกปากลูกบ้านหญิง) ไม่มีใครเพศเดียวกันอยู่เลยก็ข้ามบรรทัดนั้น
      if (T[m.sender] && from !== m.sender) { const g = male(m.sender), ok = id => id && male(id) === g; from = ok(x.source) ? x.source : ok(x.victim) ? x.victim : resIds(s).find(ok); if (!from) continue; }
      say(s, from, m.th);
    }
    tagK = null;
  }
  function toEvening(s) {
    if (s.phase !== 'morning') return no('ยังไม่ถึงเวลา');
    s.phase = 'evening'; let c = [];
    for (const w of waves(s)) {
      if (w.type === 'safety') continue;
      const src = w.by ?? room(s, w.from).tenantId, tov = occ(room(s, w.to)), vic = tov.length > 1 ? tov.reduce((b, id) => (T[id].sens[w.type] ?? 1) > (T[b].sens[w.type] ?? 1) ? id : b) : tov[0]; if (!vic) continue;
      c.push({ source: src, victim: vic, channel: w.type, severity: Math.min(3, Math.ceil(w.level * (T[vic].sens[w.type] ?? 1) / 2)), combo: null });
    }
    for (const k of comboPairs(s)) {
      if (k.effect.bonus && found(s, k.id)) { const b = k.effect.bonus; s.cash += b.cash || 0; s.peace = clamp(s.peace + (b.peace || 0)); s.heat = clamp(s.heat + (b.heat || 0)); s.news.push('คอมโบลับ: ' + k.name); }
      if (k.effect.story) { if (found(s, k.id)) s.news.push('คอมโบลับ: ' + k.name); queue(s, k.effect.story); }
      if (!k.effect.channel) continue;
      // ผนังกันเสียงเต็มต้องปิดสงครามเสียงได้จริง
      if (k.effect.channel !== 'fish' && !c.some(x => x.source === k.a && x.victim === k.b)) continue;
      c = c.filter(x => !(x.source === k.a && x.victim === k.b || x.source === k.b && x.victim === k.a));
      c.push({ source: k.effect.channel === 'fish' ? k.b : k.a, victim: k.effect.channel === 'fish' ? k.a : k.b, channel: k.effect.channel, severity: k.effect.severity, combo: k.id });
      found(s, k.id);
    }
    c = c.map(x => [x, !!x.combo, x.severity + rand(s)]).sort((a, b) => b[1] - a[1] || b[2] - a[2]).map(x => x[0]);
    const limit = s.peace >= 90 ? 1 : 2;
    if (!s.tutorial && s.day > 3) commonArea(s, c, limit);
    const sc = s.season && L13.seasonChat?.[s.season.id], sp = resIds(s).filter(id => id !== 'ghost_404');
    if (sc?.length && sp.length && !s.tutorial) { const ln = sc[(LP.seasonDurationDays - s.season.daysLeft) % sc.length]?.th; if (ln) say(s, sp[Math.floor(hr(s, 191) * sp.length)], ln); }
    for (const x of c) if (s.incidents.length < limit && !s.incidents.some(i => i.source === x.source)) {
      // บทเต็มของทีมเนื้อเรื่องก่อน ถ้าเคยเห็นแล้วสลับกับบทสั้น
      // บทของลูกบ้านต้นเรื่องใช้ได้เฉพาะช่องที่บทเล่าถึง (กลิ่นจากห้องดีเจไม่ใช่ปาร์ตี้เสียงดัง) ไม่ตรงก็ใช้บทสั้นตามช่อง
      const own = !x.combo && !(x.victim === 'ek' && T[x.source].group === 'C');
      const sid = own && STORY_CH[x.source] && !STORY_CH[x.source].includes(x.channel) ? null : x.combo ? STORY[x.combo] : own ? STORY[x.source] : STORY.ek;
      if (sid && S[sid] && !(sid === STORY.mind && has(s, 'parcel_booth')) && (!s.seen.includes(sid) || s.day - (s.storyDay?.[sid] ?? -99) >= STORY_GAP && rand(s) < .5)) incident(s, x, sid);
      else { tagK = s.incidents.length; s.incidents.push({ ...x, tpl: null, done: null }); const [a, b] = shortPick(s, x.channel); say(s, x.victim, fill(a, x.source, x.victim, s)); say(s, x.source, fill(b, x.source, x.victim, s)); tagK = null; }
    }
    if (s.day === B.days && !s.endless) queue(s, 'chat_28_debt_free_party');
    // เรื่องจากของที่ซื้อหรือวันสำคัญ คืนละเรื่อง
    const ids = resIds(s), q = s.queue.findIndex(id => !S[id].trigger.tenant || ids.includes(S[id].trigger.tenant));
    if (ids.length && q >= 0) {
      const sid = s.queue.splice(q, 1)[0], who = S[sid].messages.map(m => m.sender).filter(id => ids.includes(id));
      const src = who[0] || pick(s, ids), others = ids.filter(id => id !== src), vic = who.find(id => id !== src) || (others.length ? pick(s, others) : src);
      incident(s, { source: src, victim: vic, channel: 'event', severity: 1, combo: null }, sid);
    }
    // ช่วงสอนวันแรก: รับประกันว่ามีเรื่องให้ตัดสินหนึ่งเรื่อง ไม่ใช้ rand() เกมจริงและซิมไม่โดน
    if (s.tutorial && s.day === 1 && !s.incidents.length && active(s).length) {
      const all = active(s).map(r => r.tenantId), ids = all.some(id => !TUT_SKIP.includes(id)) ? all.filter(id => !TUT_SKIP.includes(id)) : all, src = ids[0], vic = all.find(id => id !== src) || src;
      tagK = s.incidents.length; s.incidents.push({ source: src, victim: vic, channel: 'event', severity: 1, combo: null, tpl: null, done: null });
      const fallback = ['ห้องข้างๆ ว่างอยู่แท้ๆ ทำไมได้ยินเสียงเคาะผนังทั้งคืนเลย', 'เจ้าของหอช่วยดูหน่อยได้ไหม นอนไม่หลับแล้วเนี่ย'];
      const pairs = vic === src
        ? (tutorialLines?.day1?.any || []).filter(pair => Array.isArray(pair) && pair.length >= 2 && pair.every(line => typeof line === 'string' && !/[{](?:v|s)[}]/.test(line)))
        : (tutorialLines?.day1?.byTenant?.[src]?.length ? tutorialLines.day1.byTenant[src] : tutorialLines?.day1?.any);
      const pool = Array.isArray(pairs) ? pairs.filter(pair => Array.isArray(pair) && pair.length >= 2 && pair.every(line => typeof line === 'string')) : [];
      let hash = 2166136261;
      for (const ch of String(s.seed)) hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619);
      const pair = pool.length ? pool[(hash >>> 0) % pool.length] : fallback;
      say(s, src, fill(pair[0], src, vic, s));
      say(s, src, fill(pair[1], src, vic, s)); tagK = null;
    }
    followCases(s);
    if (!s.incidents.length && active(s).length) say(s, pick(s, resIds(s)), pick(s, chat.quiet));
    // เรื่องส่วนตัว/ความสัมพันธ์ ต่อท้ายหลังบรรทัดเงียบ ลำดับ rand() ของเกมเดิมไม่เปลี่ยน
    if (!storyCase(s)) relTalk(s);
    visit(s);
    if (!s.visitor) rollBill(s);
    if (!s.visitor && !s.bill) highPeace(s);
    return ok();
  }
  // V1.3 เรื่องพื้นที่ส่วนกลาง: ไม่สนอุปกรณ์กันป่วน หอสงบมากก็ยังมีเรื่องได้ ใช้ 4 ปุ่มเดิม
  function commonArea(s, c, limit) {
    const list = chat.incidents?.commonArea; if (!Array.isArray(list) || !list.length) return;
    const ppl = resIds(s).filter(id => id !== 'ghost_404'); if (ppl.length < 2) return;
    const used = [];
    for (let slot = 0; slot < limit; slot++) {
      const empty = !c.length && slot === 0;
      if (!empty && !(s.peace >= LP.commonAreaPeaceThreshold && hr(s, 157 + slot) < LP.commonAreaChance)) continue;
      const idx = list.map((_, i) => i).filter(i => !used.includes(i)); if (!idx.length) break;
      const k = idx[Math.floor(hr(s, 163 + slot) * idx.length)], it = list[k]; used.push(k);
      const src = ppl[Math.floor(hr(s, 167 + slot) * ppl.length)], others = ppl.filter(id => id !== src && !s.incidents.some(i => i.source === id)), vic = others[Math.floor(hr(s, 173 + slot) * others.length)];
      if (!vic || s.incidents.some(i => i.source === src)) continue;
      const text = String(it.text).replaceAll('{source}', T[src].name).replaceAll('{victim}', T[vic].name);
      tagK = s.incidents.length; s.incidents.push({ source: src, victim: vic, channel: 'weird', severity: 1, combo: null, tpl: null, done: null, ca: it.id });
      say(s, vic, text); const vl = l13(L13.commonAreaVictimLines?.[it.id]); if (vl) say(s, vic, vl); tagK = null;
    }
  }
  // V1.3 แขกตอนหอสงบมาก: ค่ำที่ไม่มีแขกและไม่มีบิล
  const HPV = Object.fromEntries((events.highPeaceVisitors || []).map(v => [v.id, v]));
  function highPeace(s) {
    if (s.tutorial || !Object.keys(HPV).length || s.day < LP.highPeaceVisitorMinDay || s.peace < LP.highPeaceVisitorPeaceThreshold || s.day - (s.lastHighPeaceVisitorDay ?? -99) < LP.highPeaceVisitorCooldownDays || hr(s, 179) >= LP.highPeaceVisitorChance) return;
    const ids = Object.keys(HPV).filter(id => V[id]), pool = ids.length > 1 ? ids.filter(id => id !== s.lastHighPeaceVisitorId) : ids; if (!pool.length) return;
    const id = pool[Math.floor(hr(s, 181) * pool.length)];
    s.visitor = id; s.stats.visitors++; s.lastHighPeaceVisitorDay = s.day; s.lastHighPeaceVisitorId = id;
  }
  // เรื่องต่อเนื่องคืนละไม่เกินหนึ่งตอน: เลือกตอนที่ค้างนานที่สุด (เสมอกันทอยแฮช) นับวันจากวันเข้าพักหรือวันจบตอนก่อน
  function taleSince(s, ids, st) { return Math.max(st?.at ?? 0, ...ids.map(id => info(s, id).joined || 0)); }
  // V.1.1 เรื่องทะเลาะของคู่: when = { rel: เรื่องต้นทาง, type?, ep?: ต้องจบกี่ตอนแล้ว, cohab?: ต้องอยู่ห้องเดียวกัน } เริ่มนับวันตั้งแต่จบตอนล่าสุดของเรื่องต้นทาง
  function relGate(s, R) {
    const w = R.when; if (!w) return { ok: true, since: 0 };
    const g = relOf(s, w.rel); if (!g || g.ep < (w.ep ?? 1) || (w.type && g.type !== w.type)) return { ok: false };
    if (w.cohab) { const r = roomOf(s, R.a); if (!r || !r.partnerId || !r.tenantId || !occ(r).includes(R.a) || !occ(r).includes(R.b)) return { ok: false }; }
    return { ok: true, since: s.rel?.[w.rel]?.at ?? 0 };
  }
  // ห้องข้างที่ได้ยินเสียงคู่นี้: เลือกห้องที่มีลูกบ้านอยู่ (ไม่ใช่สองคนนี้) ทอยแฮชให้ผลเท่าเดิมทุกครั้ง
  function hearerOf(s, a, b) {
    const r = roomOf(s, a); if (!r) return null;
    const c = near(s, r).map(n => ({ n, id: occ(n).find(x => x !== a && x !== b) })).filter(x => x.id);
    return c.length ? c[Math.floor(hr(s, 97) * c.length)].id : null;
  }
  function storyDue(s) {
    const c = [];
    for (const id of resIds(s)) {
      const eps = ARC[id], ep = s.arcs?.[id]?.ep || 0;
      if (!eps || ep >= eps.length) continue;
      const late = s.day - taleSince(s, [id], s.arcs?.[id]) - (eps[ep].after ?? 2);
      if (late >= 0) c.push({ sid: 'arc:' + id, ep, a: id, b: id, late });
    }
    for (const R of Object.values(REL)) {
      if (!roomOf(s, R.a) || !roomOf(s, R.b)) continue;
      const st = s.rel?.[R.id], ep = st?.ep || 0; if (ep >= R.eps.length) continue;
      const gate = relGate(s, R); if (!gate.ok) continue;
      if (R.eps[ep].need === 'near' && !hearerOf(s, R.a, R.b)) continue;
      const late = s.day - Math.max(taleSince(s, [R.a, R.b], st), gate.since) - (R.eps[ep].after ?? 2);
      if (late >= 0) c.push({ sid: 'rel:' + R.id, ep, a: R.a, b: R.b, late });
    }
    return c;
  }
  function storyCase(s) {
    if (!ST || s.tutorial || s.day < TR.firstDay || s.day - (s.taleDay ?? -99) < TR.gap || s.incidents.length >= TR.busy) return false;
    const c = storyDue(s); if (!c.length) return false;
    const top = Math.max(...c.map(x => x.late)), best = c.filter(x => x.late === top), k = best[Math.floor(hr(s, 71) * best.length)];
    tagK = s.incidents.length;
    const x = { kind: 'story', sid: k.sid, ep: k.ep, source: k.a, victim: k.b, channel: 'story', severity: 0, combo: null, tpl: null, done: null };
    s.incidents.push(x);
    const ep = storyEp(x);
    for (const [who, text] of ep.lines || []) if (roomOf(s, who)) say(s, who, taleFill(s, text, x.source, x.victim));
    if (ep.hear || ep.need === 'near') {
      const h = hearerOf(s, x.source, x.victim), hr_ = h && roomOf(s, h);
      if (h && hr_) {
        x.hear = h; if (ep.hear) say(s, h, ep.hear);
        if (ep.noise) { const d = -Math.round(ep.noise * block(hr_, 'noise')); if (d) info(s, h).mood = clamp(info(s, h).mood + d); }
      }
    }
    tagK = null; s.taleDay = s.day; return true;
  }
  // คืนที่ไม่มีตอนใหม่: คู่ที่รู้จักกันแล้วคุยกันในกลุ่มบ้าง (ไม่มีปุ่ม ไม่มีผล)
  function relTalk(s) {
    if (!ST || s.tutorial || hr(s, 73) >= TR.talkChance) return;
    const on = Object.keys(s.rel || {}).map(rid => relOf(s, rid)).filter(r => r && r.ep > 0 && roomOf(s, r.a) && roomOf(s, r.b) && RT[r.type]?.talk?.length);
    if (!on.length) return;
    const r = on[Math.floor(hr(s, 79) * on.length)], t = RT[r.type].talk, [w, text] = t[Math.floor(hr(s, 83) * t.length)];
    say(s, w === 'b' ? r.b : r.a, taleFill(s, text, r.a, r.b));
  }
  // ผลจริงของตัวเลือก ใช้ทั้งคิดเงินและโชว์บนปุ่ม
  function storyFx(s, x, c) {
    const ch = storyEp(x)?.choices?.[c]; if (!ch) return null;
    const f = ch.fx || {}, d = { cash: f.cash || 0, peace: f.peace || 0, heat: f.heat || 0, mood: f.mood || 0, moodA: f.moodA || 0, moodB: f.moodB || 0, reveal: f.reveal || 0 };
    if (d.peace > 0 && has(s, 'rooftop_stage_lights') && seasonIs(s, 'festival')) d.peace = Math.round(d.peace * 1.5);
    if (d.heat > 0 && s.charm === 'talisman') d.heat = Math.ceil(d.heat / 2);
    if (f.wall) { d.wall = 1; d.cash -= U.sound1?.cost || 2500; }
    return d;
  }
  // ตัวเลือกซื้อผนังกันเสียงโผล่เมื่อมีห้องข้างที่ได้ยินและยังไม่มีผนังกันเสียงเท่านั้น
  function storyAvail(s, x, c) {
    const ch = storyEp(x)?.choices?.[c]; if (!ch) return false;
    if (!ch.fx?.wall) return true;
    const r = x.hear && roomOf(s, x.hear);
    return !!r && !r.upgrades.includes('sound1') && !r.upgrades.includes('sound2');
  }
  function respondStory(s, i, c) {
    const x = s.incidents[i], ch = storyEp(x)?.choices?.[c];
    if (s.phase !== 'evening' || !x || x.done || x.kind !== 'story' || !ch) return no('ตอบเรื่องนี้ไม่ได้');
    if (!storyAvail(s, x, c)) return no('ตัวเลือกนี้ใช้ไม่ได้แล้ว');
    const d = storyFx(s, x, c); if (s.cash + d.cash < 0) return no('เงินไม่พอ');
    const [k, id] = taleKey(x.sid), rel = k === 'rel';
    if (d.wall) { roomOf(s, x.hear).upgrades.push('sound1'); s.stats.walls = (s.stats.walls || 0) + 1; }
    s.cash += d.cash; s.peace = clamp(s.peace + d.peace); s.heat = clamp(s.heat + d.heat);
    const bump = (who, v) => { if (v && roomOf(s, who)) info(s, who).mood = clamp(info(s, who).mood + v); };
    bump(x.source, d.mood + d.moodA); if (rel) bump(x.victim, d.mood + d.moodB);
    tagK = i; say(s, 'me', taleFill(s, ch.me, x.source, x.victim));
    const by = ch.by && roomOf(s, ch.by) ? ch.by : x.source; say(s, by, taleFill(s, ch.reply, x.source, x.victim));
    let revealed = null;
    if (d.reveal) { const hidden = resIds(s).filter(t => !info(s, t).known && t !== by); if (hidden.length) { revealed = hidden[Math.floor(hr(s, 89) * hidden.length)]; info(s, revealed).known = true; say(s, by, 'กระซิบนะ ' + T[revealed].name + ' ' + T[revealed].secret); } }
    const box = rel ? (s.rel ||= {}) : (s.arcs ||= {}), st = box[id] ||= rel ? { type: REL[id].type, ep: 0, at: null } : { ep: 0, at: null };
    st.ep = x.ep + 1; st.at = s.day; if (rel && ch.then && RT[ch.then]) st.type = ch.then;
    const last = st.ep >= storyEps(x.sid).length;
    if (last && !rel) info(s, id).loyal = true;
    s.stats.tales = (s.stats.tales || 0) + 1;
    x.done = 'story'; x.pick = c; tagK = null; safe(s);
    if (s.heat >= 100) finish(s, 'police');
    return ok({ delta: d, last, loyal: last && !rel, type: rel ? st.type : null, revealed });
  }
  // คืนที่ไม่มีแขก: บางคืนมีบิลค่าซ่อม/ค่าน้ำไฟให้เลือกจ่ายหรือผัด ช่วงสอนไม่มี
  function rollBill(s) {
    if (s.tutorial || !BILL.list.length || s.day - (s.billDay ?? -99) < BILL.gap || hr(s, 11) >= (seasonIs(s, 'monsoon') ? .65 : BILL.chance)) return;
    const b = BILL.list[Math.floor(hr(s, 23) * BILL.list.length)];
    s.bill = { id: b.id, cost: billCost(s, b) }; s.billDay = s.day;
  }
  function billFx(s) { const b = s.bill && billOf(s.bill.id); return b ? { cash: 0, peace: 0, heat: 0, mood: 0, ...b.skipFx } : null; }
  // จ่าย = เสียเงินตามบิล / ผัด = โดนผลเสียแทน (กดได้เสมอ ไม่มีทางติดเกม)
  function payBill(s, pay) {
    if (s.phase !== 'evening' || !s.bill || !billOf(s.bill.id)) return no('ไม่มีบิลรออยู่');
    const d = pay ? { cash: -s.bill.cost, peace: 0, heat: 0, mood: 0 } : billFx(s);
    if (s.cash + d.cash < 0) return no('เงินไม่พอ');
    s.cash += d.cash; s.peace = clamp(s.peace + d.peace); s.heat = clamp(s.heat + d.heat);
    if (d.mood) for (const id of resIds(s)) info(s, id).mood = clamp(info(s, id).mood + d.mood);
    if (pay) s.stats.bills = (s.stats.bills || 0) - d.cash; else s.stats.billsSkipped = (s.stats.billsSkipped || 0) + 1;
    const line = uFill(uPick(s, UL?.events?.[pay ? 'paidNews' : 'skipNews'], pay ? 29 : 31) || (pay ? 'จ่าย{name}แล้ว ฿{cost}' : 'ผัด{name}ไว้ก่อน'), { name: billOf(s.bill.id).name, cost: s.bill.cost });
    s.bill = null; safe(s); if (s.heat >= 100) finish(s, 'police'); return ok({ delta: d, pay, line });
  }
  // ค่าน้ำค่าไฟรายสัปดาห์: หักเองตอนนอนหลังเก็บค่าเช่า เงินไม่พอ = โดนตัด (ไม่แพ้เกม) ยังโดนตัดอยู่ = บวกเข้ายอดค้าง
  function utilBill(s) {
    // ส่วนลดจากเฮียชัย หักจากค่าน้ำค่าไฟรอบถัดไปรอบเดียว
    const cut = utilCut(s), cost = utilDue(s), W = UL?.weekly; s.billCut = 0;
    if (cut) s.news.push('เคล็ดลับเฮียชัยช่วยลดค่าน้ำค่าไฟรอบนี้ ฿' + cut.toLocaleString());
    if (s.cut) { s.cut.owed += cost; s.utilUnpaidWeeks = (s.utilUnpaidWeeks || 0) + 1; s.news.push(uFill('ค่าน้ำค่าไฟสัปดาห์นี้ ฿{cost} บวกเข้ายอดค้าง รวม ฿{owed}', { cost, owed: s.cut.owed })); return; }
    if (s.cash >= cost) { s.cash -= cost; s.utilUnpaidWeeks = 0; s.stats.util = (s.stats.util || 0) + cost; s.news.push(uFill(uPick(s, W?.paid, 37) || 'จ่ายค่าน้ำค่าไฟ ฿{cost} แล้ว', { cost })); return; }
    const kind = Math.ceil(s.day / 7) % 2 ? 'power' : 'water', C = UL?.cut?.[kind];
    s.news.push(uFill(uPick(s, W?.short, 41) || 'เงินไม่พอจ่ายค่าน้ำค่าไฟ ฿{cost} ขาดอีก ฿{short}', { cost, short: cost - s.cash }));
    s.news.push(uPick(s, C?.news, 43) || (kind === 'power' ? 'โดนตัดไฟทั้งหอ' : 'โดนตัดน้ำทั้งหอ'));
    s.cut = { kind, owed: cost }; s.utilUnpaidWeeks = (s.utilUnpaidWeeks || 0) + 1; s.stats.cuts = (s.stats.cuts || 0) + 1;
    const ppl = resIds(s);
    for (let i = 0; i < 2 && ppl.length; i++) { const id = ppl.splice(Math.floor(hr(s, 47 + i) * ppl.length), 1)[0], l = fuLine(s, C?.chat, id); if (l) say(s, id, l); }
  }
  function restoreUtil(s) {
    if (!s.cut || (s.phase !== 'morning' && s.phase !== 'evening')) return no('ตอนนี้ไม่ได้โดนตัด');
    const cost = restoreCost(s); if (s.cash < cost) return no('เงินไม่พอ ขาดอีก ฿' + (cost - s.cash).toLocaleString('en-US'));
    const kind = s.cut.kind; s.cash -= cost; s.stats.util = (s.stats.util || 0) + cost; s.cut = null; s.utilUnpaidWeeks = 0;
    return ok({ cost, kind, line: uPick(s, UL?.cut?.[kind]?.restored, 53) || 'ต่อกลับมาใช้ได้แล้ว' });
  }
  // แขกไม่ได้รับเชิญ: คืนละไม่เกินหนึ่งราย แต่ละรายพักอย่างน้อย 4 วัน
  for (const v of events.highPeaceVisitors || []) if (!V[v.id]) {
    const hl = L13.highPeaceVisitorLines?.[v.id], say13 = hl ? [hl.intro, ...(hl.lines || [])].map(x => x?.th).filter(Boolean).map(t => '“' + t + '”').join(' ') : '';
    V[v.id] = { ...v, highPeace: true, speaker: hl?.speaker?.th || null, entryLine: { ...v.entryLine, th: (v.entryLine?.th || '') + (say13 ? ' ' + say13 : '') } };
  }
  const COND = { police: s => s.heat >= 65, loan_shark: s => { const r = roomOf(s, 'oat'); return r && !r.upgrades.includes('steel_lock'); }, exorcist: s => !!roomOf(s, 'ghost_404'), exposer_page: s => s.peace <= 35 || has(s, 'overcharge_utilities') };
  // เพจแฉจากคำขู่: ทอยก่อนแขกปกติ ไม่ติดเงื่อนไขสงบ ทอยไม่ออกความเสี่ยงลดลง decay ต่อวัน
  // ลุงยามหน้าป้อมช่วยกันแขกป่วนหน้าหอ (ลดโอกาสแขกบุกและลดเพ่งเล็ง)
  const GUARD_BLOCKABLE = new Set(['jae_pook', 'loan_shark', 'exorcist', 'ghost_youtuber', 'exposer_page']);
  function tryGuardBlock(s, vid) {
    if (!has(s, 'guard_booth') || !GUARD_BLOCKABLE.has(vid)) return false;
    if (hr(s, 113) < 0.35) {
      s.peace = clamp(s.peace + 3);
      s.vcool[vid] = s.day + 4;
      const line = uPick(s, chat.guardBooth?.blockVisitor, 117) || 'ลุงชัยหน้าป้อมกางไม้กั้นกันคนแปลกหน้าไม่ให้ขึ้นตึกเรียบร้อย';
      s.news.push(line);
      queue(s, 'chat_30_guard_blocks_visitor');
      return true;
    }
    return false;
  }
  function setVisitor(s, vid, cooldown, note) {
    if (tryGuardBlock(s, vid)) return true;
    s.visitor = vid; s.vcool[vid] = s.day + cooldown; s.stats.visitors++;
    if (note) s.visitorNote = note;
    else if (has(s, 'guard_booth') && GUARD_BLOCKABLE.has(vid)) s.visitorNote = 'ลุงชัยหน้าป้อมคอยประกบอยู่ ช่วยลดแรงกดดันและเพ่งเล็งลงเล็กน้อย';
    return true;
  }
  function visit(s) {
    // เฮียชัยมาตรวจวันที่ 22 แน่นอน มาก่อนแขกอื่นทุกราย
    if (!s.tutorial && s.day === 22 && V.hia_chai_check && (s.vcool.hia_chai_check || 0) <= s.day) {
      s.visitor = 'hia_chai_check'; s.vcool.hia_chai_check = s.day + B.days; s.stats.visitors++; return;
    }
    const special = {
      prae_bodyguard: s => s.day >= 12 && !!roomOf(s, 'prae'),
      aj_kong_fans: s => s.day >= 10 && !!roomOf(s, 'aj_kong'),
    };
    if (s.pageRisk > 0 && V.exposer_page) {
      if ((s.vcool.exposer_page || 0) <= s.day && rand(s) < s.pageRisk) {
        s.pageRisk = 0; s.heat = clamp(s.heat + (PAGE.heat || 0));
        const cap = PAGE.caption?.length ? PAGE.caption[(s.seed >>> 0) % PAGE.caption.length] : null;
        setVisitor(s, 'exposer_page', 4, cap);
        return;
      }
      s.pageRisk = clamp01(s.pageRisk - PAGE.decay);
    }
    for (const id of Object.keys(COND)) if (V[id] && COND[id](s) && (s.vcool[id] || 0) <= s.day && (id === 'police' || rand(s) < .35)) { setVisitor(s, id, 4); return; }
    // หมูกระทะ: ค่ำที่ไม่มีแขกหลักอื่น (ตำรวจ/หนี้นอกระบบ ฯลฯ มาก่อน) เคสประจำวันมีอยู่แล้วก็ยังเกิดได้ (รองรับ 42 วัน)
    const lowMood = resIds(s).some(id => info(s, id).mood <= 45);
    if (!s.tutorial && s.day >= 8 && s.day <= B.days && resIds(s).length >= 4 && (lowMood || s.peace <= 45) && V.mookata && (s.vcool.mookata || 0) <= s.day && rand(s) < .35) {
      s.visitor = 'mookata'; s.vcool.mookata = s.day + 7; s.stats.visitors++; return;
    }
    for (const [id, condition] of Object.entries(special)) if (V[id] && condition(s) && (s.vcool[id] || 0) <= s.day && rand(s) < .35) { s.visitor = id; s.vcool[id] = s.day + 10; s.stats.visitors++; return; }
    // Data-driven events (สัปดาห์ 5-6 และแขกชุดใหม่ที่ระบุ rule ใน combosAndEvents.json / ซอง visitor)
    if (!s.tutorial) {
      const luxCount = s.rooms.filter(r => isOpen(s, r.id) && roomGrade(r) >= 2).length;
      const eligible = [];
      for (const [vid, v] of Object.entries(V)) {
        const rl = v?.rule; if (!rl || (s.vcool[vid] || 0) > s.day) continue;
        if (rl.festiveOnly && !s.xmasMode && !seasonIs(s, 'festival')) continue;
        if (rl.exactDay != null && s.day !== rl.exactDay) continue;
        if (rl.minDay != null && s.day < rl.minDay) continue;
        if (rl.maxDay != null && s.day > rl.maxDay) continue;
        if (rl.minActive != null && resIds(s).length < rl.minActive) continue;
        if (rl.minHeat != null && s.heat < rl.minHeat) continue;
        if (rl.maxPeace != null && s.peace > rl.maxPeace) continue;
        if (rl.requiresTenant && !roomOf(s, rl.requiresTenant)) continue;
        if (rl.requiresBuilding && (Array.isArray(rl.requiresBuilding) ? !rl.requiresBuilding.every(b => has(s, b)) : !has(s, rl.requiresBuilding))) continue;
        if (rl.missingBuilding && has(s, rl.missingBuilding)) continue;
        if (rl.minLuxuryRooms != null && luxCount < rl.minLuxuryRooms) continue;
        if (rl.exactDay != null) { setVisitor(s, vid, rl.cooldown ?? 42); return; }
        eligible.push([vid, rl]);
      }
      if (eligible.length) {
        // เลือกสุ่ม 1 รายจากแขกที่เข้าเงื่อนไข เพื่อไม่ให้แขกรายแรกในลิสต์แย่งคิวแขกซองใหม่หมด
        const [vid, rl] = eligible[Math.floor(rand(s) * eligible.length)];
        const chance = rl.chance ?? .35;
        if (chance >= 1 || rand(s) < chance) {
          setVisitor(s, vid, rl.cooldown ?? 7); return;
        }
      }
    }
  }
  function visitorEffects(s, i) {
    const d = { cash: 0, peace: 0, heat: 0, moodAll: 0, moodTargets: {}, ...V[s.visitor].choices[i].effects }; d.heat = heatUp(s, d.heat);
    if (d.peace > 0 && has(s, 'rooftop_stage_lights') && seasonIs(s, 'festival')) d.peace = Math.round(d.peace * 1.5);
    if (d.heat > 0 && has(s, 'guard_booth') && GUARD_BLOCKABLE.has(s.visitor)) d.heat = Math.max(0, d.heat - 2);
    if (d.heat > 0 && s.charm === 'talisman') d.heat = Math.ceil(d.heat / 2);
    if (s.visitor === 'loan_shark' && s.charm === 'talisman') d.cash = Math.round(d.cash / 2);
    return d;
  }
  function visitorAvailable(s, i) {
    const choice = s.visitor && V[s.visitor]?.choices[i]; if (!choice) return false;
    const d = visitorEffects(s, i), r = choice.requires;
    return s.cash + d.cash >= 0 && (!r || resIds(s).length >= r.active && s.peace >= r.peace);
  }
  // ประโยคเปิดที่ผูกกับลูกบ้าน ใช้ได้เฉพาะตอนคนนั้นอยู่ในหอ ไม่งั้นใช้ประโยคกลาง
  function visitorLine(s) {
    const v = s.visitor && V[s.visitor]; if (!v) return '';
    return v.entrySpeaker && !roomOf(s, v.entrySpeaker) && v.entryLineFallback ? v.entryLineFallback.th : v.entryLine.th;
  }
  function answerVisitor(s, i) {
    if (s.phase !== 'evening' || !s.visitor || !V[s.visitor].choices[i]) return no('ไม่มีแขกรออยู่');
    if (!visitorAvailable(s, i)) return no('เงื่อนไขของตัวเลือกยังไม่ครบ');
    const d = visitorEffects(s, i); if (s.cash + d.cash < 0) return no('เงินไม่พอ');
    s.cash += d.cash; s.peace = clamp(s.peace + d.peace); s.heat = clamp(s.heat + d.heat);
    if (d.moodAll || Object.keys(d.moodTargets).length) for (const id of resIds(s)) info(s, id).mood = clamp(info(s, id).mood + d.moodAll + (d.moodTargets[id] || 0));
    if (d.billCut) s.billCut = (s.billCut || 0) + d.billCut;
    const line = V[s.visitor].choices[i].result?.th || null; if (line) s.news.push(line);
    s.visitor = null; delete s.visitorNote;
    safe(s); if (s.heat >= 100) finish(s, 'police'); return ok({ delta: d, line });
  }
  // ผลที่จะเกิดจริง ใช้ทั้งคิดเงินและโชว์บนปุ่ม
  function effects(s, x, action) {
    const d = { ...B.actions[action] }, st = x.tpl && S[x.tpl].responses[action === 'ignore' ? 'ghost' : action];
    if (st) for (const k of ['cash', 'peace', 'heat']) d[k] = st.effects[k] ?? 0;
    else { if (action === 'fine') d.cash *= x.severity; if (action === 'ignore') d.peace *= x.severity; }
    if (action === 'fine') {
      if (x.combo === 'ceiling_war') d.cash *= 1.5;
      if (s.charm === 'wax') d.cash *= 1.5;
      // ปรับถี่ในสัปดาห์เดียว ลูกบ้านเริ่มไม่จ่าย และตำรวจเริ่มสนใจ
      // นับเฉพาะค่าปรับก้อนใหญ่ (SMALL_FINE ขึ้นไป) ค่าปรับเล็กๆ ไม่ทำให้ตำรวจสนใจเพิ่ม
      d.big = d.cash >= SMALL_FINE;
      if (d.cash > 0) d.cash = Math.round(d.cash * Math.max(.3, 1 - .15 * s.weekFines) / 10) * 10;
      if (d.big) d.heat = Math.max(d.heat, 2 + Math.floor(s.weekFines / 2));
    }
    if (action === 'stir' && has(s, 'burner_account')) { d.peace = Math.max(0, d.peace); if (d.heat > 0) d.heat = Math.ceil(d.heat / 2); }
    if (action === 'ignore' && (s.freeIgnore || has(s, 'free_ghost_mode') && d.peace < 0)) { if (s.freeIgnore) for (const k in d) d[k] = 0; else d.peace = 0; }
    d.heat = heatUp(s, d.heat);
    if (d.heat > 0 && s.charm === 'talisman') d.heat = Math.ceil(d.heat / 2);
    return d;
  }
  function respond(s, i, action) {
    const x = s.incidents[i];
    if (s.phase !== 'evening' || !x || x.done || x.kind || !B.actions[action]) return no('ตอบเรื่องนี้ไม่ได้');
    if (action === 'fine' && !canFine(x)) return no(T[x.source].name + 'ไม่มีเงินให้ปรับ');
    const d = effects(s, x, action); if (s.cash + d.cash < 0) return no('เงินไม่พอ');
    // ผลหลังปรับทอยตามนิสัยคนต้นเรื่อง: จ่ายเลย หรือค้าง (ค้างแล้วเงินยังไม่เข้า รอทวงค่ำถัดไป)
    const out = action === 'fine' && d.cash > 0 && FU?.fine && !s.tutorial ? fineOut(s, x.source) : null, amt = d.cash;
    if (action === 'fine') { s.stats.fines++; if (d.big) s.weekFines++; if (out === 'paid') s.stats.fineCash = (s.stats.fineCash || 0) + Math.max(0, amt); }
    if (out === 'owed') { d.cash = 0; d.owed = amt; }
    if (out === 'threat') { d.cash = 0; d.threat = amt; }
    if (action === 'ignore') s.freeIgnore = false;
    tagK = i;
    if (action === 'stir') { info(s, x.source).known = true; s.stats.stirs++; say(s, x.victim === x.source ? 'oracle' : x.victim, T[x.source].name + 'น่ะเหรอ... ' + T[x.source].secret + '!'); }
    s.cash += d.cash; s.peace = clamp(s.peace + d.peace); s.heat = clamp(s.heat + d.heat);
    for (const k of ['source', 'victim']) info(s, x[k]).mood = clamp(info(s, x[k]).mood + d[k]);
    // บทเขียนยอดตายตัว แต่ค่าปรับจริงลดตามจำนวนครั้ง ให้ตัวเลขในแชตตรงกับเงินที่ได้
    let line = x.tpl ? S[x.tpl].responses[action === 'ignore' ? 'ghost' : action].reply.th : pickReply(s, action);
    if (action === 'fine' && amt > 0 && x.tpl) line = money(line, S[x.tpl].responses.fine.effects.cash, amt);
    delete d.big; x.done = action; say(s, 'me', line);
    if (x.ca) { const cl = l13(L13.commonAreaOutcomes?.[x.ca]?.[action], { source: T[x.source].name, victim: T[x.victim].name }); if (cl) say(s, action === 'fine' ? x.source : x.victim, cl); }
    if (out && FU) { const l = fuLine(s, FU.fine.outcomes[out].lines, x.source, amt); if (l) say(s, x.source, l); if (out === 'owed') owe(s, x.source, amt); if (out === 'threat') threaten(s, x.source, amt); }
    if (socOn(action) && !s.tutorial && x.source !== x.victim) {
      const so = socialOut(s, action, x);
      s.followUps.push({ id: ++s.fuSeq, kind: 'social', act: action, out: so, tenant: whoOf(action, x), src: x.source, vic: x.victim, due: s.day + 1, late: 0, sum: !FU[action].outcomes[so].case });
    }
    tagK = null; safe(s); if (s.heat >= 100) finish(s, 'police'); return ok({ delta: d });
  }
  // ทอยผลหลังปรับ: ช่วงสอน ไม่มีไฟล์ผลตามหลัง หรือค้างครบเพดานแล้ว = จ่ายทันทีเสมอ
  // ไฟล์ยังไม่มีบท threat: ผล threat ใช้กติกาของ owed แทน
  function fineOut(s, id) {
    if (s.owed.length >= FR.maxOwed) return 'paid';
    const o = { ...(FU.fine.odds[traitOf(id)] || { paid: 1 }) };
    if (thOn() && o.threat !== undefined && s.owed.some(v => v.tenant === id)) o.threat += FR.reFineThreat || 0;
    const sum = Object.values(o).reduce((a, b) => a + b, 0);
    let r = rand(s) * sum; const k = Object.keys(o).find(k => (r -= o[k]) < 0) || 'paid';
    return k === 'threat' && !thOn() ? 'owed' : k;
  }
  // ทอยผลตอนต่อของไกล่เกลี่ย/ยุ/เมิน ตามนิสัยของ who
  function socialOut(s, act, x) {
    const F = FU[act], o = F.odds[traitOf(whoOf(act, x))] || F.odds.polite || Object.values(F.odds)[0], keys = Object.keys(o), sum = keys.reduce((a, k) => a + o[k], 0);
    let r = rand(s) * sum; return keys.find(k => (r -= o[k]) < 0) || keys[0];
  }
  // ผลจริงของตอนต่อ: peace/heat ทั้งหอ mood ทั้งสองคน vmood เฉพาะผู้เสียหาย
  function socialFx(s, x, fx = {}) {
    const d = { cash: 0, peace: fx.peace || 0, heat: fx.heat || 0 };
    s.peace = clamp(s.peace + d.peace); s.heat = clamp(s.heat + d.heat);
    for (const [k, v] of [['source', fx.mood || 0], ['victim', (fx.mood || 0) + (fx.vmood || 0)]]) if (v && roomOf(s, x[k])) info(s, x[k]).mood = clamp(info(s, x[k]).mood + v);
    return d;
  }
  // ตอนต่อที่ไม่ต้องกด (และเคสตอนต่อที่เลื่อนจนหมดอายุ): ใช้ผลทันทีตอนจบวัน รวมเป็นบรรทัดเดียว สรุปเมื่อวาน
  function socialSummary(s) {
    const parts = [];
    for (const f of s.followUps.filter(f => f.kind === 'social' && f.sum)) {
      const x = { source: f.src, victim: f.vic }, o = FU?.[f.act]?.outcomes?.[f.out]; if (!o || !roomOf(s, f.src) || !roomOf(s, f.vic)) continue;
      socialFx(s, x, o.fx); const l = fuLine(s, o.summary, f.tenant, 0, x); if (l) parts.push(l);
    }
    s.followUps = s.followUps.filter(f => !(f.kind === 'social' && f.sum));
    if (parts.length) s.news.push('สรุปเมื่อวาน: ' + parts.join(' / '));
  }
  // ขู่เพจแฉ: ขึ้นเคสต่อท้ายคืนนี้ ต้องเลือกตัดบทก่อนนอน
  const clamp01 = v => Math.min(1, Math.max(0, Math.round(v * 100) / 100));
  function threaten(s, tenant, amount) {
    s.incidents.push({ kind: 'fu', sub: 'threat', fu: ++s.fuSeq, source: tenant, victim: tenant, channel: 'fu', severity: 0, combo: null, tpl: null, done: null, amount });
  }
  // talk ขอคุยกันก่อน: ยกค่าปรับ เพจเสี่ยงนิดหน่อย / dare เชิญตามสบาย: ค่าปรับกลายเป็นค้าง เพจเสี่ยงตามนิสัย
  function threatFx(s, id, choice) {
    const c = FU?.threat?.fx?.[choice] || {}, risk = choice === 'dare' ? FU?.threat?.post?.[traitOf(id)] ?? .3 : c.risk || 0;
    return { peace: c.peace || 0, mood: c.mood || 0, risk };
  }
  function threatFollow(s, i, x, choice) {
    const c = threatFx(s, x.source, choice), d = { cash: 0, peace: c.peace, heat: 0 };
    tagK = i; say(s, 'me', fuLine(s, FU.threat.owner, choice, x.amount) || 'เรื่องนี้ขอคุยกันก่อน');
    const l = fuLine(s, FU.threat.answer[choice], x.source, x.amount); if (l) say(s, x.source, l);
    if (choice === 'dare') owe(s, x.source, x.amount);
    s.pageRisk = clamp01(s.pageRisk + c.risk);
    if (roomOf(s, x.source)) info(s, x.source).mood = clamp(info(s, x.source).mood + c.mood);
    s.peace = clamp(s.peace + d.peace); x.done = choice; tagK = null; safe(s);
    return ok({ delta: d, risk: c.risk });
  }
  function owe(s, tenant, amount) {
    const id = ++s.fuSeq;
    s.owed.push({ id, tenant, amount, since: s.day, nag: 0 });
    s.followUps.push({ id, kind: 'owed', tenant, due: s.day + 1, late: 0 });
  }
  // ตอนต่อของวันนี้: ต่อท้ายเคสปกติ (ไม่แทรกกลางเคส) วันละไม่เกิน perDay ตอน ตอนที่ต้องกดได้ actPerDay เรื่อง
  // ที่เหลือเลื่อนวันละครั้ง เกิน maxDelay วันใช้ผลปริยาย (ค้างต่อ ไปเข้ากติกาจ่ายเอง 30%)
  function followCases(s) {
    if (!FU) return;
    s.followUps = s.followUps.filter(f => roomOf(s, f.tenant) && (f.kind !== 'owed' || s.owed.some(o => o.id === f.id)) && (f.kind !== 'social' || roomOf(s, f.src) && roomOf(s, f.vic)));
    let shown = 0, acted = 0; const keep = [], rank = f => f.kind === 'owed' ? 0 : f.kind === 'social' ? 1 : 2;
    for (const f of [...s.followUps].sort((a, b) => a.due - b.due || rank(a) - rank(b) || a.id - b.id)) {
      if (f.due > s.day || f.sum) { keep.push(f); continue; }
      const act = f.kind === 'owed' || f.kind === 'social';
      if (shown < FR.perDay && (!act || acted < FR.actPerDay)) {
        shown++; tagK = s.incidents.length;
        if (f.kind === 'social') { const x = { kind: 'fu', sub: 'social', fu: f.id, act: f.act, out: f.out, source: f.src, victim: f.vic, channel: 'fu', severity: 0, combo: null, tpl: null, done: null }; acted++; s.incidents.push(x); say(s, f.tenant, fuLine(s, FU[f.act].outcomes[f.out].open, f.tenant, 0, x) || 'เรื่องเมื่อวานยังไม่จบนะ'); }
        else if (act) { const o = s.owed.find(o => o.id === f.id); acted++; s.incidents.push({ kind: 'fu', fu: f.id, source: f.tenant, victim: f.tenant, channel: 'fu', severity: 0, combo: null, tpl: null, done: null, amount: o.amount }); say(s, f.tenant, fuLine(s, FU.remind, f.tenant, o.amount) || 'ค่าปรับยังค้างอยู่นะ'); }
        else { const l = fuLine(s, FU.selfPay, f.tenant, f.amount); if (l) say(s, f.tenant, l); }
        tagK = null;
      } else if (f.late < FR.maxDelay) keep.push({ ...f, due: s.day + 1, late: f.late + 1 });
      else if (f.kind === 'social') keep.push({ ...f, sum: true });
    }
    s.followUps = keep;
  }
  // ปุ่มทวง: soft ทวงดีๆ (ลุ้นจ่าย) / hard ทวงแรง (จ่ายแน่ เสียสงบ อารมณ์) / drop ช่างมัน (ตัดหนี้ ได้สงบ)
  const FU_ACTS = ['soft', 'hard', 'drop'];
  function followFx(choice) { const c = FU?.collect?.[choice] || {}; return { peace: c.peace || 0, mood: c.mood || 0, chance: c.chance ?? 1, risk: thOn() && c.risk || 0 }; }
  function respondFollow(s, i, choice) {
    const x = s.incidents[i];
    if (s.phase !== 'evening' || !x || x.done || x.kind !== 'fu' || !(x.sub === 'social' ? SOC : x.sub === 'threat' ? THREAT : FU_ACTS).includes(choice)) return no('ตอบเรื่องนี้ไม่ได้');
    if (x.sub === 'social') return socialFollow(s, i, x, choice);
    if (x.sub === 'threat') return threatFollow(s, i, x, choice);
    const o = s.owed.find(o => o.id === x.fu), c = followFx(choice), d = { cash: 0, peace: c.peace, heat: 0 };
    tagK = i; say(s, 'me', fuLine(s, FU.owner, choice, 0) || 'เรื่องค่าปรับนะ');
    let paid = false;
    if (o) {
      if (choice !== 'drop') paid = choice === 'hard' || rand(s) < c.chance;
      if (paid) { d.cash = o.amount; s.stats.fineCash = (s.stats.fineCash || 0) + o.amount; }
      if (paid || choice === 'drop') s.owed = s.owed.filter(v => v !== o); else o.nag++;
      const l = fuLine(s, FU.answer?.[choice === 'drop' ? 'drop' : paid ? choice + 'Paid' : 'softStall'], x.source, o.amount); if (l) say(s, x.source, l);
      if (roomOf(s, x.source)) info(s, x.source).mood = clamp(info(s, x.source).mood + c.mood);
    }
    if (c.risk && o) s.pageRisk = clamp01(s.pageRisk + c.risk);
    s.cash += d.cash; s.peace = clamp(s.peace + d.peace); x.done = choice; tagK = null; safe(s);
    return ok({ delta: d, paid });
  }
  // เคสตอนต่อของไกล่เกลี่ย/ยุ/เมิน: กดปุ่มเดิมสามแบบ ทอยตามนิสัยอีกรอบ ได้ผลทันที ไม่ต่อเป็นตอนใหม่
  function socialFollow(s, i, x, act) {
    const F = FU[act], out = socialOut(s, act, x), o = F.outcomes[out], who = whoOf(act, x);
    tagK = i; say(s, 'me', fuLine(s, { any: F.owner }, who, 0, x) || 'เรื่องเมื่อวานขอคุยกันอีกรอบ');
    const l = fuLine(s, o.lines, who, 0, x); if (l) say(s, who, l);
    if (act === 'stir') s.stats.stirs++;
    const d = socialFx(s, x, o.fx); x.done = act; x.res = out; tagK = null; safe(s);
    if (s.heat >= 100) finish(s, 'police');
    return ok({ delta: d, out });
  }
  // ค้างครบ selfPayDays วันไม่ได้เงิน: จ่ายเอง selfPayShare ที่เหลือหาย ไม่หักเงินสดที่มี
  function selfPay(s) {
    for (const o of [...s.owed]) if (s.day - o.since >= FR.selfPayDays) {
      const part = Math.round(o.amount * FR.selfPayShare / 10) * 10;
      s.cash += part; s.stats.fineCash = (s.stats.fineCash || 0) + part; s.owed = s.owed.filter(v => v !== o);
      s.followUps = s.followUps.filter(f => f.id !== o.id);
      s.news.push(T[o.tenant].name + ' โอนค่าปรับที่ค้างมาเอง ฿' + part.toLocaleString('en-US') + ' ที่เหลือหายเงียบ');
      s.followUps.push({ id: ++s.fuSeq, kind: 'selfPay', tenant: o.tenant, amount: part, due: s.day + 1, late: 0 });
    }
  }
  // ยอดเงินในบทเขียนไว้ตายตัว: ปรับทุกยอดตามสัดส่วนเงินที่ได้จริง ยอดที่เท่ายอดรวมเดิมกลายเป็นยอดจริงพอดี
  // ถ้ารวมทุกยอดแล้วได้ยอดรวมเดิม ยอดสุดท้ายรับเศษให้รวมตรงกับเงินจริง (นับเฉพาะเลขหลักร้อยลงท้าย 0 หรือ 50 กันเลขห้องอย่าง 201)
  function money(line, from, to) {
    if (!from || from === to) return line;
    const re = /\d{1,3}(?:,\d{3})+|\d{3,}/g, nums = [...line.matchAll(re)].map(m => +m[0].replace(/,/g, '')).filter(v => v % 50 === 0);
    if (!nums.length) return line;
    const sum = nums.reduce((a, b) => a + b, 0), out = nums.map(v => v === from ? to : Math.max(10, Math.round(v * to / from / 10) * 10));
    if (!nums.includes(from) && sum === from) out[out.length - 1] = to - out.slice(0, -1).reduce((a, b) => a + b, 0);
    let i = 0;
    return line.replace(re, m => { const v = +m.replace(/,/g, ''); return v % 50 === 0 ? out[i++].toLocaleString('en-US') : m; });
  }
  // คำตอบเจ้าของหอ: สุ่มจาก repliesPool แบบคงที่ตามเซฟ (แฮช seed+วัน+จำนวนแชต) ไม่เรียก rand() จึงไม่เลื่อนลำดับสุ่มของเกม/ซิม
  function pickReply(s, action) {
    const p = chat.repliesPool?.[action];
    if (!Array.isArray(p) || !p.length) return chat.replies[action];
    const h = Math.imul((s.seed ^ Math.imul(s.day, 0x9E3779B1) ^ Math.imul(s.chat.length + 1, 0x85EBCA6B)) >>> 0, 0x27D4EB2F) >>> 0;
    // ไม่ให้ซ้ำกับคำตอบเจ้าของหอสองข้อความล่าสุด: เลื่อนไปประโยคถัดไปในชุด
    const last = s.chat.filter(c => c.from === 'me').slice(-2).map(c => c.text);
    let n = ((h ^ h >>> 15) >>> 0) % p.length;
    for (let t = 0; t < p.length && last.includes(p[n]); t++) n = (n + 1) % p.length;
    return p[n] ?? chat.replies[action];
  }
  // ค่าเช่าต่อวันของห้องนี้ (ข้อมูลตั้งต้นเป็นรายสัปดาห์ หาร 7 ปัดทีละ 10) รวมของในห้องและสกิลขูดค่าน้ำไฟ
  const perDay = v => Math.round(v / 7 / 10) * 10, dayRent = id => perDay(T[id].rent);
  const rentOf = (s, id) => {
    const r = roomOf(s, id);
    if (r && r.partnerId === id) return 0; // คนย้ายเข้าห้องแฟน ไม่จ่ายค่าเช่า (ห้องหลักจ่ายปกติ)
    if (id === 'kru_pleng' && s.day % 7 === 3) return 0; // ครูเพลงจ่ายช้า ขาด 1 วันต่ออาทิตย์
    const lux = !!r && (r.upgrades.includes('luxury_room') || roomGrade(r) >= 2);
    const mult = lux && (T[id]?.roomPrefs?.luxuryBonus || id === 'prae') ? 2 : 1;
    const fl6Mult = r && layoutOf(s)[r.id]?.floor === 6 ? 1.15 : 1;
    let furnRent = 0;
    if (r?.furn) for (const sl of FURN_SLOTS) { const fid = r.furn[sl]; if (fid && F[fid]) furnRent += F[fid].rentWeekly || 0; }
    let v = (r?.big ? MERGE_RENT : 1) * T[id].rent * fl6Mult * mult + (r?.upgrades.includes('luxury_room') ? 1500 : 0) + (r?.upgrades.includes('secondhand_ac') ? 500 : 0) + furnRent;
    if (id === 'je_noi' && r && !r.upgrades.length && !FURN_SLOTS.some(sl => r.furn?.[sl])) v *= 0.8; // เจ๊หน่อยต่อราคาถ้าห้องโล่ง
    return perDay(has(s, 'overcharge_utilities') ? v * 1.25 : v);
  };
  const rentToday = s => active(s).reduce((v, r) => v + rentOf(s, r.tenantId), comboPairs(s).some(k => k.id === 'free_ghost_ac') ? perDay(1000) : 0);
  const LEFT = { sting: 'โดนรวบคาห้อง', mad: 'อารมณ์หมด ทนไม่ไหว ย้ายออก', calm: 'สายรักสงบ ทนหอวุ่นไม่ไหว ย้ายออก', graduate: 'อวยพรแล้วย้ายออกไปเริ่มต้นใหม่', zero: 'ย้ายออก เพราะความสงบในหอเหลือ 0', evict: 'ถูกเชิญออก เก็บของกลับบ้านพร้อมบ่นอุบ', cohab: 'ย้ายไปอยู่ห้องแฟนแล้ว' };
  // เชิญลูกบ้านออก (ตอนเช้า วันละ 1 คน): คืนค่ามัดจำ 2 วัน + เพ่งเล็ง +5 แล้วให้ leave() จัดการห้องว่าง คูลดาวน์ หนี้/เคส และความสัมพันธ์
  const evictCost = (s, id) => T[id] ? dayRent(id) * 2 : 0;
  function evict(s, roomId) {
    if (s.phase !== 'morning') return no('เชิญออกได้เฉพาะตอนเช้า');
    if (s.tutorial) return no('ช่วงสอนยังเชิญออกไม่ได้');
    if (s.evicted) return no('วันนี้เชิญออกไปแล้ว');
    const r = room(s, roomId); if (!r || !r.tenantId) return no('ห้องนี้ไม่มีลูกบ้านอยู่');
    const id = r.tenantId, cost = evictCost(s, id);
    if (s.cash < cost) return no('เงินไม่พอคืนค่ามัดจำ');
    s.cash -= cost; s.heat = clamp(s.heat + 5); s.evicted = true;
    leave(s, id, 'evict');
    if (s.heat >= 100) finish(s, 'police');
    return ok({ id, cost, heat: 5 });
  }
  // ออกเป็นคู่เสมอ: คนในคู่แฟนกันที่อยู่ห้องเดียวกันออกพร้อมกัน ห้องไม่ค้างคนเก็บเงินแต่ไม่มีใคร
  function leave(s, id, why) {
    const r = roomOf(s, id); if (!r) return;
    const pair = occ(r);
    // ค่าเช่าจ่ายรายวันตอนนอนแล้ว ย้ายออกไม่ต้องคิดเศษสัปดาห์ จดวันออกไว้นับพักก่อนกลับมาสมัคร
    r.tenantId = null; delete r.partnerId;
    for (const pid of pair) { info(s, pid).leftDay = s.day; s.gone.push(pid); }
    // จดไว้ที่ห้อง ให้ผู้เล่นเห็นว่าห้องว่างเพราะอะไร จนกว่าจะมีคนใหม่เข้า
    r.left = { id, why, day: s.day };
    s.news.push(T[id].name + ' ' + LEFT[why]);
    const mate = pair.find(x => x !== id); if (mate) s.news.push(T[mate].name + ' ย้ายออกตามแฟนไปด้วย');
    for (const pid of pair) {
      s.incidents = s.incidents.filter(x => x.source !== pid && x.victim !== pid);
      s.owed = (s.owed || []).filter(o => o.tenant !== pid); s.followUps = (s.followUps || []).filter(f => f.tenant !== pid && f.src !== pid && f.vic !== pid);
    }
    // คนที่ผูกพันกันอยู่รู้สึก: เพื่อน/แฟนใจหาย คู่กัดโล่งใจ (ห้องไหนก็ได้ ความสัมพันธ์ตามตัวคน)
    for (const pid of pair) for (const R of relsOf(s, pid)) {
      const other = R.a === pid ? R.b : R.a, v = RT[R.type]?.left?.[R.a === pid ? 1 : 0] || 0;
      if (!v || !roomOf(s, other)) continue;
      info(s, other).mood = clamp(info(s, other).mood + v);
      s.news.push(T[other].name + (v < 0 ? ' ใจหายที่' : ' แอบโล่งใจที่') + T[pid].name + 'ย้ายออก (อารมณ์ ' + (v > 0 ? '+' : '') + v + ')');
    }
  }
  // V.1.1 แฟนกันย้ายมาอยู่ห้องเดียวกัน: คนค่าเช่าสูงกว่า (วัดจากค่าเช่าจริง รวมห้องหรู/เฟอร์ฯ/x2) เป็นห้องหลักจ่ายปกติ อีกคนย้ายเข้า จ่าย 0 ได้ห้องว่างคืน 1 ห้อง
  // เสียง/กลิ่น/ความหลอน/ความร้อน ของสองคนรวมกันที่ห้องหลัก ออกจากหอเป็นคู่เสมอ ยังไม่มีเลิกกัน
  const cohabRefuse = id => T[id]?.roomPrefs?.moveStubborn === 'refuse' || !!T[id]?.roomPrefs?.onlyRoom;
  function cohabOffers(s) {
    if (s.tutorial || !ST) return [];
    const out = [];
    for (const rid of Object.keys(s.rel || {})) {
      const R = relOf(s, rid); if (!R || R.type !== 'couple' || !(R.ep > 0)) continue;
      const ra = roomOf(s, R.a), rb = roomOf(s, R.b);
      if (!ra || !rb || ra === rb || ra.partnerId || rb.partnerId || ra.tenantId !== R.a || rb.tenantId !== R.b) continue;
      if (ra.id === '404' || rb.id === '404' || ra.big || rb.big || ra.broken || rb.broken || !isOpen(s, ra.id) || !isOpen(s, rb.id) || cohabRefuse(R.a) || cohabRefuse(R.b)) continue;
      const rentA = rentOf(s, R.a), rentB = rentOf(s, R.b), aHost = rentA >= rentB;
      const host = aHost ? R.a : R.b, mover = aHost ? R.b : R.a, hostRoom = aHost ? ra : rb, moverRoom = aHost ? rb : ra;
      out.push({ rid, host, mover, hostRoom: hostRoom.id, moverRoom: moverRoom.id, hostRent: aHost ? rentA : rentB, moverRent: aHost ? rentB : rentA, warning: poorRoomWarning(s, mover, hostRoom) });
    }
    return out;
  }
  function cohabMove(s, rid) {
    if (s.phase !== 'morning') return no('ย้ายมาอยู่ด้วยกันได้เฉพาะตอนเช้า');
    if (s.tutorial) return no('ช่วงสอนยังทำไม่ได้');
    const o = cohabOffers(s).find(x => x.rid === rid); if (!o) return no('คู่นี้ยังย้ายมาอยู่ด้วยกันไม่ได้');
    const ro = room(s, o.hostRoom), rm = room(s, o.moverRoom);
    ro.partnerId = o.mover; rm.tenantId = null; rm.left = { id: o.mover, why: 'cohab', day: s.day };
    info(s, o.mover).poorDays = 0;
    s.stats.cohab = (s.stats.cohab || 0) + 1;
    const L = RT.couple?.cohab, n = Array.isArray(L) && L.length ? L[Math.floor(hr(s, 157) * L.length)] : null;
    if (n) say(s, n[0] === 'b' ? o.mover : o.host, taleFill(s, n[1], o.host, o.mover).replaceAll('{room}', o.hostRoom));
    else say(s, o.mover, 'ย้ายมาอยู่ห้อง ' + o.hostRoom + ' กับแฟนแล้ว');
    s.news.push(T[o.mover].name + ' ย้ายมาอยู่ห้อง ' + o.hostRoom + ' กับ' + T[o.host].name + ' ห้อง ' + o.moverRoom + ' ว่างแล้ว');
    return ok({ ...o, freed: o.moverRoom });
  }
  function endDay(s) {
    if (s.phase !== 'evening') return no('ยังไม่จบวัน');
    if (s.incidents.some(x => !x.done)) return no('ยังมีเรื่องค้างในกลุ่ม');
    if (s.visitor) return no('มีแขกรออยู่หน้าตึก');
    if (s.bill) payBill(s, false); // ไม่ได้ตอบบิล = ผัดไปก่อน
    if (s.phase === 'over') return ok({ result: s.result });
    s.stats.peaceSum = (s.stats.peaceSum || 0) + s.peace; s.stats.peaceDays = (s.stats.peaceDays || 0) + 1; s.stats.heatMax = Math.max(s.stats.heatMax || 0, s.heat);
    s.news = []; const zero = s.peace <= 0; // สงบ 0 ตอนเข้านอน
    selfPay(s); socialSummary(s);
    let pain = 0, heat = 0; const mood = {};
    for (const r of active(s)) {
      const isLux = r.upgrades.includes('luxury_room') || roomGrade(r) >= 2;
      for (const id of occ(r)) {
        const t = T[id], e = received(s, r.id, id), hurt = e.noise + e.smell + e.weird; pain += hurt;
        let h = t.heat; const g = t.heatNextToGroup;
        if (g && near(s, r).some(n => occ(n).some(x => T[x]?.group === g.group))) h += g.value;
        heat += h > 0 && r.upgrades.includes('steel_lock') ? h / 2 : h;
        mood[t.id] = 2 - 2 * hurt + 3 * e.safety + (isLux ? 3 : 0);
        // กติกาห้องดูจนกับลูกบ้านสายหรู (AR): อารมณ์ร่วงไวและเตือนว่าจะย้ายออกถ้าไม่รีบแต่งห้อง/ย้ายห้อง
        const minG = T[t.id]?.roomPrefs?.minRoomGrade || 0;
        if (!s.tutorial && minG > 0 && roomGrade(r) < minG) {
          const pr = { dailyMoodPenalty: -5, warnDays: 2, ...B.poorRoom };
          mood[t.id] += pr.dailyMoodPenalty;
          const p = info(s, t.id); p.poorDays = (p.poorDays || 0) + 1;
          if (p.poorDays >= pr.warnDays) {
            const rant = uFill(uPick(s, chat.poorRoom?.dailyRant, 139) || '{name} บ่นห้อง {room} ดูจนเกินไป ขู่จะย้ายออกถ้าไม่รีบแต่งห้องหรือย้ายห้อง!', { room: r.id, name: t.name });
            s.news.push(t.name + ': ' + rant);
            say(s, t.id, rant);
          }
        } else if (info(s, t.id).poorDays) {
          info(s, t.id).poorDays = 0;
        }
      }
      // แอร์มือสองไฟตก ยกเว้นห้องที่ติดผี 404 หรือช่างตั้ม
      if (r.upgrades.includes('secondhand_ac') && !near(s, r).some(n => occ(n).some(x => x === 'ghost_404' || x === 'chang_tum')) && rand(s) < .25) {
        for (const id of occ(r)) mood[id] -= 6;
        s.news.push('แอร์มือสองห้อง ' + r.id + ' ไฟตก ' + T[r.tenantId].name + ' วีนลั่น');
        if (occ(r).includes('pam')) queue(s, 'chat_07_pam_ac_broken');
      }
    }
    // ความสัมพันธ์ที่เริ่มแล้วมีผลทุกคืนตราบที่ทั้งคู่ยังอยู่หอ ไม่ต้องอยู่ห้องติดกัน / ลูกบ้านที่จบเรื่องส่วนตัวแล้วอารมณ์ดีขึ้นทุกคืน
    if (!s.tutorial) {
      for (const rid of Object.keys(s.rel || {})) {
        const R = relOf(s, rid), t = R && RT[R.type]; if (!t || !R.ep || !roomOf(s, R.a) || !roomOf(s, R.b)) continue;
        mood[R.a] = (mood[R.a] || 0) + (t.mood?.[0] || 0); mood[R.b] = (mood[R.b] || 0) + (t.mood?.[1] || 0); s.peace = clamp(s.peace + (t.peace || 0));
      }
      for (const id of resIds(s)) if (info(s, id).loyal) mood[id] = (mood[id] || 0) + TR.loyalMood;
    }
    for (const id in mood) info(s, id).mood = clamp(info(s, id).mood + mood[id]);
    // ค่าเช่ารายวัน: ทุกคนที่อยู่คืนนี้จ่ายตอนเจ้าของหอเข้านอน
    const rent = rentToday(s); if (rent) { s.cash += rent; s.stats.rent += rent; s.news.push('เก็บค่าเช่าเมื่อคืน ฿' + rent.toLocaleString()); }
    // โดนตัดไฟ/น้ำอยู่: ทั้งหอหงุดหงิดทุกคืน มีคนบ่นในกลุ่มหนึ่งคน
    if (s.cut) {
      s.peace = clamp(s.peace + UT.cutPeace); for (const pid of resIds(s)) info(s, pid).mood = clamp(info(s, pid).mood + UT.cutMood);
      const ppl = resIds(s), id = ppl.length ? ppl[Math.floor(hr(s, 59) * ppl.length)] : null, l = id && fuLine(s, UL?.cut?.[s.cut.kind]?.chat, id); if (l) say(s, id, l);
    }
    if (!s.tutorial && s.day % 7 === 0) utilBill(s);
    else if (!s.tutorial && s.day % 7 === 5 && !s.cut) s.news.push(uFill(uPick(s, UL?.weekly?.warnDay, 61) || 'พรุ่งนี้ครบกำหนดค่าน้ำค่าไฟ ฿{cost}', { cost: utilDue(s) }));
    // ส่วนกลางทำงานทุกวัน (ชั้นรับรองแยก parcel_booth และ guard_booth)
    // V1.3: บวกสงบจากของ/ลูกบ้าน/คอมโบรวมกันไม่เกิน passivePeaceCap ต่อคืน ของที่พังอยู่ไม่ทำงาน ผลลบไม่ติดเพดาน
    let pp = 0; const fest = seasonIs(s, 'festival') ? 1.2 : 1;
    if (has(s, 'coin_washer') && !isDown(s, 'coin_washer')) s.cash += Math.round(400 * fest);
    if (has(s, 'oracle_stall_upgrade')) { s.cash += Math.round(390 * fest); heat -= 1; }
    if (has(s, 'rooftop_cocoa_stall')) { s.cash += Math.round(600 * fest); for (const pid of resIds(s)) info(s, pid).mood = clamp(info(s, pid).mood + 1); }
    if (has(s, 'parcel_booth') && !isDown(s, 'parcel_booth')) pp += 3;
    if (has(s, 'guard_booth') && !isDown(s, 'guard_booth')) { pp += 2; heat -= 1; }
    if (has(s, 'cctv_hallway') && !isDown(s, 'cctv_hallway')) heat -= 2;
    // ตัวช่วย/ผลเสียของลูกบ้านชุดใหม่ 5 ตัว (คิดจากว่าอยู่ในหอ ไม่เก็บเพิ่มในเซฟ)
    const live = id => !!roomOf(s, id), bump = (id, v) => { if (roomOf(s, id)) info(s, id).mood = clamp(info(s, id).mood + v); };
    if (live('nong_fah')) { pp += 1; const fr = roomOf(s, 'nong_fah'); for (const o of s.rooms) if (o !== fr && o.id[0] === fr.id[0]) occ(o).forEach(id => bump(id, 1)); }
    if (live('ae_pae')) { heat += 1; near(s, roomOf(s, 'ae_pae')).forEach(o => occ(o).forEach(id => bump(id, 2))); }
    if (live('pi_ploy')) { heat -= 2; near(s, roomOf(s, 'pi_ploy')).forEach(o => occ(o).forEach(id => bump(id, -2))); }
    if (live('kru_pleng')) pp += 2;
    if (has(s, 'overcharge_utilities')) heat += 3;
    if (has(s, 'rooftop_stage_lights') && seasonIs(s, 'crackdown')) heat += 1;
    heat -= (seasonIs(s, 'crackdown') ? 1 : B.dailyCool || 0) + (has(s, 'rooftop_xmas_tree') ? 1 : 0);
    heat = heatUp(s, heat);
    s.peace = clamp(s.peace + 3 - pain / 2);
    s.heat = clamp(s.heat + (s.charm === 'talisman' && heat > 0 ? Math.ceil(heat / 2) : heat));
    const som = roomOf(s, 'lung_somchai');
    if (som) for (const n of near(s, som)) for (const id of occ(n)) { if (!info(s, id).known) { info(s, id).known = true; s.news.push('ลุงสมชายแอบเฉลย: ' + T[id].name + T[id].secret); } }
    for (const k of comboPairs(s)) {
      const d = k.effect.daily;
      if (d) {
        if ((d.peace || 0) > 0) pp += d.peace; else s.peace = clamp(s.peace + (d.peace || 0));
        s.heat = clamp(s.heat + (d.heat || 0));
        for (const [id, value] of Object.entries(d.mood || {})) if (roomOf(s, id)) info(s, id).mood = clamp(info(s, id).mood + value);
      }
      const once = k.effect.once;
      if (once && found(s, k.id)) {
        s.cash += once.cash || 0; s.peace = clamp(s.peace + (once.peace || 0)); s.heat = clamp(s.heat + (once.heat || 0));
        for (const [id, value] of Object.entries(once.mood || {})) if (roomOf(s, id)) info(s, id).mood = clamp(info(s, id).mood + value);
        if (once.revealOne) { const hidden = resIds(s).filter(id => !info(s, id).known); if (hidden.length) { const id = pick(s, hidden); info(s, id).known = true; s.news.push(T[id].name + T[id].secret); } }
        s.news.push('คอมโบลับ: ' + k.name);
      }
    }
    const peaceCap = LP.passivePeaceCap + (has(s, 'rooftop') ? 2 : 0);
    s.peace = clamp(s.peace + (s.tutorial ? pp : Math.min(pp, peaceCap)));
    if (!s.tutorial) longNight(s);
    const sting = !s.tutorial && comboPairs(s).find(k => k.effect.evict);
    if (sting && [sting.a, sting.b].every(id => info(s, id).joined < s.day)) {
      const id = sting[sting.effect.evict], r = roomOf(s, id); leave(s, id, 'sting'); r.broken = sting.effect.breakDays + 1;
      info(s, id).known = info(s, sting.a).known = true; s.cash += sting.effect.cash; s.heat = clamp(s.heat + sting.effect.heat); found(s, sting.id); queue(s, 'chat_11_sting_operation'); s.news.push(sting.name + ' ได้เงินนำจับ ' + sting.effect.cash);
    }
    if (!s.tutorial) for (const id of resIds(s)) { if (!roomOf(s, id)) continue; if (info(s, id).mood <= 0) leave(s, id, 'mad'); else if (T[id].group === 'A' && s.peace < 25 && rand(s) < .5 && !info(s, id).loyal) leave(s, id, 'calm'); }
    // สงบเหลือ 0: คนที่อารมณ์แย่ที่สุดย้ายออกทุกคืนจนกว่าความสงบจะกลับขึ้นมา
    if (!s.tutorial && (zero || s.peace <= 0) && active(s).length) leave(s, resIds(s).sort((a, b) => info(s, a).mood - info(s, b).mood)[0], 'zero');
    for (const r of s.rooms) if (r.broken) r.broken--;
    if (!s.tutorial) s.negCashDays = s.cash < 0 ? (s.negCashDays || 0) + 1 : 0;
    safe(s); if (s.tutorial && s.day >= TUT_DAYS) { s.phase = 'tutdone'; return ok(); }
    if (s.heat >= 100) return finish(s, 'police');
    if (!s.tutorial && ((s.utilUnpaidWeeks || 0) >= 2 || (s.negCashDays || 0) >= 14)) return finish(s, 'bankrupt');
    // ครบสัปดาห์: ค่าปรับเริ่มนับใหม่ เพ่งเล็งเย็นลง (ไม่มีหนี้ให้จ่ายแล้ว) อยู่รอดครบ B.days วันชนะ
    if (s.day % 7 === 0) {
      const cool = s.day <= B.days ? B.weeklyCool : LP.endlessHeatWeeklyDecay;
      s.weekFines = 0; s.heat = clamp(s.heat - cool);
      if (!s.endless) { s.stats.paid = s.day / 7; if (s.day >= B.days) return finish(s, 'win'); s.news.push('ผ่านสัปดาห์ที่ ' + s.day / 7 + ' แล้ว เพ่งเล็งลดลง ' + cool); }
      else s.news.push('ผ่านสัปดาห์ที่ ' + s.day / 7 + ' แล้ว เพ่งเล็งลดลง ' + cool);
    }
    if (s.day === ORACLE_DAYS && !has(s, 'oracle_stall_upgrade')) s.news.push('อาจารย์หมอดูเก็บโต๊ะไปแล้ว สร้างโต๊ะประจำเพื่อเชิญกลับมา');
    s.day++; morning(s); if (s.day % 7 === 4) notice(s); return ok();
  }
  // V1.3 ตอนนอน: คนเยอะเสียงจอแจ ฤดูกาล ของพัง นับวันอยู่หอ (V1.4 ดาดฟ้าลดความอึดอัดลง 2 หน่วย)
  const crowdDrag = (n, rooftop = false) => { const d = Math.floor(Math.max(0, n - LP.crowdingStart) / LP.crowdingStep) * LP.crowdingPeacePerStep || 0; return rooftop && d < 0 ? Math.min(0, d + 2) : d; };
  function longNight(s) {
    if (s.day > 3) {
      const d = crowdDrag(active(s).length, has(s, 'rooftop')); if (d) { s.peace = clamp(s.peace + d); s.news.push(l13(L13.nightSummary?.crowding, { n: d }) || 'คนเยอะเสียงจอแจ: สงบ ' + d); }
      for (const id of resIds(s)) (s.tenantDays ||= {})[id] = (s.tenantDays[id] || 0) + 1;
    }
    if (seasonIs(s, 'heatwave')) { for (const id of resIds(s)) info(s, id).mood = clamp(info(s, id).mood - 2); s.news.push(l13(L13.nightSummary?.heatwave) || 'อากาศร้อน: อารมณ์ทุกคน -2'); }
    if (seasonIs(s, 'monsoon')) { s.peace = clamp(s.peace - 2); s.news.push(l13(L13.nightSummary?.monsoon) || 'น้ำขังหน้าหอ: สงบ -2'); }
    if (seasonIs(s, 'festival')) { s.peace = clamp(s.peace - 3); s.news.push(l13(L13.nightSummary?.festival) || 'เสียงเทศกาล: สงบ -3'); }
    outageNight(s);
  }
  // ประกาศหอ: ป้ายบอร์ดหน้าตึก สุ่มหนึ่งเรื่องทุกวันที่ 4 ของสัปดาห์
  const NOTICES = [
    { id: 'water', text: 'การประปาตัดน้ำทั้งซอย ลูกบ้านหงุดหงิด', peace: -8 },
    { id: 'blackout', text: 'หม้อแปลงหน้าหอระเบิด จ่ายค่าช่างไฟ ฿300', peace: -4, cash: -300 },
    { id: 'inspect', text: 'เทศกิจเดินตรวจซอย เพ่งเล็งขึ้นนิดหน่อย', heat: 6 },
    { id: 'fair', text: 'งานวัดหน้าซอย ปล่อยเช่าที่จอดรถได้ ฿500', cash: 500 },
    { id: 'quiet', text: 'ฝนตกทั้งวัน ทุกคนนอนอยู่ห้อง หอสงบผิดปกติ', peace: 6 },
    { id: 'cleanup', text: 'นัดล้างหอใหญ่ ลูกบ้านช่วยกัน อารมณ์ดีขึ้น', mood: 2 },
  ];
  function notice(s) {
    const n = pick(s, NOTICES); s.notice = { day: s.day, id: n.id, text: n.text };
    if (n.peace) s.peace = clamp(s.peace + n.peace); if (n.heat) s.heat = clamp(s.heat + n.heat);
    if (n.cash) s.cash = Math.max(0, s.cash + n.cash);
    if (n.mood) for (const id of resIds(s)) info(s, id).mood = clamp(info(s, id).mood + n.mood);
    s.news.unshift('ประกาศหอ: ' + n.text);
  }
  // เซฟเก่า (v2-v5 -> v6 เติมห้องปีกใหม่ปิดไว้): เติมช่องที่ขาดและแปลงผัง 10 ห้อง -> 15 ห้องอย่างปลอดภัย
  function migrate(s) {
    if (!s || typeof s !== 'object' || !(s.saveVersion >= 2) || s.saveVersion > SAVE_VERSION) return s;
    const wasLegacy = s.saveVersion < 5;
    const base = { followUps: [], owed: [], pageRisk: 0, fuSeq: 0, arcs: {}, rel: {}, taleDay: -99, evicted: false, building: [], queue: [], visitor: null, bill: null, cut: null, vcool: {}, endless: false, weekFines: 0, people: {}, gone: [], applicants: [], seen: [], news: [], chat: [], incidents: [], notice: null, result: null, lastUtilHint: null, justUnlocked404: null };
    for (const k in base) if (s[k] === undefined) s[k] = base[k];
    s.stats = { fines: 0, stirs: 0, combos: [], rent: 0, paid: 0, visitors: 0, moves: 0, ...s.stats };
    // เซฟเก่า v4 คงห้อง 404 อยู่ช่องกลาง (pos404 = 2) เสมอ
    if (![1, 2, 3].includes(s.pos404)) s.pos404 = 2;
    if (wasLegacy && Array.isArray(s.building)) {
      // เคยซื้อ 404 เดิม -> ปลดทั้งชั้น 4 ฟรีพร้อมเปิดห้อง 404
      if (s.building.includes('attic_404')) {
        if (!s.building.includes('floor_4')) s.building.push('floor_4');
        s.open404 = true;
      }
      // เคยซื้อชุดรวมตู้พัสดุ+ป้อมยามเดิม -> ได้ครบทั้งคู่
      if (s.building.includes('parcel_booth') && !s.building.includes('guard_booth')) s.building.push('guard_booth');
    }
    if (typeof s.open404 !== 'boolean') s.open404 = Array.isArray(s.building) && s.building.includes('attic_404');
    if (s.unlock404Day === undefined) s.unlock404Day = null;
    const targetRooms = GRIDS[s.pos404].rooms;
    if (Array.isArray(s.rooms)) {
      for (const r of s.rooms) {
        if (r && typeof r === 'object') r.furn = { ...emptyFurn(), ...(r.furn || {}) };
      }
      for (const r of targetRooms) if (!s.rooms.some(x => x.id === r.id)) s.rooms.push({ id: r.id, tenantId: null, upgrades: [], furn: emptyFurn(), broken: 0 });
      s.rooms.sort((a, b) => targetRooms.findIndex(r => r.id === a.id) - targetRooms.findIndex(r => r.id === b.id));
      for (const r of s.rooms) if (r && typeof r === 'object') { // ห้องรวมที่ข้อมูลไม่ตรงกันให้แยกกลับ
        if (r.big != null && s.rooms.find(x => x?.id === r.big)?.part !== r.id) delete r.big;
        if (r.part != null && s.rooms.find(x => x?.id === r.part)?.big !== r.id) delete r.part;
      }
    }
    migrateSaveV13(s);
    if (s.tut !== undefined) delete s.tut; // เซฟรุ่น 3 เดิมมี tut:{oracle} ของบทสอนแบบซ้อนเกมจริง: ตัดทิ้ง เล่นต่อเป็นเกมจริงตามเดิม
    s.saveVersion = SAVE_VERSION; return s;
  }
  // V1.3: ฟิลด์เล่นยาว เติมค่าเริ่มต้นให้เซฟเก่า/รหัสคัดลอกเก่า (ไม่เปลี่ยน SAVE_VERSION)
  function migrateSaveV13(s) {
    if (!s || typeof s !== 'object') return s;
    const ob = x => x && typeof x === 'object' && !Array.isArray(x), num = (x, d) => Number.isFinite(x) ? x : d;
    if (!(ob(s.outage) && OUTAGES[s.outage.id] && Number.isFinite(s.outage.daysLeft))) s.outage = null;
    if (!(ob(s.season) && SEASONS[s.season.id] && Number.isFinite(s.season.daysLeft))) s.season = null;
    const oldSave = !ob(s.tenantDays); if (oldSave) s.tenantDays = {};
    if (!ob(s.leaseCooldown)) s.leaseCooldown = {};
    s.lastOutageDay = num(s.lastOutageDay, 0); s.lastGraduationDay = num(s.lastGraduationDay, 0);
    s.lastBlameShiftDay = num(s.lastBlameShiftDay, -99); s.lastHighPeaceVisitorDay = num(s.lastHighPeaceVisitorDay, -99);
    s.utilUnpaidWeeks = num(s.utilUnpaidWeeks, 0); s.negCashDays = num(s.negCashDays, 0);
    if (s.lastSeasonId !== undefined && !SEASONS[s.lastSeasonId]) delete s.lastSeasonId;
    if (!(ob(s.graduation) && T[s.graduation.id])) s.graduation = null;
    const day = num(s.day, 1);
    if (oldSave) for (const r of s.rooms || []) for (const id of [r?.tenantId, r?.partnerId]) if (id && T[id]) s.tenantDays[id] = Math.min(day, 10);
    setDefOff(s); return s;
  }
  function finish(s, result) { s.phase = 'over'; s.result = result; return ok({ result }); }
  // ปลดหนี้แล้วเล่นต่อได้ไม่จำกัด จบได้ทางเดียวคือโดนตำรวจปิด
  function goEndless(s) {
    if (s.phase !== 'over' || s.result !== 'win') return no('ยังเล่นต่อไม่ได้');
    s.endless = true; s.result = null; s.utilUnpaidWeeks = 0; s.negCashDays = 0; s.day++; s.news = []; morning(s); return ok();
  }
  // ฉายาใบสรุป: เงื่อนไขตาม reportCardTitles ไล่จากบนลงล่าง อันแรกที่ผ่านได้ไป
  function titleStats(s) {
    const st = s.stats, housed = Object.keys(s.people).filter(id => s.people[id].joined);
    const act = resIds(s);
    const avgMood = act.length ? act.reduce((sum, id) => sum + (info(s, id).mood || 0), 0) / act.length : 0;
    const luxuryRooms = s.rooms.filter(r => isOpen(s, r.id) && roomGrade(r) >= 2).length;
    return { finesCollected: st.fineCash || 0, stirCount: st.stirs, avgPeace: st.peaceDays ? st.peaceSum / st.peaceDays : s.peace, heatMax: Math.max(st.heatMax || 0, s.heat),
      shadyTenantsHoused: resIds(s).filter(id => T[id]?.group === 'C').length, combosUnlocked: st.combos.length, hasGhost404: housed.includes('ghost_404'),
      luxuryRooms, avgMood, moveCount: st.moves || 0 };
  }
  const TITLE_RULES = {
    title_gossip_mogul: x => x.finesCollected >= 6000 && x.stirCount >= 5,
    title_saint_landlord: x => x.avgPeace >= 75 && x.heatMax < 40,
    title_shady_kingpin: x => x.shadyTenantsHoused >= 3,
    title_ghost_whisperer: x => x.combosUnlocked >= 3 && x.hasGhost404,
    title_five_star_dorm: x => x.luxuryRooms >= 3 && x.avgMood >= 70,
    title_room_shuffler: x => x.moveCount >= 3,
  };
  function reportTitle(s) {
    const ts = events.reportCardTitles || [], x = titleStats(s);
    return ['title_ghost_whisperer', 'title_five_star_dorm', 'title_gossip_mogul', 'title_saint_landlord', 'title_shady_kingpin', 'title_room_shuffler'].map(id => ts.find(t => t.id === id)).find(t => t && TITLE_RULES[t.id](x)) || ts.find(t => t.condition === 'default') || ts[ts.length - 1] || null;
  }
  function load(raw) {
    try {
      const s = migrate(JSON.parse(raw)), n = x => Number.isFinite(x), id = x => T[x] !== undefined;
      const expectedRooms = [1, 2, 3].includes(s?.pos404) ? GRIDS[s.pos404].rooms : null;
      const validFurn = fn => fn && typeof fn === 'object' && !Array.isArray(fn) && FURN_SLOTS.every(k => fn[k] === null || !!F[fn[k]]);
      const valid = !!expectedRooms && s.saveVersion === SAVE_VERSION && typeof s.open404 === 'boolean' && (s.unlock404Day === null || Number.isInteger(s.unlock404Day) && s.unlock404Day >= 1)
        && ['cash', 'peace', 'heat', 'day', 'seed', 'weekFines'].every(k => n(s[k])) && s.day >= 1 && (s.endless || s.day <= B.days) && ['morning', 'evening', 'over', 'tutdone'].includes(s.phase) && (s.phase !== 'tutdone' || !!s.tutorial) && typeof s.dormName === 'string'
        && s.rooms.length === expectedRooms.length && s.rooms.every((r, i) => r.id === expectedRooms[i].id && (r.tenantId === null || id(r.tenantId)) && (r.partnerId == null || id(r.partnerId) && !!r.tenantId && r.partnerId !== r.tenantId && !s.rooms.some(o => o !== r && (o.tenantId === r.partnerId || o.partnerId === r.partnerId))) && Number.isInteger(r.broken) && r.broken >= 0 && Array.isArray(r.upgrades) && r.upgrades.every(u => U[u]) && validFurn(r.furn))
        && Array.isArray(s.building) && s.building.every(u => U[u]) && Array.isArray(s.queue) && s.queue.every(q => S[q]) && (s.visitor === null || V[s.visitor]) && (s.bill === null || !!s.bill && !!billOf(s.bill.id) && n(s.bill.cost) && s.bill.cost >= 0) && (s.cut === null || !!s.cut && ['power', 'water'].includes(s.cut.kind) && n(s.cut.owed) && s.cut.owed >= 0) && s.vcool && typeof s.vcool === 'object'
        && s.applicants.every(id) && s.gone.every(id) && Array.isArray(s.seen) && s.incidents.every(x => id(x.source) && id(x.victim) && (!x.tpl || S[x.tpl])) && Array.isArray(s.chat) && s.chat.every(c => c.from === 'me' || c.from === 'oracle' || id(c.from)) && Array.isArray(s.news) && s.people && Object.keys(s.people).every(id) && s.stats && Array.isArray(s.stats.combos)
        && Number.isInteger(s.fuSeq) && s.fuSeq >= 0 && n(s.pageRisk) && s.pageRisk >= 0 && s.pageRisk <= 1
        && Array.isArray(s.owed) && s.owed.every(o => o && Number.isInteger(o.id) && id(o.tenant) && n(o.amount) && o.amount > 0 && n(o.since) && Number.isInteger(o.nag))
        && Array.isArray(s.followUps) && s.followUps.every(f => f && Number.isInteger(f.id) && id(f.tenant) && ['owed', 'selfPay', 'social'].includes(f.kind) && n(f.due) && Number.isInteger(f.late) && (f.kind !== 'selfPay' || n(f.amount))
          && (f.kind !== 'social' || SOC.includes(f.act) && !!FU?.[f.act]?.outcomes?.[f.out] && id(f.src) && id(f.vic) && typeof f.sum === 'boolean'))
        && s.arcs && typeof s.arcs === 'object' && Object.entries(s.arcs).every(([k, v]) => id(k) && v && Number.isInteger(v.ep) && v.ep >= 0) && n(s.taleDay)
        && s.rel && typeof s.rel === 'object' && Object.entries(s.rel).every(([k, v]) => v && Number.isInteger(v.ep) && v.ep >= 0 && (!ST || REL[k] && !!RT[v.type]))
        && typeof s.evicted === 'boolean' && s.incidents.every(x => !x.kind || x.kind === 'story' && typeof x.sid === 'string' && Number.isInteger(x.ep) && (!ST || !!storyEp(x)) && (!x.done || Number.isInteger(x.pick)) || x.kind === 'fu' && Number.isInteger(x.fu) && (x.sub === 'social' ? SOC.includes(x.act) && !!FU?.[x.act]?.outcomes?.[x.out] : n(x.amount) && (x.sub === undefined || x.sub === 'threat')));
      return valid ? s : null;
    } catch { return null; }
  }
  const gradLine = s => { const g = s.graduation; if (!g) return ''; const ex = L13.graduation?.extraLines || []; return l13(L13.graduationByTenant?.[g.id]) || l13(ex[(s.day + g.room.length) % (ex.length || 1)]); };
  return { gradLine, T, U, F, FURN_META, FURN_SLOTS, CHAR, B, V, S, arc: effArc, LEFT, ST, TR, ARC, REL, RT, storyEp, storyFx, storyAvail, respondStory, storyCase, storyDue, relOf, relsOf, money, FU, FR, traitOf, canFine, fineOut, respondFollow, followFx, FU_ACTS, THREAT, threatFx, SOC, socOn, socialOut, socialSummary, pickReply, asksFor, combos: adjacency.combos, neighbors, layout, layoutOf, neighborsOf, roomsForPos, newGame, newTutorial, TUT_DAYS, waves, received, comboPairs, ask, accept, evictCost, evict, buy, buyFurn, buyB, stopOvercharge, buildCost, engDiscount, mergeTargets, mergeRooms, mergeRefund, MERGE_COST, MERGE_RENT, roomGradeScore, roomGrade, poorRoomWarning, moveCost, moveTenant, cohabOffers, cohabMove, occ, resIds, utilHint, oraclePeek, oracleCharm, oracleOpen, isOpen, has, peep, blame, toEvening, effects, respond, visitorEffects, visitorAvailable, visitorLine, answerVisitor, endDay, goEndless, reportTitle, titleStats, TITLE_RULES, rentOf, dayRent, rentToday, BILL, billOf, billFx, payBill, UT, UL, TL: tutorialLines, utilCost, utilCut, utilDue, restoreCost, restoreUtil, load, roomOf, room, active, info, LP, SEASONS, OUTAGES, HPV, migrateSaveV13, repairOutage, outageName, graduate, blameWait, crowdDrag };
}
