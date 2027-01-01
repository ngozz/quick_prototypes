'use strict';

const Sim = require('../sim.js');
const LEVELS = require('../levels.js');

function scoreState(s) {
  let crateHp = 0;
  let rockets = 0;
  for (let r = 0; r < s.rows; r++) {
    for (let c = 0; c < s.cols; c++) {
      if (s.grid[r][c] === 'C2') crateHp += 2;
      else if (s.grid[r][c] === 'C1') crateHp += 1;
      else if (Sim.isRocket(s.grid[r][c])) rockets++;
    }
  }
  return -crateHp * 100 + rockets * 40 + s.movesLeft * 12;
}

function solveBeam(level, beamWidth) {
  const start = Sim.createState(level, 0, 100);
  let beam = [{ state: start, path: [] }];
  for (let depth = 0; depth < level.moves; depth++) {
    const next = [];
    for (const node of beam) {
      const taps = Sim.getValidTaps(node.state);
      for (const [r, c] of taps) {
        const cloned = Sim.cloneState(node.state);
        const res = Sim.tapCell(cloned, r, c);
        if (!res.ok) continue;
        const path = node.path.concat([[r, c]]);
        if (cloned.status === 'won') {
          return { won: true, movesUsed: depth + 1, path, rockets: cloned.rocketsCrafted };
        }
        if (cloned.status === 'playing') {
          next.push({ state: cloned, path, score: scoreState(cloned) });
        }
      }
    }
    if (!next.length) break;
    next.sort((a, b) => b.score - a.score);
    beam = next.slice(0, beamWidth);
  }
  return { won: false };
}

function verifyRevive(level) {
  const s = Sim.createState(level, 0, 100);
  let guard = 0;
  while (s.status === 'playing' && guard < 100) {
    guard++;
    const taps = Sim.getValidTaps(s);
    if (!taps.length) break;
    // Intentionally waste moves on smallest non-crate tap if available
    taps.sort((a, b) => a[2] - b[2]);
    Sim.tapCell(s, taps[0][0], taps[0][1]);
  }
  if (s.status !== 'lost') return { triggered: false };
  const prevMoves = s.movesLeft;
  const r = Sim.applyRevive(s);
  return { triggered: true, revived: r.ok && s.status === 'playing' && s.movesLeft > prevMoves };
}

let allPass = true;
LEVELS.forEach((lvl, i) => {
  const res = solveBeam(lvl, 60);
  const rev = verifyRevive(lvl);
  console.log(
    `L${i + 1} (${lvl.title}): ${res.won ? 'PASS' : 'FAIL'} ` +
    `moves=${res.won ? res.movesUsed : '-'}/${lvl.moves} ` +
    `rockets=${res.won ? res.rockets : '-'} revive=${rev.revived ? 'OK' : (rev.triggered ? 'FAIL' : 'N/A')}`
  );
  if (!res.won) allPass = false;
});

if (!allPass) process.exit(1);
