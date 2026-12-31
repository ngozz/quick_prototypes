(function (global) {
  'use strict';

  const LEVELS = [
    {
      name: 'Snack Run',
      subtitle: 'Eat two Tier-1 pips to grow and swallow the Tier-2 crate',
      start: [2, 0],
      startSize: 1,
      growAt: { 1: 2, 2: 2 },
      stepBudget: 14,
      grid: [
        [null, 1,    null, null, null],
        [null, 'W',  null, 2,    null],
        [null, 1,    2,    'W',  3   ],
        [null, null, null, null, null],
        [null, null, null, null, null],
      ],
    },
    {
      name: 'Gate Keeper',
      subtitle: 'Tier-2 guards the hallway — grow before pushing right',
      start: [2, 0],
      startSize: 1,
      growAt: { 1: 2, 2: 2, 3: 2 },
      stepBudget: 20,
      grid: [
        [1,    null, 2,    null, 3   ],
        [null, 'W',  'W',  null, 'W' ],
        [null, 1,    2,    1,    3   ],
        [null, 'W',  null, null, null],
        [null, null, null, null, 4   ],
      ],
    },
    {
      name: 'Spiral Feast',
      subtitle: 'Plan a tight loop to avoid backtracking',
      start: [0, 0],
      startSize: 1,
      growAt: { 1: 2, 2: 2, 3: 2 },
      stepBudget: 19,
      grid: [
        [null, 1,    2,    null, 3   ],
        [1,    'W',  'W',  null, 'W' ],
        [2,    null, 4,    2,    3   ],
        [null, 'W',  1,    'W',  null],
        [null, null, null, null, null],
      ],
    },
    {
      name: 'Vault Snack',
      subtitle: 'Clear the outer ring before cracking the Tier-4 core',
      start: [4, 2],
      startSize: 1,
      growAt: { 1: 2, 2: 3, 3: 2 },
      stepBudget: 24,
      grid: [
        [3,    null, 4,    null, 3   ],
        [null, 'W',  2,    'W',  null],
        [2,    1,    'W',  1,    2   ],
        [null, null, 1,    null, null],
        [1,    null, null, null, 1   ],
      ],
    },
    {
      name: 'Black Star',
      subtitle: 'Four tiers deep — every wasted step hurts',
      start: [2, 2],
      startSize: 1,
      growAt: { 1: 2, 2: 3, 3: 3 },
      stepBudget: 28,
      grid: [
        [4,    null, 3,    null, 4   ],
        [null, 2,    'W',  2,    null],
        [3,    1,    null, 1,    3   ],
        [null, 2,    'W',  2,    null],
        [1,    null, 3,    null, 1   ],
      ],
    },
  ];

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = LEVELS;
  } else {
    global.HOLE_GROW_LEVELS = LEVELS;
  }
})(typeof window !== 'undefined' ? window : globalThis);
