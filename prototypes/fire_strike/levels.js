/* Fire Strike: the levels. x goes right, z comes towards the player, 0, 0 is the middle of the map. The houses are in kit.js, map shapes, layers and ramps in land.js.

   isle      the shape of the map.   layers: higher ground on top, from low to high, always further back so that nothing hides behind it. A layer may be written larger than the map
   ramps     [x, z, x2, z2, half width] from low to high ground
   builds    the houses.   bridges: pairs of ids, a bridge between two rooms
   grass     [x, z, x, z, ...]   a carpet of dry grass along these points, under houses it is left out. Fire only gets from one house to another through grass, a bridge, or walls
             that touch (row, twins). So leave more than .7 between houses that are not meant to burn together
   guys      [x, z, letter, x2, z2]   on the ground, a walker goes to x2, z2 and back
   paras     { r, y, v, a, x, z, flat }   paratroopers: how wide they circle, how high, how fast, where they start, the middle
   props     [kind, x, z]   tnt, gas, works (fireworks), tree. All of them burn
   m         how many shots.   par: shots for three stars, 1 if left out.   pitch: how far the camera looks down, if not 16 degrees
   The camera never turns and always shows the whole map on an upright phone. So a narrow and long map is what makes everything on it big: stay under 6.4 to each side.
   It looks almost straight at the map (16 degrees), so a house hides everything behind it on the same ground. Therefore: one row of houses on each layer, layers 2.2 or more apart, the tall houses
   at the back, and a ramp at least 1.7 times as long as it is high, or no grass grows on it.
   After changing anything here: tools/check_layers.js finds houses on an edge, tools/check_levels.js tells how hard it is */
