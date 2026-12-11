// หุ่นกระดาษ Paper-Cut สำหรับแขกไม่ได้รับเชิญ 4 แบบ (M2)
// โครงสร้างตรงกับ D ใน src/dolls.js และ src/art_m2.js เพื่อเสียบเข้าฉากได้ทันที

const INK = '#231a14', CR = '#f4ecd8', GO = '#c99a3b';
const r = (x, y, w, h, f, o = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${o}/>`;
const p = (d, f) => `<path d="${d}" fill="${f}"/>`;
const c = (x, y, q, f) => `<circle cx="${x}" cy="${y}" r="${q}" fill="${f}"/>`;
const l = (d, s, w = 2) => `<path class="ln" d="${d}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round"/>`;
const SHORT = 'M27 42Q22 8 50 6Q78 8 73 42L69 30Q60 20 46 24L31 31Z';

export const DOLLS_VISITORS = {
  // 1. สายตรวจ สน.ท้องที่ (หมวกสายตรวจสีกากี+แถบแดง ไฟไซเรน/สมุดใบสั่ง)
  visitor_police: {
    skin: '#c9936a', hair: '#231a14', top: '#7a5c3e', dark: '#5e442b', leg: '#473320',
    hat: p('M20 30Q22 2 50 2T80 30z', '#5e442b') + r(22, 26, 56, 7, '#8b2626') + p('M26 33q24-6 48 0l6 5H20z', INK) + p('M50 8l3 6 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z', '#e2b04a'),
    body: r(32, 86, 10, 10, '#e2b04a') + r(58, 88, 12, 5, '#8b2626') + r(31, 118, 38, 7, INK) + r(46, 117, 8, 9, GO),
    hand: r(74, 104, 18, 22, '#e9dec2', 'rx="2"') + r(77, 108, 12, 3, '#8b2626') + l('M77 115h10M77 120h8', INK, 1.5),
  },
  // 2. แก๊งทวงหนี้หมวกกันน็อก (หมวกกันน็อกดำ แจ็กเก็ตหนัง ถือสมุดบัญชีทวงหนี้)
  visitor_loan_shark: {
    skin: '#b8825b', hair: '#1c1a1b', top: '#2b292e', dark: '#1a181c', leg: '#242a33',
    hat: p('M18 46Q18 4 50 4T82 46z', '#1f1d22') + r(24, 34, 52, 16, '#3a3f4a', 'rx="6"') + l('M30 40h40', '#8b2626', 3),
    body: p('M40 80l10 22 10-22z', '#8b2626') + l('M41 85q9 11 18 0', '#e2b04a', 3.5) + r(32, 118, 36, 6, GO),
    hand: r(72, 106, 22, 18, '#8b2626', 'rx="2"') + l('M76 112h14M76 118h10', CR, 2),
  },
  // 3. หมอผีสายโซเชียล (ฆราวาสสายคอนเทนต์ เสื้อดำลายยันต์ ผ้าโพกหัว ถือมือถือไลฟ์+ผ้ายันต์ ไม่ใช่พระ)
  visitor_exorcist: {
    skin: '#d6a47e', hair: '#2c221e', top: '#332d3d', dark: '#211d29', leg: '#26242b',
    hat: r(24, 22, 52, 9, '#8b2626', 'rx="3"') + c(50, 26.5, 3, '#e2b04a') + l('M35 42h12v8H35zM53 42h12v8H53zM47 45h6', '#e2b04a', 2),
    body: r(44, 86, 12, 24, '#e2b04a') + l('M50 90v16M46 96h8', '#8b2626', 2),
    hand: r(74, 102, 13, 21, INK, 'rx="2"') + r(76, 105, 9, 14, '#8be0a4') + c(80.5, 108, 2, '#b23a30'),
  },
  // 4. แอดมินเพจแฉหอพัก (หมวกแก๊ป PRESS แว่นดำ เสื้อกั๊กนักข่าว ถือไมค์+กล้อง)
  visitor_exposer_page: {
    skin: '#e6ba95', hair: '#302622', top: '#3f5a6b', dark: '#2d4352', leg: '#2e3338',
    hat: p('M22 30Q24 4 50 4T78 30z', '#2d4352') + p('M26 30h48l8 5H20z', '#1f2e38') + r(36, 14, 28, 10, '#e2b04a', 'rx="2"') + p('M31 43h38l-3 9H54l-4-5-4 5H34z', INK),
    body: r(34, 84, 32, 36, '#55504a') + r(38, 92, 10, 10, '#3d3934') + r(52, 92, 10, 10, '#3d3934') + r(43, 106, 14, 9, CR),
    hand: l('M80 124l6-18', INK, 4) + c(87, 103, 7, '#39394a') + r(81, 108, 10, 6, '#b23a30'),
  },
};

function parts(id) {
  const d = DOLLS_VISITORS[id] || DOLLS_VISITORS.visitor_police;
  const arm = (x, k) => p(`M${x} 82q${k * 13} 6 ${k * 14} 32l${-k * 11} 3q${-k * 3}-20 ${-k * 8}-28z`, d.dark) + c(x + k * 9, 119, 7, d.skin);
  return {
    legs: r(36, 126, 12, 38, d.leg) + r(52, 126, 12, 38, d.leg) + p('M31 170q0-9 9-9h9v9zM51 170v-9h9q9 0 9 9z', INK),
    body: r(43, 66, 14, 18, d.skin) + p('M33 81Q50 74 67 81L71 133H29z', d.top) + p('M60 79l7 2 4 52H60z', d.dark) + (d.body || ''),
    back: d.back || '',
    armL: arm(34, -1),
    armR: arm(66, 1) + (d.hand || ''),
    head: p('M28 34Q28 12 50 12t22 22l2 12q-3 24-24 25T26 46z', d.skin) + p(SHORT, d.hair) + l('M36 39l9-1M55 38l9 1', INK, 2.5) + `<g class="eyes">${c(41, 47, 3, INK)}${c(59, 47, 3, INK)}${c(42, 46, 1, '#fff')}${c(60, 46, 1, '#fff')}</g>` + l('M45 61q5 4 10 0', '#6e3327', 2.5) + (d.hat || ''),
  };
}

const cut = (g, cls) => `<g class="${cls}"><g class="rim">${g}</g>${g}</g>`;

export function visitorDoll(id) {
  const d = parts(id);
  return `<svg class="doll visitor" viewBox="0 -8 100 184" aria-hidden="true"><ellipse cx="50" cy="171" rx="34" ry="5" fill="#0004"/>${cut(d.legs, 'legs')}<g class="up">${d.back ? cut(d.back, 'bk') : ''}${cut(d.armL, 'armL')}${cut(d.body, 'torso')}${cut(d.armR, 'armR')}${cut(d.head, 'head')}</g></svg>`;
}

export function visitorFace(id) {
  const d = parts(id);
  return `<svg class="doll visitor-face" viewBox="10 -8 80 96" aria-hidden="true">${cut(d.back + d.body + d.head, 'h')}</svg>`;
}
