/* Blast Yard: drawing, controls, sound and menus. The rules are in sim.js. */
(function () {
  const $ = id => document.getElementById(id), T = TUNE, M = Models, V = THREE.Vector3;
  const stage = $('stage'), cv = $('c');
  const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rand = (a, b) => a + Math.random() * (b - a);
  const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

  // ---- saved progress ----
  const KEY = 'blast_yard_4';
  let save = { level: 0, stars: [], sound: true };
  try { save = Object.assign(save, JSON.parse(localStorage.getItem(KEY))); } catch (e) { /* private mode */ }
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* private mode */ } };
  save.level = clamp(save.level | 0, 0, LEVELS.length - 1);

  // ---- scene ----
  const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); 
  const cam = new THREE.PerspectiveCamera(26, 1, 1, 90);
  {
    const s = new THREE.Scene(), box = (c, i, x, y, z, w, h, d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) })); m.position.set(x, y, z); s.add(m); };
    s.background = new THREE.Color('#8a90c4');
    box('#fff4dd', 5, -4, 9, 3, 6, .5, 5); box('#cfe0ff', 2.4, 8, 5, 0, .5, 5, 7); box('#5f7f48', 1, 0, -8, 0, 30, 1, 30);
    const p = new THREE.PMREMGenerator(renderer); scene.environment = p.fromScene(s, .04).texture; p.dispose();
  }
  const sun = new THREE.DirectionalLight('#fff1d8', 2.5); sun.position.set(-6, 15, 5);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .02;
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 9, bottom: -9, near: 1, far: 34 });
  const bounce = new THREE.HemisphereLight('#dfe6ff', '#6f8a52', .75); scene.add(sun, bounce);
  const flash = new THREE.PointLight('#ff9a3c', 0, 9, 1.6); scene.add(flash);

  // The three worlds: light, sky, and an island built the first time it is needed
  const LIGHT = {
    grass: { sky: ['#1499e8', '#1499e8'], sun: ['#fff3d6', 2.5, -5, 15, 9], up: '#eef6ff', down: '#b6d67a', fill: 1.05 },
    desert: { sky: ['#6796ee', '#8db8fc'], sun: ['#fff1d8', 2.5, -5, 15, 10], up: '#f4f3ff', down: '#f0c987', fill: 1.05 },
    night: { sky: ['#1b2656', '#4a63b4'], sun: ['#dde3ff', 2.05, -6, 15, 8], up: '#d3daf6', down: '#8c86a4', fill: 1.05 },
  };
  const places = {}; let place = null, floor = null;
  function setPlace(level) {
    const L = LIGHT[level.theme], p = places[level.theme] || (places[level.theme] = { floor: M.island({ p: 2, ...level.island }, level.theme), sky: M.gradient(...L.sky), edge: { p: 2, ...level.island } });
    if (place) scene.remove(place.floor); place = p; floor = p.floor; scene.add(floor); scene.background = p.sky;
    sun.color.set(L.sun[0]); sun.intensity = L.sun[1]; sun.position.set(...L.sun.slice(2)); bounce.color.set(L.up); bounce.groundColor.set(L.down); bounce.intensity = L.fill; fit();
  }
  const outside = p => { const { a, b, p: n } = place.edge; return Math.abs(p.x / a) ** n + Math.abs(p.z / b) ** n > 1.06; };
  const dyn = new THREE.Group(); scene.add(dyn);

  const many = (geo, mat, n, shadow = true) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.castShadow = m.receiveShadow = shadow; m.count = 0; m.setColorAt(0, new THREE.Color(1, 1, 1)); scene.add(m); return m; };
  const boxes = M.crates(), rock = M.stones(), tntM = M.tnt(), rockMat = M.mat({ roughness: .75 });
  const crates = { wood: many(boxes.wood, boxes.mat, 90), iron: many(boxes.iron, boxes.mat, 60), cracked: many(boxes.cracked, boxes.mat, 60), tnt: many(tntM.geo, tntM.mat, 30) };
  for (const k in rock) crates[k] = many(rock[k], rockMat, 60);
  const lookOf = c => c.kind === 'w' ? 'wood' : c.kind === 't' ? 'tnt' : c.kind === 's' ? 'stone' + c.hp : c.hp > 1 ? 'iron' : 'cracked';

  // ---- camera: fit the arena to the screen, whatever its shape ----
  const icons = {};
  const camAt = new V(), camDir = new V(0, Math.sin(.95), Math.cos(.95));
  function fit() {
    const W = stage.clientWidth, H = stage.clientHeight; if (!W || !H || !place) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setSize(W, H, false);
    cam.aspect = W / H; cam.clearViewOffset(); cam.updateProjectionMatrix();
    const pts = M.outline(place.edge, .36, 28).map(([x, z]) => new V(x, 0, z)), q = new V(); pts.push(new V(0, -1.2, place.edge.b));
    const top = 168 / H * 2, bottom = 30 / H * 2, room = 2 - top - bottom;
    let near = 10, far = 80, hi = 0, lo = 0;
    for (let i = 0; i < 24; i++) {
      const d = (near + far) / 2; cam.position.copy(camDir).multiplyScalar(d); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
      hi = -9; lo = 9; let wide = 0;
      for (const p of pts) { q.copy(p).project(cam); hi = Math.max(hi, q.y); lo = Math.min(lo, q.y); wide = Math.max(wide, Math.abs(q.x)); }
      if (wide > .985 || hi - lo > room) near = d; else far = d;
    }
    const slack = Math.max(0, room - (hi - lo)), wantTop = 1 - top - slack * .3;
    cam.setViewOffset(W, H, 0, (wantTop - hi) * H / 2, W, H); cam.updateProjectionMatrix();
    camAt.copy(cam.position);
    if (sim) draw(0, 1);                          // resizing clears the picture, so draw again before it shows
  }

  // ---- pictures for the counters, taken from the real models ----
  {
    const b = M.bomb(), n = M.ninja(); b.ball.rotation.set(.1, -.3, -.1); n.rotation.y = -.2;
    const ofKind = k => {
      const g = new THREE.Group(), add = (geo, m, y = 0) => { const q = new THREE.Mesh(geo, m); q.position.y = y; g.add(q); }, c = M.crates();
      if (k === 'w') add(c.wood, c.mat); if (k === 'i') add(c.iron, c.mat); if (k === 's') add(M.stones().stone3, M.mat({ roughness: .75 })); if (k === 't') { const t = M.tnt(); add(t.geo, t.mat); }
      if (k === 'walker') { const w = M.walker(); w.position.y = -.6; w.rotation.x = 0; g.add(w); }
      if (k === 'house') { const h = new Sim({ bombs: 1, par: 1, start: [4, 5], island: { a: 9, b: 9 }, houses: [{ type: 'cabin', x: 0, z: 0, rot: 0, ninja: [0, 0] }] }).houses[0], m = M.house(h, 'grass'); m.scale.setScalar(.62); m.position.y = -.42; g.add(m); }
      g.rotation.y = k === 'walker' ? .4 : k === 'house' ? -.6 : .5; return g;
    };
    const alpha = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); alpha.setSize(160, 160);
    const env = new THREE.PMREMGenerator(alpha), tmp = new THREE.Scene(); tmp.background = new THREE.Color('#aab');
    const rt = env.fromScene(tmp);
    for (const [m, y, s, img] of [[b, .45, .56, '#bombs img'], [n, .53, .68, '#ninjas img']]) {
      const sc = new THREE.Scene(); sc.environment = rt.texture; sc.add(m); const l = new THREE.DirectionalLight('#fff', 3); l.position.set(-2, 4, 4); sc.add(l, new THREE.HemisphereLight('#fff', '#99a', 1));
      const c = new THREE.OrthographicCamera(-s, s, s, -s, .1, 20); c.position.set(0, y + 1.4, 6); c.lookAt(0, y, 0); alpha.render(sc, c);
      document.querySelector(img).src = alpha.domElement.toDataURL();
    }
    for (const k of ['w', 'i', 's', 't', 'walker', 'house']) { const sc = new THREE.Scene(); sc.environment = rt.texture; sc.add(ofKind(k)); const l = new THREE.DirectionalLight('#fff', 3); l.position.set(-2, 4, 4); sc.add(l, new THREE.HemisphereLight('#fff', '#99a', 1)); const c = new THREE.OrthographicCamera(-.85, .85, .85, -.85, .1, 20); c.position.set(0, 3, 5); c.lookAt(0, 0, 0); alpha.render(sc, c); icons[k] = alpha.domElement.toDataURL(); }
    alpha.dispose(); alpha.forceContextLoss();
  }

  // ---- effects ----
  class Pool {              // little pieces that fly and vanish
    constructor(geo, mat, n, shadow) { this.mesh = many(geo, mat, n, shadow); this.n = n; this.p = []; this.o = new THREE.Object3D(); this.c = new THREE.Color(); }
    add(o) { if (this.p.length >= this.n) this.p.shift(); this.p.push(Object.assign({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, life: 1, age: 0, size: 1, sx: 1, sy: 1, sz: 1, rx: rand(0, 6), ry: rand(0, 6), rz: rand(0, 6), spin: 0, from: '#fff', to: null, grow: false }, o)); }
    run(dt) {
      const o = this.o; let i = 0;
      this.p = this.p.filter(p => (p.age += dt) < p.life);
      for (const p of this.p) {
        if (p.age < 0) continue;
        const k = p.age / p.life, d = Math.exp(-p.drag * dt);
        p.vy -= p.g * dt; p.vx *= d; p.vy *= d; p.vz *= d; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.board) {             // boards land flat and stay there a while
          if (!p.over && outside(p)) p.over = true;       // off the island: keep falling
          if (p.over) { p.down = false; if (p.y < -7) p.age = p.life; }
          const lie = p.thick + p.layer;
          for (const b of sim.crates) {        // and off standing stones
            if (b.kind !== 's' || p.y > 1) continue; const q = b.body.position, ax = p.x - q.x, az = p.z - q.z; if (q.y > .6 || Math.abs(ax) > .6 || Math.abs(az) > .6) continue;
            if (Math.abs(ax) > Math.abs(az)) { p.x = q.x + Math.sign(ax) * .6; p.vx *= -.35; } else { p.z = q.z + (Math.sign(az) || 1) * .6; p.vz *= -.35; }
          }
          if (p.y < lie + .1 && p.vy < 0 && !p.over) p.down = true;
          if (p.y < lie && !p.over) { p.y = lie; p.vy = p.vy < -1.6 ? p.vy * -.34 : 0; const f = Math.exp(-dt * 5); p.vx *= f; p.vz *= f; p.spin *= f; p.turn *= f; }
          if (p.down) { const q = 1 - Math.exp(-dt * 11); p.rx += (Math.round(p.rx / Math.PI) * Math.PI - p.rx) * q; p.rz += (Math.round(p.rz / Math.PI) * Math.PI - p.rz) * q; } else { p.rx += p.spin * dt; p.rz += p.spin * .6 * dt; }
          p.ry += p.turn * dt;
        } else {
          if (p.g > 0 && p.y < .06 && !outside(p)) { p.y = .06; p.vy *= -.35; p.vx *= .6; p.vz *= .6; p.spin *= .5; }
          p.rx += p.spin * dt; p.rz += p.spin * .7 * dt;
        }
        const s = p.size * (p.grow ? Math.sin(Math.min(1, k * 1.25 + .2) * Math.PI) : k > .85 ? (1 - k) / .15 : 1);
        o.position.set(p.x, p.y, p.z); o.rotation.set(p.rx, p.ry, p.rz); o.scale.set(Math.max(.001, s * p.sx), Math.max(.001, s * p.sy), Math.max(.001, s * p.sz)); o.updateMatrix();
        this.mesh.setMatrixAt(i, o.matrix); this.c.set(p.from); if (p.to) this.c.lerp(tmpC.set(p.to), Math.min(1, k * 1.6)); this.mesh.setColorAt(i++, this.c);
      }
      this.mesh.count = i; this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    }
  }
  const tmpC = new THREE.Color();
  const iron = new Pool(boxes.plank, boxes.mat, 90), wreck = {};
  { const w = M.wreck(); for (const k in w) wreck[k] = new Pool(w[k], boxes.mat, 70); const b = M.rubble(); wreck.rockA = new Pool(b.rockA, rockMat, 70); wreck.rockB = new Pool(b.rockB, rockMat, 110); }
  const shard = M.shards().map(set => set.map(q => ({ ...q, pool: new Pool(q.geo, rockMat, 22) })));
  const heavy = [iron, ...Object.values(wreck), ...shard.flat().map(q => q.pool)];
  const puffs = new Pool(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshStandardMaterial({ roughness: 1 }), 160, false);
  const bits = new Pool(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial(), 160, false);

  const noise = `float n3(vec3 p){return sin(p.x*3.1+sin(p.y*2.3))*sin(p.y*3.7+sin(p.z*2.9))*sin(p.z*3.3+sin(p.x*2.7));}`;
  const fireMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: 0 }, seed: { value: 0 } },
    vertexShader: `varying vec3 n; varying vec3 v; varying vec3 o; void main(){ o=position; n=normalize(normalMatrix*normal); vec4 q=modelViewMatrix*vec4(position,1.); v=normalize(-q.xyz); gl_Position=projectionMatrix*q; }`,
    fragmentShader: `uniform float k; uniform float seed; varying vec3 n; varying vec3 v; varying vec3 o; ${noise}
      void main(){ float f=1.-abs(dot(n,v)); float t=.5+.35*n3(o*1.6+seed+k*2.)+.25*n3(o*3.7-seed-k*3.);
        vec3 c=mix(vec3(1.,.93,.6),vec3(1.,.5,.1),smoothstep(.0,.8,k+t*.3));
        float a=(.10+.75*pow(f,2.2)+.22*smoothstep(.55,.9,t))*(1.-smoothstep(.25,1.,k));    // see-through in the middle, so the crates stay visible
        gl_FragColor=vec4(c,a);
      }` });
  const domeMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { a: { value: .5 }, c: { value: new THREE.Color('#ffb02e') } },
    vertexShader: `varying vec3 n; varying vec3 v; void main(){ n=normalize(normalMatrix*normal); vec4 q=modelViewMatrix*vec4(position,1.); v=normalize(-q.xyz); gl_Position=projectionMatrix*q; }`,
    fragmentShader: `uniform float a; uniform vec3 c; varying vec3 n; varying vec3 v; void main(){ float f=1.-abs(dot(n,v)); gl_FragColor=vec4(c,a*(.05+.75*pow(f,3.))); 
      #include <colorspace_fragment>
      }` });
  const sphereGeo = new THREE.SphereGeometry(1, 40, 28), ringGeo = new THREE.RingGeometry(.965, 1, 64), discGeo = new THREE.CircleGeometry(1, 48);
  const flat = (geo, colour, opacity) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity, depthWrite: false })); m.rotation.x = -Math.PI / 2; return m; };
  let fx = [], shake = 0, slow = 0;
  for (const m of [new THREE.Mesh(sphereGeo, fireMat), new THREE.Mesh(sphereGeo, domeMat), flat(discGeo, '#fff', .5)]) {   // kept out of sight, so the first bomb does not stutter while these load
    m.scale.setScalar(.001); m.position.y = -2; m.frustumCulled = false; scene.add(m);
  }
  const effect = (obj, life, f) => { scene.add(obj); fx.push({ obj, life, age: 0, f }); f(obj, 0); };

  function blast(e) {
    const m = new THREE.Mesh(sphereGeo, fireMat.clone()); m.material.uniforms.seed.value = rand(0, 20); m.position.set(e.x, e.y, e.z); m.renderOrder = 5;
    effect(m, .3, (o, k) => { o.scale.setScalar(T.blast * (1 - Math.pow(1 - Math.min(1, k * 2.4 + .3), 3))); o.material.uniforms.k.value = k; });
    const r = flat(ringGeo, '#fff2c4', .8); r.position.set(e.x, .03, e.z);
    effect(r, .35, (o, k) => { o.scale.setScalar(T.blast * lerp(.6, 1.35, Math.sqrt(k))); o.material.opacity = .8 * (1 - k); });
    for (let i = 0; i < 9; i++) {              // a low ring of dust instead of a cloud
      const a = i / 9 * 6.28 + rand(-.3, .3), c = T.blast * .55;
      puffs.add({ x: e.x + Math.cos(a) * c, y: .14, z: e.z + Math.sin(a) * c, vx: Math.cos(a) * 2.6, vy: rand(.1, .5), vz: Math.sin(a) * 2.6, drag: 4, size: rand(.08, .16), life: rand(.3, .5), grow: true, from: '#fff0cf', to: '#cbbd9b' });
    }
    for (let i = 0; i < 12; i++) { const a = rand(0, 6.28), s = rand(4, 8); bits.add({ x: e.x, y: e.y, z: e.z, vx: Math.cos(a) * s, vy: rand(2, 7), vz: Math.sin(a) * s, g: 16, size: rand(.025, .05), life: rand(.3, .6), from: '#fff3b0', to: '#ff6a1a' }); }
    flash.position.set(e.x, e.y + 1.2, e.z); flash.intensity = 26; shake = Math.min(.5, shake + .26);
    if (e.y < 1) floor.scorch(e.x, e.z, T.blast * .6);
    for (const q of heavy) for (const p of q.p) {        // wreckage lying about gets thrown again
      const dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz, p.y - e.y); if (d > T.blast * 1.4 || p.age < .1) continue;
      const k = 1.5 - d / T.blast; p.down = false; p.vx += dx / (d || 1) * 5 * k; p.vz += dz / (d || 1) * 5 * k; p.vy = rand(2, 4) * k; p.spin = rand(-9, 9); p.turn = rand(-4, 4);
    }
  }

  // A broken crate comes apart into a few big recognisable pieces, starting where they sat on the crate
  const bq = new THREE.Quaternion(), pq = new THREE.Quaternion(), eu = new THREE.Euler(), pv = new V();
  const H = Math.PI / 2, FACES = [[0, 0, 0], [Math.PI, 0, 0], [H, 0, 0], [-H, 0, 0], [0, 0, H], [0, 0, -H]];       // turns the up side of a flat piece to each side of the crate
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  function piece(e, pool, rot, off, spinY, o) {
    const b = e.crate.body, v = b.velocity; bq.copy(b.quaternion);
    pq.setFromEuler(eu.set(rot[0], rot[1], rot[2])); if (spinY) pq.multiply(Q2.setFromAxisAngle(P.set(0, 1, 0), spinY));
    pv.set(...off).applyQuaternion(pq).applyQuaternion(bq); pq.premultiply(bq); eu.setFromQuaternion(pq, 'XYZ');
    const x = e.x + pv.x, y = e.y + pv.y, z = e.z + pv.z, dx = x - e.bx, dy = y - e.by, dz = z - e.bz, d = Math.hypot(dx, dy, dz) || 1, fall = e.why === 'fall';
    const s = (fall ? .8 : 5.2) * rand(.7, 1.2) / Math.max(.8, d) * (o.light || 1), apart = fall ? 4.2 : 2;
    pool.add({ board: true, x, y: Math.max(.08, y), z, vx: dx / d * s + pv.x * apart + v.x * .3, vy: fall ? rand(1.2, 3) : dy / d * s * .6 + rand(1.6, 3.8), vz: dz / d * s + pv.z * apart + v.z * .3, g: 19,
      rx: eu.x, ry: eu.y, rz: eu.z, spin: rand(2.5, 7.5) * (Math.random() < .5 ? -1 : 1) * (o.light || 1), turn: rand(-3, 3), layer: rand(0, .025), thick: o.thick, sx: o.sx || 1, sy: o.sy || 1, sz: o.sz || 1, size: pool === iron ? 1 : 1.12, life: rand(2.4, 3.4), from: o.from });
  }
  const TINT = ['#ffffff', '#f1e2d4', '#dfc9b6'], DARK = ['#a98872', '#98776a'];
  const pick = a => a[Math.floor(Math.random() * a.length)];
  // A wall or roof panel breaks into slabs that fit together. The ones next to the blast turn to dust
  const TURN = { y: new THREE.Quaternion(), z: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)), x: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -Math.PI / 2)) };
  function shatter(e) {
    const paint = M.PAINT[LEVELS[save.level].theme], p = e.panel, [a, b, c] = p.size, axis = p.side === 'y' ? 'y' : p.side[1], [L, D, t] = axis === 'y' ? [a, c, b] : axis === 'z' ? [a, b, c] : [b, c, a], fall = e.why === 'fall';
    bq.copy(p.body.quaternion).multiply(TURN[axis]); eu.setFromQuaternion(bq, 'XYZ'); const [rx, ry, rz] = [eu.x, eu.y, eu.z], lying = planksLying(), v = p.body.velocity;
    const bits6 = shard[Math.random() < .5 ? 0 : 1].map(q => { pv.set(q.x * L, 0, q.z * D).applyQuaternion(bq); return { q, x: e.x + pv.x, y: e.y + pv.y, z: e.z + pv.z, ox: pv.x, oz: pv.z }; }).sort((m, n) => Math.hypot(m.x - e.bx, m.y - e.by, m.z - e.bz) - Math.hypot(n.x - e.bx, n.y - e.by, n.z - e.bz));
    bits6.slice(lying > 130 ? 4 : fall ? 1 : 2).forEach(m => {
      const dx = m.x - e.bx, dy = m.y - e.by, dz = m.z - e.bz, d = Math.hypot(dx, dy, dz) || 1, k = (fall ? .7 : 4.6) * rand(.7, 1.2) / Math.max(.7, d);
      m.q.pool.add({ board: true, x: m.x, y: Math.max(.08, m.y), z: m.z, vx: dx / d * k + m.ox * 1.8 + v.x * .3, vy: fall ? rand(.6, 2) : dy / d * k * .6 + rand(1, 2.8), vz: dz / d * k + m.oz * 1.8 + v.z * .3, g: 19, rx, ry, rz, spin: rand(2, 6) * (Math.random() < .5 ? -1 : 1), turn: rand(-2.5, 2.5), layer: rand(0, .03), thick: t / 2, sx: L * .97, sy: t, sz: D * .97, size: 1, life: rand(2.6, 3.8), from: p.side === 'y' ? paint.roof : pick([paint.wall, paint.wallB]) });
    });
    for (let i = 0; i < (fall ? 5 : 7); i++) { const q = rand(0, 6.28); puffs.add({ x: e.x + rand(-.4, .4), y: Math.max(.1, e.y + rand(-.4, .3)), z: e.z + rand(-.4, .4), vx: Math.cos(q) * 1.3, vy: rand(.2, 1), vz: Math.sin(q) * 1.3, drag: 3, size: rand(.09, .19), life: rand(.35, .7), grow: true, from: paint.roof, to: paint.plinth }); }
    for (let i = 0; i < 5; i++) bits.add({ x: e.x + rand(-.3, .3), y: e.y + rand(-.3, .3), z: e.z + rand(-.3, .3), vx: rand(-3, 3), vy: rand(1, 5), vz: rand(-3, 3), g: 15, spin: rand(-14, 14), size: 1, sx: rand(.04, .08), sy: .04, sz: rand(.04, .07), life: rand(.6, 1), from: i % 2 ? paint.wall : paint.plinth });
    const wood = p.parts.some(k => /door|fence|ladder|awning|post|window/.test(k)), cloth = p.parts.includes('awning') ? paint.cloth : p.parts.includes('stripes') ? paint.stripe : p.parts.includes('flag') ? paint.flag : null;
    if (wood && lying < 150) piece({ ...e, crate: { body: p.body } }, Math.random() < .5 ? wreck.plankA : wreck.plankB, [0, rand(0, 6), 0], [rand(-.2, .2), .1, rand(-.2, .2)], 0, { thick: .04, light: 1.2, from: pick(TINT) });
    if (cloth) for (let i = 0; i < 5; i++) bits.add({ x: e.x + rand(-.4, .4), y: e.y + .5, z: e.z + rand(-.4, .4), vx: rand(-2.5, 2.5), vy: rand(2, 5), vz: rand(-2.5, 2.5), g: 7, drag: 1.5, spin: rand(-8, 8), size: 1, sx: rand(.09, .17), sy: .012, sz: rand(.08, .14), life: rand(.9, 1.5), from: i % 2 && p.parts.includes('stripes') ? '#ffffff' : cloth });
  }
  const GREY = ['#d9d8d6', '#c4c1c6', '#ecebe8', '#aeabb3'];
  function rubble(e, big, small) {             // stone breaks into lumps
    const at = () => [rand(-.3, .3), rand(-.3, .3), rand(-.3, .3)], turn = () => [rand(0, 6), rand(0, 6), rand(0, 6)];
    for (let i = 0; i < big; i++) piece(e, wreck.rockA, turn(), at(), 0, { thick: .13, light: .75, from: pick(GREY) });
    for (let i = 0; i < small; i++) piece(e, wreck.rockB, turn(), at(), 0, { thick: .08, light: 1.05, from: pick(GREY) });
    for (let i = 0; i < 5; i++) { const a = rand(0, 6.28); puffs.add({ x: e.x + Math.cos(a) * .4, y: Math.max(.1, e.y - .2), z: e.z + Math.sin(a) * .4, vx: Math.cos(a) * 1.5, vy: .4, vz: Math.sin(a) * 1.5, drag: 3, size: rand(.08, .16), life: rand(.35, .6), grow: true, from: '#e4e2e6', to: '#b9b6c0' }); }
  }
  function smash(e) {
    if (e.crate.kind === 's') return rubble(e, 4, 5);
    const f = shuffle(FACES), tint = e.crate.kind === 'i' ? DARK : TINT, near = planksLying() > 60;          // big collapses: fewer pieces per crate
    piece(e, wreck.panelA, f[0], [0, .42, 0], pick([0, H, Math.PI, -H]), { thick: .06, from: pick(tint) });
    if (!near) piece(e, wreck.panelB, f[1], [0, .42, 0], pick([0, H, Math.PI, -H]), { thick: .06, from: pick(tint) });
    piece(e, wreck.corner, [pick([0, Math.PI]), pick([0, H, Math.PI, -H]), 0], [.3, .3, .3], 0, { thick: .2, from: e.crate.kind === 'i' ? '#b9c3dc' : pick(tint) });
    piece(e, wreck.plankA, f[2], [rand(-.1, .1), .42, rand(-.25, .25)], pick([0, H]), { thick: .04, light: 1.25, from: pick(tint) });
    piece(e, wreck.plankB, f[3], [rand(-.1, .1), .42, rand(-.25, .25)], pick([0, H]), { thick: .04, light: 1.25, from: pick(tint) });
    for (let i = 0; i < 10; i++) bits.add({ x: e.x + rand(-.35, .35), y: e.y + rand(-.3, .3), z: e.z + rand(-.35, .35), vx: rand(-3, 3), vy: rand(1.5, 5), vz: rand(-3, 3), g: 15, spin: rand(-14, 14), size: 1, sx: rand(.04, .09), sy: .012, sz: .018, life: rand(.5, .9), from: i % 2 ? '#f6d9a4' : '#c9742a' });   // splinters
    for (let i = 0; i < 5; i++) { const a = rand(0, 6.28); puffs.add({ x: e.x + Math.cos(a) * .4, y: Math.max(.1, e.y - .3), z: e.z + Math.sin(a) * .4, vx: Math.cos(a) * 1.5, vy: .35, vz: Math.sin(a) * 1.5, drag: 3, size: rand(.08, .15), life: rand(.35, .55), grow: true, from: '#e9cda0', to: '#cdb48b' }); }
  }
  const planksLying = () => heavy.reduce((n, q) => n + q.p.length, 0);
  function chip(e) {                           // stone loses a few lumps, iron a few plates and a beam
    if (e.crate.kind === 's') return rubble(e, 1, 3);
    const f = shuffle(FACES), STEEL = ['#98a2bd', '#7f89a6', '#c3cbde'];
    for (let i = 0; i < 3; i++) piece(e, iron, f[i], [0, .46, 0], 0, { thick: .03, sx: .44, sy: .05, sz: .44, from: pick(STEEL) });
    piece(e, iron, f[3], [0, .42, .4], 0, { thick: .07, sx: .9, sy: .14, sz: .14, from: pick(STEEL) });
    for (let i = 0; i < 10; i++) bits.add({ x: e.x, y: e.y, z: e.z, vx: rand(-5, 5), vy: rand(1, 6), vz: rand(-5, 5), g: 15, size: rand(.02, .04), life: rand(.25, .5), from: '#fff6d0', to: '#ffb347' });
  }
  const poof = (x, y, z, n = 9, c = '#f3f1ff') => { for (let i = 0; i < n; i++) { const a = rand(0, 6.28); puffs.add({ x, y, z, vx: Math.cos(a) * 1.8, vy: rand(.2, 1.8), vz: Math.sin(a) * 1.8, drag: 3, size: rand(.1, .24), life: rand(.3, .55), grow: true, from: c, to: '#c9c4de' }); } };

  // ---- sound, made on the fly ----
  let ac = null, out = null, noiseBuf = null;
  function wake() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    ac = new A(); out = ac.createDynamicsCompressor(); const g = ac.createGain(); g.gain.value = .55; out.connect(g).connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  function tone(f0, f1, len, vol, type = 'sine', at = 0) {
    if (!ac || !save.sound) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + .02);
  }
  function hiss(f0, f1, len, vol, type = 'lowpass', at = 0) {
    if (!ac || !save.sound) return; const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; f.type = type;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(f).connect(g).connect(out); s.start(t, rand(0, .5)); s.stop(t + len + .02);
  }
  const sfx = {
    rock(v) { hiss(900, 160, .22, .6 * v); tone(rand(120, 160), 50, .14, .5 * v, 'triangle'); for (let i = 0; i < 4; i++) hiss(rand(700, 1500), 300, .04, .13 * v, 'bandpass', rand(.2, .7)); },
    fizz() { hiss(5200, 2600, .5, .16, 'highpass'); tone(900, 1500, .12, .12, 'square'); },
    place() { tone(300, 150, .1, .4); tone(700, 500, .05, .12, 'square'); }, no() { tone(170, 120, .14, .25, 'square'); }, tick(f) { tone(f, f * .9, .035, .1, 'square'); },
    blast() { tone(130, 28, .55, 1); hiss(2600, 90, .6, .95); hiss(6000, 900, .08, .5); }, crack() {
      hiss(rand(1500, 2600), 320, .16, .5, 'bandpass'); hiss(5200, 1400, .05, .3, 'highpass'); tone(rand(230, 330), 90, .09, .26, 'triangle');
      for (let i = 0; i < 5; i++) { const t = rand(.28, .95), v = .1 * (1.2 - t); tone(rand(420, 980), rand(220, 380), .045, v, 'triangle', t); hiss(rand(1800, 3200), 700, .035, v, 'bandpass', t); }   // boards landing
    }, clang() { tone(1240, 1180, .4, .13, 'square'); tone(1870, 1800, .3, .1, 'triangle'); hiss(4200, 1500, .07, .3, 'bandpass'); },
    thud(v) { tone(rand(110, 160), 55, .1, clamp(v / 14, .04, .4), 'triangle'); hiss(700, 200, .05, clamp(v / 26, .02, .2)); }, ko() { tone(640, 300, .12, .2, 'square'); tone(180, 60, .14, .4, 'triangle', .05); hiss(900, 200, .1, .22, 'lowpass', .05); },
    bump() { tone(260, 90, .16, .4, 'triangle'); }, down() { [520, 440, 350, 230].forEach((f, i) => tone(f, f * .86, .16, .25, 'square', i * .12)); }, win() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f, .22, .22, 'triangle', i * .09)); }, star(i) { tone(880 * (1 + i * .25), 1320 * (1 + i * .25), .2, .25, 'triangle'); },
  };
  const buzz = ms => { if (save.sound && ac && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) { /* not allowed yet */ } };

  // ---- controls: one thumb, anywhere. Drag to walk, quick tap to drop a bomb ----
  const stickEl = $('stick'), knob = $('knob');
  const REACH = 32, SLOP = 10, TAP_MS = 250;      // joystick size, how far a finger may wobble and how long it may stay down and still be a tap
  const stick = { id: null, x: 0, y: 0, dx: 0, dy: 0 }, touches = new Map(), keys = new Set();
  function drawStick() { stickEl.style.left = stick.x + 'px'; stickEl.style.top = stick.y + 'px'; knob.style.transform = `translate(${stick.dx}px, ${stick.dy}px)`; stickEl.classList.toggle('on', stick.id !== null); }
  function steer(x, y) {
    let dx = x - stick.x, dy = y - stick.y; const d = Math.hypot(dx, dy);
    if (d > REACH) { const k = (d - REACH) / d; stick.x += dx * k; stick.y += dy * k; dx = x - stick.x; dy = y - stick.y; }   // the base follows the thumb, so turning back is instant
    stick.dx = dx; stick.dy = dy; drawStick();
  }
  const letGo = () => { stick.id = null; stick.dx = stick.dy = 0; touches.clear(); drawStick(); };
  const at = e => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener('pointerdown', e => {
    if (e.button) return; e.preventDefault(); wake(); const [x, y] = at(e);
    touches.set(e.pointerId, { x, y, t: e.timeStamp, dragged: false });
    try { cv.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ }
  });
  addEventListener('pointermove', e => {
    const p = touches.get(e.pointerId); if (!p) return; const [x, y] = at(e);
    if (!p.dragged && Math.hypot(x - p.x, y - p.y) > SLOP) {
      p.dragged = true;
      if (stick.id === null) { stick.id = e.pointerId; stick.x = p.x; stick.y = p.y; }      // the joystick appears where the finger landed
    }
    if (e.pointerId === stick.id) steer(x, y);
  });
  addEventListener('pointerup', e => {
    const p = touches.get(e.pointerId); if (!p) return; touches.delete(e.pointerId); wake();
    if (e.pointerId === stick.id) { stick.id = null; stick.dx = stick.dy = 0; drawStick(); }
    else if (!p.dragged && e.timeStamp - p.t <= TAP_MS) drop();
  });
  addEventListener('pointercancel', e => { touches.delete(e.pointerId); if (e.pointerId === stick.id) { stick.id = null; stick.dx = stick.dy = 0; drawStick(); } });
  stage.addEventListener('contextmenu', e => e.preventDefault());
  stage.addEventListener('touchmove', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  const moves = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
  addEventListener('keydown', e => {
    if (e.code === 'Escape') { if ($('menu').classList.contains('on')) closeMenu(); else if (!paused()) openMenu(); return; }
    if (paused()) return;
    wake();
    if (moves[e.code]) { keys.add(e.code); e.preventDefault(); } else if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) drop(); } else if (e.code === 'KeyR' && !e.repeat) start(save.level);
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => { keys.clear(); letGo(); });
  function input() {
    if (stick.id !== null) { const d = Math.hypot(stick.dx, stick.dy); return d < 6 ? [0, 0] : [stick.dx, stick.dy]; }
    let x = 0, z = 0; for (const k of keys) { x += moves[k][0]; z += moves[k][1]; } return [x, z];
  }
  function drop() {
    if (paused() || sim.state !== 'play') return;
    if (sim.placeBomb()) { $('hintBomb').classList.add('off'); return; }
    if (!sim.bombsLeft) { replay($('bombs'), 'no'); sfx.no(); }
  }
  const replay = (el, c) => { el.classList.remove('pop', 'no'); void el.offsetWidth; el.classList.add(c); };

  // ---- level ----
  const propGeo = {}, propMat = M.mat({ roughness: .8 });
  let houseM, looseM, propM, sim, heroM, mobM, bombM, dolls, tipFor = 0, over = 0, tickAt = 0, thudAt = 0, crackAt = 0, dance = 0, bumpAt = 0, run = 0;
  const STAR = '<svg class="star" viewBox="0 0 24 24"><path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.4L12 17.3l-5.8 3.1 1.1-6.4L2.6 9.4l6.5-.9z"/></svg>';
  $('live').innerHTML = $('endStars').innerHTML = STAR.repeat(3);
  const light = (el, n) => { [...el.children].forEach((s, i) => s.classList.toggle('on', i < n)); el.setAttribute('role', 'img'); el.setAttribute('aria-label', `${n} of 3 stars`); };

  function start(n) {
    save.level = n; store(); run++;
    for (const f of fx) scene.remove(f.obj); fx = []; for (const q of heavy) q.p = []; puffs.p = []; bits.p = []; shake = slow = flash.intensity = 0;
    dyn.clear(); setPlace(LEVELS[n]); floor.clean(LEVELS[n].walkers); over = 0; dance = 0;
    sim = new Sim(LEVELS[n]);
    houseM = new Map(); looseM = new Map(); propM = new Map();
    for (const h of sim.houses) { const m = M.house(h, LEVELS[n].theme); houseM.set(h, m); dyn.add(m); }
    for (const p of sim.props) { const m = new THREE.Mesh(propGeo[p.kind] || (propGeo[p.kind] = M.prop(p.kind)), propMat); m.position.set(p.x, 0, p.z); m.scale.setScalar(p.size); m.rotation.y = p.x * 3; m.castShadow = m.receiveShadow = true; dyn.add(m); propM.set(p, m); }
    heroM = M.hero(); dyn.add(heroM); heroM.rot = 0; heroM.phase = 0; heroM.squash = 0;
    mobM = new Map(); bombM = new Map(); dolls = [];
    sim.mobs.forEach(addMob);
    $('name').textContent = `LEVEL ${n + 1}`; $('end').classList.remove('on'); $('menu').classList.remove('on');
    $('hintMove').classList.toggle('off', n > 0); $('hintBomb').classList.toggle('off', n > 0);
    const L = LEVELS[n]; $('tip').innerHTML = ''; if (L.tip) { if (icons[L.icon]) $('tip').append(Object.assign(new Image(), { src: icons[L.icon], alt: '' })); const w = document.createElement('span'); w.append(Object.assign(document.createElement('b'), { textContent: L.name }), L.tip); $('tip').append(w); } $('tip').classList.toggle('off', !L.tip); tipFor = 9;
    hud();
  }
  function addMob(k) {
    const o = k.kind === 'ninja' ? M.ninja() : M.walker(); o.rot = k.face; o.phase = rand(0, 6); dyn.add(o); mobM.set(k, o);
    o.alarm = M.sprite(M.alarmTex, .72, { depthTest: false }); o.dizzy = M.sprite(M.dizzyTex, .72, { depthTest: false });
    for (const s of [o.alarm, o.dizzy]) { s.position.y = 1.4; s.visible = false; s.renderOrder = 6; o.add(s); }
    return o;
  }
  // hand a figure over to the physics: from here on it is a limp body
  function goLimp(o, doll) {
    o.body.position.set(0, -.5, 0); o.body.rotation.set(0, 0, 0); o.body.scale.setScalar(1); if (o.alarm) o.alarm.visible = o.dizzy.visible = false;
    const limb = (name, x, z) => ({ m: o[name], x: o[name].rotation.x, z: o[name].rotation.z, vx: 0, vz: 0, rx: x + rand(-.3, .3), rz: z + rand(-.3, .3) });
    dolls.push({ o, doll, limbs: [limb('armL', -.5, -1.3), limb('armR', .4, 1.2), limb('legL', .5, -.2), limb('legR', -.35, .25)] });
  }
  function hud() {
    $('bombs').querySelector('span').textContent = sim.bombsLeft; $('ninjas').querySelector('span').textContent = `${sim.targets - sim.left}/${sim.targets}`;
    light($('live'), sim.stars());
  }
  const paused = () => $('menu').classList.contains('on') || $('end').classList.contains('on');

  function react(e) {
    if (e.t === 'place') {
      const b = M.bomb(); b.born = 0; b.position.set(e.bomb.x, 0, e.bomb.z); dyn.add(b); bombM.set(e.bomb, b);
      const R = T.blast; b.ring = flat(ringGeo, '#fff', .9); b.disc = flat(discGeo, '#ff9a1f', .16); b.dome = new THREE.Mesh(sphereGeo, domeMat.clone());
      b.ring.position.y = .03; b.disc.position.y = .02; b.dome.position.y = T.blastY; b.dome.scale.setScalar(R); b.dome.renderOrder = 4; b.add(b.ring, b.disc, b.dome);
      heroM.squash = 1; sfx.place(); hud(); replay($('bombs'), 'pop');
    } else if (e.t === 'blast') { blast(e); sfx.blast(); buzz(35); }
    else if (e.t === 'break') { smash(e); if (time - crackAt > .04) { crackAt = time; e.crate.kind === 's' ? sfx.rock(1) : sfx.crack(); } shake = Math.min(.5, shake + .05); }
    else if (e.t === 'loosen') { const p = e.panel, m = M.loosePanel(p); houseM.get(p.house).take(p); dyn.add(m); looseM.set(p, m); }
    else if (e.t === 'panel') {
      const p = e.panel, m = looseM.get(p); if (m) { dyn.remove(m); looseM.delete(p); } else houseM.get(p.house).take(p);
      shatter(e); if (time - crackAt > .05) { crackAt = time; sfx.rock(e.why === 'fall' ? .9 : .7); if (p.parts.length) sfx.crack(); } shake = Math.min(.5, shake + (e.why === 'fall' ? .05 : .03));
    } else if (e.t === 'prop') {
      const p = e.prop, d = Math.hypot(p.x - e.bx, p.z - e.bz) || 1; dyn.remove(propM.get(p));
      for (let i = 0; i < 14; i++) bits.add({ x: p.x, y: rand(.1, .7), z: p.z, vx: (p.x - e.bx) / d * 3 + rand(-2, 2), vy: rand(1, 5), vz: (p.z - e.bz) / d * 3 + rand(-2, 2), g: 15, spin: rand(-12, 12), size: rand(.05, .1), life: rand(.6, 1.1), from: M.PROP_BITS[p.kind][i % M.PROP_BITS[p.kind].length] });
    } else if (e.t === 'crack') { chip(e); if (time - crackAt > .04) { crackAt = time; e.crate.kind === 's' ? sfx.rock(.6) : sfx.clang(); } }
    else if (e.t === 'tnt') sfx.fizz();
    else if (e.t === 'respawn') { const p = e.mob; addMob(p); poof(p.x, .4, p.z, 8); }
    else if (e.t === 'lit') { sfx.fizz(); }
    else if (e.t === 'thud') { if (time - thudAt > .05) { thudAt = time; sfx.thud(e.v); } if (e.v > 4) { poof(e.x, Math.max(.1, e.y - .5), e.z, 3, '#e2dccb'); shake = Math.min(.5, shake + .03); } }
    else if (e.t === 'ko') {
      const o = mobM.get(e.mob); mobM.delete(e.mob); goLimp(o, e.doll); poof(e.x, e.y, e.z, 4); sfx.ko(); hud(); replay($('ninjas'), 'pop');
      if (!e.left) slow = .55;
    } else if (e.t === 'walkerblast') { const o = mobM.get(e.mob); mobM.delete(e.mob); dyn.remove(o); }
    else if (e.t === 'bump') { sfx.bump(); poof(e.x, .7, e.z, 5); shake = Math.min(.5, shake + .12); }
    else if (e.t === 'herodown') { heroM.limp = true; goLimp(heroM, e.doll); sfx.down(); buzz(120); }
    else if (e.t === 'won') { save.stars[save.level] = Math.max(save.stars[save.level] || 0, e.stars); store(); over = 1.8; dance = .001; setTimeout(sfx.win, 250); }
    else if (e.t === 'lost') { over = e.why === 'blast' ? 1.7 : .5; }
  }
  function finish() {
    if (sim.state === 'lost' && sim.why === 'blast') return start(save.level);           // straight back in
    const won = sim.state === 'won', last = save.level === LEVELS.length - 1;
    $('endTitle').textContent = won ? (last ? 'Yard cleared!' : 'Level clear!') : 'Out of bombs';
    $('endStars').style.display = won ? '' : 'none';
    $('endText').textContent = won ? (sim.stars() === 3 ? `Done with ${sim.used} ${sim.used === 1 ? 'bomb' : 'bombs'}.` : `Done with ${sim.used} bombs. Use ${LEVELS[save.level].par} for three stars.`) : `${sim.left} ${sim.left === 1 ? 'ninja is' : 'ninjas are'} still standing.`;
    $('next').textContent = won ? (last ? 'Back to level 1' : 'Next level') : 'Try again'; $('again').style.display = won ? '' : 'none';
    $('next').onclick = () => { wake(); start(won ? (save.level + 1) % LEVELS.length : save.level); };
    $('end').classList.add('on'); letGo(); keys.clear(); light($('endStars'), 0);
    if (won) { const mine = run; for (let i = 0; i < sim.stars(); i++) setTimeout(() => { if (mine === run) { light($('endStars'), i + 1); sfx.star(i); } }, 300 + i * 230); }
    $('next').focus({ preventScroll: true });
  }
  $('again').onclick = () => start(save.level); $('restart').onclick = () => { wake(); start(save.level); };
  function openMenu() {
    letGo(); keys.clear(); $('levels').innerHTML = '';
    LEVELS.forEach((l, i) => { const b = document.createElement('button'), s = document.createElement('small'); b.textContent = i + 1; s.textContent = '★'.repeat(save.stars[i] || 0); b.append(s); b.setAttribute('aria-label', `Level ${i + 1}, ${l.name}, ${save.stars[i] || 0} stars`); if (i === save.level) b.setAttribute('aria-current', 'true'); b.onclick = () => start(i); $('levels').append(b); });
    $('sound').textContent = `Sound: ${save.sound ? 'on' : 'off'}`; $('menu').classList.add('on'); $('resume').focus({ preventScroll: true });
  }
  const closeMenu = () => $('menu').classList.remove('on');
  $('gear').onclick = () => { wake(); if (!$('end').classList.contains('on')) openMenu(); }; $('resume').onclick = closeMenu;
  $('sound').onclick = () => { save.sound = !save.sound; store(); $('sound').textContent = `Sound: ${save.sound ? 'on' : 'off'}`; sfx.place(); };

  // ---- drawing one frame ----
  let time = 0, acc = 0, hotN = 0, hotP = 0, frames = 0;
  const Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), P = new V(), S = new V(1, 1, 1), X = new THREE.Matrix4();
  function walkAnim(o, moving, speed, dt) {
    o.amp = lerp(o.amp || 0, moving ? 1 : 0, 1 - Math.exp(-dt * 16)); if (moving) o.phase += dt * speed;
    const s = Math.sin(o.phase) * o.amp; o.legL.rotation.x = s * .95; o.legR.rotation.x = -s * .95; o.legL.position.z = s * -.05; o.legR.position.z = s * .05;
    if (o.armL) { o.armL.rotation.x = -s * .9; o.armR.rotation.x = s * .9; }
    o.body.position.y = Math.abs(Math.cos(o.phase)) * .07 * o.amp; o.body.rotation.x = .13 * o.amp; o.body.rotation.z = Math.sin(o.phase) * .05 * o.amp;
  }
  function draw(dt, a) {
    const live = sim.bombs;
    // crates. Those a live bomb will break glow
    const glow = .5 + .5 * Math.sin(time * 11), n = {}; for (const k in crates) n[k] = 0;
    for (const c of sim.crates) {
      const b = c.body, p = b.position, q = b.previousPosition; let hot = 0;
      if (live.length !== hotN || (frames + c.id) % 6 === 0) { c.aim = 0; for (const k of live) if (!c.aim && sim.hitsCrate(k, c)) c.aim = 1; } hot = c.aim || 0;     // rechecked a few at a time, it is a lot of measuring
      c.hot = lerp(c.hot || 0, hot, 1 - Math.exp(-dt * 14));
      P.set(lerp(q.x, p.x, a), lerp(q.y, p.y, a), lerp(q.z, p.z, a)); Q.copy(b.previousQuaternion).slerp(Q2.copy(b.quaternion), a);
      const kind = lookOf(c); if (c.fuse > 0) { const w = 1 + .1 * (1 - c.fuse / T.tntFuse); S.set(w, w, w); } else S.set(1, 1, 1);
      crates[kind].setMatrixAt(n[kind], X.compose(P, Q, S)); const tone = .94 + (c.id * 7 % 5) * .03, h = c.fuse > 0 ? 2 : c.hot * (.5 + .5 * glow);
      crates[kind].setColorAt(n[kind]++, tmpC.setRGB(tone + h * 1.3, tone + h * .85, tone + h * .5));
    }
    hotN = live.length; frames++;
    for (const k in crates) { crates[k].count = n[k]; crates[k].instanceMatrix.needsUpdate = true; crates[k].instanceColor.needsUpdate = true; }

    // houses: glow where a bomb will hit, and the panels on their way down
    M.glowNow.value = .35 + .65 * glow;
    if (live.length !== hotP || frames % 5 === 0) { hotP = live.length; for (const p of sim.panels) if (!p.falling) houseM.get(p.house).heat(p, live.some(k => sim.hitsPanel(k, p)) ? 1 : 0); }
    for (const [p, m] of looseM) { const b = p.body, g = b.position, q = b.previousPosition; m.position.set(lerp(q.x, g.x, a), lerp(q.y, g.y, a), lerp(q.z, g.z, a)); m.quaternion.copy(b.previousQuaternion).slerp(Q2.copy(b.quaternion), a); }
    floor.around.drift(time);

    // hero
    const h = sim.hero;
    if (!heroM.limp) {
      heroM.position.set(lerp(h.px, h.x, a), 0, lerp(h.pz, h.z, a));
      if (dance) { dance += dt; heroM.rot = turn(heroM.rot, 0, .2); walkAnim(heroM, false, 0, dt); heroM.position.y = Math.abs(Math.sin(dance * 7)) * .45; heroM.armL.rotation.z = -2.6; heroM.armR.rotation.z = 2.6; heroM.body.rotation.y = Math.sin(dance * 3.5) * .5; }
      else {
        heroM.rot = turn(heroM.rot, h.face, 1 - Math.exp(-dt * 22)); walkAnim(heroM, h.moving, 15, dt); heroM.squash *= Math.exp(-dt * 9); heroM.body.scale.set(1 + heroM.squash * .16, 1 - heroM.squash * .2, 1 + heroM.squash * .16);
        if (!h.moving) { const br = Math.sin(time * 3.2); heroM.head.position.y = .76 + br * .012; heroM.armL.rotation.z = -.12; heroM.armR.rotation.z = .12; }
        if (h.stun > 0) heroM.body.rotation.z = Math.sin(time * 30) * .2;
        if (h.moving && time - bumpAt > .19) { bumpAt = time; puffs.add({ x: h.x - Math.sin(h.face) * .2, y: .08, z: h.z - Math.cos(h.face) * .2, vy: .4, size: .09, life: .32, grow: true, from: '#eaf3cf' }); }
      }
      heroM.rotation.y = heroM.rot;
    }

    for (const [m, o] of mobM) {
      const p = m.body.position, q = m.body.previousPosition; o.position.set(lerp(q.x, p.x, a), lerp(q.y, p.y, a) - m.r, lerp(q.z, p.z, a));
      o.rot = turn(o.rot, m.face, 1 - Math.exp(-dt * 12)); o.rotation.y = o.rot; walkAnim(o, m.moving, m.running ? 21 : 11, dt);
      const air = m.kind === 'ninja' && !m.grounded && Math.abs(m.body.velocity.y) > 2.5;
      if (o.armL) { const up = air || (m.panic && m.running); o.armL.rotation.z = lerp(o.armL.rotation.z, up ? -2.5 : -.14, .3); o.armR.rotation.z = lerp(o.armR.rotation.z, up ? 2.5 : .14, .3); o.tail.rotation.x = Math.sin(time * 5 + o.phase) * .18 + (m.moving ? .5 : 0); }
      if (!m.moving) o.head.position.y = (m.kind === 'ninja' ? .7 : .56) + Math.sin(time * 3 + m.id * 2) * .012;
      o.body.position.x = m.panic && !m.moving ? Math.sin(time * 45) * .015 : 0;
      o.alarm.visible = m.kind === 'ninja' && m.panic && m.stun <= 0; o.dizzy.visible = m.stun > 0; o.alarm.position.y = o.dizzy.position.y = 1.4 + Math.abs(Math.sin(time * 7)) * .1;
      if (m.stun > 0) o.body.rotation.z = Math.sin(time * 9) * .16;
      if (o.spark) { o.spark.material.rotation = time * 6; o.spark.scale.setScalar(m.lit >= 0 ? rand(.7, 1.1) : rand(.26, .36)); o.body.scale.setScalar(m.lit >= 0 ? 1.12 + Math.sin(time * 40) * .1 : 1); }
    }

    dolls = dolls.filter(({ o, doll, limbs }) => {
      const b = doll.body, p = b.position, q = b.previousPosition, w = b.angularVelocity;
      if (doll.gone) { poof(p.x, p.y, p.z, 7); dyn.remove(o); return false; }
      o.position.set(lerp(q.x, p.x, a), lerp(q.y, p.y, a), lerp(q.z, p.z, a)); o.quaternion.copy(b.previousQuaternion).slerp(Q2.copy(b.quaternion), a);
      Q2.copy(o.quaternion).invert(); P.set(w.x, w.y, w.z).applyQuaternion(Q2);          // arms and legs lag behind the spin, then go slack
      for (const l of limbs) {
        l.vx += ((l.rx - l.x) * 55 - l.vx * 6 - P.x * 9) * dt; l.vz += ((l.rz - l.z) * 55 - l.vz * 6 - P.z * 9) * dt;
        l.x = clamp(l.x + l.vx * dt, -2.2, 2.2); l.z = clamp(l.z + l.vz * dt, -2.4, 2.4); l.m.rotation.x = l.x; l.m.rotation.z = l.z;
      }
      return true;
    });

    for (const [k, o] of bombM) {
      if (!live.includes(k)) { dyn.remove(o); bombM.delete(k); continue; }
      o.born += dt; const near = 1 - clamp(k.fuse / T.fuse, 0, 1), beat = Math.sin(o.born * (9 + near * 20)), s = Math.min(1, o.born * 9);
      o.ball.scale.set(s * (1 + beat * .05 + near * .1), s * (1 - beat * .05 + near * .1), s * (1 + beat * .05 + near * .1)); o.ball.position.y = .33 * o.ball.scale.y;
      o.spark.material.rotation = time * 7; o.spark.scale.setScalar(rand(.42, .68));
      const grow = 1 - Math.pow(1 - Math.min(1, o.born * 5), 3); o.ring.scale.setScalar(T.blast * grow); o.disc.scale.setScalar(T.blast * grow * (.15 + near * .85)); o.dome.scale.setScalar(T.blast * grow);
      o.ring.material.color.set('#ffffff').lerp(tmpC.set('#ff3b1f'), near); o.disc.material.color.set('#ffb52e').lerp(tmpC.set('#ff3b1f'), near); o.disc.material.opacity = .22 + near * .14;
      o.dome.material.uniforms.a.value = .5 + .25 * beat * near; o.dome.material.uniforms.c.value.set('#ffd060').lerp(tmpC.set('#ff4a22'), near);
    }
    if (live.length && time > tickAt) { const f = Math.min(...live.map(b => b.fuse)); tickAt = time + clamp(f * .17, .07, .34); if (!paused()) sfx.tick(900 + (T.fuse - f) * 260); }

    for (const q of heavy) q.run(dt); puffs.run(dt); bits.run(dt);
    fx = fx.filter(f => { f.age += dt; if (f.age >= f.life) { scene.remove(f.obj); f.obj.material.dispose(); return false; } f.f(f.obj, f.age / f.life); return true; });
    flash.intensity *= Math.exp(-dt * 11); shake *= Math.exp(-dt * 7);
    cam.position.set(camAt.x + rand(-1, 1) * shake * .45, camAt.y + rand(-1, 1) * shake * .45, camAt.z);
    renderer.render(scene, cam);
  }

  function frame(ms) {
    let dt = Math.min(.08, ms / 1000); const stop = paused();
    if (!stop) {
      if (slow > 0) { slow -= dt; dt *= .3; }
      acc += dt;
      while (acc >= T.dt) { acc -= T.dt; const [x, z] = input(); if (x || z) $('hintMove').classList.add('off'); sim.step(x, z); for (const e of sim.events.splice(0)) react(e); }
      if (over > 0) { over -= dt; if (over <= 0) { finish(); acc = 0; } }
      time += dt; if (tipFor > 0 && (tipFor -= dt) <= 0) $('tip').classList.add('off');
    }
    draw(stop ? 0 : dt, acc / T.dt);
  }
  let last = 0; function loop(t) { requestAnimationFrame(loop); const d = t - last; last = t; if (!window.blastYard.hold) frame(d); }

  new ResizeObserver(fit).observe(stage); fit(); start(save.level);
  requestAnimationFrame(t => { last = t; loop(t); });
  window.blastYard = { get sim() { return sim; }, frame, start, drop, renderer, hold: false };     // for testing from the console
})();
