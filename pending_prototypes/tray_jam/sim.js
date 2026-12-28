(function(root) {
  function cloneState(s) {
    return {
      level: s.level,
      crates: s.crates.map(c => ({ ...c })),
      tray: s.tray.slice(),
      trayCap: s.trayCap,
      clearedCount: s.clearedCount,
      totalCrates: s.totalCrates,
      moves: s.moves,
      status: s.status,
      revivesUsed: s.revivesUsed,
      lastRemoved: s.lastRemoved ? s.lastRemoved.slice() : []
    };
  }

  function createState(level) {
    return {
      level,
      crates: level.crates.map(c => ({ ...c })),
      tray: [],
      trayCap: level.trayCap || 5,
      clearedCount: 0,
      totalCrates: level.crates.length,
      moves: 0,
      status: "playing",
      revivesUsed: 0,
      lastRemoved: []
    };
  }

  function occMap(state, ignoreId) {
    const map = {};
    for (const c of state.crates) {
      if (c.id === ignoreId) continue;
      const w = c.dir === "h" ? c.len : 1;
      const h = c.dir === "v" ? c.len : 1;
      for (let dy = 0; dy < h; dy++) {
        for (let dx = 0; dx < w; dx++) {
          map[(c.x + dx) + "," + (c.y + dy)] = c.id;
        }
      }
    }
    return map;
  }

  function canExit(state, crate) {
    const W = state.level.w;
    const H = state.level.h;
    const walls = new Set((state.level.walls || []).map(p => p[0] + "," + p[1]));
    const occ = occMap(state, crate.id);

    if (crate.dir === "h") {
      let leftClear = true;
      for (let x = crate.x - 1; x >= 0; x--) {
        const k = x + "," + crate.y;
        if (occ[k] !== undefined || walls.has(k)) { leftClear = false; break; }
      }
      if (leftClear) return "L";
      let rightClear = true;
      for (let x = crate.x + crate.len; x < W; x++) {
        const k = x + "," + crate.y;
        if (occ[k] !== undefined || walls.has(k)) { rightClear = false; break; }
      }
      if (rightClear) return "R";
      return null;
    } else {
      let upClear = true;
      for (let y = crate.y - 1; y >= 0; y--) {
        const k = crate.x + "," + y;
        if (occ[k] !== undefined || walls.has(k)) { upClear = false; break; }
      }
      if (upClear) return "U";
      let downClear = true;
      for (let y = crate.y + crate.len; y < H; y++) {
        const k = crate.x + "," + y;
        if (occ[k] !== undefined || walls.has(k)) { downClear = false; break; }
      }
      if (downClear) return "D";
      return null;
    }
  }

  function getCrateById(state, id) {
    return state.crates.find(c => c.id === id);
  }

  function insertSorted(tray, color) {
    const idx = tray.lastIndexOf(color);
    if (idx === -1) tray.push(color);
    else tray.splice(idx + 1, 0, color);
  }

  function tapCrate(state, id) {
    if (state.status !== "playing") return { ok: false, event: "locked" };
    const idx = state.crates.findIndex(c => c.id === id);
    if (idx === -1) return { ok: false, event: "missing" };
    const crate = state.crates[idx];
    const exitDir = canExit(state, crate);
    if (!exitDir) return { ok: false, event: "blocked" };

    if (state.tray.length >= state.trayCap) {
      state.status = "lost_tray";
      return { ok: false, event: "lost_tray" };
    }

    state.crates.splice(idx, 1);
    state.moves += 1;
    insertSorted(state.tray, crate.color);

    const count = state.tray.filter(col => col === crate.color).length;
    let matched = false;
    if (count >= 3) {
      let removed = 0;
      state.tray = state.tray.filter(col => {
        if (col === crate.color && removed < 3) { removed++; return false; }
        return true;
      });
      state.clearedCount += 3;
      matched = true;
    }

    if (state.crates.length === 0 && state.tray.length === 0) {
      state.status = "won";
      return { ok: true, event: "won", exitDir, color: crate.color, matched };
    }

    if (state.tray.length >= state.trayCap) {
      state.status = "lost_tray";
      return { ok: true, event: "lost_tray", exitDir, color: crate.color, matched };
    }

    return { ok: true, event: matched ? "match" : "launch", exitDir, color: crate.color, matched };
  }

  function bestPairColor(state) {
    const counts = {};
    for (const col of state.tray) counts[col] = (counts[col] || 0) + 1;
    let best = null;
    for (const [col, n] of Object.entries(counts)) {
      if (!best || n > best.n) best = { color: col, n };
    }
    return best;
  }

  function revive(state) {
    if (state.status !== "lost_tray") return false;
    state.trayCap += 1;
    state.status = "playing";
    state.revivesUsed += 1;
    return true;
  }

  const api = { createState, cloneState, occMap, canExit, getCrateById, tapCrate, bestPairColor, revive };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.TrayJamSim = api;
})(typeof window !== "undefined" ? window : globalThis);
