// หอนี้มีเรื่อง (Nosy Landlord) — Web Audio Procedural SFX & Adaptive 42-Day BGM Engine (0 KB Assets)
// ธีมเสียง: Thai Paper-Cut Theater & Cozy-Chaotic Apartment (เชื่อมจักรวาล Paper Oracle ฆราวาส)
// รองรับทั้งการเรียกฟังก์ชันตรงและ CustomEvent บน window:
// - 'rr:sfx'   detail: ชื่อเสียง หรือ { name, pan, col, pos404, ambient, guardSpoiler, joined, known, phase, fallback, source }
// - 'rr:bgm'   detail: 'morning' | 'evening' | 'off' หรือ { mode, manual }
// - 'rr:scene' detail: { phase, heat, overview, day, tutorial } (อัปเดตเฉพาะตอนเปลี่ยนสถานะจริง ไม่จับทุกเฟรม)
// - 'rr:audio-mode' detail: { mode: 'all' | 'sfx' | 'off' } หรือไม่ส่งเพื่อวนโหมด 3 จังหวะ

const STORE_KEY = 'rentrumors.audio.v1';
const win = typeof window !== 'undefined' ? window : null;
const doc = typeof document !== 'undefined' ? document : null;
const Ctx = win ? (win.AudioContext || win.webkitAudioContext || null) : null;

export const AUDIO_MODES = ['all', 'sfx', 'off'];
export const AUDIO_MODE_LABELS = {
  all: '🔊 เปิดเสียงครบ',
  sfx: '🔔 ปิดเฉพาะเพลง (เหลือเอฟเฟกต์)',
  off: '🔇 ปิดเสียงทั้งหมด',
};

const BASE_UI_SFX_GAIN = 0.55;
const BASE_ROOM_SFX_GAIN = 0.52;
const BASE_BGM_GAIN = 0.16;
const TUTORIAL_DUCK_REDUCTION = 0.6; // หรี่เพลงพื้นหลังลง 60% ช่วงบทสอน 3 วันแรก (เหลือ 40% ของระดับปกติ)
const AMBIENT_COOLDOWN_MS = 1200;

// เสียงกิจกรรมลูกบ้านแบบพาสซีฟในห้อง (พักอัตโนมัติเมื่อซูมออกดูตึก 5 ชั้นในโหมด overview หรือตั้งลดการเคลื่อนไหว)
const PASSIVE_LIFE_SFX = new Set(['wash', 'noodle', 'swipe', 'tv', 'steps']);

// เสียงที่มีความเสี่ยงสปอยล์ความลับ/อาชีพแฝงของลูกบ้าน (ห้ามดังตอนสัมภาษณ์หน้าหอก่อนย้ายเข้า/ก่อนความลับแตก)
const SECRET_SFX = new Set([
  'siren', 'police', 'chant', 'ghost', 'mortar',
  'rage', 'bass', 'cat', 'knock', 'spark',
]);

// เสียงที่ผูกกับตำแหน่งห้องโดยธรรมชาติ (หากส่ง pan=0 แต่ระบุ room/col จะวิ่งเข้าช่องเสียงห้องแยกจากปุ่มกลางจอ)
const ROOM_NATIVE_SFX = new Set([
  'wash', 'noodle', 'swipe', 'listen', 'tv', 'steps',
  'mortar', 'knock', 'bass', 'rage', 'cat', 'ghost', 'chant', 'spark', 'unlock404',
]);

const state = {
  mode: 'all',          // 'all' | 'sfx' | 'off'
  muted: false,         // true เฉพาะเมื่อ mode === 'off' (คงฟิลด์เดิมไว้ไม่ให้โค้ดเก่าพัง)
  bgmMuted: false,      // true เมื่อ mode === 'sfx' หรือ 'off'
  sfxMuted: false,      // true เมื่อ mode === 'off'
  bgmMode: 'off',       // 'morning' | 'evening' | 'off'
  manualBgm: false,
  unlocked: false,
  heatLevel: 0,
  day: 1,               // วันที่ 29+ (สัปดาห์ 5-6) จะสลับท่อน B เบาๆ อัตโนมัติ
  tutorial: false,      // true ช่วงบทสอน 3 วันแรก -> หรี่เพลงลง 60%
  duckReduction: TUTORIAL_DUCK_REDUCTION,
  bgmScale: 1,
  overview: false,      // true เมื่อซูมดูทั้งตึก 5 ชั้น (.scene.overview) -> พักเสียงกิจกรรมลูกบ้าน
  directSync: false,    // true ทันทีที่ ui.js ต่อสาย syncScene / rr:scene (ปิดตัวเฝ้า DOM สำรองถาวร)
};

function applyModeFlags(mode) {
  const m = AUDIO_MODES.includes(mode) ? mode : 'all';
  state.mode = m;
  state.muted = m === 'off';
  state.bgmMuted = m !== 'all';
  state.sfxMuted = m === 'off';
}

function getStore() {
  if (!win) return null;
  try { return win.localStorage || null; } catch { return null; }
}

function loadPref() {
  try {
    const raw = getStore()?.getItem(STORE_KEY);
    const saved = JSON.parse(raw || 'null');
    if (saved && typeof saved === 'object') {
      if (AUDIO_MODES.includes(saved.mode)) {
        applyModeFlags(saved.mode);
      } else if (typeof saved.muted === 'boolean') {
        // รองรับเซฟตั้งค่าเดิม { muted: true/false } โดยไม่พังค่าของผู้เล่นเก่า
        applyModeFlags(saved.muted ? 'off' : 'all');
      }
    }
  } catch {}
}

loadPref();

function savePref() {
  try {
    getStore()?.setItem(STORE_KEY, JSON.stringify({ mode: state.mode, muted: state.muted }));
  } catch {}
}

let ctx = null;
let masterGain = null;
let uiSfxGain = null;
let roomSfxGain = null;
let bgmGain = null;
let activeBus = null;
let noiseBuffer = null;
let bgmTimer = null;
let bgmStep = 0;
let lastAmbientAt = -Infinity;
let reducedMotion = false;
let appObserver = null;
const roomPanners = new Map();
const lastPlayed = Object.create(null);

if (win?.matchMedia) {
  try {
    const mq = win.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotion = !!mq.matches;
    mq.addEventListener?.('change', e => { reducedMotion = !!e.matches; });
  } catch {}
}

const nowMs = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function computeBgmGain() {
  if (state.bgmMuted) return 0;
  const scale = state.tutorial ? clamp(1 - state.duckReduction, 0.1, 1) : 1;
  state.bgmScale = +scale.toFixed(2);
  return +(BASE_BGM_GAIN * scale).toFixed(4);
}

function syncBgmGainNode(rampSec = 0.08) {
  const target = computeBgmGain();
  if (bgmGain && ctx) {
    bgmGain.gain.setTargetAtTime(target, ctx.currentTime, rampSec);
  }
}

