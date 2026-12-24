/* The rules of sewing. Used by the game and by tools/check_levels.js, so both always agree.

   The player sews every marked line once, in any order and from either end. Between two lines the thread runs
   straight behind the cloth, from where one line ended to where the next begins. Both parts use up thread.
   - The needle can't come back up through the hole it just went down.
   - Thread behind the cloth can't pass under a button.
   - A line in the other color needs a new thread. That costs a knot, but the new thread can start anywhere.
   - A patch has to be finished once it is started. */
(function () {
  const KNOT = 1.5;
  const pt = s => ({ x: +s[0], y: +s[1] });
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

  function parse(level) {
    const lines = [], holes = [], index = {};
    const hole = s => { if (index[s] === undefined) { index[s] = holes.length; holes.push(pt(s)); } return index[s]; };
    const add = (list, color, patch) => (list || []).forEach(path => { const p = path.split(' '); for (let k = 1; k < p.length; k++) lines.push({ a: hole(p[k - 1]), b: hole(p[k]), color, patch, len: dist(pt(p[k - 1]), pt(p[k])) }); });
    add(level.lines, 0, -1); add(level.second, 1, -1);
    (level.patches || []).forEach((p, k) => add(p.lines, p.second ? 1 : 0, k));
    return { lines, holes, buttons: (level.buttons || []).map(([x, y, r]) => ({ x, y, r })) };
  }

  function blocked(b, p, q) {
    return b.buttons.some(o => { const dx = q.x - p.x, dy = q.y - p.y, t = Math.max(0, Math.min(1, ((o.x - p.x) * dx + (o.y - p.y) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p.x + dx * t - o.x, p.y + dy * t - o.y) < o.r; });
  }

  // A state is { done: bits of the sewn lines, at: hole the thread went down through or -1, color, patch: the open patch or -1 }
  const fresh = () => ({ done: 0, at: -1, color: -1, patch: -1 });
  // Sewing line n starting from its end a (or from b if flip). Gives { cost, back, why }. why is set if it is not allowed
  function move(b, s, n, flip) {
    const l = b.lines[n], from = flip ? l.b : l.a;
    if (s.done >> n & 1) return { why: 'sewn' };
    if (s.patch >= 0 && l.patch !== s.patch) return { why: 'patch' };
    if (s.at < 0) return { cost: l.len, back: 0 };
    if (l.color !== s.color) return { cost: l.len + KNOT, back: 0, knot: true };
    if (from === s.at) return { why: 'same' };
    if (blocked(b, b.holes[s.at], b.holes[from])) return { why: 'button' };
    const back = dist(b.holes[s.at], b.holes[from]);
    return { cost: l.len + back, back };
  }
  function sew(b, s, n, flip) {
    const l = b.lines[n], done = s.done | 1 << n;
    const open = l.patch >= 0 && b.lines.some((q, k) => q.patch === l.patch && !(done >> k & 1));
    return { done, at: flip ? l.a : l.b, color: l.color, patch: open ? l.patch : -1 };
  }
  const finished = (b, s) => s.done === (1 << b.lines.length) - 1;

  // The least thread that finishes the picture from here, and the lines in order
  function best(b, start) {
    const memo = new Map();
    const go = s => {
      if (finished(b, s)) return { cost: 0 };
      const key = s.done * 64 + s.at + 1 + (s.color > 0 ? 32 : 0); let r = memo.get(key); if (r) return r;
      r = { cost: Infinity };
      for (let n = 0; n < b.lines.length; n++) for (const flip of [false, true]) {
        const m = move(b, s, n, flip); if (m.why) continue;
        const rest = go(sew(b, s, n, flip)); if (m.cost + rest.cost < r.cost - 1e-9) r = { cost: m.cost + rest.cost, n, flip, rest };
      }
      memo.set(key, r); return r;
    };
    const r = go(start || fresh()), order = [];
    for (let q = r; q && q.n !== undefined; q = q.rest) order.push([q.n, q.flip]);
    return { cost: r.cost, order };
  }

  const api = { KNOT, parse, fresh, move, sew, finished, best, blocked, dist };
  if (typeof module !== 'undefined') module.exports = api; else window.SIM = api;
})();
