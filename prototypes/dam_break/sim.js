/* Lava Break: the rules, with no graphics. game.js draws what happens here and tools/check_levels.js plays it in Node.

   The world is a side view cut into square tiles. Lava is a crowd of particles that push each other apart
   ("double density relaxation", Clavet 2005) and drag each other along, so it flows thickly, fills rooms and rests on walls.
   Cracked walls give way when enough lava leans on them, which is what makes one hole turn into an eruption. */
(function (root) {
'use strict';
const CFG = {
  TILE: .5, G: 17, H: .36,               // tile size, gravity, how far a particle feels others
  RHO: 3, K: 520, KN: 1150, THICK: .055,  // rest density, the two pressures, how much particles drag each other along
  SPACE: .172, VMAX: 11,                 // how close particles start, top speed
  BOMB: 1.05, KEG: 1.95,                 // reach of a thrown bomb and of a powder keg
  FLY: .3, TOUCH: .1, BURN: .75,                     // seconds a bomb is in the air, seconds in lava that kill a monster, seconds it burns before it is gone
};
const SOLID = { '#': 1, b: 1, c: 1, g: 1 }, MAX = 2600, TL = CFG.TILE;

function make(L, seed = 1, on = () => {}) {
  let sd = seed * 7919 + 13; const R = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296;
  const rows = L.map, H = rows.length, W = rows[0].length, S = { L, on, R, rr: (a, b) => a + R() * (b - a), t: 0, W, H, w: W * TL, h: H * TL, map: [], bombs: L.m, used: 0, n: 0,
    x: new Float32Array(MAX), y: new Float32Array(MAX), px: new Float32Array(MAX), py: new Float32Array(MAX), vx: new Float32Array(MAX), vy: new Float32Array(MAX), calm: new Float32Array(MAX), heat: new Float32Array(MAX).fill(.3), seed: new Float32Array(MAX), guys: [], rocks: [], kegs: [], groups: [], group: new Int16Array(W * H).fill(-1), throws: [], late: [], left: 0, still: 0, fast: 0, last: false };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {                        // j counts up from the ground
    const ch = rows[H - 1 - j][i], x = (i + .5) * TL, y = (j + .5) * TL; S.map.push(SOLID[ch] || ch === '/' || ch === '\\' ? ch : '');
    if (ch === 'n') { S.guys.push({ x, y: y + .1, vx: 0, vy: 0, r: .36, st: 'alive', touch: 0, near: 0, kind: S.guys.length % 3, a: S.rr(-.5, .5), ph: R() * 9, id: S.guys.length }); S.left++; }
    if (ch === 'o') S.rocks.push({ x: x + TL / 2, y: y + TL / 2, vx: 0, vy: 0, r: .62, turn: 0, hot: 0 });
    if (ch === 'm') S.kegs.push({ x, y: y + .12, r: .37, lit: 0, gone: false, vx: 0, vy: 0 });
  }
  const q = CFG.SPACE; for (let y = q / 2, k = 0; y < S.h; y += q * .9, k++) for (let x = q / 2 + (k % 2) * q / 2; x < S.w; x += q) { const c = rows[H - 1 - Math.floor(y / TL)][Math.floor(x / TL)]; if (c === '~' && S.n < MAX) { S.x[S.n] = x + S.rr(-.01, .01); S.y[S.n] = y; S.seed[S.n] = R(); S.n++; } }
  S.total = S.n;
  // cracked walls and glass break as one piece
  for (let c = 0; c < W * H; c++) if ((S.map[c] === 'c' || S.map[c] === 'g') && S.group[c] < 0) { const g = { id: S.groups.length, kind: S.map[c], tiles: [], load: 0, dmg: 0, gone: false, near: 0 }, todo = [c]; S.group[c] = g.id;
    while (todo.length) { const k = todo.pop(); g.tiles.push(k); for (const d of [k % W ? k - 1 : -1, k % W < W - 1 ? k + 1 : -1, k - W, k + W]) if (d >= 0 && d < W * H && S.map[d] === g.kind && S.group[d] < 0) { S.group[d] = g.id; todo.push(d); } } S.groups.push(g); }
  for (const g of S.groups) { let c = 0; for (const k of area(S, g, 2, true)) if (!SOLID[S.map[k]]) c++; g.need = g.kind === 'g' ? 1e9 : c / 2 * 11 * .42; }      // glass does not mind pressure, only knocks
  sense(S);
  const cs = CFG.H; S.gw = Math.ceil(S.w / cs) + 2; S.gh = Math.ceil(S.h / cs) + 8; S.start = new Int32Array(S.gw * S.gh + 1); S.sorted = new Int32Array(MAX); S.cellOf = new Int32Array(MAX); S.near = new Int32Array(256); S.nq = new Float32Array(256);
  S.on = () => {}; for (let k = 0; k < 90; k++) { flow(S, 1 / 120); things(S, 1 / 120); } S.on = on; S.vx.fill(0); S.vy.fill(0); return S;      // let the lava settle before anyone sees it
}
/* The tiles within n steps of a cracked wall. through: also behind other walls */
function area(S, g, n, through) {
  const W = S.W, H = S.H; if (through) { const set = new Set(); for (const k of g.tiles) for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) { const i = k % W + a, j = Math.floor(k / W) + b; if (i >= 0 && j >= 0 && i < W && j < H) set.add(j * W + i); } return set; }
  let edge = g.tiles; const seen = new Set(edge), out = new Set(); for (let s = 0; s < n; s++) { const next = []; for (const k of edge) for (const d of [k % W ? k - 1 : -1, k % W < W - 1 ? k + 1 : -1, k - W, k + W]) if (d >= 0 && d < W * H && !seen.has(d)) { seen.add(d); if (!SOLID[S.map[d]]) { out.add(d); next.push(d); } } edge = next; } return out;
}
/* Work out which cracked walls feel the lava in which tile. Again after every break, as lava finds new ways */
function sense(S) { S.feel = new Array(S.W * S.H).fill(null); for (const g of S.groups) if (!g.gone && g.kind === 'c') for (const k of area(S, g, 2)) (S.feel[k] ||= []).push(g); S.changed = false; }
const tileAt = (S, x, y) => { const i = Math.floor(x / TL), j = Math.floor(y / TL); return i < 0 || i >= S.W ? '#' : j < 0 || j >= S.H ? '' : S.map[j * S.W + i]; };
const hard = (S, x, y) => SOLID[tileAt(S, x, y)] === 1;

/* ---------- breaking ---------- */
function breakTile(S, k, vx = 0, vy = 0) {
  const t = S.map[k]; if (t !== 'b' && t !== 'c' && t !== 'g') return false; const g = S.group[k] >= 0 ? S.groups[S.group[k]] : null;
  S.changed = true; const one = c => { S.map[c] = ''; S.on('tile', c, t, vx, vy); }; if (!g) one(k); else if (!g.gone) { g.gone = true; g.tiles.forEach(one); S.on('burst', g); } S.still = 0; return true;
}
function blast(S, x, y, r, pow, hurt) {
  let hit = 0; const n = Math.ceil(r / TL) + 1, ci = Math.floor(x / TL), cj = Math.floor(y / TL);
  for (let j = cj - n; j <= cj + n; j++) for (let i = ci - n; i <= ci + n; i++) if (i >= 0 && j >= 0 && i < S.W && j < S.H) { const dx = (i + .5) * TL - x, dy = (j + .5) * TL - y, d = Math.hypot(dx, dy); if (d < r && breakTile(S, j * S.W + i, dx / (d || 1) * pow * .6, dy / (d || 1) * pow * .6)) hit++; }
  const push = (b, k) => { const dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy) || .01, f = Math.max(0, 1 - d / (r * 1.6)) * pow * k; b.vx += dx / d * f; b.vy += dy / d * f + f * .3; return d; };
  for (let i = 0; i < S.n; i++) { const dx = S.x[i] - x, dy = S.y[i] - y, d2 = dx * dx + dy * dy; if (d2 < r * r * 2.5) { const d = Math.sqrt(d2) || .01, f = (1 - d / (r * 1.6)) * pow; S.vx[i] += dx / d * f; S.vy[i] += dy / d * f; } }
  for (const b of S.rocks) push(b, .5); for (const g of S.guys) if (g.st !== 'gone') { const d = push(g, .6); if (hurt && d < r + .2) out(S, g); }
  for (const f of S.kegs) if (!f.gone && !f.lit && Math.hypot(f.x - x, f.y - y) < r + .3) f.lit = S.t - .3; return hit;
}
const breakable = (S, x, y) => { let best = null, bd = .75; for (let j = Math.floor(y / TL) - 2; j <= Math.floor(y / TL) + 2; j++) for (let i = Math.floor(x / TL) - 2; i <= Math.floor(x / TL) + 2; i++) if (i >= 0 && j >= 0 && i < S.W && j < S.H && 'bcg'.includes(S.map[j * S.W + i] || '-')) { const d = Math.hypot((i + .5) * TL - x, (j + .5) * TL - y); if (d < bd) { bd = d; best = { x: (i + .5) * TL, y: (j + .5) * TL }; } } return best; };
function throwAt(S, x, y, extra) { if (S.bombs < 1) return false; S.bombs--; S.used++; S.throws.push({ x, y, t: CFG.FLY, ...extra }); S.still = 0; return true; }
function out(S, g) { if (g.st !== 'alive') return; g.st = 'dead'; g.t0 = S.t; S.left--; S.still = 0; S.on('out', g); }