function ensureCtx() {
  if (!Ctx) return null;
  if (!ctx) {
    ctx = new Ctx();
    masterGain = ctx.createGain();
    uiSfxGain = ctx.createGain();
    roomSfxGain = ctx.createGain();
    bgmGain = ctx.createGain();
    roomPanners.clear();

    // Mobile-safe mastering chain (สไตล์เดียวกับ Paper Oracle):
    // กรองความถี่สูงเกิน 5.2kHz กันลำโพงมือถือบาดหู + ลิมิตเตอร์กันเสียงแตกเวลา BGM ชน SFX
    const warmLp = ctx.createBiquadFilter();
    warmLp.type = 'lowpass';
    warmLp.frequency.value = 5200;
    warmLp.Q.value = 0.5;

    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -16;
    limiter.ratio.value = 6;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.18;

    masterGain.gain.value = state.muted ? 0 : 1;
    uiSfxGain.gain.value = BASE_UI_SFX_GAIN;
    roomSfxGain.gain.value = BASE_ROOM_SFX_GAIN;
    bgmGain.gain.value = computeBgmGain();

    // แยกช่องเสียงปุ่มกลางจอ (uiSfxGain: pan = 0 เสมอ) ออกจากช่องแพนเสียงห้อง (roomSfxGain + เลน L/C/R คงที่)
    // ป้องกันทิศเสียงกระชากชนกันเวลาเสียงกิจกรรมห้องซ้าย/ขวาดังซ้อนกับเสียงกดปุ่มกลางจอ
    uiSfxGain.connect(masterGain);
    roomSfxGain.connect(masterGain);
    bgmGain.connect(masterGain);
    masterGain.connect(warmLp);
    warmLp.connect(limiter);
    limiter.connect(ctx.destination);
  }
  if (ctx.state === 'suspended' && !state.muted) ctx.resume().catch(() => {});
  state.unlocked = true;
  return ctx;
}

// แปลงคอลัมน์ห้อง (1 = ซ้าย, 2 = กลาง, 3 = ขวา; รองรับ pos404 สุ่มซ้าย/กลาง/ขวา) เป็นค่าแพน L/R
export function panForCol(col) {
  const c = Number(col);
  if (!Number.isFinite(c) || c === 2) return 0;
  return clamp((c - 2) * 0.6, -1, 1);
}

function getRoomLane(c, panValue) {
  const q = Math.round(clamp(panValue, -1, 1) * 20) / 20;
  if (!q || !c.createStereoPanner) return roomSfxGain;
  let node = roomPanners.get(q);
  if (!node) {
    node = c.createStereoPanner();
    node.pan.value = q;
    node.connect(roomSfxGain);
    roomPanners.set(q, node);
  }
  return node;
}

function getNoiseBuffer(c) {
  if (noiseBuffer) return noiseBuffer;
  const len = Math.floor(c.sampleRate * 1.2);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  noiseBuffer = buf;
  return buf;
}

// ตัวช่วยสร้างโทนเสียงพื้นฐาน
function tone(freq, dur, {
  type = 'sine',
  start = 0,
  vol = 0.26,
  endFreq = null,
  attack = 0.008,
  bus = 'sfx',
  filterFreq = null,
  detune = 0,
} = {}) {
  if (bus === 'bgm' ? state.bgmMuted : state.sfxMuted) return;
  const c = ensureCtx();
  if (!c) return;
  const t0 = c.currentTime + start;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (detune) osc.detune.setValueAtTime(detune, t0);
  if (endFreq != null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);

  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + Math.min(attack, dur * 0.4));
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  let node = osc;
  if (filterFreq) {
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(filterFreq, t0);
    node.connect(f);
    node = f;
  }
  node.connect(gain);
  gain.connect(bus === 'bgm' ? bgmGain : (activeBus || uiSfxGain));
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

// ตัวช่วยสร้างเสียงนอยส์กรองความถี่ (กระดาษพับ, ประตู, ครก, เคาะ, ลมผี, ไฟช็อต, ปั๊มตรา)
function noise(dur, {
  start = 0,
  vol = 0.22,
  filterType = 'bandpass',
  freq = 800,
  sweepTo = null,
  q = 2,
  attack = 0.006,
  bus = 'sfx',
} = {}) {
  if (bus === 'bgm' ? state.bgmMuted : state.sfxMuted) return;
  const c = ensureCtx();
  if (!c) return;
  const t0 = c.currentTime + start;
  const src = c.createBufferSource();
  src.buffer = getNoiseBuffer(c);
  const flt = c.createBiquadFilter();
  flt.type = filterType;
  flt.frequency.setValueAtTime(freq, t0);
  if (sweepTo != null) flt.frequency.exponentialRampToValueAtTime(Math.max(60, sweepTo), t0 + dur);
  flt.Q.setValueAtTime(q, t0);
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + Math.min(attack, dur * 0.4));
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  src.connect(flt);
  flt.connect(gain);
  gain.connect(bus === 'bgm' ? bgmGain : (activeBus || uiSfxGain));
  src.start(t0, Math.random() * 0.35);
  src.stop(t0 + dur + 0.02);
}

// โน้ตเพนทาโทนิกเชื่อมจักรวาล Paper Oracle (โมบายลมหน้าร้านตำหนักแก้กรรม — ฆราวาส ห้ามใช้ระฆังวัดหรือบทสวดพระ)
const PO_PENTA = [1568, 1760, 2093, 2349, 2637];

