/* Plays the levels with small bombs (11 and up), with no graphics. Two players tap like people do, never quite where they aim:
     average: opens any wall or floor that gets a monster, cheap ones more often, and now and then one that gets none
     sharp:   always looks for the wall that gets the most monsters for the fewest bombs, and for TNT
   Both get far more bombs than the level allows, so this tells how many are really needed. Run: node check_small.js LEVEL [games] [first game] [file with levels] */
const D = require('../sim.js'), TL = D.CFG.TILE, L = require(process.argv[5] ? require('path').resolve(process.argv[5]) : '../levels.js')[process.argv[2] - 1], N = +process.argv[3] || 10, FIRST = +process.argv[4] || 1, LOTS = 30, stuck = [];
const open = (S, k) => !D.SOLID[S.map[k]] && S.map[k] !== '/' && S.map[k] !== '\\';
const run = (S, s) => { for (let i = 0; i < s * 60 && S.left; i++) D.step(S); }, settle = S => { let i = 0; while ((D.busy(S) || i < 60) && S.left && i++ < 1200) D.step(S); };
function ways(S) {                                                               // every straight line through a wall, from the lava to the air behind it
  const W = S.W, out = [], rooms = new Map(), who = new Map(); for (const g of S.guys) if (g.st === 'alive') { const k = Math.floor(g.y / TL) * W + Math.floor(g.x / TL); who.set(k, (who.get(k) || 0) + 1); }
  // who the lava gets: it runs down, and along the floor to both sides, but not up again
  const room = k0 => { if (rooms.has(k0)) return rooms.get(k0); const seen = new Set([k0]), r = { men: 0 }; rooms.set(k0, r); for (const k of seen) { r.men += (who.get(k) || 0) + (open(S, k + W) ? who.get(k + W) || 0 : 0) * .5; const go = k < W || (open(S, k - W) && S.cnt[k - W] < 2) ? [k - W] : [k - W, k - 1, k + 1]; for (const d of go) if (d >= 0 && open(S, d) && S.cnt[d] < 4) seen.add(d); } return r; };
  for (let k = 0; k < S.map.length; k++) if (S.cnt[k] > 2) for (const d of [-W, 1, -1, W]) { const path = []; let q = k + d; while (D.SOFT.includes(S.map[q] || '-') && path.length < 5) { path.push(q); q += d; } if (!path.length || q < 0 || q >= S.map.length || !open(S, q) || S.cnt[q] > 2) continue;
    let cost = 0; const wide = S.map[path[0]] === 'c' || S.map[path[0]] === 'g'; for (const p of path) cost += S.hp[p]; if (wide) cost = 1; let aim = path; for (const p of path) for (const e of [0, 1, -1, W, -W, W + 1, W - 1, 1 - W, -1 - W]) if (S.map[p + e] === 't' && path.every(z => Math.abs(z % W - (p + e) % W) < 2 && Math.abs(Math.floor(z / W) - Math.floor((p + e) / W)) < 2)) { if (cost > 1 || aim === path) aim = [p + e]; cost = 1; }
    if (d === W) cost += 3; out.push({ aim, path, cost, men: room(q).men, down: d === -W }); }
  return out;
}
function drops(S) {                                                              // break the floor under a monster, best if there is lava below
  const W = S.W, out = [], alive = S.guys.filter(g => g.st === 'alive' && !g.fly && g.floor), soft = k => D.SOFT.includes(S.map[k] || '-'), under = g => { const j = Math.floor((g.y - g.r - .1) / TL), a = Math.floor((g.x - .3) / TL), b = Math.floor((g.x + .3) / TL); return [...new Set([a, b])].map(i => j * W + i); };
  for (const g of alive) { let two = under(g).filter(soft); if (!two.length) continue; if (two.length < 2) { const k = two[0], side = g.x / TL - k % W > .5 ? 1 : -1; two = [k, soft(k + side) ? k + side : k - side].filter(soft); } const path = []; let cost = 0; for (const k0 of two) { let c = 0; for (let k = k0; soft(k); k -= W) { path.push(k); c += S.hp[k]; } cost = Math.max(cost, c); }
    const grp = S.group[two[0]], men = alive.filter(o => o === g || under(o).some(k => path.includes(k) || (grp >= 0 && S.group[k] === grp))).length; if (grp >= 0) cost = 1; let aim = path; for (const p of path) for (const e of [0, 1, -1, W, -W, W + 1, W - 1, 1 - W, -1 - W]) if (S.map[p + e] === 't' && cost > 1) { aim = [p + e]; cost = 1; }
    let k = Math.min(...path) - W; while (k > 0 && !D.SOLID[S.map[k]] && S.cnt[k] < 2) k -= W; out.push({ aim, path, cost: cost * 1.25, men: men * (S.cnt[k] > 1 ? 1 : .45), down: true }); }
  return out;
}
function play(seed, sharp) {
  const S = D.make({ ...L, m: LOTS }, seed); run(S, .2); const R = S.R, miss = () => (R() + R() - 1) * TL * (sharp ? .35 : .7); let idle = 0, dry = 0;
  while (S.left && S.bombs && idle < 12) {
    const up = S.guys.filter(g => g.fly && g.st === 'alive'), w = L.map.some(r => r.includes('h')) || process.argv[2] > 15 ? [...ways(S), ...drops(S)] : ways(S); let v = null; if (up.length && (up.length === S.left || !w.some(a => a.men))) { const g = up[R() * up.length | 0]; D.throwAt(S, g.x, g.y, { at: g }); run(S, .7); continue; }
    if (!w.some(a => a.men) || (dry > 1 && S.left < 4)) { const l = []; for (const g of S.guys) if (g.st === 'alive' && !g.fly) for (let k = Math.floor(g.y / TL) * S.W + Math.floor(g.x / TL), j = 0; j < 3; j++, k -= S.W) if (D.SOFT.includes(S.map[k] || '-')) { l.push([k, k - S.W].filter(q => D.SOFT.includes(S.map[q] || '-'))); break; } if (l.length) { const p = l[R() * l.length | 0]; v = { aim: p, path: p, cost: 1 }; } }      // the lava does not get there: break the floor under one
    if (v) idle = 0; else if (w.length) { const val = a => (a.men + (a.down ? .35 : .1)) / a.cost; if (sharp) { let b = -1; for (const a of w) { const s = val(a) * (.75 + R() * .5); if (s > b) { b = s; v = a; } } } else { const some = w.filter(a => a.men), l = some.length && R() < .85 ? some : w; let t = 0; for (const a of l) t += val(a); t *= R(); for (const a of l) if ((t -= val(a)) <= 0) { v = a; break; } v ||= l[0]; } }
    if (!v) { const l = []; S.map.forEach((t, k) => { if (D.SOFT.includes(t || '-')) l.push(k); }); if (!l.length) break; const k = l[R() * l.length | 0]; v = { aim: [k], path: [k], cost: 1 }; idle++; } else idle = 0;
    const before = S.left; for (let i = 0; i < 9 && S.bombs && S.left; i++) {                              // keep hitting it until it is open
      const left = v.path.filter(k => S.map[k]); if (!left.length) break; const a = v.aim.filter(k => S.map[k]), l = a.length ? a : left; let x = 0, y = 0; for (const k of l) { x += (k % S.W + .5) * TL / l.length; y += (Math.floor(k / S.W) + .5) * TL / l.length; } if (l.length > 2) { x = (l[0] % S.W + .5) * TL; y = (Math.floor(l[0] / S.W) + .5) * TL; }
      x += miss(); y += miss(); if (!D.reaches(S, x, y)) { const b = D.breakable(S, x, y); if (!b) continue; x = b.x; y = b.y; } D.throwAt(S, x, y); run(S, .9); }
    settle(S); dry = S.left < before ? 0 : dry + 1; if (process.env.SHOW) console.log(`  after ${S.used} bombs, last at column ${v.path[0] % S.W} row ${S.H - 1 - Math.floor(v.path[0] / S.W)}: ${S.left} left, ${S.n} lava`);
  }
  if (process.env.SHOW) console.log('  left at ' + S.guys.filter(g => g.st === 'alive').map(g => `${g.x / TL | 0},${S.H - 1 - (g.y / TL | 0)}`).join(' '));
  if (S.left) stuck.push(S.guys.filter(g => g.st === 'alive').map(g => `${g.x / TL | 0},${S.H - 1 - (g.y / TL | 0)}`).join(' ')); return S.left ? 99 : S.used;
}
if (FIRST === 1) { const S = D.make(L, 1), n = S.left, was = S.map.join(); run(S, 4); const now = S.map.join(); if (S.left !== n || now !== was) console.log(`PROBLEM: level ${process.argv[2]} starts by itself`); }
if (process.argv[2] > 15) { const m = L.map, soft = c => D.SOFT.includes(c); m.forEach((r, y) => [...r].forEach((c, x) => {      // from level 16 on: everything under a monster can be broken, down to lava
  if (c !== 'n' && c !== 'h') return; const cols = new Set([x]); if (c === 'h') for (const d of [-1, 1]) for (let i = x; !D.SOLID[m[y][i]] && D.SOLID[m[y + 1][i]]; i += d) cols.add(i); for (const i of cols) { let j = y + 1; while (j < m.length && (m[j][i] !== '#' && m[j][i] !== '~' && !'/\\'.includes(m[j][i]))) j++; if (j >= m.length || m[j][i] !== '~') console.log(`PROBLEM: level ${process.argv[2]}, monster at column ${x} row ${y}: no way down at column ${i}`); } })); }
const say = l => { l.sort((a, b) => a - b); return `median ${l[l.length >> 1]}, wins with ${L.m}: ${Math.round(l.filter(v => v <= L.m).length / l.length * 100)}% (${l.join(' ')})`; }, all = [false, true].map(k => Array.from({ length: N }, (_, i) => play(FIRST + i + 20, k)));
console.log(`${process.argv[2]} ${L.name}: average ${say(all[0])} | sharp ${say(all[1])}${stuck.length ? ' | never killed, at column,row: ' + stuck.join(' or ') : ''}`);
