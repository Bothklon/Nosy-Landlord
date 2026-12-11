// กรอบการ์ดแคปแชร์ 2 แบบสไตล์ Paper Oracle (แนวตั้ง 540x960 สำหรับ M3)
// 1. chatShareCardSVG  — การ์ดแคปแชตกลุ่มไลน์ลูกบ้านพร้อมลายน้ำชื่อเกมและชื่อหอ
// 2. reportCard28SVG   — ใบสรุปปลดหนี้ 28 วัน (Landlord Report Card: ผังตึก 10 ห้อง + ฉายา + สถิติคดี)

const esc = s => String(s ?? '').replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));

const PAPER_DEFS = `<defs>
  <filter id="card-sh" x="-5%" y="-5%" width="110%" height="110%">
    <feDropShadow dx="0" dy="4" stdDeviation="4" flood-color="#231a14" flood-opacity=".22"/>
  </filter>
  <pattern id="paper-dots" width="16" height="16" patternUnits="userSpaceOnUse">
    <circle cx="3" cy="4" r=".9" fill="#a98e68" opacity=".25"/>
    <circle cx="11" cy="12" r=".7" fill="#8b6f4e" opacity=".2"/>
  </pattern>
</defs>`;

const FRAME_BG = (subtitle) => `
  <rect width="540" height="960" fill="#e8dcc2"/>
  <rect width="540" height="960" fill="url(#paper-dots)"/>
  <!-- กรอบกระดาษแดง-ทองแบบ Paper Oracle -->
  <rect x="18" y="18" width="504" height="924" rx="14" fill="#f5edd9" stroke="#8b2626" stroke-width="4" filter="url(#card-sh)"/>
  <rect x="28" y="28" width="484" height="904" rx="10" fill="none" stroke="#c99a3b" stroke-width="2" stroke-dasharray="8 5"/>
  <!-- มุมทอง 4 มุม -->
  <path d="M28 52V28h24M512 52V28h-24M28 908v24h24M512 908v24h-24" fill="none" stroke="#8b2626" stroke-width="4"/>
  <!-- ลายน้ำด้านล่าง -->
  <rect x="44" y="876" width="452" height="42" rx="8" fill="#231a14"/>
  <text x="270" y="902" text-anchor="middle" font-family="sans-serif" font-size="16" font-weight="700" fill="#f4ecd8">หอนี้มีเรื่อง · Rent &amp; Rumors${subtitle ? ' · ' + esc(subtitle) : ''}</text>`;

