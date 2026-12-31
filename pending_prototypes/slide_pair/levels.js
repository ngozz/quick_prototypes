(function (global) {
  'use strict';

  const LEVELS = [
    {
      name: 'First Align',
      subtitle: 'Tap matching tiles with a clear line, or slide to align',
      moveBudget: 5,
      grid: [
        ['A',  null, null, 'A' ],
        [null, 'B',  null, null],
        [null, null, 'B',  null],
        [null, null, null, null],
      ],
    },
    {
      name: 'Slide Shot',
      subtitle: 'One slide unlocks a pair hidden across the stone wall',
      moveBudget: 7,
      grid: [
        ['A',  null, 'B',  null],
        [null, 'W',  null, 'B' ],
        ['C',  null, null, 'C' ],
        [null, null, 'A',  null],
      ],
    },
    {
      name: 'Four Winds',
      subtitle: 'Clear the middle lane first to open long matches',
      moveBudget: 9,
      grid: [
        ['A',  null, 'D',  null, 'B' ],
        [null, 'C',  null, 'C',  null],
        ['D',  null, 'W',  null, 'A' ],
        [null, 'B',  null, null, null],
      ],
    },
    {
      name: 'Garden Cross',
      subtitle: 'Match fast — stone pillars split the lanes',
      moveBudget: 11,
      grid: [
        ['A',  null, 'B',  null, 'C' ],
        [null, 'W',  null, 'W',  null],
        ['D',  null, 'A',  null, 'D' ],
        [null, 'C',  null, 'B',  null],
        ['E',  null, null, null, 'E' ],
      ],
    },
    {
      name: 'Grand Hall',
      subtitle: 'Five pairs locked behind angled slides',
      moveBudget: 12,
      grid: [
        ['A',  null, 'C',  null, 'D' ],
        [null, 'B',  null, 'E',  null],
        ['E',  'W',  null, 'W',  'A' ],
        [null, 'D',  null, 'B',  null],
        [null, null, 'C',  null, null],
      ],
    },
  ];

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = LEVELS;
  } else {
    global.SLIDE_PAIR_LEVELS = LEVELS;
  }
})(typeof window !== 'undefined' ? window : globalThis);
