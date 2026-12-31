(function (global) {
  'use strict';

  const REVIVE_COST = 50;
  const DIRS = {
    U: [-1, 0],
    D: [1, 0],
    L: [0, -1],
    R: [0, 1],
  };

  function cloneState(s) {
    return {
      levelIndex: s.levelIndex,
      rows: s.rows,
      cols: s.cols,
      holeR: s.holeR,
      holeC: s.holeC,
      holeSize: s.holeSize,
      xp: s.xp,
      growAt: { ...s.growAt },
      grid: s.grid.map((row) => row.slice()),
      stepsLeft: s.stepsLeft,
      stepsUsed: s.stepsUsed,
      eaten: s.eaten,
      totalItems: s.totalItems,
      status: s.status,
      coins: s.coins,
      reviveUsed: s.reviveUsed,
      lastEvents: [],
    };
  }

  function createState(level, levelIndex = 0, coins = 100) {
    const grid = level.grid.map((row) => row.slice());
    let totalItems = 0;
    for (let r = 0; r < grid.length; r++) {
      for (let c = 0; c < grid[0].length; c++) {
        if (typeof grid[r][c] === 'number') totalItems++;
      }
    }
    return {
      levelIndex,
      rows: grid.length,
      cols: grid[0].length,
      holeR: level.start[0],
      holeC: level.start[1],
      holeSize: level.startSize || 1,
      xp: 0,
      growAt: { ...(level.growAt || { 1: 2, 2: 2, 3: 2 }) },
      grid,
      stepsLeft: level.stepBudget,
      stepsUsed: 0,
      eaten: 0,
      totalItems,
      status: 'playing',
      coins,
      reviveUsed: false,
      lastEvents: [],
    };
  }

  function remainingItems(state) {
    let n = 0;
    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        if (typeof state.grid[r][c] === 'number') n++;
      }
    }
    return n;
  }

  function canEnter(state, r, c) {
    if (r < 0 || r >= state.rows || c < 0 || c >= state.cols) return false;
    const cell = state.grid[r][c];
    if (cell === 'W') return false;
    if (typeof cell === 'number' && cell > state.holeSize) return false;
    return true;
  }

  function getLegalMoves(state) {
    if (state.status !== 'playing') return [];
    const out = [];
    for (const [k, [dr, dc]] of Object.entries(DIRS)) {
      if (canEnter(state, state.holeR + dr, state.holeC + dc)) out.push(k);
    }
    return out;
  }

  function applyStep(state, dirKey) {
    if (state.status !== 'playing') return { ok: false, state };
    const d = DIRS[dirKey];
    if (!d) return { ok: false, state };
    const nr = state.holeR + d[0];
    const nc = state.holeC + d[1];
    if (!canEnter(state, nr, nc)) return { ok: false, state };

    const next = cloneState(state);
    next.holeR = nr;
    next.holeC = nc;
    next.stepsUsed++;
    next.stepsLeft = Math.max(0, next.stepsLeft - 1);

    const cell = next.grid[nr][nc];
    if (typeof cell === 'number') {
      next.grid[nr][nc] = null;
      next.eaten++;
      next.xp++;
      next.lastEvents.push({ type: 'eat', tier: cell, r: nr, c: nc });

      const need = next.growAt[next.holeSize];
      if (need && next.xp >= need) {
        next.xp = 0;
        next.holeSize++;
        next.lastEvents.push({ type: 'grow', size: next.holeSize });
      }
    }

    if (remainingItems(next) === 0) {
      next.status = 'won';
      next.coins += 25;
      next.lastEvents.push({ type: 'win' });
      return { ok: true, state: next };
    }

    if (next.stepsLeft <= 0) {
      next.status = 'lost';
      next.lastEvents.push({ type: 'lost' });
    }
    return { ok: true, state: next };
  }

  function applyRevive(state) {
    if (state.status !== 'lost') return { ok: false, state };
    if (state.coins < REVIVE_COST) return { ok: false, state, reason: 'coins' };
    const next = cloneState(state);
    next.coins -= REVIVE_COST;
    next.reviveUsed = true;
    next.stepsLeft += 4;
    next.status = 'playing';
    next.lastEvents.push({ type: 'revive', added: 4 });
    return { ok: true, state: next };
  }

  function stateKey(state) {
    const g = state.grid.map((row) => row.map((v) => (v === null ? '.' : v)).join('')).join('/');
    return `${state.holeR},${state.holeC},${state.holeSize},${state.xp}|${g}`;
  }

  const api = {
    REVIVE_COST,
    DIRS,
    cloneState,
    createState,
    remainingItems,
    canEnter,
    getLegalMoves,
    applyStep,
    applyRevive,
    stateKey,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    global.HoleGrowSim = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
