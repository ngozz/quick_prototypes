(function () {
  'use strict';

  const Sim = window.CrossFillSim;
  const LEVELS = window.CROSS_FILL_LEVELS;

  let coins = 100;
  let state = Sim.createState(LEVELS[0], 0, coins);
  let toastTimer = null;

  const els = {
    levelName: document.getElementById('level-name'),
    levelSub: document.getElementById('level-sub'),
    levelNav: document.getElementById('level-nav'),
    hearts: document.getElementById('stat-hearts'),
    progress: document.getElementById('stat-progress'),
    coins: document.getElementById('stat-coins'),
    board: document.getElementById('board'),
    btnFill: document.getElementById('mode-fill'),
    btnCross: document.getElementById('mode-cross'),
    btnReset: document.getElementById('btn-reset'),
    toast: document.getElementById('toast'),
    overlay: document.getElementById('overlay'),
    ovBadge: document.getElementById('ov-badge'),
    ovTitle: document.getElementById('ov-title'),
    ovSub: document.getElementById('ov-sub'),
    ovActions: document.getElementById('ov-actions'),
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
    state = Sim.createState(LEVELS[idx], idx, coins);
    els.overlay.classList.remove('open');
    render();
  }

  function handleTap(r, c) {
    if (state.status !== 'playing') return;
    const res = Sim.tapCell(state, r, c);
    if (!res.ok) return;
    coins = state.coins;
    if (state.mode === 'fill') {
      if (res.correct) {
        if (res.autoCrossed > 0) {
          showToast('✨ Line complete! Auto-crossed ' + res.autoCrossed, 'good');
        } else if (res.completedLines && res.completedLines.length > 0) {
          showToast('✓ Line complete!', 'good');
        }
      } else {
        showToast('💔 Wrong tile! -1 Heart', 'warn');
      }
    }
    render();
  }

  function renderOverlay() {
    if (state.status === 'playing') {
      els.overlay.classList.remove('open');
      return;
    }
    els.overlay.classList.add('open');
    els.ovActions.innerHTML = '';

    if (state.status === 'won') {
      els.ovBadge.textContent = 'SOLVED';
      els.ovBadge.className = 'ov-badge win';
      els.ovTitle.textContent = state.patternName + ' Revealed!';
      els.ovSub.textContent = state.autoCrossedTotal + ' auto-crossed tiles · ' + state.hearts + '♥ left (Coins: ' + state.coins + ')';
      if (state.levelIndex < LEVELS.length - 1) {
        const nextBtn = document.createElement('button');
        nextBtn.className = 'btn btn-primary';
        nextBtn.textContent = 'Next Level →';
        nextBtn.onclick = () => loadLevel(state.levelIndex + 1);
        els.ovActions.appendChild(nextBtn);
      }
      const replayBtn = document.createElement('button');
      replayBtn.className = 'btn btn-ghost';
      replayBtn.textContent = 'Replay';
      replayBtn.onclick = () => loadLevel(state.levelIndex);
      els.ovActions.appendChild(replayBtn);
    } else {
      els.ovBadge.textContent = 'NEAR MISS';
      els.ovBadge.className = 'ov-badge loss';
      const left = state.totalTargets - state.filledCount;
      els.ovTitle.textContent = left === 1 ? 'So Close! 1 Tile Left!' : 'Only ' + left + ' Tiles Left!';
      els.ovSub.textContent = 'Out of hearts just before revealing "' + state.patternName + '".';

      if (!state.reviveUsed && state.coins >= state.reviveCost) {
        const revBtn = document.createElement('button');
        revBtn.className = 'btn btn-gold';
        revBtn.textContent = '💖 +2 ♥ & Reveal Hint (50 coins)';
        revBtn.onclick = () => {
          const r = Sim.applyRevive(state);
          if (r.ok) {
            coins = state.coins;
            showToast(state.lastEvent.msg, 'good');
            render();
          }
        };
        els.ovActions.appendChild(revBtn);
      }

      const retryBtn = document.createElement('button');
      retryBtn.className = 'btn btn-ghost';
      retryBtn.textContent = 'Retry Level';
      retryBtn.onclick = () => loadLevel(state.levelIndex);
      els.ovActions.appendChild(retryBtn);
    }
  }

  function render() {
    els.levelName.textContent = state.title;
    els.levelSub.textContent = state.subtitle;
    els.hearts.textContent = '♥'.repeat(state.hearts) + '♡'.repeat(state.maxHearts - state.hearts);
    els.hearts.style.color = state.hearts <= 1 ? '#fb7185' : '#f43f5e';
    els.progress.textContent = state.filledCount + '/' + state.totalTargets;
    els.coins.textContent = state.coins;

    els.btnFill.classList.toggle('active', state.mode === 'fill');
    els.btnCross.classList.toggle('active', state.mode === 'cross');

    els.levelNav.innerHTML = '';
    LEVELS.forEach((_, idx) => {
      const b = document.createElement('button');
      b.className = 'lvl-btn' + (idx === state.levelIndex ? ' active' : '');
      b.textContent = idx + 1;
      b.onclick = () => loadLevel(idx);
      els.levelNav.appendChild(b);
    });

    // Build Nonogram table-grid: (1 + cols) x (1 + rows)
    els.board.style.gridTemplateColumns = '52px repeat(' + state.cols + ', 1fr)';
    els.board.style.gridTemplateRows = '58px repeat(' + state.rows + ', 1fr)';
    els.board.innerHTML = '';

    // Corner cell
    const corner = document.createElement('div');
    corner.className = 'corner';
    corner.textContent = '5×5';
    els.board.appendChild(corner);

    // Top column clues
    for (let c = 0; c < state.cols; c++) {
      const clue = document.createElement('div');
      clue.className = 'clue col-clue' + (state.colDone[c] ? ' done' : '');
      clue.innerHTML = state.colClues[c].map((n) => '<span>' + n + '</span>').join('');
      els.board.appendChild(clue);
    }

    // Rows
    for (let r = 0; r < state.rows; r++) {
      const rClue = document.createElement('div');
      rClue.className = 'clue row-clue' + (state.rowDone[r] ? ' done' : '');
      rClue.textContent = state.rowClues[r].join(' ');
      els.board.appendChild(rClue);

      for (let c = 0; c < state.cols; c++) {
        const val = state.board[r][c];
        const cell = document.createElement('button');
        cell.className = 'cell';
        if (val === 'F') {
          cell.classList.add('filled');
        } else if (val === 'X') {
          cell.classList.add('crossed');
          cell.textContent = '×';
        } else if (val === 'E') {
          cell.classList.add('error');
          cell.textContent = '✕';
        }
        cell.onclick = () => handleTap(r, c);
        els.board.appendChild(cell);
      }
    }

    renderOverlay();
  }

  els.btnFill.onclick = () => { state.mode = 'fill'; render(); };
  els.btnCross.onclick = () => { state.mode = 'cross'; render(); };
  els.btnReset.onclick = () => loadLevel(state.levelIndex);
  render();
})();
