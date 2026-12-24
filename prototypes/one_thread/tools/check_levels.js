/* Finds the least thread that finishes each picture, and how often two simple players would win:
   one who always takes the nearest line, and one who sews at random. Fails if a picture can't be finished.
     node tools/check_levels.js */
const SIM = require('../sim.js'), LEVELS = require('../levels.js'), TRIES = 3000;
let bad = 0;
LEVELS.forEach((L, i) => {
  const b = SIM.parse(L), r = SIM.best(b);
  const play = near => {
    let s = SIM.fresh(), left = L.thread, used = 0;
    while (!SIM.finished(b, s)) {
      let ways = []; b.lines.forEach((_, n) => [false, true].forEach(f => { const m = SIM.move(b, s, n, f); if (!m.why && m.cost <= left + 1e-6) ways.push({ n, f, c: m.cost, trip: m.cost - b.lines[n].len }); }));
      if (!ways.length) return false;
      if (near) { const t = Math.min(...ways.map(w => w.trip)); ways = ways.filter(w => w.trip < t + 1e-6); }
      const w = ways[Math.random() * ways.length | 0]; left -= w.c; s = SIM.sew(b, s, w.n, w.f);
    }
    return true;
  };
  const pct = near => { let k = 0; for (let t = 0; t < TRIES; t++) k += play(near); return (100 * k / TRIES).toFixed(0).padStart(3) + '%'; };
  const ok = r.cost <= L.thread; if (!ok) bad++;
  console.log(`${String(i + 1).padStart(2)} ${L.name.padEnd(13)} ${String(b.lines.length).padStart(2)} lines, needs ${r.cost.toFixed(1)}, spool ${L.thread}, spare ${((L.thread / r.cost - 1) * 100).toFixed(0).padStart(3)}%   nearest-first wins ${pct(true)}, random wins ${pct(false)}  ${ok ? 'ok' : 'CAN NOT BE WON'}`);
});
process.exit(bad ? 1 : 0);
