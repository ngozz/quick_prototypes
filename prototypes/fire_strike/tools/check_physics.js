/* Plays seeded games on every level and measures how deep falling parts sink into anything: standing parts, other falling
   parts, the ground. Also counts broken planks that fly through standing parts, and times the rules.
   Has its own overlap test, so a mistake in the game's collision code still shows up here.
   Run: node check_physics.js [level] [games per level] [path of another sim.js to compare with]
   Parts that rest on each other touch by nature, so only overlaps deeper than SEE count. deep: more than DEEP. */
const path = require('path'), B = require(process.argv[4] ? path.resolve(process.argv[4]) : '../sim.js'), LEVELS = require('../levels.js'), T = globalThis.THREE, INSET = require('../land.js').inset;
const q = new T.Quaternion(), u = new T.Vector3(), SEE = .08, DEEP = .25, only = +process.argv[2], N = +process.argv[3] || 12;

/* A part as a solid: corners, face directions, edge directions. A roof is a wedge or a pyramid, all else is a box */
function solid(c) {
  const R = new T.Matrix4().makeRotationFromQuaternion(c.q).elements, ax = [[R[0], R[1], R[2]], [R[4], R[5], R[6]], [R[8], R[9], R[10]]], at = (x, y, z) => [0, 1, 2].map(i => c.pos.getComponent(i) + ax[0][i] * x + ax[1][i] * y + ax[2][i] * z), way = (x, y, z) => { const l = Math.hypot(x, y, z); return [0, 1, 2].map(i => (ax[0][i] * x + ax[1][i] * y + ax[2][i] * z) / l); };
  if (c.type !== 'roof') { const v = []; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) v.push(at(x * c.hx, y * c.hy, z * c.hz)); return { v, n: ax, e: ax }; }
  if (c.form !== 'box') { const v = [at(0, c.hy, 0)]; for (const x of [-1, 1]) for (const z of [-1, 1]) v.push(at(x * c.hx, -c.hy, z * c.hz)); return { v, n: [ax[1], way(c.h, c.hx, 0), way(-c.h, c.hx, 0), way(0, c.hz, c.h), way(0, c.hz, -c.h)], e: [ax[0], ax[2], way(c.hx, c.h, c.hz), way(-c.hx, c.h, c.hz), way(c.hx, c.h, -c.hz), way(-c.hx, c.h, -c.hz)] }; }      // a pyramid
  const turned = c.turned, a = turned ? c.hz : c.hx, b = turned ? c.hx : c.hz, f = turned ? (x, y, z) => [z, y, x] : (x, y, z) => [x, y, z]; c.turned = turned;
  const v = []; for (const s of [-1, 1]) v.push(at(...f(-a, -c.hy, s * b)), at(...f(a, -c.hy, s * b)), at(...f(0, c.hy, s * b)));
  return { v, n: [way(...f(0, 0, 1)), ax[1], way(...f(c.h, a, 0)), way(...f(-c.h, a, 0))], e: [way(...f(0, 0, 1)), way(...f(1, 0, 0)), way(...f(-a, c.h, 0)), way(...f(a, c.h, 0))] };
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function overlap(A, C) {                                                        // the shortest way out, 0 when apart
  let min = 1e9; const test = n => { const l = Math.hypot(...n); if (l < .05) return true; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const p of A.v) { const d = (p[0] * n[0] + p[1] * n[1] + p[2] * n[2]) / l; if (d < a0) a0 = d; if (d > a1) a1 = d; } for (const p of C.v) { const d = (p[0] * n[0] + p[1] * n[1] + p[2] * n[2]) / l; if (d < b0) b0 = d; if (d > b1) b1 = d; } min = Math.min(min, a1 - b0, b1 - a0); return min > SEE; };
  for (const n of A.n) if (!test(n)) return 0; for (const n of C.n) if (!test(n)) return 0; for (const a of A.e) for (const b of C.e) if (!test(cross(a, b))) return 0; return min;
}
function moves(S) { const m = S.cells.filter(c => c.st === 'stand' && B.burns(c) && !c.lit), w = m.filter(c => c.k.weak || c.load); return S.R() < .6 && w.length ? w : m; }
const say = c => `${c.type}/${c.t.i}`, pct = (l, p) => l.length ? [...l].sort((a, b) => a - b)[Math.min(l.length - 1, l.length * p | 0)] : 0;

