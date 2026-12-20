// ฉากห้องกว้าง 400x200 (2:1): 3 เลเยอร์ (ผนัง / เฟอร์นิเจอร์ & กันป่วน / ของหน้ากล้อง) · 0 อนิเมชันวน
import { doll } from './dolls.js';
import { v4CharImg, v4CharUrl } from './char_v4.js';
import { ROOMS_M2, FIT_M2 } from './art_m2.js';
import {
  FURN_FIT_V1,
  PERSONAL_PROPS_V1,
  sealed404Art,
  lobbyArt,
  lobbySlotArt,
  rooftopArt,
  furnPreview,
  eventScene,
  eventStamp,
  icon,
} from './art_v1.js';

const INK = '#231a14', CR = '#f4ecd8', GO = '#c99a3b';
const r = (x, y, w, h, f) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"/>`;
const p = (d, f) => `<path d="${d}" fill="${f}"/>`;
const c = (x, y, q, f) => `<circle cx="${x}" cy="${y}" r="${q}" fill="${f}"/>`;
const l = (d, s, w = 2) => `<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round"/>`;
const times = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');

const frame = (x, y, w, h, f, g = '') => r(x - 4, y - 4, w + 8, h + 8, CR) + r(x, y, w, h, f) + g;
const win = (x, y, w = 66, h = 58) => r(x - 6, y - 6, w + 12, h + 12, CR) + `<rect class="glass" x="${x}" y="${y}" width="${w}" height="${h}"/>` + p(`M${x} ${y + h}v-18h14v-9h14v15h12v-10h${w - 40}v22z`, '#0003') + r(x + w / 2 - 2, y, 4, h, CR) + r(x, y + h / 2 - 2, w, 4, CR) + r(x - 10, y + h + 5, w + 20, 6, '#a9794d');
const shelf = (x, y, w, g) => g + r(x, y, w, 6, '#7a5235') + r(x + 6, y + 6, 5, 8, '#523621') + r(x + w - 11, y + 6, 5, 8, '#523621');
const table = (x, y, w, f = '#8a5a3c') => r(x + 5, y + 8, 8, 182 - y, '#523621') + r(x + w - 13, y + 8, 8, 182 - y, '#523621') + r(x, y, w, 10, f) + r(x, y + 8, w, 3, '#0003');
const lamp = (x, y, f = '#f2cf6b') => `<path class="glow" d="M${x} ${y + 16}L${x - 52} 194H${x + 52}z"/>` + l(`M${x} 0V${y}`, INK, 3) + p(`M${x - 9} ${y}h18l11 18h-40z`, f) + p(`M${x - 9} ${y}h18l2 3h-22z`, GO);
const screen = (x, y, w, h, f) => r(x - 4, y - 4, w + 8, h + 8, INK) + r(x, y, w, h, f) + r(x + 5, y + 6, w * .5, 4, CR) + r(x + 5, y + 14, w * .7, 4, '#fff8') + p(`M${x} ${y + h}l${w * .3}-${h * .4} ${w * .25} ${h * .2} ${w * .45}-${h * .5}V${y + h}z`, '#0003');
const plant = (x, y) => p(`M${x} ${y - 22}q-22-6-18-30 18 2 18 30zM${x} ${y - 22}q22-6 18-30-18 2-18 30zM${x} ${y - 20}q-5-24 0-38 5 14 0 38z`, '#4a6b5d') + p(`M${x - 14} ${y - 22}h28l-4 22h-20z`, '#b8623a') + r(x - 16, y - 24, 32, 6, '#cf7a4c');
const box = (x, y, w = 40, h = 32) => r(x, y - h, w, h, '#b98a56') + r(x, y - h, w, 5, '#cfa36c') + r(x + w / 2 - 4, y - h, 8, h, '#d9bd8a');
const books = (x, y) => times(6, i => r(x + i * 8, y - 18 - i * 5 % 8, 7, 18 + i * 5 % 8, ['#8b2626', '#4a6b5d', GO, '#3f6073', '#7a6a91', '#b8623a'][i]));
const bed = (x, f, g) => r(x, 150, 112, 24, g) + r(x - 5, 120, 9, 72, '#523621') + r(x + 108, 138, 9, 54, '#523621') + r(x, 170, 112, 9, '#7a5235') + p(`M${x + 36} 146q36-8 72 0v30H${x + 36}z`, f) + r(x + 36, 146, 72, 8, CR) + p(`M${x + 6} 136q14-5 28 2v13H${x + 6}z`, '#fff9ea');
// ขยายผนังเต็ม 400x200 (ครอบคลุม -30..430 เผื่อพารัลแลกซ์ไม่ขาดขอบ)
const wall = (a, b, pat) => r(-30, 0, 460, 200, a) + ({
  stripe: () => times(16, i => r(-24 + i * 30, 0, 13, 176, b)),
  dot: () => times(64, i => c(-16 + (i % 16) * 30 + ((i / 16 | 0) % 2) * 15, 18 + (i / 16 | 0) * 42, 4, b)),
  tile: () => times(8, i => r(-30, 14 + i * 22, 460, 1.5, b)) + times(16, i => r(-24 + i * 30, 0, 1.5, 176, b)),
  plank: () => times(6, i => r(-30, 28 + i * 28, 460, 2.5, b)),
}[pat])() + r(-30, 158, 460, 5, '#0002') + r(-30, 163, 460, 13, '#5a3a26') + r(-30, 176, 460, 30, '#9a6b42') + times(7, i => l(`M${-20 + i * 70} 176l-14 26`, '#7d5432'));
const rug = (x, w, f) => `<g class="furn-small">${p(`M${x + 16} 182h${w - 32}l16 14H${x}z`, f)}<path d="M${x + 20} 185h${w - 40}l10 8H${x + 10}z" fill="none" stroke="${GO}" stroke-width="1.5" stroke-dasharray="5 4"/></g>`;

