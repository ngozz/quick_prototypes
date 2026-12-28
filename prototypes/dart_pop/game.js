/* Dart Pop: scene, aim preview, effects, input and game flow. The rules live in sim.js. */
(function () {
'use strict';
const T = THREE, Sim = DartSim, LEVELS = DART_LEVELS, { CFG } = Sim, { Person, COLOR, clear, node, mesh, shape, V } = DartPeople;
const $ = i => document.getElementById(i), R = Math.random, rr = (a, b) => a + R() * (b - a), pick = a => a[R() * a.length | 0], cl = (v, a, b) => Math.max(a, Math.min(b, v));
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, W = CFG.W, D = CFG.D, DH = .7; // DH: how high the dart flies
const P3 = (x, y, h = DH) => V(x, h, -y);

/* ---------- renderer and light ---------- */
const rd = new T.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' });
let dpr = Math.min(devicePixelRatio || 1, 2); rd.setPixelRatio(dpr); rd.shadowMap.enabled = true; rd.shadowMap.type = T.PCFSoftShadowMap;
const sc = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, 1, 200);
const tex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
{ const e = new T.Scene(), card = (c, i, x, y, z, w, h) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); };
  e.background = new T.Color(0x9fc4e6); card(0xffffff, 9, -3, 6, 3, 2.6, 2.6); card(0xffffff, 3, 6, 3, 2, 1, 5); card(0xe8dcff, 1.4, 0, -6, 0, 14, 14);
  sc.environment = new T.PMREMGenerator(rd).fromScene(e, .02).texture; }
const sun = new T.DirectionalLight(0xfffaf0, 1.3); sun.position.set(-6, 16, 5); sun.target.position.set(0, 0, -5.5); sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 10, bottom: -10, near: 1, far: 40 }); sun.shadow.bias = -.001; sun.shadow.radius = 4;
const hemi = new T.HemisphereLight(0xffffff, 0xcfc4ff, .55); sc.add(sun, sun.target, hemi);
const down = (...stops) => tex(16, 512, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); stops.forEach(([p, c]) => q.addColorStop(p, c)); g.fillStyle = q; g.fillRect(0, 0, w, h); });
const checker = (a, b) => { const t = tex(256, 256, g => { g.fillStyle = a; g.fillRect(0, 0, 256, 256); g.fillStyle = b; g.fillRect(0, 0, 128, 128); g.fillRect(128, 128, 128, 128); }); t.wrapS = t.wrapT = T.RepeatWrapping; return t; };

/* ---------- two looks: the bright original, and night ---------- */
const LOOKS = {
  day: { sky: down([0, '#22b4fb'], [.35, '#4fdcff'], [1, '#a9f1ff']), sea: down([0, '#8fe0f7'], [.06, '#7cc8f3'], [.2, '#64b1ee'], [1, '#569fe4']), floor: checker('#f3f0ff', '#d3ccf8'), rail: 0xc98bff, wall: 0xdca6ff, slab: 0xcfa4ff, block: [0x9a7bff, 0x7f5cf0], env: .62, sun: 1.25, hemi: .55, cloud: 0xffffff, foot: .16, arrow: 0x17457f, star: false },
  night: { sky: down([0, '#191446'], [.5, '#231a5c'], [1, '#2f2470']), sea: down([0, '#2f2a78'], [.2, '#221d5c'], [1, '#17133f']), floor: checker('#3b3580', '#332d72'), rail: 0x5a45c4, wall: 0x7a5cf0, slab: 0x2a2460, block: [0xc9b8ff, 0xa892f0], env: .35, sun: 1.5, hemi: .75, cloud: 0x4a3f9c, foot: .5, arrow: 0xffffff, star: true },
};
let look = LOOKS.day;

/* ---------- arena: one floor tile is one unit, so pushes can be counted in tiles. The floor runs on past the thrower ---------- */
const flat = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: .4, envMapIntensity: .6 }, o));
const APRON = 10, floorM = flat(0xffffff, { roughness: .85 }), slabM = flat(0xffffff), wallM = flat(0xffffff, { roughness: .2, envMapIntensity: .8 }), railM = flat(0xffffff, { roughness: .2, envMapIntensity: .8 }), blockM = [flat(0xffffff, { roughness: .3 }), flat(0xffffff, { roughness: .3 })];
const seaM = new T.MeshBasicMaterial(), cloudM = [], bulbs = [], night = node(sc);
{ const len = D + APRON, geo = new T.PlaneGeometry(W * 2, len), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * W, uv.getY(i) * len / 2 - APRON / 2); // tiles start at the front rail
  const fl = new T.Mesh(geo, floorM); fl.rotation.x = -Math.PI / 2; fl.position.set(0, 0, -D + len / 2); fl.receiveShadow = true; sc.add(fl);
  const slab = new T.Mesh(new T.BoxGeometry(W * 2 + 1.2, .8, len + .6), slabM); slab.position.set(0, -.41, -D + len / 2 - .3); sc.add(slab);
  const tube = (x, z, l, side, y, r, m) => { const t = new T.Mesh(new T.CapsuleGeometry(r, l, 6, 16), m); if (side) t.rotation.z = Math.PI / 2; else t.rotation.x = Math.PI / 2; t.position.set(x, y, z); t.castShadow = t.receiveShadow = true; sc.add(t); };
  for (const s of [-1, 1]) { tube(s * (W + .3), -D + len / 2, len, 0, .3, .3, railM); tube(s * (W + .3), -D + len / 2, len, 0, .82, .27, wallM); }
  tube(0, -D - .3, W * 2, 1, .3, .3, railM); tube(0, -D - .3, W * 2, 1, .82, .27, wallM); tube(0, -D - .3, W * 2, 1, 1.3, .24, railM); tube(0, .2, W * 2, 1, .16, .2, railM);
  const sea = new T.Mesh(new T.PlaneGeometry(260, 110), seaM); sea.rotation.x = -Math.PI / 2; sea.position.set(0, -9, 21 - (D - 13)); sc.add(sea);
  const puffs = [0, 1, 2].map(k => tex(512, 256, (g, w, h) => { const p = [...Array(11)].map((_, i) => [w * (.12 + .076 * i), h * .8 - Math.sin(i / 10 * Math.PI) * h * (.2 + .17 * ((i * (k + 2) * 7) % 5) / 5), h * (.12 + .12 * Math.sin(i / 10 * Math.PI) + .05 * ((i * 3 + k) % 3) / 3)]);
    g.fillStyle = '#c9f1fb'; p.forEach(q => { g.beginPath(); g.arc(q[0], q[1] + 10, q[2], 0, 7); g.fill(); }); g.fillRect(w * .1, h * .8, w * .8, h * .13); g.fillStyle = '#fff'; p.forEach(q => { g.beginPath(); g.arc(q[0] - 4, q[1] - 7, q[2] * .93, 0, 7); g.fill(); }); }));
  for (let i = 0; i < 3; i++) cloudM.push(new T.MeshBasicMaterial({ map: puffs[i], transparent: true, depthWrite: false })); }
