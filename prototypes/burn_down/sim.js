/* Burn Down: the rules, with no graphics. game.js draws what happens here and tools/check_levels.js plays it in Node.

   A build is a pile of parts (rooms, pillars, decks, roofs). What rests on what is worked out from where the parts are.
   Fire eats the corner posts of a room, or a whole pillar. After every loss each part is checked: is the weight of
   everything on it still above what holds it up? If not, that whole group tips over the edge that is left, or drops
   when nothing is left. A group that meets another build knocks it over. Parts that hit the ground break into planks. */
(function (root) {
'use strict';
if (!root.THREE && typeof require !== 'undefined') { root.window ||= root; require('./three.min.js'); }      // three.js puts itself on window
const T = root.THREE, V = (x, y, z) => new T.Vector3(x, y, z), UP = V(0, 1, 0);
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
      const k = KIND[o.type], hy = o.h / 2, c = { t, i: t.cells.length, id: o.id, type: o.type, k, hx: o.hx, hy, hz: o.hz, h: o.h, y0: o.y, top: o.y + o.h, st: 'stand', posts: [], lit: 0, fire: false, planks: [], guys: [], load: o.load || '', pos: V(o.x, o.y + hy, o.z), at: V(o.x, o.y + hy, o.z), q: new T.Quaternion(), v: V(), av: V(), mass: k.mass * o.hx * o.hz * Math.min(o.h, 2), under: [], push: null };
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
    t.order = [...t.cells].sort((a, b) => a.y0 - b.y0); S.builds.push(t);
  });
  for (const [kind, x, z] of L.props || []) S.props.push({ kind, x, z, lit: 0, gone: false, r: kind === 'tree' ? .5 : kind === 'hay' ? .6 : .4, s: S.rr(.85, 1.2) });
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
function fling(S, g, v) { if (g.st === 'fly' || g.st === 'out') return; g.st = 'fly'; if (g.cell) { g.cell.guys.splice(g.cell.guys.indexOf(g), 1); g.cell = null; } g.v.copy(v); g.v.y = Math.max(g.v.y, 0) + S.rr(5, 7.5); g.spin = S.rr(-9, 9); g.t0 = S.t; S.left--; S.on('fling', g); }