// [ผนัง, เฟอร์นิเจอร์, ของหน้ากล้อง] — ผืนผ้าใบ 400x200 เว้นกลาง x=140..260 ให้หุ่นยืนชัดเจน 0 อนิเมชันวน
const ROOM = {
  dr_ton: () => [
    wall('#a9c4c6', '#9ab7ba', 'stripe') + win(167, 24) + frame(44, 24, 44, 52, CR, r(60, 34, 12, 32, '#8b2626') + r(49, 44, 34, 12, '#8b2626')),
    lamp(200, 34) + bed(16, '#4f7c8c', '#e9dec2') + shelf(274, 108, 108, books(282, 108) + r(344, 90, 22, 18, CR) + r(352, 92, 6, 14, '#8b2626') + r(348, 96, 14, 6, '#8b2626')) + table(282, 144, 100) + r(298, 130, 48, 6, '#3f6073') + r(302, 124, 42, 6, '#8b2626') + p('M358 144v-14h14v14z', CR),
    `<g class="furn-small">${r(-10, 176, 30, 26, '#4a6b5d') + r(-10, 170, 34, 8, CR)}</g>`,
  ],
  pa_toi: () => [
    wall('#e3c37b', '#d4b060', 'tile') + win(290, 24) + r(22, 20, 136, 4, '#523621') + times(4, i => l(`M${38 + i * 34} 22v14`, INK) + p(`M${26 + i * 34} 36h24v8q-2 14-12 14t-12-14z`, ['#6f7d80', '#8b2626', '#55504a', '#b8623a'][i])),
    lamp(200, 34) + shelf(22, 92, 114, p('M28 92q-2-22 11-24 13 4 9 24z', '#7fa05a') + c(66, 82, 9, '#b23a30') + c(82, 83, 8, '#cf7a4c') + r(96, 66, 18, 26, '#8a5a3c') + r(94, 62, 22, 7, CR) + c(105, 80, 5, GO)) + r(12, 132, 120, 62, '#f0e2c0') + r(10, 126, 124, 9, '#6f7d80') + r(22, 146, 44, 40, '#4a453f') + r(28, 152, 32, 22, INK) + times(3, i => c(84 + i * 16, 150, 5, '#8b2626')) + p('M26 108h50l-4 18H30z', '#55504a') + '<path d="M40 102q-8-12 0-22t0-18M56 102q-8-12 0-22t0-18" fill="none" stroke="#fff8" stroke-width="4" stroke-linecap="round"/>' + table(294, 148, 86, '#a9794d') + p('M308 148q0-14 14-14t14 14z', '#7fa05a') + c(352, 140, 8, '#b23a30'),
    `<g class="furn-small">${p('M360 206v-34q0-12 18-12t18 12v34z', '#6b4226') + r(358, 162, 42, 9, '#8b2626') + plant(10, 204)}</g>`,
  ],
  ek: () => [
    wall('#cfc4a8', '#c3b697', 'stripe') + win(290, 24) + frame(48, 28, 52, 46, CR, r(48, 28, 52, 12, '#8b2626') + times(9, i => r(53 + (i % 3) * 16, 45 + (i / 3 | 0) * 9, 8, 5, i === 6 ? '#b23a30' : '#b9ab8c'))),
    lamp(200, 34) + l('M18 100h114M26 100v92M124 100v92', '#6f7d80', 4) + times(3, i => p(`M${30 + i * 34} 102l-7 12 7 3v36h20v-36l7-3-7-12q-10 6-20 0z`, ['#ead9a6', '#7fb0bd', CR][i])) + table(280, 142, 104) + r(306, 112, 44, 26, INK) + r(310, 115, 36, 20, '#7fb0bd') + r(300, 138, 56, 4, '#55504a') + p('M364 142v-13h14l-2 13z', '#e2853c') + l('M371 128l6-14M373 128l10-12', '#7a5235'),
    `<g class="furn-small">${box(-12, 206, 48, 26) + r(358, 176, 46, 30, '#3f3024') + r(370, 170, 22, 8, INK)}</g>`,
  ],
  beam: () => [
    wall('#5d4a80', '#6b5790', 'dot') + frame(28, 26, 46, 58, '#c04a7d', p('M38 70l12-32 14 32z', GO) + c(51, 47, 8, CR)) + frame(90, 22, 38, 46, '#2f8f88', p('M109 28l6 12 12 2-9 8 2 12-11-6-11 6 2-12-9-8 12-2z', '#e2b04a')) + win(304, 24, 58, 48),
    r(20, 8, 360, 5, '#d8628f') + rug(134, 132, '#3f3160') + table(256, 138, 132, '#39394a') + r(286, 130, 8, 8, INK) + r(344, 130, 8, 8, INK) + screen(266, 96, 48, 32, '#2f8f88') + screen(328, 96, 46, 32, '#c04a7d') + r(366, 146, 22, 46, INK) + c(377, 158, 6, '#d8628f') + c(377, 176, 6, '#5fc0b6') + p('M28 108q0-14 18-14t18 14v44H28z', '#b23a30') + r(24, 146, 50, 14, '#8b2626') + r(46, 160, 6, 24, INK) + l('M30 190l20-8 20 8', INK, 5),
    `<g class="furn-small">${r(-10, 180, 22, 26, '#b23a30') + r(-10, 176, 22, 6, CR) + r(16, 188, 16, 18, '#2f8f88') + r(362, 184, 44, 8, '#e0853c') + p('M362 184l8-10h30l8 10z', '#f2d29a')}</g>`,
  ],
  noey: () => [
    wall('#e9b48a', '#f0c39d', 'dot') + win(167, 28) + l('M0 14Q66 34 132 12T266 12T400 14', '#7a5235') + times(10, i => c(20 + i * 40, 20 + (i % 2) * 5, 5, '#f2cf6b')),
    r(44, 60, 12, 132, '#d9bd8a') + times(11, i => r(44, 66 + i * 11, 12, 3, '#b98a56')) + r(18, 112, 64, 9, '#8b6bab') + r(26, 56, 52, 9, '#8b6bab') + p('M32 56l2-17 8 6h8l8-6 2 17z', '#3a3230') + c(42, 49, 2, '#e2b04a') + c(51, 49, 2, '#e2b04a') + r(16, 186, 70, 8, '#8b6bab') + rug(134, 132, '#4a6b5d') + p('M300 120q0-18 38-18t38 18v60h-76z', '#c7607a') + r(292, 146, 92, 34, '#d9798f') + r(292, 140, 14, 44, '#c7607a') + r(372, 140, 14, 44, '#c7607a') + c(320, 127, 5, CR) + c(338, 127, 5, CR) + c(329, 138, 13, CR) + c(325, 136, 2, INK) + c(333, 136, 2, INK),
    `<g class="furn-small">${p('M352 206l4-32 10 10h16l10-10 4 32z', '#e0853c') + c(368, 192, 2.5, INK) + c(382, 192, 2.5, INK) + l('M372 198q3 3 6 0', INK) + p('M-6 206l3-14h30l3 14z', '#8fb8d0')}</g>`,
  ],
  boss_k: () => [
    wall('#4f6154', '#475849', 'plank') + r(282, 14, 102, 112, '#2e2420') + times(6, i => r(286 + i * 16, 14, 9, 112, '#3f322c')) + r(274, 10, 118, 8, GO) + frame(36, 24, 96, 54, '#d9c79c', l('M46 40l26 18 22-16 26 26', '#b23a30') + c(46, 40, 4, '#8b2626') + c(72, 58, 4, '#8b2626') + c(94, 42, 4, '#8b2626') + c(120, 68, 4, '#8b2626')),
    lamp(200, 30, '#8b2626') + times(6, i => l(`M${34 + i * 17} 138q${i % 2 ? 8 : -8} 18 0 34`, INK)) + table(20, 138, 118, '#523621') + times(6, i => r(28 + i * 17, 112 + (i % 2) * 4, 12, 24, INK) + r(30 + i * 17, 115 + (i % 2) * 4, 8, 16, ['#7fb0bd', '#b23a30', '#e2b04a'][i % 3])) + box(296, 192, 52, 40) + box(308, 152, 40, 30) + box(352, 192, 34, 28),
    `<g class="furn-small">${box(-12, 208, 46, 30) + r(352, 180, 54, 26, INK) + r(370, 173, 18, 9, GO)}</g>`,
  ],
  ja_khem: () => [
    wall('#c9b48d', '#bda77e', 'plank') + frame(36, 22, 60, 50, '#8b2626', p('M66 27l7 14 15 2-11 10 3 15-14-7-14 7 3-15-11-10 15-2z', '#e2b04a')) + win(294, 24),
    lamp(200, 34) + r(18, 92, 52, 102, '#5d6e60') + r(22, 96, 44, 46, '#6d7f70') + r(22, 146, 44, 46, '#6d7f70') + times(3, i => r(30, 102 + i * 6, 28, 2, '#46544a')) + r(58, 116, 4, 12, GO) + p('M82 102l-8 14 8 4v40h26v-40l8-4-8-14q-13 8-26 0z', '#7c5a3a') + l('M95 96v8M80 100q15-10 30 0', '#6f7d80', 3) + table(278, 144, 104) + screen(288, 104, 36, 26, '#4f7c8c') + screen(334, 104, 36, 26, '#4a6b5d') + r(296, 136, 66, 8, INK),
    `<g class="furn-small">${l('M-4 206v-56', '#8b2626', 9) + r(-14, 196, 34, 12, '#8b2626') + p('M358 206v-28h36v28z', '#523621') + r(354, 172, 44, 8, '#7a5235')}</g>`,
  ],
  lung_somchai: () => [
    wall('#b3a2bd', '#a592b0', 'stripe') + frame(30, 22, 108, 60, '#a9794d', l('M46 34v28M40 36h12', '#55504a', 5) + l('M72 34l14 28M86 34L72 62', '#6f7d80', 4) + r(102, 34, 22, 14, '#8b2626') + r(110, 48, 6, 22, '#523621')) + win(296, 24),
    lamp(200, 34) + l('M30 192L52 94M84 192L62 94', '#a9794d', 7) + times(5, i => l(`M${48 - i * 4} ${112 + i * 16}h${18 + i * 8}`, '#7a5235', 5)) + table(280, 146, 102, '#a9794d') + l('M340 118l16-28', '#6f7d80', 3) + r(290, 118, 48, 28, '#8b2626') + c(304, 132, 9, INK) + c(324, 132, 9, INK) + plant(364, 146),
    `<g class="furn-small">${times(3, i => r(-10 + i * 24, 182 + (i % 2) * 4, 20, 24, '#8f9496') + r(-10 + i * 24, 182 + (i % 2) * 4, 20, 7, ['#8b2626', '#4a6b5d', GO][i])) + l('M384 206V150', '#a9794d', 5) + p('M372 206l4-24h18l6 24z', GO)}</g>`,
  ],
};

