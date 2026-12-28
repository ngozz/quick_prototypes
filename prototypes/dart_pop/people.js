/* The balloon people. Every colour has its own body, and each body stays inside its foot ring (see KINDS in sim.js),
   so what looks free is free. Bodies are built from a few stretched spheres on springy joints. */
(function () {
'use strict';
const T = THREE, V = (x, y, z) => new T.Vector3(x, y, z), cl = (v, a, b) => Math.max(a, Math.min(b, v)), R = Math.random, rr = (a, b) => a + R() * (b - a);
const COLOR = { R: 0xff1f45, B: 0x2f62ff, O: 0xff8f1a, G: 0x2fd957, P: 0xff5fd2, V: 0xa04bff, Y: 0xffd000 };
const SIZE = 1.1, TALL = 1.15; // models are built at size 1, then scaled to match KINDS in sim.js

/* ---------- materials ---------- */
const cache = {};
function rubber(c, dim) { // glossy, with a darker rim so two bodies never melt into one shape. dim = see-through, for everyone the dart will miss
  const key = c + (dim ? 'd' : ''); if (cache[key]) return cache[key];
  const m = new T.MeshStandardMaterial({ color: c, roughness: .17, envMapIntensity: .7, emissive: c, emissiveIntensity: .34, transparent: !!dim, opacity: dim ? .38 : 1 }), e = new T.Color(c).multiplyScalar(.3);
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>',
    `float rim=smoothstep(.5,.95,1.-abs(dot(normalize(vViewPosition),normal)));outgoingLight=mix(outgoingLight,vec3(${e.r.toFixed(4)},${e.g.toFixed(4)},${e.b.toFixed(4)}),rim*.8);\n#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'rub' + c;
  return cache[key] = m;
}
function clear(c, a) { // see-through shell: shields and glass balloons
  const m = new T.MeshStandardMaterial({ color: c, roughness: .04, transparent: true, depthWrite: false, envMapIntensity: 1.2, emissive: c, emissiveIntensity: .12 });
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>',
    `float rim=pow(1.-abs(dot(normalize(vViewPosition),normal)),2.);diffuseColor.a=min(1.,mix(${a.toFixed(2)},.95,rim)+dot(totalSpecular,vec3(.2)));\n#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'clr' + a;
  return m;
}

/* ---------- shapes ---------- */
const deform = (g, f) => { const p = g.attributes.position, v = V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); f(v); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; };
const D = {
  ball: () => {},
  drop: v => { const t = (1 - v.y) / 2, k = 1 - .4 * Math.pow(t, 2.2); v.x *= k; v.z *= k; if (v.y < 0) v.y *= 1.18; },     // balloon, thin end down
  bean: v => { const k = 1 - .16 * v.y; v.x *= k; v.z *= k; },
  cube: v => { const k = Math.pow(Math.pow(Math.abs(v.x), 5) + Math.pow(Math.abs(v.y), 5) + Math.pow(Math.abs(v.z), 5), -.2); v.multiplyScalar(k * (.94)); },
  pill: v => { v.y = Math.sign(v.y) * Math.pow(Math.abs(v.y), .75); },
};
const S1 = {}, S2 = {};
const shape = (k, low) => S1[k + !!low] || (S1[k + !!low] = deform(new T.SphereGeometry(1, low ? 14 : 26, low ? 10 : 20), D[k])); // low: for small parts
const patch = k => S2[k] || (S2[k] = deform(new T.SphereGeometry(1.015, 22, 18, Math.PI / 2 - 1.0, 2.0, .72, 1.5).rotateX(-.5), D[k])); // where the face goes, tipped up to the camera
const G = { knot: new T.ConeGeometry(1, 1.4, 10), foot: deform(new T.SphereGeometry(1, 14, 10), v => { if (v.y < -.45) v.y = -.45; }) };

/* ---------- faces ---------- */
const dot = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }, arc = (g, x, y, r, a, b) => { g.beginPath(); g.arc(x, y, r, a, b); g.stroke(); };
const eye = (g, x, y, a, b) => { g.fillStyle = '#14122b'; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; dot(g, x + 5, y - 10, 6); g.fillStyle = '#14122b'; };
const wide = (g, x, y, r, p) => { g.fillStyle = '#fff'; dot(g, x, y, r); g.fillStyle = '#14122b'; g.lineWidth = 7; arc(g, x, y, r, 0, 7); dot(g, x, y, p); };
const DRAW = {
  smile(g) { eye(g, 88, 100, 15, 26); eye(g, 168, 100, 15, 26); arc(g, 128, 142, 32, .15, Math.PI - .15); },
  smug(g) { for (const x of [86, 170]) { g.beginPath(); g.arc(x, 100, 21, 0, Math.PI); g.fill(); g.beginPath(); g.moveTo(x - 28, 100); g.lineTo(x + 28, 100); g.stroke(); } g.beginPath(); g.moveTo(98, 160); g.quadraticCurveTo(134, 178, 164, 146); g.stroke(); },
  cool(g) { g.beginPath(); g.roundRect(48, 78, 72, 42, [6, 6, 22, 22]); g.roundRect(136, 78, 72, 42, [6, 6, 22, 22]); g.rect(44, 78, 168, 10); g.fill(); g.fillStyle = '#ffffffb0'; g.fillRect(60, 92, 20, 8); g.fillRect(148, 92, 20, 8); g.fillStyle = '#14122b'; arc(g, 138, 146, 26, .1, 2); },
  bored(g) { wide(g, 86, 102, 25, 0); wide(g, 170, 102, 25, 0); dot(g, 94, 94, 10); dot(g, 178, 94, 10); g.lineWidth = 10; g.beginPath(); g.moveTo(98, 164); g.lineTo(158, 160); g.stroke(); },
  tongue(g) { arc(g, 86, 108, 20, Math.PI + .2, -.2); eye(g, 170, 100, 15, 26); arc(g, 128, 136, 34, .1, Math.PI - .1); g.fillStyle = '#ff5a78'; g.beginPath(); g.ellipse(146, 172, 15, 20, 0, 0, 7); g.fill(); },
  joy(g) { arc(g, 86, 110, 21, Math.PI + .2, -.2); arc(g, 170, 110, 21, Math.PI + .2, -.2); g.beginPath(); g.moveTo(82, 136); g.quadraticCurveTo(128, 146, 174, 136); g.quadraticCurveTo(162, 196, 128, 196); g.quadraticCurveTo(94, 196, 82, 136); g.fill(); g.fillStyle = '#ff5a78'; g.beginPath(); g.ellipse(128, 184, 20, 9, 0, 0, 7); g.fill(); },
  scared(g) { wide(g, 82, 98, 32, 9); wide(g, 174, 98, 32, 9); g.lineWidth = 9; g.beginPath(); g.moveTo(88, 168); for (let i = 0; i <= 8; i++) g.lineTo(88 + i * 10, 162 + (i % 2 ? 9 : -6)); g.stroke(); },
  shock(g) { wide(g, 82, 94, 30, 13); wide(g, 174, 94, 30, 13); g.beginPath(); g.ellipse(128, 168, 20, 27, 0, 0, 7); g.fill(); },
  dizzy(g) { for (const x of [84, 172]) { g.lineWidth = 8; g.beginPath(); for (let a = 0; a < 14; a += .3) g.lineTo(x + Math.cos(a) * a * 1.9, 100 + Math.sin(a) * a * 1.9); g.stroke(); } g.beginPath(); g.moveTo(92, 164); g.bezierCurveTo(108, 146, 120, 180, 136, 162); g.bezierCurveTo(148, 150, 158, 172, 166, 160); g.stroke(); },
  dead(g) { g.lineWidth = 13; for (const x of [84, 172]) { g.beginPath(); g.moveTo(x - 20, 82); g.lineTo(x + 20, 120); g.moveTo(x + 20, 82); g.lineTo(x - 20, 120); g.stroke(); } g.beginPath(); g.ellipse(128, 166, 14, 18, 0, 0, 7); g.stroke(); },
};
const FACE = {};
for (const k in DRAW) { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = g.strokeStyle = '#14122b'; g.lineWidth = 11; g.lineCap = g.lineJoin = 'round'; DRAW[k](g);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; FACE[k] = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, map: t }); }

