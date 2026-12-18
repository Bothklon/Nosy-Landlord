// หุ่นกระดาษ Paper-Cut สำหรับแขกไม่ได้รับเชิญ & คู่แข่ง (8 แบบเดิม + 7 แบบใหม่ V.1 = 15 แบบ, 0 อนิเมชันวน)
// โครงสร้างตรงกับ D ใน src/dolls.js และ src/art_m2.js เพื่อเสียบเข้าฉากได้ทันที
import { DOLLS_VISITORS_V1 } from './art_v1.js';
import { v4Ink } from './ink_v4.js';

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
  // 5. เฮียชัยแวะตรวจหอ (เจ้าของเก่าวัยเก๋า: หมวกปานามาครีมแถบเขียว ผมขาว แว่นกลมกรอบทอง หนวดเทา สร้อยทอง เสื้อโปโลเขียวมะกอก ถือพวงกุญแจ)
  visitor_hia_chai_check: {
    skin: '#c8946c', hair: '#d6d3cb', top: '#6f8f4e', dark: '#52703a', leg: '#3f4a5c',
    hat: p('M14 31Q50 21 86 31L82 37Q50 30 18 37z', '#e8d9a0') + p('M29 30Q31 5 50 5T71 30z', '#e8d9a0') + r(29, 23, 42, 6, '#2f6a4a') + c(50, 26, 2.2, GO)
      + `<circle cx="41" cy="47" r="7.5" fill="#fff6" stroke="#8a6a22" stroke-width="2.2"/><circle cx="59" cy="47" r="7.5" fill="#fff6" stroke="#8a6a22" stroke-width="2.2"/>` + l('M48.5 46h3', '#8a6a22', 2)
      + p('M40 57q10-4 20 0-5 4-10 2-5 2-10-2z', '#aaa6a0') + l('M37 77q13 14 26 0', GO, 2.8) + c(50, 89, 3.2, GO),
    body: p('M39 80L50 94 61 80l-4-3-7 7-7-7z', '#e8e0c8') + r(54, 100, 10, 8, '#57753c') + r(31, 118, 38, 7, '#2e2a26') + r(46, 117, 8, 9, GO),
    hand: c(84, 108, 6, 'none').replace('fill="none"', 'fill="none" stroke="#c99a3b" stroke-width="2.5"') + r(78, 112, 4, 11, '#c99a3b') + r(84, 113, 4, 9, '#9aa3ad') + r(90, 112, 4, 12, '#c99a3b'),
  },
  // 6. เพื่อนบ้านหมูกระทะหน้าหอ (ผ้าขนหนูขาวคาดหัว+พาดคอ เสื้อยืดส้ม ยิ้มกว้าง ถือเตาหมูกระทะ+คีม)
  visitor_mookata: {
    skin: '#d9a47a', hair: '#2a1d17', top: '#e07a2f', dark: '#b85a1c', leg: '#3a6ea5',
    hat: r(26, 21, 48, 8, '#f4ecd8', 'rx="2"') + r(34, 21, 4, 8, '#b23a30') + r(46, 21, 4, 8, '#b23a30') + r(58, 21, 4, 8, '#b23a30') + p('M72 22l8 4-2 8-8-3z', '#f4ecd8')
      + p('M43 59q7 8 14 0z', '#fff') + c(34, 55, 3.5, '#e8836a') + c(66, 55, 3.5, '#e8836a')
      + p('M32 73q18 12 36 0l-1 14q-17 7-34 0z', '#f4ecd8') + r(33, 79, 34, 3, '#b23a30') + r(34, 85, 32, 2.5, '#b23a30'),
    body: r(36, 98, 28, 24, '#f4ecd8', 'rx="3"') + r(36, 104, 28, 3, '#b23a30') + r(31, 118, 38, 6, '#2e2a26'),
    hand: l('M70 124l10-28', '#9aa3ad', 3) + l('M80 124l-4-26', '#9aa3ad', 3) + c(86, 112, 12, '#2f2f34') + c(86, 112, 8.5, '#6b6b72') + c(86, 112, 4.5, '#e2572b') + l('M78 106q8 6 16 0M78 118q8-6 16 0', INK, 1.5),
  },
  // 7. บอดี้การ์ดตามคุณหนูแพร (สูทกรมท่าเข้ม แว่นดำทรงเหลี่ยม หูฟังสายเกลียว เนคไทชมพู ถือถุงช้อปปิ้งของคุณหนู ไม่ใช่ตำรวจ)
  visitor_prae_bodyguard: {
    skin: '#c79672', hair: '#141214', top: '#22304f', dark: '#172036', leg: '#1b2338',
    hat: r(29, 40, 42, 13, '#0f0f14', 'rx="4"') + l('M33 44l7 0M58 44l7 0', '#8a93a8', 2) + l('M73 47q7 5 2 13', '#e8c9a8', 3) + l('M75 60q2 14-9 22', '#b8b8c0', 1.8) + c(74.5, 49, 2.6, '#e8c9a8')
      + p('M40 76L50 96 60 76l-3-3-7 6-7-6z', '#f4ecd8') + p('M47.5 80h5l2.5 18-5 6-5-6z', '#d8527f'),
    body: p('M36 80l8 40-9 4zM64 80l-8 40 9 4z', '#172036') + r(30, 118, 40, 7, '#0f0f14'),
    hand: r(72, 106, 22, 22, '#d9a8d8', 'rx="2"') + l('M77 106q6-12 12 0', INK, 2) + r(72, 112, 22, 4, '#8c6aa8') + c(83, 122, 3, '#e2b04a'),
  },
  // 8. แฟนคลับอาจารย์คง (ผ้าคาดหัวแดง-ทอง พวงมาลัยดาวเรือง เสื้อแดงทอง แก้มแดงตื่นเต้น ถือป้ายไฟเชียร์)
  visitor_aj_kong_fans: {
    skin: '#e0b08a', hair: '#3b2a22', top: '#b32d2d', dark: '#8a1f1f', leg: '#4a3a2e',
    hat: r(26, 21, 48, 9, '#f2c14e', 'rx="2"') + c(36, 25.5, 2.2, '#b32d2d') + c(50, 25.5, 2.8, '#b32d2d') + c(64, 25.5, 2.2, '#b32d2d')
      + c(34, 55, 4, '#ee8f78') + c(66, 55, 4, '#ee8f78') + p('M44 59q6 7 12 0z', '#7a2a24')
      + [[31, 73], [37, 79], [44, 83], [50, 85], [56, 83], [63, 79], [69, 73]].map(([x, y], i) => c(x, y, 4.6, ['#f2a41d', '#fbd45a', '#f2a41d', '#fff3d0', '#f2a41d', '#fbd45a', '#f2a41d'][i])).join(''),
    body: r(40, 102, 20, 10, GO, 'rx="2"') + l('M43 107h14', '#8a1f1f', 2) + r(31, 118, 38, 6, GO),
    hand: l('M80 126l6-30', GO, 3) + r(72, 76, 28, 22, '#7a1a1a', 'rx="3"') + r(74, 78, 24, 18, 'none').replace('fill="none"', 'fill="none" stroke="#e2b04a" stroke-width="1.6"') + p('M86 81l2.4 5 5.3.5-4 3.6 1.2 5.2-4.9-2.8-4.9 2.8 1.2-5.2-4-3.6 5.3-.5z', '#ffd45a') + c(76, 80, 1.3, '#ffd45a') + c(96, 80, 1.3, '#ffd45a') + c(76, 94, 1.3, '#ffd45a') + c(96, 94, 1.3, '#ffd45a'),
  },
  // 9. เฮียต้อมแวะมา (หุ่นสำรอง สีตามภาพ V4 hia_tom: ผิว #E5B58B เชิ้ตขาว กางเกงเทา ผมเข้ม) — เกมใช้ภาพ V4 ผ่าน ALIAS ใน char_v4.js
  visitor_hia_tom: {
    skin: '#e5b58b', hair: '#2a1d15', top: '#f2efe6', dark: '#d7d1c5', leg: '#aca496',
    body: r(46, 82, 8, 30, '#d88668') + c(50, 118, 2, '#2a1d15'),
    hand: r(74, 104, 16, 20, '#eae0ca', 'rx="2"') + r(76, 108, 12, 3, '#d88668'),
  },
};
Object.assign(DOLLS_VISITORS, DOLLS_VISITORS_V1);

