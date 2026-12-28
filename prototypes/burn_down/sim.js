/* Burn Down: the rules, with no graphics. game.js draws what happens here and tools/check_levels.js plays it in Node.

   A build is a pile of parts (rooms, pillars, decks, roofs). What rests on what is worked out from where the parts are.
   Fire eats the corner posts of a room, or a whole pillar. After every loss each part is checked: is the weight of
   everything on it still above what holds it up? If not, that whole group tips over the edge that is left, or drops
   when nothing is left. A group that meets another build knocks it over. Parts that hit the ground break into planks.

   How things fall. A group ("chunk") moves as one piece: it swings around an edge, or flies through the air. Every small
   move is tried first; if it would put a part inside something, it is taken back and the group breaks up, topples or
   crushes what is below (react). Once broken up, each part is on its own ("free"): a solid that bounces, slides and tips
   off what it lands on (tumble), until it hits hard enough to break, meets the ground or comes to rest. Broken planks
   and jumping ninjas bounce off standing parts too (bump). solid.js finds the touching points, and
   tools/check_physics.js measures how deep things still sink into each other. */
(function (root) {
'use strict';
if (!root.THREE && typeof require !== 'undefined') { root.window ||= root; require('./three.min.js'); }
if (!root.Solid && typeof require !== 'undefined') require('./solid.js');      // three.js puts itself on window
const T = root.THREE, SO = root.Solid, V = (x, y, z) => new T.Vector3(x, y, z), UP = V(0, 1, 0);
const CFG = {
  G: 15,             // gravity
  CLIMB: .45,        // seconds for fire to climb to the part above
  SIDE: 1.1,         // seconds for fire to reach the next corner of a room
  HOP: 1.5,          // a ninja jumps off after this long in a burning room
  FLY: .36,          // how long a match is in the air
  BOOM: 2.7,         // reach of a powder barrel
};
/* burn: seconds until a post or the whole part gives way, 0 does not burn.   mass: weight for its size */
const KIND = {
  room: { burn: 1.8, mass: 1, four: true }, brick: { burn: 0, mass: 1.7 }, base: { burn: 0, mass: 3 }, deck: { burn: 3, mass: 1.2 }, roof: { burn: 2.6, mass: .6 },
  pole: { burn: 2.7, mass: 1 }, straw: { burn: .75, mass: .5, weak: true }, col: { burn: 0, mass: 2 }, rope: { burn: .6, mass: .1, weak: true }, cage: { burn: 1.8, mass: 1, four: true },
};
const CORNER = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
const _a = V(), _b = V(), _p = V(), _q = new T.Quaternion(), _q2 = new T.Quaternion();
const reach = (c, d) => Math.abs(d.x) * c.hx + Math.abs(d.z) * c.hz;            // how far part c goes from its middle towards d

/* ---------- the planks a part is made of: [centre x y z, size x y z, turn x y z, colour] ---------- */
function planksOf(o) {
  const P = [], { type, hx, hy, hz, trim } = o, add = (x, y, z, sx, sy, sz, c = 'wood', rx = 0, ry = 0, rz = 0) => P.push({ p: [x, y, z], s: [sx, sy, sz], r: [rx, ry, rz], c });
  const y0 = -hy, X = hx * 2, Z = hz * 2, H = hy * 2, row = (n, f) => { for (let i = 0; i < n; i++) f((i + .5) / n * 2 - 1, i); };
  if (type === 'base') { const n = Math.max(1, Math.round(H / .5)), h = H / n;
    for (let k = 0; k < n; k++) { const y = y0 + h * (k + .5), o2 = k % 2 ? .12 : -.12, nx = Math.max(1, Math.round(X / 1.1)), nz = Math.max(1, Math.round(Z / 1.1)); for (const s of [-1, 1]) { row(nx, u => add(u * hx + (nx > 1 ? o2 : 0), y, s * (hz - .2), X / nx - .04, h - .03, .42, 'stone')); row(nz, u => add(s * (hx - .2), y, u * hz * .8 - o2, .42, h - .03, Z * .8 / nz - .04, 'stone')); } } return P; }
  if (type === 'col') { row(3, (u, i) => add(0, u * hy, 0, X - (i % 2) * .06, H / 3 - .03, Z - (i % 2) * .06, 'stone')); return P; }
  if (type === 'pole') { add(0, 0, 0, X * .75, H, Z * .75, 'dark'); add(0, hy - .12, 0, X * 1.5, .16, Z * .9, 'wood'); add(0, -hy + .1, 0, X * 1.2, .2, Z * 1.2, 'wood'); return P; }
  if (type === 'straw') { add(0, 0, 0, .16, H, .16, 'dark'); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; add(Math.cos(a) * hx * .72, 0, Math.sin(a) * hz * .72, .2, H * .94, .2, 'straw', Math.sin(a) * .06, -a, -Math.cos(a) * .06); } for (const y of [-.45, .45]) add(0, y * hy, 0, X * 1.06, .1, Z * 1.06, 'band', 0, .4 * y, 0); return P; }
  if (type === 'rope') { add(0, 0, 0, .1, H, .1, 'straw'); add(0, -hy * .1, 0, .24, .26, .24, 'band'); return P; }
  if (type === 'roof') { const f = o.turn, sx = f ? hz : hx, sz = f ? hx : hz, a = Math.atan2(H - .1, sx), L = Math.hypot(H - .1, sx) + .05, put = (x, y, z, w, h, d, c, rz = 0) => f ? add(z, y, x, d, h, w, c, -rz, 0, 0) : add(x, y, z, w, h, d, c, 0, 0, rz), n = Math.max(2, Math.round(L / .55));
    for (const s of [-1, 1]) row(n, u => { const d = (u + 1) / 2 * L; put(s * Math.cos(a) * d, y0 + H - .08 - Math.sin(a) * d, 0, L / n + .04, .12, sz * 2, trim || 'red', -s * a); });
    for (const z of [-sz + .3, sz - .3]) { put(0, y0 + H * .2, z, sx * 1.35, H * .34, .1, 'wood'); put(0, y0 + H * .52, z, sx * .75, H * .3, .1, 'wood'); } put(0, y0 + H - .02, 0, .2, .2, sz * 2 + .2, 'dark'); return P; }
  if (type === 'deck') { const n = Math.max(2, Math.round(X / .6)); row(n, u => add(u * hx, .02, 0, X / n - .03, H - .04, Z)); for (const s of [-1, 1]) add(0, -hy * .4, s * (hz - .08), X, H, .16, 'dark'); if (o.rail) for (const s of [-1, 1]) { add(0, hy + .5, s * (hz - .08), X, .1, .1); row(Math.max(2, Math.round(X)), u => add(u * hx * .98, hy + .25, s * (hz - .08), .1, .5, .1, 'dark')); } return P; }
  const st = type === 'brick', nf = Math.max(2, Math.round((st ? X : Z) / .65));
  row(nf, u => st ? add(u * hx, y0 + .08, 0, X / nf - .03, .16, Z, 'stone') : add(0, y0 + .06, u * hz, X + .08, .12, Z / nf - .03, 'floor'));
  const bays = Math.max(1, Math.round(X / 2.1)), bz = Math.max(1, Math.round(Z / 2.1)), px = hx - (st ? .2 : .1), pz = hz - (st ? .2 : .1);
  if (st) {                                                                      // stone room: open windows so the ninjas can be seen
    const col = (x, z) => { for (let k = 0; k < 3; k++) add(x, y0 + .16 + (H - .4) * (k + .5) / 3, z, .4 - (k % 2) * .05, (H - .4) / 3 - .02, .4 - (k % 2) * .05, 'stone'); };
    for (const z of [-pz, pz]) for (let i = 0; i <= bays; i++) col(-px + i / bays * px * 2, z);
    for (const s of [-1, 1]) { row(bays * 2, u => { add(u * hx, y0 + .32, s * (hz - .13), X / bays / 2 - .03, .34, .22, 'brick'); add(u * hx, hy - .12, s * (hz - .16), X / bays / 2 - .03, .26, .34, 'brick'); }); row(bz * 2, u => { add(s * (hx - .13), y0 + .32, u * hz * .8, .22, .34, Z * .8 / bz / 2 - .03, 'brick'); add(s * (hx - .16), hy - .12, u * hz * .8, .34, .26, Z * .8 / bz / 2 - .03, 'brick'); }); }
    return P;
  }
  const low = type === 'cage', ph = H - .08;
  for (const [cx, cz] of CORNER) add(cx * px, y0 + ph / 2, cz * pz, low ? .12 : .2, ph, low ? .12 : .2, 'dark');
  if (!low) for (const z of [-pz, pz]) for (let i = 1; i < bays; i++) add(-px + i / bays * px * 2, y0 + ph / 2, z, .16, ph, .16, 'dark');
  for (const s of [-1, 1]) { add(0, hy - .09, s * pz, X, .16, .16); add(s * px, hy - .09, 0, .16, .16, Z); }
  if (low) { for (const s of [-1, 1]) { add(0, y0 + .5, s * pz, X, .09, .09); add(s * px, y0 + .5, 0, .09, .09, Z); } return P; }
  const w1 = px * 2 / bays, w2 = pz * 2 / bz, bh = H * .48, brace = (w, put) => { const a = Math.atan2(bh, w * .92), l = Math.hypot(bh, w * .92); put(a, l); put(-a, l); };
  for (const s of [-1, 1]) { row(bays, u => brace(w1, (a, l) => add(u * px, y0 + bh / 2 + .1, s * pz, l, .1, .08 + a * .01, 'wood', 0, 0, a))); row(bz, u => add(s * px, y0 + bh / 2 + .1, u * pz, .08, .1, Math.hypot(bh, w2 * .92), 'wood', s * Math.atan2(bh, w2 * .92), 0, 0)); }
  if (trim) for (const s of [-1, 1]) { add(0, hy - .02, s * (hz + .16), X + .7, .09, .56, trim, s * .5, 0, 0); add(s * (hx + .16), hy - .02, 0, .56, .09, Z + .7, trim, 0, 0, -s * .5); }
  return P;
}

/* ---------- set up a level ---------- */
function make(L, seed = 1, on = () => {}) {
  let sd = seed * 7919 + 13; const R = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296;
  const S = { L, t: 0, on, R, rr: (a, b) => a + R() * (b - a), matches: L.m, used: 0, isle: L.isle || 8, builds: [], cells: [], planks: [], loose: [], guys: [], props: [], bridges: [],
    chunks: [], free: [], throws: [], rockets: [], patches: [], late: [], left: 0, pile: new Float32Array(48 * 48), heat: 0, last: false };
  const guy = (cell, x, y, z) => { const g = { cell, lp: V(x, y, z), pos: V(), st: cell ? 'in' : 'ground', a: S.rr(-.6, .6), ph: R() * 9, v: V(), id: S.guys.length }; if (cell) cell.guys.push(g); else g.pos.set(x, y, z); S.guys.push(g); S.left++; };
  L.builds.forEach((parts, bi) => {
    const t = { i: bi, cells: [], check: false };
    for (const o of parts) {
      const k = KIND[o.type], hy = o.h / 2, c = { t, i: t.cells.length, id: o.id, type: o.type, k, hx: o.hx, hy, hz: o.hz, h: o.h, y0: o.y, top: o.y + o.h, st: 'stand', posts: [], lit: 0, fire: false, planks: [], guys: [], load: o.load || '', pos: V(o.x, o.y + hy, o.z), at: V(o.x, o.y + hy, o.z), q: new T.Quaternion(), v: V(), av: V(), mass: k.mass * o.hx * o.hz * Math.min(o.h, 2), under: [], push: null, calm: 0, s: SO.make(o.hx, hy, o.hz, o.type === 'roof', o.turn) };
      SO.put(c.s, c.pos, c.q); c.im = 1 / Math.max(.4, c.mass); c.ii = [hy * hy + o.hz * o.hz, o.hx * o.hx + o.hz * o.hz, o.hx * o.hx + hy * hy].map(a => 3 * c.im / a); c.turned = !!o.turn;
      for (const [cx, cz] of k.four ? CORNER : [[0, 0]]) c.posts.push({ x: o.x + cx * (o.hx - .1), z: o.z + cz * (o.hz - .1), dx: cx * (o.hx - .1), dz: cz * (o.hz - .1), lit: 0, gone: false, k: S.rr(.94, 1.08) });
      for (const d of planksOf({ ...o, hy })) { const p = { c, col: d.c, lp: V(...d.p), lq: new T.Quaternion().setFromEuler(new T.Euler(...d.r)), h: V(...d.s).multiplyScalar(.5), pos: V(), q: new T.Quaternion(), v: V(), av: V(), st: 'cell', fire: 0, char: 0, tint: S.rr(.85, 1.1), post: -1 };
        if (k.four && d.c === 'dark' && Math.abs(Math.abs(d.p[0]) - o.hx + .1) < .02) p.post = CORNER.findIndex(e => e[0] * d.p[0] > 0 && e[1] * d.p[2] > 0);
        c.planks.push(p); S.planks.push(p); }
      const n = o.n || 0, floor = o.type === 'deck' ? hy : -hy + .14; for (let i = 0; i < n; i++) guy(c, (n === 1 ? (o.load ? .5 : 0) : (i + .5) / n * 2 - 1) * (o.hx - .3), floor, (i % 2 ? -.1 : .35) * o.hz);
      t.cells.push(c); S.cells.push(c);
    }
    for (const c of t.cells) for (const e of t.cells) if (e !== c) {             // who rests on whom. Things on a rope hang from it, ropes hang from what is above them
      const over = Math.min(c.at.x + c.hx, e.at.x + e.hx) - Math.max(c.at.x - c.hx, e.at.x - e.hx) > .02 && Math.min(c.at.z + c.hz, e.at.z + e.hz) - Math.max(c.at.z - c.hz, e.at.z - e.hz) > .02; if (!over) continue;
      if (c.type === 'rope' || e.type === 'rope') { if (Math.abs(c.top - e.y0) < .04 && (c.type === 'rope' || e.type === 'rope')) c.under.push(e); } else if (Math.abs(e.top - c.y0) < .04) c.under.push(e);
    }
    t.order = [...t.cells].sort((a, b) => a.y0 - b.y0); t.lo = [0, 1, 2].map(k => Math.min(...t.cells.map(c => c.s.lo[k]))); t.hi = [0, 1, 2].map(k => Math.max(...t.cells.map(c => c.s.hi[k]))); S.builds.push(t);
  });
  for (const [kind, x, z] of L.props || []) S.props.push({ kind, x, z, lit: 0, gone: false, r: kind === 'tree' ? .5 : kind === 'hay' ? .6 : .4, s: S.rr(.85, 1.2), down: 0 });
  for (const p of S.props) { const h = p.kind === 'tree' ? 1.25 * p.s : .45, r = p.kind === 'tree' ? .3 : p.r * .85; p.box = SO.make(r, h, r); SO.put(p.box, V(p.x, h, p.z), new T.Quaternion()); }
  for (const [x, z] of L.guys || []) guy(null, x, 0, z);
  for (const [a, b] of L.bridges || []) {
    const A = S.cells.find(c => c.id === a), B = S.cells.find(c => c.id === b), d = V(B.pos.x - A.pos.x, 0, B.pos.z - A.pos.z).normalize();
    const p0 = V(A.pos.x, A.y0 + .06, A.pos.z).addScaledVector(d, A.hx + .1), p1 = V(B.pos.x, B.y0 + .06, B.pos.z).addScaledVector(d, -B.hx - .1), len = p0.distanceTo(p1), n = Math.max(3, Math.round(len / .34)), br = { A, B, segs: [], cut: false }, q = new T.Quaternion().setFromUnitVectors(V(1, 0, 0), d);
    for (let i = 0; i < n; i++) { const u = (i + .5) / n, k = { c: null, col: 'wood', h: V(len / n / 2 - .02, .05, .36), pos: p0.clone().lerp(p1, u), q: q.clone(), v: V(), av: V(), st: 'bridge', fire: 0, char: 0, tint: S.rr(.85, 1.1), post: -1, lit: 0 }; k.pos.y -= Math.sin(u * Math.PI) * .28; br.segs.push(k); S.planks.push(k); }
    S.bridges.push(br);
  }
  for (const c of S.cells) place(c);
  return S;
}
function place(c) {
  for (const k of c.planks) { k.pos.copy(k.lp).applyQuaternion(c.q).add(c.pos); k.q.copy(c.q).multiply(k.lq); }
  for (const g of c.guys) g.pos.copy(g.lp).applyQuaternion(c.q).add(c.pos);
}

/* ---------- fire ---------- */
const burns = c => c.k.burn > 0;
function light(S, c, i, delay = 0) { const p = c.posts[i]; if (c.st !== 'stand' || !burns(c) || p.lit) return; p.lit = S.t + delay; if (!c.lit || p.lit < c.lit) c.lit = p.lit; c.fire = true; S.on('light', c, p); }
function lightAll(S, c, d = 0) { c.posts.forEach((p, i) => light(S, c, i, d + i * .07)); }
function lightNear(S, c, x, z) { let b = 0, bd = 1e9; c.posts.forEach((p, i) => { const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; b = i; } }); light(S, c, b); }
function lightProp(S, p, d = 0) { if (!p.gone && !p.lit) { p.lit = S.t + d; S.on('prop', p); } }
function ignite(S, x, y, z, r) {
  for (const c of S.cells) if (c.st === 'stand' && burns(c) && y > c.y0 - r && y < c.top + r) { const dy = Math.max(0, c.y0 - y, y - c.top); if (c.k.four) c.posts.forEach((p, i) => { if (Math.hypot(p.x - x, p.z - z, dy) < r) light(S, c, i, .05); }); else if (Math.hypot(Math.max(0, Math.abs(c.pos.x - x) - c.hx), Math.max(0, Math.abs(c.pos.z - z) - c.hz), dy) < r * .8) light(S, c, 0, .05); }
  if (y < 2.4) { for (const p of S.props) if (Math.hypot(p.x - x, p.z - z) < r + p.r) lightProp(S, p, .1);
    for (const g of S.guys) if (g.st === 'ground' && Math.hypot(g.pos.x - x, g.pos.z - z) < r * .8) fling(S, g, V(g.pos.x - x, 0, g.pos.z - z).normalize().multiplyScalar(2)); }
  for (const b of S.bridges) if (!b.cut) for (const k of b.segs) if (!k.lit && Math.hypot(k.pos.x - x, k.pos.y - y, k.pos.z - z) < r) k.lit = S.t;
}
/* A match burns the side it hit, so that side gives way first. dir: which side, as seen by the player */
function lightSide(S, c, dir) { c.push = dir; if (!c.k.four) return light(S, c, 0); const o = [0, 1, 2, 3].sort((a, b) => c.posts[b].dx * dir.x + c.posts[b].dz * dir.z - c.posts[a].dx * dir.x - c.posts[a].dz * dir.z); light(S, c, o[0]); light(S, c, o[1], .08); }
function throwAt(S, a) { if (S.matches < 1) return false; S.matches--; S.used++; S.throws.push({ ...a, t: CFG.FLY }); return true; }      // a: { cell, dir } or { prop } or nothing, and x, y, z
function land(S, a) {
  S.on('land', a);
  if (a.prop && !a.prop.gone) return lightProp(S, a.prop);
  if (a.cell && a.cell.st === 'stand') { if (!burns(a.cell)) return S.on('fizz', a); return lightSide(S, a.cell, a.dir); }
  ignite(S, a.x, a.y, a.z, 1.25); if (a.y < 1) S.patches.push({ x: a.x, z: a.z, r: 1.25, end: S.t + 1.6 });
}

