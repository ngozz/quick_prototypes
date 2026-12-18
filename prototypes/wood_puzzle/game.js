/* Wood Puzzle prototype.
   Layout is written in "design units": a 600 x 1140 portrait page, x right, y DOWN.
   World space uses the same units with y flipped and z towards the player. */
(() => {
'use strict';
const L = window.LEVEL, N = L.pieces.length, S = L.pictureScale;
const $ = id => document.getElementById(id);

// ------------------------------------------------------------------ tuning
const PAGE = { w: 600, h: 1140 };
const FRAME = { x: 300, y: 333, w: 536, h: 534, r: 26, border: 15 };
const FIGURE = { x: 499.5, y: 510 };                       // image pixel shown at the frame centre
const DOCK = { x: 300, y: 690, w: 584, h: 158, r: 26, slotW: 107, slotH: 138, pitch: 113 };
const TRAY = { x: 300, y: 953, w: 584, h: 358, r: 30, left: 20, top: 786 };
const THICK = 23, BEVEL = 3.4;                             // wood thickness / rounded edge
const STACK = 13;                                          // height per layer: lower than THICK keeps the pile compact
const SUNK = -9, FLUSH = -1.6;                             // height of an open / a locked slot
const FLOOR = -14, TRAY_Z = FLOOR + 6;                     // height of the page / the tray surface
const TILT = 21 * Math.PI / 180;                           // camera lean that shows the pieces' sides
const PIN_Z = 20;                                          // pins float just above placed pieces
const LOOKAHEAD = 2;                                       // pins shown after the open one
const ROPE_COLOR = 0x8f8e98;                               // neutral: only the pin on an open slot carries colour
// How covered pieces look. mix: how far they sink into the tray colour, grey: how much colour they lose,
// edge: white outline on the pieces you can take.
const LOOKS = {
  outline: { mix: .5, grey: .25, edge: true },
  faint: { mix: .78, grey: .3, edge: false },
  both: { mix: .78, grey: .3, edge: true },
};
const COLORS = { page: 0xc9cad6, frame: 0xaeb0c0, board: 0xefebe6, locked: 0xd9d3cd, open: 0x8b8488,
  dock: 0xe9dccb, dockSide: 0xc9b79f, slot: 0xbfae9a, tray: 0xb9bbcb };

const opts = Object.assign({ control: 'tap', guide: 'rope', dock: 'wait', full: 'stuck', look: 'both', sound: 'on' }, load());
function load() { try { return JSON.parse(localStorage.woodPuzzle || '{}'); } catch { return {}; } }
function save() { try { localStorage.woodPuzzle = JSON.stringify(opts); } catch { /* private mode */ } }

// ------------------------------------------------------------------ renderer
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color(COLORS.page);
const camera = new THREE.PerspectiveCamera(11, 1, 100, 20000);

scene.add(new THREE.HemisphereLight(0xffffff, 0xd8d2dc, 1.6));
const sun = new THREE.DirectionalLight(0xfff6ea, 1.75);
sun.position.set(90, -290, 1000);
sun.target.position.set(300, -570, 0);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -560, right: 560, top: 640, bottom: -640, near: 200, far: 2200 });
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.6;
scene.add(sun, sun.target);

const V = (x, y, z = 0) => new THREE.Vector3(x, -y, z);    // design -> world

// ------------------------------------------------------------------ geometry
const ccw = p => THREE.ShapeUtils.isClockWise(p) ? p.slice().reverse() : p;

/** Outward vertex normals of a closed counter-clockwise outline. */
function outlineNormals(p) {
  return p.map((b, i) => {
    const a = p[(i + p.length - 1) % p.length], c = p[(i + 1) % p.length];
    const x1 = b.y - a.y, y1 = a.x - b.x, x2 = c.y - b.y, y2 = b.x - c.x;
    const l1 = Math.hypot(x1, y1) || 1, l2 = Math.hypot(x2, y2) || 1;
    return new THREE.Vector2(x1 / l1 + x2 / l2, y1 / l1 + y2 / l2).normalize();
  });
}
const grow = (p, d) => { const n = outlineNormals(p); return p.map((v, i) => v.clone().addScaledVector(n[i], d)); };

function buffer(pos, nor, idx, extra = {}) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  if (extra.color) g.setAttribute('color', new THREE.Float32BufferAttribute(extra.color, 3));
  if (extra.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(extra.uv, 2));
  g.setIndex(idx);
  return g;
}

