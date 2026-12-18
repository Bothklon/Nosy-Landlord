import { DOLLS_M2 } from './art_m2.js';
import { DOLLS_V1 } from './art_v1.js';
import { v4Ink } from './ink_v4.js';
// หุ่นกระดาษลูกบ้าน: แยกหัว ตัว แขน ขา (0 อนิเมชันวนใน SVG)
const INK = '#231a14', CREAM = '#f4ecd8', r = (x, y, w, h, f, o = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${o}/>`, p = (d, f) => `<path d="${d}" fill="${f}"/>`, c = (x, y, q, f) => `<circle cx="${x}" cy="${y}" r="${q}" fill="${f}"/>`, l = (d, s, w = 2) => `<path class="ln" d="${d}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round"/>`;
const SHORT = 'M27 42Q22 8 50 6Q78 8 73 42L69 30Q60 20 46 24L31 31Z';
const GLASS = l('M33 42h13v10H33zM54 42h13v10H54zM46 45h8', INK, 2.5);
// skin ผิว, hair ผม, top เสื้อ, dark เงาเสื้อ, leg กางเกง, back/hat/body/hand = ชิ้นส่วนพิเศษ
const D = {
  dr_ton: { skin: '#e9c3a0', hair: '#3a2a22', top: '#f0ead9', dark: '#d8cfb6', leg: '#4f7c8c', hat: GLASS + l('M36 57q4 2 7 0M57 57q4 2 7 0', '#9b7a66'), body: p('M40 80L50 102 60 80z', '#7fb0bd') + l('M40 80q0 20 9 22', '#3f4d52') + c(50, 103, 3, '#c99a3b') + r(57, 108, 9, 11, '#4a6b5d'), hand: p('M76 112h12l-2 17h-8z', CREAM) + r(75, 109, 14, 5, '#8b2626') },
  pa_toi: { skin: '#d9a27a', hair: '#33251f', top: '#4f8064', dark: '#3c674f', leg: '#7c3b34', back: c(50, 7, 11, '#33251f'), hat: c(59, 5, 4, '#b8423a') + c(37, 54, 4, '#d88668') + c(63, 54, 4, '#d88668'), body: p('M39 88h22l7 43H32z', CREAM) + p('M42 108h16v12H42z', '#e2b04a') + l('M40 80l4 10M60 80l-4 10', CREAM, 4), hand: p('M72 112h22l-4 18H77z', '#7a5235') + l('M84 112l7-20', '#a9794d', 5), skirt: 1 },
  ek: { skin: '#e3b48d', hair: '#2b2320', top: '#ead9a6', dark: '#cdb877', leg: '#39434f', hat: l('M36 59q5-4 9 0', '#b58766', 1.5), body: p('M46 79h8l3 28-7 8-7-8z', '#8b2626') + r(57, 96, 9, 7, '#fff'), hand: r(76, 106, 13, 22, INK, 'rx="2"') + r(78, 109, 9, 15, '#7fb0bd') },
  beam: { skin: '#efcaa9', hair: '#4b3a78', top: '#c04a7d', dark: '#993660', leg: '#2c2740', hat: l('M24 42Q24 4 50 3Q76 4 76 42', '#2f8f88', 6) + r(18, 37, 12, 20, '#2f8f88', 'rx="4"') + r(70, 37, 12, 20, '#2f8f88', 'rx="4"'), body: p('M38 79q12 12 24 0l-3 13H41z', '#993660') + l('M46 90v10M54 90v10', CREAM) + p('M36 112h28v14H36z', '#993660'), hand: r(72, 112, 24, 13, '#39394a', 'rx="6"') + c(78, 118, 3, '#c99a3b') + c(90, 118, 3, '#b23a30') },
  noey: { skin: '#f0cbaa', hair: '#6b3f26', top: '#e0853c', dark: '#bd6726', leg: '#e6c2a0', back: p('M24 38Q18 80 30 86L70 86Q82 80 76 38z', '#6b3f26'), hat: p('M29 16l2-18 14 12zM71 16L69-2 55 10z', '#e2b04a') + p('M33 12l1-8 6 6zM67 12l-1-8-6 6z', '#e8a0a0'), body: '', hand: p('M62 108l3-15 9 6h8l9-6 2 15q4 24-15 24t-16-24z', '#f2d29a') + c(73, 111, 2, INK) + c(84, 111, 2, INK) + l('M76 117q3 3 5 0', INK), skirt: 1 },
  boss_k: { skin: '#d6a27c', hair: '#1c1a1b', top: '#3d3b42', dark: '#2a2930', leg: '#222126', hat: p('M30 42h40l-4 12H54l-4-7-4 7H34z', '#16130f'), body: p('M42 79L50 105 58 79z', '#8b2626') + l('M42 84q8 12 16 0', '#e2b04a', 3) + c(50, 93, 4, '#e2b04a'), hand: r(74, 106, 11, 20, '#16130f') + r(88, 104, 11, 20, '#16130f') + r(76, 109, 7, 13, '#7fb0bd') + r(90, 107, 7, 13, '#b23a30') },
  // หมวกแก๊ปผ้าสีน้ำตาลธรรมดา ไม่มียศ/ดาว/แถบแดง และป้ายชื่อแทนเข็มทอง เพื่อไม่ให้สปอยล์ว่าเป็นตำรวจนอกเครื่องแบบ
  ja_khem: { skin: '#b87f56', hair: '#231a14', top: '#7c5a3a', dark: '#5f4329', leg: '#3f3024', hat: p('M27 31Q28 7 50 7t23 24z', '#8a6a4f') + l('M50 8v21', '#6f5138', 2) + r(26, 30, 48, 5, '#75573d') + p('M28 34q22-6 44 0l3 4H25z', '#4e3a2a') + l('M42 57q8-5 16 0', '#3a2a1f', 4), body: r(33, 88, 10, 7, '#e9dec2') + l('M35 91h6', '#a9794d', 1.5) + r(58, 90, 12, 5, '#6b4b30') + r(31, 118, 38, 7, INK) + r(46, 117, 8, 9, '#c99a3b'), hand: r(77, 92, 6, 36, '#3a2a1f', 'rx="3"') },
  lung_somchai: { skin: '#c08d66', hair: '#a6a199', top: '#7a6a91', dark: '#5e4f75', leg: '#4a453f', hat: p('M22 30Q24 4 50 4T78 30z', '#c99a3b') + p('M18 28h64v6H18z', '#a97c28') + GLASS + p('M40 58q10-6 20 0l-3 4-7-3-7 3z', '#a6a199'), body: r(38, 98, 24, 33, '#5e4f75') + l('M40 80v20M60 80v20', '#5e4f75', 5) + r(44, 104, 12, 12, '#7a6a91'), hand: l('M81 128l7-24', '#8f9496', 6) + p('M80 106l3-10 6 6 5-5 2 9-9 5z', '#8f9496') },
  // อาจารย์หมอดูข้างหอ: ฆราวาส เสื้อเชิ้ตลายดอก แว่น หนวด ถือไพ่
  aj_oracle: { skin: '#d9a679', hair: '#3b3330', top: '#2f7f78', dark: '#24625c', leg: '#5a4632', hat: p('M27 34Q30 8 54 9q20 2 19 25l-5-9q-14 2-30-4z', '#5d5550') + GLASS + p('M39 58q11-7 22 0-5 3-11 1-6 2-11-1z', '#3b3330'), body: p('M43 79l7 9 7-9 3 4-10 9-10-9z', CREAM) + [[38, 96], [58, 92], [46, 112], [62, 118], [36, 124], [54, 128]].map(([x, y]) => c(x, y, 4, '#e2b04a') + c(x, y, 1.6, '#b23a30')).join(''), hand: [-18, 0, 18].map(a => `<rect x="80" y="96" width="12" height="18" rx="1.5" fill="${CREAM}" stroke="#8b2626" stroke-width="1.5" transform="rotate(${a} 86 116)"/>`).join('') },
};
Object.assign(D, DOLLS_M2, DOLLS_V1);
export const DOLL_IDS = Object.keys(D);
export const hasDoll = id => Boolean(D[id]);
const FALL = { skin: '#e0b48f', hair: '#3a2a22', top: '#7d8f73', dark: '#5d6e54', leg: '#3f3a35', hat: '', body: '', hand: '' };
function parts(id, plain) {
  const d = plain ? { ...(D[id] || FALL), hat: "" } : D[id] || FALL;
  const arm = (x, k) => p(`M${x} 82q${k * 13} 6 ${k * 14} 32l${-k * 11} 3q${-k * 3}-20 ${-k * 8}-28z`, d.dark) + c(x + k * 9, 119, 7, d.skin);
  return {
    legs: r(36, 126, 12, 38, d.leg) + r(52, 126, 12, 38, d.leg) + p('M31 170q0-9 9-9h9v9zM51 170v-9h9q9 0 9 9z', INK),
    body: r(43, 66, 14, 18, d.skin) + p(d.skirt ? 'M36 80Q50 74 64 80L76 142H24z' : 'M33 81Q50 74 67 81L71 133H29z', d.top) + p(d.skirt ? 'M58 78l6 2 12 62H62z' : 'M60 79l7 2 4 52H60z', d.dark) + d.body,
    back: d.back || '', armL: arm(34, -1), armR: arm(66, 1) + d.hand,
    head: p('M28 34Q28 12 50 12t22 22l2 12q-3 24-24 25T26 46z', d.skin) + p('M62 14q10 6 10 20l2 12q-2 16-13 22 5-20 1-54z', '#0001') + p(SHORT, d.hair) + l('M36 39l9-1M55 38l9 1', INK, 2.5) + `<g class="eyes">${c(41, 47, 3, INK)}${c(59, 47, 3, INK)}${c(42, 46, 1, '#fff')}${c(60, 46, 1, '#fff')}</g>` + l('M45 61q5 4 10 0', '#6e3327', 2.5) + d.hat,
  };
}
// ขอบกระดาษสีครีม = ชิ้นเดิมขอบหนาวางไว้ข้างหลัง
const cut = (g, cls) => `<g class="${cls}"><g class="rim">${g}</g>${g}</g>`;
export function doll(id) {
  const d = parts(id);
  return v4Ink(`<svg class="doll" viewBox="0 -8 100 184" aria-hidden="true"><ellipse cx="50" cy="171" rx="34" ry="5" fill="#0004"/>${cut(d.legs, 'legs')}<g class="up">${d.back ? cut(d.back, 'bk') : ''}${cut(d.armL, 'armL')}${cut(d.body, 'torso')}${cut(d.armR, 'armR')}${cut(d.head, 'head')}</g></svg>`);
}
export function face(id, plain) { const d = parts(id, plain); return v4Ink(`<svg class="doll" viewBox="10 -8 80 96" aria-hidden="true">${cut(d.back + d.body + d.head, 'h')}</svg>`); }
