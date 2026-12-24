/* The gardens. Each one is made by hand around a single idea.

   tray     the lanterns to place: R red, B blue, Y yellow
   map      . free ground       # stone               R B Y  a lantern that is already there and can't move
            r b y  a flower that needs one color      p o g w  purple, orange, green or white
            m  a moonflower, which has to stay dark
            / \   a mirror      < >  a mirror you can turn, starting as / or as \
            +  a prism          1 2 3  red, blue or yellow glass
   answer   the hint: color, row and column of each lantern, then which way each turning mirror points.
            Rows and columns count from 0
   After changing a garden run: node tools/check_levels.js */
(function () {
  const LEVELS = [
    // Rows and columns
    { name: 'First Light', tip: 'Drag the lantern into the garden. Its light runs along the row and the column.', tray: 'R', answer: 'R11',
      map: ['.....',
            '...r.',
            '.....',
            '.r...',
            '.....'] },

    // Two lanterns on opposite corners cross twice
    { name: 'Two Colors', tip: 'Purple needs red and blue light together. The marks under a flower show what it wants.', tray: 'RB', answer: 'R11 B33',
      map: ['.r...',
            '...p.',
            '.....',
            '.p...',
            '.....'] },

    // The red light spoils two flowers, so stand in its way
    { name: 'In the Shade', tip: 'Lanterns block light. Stand one in the way to keep the wrong color off a flower.', tray: 'BY', answer: 'B22 Y30',
      map: ['..b..',
            '.....',
            'R...b',
            '....y',
            'y....'] },

    // Where a lantern must not go matters as much as where it must
    { name: 'Moonflowers', tip: 'Moonflowers open in the dark. Keep every light off them.', tray: 'RBY', answer: 'R13 B35 Y52',
      map: ['R.o..#',
            '.r....',
            '.m....',
            '.#gp..',
            '....m.',
            '.....#'] },

    // Four lanterns that all block each other
    { name: 'The Knot', tip: 'Four lanterns, and each one stands in the light of two others.', tray: 'RRBB', answer: 'R11 R33 B13 B31',
      map: ['...b.',
            'r.p.b',
            '.p.p.',
            'b....',
            '...r.'] },

    // Work backward from the flowers
    { name: 'Looking Glass', tip: 'Mirrors bend light around a corner. Try following it back from the flower.', tray: 'RB', answer: 'R20 B43',
      map: ['.../.b',
            '......',
            '..\\.m.',
            '.....#',
            'p.p../',
            '......'] },

    // One lantern lights the whole frame once the mirrors agree
    { name: 'Picture Frame', tip: 'Tap a mirror with a gold ring to turn it.', tray: 'RB', answer: 'R03 B33 /\\\\',
      map: ['.<...<',
            '......',
            '.r.p.r',
            'b....p',
            '......',
            '.<.p..'] },

    // Everything meets in the middle
    { name: 'Crystal Heart', tip: 'A prism splits light to both sides. All three colors together make white.', tray: 'RBY', answer: 'R02 B25 Y52',
      map: ['.....p',
            '..p...',
            '.o+.w.',
            '......',
            '#.g...',
            'y.....'] },

    // A shield that shines on what it protects, unless glass holds its own light back
    { name: 'Stained Glass', tip: 'Colored glass only lets its own color through.', tray: 'RBY', answer: 'R15 B03 Y53',
      map: ['R...1.m',
            '......r',
            '...2.r.',
            '...g...',
            '.#.....',
            'o......'] },

    // All of it
    { name: 'Midnight Garden', tip: 'Everything you have learned grows here.', tray: 'RBBY', answer: 'R64 B02 B56 Y42 /\\',
      map: ['.#..p.g',
            '..1m.m.',
            'Rw+...>',
            '.......',
            'o....#.',
            '.<..p..',
            '......p'] },
  ];
  if (typeof module !== 'undefined') module.exports = LEVELS; else window.LEVELS = LEVELS;
})();