// คลัง SFX 0 KB ครบชุด: Paper-Cut Theater + 11 เสียงดราม่า/คอมโบปรับสมดุลแล้ว + ระบบใหม่ V.1 ชุดใหญ่
const SFX = {
  // === Paper-Cut Theater Tactile SFX ===
  paper() {
    // เสียงพลิก/พับกระดาษสาแบบโรงละครกระดาษตัด (เปิด/ปิดการ์ด สลับแท็บ พับแชต)
    noise(0.075, { freq: 1950 + Math.random() * 500, sweepTo: 4200, q: 1.0, vol: 0.21, attack: 0.004 });
    noise(0.045, { start: 0.014, filterType: 'highpass', freq: 3600, q: 0.8, vol: 0.07 });
  },
  pan() {
    // เสียงฉากกระดาษเลื่อนซ้าย-ขวาเบาๆ (ไม่รกหู)
    noise(0.09, { freq: 900, sweepTo: 1800, q: 0.9, vol: 0.12, attack: 0.015 });
  },
  drama() {
    // [1/11 ดราม่า/คอมโบ] สั่นมือถือเบาๆ + เสียงแจ้งเตือนดราม่าพีค (คุมพีคไม่ให้แตกบนลำโพงเล็ก)
    [0, 0.15].forEach(s => {
      tone(152, 0.1, { type: 'sawtooth', start: s, vol: 0.13, filterFreq: 390 });
    });
    tone(659.25, 0.13, { type: 'triangle', start: 0.04, vol: 0.19, filterFreq: 2800 });
    tone(783.99, 0.13, { type: 'triangle', start: 0.14, vol: 0.19, filterFreq: 2800 });
    tone(987.77, 0.22, { type: 'triangle', start: 0.24, vol: 0.18, filterFreq: 3000 });
  },

  // === Core Gameplay SFX ===
  door() {
    // ประตูไม้หอพักปิด + กลอนคลิก + สัมผัสวางหุ่นกระดาษลงฉาก
    noise(0.055, { freq: 1400, sweepTo: 2400, q: 1.1, vol: 0.15 });
    tone(150, 0.14, { type: 'triangle', endFreq: 60, vol: 0.36 });
    noise(0.075, { freq: 390, q: 1.5, vol: 0.2 });
    tone(1180, 0.035, { type: 'square', start: 0.11, endFreq: 740, vol: 0.1, filterFreq: 1800 });
  },
  chat() {
    // เสียงไลน์เด้ง 2 จังหวะใสๆ + ใบกระดาษแชตเด้ง
    noise(0.045, { freq: 2100, sweepTo: 3600, q: 1.2, vol: 0.09 });
    tone(783.99, 0.09, { type: 'sine', vol: 0.24, endFreq: 880 });
    tone(1174.66, 0.14, { type: 'sine', start: 0.075, vol: 0.25, endFreq: 1244.5 });
  },
  cash() {
    // เสียงเหรียญกระทบจาน + ลิ้นชักเก็บค่าเช่า/ปรับเงิน
    tone(1318.5, 0.11, { type: 'triangle', vol: 0.24 });
    tone(1760, 0.19, { type: 'sine', start: 0.065, vol: 0.27 });
    tone(2637, 0.22, { type: 'sine', start: 0.11, vol: 0.14 });
  },
  oracle() {
    // ซุ้มหมอดูข้างหอ (ฆราวาส 100%: กรีดไพ่กระดาษ + โมบายลมเพนทาโทนิก ห้ามใช้ระฆังวัดหรือบทสวดพระ)
    noise(0.075, { freq: 2100, sweepTo: 4500, q: 0.9, vol: 0.22 });
    [0, 1, 2, 3].forEach(i => {
      const f = PO_PENTA[(i + Math.floor(Math.random() * 2)) % PO_PENTA.length];
      const s = 0.04 + i * 0.065;
      tone(f, 0.65, { type: 'sine', start: s, vol: 0.115 - i * 0.012, attack: 0.003 });
      tone(f * 2.0, 0.24, { type: 'sine', start: s, vol: 0.028, attack: 0.002 });
    });
  },
  stir() {
    // กดปั่นแชตให้ตีกัน (โทนกวนๆ โยนฟืน)
    tone(440, 0.09, { type: 'sawtooth', endFreq: 660, vol: 0.17, filterFreq: 1600 });
    tone(660, 0.14, { type: 'sawtooth', start: 0.08, endFreq: 990, vol: 0.19, filterFreq: 1800 });
    noise(0.11, { start: 0.07, freq: 1400, q: 1.2, vol: 0.13 });
  },
  ignore() {
    // แกล้งตายอ่านไม่ตอบ (บับเบิลจางหาย)
    tone(520, 0.16, { type: 'sine', endFreq: 310, vol: 0.19 });
    noise(0.14, { freq: 600, q: 0.8, vol: 0.08 });
  },
  morning() {
    // เช้าวันใหม่ คอร์ดอุ่นๆ + นกหอพักเบาๆ
    [349.23, 440, 523.25, 659.25].forEach((f, i) => {
      tone(f, 0.42, { type: 'triangle', start: i * 0.06, vol: 0.16, filterFreq: 2000 });
    });
    tone(1568, 0.07, { type: 'sine', start: 0.22, endFreq: 1976, vol: 0.09 });
    tone(1760, 0.09, { type: 'sine', start: 0.31, endFreq: 1480, vol: 0.08 });
  },
  win() {
    // อยู่รอดครบกำหนด แฟนแฟร์อุ่นๆ ชวนยิ้ม
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      tone(f, i === 3 ? 0.52 : 0.16, { type: 'triangle', start: i * 0.1, vol: 0.25, filterFreq: 2800 });
    });
    tone(1318.5, 0.46, { type: 'sine', start: 0.32, vol: 0.16 });
  },
  debt() {
    // เกมโอเวอร์สายเงินขาดมือ คอร์ดตกต่ำเศร้าปนฮา
    [392, 369.99, 349.23, 293.66].forEach((f, i) => {
      tone(f, i === 3 ? 0.58 : 0.18, { type: 'sawtooth', start: i * 0.16, vol: 0.17, filterFreq: 900 });
    });
  },
  police() {
    // ความเพ่งเล็งเต็ม 100 หอโดนปิด ไซเรนยาว
    for (let i = 0; i < 3; i++) {
      tone(660, 0.21, { type: 'sawtooth', start: i * 0.42, endFreq: 980, vol: 0.2, filterFreq: 1650 });
      tone(980, 0.21, { type: 'sawtooth', start: i * 0.42 + 0.21, endFreq: 660, vol: 0.2, filterFreq: 1650 });
    }
  },

  // === 11 เสียงดราม่า & คอมโบ (ปรับสมดุลความดังและย่านเสียงลำโพงมือถือแล้ว ไม่แตก ไม่ดันลิมิตเตอร์เกิน) ===
  mortar() {
    // [2/11] ป้าต้อยตำครกตีสอง ป๊อก-ป๊อก-ป๊อก
    [0, 0.16, 0.32].forEach((s, i) => {
      tone(295 + i * 18, 0.085, { type: 'triangle', start: s, endFreq: 125, vol: 0.31, attack: 0.003 });
      noise(0.055, { start: s, freq: 980, q: 2.8, vol: 0.17, attack: 0.003 });
    });
  },
  knock() {
    // [3/11] หมอต้นเคาะเพดาน / เจ้าหนี้เคาะประตู / ไรเดอร์เคาะเรียก (เสริมย่าน 200Hz ให้ชัดบนลำโพงมือถือ)
    [0, 0.17, 0.34].forEach(s => {
      tone(215, 0.075, { type: 'triangle', start: s, endFreq: 96, vol: 0.27, filterFreq: 950, attack: 0.003 });
      tone(132, 0.09, { type: 'sine', start: s, endFreq: 66, vol: 0.22, attack: 0.004 });
      noise(0.045, { start: s, freq: 620, q: 2.0, vol: 0.16, attack: 0.003 });
    });
  },
  bass() {
    // [4/11] ดีเจก้องเปิดเบสตึ้บทะลุกำแพง (คุมซับเบสไม่ให้กดเพลงวูบ + เติมฮาร์มอนิกกำแพงสั่นให้มือถือได้ยินชัด)
    [0, 0.22, 0.44].forEach(s => {
      tone(78, 0.18, { type: 'sine', start: s, endFreq: 45, vol: 0.31, attack: 0.006 });
      tone(156, 0.14, { type: 'triangle', start: s, endFreq: 82, vol: 0.21, filterFreq: 340, attack: 0.005 });
      noise(0.05, { start: s, filterType: 'lowpass', freq: 280, q: 1.3, vol: 0.09 });
    });
  },
  rage() {
    // [5/11] บีมเกมเมอร์ทุบโต๊ะ (ลดพีคซ้อนที่ t=0 ไม่ให้แตก + เติมเสียงของบนโต๊ะสะเทือน)
    tone(148, 0.16, { type: 'sawtooth', endFreq: 46, vol: 0.27, filterFreq: 450, attack: 0.004 });
    noise(0.13, { freq: 560, sweepTo: 250, q: 1.3, vol: 0.23, attack: 0.003 });
    tone(430, 0.055, { type: 'triangle', start: 0.045, endFreq: 255, vol: 0.11 });
  },
  cat() {
    // [6/11] น้องเนย / มาดามชบา / สมาคมทาสแมว (เสียงเหมียวกรองความถี่นุ่ม ไม่แหลมบาดหู)
    tone(620, 0.12, { type: 'triangle', endFreq: 980, vol: 0.2, filterFreq: 2400, attack: 0.014 });
    tone(980, 0.21, { type: 'triangle', start: 0.11, endFreq: 540, vol: 0.18, filterFreq: 2200, attack: 0.012 });
  },
  ghost() {
    // [7/11] น้องลดาผีสาวห้อง 404 แผ่ไอเย็น
    noise(0.62, { filterType: 'bandpass', freq: 520, sweepTo: 380, q: 3.8, vol: 0.15, attack: 0.1 });
    tone(440, 0.58, { type: 'sine', endFreq: 330, vol: 0.15, attack: 0.14 });
    tone(452, 0.56, { type: 'sine', endFreq: 322, vol: 0.1, attack: 0.17 });
  },
  chant() {
    // [8/11] อาจารย์คงลูกบ้านสายมูพึมพำตีสามในห้องพัก (ห้ามใช้กับซุ้มหมอดูข้างหอเด็ดขาด)
    tone(146.83, 0.52, { type: 'sawtooth', endFreq: 138.59, vol: 0.14, filterFreq: 420, attack: 0.08 });
    tone(220, 0.44, { type: 'triangle', start: 0.11, vol: 0.11, filterFreq: 580, attack: 0.06 });
    tone(2349.32, 0.18, { type: 'sine', start: 0.05, vol: 0.07, attack: 0.004 });
  },
  siren() {
    // [9/11] สายตรวจแวะหน้าหอ / เคสแจ้งตำรวจสั้น
    tone(700, 0.18, { type: 'sawtooth', endFreq: 1020, vol: 0.18, filterFreq: 1550, attack: 0.012 });
    tone(1020, 0.2, { type: 'sawtooth', start: 0.18, endFreq: 680, vol: 0.18, filterFreq: 1550, attack: 0.012 });
  },
  spark() {
    // [10/11] แอร์มือสองไฟตก/ไฟช็อต / ช่างตั้มซ่อมแอร์ (กรอง bandpass ลดเสียงจี๊ดบาดหูย่าน 3kHz)
    noise(0.075, { filterType: 'bandpass', freq: 2450, sweepTo: 3700, q: 1.6, vol: 0.21, attack: 0.003 });
    noise(0.06, { start: 0.09, filterType: 'bandpass', freq: 3100, sweepTo: 1850, q: 1.8, vol: 0.17, attack: 0.003 });
    tone(185, 0.17, { type: 'sawtooth', endFreq: 88, vol: 0.14, filterFreq: 560 });
  },
  combo() {
    // [11/11] ติดคอมโบผังห้อง 4 ทิศ (สติงเกอร์ 5 โน้ต + ประกายกระดาษ คุมโวลุ่มรวมไม่ให้พีคซ้อนเกินเพดาน)
    noise(0.06, { freq: 2400, sweepTo: 4200, q: 1.1, vol: 0.08, attack: 0.003 });
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      tone(f, i === 4 ? 0.3 : 0.2, { type: 'triangle', start: i * 0.058, vol: i === 4 ? 0.21 : 0.18, filterFreq: 3200 });
    });
    tone(2093, 0.26, { type: 'sine', start: 0.24, vol: 0.1, attack: 0.004 });
  },
  click() {
    tone(680, 0.03, { type: 'triangle', endFreq: 420, vol: 0.12 });
  },

  // === เสียงใหม่สำหรับระบบ V.1 ชุดใหญ่ (0 KB สังเคราะห์สด) ===
  bad() {
    // ป้ายเตือนแดง / กดไม่ได้ / เงินไม่พอ / เตือนสายหรูเข้าห้องดูจน / ขาใหญ่ดื้อไม่ยอมย้าย
    noise(0.05, { freq: 520, sweepTo: 320, q: 1.5, vol: 0.12, attack: 0.003 });
    tone(246.94, 0.085, { type: 'triangle', endFreq: 185, vol: 0.22, filterFreq: 950, attack: 0.004 });
    tone(174.61, 0.13, { type: 'triangle', start: 0.075, endFreq: 123.47, vol: 0.23, filterFreq: 850, attack: 0.004 });
  },
  furn() {
    // วางเฟอร์นิเจอร์แต่งห้อง 4 ช่อง / ติดตั้งอัปเกรดในห้อง (เสียงวางพร็อพไม้เข้ามุม + โน้ตอุ่น)
    tone(175, 0.085, { type: 'triangle', endFreq: 95, vol: 0.25, attack: 0.003 });
    noise(0.055, { freq: 1350, sweepTo: 2250, q: 1.2, vol: 0.14, attack: 0.004 });
    tone(587.33, 0.1, { type: 'triangle', start: 0.055, vol: 0.17, filterFreq: 2400 });
    tone(880, 0.17, { type: 'sine', start: 0.12, vol: 0.18 });
  },
  gradeUp() {
    // อัปเกรดระดับห้องขยับขึ้น (ดูจน -> ธรรมดา -> หรูดูดี) หรือต่อเติมชั้นตึก/ส่วนกลางสำเร็จ
    noise(0.06, { freq: 2000, sweepTo: 3800, q: 1.0, vol: 0.1, attack: 0.004 });
    [523.25, 659.25, 987.77].forEach((f, i) => {
      tone(f, i === 2 ? 0.28 : 0.12, { type: 'triangle', start: i * 0.065, vol: 0.2, filterFreq: 2900 });
    });
    tone(1567.98, 0.24, { type: 'sine', start: 0.16, vol: 0.11 });
  },
  refund() {
    // ซื้อเฟอร์นิเจอร์ทับชิ้นเดิมและขายของเก่าคืนเงิน 50% (เสียงพับของเก่า + เหรียญทอนกริ๊งสั้น)
    noise(0.06, { freq: 1850, sweepTo: 1050, q: 1.1, vol: 0.13, attack: 0.004 });
    tone(175, 0.075, { type: 'triangle', start: 0.015, endFreq: 108, vol: 0.2 });
    tone(1567.98, 0.095, { type: 'triangle', start: 0.08, vol: 0.19 });
    tone(2093, 0.17, { type: 'sine', start: 0.135, vol: 0.2 });
  },
  move() {
    // สั่งย้ายลูกบ้านไปห้องว่าง (เสียงเลื่อนกล่องกระดาษ + ประตูงับเข้าห้องใหม่)
    noise(0.11, { freq: 840, sweepTo: 1700, q: 1.0, vol: 0.16, attack: 0.01 });
    tone(392, 0.09, { type: 'triangle', start: 0.035, endFreq: 523.25, vol: 0.18 });
    tone(158, 0.1, { type: 'triangle', start: 0.12, endFreq: 72, vol: 0.25 });
  },
  swap() {
    // สั่งสลับห้องระหว่าง 2 คน (เสียงฉากกระดาษสวนกันซ้าย-ขวา 2 จังหวะ)
    noise(0.08, { freq: 950, sweepTo: 1950, q: 1.1, vol: 0.15, attack: 0.008 });
    noise(0.08, { start: 0.095, freq: 1950, sweepTo: 950, q: 1.1, vol: 0.15, attack: 0.008 });
    tone(440, 0.085, { type: 'triangle', start: 0.02, endFreq: 587.33, vol: 0.17 });
    tone(587.33, 0.1, { type: 'triangle', start: 0.115, endFreq: 440, vol: 0.17 });
  },
  zoomOut() {
    // ซูมออกดูตึก 5 ชั้นมุมกว้าง (overview)
    noise(0.13, { freq: 2200, sweepTo: 780, q: 0.85, vol: 0.15, attack: 0.012 });
    tone(587.33, 0.13, { type: 'sine', endFreq: 392, vol: 0.14 });
  },
  zoomIn() {
    // ซูมกลับเข้าดูตึกรายชั้น
    noise(0.12, { freq: 800, sweepTo: 2250, q: 0.9, vol: 0.15, attack: 0.01 });
    tone(392, 0.12, { type: 'sine', endFreq: 587.33, vol: 0.15 });
  },
  zoom() {
    // สลับเสียงซูมตึก 5 ชั้นอัตโนมัติตามสถานะ state.overview
    if (state.overview) SFX.zoomOut();
    else SFX.zoomIn();
  },
  unlock404() {
    // คืนปลดห้องปริศนา 404 (ยันต์กระดาษคลาย + กลอนไม้เก่าแง้มออก + ลมเย็นลึกลับพัดวูบ)
    noise(0.085, { freq: 1950, sweepTo: 3400, q: 1.1, vol: 0.17, attack: 0.004 });
    tone(215, 0.12, { type: 'triangle', start: 0.055, endFreq: 92, vol: 0.23, attack: 0.004 });
    noise(0.44, { start: 0.12, filterType: 'bandpass', freq: 560, sweepTo: 360, q: 3.4, vol: 0.14, attack: 0.07 });
    tone(493.88, 0.4, { type: 'sine', start: 0.14, endFreq: 369.99, vol: 0.14, attack: 0.07 });
    tone(739.99, 0.34, { type: 'sine', start: 0.21, vol: 0.08, attack: 0.06 });
  },
  eventScene() {
    // เปิดภาพฉากนิ่งประกอบอีเวนต์ใหญ่ (เจ๊ปุ๊กบุกหอ / บิลน้ำไฟช็อกโลก / ปาร์ตี้วัน 42)
    noise(0.12, { freq: 1100, sweepTo: 2850, q: 0.85, vol: 0.19, attack: 0.008 });
    [392, 523.25, 659.25, 783.99].forEach((f, i) => {
      tone(f, i === 3 ? 0.28 : 0.12, { type: 'triangle', start: 0.03 + i * 0.055, vol: 0.17, filterFreq: 2600 });
    });
  },
  stamp() {
    // ปั๊มตราแชร์การ์ดสรุปเจ้าของหอ / ประทับตราโปสการ์ด
    tone(138, 0.09, { type: 'triangle', endFreq: 54, vol: 0.34, attack: 0.002 });
    noise(0.065, { freq: 680, sweepTo: 320, q: 1.5, vol: 0.23, attack: 0.002 });
    noise(0.04, { start: 0.11, freq: 2400, sweepTo: 3500, q: 1.2, vol: 0.08 });
    tone(1046.5, 0.15, { type: 'sine', start: 0.09, vol: 0.11 });
  },

  // === กิจกรรมลูกบ้านในห้อง (พักอัตโนมัติในโหมดซูมออก overview) ===
  wash() {
    noise(0.34, { filterType: 'lowpass', freq: 900, q: 0.7, vol: 0.12, attack: 0.06 });
    noise(0.1, { start: 0.18, freq: 1500, sweepTo: 700, q: 1.1, vol: 0.15 });
    tone(220, 0.12, { type: 'sine', start: 0.2, endFreq: 150, vol: 0.1 });
  },
  noodle() {
    noise(0.12, { filterType: 'highpass', freq: 2600, q: 0.9, vol: 0.16 });
    noise(0.46, { start: 0.12, freq: 3100, q: 0.6, vol: 0.07, attack: 0.12 });
    tone(300, 0.08, { type: 'triangle', start: 0.05, endFreq: 240, vol: 0.11 });
  },
  swipe() {
    noise(0.06, { freq: 2400, sweepTo: 3400, q: 1.4, vol: 0.1 });
    tone(880, 0.05, { type: 'sine', start: 0.09, vol: 0.1 });
    tone(1320, 0.07, { type: 'sine', start: 0.13, vol: 0.08 });
  },
  listen() {
    noise(0.28, { filterType: 'lowpass', freq: 420, q: 1.4, vol: 0.1, attack: 0.08 });
    noise(0.2, { start: 0.25, freq: 700, q: 0.8, vol: 0.06 });
  },
  tv() {
    for (let i = 0; i < 4; i++) {
      tone(190 + (i % 2) * 40, 0.1, { type: 'sawtooth', start: i * 0.11, vol: 0.07, filterFreq: 900 });
    }
    noise(0.42, { freq: 1200, q: 0.5, vol: 0.05 });
  },
  steps() {
    [0, 0.24, 0.5].forEach(s => {
      noise(0.06, { start: s, freq: 520, q: 1.8, vol: 0.1 });
      tone(95, 0.05, { type: 'sine', start: s, endFreq: 60, vol: 0.12 });
    });
  },

  // === โหมดสอนเล่นของเฮียชัย (3 วันแรก) ===
  tut() {
    tone(783.99, 0.12, { type: 'sine', vol: 0.18 });
    tone(1046.5, 0.26, { type: 'sine', start: 0.1, vol: 0.16 });
  },
  tutStep() {
    tone(659.25, 0.09, { type: 'triangle', vol: 0.16 });
    tone(987.77, 0.18, { type: 'triangle', start: 0.08, vol: 0.15 });
  },
  tutDone() {
    [523.25, 659.25, 783.99].forEach((f, i) => {
      tone(f, 0.3, { type: 'triangle', start: i * 0.07, vol: 0.16 });
    });
    noise(0.18, { start: 0.16, freq: 2600, sweepTo: 1400, q: 0.8, vol: 0.08 });
  },
  tutSkip() {
    noise(0.16, { freq: 1800, sweepTo: 3200, q: 0.9, vol: 0.14 });
    tone(520, 0.1, { type: 'sine', start: 0.04, endFreq: 340, vol: 0.1 });
  },
};

