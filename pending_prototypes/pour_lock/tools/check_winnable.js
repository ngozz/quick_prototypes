'use strict';

const Sim = require('../sim.js');
const LEVELS = require('../levels.js');

function bfsSolve(level, idx, maxStates = 80000) {
  const start = Sim.createState(level, idx, 100);
  start.movesLeft = 999;
  const visited = new Set([Sim.stateKey(start)]);
  const queue = [{ state: start, depth: 0 }];

  while (queue.length > 0 && visited.size < maxStates) {
    const { state, depth } = queue.shift();
    for (const [f, t] of Sim.getLegalMoves(state)) {
      const res = Sim.applyMove(state, f, t);
      if (!res.ok) continue;
      if (res.state.status === 'won') {
        return { solvable: true, minMoves: depth + 1, statesExplored: visited.size };
      }
      if (res.state.status === 'lost') continue;
      const key = Sim.stateKey(res.state);
      if (!visited.has(key)) {
        visited.add(key);
        queue.push({ state: res.state, depth: depth + 1 });
      }
    }
  }
  return { solvable: false, minMoves: -1, statesExplored: visited.size };
}

let allPass = true;
for (let i = 0; i < LEVELS.length; i++) {
  const lv = LEVELS[i];
  const counts = {};
  for (const t of lv.tubes) {
    for (const c of t.cells) counts[c] = (counts[c] || 0) + 1;
  }
  const badCounts = Object.entries(counts).filter(([, n]) => n !== lv.capacity);
  if (badCounts.length > 0) {
    console.log(`FAIL L${i + 1} "${lv.name}": bad color counts`, counts);
    allPass = false;
    continue;
  }

  const res = bfsSolve(lv, i);
  if (!res.solvable) {
    console.log(`FAIL L${i + 1} "${lv.name}": UNSOLVABLE (explored ${res.statesExplored})`);
    allPass = false;
  } else {
    const margin = lv.moveBudget - res.minMoves;
    const status = margin >= 0 ? 'PASS' : 'TIGHT_FAIL';
    if (margin < 0) allPass = false;
    console.log(
      `${status} L${i + 1} "${lv.name}": minMoves=${res.minMoves}, budget=${lv.moveBudget} (+${margin}), states=${res.statesExplored}`
    );
  }
}

if (!allPass) process.exit(1);
console.log('ALL POUR LOCK CHECKS PASSED');
