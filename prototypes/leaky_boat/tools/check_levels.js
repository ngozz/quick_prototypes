/* Looks for the driest way to save each boat, then lets five kinds of player try it 1,000 times each (the thinker 60 times):
   how often they win, and in brackets how much water they usually take in.
   Fails if no way to win is found.
     node tools/check_levels.js [level number] */
const SIM = require('../sim.js'), LEVELS = require('../levels.js'), only = +process.argv[2] || 0;
const seeded = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const show = m => `${['left', 'middle', 'right', 'cork'][m.slot]}@${m.r}${m.c}`;

// Keeps the 1,500 most promising boats after every move
function best(level) {
  let list = [{ s: SIM.start({ ...level, room: 1e9 }), path: [] }], won = null;
  for (let t = 0; t < 30 && list.length; t++) {
    const seen = new Map();
    for (const { s, path } of list) for (const m of SIM.moves(s)) {
      const n = SIM.play(s, m.slot, m.r, m.c).s, p = [...path, m];
      if (n.state === 'won') { if (!won || n.water < won.water) won = { water: n.water, path: p }; continue; }
      if (won && n.water >= won.water) continue;
      const key = n.patch.map(v => v < 0 ? 0 : level.bites ? v + 1 : 1).join() + n.leak + n.tray, old = seen.get(key);
      if (!old || n.water < old.s.water) seen.set(key, { s: n, path: p, score: n.water + SIM.flow(n) * 3 + n.crack.reduce((a, k, i) => a + (k && n.patch[i] < 0 ? 2 : 0), 0) });
    }
    list = [...seen.values()].sort((a, b) => a.score - b.score).slice(0, 1500);
  }
  return won;
}

const covered = (s, m) => m.at.filter(i => SIM.open(s, i)), stops = (s, m) => covered(s, m).reduce((a, i) => a + s.leak[i], 0);
const PLAYERS = {
  random: () => 1,                                                          // anything that is allowed
  careless: (s, m, first) => m.at.includes(first) ? 10 + covered(s, m).length : 0,    // always the first hole, with whatever covers most of it
  tidy: (s, m) => covered(s, m).length * 10 - m.at.length,                  // most squares, least overhang
  thinker: null,                                                            // looks two moves ahead, see think()
  eager: (s, m) => stops(s, m) * 10 - m.at.length,                          // stops the most water right now
};
// Someone who thinks: takes the 7 moves that look best and imagines the best reply to each, seeing cracks and the crocodile coming
const worry = s => SIM.flow(s) * 2 + s.crack.reduce((a, k, i) => a + (k && s.patch[i] < 0 ? 6 / k : 0), 0);
const rough = (s, m) => stops(s, m) + m.at.reduce((a, i) => a + (s.crack[i] ? 5 / s.crack[i] : 0), 0);
function think(s, rnd, depth = 2) {
  let top = null;
  for (const m of SIM.moves(s).map(m => ({ m, v: rough(s, m) + rnd() * .5 })).sort((a, b) => b.v - a.v).slice(0, depth > 1 ? 7 : 4).map(q => q.m)) {
    const n = SIM.play(s, m.slot, m.r, m.c).s, v = n.state === 'won' ? n.water - 50 : depth > 1 ? think(n, rnd, depth - 1).v : n.water + worry(n);
    if (!top || v < top.v) top = { m, v };
  }
  return top;
}
function rate(level, score, seed) {
  const rnd = seeded(seed), TRIES = score ? 1000 : 60; let wins = 0; const took = [];
  for (let k = 0; k < TRIES; k++) {
    let s = SIM.start({ ...level, room: 1e9 });
    while (s.state === 'play') {
      if (!score) { const { m } = think(s, rnd); s = SIM.play(s, m.slot, m.r, m.c).s; continue; }
      const first = s.leak.findIndex((_, i) => SIM.open(s, i)); let top = -1e9, pick = [];
      for (const m of SIM.moves(s)) { const v = score(s, m, first); if (v > top) { top = v; pick = [m]; } else if (v === top) pick.push(m); }
      const m = pick[rnd() * pick.length | 0]; s = SIM.play(s, m.slot, m.r, m.c).s;
    }
    took.push(s.water); if (s.water < level.room) wins++;
  }
  took.sort((x, y) => x - y);
  return `${Math.round(wins / TRIES * 100)}% (${took[TRIES >> 1]})`;
}

let bad = 0;
LEVELS.forEach((L, n) => {
  if (only && only !== n + 1) return;
  const b = best(L), ok = b && b.water < L.room; if (!ok) bad++;
  console.log(`${n + 1} ${L.name.padEnd(14)} room ${L.room}, driest win found takes in ${b ? b.water : '-'} in ${b ? b.path.length : '-'} moves  ` + Object.entries(PLAYERS).map(([k, f]) => k + ' ' + rate(L, f, n + 1)).join(', ') + (ok ? '  ok' : '  NO WIN FOUND'));
  if (only && b) console.log('   ' + b.path.map(show).join(' '));
});
process.exit(bad ? 1 : 0);
