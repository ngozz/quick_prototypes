(function () {
  'use strict';

  const Sim = window.SlidePairSim;
  const LEVELS = window.SLIDE_PAIR_LEVELS;

  const SYM_MAP = {
    A: { glyph: '★', bg: '#f43f5e', text: '#fff' },
    B: { glyph: '◆', bg: '#38bdf8', text: '#082f49' },
    C: { glyph: '▲', bg: '#22c55e', text: '#052e16' },
    D: { glyph: '●', bg: '#fbbf24', text: '#451a03' },
    E: { glyph: '♥', bg: '#a855f7', text: '#fff' },
  };

  let state = Sim.createState(LEVELS[0], 0, 100);
  let coins = 100;
  let selected = null;
  let toastTimer = null;

  const els = {
    levelName: document.getElementById('level-name'),
    levelSub: document.getElementById('level-sub'),
    levelNav: document.getElementById('level-nav'),
    moves: document.getElementById('stat-moves'),
    pairs: document.getElementById('stat-pairs'),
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
    selected = null;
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

  function handleCellTap(r, c) {
    if (state.status !== 'playing') return;
    const val = state.grid[r][c];
    if (val === 'W') return;

    if (!selected) {
      if (Sim.isTile(val)) {
        selected = [r, c];
        renderGrid();
      }
      return;
    }

    const [sr, sc] = selected;
    if (sr === r && sc === c) {
      selected = null;
      renderGrid();
      return;
    }

    if (Sim.canPair(state, sr, sc, r, c)) {
      const res = Sim.applyPair(state, sr, sc, r, c);
      selected = null;
      if (res.ok) {
        state = res.state;
        coins = state.coins;
        showToast('PAIR MATCH!', 'good');
        render();
        if (state.status === 'won') setTimeout(showWinOverlay, 260);
        else if (state.status === 'lost') setTimeout(showLoseOverlay, 260);
      }
      return;
    }

    if (val === null && Sim.canSlide(state, sr, sc, r, c)) {
      const res = Sim.applySlide(state, sr, sc, r, c);
      selected = null;
      if (res.ok) {
        state = res.state;
        coins = state.coins;
        render();
        if (state.status === 'lost') setTimeout(showLoseOverlay, 260);
      }
      return;
    }

    if (Sim.isTile(val)) {
      selected = [r, c];
      renderGrid();
    } else {
      showToast('Lane blocked', 'bad');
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
        const val = state.grid[r][c];
        const isSel = selected && selected[0] === r && selected[1] === c;
        const canP = selected && Sim.canPair(state, selected[0], selected[1], r, c);
        const canS = selected && val === null && Sim.canSlide(state, selected[0], selected[1], r, c);

        if (val === 'W') {
          cell.classList.add('wall');
          cell.textContent = '▦';
          cell.disabled = true;
        } else if (Sim.isTile(val)) {
          const st = SYM_MAP[val];
          const tile = document.createElement('div');
          tile.className = 'tile' + (isSel ? ' selected' : '') + (canP ? ' pair-ready' : '');
          tile.style.background = st.bg;
          tile.style.color = st.text;
          tile.textContent = st.glyph;
          cell.appendChild(tile);
          cell.onclick = () => handleCellTap(r, c);
        } else {
          if (canS) cell.classList.add('slide-ok');
          cell.onclick = () => handleCellTap(r, c);
        }

        els.grid.appendChild(cell);
      }
    }
  }

  function showWinOverlay() {
    els.ovBadge.textContent = 'CLEAR +25 COINS';
    els.ovBadge.className = 'ov-badge win';
    els.ovTitle.textContent = `${LEVELS[state.levelIndex].name} Cleared!`;
    els.ovSub.textContent = `Cleared in ${state.movesUsed} moves (${state.movesLeft} left)!`;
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
    const pairsLeft = Math.ceil(Sim.remainingTiles(state) / 2);
    els.ovBadge.textContent = 'NEAR MISS';
    els.ovBadge.className = 'ov-badge lose';
    els.ovTitle.textContent = pairsLeft === 1 ? 'SO CLOSE — 1 PAIR LEFT!' : `SO CLOSE — ${pairsLeft} PAIRS LEFT!`;
    els.ovSub.textContent = 'Grab +4 extra moves and auto-clear one pair to finish the hall!';
    els.ovActions.innerHTML = '';

    const reviveBtn = document.createElement('button');
    reviveBtn.className = 'btn revive';
    const canAfford = coins >= Sim.REVIVE_COST;
    reviveBtn.textContent = canAfford
      ? `+4 Moves & Auto-Pair (${Sim.REVIVE_COST} 🪙)`
      : `Need ${Sim.REVIVE_COST} 🪙`;
    reviveBtn.disabled = !canAfford;
    reviveBtn.onclick = () => {
      const r = Sim.applyRevive(state);
      if (r.ok) {
        state = r.state;
        coins = state.coins;
        hideOverlay();
        showToast('+4 MOVES & PAIR CLEARED!', 'good');
        render();
        if (state.status === 'won') setTimeout(showWinOverlay, 260);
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
    els.moves.textContent = state.movesLeft;
    els.moves.style.color = state.movesLeft <= 2 ? '#fb7185' : '#f8fafc';
    els.pairs.textContent = Math.ceil(Sim.remainingTiles(state) / 2);
    els.coins.textContent = coins;
    renderLevelNav();
    renderGrid();
  }

  els.btnReset.addEventListener('click', () => loadLevel(state.levelIndex));

  render();
})();