const clouds = [...Array(26)].map((_, i) => { const far = i < 18, m = new T.Mesh(new T.PlaneGeometry(2, 1), cloudM[i % 3]), s = rr(5, 9); m.scale.set(s, s * .8, 1); m.position.set(far ? -46 + i * 5.4 : rr(-34, 34), far ? s * .24 - 9.4 : rr(-3, 6), far ? -35 : -37); m.renderOrder = -5; sc.add(m); return m; });
// string lights and stars, only at night
{ const n = 40, im = new T.InstancedMesh(new T.SphereGeometry(.09, 10, 8), new T.MeshBasicMaterial(), n), o = new T.Object3D(); let i = 0;
  const put = (x, y, z) => { o.position.set(x, y, z); o.updateMatrix(); im.setMatrixAt(i, o.matrix); bulbs.push(new T.Color([0xffd630, 0xff7ad9, 0x6fd3ff, 0x7dffa8][i % 4])); im.setColorAt(i, bulbs[i]); i++; };
  for (let k = 0; k < 14; k++) for (const s of [-1, 1]) put(s * (W + .3), 1.13, 1.5 - k * (D + 1.5) / 13.4); for (let k = 0; k < 10; k++) put(-W + .4 + k * (W * 2 - .8) / 9, 1.58, -D - .3); im.count = i; im.frustumCulled = false; night.add(im); bulbs.mesh = im; }
function setLook(name) { look = LOOKS[name]; document.documentElement.classList.toggle('night', name === 'night'); sc.background = look.sky; seaM.map = look.sea; floorM.map = look.floor; floorM.envMapIntensity = look.env; floorM.needsUpdate = seaM.needsUpdate = true; railM.color.set(look.rail); wallM.color.set(look.wall); slabM.color.set(look.slab); blockM.forEach((m, i) => m.color.set(look.block[i])); cloudM.forEach(m => m.color.set(look.cloud)); sun.intensity = look.sun; hemi.intensity = look.hemi; hemi.groundColor.set(look.star ? 0x4a3a90 : 0xcfc4ff); night.visible = look.star; }

/* ---------- flat paint: everything drawn on the floor (foot rings, lane, blast rings, landing spots) ---------- */
class Paint {
  constructor(height, over, max = 30000) { this.h = height; this.n = 0; this.max = max; const g = this.g = new T.BufferGeometry(); this.p = new Float32Array(max * 3); this.c = new Float32Array(max * 4);
    g.setAttribute('position', new T.BufferAttribute(this.p, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('color', new T.BufferAttribute(this.c, 4).setUsage(T.DynamicDrawUsage));
    const m = this.m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, depthTest: !over, side: 2 })); m.frustumCulled = false; m.renderOrder = over ? 7 : 1; sc.add(m); this.k = new T.Color(); }
  begin() { this.n = 0; }
  col(c, a) { this.k.set(c); this.a = a; return this; }
  v(x, y) { const i = this.n++; if (i >= this.max) { this.n--; return; } this.p[i * 3] = x; this.p[i * 3 + 1] = this.h; this.p[i * 3 + 2] = -y; this.c[i * 4] = this.k.r; this.c[i * 4 + 1] = this.k.g; this.c[i * 4 + 2] = this.k.b; this.c[i * 4 + 3] = this.a; }
  quad(ax, ay, bx, by, cx, cy, dx, dy) { this.v(ax, ay); this.v(bx, by); this.v(cx, cy); this.v(ax, ay); this.v(cx, cy); this.v(dx, dy); }
  line(x0, y0, x1, y1, w) { const l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l * w / 2, ny = (x1 - x0) / l * w / 2; this.quad(x0 + nx, y0 + ny, x1 + nx, y1 + ny, x1 - nx, y1 - ny, x0 - nx, y0 - ny); }
  // outline of a round or long foot ring; dash = number of dashes
  shape(e, r) { const o = [], N = 40, a0 = Math.atan2(e.ay || 0, e.ax === undefined ? 1 : e.ax), l = e.l || 0; for (let i = 0; i < N; i++) { const a = (i + .5) / N * Math.PI * 2 - Math.PI / 2, s = Math.cos(a) >= 0 ? l : -l, x = Math.cos(a) * r + s, y = Math.sin(a) * r; o.push([e.x + x * Math.cos(a0) - y * Math.sin(a0), e.y + x * Math.sin(a0) + y * Math.cos(a0)]); } return o; }
  ring(e, r, w, dash) { const a = this.shape(e, r), b = this.shape(e, r - w), n = a.length; for (let i = 0; i < n; i++) { if (dash && Math.floor(i / n * dash * 2) % 2) continue; const j = (i + 1) % n; this.quad(a[i][0], a[i][1], a[j][0], a[j][1], b[j][0], b[j][1], b[i][0], b[i][1]); } }
  disc(e, r) { const a = this.shape(e, r), n = a.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.v(e.x, e.y); this.v(a[i][0], a[i][1]); this.v(a[j][0], a[j][1]); } }
  arrow(x, y, dx, dy, s) { this.v(x + dx * s, y + dy * s); this.v(x - dy * s * .8, y + dx * s * .8); this.v(x + dy * s * .8, y - dx * s * .8); }
  cross(x, y, s, w) { this.line(x - s, y - s, x + s, y + s, w); this.line(x - s, y + s, x + s, y - s, w); }
  end() { this.g.setDrawRange(0, this.n); for (const k of ['position', 'color']) { const a = this.g.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, this.n * a.itemSize); a.needsUpdate = true; } this.m.visible = this.n > 0; }
}
const ground = new Paint(.02, false), guide = new Paint(.05, true);

