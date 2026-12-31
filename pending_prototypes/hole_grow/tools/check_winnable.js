'use strict';

const Sim = require('../sim.js');
const LEVELS = require('../levels.js');

function bfsSolve(level, idx, maxStates = 120000) {
  const start = Sim.createState(level, idx, 100);
  start.stepsLeft = 999;
  const visited = new Set([Sim.stateKey(start)]);
  const queue = [{ state: start, depth: 0 }];

  while (queue.length > 0 && visited.size < maxStates) {
    const { state, depth } = queue.shift();
    for (const dir of Sim.getLegalMoves(state)) {
      const res = Sim.applyStep(state, dir);
      if (!res.ok) continue;
      if (res.state.status === 'won') {
        return { solvable: true, minSteps: depth + 1, statesExplored: visited.size };
      }
      const key = Sim.stateKey(res.state);
      if (!visited.has(key)) {
        visited.add(key);
        queue.push({ state: res.state, depth: depth + 1 });
      }
    }
  }
  return { solvable: false, minSteps: -1, statesExplored: visited.size };
}

let allPass = true;
for (let i = 0; i < LEVELS.length; i++) {
  const lv = LEVELS[i];
  const res = bfsSolve(lv, i);
  if (!res.solvable) {
    console.log(`FAIL L${i + 1} "${lv.name}": UNSOLVABLE (explored ${res.statesExplored})`);
    allPass = false;
  } else {
    const margin = lv.stepBudget - res.minSteps;
    if (margin < 0) allPass = false;
    console.log(
      `${margin >= 0 ? 'PASS' : 'TIGHT'} L${i + 1} "${lv.name}": minSteps=${res.minSteps}, budget=${lv.stepBudget} (+${margin}), states=${res.statesExplored}`
    );
  }
}

if (!allPass) process.exit(1);
console.log('ALL HOLE GROW CHECKS PASSED');