export function isSecretSfx(name) {
  return SECRET_SFX.has(name);
}

function shouldBlockSpoiler(name, opts) {
  if (!SECRET_SFX.has(name)) return false;
  if (opts.phase === 'interview' || opts.applicant) return true;
  if (opts.guardSpoiler && !opts.joined && !opts.known) return true;
  return false;
}

// ชื่อเสียงที่มีจริงในชุดเสียงสังเคราะห์ (ข้อมูลเรื่องเล่าอ้างเสียงที่ยังไม่มีได้ จะข้ามไปจนกว่าทีมเสียงเพิ่ม)
export const hasSfx = name => typeof name === 'string' && Object.prototype.hasOwnProperty.call(SFX, name);

export function playSfx(name, pan = 0) {
  if (!name || state.sfxMuted) return false;
  if (doc?.hidden) return false;

  let opts = {};
  if (typeof name === 'object') {
    opts = name;
    pan = opts.pan;
    name = opts.name ?? opts.n;
  } else if (typeof pan === 'object' && pan !== null) {
    opts = pan;
    pan = opts.pan;
  }
  if (!name) return false;

  // กฎห้ามสปอยล์: ห้ามยิงเสียงความลับตอนสัมภาษณ์ผู้สมัครหน้าหอ หรือก่อนลูกบ้านย้ายเข้า/ความลับแตก
  if (shouldBlockSpoiler(name, opts)) {
    if (!opts.fallback) return false;
    name = opts.fallback;
  }

  // เสียงกิจกรรมลูกบ้านพาสซีฟ: พักอัตโนมัติในโหมดซูมออก overview หรือตั้งค่าลดการเคลื่อนไหว
  const isLife = Boolean(
    opts.ambient ||
    opts.kind === 'life' ||
    (PASSIVE_LIFE_SFX.has(name) && opts.source !== 'case' && !opts.force)
  );
  if (isLife) {
    if (state.overview || reducedMotion) return false;
    const t = nowMs();
    if (t - lastAmbientAt < AMBIENT_COOLDOWN_MS) return false;
    lastAmbientAt = t;
  }

  const now = nowMs();
  if (now - (lastPlayed[name] || 0) < 45) return false;
  lastPlayed[name] = now;

  // คำนวณค่าแพนห้อง (รองรับทั้ง pan ตรงๆ, col 1/2/3, และ pos404 สุ่มซ้าย/กลาง/ขวา)
  let resolvedPan = 0;
  if (typeof pan === 'number' && Number.isFinite(pan)) {
    resolvedPan = clamp(pan, -1, 1);
  } else if (opts.col != null) {
    resolvedPan = panForCol(opts.col);
  } else if (opts.pos404 != null) {
    resolvedPan = panForCol(opts.pos404);
  }

  const isRoomSound = Boolean(
    resolvedPan !== 0 ||
    opts.room ||
    opts.col != null ||
    opts.pos404 != null ||
    isLife ||
    ROOM_NATIVE_SFX.has(name)
  );

  const c = ensureCtx();
  if (!c) return false;

  const fn = SFX[name] || SFX.click;
  const prevBus = activeBus;
  activeBus = isRoomSound ? getRoomLane(c, resolvedPan) : uiSfxGain;
  try {
    fn();
    return true;
  } catch {
    return false;
  } finally {
    activeBus = prevBus;
  }
}