/* ---------- particles ---------- */
class Pool { constructor(geo, mat, n) { this.m = new T.InstancedMesh(geo, mat, n); this.m.frustumCulled = false; this.p = [...Array(n)].map(() => ({ l: 0 })); this.i = 0; this.o = new T.Object3D(); sc.add(this.m); for (let i = 0; i < n; i++) this.m.setColorAt(i, new T.Color(1, 1, 1)); }
  add(pos, vel, c, s, life, g = 9, drag = 1.5, spin = 8) { const i = this.i = (this.i + 1) % this.p.length, p = this.p[i]; p.x = pos.clone(); p.v = vel; p.s = s; p.l = p.L = life; p.g = g; p.d = drag; p.r = V(R() * 6, R() * 6, R() * 6); p.w = V(rr(-spin, spin), rr(-spin, spin), rr(-spin, spin)); this.m.setColorAt(i, new T.Color(c)); this.m.instanceColor.needsUpdate = true; }
  up(dt) { const o = this.o; this.p.forEach((p, i) => { if (p.l > 0) { p.l -= dt; p.v.y -= p.g * dt; p.v.multiplyScalar(Math.exp(-p.d * dt)); p.x.addScaledVector(p.v, dt); if (p.x.y < .04 && p.v.y < 0) { p.x.y = .04; p.v.set(p.v.x * .5, -p.v.y * .2, p.v.z * .5); p.w.multiplyScalar(.7); }
      p.r.addScaledVector(p.w, dt); o.position.copy(p.x); o.rotation.set(p.r.x, p.r.y, p.r.z); o.scale.setScalar(p.s * Math.min(1, Math.max(0, p.l) / p.L * 4)); } else o.scale.setScalar(0); o.updateMatrix(); this.m.setMatrixAt(i, o.matrix); }); this.m.instanceMatrix.needsUpdate = true; } }
const conf = new Pool(new T.BoxGeometry(.055, .18, .055), new T.MeshBasicMaterial(), 420), glassP = new Pool(new T.TetrahedronGeometry(.15), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .85 }), 120), puff = new Pool(new T.SphereGeometry(.5, 10, 8), new T.MeshBasicMaterial({ transparent: true, opacity: .9 }), 110);
const star = (n, k) => tex(256, 256, g => { g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i / n * Math.PI, r = i % 2 ? 62 + ((i * 7 + k * 5) % 5) * 6 : 94 + ((i * 5 + k * 3) % 7) * 5; g.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } g.fill(); });
const starT = [star(15, 0), star(17, 1), star(19, 2)], bitT = [star(5, 1), star(6, 2)];
const spr = [...Array(220)].map(() => { const m = new T.Sprite(new T.SpriteMaterial({ transparent: true, depthWrite: false })); m.visible = false; m.renderOrder = 6; sc.add(m); return { m, l: 0 }; }); let si = 0;
function sprite(map, c, p, v, s0, s1, life, op = .85, g = 0) { const o = spr[si = (si + 1) % spr.length], m = o.m.material; m.map = map; m.color.set(c); m.rotation = R() * 6; m.needsUpdate = true; o.m.position.copy(p); o.m.visible = true; Object.assign(o, { v, s0, s1, l: life, L: life, op, g, w: rr(-5, 5) }); }
function splat(p, c, s) { sprite(pick(starT), c, p, V(0, 0, 0), s * .5, s * 1.1, .17, .9); if (s < .8) return;
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28 + R(), k = Math.sqrt(s), v = V(Math.cos(a) * rr(2, 4) * k, rr(1, 3), Math.sin(a) * rr(2, 4) * k); sprite(pick(bitT), c, p.clone().addScaledVector(v, .04), v, s * rr(.2, .34), s * .08, rr(.3, .5), .95, 7); } }
const CONF = [0xff3355, 0xffd630, 0x4b9bff, 0x3fe85c, 0xff7bdc, 0xff9526];
function confetti(p, n, sp = 7, c) { for (let i = 0; i < n; i++) { const a = R() * 6.28, b = Math.acos(rr(-1, 1)), v = rr(.5, 1) * sp; conf.add(p, V(Math.sin(b) * Math.cos(a) * v, Math.cos(b) * v + 1.5, Math.sin(b) * Math.sin(a) * v), c && R() < .5 ? c : pick(CONF), rr(.8, 1.2), rr(.7, 1.2), 7, 2.4); } }
const waves = []; const wave = (x, y, r, c) => waves.push({ x, y, r, c, t: 0 });
const timers = [], later = (t, f) => timers.push({ t, f }), loose = [];
const fx = { splat, confetti, later, snd: k => snd(k), float: (o, t, end) => { const v = V(rr(-.4, .4), 3.4, 0); loose.push({ o, v, w: rr(-2, 2), g: 2, l: t, end }); }, fly: (o, v, t, end) => loose.push({ o, v: v.clone(), w: rr(-9, 9), g: 13, l: t, end }) };

/* ---------- things on the floor ---------- */
const steel = flat(0xeef2ff, { metalness: .25, roughness: .25, envMapIntensity: 1.1 }), dark = flat(0x4a4590), glassM = clear(0x6fdcff, .3);
const tntT = tex(512, 128, g => { g.fillStyle = '#ff3355'; g.fillRect(0, 0, 512, 128); g.fillStyle = '#fff'; g.fillRect(0, 24, 512, 80); g.fillStyle = '#251f52'; g.font = '900 72px "Lilita One",Arial Black,sans-serif'; g.textAlign = 'center'; for (const x of [0, 128, 256, 384, 512]) g.fillText('TNT', x, 90); });
class Prop {
  constructor(e) { this.e = e; const g = this.g = node(sc, e.x, 0, -e.y); g.scale.setScalar(1.1); this.w = this.wv = 0; this.ph = R() * 6;
    if (e.type === 'glass') { this.b = node(g, 0, .68); mesh(shape('ball'), glassM, this.b, .54, .56, .54).renderOrder = 4; this.gem = mesh(new T.OctahedronGeometry(.24), flat(0xffffff, { emissive: 0x7fdcff, emissiveIntensity: .8 }), this.b, .75, 1, .75); mesh(new T.CylinderGeometry(.2, .26, .14, 16), flat(0xbfe9ff), g, 1, 1, 1, 0, .07); }
    else { this.b = node(g); const c = mesh(new T.CylinderGeometry(.45, .42, .92, 22), flat(0xffffff, { map: tntT, roughness: .35 }), this.b, 1, 1, 1, 0, .48); c.castShadow = true; for (const y of [.06, .9]) mesh(new T.TorusGeometry(.45, .05, 8, 24), dark, this.b, 1, 1, 1, 0, y).rotation.x = Math.PI / 2; mesh(new T.CylinderGeometry(.44, .44, .05, 22), flat(0xd81f40), this.b, 1, 1, 1, 0, .94); mesh(new T.CylinderGeometry(.03, .03, .26, 8), flat(0xf2e2b8), this.b, 1, 1, 1, .05, 1.08).rotation.z = -.35; this.fz = node(this.b, .1, 1.24); mesh(new T.OctahedronGeometry(.1), new T.MeshBasicMaterial({ color: 0xffe14d }), this.fz, 1, 1, 1); } }
  update(dt, aim, t) { const e = this.e; this.wv += (-this.w * 120 - this.wv * 5) * dt; this.w += this.wv * dt; this.g.position.set(e.x, 0, -e.y); const jig = aim || e.state === 1 ? Math.sin(t * 40) * .03 : 0; this.b.scale.setScalar(1 + jig + (e.state === 1 ? .08 : 0));
    if (this.gem) { this.b.rotation.z = cl(this.w, -.3, .3); this.gem.rotation.y += dt * 2; } else { this.fz.rotation.set(t * 9, t * 7, 0); if (R() < dt * 16) conf.add(this.fz.getWorldPosition(V()), V(rr(-1, 1), rr(1, 2), rr(-1, 1)), pick([0xffe14d, 0xff8a14]), .3, .3, 6, 1); } }
  kill() { this.g.removeFromParent(); } }
