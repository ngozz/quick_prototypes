/* The levels. x goes right, z comes towards you, 0, 0 is the middle of the island. A build is stacked from the ground up:

   at(x, z)                      start a build
   .base .room .brick (hx, hz)   stone block, wooden room, stone room. hx and hz: half the width and depth. n: ninjas, trim: roof edge colour, h: height
   .deck(hx, hz)  .roof(hx, hz)  thin floor, roof (turn: true, the ridge goes from left to right)
   .legs(kind, [[x, z], ...])    pillars side by side. kind: straw (the weak spot, burns through at once), pole (slow), col (stone), ice (melts: two fireballs, or a fire next to it)
   .wall(x, z, hx, hz, h)        a stone wall next to the pillars, to hide them or hold one side up
   .go(x, y)                     carry on somewhere else, x from the middle of the build
   .hang(x, len, hx, n)          a cage on a rope under the last part that is not a cage
   .tank(x)                      a water tank. When it breaks it puts out every fire around it
   load: 'b' powder barrel, 'f' fireworks.  id: a name for bridges

   The camera frames whatever is here for an upright phone (game.js, frameUp): keep a level narrow (about 4 each way), deep and tall.
   pitch: how far the camera looks down, if not .4

   Stone never burns, so stone rooms only come down when what holds them does.
   props     [kind, x, z]   barrel, works (fireworks), hay, tree. All of them burn
   balloons  { r, y, v, a, n, x, z }   fly in a circle: how wide, how high, how fast, where on it they start, ninjas, and its middle
   stages    several islands one after the other, each written like a level. The fireballs in m are for all of them
   par       fireballs for three stars, 1 if left out
   m         how many fireballs
   Run tools/check_levels.js after changing anything here. */
