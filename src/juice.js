// ชั้นภาพ "juice" ของ V1.3: อ่านอย่างเดียวจากหน้าจอที่ ui.js วาดแล้ว แล้วแปะ SVG ทับ
// ไม่แตะเซฟ ไม่แตะกติกาเกม ไม่รับแตะ ลบไฟล์นี้กับ juice.css ออกได้โดยเกมยังเล่นได้ปกติ
const INK = '#231a14', RED = '#8b2626', GOLD = '#c99a3b', HI = '#e2b04a', CREAM = '#f4ecd8', TEAL = '#4a6b5d';
const SEASON = [['หน้าร้อน', 'heat'], ['หน้าฝน', 'rain'], ['กวดขัน', 'siren'], ['เทศกาล', 'fest']];
const NOTE = (c, two) => `<svg viewBox="0 0 24 28" aria-hidden="true"><path d="${two ? 'M8 22V6l12-3v16' : 'M11 22V4l8 5'}" fill="none" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><path d="${two ? 'M8 22V6l12-3v16' : 'M11 22V4l8 5'}" fill="none" stroke="${c}" stroke-width="2.6" stroke-linejoin="round"/><ellipse cx="${two ? 5.5 : 8}" cy="22" rx="4" ry="3.2" fill="${c}" stroke="${INK}" stroke-width="1.6"/>${two ? `<ellipse cx="17.5" cy="19" rx="4" ry="3.2" fill="${c}" stroke="${INK}" stroke-width="1.6"/>` : ''}</svg>`;
const ICON = {
  noise: NOTE(HI, true),
  smell: `<svg viewBox="0 0 24 28" aria-hidden="true"><g fill="none" stroke-linecap="round"><path d="M6 25c-4-5 4-8 0-13M13 25c-4-6 4-10 0-18M20 25c-4-5 4-8 0-13" stroke="${INK}" stroke-width="5.6"/><path d="M6 25c-4-5 4-8 0-13M13 25c-4-6 4-10 0-18M20 25c-4-5 4-8 0-13" stroke="#a9bf6a" stroke-width="2.8"/></g></svg>`,
  weird: `<svg viewBox="0 0 24 28" aria-hidden="true"><path d="M4 25V12a8 8 0 0 1 16 0v13l-4-3-4 3-4-3z" fill="#b7a6d6" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><circle cx="9" cy="13" r="1.8" fill="${INK}"/><circle cx="15" cy="13" r="1.8" fill="${INK}"/></svg>`,
};
const BOLT = `<svg viewBox="0 0 20 24" aria-hidden="true"><path d="M12 1L3 14h6l-2 9L17 9h-6z" fill="${HI}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
const PUFF = '<svg viewBox="0 0 30 30" aria-hidden="true"><path d="M6 23a6 6 0 0 1 1-11 8 8 0 0 1 15-1 6.5 6.5 0 0 1 1 12z" fill="#6d665e"/></svg>';
const COIN = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="${HI}" stroke="${INK}" stroke-width="2"/><circle cx="12" cy="12" r="6.5" fill="none" stroke="${GOLD}" stroke-width="2"/></svg>`;
const NOWATER = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c5 7 7 9 7 13a7 7 0 0 1-14 0c0-4 2-6 7-13z" fill="#5f93ad" stroke="${INK}" stroke-width="2"/><path d="M3 21L21 4" stroke="${CREAM}" stroke-width="6"/><path d="M3 21L21 4" stroke="${RED}" stroke-width="3"/></svg>`;
const broken = `<i class="jz-puff">${PUFF}</i><i class="jz-puff b">${PUFF}</i><i class="jz-spark">${BOLT}</i><b class="jz-sign">เสีย</b>`;
const bunting = () => {
  const col = [RED, HI, TEAL, CREAM], n = 24, w = 600 / n;
  let d = '';
  for (let i = 0; i < n; i++) { const x = i * w, u = (i % 6 + .5) / 6, y = 2 + 12 * 4 * u * (1 - u) / 2; d += `<path d="M${x + 2} ${y}h${w - 4}l-${(w - 4) / 2} 17z" fill="${col[i % 4]}" stroke="${INK}" stroke-width="1"/>`; }
  const rope = Array.from({ length: 4 }, (_, i) => `M${i * 150} 2q75 12 150 0`).join('');
  return `<svg viewBox="0 0 600 28" preserveAspectRatio="none" aria-hidden="true"><path d="${rope}" fill="none" stroke="${INK}" stroke-width="2"/>${d}</svg>`;
};
const xmasBunting = () => {
  const col = [RED, TEAL, GOLD], n = 24, w = 600 / n;
  let d = '';
  for (let i = 0; i < n; i++) {
    const x = i * w, u = (i % 6 + .5) / 6, y = 3 + 10 * 4 * u * (1 - u) / 2;
    d += `<path d="M${x + 3} ${y}h${w - 6}l-${(w - 6) / 2} 15z" fill="${col[i % 3]}" stroke="${INK}" stroke-width="1"/><circle cx="${x + w / 2}" cy="${y + 2}" r="2.6" fill="${col[(i + 2) % 3]}" stroke="${INK}" stroke-width=".9"/>`;
  }
  const rope = Array.from({ length: 4 }, (_, i) => `M${i * 150} 3q75 11 150 0`).join('');
  return `<svg viewBox="0 0 600 26" preserveAspectRatio="none" aria-hidden="true"><path d="${rope}" fill="none" stroke="${INK}" stroke-width="2"/>${d}</svg>`;
};
const puddles = `<svg viewBox="0 0 900 14" preserveAspectRatio="none" aria-hidden="true">${[[90, 70], [270, 48], [430, 84], [640, 56], [800, 74]].map(([x, r]) => `<ellipse cx="${x}" cy="8" rx="${r}" ry="5" fill="#7fa3ad"/><path d="M${x - r * .5} 6h${r * .55}" stroke="#cfe0dd" stroke-width="1.6"/>`).join('')}</svg>`;
const heatLines = '<svg viewBox="0 0 300 30" preserveAspectRatio="none" aria-hidden="true"><path d="M0 22q12.5-12 25 0t25 0 25 0 25 0 25 0 25 0 25 0 25 0 25 0 25 0 25 0 25 0" fill="none" stroke="#b5562a" stroke-width="3"/></svg>';

