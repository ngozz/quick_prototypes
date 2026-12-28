/* Burn Down: the machines that throw the burning rock, in several looks. No rules in here, game.js places one at the bottom of the screen.
   Each has: name, root (a group standing on y 0, its back towards the player), rock (size of the rock), size, and pose(v, t): puts it in place and
   gives the spot where the rock lies. v: 0 loaded, 1 thrown. t: seconds, for things that sway.
   Wooden pieces are the same soft boxes as the buildings, [middle x y z, size x y z, colour, turn x y z, edge]. Round things are ordinary shapes with a colour */
(function (root) {
'use strict';
root.BurnLaunchers = ({ T, V, merge, softBox, wood }) => {
  const UP = V(0, 1, 0), Q = Math.PI / 2, C = { oak: 0xce8e58, dark: 0xa3643a, deep: 0x7c4727, rope: 0xf0d7a4, iron: 0x474d7a, gold: 0xffbe2e, red: 0xd92a3c, crimson: 0xb81f33, stone: 0x9c96ae, sill: 0xb5aecb, plum: 0x7446e6, teal: 0x1ba6c2, blue: 0x2f7df0, yellow: 0xffc21f, ink: 0x2a2240, bamboo: 0x7fc04a, leaf: 0x4f9a3a, paper: 0xfff1d0 };
  /* pieces */
  const box = (x, y, z, w, h, d, c, rx = 0, ry = 0, rz = 0, e = .05, kind = 0) => ({ m: new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), V(w, h, d)), c, e, kind });
  const beam = (a, b, w, c, e = .05, d = w) => { const v = V(...b).sub(V(...a)); return { m: new T.Matrix4().compose(V(...a).add(V(...b)).multiplyScalar(.5), new T.Quaternion().setFromUnitVectors(UP, v.clone().normalize()), V(w, v.length(), d)), c, e, kind: 0 }; };
  const both = f => [-1, 1].flatMap(f), at = (g, x, y, z) => g.translate(x, y, z);
  const rod = (r, l, x, y, z, c, r2 = r) => [at(new T.CylinderGeometry(r2, r, l, 20).rotateZ(Q), x, y, z), c], post = (r, l, x, y, z, c, r2 = r) => [at(new T.CylinderGeometry(r2, r, l, 20), x, y, z), c], orb = (r, x, y, z, c, sy = 1) => [at(new T.SphereGeometry(r, 18, 14).scale(1, sy, 1), x, y, z), c];
  const ring = (r, k, x, y, z, c, axis = 'y') => { const g = new T.TorusGeometry(r, k, 8, 22); if (axis === 'y') g.rotateX(Q); if (axis === 'x') g.rotateY(Q); return [at(g, x, y, z), c]; }, turned = (l, x, y, z, c, n = 26) => [at(new T.LatheGeometry(l.map(p => new T.Vector2(...p)), n), x, y, z), c];
  const tube = (l, r, c, n = 24) => [new T.TubeGeometry(new T.CatmullRomCurve3(l.map(p => V(...p))), n, r, 12), c];
  const smooth = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), lit = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  /* a group made of soft boxes and round shapes */
  const solid = (boxes, round = [], shine = []) => {
    const g = new T.Group(); if (boxes.length) { const m = new T.InstancedMesh(softBox(), wood, boxes.length), ex = new Float32Array(boxes.length * 4), c = new T.Color(); boxes.forEach((b, i) => { m.setMatrixAt(i, b.m); m.setColorAt(i, c.set(b.c)); ex.set([b.kind, 0, b.e, i * .37 % 1], i * 4); }); m.geometry.setAttribute('ex', new T.InstancedBufferAttribute(ex, 4)); m.frustumCulled = false; g.add(m); }
    if (round.length) g.add(new T.Mesh(merge(round), smooth)); if (shine.length) g.add(new T.Mesh(merge(shine), lit)); return g;
  };
  const pad = (r, top = 0x3b9496, rim = 0x1b6a6c) => [[at(new T.CylinderGeometry(r, r * .98, .16, 44), 0, -.08, 0), top], [at(new T.CylinderGeometry(r * .98, r * .95, .16, 44), 0, -.24, 0), rim], [at(new T.CylinderGeometry(r * .93, r * .56, 1.7, 44), 0, -1.15, 0), 0x251650]];
  const bowl = (k, y, z, out, rim, inside = out) => { const l = [[0, -.34], [.26, -.3], [.44, -.13], [.5, .06]].map(p => new T.Vector2(p[0] * k, p[1] * k)), n = [[.5, .06], [.44, .06], [.38, -.08], [.22, -.2], [0, -.23]].map(p => new T.Vector2(p[0] * k, p[1] * k)), put = g => at(g.rotateX(-Q), 0, y, z); return [[put(new T.LatheGeometry(l, 26)), out], [put(new T.LatheGeometry(n, 26)), inside], [at(new T.TorusGeometry(.475 * k, .045 * k, 8, 28), 0, y, z - .06 * k), rim]]; };
  const wheel = (x, y, z, r, w, o) => { const s = Math.sign(x), l = [[at(new T.CylinderGeometry(r * .92, r * .92, w * .7, 28).rotateZ(Q), x, y, z), o.disc], ring(r * .93, w * .5, x, y, z, o.tyre, 'x'), rod(r * .26, w * 1.5, x + s * w * .2, y, z, o.hub), orb(r * .16, x + s * w, y, z, o.cap)]; if (o.spokes) for (let i = 0; i < o.spokes; i++) l.push([at(new T.BoxGeometry(w * .95, r * 1.7, r * .2).rotateX(i / o.spokes * Math.PI + .3), x, y, z), o.spoke]); return l; };
  /* the usual machine: an arm that turns around a bar. The weight hangs from its short end, or is part of it */
  const lever = o => {
    const g = new T.Group(), arm = new T.Group(), w = o.weight; g.add(o.body, arm); arm.add(o.arm); arm.position.set(0, o.pivot, o.z || 0); if (w) arm.add(w), w.position.set(0, -o.short, 0);
    return { ...o, root: g, pose(v, t) { const a = o.rest + (o.up - o.rest) * v; arm.rotation.x = a; if (w) w.rotation.x = -a + Math.sin(t * 2) * .03 + (v > .02 && v < 1.2 ? Math.sin(v * 3) * .22 : 0); return V(0, o.long, -.34 * (o.dip || 1)).applyAxisAngle(V(1, 0, 0), a).add(arm.position); } };
  };

  /* ---------- 1: plain wood, as few pieces as it takes ---------- */
  const plain = () => lever({ name: 'Simple', size: 1, rock: .42, pivot: 1.5, long: 1.8, short: .82, rest: 2.05, up: -.1,
    body: solid([...both(s => [box(s * .58, .11, 0, .24, .22, 2.1, C.dark), beam([s * .58, .15, .72], [s * .58, 1.56, .02], .19, C.oak), beam([s * .58, .15, -.72], [s * .58, 1.56, -.02], .19, C.oak)]), box(0, .13, -.78, 1.3, .17, .2, C.dark), box(0, 1.5, 0, 1.5, .17, .17, C.dark)], pad(1.6)),
    arm: solid([box(0, .5, 0, .19, 2.6, .19, C.oak), box(0, -.82, 0, .74, .6, .6, C.stone, 0, 0, 0, .05, 1), box(0, -.82, 0, .78, .15, .64, C.red)], bowl(1, 1.8, -.12, C.deep, C.dark)) });

  /* ---------- 2: siege engine, the most detail: wheels, ropes, iron bands, a crate of stones ---------- */
  const siege = () => {
    const wh = { disc: C.deep, tyre: C.iron, hub: C.gold, cap: C.gold, spokes: 3, spoke: C.oak }, rnd = [...pad(1.85)], coil = (n, r, x0, y, z) => Array.from({ length: n }, (_, i) => ring(r, .035, x0 + (i - (n - 1) / 2) * .068, y, z, C.rope, 'x'));
    for (const s of [-1, 1]) { for (const z of [-.78, .78]) rnd.push(...wheel(s * .92, .4, z, .4, .15, wh)); rnd.push(...coil(4, .13, s * .3, 1.66, 0), orb(.1, s * .86, 1.66, 0, C.gold), post(.035, .95, s * .62, 2.15, -.02, C.deep), orb(.06, s * .62, 2.66, -.02, C.gold)); }
    rnd.push(rod(.11, 1.5, 0, .72, .98, C.iron), ...coil(6, .15, 0, .72, .98), rod(.09, 1.62, 0, 1.66, 0, C.iron));
    const flag = (s) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, 0, .3, 0, s * .5, .13, -.05], 3)); g.setAttribute('normal', new T.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); return [at(g, s * .64, 2.3, -.02), C.red]; }; rnd.push(flag(1), flag(-1));
    const crate = solid([box(0, -.3, 0, .82, .56, .7, C.oak), ...both(s => [box(s * .3, -.3, 0, .1, .6, .74, C.iron), box(s * .3, .02, 0, .07, .34, .1, C.iron)])], [orb(.2, -.2, .02, .1, C.stone, .8), orb(.22, .16, .03, -.08, C.sill, .8), orb(.17, .12, .02, .2, C.stone, .8), orb(.17, -.16, .02, -.18, C.sill, .8)]);
    return lever({ name: 'Siege engine', size: .92, rock: .42, pivot: 1.66, long: 1.9, short: .72, rest: 2.02, up: -.12, weight: crate,
      body: solid([...both(s => [box(s * .62, .48, 0, .24, .26, 2.35, C.dark), beam([s * .62, .52, .86], [s * .62, 1.74, .04], .2, C.oak), beam([s * .62, .52, -.86], [s * .62, 1.74, -.04], .2, C.oak), box(s * .62, 1, 0, .14, .14, 1.05, C.dark), box(s * .62, 1.68, 0, .27, .3, .32, C.iron), ...[-.98, .98].map(z => box(s * .62, .48, z, .29, .31, .13, C.iron))]), box(0, .48, -1.02, 1.1, .2, .2, C.oak), box(0, .48, .55, 1.1, .16, .2, C.oak)], rnd),
      arm: solid([box(0, .58, 0, .21, 2.62, .21, C.oak), box(0, -.66, 0, .27, .16, .27, C.iron), box(0, 0, 0, .3, .34, .3, C.iron)], [...bowl(1.05, 1.9, -.12, C.dark, C.gold, C.deep), ...[.5, .57, .64, 1.2, 1.27, 1.34].map(y => ring(.15, .035, 0, y, 0, C.rope))]) });
  };

  /* ---------- 3: toy cart, fat and bright ---------- */
  const toy = () => {
    const wh = { disc: C.yellow, tyre: 0x3a3170, hub: C.red, cap: C.paper }, rnd = [...pad(1.85)];
    for (const s of [-1, 1]) { for (const z of [-.68, .72]) rnd.push(...wheel(s * .9, .46, z, .46, .3, wh)); rnd.push(orb(.25, s * .56, 1.62, 0, C.yellow), orb(.08, s * .82, 1.62, 0, C.paper)); for (const z of [-.5, 0, .5]) rnd.push(orb(.07, s * .4, 1, z + .12, C.paper, .7)); }
    rnd.push(rod(.13, 1.2, 0, 1.62, 0, C.paper));
    return lever({ name: 'Toy cart', size: .95, rock: .48, pivot: 1.62, long: 1.72, short: .62, rest: 2.0, up: -.14, dip: 1.1, squash: 1,
      body: solid([box(0, .68, .02, 1.3, .56, 2.1, C.red, 0, 0, 0, .2), box(0, .46, .02, 1.36, .16, 2.16, C.yellow, 0, 0, 0, .08), ...both(s => [box(s * .56, 1.2, 0, .34, .95, .46, C.blue, 0, 0, 0, .14)])], rnd),
      weight: solid([], [orb(.44, 0, -.2, 0, 0x4b3f9c), ring(.44, .06, 0, -.2, 0, C.yellow), post(.13, .16, 0, .26, 0, C.yellow)]),
      arm: solid([box(0, .5, 0, .33, 2.3, .33, C.yellow, 0, 0, 0, .13)], [...bowl(1.2, 1.72, -.12, C.teal, C.paper, 0x127a92), ring(.21, .06, 0, .62, 0, C.red), ring(.21, .06, 0, .82, 0, C.red)]) });
  };

  /* ---------- 4: shrine, a red gate with lanterns, a bamboo arm and a bell for a weight ---------- */
  const shrine = () => {
    const G = -.42, rnd = [...pad(1.85, 0x8d86a6, 0x5d5680)], glow = [];
    for (const s of [-1, 1]) { rnd.push(post(.13, 2.35, s * .95, 1.2, G, C.red, .11), post(.19, .26, s * .95, .15, G, C.ink, .17), post(.09, 1.15, s * .34, .6, .3, C.crimson), orb(.11, s * .34, 1.2, .3, C.gold), post(.02, .24, s * 1.26, 2.02, G, C.ink)); rnd.push(post(.1, .05, s * 1.26, 1.9, G, C.ink), post(.1, .05, s * 1.26, 1.47, G, C.ink), orb(.035, s * 1.26, 1.4, G, C.red)); glow.push([at(new T.SphereGeometry(.2, 18, 12).scale(1, 1.12, 1), s * 1.26, 1.69, G), 0xff9a3c]); for (const y of [-.1, 0, .1]) rnd.push(ring(.2 * Math.sqrt(1 - (y / .24) ** 2) + .004, .008, s * 1.26, 1.69 + y, G, 0xc8481f)); }
    rnd.push(rod(.07, .95, 0, 1.2, .3, C.gold), rod(.085, 2.3, 0, 1.98, G, C.red), tube([[-1.5, 2.62, G], [-.8, 2.42, G], [0, 2.36, G], [.8, 2.42, G], [1.5, 2.62, G]], .13, C.ink), tube([[-1.38, 2.46, G], [-.8, 2.28, G], [0, 2.22, G], [.8, 2.28, G], [1.38, 2.46, G]], .1, C.red), orb(.15, -1.5, 2.63, G, C.gold), orb(.15, 1.5, 2.63, G, C.gold));
    const ropes = []; for (let i = 0; i <= 10; i++) { const x = (i - 5) * .165; ropes.push(orb(.085, x, 1.87 - Math.cos(x * 1.5) * .06, G + .14, i % 2 ? C.rope : 0xe0c080)); }
    const paper = both(s => [box(s * .52, 1.67, G + .16, .13, .16, .02, 0xffffff, 0, 0, .25, .01), box(s * .56, 1.53, G + .16, .13, .16, .02, 0xffffff, 0, 0, -.25, .01)]);
    const cane = []; for (let i = 0; i < 6; i++) { const y = -.45 + i * .42; cane.push(post(.1, .4, 0, y, 0, i % 2 ? C.bamboo : 0x8fcc55, .095), ring(.1, .026, 0, y + .21, 0, C.leaf)); }
    return lever({ name: 'Shrine', size: .92, rock: .42, pivot: 1.2, z: .3, long: 1.75, short: .62, rest: 1.95, up: .06, body: solid([box(0, .07, G, 2.3, .14, .5, C.sill, 0, 0, 0, .05, 1), box(0, .06, .3, .95, .12, .5, C.sill, 0, 0, 0, .05, 1), ...paper], [...rnd, ...ropes], glow), arm: solid([], [...cane, ...bowl(1.05, 1.75, -.12, C.ink, C.gold, C.crimson)]),
      weight: solid([], [turned([[0, .12], [.1, .1], [.2, .02], [.24, -.12], [.26, -.34], [.32, -.42], [.27, -.42], [0, -.36]], 0, 0, 0, 0xd99a2b), ring(.245, .02, 0, -.12, 0, C.gold), ring(.27, .025, 0, -.32, 0, C.gold), ring(.07, .025, 0, .14, 0, C.gold, 'x')]) });
  };

  /* ---------- 5: a giant slingshot ---------- */
  const sling = () => {
    const tip = [-1, 1].map(s => V(s * .8, 2.05, -.3)), rnd = [...pad(1.75), tube([[0, -.1, -.35], [0, .5, -.35], [0, .95, -.35]], .2, C.oak, 10), orb(.24, 0, .98, -.34, C.oak), orb(.27, 0, .06, -.35, C.dark, .6)];
    for (const s of [-1, 1]) { rnd.push(tube([[0, .92, -.34], [s * .42, 1.12, -.33], [s * .74, 1.5, -.31], [s * .82, 2.2, -.3]], .165, C.oak), orb(.18, s * .82, 2.22, -.3, C.oak)); for (let i = 0; i < 3; i++) rnd.push(ring(.185, .035, s * .81, 1.95 + i * .075, -.3, C.red)); }
    for (let i = 0; i < 5; i++) rnd.push(ring(.215, .035, 0, .42 + i * .075, -.35, C.rope)); for (const s of [-1, 1]) rnd.push(tube([[s * .28, 0, 1.12], [s * .27, .42, 1.12], [s * .4, .72, 1.12]], .075, C.dark, 12), orb(.085, s * .4, .73, 1.12, C.gold)); rnd.push(rod(.07, .56, 0, .36, 1.12, C.dark));
    const g = new T.Group(), pouch = solid([], bowl(1, 0, 0, C.crimson, C.rope, 0x7d1624)), bandM = new T.MeshLambertMaterial({ color: 0xff4a4a, emissive: 0x6a0d14 }), bands = tip.map(() => { const m = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 10), bandM); g.add(m); return m; }), a = V(0, .95, 1.3), b = V(0, 1.98, -.42), p = V(), d = V(); g.add(solid([], rnd), pouch);
    return { name: 'Slingshot', open: true, size: 1, rock: .44, root: g, squash: .5, pose(v, t) { const back = v < .3 && v > .001 ? Math.sin(v / .3 * Math.PI) * .12 : 0; p.copy(a).lerp(b, v - back); if (v > 1) p.z -= (v - 1) * 3; pouch.position.copy(p); d.copy(b).sub(a).normalize(); pouch.quaternion.setFromUnitVectors(V(0, 0, -1), d.multiplyScalar(1 - v * .6).add(V(0, .75 * (1 - v), 0)).normalize());
      bands.forEach((m, i) => { const s = i ? 1 : -1, e = V(s * .44, .02, 0).add(p), l = e.distanceTo(tip[i]); m.position.copy(e).add(tip[i]).multiplyScalar(.5); m.quaternion.setFromUnitVectors(UP, d.copy(tip[i]).sub(e).normalize()); const w = .075 / Math.sqrt(Math.max(.5, l)); m.scale.set(w, l, w); }); return V(0, .2, -.16).add(p); } };
  };
  return [plain, siege, toy, shrine, sling].map(f => f());
};
})(typeof globalThis !== 'undefined' ? globalThis : this);
