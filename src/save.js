// ระบบย้ายเซฟข้ามเครื่อง (RR2. แบบบีบอัดสั้น + รองรับ RR1. เดิม 100%) และตรวจจับการแก้เซฟ
// (แบบ 1: ปฏิเสธการนำเข้าที่ถูกแก้ / เซฟในเครื่องที่ถูกแก้ยังเล่นต่อได้แต่ติดป้าย)
// ทำงานแบบ synchronous ทั้งในเบราว์เซอร์ (รวม iOS Safari / HTTP / file://) และ Node.js โดยไม่ต้องพึ่งไลบรารีภายนอก

export const SAVE_CODE_PREFIX = 'RR2.';
export const LEGACY_SAVE_CODE_PREFIX = 'RR1.';
export const TAMPER_BADGE = 'ปรับแต่งเซฟ';
export const IMPORT_ERROR = 'รหัสเซฟไม่ถูกต้องหรือถูกแก้ไข นำเข้าไม่ได้';
export const IMPORT_ERROR_URL = 'นี่คือลิงก์เว็บ ไม่ใช่รหัสเซฟ · กลับไปเปิดเกมในแอปเดิมแล้วกด "ตั้งค่า → คัดลอกรหัส / บันทึกไฟล์เซฟ"';
export const IMPORT_ERROR_TRUNCATED = 'รหัสเซฟไม่ครบ (อาจโดนแชตหรือคลิปบอร์ดตัดท้ายขาด) · แนะนำให้กด "บันทึกเป็นไฟล์เซฟ" แล้วโหลดจากไฟล์แทน';

const PEPPER = 'RR::NosyLandlord::v073::integrity#7a9f';
const TARGET_RR2_LEN = 1350;
const MAX_DECOMPRESS_BYTES = 262144;
const HDR_RAW = 0x20;
const HDR_LZ = 0x21;
const enc = new TextEncoder();
const dec = new TextDecoder('utf-8', { fatal: true });

// ตารางรหัสมาตรฐานแบบ append-only (ห้ามสลับลำดับเดิม เพื่อให้รหัส RR2. เก่าถอดได้เสมอ; รหัสใหม่ที่ไม่อยู่ในตารางจะเก็บเป็นข้อความตรงๆ)
const STATIC_DICT = [
  'aj_kong', 'beam', 'boss_k', 'chang_tum', 'chef_toon', 'dj_kong', 'dr_ton', 'ek', 'ghost_404', 'ja_khem',
  'jon', 'lung_sak', 'lung_somchai', 'madam_chaba', 'mind', 'moo', 'noey', 'noo_na', 'nuch', 'oat',
  'pa_somsri', 'pa_toi', 'pam', 'pang', 'prae', 'sia_peng', 'tim', 'tonkla',
  'attic_404', 'blame_shift_skill', 'burner_account', 'cctv_hallway', 'coin_washer', 'floor_3', 'floor_4', 'floor_5',
  'free_ghost_mode', 'ghost_ward', 'guard_booth', 'luxury_room', 'oracle_stall_upgrade', 'overcharge_utilities',
  'parcel_booth', 'peephole_glass', 'secondhand_ac', 'sound1', 'sound2', 'steel_lock', 'vent',
  'ac_inverter_ch', 'ac_standard', 'bed_cat_condo', 'bed_luxury', 'bed_wood', 'decor_shrine',
  'desk_gaming', 'desk_luxury', 'desk_wood', 'wall_cozy', 'wall_luxury',
  'chat_01_ceiling_war', 'chat_02_2am_somtum', 'chat_03_parcel_missing', 'chat_04_ek_calls_191',
  'chat_05_beam_rage_stream', 'chat_06_dj_friday_party', 'chat_07_pam_ac_broken', 'chat_08_noey_secret_cats',
  'chat_09_plara_cat_heist', 'chat_10_boss_k_scam_calls', 'chat_11_sting_operation', 'chat_12_oat_loan_sharks',
  'chat_13_nuch_chemical_fumes', 'chat_14_ghost_404_chill', 'chat_15_ghost_hunt_viral', 'chat_16_free_ghost_ac',
  'chat_17_aj_kong_3am_chant', 'chat_18_prae_luxury_complaint', 'chat_19_somchai_peephole', 'chat_20_utility_bill_riot',
  'chat_21_coin_washer_war', 'chat_22_cctv_busted', 'chat_23_burner_account_drama', 'chat_24_blame_shift_mastery',
  'chat_25_floor3_grand_opening', 'chat_26_attic_404_unlock', 'chat_27_oracle_vs_ajkong_chat', 'chat_28_debt_free_party',
  'chat_29_guard_booth_installed', 'chat_30_guard_blocks_visitor', 'chat_31_room_swap_drama', 'chat_32_cat_club',
  'chat_33_live_parcel_chaos', 'chat_34_herbal_shrine', 'chat_35_tum_ac_fix', 'chat_36_somsri_meter_alliance',
  'aj_kong_fans', 'coach_ken', 'exorcist', 'exposer_page', 'ghost_youtuber', 'hia_chai_check', 'hia_chai_final',
  'inspector_lobby', 'jae_pook', 'khun_rin', 'loan_shark', 'lung_chai', 'mookata', 'pa_muay', 'phi_jack',
  'police', 'prae_bodyguard', 'rider_pub', 'utility_shock',
  'cat_club', 'ceiling_war', 'fish_case', 'free_ghost_ac', 'ghost_hunt', 'herbal_shrine', 'jon_lada_duet',
  'live_parcel_chaos', 'moo_khem_standoff', 'moo_prae_tail', 'pang_kong_meditation', 'peephole_spy',
  'somsri_meter_alliance', 'sting', 'tim_somchai_radar', 'tonkla_kong_story', 'tonkla_lada_novel', 'toon_ton_meal', 'tum_ac_fix',
  'beam_jon', 'khem_boss', 'kong_lada', 'kong_prae', 'lada_tonkla', 'oat_nuch', 'pam_tim', 'som_moo', 'toi_noey', 'ton_pang', 'toon_mind',
  'title_survivor', 'title_shady_kingpin', 'title_saint_landlord', 'title_gossip_mogul',
  'title_ghost_whisperer', 'title_five_star_dorm', 'title_room_shuffler',
  'me', 'oracle', 'morning', 'evening', 'over', 'tutdone', 'win', 'debt',
  'friend', 'rival', 'crush', 'couple', 'mad', 'calm', 'zero', 'evict',
  'nong_cha', 'somsri_cha', 'doubt',
];
const STATIC_MAP = new Map(STATIC_DICT.map((s, i) => [s, i]));
const STAT_BASE_KEYS = ['fines', 'stirs', 'rent', 'paid', 'visitors', 'moves'];
const STAT_OPT_KEYS = ['fineCash', 'bills', 'billsSkipped', 'util', 'cuts', 'tales', 'peaceSum', 'peaceDays', 'heatMax'];
const STAT_ALL_KEYS = [...STAT_BASE_KEYS, ...STAT_OPT_KEYS];
const FURN_SLOTS = ['bed', 'ac', 'desk', 'decor'];

