// ตัวโหลดและตรวจสอบ "ซองตัวละคร" (Character Envelope) ใช้ได้ทั้งบนเบราว์เซอร์ (ES Module) และ Node.js
export const ENVELOPE_SCHEMA_VERSION = 1;

const REQUIRED_SECTIONS = ['adjacency', 'roomPrefs', 'interview', 'oracle', 'almanac', 'art', 'audio'];

export function validateEnvelope(env) {
  const errors = [];
  if (!env || typeof env !== 'object') return ['envelope must be an object'];
  if (!env.id || typeof env.id !== 'string') errors.push('missing id');
  if (!env.name?.th) errors.push('missing name.th');
  if (!['room', 'visitor'].includes(env.kind)) errors.push('invalid kind');
  if (!['active', 'planned'].includes(env.status)) errors.push('invalid status');
  if (env.kind === 'room') {
    if (!env.group) errors.push('missing group');
    if (!Number.isFinite(env.rentWeekly)) errors.push('missing rentWeekly');
    if (!Number.isInteger(env.minDay) || env.minDay < 1) errors.push('invalid minDay');
    for (const k of REQUIRED_SECTIONS) {
      if (!env[k] || typeof env[k] !== 'object') errors.push('missing section ' + k);
    }
    if (env.status === 'active') {
      if (!env.oracle?.accurate?.th || !env.oracle?.bluff?.th) errors.push('missing oracle hints');
      if (!env.almanac?.th) errors.push('missing almanac.th');
      if (!Array.isArray(env.interview?.baitQuestions) || !env.interview.baitQuestions.length) errors.push('missing interview.baitQuestions');
    }
  } else {
    if (!env.art || typeof env.art !== 'object') errors.push('missing section art');
    if (!env.audio || typeof env.audio !== 'object') errors.push('missing section audio');
    if (env.status === 'active') {
      if (!env.entryLine?.th) errors.push('missing entryLine.th');
      if (!Array.isArray(env.choices) || !env.choices.length) errors.push('missing choices');
    }
  }
  return errors;
}

// โหลดซองตัวละครทั้งหมดที่ active (readJson รับพาธสัมพัทธ์ภายใต้ data/characters/ เช่น 'index.json' หรือ 'dr_ton.json')
export async function loadCharacterEnvelopes(readJson, { includePlanned = false } = {}) {
  const index = await readJson('index.json');
  const activeIds = Array.isArray(index?.active) ? index.active : [];
  const visitorIds = Array.isArray(index?.visitors) ? index.visitors : [];
  const activeList = await Promise.all(activeIds.map(id => readJson(`${id}.json`)));
  const visitorList = await Promise.all(visitorIds.map(id => readJson(`${id}.json`)));
  const byId = Object.fromEntries([...activeList, ...visitorList].map(c => [c.id, c]));

  let plannedList = [];
  if (includePlanned && index?.planned) {
    const plannedIds = Object.values(index.planned).flat();
    plannedList = await Promise.all(plannedIds.map(id => readJson(`planned/${id}.json`)));
  }
  return { index, list: activeList, visitors: visitorList, byId, planned: plannedList };
}

