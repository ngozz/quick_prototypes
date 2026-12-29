(function (global) {
  'use strict';

  const REVIVE_COST = 50;
  const DIRS = {
    U: { dr: -1, dc: 0, glyph: '↑' },
    D: { dr: 1, dc: 0, glyph: '↓' },
    L: { dr: 0, dc: -1, glyph: '←' },
    R: { dr: 0, dc: 1, glyph: '→' },
  };

  function cloneState(s) {
    return {
      levelIndex: s.levelIndex,
      rows: s.rows,
      cols: s.cols,
      arrows: s.arrows.map((a) => ({ ...a })),
      targets: s.targets.map((t) => ({ ...t })),
      hearts: s.hearts,
      maxHearts: s.maxHearts,
      moves: s.moves,
      status: s.status,
      loseInfo: s.loseInfo ? { ...s.loseInfo } : null,
      coins: s.coins,
      reviveUsed: s.reviveUsed,
      lastEvents: [],
    };
  }

  function createState(level, levelIndex = 0, coins = 100) {
    return {
      levelIndex,
      rows: level.rows,
      cols: level.cols,
      arrows: level.arrows.map((a) => ({
        id: a.id,
        r: a.r,
        c: a.c,
        dir: a.dir,
        color: a.color,
        removed: false,
      })),
      targets: level.targets.map((t) => ({
        id: t.id,
        r: t.r,
        c: t.c,
        color: t.color,
        hp: t.hp || 1,
        removed: false,
      })),
      hearts: level.hearts || 3,
      maxHearts: level.hearts || 3,
      moves: 0,
      status: 'playing',
      loseInfo: null,
      coins,
      reviveUsed: false,
      lastEvents: [],
    };
  }

  function findEntityAt(state, r, c) {
    for (const a of state.arrows) {
      if (!a.removed && a.r === r && a.c === c) return { kind: 'arrow', entity: a };
    }
    for (const t of state.targets) {
      if (!t.removed && t.r === r && t.c === c) return { kind: 'target', entity: t };
    }
    return null;
  }

  function traceArrow(state, arrowId) {
    const arrow = state.arrows.find((a) => a.id === arrowId && !a.removed);
    if (!arrow) return { valid: false };

    const d = DIRS[arrow.dir];
    let r = arrow.r + d.dr;
    let c = arrow.c + d.dc;
    const hitTargets = [];

    while (r >= 0 && r < state.rows && c >= 0 && c < state.cols) {
      const hit = findEntityAt(state, r, c);
      if (hit) {
        if (hit.kind === 'arrow') {
          return {
            valid: true,
            clear: false,
            blockerKind: 'arrow',
            blockerId: hit.entity.id,
            blockerR: r,
            blockerC: c,
            hitTargets,
          };
        }
        if (hit.kind === 'target') {
          if (hit.entity.color === arrow.color) {
            hitTargets.push(hit.entity.id);
          } else {
            return {
              valid: true,
              clear: false,
              blockerKind: 'target',
              blockerId: hit.entity.id,
              blockerR: r,
              blockerC: c,
              hitTargets,
            };
          }
        }
      }
      r += d.dr;
      c += d.dc;
    }

    return {
      valid: true,
      clear: true,
      hitTargets,
    };
  }

  function remainingArrows(state) {
    return state.arrows.filter((a) => !a.removed).length;
  }

  function remainingTargets(state) {
    return state.targets.filter((t) => !t.removed).length;
  }

  function getLegalMoves(state) {
    if (state.status !== 'playing') return [];
    return state.arrows.filter((a) => !a.removed).map((a) => a.id);
  }

  function getCleanMoves(state) {
    if (state.status !== 'playing') return [];
    return state.arrows
      .filter((a) => !a.removed && traceArrow(state, a.id).clear)
      .map((a) => a.id);
  }

  function applyMove(state, arrowId) {
    if (state.status !== 'playing') return { ok: false, state };
    const trace = traceArrow(state, arrowId);
    if (!trace.valid) return { ok: false, state };

    const next = cloneState(state);
    const arrow = next.arrows.find((a) => a.id === arrowId);
    next.moves++;

    if (!trace.clear) {
      next.hearts = Math.max(0, next.hearts - 1);
      next.lastEvents.push({
        type: 'blocked',
        arrowId: arrow.id,
        r: arrow.r,
        c: arrow.c,
        blockerR: trace.blockerR,
        blockerC: trace.blockerC,
        blockerKind: trace.blockerKind,
      });

      if (next.hearts <= 0) {
        next.status = 'lost';
        next.loseInfo = {
          arrowId: arrow.id,
          blockerId: trace.blockerId,
          blockerKind: trace.blockerKind,
          remainingTargets: remainingTargets(next),
          remainingArrows: remainingArrows(next),
        };
        next.lastEvents.push({ type: 'lost' });
      }
      return { ok: true, state: next, blocked: true };
    }

    arrow.removed = true;
    for (const tid of trace.hitTargets) {
      const t = next.targets.find((x) => x.id === tid);
      if (t) {
        t.removed = true;
        next.lastEvents.push({ type: 'target_hit', targetId: t.id, r: t.r, c: t.c, color: t.color });
      }
    }
    next.lastEvents.push({ type: 'launch', arrowId: arrow.id, r: arrow.r, c: arrow.c, dir: arrow.dir, color: arrow.color });

    if (remainingArrows(next) === 0 && remainingTargets(next) === 0) {
      next.status = 'won';
      next.coins += 25;
      next.lastEvents.push({ type: 'win' });
    }
    return { ok: true, state: next, blocked: false };
  }

  function applyRevive(state) {
    if (state.status !== 'lost') return { ok: false, state };
    if (state.coins < REVIVE_COST) return { ok: false, state, reason: 'coins' };

    const next = cloneState(state);
    next.coins -= REVIVE_COST;
    next.reviveUsed = true;
    next.hearts = 2;
    next.status = 'playing';

    if (next.loseInfo && next.loseInfo.blockerId) {
      if (next.loseInfo.blockerKind === 'target') {
        const t = next.targets.find((x) => x.id === next.loseInfo.blockerId && !x.removed);
        if (t) t.removed = true;
      } else if (next.loseInfo.blockerKind === 'arrow') {
        const a = next.arrows.find((x) => x.id === next.loseInfo.blockerId && !x.removed);
        if (a) a.removed = true;
      }
    }
    next.loseInfo = null;
    next.lastEvents.push({ type: 'revive' });

    if (remainingArrows(next) === 0 && remainingTargets(next) === 0) {
      next.status = 'won';
      next.coins += 25;
    }
    return { ok: true, state: next };
  }

  function stateKey(state) {
    const a = state.arrows.map((x) => (x.removed ? '0' : '1')).join('');
    const t = state.targets.map((x) => (x.removed ? '0' : '1')).join('');
    return `${a}|${t}|${state.hearts}`;
  }

  const api = {
    DIRS,
    REVIVE_COST,
    cloneState,
    createState,
    findEntityAt,
    traceArrow,
    remainingArrows,
    remainingTargets,
    getLegalMoves,
    getCleanMoves,
    applyMove,
    applyRevive,
    stateKey,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    global.ArrowBlastSim = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
