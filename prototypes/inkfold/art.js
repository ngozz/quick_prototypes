/* Paper and ink. Sheets are painted once per change and then only moved around, so folding stays smooth. */
(function () {
  const COLOR = { 1: [240, 182, 78], 2: [84, 140, 255], 3: [70, 208, 150] };
  const FRONT = '#2b2939', BACK = '#3a374c';
  const make = (w, h = w) => { const e = document.createElement('canvas'); e.width = Math.max(1, Math.round(w)); e.height = Math.max(1, Math.round(h)); return e; };

  // Soft random bumps for paper grain and ragged ink edges
  const M = 128, grain = (() => {
    let s = 9; const rnd = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const out = new Float32Array(M * M);
    for (const [step, amp] of [[32, .4], [16, .3], [8, .2], [4, .1]]) {
      const g = M / step, v = Array.from({ length: g * g }, rnd);
      for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) {
        const gx = x / step, gy = y / step, x0 = gx | 0, y0 = gy | 0, k = t => t * t * (3 - 2 * t), fx = k(gx - x0), fy = k(gy - y0), at = (a, b) => v[(b % g) * g + a % g];
        out[y * M + x] += amp * ((at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy);
      }
    }
    return out;
  })();

  const fleck = Float32Array.from({ length: M * M }, (_, k) => { const v = Math.sin(k * 12.9898 + (k / M | 0) * 78.233) * 43758.5453; return v - Math.floor(v); });

  // Every inked cell is a round drop. Drops that sit side by side run together, drops that only meet at a corner do not
  function ink(n, cells, dry, px) {
    const W = n * px, e = make(W), g = e.getContext('2d'), img = g.createImageData(W, W), D = img.data;
    const F = new Float32Array(W * W), C = [new Float32Array(W * W), new Float32Array(W * W), new Float32Array(W * W)], S = new Float32Array(W * W);
    cells.forEach((v, i) => {
      if (!v) return;
      const cx = (i % n + .5) * px, cy = ((i / n | 0) + .5) * px, x0 = Math.max(0, cx - px | 0), x1 = Math.min(W, cx + px | 0), y0 = Math.max(0, cy - px | 0), y1 = Math.min(W, cy + px | 0), P = C[v - 1];
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const q = 1 - ((x + .5 - cx) ** 2 + (y + .5 - cy) ** 2) / (px * px); if (q <= 0) continue;
        const f = q * q, k = y * W + x; F[k] += f; P[k] += f * f * f; if (dry[i]) S[k] += f * f * f;
      }
    });
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const k = y * W + x, z = grain[(y * 80 / px & 127) * M + (x * 80 / px & 127)] - .5, f = F[k] + z * .16, a = Math.min(1, Math.max(0, (f - .655) / .05)); if (!a) continue;
      const w = C[0][k] + C[1][k] + C[2][k] || 1, d = Math.min(1, S[k] / w), o = k * 4;
      const slope = ((F[k - 1] || 0) - (F[k + 1] || 0) + (F[k - W] || 0) - (F[k + W] || 0)) * px * .11;          // lit from the top left, like something wet
      const edge = 1 - Math.min(1, Math.max(0, (f - .68) / .2)), wet = 1 - d;
      const pool = Math.min(1, Math.max(0, (F[k] - 1) / 1.6));                                                    // deeper where drops run together
      const shade = 1.02 - .34 * edge * edge * wet - .1 * pool * wet - slope * .07 * wet - d * .52 + z * (.2 + d * .2), shine = wet * Math.min(1, Math.max(0, -slope - .3) * 2) * 46;
      for (let c = 0; c < 3; c++) { const col = (C[0][k] * COLOR[1][c] + C[1][k] * COLOR[2][c] + C[2][k] * COLOR[3][c]) / w; D[o + c] = col * shade + shine; }
      D[o + 3] = 255 * a * (1 - .6 * d * Math.min(1, Math.max(0, (z - .07) / .06)));
    }
    g.putImageData(img, 0, 0); return e;
  }

  // A drop that has not landed yet: round, with a pale rim, so it can't be taken for ink. Red with a cross if it would be too much
  function ghost(g, x, y, s, drop, beat) {
    const r = s * (.31 + .025 * beat), line = Math.max(2, s * .045);
    g.beginPath(); g.arc(x, y, r, 0, 7);
    if (drop.bad) {
      g.fillStyle = 'rgba(74,18,20,.94)'; g.fill(); g.lineWidth = line; g.strokeStyle = '#ff7a62'; g.stroke();
      const q = r * .42; g.lineCap = 'round'; g.lineWidth = line * 1.3; g.beginPath(); g.moveTo(x - q, y - q); g.lineTo(x + q, y + q); g.moveTo(x + q, y - q); g.lineTo(x - q, y + q); g.stroke(); g.lineCap = 'butt'; return;
    }
    if (drop.isNew) { g.fillStyle = `rgba(${COLOR[drop.ink].join()},.82)`; g.fill(); }
    g.lineWidth = line; g.strokeStyle = '#fff6df'; g.stroke();
    if (drop.isNew && drop.ink > 1) { g.beginPath(); g.arc(x, y, s * (drop.ink === 2 ? .07 : .12), 0, 7); g.fillStyle = g.strokeStyle = 'rgba(8,10,24,.7)'; g.lineWidth = s * .05; drop.ink === 2 ? g.fill() : g.stroke(); }
  }

  // Blue drops carry a dot and green ones a ring, for anyone who can't tell the colors apart
  function marks(g, n, cells, s) {
    cells.forEach((v, i) => {
      if (v < 2) return; const x = (i % n + .5) * s, y = ((i / n | 0) + .5) * s;
      g.beginPath(); g.arc(x, y, s * (v === 2 ? .07 : .12), 0, 7); g.fillStyle = g.strokeStyle = 'rgba(8,10,24,.5)'; g.lineWidth = s * .05; v === 2 ? g.fill() : g.stroke();
    });
  }
  const blank = new Map();                                      // clean paper is the same every time, so it is kept
  function paper(g, W, color) {
    const k = W + color; let e = blank.get(k);
    if (!e) { if (blank.size > 8) blank.clear(); e = make(W); texture(e.getContext('2d'), W, color); blank.set(k, e); }
    g.drawImage(e, 0, 0);
  }
  function texture(g, W, color) {
    g.fillStyle = color; g.fillRect(0, 0, W, W);
    const t = make(M), q = t.getContext('2d'), im = q.createImageData(M, M);
    for (let k = 0; k < M * M; k++) { const v = grain[k] > .5 ? 255 : 0; im.data[k * 4] = im.data[k * 4 + 1] = im.data[k * 4 + 2] = v; im.data[k * 4 + 3] = Math.abs(grain[k] - .5) * 7 + fleck[k] * 11; }
    q.putImageData(im, 0, 0); g.fillStyle = g.createPattern(t, 'repeat'); g.fillRect(0, 0, W, W);
  }
  function wax(g, x, y, s) {
    const f = g.createRadialGradient(x - s * .1, y - s * .12, s * .03, x, y, s * .34);
    f.addColorStop(0, '#f1e4d6'); f.addColorStop(.35, '#b9a9a8'); f.addColorStop(1, '#7c7083');
    g.beginPath(); for (let k = 0; k <= 40; k++) { const a = k / 40 * Math.PI * 2, r = s * (.3 + .022 * Math.sin(a * 5 + 1) + .012 * Math.sin(a * 9)); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    g.closePath(); g.fillStyle = f; g.fill(); g.lineWidth = s * .025; g.strokeStyle = 'rgba(12,10,20,.6)'; g.stroke();
  }

  const fine = u => Math.min(46, Math.max(14, Math.round(u)));   // ink is painted a little smaller and scaled up, which softens its edge

  // Both faces of a sheet, and the ink alone. size is in real pixels. guide: also show the picture to make, as a pale stain
  function sheet(s, state, size, guide) {
    const front = make(size), back = make(size), W = front.width, u = W / s.n, only = ink(s.n, state.ink, state.dry, fine(u));
    let g = front.getContext('2d'); paper(g, W, FRONT);
    g.strokeStyle = 'rgba(214,206,240,.13)'; g.lineWidth = Math.max(1, u * .014); g.beginPath();
    for (let k = 1; k < s.n; k++) { g.moveTo(k * u, 0); g.lineTo(k * u, W); g.moveTo(0, k * u); g.lineTo(W, k * u); } g.stroke();
    g.imageSmoothingQuality = 'high';
    if (guide) { g.globalAlpha = .2; g.drawImage(ink(s.n, s.goal, s.goal.map(() => false), fine(u)), 0, 0, W, W); g.globalAlpha = .45; marks(g, s.n, s.goal, u); g.globalAlpha = 1; }
    g.drawImage(only, 0, 0, W, W); marks(g, s.n, state.ink, u);
    s.wax.forEach((w, i) => { if (w) wax(g, (i % s.n + .5) * u, ((i / s.n | 0) + .5) * u, u); });
    g = back.getContext('2d'); paper(g, W, BACK); g.globalAlpha = .42; g.drawImage(only, 0, 0, W, W);
    return { front, back, only, W };
  }

  /* Draws a sheet folded along a crease. The middle of the sheet is at 0, 0 and it is `size` wide.
     nx, ny, o: the crease, as a direction and a distance from the middle. The part beyond it turns by `angle`,
     from 0, flat, to PI, folded over. Turning paper is cut into strips so that it bends and comes nearer */
  function half(g, size, nx, ny, o, far) {                      // clips to one side of the crease
    const R = size * 2, tx = -ny, ty = nx, d = far ? R : -R; g.beginPath();
    g.moveTo(nx * o + tx * R, ny * o + ty * R); g.lineTo(nx * o - tx * R, ny * o - ty * R); g.lineTo(nx * (o + d) - tx * R, ny * (o + d) - ty * R); g.lineTo(nx * (o + d) + tx * R, ny * (o + d) + ty * R); g.closePath(); g.clip();
  }
  const put = (g, img, size) => g.drawImage(img, -size / 2, -size / 2, size, size);
  function still(g, art, size, nx, ny, o) { g.save(); half(g, size, nx, ny, o, false); put(g, art.front, size); g.restore(); }
  function flap(g, art, size, nx, ny, o, angle) {
    const reach = (Math.abs(nx) + Math.abs(ny)) * size / 2 - o; if (reach <= .5) return;
    const flat = angle > Math.PI - .001 || angle < .001, N = flat ? 1 : 16, dd = reach / N, turn = Math.atan2(ny, nx);
    let u = o, h = 0;
    for (let k = 0; k < N; k++) {
      const a = Math.min(Math.PI, Math.max(0, angle + (flat ? 0 : Math.sin(angle) * .55 * (k / (N - 1) - .5)))), u2 = u + Math.cos(a) * dd, h2 = h + Math.sin(a) * dd;
      const p = 1 + h / (size * 5), p2 = 1 + h2 / (size * 5), U = u * p, U2 = u2 * p2, sx = (U2 - U) / dd, s0 = o + k * dd;
      g.save(); g.rotate(turn); g.translate(U - s0 * sx, 0); g.scale(sx || .001, (p + p2) / 2);
      const lap = N > 1 && k < N - 1 ? .6 / Math.max(.15, Math.abs(sx)) : 0;
      g.beginPath(); g.rect(s0, -size, dd + lap, size * 2); g.clip(); g.rotate(-turn);
      put(g, a < Math.PI / 2 ? art.front : art.back, size);
      const dark = Math.sin(a) * .34; if (dark > .01) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = `rgba(6,4,14,${dark})`; g.fillRect(-size / 2, -size / 2, size, size); }
      g.restore(); u = u2; h = h2;
    }
  }
  function shape(g, size, nx, ny, o, spread) {                  // the outline of the folded part, for its shadow
    g.save(); g.translate(nx * o, ny * o); const t = Math.atan2(ny, nx); g.rotate(t); g.scale(-spread, 1); g.rotate(-t); g.translate(-nx * o, -ny * o);
    half(g, size, nx, ny, o, true); g.fillRect(-size / 2, -size / 2, size, size); g.restore();
  }
  window.ART = { COLOR, ink, fine, sheet, still, flap, shape, half, make, wax, ghost };
})();