function makeBox(b) { const g = node(sc, b.x, 0, -b.y); g.rotation.y = Math.atan2(b.s, b.c);
  if (b.type === 'spike') { mesh(new T.BoxGeometry(b.w, .12, b.d), flat(0xc21f45, { emissive: 0xc21f45, emissiveIntensity: .35 }), g, 1, 1, 1, 0, .06).receiveShadow = true; const nx = Math.round(b.w / .36), nz = Math.max(1, Math.round(b.d / .35)); for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) mesh(new T.ConeGeometry(.13, .46, 12), steel, g, 1, 1, 1, (i + .5) / nx * b.w - b.w / 2, .34, (k + .5) / nz * b.d - b.d / 2); }
  if (b.type === 'block') { const n = Math.max(1, Math.round(b.w)), w = b.w / n, [m, m2] = blockM; for (let i = 0; i < n; i++) mesh(new T.BoxGeometry(w * .97, .85, b.d), i % 2 ? m : m2, g, 1, 1, 1, (i + .5) * w - b.w / 2, .43).castShadow = true; }
  if (b.type === 'mirror') { const gl = flat(0x9ff0ff, { roughness: .02, metalness: .3, envMapIntensity: 1.6, emissive: 0x2f9fd0, emissiveIntensity: .5 }), fr = flat(0xffffff, { roughness: .3 }); mesh(new T.BoxGeometry(b.w - .1, .85, .13), gl, g, 1, 1, 1, 0, .5).castShadow = true; mesh(new T.BoxGeometry(b.w, .1, b.d), fr, g, 1, 1, 1, 0, .05); mesh(new T.BoxGeometry(b.w, .1, b.d), fr, g, 1, 1, 1, 0, .97); for (const s of [-1, 1]) mesh(new T.BoxGeometry(.1, 1, b.d), fr, g, 1, 1, 1, s * (b.w / 2 - .05), .5); }
  return g; }

/* ---------- dart ---------- */
function makeDart() { const top = new T.Object3D(), g = node(top, 0, 0, .72), q = (geo, m, z) => { const o = mesh(geo, m, g, 1, 1, 1, 0, 0, z); o.rotation.x = -Math.PI / 2; return o; }; // the tip is at the origin
  q(new T.ConeGeometry(.07, .42, 12), flat(0x8296b8, { metalness: .5, roughness: .25 }), -.5); q(new T.CylinderGeometry(.11, .08, .26, 14), flat(0x17457f), -.18); q(new T.CylinderGeometry(.08, .11, .36, 14), flat(0xff3355, { roughness: .25, emissive: 0xff3355, emissiveIntensity: .25 }), .12);
  for (let i = 0; i < 4; i++) { const f = mesh(new T.BoxGeometry(.025, .24, .34), flat(i % 2 ? 0x4bb8ff : 0xffd630, { emissive: i % 2 ? 0x4bb8ff : 0xffd630, emissiveIntensity: .25 }), g, 1, 1, 1, Math.cos(i * 1.57 + .78) * .13, Math.sin(i * 1.57 + .78) * .13, .44); f.rotation.z = i * 1.57 + .78 - 1.57; }
  return top; }
const pad = node(sc, CFG.OX, -.3, -CFG.OY); mesh(new T.CylinderGeometry(.95, 1.05, .28, 40), flat(0x3a3277), pad, 1, 1, 1).receiveShadow = true; { const t = mesh(new T.TorusGeometry(.95, .07, 10, 44), flat(0x7a5cf0, { roughness: .25 }), pad, 1, 1, 1, 0, .14); t.rotation.x = Math.PI / 2; }
const DART = 1.7, held = makeDart(); held.scale.setScalar(DART); sc.add(held);
const stuck = []; let flying = null, kick = 0;
const streak = new T.Mesh(new T.ConeGeometry(.1, 1, 10, 1, true), new T.MeshBasicMaterial({ color: 0xfff3a0, transparent: true, opacity: .6, depthWrite: false })); streak.visible = false; sc.add(streak);
const point = (o, dx, dy) => { o.rotation.set(0, Math.atan2(-dx, dy), 0); };
// numbered marks above everyone who will pop
const badge = (txt, bg, draw) => new T.SpriteMaterial({ depthTest: false, depthWrite: false, map: tex(96, 96, g => { g.fillStyle = '#171335'; g.beginPath(); g.arc(48, 48, 46, 0, 7); g.fill(); g.fillStyle = bg; g.beginPath(); g.arc(48, 48, 38, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = '400 54px "Lilita One",Arial Black,sans-serif'; g.textAlign = 'center'; draw ? draw(g) : g.fillText(txt, 48, 67); }) });
let BADGE = null; const marks = [...Array(24)].map(() => { const m = new T.Sprite(); m.visible = false; m.renderOrder = 9; sc.add(m); return m; });
const makeBadges = () => { BADGE = { n: [...Array(16)].map((_, i) => badge(i + 1, '#ff3355')), sh: badge('', '#3d9bff', g => { g.beginPath(); g.moveTo(48, 24); g.lineTo(68, 32); g.quadraticCurveTo(68, 58, 48, 72); g.quadraticCurveTo(28, 58, 28, 32); g.closePath(); g.fill(); g.strokeStyle = '#3d9bff'; g.lineWidth = 5; g.beginPath(); g.moveTo(52, 24); g.lineTo(44, 44); g.lineTo(53, 50); g.lineTo(46, 72); g.stroke(); }) }; };

/* ---------- sound ---------- */
let AC, muted = false; const lastS = {};
function snd(k) { if (muted || !AC || AC.state !== 'running') return; const t = AC.currentTime; if (t - (lastS[k] || 0) < .025) return; lastS[k] = t;
  const tone = (ty, f0, f1, d, v, at = 0) => { const o = AC.createOscillator(), g = AC.createGain(); o.type = ty; o.frequency.setValueAtTime(f0, t + at); o.frequency.exponentialRampToValueAtTime(f1, t + at + d); g.gain.setValueAtTime(v, t + at); g.gain.exponentialRampToValueAtTime(.001, t + at + d); o.connect(g).connect(AC.destination); o.start(t + at); o.stop(t + at + d); };
  const noise = (d, f, q, v, ty = 'bandpass') => { const b = AC.createBuffer(1, AC.sampleRate * d, AC.sampleRate), a = b.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = (R() * 2 - 1) * Math.pow(1 - i / a.length, 2); const s = AC.createBufferSource(), l = AC.createBiquadFilter(), g = AC.createGain(); l.type = ty; l.frequency.value = f; l.Q.value = q; g.gain.value = v; s.buffer = b; s.connect(l).connect(g).connect(AC.destination); s.start(t); };
  const p = rr(.94, 1.06), up = 1 + combo * .1;
  ({ pop() { noise(.14, 1100 * p, .6, 1); tone('sine', 420 * up, 80, .16, .5); }, stab() { tone('sine', 500 * up, 900 * up, .07, .2); noise(.05, 2600, 1, .3); }, tick() { noise(.05, 2600 * p, 1, .25); tone('sine', 800 * p, 240, .05, .1); }, pop2() { noise(.1, 2100 * p, .7, .5); tone('sine', 760 * p, 130, .11, .3); }, throw() { noise(.18, 900, 1.2, .4); }, push() { tone('sine', 260 * p, 480 * p, .12, .1); }, bump() { tone('sine', 330 * p, 180, .09, .1); },
    glass() { noise(.35, 5200, 2, .7, 'highpass'); [2100, 2900, 3700].forEach((f, i) => tone('triangle', f, f * .9, .25, .09, i * .03)); }, tnt() { noise(.6, 240, .5, 1.6, 'lowpass'); tone('sine', 150, 32, .5, .8); }, shield() { tone('triangle', 900, 1700, .12, .25); noise(.12, 4000, 2, .3); }, bounce() { tone('triangle', 1500, 2300, .13, .25); }, stick() { tone('square', 170, 70, .07, .12); },
    win() { [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, .25, .22, i * .1)); }, lose() { [330, 294, 247].forEach((f, i) => tone('triangle', f, f * .96, .25, .2, i * .15)); }, click() { tone('sine', 700, 900, .05, .12); } })[k]?.(); }
