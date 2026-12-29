/* Fire Strike: the levels. x goes right, z comes towards the player, 0, 0 is the middle of the map. A build is stacked from the ground up:

   at(x, z)                         start a build
   .base .brick (hx, hz)            concrete block, concrete room. Never burn, TNT breaks them.  hx and hz: half the width and depth
   .room .deck .roof (hx, hz)       wooden room, floor, roof. Burn slowly.  roof(hx, hz, colour, { turn: true }): the ridge goes from left to right. Colour 'straw': a straw roof, burns fast
   .barn(hx, hz)                    straw room. Burns fast and sets fire to what stands near
   .vault .plate (hx, hz)           steel room, steel floor. Nothing breaks them, they only fall
   .legs(kind, [[x, z], ...], h)    pillars side by side. kind: straw (burns through at once), pole (wood, slow), col (concrete), iron (steel), ice (melts: two hits, or a fire next to it)
   .wall(x, z, hx, hz, h)           a concrete wall next to the pillars
   .go(x, y)                        carry on somewhere else, x from the middle of the build
   .hang(x, len, hx, men)           a cage on a rope under the last part that is not a cage
   .tank(x)                         a water tank. When it breaks it puts out every fire around it
   men: who is in there, one letter each: s spear (stands still), b bow (walks), g gold (his shield takes the first hit), f firefighter (puts out fires near him)
   load: 'b' TNT, 'g' gas can, 'f' fireworks.  id: a name for bridges.  trim: roof edge colour.  h: height

   isle      the shape of the map, see land.js: a number (round), { box: [hx, hz] }, { sides, r }, { poly }, with a hole, or a list
   guys      [x, z, letter, x2, z2]   on the ground, a walker goes to x2, z2 and back
   paras     { r, y, v, a, x, z, flat }   paratroopers: how wide they circle, how high, how fast, where they start, the middle
   props     [kind, x, z]   tnt, gas, works (fireworks), hay, tree. All of them burn
   m         how many shots.   par: shots for three stars, 1 if left out.   pitch: how far the camera looks down, if not .62
   The camera never turns and always shows the whole map on an upright phone: everything that matters must be visible from the front.
   Run tools/check_levels.js after changing anything here. */