// ฉากห้อง 400x200 ของตัวใหม่ V.1 (6 ตัว) ใช้โครงมาตรฐาน + พร็อพส่วนตัวไม่ทับ 4 ช่อง
const modularPreset = (decorId, bedId, deskId, acId, tid) => () => {
  const pp = PERSONAL_PROPS_V1[tid] || ['', '', ''];
  return [
    (FURN_FIT_V1[decorId] || FURN_FIT_V1.decor_default) + pp[0],
    (FURN_FIT_V1[acId] || FURN_FIT_V1.ac_default) + (FURN_FIT_V1[bedId] || FURN_FIT_V1.bed_default) + (FURN_FIT_V1[deskId] || FURN_FIT_V1.desk_default) + pp[1],
    pp[2],
  ];
};
Object.assign(ROOM, ROOMS_M2, {
  pa_somsri: modularPreset('wall_cozy', 'bed_wood', 'desk_wood', 'ac_default', 'pa_somsri'),
  chang_tum: modularPreset('decor_default', 'bed_wood', 'desk_wood', 'ac_standard', 'chang_tum'),
  nong_cha: modularPreset('wall_cozy', 'bed_wood', 'desk_gaming', 'ac_standard', 'nong_cha'),
  noo_na: modularPreset('wall_cozy', 'bed_wood', 'desk_wood', 'ac_standard', 'noo_na'),
  sia_peng: modularPreset('wall_luxury', 'bed_luxury', 'desk_luxury', 'ac_inverter_ch', 'sia_peng'),
  lung_sak: modularPreset('wall_cozy', 'bed_wood', 'desk_wood', 'ac_default', 'lung_sak'),
  madam_chaba: modularPreset('wall_luxury', 'bed_cat_condo', 'desk_luxury', 'ac_inverter_ch', 'madam_chaba'),
});