/* ---------- people ---------- */
function fling(S, g, v) { if (g.st === 'fly' || g.st === 'out') return; g.st = 'fly'; if (g.cell) { g.cell.guys.splice(g.cell.guys.indexOf(g), 1); g.skip = g.cell; g.cell = null; } g.v.copy(v); g.v.y = Math.max(g.v.y, 0) + S.rr(5, 7.5); g.spin = S.rr(-9, 9); g.t0 = S.t; S.left--; S.on('fling', g); }

/* ---------- breaking ---------- */
const HARD = { stone: 1, brick: 1 };
function loosen(S, k, v, av, fire) { if (k.st === 'fly') return; k.st = 'fly'; k.v.copy(v); k.av.copy(av); k.skip = k.c; k.c = null; if (fire && !HARD[k.col]) k.fire = S.t + S.rr(1.6, 3); S.loose.push(k); }
function unhook(S, c) { for (const b of S.bridges) if (!b.cut && (b.A === c || b.B === c)) snap(S, b); }
function shatter(S, c, power, fire) {
  if (c.st === 'gone') return; c.st = 'gone'; c.t.check = true; const v = V(), av = V();
  for (const k of c.planks) { v.copy(k.pos).sub(c.pos); v.multiplyScalar(power * S.rr(.5, 1.5) / Math.max(1, c.hx)).addScaledVector(c.v, .45); v.y = Math.abs(v.y) * .8 + S.rr(0, power * .9); loosen(S, k, v, av.set(S.rr(-6, 6), S.rr(-6, 6), S.rr(-6, 6)), fire); }
  c.planks = []; for (const g of [...c.guys]) fling(S, g, v.copy(c.v).multiplyScalar(.35).add(_a.set(S.rr(-2, 2), 0, S.rr(-2, 2))));
  if (c.load) { const l = c.load; c.load = ''; later(S, .06, () => l === 'b' ? boom(S, c.pos.clone(), null) : rockets(S, c.pos.clone())); }
  unhook(S, c);
}
function later(S, d, f) { S.late.push({ t: S.t + d, f }); }
function snap(S, b) { b.cut = true; for (const k of b.segs) loosen(S, k, _a.set(S.rr(-1, 1), S.rr(0, 1.5), S.rr(-1, 1)), _b.set(S.rr(-4, 4), S.rr(-4, 4), S.rr(-4, 4)), !!k.lit); }

