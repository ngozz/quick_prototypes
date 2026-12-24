/* Blast Yard: every model is built here from simple shapes. No image or model files. */
window.Models = (function () {
  const V = THREE.Vector3;
  const mat = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, ...o });

  function roundBox(w, h, d, r, s = 2) {
    const n = s * 2 + 1, g = new THREE.BoxGeometry(1, 1, 1, n, n, n), p = g.attributes.position, m = g.attributes.normal, uv = g.attributes.uv;
    const q = new V(), k = new V(), b = new V(w / 2 - r, h / 2 - r, d / 2 - r), per = p.count / 6, half = 0.5 / n;
    for (let i = 0; i < p.count; i++) {
      q.fromBufferAttribute(p, i);
      k.set(q.x - Math.sign(q.x) * half, q.y - Math.sign(q.y) * half, q.z - Math.sign(q.z) * half).normalize();
      m.setXYZ(i, k.x, k.y, k.z);
      q.set(b.x * Math.sign(q.x) + k.x * r, b.y * Math.sign(q.y) + k.y * r, b.z * Math.sign(q.z) + k.z * r);
      p.setXYZ(i, q.x, q.y, q.z);
      const f = Math.floor(i / per);
      if (f < 2) uv.setXY(i, q.z / d + .5, q.y / h + .5); else if (f < 4) uv.setXY(i, q.x / w + .5, .5 - q.z / d); else uv.setXY(i, q.x / w + .5, q.y / h + .5);
    }
    return g;
  }

  // join([geometry, colour, position, rotation, scale], ...) -> one geometry with vertex colours. Colour null keeps the geometry's own
  function join(...parts) {
    const pos = [], nor = [], uvs = [], col = [], c = new THREE.Color(), M = new THREE.Matrix4(), Q = new THREE.Quaternion();
    for (const [geo, colour, at = [0, 0, 0], rot = [0, 0, 0], sc = [1, 1, 1]] of parts) {
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      M.compose(new V(...at), Q.setFromEuler(new THREE.Euler(...rot)), new V(...(typeof sc === 'number' ? [sc, sc, sc] : sc)));
      g.applyMatrix4(M); if (colour) c.set(colour);
      pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); uvs.push(...g.attributes.uv.array);
      if (colour) for (let i = 0; i < g.attributes.position.count; i++) col.push(c.r, c.g, c.b); else col.push(...g.attributes.color.array);
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    out.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return out;
  }
  const ball = (a = 20, b = 14) => new THREE.SphereGeometry(1, a, b);
  const cyl = (r1, r2, h, n = 18) => new THREE.CylinderGeometry(r1, r2, h, n);

  function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

  // ---- crates: wood, iron, and iron after one hit. Also the boards they break into ----
  const EDGE = [], SLAT = [];                    // where each board sits: [centre, rotation]
  { const k = .97 / 2 - .075, f = .435, H = Math.PI / 2, D = Math.PI / 4;
    for (const a of [-k, k]) for (const b of [-k, k]) EDGE.push([[0, a, b], [0, 0, 0]], [[a, b, 0], [0, H, 0]], [[a, 0, b], [0, 0, H]]);
    for (const s of [1, -1]) for (const d of [D, -D]) { const g = d > 0 ? f : f - .006; SLAT.push([[0, 0, s * g], [0, 0, d]], [[s * g, 0, 0], [0, H, d, 'YXZ']], [[0, s * g, 0], [H, 0, d]]); } }

  function crates() {
    const tex = canvas(256, 128, g => {          // left half: planks. right half: plain grain
      g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 128);
      const rnd = (a, b) => a + Math.random() * (b - a);
      for (let i = 0; i < 4; i++) { g.fillStyle = ['#f2f2f2', '#dcdcdc', '#ececec', '#d6d6d6'][i]; g.fillRect(0, i * 32, 128, 32); g.fillStyle = 'rgba(60,20,0,.55)'; g.fillRect(0, i * 32, 128, 3); }
      for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(90,35,0,${rnd(.05, .2)})`; g.lineWidth = rnd(.6, 2); const y = rnd(0, 128), x = rnd(0, 256); g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 20, y + rnd(-3, 3), x + 40, y + rnd(-3, 3), x + rnd(40, 90), y); g.stroke(); }
    });
    const half = (g, right) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, right ? 0.55 + u.getX(i) * 0.4 : 0.02 + u.getX(i) * 0.46); return g; };
    const core = c => [half(roundBox(.86, .86, .86, .02, 1)), c], beam = (w = .15) => half(roundBox(.97, w, w, .03, 1), true), slat = () => half(new THREE.BoxGeometry(.96, .12, .05), true);
    const wood = join(core('#b8621f'), ...EDGE.map(([p, q], i) => [beam(), ['#e08a3a', '#d67e30', '#dd8534'][i % 3], p, q]), ...SLAT.map(([p, q], i) => [slat(), i % 6 < 3 ? '#d27a2c' : '#cb7328', p, q]));
    // iron: dark wood in a steel frame, with a steel plate and bolts on every side
    const sides = [[0, 0, 0], [0, Math.PI / 2, 0], [0, Math.PI, 0], [0, -Math.PI / 2, 0], [Math.PI / 2, 0, 0], [-Math.PI / 2, 0, 0]];
    const onSide = (e, x, y, z) => new V(x, y, z).applyEuler(new THREE.Euler(...e)).toArray();
    const bolts = [], plates = [], cracks = [];
    for (const e of sides) {
      for (const a of [-1, 1]) for (const b of [-1, 1]) bolts.push([new THREE.SphereGeometry(.036, 8, 6), '#e6ebf7', onSide(e, a * .405, b * .405, .485)]);
      plates.push([half(roundBox(.44, .44, .05, .02, 1), true), '#aeb7cf', onSide(e, 0, 0, .435), e], [half(roundBox(.24, .24, .05, .02, 1), true), '#ccd4e6', onSide(e, 0, 0, .455), e]);
      for (const [x, y, l, t] of [[-.05, .14, .3, .9], [.07, -.03, .3, -.75], [-.06, -.17, .26, .7], [.17, .05, .2, .2]]) {
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...e)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, t))), u = new THREE.Euler().setFromQuaternion(q);
        cracks.push([new THREE.BoxGeometry(l, .042, .012), '#22120c', onSide(e, x, y, .437), [u.x, u.y, u.z]]);
      }
    }
    const steel = i => ['#8f99b5', '#7f89a6', '#98a2bd'][i % 3];
    const iron = join(core('#6d4630'), ...EDGE.map(([p, q], i) => [beam(.17), steel(i), p, q]), ...plates, ...bolts);
    const cracked = join(core('#7d4f33'), ...EDGE.filter((_, i) => i % 4 !== 1).map(([p, q], i) => [beam(.16), ['#6f7790', '#646c85'][i % 2], p, q]), ...cracks);
    const plank = half(roundBox(1, 1, 1, .1, 1), true), n = plank.attributes.position.count;
    plank.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    return { wood, iron, cracked, plank, mat: mat({ map: tex, roughness: .8 }) };
  }

  // ---- what is left of a crate: torn wall panels, frame corners and snapped planks. All lie flat on y ----
  function snapped(len, wide, thick, colour, left, right) {        // a plank along x. left and right: is that end broken?
    const R = (a, b) => a + Math.random() * (b - a), n = 4, p = [];
    const end = (side, broken) => { for (let i = 0; i <= n; i++) {
      const z = (i / n - .5) * wide, tooth = !broken ? 0 : i % 2 ? R(.0, .035) : R(.06, .17);     // long splinters next to short ones
      p.push([side * (len / 2 - tooth), z + (i > 0 && i < n && broken ? R(-.015, .015) : 0)]); } };
    end(-1, left); const cut = p.length; end(1, right); const pts = [...p.slice(0, cut), ...p.slice(cut).reverse()];
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth: thick, bevelEnabled: false, steps: 1 }).toNonIndexed();
    g.translate(0, 0, -thick / 2); g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv, col = new Float32Array(pos.count * 3), c = new THREE.Color(colour), raw = new THREE.Color('#ffe6b0'), mix = new THREE.Color(), shift = R(0, .6);
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, .56 + (pos.getX(i) + .5) * .38, shift + (pos.getZ(i) + pos.getY(i)) * .9);
      const x = pos.getX(i), torn = (x < 0 ? left : right) && Math.abs(x) > len / 2 - .18;
      const k = mix.copy(c).lerp(raw, !torn ? 0 : Math.abs(nor.getX(i)) > .3 ? 1 : (Math.abs(x) - len / 2 + .18) / .18 * .75); col.set([k.r, k.g, k.b], i * 3);   // fresh wood shows where it broke
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
  }
  function wreck() {
    const A = '#e2893a', B = '#cc7430', C = '#d98038', D = '#ee9a48';
    const panel = (l1, l2, l3, slip) => join(                      // three boards still held by a piece of the frame
      [snapped(l1, .2, .065, B, false, true), null, [(l1 - .7) / 2, 0, -.21]], [snapped(l2, .2, .065, C, false, true), null, [(l2 - .7) / 2, 0, 0], [0, slip, 0]], [snapped(l3, .2, .065, B, false, true), null, [(l3 - .7) / 2, 0, .21]],
      [snapped(.72, .14, .08, D, true, false), null, [-.27, .06, .02], [0, Math.PI / 2, 0]]);
    const corner = () => { const l = .4, w = .14, o = l / 2 - w / 2; return join(                   // three beams meeting, with a scrap of wall
      [snapped(l, w, w, D, true, false), null, [-o + .13, .13, .13]], [snapped(l - w, w, w, A, true, false), null, [.13, -.07, .13], [0, 0, Math.PI / 2]], [snapped(l - w, w, w, '#dd8534', true, false), null, [.13, .13, -.07], [0, -Math.PI / 2, 0]],
      [snapped(.24, .2, .04, B, true, false), null, [-.05, .13, -.05]]); };
    return { panelA: panel(.72, .5, .62, .03), panelB: panel(.42, .68, .3, -.05), corner: corner(), plankA: snapped(.74, .18, .07, A, true, true), plankB: join([snapped(.5, .2, .07, C, true, false), null], [snapped(.17, .15, .09, '#8d93a6', false, false), '#7d8398', [.2, .02, 0], [0, 0, 0], [.35, .5, 1.1]]) };
  }

  // ---- stone. Three looks: whole, cracked, about to go ----
  function stones() {
    const sides = [[0, 0, 0], [0, Math.PI / 2, 0], [0, Math.PI, 0], [0, -Math.PI / 2, 0], [-Math.PI / 2, 0, 0]];
    const crack = (e, pts, w) => pts.slice(1).map((p, i) => {         // a jagged line across one side
      const a = pts[i], l = Math.hypot(p[0] - a[0], p[1] - a[1]) + w * .5, t = Math.atan2(p[1] - a[1], p[0] - a[0]), E = new THREE.Euler(...e);
      const q = new THREE.Quaternion().setFromEuler(E).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, t))), u = new THREE.Euler().setFromQuaternion(q);
      return [new THREE.BoxGeometry(l, w * (1 - i * .13), .02), '#5b5866', new V((a[0] + p[0]) / 2, (a[1] + p[1]) / 2, .484).applyEuler(E).toArray(), [u.x, u.y, u.z]];
    });
    const one = [[-.42, .3], [-.2, .16], [-.12, -.06], [.1, -.14], [.18, -.4]], two = [[.42, .34], [.2, .2], [.08, .24], [-.12, -.06]], three = [[-.42, -.2], [-.24, -.26], [.1, -.14], [.42, -.06]];
    const body = (a, b, c) => [[roundBox(.98, .98, .98, .09, 3), a], [roundBox(.6, .05, .6, .02, 2), b, [0, .48, 0]], [roundBox(.7, .02, .7, .008, 1), c, [0, .482, 0]]];
    const chips = [[.4, .42, .4], [-.42, -.4, .42], [.43, -.1, .43]].map((p, i) => [new THREE.IcosahedronGeometry(.13, 0), '#8f8c98', p, [i, i * 2, 0]]);
    return {
      stone3: join(...body('#d9d8d6', '#f0efec', '#b3b1b3')),
      stone2: join(...body('#cfcdcc', '#e2e0dd', '#aaa8ab'), ...sides.flatMap(e => crack(e, one, .045))),
      stone1: join(...body('#c0bdbf', '#d0cdcc', '#9d9a9f'), ...sides.flatMap(e => [...crack(e, one, .07), ...crack(e, two, .06), ...crack(e, three, .06)]), ...chips),
    };
  }
  function rubble() {                            // two lumps of broken stone
    const lump = (seed, sx, sy, sz) => { const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, h = (x, y, z) => { const v = Math.sin(x * 12.9 + y * 78.2 + z * 37.7 + seed) * 43758.5; return v - Math.floor(v); };
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = .74 + .4 * h(Math.round(x * 50), Math.round(y * 50), Math.round(z * 50)); p.setXYZ(i, x * k * sx, y * k * sy, z * k * sz); }
      g.computeVertexNormals(); return join([g, '#ffffff']); };
    return { rockA: lump(1, .27, .19, .23), rockB: lump(5, .16, .12, .15) };
  }

  // ---- TNT ----
  function tnt() {
    const tex = canvas(256, 256, g => {
      g.fillStyle = '#d3302c'; g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 5; i++) { const s = g.createLinearGradient(i * 51.2, 0, i * 51.2 + 51.2, 0); s.addColorStop(0, '#9c1f1f'); s.addColorStop(.3, '#ef4a3e'); s.addColorStop(.6, '#dc3630'); s.addColorStop(1, '#8f1b1c'); g.fillStyle = s; g.fillRect(i * 51.2, 0, 51.2, 256); }
      g.fillStyle = '#3a2430'; g.fillRect(0, 22, 256, 14); g.fillRect(0, 220, 256, 14);
      g.fillStyle = '#fff3d6'; g.fillRect(0, 78, 256, 100); g.fillStyle = '#2b1a22'; g.fillRect(0, 74, 256, 6); g.fillRect(0, 176, 256, 6);
      g.font = '900 88px Arial Black, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TNT', 128, 132);
    });
    return { geo: join([roundBox(.96, .96, .96, .05, 2), '#ffffff']), mat: mat({ map: tex, roughness: .55 }) };
  }

  // ---- characters. They face +z ----
  const toon = mat({ roughness: .42, envMapIntensity: .8 });
  const ghost = colour => new THREE.MeshBasicMaterial({ color: colour, depthFunc: THREE.GreaterDepth, depthWrite: false, fog: false });
  const heroGhost = ghost('#7fd0ff'), ninjaGhost = ghost('#c9404a');

  function figure(parts, ghostMat) {             // {name: [geometry, x, y, z]} -> group. Hidden parts show as a flat silhouette
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body); root.body = body;
    root.rotation.x = -.42; root.scale.setScalar(1.14);      // lean back a little so faces show from the high camera
    for (const [name, [geo, x = 0, y = 0, z = 0]] of Object.entries(parts)) {
      const m = new THREE.Mesh(geo, toon); m.position.set(x, y, z); m.castShadow = true; m.renderOrder = 2;
      const s = new THREE.Mesh(geo, ghostMat); s.renderOrder = 1; m.add(s);
      body.add(m); root[name] = m;
    }
    return root;
  }

  const eye = (x, y, z, sx = .042, sy = .075) => [ball(12, 8), '#1c1530', [x, y, z], [0, 0, 0], [sx, sy, .03]];
  const cache = {};
  const once = (k, f) => cache[k] || (cache[k] = f());

  function hero() {
    const g = once('hero', () => ({
      head: [join(
        [ball(28, 20), '#ffd2ab', [0, 0, 0], [0, 0, 0], [.345, .32, .33]],
        eye(-.115, .0, .312), eye(.115, .0, .312),
        [ball(8, 6), '#fff', [-.103, .03, .338], [0, 0, 0], [.013, .018, .008]], [ball(8, 6), '#fff', [.127, .03, .338], [0, 0, 0], [.013, .018, .008]],
        [ball(10, 6), '#ff9d86', [-.2, -.085, .262], [0, 0, 0], [.05, .032, .02]], [ball(10, 6), '#ff9d86', [.2, -.085, .262], [0, 0, 0], [.05, .032, .02]],
        [new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), '#ffc21f', [0, .07, -.01], [-.12, 0, 0], [.39, .34, .39]],
        [new THREE.TorusGeometry(.385, .035, 8, 32), '#f0a800', [0, .075, 0], [Math.PI / 2 - .12, 0, 0], [1, 1.06, 1]],
        [roundBox(.1, .1, .62, .045, 2), '#fff2c2', [0, .37, -.03], [-.12, 0, 0]],
        [cyl(.085, .1, .08), '#4a5070', [0, .24, .335], [Math.PI / 2 - .25, 0, 0]], [cyl(.068, .068, .02), '#e8fbff', [0, .251, .381], [Math.PI / 2 - .25, 0, 0]]
      ), 0, .76, 0],
      torso: [join([ball(20, 14), '#2f7bea', [0, .02, 0], [0, 0, 0], [.225, .22, .195]], [new THREE.TorusGeometry(.15, .062, 8, 20), '#f2434f', [0, .185, .01], [Math.PI / 2, 0, 0]],
        [cyl(.222, .215, .06), '#1b3f8f', [0, -.05, 0], [0, 0, 0], [1, 1, .88]], [roundBox(.09, .08, .04, .015), '#ffc21f', [0, -.05, .195]]), 0, .32, 0],
      armL: [join([ball(12, 8), '#2f7bea', [0, -.05, 0], [0, 0, 0], [.075, .11, .075]], [ball(14, 10), '#fff', [0, -.16, .01], [0, 0, 0], .088]), -.25, .42, 0],
      armR: [join([ball(12, 8), '#2f7bea', [0, -.05, 0], [0, 0, 0], [.075, .11, .075]], [ball(14, 10), '#fff', [0, -.16, .01], [0, 0, 0], .088]), .25, .42, 0],
      legL: [join([cyl(.075, .08, .14, 12), '#25559f', [0, -.04, 0]], [ball(14, 10), '#7a4326', [0, -.12, .03], [0, 0, 0], [.09, .072, .125]]), -.105, .19, 0],
      legR: [join([cyl(.075, .08, .14, 12), '#25559f', [0, -.04, 0]], [ball(14, 10), '#7a4326', [0, -.12, .03], [0, 0, 0], [.09, .072, .125]]), .105, .19, 0],
    }));
    return figure(g, heroGhost);
  }

  function ninja() {
    const K = '#2b2933', K2 = '#201e28';
    const g = once('ninja', () => ({
      head: [join(
        [ball(28, 20), K, [0, 0, 0], [0, 0, 0], [.33, .31, .32]],
        [ball(20, 12), '#f0b48a', [0, -.01, .205], [0, 0, 0], [.235, .095, .125]],
        [ball(12, 8), '#fff', [-.095, -.005, .3], [0, 0, 0], [.058, .055, .03]], [ball(12, 8), '#fff', [.095, -.005, .3], [0, 0, 0], [.058, .055, .03]],
        [ball(10, 8), '#14101f', [-.082, -.01, .322], [0, 0, 0], [.028, .036, .016]], [ball(10, 8), '#14101f', [.082, -.01, .322], [0, 0, 0], [.028, .036, .016]],
        [roundBox(.15, .045, .05, .015), K2, [-.1, .052, .31], [0, 0, -.42]], [roundBox(.15, .045, .05, .015), K2, [.1, .052, .31], [0, 0, .42]],
        [new THREE.TorusGeometry(.31, .042, 8, 32), '#ee2f3a', [0, .125, 0], [Math.PI / 2, 0, 0], [1, 1, 1.25]],
        [ball(10, 8), '#ee2f3a', [0, .125, -.34], [0, 0, 0], .06]
      ), 0, .7, 0],
      tail: [join([roundBox(.09, .035, .3, .015), '#ee2f3a', [-.05, -.04, -.16], [-.35, .3, 0]], [roundBox(.09, .035, .26, .015), '#cf2230', [.06, -.02, -.14], [-.15, -.35, 0]]), 0, .82, -.34],
      torso: [join([ball(18, 12), K, [0, 0, 0], [0, 0, 0], [.19, .21, .165]], [cyl(.186, .182, .055), '#ee2f3a', [0, -.03, 0], [0, 0, 0], [1, 1, .87]]), 0, .31, 0],
      armL: [join([ball(12, 8), K2, [0, -.06, 0], [0, 0, 0], [.07, .13, .07]], [ball(10, 8), '#f0b48a', [0, -.17, .01], [0, 0, 0], .055]), -.215, .41, 0],
      armR: [join([ball(12, 8), K2, [0, -.06, 0], [0, 0, 0], [.07, .13, .07]], [ball(10, 8), '#f0b48a', [0, -.17, .01], [0, 0, 0], .055]), .215, .41, 0],
      legL: [join([ball(12, 8), K2, [0, -.05, 0], [0, 0, 0], [.08, .11, .08]], [ball(12, 8), K2, [0, -.12, .03], [0, 0, 0], [.08, .055, .11]]), -.09, .17, 0],
      legR: [join([ball(12, 8), K2, [0, -.05, 0], [0, 0, 0], [.08, .11, .08]], [ball(12, 8), K2, [0, -.12, .03], [0, 0, 0], [.08, .055, .11]]), .09, .17, 0],
    }));
    return figure(g, ninjaGhost);
  }

  const bombParts = () => [[ball(32, 22), '#223a63', [0, 0, 0], [0, 0, 0], .33], [cyl(.1, .12, .1), '#31507f', [.1, .3, 0], [0, 0, -.32]],
    [new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new V(.115, .34, 0), new V(.15, .43, 0), new V(.21, .47, .01), new V(.25, .52, .02)]), 8, .026, 7), '#d9b98a']];
  const shiny = mat({ roughness: .18, metalness: .1, envMapIntensity: 1.5 });
  function bomb() {
    const root = new THREE.Group(), m = new THREE.Mesh(once('bomb', () => join(...bombParts())), shiny); m.castShadow = true; m.position.y = .33;
    root.add(m); root.ball = m; root.spark = spark(); root.spark.position.set(.27, .54, .02); m.add(root.spark);
    return root;
  }
  function walker() {
    const leg = () => join([cyl(.05, .055, .16, 10), '#39404f', [0, -.05, 0]], [ball(14, 10), '#f08a24', [0, -.15, .04], [0, 0, 0], [.095, .07, .135]]);
    const g = once('walker', () => ({
      head: [join(...bombParts(), [ball(14, 10), '#fff', [-.11, .03, .285], [0, 0, 0], [.075, .095, .05]], [ball(14, 10), '#fff', [.11, .03, .285], [0, 0, 0], [.075, .095, .05]],
        [ball(10, 8), '#14101f', [-.095, .02, .325], [0, 0, 0], [.035, .05, .02]], [ball(10, 8), '#14101f', [.095, .02, .325], [0, 0, 0], [.035, .05, .02]]), 0, .56, 0],
      legL: [leg(), -.13, .23, 0], legR: [leg(), .13, .23, 0],
    }));
    const f = figure(g, ninjaGhost); f.head.material = shiny; f.spark = spark(); f.spark.position.set(.27, .54, .02); f.head.add(f.spark); return f;
  }

  // ---- sprites ----
  const sprite = (tex, size, o = {}) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, ...o })); s.scale.setScalar(size); return s; };
  const starTex = canvas(128, 128, g => {
    const r = g.createRadialGradient(64, 64, 2, 64, 64, 62); r.addColorStop(0, '#fff'); r.addColorStop(.2, '#fff3a8'); r.addColorStop(.45, 'rgba(255,170,30,.75)'); r.addColorStop(1, 'rgba(255,90,0,0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128); g.translate(64, 64); g.fillStyle = '#fffbe0'; g.beginPath();
    for (let i = 0; i < 16; i++) { const q = i % 2 ? 14 : (i % 4 ? 36 : 54), a = i / 16 * Math.PI * 2; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.fill();
  });
  const spark = () => sprite(starTex, .5, { blending: THREE.AdditiveBlending });
  const textTex = (t, colour) => canvas(128, 128, g => { g.font = '900 104px Arial Rounded MT Bold, Arial Black, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 18; g.strokeStyle = '#fff'; g.strokeText(t, 64, 70); g.fillStyle = colour; g.fillText(t, 64, 70); });
  const alarmTex = textTex('!', '#ee2f3a'), dizzyTex = textTex('?', '#7a63d8');

  // ---- houses. Every panel is modelled on its own, then a house is joined into one mesh that panels can be taken out of ----
  const LAMP = '#ffd75e', PAINT = {
    desert: { wall: '#f8e2b2', wallB: '#f5dcaa', wall2: '#ecd09a', plinth: '#d3b47c', roof: '#f7e8c4', lip: '#e6cb94', wood: '#cf7a2c', wood2: '#a9591d', pane: '#5b3418', door: '#b5662a', cloth: '#f59a1c', flag: '#d8262c', stripe: '#e022c0', white: '#ffffff', back: '#e0bf85' },
    grass: { wall: '#fdeccd', wallB: '#f9e4bf', wall2: '#ecd2a4', plinth: '#c7a271', roof: '#f0d9ae', lip: '#d9a864', wood: '#c98743', wood2: '#93582a', pane: '#5a3a24', door: '#8d5630', cloth: '#f28a2c', flag: '#3f97ea', stripe: '#3b86ea', white: '#ffffff', back: '#dcbc8c' },
    night: { wall: '#9ba2bd', wallB: '#949bb7', wall2: '#838aa6', plinth: '#6d7391', roof: '#b4bace', lip: '#ced4e4', wood: '#c3cadc', wood2: '#737a97', pane: LAMP, door: '#5c637f', cloth: '#5a86e6', flag: '#e0453a', stripe: '#4f86ea', white: '#e8ecf8', back: LAMP },
  };
  const archShape = (w, h) => { const q = new THREE.Shape(); q.moveTo(-w / 2, 0); q.lineTo(w / 2, 0); q.lineTo(w / 2, h - w / 2); q.absarc(0, h - w / 2, w / 2, 0, Math.PI, false); q.lineTo(-w / 2, 0); return new THREE.ExtrudeGeometry(q, { depth: .05, bevelEnabled: false, curveSegments: 8 }); };
  const box = (w, h, d, r = .015) => roundBox(w, h, d, Math.min(r, w / 2.2, h / 2.2, d / 2.2), 1);
  function panelGeo(p, C) {
    const list = [];
    if (p.kind === 'wall') {                     // drawn facing +z, x along the wall, then turned to its side
      const len = p.side[1] === 'z' ? p.size[0] : p.size[2], H = p.size[1], t = Math.min(p.size[0], p.size[2]), f = t / 2, b = -H / 2;
      const n = p.name.charCodeAt(p.name.length - 1) + p.name.charCodeAt(1);
      list.push([box(len, H, t, .012), n % 2 ? C.wall : C.wallB]);
      if (p.ground) list.push([box(len, .12, t + .05), C.plinth, [0, b + .06, 0]]);
      if (!p.parts.length) list.push([box(.17, .07, .03), C.wall2, [-.14, .18, f]], [box(.13, .07, .03), C.wall2, [.04, .1, f]], [box(.15, .07, .03), C.wall2, [.16, -.22, f]]);
      for (const k of p.parts) {
        if (k === 'window') list.push([box(.36, .42, .06), C.wood2, [0, .1, f]], [box(.25, .31, .06), C.pane, [0, .1, f + .015]], [box(.42, .06, .1), C.lip, [0, -.13, f + .02]]);
        if (k === 'arch') list.push([archShape(.36, .56), C.wood2, [0, b + .3, f - .015]], [archShape(.25, .47), C.pane, [0, b + .34, f]]);
        if (k === 'door') list.push([box(.46, .8, .06), C.wood2, [0, b + .4, f]], [box(.36, .72, .06), C.door, [0, b + .37, f + .02]], [box(.02, .68, .065), C.wood2, [0, b + .37, f + .022]], [box(.05, .05, .05), '#ffd77a', [.11, b + .38, f + .05]]);
        if (k === 'archdoor') list.push([archShape(.5, .84), C.wood2, [0, b, f - .015]], [archShape(.39, .76), C.door, [0, b, f + .005]], [box(.02, .6, .03), C.wood2, [0, b + .33, f + .05]]);
        if (k === 'lit') list.push([box(len * .96, H * .92, .03), C.back, [0, 0, -f - .01]]);
        if (k === 'flag') list.push([box(.34, .55, .025), C.flag, [.02, H / 2 - .16, f + .03]], [box(.42, .05, .05), C.wood, [.02, H / 2 + .11, f + .03]]);
        if (k === 'ladder') { const L = H + .5, a = -.2, at = y => [0, b + L / 2 * Math.cos(a) + y * Math.cos(a), f + .2 + y * Math.sin(a)];
          for (const x of [-.16, .16]) { const q = at(0); list.push([box(.06, L, .06), C.wood, [x, q[1], q[2]], [a, 0, 0]]); }
          for (let i = 0; i < 6; i++) list.push([box(.34, .05, .05), C.wood2, at(-L / 2 + .16 + i * .24), [a, 0, 0]]); }
        if (k === 'stairs') for (let i = 0; i < 7; i++) { const h = (i + 1) / 7 * H; list.push([box(.2, h, .3), i % 2 ? C.lip : C.roof, [.66 - i * .2, b + h / 2, f + .15]]); }
      }
      const g = join(...list); g.rotateY({ '+z': 0, '-z': Math.PI, '+x': Math.PI / 2, '-x': -Math.PI / 2 }[p.side]); return g;
    }
    const u = p.size[0], T = p.size[1];
    list.push([box(u, T, u, .012), C.roof]);
    if (p.covered) return join(...list);
    for (const [ex, ez] of p.edges) {
      const L = ex ? [.09, .12, u + .04] : [u + .04, .12, .09], c = u / 2 - .02; list.push([box(...L), C.lip, [ex * c, T / 2 + .04, ez * c]]);
      if (p.parts.includes('fence')) {
        list.push([box(...(ex ? [.07, .07, u + .06] : [u + .06, .07, .07])), C.wood, [ex * c, T / 2 + .3, ez * c]]);
        for (const e of [-1, 1]) list.push([box(.09, .36, .09), C.wood2, ex ? [ex * c, T / 2 + .18, e * c] : [e * c, T / 2 + .18, ez * c]]);
      }
    }
    if (p.parts.includes('awning')) { for (const x of [-.32, .32]) list.push([box(.07, x < 0 ? .72 : .86, .07), C.wood2, [x, T / 2 + (x < 0 ? .36 : .43), .3]]); list.push([box(.92, .06, .9), C.cloth, [0, T / 2 + .82, -.02], [0, 0, .16]]); }
    if (p.parts.includes('stripes')) for (let i = 0; i < 5; i++) list.push([box(.225, .05, .8), i % 2 ? C.white : C.stripe, [-.12 + i * .22, T / 2 + .27, .14], [.3, 0, 0]]);
    if (p.parts.includes('post')) list.push([box(.09, .6, .09), C.wood2, [-.24, T / 2 + .3, .22]]);
    return join(...list);
  }
  const houseMat = mat({ roughness: .85, envMapIntensity: .6 }), glowNow = { value: 0 };
  houseMat.onBeforeCompile = q => {             // panels a bomb is about to hit glow
    q.uniforms.glowNow = glowNow;
    q.vertexShader = 'attribute float hot; varying float vHot; attribute float lamp; varying float vLamp;\n' + q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vHot = hot; vLamp = lamp;');
    q.fragmentShader = 'uniform float glowNow; varying float vHot; varying float vLamp;\n' + q.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(.95,.42,.08) * vHot * glowNow + vec3(1.,.66,.16) * vLamp * .75;');
  };
  const built = {};                             // each type is modelled once, later copies reuse it
  const lampC = new THREE.Color(LAMP), lamps = g => { const c = g.attributes.color.array, out = new Float32Array(c.length / 3); for (let i = 0; i < out.length; i++) out[i] = Math.abs(c[i * 3] - lampC.r) + Math.abs(c[i * 3 + 1] - lampC.g) + Math.abs(c[i * 3 + 2] - lampC.b) < .01 ? 1 : 0; g.setAttribute('lamp', new THREE.BufferAttribute(out, 1)); return g; };
  function house(h, theme) {
    const key = h.type + theme, B = built[key] || (built[key] = (() => {
      const pos = [], nor = [], col = [], uv = [], lamp = [], range = {}, geo = {}; let n = 0;
      for (const p of h.panels) {
        const g = geo[p.name] = lamps(panelGeo(p, PAINT[theme])), c = g.attributes.position.count; range[p.name] = [n, c]; n += c;
        const a = g.attributes.position.array; for (let i = 0; i < a.length; i += 3) pos.push(a[i] + p.l[0], a[i + 1] + p.l[1], a[i + 2] + p.l[2]);
        for (const v of g.attributes.normal.array) nor.push(v); for (const v of g.attributes.color.array) col.push(v); for (const v of g.attributes.uv.array) uv.push(v); for (const v of g.attributes.lamp.array) lamp.push(v);
      }
      return { lamp: new THREE.Float32BufferAttribute(lamp, 1), pos: new Float32Array(pos), nor: new THREE.Float32BufferAttribute(nor, 3), col: new THREE.Float32BufferAttribute(col, 3), uv: new THREE.Float32BufferAttribute(uv, 2), range, geo, n };
    })());
    for (const p of h.panels) p.geo = B.geo[p.name];
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(B.pos.slice(), 3)); G.setAttribute('normal', B.nor); G.setAttribute('color', B.col); G.setAttribute('uv', B.uv); G.setAttribute('lamp', B.lamp); G.setAttribute('hot', new THREE.BufferAttribute(new Float32Array(B.n), 1));
    const m = new THREE.Mesh(G, houseMat); m.castShadow = m.receiveShadow = true; m.position.set(h.x, 0, h.z); m.rotation.y = h.a; m.frustumCulled = false;
    m.take = p => { const [a, c] = B.range[p.name]; G.attributes.position.array.fill(0, a * 3, (a + c) * 3); G.attributes.position.needsUpdate = true; };
    m.heat = (p, v) => { if ((p.hot || 0) === v) return; p.hot = v; const [a, c] = B.range[p.name]; G.attributes.hot.array.fill(v, a, a + c); G.attributes.hot.needsUpdate = true; };
    return m;
  }
  const loosePanel = p => { const m = new THREE.Mesh(p.geo, houseMat); m.castShadow = m.receiveShadow = true; return m; };

  // A square cut into six by random lines, two ways. Wall and roof panels break along these
  function shards() {
    const cut = (poly, px, py, a) => { const nx = Math.cos(a), ny = Math.sin(a), L = [], R = []; poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length], d = (p[0] - px) * nx + (p[1] - py) * ny, e = (q[0] - px) * nx + (q[1] - py) * ny; if (d >= 0) L.push(p); if (d <= 0) R.push(p); if (d * e < 0) { const k = d / (d - e), m = [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; L.push(m); R.push(m); } }); return [L, R]; };
    const area = p => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
    return [[[.08, -.05, .5], [-.05, .1, 1.75], [.1, .12, 2.75]], [[-.1, .06, .15], [.12, -.08, 1.3], [-.02, -.02, 2.35]]].map(lines => {
      let ps = [[[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]]]; for (const [x, y, a] of lines) ps = ps.flatMap(p => cut(p, x, y, a).filter(q => q.length > 2 && area(q) > .004));
      return ps.sort((a, b) => area(b) - area(a)).slice(0, 6).map(p => {
        const cx = p.reduce((s, q) => s + q[0], 0) / p.length, cy = p.reduce((s, q) => s + q[1], 0) / p.length;
        const g = new THREE.ExtrudeGeometry(new THREE.Shape(p.map(q => new THREE.Vector2(q[0] - cx, q[1] - cy))), { depth: 1, bevelEnabled: false }); g.translate(0, 0, -.5); g.rotateX(-Math.PI / 2);
        const c = [], no = g.attributes.normal; for (let i = 0; i < no.count; i++) { const v = Math.abs(no.getY(i)) > .5 ? 1 : .78; c.push(v, v * .96, v * .88); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
        return { geo: g, x: cx, z: -cy };
      });
    });
  }

  function cactus() {
    const G = '#3aa52f', D = '#2f8a28', arm = (x, y, h) => [[cyl(.085, .085, .2, 10), D, [x * .16, y, 0], [0, 0, Math.PI / 2]], [ball(10, 8), G, [x * .27, y, 0], [0, 0, 0], .1], [cyl(.095, .095, h, 10), G, [x * .27, y + h / 2, 0]], [ball(10, 8), G, [x * .27, y + h, 0], [0, 0, 0], .095]];
    return join([cyl(.13, .14, .62, 12), G, [0, .31, 0]], [ball(12, 8), G, [0, .62, 0], [0, 0, 0], [.13, .12, .13]], ...arm(-1, .3, .2), ...arm(1, .24, .26), ...[0, 1, 2, 3].map(i => [box(.02, .6, .02), D, [Math.cos(i * 1.57 + .5) * .13, .32, Math.sin(i * 1.57 + .5) * .13]]));
  }
  const pebble = () => { const g = new THREE.IcosahedronGeometry(1, 1).toNonIndexed(), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, Math.max(-.2, p.getY(i))); g.computeVertexNormals(); return join([g, '#d9a883', [0, .02, 0], [0, 0, 0], [.27, .13, .2]]); };

  // ---- things standing about ----
  function prop(kind) {
    const flat = (g, sy = 1) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, Math.max(-.2, p.getY(i)) * sy); g.computeVertexNormals(); return g; }, ico = d => new THREE.IcosahedronGeometry(1, d).toNonIndexed();
    if (kind === 'cactus') return cactus();
    if (kind === 'rock') return pebble();
    if (kind === 'tree') return join([cyl(.09, .11, .34, 8), '#8d5a30', [0, .17, 0]], ...[[.44, .5, .5], [.35, .46, .82], [.25, .42, 1.12]].map(([r, h, y], i) => [new THREE.ConeGeometry(r, h, 9), ['#3da43a', '#46b341', '#52c24a'][i], [0, y, 0]]));
    if (kind === 'bush') return join([flat(ico(1)), '#58bb3c', [0, .1, 0], [0, 0, 0], [.34, .34, .32]], [flat(ico(1)), '#69cb49', [.2, .08, .1], [0, 0, 0], [.22, .22, .22]], [flat(ico(1)), '#4dae34', [-.22, .06, .06], [0, 0, 0], .2], ...[[0, .42, .1], [.24, .27, .2], [-.18, .26, .2]].flatMap(q => [[ball(7, 5), '#ffffff', q, [0, 0, 0], .055], [ball(6, 4), '#ffd33d', [q[0], q[1] + .035, q[2] + .03], [0, 0, 0], .025]]));
    if (kind === 'flower') return join(...[[0, 0], [.17, .09], [-.13, .13]].flatMap(([x, z], i) => [[cyl(.012, .012, .12, 5), '#4a9e2a', [x, .06, z]], [ball(7, 5), ['#ffffff', '#ffd9ec', '#fff3b0'][i], [x, .13, z], [0, 0, 0], [.055, .03, .055]], [ball(6, 4), '#ffc629', [x, .15, z], [0, 0, 0], .022]]));
    if (kind === 'plant') return join([box(.46, .24, .46, .04), '#a7aec6', [0, .12, 0]], [box(.38, .02, .38), '#5d4637', [0, .24, 0]], ...[[0, .48, 0, .2], [.13, .38, .08, .15], [-.13, .4, .06, .15], [.02, .37, -.13, .15]].map(([x, y, z, q], i) => [ico(1), i % 2 ? '#46ad52' : '#5cc264', [x, y, z], [0, 0, 0], q]));
    if (kind === 'ac') return join([box(.78, .48, .78, .05), '#cfd5e6', [0, .26, 0]], [cyl(.29, .29, .03, 18), '#545b78', [0, .51, 0]], ...[0, 1, 2].map(i => [box(.5, .02, .09), '#98a0ba', [0, .53, 0], [0, i * Math.PI / 3, 0]]), [box(.6, .04, .02), '#8f97b1', [0, .18, .4]], [box(.6, .04, .02), '#8f97b1', [0, .28, .4]]);
    if (kind === 'antenna') return join([box(.5, .14, .5), '#8d94b0', [0, .07, 0]], ...[[-.14, -.14], [.14, -.14], [0, .15]].map(([x, z]) => [box(.04, 1.7, .04), '#c3cadc', [x * .7, .95, z * .7], [z * -.12, 0, x * .12]]), ...[.4, .75, 1.1, 1.45].map(y => [box(.26 - y * .06, .03, .26 - y * .06), '#8d94b0', [0, y, 0]]), [box(.03, .5, .03), '#dfe4f2', [0, 2, 0]], [ball(8, 6), '#ff4a3a', [0, 2.28, 0], [0, 0, 0], .07]);
    if (kind === 'dish') { const g = new THREE.SphereGeometry(1, 16, 6, 0, Math.PI * 2, 0, 1); return join([cyl(.05, .07, .5, 8), '#8d94b0', [0, .25, 0]], [cyl(.18, .2, .06, 12), '#737a97', [0, .03, 0]], [g, '#e8ecf6', [0, .28, .12], [2.2, 0, .3], [.4, .3, .4]], [g.clone().scale(.97, .97, .97), '#b5bdd3', [0, .29, .125], [2.2, 0, .3], [.4, .3, .4]], [cyl(.012, .012, .3, 5), '#737a97', [.05, .62, .22], [.7, 0, .2]]); }
    if (kind === 'vent') return join([box(.4, .07, .4), '#a7aec6', [0, .035, 0]], [box(.3, .02, .05), '#5b627e', [0, .075, -.1]], [box(.3, .02, .05), '#5b627e', [0, .075, 0]], [box(.3, .02, .05), '#5b627e', [0, .075, .1]]);
    return join([cyl(.24, .24, .6, 14), '#c0603a', [0, .3, 0]], [cyl(.255, .255, .05, 14), '#8b909f', [0, .14, 0]], [cyl(.255, .255, .05, 14), '#8b909f', [0, .46, 0]], [cyl(.2, .2, .02, 14), '#8a4327', [0, .605, 0]]);
  }
  const PROP_BITS = { cactus: ['#3aa52f', '#7ed16a'], rock: ['#d9a883'], tree: ['#46b341', '#8d5a30'], bush: ['#58bb3c', '#ffffff'], flower: ['#ffffff', '#ffd33d'], plant: ['#5cc264', '#a7aec6'], ac: ['#cfd5e6', '#545b78'], antenna: ['#c3cadc', '#8d94b0'], dish: ['#e8ecf6', '#8d94b0'], vent: ['#a7aec6'], barrel: ['#c0603a', '#8b909f'] };

  // ---- the ground: one outline, three looks ----
  const outline = ({ a, b, p }, grow, n) => Array.from({ length: n }, (_, i) => { const t = i / n * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), k = (Math.abs(c) ** p + Math.abs(s) ** p) ** (-1 / p); return [c * k * (a + grow), s * k * (b + grow)]; });
  const blob = (g, W, H, n, a, b) => { for (let i = 0; i < n; i++) { const x = Math.random() * W, y = Math.random() * H, r = 30 + Math.random() * 90, q = g.createRadialGradient(x, y, 0, x, y, r), k = i % 2 ? a : b; q.addColorStop(0, `rgba(${k},.35)`); q.addColorStop(1, `rgba(${k},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); } };
  const LAND = {
    desert: { grow: .3, n: 26, rough: .012, route: 'rgba(196,140,50,.30)', burn: '92,52,24',
      sides: [[0, 1, -.34, 1.012, ['#eebf55']], [-.34, 1.012, -.5, .985, ['#c9973e']], [-.5, .985, -2.3, .965, ['#5a5777', '#504d6d', '#625f80']], [-2.3, .965, -4.6, .55, ['#3f3d59', '#47445f']]],
      paint(g, W, H) { g.fillStyle = '#ffdf86'; g.fillRect(0, 0, W, H); blob(g, W, H, 34, '255,240,180', '240,196,96'); g.lineCap = 'round'; for (let i = 0; i < 16; i++) { const x = Math.random() * W, y = Math.random() * H; g.strokeStyle = 'rgba(214,164,74,.35)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 22, y - 9, x + 46, y); g.stroke(); } } },
    grass: { grow: .35, n: 56, rough: .008, route: 'rgba(52,112,20,.32)', burn: '58,40,20',
      sides: [[0, 1, -.22, 1.014, ['#6fc02c', '#67b527']], [-.22, 1.014, -.36, .992, ['#4f9420']], [-.36, .992, -1.25, .985, ['#9a6238', '#8c5730', '#a46b3f']], [-1.25, .985, -2.4, .97, ['#7a4a29', '#6e4224']]],
      paint(g, W, H, X, Z) { for (let i = -7; i < 7; i++) for (let j = -8; j < 8; j++) { g.fillStyle = (i + j) % 2 ? '#8bd63f' : '#7fcb36'; g.fillRect(X(i), Z(j), 61, 61); } blob(g, W, H, 22, '176,232,92', '92,172,36');
        for (let i = 0; i < 70; i++) { const x = Math.random() * W, y = Math.random() * H; g.strokeStyle = 'rgba(74,148,28,.55)'; g.lineWidth = 2.5; g.lineCap = 'round'; for (const d of [-5, 0, 5]) { g.beginPath(); g.moveTo(x + d * .4, y); g.lineTo(x + d, y - 8 + Math.abs(d) * .5); g.stroke(); } } } },
    night: { grow: .35, n: 56, rough: 0, route: 'rgba(38,42,66,.35)', burn: '20,18,30',
      sides: [[0, 1, -.42, 1.02, ['#a4abc4', '#989fb9']], [-.42, 1.02, -.6, .985, ['#5f6684']]],
      paint(g, W, H, X, Z) { for (let i = -7; i < 7; i++) for (let j = -8; j < 8; j++) { const v = Math.random() * 9 | 0; g.fillStyle = `rgb(${134 + v},${138 + v},${160 + v})`; g.fillRect(X(i), Z(j), 61, 61); g.strokeStyle = 'rgba(78,82,108,.55)'; g.lineWidth = 2; g.strokeRect(X(i), Z(j), 60, 60); } blob(g, W, H, 16, '168,174,202', '92,96,126'); } },
  };
  function island(edge, theme) {
    const L = LAND[theme], { a, b } = edge, A = a + L.grow, B = b + L.grow, PX = 60, W = Math.round(2 * A * PX), HH = Math.round(2 * B * PX), c = document.createElement('canvas'); c.width = W; c.height = HH; const g = c.getContext('2d');
    const rim = outline(edge, L.grow, L.n).map(([x, y], i) => { const k = 1 + L.rough * Math.sin(i * 5.3); return [x * k, y * k]; }), N = rim.length, X = x => (x + A) * PX, Z = z => (z + B) * PX;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const top = new THREE.ShapeGeometry(new THREE.Shape(rim.map(([x, y]) => new THREE.Vector2(x, y)))), p = top.attributes.position, uv = top.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (2 * A) + .5, p.getY(i) / (2 * B) + .5); top.rotateX(-Math.PI / 2);
    const root = new THREE.Group(), floor = new THREE.Mesh(top, new THREE.MeshStandardMaterial({ map: tex, roughness: .95, envMapIntensity: .3 })); floor.receiveShadow = true; root.add(floor);
    const pos = [], col = [], K = new THREE.Color();
    for (let i = 0; i < N; i++) for (const [y0, k0, y1, k1, cs] of L.sides) { const s = rim[i], q = rim[(i + 1) % N]; K.set(cs[i * 7 % cs.length]); for (const [[x, z], y, k] of [[s, y0, k0], [q, y0, k0], [q, y1, k1], [s, y0, k0], [q, y1, k1], [s, y1, k1]]) { pos.push(x * k, y, -z * k); col.push(K.r, K.g, K.b); } }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); sg.computeVertexNormals();
    root.add(new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: THREE.DoubleSide })));
    L.paint(g, W, HH, X, Z);                     // painted once, copied back at every start
    const clean = document.createElement('canvas'); clean.width = W; clean.height = HH; clean.getContext('2d').drawImage(c, 0, 0);
    root.clean = (routes = []) => { g.setLineDash([]); g.drawImage(clean, 0, 0); paintRoutes(g, routes, X, Z, PX / 72, L.route); tex.needsUpdate = true; };
    root.scorch = (x, z, r) => { scorchAt(g, X(x), Z(z), r * PX, L.burn); tex.needsUpdate = true; };
    root.around = AROUND[theme](edge, rim); root.add(root.around); return root;
  }

  // ---- what surrounds each world. Each returns a group with drift(time) ----
  const lump = (sx, sy, sz, seed) => { const g = new THREE.IcosahedronGeometry(1, 1).toNonIndexed(), p = g.attributes.position, h = v => { const q = Math.sin(v * 91.7 + seed) * 43758.5; return q - Math.floor(q); }; for (let i = 0; i < p.count; i++) { const k = .85 + .28 * h(Math.round(p.getX(i) * 40) + Math.round(p.getY(i) * 40) * 3.1 + Math.round(p.getZ(i) * 40) * 7.7); p.setXYZ(i, p.getX(i) * k * sx, p.getY(i) * k * sy, p.getZ(i) * k * sz); } g.computeVertexNormals(); return g; };
  function clouds(root, list, tint, glow, strength) {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, emissive: glow, emissiveIntensity: strength }), all = [];
    for (const [x, y, z, s, v] of list) { const q = new THREE.Mesh(join([lump(1.25 * s, .3 * s, .62 * s, x), tint], [lump(.7 * s, .34 * s, .5 * s, z), tint, [-.35 * s, .14 * s, 0]]), m); q.position.set(x, y, z); root.add(q); all.push([q, x, v]); }
    return t => { for (const [q, x, v] of all) q.position.x = x + Math.sin(t * .12 + x) * 5 * v; };
  }
  const AROUND = {
    desert() {                                   // pale rock towers and clouds
      const root = new THREE.Group(), m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, emissive: '#7ea6ee', emissiveIntensity: .28 });
      root.drift = clouds(root, [[-6.6, -4, -6, 1.15, .2], [6.9, -3.4, -5.2, 1, -.16], [5.4, -5, -9.5, .9, .14], [-7.2, -5, 5.6, 1.2, -.18], [7.4, -5.5, 6.6, 1.3, .15], [1.2, -6, 10.6, 1.3, -.12], [-3.8, -5, 10, .8, .16], [-1.5, -5, -11.5, 1.1, .12]], '#ffffff', '#7ea6ee', .28);
      for (const [x, y, z, s] of [[-3.7, -3.2, -10.6, 1], [4.3, -3.4, -11.2, 1.05], [2.9, -5.5, -8.8, .6]]) { const q = new THREE.Mesh(join([lump(1.15 * s, 1.5 * s, 1 * s, 3), '#b9cdf6', [0, -.9 * s, 0]], [lump(.95 * s, 1.1 * s, .85 * s, 5), '#dde7fc', [.05, .5 * s, 0]], [lump(.62 * s, .65 * s, .6 * s, 9), '#ffffff', [-.05, 1.6 * s, 0]]), m); q.position.set(x, y, z); root.add(q); }
      return root;
    },
    grass(edge, rim) {                           // sea, foam round the shore, rocks
      const root = new THREE.Group(), Y = -1.35, sea = canvas(512, 512, g => { g.fillStyle = '#1499e8'; g.fillRect(0, 0, 512, 512); g.lineCap = 'round'; for (let i = 0; i < 60; i++) { const x = Math.random() * 512, y = Math.random() * 512, w = 24 + Math.random() * 60; for (const [ox, oy] of [[0, 0], [512, 0], [-512, 0]]) { g.strokeStyle = i % 4 ? 'rgba(12,126,206,.5)' : 'rgba(120,222,255,.6)'; g.lineWidth = i % 4 ? 5 : 4; g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + w / 2, y + oy - 9, x + ox + w, y + oy); g.stroke(); } } });
      sea.wrapS = sea.wrapT = THREE.RepeatWrapping; sea.repeat.set(7, 7);
      const water = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), new THREE.MeshBasicMaterial({ map: sea })); water.rotation.x = -Math.PI / 2; water.position.y = Y; root.add(water);
      const ring = (k, o) => { const s = new THREE.Shape(rim.map(([x, y], i) => new THREE.Vector2(x * (k + .012 * Math.sin(i * 2.1)), y * (k + .012 * Math.cos(i * 1.7))))), m = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color: '#c9f3ff', transparent: true, opacity: o, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = Y + .02; root.add(m); return m; };
      const foam = [ring(1.1, .28), ring(1.055, .75)];
      const stone = M0(), put = (x, z, s) => { const q = new THREE.Mesh(join([lump(.75 * s, .6 * s, .6 * s, x), '#8f97a3'], [lump(.35 * s, .28 * s, .3 * s, z), '#a3abb5', [.75 * s, -.1 * s, .25 * s]]), stone); q.position.set(x, Y + .05, z); const f = new THREE.Mesh(new THREE.CircleGeometry(1.25 * s, 18), foam[1].material); f.rotation.x = -Math.PI / 2; f.position.set(x + .15 * s, Y + .03, z + .1 * s); root.add(q, f); };
      put(-5.2, -9.6, .75); put(4.6, -10.6, 1.05); put(-3.4, 9.6, 1.15); put(3.9, 10.2, .8); put(7.2, 3, .8); put(-7.4, -1.5, .8);
      root.drift = t => { sea.offset.set(t * .006, Math.sin(t * .2) * .02); foam[0].scale.setScalar(1 + .012 * Math.sin(t * 1.3)); foam[1].scale.setScalar(1 + .008 * Math.sin(t * 1.3 + .8)); };
      return root;
    },
    night(edge, rim) {                           // the tower below, railings, beacons and the city
      const root = new THREE.Group(), glass = (lit, base) => canvas(128, 256, g => { g.fillStyle = base; g.fillRect(0, 0, 128, 256); for (let i = 0; i < 4; i++) for (let j = 0; j < 8; j++) { g.fillStyle = Math.random() < lit ? ['#e8bf55', '#d9a942', '#f0cf78'][Math.random() * 3 | 0] : '#3a4676'; g.fillRect(7 + i * 31, 6 + j * 32, 21, 22); } });
      const wall = glass(.42, '#474f72'); wall.wrapS = wall.wrapT = THREE.RepeatWrapping; const pos = [], uv = []; let run = 0;
      rim.forEach((a, i) => { const b = rim[(i + 1) % rim.length], l = Math.hypot(a[0] - b[0], a[1] - b[1]), u0 = run / 3.4, u1 = (run += l) / 3.4; for (const [q, y, u] of [[a, -.6, u0], [b, -.6, u1], [b, -16, u1], [a, -.6, u0], [b, -16, u1], [a, -16, u0]]) { pos.push(q[0] * .97, y, -q[1] * .97); uv.push(u, y / 6.4); } });
      const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); G.computeVertexNormals();
      root.add(new THREE.Mesh(G, new THREE.MeshBasicMaterial({ map: wall, side: THREE.DoubleSide })));
      const rail = []; rim.forEach((a, i) => { const b = rim[(i + 1) % rim.length], l = Math.hypot(a[0] - b[0], a[1] - b[1]), t = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), k = .985; for (const y of [.2, .36]) rail.push([box(l + .03, .045, .045), '#dfe4f2', [(a[0] + b[0]) / 2 * k, y, -(a[1] + b[1]) / 2 * k], [0, -t, 0]]); if (i % 2 === 0) rail.push([box(.06, .38, .06), '#8d94b0', [a[0] * k, .19, -a[1] * k]]); });
      const R = new THREE.Mesh(join(...rail), mat({ roughness: .5 })); R.castShadow = true; root.add(R);
      const red = new THREE.MeshBasicMaterial({ color: '#ff4a3a' }), halo = [];
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const px = x * (edge.a - .1), pz = z * (edge.b - .2), q = new THREE.Mesh(ball(12, 8), red); q.scale.setScalar(.13); q.position.set(px, .52, pz); const f = sprite(starTex, .9, { blending: THREE.AdditiveBlending, color: '#ff5a48' }); f.position.set(px, .52, pz); halo.push(f); root.add(q, f); }
      const city = [glass(.3, '#2f3c70'), glass(.18, '#28345f')].map(t => new THREE.MeshBasicMaterial({ map: t })), roofM = new THREE.MeshBasicMaterial({ color: '#3a477c' });
      [[-9.5, -12, 3, 14, -4], [-5.5, -15, 2.6, 18, -3], [0, -17, 3.2, 16, -5], [5, -15.5, 2.6, 20, -2.4], [9.6, -12, 3.2, 15, -4], [-10, -4, 3, 14, -7], [10.4, -3.5, 2.8, 16, -6], [-10.5, 4.5, 3.2, 12, -9], [10.8, 5.2, 3, 12, -8.5], [-13, -9, 3, 20, -4], [13.4, -8.5, 3, 20, -3.6]].forEach(([x, z, w, h, y], i) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), [city[i % 2], city[i % 2], roofM, roofM, city[i % 2], city[i % 2]]); q.position.set(x, y - h / 2, z); root.add(q); });
      const move = clouds(root, [[-7, -5, -8, 1.3, .2], [7.4, -5, -7.5, 1.2, -.16], [-7.6, -7, 7.5, 1.6, -.15], [7.8, -7, 8, 1.7, .15], [0, -9, 11.5, 1.8, .1], [2, -6, -12, 1.2, -.12]], '#93a4e4', '#4a5cae', .45);
      root.drift = t => { move(t); for (const f of halo) f.scale.setScalar(.65 + .4 * (.5 + .5 * Math.sin(t * 2.6))); };
      return root;
    },
  };
  const M0 = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 });
  const gradient = (a, b) => canvas(8, 256, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(0, 0, w, h); });

  function paintRoutes(g, routes, X, Z, k, shade) {
    for (const { route, loop } of routes) {      // the paths of the walking bombs
      g.beginPath(); route.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](X(x), Z(z))); if (loop) g.closePath();
      g.lineCap = g.lineJoin = 'round'; g.setLineDash([]); g.strokeStyle = shade; g.lineWidth = 26 * k; g.stroke();
      g.strokeStyle = 'rgba(255,250,224,.95)'; g.lineWidth = 8 * k; g.setLineDash([1, 19 * k]); g.stroke(); g.setLineDash([]);
    }
  }
  function scorchAt(g, X, Y, q, rgb) {
    const s = g.createRadialGradient(X, Y, 0, X, Y, q); s.addColorStop(0, `rgba(${rgb},.6)`); s.addColorStop(.55, `rgba(${rgb},.32)`); s.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = s; g.beginPath(); for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, k = q * (i % 2 ? 1 : .72 + Math.random() * .2); g.lineTo(X + Math.cos(a) * k, Y + Math.sin(a) * k); } g.fill();
  }

  return { mat, roundBox, join, crates, wreck, stones, rubble, tnt, EDGE, hero, ninja, walker, bomb, PAINT, PROP_BITS, prop, house, loosePanel, glowNow, shards, island, gradient, outline, sprite, alarmTex, dizzyTex, starTex };
})();
