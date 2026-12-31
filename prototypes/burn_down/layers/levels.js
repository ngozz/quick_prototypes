/* Fire Strike: maps with layers. Higher ground is always further back, so nothing hides behind it. How to write a map: ../levels.js, layers and ramps: ../land.js.
   Fire gets from one layer to the next only over a ramp with grass, a bridge, or when something burning falls down on it.
   A layer may be written larger than the map, it ends where the map ends. Houses need flat ground: tools/check_layers.js finds the ones on an edge */
(function (root) {
if (!root.STRIKE_KIT && typeof require !== 'undefined') require('../levels.js');
const { at, FOUR, hut, barn, cabin, tower, stilts, post, row, heavy, bunker, safe, OVAL } = root.STRIKE_KIT;
root.STRIKE_SAVE = 'fire_strike_layers';
/* Ground from the back of the map to a line, given from right to left */
const back = (y, line, round = 2) => ({ y, poly: [[-9, -14], [9, -14], ...line], round });
/* A house on the edge of a layer: its front stands on a straw pillar. Burn that and it falls forward, on what is below the edge */
const drop = (x, z, trim, men = 'ss') => at(x, z).legs('straw', [[0, .6]], 1.3).legs('col', [[-.62, -.55], [.62, -.55]], 1.3).up(1.3).deck(1.15, .95).room(1.02, .85, { men }).roof(1.3, 1.1, trim, { h: 1.1 });
const LEVELS = [
  /* A round cake of three rings that share their back */
  { name: 'The hill', m: 12, par: 8, isle: { poly: OVAL(7.8, 10.2), round: 0 }, tip: 'Fire climbs the grass on the ramps',
    layers: [{ y: 1.3, poly: OVAL(7.1, 7.3), round: 0, z: -2.8 }, { y: 2.6, poly: OVAL(5.4, 4.1), round: 0, z: -5.8 }],
    ramps: [[-1.6, 7.2, -1.6, 3.8, .95], [2.7, .7, 2.5, -2.8, .85]],
    builds: [
      at(0, -7.6).base(1.5, 1.2, 1).legs('straw', [[0, .2]], 1.7).up(1.7).deck(1.9, 1.3).room(1.7, 1.1, { men: 'sgs' }).roof(2.1, 1.5, 'plum', { h: 1.4 }), drop(-2.9, -4.3, 'red', 'ss'), cabin(-3, -.9, 'plum', 'ss'), cabin(3.1, -4.7, 'teal', 'ss'),
      hut(-5.55, -1, 'teal', 'sb'), heavy(5.5, -.8, 'gs', 'red'), ...row(-.12, 1.5, ['ss', 'b'], ['red', 'teal']),
      barn(-4.4, 6, 'sb'), cabin(4.2, 6, 'plum', 'ss'), post(.9, 7.8, 'bs')],
    grass: [[-4.4, 6, -1.6, 7, -1.6, 3.9, -1.2, 1.5], [1, 1.5, 2.7, .5, 2.5, -2.8, 3.1, -4.7]], paras: [{ r: 4.2, y: 7.6, a: .5, v: .36, z: -2 }],
    props: [['tree', -3.6, -7.6], ['tree', 3.7, -7.5], ['tree', 6.4, 3.6]], guys: [[3.4, 1.9, 'f'], [-2.7, 6.7, 's'], [-2, 9.2, 'b', 2, 9.2], [3.8, .6, 's']] },
  /* Four wide steps with a kink, a row of places on each */
  { name: 'Big stairs', m: 18, par: 12, isle: { box: [7.6, 11.8], round: 1.4 }, tip: 'The grass leads past the TNT',
    layers: [back(1.2, [[9, 5.4], [1, 5.4], [-1, 3.8], [-9, 3.8]], 1.2), back(2.4, [[9, -1.4], [1.4, -1.4], [-.6, .2], [-9, .2]], 1.2), back(3.6, [[9, -7], [0, -7], [-2, -5.4], [-9, -5.4]], 1.2)],
    ramps: [[2.6, 8.4, 2.6, 4.6, 1], [3.3, 1.2, 3.3, -2.2, .8], [2.9, -4.4, 2.9, -7.8, .8]],
    builds: [
      at(-3.9, -8.2).base(1.9, 1.3, 1).legs('iron', [[-1.2, .4], [-1.2, -.6]], 1.6).legs('straw', [[1.2, .5]], 1.6).legs('straw', [[1.2, -.6]], 1.6).up(1.6).plate(2, 1.3).vault(1.8, 1.15, { men: 'sgs' }).roof(2.1, 1.5, 'plum', { h: 1.3 }), tower(1, -9.4, 'teal', 's', 'ss'), hut(5.4, -9.2, 'red', 'ss', 'ice'),
      ...row(-4.6, -2.4, ['ss', 's'], ['red', 'teal']), at(.4, -3.6).room(1.3, 1, { men: 'ss', trim: 'teal' }).deck(1.4, 1.1).tank(-.6).tank(.6), cabin(5.2, -4.4, 'plum', 'gs'),
      cabin(-5.6, 2, 'plum', 'sb'), post(-2.6, 2, 'bs'), bunker(1.4, 2.5, 'gs'), hut(5.8, 2.6, 'teal', 'ss'),
      ...row(-4, 6.6, ['s', 'ss', 'b'], ['teal', 'plum', 'red']), cabin(5.2, 8.8, 'red', 'gs')],
    grass: [[5.2, 8.8, 2.6, 8.4, 2.6, 4.8, 3.3, 2.9, 3.3, -2.2, 5.2, -4.4], [.4, -3.6, 2.9, -4.6, 2.9, -7.8, 1, -9.4]], paras: [{ r: 4.4, y: 8.4, a: 2, v: .36, z: -1 }],
    props: [['tnt', 3.1, 2.6], ['tree', -6.6, -10.6], ['tree', 3.2, -10.6], ['tree', -6.4, 10.4]], guys: [[2.3, 8.3, 's'], [4.2, -2.4, 'f'], [-4.4, 9.6, 'b', .6, 9.6], [-1.6, -.9, 's']] },
  /* Two hills with a deep valley between them, bridges from hill to hill */
  { name: 'The valley', m: 16, par: 11, isle: { box: [7.9, 11.6], round: 2 }, tip: 'Bridges carry the fire from hill to hill',
    layers: [{ y: 1.4, poly: [[-9, -14], [-1.7, -14], [-1.5, -5], [-1.9, 0], [-2.8, 3.8], [-9, 4.2]], round: 1.6 }, { y: 1.4, poly: [[1.7, -14], [9, -14], [9, 2.4], [3, 1.9], [1.7, -1.6], [1.4, -6]], round: 1.6 },
      { y: 2.8, poly: [[-9, -14], [-2.4, -14], [-2.3, -7], [-3, -4.4], [-9, -3.8]], round: 1.4 }, { y: 2.8, poly: [[2.4, -14], [9, -14], [9, -4.4], [3.2, -4.9], [2.3, -7.4]], round: 1.4 }],
    ramps: [[-4.9, 6.8, -4.9, 3.2, .7], [5.6, 5, 5.6, 1.4, .9]],
    builds: [
      at(-3.65, -9).room(1.05, .95, { men: 's', id: 'a', trim: 'teal' }).room(.95, .9, { men: 'ss' }).roof(1.3, 1.2, 'teal'), at(3.65, -9).room(1.05, .95, { men: 'g', id: 'b', trim: 'red' }).room(.95, .9, { men: 'sb' }).roof(1.3, 1.2, 'red'), hut(-6, -5.9, 'plum', 'ss'), hut(6, -5.9, 'teal', 'ss'),
      cabin(-6.4, -2.5, 'red', 'ss'), cabin(-3.4, -2.8, 'plum', 's'), cabin(-6.8, 2.2, 'red', 'gs'), cabin(-3.8, 1.5, 'teal', 'sb', { id: 'c' }), cabin(3.4, -.9, 'plum', 'ss', { id: 'd' }), heavy(6.6, -1.6, 'ss', 'teal'),
      barn(0, -8.6, 's'), barn(-4.9, 8.2, 'sb'), ...row(2.8, 7.4, ['s', 'gs', 's'], ['red', 'teal', 'plum']), bunker(-1.4, 6, 'ss')],
    bridges: [['a', 'b'], ['c', 'd']], paras: [{ r: 3.6, y: 6.6, a: 0, v: .36 }, { r: 3.6, y: 7.4, a: 3.1, v: .36 }],
    grass: [[-4.9, 8.2, -4.9, 3.2, -3.8, 1.5], [4.7, 7.4, 5.6, 5, 5.6, 1.4, 3.4, -.9], [0, -8.6, 0, 2.4]], props: [['gas', 0, -4], ['tree', -7, -10], ['tree', 7, -10], ['tree', 6.7, 9.8]], guys: [[0, -6, 'b', 0, -1], [0, 1.4, 'g'], [4.6, 1, 'f'], [-2, 9.8, 'b', 2.6, 9.8]] },
  /* Winding terraces, like steps of a rice field */
  { name: 'Winding steps', m: 19, par: 13, isle: { poly: OVAL(8, 11.4), round: 0 }, tip: 'Burn the pillar: the house falls on what is below',
    layers: [back(1.2, [[9, 4.6], [5.2, 5.8], [2, 3], [-1.6, 2.4], [-4.4, 4.8], [-9, 3.6]]), back(2.4, [[9, -.6], [5.4, .4], [2.4, -2.2], [-1, -3], [-3.6, -.8], [-9, -1.4]]), back(3.6, [[9, -6], [4.6, -4.6], [1.4, -6.4], [-2.6, -5.4], [-9, -6.6]])],
    ramps: [[.2, 6, .2, 1.8, 1], [.4, .6, .4, -3.4, .9], [-2.4, -3.4, -2.5, -6.6, .8]],
    builds: [
      at(.5, -8.8).base(1.6, 1.2, .8).legs('ice', [[-1, .4], [1, .4]], 1.6).legs('col', [[0, -.7]], 1.6).up(1.6).deck(1.8, 1.25).brick(1.6, 1.1, { men: 'ssg' }).roof(2, 1.45, 'teal', { h: 1.4 }), drop(4.2, -6.3, 'red', 'ss'), cabin(-3.4, -8.1, 'plum', 'fs'),
      cabin(5.2, -2.7, 'teal', 'gs'), cabin(-5.3, -3.3, 'red', 'ss'), post(2, -4.2, 'bs'), 
      drop(5.3, 3.5, 'plum', 'sg'), cabin(-6.7, 1.3, 'teal', 'ss'), ...row(-2.9, 0.6, ['ss', 's'], ['red', 'plum']),
      ...row(-3.6, 7, ['b', 'ss'], ['teal', 'red']), heavy(4.4, 7.1, 'ss', 'red'), barn(.6, 9, 'sb')],
    grass: [[-1.9, 7, .2, 6, .2, 2, -1.4, .6], [.4, .8, .4, -3.4, 2, -4.2], [-5.3, -3.3, -2.4, -3.5, -2.5, -6.4, -3.4, -8.1]], paras: [{ r: 4, y: 7.4, a: 1, v: .4 }, { r: 4, y: 8.2, a: 4, v: .4 }],
    props: [['tnt', 2.4, .6], ['tree', 6.4, -4.4], ['tree', -7, -3.4], ['tree', 6.6, .9]], guys: [[1.3, 5.6, 's'], [2.1, 6.4, 'f'], [-3.4, 9.2, 'b', -1.2, 9.6], [3.7, 1.2, 's']] },
  /* A mountain with a castle: everything at once */
  { name: 'Castle mountain', m: 18, par: 12, isle: { box: [8, 13], round: 2.6 }, tip: 'Everything at once',
    layers: [back(1.2, [[9, 7], [3.4, 7.4], [1.8, 5.6], [-1.8, 5.6], [-3.4, 7.4], [-9, 7]], 1.8), back(2.4, [[9, 1.4], [4, 1.8], [2, -.6], [-2, -.6], [-4, 1.8], [-9, 1.4]], 1.8), { y: 3.8, poly: [[-6.6, -14], [6.6, -14], [6.2, -6.4], [3.4, -4.6], [-3.4, -4.6], [-6.2, -6.4]], round: 1.6 }],
    ramps: [[0, 8.6, 0, 4.8, 1], [0, 2.4, 0, -1.4, .95], [-4.95, -2.8, -4.7, -7, .75]],
    builds: [
      at(.2, -9.4).base(2.4, 1.5, 1.2).legs('straw', [[-1.5, .9]], 1.7).legs('ice', [[1.5, .9]], 1.7).legs('col', [[-1.5, -.9], [1.5, -.9]], 1.7).up(1.7).deck(2.4, 1.5).brick(2.2, 1.35, { men: 'sgsg' }).deck(2.1, 1.3).room(1.4, 1.05, { men: 'sss' }).roof(1.8, 1.4, 'plum', { h: 1.5 }), cabin(-4.2, -8.4, 'red', 'fs'), cabin(4.6, -8.6, 'red', 'ss'), post(2.6, -5.9, 'bs'),
      drop(-6.4, .4, 'teal', 'ss'), at(3.4, -2.6).room(1.2, 1, { men: 'ss', trim: 'teal' }).deck(1.3, 1.1).tank(0), heavy(6.4, -.6, 'gs', 'plum'), ...row(-2.1, -2.4, ['s', 'ss'], ['plum', 'red']),
      cabin(-6.4, 3.7, 'plum', 'ss'), ...row(-3.4, 4, ['ss'], ['teal']), bunker(3.2, 4.2, 'gs'), hut(6.3, 4.6, 'teal', 'sb', 'ice'),
      ...row(-4.6, 10, ['s', 'gs', 'b'], ['red', 'teal', 'plum']), barn(2.6, 9.8, 'sb'), stilts(6, 10.2, 'red', 1, 'ss')],
    grass: [[2.6, 9.8, 0, 8.8, 0, 4.9, -3.4, 4], [0, 4.4, 1.6, 3.4], [0, 2.6, 0, -1.4, -1.4, -2.4], [-3.2, -2.6, -4.9, -3, -4.7, -6.8, -4.2, -8.4]],
    paras: [{ r: 4.8, y: 8.6, a: 0, v: .34 }, { r: 4.8, y: 9.4, a: 2.1, v: .34 }, { r: 4.8, y: 9, a: 4.2, v: .34 }],
    props: [['tnt', 1.7, 3.3], ['works', 3.9, 11.4], ['tree', -5.6, -11.4], ['tree', 5.4, -11.4], ['tree', 7.1, 2.5]], guys: [[-1.2, 8.6, 's'], [2.1, 1.1, 'f'], [-4.9, -4, 's'], [-2.2, 11.9, 'b', 2.6, 11.9]] },
];
root.STRIKE_LEVELS = LEVELS; if (typeof module !== 'undefined' && module.exports) module.exports = LEVELS;
})(typeof globalThis !== 'undefined' ? globalThis : this);
