/* Plays every level without graphics. Reports the fewest bombs a planner needs, how often two simpler players win,
   and how many monsters are left when they lose. Run: node check_levels.js [level] [try this many bombs] [games] */
const D = require('../sim.js'), LEVELS = require('../levels.js'), TL = D.CFG.TILE;
const spots = S => { const l = []; S.map.forEach((t, i) => { if (D.SOFT.includes(t || '-')) l.push({ x: (i % S.W + .5) * TL, y: (Math.floor(i / S.W) + .5) * TL }); }); return l; };
const lava = (S, p) => { let c = 0; for (let i = 0; i < S.n; i++) if (Math.hypot(S.x[i] - p.x, S.y[i] - p.y) < 1.35) c++; return c; };      // how much lava waits behind it
let longest = 0, stuck = 0;
const run = (S, s) => { for (let i = 0; i < s * 60; i++) D.step(S); }, settle = S => { let i = 0; while ((D.busy(S) || i < 60) && S.left && i++ < 1500) D.step(S); if (i >= 1500) stuck++; longest = Math.max(longest, i / 60); };
function player(L, seed, smart) {                                                // careless: any brick, crack or glass. sensible: one with lava behind it, then waits to see what happens
  const S = D.make(L, seed); while (S.left && S.bombs) { let l = spots(S); if (!l.length) break; if (smart) { const w = l.filter(p => lava(S, p) > 14); if (w.length) l = w; } let p = l[S.R() * l.length | 0]; const up = S.guys.filter(g => g.fly && g.st === 'alive'); if (smart && up.length && (up.length === S.left || S.R() < .15)) p = up[0]; D.throwAt(S, p.x, p.y); if (smart) settle(S); else run(S, .6 + S.R()); }
  settle(S); return S.left;
}
function plan(L) {                                                               // greedy: tries spots all over, keeps the best
  const list = []; let left = 99; while (left && list.length < 5) { let best = null; const at = () => { const S = D.make(L, 1); S.bombs = 9; for (const p of list) { D.throwAt(S, p.x, p.y); settle(S); } return S; };
    const all = spots(at()), l = []; for (const p of all) if (l.every(q => Math.hypot(p.x - q.x, p.y - q.y) > 1.45)) l.push(p); for (const p of l) { const S = at(); D.throwAt(S, p.x, p.y); settle(S); if (!best || S.left < best.left) best = { left: S.left, p }; if (!S.left) break; } if (!best) return 'impossible'; list.push(best.p); left = best.left; }
  return `${list.length}${left ? '+ (' + left + ' left)' : ''} at ${list.map(p => p.x + ',' + p.y).join(' ')}`;
}
const only = +process.argv[2], N = +process.argv[4] || 14;
LEVELS.forEach((L, i) => {
  if (only && only !== i + 1) return; if (+process.argv[3]) L.m = +process.argv[3];
  const S = D.make(L, 1), n = S.left, w = S.n; run(S, 4); if (S.left !== n || S.groups.some(g => g.gone || g.dmg > 0)) console.log(`PROBLEM: level ${i + 1} starts by itself`);
  const out = [false, true].map(k => { const l = []; for (let s = 1; s <= N; s++) l.push(player(L, s + 10, k)); const lost = l.filter(Boolean); return `${Math.round(100 - lost.length / N * 100)}% (when lost: ${lost.join(' ') || '-'})`; });
  console.log(`${i + 1} ${L.name}: ${n} monsters, ${w} lava, ${L.m} bombs, careless ${out[0]}, sensible ${out[1]}, planner ${process.argv[3] ? '-' : plan(L)}, longest wait ${longest.toFixed(1)} s, never settled ${stuck}`);
});
