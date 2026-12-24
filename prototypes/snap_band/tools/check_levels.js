/* Plays every level without graphics, by the game's own rules.
     planner   looks several snaps ahead. If it wins, the level can be won
     sensible  takes the most useful band it sees right now
     careless  takes any band that works, without looking at the goal
   Fails if the planner can't win a level.
     node tools/check_levels.js [level number] [games per level] */
const { Worker, isMainThread, parentPort } = require('worker_threads'), os = require('os');
const SIM = require('../sim.js'), LEVELS = require('../levels.js'), only = +process.argv[2] || 0, GAMES = +process.argv[3] || 30;
let seed = 1; const rand = () => { seed = Math.imul(seed ^ seed >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((seed ^ seed >>> 13) >>> 0) / 4294967296; };

function options(s, most) { let m = SIM.moves(s, most); for (let k = 0; !m.length && k < 9; k++) { SIM.shake(s); m = SIM.moves(s, most); } return m; }
function worth(s, bd) {
  const L = s.level, near = SIM.all(s).filter(q => q.b.k === 'bomb' && bd.inside.some(p => Math.hypot(p.x - q.x, p.y - q.y) < 1.05)).reduce((a, q) => a + 9 / q.b.fuse, 0);
  if (L.orders) return (bd.fits ? 20 : 0) + near;
  const k = L.goal.any ? 'any' : bd.inside[0].b.k, need = Math.max(0, (L.goal[k] || 0) - (s.got[k] || 0));
  return Math.min(need, bd.inside.length) + (bd.inside.length >= 6 ? 3 : 0) + near;
}
function play(level, careless) {
  const s = SIM.start(level);
  while (!s.won && !s.lost) { const m = options(s, 160); SIM.snap(s, careless ? m[rand() * m.length | 0] : m.map(bd => [worth(s, bd) + rand() * 3, bd]).sort((a, b) => b[0] - a[0])[0][1]); }
  return s.won;
}
function plan(level) {                                                      // keeps the most promising boards after every snap
  let front = [SIM.start(level)];
  const score = s => (s.level.orders ? s.order * 12 : Object.entries(s.level.goal).reduce((a, [k, n]) => a + Math.min(n, s.got[k] || 0), 0)) + s.left * 2 - SIM.all(s).reduce((a, q) => a + (q.b.k === 'bomb' ? 4 / q.b.fuse : 0), 0) + rand();
  for (let n = 1; front.length && n < 30; n++) {
    const next = [];
    for (const s of front) for (const bd of options(s, 160).map(b => [worth(s, b) + rand() * 4, b]).sort((a, b) => b[0] - a[0]).slice(0, 14)) {
      const t = SIM.copy(s); SIM.snap(t, SIM.band(t, bd[1].chosen));
      if (t.won) return { snaps: n, left: t.left }; if (!t.lost) next.push(t);
    }
    front = next.map(s => [score(s), s]).sort((a, b) => b[0] - a[0]).slice(0, 14).map(q => q[1]);
  }
  return null;
}
function check(n) {
  const L = LEVELS[n], t = Date.now(), p = plan(L); let a = 0, c = 0;
  for (let k = 0; k < GAMES; k++) { a += play(L, false); c += play(L, true); }
  return { n, bad: !p, text: `${n + 1} ${L.name.padEnd(13)} ${p ? `can be won in ${p.snaps} of ${L.snaps} snaps` : 'NOT WON BY THE PLANNER'}   sensible ${Math.round(a / GAMES * 100)}%   careless ${Math.round(c / GAMES * 100)}%   (${Date.now() - t} ms)` };
}
if (!isMainThread) parentPort.on('message', n => parentPort.postMessage(check(n)));
else {
  const todo = LEVELS.map((_, n) => n).filter(n => !only || only === n + 1), total = todo.length, out = [];
  for (let k = Math.min(total, Math.max(1, os.cpus().length >> 1)); k > 0; k--) {
    const w = new Worker(__filename, { argv: process.argv.slice(2) }), next = () => todo.length ? w.postMessage(todo.pop()) : w.terminate();
    w.on('error', e => { throw e; });
    w.on('message', r => { out.push(r); next(); if (out.length === total) { out.sort((x, y) => x.n - y.n).forEach(o => console.log(o.text)); process.exitCode = out.some(o => o.bad) ? 1 : 0; } });
    next();
  }
}
