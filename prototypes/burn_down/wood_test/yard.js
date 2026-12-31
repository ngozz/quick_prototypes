/* The map for the wood test: every kind of wooden house, alone, in a row and linked by grass, and TNT to blow into what is left. The real levels follow after it */
(function (root) {
root.Burn.CFG.LIE = 1e9;      // here wood.js decides how wood goes away, not the rules of the game
const men = 's', room = (x, z, m, trim) => [{ type: 'room', x, z, y: 0, hx: .9, hz: .85, h: 1.5, men: m }, { type: 'roof', x, z, y: 1.5, hx: .95, hz: 1.12, h: 1.05, trim }];
const barn = (x, z, m) => [{ type: 'barn', x, z, y: 0, hx: .85, hz: .8, h: 1.5, men: m }, { type: 'roof', x, z, y: 1.5, hx: 1.1, hz: 1.05, h: .95, trim: 'straw' }];
const tower = (x, z) => [{ type: 'room', x, z, y: 0, hx: .95, hz: .9, h: 1.5, men: 's', trim: 'teal' }, { type: 'room', x, z, y: 1.5, hx: .88, hz: .84, h: 1.5, men: 'ss' }, { type: 'roof', x, z, y: 3, hx: 1.2, hz: 1.15, h: 1.2, trim: 'teal' }];
const hut = (x, z) => [{ type: 'base', x, z, y: 0, hx: .9, hz: .9, h: .7 }, { type: 'straw', x, z: z + .2, y: .7, hx: .3, hz: .3, h: 1.3 }, { type: 'deck', x, z, y: 2, hx: 1.1, hz: 1, h: .2 }, { type: 'room', x, z, y: 2.2, hx: 1, hz: .9, h: 1.5, men: 'gs' }, { type: 'roof', x, z, y: 3.7, hx: 1.35, hz: 1.2, h: 1.2, trim: 'plum' }];
root.STRIKE_LEVELS = [{ name: 'Wood test', yard: 1, m: 99, isle: { box: [5.6, 5.4], round: 1.2 }, tip: '',
  builds: [tower(-3.4, -3), hut(3.5, -3), room(-1, -.1, 'ss', 'red'), room(.94, -.1, 's', 'plum'), barn(-3.4, 2.8, 's')],
  grass: [[-3.4, 2.8, .6, 3.2]], props: [['tnt', 3.3, 1.5], ['tree', 0, -4.4], ['tree', 4.7, 4]], guys: [[-1.2, 4.3, 'b', 3.4, 4.3], [-.6, 3.1, 's']] }, ...root.STRIKE_LEVELS];
})(typeof globalThis !== 'undefined' ? globalThis : this);
