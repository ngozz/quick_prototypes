/* The blots. Each one is picked by hand around a single idea.

   sheet    how the paper starts        . clean   g gold ink   b blue ink   x both, which makes green
            G B X  ink that has dried and prints nothing until fresh ink touches it
            o  a drop of wax, which ink can't stick to
   goal     the picture to make. Wax shows as a clean cell
   folds    how many folds the player gets
   corners  true if the corners can be folded too
   answer   the folds that win, for the checker. v: a crease going up and down, h: side to side,
            a: slanted like /, d: slanted like \, then where it is. See creases() in sim.js
   seen     what the blot looks like, told once it is solved
   After changing a level run: node tools/check_levels.js */
(function () {
  const LEVELS = [
    // One fold: ink prints on what it touches
    { seen: 'a butterfly', tip: 'Drag sideways to fold the paper. Wet ink prints on whatever it touches.', folds: 1, answer: 'v3',
      sheet: ['g.....', 'gg....', '.gg...', '.gg...', 'gg....', 'g.....'],
      goal: ['g....g', 'gg..gg', '.gggg.', '.gggg.', 'gg..gg', 'g....g'] },

    // Two folds, and only one order works
    { seen: 'a crown', tip: 'Two folds now, and the order matters. Ink that lands past the edge is lost.', folds: 2, answer: 'v4 v3',
      sheet: ['......', '.g....', '.gg...', '.gg...', '......', '......'],
      goal: ['......', '.g..g.', 'gggggg', 'gggggg', '......', '......'] },

    // Think backward
    { seen: 'a cooking pot', tip: 'Work backward. The last fold always leaves a mirror line. Can you find it?', folds: 3, answer: 'v6 v5 v4',
      sheet: ['........', '........', '..gg....', '.g......', '.....g..', '........', '........', '........'],
      goal: ['........', '........', 'gggggggg', '.g....g.', '.gggggg.', '........', '........', '........'] },

    // Slanted creases turn a line on its side
    { seen: 'a rainbow', tip: 'Drag at a slant to fold a corner.', folds: 2, corners: true, answer: 'd1 v3',
      sheet: ['......', '.gg...', '.g....', '......', '......', '......'],
      goal: ['......', '.gggg.', 'gg..gg', 'g....g', '......', '......'] },

    // Straight and slanted together
    { seen: 'a rocket', tip: 'What did the paper look like just before the last fold?', folds: 3, corners: true, answer: 'h3 d2 v3',
      sheet: ['......', '..g...', '..gg..', '......', '......', '......'],
      goal: ['......', '..gg..', '..gg..', '..gg..', 'gggggg', 'gg..gg'] },

    // Wax keeps one cell clean, so the picture is not quite even
    { seen: 'a robot', tip: 'Ink won’t stick to wax. It can hide where the mirror line is.', folds: 3, corners: true, answer: 'v4 d1 v3',
      sheet: ['.......', '..g....', '..gg...', '...o...', '.......', '.......', '.......'],
      goal: ['.......', 'g.gg.g.', 'gggggg.', 'gg..gg.', '.g..g..', '.g..g..', 'gg..gg.'] },

    // Dry ink stays behind while the rest moves
    { seen: 'an umbrella', tip: 'Dull ink is dry and won’t print, unless fresh ink wets it again.', folds: 3, corners: true, answer: 'h1 d0 v3',
      sheet: ['......', '.gg...', '..G...', '..G...', '......', '......'],
      goal: ['.gggg.', 'gggggg', 'ggg.gg', '..g...', '......', '......'] },

    // The colors tell which ink met which
    { seen: 'a leaping frog', tip: 'Gold and blue make green, but only where both of them land.', folds: 3, corners: true, answer: 'a4 a6 v3',
      sheet: ['......', '.g....', '..g...', '..b...', '......', '......'],
      goal: ['......', '.g..g.', '.bggb.', '..xx..', '.gbbg.', 'gb..bg'] },

    // Four folds
    { seen: 'a cat', tip: 'Four folds. Undo costs nothing, so test your ideas.', folds: 4, corners: true, answer: 'h4 a5 a4 v3',
      sheet: ['.......', '..g....', '..gg...', '...G...', '.......', '.......', '.......'],
      goal: ['.g..g..', '.gggg..', 'g.gg.g.', 'gggggg.', '.gggg..', '..gg...', '..gg...'] },

    // Four folds, two inks and wax
    { seen: 'an hourglass', tip: 'The last one. Take it one mirror line at a time.', folds: 4, corners: true, answer: 'a3 v3 v4 h3',
      sheet: ['........', '........', '..gg....', '...g....', '....o...', '...b....', '........', '........'],
      goal: ['ggxxxxgg', '.g.gg.g.', '..gggg..', '..gggg..', '.g.g..g.', 'ggxxxxgg', '........', '........'] },
  ];
  if (typeof module !== 'undefined') module.exports = LEVELS; else window.LEVELS = LEVELS;
})();
