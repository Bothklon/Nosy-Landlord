import { face } from './dolls.js';
// ภาพสำรองแบบกระดาษตัด เมื่อ PNG จริงมา ให้ใส่ id ใน READY (ชื่อไฟล์ตาม docs/ART_SPEC.md)
const READY = new Set([]);
export function portrait(id, plain) {
  return READY.has(id) ? `<i class="pt" style="background-image:url(assets/art/characters/${id}_portrait_sheet.png)"></i>` : face(id, plain);
}
export { oracleStall as oracleArt } from './scene.js';
export { doll, face, hasDoll, DOLL_IDS } from './dolls.js';
export { visitorDoll, visitorFace, hasVisitorDoll } from './art_m2_visitors.js';
export {
  FURN_FIT_V1,
  FURN_PREVIEW_V1,
  PERSONAL_PROPS_V1,
  LOBBY_ART_V1,
  SEALED_404_SVG,
  EVENT_SCENES_V1,
  EVENT_STAMPS_V1,
  ICONS_V1,
  furnPreview,
  lobbyArt,
  lobbySlotArt,
  sealed404Art,
  eventScene,
  eventStamp,
  icon,
} from './art_v1.js';
