'use strict';

const Sim = require('../sim.js');
const LEVELS = require('../levels.js');

function solveLevel(level, idx, maxStates = 80000) {
  const start = Sim.createState(level, idx, 100);
  start.movesLeft = 999;
  const visited = new Set([Sim.stateKey(start)]);
  const queue = [{ state: start, depth: 0, rem: Sim.remainingTiles(start) }];

  while (queue.length > 0 && visited.size < maxStates) {
    let bestIdx = 0;
    for (let i = 1; i < queue.length; i++) {
      if (queue[i].rem < queue[bestIdx].rem || (queue[i].rem === queue[bestIdx].rem && queue[i].depth < queue[bestIdx].depth)) {
        bestIdx = i;
      }
    }
    const { state, depth } = queue.splice(bestIdx, 1)[0];

    for (const m of Sim.getPairMoves(state)) {
      const res = Sim.applyPair(state, m.r1, m.c1, m.r2, m.c2);
      if (!res.ok) continue;
      if (res.state.status === 'won') {
        return { solvable: true, minMoves: depth + 1, statesExplored: visited.size };
      }
      const key = Sim.stateKey(res.state);
      if (!visited.has(key)) {
        visited.add(key);
        queue.push({ state: res.state, depth: depth + 1, rem: Sim.remainingTiles(res.state) });
      }
    }
    for (const m of Sim.getSlideMoves(state)) {
      const res = Sim.applySlide(state, m.r1, m.c1, m.r2, m.c2);
      if (!res.ok) continue;
      const key = Sim.stateKey(res.state);
      if (!visited.has(key)) {
        visited.add(key);
        queue.push({ state: res.state, depth: depth + 1, rem: Sim.remainingTiles(res.state) });
      }
    }
  }
  return { solvable: false, minMoves: -1, statesExplored: visited.size };
}

let allPass = true;
for (let i = 0; i < LEVELS.length; i++) {
  const lv = LEVELS[i];
  const counts = {};
  for (const row of lv.grid) {
    for (const c of row) {
      if (Sim.isTile(c)) counts[c] = (counts[c] || 0) + 1;
    }
  }
  const odd = Object.entries(counts).filter(([, n]) => n % 2 !== 0);
  if (odd.length > 0) {
    console.log(`FAIL L${i + 1} "${lv.name}": odd symbol counts`, counts);
    allPass = false;
    continue;
  }

  const res = solveLevel(lv, i);
  if (!res.solvable) {
    console.log(`FAIL L${i + 1} "${lv.name}": UNSOLVABLE (explored ${res.statesExplored})`);
    allPass = false;
  } else {
    const margin = lv.moveBudget - res.minMoves;
    if (margin < 0) allPass = false;
    console.log(
      `${margin >= 0 ? 'PASS' : 'TIGHT'} L${i + 1} "${lv.name}": movesFound=${res.minMoves}, budget=${lv.moveBudget} (+${margin}), states=${res.statesExplored}`
    );
  }
}

if (!allPass) process.exit(1);
console.log('ALL SLIDE PAIR CHECKS PASSED');
