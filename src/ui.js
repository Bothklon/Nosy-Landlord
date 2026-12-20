import { createEngine } from './engine.js';
import { loadCharacterEnvelopes } from './characters.js';
import { packLocalSave, unpackLocalSave, exportSaveCode, importSaveCode, TAMPER_BADGE, IMPORT_ERROR } from './save.js';
import { syncScene, cycleAudioMode, playSfx, playLifeSfx, playCaseSfx, hasSfx, getState as audioState } from './audio.js';
import { guardYardArt } from './art_v1.js';
import { portrait, oracleArt, furnPreview, lobbyArt, rooftopArt, eventScene, eventStamp, icon, v4CharImg } from './art.js';
import { roomArt, sky, street } from './scene.js';
import { FURN_FIT_V1 } from './art_v1.js';
import { doll, face } from './dolls.js';
import { oraclePO } from './oraclePO.js';
import { reportCard42SVG } from './art_m3_cards.js';
import { visitorDoll, visitorFace } from './art_m2_visitors.js';
const PO_URL = 'https://bothklon.github.io/Paper-Oracle/', AKEY = 'rentrumors.almanac', BUG_URL = 'https://github.com/Bothklon/Nosy-Landlord/issues/new';
const SPOT_KEY = 'rentrumors.spotDay1.v1', TIPS_KEY = 'rentrumors.tips.v1', ZOOM_KEY = 'rentrumors.zoom.v1', XMAS_KEY = 'rentrumors.xmas.v1';
const poLink = `<a class="po" href="${PO_URL}" target="_blank" rel="noopener">แวะไปตำหนักใหญ่</a>`;
const KEY = 'rentrumors.save.v2', $ = q => document.querySelector(q), app = $('#app'), dlg = $('#dlg');
const esc = t => String(t).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const fmt = n => Math.round(n).toLocaleString('th-TH');
// ชื่อเดียวกันตลอดเกม ตั้งแต่มาขอเช่า ย้ายเข้า จนย้ายออก (ความลับยังซ่อนอยู่ที่นิสัยลับ ไม่ใช่ที่ชื่อ)
const known = id => { const p = s?.people?.[id]; return !!(p && (p.joined || p.known)); };
const nm = id => E.T[id].name;
// เหตุที่ห้องว่าง: จดไว้ที่ห้องตอนลูกบ้านออก
const WHY = { sting: 'โดนรวบ', mad: 'อารมณ์หมด', calm: 'หอวุ่นเกิน', zero: 'สงบเหลือ 0', evict: 'ถูกเชิญออก', cohab: 'ย้ายไปอยู่ห้องแฟน' };
const leftTxt = r => r.left && E.T[r.left.id] ? E.T[r.left.id].name + ' ' + (E.LEFT[r.left.why] || 'ย้ายออก') + ' (วันที่ ' + r.left.day + ')' : '';
let E, s = null, placing = null, held = null, chatOpen = true, deskOpen = true, popped = true, tampered = false, pendingImport = null;
// โหมดซูมเป็นค่าของเครื่อง ไม่อยู่ในเซฟ: 'out' = ดูทั้งตึก
const loadZoom = () => { try { return localStorage.getItem(ZOOM_KEY) === 'out'; } catch { return false; } };
const isXmasCalendar = (d = new Date()) => (d.getMonth() === 11 && d.getDate() >= 20) || (d.getMonth() === 0 && d.getDate() <= 5);
const loadXmas = () => { try { const v = localStorage.getItem(XMAS_KEY); return v === '1' ? true : v === '0' ? false : isXmasCalendar(); } catch { return isXmasCalendar(); } };
let zoomOverview = loadZoom(), xmasMode = loadXmas(), shown404Day = -1, lastCaseKey = '', appVersion = '1.0.0', spotSkipOracle = false;
const syncXmas = () => { if (typeof document !== 'undefined') document.body.dataset.xmas = xmasMode ? '1' : '0'; if (s) s.xmasMode = xmasMode; };
const store = { get() { try { return localStorage.getItem(KEY); } catch { return null; } }, set(g = s, t = tampered) { try { localStorage.setItem(KEY, packLocalSave(g, t)); } catch { toast('เครื่องนี้บันทึกเกมไม่ได้'); } } };
function toast(t) { const e = $('#toast'), h = $('header'); e.style.top = (h ? Math.max(12, h.getBoundingClientRect().bottom + 6) : 12) + 'px'; // วางใต้แถบสถานะ ไม่บังหลอด และไม่ลงไปบังปุ่มตัดสินด้านล่าง
  e.replaceChildren(...String(t).split(/ {2,}/).map(p => { if (p.length > 18) return document.createTextNode(p + ' '); const w = document.createElement('span'); w.className = 'w'; w.textContent = p; return w; })); e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2600); }
// จุดเสียบของทีมเสียง: ฟัง event 'rr:sfx' บน window และซิงก์สถานะฉากตรงเข้า audio.js
const sfx = name => dispatchEvent(new CustomEvent('rr:sfx', { detail: name }));
const syncAudio = () => syncScene({ phase: s ? s.phase : 'title', heat: s?.heat || 0, overview: !!s && zoomOverview, day: s?.day || 1, tutorial: !!s?.tutorial });
// เสียงบรรยากาศ/บทสอน: ดังหลังผู้เล่นแตะจอครั้งแรกเท่านั้น (ปิดเสียงแล้ว audio.js ไม่เล่นเอง)
let tapped = false; for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => { tapped = true; }, { once: true, passive: true });
const amb = (name, pan = 0) => { if (tapped) dispatchEvent(new CustomEvent('rr:sfx', { detail: { name, pan } })); };
const LIFE = ['wash', 'noodle', 'swipe', 'tv', 'steps'];
const lifeOf = id => !id ? null : E?.CHAR?.[id]?.audio?.lifeSfx || LIFE[[...String(id)].reduce((a, ch) => a + ch.charCodeAt(0), 0) % LIFE.length];
const panOf = id => Math.max(-1, Math.min(1, (((s ? E.layoutOf(s)[id] : E.layout[id])?.col || 2) - 2) / 2));
let lastLife = '', lastTut = '';
// ห้องหนึ่งห้องมีกิจกรรมดังขึ้นครั้งเดียวต่อช่วง (เช้า/ค่ำ) พักอัตโนมัติในโหมด overview และแพนตามคอลัมน์จริง
function lifeSfx() {
  if (!s || zoomOverview || s.phase === 'over') return;
  const k = s.day + s.phase; if (k === lastLife) return; lastLife = k;
  const lit = s.rooms.filter(r => r.tenantId); if (!lit.length) return;
  const r = lit[Math.floor(Math.random() * lit.length)], tid = r.tenantId; if (!tid) return;
  const col = E.layoutOf(s)[r.id]?.col || 2;
  setTimeout(() => { if (!tapped || zoomOverview || !s || s.phase === 'over') return; const n = lifeOf(tid); if (n) playLifeSfx(n, { col }); }, 900);
}
// ยิงเสียงเคสดราม่า/คอมโบ/แขกหน้าหอ เฉพาะตอนเปิดเคสจริงตอนค่ำ (ห้ามยิงตอนสัมภาษณ์หน้าหอ!)
function caseSfxTrigger() {
  if (!tapped || !s || s.phase !== 'evening' || !chatOpen) return;
  const i = s.incidents.findIndex(x => !x.done), x = s.incidents[i];
  if (x) {
    const k = 'inc:' + s.day + ':' + i + ':' + (x.tpl || x.combo || x.source);
    if (k === lastCaseKey) return; lastCaseKey = k;
    if (x.tpl === 'chat_28_debt_free_party') { sfx('eventScene'); return; }
    if (x.combo) { sfx('combo'); return; }
    const fight = x.kind === 'story' ? E.storyEp(x)?.sfx?.filter(hasSfx) : null;
    if (fight?.length) { const col0 = E.layoutOf(s)[E.roomOf(s, x.source)?.id]?.col || 2; fight.forEach((n, j) => setTimeout(() => { if (s && s.phase === 'evening') playCaseSfx(n, { col: col0, joined: true, known: true }); }, j * 260)); return; }
    const cs = E.CHAR?.[x.source]?.audio?.caseSfx || 'drama';
    const col = E.layoutOf(s)[E.roomOf(s, x.source)?.id]?.col || 2;
    playCaseSfx(cs, { col, joined: true, known: !!E.info(s, x.source)?.known });
    return;
  }
  if (s.visitor) {
    const k = 'vis:' + s.day + ':' + s.visitor;
    if (k === lastCaseKey) return; lastCaseKey = k;
    const v = E.V[s.visitor];
    sfx(v?.audio?.entrySfx || (v?.hasScene ? 'eventScene' : 'drama'));
  }
}
// Just-in-time tips 4 จุด (โผล่ครั้งแรกที่แตะ/ปลดล็อก) และ Spotlight วันแรก 3 ก้าว
const getTips = () => { try { return JSON.parse(localStorage.getItem(TIPS_KEY)) || {}; } catch { return {}; } };
const tipSeen = k => !!getTips()[k];
const markTip = k => { try { const t = getTips(); t[k] = 1; localStorage.setItem(TIPS_KEY, JSON.stringify(t)); } catch {} };
const jitTip = (k, text) => !text || tipSeen(k) ? '' : `<div class="jit-tip" role="note"><span>${esc(text)}</span>${btn('tip:' + k, 'เข้าใจแล้ว', 'mini')}</div>`;
const spotDone = () => { try { return localStorage.getItem(SPOT_KEY) === '1'; } catch { return false; } };
const markSpotDone = () => { try { localStorage.setItem(SPOT_KEY, '1'); } catch {} };
const btn = (act, label, cls = '', dis = false) => `<button type="button" data-act="${act}" class="${cls}" ${dis ? 'disabled' : ''}>${label}</button>`;
// ป้ายหัวเคส: บทเต็มใช้ชื่อเรื่องของบทก่อน ไม่งั้นใช้ป้ายตามช่องที่กระทบกัน
const CH = { noise: 'เสียง', smell: 'กลิ่น', weird: 'แปลก', safety: 'สงบ' };
const CASE = { noise: 'เสียงดังรบกวน', smell: 'กลิ่นรบกวน', weird: 'เรื่องแปลกในหอ', safety: 'ความปลอดภัย' };
const TITLE = {
  chat_01_ceiling_war: 'สงครามเพดาน', chat_02_2am_somtum: 'ส้มตำตีสอง', chat_03_parcel_missing: 'พัสดุหาย', chat_04_ek_calls_191: 'แจ้ง 191',
  chat_05_beam_rage_stream: 'สตรีมเกมเดือด', chat_06_dj_friday_party: 'ปาร์ตี้คืนวันศุกร์', chat_07_pam_ac_broken: 'แอร์เสีย', chat_08_noey_secret_cats: 'แมวลับในห้อง',
  chat_09_plara_cat_heist: 'แมวขโมยปลาร้า', chat_10_boss_k_scam_calls: 'เสียงโทรศัพท์ไม่หยุด', chat_11_sting_operation: 'ล่อซื้อกลางหอ', chat_12_oat_loan_sharks: 'คนมาทวงหนี้',
  chat_13_nuch_chemical_fumes: 'กลิ่นสารเคมี', chat_14_ghost_404_chill: 'ห้อง 404 เย็นเฉียบ', chat_15_ghost_hunt_viral: 'ล่าผีออนไลน์', chat_16_free_ghost_ac: 'แอร์ฟรีจากห้องข้างๆ',
  chat_17_aj_kong_3am_chant: 'สวดตีสาม', chat_18_prae_luxury_complaint: 'คุณหนูแพรไม่พอใจ', chat_19_somchai_peephole: 'ลุงสมชายส่องตาแมว', chat_20_utility_bill_riot: 'ค่าน้ำค่าไฟเดือด',
  chat_21_coin_washer_war: 'ศึกเครื่องซักผ้าหยอดเหรียญ', chat_22_cctv_busted: 'กล้องวงจรปิดจับโป๊ะ', chat_23_burner_account_drama: 'แอคหลุมปั่นกลุ่ม', chat_24_blame_shift_mastery: 'สกิลโยนความผิด',
  chat_25_floor3_grand_opening: 'เปิดชั้น 3 ใหม่เอี่ยม', chat_26_attic_404_unlock: 'ประตูห้อง 404 แง้มเปิด', chat_27_oracle_vs_ajkong_chat: 'ศึกสองตำหนักหน้าหอ', chat_28_debt_free_party: 'ปาร์ตี้รับโฉนดวัน 42',
  chat_29_guard_booth_installed: 'ป้อมยามหน้าหอเปิดใช้งาน', chat_30_guard_blocks_visitor: 'ลุงยามสกัดคนแปลกหน้า', chat_31_room_swap_drama: 'ดราม่าขนของสลับห้อง', chat_32_cat_club: 'สมาคมทาสแมวร้อยล้าน',
  chat_33_live_parcel_chaos: 'พัสดุหายกลางไลฟ์', chat_34_herbal_shrine: 'ตำหนักสมุนไพรใจเย็น', chat_35_tum_ac_fix: 'ช่างตั้มกู้ชีพแอร์มือสอง', chat_36_somsri_meter_alliance: 'สภามิเตอร์หน้าห้อง',
};
const VISITOR_SCENE = {
  jae_pook: ['event_jae_pook', 'flyer'],
  utility_shock: ['event_utility_shock', 'bill'],
  inspector_lobby: ['event_inspector_lobby', 'inspect'],
  ghost_youtuber: ['event_ghost_youtuber', 'ghost'],
  hia_chai_final: ['event_hia_chai_final', 'party'],
  mookata: ['event_mookata', 'party'],
};
const caseTitle = x => TITLE[x.tpl] || (x.combo ? comboName(x.combo) : CASE[x.channel] || 'เรื่องในหอ');
const ACT = { mediate: 'ไกล่เกลี่ย', stir: 'ปั่นต่อ', fine: 'ปรับเงิน', ignore: 'แกล้งตาย' };
// ตอนต่อค้างปรับ: ปุ่มทวง 3 แบบ ไม่บอกเปอร์เซ็นต์ บอกแค่ผลที่แน่นอน
const FUA = { soft: 'ทวงดีๆ', hard: 'ทวงแรง', drop: 'ช่างมัน' }, FUC = { soft: 'mediate', hard: 'fine', drop: 'ignore' };
// ตอนต่อไกล่เกลี่ย/ยุ/เมิน: ผลสุ่มตามนิสัย ไม่บอกเปอร์เซ็นต์ ไม่บอกนิสัย
const SOCA = { mediate: 'ไกล่เกลี่ย', stir: 'ยุ', ignore: 'เมิน' }, SOCH = { mediate: 'คุยให้จบ', stir: 'เสี่ยงโดนจับได้', ignore: 'ปล่อยเงียบ' };
// ขู่เพจแฉ: ปุ่มตัดบทสองทาง บอกผลที่แน่นอน ไม่บอกโอกาสเพจโผล่
const THA = { talk: 'ขอคุยกันก่อน', dare: 'เชิญตามสบาย' }, THC = { talk: 'mediate', dare: 'stir' };
const thHint = (c, x) => { const d = E.threatFx(s, x.source, c); return [c === 'talk' ? 'ยกค่าปรับ' : 'ค้าง ฿' + fmt(x.amount), d.peace && 'สงบ ' + sg(d.peace), d.risk > 0 ? 'เสี่ยงเพจแฉ' : d.risk < 0 && 'เพจเงียบลง'].filter(Boolean).join(' '); };
const SOCT = { bias: 'หาว่าหอลำเอียง', blowup: 'ทะเลาะบานปลาย', worse: 'เรื่องกลับมาหนักกว่าเดิม' };
const fuHint = (c, x) => { const d = E.followFx(c); return [c === 'soft' ? 'ลุ้นได้ ฿' + fmt(x.amount) : c === 'hard' ? 'ได้ ฿' + fmt(x.amount) : '', d.peace && 'สงบ ' + sg(d.peace), d.mood < 0 && 'คนค้างไม่ปลื้ม', d.risk > 0 && 'เสี่ยงเพจแฉ'].filter(Boolean).join(' '); };

// หน้าปก: ภาพหอกระดาษตัดทับหัวแผ่นชื่อ ตราสะสมนับจากทำเนียบลูกบ้านที่มีอยู่ (ไม่เพิ่มเซฟใหม่)
const CV = 'src/assets/cover/', deco = f => `<img src="${CV}${f}.svg" alt="" aria-hidden="true"`;
// วันของเซฟ: ช่วงสอนขึ้น วันสอน N/3 ไม่ให้สับสนกับวันที่ 1 ของเกมจริง
const dayTxt = (g, w) => g.tutorial ? 'วันสอน ' + g.day + '/' + E.TUT_DAYS : w + g.day;
const SAVE_HINT = 'เกมเซฟอัตโนมัติในเบราว์เซอร์นี้ · ย้ายเครื่องให้คัดลอกรหัสหรือบันทึกไฟล์เซฟ';
// ตัวละครจากห้องแม่แบบ (หุ่นเกม + เส้นหมึก v4) ในหน้าต่างตึกและซุ้มหมอดูหน้าปก
const COVER_CAST = [['beam', 'w1'], ['mind', 'w2'], ['dr_ton', 'w3'], ['pam', 'w4']];
const coverCast = () => '<div class="cv-cast" aria-hidden="true">' + COVER_CAST.map(([id, k]) => '<span class="cv-win ' + k + '">' + (v4CharImg(id, 'full', 'main') || face(id)) + '</span>').join('') + '<span class="cv-orc">' + (v4CharImg('oracle', 'full', 'main') || doll('aj_oracle')) + '</span></div>';
function title() {
  const ids = Object.keys(E.arc.almanacEntries), got = seen(), n = ids.filter(i => got.has(i)).length, all = ids.length;
  const fresh = btn('new', 'ลงหลักปักหอ', held ? 'cv-alt' : 'cv-main');
  app.innerHTML = `<section class="title cover"><div class="cv-top">${btn('alm', 'สมุดลูกบ้าน <b class="cv-cnt">' + n + '/' + all + '</b>', 'cv-pap')}${btn('set', uiIco(GEAR_PATH) + 'ตั้งค่า', 'cv-pap')}</div><div class="cv-hero">${deco('cover_hero')} class="hero">${coverCast()}</div>
  <div class="cv-sheet paper"><h1>หอนี้มีเรื่อง</h1><p class="en">Nosy Landlord</p><p class="slogan">ค่าห้องไม่แพง แต่ดราม่าแถมฟรีทุกห้อง</p>
  
  <form id="start"><label for="nm">ตั้งชื่อหอของเรา</label><input id="nm" maxlength="24" value="${esc(held?.dormName || 'หอสุขใจ')}"><label class="tick"><input type="checkbox" id="tut" checked> ให้เฮียชัยเจ้าของเก่าพาทำ 3 วันแรก</label>
  ${held ? btn('cont', 'กลับเข้า' + esc(held.dormName) + ' · ' + dayTxt(held, 'วัน '), 'cv-main') + fresh : fresh}<p class="cv-hint">เซฟอัตโนมัติในเครื่อง · ย้ายเครื่องดูที่ปุ่มตั้งค่า</p></form>
  ${coffeeBtn()}</div></section>`;
  $('#start').onsubmit = e => { e.preventDefault(); $(held ? '[data-act=cont]' : '[data-act=new]').click(); };
  inAppGuide();
  syncAudio();
}
// กิจกรรมเล็กๆ ในห้อง: โน้ตเพลง หลับ แฟลชกล้อง (ภาพตัดกระดาษ ไม่ใช้อีโมจิ)
const ACTV = { dj_kong: 'notes', beam: 'notes', dr_ton: 'zzz', ek: 'zzz', ghost_404: 'zzz', pam: 'flash', prae: 'flash', oat: 'flash', noo_na: 'flash', nong_cha: 'flash', madam_chaba: 'flash', pa_somsri: 'notes', chang_tum: 'notes' };
const actArt = k => k === 'notes' ? '<svg viewBox="0 0 40 40"><path d="M10 30V10l16-4v20" fill="none" stroke="#3d2818" stroke-width="3"/><circle cx="7" cy="30" r="4" fill="#3d2818"/><circle cx="23" cy="26" r="4" fill="#3d2818"/></svg>'
  : k === 'zzz' ? '<svg viewBox="0 0 40 40"><path d="M6 10h10L6 22h10M22 4h12L22 18h12" fill="none" stroke="#f4ecd8" stroke-width="3" paint-order="stroke"/><path d="M6 10h10L6 22h10M22 4h12L22 18h12" fill="none" stroke="#3d2818" stroke-width="2"/></svg>'
  : '<svg viewBox="0 0 40 40"><path d="M20 2l4 13 14 5-14 5-4 13-4-13-14-5 14-5z" fill="#f2cf6b" stroke="#3d2818" stroke-width="1.5"/></svg>';