/** Solid slab with a rounded top edge. Sides are darkened through vertex colours so the volume reads clearly. */
function slab(shape, thick, bevel, uvAt) {
  const pts = ccw(shape), nrm = outlineNormals(pts), n = pts.length;
  const rings = [[0, 0, 0, .3], [0, (thick - bevel) * .55, 0, .38], [0, thick - bevel, 0, .52]];   // inset, z, tilt, shade
  for (let k = 1; k <= 4; k++) {
    const a = k / 4 * Math.PI / 2;
    rings.push([bevel * (1 - Math.cos(a)), thick - bevel + bevel * Math.sin(a), a, .52 + .48 * k / 4]);
  }
  const pos = [], nor = [], uv = [], color = [], idx = [];
  for (const [inset, z, a, shade] of rings) for (let i = 0; i < n; i++) {
    const x = pts[i].x - nrm[i].x * inset, y = pts[i].y - nrm[i].y * inset;
    pos.push(x, y, z);
    nor.push(nrm[i].x * Math.cos(a), nrm[i].y * Math.cos(a), Math.sin(a));
    color.push(shade, shade, shade);
    if (uvAt) uv.push(...uvAt(x, y));
  }
  for (let r = 0; r + 1 < rings.length; r++) for (let i = 0; i < n; i++) {
    const a = r * n + i, b = r * n + (i + 1) % n;
    idx.push(a, b, b + n, a, b + n, a + n);
  }
  const top = (rings.length - 1) * n;
  const cap = pts.map((_, i) => new THREE.Vector2(pos[(top + i) * 3], pos[(top + i) * 3 + 1]));
  for (const t of THREE.ShapeUtils.triangulateShape(cap, [])) idx.push(top + t[0], top + t[1], top + t[2]);
  return buffer(pos, nor, idx, { color, uv: uvAt && uv });
}

/** Flat plate at z = 0 with holes; walls go down by `depth`, inside the holes and around the outside. */
function plate(outer, holes, depth) {
  const o = ccw(outer), hs = holes.map(ccw), all = [o, ...hs].flat(), pos = [], nor = [], idx = [];
  all.forEach(p => { pos.push(p.x, p.y, 0); nor.push(0, 0, 1); });
  THREE.ShapeUtils.triangulateShape(o, hs).forEach(t => {
    const [a, b, c] = t.map(i => all[i]);
    const up = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) > 0;
    idx.push(...(up ? t : [t[0], t[2], t[1]]));
  });
  [o, ...hs].forEach((h, w) => {
    const nn = outlineNormals(h), base = pos.length / 3, n = h.length, dir = w ? -1 : 1;
    for (const z of [0, -depth]) h.forEach((p, i) => { pos.push(p.x, p.y, z); nor.push(dir * nn[i].x, dir * nn[i].y, 0); });
    for (let i = 0; i < n; i++) {
      const a = base + i, b = base + (i + 1) % n;
      idx.push(...(w ? [a, b, b + n, a, b + n, a + n] : [a, b + n, b, a, a + n, b + n]));
    }
  });
  return buffer(pos, nor, idx);
}

/** Flat band following an outline, used to ring the open slots. */
function band(shape, from, to) {
  const a = grow(ccw(shape), from), b = grow(ccw(shape), to), n = a.length, pos = [], idx = [];
  for (const p of [...a, ...b]) pos.push(p.x, p.y, 0);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(i, i + n, j + n, i, j + n, j); }
  return buffer(pos, null, idx);
}

function roundRect(cx, cy, w, h, r) {
  const out = [];
  [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([sx, sy], q) => {
    for (let k = 0; k <= 8; k++) {
      const a = (q + k / 8) * Math.PI / 2;
      out.push(new THREE.Vector2(cx + sx * (w / 2 - r) + r * Math.cos(a), -cy + sy * (h / 2 - r) + r * Math.sin(a)));
    }
  });
  return out;
}

const matte = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: .85, shadowSide: THREE.FrontSide, ...extra });
function mesh(geo, mat, { cast = false, receive = true, z = 0 } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast; m.receiveShadow = receive; m.position.z = z;
  scene.add(m);
  return m;
}

// ------------------------------------------------------------------ the set: page, frame, dock, tray (quiet on purpose)
mesh(new THREE.PlaneGeometry(8000, 8000), matte(COLORS.page), { z: FLOOR });

