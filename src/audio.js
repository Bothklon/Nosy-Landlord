// หอนี้มีเรื่อง (Rent & Rumors) — Web Audio Procedural SFX & Adaptive BGM Engine
// ธีมเสียง: Thai Paper-Cut Theater & Cozy-Chaotic Apartment (เชื่อมจักรวาล Paper Oracle)
// ฟัง event บน window: 'rr:sfx' (detail: ชื่อเสียง) และ 'rr:bgm' (detail: 'morning' | 'evening' | 'off')

const STORE_KEY = 'rentrumors.audio.v1';
const Ctx = window.AudioContext || window.webkitAudioContext;

const state = {
  muted: false,
  bgmMode: 'off',
  manualBgm: false,
  unlocked: false,
  heatLevel: 0,
};

try {
  const saved = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
  if (saved && typeof saved.muted === 'boolean') state.muted = saved.muted;
} catch {}

let ctx = null;
let masterGain = null;
let sfxGain = null;
let bgmGain = null;
let panGain = null;
let noiseBuffer = null;
let bgmTimer = null;
let bgmStep = 0;
const lastPlayed = Object.create(null);

function savePref() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify({ muted: state.muted }));
  } catch {}
}

function ensureCtx() {
  if (!Ctx) return null;
  if (!ctx) {
    ctx = new Ctx();
    masterGain = ctx.createGain();
    sfxGain = ctx.createGain();
    bgmGain = ctx.createGain();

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
    limiter.release.value = 0.2;

    masterGain.gain.value = state.muted ? 0 : 1;
    sfxGain.gain.value = 0.55;
    bgmGain.gain.value = 0.16;

    // SFX ผ่านตัวจัดตำแหน่งซ้าย-ขวา เพื่อให้เสียงกิจกรรมมาจากฝั่งห้องจริง
    if (ctx.createStereoPanner) panGain = ctx.createStereoPanner();

    sfxGain.connect(panGain || masterGain);
    if (panGain) panGain.connect(masterGain);
    bgmGain.connect(masterGain);
    masterGain.connect(warmLp);
    warmLp.connect(limiter);
    limiter.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  state.unlocked = true;
  return ctx;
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
  vol = 0.3,
  endFreq = null,
  attack = 0.008,
  bus = 'sfx',
  filterFreq = null,
  detune = 0,
} = {}) {
  const c = ensureCtx();
  if (!c || state.muted) return;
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
  gain.connect(bus === 'bgm' ? bgmGain : sfxGain);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

// ตัวช่วยสร้างเสียงนอยส์กรองความถี่ (กระดาษพับ, ประตู, ครก, เคาะ, ลมผี, ไฟช็อต)
function noise(dur, {
  start = 0,
  vol = 0.25,
  filterType = 'bandpass',
  freq = 800,
  sweepTo = null,
  q = 2,
  attack = 0.006,
  bus = 'sfx',
} = {}) {
  const c = ensureCtx();
  if (!c || state.muted) return;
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
  gain.connect(bus === 'bgm' ? bgmGain : sfxGain);
  src.start(t0, Math.random() * 0.35);
  src.stop(t0 + dur + 0.02);
}

// โน้ตเพนทาโทนิกเชื่อมจักรวาล Paper Oracle (โมบายลมหน้าร้านตำหนักแก้กรรม — ฆราวาส ไม่ใช่ระฆังวัด)
const PO_PENTA = [1568, 1760, 2093, 2349, 2637];

// คลัง SFX ครบชุด Paper-Cut Theater + M1 + M2/M3
const SFX = {
  // === Paper-Cut Theater Tactile SFX ===
  paper() {
    // เสียงพลิก/พับกระดาษสาแบบโรงละครกระดาษตัด (เปิด/ปิดการ์ด พับแชต)
    noise(0.075, { freq: 1950 + Math.random() * 500, sweepTo: 4200, q: 1.0, vol: 0.22, attack: 0.004 });
    noise(0.045, { start: 0.014, filterType: 'highpass', freq: 3600, q: 0.8, vol: 0.08 });
  },
  pan() {
    // เสียงฉากกระดาษเลื่อนซ้าย-ขวาเบาๆ (ไม่รกหู)
    noise(0.09, { freq: 900, sweepTo: 1800, q: 0.9, vol: 0.12, attack: 0.015 });
  },
  drama() {
    // สั่นมือถือเบาๆ + เสียงแจ้งเตือนดราม่า (เชื่อมกลิ่นอาย dramaAlert จาก Paper Oracle)
    [0, 0.16].forEach(s => {
      tone(148, 0.11, { type: 'sawtooth', start: s, vol: 0.14, filterFreq: 380 });
    });
    tone(659, 0.14, { type: 'triangle', start: 0.04, vol: 0.22 });
    tone(784, 0.14, { type: 'triangle', start: 0.14, vol: 0.22 });
    tone(988, 0.24, { type: 'triangle', start: 0.24, vol: 0.2 });
  },

  // === M1 Core (เชื่อมกับ src/ui.js แล้ว) ===
  door() {
    // ประตูไม้หอพักปิด + กลอนคลิก + สัมผัสวางหุ่นกระดาษลงฉาก
    noise(0.055, { freq: 1400, sweepTo: 2400, q: 1.1, vol: 0.16 });
    tone(145, 0.14, { type: 'triangle', endFreq: 58, vol: 0.42 });
    noise(0.08, { freq: 380, q: 1.5, vol: 0.24 });
    tone(1200, 0.035, { type: 'square', start: 0.11, endFreq: 750, vol: 0.11, filterFreq: 1800 });
  },
  chat() {
    // เสียงไลน์เด้ง 2 จังหวะใสๆ + ใบกระดาษแชตเด้ง
    noise(0.045, { freq: 2100, sweepTo: 3600, q: 1.2, vol: 0.1 });
    tone(784, 0.09, { type: 'sine', vol: 0.26, endFreq: 880 });
    tone(1175, 0.14, { type: 'sine', start: 0.075, vol: 0.28, endFreq: 1245 });
  },
  cash() {
    // เสียงเหรียญกระทบจาน + ลิ้นชักเก็บค่าเช่า/ปรับเงิน
    tone(1318, 0.11, { type: 'triangle', vol: 0.26 });
    tone(1760, 0.2, { type: 'sine', start: 0.065, vol: 0.3 });
    tone(2637, 0.24, { type: 'sine', start: 0.11, vol: 0.15 });
  },
  oracle() {
    // โต๊ะหมอดูข้างหอ (Crossover Paper Oracle: กรีดไพ่กระดาษ + โมบายลมเพนทาโทนิกฆราวาส ห้ามใช้ระฆังวัด)
    noise(0.075, { freq: 2100, sweepTo: 4600, q: 0.9, vol: 0.24 });
    [0, 1, 2, 3].forEach(i => {
      const f = PO_PENTA[(i + Math.floor(Math.random() * 2)) % PO_PENTA.length];
      const s = 0.04 + i * 0.065;
      tone(f, 0.7, { type: 'sine', start: s, vol: 0.12 - i * 0.012, attack: 0.003 });
      tone(f * 2.76, 0.28, { type: 'sine', start: s, vol: 0.03, attack: 0.002 });
    });
  },
  stir() {
    // กดปั่นแชตให้ตีกัน (โทนกวนๆ โยนฟืน)
    tone(440, 0.09, { type: 'sawtooth', endFreq: 660, vol: 0.18, filterFreq: 1600 });
    tone(660, 0.14, { type: 'sawtooth', start: 0.08, endFreq: 990, vol: 0.2, filterFreq: 1800 });
    noise(0.12, { start: 0.07, freq: 1400, q: 1.2, vol: 0.14 });
  },
  ignore() {
    // แกล้งตายอ่านไม่ตอบ (บับเบิลจางหาย)
    tone(520, 0.16, { type: 'sine', endFreq: 310, vol: 0.2 });
    noise(0.14, { freq: 600, q: 0.8, vol: 0.08 });
  },
  morning() {
    // เช้าวันใหม่ คอร์ดอุ่นๆ + นกหอพักเบาๆ
    [349.23, 440, 523.25, 659.25].forEach((f, i) => {
      tone(f, 0.45, { type: 'triangle', start: i * 0.06, vol: 0.18, filterFreq: 2000 });
    });
    tone(1568, 0.07, { type: 'sine', start: 0.22, endFreq: 1976, vol: 0.1 });
    tone(1760, 0.09, { type: 'sine', start: 0.31, endFreq: 1480, vol: 0.09 });
  },
  win() {
    // รอดงวดหนี้ แฟนแฟร์อุ่นๆ ชวนยิ้ม
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      tone(f, i === 3 ? 0.55 : 0.16, { type: 'triangle', start: i * 0.1, vol: 0.28 });
    });
    tone(1318.5, 0.5, { type: 'sine', start: 0.32, vol: 0.18 });
  },
  debt() {
    // โดนยึดตึก คอร์ดตกต่ำเศร้าปนฮา
    [392, 369.99, 349.23, 293.66].forEach((f, i) => {
      tone(f, i === 3 ? 0.6 : 0.18, { type: 'sawtooth', start: i * 0.16, vol: 0.18, filterFreq: 900 });
    });
  },
  police() {
    // ตำรวจลง ไซเรน 2 จังหวะ
    for (let i = 0; i < 3; i++) {
      tone(660, 0.22, { type: 'sawtooth', start: i * 0.44, endFreq: 980, vol: 0.22, filterFreq: 1700 });
      tone(980, 0.22, { type: 'sawtooth', start: i * 0.44 + 0.22, endFreq: 660, vol: 0.22, filterFreq: 1700 });
    }
  },

  // === M2/M3 Extended (พร้อมใช้ทันทีเมื่อโค้ดยิง event) ===
  mortar() {
    // ป้าต้อยตำครกตีสอง ป๊อก-ป๊อก-ป๊อก
    [0, 0.16, 0.32].forEach((s, i) => {
      tone(290 + i * 18, 0.09, { type: 'triangle', start: s, endFreq: 120, vol: 0.38 });
      noise(0.06, { start: s, freq: 950, q: 3, vol: 0.2 });
    });
  },
  knock() {
    // หมอต้นเคาะเพดาน / เจ้าหนี้เคาะประตู
    [0, 0.18, 0.36].forEach(s => {
      tone(130, 0.1, { type: 'sine', start: s, endFreq: 65, vol: 0.45 });
      noise(0.05, { start: s, freq: 420, q: 2.2, vol: 0.24 });
    });
  },
  bass() {
    // ดีเจก้องเปิดเบสตึ้บทะลุกำแพง
    [0, 0.22, 0.44].forEach(s => {
      tone(72, 0.2, { type: 'sine', start: s, endFreq: 42, vol: 0.5 });
      tone(110, 0.12, { type: 'triangle', start: s, endFreq: 55, vol: 0.2, filterFreq: 260 });
    });
  },
  rage() {
    // บีมเกมเมอร์ทุบโต๊ะ
    tone(110, 0.18, { type: 'sawtooth', endFreq: 38, vol: 0.42, filterFreq: 380 });
    noise(0.16, { freq: 520, q: 1.2, vol: 0.36 });
  },
  cat() {
    // น้องเนยแอบเลี้ยงแมว
    tone(620, 0.12, { type: 'triangle', endFreq: 980, vol: 0.22 });
    tone(980, 0.22, { type: 'triangle', start: 0.11, endFreq: 540, vol: 0.2 });
  },
  ghost() {
    // ผีสาวห้อง 404 แผ่ไอเย็น
    noise(0.65, { filterType: 'bandpass', freq: 520, q: 4, vol: 0.18 });
    tone(440, 0.6, { type: 'sine', endFreq: 330, vol: 0.18, attack: 0.15 });
    tone(452, 0.58, { type: 'sine', endFreq: 322, vol: 0.12, attack: 0.18 });
  },
  chant() {
    // อาจารย์คงร่างทรงสวดตีสาม
    tone(146.8, 0.55, { type: 'sawtooth', endFreq: 138, vol: 0.16, filterFreq: 420, attack: 0.08 });
    tone(220, 0.45, { type: 'triangle', start: 0.12, vol: 0.12, filterFreq: 600 });
    tone(2489, 0.18, { type: 'sine', start: 0.05, vol: 0.09 });
  },
  siren() {
    tone(700, 0.18, { type: 'sawtooth', endFreq: 1020, vol: 0.2, filterFreq: 1600 });
    tone(1020, 0.2, { type: 'sawtooth', start: 0.18, endFreq: 680, vol: 0.2, filterFreq: 1600 });
  },
  spark() {
    // แอร์มือสองไฟตก/ไฟช็อต
    noise(0.08, { filterType: 'highpass', freq: 2400, q: 1.5, vol: 0.3 });
    noise(0.06, { start: 0.1, filterType: 'highpass', freq: 3000, q: 2, vol: 0.22 });
    tone(180, 0.18, { type: 'sawtooth', endFreq: 90, vol: 0.15, filterFreq: 600 });
  },
  combo() {
    // ติดคอมโบผังห้องลับ
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      tone(f, 0.24, { type: 'triangle', start: i * 0.06, vol: 0.25 });
    });
  },
  click() {
    tone(680, 0.03, { type: 'triangle', endFreq: 420, vol: 0.12 });
  },

  // === กิจกรรมลูกบ้านในห้อง (ใช้คู่กับอนิเมชัน M4) ===
  wash() {
    // ซักผ้า/ตากผ้า: น้ำบิดผ้า + ผ้าสะบัด
    noise(0.35, { filterType: 'lowpass', freq: 900, q: 0.7, vol: 0.12, attack: 0.06 });
    noise(0.1, { start: 0.18, freq: 1500, sweepTo: 700, q: 1.1, vol: 0.16 });
    tone(220, 0.12, { type: 'sine', start: 0.2, endFreq: 150, vol: 0.1 });
  },
  noodle() {
    // กินมาม่า: ฉีกซอง + น้ำเดือดปรี้ด
    noise(0.12, { filterType: 'highpass', freq: 2600, q: 0.9, vol: 0.18 });
    noise(0.5, { start: 0.12, freq: 3200, q: 0.6, vol: 0.07, attack: 0.12 });
    tone(300, 0.08, { type: 'triangle', start: 0.05, endFreq: 240, vol: 0.12 });
  },
  swipe() {
    // นั่งเล่นมือถือ: นิ้วปัดจอ + ไลก์
    noise(0.06, { freq: 2400, sweepTo: 3400, q: 1.4, vol: 0.1 });
    tone(880, 0.05, { type: 'sine', start: 0.09, vol: 0.1 });
    tone(1320, 0.07, { type: 'sine', start: 0.13, vol: 0.08 });
  },
  listen() {
    // แอบฟังหน้าประตู: แนบหูกับผนัง + ลมหายใจกลั้น
    noise(0.3, { filterType: 'lowpass', freq: 420, q: 1.4, vol: 0.1, attack: 0.08 });
    noise(0.22, { start: 0.26, freq: 700, q: 0.8, vol: 0.06 });
  },
  tv() {
    // เปิดทีวีช่องข่าว: เสียงพูดจ้อๆ จนแยกคำไม่ออก
    for (let i = 0; i < 4; i++) {
      tone(190 + (i % 2) * 40, 0.1, { type: 'sawtooth', start: i * 0.11, vol: 0.07, filterFreq: 900 });
    }
    noise(0.45, { freq: 1200, q: 0.5, vol: 0.05 });
  },
  steps() {
    // เดินไปมาในห้อง 2-3 ก้าวเบาๆ บนพื้นไม้
    [0, 0.24, 0.5].forEach(s => {
      noise(0.06, { start: s, freq: 520, q: 1.8, vol: 0.1 });
      tone(95, 0.05, { type: 'sine', start: s, endFreq: 60, vol: 0.12 });
    });
  },

  // === โหมดสอนเล่นของเฮียชัย (3 วันแรก) ===
  tut() {
    // โน้ตบอกขั้นใหม่: ดิงสองจังหวะนุ่มๆ ไม่ให้รำคาญตอนเล่นซ้ำ
    tone(783.99, 0.12, { type: 'sine', vol: 0.18 });
    tone(1046.5, 0.28, { type: 'sine', start: 0.1, vol: 0.16 });
  },
  tutStep() {
    // ผู้เล่นทำขั้นนั้นสำเร็จ
    tone(659.25, 0.09, { type: 'triangle', vol: 0.16 });
    tone(987.77, 0.18, { type: 'triangle', start: 0.08, vol: 0.15 });
  },
  tutDone() {
    // จบบทสอนวันนั้น: คอร์ดอุ่น + ปรบมือกระดาษเบาๆ
    [523.25, 659.25, 783.99].forEach((f, i) => {
      tone(f, 0.32, { type: 'triangle', start: i * 0.07, vol: 0.16 });
    });
    noise(0.18, { start: 0.16, freq: 2600, sweepTo: 1400, q: 0.8, vol: 0.08 });
  },
  tutSkip() {
    // กดข้ามบทสอน: ใบกระดาษปัดผ่าน
    noise(0.16, { freq: 1800, sweepTo: 3200, q: 0.9, vol: 0.14 });
    tone(520, 0.1, { type: 'sine', start: 0.04, endFreq: 340, vol: 0.1 });
  },
};

