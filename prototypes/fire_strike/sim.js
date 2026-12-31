/* Fire Strike: the rules, with no graphics. game.js draws what happens here and tools/check_levels.js plays it in Node.

   A build is a pile of parts (rooms, pillars, decks, roofs). What rests on what is worked out from where the parts are.
   Fire eats the corner posts of a room, or a whole pillar. After every loss each part is checked: is the weight of
   everything on it still above what holds it up? If not, that whole group tips over the edge that is left, or drops
   when nothing is left. A group that meets another build knocks it over. Parts that hit the ground break into planks.

   How things fall. A group ("chunk") moves as one piece: it swings around an edge, or flies through the air. Every small
   move is tried first; if it would put a part inside something, it is taken back and the group breaks up, topples or
   crushes what is below (react). Once broken up, each part is on its own ("free"): a solid that bounces, slides and tips
   off what it lands on (tumble), until it hits hard enough to break, meets the ground or comes to rest. Broken planks
   and jumping soldiers bounce off standing parts too (bump). solid.js finds the touching points, and
   tools/check_physics.js measures how deep things still sink into each other. */
(function (root) {
'use strict';
if (!root.THREE && typeof require !== 'undefined') { root.window ||= root; require('./three.min.js'); }
if (!root.Solid && typeof require !== 'undefined') require('./solid.js'); if (!root.Land && typeof require !== 'undefined') require('./land.js');      // three.js puts itself on window
const T = root.THREE, SO = root.Solid, LAND = root.Land, V = (x, y, z) => new T.Vector3(x, y, z), UP = V(0, 1, 0);
const CFG = {
  G: 15,             // gravity
  CLIMB: .45,        // seconds for fire to climb to the part above
  SIDE: 1.1,         // seconds for fire to reach the next corner of a room
  HOP: 1.5,          // a soldier jumps off after this long in a burning room
  FLY: .56,          // from the tap until the burning rock hits: the trebuchet swings, then it flies
  BOOM: 2.7,         // reach of TNT
  GAS: 4.2,          // how wide the fire of a gas can spreads, FLARE: how high it shoots up
  FLARE: 9,
  HOSE: 4.2,         // how far a firefighter can spray, QUENCH: seconds to put one fire out, DAMP: how fast a fire still burns while he sprays it
  QUENCH: 2.5,
  DAMP: .4,
  GRASS: .19,        // seconds for fire to get from one tuft of grass to the next
  BURST: 1.3,        // how hard a breaking part throws its pieces around
  LIE: 1.5,          // broken wood starts to burn away this long after it broke, once it lies still, EAT: seconds until a piece is gone
  EAT: 2.1,
  WALL: .3,          // houses closer than this burn together, STRAW: the same for straw
  STRAW: .65,
  MELT: .55,         // how much of an ice pillar one hit melts. 1 is all of it
  WET: 3.4,          // reach of the water from a tank, and WETFOR: seconds until what got wet can burn again
  WETFOR: 4,
};
/* burn: seconds until a post or the whole part gives way, 0 does not burn.   mass: weight for its size.   straw: burns fast and sets fire to what stands near it
   concrete: an explosion breaks it.   metal: nothing breaks it, it only falls when what is under it goes */
const KIND = {
  room: { burn: 1.8, mass: 1, four: true }, amber: { burn: 1.05, mass: .8, four: true, straw: true }, brick: { burn: 0, mass: 1.7, concrete: true }, vault: { burn: 0, mass: 2, metal: true }, base: { burn: 0, mass: 3, concrete: true },      // rooms: brown wood, orange wood, stone, steel. base: a stone block
  frame: { burn: 2.2, mass: .9, weak: true }, post: { burn: .75, mass: .5, weak: true, straw: true }, pole: { burn: 2.7, mass: 1 }, pier: { burn: 0, mass: 2.2, concrete: true }, col: { burn: 0, mass: 2, concrete: true }, iron: { burn: 0, mass: 2.6, metal: true },      // what stands under something: a tower of beams, a thick orange post, a thin brown one, a brick tower, a stone pillar, a steel one
  deck: { burn: 3, mass: 1.2 }, plate: { burn: 0, mass: 1.5, metal: true }, roof: { burn: 2.6, mass: .6 }, lid: { burn: 2.6, mass: .7 },      // floors, a pointed roof and a flat one
  ice: { burn: 99, mass: 1.6, weak: true, ice: true }, tank: { burn: 0, mass: 1.4 },      // ice never burns: heat melts it. A tank is full of water
};
/* fast: made of orange wood, burns quickly.   stone: does not burn, TNT breaks it */
const kindOf = o => { const k = KIND[o.type]; return o.fast ? { ...k, burn: k.burn * .38, mass: k.mass * .8, straw: true } : o.stone ? { ...k, burn: 0, mass: k.mass * 1.7, concrete: true } : k; };
const CORNER = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
const _a = V(), _b = V(), _p = V(), _q = new T.Quaternion(), _q2 = new T.Quaternion();
const reach = (c, d) => Math.abs(d.x) * c.hx + Math.abs(d.z) * c.hz;            // how far part c goes from its middle towards d

/* ---------- the pieces a part is made of ----------
   add(centre x y z, size x y z, colour, turn x y z (y first), more). Every piece is a box with soft edges, drawn by game.js.
   more: round (a drum standing on y), tp (0 to 1: how much narrower the top is than the bottom. Below 0: the same in both directions), post: which corner post of a room it is
   The colour also says what it is made of and which lines are on it, see MADE in game.js.   form: box, hex (six sides, hz is .866 of hx) or round, for rooms and roofs */
const STUFF = { room: ['wallB', 'logB', 'beamB'], amber: ['wallA', 'logA', 'beamA'], brick: ['stone', 'stone', 'slab'], vault: ['steel', 'iron', 'iron'] }, HEX = [[.5, 1], [1, 0], [.5, -1], [-.5, -1], [-1, 0], [-.5, 1]];
function planksOf(o) {
  const P = [], { type, hx, hy, hz } = o, form = o.form || 'box', add = (x, y, z, sx, sy, sz, c, rx = 0, ry = 0, rz = 0, more = {}) => P.push({ p: [x, y, z], s: [sx, sy, sz], r: [rx, ry, rz, 'YXZ'], c, ...more });
  const y0 = -hy, X = hx * 2, Z = hz * 2, H = hy * 2, row = (n, f) => { for (let i = 0; i < n; i++) f((i + .5) / n * 2 - 1, i); }, cut = (l, max) => Math.max(1, Math.ceil(l / max - .01)), Q = Math.PI / 2, roof = o.trim || (o.stone ? 'slate' : 'red');
  const sides = HEX.map(([a, b], i) => { const [c, d] = HEX[(i + 5) % 6], u = a * hx, v = b * hz, w = c * hx, q = d * hz, m = [(u + w) / 2, (v + q) / 2], l = Math.hypot(u - w, v - q), n = Math.hypot(...m); return { x: m[0], z: m[1], l, nx: m[0] / n, nz: m[1] / n, r: n, ry: Math.atan2(m[0], m[1]), front: m[1] > .1 }; });
  if (STUFF[type]) {                                                             // a room: a foot, walls, and one wide window in front so that the soldiers can be seen
    const [wall, log, beam] = STUFF[type], t = .17, foot = .16, lo = .5, up = .15, tall = H - foot, mid = y0 + foot + tall / 2, win = H - lo - up, wy = y0 + lo + win / 2;
    if (form === 'hex') { add(0, y0 + .07, 0, X * .8, .12, Z * .8, beam); for (const e of sides) { const at = (d, y, l, h, w, c, m) => add(e.x + e.nx * d, y, e.z + e.nz * d, l, h, w, c, 0, e.ry, 0, m); at(-.02, y0 + foot / 2, e.l + .14, foot, .26, beam); if (e.front) { at(-t / 2, y0 + foot + (lo - foot) / 2, e.l - .1, lo - foot, t, wall); at(-t / 2, hy - up / 2, e.l - .1, up, t, wall); at(.01, y0 + lo + .02, e.l - .12, .1, .28, beam); } else at(-t / 2, mid, e.l - .1, tall, t, wall); }
      HEX.forEach(([a, b], i) => add(a * (hx - .1), mid, b * (hz - .1), .23, tall, .23, beam, 0, a > .9 ? .5 : a < -.9 ? -.5 : 0, 0, b ? { post: CORNER.findIndex(c => c[0] * a > 0 && c[1] * b > 0) } : {})); add(0, hy - .05, 0, X * .7, .1, Z * .8, wall); return P; }
    if (form === 'round') { add(0, y0 + foot / 2, 0, X + .2, foot, Z + .2, beam, 0, 0, 0, { round: 1 }); add(0, y0 + foot + (lo - foot) / 2, 0, X, lo - foot, Z, wall, 0, 0, 0, { round: 1 }); add(0, hy - up / 2, 0, X, up, Z, wall, 0, 0, 0, { round: 1 }); const open = .86, n = 7, step = (Math.PI * 2 - open * 2) / n; let k = 0;
      for (let i = 0; i < n; i++) { const a = open + step * (i + .5); add(Math.sin(a) * (hx - .1), wy, Math.cos(a) * (hz - .1), 2 * hx * Math.sin(step / 2) + .06, win + .02, t, wall, 0, a, 0, { post: [2, 1, -1, 0, -1, 3, -1][i] ?? -1 }); } for (const q of [-1, 1]) add(Math.sin(q * open) * (hx - .04), wy, Math.cos(q * open) * (hz - .04), .19, win + .06, .2, beam, 0, q * open, 0);
      for (const q of [-1, 0, 1]) add(Math.sin(q * .52) * (hx + .02), y0 + lo + .02, Math.cos(q * .52) * (hz + .02), hx * .56, .1, .24, beam, 0, q * .52, 0); return P; }
    add(0, y0 + foot / 2, 0, X + .2, foot, Z + .2, beam); const n = cut(X, 2.4); row(n, u => { add(u * (hx - .2), y0 + foot + (lo - foot) / 2, hz - t / 2, (X - .4) / n, lo - foot, t, wall); add(u * (hx - .2), hy - up / 2, hz - t / 2, (X - .4) / n, up, t, wall); add(u * (hx - .17), y0 + lo + .02, hz + .03, (X - .3) / n, .1, .3, beam); add(u * (hx - .2), mid, -hz + t / 2, (X - .4) / n, tall, t, wall); });
    CORNER.forEach(([a, b], i) => add(a * (hx - .13), mid, b * (hz - .13), .27, tall, .27, log, 0, 0, 0, { post: i })); for (const q of [-1, 1]) add(q * (hx - t / 2), mid, 0, t, tall, Z - .4, wall); add(0, hy - .05, 0, X - .3, .1, Z - .3, wall); return P; }
  if (type === 'base') { const n = cut(X, 1.35), m = cut(Z, 2.6); row(n, u => row(m, v => add(u * hx, 0, v * hz, X / n, H, Z / m, 'slab'))); return P; }
  if (type === 'col') { row(2, u => add(0, u * hy, 0, X, hy, Z, 'slab')); return P; }
  if (type === 'pier') { const w = y => 1 - .3 * (y / H); row(3, (u, i) => { const a = w(i * H / 3), b = w((i + 1) * H / 3); add(0, u * hy, 0, X * a, H / 3, Z * a, 'stone', 0, 0, 0, { tp: -(1 - b / a) }); }); return P; }      // a brick tower that gets narrower
  if (type === 'iron') { add(0, 0, 0, X * .5, H, Z * .9, 'steel'); for (const e of [-1, 1]) { add(e * X * .4, 0, 0, X * .22, H, Z, 'steel'); add(0, e * (hy - .06), 0, X * 1.35, .12, Z * 1.35, 'iron'); } return P; }
  if (type === 'plate') { const n = cut(X, 2.2); row(n, u => add(u * hx, 0, 0, X / n, H, Z, 'steel')); for (const s of [-1, 1]) add(0, 0, s * (hz + .02), X + .06, H + .06, .08, 'iron'); return P; }
  if (type === 'ice') { add(0, y0 + H * .27, 0, X * 1.02, H * .55, Z * 1.02, 'ice', 0, .12, 0); add(X * .03, hy - H * .235, 0, X * .94, H * .49, Z * .94, 'ice', .03, -.3, .05); return P; }
  if (type === 'tank') {                                                         // an open tub of water: a foot, a rim, upright boards around the glass
    const N = 12, r = hx, l = r * Math.tan(Math.PI / N) * 2.06; add(0, -.05, 0, X * .95, H - .14, X * .95, 'water', 0, 0, 0, { round: 1 }); add(0, y0 + .09, 0, X * 1.1, .18, X * 1.1, 'tub', 0, 0, 0, { round: 1 });
    for (let i = 0; i < N; i++) { const a = (i + .5) / N * Math.PI * 2; add(Math.sin(a) * r, hy - .07, Math.cos(a) * r, l, .17, .15, 'tub', 0, a, 0); if (i % 2) { const b = a + Math.PI / N; add(Math.sin(b) * (r + .03), -.02, Math.cos(b) * (r + .03), .15, H - .1, .11, 'tubD', 0, b, 0); } } return P; }
  if (type === 'pole') { add(0, 0, 0, X * .75, H, Z * .75, 'beamB'); add(0, hy - .1, 0, X * 1.3, .2, Z * 1.1, 'beamB'); add(0, -hy + .1, 0, X * 1.3, .2, Z * 1.3, 'beamB'); return P; }
  if (type === 'post') { add(0, 0, 0, X * .82, H - .3, Z * .82, 'beamA'); for (const e of [-1, 1]) add(0, e * (hy - .09), 0, X * 1.25, .18, Z * 1.25, 'logA'); add(0, 0, 0, X * .98, .16, Z * .98, 'roofA'); return P; }
  if (type === 'frame') {                                                        // four legs that lean in, beams between them and a cross in front
    const c = o.fast ? 'beamA' : 'beamB', b = .9, u = .62, w = Math.min(.2, hx * .24), dx = hx * (b - u), dz = hz * (b - u), at = y => b - (b - u) * (y + hy) / H, len = Math.hypot(H, dx, dz);
    for (const [a, e] of CORNER) add(a * hx * (b + u) / 2, 0, e * hz * (b + u) / 2, w, len, w, c, -e * Math.atan2(dz, H), 0, a * Math.atan2(dx, H)); const hi = hy - .16, lo = y0 + .22;
    for (const e of [-1, 1]) { add(0, hi, e * hz * at(hi), hx * at(hi) * 2, .15, .13, c); add(0, lo, e * hz * at(lo), hx * at(lo) * 2, .15, .13, c); add(e * hx * at(hi), hi, 0, .13, .15, hz * at(hi) * 2, c); add(e * hx * at(lo), lo, 0, .13, .15, hz * at(lo) * 2, c); const h = hi - lo - .1, x = hx * (at(hi) + at(lo)) * .94, y = (hi + lo) / 2, a = Math.atan2(h, x), l = Math.hypot(h, x); add(0, y, hz * at(y) + e * .02, l, .13, .1, c, -Math.atan2(dz, H), 0, e * a); } return P; }
  if (type === 'roof') { const pt = roof + 'P';
    if (form === 'hex') { const h = H - .06; for (const e of sides) { const f = Math.atan2(e.r, h), L = Math.hypot(e.r, h); for (const [a, b] of [[0, .5], [.5, 1]]) { const m = (a + b) / 2; add(e.nx * e.r * (1 - m), y0 + .04 + h * m, e.nz * e.r * (1 - m), e.l * (1 - a) + .1 * (1 - a), L * (b - a), .15, roof + 'H', -f, e.ry, 0, { tp: b > .9 ? .97 : .5 }); } } for (const [a, b] of HEX) if (b >= 0) { const x = a * hx, z = b * hz, l = Math.hypot(x, z), L = Math.hypot(l, h); add(x / 2, y0 + .1 + h / 2, z / 2, .11, L, .11, roof + 'R', -Math.atan2(l, h), Math.atan2(x, z), 0); } return P; }
    if (form === 'round') { add(0, 0, 0, X, H, Z, roof + 'C', 0, 0, 0, { round: 1, tp: .97 }); return P; }
    const f = o.turn, sx = f ? hz : hx, sz = f ? hx : hz, a = Math.atan2(H - .1, sx), L = Math.hypot(H - .1, sx) + .05, n = cut(sz * 2, 1.4), t = f ? 0 : Q, put = (across, y, along, s, c, rx, more) => add(f ? along : across, y, f ? across : along, ...s, c, rx, t, 0, more);      // f: the ridge goes along x, else along z
    for (const s of [-1, 1]) row(n, u => put(s * Math.cos(a) * L / 2, y0 + H - .08 - Math.sin(a) * L / 2, u * sz, [sz * 2 / n, L, .16], pt, -s * (Q - a)));
    const w = sx - .1 / Math.sin(a), top = w * Math.tan(a), k = 3; for (const e of [-1, 1]) for (let i = 0; i < k; i++) { const w0 = w * (1 - i / k), w1 = w * (1 - (i + 1) / k), z = e * (sz - .32); add(f ? z : 0, y0 + top * (i + .5) / k, f ? 0 : z, w0 * 2, top / k, .15, o.wall || 'wallB', 0, f ? Q : 0, 0, { tp: Math.min(.96, 1 - w1 / w0) }); }
    put(0, y0 + H + .02, 0, [sz * 2 + .2, .27, .27], roof + 'R', 0); return P; }
  if (type === 'lid') { const c = roof + 'F';
    if (form === 'hex') { for (const e of [-1, 1]) add(0, 0, e * hz / 2, X, hz, H, roof + 'H', e * Q, 0, 0, { tp: .5 }); return P; }
    if (form === 'round') { add(0, 0, 0, X, H, Z, c, 0, 0, 0, { round: 1 }); return P; }
    const n = cut(Z, .8); row(n, u => add(0, 0, u * hz, X, H, Z / n, c)); return P; }
  if (type === 'deck') { const nx = cut(X, 2.6), nz = Math.max(2, Math.round(Z / .7)), l = X / nx; row(nz, (v, j) => { const e = nx > 1 ? (j % 2 ? .16 : -.16) * l : 0; row(nx, (u, i) => { const a = i ? -hx + i * l + e : -hx, b = i < nx - 1 ? -hx + (i + 1) * l + e : hx; add((a + b) / 2, 0, v * hz, b - a, H, Z / nz, 'floor'); }); }); if (o.rail) for (const s of [-1, 1]) { add(0, hy + .44, s * (hz - .08), X, .13, .13, 'beamB'); row(Math.max(2, Math.round(X / .9)), u => add(u * hx * .96, hy + .2, s * (hz - .08), .15, .42, .15, 'beamB')); } return P; }
  return P;
}

/* ---------- grass ----------
   Carpets of dry grass carry fire from house to house, to TNT and gas, and to whoever stands or walks in them. Together with walls that touch and
   bridges they are the only links: fire never jumps over open ground. A carpet is a row of points with a width, made into tufts about TUFT apart */
const TUFT = .44;
function sow(S, L) {
  const G = S.grass = [], seg = (x, z, a, b, c, d) => { const u = c - a, v = d - b, t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v || 1))); return Math.hypot(x - a - u * t, z - b - v * t); };
  const M = S.cells.filter(c => c.y0 - c.t.g < .1), rough = S.land.steps && ((x, z) => { const a = [[.24, 0], [-.24, 0], [0, .24], [0, -.24]].map(([u, w]) => S.land.h(x + u, z + w)); return Math.max(...a) - Math.min(...a) > .34; }), E = S.land.E; if (!(L.grass || []).length) return;
  for (let i = Math.ceil(-E / TUFT); i <= E / TUFT; i++) for (let j = Math.ceil(-E / TUFT); j <= E / TUFT; j++) {
    const n = Math.sin(i * 12.9 + j * 78.2) * 43758.5, h = n - Math.floor(n), x = (i + (j % 2 ? .25 : -.25) + (h - .5) * .3) * TUFT, z = (j + (h * 7 % 1 - .5) * .3) * TUFT; if (S.land.sd(x, z) > -.3 || (rough && rough(x, z))) continue;
    let near = 9; for (const g of L.grass) { const w = g.w || .62; for (let k = 0; k + 3 < g.length || k === 0; k += 2) near = Math.min(near, seg(x, z, g[k], g[k + 1], g[k + 2] ?? g[k], g[k + 3] ?? g[k + 1]) - w); } if (near > 0) continue;
    if (M.some(c => Math.abs(x - c.at.x) < c.hx + .06 && Math.abs(z - c.at.z) < c.hz + .06 && !(c.hx < .4 && c.hz < .4))) continue; const y = S.land.h(x, z); G.push({ x, y, z, h, edge: Math.min(1, -near / .4), pos: V(x, y + .3, z), hx: .4, hy: .1, hz: .3, lit: 0, gone: false, wet: 0, next: [], homes: [], things: [], id: G.length }); }
  for (const a of G) { for (const b of G) if (a !== b && Math.hypot(a.x - b.x, a.z - b.z) < TUFT * 1.75 && Math.abs(a.y - b.y) < .5) a.next.push(b);
    for (const t of S.builds) if (Math.abs(t.g - a.y) < .6 && t.cells.some(c => c.y0 - t.g < .1 && Math.hypot(Math.max(0, Math.abs(a.x - c.at.x) - c.hx), Math.max(0, Math.abs(a.z - c.at.z) - c.hz)) < .5)) a.homes.push(t); for (const q of S.props) if (Math.hypot(q.x - a.x, q.z - a.z) < q.r + .35 && Math.abs(q.y - a.y) < .6) a.things.push(q); }
}
const kindle = (S, g, d = 0) => { if (!g.lit && !g.gone && g.wet < S.t) { g.lit = S.t + d; return true; } return false; };
function blaze(S) {
  const t = S.t, beat = t > (S.gt || 0); if (beat) S.gt = t + .1;
  for (const g of S.grass) { if (g.gone || !g.lit || g.lit > t) { if (beat && !g.lit && !g.gone) for (const h of g.homes) if (h.cells.some(c => c.st === 'stand' && c.fire && c.y0 - h.g < 1.3 && t - c.lit > .45)) { kindle(S, g); break; } continue; }
    const a = t - g.lit; if (a > CFG.GRASS && !g.on) { g.on = true; for (const b of g.next) kindle(S, b, g.h * .05); }
    if (a > .3 && !g.did) { g.did = true; for (const h of g.homes) for (const c of h.cells) if (c.st === 'stand' && c.y0 - h.g < 1.3 && burns(c) && Math.hypot(Math.max(0, Math.abs(c.at.x - g.x) - c.hx), Math.max(0, Math.abs(c.at.z - g.z) - c.hz)) < 1.3) { if (!c.k.ice) lightNear(S, c, g.x, g.z); else if (!(c.warm > t)) { c.warm = t + 3; melt(S, c, CFG.MELT); } } for (const q of g.things) lightProp(S, q, .1); }      // ice at the end of a carpet melts like from one rock
    if (beat && a < 1.5) for (const m of S.guys) if (m.st === 'ground' && Math.hypot(m.pos.x - g.x, m.pos.z - g.z) < .5 && Math.abs(m.pos.y - g.y) < 1) hurt(S, m, V(m.pos.x - g.x, 0, m.pos.z - g.z + .01).normalize().multiplyScalar(2));
    if (a > 1.7) g.gone = true; }
}

