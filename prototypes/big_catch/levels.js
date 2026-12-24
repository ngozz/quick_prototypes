/* The ponds. x runs 0 to 100, y runs 0 (just under the boat) to 120.

   hooks   casts the player gets
   fish    [x, y, size], or [x, y, size now, other size] for a puffer fish that swaps after every cast
   rocks   [x, y, radius]
   shark   the stops on its route. It moves one stop after every cast, then starts again
   After changing a pond run: node tools/check_levels.js */
(function () {
  const LEVELS = [
    { name: 'First Nibble', tip: 'Drag from a small fish to one that is one size bigger, and keep going. Let go to reel them in.', hooks: 4,
      fish: [[26,46,4],[19,76,3],[29,24,3],[16,93,2],[88,98,2],[65,108,1],[42,33,1]] },
    { name: 'Rocky Bottom', tip: 'The line can’t cross rocks, or fish that aren’t on it.', hooks: 4, rocks: [[50,60,11]],
      fish: [[43,86,4],[86,18,4],[81,67,3],[56,30,3],[20,67,3],[71,82,2],[26,19,2],[63,109,2],[76,47,1],[10,102,1],[61,91,1]] },
    { name: 'Puffer Party', tip: 'Puffer fish change size after every cast. The arrow shows their next size.', hooks: 4,
      fish: [[17,67,5],[55,59,4],[78,55,4],[73,15,2,4],[16,18,4,2],[47,76,3],[26,99,3],[88,39,3],[65,29,2],[39,17,2],[47,112,1],[10,84,1],[79,97,1]] },
    { name: 'Shark Lane', tip: 'The shark swims one step after every cast. Your line can’t touch it.', hooks: 4, shark: [[18,64],[42,64],[66,64],[84,64],[66,64],[42,64]],
      fish: [[59,31,5],[58,84,4],[26,29,4],[12,42,3],[90,89,3],[84,19,3],[63,11,2],[17,76,2],[11,88,2],[53,109,1],[32,96,1],[43,103,1]] },
    { name: 'Deep Trouble', tip: 'Rocks, puffers and a shark. Look one cast ahead.', hooks: 4, rocks: [[22,40,8],[80,88,8]], shark: [[24,66],[50,62],[76,58],[50,62]],
      fish: [[84,18,5],[50,92,4],[41,36,4],[67,75,2,4],[57,20,3],[34,51,3],[38,9,3],[18,95,3,1],[72,101,2],[34,103,2],[86,73,2],[62,37,1],[13,24,1],[83,48,1]] },
  ];
  if (typeof module !== 'undefined') module.exports = LEVELS; else window.LEVELS = LEVELS;
})();