export function playSfx(name, pan = 0) {
  if (!name || state.muted) return;
  if (typeof name === 'object') { pan = name.pan ?? 0; name = name.name ?? name.n; }
  if (!name) return;
  const now = performance.now();
  if (now - (lastPlayed[name] || 0) < 45) return;
  lastPlayed[name] = now;
  const fn = SFX[name] || SFX.click;
  // เสียงกิจกรรมจากห้องซ้าย/ขวาให้เอียงตามตำแหน่งห้อง (ไม่ใส่ก็ได้)
  if (panGain && ctx) {
    panGain.pan.setTargetAtTime(pan ? Math.max(-1, Math.min(1, pan)) : 0, ctx.currentTime, 0.03);
  }
  try {
    fn();
  } catch {}
}

// === Adaptive Procedural BGM (Morning Cozy Lo-Fi / Evening Gossip Groove + Heat Tension) ===
const MORNING_CHORDS = [
  [174.61, 220.0, 261.63, 329.63], // Fmaj7
  [164.81, 196.0, 246.94, 293.66], // Em7
  [146.83, 174.61, 220.0, 261.63], // Dm7
  [130.81, 164.81, 196.0, 246.94], // Cmaj7
];
const MORNING_MELODY = [523.25, 0, 659.25, 587.33, 440, 0, 523.25, 0, 587.33, 0, 523.25, 440, 392, 0, 440, 0];