/* ---------- lava ---------- */
function flow(S, dt) {
  const { x, y, px, py, vx, vy } = S, cs = CFG.H, h2 = cs * cs, gw = S.gw, gh = S.gh, dt2 = dt * dt, r = .055; let n = S.n;
  for (let i = 0; i < n; i++) { vy[i] -= CFG.G * dt; const s = vx[i] * vx[i] + vy[i] * vy[i]; if (s > CFG.VMAX * CFG.VMAX) { const k = CFG.VMAX / Math.sqrt(s); vx[i] *= k; vy[i] *= k; } px[i] = x[i]; py[i] = y[i]; x[i] += vx[i] * dt; y[i] += vy[i] * dt; }
  S.start.fill(0); for (let i = 0; i < n; i++) { const c = Math.max(0, Math.min(gw - 1, x[i] / cs + 1 | 0)) + Math.max(0, Math.min(gh - 1, y[i] / cs + 6 | 0)) * gw; S.cellOf[i] = c; S.start[c]++; }
  let sum = 0; for (let c = 0; c <= gw * gh; c++) { sum += S.start[c]; S.start[c] = sum; } for (let i = n; i--;) S.sorted[--S.start[S.cellOf[i]]] = i;
  for (let i = 0; i < n; i++) {
    const c = S.cellOf[i], xi = x[i], yi = y[i], cx = c % gw, cy = (c / gw) | 0; let rho = 0, rn = 0, m = 0;
    for (let b = cy > 0 ? cy - 1 : 0; b <= cy + 1 && b < gh; b++) { const e = S.start[b * gw + Math.min(gw - 1, cx + 1) + 1]; for (let k = S.start[b * gw + Math.max(0, cx - 1)]; k < e; k++) { const j = S.sorted[k]; if (j === i) continue; const dx = x[j] - xi, dy = y[j] - yi, d2 = dx * dx + dy * dy; if (d2 < h2 && m < 255) { const q = 1 - Math.sqrt(d2) / cs; rho += q * q; rn += q * q * q; S.near[m] = j; S.nq[m++] = q; } } }
    const P = CFG.K * (rho - CFG.RHO), PN = CFG.KN * rn; let ox = 0, oy = 0; S.calm[i] = rho;
    for (let k = 0; k < m; k++) { const j = S.near[k], q = S.nq[k], d = (1 - q) * cs || .001; let f = dt2 * (P * q + PN * q * q) * .5 / d; f = Math.max(-.12, Math.min(.12 / d * .5, f)); const g = CFG.THICK * q * dt, dx = (x[j] - xi) * f + (vx[i] - vx[j]) * g, dy = (y[j] - yi) * f + (vy[i] - vy[j]) * g; x[j] += dx; y[j] += dy; ox -= dx; oy -= dy; }
    x[i] += ox; y[i] += oy;
  }
  for (let i = 0; i < n; i++) {
    for (const b of S.rocks) { const dx = x[i] - b.x, dy = y[i] - b.y, d2 = dx * dx + dy * dy, rr = b.r + r; if (d2 < rr * rr) { const d = Math.sqrt(d2) || .01; x[i] = b.x + dx / d * rr; y[i] = b.y + dy / d * rr; } }
    let nx = x[i], ny = y[i]; const ox = px[i], oy = py[i], mx = TL * .8; nx = Math.max(ox - mx, Math.min(ox + mx, nx)); ny = Math.max(oy - mx, Math.min(oy + mx, ny));
    if (hard(S, nx + (nx > ox ? r : -r), oy)) nx = nx > ox ? Math.floor((nx + r) / TL) * TL - r - .001 : Math.ceil((nx - r) / TL) * TL + r + .001; if (hard(S, nx, ny + (ny > oy ? r : -r))) ny = ny > oy ? Math.floor((ny + r) / TL) * TL - r - .001 : Math.ceil((ny - r) / TL) * TL + r + .001;
    const t = tileAt(S, nx, ny); if (t === '/' || t === '\\') { const lx = nx - Math.floor(nx / TL) * TL, ly = ny - Math.floor(ny / TL) * TL, over = ly - (t === '/' ? lx : TL - lx) - r; if (over < 0) { nx += (t === '/' ? 1 : -1) * over / 2; ny -= over / 2; } }
    if (hard(S, nx, ny)) { nx = ox; ny = oy; }
    vx[i] = (nx - ox) / dt; vy[i] = (ny - oy) / dt; if (S.calm[i] > 1.6 && vx[i] * vx[i] + vy[i] * vy[i] < .6) { vx[i] *= .93; vy[i] *= .93; } x[i] = nx; y[i] = ny;
  }
  for (let i = 0; i < n; i++) { const s = Math.sqrt(vx[i] * vx[i] + vy[i] * vy[i]) / 5.5, h = S.heat[i]; S.heat[i] = s > h ? h + (Math.min(1, s) - h) * Math.min(1, dt * 6) : Math.max(.12, h - dt * .2); }      // moving lava glows, resting lava grows a crust
  for (let i = n; i--;) if (y[i] < -1.6) { n--; for (const a of [x, y, vx, vy, S.calm, S.heat, S.seed]) a[i] = a[n]; } S.n = n;
}

