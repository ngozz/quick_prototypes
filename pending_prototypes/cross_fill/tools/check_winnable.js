'use strict';

const Sim = require('../sim.js');
const LEVELS = require('../levels.js');

function verifyPlaythrough(level) {
  const s = Sim.createState(level, 0, 100);
  for (let r = 0; r < s.rows; r++) {
    for (let c = 0; c < s.cols; c++) {
      if (s.solution[r][c] === '#') {
        const res = Sim.tapCell(s, r, c, 'fill');
        if (!res.ok || !res.correct) return { won: false };
      }
    }
  }
  return {
    won: s.status === 'won',
    targets: s.totalTargets,
    autoCrossed: s.autoCrossedTotal,
    rowsDone: s.rowDone.every(Boolean),
    colsDone: s.colDone.every(Boolean),
  };
}

function verifyRevive(level) {
  const s = Sim.createState(level, 0, 100);
  let misses = 0;
  for (let r = 0; r < s.rows && s.status === 'playing'; r++) {
    for (let c = 0; c < s.cols && s.status === 'playing'; c++) {
      if (s.solution[r][c] === '.') {
        Sim.tapCell(s, r, c, 'fill');
        misses++;
      }
    }
  }
  if (s.status !== 'lost') return { triggered: false };
  const prevFilled = s.filledCount;
  const rev = Sim.applyRevive(s);
  return {
    triggered: true,
    misses,
    revived: rev.ok && s.hearts === 2 && s.filledCount === prevFilled + 1,
  };
}

let allPass = true;
LEVELS.forEach((lvl, i) => {
  const p = verifyPlaythrough(lvl);
  const rev = verifyRevive(lvl);
  console.log(
    `L${i + 1} (${lvl.title}): ${p.won && p.rowsDone && p.colsDone ? 'PASS' : 'FAIL'} ` +
    `targets=${p.targets} autoCrossed=${p.autoCrossed} ` +
    `revive=${rev.revived ? 'OK' : (rev.triggered ? 'FAIL' : 'N/A')}`
  );
  if (!p.won || !p.rowsDone || !p.colsDone || !rev.revived) allPass = false;
});

if (!allPass) process.exit(1);