const EVENING_BASS = [110, 0, 110, 130.81, 146.83, 0, 130.81, 98, 110, 0, 146.83, 164.81, 130.81, 0, 98, 0];
const EVENING_PLUCK = [0, 440, 0, 523.25, 0, 587.33, 523.25, 0, 0, 440, 0, 659.25, 587.33, 0, 523.25, 0];

function tickBgm() {
  if (state.muted || !state.unlocked || state.bgmMode === 'off' || document.hidden) return;
  const step = bgmStep++;

  if (state.bgmMode === 'morning') {
    if (step % 4 === 0) {
      const chord = MORNING_CHORDS[Math.floor(step / 4) % MORNING_CHORDS.length];
      chord.forEach(f => tone(f, 1.3, { type: 'sine', vol: 0.14, attack: 0.08, bus: 'bgm' }));
    }
    const mel = MORNING_MELODY[step % MORNING_MELODY.length];
    if (mel) tone(mel, 0.34, { type: 'triangle', vol: 0.12, filterFreq: 1400, bus: 'bgm' });
    if (step % 4 === 2) noise(0.03, { freq: 2200, q: 2, vol: 0.06, bus: 'bgm' });
  } else if (state.bgmMode === 'evening') {
    const tense = state.heatLevel >= 70;
    const b = EVENING_BASS[step % EVENING_BASS.length];
    if (b) tone(b, 0.24, { type: 'triangle', vol: tense ? 0.3 : 0.26, filterFreq: tense ? 620 : 480, bus: 'bgm' });
    const p = EVENING_PLUCK[step % EVENING_PLUCK.length];
    if (p) tone(p, 0.16, { type: 'sine', vol: 0.14, bus: 'bgm' });
    if (step % 2 === 1) noise(0.025, { freq: tense ? 3800 : 3200, q: 3, vol: tense ? 0.08 : 0.05, bus: 'bgm' });
    if (step % 4 === 0) tone(68, 0.1, { type: 'sine', endFreq: 38, vol: tense ? 0.28 : 0.22, bus: 'bgm' });
    // เมื่อ Heat >= 70% เพิ่มจังหวะชีพจรตึงเครียดเบาๆ ให้รู้สึกตำรวจใกล้ลง
    if (tense && step % 4 === 2) tone(82, 0.09, { type: 'sine', endFreq: 48, vol: 0.18, bus: 'bgm' });
  }
}

