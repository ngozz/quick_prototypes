/* Finds the fewest hooks that clear each pond, and how often careless players clear it.
   Greedy always takes the longest line it can see. Random starts at a smallest fish and goes on anywhere.
     node tools/check_levels.js [level number] */
const LEVELS = require('../levels.js'), { solve, bits } = require('./solve.js'), only = +process.argv[2] || 0;
let bad = 0;
LEVELS.forEach((L, n) => {
  if (only && only !== n + 1) return;
  const { best, rate } = solve(L), ok = best && best.length <= L.hooks; if (!ok) bad++;
  const plain = solve({ ...L, rocks: [], shark: [] });
  console.log(`${n + 1} ${L.name.padEnd(14)} ${L.fish.length} fish, ${L.hooks} hooks, needs ${best ? best.length : 'too many'}${L.rocks || L.shark ? ` (${plain.best.length} without rocks and shark, greedy ${plain.rate(true)}%)` : ''}, casts of ${best ? best.map(bits).join('+') : '-'}   greedy wins ${rate(true)}%, random wins ${rate(false)}%   ${ok ? 'ok' : 'CAN NOT BE WON'}`);
});
process.exit(bad ? 1 : 0);
