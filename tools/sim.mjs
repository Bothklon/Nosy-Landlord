import { E } from './load.mjs';
const N = +process.argv[2] || 500, acts = Object.keys(E.B.actions), any = a => a[Math.floor(Math.random() * a.length)];
export function run(kind, seed) {
  const s = E.newGame('ทดสอบ', seed);
  while (s.phase !== 'over') {
    if (kind !== 'idle' && kind !== 'stir' && s.cash > 16000 && !s.building.includes('floor_3') && s.day % 7 !== 0 && s.day % 7 < 4) E.buyB(s, 'floor_3');
    for (const id of [...s.applicants]) {
      const free = s.rooms.filter(r => !r.tenantId && !r.broken && E.isOpen(s, r.id) && (id === 'ghost_404') === (r.id === '404')); if (!free.length || kind === 'idle') break;
      if (kind === 'picky' && E.T[id].group === 'B') continue;
      if (kind === 'greedy' && E.T[id].rent < 4500) continue;
      if (kind === 'random' && Math.random() < .3) continue;
      let best = any(free);
      if (kind === 'smart') { const score = r => { const c = structuredClone(s); E.accept(c, id, r.id); let p = 0; for (const x of E.active(c)) { const e = E.received(c, x.id); p += e.noise + e.smell + e.weird; } return p + E.comboPairs(c).length * 5; }; best = free.sort((a, b) => score(a) - score(b))[0]; }
      E.accept(s, id, best.id);
    }
    E.toEvening(s);
    s.incidents.forEach((x, i) => { const a = kind === 'random' || kind === 'greedy' ? any(acts) : kind === 'stir' ? 'stir' : kind === 'fine' ? 'fine' : s.peace < 50 ? 'mediate' : 'fine'; if (!E.respond(s, i, a).ok && s.phase !== 'over') E.respond(s, i, 'ignore'); });
    if (s.visitor && s.phase !== 'over') { const p = kind === 'smart' || kind === 'picky' ? 0 : Math.random() < .5 ? 0 : 1; if (!E.answerVisitor(s, p).ok) E.answerVisitor(s, 1); }
    if (s.phase !== 'over') { const r = E.endDay(s); if (!r.ok) throw Error(r.error); }
  }
  return s;
}
if (process.argv[1]?.endsWith('sim.mjs')) for (const k of ['idle', 'random', 'picky', 'greedy', 'fine', 'stir', 'smart']) {
  const all = Array.from({ length: N }, (_, i) => run(k, i * 7919)), c = r => (all.filter(s => s.result === r).length / N * 100).toFixed(0) + '%';
  const total = all.map(s => s.cash + (s.result === 'win' ? 0 : 0)).sort((a, b) => a - b);
  console.log(k.padEnd(7), 'win', c('win'), 'debt', c('debt'), 'police', c('police'), 'cash p10/50/90', total[N * .1 | 0], total[N >> 1], total[N * .9 | 0], 'left', (all.reduce((n, s) => n + s.gone.length, 0) / N).toFixed(1));
}