const slotAt = p => V(FRAME.x + (p.x - FIGURE.x) * S, FRAME.y + (p.y - FIGURE.y) * S);
const outlineOf = p => ccw(p.pts.map(([x, y]) => new THREE.Vector2(x * S, -y * S)));
const movedTo = (pts, c) => pts.map(v => new THREE.Vector2(v.x + c.x, v.y + c.y));

const shaded = color => matte(color, { vertexColors: true });
mesh(plate(roundRect(FRAME.x, FRAME.y, FRAME.w, FRAME.h, FRAME.r),
  [roundRect(FRAME.x, FRAME.y, FRAME.w - 2 * FRAME.border, FRAME.h - 2 * FRAME.border, 14)], 20), matte(COLORS.frame), { cast: true, z: 6 });
mesh(plate(roundRect(FRAME.x, FRAME.y, FRAME.w - 2 * FRAME.border + 2, FRAME.h - 2 * FRAME.border + 2, 15),
  L.pieces.map(p => movedTo(grow(outlineOf(p), .7), slotAt(p))), 12), matte(COLORS.board), { cast: true });

const dockSlot = i => V(DOCK.x + (i - (L.dockSlots - 1) / 2) * DOCK.pitch, DOCK.y, -7);
const dockShape = roundRect(DOCK.x, DOCK.y, DOCK.w, DOCK.h, DOCK.r);
const dockHoles = Array.from({ length: L.dockSlots }, (_, i) => roundRect(dockSlot(i).x, DOCK.y, DOCK.slotW, DOCK.slotH, 18));
const dockTop = mesh(plate(dockShape, dockHoles, 14), matte(COLORS.dock), { cast: true });
mesh(new THREE.ShapeGeometry(new THREE.Shape(grow(ccw(dockShape), -2))), matte(COLORS.slot), { z: -7.4 });

mesh(slab(roundRect(TRAY.x, TRAY.y, TRAY.w, TRAY.h, TRAY.r), TRAY_Z - FLOOR, 2), shaded(COLORS.tray), { cast: true, z: FLOOR });

// ------------------------------------------------------------------ slots and pieces
const texture = new THREE.Texture();
texture.colorSpace = THREE.SRGBColorSpace;
texture.flipY = false;
texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
const img = new Image();
img.onload = () => { texture.image = img; texture.needsUpdate = true; redraw(); };
img.src = L.texture;

const slots = L.pieces.map(p => {
  const at = slotAt(p), o = outlineOf(p);
  const plug = mesh(new THREE.ShapeGeometry(new THREE.Shape(grow(o, .9))), matte(COLORS.locked));
  plug.position.set(at.x, at.y, FLUSH);
  const ring = mesh(band(o, .4, 2.9), new THREE.MeshBasicMaterial({ transparent: true }), { receive: false });
  ring.position.set(at.x, at.y, .5);
  return { plug, ring, at, open: false, anchor: slotAt({ x: p.anchor[0], y: p.anchor[1] }) };
});

const tray = { value: new THREE.Color(COLORS.tray).convertLinearToSRGB() }, look = { value: new THREE.Vector2() };
function coverable(mat) {
  const fade = { value: 0 };
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uFade: fade, uLook: look, uTray: tray });
    sh.fragmentShader = 'uniform float uFade; uniform vec2 uLook; uniform vec3 uTray;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', `
      vec3 c = gl_FragColor.rgb;
      c = mix(c, vec3(dot(c, vec3(.3, .59, .11))), uLook.y * uFade);
      gl_FragColor.rgb = mix(c, uTray, uLook.x * uFade);
      #include <dithering_fragment>`);
  };
  return fade;
}

const pieces = L.pieces.map((p, id) => {
  const uvAt = (x, y) => [(p.x + x / S) / 1024, (p.y - y / S) / 1024];
  const mat = matte(0xffffff, { map: texture, vertexColors: true, roughness: .62 });
  const cover = coverable(mat);
  const m = mesh(slab(outlineOf(p), THICK, BEVEL, uvAt), mat, { cast: true });
  m.userData.id = id;
  const edge = new THREE.Mesh(band(outlineOf(p), -1, 2.2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true }));
  edge.position.z = THICK + .3;                            // rim around the top, like a sticker border
  m.add(edge);
  return { id, p, m, mat, cover, edge, state: 'tray', slot: -1, fade: 0, level: 0 };
});
const above = i => L.pieces[i].above;                      // pieces lying on top of piece i
L.pile.forEach(i => {                                      // a piece rests on the highest piece below it
  pieces[i].level = Math.max(0, ...L.pile.filter(j => above(j).includes(i)).map(j => pieces[j].level + 1));
});

