/* The rules of light. Used by the game and by tools/check_levels.js, so both always agree.

   Colors are bits: red 1, blue 2, yellow 4. Red + blue = 3 is purple, and so on up to 7, white.
   A lantern shines up, right, down and left. Stone and other lanterns stop light. Flowers let it through. */
(function () {
  const BIT = { R: 1, B: 2, Y: 4 };
  const NEED = { r: 1, b: 2, p: 3, y: 4, o: 5, g: 6, w: 7, m: 0 };
  const DR = [-1, 0, 1, 0], DC = [0, 1, 0, -1];             // up, right, down, left
  const SLASH = [1, 0, 3, 2], BACK = [3, 2, 1, 0];          // where a beam goes after a / or a \ mirror

  // Turns the letters of a level into a board. See levels.js for what each letter means
  function parse(level) {
    const h = level.map.length, w = level.map[0].length, b = { w, h, cells: [], fixed: [], turns: [], flowers: [], tray: [...level.tray].map(c => BIT[c]) };
    level.map.forEach((row, r) => {
      if (row.length !== w) throw Error(level.name + ': row ' + r + ' has the wrong length');
      [...row].forEach((ch, c) => {
        const i = r * w + c;
        let cell = { type: 'free' };
        if (ch === '#') cell = { type: 'stone' };
        else if (ch === '/' || ch === '\\') cell = { type: 'mirror', kind: ch };
        else if (ch === '<' || ch === '>') { cell = { type: 'mirror', kind: ch === '<' ? '/' : '\\', turn: b.turns.length }; b.turns.push(i); }
        else if (ch === '+') cell = { type: 'prism' };
        else if ('123'.includes(ch)) cell = { type: 'glass', color: 1 << (ch - 1) };
        else if (ch in NEED) { cell = { type: 'flower', need: NEED[ch] }; b.flowers.push(i); }
        else if (ch in BIT) { cell = { type: 'fixed', color: BIT[ch] }; b.fixed.push({ i, color: BIT[ch] }); }
        else if (ch !== '.') throw Error(level.name + ': unknown letter ' + ch);
        b.cells.push(cell);
      });
    });
    b.start = b.turns.map(i => b.cells[i].kind);
    return b;
  }

  // lanterns: [{ i, color }], kinds: which way each turning mirror points
  // light[i]: colors reaching a square. arms[i * 4 + d]: colors on the half beam from the middle of a square toward side d
  // buf: arrays from an earlier call to use again, for the checker, which does this millions of times
  const buffers = b => { const n = b.w * b.h; return { light: new Uint8Array(n), arms: new Uint8Array(n * 4), seen: new Uint8Array(n * 4), solid: new Uint8Array(n) }; };
  function trace(b, lanterns, kinds, buf) {
    const { light, arms, seen, solid } = buf || buffers(b);
    if (buf) { light.fill(0); arms.fill(0); seen.fill(0); solid.fill(0); }
    const all = b.fixed.concat(lanterns), stack = [];
    for (const l of all) { solid[l.i] = 1; light[l.i] = l.color; for (let d = 0; d < 4; d++) stack.push(l.i, d, l.color); }
    while (stack.length) {
      const color = stack.pop(), d = stack.pop(), i = stack.pop();
      if (seen[i * 4 + d] & color) continue;
      seen[i * 4 + d] |= color;
      const r = (i / b.w | 0) + DR[d], c = i % b.w + DC[d], j = r * b.w + c;
      arms[i * 4 + d] |= color;
      if (r < 0 || c < 0 || r >= b.h || c >= b.w) continue;
      const cell = b.cells[j];
      if (solid[j] || cell.type === 'stone') continue;
      arms[j * 4 + (d + 2) % 4] |= color;
      if (cell.type === 'glass' && cell.color !== color) continue;
      light[j] |= color;
      if (cell.type === 'mirror') stack.push(j, ((cell.turn === undefined ? cell.kind : kinds[cell.turn]) === '/' ? SLASH : BACK)[d], color);
      else if (cell.type === 'prism') stack.push(j, (d + 1) % 4, color, j, (d + 3) % 4, color);
      else stack.push(j, d, color);
    }
    return { light, arms };
  }

  const solved = (b, light) => b.flowers.every(i => light[i] === b.cells[i].need);

  const api = { BIT, NEED, DR, DC, parse, buffers, trace, solved };
  if (typeof module !== 'undefined') module.exports = api; else window.SIM = api;
})();
