// กฎเส้นหมึก v4 จากห้องแม่แบบ (game-assets/nosy/_templates/build-sheets.mjs)
// เส้นสองชั้นเฉพาะคิ้วและปาก, แว่นเป็นเส้นบาง, เส้นอื่นภายในตัวลบออก
// ผลลัพธ์ใช้ class="ln v4" จึงรันซ้ำได้โดยไม่ซ้อนเส้น (idempotent)
const INK = '#231a14', HAIR_HI = '#5A463A', RED_V4 = '#8B2626', RED_BRIGHT = '#C93B32';
const LN_RE = /<path class="ln"([^>]*?)\/>/g;
function kind(attrs) {
  const d = (attrs.match(/ d="([^"]+)"/) || [])[1] || '';
  const stroke = (attrs.match(/stroke="([^"]+)"/) || [])[1] || '';
  const y = [...d.matchAll(/-?\d+(?:\.\d+)?/g)].map(m => +m[0])[1] ?? 0;
  const hv = /[hvz]/i.test(d);
  if (stroke === INK && hv) return 'glasses';
  if (stroke === INK && !hv && y >= 30 && y <= 46) return 'brow';
  if (stroke === '#6e3327' && !hv && y >= 55 && y <= 66) return 'mouth';
  return 'remove';
}
export function v4Ink(svg) {
  return svg.replace(LN_RE, (_w, attrs) => {
    const d = (attrs.match(/ d="([^"]+)"/) || [])[1] || '';
    const ln = (s, w) => `<path class="ln v4" d="${d}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round"/>`;
    const hi = (s, w) => `<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round"/>`;
    switch (kind(attrs)) {
      case 'brow': return ln(INK, 2.2) + hi(HAIR_HI, 0.9);
      case 'mouth': return ln(RED_V4, 2) + hi(RED_BRIGHT, 0.8);
      case 'glasses': return ln(INK, 1.6);
      default: return '';
    }
  });
}
