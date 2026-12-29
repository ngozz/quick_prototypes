(function (global) {
  'use strict';

  const COLS = 4;
  const MAX_RAIL_HEIGHT = 4;
  const REVIVE_COST = 50;

  function cloneState(s) {
    return {
      levelIndex: s.levelIndex,
      cols: s.cols,
      maxHeight: s.maxHeight,
      plates: s.plates.map((p) => ({
        id: p.id,
        layer: p.layer,
        color: p.color,
        removed: p.removed,
        bolts: p.bolts.map((b) => ({
          id: b.id,
          col: b.col,
          row: b.row,
          val: b.val,
          removed: b.removed,
        })),
      })),
      rails: s.rails.map((r) => r.slice()),
      moves: s.moves,
      merges: s.merges,
      maxVal: s.maxVal,
      targetMax: s.targetMax,
      status: s.status, // 'playing' | 'won' | 'lost'
      loseInfo: s.loseInfo ? { ...s.loseInfo } : null,
      coins: s.coins,
      reviveUsed: s.reviveUsed,
      lastEvents: [],
    };
  }

  function createState(level, levelIndex = 0, coins = 100) {
    const plates = level.plates.map((p) => ({
      id: p.id,
      layer: p.layer,
      color: p.color,
      removed: false,
      bolts: p.bolts.map((b) => ({
        id: b.id,
        col: b.col,
        row: b.row,
        val: b.val,
        removed: false,
      })),
    }));

    let initialMax = 0;
    for (const p of plates) {
      for (const b of p.bolts) {
        if (b.val > initialMax) initialMax = b.val;
      }
    }

    return {
      levelIndex,
      cols: level.cols || COLS,
      maxHeight: level.maxHeight || MAX_RAIL_HEIGHT,
      plates,
      rails: Array.from({ length: level.cols || COLS }, () => []),
      moves: 0,
      merges: 0,
      maxVal: initialMax,
      targetMax: level.targetMax || 0,
      status: 'playing',
      loseInfo: null,
      coins,
      reviveUsed: false,
      lastEvents: [],
    };
  }

  function getActiveBoltMap(state) {
    const active = new Set();
    const occupiedHigher = new Set();

    const sortedPlates = state.plates
      .filter((p) => !p.removed)
      .sort((a, b) => b.layer - a.layer);

    for (const p of sortedPlates) {
      for (const b of p.bolts) {
        if (b.removed) continue;
        const key = `${b.col},${b.row}`;
        if (!occupiedHigher.has(key)) {
          active.add(b.id);
        }
      }
      for (const b of p.bolts) {
        occupiedHigher.add(`${b.col},${b.row}`);
      }
    }
    return active;
  }

  function isBoltBlocked(state, boltId) {
    return !getActiveBoltMap(state).has(boltId);
  }

  function findBolt(state, boltId) {
    for (const p of state.plates) {
      for (const b of p.bolts) {
        if (b.id === boltId) return { plate: p, bolt: b };
      }
    }
    return null;
  }

  function remainingBolts(state) {
    let count = 0;
    for (const p of state.plates) {
      if (p.removed) continue;
      for (const b of p.bolts) {
        if (!b.removed) count++;
      }
    }
    return count;
  }

  function remainingPlates(state) {
    return state.plates.filter((p) => !p.removed).length;
  }

  function getLegalMoves(state) {
    if (state.status !== 'playing') return [];
    const active = getActiveBoltMap(state);
    return Array.from(active);
  }

  function resolveColumnMerge(state, col) {
    const rail = state.rails[col];
    let chain = 0;
    while (rail.length >= 2 && rail[rail.length - 1] === rail[rail.length - 2]) {
      const top = rail.pop();
      rail[rail.length - 1] = top * 2;
      chain++;
      state.merges++;
      if (rail[rail.length - 1] > state.maxVal) {
        state.maxVal = rail[rail.length - 1];
      }
      state.lastEvents.push({ type: 'merge', col, val: rail[rail.length - 1], chain });
    }
    return chain;
  }

  function canBoltMergeInCol(state, col, val) {
    const rail = state.rails[col];
    return rail.length > 0 && rail[rail.length - 1] === val;
  }

  function applyMove(state, boltId) {
    if (state.status !== 'playing') return { ok: false, state };
    const active = getActiveBoltMap(state);
    if (!active.has(boltId)) return { ok: false, state };

    const next = cloneState(state);
    const found = findBolt(next, boltId);
    if (!found || found.bolt.removed || found.plate.removed) return { ok: false, state };

    const { plate, bolt } = found;
    bolt.removed = true;
    next.moves++;
    next.lastEvents.push({ type: 'pull', boltId: bolt.id, col: bolt.col, row: bolt.row, val: bolt.val, color: plate.color });

    const col = bolt.col;
    const rail = next.rails[col];
    const mergesImmediately = canBoltMergeInCol(next, col, bolt.val);

    if (rail.length >= next.maxHeight && !mergesImmediately) {
      rail.push(bolt.val);
      next.status = 'lost';
      const rem = remainingBolts(next);
      let mergePairVal = null;
      for (let c = 0; c < next.cols; c++) {
        const r = next.rails[c];
        for (let i = 0; i < r.length - 1; i++) {
          if (r[i] === r[i + 1]) mergePairVal = r[i];
        }
      }
      next.loseInfo = {
        col,
        overflowVal: bolt.val,
        remainingBolts: rem,
        remainingPlates: remainingPlates(next),
        mergePairVal,
      };
      next.lastEvents.push({ type: 'overflow', col, val: bolt.val });
      return { ok: true, state: next };
    }

    rail.push(bolt.val);
    resolveColumnMerge(next, col);

    if (plate.bolts.every((b) => b.removed)) {
      plate.removed = true;
      next.lastEvents.push({ type: 'plate_clear', plateId: plate.id, color: plate.color });
    }

    if (remainingBolts(next) === 0) {
      next.status = 'won';
      next.coins += 25;
      next.lastEvents.push({ type: 'win' });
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

    const col = next.loseInfo ? next.loseInfo.col : 0;
    const rail = next.rails[col];
    while (rail.length > next.maxHeight - 1) {
      rail.pop();
    }
    for (let c = 0; c < next.cols; c++) {
      if (next.rails[c].length >= next.maxHeight) {
        next.rails[c].pop();
      }
    }
    for (const p of next.plates) {
      if (!p.removed && p.bolts.every((b) => b.removed)) {
        p.removed = true;
      }
    }
    next.loseInfo = null;
    next.lastEvents.push({ type: 'revive', col });

    if (remainingBolts(next) === 0) {
      next.status = 'won';
      next.coins += 25;
    }
    return { ok: true, state: next };
  }

  function stateKey(state) {
    const bolts = [];
    for (const p of state.plates) {
      for (const b of p.bolts) {
        bolts.push(b.removed ? '0' : '1');
      }
    }
    const rails = state.rails.map((r) => r.join(',')).join('|');
    return bolts.join('') + '#' + rails;
  }

  const api = {
    COLS,
    MAX_RAIL_HEIGHT,
    REVIVE_COST,
    cloneState,
    createState,
    getActiveBoltMap,
    isBoltBlocked,
    findBolt,
    remainingBolts,
    remainingPlates,
    getLegalMoves,
    canBoltMergeInCol,
    applyMove,
    applyRevive,
    stateKey,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    global.ScrewMergeSim = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