const buzz = n => { try { navigator.vibrate?.(n); } catch { /* not supported */ } };

/* ---------- game flow ---------- */
let S, people = [], props = [], boxes = [], views = [], lvl = 0, state = 'play', combo = 0, shake = 0, slow = 0, revived = false, T0 = 0, endT = 0, done = {}, help = 'simple', view = 'classic', lookName = 'day', paused = false;
let aim = null, plan = null, planKey = null; // aim: { a: angle, no: cancelled }
const HELP = { simple: 'simple', full: 'full', lane: 'lane only' }, KEY = 'dart_pop'; try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); lvl = cl(s.lvl | 0, 0, LEVELS.length - 1); done = s.done || {}; muted = !!s.muted; if (HELP[s.help]) help = s.help; if (s.view === 'top') view = 'top'; if (s.look === 'night') lookName = 'night'; } catch { /* storage blocked */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ lvl, done, muted, help, view, look: lookName })); } catch { /* storage blocked */ } };
const hud = () => { $('lv').textContent = 'Level ' + (lvl + 1); $('dn').textContent = S.darts; $('dp').classList.toggle('low', S.darts < 2); $('dp').setAttribute('aria-label', S.darts + ' darts left'); };
function big(t, stay) { const b = $('big'); b.textContent = t; b.className = ''; void b.offsetWidth; b.className = stay ? 'stay' : 'go'; }
function load(i) {
  people.forEach(m => m.kill()); props.forEach(p => p.kill()); boxes.forEach(b => b.removeFromParent()); stuck.splice(0).forEach(s => s.removeFromParent()); timers.length = waves.length = 0; loose.splice(0).forEach(l => l.o.removeFromParent()); if (flying) flying.removeFromParent(); flying = null; streak.visible = false;
  lvl = i; const L = LEVELS[i]; S = Sim.makeSim(L, on); state = 'play'; combo = endT = slow = 0; revived = false; aim = plan = planKey = null;
  people = []; props = []; views = S.ents.map(e => { const v = e.type === 'man' ? new Person(e, sc) : new Prop(e); (e.type === 'man' ? people : props).push(v); return v; }); boxes = S.boxes.map(makeBox);
  $('sheet').hidden = true; $('big').className = ''; const t = $('tip'); if (L.tip) { t.innerHTML = `<b>${L.tip[0]}</b>${L.tip[1]}`; t.className = ''; } else t.className = 'off'; hud(); save();
}
function on(k, a, b, c) {
  if (k === 'fire') { flying = makeDart(); flying.scale.setScalar(DART); sc.add(flying); streak.visible = true; combo = 0; snd('throw'); }
  if (k === 'hit') { views[a.id].sv += 3; sprite(pick(bitT), 0xffffff, P3(a.x, a.y, DH + .3), V(0, 0, 0), .4, 1.1, .14, .95); combo++; snd('stab'); buzz(8); shake = Math.min(.2, shake + .03); }
  if (k === 'pop') { views[a.id].burst(fx); wave(a.x, a.y, CFG.RING, COLOR[a.kind]); snd('pop'); buzz(15); shake = Math.min(.35, shake + .1); popped++; if (popped >= 3) big((popped >= 7 ? 'Party! ' : popped >= 5 ? 'Wow! ' : 'Super! ') + '×' + popped); }
  if (k === 'push') { const v = views[a.id]; if (v.kick) v.kick(b, -c); else v.wv += b * 6; snd('push'); }
  if (k === 'bump') { snd('bump'); for (const e of [a, b]) { const v = views[e.id]; if (v.kick) v.sv -= 1.5; else v.wv += 2; } }
  if (k === 'shield') { const p = P3(a.x, a.y, .8); for (let i = 0; i < 16; i++) { const q = i / 16 * 6.28; glassP.add(p, V(Math.cos(q) * 4, rr(1, 4), Math.sin(q) * 4), 0xbfe8ff, .8, .5, 10); } sprite(starT[0], 0xd6f3ff, p, V(0, 0, 0), 1, 2, .18, .7); snd('shield'); shake += .06; }
  if (k === 'glass') { views[a.id].g.visible = false; const p = P3(a.x, a.y, .6); for (let i = 0; i < 40; i++) { const q = i / 40 * 6.283, u = rr(8, 13); glassP.add(p, V(Math.cos(q) * u, rr(0, 2), Math.sin(q) * u), 0xd8f6ff, rr(.7, 1.3), .32, 2, 3); } sprite(starT[1], 0xe4faff, p, V(0, 0, 0), 1.4, 3.6, .2, .8); wave(a.x, a.y, CFG.GLASS, 0x8fe9ff); snd('glass'); shake += .15; buzz(25); }
  if (k === 'tnt') { views[a.id].g.visible = false; const p = P3(a.x, a.y, .7); for (let i = 0; i < 30; i++) { const q = R() * 6.28, u = rr(2, 8); puff.add(p, V(Math.cos(q) * u, rr(0, 5), Math.sin(q) * u), pick([0xffffff, 0xffd630, 0xff9526, 0xff4b2b]), rr(.7, 1.6), rr(.3, .65), -1, 3.6); } sprite(starT[2], 0xffd630, p, V(0, 0, 0), 2, 5.4, .22, .95); wave(a.x, a.y, CFG.TNT, 0xff9526); snd('tnt'); shake += .45; buzz(60); }
  if (k === 'bounce') { snd('bounce'); sprite(starT[0], 0xffffff, P3(a.x, a.y), V(0, 0, 0), .4, 1.2, .15, .9); }
  if (k === 'dartEnd') { streak.visible = false; const f = flying; flying = null; popped = 0; if (b === 'tnt') f.removeFromParent(); else { f.position.copy(P3(a.x + a.dx * .12, a.y + a.dy * .12)); point(f, a.dx, a.dy); f.userData.w = 1; stuck.push(f); if (stuck.length > 8) stuck.shift().removeFromParent(); snd('stick'); sprite(bitT[0], 0xffffff, P3(a.x, a.y), V(0, 0, 0), .4, .9, .15, .9); } }
}
let popped = 0;
function throwDart(a) { if (state !== 'play' || Sim.busy(S) || !Sim.fire(S, a)) return false; kick = 1; $('tip').className = 'off'; hud(); return true; }
function finish(win) {
  state = win ? 'win' : 'lose'; aim = null; const sh = $('sheet'), show = ms => setTimeout(() => { if (state === (win ? 'win' : 'lose')) sh.hidden = false; }, ms);
  if (win) { done[lvl] = 1; save(); snd('win'); big('Level complete!', 1); for (let i = 0; i < 4; i++) later(i * .16, () => confetti(V(rr(-3, 3), rr(2, 4), rr(-8, -3)), 40, 9)); sh.innerHTML = '<button class="btn" id="nx">' + (lvl < LEVELS.length - 1 ? 'Next level' : 'Play again from 1') + '</button>'; show(600); $('nx').onclick = () => { snd('click'); load((lvl + 1) % LEVELS.length); }; }
  else { snd('lose'); const n = Sim.menLeft(S); big(n < 3 ? 'So close!' : 'Out of darts', 1); sh.innerHTML = `<p>${n} balloon${n > 1 ? 's' : ''} left</p>` + (revived ? '' : '<button class="btn" id="rv">Get +2 darts</button>') + '<button class="btn alt" id="rt">Try again</button>'; show(800);
    if ($('rv')) $('rv').onclick = () => { revived = true; S.darts += 2; state = 'play'; sh.hidden = true; $('big').className = ''; hud(); snd('click'); }; $('rt').onclick = () => { snd('click'); load(lvl); }; }
}