/* ---------- what holds up what ---------- */
const DIR = Array.from({ length: 24 }, (_, i) => ({ x: Math.cos(i * Math.PI / 12), z: Math.sin(i * Math.PI / 12) }));
const upright = c => c.st === 'stand';
/* Part c and everything that rests only on it */
function groupOf(c) { const G = new Set([c]); for (let more = true; more;) { more = false; for (const e of c.t.order) if (upright(e) && !G.has(e) && e.under.length) { const u = e.under.filter(upright); if (u.length && u.every(x => G.has(x))) { G.add(e); more = true; } } } return [...G]; }
function centre(g, out) { let m = 0; out.set(0, 0, 0); for (const e of g) { m += e.mass; out.addScaledVector(e.at, e.mass); } return out.multiplyScalar(1 / m); }
/* The points under part c that still carry it. The middles of the posts, or with rim .1 their outer sides */
function holds(c, rim = 0) {
  const pts = []; for (const e of c.under) if (upright(e)) { const x0 = Math.max(c.at.x - c.hx, e.at.x - e.hx), x1 = Math.min(c.at.x + c.hx, e.at.x + e.hx), z0 = Math.max(c.at.z - c.hz, e.at.z - e.hz), z1 = Math.min(c.at.z + c.hz, e.at.z + e.hz);
    if (e.k.four && e.type !== 'cage') { for (const p of e.posts) if (!p.gone) pts.push([Math.max(x0, Math.min(x1, p.x + Math.sign(p.dx) * rim)), Math.max(z0, Math.min(z1, p.z + Math.sign(p.dz) * rim))]); } else pts.push([x0, z0], [x1, z0], [x1, z1], [x0, z1]); }
  return pts;
}
function balance(S, t) {
  for (let again = true, n = 0; again && n < 30; n++) { again = false;
    for (const c of t.order) { if (!upright(c)) continue;
      if (c.k.four && c.posts.filter(p => p.gone).length > (t.cells.some(e => upright(e) && e.under.includes(c)) ? 2 : 1)) { c.v.set(0, 0, 0); shatter(S, c, 1.5, true); again = true; break; }
      if (!c.under.length) continue; const g = groupOf(c), m = centre(g, _p), pts = holds(c), hang = c.under.some(e => e.type === 'rope') || c.type === 'rope';
      if (!pts.length) { fall(S, g, c, null); again = true; break; }
      if (hang) continue; let worst = .06, d = null; for (const q of DIR) { let far = -1e9; for (const p of pts) far = Math.max(far, p[0] * q.x + p[1] * q.z); const over = m.x * q.x + m.z * q.z - far; if (over > worst) { worst = over; d = q; } }
      if (d) { fall(S, g, c, d); again = true; break; } } }
  t.check = false;
}
/* Group g, with c at the bottom, starts to fall: over the edge that still holds it (d), or straight down (no d) */
function fall(S, g, c, d, spin = 0) {
  const m = centre(g, V()), lost = c.under.filter(e => e.push || e.k.four).find(e => e.push), dir = V(0, 0, 0); if (d) dir.set(d.x, 0, d.z); else if (lost) dir.set(lost.push.x, 0, lost.push.z); else dir.set(S.rr(-1, 1), 0, S.rr(-1, 1)); dir.normalize();
  const on = d ? c.under.filter(upright) : [], pts = d ? holds(c, .1) : []; let edge = pts.length ? -1e9 : c.at.x * dir.x + c.at.z * dir.z + reach(c, dir); for (const p of pts) edge = Math.max(edge, p[0] * dir.x + p[1] * dir.z);
  const piv = d ? V(m.x, c.y0, m.z).addScaledVector(dir, edge - m.x * dir.x - m.z * dir.z) : m.clone();
  const fire = g.some(e => e.fire); let H = 0, W = 0, mass = 0; for (const e of g) { H = Math.max(H, e.top - c.y0); W = Math.max(W, reach(e, dir)); mass += e.mass; e.st = 'chunk'; unhook(S, e); }
  /* r0 and piv: the point it turns around, in the upright build and now. th: how far it has turned, om: how fast. air: nothing holds it. on: what it swings on. fresh: still upright enough to land on its feet */
  const ch = { t: c.t, cells: g, foot: c, dir, axis: V(dir.z, 0, -dir.x), r0: piv.clone(), piv, th: 0, om: spin || (!d ? (c.type === 'cage' || c.type === 'rope' ? .05 : .32) : .02), v: V(), air: !d, fresh: !d, pushed: !!spin, H, W, mass, com: m, fire, heavy: mass > 1.2, on, edge: V(c.at.x, c.y0, c.at.z).addScaledVector(dir, reach(c, dir)) };
  S.chunks.push(ch); S.on('crack', c, g.length);
  for (const e of on) if (e.k.four && e.posts.some(p => p.gone)) { e.st = 'stub'; e.by = ch; e.t.check = true; }
  c.t.check = true;
}
const spin = (ch, r, out) => out.copy(r).sub(ch.r0).applyQuaternion(_q.setFromAxisAngle(ch.axis, ch.th)).add(ch.piv);       // where a point of a falling group is now
const pose = ch => { for (const e of ch.cells) if (e.st === 'chunk') { spin(ch, e.at, e.pos); e.q.copy(_q); SO.put(e.s, e.pos, e.q); } };
const pace = (ch, x, y, z, out) => { const wx = ch.axis.x * ch.om, wz = ch.axis.z * ch.om, a = x - ch.piv.x, b = y - ch.piv.y, c = z - ch.piv.z; return out.set(ch.v.x - wz * b, ch.v.y + wz * a - wx * c, ch.v.z + wx * b); };      // how fast the group moves at a point
/* What is left of a room whose posts burned away: planks the falling group sweeps over come loose, the rest follows */
function crumble(S, c, dt) {
  const ch = c.by; c.age = (c.age || 0) + dt; if (ch.done || ch.air || ch.th > .75 || c.age > 1.6) { c.v.set(0, 0, 0); return shatter(S, c, 1.2, true); }
  const tan = Math.tan(ch.th), base = ch.piv.x * ch.dir.x + ch.piv.z * ch.dir.z; for (const k of [...c.planks]) { const h = k.h, ax = h.x > h.y ? (h.x > h.z ? 0 : 2) : (h.y > h.z ? 1 : 2);
    for (const s of [-1, 1]) { _a.set(0, 0, 0).setComponent(ax, s * h.getComponent(ax)).applyQuaternion(k.q).add(k.pos); const far = _a.x * ch.dir.x + _a.z * ch.dir.z - base; if (far > .05 && _a.y + .05 > ch.piv.y - far * tan) { c.planks.splice(c.planks.indexOf(k), 1); loosen(S, k, _a.copy(ch.dir).multiplyScalar(S.rr(.2, 1.6)), _b.set(S.rr(-3, 3), S.rr(-3, 3), S.rr(-3, 3)), true); break; } } }
}
/* Something heavy runs into part e: the build tips over from as low as two floors down */
function knock(S, e, dir, fire, mass, hard) {
  if (!upright(e)) return; S.on('hit', e); if (fire) lightAll(S, e);
  let best = null; for (const c of e.t.order) if (upright(c) && c.type !== 'base' && c.type !== 'rope' && (hard || c.y0 > e.y0 - 3.3)) { const g = groupOf(c); if (g.includes(e)) { best = [c, g]; break; } }
  if (!best) { if (e.type === 'base') return; best = [e, groupOf(e)]; } const [c, g] = best, w = g.reduce((a, x) => a + x.mass, 0);
  if (!hard && mass < w * .22) { if (e.type !== 'brick' && e.mass < 1.2) { e.v.copy(dir).multiplyScalar(3); shatter(S, e, 2.4, fire || e.fire); } return; }
  const d = V(dir.x, 0, dir.z).normalize(); fall(S, g, c, d, .75);
}
/* A group comes apart: from now on each part falls on its own */
function free(S, ch, e, slow) { pace(ch, e.pos.x, e.pos.y, e.pos.z, e.v).multiplyScalar(slow); if (e.type === 'rope') return shatter(S, e, .5, e.fire); e.st = 'free'; e.calm = 0; e.v.x += S.rr(-.4, .4); e.v.z += S.rr(-.4, .4); e.av.copy(ch.axis).multiplyScalar(ch.om * .8 * slow); e.fire = burns(e) && (e.fire || ch.fire); S.free.push(e); }
function release(S, ch, slow) { if (ch.done) return; ch.done = true; ch.t.check = true; for (const e of ch.cells) if (e.st === 'chunk') free(S, ch, e, slow); }
/* Nothing holds it any more: it flies on the way it was moving */
function letGo(ch) { const p = spin(ch, ch.com, V()); pace(ch, p.x, p.y, p.z, _a); ch.v.copy(_a); ch.piv.copy(p); ch.r0.copy(ch.com); ch.air = true; ch.fresh = ch.th < .4; ch.on = []; }
/* It landed on its feet, on part e or on the ground: it tips over its low edge, or over the rim of e when that is nearer */
function topple(S, ch, e) {
  const f = ch.foot, m = e && SO.meet(f.s, e.s, .4), gap = e ? (m ? Math.max(0, m.gap) : 0) : Math.max(0, ...[Math.min(...f.s.v.map(u => u[1]))]); ch.piv.y -= gap; const p = spin(ch, ch.edge, V()), d = ch.dir;
  if (e) { const over = (p.x - e.at.x) * d.x + (p.z - e.at.z) * d.z - reach(e, d); if (over > 0) { p.addScaledVector(d, -over * Math.cos(ch.th)); p.y += over * Math.sin(ch.th); } }
  ch.r0.add(_a.copy(p).sub(ch.piv).applyQuaternion(_q.setFromAxisAngle(ch.axis, -ch.th))); ch.piv.copy(p); ch.air = false; ch.fresh = false; ch.pushed = true; ch.v.set(0, 0, 0); ch.om = Math.max(ch.om, .6); ch.on = e ? [e] : []; pose(ch); S.on('slam', p, 1);
}
/* The hardest touch a group makes where it is now: part c of it, e the other part (none: the ground), n: which way it pushes, sp: how fast they close in */
function touch(S, ch) {
  let best = null; const seen = (c, e, m, o) => { let sp = 0; for (const p of m.p) if (p[3] < .01) { pace(ch, p[0], p[1], p[2], _a); if (o) _a.sub(pace(o, p[0], p[1], p[2], _b)); sp = Math.max(sp, _a.x * m.n[0] + _a.y * m.n[1] + _a.z * m.n[2]); } if (sp > .05 && (!best || sp > best.sp)) best = { c, e, n: m.n, sp, o }; };
  for (const c of ch.cells) { if (c.st !== 'chunk' || c.type === 'rope') continue;
    if (c.s.lo[1] < 1 && c.s.lo[1] > -3) for (const u of c.s.v) if (u[1] < .9 && u[1] > -1.5 && u[0] * u[0] + u[2] * u[2] < S.isle * S.isle) { const y = pace(ch, u[0], u[1], u[2], _a).y; if (y < -.05 && (u[1] < -.01 || (y < -2 && u[1] < heap(S, u[0], u[2]))) && (!best || -y > best.sp)) best = { c, e: null, sp: -y }; }
    for (const e of S.cells) { if ((e.st !== 'stand' && (e.st !== 'stub' || e.by === ch)) || !SO.near(c.s, e.s, 0)) continue; const m = SO.meet(c.s, e.s); if (!m || m.gap > -.01) continue; if (e.st === 'stub' || e.type === 'rope') { shatter(S, e, 1.2, e.fire); continue; } seen(c, e, m); }
    for (const o of S.chunks) if (o !== ch && !o.done) for (const e of o.cells) if (e.st === 'chunk' && e.type !== 'rope' && SO.near(c.s, e.s, 0)) { const m = SO.meet(c.s, e.s); if (m && m.gap < -.01) seen(c, e, m, o); }
    flatten(S, c, ch.dir, ch.fire); }
  return best;
}
function react(S, ch, { c, e, n, sp, o }) {
  const feet = ch.air && ch.fresh && ch.th < .6;
  if (!e) { if (feet && ch.H > ch.W * 1.7) topple(S, ch, null); else release(S, ch, 1); return; }
  if (c.type === 'cage' && ch.cells.length > 2) { free(S, ch, c, .5); for (const r of c.under) if (r.st === 'chunk') { r.v.copy(c.v); shatter(S, r, .5, r.fire); } return; }      // a hanging cage is torn off, the rest falls on
  if (o) { release(S, ch, .8); release(S, o, .8); S.on('hit', e); return; }
  if (ch.fire) lightAll(S, e);
  if (feet && n[1] < -.6) { if (burns(e) && sp > 3) { S.on('slam', c.pos, 1); ch.v.y *= .55; e.v.set(0, 0, 0); shatter(S, e, 2.6, ch.fire || e.fire); } else topple(S, ch, e); return; }
  release(S, ch, .6); if (ch.heavy) knock(S, e, ch.dir, ch.fire, ch.mass, false);
}
function swing(S, ch, dt) {
  const th = ch.th, x = ch.piv.x, y = ch.piv.y, z = ch.piv.z;
  if (!ch.air && ch.on.length && (ch.th > 1.2 || ch.on.every(e => e.st !== 'stand' && e.st !== 'stub'))) letGo(ch);
  if (ch.air) { ch.v.y -= CFG.G * dt; ch.piv.addScaledVector(ch.v, dt); }
  else { const m = spin(ch, ch.com, _p), lever = (m.x - ch.piv.x) * ch.dir.x + (m.z - ch.piv.z) * ch.dir.z, I = m.distanceToSquared(ch.piv) + (ch.H * ch.H + ch.W * ch.W * 4) / 12; ch.om += Math.max(CFG.G * lever / I, ch.pushed ? .8 : .25) * dt; }      // tipping: gravity pulls harder the further it leans
  ch.th += ch.om * dt; pose(ch); const hit = touch(S, ch); if (!hit) { if (ch.th > 1.75 || ch.piv.y < -6) release(S, ch, 1); return; }
  ch.th = th; ch.piv.set(x, y, z); pose(ch); react(S, ch, hit);
}
/* Falling parts flatten trees and hay, and set off barrels */
function flatten(S, c, dir, fire) { if (c.s.lo[1] < 2.8) for (const p of S.props) if (!p.gone && !p.down && SO.near(c.s, p.box, 0)) { const m = SO.meet(c.s, p.box); if (!m || m.gap > -.03) continue; p.down = S.t; const l = Math.hypot(m.n[0], m.n[2]); p.dx = l > .3 ? m.n[0] / l : dir.x; p.dz = l > .3 ? m.n[2] / l : dir.z; if (fire || p.kind === 'barrel' || p.kind === 'works') lightProp(S, p, p.kind === 'barrel' ? -.25 : 0); } }

