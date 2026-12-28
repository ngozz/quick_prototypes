/* Burn Down: the rules, with no graphics. game.js draws what happens here and tools/check_levels.js plays it in Node.

   A tower is a stack of cells. A burning cell loses its corner posts one by one. With two posts gone it gives way and
   everything above it (a "chunk") tips over towards the missing side. A chunk that meets another tower knocks it over
   in the same direction and lights it. Cells that hit the ground break into planks. */
(function (root) {
'use strict';
if (!root.THREE && typeof require !== 'undefined') { root.window ||= root; require('./three.min.js'); }      // three.js puts itself on window
const T = root.THREE, V = (x, y, z) => new T.Vector3(x, y, z), UP = V(0, 1, 0);
const CFG = {
  F: 1.5,            // height of one floor
  G: 15,             // gravity
  BREAK: 1.5,        // seconds until a burning post gives way
  CLIMB: .4,         // seconds for fire to climb one floor
  SIDE: .95,         // seconds for fire to reach the next corner
  HOP: 1.25,         // a ninja jumps off after this long in a burning room
  FLY: .36,          // how long a match is in the air
  BOOM: 2.7,         // reach of a powder barrel
};
const HT = { w: CFG.F, s: CFG.F, r: 1.25, p: .7 };                     // cell heights: wood, stone, roof, platform
const CORNER = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
const _a = V(), _b = V(), _q = new T.Quaternion(), _q2 = new T.Quaternion();

/* ---------- the planks each kind of cell is made of: [centre x y z, size x y z, turn x y z, colour] ---------- */
function planksOf(type, w, trim) {
  const P = [], add = (x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0, c = 'wood') => P.push({ p: [x, y, z], s: [sx, sy, sz], r: [rx, ry, rz], c });
  const h = HT[type], y0 = -h / 2, W = w * 2;
  if (type === 's') {
    for (let k = 0; k < 3; k++) { const y = y0 + .25 + k * .5, o = k % 2 ? 1 : -1;
      add(o * .16, y, -w + .2, W - .34, .47, .4, 0, 0, 0, 'stone'); add(-o * .16, y, w - .2, W - .34, .47, .4, 0, 0, 0, 'stone');
      add(-w + .2, y, o * .16, .4, .47, W - .34, 0, 0, 0, 'stone'); add(w - .2, y, -o * .16, .4, .47, W - .34, 0, 0, 0, 'stone'); }
    return P;
  }
  if (type === 'r') {
    const a = .72, L = (w + .32) / Math.cos(a);
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const d = (k + .5) / 3 * L; add(s * Math.cos(a) * d, y0 + 1.2 - Math.sin(a) * d, 0, L / 3 + .05, .12, W + .55, 0, 0, -s * a, trim); }
    for (const z of [-w, w]) { add(0, y0 + .2, z, W * .9, .4, .1, 0, 0, 0, 'wood'); add(0, y0 + .56, z, W * .5, .34, .1, 0, 0, 0, 'wood'); }
    add(0, y0 + 1.24, 0, .2, .2, W + .75, 0, 0, 0, 'dark');
    return P;
  }
  for (let k = -1; k < 2; k++) add(0, y0 + .06, k * W / 3, W + .16, .12, W / 3 - .03, 0, 0, 0, 'floor');
  const ph = type === 'p' ? h : h - .1;
  for (const [cx, cz] of CORNER) add(cx * w * .92, y0 + ph / 2, cz * w * .92, .2, ph, .2, 0, 0, 0, 'dark');
  if (type === 'p') { for (const s of [-1, 1]) { add(0, y0 + .52, s * w * .92, W, .11, .11); add(s * w * .92, y0 + .52, 0, .11, .11, W); } return P; }
  for (const s of [-1, 1]) { add(0, h / 2 - .1, s * w * .92, W + .1, .17, .17, 0, 0, 0, 'wood'); add(s * w * .92, h / 2 - .1, 0, .17, .17, W + .1, 0, 0, 0, 'wood'); }
  const bh = h * .5, ang = Math.atan2(bh, W * .86), bl = Math.hypot(bh, W * .86);
  for (const s of [-1, 1]) { add(0, y0 + bh / 2 + .1, s * w * .92, bl, .1, .09, 0, 0, s * ang); add(0, y0 + bh / 2 + .1, s * w * .92, bl, .1, .07, 0, 0, -s * ang); add(s * w * .92, y0 + bh / 2 + .1, 0, .08, .1, bl, s * ang, 0, 0); }
  if (trim) for (const s of [-1, 1]) { add(0, h / 2 - .02, s * (w + .22), W + .8, .09, .62, s * .5, 0, 0, trim); add(s * (w + .22), h / 2 - .02, 0, .62, .09, W + .8, 0, 0, -s * .5, trim); }
  return P;
}

/* ---------- set up a level ---------- */
function make(L, seed = 1, on = () => {}) {
  let sd = seed * 7919 + 13; const R = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296;
  const S = { L, t: 0, on, R, rr: (a, b) => a + R() * (b - a), matches: L.m, used: 0, isle: L.isle || 8, towers: [], cells: [], planks: [], loose: [], guys: [], props: [], bridges: [],
    chunks: [], free: [], throws: [], rockets: [], patches: [], late: [], left: 0, pile: new Float32Array(48 * 48), heat: 0, last: false };
  const guy = (cell, x, y, z) => { const g = { cell, lp: V(x, y, z), pos: V(), st: cell ? 'in' : 'ground', a: S.rr(-.6, .6), ph: R() * 9, v: V(), id: S.guys.length }; if (cell) cell.guys.push(g); else g.pos.set(x, y, z); S.guys.push(g); S.left++; };
  L.towers.forEach(([x, z, spec, o = {}], ti) => {
    const w = o.w || .95, rot = (o.rot || 0) * Math.PI / 180, t = { i: ti, x, z, w, rot, cells: [], q: new T.Quaternion().setFromAxisAngle(UP, rot) };
    let y = 0;
    spec.split(' ').forEach((code, f) => {
      const type = code[0], h = HT[type], c = { t, f, type, w, h, y0: y, st: 'stand', posts: [], lit: 0, planks: [], guys: [], load: /b/.test(code) ? 'b' : /f/.test(code) ? 'f' : '', pos: V(x, y + h / 2, z), q: t.q.clone(), v: V(), av: V(), lean: V(), fire: false };
      for (const [cx, cz] of CORNER) { const p = V(cx * w * .92, 0, cz * w * .92).applyQuaternion(t.q); c.posts.push({ x: x + p.x, z: z + p.z, dx: p.x, dz: p.z, lit: 0, gone: false, k: S.rr(.92, 1.1) }); }
      for (const d of planksOf(type, w, o.trim)) { const k = { c, col: d.c, lp: V(...d.p), lq: new T.Quaternion().setFromEuler(new T.Euler(...d.r)), h: V(...d.s).multiplyScalar(.5), pos: V(), q: new T.Quaternion(), v: V(), av: V(), st: 'cell', fire: 0, char: 0, tint: S.rr(.82, 1.1), post: -1 };
        if (d.c === 'dark' && type !== 'r') k.post = CORNER.findIndex(e => e[0] * d.p[0] > 0 && e[1] * d.p[2] > 0);
        c.planks.push(k); S.planks.push(k); }
      const n = +(code.match(/\d/) || [0])[0]; const spots = n === 1 ? [[0, .35]] : n === 2 ? [[-.45, .3], [.45, .1]] : n === 3 ? [[-.5, .4], [.5, .35], [0, -.35]] : [[-.5, .5], [.5, .45], [-.4, -.4], [.45, -.45]];
      for (let i = 0; i < n; i++) guy(c, spots[i][0] * w * (c.load ? 1.25 : 1), -h / 2 + (type === 'r' ? 1.3 : .12), spots[i][1] * w);
      t.cells.push(c); S.cells.push(c); y += h;
    });
    t.h = y; S.towers.push(t);
  });
  for (const [kind, x, z] of L.props || []) S.props.push({ kind, x, z, lit: 0, gone: false, r: kind === 'tree' ? .5 : kind === 'hay' ? .6 : .4, s: S.rr(.85, 1.2) });
  for (const [x, z] of L.guys || []) guy(null, x, 0, z);
  for (const [a, fa, b, fb] of L.bridges || []) {
    const A = S.towers[a].cells[fa], B = S.towers[b].cells[fb], d = V(B.pos.x - A.pos.x, 0, B.pos.z - A.pos.z), len = d.length(); d.normalize();
    const p0 = V(A.pos.x, A.y0 + .06, A.pos.z).addScaledVector(d, A.w + .1), p1 = V(B.pos.x, B.y0 + .06, B.pos.z).addScaledVector(d, -B.w - .1), n = Math.max(3, Math.round(p0.distanceTo(p1) / .34)), br = { A, B, segs: [], cut: false };
    const q = new T.Quaternion().setFromUnitVectors(V(1, 0, 0), d);
    for (let i = 0; i < n; i++) { const u = (i + .5) / n, k = { c: null, col: 'wood', h: V(p0.distanceTo(p1) / n / 2 - .02, .05, .36), pos: p0.clone().lerp(p1, u), q: q.clone(), v: V(), av: V(), st: 'bridge', fire: 0, char: 0, tint: S.rr(.85, 1.1), post: -1, lit: 0 }; k.pos.y -= Math.sin(u * Math.PI) * .28; br.segs.push(k); S.planks.push(k); }
    S.bridges.push(br); void len;
  }
  for (const c of S.cells) place(c);
  return S;
}
function place(c) {
  for (const k of c.planks) { k.pos.copy(k.lp).applyQuaternion(c.q).add(c.pos); k.q.copy(c.q).multiply(k.lq); }
  for (const g of c.guys) g.pos.copy(g.lp).applyQuaternion(c.q).add(c.pos);
}

/* ---------- fire ---------- */
const burns = c => c.type !== 's';
function light(S, c, i, delay = 0) { const p = c.posts[i]; if (c.st !== 'stand' || !burns(c) || p.lit) return; p.lit = S.t + delay; if (!c.lit || p.lit < c.lit) c.lit = p.lit; c.fire = true; S.on('light', c, p); }
function lightAll(S, c, d = 0) { for (let i = 0; i < 4; i++) light(S, c, i, d + i * .07); }
function lightProp(S, p, d = 0) { if (!p.gone && !p.lit) { p.lit = S.t + d; S.on('prop', p); } }
function ignite(S, x, y, z, r) {
  for (const c of S.cells) if (c.st === 'stand' && burns(c) && y > c.y0 - r && y < c.y0 + c.h + r) c.posts.forEach((p, i) => { const dy = Math.max(0, c.y0 - y, y - c.y0 - c.h); if (Math.hypot(p.x - x, p.z - z, dy) < r) light(S, c, i, .05); });
  if (y < 2.4) { for (const p of S.props) if (Math.hypot(p.x - x, p.z - z) < r + p.r) lightProp(S, p, .1);
    for (const g of S.guys) if (g.st === 'ground' && Math.hypot(g.pos.x - x, g.pos.z - z) < r * .8) fling(S, g, V(g.pos.x - x, 0, g.pos.z - z).normalize().multiplyScalar(2)); }
  for (const b of S.bridges) if (!b.cut) for (const k of b.segs) if (!k.lit && Math.hypot(k.pos.x - x, k.pos.y - y, k.pos.z - z) < r) k.lit = S.t;
}
/* A match on a cell burns the side it hit, so that side gives way first. dir: which side, as seen by the player */
function lightSide(S, c, dir) { const o = [0, 1, 2, 3].sort((a, b) => c.posts[b].dx * dir.x + c.posts[b].dz * dir.z - c.posts[a].dx * dir.x - c.posts[a].dz * dir.z); light(S, c, o[0]); light(S, c, o[1], .08); }
function throwAt(S, a) { if (S.matches < 1) return false; S.matches--; S.used++; S.throws.push({ ...a, t: CFG.FLY }); return true; }      // a: { cell, dir } or { prop } or nothing, and x, y, z
function land(S, a) {
  S.on('land', a);
  if (a.prop && !a.prop.gone) return lightProp(S, a.prop);
  if (a.cell && a.cell.st === 'stand') { if (a.cell.type === 's') return S.on('fizz', a); return lightSide(S, a.cell, a.dir); }
  ignite(S, a.x, a.y, a.z, 1.25); if (a.y < 1) S.patches.push({ x: a.x, z: a.z, r: 1.25, end: S.t + 1.6 });
}

/* ---------- people ---------- */
function fling(S, g, v) { if (g.st === 'fly' || g.st === 'out') return; g.st = 'fly'; if (g.cell) { g.cell.guys.splice(g.cell.guys.indexOf(g), 1); g.cell = null; } g.v.copy(v); g.v.y = Math.max(g.v.y, 0) + S.rr(5, 7.5); g.spin = S.rr(-9, 9); g.t0 = S.t; S.left--; S.on('fling', g); }

/* ---------- breaking ---------- */
function loosen(S, k, v, av, fire) { if (k.st === 'fly') return; k.st = 'fly'; k.v.copy(v); k.av.copy(av); k.c = null; if (fire && k.col !== 'stone') k.fire = S.t + S.rr(1.8, 3.4); S.loose.push(k); }
function shatter(S, c, power, fire) {
  if (c.st === 'gone') return; c.st = 'gone'; const v = V(), av = V();
  for (const k of c.planks) { v.copy(k.pos).sub(c.pos); av.copy(v); v.multiplyScalar(power * S.rr(.5, 1.5)).addScaledVector(c.v, .45); v.y = Math.abs(v.y) * .8 + S.rr(0, power * .9); loosen(S, k, v, av.set(S.rr(-6, 6), S.rr(-6, 6), S.rr(-6, 6)), fire); }
  c.planks = []; for (const g of [...c.guys]) fling(S, g, v.copy(c.v).multiplyScalar(.35).add(_a.set(S.rr(-2, 2), 0, S.rr(-2, 2))));
  if (c.load) { const l = c.load; c.load = ''; later(S, .06, () => l === 'b' ? boom(S, c.pos.clone(), null) : rockets(S, c.pos.clone())); }
  for (const b of S.bridges) if (!b.cut && (b.A === c || b.B === c)) snap(S, b);
}
function later(S, d, f) { S.late.push({ t: S.t + d, f }); }
function snap(S, b) { b.cut = true; for (const k of b.segs) loosen(S, k, _a.set(S.rr(-1, 1), S.rr(0, 1.5), S.rr(-1, 1)), _b.set(S.rr(-4, 4), S.rr(-4, 4), S.rr(-4, 4)), !!k.lit); }
/* Cell c gives way and everything above tips over towards dir */
function collapse(S, c, dir, spin = .16) {
  const t = c.t, up = t.cells.filter(e => e.f > c.f && e.st === 'stand'), fire = c.fire || up.some(e => e.fire), d = V(dir.x, 0, dir.z); if (d.lengthSq() < .001) d.set(S.rr(-1, 1), 0, S.rr(-1, 1)); d.normalize();
  const base = c.y0 + c.h; S.on('crack', c, up.length); c.v.set(0, 0, 0); shatter(S, c, 1.6, fire); if (!up.length) return;
  for (const e of up) { e.st = 'chunk'; e.rel = V(e.pos.x - t.x - d.x * c.w, e.y0 + e.h / 2 - base, e.pos.z - t.z - d.z * c.w); for (const b of S.bridges) if (!b.cut && (b.A === e || b.B === e)) snap(S, b); }
  S.chunks.push({ t, cells: up, dir: d, axis: V(d.z, 0, -d.x), pivot: V(t.x + d.x * c.w, base, t.z + d.z * c.w), drop: c.h, th: .02 + Math.min(.1, c.lean.length() * .05), om: spin, H: up.reduce((a, e) => a + e.h, 0), fire, wood: up.filter(e => e.type !== 'r' && e.type !== 'p').length });
}
/* Something heavy hits tower t at floor f */
function topple(S, t, f, dir, fire, hard) {
  const st = t.cells.filter(e => e.st === 'stand'), w = st.filter(e => e.type === 'w'); if (!st.length) return;
  const k = w.find(e => e.f >= f - (hard ? 9 : 2)) || w[w.length - 1];
  S.on('hit', t, f); if (fire) for (const e of st) if (e.f >= f - 1 && e.f <= f + 1) lightAll(S, e);
  if (k) { if (fire) lightAll(S, k); collapse(S, k, dir, .75); } else { const top = st[st.length - 1]; if (top.type !== 's') { top.v.copy(dir).multiplyScalar(4); shatter(S, top, 3, fire); } }
}
function release(S, ch, slow) {
  const w = V().copy(ch.axis).multiplyScalar(ch.om);
  for (const e of ch.cells) { if (e.st !== 'chunk') continue; e.st = 'free'; e.v.copy(w).cross(_a.copy(e.pos).sub(ch.pivotNow)).multiplyScalar(slow); e.v.x += S.rr(-.5, .5); e.v.z += S.rr(-.5, .5); e.av.copy(w).multiplyScalar(.8); e.fire = e.fire || (ch.fire && burns(e)); e.wide = ch.wood; S.free.push(e); }
  ch.done = true;
}
function touch(S, c, own) {                                                     // a standing cell of another tower that c runs into
  for (const e of S.cells) if (e.st === 'stand' && e.t !== own) { const dx = c.pos.x - e.pos.x, dz = c.pos.z - e.pos.z; if (Math.abs(c.pos.y - e.pos.y) < e.h / 2 + .55) { const ca = Math.cos(e.t.rot), sa = Math.sin(e.t.rot), x = dx * ca - dz * sa, z = dx * sa + dz * ca; if (Math.abs(x) < e.w + .75 && Math.abs(z) < e.w + .75) return e; } }
  return null;
}
function crash(S, c) {                                                          // a cell meets the ground
  const sp = c.v.length(), p = c.pos; S.on('crash', p, sp, c.fire); shatter(S, c, Math.min(4.2, 1.4 + sp * .22), c.fire); if (c.fire) ignite(S, p.x, .4, p.z, 1.75);
  for (const g of S.guys) if (g.st === 'ground' && Math.hypot(g.pos.x - p.x, g.pos.z - p.z) < 1.6) fling(S, g, V(g.pos.x - p.x, 0, g.pos.z - p.z).normalize().multiplyScalar(3));
  for (const q of S.props) if ((q.kind === 'barrel' || q.kind === 'works') && Math.hypot(q.x - p.x, q.z - p.z) < 1.5) lightProp(S, q);
}
/* Powder barrel. c: the cell it stood in, if any */
function boom(S, p, c) {
  S.on('boom', p);
  if (c && c.st === 'stand') { const up = c.t.cells.filter(e => e.f > c.f && e.st === 'stand'); c.load = ''; c.v.set(0, 0, 0); shatter(S, c, 6, true);
    for (const e of up) { for (const b of S.bridges) if (!b.cut && (b.A === e || b.B === e)) snap(S, b); e.st = 'free'; e.fire = burns(e); e.wide = 1; e.v.set(S.rr(-2.6, 2.6), S.rr(6.5, 9.5) - (e.f - c.f) * .3, S.rr(-2.6, 2.6)); e.av.set(S.rr(-3, 3), S.rr(-1, 1), S.rr(-3, 3)); S.free.push(e); } }
  const seen = new Set();
  for (const e of S.cells) if (e.st === 'stand' && !seen.has(e.t) && (!c || e.t !== c.t) && _a.set(e.pos.x - p.x, (e.pos.y - p.y) * .8, e.pos.z - p.z).length() < CFG.BOOM + e.w * .5) { seen.add(e.t); topple(S, e.t, e.f, V(e.pos.x - p.x, 0, e.pos.z - p.z), true, true); }
  ignite(S, p.x, p.y, p.z, 3.1);
  for (const g of S.guys) if (g.st === 'ground' && Math.hypot(g.pos.x - p.x, g.pos.z - p.z) < 3 && p.y < 3) fling(S, g, V(g.pos.x - p.x, 0, g.pos.z - p.z).normalize().multiplyScalar(4));
  for (const k of S.loose) { const d = k.pos.distanceTo(p); if (d < 3.4) { k.st = 'fly'; k.v.copy(k.pos).sub(p).normalize().multiplyScalar((3.4 - d) * 3).add(_a.set(0, 3, 0)); k.av.set(S.rr(-9, 9), S.rr(-9, 9), S.rr(-9, 9)); } }
}
function rockets(S, p) {
  S.on('whoosh', p);
  for (let i = 0; i < 8; i++) later(S, .1 + i * .13, () => {
    const open = S.cells.filter(e => e.st === 'stand' && burns(e) && !e.lit && e.pos.distanceTo(p) < 11), aim = open.length && S.R() < .62 ? open[S.R() * open.length | 0].pos.clone().add(_a.set(S.rr(-.5, .5), 0, S.rr(-.5, .5))) : V(p.x + S.rr(-7, 7), S.R() < .5 ? .2 : S.rr(7, 11), p.z + S.rr(-7, 7));
    S.rockets.push({ a: p.clone(), b: aim, t: 0, d: S.rr(.6, .95), up: S.rr(2.5, 5), pos: p.clone(), hue: i, spark: V(S.rr(-1, 1), 0, S.rr(-1, 1)) }); S.on('rocket', p); });
}

/* ---------- one step ---------- */
const smooth = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
const tile = (x, z) => { const i = Math.floor(x * 2) + 24, j = Math.floor(z * 2) + 24; return i < 0 || j < 0 || i > 47 || j > 47 ? -1 : j * 48 + i; };
function step(S, dt = 1 / 60) {
  S.t += dt; const t = S.t;
  for (const l of S.late.filter(l => l.t <= t)) l.f(); S.late = S.late.filter(l => l.t > t);
  for (const a of S.throws) if ((a.t -= dt) <= 0) land(S, a); S.throws = S.throws.filter(a => a.t > 0);

  for (const c of S.cells) {
    if (c.st !== 'stand' || !c.lit || c.lit > t) continue;
    let gone = 0, sx = 0, sz = 0; const up = c.t.cells[c.f + 1]; c.lean.set(0, 0, 0);
    for (let i = 0; i < 4; i++) { const p = c.posts[i]; if (!p.lit || p.lit > t) continue; const age = t - p.lit, u = Math.min(1, age / (CFG.BREAK * p.k));
      if (age > CFG.CLIMB && up && up.st === 'stand') light(S, up, i);
      if (age > CFG.SIDE) { light(S, c, (i + 1) % 4); light(S, c, (i + 3) % 4); }
      c.lean.x += p.dx * u * u; c.lean.z += p.dz * u * u;
      if (u === 1) { gone++; sx += p.dx; sz += p.dz; if (!p.gone) { p.gone = true; const j = c.planks.findIndex(k => k.post === i); if (j >= 0) loosen(S, c.planks.splice(j, 1)[0], _a.set(p.dx, .6, p.dz), _b.set(p.dz * 2, 0, -p.dx * 2), true); S.on('post', c, p); } } }
    const age = t - c.lit;
    if (c.load && age > .45) { if (c.load === 'b') { boom(S, c.pos.clone(), c); continue; } c.load = ''; rockets(S, c.pos.clone()); }
    if (age > CFG.HOP) for (const g of [...c.guys]) if (age > CFG.HOP + (g.id % 3) * .18) fling(S, g, V(g.pos.x - c.t.x, 0, g.pos.z - c.t.z).add(_a.set(S.rr(-.4, .4), 0, S.rr(-.1, .6))).normalize().multiplyScalar(3.4));
    if (c.type === 'w' ? gone > 1 : age > 2.3) { if (c.type === 'w') collapse(S, c, { x: sx, z: sz }); else { c.v.set(0, 0, 0); shatter(S, c, 1.5, true); } }
  }
  for (const b of S.bridges) if (!b.cut) { const n = b.segs.length;
    if (b.A.lit && t - b.A.lit > .3 && !b.segs[0].lit) b.segs[0].lit = t; if (b.B.lit && t - b.B.lit > .3 && !b.segs[n - 1].lit) b.segs[n - 1].lit = t;
    for (let i = 0; i < n; i++) if (b.segs[i].lit && t - b.segs[i].lit > .14) { if (i) b.segs[i - 1].lit ||= t; else lightAll(S, b.A); if (i < n - 1) b.segs[i + 1].lit ||= t; else lightAll(S, b.B); }
    if (b.segs.some(k => k.lit && t - k.lit > 2.4)) snap(S, b); }

  for (const p of S.props) { if (!p.lit || p.gone || p.lit > t) continue; const age = t - p.lit;
    if (p.kind === 'barrel') { if (age > .35) { p.gone = true; boom(S, V(p.x, .5, p.z), null); } }
    else if (p.kind === 'works') { if (age > .4) { p.gone = true; rockets(S, V(p.x, .6, p.z)); } }
    else { if (age > .35 && age < 2.6) ignite(S, p.x, .6, p.z, p.kind === 'hay' ? 1.9 : 1.5); if (age > 3) p.gone = true; } }

  for (const ch of S.chunks) {
    ch.om += CFG.G * 1.35 / Math.max(2.4, ch.H) * Math.sin(ch.th + .05) * dt; ch.th += ch.om * dt; const s = smooth(ch.th / .55) * ch.drop;
    _q.setFromAxisAngle(ch.axis, ch.th); ch.pivotNow = (ch.pivotNow || V()).copy(ch.pivot); ch.pivotNow.y -= s;
    let hit = null, floor = false;
    for (const e of ch.cells) { e.pos.copy(e.rel).applyQuaternion(_q).add(ch.pivotNow); e.q.copy(_q).multiply(e.t.q); place(e); if (ch.th > .18 && !hit) { hit = touch(S, e, ch.t); if (hit) hit = [e, hit]; } if (ch.th > .6 && e.pos.y < e.w * .85) floor = true; }
    if (hit) { const [, e] = hit; release(S, ch, .5); if (ch.wood) topple(S, e.t, e.f, ch.dir, ch.fire, ch.wood > 1); else if (ch.fire) lightAll(S, e); }
    else if (floor || ch.th > 1.2) release(S, ch, 1);
  }
  S.chunks = S.chunks.filter(c => !c.done);

  for (const c of S.free) {
    if (c.st !== 'free') continue; c.v.y -= CFG.G * dt; c.pos.addScaledVector(c.v, dt); turn(c.q, c.av, dt); place(c);
    const on = Math.hypot(c.pos.x, c.pos.z) < S.isle;
    if (on && c.pos.y < .7 && c.pos.y > -1) { crash(S, c); continue; }
    if (c.pos.y < -7) { S.on('splash', c.pos); for (const g of [...c.guys]) { fling(S, g, V(0, 0, 0)); g.st = 'out'; } c.load = ''; for (const k of c.planks) k.st = 'lost'; c.planks = []; c.st = 'gone'; continue; }
    if (c.v.lengthSq() > 9 && !c.used) { const e = touch(S, c, c.t); if (e) { c.used = true; if (c.type === 'w' && c.v.length() > 5) topple(S, e.t, e.f, V(c.v.x, 0, c.v.z), c.fire, false); else if (c.fire) lightAll(S, e); c.v.multiplyScalar(.4); S.on('crash', c.pos, 6, c.fire); shatter(S, c, 2.6, c.fire); } }
  }
  S.free = S.free.filter(c => c.st === 'free');

  const beat = t > S.heat; if (beat) S.heat = t + .2;
  for (const k of S.loose) {
    if (k.fire) { k.char = Math.min(1, k.char + dt * .5); if (k.fire < t) k.fire = 0; else if (beat && k.st === 'rest' && k.pos.y < 1.4) ignite(S, k.pos.x, .5, k.pos.z, .75); }
    if (k.st !== 'fly') continue;
    k.v.y -= CFG.G * dt; k.pos.addScaledVector(k.v, dt); turn(k.q, k.av, dt);
    if (k.pos.y < -8) { k.st = 'lost'; continue; }
    if (k.pos.x * k.pos.x + k.pos.z * k.pos.z > S.isle * S.isle || k.pos.y > 3.5) continue;
    const h = k.h, ax = h.x > h.y ? (h.x > h.z ? 0 : 2) : (h.y > h.z ? 1 : 2), long = Math.max(h.x, h.y, h.z), thin = Math.min(h.x, h.y, h.z);
    _a.set(ax === 0 ? 1 : 0, ax === 1 ? 1 : 0, ax === 2 ? 1 : 0).applyQuaternion(k.q); const i = tile(k.pos.x, k.pos.z), g = i < 0 ? 0 : S.pile[i], y = g + Math.abs(_a.y) * long + thin;
    if (k.pos.y > y || k.pos.y < -1) continue;
    k.pos.y += (y - k.pos.y) * .6; if (k.v.y < 0) k.v.y *= -.22; k.v.x *= .72; k.v.z *= .72; k.av.multiplyScalar(.7);
    _b.set(_a.x, _a.y > 0 ? .06 : -.06, _a.z).normalize(); _q.setFromUnitVectors(_a, _b); _q2.identity().slerp(_q, .14); k.q.premultiply(_q2);
    if (k.v.lengthSq() < .25 && Math.abs(_a.y) < .2) { k.st = 'rest'; if (i >= 0) S.pile[i] = Math.min(1.3, g + h.x * h.y * h.z * 8 / .25 * .45); }
  }

  for (const g of S.guys) if (g.st === 'fly') { g.v.y -= CFG.G * dt; g.pos.addScaledVector(g.v, dt); const on = Math.hypot(g.pos.x, g.pos.z) < S.isle; if (g.v.y < 0 && (on ? g.pos.y < .15 && g.pos.y > -1 : g.pos.y < -4)) { g.st = 'out'; S.on('out', g); } }
  for (const r of S.rockets) { r.t += dt / r.d; const u = Math.min(1, r.t); r.pos.copy(r.a).lerp(r.b, u); r.pos.y += Math.sin(u * Math.PI) * r.up; if (u === 1) { S.on('burst', r); ignite(S, r.b.x, r.b.y, r.b.z, 1.25); } } S.rockets = S.rockets.filter(r => r.t < 1);
  for (const p of S.patches) if (beat) ignite(S, p.x, .3, p.z, p.r); S.patches = S.patches.filter(p => p.end > t);
  if (!S.last && S.left > 0 && S.guys.every(g => g.st === 'fly' || g.st === 'out' || (g.cell && g.cell.st !== 'stand'))) { S.last = true; S.on('last'); }
}
function turn(q, w, dt) { const a = w.length() * dt; if (a > 1e-5) q.premultiply(_q2.setFromAxisAngle(_b.copy(w).normalize(), a)); }
/* Can anything still happen without another match? */
function busy(S) {
  return !!(S.throws.length || S.late.length || S.chunks.length || S.free.length || S.rockets.length || S.patches.length) || S.cells.some(c => c.st === 'stand' && c.lit) || S.props.some(p => p.lit && !p.gone) ||
    S.bridges.some(b => !b.cut && b.segs.some(k => k.lit)) || S.loose.some(k => k.fire && k.st !== 'lost') || S.guys.some(g => g.st === 'fly');
}
root.Burn = { CFG, HT, make, step, busy, throwAt, ignite, boom, lightAll, later };
if (typeof module !== 'undefined' && module.exports) module.exports = root.Burn;
})(typeof globalThis !== 'undefined' ? globalThis : this);
