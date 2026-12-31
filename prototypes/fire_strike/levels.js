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
   The camera never turns and always shows the whole map on an upright phone.
   After changing anything here: tools/check_layers.js finds houses on an edge, tools/check_levels.js tells how hard it is */
(function (root) {
const K = root.STRIKE_KIT || require('./kit.js'), { OVAL, house, hall, tower, hut, twins, pavilion, lookout, keep, icy, onIce, onPost, drop, stand, tankHouse, tankTower, row, heavy } = K;
/* Ground from the back of the map to a line, given from right to left */
const back = (y, line, round = 2) => ({ y, poly: [[-9, -14], [9, -14], ...line], round });
const LEVELS = [
  { name: 'First strike', m: 4, isle: { poly: OVAL(5.4, 5.8), round: 0 }, tip: 'Tap the orange beams',
    layers: [{ y: 1.2, poly: OVAL(4.9, 4), round: 0, z: -2 }],
    builds: [keep(0, -2.6, 'orange', 'brown', 'sbs', { foot: .6 }), house(-1.9, 3.4, 'brown', 's'), house(1.9, 3.4, 'orange', 's')],
    props: [['tree', -3.4, -1], ['tree', 3.5, -1.2], ['tree', 3.9, 1.9]] },
  { name: 'Dry grass', m: 4, par: 2, isle: { box: [5.8, 6.8], round: 1.6 }, tip: 'Fire runs through dry grass, uphill too',
    layers: [back(1.2, [[9, -.4], [2.4, .6], [-2.4, .6], [-9, -.4]], 2.4)], ramps: [[0, 3, 0, -.4, 1]],
    builds: [house(-3.6, -3.6, 'brown', 'ss'), hut(0, -4.2, 'orange', 'sb'), house(3.6, -3.6, 'brown', 's'), house(-3.6, 3.8, 'orange', 'ss'), house(3.6, 3.8, 'brown', 's', { top: 'flat' })],
    grass: [[-3.6, 3.8, 3.6, 3.8], [0, 3.8, 0, -1.4, -3.2, -2.6], [0, -4.4, 3.6, -3.8]], props: [['tree', -4.9, -.9], ['tree', 4.9, -.9]], guys: [[-1.6, 3.8, 's'], [1.4, 5.6, 'b', -1.4, 5.6]] },
  { name: 'Side by side', m: 5, par: 3, isle: { box: [6.4, 6.8], round: 1.4 }, tip: 'Houses that touch burn together',
    layers: [back(1.2, [[9, 1.2], [1.2, 1.2], [-1.2, -.6], [-9, -.6]], 1.6)],
    builds: [...row(-1, -4, 'brown', ['s', 'ss', 'b'], ['red', 'brown', 'terra']), tower(4.2, -3.6, 'brown', 'brown', 's'), ...twins(3.2, -.6, 'orange', 'ss', 's'), ...row(-2.4, 3.4, 'orange', ['ss', 'b', 's']), stand(3.6, 4, 'brown', 'bs')],
    grass: [[4.3, -3.6, 4.6, -.8], [-.4, 3.5, 3.6, 4]], props: [['tree', -5.4, -1.6], ['tree', -5.4, 5.2], ['tree', 5.4, 2.4]], guys: [[1.6, 3.8, 's']] },
  { name: 'Big bang', m: 5, par: 2, isle: { box: [6.4, 7], round: 1.2 }, tip: 'TNT breaks stone. The grass is the fuse',
    layers: [back(1.2, [[9, .6], [3, .6], [1.4, 1.6], [-1.4, 1.6], [-3, .6], [-9, .6]], 1.6)], ramps: [[-2.2, 3.9, -2.2, .2, .8], [2.2, 3.9, 2.2, .2, .8]],
    builds: [hall(0, -4.4, 'stone', 'sbs', { trim: 'red' }), house(-4.5, -2.4, 'stone', 'ss'), house(4.5, -2.4, 'stone', 'ss', { top: 'flat' }), house(-4.2, 4.6, 'brown', 'ss'), house(4.2, 4.6, 'orange', 'sb')],
    grass: [[-4.2, 4.6, -2.3, 4, -2.2, -1.8], [4.2, 4.6, 2.3, 4, 2.2, -1.8]], props: [['tnt', -2.4, -2.6], ['tnt', 2.4, -2.6], ['tree', -5.3, 2], ['tree', 5.3, 2]], guys: [[-2.2, 2.8, 's']] },
  /* 5 is the first hard one, 6 to 9 are around that */
  { name: 'The knights', m: 10, par: 6, isle: { poly: OVAL(7.4, 8.2), round: 0 }, tip: 'A knight loses his shield first',
    layers: [{ y: 1.2, poly: OVAL(6.8, 5.8), round: 0, z: -2.2 }, { y: 2.4, poly: OVAL(4.6, 2.9), round: 0, z: -4.9 }], ramps: [[2.2, 5.4, 2.2, 2.6, .9]],
    builds: [keep(0, -5.4, 'orange', 'orange', 'sgs', { foot: .5, up: 1.2 }), drop(-3.9, .9, 'brown', 'gs'), tower(4.9, -1.6, 'brown', 'brown', 's'), ...row(-.2, .6, 'brown', ['g', 's']), house(-3.9, 4.3, 'brown', 'ss'), house(4.4, 4.6, 'orange', 'sb')],
    grass: [[4.4, 4.6, 2.2, 5.2, 2.2, 2.4, .8, .8]], props: [['tree', -5.4, -1.8], ['tree', 6, 1.4], ['tree', -5.4, 2.7]], guys: [[2.2, 5.3, 's'], [-.6, 6.6, 'g'], [-1.9, 5.2, 'b', .6, 5.2]] },
  { name: 'Thin ice', m: 10, par: 5, isle: { sides: 8, r: 8, round: 1 }, tip: 'Two hits melt ice',
    layers: [back(1.2, [[9, 1.6], [2.6, 2], [0, .4], [-2.6, 2], [-9, 1.6]], 2.4), back(2.4, [[9, -3.4], [-9, -3.4]], 1)], ramps: [[-.2, 3.4, -.2, -.6, .9]],
    builds: [icy(0, -5.2, 'stone', 'sss', { trim: 'red' }), onIce(-4.6, -1.2, 'stone', 's'), onPost(4.6, -1.2, 'brown', 'ss'), hut(-2, -.9, 'brown', 's'), house(2.3, -1, 'orange', 'ss', { top: 'flat' }), house(-3.8, 4.4, 'brown', 'ss'), house(3.6, 4.4, 'orange', 'sb')],
    grass: [[-3.8, 4.4, 3.6, 4.4], [-.2, 4.4, -.2, -1, -1.6, -1]], props: [['tree', -4.4, -4.9], ['tree', 4.4, -4.9], ['tree', 6, 2.9]], guys: [[1.4, 4.4, 's'], [-1.4, 6.3, 'b', 1.4, 6.3]] },
  { name: 'Gas station', m: 9, par: 5, isle: { box: [7.2, 7.8], round: 2.2 }, tip: 'Gas spreads the fire wide',
    layers: [back(1.2, [[9, 2], [2.4, 2], [.8, .6], [-9, .6]], 1.8), back(2.4, [[9, -4], [1, -4], [-1, -2.6], [-9, -2.6]], 1.6)], ramps: [[-1.8, 3.4, -1.8, -.4, .9]],
    builds: [tower(-5.2, -4.8, 'brown', 'brown', 's'), hall(-1, -5.3, 'orange', 'sbs'), pavilion(4.4, -5.8, 'brown', 'ss'), house(-5.2, -1, 'brown', 'ss'), stand(1.4, -1.6, 'brown', 'bs'), house(5.2, -1.4, 'stone', 'g', { top: 'flat', trim: 'red' }), onPost(5.2, 4.4, 'orange', 'ss'), ...row(-4, 5, 'brown', ['s', 'ss'], ['red', 'brown']), house(1.6, 5, 'brown', 'gs')],
    grass: [[-2, 5, 1.6, 5], [-1.8, 4.8, -1.8, -.8, .2, -1]], props: [['gas', -.6, -1.4], ['tree', 6, -3.4], ['tree', -6.2, 2.6]], guys: [[-.4, 5, 's'], [-1.8, 6.9, 'b', 1.8, 6.9]] },
  { name: 'Eyes up', m: 10, par: 6, isle: { poly: OVAL(7.8, 8.6), round: 0 }, tip: 'Hit flyers directly, or light the fireworks',
    layers: [{ y: 1.2, poly: OVAL(7, 5.6), round: 0, z: -2.8 }, { y: 2.4, poly: OVAL(4.8, 3), round: 0, z: -5.4 }], ramps: [[-.5, 5.2, -.5, 1.8, .9]],
    builds: [keep(0, -5.9, 'brown', 'brown', 'sbs', { foot: .5, up: 1.2 }), tower(-5.4, -1.6, 'orange', 'orange', 's'), onPost(5.5, -1.6, 'brown', 'ss'), hut(-2.4, -.4, 'brown', 'ss'), house(2.4, -.2, 'stone', 'g'), ...row(-3.4, 4.8, 'orange', ['s', 'b']), pavilion(3, 5.6, 'brown', 'sgs')],
    paras: [{ r: 3.8, y: 6, a: 0, v: .42 }, { r: 3.8, y: 7, a: 2.1, v: .42 }, { r: 3.8, y: 6.4, a: 4.2, v: .42 }],
    grass: [[-2, 4.9, -.5, 4.8, -.5, 1.4, -2.2, -.2]], props: [['works', 1.7, 1.3], ['tree', -6.2, 2.4], ['tree', 6.2, 1.4]], guys: [[-.5, 4.7, 's'], [-1.6, 7.7, 'b', 1.6, 7.7]] },
  { name: 'Fire brigade', m: 10, par: 6, isle: { sides: 6, r: 9, turn: .5236, round: 1.4 }, tip: 'A firefighter can only stop one fire at a time',
    layers: [back(1.2, [[9, 1.4], [3, 2.4], [0, .8], [-3, 2.4], [-9, 1.4]], 2.6), back(2.4, [[9, -3.8], [-9, -3.8]], 1)], ramps: [[0, 3.6, 0, -.2, .95]],
    builds: [hall(0, -5.6, 'brown', 'sbs'), house(-4.2, -.8, 'orange', 'ss'), house(4.4, -.8, 'brown', 'fs'), ...row(0, -2, 'brown', ['s', 'ss'], ['terra', 'red']), tower(-5.4, 3.3, 'brown', 'brown', 'f'), hut(-2.2, 5.4, 'orange', 'ss'), house(2.4, 5.4, 'brown', 'gs'), stand(5.2, 3.6, 'orange', 'bs')],
    grass: [[-2.2, 5.4, 2.4, 5.4], [0, 5.4, 0, -.6, 0, -1.6], [-4, -.6, 0, -.3, 4.2, -.6]], props: [['tree', -3.6, -5], ['tree', 3.6, -5]], guys: [[1.2, 1.9, 'f'], [.2, 5.4, 's'], [-1.6, 7.4, 'b', 1.6, 7.4]] },
  /* From here on: big maps. The five approved ones are 10, 11, 12, 14 and 15 */
  { name: 'The hill', m: 12, par: 8, isle: { poly: OVAL(7.9, 10.2), round: 0 }, tip: 'Steel never breaks. Burn what is below it',
    layers: [{ y: 1.3, poly: OVAL(7.2, 7.3), round: 0, z: -2.8 }, { y: 2.6, poly: OVAL(5.5, 4.1), round: 0, z: -5.8 }], ramps: [[-1.6, 7.2, -1.6, 3.8, .95], [2.7, .7, 2.5, -2.8, .85]],
    builds: [keep(0, -7.6, 'orange', 'brown', 'sgs', { foot: .8 }), drop(-3, -4.3, 'brown', 'ss'), house(-2.85, -.9, 'orange', 'ss'), house(3.2, -4.8, 'brown', 'ss'), tower(-5.75, -1.55, 'brown', 'brown', 'b'), heavy(5.6, -.8, 'gs', 'brown'), ...row(-.2, 1.5, 'brown', ['ss', 'b'], ['red', 'terra']), house(-4.5, 6, 'orange', 'sb'), hut(4.3, 5.9, 'brown', 'ss'), stand(1, 7.8, 'brown', 'bs')],
    grass: [[-4.5, 6, -1.6, 7, -1.6, 3.9, -1.2, 1.5], [1, 1.5, 2.7, .5, 2.5, -2.8, 3.2, -4.8]], paras: [{ r: 4.2, y: 7.8, a: .5, v: .36, z: -2 }], props: [['tree', -3.8, -7.4], ['tree', 3.9, -7.3], ['tree', 6.5, 3.6]], guys: [[3.5, 2, 'f'], [-2.7, 6.7, 's'], [-2, 9.2, 'b', 2, 9.2], [3.9, .5, 's']] },
  { name: 'Big stairs', m: 16, par: 11, isle: { box: [7.7, 11.8], round: 1.4 }, tip: 'A broken tub of water puts the fire out',
    layers: [back(1.2, [[9, 5.4], [1, 5.4], [-1, 3.8], [-9, 3.8]], 1.2), back(2.4, [[9, -1.4], [1.4, -1.4], [-.6, .2], [-9, .2]], 1.2), back(3.6, [[9, -7], [0, -7], [-2, -5.4], [-9, -5.4]], 1.2)], ramps: [[2.6, 8.4, 2.6, 4.6, 1], [3.3, 1.2, 3.3, -2.2, .8], [2.9, -4.4, 2.9, -7.8, .8]],
    builds: [K.at(-4, -8.4).base(1.8, 1.2, .8).legs('iron', [[-1.2, 0]], 1.2).legs('post', [[1.1, 0]], 1.2).up(1.2).plate(1.9, 1.15).vault(1.7, 1.05, { men: 'sgs' }).lid(1.9, 1.25, 'slate', { stone: true }), tower(.8, -9.5, 'brown', 'brown', 'ss'), onIce(5.5, -9.2, 'stone', 'ss'),
      ...row(-4.7, -2.4, 'brown', ['ss', 's']), tankHouse(.4, -3.8, 'brown', 'ss'), house(5.3, -4.4, 'orange', 'gs'), house(-5.7, 2, 'brown', 'sb'), stand(-2.6, 2, 'brown', 'bs'), house(1.3, 2.4, 'stone', 'gs', { top: 'flat', trim: 'brown' }), onPost(5.9, 2.6, 'brown', 'ss'), ...row(-4, 6.8, 'orange', ['s', 'ss', 'b']), house(5.3, 8.8, 'brown', 'gs')],
    grass: [[5.3, 8.8, 2.6, 8.4, 2.6, 4.8, 3.3, 2.9, 3.3, -2.2, 5.3, -4.4], [.4, -3.6, 2.9, -4.6, 2.9, -7.8, 1.4, -9.2]], paras: [{ r: 4.4, y: 8.6, a: 2, v: .36, z: -1 }], props: [['tnt', 3.1, 2.6], ['tree', -6.8, -10.4], ['tree', 3.2, -10.6], ['tree', -6.4, 10.4]], guys: [[2.3, 8.3, 's'], [4.2, -2.4, 'f'], [-4.4, 9.8, 'b', .6, 9.8], [-1.4, -.9, 's']] },
  { name: 'The valley', m: 17, par: 12, isle: { box: [7.9, 11.6], round: 2 }, tip: 'Bridges carry the fire from hill to hill',
    layers: [{ y: 1.4, poly: [[-9, -14], [-1.7, -14], [-1.5, -5], [-1.9, 0], [-2.8, 3.8], [-9, 4.2]], round: 1.6 }, { y: 1.4, poly: [[1.7, -14], [9, -14], [9, 2.4], [3, 1.9], [1.7, -1.6], [1.4, -6]], round: 1.6 }, { y: 2.8, poly: [[-9, -14], [-2.2, -14], [-2.1, -7], [-3, -4.4], [-9, -3.8]], round: 1.4 }, { y: 2.8, poly: [[2.2, -14], [9, -14], [9, -4.4], [3.2, -4.9], [2.1, -7.4]], round: 1.4 }], ramps: [[-4.9, 6.8, -4.9, 3.2, .7], [5.6, 5, 5.6, 1.4, .9]],
    builds: [house(-3.7, -8.8, 'brown', 'ss', { id: 'a' }), house(3.7, -8.8, 'brown', 'gb', { id: 'b' }), tower(-6.1, -5.8, 'orange', 'brown', 's'), onPost(6.1, -5.9, 'orange', 'ss'), house(-6.5, -2.4, 'brown', 'ss', { top: 'flat' }), house(-3.4, -2.8, 'orange', 's'), house(-6.8, 2.2, 'brown', 'gs'), house(-3.8, 1.5, 'brown', 'sb', { id: 'c' }), house(3.4, -.9, 'brown', 'ss', { id: 'd' }), heavy(6.6, -1.6, 'ss', 'brown'), house(0, -8.8, 'orange', 's'), hut(-4.9, 8.2, 'orange', 'sb'), ...row(2.8, 7.4, 'brown', ['s', 'gs', 's'], ['red', 'terra', 'brown']), house(-1.4, 6, 'stone', 'ss')],
    bridges: [['a', 'b'], ['c', 'd']], paras: [{ r: 3.6, y: 6.8, a: 0, v: .36 }, { r: 3.6, y: 7.6, a: 3.1, v: .36 }],
    grass: [[-4.9, 8.2, -4.9, 3.2, -3.8, 1.5], [4.7, 7.4, 5.6, 5, 5.6, 1.4, 3.4, -.9], [0, -8.6, 0, 2.4]], props: [['gas', 0, -4], ['tree', -7, -9.8], ['tree', 7, -9.8], ['tree', 6.7, 9.8]], guys: [[0, -6, 'b', 0, -1], [0, 1.4, 'g'], [4.6, 1, 'f'], [-2, 9.8, 'b', 2.6, 9.8]] },
  { name: 'Round village', m: 14, par: 10, isle: { poly: OVAL(7.9, 11), round: 0 }, tip: 'Light one hut, its neighbour burns too',
    layers: [back(1.2, [[9, 1.8], [3, 2.4], [0, 1.2], [-3, 2.4], [-9, 1.8]], 2.6), back(2.4, [[9, -4.2], [0, -3.2], [-9, -4.2]], 3)], ramps: [[-3.8, 5, -3.8, 1.2, .85], [3.8, 5, 3.8, 1.2, .85]],
    builds: [lookout(0, -8.4, 'stone', 'stone', 'sgs', { bare: true }), ...twins(-3.4, -5.7, 'brown', 'ss', 's'), pavilion(3.6, -5.9, 'orange', 'sgs'), hut(-6, -1.2, 'brown', 'fs'), ...twins(-.4, -.9, 'orange', 'ss', 'b'), lookout(5.8, -1.4, 'brown', 'brown', 'ss'), ...twins(-3, 6.2, 'brown', 'gs', 's'), ...twins(3.1, 6.2, 'stone', 's', 's', { top: 'flat', bare: true }), hut(0, 9.3, 'orange', 'ss')],
    paras: [{ r: 3.2, y: 5.6, a: 0, v: .4, z: 2 }, { r: 3.2, y: 6.4, a: 3.1, v: .4, z: 2 }],
    grass: [[-4.4, 5.2, -3.8, 4.6, -3.8, .8, -5.2, -.6], [2.2, -.6, 3.8, .4, 3.8, 4.7]], props: [['tnt', 3.4, 4.7], ['works', 0, 3.6], ['tree', -6.8, 4], ['tree', 6.8, 4]], guys: [[-3.8, 3.2, 's'], [3.8, 3, 'g'], [1.9, 1, 'f'], [-3, 8.7, 'b', -1.7, 8.9]] },
  { name: 'Winding steps', m: 18, par: 13, isle: { poly: OVAL(8, 11.4), round: 0 }, tip: 'Burn the post: the house falls on what is below',
    layers: [back(1.2, [[9, 4.6], [5.2, 5.8], [2, 3], [-1.6, 2.4], [-4.4, 4.8], [-9, 3.6]]), back(2.4, [[9, -.6], [5.4, .4], [2.4, -2.2], [-1, -3], [-3.6, -.8], [-9, -1.4]]), back(3.6, [[9, -6], [4.6, -4.6], [1.4, -6.4], [-2.6, -5.4], [-9, -6.6]])], ramps: [[.2, 6, .2, 1.8, 1], [.4, .6, .4, -3.4, .9], [-2.4, -3.4, -2.5, -6.6, .8]],
    builds: [icy(.5, -8.8, 'stone', 'sgs', { trim: 'red' }), drop(4.3, -6.2, 'brown', 'ss'), house(-3.5, -8.1, 'brown', 'fs'), house(5.2, -2.7, 'orange', 'gs'), hut(-5.3, -3.3, 'brown', 'ss'), stand(2, -4.2, 'brown', 'bs'), drop(5.3, 3.5, 'brown', 'gs'), house(-6.7, 1.3, 'brown', 'ss', { top: 'flat' }), ...row(-2.9, .6, 'orange', ['ss', 's']), ...row(-3.6, 7, 'brown', ['b', 'ss'], ['red', 'terra']), heavy(4.4, 7.1, 'ss', 'brown'), hut(.6, 9, 'orange', 'sb')],
    grass: [[-1.9, 7, .2, 6, .2, 2, -1.4, .6], [.4, .8, .4, -3.4, 2, -4.2], [-5.3, -3.3, -2.4, -3.5, -2.5, -6.4, -3.4, -8.1]], paras: [{ r: 4, y: 7.6, a: 1, v: .4 }, { r: 4, y: 8.4, a: 4, v: .4 }], props: [['tnt', 2.4, .6], ['tree', 6.4, -4.4], ['tree', -7, -3.4], ['tree', 6.6, .9]], guys: [[1.3, 5.6, 's'], [2.1, 6.4, 'f'], [-3.4, 9.2, 'b', -1.2, 9.6], [3.7, 1.2, 's']] },
  { name: 'Castle mountain', m: 20, par: 14, isle: { box: [8, 13], round: 2.6 }, tip: 'Everything at once',
    layers: [back(1.2, [[9, 7], [3.4, 7.4], [1.8, 5.6], [-1.8, 5.6], [-3.4, 7.4], [-9, 7]], 1.8), back(2.4, [[9, 1.4], [4, 1.8], [2, -.6], [-2, -.6], [-4, 1.8], [-9, 1.4]], 1.8), { y: 3.8, poly: [[-6.8, -14], [6.8, -14], [6.4, -6.4], [3.4, -4.6], [-3.4, -4.6], [-6.4, -6.4]], round: 1.6 }], ramps: [[0, 8.6, 0, 4.8, 1], [0, 2.4, 0, -1.4, .95], [-4.95, -2.8, -4.7, -7, .75]],
    builds: [K.at(.2, -9.6).base(2.3, 1.4, .9).legs('post', [[-1.5, .7]], 1.25).legs('ice', [[1.5, .7]], 1.25).legs('col', [[-1.5, -.8], [1.5, -.8]], 1.25).up(1.25).brick(2.1, 1.25, { men: 'sgsg', h: 1.6 }).deck(2.3, 1.45).room(1.4, 1.05, { men: 'sss' }).roof(1.75, 1.35, 'red', { h: 1.4 }), tower(-4.3, -8.6, 'brown', 'brown', 'f'), hut(4.7, -8.6, 'orange', 'ss'), stand(2.7, -5.9, 'brown', 'bs'),
      drop(-6.4, .4, 'brown', 'ss'), tankHouse(3.4, -2.6, 'stone', 'ss'), heavy(6.5, -.6, 'gs', 'brown'), ...row(-2.1, -2.4, 'orange', ['s', 'ss']), house(-6.6, 3.8, 'brown', 'ss'), house(-3.4, 4, 'brown', 'ss', { top: 'flat' }), house(3.2, 4.2, 'stone', 'gs'), onIce(6.4, 4.6, 'stone', 'sb'), ...row(-4.7, 10, 'brown', ['s', 'gs', 'b'], ['red', 'terra', 'brown']), house(2.6, 9.8, 'orange', 'sb'), pavilion(6.15, 10.3, 'brown', 'sgs')],
    grass: [[2.6, 9.8, 0, 8.8, 0, 4.9, -3.4, 4], [0, 4.4, 1.6, 3.4], [0, 2.6, 0, -1.4, -1.4, -2.4], [-3.2, -2.6, -4.9, -3, -4.7, -6.8, -4.3, -8.6]], paras: [{ r: 4.8, y: 9, a: 0, v: .34 }, { r: 4.8, y: 9.8, a: 2.1, v: .34 }, { r: 4.8, y: 9.4, a: 4.2, v: .34 }],
    props: [['tnt', 1.6, 3.2], ['works', 3.8, 11.8], ['tree', -5.6, -11.2], ['tree', 5.4, -11.2], ['tree', 7.1, 2.5]], guys: [[-1.2, 8.6, 's'], [2.1, 1.1, 'f'], [-4.9, -4, 's'], [-2.2, 12, 'b', 2.4, 12]] },
];
root.STRIKE_LEVELS = LEVELS; if (typeof module !== 'undefined' && module.exports) module.exports = LEVELS;
})(typeof globalThis !== 'undefined' ? globalThis : this);
