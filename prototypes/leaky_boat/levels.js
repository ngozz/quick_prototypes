/* The boats. Each one is made by hand and adds one thing to think about.

   map      . sound wood    # not part of the boat    o a hole    O a hole that leaks three times as fast
            1-9  a crack that bursts into a gusher after that many moves
   patches  handed out from left to right, three at a time. x is wood, / starts a new row. Corks never run out
   bites    at: the move the crocodile bites after. It tears off the whole patch on that square
   room     how much water the boat can hold
   After changing a boat run: node tools/check_levels.js */
(function () {
  const LEVELS = [
    { name: 'Little Dinghy', tip: 'Drag patches onto the holes. Water comes in after every move.', room: 45,
      map: ['.......', '.oo....', '.o..oo.', '....oo.', '..ooo..', '#.....#'],
      patches: ['xx/xx', 'xx/x.', 'xxx', 'xx'] },
    { name: 'Old Tub', tip: 'Patches can hang over good wood, but not over each other.', room: 50,
      map: ['ooo..o.', '.oo..o.', '.....oo', 'oo.....', '.o.ooo.', '#..o..#'],
      patches: ['x/x', 'xx', 'xxx', 'x./x./xx', 'xxx/.xx', 'xx/.x', 'xxx/x..', 'xx'] },
    { name: 'Fire Hose', tip: 'Red gushers leak three times as fast.', room: 72,
      map: ['ooo.O.o', 'ooo...o', '....oo.', '.O..oo.', 'o...O..', '#oo...#'],
      patches: ['xxx/xxx', 'xx/xx', 'x/x', 'xx', 'xx', 'x/x', 'xxx', 'xx'] },
    { name: 'Creaky Barge', tip: 'Cracks burst into gushers when their number runs out. Cover them in time.', room: 47,
      map: ['oo..224', 'oo...4.', '.......', '.ooo.oo', '3....oo', '#3.oo.#'],
      patches: ['xx/xx', 'xxx', 'xx/.x', 'x/x', 'xx/xx', 'x./xx', 'xx', 'xx', 'xx'] },
    { name: 'Crocodile Bay', tip: 'The crocodile tears off the whole patch where its shadow is. Watch the number.', room: 80,
      map: ['oo..O.4', 'oO...44', '...oo..', 'O..oO..', '.....oo', '#55.oo#'],
      patches: ['xx/xx', 'xx/xx', 'xx', 'x/x', 'xx/.x', 'xx/xx', 'xx', '.x/xx', 'x/x', 'xx'],
      bites: [{ at: 3, r: 1, c: 1 }, { at: 6, r: 3, c: 4 }, { at: 9, r: 1, c: 1 }] },
  ];
  if (typeof module !== 'undefined') module.exports = LEVELS; else window.LEVELS = LEVELS;
})();