function restartBgmLoop() {
  if (bgmTimer) {
    clearInterval(bgmTimer);
    bgmTimer = null;
  }
  if (state.bgmMode === 'off' || state.muted) return;
  const ms = state.bgmMode === 'evening' ? (state.heatLevel >= 70 ? 255 : 285) : 340;
  bgmTimer = setInterval(tickBgm, ms);
}

export function setBgm(mode, { manual = true } = {}) {
  const next = mode === 'morning' || mode === 'evening' ? mode : 'off';
  if (manual) state.manualBgm = true;
  if (state.bgmMode === next) return;
  state.bgmMode = next;
  bgmStep = 0;
  restartBgmLoop();
}

function syncBgmFromDom() {
  // อ่านระดับ Heat จากแถบเกจ .he เพื่อปรับอารมณ์เพลงตอนค่ำอัตโนมัติ
  const heBar = document.querySelector('.g .he');
  const nextHeat = heBar ? parseFloat(heBar.style.width) || 0 : 0;
  const crossedTension = (state.heatLevel >= 70) !== (nextHeat >= 70);
  state.heatLevel = nextHeat;
  if (crossedTension && state.bgmMode === 'evening') restartBgmLoop();

  if (state.manualBgm) return;
  const scene = document.querySelector('.scene');
  const over = document.querySelector('.end');
  if (!scene || over) {
    setBgm('off', { manual: false });
  } else if (scene.classList.contains('night')) {
    setBgm('evening', { manual: false });
  } else {
    setBgm('morning', { manual: false });
  }
}

