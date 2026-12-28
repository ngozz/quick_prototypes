/* The levels. x is -4..4 (left/right), y is 0..11 (0 = front rail). Darts start at (0, -1.9).
   m: [kind, x, y, degrees]   kinds: R red classic, B blue tall, O orange round, G green long, P pink tiny, V violet cushion. "+" = shield
   fly: [centre x, centre y, radius, speed, start angle]   glass, tnt: [x, y]
   spikes, blocks: [x, y, width, depth]   mirrors: [x, y, width, degrees]
   Run tools/check_levels.js after changing anything here. */
(function (root) {
const LEVELS = [
  // 1-4: lanes and pushing
  { darts: 2, tip: ['Hold to aim, let go to throw', 'A dart goes through everyone in its lane.'],
    m: [['R', 0, 2.6], ['B', 0, 4.6], ['O', 0, 6.9], ['P', 0, 9]] },
  { darts: 4, tip: ['Pick your lanes', 'You have few darts. Find lanes with two or more balloons.'],
    m: [['R', -1.2, 3], ['B', -1.8, 5.4], ['V', -2.5, 8.1], ['R', 1.2, 3], ['P', 1.8, 5.4], ['O', 2.5, 8.1], ['G', 0, 6.6]] },
  { darts: 4, tip: ['A pop pushes', 'Everyone inside the ring slides away from it. The outlines show where they stop.'],
    m: [['O', -1.2, 5], ['R', -2.7, 5.7], ['B', 2.7, 5.7], ['P', -3, 4.1], ['V', 1.2, 4.6], ['R', -0.4, 8.1]] },
  { darts: 6,
    m: [['R', -3.2, 3.3], ['B', 3.2, 3.3], ['O', -0.9, 4], ['P', -2.4, 5.2], ['P', 2.4, 5.2], ['G', 0, 6.2], ['V', -2.4, 8.8], ['V', 2.4, 8.8]] },
  // 5-6: glass
  { darts: 2, tip: ['Glass balloon', 'It shatters and pops everyone its ring touches.'],
    glass: [[0, 5.2]], m: [['R', -1.6, 4.2], ['P', 1.6, 4.2], ['B', -1.5, 6.6], ['R', 1.5, 6.6], ['O', 0, 8.6]] },
  { darts: 3,
    glass: [[-1.9, 4], [1.9, 7.6]], m: [['R', -2.7, 2.5], ['P', -1.6, 2], ['V', -3.3, 4.4], ['B', 3.3, 5.2], ['R', 1.2, 5.6], ['P', 2.9, 9.7], ['O', 0.8, 9.7], ['G', -2, 9.1]] },
  // 7-8: spikes
  { darts: 4, tip: ['Spikes', 'Push balloons onto them.'],
    spikes: [[0, 6.6, 3.2]], m: [['O', -0.9, 3.3], ['R', -2.1, 4.8], ['P', 2.1, 4.8], ['B', -1.5, 7.5], ['R', 1.5, 7.5], ['V', 0.2, 9.3]] },
  { darts: 5,
    spikes: [[-3, 7, 1.8], [3, 4, 1.8]], m: [['R', -2.4, 5.5], ['P', -1.3, 4.1], ['V', 0.3, 3], ['B', 2.9, 5.7], ['O', 1, 5.8], ['G', -0.6, 7.5], ['R', -2.6, 8.9], ['P', 1.6, 8.4], ['B', 2.7, 9.7]] },
  // 9-10: TNT
  { darts: 4, tip: ['TNT', 'It stops the dart and blows up everyone its ring touches.'],
    tnt: [[0, 5.6]], m: [['R', -2.1, 4.5], ['P', 2.1, 4.5], ['B', -2.6, 7.6], ['O', 1.1, 7], ['G', -0.2, 8.9], ['V', -2.8, 9.8], ['V', 2.8, 9.8]] },
  { darts: 5,
    tnt: [[-2, 4], [2, 8]], m: [['R', -3.4, 2.8], ['P', -.6, 2.6], ['V', -3.3, 5.6], ['B', -.4, 5], ['R', 3.4, 6.6], ['O', .3, 8.2], ['P', 3.4, 9.6], ['R', 1.2, 10.2], ['G', 2.6, 3], ['B', -2.8, 9]] },
  // 11-12: shields
  { darts: 5, tip: ['Shield', 'It takes two hits: first the shield, then the balloon.'],
    m: [['V+', 0.4, 3.4], ['R+', -0.4, 5.6], ['O', -0.1, 8], ['P', -1.7, 4.4], ['P', 1.7, 4.4], ['B', -2.1, 7.6], ['B', 2.1, 7.6]] },
  { darts: 5,
    glass: [[0, 4.6]], spikes: [[0, 10.4, 3]], m: [['R+', -1.9, 4], ['R+', 1.3, 3.4], ['V+', -1.9, 6.8], ['V+', 2.6, 6.4], ['G', 0.6, 8.1], ['B', -2.5, 7.8], ['B', 2.9, 9.4], ['P', -0.2, 3.1]] },
  // 13-14: flyers
  { darts: 4, tip: ['Flyer', 'It stays on its track and cannot be pushed. Time your throw.'],
    fly: [[0, 5.8, 2.7, .9, 0], [0, 5.8, 2.7, .9, 2.09], [0, 5.8, 2.7, .9, 4.19]], m: [['P', 0, 4.6], ['R', -.9, 5.9], ['R', .9, 5.9], ['B', 0, 7.1]] },
  { darts: 5,
    fly: [[-1.7, 7.4, 1.75, 1.2, 0], [-1.7, 7.4, 1.75, 1.2, 3.14], [2.1, 3.6, 1.25, -1.3, 1]], glass: [[-1.7, 7.4]],
    m: [['P', 2.1, 3.6], ['B', 2.4, 7.6], ['O', 2.9, 9.8], ['R', -3.1, 3], ['V', -1.2, 3.4], ['P', .8, 6]] },
  // 15-16: mirrors
  { darts: 4, tip: ['Mirror', 'Darts bounce off it. Follow the lane to see where they go.'],
    blocks: [[0, 4.2, 3]], mirrors: [[-3.3, 6.2, 2.2, 60], [3.3, 6.2, 2.2, -75]],
    m: [['R', -1.3, 6.35], ['B', 0.1, 6.5], ['V', 1.4, 6.7], ['O', 0, 8.6], ['P', -1.6, 9.8], ['G', 0, 2.4]] },
  { darts: 5,
    blocks: [[-1.4, 3.8, 1.6]], mirrors: [[3.3, 5.4, 2, 118]],
    m: [['P', 1.2, 5.7], ['B', -0.3, 6], ['R', -1.6, 6.3], ['P', -2.9, 6.9], ['V', 0.8, 3.1], ['R', 1.2, 8.4], ['O', -0.7, 8.9], ['G', -2.4, 2.4]] },
  // 17-20: everything together
  { darts: 4,
    glass: [[-2.2, 7]], tnt: [[2.4, 4.4]], spikes: [[0, 10.5, 2.6]],
    m: [['R', -3.2, 8], ['P', -0.8, 8.5], ['V', -2.9, 5.9], ['R', -0.4, 5.4], ['B', 3.2, 6], ['P', 0.9, 5.6], ['P', 3.2, 2.8], ['V+', 0.6, 3.3], ['O', 2.9, 8.4], ['G', -2.7, 2.7]] },
  { darts: 6,
    fly: [[0, 6.2, 2.9, .8, 0], [0, 6.2, 2.9, .8, 3.14]], tnt: [[0, 6.2]],
    m: [['R+', -0.9, 5.2], ['R+', 0.9, 5.2], ['V', -0.9, 7.7], ['V', 0.9, 7.7], ['P', -3.5, 2], ['P', 3.5, 2], ['B', -3.1, 10.1], ['B', 3.1, 10.1], ['O', 0.3, 2]] },
  { darts: 4,
    blocks: [[0, 3.8, 2.2]], mirrors: [[-3.2, 5.2, 2.4, 72], [3.2, 5.2, 2.4, -72]], spikes: [[-2.9, 10, 1.8], [2.9, 10, 1.8]], glass: [[0, 7.4]],
    m: [['V+', 0.2, 4.9], ['R', -1.8, 6.1], ['R', 1.8, 6.1], ['P', -2, 8.5], ['P', 2, 8.5], ['O', 0.1, 9.3], ['B', -1.6, 2.5], ['B', 1.6, 2.5], ['G', -0.1, 1.6]] },
  { darts: 6, tip: ['Final party', 'Everything at once. Good luck!'],
    fly: [[0, 5.8, 3, .7, 1], [0, 5.8, 3, .7, 4.14]], glass: [[-1.2, 7.2]], tnt: [[1.3, 7]], spikes: [[0, 4, 2.2]],
    m: [['R+', -0.7, 5.5], ['R+', 0.7, 5.5], ['P', 0.6, 1.5], ['V', -2.7, 1.5], ['V', 2.7, 1.5], ['B', -2.7, 10.1], ['O', -0.7, 10], ['B', 3.4, 10], ['P', -0.2, 7.9]] },
];
root.DART_LEVELS = LEVELS; if (typeof module !== 'undefined' && module.exports) module.exports = LEVELS;
})(typeof globalThis !== 'undefined' ? globalThis : this);
