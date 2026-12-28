/* Dart Pop: the rules, without any graphics. The game, the aim preview and tools/check_levels.js all run this same file.
   Everything happens on a flat floor: x is left/right (-W..W), y is depth (0 = front rail, D = back wall). One unit is one floor tile.
   Same state + same angle = same result, always. That is what makes the preview exact.

   The rules in short:
   1. A dart flies straight and goes through every balloon in its lane. Only walls, blocks and TNT stop it.
   2. When the dart has stopped, the balloons it went through pop one after another.
   3. A pop pushes everyone whose foot ring touches the blast ring PUSH tiles, straight away from the pop. Pushes add up.
   4. Bodies are solid. A slider that runs into someone shares its push with them. Walls just stop it. */
(function (root) {
'use strict';
const CFG = {
  W: 4.2, D: 12.5, OX: 0, OY: -2.2,   // arena size, and where darts are thrown from
  STEP: 1 / 120,
  DART: 50, DART_R: .06,
  RING: 2.3,                      // blast ring of a normal pop
  PUSH: 2,                        // tiles a pop pushes
  DRAG: 6, STOP: .12,             // sliding slows down exponentially, so distances simply add up
  GLASS: 2.55, TNT: 2.85,           // everyone touched by these rings is hit
  WAIT: .06, GAP: .09,            // pause after the dart stops, then time between pops
  ITER: 10,
};
const MAX_ANGLE = Math.atan2(CFG.W - .12, -CFG.OY); // the widest throw that still enters the arena

/* One shape per colour. r = foot ring radius, l = half length for long bodies, h = height (only for drawing). */
const KINDS = {
  R: { name: 'red',    r: .53, l: 0,   h: 2.0 },   // the classic one
  G: { name: 'green',  r: .45, l: 0,   h: 2.8 },   // tall and thin
  O: { name: 'orange', r: .82, l: 0,   h: 1.8 },   // big and round
  V: { name: 'violet', r: .44, l: .68, h: 1.2 },   // low and long
  P: { name: 'pink',   r: .38, l: 0,   h: 1.2 },   // tiny
  B: { name: 'blue',   r: .62, l: 0,   h: 1.5 },   // square block
  Y: { name: 'yellow', r: .50, l: 0,   h: 1.7 },   // the flyer
};
const SHIELD = .1; // a shield makes the foot ring a bit wider
const breakShield = e => { e.shield = false; e.r = KINDS[e.kind].r; };
const rad = d => d * Math.PI / 180, clamp = (v, a, b) => v < a ? a : v > b ? b : v;

function makeSim(L, on) {
  const S = { t: 0, ents: [], boxes: [], dart: null, queue: [], darts: L.darts, used: 0, on: on || null, order: 0 };
  let id = 0;
  const add = (type, x, y, o) => S.ents.push(Object.assign(
    { id: id++, type, kind: '', x, y, vx: 0, vy: 0, r: .5, l: 0, ax: 1, ay: 0, state: 0, fixed: false, shield: false, imm: 0, orb: null }, o));
  // state: 0 = standing, 1 = hit and about to pop, 2 = gone
  for (const [k, x, y, deg] of L.m || []) {
    const K = KINDS[k[0]], a = rad(deg || 0);
    add('man', x, y, { kind: k[0], r: K.r + (k.includes('+') ? SHIELD : 0), l: K.l, ax: Math.cos(a), ay: Math.sin(a), shield: k.includes('+') });
  }
  for (const [cx, cy, R, w, ph] of L.fly || [])
    add('man', cx + Math.cos(ph) * R, cy + Math.sin(ph) * R, { kind: 'Y', r: KINDS.Y.r, fixed: true, orb: { cx, cy, R, w, ph } });
  for (const [x, y] of L.glass || []) add('glass', x, y, { r: .62 });
  for (const [x, y] of L.tnt || []) add('tnt', x, y, { r: .55, fixed: true });
  for (const [x, y, w, d] of L.spikes || []) S.boxes.push({ type: 'spike', x, y, w, d: d || .7, c: 1, s: 0 });
  for (const [x, y, w, d] of L.blocks || []) S.boxes.push({ type: 'block', x, y, w, d: d || .7, c: 1, s: 0 });
  for (const [x, y, w, deg] of L.mirrors || []) S.boxes.push({ type: 'mirror', x, y, w, d: .24, c: Math.cos(rad(deg)), s: Math.sin(rad(deg)) });
  return S;
}
const clone = S => Object.assign({}, S, {
  on: null, ents: S.ents.map(e => { const c = Object.assign({}, e); if (e.orb) c.orb = Object.assign({}, e.orb); return c; }),
  queue: S.queue.map(q => Object.assign({}, q)), dart: S.dart && Object.assign({}, S.dart, { hits: S.dart.hits.slice() }),
});
const emit = (S, k, a, b, c) => { if (S.on) S.on(k, a, b, c); };
const menLeft = S => { let n = 0; for (const e of S.ents) if (e.type === 'man' && e.state < 2) n++; return n; };

/* ---------- geometry ---------- */
// closest point on a body's spine to a point
function onSpine(e, x, y) { if (!e.l) return [e.x, e.y]; const t = clamp((x - e.x) * e.ax + (y - e.y) * e.ay, -e.l, e.l); return [e.x + e.ax * t, e.y + e.ay * t]; }
// closest points between two bodies: [dx, dy, distance] from a to b
const OUT = [0, 0, 0];
function between(a, b) {
  let bx = b.x - a.x, by = b.y - a.y, bd = Infinity;
  if (!a.l && !b.l) { OUT[0] = bx; OUT[1] = by; OUT[2] = Math.hypot(bx, by); return OUT; }
  const test = (px, py, qx, qy) => { const d = Math.hypot(qx - px, qy - py); if (d < bd) { bd = d; bx = qx - px; by = qy - py; } };
  for (const s of a.l ? [-1, 1] : [0]) { const px = a.x + a.ax * a.l * s, py = a.y + a.ay * a.l * s, q = onSpine(b, px, py); test(px, py, q[0], q[1]); }
  for (const s of b.l ? [-1, 1] : [0]) { const qx = b.x + b.ax * b.l * s, qy = b.y + b.ay * b.l * s, p = onSpine(a, qx, qy); test(p[0], p[1], qx, qy); }
  OUT[0] = bx; OUT[1] = by; OUT[2] = bd; return OUT;
}
// how deep a body is inside a box, and the way out: [nx, ny, depth] or null
function boxPush(e, b) {
  let best = null;
  const point = (px, py) => {           // a spine point against the box
    const dx = px - b.x, dy = py - b.y, lx = dx * b.c + dy * b.s, ly = -dx * b.s + dy * b.c, hw = b.w / 2, hd = b.d / 2;
    const qx = clamp(lx, -hw, hw), qy = clamp(ly, -hd, hd); let nx = lx - qx, ny = ly - qy, q = Math.hypot(nx, ny), dep;
    if (q > 1e-9) { nx /= q; ny /= q; dep = e.r - q; }
    else { const ox = hw - Math.abs(lx), oy = hd - Math.abs(ly); if (ox < oy) { nx = lx < 0 ? -1 : 1; ny = 0; dep = e.r + ox; } else { nx = 0; ny = ly < 0 ? -1 : 1; dep = e.r + oy; } }
    if (dep > 0 && (!best || dep > best[2])) best = [nx * b.c - ny * b.s, nx * b.s + ny * b.c, dep];
  };
  if (!e.l) point(e.x, e.y);
  else {
    point(e.x + e.ax * e.l, e.y + e.ay * e.l); point(e.x - e.ax * e.l, e.y - e.ay * e.l);
    for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {   // box corners against the spine
      const lx = sx * b.w / 2, ly = sy * b.d / 2, cx = b.x + lx * b.c - ly * b.s, cy = b.y + lx * b.s + ly * b.c;
      const p = onSpine(e, cx, cy); point(p[0], p[1]);
    }
  }
  return best;
}
// does a straight line between two points cross a solid box?
function blocked(S, x0, y0, x1, y1) {
  for (const b of S.boxes) { if (b.type === 'spike') continue;
    const r = rayBox(b, x0, y0, x1 - x0, y1 - y0); if (r && r[0] > 0 && r[0] < 1) return true; }
  return false;
}
function rayBox(b, x, y, dx, dy) {
  const px = x - b.x, py = y - b.y, lx = px * b.c + py * b.s, ly = -px * b.s + py * b.c, ex = dx * b.c + dy * b.s, ey = -dx * b.s + dy * b.c;
  let t0 = -Infinity, t1 = Infinity, nx = 0, ny = 0;
  for (let k = 0; k < 2; k++) {
    const q = k ? ly : lx, d = k ? ey : ex, w = (k ? b.d : b.w) / 2;
    if (Math.abs(d) < 1e-12) { if (Math.abs(q) > w) return null; continue; }
    const a = (-w - q) / d, c = (w - q) / d, lo = Math.min(a, c), hi = Math.max(a, c);
    if (lo > t0) { t0 = lo; nx = k ? 0 : -Math.sign(d); ny = k ? -Math.sign(d) : 0; }
    if (hi < t1) t1 = hi;
  }
  return t0 > t1 || t1 < 0 ? null : [t0, nx * b.c - ny * b.s, nx * b.s + ny * b.c];
}
// distance along a unit ray to a body, or -1
function rayBody(e, x, y, dx, dy) {
  const R = e.r + CFG.DART_R; let best = Infinity;
  for (const s of e.l ? [-1, 1] : [0]) {
    const px = e.x + e.ax * e.l * s - x, py = e.y + e.ay * e.l * s - y, a = px * dx + py * dy, q = px * px + py * py - a * a;
    if (q >= R * R) continue; const h = Math.sqrt(R * R - q); if (a + h < 0) continue; best = Math.min(best, Math.max(0, a - h));
  }
  if (e.l) { const r = rayBox({ x: e.x, y: e.y, w: e.l * 2, d: R * 2, c: e.ax, s: e.ay }, x, y, dx, dy); if (r) best = Math.min(best, Math.max(0, r[0])); }
  return best === Infinity ? -1 : best;
}

/* ---------- the dart ---------- */
const clampAngle = a => clamp(a, -MAX_ANGLE, MAX_ANGLE);
function angleTo(x, y) { return clampAngle(Math.atan2(x - CFG.OX, y - CFG.OY)); } // 0 = straight ahead, + = right
function fire(S, angle) {
  if (S.dart || S.darts <= 0) return false;
  const a = clampAngle(angle);
  S.darts--; S.used++;
  S.dart = { x: CFG.OX, y: CFG.OY, dx: Math.sin(a), dy: Math.cos(a), hits: [], last: -1, n: 0, b: 0 };
  emit(S, 'fire', S.dart); return true;
}
function wallHit(S, d, max) {
  let t = max, k = null, nx = 0, ny = 0, box = null;
  const put = (v, kind, x, y, b) => { if (v > 1e-6 && v < t) { t = v; k = kind; nx = x; ny = y; box = b || null; } };
  if (d.dx > 0) put((CFG.W - d.x) / d.dx, 'wall', -1, 0); if (d.dx < 0) put((-CFG.W - d.x) / d.dx, 'wall', 1, 0);
  if (d.dy > 0) put((CFG.D - d.y) / d.dy, 'wall', 0, -1); if (d.dy < 0) put(-d.y / d.dy, 'wall', 0, 1); // the rail also stops darts coming back
  for (const b of S.boxes) { if (b.type === 'spike') continue; const r = rayBox(b, d.x, d.y, d.dx, d.dy); if (r) put(r[0], b.type, r[1], r[2], b); }
  return { t, k, nx, ny, box };
}
function moveDart(S, left) {
  for (let guard = 0; left > 1e-9 && S.dart && guard < 40; guard++) {
    const d = S.dart, w = wallHit(S, d, left); let t = w.t, e = null;
    for (const q of S.ents) { if (q.state || q.id === d.last || d.hits.includes(q.id)) continue; const v = rayBody(q, d.x, d.y, d.dx, d.dy); if (v >= 0 && v < t) { t = v; e = q; } }
    d.x += d.dx * t; d.y += d.dy * t; left -= t;
    if (e) {
      if (e.shield) { breakShield(e); d.last = e.id; emit(S, 'shield', e, d.dx, d.dy); continue; }
      d.hits.push(e.id); e.state = 1; e.vx = e.vy = 0; if (e.type === 'man') d.n++;
      emit(S, 'hit', e, d.dx, d.dy);
      if (e.type === 'tnt') endDart(S, 'tnt');
      continue;
    }
    if (!w.k) return;
    if (w.k === 'mirror' && d.b++ < 8) {
      const q = 2 * (d.dx * w.nx + d.dy * w.ny); d.dx -= q * w.nx; d.dy -= q * w.ny; d.last = -1; d.x += w.nx * 1e-5; d.y += w.ny * 1e-5;
      emit(S, 'bounce', d, w.nx, w.ny); continue;
    }
    endDart(S, w.k);
  }
}
function endDart(S, k) {
  const d = S.dart; S.dart = null; emit(S, 'dartEnd', d, k);
  d.hits.forEach((id, i) => S.queue.push({ t: S.t + CFG.WAIT + i * CFG.GAP, id, why: 'dart' }));
}

/* ---------- pops ---------- */
function hurt(S, e, delay, why) {           // hit by glass, TNT or spikes
  if (e.state) return;
  S.queue.push({ t: S.t + delay, id: e.id, why, hurt: true });
}
function resolve(S, q) {
  const e = S.ents[q.id]; if (e.state === 2) return;
  if (q.hurt) {
    if (e.state || S.t < e.imm) return;
    if (e.shield) { breakShield(e); e.imm = S.t + .15; emit(S, 'shield', e, 0, 0); return; }
  }
  e.state = 2;
  if (e.type === 'man') { emit(S, 'pop', e, q.why, ++S.order); shove(S, e); return; }
  const R = e.type === 'glass' ? CFG.GLASS : CFG.TNT;
  emit(S, e.type, e, q.why);
  for (const o of S.ents) { if (o.state || o === e) continue;
    const p = onSpine(o, e.x, e.y), d = Math.hypot(p[0] - e.x, p[1] - e.y);
    if (d - o.r < R && !(e.type === 'glass' && blocked(S, e.x, e.y, p[0], p[1]))) hurt(S, o, .03 + d * .035, e.type);
  }
}
function inRing(S, e, o) {                  // is o pushed when e pops?
  if (o.state || o === e || o.fixed) return false;
  const p = onSpine(o, e.x, e.y); return Math.hypot(p[0] - e.x, p[1] - e.y) - o.r < CFG.RING && !blocked(S, e.x, e.y, o.x, o.y);
}
function shove(S, e) {
  const v = CFG.PUSH * CFG.DRAG + CFG.STOP;
  for (const o of S.ents) { if (!inRing(S, e, o)) continue;
    let dx = o.x - e.x, dy = o.y - e.y, d = Math.hypot(dx, dy); if (d < 1e-6) { dx = 0; dy = 1; d = 1; }
    o.vx += dx / d * v; o.vy += dy / d * v; emit(S, 'push', o, dx / d, dy / d);
  }
}

/* ---------- one step ---------- */
function flyStep(S, e, dt) {
  const o = e.orb, ph = o.ph + o.w * dt, nx = o.cx + Math.cos(ph) * o.R, ny = o.cy + Math.sin(ph) * o.R, ox = e.x, oy = e.y;
  for (const q of S.ents) { if (q === e || q.state === 2) continue;
    e.x = ox; e.y = oy; const d0 = between(e, q)[2]; e.x = nx; e.y = ny; const d1 = between(e, q)[2];
    if (d1 < e.r + q.r + .03 && d1 < d0) { e.x = ox; e.y = oy; o.w = -o.w; emit(S, 'turn', e); return; } // bumps into someone: turns around
  }
  e.x = nx; e.y = ny; o.ph = ph;
}
function walls(e) {
  const ex = e.r + Math.abs(e.ax) * e.l, ey = e.r + Math.abs(e.ay) * e.l;
  if (e.x < -CFG.W + ex) { e.x = -CFG.W + ex; if (e.vx < 0) e.vx = 0; } if (e.x > CFG.W - ex) { e.x = CFG.W - ex; if (e.vx > 0) e.vx = 0; }
  if (e.y < ey) { e.y = ey; if (e.vy < 0) e.vy = 0; } if (e.y > CFG.D - ey) { e.y = CFG.D - ey; if (e.vy > 0) e.vy = 0; }
}
function step(S) {
  const dt = CFG.STEP, E = S.ents; S.t += dt;
  for (const e of E) if (e.orb && !e.state) flyStep(S, e, dt);
  if (S.dart) moveDart(S, CFG.DART * dt);
  if (S.queue.length) {
    const due = S.queue.filter(q => q.t <= S.t + 1e-9);
    if (due.length) { S.queue = S.queue.filter(q => q.t > S.t + 1e-9); due.sort((a, b) => a.t - b.t || a.id - b.id); for (const q of due) resolve(S, q); }
  }
  const f = Math.exp(-CFG.DRAG * dt), go = (1 - f) / CFG.DRAG; let any = false;
  for (const e of E) { if (e.state || e.fixed || !(e.vx || e.vy)) continue;
    any = true; e.x += e.vx * go; e.y += e.vy * go; e.vx *= f; e.vy *= f; if (Math.hypot(e.vx, e.vy) < CFG.STOP) e.vx = e.vy = 0; }
  if (!any && !S.loose) return;
  S.loose = false;
  for (let it = 0; it < CFG.ITER; it++) {
    let moved = false;
    for (let i = 0; i < E.length; i++) { const a = E[i]; if (a.state === 2) continue;
      for (let j = i + 1; j < E.length; j++) { const b = E[j]; if (b.state === 2) continue;
        const fa = a.fixed || a.state === 1, fb = b.fixed || b.state === 1; if (fa && fb) continue;
        const R = a.r + b.r; if (Math.abs(a.x - b.x) > R + a.l + b.l || Math.abs(a.y - b.y) > R + a.l + b.l) continue;
        const g = between(a, b), d = g[2]; if (d >= R - 1e-5) continue;
        const nx = d > 1e-6 ? g[0] / d : 0, ny = d > 1e-6 ? g[1] / d : 1, o = R - d, wa = fa ? 0 : fb ? 1 : .5, wb = 1 - wa;
        a.x -= nx * o * wa; a.y -= ny * o * wa; b.x += nx * o * wb; b.y += ny * o * wb; moved = true;
        const v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (v < 0) { a.vx += v * wa * nx; a.vy += v * wa * ny; b.vx -= v * wb * nx; b.vy -= v * wb * ny; if (v < -1.5) emit(S, 'bump', a, b); }
      } }
    for (const e of E) { if (e.state || e.fixed) continue;
      for (const b of S.boxes) { const p = boxPush(e, b); if (!p) continue;
        if (b.type === 'spike') { if (e.type === 'man' && !(S.t < e.imm)) { if (!e.spiked) { e.spiked = true; hurt(S, e, 0, 'spike'); } }
          if (e.type === 'man' && !e.shield) continue; } // a shielded one bounces off the spikes, then pops the next time
        e.x += p[0] * p[2]; e.y += p[1] * p[2]; moved = true; const v = e.vx * p[0] + e.vy * p[1]; if (v < 0) { e.vx -= v * p[0]; e.vy -= v * p[1]; } }
      walls(e);
    }
    if (!moved) break; if (it === CFG.ITER - 1) S.loose = true;
  }
  for (const e of E) if (e.spiked && !e.state && !S.boxes.some(b => b.type === 'spike' && boxPush(e, b))) e.spiked = false;
}
const busy = S => !!(S.dart || S.queue.length || S.loose || S.ents.some(e => !e.state && !e.fixed && (e.vx || e.vy)));

/* ---------- looking ahead ---------- */
// plays the throw on a copy. Returns the lane, who pops and why, who moves where, and the state afterwards.
function predict(S, angle, light) {
  const C = clone(S), out = { lane: [[CFG.OX, CFG.OY]], end: 'wall', hits: [], pops: [], rings: [], shields: [], moves: [], after: C };
  const paths = {};
  C.on = (k, a, b) => {
    if (k === 'bounce') out.lane.push([a.x, a.y]);
    else if (k === 'dartEnd') { out.lane.push([a.x, a.y]); out.end = b; }
    else if (k === 'hit') out.hits.push(a.id);
    else if (k === 'pop') { out.pops.push({ id: a.id, why: b, x: a.x, y: a.y }); out.rings.push({ x: a.x, y: a.y, r: CFG.RING, why: b, type: 'pop' }); }
    else if (k === 'glass' || k === 'tnt') out.rings.push({ x: a.x, y: a.y, r: k === 'glass' ? CFG.GLASS : CFG.TNT, why: b, type: k });
    else if (k === 'shield') out.shields.push(a.id);
  };
  if (C.darts <= 0) C.darts = 1;
  fire(C, angle);
  for (let i = 0; i < 900 && busy(C); i++) {
    step(C);
    if (!light && i % 3 === 0) for (const e of C.ents) if (!e.fixed && (e.vx || e.vy)) (paths[e.id] = paths[e.id] || [[S.ents[e.id].x, S.ents[e.id].y]]).push([e.x, e.y]);
  }
  C.on = null;
  if (!light) for (const e of C.ents) { const s = S.ents[e.id]; if (s.state || e.fixed || Math.hypot(e.x - s.x, e.y - s.y) < .06) continue;
    const p = paths[e.id] || [[s.x, s.y]]; p.push([e.x, e.y]); out.moves.push({ id: e.id, path: p, x: e.x, y: e.y, gone: e.state === 2 }); }
  return out;
}

const api = { CFG, KINDS, MAX_ANGLE, makeSim, clone, menLeft, fire, step, busy, predict, angleTo, clampAngle, between, boxPush, inRing };
root.DartSim = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