const visibleRooms = () => s.rooms.filter(r => E.isOpen(s, r.id) || (r.id === '404' && E.has(s, 'floor_4')));
function roomHtml(r) {
  const lay = E.layoutOf(s), L = lay[r.id], vis = visibleRooms(), top = Math.max(...vis.map(x => lay[x.id].floor));
  const sealed404 = r.id === '404' && !E.isOpen(s, '404');
  const t = sealed404 ? null : E.T[r.tenantId], t2 = sealed404 ? null : E.T[r.partnerId], p = t && E.info(s, t.id), w = sealed404 ? [] : E.waves(s).filter(x => x.from === r.id);
  const got = t ? E.received(s, r.id) : {}, can = !sealed404 && placing && !t && !r.broken && (placing === 'ghost_404') === (r.id === '404');
  const gr = sealed404 ? 0 : E.roomGrade(r);
  const tagIco = k => k === 'safety' ? icon('peace', 13) : icon(k, 13);
  const bang = s.phase === 'evening' && s.incidents.some(x => !x.done && E.roomOf(s, x.source)?.id === r.id);
  return `<button class="room ${sealed404 ? 'sealed' : ''} ${t2 ? 'duo' : ''} ${t ? 'lit g' + t.group : ''} ${can ? 'can' : ''}" style="grid-area:${top - L.floor + 1}/${L.col}${r.big ? '/auto/span 2' : ''}" data-act="room:${r.id}" aria-label="ห้อง ${r.id}${r.big ? ' ห้องใหญ่รวมกับ ' + r.big : ''} ${sealed404 ? 'ปิดตาย ยังไม่ปลด' : t ? t.name + (t2 ? ' กับ ' + t2.name + ' อยู่ด้วยกัน' : '') : r.broken ? 'ซ่อมอยู่' : 'ว่าง' + (r.left ? ' ' + leftTxt(r) : '')}">${t && ACTV[t.id] ? `<i class="actv ${ACTV[t.id]}" aria-hidden="true">${actArt(ACTV[t.id])}</i>` : ''}${roomArt(t ? t.id : '', E.has(s, 'cctv_hallway') ? [...r.upgrades, 'cctv_hallway'] : r.upgrades, r.broken, { furn: r.furn, roomId: r.id, sealed404, partner: t2 ? t2.id : null, mood: p?.mood, partnerMood: t2 ? E.info(s, t2.id).mood : undefined })}${r.big && (r.furn?.sofa || r.furn?.kitchen) ? `<svg class="ly ext" viewBox="0 0 400 200" aria-hidden="true">${FURN_FIT_V1[r.furn.sofa] || ''}${FURN_FIT_V1[r.furn.kitchen] || ''}</svg>` : ''}<b class="no">${r.id}${sealed404 ? icon('locked_404', 13) : icon('grade_' + gr, 13)}</b>
  ${sealed404 ? '<span class="empty">ปิดตาย · รอคืนอาถรรพ์</span>' : t ? `<span class="nm">${t.name}${t2 ? ' + ' + t2.name : ''}</span><i class="mood"><u style="width:${t2 ? Math.min(p.mood, E.info(s, t2.id).mood) : p.mood}%"></u></i>` : `<span class="empty">${r.broken ? 'ซ่อม ' + r.broken + ' วัน' : can ? 'แตะจัดลง' : r.left && E.T[r.left.id] ? 'ว่าง: ' + E.T[r.left.id].name + ' ' + (WHY[r.left.why] || 'ย้ายออก') : 'ห้องว่าง'}</span>`}
  <span class="tags">${Object.keys(CH).filter(k => got[k] > 0).map(k => `<em class="${k}" title="${CH[k]} ${+got[k].toFixed(1)}">${tagIco(k)}<span>${+got[k].toFixed(1)}</span></em>`).join('')}</span>
  ${w.map(x => `<i class="wave ${x.type} ${x.dir}"></i>`).join('')}${bang ? '<i class="bang" aria-label="มีเรื่อง">!</i>' : ''}</button>`;
}
// ปุ่มต่อเติมหลัก: ค้อนกับบ้านตัดกระดาษ มีตราจุดเมื่อมีของที่ซื้อได้ตอนนี้
const canBuy = () => s.phase !== 'over' && Object.values(E.U).some(u => !u.legacy && (u.cat === 'building' || u.cat === 'perk') && !E.has(s, u.id) && !(u.requires && !E.has(s, u.requires)) && s.cash >= E.buildCost(s, u.id));
const HAMMER = '<svg viewBox="0 0 32 32" width="19" height="19" aria-hidden="true"><path d="M3 16L16 5l13 11v12H3z" fill="#f4ecd8" stroke="#3a1f10" stroke-width="2"/><path d="M12 13l7-4 3 4-7 4z" fill="#c99a3b" stroke="#3a1f10" stroke-width="1.6"/><path d="M15 15l4 11" stroke="#3a1f10" stroke-width="3"/></svg>';
const GEAR = '<button type="button" data-act="set" class="gear" aria-label="ตั้งค่า เสียง และวิธีเล่น"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 2l2 3 3.5-1 .5 3.5 3.5.5-1 3.5 3 2-3 2 1 3.5-3.5.5-.5 3.5-3.5-1-2 3-2-3-3.5 1-.5-3.5L2.5 17.5l1-3.5-3-2 3-2-1-3.5L6 6l.5-3.5L10 4z" fill="#e6dcbc" stroke="#231a14" stroke-width="1.6" stroke-linejoin="round"/><circle cx="12" cy="12" r="3.6" fill="#8b2626" stroke="#231a14" stroke-width="1.4"/></svg></button>';
// ไอคอนปุ่มแถบล่าง (ชุดเดียวกันทุกปุ่ม)
const DI = { desk: 'M12 11a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6', alm: 'M5 4h13v16H5zM9 4v16M12 9h3', eve: 'M20 14A8 8 0 1110 4a7 7 0 0010 10z', chat: 'M4 5h16v11H10l-5 4v-4H4z', end: 'M3 18v-8M3 14h18v4M7 14v-3h9a5 5 0 015 3', blame: 'M4 12h14M13 6l6 6-6 6' };
const di = k => `<svg class="di" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${DI[k]}"/></svg>`;
const shopLocked = () => !!s.tutorial && !(s.day === E.TUT_DAYS && s.phase === 'morning');
const shopBtn = () => { const dot = !shopLocked() && canBuy(); return `<button type="button" data-act="shop" class="shop-main" aria-label="ต่อเติม${dot ? ' มีของที่ซื้อได้' : ''}">${HAMMER}<span>ต่อเติม</span>${dot ? '<i class="dot" aria-hidden="true"></i>' : ''}</button>`; };
// ใต้ยอดเงิน: ค่าเช่าที่จะเข้าคืนนี้ กับค่าน้ำค่าไฟรอบถัดไป (หรือยอดค้างถ้าโดนตัดอยู่)
const CUTN = { power: 'โดนตัดไฟ', water: 'โดนตัดน้ำ' };
const dueTxt = () => { const d = 6 - (s.day - 1) % 7; return d === 0 ? 'คืนนี้' : d === 1 ? 'พรุ่งนี้' : 'อีก ' + d + ' วัน'; };
const moneyNote = () => s.tutorial ? 'ช่วงสอน ไม่มีแพ้' : s.cut ? `${CUTN[s.cut.kind]} ค้าง ฿${fmt(s.cut.owed)}` : `<span class="mn-in">ค่าเช่าคืนนี้ +฿${fmt(E.rentToday(s))}</span><span class="mn-out">น้ำไฟ${dueTxt()} ฿${fmt(E.utilDue(s))}${E.utilCut(s) ? ` <i class="nw">(ลด ฿${fmt(E.utilCut(s))})</i>` : ''}</span>`;
// V1.3 ไอคอนฤดู/ของพัง (SVG เส้นล้วน ไม่ใช้อีโมจิ)
const SZ_ICO = { heatwave: '<circle cx="10" cy="10" r="4"/><path d="M10 1v3M10 16v3M1 10h3M16 10h3M3.6 3.6l2 2M14.4 14.4l2 2M3.6 16.4l2-2M14.4 5.6l2-2"/>', monsoon: '<path d="M5 11a4 4 0 0 1 1-8 5 5 0 0 1 9 2 3 3 0 0 1 0 6z"/><path d="M6 14l-1 3M10 14l-1 3M14 14l-1 3"/>', crackdown: '<path d="M10 2l7 3v5c0 4-3 7-7 8-4-1-7-4-7-8V5z"/><path d="M7 10l2 2 4-4"/>', festival: '<path d="M10 2l2.4 5 5.4.6-4 3.7 1.1 5.4L10 14l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6z"/>' };
const svgI = (p, n = 16) => `<svg viewBox="0 0 20 20" width="${n}" height="${n}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${p}</svg>`;
const WARN_ICO = '<path d="M10 2l9 16H1z"/><path d="M10 8v4M10 15v.5"/>';
const seasonBadge = () => s.season && E.SEASONS[s.season.id] ? `<button type="button" class="season-b" data-act="season" aria-label="ฤดู ${E.SEASONS[s.season.id].name} เหลือ ${s.season.daysLeft} วัน">${svgI(SZ_ICO[s.season.id] || '')}${E.SEASONS[s.season.id].short}</button>` : '';
const outageBar = () => { const o = s.outage; if (!o) return ''; const d = E.OUTAGES[o.id]; return `<div class="outage-bar" role="status">${svgI(WARN_ICO, 18)}<span><b>${esc(E.outageName(s))}</b> (${d.fx}) เหลือ ${o.daysLeft} วัน</span>${btn('repair', 'ซ่อมด่วน ฿' + fmt(o.cost), 'q', s.cash < o.cost)}</div>`; };
const gradCard = () => { const g = s.graduation; if (!g || s.tutorial || !E.roomOf(s, g.id)) return ''; const n = esc(E.T[g.id].name); return `<article class="cohab grad paper"><h3>${n} (ห้อง ${g.room}) มาบอกลา</h3><small>อยู่หอนี้มานานจนชีวิตลงตัวแล้ว ${n} แวะมาขอบคุณและแจ้งว่าจะขอย้ายออกไปเริ่มต้นก้าวใหม่</small>${E.gradLine(s) ? `<p class="say">“${esc(E.gradLine(s))}”</p>` : ''}<div class="row">${btn('grad:1', 'อวยพรให้ไปได้ดี (ปล่อยย้ายออก)', 'go')}${btn('grad:0', 'ต่อรองลดค่าเช่าพิเศษให้อยู่ต่อ (-฿500)', 'q', s.cash < 500)}</div></article>`; };
function hud() {
  const g = (n, v, c, ic) => `<div class="g"><span class="hud-ico">${icon(ic, 13)}${n} <b>${v}</b></span><i><u class="${c}" style="width:${v}%"></u></i></div>`;
  const day = `${s.tutorial ? 'วันสอน ' + s.day + '/' + E.TUT_DAYS : 'วันที่ ' + s.day + (s.endless ? '' : '/' + E.B.days)} ${s.phase === 'morning' ? 'เช้า' : s.phase === 'tutdone' ? '' : 'ค่ำ'}`.trim();
  return `<header class="paper"><div class="top"><div class="hud-id"><b>${esc(s.dormName)}</b><span>${day}</span></div>${seasonBadge()}${GEAR}</div><div class="gs"><button type="button" data-act="money" class="g money" aria-label="ดูค่าเช่าและน้ำไฟ"><b class="hud-ico">${icon('cash', 15)}฿${fmt(s.cash)}</b></button>${g('สงบ', s.peace, 'pe', 'peace')}${g('เพ่งเล็ง', s.heat, 'he', 'heat')}</div>${outageBar()}${s.cut ? `<div class="hud-sub warn">${moneyNote()}</div>` : ''}</header>`;
}
// แถบโควตาถาม: บอกกติกาตั้งแต่ก่อนถาม เหลือ 1 เตือน ครบแล้วบอกว่าทำอะไรต่อได้
function askBar() {
  const n = E.asksFor(s), all = s.asksLeft;
  const msg = !n ? `<b>วันนี้ถามครบ ${all} ข้อแล้ว</b> พรุ่งนี้ถามใหม่ได้ ยังกด "ให้เช่า" หรือส่องหมอดูได้ตามปกติ`
    : n === 1 && all > 1 ? '<b>เหลืออีก 1 ข้อ</b> เลือกคนที่สงสัยที่สุด'
    : `<b>ถามได้วันละ ${all} ข้อ ใช้ร่วมกันทุกคน เหลือ ${n} ข้อ</b> แตะคำถาม 1 ครั้ง = ใช้ 1 ข้อ`;
  return `<p class="news askout" role="status">${msg}</p>`;
}
// V.1.1 แฟนกันย้ายมาอยู่ห้องเดียวกัน: การ์ดข้อเสนอตอนเช้า (ต้องกดดูผลเงินก่อนยืนยัน ไม่กดก็เล่นต่อได้)
const cohabCards = () => s.tutorial ? '' : E.cohabOffers(s).map(o => `<article class="cohab paper"><h3>${esc(E.T[o.host].name)} กับ ${esc(E.T[o.mover].name)} ขอย้ายมาอยู่ด้วยกัน</h3><small>ห้อง ${o.moverRoom} จะว่าง 1 ห้อง · ค่าเช่าหาย ฿${fmt(o.moverRent)}/วัน จนกว่าจะมีคนใหม่</small>${btn('cohab:' + o.rid, 'ดูผลก่อนให้แฟนย้ายมาอยู่ด้วยกัน', 'go')}</article>`).join('');
function morning() {
  const zHint = !s.tutorial ? jitTip('zoom5Floors', E.TL?.systemHints?.zoom5Floors?.hint || 'กดปุ่มมุมขวาบนสลับดูทั้งตึกในทีเดียว') : '';
  return `<h2>คนมาขอเช่า</h2>${zHint}${s.applicants.length ? askBar() : ''}${s.news.map(n => n.startsWith('ประกาศหอ: ') ? `<p class="news board"><b>ประกาศหอ</b>${esc(n.slice(10))}</p>` : n.startsWith('สรุปเมื่อวาน: ') ? `<p class="news board"><b>สรุปเมื่อวาน</b>${esc(n.slice(14))}</p>` : `<p class="news">${esc(n)}</p>`).join('')}
  ${utilNote()}${cutCard()}${gradCard()}${cohabCards()}
  ${s.applicants.map(id => { const t = E.T[id], p = E.info(s, id), cross = t.origin === 'cross_paper_oracle', needG = t.roomPrefs?.minRoomGrade || 0; return `<article class="card paper ${placing === id ? 'sel' : ''}"><div class="face">${portrait(id, !known(id))}</div><div class="cb"><h3>${nm(id)}${cross ? `<span class="cross-tag" title="แขกจากตำหนักใหญ่">${icon('cross_badge', 14)}ตำหนักใหญ่</span>` : ''} <small>฿${fmt(E.dayRent(id))}/วัน</small></h3><p>${t.traits.join(', ')}${needG >= 2 ? ` · <span class="grade-pill g2">${icon('grade_2', 13)}สายหรู</span>` : ''}</p>
   ${p.asked.map(q => `<p class="say">“${t.qa[q][1]}”</p>`).join('')}${p.reading ? `<p class="say">หมอดูว่า: ${p.reading}</p>` : ''}
   <div class="row">${E.asksFor(s, id) ? t.qa.map((q, i) => p.asked.includes(i) ? '' : btn(`ask:${id}:${i}`, q[0], 'q')).join('') : '<small class="done">วันนี้ถามครบแล้ว</small>'}</div>${btn('place:' + id, placing === id ? 'ยกเลิก' : 'ให้เช่า', 'go')}</div></article>`; }).join('') || '<p class="news">วันนี้ไม่มีคนมาขอเช่า</p>'}
`;
}
// ตอนเช้า: ตึกเต็มจอ 3 ปุ่มล่าง คนขอเช่าเป็นลิ้นชักจากด้านล่าง กดให้เช่าแล้วลิ้นชักยุบให้แตะห้องบนตึก
// บทสอน: ลิ้นชักกางเฉพาะขั้นที่ต้องกดของในลิ้นชัก ขั้นที่ชี้ซุ้มหมอดูหรือปุ่มแถบล่างพับให้เอง ขั้นอิสระวันสุดท้ายผู้เล่นเปิดปิดเอง
const tutFree = sel => !!sel?.includes('[data-act=desk]');
function day() {
  const n = s.applicants.length, sel = tutStep()?.[1], open = !placing && (sel && !tutFree(sel) ? /place:|\.card/.test(sel) : deskOpen);
  const strip = placing ? `<div class="place-strip" role="status"><span>แตะห้องว่างให้ <b>${nm(placing)}</b></span>${btn('place:' + placing, 'ยกเลิก', 'q')}</div>` : '';
  return `${strip}<div class="dock day-dock" ${open ? 'inert' : ''}>${btn('desk', `${di('desk')}คนขอเช่า${n ? `<em class="badge">${n}</em>` : ''}`)}${shopBtn()}${btn('alm', `${di('alm')}สมุดลูกบ้าน`)}${btn('eve', `${di('eve')}เข้าสู่ตอนค่ำ`, 'next')}</div>${open ? `<div class="scrim" data-act="deskhide"></div><section class="sheet paper desk" role="dialog" aria-label="คนมาขอเช่า"><button type="button" class="grab" data-act="deskhide" aria-label="ปิดลิ้นชัก"><i></i></button>${morning()}</section>` : ''}`;
}
const comboName = id => E.combos.find(c => c.id === id)?.name || 'มีเรื่อง';
const who = id => id === 'me' ? 'เจ้าของหอ' : id === 'oracle' ? 'อาจารย์หมอดู' : E.T[id].name;
const av = id => id === 'oracle' ? portrait('oracle') : portrait(id, false, s?.people?.[id]?.mood);
const sg = n => (n > 0 ? '+' : '') + fmt(n);
const hint = (a, x) => { if (a === 'fine' && !E.canFine(x)) return 'ไม่มีเงินให้ปรับ'; const d = E.effects(s, x, a); return (a === 'stir' ? 'รู้นิสัยลับ ' : a === 'ignore' && s.freeIgnore ? 'ฟรีวันละครั้ง' : '') + [d.cash && '฿' + sg(d.cash), d.peace && 'สงบ ' + sg(d.peace), d.heat && 'เพ่งเล็ง ' + sg(d.heat)].filter(Boolean).join(' '); };
const endLabel = () => s.day % 7 === 0 && !s.tutorial && !s.cut ? 'นอน จ่ายค่าน้ำไฟ' : 'นอน จบวัน';
// ทาสีเลขได้/เสียในปุ่มตัวเลือก: เขียวหม่น = ดี แดงหม่น = เสีย (เพ่งเล็งบวก = เสีย)
function tintFx(root) {
  root.querySelectorAll(".case .acts small, .dl .acts small").forEach(el => {
    if (el.dataset.tint) return; el.dataset.tint = 1;
    el.innerHTML = el.innerHTML.replace(/(เพ่งเล็ง\s*)?(฿\s*)?([+-])(฿)?([\d,]+)/g, (m, heat, b1, sign, b2, num) => {
      const good = heat ? sign === "-" : sign === "+";
      return `<span class="fx-${good ? "up" : "dn"}">${m}</span>`;
    });
  });
}
const fxTxt = d => [d.cash && '฿' + sg(d.cash), d.peace && 'สงบ ' + sg(d.peace), d.heat && 'เพ่งเล็ง ' + sg(d.heat), d.mood && 'อารมณ์ลูกบ้าน ' + sg(d.mood)].filter(Boolean).join(' ');
// บิลสุ่ม (ท่อแตก ปลวก ภาษีป้าย): จ่ายหรือผัด ไม่ตอบแล้วนอน = ผัด
function billCard() {
  const b = E.billOf(s.bill.id);
  return `<article class="case paper bill"><h3>${esc(b.name)} ฿${fmt(s.bill.cost)}</h3><p class="say">${esc(b.desc)}</p><div class="acts">${btn('bill:1', `${esc(b.pay || 'จ่าย')}<small>฿-${fmt(s.bill.cost)}</small>`, 'mediate', s.cash < s.bill.cost)}${btn('bill:0', `${esc(b.skip || 'ผัดไว้ก่อน')}<small>${fxTxt(E.billFx(s))}</small>`, 'stir')}</div></article>`;
}
// ค่าน้ำค่าไฟรายสัปดาห์: วันครบกำหนดขึ้นใบแจ้ง (หักเองตอนนอน) โดนตัดอยู่ขึ้นการ์ดจ่ายต่อกลับ
const uf = (t, v) => Object.entries(v).reduce((a, [k, x]) => a.replaceAll('{' + k + '}', typeof x === 'number' ? fmt(x) : x), String(t));
function utilNote() {
  if (s.tutorial || s.day % 7 || s.cut || s.phase === 'over') return '';
  const W = E.UL?.weekly, wk = s.day / 7, n = (!s.endless && W?.notice?.[wk]) || W?.notice?.endless || {}, v = { cost: E.utilDue(s), week: String(wk) }, cut = E.utilCut(s);
  return `<p class="news board"><b>${esc(uf(n.name || 'ใบแจ้งค่าน้ำค่าไฟ', v))}</b>${esc(uf(n.desc || 'ยอดรวม ฿{cost}', v))}${cut ? `<br>หักส่วนลดเฮียชัยแล้ว ฿${fmt(cut)} (เต็ม ฿${fmt(E.utilCost(s))})` : ''}<br>หักเองตอนนอน หลังเก็บค่าเช่าคืนนี้ เงินไม่พอจะโดนตัด</p>`;
}
function cutCard() {
  if (!s.cut || s.phase === 'over') return '';
  const C = E.UL?.cut?.[s.cut.kind] || {}, cost = E.restoreCost(s);
  return `<article class="case paper bill"><h3>${esc(C.name || CUTN[s.cut.kind])} ค้าง ฿${fmt(s.cut.owed)}</h3><p class="hint">ยังไม่ต่อ ทุกคืนสงบ ${E.UT.cutPeace} อารมณ์ลูกบ้าน ${E.UT.cutMood} · ค่าต่อ ฿${fmt(E.UT.fee)}</p><div class="acts one">${btn('restore', esc(uf(C.restoreLabel || 'จ่ายค้าง + ค่าต่อ ฿{cost}', { cost })) + (s.cash < cost ? `<small>ขาดอีก ฿${fmt(cost - s.cash)}</small>` : ''), 'mediate', s.cash < cost)}</div></article>`;
}
function visitorCard() {
  const v = E.V[s.visitor], sc = VISITOR_SCENE[s.visitor], cross = v?.origin === 'cross_paper_oracle';
  const sceneHtml = sc ? `<div class="ev-scene-wrap">${eventScene(sc[0])}${eventStamp(sc[1])}</div>` : '';
  return `<article class="case paper visit${sc ? ' has-scene' : ''}">${sceneHtml}<span class="vf">${v4CharImg('visitor_' + s.visitor, 'half', 'main') || visitorFace('visitor_' + s.visitor)}</span><h3>แขกไม่ได้รับเชิญ: <span class="nw">${esc(v.name.th)}</span>${cross ? `<span class="cross-tag">${icon('cross_badge', 14)}ตำหนักใหญ่</span>` : ''}</h3>${s.visitorNote ? `<p class="news">${esc(s.visitorNote)}</p>` : ''}<p class="say">“${esc(E.visitorLine(s))}”</p><div class="acts">${v.choices.map((c, i) => { const d = E.visitorEffects(s, i), mood = [d.moodAll && `อารมณ์ทุกคน ${sg(d.moodAll)}`, ...Object.entries(d.moodTargets || {}).map(([id, n]) => `${E.T[id]?.name || id} ${sg(n)}`)].filter(Boolean); return btn('visit:' + i, `${esc(c.label.th)}<small>${[d.cash && '฿' + sg(d.cash), d.peace && 'สงบ ' + sg(d.peace), d.heat && 'เพ่งเล็ง ' + sg(d.heat), ...mood, d.billCut && 'ค่าน้ำค่าไฟรอบหน้า -฿' + d.billCut.toLocaleString()].filter(Boolean).join(' · ')}</small>`, i ? 'stir' : 'mediate', !E.visitorAvailable(s, i)); }).join('')}</div></article>`;
}
// เรื่องต่อเนื่อง: เรื่องส่วนตัวของลูกบ้าน หรือเรื่องของคู่ (เพื่อน คู่กัด แอบชอบ แฟน) ปุ่มบอกผลแน่นอนทุกตัว
const taleOf = x => { const [k, id] = [x.sid.slice(0, 3), x.sid.slice(4)], R = k === 'rel' ? E.relOf(s, id) : null; return { k, id, R, tot: R ? R.eps.length : E.ARC[id]?.length || 0 }; };
const taleHint = (d, x, R) => [d.cash && '฿' + sg(d.cash), d.peace && 'สงบ ' + sg(d.peace), d.heat && 'เพ่งเล็ง ' + sg(d.heat), d.mood + d.moodA && 'อารมณ์' + nm(x.source) + ' ' + sg(d.mood + d.moodA), R && d.mood + d.moodB && 'อารมณ์' + nm(x.victim) + ' ' + sg(d.mood + d.moodB), d.reveal && 'ได้ฟังความลับ 1 คน', d.wall && 'ห้องข้างกันเสียง 50% ถาวร'].filter(Boolean).join(' · ');
function storyCard(i, x) {
  const ep = E.storyEp(x), { R, tot } = taleOf(x), head = R ? (E.RT[R.type]?.name || 'ความสัมพันธ์') + ': ' + nm(R.a) + ' กับ ' + nm(R.b) : 'เรื่องของ' + nm(x.source);
  return `<article class="case paper tale"><h3>${esc(head)} <small class="casen">ตอน ${x.ep + 1}/${tot}</small></h3><p class="hint">${esc(ep.title)}</p>${x.hear && !x.done ? `<p class="news">ห้อง ${esc(E.roomOf(s, x.hear)?.id || '')} (${esc(nm(x.hear))}) ได้ยินเสียงด้วย</p>` : ''}<div class="acts">${ep.choices.map((c, j) => { if (!E.storyAvail(s, x, j)) return ''; const d = E.storyFx(s, x, j); return btn(`story:${i}:${j}`, `${esc(c.label)}<small>${taleHint(d, x, R) || 'ฟังเฉยๆ'}</small>`, j ? 'ignore' : 'mediate', s.cash + d.cash < 0); }).join('')}</div></article>`;
}
// ในหน้าห้อง: เรื่องส่วนตัวถึงตอนไหน และความสัมพันธ์ที่เริ่มแล้ว
function taleInfo(id) {
  if (!E.ST) return '';
  const eps = E.ARC[id], ep = s.arcs?.[id]?.ep || 0, rs = E.relsOf(s, id);
  const a = eps ? (E.info(s, id).loyal ? 'ลูกบ้านขาประจำ (จบเรื่องแล้ว อารมณ์ +' + E.TR.loyalMood + ' ทุกคืน ไม่ย้ายออกเพราะหอวุ่น)' : 'เรื่องส่วนตัว ตอน ' + ep + '/' + eps.length) : '';
  const r = rs.map(R => (E.RT[R.type]?.name || '') + ' ' + nm(R.a === id ? R.b : R.a)).join(', ');
  return a || r ? `<p class="hint">${esc(a)}${a && r ? '<br>' : ''}${r ? 'ความสัมพันธ์: ' + esc(r) : ''}</p>` : '';
}
// แชตคืนนี้ปล่อยทีละเคส เรียงตามเคส คำตอบเจ้าของหอของเคสก่อนจึงอยู่ก่อนแชตเคสถัดไป
const caseKey = c => c.day === s.day && c.k != null ? c.k : -1;
const caseChat = cur => s.chat.filter(c => c.day >= s.day - 1 && !(caseKey(c) > cur)).map((c, n) => [c, n]).sort((a, b) => caseKey(a[0]) - caseKey(b[0]) || a[1] - b[1]).map(x => x[0]);
function evening() {
  const i = s.incidents.findIndex(x => !x.done), x = s.incidents[i], n = s.incidents.length, cur = i < 0 ? Infinity : i;
  return `<div class="sh"><h2>กลุ่มลูกบ้าน ${esc(s.dormName)}${x && n > 1 ? ` <small class="casen">เคส ${i + 1}/${n}</small>` : ''}</h2>${btn('hide', 'ดูตึก', 'mini')}</div><div class="chat" id="chat">${caseChat(cur).map(c => `<div class="m ${c.from === 'me' ? 'me' : ''}">${c.from === 'me' ? '' : `<span class="av">${av(c.from)}</span>`}<div><small>${who(c.from)}</small><p>${esc(c.text)}</p></div></div>`).join('')}</div>
  ${x && x.sub === 'social' ? `<article class="case paper"><h3>${SOCT[x.out] || 'ตอนต่อ'}: ${E.T[x.source].name} กับ ${E.T[x.victim].name}</h3><div class="acts">${E.SOC.map(c => btn(`fu:${i}:${c}`, `${SOCA[c]}<small>${SOCH[c]}</small>`, c)).join('')}</div></article>`
  : x && x.sub === 'threat' ? `<article class="case paper"><h3>ขู่แจ้งเพจแฉ: ${E.T[x.source].name} ฿${fmt(x.amount)}</h3><div class="acts">${E.THREAT.map(c => btn(`fu:${i}:${c}`, `${THA[c]}<small>${thHint(c, x)}</small>`, THC[c])).join('')}</div></article>`
  : x && x.kind === 'fu' ? `<article class="case paper"><h3>ค้างปรับ: ${E.T[x.source].name} ฿${fmt(x.amount)}</h3><div class="acts">${E.FU_ACTS.map(c => btn(`fu:${i}:${c}`, `${FUA[c]}<small>${fuHint(c, x)}</small>`, FUC[c])).join('')}</div></article>`
  : x && x.kind === 'story' ? storyCard(i, x)
  : x ? `<article class="case paper"><h3>${caseTitle(x)}: ${E.T[x.source].name}${x.victim === x.source ? '' : ' กับ ' + E.T[x.victim].name}</h3>${x.tpl === 'chat_28_debt_free_party' ? `<div class="ev-scene-wrap">${eventScene('event_day42_party')}${eventStamp('party')}</div>` : x.tpl === 'chat_26_attic_404_unlock' ? `<div class="ev-scene-wrap">${eventScene('event_unlock_404')}${eventStamp('ghost')}</div>` : ''}<div class="acts">${Object.keys(ACT).map(a => btn(`act:${i}:${a}`, `${ACT[a]}<small>${hint(a, x)}</small>`, a, s.cash + E.effects(s, x, a).cash < 0 || a === 'fine' && !E.canFine(x))).join('')}</div></article>` : s.visitor ? visitorCard() : s.bill ? billCard() : utilNote() + cutCard() + btn('end', endLabel(), 'next')}`;
}
// ของฝาก: โปสการ์ดจากเฮียชัยตามฉายา เก็บสะสมข้ามรอบ
const PKEY = 'rentrumors.postcards', CARDS = { title_survivor: 'ยังไม่ล้มละลายก็เก่งแล้ว เฮียนั่งกินส้มตำอยู่ทะเล ส่งกำลังใจมาให้', title_shady_kingpin: 'ได้ข่าวว่าหอเต็มไปด้วยคนแปลกๆ เฮียไม่ถามดีกว่า แต่ล็อกประตูดีๆ นะ', title_saint_landlord: 'ลูกบ้านโทรมาชมจนเฮียอาย หอสงบกว่าตอนเฮียดูแลอีก', title_gossip_mogul: 'ค่าปรับเยอะจนเฮียตกใจ อย่าลืมแบ่งค่าน้ำมันให้เฮียบ้าง', title_ghost_whisperer: 'ห้อง 404 ที่เฮียไม่กล้าเปิด เธอเปิดแล้วอยู่รอด ฝากสวัสดีน้องลดาด้วย', title_five_star_dorm: 'หอสวยอย่างกับโรงแรมห้าดาว คุณหนูกับมาดามชมไม่ขาดปาก เฮียภูมิใจแทนเลย!', title_room_shuffler: 'ย้ายห้องลูกบ้านเก่งจนเฮียยังจำเลขห้องไม่ทัน แต่จัดผังได้คมมาก!' };
const cards = () => { try { return JSON.parse(localStorage.getItem(PKEY)) || []; } catch { return []; } };
function postcard() {
  const t = E.reportTitle(s), id = t && CARDS[t.id] ? t.id : 'title_survivor', got = cards();
  if (!got.includes(id)) try { localStorage.setItem(PKEY, JSON.stringify([...got, id])); } catch {}
  return `<div class="pcard"><i class="stamp"></i><small>โปสการ์ดจากเฮียชัย · ${esc(t?.title.th || '')}</small><p>“${CARDS[id]}”</p><small>สะสมแล้ว ${new Set([...got, id]).size}/${Object.keys(CARDS).length} ใบ</small></div>`;
}
// ห้องที่ว่างตอนจบเกม พร้อมเหตุที่ลูกบ้านออก
const gone = () => { const g = s.rooms.filter(r => !r.tenantId && r.left && E.T[r.left.id]); return g.length ? '<p class="news">ห้องว่างตอนจบ:<br>' + g.map(r => 'ห้อง ' + r.id + ': ' + esc(leftTxt(r))).join('<br>') + '</p>' : ''; };
function over() {
  const en = E.arc.endings, k = { win: 'victory_28', debt: 'gameover_bank', police: 'gameover_police', bankrupt: 'gameover_bankrupt' }[s.result] || 'gameover_bank';
  const h = en[k].title.th, p = en[k].subtitle.th;
  return `<div class="end paper"><h2>${h}</h2><p>${p}</p>${tampered ? `<p class="tamper-tag" role="note">${TAMPER_BADGE}</p>` : ''}<p>อยู่รอด ${Math.min(s.day, s.endless ? s.day : E.B.days)} วัน<br>จ่ายค่าน้ำค่าไฟ ฿${fmt(s.stats.util || 0)}${s.stats.cuts ? ` (โดนตัด ${s.stats.cuts} ครั้ง)` : ''} · บิลซ่อม ฿${fmt(s.stats.bills || 0)}<br>เงินเหลือ <b>฿${fmt(s.cash)}</b><br>เก็บค่าเช่าได้ ฿${fmt(s.stats.rent)}<br>ปรับเงิน ${s.stats.fines} ครั้ง ปั่น ${s.stats.stirs} ครั้ง<br>คอมโบที่เจอ ${s.stats.combos.length}/${E.combos.length}${s.endless ? '<br>อยู่รอดถึงวันที่ ' + s.day : ''}</p>${gone()}${s.result === 'win' ? `<p class="news">${esc(E.arc.endlessMode.unlockTitle.th)}<br>${esc(E.arc.endlessMode.desc.th)}</p>` + postcard() + btn('endless', 'เล่นต่อไม่รู้จบ', 'go') : ''}${btn('report', 'แชร์ใบสรุปเจ้าของหอ', 'go')}${btn('alm', 'ทำเนียบลูกบ้าน')}${btn('title', 'เปิดหอใหม่')}${coffeeBtn()}</div>`;
}
// ตอนค่ำ: ตึกเต็มจอ แชตเป็นป๊อปอัป
function night() {
  const left = s.incidents.filter(x => !x.done).length + (s.visitor ? 1 : 0) + (s.bill ? 1 : 0);
  return `<div class="dock" ${chatOpen ? 'inert' : ''}>${shopBtn()}${btn('chat', `${di('chat')}เปิดแชต${left ? `<em class="badge">${left} เรื่อง</em>` : ''}`)}${E.has(s, 'blame_shift_skill') && !s.blamed ? (E.blameWait(s) > 0 ? `<button type="button" class="wait" disabled>${di('blame')}โยนความผิด<small>รออีก ${E.blameWait(s)} วัน</small></button>` : btn('blame', `${di('blame')}โยนความผิด<small>เพ่งเล็ง -10 สงบ -4</small>`)) : ''}${left ? `<button type="button" class="next wait" disabled>${di('end')}นอน จบวัน</button>` : btn('end', `${di('end')}${endLabel()}`, 'next')}</div>${chatOpen ? `<div class="scrim ${popped ? 'pop' : ''}" data-act="hide"></div><section class="sheet paper ${popped ? 'pop' : ''}" role="dialog" aria-label="แชตกลุ่มลูกบ้าน">${evening()}</section>` : ''}`;
}
// กล้อง: ปัดนิ้ว ลากเมาส์ ล้อเมาส์ หรือปุ่มลูกศร
const pan = d => `<button type="button" data-act="pan:${d}" class="pan ${d < 0 ? 'pl' : 'pr'}" aria-label="${d < 0 ? 'เลื่อนซ้าย' : 'เลื่อนขวา'}"><svg viewBox="0 0 20 20" width="20" aria-hidden="true"><path d="${d < 0 ? 'M13 3L5 10l8 7' : 'M7 3l8 7-8 7'}" fill="none" stroke="currentColor" stroke-width="3"/></svg><em class="off"></em></button>`;
let cam = null, camY = null, near = null, zoomFrom = null, aim = null, dragged = false;
const glide = () => matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth';
const freeRooms = () => s.rooms.filter(r => !r.tenantId && !r.broken && E.isOpen(s, r.id) && (placing === 'ghost_404') === (r.id === '404')).map(r => r.id).sort();
const dramaRoom = () => { const x = s.incidents.find(i => !i.done); return x && E.roomOf(s, x.source)?.id; };
let lastScrollX = -1;
function parallax() {
  const v = $('.view'); if (!v || !s || v.dataset.zooming) return;
  const x = v.scrollLeft, w = v.clientWidth, max = v.scrollWidth - w; cam = max > 0 ? x / max : 0;
  const maxY = v.scrollHeight - v.clientHeight; camY = maxY > 0 ? v.scrollTop / maxY : 0;
  if (Math.abs(x - lastScrollX) < 1 && lastScrollX >= 0) return;
  lastScrollX = x;
  $('.sky .far').style.transform = 'translateX(' + (-x * .08).toFixed(1) + 'px)'; $('.sky .near').style.transform = 'translateX(' + (-x * .22).toFixed(1) + 'px)';
  const left = v.getBoundingClientRect().left, hot = s.phase === 'evening' ? s.incidents.filter(i => !i.done).flatMap(i => [E.roomOf(s, i.source)?.id, E.roomOf(s, i.victim)?.id]) : placing ? freeRooms() : [];
  // อ่านตำแหน่งทุกห้องให้ครบก่อนค่อยเขียน --d เพื่อไม่ให้เบราว์เซอร์คำนวณเลย์เอาต์ซ้ำในลูป (ลดกินแบตตอนปัดตึก 3 ชั้น)
  const rooms = [...v.querySelectorAll('.room')], mids = rooms.map(el => { const b = el.getBoundingClientRect(); return b.left + b.width / 2 - left; });
  let lo = 0, hi = 0;
  rooms.forEach((el, idx) => {
    const mid = mids[idx], d = Math.max(-1, Math.min(1, (mid - w / 2) / w)).toFixed(2);
    if (el.dataset.d !== d) { el.dataset.d = d; el.style.setProperty('--d', d); }
    if (hot.includes(el.dataset.act.slice(5))) { if (mid < 0) lo++; if (mid > w) hi++; }
  });
  const set = (q, gone, n) => { const e = $(q); e.style.visibility = gone ? 'hidden' : ''; e.querySelector('.off').textContent = n ? (placing ? 'ว่าง ' : 'มีเรื่อง ') + n : ''; };
  set('.pl', x < 4, lo); set('.pr', x > max - 4, hi);
}
function look(id, how) {
  const v = $('.view'), el = v?.querySelector(id === 'guest' ? '.guest' : '[data-act="room:' + id + '"]'); if (!el) return;
  const b = el.getBoundingClientRect(), a = v.getBoundingClientRect();
  v.scrollTo({ left: v.scrollLeft + b.left - a.left - (a.width - b.width) / 2, top: v.scrollTop + b.top - a.top - (a.height - b.height) / 2, behavior: how || glide() });
}
// ซูม 2 โหมด: จำห้องที่อยู่ใกล้กลางจอไว้ก่อนสลับ แล้วใช้เป็นหลักทั้งตอนย่อ ขยาย และตอนเด้งกลับจุดเดิม
const mid = e => { const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, h: b.height }; };
const roomEl = id => document.querySelector('.view .room[data-act="room:' + id + '"]');
function anchor() {
  const v = $('.view'); if (!v) return null;
  const c = mid(v); let best = null;
  for (const el of v.querySelectorAll('.room')) { const m = mid(el), far = Math.hypot(m.x - c.x, m.y - c.y); if (!best || far < best.far) best = { far, id: el.dataset.act.slice(5), dx: m.x - c.x, dy: m.y - c.y, x: m.x, y: m.y, h: m.h }; }
  return best;
}
// ดูทั้งตึก: เลย์เอาต์เดิมทุกอย่าง แค่ย่อทั้งก้อนด้วยสเกล k ค่าเดียว ให้ตึก 3 ห้องกว้างและทุกชั้นพอดีจอ
// ปีกตึกไม่ทำให้ k เล็กลง (ปัดข้างเอา) · จอใหญ่ที่ตึกพอดีอยู่แล้วถอยให้เห็นลานสองข้าง · ห้องไม่เล็กกว่า 44px
const ZOOM_PAD = 12;
function fitZoom(v) {
  const z = v.querySelector('.zoomer'), w = z.firstElementChild; if (!zoomOverview) return false;
  const r = w.querySelector('.room'), cs = getComputedStyle(w.querySelector('.rooms')), tr = cs.gridTemplateColumns.split(' '), rw = parseFloat(tr[0]), fh = parseFloat(cs.gridTemplateRows);
  const wing = (tr.length - 3) * (rw + parseFloat(cs.columnGap)), W = w.offsetWidth, H = w.offsetHeight, vw = v.clientWidth, vh = v.clientHeight;
  if (!r || !vw || !vh) return false;
  let k = Math.min((vw - ZOOM_PAD) / (w.querySelector('.bld').offsetWidth - wing), vh / H);
  if (k >= 1) k = Math.min(1, vw / (W - wing));
  k = Math.max(k, 44 / fh); if (z.dataset.k === k.toFixed(4) + '/' + vw + '/' + vh) return false;
  const zw = Math.max(vw, W * k), zh = Math.max(vh, H * k);
  z.dataset.k = k.toFixed(4) + '/' + vw + '/' + vh; z.style.cssText = `--k:${k};width:${zw}px;height:${zh}px`;
  w.style.left = (zw - W * k) / 2 + 'px'; w.style.top = zh - H * k + 'px'; w.style.transform = `scale(${k})`;
  return true;
}
// ดูทั้งตึก: วางตึกกลางจอ ถ้ามีปีกจนกว้างเกินจอ ให้เห็นฝั่งของห้อง id
function centerBld(v, id) {
  const a = v.getBoundingClientRect(), b = $('.bld').getBoundingClientRect(), el = id && roomEl(id), pad = 6;
  let dx = b.left + b.width / 2 - a.left - a.width / 2;
  if (b.width + pad * 2 > a.width) { const lo = b.left - a.left - pad, hi = b.right - a.right + pad; dx = Math.max(lo, Math.min(hi, el ? mid(el).x - a.left - a.width / 2 : lo)); }
  v.scrollLeft += dx; v.scrollTop = 0;
}
function refit(v, id) { if (!fitZoom(v)) return; centerBld(v, id); if (v.querySelector('.oracle.tut-hi,.oracle.spot-hi')) v.scrollLeft = 0; parallax(); }
function zoomPlace(v) {
  const from = zoomFrom; zoomFrom = null;
  if (zoomOverview) centerBld(v, from?.id);
  else if (near && roomEl(near.id)) { const c = mid(v), m = mid(roomEl(near.id)); v.scrollLeft += m.x - c.x - near.dx; v.scrollTop += m.y - c.y - near.dy; }
  else look('201', 'auto');
  const el = from && roomEl(zoomOverview ? from.id : near?.id || from.id), world = $('.world'), k = zoomOverview ? parseFloat($('.zoomer').dataset.k) : 1;
  const old = from && (zoomOverview ? from : from.all[near?.id || from.id]);
  if (!el || !old || glide() === 'auto') return;
  // ห้องที่เป็นหลักเริ่มจากจุดเดิมขนาดเดิม แล้วไหลไปขนาดใหม่ ตัวค้ำกันแถบเลื่อนหดระหว่างตึกยังเล็ก
  const m = mid(el), w = world.getBoundingClientRect(), keep = document.createElement('i');
  keep.style.cssText = `position:absolute;width:1px;height:1px;left:${v.scrollWidth - 1}px;top:${v.scrollHeight - 1}px`; v.append(keep);
  v.dataset.zooming = 1;
  const ks = k * old.h / m.h; // จุดหมุนคือมุมซ้ายบนของตึก (ตรงกับ CSS)
  world.style.transition = 'none';
  world.style.transform = `translate(${old.x - w.left - (m.x - w.left) / k * ks}px,${old.y - w.top - (m.y - w.top) / k * ks}px) scale(${ks})`;
  world.getBoundingClientRect();
  world.style.transition = 'transform 200ms ease-out';
  world.style.transform = `scale(${k})`;
  // รอให้ไหลจบจริง เครื่องช้าเฟรมแรกอาจมาช้ากว่าเวลาที่ตั้ง
  Promise.allSettled(world.getAnimations().filter(a => a.transitionProperty === 'transform').map(a => a.finished)).then(() => { world.style.transition = ''; if (!zoomOverview) world.style.transform = ''; keep.remove(); delete v.dataset.zooming; if (v.isConnected) { refit(v, el.dataset.act.slice(5)); lastScrollX = -1; parallax(); } });
}
// ทุกทางสั่งซูม (นิ้ว ปุ่มลัด ล้อเมาส์) ผ่านปุ่มเดียวกัน ถ้าอยู่โหมดนั้นแล้วไม่ทำอะไร
function zoomTo(out) {
  if (!canZoom() || dlg.open || $('.scene')?.inert || out === zoomOverview) return;
  dragged = false; $('.zoom-pm button')?.click();
}
let pinch = null, wheelSum = 0;
const gap = e => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
addEventListener('touchstart', e => { pinch = e.touches.length === 2 && e.target.closest?.('.view') ? gap(e) : null; }, { passive: true });
addEventListener('touchmove', e => {
  if (!pinch || e.touches.length !== 2) return;
  const d = gap(e) - pinch; if (Math.abs(d) < 36 || Math.abs(d) < pinch * .18) return; // กันลั่น: ต้องถ่าง/หุบจริงทั้งระยะและสัดส่วน
  pinch = null; zoomTo(d < 0);
}, { passive: true });
for (const n of ['touchend', 'touchcancel']) addEventListener(n, () => { pinch = null; }, { passive: true });
addEventListener('keydown', e => {
  if (!s || e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.target.closest?.('input,textarea,select,[contenteditable]')) return;
  if (e.code === 'KeyZ') zoomTo(!zoomOverview);
  else if (e.key === '+' || e.code === 'Equal' || e.code === 'NumpadAdd') zoomTo(false);
  else if (e.key === '-' || e.code === 'Minus' || e.code === 'NumpadSubtract') zoomTo(true);
});
// พื้นที่ตึกเปลี่ยนขนาดหลังวาด (หมุนจอ แถบเตือนขึ้น/หาย): คิดสเกลใหม่
const viewSize = new ResizeObserver(([e]) => { const v = e.target; if (v.isConnected && s && !v.dataset.zooming) refit(v, anchor()?.id); });
function mountView() {
  const v = $('.view'); if (!v) return;
  lastScrollX = -1; fitZoom(v); viewSize.disconnect(); viewSize.observe(v);
  if (zoomFrom) zoomPlace(v);
  else if (cam === null && zoomOverview) centerBld(v);
  else if (cam !== null) { v.scrollLeft = cam * (v.scrollWidth - v.clientWidth); if (camY !== null) v.scrollTop = camY * (v.scrollHeight - v.clientHeight); } else look('201', 'auto');
  let raf; v.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(parallax); }, { passive: true });
  v.addEventListener('wheel', e => {
    if (e.ctrlKey) { e.preventDefault(); wheelSum = Math.sign(e.deltaY) === Math.sign(wheelSum) ? wheelSum + e.deltaY : e.deltaY; if (Math.abs(wheelSum) >= 20) { const out = wheelSum > 0; wheelSum = 0; zoomTo(out); } return; }
    if (v.scrollHeight <= v.clientHeight + 2 && Math.abs(e.deltaY) > Math.abs(e.deltaX)) { v.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
  v.addEventListener('pointerdown', e => {
    dragged = false; if (e.pointerType !== 'mouse' || e.button) return;
    const x0 = e.clientX, y0 = e.clientY, s0 = v.scrollLeft, t0 = v.scrollTop;
    const mv = m => { if (Math.abs(m.clientX - x0) > 6 || Math.abs(m.clientY - y0) > 6) dragged = true; if (dragged) { v.scrollLeft = s0 + x0 - m.clientX; v.scrollTop = t0 + y0 - m.clientY; } };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); setTimeout(() => { dragged = false; }); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  });
  v.addEventListener('keydown', e => { if (e.target === v && /^Arrow(Left|Right)$/.test(e.key)) { v.scrollBy({ left: e.key === 'ArrowLeft' ? -160 : 160 }); e.preventDefault(); } });
  if (aim) { if (zoomOverview) centerBld(v, aim); else look(aim); aim = null; }
  parallax();
}
addEventListener('resize', parallax);
// บทสอนของเฮียชัย: ช่วงสอนแยก 3 วัน (s.tutorial) บังคับทีละขั้น ปุ่มอื่นเบาลงและกดไม่ได้
const ALWAYS = /^(skiptut|set|pan:|spot|tip:|zoom)/;
// กฎ UX 1 นาทีแรก — Spotlight วันแรก 3 ก้าว (มืดทั้งจอ เหลือสว่างทีละปุ่ม อ่านจาก tutorialLines.spotlightDay1)
function spotStep() {
  if (!s || s.tutorial || s.day !== 1 || s.phase === 'over' || s.phase === 'tutdone' || spotDone() || dlg.open) return null;
  const steps = E.TL?.spotlightDay1; if (!Array.isArray(steps) || steps.length < 3) return null;
  const lived = s.rooms.some(r => r.tenantId);
  if (s.phase === 'morning') {
    if (!s.oracleUsed && !spotSkipOracle && !lived) return { ...steps[0], sel: '.lot .oracle', ctaAct: 'spotgo:0' };
    if (!lived) return { ...steps[1], sel: placing ? '.room.can' : '[data-act^="place:"]', ctaAct: 'spotgo:1' };
    return { ...steps[2], sel: '[data-act="eve"]', ctaAct: 'spotgo:2' };
  }
  if (s.phase === 'evening') {
    const hasLeft = s.incidents.some(x => !x.done);
    if (!chatOpen) return { ...steps[2], sel: '[data-act="chat"]', ctaAct: 'spotgo:2' };
    if (hasLeft) return { ...steps[2], sel: '.sheet .case .acts', ctaAct: 'spotdone' };
    return null;
  }
  return null;
}
function spotMount() {
  document.querySelectorAll('.spot-scrim,.spot-card').forEach(e => e.remove());
  document.querySelectorAll('.spot-hi').forEach(e => e.classList.remove('spot-hi'));
  const st = spotStep(); if (!st) return;
  const targets = [...app.querySelectorAll(st.sel)].filter(el => !el.classList.contains('tut-off'));
  if (!targets.length) return;
  const scrim = document.createElement('div'); scrim.className = 'spot-scrim'; scrim.dataset.act = 'spotdone';
  const card = document.createElement('aside'); card.className = 'spot-card paper'; card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', st.title);
  card.innerHTML = `<div class="spot-head"><span class="spot-badge">${esc(st.badge)}</span>${btn('spotdone', 'ข้าม', 'mini')}</div><h3>${esc(st.title)}</h3><p>${esc(st.hint)}</p><div class="spot-acts">${btn(st.ctaAct, esc(st.cta), 'go')}</div>`;
  document.body.append(scrim, card);
  targets.forEach(el => el.classList.add('spot-hi'));
  const first = targets[0];
  if (first.closest('.view')) {
    if (first.classList.contains('oracle')) { const v = $('.view'); if (v) v.scrollTo({ left: 0, behavior: glide() }); }
  }
}
function tutStep() {
  if (!s?.tutorial || s.phase !== 'morning' && s.phase !== 'evening') return null;
  const lived = s.rooms.filter(r => r.tenantId).length, left = s.incidents.findIndex(x => !x.done) >= 0, room = freeRooms().length > 0;
  if (s.phase === 'morning') {
    if (placing) return ['แตะห้องว่างที่กรอบกระพริบ ห้องติดกันจะได้ยินเสียง ได้กลิ่นกันนะ', '.room.can, [data-act="place:' + placing + '"]'];
    if (s.day === 1) {
      if (!Object.keys(s.askUsed || {}).length) return ['ถามได้วันละ ' + s.asksLeft + ' ข้อ ใช้ร่วมกันทุกคน ลองถามสักข้อ ดูว่าตอบมีพิรุธไหม', '.card .q'];
      if (!lived) return ['ถูกใจก็กด "ให้เช่า" แล้วเลือกห้อง', '[data-act^="place:"]'];
      return ['พอแล้ว กด "เข้าสู่ตอนค่ำ" ไปดูกลุ่มไลน์ลูกบ้านกัน', '[data-act=eve]'];
    }
    if (s.day === 2 && !s.tutorial.oracle) return ['โต๊ะหมอดูข้างหอ 200 บาท ส่องนิสัยลับคนมาขอเช่าได้ ลองแตะดู', '.lot .oracle'];
    if (s.day === 2 && room && s.applicants.length >= E.B.applicantsPerDay) return ['ป้ายสีบนห้องคือสิ่งที่ห้องข้างๆ ส่งมา เสียง กลิ่น ความแปลก ลองรับอีกคน แล้วเลือกห้องให้ดี', '[data-act^="place:"]'];
    if (s.day === 3 && !s.tutorial.shop) return ['ปุ่ม "ต่อเติม" ซื้อของช่วยงาน สร้างชั้น 3 หรือเชิญหมอดูประจำ ลองเปิดดู', '[data-act=shop]'];
    if (s.day === 3) return ['วันสุดท้ายแล้ว ลองเองเลย จะถามหรือรับคนเพิ่มก็ได้ พร้อมแล้วกด "เข้าสู่ตอนค่ำ"', '[data-act=eve], [data-act=desk], [data-act^="place:"], .card .q, .lot .oracle, [data-act=shop]'];
    return ['พอแล้ว กด "เข้าสู่ตอนค่ำ" ไปดูกลุ่มไลน์ลูกบ้านกัน', '[data-act=eve]'];
  }
  if (!chatOpen) return [left || s.visitor ? 'มีเรื่องในกลุ่ม เปิดแชตไปจัดการ' : 'กดนอน จบวัน', left || s.visitor ? '[data-act=chat]' : '.dock [data-act=end]'];
  if (left) return [s.day === 1 ? 'เลือกได้ 4 ทาง: ไกล่เกลี่ย เสียเงินแต่หอสงบ / ปรับเงิน ได้เงินแต่คนไม่ชอบ / ปั่นต่อ รู้นิสัยลับ / แกล้งตาย ปล่อยผ่าน คืนละครั้งฟรี' : s.day === 2 ? 'ในเกมจริง ระวังแถบเพ่งเล็ง ปรับเงินหรือปั่นบ่อยมันจะขึ้น เต็ม 100 ตำรวจปิดหอ' : 'ในเกมจริง สงบต่ำลูกบ้านจะหงุดหงิด อารมณ์หมดเมื่อไรเขาย้ายออก', '.sheet .case .acts'];
  if (s.visitor) return ['แขกไม่ได้รับเชิญ ตอบให้ดี ทางหนึ่งเสียเงิน อีกทางเสี่ยงเพ่งเล็ง', '.sheet .case.visit .acts'];
  return [s.day === E.TUT_DAYS ? 'สามวันพอแล้ว กดนอน แล้วไปเปิดหอของจริงวันที่ 1 กัน' : 'จัดการครบแล้ว กดจบวัน', '.sheet [data-act=end]'];
}
function tutMount() {
  document.querySelectorAll('.tut-hi,.tut-off').forEach(e => { e.classList.remove('tut-hi', 'tut-off'); e.removeAttribute('aria-disabled'); });
  const st = tutStep(); app.classList.toggle('tutlock', !!st);
  if (!st) { lastTut = ''; return; }
  const moved = st[0] !== lastTut;
  if (moved) { amb(lastTut ? 'tutStep' : 'tut'); lastTut = st[0]; }
  const box = document.createElement('div'); box.className = 'tut paper'; box.setAttribute('role', 'note');
  box.innerHTML = `<b>เฮียชัย เจ้าของเก่า <small>วันสอน ${s.day}/${E.TUT_DAYS}</small></b><p>${esc(st[0])}</p>${btn('skiptut', 'ข้ามบทสอน', 'mini')}`;
  const host = $('.sheet') || $('.panel') || $('.dock'); if (!host) return;
  if (host.matches('.dock')) { box.style.margin = 0; host.before(box); } else host.prepend(box); // แถบล่างเป็นแถวเดียว ใส่กล่องลงไปจะเบียดปุ่มจนกดไม่ได้
  if ($('.sheet')) $('.sheet .sh')?.after(box);
  const hi = [...app.querySelectorAll(st[1])]; hi.forEach(e => e.classList.add('tut-hi'));
  // จอเตี้ย: ตัวที่ไฮไลต์อาจอยู่ใต้ขอบจอ เลื่อนไปหา (ห้องในตึกเลื่อนด้วยกล้องอยู่แล้ว)
  // ทำหลังตัวกดคืนตำแหน่งเลื่อนเดิม และเฉพาะตอนขึ้นขั้นใหม่ จะได้ไม่ดึงจอขณะผู้เล่นเลื่อนเอง
  const tgt = hi.find(e => !e.closest('.view'));
  if (hi.length === 1 && hi[0].matches('.oracle')) $('.view').scrollTo({ left: 0, top: $('.view').scrollHeight, behavior: 'instant' }); // ซุ้มอยู่มุมล่างซ้าย จอเตี้ยต้องเลื่อนลงด้วย
  if (moved && tgt) requestAnimationFrame(() => { const rb = tgt.getBoundingClientRect(); if (tgt.isConnected && (rb.bottom > innerHeight || rb.top < 0)) tgt.scrollIntoView({ block: 'nearest', behavior: glide() }); });
  for (const el of app.querySelectorAll('[data-act]')) if (!ALWAYS.test(el.dataset.act) && !(el.dataset.act === 'deskhide' && tutFree(st[1])) && !hi.some(h => h.contains(el))) { el.classList.add('tut-off'); el.setAttribute('aria-disabled', 'true'); }
}
function tutDone() {
  return `<div class="end paper"><h2>จบบทสอน เริ่มเกมจริง</h2><p>ครบ ${E.TUT_DAYS} วันแล้ว คัดคน จัดห้อง ตัดสินแชต ส่องหมอดู ต่อเติมตึก ทำเป็นหมดแล้ว</p><p>ลูกบ้านกับเงินช่วงสอน เฮียชัยเก็บคืนไปนะ</p><p>ของจริงเริ่มวันที่ 1/${E.B.days} เงิน ฿${fmt(E.B.startCash)} ไม่มีหนี้ ลูกบ้านจ่ายค่าเช่าทุกคืน ค่าน้ำค่าไฟตัดทุก 7 วัน เงินไม่พอโดนตัดไฟตัดน้ำ อยู่รอดครบ ${E.B.days} วันชนะ</p>${btn('real', 'เริ่มเกมจริง วันที่ 1', 'go')}</div>`;
}
// ของที่ซื้อแล้วที่ไม่ได้อยู่ในชั้นรับรอง โผล่เป็นบอร์ดข้างตึก (เครื่องซักผ้า ตู้พัสดุ ป้อมยาม อยู่ในชั้นรับรองเต็มชั้นแล้ว)
let fresh = null;
const LOT_PROPS = ['cctv_hallway'];
const BOARD = ['peephole_glass', 'burner_account', 'free_ghost_mode', 'overcharge_utilities', 'blame_shift_skill'];
const canZoom = () => !!s;
function yard() {
  const own = LOT_PROPS.filter(u => E.has(s, u)), pin = BOARD.filter(u => E.has(s, u));
  if (!own.length && !pin.length) return '';
  const it = u => `<span class="prop ${E.U[u].cat} ${u === fresh ? 'new' : ''}" role="img" aria-label="${esc(E.U[u].name)}" title="${esc(E.U[u].name)}">${ICO[u]}${u === fresh ? '<b>ใหม่</b>' : ''}</span>`;
  return `<div class="yard">${pin.length ? `<div class="board" aria-label="บอร์ดเจ้าของหอ">${pin.map(it).join('')}</div>` : ''}${own.length ? `<div class="props">${own.map(it).join('')}</div>` : ''}</div>`;
}
// render() วาดฉากใหม่ทุกแตะ: ตั้งเวลาอนิเมชัน juice ตามนาฬิกาของหน้า ฝน/ควัน/ไซเรนจึงเดินต่อเนื่อง ไม่กระตุกกลับไปเริ่มใหม่
const steadyJuice = () => requestAnimationFrame(() => {
  const now = document.timeline?.currentTime; if (now == null || !app.getAnimations) return;
  for (const a of app.getAnimations({ subtree: true })) if (a.animationName?.startsWith('jz-')) a.currentTime = now;
});
function render() {
  if (!s) return title();
  syncXmas();
  markSeen();
  const vis = visibleRooms(), flCount = new Set(vis.map(r => E.layoutOf(s)[r.id].floor)).size;
  const colCount = Math.max(3, ...vis.map(r => E.layoutOf(s)[r.id].col));
  const zoomBtn = `<div class="zoom-pm"><button type="button" data-act="${zoomOverview ? 'zoomin' : 'zoomout'}" aria-label="${zoomOverview ? 'ซูมเข้าทีละชั้น' : 'ซูมออก ดูทั้งตึก'}">${icon(zoomOverview ? 'zoom_in' : 'zoom_out', 26)}<span>${zoomOverview ? 'ซูมเข้า' : 'ทั้งตึก'}</span></button></div>`;
  app.innerHTML = `${hud()}<div class="stage"><section class="scene ${s.phase === 'evening' ? 'night' : ''} ${zoomOverview ? 'overview' : ''}" data-xmas="${xmasMode ? '1' : '0'}">${sky()}${zoomBtn}<div class="view" tabindex="0" aria-label="ตึก ปัดซ้ายขวาเพื่อดู"><div class="zoomer"><div class="world" style="--cols:${colCount}"><div class="lot l">${street('l')}<button class="oracle ${E.oracleOpen(s) ? '' : 'shut'}" data-act="oracle" aria-label="โต๊ะหมอดู">${oracleArt()}<b>${E.oracleOpen(s) ? 'หมอดู 200.-' : 'ปิดร้าน'}</b></button>${guardYardArt(E.has(s, 'guard_booth'))}</div><div class="bld">${rooftopArt(s.building)}<div class="roof"><span>${esc(s.dormName)}</span></div><div class="rooms" style="--fl:${flCount}">${vis.map(roomHtml).join('')}</div>${lobbyArt(s.building)}</div><div class="lot r">${street('r')}${yard()}${s.visitor && s.phase === 'evening' ? `<div class="guest">${v4CharImg('visitor_' + s.visitor, 'full', 'main', 'visitor') || visitorDoll('visitor_' + s.visitor)}</div>` : ''}</div></div></div></div>${pan(-1)}${pan(1)}</section>${s.phase === 'evening' ? night() : s.phase === 'morning' ? day() : `<section class="panel">${s.phase === 'over' ? over() : tutDone()}</section>`}</div>`;
  const scene = $('.scene'); if (s.phase === 'evening' && chatOpen) scene.inert = true;
  tintFx(app);
  steadyJuice(); popped = false; mountView(); tutMount(); spotMount(); syncAudio(); lifeSfx(); caseSfxTrigger(); fresh = null;
  const c = $('#chat'); if (c) c.scrollTop = c.scrollHeight;
  // คืนปลดห้อง 404: โชว์ฉากนิ่ง event_unlock_404 และยิงเสียง unlock404 ตามตำแหน่ง pos404 ครั้งเดียวต่อวัน
  if (s.justUnlocked404 && shown404Day !== s.day && !dlg.open) {
    shown404Day = s.day;
    const u4 = s.justUnlocked404;
    if (tapped) playSfx({ name: 'unlock404', pos404: s.pos404 });
    open(`<div class="ev-scene-wrap">${eventScene('event_unlock_404')}${eventStamp('ghost')}</div><h2>${esc(u4.title)}</h2><p>${esc(u4.banner)}</p>${u4.oracleComment ? `<p class="say">${esc(u4.oracleComment)}</p>` : ''}`, 'รับทราบ');
  }
}
// ค่ากาแฟผู้พัฒนา: ปุ่มเล็กสุภาพบนหน้าปก หน้าจบเกม และหน้าตั้งค่า (เปิด QR เฉพาะตอนกด)
const QR = 'src/assets/support/qr.png';
// เปิดผ่านแอป Facebook/LINE/IG (in-app browser) เซฟเสี่ยงหาย: เด้งภาพแนะนำเปิดใน Safari/Chrome ครั้งเดียวต่อการเปิดหน้า
const IN_APP = /FBAN|FBAV|FB_IAB|FBIOS|Instagram|Line\/|; wv\)|MicroMessenger|TikTok|musical_ly/i;
let inAppShown = false;
function inAppGuide() {
  if (inAppShown || typeof navigator === 'undefined' || !IN_APP.test(navigator.userAgent || '')) return;
  inAppShown = true;
  const d = document.createElement('div'); d.className = 'inapp'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'แนะนำเปิดเกมใน Safari หรือ Chrome');
  d.innerHTML = '<div class="inapp-box"><img src="' + CV + 'inapp_guide.jpg" alt="เปิดเล่นใน Safari หรือ Chrome ช่วยกันเซฟหาย"><button type="button" class="inapp-x">เข้าใจแล้ว เล่นต่อ</button></div>';
  d.onclick = e => { if (e.target === d || e.target.classList.contains('inapp-x')) d.remove(); };
  document.body.appendChild(d);
}
// ไอคอนเส้น 24x24 ใช้แทนอีโมจิระบบ
const uiIco = d => `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" style="vertical-align:-4px;margin-right:6px" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
const GEAR_PATH = 'M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3';
const CUP_PATH = 'M4 9h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 11h1a3 3 0 0 1 0 6h-2M8 3v3M12 3v3';
const SPK = 'M4 9h4l5-4v14l-5-4H4z';
const SOUND_PATH = { all: SPK + 'M16 9a4 4 0 0 1 0 6M18.5 6a8 8 0 0 1 0 12', sfx: SPK + 'M16 9a4 4 0 0 1 0 6', off: SPK + 'M16 9l5 6M21 9l-5 6' };
const coffeeBtn = () => '<p class="tip"><button type="button" data-act="coffee" class="coffee-btn">' + uiIco(CUP_PATH) + 'เลี้ยงกาแฟผู้พัฒนา</button></p>';
function setDlg() {
  const a = audioState(), hasSave = !!(s || held);
  const modes = E.TL?.audioHints?.modes || { all: 'เปิดเสียงครบ', sfx: 'ปิดเฉพาะเพลง (เหลือเอฟเฟกต์)', off: 'ปิดเสียงทั้งหมด' };
  const modeTxt = modes[a.mode] || a.modeLabel || 'เสียง';
  const iphoneHint = E.TL?.audioHints?.iphoneSilentHint || 'iPhone ปิดสวิตช์ข้างเครื่อง เสียงจะเงียบ';
  open(`<h2>ตั้งค่า</h2>${btn('mute', `${uiIco(SOUND_PATH[a.mode] || SOUND_PATH.all)}${esc(modeTxt)}<small>แตะเพื่อสลับ (ครบ → เฉพาะเอฟเฟกต์ → ปิด)</small>`, 'q')}<p class="audio-hint">${esc(iphoneHint)}</p>${btn('xmas', `ธีมคริสต์มาส: ${xmasMode ? 'เปิด' : 'ปิด'}<small>หิมะโปรยเบาๆ สายไฟเทศกาล และอีเวนต์คริสต์มาส</small>`, 'q')}${btn('help', 'วิธีเล่น', 'q')}<h3>ย้ายเซฟข้ามเครื่อง</h3>${btn('savehelp', 'ดูภาพสอนเซฟ', 'q')}${btn('export', hasSave ? 'คัดลอกรหัส / บันทึกไฟล์เซฟ<small>ย้ายไปเล่นต่ออีกแอปหรืออีกเครื่อง</small>' : 'คัดลอกรหัส / บันทึกไฟล์เซฟ<small>ยังไม่มีเซฟในเครื่องนี้</small>', 'q', !hasSave)}${btn('import', 'นำเข้ารหัส / ไฟล์เซฟ<small>วางรหัสเซฟหรือเลือกไฟล์จากเครื่องเดิม</small>', 'q')}<p class="save-note" role="note">${SAVE_HINT}</p><h3>แจ้งบั๊ก / เสนอแนะ</h3>${btn('bug', 'แจ้งบั๊กหรือส่งข้อเสนอแนะ<small>คัดลอกข้อมูลรุ่นเกมอย่างปลอดภัย (ไม่มีข้อมูลลับ)</small>', 'q')}${s && s.phase !== 'over' ? btn('sure:tut', 'เล่นบทสอนอีกครั้ง') + btn('sure:new', 'เริ่มเกมใหม่', 'danger') : ''}${coffeeBtn()}`);
}
function bugReportText() {
  const a = audioState();
  const openRooms = s ? s.rooms.filter(r => E.isOpen(s, r.id)).length : 0;
  const maxFl = s ? Math.max(...s.rooms.filter(r => E.isOpen(s, r.id)).map(r => E.layoutOf(s)[r.id].floor)) : 0;
  return [
    'เกม: หอนี้มีเรื่อง (Nosy Landlord)',
    'รุ่น: v' + appVersion,
    'สถานะ: ' + (s ? `วันที่ ${s.day}${s.endless ? ' (Endless)' : ''} · ${s.phase} · ${maxFl} ชั้น (${openRooms} ห้อง)` : 'หน้าปก'),
    'เสียง: ' + a.mode + ' · ซูมทั้งตึก: ' + (zoomOverview ? 'เปิด' : 'ปิด'),
    'ขนาดจอ: ' + innerWidth + 'x' + innerHeight + ' (dpr ' + (devicePixelRatio || 1) + ')',
    'อาการที่พบ: (พิมพ์อธิบายสั้นๆ ที่นี่)',
  ].join('\n');
}
function bugDlg() {
  const txt = bugReportText();
  const url = BUG_URL + '?title=' + encodeURIComponent('[Bug] หอนี้มีเรื่อง v' + appVersion) + '&body=' + encodeURIComponent(txt);
  open(`<h2>แจ้งบั๊ก / เสนอแนะ</h2><p>ข้อมูลด้านล่างมีเฉพาะรุ่นเกมและสภาพหน้าจอ (ไม่มีรหัสเซฟหรือข้อมูลส่วนตัว)</p><textarea id="bugbox" class="bug-box" readonly rows="6" aria-label="ข้อมูลแจ้งบั๊ก">${esc(txt)}</textarea>${btn('copybug', 'คัดลอกข้อมูลแจ้งบั๊ก', 'go')}<a class="po" href="${url}" target="_blank" rel="noopener">เปิดหน้าแจ้งปัญหาบน GitHub</a>`);
}
function copySaveBox(code) {
  const box = $('#savecode');
  const fallback = () => {
    if (!box) return false;
    box.focus(); box.select();
    try { box.setSelectionRange(0, box.value.length); return document.execCommand('copy'); } catch { return false; }
  };
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(code).then(() => toast('คัดลอกรหัสเซฟแล้ว นำไปวางบนเครื่องใหม่ได้เลย')).catch(() => {
      toast(fallback() ? 'คัดลอกรหัสเซฟแล้ว นำไปวางบนเครื่องใหม่ได้เลย' : 'เลือกข้อความไว้ให้แล้ว กดคัดลอกได้เลย');
    });
  } else {
    toast(fallback() ? 'คัดลอกรหัสเซฟแล้ว นำไปวางบนเครื่องใหม่ได้เลย' : 'เลือกข้อความไว้ให้แล้ว กดคัดลอกได้เลย');
  }
}
const unmark = () => document.querySelectorAll('.room.mv').forEach(e => e.classList.remove('mv'));
function open(html, closeLabel = 'ปิด', cls = '') { unmark(); dlg.innerHTML = `<div class="paper dl ${cls}">${html}${btn('close', closeLabel, cls ? 'next' : '')}</div>`; if (!dlg.open) { dlg.tabIndex = -1; dlg.showModal(); } document.body.classList.add('dlg-open'); dlg.focus(); }
function evictBtn(r, t) {
  if (!t || s.tutorial) return '';
  const cost = E.evictCost(s, t.id);
  const why = s.phase !== 'morning' ? 'เชิญออกได้เฉพาะตอนเช้า'
    : s.evicted ? 'วันนี้เชิญออกไปแล้ว (วันละ 1 คน)'
    : s.cash < cost ? `เงินไม่พอคืนมัดจำ (ต้องใช้ ฿${fmt(cost)})`
    : '';
  return btn('evict:' + r.id, `เชิญออก<small>${why || `คืนมัดจำ -฿${fmt(cost)} · เพ่งเล็ง +5`}</small>`, 'evict-btn', !!why);
}
let roomTab = 'defense';
const GRADE_LBL = ['ห้องดูจน', 'ห้องธรรมดา', 'ห้องหรูดูดี'];
const gradeBadge = g => `<span class="grade-pill g${g}">${icon('grade_' + g, 15)}${GRADE_LBL[g] || 'ห้องดูจน'}</span>`;
function moveBtn(r, t) {
  if (!t || s.tutorial || r.id === '404') return '';
  const why = s.phase !== 'morning' ? 'ย้ายได้เฉพาะตอนเช้า' : s.incidents.some(x => !x.done) ? 'ยังมีเรื่องค้าง' : '';
  const lbl = (E.TL?.systemHints?.moveSwapRoom?.buttonLabel || 'ย้าย/สลับห้อง').replace(/\s*\/\s*/g, '/');
  return btn('move:' + r.id, `<span class="tab-ico">${icon('move', 16)}${esc(lbl)}</span><small>${why || 'ห้องว่าง ฿400 · สลับ ฿900'}</small>`, 'move-btn', !!why);
}
function moveDlg(r) {
  const t = E.T[r.tenantId]; if (!t) return;
  const mh = E.TL?.systemHints?.moveSwapRoom || {};
  const targets = s.rooms.filter(x => x.id !== r.id && x.id !== '404' && E.isOpen(s, x.id) && !x.broken);
  const rows = targets.map(dst => {
    const mc = E.moveCost(s, r.id, dst.id); if (!mc) return '';
    const dt = dst.tenantId ? E.T[dst.tenantId] : null;
    const refused = mc.refusedBy.length > 0;
    const poorW = mc.warnings.length > 0;
    const cls = refused ? 'move-opt refuse' : mc.mode === 'swap' ? 'move-opt swap' : 'move-opt vacant';
    const note = refused ? `${mc.refusedBy.map(id => E.T[id].name).join(', ')} ไม่ยอมย้าย`
      : mc.mode === 'swap' ? `สลับกับ ${dt.name} (โดนบ่น${poorW ? ' · ห้องดูจน' : ''})`
      : `ห้องว่าง${poorW ? ' · เตือนห้องดูจน' : ''}`;
    return btn(`okmove:${r.id}:${dst.id}`, `<span><b>ห้อง ${dst.id}</b> ${gradeBadge(E.roomGrade(dst))}<small>${esc(note)}</small></span><b>฿${fmt(mc.cost)}</b>`, cls, s.cash < mc.cost);
  }).join('');
  open(`<h2>${esc(mh.buttonLabel || 'ย้าย / สลับห้อง')} · ห้อง ${r.id} (${esc(t.name)})</h2>${jitTip('moveSwapRoom', [mh.emptyMoveHint, mh.swapMoveHint, mh.refuseHint].filter(Boolean).join(' · ') || 'ย้ายห้องว่าง ฿400 / สลับสองห้อง ฿900 (โดนบ่น)')}<p class="hint">ของส่วนตัวลูกบ้านย้ายตามตัว · เฟอร์นิเจอร์ติดห้องเดิม</p>${rows || '<p class="hint">ยังไม่มีห้องปลายทางที่ย้ายได้</p>'}${btn('rdlg:' + r.id, 'กลับไปหน้าห้อง')}`);
  targets.forEach(x => { const mc = E.moveCost(s, r.id, x.id); if (mc && !mc.refusedBy.length) roomEl(x.id)?.classList.add('mv'); }); // กรอบกะพริบบนตึกหลังหน้าต่าง
}
function roomDlg(r) {
  const t = E.T[r.tenantId], t2 = E.T[r.partnerId], p = t && E.info(s, t.id), g = E.roomGrade(r);
  const rt = E.TL?.systemHints?.roomTabs || {}, pw = E.TL?.systemHints?.poorRoomWarning || {};
  const tabs = [['defense', 'defense', rt.defenseTab || 'กันป่วน'], ['comfort', 'furn', rt.comfortTab || 'แต่งห้อง']];
  const defList = Object.values(E.U).filter(u => u.cat === 'room' && u.subcat === 'defense').map(u => upg(`buy:${r.id}:${u.id}`, u, r.upgrades.includes(u.id), u.requires && !r.upgrades.includes(u.requires) ? u.requires : null, s.phase === 'over' || s.cash < u.cost, ba(r, u.id))).join('');
  const comfUpg = Object.values(E.U).filter(u => u.cat === 'room' && u.subcat === 'comfort').map(u => upg(`buy:${r.id}:${u.id}`, u, r.upgrades.includes(u.id), u.requires && !r.upgrades.includes(u.requires) ? u.requires : null, s.phase === 'over' || s.cash < u.cost, ba(r, u.id))).join('');
  const slotLabels = E.FURN_META?.slots || { decor: 'ผนัง & พื้น', bed: 'เตียง', desk: 'โต๊ะ & ตู้', ac: 'แอร์ & โคมไฟ' };
  const furnList = E.FURN_SLOTS.map(slot => {
    const items = Object.values(E.F || {}).filter(f => f.slot === slot && (!f.bigOnly || r.big));
    if (!items.length) return '';
    return `<h3>${esc(slotLabels[slot]?.th || slotLabels[slot] || slot)}</h3>` + items.map(f => {
      const cur = r.furn?.[f.slot], got = cur === f.id, refund = cur && !got && E.F[cur] ? Math.round(E.F[cur].cost * (E.FURN_META?.tradeInRate ?? 0.5)) : 0, net = Math.max(0, f.cost - refund);
      const blocked = r.id === '404' && !f.allowIn404;
      const extra = `<em class="ba">ค่าเช่า +ราว ฿${fmt(Math.round(f.rentWeekly / 70) * 10)}/วัน${refund ? ` · ขายชิ้นเก่าคืน 50% (฿${fmt(refund)}) จ่าย ฿${fmt(net)}` : ''}</em>`;
      return upg(`buyf:${r.id}:${f.id}`, { ...f, cost: net }, got, null, blocked || s.phase === 'over' || s.cash < net, blocked ? `<em class="ba">${icon('locked_404', 14)} ห้อง 404 ล็อกผนังอาถรรพ์</em>` : extra, furnPreview(f.id));
    }).join('');
  }).join('');
  const poorNow = t && E.poorRoomWarning(s, t.id, r);
  const poorTip = poorNow ? jitTip('poorRoomWarning', pw.warningAction || 'แต่งเฟอร์นิเจอร์เพิ่มเกรดห้อง หรือย้ายไปห้องหรู') : '';
  const poorBox = poorNow ? `<p class="warn">${esc(pw.warningTitle || 'ห้องดูจนไป สายหรูอาจบ่นย้ายหนี')}${poorTip ? '' : ' · ' + esc(pw.warningAction || 'แต่งเพิ่มหรือย้ายไปห้องหรู')}</p>${poorTip}` : '';
  const body = roomTab === 'comfort'
    ? `<p class="hint">${esc(rt.comfortHint || 'แต่งห้องเพิ่มค่าเช่าและเกรดห้อง · ซื้อทับขายชิ้นเก่าคืน 50%')}</p>` + comfUpg + furnList
    : `<p class="hint">${esc(rt.defenseHint || 'กันเสียง กลิ่น ความแปลก และเจ้าหนี้ข้ามห้อง')}</p>` + defList;
  const mv = moveBtn(r, t), ev = evictBtn(r, t);
  const bigNote = r.big ? `<p class="hint">ห้องใหญ่ (ทุบรวมกับห้อง ${r.big}) อยู่ได้ 1 คน ค่าเช่า x${E.MERGE_RENT}</p>` : '';
  const mergeRow = !t && s.phase !== 'over' ? E.mergeTargets(s, r.id).map(id => btn('merge:' + r.id + ':' + id, `${icon('hammer', 16)} ทุบผนังรวมกับห้อง ${id}<small>฿${fmt(E.MERGE_COST)} · ได้ห้องใหญ่ ค่าเช่า x${E.MERGE_RENT} · อยู่ได้ 1 คน</small>`, '', s.cash < E.MERGE_COST)).join('') : '';
  const actRow = (mv || ev) ? `<div class="room-actions ${mv && ev ? '' : 'one'}">${mv}${ev}</div>` : '';
  open(`<h2>ห้อง ${r.id}${t ? ' : ' + esc(t.name) + (t2 ? ' + ' + esc(t2.name) : '') : ''} ${gradeBadge(g)}</h2>${jitTip('roomTabs', `${rt.defenseHint || 'กันป่วน'} / ${rt.comfortHint || 'แต่งห้องเพิ่มค่าเช่า'}`)}${poorBox}${t ? `<p>${t.traits.join(', ')}<br>นิสัยลับ: ${p.known ? t.secret : '???'}<br>อารมณ์ ${p.mood}/100</p>${taleInfo(t.id)}${t2 ? (E.poorRoomWarning(s, t2.id, r) ? `<p class="warn">${esc(E.poorRoomWarning(s, t2.id, r).text)}</p>` : '') + `<p>${esc(t2.name)} (ย้ายมาอยู่ด้วย ค่าเช่า ฿0)<br>${t2.traits.join(', ')}<br>นิสัยลับ: ${E.info(s, t2.id).known ? t2.secret : '???'}<br>อารมณ์ ${E.info(s, t2.id).mood}/100</p>${taleInfo(t2.id)}` : ''}` : r.left ? '<p>ห้องว่าง: ' + esc(leftTxt(r)) + '</p>' : '<p>ห้องว่าง ยังไม่มีคนเช่า</p>'}${t && E.has(s, 'peephole_glass') && !p.known ? btn('peep:' + t.id, 'ส่องกระจก เฉลยนิสัยลับ<small>เพ่งเล็ง +4 วันละครั้ง</small>', '', s.peeped) : ''}${bigNote}${actRow}${mergeRow}<div class="tabs">${tabs.map(([k, ic, h]) => `<button class="tab ${k === roomTab ? 'on' : ''}" data-act="rtab:${r.id}:${k}"><span class="tab-ico">${icon(ic, 16)}${esc(h)}</span></button>`).join('')}</div>${body}`);
}
// ผลจริงในกติกา (ตรงกับ engine.js) แสดงใต้คำโปรยของแต่ละชิ้น
const FXT = { sound1: 'เสียงเข้าห้องนี้ลดครึ่ง', sound2: 'เสียงเข้าห้องนี้เป็นศูนย์', secondhand_ac: 'ค่าเช่า +ราว 70/วัน · ไฟตก 25% ทุกวัน อารมณ์ -6', luxury_room: 'ค่าเช่า +ราว 210/วัน · อารมณ์ +3 ทุกวัน', vent: 'กลิ่นเข้าห้องนี้เป็นศูนย์', steel_lock: 'เพ่งเล็งจากห้องนี้ลดครึ่ง · กันเจ้าหนี้มาเคาะ', ghost_ward: 'เรื่องลี้ลับเข้าห้องนี้เป็นศูนย์',
  floor_3: 'ได้ห้องเพิ่ม 3 ห้อง (301-303)', wing_1: 'ได้ห้องเพิ่ม 3 ห้อง (104-106)', wing_2: 'ได้ห้องเพิ่ม 3 ห้อง (204-206)', wing_3: 'ได้ห้องเพิ่ม 3 ห้อง (304-306)', wing_4: 'ได้ห้องเพิ่ม 3 ห้อง (405-407)', wing_5: 'ได้ห้องเพิ่ม 3 ห้อง (504-506)', floor_6: 'ได้ห้องชั้น 6 เพิ่ม 3 ห้อง (601-603) ค่าเช่าพื้นฐาน +15%', wing_6: 'ได้ห้องปีกชั้น 6 เพิ่ม 3 ห้อง (604-606) ค่าเช่าพื้นฐาน +15%', rooftop: 'ลดความอึดอัดคนแน่น 2 หน่วย · เพดานสงบติดตัวเพิ่มเป็น 6/คืน', rooftop_xmas_tree: 'เพ่งเล็งเย็นลงเพิ่ม +1 ทุกคืน', rooftop_cocoa_stall: 'เงิน +600 ทุกวัน · อารมณ์ลูกบ้านทั้งตึก +1 ทุกคืน', rooftop_stage_lights: 'โบนัสสงบอีเวนต์เทศกาล +50% · ช่วงกวดขัน เพ่งเล็ง +1/คืน', attic_404: 'ได้ห้อง 404 และมีแขกพิเศษมาเคาะ', floor_4: 'ได้ 2 ห้องปกติทันที · ห้อง 404 เปิดเองใน 1-2 คืน', floor_5: 'ได้ห้องชั้น 5 เพิ่ม 3 ห้อง (501-503)', cctv_hallway: 'เพ่งเล็ง -2 ทุกวัน', coin_washer: 'เงิน +400 ทุกวัน', parcel_booth: 'สงบ +3 ทุกวัน · ไม่มีเรื่องพัสดุหาย', guard_booth: 'สงบ +2 · เพ่งเล็ง -1 ทุกวัน', oracle_stall_upgrade: 'หมอดูอยู่ถาวร · เงิน +390 · เพ่งเล็ง -1 ทุกวัน',
  peephole_glass: 'ถามคนมาขอเช่าได้ +1 ข้อ · ส่องเฉลยลูกบ้านวันละห้อง (เพ่งเล็ง +4)', burner_account: 'ปั่นแล้วไม่เสียความสงบ · เพ่งเล็งจากการปั่นครึ่งเดียว', free_ghost_mode: 'แกล้งตายครั้งที่ 2 ของวันเป็นต้นไปไม่เสียความสงบ', overcharge_utilities: 'ค่าเช่าทั้งตึก +25% · เพ่งเล็ง +3 ทุกวัน', blame_shift_skill: 'ตอนค่ำ ลดเพ่งเล็ง 10 แลกสงบ -4 · พักใช้ 3 วัน' };
const g = (b) => `<svg viewBox="-3 -3 38 38" aria-hidden="true">${b}</svg>`, P = '#f4ecd8', K = '#6b4426';
const ICO = {
  sound1: g(`<rect x="5" y="4" width="22" height="24" rx="2" fill="#c9a86a"/><path d="M9 9h14M9 14h14M9 19h14M9 24h14" stroke="#8a6a3e" stroke-width="2"/>`),
  sound2: g(`<rect x="5" y="4" width="22" height="24" rx="2" fill="#7a5a3a"/><path d="M9 9h14M9 14h14M9 19h14M9 24h14" stroke="#c9a86a" stroke-width="2.5"/><path d="M4 4l24 24" stroke="#b33" stroke-width="3"/>`),
  secondhand_ac: g(`<rect x="3" y="8" width="26" height="12" rx="3" fill="${P}" stroke="${K}" stroke-width="2"/><path d="M7 16h18" stroke="${K}"/><path d="M16 21l-3 5h4l-2 4" stroke="#e8a317" stroke-width="2" fill="none"/>`),
  luxury_room: g(`<path d="M4 26V14h24v12M6 14v-4h20v4" fill="#c8553d" stroke="${K}" stroke-width="2"/><path d="M9 6l3 3 4-5 4 5 3-3" stroke="#e8b54a" stroke-width="2" fill="none"/>`),
  vent: g(`<circle cx="16" cy="16" r="12" fill="${P}" stroke="${K}" stroke-width="2"/><path d="M16 16c0-6 6-6 6-2M16 16c6 0 6 6 2 6M16 16c0 6-6 6-6 2M16 16c-6 0-6-6-2-6" stroke="${K}" stroke-width="2" fill="none"/>`),
  steel_lock: g(`<path d="M10 14v-4a6 6 0 0 1 12 0v4" stroke="${K}" stroke-width="3" fill="none"/><rect x="7" y="14" width="18" height="14" rx="2" fill="#8d8d8d" stroke="${K}" stroke-width="2"/><circle cx="16" cy="21" r="2" fill="${K}"/>`),
  ghost_ward: g(`<rect x="9" y="3" width="14" height="26" fill="#e8c547" stroke="#b33" stroke-width="2"/><path d="M12 9h8M16 7v14M12 15l8 4M12 19l8-4" stroke="#b33" stroke-width="1.6"/>`),
  floor_3: g(`<path d="M5 28V12l11-8 11 8v16z" fill="${P}" stroke="${K}" stroke-width="2"/><path d="M5 18h22" stroke="${K}"/><path d="M16 8v8M12 12h8" stroke="#2f7a6a" stroke-width="3"/>`),
  floor_4: g(`<path d="M5 28V10l11-7 11 7v18z" fill="${P}" stroke="${K}" stroke-width="2"/><path d="M5 16h22M5 22h22" stroke="${K}"/><path d="M16 7v7M12 10h8" stroke="#6d4e87" stroke-width="3"/>`),
  floor_5: g(`<path d="M5 28V8l11-6 11 6v20z" fill="${P}" stroke="${K}" stroke-width="2"/><path d="M5 14h22M5 20h22" stroke="${K}"/><path d="M16 5v6M13 8h6" stroke="#c99a3b" stroke-width="3"/>`),
  floor_6: g(`<path d="M5 28V7l11-5 11 5v21z" fill="${P}" stroke="${K}" stroke-width="2"/><path d="M5 13h22M5 18h22M5 23h22" stroke="${K}"/><path d="M16 4v6M13 7h6" stroke="#8b2626" stroke-width="3"/>`),
  wing_6: g(`<rect x="4" y="8" width="24" height="20" fill="${P}" stroke="${K}" stroke-width="2"/><path d="M12 8v20M20 8v20M4 18h24" stroke="${K}"/><path d="M16 3v5M13 5h6" stroke="#8b2626" stroke-width="2.5"/>`),
  rooftop: g(`<path d="M4 26V14h24v12z" fill="${P}" stroke="${K}" stroke-width="2"/><path d="M3 14h26M7 14V9M16 14V9M25 14V9M7 10h18" stroke="${K}" stroke-width="2"/><circle cx="16" cy="5" r="2.5" fill="#c99a3b"/>`),
  rooftop_xmas_tree: g(`<path d="M16 4l9 10h-4l6 9H5l6-9H7z" fill="#4a6b5d" stroke="${K}" stroke-width="2"/><rect x="14" y="23" width="4" height="5" fill="#6b4426"/><circle cx="16" cy="4" r="2.2" fill="#e8b54a"/>`),
  rooftop_cocoa_stall: g(`<path d="M6 14h16v10a4 4 0 0 1-4 4h-8a4 4 0 0 1-4-4z" fill="#8b2626" stroke="${K}" stroke-width="2"/><path d="M22 16h3a3 3 0 0 1 0 6h-3" fill="none" stroke="${K}" stroke-width="2"/><path d="M11 10q2-3 0-5M16 10q2-3 0-5" fill="none" stroke="#c99a3b" stroke-width="2" stroke-linecap="round"/>`),
  rooftop_stage_lights: g(`<path d="M4 8q12 6 24 0" fill="none" stroke="${K}" stroke-width="2"/><circle cx="8" cy="11" r="3" fill="#e8b54a" stroke="${K}" stroke-width="1.5"/><circle cx="16" cy="13" r="3" fill="#8b2626" stroke="${K}" stroke-width="1.5"/><circle cx="24" cy="11" r="3" fill="#4a6b5d" stroke="${K}" stroke-width="1.5"/><path d="M5 26h22" stroke="${K}" stroke-width="3"/>`),
  attic_404: g(`<path d="M4 18L16 5l12 13z" fill="#7a5a3a" stroke="${K}" stroke-width="2"/><rect x="12" y="12" width="8" height="6" fill="#ffe9a6"/><path d="M8 28c0-6 3-9 8-9s8 3 8 9l-3-2-2 2-3-2-3 2-2-2z" fill="${P}" stroke="${K}" stroke-width="1.5"/>`),
  cctv_hallway: g(`<path d="M4 10l18-4 3 8-18 4z" fill="${P}" stroke="${K}" stroke-width="2"/><circle cx="21" cy="11" r="2" fill="#b33"/><path d="M12 17l2 9h-6" stroke="${K}" stroke-width="2" fill="none"/>`),
  coin_washer: g(`<rect x="5" y="3" width="22" height="26" rx="3" fill="${P}" stroke="${K}" stroke-width="2"/><circle cx="16" cy="18" r="7" fill="#8fc4d6" stroke="${K}" stroke-width="2"/><circle cx="21" cy="7" r="2.5" fill="#e8b54a"/>`),
  parcel_booth: g(`<path d="M4 11l12-6 12 6v14l-12 6-12-6z" fill="#c9a86a" stroke="${K}" stroke-width="2"/><path d="M4 11l12 6 12-6M16 17v14" stroke="${K}" stroke-width="2" fill="none"/>`),
  guard_booth: g(`<rect x="6" y="10" width="20" height="18" rx="2" fill="${P}" stroke="${K}" stroke-width="2"/><path d="M4 10h24l-2-5H6z" fill="#2f7a6a" stroke="${K}" stroke-width="2"/><rect x="10" y="14" width="12" height="7" fill="#bfe1f0" stroke="${K}" stroke-width="1.5"/>`),
  oracle_stall_upgrade: g(`<path d="M5 28V14q11-10 22 0v14" fill="#c8553d" stroke="#e8b54a" stroke-width="2"/><circle cx="16" cy="21" r="5" fill="#bfe1f0" stroke="${K}" stroke-width="1.5"/><path d="M9 28h14" stroke="${K}" stroke-width="3"/>`),
  peephole_glass: g(`<path d="M2 16q14-12 28 0q-14 12-28 0z" fill="${P}" stroke="${K}" stroke-width="2"/><circle cx="16" cy="16" r="5" fill="#2f7a6a"/><circle cx="16" cy="16" r="2" fill="${K}"/>`),
  burner_account: g(`<rect x="9" y="3" width="14" height="26" rx="3" fill="${K}"/><rect x="11" y="7" width="10" height="16" fill="#9ad48a"/><path d="M13 13h6M13 17h4" stroke="${K}" stroke-width="1.5"/><path d="M24 8l4-3" stroke="#b33" stroke-width="2"/>`),
  free_ghost_mode: g(`<rect x="5" y="5" width="22" height="16" rx="4" fill="${P}" stroke="${K}" stroke-width="2"/><path d="M10 21l-2 6 7-6" fill="${P}" stroke="${K}" stroke-width="2"/><text x="16" y="17" font-size="9" text-anchor="middle" fill="${K}">zZ</text>`),
  overcharge_utilities: g(`<rect x="7" y="3" width="18" height="26" fill="${P}" stroke="${K}" stroke-width="2"/><path d="M11 9h10M11 13h10M11 17h6" stroke="${K}"/><text x="16" y="27" font-size="9" text-anchor="middle" fill="#b33" font-weight="700">฿฿</text>`),
  blame_shift_skill: g(`<path d="M4 16h16" stroke="${K}" stroke-width="4"/><path d="M18 9l9 7-9 7z" fill="#b33"/><circle cx="7" cy="9" r="3" fill="${P}" stroke="${K}" stroke-width="1.5"/>`) };
// ก่อน/หลังซื้อ: ลองใส่ของในสำเนาเซฟ แล้วเทียบตัวเลขที่เปลี่ยนจริงของห้องนี้
const n1 = v => +(+v).toFixed(1);
function ba(r, uid) {
  if (r.upgrades.includes(uid) || s.phase === 'over') return '';
  const c = structuredClone(s), cr = c.rooms.find(x => x.id === r.id), t = E.T[r.tenantId], out = [];
  cr.upgrades.push(uid);
  const a = E.received(s, r.id), b = E.received(c, r.id), sent = g => { const o = {}; for (const w of E.waves(g)) if (w.from === r.id) o[w.type] = (o[w.type] || 0) + w.level; return o; }, sa = sent(s), sb = sent(c);
  for (const k of ['noise', 'smell', 'weird']) {
    if (n1(a[k]) !== n1(b[k])) out.push(CH[k] + 'เข้า ' + n1(a[k]) + ' → ' + n1(b[k]));
    if (n1(sa[k] || 0) !== n1(sb[k] || 0)) out.push(CH[k] + 'ออก ' + n1(sa[k] || 0) + ' → ' + n1(sb[k] || 0));
  }
  if (t) { const x = E.rentOf(s, t.id), y = E.rentOf(c, t.id); if (x !== y) out.push('ค่าเช่า ฿' + fmt(x) + ' → ฿' + fmt(y)); }
  if (t && uid === 'steel_lock' && t.heat > 0) out.push('เพ่งเล็งต่อวัน ' + t.heat + ' → ' + n1(t.heat / 2));
  return out.length ? '<em class="ba">ก่อน → หลัง: ' + out.join(' · ') + '</em>' : '';
}
// ของส่วนกลาง: ค่าเช่ารวมต่อวันก่อน/หลัง (เช่น ขูดค่าน้ำไฟ)
function baB(uid) {
  if (E.has(s, uid) || s.phase === 'over') return '';
  const c = structuredClone(s); c.building.push(uid);
  const sum = g => E.active(g).reduce((v, r) => v + E.rentOf(g, r.tenantId), 0), x = sum(s), y = sum(c);
  return x !== y ? '<em class="ba">ก่อน → หลัง: ค่าเช่ารวม ฿' + fmt(x) + ' → ฿' + fmt(y) + '/วัน</em>' : '';
}
// ปุ่มของหนึ่งชิ้น: รูปเล็ก ชื่อ ราคา คำโปรย ผลจริง ก่อน/หลัง และตราติดตั้งแล้ว
function upg(act, u, got, lock, off, extra = '', thumbHtml = '') {
  const st = got ? '<b class="done">ติดตั้งแล้ว</b>' : lock ? `<small>ต้องมี${E.U[lock].name}ก่อน</small>` : `<b class="price">฿${fmt(u.cost)}</b>`;
  return `<button class="upg ${got ? 'has' : ''}" data-act="${act}" ${off || got || lock ? 'disabled' : ''}><i>${thumbHtml || ICO[u.id] || furnPreview(u.id)}</i><span><strong>${u.name}</strong>${st}<small>${esc(u.desc)}</small>${FXT[u.id] ? `<em>${FXT[u.id]}</em>` : ''}${got || lock ? '' : extra}</span></button>`;
}
let shopTab = 'building';
function shopDlg() {
  const tabs = [['building', 'ต่อเติมตึก'], ['perk', 'อุปกรณ์สายเสือก']];
  const list = Object.values(E.U).filter(u => u.cat === shopTab && !u.legacy).map(u => { const bc = E.buildCost(s, u.id); return upg('buyb:' + u.id, { ...u, cost: bc }, E.has(s, u.id), u.requires && !E.has(s, u.requires) ? u.requires : null, s.phase === 'over' || s.cash < bc, (bc < u.cost ? `<em class="ba">วิศวกรโบ๊ทลดให้ จากเดิม ฿${fmt(u.cost)}</em>` : '') + baB(u.id)) + (u.id === 'overcharge_utilities' && E.has(s, 'overcharge_utilities') ? btn('stopoc', 'เลิกขูดค่าน้ำไฟ (หยุดเพ่งเล็ง +3/คืน)', 'q', s.phase === 'over') : ''); }).join('');
  open(`<h2>${shopTab === 'perk' ? 'อุปกรณ์สายเสือก' : 'ต่อเติมตึก'}</h2><div class="tabs">${tabs.map(([k, h]) => `<button class="tab ${k === shopTab ? 'on' : ''}" data-act="tab:${k}">${h}</button>`).join('')}</div><p class="hint">อัปเกรดห้อง: แตะที่ห้องในตึก</p>${list}`);
}
function oracleDlg() {
  if (!E.oracleOpen(s)) return open(`<h2>โต๊ะหมอดูว่างเปล่า</h2><p>อาจารย์ไปเปิดสาขาอื่นแล้ว สร้าง “${E.U.oracle_stall_upgrade.name}” ในเมนูต่อเติม แล้วอาจารย์จะกลับมาประจำข้างหอ</p>${poLink}`);
  const no = s.phase !== 'morning' || s.oracleUsed;
  open(`<h2>ตำหนักแก้กรรม สาขาข้างหอ</h2><p>${no ? 'พลังหมดแล้วน้องเจ้าของหอ พรุ่งนี้เช้ามาใหม่' : 'น้องเจ้าของหอ หน้าแบบนี้ห้องข้างๆ ต้องมีเรื่องแน่'}</p>${s.applicants.map(id => btn('peek:' + id, `ส่อง${nm(id)} ฿${E.B.oracle.peek}`, '', no || s.cash < E.B.oracle.peek)).join('')}${Object.entries(E.B.charms).map(([id, c]) => btn('charm:' + id, `${c.name} ฿${E.B.oracle.charm}<small>${c.desc}</small>`, '', no || s.cash < E.B.oracle.charm)).join('')}${poLink}`);
}
function seen() { try { return new Set(JSON.parse(localStorage.getItem(AKEY)) || []); } catch { return new Set(); } }
function markSeen() { const a = seen(), n = a.size; Object.keys(s.people).filter(known).forEach(id => a.add(id)); if (a.size > n) try { localStorage.setItem(AKEY, JSON.stringify([...a])); } catch {} }
function almanacDlg() {
  const a = seen(), en = E.arc.almanacEntries, all = Object.keys(en), ids = [...all.filter(i => a.has(i) && E.T[i]), ...all.filter(i => !(a.has(i) && E.T[i]))];
  open(`<h2>ทำเนียบลูกบ้าน <small>${ids.filter(i => a.has(i)).length}/${ids.length}</small></h2><div class="alm">${ids.map(id => { const t = E.T[id], k = a.has(id) && t, kn = s && t && s.people?.[id]?.known, cross = t?.origin === 'cross_paper_oracle'; return `<div class="ae ${k ? '' : 'lock'}"><span class="face">${k ? portrait(id) : '?'}</span><div><b>${k ? esc(t.name) : '???'}${cross ? `<span class="cross-tag" title="แขกจากตำหนักใหญ่">${icon('cross_badge', 14)}ตำหนักใหญ่</span>` : ''}</b><p>${k ? esc(en[id].th) + (kn ? '<br><small>นิสัยลับ: ' + esc(t.secret) + '</small>' : '') : 'ยังไม่เคยเข้าพัก'}</p></div></div>`; }).join('')}</div>`);
}
const reportTitle = () => E.reportTitle(s)?.title.th || 'เจ้าของหอ';
// แปลง SVG เป็น PNG 1080x1920 แล้วแชร์ ถ้าแชร์ไม่ได้ก็ดาวน์โหลด
async function sharePng(svg, name) {
  try {
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })), img = new Image();
    await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; });
    const c = document.createElement('canvas'); c.width = 1080; c.height = 1920; c.getContext('2d').drawImage(img, 0, 0, 1080, 1920); URL.revokeObjectURL(url);
    const blob = await new Promise(r => c.toBlob(r, 'image/png')), file = new File([blob], name, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: 'หอนี้มีเรื่อง' }); return blob; } catch (e) { if (e.name === 'AbortError') return blob; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('บันทึกรูปแล้ว'); return blob;
  } catch (e) { console.error(e); toast('ทำรูปไม่สำเร็จ'); }
}
function reportCard() {
  const k = { win: 'victory_28', debt: 'gameover_bank', police: 'gameover_police', bankrupt: 'gameover_bankrupt' }[s.result] || 'gameover_bank';
  return reportCard42SVG({ dormName: s.dormName, titleBadge: s.result === 'win' ? reportTitle() : 'เจ้าของหอที่ไปไม่รอด', lost: s.result !== 'win', endingLabel: E.arc.endings[k].title.th, pos404: s.pos404, rooms: s.rooms.map(r => ({ code: r.id, name: r.tenantId ? E.T[r.tenantId].name : '', occupied: !!r.tenantId, built: E.isOpen(s, r.id), grade: E.roomGrade(r) })), unbuiltRooms: s.rooms.filter(r => !E.isOpen(s, r.id)).map(r => r.id), cash: s.cash, peace: s.peace, heat: s.heat, combosCount: s.stats.combos.length, fineCount: s.stats.fines, days: s.day, tampered });
}
window.rrCards = { report: () => reportCard(), png: sharePng };
// ยืนยันก่อนจ่ายเงินซื้อทุกอย่าง: บอกราคา เงินก่อน/หลัง เตือนถ้าเหลือไม่พอค่าน้ำไฟรอบหน้า
function confirmDlg(kind, name, price, ok, back) {
  const C = E.UL?.confirm || {}, K = C.kinds?.[kind] || {}, after = s.cash - price, short = price - s.cash;
  const body = uf(C.body || '{name} ราคา ฿{price}\nเงินตอนนี้ ฿{before} → เหลือ ฿{after}', { name, price, before: s.cash, after: Math.max(0, after) });
  const warn = short > 0 ? uf(C.noMoney || 'เงินไม่พอ ขาดอีก ฿{short}', { short }) : !s.tutorial && after < E.utilDue(s) ? uf(C.lowAfter || 'ซื้อแล้วเหลือ ฿{after} อาจไม่พอค่าน้ำค่าไฟ', { after }) : '';
  open(`<h2>${esc(K.title || C.title || 'ยืนยันการซื้อ')}</h2><p>${esc(body).replace(/\n/g, '<br>')}</p>${K.hint ? `<p class="hint">${esc(K.hint)}</p>` : ''}${warn ? `<p class="warn">${esc(warn)}</p>` : ''}${btn(ok, esc(C.ok || 'ซื้อเลย'), 'go', short > 0)}${btn(back, esc(C.back || 'ขอคิดก่อน'))}`, 'ปิด');
}
const bad = r => { if (!r.ok) { sfx('bad'); toast(r.error); return true; } };
// คืน 1 = ไม่ต้องวาดจอใหม่
const H = {
  new() { if (held && !s) return H.sure('cover');
    tampered = false; cam = null; placing = null; lastTut = ''; near = null; shown404Day = -1; lastCaseKey = ''; spotSkipOracle = false; s = $('#tut').checked ? E.newTutorial($('#nm').value) : E.newGame($('#nm').value); if (!s.tutorial) toast('กด "ให้เช่า" แล้วเลือกห้องว่าง'); },
  skiptut() { tampered = false; deskOpen = true; fresh = placing = null; cam = null; lastTut = ''; near = null; shown404Day = -1; lastCaseKey = ''; s = E.newGame(s.dormName); amb('tutSkip'); toast(`เฮียชัยกลับบ้านแล้ว หอนี้ให้คุณลองดูแล ${E.B.days} วัน เริ่มวันที่ 1`); },
  real() { tampered = false; deskOpen = true; placing = null; cam = null; lastTut = ''; near = null; shown404Day = -1; lastCaseKey = ''; s = E.newGame(s.dormName); amb('tutDone'); toast(`วันที่ 1 ของจริง รอดครบ ${E.B.days} วัน เฮียชัยโอนโฉนดให้`); },
  set() { setDlg(); return 1; }, coffee() { open('<h2>ค่ากาแฟผู้พัฒนา</h2><img class="qr" src="' + QR + '" alt="QR พร้อมเพย์ ค่ากาแฟผู้พัฒนา" width="220" height="220"><p>สแกนจ่ายด้วยแอปธนาคารไหนก็ได้ ใส่เท่าไหร่ก็ได้ เล่นฟรีทั้งเกม ไม่เลี้ยงก็เล่นต่อได้เหมือนเดิม</p>'); return 1; },
  mute() { cycleAudioMode(); setDlg(); return 1; },
  xmas() { xmasMode = !xmasMode; try { localStorage.setItem(XMAS_KEY, xmasMode ? '1' : '0'); } catch {} syncXmas(); if (s) render(); setDlg(); return 1; },
  bug() { bugDlg(); return 1; },
  copybug() {
    const box = $('#bugbox'), txt = box ? box.value : bugReportText();
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(txt).then(() => toast('คัดลอกข้อมูลแจ้งบั๊กแล้ว')).catch(() => { if (box) { box.select(); document.execCommand('copy'); } toast('คัดลอกข้อมูลแจ้งบั๊กแล้ว'); });
    else { if (box) { box.select(); try { document.execCommand('copy'); } catch {} } toast('คัดลอกข้อมูลแจ้งบั๊กแล้ว'); }
    return 1;
  },
  zoomin() { return zoomOverview ? this.zoom() : 1; },
  zoomout() { return zoomOverview ? 1 : this.zoom(); },
  zoom() {
    const at = anchor(); if (!at) return 1;
    zoomFrom = { ...at, all: Object.fromEntries([...document.querySelectorAll('.view .room')].map(e => [e.dataset.act.slice(5), mid(e)])) };
    if (!zoomOverview) near = { id: at.id, dx: at.dx, dy: at.dy };
    zoomOverview = !zoomOverview; aim = null;
    try { localStorage.setItem(ZOOM_KEY, zoomOverview ? 'out' : 'in'); } catch {}
    markTip('zoom5Floors'); sfx(zoomOverview ? 'zoomOut' : 'zoomIn');
    requestAnimationFrame(() => { if (!dlg.open) $('.zoom-pm button')?.focus({ preventScroll: true }); });
  },
  tip(k) { markTip(k); if (dlg.open) { const openRoom = $('.dl h2')?.textContent?.match(/ห้อง (\d+)/)?.[1]; if (openRoom) roomDlg(E.room(s, openRoom)); } },
  spotdone() { markSpotDone(); document.querySelectorAll('.spot-scrim,.spot-card').forEach(e => e.remove()); document.querySelectorAll('.spot-hi').forEach(e => e.classList.remove('spot-hi')); return 1; },
  spotgo(step) {
    const n = +step;
    document.querySelectorAll('.spot-scrim,.spot-card').forEach(e => e.remove());
    document.querySelectorAll('.spot-hi').forEach(e => e.classList.remove('spot-hi'));
    if (n === 0) { spotSkipOracle = true; oracleDlg(); return 1; }
    if (n === 1) { if (!placing && s.applicants.length) { placing = s.applicants[0]; aim = freeRooms()[0]; sfx('paper'); } return; }
    if (n === 2) { if (s.phase === 'morning') return H.eve(); chatOpen = popped = true; sfx('chat'); return; }
  },
  export() {
    const g = s || held; if (!g) { toast('ยังไม่มีเซฟให้คัดลอก'); return 1; }
    const code = exportSaveCode(g, { almanac: [...seen()], postcards: cards(), tampered });
    open(`<h2>คัดลอกรหัส / บันทึกไฟล์เซฟ</h2><p>รหัสแบบสั้น (RR2.) รวมเซฟเกม สมุดลูกบ้าน และโปสการ์ด · ส่งผ่านแชตหรือบันทึกเป็นไฟล์ไว้ย้ายแอป/ย้ายเครื่องได้</p><textarea id="savecode" class="save-box" readonly rows="4" aria-label="รหัสเซฟสำหรับคัดลอก">${esc(code)}</textarea><div class="save-acts">${btn('copycode', 'คัดลอกรหัสเซฟ', 'go')}${btn('savefile', 'บันทึกเป็นไฟล์เซฟ', 'q')}</div>`);
    copySaveBox(code);
    return 1;
  },
  copycode() { const box = $('#savecode'); if (box) copySaveBox(box.value); return 1; },
  savefile() {
    const g = s || held;
    const code = $('#savecode')?.value || (g ? exportSaveCode(g, { almanac: [...seen()], postcards: cards(), tampered }) : '');
    if (!code) { toast('ยังไม่มีเซฟให้บันทึก'); return 1; }
    try {
      const name = `nosy-landlord-day${g?.day || 1}.rrsave.txt`;
      const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = name; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      toast('บันทึกไฟล์เซฟแล้ว นำไปโหลดในแอปหรือเครื่องใหม่ได้เลย');
    } catch {
      toast('บันทึกไฟล์ไม่สำเร็จ ลองกดคัดลอกรหัสเซฟแทน');
    }
    return 1;
  },
  import() {
    pendingImport = null;
    open(`<h2>นำเข้าเซฟ</h2><p>วางรหัสเซฟจากเครื่องเดิม (รองรับทั้ง RR2. และ RR1. เดิม) หรือเลือกไฟล์เซฟที่บันทึกไว้</p><textarea id="impcode" class="save-box" rows="4" placeholder="วางรหัสเซฟ RR2.... หรือ RR1.... ที่นี่" aria-label="ช่องวางรหัสเซฟ" spellcheck="false" autocomplete="off"></textarea><p id="imperr" class="warn" hidden></p><input id="impfile" type="file" accept=".txt,.rrsave,text/plain" hidden><div class="save-acts">${btn('tryimport', 'ตรวจสอบและนำเข้า', 'go')}${btn('loadfile', 'โหลดจากไฟล์เซฟ', 'q')}</div>`);
    const inp = $('#impfile');
    if (inp) {
      inp.addEventListener('change', () => {
        const file = inp.files?.[0];
        inp.value = '';
        if (!file) return;
        const fail = () => { const err = $('#imperr'); if (err) { err.textContent = IMPORT_ERROR; err.hidden = false; } toast(IMPORT_ERROR); };
        if (file.size > 512 * 1024) { fail(); return; }
        const apply = text => { const box = $('#impcode'); if (box) box.value = String(text || '').trim(); H.tryimport(); };
        if (typeof file.text === 'function') {
          file.text().then(apply).catch(fail);
        } else {
          const fr = new FileReader();
          fr.onload = () => apply(fr.result);
          fr.onerror = fail;
          fr.readAsText(file, 'utf-8');
        }
      });
    }
    return 1;
  },
  loadfile() { const inp = $('#impfile'); if (inp) inp.click(); return 1; },
  tryimport() {
    const res = importSaveCode($('#impcode')?.value || '', E);
    if (!res.ok) { const err = $('#imperr'); if (err) { err.textContent = res.error; err.hidden = false; } toast(res.error); return 1; }
    pendingImport = res;
    const cur = s || held;
    open(`<h2>ยืนยันนำเข้าเซฟ?</h2><p>หอ <b>${esc(res.state.dormName)}</b> · ${dayTxt(res.state, 'วันที่ ')} · เงิน ฿${fmt(res.state.cash)}</p>${cur ? `<p class="warn">เซฟเดิมในเครื่องนี้ (${esc(cur.dormName)} · ${dayTxt(cur, 'วันที่ ')}) จะถูกทับทันที</p>` : ''}${res.tampered ? `<p class="hint">หมายเหตุ: เซฟนี้มีสถานะ "${TAMPER_BADGE}"</p>` : ''}${btn('okimport', 'ยืนยัน นำเข้าและเปิดเล่น', 'go')}${btn('import', 'ย้อนกลับ')}`);
    return 1;
  },
  okimport() {
    if (!pendingImport) return 1;
    const res = pendingImport; pendingImport = null;
    s = held = res.state; tampered = !!res.tampered;
    cam = null; placing = null; lastTut = ''; chatOpen = s.phase === 'evening'; deskOpen = true;
    try {
      if (res.almanac.length) localStorage.setItem(AKEY, JSON.stringify([...new Set([...seen(), ...res.almanac])]));
      if (res.postcards.length) localStorage.setItem(PKEY, JSON.stringify([...new Set([...cards(), ...res.postcards])]));
    } catch {}
    dlg.close();
    toast('นำเข้าเซฟหอ ' + s.dormName + ' เรียบร้อย');
  },
  wipe(k) { if (k === 'cover') { dlg.close(); held = null; tampered = false; try { localStorage.removeItem(KEY); } catch {} return H.new(); }
    if (k !== 'ask') { dlg.close(); held = null; tampered = false; cam = placing = null; lastTut = ''; s = k === 'tut' ? E.newTutorial(s.dormName) : E.newGame(s.dormName); try { localStorage.removeItem(KEY); } catch {} return; } return 1; },
  // หน้ายืนยันลบเซฟ ใช้ร่วมกันทั้งเมนูตั้งค่าและปุ่มลงหลักปักหอบนหน้าปก
  sure(k) { const g = s || held; open(`<h2>${k === 'tut' ? 'เล่นบทสอนอีกครั้ง' : 'เริ่มเกมใหม่'}</h2><p>เซฟหอ ${esc(g.dormName)} ${dayTxt(g, 'วันที่ ')} จะถูกลบ เล่นต่อจากเดิมไม่ได้อีก</p>${btn('wipe:' + k, 'ยืนยัน ลบเซฟแล้วเริ่ม', 'stir')}${k === 'cover' ? btn('shut', 'ไม่ลบ กลับ') : btn('set', 'ไม่ลบ กลับไปตั้งค่า')}`); return 1; }, shut() { dlg.close(); return 1; }, cont() { s = held; },
  title() { s = held = null; tampered = false; try { localStorage.removeItem(KEY); } catch {} },
  savehelp() {
    const hasSave = !!(s || held);
    open(`<h2>วิธีเซฟและย้ายเครื่อง</h2><img class="save-guide-img" src="${CV}save_guide.svg" alt="ภาพ 3 ขั้นตอน: เล่นต่อเครื่องเดิม เซฟอัตโนมัติ; ย้ายเครื่อง คัดลอกรหัสหรือบันทึกไฟล์; เครื่องใหม่ นำเข้ารหัสหรือไฟล์"><p class="warn save-guide-warn">ก่อนนำเข้า: เซฟใหม่จะเขียนทับเซฟในเครื่องนี้</p><div class="save-acts">${btn('export', 'คัดลอกรหัส / บันทึกไฟล์เซฟ', 'go', !hasSave)}${btn('import', 'นำเข้าเซฟจากเครื่องอื่น', 'q')}</div>`, 'ปิด', 'save-guide');
    return 1;
  },
  help() { open(`<h2>วิธีเล่น</h2><p><b>เป้าหมาย:</b> อยู่รอดครบ ${E.B.days} วัน (${Math.round(E.B.days / 7)} สัปดาห์) เฮียชัยโอนโฉนดตึกให้ทันที<br><b>เช้า:</b> สัมภาษณ์ผู้สมัคร ส่องหมอดู จัดลงห้อง แต่งเฟอร์นิเจอร์ 4 ช่อง หรือย้าย/สลับห้อง<br><b>ค่ำ:</b> เคลียร์เรื่องในกลุ่มไลน์ รับมือแขกหน้าหอ และจ่ายบิลซ่อม<br><b>ตึก 5 ชั้น & ชั้นรับรอง:</b> กด "ต่อเติม" เพื่อเปิดชั้น 3–5 (สูงสุด 30 ห้องรวม 404), ซื้อเครื่องซักผ้า/ตู้พัสดุ/ป้อมยาม และกดปุ่มซูมมุมขวาบนดูทั้งตึกได้ตั้งแต่วันแรก<br><b>แต่งห้อง & ย้ายห้อง:</b> แตะห้องเพื่อแยกซื้อ "กันป่วน" หรือ "แต่งห้อง" (ซื้อทับขายของเก่าคืน 50%) ถ้าห้องดูจนเกินไป ลูกบ้านสายหรูจะบ่นและขู่ย้ายออก<br><b>ค่าน้ำค่าไฟทุก 7 วัน:</b> หักอัตโนมัติตอนนอน เงินไม่พอโดนตัดไฟ/น้ำจนกว่าจะจ่ายค้าง + ค่าต่อ<br><b>แพ้เมื่อ:</b> เพ่งเล็งเต็ม 100 โดนตำรวจปิดหอ (ความสงบ 0 ลูกบ้านอารมณ์แย่สุดย้ายออกทุกคืน)</p><p class="hint">ตั้งค่า: ปรับเสียงได้ 3 จังหวะ · ย้ายเซฟด้วยรหัส RR2. หรือไฟล์เซฟ (รองรับรหัส RR1. เดิม)</p>`); return 1; },
  alm() { almanacDlg(); return 1; }, desk() { deskOpen = !deskOpen; sfx('paper'); }, deskhide() { deskOpen = false; }, money() { open(`<h2>เงินในหอ ฿${fmt(s.cash)}</h2><p>${moneyNote()}</p>`); return 1; }, report() { sfx('stamp'); sharePng(reportCard(), 'nosy-landlord-report.png'); return 1; },
  close() { dlg.close(); return 1; }, reload() { if (s) store.set(); location.reload(); return 1; },
  place(id) { placing = placing === id ? null : id; if (placing) { aim = freeRooms()[0]; sfx('paper'); } },
  ask(id, q) { if (!bad(E.ask(s, id, +q))) sfx('paper'); },
  room(id) {
    if (id === '404' && !E.isOpen(s, '404')) { sfx('bad'); toast('ห้อง 404 ปิดตายอยู่ รอคืนอาถรรพ์ชั้น 4'); return 1; }
    if (placing) {
      const warn = E.poorRoomWarning(s, placing, id);
      if (warn) {
        sfx('bad');
        const pw = E.TL?.systemHints?.poorRoomWarning || {};
        const actTxt = pw.warningAction || 'แต่งเพิ่ม หรือย้ายไปห้องหรูภายหลัง';
        const tipHtml = jitTip('poorRoomWarning', actTxt);
        open(`<h2>${esc(pw.warningTitle || 'เตือน: ห้องดูจนไป')}</h2><p>${esc(warn.text)}</p>${tipHtml || `<p class="hint">${esc(actTxt)}</p>`}${btn(`okplace:${placing}:${id}`, 'รับเข้าห้องนี้เลย', 'go')}`, 'เปลี่ยนห้องอื่น');
        return 1;
      }
      const x = E.accept(s, placing, id); if (!bad(x)) { placing = null; aim = id; sfx('door'); }
    } else {
      if (s.rooms.find(r => r.id === id)?.tenantId) amb('listen', panOf(id));
      roomDlg(E.room(s, id)); return 1;
    }
  },
  okplace(tid, id) {
    dlg.close();
    const x = E.accept(s, tid, id);
    if (!bad(x)) { placing = null; aim = id; sfx('door'); if (x.warning) { setTimeout(() => sfx('bad'), 140); toast(x.warning.text); } }
  },
  move(r) { moveDlg(E.room(s, r)); return 1; },
  cohab(rid) {
    const o = E.cohabOffers(s).find(x => x.rid === rid); if (!o) { toast('คู่นี้ยังย้ายมาอยู่ด้วยกันไม่ได้'); return 1; }
    const h = E.T[o.host], m = E.T[o.mover];
    open(`<h2>ให้ ${esc(m.name)} ย้ายไปห้อง ${o.hostRoom}?</h2><p>ห้อง ${o.hostRoom} (${esc(h.name)}) จ่ายปกติ <b>฿${fmt(o.hostRent)}/วัน</b><br>${esc(m.name)} ย้ายมาอยู่ด้วย จ่าย <b>฿0</b> (เสียค่าเช่า <b>-฿${fmt(o.moverRent)}/วัน</b>)<br>ห้อง ${o.moverRoom} ว่าง <b>1 ห้อง</b> ให้คนใหม่มาเช่าได้<br>ค่าย้าย <b>฿0</b> เงินตอนนี้ ฿${fmt(s.cash)} ไม่เปลี่ยน</p><p class="hint">เสียง กลิ่น ความแปลก และเพ่งเล็งของสองคนรวมอยู่ห้องเดียว · ถ้าคนหนึ่งออก อีกคนออกตาม ย้ายแล้วแยกกันอยู่ไม่ได้</p>${o.warning ? `<p class="warn">${esc(o.warning.text)}</p>` : ''}${btn('okcohab:' + rid, 'ยืนยัน ย้ายมาอยู่ด้วยกัน', 'go')}${btn('close', 'ยังไม่ย้าย', 'mini')}`);
    return 1;
  },
  okcohab(rid) { const x = E.cohabMove(s, rid); if (bad(x)) return 1; dlg.close(); sfx('move'); toast(`${E.T[x.mover].name} ย้ายมาอยู่ห้อง ${x.hostRoom}  ห้อง ${x.freed} ว่างแล้ว`); },
  okmove(fromId, toId) {
    const x = E.moveTenant(s, fromId, toId);
    if (bad(x)) return 1;
    dlg.close();
    sfx(x.mode === 'swap' ? 'swap' : 'move');
    toast(x.mode === 'swap' ? `สลับห้อง ${fromId}↔${toId} เรียบร้อย (-฿${fmt(x.cost)})` : `ย้ายไปห้อง ${toId} เรียบร้อย (-฿${fmt(x.cost)})`);
  },
  merge(a, b) { const rf = E.mergeRefund(s, a, b); confirmDlg('room', 'ทุบผนังรวมห้อง ' + a + ' กับ ' + b + ' (ทุบแล้วแยกคืนไม่ได้)' + (rf ? ' · ของในห้องขวาขายคืน 50% ได้ ฿' + fmt(rf) : ''), E.MERGE_COST, 'okmerge:' + a + ':' + b, 'rdlg:' + a); return 1; },
  okmerge(a, b) { const x = E.mergeRooms(s, a, b); if (!bad(x)) { sfx('cash'); roomDlg(E.room(s, x.host)); toast('ทุบผนังแล้ว ห้อง ' + x.host + ' เป็นห้องใหญ่' + (x.refund ? ' · ขายของห้องขวาคืน ฿' + fmt(x.refund) : '')); } },
  rtab(r, k) { roomTab = k; roomDlg(E.room(s, r)); return 1; },
  buy(r, u) { confirmDlg('room', E.U[u].name + ' ห้อง ' + r, E.U[u].cost, 'okbuy:' + r + ':' + u, 'rdlg:' + r); return 1; }, rdlg(r) { roomDlg(E.room(s, r)); return 1; },
  okbuy(r, u) { const x = E.buy(s, r, u); if (!bad(x)) { sfx(x.gradeUp ? 'gradeUp' : 'cash'); roomDlg(E.room(s, r)); toast((x.quip ? x.quip + ' · ' : '') + (FXT[u] || '')); } },
  buyf(r, fid) { const rm = E.room(s, r), f = E.F[fid], cur = rm?.furn?.[f.slot], refund = cur && E.F[cur] ? Math.round(E.F[cur].cost * (E.FURN_META?.tradeInRate ?? 0.5)) : 0, net = Math.max(0, f.cost - refund); confirmDlg('room', f.name + ' ห้อง ' + r, net, 'okbuyf:' + r + ':' + fid, 'rdlg:' + r); return 1; },
  okbuyf(r, fid) { const x = E.buyFurn(s, r, fid); if (!bad(x)) { if (x.refund > 0) sfx('refund'); else if (x.gradeUp) sfx('gradeUp'); else sfx('furn'); roomDlg(E.room(s, r)); toast((x.quip || 'ติดตั้งแล้ว') + (x.refund ? ` · ขายชิ้นเก่าคืน ฿${fmt(x.refund)}` : '')); } },
  shop() { if (s.tutorial && !s.tutorial.shop) { s.tutorial.shop = 1; deskOpen = false; store.set(); } shopTab = ['building', 'perk'].find(k => Object.values(E.U).some(u => !u.legacy && u.cat === k && !E.has(s, u.id) && !(u.requires && !E.has(s, u.requires)) && s.cash >= u.cost)) || 'building'; shopDlg(); return 1; }, tab(k) { shopTab = k; shopDlg(); return 1; },
  buyb(u) { confirmDlg(E.U[u].cat === 'perk' ? 'skill' : 'building', E.U[u].name, E.buildCost(s, u), 'okbuyb:' + u, 'tab:' + shopTab); return 1; }, okbuyb(u) { const x = E.buyB(s, u); if (!bad(x)) { sfx('gradeUp'); dlg.close(); fresh = u; toast((x.quip ? x.quip + ' · ' : '') + (FXT[u] || 'สร้างเสร็จแล้ว')); if (u === 'floor_3') aim = '302'; if (u === 'floor_4') aim = '403'; if (u === 'floor_5') aim = '502'; if (u === 'attic_404') aim = '404'; } },
  stopoc() { open('<h2>เลิกขูดค่าน้ำค่าไฟ?</h2><p>หยุดบวกค่าเช่า +25% แต่จะเลิกโดนเพ่งเล็ง +3 ทุกคืนทันที (ฟรี ไม่เสียเงิน หากอยากเปิดใหม่ซื้อกลับได้ภายหลัง)</p>' + btn('okstopoc', 'ยืนยัน เลิกขูดค่าน้ำไฟ', 'go') + btn('tab:perk', 'ขอคิดก่อน'), 'ปิด'); return 1; },
  okstopoc() { const x = E.stopOvercharge(s); if (!bad(x)) { sfx('paper'); shopDlg(); toast('เลิกขูดค่าน้ำไฟแล้ว คืนนี้ไม่โดนเพ่งเล็ง +3 แล้ว'); } },
  peep(id) { const x = E.peep(s, id); if (!bad(x)) { roomDlg(E.roomOf(s, id)); toast(E.T[id].name + ': ' + x.text); } },
  evict(r) {
    const rm = E.room(s, r), t = rm && E.T[rm.tenantId]; if (!t) return 1;
    const cost = E.evictCost(s, t.id), after = s.cash - cost;
    const rels = E.relsOf(s, t.id).filter(R => E.roomOf(s, R.a === t.id ? R.b : R.a));
    const relNote = rels.length ? '<p class="hint">คนสนิทหรือคู่กัดในหอจะมีปฏิกิริยาตอนเชิญออก</p>' : '';
    const warn = !s.tutorial && after < E.utilDue(s) ? `<p class="warn">คืนมัดจำแล้วเหลือ ฿${fmt(Math.max(0, after))} อาจไม่พอค่าน้ำค่าไฟรอบหน้า</p>` : '';
    const mate = E.T[rm.partnerId], who2 = mate ? esc(t.name) + ' และ ' + esc(mate.name) : esc(t.name);
    open(`<h2>เชิญ ${who2} ออกจากห้อง ${esc(r)}?</h2>${mate ? '<p class="hint">อยู่ห้องเดียวกัน ต้องออกไปด้วยกันทั้งคู่</p>' : ''}<p>คืนค่ามัดจำ 2 วัน <b>-฿${fmt(cost)}</b> (เงินตอนนี้ ฿${fmt(s.cash)} → เหลือ ฿${fmt(Math.max(0, after))})<br>ความเพ่งเล็ง <b>+5</b> · ห้องจะว่างทันที<br>เชิญออกได้วันละ 1 คน และพัก 3 วันก่อนกลับมาสมัครใหม่</p>${relNote}${warn}${btn('okevict:' + r, 'ยืนยัน เชิญออก', 'evict-go')}${btn('rdlg:' + r, 'ยกเลิก')}`);
    return 1;
  },
  okevict(r) {
    const rm = E.room(s, r), who = rm?.tenantId && nm(rm.tenantId);
    const x = E.evict(s, r); if (bad(x)) return 1;
    dlg.close(); sfx(s.result === 'police' ? 'police' : 'door');
    toast(`เชิญ ${who} ออกแล้ว  คืนมัดจำ -฿${fmt(x.cost)}  เพ่งเล็ง +5`);
  },
  blame() { if (!bad(E.blame(s))) { toast('โยนความผิดสำเร็จ เพ่งเล็ง -10 สงบ -4 (พักใช้ 3 วัน)'); sfx('stir'); } },
  bill(v) { const r = E.payBill(s, v === '1'); if (!bad(r)) { toast(r.line || (v === '1' ? 'จ่ายแล้ว' : 'ผัดไว้ก่อน')); sfx(v === '1' ? 'cash' : 'stir'); } },
  repair() { const r = E.repairOutage(s); if (!bad(r)) { toast(r.line); sfx('cash'); } },
  grad(b) { const r = E.graduate(s, b === '1'); if (!bad(r)) { toast((b === '1' ? 'อวยพรแล้ว +฿1,000 สงบ +4' : 'ตกลงอยู่ต่อ -฿500') + (r.line ? ' · ' + r.line : '')); sfx('cash'); } },
  season() { const z = s.season && E.SEASONS[s.season.id]; if (z) toast(z.name + ': ' + z.fx + ' (เหลือ ' + s.season.daysLeft + ' วัน)'); return 1; },
  restore() { const r = E.restoreUtil(s); if (!bad(r)) { toast(r.line || 'ต่อกลับแล้ว'); sfx('cash'); } },
  visit(i) { const v = s.visitor && E.V[s.visitor]; const r = E.answerVisitor(s, +i); if (!bad(r)) { toast(r.line || 'แขกกลับไปแล้ว'); sfx(v?.audio?.caseSfx || 'door'); } },
  endless() { if (!bad(E.goEndless(s))) { held = s; chatOpen = false; toast('โหมดไม่รู้จบ: ระวังตำรวจกับค่าน้ำค่าไฟ'); } }, oracle() { if (s.tutorial && !s.tutorial.oracle) { s.tutorial.oracle = 1; store.set(); } spotSkipOracle = true; oracleDlg(); return 1; },
  peek(id) { confirmDlg('oraclePeek', 'ส่อง' + nm(id), E.B.oracle.peek, 'okpeek:' + id, 'oracle'); return 1; },
  charm(id) { confirmDlg('oracleCharm', E.B.charms[id].name, E.B.oracle.charm, 'okcharm:' + id, 'oracle'); return 1; },
  okpeek(id) { const r = E.oraclePeek(s, id); if (!bad(r)) { open(`<h2>หมอดูเพ่งหน้า${nm(id)}</h2><p>“คนนี้น่ะ... ${r.text}” (แม่นประมาณ 85%)</p>`); sfx('oracle'); } },
  okcharm(id) { if (!bad(E.oracleCharm(s, id))) { dlg.close(); toast('ได้' + E.B.charms[id].name); sfx('oracle'); } },
  eve() { placing = null; lastCaseKey = ''; if (!bad(E.toEvening(s))) { chatOpen = popped = true; aim = dramaRoom() || (s.visitor ? 'guest' : null); } sfx('chat'); },
  act(i, a) { const r = E.respond(s, +i, a); if (bad(r)) return; if (s.day === 1) markSpotDone(); const d = r.delta; toast([d.owed && `ค้างปรับ ฿${fmt(d.owed)}`, d.threat && `โดนขู่แจ้งเพจ ฿${fmt(d.threat)}`, d.cash && `เงิน ${sg(d.cash)}`, d.peace && `สงบ ${sg(d.peace)}`, d.heat && `เพ่งเล็ง ${sg(d.heat)}`].filter(Boolean).join('  ') || 'รอดตัวไปหนึ่งเรื่อง'); sfx(a === 'fine' ? 'cash' : a === 'mediate' ? 'chat' : a); },
  fu(i, c) { const r = E.respondFollow(s, +i, c); if (bad(r)) return; const d = r.delta; if (r.risk !== undefined) { toast([c === 'talk' ? 'ยกค่าปรับแล้ว' : 'ค่าปรับยังค้างอยู่', d.peace && `สงบ ${sg(d.peace)}`].filter(Boolean).join('  ')); sfx(c === 'dare' ? 'stir' : 'chat'); return; } if (r.out) { toast([d.peace && `สงบ ${sg(d.peace)}`, d.heat && `เพ่งเล็ง ${sg(d.heat)}`].filter(Boolean).join('  ') || 'เรื่องนี้จบแล้ว'); sfx(c === 'stir' ? 'stir' : 'chat'); return; } toast([r.paid ? `ได้ค่าปรับ ${sg(d.cash)}` : c === 'drop' ? 'ปล่อยค่าปรับไปแล้ว' : 'ยังไม่ยอมจ่าย', d.peace && `สงบ ${sg(d.peace)}`].filter(Boolean).join('  ')); sfx(r.paid ? 'cash' : 'chat'); },
  story(i, c) { const r = E.respondStory(s, +i, +c); if (bad(r)) return; const d = r.delta, who = nm(s.incidents[+i].source);
    toast(r.loyal ? 'จบเรื่องของ' + who + 'แล้ว  เป็นลูกบ้านขาประจำ  อารมณ์ +' + E.TR.loyalMood + ' ทุกคืน' : r.last && r.type ? 'จบเรื่องของคู่นี้แล้ว  ตอนนี้เป็น' + (E.RT[r.type]?.name || '') : [d.cash && `เงิน ${sg(d.cash)}`, d.peace && `สงบ ${sg(d.peace)}`, d.heat && `เพ่งเล็ง ${sg(d.heat)}`, r.revealed && 'รู้ความลับของ' + nm(r.revealed)].filter(Boolean).join('  ') || 'เรื่องนี้ยังมีต่อ');
    sfx(d.cash > 0 ? 'cash' : 'chat'); },
  chat() { chatOpen = popped = true; sfx('chat'); }, hide() { chatOpen = false; aim = dramaRoom(); },
  pan(d) { const v = $('.view'); v.scrollBy({ left: d * v.clientWidth * .8, behavior: glide() }); return 1; },
  end() { bad(E.endDay(s)); sfx(s.result || 'morning'); },
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b || b.disabled || dragged || b.classList.contains('tut-off')) return;
  const f = b.dataset.act, [k, ...a] = f.split(':'), key = () => s?.phase + '' + s?.day, y = $('.panel')?.scrollTop ?? 0, ph = key();
  if (H[k](...a)) return; if (s) store.set(); render();
  const p = $('.panel'); if (p) p.scrollTop = key() === ph ? y : 0;
  if (!dlg.open) document.querySelector(`[data-act="${CSS.escape(f)}"]`)?.focus({ preventScroll: true });
});
let swipe = null;
addEventListener('touchstart', e => {
  swipe = null; const sheet = e.target.closest?.('.sheet'); if (!sheet || e.touches.length !== 1) return;
  for (let el = e.target; el && el !== sheet.parentElement; el = el.parentElement) if (el.scrollTop > 0) return;
  swipe = { x: e.touches[0].clientX, y: e.touches[0].clientY };
}, { passive: true });
addEventListener('touchend', e => {
  if (!swipe) return; const t = e.changedTouches[0], dy = t.clientY - swipe.y, dx = Math.abs(t.clientX - swipe.x); swipe = null;
  if (dy > 70 && dy > dx * 1.5) $('.scrim')?.click();
}, { passive: true });
addEventListener('keydown', e => { if (e.key === 'Escape' && !dlg.open && s?.phase === 'evening' && chatOpen) { chatOpen = false; render(); $('[data-act=chat]').focus(); } });
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
// แจ้งเตือนแบบ Paper Oracle: (1) มีอะไรใหม่ โชว์ครั้งเดียวต่อเวอร์ชันกับผู้เล่นเก่า (ผู้เล่นใหม่เริ่มที่เวอร์ชันนี้เงียบๆ)
// (2) แถบล่าง มีเวอร์ชันใหม่ ถาม version.json ทุก 10 นาทีและตอนกลับมาที่แท็บ แตะแล้วเซฟก่อนโหลดใหม่
const VKEY = 'rentrumors.seenVersion', updateEl = $('#update');
function notices(w, raw) {
  const V = w?.version; if (!V) return;
  let seen = null, veteran = !!raw; try { seen = localStorage.getItem(VKEY); veteran ||= !!localStorage.getItem(AKEY) || !!localStorage.getItem(PKEY); } catch {}
  const mark = () => { try { localStorage.setItem(VKEY, V); } catch {} };
  if (!seen && !veteran) mark();
  else if (seen !== V && w.items?.length && !s?.tutorial) { mark(); open(`<h2>มีอะไรใหม่ · v${esc(V)}</h2><ol class="wn">${w.items.map(t => `<li>${esc(t)}</li>`).join('')}</ol>`, 'รับทราบ เปิดหอ!', 'whatsnew'); }
  let shown = false;
  const pageV = document.querySelector('meta[name="game-version"]')?.content || V;
  const check = async () => {
    if (shown || location.protocol === 'file:') return;
    try { const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return; const v = (await r.json()).version; if (v && v !== pageV) { shown = true; showUpdate(); } } catch {}
  };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
  setInterval(check, 10 * 60 * 1000); setTimeout(check, 3000);
}
function showUpdate() { if (!updateEl) return; updateEl.innerHTML = btn('reload', 'มีเวอร์ชันใหม่! แตะเพื่อโหลด (เซฟให้ก่อน)', 'next update-btn'); updateEl.hidden = false; document.body.classList.add('upd'); }
// ช่วงสอน: ปิดหน้าต่างแล้ววาดใหม่ ให้บทสอนเดินไปขั้นถัดไป
dlg.addEventListener('close', () => { unmark(); document.body.classList.remove('dlg-open'); if (s?.tutorial && app.classList.contains('tutlock')) render(); else if (s && !s.tutorial && s.day === 1 && !spotDone()) spotMount(); });
// รีโหลดแท็บกลางทางทำให้ fetch ถูกยกเลิก ("Failed to fetch") ไม่ใช่ข้อมูลเสีย: ไม่ต้องรายงาน และโหลดซ้ำหนึ่งรอบถ้าเน็ตสะดุด
let leaving = false; addEventListener('pagehide', () => { leaving = true; });
try {
  const get = async f => { const r = await fetch('data/' + f + '.json'); if (!r.ok) throw Error('โหลด data/' + f + '.json ไม่ได้ (' + r.status + ')'); return r.json(); };
  const j = f => get(f).catch(e => { if (leaving) throw e; return new Promise(ok => setTimeout(ok, 400)).then(() => get(f)); });
  const [tenants, adjacency, upgrades, chat, story, extra, master, balance, events, arc, followUps, tutorialLines, whatsNew, utility, stories, furniture, characters] = await Promise.all(['tenants', 'adjacencyRules', 'upgrades_catalog_v1', 'runtimeChat', 'chatTemplates', 'chatTemplates_m2_extra', 'tenants_master_16', 'balance', 'combosAndEvents', 'storyArc_28days', 'followUps', 'tutorialLines'].map(j).concat(get('whatsNew').catch(() => null), get('utilityLines').catch(() => null), get('tenantStories').catch(() => null), get('furniture_catalog_v1').catch(() => null), loadCharacterEnvelopes(f => get('characters/' + f.replace(/\.json$/, ''))).catch(() => null)));
  if (whatsNew?.version) appVersion = whatsNew.version;
  E = createEngine({ tenants, adjacency, upgrades, furniture, characters, chat, story: { templates: [...story.templates, ...extra.templates] }, master, balance, events, arc, followUps, tutorialLines, utility, stories }); const raw = store.get(), loaded = unpackLocalSave(raw, E);
  if (loaded.ok) { held = loaded.state; tampered = loaded.tampered; if (loaded.justDetected) store.set(held, true); }
  else if (raw) { try { localStorage.setItem(KEY + '.bad', raw); } catch {} toast('เซฟเก่าเปิดไม่ได้ เริ่มใหม่ได้เลย'); }
  if (held?.phase === 'over') s = held;
  render(); notices(whatsNew, raw);
  if (loaded.ok && loaded.justDetected) toast('พบการปรับแต่งเซฟในเครื่อง ยังเล่นต่อได้ตามปกติ');
} catch (e) { if (!leaving) { console.error(e); app.innerHTML = '<section class="title"><div class="paper sign"><h2>เปิดหอไม่ได้</h2><p>โหลดข้อมูลไม่ครบ ลองรีเฟรชอีกครั้ง</p></div></section>'; } }
