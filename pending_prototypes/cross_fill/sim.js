(function (root) {
  'use strict';

  function computeLineClue(arr) {
    const runs = [];
    let cur = 0;
    for (let i = 0; i < arr.length; i++) {
      if (arr[i] === '#') cur++;
      else if (cur > 0) {
        runs.push(cur);
        cur = 0;
      }
    }
    if (cur > 0) runs.push(cur);
    return runs.length ? runs : [0];
  }

  function computeClues(solution) {
    const rows = solution.length;
    const cols = solution[0].length;
    const rowClues = [];
    const colClues = [];
    for (let r = 0; r < rows; r++) {
      rowClues.push(computeLineClue(solution[r]));
    }
    for (let c = 0; c < cols; c++) {
      const col = [];
      for (let r = 0; r < rows; r++) col.push(solution[r][c]);
      colClues.push(computeLineClue(col));
    }
    return { rowClues, colClues };
  }

  function countFilledTargets(solution) {
    let n = 0;
    for (let r = 0; r < solution.length; r++) {
      for (let c = 0; c < solution[r].length; c++) {
        if (solution[r][c] === '#') n++;
      }
    }
    return n;
  }

  function createState(level, levelIndex, coins) {
    const solution = level.solution.map((row) => row.split(''));
    const rows = solution.length;
    const cols = solution[0].length;
    const board = Array.from({ length: rows }, () => Array(cols).fill('?')); // '?' | 'F' | 'X' | 'E'
    const { rowClues, colClues } = computeClues(solution);
    const totalTargets = countFilledTargets(solution);
    return {
      levelIndex: levelIndex || 0,
      title: level.title,
      subtitle: level.subtitle || '',
      patternName: level.patternName || 'Mystery Icon',
      rows,
      cols,
      solution,
      board,
      rowClues,
      colClues,
      rowDone: Array(rows).fill(false),
      colDone: Array(cols).fill(false),
      totalTargets,
      filledCount: 0,
      hearts: 3,
      maxHearts: 3,
      mode: 'fill', // 'fill' | 'cross'
      coins: typeof coins === 'number' ? coins : 100,
      reviveUsed: false,
      reviveCost: 50,
      status: 'playing', // 'playing' | 'won' | 'lost'
      mistakes: 0,
      autoCrossedTotal: 0,
      lastEvent: null,
    };
  }

  function checkAndAutoCross(state) {
    let autoCrossed = 0;
    const completedLines = [];

    for (let r = 0; r < state.rows; r++) {
      if (state.rowDone[r]) continue;
      let allFound = true;
      for (let c = 0; c < state.cols; c++) {
        if (state.solution[r][c] === '#' && state.board[r][c] !== 'F') {
          allFound = false;
          break;
        }
      }
      if (allFound) {
        state.rowDone[r] = true;
        completedLines.push('R' + r);
        for (let c = 0; c < state.cols; c++) {
          if (state.board[r][c] === '?') {
            state.board[r][c] = 'X';
            autoCrossed++;
          }
        }
      }
    }

    for (let c = 0; c < state.cols; c++) {
      if (state.colDone[c]) continue;
      let allFound = true;
      for (let r = 0; r < state.rows; r++) {
        if (state.solution[r][c] === '#' && state.board[r][c] !== 'F') {
          allFound = false;
          break;
        }
      }
      if (allFound) {
        state.colDone[c] = true;
        completedLines.push('C' + c);
        for (let r = 0; r < state.rows; r++) {
          if (state.board[r][c] === '?') {
            state.board[r][c] = 'X';
            autoCrossed++;
          }
        }
      }
    }

    state.autoCrossedTotal += autoCrossed;
    return { autoCrossed, completedLines };
  }

  function tapCell(state, r, c, forceMode) {
    if (state.status !== 'playing') return { ok: false, reason: 'ended' };
    if (r < 0 || r >= state.rows || c < 0 || c >= state.cols) return { ok: false, reason: 'oob' };
    const cur = state.board[r][c];
    const mode = forceMode || state.mode;

    if (mode === 'cross') {
      if (cur === 'F' || cur === 'E') return { ok: false, reason: 'locked' };
      state.board[r][c] = cur === 'X' ? '?' : 'X';
      state.lastEvent = { type: 'mark', at: [r, c] };
      return { ok: true, state };
    }

    // Fill mode
    if (cur === 'F' || cur === 'E') return { ok: false, reason: 'already' };
    if (cur === 'X') return { ok: false, reason: 'crossed' };

    if (state.solution[r][c] === '#') {
      state.board[r][c] = 'F';
      state.filledCount++;
      const ac = checkAndAutoCross(state);
      state.lastEvent = { type: 'fill', at: [r, c], autoCrossed: ac.autoCrossed, completedLines: ac.completedLines };
      if (state.filledCount === state.totalTargets) {
        state.status = 'won';
        state.coins += 25 + state.hearts * 10;
      }
      return { ok: true, correct: true, autoCrossed: ac.autoCrossed, completedLines: ac.completedLines, state };
    } else {
      state.board[r][c] = 'E';
      state.mistakes++;
      state.hearts = Math.max(0, state.hearts - 1);
      state.lastEvent = { type: 'miss', at: [r, c] };
      if (state.hearts === 0) {
        state.status = 'lost';
      }
      return { ok: true, correct: false, state };
    }
  }

  function applyRevive(state) {
    if (state.status !== 'lost' || state.reviveUsed) return { ok: false, reason: 'unavailable' };
    if (state.coins < state.reviveCost) return { ok: false, reason: 'coins' };
    state.coins -= state.reviveCost;
    state.reviveUsed = true;
    state.hearts = 2;
    state.status = 'playing';

    // Reveal one unfound target cell as a helpful hint
    let hinted = null;
    for (let r = 0; r < state.rows && !hinted; r++) {
      for (let c = 0; c < state.cols && !hinted; c++) {
        if (state.solution[r][c] === '#' && state.board[r][c] !== 'F') {
          state.board[r][c] = 'F';
          state.filledCount++;
          hinted = [r, c];
        }
      }
    }
    checkAndAutoCross(state);
    if (state.filledCount === state.totalTargets) {
      state.status = 'won';
      state.coins += 25;
    }
    state.lastEvent = { type: 'revive', msg: '+2 ♥ & Hint Tile Revealed!', hinted };
    return { ok: true, state, hinted };
  }

  function cloneState(state) {
    return Object.assign({}, state, {
      solution: state.solution.map((r) => r.slice()),
      board: state.board.map((r) => r.slice()),
      rowClues: state.rowClues.map((r) => r.slice()),
      colClues: state.colClues.map((c) => c.slice()),
      rowDone: state.rowDone.slice(),
      colDone: state.colDone.slice(),
      lastEvent: null,
    });
  }

  const api = {
    computeLineClue,
    computeClues,
    createState,
    cloneState,
    tapCell,
    applyRevive,
    checkAndAutoCross,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.CrossFillSim = api;
  }
})(this);
