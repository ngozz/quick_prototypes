(function (global) {
  'use strict';

  const LEVELS = [
    {
      name: 'Starter Rail',
      subtitle: 'Match pairs straight down into each column',
      cols: 4,
      maxHeight: 3,
      plates: [
        {
          id: 'p1', layer: 1, color: '#f97316',
          bolts: [
            { id: 'a1', col: 0, row: 0, val: 1 },
            { id: 'a2', col: 1, row: 0, val: 2 },
            { id: 'a3', col: 2, row: 0, val: 1 },
          ],
        },
        {
          id: 'p2', layer: 0, color: '#38bdf8',
          bolts: [
            { id: 'b1', col: 0, row: 0, val: 1 },
            { id: 'b2', col: 0, row: 1, val: 2 },
            { id: 'b3', col: 1, row: 0, val: 2 },
            { id: 'b4', col: 2, row: 0, val: 1 },
            { id: 'b5', col: 3, row: 1, val: 4 },
            { id: 'b6', col: 3, row: 2, val: 4 },
          ],
        },
      ],
    },
    {
      name: 'Double Stack',
      subtitle: 'Chain 1→2→4 before a rail fills up',
      cols: 4,
      maxHeight: 3,
      plates: [
        {
          id: 'p1', layer: 1, color: '#ec4899',
          bolts: [
            { id: 'a1', col: 0, row: 0, val: 1 },
            { id: 'a2', col: 1, row: 1, val: 2 },
            { id: 'a3', col: 2, row: 0, val: 4 },
          ],
        },
        {
          id: 'p2', layer: 1, color: '#eab308',
          bolts: [
            { id: 'b1', col: 1, row: 0, val: 1 },
            { id: 'b2', col: 2, row: 1, val: 2 },
            { id: 'b3', col: 3, row: 0, val: 1 },
          ],
        },
        {
          id: 'p3', layer: 0, color: '#22c55e',
          bolts: [
            { id: 'c1', col: 0, row: 0, val: 1 },
            { id: 'c2', col: 0, row: 1, val: 2 },
            { id: 'c3', col: 1, row: 0, val: 1 },
            { id: 'c4', col: 1, row: 1, val: 2 },
            { id: 'c5', col: 2, row: 0, val: 4 },
            { id: 'c6', col: 3, row: 0, val: 1 },
          ],
        },
      ],
    },
    {
      name: 'Cross Lock',
      subtitle: 'Pull outer pairs first to trigger triple chains',
      cols: 4,
      maxHeight: 3,
      plates: [
        {
          id: 'p1', layer: 2, color: '#8b5cf6',
          bolts: [
            { id: 'a1', col: 1, row: 0, val: 2 },
            { id: 'a2', col: 2, row: 0, val: 1 },
          ],
        },
        {
          id: 'p2', layer: 1, color: '#06b6d4',
          bolts: [
            { id: 'b1', col: 0, row: 0, val: 4 },
            { id: 'b2', col: 1, row: 0, val: 1 },
            { id: 'b3', col: 1, row: 1, val: 1 },
            { id: 'b4', col: 3, row: 0, val: 2 },
          ],
        },
        {
          id: 'p3', layer: 1, color: '#f43f5e',
          bolts: [
            { id: 'c1', col: 0, row: 1, val: 2 },
            { id: 'c2', col: 2, row: 0, val: 1 },
            { id: 'c3', col: 2, row: 1, val: 2 },
            { id: 'c4', col: 3, row: 1, val: 2 },
          ],
        },
        {
          id: 'p4', layer: 0, color: '#10b981',
          bolts: [
            { id: 'd1', col: 0, row: 0, val: 2 },
            { id: 'd2', col: 0, row: 1, val: 2 },
            { id: 'd3', col: 1, row: 0, val: 2 },
            { id: 'd4', col: 2, row: 0, val: 2 },
            { id: 'd5', col: 3, row: 0, val: 4 },
          ],
        },
      ],
    },
    {
      name: 'Column Squeeze',
      subtitle: 'Watch the height limit — order sets up 1→2→4→8',
      cols: 4,
      maxHeight: 3,
      plates: [
        {
          id: 'p1', layer: 2, color: '#f59e0b',
          bolts: [
            { id: 'a1', col: 0, row: 0, val: 4 },
            { id: 'a2', col: 1, row: 0, val: 2 },
            { id: 'a3', col: 2, row: 0, val: 1 },
            { id: 'a4', col: 3, row: 0, val: 4 },
          ],
        },
        {
          id: 'p2', layer: 1, color: '#3b82f6',
          bolts: [
            { id: 'b1', col: 0, row: 0, val: 2 },
            { id: 'b2', col: 0, row: 1, val: 1 },
            { id: 'b3', col: 1, row: 0, val: 1 },
            { id: 'b4', col: 2, row: 0, val: 1 },
            { id: 'b5', col: 3, row: 0, val: 2 },
          ],
        },
        {
          id: 'p3', layer: 0, color: '#ef4444',
          bolts: [
            { id: 'c1', col: 0, row: 0, val: 1 },
            { id: 'c2', col: 0, row: 1, val: 1 },
            { id: 'c3', col: 1, row: 0, val: 1 },
            { id: 'c4', col: 1, row: 1, val: 4 },
            { id: 'c5', col: 2, row: 0, val: 2 },
            { id: 'c6', col: 2, row: 1, val: 4 },
            { id: 'c7', col: 3, row: 0, val: 2 },
          ],
        },
      ],
    },
    {
      name: 'Factory Vault',
      subtitle: 'Three layers deep — keep every rail alive',
      cols: 4,
      maxHeight: 3,
      plates: [
        {
          id: 'p1', layer: 2, color: '#a855f7',
          bolts: [
            { id: 'a1', col: 0, row: 0, val: 4 },
            { id: 'a2', col: 1, row: 0, val: 4 },
            { id: 'a3', col: 2, row: 0, val: 2 },
            { id: 'a4', col: 3, row: 0, val: 2 },
          ],
        },
        {
          id: 'p2', layer: 1, color: '#0ea5e9',
          bolts: [
            { id: 'b1', col: 0, row: 0, val: 2 },
            { id: 'b2', col: 0, row: 1, val: 2 },
            { id: 'b3', col: 1, row: 0, val: 2 },
            { id: 'b4', col: 1, row: 1, val: 1 },
            { id: 'b5', col: 2, row: 0, val: 1 },
            { id: 'b6', col: 3, row: 0, val: 1 },
          ],
        },
        {
          id: 'p3', layer: 0, color: '#14b8a6',
          bolts: [
            { id: 'c1', col: 0, row: 0, val: 1 },
            { id: 'c2', col: 0, row: 1, val: 1 },
            { id: 'c3', col: 1, row: 0, val: 1 },
            { id: 'c4', col: 1, row: 1, val: 1 },
            { id: 'c5', col: 2, row: 0, val: 1 },
            { id: 'c6', col: 2, row: 1, val: 4 },
            { id: 'c7', col: 3, row: 0, val: 1 },
            { id: 'c8', col: 3, row: 1, val: 4 },
          ],
        },
      ],
    },
  ];

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = LEVELS;
  } else {
    global.SCREW_MERGE_LEVELS = LEVELS;
  }
})(typeof window !== 'undefined' ? window : globalThis);