/* ---------- input: hold to aim, let go to throw, drag below the dart to cancel ---------- */
const ray = new T.Raycaster(), ndc = new T.Vector2(), plane = new T.Plane(V(0, 1, 0), -DH), hitV = V();
let pid = null, offset = 0, wanted = null;
function floorAt(ev) { ndc.set(ev.clientX / innerWidth * 2 - 1, 1 - ev.clientY / innerHeight * 2); ray.setFromCamera(ndc, cam); ray.ray.intersectPlane(plane, hitV); return hitV; }
// touching a body aims at that body, even at its head
function bodyAt() { const o = ray.ray.origin, d = ray.ray.direction; let best = null, bt = 1e9;
  for (const e of S.ents) { if (e.state) continue; const t = (-e.y - o.z) / d.z, x = o.x + d.x * t, h = o.y + d.y * t, top = e.type === 'man' ? Sim.KINDS[e.kind].h : 1.1; if (h > -.3 && h < top + .15 && Math.abs(x - e.x) < e.r + Math.abs(e.ax) * e.l && t < bt) { bt = t; best = Sim.angleTo(x, e.y); } }
  return best; }
function aimAt(ev, first) { const p = floorAt(ev); if (-p.z < CFG.OY + .5) return aim = { a: aim ? aim.a : 0, no: true }; const a = Sim.angleTo(p.x, -p.z); if (first) { const b = bodyAt(); offset = b === null ? 0 : b - a; } aim = { a: Sim.clampAngle(a + offset), no: false }; }
const C = $('c');
C.addEventListener('pointerdown', e => { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch { /* no sound */ } } AC?.resume(); if (state !== 'play' || pid !== null) return; pid = e.pointerId; try { C.setPointerCapture(pid); } catch { /* synthetic event */ } aim = null; aimAt(e, true); });
C.addEventListener('pointermove', e => { if (e.pointerId === pid) aimAt(e); });
C.addEventListener('pointerup', e => { if (e.pointerId !== pid) return; pid = null; const a = aim; aim = null; if (a && !a.no && state === 'play') { if (!throwDart(a.a) && S.darts > 0) wanted = { a: a.a, t: .7 }; } }); // a tap during the last slide waits for it to finish
C.addEventListener('pointercancel', () => { pid = null; aim = null; });
C.addEventListener('contextmenu', e => e.preventDefault());
$('again').onclick = () => { snd('click'); load(lvl); };
const menu = o => { paused = o; $('menu').hidden = !o; if (!o) return; $('snd').textContent = 'Sound: ' + (muted ? 'off' : 'on'); $('help').textContent = 'Guide: ' + HELP[help]; $('view').textContent = 'Camera: ' + (view === 'top' ? 'top' : 'original'); $('look').textContent = 'Look: ' + lookName; $('grid').innerHTML = LEVELS.map((_, i) => `<button data-i="${i}" class="${i === lvl ? 'cur' : done[i] ? 'done' : ''}">${i + 1}</button>`).join(''); };
$('pause').onclick = () => menu(true); $('resume').onclick = () => menu(false); $('snd').onclick = () => { muted = !muted; save(); menu(true); }; $('help').onclick = () => { const k = Object.keys(HELP); help = k[(k.indexOf(help) + 1) % k.length]; save(); menu(true); };
$('view').onclick = () => { view = view === 'top' ? 'classic' : 'top'; save(); fit(); menu(true); }; $('look').onclick = () => { lookName = lookName === 'day' ? 'night' : 'day'; setLook(lookName); save(); menu(true); };
$('grid').onclick = e => { const i = e.target.dataset.i; if (i != null) { load(+i); menu(false); } };

