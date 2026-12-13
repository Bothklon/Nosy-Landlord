// ระบบย้ายเซฟข้ามเครื่อง (RR1.) และตรวจจับการแก้เซฟ (แบบ 1: ปฏิเสธการนำเข้าที่ถูกแก้ / เซฟในเครื่องที่ถูกแก้ยังเล่นต่อได้แต่ติดป้าย)
// ทำงานแบบ synchronous ทั้งในเบราว์เซอร์ (รวม iOS Safari / HTTP / file://) และ Node.js โดยไม่ต้องพึ่งไลบรารีภายนอก

export const SAVE_CODE_PREFIX = 'RR1.';
export const TAMPER_BADGE = 'ปรับแต่งเซฟ';
export const IMPORT_ERROR = 'รหัสเซฟไม่ถูกต้องหรือถูกแก้ไข นำเข้าไม่ได้';

const PEPPER = 'RR::NosyLandlord::v073::integrity#7a9f';
const enc = new TextEncoder();
const dec = new TextDecoder('utf-8', { fatal: true });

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

function toB64Url(str) {
  const bytes = enc.encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64Url(b64) {
  const clean = String(b64 ?? '').replace(/\s+/g, '');
  if (!clean || !/^[A-Za-z0-9_-]+$/.test(clean)) return null;
  const pad = clean.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((clean.length + 3) % 4);
  const bin = atob(pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return dec.decode(bytes);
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

// ส่งออกรหัสเซฟข้ามเครื่อง: RR1.<sig16>.<base64url(utf8)> รวมเซฟหลัก สมุดลูกบ้าน และโปสการ์ด
export function exportSaveCode(state, { almanac = [], postcards = [], tampered = false } = {}) {
  const pkg = {
    v: 1,
    s: state,
    ...(almanac.length ? { a: [...new Set(almanac.filter(x => typeof x === 'string'))] } : {}),
    ...(postcards.length ? { p: [...new Set(postcards.filter(x => typeof x === 'string'))] } : {}),
    ...(tampered ? { t: 1 } : {}),
  };
  const b64 = toB64Url(JSON.stringify(pkg));
  const sig = signPayload('X1', b64);
  return SAVE_CODE_PREFIX + sig + '.' + b64;
}

// นำเข้ารหัสเซฟข้ามเครื่อง: ตรวจ prefix + ลายเซ็น + โครงสร้าง E.load() + sanity check (ผิดอย่างใดอย่างหนึ่งปฏิเสธทันที)
export function importSaveCode(code, E) {
  const clean = String(code ?? '').replace(/\s+/g, '');
  if (!clean.startsWith(SAVE_CODE_PREFIX)) return { ok: false, error: IMPORT_ERROR };
  const rest = clean.slice(SAVE_CODE_PREFIX.length);
  const dot = rest.indexOf('.');
  if (dot !== 16) return { ok: false, error: IMPORT_ERROR };
  const sig = rest.slice(0, dot);
  const b64 = rest.slice(dot + 1);
  if (!/^[0-9a-f]{16}$/.test(sig) || !b64) return { ok: false, error: IMPORT_ERROR };
  if (sig !== signPayload('X1', b64)) return { ok: false, error: IMPORT_ERROR };

  let pkg;
  try {
    const jsonStr = fromB64Url(b64);
    if (!jsonStr) return { ok: false, error: IMPORT_ERROR };
    pkg = JSON.parse(jsonStr);
  } catch {
    return { ok: false, error: IMPORT_ERROR };
  }
  if (!pkg || typeof pkg !== 'object' || pkg.v !== 1 || !pkg.s || typeof pkg.s !== 'object') {
    return { ok: false, error: IMPORT_ERROR };
  }
  const state = E.load(JSON.stringify(pkg.s));
  if (!state || !sanityCheck(state)) return { ok: false, error: IMPORT_ERROR };

  const almanac = Array.isArray(pkg.a) && pkg.a.every(x => typeof x === 'string') ? pkg.a : [];
  const postcards = Array.isArray(pkg.p) && pkg.p.every(x => typeof x === 'string') ? pkg.p : [];
  if (pkg.a !== undefined && (!Array.isArray(pkg.a) || !pkg.a.every(x => typeof x === 'string'))) return { ok: false, error: IMPORT_ERROR };
  if (pkg.p !== undefined && (!Array.isArray(pkg.p) || !pkg.p.every(x => typeof x === 'string'))) return { ok: false, error: IMPORT_ERROR };

  return { ok: true, state, almanac, postcards, tampered: !!pkg.t };
}