/** Tray data says where a piece should APPEAR, so stacked pieces are slid along the line of sight. */
function homeOf(pc) {
  const [tx, ty] = pc.p.tray, rise = pc.level * STACK;
  const flat = V(TRAY.left + tx, TRAY.top + ty, TRAY_Z), toCam = camera.position.clone().sub(flat);
  return { pos: flat.addScaledVector(toCam, rise / toCam.z), scale: 1 };
}
const dockPose = pc => ({ pos: dockSlot(pc.slot), scale: L.dockScale / S });
const slotPose = pc => ({ pos: slots[pc.id].at.clone().setZ(SUNK + .2), scale: 1 });
const poseOf = pc => pc.state === 'placed' ? slotPose(pc) : pc.state === 'dock' ? dockPose(pc) : homeOf(pc);
function applyPose(pc, pose) {
  pc.m.position.copy(pose.pos); pc.m.scale.setScalar(pose.scale);
}

// ------------------------------------------------------------------ animation
const tweens = new Set();
let dirty = true, running = false, wasMoving = true;
function redraw() { dirty = true; if (!running) { running = true; requestAnimationFrame(frame); } }
function frame(now) {
  const moving = dirty || tweens.size > 0;
  dirty = false;
  for (const t of [...tweens]) {
    if (!tweens.has(t)) continue;                          // cancelled by an earlier one this frame
    t.start ??= now;
    const k = Math.min(1, Math.max(0, (now - t.start - t.delay) / t.ms));
    t.step(k);
    if (k >= 1) { tweens.delete(t); t.done?.(); }
  }
  const pulse = .62 + .38 * Math.sin(now / 260);
  const rings = slots.filter(s => s.ring.visible);
  rings.forEach(s => { s.ring.material.opacity = pulse; });
  renderer.shadowMap.needsUpdate = moving || wasMoving;    // shadows are the costly part: skip them at rest
  wasMoving = moving;
  renderer.render(scene, camera);
  if (dirty || tweens.size || rings.length || moving) requestAnimationFrame(frame); else running = false;
}
function stop(key) { for (const t of tweens) if (t.key === key) tweens.delete(t); }
function tween(key, ms, step, done, delay = 0) {
  stop(key);
  tweens.add({ key, ms, step, done, delay });
  redraw();
}
const easeOut = k => 1 - (1 - k) ** 3, inOut = k => k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2;

function moveTo(pc, pose, ms, lift, done) {
  const p0 = pc.m.position.clone(), s0 = pc.m.scale.x;
  tween(pc, ms, k => {
    const e = inOut(k);
    pc.m.position.lerpVectors(p0, pose.pos, e);
    pc.m.position.z += Math.sin(Math.PI * e) * lift;
    pc.m.scale.setScalar(s0 + (pose.scale - s0) * e);
  }, done);
}
function shake(pc, size = 5) {
  const pose = poseOf(pc);
  applyPose(pc, pose);
  tween(pc, 300, k => { pc.m.position.x = pose.pos.x + Math.sin(k * Math.PI * 6) * size * (1 - k); });
}

// ------------------------------------------------------------------ sound
let audio;
function knock(freq, len = .09, vol = .25) {
  if (opts.sound !== 'on') return;
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    const t = audio.currentTime, o = audio.createOscillator(), g = audio.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * .55, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len);
  } catch { /* no audio available */ }
}

// ------------------------------------------------------------------ rules
let over = false, moves = 0, endTimer = 0;
const isPlaced = i => pieces[i].state === 'placed';
function openSlots() {
  if (opts.guide === 'rope') return L.ropes.map(r => r.find(i => !isPlaced(i))).filter(i => i !== undefined);
  return L.numbers.filter(i => !isPlaced(i)).slice(0, 2);
}
const isOpen = i => openSlots().includes(i);
const isCovered = i => above(i).some(j => pieces[j].state === 'tray');
const isFree = pc => pc.state === 'dock' || pc.state === 'tray' && !isCovered(pc.id);
const docked = () => pieces.filter(p => p.state === 'dock');
const freeDockSlot = () => Array.from({ length: L.dockSlots }, (_, s) => s).find(s => !docked().some(p => p.slot === s)) ?? -1;

