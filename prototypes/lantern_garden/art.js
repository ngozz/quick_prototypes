/* Everything that gets drawn. Each piece is drawn around 0, 0 in a square that is 1 wide,
   so the caller moves and scales the canvas first. Colors are the bits from sim.js. */
(function () {
  const RGB = [[120, 140, 135], [255, 78, 70], [70, 138, 255], [180, 104, 255], [255, 210, 58], [255, 142, 44], [72, 214, 112], [255, 246, 228]];
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  const WHITE = [255, 255, 255], DARK = [12, 26, 22];
  const TAU = Math.PI * 2;
  const seeded = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  // A soft round glow for each color, drawn once and then stretched
  const glows = RGB.map(c => {
    const e = document.createElement('canvas'); e.width = e.height = 128;
    const g = e.getContext('2d'), f = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    f.addColorStop(0, css(c, 1)); f.addColorStop(.25, css(c, .5)); f.addColorStop(.6, css(c, .12)); f.addColorStop(1, css(c, 0));
    g.fillStyle = f; g.fillRect(0, 0, 128, 128); return e;
  });
  function glow(g, color, x, y, r, a) { if (a <= .004) return; g.globalAlpha = Math.min(1, a); g.drawImage(glows[color], x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; }

  // Beams, drawn once per color: bright in the middle, soft at the sides. The second set fades out along its length,
  // and is laid over the first where two colors meet, so one melts into the other. Half a square wide, half a square long
  const beamStrip = (c, fades) => {
    const e = document.createElement('canvas'); e.width = 64; e.height = 128;
    const g = e.getContext('2d');
    for (let x = 0; x < 128; x++) {
      const q = Math.abs(x + .5 - 64) / 128, core = Math.min(1, Math.max(0, (.041 - q) / .012)), halo = Math.exp(-((q / .085) ** 2)) * .6 + Math.max(0, 1 - q / .25) ** 2 * .22;
      g.fillStyle = css(mix(c, WHITE, .5 * core + .08), Math.max(core * .96, halo)); g.fillRect(0, x, 64, 1);
    }
    if (fades) { const f = g.createLinearGradient(0, 0, 64, 0); f.addColorStop(.1, '#000'); f.addColorStop(.75, 'transparent'); g.globalCompositeOperation = 'destination-in'; g.fillStyle = f; g.fillRect(0, 0, 64, 128); }
    return e;
  };
  const strips = RGB.map(c => beamStrip(c)), melts = RGB.map(c => beamStrip(c, true));
  function beam(g, x, y, s, d, color, center, a) {
    g.save(); g.translate(x, y); g.rotate((d - 1) * Math.PI / 2); g.globalAlpha = a;
    g.drawImage(strips[color], 0, -s / 2, s / 2, s);
    if (center !== color) g.drawImage(melts[center], 0, -s / 2, s / 2, s);
    g.restore();
  }

  // Each base color also has a shape: red diamond, blue circle, yellow star
  function sign(g, color, r) {
    g.beginPath();
    if (color === 1) { g.moveTo(0, -r * 1.15); g.lineTo(r * .95, 0); g.lineTo(0, r * 1.15); g.lineTo(-r * .95, 0); }
    else if (color === 2) g.arc(0, 0, r * .9, 0, TAU);
    else for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2, q = k % 2 ? r * .52 : r * 1.2; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
    g.closePath();
  }

  // Petals follow the same idea: red pointed, blue round, yellow slim
  function petal(g, color, L) {
    g.beginPath(); g.moveTo(0, 0);
    if (color === 1) { g.quadraticCurveTo(L * .46, -L * .5, 0, -L); g.quadraticCurveTo(-L * .46, -L * .5, 0, 0); }
    else if (color === 2) { g.bezierCurveTo(L * .62, -L * .4, L * .46, -L, 0, -L * .95); g.bezierCurveTo(-L * .46, -L, -L * .62, -L * .4, 0, 0); }
    else { g.bezierCurveTo(L * .24, -L * .4, L * .2, -L, 0, -L); g.bezierCurveTo(-L * .2, -L, -L * .24, -L * .4, 0, 0); }
    g.closePath();
  }

  function leaves(g) {
    g.fillStyle = '#1b4a38';
    for (const a of [.62, 2.5, 4.3]) { g.save(); g.rotate(a); petal(g, 1, .36); g.fill(); g.restore(); }
  }

  // open: 0 bud to 1 full bloom, and a little past 1 while it springs open
  // Flowers have many petals, so every stage of opening is drawn once and kept
  const kept = new Map();
  function flower(g, need, open, turn) {
    const stage = Math.round(Math.min(1.3, open) * 24), key = need * 100 + stage;
    let e = kept.get(key);
    if (!e) { e = document.createElement('canvas'); e.width = e.height = 200; const q = e.getContext('2d'); q.translate(100, 100); q.scale(200, 200); drawFlower(q, need, stage / 24, 0); kept.set(key, e); }
    g.save(); g.rotate(turn); g.drawImage(e, -.5, -.5, 1, 1); g.restore();
  }
  function drawFlower(g, need, open, turn) {
    leaves(g);
    const parts = [1, 2, 4].filter(b => need & b), per = parts.length === 1 ? (need === 4 ? 11 : 6) : parts.length === 2 ? 4 : 3, n = per * parts.length;
    const L = .14 + .2 * open, dull = 1 - Math.min(1, open);
    for (const back of [true, false]) {
      for (let k = 0; k < n; k++) {
        const part = parts[k % parts.length];
        g.save(); g.rotate(k / n * TAU + turn + (back ? Math.PI / n : 0));
        petal(g, part, L * (back ? 1 : .74));
        const c = mix(mix(RGB[need], RGB[part], parts.length > 1 ? .16 : 0), DARK, dull * .3 + (back ? .16 : 0));
        g.fillStyle = css(back ? c : mix(c, WHITE, .16 * open)); g.fill();
        g.lineWidth = .012; g.strokeStyle = css(mix(c, DARK, .5), .8); g.stroke();
        g.restore();
      }
    }
    g.beginPath(); g.arc(0, 0, .03 + .035 * open, 0, TAU); g.fillStyle = need === 4 ? '#8a4b12' : '#ffe9a8'; g.fill();
  }

  // A pale trumpet with a star crease. It folds up when light touches it
  function moonflower(g, open, turn) {
    leaves(g);
    const R = .1 + .21 * open, c = mix([112, 118, 150], [226, 230, 255], open);
    g.save(); g.rotate(turn);
    g.beginPath();
    for (let k = 0; k <= 60; k++) { const a = k / 60 * TAU, q = R * (1 + .09 * Math.cos(a * 5)); g.lineTo(Math.sin(a) * q, -Math.cos(a) * q); }
    g.closePath(); g.fillStyle = css(c); g.fill(); g.lineWidth = .014; g.strokeStyle = 'rgba(40,44,84,.8)'; g.stroke();
    for (let k = 0; k < 5; k++) { g.save(); g.rotate(k / 5 * TAU); petal(g, 1, R * .98); g.fillStyle = css(mix(c, [140, 150, 230], .4)); g.fill(); g.restore(); }
    g.beginPath(); g.arc(0, 0, R * .2, 0, TAU); g.fillStyle = '#4a4f8c'; g.fill();
    g.restore();
  }

  // The marks under a flower: what it wants, what it gets, and what it should not be getting
  function wants(g, need, light) {
    const marks = [1, 2, 4].filter(b => (need | light) & b), gap = .2, r = .066;
    if (!need) marks.unshift(0);
    const x0 = -(marks.length - 1) * gap / 2;
    g.beginPath(); g.roundRect(x0 - .12, -.105, (marks.length - 1) * gap + .24, .21, .105); g.fillStyle = 'rgba(4,10,9,.78)'; g.fill();
    marks.forEach((b, k) => {
      g.save(); g.translate(x0 + k * gap, 0);
      if (!b) { g.beginPath(); g.arc(0, 0, r, .9, 5.1); g.quadraticCurveTo(-.012, 0, Math.cos(.9) * r, Math.sin(.9) * r); g.fillStyle = light ? '#7b80a8' : '#e6e8ff'; g.fill(); }
      else {
        sign(g, b, r); g.lineWidth = .022;
        if (light & b) { g.fillStyle = css(RGB[b]); g.fill(); } else { g.strokeStyle = css(RGB[b], .95); g.stroke(); }
        if (light & b && !(need & b)) { g.beginPath(); g.moveTo(-.085, .085); g.lineTo(.085, -.085); g.lineWidth = .06; g.strokeStyle = '#060d0b'; g.stroke(); g.lineWidth = .028; g.strokeStyle = '#fff'; g.stroke(); }
      }
      g.restore();
    });
  }

  function lantern(g, color, lit = 1) {
    const c = RGB[color], hot = mix(c, WHITE, .5 * lit), rim = mix(c, DARK, .38);
    g.fillStyle = '#2b1d12'; g.beginPath(); g.roundRect(-.1, -.36, .2, .08, .02); g.fill(); g.beginPath(); g.roundRect(-.09, .24, .18, .07, .02); g.fill();
    g.strokeStyle = '#8f6a35'; g.lineWidth = .02; g.beginPath(); g.arc(0, -.375, .045, Math.PI, 0); g.stroke();
    g.strokeStyle = css(rim); g.lineWidth = .022; g.beginPath(); g.moveTo(0, .3); g.lineTo(0, .42); g.moveTo(-.03, .3); g.lineTo(-.035, .39); g.moveTo(.03, .3); g.lineTo(.035, .39); g.stroke();
    const f = g.createRadialGradient(0, -.02, .02, 0, -.02, .32);
    f.addColorStop(0, css(hot)); f.addColorStop(.55, css(mix(c, WHITE, .1 * lit))); f.addColorStop(1, css(rim));
    g.beginPath(); g.ellipse(0, -.02, .29, .275, 0, 0, TAU); g.fillStyle = f; g.fill();
    g.lineWidth = .013; g.strokeStyle = css(mix(c, DARK, .55), .55);
    for (const k of [.1, .2]) { g.beginPath(); g.ellipse(0, -.02, k, .272, 0, 0, TAU); g.stroke(); }
    g.save(); g.translate(0, -.02); sign(g, color, .1); g.fillStyle = 'rgba(22,10,8,.8)'; g.fill(); g.restore();
  }

  // A stone garden lantern: it is part of the garden and does not move
  function stoneLantern(g, color) {
    const c = RGB[color];
    g.fillStyle = '#4d5a58'; g.beginPath(); g.roundRect(-.27, .27, .54, .12, .04); g.fill();
    g.fillStyle = '#66736f'; g.beginPath(); g.roundRect(-.2, .19, .4, .1, .03); g.fill();
    const f = g.createRadialGradient(0, .02, .02, 0, .02, .26); f.addColorStop(0, css(mix(c, WHITE, .5))); f.addColorStop(1, css(c));
    g.fillStyle = f; g.fillRect(-.19, -.15, .38, .35);
    g.fillStyle = '#5a6764'; g.fillRect(-.23, -.16, .06, .36); g.fillRect(.17, -.16, .06, .36);
    g.save(); g.translate(0, .02); sign(g, color, .095); g.fillStyle = 'rgba(22,10,8,.8)'; g.fill(); g.restore();
    g.fillStyle = '#7d8b86'; g.beginPath(); g.moveTo(-.37, -.13); g.quadraticCurveTo(-.16, -.2, -.07, -.37); g.lineTo(.07, -.37); g.quadraticCurveTo(.16, -.2, .37, -.13); g.closePath(); g.fill();
    g.fillStyle = '#95a39d'; g.beginPath(); g.arc(0, -.385, .055, 0, TAU); g.fill();
  }

  // angle: -45 degrees for / and 45 for \
  function mirror(g, angle, turns) {
    if (turns) {
      g.beginPath(); g.arc(0, 0, .41, 0, TAU); g.fillStyle = 'rgba(8,16,14,.45)'; g.fill();
      g.lineWidth = .045; g.strokeStyle = '#8a6426'; g.stroke(); g.lineWidth = .02; g.strokeStyle = '#ffd88a'; g.stroke();
    }
    g.save(); g.rotate(angle);
    g.fillStyle = turns ? '#d9a546' : '#56645f'; g.beginPath(); g.roundRect(-.43, -.085, .86, .17, .07); g.fill();
    const f = g.createLinearGradient(-.36, -.05, .36, .05);
    f.addColorStop(0, '#9fc4cf'); f.addColorStop(.35, '#f4fdff'); f.addColorStop(.5, '#a9cdd8'); f.addColorStop(.7, '#eafaff'); f.addColorStop(1, '#8fb4c0');
    g.fillStyle = f; g.beginPath(); g.roundRect(-.36, -.045, .72, .09, .03); g.fill();
    g.restore();
  }

  function prism(g, t) {
    const R = .34, p = [[0, -R], [R, 0], [0, R], [-R, 0]], tint = ['rgba(214,240,255,.92)', 'rgba(150,196,226,.88)', 'rgba(118,160,200,.88)', 'rgba(184,220,244,.9)'];
    p.forEach((a, k) => { const b = p[(k + 1) % 4]; g.beginPath(); g.moveTo(0, 0); g.lineTo(...a); g.lineTo(...b); g.closePath(); g.fillStyle = tint[k]; g.fill(); });
    g.beginPath(); p.forEach(q => g.lineTo(q[0] * .5, q[1] * .5)); g.closePath(); g.fillStyle = `rgba(255,255,255,${.5 + .15 * Math.sin(t * 1.7)})`; g.fill();
    g.beginPath(); p.forEach(q => g.lineTo(...q)); g.closePath(); g.lineWidth = .02; g.strokeStyle = '#f4fcff'; g.stroke();
  }

  function glass(g, color) {
    const c = RGB[color], R = .33;
    g.beginPath(); g.roundRect(-R - .05, -R - .05, R * 2 + .1, R * 2 + .1, .1); g.fillStyle = '#26302e'; g.fill();
    const q = [[-R, -R], [R, -R], [R, R], [-R, R]];
    q.forEach((a, k) => { const b = q[(k + 1) % 4]; g.beginPath(); g.moveTo(0, 0); g.lineTo(...a); g.lineTo(...b); g.closePath(); g.fillStyle = css(mix(c, k % 2 ? DARK : WHITE, k % 2 ? .28 : .1), .82); g.fill(); g.lineWidth = .03; g.strokeStyle = '#26302e'; g.stroke(); });
    sign(g, color, .15); g.fillStyle = css(mix(c, WHITE, .45)); g.fill(); g.lineWidth = .03; g.strokeStyle = '#26302e'; g.stroke();
  }

  function stone(g, rnd) {
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(0, .1, .45, .38, 0, 0, TAU); g.fill();
    const pts = [], n = 9; for (let k = 0; k < n; k++) { const a = k / n * TAU, q = .4 + rnd() * .06; pts.push([Math.cos(a) * q, Math.sin(a) * q * .94]); }
    const shape = s => { g.beginPath(); for (let k = 0; k < n; k++) { const a = pts[k], b = pts[(k + 1) % n], m = [(a[0] + b[0]) / 2 * s, (a[1] + b[1]) / 2 * s]; k ? g.quadraticCurveTo(a[0] * s, a[1] * s, ...m) : g.moveTo(...m); } g.quadraticCurveTo(pts[0][0] * s, pts[0][1] * s, (pts[0][0] + pts[1][0]) / 2 * s, (pts[0][1] + pts[1][1]) / 2 * s); };
    shape(1.04); g.fillStyle = '#3c4846'; g.fill();
    g.save(); g.translate(-.02, -.05); shape(.88); g.fillStyle = '#55635f'; g.fill(); g.translate(-.04, -.05); shape(.6); g.fillStyle = '#65746f'; g.fill(); g.restore();
    g.fillStyle = '#3c6a4a'; for (let k = 0; k < 7; k++) { g.beginPath(); g.arc(-.26 + rnd() * .5, .12 + rnd() * .2, .03 + rnd() * .055, 0, TAU); g.fill(); }
  }

  // The parts that never change: night ground, plants around the edge, moss squares and stones
  function backdrop(W, H, dpr, board, b, seed) {
    const e = document.createElement('canvas'); e.width = W * dpr; e.height = H * dpr;
    const g = e.getContext('2d'), rnd = seeded(seed * 97 + 5), s = board.s, bw = s * b.w, bh = s * b.h;
    g.scale(dpr, dpr);
    const f = g.createRadialGradient(board.x + bw / 2, board.y + bh / 2, s, board.x + bw / 2, board.y + bh / 2, Math.max(W, H) * .75);
    f.addColorStop(0, '#12241f'); f.addColorStop(.55, '#0b1815'); f.addColorStop(1, '#060d0c');
    g.fillStyle = f; g.fillRect(0, 0, W, H);
    const count = Math.min(900, W * H / 900);
    for (let k = 0; k < count; k++) {                                      // grass and fern leaves, darker farther out
      const x = rnd() * W, y = rnd() * H, out = Math.max(board.x - x, x - board.x - bw, board.y - y, y - board.y - bh) / s;
      if (out < .05) continue;
      const L = s * (.12 + rnd() * .26), tone = mix([30, 66, 50], [11, 26, 22], Math.min(1, out / 2.2 + rnd() * .2));
      g.save(); g.translate(x, y); g.rotate((rnd() - .5) * 1.5); g.fillStyle = css(tone, .75);
      if (rnd() < .3) for (let j = 0; j < 5; j++) for (const d of [-1, 1]) { g.save(); g.translate(0, -L * j * .3); g.rotate(d * 1.05); petal(g, 1, L * (.62 - j * .09)); g.fill(); g.restore(); }
      else { petal(g, 4, L * 1.3); g.fill(); g.rotate(.5); petal(g, 4, L); g.fill(); g.rotate(-1); petal(g, 4, L * .9); g.fill(); }
      g.restore();
    }
    g.fillStyle = 'rgba(3,9,8,.8)'; g.beginPath(); g.roundRect(board.x - s * .1, board.y - s * .1, bw + s * .2, bh + s * .2, s * .24); g.fill();
    b.cells.forEach((cell, i) => {
      g.save(); g.translate(board.x + (i % b.w + .5) * s, board.y + ((i / b.w | 0) + .5) * s); g.scale(s, s);
      const v = rnd();
      g.beginPath(); g.roundRect(-.475, -.475, .95, .95, .13);
      g.fillStyle = css(mix([24, 48, 39], [29, 57, 45], v)); g.fill();
      g.save(); g.clip();
      for (let k = 0; k < 9; k++) { g.fillStyle = css(mix([36, 74, 54], [20, 42, 34], rnd()), .5); g.beginPath(); g.arc(rnd() - .5, rnd() - .5, .03 + rnd() * .09, 0, TAU); g.fill(); }
      if (cell.type === 'flower') { g.fillStyle = 'rgba(28,20,15,.8)'; g.beginPath(); g.ellipse(0, -.05, .4, .37, 0, 0, TAU); g.fill(); }
      g.restore();
      if (cell.type === 'stone') stone(g, rnd);
      g.restore();
    });
    return e;
  }

  window.ART = { RGB, mix, css, WHITE, TAU, seeded, glow, beam, sign, petal, flower, moonflower, wants, lantern, stoneLantern, mirror, prism, glass, backdrop };
})();