/* ---------- things that move: monsters and boulders ---------- */
function body(S, b, dt, bounce) {
  b.x += b.vx * dt; b.y += b.vy * dt; let hit = 0; b.floor = false; const r = b.r;
  const touch = (cx, cy) => { let dx = b.x - cx, dy = b.y - cy, d = Math.hypot(dx, dy); if (d >= r) return; if (d < 1e-5) { dx = 0; dy = 1; d = 1; } dx /= d; dy /= d; b.x = cx + dx * r; b.y = cy + dy * r; const v = b.vx * dx + b.vy * dy; if (v < 0) { hit = Math.max(hit, -v); b.vx -= dx * v * (1 + bounce); b.vy -= dy * v * (1 + bounce); } if (dy > .5) b.floor = true; };
  for (let j = Math.floor((b.y - r) / TL); j <= Math.floor((b.y + r) / TL); j++) for (let i = Math.floor((b.x - r) / TL); i <= Math.floor((b.x + r) / TL); i++) {
    if (j < 0 || j >= S.H) continue; const t = i < 0 || i >= S.W ? '#' : S.map[j * S.W + i]; if (!t) continue; const x0 = i * TL, y0 = j * TL;
    if (SOLID[t]) { const cx = Math.max(x0, Math.min(x0 + TL, b.x)), cy = Math.max(y0, Math.min(y0 + TL, b.y)), d = Math.hypot(b.x - cx, b.y - cy), sp = Math.hypot(b.vx, b.vy); if (d < r && b.heavy && t !== '#' && sp > (t === 'b' ? 5.5 : 1.8) && (b.x - cx) * b.vx + (b.y - cy) * b.vy < 0) { S.on('smash', b, sp); breakTile(S, j * S.W + i, b.vx * .6, b.vy * .6); b.vx *= .8; b.vy *= .8; continue; } touch(cx, cy); }
    else { const s = t === '/' ? 1 : -1, ax = x0, ay = t === '/' ? y0 : y0 + TL, u = Math.max(0, Math.min(1, ((b.x - ax) + (b.y - ay) * s) / (2 * TL))); touch(ax + u * TL, ay + u * TL * s); } }
  return hit;
}
function feel(S, b, reach) {                                                       // how much lava is around b and where it goes
  let c = 0, vx = 0, vy = 0; const r2 = reach * reach, gw = S.gw, cs = CFG.H, x0 = Math.max(0, (b.x - reach) / cs + 1 | 0), x1 = Math.min(gw - 1, (b.x + reach) / cs + 1 | 0), y0 = Math.max(0, (b.y - reach) / cs + 6 | 0), y1 = Math.min(S.gh - 1, (b.y + reach) / cs + 6 | 0);
  for (let j = y0; j <= y1; j++) for (let k = S.start[j * gw + x0], e = S.start[j * gw + x1 + 1]; k < e; k++) { const i = S.sorted[k]; if (i >= S.n) continue; const dx = S.x[i] - b.x, dy = S.y[i] - b.y; if (dx * dx + dy * dy < r2) { c++; vx += S.vx[i]; vy += S.vy[i]; } } return [c, c ? vx / c : 0, c ? vy / c : 0];
}
function things(S, dt) {
  for (const b of S.rocks) { const [c, ax, ay] = feel(S, b, b.r + .22), s = Math.min(1, c / 26); b.hot = s; b.vx += (ax - b.vx) * Math.min(1, s * 2.2 * dt); b.vy += (ay - b.vy) * Math.min(1, s * 1.2 * dt) - CFG.G * (1 - s * .35) * dt; b.heavy = true; const hit = body(S, b, dt, .12); if (hit > 2.5) S.on('thud', b, hit); if (b.floor) b.vx *= 1 - .25 * dt; b.turn -= b.vx * dt / b.r; if (Math.abs(b.vx) + Math.abs(b.vy) > .6) S.still = Math.min(S.still, .3); }
  for (const g of S.guys) { if (g.st === 'gone') continue; if (g.st === 'dead' && S.t - g.t0 > CFG.BURN) { g.st = 'gone'; S.on('gone', g); continue; } const [c, ax, ay] = feel(S, g, g.r + .16), s = Math.min(1, c / 14); g.hot = s; if (g.st === 'alive') { if (c >= 4) { g.touch += dt; if (g.touch > CFG.TOUCH) out(S, g); } else g.touch = Math.max(0, g.touch - dt); }
    const k = g.st === 'dead' ? 7 : 2.4; g.vx += (ax - g.vx) * Math.min(1, s * k * dt); g.vy += (ay - g.vy) * Math.min(1, s * k * .7 * dt) + ((g.st === 'dead' ? s * 1.1 : s * .4) - 1) * CFG.G * dt; body(S, g, dt, .15); if (g.floor && s < .3) g.vx *= Math.max(0, 1 - 6 * dt);
    if (g.y < -1.2) { if (g.st === 'alive') out(S, g); g.st = 'gone'; } }
  const all = [...S.rocks, ...S.guys.filter(g => g.st === 'alive')]; for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const a = all[i], b = all[j]; let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); const m = a.r + b.r; if (d >= m || !d) continue; dx /= d; dy /= d; const wa = a.heavy ? .1 : 1, wb = b.heavy ? .1 : 1, k = (m - d) / (wa + wb); a.x -= dx * k * wa; a.y -= dy * k * wa; b.x += dx * k * wb; b.y += dy * k * wb; const v = (b.vx - a.vx) * dx + (b.vy - a.vy) * dy; if (v < 0) { const f = v * 1.1 / (wa + wb); a.vx += dx * f * wa; a.vy += dy * f * wa; b.vx -= dx * f * wb; b.vy -= dy * f * wb; if (v < -3) { if (a.heavy && !b.heavy) out(S, b); if (b.heavy && !a.heavy) out(S, a); } } }
  for (const f of S.kegs) { if (f.gone) continue; f.vy -= CFG.G * dt; body(S, f, dt, 0); f.vx *= .9; if (f.y < -1) { f.gone = true; continue; } if (!f.lit && feel(S, f, f.r + .16)[0] >= 4) { f.lit = S.t; S.on('fuse', f); } if (f.lit) { S.still = 0; if (S.t - f.lit > .5) { f.gone = true; S.on('boom', f); blast(S, f.x, f.y, CFG.KEG, 15, true); } } }
}