const EMPTY = () => [
  wall('#b7a88d', '#ab9b7e', 'plank') + win(167, 26) + l('M34 30l10 16-8 10 12 16M354 20l-8 18 10 8-6 14', '#8d7d63'),
  l('M72 0v34', INK) + c(72, 41, 8, '#e9dec2') + l('M318 188L342 96', '#a9794d', 5) + p('M304 194l10-26 16 5-4 21z', GO) + box(36, 194, 54, 34),
  `<g class="furn-small">${r(362, 182, 32, 24, '#8f9496') + r(362, 182, 32, 7, '#4a6b5d')}</g>`,
];

// ขยายไม้กั้นห้องพังเต็ม 400x200 ไม่ขาดขอบขวา
const BROKEN = p('M-16 62l432-32v22L-16 86zM-16 110l432 26v22L-16 132z', '#a9794d')
  + p('M-16 62l432-32v4L-16 66zM-16 110l432 26v4L-16 114z', '#c49263')
  + r(144, 74, 112, 40, '#e2b04a')
  + times(6, i => p(`M${144 + i * 19} 114l10-40h9l-10 40z`, INK));

// ของอัปเกรดกันป่วน + เฟอร์นิเจอร์ที่ซื้อ ต้องเห็นในห้องจริงบนผืนผ้าใบ 400x200 (0 อนิเมชันวน)
export const FIT = {
  sound1: times(7, i => p(`M${148 + i * 15} 0h13v15l-6.5-4-6.5 4z`, '#4a453f')),
  sound2: times(22, i => p(`M${4 + i * 18} 6l9-6 9 6-9 8z`, i % 2 ? '#4a453f' : '#6b645b')) + times(6, i => r(2, 24 + i * 22, 12, 20, i % 2 ? '#4a453f' : '#6b645b')),
  // พัดลมดูดกลิ่นภาพนิ่ง 0 อนิเมชันวน (โซนผนังบนขวา x=244..294 ไม่ทับหน้าต่างหรือโต๊ะ)
  vent: r(244, 58, 48, 32, '#8f9496') + c(268, 74, 12.5, '#4a453f') + p('M268 74l-3.5-10h7zM268 74l10-3.5v7zM268 74l3.5 10h-7zM268 74l-10 3.5v-7z', '#d8d2c4') + c(268, 74, 2.8, GO),
  secondhand_ac: FIT_M2.ac_used,
  luxury_room: FIT_M2.ac_lux,
  steel_lock: FIT_M2.lock3,
  ghost_ward: FIT_M2.talisman,
  cctv_hallway: FIT_M2.cctv,
  ...FURN_FIT_V1,
};