// ตัวช่วยสำหรับเสียงกิจกรรมลูกบ้านในห้อง (ติดป้าย ambient ให้อัตโนมัติ พักทันทีเมื่ออยู่ใน overview)
export function playLifeSfx(name, panOrOpts = 0) {
  const base = typeof panOrOpts === 'object' && panOrOpts !== null ? panOrOpts : { pan: panOrOpts };
  return playSfx({ ...base, name, ambient: true, room: true });
}

// ตัวช่วยสำหรับเสียงเคสดราม่า/คอมโบ/ความลับลูกบ้าน (ติดตัวกันสปอยล์หน้าหอให้อัตโนมัติ)
export function playCaseSfx(name, opts = {}) {
  const { joined = true, known = false, phase = 'evening', fallback = 'chat', ...rest } = opts;
  return playSfx({ ...rest, name, joined, known, phase, fallback, guardSpoiler: true, source: 'case' });
}

// === Adaptive Procedural 42-Day BGM (Morning Cozy Lo-Fi / Evening Gossip Groove + Weeks 5-6 Section B) ===
const MORNING_CHORDS_A = [
  [174.61, 220.0, 261.63, 329.63], // Fmaj7
  [164.81, 196.0, 246.94, 293.66], // Em7
  [146.83, 174.61, 220.0, 261.63], // Dm7
  [130.81, 164.81, 196.0, 246.94], // Cmaj7
];
const MORNING_MELODY_A = [523.25, 0, 659.25, 587.33, 440, 0, 523.25, 0, 587.33, 0, 523.25, 440, 392, 0, 440, 0];

