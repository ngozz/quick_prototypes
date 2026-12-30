(function (global) {
  'use strict';

  const H2 = [[0, 0], [0, 1]];
  const V2 = [[0, 0], [1, 0]];
  const H3 = [[0, 0], [0, 1], [0, 2]];
  const V3 = [[0, 0], [1, 0], [2, 0]];
  const L3 = [[0, 0], [1, 0], [1, 1]];
  const J3 = [[0, 1], [1, 0], [1, 1]];
  const S2 = [[0, 0], [0, 1], [1, 0], [1, 1]];

  const LEVELS = [
    {
      name: 'First Weld',
      subtitle: 'Connect 4 matching tiles to trigger a weld burst',
      size: 5,
      targetClears: 8,
      initialGrid: [
        [null, null, null, null, null],
        [null, 'B',  'B',  null, null],
        [null, null, null, null, null],
        [null, 'R',  'R',  null, null],
        [null, null, null, null, null],
      ],
      pieces: [
        { color: 'B', cells: H2 },
        { color: 'R', cells: H2 },
        { color: 'B', cells: L3 },
        { color: 'R', cells: V2 },
        { color: 'G', cells: H3 },
        { color: 'G', cells: H2 },
        { color: 'Y', cells: L3 },
        { color: 'Y', cells: V2 },
      ],
    },
    {
      name: 'Dual Line',
      subtitle: 'Welds and full lines both count toward your quota',
      size: 5,
      targetClears: 12,
      initialGrid: [
        ['R',  'R',  null, 'B',  'B'],
        [null, null, null, null, null],
        ['G',  null, 'G',  'G',  null],
        [null, null, null, null, null],
        ['Y',  'Y',  null, null, 'Y'],
      ],
      pieces: [
        { color: 'B', cells: H2 },
        { color: 'R', cells: H2 },
        { color: 'G', cells: H2 },
        { color: 'Y', cells: H2 },
        { color: 'R', cells: V2 },
        { color: 'B', cells: V2 },
        { color: 'G', cells: L3 },
        { color: 'Y', cells: J3 },
        { color: 'R', cells: H2 },
        { color: 'B', cells: H2 },
      ],
    },
    {
      name: 'Corner Snap',
      subtitle: 'Chain L-shapes into 5-tile mega welds',
      size: 5,
      targetClears: 16,
      initialGrid: [
        ['B',  null, null, null, 'R'],
        ['B',  null, 'G',  null, 'R'],
        [null, null, 'G',  null, null],
        ['Y',  null, null, null, 'B'],
        ['Y',  'Y',  null, 'B',  'B'],
      ],
      pieces: [
        { color: 'B', cells: L3 },
        { color: 'R', cells: V2 },
        { color: 'G', cells: H2 },
        { color: 'Y', cells: H2 },
        { color: 'B', cells: H2 },
        { color: 'R', cells: H3 },
        { color: 'G', cells: L3 },
        { color: 'Y', cells: V2 },
        { color: 'R', cells: J3 },
        { color: 'G', cells: V2 },
        { color: 'B', cells: H2 },
        { color: 'Y', cells: H2 },
      ],
    },
    {
      name: 'Center Crunch',
      subtitle: 'Tight middle — clear often or jam out',
      size: 5,
      targetClears: 20,
      initialGrid: [
        [null, 'R',  'R',  null, null],
        ['G',  null, null, 'B',  'B'],
        [null, 'G',  null, null, null],
        ['B',  null, 'Y',  'Y',  null],
        [null, null, null, 'R',  'R'],
      ],
      pieces: [
        { color: 'R', cells: H2 },
        { color: 'B', cells: H2 },
        { color: 'G', cells: V2 },
        { color: 'Y', cells: H2 },
        { color: 'R', cells: L3 },
        { color: 'B', cells: J3 },
        { color: 'G', cells: H2 },
        { color: 'Y', cells: V2 },
        { color: 'R', cells: V2 },
        { color: 'B', cells: H2 },
        { color: 'G', cells: L3 },
        { color: 'Y', cells: H2 },
        { color: 'R', cells: H2 },
        { color: 'B', cells: H2 },
        { color: 'G', cells: H2 },
        { color: 'Y', cells: H2 },
      ],
    },
    {
      name: 'Weld Master',
      subtitle: 'Survive heavy blocks with smart 4+ chains',
      size: 5,
      targetClears: 24,
      initialGrid: [
        ['R',  'R',  null, 'B',  'B'],
        ['G',  'G',  null, null, null],
        [null, null, 'Y',  'Y',  null],
        [null, null, null, 'R',  'R'],
        ['B',  'B',  null, 'G',  'G'],
      ],
      pieces: [
        { color: 'R', cells: H2 },
        { color: 'B', cells: H2 },
        { color: 'Y', cells: H2 },
        { color: 'G', cells: H2 },
        { color: 'R', cells: V2 },
        { color: 'B', cells: L3 },
        { color: 'Y', cells: J3 },
        { color: 'G', cells: V2 },
        { color: 'R', cells: L3 },
        { color: 'B', cells: H2 },
        { color: 'Y', cells: V2 },
        { color: 'G', cells: H2 },
        { color: 'R', cells: H2 },
        { color: 'B', cells: H2 },
        { color: 'Y', cells: H2 },
        { color: 'G', cells: S2 },
        { color: 'R', cells: H3 },
        { color: 'B', cells: V3 },
      ],
    },
  ];

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = LEVELS;
  } else {
    global.TILE_WELD_LEVELS = LEVELS;
  }
})(typeof window !== 'undefined' ? window : globalThis);
