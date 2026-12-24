/* Finds the fewest hooks for a pond, and lets careless players try it. */
const SIM = require('../sim.js');
const bits = m => { let n = 0; while (m) { m &= m - 1; n++; } return n; };
function solve(level, max = 7) {
  const p = SIM.pond(level), dead = new Map(), seen = new Map();
  const casts = (t, left) => { const k = left * 64 + t % p.cycle; let c = seen.get(k); if (!c) seen.set(k, c = p.casts(t, left).sort((a, b) => bits(b) - bits(a))); return c; };
  const go = (t, left, h) => {
    if (!left) return [];
    if (h * 5 < bits(left)) return null;
    const k = left * 64 + t % p.cycle; if ((dead.get(k) || 0) >= h) return null;
    for (const c of casts(t, left)) { const r = go(t + 1, left & ~c, h - 1); if (r) return [c, ...r]; }
    dead.set(k, h); return null;
  };
  let best = null; for (let h = 1; h <= max && !best; h++) best = go(0, p.all, h);
  // greedy: always the longest line in sight. random: starts anywhere and goes on until it can't
  const play = (greedy, rnd) => {
    let left = p.all, t = 0;
    for (; t < level.hooks && left; t++) {
      if (greedy) { const c = casts(t, left), n = bits(c[0]), top = c.filter(q => bits(q) === n); left &= ~top[rnd() * top.length | 0]; }
      else {
        const f = p.fish.filter(q => left >> q.i & 1), low = Math.min(...f.map(q => p.size(q, t))), pick = f.filter(q => p.size(q, t) === low);
        let i = pick[rnd() * pick.length | 0].i, line = 1 << i, n;
        while ((n = p.next(t, i, left, line)).length) { i = n[rnd() * n.length | 0]; line |= 1 << i; }
        left &= ~line;
      }
    }
    return !left;
  };
  const rate = (greedy, n = 600) => { let s = 7, w = 0; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let k = 0; k < n; k++) w += play(greedy, rnd); return Math.round(w / n * 100); };
  return { p, best, rate };
}
module.exports = { solve, bits };
