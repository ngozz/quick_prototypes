/* Tries every way to place the lanterns and turn the mirrors in each level, and lists the ways that win.
   Fails if a level can't be won, if it can be won without using every lantern, or if its hint is wrong.
     node tools/check_levels.js [level number] [levels file] */
const { Worker, isMainThread, parentPort } = require('worker_threads'), os = require('os');
const path = require('path'), SIM = require('../sim.js');
const file = path.resolve(process.argv[3] || path.join(__dirname, '../levels.js')), LEVELS = require(file), only = +process.argv[2] || 0;
const NAME = { 1: 'R', 2: 'B', 4: 'Y' };

function solve(level) {
  const b = SIM.parse(level), free = b.cells.flatMap((c, i) => c.type === 'free' ? [i] : []), wins = [];
  const tray = [...b.tray].sort((x, y) => x - y), used = new Set(), put = [], buf = SIM.buffers(b);
  const sets = [];
  for (let m = 0; m < 1 << b.turns.length; m++) sets.push(b.turns.map((_, k) => m >> k & 1 ? '\\' : '/'));
  let tried = 0;
  const go = (k, from) => {
    for (const kinds of sets) { tried++; if (SIM.solved(b, SIM.trace(b, put, kinds, buf).light)) wins.push({ put: put.map(l => ({ ...l })), kinds: kinds.join('') }); }
    for (let t = k; t < tray.length; t++) {
      if (t > k && tray[t] === tray[t - 1]) continue;                 // same color again: already tried
      for (let f = t === k && k && tray[k] === tray[k - 1] ? from : 0; f < free.length; f++) {
        if (used.has(f)) continue;
        used.add(f); put.push({ i: free[f], color: tray[t] }); go(t + 1, f + 1); put.pop(); used.delete(f);
      }
    }
  };
  go(0, 0);
  return { b, wins, tried };
}
const show = (b, w) => w.put.map(l => NAME[l.color] + (l.i / b.w | 0) + (l.i % b.w)).join(' ') + (w.kinds ? ' ' + w.kinds : '');

function check(n) {
  const level = LEVELS[n], t = Date.now(), { b, wins, tried } = solve(level), problems = [];
  const places = new Set(wins.map(w => show(b, { ...w, kinds: '' })));
  if (!wins.length) problems.push('CAN NOT BE WON');
  if (wins.some(w => w.put.length < b.tray.length)) problems.push('can be won with lanterns left over');
  if (!wins.some(w => show(b, w) === level.answer)) problems.push('hint is not a winning answer');
  if (SIM.solved(b, SIM.trace(b, [], b.start).light)) problems.push('already won at the start');
  let text = `${String(n + 1).padStart(2)} ${level.name.padEnd(16)} ${places.size} way${places.size === 1 ? '' : 's'} to place lanterns, ${wins.length} with mirrors, of ${tried} tried (${Date.now() - t} ms)  ${problems.join(', ') || 'ok'}`;
  if (only || problems.length) for (const w of wins.slice(0, 12)) text += '\n     ' + show(b, w);
  return { n, text, bad: problems.length > 0 };
}

// Levels are checked side by side, on at most half of the processor's cores
if (!isMainThread) parentPort.on('message', n => parentPort.postMessage(check(n)));
else {
  const todo = LEVELS.map((_, n) => n).filter(n => !only || only === n + 1).sort((x, y) => LEVELS[x].tray.length - LEVELS[y].tray.length), out = [], total = todo.length;
  for (let k = Math.min(total, Math.max(1, os.cpus().length >> 1)); k > 0; k--) {
    const w = new Worker(__filename, { argv: process.argv.slice(2) }), next = () => todo.length ? w.postMessage(todo.pop()) : w.terminate();
    w.on('message', r => { out.push(r); next(); if (out.length === total) { out.sort((x, y) => x.n - y.n).forEach(o => console.log(o.text)); process.exitCode = out.some(o => o.bad) ? 1 : 0; } });
    w.on('error', e => { throw e; });
    next();
  }
}
