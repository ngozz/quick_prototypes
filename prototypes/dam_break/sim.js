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
  SMALL: .5, FUSE: .45, CHAIN: .13,      // levels with small: true: reach of a bomb, seconds until a TNT block goes off, and when another one set it off
  WOOD: 1.15, CREEP: .32,                // seconds a plank burns, and until it sets the next one on fire
  CHILL: 4,                              // how much lava one tile of water turns to stone, and itself with it
  VENT: 3.6, POUR: 78,                   // seconds a vent erupts, lava per second
  FLY: .3, TOUCH: .1, BURN: .75,                     // seconds a bomb is in the air, seconds in lava that kill a monster, seconds it burns before it is gone
};
/* What fills a whole tile. p planks, k lava turned to stone, x y heat switches, X Y the gates they open, v a vent, r red brick, s stone, t a TNT block */
const SOLID = { '#': 1, b: 1, r: 1, s: 1, t: 1, c: 1, g: 1, p: 1, k: 1, x: 1, y: 1, X: 1, Y: 1, v: 1 }, SOFT = 'bcgpkrst', TOUGH = { r: 2, s: 3 }, MAX = 2600, TL = CFG.TILE;

function make(L, seed = 1, on = () => {}) {
  let sd = seed * 7919 + 13; const R = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296;
  const rows = L.map, H = rows.length, W = rows[0].length, S = { L, on, R, rr: (a, b) => a + R() * (b - a), t: 0, W, H, w: W * TL, h: H * TL, map: [], bombs: L.m, used: 0, n: 0,
    x: new Float32Array(MAX), y: new Float32Array(MAX), px: new Float32Array(MAX), py: new Float32Array(MAX), vx: new Float32Array(MAX), vy: new Float32Array(MAX), calm: new Float32Array(MAX), heat: new Float32Array(MAX).fill(.3), seed: new Float32Array(MAX), guys: [], rocks: [], kegs: [], switches: [], vents: [], burning: new Map(), chill: new Uint8Array(W * H), cold: new Float32Array(W * H).fill(-99), cnt: new Uint16Array(W * H), drip: 0, groups: [], group: new Int16Array(W * H).fill(-1), hp: new Uint8Array(W * H).fill(1), fuses: new Map(), throws: [], late: [], left: 0, still: 0, fast: 0, last: false };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {                        // j counts up from the ground
    const ch = rows[H - 1 - j][i], x = (i + .5) * TL, y = (j + .5) * TL; S.map.push(SOLID[ch] || ch === '/' || ch === '\\' || ch === 'w' ? ch : ''); if (TOUGH[ch]) S.hp[j * W + i] = TOUGH[ch];
    if (ch === 'f') { S.guys.push({ x, y, vx: 0, vy: 0, r: .34, st: 'alive', touch: 0, near: 0, kind: 3, fly: true, hx: x, hy: y, a: 0, ph: R() * 9, id: S.guys.length }); S.left++; }
    if (ch === 'x' || ch === 'y') S.switches.push({ k: j * W + i, x, y, gate: ch.toUpperCase(), heat: 0, on: false }); if (ch === 'v') S.vents.push({ k: j * W + i, x, y, lit: 0, owe: 0, done: false });
    if (ch === 'n') { S.guys.push({ x, y: y + .1, vx: 0, vy: 0, r: .36, st: 'alive', touch: 0, near: 0, kind: S.guys.length % 3, a: S.rr(-.5, .5), ph: R() * 9, id: S.guys.length }); S.left++; }
    if (ch === 'h') { S.guys.push({ x, y: y + .1, vx: 0, vy: 0, r: .36, st: 'alive', touch: 0, near: 0, kind: 4, walk: true, dir: R() < .5 ? -1 : 1, rest: R() * 2, stuck: 0, sees: 0, a: 0, ph: R() * 9, id: S.guys.length }); S.left++; }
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
  const t = S.map[k]; if (!t || !SOFT.includes(t)) return false; const g = S.group[k] >= 0 ? S.groups[S.group[k]] : null;
  S.changed = true; const one = c => { S.map[c] = ''; S.on('tile', c, t, vx, vy); }; if (!g) one(k); else if (!g.gone) { g.gone = true; g.tiles.forEach(one); S.on('burst', g); } S.still = 0; return true;
}
/* One hit. Red brick takes two, stone three, TNT breaks both at once. A TNT block that is hit goes off a moment later */
function hitTile(S, k, vx, vy, all) {
  const t = S.map[k]; if (t === 't') { light(S, k, all ? CFG.CHAIN : CFG.FUSE * .4); return true; } if (all || !TOUGH[t] || S.hp[k] < 2) return breakTile(S, k, vx, vy);
  S.hp[k]--; S.still = 0; S.on('crack', k, t, S.hp[k]); return true;
}
function light(S, k, wait) { if (S.fuses.has(k)) return; S.fuses.set(k, S.t + wait); S.still = 0; S.on('fuse', k); }
/* box: how many tiles to each side it reaches, instead of a circle. Only TNT blocks do that */
function blast(S, x, y, r, pow, hurt, box = 0) {
  let hit = 0; const n = Math.ceil(r / TL) + 1, ci = Math.floor(x / TL), cj = Math.floor(y / TL);
  for (let j = cj - n; j <= cj + n; j++) for (let i = ci - n; i <= ci + n; i++) if (i >= 0 && j >= 0 && i < S.W && j < S.H) { const dx = (i + .5) * TL - x, dy = (j + .5) * TL - y, d = Math.hypot(dx, dy); if ((box ? Math.max(Math.abs(dx), Math.abs(dy)) < (box + .5) * TL : d < r) && hitTile(S, j * S.W + i, dx / (d || 1) * pow * .6, dy / (d || 1) * pow * .6, box > 0)) hit++; }
  const push = (b, k) => { const dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy) || .01, f = Math.max(0, 1 - d / (r * 1.6)) * pow * k; b.vx += dx / d * f; b.vy += dy / d * f + f * .3; return d; };
  for (let i = 0; i < S.n; i++) { const dx = S.x[i] - x, dy = S.y[i] - y, d2 = dx * dx + dy * dy; if (d2 < r * r * 2.5) { const d = Math.sqrt(d2) || .01, f = (1 - d / (r * 1.6)) * pow; S.vx[i] += dx / d * f; S.vy[i] += dy / d * f; } }
  for (const b of S.rocks) push(b, .5); for (const g of S.guys) if (g.st !== 'gone') { const d = push(g, .6); if (hurt && d < r + .2) out(S, g); }
  for (const f of S.kegs) if (!f.gone && !f.lit && Math.hypot(f.x - x, f.y - y) < r + .3) f.lit = S.t - .3; for (const v of S.vents) if (!v.lit && Math.hypot(v.x - x, v.y - y) < r + .3) wake(S, v); return hit;
}
/* Would a small bomb here break or crack anything? */
const reaches = (S, x, y) => { for (let j = Math.floor(y / TL) - 1; j <= Math.floor(y / TL) + 1; j++) for (let i = Math.floor(x / TL) - 1; i <= Math.floor(x / TL) + 1; i++) if (i >= 0 && j >= 0 && i < S.W && j < S.H && SOFT.includes(S.map[j * S.W + i] || '-') && Math.hypot((i + .5) * TL - x, (j + .5) * TL - y) < CFG.SMALL) return true; return false; };
const breakable = (S, x, y) => { let best = null, bd = .75; for (let j = Math.floor(y / TL) - 2; j <= Math.floor(y / TL) + 2; j++) for (let i = Math.floor(x / TL) - 2; i <= Math.floor(x / TL) + 2; i++) if (i >= 0 && j >= 0 && i < S.W && j < S.H && SOFT.includes(S.map[j * S.W + i] || '-')) { const d = Math.hypot((i + .5) * TL - x, (j + .5) * TL - y); if (d < bd) { bd = d; best = { x: (i + .5) * TL, y: (j + .5) * TL }; } } return best; };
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
    if (j < 0 || j >= S.H) continue; const t = i < 0 || i >= S.W ? '#' : S.map[j * S.W + i]; if (!t || t === 'w') continue; const x0 = i * TL, y0 = j * TL;
    if (SOLID[t]) { const cx = Math.max(x0, Math.min(x0 + TL, b.x)), cy = Math.max(y0, Math.min(y0 + TL, b.y)), d = Math.hypot(b.x - cx, b.y - cy), sp = Math.hypot(b.vx, b.vy); if (d < r && b.heavy && SOFT.includes(t) && sp > ('bkrst'.includes(t) ? 5.5 : 1.8) && (b.x - cx) * b.vx + (b.y - cy) * b.vy < 0) { S.on('smash', b, sp); hitTile(S, j * S.W + i, b.vx * .6, b.vy * .6); if (!S.map[j * S.W + i]) { b.vx *= .8; b.vy *= .8; continue; } } touch(cx, cy); }
    else { const s = t === '/' ? 1 : -1, ax = x0, ay = t === '/' ? y0 : y0 + TL, u = Math.max(0, Math.min(1, ((b.x - ax) + (b.y - ay) * s) / (2 * TL))); touch(ax + u * TL, ay + u * TL * s); } }
  return hit;
}
function feel(S, b, reach) {                                                       // how much lava is around b and where it goes
  let c = 0, vx = 0, vy = 0; const r2 = reach * reach, gw = S.gw, cs = CFG.H, x0 = Math.max(0, (b.x - reach) / cs + 1 | 0), x1 = Math.min(gw - 1, (b.x + reach) / cs + 1 | 0), y0 = Math.max(0, (b.y - reach) / cs + 6 | 0), y1 = Math.min(S.gh - 1, (b.y + reach) / cs + 6 | 0);
  for (let j = y0; j <= y1; j++) for (let k = S.start[j * gw + x0], e = S.start[j * gw + x1 + 1]; k < e; k++) { const i = S.sorted[k]; if (i >= S.n) continue; const dx = S.x[i] - b.x, dy = S.y[i] - b.y; if (dx * dx + dy * dy < r2) { c++; vx += S.vx[i]; vy += S.vy[i]; } } return [c, c ? vx / c : 0, c ? vy / c : 0];
}
/* Flying monsters stay around one place, and flee from lava, upwards most of all. Only a room filled to the top gets them */
function hover(S, g, dt) {
  const [c, ax, ay] = feel(S, g, 1.5); let tx = (g.hx + Math.sin(S.t * .9 + g.ph) * .7 - g.x) * 1.6, ty = (g.hy + Math.sin(S.t * 1.7 + g.ph) * .22 - g.y) * 2.2;
  if (c > 2) { let mx = 0, my = 0; const gw = S.gw, cs = CFG.H; for (let j = Math.max(0, (g.y - 1.5) / cs + 6 | 0); j <= Math.min(S.gh - 1, (g.y + 1.5) / cs + 6 | 0); j++) for (let k = S.start[j * gw + Math.max(0, (g.x - 1.5) / cs + 1 | 0)], e = S.start[j * gw + Math.min(gw - 1, (g.x + 1.5) / cs + 1 | 0) + 1]; k < e; k++) { const i = S.sorted[k]; if (i >= S.n) continue; const dx = g.x - S.x[i], dy = g.y - S.y[i], d = dx * dx + dy * dy; if (d < 2.25 && d > .001) { mx += dx / d; my += dy / d; } } const l = Math.hypot(mx, my) || 1; tx = mx / l * 3.4; ty = my / l * 3 + 1.5; g.scared = S.t; if (Math.hypot(g.x - g.hx, g.y - g.hy) > 3.2) { tx += (g.hx - g.x) * 1.5; ty += (g.hy - g.y) * 1.5; } }
  g.vx += (Math.max(-3.4, Math.min(3.4, tx)) - g.vx) * Math.min(1, dt * 7); g.vy += (Math.max(-3.4, Math.min(3.4, ty)) - g.vy) * Math.min(1, dt * 7); body(S, g, dt, .2);
}
/* Walking monsters go up and down their floor. They turn at walls and edges, take a break now and then, and stand still while they see lava close by */
function walk(S, g, dt) {
  const i = Math.floor(g.x / TL), j = Math.floor(g.y / TL); g.sees = 0;
  for (const d of [g.dir, -g.dir]) for (let n = 1; n < 4 && !g.sees; n++) { const k = j * S.W + i + d * n; if (i + d * n < 0 || i + d * n >= S.W || SOLID[S.map[k]]) break; if (S.cnt[k] > 1 || S.cnt[k + S.W] > 1) g.sees = d; }
  if (g.sees || !g.floor || (g.rest -= dt) > 0) { g.stuck = 0; return; } if (g.rest < -4) { g.rest = S.rr(.5, 1.4); g.dir = S.R() < .4 ? -g.dir : g.dir; return; }
  const ax = g.x + g.dir * (g.r + .1); if (hard(S, ax, g.y) || !hard(S, ax, g.y - g.r - .2)) { g.dir = -g.dir; g.rest = .25; return; }
  g.stuck = Math.abs(g.vx) < .25 ? g.stuck + dt : 0; if (g.stuck > .5) { g.dir = -g.dir; g.stuck = 0; } g.vx += (g.dir * 1.05 - g.vx) * Math.min(1, dt * 12);
}
function things(S, dt) {
  for (const b of S.rocks) { const [c, ax, ay] = feel(S, b, b.r + .22), s = Math.min(1, c / 26); b.hot = s; b.vx += (ax - b.vx) * Math.min(1, s * 2.2 * dt); b.vy += (ay - b.vy) * Math.min(1, s * 1.2 * dt) - CFG.G * (1 - s * .35) * dt; b.heavy = true; const hit = body(S, b, dt, .12); if (hit > 2.5) S.on('thud', b, hit); if (b.floor) b.vx *= 1 - .25 * dt; b.turn -= b.vx * dt / b.r; if (Math.abs(b.vx) + Math.abs(b.vy) > .6) S.still = Math.min(S.still, .3); }
  for (const g of S.guys) { if (g.st === 'gone') continue; if (g.st === 'dead' && S.t - g.t0 > CFG.BURN) { g.st = 'gone'; S.on('gone', g); continue; } const [c, ax, ay] = feel(S, g, g.r + .16), s = Math.min(1, c / 14); g.hot = s; if (g.st === 'alive') { if (c >= 4) { g.touch += dt; if (g.touch > CFG.TOUCH) out(S, g); } else g.touch = Math.max(0, g.touch - dt); }
    if (g.fly && g.st === 'alive') { hover(S, g, dt); continue; }
    const k = g.st === 'dead' ? 7 : 2.4; g.vx += (ax - g.vx) * Math.min(1, s * k * dt); g.vy += (ay - g.vy) * Math.min(1, s * k * .7 * dt) + ((g.st === 'dead' ? s * 1.1 : s * .4) - 1) * CFG.G * dt; body(S, g, dt, .15); if (g.floor && s < .3) { g.vx *= Math.max(0, 1 - 6 * dt); if (g.walk && g.st === 'alive') walk(S, g, dt); }
    if (g.y < -1.2) { if (g.st === 'alive') out(S, g); g.st = 'gone'; } }
  const all = [...S.rocks, ...S.guys.filter(g => g.st === 'alive')]; for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const a = all[i], b = all[j]; let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); const m = a.r + b.r; if (d >= m || !d) continue; dx /= d; dy /= d; const wa = a.heavy ? .1 : 1, wb = b.heavy ? .1 : 1, k = (m - d) / (wa + wb); a.x -= dx * k * wa; a.y -= dy * k * wa; b.x += dx * k * wb; b.y += dy * k * wb; const v = (b.vx - a.vx) * dx + (b.vy - a.vy) * dy; if (v < 0) { const f = v * 1.1 / (wa + wb); a.vx += dx * f * wa; a.vy += dy * f * wa; b.vx -= dx * f * wb; b.vy -= dy * f * wb; if (v < -3) { if (a.heavy && !b.heavy) out(S, b); if (b.heavy && !a.heavy) out(S, a); } } }
  for (const f of S.kegs) { if (f.gone) continue; f.vy -= CFG.G * dt; body(S, f, dt, 0); f.vx *= .9; if (f.y < -1) { f.gone = true; continue; } if (!f.lit && feel(S, f, f.r + .16)[0] >= 4) { f.lit = S.t; S.on('fuse', f); } if (f.lit) { S.still = 0; if (S.t - f.lit > .5) { f.gone = true; S.on('boom', f); blast(S, f.x, f.y, CFG.KEG, 15, true); } } }
}

