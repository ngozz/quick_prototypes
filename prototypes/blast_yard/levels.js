/* Levels. The arena is 9 wide (x -4.5 to 4.5) and 11 deep (z -5.5 at the back to 5.5 at the front).
     stones    [x, z]                 never break, and shield what is behind them
     stacks    { x, z, h, rot, on }   a column h crates high. "on: 0.9" puts it on top of a stone
     rows      { x, z, n: [3, 2, 1], rot }   a brick wall, bottom row first
     pyramids  { x, z, n, rot }       n x n at the bottom
     ninjas    [x, z]                 stand on whatever is there, or on the ground
     walkers   [x, z]                 bombs with legs. They go off when a blast touches them
     par       bombs for three stars. One more is two stars
   After changing a level run: node tools/check_winnable.js */
window.LEVELS = [
  { name: 'First fuse', bombs: 4, par: 2, start: [0, 3.6],
    stones: [[-3, -3], [3, -3], [-3, 1], [3, 1], [0, -4], [-1.5, 4.6], [1.5, 4.6]],
    stacks: [{ x: -0.85, z: -0.6, h: 1 }, { x: 0, z: -1.7, h: 1 }, { x: 0.85, z: -0.6, h: 1 },
      { x: -4, z: -4.8, h: 1 }, { x: 4, z: -4.8, h: 1 }, { x: -2.9, z: -1, h: 1, rot: 12 }, { x: 2.9, z: -1, h: 1, rot: -12 }],
    ninjas: [[-0.85, -0.6], [0.85, -0.6], [2.9, -1]] },

  { name: 'Timber', bombs: 6, par: 4, start: [0, 4.2],
    stones: [[-4, 2.2], [4, 2.2], [0, 0.6], [-2, -4.8], [2, -4.8]],
    stacks: [{ x: -2.4, z: 0, h: 3 }, { x: 2.4, z: -0.6, h: 4 }, { x: 0, z: -3, h: 3, rot: 45 },
      { x: -1.2, z: -3.4, h: 1 }, { x: 1.2, z: -3.4, h: 1 }, { x: -3.9, z: -2.6, h: 2 }, { x: 3.9, z: 3.8, h: 1 }, { x: 3.9, z: -3.2, h: 2 }],
    ninjas: [[-2.4, 0], [2.4, -0.6], [0, -3], [-3.9, -2.6]] },

  { name: 'Behind the stone', bombs: 7, par: 5, start: [-3.6, 4.4],
    stones: [[-2, 2.6], [0, 2.6], [2, 2.6], [-3, 0], [-1, 0], [1, 0], [3, 0], [-2, -2.6], [2, -2.6]],
    stacks: [{ x: 0, z: -2.6, h: 2 }, { x: 0, z: 0, h: 1 }, { x: -4, z: -1.4, h: 1 }, { x: 4, z: -1.4, h: 1 },
      { x: 3, z: 0, h: 1, on: 0.9 }, { x: 4, z: 4.6, h: 2, rot: 8 }, { x: 3, z: 4.7, h: 1, rot: -6 }],
    rows: [{ x: 0, z: -4.4, n: [3, 2, 1] }],
    ninjas: [[0, -4.4], [3, 0], [0, -1.2], [2.6, 1.3], [-3.2, -4]] },

  { name: 'Pyramid', bombs: 9, par: 6, start: [-2.2, 4.4],
    stones: [[-4, 0.9], [4, 1.9], [-1.6, -4.9], [1.6, -4.9], [0.2, 4.4], [-4, 4.4], [3.4, 4.2]],
    stacks: [{ x: -3.7, z: -3.6, h: 1 }, { x: 3.7, z: -3.6, h: 2 }, { x: 3.7, z: 0.6, h: 1 }],
    pyramids: [{ x: 0, z: -0.7, n: 4, rot: 45 }],
    ninjas: [[0, -0.7], [-3.7, -3.6], [3.7, -3.6], [3.7, 0.6]] },

  { name: 'Walking bomb', bombs: 8, par: 5, start: [0, 4.6],
    stones: [[-2.6, 3], [2.6, 3], [-4, 0], [4, 0], [0, -1.6], [-2, -4.9], [2, -4.9]],
    stacks: [{ x: -3.4, z: -3.2, h: 4 }, { x: 3.4, z: -3.2, h: 3 }, { x: 0, z: -1.6, h: 2, on: 0.9 }, { x: -4, z: 4.8, h: 1 }, { x: 4, z: 4.8, h: 1 }],
    rows: [{ x: -2, z: 0.9, n: [3, 2, 1] }, { x: 2, z: 0.9, n: [3, 2, 1] }],
    ninjas: [[-3.4, -3.2], [3.4, -3.2], [0, -1.6], [-2, 0.9], [2, 0.9]],
    walkers: [[0, 2.4], [1.8, -1.4]] },
];
