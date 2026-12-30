(function (global) {
  'use strict';

  const TUBE_CAP = 4;
  const REVIVE_COST = 50;

  function cloneState(s) {
    return {
      levelIndex: s.levelIndex,
      capacity: s.capacity,
      tubes: s.tubes.map((t) => ({
        id: t.id,
        cells: t.cells.slice(),
        lockedBy: t.lockedBy,
      })),
      completedColors: s.completedColors.slice(),
      movesLeft: s.movesLeft,
      movesUsed: s.movesUsed,
      status: s.status,
      loseReason: s.loseReason,
      coins: s.coins,
      reviveUsed: s.reviveUsed,
      lastEvents: [],
    };
  }

  function createState(level, levelIndex = 0, coins = 100) {
    return {
      levelIndex,
      capacity: level.capacity || TUBE_CAP,
      tubes: level.tubes.map((t, i) => ({
        id: t.id || `t${i}`,
        cells: t.cells.slice(),
        lockedBy: t.lockedBy || null,
      })),
      completedColors: [],
      movesLeft: level.moveBudget,
      movesUsed: 0,
      status: 'playing',
      loseReason: null,
      coins,
      reviveUsed: false,
      lastEvents: [],
    };
  }

  function isTubeComplete(tube, cap) {
    if (tube.lockedBy) return false;
    if (tube.cells.length !== cap) return false;
    const c = tube.cells[0];
    return tube.cells.every((x) => x === c);
  }

  function getTopRun(cells) {
    if (cells.length === 0) return { color: null, count: 0 };
    const color = cells[cells.length - 1];
    let count = 0;
    for (let i = cells.length - 1; i >= 0; i--) {
      if (cells[i] === color) count++;
      else break;
    }
    return { color, count };
  }

  function canPour(state, fromIdx, toIdx) {
    if (fromIdx === toIdx) return false;
    const src = state.tubes[fromIdx];
    const dst = state.tubes[toIdx];
    if (!src || !dst) return false;
    if (src.lockedBy || dst.lockedBy) return false;
    if (src.cells.length === 0) return false;
    if (dst.cells.length >= state.capacity) return false;
    if (isTubeComplete(src, state.capacity)) return false;

    const topSrc = src.cells[src.cells.length - 1];
    if (dst.cells.length === 0) {
      const run = getTopRun(src.cells);
      if (run.count === src.cells.length) return false;
      return true;
    }
    const topDst = dst.cells[dst.cells.length - 1];
    return topSrc === topDst;
  }

  function getLegalMoves(state) {
    if (state.status !== 'playing') return [];
    const moves = [];
    for (let i = 0; i < state.tubes.length; i++) {
      for (let j = 0; j < state.tubes.length; j++) {
        if (canPour(state, i, j)) {
          moves.push([i, j]);
        }
      }
    }
    return moves;
  }

  function countIncompleteTubes(state) {
    let inc = 0;
    for (const t of state.tubes) {
      if (t.cells.length === 0) continue;
      if (!isTubeComplete(t, state.capacity)) inc++;
    }
    return inc;
  }

  function isWon(state) {
    for (const t of state.tubes) {
      if (t.lockedBy) return false;
      if (t.cells.length > 0 && !isTubeComplete(t, state.capacity)) return false;
    }
    return true;
  }

  function applyMove(state, fromIdx, toIdx) {
    if (state.status !== 'playing') return { ok: false, state };
    if (!canPour(state, fromIdx, toIdx)) return { ok: false, state };

    const next = cloneState(state);
    const src = next.tubes[fromIdx];
    const dst = next.tubes[toIdx];
    const { color, count } = getTopRun(src.cells);
    const space = next.capacity - dst.cells.length;
    const pourAmt = Math.min(count, space);

    for (let k = 0; k < pourAmt; k++) {
      dst.cells.push(src.cells.pop());
    }

    next.movesUsed++;
    next.movesLeft = Math.max(0, next.movesLeft - 1);
    next.lastEvents.push({ type: 'pour', from: fromIdx, to: toIdx, color, amount: pourAmt });

    if (isTubeComplete(dst, next.capacity)) {
      if (!next.completedColors.includes(color)) {
        next.completedColors.push(color);
      }
      next.lastEvents.push({ type: 'tube_complete', index: toIdx, color });
      for (let i = 0; i < next.tubes.length; i++) {
        if (next.tubes[i].lockedBy === color) {
          next.tubes[i].lockedBy = null;
          next.lastEvents.push({ type: 'unlock', index: i, color });
        }
      }
    }

    if (isWon(next)) {
      next.status = 'won';
      next.coins += 25;
      next.lastEvents.push({ type: 'win' });
      return { ok: true, state: next };
    }

    if (next.movesLeft <= 0) {
      next.status = 'lost';
      next.loseReason = 'moves';
      next.lastEvents.push({ type: 'lost', reason: 'moves' });
      return { ok: true, state: next };
    }

    if (getLegalMoves(next).length === 0) {
      next.status = 'lost';
      next.loseReason = 'deadlock';
      next.lastEvents.push({ type: 'lost', reason: 'deadlock' });
      return { ok: true, state: next };
    }

    return { ok: true, state: next };
  }

  function applyRevive(state) {
    if (state.status !== 'lost') return { ok: false, state };
    if (state.coins < REVIVE_COST) return { ok: false, state, reason: 'coins' };

    const next = cloneState(state);
    next.coins -= REVIVE_COST;
    next.reviveUsed = true;
    next.status = 'playing';

    if (next.loseReason === 'deadlock') {
      next.tubes.push({
        id: `reserve_${next.tubes.length}`,
        cells: [],
        lockedBy: null,
      });
      next.movesLeft += 3;
      next.lastEvents.push({ type: 'revive_tube' });
    } else {
      next.movesLeft += 4;
      next.lastEvents.push({ type: 'revive_moves', added: 4 });
    }
    next.loseReason = null;
    return { ok: true, state: next };
  }

  function stateKey(state) {
    const parts = state.tubes
      .map((t) => `${t.lockedBy || '-'}:${t.cells.join('')}`)
      .sort();
    return parts.join('|');
  }

  const api = {
    TUBE_CAP,
    REVIVE_COST,
    cloneState,
    createState,
    isTubeComplete,
    getTopRun,
    canPour,
    getLegalMoves,
    countIncompleteTubes,
    isWon,
    applyMove,
    applyRevive,
    stateKey,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    global.PourLockSim = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