// ---- ตัดบรรทัดข้อความไทย/อังกฤษ: วัดความกว้างโดยประมาณ (สระ/วรรณยุกต์ซ้อนกว้าง 0) ตัดตามคำถ้ามี Intl.Segmenter ----
const charW = (ch, fs) => {
  const cp = ch.codePointAt(0);
  if (cp === 0x0E31 || (cp >= 0x0E34 && cp <= 0x0E3A) || (cp >= 0x0E47 && cp <= 0x0E4E) || cp === 0x200B) return 0;
  if (cp > 0x2E80) return fs * 1.0; // อีโมจิ/CJK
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

/**
 * 1. การ์ดแคปแชตกลุ่มไลน์ลูกบ้าน (แนวตั้ง 540x960)
 * ข้อความยาวจะตัดบรรทัดเอง (สูงสุด 4 บรรทัด/บับเบิล ตัดท้ายด้วย …) และบับเบิลสูงตามจำนวนบรรทัด
 * ถ้าพื้นที่แชตไม่พอ จะตัดข้อความเก่าสุดออกให้เหลือชุดล่าสุดที่พอดีกรอบ
 * @param {object} opts { dormName, day, title, messages: [{ sender, text, isLandlord }], verdictLabel, statsText }
 */
export function chatShareCardSVG(opts = {}) {
  const dormName = opts.dormName || 'หอพักสายเสือก';
  const day = opts.day ?? 1;
  const title = opts.title || 'ดราม่าประจำคืน';
  const FS = 16, LH = 22, MAXW = 340, MAXL = 4, AREA_TOP = 158, AREA_BOT = 762;
  const laid = (opts.messages || []).slice(-5).map(m => {
    const lines = wrapLines(m.text, MAXW, FS, MAXL);
    const sender = String(m.sender || 'ลูกบ้าน');
    return { m, sender, lines: lines.length ? lines : [''], h: 20 + Math.max(1, lines.length) * LH + 14 };
  });
  const need = ms => ms.reduce((a, b) => a + 20 + b.h + 10, 0);
  while (laid.length > 1 && need(laid) > AREA_BOT - AREA_TOP) laid.shift();
  let cy = AREA_TOP;
  const verdictLabel = opts.verdictLabel || 'เจ้าของหอเลือก: ปั่นให้ตีกัน';
  const statsText = opts.statsText || '';

  const bubbles = laid.map(({ m, sender, lines, h }) => {
    const y = cy + 20; cy += 20 + h + 10;
    const isMe = Boolean(m.isLandlord);
    const bx = isMe ? 112 : 56;
    const fill = isMe ? '#dce9d5' : '#fffaf0';
    const stroke = isMe ? '#4a6b5d' : '#c9b38c';
    const senderT = wrapLines(sender, 340, 14, 1)[0] || '';
    return `<g filter="url(#card-sh)">
      <text x="${bx + 6}" y="${y - 6}" font-family="sans-serif" font-size="14" font-weight="700" fill="#5a3a26">${esc(senderT)}</text>
      <rect x="${bx}" y="${y}" width="372" height="${h}" rx="12" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
      ${lines.map((ln, k) => `<text x="${bx + 16}" y="${y + 28 + k * LH}" font-family="sans-serif" font-size="${FS}" fill="#231a14">${esc(ln)}</text>`).join('')}
    </g>`;
  }).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 540 960" role="img" aria-label="การ์ดแคปแชตกลุ่มไลน์ลูกบ้าน">
  ${PAPER_DEFS}
  ${FRAME_BG('กลุ่มไลน์ลูกบ้าน')}
  <!-- หัวแชตกลุ่มไลน์ -->
  <rect x="44" y="48" width="452" height="82" rx="10" fill="#8b2626"/>
  <rect x="44" y="122" width="452" height="8" fill="#c99a3b"/>
  <text x="270" y="82" text-anchor="middle" font-family="sans-serif" font-size="24" font-weight="800" fill="#f4ecd8">กลุ่มไลน์: ${esc(dormName)}</text>
  <text x="270" y="110" text-anchor="middle" font-family="sans-serif" font-size="15" fill="#f2d29a">วันที่ ${esc(day)} · ${esc(title)}</text>
  <!-- พื้นหลังแชต -->
  <rect x="44" y="146" width="452" height="624" rx="10" fill="#efe4cc" stroke="#d5c29e" stroke-width="2"/>
  ${bubbles}
  <!-- แถบสรุปคำตัดสินเจ้าของหอ -->
  <g filter="url(#card-sh)">
    <rect x="56" y="786" width="428" height="74" rx="10" fill="#fffaf0" stroke="#8b2626" stroke-width="2.5"/>
    <text x="270" y="818" text-anchor="middle" font-family="sans-serif" font-size="18" font-weight="800" fill="#8b2626">${esc(verdictLabel)}</text>
    ${statsText ? `<text x="270" y="844" text-anchor="middle" font-family="sans-serif" font-size="14" fill="#5a3a26">${esc(statsText)}</text>` : ''}
  </g>
</svg>`;
}

/**
 * 2. ใบสรุปปลดหนี้ 28 วัน (Landlord Report Card — แนวตั้ง 540x960)
 * @param {object} opts { dormName, titleBadge, endingLabel, rooms: [{ code, name, occupied, built? }], unbuiltRooms?: ['301','404',...], cash, peace, heat, combosCount, fineCount, days }
 * สถานะห้อง: มีคนอยู่ / ว่าง (สร้างแล้วแต่ไม่มีคน) / ยังไม่สร้าง (กรอบเทาจางลายขีด)
 * ฟิลด์ใหม่ (ไม่บังคับ): opts.unbuiltRooms = รหัสห้องที่ยังไม่ปลดล็อก  หรือ rooms[i].built === false  (ถ้าไม่ส่ง = ทุกห้องถือว่าสร้างแล้ว เหมือนเดิม)
 */
export function reportCard28SVG(opts = {}) {
  const dormName = opts.dormName || 'หอพักสายเสือก';
  const titleBadge = opts.titleBadge || 'เจ้าพ่อหอพักสายเสือก';
  const endingLabel = opts.endingLabel || 'ปลดหนี้ครบ 4 งวดสำเร็จ!';
  const days = opts.days ?? 28;
  const lost = !!opts.lost;
  const cash = opts.cash ?? 0;
  const peace = opts.peace ?? 0;
  const heat = opts.heat ?? 0;
  const combosCount = opts.combosCount ?? 0;
  const fineCount = opts.fineCount ?? 0;

  // ผังตึก 10 ห้อง: ห้องใต้หลังคา 404 + ชั้น 3 (301-303) + ชั้น 2 (201-203) + ชั้น 1 (101-103)
  const roomMap = new Map((opts.rooms || []).map(rm => [String(rm.code), rm]));
  const unbuilt = new Set((opts.unbuiltRooms || []).map(String));
  const drawRoom = (code, x, y, w = 132, h = 58) => {
    const rm = roomMap.get(code);
    if (unbuilt.has(code) || (rm && rm.built === false)) {
      return `<g opacity=".7">
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="#e6dec9" stroke="#b9b2a0" stroke-width="2" stroke-dasharray="6 5"/>
      <path d="M${x + 8} ${y + h - 8}L${x + w - 8} ${y + 8}" stroke="#cfc7b3" stroke-width="1.5" stroke-dasharray="4 5"/>
      <text x="${x + 25}" y="${y + 19}" text-anchor="middle" font-family="sans-serif" font-size="11" font-weight="700" fill="#a39c8a">${code}</text>
      <text x="${x + w / 2}" y="${y + 44}" text-anchor="middle" font-family="sans-serif" font-size="13" font-weight="700" fill="#a39c8a">ยังไม่สร้าง</text>
    </g>`;
    }
    const occ = rm && rm.occupied;
    const fill = occ ? '#fffaf0' : '#dfd2b5';
    const stroke = code === '404' ? '#6d4e87' : (occ ? '#8b2626' : '#a99778');
    const label = esc(occ ? (rm.name || 'มีผู้เช่า') : 'ว่าง');
    return `<g>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
      <rect x="${x + 6}" y="${y + 6}" width="38" height="18" rx="4" fill="${stroke}"/>
      <text x="${x + 25}" y="${y + 19}" text-anchor="middle" font-family="sans-serif" font-size="11" font-weight="700" fill="#f4ecd8">${code}</text>
      <text x="${x + w / 2}" y="${y + 44}" text-anchor="middle" font-family="sans-serif" font-size="13" font-weight="700" fill="#231a14">${label.slice(0, 12)}</text>
    </g>`;
  };

  const floors = [
    ['301', '302', '303'],
    ['201', '202', '203'],
    ['101', '102', '103'],
  ];
  const grid = drawRoom('404', 204, 286, 132, 54) + floors.map((row, fi) =>
    row.map((code, ci) => drawRoom(code, 58 + ci * 146, 352 + fi * 68)).join('')
  ).join('');

  const statBox = (x, y, label, val, color) => `<g filter="url(#card-sh)">
    <rect x="${x}" y="${y}" width="206" height="78" rx="10" fill="#fffaf0" stroke="${color}" stroke-width="2"/>
    <text x="${x + 103}" y="${y + 28}" text-anchor="middle" font-family="sans-serif" font-size="14" fill="#5a3a26">${esc(label)}</text>
    <text x="${x + 103}" y="${y + 60}" text-anchor="middle" font-family="sans-serif" font-size="24" font-weight="800" fill="${color}">${esc(val)}</text>
  </g>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 540 960" role="img" aria-label="ใบสรุปปลดหนี้ 28 วัน">
  ${PAPER_DEFS}
  ${FRAME_BG(`Report Card ${days} วัน`)}
  <!-- หัวใบประกาศปลดหนี้ -->
  <rect x="44" y="48" width="452" height="96" rx="10" fill="#8b2626"/>
  <rect x="44" y="136" width="452" height="8" fill="#c99a3b"/>
  <text x="270" y="84" text-anchor="middle" font-family="sans-serif" font-size="26" font-weight="800" fill="#f4ecd8">ใบสรุปผลงานเจ้าของหอ</text>
  <text x="270" y="118" text-anchor="middle" font-family="sans-serif" font-size="17" font-weight="700" fill="#f2d29a">${esc(dormName)} · ${esc(endingLabel)}</text>

  <!-- ป้ายฉายาเจ้าของหอ -->
  <g filter="url(#card-sh)">
    <rect x="64" y="164" width="412" height="82" rx="12" fill="#fffaf0" stroke="#c99a3b" stroke-width="3"/>
    <text x="270" y="192" text-anchor="middle" font-family="sans-serif" font-size="14" fill="#7a5235">ฉายาที่ได้รับ</text>
    <text x="270" y="228" text-anchor="middle" font-family="sans-serif" font-size="24" font-weight="800" fill="#8b2626">★ ${esc(titleBadge)} ★</text>
  </g>

  <!-- ผังตึก 10 ห้องสุดท้าย -->
  <text x="270" y="274" text-anchor="middle" font-family="sans-serif" font-size="15" font-weight="700" fill="#5a3a26">ผังตึก 10 ห้องสุดท้าย</text>
  <rect x="44" y="280" width="452" height="284" rx="10" fill="#efe4cc" stroke="#c9b38c" stroke-width="2"/>
  ${grid}

  <!-- สถิติ 4 ช่อง -->
  ${statBox(56, 586, 'เงินสดคงเหลือ', `฿${Number(cash).toLocaleString()}`, '#4a6b5d')}
  ${statBox(278, 586, 'ความสงบของตึก', `${peace}%`, '#3f6073')}
  ${statBox(56, 680, 'ความเสี่ยงเพ่งเล็ง', `${heat}%`, '#8b2626')}
  ${statBox(278, 680, 'คอมโบลับ / คดีปรับ', `${combosCount} / ${fineCount}`, '#a97c28')}

  <!-- ตราประทับ Paper Oracle -->
  <g transform="rotate(-7 270 818)">
    <rect x="148" y="786" width="244" height="58" rx="8" fill="none" stroke="#8b2626" stroke-width="3.5"/>
    <text x="270" y="822" text-anchor="middle" font-family="sans-serif" font-size="20" font-weight="800" fill="#8b2626">${lost ? 'จบที่วันที่ ' + esc(days) : 'ผ่านครบ ' + esc(days) + ' วัน · V1'}</text>
  </g>
</svg>`;
}
