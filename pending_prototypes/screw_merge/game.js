(function () {
  'use strict';

  const Sim = window.ScrewMergeSim;
  const LEVELS = window.SCREW_MERGE_LEVELS;

  const VAL_COLORS = {
    1: { bg: '#38bdf8', text: '#082f49', ring: '#bae6fd' },
    2: { bg: '#fbbf24', text: '#451a03', ring: '#fde68a' },
    4: { bg: '#f97316', text: '#431407', ring: '#fed7aa' },
    8: { bg: '#f43f5e', text: '#4c0519', ring: '#fecdd3' },
    16: { bg: '#a855f7', text: '#2e1065', ring: '#e9d5ff' },
    32: { bg: '#10b981', text: '#022c22', ring: '#a7f3d0' },
  };

  let state = Sim.createState(LEVELS[0], 0, 100);
  let coins = 100;
  let hoveredCol = -1;
  let toastTimer = null;

  const els = {
    levelName: document.getElementById('level-name'),
    levelSub: document.getElementById('level-sub'),
    levelNav: document.getElementById('level-nav'),
    boltsLeft: document.getElementById('stat-bolts'),
    merges: document.getElementById('stat-merges'),
    coins: document.getElementById('stat-coins'),
    board: document.getElementById('board'),
    rails: document.getElementById('rails'),
    toast: document.getElementById('toast'),
    overlay: document.getElementById('overlay'),
    ovTitle: document.getElementById('ov-title'),
    ovSub: document.getElementById('ov-sub'),
    ovBadge: document.getElementById('ov-badge'),
    ovActions: document.getElementById('ov-actions'),
    btnReset: document.getElementById('btn-reset'),
  };

  function showToast(msg, tone) {
    if (toastTimer) clearTimeout(toastTimer);
    els.toast.textContent = msg;
    els.toast.className = 'toast show ' + (tone || '');
    toastTimer = setTimeout(() => {
      els.toast.className = 'toast';
    }, 1200);
  }

  function loadLevel(idx) {
    const safeIdx = ((idx % LEVELS.length) + LEVELS.length) % LEVELS.length;
    state = Sim.createState(LEVELS[safeIdx], safeIdx, coins);
    hoveredCol = -1;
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

  function getValStyle(val) {
    return VAL_COLORS[val] || { bg: '#ec4899', text: '#fff', ring: '#fbcfe8' };
  }

  function renderBoard() {
    const active = Sim.getActiveBoltMap(state);
    els.board.innerHTML = '';

    for (let c = 0; c < state.cols; c++) {
      const lane = document.createElement('div');
      lane.className = 'col-guide' + (hoveredCol === c ? ' active' : '');
      lane.style.left = `${(c / state.cols) * 100}%`;
      lane.style.width = `${100 / state.cols}%`;
      els.board.appendChild(lane);
    }

    const sortedPlates = state.plates
      .filter((p) => !p.removed)
      .sort((a, b) => a.layer - b.layer);

    for (const p of sortedPlates) {
      const rem = p.bolts.filter((b) => !b.removed);
      if (rem.length === 0) continue;
      const minC = Math.min(...rem.map((b) => b.col));
      const maxC = Math.max(...rem.map((b) => b.col));
      const minR = Math.min(...rem.map((b) => b.row));
      const maxR = Math.max(...rem.map((b) => b.row));

      const frame = document.createElement('div');
      frame.className = `plate-frame layer-${p.layer}`;
      frame.style.left = `calc(${minC * 25}% + 5px)`;
      frame.style.width = `calc(${(maxC - minC + 1) * 25}% - 10px)`;
      frame.style.top = `calc(${minR * 33.33}% + 6px)`;
      frame.style.height = `calc(${(maxR - minR + 1) * 33.33}% - 12px)`;
      frame.style.borderColor = p.color;
      frame.style.background = `${p.color}22`;
      els.board.appendChild(frame);
    }

    for (const p of sortedPlates) {
      for (const b of p.bolts) {
        if (b.removed) continue;
        const isActive = active.has(b.id);
        const mergesNow = isActive && Sim.canBoltMergeInCol(state, b.col, b.val);
        const railFull = state.rails[b.col].length >= state.maxHeight;
        const danger = isActive && railFull && !mergesNow;

        const btn = document.createElement('button');
        btn.className =
          'bolt' +
          (isActive ? ' active' : ' locked') +
          (mergesNow ? ' merge-ready' : '') +
          (danger ? ' danger' : '') +
          ` layer-${p.layer}`;

        const st = getValStyle(b.val);
        btn.style.left = `calc(${b.col * 25 + 12.5}%)`;
        btn.style.top = `calc(${b.row * 33.33 + 16.66}%)`;
        btn.style.background = st.bg;
        btn.style.color = st.text;
        btn.style.boxShadow = isActive
          ? `0 0 0 3px ${p.color}, 0 6px 14px rgba(0,0,0,0.45)`
          : `0 0 0 2px #475569`;
        btn.textContent = b.val;
        btn.disabled = !isActive || state.status !== 'playing';

        if (mergesNow) {
          const badge = document.createElement('span');
          badge.className = 'merge-badge';
          badge.textContent = '×2';
          btn.appendChild(badge);
        }

        btn.addEventListener('pointerenter', () => {
          hoveredCol = b.col;
          updateColHighlights();
        });
        btn.addEventListener('pointerleave', () => {
          hoveredCol = -1;
          updateColHighlights();
        });
        btn.addEventListener('click', () => handleBoltTap(b.id));

        els.board.appendChild(btn);
      }
    }
  }

  function updateColHighlights() {
    const guides = els.board.querySelectorAll('.col-guide');
    guides.forEach((g, idx) => {
      g.classList.toggle('active', idx === hoveredCol);
    });
  }

  function renderRails() {
    els.rails.innerHTML = '';
    for (let c = 0; c < state.cols; c++) {
      const colEl = document.createElement('div');
      const rail = state.rails[c];
      const isOverflow = state.status === 'lost' && state.loseInfo && state.loseInfo.col === c;
      const isFull = rail.length >= state.maxHeight;
      colEl.className = 'rail-col' + (isFull ? ' full' : '') + (isOverflow ? ' overflow' : '');

      const limit = document.createElement('div');
      limit.className = 'rail-limit';
      colEl.appendChild(limit);

      for (let i = 0; i < state.maxHeight; i++) {
        const slot = document.createElement('div');
        slot.className = 'rail-slot';
        if (i < rail.length) {
          const v = rail[i];
          const st = getValStyle(v);
          slot.classList.add('filled');
          slot.style.background = st.bg;
          slot.style.color = st.text;
          slot.textContent = v;
        }
        colEl.appendChild(slot);
      }

      if (rail.length > state.maxHeight) {
        const extra = document.createElement('div');
        const v = rail[rail.length - 1];
        const st = getValStyle(v);
        extra.className = 'rail-slot filled over-slot';
        extra.style.background = st.bg;
        extra.style.color = st.text;
        extra.textContent = v;
        colEl.appendChild(extra);
      }

      els.rails.appendChild(colEl);
    }
  }

  function handleBoltTap(boltId) {
    const res = Sim.applyMove(state, boltId);
    if (!res.ok) return;
    state = res.state;
    coins = state.coins;

    const merges = state.lastEvents.filter((e) => e.type === 'merge');
    const cleared = state.lastEvents.filter((e) => e.type === 'plate_clear');
    if (merges.length > 0) {
      const top = merges[merges.length - 1];
      showToast(merges.length > 1 ? `CHAIN ×${merges.length}! → ${top.val}` : `MERGED → ${top.val}`, 'good');
    } else if (cleared.length > 0) {
      showToast('PLATE DROPPED!', 'good');
    } else if (state.status === 'lost') {
      showToast('RAIL OVERFLOW!', 'bad');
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
    els.ovTitle.textContent = `${LEVELS[state.levelIndex].name} Cleared!`;
    els.ovSub.textContent = `${state.merges} merges • Peak bolt ${state.maxVal} • ${state.moves} pulls`;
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
    const rem = info.remainingBolts || 0;
    els.ovBadge.textContent = 'NEAR MISS';
    els.ovBadge.className = 'ov-badge lose';
    els.ovTitle.textContent = rem === 1 ? 'SO CLOSE — 1 BOLT LEFT!' : `SO CLOSE — ${rem} BOLTS LEFT!`;
    els.ovSub.textContent = info.mergePairVal
      ? `Column ${info.col + 1} overflowed with a ${info.mergePairVal}+${info.mergePairVal} merge waiting! Clear top bolts to keep going.`
      : `Column ${info.col + 1} overflowed at the red line. Sweep top bolts to continue!`;

    els.ovActions.innerHTML = '';

    const reviveBtn = document.createElement('button');
    reviveBtn.className = 'btn revive';
    const canAfford = coins >= Sim.REVIVE_COST;
    reviveBtn.textContent = canAfford
      ? `Sweep Rails & Continue (${Sim.REVIVE_COST} 🪙)`
      : `Need ${Sim.REVIVE_COST} 🪙`;
    reviveBtn.disabled = !canAfford;
    reviveBtn.onclick = () => {
      const r = Sim.applyRevive(state);
      if (r.ok) {
        state = r.state;
        coins = state.coins;
        hideOverlay();
        showToast('RAILS SWEPT — GO!', 'good');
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
    els.boltsLeft.textContent = Sim.remainingBolts(state);
    els.merges.textContent = state.merges;
    els.coins.textContent = coins;
    renderLevelNav();
    renderBoard();
    renderRails();
  }

  els.btnReset.addEventListener('click', () => loadLevel(state.levelIndex));

  render();
})();