// ท่อนสลับเบาๆ ช่วงสัปดาห์ 5-6 (วันที่ 29-42+): คอร์ดอุ่นคลี่คลายไม่ให้ลูปสั้นซ้ำเดิมตลอด 42 วัน
const MORNING_CHORDS_B = [
  [146.83, 174.61, 220.0, 261.63], // Dm7
  [196.0, 246.94, 293.66, 349.23], // G7
  [164.81, 196.0, 246.94, 329.63], // Em7
  [174.61, 220.0, 261.63, 349.23], // Fadd9
];
const MORNING_MELODY_B = [659.25, 0, 587.33, 523.25, 587.33, 0, 659.25, 0, 783.99, 0, 659.25, 587.33, 523.25, 0, 440, 0];

const EVENING_BASS_A = [110, 0, 110, 130.81, 146.83, 0, 130.81, 98, 110, 0, 146.83, 164.81, 130.81, 0, 98, 0];
const EVENING_PLUCK_A = [0, 440, 0, 523.25, 0, 587.33, 523.25, 0, 0, 440, 0, 659.25, 587.33, 0, 523.25, 0];

// ท่อนสลับตอนค่ำช่วงสัปดาห์ 5-6 (วันที่ 29-42+): เดินเบสขยับขึ้นคู่ที่ 4 เพิ่มสีสันโค้งสุดท้ายแบบประหยัดแบต
const EVENING_BASS_B = [146.83, 0, 146.83, 164.81, 174.61, 0, 164.81, 130.81, 146.83, 0, 130.81, 110, 98, 0, 110, 0];
const EVENING_PLUCK_B = [0, 523.25, 0, 659.25, 0, 587.33, 440, 0, 0, 587.33, 0, 659.25, 783.99, 0, 659.25, 0];

