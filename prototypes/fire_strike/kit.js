/* Fire Strike: the building kit. Everything that can stand on a map, put together from the parts sim.js knows. levels.js uses it.

   at(x, z) starts a build, then it is stacked from the ground up:
     .base(hx, hz, h)                       a stone block.  hx and hz: half the width and depth, h: height
     .room .amber .brick .vault (hx, hz, o) a room of brown wood (burns slowly), orange wood (burns fast), stone (TNT breaks it), steel (only falls)
     .deck .plate (hx, hz)                  a wooden and a steel floor.  { rail: true } with a rail
     .roof .lid (hx, hz, colour, o)         a pointed roof and a flat one.  colour: red, terra, brown, plum, teal, slate.  fast: orange wood, stone: does not burn
     .frame .pier (hx, hz, h, o)            a tower of beams (fast: orange, burns at once) and a brick tower
     .legs(kind, [[x, z], ...], h, deep)    pillars side by side, deep: half their depth.  post (thick, orange, burns at once), pole (thin, brown), col (stone), iron (steel), ice (two hits, or fire next to it).  Then .up(h)
     .tank(x)                               a tub of water.  When it breaks it puts out every fire around it
   o.men: who is in there, a letter each: s spear (stands still), b bow (walks), g knight (his shield takes the first hit), f firefighter (puts out fires near him, one at a time, but not in his own house)
   o.form: hex or round.   o.id: a name for bridges.   o.link: the name of the room next door that a footbridge leads to */
