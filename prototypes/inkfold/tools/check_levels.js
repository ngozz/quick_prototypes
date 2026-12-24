/* Tries every way to fold each level and reports how many win. Fails if a level can't be won, can be won
   with folds left over, or if its answer is wrong.
   Also checks that the preview shows what a fold really does, and plays each level the way someone would who only looks at the preview.
     node tools/check_levels.js [level number] */
const SIM = require('../sim.js'), LEVELS = require('../levels.js'), only = +process.argv[2] || 0;
const name = c => c.type + c.at;
let bad = 0;
LEVELS.forEach((level, k) => {
  if (only && only !== k + 1) return;
  const t0 = Date.now(), s = SIM.parse(level), list = SIM.creases(s.n, s.corners), wins = SIM.solve(s, s.start, s.folds), problems = [];
  const play = path => path.reduce((st, c) => SIM.fold(s, st, c), s.start);
  const answer = level.answer.split(' ').map(a => list.find(c => name(c) === a));
  if (!wins.length) problems.push('CAN NOT BE WON');
  if (wins.some(w => w.length < s.folds)) problems.push('can be won with folds left over');
  if (answer.includes(undefined) || answer.length !== s.folds || !SIM.won(s, play(answer))) problems.push('the answer does not win');
  // How hard is it to see through? First folds that look right but can't be finished, creases the picture mirrors across, and orders of the right creases that win
  const works = c => { const st = SIM.fold(s, s.start, c); return SIM.key(st) !== SIM.key(s.start) && !SIM.spilled(s, st); };
  const right = new Set(wins.map(w => name(w[0]))), traps = list.filter(c => works(c) && !right.has(name(c))).length;
  const done = { ink: s.goal, dry: s.goal.map(() => false) };
  const mirrors = list.filter(c => SIM.won(s, SIM.fold(s, done, c)) && s.goal.some((v, i) => { const j = SIM.across(s.n, c, i); return v && j >= 0 && j !== i; })).length;
  const orders = a => a.length < 2 ? [a] : a.flatMap((x, i) => orders([...a.slice(0, i), ...a.slice(i + 1)]).map(z => [x, ...z]));
  const all = problems.length ? [] : orders(answer), ok = all.filter(o => SIM.won(s, play(o))).length;
  // The preview must say exactly what the fold does, on every sheet that can come up in two folds
  const look = (st, deep) => list.forEach(c => { const next = SIM.fold(s, st, c), seen = { ink: st.ink.slice(), dry: st.dry.slice() }; for (const d of SIM.preview(s, st, c)) { seen.ink[d.i] = d.ink; seen.dry[d.i] = false; }
    shown++; if (SIM.key(seen) !== SIM.key(next) || SIM.preview(s, st, c).some(d => d.bad) !== next.ink.some((v, i) => v !== st.ink[i] && v & ~s.goal[i])) wrong++; if (deep) look(next, deep - 1); });
  let shown = 0, wrong = 0; look(s.start, 1); if (wrong) problems.push(wrong + ' previews are wrong');
  // Someone who doesn't plan: picks any crease that shows new drops and no red ones, and undoes when told to. How often is that right first time, and how many undos does it take?
  const RUNS = 1000, known = new Map(); let clean = 0, undos = 0;
  for (let k = 0; k < RUNS && !problems.length; k++) {
    let path = [], back = 0; const tried = new Set();
    while (true) {
      const st = play(path); if (SIM.won(s, st)) break;
      const at = path.map(name).join(' '), pick = list.filter(c => { const d = SIM.preview(s, st, c); return d.length && !d.some(q => q.bad) && !tried.has(at + ' ' + name(c)); }), c = pick[Math.random() * pick.length | 0];
      const next = SIM.fold(s, st, c), id = SIM.key(next) + path.length;
      if (!known.has(id)) known.set(id, !SIM.won(s, next) && !SIM.solve(s, next, s.folds - path.length - 1, 1).length);
      const over = known.get(id);
      if (over) { back++; tried.add(at + ' ' + name(c)); } else path = [...path, c];
    }
    if (!back) clean++; undos += back;
  }
  if (problems.length) bad++;
  console.log(`${String(k + 1).padStart(2)} ${level.seen.padEnd(21)} ${wins.length} winning of ${(list.length ** s.folds).toLocaleString('en')} ways, ${ok} of ${all.length} orders win, ${traps} tempting wrong first folds, ${mirrors} mirror lines to suspect, following the preview: ${Math.round(clean / RUNS * 100)}% right first time and ${(undos / RUNS).toFixed(1)} undos, ${shown} previews match (${Date.now() - t0} ms)  ${problems.join(', ') || 'ok'}`);
  if (only || problems.length) wins.slice(0, 10).forEach(w => console.log('     ' + w.map(name).join(' ')));
});
process.exit(bad ? 1 : 0);