const resolveVisitor = id => DOLLS_VISITORS[id] || DOLLS_VISITORS['visitor_' + id] || DOLLS_VISITORS.visitor_police;
export const hasVisitorDoll = id => Boolean(DOLLS_VISITORS[id] || DOLLS_VISITORS['visitor_' + id]);

function parts(id) {
  const d = resolveVisitor(id);
  const arm = (x, k) => p(`M${x} 82q${k * 13} 6 ${k * 14} 32l${-k * 11} 3q${-k * 3}-20 ${-k * 8}-28z`, d.dark) + c(x + k * 9, 119, 7, d.skin);
  return {
    legs: r(36, 126, 12, 38, d.leg) + r(52, 126, 12, 38, d.leg) + p('M31 170q0-9 9-9h9v9zM51 170v-9h9q9 0 9 9z', INK),
    body: r(43, 66, 14, 18, d.skin) + p(d.skirt ? 'M36 80Q50 74 64 80L76 142H24z' : 'M33 81Q50 74 67 81L71 133H29z', d.top) + p(d.skirt ? 'M58 78l6 2 12 62H62z' : 'M60 79l7 2 4 52H60z', d.dark) + (d.body || ''),
    back: d.back || '',
    armL: arm(34, -1),
    armR: arm(66, 1) + (d.hand || ''),
    head: p('M28 34Q28 12 50 12t22 22l2 12q-3 24-24 25T26 46z', d.skin) + p(SHORT, d.hair) + l('M36 39l9-1M55 38l9 1', INK, 2.5) + `<g class="eyes">${c(41, 47, 3, INK)}${c(59, 47, 3, INK)}${c(42, 46, 1, '#fff')}${c(60, 46, 1, '#fff')}</g>` + l('M45 61q5 4 10 0', '#6e3327', 2.5) + (d.hat || ''),
  };
}

const cut = (g, cls) => `<g class="${cls}"><g class="rim">${g}</g>${g}</g>`;

export function visitorDoll(id) {
  const d = parts(id);
  return v4Ink(`<svg class="doll visitor" viewBox="0 -8 100 184" aria-hidden="true"><ellipse cx="50" cy="171" rx="34" ry="5" fill="#0004"/>${cut(d.legs, 'legs')}<g class="up">${d.back ? cut(d.back, 'bk') : ''}${cut(d.armL, 'armL')}${cut(d.body, 'torso')}${cut(d.armR, 'armR')}${cut(d.head, 'head')}</g></svg>`);
}

export function visitorFace(id) {
  const d = parts(id);
  return v4Ink(`<svg class="doll visitor-face" viewBox="10 -8 80 96" aria-hidden="true">${cut(d.back + d.body + d.head, 'h')}</svg>`);
}
