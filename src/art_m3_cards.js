// การ์ดแชร์สไตล์กระดาษตัด (แนวตั้ง 540x960 · 0 อนิเมชันวน · แบรนด์ หอนี้มีเรื่อง · Nosy Landlord)
// reportCard28SVG / reportCard42SVG — ใบสรุปเจ้าของหอ 42 วัน (ผังตึก 5 ชั้น 15 ห้อง + พิกัด 404 จริง + ฉายา + สถิติ)

const esc = s => String(s ?? '').replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));

const PAPER_DEFS = `<defs>
  <filter id="card-sh" x="-5%" y="-5%" width="110%" height="110%">
    <feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#231a14" flood-opacity=".2"/>
  </filter>
  <pattern id="paper-dots" width="16" height="16" patternUnits="userSpaceOnUse">
    <circle cx="3" cy="4" r=".9" fill="#a98e68" opacity=".25"/>
    <circle cx="11" cy="12" r=".7" fill="#8b6f4e" opacity=".2"/>
  </pattern>
</defs>`;

const FRAME_BG = (subtitle) => `
  <rect width="540" height="960" fill="#e8dcc2"/>
  <rect width="540" height="960" fill="url(#paper-dots)"/>
  <!-- กรอบกระดาษแดง-ทอง -->
  <rect x="18" y="18" width="504" height="924" rx="14" fill="#f5edd9" stroke="#8b2626" stroke-width="4" filter="url(#card-sh)"/>
  <rect x="28" y="28" width="484" height="904" rx="10" fill="none" stroke="#c99a3b" stroke-width="2" stroke-dasharray="8 5"/>
  <!-- มุมทอง-แดง 4 มุม -->
  <path d="M28 52V28h24M512 52V28h-24M28 908v24h24M512 908v24h-24" fill="none" stroke="#8b2626" stroke-width="4"/>
  <!-- ลายน้ำด้านล่าง -->
  <rect x="44" y="882" width="452" height="38" rx="8" fill="#231a14"/>
  <text x="270" y="906" text-anchor="middle" font-family="sans-serif" font-size="15" font-weight="700" fill="#f4ecd8">หอนี้มีเรื่อง · Nosy Landlord${subtitle ? ' · ' + esc(subtitle) : ''}</text>`;

// ---- ตัดบรรทัดข้อความไทย/อังกฤษ ----
const charW = (ch, fs) => {
  const cp = ch.codePointAt(0);
  if (cp === 0x0E31 || (cp >= 0x0E34 && cp <= 0x0E3A) || (cp >= 0x0E47 && cp <= 0x0E4E) || cp === 0x200B) return 0;
  if (cp > 0x2E80) return fs * 1.0;
  if (cp >= 0x0E00 && cp <= 0x0E7F) return fs * 0.56;
  if (/[A-Z0-9]/.test(ch)) return fs * 0.62;
  if (ch === ' ') return fs * 0.3;
  return fs * 0.52;
};
const textW = (s, fs) => [...s].reduce((a, ch) => a + charW(ch, fs), 0);
const segs = (s) => {
  try { return [...new Intl.Segmenter('th', { granularity: 'word' }).segment(s)].map(x => x.segment); } catch { return [...s]; }
};
export function wrapLines(text, maxW, fs, maxLines) {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
  const lines = []; let cur = '';
  const push = () => { if (cur.trim()) lines.push(cur.trimEnd()); cur = ''; };
  for (const seg of segs(clean)) {
    if (textW(cur + seg, fs) <= maxW) { cur += seg; continue; }
    push();
    if (textW(seg, fs) <= maxW) { cur = seg.trimStart(); continue; }
    for (const ch of seg) { if (textW(cur + ch, fs) > maxW) push(); cur += ch; }
  }
  push();
  if (lines.length <= maxLines) return lines;
  const out = lines.slice(0, maxLines);
  let last = out[maxLines - 1];
  while (last && textW(last + '…', fs) > maxW) last = [...last].slice(0, -1).join('');
  out[maxLines - 1] = last.trimEnd() + '…';
  return out;
}

function resolvePos404(opts, roomMap) {
  const raw = Number(opts.pos404);
  if (raw === 1 || raw === 2 || raw === 3) return raw;
  const has401 = roomMap.has('401'), has402 = roomMap.has('402'), has403 = roomMap.has('403');
  if (!has401 && (has402 || has403)) return 1;
  if (!has403 && (has401 || has402)) return 3;
  return 2;
}

/**
 * ใบสรุปเจ้าของหอ V.1 (ผังตึก 5 ชั้น 15 ห้อง + 42 วัน — แนวตั้ง 540x960)
 * คงชื่อ reportCard28SVG เพื่อเข้ากันได้กับโค้ด/เทสต์เดิม และ export reportCard42SVG เป็นชื่อพ้อง
 * @param {object} opts { dormName, titleBadge, endingLabel, rooms: [{ code, name, occupied, built?, grade? }], unbuiltRooms?: string[], pos404?: 1|2|3, cash, peace, heat, combosCount, fineCount, days, lost, tampered }
 */
