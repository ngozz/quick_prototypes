/* Fire Strike: the levels. x goes right, z comes towards the player, 0, 0 is the middle of the map. A build is stacked from the ground up:

   at(x, z)                         start a build
   .base .brick (hx, hz)            concrete block, concrete room. Never burn, TNT breaks them.  hx and hz: half the width and depth
   .room .deck .roof (hx, hz)       wooden room, floor, roof. Burn slowly.  roof(hx, hz, colour, { turn: true }): the ridge goes from left to right. Colour 'straw': a straw roof, burns fast
   .barn(hx, hz)                    straw room. Burns fast
   .vault .plate (hx, hz)           steel room, steel floor. Nothing breaks them, they only fall
   .legs(kind, [[x, z], ...], h)    pillars side by side. kind: straw (burns through at once), pole (wood, slow), col (concrete), iron (steel), ice (melts: two hits, or a fire next to it)
   .wall(x, z, hx, hz, h)           a concrete wall next to the pillars
   .go(x, y)                        carry on somewhere else, x from the middle of the build
   .hang(x, len, hx, men)           a cage on a rope under the last part that is not a cage
   .tank(x)                         a water tank. When it breaks it puts out every fire around it
   men: who is in there, one letter each: s spear (stands still), b bow (walks), g gold (his shield takes the first hit, but not a house falling on him), f firefighter (puts out fires near him, one at a time, but not in his own house)
   load: 'b' TNT, 'g' gas can, 'f' fireworks.  id: a name for bridges.  trim: roof edge colour.  h: height

   layers    [{ y, ...shape }, ...]   higher ground on top of the isle, ramps: [[x, z, x2, z2, half width], ...] from low to high. See land.js, used in layers/
   isle      the shape of the map, see land.js: a number (round), { box: [hx, hz] }, { sides, r }, { poly }, with a hole, or a list
   guys      [x, z, letter, x2, z2]   on the ground, a walker goes to x2, z2 and back
   paras     { r, y, v, a, x, z, flat }   paratroopers: how wide they circle, how high, how fast, where they start, the middle
   grass     [x, z, x, z, ...]   a carpet of dry grass along these points, under houses it is left out. Fire only gets from one house to another through grass, a bridge, or walls
                            that touch (row). So leave more than .7 between houses that are not meant to burn together
   props     [kind, x, z]   tnt, gas, works (fireworks), tree. All of them burn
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
const hut = (x, z, trim, men = 'ss', kind = 'straw') => at(x, z).base(.9, .9, .7).legs(kind, [[0, .2]], 1.3).up(1.3).deck(1.1, 1)[kind === 'ice' ? 'brick' : 'room'](1, .9, { men }).roof(1.35, 1.2, trim);
const barn = (x, z, men = 's', o = {}) => at(x, z).barn(.85, .8, { men, ...o }).roof(1.1, 1.05, 'straw', { h: .95 });
const cabin = (x, z, trim, men = 's', o = {}) => at(x, z).room(.9, .85, { men, ...o }).roof(1.2, 1.15, trim, { h: 1.05 });
const tower = (x, z, trim, a = 's', b = 'ss', o = {}) => at(x, z).room(.95, .9, { men: a, trim, ...o }).room(.88, .84, { men: b }).roof(1.2, 1.15, trim);
const stilts = (x, z, trim, side = 1, men = 'sss', kind = 'straw') => at(x, z).legs(kind, [[.85 * side, .3]], 1.5).legs('col', [[-.65 * side, .55], [-.65 * side, -.55]], 1.5).up(1.5).deck(1.45, 1).room(1.3, .88, { men }).roof(1.6, 1.15, trim, { h: 1.1 });
const post = (x, z, men = 'ss', h = 1.2) => at(x, z).legs('pole', FOUR(.65, .6), h).up(h).deck(1.1, 1, { rail: true, men });
/* Wooden houses wall to wall, x is the middle of the row. They burn one after another */
const row = (x, z, men, trims = ['red', 'teal', 'plum']) => men.map((m, i) => at(x + (i - (men.length - 1) / 2) * 1.94, z).room(.9, .85, { men: m }).roof(.95, 1.12, trims[i % trims.length], { h: 1.05 }));
/* A steel room on a wooden one: burn what is below and it comes down */
const heavy = (x, z, men, trim = 'teal', low = '', o = {}) => at(x, z).room(.98, .9, { men: low, trim, ...o }).vault(.95, .88, { men }).plate(1.08, 1);
/* Stone and steel rooms on the ground: only direct hits help, or TNT next to a stone one. Not more than one or two in a level */
const bunker = (x, z, men = 'ss', o = {}) => at(x, z).brick(1.05, .95, { men, ...o }).deck(1.15, 1.05);
const safe = (x, z, men) => at(x, z).vault(1.05, .95, { men }).plate(1.15, 1.05);
const OVAL = (a, b, n = 44) => Array.from({ length: n }, (_, i) => [Math.sin(i / n * Math.PI * 2) * a, -Math.cos(i / n * Math.PI * 2) * b]);
const LEVELS = [
  { name: 'First strike', m: 4, isle: 5, tip: 'Tap the straw pillar',
    builds: [at(0, -.4).base(1.5, 1.2, 1).legs('straw', [[0, .2]], 1.9).up(1.9).deck(1.6, 1.2).room(1.5, 1.1, { men: 'ssss' }).roof(1.9, 1.5, 'red', { h: 1.4 })],
    props: [['tree', -3, -1.6], ['tree', 3, -1.4], ['tree', -2.8, 1.8]] },
  { name: 'Grass fire', m: 4, par: 2, isle: { box: [5.6, 6.6], round: 1.4 }, tip: 'Fire runs through the grass',
    builds: [barn(-3.3, -4.4), cabin(0, -4.4, 'teal', 'ss'), cabin(3.3, -4.4, 'red', 's'), cabin(-3.3, 1, 'red', 'ss'), barn(3.3, 1, 's')],
    grass: [[-3.3, -4.4, 3.3, -4.4], [-3.3, 1, 3.3, 1], [0, 1, 0, 4.2], [-2.6, 4.2, 2.6, 4.2]], props: [['tree', -4.6, 4.6], ['tree', 4.6, 4.6]], guys: [[-2.2, 4.2, 'b', 2.2, 4.2], [0, 1.1, 's']] },
  { name: 'Side by side', m: 5, par: 3, isle: { box: [6.2, 6], round: 1 }, tip: 'Houses that touch burn together',
    builds: [...row(0, -3.8, ['ss', 'b', 'ss']), tower(-4, .2, 'red', 's', 's'), tower(4, .2, 'plum', 's', 's'), ...row(-.4, 3.5, ['s', 'b', 's'], ['teal', 'red'])],
    grass: [[4, .2, 4, 3.5, 2, 3.5]], props: [['tree', -5, 4], ['tree', -5.2, -4.8], ['tree', 5.2, -4.8]], guys: [[4, 2.5, 's']] },
  { name: 'Big bang', m: 5, par: 2, isle: { box: [6.2, 6], round: 1 }, tip: 'TNT breaks stone. Use the grass as a fuse',
    builds: [
      at(0, -3.6).brick(1.6, 1.2, { men: 'sss' }).deck(1.7, 1.3).brick(1.4, 1.05, { men: 'ss' }).roof(1.8, 1.4, 'plum', { h: 1.3 }),
      at(-4.2, -2).base(.95, .9, 1).brick(.95, .9, { men: 'ss' }).roof(1.25, 1.2, 'red', { h: 1.1 }), at(4.2, -2).base(.95, .9, 1).brick(.95, .9, { men: 'ss' }).roof(1.25, 1.2, 'red', { h: 1.1 }),
      cabin(-3.6, 3.6, 'teal', 'ss'), cabin(3.6, 3.6, 'teal', 'sb')],
    grass: [[-3.6, 3.6, -2.2, 1, -2.2, -2.3], [3.6, 3.6, 2.2, 1, 2.2, -2.3]], props: [['tnt', -2.2, -2.3], ['tnt', 2.2, -2.3], ['tree', -5.2, .8], ['tree', 5.2, .8]], guys: [[-1, 4.4, 'b', 1, 4.4]] },
  /* 5 is the first hard one, 6 to 9 are around that: 9 or 10 rocks */
  { name: 'Golden guard', m: 10, par: 6, isle: 7.4, tip: 'A gold shield takes the first hit',
    builds: [
      at(0, -4.8).base(1.5, 1.2, 1.2).legs('straw', [[0, .2]], 1.7).up(1.7).deck(1.9, 1.3).room(1.7, 1.1, { men: 'sgs' }).roof(2.1, 1.5, 'plum', { h: 1.4 }),
      stilts(-4.3, -1.6, 'teal', -1, 'sg'), hut(4.4, -1.6, 'red', 'gs'), ...row(0, .6, ['gs', 's'], ['red', 'teal']), bunker(-4, 3, 'g'), barn(3.7, 3.4, 'sb')],
    grass: [[3.7, 3.4, 2, 4.6, -1.4, 4.6]], props: [['tree', -4.4, -5], ['tree', 4.6, -5]], guys: [[.9, 4.6, 'g'], [-1.2, 4.7, 's']] },
  { name: 'Thin ice', m: 10, par: 5, isle: { sides: 8, r: 7.6, round: .5 }, tip: 'Two hits melt ice',
    builds: [
      at(0, -5.2).base(1.8, 1.2, .8).legs('ice', [[-1.1, .5], [1.1, .5]], 1.7).legs('col', [[0, -.8]], 1.7).up(1.7).deck(1.9, 1.25).brick(1.7, 1.1, { men: 'sss' }).roof(2.1, 1.5, 'teal', { h: 1.4 }),
      hut(-4.5, -1.6, 'plum', 'ss'), hut(4.5, -1.6, 'plum', 'ss', 'ice'), ...row(-.6, 1, ['s', 'ss'], ['red', 'teal']), cabin(-3.8, 4.4, 'red', 'ss'), cabin(3, 4.6, 'teal', 'sb')],
    grass: [[-3.8, 4.4, 3, 4.6], [3, 4.6, 4.6, 1.6, 4.5, -1.6]], props: [['tree', -5, -4.6], ['tree', 5, -4.6]], guys: [[-.4, 4.5, 's'], [-1.6, 6.5, 'b', 1.6, 6.5]] },
  { name: 'Gas station', m: 9, par: 5, isle: { box: [7.2, 7], round: 2.2 }, tip: 'Gas spreads the fire wide',
    builds: [
      tower(-2.6, -4.8, 'red', 's', 'sb'), tower(2.6, -4.8, 'red', 's', 'ss'), cabin(-5.8, -2.9, 'teal', 'ss'), bunker(5.5, -1.6, 'g'),
      at(0, -.8).legs('pole', FOUR(1.5, .7), 1.6).up(1.6).deck(2, 1.1, { rail: true, men: 'sbs' }), ...row(1, 3.8, ['s', 'ss', 'b'], ['plum', 'red']), hut(-4.4, 4.5, 'teal', 'gs')],
    grass: [[0, -.6, 0, 1.6, .9, 3.8], [3.4, 3.8, 5.4, 3.8]], props: [['gas', 0, -.7], ['tree', -5.8, -5.2], ['tree', 5.8, -5.2]], guys: [[-1.8, 6, 'b', 1.8, 6], [5.2, 3.9, 's']] },
  { name: 'Eyes up', m: 10, par: 6, isle: 7.8, tip: 'Hit flyers directly, or light the fireworks',
    builds: [
      at(0, -5.2).base(1.4, 1.1, 1).legs('straw', [[0, .2]], 1.7).up(1.7).deck(1.8, 1.25).room(1.6, 1.05, { men: 'sss' }).roof(2, 1.45, 'plum', { h: 1.4 }),
      cabin(-4.6, -2.2, 'red', 'sb'), hut(4.6, -2.2, 'teal', 'ss'), ...row(-4, 2.4, ['s', 'ss'], ['teal', 'plum']), post(4.2, 2.6, 'sb'), bunker(.6, 4.6, 'g')],
    paras: [{ r: 3.8, y: 5, a: 0, v: .42 }, { r: 3.8, y: 6, a: 2.1, v: .42 }, { r: 3.8, y: 5.4, a: 4.2, v: .42 }],
    grass: [[-4.6, -2.2, -5, 2.4]], props: [['works', .2, 0], ['tree', -5, -5], ['tree', 5, -5]], guys: [[-1.8, 6.5, 'b', 1.8, 6.5]] },
  { name: 'Water works', m: 10, par: 6, isle: { poly: [[-7.2, -7], [7.2, -7], [7.2, 2.6], [3.8, 7.4], [-3.8, 7.4], [-7.2, 2.6]], round: 1 }, tip: 'Broken tanks put the fire out',
    builds: [
      at(0, -5).base(1.6, 1.2, .9).room(1.4, 1.05, { men: 'ss', trim: 'red' }).deck(1.7, 1.2).tank(-1).tank(1).up(1.15).room(1.5, 1.05, { men: 'sss' }).roof(1.9, 1.4, 'red', { h: 1.4 }),
      at(-4.8, -2.8).room(.95, .9, { men: 's', trim: 'plum' }).room(.9, .85, { men: 's', trim: 'plum' }).deck(1, .95).tank(0), stilts(4.8, -2.4, 'teal', 1, 'gs'), at(-.2, .4).legs('straw', [[0, 0]], 1.1).up(1.1).deck(1, .95).tank(0),
      cabin(-4.4, 1.4, 'red', 'ss'), cabin(3.7, 1.6, 'plum', 'ss'), ...row(-2, 5, ['s', 'ss'], ['teal', 'red']), barn(3.2, 5.7, 'sb')],
    grass: [[-4.4, 1.4, 3.7, 1.6], [-1.4, 5, 3.2, 5.7]], props: [['tree', 6.2, -5.8], ['tree', -6.2, -5.8]], guys: [[2, 1.6, 's'], [-6, 3, 'g'], [.6, 5.1, 's']] },
  /* From here on: big maps with 8 to 10 separate places, some alone, some linked */
  { name: 'Steel', m: 14, par: 9, isle: { box: [6.9, 9.8], round: .5 }, tip: 'Steel never breaks. Burn what is below it',
    builds: [
      at(0, -7.8).base(1.9, 1.3, 1).legs('iron', [[-1.2, .4], [-1.2, -.6]], 1.8).legs('straw', [[1.2, .5]], 1.8).legs('straw', [[1.2, -.6]], 1.8).up(1.8).plate(2, 1.3).vault(1.8, 1.15, { men: 'sgs' }).roof(2.1, 1.5, 'plum', { h: 1.3 }),
      heavy(-5, -6.6, 'ss', 'red'), at(5, -6.4).base(.9, .9, .6).legs('ice', [[0, .2]], 1.4).up(1.4).plate(1.1, 1).vault(1, .9, { men: 'ss' }).roof(1.3, 1.2, 'teal', { h: 1.1 }),
      ...row(-1.4, -2.8, ['s', 'ss', 's']), heavy(4.4, -2.4, 'gs', 'teal'), at(-5.5, .8).base(.9, .9, .6).legs('straw', [[0, .2]], 1.3).up(1.3).plate(1.1, 1).vault(1, .9, { men: 'ss' }).roof(1.3, 1.2, 'red', { h: 1.1 }),
      cabin(-1, 1.4, 'teal', 'ss'), safe(5.2, 1.8, 'g'), ...row(-3.4, 5.8, ['s', 'b'], ['plum', 'red']), heavy(2.8, 6.2, 'ss', 'plum')],
    grass: [[-1, 1.4, 2.2, .6, 4.4, -2.4], [-2, 5.8, 2.8, 6.2]], props: [['tree', -5.9, -9], ['tree', 5.9, -9], ['tree', 5.9, 8.6]], guys: [[2.2, .6, 's'], [.2, 5.9, 'g'], [-2.4, 8.4, 'b', 2.4, 8.4]] },
  { name: 'Fire brigade', m: 16, par: 11, isle: { poly: [[0, -11.6], [7.4, -7.6], [7.4, 7.2], [0, 11.4], [-7.4, 7.2], [-7.4, -7.6]], round: .9 }, tip: 'A firefighter can only stop one fire at a time',
    builds: [
      at(0, -9).room(1.6, 1.15, { men: 'sbs', trim: 'red' }).room(1.4, 1, { men: 'ss', trim: 'red' }).roof(1.8, 1.4, 'red', { h: 1.4 }),
      tower(-5, -6.6, 'teal', 's', 'sb'), tower(5, -6.6, 'teal', 's', 'ss'), bunker(-2.6, -3, 'f'), post(2.6, -3, 'bs'),
      hut(-5.5, .2, 'plum', 'ss'), ...row(4.2, .8, ['s', 'gs'], ['plum', 'red']), cabin(-4.2, 5, 'teal', 'fs'), ...row(.2, 4.6, ['ss', 's'], ['red', 'teal']), barn(5.4, 5.4, 'b'), cabin(0, 8.6, 'plum', 'fs')],
    grass: [[-5, -6.6, -2.6, -6.4, 0, -9], [5, -6.6, 2.6, -6.4, 0, -9], [-4.2, 5, 0, 4.6], [1.6, 4.8, 5.4, 5.4]], props: [['tree', -6.2, -8.2], ['tree', 6.2, -8.2]], guys: [[0, -5.4, 'f'], [-1.6, .6, 'f'], [3.5, 5.1, 's'], [3.4, 8, 'g'], [-4.4, 7.6, 'b', -2, 9.2]] },
  { name: 'Crossroads', m: 15, par: 10, isle: { poly: [[-3.8, -12.2], [3.8, -12.2], [3.8, -4.6], [7.6, -4.6], [7.6, 4.6], [3.8, 4.6], [3.8, 12.2], [-3.8, 12.2], [-3.8, 4.6], [-7.6, 4.6], [-7.6, -4.6], [-3.8, -4.6]], round: .8 }, tip: 'All the grass meets in the middle',
    builds: [
      at(0, -10.2).base(1.6, 1.2, 1.2).legs('straw', [[-.9, .3], [.9, .3]], 1.7).up(1.7).deck(1.8, 1.25).room(1.6, 1.1, { men: 'ssss' }).roof(2, 1.45, 'plum', { h: 1.5 }),
      ...row(0, -6.2, ['s', 'ss', 's']), heavy(-6, -2.8, 'ss', 'red'), tower(6, -2.8, 'teal', 's', 'ss'),
      at(0, -.8).legs('pole', FOUR(.9, .7), 1.4).up(1.4).deck(1.4, 1.1, { rail: true, men: 'fb' }), cabin(-6, 2.8, 'plum', 'ss'), bunker(6, 2.8, 'gs'), barn(-2.4, 6, 's'), hut(2.2, 6.6, 'plum', 'ss'), cabin(-1.6, 10, 'red', 'sb')],
    paras: [{ r: 4.4, y: 6.6, a: 1, v: .36, flat: .8 }, { r: 4.4, y: 7.4, a: 4.1, v: .36, flat: .8 }],
    grass: [[-6, 2.8, -3, .4, 0, -.6], [6, -2.8, 3, -1.4, 0, -.6], [-2.4, 6, -.4, 3, 0, -.6], [0, 1, 4.4, 2.6]], props: [['tnt', 4.4, 2.6], ['tree', -6.8, 0], ['tree', 6.8, .2], ['tree', 3, 11.2]], guys: [[-2.6, .2, 's'], [.2, 8.2, 'b', .2, 11.2], [1.8, 9.6, 'g']] },
  { name: 'The ring', m: 18, par: 13, isle: { poly: OVAL(7.8, 12), round: 0, hole: { poly: OVAL(2.5, 5), round: 0 } }, tip: 'Mind the hole',
    builds: [
      at(0, -9.2).base(1.4, 1.1, 1).legs('ice', [[0, .2]], 1.6).up(1.6).deck(1.8, 1.2).brick(1.6, 1.05, { men: 'ssg' }).roof(2, 1.4, 'plum', { h: 1.4 }),
      tower(-4.4, -7.2, 'red', 's', 'ss'), tower(4.4, -7.2, 'red', 'f', 'ss'), cabin(-5.8, -4, 'teal', 'ss'), heavy(5.8, -4, 'ss', 'teal'), cabin(-5.9, .8, 'plum', 'gs'), barn(5.9, .8, 'sb'),
      stilts(-3.4, 7.4, 'teal', -1, 'gs'), stilts(3.4, 7.4, 'plum', 1, 'ss'), post(0, 7.8, 'bs')],
    paras: [{ r: 2.2, y: 3.4, a: 0, v: .6 }, { r: 2.2, y: 4.4, a: 2.1, v: .6 }, { r: 2.2, y: 3.9, a: 4.2, v: .6 }],
    grass: [[-5.8, -4, -4.4, -1.8, -5.9, .8], [5.8, -4, 4.4, -1.8, 5.9, .8]], guys: [[-4.2, -1.8, 's'], [4.2, -1.8, 's'], [-1.6, 10.5, 'b', 1.6, 10.5], [6.1, 5.2, 'g']] },
  { name: 'Two shores', m: 18, par: 12, isle: [{ box: [3.6, 12.4], round: 1, x: -4.6 }, { box: [3.6, 12.4], round: 1, x: 4.6 }], tip: 'Fire crosses the bridges',
    builds: [
      at(-3.2, -10).base(1.3, 1.1, 1.2).room(1.1, 1, { men: 's', id: 'a', trim: 'teal' }).room(1.05, .95, { men: 'ss' }).roof(1.4, 1.3, 'teal', { h: 1.3 }), at(3.2, -10).base(1.3, 1.1, 1.2).room(1.1, 1, { men: 's', id: 'b', trim: 'teal' }).room(1.05, .95, { men: 'ss' }).roof(1.4, 1.3, 'teal', { h: 1.3 }),
      hut(-6.4, -7, 'plum', 'gs'), heavy(6.4, -7, 'ss', 'plum'),
      at(-3, -3.4).room(1.1, .95, { men: 'fs', id: 'c' }).deck(1.2, 1.05).tank(0), at(3, -3.4).room(1.1, .95, { men: 'g', id: 'd' }).room(1, .9, { men: 'ss' }).roof(1.3, 1.2, 'red'),
      hut(-6.5, .4, 'red', 'ss', 'ice'), cabin(6.4, -.6, 'plum', 'sb'), barn(-3, 4.6, 'sb', { id: 'e' }), cabin(3, 4.6, 'teal', 'ss', { id: 'f' }), safe(-6.4, 8, 's'), cabin(6.4, 8.8, 'red', 'ss')],
    bridges: [['a', 'b'], ['c', 'd'], ['e', 'f']], paras: [{ r: 3.8, y: 5.6, a: .6, v: .34 }, { r: 3.8, y: 6.4, a: 3.7, v: .34 }],
    grass: [[6.4, -.6, 5.8, 2.4, 3, 4.6], [-3, 4.6, -2.6, 9.6]], props: [['tree', -7, -11.2], ['tree', 7, -11.2], ['tree', 2.2, 11.2]], guys: [[5.9, 2.4, 's'], [2.6, .6, 'f'], [-2.7, 9.2, 'b', -2.7, 7], [4, 9.4, 'g']] },
  { name: 'The fortress', m: 16, par: 10, isle: { box: [7.9, 12.8], round: 1.6 }, tip: 'Everything you have learned',
    builds: [
      at(0, -10).base(2.6, 1.7, 1.8).legs('straw', [[-1.7, 1]], 2).legs('ice', [[1.7, 1]], 2).legs('col', [[-1.7, -1], [1.7, -1]], 2).up(2).deck(2.6, 1.7).brick(2.4, 1.5, { men: 'sgsgs' }).deck(2.3, 1.45).legs('straw', [[0, .2]], 1.6).up(1.6).deck(1.6, 1.2).room(1.45, 1.1, { men: 'sss' }).roof(1.85, 1.5, 'plum', { h: 1.6 }),
      at(-6, -8.8).base(1, 1, 1.2).room(1, .95, { men: 's', trim: 'red' }).room(.95, .9, { men: 'ss' }).roof(1.25, 1.2, 'red'), at(6, -8.8).base(1, 1, 1.2).room(1, .95, { men: 'f', trim: 'red' }).room(.95, .9, { men: 'ss' }).roof(1.25, 1.2, 'red'),
      at(-3.6, -4.8).room(1.3, 1, { men: 'ss', trim: 'teal' }).deck(1.4, 1.1).tank(-.7).tank(.7).up(1.15).deck(1.4, 1.1, { rail: true, men: 'ss' }), at(3.6, -4.8).room(1.3, 1, { men: 'sb', trim: 'teal' }).room(1.1, .95, { men: 'g', trim: 'teal' }).roof(1.45, 1.3, 'teal'),
      hut(-6.4, -.6, 'plum', 'ss', 'ice'), hut(6.4, -.6, 'plum', 'gs'), ...row(-3.4, 2.4, ['s', 'ss'], ['red', 'teal']), ...row(3.6, 3, ['ss', 's'], ['teal', 'red']), safe(-6.4, 6, 's'), post(0, 6, 'sb'), stilts(-3.2, 9.4, 'red', -1, 'gs'), heavy(4, 8.8, 'ss', 'plum')],
    paras: [{ r: 4.6, y: 6, a: 0, v: .34, z: 0 }, { r: 4.6, y: 6.8, a: 2.1, v: .34, z: 0 }, { r: 4.6, y: 6.4, a: 4.2, v: .34, z: 0 }],
    grass: [[-1.8, 2.4, 2.4, 3], [0, 2.6, 0, 6], [3.6, -4.8, 1.4, -2.6, .4, -2.4], [4, 8.8, 7, 6.6]], props: [['works', 0, -2.4], ['tree', -6.8, 11.4], ['tree', 6.8, 11.4]], guys: [[.2, .4, 'f'], [.2, 4, 's'], [6.6, 6.8, 'g'], [-.4, 11.7, 'b', 2.6, 11.7]] },
];
root.STRIKE_KIT = { at, FOUR, hut, barn, cabin, tower, stilts, post, row, heavy, bunker, safe, OVAL };      // for other maps, see layers/
root.STRIKE_LEVELS = LEVELS; if (typeof module !== 'undefined' && module.exports) module.exports = LEVELS;
})(typeof globalThis !== 'undefined' ? globalThis : this);
