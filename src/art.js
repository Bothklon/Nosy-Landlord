import { face } from './dolls.js';
// ภาพสำรองแบบกระดาษตัด เมื่อ PNG จริงมา ให้ใส่ id ใน READY (ชื่อไฟล์ตาม docs/ART_SPEC.md)
const READY = new Set([]);
export function portrait(id, plain) {
  return READY.has(id) ? `<i class="pt" style="background-image:url(assets/art/characters/${id}_portrait_sheet.png)"></i>` : face(id, plain);
}
export { oracleStall as oracleArt } from './scene.js';