(function (root) {
const K = root.STRIKE_KIT || require('./kit.js'), { OVAL, house, hall, tower, hut, twins, pavilion, lookout, keep, icy, split, high, onIce, onPost, drop, stand, tankHouse, tankTower, row, heavy } = K;
/* Ground from the back of the map to a line, given from right to left */
const back = (y, line, round = 2) => ({ y, poly: [[-9, -14], [9, -14], ...line], round });
const LEVELS = [
  { name: 'First strike', m: 4, par: 3, isle: { poly: OVAL(4.8, 5.3), round: 0 }, tip: 'Tap the orange beams',
    layers: [{ y: 2.2, poly: OVAL(4.3, 3), round: 0, z: -2 }],
    builds: [high(0, -2.3, 'orange', 'brown', 'sbs', 'ss', { up: 2 }), house(-2, 2.7, 'brown', 's'), house(2, 2.7, 'orange', 's')],
    props: [['tree', -3.2, -1.7], ['tree', 3.3, -1.8]] },
  { name: 'Dry grass', m: 4, par: 2, isle: { box: [5.3, 6], round: 1.6 }, tip: 'Fire runs through dry grass, up to the fireworks',
    layers: [back(2.4, [[9, .5], [2.4, .1], [-2.4, .1], [-9, .5]], 2.4)], ramps: [[0, 4.4, 0, -.3, 1]],
    builds: [house(-3.5, -3, 'brown', 's', { above: 's' }), tower(0, -3.5, 'orange', 'orange', 'b', { up: 2.8 }), house(3.5, -3, 'brown', 's', { above: 's' }), house(-3.5, 2.7, 'orange', 'ss'), house(3.5, 2.7, 'brown', 's', { top: 'flat' })],
    grass: [[-3.5, 4.2, 3.5, 4.2], [0, 4.2, 0, -.9, -3.3, -1.3], [0, -1, .6, -1]], props: [['works', 1.2, -1.1]], guys: [[-1.5, 4.2, 's'], [1.5, 5.4, 'b', -1.5, 5.4]] },
  { name: 'Side by side', m: 5, par: 3, isle: { box: [5.7, 6], round: 1.4 }, tip: 'Houses that touch burn together',
    layers: [back(2.4, [[9, .6], [.6, .5], [-1.6, -.1], [-9, -.1]], 1.6)],
    builds: [...row(-2.2, -3, 'brown', ['s', 's', 'b'], ['red', 'brown', 'terra'], { above: ['s', '', 's'] }), tower(3.7, -3, 'orange', 'brown', 's', { up: 2.6 }), ...twins(-2.2, 2.8, 'orange', 'ss', 's'), stand(3.9, 2.8, 'brown', 'bs', 1.5)],
    grass: [[.6, 3.4, 3.7, 3.8]], props: [['works', 1.8, 5]], guys: [[1.8, 3.5, 's'], [-3.6, 5.2, 'b', -.4, 5.2]] },
  { name: 'Big bang', m: 5, par: 2, isle: { box: [5.8, 6.1], round: 1.2 }, tip: 'TNT breaks stone. The grass is the fuse',
    layers: [back(2.4, [[9, .2], [3, .2], [1.4, .6], [-1.4, .6], [-3, .2], [-9, .2]], 1.6)], ramps: [[-1.9, 4.5, -1.9, -.2, .8], [1.9, 4.5, 1.9, -.2, .8]],
    builds: [hall(0, -3.4, 'stone', 'sbs', { above: 'ss', aboveMat: 'brown' }), tower(-4.3, -2.6, 'stone', 'stone', 's', { up: 2.2 }), tower(4.3, -2.6, 'stone', 'stone', 's', { up: 2.2 }), house(-4.2, 2.6, 'brown', 'ss'), house(4.2, 2.6, 'orange', 'sb')],
    grass: [[-4.2, 4.1, -1.9, 4.3, -1.9, -.7], [4.2, 4.1, 1.9, 4.3, 1.9, -.7]], props: [['tnt', -2.2, -1.4], ['tnt', 2.2, -1.4]], guys: [[-1.9, 3.4, 's'], [1.4, 5.5, 'b', -1.4, 5.5]] },
  /* 5 is the first hard one, 6 to 9 are around that */
  { name: 'The knights', m: 10, par: 5, isle: { box: [5.9, 7.7], round: 2.6 }, tip: 'A knight loses his shield first',
    layers: [back(2.3, [[9, 1.7], [3, 2.2], [-3, 2.2], [-9, 1.7]], 3), { y: 4.6, poly: OVAL(4.6, 3.2), round: 0, z: -5.6 }], ramps: [[1.7, 6, 1.7, 1.7, .9]],
    builds: [high(0, -5.8, 'orange', 'orange', 'sgs', 's', { up: 1.7, foot: 1.1 }), drop(-4, 1, 'brown', 'gs'), split(4, -.2, ['post', 'post'], 'brown', 's', { up: 2.1 }), house(0, -.4, 'brown', 'gs', { above: 's' }), house(-4.1, 4.4, 'brown', 'ss'), house(4.1, 4.4, 'orange', 'sb')],
    grass: [[4.1, 5.9, 1.7, 6, 1.7, 1.5, .5, 1.1]], props: [['works', -1.6, 4.2], ['tree', -4.8, -3], ['tree', 4.8, -3.2]], guys: [[1.7, 5.2, 's'], [-.2, 5, 'g'], [-1.8, 7, 'b', 1.6, 7]] },
  { name: 'Thin ice', m: 9, par: 4, isle: { poly: [[-3.4, -7.8], [3.4, -7.8], [5.9, -5.2], [5.9, 4.8], [3.4, 7.7], [-3.4, 7.7], [-5.9, 4.8], [-5.9, -5.2]], round: 1 }, tip: 'Break the ice on one side, the house falls that way',
    layers: [back(2.3, [[9, 1.7], [2.6, 2.2], [0, 1.6], [-2.6, 2.2], [-9, 1.7]], 2.4), back(4.6, [[9, -4.4], [4, -3.2], [0, -2.8], [-4, -3.2], [-9, -4.4]], 2)], ramps: [[0, 5.9, 0, 1.2, .9]],
    builds: [icy(0, -5.6, 'stone', 'sss', { above: 'ss', aboveMat: 'brown', up: 1.7 }), onIce(-4.1, -.7, 'stone', 's', { up: 1.5 }), onPost(4.1, -.7, 'brown', 'ss', { up: 1.7 }), house(-3.9, 4.1, 'brown', 'ss'), house(3.9, 4.1, 'orange', 'sb')],
    grass: [[-3.9, 5.6, 3.9, 5.6], [0, 5.6, 0, .9, 1, .7]], props: [['works', 1.7, .5], ['tree', -4, -5.6], ['tree', 4, -5.6]], guys: [[1.6, 5.6, 's'], [-1.4, 5.7, 's'], [-2.2, -1.2, 'b', 2.2, -1.2]] },
  { name: 'Gas station', m: 10, par: 5, isle: { box: [6.1, 7.8], round: 2 }, tip: 'Gas spreads the fire wide',
    layers: [back(2.3, [[9, 2.2], [2.4, 2.2], [.6, 1.7], [-9, 1.7]], 1.8), back(4.6, [[9, -3.2], [1, -3.2], [-1, -2.7], [-9, -2.7]], 1.6)], ramps: [[-.5, 5.9, -.5, 1.4, .9]],
    builds: [tower(-4.6, -5.4, 'brown', 'brown', 's', { up: 3 }), hall(-1, -5.6, 'orange', 'sbs', { above: 's' }), pavilion(4.1, -5.5, 'brown', 'ss'), house(-4.4, -.5, 'brown', 'ss'), split(1.4, -.7, ['post', 'post'], 'brown', 'sb', { up: 2 }), house(4.7, -.7, 'stone', 'g', { top: 'flat', trim: 'red' }), house(4.8, 4.2, 'brown', 'ss'), ...row(-3.7, 4, 'brown', ['s', 'ss'], ['red', 'brown']), house(1.75, 4.2, 'brown', 'gs')],
    grass: [[-2.6, 5.5, 1.7, 5.7], [-.5, 5.7, -.5, 1, -1.4, .7]], props: [['gas', -2, .5]], guys: [[-.5, 4.9, 's'], [-2, 7.1, 'b', 1.8, 7.1]] },
  { name: 'Eyes up', m: 10, par: 6, isle: { box: [6.1, 7.9], round: 2.8 }, tip: 'Hit flyers directly, or light the fireworks',
    layers: [back(2.3, [[9, 1.6], [3, 2.2], [-3, 2.2], [-9, 1.6]], 3), { y: 4.6, poly: OVAL(5.1, 3.2), round: 0, z: -5.8 }], ramps: [[-.4, 6, -.4, 1.7, .9]],
    builds: [high(1, -6, 'brown', 'brown', 'sbs', 's', { up: 1.6, foot: 1.1 }), tower(-3, -5.5, 'orange', 'orange', 's', { up: 2.4 }), split(4.3, -.6, ['post', 'post'], 'brown', 'ss', { up: 2 }), hut(-3.8, -.3, 'brown', 'ss'), house(.6, -.7, 'stone', 'g', { above: 's', aboveMat: 'brown' }), ...row(-3.7, 4.1, 'orange', ['s', 'b']), pavilion(3.2, 4.4, 'brown', 'sgs')],
    paras: [{ r: 3.6, y: 8.6, a: 0, v: .42 }, { r: 3.6, y: 9.8, a: 2.1, v: .42 }, { r: 3.6, y: 9.2, a: 4.2, v: .42 }],
    grass: [[-2.6, 5.6, -.4, 5.8, -.4, 1.4, -2.8, 1.3]], props: [['works', 2.2, 1.1]], guys: [[-.4, 5, 's'], [-1.8, 7.2, 'b', 1.6, 7.2]] },
  { name: 'Fire brigade', m: 9, par: 5, isle: { poly: [[0, -8.6], [6.1, -6.4], [6.1, 5], [0, 8.4], [-6.1, 5], [-6.1, -6.4]], round: 1.6 }, tip: 'A firefighter can only stop one fire at a time',
    layers: [back(2.3, [[9, 1.6], [3, 2.2], [0, 1.7], [-3, 2.2], [-9, 1.6]], 2.6), back(4.6, [[9, -4], [4.4, -3.2], [0, -2.8], [-4.4, -3.2], [-9, -4]], 2)], ramps: [[0, 6, 0, 1.3, .9]],
    builds: [hall(1.1, -5.7, 'brown', 'sbs', { above: 'ss' }), tower(-3, -5.6, 'brown', 'brown', 's', { up: 2.6 }), house(-4.5, -.6, 'orange', 'ss', { above: 'f' }), split(4.4, -.6, ['post', 'post'], 'brown', 'fs', { up: 1.9 }), ...row(0, -.7, 'brown', ['s', 'ss'], ['terra', 'red']), hut(-3.4, 4, 'orange', 'ss'), house(3.4, 4.1, 'brown', 'gs')],
    grass: [[-3.4, 5.5, 3.4, 5.6], [0, 5.6, 0, 1], [-4.5, 1, 1.8, 1]], props: [['works', 1.7, 6.6]], guys: [[-1.6, 4, 'f'], [0, 4.7, 's'], [-2.2, 6.7, 'b', .2, 7.1]] },
  /* From here on: big maps */
  { name: 'The hill', m: 11, par: 7, isle: { box: [6.3, 9.5], round: 3.6 }, tip: 'Steel never breaks. Burn what is below it',
    layers: [back(2.2, [[9, 3.5], [4, 4.4], [-4, 4.4], [-9, 3.5]], 3), back(4.4, [[9, -1.4], [3.4, -.4], [-3.4, -.4], [-9, -1.4]], 3), { y: 6.6, poly: OVAL(4.6, 3), round: 0, z: -7.4 }], ramps: [[-1.7, 8.2, -1.7, 3.9, .9], [-1.8, 3.2, -1.8, -.9, .6]],
    builds: [high(0, -7.5, 'orange', 'brown', 'sgs', 'ss', { up: 1.5 }), drop(-4, -1.5, 'brown', 'ss'), house(.9, -2.7, 'brown', 'sb'), house(-3.9, 1.7, 'orange', 'ss'), ...row(1, 1.7, 'brown', ['ss', 'b'], ['red', 'terra']), heavy(4.4, -2.8, 'gs', 'brown'), house(-4, 6.4, 'orange', 'sb'), split(4.3, 6.2, ['post', 'post'], 'brown', 'ss', { up: 1.7 }), stand(.7, 6.9, 'brown', 'bs', 1.3)],
    grass: [[-4, 7.8, -1.7, 8, -1.7, 3.4, .2, 3.2], [-1.8, 3.2, -1.8, -1, .8, -1.2]], paras: [{ r: 3.6, y: 11.5, a: .5, v: .36, z: -1 }], props: [['works', 2.4, 8.5], ['tree', -3.2, -7.4], ['tree', 3.2, -7.4]], guys: [[-3.3, 3.4, 'f'], [-1.7, 7, 's'], [-1.4, 8.9, 'b', 1.2, 8.9]] },
  { name: 'Big stairs', m: 14, par: 8, isle: { box: [6.4, 9.5], round: 1.4 }, tip: 'A broken tub of water puts the fire out',
    layers: [back(2.2, [[9, 4.5], [1, 4.5], [-1, 4], [-9, 4]], 1.2), back(4.4, [[9, -.1], [1.4, -.1], [-.6, -.5], [-9, -.5]], 1.2), back(6.6, [[9, -5], [0, -5], [-2, -4.7], [-9, -4.7]], 1.2)], ramps: [[1.9, 8.3, 1.9, 4.1, .9], [1.9, 3.7, 1.9, -.6, .8], [1.9, -1.2, 1.9, -5.4, .7]],
    builds: [K.at(-3.4, -7.2).base(1.8, .85, .5).legs('iron', [[-1.2, 0]], 1.8).legs('post', [[1.1, 0]], 1.8, .45).up(1.8).plate(1.9, 1.15).vault(1.7, 1.05, { men: 'sgs' }).lid(1.9, 1.25, 'slate', { stone: true }), tower(.3, -7.4, 'brown', 'brown', 's', { up: 2.8 }), onIce(4.6, -7.2, 'stone', 'ss', { up: 1.7 }),
      ...row(-4, -2.9, 'brown', ['ss', 's']), tankHouse(-.1, -2.9, 'brown', 'ss'), house(4.7, -2.9, 'orange', 'gs'), house(-4.7, 1.6, 'brown', 'sb'), stand(-1.5, 1.8, 'brown', 'bs', 1.7), house(4.7, 1.6, 'stone', 'gs', { top: 'flat', trim: 'brown' }), ...row(-3, 6.3, 'orange', ['s', 'ss', 'b']), house(4.6, 6.4, 'brown', 'gs')],
    grass: [[4.6, 7.8, 1.9, 8, 1.9, -5.2, .9, -5.9], [1.9, -1.4, 4.6, -1.4]], paras: [{ r: 4, y: 11.6, a: 2, v: .36, z: -1 }], props: [['works', -.6, 8.5], ['tnt', 3.2, 3.3]], guys: [[1.9, 7, 's'], [3.4, -1.4, 'f'], [-5, 8.6, 'b', -2.2, 8.6], [.2, 3.1, 's']] },
  { name: 'The valley', m: 12, par: 8, isle: { box: [6.4, 9.7], round: 2 }, tip: 'Bridges carry the fire from hill to hill',
    layers: [back(1.1, [[9, 1.2], [-9, 1.2]], 1), back(2.2, [[9, -3.4], [-9, -3.4]], 1), { y: 3, poly: [[-9, -14], [-1.8, -14], [-1.7, -5], [-1.9, 0], [-2.4, 3.4], [-9, 3.8]], round: 1.6 }, { y: 3, poly: [[1.8, -14], [9, -14], [9, 3.8], [2.4, 3.4], [1.9, 0], [1.7, -5]], round: 1.6 }, { y: 5.8, poly: [[-9, -14], [-2, -14], [-2.1, -5.4], [-3, -3.2], [-9, -2.8]], round: 1.4 }, { y: 5.8, poly: [[2, -14], [9, -14], [9, -2.8], [3, -3.2], [2.1, -5.4]], round: 1.4 }], ramps: [[-5.2, 8.5, -5.2, 3.2, .7], [5.2, 8.5, 5.2, 3.2, .7], [0, 3.6, 0, .8, .9], [0, -1, 0, -3.8, .9]],
    builds: [house(-3.9, -6, 'brown', 'ss', { id: 'a', above: 's' }), house(3.9, -6, 'brown', 'gb', { id: 'b', above: 's' }), house(0, -7.4, 'orange', 's', { above: 's' }), house(-3.9, 1, 'brown', 'sb', { id: 'c', above: 's' }), house(3.9, 1, 'brown', 'ss', { id: 'd', above: 's' }), hut(-2.7, 6.2, 'orange', 'sb'), split(2.9, 6.2, ['post', 'post'], 'steel', 'ss', { up: 1.6 })],
    bridges: [['a', 'b'], ['c', 'd']], paras: [{ r: 3.4, y: 10, a: 0, v: .36 }, { r: 3.4, y: 11.2, a: 3.1, v: .36 }],
    grass: [[-2.7, 7.7, -5.2, 8.2, -5.2, 2.8, -4.2, 2.5], [5.2, 8.2, 5.2, 2.8, 4.2, 2.5], [0, 4.4, 0, -6]], props: [['works', 0, 5.2], ['gas', 0, .1]], guys: [[2.9, 8.3, 'g'], [0, -5, 's'], [5.2, 7.2, 's'], [1.5, 7.2, 'f'], [-2.2, 9.1, 'b', 2, 9.1], [-1, 7.3, 'g']] },
  { name: 'Round village', m: 13, par: 7, isle: { box: [6.4, 9.3], round: 3.4 }, tip: 'Light one hut, its neighbour burns too',
    layers: [back(2.2, [[9, 3.3], [3, 4.1], [0, 3.6], [-3, 4.1], [-9, 3.3]], 2.6), back(4.4, [[9, -1.4], [3, -.8], [0, -.4], [-3, -.8], [-9, -1.4]], 3), { y: 6.6, poly: OVAL(4.4, 2.8), round: 0, z: -7.3 }], ramps: [[1.6, 8, 1.6, 3.5, .85]],
    builds: [lookout(0, -7.4, 'stone', 'stone', 'sgs', { bare: true, up: 2.4 }), pavilion(-3.8, -3.1, 'orange', 'sgs', { above: 's' }), hut(.1, -3, 'brown', 'ss', { above: 's' }), lookout(4.2, -3, 'brown', 'brown', 'ss', { up: 2 }), ...twins(-2.6, 1.4, 'orange', 'fs', 'b'), hut(4.5, 1.3, 'brown', 'ss'), ...twins(-2.8, 6.1, 'brown', 'gs', 's'), hut(4.3, 6.1, 'stone', 'ss', { top: 'flat', bare: true })],
    paras: [{ r: 3.2, y: 9.6, a: 0, v: .4, z: 1 }, { r: 3.2, y: 10.8, a: 3.1, v: .4, z: 1 }],
    grass: [[-.6, 7.5, 1.6, 7.8, 1.6, 3.3, -.4, 3]], props: [['tnt', 2.7, 8.3], ['works', -2.7, 3.2]], guys: [[1.6, 6.4, 's'], [3, 3.1, 'g'], [1.3, 1.2, 'f'], [-3.4, 8.4, 'b', -.4, 8.6]] },
  { name: 'Winding steps', m: 12, par: 8, isle: { box: [6.4, 9.7], round: 2.6 }, tip: 'Burn a post to drop the house',
    layers: [back(2.2, [[9, 3.7], [4.4, 4.7], [1.6, 4.2], [-1.4, 3.9], [-3.8, 4.6], [-9, 3.9]]), back(4.4, [[9, -1], [4.4, -.1], [2, -.5], [-1, -.8], [-3.2, -.2], [-9, -.8]]), back(6.6, [[9, -5.6], [4, -4.8], [1.2, -5.2], [-2.4, -4.8], [-9, -5.5]])], ramps: [[.1, 8.3, .1, 3.8, .9], [.3, 3.6, .3, -1.1, .85], [-1.9, -1.2, -1.9, -5.4, .75]],
    builds: [icy(.8, -7.4, 'stone', 'sgs', { above: 'ss', aboveMat: 'brown', up: 1.7 }), drop(4.7, -6.1, 'brown', 'ss'), house(-4.4, -7.3, 'brown', 'fs', { above: 's' }), hut(-4.5, -3, 'brown', 'ss'), stand(1.4, -3, 'brown', 'bs', 1.7), house(4.6, -3, 'orange', 'gs'), ...row(-3.7, 1.7, 'orange', ['ss', 's']), drop(4.5, 3.4, 'brown', 'gs'), ...row(-3.9, 6.4, 'brown', ['b', 'ss'], ['red', 'terra']), hut(2.4, 6.7, 'orange', 'sb'), heavy(5.1, 6.6, 'ss', 'brown')],
    grass: [[-2.9, 7.9, .1, 8.1, .1, 3.4, -2, 3.2], [.3, 3.4, .3, -1.2, 3.8, -1.4], [-4.2, -1.4, -1.9, -1.3, -1.9, -5.2, -3.6, -5.8]], paras: [{ r: 3.8, y: 11, a: 1, v: .4 }, { r: 3.8, y: 12.2, a: 4, v: .4 }], props: [['works', 2.1, 1.2], ['tnt', 2.6, 3.3]], guys: [[.1, 7, 's'], [-.9, 2.3, 'f'], [-4.6, 8.8, 'b', -1.6, 8.8]] },
  { name: 'Castle mountain', m: 16, par: 10, isle: { box: [6.5, 9.9], round: 2.2 }, tip: 'Everything at once',
    layers: [back(2.2, [[9, 4.3], [3, 4.7], [1.6, 4.2], [-1.6, 4.2], [-3, 4.7], [-9, 4.3]], 1.8), back(4.4, [[9, -.5], [3.4, -.2], [1.8, -.7], [-1.8, -.7], [-3.4, -.2], [-9, -.5]], 1.8), { y: 6.6, poly: [[-6.1, -14], [6.1, -14], [5.9, -5.8], [3, -4.9], [-3, -4.9], [-5.9, -5.8]], round: 1.6 }], ramps: [[1.35, 8.6, 1.35, 4, .85], [1.2, 3.7, 1.2, -1, .8], [2, -1.2, 2, -5.4, .7]],
    builds: [K.at(0, -7.5).base(2.3, .95, .5).legs('post', [[-1.5, 0]], 1.6, .7).legs('ice', [[1.5, 0]], 1.6, .65).up(1.6).brick(2.1, 1.2, { men: 'sgsg', h: 1.65 }).deck(2.3, 1.4).room(1.4, 1.05, { men: 'sss' }).roof(1.75, 1.35, 'red', { h: 1.3 }), tower(-4.6, -7.3, 'brown', 'brown', 'f', { up: 2.8 }), tankTower(4.6, -7.2, 'brown', 2),
      house(-5.05, -3, 'brown', 'ss', { above: 's' }), ...row(-.94, -3.1, 'orange', ['s', 'ss'], null, { above: ['', 's'] }), heavy(4.4, -2.9, 'gs', 'brown'), split(-4.6, 1.8, ['post', 'post'], 'brown', 'ss', { up: 1.6 }), house(-1.3, 1.9, 'brown', 'ss'), house(3.9, 1.7, 'stone', 'gs'), ...row(-3.2, 6.6, 'brown', ['s', 'gs', 'b'], ['red', 'terra', 'brown']), pavilion(4.4, 6.8, 'brown', 'sgs')],
    grass: [[-.4, 8.1, 1.35, 8.3, 1.35, 3.6, -1, 3.4], [1.35, 8.3, 3.8, 8.6], [1.2, 3.4, 1.2, -1.2, -.4, -1.5], [1.2, -1.3, 2, -1.4, 2, -5.2, 4, -5.6]], paras: [{ r: 4.2, y: 10.6, a: 0, v: .34 }, { r: 4.2, y: 11.8, a: 2.1, v: .34 }, { r: 4.2, y: 11.2, a: 4.2, v: .34 }],
    props: [['tnt', 2.35, 3.3], ['works', -.2, 9.1]], guys: [[1.35, 7, 's'], [-3, 3.7, 'f'], [3.1, -1.2, 's'], [-5, 8.9, 'b', -2, 8.9]] },
];
root.STRIKE_LEVELS = LEVELS; if (typeof module !== 'undefined' && module.exports) module.exports = LEVELS;
})(typeof globalThis !== 'undefined' ? globalThis : this);
