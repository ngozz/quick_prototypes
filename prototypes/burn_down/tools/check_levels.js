/* Plays every level without graphics. Reports the fewest shots a planner needs, how often two simpler players win,
   and how many soldiers are left when they lose. Run: node check_levels.js [level] [try this many shots] [games]    QUICK=1 in front leaves the planner out */
const B = require('../sim.js'), LEVELS = require(process.env.LAYERS ? '../layers/levels.js' : '../levels.js');
const DIRS = [{ x: -1, z: 0 }, { x: 1, z: 0 }, { x: 0, z: 1 }];
function moves(S) {
  const m = []; for (const c of S.cells) if (c.st === 'stand' && B.burns(c) && !c.lit) for (const dir of c.k.four || !c.k.weak ? DIRS : DIRS.slice(0, 2)) m.push({ ci: S.cells.indexOf(c), dir });
  { const seen = new Set(); let c = 0; for (const g of S.grass) if (!seen.has(g) && !g.lit && !g.gone) { const all = [g]; seen.add(g); for (const a of all) for (const b of a.next) if (!seen.has(b) && !b.lit && !b.gone) { seen.add(b); all.push(b); } if (all.length > 3) m.push({ ti: all[all.length >> 1].id, n: all.length }); } } S.bridges.forEach((b, i) => { if (!b.cut && !b.segs.some(k => k.lit)) m.push({ bi: i }); }); S.props.forEach((p, i) => { if (!p.gone && !p.lit && p.kind !== 'tree') m.push({ pi: i }); }); S.guys.forEach((g, i) => { if (g.st === 'ground' || g.st === 'para' || (g.st === 'in' && (g.cell.type === 'deck' || g.kind === 'f' || !B.burns(g.cell)))) m.push({ gi: i }); }); return m;
}
function go(S, m) { if (m.ti !== undefined) { const g = S.grass[m.ti]; return B.throwAt(S, { x: g.x, y: g.y + .1, z: g.z }); } if (m.bi !== undefined) { const b = S.bridges[m.bi], i = b.segs.length >> 1, k = b.segs[i].pos; return B.throwAt(S, { bridge: b, seg: i, x: k.x, y: k.y, z: k.z }); } if (m.gi !== undefined) { const g = S.guys[m.gi]; return B.throwAt(S, { guy: g, x: g.pos.x, y: g.pos.y + .5, z: g.pos.z }); } const c = m.pi === undefined ? S.cells[m.ci] : null, p = c ? null : S.props[m.pi]; B.throwAt(S, c ? { cell: c, dir: m.dir, x: c.pos.x + m.dir.x * c.hx, y: c.pos.y, z: c.pos.z + m.dir.z * c.hz } : { prop: p, x: p.x, y: p.y + .4, z: p.z }); }
let worst = 0, dead = 0;
function settle(S) { let i = 0; while (B.busy(S) && i++ < 60 * 40) B.step(S); if (i >= 2400) throw Error('never settles'); worst = Math.max(worst, i / 60); }
function replay(L, seed, list) { const S = B.make(L, seed); S.matches = 99; for (const m of list) { go(S, m); settle(S); } return S; }
function plan(L, seed, most = 14) {                                              // a good player: tries up to so many throws each time in his head and takes the one that hurts the most, two hits for a shield
  const list = [], hp = S => S.guys.reduce((a, g) => a + (g.st === 'out' || g.st === 'fly' ? 0 : g.hp), 0); let sd = seed * 77 + 5; const R = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296; let S = replay(L, seed, []);
  while (S.left && list.length < 30) { let best = null, m = moves(S); if (!m.length) { console.log('PROBLEM: nothing left to shoot at with', S.left, 'soldiers standing, seed', seed); break; } const w = e => e.ci === undefined ? R() : S.cells[e.ci].k.weak ? R() * 1.4 : R() * .9; m = m.map(e => [w(e), e]).sort((a, b) => b[0] - a[0]).slice(0, most).map(e => e[1]);
    for (const e of m) { const Q = replay(L, seed, [...list, e]), l = hp(Q); if (!best || l < best.l) best = { l, m: e, S: Q }; if (!Q.left) break; } list.push(best.m); S = best.S; } return list;
}
function journey(L, seed, smart) { const left = player(L, seed, smart); if (!left) shots.push(L.m - player.rest); return left; }
const shots = [];
function player(L, seed, smart) {                                                // careless: anything that burns, in a hurry. sensible: firefighters first, then straw, rope or barrels of a build with soldiers, or its lowest wood
  const S = B.make(L, seed), R = S.R;
  while (S.left && S.matches) { let m = moves(S); if (!m.length || (smart && B.busy(S) && m.every(a => a.gi !== undefined))) { if (!B.busy(S)) break; B.step(S); continue; }
    if (smart) { const f = m.filter(a => a.gi !== undefined), hose = f.filter(a => S.guys[a.gi].kind === 'f'), p = m.filter(a => a.pi !== undefined || a.bi !== undefined || a.ti !== undefined); if (hose.length && R() < .6) m = hose; else if (f.length && R() < (S.left < 4 ? .6 : .12)) m = f; else if (p.length && R() < .35) m = p; else { const c = a => S.cells[a.ci], g = m.filter(a => a.ci !== undefined && c(a).t.cells.some(e => e.st === 'stand' && e.guys.length)); if (g.length) { const t = c(g[R() * g.length | 0]).t, own = g.filter(a => c(a).t === t), weak = own.filter(a => c(a).k.weak || c(a).load), y = Math.min(...own.map(a => c(a).y0)); m = weak.length ? weak : own.filter(a => c(a).y0 === y); } } }
    go(S, m[R() * m.length | 0]); for (let w = (smart ? 2.4 : .5) * 60 * (.6 + R()); w-- > 0;) B.step(S); }
  settle(S); if (S.left && S.matches) dead++; player.rest = S.matches; return S.left;
}
const only = +process.argv[2], N = +process.argv[4] || 60;
LEVELS.forEach((L, i) => {
  if (only && only !== i + 1) return; if (+process.argv[3]) L.m = +process.argv[3]; const best = (process.env.QUICK ? [] : [1]).map(s => plan({ ...L, m: 99 }, s).length), out = [false, true].map(k => { const l = []; for (let s = 1; s <= N; s++) l.push(journey(L, s + 10, k)); const lost = l.filter(Boolean); return `${Math.round(100 - lost.length / N * 100)}% (when lost: ${lost.length ? (lost.reduce((a, b) => a + b) / lost.length).toFixed(1) : '-'} left)`; });
  const S = B.make(L), men = S.left; { for (const t of S.builds) B.balance(S, t); if (S.chunks.length || S.cells.some(c => c.st !== 'stand' && c.st !== 'float')) console.log(`PROBLEM: level ${i + 1} does not stand up by itself`, S.chunks.map(c => c.foot.type + ' of build ' + c.t.i).join()); } console.log(`${i + 1} ${L.name}: ${men} soldiers, ${L.m} shots, planner ${best.join('/')}, careless ${out[0]}, sensible ${out[1]}, shots used when won: ${shots.length ? (shots.reduce((a, b) => a + b) / shots.length).toFixed(1) : '-'}, ${S.planks.length} planks`);
});
console.log(`longest wait for things to settle ${worst.toFixed(1)} s, games that ran out of things to burn: ${dead}`);