/* ---------- set up a level ---------- */
const PILE = 72;
function make(L, seed = 1, on = () => {}) {
  let sd = seed * 7919 + 13; const R = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296;
  const S = { L, t: 0, on, R, rr: (a, b) => a + R() * (b - a), matches: L.m, used: 0, land: L.layers ? LAND.raise(LAND.make(L.isle), L.layers, L.ramps) : LAND.make(L.isle), builds: [], cells: [], planks: [], loose: [], guys: [], props: [], bridges: [], paths: [], works: [], paras: [],
    chunks: [], free: [], throws: [], rockets: [], patches: [], late: [], left: 0, creep: 0, pile: new Float32Array(PILE * PILE), heat: 0, last: false };
  /* kind: s spear, stands still.  b bow, walks up and down.  g gold, his shield takes the first hit.  f firefighter.  p paratrooper, circles in the air */
  const guy = (cell, x, y, z, kind = 's') => { const g = { cell, kind, hp: kind === 'g' ? 2 : 1, lp: V(x, y, z), pos: V(), st: cell ? 'in' : 'ground', a: S.rr(-.6, .6), ph: R() * 9, v: V(), id: S.guys.length, x0: x, z0: z, safe: 0, rest: 0, face: 1, way: 0, gone: 0 }; if (cell) cell.guys.push(g); else g.pos.set(x, y, z); S.guys.push(g); S.left++; return g; };
  L.builds.forEach((parts, bi) => {
    const t = { i: bi, cells: [], check: false, g: S.land.h(parts[0].x, parts[0].z) };      // g: how high the ground is that it stands on
    for (const o0 of parts) { const o = t.g ? { ...o0, y: o0.y + t.g } : o0;
      const k = kindOf(o), hy = o.h / 2, c = { t, i: t.cells.length, id: o.id, link: o.link, type: o.type, k, hx: o.hx, hy, hz: o.hz, h: o.h, y0: o.y, top: o.y + o.h, st: 'stand', posts: [], lit: 0, fire: false, planks: [], guys: [], load: o.load || '', pos: V(o.x, o.y + hy, o.z), at: V(o.x, o.y + hy, o.z), q: new T.Quaternion(), v: V(), av: V(), mass: o.mass || k.mass * o.hx * o.hz * Math.min(o.h, 2), under: [], push: null, calm: 0, s: SO.make(o.hx, hy, o.hz, o.type === 'roof' && (o.form ? 'pyr' : true), o.turn), form: o.form || 'box' };
      SO.put(c.s, c.pos, c.q); c.im = 1 / Math.max(.4, c.mass); c.ii = [hy * hy + o.hz * o.hz, o.hx * o.hx + o.hz * o.hz, o.hx * o.hx + hy * hy].map(a => 3 * c.im / a); c.turned = !!o.turn;
      for (const [cx, cz] of k.four ? CORNER : [[0, 0]]) c.posts.push({ x: o.x + cx * (o.hx - .1), z: o.z + cz * (o.hz - .1), dx: cx * (o.hx - .1), dz: cz * (o.hz - .1), lit: 0, gone: false, k: .94 + (bi * 7 + c.i * 5 + c.posts.length * 3) % 11 * .014 });      // a little uneven, but the same in every game
      for (const d of planksOf({ ...o, hy })) { const p = { c, col: d.c, round: !!d.round, tp: d.tp || 0, lp: V(...d.p), lq: new T.Quaternion().setFromEuler(new T.Euler(...d.r)), h: V(...d.s).multiplyScalar(.5), pos: V(), q: new T.Quaternion(), v: V(), av: V(), st: 'cell', fire: 0, char: 0, tint: S.rr(.85, 1.1), post: -1 };
        p.post = d.post ?? -1;
        c.planks.push(p); S.planks.push(p); }
      const team = o.men || 's'.repeat(o.n || 0), n = team.length, floor = o.type === 'deck' ? hy : -hy + .05; for (let i = 0; i < n; i++) guy(c, (n === 1 ? (o.load ? .5 : 0) : (i + .5) / n * 2 - 1) * (n > 1 && n < 4 ? 1.12 : 1) * (o.hx - .3) * (o.form === 'hex' ? .8 : 1), floor, (o.type === 'deck' ? (i % 2 ? .08 : .4) : (o.form === 'hex' ? .5 : .46) - (team[i] === 'g' ? .1 : 0)) * o.hz, team[i]);      // a knight stands further back, his shield needs room
      t.cells.push(c); S.cells.push(c);
    }
    for (const c of t.cells) for (const e of t.cells) if (e !== c) {             // who rests on whom
      const over = Math.min(c.at.x + c.hx, e.at.x + e.hx) - Math.max(c.at.x - c.hx, e.at.x - e.hx) > .02 && Math.min(c.at.z + c.hz, e.at.z + e.hz) - Math.max(c.at.z - c.hz, e.at.z - e.hz) > .02; if (!over) continue;
      if (Math.abs(e.top - c.y0) < .04) c.under.push(e);
    }
    t.order = [...t.cells].sort((a, b) => a.y0 - b.y0); t.lo = [0, 1, 2].map(k => Math.min(...t.cells.map(c => c.s.lo[k]))); t.hi = [0, 1, 2].map(k => Math.max(...t.cells.map(c => c.s.hi[k]))); S.builds.push(t);
  });
  for (const [kind, x, z] of L.props || []) S.props.push({ kind, x, z, y: S.land.h(x, z), lit: 0, gone: false, r: kind === 'tree' ? .5 : .5, s: S.rr(.85, 1.2), down: 0 });
  sow(S, L);
  for (const p of S.props) { const h = p.kind === 'tree' ? 1.25 * p.s : .45, r = p.kind === 'tree' ? .3 : p.r * .85; p.box = SO.make(r, h, r); SO.put(p.box, V(p.x, p.y + h, p.z), new T.Quaternion()); }
  for (const [x, z, kind, x2, z2] of L.guys || []) { const g = guy(null, x, S.land.h(x, z), z, kind); if (x2 !== undefined) g.to = [x2, z2]; }
  for (const p of L.paras || []) { const g = guy(null, 0, p.y, 0, 'p'); g.st = 'para'; g.fly = { x: 0, z: 0, v: .4, a: 0, ...p }; S.paras.push(g); glide(S, g, 0); }
  for (const A of S.cells) if (A.link) {                                         // a short footbridge with a rail between two round huts. A wooden one burns like any other bridge
    const B = S.cells.find(c => c.id === A.link), stone = !!A.k.concrete, col = stone ? 'slab' : A.k.straw ? 'beamA' : 'beamB', x0 = A.pos.x + A.hx + .06, x1 = B.pos.x - B.hx - .06, n = 3, w = (x1 - x0) / n, br = { A, B, segs: [], more: [], cut: false, low: true }, add = (x, y, z, sx, sy, sz, to) => { const k = { c: null, col, h: V(sx / 2, sy / 2, sz / 2), pos: V(x, A.y0 + y, A.pos.z + z), q: new T.Quaternion(), v: V(), av: V(), st: 'bridge', fire: 0, char: 0, tint: S.rr(.85, 1.1), post: -1, lit: 0 }; to.push(k); S.planks.push(k); };
    for (let i = 0; i < n; i++) add(x0 + w * (i + .5), .13, 0, w - .03, .13, .92, br.segs); for (const e of [-1, 1]) { add((x0 + x1) / 2, .5, e * .42, x1 - x0 + .1, .09, .09, br.more); for (const u of [-1, 1]) add((x0 + x1) / 2 + u * (x1 - x0) * .28, .36, e * .42, .13, .36, .13, br.more); }
    (stone ? S.paths : S.bridges).push(br); }
  for (const [a, b] of L.bridges || []) {                                         // from the ground it goes up in a small arch, higher up it hangs down a little
    const A = S.cells.find(c => c.id === a), B = S.cells.find(c => c.id === b), d = V(B.pos.x - A.pos.x, 0, B.pos.z - A.pos.z).normalize();
    const p0 = V(A.pos.x, A.y0 + .06, A.pos.z).addScaledVector(d, A.hx + .1), p1 = V(B.pos.x, B.y0 + .06, B.pos.z).addScaledVector(d, -B.hx - .1), len = p0.distanceTo(p1), n = Math.max(3, Math.round(len / .34)), br = { A, B, segs: [], cut: false, low: A.y0 - A.t.g < .5 }, q = new T.Quaternion().setFromUnitVectors(V(1, 0, 0), d);
    for (let i = 0; i < n; i++) { const u = (i + .5) / n, k = { c: null, col: 'beamB', h: V(len / n / 2 - .02, .06, .5), pos: p0.clone().lerp(p1, u), q: q.clone(), v: V(), av: V(), st: 'bridge', fire: 0, char: 0, tint: S.rr(.85, 1.1), post: -1, lit: 0 }; k.pos.y += Math.sin(u * Math.PI) * (br.low ? .5 : -.28); k.q.multiply(_q.setFromAxisAngle(V(0, 0, 1), Math.cos(u * Math.PI) * (br.low ? .5 : -.28) * Math.PI / len)); br.segs.push(k); S.planks.push(k); }
    S.bridges.push(br);
  }
  for (const p of S.props) if (p.kind === 'works') S.works.push(launcher(S, p, null)); for (const c of S.cells) if (c.load === 'f') S.works.push(launcher(S, null, c));
  S.high = Math.max(...S.cells.map(c => c.top)); for (const c of S.cells) place(c); for (const w of S.works) { seat(S, w); w.home = w.pos.clone(); }
  return S;
}
function place(c) {
  for (const k of c.planks) { k.pos.copy(k.lp).applyQuaternion(c.q).add(c.pos); k.q.copy(c.q).multiply(k.lq); }
  for (const g of c.guys) g.pos.copy(g.lp).applyQuaternion(c.q).add(c.pos);
}