function place(pc) {
  pc.state = 'placed'; pc.slot = -1; moves++;
  refresh();
  moveTo(pc, slotPose(pc), 430, 110, () => { knock(330, .12, .3); checkEnd(); });
}
function toDock(pc) {
  const s = freeDockSlot();
  if (s < 0) { docked().forEach(d => shake(d, 3)); refuse(pc); return; }
  pc.state = 'dock'; pc.slot = s; moves++;
  refresh();
  moveTo(pc, dockPose(pc), 360, 60, () => { knock(190); checkEnd(); });
}
const sendBack = pc => moveTo(pc, poseOf(pc), 260, 20);
function refuse(pc) {
  knock(120, .12, .18);
  shake(pc);
  if (pc.state === 'tray') above(pc.id).filter(j => pieces[j].state === 'tray').forEach(j => shake(pieces[j], 3));
}
function checkEnd() {
  if (over) return;
  if (pieces.every(p => p.state === 'placed')) return finish(true);
  if (opts.full === 'lose' && freeDockSlot() < 0) return finish(false);
  if (opts.dock === 'auto') { const d = docked().find(p => isOpen(p.id)); if (d) return place(d); }
  if (freeDockSlot() < 0 && !openSlots().some(i => isFree(pieces[i]))) finish(false);
}
function finish(won) {
  over = true;
  if (won) {
    [392, 494, 587, 784].forEach((f, i) => setTimeout(() => knock(f, .3, .2), i * 110));
    pieces.slice().sort((a, b) => b.p.y - a.p.y).forEach((pc, i) => {
      const z = slotPose(pc).pos.z;
      tween(pc, 420, k => { pc.m.position.z = z + Math.sin(k * Math.PI) * 34; }, null, i * 35);
    });
  } else docked().forEach(d => shake(d, 5));
  $('endTitle').textContent = won ? 'Picture complete!' : 'Dock is full';
  $('endText').textContent = won ? `Finished in ${moves} moves.`
    : opts.full === 'lose' ? 'All five slots were filled.' : 'No free piece fits an open slot.';
  endTimer = setTimeout(() => $('end').classList.add('on'), won ? 1300 : 500);
}

/** Bring slots, guide and piece shading in line with the current state. */
function refresh() {
  const open = openSlots();
  slots.forEach((s, i) => {
    s.ring.visible = open.includes(i);
    if (s.ring.visible) s.ring.material.color.copy(accents[i]);
    if (s.open || !(s.ring.visible || isPlaced(i))) return;
    s.open = true;
    const color = s.plug.material.color, from = color.clone(), to = new THREE.Color(COLORS.open);
    tween(s, 320, k => { s.plug.position.z = FLUSH + (SUNK - FLUSH) * easeOut(k); color.lerpColors(from, to, easeOut(k)); });
  });
  pieces.forEach(pc => {
    const f0 = pc.fade, f = pc.state === 'tray' && isCovered(pc.id) ? 1 : 0;
    if (f === f0) { setFade(pc, f); return; }
    pc.fade = f;
    tween(pc.mat, 260, k => setFade(pc, f0 + (f - f0) * k));
  });
  drawGuide();
  $('count').textContent = `${pieces.filter(p => p.state === 'placed').length} / ${N}`;
}
function setFade(pc, f) {
  pc.cover.value = f;
  pc.edge.material.opacity = 1 - f;
  pc.edge.visible = f < 1 && pc.state === 'tray' && LOOKS[opts.look].edge;
}
function applyLook() {
  const l = LOOKS[opts.look];
  look.value.set(l.mix, l.grey);
  pieces.forEach(pc => setFade(pc, pc.fade));
  redraw();
}
/** Accent for a slot: the colour of its piece, made a little livelier so it reads as a signal. */
const accents = L.pieces.map(p => {
  const c = new THREE.Color(p.color), hsl = c.getHSL({}, THREE.SRGBColorSpace);
  return c.setHSL(hsl.h, Math.min(1, hsl.s * 1.15), Math.min(.72, Math.max(.46, hsl.l * 1.08)), THREE.SRGBColorSpace);
});

