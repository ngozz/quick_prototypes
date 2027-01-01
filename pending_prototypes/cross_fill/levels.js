(function (root) {
  'use strict';

  const LEVELS = [
    {
      title: '1. Tiny Cross',
      subtitle: 'Complete a row or column to auto-cross remaining empties!',
      patternName: 'Plus Emblem',
      solution: [
        '..#..',
        '..#..',
        '#####',
        '..#..',
        '..#..',
      ],
    },
    {
      title: '2. Pixel Heart',
      subtitle: 'Follow the row & column clue numbers — 3 hearts max.',
      patternName: 'Ruby Heart',
      solution: [
        '.#.#.',
        '#####',
        '#####',
        '.###.',
        '..#..',
      ],
    },
    {
      title: '3. Arrow Crest',
      subtitle: 'Watch for 5s and 1-1 split clues to chain auto-crosses.',
      patternName: 'Sky Arrow',
      solution: [
        '..#..',
        '.###.',
        '#####',
        '..#..',
        '..#..',
      ],
    },
    {
      title: '4. Twin Pillars',
      subtitle: 'Use Cross (×) mode safely to mark deduced empty spaces.',
      patternName: 'Castle Gate',
      solution: [
        '##.##',
        '#####',
        '#.#.#',
        '#...#',
        '#####',
      ],
    },
    {
      title: '5. Golden Crown',
      subtitle: 'Crack the split clues without losing your last heart!',
      patternName: 'Royal Crown',
      solution: [
        '#.#.#',
        '#####',
        '#####',
        '.###.',
        '#####',
      ],
    },
  ];

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = LEVELS;
  } else {
    root.CROSS_FILL_LEVELS = LEVELS;
  }
})(this);