// แปลงซองตัวละครเป็นมุมมองที่เข้ากันได้กับ createEngine (tenants, master, almanacEntries, visitors)
export function buildCharacterViews(envelopes, fallback = {}) {
  const list = Array.isArray(envelopes) ? envelopes : envelopes?.list || [];
  const rawVisitors = Array.isArray(envelopes) ? list.filter(c => c && c.kind === 'visitor') : envelopes?.visitors || [];
  const activeRooms = list.filter(c => c && c.kind === 'room' && c.status === 'active');
  const activeVisitors = rawVisitors.filter(c => c && c.kind === 'visitor' && c.status === 'active');
  const byId = Object.fromEntries([...activeRooms, ...activeVisitors].map(c => [c.id, c]));

  const toEngineTenant = c => {
    const a = c.adjacency || {};
    const emits = Array.isArray(a.engineEmits)
      ? a.engineEmits
      : Object.entries(a.emits || {})
          .filter(([k, v]) => (k === 'safety' ? v !== 0 : v > 0))
          .map(([type, v]) => ({ type, level: type === 'safety' && v < 0 ? v / 2 : v, dirs: a.emitDirections || [] }));
    const qa = Array.isArray(c.interview?.engineQa)
      ? c.interview.engineQa
      : (c.interview?.baitQuestions || []).map(q => [q.question.th, q.reply.th]);
    const traits = Array.isArray(c.engineTraits)
      ? c.engineTraits
      : (c.visibleTraits || []).map(t => t.th);
    return {
      id: c.id,
      name: c.name.th,
      origin: c.origin || 'original',
      group: String(c.group)[0],
      rent: c.rentWeekly,
      minDay: c.minDay || 1,
      gender: c.gender,
      trait: c.trait,
      traits,
      secret: c.secretTrait?.name?.th || '',
      emits,
      sens: a.sensitivities || {},
      heat: c.heatDaily || 0,
      ...(c.heatNextToGroup ? { heatNextToGroup: c.heatNextToGroup } : {}),
      qa,
      roomPrefs: {
        minRoomGrade: c.roomPrefs?.minRoomGrade || 0,
        luxuryBonus: !!c.roomPrefs?.luxuryBonus,
        favFurnTags: Array.isArray(c.roomPrefs?.favFurnTags) ? c.roomPrefs.favFurnTags : [],
        moveStubborn: c.roomPrefs?.moveStubborn || 'normal',
        onlyRoom: c.roomPrefs?.onlyRoom || null,
      },
      art: c.art || {},
      audio: c.audio || {},
      utilityHint: c.utilityHint || null,
    };
  };

  const toMasterEntry = c => ({
    id: c.id,
    origin: c.origin || 'original',
    trait: c.trait,
    gender: c.gender,
    batch: c.batch || 1,
    minDay: c.minDay || 1,
    debutGuaranteed: !!c.debutGuaranteed,
    group: c.group,
    name: c.name,
    role: c.role,
    rentWeekly: c.rentWeekly,
    deposit: c.deposit ?? c.rentWeekly,
    visibleTraits: c.visibleTraits || [],
    secretTrait: c.secretTrait,
    adjacency: {
      emits: c.adjacency?.emits || { noise: 0, smell: 0, weird: 0, safety: 0 },
      emitDirections: c.adjacency?.emitDirections || [],
      sensitivities: c.adjacency?.sensitivities || { noise: 1, smell: 1, weird: 1 },
      specialRule: c.adjacency?.specialRule || '',
    },
    interview: {
      intro: c.interview?.intro || { th: '', en: '' },
      baitQuestions: c.interview?.baitQuestions || [],
    },
    chatVoice: c.chatVoice || { nickname: c.name, style: { th: '', en: '' } },
    oracleHint: c.oracle,
    roomPrefs: c.roomPrefs,
    art: c.art,
    audio: c.audio,
  });

  const toVisitorEntry = c => ({
    id: c.id.startsWith('visitor_') ? c.id : 'visitor_' + c.id,
    origin: c.origin || 'original',
    name: c.name,
    role: c.role,
    rule: c.rule || null,
    entryLine: c.entryLine,
    ...(c.entrySpeaker ? { entrySpeaker: c.entrySpeaker } : {}),
    ...(c.entryLineFallback ? { entryLineFallback: c.entryLineFallback } : {}),
    choices: c.choices || [],
    art: c.art || {},
    audio: c.audio || {},
    hasScene: !!c.art?.eventSceneId || !!c.rule?.buildingWide,
  });

  const tenants = activeRooms.map(toEngineTenant);
  const master = {
    ...(fallback.master || { schemaVersion: 1, gameId: 'nosy-landlord' }),
    tenants: activeRooms.map(toMasterEntry),
  };
  const almanacEntries = {
    ...(fallback.arc?.almanacEntries || {}),
    ...Object.fromEntries(activeRooms.filter(c => c.almanac?.th).map(c => [c.id, c.almanac])),
  };
  const visitors = Object.fromEntries(activeVisitors.map(c => [c.id.replace(/^visitor_/, ''), toVisitorEntry(c)]));

  return { tenants, master, almanacEntries, visitors, byId };
}