// ------------------------------------------------------------------ guides: ropes with pins, or numbers
const guide = new THREE.Group();
scene.add(guide);
const pinGeo = new THREE.CircleGeometry(1, 40), badgeGeo = new THREE.PlaneGeometry(1, 1);
const ink = color => new THREE.MeshBasicMaterial({ color });   // unlit: the rope and pins are flat 2D graphics
const white = ink(0xffffff), dark = ink(0x5d5b66), ropeInk = ink(ROPE_COLOR), pinOff = ink(0xc9c8cf), pinOn = accents.map(ink);
const fronts = [null, null];                               // slot each rope's open pin was last seen on
const badges = new Map();
function badge(n, hot, i) {
  const key = n + (hot ? '!' : '');
  if (!badges.has(key)) {
    const c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = c.height = 96;
    const [r, gr, b] = accents[i].clone().convertLinearToSRGB().toArray(), light = .3 * r + .59 * gr + .11 * b > .6;
    g.fillStyle = hot ? '#' + accents[i].getHexString() : '#8f8d99';
    g.beginPath(); g.arc(48, 48, 44, 0, 7); g.fill();
    g.fillStyle = hot && light ? '#33220a' : '#fff'; g.font = '700 54px "Segoe UI", system-ui, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 48, 52);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    badges.set(key, new THREE.MeshBasicMaterial({ map: t, transparent: true }));
  }
  return badges.get(key);
}
/** Flat line of constant width along a curve. */
function line(curve, width, z) {
  const pts = curve.getSpacedPoints(60), pos = [], idx = [];
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(60, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const nx = (a.y - b.y) / l * width / 2, ny = (b.x - a.x) / l * width / 2;
    pos.push(p.x - nx, p.y - ny, p.z + z, p.x + nx, p.y + ny, p.z + z);
    if (i) idx.push(2 * i - 2, 2 * i, 2 * i + 1, 2 * i - 2, 2 * i + 1, 2 * i - 1);
  });
  return buffer(pos, null, idx);
}
function pinMark(mat, size, rim) {
  const g = new THREE.Group();
  [[rim, size + 1.4, .8], [mat, size, 1.2]].forEach(([m, r, z]) => {
    const d = new THREE.Mesh(pinGeo, m);
    d.scale.setScalar(r); d.position.z = z; g.add(d);
  });
  g.rotation.x = TILT;                                     // face the camera, so pins are true circles
  return g;
}
/** Where a pin goes: above the wood, but slid along the line of sight so it appears exactly on its slot. */
function pinSpot(i) {
  const p = slots[i].anchor.clone(), d = camera.position.clone().sub(p);
  return p.addScaledVector(d, PIN_Z / d.z);
}
function drawGuide() {
  guide.children.slice().forEach(c => { guide.remove(c); if (c.userData.own) c.geometry.dispose(); });
  if (opts.guide === 'number') {
    const open = openSlots();
    L.numbers.forEach((i, k) => {
      if (isPlaced(i)) return;
      const hot = open.includes(i), b = new THREE.Mesh(badgeGeo, badge(k + 1, hot, i));
      b.position.copy(slots[i].anchor).setZ(hot ? 4 : 2);
      b.scale.setScalar(hot ? 34 : 25);
      guide.add(b);
    });
    return;
  }
  L.ropes.forEach((r, ri) => {
    const left = r.filter(i => !isPlaced(i)).slice(0, LOOKAHEAD + 1), was = fronts[ri];
    fronts[ri] = left[0] ?? null;
    if (!left.length) return;
    const pts = left.map(pinSpot);
    if (pts.length > 1) {
      const path = [];
      pts.forEach((p, k) => {                              // sag between pins, like a loose string
        path.push(p);
        const q = pts[k + 1];
        if (!q) return;
        const mid = p.clone().lerp(q, .5);
        mid.y -= Math.min(16, p.distanceTo(q) * .14);
        path.push(mid);
      });
      const curve = new THREE.CatmullRomCurve3(path);
      [[white, 4.6, 0], [ropeInk, 2.2, .4]].forEach(([m, width, z]) => {
        const rope = new THREE.Mesh(line(curve, width, z), m);
        rope.userData.own = true;
        guide.add(rope);
      });
    }
    pts.forEach((p, k) => {
      const pin = pinMark(k ? pinOff : pinOn[left[0]], k ? 4.6 : 8.5, k ? dark : white);
      pin.position.copy(p);
      guide.add(pin);
      if (k || was === null || was === left[0]) return;
      const from = pinSpot(was);    // the open pin slides along to its next slot
      tween('pin' + ri, 380, e => { pin.position.lerpVectors(from, p, inOut(e)); });
    });
  });
}