/* ---------- parts on their own ---------- */
const across = (a, b, c, d, e, f) => [b * f - c * e, c * d - a * f, a * e - b * d];
const ease = (c, t) => { const m = c.s.m, i = c.ii, a = (m[0] * t[0] + m[3] * t[1] + m[6] * t[2]) * i[0], b = (m[1] * t[0] + m[4] * t[1] + m[7] * t[2]) * i[1], d = (m[2] * t[0] + m[5] * t[1] + m[8] * t[2]) * i[2]; return [m[0] * a + m[1] * b + m[2] * d, m[3] * a + m[4] * b + m[5] * d, m[6] * a + m[7] * b + m[8] * d]; };       // how easily c turns for a push that way
const kick = (c, n, r, j) => { c.v.x += n[0] * j * c.im; c.v.y += n[1] * j * c.im; c.v.z += n[2] * j * c.im; c.av.x += r[0] * j; c.av.y += r[1] * j; c.av.z += r[2] * j; };
const along = (c, n, a) => c.v.x * n[0] + c.v.y * n[1] + c.v.z * n[2] + c.av.x * a[0] + c.av.y * a[1] + c.av.z * a[2];
/* a pushes on b at the points of m. b does not move unless it is free. ch: the falling group b belongs to */
function link(L, a, b, m, ch, dt) {
  const n = m.n, loose = b.st === 'free'; let top = 0;
  for (const p of m.p) { const A = across(p[0] - a.pos.x, p[1] - a.pos.y, p[2] - a.pos.z, ...n), eA = ease(a, A), B = loose && across(p[0] - b.pos.x, p[1] - b.pos.y, p[2] - b.pos.z, ...n), eB = B && ease(b, B); let own = 0; _a.set(0, 0, 0); if (ch) { pace(ch, p[0], p[1], p[2], _a); own = _a.x * n[0] + _a.y * n[1] + _a.z * n[2]; }
    const sp = along(a, n, A) - (loose ? along(b, n, B) : own), g = p[3], hit = g < sp * dt + .004; if (hit) top = Math.max(top, sp);
    // the way it slides, for friction
    const r = [p[0] - a.pos.x, p[1] - a.pos.y, p[2] - a.pos.z], u = across(a.av.x, a.av.y, a.av.z, ...r); u[0] += a.v.x - _a.x; u[1] += a.v.y - _a.y; u[2] += a.v.z - _a.z; if (loose) { const w = across(b.av.x, b.av.y, b.av.z, p[0] - b.pos.x, p[1] - b.pos.y, p[2] - b.pos.z); for (let i = 0; i < 3; i++) u[i] -= w[i] + b.v.getComponent(i); }
    const k = u[0] * n[0] + u[1] * n[1] + u[2] * n[2], t = [u[0] - n[0] * k, u[1] - n[1] * k, u[2] - n[2] * k], l = Math.hypot(...t); let fr = null;
    if (l > .01) { for (let i = 0; i < 3; i++) t[i] /= l; const tA = across(...r, ...t), fA = ease(a, tA), tB = loose && across(p[0] - b.pos.x, p[1] - b.pos.y, p[2] - b.pos.z, ...t), fB = tB && ease(b, tB); fr = { t, tA, fA, tB, fB, j: 0, own: _a.x * t[0] + _a.y * t[1] + _a.z * t[2], K: 1 / (a.im + dot3(tA, fA) + (loose ? b.im + dot3(tB, fB) : 0)) }; }
    L.push({ a, b: loose ? b : null, n, A, eA, B, eB, own, fr, j: 0, K: 1 / (a.im + dot3(A, eA) + (loose ? b.im + dot3(B, eB) : 0)), goal: Math.min(g > 0 ? g / dt : Math.max(-1.5, (g + .008) * .25 / dt), hit && sp > 1.5 ? -.18 * sp : 1e9) }); }
  return top;
}
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function tumble(S, dt) {
  const F = S.free, L = [];
  for (const c of F) { if (c.st !== 'free') continue; c.v.y -= CFG.G * dt; const sp = c.v.length(), w = c.av.length(); if (sp > 22) c.v.multiplyScalar(22 / sp); if (w > 9) c.av.multiplyScalar(9 / w); c.pad = .02 + (Math.min(sp, 22) + Math.min(w, 9) * Math.max(c.hx, c.hz, c.hy)) * dt; c.held = false; }
  for (let i = 0; i < F.length; i++) { const c = F[i]; if (c.st !== 'free') continue; flatten(S, c, c.v, c.fire);
    for (const e of S.cells) { if (c.st !== 'free') break; if ((e.st !== 'stand' && e.st !== 'stub') || !SO.near(c.s, e.s, c.pad)) continue; const m = SO.meet(c.s, e.s, c.pad); if (!m) continue; if (e.st === 'stub' || e.type === 'rope') { if (m.gap < .02) shatter(S, e, 1.2, e.fire); continue; }
      const side = Math.hypot(c.v.x, c.v.z), vy = Math.abs(c.v.y), sp = link(L, c, e, m, null, dt); if (m.gap < .03) { c.held = true; if (c.fire) lightAll(S, e); }
      if (sp > 3) { _p.set(c.v.x, 0, c.v.z); if (e.t !== c.t || side > vy) knock(S, e, _p.clone(), c.fire, c.mass * 1.5, false); else if (burns(e) && c.mass > e.mass * .5) { e.v.set(0, 0, 0); shatter(S, e, 2.2, c.fire || e.fire); } }
      if (sp > 4.2 || m.gap < -.1) { S.on('crash', c.pos, 6, c.fire, c.hx); c.v.multiplyScalar(.4); shatter(S, c, 2.6, c.fire); } }
    for (const ch of S.chunks) if (!ch.done) for (const e of ch.cells) { if (c.st !== 'free') break; if (e.st !== 'chunk' || e.type === 'rope' || !SO.near(c.s, e.s, c.pad + .15)) continue; const m = SO.meet(c.s, e.s, c.pad + .15); if (!m) continue; const sp = link(L, c, e, m, ch, dt); if (m.gap < .03) c.held = true;
      if (sp > 3 && !ch.air) ch.om += Math.max(0, m.n[0] * ch.dir.x + m.n[2] * ch.dir.z) * Math.min(.5, c.mass * sp / ch.mass / Math.max(2, ch.H)); if (sp > 6 || m.gap < -.1) { S.on('crash', c.pos, 6, c.fire, c.hx); shatter(S, c, 2.6, c.fire); } }
    for (let j = i + 1; j < F.length && c.st === 'free'; j++) { const e = F[j]; if (e.st !== 'free' || !SO.near(c.s, e.s, c.pad + e.pad)) continue; const m = SO.meet(c.s, e.s, c.pad + e.pad); if (!m) continue; const sp = link(L, c, e, m, null, dt); if (m.gap < .03) c.held = e.held = true;
      if (sp > 5.5 || m.gap < -.1) { const w = c.mass < e.mass ? c : e; S.on('crash', w.pos, 5, w.fire, w.hx); shatter(S, w, 2.4, w.fire); } } }
  for (let n = 0; n < 8; n++) for (const l of L) { const { a, b } = l; if (a.st !== 'free' || (b && b.st !== 'free')) continue;
    let j = l.j; l.j = Math.max(0, j + (along(a, l.n, l.A) - (b ? along(b, l.n, l.B) : l.own) - l.goal) * l.K); j -= l.j; if (j) { kick(a, l.n, l.eA, j); if (b) kick(b, l.n, l.eB, -j); }
    const f = l.fr; if (!f) continue; j = f.j; f.j = Math.max(-.5 * l.j, Math.min(.5 * l.j, j + (along(a, f.t, f.tA) - (b ? along(b, f.t, f.tB) : f.own)) * f.K)); j -= f.j; if (j) { kick(a, f.t, f.fA, j); if (b) kick(b, f.t, f.fB, -j); } }
  for (const c of F) { if (c.st !== 'free') continue; c.pos.addScaledVector(c.v, dt); turn(c.q, c.av, dt); SO.put(c.s, c.pos, c.q); let hit = false;
    if (c.pos.y < -7) { place(c); for (const g of [...c.guys]) { fling(S, g, V(0, 0, 0)); g.st = 'out'; } c.load = ''; for (const k of c.planks) k.st = 'lost'; c.planks = []; c.st = 'gone'; continue; }
    if (c.s.lo[1] < 1 && c.pos.y > -1) for (const u of c.s.v) if (u[1] < .02 || (c.v.y < -2 && u[1] < heap(S, u[0], u[2]))) if (Math.hypot(u[0], u[2]) < S.isle || Math.hypot(c.pos.x, c.pos.z) < S.isle) { hit = true; break; }
    if (hit) { place(c); crash(S, c); continue; }
    c.calm = c.held && c.v.lengthSq() < 1 ? c.calm + dt : 0; if (c.calm > .4 || (c.old = (c.old || 0) + dt) > 6) { place(c); S.on('crash', c.pos, 3, c.fire, c.hx); shatter(S, c, 1.4, c.fire); } }      // nothing stays lying on a roof: it breaks and the planks do
  S.free = F.filter(c => c.st === 'free');
}
/* A small round thing at p runs into standing part e: how deep, and _n which way out. Skips the way it is coming from */
const _n = V(), _u = V();
function bump(e, p, r, v) {
  const x = p.x - e.at.x, z = p.z - e.at.z, dx = e.hx + r - Math.abs(x), dz = e.hz + r - Math.abs(z), up = e.top + r - p.y, dn = p.y - e.y0 + r; if (dx <= 0 || dz <= 0 || up <= 0 || dn <= 0) return 0; let d = 1e9; const way = (k, a, b, c) => { if (k < d && v.x * a + v.y * b + v.z * c < .01) { d = k; _n.set(a, b, c); } };
  if (e.type === 'roof') { const f = e.turned, s = f ? e.hz : e.hx, q = f ? z : x, l = Math.hypot(e.h, s), k = r - (e.h * Math.abs(q) + s * (p.y - e.y0) - s * e.h) / l; if (k <= 0) return 0; const a = Math.sign(q || 1) * e.h / l; way(k, f ? 0 : a, s / l, f ? a : 0); if (f) way(dx, Math.sign(x), 0, 0); else way(dz, 0, 0, Math.sign(z)); way(dn, 0, -1, 0); }
  else { way(up, 0, 1, 0); way(dx, Math.sign(x), 0, 0); way(dz, 0, 0, Math.sign(z)); way(dn, 0, -1, 0); }
  return d < 1e9 ? d : 0;
}
function crash(S, c) {                                                          // a part meets the ground
  const sp = c.v.length(), p = c.pos, big = Math.max(c.hx, c.hz); S.on('crash', p, sp, c.fire, big); shatter(S, c, Math.min(4.2, 1.4 + sp * .22), c.fire); if (c.fire) ignite(S, p.x, .4, p.z, 1.1 + big * .6);
  for (const g of S.guys) if (g.st === 'ground' && Math.hypot(g.pos.x - p.x, g.pos.z - p.z) < 1 + big * .6) fling(S, g, V(g.pos.x - p.x, 0, g.pos.z - p.z).normalize().multiplyScalar(3));
  for (const q of S.props) if ((q.kind === 'barrel' || q.kind === 'works') && Math.hypot(q.x - p.x, q.z - p.z) < .8 + big * .7) lightProp(S, q);
}
/* Powder barrel. c: the part it stood in, if any */
function boom(S, p, c) {
  S.on('boom', p);
  if (c && upright(c)) { const up = groupOf(c).filter(e => e !== c); c.load = ''; c.v.set(0, 0, 0); shatter(S, c, 6, true);
    for (const e of up) { unhook(S, e); e.st = 'free'; e.fire = burns(e); e.v.set(S.rr(-2.4, 2.4), S.rr(6.5, 9) - (e.y0 - c.y0) * .25, S.rr(-2.4, 2.4)); e.av.set(S.rr(-3, 3), S.rr(-1, 1), S.rr(-3, 3)); S.free.push(e); } }
  const seen = new Set(c ? [c.t] : []);
  for (const e of [...S.cells]) if (upright(e) && e.type !== 'base' && !seen.has(e.t)) { _a.set(Math.max(0, Math.abs(e.pos.x - p.x) - e.hx), Math.max(0, Math.abs(e.pos.y - p.y) - e.hy), Math.max(0, Math.abs(e.pos.z - p.z) - e.hz)); if (_a.length() < CFG.BOOM * .7) { seen.add(e.t); knock(S, e, V(e.pos.x - p.x, 0, e.pos.z - p.z), true, 9, true); } }
  ignite(S, p.x, p.y, p.z, 3.1);
  for (const g of S.guys) if (g.st === 'ground' && Math.hypot(g.pos.x - p.x, g.pos.z - p.z) < 3 && p.y < 3) fling(S, g, V(g.pos.x - p.x, 0, g.pos.z - p.z).normalize().multiplyScalar(4));
  for (const k of S.loose) { const d = k.pos.distanceTo(p); if (d < 3.4 && k.st !== 'lost') { k.st = 'fly'; k.v.copy(k.pos).sub(p).normalize().multiplyScalar((3.4 - d) * 3).add(_a.set(0, 3, 0)); k.av.set(S.rr(-9, 9), S.rr(-9, 9), S.rr(-9, 9)); } }
}
function rockets(S, p) {
  S.on('whoosh', p);
  for (let i = 0; i < 8; i++) later(S, .1 + i * .13, () => {
    const open = S.cells.filter(e => e.st === 'stand' && burns(e) && !e.lit && e.pos.distanceTo(p) < 11), aim = open.length && S.R() < .62 ? open[S.R() * open.length | 0].pos.clone().add(_a.set(S.rr(-.5, .5), 0, S.rr(-.5, .5))) : V(p.x + S.rr(-7, 7), S.R() < .5 ? .2 : S.rr(7, 11), p.z + S.rr(-7, 7));
    S.rockets.push({ a: p.clone(), b: aim, t: 0, d: S.rr(.6, .95), up: S.rr(2.5, 5), pos: p.clone(), hue: i, spark: V(S.rr(-1, 1), 0, S.rr(-1, 1)) }); S.on('rocket', p); });
}


