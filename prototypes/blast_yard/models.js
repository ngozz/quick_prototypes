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
  const SAND = { wall: '#f8e2b2', wall2: '#ecd09a', plinth: '#d3b47c', roof: '#f7e8c4', lip: '#e6cb94', wood: '#cf7a2c', wood2: '#a9591d', dark: '#5b3418', door: '#b5662a', cloth: '#f59a1c', flag: '#d8262c', stripe: '#e022c0', white: '#ffffff' };
  const archShape = (w, h) => { const q = new THREE.Shape(); q.moveTo(-w / 2, 0); q.lineTo(w / 2, 0); q.lineTo(w / 2, h - w / 2); q.absarc(0, h - w / 2, w / 2, 0, Math.PI, false); q.lineTo(-w / 2, 0); return new THREE.ExtrudeGeometry(q, { depth: .05, bevelEnabled: false, curveSegments: 8 }); };
  const box = (w, h, d, r = .015) => roundBox(w, h, d, Math.min(r, w / 2.2, h / 2.2, d / 2.2), 1);
  function panelGeo(p, C = SAND) {
    const list = [];
    if (p.kind === 'wall') {                     // drawn facing +z, x along the wall, then turned to its side
      const len = p.side[1] === 'z' ? p.size[0] : p.size[2], H = p.size[1], t = Math.min(p.size[0], p.size[2]), f = t / 2, b = -H / 2;
      const n = p.name.charCodeAt(p.name.length - 1) + p.name.charCodeAt(1);
      list.push([box(len, H, t, .012), n % 2 ? C.wall : '#f5dcaa']);
      if (p.ground) list.push([box(len, .12, t + .05), C.plinth, [0, b + .06, 0]]);
      if (!p.parts.length) list.push([box(.17, .07, .03), C.wall2, [-.14, .18, f]], [box(.13, .07, .03), C.wall2, [.04, .1, f]], [box(.15, .07, .03), C.wall2, [.16, -.22, f]]);
      for (const k of p.parts) {
        if (k === 'window') list.push([box(.36, .42, .06), C.wood2, [0, .1, f]], [box(.25, .31, .06), C.dark, [0, .1, f + .015]], [box(.42, .06, .1), C.lip, [0, -.13, f + .02]]);
        if (k === 'arch') list.push([archShape(.36, .56), C.wood2, [0, b + .3, f - .015]], [archShape(.25, .47), C.dark, [0, b + .34, f]]);
        if (k === 'door') list.push([box(.46, .8, .06), C.wood2, [0, b + .4, f]], [box(.36, .72, .06), C.door, [0, b + .37, f + .02]], [box(.02, .68, .065), C.wood2, [0, b + .37, f + .022]], [box(.05, .05, .05), '#ffd77a', [.11, b + .38, f + .05]]);
        if (k === 'archdoor') list.push([archShape(.5, .84), C.wood2, [0, b, f - .015]], [archShape(.39, .76), C.door, [0, b, f + .005]], [box(.02, .6, .03), C.wood2, [0, b + .33, f + .05]]);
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
    q.vertexShader = 'attribute float hot; varying float vHot;\n' + q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vHot = hot;');
    q.fragmentShader = 'uniform float glowNow; varying float vHot;\n' + q.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(.95,.42,.08) * vHot * glowNow;');
  };
  const built = {};                             // each type is modelled once, later copies reuse it
  function house(h) {
    const B = built[h.type] || (built[h.type] = (() => {
      const pos = [], nor = [], col = [], uv = [], range = {}, geo = {}; let n = 0;
      for (const p of h.panels) {
        const g = geo[p.name] = panelGeo(p), c = g.attributes.position.count; range[p.name] = [n, c]; n += c;
        const a = g.attributes.position.array; for (let i = 0; i < a.length; i += 3) pos.push(a[i] + p.l[0], a[i + 1] + p.l[1], a[i + 2] + p.l[2]);
        for (const v of g.attributes.normal.array) nor.push(v); for (const v of g.attributes.color.array) col.push(v); for (const v of g.attributes.uv.array) uv.push(v);
      }
      return { pos: new Float32Array(pos), nor: new THREE.Float32BufferAttribute(nor, 3), col: new THREE.Float32BufferAttribute(col, 3), uv: new THREE.Float32BufferAttribute(uv, 2), range, geo, n };
    })());
    for (const p of h.panels) p.geo = B.geo[p.name];
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(B.pos.slice(), 3)); G.setAttribute('normal', B.nor); G.setAttribute('color', B.col); G.setAttribute('uv', B.uv); G.setAttribute('hot', new THREE.BufferAttribute(new Float32Array(B.n), 1));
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

  // ---- floating island ----
  function island({ a, b }) {
    const A = a + .3, B = b + .3, PX = 60, N = 26, W = 2 * A * PX, HH = 2 * B * PX, c = document.createElement('canvas'); c.width = W; c.height = HH; const g = c.getContext('2d');
    const rim = Array.from({ length: N }, (_, i) => { const t = i / N * Math.PI * 2, k = 1 + .012 * Math.sin(i * 5.3); return [Math.cos(t) * A * k, Math.sin(t) * B * k]; });
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const top = new THREE.ShapeGeometry(new THREE.Shape(rim.map(([x, y]) => new THREE.Vector2(x, y)))), p = top.attributes.position, uv = top.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (2 * A) + .5, p.getY(i) / (2 * B) + .5); top.rotateX(-Math.PI / 2);
    const root = new THREE.Group(), floor = new THREE.Mesh(top, new THREE.MeshStandardMaterial({ map: tex, roughness: .95, envMapIntensity: .3 })); floor.receiveShadow = true; root.add(floor);
    const pos = [], col = [], K = new THREE.Color(), quad = (i, y0, k0, y1, k1, colour) => { const p = rim[i], q = rim[(i + 1) % N], v = [[p, y0, k0], [q, y0, k0], [q, y1, k1], [p, y0, k0], [q, y1, k1], [p, y1, k1]]; K.set(colour); for (const [[x, z], y, k] of v) { pos.push(x * k, y, -z * k); col.push(K.r, K.g, K.b); } };
    for (let i = 0; i < N; i++) { quad(i, 0, 1, -.34, 1.012, '#eebf55'); quad(i, -.34, 1.012, -.5, .985, '#c9973e'); quad(i, -.5, .985, -2.3, .965, ['#5a5777', '#504d6d', '#625f80'][i * 7 % 3]); quad(i, -2.3, .965, -4.6, .55, ['#3f3d59', '#47445f'][i % 2]); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); sg.computeVertexNormals();
    root.add(new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: THREE.DoubleSide })));
    const X = x => (x + A) * PX, Z = z => (z + B) * PX;
    { // the sand is painted once and copied back at every start
      g.setLineDash([]); g.fillStyle = '#ffdf86'; g.fillRect(0, 0, W, HH);
      for (let i = 0; i < 34; i++) { const x = Math.random() * W, y = Math.random() * HH, r = 30 + Math.random() * 90, q = g.createRadialGradient(x, y, 0, x, y, r), k = i % 2 ? '255,240,180' : '240,196,96'; q.addColorStop(0, `rgba(${k},.35)`); q.addColorStop(1, `rgba(${k},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
      g.lineCap = 'round'; for (let i = 0; i < 16; i++) { const x = Math.random() * W, y = Math.random() * HH; g.strokeStyle = 'rgba(214,164,74,.35)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 22, y - 9, x + 46, y); g.stroke(); }
    }
    const sand = document.createElement('canvas'); sand.width = W; sand.height = HH; sand.getContext('2d').drawImage(c, 0, 0);
    root.clean = (routes = []) => {
      g.setLineDash([]); g.drawImage(sand, 0, 0);
      paintRoutes(g, routes, X, Z, PX / 72, 'rgba(196,140,50,.30)'); tex.needsUpdate = true;
    };
    root.scorch = (x, z, r) => { scorchAt(g, X(x), Z(z), r * PX, '92,52,24'); tex.needsUpdate = true; };
    root.clean(); return root;
  }
  function sky() {                               // clouds and pale rock towers drifting below and behind the island
    const root = new THREE.Group(), lump = (sx, sy, sz, seed) => { const g = new THREE.IcosahedronGeometry(1, 1).toNonIndexed(), p = g.attributes.position, h = v => { const q = Math.sin(v * 91.7 + seed) * 43758.5; return q - Math.floor(q); }; for (let i = 0; i < p.count; i++) { const k = .85 + .28 * h(Math.round(p.getX(i) * 40) + Math.round(p.getY(i) * 40) * 3.1 + Math.round(p.getZ(i) * 40) * 7.7); p.setXYZ(i, p.getX(i) * k * sx, p.getY(i) * k * sy, p.getZ(i) * k * sz); } g.computeVertexNormals(); return g; };
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, emissive: '#7ea6ee', emissiveIntensity: .28 });
    const put = (g, x, y, z, v) => { const q = new THREE.Mesh(g, m); q.position.set(x, y, z); q.v = v; q.x0 = x; root.add(q); };
    for (const [x, y, z, s, v] of [[-6.6, -4, -6, 1.15, .2], [6.9, -3.4, -5.2, 1, -.16], [5.4, -5, -9.5, .9, .14], [-7.2, -5, 5.6, 1.2, -.18], [7.4, -5.5, 6.6, 1.3, .15], [1.2, -6, 10.6, 1.3, -.12], [-3.8, -5, 10, .8, .16], [-1.5, -5, -11.5, 1.1, .12]]) put(join([lump(1.25 * s, .3 * s, .62 * s, x), '#ffffff'], [lump(.7 * s, .34 * s, .5 * s, z), '#f4f8ff', [-.35 * s, .14 * s, 0]]), x, y, z, v);
    for (const [x, y, z, s] of [[-3.7, -3.2, -10.6, 1], [4.3, -3.4, -11.2, 1.05], [2.9, -5.5, -8.8, .6]]) put(join([lump(1.15 * s, 1.5 * s, 1 * s, 3), '#b9cdf6', [0, -.9 * s, 0]], [lump(.95 * s, 1.1 * s, .85 * s, 5), '#dde7fc', [.05, .5 * s, 0]], [lump(.62 * s, .65 * s, .6 * s, 9), '#ffffff', [-.05, 1.6 * s, 0]]), x, y, z, 0);
    root.drift = t => { for (const q of root.children) if (q.v) q.position.x = q.x0 + Math.sin(t * .12 + q.x0) * 2 * q.v * 5 * .5; };
    return root;
  }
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

  // ---- metal yard ----
  const FW = 9, FD = 11, PX = 72;
  function floor() {
    const c = document.createElement('canvas'); c.width = FW * PX; c.height = FD * PX; const g = c.getContext('2d');
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(FW, FD), new THREE.MeshStandardMaterial({ map: tex, roughness: .95, envMapIntensity: .35 }));
    m.rotation.x = -Math.PI / 2; m.receiveShadow = true;
    m.clean = (routes = []) => {
      for (let i = 0; i < FW; i++) for (let j = 0; j < FD; j++) {
        const a = (i + j) % 2, x = i * PX, y = j * PX, s = g.createLinearGradient(x, y, x + PX, y + PX);
        s.addColorStop(0, a ? '#83c638' : '#62ab2a'); s.addColorStop(1, a ? '#78bb31' : '#579d25'); g.fillStyle = s; g.fillRect(x, y, PX, PX);
        g.fillStyle = 'rgba(255,255,200,.10)'; g.fillRect(x, y, PX, 2); g.fillRect(x, y, 2, PX);
      }
      paintRoutes(g, routes, x => (x + FW / 2) * PX, z => (z + FD / 2) * PX, 1, 'rgba(40,70,15,.28)');
      tex.needsUpdate = true;
    };
    m.scorch = (x, z, r) => {
      scorchAt(g, (x + FW / 2) * PX, (z + FD / 2) * PX, r * PX, '42,32,20');
      tex.needsUpdate = true;
    };
    m.clean(); return m;
  }

  function yard() {
    const root = new THREE.Group(), low = -1.3, metal = [], glow = [], out = [];
    const block = (x, z, w, d, top) => {
      const h = top - low, tint = ['#8d8ba6', '#85839f', '#9391ac'][Math.floor(Math.random() * 3)];
      metal.push([roundBox(w - .03, h, d - .03, .06, 2), tint, [x, top - h / 2, z]]);
      for (const a of [-1, 1]) for (const b of [-1, 1]) metal.push([cyl(.035, .035, .03, 8), '#5f5d79', [x + a * (w / 2 - .14), top + .005, z + b * (d / 2 - .14)]]);
      return h;
    };
    const T = .85, X = 4.5 + T / 2, Z = 5.5 + T / 2;
    for (let i = 0; i < 10; i++) {
      const w = (9 + 2 * T) / 10, x = -4.5 - T + w * (i + .5);
      block(x, -Z, w, T, .85); block(x, Z, w, T, .32);
      for (const y of [.12, -.95]) for (const a of [-1, 1]) metal.push([cyl(.035, .035, .03, 8), '#5f5d79', [x + a * (w / 2 - .14), y, Z + T / 2], [Math.PI / 2, 0, 0]]);
    }
    for (let i = 0; i < 10; i++) { const d = 1.1, z = -5.5 + d * (i + .5); block(-X, z, T, d, i > 8 ? .55 : .85); block(X, z, T, d, i > 8 ? .55 : .85); }
    for (const s of [-1, 1]) {
      glow.push([roundBox(.22, .08, .6, .03), '#ffd23a', [s * X, .87, -3.85]], [roundBox(.22, .08, .6, .03), '#ffd23a', [s * X, .87, 1.65]]);
      glow.push([roundBox(.9, .2, .08, .03), '#ffd23a', [s * 4.1, -.35, Z + T / 2]]);
      metal.push([roundBox(1.05, .32, .06, .02), '#5f5d79', [s * 4.1, -.35, Z + T / 2]]);
    }
    // ground around the arena
    out.push([new THREE.BoxGeometry(60, .4, 60), '#3d4069', [0, low - .2, 0]]);
    for (let i = -4; i <= 4; i++) out.push([new THREE.BoxGeometry(.05, .02, 60), '#343761', [i * 2.4 + 1.2, low + .005, 0]]);
    for (const z of [-13, -10.4, 8.4, 11, 13.6]) out.push([new THREE.BoxGeometry(60, .02, .05), '#343761', [0, low + .005, z]]);
    const barrel = (x, z) => { out.push([cyl(.42, .42, 1.05), '#d8343c', [x, low + .52, z]], [cyl(.33, .33, .02), '#a8222b', [x, low + 1.06, z]]); for (const y of [.08, .36, .7, 1]) out.push([new THREE.TorusGeometry(.42, .035, 6, 22), '#ef5a5e', [x, low + y, z], [Math.PI / 2, 0, 0]]); };
    barrel(4.4, -8.6); barrel(5.1, -7.7); barrel(5.6, -9); barrel(1.1, 10.6);
    const pipe = (pts, r, colour) => out.push([new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new V(...p)), false, 'catmullrom', .12), 40, r, 10), colour]);
    pipe([[-3.4, low + .35, 8.4], [-1.4, low + .35, 8.4], [-.9, low + .35, 8.8], [-.9, low + .35, 14]], .17, '#74769f');
    pipe([[3.4, low + .35, 8.4], [2.7, low + .35, 8.4], [2.2, low + .35, 8.8], [2.2, low + .35, 14]], .17, '#74769f');
    pipe([[-6.9, low + .3, -12], [-6.9, low + .3, 14]], .2, '#5d5f8a'); pipe([[6.9, low + .3, -12], [6.9, low + .3, 14]], .2, '#5d5f8a');
    const rail = (x0, x1, z) => { for (let x = x0; x <= x1 + .01; x += (x1 - x0) / 2) out.push([cyl(.05, .05, .8, 8), '#6c6d92', [x, low + .4, z]]); for (const y of [.8, .45]) out.push([roundBox(x1 - x0 + .2, .1, .1, .04), y > .5 ? '#e8b02e' : '#8b8cae', [(x0 + x1) / 2, low + y, z]]); };
    rail(-3.4, .6, -7.9); rail(1.6, 3.2, -8.4); rail(-.4, 1.7, 9.4);
    out.push([roundBox(1.3, .95, .8, .05), '#74769c', [-4.4, low + .47, -7.9]]);
    for (let i = 0; i < 4; i++) out.push([new THREE.BoxGeometry(.13, .02, .34), i % 2 ? '#2e2c3c' : '#f2b92c', [-4.75 + i * .24, low + .5, -7.49], [Math.PI / 2, .5, 0]]);
    // planters
    for (const s of [-1, 1]) {
      out.push([roundBox(2.6, 1.1, 2.6, .12), '#62648e', [s * 4.7, low + .55, 9.9]], [roundBox(2, .1, 2, .04), '#4e4b6b', [s * 4.7, low + 1.1, 9.9]]);
      for (const [x, z, r] of [[0, 0, .75], [-.55, .4, .55], [.5, -.45, .55], [.45, .5, .5], [-.5, -.45, .5]]) out.push([new THREE.IcosahedronGeometry(1, 2), r > .6 ? '#55bd3a' : '#46a930', [s * 4.7 + x, low + 1.2 + r * .5, 9.9 + z], [0, 0, 0], r]);
    }
    // hazard strip on the front wall
    const hz = canvas(256, 48, g => { g.fillStyle = '#f7bf2d'; g.fillRect(0, 0, 256, 48); g.fillStyle = '#37333f'; for (let x = -48; x < 256; x += 48) { g.beginPath(); g.moveTo(x, 48); g.lineTo(x + 24, 48); g.lineTo(x + 60, 0); g.lineTo(x + 36, 0); g.fill(); } });
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(2, .36), new THREE.MeshStandardMaterial({ map: hz, roughness: .6 })); strip.position.set(0, -.35, Z + T / 2 + .02); root.add(strip);

    const A = new THREE.Mesh(join(...metal), mat({ roughness: .5, metalness: .15 })); A.castShadow = A.receiveShadow = true;
    const B = new THREE.Mesh(join(...out), mat({ roughness: .7 })); B.receiveShadow = true;
    const C = new THREE.Mesh(join(...glow), new THREE.MeshBasicMaterial({ vertexColors: true }));
    root.add(A, B, C); return root;
  }

  return { mat, roundBox, join, crates, wreck, stones, rubble, tnt, EDGE, hero, ninja, walker, bomb, floor, yard, SAND, house, loosePanel, glowNow, shards, cactus, pebble, island, sky, gradient, sprite, alarmTex, dizzyTex, starTex };
})();