LEVELS.forEach((L, li) => {
  if (only && only !== li + 1) return; const kinds = { standing: [], falling: [], ground: [] }, worst = [], ms = []; let planks = 0, thru = 0, thruMove = 0, men = 0, menIn = 0, steps = 0, longest = 0, bad = 0;
  for (let seed = 1; seed <= N; seed++) {
    const S = B.make(L, seed), live = new Map(); S.matches = 8; let next = 0, i = 0;
    const note = (kind, key, depth, what) => { let r = live.get(key); if (!r) { r = { kind, depth: 0, n: 0, what, t: S.t, seed }; live.set(key, r); kinds[kind].push(r); worst.push(r); } r.n++; r.last = i; if (depth > r.depth) { r.depth = depth; r.at = S.t; } };
    for (; i < 60 * 45; i++) {
      if (S.matches && S.t > next) { const m = moves(S); if (m.length) { const c = m[S.R() * m.length | 0], s = S.R() < .5 ? -1 : 1; B.throwAt(S, { cell: c, dir: { x: s, z: 0 }, x: c.pos.x + s * c.hx, y: c.pos.y, z: c.pos.z }); } next = S.t + 1 + S.R() * 3; }
      else if (!B.busy(S)) { if (!S.matches || !moves(S).length) break; next = S.t; }
      const t0 = performance.now(), many = S.chunks.length + S.free.length; B.step(S); if (many) ms.push(performance.now() - t0);
      const move = [], stand = []; for (const c of S.cells) if (c.type !== 'rope') { if (c.st === 'stand') { c.solid ||= solid(c); stand.push(c); } else if (c.st === 'chunk' || c.st === 'free') { c.solid = solid(c); c.rad = Math.hypot(c.hx, c.hy, c.hz); move.push(c); } }
      if (move.some(c => !isFinite(c.pos.x + c.pos.y + c.pos.z + c.q.w))) { console.log(`PROBLEM: NaN on level ${li + 1} seed ${seed} at ${S.t.toFixed(2)}`); break; }
      if (move.length) steps++;
      const rigid = new Map(); for (const ch of S.chunks) for (const c of ch.cells) rigid.set(c, ch);
      move.forEach((c, a) => {
        const lowest = Math.min(0, ...c.solid.v.filter(p => S.land.sd(p[0], p[2]) < -INSET(p[1])).map(p => S.land.steps ? -Math.max(0, require('../sim.js').inIsle(S, p[0], p[1], p[2])) : p[1])); if (lowest < -SEE && S.land.sd(c.pos.x, c.pos.z) < 0 && c.pos.y > -1) note('ground', c.i + '.' + c.t.i, -lowest, say(c));
        for (const e of stand) { if (Math.abs(c.pos.x - e.at.x) > c.rad + e.hx || Math.abs(c.pos.z - e.at.z) > c.rad + e.hz || Math.abs(c.pos.y - e.at.y) > c.rad + e.hy) continue; const d = overlap(c.solid, e.solid); if (d) note('standing', `${c.t.i}.${c.i}>${e.t.i}.${e.i}`, d, `${say(c)} in ${say(e)}`); }
        for (let b = a + 1; b < move.length; b++) { const e = move[b]; if ((rigid.has(c) && rigid.get(c) === rigid.get(e)) || c.pos.distanceTo(e.pos) > c.rad + e.rad) continue; const d = overlap(c.solid, e.solid); if (d) note('falling', `${c.t.i}.${c.i}~${e.t.i}.${e.i}`, d, `${say(c)} in ${say(e)}`); } });
      for (const [k, r] of live) if (r.last < i - 3) live.delete(k);
      for (const k of S.loose) if (k.st === 'fly') { planks++; const p = k.pos; for (const e of stand) if (Math.abs(p.x - e.at.x) < e.hx - .06 && Math.abs(p.z - e.at.z) < e.hz - .06 && p.y > e.y0 + .06 && p.y < (e.type === 'roof' ? e.y0 + .3 : e.top - .06)) { thru++; break; }
        for (const c of move) { if (p.distanceTo(c.pos) > c.rad) continue; q.copy(c.q).invert(); u.copy(p).sub(c.pos).applyQuaternion(q); if (Math.abs(u.x) < c.hx - .06 && Math.abs(u.y) < c.hy - .06 && Math.abs(u.z) < c.hz - .06 && (c.type !== 'roof' || u.y < .3 - c.hy)) { thruMove++; break; } } }
      for (const g of S.guys) if (g.st === 'fly') { men++; const x = g.pos.x, y = g.pos.y + .3, z = g.pos.z; if (stand.some(e => Math.abs(x - e.at.x) < e.hx - .06 && Math.abs(z - e.at.z) < e.hz - .06 && y > e.y0 + .06 && y < (e.type === 'roof' ? e.y0 + .3 : e.top - .06))) menIn++; }
    }
    longest = Math.max(longest, S.t); if (i >= 60 * 45) { bad++; console.log(`PROBLEM: level ${li + 1} seed ${seed} never settles`); }
  }
  console.log(`${li + 1} ${L.name}: ${N} games, longest ${longest.toFixed(1)} s, step while things fall ${pct(ms, .5).toFixed(2)} ms, 99% ${pct(ms, .99).toFixed(2)}, max ${Math.max(0, ...ms).toFixed(1)}`);
  for (const k in kinds) { const l = kinds[k], f = l.reduce((a, r) => a + r.n, 0); console.log(`   ${k.padEnd(9)} ${String(l.length).padStart(4)} overlaps, ${String(l.filter(r => r.depth > DEEP).length).padStart(3)} deep, ${(f / N).toFixed(1)} frames a game, depth median ${pct(l.map(r => r.depth), .5).toFixed(2)} max ${Math.max(0, ...l.map(r => r.depth)).toFixed(2)}, longest ${Math.max(0, ...l.map(r => r.n))} frames`); }
  console.log(`   planks    ${(thru / Math.max(1, planks) * 100).toFixed(1)}% of flying plank frames are inside a standing part, ${(thruMove / Math.max(1, planks) * 100).toFixed(1)}% inside a falling one. Soldiers in the air: ${(menIn / Math.max(1, men) * 100).toFixed(1)}% inside a standing part`);
  for (const r of worst.sort((a, b) => b.depth - a.depth).slice(0, 4)) if (r.depth > SEE) console.log(`     ${r.depth.toFixed(2)} deep for ${r.n} frames: ${r.what} (${r.kind}), seed ${r.seed}, ${r.at.toFixed(2)} s`);
});