// ------------------------------------------------------------------ input
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function aim(x, y) { ndc.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); ray.setFromCamera(ndc, camera); }
function onPlane(x, y, z) {
  aim(x, y);
  return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), -z), new THREE.Vector3());
}
function pieceAt(x, y) {
  const live = pieces.filter(p => p.state !== 'placed').map(p => p.m);
  const hit = (px, py) => { aim(px, py); const h = ray.intersectObjects(live, false)[0]; return h && pieces[h.object.userData.id]; };
  const direct = hit(x, y);
  if (direct) return direct;
  for (const r of [7, 13]) for (let a = 0; a < 8; a++) {   // forgiving edge for fingers
    const p = hit(x + r * Math.cos(a * Math.PI / 4), y + r * Math.sin(a * Math.PI / 4));
    if (p && isFree(p)) return p;
  }
  const w = onPlane(x, y, 0);                              // a docked piece answers to its whole dock slot
  return docked().find(d => { const s = dockSlot(d.slot); return Math.abs(w.x - s.x) < DOCK.slotW / 2 && Math.abs(w.y - s.y) < DOCK.slotH / 2; });
}

const HOLD_Z = 95;                                         // height a dragged piece is held at
let press = null, drag = null;
canvas.addEventListener('pointerdown', e => {
  if (over || press || !e.isPrimary) return;
  const pc = pieceAt(e.clientX, e.clientY);
  if (!pc) return;
  press = { pc, id: e.pointerId, x: e.clientX, y: e.clientY };
  try { canvas.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
  if (opts.control === 'drag') isFree(pc) ? startDrag(e) : refuse(pc);
});
canvas.addEventListener('pointermove', e => {
  if (!press || e.pointerId !== press.id) return;
  const far = Math.hypot(e.clientX - press.x, e.clientY - press.y) > 9;
  if (!drag && opts.control === 'both' && far && isFree(press.pc)) startDrag(e);
  if (drag) { drag.x = e.clientX; drag.y = e.clientY; follow(); redraw(); }
});
canvas.addEventListener('pointerup', e => {
  if (!press || e.pointerId !== press.id) return;
  const pc = press.pc;
  press = null;
  if (drag) drop(); else if (opts.control !== 'drag') tap(pc);
});
canvas.addEventListener('pointercancel', e => {
  if (!press || e.pointerId !== press.id) return;
  const d = drag;
  press = drag = null;
  if (d) { hover(null); sendBack(d.pc); }
});

function tap(pc) {
  if (over || pc.state === 'placed') return;
  if (!isFree(pc)) return refuse(pc);
  if (isOpen(pc.id)) return place(pc);
  pc.state === 'dock' ? refuse(pc) : toDock(pc);
}
function startDrag(e) {
  const pc = press.pc, from = pc.m.position.clone(), s0 = pc.m.scale.x;
  const mine = drag = { pc, from, x: e.clientX, y: e.clientY, picked: 0, lift: e.pointerType === 'mouse' ? 0 : 46 };
  knock(260, .05, .12);
  tween(pc, 140, k => {
    if (drag !== mine) return;
    drag.picked = easeOut(k);
    pc.m.scale.setScalar(s0 + (1 - s0) * drag.picked);
    follow();
  });
}
function follow() {
  const w = onPlane(drag.x, drag.y, HOLD_Z);
  w.y += drag.lift;                                        // keep the piece visible above the finger
  drag.pc.m.position.lerpVectors(drag.from, w, drag.picked);
  hover(target());
}
/** What the held piece is over. Either the piece itself or the finger may point at it. */
function target() {
  const m = drag.pc.m.position, d = camera.position.clone().sub(m), seen = m.clone().addScaledVector(d, -m.z / d.z);
  const finger = onPlane(drag.x, drag.y, 0), s = slots[drag.pc.id];
  const near = p => Math.hypot(p.x - s.at.x, p.y - s.at.y) < 52;
  if (isOpen(drag.pc.id) && (near(seen) || near(finger) || ray.intersectObject(s.plug).length)) return 'slot';
  const inDock = p => Math.abs(p.x - DOCK.x) < DOCK.w / 2 && Math.abs(p.y + DOCK.y) < DOCK.h / 2;
  return inDock(seen) || inDock(finger) ? 'dock' : null;
}
function hover(t) {
  if (drag && isOpen(drag.pc.id) && !tweens.size) slots[drag.pc.id].plug.material.color.set(t === 'slot' ? 0xffffff : COLORS.open);
  dockTop.material.color.set(t === 'dock' && drag?.pc.state === 'tray' ? 0xfff3e0 : COLORS.dock);
}
function drop() {
  drag.picked = 1;                                         // a quick flick can end before the pick-up animation
  follow();
  const t = target(), pc = drag.pc;
  hover(null);
  drag = null;
  if (t === 'slot') return place(pc);
  if (t === 'dock' && pc.state === 'tray' && freeDockSlot() >= 0) return toDock(pc);
  knock(150, .08, .15);
  sendBack(pc);
}

// ------------------------------------------------------------------ level start, options, resize
function start() {
  over = false; moves = 0; press = drag = null;
  clearTimeout(endTimer);
  tweens.clear();
  fronts.fill(null);
  $('end').classList.remove('on');
  hover(null);
  slots.forEach(s => { s.open = false; s.plug.position.z = FLUSH; s.plug.material.color.set(COLORS.locked); });
  pieces.forEach(pc => { pc.state = 'tray'; pc.slot = -1; });
  pieces.forEach(pc => { pc.fade = isCovered(pc.id) ? 1 : 0; setFade(pc, pc.fade); applyPose(pc, homeOf(pc)); });
  refresh();
}

const segs = document.querySelectorAll('.seg'), panel = $('options');
function showOptions() {
  segs.forEach(s => s.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', opts[s.dataset.opt] === b.dataset.v)));
}
segs.forEach(s => s.addEventListener('click', e => {
  const v = e.target.dataset.v, k = s.dataset.opt;
  if (!v || opts[k] === v) return;
  opts[k] = v;
  save(); showOptions();
  if (k === 'guide') start();
  if (k === 'dock' || k === 'full') checkEnd();
  if (k === 'look') applyLook();
}));
$('gear').onclick = () => { showOptions(); panel.classList.add('on'); };
$('close').onclick = () => panel.classList.remove('on');
panel.addEventListener('click', e => { if (e.target === panel) panel.classList.remove('on'); });
$('restart').onclick = $('again').onclick = start;

/** Move the camera as close as it can get with the whole page in view. */
function fit() {
  const w = innerWidth, h = innerHeight, half = Math.tan(camera.fov * Math.PI / 360);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  const corners = [V(0, 0), V(PAGE.w, 0), V(0, PAGE.h), V(PAGE.w, PAGE.h)];
  const look = (d, cy) => {
    camera.position.set(300, -cy - d * Math.sin(TILT), d * Math.cos(TILT));
    camera.lookAt(300, -cy, 0);
    camera.updateMatrixWorld();
    return corners.map(c => c.clone().project(camera));
  };
  let lo = 1000, hi = 18000, cy = 570;
  const centre = d => { for (let i = 0; i < 6; i++) { const p = look(d, cy); cy -= (p[0].y + p[2].y) / 2 * d * half; } return look(d, cy); };
  for (let i = 0; i < 24; i++) {
    const d = (lo + hi) / 2;
    centre(d).every(q => Math.abs(q.x) <= 1 && Math.abs(q.y) <= 1) ? hi = d : lo = d;
  }
  centre(hi);
  const a = V(32, 33).project(camera), b = V(568, 33).project(camera);
  $('hud').style.width = (b.x - a.x) / 2 * w + 'px';
  $('hud').style.top = Math.max(6, (1 - a.y) / 2 * h - 20) + 'px';
  for (const t of [...tweens]) if (pieces.includes(t.key) && t.key !== drag?.pc) { tweens.delete(t); t.step(1); t.done?.(); }
  pieces.forEach(pc => { if (pc !== drag?.pc) applyPose(pc, poseOf(pc)); });
  drawGuide();
  redraw();
}
addEventListener('resize', fit);
fit();
applyLook();
start();

// for testing from the console
window.game = { pieces, slots, opts, start, tap, openSlots, isFree, isOpen, docked, camera, renderer, get over() { return over; } };
})();