/* ---------- fire ---------- */
const burns = c => c.k.burn > 0;
/* Ice melts a little with every flame that reaches it, and gives way when it is all gone */
function melt(S, c, k) { if (c.st !== 'stand') return; c.melt = (c.melt || 0) + k; S.on('drip', c, k); if (c.melt >= 1) { c.v.set(0, 0, 0); S.on('melted', c); shatter(S, c, 1.8, false); } }
/* The fire on part c is out, and it stays wet for a while */
function quench(S, c) { c.wet = S.t + CFG.WETFOR; c.rocks = 0; if (!c.fire) return; c.fire = false; c.lit = 0; for (const q of c.posts) if (!q.gone) { q.lit = 0; q.up = false; } S.on('steam', c.pos); }
const dampen = (S, g) => { g.lit = 0; g.on = g.did = false; g.wet = S.t + CFG.WETFOR; };
/* A broken tank: puts out every fire around it, and nothing there burns again for a while */
function douse(S, p) {
  const r = CFG.WET; for (const c of S.cells) { if (c.st === 'gone' || !burns(c)) continue; _a.set(Math.max(0, Math.abs(c.pos.x - p.x) - c.hx), Math.max(0, Math.abs(c.pos.y - p.y) - c.hy - 1), Math.max(0, Math.abs(c.pos.z - p.z) - c.hz)); if (_a.length() <= r) quench(S, c); }
  for (const g of S.grass) if (!g.gone && Math.hypot(g.x - p.x, g.z - p.z) < r) dampen(S, g);
  for (const ch of S.chunks) if (!ch.cells.some(c => c.fire)) ch.fire = false; for (const k of S.loose) if (k.fire && k.pos.distanceTo(p) < r + .5) k.fire = 0; for (const q of S.props) if (q.lit && !q.gone && q.kind === 'tree' && Math.hypot(q.x - p.x, q.z - p.z) < r) q.lit = 0; S.patches = S.patches.filter(q => Math.hypot(q.x - p.x, q.z - p.z) > r);
}
function light(S, c, i, delay = 0) { const p = c.posts[i]; if (c.k.ice) return melt(S, c, .12); if (c.st !== 'stand' || !burns(c) || p.lit || c.wet > S.t) return; p.lit = S.t + delay; if (!c.lit || p.lit < c.lit) c.lit = p.lit; c.fire = true; S.on('light', c, p); }
function lightAll(S, c, d = 0) { c.posts.forEach((p, i) => light(S, c, i, d + i * .07)); }
function lightNear(S, c, x, z) { let b = 0, bd = 1e9; c.posts.forEach((p, i) => { const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; b = i; } }); light(S, c, b); }
function lightProp(S, p, d = 0) { if (!p.gone && !p.lit) { p.lit = S.t + d; S.on('prop', p); } }
/* embers: glowing pieces of a broken house. They set off TNT and burn soldiers, but light no other house and no grass */
const level = (S, y, g, up) => y - g < up && (!S.land.steps || y - g > -.8);      // is a fire at height y near the ground at height g?
function ignite(S, x, y, z, r, embers) {
  if (!embers) for (const g of S.grass) if (level(S, y, g.y, 1.6) && Math.hypot(g.x - x, g.z - z) < Math.max(.4, r * .75)) kindle(S, g, .05);
  if (!embers) for (const c of S.cells) if (c.st === 'stand' && burns(c) && y > c.y0 - r && y < c.top + r) { const dy = Math.max(0, c.y0 - y, y - c.top); if (c.k.four) c.posts.forEach((p, i) => { if (Math.hypot(p.x - x, p.z - z, dy) < r) light(S, c, i, .05); }); else if (Math.hypot(Math.max(0, Math.abs(c.pos.x - x) - c.hx), Math.max(0, Math.abs(c.pos.z - z) - c.hz), dy) < r * .8) light(S, c, 0, .05); }
  { for (const p of S.props) if (level(S, y, p.y, 2.4) && Math.hypot(p.x - x, p.z - z) < r + p.r) lightProp(S, p, .1);
    for (const g of S.guys) if (g.st === 'ground' && level(S, y, g.pos.y, 2.4) && Math.hypot(g.pos.x - x, g.pos.z - z) < r * .8) hurt(S, g, V(g.pos.x - x, 0, g.pos.z - z).normalize().multiplyScalar(2)); }
  if (!embers) for (const b of S.bridges) if (!b.cut) for (const k of b.segs) if (!k.lit && Math.hypot(k.pos.x - x, k.pos.y - y, k.pos.z - z) < r) k.lit = S.t;
}
/* A burning rock lights the side it hit, so that side gives way first. dir: which side, as seen by the player */
function lightSide(S, c, dir) { c.push = dir; c.rocks = (c.rocks || 0) + 1; if (c.k.ice) return melt(S, c, CFG.MELT); if (!c.k.four) return light(S, c, 0); const o = [0, 1, 2, 3].sort((a, b) => c.posts[b].dx * dir.x + c.posts[b].dz * dir.z - c.posts[a].dx * dir.x - c.posts[a].dz * dir.z); light(S, c, o[0]); light(S, c, o[1], .08); }
function throwAt(S, a) { if (S.matches < 1) return false; S.matches--; S.used++; S.throws.push({ ...a, t: CFG.FLY }); return true; }      // a: { cell, dir } or { prop } or nothing, and x, y, z
function land(S, a) {
  S.on('land', a);
  if (a.prop && !a.prop.gone) return lightProp(S, a.prop);
  if (a.bridge && !a.bridge.cut) { for (let i = -1; i < 2; i++) { const k = a.bridge.segs[a.seg + i]; if (k) k.lit ||= S.t; } return; }      // the fire runs both ways from here
  if (a.guy && (a.guy.st === 'para' || a.guy.st === 'ground' || a.guy.st === 'in')) { const g = a.guy, c = g.cell; hurt(S, g, _a.set(-(a.dir ? a.dir.x : 0) * 2, 0, -3), true); if (g.st === 'para' || (g.st === 'fly' && g.kind === 'p')) return; if (c && c.st === 'stand' && burns(c)) lightSide(S, c, { x: 0, z: 1 }); if (!c) ignite(S, a.x, a.y, a.z, 1.1); return; }
  if (a.cell && a.cell.st === 'stand') { if (a.cell.type === 'tank') { a.cell.v.set(0, 0, 0); return shatter(S, a.cell, 2.6, false); } if (!burns(a.cell)) return S.on('fizz', a); return lightSide(S, a.cell, a.dir); }
  ignite(S, a.x, a.y, a.z, 1); const g = S.land.h(a.x, a.z); if (a.y - g < 1) S.patches.push({ x: a.x, y: g, z: a.z, r: 1, end: S.t + 1.6 });
}

/* ---------- people ---------- */
/* sure: nothing saves him. Otherwise a shield lets him land on his feet, that is how he gets out of a burning house */
function fling(S, g, v, sure) { if (g.st === 'fly' || g.st === 'out') return; const para = g.st === 'para'; g.st = 'fly'; if (g.cell) { g.cell.guys.splice(g.cell.guys.indexOf(g), 1); g.skip = g.cell; g.cell = null; } g.v.copy(v); g.v.y = para ? 1.5 : Math.max(g.v.y, 0) + S.rr(5, 7.5); g.spin = S.rr(-9, 9); g.t0 = S.t; g.aim = null; if (g.hp > 1) { g.hp = 1; S.on('shield', g); if (!sure) { g.tough = true; return; } } g.tough = false; S.left--; S.on('fling', g); }
/* Something hits a soldier. The first hit only costs a shield. sure: a rock right on him counts even just after that */
function hurt(S, g, v, sure) { if (g.st === 'fly' || g.st === 'out' || (!sure && S.t < g.safe)) return; if (g.hp > 1) { g.hp = 1; g.safe = S.t + 1.2; S.on('shield', g); return; } fling(S, g, v); }
/* Whatever big thing comes down on a soldier takes him out, shield or not: falling parts, and broken pieces the size of a door. Small planks do nothing.
   Soldiers on the ground and on open floors, those in a house have a roof over their heads */