const lay = (cls, g) => `<svg class="ly ${cls}" viewBox="0 0 400 200" preserveAspectRatio="none" aria-hidden="true">${g}</svg>`;
const cache = {};

function renderModularRoom(id, upgrades = [], broken = false, opts = {}) {
  const furn = opts.furn || {};
  const is404 = String(opts.roomId || '') === '404';
  const pp = id ? (PERSONAL_PROPS_V1[id] || ['', '', '']) : ['', '', ''];
  const upg = upgrades.filter(u => !(u === 'sound1' && upgrades.includes('sound2')));

  // ช่อง 1: ผนัง & พื้น (ห้อง 404 คงโทนสีม่วงอาถรรพ์ และซ้อนหิ้งสายมูได้)
  let wallSvg = is404
    ? FURN_FIT_V1.decor_404 + (furn.decor === 'decor_shrine' ? FURN_FIT_V1.decor_shrine : '')
    : (furn.decor === 'decor_shrine'
      ? FURN_FIT_V1.decor_default + FURN_FIT_V1.decor_shrine
      : (FURN_FIT_V1[furn.decor] || (upg.includes('luxury_room') ? FURN_FIT_V1.wall_luxury : FURN_FIT_V1.decor_default)));
  wallSvg += pp[0];

  // ช่อง 2-4: เตียง, โต๊ะ/ตู้, แอร์/โคมไฟ (ติดห้องถาวร ไม่ทับลู่วิ่งกลางและไม่ทับกันป่วน)
  const bedSvg = FURN_FIT_V1[furn.bed] || (upg.includes('luxury_room') ? FURN_FIT_V1.bed_luxury : FURN_FIT_V1.bed_default);
  const deskSvg = FURN_FIT_V1[furn.desk] || (upg.includes('luxury_room') ? FURN_FIT_V1.desk_luxury : FURN_FIT_V1.desk_default);
  const acSvg = FURN_FIT_V1[furn.ac]
    || (upg.includes('luxury_room') ? FURN_FIT_V1.ac_inverter_ch : upg.includes('secondhand_ac') ? FIT.secondhand_ac + FURN_FIT_V1.ac_default : FURN_FIT_V1.ac_default);

  // อัปเกรดหมวดกันป่วน (อยู่ขอบเพดาน/ซ้าย ไม่ทับเฟอร์นิเจอร์)
  const defSvg = upg.filter(u => u !== 'secondhand_ac' && u !== 'luxury_room').map(u => FIT[u] || '').join('');
  const midSvg = defSvg + acSvg + bedSvg + deskSvg + pp[1] + (broken ? BROKEN : '');
  const fgSvg = pp[2];

  return lay('bk0', wallSvg) + lay('mid', midSvg) + whoOf(id, opts?.partner, opts) + lay('fr', fgSvg);
}

