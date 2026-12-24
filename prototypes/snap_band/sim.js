/* The rules of Snap Band. Used by the game and by tools/check_levels.js, so both always agree.

   Balls sit in columns, and every other column is half a ball higher, so they pack like honeycomb.
   Lengths are in balls: one ball is 1 wide. x goes right, y goes up from the floor.
   A band is the tightest loop around the chosen balls. Pegs can not be inside it, so it bends around them. */
(function () {
  const COLS = 7, ROWS = 8, DX = Math.sqrt(3) / 2, REACH = .55, CLEAR = .62;       // REACH: how close to the loop counts as inside
  const size = c => c % 2 ? ROWS - 1 : ROWS;
  const px = c => c * DX, py = (c, r) => r + (c % 2 ? .5 : 0);
  const rnd = (seed, c, n) => { let t = (seed * 7919 + c * 104729 + n * 1299709) | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  function start(level) {
    const s = { level, seed: level.seed, cols: [], drawn: Array(COLS).fill(0), left: level.snaps, used: 0, got: {}, order: 0, id: 0, lost: '', won: false };
    for (let c = 0; c < COLS; c++) {
      s.cols.push([]);
      for (let r = 0; r < size(c); r++) s.cols[c].push(level.pegs && level.pegs.some(p => p[0] === c && p[1] === r) ? { k: 'peg', id: s.id++ } : fresh(s, c));
    }
    for (const [c, r, fuse] of level.bombs || []) s.cols[c][r] = { k: 'bomb', fuse, id: s.id++ };
    return s;
  }
  function fresh(s, c) { const q = rnd(s.seed, c, s.drawn[c]++); return { k: s.level.colors[q * s.level.colors.length | 0], id: s.id++ }; }
  const copy = s => ({ ...s, cols: s.cols.map(a => a.map(b => ({ ...b }))), drawn: [...s.drawn], got: { ...s.got } });

  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  function hull(pts) {                                                      // counterclockwise, only the corners
    const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    if (p.length < 3) return p;
    const half = q => { const h = []; for (const t of q) { while (h.length > 1 && cross(h[h.length - 2], h[h.length - 1], t) <= 1e-9) h.pop(); h.push(t); } h.pop(); return h; };
    return half(p).concat(half(p.reverse()));
  }
  function toEdge(p, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0;
    return { d: Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy), t };
  }
  function within(p, poly) {                                                // how far outside the loop a point is. Negative is inside
    let d = 9, odd = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i], b = poly[j]; d = Math.min(d, toEdge(p, a, b).d);
      if (a[1] > p[1] !== b[1] > p[1] && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) odd = !odd;
    }
    return odd ? -d : d;
  }
  // The loop around some points. stuck: a peg it can't get around
  function loop(points, pegs) {
    let poly = hull(points), stuck = null; const whole = poly;
    for (const g of pegs) {
      if (within(g, poly) >= CLEAR - .001) continue;
      let best = null;
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!l) continue;
        const n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l], e = toEdge(g, a, b), v = [g[0] + n[0] * CLEAR, g[1] + n[1] * CLEAR], deep = (v[0] - a[0]) * n[0] + (v[1] - a[1]) * n[1];
        if (e.t < .05 || e.t > .95 || deep <= 0 || whole.length < 3 || within(v, whole) > -.02) continue;
        const cut = points.some(p => within(p, [a, v, b]) < -.05);
        if (!cut && (!best || deep < best.deep)) best = { deep, i, v };
      }
      if (best) poly = [...poly.slice(0, best.i + 1), best.v, ...poly.slice(best.i + 1)]; else stuck = g;
    }
    return { poly, stuck };
  }

  const pegsOf = s => s.pegs || (s.pegs = (s.level.pegs || []).map(([c, r]) => [px(c), py(c, r)]));
  function all(s) { const o = []; s.cols.forEach((a, c) => a.forEach((b, r) => { if (b.k !== 'peg') o.push({ c, r, b, x: px(c), y: py(c, r) }); })); return o; }
  const want = s => s.level.orders ? s.level.orders[s.order] : null;

  // What a band around these squares would do. chosen: [[column, row], ...]
  function band(s, chosen, balls) {
    const { poly, stuck } = loop(chosen.map(([c, r]) => [px(c), py(c, r)]), pegsOf(s)), inside = [], count = {};
    for (const q of balls || all(s)) if (within([q.x, q.y], poly) < REACH) { inside.push(q); count[q.b.k] = (count[q.b.k] || 0) + 1; }
    const first = s.cols[chosen[0][0]][chosen[0][1]].k, kinds = Object.keys(count), o = want(s);
    const fits = !!o && !stuck && kinds.length === Object.keys(o).length && kinds.every(k => o[k] === count[k]);
    const plain = !stuck && kinds.length === 1 && !count.bomb && inside.length >= 3;
    const mixed = o && !(kinds.length === 1);
    const bad = fits ? [] : inside.filter(q => q.b.k === 'bomb' || (mixed ? !o[q.b.k] || count[q.b.k] > o[q.b.k] : q.b.k !== first));
    return { chosen, poly, stuck, inside, count, bad, fits, ok: fits || plain };
  }

  // Pops a band that is ok. Returns what happened, for the drawing
  function snap(s, bd) {
    if (!bd.ok) throw Error('this band can not be snapped');
    const gone = new Set(bd.inside.map(q => q.b.id)), out = { popped: bd.inside, doused: [], fell: [], free: false, order: bd.fits };
    for (const q of all(s)) if (q.b.k === 'bomb' && bd.inside.some(p => Math.hypot(p.x - q.x, p.y - q.y) < 1.05)) { gone.add(q.b.id); out.doused.push(q); }
    s.left--; s.used++;
    if (s.level.orders) { if (bd.fits) s.order++; } else for (const q of bd.inside) { s.got[q.b.k] = (s.got[q.b.k] || 0) + 1; s.got.any = (s.got.any || 0) + 1; }
    if (!bd.fits && bd.inside.length >= 6) { s.left++; out.free = true; }
    let bomb = s.level.more && s.level.more[s.used];
    s.cols.forEach((a, c) => {
      const keep = a.filter(b => b.k !== 'peg' && !gone.has(b.id)), slots = a.map((b, r) => b.k === 'peg' ? -1 : r).filter(r => r >= 0);
      slots.forEach((r, n) => { if (n < keep.length) a[r] = keep[n]; else { a[r] = fresh(s, c); if (bomb && n === slots.length - 1) { a[r].k = 'bomb'; a[r].fuse = bomb + 1; bomb = 0; } out.fell.push(a[r].id); } });
    });
    for (const q of all(s)) if (q.b.k === 'bomb' && --q.b.fuse <= 0) { s.lost = 'bomb'; out.blew = q; }
    s.won = s.level.orders ? s.order >= s.level.orders.length : Object.entries(s.level.goal).every(([k, n]) => (s.got[k] || 0) >= n);
    if (s.won) s.lost = ''; else if (!s.lost && s.left <= 0) s.lost = 'snaps';
    return out;
  }

  // Every band worth trying, grown ball by ball
  function moves(s, most = 500) {
    const balls = all(s), o = want(s), seen = new Set(), out = [], queue = [];
    const add = list => { const bd = band(s, list, balls); if (bd.stuck || bd.count.bomb) return;
      const one = Object.keys(bd.count).length === 1, part = o && Object.entries(bd.count).every(([k, n]) => (o[k] || 0) >= n); if (!one && !part) return;
      const key = bd.inside.map(q => q.b.id).sort((a, b) => a - b).join(); if (seen.has(key)) return; seen.add(key);
      if (bd.ok) out.push(bd); queue.push(bd); };
    for (const q of balls) if (q.b.k !== 'bomb') add([[q.c, q.r]]);
    for (let n = 0; n < queue.length && n < most; n++) { const bd = queue[n];
      for (const q of balls) if (q.b.k !== 'bomb' && !bd.inside.includes(q) && bd.inside.some(p => Math.hypot(p.x - q.x, p.y - q.y) < 1.8)) add([...bd.inside.map(p => [p.c, p.r]), [q.c, q.r]]); }
    return out;
  }
  // When nothing can be popped the box gets a shake: same places, new colors
  function shake(s) { all(s).forEach(q => { if (q.b.k !== 'bomb') q.b.k = fresh(s, q.c).k; }); }

  const api = { COLS, ROWS, DX, REACH, size, px, py, start, copy, all, want, band, loop, snap, moves, shake };
  if (typeof module !== 'undefined') module.exports = api; else window.SIM = api;
})();
