/* Fire Strike: the giant slingshot at the bottom of the screen. No rules in here, game.js puts it in place.
   Gives root (a group standing on y 0, its back towards the player), rock (size of the rock) and pose(v): moves the pouch and the bands and gives the spot
   where the rock lies. v: 0 pulled back, 1 let go */
(function (root) {
'use strict';
root.StrikeSling = ({ T, V, merge }) => {
  const UP = V(0, 1, 0), Q = Math.PI / 2, C = { oak: 0xce8e58, dark: 0xa3643a, rope: 0xf0d7a4, gold: 0xffbe2e, red: 0xd92a3c, crimson: 0xb81f33 };
  const at = (g, x, y, z) => g.translate(x, y, z), rod = (r, l, x, y, z, c) => [at(new T.CylinderGeometry(r, r, l, 20).rotateZ(Q), x, y, z), c], orb = (r, x, y, z, c, sy = 1) => [at(new T.SphereGeometry(r, 18, 14).scale(1, sy, 1), x, y, z), c], ring = (r, k, x, y, z, c) => [at(new T.TorusGeometry(r, k, 8, 22).rotateX(Q), x, y, z), c], tube = (l, r, c, n = 24) => [new T.TubeGeometry(new T.CatmullRomCurve3(l.map(p => V(...p))), n, r, 12), c];
  const smooth = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), solid = l => new T.Mesh(merge(l), smooth), disc = (r, y, h, r2, c) => [at(new T.CylinderGeometry(r, r2, h, 44), 0, y, 0), c];
  const tip = [-1, 1].map(s => V(s * .8, 2.05, -.3)), l = [disc(1.75, -.08, .16, 1.72, 0x3b9496), disc(1.72, -.24, .16, 1.66, 0x1b6a6c), disc(1.63, -1.15, 1.7, .98, 0x251650), tube([[0, -.1, -.35], [0, .5, -.35], [0, .95, -.35]], .2, C.oak, 10), orb(.24, 0, .98, -.34, C.oak), orb(.27, 0, .06, -.35, C.dark, .6)];
  for (const s of [-1, 1]) { l.push(tube([[0, .92, -.34], [s * .42, 1.12, -.33], [s * .74, 1.5, -.31], [s * .82, 2.2, -.3]], .165, C.oak), orb(.18, s * .82, 2.22, -.3, C.oak), tube([[s * .28, 0, 1.12], [s * .27, .42, 1.12], [s * .4, .72, 1.12]], .075, C.dark, 12), orb(.085, s * .4, .73, 1.12, C.gold)); for (let i = 0; i < 3; i++) l.push(ring(.185, .035, s * .81, 1.95 + i * .075, -.3, C.red)); }
  for (let i = 0; i < 5; i++) l.push(ring(.215, .035, 0, .42 + i * .075, -.35, C.rope)); l.push(rod(.07, .56, 0, .36, 1.12, C.dark));
  const cup = p => new T.LatheGeometry(p.map(q => new T.Vector2(...q)), 26).rotateX(-Q), pouch = solid([[cup([[0, -.34], [.26, -.3], [.44, -.13], [.5, .06]]), C.crimson], [cup([[.5, .06], [.44, .06], [.38, -.08], [.22, -.2], [0, -.23]]), 0x7d1624], [at(new T.TorusGeometry(.475, .045, 8, 28), 0, 0, -.06), C.rope]]);
  const g = new T.Group(), rubber = new T.MeshLambertMaterial({ color: 0xff4a4a, emissive: 0x6a0d14 }), bands = tip.map(() => { const m = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 10), rubber); g.add(m); return m; }), a = V(0, .95, 1.3), b = V(0, 1.98, -.42), p = V(), d = V(); g.add(solid(l), pouch);
  return { root: g, rock: .44, pose(v) {
    const back = v < .3 && v > .001 ? Math.sin(v / .3 * Math.PI) * .12 : 0; p.copy(a).lerp(b, v - back); if (v > 1) p.z -= (v - 1) * 3; pouch.position.copy(p); d.copy(b).sub(a).normalize(); pouch.quaternion.setFromUnitVectors(V(0, 0, -1), d.multiplyScalar(1 - v * .6).add(V(0, .75 * (1 - v), 0)).normalize());
    bands.forEach((m, i) => { const e = V(i ? .44 : -.44, .02, 0).add(p), l = e.distanceTo(tip[i]), w = .075 / Math.sqrt(Math.max(.5, l)); m.position.copy(e).add(tip[i]).multiplyScalar(.5); m.quaternion.setFromUnitVectors(UP, d.copy(tip[i]).sub(e).normalize()); m.scale.set(w, l, w); }); return V(0, .2, -.16).add(p); } };
};
})(typeof globalThis !== 'undefined' ? globalThis : this);