/* ---------- wood, water, switches and vents ---------- */
const clear = (S, k) => { S.map[k] = ''; S.changed = true; };
function wake(S, v) { if (v.lit) return; v.lit = S.t; S.still = 0; S.on('wake', v); }
function later(S, d, f) { S.late.push({ t: S.t + d, f }); }
function special(S, dt) {
  const { W, H, map, cnt } = S, near = k => Math.max(k % W ? cnt[k - 1] : 0, k % W < W - 1 ? cnt[k + 1] : 0, cnt[k + W] || 0, cnt[k - W] || 0);
  for (const l of S.late) if (l.t <= S.t) l.f(); S.late = S.late.filter(l => l.t > S.t);
  // lava that runs into water becomes stone, and so does the water. Lava left inside new stone is gone
  let hit = false; cnt.fill(0); for (let i = S.n; i--;) { const k = Math.floor(S.y[i] / TL) * W + Math.floor(S.x[i] / TL), t = k >= 0 && k < W * H ? map[k] : ''; if (t === 'w' || t === 'k') { const n = --S.n; if (t === 'w' && ++S.chill[k] >= CFG.CHILL) { map[k] = 'k'; S.cold[k] = S.t; S.chill[k] = 0; hit = true; S.still = 0; S.on('chill', k); } for (const a of [S.x, S.y, S.vx, S.vy, S.calm, S.heat, S.seed]) a[i] = a[n]; continue; } if (k >= 0 && k < W * H) cnt[k]++; } if (hit) S.changed = true;
  if ((S.drip -= dt) <= 0) { S.drip = .06; for (let k = W; k < W * H; k++) if (map[k] === 'w') { let to = !map[k - W] ? k - W : k % W && !map[k - 1] && !map[k - W - 1] ? k - W - 1 : k % W < W - 1 && !map[k + 1] && !map[k - W + 1] ? k - W + 1 : -1; if (to >= 0) { map[to] = 'w'; S.chill[to] = S.chill[k]; S.chill[k] = 0; clear(S, k); S.still = Math.min(S.still, .5); } } for (let k = 0; k < W; k++) if (map[k] === 'w') clear(S, k); }      // water with nothing below it falls
  for (let k = 0; k < W * H; k++) if (map[k] === 'p' && !S.burning.has(k) && near(k) > 2) { S.burning.set(k, S.t); S.on('catch', k); }
  for (const [k, t0] of S.burning) { if (map[k] !== 'p') { S.burning.delete(k); continue; } const a = S.t - t0; S.still = 0; if (a > CFG.CREEP) for (const d of [k % W ? k - 1 : -1, k % W < W - 1 ? k + 1 : -1, k - W, k + W]) if (map[d] === 'p' && !S.burning.has(d)) { S.burning.set(d, S.t); S.on('catch', d); } else if (map[d] === 't') light(S, d, CFG.CHAIN); if (a > CFG.WOOD) { S.burning.delete(k); clear(S, k); S.on('burnt', k); } }
  // TNT blocks: lava, fire, bombs and other TNT set them off. They break three by three tiles, whatever it is, but not rock
  for (let k = 0; k < W * H; k++) if (map[k] === 't' && !S.fuses.has(k) && near(k) > 2) light(S, k, CFG.FUSE);
  for (const [k, t] of S.fuses) { if (map[k] !== 't') { S.fuses.delete(k); continue; } S.still = 0; if (S.t < t) continue; S.fuses.delete(k); clear(S, k); const x = (k % W + .5) * TL, y = (Math.floor(k / W) + .5) * TL; S.on('tnt', { x, y }); blast(S, x, y, TL * 1.6, 9, true, 1); }
  for (const s of S.switches) if (!s.on) { s.heat = Math.max(0, Math.min(1, s.heat + (near(s.k) > 2 ? dt * 3 : -dt))); if (s.heat >= 1) { s.on = true; S.still = 0; S.on('switch', s); const l = []; map.forEach((t, k) => { if (t === s.gate) l.push(k); }); l.sort((a, b) => a % W - b % W || b - a); l.forEach((k, i) => later(S, .35 + i * .045, () => { if (map[k] !== s.gate) return; clear(S, k); S.still = 0; S.on('gate', k, s.gate, i); })); } }
  for (const v of S.vents) { if (v.done) continue; if (!v.lit) { if (near(v.k) > 2) wake(S, v); continue; } const a = S.t - v.lit; S.still = 0; if (a < .7) continue; if (a > .7 + CFG.VENT) { v.done = true; S.on('spent', v); continue; } if (SOLID[map[v.k + W]]) continue; v.owe += dt * CFG.POUR * Math.min(1, (.9 + CFG.VENT - a) * 2);
    for (; v.owe >= 1 && S.n < MAX; v.owe--) { const i = S.n++; S.x[i] = v.x + S.rr(-.16, .16); S.y[i] = v.y + TL * S.rr(.56, .8); S.vx[i] = S.rr(-1.3, 1.3); S.vy[i] = S.rr(6, 9.5); S.heat[i] = 1; S.calm[i] = 0; S.seed[i] = S.R(); } }
}

