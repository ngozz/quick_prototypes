(function() {
  const sim = window.GateQueueSim;
  const LEVELS = window.GATE_QUEUE_LEVELS;

  const COLORS = {
    R: { bg: "#ef4444", dark: "#b91c1c", label: "Coral" },
    T: { bg: "#0d9488", dark: "#0f766e", label: "Teal" },
    A: { bg: "#f59e0b", dark: "#b45309", label: "Amber" },
    V: { bg: "#8b5cf6", dark: "#6d28d9", label: "Violet" }
  };

  let muted = false;
  let audioCtx = null;
  function ensureAudio() {
    if (muted) return null;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
    return audioCtx;
  }
  function tone(freq, dur, type = "sine", vol = 0.08, delay = 0) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(vol, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }
  const sfxSlide = () => tone(290, 0.06, "triangle", 0.07);
  const sfxBump = () => tone(130, 0.08, "square", 0.05);
  const sfxExit = () => { tone(523, 0.1, "sine", 0.09); tone(784, 0.14, "triangle", 0.08, 0.05); };
  const sfxWin = () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.2, "triangle", 0.09, i * 0.07));
  const sfxFail = () => { tone(240, 0.18, "sawtooth", 0.06); tone(180, 0.26, "sawtooth", 0.05, 0.1); };
  const sfxRevive = () => [440, 554, 659].forEach((f, i) => tone(f, 0.14, "sine", 0.08, i * 0.05));

  function loadStore(k, f) { try { const r = localStorage.getItem(k); return r ? JSON.parse(r) : f; } catch { return f; } }
  function saveStore(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }

  let levelIdx = 0;
  let coins = loadStore("gate_queue_coins_v1", 150);
  let done = loadStore("gate_queue_done_v1", []);
  let state = sim.createState(LEVELS[0]);
  let selectedId = null;
  let history = [];

  const boardEl = document.getElementById("board");
  const queueEl = document.getElementById("queue");
  const levelStrip = document.getElementById("levelStrip");
  const movesVal = document.getElementById("movesVal");
  const leftVal = document.getElementById("leftVal");
  const coinsVal = document.getElementById("coinsVal");
  const undoBtn = document.getElementById("undoBtn");
  const resetBtn = document.getElementById("resetBtn");
  const muteBtn = document.getElementById("muteBtn");
  const overlay = document.getElementById("overlay");
  const ovBadge = document.getElementById("ovBadge");
  const ovTitle = document.getElementById("ovTitle");
  const ovSub = document.getElementById("ovSub");
  const ovRevive = document.getElementById("ovRevive");
  const ovRetry = document.getElementById("ovRetry");
  const ovNext = document.getElementById("ovNext");
  const boardWrap = document.getElementById("boardWrap");

  function buildStrip() {
    levelStrip.innerHTML = "";
    LEVELS.forEach((lv, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "lvl-pill" + (i === levelIdx ? " active" : "") + (done.includes(lv.id) ? " done" : "");
      b.textContent = done.includes(lv.id) && i !== levelIdx ? `${lv.id} ✓` : `${lv.id}`;
      b.addEventListener("click", () => startLevel(i));
      levelStrip.appendChild(b);
    });
  }

  function startLevel(idx) {
    levelIdx = idx;
    state = sim.createState(LEVELS[idx]);
    selectedId = state.blocks[0] ? state.blocks[0].id : null;
    history = [];
    overlay.classList.remove("show");
    buildStrip();
    render();
  }

  function attemptMove(id, dir) {
    ensureAudio();
    if (state.status !== "playing") return;
    const prev = sim.cloneState(state);
    const res = sim.moveBlock(state, id, dir);
    if (!res.ok) {
      if (res.event === "blocked") sfxBump();
      return;
    }
    history.push(prev);
    if (res.event === "won") {
      sfxWin();
      coins += 35;
      saveStore("gate_queue_coins_v1", coins);
      if (!done.includes(state.level.id)) {
        done.push(state.level.id);
        saveStore("gate_queue_done_v1", done);
      }
      buildStrip();
    } else if (res.event === "lost_moves") {
      sfxFail();
      boardWrap.classList.remove("shake");
      void boardWrap.offsetWidth;
      boardWrap.classList.add("shake");
    } else if (res.event === "exit") {
      sfxExit();
      selectedId = state.blocks[0] ? state.blocks[0].id : null;
    } else {
      sfxSlide();
    }
    render();
  }

  function updateOverlay() {
    if (state.status === "playing") {
      overlay.classList.remove("show");
      return;
    }
    ovRevive.style.display = "none";
    ovNext.style.display = "none";
    if (state.status === "won") {
      const isLast = levelIdx === LEVELS.length - 1;
      ovBadge.className = "ov-badge win";
      ovBadge.textContent = "+35 COINS";
      ovTitle.textContent = isLast ? "All Queues Cleared!" : "Gate Cleared!";
      ovSub.textContent = isLast
        ? "Every block boarded in exact order."
        : `Cleared with ${state.movesLeft} move${state.movesLeft === 1 ? "" : "s"} to spare!`;
      ovNext.style.display = isLast ? "none" : "inline-flex";
    } else if (state.status === "lost_moves") {
      const cost = 50;
      const rem = state.blocks.length;
      ovBadge.className = "ov-badge near";
      ovBadge.textContent = rem === 1 ? "SO CLOSE — 1 BLOCK LEFT!" : `ONLY ${rem} BLOCKS LEFT!`;
      ovTitle.textContent = "Out of Moves!";
      ovSub.textContent = "Grab +4 extra moves to finish boarding the remaining queue and save this run.";
      ovRevive.style.display = "inline-flex";
      ovRevive.disabled = coins < cost;
      ovRevive.textContent = coins >= cost ? `+4 Moves & Revive (${cost} Coins)` : `Need ${cost} Coins`;
    }
    overlay.classList.add("show");
  }

  function render() {
    movesVal.textContent = state.movesLeft;
    movesVal.className = state.movesLeft <= 3 ? "stat-val danger" : "stat-val";
    leftVal.textContent = state.blocks.length;
    coinsVal.textContent = coins;
    undoBtn.disabled = history.length === 0 || state.status === "won";

    queueEl.innerHTML = "";
    const active = sim.activeColor(state);
    state.level.queue.forEach((colKey, idx) => {
      const chip = document.createElement("div");
      const col = COLORS[colKey];
      chip.className = "q-chip" + (idx < state.queueIdx ? " done" : idx === state.queueIdx ? " active" : "");
      chip.style.background = idx < state.queueIdx ? "#d6cbb8" : col.bg;
      chip.style.borderColor = idx < state.queueIdx ? "#c0b39e" : col.dark;
      chip.textContent = idx < state.queueIdx ? "✓" : colKey;
      queueEl.appendChild(chip);
    });

    const W = state.level.w;
    const H = state.level.h;
    boardEl.style.aspectRatio = `${W} / ${H}`;
    boardEl.innerHTML = "";
    const cellW = 100 / W;
    const cellH = 100 / H;

    const gate = document.createElement("div");
    gate.className = "exit-gate";
    gate.style.left = `calc(${state.level.exitX * cellW}% + 4px)`;
    gate.style.width = `calc(${cellW}% - 8px)`;
    if (active) {
      gate.style.background = COLORS[active].bg;
      gate.style.borderColor = COLORS[active].dark;
      gate.textContent = `▲ ${active}`;
    } else {
      gate.style.background = "#0f766e";
      gate.textContent = "OPEN";
    }
    boardEl.appendChild(gate);

    const bgGrid = document.createElement("div");
    bgGrid.className = "bg-grid";
    bgGrid.style.gridTemplateColumns = `repeat(${W}, 1fr)`;
    bgGrid.style.gridTemplateRows = `repeat(${H}, 1fr)`;
    const wallSet = new Set((state.level.walls || []).map(p => `${p[0]},${p[1]}`));
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const cell = document.createElement("div");
        const isWall = wallSet.has(`${x},${y}`);
        cell.className = isWall ? "bg-cell wall" : "bg-cell";
        if (!isWall) {
          cell.addEventListener("click", () => {
            if (selectedId === null) return;
            const blk = state.blocks.find(b => b.id === selectedId);
            if (!blk) return;
            const dx = x - blk.x;
            const dy = y - blk.y;
            if (Math.abs(dx) + Math.abs(dy) === 1) {
              attemptMove(blk.id, dx === 1 ? "R" : dx === -1 ? "L" : dy === 1 ? "D" : "U");
            }
          });
        }
        bgGrid.appendChild(cell);
      }
    }
    boardEl.appendChild(bgGrid);

    for (const b of state.blocks) {
      const col = COLORS[b.color];
      const el = document.createElement("button");
      el.type = "button";
      el.className = "blk" + (b.id === selectedId ? " sel" : "") + (b.color === active ? " match-now" : "");
      el.style.left = `calc(${b.x * cellW}% + 4px)`;
      el.style.top = `calc(${b.y * cellH}% + 4px)`;
      el.style.width = `calc(${cellW}% - 8px)`;
      el.style.height = `calc(${cellH}% - 8px)`;
      el.style.background = col.bg;
      el.style.borderColor = col.dark;
      el.style.boxShadow = `inset 0 -4px 0 ${col.dark}`;
      el.textContent = b.color;

      let sx = 0, sy = 0, dragged = false;
      el.addEventListener("pointerdown", e => {
        sx = e.clientX; sy = e.clientY; dragged = false;
        selectedId = b.id;
      });
      el.addEventListener("pointerup", e => {
        const dx = e.clientX - sx;
        const dy = e.clientY - sy;
        if (Math.hypot(dx, dy) > 18) {
          dragged = true;
          if (Math.abs(dx) > Math.abs(dy)) attemptMove(b.id, dx > 0 ? "R" : "L");
          else attemptMove(b.id, dy > 0 ? "D" : "U");
        }
      });
      el.addEventListener("click", () => {
        if (dragged) return;
        if (b.x === state.level.exitX && b.y === 0 && b.color === active) {
          attemptMove(b.id, "U");
          return;
        }
        selectedId = b.id;
        render();
      });
      boardEl.appendChild(el);
    }

    updateOverlay();
  }

  document.querySelectorAll(".dpad button").forEach(btn => {
    btn.addEventListener("click", () => {
      if (selectedId !== null) attemptMove(selectedId, btn.dataset.dir);
    });
  });

  window.addEventListener("keydown", e => {
    if (selectedId === null) return;
    const k = e.key.toLowerCase();
    if (k === "arrowup" || k === "w") { e.preventDefault(); attemptMove(selectedId, "U"); }
    else if (k === "arrowdown" || k === "s") { e.preventDefault(); attemptMove(selectedId, "D"); }
    else if (k === "arrowleft" || k === "a") { e.preventDefault(); attemptMove(selectedId, "L"); }
    else if (k === "arrowright" || k === "d") { e.preventDefault(); attemptMove(selectedId, "R"); }
    else if (k === "z") { e.preventDefault(); if (history.length) { state = history.pop(); render(); } }
    else if (k === "r") { e.preventDefault(); startLevel(levelIdx); }
  });

  undoBtn.addEventListener("click", () => {
    ensureAudio();
    if (history.length === 0 || state.status === "won") return;
    state = history.pop();
    render();
  });
  resetBtn.addEventListener("click", () => { ensureAudio(); startLevel(levelIdx); });
  ovRetry.addEventListener("click", () => { ensureAudio(); startLevel(levelIdx); });
  ovNext.addEventListener("click", () => {
    ensureAudio();
    if (levelIdx < LEVELS.length - 1) startLevel(levelIdx + 1);
  });
  ovRevive.addEventListener("click", () => {
    ensureAudio();
    const cost = 50;
    if (coins < cost) return;
    if (sim.revive(state, 4)) {
      coins -= cost;
      saveStore("gate_queue_coins_v1", coins);
      sfxRevive();
      render();
    }
  });
  muteBtn.addEventListener("click", () => {
    muted = !muted;
    muteBtn.textContent = muted ? "Muted" : "Sound On";
    if (!muted) sfxSlide();
  });

  startLevel(0);
})();
