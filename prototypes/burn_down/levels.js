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
   men: who is in there, one letter each: s spear (stands still), b bow (walks), g gold (his shield takes the first hit, but not a house falling on him), f firefighter (puts out fires near him, one at a time, but not in his own house)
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
/* A steel room: only direct hits help, or a push by TNT from below */
const safe = (x, z, men) => at(x, z).vault(1.05, .95, { men }).plate(1.15, 1.05);
const OVAL = (a, b, n = 44) => Array.from({ length: n }, (_, i) => [Math.sin(i / n * Math.PI * 2) * a, -Math.cos(i / n * Math.PI * 2) * b]);
const LEVELS = [
  { name: 'First strike', m: 4, isle: 5, tip: 'Tap the straw pillar',
    builds: [at(0, -.4).base(1.5, 1.2, 1).legs('straw', [[0, .2]], 1.9).up(1.9).deck(1.6, 1.2).brick(1.5, 1.1, { men: 'ssss' }).roof(1.9, 1.5, 'red', { h: 1.4 })],
    props: [['tree', -3, -1.6], ['tree', 3, -1.4], ['hay', 2.4, 1.6], ['tree', -2.8, 1.8]] },
  { name: 'Straw village', m: 4, par: 2, isle: { box: [5.4, 5.8], round: 1.4 }, tip: 'Straw burns fast and spreads',
    builds: [barn(-3.3, -3.4), barn(0, -3.5, 'ss'), barn(3.3, -3.4), barn(-3, .9, 'b'), barn(2.9, 1, 's'), post(.1, 2.6, 'b', 1)],
    props: [['hay', -1.6, -1.6], ['hay', -1.45, 2.2], ['tree', -4.4, 3.6], ['tree', 4.4, 3.5]], guys: [[-1.6, 3.9, 'b', 1.8, 3.9]] },
  { name: 'Timber', m: 5, par: 2, isle: { sides: 6, r: 6.6 }, tip: 'Wood burns slowly. Give it time',
    builds: [
      at(0, -2.8).room(1.5, 1.1, { trim: 'teal', men: 'ss' }).room(1.3, 1, { men: 'sb', trim: 'teal' }).roof(1.7, 1.35, 'teal', { h: 1.3 }),
      tower(-3.1, .4, 'red', 's', 's'), tower(3.1, .4, 'red', 's', 's'), post(0, 2.6, 'bs')],
    props: [['hay', -1.45, -.8], ['hay', 1.45, -.8], ['hay', 1.5, 2.2], ['tree', -4.4, -2.6], ['tree', 4.4, -2.6], ['tree', -2.6, 3.8]] },
  { name: 'Big bang', m: 5, par: 2, isle: { box: [6, 5.8], round: 1 }, tip: 'TNT breaks concrete',
    builds: [
      at(0, -3).brick(1.6, 1.2, { men: 'sss' }).deck(1.7, 1.3).brick(1.4, 1.05, { men: 'ss' }).roof(1.8, 1.4, 'plum', { h: 1.3 }),
      at(-3.5, -.6).base(.95, .9, 1).brick(.95, .9, { men: 'ss' }).roof(1.25, 1.2, 'red', { h: 1.1 }), at(3.5, -.6).base(.95, .9, 1).brick(.95, .9, { men: 'ss' }).roof(1.25, 1.2, 'red', { h: 1.1 }),
      cabin(-2.6, 3.3, 'teal', 's', { load: 'b' }), bunker(3, 3.5, 'sb')],
    props: [['tnt', -.9, -.8], ['tnt', 1.6, .5], ['tnt', 1.4, 4], ['hay', .1, 2.8], ['tree', -4.9, 3.8], ['tree', 4.9, 4], ['tree', -5, -4.4], ['tree', 5, -4.4]] },
  /* 5 is the first hard one, 6 to 9 are around that: 9 or 10 rocks */
  { name: 'Golden guard', m: 10, par: 6, isle: 7.2, tip: 'A gold shield takes the first hit',
    builds: [
      at(0, -4.4).base(1.5, 1.2, 1.2).legs('straw', [[0, .2]], 1.7).up(1.7).deck(1.9, 1.3).brick(1.7, 1.1, { men: 'sgs' }).roof(2.1, 1.5, 'plum', { h: 1.4 }),
      stilts(-4, -.9, 'teal', 1, 'sg'), hut(4.1, -1, 'red', 'ss'), bunker(0, .9, 'gs'), barn(-2.4, 4.2, 'sb')],
    props: [['tnt', 2, .6], ['hay', 3.6, 3], ['tree', -4.6, -4.4], ['tree', 4.7, -4.4], ['tree', -5, 3]], guys: [[1.6, 4.4, 'g'], [-1.4, 6, 'b', 2, 6]] },
  { name: 'Thin ice', m: 10, par: 5, isle: { sides: 8, r: 7.4, round: .5 }, tip: 'Two hits melt ice',
    builds: [
      at(0, -4.4).base(1.8, 1.2, .8).legs('ice', [[-1.1, .5], [1.1, .5]], 1.7).legs('col', [[0, -.8]], 1.7).up(1.7).deck(1.9, 1.25).brick(1.7, 1.1, { men: 'sss' }).roof(2.1, 1.5, 'teal', { h: 1.4 }),
      hut(-4.3, -1, 'plum', 'ss'), hut(4.3, -1, 'plum', 'ss', 'ice'), barn(0, .4, 'ss'), bunker(-2.5, 4.2, 's'), hut(1.9, 4.5, 'red', 'ss')],
    props: [['hay', -2.2, -1.4], ['tree', -4.9, -4], ['tree', 4.9, -4], ['tree', -5, 3.2], ['tree', 5.2, 3.2]] },
  { name: 'Gas station', m: 9, par: 5, isle: { box: [7, 6.8], round: 2.2 }, tip: 'Gas spreads the fire wide',
    builds: [
      tower(-2.4, -4.4, 'red', 's', 'sb'), tower(2.4, -4.4, 'red', 's', 'ss'), cabin(-5.2, -1.6, 'teal', 'ss'), cabin(5.2, -1.6, 'teal', 'ss'),
      at(0, -.6).legs('pole', FOUR(1.5, .7), 1.6).up(1.6).deck(2, 1.1, { rail: true, men: 'sbs' }), bunker(-4.2, 3, 'g'), cabin(4.2, 3.4, 'plum', 'ss'), bunker(0, 4, 'ss')],
    props: [['gas', 0, -.5], ['gas', -2.4, 1.2], ['tree', -5.8, -5], ['tree', 5.8, -5]], guys: [[-1.8, 5.9, 'b', 1.8, 5.9]] },
  { name: 'Eyes up', m: 10, par: 5, isle: 7.6, tip: 'Hit flyers directly, or light the fireworks',
    builds: [
      at(0, -5).base(1.4, 1.1, 1).legs('straw', [[0, .2]], 1.7).up(1.7).deck(1.8, 1.25).brick(1.6, 1.05, { men: 'sss' }).roof(2, 1.45, 'plum', { h: 1.4 }),
      cabin(-4.4, -1.8, 'red', 'sb'), hut(4.4, -1.8, 'teal', 'ss'), bunker(-4, 2.6, 'ss'), post(3.8, 2.8, 'sb'), bunker(0, 4.4, 'g')],
    paras: [{ r: 3.8, y: 5, a: 0, v: .42 }, { r: 3.8, y: 6, a: 2.1, v: .42 }, { r: 3.8, y: 5.4, a: 4.2, v: .42 }],
    props: [['works', 0, .2], ['tree', -5, -4.6], ['tree', 5, -4.6]], guys: [[-1.8, 6.3, 'b', 1.8, 6.3]] },
  { name: 'Water works', m: 10, par: 6, isle: { poly: [[-7, -6.6], [7, -6.6], [7, 2.4], [3.6, 7], [-3.6, 7], [-7, 2.4]], round: 1 }, tip: 'Broken tanks put the fire out',
    builds: [
      at(0, -4.6).base(1.6, 1.2, .9).room(1.4, 1.05, { men: 'ss', trim: 'red' }).deck(1.7, 1.2).tank(-1).tank(1).up(1.15).brick(1.5, 1.05, { men: 'sss' }).roof(1.9, 1.4, 'red', { h: 1.4 }),
      at(-4.5, -2.2).room(.95, .9, { men: 's', trim: 'plum' }).room(.9, .85, { men: 's', trim: 'plum' }).deck(1, .95).tank(0), stilts(4.6, -2, 'teal', -1, 'gs'), at(-2, 1).legs('straw', [[0, 0]], 1.1).up(1.1).deck(1, .95, { men: '' }).tank(0), bunker(2, 1, 'ss'), cabin(-3.6, 4.4, 'plum', 'ss'), barn(3.2, 4.6, 'sb')],
    props: [['tnt', 1.9, -1.9], ['hay', 0, 3], ['tree', 6, -5.4], ['tree', -6, -5.4]], guys: [[-5.4, 1.6, 'g'], [-1.2, 6, 'b', 1.4, 6]] },
  /* From here on: big maps with many separate places. 10 to 20 rocks, and a good player needs most of them */
  { name: 'Steel', m: 14, par: 11, isle: { box: [6.7, 9.8], round: .5 }, tip: 'Steel never breaks. Look below it',
    builds: [
      at(0, -7.6).base(1.9, 1.3, 1).legs('iron', [[-1.2, .4], [-1.2, -.6]], 1.8).legs('straw', [[1.2, .5]], 1.8).legs('straw', [[1.2, -.6]], 1.8).up(1.8).plate(2, 1.3).vault(1.8, 1.15, { men: 'sgs' }).roof(2.1, 1.5, 'plum', { h: 1.3 }),
      at(-4.7, -6).brick(.95, .9, {}).vault(.95, .9, { men: 'ss' }).plate(1.1, 1), at(4.7, -6).base(.9, .9, .6).legs('ice', [[0, .2]], 1.4).up(1.4).plate(1.1, 1).vault(1, .9, { men: 'ss' }).roof(1.3, 1.2, 'teal', { h: 1.1 }),
      safe(-2.6, -2.6, 's'), at(2.4, -2.6).legs('iron', FOUR(1.1, .6), 1.1).up(1.1).deck(1.5, 1, { rail: true, men: 'sb' }),
      at(-4.9, .9).base(.9, .9, .6).legs('straw', [[0, .2]], 1.3).up(1.3).plate(1.1, 1).vault(1, .9, { men: 'ss' }).roof(1.3, 1.2, 'red', { h: 1.1 }), cabin(0, 1, 'teal', 'ss'), safe(4.9, 1, 'g'),
      barn(-2.5, 4.4, 'sb'), at(2.6, 4.6).legs('iron', FOUR(.7, .6), 1).up(1).plate(1.15, 1).vault(1, .9, { men: 's' }).roof(1.3, 1.2, 'plum', { h: 1.1 })],
    props: [['tnt', -3, -6], ['tree', -5.7, -8.8], ['tree', 5.7, -8.8], ['tree', -5.6, 8.4], ['tree', 5.6, 8.4]], guys: [[-1.6, 7.8, 'b', 1.8, 7.8]] },
  { name: 'Fire brigade', m: 18, par: 13, isle: { poly: [[0, -11.4], [7.2, -7.4], [7.2, 7], [0, 11.2], [-7.2, 7], [-7.2, -7.4]], round: .9 }, tip: 'A firefighter can only stop one fire at a time',
    builds: [
      at(0, -8.6).room(1.6, 1.15, { men: 'sbs', trim: 'red' }).room(1.4, 1, { men: 'ss', trim: 'red' }).roof(1.8, 1.4, 'red', { h: 1.4 }),
      tower(-4.8, -6, 'teal', 's', 'sb'), tower(4.8, -6, 'teal', 's', 'ss'), bunker(-2.4, -3.2, 'f'), post(2.4, -3, 'bs'),
      hut(-5.1, .2, 'plum', 'ss'), cabin(5.6, -.8, 'plum', 'g'), hut(2.6, 3.6, 'plum', 'ss', 'ice'), cabin(-2.6, 3.6, 'teal', 'fs'), barn(5.3, 5.4, 'b'), safe(-5.2, 5.8, 's'), bunker(0, 7.6, 'f')],
    props: [['gas', 2.6, -7], ['hay', -2.3, -7], ['tree', -6.1, -8], ['tree', 6.1, -8]], guys: [[0, -.4, 'f'], [2.6, 7.4, 'g'], [-1.6, 9.6, 'b', 1.6, 9.6]] },
  { name: 'Crossroads', m: 18, par: 13, isle: { poly: [[-3.6, -12], [3.6, -12], [3.6, -4.4], [7.4, -4.4], [7.4, 4.4], [3.6, 4.4], [3.6, 12], [-3.6, 12], [-3.6, 4.4], [-7.4, 4.4], [-7.4, -4.4], [-3.6, -4.4]], round: .8 }, tip: 'One road at a time',
    builds: [
      at(0, -10).base(1.6, 1.2, 1.2).legs('straw', [[-.9, .3], [.9, .3]], 1.7).up(1.7).deck(1.8, 1.25).brick(1.6, 1.1, { men: 'ssss' }).roof(2, 1.45, 'plum', { h: 1.5 }),
      cabin(-2.1, -6, 'teal', 'ss'), bunker(2.1, -6, 's'),
      at(-5.7, -2.6).room(1, .95, { men: 's', trim: 'red' }).vault(.95, .9, { men: 'ss' }).roof(1.3, 1.2, 'red'), at(5.7, -2.6).brick(1, .95, { men: 'ss' }).deck(1.1, 1.05).brick(.9, .85, { men: 's' }).roof(1.2, 1.15, 'teal'),
      at(0, -.4).legs('pole', FOUR(.9, .7), 1.4).up(1.4).deck(1.4, 1.1, { rail: true, men: 'fb' }), cabin(-5.7, 2.6, 'plum', 'ss'), safe(5.7, 2.6, 's'), barn(-2.2, 5.6, 's'), hut(2, 6.2, 'plum', 'ss'), bunker(-1.6, 9.8, 'b')],
    paras: [{ r: 4.4, y: 6.6, a: 1, v: .36, flat: .8 }, { r: 4.4, y: 7.4, a: 4.1, v: .36, flat: .8 }],
    props: [['tnt', 3.7, -2.6], ['gas', -3.2, .4], ['hay', 0, 3], ['tree', -6.7, -.2], ['tree', 6.7, .1], ['tree', 2.8, 11]], guys: [[-2.4, 11.4, 'b', .8, 11.4], [1.4, 9.4, 's']] },
  { name: 'The ring', m: 17, par: 13, isle: { poly: OVAL(7.7, 11.8), round: 0, hole: { poly: OVAL(2.5, 5), round: 0 } }, tip: 'Mind the hole',
    builds: [
      at(0, -9).base(1.4, 1.1, 1).legs('ice', [[0, .2]], 1.6).up(1.6).deck(1.8, 1.2).brick(1.6, 1.05, { men: 'ssg' }).roof(2, 1.4, 'plum', { h: 1.4 }),
      tower(-4.3, -7, 'red', 's', 'ss'), tower(4.3, -7, 'red', 'f', 'ss'), bunker(-5.7, -2.6, 'ss'), barn(5.7, -2.6, 'sb'), safe(-5.6, 1.6, 'gs'), safe(5.6, 1.6, 'ss'),
      stilts(-3.4, 7.2, 'teal', 1, 'gs'), stilts(3.4, 7.2, 'teal', -1, 'ss'), post(0, 7.6, 'bs')],
    paras: [{ r: 2.2, y: 3.4, a: 0, v: .6 }, { r: 2.2, y: 4.4, a: 2.1, v: .6 }, { r: 2.2, y: 3.9, a: 4.2, v: .6 }],
    props: [['gas', -3.7, -4.6], ['hay', 3.6, -4.4], ['works', 2, -7.4], ['tnt', -6.1, 4.8]], guys: [[-1.6, 10.3, 'b', 1.6, 10.3], [6.1, 5.2, 'g'], [-3.7, .4, 's']] },
  { name: 'Two shores', m: 20, par: 15, isle: [{ box: [3.5, 12.4], round: 1, x: -4.5 }, { box: [3.5, 12.4], round: 1, x: 4.5 }], tip: 'Fire crosses the bridges',
    builds: [
      at(-3.2, -10).base(1.3, 1.1, 1.2).room(1.1, 1, { men: 's', id: 'a', trim: 'teal' }).brick(1.05, .95, { men: 'ss' }).roof(1.4, 1.3, 'teal', { h: 1.3 }), at(3.2, -10).base(1.3, 1.1, 1.2).room(1.1, 1, { men: 's', id: 'b', trim: 'teal' }).brick(1.05, .95, { men: 'ss' }).roof(1.4, 1.3, 'teal', { h: 1.3 }),
      hut(-6.3, -6.8, 'plum', 'gs'), at(6.3, -6.8).legs('iron', FOUR(.7, .6), 1.3).up(1.3).plate(1.2, 1).vault(1.05, .9, { men: 'ss' }).deck(1.15, 1),
      at(-3, -3.4).room(1.1, .95, { men: 'fs', id: 'c' }).deck(1.2, 1.05).tank(0), at(3, -3.4).room(1.1, .95, { men: 'g', id: 'd' }).room(1, .9, { men: 'ss' }).roof(1.3, 1.2, 'red'),
      hut(-6.4, 1, 'red', 'ss', 'ice'), bunker(6.4, .4, 'b'), barn(-3, 5, 'sb', { id: 'e' }), cabin(3, 5, 'teal', 'ss', { id: 'f' }), safe(-6.3, 8.2, 's'), hut(6.3, 8.4, 'plum', 'ss')],
    bridges: [['a', 'b'], ['c', 'd'], ['e', 'f']], paras: [{ r: 3.8, y: 5.6, a: .6, v: .34 }, { r: 3.8, y: 6.4, a: 3.7, v: .34 }],
    props: [['tnt', 4.6, -6.4], ['gas', -4.6, 1.9], ['hay', -5, 4.6], ['tnt', 4.7, 1.7], ['tree', -6.9, -11.2], ['tree', 6.9, -11.2], ['tree', 2.2, 11.2]], guys: [[2.6, .8, 'f'], [-6, 11, 'b', -2.4, 11], [4, 9.2, 'g']] },
  { name: 'The fortress', m: 18, par: 13, isle: { box: [7.8, 12.6], round: 1.6 }, tip: 'Everything you have learned',
    builds: [
      at(0, -9.8).base(2.6, 1.7, 1.8).legs('straw', [[-1.7, 1]], 2).legs('ice', [[1.7, 1]], 2).legs('col', [[-1.7, -1], [1.7, -1]], 2).up(2).deck(2.6, 1.7).brick(2.4, 1.5, { men: 'sgsgs' }).deck(2.3, 1.45).legs('straw', [[0, .2]], 1.6).up(1.6).deck(1.6, 1.2).brick(1.45, 1.1, { men: 'sss' }).roof(1.85, 1.5, 'plum', { h: 1.6 }),
      at(-5.9, -8.4).base(1, 1, 1.2).vault(1, .95, { men: 'ss' }).brick(.95, .9, { men: 's' }).roof(1.25, 1.2, 'red'), at(5.9, -8.4).base(1, 1, 1.2).room(1, .95, { men: 'f', trim: 'red' }).brick(.95, .9, { men: 'ss' }).roof(1.25, 1.2, 'red'),
      at(-3.4, -4.4).room(1.3, 1, { men: 'ss', trim: 'teal' }).deck(1.4, 1.1).tank(-.7).tank(.7).up(1.15).deck(1.4, 1.1, { rail: true, men: 'ss' }), at(3.4, -4.4).room(1.3, 1, { men: 'sb', trim: 'teal' }).room(1.1, .95, { men: 'g', trim: 'teal' }).roof(1.45, 1.3, 'teal'),
      hut(-6.2, -.2, 'plum', 'ss', 'ice'), hut(6.2, -.2, 'plum', 'gs'), barn(-2.8, 2.4, 's'), bunker(2.8, 2.4, 'ss'), safe(-5.8, 5.4, 'sg'), post(0, 5.8, 'sb'), cabin(5.8, 5.4, 'teal', 'ss'), stilts(-3, 9, 'red', 1, 'ss'), safe(3, 9.2, 'gs')],
    paras: [{ r: 4.6, y: 6, a: 0, v: .34, z: 0 }, { r: 4.6, y: 6.8, a: 2.1, v: .34, z: 0 }, { r: 4.6, y: 6.4, a: 4.2, v: .34, z: 0 }],
    props: [['works', 0, -2.4], ['gas', -5, 2.6], ['tnt', 5.6, -5], ['tnt', 4.5, .9], ['hay', 2.2, 5.2], ['tree', -6.7, 11.2], ['tree', 6.7, 11.2]], guys: [[0, .6, 'f'], [-1, 11.6, 'b', 2, 11.6]] },
];
root.STRIKE_LEVELS = LEVELS; if (typeof module !== 'undefined' && module.exports) module.exports = LEVELS;
})(typeof globalThis !== 'undefined' ? globalThis : this);
