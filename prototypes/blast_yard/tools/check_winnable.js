/* Plays every level many times without graphics and reports the fewest bombs that won.
   Also checks that nothing moves before the first bomb.
     node tools/check_winnable.js [tries per level] [level number] */
const fs = require('fs'), path = require('path'), vm = require('vm');
globalThis.window = globalThis;
for (const f of ['cannon.min.js', 'houses.js', 'sim.js', 'levels.js']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), f);
const tries = +process.argv[2] || 60, only = +process.argv[3] || 0;
const seeded = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

const S = 0.25;                                   // walkable cells
function reach(sim, x, z) {                       // everywhere the hero can walk to, with the path there
  const key = (i, j) => i + ',' + j, from = new Map(), i0 = Math.round(x / S), j0 = Math.round(z / S);
  const q = [[i0, j0]]; from.set(key(i0, j0), null);
  for (let n = 0; n < q.length; n++) {
    const [i, j] = q[n];
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = key(i + a, j + b);
      if (from.has(k) || !sim.heroFits((i + a) * S, (j + b) * S, TUNE.heroR + 0.01, true)) continue;
      from.set(k, [i, j]); q.push([i + a, j + b]);
    }
  }
  return { cells: q.map(([i, j]) => [i * S, j * S]), path(cx, cz) {
    const p = []; let c = [Math.round(cx / S), Math.round(cz / S)];
    while (c) { p.push([c[0] * S, c[1] * S]); c = from.get(key(...c)); }
    return p.reverse();
  } };
}
function walk(sim, path, limit) {                 // steer the real hero along a path, with real collisions
  let i = 0, t = 0;
  while (i < path.length && t < limit && sim.state === 'play') {
    const dx = path[i][0] - sim.hero.x, dz = path[i][1] - sim.hero.z;
    if (Math.hypot(dx, dz) < 0.14) { i++; continue; }
    sim.step(dx, dz); t++;
  }
  return i >= path.length;
}
function play(level, seed) {
  const rng = seeded(seed), sim = new Sim(level, rng);
  while (sim.state === 'play' && sim.bombsLeft && sim.time < 90) {
    const r = reach(sim, sim.hero.x, sim.hero.z), alive = sim.mobs.filter(m => m.alive && m.kind === 'ninja'), walkers = sim.mobs.filter(m => m.alive && m.kind === 'walker' && m.lit < 0);
    const spots = []; let dropAt = 0;
    const near = m => r.cells.some(c => Math.hypot(c[0] - m.body.position.x, c[1] - m.body.position.z) < 1.35);
    const open = alive.filter(near), roofs = alive.filter(m => m.house && m.body.position.y > 1), kind = rng();
    if (roofs.length && kind > 0.72) {                                // knock the walls out from under a ninja on a house
      const h = roofs[Math.floor(rng() * roofs.length)].house, low = h.panels.filter(p => p.tier === 0 && p.kind === 'wall');
      const q = low.length ? low[Math.floor(rng() * low.length)].body.position : h;
      for (const c of r.cells) { const d = Math.hypot(c[0] - q.x, c[1] - q.z); if (d < 1.3) spots.push([-Math.abs(d - 0.6) + rng() * 0.6, c]); }
    } else    if (walkers.length && kind < (open.length ? 0.5 : 0.8)) {        // meet a walking bomb somewhere on its route
      const m = walkers[Math.floor(rng() * walkers.length)], wait = 1 + rng() * 5, at = sim.foresee(m, wait + TUNE.fuse);
      dropAt = sim.time + wait;
      for (const c of r.cells) { const d = Math.hypot(c[0] - at.x, c[1] - at.z); if (d < 1.4) spots.push([-Math.abs(d - 0.9) + rng() * 0.6, c]); }
    } else if (kind > 0.85 || !open.length) {                         // or break something: TNT, or a block close to a ninja
      const pos = c => c.body.position, d2 = c => Math.min(...alive.map(m => Math.hypot(pos(c).x - m.body.position.x, pos(c).z - m.body.position.z)));
      const tnt = sim.crates.filter(c => c.kind === 't' && !c.fuse && r.cells.some(g => Math.hypot(g[0] - pos(c).x, g[1] - pos(c).z) < 1.4)), near = sim.crates.filter(c => pos(c).y < 1).sort((a, b) => d2(a) - d2(b)).slice(0, 14);
      const c0 = tnt.length && rng() < 0.6 ? tnt[Math.floor(rng() * tnt.length)] : near[Math.floor(rng() * near.length)]; if (!c0) break; const q = pos(c0);
      for (const c of r.cells) { const d = Math.hypot(c[0] - q.x, c[1] - q.z); if (d < 1.4) spots.push([-Math.abs(d - 0.95) + rng() * 0.6, c]); }
    } else {                                                          // or aim near one ninja, best where others are close too
      const m = open[Math.floor(rng() * open.length)], at = m.body.position;
      for (const c of r.cells) {
        const d = Math.hypot(c[0] - at.x, c[1] - at.z);
        if (d > 1.35) continue;
        let v = -Math.abs(d - 0.85) * 1.5 + rng() * 0.8;
        for (const o of alive) if (o !== m && Math.hypot(c[0] - o.body.position.x, c[1] - o.body.position.z) < 1.4) v += 0.6;
        spots.push([v, c]);
      }
    }
    if (!spots.length) { for (let i = 0; i < 20; i++) sim.step(); continue; }
    spots.sort((a, b) => b[0] - a[0]);
    if (!walk(sim, r.path(...spots[0][1]), 900)) { for (let i = 0; i < 20; i++) sim.step(); if (rng() < 0.3) return { won: false, why: 'stuck', sim }; continue; }
    while (sim.time < dropAt && sim.state === 'play') sim.step();
    if (!sim.placeBomb()) { for (let i = 0; i < 30; i++) sim.step(); continue; }
    const e = reach(sim, sim.hero.x, sim.hero.z), hx = sim.hero.x, hz = sim.hero.z;
    const safe = e.cells.filter(c => Math.hypot(c[0] - hx, c[1] - hz) > TUNE.blast + 0.5).map(c => [e.path(...c), c]).sort((a, b) => a[0].length - b[0].length)[0];
    if (safe) walk(sim, safe[0], 200);
    for (let i = 0; i < 800 && sim.state === 'play' && (sim.bombs.length || sim.quiet < 0.3); i++) sim.step();
  }
  for (let i = 0; i < 400 && sim.state === 'play'; i++) sim.step();
  return { won: sim.state === 'won', why: sim.why, sim };
}

