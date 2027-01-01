(function (root) {
  'use strict';

  const COLORS = ['R', 'B', 'G', 'Y'];

  function cloneGrid(grid) {
    return grid.map((row) => row.slice());
  }

  function isColor(cell) {
    return COLORS.indexOf(cell) !== -1;
  }

  function isRocket(cell) {
    return cell === 'RH' || cell === 'RV';
  }

  function isCrate(cell) {
    return cell === 'C1' || cell === 'C2';
  }

  function countCrates(grid) {
    let n = 0;
    for (let r = 0; r < grid.length; r++) {
      for (let c = 0; c < grid[r].length; c++) {
        if (isCrate(grid[r][c])) n++;
      }
    }
    return n;
  }

  function createRng(seed) {
    let s = (seed >>> 0) || 1234567;
    return function next() {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s;
    };
  }

  function createState(level, levelIndex, coins) {
    const grid = level.grid.map((row) => row.split(' ').filter(Boolean));
    return {
      levelIndex: levelIndex || 0,
      title: level.title,
      subtitle: level.subtitle || '',
      rows: grid.length,
      cols: grid[0].length,
      grid,
      palette: level.palette ? level.palette.slice() : ['R', 'B', 'G', 'Y'],
      movesLeft: level.moves,
      movesMax: level.moves,
      totalCrates: countCrates(grid),
      cratesLeft: countCrates(grid),
      rocketsCrafted: 0,
      score: 0,
      coins: typeof coins === 'number' ? coins : 100,
      reviveUsed: false,
      reviveCost: 50,
      status: 'playing', // 'playing' | 'won' | 'lost'
      failReason: null, // 'moves' | 'deadlock'
      rngState: (level.seed >>> 0) || 98765,
      lastEvent: null,
    };
  }

  function nextColor(state) {
    state.rngState = (state.rngState * 1664525 + 1013904223) >>> 0;
    return state.palette[state.rngState % state.palette.length];
  }

  function getGroup(grid, r, c) {
    const rows = grid.length;
    const cols = grid[0].length;
    if (r < 0 || r >= rows || c < 0 || c >= cols) return [];
    const target = grid[r][c];
    if (!isColor(target)) return [];
    const seen = new Set();
    const stack = [[r, c]];
    const group = [];
    while (stack.length) {
      const [cr, cc] = stack.pop();
      const key = cr + ',' + cc;
      if (seen.has(key)) continue;
      if (cr < 0 || cr >= rows || cc < 0 || cc >= cols) continue;
      if (grid[cr][cc] !== target) continue;
      seen.add(key);
      group.push([cr, cc]);
      stack.push([cr - 1, cc], [cr + 1, cc], [cr, cc - 1], [cr, cc + 1]);
    }
    return group;
  }

  function hasValidMove(grid) {
    const rows = grid.length;
    const cols = grid[0].length;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cell = grid[r][c];
        if (isRocket(cell)) return true;
        if (isColor(cell)) {
          if (r + 1 < rows && grid[r + 1][c] === cell) return true;
          if (c + 1 < cols && grid[r][c + 1] === cell) return true;
        }
      }
    }
    return false;
  }

  function damageCrateAt(grid, r, c, hitList) {
    const cell = grid[r][c];
    if (cell === 'C2') {
      grid[r][c] = 'C1';
      hitList.push([r, c, 'cracked']);
      return 1;
    }
    if (cell === 'C1') {
      grid[r][c] = '.';
      hitList.push([r, c, 'broken']);
      return 1;
    }
    return 0;
  }

  function applyGravityAndRefill(state) {
    const { grid, rows, cols } = state;
    for (let c = 0; c < cols; c++) {
      // Collapse segments separated by fixed crates
      let segStart = rows - 1;
      while (segStart >= 0) {
        if (isCrate(grid[segStart][c])) {
          segStart--;
          continue;
        }
        let segEnd = segStart;
        while (segEnd >= 0 && !isCrate(grid[segEnd][c])) segEnd--;
        // Segment is rows (segEnd+1 .. segStart)
        let write = segStart;
        for (let r = segStart; r > segEnd; r--) {
          if (grid[r][c] !== '.') {
            grid[write][c] = grid[r][c];
            if (write !== r) grid[r][c] = '.';
            write--;
          }
        }
        for (let r = write; r > segEnd; r--) {
          grid[r][c] = nextColor(state);
        }
        segStart = segEnd - 1;
      }
    }
  }

  function triggerRocketChain(grid, startR, startC, cleared, crateHits) {
    const rows = grid.length;
    const cols = grid[0].length;
    const queue = [[startR, startC]];
    const processed = new Set();
    let dmg = 0;
    while (queue.length) {
      const [rr, cc] = queue.shift();
      const key = rr + ',' + cc;
      if (processed.has(key)) continue;
      processed.add(key);
      const cell = grid[rr][cc];
      if (!isRocket(cell)) continue;
      const horiz = cell === 'RH';
      grid[rr][cc] = '.';
      cleared.push([rr, cc]);
      if (horiz) {
        for (let c = 0; c < cols; c++) {
          if (c === cc) continue;
          const v = grid[rr][c];
          if (isRocket(v)) queue.push([rr, c]);
          else if (isCrate(v)) dmg += damageCrateAt(grid, rr, c, crateHits);
          else if (isColor(v)) {
            grid[rr][c] = '.';
            cleared.push([rr, c]);
          }
        }
      } else {
        for (let r = 0; r < rows; r++) {
          if (r === rr) continue;
          const v = grid[r][cc];
          if (isRocket(v)) queue.push([r, cc]);
          else if (isCrate(v)) dmg += damageCrateAt(grid, r, cc, crateHits);
          else if (isColor(v)) {
            grid[r][cc] = '.';
            cleared.push([r, cc]);
          }
        }
      }
    }
    return dmg;
  }

  function cloneState(state) {
    return Object.assign({}, state, {
      grid: cloneGrid(state.grid),
      palette: state.palette.slice(),
      lastEvent: null,
    });
  }

  function tapCell(state, r, c) {
    if (state.status !== 'playing') return { ok: false, reason: 'ended' };
    if (r < 0 || r >= state.rows || c < 0 || c >= state.cols) return { ok: false, reason: 'oob' };
    const cell = state.grid[r][c];
    if (!isColor(cell) && !isRocket(cell)) return { ok: false, reason: 'invalid' };

    const cleared = [];
    const crateHits = [];
    let crafted = null;

    if (isRocket(cell)) {
      const dmg = triggerRocketChain(state.grid, r, c, cleared, crateHits);
      state.score += cleared.length * 15 + dmg * 60;
      state.lastEvent = { type: 'rocket', at: [r, c], clearedCount: cleared.length, crateHits };
    } else {
      const group = getGroup(state.grid, r, c);
      if (group.length < 2) return { ok: false, reason: 'small' };

      const damagedCrates = new Set();
      for (const [gr, gc] of group) {
        state.grid[gr][gc] = '.';
        cleared.push([gr, gc]);
        const adj = [[gr - 1, gc], [gr + 1, gc], [gr, gc - 1], [gr, gc + 1]];
        for (const [ar, ac] of adj) {
          if (ar >= 0 && ar < state.rows && ac >= 0 && ac < state.cols) {
            const key = ar + ',' + ac;
            if (isCrate(state.grid[ar][ac]) && !damagedCrates.has(key)) {
              damagedCrates.add(key);
              damageCrateAt(state.grid, ar, ac, crateHits);
            }
          }
        }
      }

      if (group.length >= 4) {
        // Choose rocket orientation aligned with whichever axis has more crates
        let rowCrates = 0;
        let colCrates = 0;
        for (let cc = 0; cc < state.cols; cc++) if (isCrate(state.grid[r][cc])) rowCrates++;
        for (let rr = 0; rr < state.rows; rr++) if (isCrate(state.grid[rr][c])) colCrates++;
        crafted = rowCrates >= colCrates ? 'RH' : 'RV';
        state.grid[r][c] = crafted;
        state.rocketsCrafted++;
      }

      state.score += group.length * 10 + crateHits.length * 50 + (crafted ? 40 : 0);
      state.lastEvent = { type: crafted ? 'craft' : 'blast', at: [r, c], crafted, groupSize: group.length, crateHits };
    }

    state.movesLeft = Math.max(0, state.movesLeft - 1);
    applyGravityAndRefill(state);
    state.cratesLeft = countCrates(state.grid);

    if (state.cratesLeft === 0) {
      state.status = 'won';
      state.coins += 25 + state.movesLeft * 5;
      state.failReason = null;
    } else if (state.movesLeft === 0) {
      state.status = 'lost';
      state.failReason = 'moves';
    } else if (!hasValidMove(state.grid)) {
      state.status = 'lost';
      state.failReason = 'deadlock';
    }

    return { ok: true, state, crafted, crateHits };
  }

  function applyRevive(state) {
    if (state.status !== 'lost' || state.reviveUsed) return { ok: false, reason: 'unavailable' };
    if (state.coins < state.reviveCost) return { ok: false, reason: 'coins' };
    state.coins -= state.reviveCost;
    state.reviveUsed = true;
    state.status = 'playing';

    if (state.failReason === 'deadlock') {
      // Turn center-most color tile into a Rocket aimed at crates & grant +3 moves
      const cr = Math.floor(state.rows / 2);
      const cc = Math.floor(state.cols / 2);
      let placed = false;
      for (let r = 0; r < state.rows && !placed; r++) {
        for (let c = 0; c < state.cols && !placed; c++) {
          if (isColor(state.grid[r][c])) {
            state.grid[r][c] = Math.abs(r - cr) <= Math.abs(c - cc) ? 'RH' : 'RV';
            placed = true;
          }
        }
      }
      state.movesLeft += 3;
      state.lastEvent = { type: 'revive', msg: 'Rocket Dropped + 3 Moves!' };
    } else {
      state.movesLeft += 4;
      state.lastEvent = { type: 'revive', msg: '+4 Extra Moves!' };
    }
    state.failReason = null;
    return { ok: true, state };
  }

  function getValidTaps(state) {
    const out = [];
    const seen = new Set();
    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        const cell = state.grid[r][c];
        if (isRocket(cell)) {
          out.push([r, c, 99, cell]);
        } else if (isColor(cell)) {
          const key = r + ',' + c;
          if (seen.has(key)) continue;
          const group = getGroup(state.grid, r, c);
          for (const [gr, gc] of group) seen.add(gr + ',' + gc);
          if (group.length >= 2) {
            out.push([r, c, group.length, cell]);
          }
        }
      }
    }
    return out;
  }

  const api = {
    COLORS,
    createState,
    cloneState,
    getGroup,
    getValidTaps,
    tapCell,
    applyRevive,
    countCrates,
    isColor,
    isRocket,
    isCrate,
    hasValidMove,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.BlastDropSim = api;
  }
})(this);