/* ---------- camera: low and wide like the original, or high and flat. The whole arena and the dart always fit ---------- */
const camP = V(), camL = V(), VIEWS = { classic: { up: .785, fov: 46, wide: 42, top: 84, bottom: 84 }, top: { up: 1.05, fov: 26, wide: 26, top: 72, bottom: 92 } };
function fit() {
  const w = innerWidth, h = innerHeight, c = VIEWS[view], pt = V(), top = 1 - 2 * c.top / h, bot = -1 + 2 * c.bottom / h; rd.setPixelRatio(dpr); rd.setSize(w, h, false); cam.aspect = w / h; cam.fov = h > w ? c.fov : c.wide; const dir = V(0, Math.sin(c.up), Math.cos(c.up)); let z = -D / 2;
  const pts = [[-W - .5, .3, 0], [W + .5, .3, 0], [0, 2.6, -D + .5], [W + .5, 1.5, -D - .5], [0, 0, -CFG.OY + .9]];
  cam.updateProjectionMatrix();
  for (let d = 10; d < 90; d += .3) { let lo = 9, hi = -9, wide = 0; for (let k = 0; k < 8; k++) { camL.set(0, 0, z); camP.copy(camL).addScaledVector(dir, d); cam.position.copy(camP); cam.lookAt(camL); cam.updateMatrixWorld(); lo = 9; hi = -9; wide = 0; for (const p of pts) { pt.set(p[0], p[1], p[2]).project(cam); lo = Math.min(lo, pt.y); hi = Math.max(hi, pt.y); wide = Math.max(wide, Math.abs(pt.x)); } z -= ((lo + hi) / 2 - (top + bot) / 2) * d * Math.tan(cam.fov * Math.PI / 360) * .9; } if (wide < 1 && hi - lo <= top - bot) break; }
}
addEventListener('resize', fit);

/* ---------- the aim preview ---------- */
function drawGuide(t) {
  const full = help === 'full', all = help !== 'lane'; // simple: the lane, who pops, and one arrow per balloon that gets pushed. full adds blast rings, landing spots and the order
  guide.begin(); marks.forEach(m => m.visible = false); if (!plan) return guide.end();
  const pops = new Map(plan.pops.map((p, i) => [p.id, i])), now = Sim.menLeft(S);
  // blast rings
  if (full) for (const r of plan.rings) { const c = r.type === 'pop' ? 0xffb14a : r.type === 'glass' ? 0x8fe9ff : 0xff4b5f, one = { x: r.x, y: r.y }; guide.col(c, r.type === 'pop' ? .07 : .13).disc(one, r.r); guide.col(c, r.type === 'pop' ? .55 : .9).ring(one, r.r, .05, r.type === 'pop' ? 0 : 10); }
  // the lane
  const L = plan.lane; for (let i = 1; i < L.length; i++) { const [x0, y0] = L[i - 1], [x1, y1] = L[i], l = Math.hypot(x1 - x0, y1 - y0), dx = (x1 - x0) / l, dy = (y1 - y0) / l; guide.col(0xffffff, .55).line(x0, y0, x1, y1, .2); guide.col(0xff1f4b, 1); for (let s = (t * 2) % .6 - .6; s < l; s += .6) { const p = Math.max(0, s), q = Math.min(l, s + .36); if (q > p) guide.line(x0 + dx * p, y0 + dy * p, x0 + dx * q, y0 + dy * q, .1); } }
  const e = L[L.length - 1]; guide.col(0xffffff, .9).disc({ x: e[0], y: e[1] }, .2); guide.col(0xff1f4b, 1).disc({ x: e[0], y: e[1] }, .13);
  // where everybody slides to
  if (all && !full) for (const m of plan.moves) { const q = S.ents[m.id], d = Math.hypot(m.x - q.x, m.y - q.y); if (m.gone || d < .35) continue; const dx = (m.x - q.x) / d, dy = (m.y - q.y) / d; guide.col(look.arrow, .8).line(q.x, q.y, m.x - dx * .3, m.y - dy * .3, .12); guide.arrow(m.x - dx * .38, m.y - dy * .38, dx, dy, .38); }
  if (full) for (const m of plan.moves) { const q = S.ents[m.id], c = q.type === 'glass' ? 0x8fe9ff : COLOR[q.kind], p = m.path, dead = m.gone; guide.col(c, .95); for (let i = 1; i < p.length; i++) guide.line(p[i - 1][0], p[i - 1][1], p[i][0], p[i][1], .11);
    const g = { x: m.x, y: m.y, ax: q.ax, ay: q.ay, l: q.l }, r = plan.after.ents[m.id].r; guide.col(0x171335, .45).disc(g, r); guide.col(c, .62).disc(g, r); guide.col(dead ? 0xff3355 : 0xffffff, .95).ring(g, r, .06); if (dead) guide.col(0xffffff, 1).cross(m.x, m.y, .17, .1); }
  // foot rings of everybody who pops, and numbers above them
  let k = 0; const mark = (id, mat, s) => { const v = views[id], q = S.ents[id], m = marks[k++]; if (!m) return; m.material = mat; m.visible = true; m.scale.setScalar(s); m.position.set(q.x, (v.top || 1) + .34, -q.y); };
  for (const [id, i] of pops) { if (!all && plan.pops[i].why !== 'dart') continue; const q = S.ents[id]; guide.col(0xff3355, .95).ring(q, q.r + .05, .1); if (full) mark(id, BADGE.n[Math.min(i, 15)], .56); }
  for (const id of plan.shields) if (!pops.has(id)) mark(id, BADGE.sh, .56);
  guide.end();
  const n = all ? plan.pops.length : plan.hits.filter(i => S.ents[i].type === 'man').length; $('aim').innerHTML = `<b>${n === now ? 'Clears the level!' : n ? n + (n > 1 ? ' pops' : ' pop') : 'No pops'}</b>Drag below the dart to cancel`; $('aim').className = '';
}
function drawGround(t) {
  ground.begin(); for (const o of LEVELS[lvl].fly || []) ground.col(look.star ? 0xffd630 : 0xd99a00, look.star ? .3 : .6).ring({ x: o[0], y: o[1] }, o[2] + .03, .06, 20);
  for (const e of S.ents) { if (e.state === 2) continue; const c = e.type === 'man' ? COLOR[e.kind] : e.type === 'glass' ? 0x8fe9ff : 0xff3355; ground.col(look.star ? 0x0d0a22 : 0x2b2260, look.foot).disc(e, e.r); ground.col(c, .95).ring(e, e.r, .075); if (e.shield) ground.col(0x8fdcff, .9).ring(e, e.r - .1, .04, 10); }
  for (const w of waves) { const k = 1 - Math.pow(1 - w.t / .45, 3), o = { x: w.x, y: w.y }; ground.col(w.c, .25 * (1 - k)).disc(o, w.r * k); ground.col(look.star ? 0xffffff : w.c, .9 * (1 - w.t / .45)).ring(o, w.r * k + .001, Math.min(.16, w.r * k)); }
  ground.end();
}

