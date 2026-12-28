/* The levels. x goes right, z comes towards you, 0, 0 is the middle of the island.
   towers    [x, z, 'floors from the ground up', { w: half width, rot: degrees, trim: roof colour }]
             w wood, s stone (does not burn), r roof, p open platform. Add a digit for ninjas, b for a powder barrel, f for fireworks: 'w wb w2 r'
   props     [kind, x, z]   barrel, works (fireworks), hay, tree. All of them burn
   bridges   [tower, floor, tower, floor]   carry fire across
   guys      [x, z]   ninjas on the ground
   m         matches
   Run tools/check_levels.js after changing anything here. */
(function (root) {
const LEVELS = [
  { name: 'First spark', m: 3, isle: 6, tip: 'Tap the tower to throw a match',
    towers: [[0, 0, 'w w1 w2 w1 r', { w: 1.1, trim: 'red' }]],
    props: [['tree', -3.6, -1.6], ['tree', 3.7, -.8], ['hay', 2.6, 2.2]] },
  { name: 'Domino', m: 4, isle: 7.2, tip: 'Burn the right side and it falls to the right',
    towers: [[-3.9, 0, 'w w1 w w1 r', { trim: 'red' }], [0, 0, 'w w w2 w1 r', { trim: 'teal' }], [3.9, 0, 'w w1 w1 p1', {}]],
    props: [['tree', -2, -3.6], ['tree', 2.2, -4], ['tree', 5.6, 2.4], ['hay', -4.6, 3]] },
  { name: 'Powder', m: 3, isle: 7.6, tip: 'Barrels go boom',
    towers: [[-3.4, -2.4, 'w w1 w2 r', { trim: 'plum' }], [3.4, -2.4, 'w wb w1 w1 r', { trim: 'teal' }], [-2.9, 2.6, 'w w2 p1', {}], [2.9, 2.6, 'w w1 w1 r', { trim: 'red' }]],
    props: [['barrel', 0, -2.2], ['barrel', .6, 2.6], ['tree', -5.8, 0], ['tree', 6, .4], ['tree', 0, -5.6]] },
  { name: 'Stone feet', m: 5, isle: 8, tip: 'Stone does not burn. Aim above it',
    towers: [[-3.7, -2.6, 's w1 w2 r', { trim: 'teal' }], [0, -3.4, 's s w1 w2 r', { trim: 'plum' }], [3.8, -2.4, 's w1 w1 p2', {}], [-2.6, 2.6, 'w s w2 r', { trim: 'red' }], [2.7, 2.8, 'w w1 wb w1 r', { trim: 'red' }]],
    bridges: [[0, 2, 1, 2]], props: [['hay', 0, 2.4], ['tree', -6, .6], ['tree', 6.2, 1], ['tree', -5.4, 4.6]], guys: [[.2, .2]] },
  { name: 'Ninja village', m: 6, isle: 8.8, tip: 'Fireworks fly anywhere',
    towers: [[-4.4, -4, 'w w1 w w1 r', { trim: 'red' }], [0, -4.6, 's w1 w w2 w1 r', { w: 1.1, trim: 'plum' }], [4.4, -4, 'w w1 wb w1 r', { trim: 'teal' }], [-4.7, .4, 's w1 w1 p2', {}], [4.7, .4, 's s w2 r', { trim: 'red' }], [-2.4, 4, 'w wf w2 r', { trim: 'teal' }], [2.4, 4, 'w w1 w1 p1', {}]],
    bridges: [[0, 2, 1, 2]], props: [['works', 0, 0], ['barrel', 4.6, -1.8], ['hay', 0, 4.2], ['tree', -7, -2], ['tree', 7.2, -2], ['tree', 6, 4], ['tree', -6, 4]], guys: [[-1.4, .6], [1.4, .6]] },
];
root.BURN_LEVELS = LEVELS; if (typeof module !== 'undefined' && module.exports) module.exports = LEVELS;
})(typeof globalThis !== 'undefined' ? globalThis : this);
