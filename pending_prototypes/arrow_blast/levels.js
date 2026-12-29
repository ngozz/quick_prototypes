(function (global) {
  'use strict';

  const LEVELS = [
    {
      name: 'First Peel',
      subtitle: 'Break the outer color shell before firing behind it',
      rows: 5,
      cols: 5,
      hearts: 3,
      targets: [
        { id: 't1', r: 2, c: 2, color: 'R' },
        { id: 't2', r: 2, c: 3, color: 'R' },
        { id: 't3', r: 1, c: 2, color: 'B' },
      ],
      arrows: [
        { id: 'a1', r: 2, c: 0, dir: 'R', color: 'R' },
        { id: 'a2', r: 4, c: 2, dir: 'U', color: 'B' },
        { id: 'a3', r: 0, c: 2, dir: 'U', color: 'G' },
      ],
    },
    {
      name: 'Cross Shield',
      subtitle: 'Clear the vertical lane before firing across the center',
      rows: 5,
      cols: 5,
      hearts: 3,
      targets: [
        { id: 't1', r: 1, c: 2, color: 'G' },
        { id: 't2', r: 2, c: 2, color: 'G' },
        { id: 't3', r: 2, c: 1, color: 'B' },
        { id: 't4', r: 2, c: 3, color: 'B' },
        { id: 't5', r: 3, c: 3, color: 'Y' },
      ],
      arrows: [
        { id: 'a1', r: 0, c: 2, dir: 'D', color: 'G' },
        { id: 'a2', r: 2, c: 0, dir: 'R', color: 'B' },
        { id: 'a3', r: 4, c: 3, dir: 'U', color: 'Y' },
        { id: 'a4', r: 1, c: 0, dir: 'L', color: 'R' },
        { id: 'a5', r: 3, c: 0, dir: 'D', color: 'B' },
      ],
    },
    {
      name: 'Corner Key',
      subtitle: 'Unblock the yellow shot to open the red piercer',
      rows: 5,
      cols: 5,
      hearts: 3,
      targets: [
        { id: 't1', r: 1, c: 2, color: 'R' },
        { id: 't2', r: 2, c: 2, color: 'R' },
        { id: 't3', r: 2, c: 1, color: 'Y' },
        { id: 't4', r: 3, c: 1, color: 'Y' },
        { id: 't5', r: 3, c: 3, color: 'B' },
      ],
      arrows: [
        { id: 'a1', r: 0, c: 2, dir: 'D', color: 'R' },
        { id: 'a2', r: 0, c: 1, dir: 'D', color: 'Y' },
        { id: 'a3', r: 3, c: 0, dir: 'R', color: 'B' },
        { id: 'a4', r: 1, c: 4, dir: 'L', color: 'G' },
        { id: 'a5', r: 4, c: 1, dir: 'L', color: 'Y' },
        { id: 'a6', r: 2, c: 0, dir: 'R', color: 'R' },
      ],
    },
    {
      name: 'Armor Ring',
      subtitle: 'Strip the outer ring in strict order',
      rows: 6,
      cols: 6,
      hearts: 3,
      targets: [
        { id: 't1', r: 1, c: 2, color: 'Y' },
        { id: 't2', r: 2, c: 2, color: 'R' },
        { id: 't3', r: 2, c: 3, color: 'R' },
        { id: 't4', r: 3, c: 3, color: 'B' },
        { id: 't5', r: 3, c: 4, color: 'B' },
        { id: 't6', r: 4, c: 2, color: 'G' },
      ],
      arrows: [
        { id: 'a1', r: 2, c: 0, dir: 'R', color: 'R' },
        { id: 'a2', r: 4, c: 0, dir: 'R', color: 'G' },
        { id: 'a3', r: 0, c: 3, dir: 'D', color: 'B' },
        { id: 'a4', r: 0, c: 2, dir: 'D', color: 'Y' },
        { id: 'a5', r: 3, c: 0, dir: 'R', color: 'B' },
        { id: 'a6', r: 2, c: 5, dir: 'U', color: 'P' },
        { id: 'a7', r: 5, c: 2, dir: 'R', color: 'G' },
      ],
    },
    {
      name: 'Core Breach',
      subtitle: 'Peel four staggered locks to expose the violet core',
      rows: 6,
      cols: 6,
      hearts: 3,
      targets: [
        { id: 't1', r: 1, c: 1, color: 'R' },
        { id: 't2', r: 1, c: 2, color: 'R' },
        { id: 't3', r: 2, c: 2, color: 'P' },
        { id: 't4', r: 2, c: 3, color: 'P' },
        { id: 't5', r: 3, c: 3, color: 'B' },
        { id: 't6', r: 3, c: 4, color: 'B' },
        { id: 't7', r: 4, c: 1, color: 'G' },
        { id: 't8', r: 4, c: 3, color: 'Y' },
      ],
      arrows: [
        { id: 'a1', r: 1, c: 0, dir: 'R', color: 'R' },
        { id: 'a2', r: 3, c: 0, dir: 'R', color: 'B' },
        { id: 'a3', r: 2, c: 0, dir: 'R', color: 'P' },
        { id: 'a4', r: 5, c: 1, dir: 'U', color: 'G' },
        { id: 'a5', r: 5, c: 3, dir: 'U', color: 'Y' },
        { id: 'a6', r: 0, c: 2, dir: 'D', color: 'Y' },
        { id: 'a7', r: 0, c: 4, dir: 'D', color: 'R' },
        { id: 'a8', r: 5, c: 0, dir: 'R', color: 'G' },
      ],
    },
  ];

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = LEVELS;
  } else {
    global.ARROW_BLAST_LEVELS = LEVELS;
  }
})(typeof window !== 'undefined' ? window : globalThis);
