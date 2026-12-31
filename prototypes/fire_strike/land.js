/* Fire Strike: the shape of the map. No game rules in here.
   isle in a level is one of these, or a list of them for several pieces of land:
     6                               round, 6 from the middle to the rim
     { box: [6, 8], round: 1 }       rectangle, half width and half depth, how round the corners are
     { sides: 6, r: 7 }              hexagon, octagon...  turn: in radians
     { poly: [[x, z], ...], round }  any outline
   x, z: where its middle is.   hole: a shape cut out of the middle
   raise(land, layers, ramps) puts higher ground on it. layers: [{ y: height, ...a shape like the ones above }, ...] from low to high.
     ramps: [[x, z, x2, z2, half width], ...] from a point on the lower ground to a point on the higher ground. It reaches the top where the higher ground begins
     Then h(x, z) is how high the ground is there, top: the highest there is, steps: the layers with their own sd, out and loops. Flat land has h = 0 everywhere
   make() gives: sd(x, z) how far outside the land a point is (below 0: on it), out(x, z, v) the way to the nearest rim, loops: the outlines for drawing,
   hx, hz: half the size, E: the larger one */
(function (root) {
'use strict';
const cache = new Map();
function outline(o) {
  if (typeof o === 'number') o = { sides: 56, r: o, round: 0 }; const cx = o.x || 0, cz = o.z || 0; let P;
  if (o.box) { const [a, b] = o.box; P = [[-a, -b], [a, -b], [a, b], [-a, b]]; } else if (o.poly) P = o.poly; else P = Array.from({ length: o.sides || 56 }, (_, i) => { const a = (i + .5) / (o.sides || 56) * Math.PI * 2 + (o.turn || 0); return [Math.sin(a) * o.r, -Math.cos(a) * o.r]; });
  const r = o.round ?? (o.sides && o.sides > 20 ? 0 : 1), out = []; P.forEach((p, i) => {      // round corners: a curve from a bit before to a bit after
    if (!r) return out.push(p); const a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length], la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), k = Math.min(r, la * .48, lb * .48), s = [p[0] + (a[0] - p[0]) / la * k, p[1] + (a[1] - p[1]) / la * k], e = [p[0] + (b[0] - p[0]) / lb * k, p[1] + (b[1] - p[1]) / lb * k];
    for (let j = 0; j <= 6; j++) { const t = j / 6, u = 1 - t; out.push([u * u * s[0] + 2 * u * t * p[0] + t * t * e[0], u * u * s[1] + 2 * u * t * p[1] + t * t * e[1]]); } });
  let area = 0; out.forEach((p, i) => { const q = out[(i + 1) % out.length]; area += p[0] * q[1] - q[0] * p[1]; }); if (area < 0) out.reverse(); return out.map(p => [p[0] + cx, p[1] + cz]);
}
/* The part of outline P that lies on a map without dents or holes, outline C */
function cut(P, C) { for (let i = 0; i < C.length && P.length; i++) { const a = C[i], b = C[(i + 1) % C.length], side = p => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]), out = []; P.forEach((p, j) => { const q = P[(j + 1) % P.length], u = side(p), w = side(q); if (u >= -1e-9) out.push(p); if ((u > 1e-9 && w < -1e-9) || (u < -1e-9 && w > 1e-9)) { const t = u / (u - w); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } }); P = out; } return P; }
function make(isle = 8, within) {
  const key = JSON.stringify([isle, within]), old = cache.get(key); if (old) return old; const loops = []; for (const o of Array.isArray(isle) ? isle : [isle]) { loops.push({ pts: outline(o), hole: false }); if (o.hole) loops.push({ pts: outline(o.hole), hole: true }); }
  if (within) for (const l of loops) l.pts = cut(l.pts, within);
  let hx = 0, hz = 0; for (const l of loops) for (const [x, z] of l.pts) { hx = Math.max(hx, Math.abs(x)); hz = Math.max(hz, Math.abs(z)); }
  const exact = (x, z) => { let d = 1e9, inside = false; for (const { pts } of loops) for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[j], b = pts[i], ex = b[0] - a[0], ez = b[1] - a[1], wx = x - a[0], wz = z - a[1], t = Math.max(0, Math.min(1, (wx * ex + wz * ez) / (ex * ex + ez * ez || 1))), dx = wx - ex * t, dz = wz - ez * t; d = Math.min(d, dx * dx + dz * dz); if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside; } return Math.sqrt(d) * (inside ? -1 : 1); };
  const C = .2, M = 3, nx = Math.ceil((hx + M) * 2 / C) + 2, nz = Math.ceil((hz + M) * 2 / C) + 2, G = new Float32Array(nx * nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) G[j * nx + i] = exact(i * C - hx - M, j * C - hz - M);      // worked out once, then looked up
  const sd = (x, z) => { const u = (x + hx + M) / C, w = (z + hz + M) / C; if (!(u >= 0 && w >= 0 && u < nx - 1 && w < nz - 1)) return M; const i = u | 0, j = w | 0, a = u - i, b = w - j, k = j * nx + i; return (G[k] * (1 - a) + G[k + 1] * a) * (1 - b) + (G[k + nx] * (1 - a) + G[k + nx + 1] * a) * b; };
  const out = (x, z, v) => { const e = .15, a = sd(x + e, z) - sd(x - e, z), b = sd(x, z + e) - sd(x, z - e), l = Math.hypot(a, b) || 1; v.x = a / l; v.y = 0; v.z = b / l; return v; };
  const land = { sd, out, loops, hx, hz, E: Math.max(hx, hz), h: () => 0, top: 0, steps: null, ramps: [] }; cache.set(key, land); return land;
}
/* The rock below the grass gets narrower on the way down: how far it is set in at height y (0 is the top) */
const inset = y => y > -.43 ? 0 : .2 + 1.15 * (-.42 - y) / 3.6;
/* A layer ends where the map ends, so it may be written larger */
function raise(land, layers, ramps = []) {
  const steps = layers.map(o => { const { y, ...shape } = o, one = land.loops.length === 1 && land.loops[0].pts, bend = one && one.every((p, i) => { const a = one[(i + 1) % one.length], b = one[(i + 2) % one.length]; return (a[0] - p[0]) * (b[1] - a[1]) - (a[1] - p[1]) * (b[0] - a[0]) > -1e-6; }), l = make(shape, bend ? one : undefined); return { y, sd: l.sd, out: l.out, loops: l.loops }; }), flat = (x, z) => { let h = 0; if (land.sd(x, z) < 0) for (const l of steps) if (l.y > h && l.sd(x, z) < 0) h = l.y; return h; };
  const R = ramps.map(([x, z, x2, z2, w = 1]) => { const y0 = flat(x, z), y1 = flat(x2, z2), l = Math.hypot(x2 - x, z2 - z), ux = (x2 - x) / l, uz = (z2 - z) / l; let e = l; for (let t = 0; t < l; t += .02) if (flat(x + ux * t, z + uz * t) >= y1 - .01) { e = t; break; } return { x, z, ux, uz, w, y0, y1, len: e, end: e + .5 }; });
  /* On which ramp a point is, and how high it is there */
  const on = (x, z) => { let b = null, h = -9; for (const r of R) { const a = x - r.x, c = z - r.z, t = a * r.ux + c * r.uz; if (t < 0 || t > r.end || Math.abs(a * r.uz - c * r.ux) > r.w) continue; const y = r.y0 + (r.y1 - r.y0) * Math.min(1, t / r.len); if (y > h) { h = y; b = r; } } return b && { r: b, y: h }; };
  const h = (x, z) => { const a = flat(x, z), b = R.length && on(x, z); return b && b.y > a ? b.y : a; };
  return { ...land, steps, ramps: R, h, flat, on, top: Math.max(0, ...layers.map(l => l.y)) };
}
root.Land = { make, raise, inset };
if (typeof module !== 'undefined' && module.exports) module.exports = root.Land;
})(typeof globalThis !== 'undefined' ? globalThis : this);
