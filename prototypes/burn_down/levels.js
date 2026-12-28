/* The levels. x goes right, z comes towards you, 0, 0 is the middle of the island. A build is stacked from the ground up:

   at(x, z)                      start a build
   .base .room .brick (hx, hz)   stone block, wooden room, stone room. hx and hz: half the width and depth. n: ninjas, trim: roof edge colour, h: height
   .deck(hx, hz)  .roof(hx, hz)  thin floor, roof
   .legs(kind, [[x, z], ...])    pillars side by side. kind: straw (the weak spot, burns through at once), pole (slow), col (stone)
   .go(x, y)                     carry on somewhere else, x from the middle of the build
   .hang(x, len, hx, n)          a cage on a rope under the last part that is not a cage
   load: 'b' powder barrel, 'f' fireworks.  id: a name for bridges

   Stone never burns, so stone rooms only come down when what holds them does.
   props     [kind, x, z]   barrel, works (fireworks), hay, tree. All of them burn
   m         matches
   Run tools/check_levels.js after changing anything here. */
(function (root) {
function at(x, z) {
  const P = []; let y = 0, dx = 0; const put = (type, hx, hz, h, o = {}) => { P.push({ type, x: x + dx + (o.dx || 0), z: z + (o.dz || 0), y, hx, hz, h, ...o, dx: undefined, dz: undefined }); if (!o.stay) y += h; return P; };
  Object.defineProperties(P, Object.fromEntries(Object.entries({
    base: (hx, hz, h = 1) => put('base', hx, hz, h), room: (hx, hz, o = {}) => put('room', hx, hz, o.h || 1.5, o), brick: (hx, hz, o = {}) => put('brick', hx, hz, o.h || 1.6, o),
    deck: (hx, hz, o = {}) => put('deck', hx, hz, .2, o), roof: (hx, hz, trim, o = {}) => put('roof', hx, hz, o.h || 1.2, { trim, ...o }),
    legs: (kind, l, h = 1.4) => { const r = kind === 'straw' ? .3 : kind === 'col' ? .27 : .2; for (const [a, b] of l) put(kind, r, r, h, { dx: a, dz: b, stay: true }); return P; }, up: h => { y += h; return P; },
    go: (a, b) => { dx = a; y = b; return P; }, hang: (a, len, hx, n) => { const u = P.filter(p => p.type !== 'rope' && p.type !== 'cage').pop(), y0 = y, d0 = dx; dx = a; y = u.y - len; put('rope', .12, .12, len, { stay: true }); y -= 1.2; put('cage', hx, hx, 1.2, { n, stay: true }); y = y0; dx = d0; return P; },
  }).map(([k, value]) => [k, { value }]))); return P;
}
const FOUR = (a, b) => [[-a, -b], [a, -b], [-a, b], [a, b]];
const LEVELS = [
  { name: 'Weak spot', m: 2, isle: 6, tip: 'Burn the straw pillar',
    builds: [at(0, 0).room(1.35, 1.2, {}).room(1, .9, {}).deck(1.05, .95).legs('straw', [[0, 0]], 2).up(2).deck(1.6, 1.2).brick(1.5, 1.1, { n: 4 }).roof(1.9, 1.5, 'red', { h: 1.4 })],
    props: [['tree', -4, -2], ['tree', 4, -1.4], ['hay', 3.4, 2.4]] },
  { name: 'Stilts', m: 3, isle: 7.4, tip: 'It falls where the pillars are gone',
    builds: [
      at(1, -.4).legs('straw', [[-2.3, .8], [-2.3, -.8]], 2.2).legs('col', [[.9, .8], [.9, -.8], [2.4, .8], [2.4, -.8]], 2.2).up(2.2).deck(2.9, 1.3).brick(2.7, 1.1, { n: 4 }).brick(1.6, 1, { n: 2 }).roof(2, 1.4, 'teal', { h: 1.3 }),
      at(-4.1, -.4).base(.9, .9, .7).legs('straw', [[0, 0]], .9).up(.9).brick(.85, .85, { n: 1 }).brick(.8, .8, { n: 1 }).roof(1.15, 1.15, 'red')],
    props: [['hay', 1.6, 3.4], ['tree', -5.6, -3.2], ['tree', 5.6, 1.6], ['tree', 1.4, -4.4]] },
  { name: 'The gate', m: 3, isle: 7.8, tip: 'Barrels go boom',
    builds: [
      at(0, -1.6).go(-2.7, 0).room(1, 1, { trim: 'plum' }).room(.9, .9, { n: 1, trim: 'plum' }).legs('straw', [[0, .3]], 1.7).go(2.7, 0).base(1, 1, 1.5).room(.9, .9, { n: 1, trim: 'plum' }).legs('straw', [[0, .3]], 1.7).go(0, 4.7).deck(3.5, 1).brick(3.3, .9, { n: 5 }).go(0, 6.5).room(1.4, .95, { n: 2, trim: 'plum' }).roof(1.8, 1.4, 'plum', { h: 1.3 }),
      at(-3.6, 3).base(.8, .8, .5).legs('pole', FOUR(.55, .55), 1.2).up(1.2).deck(.95, .95).room(.85, .85, { n: 2, h: 1.3 }),
      at(3.6, 3).room(.85, .85, {}).room(.85, .85, { n: 2, trim: 'teal' }).roof(1.1, 1.1, 'teal')],
    props: [['barrel', 0, -1.4], ['barrel', 1.3, 3.2], ['tree', -6, -.6], ['tree', 6.2, -.4], ['tree', 0, -5.6]] },
  { name: 'Hanging about', m: 3, isle: 8, tip: 'Ropes burn too',
    builds: [
      at(0, -2.8).base(1.3, 1.1, 1.2).brick(.95, .95).legs('straw', [[0, 0]], 1.8).up(1.8).room(.9, .9, { n: 1 }).deck(4.3, .7, {}).hang(-3.7, 1.5, .7, 2).hang(3.7, 2.1, .7, 2).room(.9, .8, { n: 1, h: 1.3 }).roof(1.3, 1.2, 'plum'),
      at(-3.3, 2.4).legs('straw', [[-.9, 0]], 1.9).legs('col', [[.6, .6], [.6, -.6]], 1.9).up(1.9).deck(1.5, 1.1).brick(1.3, .95, { n: 3 }).roof(1.6, 1.25, 'teal'),
      at(3.3, 2.6).base(1.1, .9, .8).room(1, .9, { n: 1, trim: 'red' }).room(.95, .85, { load: 'b', trim: 'red' }).brick(.9, .8, { n: 2 }).roof(1.2, 1.1, 'red')],
    props: [['hay', .6, 1.8], ['tree', -6.2, -.6], ['tree', 6.4, .2], ['tree', -5.4, 5]], guys: [[1.7, .6]] },
  { name: 'Ninja castle', m: 5, isle: 9, tip: 'Find what holds it up',
    builds: [
      at(0, -3.4).base(2.3, 1.7, 1.2).legs('straw', [[-1.7, 1.1], [-1.7, -1.1]], 2.2).legs('col', [[.7, 1.1], [.7, -1.1], [1.8, 1.1], [1.8, -1.1]], 2.2).up(2.2).deck(2.4, 1.7).brick(2.2, 1.5, { n: 4 }).deck(2.2, 1.5).legs('straw', [[0, .3]], 1.6).up(1.6).deck(1.5, 1.2).brick(1.4, 1.1, { n: 3 }).roof(1.8, 1.5, 'plum', { h: 1.5 }),
      at(-4.9, -1).base(.9, .9, 1.4).room(.85, .85, { n: 1, trim: 'red', id: 'a' }).legs('straw', [[0, 0]], 1.5).up(1.5).brick(1.05, .95, { n: 2 }).roof(1.4, 1.25, 'red'),
      at(4.9, -1).room(.9, .9, { trim: 'teal' }).room(.9, .9, { load: 'f', trim: 'teal' }).room(.85, .85, { n: 1, trim: 'teal' }).brick(.85, .85, { n: 1 }).roof(1.2, 1.2, 'teal'),
      at(-2.9, 3.6).legs('straw', [[1.1, 0]], 1.6).legs('col', [[-.5, .6], [-.5, -.6]], 1.6).up(1.6).deck(1.6, 1).brick(1.4, .9, { n: 3 }).roof(1.7, 1.2, 'teal', { turn: true }),
      at(2.9, 3.6).room(.9, .9, {}).room(.9, .9, { n: 1 }).deck(1.2, 1.1, { rail: true, n: 2 })],
    props: [['barrel', -4.7, 1.6], ['works', .2, .6], ['hay', 1.2, 5.6], ['tree', -7.4, 1.2], ['tree', 7.4, 1], ['tree', 6.4, 4.6], ['tree', -6.2, 5]], guys: [[-1.2, .4], [1.5, .4], [0, 2]] },
];
root.BURN_LEVELS = LEVELS; if (typeof module !== 'undefined' && module.exports) module.exports = LEVELS;
})(typeof globalThis !== 'undefined' ? globalThis : this);
