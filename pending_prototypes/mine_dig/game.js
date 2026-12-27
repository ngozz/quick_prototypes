(function() {
  const sim = window.MineDigSim;
  const LEVELS = window.MINE_DIG_LEVELS;

  const NUM_COLORS = {
    1: "#1d4ed8",
    2: "#15803d",
    3: "#b91c1c",
    4: "#6d28d9",
    5: "#9a3412",
    6: "#0f766e",
    7: "#1f2937",
    8: "#4b5563"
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
  const sfxDig = () => tone(240, 0.07, "triangle", 0.08);
  const sfxFlag = () => tone(420, 0.06, "sine", 0.06);
  const sfxGem = () => { tone(660, 0.11, "sine", 0.08); tone(880, 0.14, "sine", 0.07, 0.05); };
  const sfxBoom = () => { tone(130, 0.25, "sawtooth", 0.1); tone(75, 0.35, "square", 0.08, 0.06); };
  const sfxWin = () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.2, "triangle", 0.09, i * 0.07));
  const sfxRevive = () => [440, 554, 659].forEach((f, i) => tone(f, 0.14, "sine", 0.08, i * 0.05));

  function loadStore(key, fallback) {
    try { const r = localStorage.getItem(key); return r ? JSON.parse(r) : fallback; } catch { return fallback; }
  }
  function saveStore(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
  }

  let levelIdx = 0;
  let flagMode = false;
  let coins = loadStore("mine_dig_coins_v1", 150);
  let completed = loadStore("mine_dig_done_v1", []);
  let state = sim.createState(LEVELS[0]);

  const gridEl = document.getElementById("grid");
  const levelStrip = document.getElementById("levelStrip");
  const coinsEl = document.getElementById("coinsVal");
  const gemsEl = document.getElementById("gemsVal");
  const picksEl = document.getElementById("picksVal");
  const minesEl = document.getElementById("minesVal");
  const gemBar = document.getElementById("gemBar");
  const flagBtn = document.getElementById("flagBtn");
  const digBtn = document.getElementById("digBtn");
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

  function buildLevelStrip() {
    levelStrip.innerHTML = "";
    LEVELS.forEach((lv, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "lvl-pill" + (i === levelIdx ? " active" : "") + (completed.includes(lv.id) ? " done" : "");
      b.textContent = completed.includes(lv.id) && i !== levelIdx ? `${lv.id} ✓` : `${lv.id}`;
      b.title = lv.name;
      b.addEventListener("click", () => startLevel(i));
      levelStrip.appendChild(b);
    });
  }

  function startLevel(idx) {
    levelIdx = idx;
    flagMode = false;
    state = sim.createState(LEVELS[idx]);
    overlay.classList.remove("show");
    buildLevelStrip();
    render();
  }

  function handleTileTap(x, y, forceFlag) {
    ensureAudio();
    if (state.status !== "playing") return;
    if (forceFlag || flagMode) {
      const changed = sim.toggleFlag(state, x, y);
      if (changed) sfxFlag();
      render();
      return;
    }
    const res = sim.reveal(state, x, y);
    if (!res.changed) return;
    if (res.event === "mine") {
      sfxBoom();
      boardWrap.classList.remove("shake");
      void boardWrap.offsetWidth;
      boardWrap.classList.add("shake");
    } else if (res.event === "won") {
      sfxWin();
      coins += 30;
      saveStore("mine_dig_coins_v1", coins);
      if (!completed.includes(state.level.id)) {
        completed.push(state.level.id);
        saveStore("mine_dig_done_v1", completed);
      }
      buildLevelStrip();
    } else if (res.event === "gem") {
      sfxGem();
    } else if (res.event === "lost_picks") {
      sfxBoom();
    } else {
      sfxDig();
    }
    render();
  }

  function updateOverlay() {
    if (state.status === "playing") {
      overlay.classList.remove("show");
      return;
    }
    const remaining = Math.max(0, state.level.quota - state.gemsFound);
    const reviveCost = 50;
    ovRevive.style.display = "none";
    ovNext.style.display = "none";

    if (state.status === "won") {
      const isLast = levelIdx === LEVELS.length - 1;
      ovBadge.className = "ov-badge win";
      ovBadge.textContent = "+30 COINS";
      ovTitle.textContent = isLast ? "All Veins Cleared!" : "Quota Hit!";
      ovSub.textContent = isLast
        ? `You finished every shaft with ${state.picksLeft} picks left.`
        : `Cleared with ${state.picksLeft} picks to spare.`;
      ovNext.style.display = isLast ? "none" : "inline-flex";
    } else if (state.status === "lost_mine") {
      ovBadge.className = "ov-badge near";
      ovBadge.textContent = remaining === 1 ? "SO CLOSE — 1 GEM LEFT" : `ONLY ${remaining} GEMS LEFT`;
      ovTitle.textContent = "Mine Detonated!";
      ovSub.textContent = `Defuse this mine, flag it safely, and keep digging your ${remaining} remaining gem${remaining === 1 ? "" : "s"}?`;
      ovRevive.style.display = "inline-flex";
      ovRevive.disabled = coins < reviveCost;
      ovRevive.textContent = coins >= reviveCost
        ? `Defuse & Revive (${reviveCost} Coins)`
        : `Need ${reviveCost} Coins`;
    } else if (state.status === "lost_picks") {
      ovBadge.className = "ov-badge near";
      ovBadge.textContent = remaining === 1 ? "SO CLOSE — 1 GEM LEFT" : `ONLY ${remaining} GEMS LEFT`;
      ovTitle.textContent = "Out of Picks!";
      ovSub.textContent = `You're right there—grab +3 extra picks to hit the quota and save this run!`;
      ovRevive.style.display = "inline-flex";
      ovRevive.disabled = coins < reviveCost;
      ovRevive.textContent = coins >= reviveCost
        ? `+3 Picks & Revive (${reviveCost} Coins)`
        : `Need ${reviveCost} Coins`;
    }
    overlay.classList.add("show");
  }

  function render() {
    coinsEl.textContent = coins;
    gemsEl.textContent = `${state.gemsFound}/${state.level.quota}`;
    picksEl.textContent = state.picksLeft;
    picksEl.className = state.picksLeft <= 3 ? "stat-val danger" : "stat-val";
    minesEl.textContent = Math.max(0, state.level.mines.length - state.flagged.size);
    const pct = Math.min(100, Math.round((state.gemsFound / state.level.quota) * 100));
    gemBar.style.width = `${pct}%`;

    flagBtn.classList.toggle("active", flagMode);
    digBtn.classList.toggle("active", !flagMode);

    gridEl.style.gridTemplateColumns = `repeat(${state.level.w}, 1fr)`;
    gridEl.innerHTML = "";
    for (let y = 0; y < state.level.h; y++) {
      for (let x = 0; x < state.level.w; x++) {
        const k = sim.coordKey(x, y);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "tile";
        const isRev = state.revealed.has(k);
        const isFlag = state.flagged.has(k);
        const isMine = state.board.mines.has(k);
        const isGem = state.board.gems.has(k);
        const isDefused = state.defused.has(k);

        if (isRev) {
          btn.classList.add("open");
          if (isMine && !isDefused) {
            btn.classList.add("boom");
            btn.textContent = "💣";
          } else {
            const count = state.board.counts[k];
            if (isGem) {
              btn.classList.add("gem");
              const gSpan = document.createElement("span");
              gSpan.className = "gem-ico";
              gSpan.textContent = "💎";
              btn.appendChild(gSpan);
              if (count > 0) {
                const nSpan = document.createElement("span");
                nSpan.className = "gem-num";
                nSpan.style.color = NUM_COLORS[count] || "#111";
                nSpan.textContent = String(count);
                btn.appendChild(nSpan);
              }
            } else if (count > 0) {
              btn.style.color = NUM_COLORS[count] || "#111";
              btn.textContent = String(count);
            }
          }
        } else {
          if (isFlag) {
            btn.classList.add("flagged");
            btn.textContent = isDefused ? "🛡" : "🚩";
          } else if (state.status === "lost_mine" && isMine) {
            btn.classList.add("open", "peek-mine");
            btn.textContent = "💣";
          }
        }

        let pressTimer = null;
        let longPressed = false;
        btn.addEventListener("pointerdown", () => {
          longPressed = false;
          pressTimer = setTimeout(() => {
            longPressed = true;
            handleTileTap(x, y, true);
          }, 360);
        });
        btn.addEventListener("pointerup", () => { if (pressTimer) clearTimeout(pressTimer); });
        btn.addEventListener("pointerleave", () => { if (pressTimer) clearTimeout(pressTimer); });
        btn.addEventListener("contextmenu", (e) => {
          e.preventDefault();
          handleTileTap(x, y, true);
        });
        btn.addEventListener("click", () => {
          if (longPressed) return;
          handleTileTap(x, y, false);
        });
        gridEl.appendChild(btn);
      }
    }
    updateOverlay();
  }

  digBtn.addEventListener("click", () => { ensureAudio(); flagMode = false; render(); });
  flagBtn.addEventListener("click", () => { ensureAudio(); flagMode = true; render(); });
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
    if (sim.revive(state, 3)) {
      coins -= cost;
      saveStore("mine_dig_coins_v1", coins);
      sfxRevive();
      render();
    }
  });
  muteBtn.addEventListener("click", () => {
    muted = !muted;
    muteBtn.textContent = muted ? "Muted" : "Sound On";
    if (!muted) sfxFlag();
  });

  startLevel(0);
})();
