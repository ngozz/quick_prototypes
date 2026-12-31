(function (global) {
  'use strict';

  const REVIVE_COST = 50;

  function cloneState(s) {
    return {
      levelIndex: s.levelIndex,
      rows: s.rows,
      cols: s.cols,
      grid: s.grid.map((row) => row.slice()),
      movesLeft: s.movesLeft,
      movesUsed: s.movesUsed,
      pairsCleared: s.pairsCleared,
      status: s.status,
      coins: s.coins,
      reviveUsed: s.reviveUsed,
      lastEvents: [],
    };
  }

  function createState(level, levelIndex = 0, coins = 100) {
    const grid = level.grid.map((row) => row.slice());
    return {
      levelIndex,
      rows: grid.length,
      cols: grid[0].length,
      grid,
      movesLeft: level.moveBudget,
      movesUsed: 0,
      pairsCleared: 0,
      status: 'playing',
      coins,
      reviveUsed: false,
      lastEvents: [],
    };
  }

  function isTile(val) {
    return val !== null && val !== 'W';
  }

  function remainingTiles(state) {
    let n = 0;
    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        if (isTile(state.grid[r][c])) n++;
      }
    }
    return n;
  }

  function isClearLine(state, r1, c1, r2, c2) {
    if (r1 === r2 && c1 === c2) return false;
    if (r1 !== r2 && c1 !== c2) return false;
    if (r1 === r2) {
      const lo = Math.min(c1, c2) + 1;
      const hi = Math.max(c1, c2);
      for (let c = lo; c < hi; c++) {
        if (state.grid[r1][c] !== null) return false;
      }
      return true;
    } else {
      const lo = Math.min(r1, r2) + 1;
      const hi = Math.max(r1, r2);
      for (let r = lo; r < hi; r++) {
        if (state.grid[r][c1] !== null) return false;
      }
      return true;
    }
  }

  function canPair(state, r1, c1, r2, c2) {
    const v1 = state.grid[r1][c1];
    const v2 = state.grid[r2][c2];
    if (!isTile(v1) || !isTile(v2)) return false;
    if (v1 !== v2) return false;
    return isClearLine(state, r1, c1, r2, c2);
  }

  function canSlide(state, r1, c1, r2, c2) {
    if (!isTile(state.grid[r1][c1])) return false;
    if (state.grid[r2][c2] !== null) return false;
    return isClearLine(state, r1, c1, r2, c2);
  }

  function getPairMoves(state) {
    const pairs = [];
    const tiles = [];
    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        if (isTile(state.grid[r][c])) tiles.push([r, c]);
      }
    }
    for (let i = 0; i < tiles.length; i++) {
      for (let j = i + 1; j < tiles.length; j++) {
        const [r1, c1] = tiles[i];
        const [r2, c2] = tiles[j];
        if (canPair(state, r1, c1, r2, c2)) {
          pairs.push({ kind: 'pair', r1, c1, r2, c2 });
        }
      }
    }
    return pairs;
  }

  function getSlideMoves(state) {
    const slides = [];
    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        if (!isTile(state.grid[r][c])) continue;
        const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        for (const [dr, dc] of dirs) {
          let nr = r + dr;
          let nc = c + dc;
          while (nr >= 0 && nr < state.rows && nc >= 0 && nc < state.cols && state.grid[nr][nc] === null) {
            slides.push({ kind: 'slide', r1: r, c1: c, r2: nr, c2: nc });
            nr += dr;
            nc += dc;
          }
        }
      }
    }
    return slides;
  }

  function applyPair(state, r1, c1, r2, c2) {
    if (state.status !== 'playing') return { ok: false, state };
    if (!canPair(state, r1, c1, r2, c2)) return { ok: false, state };
    const next = cloneState(state);
    const sym = next.grid[r1][c1];
    next.grid[r1][c1] = null;
    next.grid[r2][c2] = null;
    next.pairsCleared++;
    next.movesUsed++;
    next.movesLeft = Math.max(0, next.movesLeft - 1);
    next.lastEvents.push({ type: 'pair', sym, r1, c1, r2, c2 });

    if (remainingTiles(next) === 0) {
      next.status = 'won';
      next.coins += 25;
      next.lastEvents.push({ type: 'win' });
    } else if (next.movesLeft <= 0) {
      next.status = 'lost';
      next.lastEvents.push({ type: 'lost' });
    }
    return { ok: true, state: next };
  }

  function applySlide(state, r1, c1, r2, c2) {
    if (state.status !== 'playing') return { ok: false, state };
    if (!canSlide(state, r1, c1, r2, c2)) return { ok: false, state };
    const next = cloneState(state);
    const sym = next.grid[r1][c1];
    next.grid[r2][c2] = sym;
    next.grid[r1][c1] = null;
    next.movesUsed++;
    next.movesLeft = Math.max(0, next.movesLeft - 1);
    next.lastEvents.push({ type: 'slide', sym, r1, c1, r2, c2 });

    if (next.movesLeft <= 0 && remainingTiles(next) > 0) {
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
    next.movesLeft += 4;
    next.status = 'playing';

    const bySym = {};
    for (let r = 0; r < next.rows; r++) {
      for (let c = 0; c < next.cols; c++) {
        const v = next.grid[r][c];
        if (!isTile(v)) continue;
        if (!bySym[v]) bySym[v] = [];
        bySym[v].push([r, c]);
      }
    }
    for (const sym of Object.keys(bySym)) {
      if (bySym[sym].length >= 2) {
        const [a, b] = bySym[sym];
        next.grid[a[0]][a[1]] = null;
        next.grid[b[0]][b[1]] = null;
        next.pairsCleared++;
        next.lastEvents.push({ type: 'rescue_pair', sym });
        break;
      }
    }
    if (remainingTiles(next) === 0) {
      next.status = 'won';
      next.coins += 25;
    }
    return { ok: true, state: next };
  }

  function stateKey(state) {
    return state.grid.map((row) => row.map((v) => (v === null ? '.' : v)).join('')).join('/');
  }

  const api = {
    REVIVE_COST,
    cloneState,
    createState,
    isTile,
    remainingTiles,
    isClearLine,
    canPair,
    canSlide,
    getPairMoves,
    getSlideMoves,
    applyPair,
    applySlide,
    applyRevive,
    stateKey,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    global.SlidePairSim = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
