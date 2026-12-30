(function (global) {
  'use strict';

  const GRID_SIZE = 5;
  const HAND_SIZE = 3;
  const REVIVE_COST = 50;

  function cloneGrid(g) {
    return g.map((row) => row.slice());
  }

  function cloneState(s) {
    return {
      levelIndex: s.levelIndex,
      size: s.size,
      grid: cloneGrid(s.grid),
      hand: s.hand.map((p) => (p ? { ...p, cells: p.cells.map((c) => [...c]) } : null)),
      deck: s.deck.map((p) => ({ ...p, cells: p.cells.map((c) => [...c]) })),
      targetClears: s.targetClears,
      clears: s.clears,
      moves: s.moves,
      combos: s.combos,
      status: s.status,
      coins: s.coins,
      reviveUsed: s.reviveUsed,
      lastEvents: [],
    };
  }

  function createState(level, levelIndex = 0, coins = 100) {
    const size = level.size || GRID_SIZE;
    const grid = level.initialGrid
      ? cloneGrid(level.initialGrid)
      : Array.from({ length: size }, () => Array(size).fill(null));
    const deck = level.pieces.map((p, i) => ({
      id: p.id || `p${i}`,
      color: p.color,
      cells: p.cells.map((c) => [...c]),
    }));
    const hand = [];
    for (let i = 0; i < HAND_SIZE; i++) {
      hand.push(deck.shift() || null);
    }
    return {
      levelIndex,
      size,
      grid,
      hand,
      deck,
      targetClears: level.targetClears,
      clears: 0,
      moves: 0,
      combos: 0,
      status: 'playing',
      coins,
      reviveUsed: false,
      lastEvents: [],
    };
  }

  function canPlace(state, pieceIdx, r, c) {
    const piece = state.hand[pieceIdx];
    if (!piece) return false;
    for (const [dr, dc] of piece.cells) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= state.size || nc < 0 || nc >= state.size) return false;
      if (state.grid[nr][nc] !== null) return false;
    }
    return true;
  }

  function getValidPlacements(state, pieceIdx) {
    const out = [];
    if (!state.hand[pieceIdx]) return out;
    for (let r = 0; r < state.size; r++) {
      for (let c = 0; c < state.size; c++) {
        if (canPlace(state, pieceIdx, r, c)) out.push([r, c]);
      }
    }
    return out;
  }

  function hasAnyMove(state) {
    for (let i = 0; i < state.hand.length; i++) {
      if (state.hand[i] && getValidPlacements(state, i).length > 0) return true;
    }
    return false;
  }

  function findClears(grid, size) {
    const toClear = new Set();
    let clusterCount = 0;
    let lineCount = 0;

    for (let r = 0; r < size; r++) {
      if (grid[r].every((v) => v !== null)) {
        lineCount++;
        for (let c = 0; c < size; c++) toClear.add(`${r},${c}`);
      }
    }
    for (let c = 0; c < size; c++) {
      let full = true;
      for (let r = 0; r < size; r++) {
        if (grid[r][c] === null) { full = false; break; }
      }
      if (full) {
        lineCount++;
        for (let r = 0; r < size; r++) toClear.add(`${r},${c}`);
      }
    }

    const visited = Array.from({ length: size }, () => Array(size).fill(false));
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const col = grid[r][c];
        if (!col || visited[r][c]) continue;
        const comp = [];
        const q = [[r, c]];
        visited[r][c] = true;
        while (q.length) {
          const [cr, cc] = q.shift();
          comp.push([cr, cc]);
          for (const [dr, dc] of dirs) {
            const nr = cr + dr;
            const nc = cc + dc;
            if (nr >= 0 && nr < size && nc >= 0 && nc < size && !visited[nr][nc] && grid[nr][nc] === col) {
              visited[nr][nc] = true;
              q.push([nr, nc]);
            }
          }
        }
        if (comp.length >= 4) {
          clusterCount++;
          for (const [cr, cc] of comp) toClear.add(`${cr},${cc}`);
        }
      }
    }

    return { cells: Array.from(toClear).map((k) => k.split(',').map(Number)), clusterCount, lineCount };
  }

  function applyMove(state, pieceIdx, r, c) {
    if (state.status !== 'playing') return { ok: false, state };
    if (!canPlace(state, pieceIdx, r, c)) return { ok: false, state };

    const next = cloneState(state);
    const piece = next.hand[pieceIdx];
    for (const [dr, dc] of piece.cells) {
      next.grid[r + dr][c + dc] = piece.color;
    }
    next.hand[pieceIdx] = next.deck.shift() || null;
    next.moves++;

    const clr = findClears(next.grid, next.size);
    if (clr.cells.length > 0) {
      for (const [cr, cc] of clr.cells) {
        next.grid[cr][cc] = null;
      }
      next.clears += clr.cells.length;
      next.combos += clr.clusterCount + clr.lineCount;
      next.lastEvents.push({
        type: 'clear',
        count: clr.cells.length,
        clusters: clr.clusterCount,
        lines: clr.lineCount,
      });
    }

    if (next.clears >= next.targetClears) {
      next.status = 'won';
      next.coins += 25;
      next.lastEvents.push({ type: 'win' });
      return { ok: true, state: next };
    }

    const anyPiece = next.hand.some((p) => p !== null);
    if (!anyPiece || !hasAnyMove(next)) {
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
    next.status = 'playing';

    let blasted = 0;
    const mid = Math.floor(next.size / 2);
    for (let r = mid - 1; r <= mid + 1; r++) {
      for (let c = mid - 1; c <= mid + 1; c++) {
        if (r >= 0 && r < next.size && c >= 0 && c < next.size && next.grid[r][c] !== null) {
          next.grid[r][c] = null;
          blasted++;
        }
      }
    }
    next.clears += blasted;

    if (!next.hand.some((p) => p !== null)) {
      next.hand = [
        { id: 'res1', color: 'B', cells: [[0, 0], [0, 1]] },
        { id: 'res2', color: 'R', cells: [[0, 0], [1, 0]] },
        { id: 'res3', color: 'B', cells: [[0, 0], [0, 1]] },
      ];
    }

    next.lastEvents.push({ type: 'revive', blasted });
    if (next.clears >= next.targetClears) {
      next.status = 'won';
      next.coins += 25;
    }
    return { ok: true, state: next };
  }

  function occupiedCount(state) {
    let n = 0;
    for (let r = 0; r < state.size; r++) {
      for (let c = 0; c < state.size; c++) {
        if (state.grid[r][c] !== null) n++;
      }
    }
    return n;
  }

  const api = {
    GRID_SIZE,
    HAND_SIZE,
    REVIVE_COST,
    cloneState,
    createState,
    canPlace,
    getValidPlacements,
    hasAnyMove,
    findClears,
    applyMove,
    applyRevive,
    occupiedCount,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    global.TileWeldSim = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
