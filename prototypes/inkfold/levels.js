/* The blots. Each one is picked by hand around a single idea.

   sheet    how the paper starts        . clean   g gold ink   b blue ink   x both, which makes green
            G B X  ink that has dried and prints nothing until fresh ink touches it
            o  a drop of wax, which ink can't stick to
   goal     the picture to make. Wax shows as a clean cell
   folds    how many folds the player gets
   corners  true if the corners can be folded too
   answer   the folds that win, for the checker. v: a crease going up and down, h: side to side,
            a: slanted like /, d: slanted like \, then where it is. See creases() in sim.js
   seen     what the blot looks like, told once it is solved. Saved progress uses it too, so keep it when moving a level
   After changing a level run: node tools/check_levels.js */
(function () {
  const LEVELS = [
    // One fold: ink prints on what it touches
    { seen: 'a butterfly', tip: 'Drag sideways to fold. The round drops show where ink will print.', folds: 1, answer: 'v3',
      sheet: ['g.....', 'gg....', '.gg...', '.gg...', 'gg....', 'g.....'],
      goal: ['g....g', 'gg..gg', '.gggg.', '.gggg.', 'gg..gg', 'g....g'] },

    // The same, up and down
    { seen: 'a fish', tip: 'Paper folds up and down too.', folds: 1, answer: 'h3',
      sheet: ['......', 'g..gg.', 'gggggg', '......', '......', '......'],
      goal: ['......', 'g..gg.', 'gggggg', 'gggggg', 'g..gg.', '......'] },

    // Corners fold as well
    { seen: 'an arrow', tip: 'Corners fold as well. Drag at a slant.', folds: 1, corners: true, answer: 'd0',
      sheet: ['gggg..', '.g....', '..g...', '...g..', '....g.', '......'],
      goal: ['gggg..', 'gg....', 'g.g...', 'g..g..', '....g.', '......'] },

    // Two folds, and only one order works
    { seen: 'a crown', tip: 'Two folds this time. Red drops would land outside the picture.', folds: 2, answer: 'v4 v3',
      sheet: ['......', '.g....', '.gg...', '.gg...', '......', '......'],
      goal: ['......', '.g..g.', 'gggggg', 'gggggg', '......', '......'] },

    // A corner, then a side
    { seen: 'a rainbow', tip: 'A corner first, or a side first? Try both and look at the drops.', folds: 2, corners: true, answer: 'd1 v3',
      sheet: ['......', '.gg...', '.g....', '......', '......', '......'],
      goal: ['......', '.gggg.', 'gg..gg', 'g....g', '......', '......'] },

    // Two inks, still only two folds
    { seen: 'a gemstone', tip: 'Gold and blue make green, but only where both of them land.', folds: 2, corners: true, answer: 'a4 h3',
      sheet: ['......', '..g...', '.gb...', '......', '......', '......'],
      goal: ['......', '..g...', '.gxg..', '.gxg..', '..g...', '......'] },

    // Three folds
    { seen: 'a cooking pot', tip: 'Three folds. Start small, so the ink has room to spread.', folds: 3, answer: 'v6 v5 v4',
      sheet: ['........', '........', '..gg....', '.g......', '.....g..', '........', '........', '........'],
      goal: ['........', '........', 'gggggggg', '.g....g.', '.gggggg.', '........', '........', '........'] },

    // Wax keeps one cell clean
    { seen: 'a robot', tip: 'Ink won’t stick to the drop of wax.', folds: 3, corners: true, answer: 'v4 d1 v3',
      sheet: ['.......', '..g....', '..gg...', '...o...', '.......', '.......', '.......'],
      goal: ['.......', 'g.gg.g.', 'gggggg.', 'gg..gg.', '.g..g..', '.g..g..', 'gg..gg.'] },

    // Three folds with two inks
    { seen: 'a leaping frog', tip: 'Gold and blue again, now with three folds.', folds: 3, corners: true, answer: 'a4 a6 v3',
      sheet: ['......', '.g....', '..g...', '..b...', '......', '......'],
      goal: ['......', '.g..g.', '.bggb.', '..xx..', '.gbbg.', 'gb..bg'] },

    // Four folds, two inks and wax
    { seen: 'an hourglass', tip: 'The last one, with four folds. Undo is always free.', folds: 4, corners: true, answer: 'a3 v3 v4 h3',
      sheet: ['........', '........', '..gg....', '...g....', '....o...', '...b....', '........', '........'],
      goal: ['ggxxxxgg', '.g.gg.g.', '..gggg..', '..gggg..', '.g.g..g.', 'ggxxxxgg', '........', '........'] },
  ];
  if (typeof module !== 'undefined') module.exports = LEVELS; else window.LEVELS = LEVELS;
})();