function tickBgm() {
  if (state.bgmMuted || !state.unlocked || state.bgmMode === 'off' || doc?.hidden) return;
  const step = bgmStep++;
  const lateWeeks = state.day >= 29;
  const useSectionB = lateWeeks && (Math.floor(step / 16) % 2 === 1);

  if (state.bgmMode === 'morning') {
    const chords = useSectionB ? MORNING_CHORDS_B : MORNING_CHORDS_A;
    const melody = useSectionB ? MORNING_MELODY_B : MORNING_MELODY_A;
    if (step % 4 === 0) {
      const chord = chords[Math.floor((step % 16) / 4)];
      chord.forEach(f => tone(f, 1.3, { type: 'sine', vol: 0.14, attack: 0.08, bus: 'bgm' }));
      if (useSectionB && step % 16 === 0) {
        tone(1567.98, 0.55, { type: 'sine', start: 0.06, vol: 0.05, attack: 0.02, bus: 'bgm' });
      }
    }
    const mel = melody[step % melody.length];
    if (mel) tone(mel, 0.34, { type: 'triangle', vol: 0.12, filterFreq: 1450, bus: 'bgm' });
    if (step % 4 === 2) noise(0.03, { freq: 2200, q: 2, vol: 0.055, bus: 'bgm' });
  } else if (state.bgmMode === 'evening') {
    const tense = state.heatLevel >= 70;
    const bassSeq = useSectionB ? EVENING_BASS_B : EVENING_BASS_A;
    const pluckSeq = useSectionB ? EVENING_PLUCK_B : EVENING_PLUCK_A;
    const b = bassSeq[step % bassSeq.length];
    if (b) tone(b, 0.24, { type: 'triangle', vol: tense ? 0.29 : 0.25, filterFreq: tense ? 620 : 480, bus: 'bgm' });
    const p = pluckSeq[step % pluckSeq.length];
    if (p) tone(p, 0.16, { type: 'sine', vol: 0.135, bus: 'bgm' });
    if (step % 2 === 1) noise(0.025, { freq: tense ? 3800 : 3200, q: 3, vol: tense ? 0.075 : 0.05, bus: 'bgm' });
    if (step % 4 === 0) tone(68, 0.1, { type: 'sine', endFreq: 38, vol: tense ? 0.27 : 0.21, bus: 'bgm' });
    if (useSectionB && step % 8 === 6) tone(740, 0.04, { type: 'triangle', endFreq: 460, vol: 0.055, bus: 'bgm' });
    // เมื่อ Heat >= 70% เพิ่มจังหวะชีพจรตึงเครียดเบาๆ ให้รู้สึกตำรวจใกล้ลง
    if (tense && step % 4 === 2) tone(82, 0.09, { type: 'sine', endFreq: 48, vol: 0.17, bus: 'bgm' });
  }
}

function restartBgmLoop() {
  if (bgmTimer) {
    clearInterval(bgmTimer);
    bgmTimer = null;
  }
  if (state.bgmMode === 'off' || state.bgmMuted || !state.unlocked) return;
  const ms = state.bgmMode === 'evening' ? (state.heatLevel >= 70 ? 255 : 285) : 340;
  bgmTimer = setInterval(tickBgm, ms);
}

export function setBgm(mode, { manual = true } = {}) {
  if (mode && typeof mode === 'object') {
    manual = mode.manual ?? true;
    mode = mode.mode ?? mode.bgm;
  }
  const next = mode === 'morning' || mode === 'evening' ? mode : 'off';
  if (manual) state.manualBgm = true;
  if (state.bgmMode === next) return state.bgmMode;
  state.bgmMode = next;
  bgmStep = 0;
  restartBgmLoop();
  return state.bgmMode;
}

export function setOverview(overview) {
  state.overview = !!overview;
  return state.overview;
}

export function setTutorialDuck(active, reduction = TUTORIAL_DUCK_REDUCTION) {
  const nextTut = !!active;
  const nextRed = Number.isFinite(reduction) ? clamp(reduction, 0, 0.9) : TUTORIAL_DUCK_REDUCTION;
  if (state.tutorial === nextTut && state.duckReduction === nextRed) return state.bgmScale;
  state.tutorial = nextTut;
  state.duckReduction = nextRed;
  syncBgmGainNode(0.12);
  return state.bgmScale;
}

// ฟังก์ชันหลักสำหรับซิงก์สถานะฉากจาก ui.js เฉพาะตอนเปลี่ยนช่วงเวลา / ค่าเพ่งเล็ง / ซูมตึก 5 ชั้น / วัน / บทสอน
export function syncScene(info = {}) {
  if (!info || typeof info !== 'object') return getState();
  state.directSync = true;
  if (appObserver) {
    appObserver.disconnect();
    appObserver = null;
  }

  if ('overview' in info) {
    state.overview = !!info.overview;
  }
  if (Number.isFinite(info.day) && info.day >= 1) {
    state.day = Math.floor(info.day);
  }
  if ('tutorial' in info) {
    const wasTut = state.tutorial;
    state.tutorial = !!info.tutorial;
    if (wasTut !== state.tutorial) syncBgmGainNode(0.14);
  }
  if (Number.isFinite(info.heat)) {
    const nextHeat = clamp(info.heat, 0, 100);
    const crossedTension = (state.heatLevel >= 70) !== (nextHeat >= 70);
    state.heatLevel = nextHeat;
    if (crossedTension && state.bgmMode === 'evening') restartBgmLoop();
  }
  if ('phase' in info && !state.manualBgm) {
    const p = info.phase;
    const nextBgm = p === 'evening' || p === 'night'
      ? 'evening'
      : p === 'morning'
        ? 'morning'
        : 'off';
    setBgm(nextBgm, { manual: false });
  }
  return getState();
}

