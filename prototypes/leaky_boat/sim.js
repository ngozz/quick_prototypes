/* The rules of Leaky Boat. Used by the game and by tools/check_levels.js, so both always agree.

   A move: nail one patch down. If no hole is left open, the boat is saved.
   Otherwise the open squares let in their water, then cracks count down and the crocodile bites. */
(function () {
  const CORK = 'x', FAST = 3;
  const cells = shape => shape.split('/').flatMap((row, r) => [...row].flatMap((ch, c) => ch === 'x' ? [[r, c]] : []));

  // leak: water per move from an open square. crack: moves until it opens. patch: which patch covers a square, -1 for none
  function start(level) {
    const h = level.map.length, w = level.map[0].length, all = level.map.join('');
    if (all.length !== w * h) throw Error(level.name + ': rows have different lengths');
    return {
      w, h, level, turn: 0, water: 0, next: 0, tray: [0, 1, 2].map(k => level.patches[k] || null), dealt: 3, state: 'play',
      hull: [...all].map(ch => ch !== '#'), leak: [...all].map(ch => ch === 'o' ? 1 : ch === 'O' ? FAST : 0),
      crack: [...all].map(ch => +ch || 0), patch: Array(w * h).fill(-1), count: 0,
    };
  }
  const open = (s, i) => s.leak[i] > 0 && s.patch[i] < 0;
  const flow = s => s.leak.reduce((sum, n, i) => sum + (open(s, i) ? n : 0), 0);
  const nextBite = s => (s.level.bites || []).find(b => b.at > s.turn);
  const shapeIn = (s, slot) => slot === 3 ? CORK : s.tray[slot];

  // The squares a patch would cover with its top left corner at r, c. null if it does not fit or would cover nothing useful
  function spot(s, slot, r, c) {
    const shape = shapeIn(s, slot); if (!shape) return null;
    const at = [];
    for (const [dr, dc] of cells(shape)) {
      const y = r + dr, x = c + dc, i = y * s.w + x;
      if (y < 0 || x < 0 || y >= s.h || x >= s.w || !s.hull[i] || s.patch[i] >= 0) return null;
      at.push(i);
    }
    return at.some(i => s.leak[i] || s.crack[i]) ? at : null;
  }

  // Returns the new state and what happened, and leaves the old one alone so moves can be undone
  function play(s, slot, r, c) {
    const at = spot(s, slot, r, c); if (!at) return null;
    const n = { ...s, tray: [...s.tray], leak: [...s.leak], crack: [...s.crack], patch: [...s.patch], turn: s.turn + 1, count: s.count + 1 }, news = { opened: [], bitten: [], bite: null, added: 0 };
    for (const i of at) n.patch[i] = s.count;
    if (slot < 3) { n.tray[slot] = s.level.patches[s.dealt] || null; n.dealt++; }
    if (!flow(n)) { n.state = 'won'; return { s: n, news }; }
    pass(n, news);
    return { s: n, news };
  }

  // What the sea does after a move: water comes in, then cracks count down, then the crocodile bites
  function pass(n, news) {
    news.added = flow(n); n.water += news.added;
    if (n.water >= n.level.room) { n.state = 'lost'; return; }
    n.crack.forEach((k, i) => { if (k && n.patch[i] < 0 && !(n.crack[i] = k - 1)) { n.leak[i] = FAST; news.opened.push(i); } });
    const bite = (n.level.bites || []).find(b => b.at === n.turn);
    if (bite) {
      news.bite = bite.r * n.w + bite.c;
      const id = n.patch[news.bite];
      if (id >= 0) n.patch.forEach((p, i) => { if (p === id) { n.patch[i] = -1; news.bitten.push(i); if (n.crack[i]) { n.crack[i] = 0; n.leak[i] = FAST; } } });
    }
  }

  // How many more moves the boat floats if nothing else gets fixed, with the cracks and bites that are coming
  function floats(s) {
    const n = { ...s, leak: [...s.leak], crack: [...s.crack], patch: [...s.patch] }; let k = 0;
    while (n.state === 'play' && k < 99) { n.turn++; k++; pass(n, { opened: [], bitten: [] }); }
    return k;
  }

  function moves(s) {
    const out = [];
    for (let slot = 0; slot < 4; slot++) {
      if (slot < 3 && s.tray.indexOf(s.tray[slot]) < slot) continue;       // same patch twice in the tray
      for (let r = 0; r < s.h; r++) for (let c = 0; c < s.w; c++) { const at = spot(s, slot, r, c); if (at) out.push({ slot, r, c, at }); }
    }
    return out;
  }

  const api = { CORK, FAST, cells, start, open, flow, nextBite, shapeIn, spot, play, floats, moves };
  if (typeof module !== 'undefined') module.exports = api; else window.SIM = api;
})();