// === ปุ่มควบคุมเสียง (style.css จัดตำแหน่งขึ้นมุมขวาบนอัตโนมัติ) ===
let muteBtn = null;

function updateBtn() {
  if (!muteBtn) return;
  muteBtn.textContent = state.muted ? '🔇 ปิดเสียง' : '🔊 เสียงเปิด';
  muteBtn.setAttribute('aria-pressed', String(state.muted));
  muteBtn.classList.toggle('muted', state.muted);
}

export function toggleMute() {
  state.muted = !state.muted;
  savePref();
  if (!state.muted) {
    ensureCtx();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }
  if (masterGain && ctx) {
    masterGain.gain.setTargetAtTime(state.muted ? 0 : 1, ctx.currentTime, 0.04);
    if (state.muted) setTimeout(() => { if (state.muted && ctx && ctx.state === 'running') ctx.suspend().catch(() => {}); }, 160);
  }
  restartBgmLoop();
  updateBtn();
  if (!state.muted) playSfx('paper');
}

function mountButton() {
  if (document.getElementById('rr-audio-btn')) return;
  const btn = document.createElement('button');
  btn.id = 'rr-audio-btn';
  btn.type = 'button';
  btn.setAttribute('aria-label', 'เปิดหรือปิดเสียงเกม');
  Object.assign(btn.style, {
    position: 'fixed',
    right: '12px',
    bottom: '12px',
    zIndex: '40',
    padding: '6px 10px',
    borderRadius: '10px',
    border: '2px solid #2b2118',
    background: '#fff7e8',
    color: '#2b2118',
    font: '600 13px/1.2 system-ui, sans-serif',
    boxShadow: '2px 2px 0 #2b2118',
    cursor: 'pointer',
  });
  btn.addEventListener('click', toggleMute);
  document.body.appendChild(btn);
  muteBtn = btn;
  updateBtn();
}