LEVELS.forEach((level, n) => {
  if (only && only !== n + 1) return;
  // wake every crate and see whether the pile holds
  const s = new Sim({ ...level, walkers: [] }, seeded(1)), all = [...s.crates]; s.crates.forEach(c => c.body.wakeUp()); s.settle();
  let slow = 0; for (let i = 0; i < 300; i++) { const t = process.hrtime.bigint(); s.step(); slow = Math.max(slow, Number(process.hrtime.bigint() - t) / 1e6); }
  const drift = Math.max(0, ...all.map(c => Math.hypot(c.body.position.x - c.x, c.body.position.y - c.y, c.body.position.z - c.z)));
  const onFoot = s.mobs.filter(m => m.alive).length === s.mobs.length && !s.panels.some(p => p.loose || p.falling);

  const wins = {}, why = {}; let best = null;
  const until = Date.now() + 30000; let played = 0;         // stop after 30 seconds a level
  for (let i = 0; i < tries && Date.now() < until; i++, played++) {
    const r = play(level, 1000 * n + i);
    if (r.won) { wins[r.sim.used] = (wins[r.sim.used] || 0) + 1; if (!best || r.sim.used < best) best = r.sim.used; }
    else why[r.why] = (why[r.why] || 0) + 1;
  }
  const ok = best && best <= level.par && drift < 0.1 && onFoot;
  console.log(`${ok ? 'ok ' : 'BAD'} ${n + 1} ${level.name}: ${s.crates.length} crates, drift ${drift.toFixed(3)}, slowest tick ${slow.toFixed(1)} ms, bombs ${level.bombs}, par ${level.par}, best ${best} in ${played} games, wins by bombs used ${JSON.stringify(wins)}, losses ${JSON.stringify(why)}`);
  if (!ok) process.exitCode = 1;
});
