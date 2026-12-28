/* Plays every level without graphics. Reports the fewest matches a planner needs, how often two simpler players win,
   and how many ninjas are left when they lose. Run: node check_levels.js [level] [try this many matches] */
const B = require('../sim.js'), LEVELS = require('../levels.js');
const DIRS = [{ x: -1, z: 0 }, { x: 1, z: 0 }, { x: 0, z: 1 }];
function moves(S) {
  const m = []; for (const c of S.cells) if (c.st === 'stand' && B.burns(c) && !c.lit) for (const dir of c.k.four || !c.k.weak ? DIRS : DIRS.slice(0, 2)) m.push({ ci: S.cells.indexOf(c), dir });
  S.props.forEach((p, i) => { if (!p.gone && !p.lit && p.kind !== 'tree') m.push({ pi: i }); }); S.guys.forEach((g, i) => { if (g.st === 'ground') m.push({ gi: i }); }); S.balloons.forEach((b, i) => { if (!b.gone) m.push({ bi: i }); }); return m;
}
function go(S, m) { if (m.bi !== undefined) { const b = S.balloons[m.bi]; return B.throwAt(S, { balloon: b, x: b.up.x, y: b.up.y, z: b.up.z }); } if (m.gi !== undefined) { const g = S.guys[m.gi]; return B.throwAt(S, { x: g.pos.x, y: .1, z: g.pos.z }); } const c = m.pi === undefined ? S.cells[m.ci] : null, p = c ? null : S.props[m.pi]; B.throwAt(S, c ? { cell: c, dir: m.dir, x: c.pos.x + m.dir.x * c.hx, y: c.pos.y, z: c.pos.z + m.dir.z * c.hz } : { prop: p, x: p.x, y: .4, z: p.z }); }
let worst = 0, dead = 0;
function settle(S) { let i = 0; while (B.busy(S) && i++ < 60 * 40) B.step(S); if (i >= 2400) throw Error('never settles'); worst = Math.max(worst, i / 60); }
function replay(L, seed, list) { const S = B.make(L, seed); S.matches = 99; for (const m of list) { go(S, m); settle(S); } return S; }
function plan(L, seed) {                                                         // greedy: the best single throw each time, with a look at the most ninjas out
  let list = [], S = replay(L, seed, []); while (S.left && list.length < 9) { let best = null; for (const m of moves(S)) { const Q = replay(L, seed, [...list, m]); if (!best || Q.left < best.l) best = { l: Q.left, m, S: Q }; if (!Q.left) break; } if (!best) { console.log('PROBLEM: nothing left to burn with', S.left, 'ninjas standing, seed', seed); return Array(9); } list.push(best.m); S = best.S; } return list;
}
/* A long level: the same player goes from island to island with what is left of the fireballs */
function journey(L, seed, smart) { let m = L.m, left = 0, used = 0; const St = L.stages || [L]; for (let k = 0; k < St.length; k++) { if (left) { left += B.make(St[k]).left; continue; } left = m > 0 ? player({ ...St[k], m }, seed + k * 31, smart) : B.make(St[k]).left; used += m - player.rest; m = player.rest; } if (!left) shots.push(used); return left; }
const shots = [];
function player(L, seed, smart) {                                                // careless: anything that burns, in a hurry. sensible: straw, rope or barrels of a build with ninjas, or its lowest wood
  const S = B.make(L, seed), R = S.R;
  while (S.left && S.matches) { let m = moves(S); if (!m.length || (smart && B.busy(S) && m.every(a => a.gi !== undefined || a.bi !== undefined))) { if (!B.busy(S)) break; B.step(S); continue; }
    if (smart && !(m.some(a => a.bi !== undefined) && R() < .3 && (m = m.filter(a => a.bi !== undefined)))) { const c = a => S.cells[a.ci], g = m.filter(a => a.ci !== undefined && c(a).t.cells.some(e => e.st === 'stand' && e.guys.length)); if (g.length) { const t = c(g[R() * g.length | 0]).t, own = g.filter(a => c(a).t === t), weak = own.filter(a => c(a).k.weak || c(a).load), y = Math.min(...own.map(a => c(a).y0)); m = weak.length ? weak : own.filter(a => c(a).y0 === y); } }
    go(S, m[R() * m.length | 0]); for (let w = (smart ? 2.4 : .5) * 60 * (.6 + R()); w-- > 0;) B.step(S); }
  settle(S); if (S.left && S.matches) dead++; player.rest = S.matches; return S.left;
}
const only = +process.argv[2], N = +process.argv[4] || 60;
LEVELS.forEach((L, i) => {
  if (only && only !== i + 1) return; if (+process.argv[3]) L.m = +process.argv[3]; const best = [1].map(s => (L.stages || [L]).map(q => plan({ ...q, m: 99 }, s).length).join('+')), out = [false, true].map(k => { const l = []; for (let s = 1; s <= N; s++) l.push(journey(L, s + 10, k)); const lost = l.filter(Boolean); return `${Math.round(100 - lost.length / N * 100)}% (when lost: ${lost.length ? (lost.reduce((a, b) => a + b) / lost.length).toFixed(1) : '-'} left)`; });
  const all = (L.stages || [L]).map(q => B.make(q)); let S = all[0]; for (S of all) { for (const t of S.builds) B.balance(S, t); if (S.chunks.length || S.cells.some(c => c.st !== 'stand' && c.st !== 'float')) console.log(`PROBLEM: level ${i + 1} does not stand up by itself`, S.chunks.map(c => c.foot.type + ' of build ' + c.t.i).join()); } console.log(`${i + 1} ${L.name}: ${all.reduce((a, q) => a + q.left, 0)} ninjas, ${L.m} matches, planner ${best.join('/')}, careless ${out[0]}, sensible ${out[1]}, shots used when won: ${shots.length ? (shots.reduce((a, b) => a + b) / shots.length).toFixed(1) : '-'}, ${Math.max(...all.map(q => q.planks.length))} planks`);
});
console.log(`longest wait for things to settle ${worst.toFixed(1)} s, games that ran out of things to burn: ${dead}`);