const $ = (q, root = document) => root.querySelector(q);
const add = (host, cls, html = '') => { if (!host) return null; const e = document.createElement('div'); e.className = 'jz ' + cls; e.setAttribute('aria-hidden', 'true'); e.innerHTML = html; host.append(e); return e; };

function seasonFx(scene) {
  const label = $('.season-b')?.textContent || '', id = SEASON.find(([t]) => label.includes(t))?.[1];
  if (!id) return;
  const world = $('.world', scene);
  if (id === 'heat') { add(scene, 'jz-tint'); add(scene, 'jz-heat', `<i>${heatLines}</i><i class="b">${heatLines}</i>`); }
  if (id === 'rain') { add(world, 'jz-puddle', puddles); add(scene, 'jz-rain', '<i></i>'); }
  if (id === 'siren') add(scene, 'jz-siren', '<i></i><i class="b"></i>');
  if (id === 'fest') { add(scene, 'jz-flags', bunting()); add(scene, 'jz-notes', `<i>${NOTE(HI, true)}</i><i class="b">${NOTE(CREAM)}</i><i class="c">${NOTE('#d98a6a', true)}</i>`); }
}
function xmasFx(scene) {
  if (scene.dataset.xmas !== '1' && document.body.dataset.xmas !== '1') return;
  scene.classList.add('jz-xmas');
  add(scene, 'jz-snow', '<i></i>');
  add($('.bld', scene) || scene, 'jz-xmas-flags', xmasBunting());
}
function outageFx(scene) {
  const t = $('.outage-bar b')?.textContent; if (!t) return;
  const row = $('.lobby-row', scene);
  if (t.includes('ซักผ้า')) add(row, 'jz-broken slot1', broken);
  else if (t.includes('พัสดุ')) add(row, 'jz-broken slot2', broken);
  else if (t.includes('ป้อมยาม')) add($('.gbooth', scene), 'jz-broken', broken);
  else if (t.includes('กล้อง')) { add($('.roof', scene)?.parentElement, 'jz-broken cam', `<i class="jz-cam"><svg viewBox="0 0 40 30" aria-hidden="true"><path d="M4 2v12h10" fill="none" stroke="${INK}" stroke-width="4"/><path d="M11 8l22 5-3 13-22-5z" fill="${CREAM}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="M12 11l7 7M19 11l-7 7" stroke="${RED}" stroke-width="2.6"/></svg></i>${broken}`); }
  else { const id = t.match(/ห้อง\s*(\d+)/)?.[1]; if (id) add($(`.room[data-act="room:${id}"]`, scene), 'jz-broken inroom', broken); }
}
function cutFx(scene) {
  const t = $('.hud-sub.warn')?.textContent || '';
  if (t.includes('ตัดไฟ')) {
    scene.classList.add('jz-dark');
    for (const r of scene.querySelectorAll('.room,.lobby-row')) add(r, 'jz-shade', r.matches('.lit') ? '<svg viewBox="0 0 180 100" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path d="M62 78L92 18l46 22z" fill="#f2e6b0" opacity=".34"/><rect x="55" y="74" width="11" height="17" rx="2" fill="#231a14" stroke="#f4ecd8" stroke-width="1.5"/><circle cx="61" cy="79" r="3.5" fill="#fff6d0"/></svg>' : '');
  } else if (t.includes('ตัดน้ำ')) {
    for (const r of scene.querySelectorAll('.room.lit')) add(r, 'jz-dry', NOWATER);
    add($('.lobby-row', scene), 'jz-nowater', `${NOWATER}<b>น้ำไม่ไหล</b>`);
  }
}
function roomFx(scene) {
  for (const r of scene.querySelectorAll('.room')) {
    if ($('.bang', r)) { r.classList.add('jz-shake'); const k = ['noise', 'smell', 'weird'].find(x => $('.wave.' + x, r)); if (k) add(r, 'jz-why', ICON[k]); }
    if (r.dataset.act === 'room:404' && !r.matches('.sealed')) add(r, 'jz-mist', '<i></i><i class="b"></i>');
  }
}