const encId = x => (typeof x === 'string' && STATIC_MAP.has(x) ? STATIC_MAP.get(x) : x);
const decId = x => (typeof x === 'number' && Number.isInteger(x) && x >= 0 && x < STATIC_DICT.length ? STATIC_DICT[x] : x);

// ลายเซ็นตรวจสอบ 64 บิต (16 ตัวเลขฐาน 16) เปลี่ยนแม้แต่ตัวเดียวผลลัพธ์จะไม่ตรงทันที
export function signPayload(tag, text) {
  const bytes = enc.encode(PEPPER + '|' + tag + '|' + text);
  let h1 = 0x811c9dc5 >>> 0;
  let h2 = 0x01000193 >>> 0;
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    h1 = Math.imul(h1 ^ b, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ ((b + i) & 0xff), 0x85ebca6b) >>> 0;
    h1 = ((h1 << 13) | (h1 >>> 19)) >>> 0;
    h2 = ((h2 << 15) | (h2 >>> 17)) >>> 0;
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 0x85ebca6b) >>> 0;
  h1 = Math.imul(h1 ^ (h1 >>> 13), 0xc2b2ae35) >>> 0;
  h1 = (h1 ^ (h1 >>> 16)) >>> 0;
  h2 = Math.imul(h2 ^ (h2 >>> 16), 0x27d4eb2f) >>> 0;
  h2 = Math.imul(h2 ^ (h2 >>> 13), 0x165667b1) >>> 0;
  h2 = (h2 ^ (h2 >>> 16)) >>> 0;
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
}