/* ---------- one step. dt is one frame or less ---------- */
function step(S, dt = 1 / 60) {
  if (!(dt > 1e-4)) return;                                                         // the first frame can take no time at all, and speed is distance divided by time
  S.t += dt; S.still += dt;
  for (const a of S.throws) if ((a.t -= dt) <= 0) { S.on('land', a); blast(S, a.x, a.y, CFG.BOMB, 5, false); S.still = 0; } S.throws = S.throws.filter(a => a.t > 0);
  const sub = Math.max(1, Math.ceil(dt / .0085)); for (let k = 0; k < sub; k++) { flow(S, dt / sub); things(S, dt / sub); }
  if (S.changed) sense(S); for (const g of S.groups) g.load = 0; let fast = 0; for (let i = 0; i < S.n; i++) { const f = S.feel[Math.max(0, Math.min(S.H - 1, S.y[i] / TL | 0)) * S.W + (S.x[i] / TL | 0)]; if (f) for (const g of f) g.load++; if (S.vx[i] * S.vx[i] + S.vy[i] * S.vy[i] > 1.7) fast++; } S.fast = S.n ? fast / S.n : 0;
  for (const g of S.groups) if (!g.gone) { const u = g.load / g.need; if (u > 1) { const was = g.dmg; g.dmg += dt * Math.min(1.8, .75 + (u - 1) * 1.1); S.still = 0; if (Math.floor(was * 3) !== Math.floor(g.dmg * 3)) S.on('crackle', g); if (g.dmg > 1) breakTile(S, g.tiles[0], 0, 0); } }
  if (S.fast > .1) S.still = Math.min(S.still, .6);
  if (!S.last && S.left > 0 && S.guys.every(g => g.st !== 'alive' || g.touch > .05)) { S.last = true; S.on('last'); }
}
/* Can anything still happen without another bomb? Slow settling does not count */
const busy = S => S.throws.length > 0 || S.still < 1.3;
root.Dam = { CFG, SOLID, make, step, busy, throwAt, blast, breakTile, breakable };
if (typeof module !== 'undefined' && module.exports) module.exports = root.Dam;
})(typeof globalThis !== 'undefined' ? globalThis : this);
