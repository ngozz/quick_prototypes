/* Fire Strike: solid shapes and where they touch. No game rules in here, sim.js decides what a touch means.
   A part is a box, a roof is a wedge or ('pyr') a pyramid. make() builds the shape, put() moves it, meet() finds the touching points of two. */
(function (root) {
'use strict';
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/* v: corners, f: faces as corner numbers in order around, n: which way each face looks, e: directions of the edges, lo and hi: the upright box around it. l...: the same before it is moved */
function make(hx, hy, hz, wedge, turned) {
  let lv, f, le = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  if (wedge === 'pyr') { lv = [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz], [0, hy, 0]]; f = [[0, 1, 2, 3], [0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]]; const l = Math.hypot(hx, hy * 2, hz), t = [hx / l, hy * 2 / l, hz / l]; le = [[1, 0, 0], [0, 0, 1], [t[0], t[1], t[2]], [-t[0], t[1], t[2]], [t[0], t[1], -t[2]], [-t[0], t[1], -t[2]]]; }
  else if (!wedge) { lv = [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, hy, -hz], [-hx, hy, -hz], [-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]]; f = [[0, 3, 7, 4], [1, 2, 6, 5], [0, 1, 5, 4], [3, 2, 6, 7], [0, 1, 2, 3], [4, 5, 6, 7]]; }
  else { const a = turned ? hz : hx, b = turned ? hx : hz, t = turned ? p => [p[2], p[1], p[0]] : p => p, l = Math.hypot(a, hy * 2); lv = [[-a, -hy, -b], [a, -hy, -b], [0, hy, -b], [-a, -hy, b], [a, -hy, b], [0, hy, b]].map(t); f = [[0, 1, 4, 3], [0, 2, 5, 3], [1, 2, 5, 4], [0, 1, 2], [3, 4, 5]]; le = [[0, 0, 1], [1, 0, 0], [a / l, hy * 2 / l, 0], [-a / l, hy * 2 / l, 0]].map(t); }
  const mid = i => [0, 1, 2].map(k => f[i].reduce((s, j) => s + lv[j][k], 0) / f[i].length), c = [0, wedge ? -hy / 2.5 : 0, 0];
  const ln = f.map((q, i) => { let n = cross(sub(lv[q[1]], lv[q[0]]), sub(lv[q[2]], lv[q[0]])); const l = Math.hypot(...n) * Math.sign(dot(n, sub(mid(i), c))); return n.map(x => x / l); });
  return { lv, ln, le, f, v: lv.map(a => [...a]), n: ln.map(a => [...a]), e: le.map(a => [...a]), lo: [0, 0, 0], hi: [0, 0, 0], m: new Float64Array(9) };
}
function put(s, p, q) {
  const { x, y, z, w } = q, m = s.m; m[0] = 1 - 2 * (y * y + z * z); m[1] = 2 * (x * y - w * z); m[2] = 2 * (x * z + w * y); m[3] = 2 * (x * y + w * z); m[4] = 1 - 2 * (x * x + z * z); m[5] = 2 * (y * z - w * x); m[6] = 2 * (x * z - w * y); m[7] = 2 * (y * z + w * x); m[8] = 1 - 2 * (x * x + y * y);
  const go = (from, to, a, b, c) => { for (let i = 0; i < from.length; i++) { const u = from[i], o = to[i]; o[0] = m[0] * u[0] + m[1] * u[1] + m[2] * u[2] + a; o[1] = m[3] * u[0] + m[4] * u[1] + m[5] * u[2] + b; o[2] = m[6] * u[0] + m[7] * u[1] + m[8] * u[2] + c; } };
  go(s.lv, s.v, p.x, p.y, p.z); go(s.ln, s.n, 0, 0, 0); go(s.le, s.e, 0, 0, 0);
  for (let k = 0; k < 3; k++) { let a = 1e9, b = -1e9; for (const u of s.v) { if (u[k] < a) a = u[k]; if (u[k] > b) b = u[k]; } s.lo[k] = a; s.hi[k] = b; }
}
const near = (a, b, d) => a.lo[0] < b.hi[0] + d && b.lo[0] < a.hi[0] + d && a.lo[1] < b.hi[1] + d && b.lo[1] < a.hi[1] + d && a.lo[2] < b.hi[2] + d && b.lo[2] < a.hi[2] + d;
const least = (v, n) => { let m = 1e9; for (let i = 0; i < v.length; i++) { const u = v[i], d = u[0] * n[0] + u[1] * n[1] + u[2] * n[2]; if (d < m) m = d; } return m; }, most = (v, n) => { let m = -1e9; for (let i = 0; i < v.length; i++) { const u = v[i], d = u[0] * n[0] + u[1] * n[1] + u[2] * n[2]; if (d > m) m = d; } return m; };
/* Null when more than d apart. Else n: the way from a to b, gap: how far apart along it (below 0: overlapping), p: points [x, y, z, gap there] */
function meet(a, b, d = 0) {
  if (!near(a, b, d)) return null; let gap = -1e9, n = null, ref = null, inc = null, face = 0;
  for (let i = 0; i < a.f.length; i++) { const g = least(b.v, a.n[i]) - dot(a.v[a.f[i][0]], a.n[i]); if (g > d) return null; if (g > gap) { gap = g; n = a.n[i]; ref = a; inc = b; face = i; } }
  for (let i = 0; i < b.f.length; i++) { const g = least(a.v, b.n[i]) - dot(b.v[b.f[i][0]], b.n[i]); if (g > d) return null; if (g > gap + .001) { gap = g; n = b.n[i]; ref = b; inc = a; face = i; } }
  let en = null, eg = gap + .012;                                                // edge against edge, only when clearly better: faces give steadier contacts
  for (const u of a.e) for (const w of b.e) { const c = cross(u, w), l = Math.hypot(c[0], c[1], c[2]); if (l < .05) continue; c[0] /= l; c[1] /= l; c[2] /= l; const g = least(b.v, c) - most(a.v, c), h = least(a.v, c) - most(b.v, c); if (g > d || h > d) return null; if (g > eg) { eg = g; en = c; } if (h > eg) { eg = h; en = [-c[0], -c[1], -c[2]]; } }
  if (en) { const p = [0, 0, 0, eg], tip = (v, m, s) => { let k = 0; const q = [0, 0, 0]; for (const u of v) if (s * (dot(u, en) - m) < .03) { k++; q[0] += u[0]; q[1] += u[1]; q[2] += u[2]; } for (let i = 0; i < 3; i++) p[i] += q[i] / k / 2; }; tip(a.v, most(a.v, en), -1); tip(b.v, least(b.v, en), 1); return { n: en, gap: eg, p: [p] }; }
  let k = 0, low = 1e9; inc.n.forEach((m, i) => { const g = dot(m, n); if (g < low) { low = g; k = i; } });                                 // the face that looks at it, cut to its outline
  const F = ref.f[face], C = [0, 0, 0]; for (const i of F) for (let j = 0; j < 3; j++) C[j] += ref.v[i][j] / F.length; let poly = inc.f[k].map(i => inc.v[i]);
  for (let i = 0; i < F.length && poly.length; i++) { const u = ref.v[F[i]], w = ref.v[F[(i + 1) % F.length]]; let m = cross(sub(w, u), n); if (dot(m, sub(C, u)) > 0) m = [-m[0], -m[1], -m[2]]; const o = dot(m, u), out = [];
    for (let j = 0; j < poly.length; j++) { const p = poly[j], q = poly[(j + 1) % poly.length], g = dot(p, m) - o, h = dot(q, m) - o; if (g <= 0) out.push(p); if (g * h < 0) { const t = g / (g - h); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]); } } poly = out; }
  const o = dot(ref.v[F[0]], n), p = []; for (const u of poly) { const g = dot(u, n) - o; if (g <= d) p.push([u[0], u[1], u[2], g]); }
  if (!p.length) { let q = null, m = 1e9; for (const u of inc.v) { const g = dot(u, n) - o; if (g < m) { m = g; q = u; } } p.push([q[0], q[1], q[2], m]); }
  return { n: ref === a ? [n[0], n[1], n[2]] : [-n[0], -n[1], -n[2]], gap, p };
}
root.Solid = { make, put, near, meet };
if (typeof module !== 'undefined' && module.exports) module.exports = root.Solid;
})(typeof globalThis !== 'undefined' ? globalThis : this);
