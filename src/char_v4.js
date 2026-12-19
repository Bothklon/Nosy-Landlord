// à¸•à¸±à¸§à¸Šà¹ˆà¸§à¸¢à¸”à¸¶à¸‡à¹„à¸Ÿà¸¥à¹Œ SVG à¸žà¸·à¹‰à¸™à¹ƒà¸ªà¸ˆà¸²à¸à¸«à¹‰à¸­à¸‡à¹à¸¡à¹ˆà¹à¸šà¸š v4 à¸—à¸±à¹‰à¸‡ 38 à¸•à¸±à¸§ (304 à¹„à¸Ÿà¸¥à¹Œ)
// à¹‚à¸„à¸£à¸‡à¸ªà¸£à¹‰à¸²à¸‡à¹„à¸Ÿà¸¥à¹Œ: src/assets/art/characters/<id>/<id>-{full,half}-{main,happy,angry,dead}-transparent.svg

export const V4_CHAR_IDS = new Set([
  'ja_khem', 'moo', 'jon', 'dj_kong', 'lung_sak', 'beam', 'nuch', 'noo_na',
  'visitor_jae_pook', 'visitor_viral_review', 'visitor_pook_sabotage', 'visitor_veteran_committee', 'aj_kong', 'chang_tum', 'hia_tom', 'boss_k',
  'visitor_lung_chai', 'visitor_coach_ken', 'chef_toon', 'ghost_404',
  'prae', 'nong_cha', 'pang', 'dr_ton', 'pa_somsri', 'visitor_pa_muay',
  'visitor_rider_pub', 'madam_chaba', 'visitor_khun_rin', 'pam', 'oat',
  'oracle', 'noey', 'visitor_phi_jack', 'tim', 'ek', 'pa_toi', 'sia_peng',
  'mind', 'tonkla', 'lung_somchai', 'engineer', 'nong_fah', 'ae_pae', 'pi_ploy', 'kru_pleng', 'je_noi',
]);

const ALIAS = { aj_oracle: 'oracle', visitor_hia_tom: 'hia_tom' };
const MOODS = new Set(['main', 'happy', 'angry', 'dead']);

export function resolveV4Id(id) {
  if (!id) return null;
  const key = ALIAS[id] || id;
  if (V4_CHAR_IDS.has(key)) return key;
  if (V4_CHAR_IDS.has('visitor_' + key)) return 'visitor_' + key;
  return null;
}

export function mapV4Mood(mood) {
  if (typeof mood === 'number' && Number.isFinite(mood)) {
    if (mood <= 15) return 'dead';
    if (mood <= 40) return 'angry';
    if (mood >= 75) return 'happy';
    return 'main';
  }
  const s = String(mood || '').toLowerCase();
  if (MOODS.has(s)) return s;
  if (s === 'good' || s === 'loyal' || s === 'joy') return 'happy';
  if (s === 'mad' || s === 'upset' || s === 'bad') return 'angry';
  if (s === 'exhausted' || s === 'tired' || s === 'sleep' || s === 'broken' || s === 'zzz') return 'dead';
  return 'main';
}

export function v4CharUrl(id, pose = 'full', mood = 'main') {
  const cid = resolveV4Id(id);
  if (!cid) return null;
  const p = pose === 'half' ? 'half' : 'full';
  const m = mapV4Mood(mood);
  return `src/assets/art/characters/${cid}/${cid}-${p}-${m}-transparent.svg`;
}

export function v4CharImg(id, pose = 'full', mood = 'main', cls = '') {
  const url = v4CharUrl(id, pose, mood);
  if (!url) return '';
  const p = pose === 'half' ? 'half' : 'full';
  return `<img class="doll v4-char v4-${p}${cls ? ' ' + cls : ''}" src="${url}" alt="" aria-hidden="true" decoding="async">`;
}