(function (root) {
function at(x, z) {
  const P = []; let y = 0, dx = 0; const put = (type, hx, hz, h, o = {}) => { P.push({ type, x: x + dx + (o.dx || 0), z: z + (o.dz || 0), y, hx, hz, h, ...o, dx: undefined, dz: undefined }); if (!o.stay) y += h; return P; };
  Object.defineProperties(P, Object.fromEntries(Object.entries({
    base: (hx, hz, h = 1) => put('base', hx, hz, h), room: (hx, hz, o = {}) => put('room', hx, hz, o.h || 1.5, o), brick: (hx, hz, o = {}) => put('brick', hx, hz, o.h || 1.6, o),
    deck: (hx, hz, o = {}) => put('deck', hx, hz, .2, o), roof: (hx, hz, trim, o = {}) => put('roof', hx, hz, o.h || 1.2, { trim, ...o }),
    legs: (kind, l, h = 1.4) => { const r = kind === 'straw' ? .3 : kind === 'ice' ? .33 : kind === 'col' ? .27 : .2; for (const [a, b] of l) put(kind, r, r, h, { dx: a, dz: b, stay: true }); return P; }, up: h => { y += h; return P; }, tank: (a = 0, o = {}) => put('tank', .62, .62, 1.15, { dx: a, stay: true, ...o }), wall: (a, b, hx, hz, h) => put('base', hx, hz, h, { dx: a, dz: b, stay: true }),
    go: (a, b) => { dx = a; y = b; return P; }, hang: (a, len, hx, n) => { const u = P.filter(p => p.type !== 'rope' && p.type !== 'cage').pop(), y0 = y, d0 = dx; dx = a; y = u.y - len; put('rope', .12, .12, len, { stay: true }); y -= 1.2; put('cage', hx, hx, 1.2, { n, stay: true }); y = y0; dx = d0; return P; },
  }).map(([k, value]) => [k, { value }]))); return P;
}
const FOUR = (a, b) => [[-a, -b], [a, -b], [-a, b], [a, b]];
// small buildings for the long levels
const hut = (x, z, trim, n = 2, kind = 'straw') => at(x, z).base(.9, .9, .8).legs(kind, [[0, 0]], 1.3).up(1.3).deck(1.1, 1).brick(1, .9, { n }).roof(1.35, 1.2, trim);
const tower = (x, z, trim, n = 2, id, o = {}) => at(x, z).base(.9, .9, .8).room(.88, .85, { n: 1, trim, id, ...o }).brick(.85, .82, { n }).roof(1.2, 1.15, trim);
const stilts = (x, z, trim, side = 1, n = 3, kind = 'straw') => at(x, z).legs(kind, [[.85 * side, 0]], 1.5).legs('col', [[-.65 * side, .55], [-.65 * side, -.55]], 1.5).up(1.5).deck(1.45, 1).brick(1.3, .88, { n }).roof(1.6, 1.15, trim, { h: 1.1 });
const post = (x, z, n = 2) => at(x, z).legs('pole', FOUR(.6, .6), 1.2).up(1.2).deck(1.05, 1, { rail: true, n });
const LEVELS = [
  { name: 'Weak spot', m: 2, isle: 5, tip: 'Burn the straw pillar',
    builds: [at(0, 0).room(1.35, 1.2, {}).room(1, .9, {}).deck(1.05, .95).legs('straw', [[0, 0]], 2).up(2).deck(1.6, 1.2).brick(1.5, 1.1, { n: 4 }).roof(1.9, 1.5, 'red', { h: 1.4 })],
    props: [['tree', -2.9, -1.7], ['tree', 2.9, -1.3], ['hay', 2.1, 2.2], ['tree', -2.7, 2]] },
  { name: 'Stilts', m: 3, isle: 6, tip: 'It falls where the pillars are gone',
    builds: [
      at(.1, -1.5).legs('straw', [[-2.1, .8], [-2.1, -.8]], 2.2).legs('col', [[.8, .8], [.8, -.8], [2.2, .8], [2.2, -.8]], 2.2).up(2.2).deck(2.7, 1.3).brick(2.5, 1.1, { n: 4 }).deck(1.8, 1.1).brick(1.5, 1, { n: 2 }).roof(1.9, 1.4, 'teal', { h: 1.4 }),
      at(2, 3.4).base(.95, .95, .4).wall(0, .68, .85, .22, 1.2).legs('straw', [[0, -.55]], 1.2).up(1.2).deck(1, .95).brick(.9, .85, { n: 2 }).roof(1.25, 1.2, 'red')],
    props: [['hay', .4, 3.3], ['tree', -3.9, .8], ['tree', 4.1, .6], ['tree', -3.4, -3.4], ['tree', -3.2, 3.9]] },
  { name: 'The gate', m: 3, isle: 6.4, tip: 'Barrels go boom',
    builds: [
      at(0, -1.7).go(-2.4, 0).room(1, 1, { trim: 'plum' }).room(.9, .9, { n: 1, trim: 'plum' }).legs('straw', [[0, .3]], 1.7).go(2.4, 0).base(1, 1, 1.5).room(.9, .9, { n: 1, trim: 'plum' }).legs('straw', [[0, .3]], 1.7).go(0, 4.7).deck(3.2, 1).brick(3, .9, { n: 5 }).deck(1.8, .95).room(1.4, .9, { n: 2 }).roof(1.8, 1.4, 'plum', { h: 1.4 }),
      at(-2.3, 3.2).base(.8, .8, .3).legs('pole', FOUR(.55, .55), 1.2).up(1.2).deck(.95, .95).room(.85, .85, { n: 2 }).roof(1.15, 1.1, 'red', { h: 1 }),
      at(2.3, 3.2).room(.85, .85, {}).room(.85, .85, { n: 2 }).roof(1.1, 1.1, 'teal')],
    props: [['barrel', 0, -1.4], ['barrel', .7, 2.8], ['tree', -4.6, .7], ['tree', 4.7, .6], ['tree', 4, -4]] },
  { name: 'Hanging about', m: 3, isle: 6.8, tip: 'Ropes burn too',
    builds: [
      at(0, -2.8).base(1.3, 1.1, 1.2).brick(.95, .95).legs('straw', [[0, 0]], 1.8).up(1.8).room(.9, .9, { n: 1 }).deck(3.4, .7, {}).hang(-2.7, 1.5, .7, 2).hang(2.7, 1.6, .7, 2).room(.9, .8, { n: 1, h: 1.3 }).roof(1.3, 1.2, 'plum'),
      at(-2, 2.6).legs('straw', [[.9, 0]], 1.9).legs('col', [[-.6, .6], [-.6, -.6]], 1.9).up(1.9).deck(1.5, 1.1).brick(1.3, .95, { n: 3 }).roof(1.7, 1.25, 'teal'),
      at(2.2, 2.8).base(1.1, .9, .5).room(.95, .85, { n: 1, load: 'b', trim: 'red' }).brick(.9, .8, { n: 2 }).roof(1.2, 1.1, 'red')],
    props: [['hay', -.2, 5], ['tree', -4.8, -.6], ['tree', 4.9, .2], ['tree', -4.6, 3.9]], guys: [[.1, 1.6]] },
  { name: 'Ninja castle', m: 3, isle: 7.4, tip: 'Find what holds it up',
    builds: [
      at(0, -3.8).base(2.3, 1.7, 1.8).legs('straw', [[-1.7, 1.1], [-1.7, -1.1]], 2.2).legs('col', [[.7, 1.1], [.7, -1.1], [1.8, 1.1], [1.8, -1.1]], 2.2).up(2.2).deck(2.4, 1.7).brick(2.2, 1.5, { n: 4 }).deck(2.2, 1.5).legs('straw', [[0, .3]], 1.6).up(1.6).deck(1.5, 1.2).brick(1.4, 1.1, { n: 3 }).roof(1.8, 1.5, 'plum', { h: 1.5 }),
      at(-3.1, .3).base(.9, .9, 1).room(.85, .85, { n: 1, trim: 'red', id: 'a' }).legs('straw', [[0, 0]], 1.5).up(1.5).deck(1.1, 1).brick(1.05, .95, { n: 2 }).roof(1.4, 1.25, 'red'),
      at(3.1, .3).base(.9, .9, 1).room(.9, .9, { load: 'f', trim: 'teal' }).brick(.85, .85, { n: 2 }).roof(1.2, 1.2, 'teal'),
      at(-1.9, 4.6).legs('straw', [[1.1, 0]], 1.4).legs('col', [[-.5, .6], [-.5, -.6]], 1.4).up(1.4).deck(1.6, 1).brick(1.4, .9, { n: 3 }).roof(1.7, 1.2, 'teal', { turn: true, h: 1 }),
      at(2.3, 4.7).room(.9, .9, {}).room(.9, .9, { n: 1 }).deck(1.2, 1.1, { rail: true, n: 2 })],
    props: [['barrel', -3.8, 2.2], ['works', .1, 3.9], ['hay', .2, 6.3], ['tree', -5.6, 1.2], ['tree', 5.6, 1.4], ['tree', 4.6, 4.7], ['tree', -4.8, 4.6]], guys: [[-.6, 1.4], [1.1, 1], [.7, 2.8]] },
  { name: 'Firework night', m: 3, isle: 6.8, tip: 'Twelve rockets, twelve directions',
    builds: [
      at(0, -3.8).base(1.3, 1, 1).legs('straw', [[0, 0]], 1.8).up(1.8).deck(1.9, 1.3).brick(1.7, 1.1, { n: 4 }).roof(2.1, 1.5, 'plum', { h: 1.5 }),
      at(-3.4, -.5).room(.9, .9, { trim: 'red' }).legs('straw', [[0, 0]], 1.4).up(1.4).deck(1.15, 1).brick(1, .9, { n: 2 }).roof(1.4, 1.2, 'red'),
      at(3.4, -.5).base(.95, .95, 1.4).room(.9, .9, { n: 1, trim: 'teal' }).brick(.85, .85, { n: 2 }).roof(1.2, 1.2, 'teal'),
      at(-2.4, 4).legs('pole', FOUR(.65, .65), 1.4).up(1.4).deck(1.1, 1.05).room(.95, .9, { n: 2 }).roof(1.25, 1.2, 'plum', { h: 1 }),
      at(2.4, 4).legs('straw', [[-.9, 0]], 1.6).legs('col', [[.6, .6], [.6, -.6]], 1.6).up(1.6).deck(1.4, 1.05).brick(1.25, .9, { n: 3 }).roof(1.55, 1.2, 'red', { turn: true, h: 1 })],
    props: [['works', 0, .7], ['hay', .1, 5.7], ['tree', -5.4, 1.9], ['tree', 5.5, 2], ['tree', -4.6, -3.6], ['tree', 4.7, -3.5]], guys: [[-1.2, -1.4], [1.4, 2]] },
  { name: 'The long fuse', m: 10, par: 5, isle: 7.7, tip: 'Look on every side',
    builds: [
      at(0, 0).base(1.5, 1.4, 1.6).legs('straw', [[-.8, 0], [.8, 0]], 1.7).up(1.7).deck(1.7, 1.4).brick(1.5, 1.2, { n: 4 }).deck(1.3, 1.1).legs('straw', [[0, 0]], 1.2).up(1.2).deck(1.3, 1.1).brick(1.15, 1, { n: 2 }).roof(1.55, 1.35, 'plum', { h: 1.5 }),
      hut(.2, 5.7, 'red'), tower(3.8, 3.9, 'teal', 2, 'a'), tower(5.1, -.2, 'red', 1, 'b'), stilts(3.8, -4.2, 'plum', 1), hut(-.2, -5.7, 'teal', 3), tower(-3.9, -3.9, 'red', 2, 'c'), tower(-5.1, .2, 'plum', 1, 'd'), stilts(-3.8, 4.1, 'teal', -1)],
    bridges: [['a', 'b'], ['c', 'd']], props: [['barrel', 2.6, .9], ['hay', -2.2, 2.4], ['tree', 2.1, 6.8], ['tree', -1.9, 6.7], ['tree', 6.3, 2.4], ['tree', -6.4, -2.2], ['tree', 2, -6.8], ['tree', -6.4, 2.4]], guys: [[1.5, 2.8], [-2.6, -1.6]] },
  { name: 'Cold feet', m: 4, isle: 6.9, tip: 'Ice melts next to a fire',
    builds: [
      at(0, -2.2).legs('ice', [[-1.4, .8], [1.4, .8], [-1.4, -.8], [1.4, -.8]], 2.1).up(2.1).deck(2.1, 1.4).brick(1.9, 1.2, { n: 4 }).deck(1.6, 1.15).room(1.3, 1, { n: 2, trim: 'red' }).legs('straw', [[0, 0]], 1).up(1).deck(1.25, 1.05).brick(1.1, .95, { n: 2 }).roof(1.5, 1.3, 'red', { h: 1.5 }),
      at(-3.5, 2.3).base(.95, .9, .7).legs('ice', [[0, 0]], 1.5).up(1.5).deck(1.15, 1).brick(1, .9, { n: 2 }).roof(1.35, 1.2, 'plum'),
      at(3.5, 2.3).base(.9, .9, .9).room(.9, .85, { load: 'b', trim: 'teal' }).brick(.85, .85, { n: 2 }).roof(1.2, 1.2, 'teal'),
      at(.2, 4.7).room(.95, .9, {}).deck(1.2, 1.1, { rail: true, n: 2 })],
    props: [['hay', 0, -2.1], ['hay', -2.2, 3.4], ['tree', -5.5, -.8], ['tree', 5.5, -.8], ['tree', -4.3, -4], ['tree', 4.3, -4]], guys: [[1.4, 1.6]] },
  { name: 'Balloon ride', m: 15, par: 7, tip: 'Shoot a balloon over a building', stages: [
    { isle: 6.2, tip: 'Shoot a balloon over a building', builds: [hut(-2.8, 1.6, 'red'), tower(2.9, 1.8, 'teal'), at(0, -2.8).base(1.2, 1, 1).legs('ice', [[0, 0]], 1.6).up(1.6).deck(1.7, 1.2).brick(1.5, 1.05, { n: 3 }).roof(1.9, 1.4, 'plum', { h: 1.4 })],
      balloons: [{ z: .6, r: 2.8, y: 6.1, v: .45, a: .4, n: 2 }], props: [['hay', .2, 3.4], ['tree', -4.8, -1.4], ['tree', 4.9, -1.2], ['tree', -3.4, 4.2]], guys: [[.2, .8]] },
    { isle: 7.2, 
    builds: [
      at(0, -3.6).base(1.3, 1, 1.6).legs('straw', [[0, 0]], 1.8).up(1.8).room(.95, .85, { n: 1 }).deck(3.2, .65).hang(-2.6, 1.5, .65, 2).hang(2.6, 1.9, .65, 1).room(.9, .8, { n: 1, h: 1.3 }).roof(1.3, 1.2, 'teal'),
      at(3, 1.6).room(.95, .9, { n: 1, trim: 'red' }).room(.9, .85, { n: 1, trim: 'red' }).brick(.85, .8, { n: 2 }).roof(1.2, 1.1, 'red'),
      at(-2.6, 2.6).legs('straw', [[.9, 0]], 1.6).legs('col', [[-.7, .6], [-.7, -.6]], 1.6).up(1.6).deck(1.6, 1.1).brick(1.4, .95, { n: 3 }).roof(1.75, 1.3, 'plum')],
    balloons: [{ z: 1.3, r: 2.9, y: 6.3, v: .4, a: 1.2, n: 2 }, { z: 1.3, r: 2.9, y: 7.2, v: .4, a: 4.34, n: 2 }],
    props: [['barrel', .6, 1.4], ['hay', .4, 4.2], ['tree', 5.6, -.6], ['tree', -5.6, -.8], ['tree', 4.6, 4.4], ['tree', -4.6, -4]], guys: [[-.9, .6]] },
    { isle: 7.4, builds: [stilts(-3.3, 3.4, 'teal', 1), hut(3.4, 3.4, 'plum', 2, 'ice'), tower(-3.9, -1.6, 'red'), hut(3.9, -1.6, 'teal'), at(0, -4.2).base(1.6, 1.3, 1.4).legs('straw', [[-1, 0], [1, 0]], 1.8).up(1.8).deck(2, 1.4).brick(1.8, 1.2, { n: 4 }).room(1.2, 1, { n: 2, trim: 'red' }).roof(1.6, 1.4, 'red', { h: 1.5 })],
      balloons: [{ z: 1, r: 3.4, y: 6.3, v: .5, a: 0, n: 2 }, { z: 1, r: 3.4, y: 7, v: .5, a: 2.09, n: 2 }, { z: 1, r: 3.4, y: 6.6, v: .5, a: 4.19, n: 2 }], props: [['works', 0, .9], ['tree', 5.8, .8], ['tree', -5.9, 1], ['tree', 4.6, -4.6], ['tree', -4.4, -4.8]] }] },
  { name: 'Fire festival', m: 15, par: 7, tip: 'Water puts the fire out', stages: [
    { isle: 6.4, tip: 'Water puts the fire out', builds: [
        at(0, -2.6).base(1.6, 1.2, 1).room(1.4, 1.05, { n: 2, trim: 'red' }).deck(1.7, 1.2).tank(-1).tank(1).go(0, 3.85).brick(1.5, 1.05, { n: 3 }).roof(1.9, 1.4, 'red', { h: 1.4 }),
        stilts(-3, 2.6, 'teal', 1), at(3, 2.4).base(.95, .95, .8).room(.9, .85, { n: 1, trim: 'plum' }).room(.88, .82, { n: 1, trim: 'plum' }).deck(1, .95).tank(0)],
      props: [['hay', .1, 3], ['tree', -5, -.9], ['tree', 5, -.9], ['tree', 4.4, 4.4]], guys: [[-.4, .8], [.8, 1.2]] },
    { isle: 7.2, tip: 'Mind the ice', builds: [
        hut(-3.6, 2.6, 'red', 2, 'ice'), hut(3.6, 2.6, 'teal', 2, 'ice'), post(0, 4.6), tower(-3.8, -2, 'plum', 2, 'p'), tower(3.8, -2, 'plum', 2, 'q'),
        at(0, -3.9).base(1.2, 1.1, .8).room(1.1, 1, { n: 1, trim: 'teal', id: 'r' }).legs('ice', [[-.6, 0], [.6, 0]], 1.5).up(1.5).deck(1.6, 1.2).brick(1.4, 1.05, { n: 3 }).roof(1.8, 1.4, 'teal', { h: 1.4 })],
      bridges: [['p', 'r'], ['r', 'q']], balloons: [{ z: .8, r: 3, y: 6.2, v: -.42, a: 1, n: 2 }], props: [['works', 0, .8], ['tree', -5.6, .6], ['tree', 5.6, .6], ['tree', -2.4, 5.9]] },
    { isle: 8, tip: 'The big one',
    builds: [
      at(0, -4.2).base(2.3, 1.7, 1.8).legs('straw', [[-1.6, 1], [1.6, 1]], 2).legs('ice', [[-1.6, -1], [1.6, -1]], 2).up(2).deck(2.5, 1.7).brick(2.3, 1.5, { n: 4 }).deck(2.2, 1.45).legs('straw', [[0, .2]], 1.6).up(1.6).deck(1.6, 1.2).brick(1.45, 1.1, { n: 3 }).roof(1.85, 1.5, 'plum', { h: 1.6 }),
      at(0, 2.2).go(-2.3, 0).base(.95, .9, 1).room(.9, .85, { n: 1, trim: 'red' }).legs('straw', [[0, 0]], 1.2).go(2.3, 0).base(.95, .9, 1).room(.9, .85, { n: 1, trim: 'red' }).legs('straw', [[0, 0]], 1.2).go(0, 3.7).deck(3.2, .95).brick(3, .85, { n: 5 }).deck(3.1, .9).tank(-1.7).tank(1.7).room(.9, .8, { n: 1, h: 1.3 }).roof(1.25, 1.1, 'red', { h: 1 }),
      at(-4.7, -1.2).base(.9, .9, 1.4).room(.9, .85, { load: 'f', trim: 'teal' }).brick(.85, .85, { n: 2 }).roof(1.2, 1.2, 'teal'),
      at(4.7, -1.2).base(.9, .9, 1.4).legs('ice', [[0, 0]], 1.5).up(1.5).deck(1.1, 1).brick(1, .9, { n: 2 }).roof(1.35, 1.2, 'teal'),
      at(-2.5, 6).legs('pole', FOUR(.6, .6), 1.1).up(1.1).deck(1.05, 1, { rail: true, n: 2 }),
      at(2.5, 6).room(.9, .85, { n: 1 }).deck(1.1, 1, { rail: true, n: 2 })],
    balloons: [{ z: 2, r: 3.6, y: 8.7, v: .36, a: .9, n: 2 }],
    props: [['works', 0, -.6], ['barrel', 0, 2.4], ['hay', 0, 6.4], ['tree', -6.3, 2.4], ['tree', 6.3, 2.4], ['tree', -5.4, -4.9], ['tree', 5.4, -4.9]], guys: [[-1.6, -.9], [1.6, -.9]] }] },
];
root.BURN_LEVELS = LEVELS; if (typeof module !== 'undefined' && module.exports) module.exports = LEVELS;
})(typeof globalThis !== 'undefined' ? globalThis : this);
