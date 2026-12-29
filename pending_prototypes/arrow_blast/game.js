(function () {
  'use strict';

  const Sim = window.ArrowBlastSim;
  const LEVELS = window.ARROW_BLAST_LEVELS;

  const COLOR_MAP = {
    R: { bg: '#f43f5e', soft: 'rgba(244,63,94,0.22)', text: '#fff', name: 'Coral' },
    B: { bg: '#38bdf8', soft: 'rgba(56,189,248,0.22)', text: '#082f49', name: 'Sky' },
    G: { bg: '#22c55e', soft: 'rgba(34,197,94,0.22)', text: '#052e16', name: 'Emerald' },
    Y: { bg: '#fbbf24', soft: 'rgba(251,191,36,0.22)', text: '#451a03', name: 'Amber' },
    P: { bg: '#a855f7', soft: 'rgba(168,85,247,0.22)', text: '#fff', name: 'Violet' },
  };

  let state = Sim.createState(LEVELS[0], 0, 100);
  let coins = 100;
  let toastTimer = null;
  let flashCell = null;

  const els = {
    levelName: document.getElementById('level-name'),
    levelSub: document.getElementById('level-sub'),
    levelNav: document.getElementById('level-nav'),
    hearts: document.getElementById('stat-hearts'),
    targets: document.getElementById('stat-targets'),
    coins: document.getElementById('stat-coins'),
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
    }, 1100);
  }

  function loadLevel(idx) {
    const safeIdx = ((idx % LEVELS.length) + LEVELS.length) % LEVELS.length;
    state = Sim.createState(LEVELS[safeIdx], safeIdx, coins);
    flashCell = null;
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

  function renderGrid() {
    els.grid.innerHTML = '';
    els.grid.style.gridTemplateColumns = `repeat(${state.cols}, 1fr)`;
    els.grid.style.gridTemplateRows = `repeat(${state.rows}, 1fr)`;

    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        const cell = document.createElement('div');
        cell.className = 'cell';
        if (flashCell && flashCell.r === r && flashCell.c === c) {
          cell.classList.add('bonk');
        }

        const ent = Sim.findEntityAt(state, r, c);
        if (ent && ent.kind === 'target') {
          const t = ent.entity;
          const col = COLOR_MAP[t.color] || COLOR_MAP.R;
          const box = document.createElement('div');
          box.className = 'target';
          box.style.background = col.bg;
          box.style.boxShadow = `inset 0 -4px 0 rgba(0,0,0,0.22), 0 0 12px ${col.soft}`;
          box.innerHTML = '<span class="target-gem">◆</span>';
          box.style.color = col.text;
          cell.appendChild(box);
        } else if (ent && ent.kind === 'arrow') {
          const a = ent.entity;
          const col = COLOR_MAP[a.color] || COLOR_MAP.R;
          const tr = Sim.traceArrow(state, a.id);
          const btn = document.createElement('button');
          btn.className = 'arrow' + (tr.clear ? ' clear' : ' blocked');
          btn.style.background = col.bg;
          btn.style.color = col.text;
          btn.textContent = Sim.DIRS[a.dir].glyph;
          btn.disabled = state.status !== 'playing';
          if (tr.clear && tr.hitTargets.length > 0) {
            const dot = document.createElement('span');
            dot.className = 'hit-dot';
            dot.textContent = tr.hitTargets.length;
            btn.appendChild(dot);
          }
          btn.addEventListener('click', () => handleArrowTap(a.id));
          cell.appendChild(btn);
        }

        els.grid.appendChild(cell);
      }
    }
  }

  function handleArrowTap(arrowId) {
    const res = Sim.applyMove(state, arrowId);
    if (!res.ok) return;
    state = res.state;
    coins = state.coins;

    if (res.blocked) {
      const evt = state.lastEvents.find((e) => e.type === 'blocked');
      flashCell = evt ? { r: evt.blockerR, c: evt.blockerC } : null;
      showToast('BLOCKED! -1 ♥', 'bad');
      setTimeout(() => { flashCell = null; renderGrid(); }, 420);
    } else {
      const hits = state.lastEvents.filter((e) => e.type === 'target_hit').length;
      if (hits > 0) {
        showToast(hits > 1 ? `PIERCED ×${hits}!` : 'SHATTERED!', 'good');
      } else {
        showToast('ESCAPED!', 'neutral');
      }
    }

    render();
    if (state.status === 'won') {
      setTimeout(showWinOverlay, 260);
    } else if (state.status === 'lost') {
      setTimeout(showLoseOverlay, 260);
    }
  }

  function showWinOverlay() {
    els.ovBadge.textContent = 'CLEAR +25 COINS';
    els.ovBadge.className = 'ov-badge win';
    els.ovTitle.textContent = `${LEVELS[state.levelIndex].name} Breached!`;
    els.ovSub.textContent = `Cleared in ${state.moves} shots with ${state.hearts} ♥ remaining.`;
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
    const info = state.loseInfo || {};
    const remT = info.remainingTargets || 0;
    const remA = info.remainingArrows || 0;
    els.ovBadge.textContent = 'NEAR MISS';
    els.ovBadge.className = 'ov-badge lose';
    els.ovTitle.textContent =
      remT === 1 ? 'SO CLOSE — 1 TARGET LEFT!' : `SO CLOSE — ${remT} TARGETS LEFT!`;
    els.ovSub.textContent = `Out of hearts with ${remA} arrow${remA === 1 ? '' : 's'} left. Restore 2 ♥ & shatter the blocker that stopped you!`;
    els.ovActions.innerHTML = '';

    const reviveBtn = document.createElement('button');
    reviveBtn.className = 'btn revive';
    const canAfford = coins >= Sim.REVIVE_COST;
    reviveBtn.textContent = canAfford
      ? `+2 ♥ & Clear Blocker (${Sim.REVIVE_COST} 🪙)`
      : `Need ${Sim.REVIVE_COST} 🪙`;
    reviveBtn.disabled = !canAfford;
    reviveBtn.onclick = () => {
      const r = Sim.applyRevive(state);
      if (r.ok) {
        state = r.state;
        coins = state.coins;
        hideOverlay();
        showToast('BLOCKER CLEARED +2 ♥', 'good');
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
    els.hearts.textContent = '♥'.repeat(state.hearts) + '♡'.repeat(Math.max(0, state.maxHearts - state.hearts));
    els.targets.textContent = Sim.remainingTargets(state);
    els.coins.textContent = coins;
    renderLevelNav();
    renderGrid();
  }

  els.btnReset.addEventListener('click', () => loadLevel(state.levelIndex));

  render();
})();
