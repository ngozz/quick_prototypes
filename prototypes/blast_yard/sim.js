/* Blast Yard: rules and physics. Nothing here draws, so tools/check_winnable.js can run it in Node.
   One unit is one crate. x goes right, z comes towards the player, y is up. */
(function () {
  const { World, Body, Box, Sphere, Vec3, Material, ContactMaterial } = CANNON;

  const T = {                 // everything worth tuning
    dt: 1 / 60,
    gravity: 22,
    halfW: 4.5, halfD: 5.5,   // arena
    crate: 0.49,              // half size
    stone: 0.42, stoneH: 0.9,
    speed: 3.5,               // hero, units per second
    startRate: 26, stopRate: 38,   // how fast the hero reaches full speed or stops. Higher is snappier
    heroR: 0.3,
    fuse: 2,
    blast: 1,                 // radius of the sphere
    blastY: 0.5,              // how high its centre is. Half a crate up, so it also reaches a ninja standing on one crate
    caught: 0.05,             // anything with at least this share of its body inside the sphere is hit
    pushReach: 3,             // crates whose middle is this near get shoved
    mobReach: 2,              // the same for ninjas
    push: 6, sideways: 1.7, tumble: 7.5,   // how hard, how much of it sideways, how much spin
    fallKill: 1.6,            // a ninja that drops this far is out. Two crates are 1.96
    fallStun: 0.6,
    ninjaSpeed: 1.5, wanderSpeed: 0.95,
    notice: 0.5,              // seconds before the bang that ninjas start running
    walkerFuse: 0.45,
  };
  const CRATE = 1, HERO = 2, MOB = 4, SOLID = 8;
  const crateMat = new Material('crate'), mobMat = new Material('mob');
  const tmp = new Vec3(), tmp2 = new Vec3();

  // Points spread evenly through a crate and through a character, used to measure how much of it a blast covers
  const boxPoints = [], bodyPoints = [];
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) for (let k = 0; k < 6; k++) boxPoints.push([i, j, k].map(n => ((n + 0.5) / 6 * 2 - 1) * T.crate));
  for (let j = 0; j < 10; j++) for (let i = 0; i < 20; i++) {          // a cylinder, 0.27 wide and 1 tall, standing on y = 0
    const r = 0.27 * Math.sqrt((i + 0.5) / 20), a = i * 2.39996;
    bodyPoints.push([Math.cos(a) * r, (j + 0.5) / 10, Math.sin(a) * r]);
  }

  function layout(level) {    // level description -> list of crates {x, y, z, rot}
    const out = [], s = T.crate * 2;
    const add = (o, lx, k, lz) => {
      const a = (o.rot || 0) * Math.PI / 180, c = Math.cos(a), n = Math.sin(a);
      out.push({ x: o.x + lx * c + lz * n, y: (o.on || 0) + T.crate + k * s, z: o.z - lx * n + lz * c, rot: a });
    };
    for (const o of level.stacks || []) for (let k = 0; k < o.h; k++) add(o, 0, k, 0);
    for (const o of level.rows || []) o.n.forEach((n, k) => { for (let i = 0; i < n; i++) add(o, i - (n - 1) / 2, k, 0); });
    for (const o of level.pyramids || []) for (let k = 0; k < o.n; k++) {
      const m = o.n - k;
      for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) add(o, i - (m - 1) / 2, k, j - (m - 1) / 2);
    }
    return out;
  }

  class Sim {
    constructor(level, rng = Math.random) {
      this.level = level; this.rng = rng;
      this.time = 0; this.state = 'play'; this.events = [];
      this.bombsLeft = level.bombs; this.used = 0;
      this.crates = []; this.mobs = []; this.bombs = []; this.quiet = 0;
      this.late = [];          // collisions only note what happened, it is applied after the physics step

      const w = this.world = new World({ gravity: new Vec3(0, -T.gravity, 0), allowSleep: true });
      w.solver.iterations = 14;
      w.defaultContactMaterial.friction = 0.5;
      w.addContactMaterial(new ContactMaterial(crateMat, crateMat, { friction: 0.42, restitution: 0.04, contactEquationStiffness: 5e7, contactEquationRelaxation: 3 }));
      w.addContactMaterial(new ContactMaterial(crateMat, mobMat, { friction: 0.7, restitution: 0 }));

      const solid = (x, y, z, hx, hy, hz) => {
        const b = new Body({ mass: 0, shape: new Box(new Vec3(hx, hy, hz)), position: new Vec3(x, y, z), collisionFilterGroup: SOLID, material: crateMat });
        w.addBody(b); return b;
      };
      const { halfW: W, halfD: D } = T;
      solid(0, -1, 0, W + 2, 1, D + 2);
      solid(-W - 1, 8, 0, 1, 10, D + 2); solid(W + 1, 8, 0, 1, 10, D + 2);
      solid(0, 8, -D - 1, W + 2, 10, 1); solid(0, 8, D + 1, W + 2, 10, 1);

      this.stones = (level.stones || []).map(([x, z]) => {
        solid(x, T.stoneH / 2, z, T.stone, T.stoneH / 2, T.stone);
        return { x, z };
      });

      for (const c of layout(level)) {
        const body = new Body({ mass: 3, shape: new Box(new Vec3(T.crate, T.crate, T.crate)), position: new Vec3(c.x, c.y, c.z), material: crateMat,
          collisionFilterGroup: CRATE, linearDamping: 0.05, angularDamping: 0.12, sleepSpeedLimit: 0.25, sleepTimeLimit: 0.4 });
        body.quaternion.setFromEuler(0, c.rot, 0);
        const crate = { body, x: c.x, y: c.y, z: c.z, loose: false, id: this.crates.length };
        body.owner = crate; crate.kind = 'crate';
        body.addEventListener('collide', e => this.crateHit(crate, e));
        w.addBody(body); body.sleep();
        this.crates.push(crate);
      }

      for (const [x, z] of level.ninjas) this.addMob('ninja', x, z);
      for (const [x, z] of level.walkers || []) this.addMob('walker', x, z);
      this.targets = level.ninjas.length;

      const [hx, hz] = level.start;
      this.hero = { kind: 'hero', x: hx, z: hz, px: hx, pz: hz, vx: 0, vz: 0, face: 0, stun: 0, alive: true, moving: false };
      const hb = this.hero.body = new Body({ mass: 0, type: Body.KINEMATIC, shape: new Sphere(0.28), position: new Vec3(hx, 0.4, hz), collisionFilterGroup: HERO, collisionFilterMask: CRATE, material: mobMat });
      hb.owner = this.hero; w.addBody(hb);
    }

    topAt(x, z) {              // height of whatever stands at x, z when the level starts
      let y = 0;
      for (const c of this.crates) if (Math.hypot(c.x - x, c.z - z) < 0.45) y = Math.max(y, c.y + T.crate);
      for (const s of this.stones) if (Math.hypot(s.x - x, s.z - z) < 0.3) y = Math.max(y, T.stoneH);
      return y;
    }

    addMob(kind, x, z) {
      const r = 0.28, y = this.topAt(x, z) + r;
      const body = new Body({ mass: 0.2, shape: new Sphere(r), position: new Vec3(x, y, z), fixedRotation: true, material: mobMat,
        collisionFilterGroup: MOB, linearDamping: 0.02, allowSleep: false });
      const m = { kind, body, r, alive: true, id: this.mobs.length, top: y, calm: 0, wasVy: 0, stun: 0, dir: this.rng() * 6.28, think: 0,
        face: 0, lit: -1, panic: false, grounded: y < 0.4, moving: false };
      body.owner = m;
      this.world.addBody(body); this.mobs.push(m);
    }

    get left() { let n = 0; for (const m of this.mobs) if (m.kind === 'ninja' && m.alive) n++; return n; }

    emit(t, o) { this.events.push(Object.assign({ t }, o)); }

    crateHit(crate, e) {
      const v = Math.abs(e.contact.getImpactVelocityAlongNormal());
      if (v < 1.6) return;
      const other = e.body.owner, p = crate.body.position;
      if (other && other.kind === 'hero') { if (v > 2.4) this.late.push(() => this.bump(p)); }
      else if (other && (other.kind === 'ninja' || other.kind === 'walker')) {
        if (v > 3.2 && p.y > other.body.position.y + 0.25) this.late.push(() => this.hurt(other, p, 'crushed'));
      } else this.emit('thud', { v, x: p.x, y: p.y, z: p.z });
    }

    bump(from) {               // a falling crate knocks the hero aside
      const h = this.hero;
      if (!h.alive || h.stun > 0 || this.state !== 'play') return;
      let dx = h.x - from.x, dz = h.z - from.z; const l = Math.hypot(dx, dz) || 1;
      h.stun = 0.45; h.vx = dx / l * 5; h.vz = dz / l * 5;
      this.emit('bump', { x: h.x, z: h.z });
    }

    hurt(m, from, why) {
      if (!m.alive) return;
      if (m.kind === 'walker') { if (m.lit < 0) { m.lit = T.walkerFuse; this.emit('lit', { mob: m }); } return; }
      m.alive = false;
      this.world.removeBody(m.body);
      const p = m.body.position;
      this.emit('ko', { mob: m, why, x: p.x, y: p.y, z: p.z, dx: p.x - from.x, dz: p.z - from.z, left: this.left });
    }

    // ---- free space on the ground ----

    closest(crate, x, y, z) {  // nearest point of a tilted crate to (x, y, z), written to tmp2
      const b = crate.body, h = T.crate;
      tmp.set(x, y, z); b.pointToLocalFrame(tmp, tmp2);
      crate.inside = Math.abs(tmp2.x) < h && Math.abs(tmp2.y) < h && Math.abs(tmp2.z) < h;
      tmp2.set(Math.max(-h, Math.min(h, tmp2.x)), Math.max(-h, Math.min(h, tmp2.y)), Math.max(-h, Math.min(h, tmp2.z)));
      b.pointToWorldFrame(tmp2, tmp2);
      return tmp2;
    }

    free(x, z, r, skipBombs) {
      if (Math.abs(x) > T.halfW - r || Math.abs(z) > T.halfD - r) return false;
      for (const s of this.stones) {
        const dx = Math.max(0, Math.abs(x - s.x) - T.stone), dz = Math.max(0, Math.abs(z - s.z) - T.stone);
        if (dx * dx + dz * dz < r * r) return false;
      }
      if (!skipBombs) for (const b of this.bombs) if (Math.hypot(b.x - x, b.z - z) < r + 0.3) return false;
      for (const c of this.crates) {
        const p = c.body.position;
        if (p.y > 1.7 || Math.abs(p.x - x) > 1.3 || Math.abs(p.z - z) > 1.3) continue;
        const q = this.closest(c, x, 0.4, z);
        if (c.inside || (q.x - x) ** 2 + (q.y - 0.4) ** 2 + (q.z - z) ** 2 < r * r) return false;
      }
      return true;
    }

    resolve(h, r) {            // push the hero out of anything solid
      const Wx = T.halfW - r, Wz = T.halfD - r;
      for (let it = 0; it < 4; it++) {
        let moved = false;
        const out = (nx, nz, d) => { h.x += nx * d; h.z += nz * d; moved = true; };
        for (const s of this.stones) {
          const lx = h.x - s.x, lz = h.z - s.z, e = T.stone;
          if (Math.abs(lx) > e + r || Math.abs(lz) > e + r) continue;
          const cx = Math.max(-e, Math.min(e, lx)), cz = Math.max(-e, Math.min(e, lz));
          const dx = lx - cx, dz = lz - cz, d = Math.hypot(dx, dz);
          if (d > r) continue;
          if (d > 1e-5) out(dx / d, dz / d, r - d);
          else if (Math.abs(lx) > Math.abs(lz)) out(Math.sign(lx), 0, e + r - Math.abs(lx));
          else out(0, Math.sign(lz) || 1, e + r - Math.abs(lz));
        }
        for (const b of this.bombs) {
          if (b.walkOff) continue;
          const dx = h.x - b.x, dz = h.z - b.z, d = Math.hypot(dx, dz) || 1e-4;
          if (d < r + 0.3) out(dx / d, dz / d, r + 0.3 - d);
        }
        for (const c of this.crates) {
          const p = c.body.position;
          if (p.y > 1.7 || Math.abs(p.x - h.x) > 1.3 || Math.abs(p.z - h.z) > 1.3) continue;
          const q = this.closest(c, h.x, 0.4, h.z);
          let dx = h.x - q.x, dz = h.z - q.z; const dy = 0.4 - q.y;
          const d = Math.hypot(dx, dy, dz);
          if (!c.inside && d >= r) continue;
          let f = Math.hypot(dx, dz), depth = Math.sqrt(Math.max(0, r * r - dy * dy)) - f;
          if (c.inside || f < 1e-4) { dx = h.x - p.x; dz = h.z - p.z; f = Math.hypot(dx, dz) || 1; depth = 0.08; }
          out(dx / f, dz / f, depth);
          if (c.loose && this.state === 'play') {            // fallen crates can be nudged out of the way
            const v = c.body.velocity, k = -(dx * v.x + dz * v.z) / f;
            if (k < 1.1) { c.body.wakeUp(); v.x -= dx / f * (1.1 - k) * 0.5; v.z -= dz / f * (1.1 - k) * 0.5; }
          }
        }
        h.x = Math.max(-Wx, Math.min(Wx, h.x)); h.z = Math.max(-Wz, Math.min(Wz, h.z));
        if (!moved) break;
      }
    }

    moveHero(ix, iz) {
      const h = this.hero, dt = T.dt;
      h.px = h.x; h.pz = h.z;
      if (!h.alive) return;
      const len = Math.hypot(ix, iz);
      h.moving = len > 0.001 && h.stun <= 0;
      if (h.stun > 0) { h.stun -= dt; h.vx *= 0.9; h.vz *= 0.9; }
      else {
        const tx = h.moving ? ix / len * T.speed : 0, tz = h.moving ? iz / len * T.speed : 0;
        const k = 1 - Math.exp(-dt * (h.moving ? T.startRate : T.stopRate));
        h.vx += (tx - h.vx) * k; h.vz += (tz - h.vz) * k;
        if (h.moving) h.face = Math.atan2(ix, iz);
      }
      const x0 = h.x, z0 = h.z;
      h.x += h.vx * dt; h.z += h.vz * dt;
      this.resolve(h, T.heroR);

      // Corner help: walking into the edge of something slides you round it instead of stopping you
      if (h.moving) {
        const ux = ix / len, uz = iz / len, gone = (h.x - x0) * ux + (h.z - z0) * uz, want = (h.vx * ux + h.vz * uz) * dt;
        if (want > T.speed * dt * 0.5 && gone < want * 0.45) {     // really blocked, not just speeding up
          search: for (const off of [0.12, 0.24, 0.36, 0.48]) for (const s of [1, -1]) {
            const sx = -uz * s, sz = ux * s;
            if (this.free(h.x + sx * off + ux * 0.22, h.z + sz * off + uz * 0.22, T.heroR - 0.02, true)) {
              const m = Math.min(off, T.speed * 0.8 * dt);
              h.x += sx * m; h.z += sz * m; this.resolve(h, T.heroR);
              break search;
            }
          }
        }
      }
      for (const b of this.bombs) if (b.walkOff && Math.hypot(b.x - h.x, b.z - h.z) > T.heroR + 0.31) b.walkOff = false;
      h.body.position.set(h.x, 0.4, h.z);
    }

    // ---- bombs ----

    placeBomb() {
      const h = this.hero;
      if (this.state !== 'play' || !h.alive || h.stun > 0 || this.bombsLeft <= 0) return false;
      if (this.bombs.some(b => Math.hypot(b.x - h.x, b.z - h.z) < 0.5)) return false;
      const body = new Body({ mass: 0, shape: new Sphere(0.3), position: new Vec3(h.x, 0.3, h.z), collisionFilterGroup: SOLID, material: crateMat });
      this.world.addBody(body);
      const b = { x: h.x, y: T.blastY, z: h.z, fuse: T.fuse, walkOff: true, body, id: this.used };
      this.bombs.push(b); this.bombsLeft--; this.used++;
      this.emit('place', { bomb: b });
      return true;
    }

    shielded(p, x, y, z) {     // does a stone stand between the blast and this point?
      const e = T.stone - 0.05, H = 0.72;
      for (const s of this.stones) {
        let t0 = 0, t1 = 1, hit = true;
        for (const [a, d, lo, hi] of [[p.x, x - p.x, s.x - e, s.x + e], [p.y, y - p.y, 0, H], [p.z, z - p.z, s.z - e, s.z + e]]) {
          if (Math.abs(d) < 1e-6) { if (a < lo || a > hi) { hit = false; break; } continue; }
          let u = (lo - a) / d, v = (hi - a) / d; if (u > v) [u, v] = [v, u];
          t0 = Math.max(t0, u); t1 = Math.min(t1, v);
          if (t0 > t1) { hit = false; break; }
        }
        if (hit) return true;
      }
      return false;
    }

    reaches(p, q, R) { return Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) <= R && !this.shielded(p, q.x, q.y, q.z); }

    // Is enough of this inside the blast? Parts hidden behind a stone do not count
    covered(p, at, points, quat) {
      const R = T.blast, need = points.length * T.caught; let n = 0;
      for (const [x, y, z] of points) {
        tmp.set(x, y, z); if (quat) quat.vmult(tmp, tmp);
        const X = at.x + tmp.x, Y = at.y + tmp.y, Z = at.z + tmp.z;
        if ((X - p.x) ** 2 + (Y - p.y) ** 2 + (Z - p.z) ** 2 <= R * R && !this.shielded(p, X, Y, Z) && ++n >= need) return true;
      }
      return false;
    }
    near(p, q, r) { return Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) < T.blast + r; }
    hitsCrate(p, c) { const q = c.body.position; return this.near(p, q, 0.86) && this.covered(p, q, boxPoints, c.body.quaternion); }
    hitsMob(p, m) { const q = m.body.position; return this.near(p, q, 1) && this.covered(p, { x: q.x, y: q.y - m.r, z: q.z }, bodyPoints); }
    hitsHero(p) { return this.covered(p, { x: this.hero.x, y: 0, z: this.hero.z }, bodyPoints); }

    explode(p) {
      this.quiet = 0; this.lastBlast = this.time;
      this.emit('blast', { x: p.x, y: p.y, z: p.z });
      const R = T.blast, far = T.pushReach, farMob = T.mobReach;
      const shove = (body, k, far) => {
        const b = body.position; let dx = b.x - p.x, dy = b.y - p.y + 0.5, dz = b.z - p.z;
        const d = Math.hypot(dx, dy, dz), a = T.push * k * Math.min(1, Math.max(0, 1 - (d - R) / (far - R))) / d;
        body.wakeUp(); body.velocity.x += dx * a * T.sideways; body.velocity.y += dy * a * 0.6; body.velocity.z += dz * a * T.sideways;
        if (!body.fixedRotation) {               // tip it away from the blast so stacks topple instead of dropping straight down
          const f = T.tumble * a * d / T.push / (Math.hypot(dx, dz) || 1), w = body.angularVelocity;
          w.x += dz * f + (this.rng() - 0.5) * f; w.z += -dx * f + (this.rng() - 0.5) * f; w.y += (this.rng() - 0.5) * f;
        }
      };
      this.crates = this.crates.filter(c => {
        const q = c.body.position;
        if (this.hitsCrate(p, c)) { this.world.removeBody(c.body); this.emit('break', { x: q.x, y: q.y, z: q.z, bx: p.x, by: p.y, bz: p.z }); return false; }
        c.body.wakeUp();
        if (this.reaches(p, q, far)) shove(c.body, 1, far);
        return true;
      });
      for (const m of this.mobs) if (m.alive) {
        if (this.hitsMob(p, m)) this.hurt(m, p, 'blast');
        else if (this.reaches(p, m.body.position, farMob)) shove(m.body, 0.9, farMob);
      }
      for (const b of this.bombs) if (b.fuse > 0.14 && this.reaches(p, b, R + 0.22)) b.fuse = 0.14;
      const h = this.hero;
      if (h.alive && this.state === 'play' && this.hitsHero(p)) {
        h.alive = false; this.state = 'lost'; this.why = 'blast';
        this.emit('herodown', { dx: h.x - p.x, dz: h.z - p.z });
        this.emit('lost', { why: 'blast' });
      }
    }

    // ---- ninjas and walkers ----

    mob(m) {
      const b = m.body, p = b.position, v = b.velocity, dt = T.dt;
      const speed = Math.hypot(v.x, v.y, v.z);
      if (p.y < -2) { this.hurt(m, p, 'fall'); return; }

      // falling
      m.top = Math.max(m.top, p.y);
      if (m.wasVy < -2.5 && v.y > m.wasVy * 0.45) {
        const drop = m.top - p.y;
        if (drop >= T.fallKill) { this.hurt(m, { x: p.x - v.x, z: p.z - v.z }, 'fall'); if (!m.alive) return; }
        else if (drop >= T.fallStun && m.stun <= 0) { m.stun = 1.6; this.emit('stun', { mob: m }); }
      }
      m.wasVy = v.y;
      m.calm = Math.abs(v.y) < 0.6 && (speed < 1 || p.y < 0.4) ? m.calm + dt : 0;
      if (m.calm > 0.4) m.top = p.y;
      m.grounded = p.y < m.r + 0.12;

      if (m.lit >= 0) { m.lit -= dt; if (m.lit < 0) { m.alive = false; this.world.removeBody(b); this.emit('walkerblast', { mob: m }); this.explode({ x: p.x, y: Math.max(T.blastY, p.y), z: p.z }); return; } }

      // who is about to go off near me?
      let threat = null, near = T.blast + 1.1;
      for (const k of this.bombs) { const d = Math.hypot(k.x - p.x, k.z - p.z); if (d < near) { near = d; threat = k; } }
      m.panic = !!threat;
      m.moving = false;
      if (m.stun > 0) { m.stun -= dt; if (m.grounded) { v.x *= 0.8; v.z *= 0.8; } return; }
      if (!m.grounded) { if (threat) m.face = Math.atan2(threat.x - p.x, threat.z - p.z); return; }

      const run = m.kind === 'ninja' && threat && threat.fuse < T.notice;
      m.think -= dt;
      if (m.think <= 0 || (run && !m.running)) {
        let best = -1e9;
        for (let i = 0; i < 16; i++) {
          const a = i / 16 * Math.PI * 2, dx = Math.sin(a), dz = Math.cos(a);
          let s = 0; while (s < 2.4 && this.free(p.x + dx * (s + 0.3), p.z + dz * (s + 0.3), 0.26)) s += 0.3;
          let score;
          if (run) { const e = Math.min(s, 1.5); score = Math.hypot(p.x + dx * e - threat.x, p.z + dz * e - threat.z) + s * 0.05; }
          else score = Math.min(s, 1.8) + this.rng() * 1.6 + Math.cos(a - m.dir) * 0.8;
          if (s < 0.3) score -= 5;
          if (score > best) { best = score; m.dir = a; m.stuck = s < 0.3; }
        }
        m.think = run ? 0.18 : 0.5 + this.rng() * 0.8;
        if (!run && this.rng() < 0.22) { m.stuck = true; }     // stop and look around
      }
      m.running = run;
      const sp = m.stuck ? 0 : run ? T.ninjaSpeed : T.wanderSpeed * (m.kind === 'walker' ? 1.1 : 1);
      if (sp && !run && !this.free(p.x + Math.sin(m.dir) * 0.2, p.z + Math.cos(m.dir) * 0.2, 0.26)) m.think = 0;
      v.x += (Math.sin(m.dir) * sp - v.x) * 0.25; v.z += (Math.cos(m.dir) * sp - v.z) * 0.25;
      m.moving = sp > 0;
      if (sp) m.face = m.dir;
    }

    // ---- one tick ----

    step(ix = 0, iz = 0) {
      this.time += T.dt;
      this.moveHero(ix, iz);
      for (const m of this.mobs) if (m.alive) this.mob(m);
      this.world.step(T.dt);
      for (const f of this.late.splice(0)) f();

      let busy = this.bombs.length > 0;
      for (const c of this.crates) {
        const p = c.body.position;
        if (!c.loose && Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z) > 0.3) c.loose = true;
        if (c.body.sleepState !== Body.SLEEPING && c.body.velocity.lengthSquared() > 0.12) busy = true;
      }
      for (const m of this.mobs) if (m.alive && (m.lit >= 0 || !m.grounded && m.body.velocity.lengthSquared() > 0.5)) busy = true;

      const now = [];
      for (const b of this.bombs) { b.fuse -= T.dt; if (b.fuse <= 0) now.push(b); }
      for (const b of now) { this.bombs.splice(this.bombs.indexOf(b), 1); this.world.removeBody(b.body); this.explode(b); }

      this.quiet = busy ? 0 : this.quiet + T.dt;
      if (this.state === 'play') {
        if (this.left === 0) { this.state = 'won'; this.emit('won', { stars: this.stars() }); }
        else if (this.bombsLeft === 0 && !this.bombs.length && !this.mobs.some(m => m.alive && m.lit >= 0) &&
          (this.quiet > 0.7 || this.time - this.lastBlast > 4.5)) { this.state = 'lost'; this.why = 'bombs'; this.emit('lost', { why: 'bombs' }); }
      }
    }

    stars(used = this.used) { return used <= this.level.par ? 3 : used <= this.level.par + 1 ? 2 : 1; }
  }

  window.Sim = Sim; window.TUNE = T;
})();
