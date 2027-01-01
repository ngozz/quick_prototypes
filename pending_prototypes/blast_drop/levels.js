(function (root) {
  'use strict';

  const LEVELS = [
    {
      title: '1. Spark Crate',
      subtitle: 'Tap 2+ matching tiles next to crates. 4+ crafts a Rocket!',
      moves: 4,
      seed: 104729,
      palette: ['R', 'B', 'G'],
      grid: [
        'R R B G G',
        'R R C1 B B',
        'G G B R R',
        'B B C1 G G',
        'R G B R B',
      ],
    },
    {
      title: '2. Crossfire',
      subtitle: 'Aim crafted Rockets down rows or columns packed with boxes.',
      moves: 4,
      seed: 224737,
      palette: ['R', 'B', 'G'],
      grid: [
        'R R R R B',
        'G B C1 B G',
        'G C1 R C1 G',
        'B B C1 G G',
        'R G G R B',
      ],
    },
    {
      title: '3. Twin Vault',
      subtitle: 'Tough crates take 2 hits — adjacent blasts or Rocket beams.',
      moves: 6,
      seed: 350377,
      palette: ['R', 'B', 'G', 'Y'],
      grid: [
        'R R B B G Y',
        'R R C2 B G Y',
        'Y G B R R R',
        'Y C1 G R C2 B',
        'B B Y G G Y',
        'R Y Y B G R',
      ],
    },
    {
      title: '4. Iron Lane',
      subtitle: 'Chain Rockets to slice straight through the central barricade.',
      moves: 6,
      seed: 479909,
      palette: ['R', 'B', 'G', 'Y'],
      grid: [
        'G G R R B B',
        'Y C1 G B C1 Y',
        'R R C2 C2 G G',
        'B Y B Y R R',
        'B Y C1 C1 G Y',
        'R R G G B B',
      ],
    },
    {
      title: '5. Crown Citadel',
      subtitle: 'Clear all 8 armored crates before your moves run dry!',
      moves: 6,
      seed: 611953,
      palette: ['R', 'B', 'G', 'Y'],
      grid: [
        'R R G G B B',
        'Y C2 R R C2 Y',
        'B B C1 G C1 R',
        'G G Y Y B B',
        'R C1 Y C2 Y G',
        'R R B B G G',
      ],
    },
  ];

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = LEVELS;
  } else {
    root.BLAST_DROP_LEVELS = LEVELS;
  }
})(this);
