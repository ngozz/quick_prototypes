'use strict';

const Sim = require('../sim.js');
const LEVELS = require('../levels.js');

function solveBeam(level, idx, beamWidth = 40) {
  let beam = [Sim.createState(level, idx, 100)];
  let steps = 0;

  while (beam.length > 0 && steps < 40) {
    steps++;
    const nextPool = [];
    for (const st of beam) {
      for (let pi = 0; pi < st.hand.length; pi++) {
        if (!st.hand[pi]) continue;
        for (const [r, c] of Sim.getValidPlacements(st, pi)) {
          const res = Sim.applyMove(st, pi, r, c);
          if (!res.ok) continue;
          if (res.state.status === 'won') {
            return { won: true, clears: res.state.clears, moves: res.state.moves, combos: res.state.combos };
          }
          if (res.state.status === 'playing') nextPool.push(res.state);
        }
      }
    }
    if (nextPool.length === 0) break;
    nextPool.sort((a, b) => {
      if (b.clears !== a.clears) return b.clears - a.clears;
      const oa = Sim.occupiedCount(a);
      const ob = Sim.occupiedCount(b);
      if (oa !== ob) return oa - ob;
      return b.combos - a.combos;
    });
    const seen = new Set();
    const pruned = [];
    for (const s of nextPool) {
      const k = s.grid.map((row) => row.map((v) => v || '.').join('')).join('/') + '|' + s.clears + '|' + s.hand.map((p) => p ? p.id : '-').join(',');
      if (!seen.has(k)) {
        seen.add(k);
        pruned.push(s);
        if (pruned.length >= beamWidth) break;
      }
    }
    beam = pruned;
  }
  return { won: false, clears: 0, moves: 0, combos: 0 };
}

let allPass = true;
for (let i = 0; i < LEVELS.length; i++) {
  const lv = LEVELS[i];
  const res = solveBeam(lv, i);
  if (!res.won) {
    console.log(`FAIL L${i + 1} "${lv.name}": beam could not reach target ${lv.targetClears}`);
    allPass = false;
  } else {
    console.log(
      `PASS L${i + 1} "${lv.name}" (target=${lv.targetClears}): won in ${res.moves} placements, clears=${res.clears}, combos=${res.combos}`
    );
  }
}

if (!allPass) process.exit(1);
console.log('ALL TILE WELD CHECKS PASSED');
