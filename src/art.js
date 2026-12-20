import { face } from './dolls.js';
import { v4CharImg, v4CharUrl, mapV4Mood, resolveV4Id } from './char_v4.js';
// ภาพตัวละคร v4 พื้นใส (38 ตัว) พร้อม fallback กลับไปหุ่น dolls.js กรณีฉุกเฉิน
export function portrait(id, plain, mood = 'main') {
  return v4CharImg(id, 'half', mood) || face(id, plain);
}
export { v4CharImg, v4CharUrl, mapV4Mood, resolveV4Id };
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
  rooftopArt,
  sealed404Art,
  eventScene,
  eventStamp,
  icon,
} from './art_v1.js';