(function (root) {
function at(x, z) {
  const P = []; let y = 0; const put = (type, hx, hz, h, o = {}) => { P.push({ type, x: x + (o.dx || 0), z: z + (o.dz || 0), y, ...o, hx, hz, h, dx: undefined, dz: undefined }); if (!o.stay) y += h; return P; }, room = (type, tall) => (hx, hz, o = {}) => put(type, hx, hz, o.h || tall, o);
  Object.defineProperties(P, Object.fromEntries(Object.entries({
    base: (hx, hz, h = 1) => put('base', hx, hz, h), room: room('room', 1.65), amber: room('amber', 1.65), brick: room('brick', 1.65), vault: room('vault', 1.65), deck: (hx, hz, o) => put('deck', hx, hz, .2, o), plate: (hx, hz, o) => put('plate', hx, hz, .2, o),
    roof: (hx, hz, trim, o = {}) => put('roof', hx, hz, o.h || 1.2, { trim, ...o }), lid: (hx, hz, trim, o = {}) => put('lid', hx, hz, o.h || .24, { trim, ...o }), frame: (hx, hz, h = 1.6, o) => put('frame', hx, hz, h, o), pier: (hx, hz, h = 1.6) => put('pier', hx, hz, h),
    legs: (kind, l, h = 1.4, deep = 0) => { const r = { post: .3, ice: .36, col: .27, iron: .24, pole: .2 }[kind]; for (const [a, b] of l) put(kind, r, deep || r, h, { dx: a, dz: b, stay: true }); return P; }, up: h => { y += h; return P; }, tank: (a = 0, o = {}) => put('tank', .74, .74, 1.05, { dx: a, stay: true, ...o }),
  }).map(([k, value]) => [k, { value }]))); return P;
}
const FOUR = (a, b) => [[-a, -b], [a, -b], [-a, b], [a, b]], OVAL = (a, b, n = 44) => Array.from({ length: n }, (_, i) => [Math.sin(i / n * Math.PI * 2) * a, -Math.cos(i / n * Math.PI * 2) * b]);
/* mat: brown, orange, stone or steel.   o: above: who is on a second, smaller floor (aboveMat: what it is made of), top 'flat' for a flat roof, trim: its colour, bare: a stone roof on a stone house */
const MAT = { brown: ['room', 'red', 'wallB'], orange: ['amber', 'terra', 'wallA'], stone: ['brick', 'brown', 'stone'], steel: ['vault', 'slate', 'steel'] };
const cap = (P, hx, hz, mat, o = {}, h = 1.1) => { if (o.above) { P.deck(hx + .18, hz + .14); hx = Math.max(.9, hx * .72); hz = Math.max(.82, hz * .86); mat = o.aboveMat || mat; body(P, mat, hx, hz, o.above, { h: 1.55 }); } const [, trim, wall] = MAT[mat], bare = o.bare || mat === 'steel', q = { wall, fast: mat === 'orange', stone: bare, form: o.form }, c = bare ? 'slate' : o.trim || trim; return o.top === 'flat' ? P.lid(hx + .22, hz + .22, c, q) : P.roof(hx + (o.form ? .24 : .32), hz + (o.form ? .24 : .3), c, { ...q, h: o.rh || h }); };
const body = (P, mat, hx, hz, men, o = {}) => P[MAT[mat][0]](hx, hz, { men, h: o.h, form: o.form, id: o.id, link: o.link, load: o.load });
/* One room with a roof */
const house = (x, z, mat, men = 'ss', o = {}) => cap(body(at(x, z), mat, 1, .9, men, o), 1, .9, mat, o);
/* A big one for three or four */
const hall = (x, z, mat, men = 'sss', o = {}) => cap(body(at(x, z), mat, 1.75, 1.1, men, { h: 1.7, ...o }), 1.75, 1.1, mat, o, 1.5);
/* A small room high up. legs: brown or orange beams, or stone */
const legs = (P, kind, hx, hz, h) => kind === 'stone' ? P.pier(hx, hz, h) : h > 2.2 ? P.frame(hx + .06, hz + .06, h / 2, { fast: kind === 'orange' }).deck(hx + .08, hz + .08).frame(hx - .06, hz - .04, h / 2, { fast: kind === 'orange' }) : P.frame(hx, hz, h, { fast: kind === 'orange' });
const tower = (x, z, leg, mat, men = 's', o = {}) => cap(body(legs(at(x, z), leg, .98, .9, o.up || 1.7), mat, .92, .85, men, { h: 1.6, ...o }), .92, .85, mat, o, 1);
/* Round, and two round ones joined by a footbridge, x is the middle */
const hut = (x, z, mat, men = 'ss', o = {}) => cap(body(at(x, z), mat, 1.05, 1.05, men, { ...o, form: 'round' }), 1.05, 1.05, mat, { ...o, form: 'round' }, 1.25);
let pairs = 0; const twins = (x, z, mat, a = 'ss', b = 'ss', o = {}) => { const id = 'twin' + ++pairs; return [hut(x - 1.85, z, mat, a, { ...o, id, link: id + 'b' }), hut(x + 1.85, z, mat, b, { ...o, id: id + 'b' })]; };
/* Six sides, on the ground and on a tower */
const SIX = .866, pavilion = (x, z, mat, men = 'sss', o = {}) => cap(body(at(x, z), mat, 1.4, 1.4 * SIX, men, { ...o, form: 'hex' }), 1.4, 1.4 * SIX, mat, { ...o, form: 'hex' }, 1.35);
const lookout = (x, z, leg, mat, men = 'ss', o = {}) => cap(body(legs(at(x, z), leg, 1.1, 1, o.up || 1.7), mat, 1.18, 1.18 * SIX, men, { ...o, form: 'hex' }), 1.18, 1.18 * SIX, mat, { ...o, form: 'hex' }, 1.15);
/* A big house up in the air, on beams or on two blocks of ice */
const keep = (x, z, leg, mat, men = 'sss', o = {}) => cap(body(legs(at(x, z).base(1.7, 1.15, o.foot || .7), leg, 1.5, 1, o.up || 1.3), mat, 1.7, 1.05, men, { h: 1.65, ...o }), 1.7, 1.05, mat, o, 1.4), icy = (x, z, mat, men = 'sss', o = {}) => cap(body(at(x, z).base(1.75, .72, .35).legs('ice', [[-1.15, 0], [1.15, 0]], o.up || 1.4, .5).up(o.up || 1.4), mat, 1.7, 1.05, men, { h: 1.65, ...o }), 1.7, 1.05, mat, o, 1.4);
/* Two rooms, one on top of the other, on beams. The higher it is, the harder it comes down. low, men: who is in the lower and the upper room */
const high = (x, z, leg, mat, low = 'ss', men = 'ss', o = {}) => cap(body(body(legs(at(x, z).base(1.65, 1.1, o.foot || .4), leg, 1.4, 1, o.up || 1.4), mat, 1.6, 1.05, low, { h: 1.65 }).deck(1.8, 1.2), o.mat || mat, 1.15, .95, men, { h: 1.6 }), 1.15, .95, o.mat || mat, o, 1.2);
/* On two separate legs, left and right: take one away and the house falls to that side. two: the kind of each. Something to fall on should stand 3 to 4 to the side */
const split = (x, z, two, mat, men = 'ss', o = {}) => cap(body(two.reduce((P, k, i) => P.legs(k, [[i ? .82 : -.82, 0]], o.up || 1.35, .5), at(x, z)).up(o.up || 1.35), mat, 1.15, .85, men, o), 1.15, .85, mat, o, 1.15);
/* On a block of ice, and on a thick orange post */
const onIce = (x, z, mat, men = 'ss', o = {}) => cap(body(at(x, z).base(.85, .85, .55).legs('ice', [[0, .1]], o.up || .95).up(o.up || .95), mat, 1, .9, men, o), 1, .9, mat, o), onPost = (x, z, mat, men = 'ss', o = {}) => cap(body(at(x, z).base(.85, .85, .55).legs('post', [[0, .1]], o.up || 1.15).up(o.up || 1.15), mat, 1, .9, men, o), 1, .9, mat, o);
/* On the edge of a layer: the front stands on an orange post. Burn that and it falls forward, on what is below the edge */
const drop = (x, z, mat = 'brown', men = 'ss', o = {}) => cap(body(at(x, z).legs('post', [[0, .58]], 1.25).legs('col', [[-.6, -.52], [.6, -.52]], 1.25).up(1.25).deck(1.12, .94), mat, 1, .82, men, o), 1, .82, mat, o, 1);
/* An open floor on beams, for archers */
const stand = (x, z, leg = 'brown', men = 'bs', h = 1.1) => at(x, z).frame(1.05, .9, h, { fast: leg === 'orange' }).deck(1.2, 1.05, { rail: true, men });
/* Water on top of a house, and on a tower of its own */
const tankHouse = (x, z, mat, men = 'ss', o = {}) => body(at(x, z), mat, 1, .92, men, o).deck(1.14, 1.06).tank(0), tankTower = (x, z, leg = 'brown', h = 1.4) => at(x, z).frame(.9, .85, h, { fast: leg === 'orange' }).deck(1, .95).tank(0);
/* Houses wall to wall, x is the middle. They burn one after another */
const row = (x, z, mat, men, trims, o = {}) => men.map((m, i) => { const P = body(at(x + (i - (men.length - 1) / 2) * 2.1, z), mat, .95, .88, m); if (o.above && o.above[i]) { P.deck(1, .98); body(P, mat, .88, .84, o.above[i], { h: 1.55 }); } const c = trims ? trims[i % trims.length] : MAT[mat][1], q = { wall: MAT[mat][2], fast: mat === 'orange' }; return o.top === 'flat' ? P.lid(1.02, 1.08, c, q) : P.roof(1.03, 1.16, c, { ...q, h: 1.05 }); });
/* A steel room on a wooden house: burn what is below and it comes down */
const heavy = (x, z, men = 'ss', mat = 'brown', low = '') => body(at(x, z), mat, 1.02, .92, low).vault(.98, .88, { men, h: 1.6 }).plate(1.12, 1.02);
root.STRIKE_KIT = { at, FOUR, OVAL, house, hall, tower, hut, twins, pavilion, lookout, keep, icy, split, high, onIce, onPost, drop, stand, tankHouse, tankTower, row, heavy }; if (typeof module !== 'undefined' && module.exports) module.exports = root.STRIKE_KIT;
})(typeof globalThis !== 'undefined' ? globalThis : this);
