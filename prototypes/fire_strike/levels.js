/* Fire Strike: the levels. x goes right, z comes towards the player, 0, 0 is the middle of the map. The houses are in kit.js, map shapes, layers and ramps in land.js.

   isle      the shape of the map.   layers: higher ground on top, from low to high, always further back so that nothing hides behind it. A layer may be written larger than the map
   ramps     [x, z, x2, z2, half width] from low to high ground
   builds    the houses.   bridges: pairs of ids, a bridge between two rooms
   grass     [x, z, x, z, ...]   a carpet of dry grass along these points, under houses it is left out. Fire only gets from one house to another through grass, a bridge, or walls
             that touch (row, twins). So leave more than .7 between houses that are not meant to burn together
   guys      [x, z, letter, x2, z2]   on the ground, a walker goes to x2, z2 and back
   paras     { r, y, v, a, x, z, flat }   paratroopers: how wide they circle, how high, how fast, where they start, the middle
   props     [kind, x, z]   tnt, gas, works (fireworks), tree. All of them burn
   m         how many shots.   par: shots for three stars, 1 if left out.   pitch: how far the camera looks down, if not .62
   The camera never turns and always shows the whole map on an upright phone. So a narrow and long map is what makes everything on it big: stay under 6.4 to each side.
   After changing anything here: tools/check_layers.js finds houses on an edge, tools/check_levels.js tells how hard it is */
