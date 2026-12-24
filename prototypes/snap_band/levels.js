/* The levels.
     colors   r red, b blue, y yellow, g green. A letter that appears twice falls twice as often
     goal     how many balls to pop. any: every color counts       orders   or: bands to make, with exactly these balls inside
     snaps    how many bands the player gets         seed     decides which balls there are and which ones fall
     pegs     [column, row], row 0 is the floor      bombs    [column, row, snaps until it blows]
     more     { 3: 5 }  a new bomb falls after snap 3 and blows 5 snaps later
   After changing a level run: node tools/check_levels.js */
(function () {
  const LEVELS = [
    { name: 'First Snap', tip: 'Drag over balls of one color, then let go.', colors: 'rby', goal: { any: 24 }, snaps: 10, seed: 11 },
    { name: 'Pegs', tip: 'The band bends around pegs. Use them to keep other colors out.', colors: 'rrbyg', goal: { r: 15 }, snaps: 6, seed: 5, pegs: [[1, 3], [3, 2], [3, 5], [5, 3]] },
    { name: 'Lit Fuses', tip: 'Pop a band right next to a bomb to put it out.', colors: 'rbyg', goal: { y: 7, g: 7 }, snaps: 12, seed: 3, bombs: [[1, 5, 3], [5, 2, 5]], more: { 4: 5 } },
    { name: 'Mixed Orders', tip: 'Now the band needs a mix. Make exactly what the card shows.', colors: 'rby', orders: [{ r: 2, b: 1 }, { y: 2, b: 2 }, { r: 3, y: 1 }, { b: 3, r: 2 }, { r: 2, b: 2, y: 2 }], snaps: 6, seed: 8 },
    { name: 'Rush Hour', tip: 'Orders, pegs and bombs together. Plan one snap ahead.', colors: 'rbyg', orders: [{ r: 2, g: 2 }, { b: 3, y: 1 }, { g: 3, b: 2 }, { y: 3, r: 2 }, { r: 2, b: 2, g: 2 }], snaps: 7, seed: 4, pegs: [[2, 3], [4, 3]], bombs: [[1, 2, 4], [5, 5, 5]], more: { 3: 4, 6: 4 } },
  ];
  if (typeof module !== 'undefined') module.exports = LEVELS; else window.LEVELS = LEVELS;
})();