function bytesToB64Url(bytes) {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, Math.min(bytes.length, i + chunk)));
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64UrlToBytes(b64, tolerant = false) {
  const clean = String(b64 ?? '').replace(/\s+/g, '');
  if (!clean || !/^[A-Za-z0-9_-]+$/.test(clean)) return null;
  let usable = clean;
  if (usable.length % 4 === 1) {
    if (!tolerant) return null;
    usable = usable.slice(0, -1);
    if (!usable) return null;
  }
  const pad = usable.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((usable.length + 3) % 4);
  let bin;
  try { bin = atob(pad); } catch { return null; }
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function toB64Url(str) {
  return bytesToB64Url(enc.encode(str));
}

function fromB64Url(b64) {
  const bytes = b64UrlToBytes(b64, false);
  if (!bytes) return null;
  return dec.decode(bytes);
}

// เข้ารหัสตัวอักษรไทย (U+0E01..U+0E7F รวม ฿) เป็น 1 ไบต์แทน 3 ไบต์ UTF-8 และคง Unicode อื่นครบ 100%
function encodeThaiBytes(str) {
  const out = [];
  for (let i = 0; i < str.length; i++) {
    const cp = str.codePointAt(i);
    if (cp > 0xffff) i++;
    if (cp < 0x7f) {
      out.push(cp);
    } else if (cp >= 0x0e01 && cp <= 0x0e7f) {
      out.push(0x80 + (cp - 0x0e00));
    } else {
      const b = enc.encode(String.fromCodePoint(cp));
      out.push(0x7f, b.length);
      for (let k = 0; k < b.length; k++) out.push(b[k]);
    }
  }
  return out;
}

function decodeThaiBytes(bytes, start, len) {
  let out = '';
  const end = start + len;
  for (let i = start; i < end; i++) {
    const b = bytes[i];
    if (b < 0x7f) {
      out += String.fromCharCode(b);
    } else if (b >= 0x81) {
      out += String.fromCharCode(0x0e00 + (b - 0x80));
    } else if (b === 0x7f) {
      if (i + 1 >= end) throw new Error('bad esc');
      const l = bytes[++i];
      if (!l || i + l >= end + 1) throw new Error('bad esc len');
      out += dec.decode(bytes.subarray(i + 1, i + 1 + l));
      i += l;
    } else {
      throw new Error('bad byte');
    }
  }
  return out;
}

// เข้ารหัสโครงสร้างไบนารีขนาดจิ๋ว (รองรับ null/bool/int/float/string/array/object ครบถ้วน)
function writeVarint(out, n) {
  let v = n;
  do {
    let b = v % 128;
    v = Math.floor(v / 128);
    if (v > 0) b |= 0x80;
    out.push(b);
  } while (v > 0);
}

function binEncode(val) {
  const out = [];
  const f64Buf = new ArrayBuffer(8);
  const f64View = new DataView(f64Buf);
  const f64U8 = new Uint8Array(f64Buf);
  const encStr = s => {
    const b = encodeThaiBytes(s);
    if (b.length <= 31) out.push(0xa0 | b.length);
    else { out.push(0xc6); writeVarint(out, b.length); }
    for (let i = 0; i < b.length; i++) out.push(b[i]);
  };
  const walk = v => {
    if (v === null || v === undefined) { out.push(0xc0); return; }
    if (v === false) { out.push(0xc1); return; }
    if (v === true) { out.push(0xc2); return; }
    if (typeof v === 'number') {
      if (Number.isInteger(v) && Math.abs(v) <= 0x1fffffffffffff) {
        if (v >= 0 && v <= 127) out.push(v);
        else if (v > 127) { out.push(0xc3); writeVarint(out, v); }
        else { out.push(0xc4); writeVarint(out, -v); }
      } else {
        out.push(0xc5);
        f64View.setFloat64(0, v, false);
        for (let i = 0; i < 8; i++) out.push(f64U8[i]);
      }
      return;
    }
    if (typeof v === 'string') { encStr(v); return; }
    if (Array.isArray(v)) {
      if (v.length <= 15) out.push(0x80 | v.length);
      else { out.push(0xc7); writeVarint(out, v.length); }
      for (let i = 0; i < v.length; i++) walk(v[i]);
      return;
    }
    const entries = Object.entries(v).filter(([, x]) => x !== undefined);
    if (entries.length <= 15) out.push(0x90 | entries.length);
    else { out.push(0xc8); writeVarint(out, entries.length); }
    for (const [k, x] of entries) { encStr(k); walk(x); }
  };
  walk(val);
  return new Uint8Array(out);
}

function binDecode(bytes) {
  let p = 0;
  const f64Buf = new ArrayBuffer(8);
  const f64View = new DataView(f64Buf);
  const f64U8 = new Uint8Array(f64Buf);
  const readVarint = () => {
    let val = 0, mult = 1;
    while (p < bytes.length) {
      const b = bytes[p++];
      val += (b & 0x7f) * mult;
      if (!(b & 0x80)) return val;
      mult *= 128;
      if (mult > 0x20000000000000) throw new Error('varint');
    }
    throw new Error('eof');
  };
  const readStr = len => {
    if (len < 0 || p + len > bytes.length) throw new Error('eof');
    const s = decodeThaiBytes(bytes, p, len);
    p += len;
    return s;
  };
  const walk = depth => {
    if (depth > 20 || p >= bytes.length) throw new Error('depth/eof');
    const t = bytes[p++];
    if (t <= 0x7f) return t;
    if (t >= 0x80 && t <= 0x8f) {
      const n = t & 0xf, a = new Array(n);
      for (let i = 0; i < n; i++) a[i] = walk(depth + 1);
      return a;
    }
    if (t >= 0x90 && t <= 0x9f) {
      const n = t & 0xf, o = {};
      for (let i = 0; i < n; i++) {
        const k = walk(depth + 1);
        if (typeof k !== 'string') throw new Error('key');
        o[k] = walk(depth + 1);
      }
      return o;
    }
    if (t >= 0xa0 && t <= 0xbf) return readStr(t & 0x1f);
    if (t === 0xc0) return null;
    if (t === 0xc1) return false;
    if (t === 0xc2) return true;
    if (t === 0xc3) return readVarint();
    if (t === 0xc4) return -readVarint();
    if (t === 0xc5) {
      if (p + 8 > bytes.length) throw new Error('eof');
      for (let i = 0; i < 8; i++) f64U8[i] = bytes[p++];
      return f64View.getFloat64(0, false);
    }
    if (t === 0xc6) return readStr(readVarint());
    if (t === 0xc7) {
      const n = readVarint();
      if (n > 8192) throw new Error('arr');
      const a = new Array(n);
      for (let i = 0; i < n; i++) a[i] = walk(depth + 1);
      return a;
    }
    if (t === 0xc8) {
      const n = readVarint();
      if (n > 4096) throw new Error('obj');
      const o = {};
      for (let i = 0; i < n; i++) {
        const k = walk(depth + 1);
        if (typeof k !== 'string') throw new Error('key');
        o[k] = walk(depth + 1);
      }
      return o;
    }
    throw new Error('tag');
  };
  const res = walk(0);
  if (p !== bytes.length) throw new Error('trailing');
  return res;
}

// บีบอัด LZSS แบบ pure JS (หน้าต่าง 4095 ไบต์ ความยาวซ้ำ 3..18 ไบต์) ทำงาน synchronous ไม่พึ่งไลบรารีภายนอก
function lzCompress(src) {
  const out = [];
  const n = src.length;
  writeVarint(out, n);
  const head = new Int32Array(65536).fill(-1);
  const prev = new Int32Array(n).fill(-1);
  const hash3 = p => (((src[p] << 8) ^ (src[p + 1] << 4) ^ src[p + 2]) & 0xffff);
  const insert = p => {
    if (p + 2 >= n) return;
    const h = hash3(p);
    prev[p] = head[h];
    head[h] = p;
  };
  let i = 0;
  while (i < n) {
    const flagPos = out.length;
    out.push(0);
    let flags = 0;
    for (let bit = 0; bit < 8 && i < n; bit++) {
      let bestLen = 0, bestDist = 0;
      if (i + 2 < n) {
        let cand = head[hash3(i)], steps = 0;
        while (cand >= 0 && i - cand <= 4095 && steps++ < 96) {
          let m = 0;
          const maxM = Math.min(18, n - i);
          while (m < maxM && src[cand + m] === src[i + m]) m++;
          if (m > bestLen) { bestLen = m; bestDist = i - cand; if (m === 18) break; }
          cand = prev[cand];
        }
      }
      if (bestLen >= 3) {
        flags |= (1 << bit);
        const code = ((bestDist - 1) << 4) | (bestLen - 3);
        out.push(code & 0xff, (code >>> 8) & 0xff);
        for (let k = 0; k < bestLen; k++) insert(i + k);
        i += bestLen;
      } else {
        out.push(src[i]);
        insert(i);
        i++;
      }
    }
    out[flagPos] = flags;
  }
  return new Uint8Array(out);
}

function lzDecompress(src) {
  let p = 0, total = 0, mult = 1;
  while (p < src.length) {
    const b = src[p++];
    total += (b & 0x7f) * mult;
    if (!(b & 0x80)) break;
    mult *= 128;
    if (total > MAX_DECOMPRESS_BYTES) throw new Error('size');
  }
  if (total < 0 || total > MAX_DECOMPRESS_BYTES) throw new Error('size');
  const out = new Uint8Array(total);
  let o = 0;
  while (p < src.length && o < total) {
    const flags = src[p++];
    for (let bit = 0; bit < 8 && o < total; bit++) {
      if (flags & (1 << bit)) {
        if (p + 1 >= src.length) throw new Error('eof');
        const code = src[p++] | (src[p++] << 8);
        const dist = (code >>> 4) + 1;
        const len = (code & 0xf) + 3;
        if (dist > o || o + len > total) throw new Error('ref');
        for (let k = 0; k < len; k++) out[o] = out[o++ - dist];
      } else {
        if (p >= src.length) throw new Error('eof');
        out[o++] = src[p++];
      }
    }
  }
  if (o !== total || p !== src.length) throw new Error('len');
  return out;
}

// ย่อสถานะเกมสำหรับ RR2. (ตัดค่าเริ่มต้นที่สร้างคืนได้ และค่อยๆ ตัดเฉพาะประวัติแชต/คำทำนายเก่าที่จอไม่ได้แสดงเมื่อจำเป็น)
function compactPackageV2(s, { almanac = [], postcards = [], tampered = false, trim = 0 } = {}) {
  const core = [s.seed, s.dormName, s.day, s.cash, s.peace, s.heat];
  const kv = [];
  const put = (tag, v) => { kv.push(tag, v); };

  if (s.saveVersion !== 5 && s.saveVersion !== undefined) put(1, s.saveVersion);
  if (s.phase !== 'morning') put(2, encId(s.phase));
  if (s.pos404 !== 2 && s.pos404 !== undefined) put(3, s.pos404);
  if (s.open404) put(4, 1);
  if (s.unlock404Day != null) put(5, s.unlock404Day);
  if (s.justUnlocked404) put(6, s.justUnlocked404);
  if (!trim && s.lastUtilHint) put(7, s.lastUtilHint);

  const rm = [];
  for (const r of s.rooms || []) {
    const t = r.tenantId ? encId(r.tenantId) : null;
    const u = r.upgrades?.length ? r.upgrades.map(encId) : 0;
    const fArr = r.furn ? FURN_SLOTS.map(k => (r.furn[k] ? encId(r.furn[k]) : -1)) : null;
    const f = fArr && fArr.some(x => x !== -1) ? fArr : 0;
    const b = r.broken || 0;
    const l = r.left ? [encId(r.left.id), encId(r.left.why), r.left.day] : 0;
    const pt = r.partnerId ? encId(r.partnerId) : 0; // V.1.1 คู่แฟนกัน: คนย้ายเข้าห้องนี้ (ช่องที่ 7 ของแถว ไม่มี = ห้องเดี่ยว)
    if (t !== null || u || f || b || l || pt) {
      const idVal = /^\d+$/.test(String(r.id)) ? Number(r.id) : r.id;
      const row = [idVal, t, u, f, b, l, pt];
      while (row.length > 2 && !row[row.length - 1]) row.pop();
      rm.push(row);
    }
  }
  if (rm.length) put(8, rm);
  if (s.building?.length) put(9, s.building.map(encId));
  if (s.queue?.length) put(10, s.queue.map(encId));
  if (s.visitor) put(11, encId(s.visitor));
  if (s.visitorNote) put(12, s.visitorNote);
  if (s.bill) put(13, s.bill);
  if (s.billDay != null) put(14, s.billDay);
  if (s.billCut) put(15, s.billCut);
  if (s.cut) put(16, s.cut);
  if (s.vcool && typeof s.vcool === 'object') {
    const vc = [];
    for (const [k, v] of Object.entries(s.vcool)) if (!trim || v > s.day) vc.push(encId(k), v);
    if (vc.length) put(17, vc);
  }
  if (s.endless) put(18, 1);
  if (s.weekFines) put(19, s.weekFines);

  const appSet = new Set(s.applicants || []);
  const pp = [];
  for (const [id, p] of Object.entries(s.people || {})) {
    if (!p || typeof p !== 'object') continue;
    const flags = (p.known ? 1 : 0) | (p.loyal ? 2 : 0) | (p.poorDays === 0 ? 4 : 0);
    const row = [encId(id), p.mood, p.joined || 0, flags];
    const ex = [];
    if (p.reading && (!trim || appSet.has(id))) ex.push(1, p.reading);
    if (p.asked?.length) ex.push(2, p.asked);
    if (p.poorDays) ex.push(3, p.poorDays);
    if (p.leftDay != null) ex.push(4, p.leftDay);
    if (ex.length) row.push(ex);
    pp.push(row);
  }
  if (pp.length) put(20, pp);
  if (s.gone?.length) put(21, (trim ? [...new Set(s.gone)] : s.gone).map(encId));
  if (s.followUps?.length) put(22, s.followUps);
  if (s.owed?.length) put(23, s.owed);
  if (s.pageRisk) put(24, s.pageRisk);
  if (s.fuSeq) put(25, s.fuSeq);
  if (s.arcs && Object.keys(s.arcs).length) {
    const ar = [];
    for (const [k, v] of Object.entries(s.arcs)) ar.push(encId(k), v.ep, v.at);
    put(26, ar);
  }
  if (s.rel && Object.keys(s.rel).length) {
    const rl = [];
    for (const [k, v] of Object.entries(s.rel)) rl.push(encId(k), encId(v.type), v.ep, v.at);
    put(27, rl);
  }
  if (s.taleDay !== -99 && s.taleDay !== undefined) put(28, s.taleDay);
  if (s.applicants?.length) put(29, s.applicants.map(encId));
  if (!trim && s.notice) put(30, s.notice);
  if (s.asksLeft !== 2 && s.asksLeft !== undefined) put(31, s.asksLeft);
  if (s.askUsed !== undefined) put(32, s.askUsed);
  if (s.oracleUsed) put(33, 1);
  if (s.charm) put(34, s.charm);
  if (s.freeIgnore === false) put(35, 0);
  if (s.peeped) put(36, 1);
  if (s.blamed) put(37, 1);
  if (s.evicted) put(38, 1);
  if (s.incidents?.length && (trim < 2 || s.phase === 'evening')) put(39, s.incidents);

  let chatList = Array.isArray(s.chat) ? s.chat : [];
  if (trim >= 1) chatList = chatList.filter(c => c && c.day >= s.day - 1);
  if (trim >= 2) chatList = chatList.slice(-(s.phase === 'evening' ? 4 : 2));
  if (trim >= 3) chatList = s.phase === 'evening' ? chatList.slice(-2) : [];
  if (chatList.length) {
    put(40, chatList.map(c => (c.k != null ? [c.day, encId(c.from), c.text, c.k] : [c.day, encId(c.from), c.text])));
  }

  if (s.seen?.length) put(41, s.seen.map(encId));
  if (s.storyDay && typeof s.storyDay === 'object') {
    const sd = [];
    for (const [k, v] of Object.entries(s.storyDay)) if (!trim || s.day - v < 7) sd.push(encId(k), v);
    if (sd.length) put(42, sd);
  }
  if (s.lastShort && Object.keys(s.lastShort).length) put(43, s.lastShort);
  if (s.news?.length && (trim < 2 || (s.phase === 'morning' && trim < 4))) put(44, s.news);
  if (s.result) put(45, encId(s.result));
  if (s.tutorial) put(46, s.tutorial);
  if (s.stats && typeof s.stats === 'object') {
    const arr = STAT_ALL_KEYS.map(k => s.stats[k] || 0);
    while (arr.length && !arr[arr.length - 1]) arr.pop();
    if (arr.length) put(47, arr);
    if (s.stats.combos?.length) put(48, s.stats.combos.map(encId));
    const extraStats = {};
    for (const [k, v] of Object.entries(s.stats)) {
      if (k !== 'combos' && !STAT_ALL_KEYS.includes(k)) extraStats[k] = v;
    }
    if (Object.keys(extraStats).length) put(52, extraStats);
  }

  const cleanAlm = [...new Set((almanac || []).filter(x => typeof x === 'string'))];
  const cleanPc = [...new Set((postcards || []).filter(x => typeof x === 'string'))];
  if (cleanAlm.length) put(49, cleanAlm.map(encId));
  if (cleanPc.length) put(50, cleanPc.map(encId));
  if (tampered) put(51, 1);
  // V1.3 เล่นยาว (แท็กต่อท้าย 53-59 รหัสเก่าที่ไม่มีแท็กพวกนี้ migrateSaveV13 เติมค่าเริ่มต้นให้)
  if (s.outage) put(53, [encId(s.outage.id), s.outage.room || 0, s.outage.cost, s.outage.daysLeft]);
  if (s.season || s.lastSeasonId) put(54, [s.season ? encId(s.season.id) : 0, s.season ? s.season.daysLeft : 0, s.lastSeasonId ? encId(s.lastSeasonId) : 0]);
  if (s.tenantDays && typeof s.tenantDays === 'object') put(55, Object.entries(s.tenantDays).map(([k, v]) => [encId(k), v]));
  if (s.leaseCooldown && Object.keys(s.leaseCooldown).length) put(56, Object.entries(s.leaseCooldown).map(([k, v]) => [encId(k), v]));
  if (s.lastOutageDay != null || s.lastGraduationDay != null || s.lastBlameShiftDay != null || s.lastHighPeaceVisitorDay != null) put(57, [s.lastOutageDay ?? 0, s.lastGraduationDay ?? 0, s.lastBlameShiftDay ?? -99, s.lastHighPeaceVisitorDay ?? -99]);
  if (s.graduation) put(58, [encId(s.graduation.id), s.graduation.room]);
  if (s.lastHighPeaceVisitorId) put(59, encId(s.lastHighPeaceVisitorId));
  // V1.4 ตัวนับค้างค่าน้ำไฟและวันเงินติดลบ (แท็กต่อท้าย 60-61 เซฟเก่าไม่มีจะเติม 0 ใน migrateSaveV13)
  if (s.utilUnpaidWeeks) put(60, s.utilUnpaidWeeks);
  if (s.negCashDays) put(61, s.negCashDays);
  return [core, kv];
}

function expandPackageV2(raw) {
  if (!Array.isArray(raw) || raw.length !== 2) return null;
  const [core, kv] = raw;
  if (!Array.isArray(core) || core.length !== 6 || !Array.isArray(kv) || kv.length % 2 !== 0) return null;

  const state = {
    saveVersion: 5,
    seed: core[0],
    dormName: core[1],
    day: core[2],
    phase: 'morning',
    cash: core[3],
    peace: core[4],
    heat: core[5],
    pos404: 2,
    open404: false,
    unlock404Day: null,
    justUnlocked404: null,
    lastUtilHint: null,
    rooms: [],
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
    applicants: [],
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
    stats: { fines: 0, stirs: 0, combos: [], rent: 0, paid: 0, visitors: 0, moves: 0 },
  };
  let almanac = [];
  let postcards = [];
  let tampered = false;

  for (let i = 0; i < kv.length; i += 2) {
    const tag = kv[i], val = kv[i + 1];
    switch (tag) {
      case 1: state.saveVersion = val; break;
      case 2: state.phase = decId(val); break;
      case 3: state.pos404 = val; break;
      case 4: state.open404 = !!val; break;
      case 5: state.unlock404Day = val; break;
      case 6: state.justUnlocked404 = val; break;
      case 7: state.lastUtilHint = val; break;
      case 8:
        if (!Array.isArray(val)) return null;
        state.rooms = val.map(row => {
          const furn = { bed: null, ac: null, desk: null, decor: null };
          if (Array.isArray(row[3])) {
            for (let k = 0; k < 4; k++) furn[FURN_SLOTS[k]] = row[3][k] === -1 || row[3][k] == null ? null : decId(row[3][k]);
          }
          const rm = {
            id: String(row[0]),
            tenantId: row[1] == null ? null : decId(row[1]),
            upgrades: Array.isArray(row[2]) ? row[2].map(decId) : [],
            furn,
            broken: row[4] || 0,
          };
          if (Array.isArray(row[5])) rm.left = { id: decId(row[5][0]), why: decId(row[5][1]), day: row[5][2] };
          if (row[6] != null && row[6] !== 0 && row[6] !== '') rm.partnerId = decId(row[6]);
          return rm;
        });
        break;
      case 9: state.building = Array.isArray(val) ? val.map(decId) : []; break;
      case 10: state.queue = Array.isArray(val) ? val.map(decId) : []; break;
      case 11: state.visitor = decId(val); break;
      case 12: state.visitorNote = val; break;
      case 13: state.bill = val; break;
      case 14: state.billDay = val; break;
      case 15: state.billCut = val; break;
      case 16: state.cut = val; break;
      case 17:
        if (Array.isArray(val)) {
          for (let j = 0; j + 1 < val.length; j += 2) state.vcool[decId(val[j])] = val[j + 1];
        }
        break;
      case 18: state.endless = !!val; break;
      case 19: state.weekFines = val; break;
      case 20:
        if (!Array.isArray(val)) return null;
        for (const row of val) {
          const id = decId(row[0]);
          const flags = row[3] || 0;
          const p = { mood: row[1], joined: row[2] || 0, known: !!(flags & 1), reading: null, asked: [] };
          if (flags & 2) p.loyal = true;
          if (flags & 4) p.poorDays = 0;
          if (Array.isArray(row[4])) {
            for (let j = 0; j + 1 < row[4].length; j += 2) {
              const et = row[4][j], ev = row[4][j + 1];
              if (et === 1) p.reading = ev;
              else if (et === 2) p.asked = ev;
              else if (et === 3) p.poorDays = ev;
              else if (et === 4) p.leftDay = ev;
            }
          }
          state.people[id] = p;
        }
        break;
      case 21: state.gone = Array.isArray(val) ? val.map(decId) : []; break;
      case 22: state.followUps = val; break;
      case 23: state.owed = val; break;
      case 24: state.pageRisk = val; break;
      case 25: state.fuSeq = val; break;
      case 26:
        if (Array.isArray(val)) {
          for (let j = 0; j + 2 < val.length; j += 3) state.arcs[decId(val[j])] = { ep: val[j + 1], at: val[j + 2] };
        }
        break;
      case 27:
        if (Array.isArray(val)) {
          for (let j = 0; j + 3 < val.length; j += 4) state.rel[decId(val[j])] = { type: decId(val[j + 1]), ep: val[j + 2], at: val[j + 3] };
        }
        break;
      case 28: state.taleDay = val; break;
      case 29: state.applicants = Array.isArray(val) ? val.map(decId) : []; break;
      case 30: state.notice = val; break;
      case 31: state.asksLeft = val; break;
      case 32: state.askUsed = val; break;
      case 33: state.oracleUsed = !!val; break;
      case 34: state.charm = val; break;
      case 35: state.freeIgnore = !!val; break;
      case 36: state.peeped = !!val; break;
      case 37: state.blamed = !!val; break;
      case 38: state.evicted = !!val; break;
      case 39: state.incidents = val; break;
      case 40:
        if (Array.isArray(val)) {
          state.chat = val.map(c => (c.length >= 4 ? { day: c[0], from: decId(c[1]), text: c[2], k: c[3] } : { day: c[0], from: decId(c[1]), text: c[2] }));
        }
        break;
      case 41: state.seen = Array.isArray(val) ? val.map(decId) : []; break;
      case 42:
        if (Array.isArray(val)) {
          state.storyDay = {};
          for (let j = 0; j + 1 < val.length; j += 2) state.storyDay[decId(val[j])] = val[j + 1];
        }
        break;
      case 43: state.lastShort = val; break;
      case 44: state.news = val; break;
      case 45: state.result = decId(val); break;
      case 46: state.tutorial = val; break;
      case 47:
        if (Array.isArray(val)) {
          for (let j = 0; j < val.length && j < STAT_ALL_KEYS.length; j++) {
            const k = STAT_ALL_KEYS[j];
            if (j < STAT_BASE_KEYS.length || val[j]) state.stats[k] = val[j];
          }
        }
        break;
      case 48: state.stats.combos = Array.isArray(val) ? val.map(decId) : []; break;
      case 49: almanac = Array.isArray(val) ? val.map(decId) : null; break;
      case 50: postcards = Array.isArray(val) ? val.map(decId) : null; break;
      case 51: tampered = !!val; break;
      case 52: if (val && typeof val === 'object') Object.assign(state.stats, val); break;
      case 53: if (Array.isArray(val)) state.outage = { id: decId(val[0]), room: val[1] || null, cost: val[2], daysLeft: val[3] }; break;
      case 54: if (Array.isArray(val)) { state.season = val[0] ? { id: decId(val[0]), daysLeft: val[1] } : null; if (val[2]) state.lastSeasonId = decId(val[2]); } break;
      case 55: if (Array.isArray(val)) state.tenantDays = Object.fromEntries(val.map(([k, v]) => [decId(k), v])); break;
      case 56: if (Array.isArray(val)) state.leaseCooldown = Object.fromEntries(val.map(([k, v]) => [decId(k), v])); break;
      case 57: if (Array.isArray(val)) [state.lastOutageDay, state.lastGraduationDay, state.lastBlameShiftDay, state.lastHighPeaceVisitorDay] = val; break;
      case 58: if (Array.isArray(val)) state.graduation = { id: decId(val[0]), room: val[1] }; break;
      case 59: state.lastHighPeaceVisitorId = decId(val); break;
      case 60: state.utilUnpaidWeeks = val; break;
      case 61: state.negCashDays = val; break;
      default: break;
    }
  }
  if (!Array.isArray(almanac) || !almanac.every(x => typeof x === 'string')) return null;
  if (!Array.isArray(postcards) || !postcards.every(x => typeof x === 'string')) return null;
  return { state, almanac, postcards, tampered };
}

// ตรวจค่าผิดปกติเสริมจาก E.load() (กันค่า NaN/Infinity, เงินติดลบ, สงบ/เพ่งเล็งนอก 0..100, วัน < 1, อารมณ์หลุดกรอบ)
export function sanityCheck(s) {
  if (!s || typeof s !== 'object') return false;
  const num = x => typeof x === 'number' && Number.isFinite(x);
  if (!num(s.cash) || s.cash < 0) return false;
  if (!num(s.peace) || s.peace < 0 || s.peace > 100) return false;
  if (!num(s.heat) || s.heat < 0 || s.heat > 100) return false;
  if (!Number.isInteger(s.day) || s.day < 1) return false;
  if (!num(s.weekFines) || s.weekFines < 0) return false;
  if (s.people && typeof s.people === 'object') {
    for (const p of Object.values(s.people)) {
      if (!p || !num(p.mood) || p.mood < 0 || p.mood > 100) return false;
    }
  }
  if (s.pos404 !== undefined && ![1, 2, 3].includes(s.pos404)) return false;
  if (s.unlock404Day !== undefined && s.unlock404Day !== null && (!Number.isInteger(s.unlock404Day) || s.unlock404Day < 1)) return false;
  if (s.utilUnpaidWeeks !== undefined && (!Number.isInteger(s.utilUnpaidWeeks) || s.utilUnpaidWeeks < 0)) return false;
  if (s.negCashDays !== undefined && (!Number.isInteger(s.negCashDays) || s.negCashDays < 0)) return false;
  if (Array.isArray(s.rooms)) {
    for (const r of s.rooms) {
      if (!r || typeof r !== 'object') return false;
      if (r.furn !== undefined) {
        if (!r.furn || typeof r.furn !== 'object' || Array.isArray(r.furn)) return false;
        for (const k of FURN_SLOTS) {
          const v = r.furn[k];
          if (v !== undefined && v !== null && typeof v !== 'string') return false;
        }
      }
    }
  }
  if (s.stats && typeof s.stats === 'object') {
    for (const k of ['fines', 'stirs', 'rent', 'paid', 'visitors']) {
      if (s.stats[k] !== undefined && (!num(s.stats[k]) || s.stats[k] < 0)) return false;
    }
  }
  return true;
}

// ห่อเซฟสำหรับเก็บใน localStorage พร้อมลายเซ็น (แนบธง tampered ในลายเซ็นด้วย กันการลบธงเอง)
export function packLocalSave(state, tampered = false) {
  const dataJson = JSON.stringify(state);
  const flag = tampered ? '1' : '0';
  const sig = signPayload('L1:' + flag, dataJson);
  const env = { _rr: 1, sig, ...(tampered ? { tampered: true } : {}), data: state };
  return JSON.stringify(env);
}

// โหลดเซฟจาก localStorage: รองรับทั้งเซฟเก่า v0.7.2 (JSON ดิบไม่มีลายเซ็น -> ไม่ติดธง) และเซฟใหม่ที่มีลายเซ็น
export function unpackLocalSave(raw, E) {
  if (!raw || typeof raw !== 'string') return { ok: false, reason: 'empty' };
  let parsed;
  try { parsed = JSON.parse(raw); } catch { return { ok: false, reason: 'invalid' }; }
  if (!parsed || typeof parsed !== 'object') return { ok: false, reason: 'invalid' };

  // เซฟใหม่แบบห่อลายเซ็น
  if (parsed._rr === 1 && parsed.data && typeof parsed.data === 'object') {
    const dataJson = JSON.stringify(parsed.data);
    const state = E.load(dataJson);
    if (!state || !sanityCheck(state)) return { ok: false, reason: 'invalid' };
    const flag = parsed.tampered ? '1' : '0';
    const expected = signPayload('L1:' + flag, dataJson);
    const sigOk = typeof parsed.sig === 'string' && parsed.sig === expected;
    const tampered = !!parsed.tampered || !sigOk;
    return { ok: true, state, legacy: false, tampered, justDetected: !sigOk };
  }

  // เซฟเก่า v0.7.2 หรือก่อนหน้า (JSON ดิบ): โหลดได้ปกติโดยไม่ติดธง tampered
  const state = E.load(raw);
  if (!state || !sanityCheck(state)) return { ok: false, reason: 'invalid' };
  return { ok: true, state, legacy: true, tampered: false, justDetected: false };
}

// ส่งออกรหัสเซฟรุ่นเดิม RR1. (ใช้สำหรับทดสอบความเข้ากันได้ย้อนหลังกับ v0.7.3)
export function exportSaveCodeV1(state, { almanac = [], postcards = [], tampered = false } = {}) {
  const pkg = {
    v: 1,
    s: state,
    ...(almanac.length ? { a: [...new Set(almanac.filter(x => typeof x === 'string'))] } : {}),
    ...(postcards.length ? { p: [...new Set(postcards.filter(x => typeof x === 'string'))] } : {}),
    ...(tampered ? { t: 1 } : {}),
  };
  const b64 = toB64Url(JSON.stringify(pkg));
  const sig = signPayload('X1', b64);
  return LEGACY_SAVE_CODE_PREFIX + sig + '.' + b64;
}

// ส่งออกรหัสเซฟแบบสั้น RR2.<sig16>.<payload>: ย่อค่าเริ่มต้น + บีบอัดไบนารี/LZSS + ค่อยๆ ตัดแชตเก่าออกเมื่อยาวเกินเกณฑ์แชตมือถือ
export function exportSaveCode(state, { almanac = [], postcards = [], tampered = false } = {}) {
  for (const trim of [0, 1, 2, 3, 4]) {
    const raw = binEncode(compactPackageV2(state, { almanac, postcards, tampered, trim }));
    const lz = lzCompress(raw);
    const useLz = lz.length < raw.length;
    const body = useLz ? lz : raw;
    const total = body.length + 4;
    const hdrLen = Math.min(65535, total);
    const mode = useLz ? HDR_LZ : HDR_RAW;
    const lenLo = hdrLen & 0xff;
    const lenHi = (hdrLen >>> 8) & 0xff;
    const hdrCheck = (mode ^ lenLo ^ lenHi ^ 0x5a) & 0xff;
    const buf = new Uint8Array(total);
    buf[0] = mode;
    buf[1] = lenLo;
    buf[2] = lenHi;
    buf[3] = hdrCheck;
    buf.set(body, 4);
    const b64 = bytesToB64Url(buf);
    const code = SAVE_CODE_PREFIX + signPayload('X2', b64) + '.' + b64;
    if (code.length <= TARGET_RR2_LEN || trim === 4) return code;
  }
}

function isTruncatedRR2(b64) {
  if (!b64) return true;
  if (/(?:\.\.\.|…)$/.test(b64)) return true;
  if (b64.length % 4 === 1) return true;
  const bytes = b64UrlToBytes(b64, true);
  if (!bytes || !bytes.length) return false;
  const mode = bytes[0];
  if (mode !== HDR_RAW && mode !== HDR_LZ) return false;
  if (bytes.length < 4) return true;
  const lenLo = bytes[1], lenHi = bytes[2], chk = bytes[3];
  if (((mode ^ lenLo ^ lenHi ^ 0x5a) & 0xff) !== chk) return false;
  const expectedLen = lenLo | (lenHi << 8);
  return expectedLen > bytes.length;
}

function isTruncatedRR1(b64) {
  if (!b64) return true;
  if (/(?:\.\.\.|…)$/.test(b64)) return true;
  if (b64.length % 4 === 1) return true;
  const bytes = b64UrlToBytes(b64, true);
  if (!bytes || bytes.length < 6) return false;
  // ถอดแบบผ่อนปรน (ไม่พังเพราะ UTF-8 ท้ายสุดขาดครึ่งตัวอักษร) เพื่อตรวจว่าขึ้นต้นด้วย JSON ของ RR1. แต่ท้ายขาดจริง
  const loose = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  if (!loose.startsWith('{"v":1,')) return false;
  if (!loose.trimEnd().endsWith('}')) return true;
  let open = 0, close = 0;
  for (let i = 0; i < loose.length; i++) {
    if (loose[i] === '{') open++;
    else if (loose[i] === '}') close++;
  }
  return open > close;
}

// นำเข้ารหัสเซฟข้ามเครื่อง: รองรับทั้ง RR2. และ RR1. เดิม 100% พร้อมแยกข้อความเตือนลิงก์เว็บ vs โดนตัดท้าย vs ถูกแก้ไข
export function importSaveCode(code, E) {
  const raw = String(code ?? '').trim();
  if (!raw) return { ok: false, reason: 'invalid', error: IMPORT_ERROR };
  const clean = raw.replace(/\s+/g, '');

  const isV2 = clean.startsWith(SAVE_CODE_PREFIX);
  const isV1 = clean.startsWith(LEGACY_SAVE_CODE_PREFIX);
  if (!isV2 && !isV1) {
    if (/(?:^|\s)(?:https?:\/\/|www\.)\S+/i.test(raw) || /github\.io\/Nosy-Landlord/i.test(raw)) {
      return { ok: false, reason: 'url', error: IMPORT_ERROR_URL };
    }
    if (/^RR[12]\.?[0-9a-f]{0,16}$/i.test(clean)) {
      return { ok: false, reason: 'truncated', error: IMPORT_ERROR_TRUNCATED };
    }
    return { ok: false, reason: 'invalid', error: IMPORT_ERROR };
  }

  const prefix = isV2 ? SAVE_CODE_PREFIX : LEGACY_SAVE_CODE_PREFIX;
  const rest = clean.slice(prefix.length);
  const dot = rest.indexOf('.');
  if (dot !== 16) {
    if (dot < 0 && rest.length < 16 && /^[0-9a-f]*$/i.test(rest)) {
      return { ok: false, reason: 'truncated', error: IMPORT_ERROR_TRUNCATED };
    }
    return { ok: false, reason: 'invalid', error: IMPORT_ERROR };
  }
  const sig = rest.slice(0, dot);
  const b64 = rest.slice(dot + 1);
  if (!/^[0-9a-f]{16}$/.test(sig)) return { ok: false, reason: 'invalid', error: IMPORT_ERROR };
  if (!b64) return { ok: false, reason: 'truncated', error: IMPORT_ERROR_TRUNCATED };

  const expectedSig = signPayload(isV2 ? 'X2' : 'X1', b64);
  if (sig !== expectedSig) {
    const truncated = isV2 ? isTruncatedRR2(b64) : isTruncatedRR1(b64);
    return truncated
      ? { ok: false, reason: 'truncated', error: IMPORT_ERROR_TRUNCATED }
      : { ok: false, reason: 'invalid', error: IMPORT_ERROR };
  }

  if (isV2) {
    let unpacked;
    try {
      const buf = b64UrlToBytes(b64, false);
      if (!buf || buf.length < 4) return { ok: false, reason: 'invalid', error: IMPORT_ERROR };
      const mode = buf[0], lenLo = buf[1], lenHi = buf[2], chk = buf[3];
      if ((mode !== HDR_RAW && mode !== HDR_LZ) || ((mode ^ lenLo ^ lenHi ^ 0x5a) & 0xff) !== chk) {
        return { ok: false, reason: 'invalid', error: IMPORT_ERROR };
      }
      const expectedLen = lenLo | (lenHi << 8);
      if (expectedLen < 65535 && expectedLen !== buf.length) {
        return { ok: false, reason: 'invalid', error: IMPORT_ERROR };
      }
      const body = buf.subarray(4);
      const bin = mode === HDR_LZ ? lzDecompress(body) : body;
      unpacked = expandPackageV2(binDecode(bin));
    } catch {
      return { ok: false, reason: 'invalid', error: IMPORT_ERROR };
    }
    if (!unpacked) return { ok: false, reason: 'invalid', error: IMPORT_ERROR };
    const state = E.load(JSON.stringify(unpacked.state));
    if (!state || !sanityCheck(state)) return { ok: false, reason: 'invalid', error: IMPORT_ERROR };
    return {
      ok: true,
      state,
      almanac: unpacked.almanac,
      postcards: unpacked.postcards,
      tampered: unpacked.tampered,
      format: 'RR2',
    };
  }

  // รหัสเก่า RR1. (รองรับ 100%)
  let pkg;
  try {
    const jsonStr = fromB64Url(b64);
    if (!jsonStr) return { ok: false, reason: 'invalid', error: IMPORT_ERROR };
    pkg = JSON.parse(jsonStr);
  } catch {
    return { ok: false, reason: 'invalid', error: IMPORT_ERROR };
  }
  if (!pkg || typeof pkg !== 'object' || pkg.v !== 1 || !pkg.s || typeof pkg.s !== 'object') {
    return { ok: false, reason: 'invalid', error: IMPORT_ERROR };
  }
  const state = E.load(JSON.stringify(pkg.s));
  if (!state || !sanityCheck(state)) return { ok: false, reason: 'invalid', error: IMPORT_ERROR };

  const almanac = Array.isArray(pkg.a) && pkg.a.every(x => typeof x === 'string') ? pkg.a : [];
  const postcards = Array.isArray(pkg.p) && pkg.p.every(x => typeof x === 'string') ? pkg.p : [];
  if (pkg.a !== undefined && (!Array.isArray(pkg.a) || !pkg.a.every(x => typeof x === 'string'))) return { ok: false, reason: 'invalid', error: IMPORT_ERROR };
  if (pkg.p !== undefined && (!Array.isArray(pkg.p) || !pkg.p.every(x => typeof x === 'string'))) return { ok: false, reason: 'invalid', error: IMPORT_ERROR };

  return { ok: true, state, almanac, postcards, tampered: !!pkg.t, format: 'RR1' };
}