/**
 * วาดฉากห้อง 400x200
 * - เรียกแบบเดิม roomArt(tenantId, upgrades, broken) ใช้งานได้ 100%
 * - เรียกแบบ V.1 roomArt(tenantId, upgrades, broken, { furn, roomId, sealed404 }) เพื่อแยกชั้นเฟอร์นิเจอร์ถาวร 4 ช่องออกจากพร็อพส่วนตัวลูกบ้าน
 */
const charFull = (id, mood) => v4CharImg(id, 'full', mood) || doll(id);
const whoOf = (id, mate, opts) => !id ? '' : mate ? `<span class="who duo1">${charFull(id, opts?.mood)}</span><span class="who duo2">${charFull(mate, opts?.partnerMood)}</span>` : `<span class="who">${charFull(id, opts?.mood)}</span>`; // คู่แฟนกันอยู่ห้องเดียว: หุ่น 2 ตัวยืนแยกซ้าย-ขวา
export function roomArt(id, upgrades = [], broken = false, opts = null) {
  if (opts?.sealed404) return sealed404Art();
  if (opts && (opts.furn || opts.useModular || String(opts.roomId || '') === '404')) {
    return renderModularRoom(id, upgrades, broken, opts);
  }
  const [a, b, f] = cache[id] ??= (ROOM[id] || EMPTY)();
  return lay('bk0', a)
    + lay('mid', upgrades.filter(u => !(u === 'sound1' && upgrades.includes('sound2'))).map(u => FIT[u] || '').join('') + b + (broken ? BROKEN : ''))
    + whoOf(id, opts?.partner, opts)
    + lay('fr', f);
}