// ตัวเลขเงินลอย: เทียบยอดบนแถบเงินก่อนกับหลัง จึงตรงกับเงินจริงเสมอ
let prev = null;
const snap = () => { const m = $('header.paper .money b'); return m && { name: $('.hud-id b')?.textContent, day: $('.hud-id span')?.textContent || '', cash: +m.textContent.replace(/[^\d-]/g, ''), bang: [...document.querySelectorAll('.room .bang')].map(b => b.closest('.room').dataset.act) }; };
function floatAt(x, y, cls, html, wait = 0) {
  let box = $('#jz-float'); if (!box) { box = document.createElement('div'); box.id = 'jz-float'; box.setAttribute('aria-hidden', 'true'); document.body.append(box); }
  const e = document.createElement('span'); e.className = cls; e.style.cssText = `left:${Math.round(x)}px;top:${Math.round(y)}px;animation-delay:${wait}ms`; e.innerHTML = html; box.append(e);
  setTimeout(() => e.remove(), 1500 + wait);
}
function moneyFx() {
  const now = snap(), old = prev; prev = now;
  if (!now || !old || now.name !== old.name || now.cash === old.cash) return;
  const d = now.cash - old.cash, txt = (d > 0 ? '+฿' : '-฿') + Math.abs(d).toLocaleString('en-US'), cls = d > 0 ? 'in' : 'out';
  const v = $('.view')?.getBoundingClientRect(); if (!v) return;
  const floor = Math.min(v.bottom, $('.sheet')?.getBoundingClientRect().top ?? v.bottom) - 14;
  const mid = el => { const b = el?.getBoundingClientRect(); if (!b || !b.width) return null; const x = b.left + b.width / 2, y = b.top + b.height / 2; return x > v.left + 10 && x < v.right - 10 && y > v.top && y < floor ? [x, y] : null; };
  const slept = old.day.includes('ค่ำ') && now.day.includes('เช้า');
  if (slept && d > 0) [...document.querySelectorAll('.room.lit')].map(mid).filter(Boolean).slice(0, 8).forEach(([x, y], i) => floatAt(x, y, 'coin', COIN, i * 60));
  const src = slept ? null : old.bang.find(a => !now.bang.includes(a)), at = src && mid($(`.room[data-act="${src}"]`));
  const h = $('header.paper .money').getBoundingClientRect();
  floatAt(...(at || [h.left + h.width / 2, h.bottom + 26]), 'cash ' + cls, txt);
}
function paint() {
  const scene = $('#app .scene');
  if (scene && !scene.dataset.jz) { scene.dataset.jz = 1; seasonFx(scene); xmasFx(scene); outageFx(scene); cutFx(scene); roomFx(scene); }
  moneyFx();
}
const app = $('#app');
if (app) { new MutationObserver(paint).observe(app, { childList: true }); paint(); }
