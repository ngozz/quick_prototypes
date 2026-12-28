(function(root) {
  function cloneState(s) {
    return {
      level: s.level,
      blocks: s.blocks.map(b => ({ ...b })),
      queueIdx: s.queueIdx,
      movesLeft: s.movesLeft,
      status: s.status,
      revivesUsed: s.revivesUsed
    };
  }

  function createState(level) {
    return {
      level,
      blocks: level.blocks.map(b => ({ ...b })),
      queueIdx: 0,
      movesLeft: level.moves,
      status: "playing",
      revivesUsed: 0
    };
  }

  function activeColor(state) {
    return state.level.queue[state.queueIdx] || null;
  }

  function occSet(state, ignoreId) {
    const occ = new Set();
    for (const w of (state.level.walls || [])) occ.add(w[0] + "," + w[1]);
    for (const b of state.blocks) {
      if (b.id === ignoreId) continue;
      occ.add(b.x + "," + b.y);
    }
    return occ;
  }

  function moveBlock(state, id, dir) {
    if (state.status !== "playing") return { ok: false, event: "locked" };
    const idx = state.blocks.findIndex(b => b.id === id);
    if (idx === -1) return { ok: false, event: "missing" };
    const b = state.blocks[idx];
    const d = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] }[dir];
    if (!d) return { ok: false, event: "invalid" };

    const nx = b.x + d[0];
    const ny = b.y + d[1];

    if (dir === "U" && b.x === state.level.exitX && b.y === 0 && b.color === activeColor(state)) {
      state.blocks.splice(idx, 1);
      state.queueIdx += 1;
      state.movesLeft -= 1;
      if (state.queueIdx >= state.level.queue.length || state.blocks.length === 0) {
        state.status = "won";
        return { ok: true, event: "won", exited: b };
      }
      if (state.movesLeft <= 0) {
        state.status = "lost_moves";
        return { ok: true, event: "lost_moves", exited: b };
      }
      return { ok: true, event: "exit", exited: b };
    }

    if (nx < 0 || nx >= state.level.w || ny < 0 || ny >= state.level.h) {
      return { ok: false, event: "blocked" };
    }
    const occ = occSet(state, b.id);
    if (occ.has(nx + "," + ny)) {
      return { ok: false, event: "blocked" };
    }

    b.x = nx;
    b.y = ny;
    state.movesLeft -= 1;

    if (state.movesLeft <= 0) {
      state.status = "lost_moves";
      return { ok: true, event: "lost_moves" };
    }
    return { ok: true, event: "move" };
  }

  function revive(state, extraMoves) {
    if (state.status !== "lost_moves") return false;
    state.movesLeft += (extraMoves || 4);
    state.status = "playing";
    state.revivesUsed += 1;
    return true;
  }

  const api = { createState, cloneState, activeColor, occSet, moveBlock, revive };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.GateQueueSim = api;
})(typeof window !== "undefined" ? window : globalThis);
