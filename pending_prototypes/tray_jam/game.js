(function() {
  const sim = window.TrayJamSim;
  const LEVELS = window.TRAY_JAM_LEVELS;

  const COLORS = {
    R: { bg: "#ef4444", dark: "#b91c1c", light: "#fee2e2", label: "Coral" },
    T: { bg: "#0d9488", dark: "#0f766e", light: "#ccfbf1", label: "Teal" },
    A: { bg: "#f59e0b", dark: "#b45309", light: "#fef3c7", label: "Amber" },
    V: { bg: "#8b5cf6", dark: "#6d28d9", light: "#ede9fe", label: "Violet" }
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
  const sfxLaunch = () => tone(380, 0.08, "triangle", 0.08);
  const sfxBlock = () => tone(135, 0.09, "square", 0.05);
  const sfxMatch = () => { tone(523, 0.11, "sine", 0.09); tone(659, 0.12, "sine", 0.08, 0.05); tone(784, 0.16, "triangle", 0.08, 0.1); };
  const sfxWin = () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.2, "triangle", 0.09, i * 0.07));
  const sfxFail = () => { tone(240, 0.18, "sawtooth", 0.06); tone(180, 0.26, "sawtooth", 0.05, 0.1); };
  const sfxRevive = () => [440, 554, 659].forEach((f, i) => tone(f, 0.14, "sine", 0.08, i * 0.05));

  function loadStore(k, f) { try { const r = localStorage.getItem(k); return r ? JSON.parse(r) : f; } catch { return f; } }
  function saveStore(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }

  let levelIdx = 0;
  let coins = loadStore("tray_jam_coins_v1", 150);
  let done = loadStore("tray_jam_done_v1", []);
  let state = sim.createState(LEVELS[0]);
  let history = [];

  const boardEl = document.getElementById("board");
  const trayEl = document.getElementById("tray");
  const levelStrip = document.getElementById("levelStrip");
  const leftVal = document.getElementById("leftVal");
  const clearedVal = document.getElementById("clearedVal");
  const coinsVal = document.getElementById("coinsVal");
  const trayLabel = document.getElementById("trayLabel");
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
    history = [];
    overlay.classList.remove("show");
    buildStrip();
    render();
  }

  function onTapCrate(id) {
    ensureAudio();
    if (state.status !== "playing") return;
    const prev = sim.cloneState(state);
    const res = sim.tapCrate(state, id);
    if (!res.ok && res.event === "blocked") {
      sfxBlock();
      const el = boardEl.querySelector(`[data-id="${id}"]`);
      if (el) {
        el.classList.remove("nudge");
        void el.offsetWidth;
        el.classList.add("nudge");
      }
      return;
    }
    history.push(prev);
    if (res.event === "won") {
      sfxWin();
      coins += 35;
      saveStore("tray_jam_coins_v1", coins);
      if (!done.includes(state.level.id)) {
        done.push(state.level.id);
        saveStore("tray_jam_done_v1", done);
      }
      buildStrip();
    } else if (res.event === "lost_tray") {
      sfxFail();
      boardWrap.classList.remove("shake");
      void boardWrap.offsetWidth;
      boardWrap.classList.add("shake");
    } else if (res.event === "match") {
      sfxMatch();
    } else if (res.event === "launch") {
      sfxLaunch();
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
      ovTitle.textContent = isLast ? "All Docks Cleared!" : "Dock Cleared!";
      ovSub.textContent = isLast
        ? "Every single crate matched cleanly."
        : `Cleared in ${state.moves} launches. Next yard is waiting!`;
      ovNext.style.display = isLast ? "none" : "inline-flex";
    } else if (state.status === "lost_tray") {
      const pair = sim.bestPairColor(state);
      const cost = 50;
      ovBadge.className = "ov-badge near";
      if (pair && pair.n === 2) {
        ovBadge.textContent = `SO CLOSE — 2 ${COLORS[pair.color].label.toUpperCase()} IN TRAY!`;
      } else {
        ovBadge.textContent = `TRAY FULL — ${state.crates.length} LEFT`;
      }
      ovTitle.textContent = "Tray Overflow!";
      ovSub.textContent = "Unlock +1 extra tray slot right now to complete your match and keep this run alive.";
      ovRevive.style.display = "inline-flex";
      ovRevive.disabled = coins < cost;
      ovRevive.textContent = coins >= cost ? `+1 Tray Slot (${cost} Coins)` : `Need ${cost} Coins`;
    }
    overlay.classList.add("show");
  }

  function render() {
    leftVal.textContent = state.crates.length;
    clearedVal.textContent = `${state.clearedCount}/${state.totalCrates}`;
    coinsVal.textContent = coins;
    trayLabel.textContent = `Match Tray (${state.tray.length}/${state.trayCap})`;
    undoBtn.disabled = history.length === 0 || state.status === "won";

    const W = state.level.w;
    const H = state.level.h;
    const gap = 6;
    boardEl.style.aspectRatio = `${W} / ${H}`;
    boardEl.innerHTML = "";

    const bgGrid = document.createElement("div");
    bgGrid.className = "bg-grid";
    bgGrid.style.gridTemplateColumns = `repeat(${W}, 1fr)`;
    bgGrid.style.gridTemplateRows = `repeat(${H}, 1fr)`;
    bgGrid.style.gap = `${gap}px`;
    const wallSet = new Set((state.level.walls || []).map(p => `${p[0]},${p[1]}`));
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const cell = document.createElement("div");
        cell.className = wallSet.has(`${x},${y}`) ? "bg-cell wall" : "bg-cell";
        bgGrid.appendChild(cell);
      }
    }
    boardEl.appendChild(bgGrid);

    const cellW = 100 / W;
    const cellH = 100 / H;
    for (const c of state.crates) {
      const col = COLORS[c.color];
      const freeDir = sim.canExit(state, c);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.dataset.id = String(c.id);
      btn.className = "crate" + (freeDir ? " free" : " blocked");
      const wSpan = c.dir === "h" ? c.len : 1;
      const hSpan = c.dir === "v" ? c.len : 1;
      btn.style.left = `calc(${c.x * cellW}% + 3px)`;
      btn.style.top = `calc(${c.y * cellH}% + 3px)`;
      btn.style.width = `calc(${wSpan * cellW}% - 6px)`;
      btn.style.height = `calc(${hSpan * cellH}% - 6px)`;
      btn.style.background = col.bg;
      btn.style.borderColor = col.dark;
      btn.style.boxShadow = `inset 0 -4px 0 ${col.dark}`;

      const arrow = c.dir === "h" ? "↔" : "↕";
      btn.innerHTML = `<span class="arrow">${arrow}</span>`;
      btn.title = freeDir ? `Tap to send ${col.label} crate to tray` : `Blocked — clear a path first`;
      btn.addEventListener("click", () => onTapCrate(c.id));
      boardEl.appendChild(btn);
    }

    trayEl.innerHTML = "";
    trayEl.style.gridTemplateColumns = `repeat(${state.trayCap}, 1fr)`;
    for (let i = 0; i < state.trayCap; i++) {
      const slot = document.createElement("div");
      const colKey = state.tray[i];
      if (colKey) {
        const col = COLORS[colKey];
        slot.className = "tray-slot filled";
        slot.style.background = col.bg;
        slot.style.borderColor = col.dark;
        slot.textContent = colKey;
      } else {
        slot.className = "tray-slot";
      }
      trayEl.appendChild(slot);
    }

    updateOverlay();
  }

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
    if (sim.revive(state)) {
      coins -= cost;
      saveStore("tray_jam_coins_v1", coins);
      sfxRevive();
      render();
    }
  });
  muteBtn.addEventListener("click", () => {
    muted = !muted;
    muteBtn.textContent = muted ? "Muted" : "Sound On";
    if (!muted) sfxLaunch();
  });

  startLevel(0);
})();