/* ---------- one step. dt is one frame or less ---------- */
function step(S, dt = 1 / 60) {
  if (!(dt > 1e-4)) return;                                                         // the first frame can take no time at all, and speed is distance divided by time
  S.t += dt; S.still += dt;
  for (const a of S.throws) if ((a.t -= dt) <= 0) { if (a.at && a.at.st === 'alive') { a.x = a.at.x; a.y = a.at.y; } S.on('land', a); blast(S, a.x, a.y, S.L.small && !a.bonus ? CFG.SMALL : CFG.BOMB, 5, false); for (const g of S.guys) if (g.fly && Math.hypot(g.x - a.x, g.y - a.y) < 1) out(S, g); S.still = 0; } S.throws = S.throws.filter(a => a.t > 0);      // a bomb also gets flying monsters right next to it
  const sub = Math.max(1, Math.ceil(dt / .0085)); for (let k = 0; k < sub; k++) { flow(S, dt / sub); things(S, dt / sub); }
  special(S, dt); if (S.changed) sense(S); for (const g of S.groups) g.load = 0; let fast = 0; for (let i = 0; i < S.n; i++) { const f = S.feel[Math.max(0, Math.min(S.H - 1, S.y[i] / TL | 0)) * S.W + (S.x[i] / TL | 0)]; if (f) for (const g of f) g.load++; if (S.vx[i] * S.vx[i] + S.vy[i] * S.vy[i] > 1.7) fast++; } S.fast = S.n ? fast / S.n : 0;
  for (const g of S.groups) if (!g.gone) { const u = g.load / g.need; if (u > 1) { const was = g.dmg; g.dmg += dt * Math.min(1.8, .75 + (u - 1) * 1.1); S.still = 0; if (Math.floor(was * 3) !== Math.floor(g.dmg * 3)) S.on('crackle', g); if (g.dmg > 1) breakTile(S, g.tiles[0], 0, 0); } }
  if (S.fast > .1) S.still = Math.min(S.still, .6);
  if (!S.last && S.left > 0 && S.guys.every(g => g.st !== 'alive' || g.touch > .05)) { S.last = true; S.on('last'); }
}
/* Can anything still happen without another bomb? Slow settling does not count */
const busy = S => S.throws.length > 0 || S.still < 1.3;
root.Dam = { CFG, SOLID, SOFT, make, step, busy, throwAt, blast, breakTile, breakable, reaches, light };
if (typeof module !== 'undefined' && module.exports) module.exports = root.Dam;
})(typeof globalThis !== 'undefined' ? globalThis : this);