(function (root) {
const K = root.STRIKE_KIT || require('./kit.js'), { OVAL, house, hall, tower, hut, twins, pavilion, lookout, keep, icy, split, high, onIce, onPost, drop, stand, tankHouse, tankTower, row, heavy } = K;
/* Ground from the back of the map to a line, given from right to left */
const back = (y, line, round = 2) => ({ y, poly: [[-9, -14], [9, -14], ...line], round });
const LEVELS = [
  { name: 'First strike', m: 4, par: 3, isle: { poly: OVAL(4.7, 6.3), round: 0 }, tip: 'Tap the orange beams',
    layers: [{ y: 1.2, poly: OVAL(4.3, 3.7), round: 0, z: -2.3 }],
    builds: [high(0, -2.7, 'orange', 'brown', 'sbs', 'ss', { up: 1.6 }), house(-1.95, 3.1, 'brown', 's'), house(1.95, 3.1, 'orange', 's')],
    props: [['tree', -3.1, -1.4], ['tree', 3.2, -1.6]] },
  { name: 'Dry grass', m: 4, par: 2, isle: { box: [5.2, 7.5], round: 1.6 }, tip: 'Fire runs through dry grass, up to the fireworks',
    layers: [back(1.2, [[9, -.4], [2.4, .6], [-2.4, .6], [-9, -.4]], 2.4)], ramps: [[0, 3, 0, -.4, 1]],
    builds: [house(-3.4, -2.9, 'brown', 'ss'), hut(0, -5.4, 'orange', 'sb'), house(3.4, -2.9, 'brown', 's'), house(-3.4, 4.4, 'orange', 'ss'), house(3.4, 4.4, 'brown', 's', { top: 'flat' })],
    grass: [[-3.4, 4.4, 3.4, 4.4], [0, 4.4, 0, -1.8, -2.2, -2.6], [.9, -5.2, 3.2, -3.4]], props: [['works', .9, -2.3], ['tree', -4.3, -6], ['tree', 4.3, -6.2]], guys: [[-1.3, 4.4, 's'], [1.4, 6.4, 'b', -1.4, 6.4]] },
  { name: 'Side by side', m: 5, par: 2, isle: { box: [5.5, 7.7], round: 1.4 }, tip: 'Houses that touch burn together',
    layers: [back(1.2, [[9, 1.3], [.4, 1.3], [-1.8, -.8], [-9, -.8]], 1.6)],
    builds: [...row(-2, -5, 'brown', ['s', 'ss', 'b'], ['red', 'brown', 'terra']), tower(3.9, -5, 'brown', 'brown', 's'), ...twins(2.2, -.8, 'orange', 'ss', 's'), ...row(-2.1, 3.7, 'orange', ['ss', 'b', 's']), stand(3.9, 3.9, 'brown', 'bs')],
    grass: [[3.9, -4.8, 4.1, -1], [1, 3.8, 3.9, 4]], props: [['works', 1.9, 6.3], ['tree', -4.5, 1]], guys: [[2, 3.9, 's']] },
  { name: 'Big bang', m: 5, par: 2, isle: { box: [5.6, 7.9], round: 1.2 }, tip: 'TNT breaks stone. The grass is the fuse',
    layers: [back(1.2, [[9, .6], [3, .6], [1.4, 1.6], [-1.4, 1.6], [-3, .6], [-9, .6]], 1.6)], ramps: [[-1.9, 3.9, -1.9, .2, .8], [1.9, 3.9, 1.9, .2, .8]],
    builds: [hall(0, -4.9, 'stone', 'sbs', { trim: 'red' }), house(-4, -2.4, 'stone', 'ss'), house(4, -2.4, 'stone', 'ss', { top: 'flat' }), house(-3.9, 5, 'brown', 'ss'), house(3.9, 5, 'orange', 'sb')],
    grass: [[-3.9, 5, -2, 4.4, -1.9, -1.8], [3.9, 5, 2, 4.4, 1.9, -1.8]], props: [['tnt', -2, -2.6], ['tnt', 2, -2.6], ['tree', -4.7, 1.9], ['tree', 4.7, 1.9]], guys: [[-1.9, 3, 's'], [1.4, 6.8, 'b', -1.4, 6.8]] },
  /* 5 is the first hard one, 6 to 9 are around that */
  { name: 'The knights', m: 10, par: 5, isle: { box: [5.8, 9.2], round: 3.4 }, tip: 'A knight loses his shield first',
    layers: [back(1.2, [[9, 2.4], [3, 3.2], [-3, 3.2], [-9, 2.4]], 3), { y: 2.4, poly: OVAL(4.3, 3.3), round: 0, z: -6 }], ramps: [[1.9, 6, 1.9, 2.6, .9]],
    builds: [high(0, -6.6, 'orange', 'orange', 'sgs', 's', { up: 1.2 }), drop(-4, 1.7, 'brown', 'gs'), split(3.95, .3, ['post', 'post'], 'brown', 's'), house(0, .4, 'brown', 'gs'), house(-4, 5.6, 'brown', 'ss'), house(4, 5.6, 'orange', 'sb')],
    grass: [[4, 5.6, 1.9, 6, 1.9, 2.4, .6, 1.6]], props: [['works', -1.1, 4.9], ['tree', -4.9, -3], ['tree', 4.9, -3.2]], guys: [[1.9, 5.4, 's'], [.2, 6.6, 'g'], [-1.6, 8, 'b', 1.6, 8]] },
  { name: 'Thin ice', m: 9, par: 4, isle: { poly: [[-3, -9], [3, -9], [5.8, -6.2], [5.8, 6], [3, 9.2], [-3, 9.2], [-5.8, 6], [-5.8, -6.2]], round: 1 }, tip: 'Break the ice on one side, the house falls that way',
    layers: [back(1.2, [[9, 2], [2.6, 2.4], [0, .8], [-2.6, 2.4], [-9, 2]], 2.4), back(2.4, [[9, -5.2], [4, -3.9], [0, -3.5], [-4, -3.9], [-9, -5.2]], 2)], ramps: [[0, 3.8, 0, -.2, .9]],
    builds: [icy(0, -6.2, 'stone', 'sss', { trim: 'red' }), onIce(-4.1, -1.2, 'stone', 's'), onPost(4.1, -1.2, 'brown', 'ss'), house(-3.9, 4.9, 'brown', 'ss'), house(3.9, 4.9, 'orange', 'sb'), hut(0, 7.4, 'brown', 'ss')],
    grass: [[-3.9, 4.9, 3.9, 4.9], [0, 4.9, 0, -.5, 1.2, -.6]], props: [['works', 1.7, -.6], ['tree', -4.2, -6.2], ['tree', 4.2, -6.2]], guys: [[1.6, 4.9, 's'], [-1.4, 5, 's'], [-2, -2.4, 'b', 2, -2.4]] },
  { name: 'Gas station', m: 9, par: 5, isle: { box: [6, 9.1], round: 2.2 }, tip: 'Gas spreads the fire wide',
    layers: [back(1.2, [[9, 2.6], [2.4, 2.6], [.8, 1.2], [-9, 1.2]], 1.8), back(2.4, [[9, -4.6], [1, -4.6], [-1, -3.4], [-9, -3.4]], 1.6)], ramps: [[-.6, 4.6, -.6, .4, .9]],
    builds: [tower(-4.7, -6.2, 'brown', 'brown', 's'), hall(-.6, -6.6, 'orange', 'sbs'), pavilion(4.1, -6.6, 'brown', 'ss'), house(-4.4, -.8, 'brown', 'ss'), split(1.2, -1.2, ['post', 'post'], 'brown', 'sb'), house(4.7, -1.2, 'stone', 'g', { top: 'flat', trim: 'red' }), onPost(4.7, 5.8, 'orange', 'ss'), ...row(-3.7, 6, 'brown', ['s', 'ss'], ['red', 'brown']), house(1.35, 6.2, 'brown', 'gs')],
    grass: [[-1.7, 6.2, .4, 6.2], [-.6, 6, -.6, -.2, -1.6, -.8]], props: [['gas', -1.9, -1.2], ['tree', -4.9, 2.6]], guys: [[-.6, 5.4, 's'], [-1.8, 8.2, 'b', 1.8, 8.2]] },
  { name: 'Eyes up', m: 10, par: 6, isle: { box: [6, 9.3], round: 3.6 }, tip: 'Hit flyers directly, or light the fireworks',
    layers: [back(1.2, [[9, 1.6], [3, 2.9], [-3, 2.9], [-9, 1.6]], 3), { y: 2.4, poly: OVAL(4.5, 3.2), round: 0, z: -6.4 }], ramps: [[-.4, 5.8, -.4, 2.2, .9]],
    builds: [high(0, -6.9, 'brown', 'brown', 'sbs', 's', { up: 1.1 }), tower(-4.4, -2.9, 'orange', 'orange', 's'), split(4.1, -1.3, ['post', 'post'], 'brown', 'ss'), hut(-3.7, .7, 'brown', 'ss'), house(.5, -.7, 'stone', 'g'), ...row(-3.5, 6, 'orange', ['s', 'b']), pavilion(3, 6.2, 'brown', 'sgs')],
    paras: [{ r: 3.4, y: 6.4, a: 0, v: .42 }, { r: 3.4, y: 7.4, a: 2.1, v: .42 }, { r: 3.4, y: 6.8, a: 4.2, v: .42 }],
    grass: [[-1.4, 6, -.4, 5.9, -.4, 1.8, -2.4, 1.1]], props: [['works', 1.5, 1.9]], guys: [[-.4, 5.4, 's'], [-1.6, 8.3, 'b', 1.6, 8.3]] },
  { name: 'Fire brigade', m: 9, par: 5, isle: { poly: [[0, -9.8], [6, -7], [6, 6], [0, 9.6], [-6, 6], [-6, -7]], round: 1.6 }, tip: 'A firefighter can only stop one fire at a time',
    layers: [back(1.2, [[9, 1.8], [3, 2.8], [0, 1.2], [-3, 2.8], [-9, 1.8]], 2.6), back(2.4, [[9, -6], [4.4, -4.8], [0, -4.4], [-4.4, -4.8], [-9, -6]], 2)], ramps: [[0, 4.2, 0, .2, .95]],
    builds: [hall(0, -6.7, 'brown', 'sbs'), house(-4.4, -1.8, 'orange', 'ss'), house(4.4, -1.8, 'brown', 'fs'), ...row(0, -2.2, 'brown', ['s', 'ss'], ['terra', 'red']), tower(-4.6, 3.8, 'brown', 'brown', 'f'), hut(-2.1, 6.1, 'orange', 'ss'), house(1.2, 6.3, 'brown', 'gs'), split(4.5, 4.8, ['post', 'post'], 'brown', 'sb')],
    grass: [[-1.1, 6.2, .2, 6.2], [-.4, 6, 0, 4.2, 0, -.6], [-4.3, -.3, 4.3, -.3]], props: [['works', -2.2, 1.5], ['tree', -3.6, -6.2], ['tree', 3.6, -6.2]], guys: [[1.5, 1.2, 'f'], [0, 3.7, 's'], [-1.3, 8.2, 'b', 1.3, 8.3]] },
  /* From here on: big maps */
  { name: 'The hill', m: 11, par: 7, isle: { box: [6.2, 10.5], round: 4.2 }, tip: 'Steel never breaks. Burn what is below it',
    layers: [back(1.3, [[9, 2.8], [4, 4.1], [-4, 4.1], [-9, 2.8]], 3), { y: 2.6, poly: OVAL(5.1, 4.6), round: 0, z: -6.5 }], ramps: [[-1.8, 7.4, -1.8, 3.6, .95], [1, .4, 1, -2.8, .85]],
    builds: [high(0, -8.5, 'orange', 'brown', 'sgs', 'ss', { up: 1.2 }), drop(-2.2, -3.4, 'brown', 'ss'), house(-2.6, .3, 'orange', 'ss'), house(2.8, -4.8, 'brown', 'ss'), tower(-4.95, -2.2, 'brown', 'brown', 'b'), heavy(4.8, -.9, 'gs', 'brown'), ...row(1.7, 2.4, 'brown', ['ss', 'b'], ['red', 'terra']), house(-4.1, 7, 'orange', 'sb'), split(4.2, 6.8, ['post', 'post'], 'brown', 'ss'), stand(.8, 7.4, 'brown', 'bs')],
    grass: [[-4.1, 7, -1.8, 7.2, -1.8, 3.6, -.4, 2.4], [1, 1, 1, -2.8, 2.4, -3.8]], paras: [{ r: 3.6, y: 8.4, a: .5, v: .36, z: -2 }], props: [['works', 2.35, 9], ['tree', -3.3, -8.6], ['tree', 3.3, -8.6]], guys: [[-2.4, 3, 'f'], [-1.9, 6.6, 's'], [-2.2, 9.6, 'b', 1.2, 9.6]] },
  { name: 'Big stairs', m: 14, par: 8, isle: { box: [6.3, 10.7], round: 1.4 }, tip: 'A broken tub of water puts the fire out',
    layers: [back(1.2, [[9, 5], [1, 5], [-1, 4], [-9, 4]], 1.2), back(2.4, [[9, -1], [1.4, -1], [-.6, -.2], [-9, -.2]], 1.2), back(3.6, [[9, -6.2], [0, -6.2], [-2, -5.4], [-9, -5.4]], 1.2)], ramps: [[2.4, 8, 2.4, 4.4, .9], [2.4, 2, 2.4, -1.6, .75], [2.4, -3.4, 2.4, -6.8, .7]],
    builds: [K.at(-3.2, -8.3).base(1.8, .85, .5).legs('iron', [[-1.2, 0]], 1.3).legs('post', [[1.1, 0]], 1.3, .45).up(1.3).plate(1.9, 1.15).vault(1.7, 1.05, { men: 'sgs' }).lid(1.9, 1.25, 'slate', { stone: true }), tower(.6, -8.6, 'brown', 'brown', 's'), onIce(4.6, -8.6, 'stone', 'ss'),
      ...row(-3.8, -3.1, 'brown', ['ss', 's']), tankHouse(.2, -3.5, 'brown', 'ss'), house(4.7, -3.6, 'orange', 'gs'), house(-4.6, 1.9, 'brown', 'sb'), stand(-1.4, 2, 'brown', 'bs'), house(4.8, 1.8, 'stone', 'gs', { top: 'flat', trim: 'brown' }), ...row(-2.9, 7.4, 'orange', ['s', 'ss', 'b']), house(4.7, 7.6, 'brown', 'gs')],
    grass: [[4.7, 7.6, 2.4, 7.8, 2.4, -1.8, 4.6, -3.2], [1.2, -3.2, 2.4, -3.6, 2.4, -6.8, 1.4, -8]], paras: [{ r: 4, y: 9, a: 2, v: .36, z: -1 }], props: [['works', 1.5, 9.5], ['tnt', 3.3, 2.7]], guys: [[2.4, 7, 's'], [3.4, -1.9, 'f'], [-4.4, 9.7, 'b', -.4, 9.7], [-1.2, -1.2, 's']] },
  { name: 'The valley', m: 15, par: 8, isle: { box: [6.3, 10.7], round: 2 }, tip: 'Bridges carry the fire from hill to hill',
    layers: [{ y: 1.4, poly: [[-9, -14], [-1.7, -14], [-1.6, -5], [-1.8, 0], [-2.4, 3.4], [-9, 3.8]], round: 1.6 }, { y: 1.4, poly: [[1.7, -14], [9, -14], [9, 2.8], [2.6, 2.4], [1.7, -1], [1.6, -6]], round: 1.6 }, { y: 2.8, poly: [[-9, -14], [-2, -14], [-2, -6.6], [-2.9, -4.4], [-9, -3.9]], round: 1.4 }, { y: 2.8, poly: [[2, -14], [9, -14], [9, -3.9], [3, -4.4], [2, -6.8]], round: 1.4 }], ramps: [[-4.5, 6.6, -4.5, 3, .7], [4.7, 5.6, 4.7, 2, .9]],
    builds: [house(-3.7, -9, 'brown', 'ss', { id: 'a' }), house(3.5, -9, 'brown', 'gb', { id: 'b' }), house(-4.8, -5.5, 'orange', 's'), split(4.5, -5.6, ['post', 'post'], 'steel', 'ss'), house(-4.6, -2.2, 'orange', 'ss'), house(-3.5, 1.4, 'brown', 'sb', { id: 'c' }), house(3.9, .4, 'brown', 'ss', { id: 'd' }), house(0, -9, 'orange', 's'), hut(-4.4, 8.3, 'orange', 'sb'), ...row(3.2, 8.2, 'brown', ['s', 'gs'], ['red', 'terra']), house(-1.1, 7.4, 'stone', 'ss')],
    bridges: [['a', 'b'], ['c', 'd']], paras: [{ r: 3.2, y: 7.4, a: 0, v: .36 }, { r: 3.2, y: 8.4, a: 3.1, v: .36 }],
    grass: [[-4.4, 8.3, -4.5, 2.8, -3.8, 2], [4.4, 7.6, 4.7, 5.6, 4.7, 1.8, 4, 1.2], [0, -8.8, 0, 2.8, .7, 3.9]], props: [['works', 1, 4.6], ['gas', 0, -4], ['tree', -5.4, -9.4], ['tree', 5.4, -9.4]], guys: [[3.3, -3.4, 's'], [5.2, -3, 's'], [0, -6.4, 'b', 0, -1.4], [0, 1.3, 'g'], [2.9, 4.4, 'f'], [-2, 9.8, 'b', 1.4, 9.9]] },
  { name: 'Round village', m: 13, par: 7, isle: { box: [6.3, 10.5], round: 4.4 }, tip: 'Light one hut, its neighbour burns too',
    layers: [back(1.2, [[9, 2.2], [3, 2.8], [0, 1.8], [-3, 3], [-9, 2.2]], 2.6), back(2.4, [[9, -4.6], [0, -3.6], [-9, -4.6]], 3)], ramps: [[1.6, 5.6, 1.6, 1.6, .85]],
    builds: [lookout(.6, -8.9, 'stone', 'stone', 'sgs', { bare: true }), ...twins(-2.8, -5.7, 'brown', 'ss', 's'), pavilion(3.8, -6, 'orange', 'sgs'), ...twins(-2.8, -.8, 'orange', 'fs', 'b'), lookout(4.5, -1.1, 'brown', 'brown', 'ss', { up: 1.2 }), ...twins(-2.9, 6.1, 'brown', 'gs', 's'), hut(4.1, 6.4, 'stone', 'ss', { top: 'flat', bare: true }), hut(.5, 8.9, 'orange', 'ss')],
    paras: [{ r: 3, y: 6, a: 0, v: .4, z: 3 }, { r: 3, y: 7, a: 3.1, v: .4, z: 3 }],
    grass: [[.2, 6, 1.6, 5.6, 1.6, 1.2, .2, -.2]], props: [['tnt', 2.2, 5.95], ['works', -2.8, 1.6]], guys: [[1.6, 3.2, 's'], [3.2, 1.3, 'g'], [2, -.6, 'f'], [-3.4, 8.8, 'b', -1, 9.2]] },
  { name: 'Winding steps', m: 13, par: 8, isle: { box: [6.3, 10.9], round: 3 }, tip: 'Burn the post: the house falls on what is below',
    layers: [back(1.2, [[9, 5], [4.4, 5.8], [1.6, 3.4], [-1.4, 2.8], [-3.8, 4.8], [-9, 4]]), back(2.4, [[9, -.2], [4.4, .6], [2, -1.8], [-1, -2.6], [-3.2, -.6], [-9, -1]]), back(3.6, [[9, -5.6], [4, -4.6], [1.2, -6], [-2.4, -5.2], [-9, -6.2]])], ramps: [[.2, 6.6, .2, 2.2, .95], [.2, 1, .2, -3, .9], [-2.3, -3, -2.4, -6.4, .8]],
    builds: [icy(.7, -8.8, 'stone', 'sgs', { trim: 'red' }), drop(4.5, -6.3, 'brown', 'ss'), house(-4.2, -8.2, 'brown', 'fs'), house(4.6, -2.3, 'orange', 'gs'), hut(-4.7, -3.3, 'brown', 'ss'), drop(4.6, 3.9, 'brown', 'gs'), ...row(-3.6, 1.2, 'orange', ['ss', 's']), ...row(-3.7, 8, 'brown', ['b', 'ss'], ['red', 'terra']), heavy(4.7, 8.2, 'ss', 'brown'), hut(1, 8.9, 'orange', 'sb')],
    grass: [[-1.6, 7.8, .2, 6.6, .2, 2.4, -1.4, 1.4], [.2, 1, .2, -3, 3.4, -2.6], [-4.4, -3.3, -2.3, -3.4, -2.4, -6.4, -3.6, -7.8]], paras: [{ r: 3.6, y: 8.2, a: 1, v: .4 }, { r: 3.6, y: 9.2, a: 4, v: .4 }], props: [['works', 2.4, -.4], ['tnt', 2.7, 2.6]], guys: [[1.4, 5.6, 's'], [2.7, 7, 'f'], [-3.8, 9.9, 'b', -1.4, 9.9], [1.8, 1.2, 's']] },
  { name: 'Castle mountain', m: 17, par: 10, isle: { box: [6.4, 11.3], round: 2.4 }, tip: 'Everything at once',
    layers: [back(1.2, [[9, 6], [3, 6.4], [1.6, 4.8], [-1.6, 4.8], [-3, 6.4], [-9, 6]], 1.8), back(2.4, [[9, .9], [3.4, 1.3], [1.8, -1], [-1.8, -1], [-3.4, 1.3], [-9, .9]], 1.8), { y: 3.6, poly: [[-6, -14], [6, -14], [5.8, -6.2], [3, -4.8], [-3, -4.8], [-5.8, -6.2]], round: 1.6 }], ramps: [[.85, 7.9, .85, 4.4, .8], [0, 2, 0, -1.8, .95], [-4.7, -3, -4.6, -6.9, .75]],
    builds: [K.at(0, -9.5).base(2.3, .95, .5).legs('post', [[-1.5, 0]], 1.3, .7).legs('ice', [[1.5, 0]], 1.3, .65).up(1.3).brick(2.1, 1.2, { men: 'sgsg', h: 1.65 }).deck(2.3, 1.4).room(1.4, 1.05, { men: 'sss' }).roof(1.75, 1.35, 'red', { h: 1.3 }), tower(-4.5, -8.6, 'brown', 'brown', 'f'), hut(4.65, -9.3, 'orange', 'ss'), stand(0, -6.4, 'brown', 'bs', .7),
      drop(-4.8, -.3, 'brown', 'ss'), tankHouse(2.4, -2.7, 'stone', 'ss'), heavy(5, -1.3, 'gs', 'brown'), ...row(-1.6, -3.1, 'orange', ['s', 'ss']), split(-4.5, 3.7, ['post', 'post'], 'brown', 'ss'), house(2.5, 2.6, 'stone', 'gs'), onIce(5, 4.2, 'stone', 'sb'), ...row(-3.15, 8.7, 'brown', ['s', 'gs', 'b'], ['red', 'terra', 'brown']), pavilion(4.3, 8.8, 'brown', 'sgs')],
    grass: [[2.8, 9, 1.6, 8.8, .85, 7.8, .85, 4.2, 0, 2.6, 0, -1.8, -.6, -2.6], [.2, 3.6, -3, 3.8], [-3.6, -3, -4.7, -3.2, -4.6, -6.8, -4.5, -7.8]], paras: [{ r: 4.2, y: 9.6, a: 0, v: .34 }, { r: 4.2, y: 10.6, a: 2.1, v: .34 }, { r: 4.2, y: 10, a: 4.2, v: .34 }],
    props: [['tnt', 1.9, 4.35], ['works', 1.6, 10.1]], guys: [[.85, 7, 's'], [-1.9, 2.4, 'f'], [-4.7, -4, 's'], [-3.4, 10.7, 'b', -.4, 10.7]] },
];
root.STRIKE_LEVELS = LEVELS; if (typeof module !== 'undefined' && module.exports) module.exports = LEVELS;
})(typeof globalThis !== 'undefined' ? globalThis : this);