/* ---------- building ---------- */
const node = (p, x = 0, y = 0, z = 0) => { const g = new T.Object3D(); g.position.set(x, y, z); p.add(g); return g; };
const mesh = (geo, mat, p, sx, sy, sz, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); p.add(m); return m; };
const MOOD = { R: 'smile', G: 'cool', O: 'joy', V: 'tongue', P: 'smile', B: 'bored', Y: 'smug' };
const shieldM = clear(0x8fdcff, .12), white = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .3 });

class Person {
  constructor(e, scene) {
    this.e = e; this.scene = scene; const k = e.kind, c = this.c = COLOR[k], m = rubber(c), H = DartSim.KINDS[k].h;
    this.root = node(scene, e.x, 0, -e.y); this.tilt = node(this.root); this.parts = []; this.J = {}; this.mood = MOOD[k];
    const part = (geo, p, sx, sy, sz, x, y, z, size, grp, shadow) => { const q = mesh(typeof geo === 'string' ? shape(geo, Math.max(sx, sz) < .2) : geo, m, p, sx, sy, sz, x, y, z); q.castShadow = !!shadow; this.parts.push({ m: q, size, grp }); return q; };
    const joint = (n, p, x, y, z, stiff, give) => { this.J[n] = { o: node(p, x, y, z), x: 0, z: 0, vx: 0, vz: 0, k: stiff, g: give }; return this.J[n].o; };
    this.J.spine = { o: this.tilt, x: 0, z: 0, vx: 0, vz: 0, k: 110, g: -.1 };
    const face = (p, sh, sx, sy, sz, x, y, z) => { this.face = mesh(patch(sh), FACE[this.mood], p, sx, sy, sz, x, y, z); this.face.renderOrder = 3; };
    const legs = (p, y, w, r, fr, z = 0) => { for (const s of [-1, 1]) { const o = joint('leg' + (s < 0 ? 'L' : 'R') + (z || ''), p, s * w, y, z, 90, .3); part('pill', o, r, y * .5, r, 0, -y * .45, 0, .5, 'leg' + s + z); part(G.foot, o, fr * .85, fr * .8, fr * 1.2, 0, -y + fr * .36, fr * .3, .5, 'leg' + s + z); } };
    const arms = (p, y, w, r, len, hr) => { for (const s of [-1, 1]) { const o = joint(s < 0 ? 'armL' : 'armR', p, s * w, y, .02, 60, .5); part('pill', o, r, len * .5, r, 0, -len * .42, 0, .5, 'arm' + s); part('ball', o, hr, hr, hr, 0, -len * .92, 0, .5, 'arm' + s); } };
    const knot = (p, y, s = .06) => { const q = part(G.knot, p, s, s, s, 0, y, 0, 0, 'head'); q.rotation.x = Math.PI; };
    const T0 = this.tilt; let neck;
    if (k === 'R') { legs(T0, .4, .13, .1, .13); const h = this.hip = node(T0, 0, .36); part('pill', h, .25, .27, .21, 0, .25, 0, 1.3, 'body', 1); arms(h, .43, .25, .095, .3, .11);
      neck = joint('neck', h, 0, .5, 0, 90, .5); part('drop', neck, .37, .39, .36, 0, .46, 0, 1.4, 'head', 1); face(neck, 'drop', .37, .39, .36, 0, .46, 0); knot(neck, .87); }
    if (k === 'G') { legs(T0, .74, .1, .085, .12); const h = this.hip = node(T0, 0, .68); part('pill', h, .19, .38, .17, 0, .36, 0, 1.3, 'body', 1); arms(h, .66, .18, .08, .5, .1);
      neck = joint('neck', h, 0, .72, 0, 80, .45); part('drop', neck, .28, .44, .28, 0, .5, 0, 1.4, 'head', 1); face(neck, 'drop', .28, .44, .28, 0, .5, 0); knot(neck, .97); }
    if (k === 'O') { legs(T0, .22, .24, .12, .17); const h = this.hip = node(T0, 0, .74); part('ball', h, .66, .6, .62, 0, 0, 0, 2.3, 'body', 1); face(h, 'ball', .66, .6, .62, 0, 0, 0); arms(h, .1, .6, .08, .28, .1);
      neck = joint('neck', h, 0, .56, 0, 70, .7); for (const a of [-.5, 0, .5]) { const q = part('pill', neck, .055, .15, .055, Math.sin(a) * .14, .1, 0, a ? 0 : .5, 'head'); q.rotation.z = -a; } }
    if (k === 'V') { this.fixYaw = Math.atan2(e.ay, e.ax); this.hip = node(T0, 0, .44);
      for (const s of [-1, 1]) legsAt(s * .46); const b = part('pill', this.hip, .3, .74, .3, 0, 0, 0, 1.7, 'body', 1); b.rotation.z = Math.PI / 2; const b2 = part('ball', this.hip, .33, .33, .33, -.42, .03, 0, 1, 'body'); b2.castShadow = true;
      neck = joint('neck', this.hip, .6, .2, .03, 80, .5); neck.rotation.order = 'YXZ'; part('ball', neck, .33, .31, .33, 0, .16, 0, 1.3, 'head', 1); face(neck, 'ball', .33, .31, .33, 0, .16, 0);
      for (const s of [-1, 1]) { const q = part('pill', neck, .08, .19, .06, s * .24, .4, -.04, .5, 'head'); q.rotation.z = -s * .35; }
      const tl = joint('tail', this.hip, -.66, .16, 0, 60, 1); const q = part('pill', tl, .07, .18, .07, -.06, .14, 0, .5, 'tail'); q.rotation.z = .5; part('ball', tl, .1, .1, .1, -.1, .32, 0, .5, 'tail'); }
    if (k === 'P') { legs(T0, .15, .1, .07, .1); const h = this.hip = node(T0, 0, .42); part('bean', h, .29, .33, .27, 0, 0, 0, 1.4, 'body', 1); face(h, 'bean', .29, .33, .27, 0, 0, 0); arms(h, .02, .26, .05, .13, .06);
      neck = joint('neck', h, 0, .28, 0, 60, .8); for (const s of [-1, 1]) { const q = part('pill', neck, .075, .19, .06, s * .12, .16, 0, .5, 'head'); q.rotation.z = -s * .22; } }
    if (k === 'B') { legs(T0, .2, .2, .1, .15); const h = this.hip = node(T0, 0, .66); part('cube', h, .45, .5, .42, 0, 0, 0, 2, 'body', 1); face(h, 'cube', .45, .5, .42, 0, 0, 0); arms(h, .04, .44, .065, .22, .085);
      neck = joint('neck', h, 0, .46, 0, 70, .7); for (const s of [-1, 1]) part('ball', neck, .1, .1, .1, s * .33, .02, -.2, .5, 'head'); }
    if (k === 'Y') { const h = this.hip = node(T0, 0, .86); part('drop', h, .36, .37, .34, 0, 0, 0, 1.6, 'body', 1); face(h, 'drop', .36, .37, .34, 0, 0, 0);
      for (const s of [-1, 1]) { const o = joint(s < 0 ? 'armL' : 'armR', h, s * .3, .05, -.02, 90, .3); const w = part('ball', o, .07, .15, .13, 0, -.1, 0, .5, 'arm' + s); w.rotation.z = s * .2; const l = joint(s < 0 ? 'legL' : 'legR', h, s * .1, -.34, 0, 50, .9); part('pill', l, .055, .12, .055, 0, -.1, 0, .4, 'leg' + s); part(G.foot, l, .085, .08, .12, 0, -.22, .02, .4, 'leg' + s); }
      neck = joint('neck', h, 0, .36, 0, 80, .4); this.prop = node(neck, 0, .1); mesh(shape('ball'), white, this.prop, .06, .06, .06); for (const a of [0, Math.PI / 2]) { const q = mesh(shape('ball'), white, this.prop, .33, .018, .06); q.rotation.y = a; } }
    function legsAt(x) { for (const s of [-1, 1]) { const o = joint('leg' + s + x, T0, x, .3, s * .14, 90, .3); part('pill', o, .1, .17, .1, 0, -.12, 0, .5, 'leg' + s + x); } }
    if (e.shield) { this.sh = mesh(shape('ball'), shieldM, this.root, e.r / SIZE, (H * .5 + .12) / TALL, e.r / SIZE, 0, (H * .5 + .04) / TALL, 0); this.sh.renderOrder = 5; }
    this.top = H; this.ph = R() * 9; this.yaw = this.fixYaw || rr(-.2, .2); this.sq = 0; this.sv = 0; this.dizzy = 0; this.lx = e.x; this.ly = e.y; this.sx = this.sy = 0; this.grow = 0; this.delay = .05 + e.id * .03; this.swell = 0; this.style = e.id % 3; this.root.scale.setScalar(.001);
  }
  setFace(f) { if (this.f !== f) { this.f = f; this.face.material = FACE[f]; } }
  setDim(on) { if (this.dim === on) return; this.dim = on; const m = rubber(this.c, on); for (const p of this.parts) p.m.material = m; }
  kick(dx, dz) { this.sv -= 5; this.dizzy = 1; for (const n in this.J) { const j = this.J[n]; if (n === 'spine') continue; j.vz -= dx * j.g * 14; j.vx += dz * j.g * 14; } }
  // look: { aim: will be popped, taunt, T: time }
  update(dt, look) {
    const e = this.e, J = this.J, t = look.T + this.ph, s = Math.sin;
    this.delay -= dt; if (this.delay < 0 && this.grow < 1) { if (!this.grow) this.sv = 4; this.grow = Math.min(1, this.grow + dt * 4.5); }
    const vx = (e.x - this.lx) / Math.max(dt, 1e-3), vy = (e.y - this.ly) / Math.max(dt, 1e-3); this.lx = e.x; this.ly = e.y; this.sx += (vx - this.sx) * Math.min(1, dt * 18); this.sy += (vy - this.sy) * Math.min(1, dt * 18);
    const sp = e.orb ? 0 : Math.hypot(this.sx, this.sy), hit = e.state === 1; this.moving = sp;
    this.dizzy = Math.max(0, this.dizzy - dt); if (hit) this.swell = Math.min(1, this.swell + dt * 5);
    const P = { spine: [0, 0], neck: [0, 0] }; let bob = 0, yaw = this.yaw; const lean = e.kind === 'G' ? .06 : .1, up = e.kind === 'G' ? 2.9 : 2.6; // raised arms go up, not out, to stay inside the foot ring
    for (const n in J) if (!P[n]) P[n] = [0, 0]; const arm = (x, z) => { if (P.armL) { P.armL = [x, -z]; P.armR = [x, z]; } };
    arm(0, .22);
    if (hit) { const q = t * 60; P.spine = [0, s(q) * .03]; arm(0, up + s(q) * .1); }
    else if (e.orb) { P.spine = [.12, -s(t * 2) * .06]; for (const n of ['legL', 'legR']) P[n] = [.3 + s(t * 4 + (n === 'legL' ? 0 : 2)) * .3, 0]; arm(0, .5 + s(t * 14) * .5); yaw = cl(Math.atan2(vx, -vy), -1, 1) * .5; }
    else if (sp > .5) { const q = t * 22; P.spine = [cl(this.sy * .05, -lean, lean), cl(this.sx * .05, -lean, lean)]; if (P.armL) { P.armL = [s(q) * .3, -up]; P.armR = [-s(q) * .3, up]; } for (const n in J) if (n[0] === 'l') P[n] = [s(q + n.length + (n[3] === 'L' || n[3] === '-' ? 0 : 3)) * .35, 0]; }
    else if (look.taunt) { const q = t * 8; bob = Math.abs(s(q * .5)) * .2; arm(0, 2.1 + s(q) * .3); P.neck = [0, s(q * .5) * .16]; }
    else if (look.aim) { const q = t * 40; P.spine = [0, s(q) * .022]; P.neck = [0, s(q * 1.1) * .05]; arm(-.2, up + s(q) * .08); }
    else if (this.dizzy > 0) { const q = t * 5; P.spine = [s(q) * .05, Math.cos(q) * .05]; P.neck = [s(q + 1) * .2, Math.cos(q + 1) * .2]; }
    else { const q = t * [4.6, 2.2, 3.2][this.style], a = e.kind === 'G' ? .03 : .06; P.spine = [0, s(q * .5) * a]; P.neck = [0, -s(q * .5 + .5) * .1]; bob = -Math.abs(s(q * .5)) * .025; if (P.armL) { P.armL = [s(q * .5) * .35, -.2]; P.armR = [-s(q * .5) * .35, .2]; } if (P.tail) P.tail = [0, s(t * 9) * .35]; yaw += this.fixYaw === undefined ? s(q * .3) * .15 : 0; }
    this.setFace(hit ? 'dead' : look.taunt ? 'joy' : sp > .5 ? 'shock' : look.aim ? 'scared' : this.dizzy > 0 ? 'dizzy' : this.mood);
    const n = Math.max(1, Math.ceil(dt / .009)), h = dt / n;
    for (let i = 0; i < n; i++) { for (const k in J) { const j = J[k], p = P[k], tz = k === 'spine' ? -p[1] : p[1]; j.vx += ((p[0] - j.x) * j.k - j.vx * 7) * h; j.vz += ((tz - j.z) * j.k - j.vz * 7) * h; j.x += j.vx * h; j.z += j.vz * h; }
      this.sv += (-this.sq * 190 - this.sv * 9) * h; this.sq += this.sv * h; }
    for (const k in J) { const j = J[k], m = k[0] === 'a' ? 3 : k === 'spine' ? lean * 1.2 : .6; j.o.rotation.x = cl(j.x, -m, m); j.o.rotation.z = cl(j.z, -m, m); }
    if (this.fixYaw !== undefined) { this.J.neck.o.rotation.y = -this.fixYaw; this.root.rotation.y = this.fixYaw; } else this.root.rotation.y += (yaw - this.root.rotation.y) * Math.min(1, dt * 7);
    const q = cl(this.sq, -.2, .2) + s(t * 2.4) * .01, g = this.grow, gg = (g < 1 ? g * (1 + .3 * s(g * Math.PI)) : 1) * (1 + this.swell * .13 + (hit ? s(t * 70) * .015 : 0));
    this.root.scale.set((1 - q * .4) * gg * SIZE, (1 + q) * gg * TALL, (1 - q * .4) * gg * SIZE);
    this.tilt.position.y = Math.max(0, bob); this.root.position.set(e.x, e.orb ? .16 + s(t * 3) * .06 : 0, -e.y);
    if (this.prop) this.prop.rotation.y += dt * 28;
    if (this.sh) this.sh.visible = e.shield;
  }
  middle() { return this.hip.getWorldPosition(V()); }
  // the body bursts at once; arms and legs fly off and pop a moment later, a head floats up first
  burst(fx) {
    this.setDim(false);
    this.gone = true; this.root.updateWorldMatrix(true, true); const c = this.c, mid = this.middle(); mid.y += .15; if (this.sh) this.sh.visible = false;
    const pop = (p, k = 1) => { if (p.gone) return; p.gone = 1; const w = p.m.getWorldPosition(V()); p.m.removeFromParent(); if (p.size) fx.splat(w, c, p.size * k); };
    fx.splat(mid, c, 3); fx.confetti(mid, 14, 7, c);
    const head = this.parts.filter(p => p.grp === 'head'), floats = 'RG'.includes(this.e.kind); this.parts.filter(p => p.grp === 'body').forEach(p => pop(p));
    if (floats) { const n = this.J.neck.o; this.scene.attach(n); this.setFace('dead'); fx.float(n, .42, () => { head.forEach(p => pop(p)); n.removeFromParent(); fx.confetti(n.position.clone().add(V(0, .4, 0)), 14, 5, c); fx.snd('pop2'); }); }
    else { head.forEach(p => pop(p)); this.face.visible = false; if (this.prop) this.prop.visible = false; }
    const limbs = {}; this.parts.forEach(p => { if (!p.gone && p.grp !== 'head') (limbs[p.grp] = limbs[p.grp] || []).push(p); }); let t = .1;
    for (const g in limbs) { const a = R() * 6.28, v = V(Math.cos(a) * 2, rr(2.5, 4), Math.sin(a) * 2); for (const p of limbs[g]) { this.scene.attach(p.m); fx.fly(p.m, v, t + .04, () => pop(p, .8)); } fx.later(t, () => fx.snd('tick')); t += .05; }
    fx.later(.6, () => this.root.removeFromParent());
  }
  kill() { this.root.removeFromParent(); this.J.neck.o.removeFromParent(); this.parts.forEach(p => p.m.removeFromParent()); }
}
window.DartPeople = { Person, COLOR, FACE, rubber, clear, node, mesh, shape, V };
})();