// ตัวซิงก์สำรองจาก DOM (ทำงานเฉพาะตอนเปลี่ยนหน้าใหญ่ก่อน ui.js ต่อสาย syncScene ในช่วง 3 และหยุดถาวรทันทีเมื่อ syncScene ถูกเรียก)
function syncBgmFromDom() {
  if (!doc || state.directSync) return;
  const heBar = doc.querySelector('.g .he');
  const nextHeat = heBar ? parseFloat(heBar.style.width) || 0 : 0;
  const crossedTension = (state.heatLevel >= 70) !== (nextHeat >= 70);
  state.heatLevel = nextHeat;

  const topSpan = doc.querySelector('header .top > span')?.textContent || '';
  const isTut = topSpan.includes('วันสอน') || !!doc.querySelector('.tut');
  if (isTut !== state.tutorial) {
    state.tutorial = isTut;
    syncBgmGainNode(0.14);
  }
  const dayMatch = topSpan.match(/วันที่\s+(\d+)/);
  if (dayMatch) state.day = parseInt(dayMatch[1], 10) || 1;
  else if (isTut) state.day = 1;

  const scene = doc.querySelector('.scene');
  state.overview = !!scene?.classList?.contains('overview');

  if (crossedTension && state.bgmMode === 'evening') restartBgmLoop();
  if (state.manualBgm) return;

  const over = doc.querySelector('.end');
  if (!scene || over) {
    setBgm('off', { manual: false });
  } else if (scene.classList.contains('night')) {
    setBgm('evening', { manual: false });
  } else {
    setBgm('morning', { manual: false });
  }
}

// === ระบบตั้งค่าเสียง 3 จังหวะ (เปิดครบ all -> เฉพาะเอฟเฟกต์ sfx -> ปิดเสียง off) บนคีย์เดิม rentrumors.audio.v1 ===
export function cycleAudioMode() {
  const idx = AUDIO_MODES.indexOf(state.mode);
  const next = AUDIO_MODES[(idx + 1) % AUDIO_MODES.length];
  return setAudioMode(next, { feedback: true });
}

// คงชื่อ toggleMute เดิมไว้เพื่อไม่ให้การ import ใน src/ui.js พัง โดยหมุนครบ 3 จังหวะ (all -> sfx -> off)
export function toggleMute(forceMode) {
  if (typeof forceMode === 'string' && AUDIO_MODES.includes(forceMode)) {
    return setAudioMode(forceMode, { feedback: true });
  }
  return cycleAudioMode();
}

export function setAudioMode(nextMode, { feedback = false } = {}) {
  const target = AUDIO_MODES.includes(nextMode) ? nextMode : 'all';
  applyModeFlags(target);
  savePref();

  if (!state.muted) {
    ensureCtx();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }
  if (masterGain && ctx) {
    masterGain.gain.setTargetAtTime(state.muted ? 0 : 1, ctx.currentTime, 0.04);
    syncBgmGainNode(0.04);
    if (state.muted) {
      setTimeout(() => {
        if (state.muted && ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
      }, 160);
    }
  }
  restartBgmLoop();
  if (feedback && !state.sfxMuted) playSfx('paper');
  return state.mode;
}

// === เชื่อม Event, สัมผัสกระดาษอัตโนมัติ และปลดล็อกเสียงบนมือถือ/คอม ===
function unlock() {
  if (!state.muted) ensureCtx();
  state.unlocked = true;
  if (!state.directSync) syncBgmFromDom();
  syncBgmGainNode(0.06);
  restartBgmLoop();
}

if (win) {
  win.addEventListener('pointerdown', unlock, { once: true, passive: true });
  win.addEventListener('keydown', unlock, { once: true, passive: true });
  win.addEventListener('rr:sfx', e => playSfx(e?.detail));
  win.addEventListener('rr:bgm', e => setBgm(e?.detail, { manual: typeof e?.detail === 'object' ? (e.detail.manual ?? true) : true }));
  win.addEventListener('rr:scene', e => syncScene(e?.detail));
  win.addEventListener('rr:audio-mode', e => {
    const m = typeof e?.detail === 'string' ? e.detail : e?.detail?.mode;
    if (m && AUDIO_MODES.includes(m)) setAudioMode(m, { feedback: e?.detail?.feedback ?? true });
    else cycleAudioMode();
  });
}

if (doc) {
  // สัมผัสกระดาษ/ปุ่มพื้นฐานอัตโนมัติ (ข้ามปุ่มที่ถูกปิดหรือถูกล็อกช่วงบทสอน)
  doc.addEventListener('click', e => {
    const b = e.target?.closest?.('[data-act]');
    if (!b || b.disabled || b.classList?.contains('tut-off') || b.getAttribute('aria-disabled') === 'true') return;
    const act = b.dataset.act || '';
    if (act.startsWith('pan:')) {
      playSfx('pan');
    } else if (act === 'report') {
      playSfx('stamp');
    } else if (
      act === 'hide' || act === 'close' || act === 'help' || act === 'oracle' ||
      act === 'alm' || act === 'set' ||
      act.startsWith('ask:') || act.startsWith('place:') || act.startsWith('rtab:') || act.startsWith('tab:')
    ) {
      playSfx('paper');
    }
  }, { passive: true });

  doc.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; }
      if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
      return;
    }
    if (!state.muted) {
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
      if (masterGain && ctx) masterGain.gain.setTargetAtTime(1, ctx.currentTime, 0.08);
      syncBgmGainNode(0.08);
      restartBgmLoop();
    }
  });

  const appEl = doc.getElementById('app');
  if (appEl && typeof MutationObserver !== 'undefined') {
    // เฝ้าเฉพาะ childList ระดับบนสุดสำรองไว้ก่อน ui.js เรียก syncScene ในช่วง 3 (ไม่จับการเลื่อนตึก และตัดทิ้งทันทีเมื่อ syncScene ทำงาน)
    appObserver = new MutationObserver(() => { if (!state.directSync) syncBgmFromDom(); });
    appObserver.observe(appEl, { childList: true });
  }
}

export function getState() {
  return {
    ...state,
    modeLabel: AUDIO_MODE_LABELS[state.mode],
    sfxList: Object.keys(SFX),
    secretSfxList: [...SECRET_SFX],
  };
}

if (win) {
  win.rrAudio = {
    playSfx,
    playLifeSfx,
    playCaseSfx,
    setBgm,
    syncScene,
    setOverview,
    setTutorialDuck,
    setAudioMode,
    cycleAudioMode,
    toggleMute,
    panForCol,
    isSecretSfx,
    getState,
    AUDIO_MODES,
    AUDIO_MODE_LABELS,
  };
}
