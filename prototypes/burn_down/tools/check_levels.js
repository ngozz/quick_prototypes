/* Plays every level without graphics. Reports the fewest matches a planner needs, how often two simpler players win,
   and how many ninjas are left when they lose. Run: node check_levels.js [level] */
const B = require('../sim.js'), LEVELS = require('../levels.js');
const DIRS = [{ x: -1, z: 0 }, { x: 1, z: 0 }, { x: 0, z: 1 }];
function moves(S) {
  const m = []; for (const t of S.towers) for (const c of t.cells) if (c.st === 'stand' && c.type !== 's' && !c.lit) for (const dir of DIRS) m.push({ ti: t.i, f: c.f, dir });
  S.props.forEach((p, i) => { if (!p.gone && !p.lit && p.kind !== 'tree') m.push({ pi: i }); }); return m;
}
function go(S, m) { const c = m.pi === undefined ? S.towers[m.ti].cells[m.f] : null, p = c ? null : S.props[m.pi]; B.throwAt(S, c ? { cell: c, dir: m.dir, x: c.pos.x + m.dir.x * c.w, y: c.pos.y, z: c.pos.z + m.dir.z * c.w } : { prop: p, x: p.x, y: .4, z: p.z }); }
let worst = 0;
function settle(S) { let i = 0; while (B.busy(S) && i++ < 60 * 40) B.step(S); if (i >= 2400) throw Error('never settles'); worst = Math.max(worst, i / 60); }
function replay(L, seed, list) { const S = B.make(L, seed); S.matches = 99; for (const m of list) { go(S, m); settle(S); } return S; }
function plan(L, seed) {                                                         // greedy: the best single throw each time, with a look at the most ninjas out
  let list = [], S = replay(L, seed, []); while (S.left && list.length < 9) { let best = null; for (const m of moves(S)) { const Q = replay(L, seed, [...list, m]); if (!best || Q.left < best.l) best = { l: Q.left, m, S: Q }; if (!Q.left) break; } list.push(best.m); S = best.S; } return list;
}
function player(L, seed, smart) {                                                // careless: any floor, any side. sensible: a low wooden floor of a tower with ninjas
  const S = B.make(L, seed), R = S.R;
  while (S.left && S.matches) { let m = moves(S); if (!m.length) { if (!B.busy(S)) break; B.step(S); continue; }
    if (smart) { const g = m.filter(a => a.ti !== undefined && S.towers[a.ti].cells.some(c => c.st === 'stand' && c.guys.length)); if (g.length) { const ti = g[R() * g.length | 0].ti, f = Math.min(...g.filter(a => a.ti === ti).map(a => a.f)); m = g.filter(a => a.ti === ti && a.f === f); } }
    go(S, m[R() * m.length | 0]); for (let w = (smart ? 2.4 : .5) * 60 * (.6 + R()); w-- > 0;) B.step(S); }
  settle(S); return S.left;
}
const only = +process.argv[2], N = 120;
LEVELS.forEach((L, i) => {
  if (only && only !== i + 1) return; const best = [1, 2, 3].map(s => plan(L, s).length), out = [false, true].map(k => { const l = []; for (let s = 1; s <= N; s++) l.push(player(L, s + 10, k)); const lost = l.filter(Boolean); return `${Math.round(100 - lost.length / N * 100)}% (when lost: ${lost.length ? (lost.reduce((a, b) => a + b) / lost.length).toFixed(1) : '-'} left)`; });
  const S = B.make(L); console.log(`${i + 1} ${L.name}: ${S.left} ninjas, ${L.m} matches, planner ${best.join('/')}, careless ${out[0]}, sensible ${out[1]}, ${S.planks.length} planks`);
});
console.log('longest wait for things to settle', worst.toFixed(1), 's');
