(function(root) {
  function coordKey(x, y) {
    return x + "," + y;
  }

  function neighbors(level, x, y) {
    const out = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        const nx = x + dx;
        const ny = y + dy;
        if (nx >= 0 && nx < level.w && ny >= 0 && ny < level.h) {
          out.push([nx, ny]);
        }
      }
    }
    return out;
  }

  function buildBoard(level) {
    const mines = new Set(level.mines.map(p => coordKey(p[0], p[1])));
    const gems = new Set(level.gems.map(p => coordKey(p[0], p[1])));
    const counts = {};
    for (let y = 0; y < level.h; y++) {
      for (let x = 0; x < level.w; x++) {
        const k = coordKey(x, y);
        if (mines.has(k)) {
          counts[k] = -1;
        } else {
          let c = 0;
          for (const [nx, ny] of neighbors(level, x, y)) {
            if (mines.has(coordKey(nx, ny))) c++;
          }
          counts[k] = c;
        }
      }
    }
    return { mines, gems, counts };
  }

  function createState(level) {
    const board = buildBoard(level);
    const state = {
      level,
      board,
      revealed: new Set(),
      flagged: new Set(),
      defused: new Set(),
      gemsFound: 0,
      picksLeft: level.picks,
      status: "playing",
      loseTile: null,
      revivesUsed: 0
    };
    if (level.start) {
      revealInternal(state, level.start[0], level.start[1], false);
    }
    return state;
  }

  function revealInternal(state, x, y, consumePick) {
    const k = coordKey(x, y);
    if (state.revealed.has(k) || state.flagged.has(k)) return { changed: false, event: "noop" };

    if (consumePick) {
      if (state.picksLeft <= 0) {
        state.status = "lost_picks";
        return { changed: false, event: "lost_picks" };
      }
      state.picksLeft -= 1;
    }

    if (state.board.mines.has(k) && !state.defused.has(k)) {
      state.revealed.add(k);
      state.loseTile = [x, y];
      state.status = "lost_mine";
      return { changed: true, event: "mine", tile: [x, y] };
    }

    const queue = [[x, y]];
    const newlyOpened = [];
    let gemHit = 0;
    while (queue.length > 0) {
      const [cx, cy] = queue.shift();
      const ck = coordKey(cx, cy);
      if (state.revealed.has(ck) || state.flagged.has(ck)) continue;
      if (state.board.mines.has(ck) && !state.defused.has(ck)) continue;
      state.revealed.add(ck);
      newlyOpened.push([cx, cy]);
      if (state.board.gems.has(ck)) {
        state.gemsFound += 1;
        gemHit += 1;
      }
      if (state.board.counts[ck] === 0) {
        for (const [nx, ny] of neighbors(state.level, cx, cy)) {
          const nk = coordKey(nx, ny);
          if (!state.revealed.has(nk) && !state.flagged.has(nk)) {
            queue.push([nx, ny]);
          }
        }
      }
    }

    if (state.gemsFound >= state.level.quota) {
      state.status = "won";
      return { changed: true, event: "won", opened: newlyOpened, gemHit };
    }

    if (consumePick && state.picksLeft <= 0) {
      state.status = "lost_picks";
      return { changed: true, event: "lost_picks", opened: newlyOpened, gemHit };
    }

    return { changed: true, event: gemHit > 0 ? "gem" : "safe", opened: newlyOpened, gemHit };
  }

  function reveal(state, x, y) {
    if (state.status !== "playing") return { changed: false, event: "locked" };
    return revealInternal(state, x, y, true);
  }

  function toggleFlag(state, x, y) {
    if (state.status !== "playing") return false;
    const k = coordKey(x, y);
    if (state.revealed.has(k)) return false;
    if (state.flagged.has(k)) state.flagged.delete(k);
    else state.flagged.add(k);
    return true;
  }

  function revive(state, extraPicks) {
    const bonus = extraPicks || 3;
    if (state.status === "lost_mine" && state.loseTile) {
      const k = coordKey(state.loseTile[0], state.loseTile[1]);
      state.defused.add(k);
      state.flagged.add(k);
      state.revealed.delete(k);
      state.loseTile = null;
      state.picksLeft += 1;
      state.status = "playing";
      state.revivesUsed += 1;
      return true;
    }
    if (state.status === "lost_picks") {
      state.picksLeft += bonus;
      state.status = "playing";
      state.revivesUsed += 1;
      return true;
    }
    return false;
  }

  const api = { coordKey, neighbors, buildBoard, createState, reveal, toggleFlag, revive };
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    root.MineDigSim = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
