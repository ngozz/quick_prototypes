/* The levels. x is -4.2..4.2 (left/right), y is 0..12.5 (0 = front rail). Darts start at (0, -2.2).
   m: [kind, x, y, degrees]   kinds: R red classic, G green tall, O orange round, V violet long, P pink tiny, B blue block. "+" = shield
   fly: [centre x, centre y, radius, speed, start angle]   glass, tnt: [x, y]
   spikes, blocks: [x, y, width, depth]   mirrors: [x, y, width, degrees]
   Run tools/check_levels.js after changing anything here. */
(function (root) {
const LEVELS = [
  // 1-4: lanes and pushing
  { darts: 2, tip: ['Hold to aim, let go to throw', 'A dart goes through everyone in its lane.'],
    m: [['R', 0, 3], ['G', 0, 5.2], ['O', 0, 7.8], ['P', 0, 10.2]] },
  { darts: 4, tip: ['Pick your lanes', 'You have few darts. Find lanes with two or more balloons.'],
    m: [['R', -1.3, 3.4], ['G', -1.9, 6.1], ['B', -2.6, 9.2], ['R', 1.3, 3.4], ['P', 1.9, 6.1], ['O', 2.6, 9.2], ['V', 0, 7.5]] },
  { darts: 5, tip: ['A pop pushes', 'Everyone nearby slides away from it. The arrows show where they stop.'],
    m: [['O', -1.3, 5.7], ['R', -2.8, 6.5], ['G', 2.8, 6.5], ['P', -3.2, 4.7], ['B', 1.3, 5.2], ['R', -0.4, 9.2]] },
  { darts: 6,
    m: [['R', -3.4, 3.8], ['G', 3.4, 3.8], ['O', -0.9, 4.5], ['P', -2.5, 5.9], ['P', 2.5, 5.9], ['V', 0, 7], ['B', -2.5, 10], ['B', 2.5, 10]] },
  // 5-6: glass
  { darts: 2, tip: ['Glass balloon', 'It shatters and pops everyone nearby.'],
    glass: [[0, 5.9]], m: [['R', -1.7, 4.8], ['P', 1.7, 4.8], ['G', -1.6, 7.5], ['R', 1.6, 7.5], ['O', 0, 9.8]] },
  { darts: 3,
    glass: [[-2, 4.5], [2, 8.6]], m: [['R', -2.8, 2.8], ['P', -1.7, 2.3], ['B', -3.5, 5], ['G', 3.5, 5.9], ['R', 1.3, 6.4], ['P', 3, 11], ['O', 0.8, 11], ['V', -2.1, 10.3]] },
  // 7-8: spikes
  { darts: 4, tip: ['Spikes', 'Push balloons onto them.'],
    spikes: [[0, 7.5, 3.5]], m: [['O', -0.9, 3.8], ['R', -2.2, 5.5], ['P', 2.2, 5.5], ['G', -1.6, 8.5], ['R', 1.6, 8.5], ['B', 0.2, 10.6]] },
  { darts: 5,
    spikes: [[-3.2, 8, 2], [3.2, 4.5, 2]], m: [['R', -2.5, 6.3], ['P', -1.4, 4.7], ['B', 0.3, 3.4], ['G', 3, 6.5], ['O', 1.1, 6.6], ['V', -0.6, 8.5], ['R', -2.7, 10.1], ['P', 1.7, 9.5], ['G', 2.8, 11]] },
  // 9-10: TNT
  { darts: 4, tip: ['TNT', 'It stops the dart and blows up everyone nearby.'],
    tnt: [[0, 6.4]], m: [['R', -2.2, 5.1], ['P', 2.2, 5.1], ['G', -2.7, 8.6], ['O', 1.2, 8], ['V', -0.2, 10.1], ['B', -2.9, 11.1], ['B', 2.9, 11.1]] },
  { darts: 5,
    tnt: [[-2.1, 4.5], [2.1, 9.1]], m: [['R', -3.6, 3.2], ['P', -0.6, 3], ['B', -3.5, 6.4], ['G', -0.4, 5.7], ['R', 3.6, 7.5], ['O', 0.3, 9.3], ['P', 3.6, 10.9], ['R', 1.3, 11.6], ['V', 2.7, 3.4], ['G', -2.9, 10.2]] },
  // 11-12: shields
  { darts: 5, tip: ['Shield', 'It takes two hits: first the shield, then the balloon.'],
    m: [['B+', 0.4, 3.9], ['R+', -0.4, 6.4], ['O', -0.1, 9.1], ['P', -1.8, 5], ['P', 1.8, 5], ['G', -2.2, 8.6], ['G', 2.2, 8.6]] },
  { darts: 5,
    glass: [[0, 5.2]], spikes: [[0, 11.8, 3.3]], m: [['R+', -2, 4.5], ['R+', 1.4, 3.9], ['B+', -2, 7.7], ['B+', 2.7, 7.3], ['V', 0.6, 9.2], ['G', -2.6, 8.9], ['G', 3, 10.7], ['P', -0.2, 3.5]] },
  // 13-14: flyers
  { darts: 4, tip: ['Flyer', 'It stays on its track and cannot be pushed. Time your throw.'],
    fly: [[0, 6.6, 3, 0.9, 0], [0, 6.6, 3, 0.9, 2.09], [0, 6.6, 3, 0.9, 4.19]], m: [['P', 0, 5.2], ['R', -0.9, 6.7], ['R', 0.9, 6.7], ['G', 0, 8.1]] },
  { darts: 5,
    fly: [[-1.8, 8.4, 1.9, 1.2, 0], [-1.8, 8.4, 1.9, 1.2, 3.14], [2.2, 4.1, 1.4, -1.3, 1]], glass: [[-1.8, 8.4]],
    m: [['P', 2.2, 4.1], ['G', 2.5, 8.6], ['O', 3, 11.1], ['R', -3.3, 3.4], ['B', -1.3, 3.9], ['P', 0.8, 6.8]] },
  // 15-16: mirrors
  { darts: 4, tip: ['Mirror', 'Darts bounce off it. Follow the lane to see where they go.'],
    blocks: [[0, 4.8, 3.3]], mirrors: [[-3.5, 7, 2.4, 60], [3.5, 7, 2.4, -75]],
    m: [['R', -1.4, 7.2], ['G', 0.1, 7.4], ['B', 1.5, 7.6], ['O', 0, 9.8], ['P', -1.7, 11.1], ['V', 0, 2.7]] },
  { darts: 5,
    blocks: [[-1.5, 4.3, 1.8]], mirrors: [[3.5, 6.1, 2.2, 118]],
    m: [['P', 1.3, 6.5], ['G', -0.3, 6.8], ['R', -1.7, 7.2], ['P', -3, 7.8], ['B', 0.8, 3.5], ['R', 1.3, 9.5], ['O', -0.7, 10.1], ['V', -2.5, 2.7]] },
  // 17-20: everything together
  { darts: 4,
    glass: [[-2.3, 8]], tnt: [[2.5, 5]], spikes: [[0, 11.9, 2.9]],
    m: [['R', -3.4, 9.1], ['P', -0.8, 9.7], ['B', -3, 6.7], ['R', -0.4, 6.1], ['G', 3.4, 6.8], ['P', 0.9, 6.4], ['P', 3.4, 3.2], ['B+', 0.6, 3.8], ['O', 3, 9.5], ['V', -2.8, 3.1]] },
  { darts: 6,
    fly: [[0, 7, 3.2, 0.8, 0], [0, 7, 3.2, 0.8, 3.14]], tnt: [[0, 7]],
    m: [['R+', -0.9, 5.9], ['R+', 0.9, 5.9], ['B', -0.9, 8.8], ['B', 0.9, 8.8], ['P', -3.7, 2.3], ['P', 3.7, 2.3], ['G', -3.3, 11.5], ['G', 3.3, 11.5], ['O', 0.3, 2.3]] },
  { darts: 4,
    blocks: [[0, 4.3, 2.4]], mirrors: [[-3.4, 5.9, 2.6, 72], [3.4, 5.9, 2.6, -72]], spikes: [[-3, 11.4, 2], [3, 11.4, 2]], glass: [[0, 8.4]],
    m: [['B+', 0.2, 5.6], ['R', -1.9, 6.9], ['R', 1.9, 6.9], ['P', -2.1, 9.7], ['P', 2.1, 9.7], ['O', 0.1, 10.6], ['G', -1.7, 2.8], ['G', 1.7, 2.8], ['V', -0.1, 1.8]] },
  { darts: 6, tip: ['Final party', 'Everything at once. Good luck!'],
    fly: [[0, 6.6, 3.3, 0.7, 1], [0, 6.6, 3.3, 0.7, 4.14]], glass: [[-1.3, 8.2]], tnt: [[1.4, 8]], spikes: [[0, 4.5, 2.4]],
    m: [['R+', -0.7, 6.3], ['R+', 0.7, 6.3], ['P', 0.6, 1.7], ['B', -2.8, 1.7], ['B', 2.8, 1.7], ['G', -2.8, 11.5], ['O', -0.7, 11.4], ['G', 3.6, 11.4], ['P', -0.2, 8.6]] },
];
root.DART_LEVELS = LEVELS; if (typeof module !== 'undefined' && module.exports) module.exports = LEVELS;
})(typeof globalThis !== 'undefined' ? globalThis : this);
