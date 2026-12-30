(function () {
  'use strict';

  const Sim = window.PourLockSim;
  const LEVELS = window.POUR_LOCK_LEVELS;

  const COLOR_MAP = {
    R: { bg: '#f43f5e', glow: 'rgba(244,63,94,0.35)', name: 'Coral' },
    B: { bg: '#38bdf8', glow: 'rgba(56,189,248,0.35)', name: 'Sky' },
    G: { bg: '#22c55e', glow: 'rgba(34,197,94,0.35)', name: 'Green' },
    Y: { bg: '#fbbf24', glow: 'rgba(251,191,36,0.35)', name: 'Amber' },
    P: { bg: '#a855f7', glow: 'rgba(168,85,247,0.35)', name: 'Violet' },
  };

  let state = Sim.createState(LEVELS[0], 0, 100);
  let coins = 100;
  let selectedIdx = -1;
  let toastTimer = null;

  const els = {
    levelName: document.getElementById('level-name'),
    levelSub: document.getElementById('level-sub'),
    levelNav: document.getElementById('level-nav'),
    pours: document.getElementById('stat-pours'),
    sealed: document.getElementById('stat-sealed'),
    coins: document.getElementById('stat-coins'),
    tubes: document.getElementById('tubes'),
    toast: document.getElementById('toast'),
    overlay: document.getElementById('overlay'),
    ovBadge: document.getElementById('ov-badge'),
    ovTitle: document.getElementById('ov-title'),
    ovSub: document.getElementById('ov-sub'),
    ovActions: document.getElementById('ov-actions'),
    btnReset: document.getElementById('btn-reset'),
  };

  function showToast(msg, tone) {
    if (toastTimer) clearTimeout(toastTimer);
    els.toast.textContent = msg;
    els.toast.className = 'toast show ' + (tone || '');
    toastTimer = setTimeout(() => {
      els.toast.className = 'toast';
    }, 1150);
  }

  function loadLevel(idx) {
    const safeIdx = ((idx % LEVELS.length) + LEVELS.length) % LEVELS.length;
    state = Sim.createState(LEVELS[safeIdx], safeIdx, coins);
    selectedIdx = -1;
    hideOverlay();
    render();
  }

  function renderLevelNav() {
    els.levelNav.innerHTML = '';
    LEVELS.forEach((_, i) => {
      const btn = document.createElement('button');
      btn.className = 'lvl-btn' + (i === state.levelIndex ? ' active' : '');
      btn.textContent = i + 1;
      btn.onclick = () => loadLevel(i);
      els.levelNav.appendChild(btn);
    });
  }

  function handleTubeTap(idx) {
    if (state.status !== 'playing') return;
    const tube = state.tubes[idx];
    if (tube.lockedBy) {
      showToast(`Complete ${COLOR_MAP[tube.lockedBy].name} to unlock!`, 'bad');
      return;
    }

    if (selectedIdx === -1) {
      if (tube.cells.length === 0 || Sim.isTubeComplete(tube, state.capacity)) return;
      selectedIdx = idx;
      renderTubes();
      return;
    }

    if (selectedIdx === idx) {
      selectedIdx = -1;
      renderTubes();
      return;
    }

    if (!Sim.canPour(state, selectedIdx, idx)) {
      if (tube.cells.length > 0 && !Sim.isTubeComplete(tube, state.capacity)) {
        selectedIdx = idx;
        renderTubes();
      } else {
        showToast('Invalid pour', 'bad');
      }
      return;
    }

    const res = Sim.applyMove(state, selectedIdx, idx);
    selectedIdx = -1;
    if (!res.ok) return;
    state = res.state;
    coins = state.coins;

    const unlocked = state.lastEvents.filter((e) => e.type === 'unlock');
    const completed = state.lastEvents.filter((e) => e.type === 'tube_complete');
    if (unlocked.length > 0) {
      showToast(`SEAL BROKEN! +${unlocked.length} Tube`, 'good');
    } else if (completed.length > 0) {
      showToast(`${COLOR_MAP[completed[0].color].name.toUpperCase()} FULL!`, 'good');
    }

    render();
    if (state.status === 'won') {
      setTimeout(showWinOverlay, 280);
    } else if (state.status === 'lost') {
      setTimeout(showLoseOverlay, 280);
    }
  }

  function renderTubes() {
    els.tubes.innerHTML = '';
    state.tubes.forEach((tube, idx) => {
      const wrap = document.createElement('button');
      const isSelected = selectedIdx === idx;
      const isComplete = Sim.isTubeComplete(tube, state.capacity);
      const isValidTarget = selectedIdx !== -1 && selectedIdx !== idx && Sim.canPour(state, selectedIdx, idx);
      wrap.className =
        'tube' +
        (isSelected ? ' selected' : '') +
        (isComplete ? ' complete' : '') +
        (isValidTarget ? ' valid-target' : '') +
        (tube.lockedBy ? ' locked' : '');
      wrap.onclick = () => handleTubeTap(idx);

      for (let slot = 0; slot < state.capacity; slot++) {
        const layer = document.createElement('div');
        layer.className = 'liquid';
        if (slot < tube.cells.length) {
          const c = tube.cells[slot];
          layer.style.background = COLOR_MAP[c].bg;
          layer.style.boxShadow = 'inset 0 2px 0 rgba(255,255,255,0.28)';
        }
        wrap.appendChild(layer);
      }

      if (tube.lockedBy) {
        const seal = document.createElement('div');
        seal.className = 'wax-seal';
        seal.style.borderColor = COLOR_MAP[tube.lockedBy].bg;
        seal.innerHTML = `<span>🔒</span><small style="color:${COLOR_MAP[tube.lockedBy].bg}">${COLOR_MAP[tube.lockedBy].name}</small>`;
        wrap.appendChild(seal);
      }

      if (isComplete) {
        const cork = document.createElement('div');
        cork.className = 'cork';
        cork.textContent = '✓';
        wrap.appendChild(cork);
      }

      els.tubes.appendChild(wrap);
    });
  }

  function showWinOverlay() {
    els.ovBadge.textContent = 'CLEAR +25 COINS';
    els.ovBadge.className = 'ov-badge win';
    els.ovTitle.textContent = `${LEVELS[state.levelIndex].name} Cleared!`;
    els.ovSub.textContent = `Solved in ${state.movesUsed} pours (${state.movesLeft} left)!`;
    els.ovActions.innerHTML = '';

    const nextBtn = document.createElement('button');
    nextBtn.className = 'btn primary';
    nextBtn.textContent = state.levelIndex < LEVELS.length - 1 ? 'Next Level →' : 'Play Again';
    nextBtn.onclick = () => loadLevel(state.levelIndex + 1);
    els.ovActions.appendChild(nextBtn);

    const retryBtn = document.createElement('button');
    retryBtn.className = 'btn ghost';
    retryBtn.textContent = 'Replay';
    retryBtn.onclick = () => loadLevel(state.levelIndex);
    els.ovActions.appendChild(retryBtn);

    els.overlay.classList.add('show');
  }

  function showLoseOverlay() {
    const inc = Sim.countIncompleteTubes(state);
    const isDeadlock = state.loseReason === 'deadlock';
    els.ovBadge.textContent = isDeadlock ? 'DEADLOCK' : 'NEAR MISS';
    els.ovBadge.className = 'ov-badge lose';
    els.ovTitle.textContent = inc <= 2 ? `SO CLOSE — ${inc} TUBES LEFT!` : 'OUT OF POURS!';
    els.ovSub.textContent = isDeadlock
      ? 'No legal pours left. Spawn an extra empty reserve tube + 3 pours to finish!'
      : 'Grab +4 extra pours to seal the remaining color tubes!';
    els.ovActions.innerHTML = '';

    const reviveBtn = document.createElement('button');
    reviveBtn.className = 'btn revive';
    const canAfford = coins >= Sim.REVIVE_COST;
    reviveBtn.textContent = canAfford
      ? isDeadlock
        ? `+1 Reserve Tube (${Sim.REVIVE_COST} 🪙)`
        : `+4 Extra Pours (${Sim.REVIVE_COST} 🪙)`
      : `Need ${Sim.REVIVE_COST} 🪙`;
    reviveBtn.disabled = !canAfford;
    reviveBtn.onclick = () => {
      const r = Sim.applyRevive(state);
      if (r.ok) {
        state = r.state;
        coins = state.coins;
        hideOverlay();
        showToast(isDeadlock ? '+1 RESERVE TUBE!' : '+4 POURS ADDED!', 'good');
        render();
      }
    };
    els.ovActions.appendChild(reviveBtn);

    const retryBtn = document.createElement('button');
    retryBtn.className = 'btn ghost';
    retryBtn.textContent = 'Retry Level';
    retryBtn.onclick = () => loadLevel(state.levelIndex);
    els.ovActions.appendChild(retryBtn);

    els.overlay.classList.add('show');
  }

  function hideOverlay() {
    els.overlay.classList.remove('show');
  }

  function render() {
    const lv = LEVELS[state.levelIndex];
    els.levelName.textContent = `L${state.levelIndex + 1} · ${lv.name}`;
    els.levelSub.textContent = lv.subtitle;
    els.pours.textContent = state.movesLeft;
    els.pours.style.color = state.movesLeft <= 2 ? '#fb7185' : '#f8fafc';
    els.sealed.textContent = state.tubes.filter((t) => !!t.lockedBy).length;
    els.coins.textContent = coins;
    renderLevelNav();
    renderTubes();
  }

  els.btnReset.addEventListener('click', () => loadLevel(state.levelIndex));

  render();
})();
