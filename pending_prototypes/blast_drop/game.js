(function () {
  'use strict';

  const Sim = window.BlastDropSim;
  const LEVELS = window.BLAST_DROP_LEVELS;

  const TILE_META = {
    R: { cls: 'tile-r', glyph: '●' },
    B: { cls: 'tile-b', glyph: '◆' },
    G: { cls: 'tile-g', glyph: '▲' },
    Y: { cls: 'tile-y', glyph: '★' },
    RH: { cls: 'tile-rocket', glyph: '↔' },
    RV: { cls: 'tile-rocket', glyph: '↕' },
    C1: { cls: 'tile-c1', glyph: '📦' },
    C2: { cls: 'tile-c2', glyph: '🛡️' },
  };

  let coins = 100;
  let state = Sim.createState(LEVELS[0], 0, coins);
  let hoverGroup = new Set();
  let toastTimer = null;

  const els = {
    levelName: document.getElementById('level-name'),
    levelSub: document.getElementById('level-sub'),
    levelNav: document.getElementById('level-nav'),
    moves: document.getElementById('stat-moves'),
    crates: document.getElementById('stat-crates'),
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
    }, 1150);
  }

  function loadLevel(idx) {
    state = Sim.createState(LEVELS[idx], idx, coins);
    hoverGroup.clear();
    els.overlay.classList.remove('open');
    render();
  }

  function handleTap(r, c) {
    if (state.status !== 'playing') return;
    const res = Sim.tapCell(state, r, c);
    if (!res.ok) {
      if (res.reason === 'small') showToast('Need 2+ matching tiles!', 'warn');
      return;
    }
    coins = state.coins;
    if (res.crafted) {
      showToast(res.crafted === 'RH' ? '↔ Row Rocket crafted!' : '↕ Col Rocket crafted!', 'good');
    } else if (state.lastEvent && state.lastEvent.type === 'rocket') {
      showToast('🚀 Rocket cleared ' + state.lastEvent.clearedCount + ' tiles!', 'good');
    } else if (res.crateHits && res.crateHits.length > 0) {
      showToast('💥 Hit ' + res.crateHits.length + ' crate(s)!', 'good');
    }
    hoverGroup.clear();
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
      els.ovBadge.textContent = 'CLEARED';
      els.ovBadge.className = 'ov-badge win';
      els.ovTitle.textContent = state.title + ' Complete!';
      els.ovSub.textContent = 'Score ' + state.score + ' · Earned bonus coins (Balance: ' + state.coins + ')';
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
      const left = state.cratesLeft;
      els.ovTitle.textContent = left === 1 ? 'So Close! 1 Crate Left!' : 'Only ' + left + ' Crates Left!';
      els.ovSub.textContent = state.failReason === 'deadlock'
        ? 'No valid moves left. Drop a Rocket & gain +3 moves!'
        : 'Out of moves right before clearing the board.';

      if (!state.reviveUsed && state.coins >= state.reviveCost) {
        const revBtn = document.createElement('button');
        revBtn.className = 'btn btn-gold';
        revBtn.textContent = state.failReason === 'deadlock'
          ? '🚀 Drop Rocket +3 Moves (50 coins)'
          : '➕ +4 Extra Moves (50 coins)';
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
    els.moves.textContent = state.movesLeft;
    els.moves.style.color = state.movesLeft <= 3 ? '#fb7185' : '#f8fafc';
    els.crates.textContent = state.cratesLeft + '/' + state.totalCrates;
    els.coins.textContent = state.coins;

    els.levelNav.innerHTML = '';
    LEVELS.forEach((_, idx) => {
      const b = document.createElement('button');
      b.className = 'lvl-btn' + (idx === state.levelIndex ? ' active' : '');
      b.textContent = idx + 1;
      b.onclick = () => loadLevel(idx);
      els.levelNav.appendChild(b);
    });

    els.grid.style.gridTemplateColumns = 'repeat(' + state.cols + ', 1fr)';
    els.grid.style.gridTemplateRows = 'repeat(' + state.rows + ', 1fr)';
    els.grid.innerHTML = '';

    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        const val = state.grid[r][c];
        const meta = TILE_META[val] || { cls: 'tile-empty', glyph: '' };
        const btn = document.createElement('button');
        btn.className = 'cell ' + meta.cls;
        if (val === 'C2') {
          btn.innerHTML = meta.glyph + '<span class="hp">2</span>';
        } else if (val === 'C1') {
          btn.innerHTML = meta.glyph + '<span class="hp">1</span>';
        } else {
          btn.textContent = meta.glyph;
        }
        if (Sim.isColor(val)) {
          const g = Sim.getGroup(state.grid, r, c);
          if (g.length >= 4) btn.classList.add('rocket-ready');
          if (hoverGroup.has(r + ',' + c)) btn.classList.add('hi');
          btn.onmouseenter = () => {
            if (g.length >= 2) {
              hoverGroup = new Set(g.map(([gr, gc]) => gr + ',' + gc));
              Array.from(els.grid.children).forEach((el, idx) => {
                const rr = Math.floor(idx / state.cols);
                const cc = idx % state.cols;
                el.classList.toggle('hi', hoverGroup.has(rr + ',' + cc));
              });
            }
          };
          btn.onmouseleave = () => {
            hoverGroup.clear();
            Array.from(els.grid.children).forEach((el) => el.classList.remove('hi'));
          };
        }
        btn.onclick = () => handleTap(r, c);
        els.grid.appendChild(btn);
      }
    }

    renderOverlay();
  }

  els.btnReset.onclick = () => loadLevel(state.levelIndex);
  render();
})();