(function (root) {
function at(x, z) {
  const P = []; let y = 0, dx = 0; const put = (type, hx, hz, h, o = {}) => { P.push({ type, x: x + dx + (o.dx || 0), z: z + (o.dz || 0), y, hx, hz, h, ...o, dx: undefined, dz: undefined }); if (!o.stay) y += h; return P; };
  Object.defineProperties(P, Object.fromEntries(Object.entries({
    base: (hx, hz, h = 1) => put('base', hx, hz, h), room: (hx, hz, o = {}) => put('room', hx, hz, o.h || 1.5, o), brick: (hx, hz, o = {}) => put('brick', hx, hz, o.h || 1.6, o),
    barn: (hx, hz, o = {}) => put('barn', hx, hz, o.h || 1.5, o), vault: (hx, hz, o = {}) => put('vault', hx, hz, o.h || 1.6, o), deck: (hx, hz, o = {}) => put('deck', hx, hz, .2, o), plate: (hx, hz, o = {}) => put('plate', hx, hz, .2, o), roof: (hx, hz, trim, o = {}) => put('roof', hx, hz, o.h || 1.2, { trim, ...o }),
    legs: (kind, l, h = 1.4) => { const r = kind === 'straw' ? .3 : kind === 'ice' ? .33 : kind === 'col' ? .27 : kind === 'iron' ? .24 : .2; for (const [a, b] of l) put(kind, r, r, h, { dx: a, dz: b, stay: true }); return P; }, up: h => { y += h; return P; }, tank: (a = 0, o = {}) => put('tank', .62, .62, 1.15, { dx: a, stay: true, ...o }), wall: (a, b, hx, hz, h) => put('base', hx, hz, h, { dx: a, dz: b, stay: true }),
    go: (a, b) => { dx = a; y = b; return P; }, hang: (a, len, hx, men) => { const u = P.filter(p => p.type !== 'rope' && p.type !== 'cage').pop(), y0 = y, d0 = dx; dx = a; y = u.y - len; put('rope', .12, .12, len, { stay: true }); y -= 1.2; put('cage', hx, hx, 1.2, { men, stay: true }); y = y0; dx = d0; return P; },
  }).map(([k, value]) => [k, { value }]))); return P;
}
const FOUR = (a, b) => [[-a, -b], [a, -b], [-a, b], [a, b]];
/* Small buildings used again and again. All have their weak spot in front */
const hut = (x, z, trim, men = 'ss', kind = 'straw') => at(x, z).base(.9, .9, .7).legs(kind, [[0, .2]], 1.3).up(1.3).deck(1.1, 1).brick(1, .9, { men }).roof(1.35, 1.2, trim);
const barn = (x, z, men = 's', o = {}) => at(x, z).barn(.85, .8, { men, ...o }).roof(1.1, 1.05, 'straw', { h: .95 });
const cabin = (x, z, trim, men = 's', o = {}) => at(x, z).room(.9, .85, { men, ...o }).roof(1.2, 1.15, trim, { h: 1.05 });
const tower = (x, z, trim, a = 's', b = 'ss', o = {}) => at(x, z).room(.95, .9, { men: a, trim, ...o }).room(.88, .84, { men: b }).roof(1.2, 1.15, trim);
const stilts = (x, z, trim, side = 1, men = 'sss', kind = 'straw') => at(x, z).legs(kind, [[.85 * side, .3]], 1.5).legs('col', [[-.65 * side, .55], [-.65 * side, -.55]], 1.5).up(1.5).deck(1.45, 1).brick(1.3, .88, { men }).roof(1.6, 1.15, trim, { h: 1.1 });
const post = (x, z, men = 'ss', h = 1.2) => at(x, z).legs('pole', FOUR(.65, .6), h).up(h).deck(1.1, 1, { rail: true, men });
const bunker = (x, z, men = 'ss', o = {}) => at(x, z).brick(1.05, .95, { men, ...o }).deck(1.15, 1.05);
const LEVELS = [
  { name: 'First strike', m: 2, isle: 5, tip: 'Tap the straw pillar',
    builds: [at(0, -.4).base(1.5, 1.2, 1).legs('straw', [[0, .2]], 1.9).up(1.9).deck(1.6, 1.2).brick(1.5, 1.1, { men: 'ssss' }).roof(1.9, 1.5, 'red', { h: 1.4 })],
    props: [['tree', -3, -1.6], ['tree', 3, -1.4], ['hay', 2.4, 1.6], ['tree', -2.8, 1.8]] },
  { name: 'Straw village', m: 2, isle: { box: [5.4, 5.2], round: 1.4 }, tip: 'Straw burns fast and spreads',
    builds: [barn(-3.2, -2.4), barn(0, -2.9, 'ss'), barn(3.2, -2.4), barn(-3, .9, 'b'), barn(2.9, 1, 's'), post(.1, 2.6, 'b', 1)],
    props: [['hay', -1.5, -1.1], ['hay', -1.45, 2.2], ['tree', -4.4, 3.6], ['tree', 4.4, 3.5]], guys: [[-1.6, 3.9, 'b', 1.8, 3.9]] },
  { name: 'Timber', m: 3, isle: { sides: 6, r: 6.6 }, tip: 'Wood burns slowly. Give it time',
    builds: [
      at(0, -2.8).room(1.5, 1.1, { trim: 'teal', men: 'ss' }).room(1.3, 1, { men: 'sb', trim: 'teal' }).roof(1.7, 1.35, 'teal', { h: 1.3 }),
      tower(-3.1, .4, 'red', 's', 's'), tower(3.1, .4, 'red', 's', 's'), post(0, 2.6, 'bs')],
    props: [['hay', -1.45, -.8], ['hay', 1.45, -.8], ['hay', 1.5, 2.2], ['tree', -4.4, -2.6], ['tree', 4.4, -2.6], ['tree', -2.6, 3.8]] },
  { name: 'Big bang', m: 3, isle: { box: [6, 5.8], round: 1 }, tip: 'TNT breaks concrete',
    builds: [
      at(0, -3).brick(1.6, 1.2, { men: 'sss' }).deck(1.7, 1.3).brick(1.4, 1.05, { men: 'ss' }).roof(1.8, 1.4, 'plum', { h: 1.3 }),
      at(-3.5, -.6).base(.95, .9, 1).brick(.95, .9, { men: 'ss' }).roof(1.25, 1.2, 'red', { h: 1.1 }), at(3.5, -.6).base(.95, .9, 1).brick(.95, .9, { men: 'ss' }).roof(1.25, 1.2, 'red', { h: 1.1 }),
      cabin(-2.6, 3.3, 'teal', 's', { load: 'b' }), bunker(3, 3.5, 'sb')],
    props: [['tnt', -.9, -.8], ['tnt', 1.6, .5], ['tnt', 1.4, 4], ['hay', .1, 2.8], ['tree', -4.9, 3.8], ['tree', 4.9, 4], ['tree', -5, -4.4], ['tree', 5, -4.4]] },
  { name: 'Golden guard', m: 7, par: 3, isle: 6.4, tip: 'A gold shield takes the first hit',
    builds: [
      at(0, -3).base(1.5, 1.2, 1.2).legs('straw', [[0, .2]], 1.7).up(1.7).deck(1.9, 1.3).brick(1.7, 1.1, { men: 'gsg' }).roof(2.1, 1.5, 'plum', { h: 1.4 }),
      stilts(-3, .9, 'teal', 1, 'sg'), hut(3.1, .5, 'red', 'g')],
    props: [['tnt', .4, .6], ['hay', 1.2, 3.4], ['tree', -4.6, -2.4], ['tree', 4.7, -2.3], ['tree', -3, 4]], guys: [[-.6, 2.4, 'g'], [-1.6, 3.9, 'b', 2.8, 3.9]] },
  { name: 'Thin ice', m: 7, par: 2, isle: { sides: 8, r: 6.6, round: .5 }, tip: 'Two hits melt ice',
    builds: [
      at(0, -2.8).base(1.8, 1.2, .8).legs('ice', [[-1.1, .5], [1.1, .5]], 1.7).legs('col', [[0, -.8]], 1.7).up(1.7).deck(1.9, 1.25).brick(1.7, 1.1, { men: 'ssg' }).roof(2.1, 1.5, 'teal', { h: 1.4 }),
      hut(-3.4, .6, 'plum', 'ss'), hut(3.4, .6, 'plum', 'ss', 'ice'), barn(0, 2.9, 'b')],
    props: [['hay', -1.9, 1.7], ['hay', 1.9, 1.7], ['tree', -4.7, -2.7], ['tree', 4.7, -2.7], ['tree', -3.4, 4.2], ['tree', 3.4, 4.2]] },
  { name: 'Gas station', m: 4, isle: { box: [6.6, 5.6], round: 2.2 }, tip: 'Gas spreads the fire wide',
    builds: [
      tower(-2.1, -3, 'red', 's', 'sb'), tower(2.1, -3, 'red', 's', 'ss'), cabin(-4.6, .2, 'teal', 'ss'), cabin(4.6, .2, 'teal', 'ss'),
      at(0, .2).legs('pole', FOUR(1.5, .7), 1.6).up(1.6).deck(2, 1.1, { rail: true, men: 'sbs' }), cabin(-3, 3.4, 'plum', 'g'), cabin(3, 3.4, 'plum', 's')],
    props: [['gas', 0, .3], ['gas', -4.4, -2.1], ['gas', 3.9, 1.9], ['tree', -5.4, -4], ['tree', 5.4, -4]], guys: [[-1.4, 2.6, 'b', 1.4, 2.6], [0, 4.2, 's']] },
  { name: 'Eyes up', m: 4, par: 2, isle: 7, tip: 'Hit flyers directly, or light the fireworks',
    builds: [
      at(0, -4).base(1.4, 1.1, 1).legs('straw', [[0, .2]], 1.7).up(1.7).deck(1.8, 1.25).brick(1.6, 1.05, { men: 'sss' }).roof(2, 1.45, 'plum', { h: 1.4 }),
      cabin(-3.8, -.8, 'red', 'sb'), hut(3.8, -.8, 'teal', 'ss'), barn(-2.6, 3.4, 's'), post(2.6, 3.6, 'sb')],
    paras: [{ r: 3.4, y: 6.4, a: 0, v: .42 }, { r: 3.4, y: 7.4, a: 2.1, v: .42 }, { r: 3.4, y: 6.8, a: 4.2, v: .42 }],
    props: [['works', 0, .6], ['tree', -5.4, 1.6], ['tree', 5.5, 1.4], ['tree', -4.4, -4], ['tree', 4.4, -4]] },
  { name: 'Water works', m: 6, par: 3, isle: { poly: [[-6.4, -5.6], [6.4, -5.6], [6.4, 1.6], [3.4, 5.6], [-3.4, 5.6], [-6.4, 1.6]], round: 1 }, tip: 'Broken tanks put the fire out',
    builds: [
      at(0, -3.4).base(1.6, 1.2, .9).room(1.4, 1.05, { men: 'ss', trim: 'red' }).deck(1.7, 1.2).tank(-1).tank(1).up(1.15).brick(1.5, 1.05, { men: 'sss' }).roof(1.9, 1.4, 'red', { h: 1.4 }),
      at(-4, -.9).room(.95, .9, { men: 's', trim: 'plum' }).room(.9, .85, { men: 's', trim: 'plum' }).deck(1, .95).tank(0), stilts(3.9, -.8, 'teal', -1, 'gs'), at(-1.7, 2.6).legs('straw', [[0, 0]], 1.1).up(1.1).deck(1, .95).tank(0), cabin(1.8, 3.2, 'plum', 'sb')],
    props: [['hay', 1.6, -.6], ['tnt', -1.6, -.5], ['tree', 5.4, -4.4], ['tree', -5.4, -4.4]], guys: [[-.6, 1, 's'], [0, 4.6, 'b', -2.6, 4.4]] },
  { name: 'Steel', m: 6, par: 3, isle: { box: [6.2, 6.2], round: .4 }, tip: 'Steel never breaks. Look below it',
    builds: [
      at(0, -3.4).base(1.9, 1.3, 1).legs('iron', [[-1.2, .4], [-1.2, -.6]], 1.8).legs('straw', [[1.2, .5]], 1.8).legs('straw', [[1.2, -.6]], 1.8).up(1.8).plate(2, 1.3).vault(1.8, 1.15, { men: 'sgs' }).roof(2.1, 1.5, 'plum', { h: 1.3 }),
      at(-3.7, .2).brick(.95, .9, {}).vault(.95, .9, { men: 'ss' }).plate(1.1, 1), at(3.7, .2).base(.9, .9, .6).legs('ice', [[0, .2]], 1.4).up(1.4).plate(1.1, 1).vault(1, .9, { men: 'ss' }).roof(1.3, 1.2, 'teal', { h: 1.1 }),
      at(0, 3).legs('iron', FOUR(1.2, .6), 1.1).up(1.1).deck(1.7, 1, { rail: true, men: 'sbs' })],
    props: [['tnt', -2.3, 1.2], ['hay', 1.6, 1.4], ['tree', -5.1, -4.8], ['tree', 5.1, -4.8], ['tree', -4.9, 4.8], ['tree', 4.9, 4.8]] },
  { name: 'Fire brigade', m: 8, par: 3, isle: { sides: 6, r: 7.8, turn: .5236 }, tip: 'Firefighters first!',
    builds: [
      at(0, -4.4).room(1.6, 1.15, { men: 'sbs', trim: 'red' }).room(1.4, 1, { men: 'ss', trim: 'red' }).roof(1.8, 1.4, 'red', { h: 1.4 }),
      tower(-4.2, -1.3, 'teal', 's', 'sb'), tower(4.2, -1.3, 'teal', 's', 'ss'), hut(-3, 3.7, 'plum', 'fs'), cabin(3, 3.7, 'plum', 'g')],
    props: [['gas', 2, -2.4], ['hay', -2.1, -2.6], ['tree', -5.7, 1.7], ['tree', 5.7, 1.7]], guys: [[0, .8, 'f'], [-.9, 5.4, 'b', 1, 5.4]] },
  { name: 'Crossroads', m: 7, par: 3, isle: { poly: [[-3, -8], [3, -8], [3, -3], [7, -3], [7, 3], [3, 3], [3, 8], [-3, 8], [-3, 3], [-7, 3], [-7, -3], [-3, -3]], round: .8 }, tip: 'One road at a time',
    builds: [
      at(0, -6).base(1.6, 1.2, 1.2).legs('straw', [[-.9, .3], [.9, .3]], 1.7).up(1.7).deck(1.8, 1.25).brick(1.6, 1.1, { men: 'sgs' }).roof(2, 1.45, 'plum', { h: 1.5 }),
      at(-5, -.4).room(1, .95, { men: 's', trim: 'red' }).vault(.95, .9, { men: 'ss' }).roof(1.3, 1.2, 'red'), at(5, -.4).brick(1, .95, { men: 'ss' }).deck(1.1, 1.05).brick(.9, .85, { men: 'g' }).roof(1.2, 1.15, 'teal'),
      at(0, 0).legs('pole', FOUR(.9, .7), 1.4).up(1.4).deck(1.4, 1.1, { rail: true, men: 'fb' }), barn(-1.6, 5.4, 's'), barn(1.6, 5.4, 'sb')],
    paras: [{ r: 4.4, y: 6.6, a: 1, v: .36, flat: .7 }],
    props: [['works', 0, -3], ['tnt', 3.1, .6], ['gas', -2.9, .9], ['hay', 0, 2.9], ['tree', -6, 2], ['tree', 6, 2]], guys: [[-1.4, 7, 'b', 1.4, 7]] },
  { name: 'The ring', m: 7, par: 3, isle: { sides: 56, r: 8, round: 0, hole: { sides: 40, r: 2.7, round: 0 } }, tip: 'Mind the hole',
    builds: [
      at(0, -5.4).base(1.4, 1.1, 1).legs('ice', [[0, .2]], 1.6).up(1.6).deck(1.8, 1.2).brick(1.6, 1.05, { men: 'ssg' }).roof(2, 1.4, 'plum', { h: 1.4 }),
      tower(-4.4, -3.2, 'red', 's', 'ss'), tower(4.4, -3.2, 'red', 'f', 'ss'), barn(-6, -.1, 'ss'), barn(6, -.1, 'sb'), stilts(-3.7, 4.6, 'teal', 1, 'gs'), stilts(3.7, 4.6, 'teal', -1, 'ss'), post(0, 5.8, 'bs')],
    paras: [{ r: 2.2, y: 5.4, a: 0, v: .6 }, { r: 2.2, y: 6.4, a: 3.14, v: .6 }],
    props: [['gas', -4.5, -.9], ['hay', 5, 1.6], ['tnt', -1.7, 5.9], ['works', 2.3, -4.6]] },
  { name: 'Two shores', m: 14, par: 6, isle: [{ box: [3.1, 9.2], round: 1, x: -4.1 }, { box: [3.1, 9.2], round: 1, x: 4.1 }], tip: 'Fire crosses the bridges',
    builds: [
      at(-4.2, -6.6).base(1.3, 1.1, 1.2).room(1.1, 1, { men: 's', id: 'a', trim: 'teal' }).brick(1.05, .95, { men: 'ss' }).roof(1.4, 1.3, 'teal', { h: 1.3 }), at(4.2, -6.6).base(1.3, 1.1, 1.2).room(1.1, 1, { men: 'f', id: 'b', trim: 'teal' }).brick(1.05, .95, { men: 'ss' }).roof(1.4, 1.3, 'teal', { h: 1.3 }),
      at(-4.2, -2.2).room(1.1, .95, { men: 'ss', id: 'c' }).deck(1.2, 1.05).tank(0), at(4.2, -2.2).room(1.1, .95, { men: 'g', id: 'd' }).room(1, .9, { men: 'ss' }).roof(1.3, 1.2, 'red'),
      hut(-4.4, 2.4, 'plum', 'gs'), at(4.4, 2.4).legs('iron', FOUR(.7, .6), 1.3).up(1.3).plate(1.2, 1).vault(1.05, .9, { men: 'ss' }).deck(1.15, 1), barn(-4.2, 6.9, 'sb'), at(4.2, 6.8).brick(1.1, .95, { men: 'ss', load: '' }).deck(1.2, 1.05, { rail: true, men: 'b' })],
    bridges: [['a', 'b'], ['c', 'd']], paras: [{ r: 3.6, y: 7.4, a: .6, v: .34 }],
    props: [['tnt', 5.5, 4.6], ['gas', -5.4, .3], ['hay', -2.6, 5], ['tnt', 2.6, .3], ['tree', -6.3, -8], ['tree', 6.3, -8]], guys: [[-2.3, -4.4, 's'], [2.2, 4.8, 's']] },
  { name: 'The fortress', m: 14, par: 8, isle: { box: [7.8, 9.4], round: 1.6 }, tip: 'Everything you have learned',
    builds: [
      at(0, -6.6).base(2.6, 1.7, 1.8).legs('straw', [[-1.7, 1]], 2).legs('ice', [[1.7, 1]], 2).legs('col', [[-1.7, -1], [1.7, -1]], 2).up(2).deck(2.6, 1.7).brick(2.4, 1.5, { men: 'sgsgs' }).deck(2.3, 1.45).legs('straw', [[0, .2]], 1.6).up(1.6).deck(1.6, 1.2).brick(1.45, 1.1, { men: 'sss' }).roof(1.85, 1.5, 'plum', { h: 1.6 }),
      at(-5.6, -4.6).base(1, 1, 1.2).vault(1, .95, { men: 'ss' }).brick(.95, .9, { men: 's' }).roof(1.25, 1.2, 'red'), at(5.6, -4.6).base(1, 1, 1.2).room(1, .95, { men: 'f', trim: 'red' }).brick(.95, .9, { men: 'ss' }).roof(1.25, 1.2, 'red'),
      at(-4.3, -.4).room(1.3, 1, { men: 'ss', trim: 'teal' }).deck(1.4, 1.1).tank(-.7).tank(.7).up(1.15).deck(1.4, 1.1, { rail: true, men: 'ss' }), at(4.3, -.4).room(1.3, 1, { men: 'sb', trim: 'teal' }).room(1.1, .95, { men: 'g', trim: 'teal' }).roof(1.45, 1.3, 'teal'),
      hut(-5.8, 3.4, 'plum', 'ss', 'ice'), barn(-2.7, 4, 's'), barn(0, 4.4, 'b'), barn(2.7, 4, 's'), hut(5.8, 3.4, 'plum', 'g'), post(-3.4, 7.4, 'sb'), bunker(3.4, 7.3, 'ss')],
    paras: [{ r: 4.6, y: 8.6, a: 0, v: .34, z: -1 }, { r: 4.6, y: 9.4, a: 2.1, v: .34, z: -1 }, { r: 4.6, y: 9, a: 4.2, v: .34, z: -1 }],
    props: [['works', 0, -.6], ['gas', -2.2, .9], ['tnt', 2.3, -2.6], ['gas', 4.4, 1.9], ['tnt', 1.5, 6.6], ['hay', -1.4, 7], ['tree', -6.8, -8], ['tree', 6.8, -8], ['tree', -6.8, 8], ['tree', 6.8, 8]], guys: [[-1.6, 1.7, 'f'], [-1.2, 8.4, 'b', 1.4, 8.4], [1.4, 1.6, 'g']] },
];
root.STRIKE_LEVELS = LEVELS; if (typeof module !== 'undefined' && module.exports) module.exports = LEVELS;
})(typeof globalThis !== 'undefined' ? globalThis : this);