/* ---------- one step ---------- */
const heap = (S, x, z) => { const i = tile(x, z); return i < 0 ? 0 : S.pile[i] * .7; };                                            // how high the broken wood lies here
const tile = (x, z) => { const i = Math.floor(x * 2) + 24, j = Math.floor(z * 2) + 24; return i < 0 || j < 0 || i > 47 || j > 47 ? -1 : j * 48 + i; };
function step(S, dt = 1 / 60) {
  S.t += dt; const t = S.t;
  for (const l of S.late.filter(l => l.t <= t)) l.f(); S.late = S.late.filter(l => l.t > t);
  for (const a of S.throws) if ((a.t -= dt) <= 0) land(S, a); S.throws = S.throws.filter(a => a.t > 0);

  for (const c of S.cells) {
    if (c.st !== 'stand' || !c.lit || c.lit > t) continue; const age = t - c.lit;
    if (c.load && age > .45) { if (c.load === 'b') { boom(S, c.pos.clone(), c); continue; } c.load = ''; rockets(S, c.pos.clone()); }
    c.posts.forEach((p, i) => { if (!p.lit || p.lit > t || c.st !== 'stand') return; const a = t - p.lit;
      if (a > (c.k.weak ? .15 : CFG.CLIMB) && !p.up) { p.up = true; for (const e of c.t.cells) if (upright(e) && burns(e) && e.under.includes(c) && c.type !== 'rope') lightNear(S, e, p.x, p.z); }
      if (c.type === 'straw' && a > .3) for (const e of c.t.cells) if (e.type === 'straw' && !e.lit && Math.abs(e.y0 - c.y0) < .1 && e.at.distanceTo(c.at) < 2.5) { e.push = c.push; light(S, e, 0); }      // straw sets the next straw pillar on fire
      if (c.k.four && a > CFG.SIDE) { light(S, c, (i + 1) % 4); light(S, c, (i + 3) % 4); }
      if (a > c.k.burn * p.k && !p.gone) { p.gone = true; c.t.check = true; S.on('post', c, p);
        if (c.k.four) { const j = c.planks.findIndex(k => k.post === i); if (j >= 0) loosen(S, c.planks.splice(j, 1)[0], _a.set(p.dx, .6, p.dz), _b.set(p.dz * 2, 0, -p.dx * 2), true); } else { c.v.set(0, 0, 0); shatter(S, c, c.k.weak ? 2.4 : 1.5, true); } } });
    if (c.st === 'stand' && (c.k.four || c.type === 'deck') && age > CFG.HOP) for (const g of [...c.guys]) if (age > CFG.HOP + (g.id % 3) * .18) fling(S, g, V(g.pos.x - c.pos.x, 0, g.pos.z - c.pos.z + .3).add(_a.set(S.rr(-.4, .4), 0, S.rr(-.1, .4))).normalize().multiplyScalar(3.4));
  }
  for (const b of S.builds) if (b.check) balance(S, b);
  for (const b of S.bridges) if (!b.cut) { const n = b.segs.length;
    if (b.A.lit && t - b.A.lit > .3 && !b.segs[0].lit) b.segs[0].lit = t; if (b.B.lit && t - b.B.lit > .3 && !b.segs[n - 1].lit) b.segs[n - 1].lit = t;
    for (let i = 0; i < n; i++) if (b.segs[i].lit && t - b.segs[i].lit > .14) { if (i) b.segs[i - 1].lit ||= t; else lightAll(S, b.A); if (i < n - 1) b.segs[i + 1].lit ||= t; else lightAll(S, b.B); }
    if (b.segs.some(k => k.lit && t - k.lit > 2.4)) snap(S, b); }

  for (const p of S.props) { if (!p.lit || p.gone || p.lit > t) continue; const age = t - p.lit;
    if (p.kind === 'barrel') { if (age > .35) { p.gone = true; boom(S, V(p.x, .5, p.z), null); } }
    else if (p.kind === 'works') { if (age > .4) { p.gone = true; rockets(S, V(p.x, .6, p.z)); } }
    else { if (age > .35 && age < 2.6) ignite(S, p.x, .6, p.z, p.kind === 'hay' ? 1.9 : 1.5); if (age > 3) p.gone = true; } }

  for (const c of S.cells) if (c.st === 'stub') crumble(S, c, dt);
  for (let n = dt > .009 ? 2 : 1, i = 0; i < n; i++) { for (const ch of S.chunks) if (!ch.done) swing(S, ch, dt / n); S.chunks = S.chunks.filter(c => !c.done); if (S.free.length) tumble(S, dt / n); }
  for (const ch of S.chunks) for (const e of ch.cells) if (e.st === 'chunk') place(e); for (const c of S.free) place(c); shove(S);

  const beat = t > S.heat; if (beat) S.heat = t + .2;
  for (const k of S.loose) {
    if (k.fire) { k.char = Math.min(1, k.char + dt * .5); if (k.fire < t) k.fire = 0; else if (beat && k.st === 'rest' && k.pos.y < 1.4) ignite(S, k.pos.x, .5, k.pos.z, .75); }
    if (k.on && k.on.st !== 'stand') { k.on = null; if (k.st === 'rest') k.st = 'fly'; }      // what it lay on is gone
    else if (k.on && k.fire && beat && burns(k.on)) lightNear(S, k.on, k.pos.x, k.pos.z);
    if (k.st !== 'fly') continue;
    k.v.y -= CFG.G * dt; k.pos.addScaledVector(k.v, dt); turn(k.q, k.av, dt); if (bounce(S, k)) continue;
    if (k.hit && t - k.hit < .1 && t > (k.look || 0)) { if (k.was && k.was.distanceToSquared(k.pos) < .012) { const e = t - (k.byT || -9) < .1 ? k.by : null, x = e ? k.pos.x - e.at.x : 0, z = e ? k.pos.z - e.at.z : 0; if (!e || (k.stuck || 0) > 5 || (Math.abs(x) < e.hx + .15 && Math.abs(z) < e.hz + .15)) { k.st = 'rest'; k.on = e; continue; } k.stuck = (k.stuck || 0) + 1; const l = Math.hypot(x, z) || 1; k.v.x += x / l * 1.6; k.v.z += z / l * 1.6; } (k.was ||= V()).copy(k.pos); k.look = t + .5; }      // leaning on something and hardly moving: let it lie, unless its middle hangs in the air. Then it slides off
    if (k.pos.y < -8) { k.st = 'lost'; continue; }
    if (k.pos.x * k.pos.x + k.pos.z * k.pos.z > S.isle * S.isle || k.pos.y > 3.5) continue;
    const h = k.h, ax = h.x > h.y ? (h.x > h.z ? 0 : 2) : (h.y > h.z ? 1 : 2), long = Math.max(h.x, h.y, h.z), thin = Math.min(h.x, h.y, h.z);
    _a.set(ax === 0 ? 1 : 0, ax === 1 ? 1 : 0, ax === 2 ? 1 : 0).applyQuaternion(k.q); const i = tile(k.pos.x, k.pos.z), g = i < 0 ? 0 : S.pile[i], y = g + Math.abs(_a.y) * long + thin;
    if (k.pos.y > y || k.pos.y < -1) continue;
    k.hit = t; k.pos.y += (y - k.pos.y) * .6; if (k.v.y < 0) k.v.y *= -.22; k.v.x *= .72; k.v.z *= .72; k.av.multiplyScalar(.7);
    _b.set(_a.x, _a.y > 0 ? .06 : -.06, _a.z).normalize(); _q.setFromUnitVectors(_a, _b); _q2.identity().slerp(_q, .14); k.q.premultiply(_q2);
    if (k.v.lengthSq() < .25 && Math.abs(_a.y) < .2) { k.st = 'rest'; if (i >= 0) S.pile[i] = Math.min(1.3, g + h.x * h.y * h.z * 8 / .25 * .45); }
  }

  for (const g of S.guys) if (g.st === 'fly') { g.v.y -= CFG.G * dt; g.pos.addScaledVector(g.v, dt); if (S.t - g.t0 < 4) for (const e of S.cells) if (e.st === 'stand' && e !== g.skip && e.type !== 'rope' && Math.abs(g.pos.x - e.at.x) < e.hx + .3 && Math.abs(g.pos.z - e.at.z) < e.hz + .3) { const d = bump(e, _p.set(g.pos.x, g.pos.y + .3, g.pos.z), .25, g.v); if (!d) continue; g.pos.addScaledVector(_n, d); g.v.addScaledVector(_n, -1.5 * g.v.dot(_n)); if (_n.y > .5) { g.v.y = Math.max(g.v.y, 3); g.v.x += Math.sign(g.pos.x - e.at.x) * 1.2; g.v.z += Math.sign(g.pos.z - e.at.z) * 1.2; } }      // bounces off roofs and walls
    const on = Math.hypot(g.pos.x, g.pos.z) < S.isle; if (g.v.y < 0 && (on ? g.pos.y < .15 && g.pos.y > -1 : g.pos.y < -4)) { g.st = 'out'; S.on('out', g); } }
  for (const r of S.rockets) { r.t += dt / r.d; const u = Math.min(1, r.t); r.pos.copy(r.a).lerp(r.b, u); r.pos.y += Math.sin(u * Math.PI) * r.up; if (u === 1) { S.on('burst', r); ignite(S, r.b.x, r.b.y, r.b.z, 1.25); } } S.rockets = S.rockets.filter(r => r.t < 1);
  for (const p of S.patches) if (beat) ignite(S, p.x, .3, p.z, p.r); S.patches = S.patches.filter(p => p.end > t);
  if (!S.last && S.left > 0 && S.guys.every(g => g.st === 'fly' || g.st === 'out' || (g.cell && g.cell.st !== 'stand'))) { S.last = true; S.on('last'); }
}
/* Falling parts push the planks they run into out of the way */
function shove(S) {
  const go = (c, ch) => { const { lo, hi, m } = c.s; for (const k of S.loose) { if (k.st !== 'fly') continue; const p = k.pos; if (p.x < lo[0] || p.x > hi[0] || p.y < lo[1] || p.y > hi[1] || p.z < lo[2] || p.z > hi[2]) continue; const x = p.x - c.pos.x, y = p.y - c.pos.y, z = p.z - c.pos.z, l = [m[0] * x + m[3] * y + m[6] * z, m[1] * x + m[4] * y + m[7] * z, m[2] * x + m[5] * y + m[8] * z], h = [c.hx, c.hy, c.hz]; let b = 0, d = 1e9;
    for (let i = 0; i < 3; i++) { const g = h[i] - Math.abs(l[i]); if (g < d) { d = g; b = i; } } if (d <= 0 || (c.type === 'roof' && l[1] > c.h * (.5 - Math.abs(l[c.turned ? 2 : 0]) / h[c.turned ? 2 : 0]))) continue; const s = Math.sign(l[b] || 1); _n.set(m[b] * s, m[b + 3] * s, m[b + 6] * s);
    p.addScaledVector(_n, d + .02); if (ch) pace(ch, p.x, p.y, p.z, _a); else _a.copy(c.v); const w = _a.dot(_n) - k.v.dot(_n); if (w > 0) k.v.addScaledVector(_n, w * 1.1); } };
  for (const ch of S.chunks) for (const c of ch.cells) if (c.st === 'chunk' && c.type !== 'rope') go(c, ch); for (const c of S.free) go(c, null);
}
/* A broken plank against the standing parts: tries points along its length. True when it lies still on one */
function bounce(S, k) {
  const h = k.h, p = k.pos, ax = h.x > h.y ? (h.x > h.z ? 0 : 2) : (h.y > h.z ? 1 : 2), long = h.getComponent(ax), thin = Math.min(h.x, h.y, h.z), n = Math.min(5, Math.ceil(long / .5)); let set = false;
  for (const b of S.builds) { if (p.x < b.lo[0] - long || p.x > b.hi[0] + long || p.z < b.lo[2] - long || p.z > b.hi[2] + long || p.y > b.hi[1] + long) continue; _u.set(ax === 0 ? 1 : 0, ax === 1 ? 1 : 0, ax === 2 ? 1 : 0).applyQuaternion(k.q);
    for (const e of b.cells) { if (e.st !== 'stand' || e === k.skip || e.type === 'rope' || p.x < e.s.lo[0] - long || p.x > e.s.hi[0] + long || p.z < e.s.lo[2] - long || p.z > e.s.hi[2] + long || p.y < e.y0 - long || p.y > e.top + long) continue;
      for (let i = -n; i <= n; i++) { const f = i / n * long; _p.copy(p).addScaledVector(_u, f); const x = f * _u.x, y = f * _u.y, z = f * _u.z, w = k.av; _b.set(k.v.x + w.y * z - w.z * y, k.v.y + w.z * x - w.x * z, k.v.z + w.x * y - w.y * x); const d = bump(e, _p, thin, _b); if (!d) continue;
        p.addScaledVector(_n, d); k.hit = k.byT = S.t; k.by = e; const s = _b.dot(_n), c = across(x, y, z, _n.x, _n.y, _n.z), I = long * long / 3 + .03; if (s < 0) { const j = -1.2 * s / (1 + dot3(c, c) / I); k.v.multiplyScalar(.93).addScaledVector(_n, j); w.x += c[0] * j / I; w.y += c[1] * j / I; w.z += c[2] * j / I; }
        const ox = p.x - e.at.x, oz = p.z - e.at.z, mx = Math.abs(_u.x) * long * .5, mz = Math.abs(_u.z) * long * .5;      // most of it must be on top, or it slides off the edge
        if (_n.y > .9 && Math.abs(ox) < e.hx && Math.abs(oz) < e.hz) { if (e.hx > .5 && Math.abs(ox) > Math.max(e.hx - mx, e.hx * .3)) { k.v.x += Math.sign(ox) * .12; continue; } if (e.hz > .5 && Math.abs(oz) > Math.max(e.hz - mz, e.hz * .3)) { k.v.z += Math.sign(oz) * .12; continue; } set = true; k.on = e; w.multiplyScalar(.86); _q.setFromUnitVectors(_u, _a.set(_u.x, 0, _u.z).normalize()); if (Math.abs(_u.y) < .95) k.q.premultiply(_q2.identity().slerp(_q, .12)); } } } }
  if (set && k.on && (Math.abs(p.x - k.on.at.x) > k.on.hx + .1 || Math.abs(p.z - k.on.at.z) > k.on.hz + .1)) set = false;      // pushed off the edge meanwhile
  if (!set) k.on = null; else if (k.v.lengthSq() < .3 && Math.abs(_u.y) < .25) { k.st = 'rest'; return true; }
  return false;
}
function turn(q, w, dt) { const a = w.length() * dt; if (a > 1e-5) q.premultiply(_q2.setFromAxisAngle(_b.copy(w).normalize(), a)); }
/* Can anything still happen without another match? */
function busy(S) {
  return !!(S.throws.length || S.late.length || S.chunks.length || S.free.length || S.rockets.length || S.patches.length) || S.cells.some(c => (c.st === 'stand' && c.lit) || c.st === 'stub') || S.props.some(p => p.lit && !p.gone) ||
    S.bridges.some(b => !b.cut && b.segs.some(k => k.lit)) || S.loose.some(k => k.fire && k.st !== 'lost') || S.guys.some(g => g.st === 'fly');
}
root.Burn = { CFG, KIND, make, step, busy, throwAt, ignite, boom, lightAll, later, balance, burns };
if (typeof module !== 'undefined' && module.exports) module.exports = root.Burn;
})(typeof globalThis !== 'undefined' ? globalThis : this);