// ฉากหลังเลื่อนช้ากว่าตึก
export const sky = () => `<div class="sky" aria-hidden="true"><svg class="far" viewBox="0 0 1200 400" preserveAspectRatio="xMinYMax slice"><g class="sun">${c(230, 90, 42, '#e2b04a')}</g>${times(5, i => p(`M${60 + i * 260} ${80 + (i % 2) * 50}q8-22 30-16 14-22 36-4 26-4 26 20z`, CR))}${times(16, i => r(i * 78, 190 + (i * 53) % 90, 62, 220, '#b59a7c'))}</svg><svg class="near" viewBox="0 0 1400 400" preserveAspectRatio="xMinYMax slice">${times(14, i => r(i * 106, 270 + (i * 37) % 60, 92, 150, i % 2 ? '#8a6a58' : '#987762') + times(6, j => r(i * 106 + 12 + (j % 3) * 26, 290 + (i * 37) % 60 + (j / 3 | 0) * 32, 13, 16, '#e9c980')))}</svg></div>`;
export const street = side => side === 'l'
  ? `<svg class="st" viewBox="0 0 70 200" aria-hidden="true">${l('M26 200V34q0-10 22-10', '#3a2a1f', 5)}${p('M40 20h20l5 10H36z', '#8b2626')}<path class="glow" d="M50 30L24 198H70z"/>${plant(50, 200)}</svg>`
  : `<svg class="st" viewBox="0 0 150 200" aria-hidden="true">${r(24, 92, 11, 108, '#523621')}${c(28, 66, 30, '#4a6b5d')}${c(52, 82, 24, '#3c5a4d')}${times(4, i => c(10 + i * 14, 70 + (i % 2) * 24, 4, '#e2b04a'))}${c(66, 184, 14, INK)}${c(126, 184, 14, INK)}${c(66, 184, 6, '#8f9496')}${c(126, 184, 6, '#8f9496')}${p('M62 182l14-26h30l8 14 10 12H86z', '#8b2626')}${r(72, 148, 34, 8, INK)}${l('M116 180l-10-40h-8', '#55504a', 4)}</svg>`;

// โต๊ะหมอดูข้างหอ: ซุ้มตัดกระดาษ + อาจารย์หมอดูฆราวาส v4 (ห้ามลุคพระ)
export const oracleStall = () => `<svg class="stall" viewBox="0 38 170 172" aria-hidden="true">
<g class="seer"><image href="${v4CharUrl('oracle', 'full', 'main')}" x="35" y="54" width="100" height="127" preserveAspectRatio="xMidYMax meet"/></g>
<g class="desk">${p('M30 148h110l8 62H22z', '#8b2626')}${r(26, 142, 118, 10, '#a83a30')}${times(12, i => p(`M${30 + i * 10} 152l5 9 5-9z`, GO))}${p('M70 168h30l-3 26H73z', '#6e1d1d')}${p('M85 172l3 6 6 1-4 4 1 6-6-3-6 3 1-6-4-4 6-1z', GO)}
${r(42, 130, 14, 18, CR)}${r(58, 132, 14, 18, CR)}${r(43, 132, 12, 4, '#8b2626')}${r(59, 134, 12, 4, '#4a6b5d')}${c(126, 134, 11, '#bcd9d6')}${c(122, 130, 3, '#fff')}${r(116, 143, 20, 5, GO)}</g>
</svg>`;

export { sealed404Art, lobbyArt, lobbySlotArt, rooftopArt, furnPreview, eventScene, eventStamp, icon };