// === เชื่อม Event, สัมผัสกระดาษอัตโนมัติ และปลดล็อกเสียงบนมือถือ/คอม ===
function unlock() {
  if (!state.muted) ensureCtx();
  syncBgmFromDom();
  restartBgmLoop();
}

window.addEventListener('pointerdown', unlock, { once: true, passive: true });
window.addEventListener('keydown', unlock, { once: true, passive: true });
window.addEventListener('rr:sfx', e => playSfx(e?.detail));
window.addEventListener('rr:bgm', e => setBgm(e?.detail, { manual: true }));

// เพิ่มเสียงพลิกกระดาษ/เลื่อนฉากแบบโรงละครกระดาษตัดโดยไม่ต้องแก้ ui.js
document.addEventListener('click', e => {
  const b = e.target?.closest?.('[data-act]');
  if (!b || b.disabled) return;
  const act = b.dataset.act || '';
  if (act.startsWith('pan:')) {
    playSfx('pan');
  } else if (act === 'hide' || act === 'close' || act === 'help' || act === 'oracle' || act.startsWith('ask:') || act.startsWith('place:')) {
    playSfx('paper');
  }
}, { passive: true });

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; }
    if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
    return;
  }
  if (!state.muted) {
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    if (masterGain && ctx) masterGain.gain.setTargetAtTime(1, ctx.currentTime, 0.08);
    restartBgmLoop();
  }
});

const appEl = document.getElementById('app');
if (appEl) {
  // เฝ้าเฉพาะ childList ระดับบนสุด (ui.js วาดใหม่ผ่าน app.innerHTML) ไม่จับการเปลี่ยน style ตอนปัดตึก
  new MutationObserver(syncBgmFromDom).observe(appEl, { childList: true });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', mountButton, { once: true });
} else {
  mountButton();
}

export function getState() {
  return { ...state, sfxList: Object.keys(SFX) };
}

window.rrAudio = { playSfx, setBgm, toggleMute, getState };
