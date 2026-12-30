(function (global) {
  'use strict';

  const LEVELS = [
    {
      name: 'First Seal',
      subtitle: 'Fill Coral to shatter the wax-sealed tube',
      capacity: 4,
      moveBudget: 9,
      tubes: [
        { cells: ['R', 'B', 'R', 'B'] },
        { cells: ['B', 'R', 'B', 'R'] },
        { cells: [], lockedBy: 'R' },
        { cells: [] },
      ],
    },
    {
      name: 'Sky Key',
      subtitle: 'Complete Sky first to open the sealed reserve',
      capacity: 4,
      moveBudget: 12,
      tubes: [
        { cells: ['G', 'R', 'B', 'B'] },
        { cells: ['R', 'G', 'R', 'B'] },
        { cells: ['B', 'G', 'G', 'R'] },
        { cells: [], lockedBy: 'B' },
        { cells: [] },
      ],
    },
    {
      name: 'Double Wax',
      subtitle: 'Chain two unlocks inside a tight pour budget',
      capacity: 4,
      moveBudget: 12,
      tubes: [
        { cells: ['Y', 'R', 'B', 'R'] },
        { cells: ['R', 'B', 'Y', 'B'] },
        { cells: ['B', 'Y', 'R', 'Y'] },
        { cells: [], lockedBy: 'R' },
        { cells: [], lockedBy: 'B' },
        { cells: [] },
      ],
    },
    {
      name: 'Four Flasks',
      subtitle: 'Every drop matters — unlock Green to breathe',
      capacity: 4,
      moveBudget: 15,
      tubes: [
        { cells: ['G', 'B', 'R', 'G'] },
        { cells: ['B', 'Y', 'G', 'B'] },
        { cells: ['R', 'G', 'Y', 'R'] },
        { cells: ['Y', 'R', 'B', 'Y'] },
        { cells: [], lockedBy: 'G' },
        { cells: [] },
      ],
    },
    {
      name: 'Grand Cellar',
      subtitle: 'Two sealed reserves guarded by Violet and Sky',
      capacity: 4,
      moveBudget: 17,
      tubes: [
        { cells: ['P', 'B', 'R', 'P'] },
        { cells: ['B', 'P', 'G', 'B'] },
        { cells: ['R', 'G', 'P', 'R'] },
        { cells: ['G', 'R', 'B', 'G'] },
        { cells: [], lockedBy: 'P' },
        { cells: [], lockedBy: 'B' },
        { cells: [] },
      ],
    },
  ];

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = LEVELS;
  } else {
    global.POUR_LOCK_LEVELS = LEVELS;
  }
})(typeof window !== 'undefined' ? window : globalThis);