const MAN = SO.make(.26, .5, .26), NOQ = new T.Quaternion();
function squash(S) {
  const parts = [...S.free]; for (const ch of S.chunks) if (!ch.done) for (const e of ch.cells) if (e.st === 'chunk') parts.push(e); const slabs = S.loose.filter(k => k.st === 'fly' && k.v.y < -1.5 && k.h.x * k.h.y * k.h.z > .018); if (!parts.length && !slabs.length) return;
  for (const g of S.guys) { const open = g.st === 'ground' || (g.st === 'in' && g.cell.type === 'deck' && g.cell.st === 'stand'); if (!open) continue; let by = null; SO.put(MAN, _p.set(g.pos.x, g.pos.y + .62, g.pos.z), NOQ);
    for (const e of parts) if (e !== g.cell && SO.near(e.s, MAN, 0)) { const m = SO.meet(e.s, MAN); if (m && m.gap < -.02) { by = e.pos; break; } }
    if (!by) for (const k of slabs) { if (Math.abs(k.pos.y - g.pos.y - .8) > 1.6 || Math.hypot(k.pos.x - g.pos.x, k.pos.z - g.pos.z) > 2) continue; _b.set(g.pos.x, g.pos.y + .8, g.pos.z).sub(k.pos).applyQuaternion(_q2.copy(k.q).invert()); if (Math.abs(_b.x) < k.h.x + .2 && Math.abs(_b.y) < k.h.y + .3 && Math.abs(_b.z) < k.h.z + .2) { by = k.pos; break; } }
    if (by) fling(S, g, V(g.pos.x - by.x, 0, g.pos.z - by.z).normalize().multiplyScalar(2.5), true); }
}
/* A paratrooper goes round and round */
function glide(S, g, dt) { const f = g.fly; f.a += f.v * dt; g.pos.set(f.x + Math.sin(f.a) * f.r, f.y + Math.sin(S.t * .9 + g.id * 2) * .18, f.z + Math.cos(f.a) * f.r * (f.flat ?? 1)); g.way = Math.atan2(Math.cos(f.a) * f.v, -Math.sin(f.a) * f.v * (f.flat ?? 1)); }
/* A big burst of fire at p reaches everyone in the air above it */
function flare(S, p, r, h) { for (const g of S.paras) if (g.st === 'para' && Math.hypot(g.pos.x - p.x, g.pos.z - p.z) < r && g.pos.y < p.y + h) fling(S, g, V(g.pos.x - p.x, 0, g.pos.z - p.z)); }
/* A walker goes up and down on his floor or his path. He stops and turns round before a wall, another soldier, a house, a barrel, broken wood and burning grass */
function stroll(S, g, dt) {
  const c = g.cell, step = dt * .8, wide = o => .74 + (o.kind === 'g' ? .1 : 0), turn = () => { g.rest = S.t + (S.t - g.back < 1.2 ? 1.6 : .5 + g.id % 3 * .2); g.back = S.t; g.face = -g.face; }, walk = S.t >= g.rest;
  if (c) { if (walk) { const x = g.lp.x + g.face * step, end = Math.max(.05, c.hx - .38); if (x * g.face > end || c.guys.some(o => o !== g && o.st === 'in' && (o.lp.x - g.lp.x) * g.face > 0 && (o.lp.x - x) * g.face < wide(o))) turn(); else g.lp.x = x; } g.way = g.face * 1.05; if (c.st === 'stand') g.pos.copy(g.lp).applyQuaternion(c.q).add(c.pos); return; }
  if (!g.to) return; const l = Math.hypot(g.to[0] - g.x0, g.to[1] - g.z0) || 1, ux = (g.to[0] - g.x0) / l * g.face, uz = (g.to[1] - g.z0) / l * g.face; g.way = Math.atan2(ux, uz + Math.abs(ux) * .55); if (!walk) return;
  const { x, y, z } = g.pos, fx = x + ux * .55, fz = z + uz * .55, u = g.gone + g.face * step, nearer = (a, b, d) => { const n = Math.hypot(fx - a, fz - b); return n < d && n < Math.hypot(x - a, z - b); }, box = (c, a, b) => Math.abs(a - c.at.x) < c.hx + .15 && Math.abs(b - c.at.z) < c.hz + .15;
  if (u < 0 || u > l || S.guys.some(o => o !== g && o.st === 'ground' && Math.abs(o.pos.y - y) < 1 && nearer(o.pos.x, o.pos.z, wide(o) - .1)) || S.props.some(q => !q.gone && Math.abs(q.y - y) < 1 && nearer(q.x, q.z, q.r + .15))
    || S.cells.some(c => c.st === 'stand' && c.y0 < y + .9 && c.top > y + .2 && box(c, fx, fz) && !box(c, x, z)) || (heap(S, fx, fz) > .3 && heap(S, x, z) <= .3) || S.grass.some(q => q.lit && !q.gone && Math.abs(q.y - y) < 1 && nearer(q.x, q.z, .5))) return turn();
  g.gone = u; const a = g.x0 + (g.to[0] - g.x0) * u / l, b = g.z0 + (g.to[1] - g.z0) * u / l; g.pos.set(a, S.land.h(a, b), b);
}
/* Firefighters. A firefighter picks the nearest fire he can reach and sprays without a break until it is out. The fire burns slower meanwhile. Straw is gone before he is done, and he cannot save the house he is in */
function duty(S, g, dt) {
  const c = g.cell; if (g.kind === 'b' && !(c && c.fire)) stroll(S, g, dt);
  if (g.kind !== 'f') return; const near = e => Math.hypot(Math.max(0, Math.abs(e.pos.x - g.pos.x) - e.hx), Math.max(0, Math.abs(e.pos.y - g.pos.y - .5) - e.hy), Math.max(0, Math.abs(e.pos.z - g.pos.z) - e.hz));
  const own = c && c.t.cells.find(e => e.fire && e.st === 'stand'); if (own) { g.aim = own; g.work = 0; return; }      // his own house: he tries, but he is too close to the fire
  if (g.aim && !(g.aim.st === 'stand' && g.aim.fire)) g.aim = null; if (!g.aim) { let bd = CFG.HOSE; for (const e of S.cells) if (e.st === 'stand' && e.fire && e.lit < S.t - .35) { const d = near(e); if (d < bd) { bd = d; g.aim = e; } } g.work = 0; if (!g.aim) { const q = (S.t > (g.look || 0) || g.hose) && S.grass.filter(e => e.lit && e.lit < S.t && !e.gone && Math.hypot(e.x - g.pos.x, e.z - g.pos.z) < CFG.HOSE * .6).sort((a, b) => Math.hypot(a.x - g.pos.x, a.z - g.pos.z) - Math.hypot(b.x - g.pos.x, b.z - g.pos.z))[0]; g.look = S.t + .1; g.hose = q || null; if (q && (g.wait = (g.wait || 0) + dt) > .3) { g.wait = 0; for (const e of S.grass) if (!e.gone && Math.hypot(e.x - q.x, e.z - q.z) < .8) dampen(S, e); } return; } }
  g.hose = null; g.work += dt; g.face = g.aim.pos.x > g.pos.x ? 1 : -1; const slow = dt * (1 - CFG.DAMP); g.aim.lit += slow; for (const q of g.aim.posts) if (q.lit && !q.gone) q.lit += slow;
  if (g.work > CFG.QUENCH * Math.min(2, g.aim.rocks || 1)) {      // a second rock on the same fire is too much for him
    quench(S, g.aim); g.aim = null; }
}

/* ---------- breaking ---------- */
const HARD = Object.fromEntries('stone slab slateP slateR slateF slateH slateC ice water steel iron'.split(' ').map(k => [k, 1]));
function loosen(S, k, v, av, fire) { if (k.st === 'fly') return; k.st = 'fly'; k.v.copy(v); k.av.copy(av); k.skip = k.c; k.c = null; k.t0 = S.t; if (fire && !HARD[k.col]) k.fire = S.t + S.rr(1.6, 3); S.loose.push(k); }
function unhook(S, c) { for (const b of S.paths) if (!b.cut && (b.A === c || b.B === c)) snap(S, b); for (const b of S.bridges) if (!b.cut && !b.low && (b.A === c || b.B === c)) snap(S, b); }      // one on the ground stands by itself, so the fire still gets across when the house is gone
/* A long board snaps into two or three when its house breaks, never in the same place. So a house bursts into many pieces, but is cheap to draw while it stands */
function crack(S, k) {
  const h = k.h, a = h.x > h.y ? (h.x > h.z ? 0 : 2) : (h.y > h.z ? 1 : 2), l = h.getComponent(a), out = [k]; if (l < .48 || k.tp || k.round || k.col === 'ice' || S.planks.length > 1900 || S.loose.length > 700) return out;
  const n = l > .9 ? 3 : 2, w = Array.from({ length: n }, () => S.rr(.7, 1.3)), sum = w.reduce((x, y) => x + y), mid = k.pos.clone(); let at = -l;
  w.forEach((x, i) => { const half = l * x / sum, q = i ? { ...k, h: k.h.clone(), pos: V(), q: k.q.clone(), v: V(), av: V(), tint: k.tint * S.rr(.93, 1.07), post: -1, m: null } : k; q.h.setComponent(a, half); q.pos.copy(mid).add(_a.set(0, 0, 0).setComponent(a, at + half).applyQuaternion(k.q)); at += half * 2; if (i) { S.planks.push(q); out.push(q); } }); return out;
}
/* The same for what is round: a roof breaks into wedges, a wall or a floor into boards along its edge */
function slice(S, k) {
  const n = 8, r = k.h.x, h = k.h.y, cone = k.tp > .5, l = 2 * r * Math.tan(Math.PI / n), out = []; k.st = 'lost'; k.c = null;
  for (let i = 0; i < n; i++) { const a = (i + .5) / n * Math.PI * 2, f = Math.atan2(r, h * 2), far = cone ? r * .5 : r - .12, b = new T.Quaternion().setFromEuler(new T.Euler(cone ? -f : 0, a, 0, 'YXZ'));
    const q = { ...k, c: null, col: cone ? k.col.slice(0, -1) + 'H' : k.col, round: false, tp: cone ? .97 : 0, h: cone ? V(l / 2, Math.hypot(r, h * 2) / 2, .075) : V(l / 2 - .02, h, .1), pos: V(Math.sin(a) * far, 0, Math.cos(a) * far).applyQuaternion(k.q).add(k.pos), q: k.q.clone().multiply(b), v: V(), av: V(), st: 'cell', tint: k.tint * S.rr(.93, 1.07), post: -1, m: null }; S.planks.push(q); out.push(q); } return out;
}
function shatter(S, c, power, fire) {
  if (c.st === 'gone') return; c.st = 'gone'; c.t.check = true; const v = V(), av = V();
  power *= CFG.BURST; for (const k of c.planks.flatMap(k => k.col === 'water' ? k : k.round && c.form === 'round' ? slice(S, k) : crack(S, k))) { if (k.col === 'water') { k.st = 'lost'; k.c = null; continue; } v.copy(k.pos).sub(c.pos); v.multiplyScalar(power * S.rr(.5, 1.5) / Math.max(1, c.hx)).addScaledVector(c.v, .45); v.y = Math.abs(v.y) * .8 + S.rr(0, power * .9); loosen(S, k, v, av.set(S.rr(-6, 6), S.rr(-6, 6), S.rr(-6, 6)), fire); }
  c.planks = []; for (const g of [...c.guys]) fling(S, g, v.copy(c.v).multiplyScalar(.35).add(_a.set(S.rr(-2, 2), 0, S.rr(-2, 2))), true);      // a shield does not help when the whole house breaks
  if (c.load) { const l = c.load; c.load = ''; if (l === 'b') later(S, .06, () => boom(S, c.pos.clone(), null)); else if (l === 'g') later(S, .06, () => gush(S, c.pos.clone())); else setOff(S, S.works.find(w => w.c === c)); }
  if (c.type === 'tank') { S.on('splash', c.pos.clone(), c); if (c.pos.y > -.5) douse(S, c.pos.clone()); } unhook(S, c);
}
function later(S, d, f) { S.late.push({ t: S.t + d, f }); }
function snap(S, b) { b.cut = true; for (const k of [...b.segs, ...(b.more || [])]) loosen(S, k, _a.set(S.rr(-1, 1), S.rr(0, 1.5), S.rr(-1, 1)), _b.set(S.rr(-4, 4), S.rr(-4, 4), S.rr(-4, 4)), !!k.lit); }