/* ---------- frame ---------- */
let last = 0, acc = 0, slowF = 0, frames = 0;
function frame(now) { requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; if (++frames > 60 && dt > .03) { if (++slowF > 45 && dpr > 1) { dpr = Math.max(1, dpr - .5); slowF = 0; fit(); } } else slowF = Math.max(0, slowF - .3); if (!paused) tick(dt); rd.render(sc, cam); }
function tick(dt) {
  T0 += dt; acc += dt; while (acc >= CFG.STEP) { Sim.step(S); acc -= CFG.STEP; }
  for (let i = timers.length; i--;) { const q = timers[i]; q.t -= dt; if (q.t <= 0) { timers.splice(i, 1); q.f(); } }
  if (wanted) { if (state === 'play' && !Sim.busy(S)) { throwDart(wanted.a); wanted = null; } else if ((wanted.t -= dt) <= 0) wanted = null; }
  const ready = aim && !aim.no && state === 'play' && !Sim.busy(S) && S.darts > 0;
  if (ready) { const flyers = S.ents.some(e => e.orb && !e.state), key = aim.a.toFixed(5) + '|' + S.used; if (flyers || key !== planKey) { plan = Sim.predict(S, aim.a); planKey = key; } } else plan = planKey = null;
  drawGuide(T0); if (!plan) { if (aim && aim.no) { $('aim').innerHTML = '<b>Let go to cancel</b>Drag up to aim again'; $('aim').className = 'no'; } else $('aim').className = 'off'; } if (LEVELS[lvl].tip && !S.used && state === 'play') $('tip').className = aim ? 'off' : '';
  drawGround(T0); const doomed = plan && new Set([...plan.pops.filter(p => help !== 'lane' || p.why === 'dart').map(p => p.id), ...plan.hits]);
  for (const m of people) if (!m.gone) { m.update(dt, { aim: doomed?.has(m.e.id), taunt: state === 'lose', T: T0 }); m.setDim(!!plan && !doomed.has(m.e.id)); if (m.moving > 2 && R() < dt * 30) puff.add(V(m.e.x + rr(-.2, .2), .08, -m.e.y + rr(-.2, .2)), V(0, .5, 0), look.star ? 0x8d83dc : 0xffffff, rr(.15, .28), .3, 0, 2); }
  for (const p of props) if (p.e.state < 2) p.update(dt, doomed?.has(p.e.id), T0);
  for (let i = loose.length; i--;) { const l = loose[i]; l.v.y -= (l.g === 2 ? l.v.y * 2 - 4 : l.g) * dt; l.o.position.addScaledVector(l.v, dt); l.o.rotation.z += l.w * dt; if (l.o.position.y < .08) { l.o.position.y = .08; l.v.y *= -.4; } if ((l.l -= dt) <= 0) { loose.splice(i, 1); l.end(); } }
  for (let i = waves.length; i--;) if ((waves[i].t += dt) > .45) waves.splice(i, 1);
  conf.up(dt); glassP.up(dt); puff.up(dt);
  for (const o of spr) if (o.l > 0) { o.l -= dt; const k = 1 - Math.max(0, o.l) / o.L; o.v.y -= o.g * dt; o.m.position.addScaledVector(o.v, dt); o.m.scale.setScalar(o.s0 + (o.s1 - o.s0) * (1 - (1 - k) * (1 - k))); o.m.material.rotation += o.w * dt * (o.g ? 1 : .1); o.m.material.opacity = o.op * Math.min(1, (1 - k) * 3); if (o.l <= 0) o.m.visible = false; }
  // the dart in hand turns to the lane and pulls back while aiming
  kick = Math.max(0, kick - dt * 3.5); held.visible = S.darts > 0 && !S.dart && kick <= 0; const back = plan ? .28 + Math.sin(T0 * 30) * .01 : 0, ang = aim && !aim.no ? aim.a : held.userData.a || 0; held.userData.a = ang; const len = .75 - back; held.position.copy(P3(CFG.OX + Math.sin(ang) * len, CFG.OY + Math.cos(ang) * len, .25)); point(held, Math.sin(ang), Math.cos(ang));
  if (flying && S.dart) { const d = S.dart; flying.position.copy(P3(d.x, d.y)); point(flying, d.dx, d.dy); streak.position.copy(P3(d.x - d.dx * 2, d.y - d.dy * 2)); streak.scale.set(1, 2.4, 1); streak.quaternion.setFromUnitVectors(V(0, 1, 0), V(d.dx, 0, -d.dy)); }
  for (const s of stuck) if (s.userData.w > 0) { s.userData.w -= dt * 1.1; s.children[0].rotation.y = Math.sin(s.userData.w * 60) * .14 * Math.max(0, s.userData.w * 2 - 1); s.scale.setScalar(DART * Math.min(1, Math.max(.001, s.userData.w * 5))); if (s.userData.w <= 0) s.visible = false; } // used darts shrink away, so nobody slides into them
  clouds.forEach((c, i) => { c.position.x += dt * (.12 + i % 3 * .08); if (c.position.x > 50) c.position.x = -50; });
  if (!calm && look.star) { const c = new T.Color(); bulbs.forEach((b, i) => bulbs.mesh.setColorAt(i, c.copy(b).multiplyScalar(.55 + .45 * Math.sin(T0 * 2.2 + i * 1.9)))); bulbs.mesh.instanceColor.needsUpdate = true; }
  shake *= Math.exp(-7 * dt); const q = calm ? 0 : shake; cam.position.copy(camP).add(V(rr(-q, q) * .4, rr(-q, q) * .4, 0));
  if (state === 'play') { const b = Sim.busy(S); if (!Sim.menLeft(S) && !b) { if ((endT += dt) > .6) { endT = 0; finish(true); } } else if (!S.darts && !b) { if ((endT += dt) > .5) { endT = 0; finish(false); } } else endT = 0; }
}
setLook(lookName); fit();
Promise.race([document.fonts?.load ? document.fonts.load('40px "Lilita One"') : 0, new Promise(r => setTimeout(r, 1500))]).catch(() => {}).then(() => { makeBadges(); tntT.needsUpdate = true; load(lvl); requestAnimationFrame(frame); });
window.game = { get S() { return S; }, get state() { return state; }, get plan() { return plan; }, load, throwDart, people: () => people, cam, sc, Paint, info: () => rd.info.render, mute: () => { muted = true; } };
})();
