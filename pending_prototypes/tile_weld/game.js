(function () {
  'use strict';

  const Sim = window.TileWeldSim;
  const LEVELS = window.TILE_WELD_LEVELS;

  const COLOR_MAP = {
    R: { bg: '#f43f5e', border: '#fda4af' },
    B: { bg: '#38bdf8', border: '#bae6fd' },
    G: { bg: '#22c55e', border: '#86efac' },
    Y: { bg: '#fbbf24', border: '#fde68a' },
  };

  let state = Sim.createState(LEVELS[0], 0, 100);
  let coins = 100;
  let selectedPieceIdx = 0;
  let hoverCell = null;
  let toastTimer = null;

  const els = {
    levelName: document.getElementById('level-name'),
    levelSub: document.getElementById('level-sub'),
    levelNav: document.getElementById('level-nav'),
    progress: document.getElementById('stat-progress'),
    deck: document.getElementById('stat-deck'),
    coins: document.getElementById('stat-coins'),
    grid: document.getElementById('grid'),
    hand: document.getElementById('hand'),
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

  function pickFirstValidPiece() {
    if (state.hand[selectedPieceIdx]) return;
    selectedPieceIdx = state.hand.findIndex((p) => p !== null);
  }

  function loadLevel(idx) {
    const safeIdx = ((idx % LEVELS.length) + LEVELS.length) % LEVELS.length;
    state = Sim.createState(LEVELS[safeIdx], safeIdx, coins);
    selectedPieceIdx = 0;
    hoverCell = null;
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

  function getPreviewSet() {
    const set = new Set();
    if (!hoverCell || selectedPieceIdx < 0) return { set, valid: false };
    const piece = state.hand[selectedPieceIdx];
    if (!piece) return { set, valid: false };
    const valid = Sim.canPlace(state, selectedPieceIdx, hoverCell[0], hoverCell[1]);
    for (const [dr, dc] of piece.cells) {
      const nr = hoverCell[0] + dr;
      const nc = hoverCell[1] + dc;
      if (nr >= 0 && nr < state.size && nc >= 0 && nc < state.size) {
        set.add(`${nr},${nc}`);
      }
    }
    return { set, valid, color: piece.color };
  }

  function renderGrid() {
    const preview = getPreviewSet();
    els.grid.innerHTML = '';
    els.grid.style.gridTemplateColumns = `repeat(${state.size}, 1fr)`;
    els.grid.style.gridTemplateRows = `repeat(${state.size}, 1fr)`;

    for (let r = 0; r < state.size; r++) {
      for (let c = 0; c < state.size; c++) {
        const cell = document.createElement('button');
        cell.className = 'cell';
        const val = state.grid[r][c];
        const key = `${r},${c}`;

        if (val) {
          cell.classList.add('filled');
          cell.style.background = COLOR_MAP[val].bg;
          cell.style.borderColor = COLOR_MAP[val].border;
        } else if (preview.set.has(key)) {
          cell.classList.add(preview.valid ? 'preview-ok' : 'preview-bad');
          if (preview.valid) cell.style.background = COLOR_MAP[preview.color].bg + '88';
        }

        cell.addEventListener('pointerenter', () => {
          hoverCell = [r, c];
          renderGrid();
        });
        cell.addEventListener('click', () => handleCellTap(r, c));
        els.grid.appendChild(cell);
      }
    }
  }

  function renderHand() {
    els.hand.innerHTML = '';
    state.hand.forEach((piece, idx) => {
      const card = document.createElement('button');
      card.className =
        'hand-card' +
        (idx === selectedPieceIdx && piece ? ' selected' : '') +
        (!piece ? ' empty' : '');
      card.disabled = !piece || state.status !== 'playing';
      card.onclick = () => {
        selectedPieceIdx = idx;
        renderHand();
        renderGrid();
      };

      if (piece) {
        const maxR = Math.max(...piece.cells.map((x) => x[0])) + 1;
        const maxC = Math.max(...piece.cells.map((x) => x[1])) + 1;
        const mini = document.createElement('div');
        mini.className = 'mini-grid';
        mini.style.gridTemplateColumns = `repeat(${maxC}, 16px)`;
        mini.style.gridTemplateRows = `repeat(${maxR}, 16px)`;

        const occupied = new Set(piece.cells.map(([r, c]) => `${r},${c}`));
        for (let r = 0; r < maxR; r++) {
          for (let c = 0; c < maxC; c++) {
            const sq = document.createElement('div');
            sq.className = 'mini-sq';
            if (occupied.has(`${r},${c}`)) {
              sq.style.background = COLOR_MAP[piece.color].bg;
              sq.style.borderRadius = '4px';
            }
            mini.appendChild(sq);
          }
        }
        card.appendChild(mini);
      } else {
        card.textContent = '—';
      }

      els.hand.appendChild(card);
    });
  }

  function handleCellTap(r, c) {
    if (state.status !== 'playing' || selectedPieceIdx < 0) return;
    if (!Sim.canPlace(state, selectedPieceIdx, r, c)) {
      showToast('Won’t fit there', 'bad');
      return;
    }

    const res = Sim.applyMove(state, selectedPieceIdx, r, c);
    if (!res.ok) return;
    state = res.state;
    coins = state.coins;
    hoverCell = null;
    pickFirstValidPiece();

    const clr = state.lastEvents.find((e) => e.type === 'clear');
    if (clr) {
      const label =
        clr.clusters > 0 && clr.lines > 0
          ? `MEGA CLEAR +${clr.count}!`
          : clr.clusters > 0
          ? `WELD BURST +${clr.count}!`
          : `LINE CLEAR +${clr.count}!`;
      showToast(label, 'good');
    }

    render();
    if (state.status === 'won') {
      setTimeout(showWinOverlay, 280);
    } else if (state.status === 'lost') {
      setTimeout(showLoseOverlay, 280);
    }
  }

  function showWinOverlay() {
    els.ovBadge.textContent = 'CLEAR +25 COINS';
    els.ovBadge.className = 'ov-badge win';
    els.ovTitle.textContent = `${LEVELS[state.levelIndex].name} Complete!`;
    els.ovSub.textContent = `Cleared ${state.clears}/${state.targetClears} tiles in ${state.moves} pieces (${state.combos} bursts)!`;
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
    const left = Math.max(0, state.targetClears - state.clears);
    els.ovBadge.textContent = 'NEAR MISS';
    els.ovBadge.className = 'ov-badge lose';
    els.ovTitle.textContent = left <= 4 ? `SO CLOSE — ${left} TILES LEFT!` : 'NO SPACE LEFT!';
    els.ovSub.textContent = 'Blast the center 3×3 block zone (counts toward your goal!) and keep welding.';
    els.ovActions.innerHTML = '';

    const reviveBtn = document.createElement('button');
    reviveBtn.className = 'btn revive';
    const canAfford = coins >= Sim.REVIVE_COST;
    reviveBtn.textContent = canAfford
      ? `Bomb 3×3 & Continue (${Sim.REVIVE_COST} 🪙)`
      : `Need ${Sim.REVIVE_COST} 🪙`;
    reviveBtn.disabled = !canAfford;
    reviveBtn.onclick = () => {
      const r = Sim.applyRevive(state);
      if (r.ok) {
        state = r.state;
        coins = state.coins;
        pickFirstValidPiece();
        hideOverlay();
        showToast('3×3 CLEARED — GO!', 'good');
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
    els.progress.textContent = `${Math.min(state.clears, state.targetClears)}/${state.targetClears}`;
    els.deck.textContent = state.deck.length;
    els.coins.textContent = coins;
    renderLevelNav();
    renderGrid();
    renderHand();
  }

  els.btnReset.addEventListener('click', () => loadLevel(state.levelIndex));

  render();
})();
