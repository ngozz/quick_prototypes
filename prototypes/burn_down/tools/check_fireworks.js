/* Fires the same first shot with many seeds and compares what follows: which parts the rockets go for, which buildings burn or fall, ninjas left.
   Every drum should show one single list of targets. Run: node check_fireworks.js [level] [seeds] [other sim.js]    For another island of a long level: ISLAND=2 node ... */
const path = require('path'), B = require(process.argv[4] ? path.resolve(process.argv[4]) : '../sim.js'), LEVELS = require('../levels.js').map(L => L.stages ? L.stages[(+process.env.ISLAND || 1) - 1] : L), only = +process.argv[2], N = +process.argv[3] || 12;
const count = l => { const m = {}; for (const x of l) m[x] = (m[x] || 0) + 1; return Object.entries(m).sort((a, b) => b[1] - a[1]); };
LEVELS.forEach((L, li) => {
  if (only && only !== li + 1) return; const drums = B.make(L).works.length;
  for (let k = 0; k < drums; k++) { const aims = [], hit = [], left = [];
    for (let s = 1; s <= N; s++) { const S = B.make({ ...L, m: 9 }, s * 101), w = S.works[k], to = new Set(), name = c => `${c.type}/${c.t.i}`; const list = [];
      B.throwAt(S, w.p ? { prop: w.p, x: w.p.x, y: .4, z: w.p.z } : { cell: w.c, dir: { x: 0, z: 1 }, x: w.c.pos.x, y: w.c.pos.y, z: w.c.pos.z + w.c.hz });
      for (let i = 0; i < 2400 && (i < 60 || B.busy(S)); i++) { B.step(S); for (const r of S.rockets) if (!to.has(r)) { to.add(r); if (!r.sky && r.t === 0) list.push(r.cell ? name(r.cell) : r.balloon ? 'balloon' : 'ground'); } }
      aims.push(list.join(' ')); hit.push(S.builds.filter(t => t.cells.some(c => c.lit || c.st !== 'stand')).map(t => t.i).join()); left.push(S.left); }
    console.log(`${li + 1} drum ${k}${B.make(L).works[k].c ? ' (in a room)' : ''}: ${B.make(L).left} ninjas, left ${count(left).map(([a, b]) => `${a} (${b}x)`).join(', ')}`); for (const [a, b] of count(aims).slice(0, 4)) console.log(`   targets ${b}x: ${a}`); for (const [a, b] of count(hit).slice(0, 4)) console.log(`   buildings hit ${b}x: ${a}`); }
});
