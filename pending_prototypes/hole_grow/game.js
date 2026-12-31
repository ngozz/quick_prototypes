(function () {
  'use strict';

  const Sim = window.HoleGrowSim;
  const LEVELS = window.HOLE_GROW_LEVELS;

  const TIER_COLORS = {
    1: { bg: '#38bdf8', text: '#082f49' },
    2: { bg: '#22c55e', text: '#052e16' },
    3: { bg: '#fbbf24', text: '#451a03' },
    4: { bg: '#f43f5e', text: '#fff' },
  };

  let state = Sim.createState(LEVELS[0], 0, 100);
  let coins = 100;
  let toastTimer = null;

  const els = {
    levelName: document.getElementById('level-name'),
    levelSub: document.getElementById('level-sub'),
    levelNav: document.getElementById('level-nav'),
    steps: document.getElementById('stat-steps'),
    size: document.getElementById('stat-size'),
    coins: document.getElementById('stat-coins'),
    xpFill: document.getElementById('xp-fill'),
    xpLabel: document.getElementById('xp-label'),
    grid: document.getElementById('grid'),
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

  function handleMove(dirKey) {
    if (state.status !== 'playing') return;
    const res = Sim.applyStep(state, dirKey);
    if (!res.ok) {
      showToast('Too big! Grow first', 'bad');
      return;
    }
    state = res.state;
    coins = state.coins;

    const grew = state.lastEvents.find((e) => e.type === 'grow');
    const ate = state.lastEvents.find((e) => e.type === 'eat');
    if (grew) {
      showToast(`LEVEL UP → SIZE ${grew.size}!`, 'good');
    } else if (ate) {
      showToast(`GULP! TIER ${ate.tier}`, 'neutral');
    }

    render();
    if (state.status === 'won') {
      setTimeout(showWinOverlay, 260);
    } else if (state.status === 'lost') {
      setTimeout(showLoseOverlay, 260);
    }
  }

  function renderGrid() {
    els.grid.innerHTML = '';
    els.grid.style.gridTemplateColumns = `repeat(${state.cols}, 1fr)`;
    els.grid.style.gridTemplateRows = `repeat(${state.rows}, 1fr)`;

    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        const cell = document.createElement('button');
        cell.className = 'cell';

        const dr = r - state.holeR;
        const dc = c - state.holeC;
        const isAdj = Math.abs(dr) + Math.abs(dc) === 1;
        let dirKey = null;
        if (isAdj) {
          dirKey = dr === -1 ? 'U' : dr === 1 ? 'D' : dc === -1 ? 'L' : 'R';
        }

        const val = state.grid[r][c];
        if (r === state.holeR && c === state.holeC) {
          cell.classList.add('hole-cell');
          const hole = document.createElement('div');
          hole.className = 'hole';
          const scale = 0.62 + Math.min(state.holeSize - 1, 3) * 0.12;
          hole.style.width = `${Math.round(scale * 100)}%`;
          hole.style.height = `${Math.round(scale * 100)}%`;
          hole.textContent = state.holeSize;
          cell.appendChild(hole);
        } else if (val === 'W') {
          cell.classList.add('wall');
          cell.textContent = '▦';
        } else if (typeof val === 'number') {
          const edible = val <= state.holeSize;
          const st = TIER_COLORS[val] || TIER_COLORS[4];
          const item = document.createElement('div');
          item.className = 'item' + (edible ? ' edible' : ' too-big');
          item.style.background = st.bg;
          item.style.color = st.text;
          item.textContent = val;
          cell.appendChild(item);
        }

        if (isAdj && state.status === 'playing') {
          cell.classList.add(Sim.canEnter(state, r, c) ? 'adj-ok' : 'adj-no');
          cell.onclick = () => handleMove(dirKey);
        } else {
          cell.disabled = true;
        }

        els.grid.appendChild(cell);
      }
    }
  }

  function showWinOverlay() {
    els.ovBadge.textContent = 'CLEAR +25 COINS';
    els.ovBadge.className = 'ov-badge win';
    els.ovTitle.textContent = `${LEVELS[state.levelIndex].name} Cleared!`;
    els.ovSub.textContent = `Swallowed everything in ${state.stepsUsed} steps (${state.stepsLeft} left)!`;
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
    const rem = Sim.remainingItems(state);
    els.ovBadge.textContent = 'NEAR MISS';
    els.ovBadge.className = 'ov-badge lose';
    els.ovTitle.textContent = rem === 1 ? 'SO CLOSE — 1 ITEM LEFT!' : `SO CLOSE — ${rem} ITEMS LEFT!`;
    els.ovSub.textContent = `Your hole is Size ${state.holeSize} — grab +4 extra steps to finish the board!`;
    els.ovActions.innerHTML = '';

    const reviveBtn = document.createElement('button');
    reviveBtn.className = 'btn revive';
    const canAfford = coins >= Sim.REVIVE_COST;
    reviveBtn.textContent = canAfford
      ? `+4 Extra Steps (${Sim.REVIVE_COST} 🪙)`
      : `Need ${Sim.REVIVE_COST} 🪙`;
    reviveBtn.disabled = !canAfford;
    reviveBtn.onclick = () => {
      const r = Sim.applyRevive(state);
      if (r.ok) {
        state = r.state;
        coins = state.coins;
        hideOverlay();
        showToast('+4 STEPS ADDED!', 'good');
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
    els.steps.textContent = state.stepsLeft;
    els.steps.style.color = state.stepsLeft <= 3 ? '#fb7185' : '#f8fafc';
    els.size.textContent = `Lv.${state.holeSize}`;
    els.coins.textContent = coins;

    const need = state.growAt[state.holeSize];
    if (need) {
      els.xpFill.style.width = `${Math.min(100, (state.xp / need) * 100)}%`;
      els.xpLabel.textContent = `Growth XP: ${state.xp}/${need} → Size ${state.holeSize + 1}`;
    } else {
      els.xpFill.style.width = '100%';
      els.xpLabel.textContent = 'MAX SIZE — Swallow anything!';
    }

    renderLevelNav();
    renderGrid();
  }

  document.querySelectorAll('.dpad-btn').forEach((b) => {
    b.addEventListener('click', () => handleMove(b.dataset.dir));
  });
  window.addEventListener('keydown', (e) => {
    const map = { ArrowUp: 'U', ArrowDown: 'D', ArrowLeft: 'L', ArrowRight: 'R', w: 'U', s: 'D', a: 'L', d: 'R' };
    if (map[e.key]) handleMove(map[e.key]);
  });
  els.btnReset.addEventListener('click', () => loadLevel(state.levelIndex));

  render();
})();
