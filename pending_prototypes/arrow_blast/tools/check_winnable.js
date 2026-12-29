'use strict';

const Sim = require('../sim.js');
const LEVELS = require('../levels.js');

function solveNoDamage(level, idx, maxStates = 40000) {
  const start = Sim.createState(level, idx, 100);
  const visited = new Set([Sim.stateKey(start)]);
  const queue = [{ state: start, path: [] }];
  let wonPath = null;
  let blockedCount = 0;

  while (queue.length > 0 && visited.size < maxStates) {
    const { state, path } = queue.shift();
    for (const arrowId of Sim.getLegalMoves(state)) {
      const trace = Sim.traceArrow(state, arrowId);
      if (!trace.clear) {
        blockedCount++;
        continue;
      }
      const res = Sim.applyMove(state, arrowId);
      if (!res.ok) continue;
      const next = res.state;
      if (next.status === 'won') {
        wonPath = path.concat(arrowId);
        return { wonPath, blockedCount, statesExplored: visited.size };
      }
      const key = Sim.stateKey(next);
      if (!visited.has(key)) {
        visited.add(key);
        queue.push({ state: next, path: path.concat(arrowId) });
      }
    }
  }
  return { wonPath, blockedCount, statesExplored: visited.size };
}

let allPass = true;
for (let i = 0; i < LEVELS.length; i++) {
  const lv = LEVELS[i];
  const res = solveNoDamage(lv, i);
  if (!res.wonPath) {
    console.log(`FAIL L${i + 1} "${lv.name}": NO 0-damage solution found (explored ${res.statesExplored}, blocked=${res.blockedCount})`);
    allPass = false;
  } else {
    console.log(
      `PASS L${i + 1} "${lv.name}" (${lv.arrows.length} arrows, ${lv.targets.length} targets): ` +
      `0-damage win in ${res.wonPath.length} shots [${res.wonPath.join(', ')}] (blockedOptionsSeen=${res.blockedCount})`
    );
  }
}

if (!allPass) process.exit(1);
console.log('ALL ARROW BLAST CHECKS PASSED');