export function reportCard28SVG(opts = {}) {
  const dormName = opts.dormName || 'หอพักสายเสือก';
  const titleBadge = opts.titleBadge || 'เจ้าพ่อหอพักสายเสือก';
  const days = opts.days ?? 42;
  const endingLabel = opts.endingLabel || `อยู่รอดครบ ${days} วัน!`;
  const lost = !!opts.lost;
  const tampered = !!opts.tampered;
  const cash = opts.cash ?? 0;
  const peace = opts.peace ?? 0;
  const heat = opts.heat ?? 0;
  const combosCount = opts.combosCount ?? 0;
  const fineCount = opts.fineCount ?? 0;

  // ผังตึก 5 ชั้น 15 ห้อง: ชั้น 5 (501-503) -> ชั้น 4 (รับพิกัด pos404 ซ้าย/กลาง/ขวา) -> ชั้น 3-1
  const roomMap = new Map((opts.rooms || []).map(rm => [String(rm.code), rm]));
  const unbuilt = new Set((opts.unbuiltRooms || []).map(String));
  const pos404 = resolvePos404(opts, roomMap);
  const hasFloor6 = ['601', '602', '603'].some(code => {
    const rm = roomMap.get(code);
    return rm && rm.built !== false && !unbuilt.has(code);
  });
  const planTitle = hasFloor6 ? 'ผังตึก 6 ชั้น 18 ห้องสุดท้าย' : 'ผังตึก 5 ชั้น 15 ห้องสุดท้าย';
  const floor4 = pos404 === 1 ? ['404', '402', '403']
    : pos404 === 3 ? ['401', '402', '404']
      : ['401', '404', '403'];

  const floors = [
    { no: 5, codes: ['501', '502', '503'] },
    { no: 4, codes: floor4 },
    { no: 3, codes: ['301', '302', '303'] },
    { no: 2, codes: ['201', '202', '203'] },
    { no: 1, codes: ['101', '102', '103'] },
  ];

  const drawRoom = (code, x, y, w = 132, h = 50) => {
    const rm = roomMap.get(code);
    const is404 = code === '404';
    if (unbuilt.has(code) || (rm && rm.built === false)) {
      return `<g opacity=".92">
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="#e6dec9" stroke="${is404 ? '#8a7a9e' : '#b9b2a0'}" stroke-width="1.8" stroke-dasharray="6 4"/>
      <path d="M${x + 8} ${y + h - 8}L${x + w - 8} ${y + 8}" stroke="#cfc7b3" stroke-width="1.4" stroke-dasharray="4 4"/>
      <text x="${x + 24}" y="${y + 16}" text-anchor="middle" font-family="sans-serif" font-size="10.5" font-weight="700" fill="#8f8877">${code}</text>
      <text x="${x + w / 2}" y="${y + 38}" text-anchor="middle" font-family="sans-serif" font-size="12.5" font-weight="700" fill="#6b5c48">${is404 ? 'ปิดตาย' : 'ยังไม่สร้าง'}</text>
    </g>`;
    }
    const occ = rm && rm.occupied;
    const fill = is404 ? (occ ? '#f4eefb' : '#e4dcf0') : (occ ? '#fffaf0' : '#dfd2b5');
    const stroke = is404 ? '#6d4e87' : (occ ? '#8b2626' : '#a99778');
    const rawLabel = occ ? (rm.name || 'มีผู้เช่า') : 'ว่าง';
    const [fitLabel] = wrapLines(rawLabel, w - 16, 12.5, 1);
    const gradeDot = rm && rm.grade >= 2
      ? `<circle cx="${x + w - 11}" cy="${y + 13}" r="4.5" fill="#c99a3b"/>`
      : rm && rm.grade === 1
        ? `<circle cx="${x + w - 11}" cy="${y + 13}" r="4" fill="#4a6b5d"/>`
        : '';
    return `<g>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
      <rect x="${x + 5}" y="${y + 5}" width="34" height="16" rx="4" fill="${stroke}"/>
      <text x="${x + 22}" y="${y + 16.5}" text-anchor="middle" font-family="sans-serif" font-size="10.5" font-weight="700" fill="#f4ecd8">${code}</text>
      ${gradeDot}
      <text x="${x + w / 2}" y="${y + 39}" text-anchor="middle" font-family="sans-serif" font-size="12.5" font-weight="700" fill="#231a14">${esc(fitLabel || rawLabel.slice(0, 11))}</text>
    </g>`;
  };

  // ผัง 5 ชั้นอยู่ช่วง y=236..540 (5 แถว x 50px, ระยะแถว 57px -> ล่างสุด y=524)
  const grid = floors.map((fl, fi) => {
    const y = 246 + fi * 57;
    const flTag = `<text x="53" y="${y + 30}" text-anchor="middle" font-family="sans-serif" font-size="11" font-weight="800" fill="#7a5235">ช.${fl.no}</text>`;
    return flTag + fl.codes.map((code, ci) => drawRoom(code, 68 + ci * 141, y, 132, 50)).join('');
  }).join('');

  const [badgeLine] = wrapLines(`★ ${titleBadge} ★`, 388, 22, 1);
  const [subLine] = wrapLines(`${dormName} · ${endingLabel}`, 424, 16, 1);

  const statBox = (x, y, label, val, color) => `<g filter="url(#card-sh)">
    <rect x="${x}" y="${y}" width="208" height="66" rx="10" fill="#fffaf0" stroke="${color}" stroke-width="2"/>
    <text x="${x + 104}" y="${y + 24}" text-anchor="middle" font-family="sans-serif" font-size="13" fill="#5a3a26">${esc(label)}</text>
    <text x="${x + 104}" y="${y + 52}" text-anchor="middle" font-family="sans-serif" font-size="22" font-weight="800" fill="${color}">${esc(val)}</text>
  </g>`;

  const stampText = lost ? `จบที่วันที่ ${esc(days)}` : `ผ่านครบ ${esc(days)} วัน · V1`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 540 960" role="img" aria-label="ใบสรุปเจ้าของหอ ${esc(days)} วัน หอนี้มีเรื่อง Nosy Landlord">
  ${PAPER_DEFS}
  ${FRAME_BG(`สรุป ${days} วัน`)}

  <!-- หัวใบประกาศผลงานเจ้าของหอ (y=42..126) -->
  <rect x="44" y="42" width="452" height="84" rx="10" fill="#8b2626"/>
  <rect x="44" y="118" width="452" height="8" fill="#c99a3b"/>
  <text x="270" y="75" text-anchor="middle" font-family="sans-serif" font-size="24" font-weight="800" fill="#f4ecd8">ใบสรุปผลงานเจ้าของหอ</text>
  <text x="270" y="104" text-anchor="middle" font-family="sans-serif" font-size="15.5" font-weight="700" fill="#f2d29a">${esc(subLine)}</text>

  <!-- ป้ายฉายาเจ้าของหอ (y=138..204) -->
  <g filter="url(#card-sh)">
    <rect x="58" y="138" width="424" height="66" rx="12" fill="#fffaf0" stroke="#c99a3b" stroke-width="3"/>
    <text x="270" y="161" text-anchor="middle" font-family="sans-serif" font-size="13" fill="#7a5235">ฉายาที่ได้รับ</text>
    <text x="270" y="191" text-anchor="middle" font-family="sans-serif" font-size="21" font-weight="800" fill="#8b2626">${esc(badgeLine)}</text>
  </g>

  <!-- ผังตึก 5 ชั้น 15 ห้องสุดท้าย (y=216..540) -->
  <text x="270" y="227" text-anchor="middle" font-family="sans-serif" font-size="14" font-weight="700" fill="#5a3a26">${planTitle} (404 ช่อง${pos404 === 1 ? 'ซ้าย' : pos404 === 3 ? 'ขวา' : 'กลาง'})</text>
  <rect x="40" y="236" width="460" height="304" rx="10" fill="#efe4cc" stroke="#c9b38c" stroke-width="2"/>
  ${grid}

  <!-- สถิติ 4 ช่อง (y=556..698) -->
  ${statBox(54, 556, 'เงินสดคงเหลือ', `฿${Number(cash).toLocaleString()}`, '#4a6b5d')}
  ${statBox(278, 556, 'ความสงบของตึก', `${peace}%`, '#3f6073')}
  ${statBox(54, 634, 'ความเสี่ยงเพ่งเล็ง', `${heat}%`, '#8b2626')}
  ${statBox(278, 634, 'คอมโบลับ / คดีปรับ', `${combosCount} / ${fineCount}`, '#a97c28')}

  <!-- โซนตราประทับแดงแยกอิสระ (y=720..836 เว้นห่างจากกล่องสถิติ 22px และห่างจากแถบล่าง 46px ไม่ทับตัวหนังสือหรือคำว่า "อยู่") -->
  <g transform="rotate(-5 270 778)">
    <rect x="136" y="748" width="268" height="58" rx="9" fill="#fffaf0" fill-opacity=".68" stroke="#8b2626" stroke-width="3.5"/>
    <rect x="142" y="754" width="256" height="46" rx="6" fill="none" stroke="#8b2626" stroke-width="1.2" stroke-dasharray="5 3"/>
    <text x="270" y="785" text-anchor="middle" font-family="sans-serif" font-size="20" font-weight="800" fill="#8b2626">${stampText}</text>
  </g>
  ${tampered ? `<g class="tamper-badge"><rect x="378" y="844" width="114" height="24" rx="5" fill="#efe2bf" stroke="#8b5a2b" stroke-width="1.5" stroke-dasharray="4 3"/><text x="435" y="860" text-anchor="middle" font-family="sans-serif" font-size="12" font-weight="700" fill="#7a431d">ปรับแต่งเซฟ</text></g>` : ''}
</svg>`;
}

export const reportCard42SVG = reportCard28SVG;
