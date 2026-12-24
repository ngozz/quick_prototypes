/* The rules of folding. Used by the game and by tools/check_levels.js, so both always agree.

   A sheet is a square of cells. Folding presses the two sides of a crease together, and wet ink prints
   both ways onto the cell it touches. Then the sheet opens again. Ink never goes away, so too much ink can't be fixed.
   Inks are bits: gold 1, blue 2, both together 3, green. */
(function () {
  const INK = { g: 1, b: 2, x: 3 };

  // Turns the letters of a level into a sheet. See levels.js for what each letter means
  function parse(level) {
    const n = level.sheet.length, ink = [], dry = [], wax = [], goal = [];
    for (const map of [level.sheet, level.goal || level.sheet]) if (map.length !== n || map.some(r => r.length !== n)) throw Error('sheet and goal must be squares of the same size');
    for (const ch of level.sheet.join('')) {
      const low = ch.toLowerCase();
      if (ch !== '.' && ch !== 'o' && !INK[low]) throw Error('unknown letter ' + ch);
      ink.push(INK[low] || 0); dry.push(ch !== low); wax.push(ch === 'o');
    }
    for (const ch of (level.goal || level.sheet).join('')) goal.push(INK[ch] || 0);
    return { n, wax, goal, folds: level.folds, corners: !!level.corners, start: { ink, dry } };
  }

  // Creases. v: up and down, h: side to side, a: like /, d: like \. at: where it is, counted in cells
  function creases(n, corners) {
    const list = [];
    for (let k = 1; k < n; k++) list.push({ type: 'v', at: k }, { type: 'h', at: k });
    if (corners) { for (let k = 1; k < 2 * n - 2; k++) list.push({ type: 'a', at: k }); for (let k = 2 - n; k <= n - 2; k++) list.push({ type: 'd', at: k }); }
    return list;
  }
  function across(n, { type, at }, i) {                       // the cell that i touches when folded, or -1 for off the sheet
    let r = i / n | 0, c = i % n;
    if (type === 'v') c = 2 * at - 1 - c; else if (type === 'h') r = 2 * at - 1 - r;
    else if (type === 'a') [r, c] = [at - c, at - r]; else [r, c] = [c + at, r - at];
    return r < 0 || c < 0 || r >= n || c >= n ? -1 : r * n + c;
  }
  function fold(s, state, crease) {
    const ink = state.ink.slice(), dry = state.dry.slice();
    for (let i = 0; i < ink.length; i++) {
      const j = across(s.n, crease, i);
      if (j < 0 || j === i || !state.ink[j] || state.dry[j] || s.wax[i]) continue;
      ink[i] |= state.ink[j]; dry[i] = false;                  // fresh ink makes dry ink wet again
    }
    return { ink, dry };
  }
  // What a fold would change, cell by cell: the ink it would leave, and if that ink is outside the picture
  function preview(s, state, crease) {
    const next = fold(s, state, crease), drops = [];
    next.ink.forEach((v, i) => { if (v !== state.ink[i] || next.dry[i] !== state.dry[i]) drops.push({ i, ink: v, isNew: v !== state.ink[i], bad: (v & ~s.goal[i]) !== 0 }); });
    return drops;
  }
  const key = st => st.ink.map((v, i) => v ? v + (st.dry[i] ? 4 : 0) : 0).join('');
  const won = (s, st) => st.ink.every((v, i) => v === s.goal[i]);
  const spilled = (s, st) => st.ink.some((v, i) => v & ~s.goal[i]);

  // Every way to finish from here in at most `left` folds, as lists of creases. Folds that change nothing are skipped
  function solve(s, state, left, limit = Infinity) {
    const list = creases(s.n, s.corners), out = [], dead = new Set();
    const go = (st, left, path) => {
      if (won(s, st)) { out.push(path); return true; }
      if (!left) return false;
      const k = key(st) + left; if (dead.has(k)) return false;
      let any = false;
      for (const c of list) {
        const next = fold(s, st, c);
        if (spilled(s, next) || key(next) === key(st)) continue;
        if (go(next, left - 1, [...path, c])) any = true;
        if (out.length >= limit) return true;
      }
      if (!any) dead.add(k);
      return any;
    };
    go(state, left, []);
    return out;
  }
  const api = { INK, parse, creases, across, fold, preview, key, won, spilled, solve };
  if (typeof module !== 'undefined') module.exports = api; else window.SIM = api;
})();
