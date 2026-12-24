/* Levels. Each one is made by hand around a single idea.
   The arena is 9 wide (x -4.5 to 4.5) and 11 deep (z -5.5 at the back to 5.5 at the front).
     tip       shown when the level starts
     stones    [x, z]                 never break, and shield what is behind them
     stacks    { x, z, h, rot, kind } a column h crates high. kind is one letter per crate from the bottom:
                                      w wood, i iron (2 health). Left out, all are wood
     rows      { x, z, n: [3, 2, 1], rot }   a brick wall, bottom row first
     pyramids  { x, z, n, rot }       n x n at the bottom
     ninjas    [x, z] or [x, z, 'stay']      stand on whatever is there. On the ground they wander, unless they stay
     walkers   { route: [[x, z], ...], loop, count }   bombs that walk a fixed route, back and forth or in a loop.
                                      A blast lights them, they run on about 2.9 crates, then go off
     par       bombs for three stars. One more is two stars
   After changing a level run: node tools/check_winnable.js */
(function () {
  // a row of stones with a hole in the middle that a walking bomb fits through and the hero does not
  const wall = z => [-4.08, -3.235, -2.39, -1.545, -0.7, 0.7, 1.545, 2.39, 3.235, 4.08].map(x => [x, z]);
  // a closed stone room with the same kind of hole in its front
  const room = (cx, cz) => {
    const s = [-1.545, -0.7725, 0, 0.7725, 1.545], out = [[-1.545, 1.545], [-0.7, 1.545], [0.7, 1.545], [1.545, 1.545]];
    for (const a of s) { out.push([a, -1.545]); if (Math.abs(a) < 1.5) out.push([-1.545, a], [1.545, a]); }
    return out.map(([x, z]) => [cx + x, cz + z]);
  };

  window.LEVELS = [
    // One bomb between two crates gets both
    { name: 'First fuse', bombs: 4, par: 2, start: [0, 3.6],
      stones: [[-3, -3], [3, -3], [-3, 1], [3, 1], [0, -4], [-1.5, 4.6], [1.5, 4.6]],
      stacks: [{ x: -0.85, z: -0.6, h: 1 }, { x: 0, z: -1.7, h: 1 }, { x: 0.85, z: -0.6, h: 1 },
        { x: -4, z: -4.8, h: 1 }, { x: 4, z: -4.8, h: 1 }, { x: -2.9, z: -1, h: 1, rot: 12 }, { x: 2.9, z: -1, h: 1, rot: -12 }],
      ninjas: [[-0.85, -0.6], [0.85, -0.6], [2.9, -1]] },

    // The blast cannot reach the top, so take out the bottom. The two towers in the middle can share a bomb
    { name: 'Timber', tip: 'Too high to hit. Blow up the bottom and let them fall.', bombs: 4, par: 3, start: [0, 4.4],
      stones: [[-4, 2.4], [4, 2.4], [-2.6, -4.9], [2.6, -4.9], [0, 2.2]],
      stacks: [{ x: -0.9, z: -0.4, h: 3 }, { x: 0.9, z: -0.4, h: 4 }, { x: -3.6, z: -1.8, h: 4, rot: 20 }, { x: 3.6, z: -1.8, h: 3, rot: -20 },
        { x: -2.2, z: 3.9, h: 1, rot: 10 }, { x: 2.4, z: 3.7, h: 2, rot: -8 }, { x: 0, z: -4.6, h: 2 }],
      ninjas: [[-0.9, -0.4], [0.9, -0.4], [-3.6, -1.8], [3.6, -1.8]] },

    // Four ninjas, each with a stone at their back. The middle sees all of them
    { name: 'The perfect spot', tip: 'Stones block the blast. Find the spot that sees everyone.', bombs: 4, par: 1, start: [3.4, 4.4],
      stones: [[-1, -1.8], [1, -1.8], [-1, 0.2], [1, 0.2], [0, -3], [-2.2, -0.8], [2.2, -0.8],
        [-3.9, -3.6], [3.9, -3.6], [-3.6, 2.6], [3.6, 2.2], [-1.6, 3.4], [1.4, 3.6]],
      stacks: [{ x: -4, z: -4.9, h: 2 }, { x: 4, z: -4.9, h: 1 }, { x: -2.6, z: 4.8, h: 1, rot: 14 }],
      ninjas: [[0, -2.1, 'stay'], [-1.3, -0.8, 'stay'], [1.3, -0.8, 'stay'], [0, 0.5, 'stay']] },

    // Iron takes two hits, or two bombs at once. On the right, wood under iron is the weak point. In the corner, a vault
    { name: 'Iron', tip: 'Iron crates take two hits. Or two bombs at once.', bombs: 7, par: 5, start: [0, 4.2],
      stones: [[-4, 1.8], [4, 1.8], [0, 1.4], [0, -4.8]],
      stacks: [{ x: -2.2, z: 0, h: 2, kind: 'ii' }, { x: 2.2, z: 0, h: 4, kind: 'wwii' },
        { x: -3, z: -4.95, h: 1, kind: 'i' }, { x: -3, z: -3.95, h: 1, kind: 'i' }, { x: -4, z: -3.95, h: 1, kind: 'i' },
        { x: 3.4, z: -4, h: 2, kind: 'wi', rot: 10 }, { x: 0, z: -2.2, h: 1, kind: 'i', rot: 45 }],
      ninjas: [[-2.2, 0], [2.2, 0], [-4, -4.95, 'stay']] },

    // The big collapse
    { name: 'Pyramid', tip: 'Eat away at the bottom until it all comes down.', bombs: 6, par: 4, start: [-2.2, 4.4],
      stones: [[-4, 0.9], [4, 1.9], [-1.6, -4.9], [1.6, -4.9], [0.2, 4.4], [-4, 4.4], [3.4, 4.2]],
      stacks: [{ x: -3.7, z: -3.6, h: 1 }, { x: 3.7, z: -3.6, h: 2 }, { x: 3.7, z: 0.6, h: 1 }],
      pyramids: [{ x: 0, z: -0.7, n: 4, rot: 45 }],
      ninjas: [[0, -0.7], [-3.7, -3.6], [3.7, -3.6], [3.7, 0.6]] },

    // You do not fit through the hole, the walking bomb does. Light it just before it goes in
    { name: 'Special delivery', tip: 'You can’t get in, but the walking bomb can. Light it and it runs on.', bombs: 5, par: 2, start: [2.4, 4.2],
      stones: [...wall(-1), [-4, 4.8], [4, 4.8], [2.2, 1.6]],
      stacks: [{ x: 3.6, z: 2.2, h: 2 }, { x: -3.8, z: 3.4, h: 1, rot: 10 }],
      ninjas: [[-0.95, -3.3, 'stay'], [0.95, -3.3, 'stay'], [0, -4, 'stay'], [3.6, 2.2]],
      walkers: [{ route: [[-2.6, 1.7], [0, 1.7], [0, -3]] }] },

    // Crates stand on the route. Clear them, then deliver
    { name: 'Open the gate', tip: 'Crates turn the walking bomb back. Clear its way.', bombs: 6, par: 4, start: [2.6, 4.4],
      stones: [...room(1, -2.6), [-2.6, 2.6], [-2.6, 3.5], [-2.6, -0.6], [-2.6, -1.5], [-2.6, 4.4]],
      stacks: [{ x: -3.7, z: 1.5, h: 1 }, { x: -1.6, z: 0.6, h: 1, kind: 'i' }, { x: 3.6, z: 2.6, h: 3 }, { x: -3.8, z: -4.6, h: 1 }],
      ninjas: [[0.3, -2.9, 'stay'], [1.7, -2.9, 'stay'], [1, -3.3, 'stay'], [3.6, 2.6]],
      walkers: [{ route: [[-3.7, 4.6], [-3.7, 0.6], [1, 0.6], [1, -2.5]] }] },

    // One bomb can set off the whole ring
    { name: 'Chain reaction', tip: 'Light one and get out of the way.', bombs: 4, par: 2, start: [0, 4.6],
      stones: [[-4.05, 4.6], [4.05, 4.6], [-1.5, 3.9], [1.5, 3.9]],
      stacks: [{ x: -3.8, z: -1.8, h: 2 }, { x: 3.8, z: -1.8, h: 2 }, { x: -3.8, z: 1.4, h: 2 }, { x: 3.8, z: 1.4, h: 2 }, { x: 0, z: -4.4, h: 2 }],
      pyramids: [{ x: 0, z: -0.4, n: 2 }],
      ninjas: [[0, -0.4], [-3.8, -1.8], [3.8, -1.8], [-3.8, 1.4], [3.8, 1.4], [0, -4.4]],
      walkers: [{ route: [[-2.6, -3.1], [2.6, -3.1], [2.6, 2.3], [-2.6, 2.3]], loop: true, count: 7 }] },
  ];
})();
