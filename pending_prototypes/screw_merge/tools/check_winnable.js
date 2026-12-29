'use strict';

const Sim = require('../sim.js');
const LEVELS = require('../levels.js');

function solveLevel(level, idx, maxStates = 60000) {
  const start = Sim.createState(level, idx, 100);
  const visited = new Set([Sim.stateKey(start)]);
  const queue = [{ state: start, path: [] }];
  let wonPath = null;
  let lostCount = 0;

  while (queue.length > 0 && visited.size < maxStates) {
    const { state, path } = queue.shift();
    const moves = Sim.getLegalMoves(state);
    for (const boltId of moves) {
      const res = Sim.applyMove(state, boltId);
      if (!res.ok) continue;
      const next = res.state;
      if (next.status === 'won') {
        if (!wonPath) wonPath = { path: path.concat(boltId), merges: next.merges, maxVal: next.maxVal };
        continue;
      }
      if (next.status === 'lost') {
        lostCount++;
        continue;
      }
      const key = Sim.stateKey(next);
      if (!visited.has(key)) {
        visited.add(key);
        queue.push({ state: next, path: path.concat(boltId) });
      }
    }
    if (wonPath && lostCount > 0) break;
  }

  return { wonPath, lostCount, statesExplored: visited.size };
}

let allPass = true;
for (let i = 0; i < LEVELS.length; i++) {
  const lv = LEVELS[i];
  const totalBolts = lv.plates.reduce((sum, p) => sum + p.bolts.length, 0);
  const res = solveLevel(lv, i);
  if (!res.wonPath) {
    console.log(`FAIL L${i + 1} "${lv.name}": NO winning path found (explored ${res.statesExplored})`);
    allPass = false;
  } else {
    console.log(
      `PASS L${i + 1} "${lv.name}" (${totalBolts} bolts, maxH=${lv.maxHeight}): ` +
      `win in ${res.wonPath.path.length} pulls, merges=${res.wonPath.merges}, maxVal=${res.wonPath.maxVal}, ` +
      `hasFailStates=${res.lostCount > 0} (explored ${res.statesExplored})`
    );
  }
}

if (!allPass) process.exit(1);
console.log('ALL SCREW MERGE CHECKS PASSED');