/* ---------- what holds up what ---------- */
const DIR = Array.from({ length: 24 }, (_, i) => ({ x: Math.cos(i * Math.PI / 12), z: Math.sin(i * Math.PI / 12) }));
const upright = c => c.st === 'stand';
/* Part c and everything that rests only on it */
function groupOf(c) { const G = new Set([c]); for (let more = true; more;) { more = false; for (const e of c.t.order) if (upright(e) && !G.has(e) && e.under.length) { const u = e.under.filter(upright); if (u.length && u.every(x => G.has(x))) { G.add(e); more = true; } } } return [...G]; }
function centre(g, out) { let m = 0; out.set(0, 0, 0); for (const e of g) { m += e.mass; out.addScaledVector(e.at, e.mass); } return out.multiplyScalar(1 / m); }
/* The points under part c that still carry it. The middles of the posts, or with rim .1 their outer sides. A burning room carries what is on it until it gives way, so nothing leans and all of it comes straight down */
function holds(c, rim = 0) {
  const pts = []; for (const e of c.under) if (upright(e)) { const x0 = Math.max(c.at.x - c.hx, e.at.x - e.hx), x1 = Math.min(c.at.x + c.hx, e.at.x + e.hx), z0 = Math.max(c.at.z - c.hz, e.at.z - e.hz), z1 = Math.min(c.at.z + c.hz, e.at.z + e.hz);
    if (e.k.four) { if (e.posts.some(p => !p.gone)) for (const p of e.posts) pts.push([Math.max(x0, Math.min(x1, p.x + Math.sign(p.dx) * rim)), Math.max(z0, Math.min(z1, p.z + Math.sign(p.dz) * rim))]); } else pts.push([x0, z0], [x1, z0], [x1, z1], [x0, z1]); }
  return pts;
}
function balance(S, t) {
  for (let again = true, n = 0; again && n < 30; n++) { again = false;
    for (const c of t.order) { if (!upright(c)) continue;
      if (c.k.four && c.posts.filter(p => p.gone).length > 2) { c.v.set(0, 0, 0); shatter(S, c, 1.5, true); again = true; break; }
      if (!c.under.length) continue; const g = groupOf(c), m = centre(g, _p), pts = holds(c);
      if (!pts.length) { fall(S, g, c, null); again = true; break; }
      let worst = .06, d = null; for (const q of DIR) { let far = -1e9; for (const p of pts) far = Math.max(far, p[0] * q.x + p[1] * q.z); const over = m.x * q.x + m.z * q.z - far; if (over > worst) { worst = over; d = q; } }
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
  const ch = { t: c.t, cells: g, foot: c, dir, axis: V(dir.z, 0, -dir.x), r0: piv.clone(), piv, th: 0, om: spin || (!d ? .03 : .02), down: !d, v: V(), air: !d, fresh: !d, pushed: !!spin, H, W, mass, com: m, fire, heavy: mass > 1.2, on, edge: V(c.at.x, c.y0, c.at.z).addScaledVector(dir, reach(c, dir)) };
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
function knock(S, e, dir, fire, mass, hard, from) {
  if (S.land.steps && from && from !== e.t) fire = false;                        // on maps with layers a falling house crushes, it does not carry the fire
  if (!upright(e)) return; S.on('hit', e); if (fire) lightAll(S, e);
  let best = null; for (const c of e.t.order) if (upright(c) && c.type !== 'base' && (hard || c.y0 > e.y0 - 3.3)) { const g = groupOf(c); if (g.includes(e)) { best = [c, g]; break; } }
  if (!best) { if (e.type === 'base') return; best = [e, groupOf(e)]; } const [c, g] = best, w = g.reduce((a, x) => a + x.mass, 0);
  if (!hard && mass < w * .22) { if (e.type !== 'brick' && e.mass < 1.2) { e.v.copy(dir).multiplyScalar(3); shatter(S, e, 2.4, fire || e.fire); } return; }
  const d = V(dir.x, 0, dir.z).normalize(); fall(S, g, c, d, .75);
}
/* A group comes apart: from now on each part falls on its own */
function free(S, ch, e, slow) { pace(ch, e.pos.x, e.pos.y, e.pos.z, e.v).multiplyScalar(slow); e.st = 'free'; e.calm = 0; e.v.x += S.rr(-.4, .4); e.v.z += S.rr(-.4, .4); e.av.copy(ch.axis).multiplyScalar(ch.om * .8 * slow); e.fire = burns(e) && (e.fire || ch.fire); S.free.push(e); }
function release(S, ch, slow) { if (ch.done) return; ch.done = true; ch.t.check = true; for (const e of ch.cells) if (e.st === 'chunk') free(S, ch, e, slow); }
/* Nothing holds it any more: it flies on the way it was moving */
function letGo(ch) { const p = spin(ch, ch.com, V()); pace(ch, p.x, p.y, p.z, _a); ch.v.copy(_a); ch.piv.copy(p); ch.r0.copy(ch.com); ch.air = true; ch.fresh = ch.th < .4; ch.on = []; }
/* It landed on its feet, on part e or on the ground: it tips over its low edge, or over the rim of e when that is nearer */
function topple(S, ch, e) {
  const f = ch.foot, m = e && SO.meet(f.s, e.s, .4), gap = e ? (m ? Math.max(0, m.gap) : 0) : Math.max(0, ...[Math.min(...f.s.v.map(u => u[1] - S.land.h(u[0], u[2])))]); ch.piv.y -= gap; const p = spin(ch, ch.edge, V()), d = ch.dir;
  if (e) { const over = (p.x - e.at.x) * d.x + (p.z - e.at.z) * d.z - reach(e, d); if (over > 0) { p.addScaledVector(d, -over * Math.cos(ch.th)); p.y += over * Math.sin(ch.th); } }
  ch.r0.add(_a.copy(p).sub(ch.piv).applyQuaternion(_q.setFromAxisAngle(ch.axis, -ch.th))); ch.piv.copy(p); ch.air = false; ch.fresh = false; ch.pushed = true; ch.v.set(0, 0, 0); ch.om = Math.max(ch.om, .6); ch.on = e ? [e] : []; pose(ch); S.on('slam', p, 1);
}
/* The hardest touch a group makes where it is now: part c of it, e the other part (none: the ground), n: which way it pushes, sp: how fast they close in */
function touch(S, ch) {
  let best = null; const seen = (c, e, m, o) => { let sp = 0; for (const p of m.p) if (p[3] < .01) { pace(ch, p[0], p[1], p[2], _a); if (o) _a.sub(pace(o, p[0], p[1], p[2], _b)); sp = Math.max(sp, _a.x * m.n[0] + _a.y * m.n[1] + _a.z * m.n[2]); } if (sp > .05 && (!best || sp > best.sp)) best = { c, e, n: m.n, sp, o }; };
  for (const c of ch.cells) { if (c.st !== 'chunk') continue;
    if (c.s.lo[1] < S.land.top + 1 && c.s.lo[1] > -3) for (const u of c.s.v) { const h = u[1] - S.land.h(u[0], u[2]); if (h < .9 && h > -1.5 && S.land.sd(u[0], u[2]) < 0) { const y = pace(ch, u[0], u[1], u[2], _a).y; if (y < -.05 && (h < -.01 || (y < -2 && h < heap(S, u[0], u[2]))) && (!best || -y > best.sp)) best = { c, e: null, sp: -y }; } }
    for (const e of S.cells) { if ((e.st !== 'stand' && (e.st !== 'stub' || e.by === ch)) || !SO.near(c.s, e.s, 0)) continue; const m = SO.meet(c.s, e.s); if (!m || m.gap > -.01) continue; if (e.st === 'stub') { shatter(S, e, 1.2, e.fire); continue; } seen(c, e, m); }
    for (const o of S.chunks) if (o !== ch && !o.done) for (const e of o.cells) if (e.st === 'chunk' && SO.near(c.s, e.s, 0)) { const m = SO.meet(c.s, e.s); if (m && m.gap < -.01) seen(c, e, m, o); }
    if (!best && ch.th > .1 && digs(S, c.s, .06)) best = { c, e: null, sp: 1 };
    flatten(S, c, ch.dir, ch.fire); }
  return best;
}
function react(S, ch, { c, e, n, sp, o }) {
  const feet = ch.air && ch.fresh && ch.th < .6;
  if (!e) { if (feet && !ch.down && ch.H > ch.W * 1.7) topple(S, ch, null); else release(S, ch, 1); return; }
  if (o) { release(S, ch, .8); release(S, o, .8); S.on('hit', e); return; }
  if (ch.fire && !(S.land.steps && e.t !== ch.t)) lightAll(S, e);
  if (feet && n[1] < -.6) { if (burns(e) && sp > 3) { S.on('slam', c.pos, 1); ch.v.y *= .55; e.v.set(0, 0, 0); shatter(S, e, 2.6, ch.fire || e.fire); } else if (ch.down) release(S, ch, .5); else topple(S, ch, e); return; }
  release(S, ch, .6); if (ch.heavy) knock(S, e, ch.dir, ch.fire, ch.mass, false, ch.t);
}
function swing(S, ch, dt) {
  const th = ch.th, x = ch.piv.x, y = ch.piv.y, z = ch.piv.z;
  if (!ch.air && ch.on.length && (ch.th > 1.2 || ch.on.every(e => e.st !== 'stand' && e.st !== 'stub'))) letGo(ch);
  if (ch.air) { ch.v.y -= CFG.G * dt; ch.piv.addScaledVector(ch.v, dt); }
  else { const m = spin(ch, ch.com, _p), lever = (m.x - ch.piv.x) * ch.dir.x + (m.z - ch.piv.z) * ch.dir.z, I = m.distanceToSquared(ch.piv) + (ch.H * ch.H + ch.W * ch.W * 4) / 12; ch.om += Math.max(CFG.G * lever / I, ch.pushed ? .8 : .25) * dt; }      // tipping: gravity pulls harder the further it leans
  ch.th += ch.om * dt; pose(ch); const hit = touch(S, ch); if (!hit) { if (ch.th > 1.75 || ch.piv.y < -6) release(S, ch, 1); return; }
  ch.th = th; ch.piv.set(x, y, z); pose(ch); react(S, ch, hit);
}
/* Falling parts knock over trees and set off TNT and gas. A tree that goes over is a log from then on, and moves like the loose planks */
function flatten(S, c, dir, fire) {
  if (c.s.lo[1] < S.land.top + 2.8) for (const p of S.props) if (!p.down && (!p.gone || p.kind === 'tree') && SO.near(c.s, p.box, 0)) { const m = SO.meet(c.s, p.box); if (!m || m.gap > -.03) continue; p.down = S.t; const l = Math.hypot(m.n[0], m.n[2]); p.dx = l > .3 ? m.n[0] / l : dir.x; p.dz = l > .3 ? m.n[2] / l : dir.z; const d = Math.hypot(p.dx, p.dz) || 1; p.dx /= d; p.dz /= d;
    if (p.kind === 'tree') { const s = p.s * .9, k = p.log = { log: p, c: null, col: 'beamB', h: V(.3 * s, 1.35 * s, .3 * s), pos: V(p.x, p.y + 1.35 * s + .05, p.z), q: new T.Quaternion().setFromAxisAngle(UP, p.turn || 0), v: V(p.dx * 1.6, .6, p.dz * 1.6), av: V(p.dz * 2.6, 0, -p.dx * 2.6), st: 'fly', fire: 0, char: 0, tint: 1, post: -1 }; S.loose.push(k); }
    if (!p.gone && (fire || p.kind === 'tnt' || p.kind === 'gas' || p.kind === 'works')) lightProp(S, p, p.kind === 'tnt' ? -.25 : 0); }
}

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
    for (const e of S.cells) { if (c.st !== 'free') break; if ((e.st !== 'stand' && e.st !== 'stub') || !SO.near(c.s, e.s, c.pad)) continue; const m = SO.meet(c.s, e.s, c.pad); if (!m) continue; if (e.st === 'stub') { if (m.gap < .02) shatter(S, e, 1.2, e.fire); continue; }
      const side = Math.hypot(c.v.x, c.v.z), vy = Math.abs(c.v.y), sp = link(L, c, e, m, null, dt); if (m.gap < .03) { c.held = true; if (c.fire && !(S.land.steps && e.t !== c.t)) lightAll(S, e); }
      if (c.bomb && m.gap < .06) { bombed(S, c, e); break; }
      if (sp > 3) { _p.set(c.v.x, 0, c.v.z); if (e.t !== c.t || side > vy) knock(S, e, _p.clone(), c.fire, c.mass * 1.5, false, c.t); else if (burns(e) && c.mass > e.mass * .5) { e.v.set(0, 0, 0); shatter(S, e, 2.2, c.fire || e.fire); } }
      if (sp > 4.2 || m.gap < -.1) { S.on('crash', c.pos, 6, c.fire, c.hx); c.v.multiplyScalar(.4); shatter(S, c, 2.6, c.fire); } }
    for (const ch of S.chunks) if (!ch.done) for (const e of ch.cells) { if (c.st !== 'free') break; if (e.st !== 'chunk' || !SO.near(c.s, e.s, c.pad + .15)) continue; const m = SO.meet(c.s, e.s, c.pad + .15); if (!m) continue; const sp = link(L, c, e, m, ch, dt); if (m.gap < .03) c.held = true;
      if (sp > 3 && !ch.air) ch.om += Math.max(0, m.n[0] * ch.dir.x + m.n[2] * ch.dir.z) * Math.min(.5, c.mass * sp / ch.mass / Math.max(2, ch.H)); if (sp > 6 || m.gap < -.1) { S.on('crash', c.pos, 6, c.fire, c.hx); shatter(S, c, 2.6, c.fire); } }
    for (let j = i + 1; j < F.length && c.st === 'free'; j++) { const e = F[j]; if (e.st !== 'free' || !SO.near(c.s, e.s, c.pad + e.pad)) continue; const m = SO.meet(c.s, e.s, c.pad + e.pad); if (!m) continue; const sp = link(L, c, e, m, null, dt); if (m.gap < .03) c.held = e.held = true;
      if (sp > 5.5 || m.gap < -.1) { const w = c.mass < e.mass ? c : e; S.on('crash', w.pos, 5, w.fire, w.hx); shatter(S, w, 2.4, w.fire); } } }
  for (let n = 0; n < 8; n++) for (const l of L) { const { a, b } = l; if (a.st !== 'free' || (b && b.st !== 'free')) continue;
    let j = l.j; l.j = Math.max(0, j + (along(a, l.n, l.A) - (b ? along(b, l.n, l.B) : l.own) - l.goal) * l.K); j -= l.j; if (j) { kick(a, l.n, l.eA, j); if (b) kick(b, l.n, l.eB, -j); }
    const f = l.fr; if (!f) continue; j = f.j; f.j = Math.max(-.5 * l.j, Math.min(.5 * l.j, j + (along(a, f.t, f.tA) - (b ? along(b, f.t, f.tB) : f.own)) * f.K)); j -= f.j; if (j) { kick(a, f.t, f.fA, j); if (b) kick(b, f.t, f.fB, -j); } }
  for (const c of F) { if (c.st !== 'free') continue; c.pos.addScaledVector(c.v, dt); turn(c.q, c.av, dt); SO.put(c.s, c.pos, c.q); let hit = false;
    if (c.type === 'tank' && c.pos.y < -.9) { place(c); shatter(S, c, 2, false); continue; }      // over the rim: the water comes out on the way down
    if (c.pos.y < DEEP) { place(c); for (const g of [...c.guys]) { fling(S, g, V(0, 0, 0), true); g.st = 'out'; } c.load = ''; for (const k of c.planks) k.st = 'lost'; c.planks = []; c.st = 'gone'; continue; }
    if (c.s.lo[1] < S.land.top + 1.4 && c.pos.y > -4) { for (const u of c.s.v) { const h = u[1] - S.land.h(u[0], u[2]); if (h > -1 && S.land.sd(u[0], u[2]) < 0 && (h < .02 || (c.v.y < -2 && h < heap(S, u[0], u[2])))) { hit = true; break; } } if (!hit) hit = digs(S, c.s, .02); }
    if (hit) { place(c); if (c.bomb) bombed(S, c, null); else crash(S, c); continue; }
    c.calm = c.held && c.v.lengthSq() < 1 ? c.calm + dt : 0; if (c.calm > .4 || (c.old = (c.old || 0) + dt) > 6) { place(c); S.on('crash', c.pos, 3, c.fire, c.hx); shatter(S, c, 1.4, c.fire); } }      // nothing stays lying on a roof: it breaks and the planks do
  S.free = F.filter(c => c.st === 'free');
}
/* The island is solid: a flat top at 0 and sides that lean in below it. How deep a point is inside it, and _n the shortest way out. top: how high the rubble lies there */
const DEEP = -45;                                                                // things that fall off the island are gone this far down, well out of sight
function inIsle(S, x, y, z, top = 0) {
  if (S.land.steps && y > 0) {                                                   // layers: up, or out through the side of the highest one that is above this point
    if (S.land.sd(x, z) >= 0) return 0; const h = S.land.h(x, z), up = h + top - y; if (up <= 0) return 0; if (y < h && S.land.flat(x, z) === h) { let l = null, side = -1; for (const q of S.land.steps) if (q.y > y) { const d = -q.sd(x, z); if (d > side) { side = d; l = q; } } if (l && side < up && side < .8) { l.out(x, z, _n); return side; } }
    _n.set(0, 1, 0); return up; }
  if (S.land.steps) top += S.land.h(x, z);
  if (y > top || y < -4.02) return 0; const side = -S.land.sd(x, z) - LAND.inset(y); if (side <= 0) return 0; const up = top - y;
  if (up <= side || y > 0) { _n.set(0, 1, 0); return up; } S.land.out(x, z, _n); return side;
}
/* Does part shape s reach into the island? Looks along its edges too, so a part cannot hang over the rim with the island inside it */
function digs(S, s, limit) {
  if (s.lo[1] > S.land.top || s.hi[1] < -4.02) return false; let far = -9; for (const u of s.v) { if (inIsle(S, u[0], u[1], u[2]) > limit) return true; far = Math.max(far, S.land.sd(u[0], u[2])); } if (far < -1.5 && !S.land.steps) return false;
  for (const f of s.f) for (let i = 0; i < f.length; i++) { const a = s.v[f[i]], b = s.v[f[(i + 1) % f.length]]; if (f[i] > f[(i + 1) % f.length]) continue; for (let k = 1; k < 6; k++) { const t = k / 6; if (inIsle(S, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t) > limit) return true; } } return false;
}
/* A small round thing at p runs into standing part e: how deep, and _n which way out. Skips the way it is coming from */
const _n = V(), _u = V();
function bump(e, p, r, v) {
  const x = p.x - e.at.x, z = p.z - e.at.z, dx = e.hx + r - Math.abs(x), dz = e.hz + r - Math.abs(z), up = e.top + r - p.y, dn = p.y - e.y0 + r; if (dx <= 0 || dz <= 0 || up <= 0 || dn <= 0) return 0; let d = 1e9; const way = (k, a, b, c) => { if (k < d && v.x * a + v.y * b + v.z * c < .01) { d = k; _n.set(a, b, c); } };
  if (e.type === 'roof' && e.form !== 'box') { const u = Math.abs(x) / e.hx, v = Math.abs(z) / e.hz, f = u < v, s = f ? e.hz : e.hx, q = f ? z : x, l = Math.hypot(e.h, s), k = r - (e.h * Math.abs(q) + s * (p.y - e.y0) - s * e.h) / l; if (k <= 0) return 0; const a = Math.sign(q || 1) * e.h / l; way(k, f ? 0 : a, s / l, f ? a : 0); way(dn, 0, -1, 0); }
  else if (e.type === 'roof') { const f = e.turned, s = f ? e.hz : e.hx, q = f ? z : x, l = Math.hypot(e.h, s), k = r - (e.h * Math.abs(q) + s * (p.y - e.y0) - s * e.h) / l; if (k <= 0) return 0; const a = Math.sign(q || 1) * e.h / l; way(k, f ? 0 : a, s / l, f ? a : 0); if (f) way(dx, Math.sign(x), 0, 0); else way(dz, 0, 0, Math.sign(z)); way(dn, 0, -1, 0); }
  else { way(up, 0, 1, 0); way(dx, Math.sign(x), 0, 0); way(dz, 0, 0, Math.sign(z)); way(dn, 0, -1, 0); }
  return d < 1e9 ? d : 0;
}
function crash(S, c) {                                                          // a part meets the ground
  const sp = c.v.length(), p = c.pos, big = Math.max(c.hx, c.hz); S.on('crash', p, sp, c.fire, big); shatter(S, c, Math.min(4.2, 1.4 + sp * .22), c.fire); const g0 = S.land.h(p.x, p.z); if (c.fire) ignite(S, p.x, g0 + .4, p.z, .5 + big * .8, true);
  for (const g of S.guys) if (g.st === 'ground' && Math.hypot(g.pos.x - p.x, g.pos.z - p.z) < 1 + big * .6 && Math.abs(g.pos.y - g0) < 1) hurt(S, g, V(g.pos.x - p.x, 0, g.pos.z - p.z).normalize().multiplyScalar(3));
  for (const q of S.props) if ((q.kind === 'tnt' || q.kind === 'gas' || q.kind === 'works') && Math.abs(q.y - g0) < 1 && Math.hypot(q.x - p.x, q.z - p.z) < .8 + big * .7) lightProp(S, q);
}
/* Gas can: no blow, but a wave of fire that rolls over the ground and shoots up high */
function gush(S, p) {
  S.on('gush', p); flare(S, p, CFG.GAS * .72, CFG.FLARE); const g0 = S.land.h(p.x, p.z), y = Math.max(g0 + .3, p.y - .4); ignite(S, p.x, p.y, p.z, 1.9); for (let i = 1; i <= 4; i++) later(S, i * .13, () => { ignite(S, p.x, y, p.z, CFG.GAS * i / 4); });
  if (p.y - g0 < 2.5) for (let i = 0; i < 7; i++) { const a = i * 2.4, d = i ? CFG.GAS * .62 * Math.sqrt(i / 6) : 0, x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; if (S.land.sd(x, z) < -.4 && Math.abs(S.land.h(x, z) - g0) < .7) later(S, .08 + d * .11, () => S.patches.push({ x, y: S.land.h(x, z), z, r: 1.25, end: S.t + 2.4 + S.R() * .5 })); }
}
/* TNT. c: the part it stood in, if any */
function boom(S, p, c) {
  S.on('boom', p); flare(S, p, CFG.BOOM, 5.5);
  if (c && upright(c)) { const up = groupOf(c).filter(e => e !== c); c.load = ''; c.v.set(0, 0, 0); shatter(S, c, 6, true);
    for (const e of up) { unhook(S, e); e.st = 'free'; e.fire = burns(e); e.v.set(S.rr(-2.4, 2.4), S.rr(6.5, 9) - (e.y0 - c.y0) * .25, S.rr(-2.4, 2.4)); e.av.set(S.rr(-3, 3), S.rr(-1, 1), S.rr(-3, 3)); S.free.push(e); } }
  const seen = new Set(c ? [c.t] : []);
  const gap = e => _a.set(Math.max(0, Math.abs(e.pos.x - p.x) - e.hx), Math.max(0, Math.abs(e.pos.y - p.y) - e.hy), Math.max(0, Math.abs(e.pos.z - p.z) - e.hz)).length();
  for (const e of [...S.cells]) if (upright(e) && e.k.concrete && gap(e) < CFG.BOOM * .62) { e.v.set(0, 0, 0); shatter(S, e, 4.5, false); }      // concrete breaks. Metal does not care
  for (const e of [...S.cells]) if (upright(e) && e.type !== 'base' && !e.k.metal && !seen.has(e.t) && gap(e) < CFG.BOOM * .7) { seen.add(e.t); knock(S, e, V(e.pos.x - p.x, 0, e.pos.z - p.z), true, 9, true); }
  ignite(S, p.x, p.y, p.z, 3.1); for (const e of S.cells) if (e.k.ice && upright(e) && e.pos.distanceTo(p) < CFG.BOOM + .6) melt(S, e, 1);
  for (const g of S.guys) if (g.st === 'ground' && Math.hypot(g.pos.x - p.x, g.pos.z - p.z) < 3 && level(S, p.y, g.pos.y, 3)) hurt(S, g, V(g.pos.x - p.x, 0, g.pos.z - p.z).normalize().multiplyScalar(4));
  for (const k of S.loose) { const d = k.pos.distanceTo(p); if (d < 3.4 && k.st !== 'lost') { k.st = 'fly'; k.v.copy(k.pos).sub(p).normalize().multiplyScalar((3.4 - d) * 3).add(_a.set(0, 3, 0)); k.av.set(S.rr(-9, 9), S.rr(-9, 9), S.rr(-9, 9)); } }
}
/* ---------- fireworks ----------
   A drum with AIM rockets around it that lean out, and SKY rockets standing in the middle. Set off, the two kinds take turns.
   The ones around it are aimed: each looks for a target in its own direction the moment the drum is lit, from where the drum was built, and they always
   go in the same order at the same times. So the same situation lights the same things, whatever the seed. The ones in the middle fly at paratroopers.
   With none left, they and aimed ones that have nothing to hit burst in the sky at random and do no harm. The drum stays.
   Only the first HITS targets are hit, the other rockets are for show: one drum should not burn a whole map */
const HITS = 4, AIM = 8, SKY = 6, SHOTS = AIM + SKY, TURNS = [0, 3, 6, 1, 4, 7, 2, 5];
/* Where a rocket sits: which way it looks (dx, dz), how far from the middle, how high, how far it leans out */
const SLOTS = Array.from({ length: SHOTS }, (_, i) => { const a = i < AIM ? i / AIM * Math.PI * 2 : (i - AIM) / (SKY - 1) * Math.PI * 2 + .3, mid = i === SHOTS - 1; return { dx: Math.sin(a), dz: -Math.cos(a), r: i < AIM ? .43 : mid ? 0 : .21, y: i < AIM ? .5 : mid ? .76 : .7, lean: i < AIM ? .62 : mid ? 0 : .16 }; });
function launcher(S, p, c) {
  const list = TURNS.map((i, k) => ({ i, t: .32 + k * .3 })), gaps = [2, 3, 4, 5, 6, 7]; for (let k = 0; k < SKY; k++) list.push({ i: AIM + k, t: .47 + (k < 2 ? k : gaps.splice(S.R() * gaps.length | 0, 1)[0]) * .3 + S.rr(-.09, .09) }); list.sort((a, b) => a.t - b.t);
  return { p, c, k: null, pos: V(), q: new T.Quaternion(), size: c ? .72 : 1.2, order: list.map(e => e.i), times: list.map(e => e.t), full: Array(SHOTS).fill(true), aims: null, home: null, n: 0, lit: 0, kick: 0, kx: 0, kz: 0 };
}
function setOff(S, w) { if (!w || w.lit) return; w.lit = S.t; w.aims = []; const taken = new Set(); for (const i of TURNS) w.aims[i] = taken.size < HITS ? mark(S, w.home, { x: SLOTS[i].dx, z: SLOTS[i].dz }, w.c && w.c.t, taken) : null; S.paras.filter(g => g.st === 'para').sort((a, b) => a.pos.distanceTo(w.home) - b.pos.distanceTo(w.home)).slice(0, SKY).forEach((g, i) => { w.aims[AIM + i] = { x: g.pos.x, y: g.pos.y, z: g.pos.z, guy: g }; }); S.on('fuse', w); }
/* Where the drum stands now. When its room breaks, it falls and rolls like the loose planks */
function seat(S, w) {
  if (w.p) { w.pos.set(w.p.x, w.p.y, w.p.z); return; } const c = w.c;
  if (!w.k && c.st === 'gone') { w.k = { log: w, c: null, col: 'beamB', h: V(.36, .37, .36), pos: w.pos.clone().add(_a.set(0, .3, 0).applyQuaternion(w.q)), q: w.q.clone(), v: V(c.v.x * .4 + S.rr(-1, 1), Math.max(0, c.v.y) * .3 + 1, c.v.z * .4 + S.rr(-1, 1)), av: V(S.rr(-2, 2), S.rr(-1, 1), S.rr(-2, 2)), st: 'fly', fire: 0, char: 0, tint: 1, post: -1 }; S.loose.push(w.k); }
  if (w.k) { w.q.copy(w.k.q); w.pos.set(0, -.36, 0).applyQuaternion(w.q).add(w.k.pos); } else { w.q.copy(c.q); w.pos.set(0, -c.hy + .14, -.05).applyQuaternion(c.q).add(c.pos); }
}
/* The best thing to hit from p in direction d: the nearest building there, its weakest part first. taken: what other rockets already go for */
function mark(S, p, d, own, taken) {
  const wide = (x, z, l, more) => x * d.x + z * d.z > .3 && Math.abs(x * d.z - z * d.x) < l * .39 + more, take = (k, m) => { taken.add(k); return m; };
  let best = null, bd = 13; for (const t of S.builds) { if (t === own) continue; for (const c of t.cells) { if (!upright(c) || !burns(c) || c.lit || taken.has(c)) continue; const x = c.at.x - p.x, z = c.at.z - p.z, l = Math.hypot(x, z); if (!wide(x, z, l, Math.min(c.hx, c.hz) * .3)) continue; const cost = l - (c.k.weak ? 2.5 : 0) + (c.y0 - S.land.h(p.x, p.z)) * .12; if (cost < bd) { bd = cost; best = c; } } }
  if (best) return take(best.k.ice ? null : best, { c: best, x: best.at.x, y: best.at.y, z: best.at.z });
  for (const g of S.guys) if (g.st === 'ground' && !taken.has(g)) { const x = g.pos.x - p.x, z = g.pos.z - p.z; if (wide(x, z, Math.hypot(x, z), .2)) return take(g, { x: g.pos.x, y: g.pos.y + .3, z: g.pos.z }); }
  for (const q of S.props) if (!q.gone && !q.lit && q.kind !== 'tree' && !taken.has(q)) { const x = q.x - p.x, z = q.z - p.z, l = Math.hypot(x, z); if (l > .4 && l < 9 && wide(x, z, l, 0)) return take(q, { x: q.x, y: q.y + .5, z: q.z }); }
  return null;
}
/* A rocket flies along a curve from a to b, pulled towards c1 and then c2. Aimed ones go up high and come in from the side, under the roof of what they hit.
   Out of a drum that still stands in its room they first go through the window */
function fireworks(S, w) {
  seat(S, w); w.kick = Math.max(0, w.kick - .06); if (!w.lit || w.n >= SHOTS || S.t < w.lit + w.times[w.n] || w.pos.y < -4) return;
  const i = w.order[w.n++], s = SLOTS[i], m = w.aims[i] || null, a = V(s.dx * s.r, s.y, s.dz * s.r).multiplyScalar(w.size).applyQuaternion(w.q).add(w.pos), inside = w.c && w.c.st !== 'gone', b = V(), c1 = V(), c2 = V(); let d; w.full[i] = false; w.kick = 1; w.kx = s.dx * (m ? 1 : .35); w.kz = s.dz * (m ? 1 : .35);
  if (m) { if (m.guy) b.copy(m.guy.pos); else b.set(m.x, m.y, m.z); const x = b.x - a.x, z = b.z - a.z, l = Math.hypot(x, z) || 1, ux = x / l, uz = z / l, near = Math.min(2.4, l * .5); if (m.c) { const e = Math.min(reach(m.c, { x: ux, z: uz }) * .8, l * .3); b.x -= ux * e; b.z -= uz * e; }
    c2.set(b.x - ux * near, b.y + (m.guy ? -1.5 : 1.3), b.z - uz * near); if (inside) c1.set(a.x + s.dx * 3.2, a.y + 3.6, a.z + s.dz * 3.2); else c1.set(a.x + ux * .5, a.y + 7.5 + l * .3 + S.rr(-1, 1), a.z + uz * .5); d = .66 + l * .045; }
  else { const t = w.n * 2.4 + S.rr(-.7, .7), out = S.rr(1, 5.4), h = Math.max(6, S.high * .8) + S.rr(0, 4);      // each to another side than the one before
    b.set(a.x + Math.sin(t) * out, h, a.z - Math.cos(t) * out); if (inside) c1.set(a.x + s.dx * 2.6, a.y + 2.8, a.z + s.dz * 2.6); else c1.set(a.x, a.y + h * .5, a.z); c2.copy(b).setY(h - 1.5); d = S.rr(.6, .95); }
  S.rockets.push({ a, b, c1, c2, t: 0, d, pos: a.clone(), was: a.clone(), hue: i, cell: m && m.c, guy: m && m.guy, dir: { x: s.dx, z: s.dz }, sky: !m, big: m ? 1 : S.rr(.7, 1.15) }); S.on('rocket', a, i, w);
}
function soar(r, u) { const v = 1 - u; r.pos.copy(r.a); if (!r.c1) return r.pos.lerp(r.b, u); return r.pos.multiplyScalar(v * v * v).addScaledVector(r.c1, 3 * v * v * u).addScaledVector(r.c2, 3 * v * u * u).addScaledVector(r.b, u * u * u); }

/* ---------- one step ---------- */
const heap = (S, x, z) => { const i = tile(x, z); return i < 0 ? 0 : S.pile[i] * .7; };                                            // how high the broken wood lies here
const tile = (x, z) => { const i = Math.floor(x * 2) + PILE / 2, j = Math.floor(z * 2) + PILE / 2; return i < 0 || j < 0 || i >= PILE || j >= PILE ? -1 : j * PILE + i; };
function step(S, dt = 1 / 60) {
  S.t += dt; const t = S.t;
  for (const l of S.late.filter(l => l.t <= t)) l.f(); S.late = S.late.filter(l => l.t > t);
  for (const g of S.guys) if (g.st === 'para') glide(S, g, dt); else if ((g.st === 'in' && g.cell.st === 'stand') || g.st === 'ground') { if (g.kind === 'b' || g.kind === 'f') duty(S, g, dt); } else g.aim = null;
  for (const a of S.throws) if (a.guy && a.guy.st !== 'fly' && a.guy.st !== 'out') { a.x = a.guy.pos.x; a.y = a.guy.pos.y + .5; a.z = a.guy.pos.z; }
  for (const a of S.throws) if ((a.t -= dt) <= 0) land(S, a); S.throws = S.throws.filter(a => a.t > 0);

  for (const c of S.cells) {
    if (c.st !== 'stand' || !c.lit || c.lit > t) continue; const age = t - c.lit;
    if (c.load && age > .45) { if (c.load === 'b') { boom(S, c.pos.clone(), c); continue; } if (c.load === 'g') { c.load = ''; gush(S, c.pos.clone()); continue; } c.load = ''; setOff(S, S.works.find(w => w.c === c)); }
    c.posts.forEach((p, i) => { if (!p.lit || p.lit > t || c.st !== 'stand') return; const a = t - p.lit;
      if (a > (c.k.straw ? .15 : CFG.CLIMB) && !p.up) { p.up = true; for (const e of c.t.cells) if (upright(e) && burns(e) && e.under.includes(c)) lightNear(S, e, p.x, p.z); }
      if (c.k.four && a > (c.k.straw ? .3 : CFG.SIDE)) { light(S, c, (i + 1) % 4); light(S, c, (i + 3) % 4); }
      if (a > c.k.burn * p.k && !p.gone) { p.gone = true; c.t.check = true; S.on('post', c, p);
        if (c.k.four) { const j = c.planks.findIndex(k => k.post === i); if (j >= 0) loosen(S, c.planks.splice(j, 1)[0], _a.set(p.dx, .6, p.dz), _b.set(p.dz * 2, 0, -p.dx * 2), true); } else { const low = ['roof', 'lid', 'deck'].includes(c.type) ? c.under.filter(e => upright(e) && burns(e) && !e.k.ice) : []; c.v.set(0, 0, 0); shatter(S, c, c.k.weak ? 2.4 : 1.5, true); for (const e of low) lightAll(S, e); } } });      // a burning roof falls into the room below it
    if (c.st === 'stand' && (c.k.four || c.type === 'deck') && age > CFG.HOP) for (const g of [...c.guys]) if (age > CFG.HOP + (g.id % 3) * .18) fling(S, g, V(g.pos.x - c.pos.x, 0, g.pos.z - c.pos.z + .3).add(_a.set(S.rr(-.4, .4), 0, S.rr(-.1, .4))).normalize().multiplyScalar(3.4));
  }
  if (t > S.creep) { S.creep = t + .1; for (const c of S.cells) if (c.st === 'stand' && c.fire && t - c.lit > (c.k.straw ? .45 : .9)) for (const e of S.cells) { if (e.t === c.t || e.st !== 'stand' || e.fire || e.lit || !burns(e) || e.k.ice || e.top < c.y0 + .05 || e.y0 > c.top + .1) continue; const x = Math.max(0, Math.abs(e.at.x - c.at.x) - e.hx - c.hx), z = Math.max(0, Math.abs(e.at.z - c.at.z) - e.hz - c.hz); if (Math.hypot(x, z) < (c.k.straw ? CFG.STRAW : CFG.WALL)) lightNear(S, e, c.at.x, c.at.z); } }      // fire goes on to a house right next door
  blaze(S);
  for (const c of S.cells) if (c.k.ice && c.st === 'stand' && c.t.cells.some(e => e.fire && e.st === 'stand' && (c.under.includes(e) || e.under.includes(c)))) melt(S, c, dt * .5);      // a fire right above or below melts it too
  for (const b of S.builds) if (b.check) balance(S, b);
  for (const b of S.bridges) if (!b.cut) { const n = b.segs.length;
    if (b.A.lit && t - b.A.lit > .3 && !b.segs[0].lit) b.segs[0].lit = t; if (b.B.lit && t - b.B.lit > .3 && !b.segs[n - 1].lit) b.segs[n - 1].lit = t;
    for (let i = 0; i < n; i++) if (b.segs[i].lit && t - b.segs[i].lit > .1) { if (i) b.segs[i - 1].lit ||= t; else lightAll(S, b.A); if (i < n - 1) b.segs[i + 1].lit ||= t; else lightAll(S, b.B); }
    if (b.segs.some(k => k.lit && t - k.lit > 2.4)) snap(S, b); }

  for (const p of S.props) { if (p.log) { p.x = p.log.pos.x; p.z = p.log.pos.z; } if (!p.lit || p.gone || p.lit > t) continue; const age = t - p.lit;
    if (p.kind === 'tnt') { if (age > .35) { p.gone = true; boom(S, V(p.x, p.y + .5, p.z), null); } }
    else if (p.kind === 'gas') { if (age > .3) { p.gone = true; gush(S, V(p.x, p.y + .4, p.z)); } }
    else if (p.kind === 'works') { if (age > .4) { p.gone = true; setOff(S, S.works.find(w => w.p === p)); } }
    else { if (age > .35 && age < 2.6) ignite(S, p.x, p.log ? p.log.pos.y : p.y + .6, p.z, 1.1, true); if (age > 3) p.gone = true; } }

  for (const c of S.cells) if (c.st === 'stub') crumble(S, c, dt);
  for (let n = dt > .009 ? 2 : 1, i = 0; i < n; i++) { for (const ch of S.chunks) if (!ch.done) swing(S, ch, dt / n); S.chunks = S.chunks.filter(c => !c.done); if (S.free.length) tumble(S, dt / n); }
  for (const ch of S.chunks) for (const e of ch.cells) if (e.st === 'chunk') place(e); for (const c of S.free) place(c); shove(S); squash(S);

  const beat = t > S.heat; if (beat) S.heat = t + .2;
  for (const k of S.loose) {
    if (k.st === 'lost') continue; wither(S, k); if (k.st === 'lost') continue;
    if (k.fire) { k.char = Math.min(1, k.char + dt * .5); if (k.fire < t) k.fire = 0; else if (beat && k.st === 'rest' && k.pos.y - S.land.h(k.pos.x, k.pos.z) < 1.4) ignite(S, k.pos.x, S.land.h(k.pos.x, k.pos.z) + .5, k.pos.z, .6, true); }
    if (k.on && k.on.st !== 'stand') { k.on = null; if (k.st === 'rest') k.st = 'fly'; }      // what it lay on is gone
    if (k.st !== 'fly') continue;
    k.v.y -= CFG.G * dt; k.pos.addScaledVector(k.v, dt); turn(k.q, k.av, dt); if (bounce(S, k)) continue;
    if (k.hit && t - k.hit < .1 && t > (k.look || 0)) { if (k.was && k.was.distanceToSquared(k.pos) < .012) { const e = t - (k.byT || -9) < .1 ? k.by : null, x = e ? k.pos.x - e.at.x : 0, z = e ? k.pos.z - e.at.z : 0; if ((!e && S.land.sd(k.pos.x, k.pos.z) < -.15) || (e && (k.stuck || 0) > 5) || (e && (Math.abs(x) < e.hx + .15 && Math.abs(z) < e.hz + .15))) { k.st = 'rest'; k.on = e; continue; } k.stuck = (k.stuck || 0) + 1; const ox = e ? x : k.pos.x, oz = e ? z : k.pos.z, l = Math.hypot(ox, oz) || 1; k.v.x += ox / l * 1.6; k.v.z += oz / l * 1.6; } (k.was ||= V()).copy(k.pos); k.look = t + .5; }      // leaning on something and hardly moving: let it lie, unless its middle hangs in the air. Then it slides off
    if (k.pos.y < DEEP) { k.st = 'lost'; continue; } ground(S, k, dt);
  }

  for (const g of S.guys) if (g.st === 'fly') { g.v.y -= CFG.G * dt; g.pos.addScaledVector(g.v, dt); if (S.t - g.t0 < 4) for (const e of S.cells) if (e.st === 'stand' && e !== g.skip && Math.abs(g.pos.x - e.at.x) < e.hx + .3 && Math.abs(g.pos.z - e.at.z) < e.hz + .3) { const d = bump(e, _p.set(g.pos.x, g.pos.y + .3, g.pos.z), .25, g.v); if (!d) continue; g.pos.addScaledVector(_n, d); g.v.addScaledVector(_n, -1.5 * g.v.dot(_n)); if (_n.y > .5) { g.v.y = Math.max(g.v.y, 3); g.v.x += Math.sign(g.pos.x - e.at.x) * 1.2; g.v.z += Math.sign(g.pos.z - e.at.z) * 1.2; } }      // bounces off roofs and walls
    if (g.tough && g.pos.y < -2.5) { g.tough = false; S.left--; S.on('fling', g); }
    const on = S.land.sd(g.pos.x, g.pos.z) < 0, gy = S.land.h(g.pos.x, g.pos.z); if (gy && on && g.pos.y < gy - .4 && g.pos.y > -.5) { g.pos.x -= g.v.x * dt * 1.5; g.pos.z -= g.v.z * dt * 1.5; g.v.x *= -.4; g.v.z *= -.4; continue; }      // against the side of a higher layer
    if (g.v.y < 0 && (g.pos.y < DEEP || (on && g.pos.y < gy + .15 && g.pos.y > gy - 1))) { if (g.tough && on) { g.tough = false; g.st = 'ground'; g.pos.y = gy; g.to = null; g.kind = 'g'; g.safe = S.t + 1.2; S.on('stand', g); } else { g.st = 'out'; S.on('out', g); } } }
  for (const r of S.rockets) { r.t += dt / r.d; (r.was ||= r.pos.clone()).copy(r.pos); if (r.guy && r.guy.st === 'para') r.b.copy(r.guy.pos); const u = Math.min(1, r.t); soar(r, u); if (u === 1) { S.on('burst', r); if (r.guy && r.guy.st === 'para') fling(S, r.guy, V(r.dir.x, 0, r.dir.z)); if (r.cell && !r.cell.lit) lightSide(S, r.cell, { x: -r.dir.x, z: -r.dir.z }); if (!r.sky && !r.guy) ignite(S, r.b.x, r.b.y, r.b.z, 1.25); } } S.rockets = S.rockets.filter(r => r.t < 1);
  for (const w of S.works) fireworks(S, w);
  for (const p of S.patches) if (beat) ignite(S, p.x, p.y + .3, p.z, p.r); S.patches = S.patches.filter(p => p.end > t);
  if (!S.last && S.left > 0 && S.guys.every(g => (g.st === 'fly' && !g.tough) || g.st === 'out' || (g.cell && g.hp < 2 && g.cell.st !== 'stand'))) { S.last = true; S.on('last'); }
}
/* Broken wood burns away: k.eat goes from 0 to 1, game.js draws the glowing edge that eats it. It sinks to the ground meanwhile, and the heap it was part of gets lower. Stone, steel and logs stay */
function wither(S, k) {
  const lie = (k.lie ??= CFG.LIE + (k.tint * 97 % 1) * 1.5), age = S.t - k.t0; if (k.out === undefined) { if (HARD[k.col] || k.log || k.pos.y < -.6 || !((k.st === 'rest' && age > lie) || (age > lie + 2.7 && k.v.lengthSq() < 1))) return; k.out = S.t; k.long = CFG.EAT * (.85 + (k.tint * 53 % 1) * .3); }
  k.eat = (S.t - k.out) / k.long; if (k.st === 'rest') { k.y0 ??= k.pos.y; const h = k.h, tall = Math.abs(_a.set(h.x, 0, 0).applyQuaternion(k.q).y) + Math.abs(_a.set(0, h.y, 0).applyQuaternion(k.q).y) + Math.abs(_a.set(0, 0, h.z).applyQuaternion(k.q).y), u = Math.max(0, Math.min(1, (k.eat - .15) / .8)); k.pos.y = k.y0 + Math.min(0, (k.on ? k.on.top : S.land.steps ? Math.max(S.land.h(k.pos.x, k.pos.z), k.y0 - tall - .25 > S.land.h(k.pos.x, k.pos.z) + .5 ? k.y0 - tall : -9) : 0) + tall - k.y0) * u * u * (3 - 2 * u); } else k.y0 = undefined;
  if (k.eat >= 1) { k.st = 'lost'; k.fire = 0; for (const [i, m] of k.heaps || []) S.pile[i] = Math.max(0, S.pile[i] - m); S.on('gone', k); }
}
/* Falling parts push the planks they run into out of the way */
function shove(S) {
  const go = (c, ch) => { const { lo, hi, m } = c.s; for (const k of S.loose) { if (k.st !== 'fly') continue; const p = k.pos; if (p.x < lo[0] || p.x > hi[0] || p.y < lo[1] || p.y > hi[1] || p.z < lo[2] || p.z > hi[2]) continue; const x = p.x - c.pos.x, y = p.y - c.pos.y, z = p.z - c.pos.z, l = [m[0] * x + m[3] * y + m[6] * z, m[1] * x + m[4] * y + m[7] * z, m[2] * x + m[5] * y + m[8] * z], h = [c.hx, c.hy, c.hz]; let b = 0, d = 1e9;
    for (let i = 0; i < 3; i++) { const g = h[i] - Math.abs(l[i]); if (g < d) { d = g; b = i; } } if (d <= 0 || (c.type === 'roof' && l[1] > c.h * (.5 - Math.abs(l[c.turned ? 2 : 0]) / h[c.turned ? 2 : 0]))) continue; const s = Math.sign(l[b] || 1); _n.set(m[b] * s, m[b + 3] * s, m[b + 6] * s);
    p.addScaledVector(_n, d + .02); if (ch) pace(ch, p.x, p.y, p.z, _a); else _a.copy(c.v); const w = _a.dot(_n) - k.v.dot(_n); if (w > 0) k.v.addScaledVector(_n, w * 1.1); } };
  for (const ch of S.chunks) for (const c of ch.cells) if (c.st === 'chunk') go(c, ch); for (const c of S.free) go(c, null);
}
/* Its middle hangs over the edge of a layer and it only lies on the higher side: then it slides off. The layer, if so */
function cliff(S, p, ny) { if (ny < .5) return null; const h = S.land.h(p.x, p.z); if (p.y - h < .55) return null; for (const l of S.land.steps) if (l.y > h + .3 && l.sd(p.x, p.z) < .9 && l.sd(p.x, p.z) >= 0 && p.y > l.y - .4) return l; return null; }
/* A loose plank or log against the island and the rubble: tries points along its length, so it tumbles, falls flat, or tips over the rim */
function ground(S, k, dt) {
  const h = k.h, p = k.pos, ax = h.x > h.y ? (h.x > h.z ? 0 : 2) : (h.y > h.z ? 1 : 2), long = h.getComponent(ax), thin = Math.min(h.x, h.y, h.z), n = Math.min(4, Math.ceil(long / .35)); if (p.y > S.land.top + 1.4 + long || p.y < -4 - long) return; const r = S.land.sd(p.x, p.z); if (r > long) return;
  _u.set(ax === 0 ? 1 : 0, ax === 1 ? 1 : 0, ax === 2 ? 1 : 0).applyQuaternion(k.q); const I = long * long / 3 + .03, w = k.av; let deep = 0, nx = 0, ny = 0, nz = 0, c = 0, flat = 0;
  for (let i = -n; i <= n; i++) { const f = i / n * (long - thin * .5), x = f * _u.x, y = f * _u.y, z = f * _u.z, px = p.x + x, py = p.y + y - thin, pz = p.z + z, j = tile(px, pz), d = inIsle(S, px, py, pz, j < 0 ? 0 : S.pile[j]); if (!d) continue; c++; flat |= i < 0 ? 1 : i > 0 ? 2 : 3; if (d > deep) { deep = d; nx = _n.x; ny = _n.y; nz = _n.z; }
    const vx = k.v.x + w.y * z - w.z * y, vy = k.v.y + w.z * x - w.x * z, vz = k.v.z + w.x * y - w.y * x, sp = vx * _n.x + vy * _n.y + vz * _n.z; if (sp >= 0) continue; const a = across(x, y, z, _n.x, _n.y, _n.z), q = -(sp < -2 ? 1.22 : 1) * sp / (1 + dot3(a, a) / I); k.v.addScaledVector(_n, q); w.x += a[0] * q / I; w.y += a[1] * q / I; w.z += a[2] * q / I; }
  if (!c) return; k.hit = S.t; p.x += nx * deep * .5; p.y += ny * deep * .5; p.z += nz * deep * .5; const edge = S.land.steps && cliff(S, p, ny), rim = r > -.12 || !!edge, f = Math.pow(rim ? .97 : .86, dt * 60); k.v.x *= f; k.v.z *= f; if (rim) { (edge || S.land).out(p.x, p.z, _n); k.v.x += _n.x * 7 * dt; k.v.z += _n.z * 7 * dt; }      // its middle is past the rim: it slides off
  w.multiplyScalar(Math.pow(.9, dt * 60));
  if (r < -.12 && !edge && ny > .5 && flat === 3 && k.v.lengthSq() < .3 && w.lengthSq() < 1.2) { k.still = (k.still || 0) + dt; if (k.still > .08) { k.st = 'rest'; k.still = 0; const i = tile(p.x, p.z); if (i >= 0 && !k.log) { const m = Math.min(1.3 - S.pile[i], h.x * h.y * h.z * 8 / .25 * .45); S.pile[i] += m; (k.heaps ||= []).push([i, m]); } } } else k.still = 0;
}
/* A broken plank against the standing parts: tries points along its length. True when it lies still on one */
function bounce(S, k) {
  const h = k.h, p = k.pos, ax = h.x > h.y ? (h.x > h.z ? 0 : 2) : (h.y > h.z ? 1 : 2), long = h.getComponent(ax), thin = Math.min(h.x, h.y, h.z), n = Math.min(5, Math.ceil(long / .5)); let set = false;
  for (const b of S.builds) { if (p.x < b.lo[0] - long || p.x > b.hi[0] + long || p.z < b.lo[2] - long || p.z > b.hi[2] + long || p.y > b.hi[1] + long) continue; _u.set(ax === 0 ? 1 : 0, ax === 1 ? 1 : 0, ax === 2 ? 1 : 0).applyQuaternion(k.q);
    for (const e of b.cells) { if (e.st !== 'stand' || e === k.skip || p.x < e.s.lo[0] - long || p.x > e.s.hi[0] + long || p.z < e.s.lo[2] - long || p.z > e.s.hi[2] + long || p.y < e.y0 - long || p.y > e.top + long) continue;
      for (let i = -n; i <= n; i++) { const f = i / n * long; _p.copy(p).addScaledVector(_u, f); const x = f * _u.x, y = f * _u.y, z = f * _u.z, w = k.av; _b.set(k.v.x + w.y * z - w.z * y, k.v.y + w.z * x - w.x * z, k.v.z + w.x * y - w.y * x); const d = bump(e, _p, thin, _b); if (!d) continue;
        p.addScaledVector(_n, d); k.hit = k.byT = S.t; k.by = e; const s = _b.dot(_n), c = across(x, y, z, _n.x, _n.y, _n.z), I = long * long / 3 + .03; if (s < 0) { const j = -1.2 * s / (1 + dot3(c, c) / I); k.v.multiplyScalar(.93).addScaledVector(_n, j); w.x += c[0] * j / I; w.y += c[1] * j / I; w.z += c[2] * j / I; }
        const ox = p.x - e.at.x, oz = p.z - e.at.z, mx = Math.abs(_u.x) * long * .5, mz = Math.abs(_u.z) * long * .5;      // most of it must be on top, or it slides off the edge
        if (_n.y > .9 && Math.abs(ox) < e.hx && Math.abs(oz) < e.hz) { if (e.hx > .5 && Math.abs(ox) > Math.max(e.hx - mx, e.hx * .3)) { k.v.x += Math.sign(ox) * .12; continue; } if (e.hz > .5 && Math.abs(oz) > Math.max(e.hz - mz, e.hz * .3)) { k.v.z += Math.sign(oz) * .12; continue; } set = true; k.on = e; w.multiplyScalar(.86); _q.setFromUnitVectors(_u, _a.set(_u.x, 0, _u.z).normalize()); if (Math.abs(_u.y) < .95) k.q.premultiply(_q2.identity().slerp(_q, .12)); } } } }
  if (set && k.on && (Math.abs(p.x - k.on.at.x) > k.on.hx + .1 || Math.abs(p.z - k.on.at.z) > k.on.hz + .1)) set = false;      // pushed off the edge meanwhile
  if (!set) k.on = null; else if (k.v.lengthSq() < .3 && Math.abs(_u.y) < .25) { k.st = 'rest'; return true; }
  return false;
}
function turn(q, w, dt) { const a = w.length() * dt; if (a > 1e-5) q.premultiply(_q2.setFromAxisAngle(_b.copy(w).normalize(), a)); }
/* Can anything still happen without another shot? */
function busy(S) {
  return !!(S.throws.length || S.late.length || S.chunks.length || S.free.some(c => c.pos.y > -4) || S.rockets.length || S.works.some(w => w.lit && w.n < SHOTS && w.pos.y > -4) || S.patches.length) || S.cells.some(c => (c.st === 'stand' && c.lit) || c.st === 'stub') || S.props.some(p => p.lit && !p.gone) ||
    S.bridges.some(b => !b.cut && b.segs.some(k => k.lit)) || S.grass.some(g => g.lit && !g.gone) || S.loose.some(k => k.fire && k.st !== 'lost' && k.pos.y > -4) || S.guys.some(g => g.st === 'fly' && g.pos.y > -4);
}
root.Burn = { CFG, kindle, inIsle, tile, SLOTS, SHOTS, KIND, make, step, busy, throwAt, ignite, boom, lightAll, later, balance, burns };
if (typeof module !== 'undefined' && module.exports) module.exports = root.Burn;
})(typeof globalThis !== 'undefined' ? globalThis : this);
