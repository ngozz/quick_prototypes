/* The rules of the pond. Used by the game and by tools/check_levels.js, so both always agree.

   The pond is 100 wide and 120 deep. A line goes from fish to fish, each one size bigger than the last.
   It can't pass over a fish that is not on it, over rocks, or over the shark. Each cast uses one hook.
   After every cast the shark takes one step along its route and puffer fish change size. */
(function () {
  const LONG = [0, 4.6, 6, 7.9, 10.2, 13], TALL = .62;                    // half a fish, by size. Height compared with length
  const SHARK = { a: 13.5, b: 5.5 };
  const oval = size => ({ a: LONG[size], b: LONG[size] * TALL });

  // Does the line from p to q pass over an oval at c? Its edges may be brushed
  function over(p, q, c, a, b) {
    const x1 = (p.x - c.x) / a, y1 = (p.y - c.y) / b, dx = (q.x - p.x) / a, dy = (q.y - p.y) / b;
    const t = Math.max(0, Math.min(1, -(x1 * dx + y1 * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(x1 + dx * t, y1 + dy * t) < .84;
  }

  function pond(level) {
    const fish = level.fish.map(([x, y, size, other], i) => ({ i, x, y, sizes: [size, other || size], puffer: !!other }));
    const rocks = (level.rocks || []).map(([x, y, r]) => ({ x, y, r })), route = (level.shark || []).map(([x, y]) => ({ x, y }));
    const cycle = Math.max(1, route.length) * (route.length % 2 === 0 && route.length ? 1 : 2);   // turns until the pond looks the same again
    const size = (f, t) => f.sizes[t % 2], shark = t => route.length ? route[t % route.length] : null;
    // links[t][i]: every fish j that could follow i, what is always in the way, and which fish are in the way for now
    const links = Array.from({ length: cycle }, (_, t) => fish.map(p => fish.filter(q => size(q, t) === size(p, t) + 1).map(q => {
      const rock = rocks.findIndex(r => over(p, q, r, r.r, r.r)), s = shark(t);
      let fishy = 0; for (const f of fish) if (f !== p && f !== q) { const o = oval(size(f, t)); if (over(p, q, f, o.a, o.b)) fishy |= 1 << f.i; }
      return { j: q.i, rock, shark: !!s && over(p, q, s, SHARK.a, SHARK.b), fishy };
    })));
    const all = (1 << fish.length) - 1;
    // Fish that can be added after i. left: fish still in the pond, line: fish already on the line, which don't block
    const next = (t, i, left, line) => links[t % cycle][i].filter(l => left >> l.j & 1 && l.rock < 0 && !l.shark && !(l.fishy & left & ~line)).map(l => l.j);
    // Every set of fish that one cast could bring in
    function casts(t, left) {
      const out = new Set();
      const go = (i, line) => { out.add(line); for (const j of next(t, i, left, line)) go(j, line | 1 << j); };
      for (const f of fish) if (left >> f.i & 1) go(f.i, 1 << f.i);
      return [...out];
    }
    return { fish, rocks, route, cycle, size, shark, links, all, next, casts, hooks: level.hooks };
  }
  const api = { LONG, TALL, SHARK, oval, over, pond };
  if (typeof module !== 'undefined') module.exports = api; else window.SIM = api;
})();