/* ---------- breaking ---------- */
const HARD = { stone: 1, brick: 1 };
function loosen(S, k, v, av, fire) { if (k.st === 'fly') return; k.st = 'fly'; k.v.copy(v); k.av.copy(av); k.c = null; if (fire && !HARD[k.col]) k.fire = S.t + S.rr(1.6, 3); S.loose.push(k); }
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
/* The points under part c that still carry it */
function holds(c) {
  const pts = []; for (const e of c.under) if (upright(e)) { const x0 = Math.max(c.at.x - c.hx, e.at.x - e.hx), x1 = Math.min(c.at.x + c.hx, e.at.x + e.hx), z0 = Math.max(c.at.z - c.hz, e.at.z - e.hz), z1 = Math.min(c.at.z + c.hz, e.at.z + e.hz);
    if (e.k.four && e.type !== 'cage') { for (const p of e.posts) if (!p.gone) pts.push([Math.max(x0, Math.min(x1, p.x)), Math.max(z0, Math.min(z1, p.z))]); } else pts.push([x0, z0], [x1, z0], [x1, z1], [x0, z1]); }
  return pts;
}
function balance(S, t) {
  for (let again = true, n = 0; again && n < 30; n++) { again = false;
    for (const c of t.order) { if (!upright(c)) continue;
      if (c.k.four && c.posts.filter(p => p.gone).length > (t.cells.some(e => upright(e) && e.under.includes(c)) ? 2 : 1)) { c.v.set(0, 0, 0); shatter(S, c, 1.5, true); again = true; break; }
      if (!c.under.length) continue; const g = groupOf(c), m = centre(g, _p), pts = holds(c), hang = c.under.some(e => e.type === 'rope') || c.type === 'rope';
      if (!pts.length) { fall(S, g, c, null, 0); again = true; break; }
      if (hang) continue; let worst = .06, d = null, edge = 0; for (const q of DIR) { let far = -1e9; for (const p of pts) far = Math.max(far, p[0] * q.x + p[1] * q.z); const over = m.x * q.x + m.z * q.z - far; if (over > worst) { worst = over; d = q; edge = far; } }
      if (d) { fall(S, g, c, d, edge); again = true; break; } } }
  t.check = false;
}
/* Group g, with c at the bottom, starts to fall: over the edge that still holds it (d), or straight down (no d) */
function fall(S, g, c, d, edge, spin = 0) {
  const m = centre(g, V()), lost = c.under.filter(e => e.push || e.k.four).find(e => e.push), drop = !d, dir = V(0, 0, 0); if (d) dir.set(d.x, 0, d.z); else if (lost) dir.set(lost.push.x, 0, lost.push.z); else dir.set(S.rr(-1, 1), 0, S.rr(-1, 1)); dir.normalize();
  const along = m.x * dir.x + m.z * dir.z, piv = V(m.x, c.y0, m.z); if (d) piv.addScaledVector(dir, edge - along);
  const fire = g.some(e => e.fire); let H = 0, W = 0, mass = 0; for (const e of g) { H = Math.max(H, e.top - c.y0); W = Math.max(W, reach(e, dir)); mass += e.mass; e.st = 'chunk'; unhook(S, e); }
  const ch = { t: c.t, cells: g, foot: c, dir, axis: V(dir.z, 0, -dir.x), r0: piv.clone(), piv, th: 0, om: spin || (drop ? (c.type === 'cage' || c.type === 'rope' ? .05 : .32) : .02), vy: 0, drop, pushed: !!spin, H, W, mass, com: m, fire, heavy: mass > 1.2, edge: V(c.at.x, c.y0, c.at.z).addScaledVector(dir, reach(c, dir)) };
  S.chunks.push(ch); S.on('crack', c, g.length);
  for (const e of c.under) if (upright(e) && e.k.four && e.posts.some(p => p.gone)) { e.st = 'stub'; e.t.check = true; for (const k of [...e.planks]) if (k.lp.x * dir.x + k.lp.z * dir.z > .1) { e.planks.splice(e.planks.indexOf(k), 1); loosen(S, k, _a.copy(dir).multiplyScalar(S.rr(.2, 1.6)), _b.set(S.rr(-3, 3), S.rr(-3, 3), S.rr(-3, 3)), true); } later(S, .5, () => { e.v.set(0, 0, 0); shatter(S, e, 1.2, true); }); }
  c.t.check = true;
}
const spin = (ch, r, out) => out.copy(r).sub(ch.r0).applyQuaternion(_q.setFromAxisAngle(ch.axis, ch.th)).add(ch.piv);       // where a point of a falling group is now
function floorAt(S, x, z, below) { let y = Math.hypot(x, z) < S.isle ? 0 : -99, on = null; for (const c of S.cells) if (upright(c) && c.top < below + .3 && c.top > y && Math.abs(x - c.at.x) < c.hx && Math.abs(z - c.at.z) < c.hz) { y = c.top; on = c; } return [y, on]; }
function inside(S, p, ch, own) { for (const e of S.cells) if (upright(e) && (e.t !== own || (ch && ch.th > .35 && p.y < e.top - .25))) if (Math.abs(p.x - e.at.x) < e.hx + .08 && Math.abs(p.z - e.at.z) < e.hz + .08 && p.y > e.y0 && p.y < e.top + .05) return e; return null; }
/* Something heavy runs into part e: the build tips over from as low as two floors down */
function knock(S, e, dir, fire, mass, hard) {
  if (!upright(e)) return; S.on('hit', e); if (fire) lightAll(S, e);
  let best = null; for (const c of e.t.order) if (upright(c) && c.type !== 'base' && c.type !== 'rope' && (hard || c.y0 > e.y0 - 3.3)) { const g = groupOf(c); if (g.includes(e)) { best = [c, g]; break; } }
  if (!best) { if (e.type === 'base') return; best = [e, groupOf(e)]; } const [c, g] = best, w = g.reduce((a, x) => a + x.mass, 0);
  if (!hard && mass < w * .22) { if (e.type !== 'brick' && e.mass < 1.2) { e.v.copy(dir).multiplyScalar(3); shatter(S, e, 2.4, fire || e.fire); } return; }
  const d = V(dir.x, 0, dir.z).normalize(); fall(S, g, c, d, c.at.x * d.x + c.at.z * d.z + reach(c, d), .75);
}
function release(S, ch, slow) {
  const w = V().copy(ch.axis).multiplyScalar(ch.om);
  for (const e of ch.cells) { if (e.st !== 'chunk') continue; e.st = 'free'; e.v.copy(w).cross(_a.copy(e.pos).sub(ch.piv)).multiplyScalar(slow); e.v.y += ch.vy; e.v.x += S.rr(-.4, .4); e.v.z += S.rr(-.4, .4); e.av.copy(w).multiplyScalar(.7); e.fire = burns(e) && (e.fire || ch.fire); S.free.push(e); }
  ch.done = true; ch.t.check = true;
}
const low = c => { const x = c.q.x, y = c.q.y, z = c.q.z, w = c.q.w; return c.pos.y - Math.abs(2 * (x * y + w * z)) * c.hx - Math.abs(1 - 2 * (x * x + z * z)) * c.hy - Math.abs(2 * (y * z - w * x)) * c.hz; };      // its lowest point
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

  for (const ch of S.chunks) {
    const pos = _p; let floor = false, hit = null;
    if (ch.drop) { ch.vy -= CFG.G * dt; ch.piv.y += ch.vy * dt; ch.th += ch.om * dt;
      for (const r of [ch.edge, _b.copy(ch.foot.at).setY(ch.foot.y0).clone()]) { spin(ch, r, pos); const [y, on] = floorAt(S, pos.x, pos.z, pos.y - ch.vy * dt); if (pos.y > y) continue;
        if (!on) { if (y > -9) { if (ch.H > ch.W * 1.7) { ch.drop = false; ch.pushed = true; ch.vy = 0; ch.piv.copy(spin(ch, ch.edge, pos)).setY(Math.max(0, pos.y)); ch.r0.copy(ch.edge); ch.om = Math.max(ch.om, .55); S.on('slam', ch.piv, 1); } else floor = true; } break; }
        S.on('slam', pos, 1); if (ch.fire) lightAll(S, on); if (on.type !== 'base' && on.type !== 'brick' && on.type !== 'col' && ch.vy < -3) { ch.vy *= .55; on.v.set(0, 0, 0); shatter(S, on, 2.6, ch.fire || on.fire); } else { ch.drop = false; ch.pushed = true; ch.vy = 0; const e = spin(ch, ch.edge, pos).clone(); ch.piv.copy(e).setY(Math.max(e.y, y)); ch.r0.copy(ch.edge); ch.om = Math.max(ch.om, .6); } break; }
    } else {                                                                     // tipping: gravity pulls harder the further it leans
      const m = spin(ch, ch.com, pos), lever = (m.x - ch.piv.x) * ch.dir.x + (m.z - ch.piv.z) * ch.dir.z, I = m.distanceToSquared(ch.piv) + (ch.H * ch.H + ch.W * ch.W * 4) / 12;
      ch.om += Math.max(CFG.G * lever / I, ch.pushed ? .8 : .25) * dt; ch.th += ch.om * dt;
      if (ch.r0.distanceToSquared(ch.edge) > .01) { const e = spin(ch, ch.edge, pos), [y] = floorAt(S, e.x, e.z, e.y + .5); if (e.y <= y) { ch.piv.copy(e).setY(y); ch.r0.copy(ch.edge); ch.pushed = true; S.on('slam', e, .6); } }      // the low edge lands: it tips over that edge from now on
    }
    for (const e of ch.cells) { if (e.st !== 'chunk') continue; spin(ch, e.at, e.pos); e.q.copy(_q); place(e); if (hit) continue; const f = reach(e, ch.dir), s = Math.abs(ch.dir.z) * e.hx + Math.abs(ch.dir.x) * e.hz;
      if (ch.th > .1 || ch.vy < -2) for (const [u, v, w] of [[0, 0, 0], [f, 0, e.hy], [f, 0, -e.hy], [f, s, e.hy], [f, -s, e.hy], [f, s, -e.hy], [f, -s, -e.hy]]) {
        _a.set(e.at.x + ch.dir.x * u - ch.dir.z * v, e.at.y + w, e.at.z + ch.dir.z * u + ch.dir.x * v); if (_a.distanceToSquared(ch.r0) < .5) continue; spin(ch, _a, pos);
        if (pos.y < .06 && !ch.drop && Math.hypot(pos.x, pos.z) < S.isle && pos.y > -1) floor = true; const x = inside(S, pos, ch, ch.t); if (x) { hit = x; break; } } }
    if (hit) { release(S, ch, .55); if (ch.heavy) knock(S, hit, ch.dir, ch.fire, ch.mass, false); else if (ch.fire) lightAll(S, hit); }
    else if (floor) release(S, ch, 1); else if (ch.th > 1.75 || ch.piv.y < -6) release(S, ch, 1);
  }
  S.chunks = S.chunks.filter(c => !c.done);

  for (const c of S.free) {
    if (c.st !== 'free') continue; c.v.y -= CFG.G * dt; c.pos.addScaledVector(c.v, dt); turn(c.q, c.av, dt); place(c);
    if (Math.hypot(c.pos.x, c.pos.z) < S.isle && low(c) < .05 && c.pos.y > -1) { crash(S, c); continue; }
    if (c.pos.y < -7) { for (const g of [...c.guys]) { fling(S, g, V(0, 0, 0)); g.st = 'out'; } c.load = ''; for (const k of c.planks) k.st = 'lost'; c.planks = []; c.st = 'gone'; continue; }
    if (c.v.lengthSq() > 9) { const e = inside(S, c.pos, null, c.t); if (e) { knock(S, e, V(c.v.x, 0, c.v.z), c.fire, c.mass * 1.5, false); c.v.multiplyScalar(.4); S.on('crash', c.pos, 6, c.fire, c.hx); shatter(S, c, 2.6, c.fire); } }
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
  return !!(S.throws.length || S.late.length || S.chunks.length || S.free.length || S.rockets.length || S.patches.length) || S.cells.some(c => (c.st === 'stand' && c.lit) || c.st === 'stub') || S.props.some(p => p.lit && !p.gone) ||
    S.bridges.some(b => !b.cut && b.segs.some(k => k.lit)) || S.loose.some(k => k.fire && k.st !== 'lost') || S.guys.some(g => g.st === 'fly');
}
root.Burn = { CFG, KIND, make, step, busy, throwAt, ignite, boom, lightAll, later, balance, burns };
if (typeof module !== 'undefined' && module.exports) module.exports = root.Burn;
})(typeof globalThis !== 'undefined' ? globalThis : this);
