/* Tries every way to fold each level and reports how many win. Fails if a level can't be won, can be won
   with folds left over, or if its answer is wrong.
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
  if (problems.length) bad++;
  console.log(`${String(k + 1).padStart(2)} ${level.seen.padEnd(21)} ${wins.length} winning of ${(list.length ** s.folds).toLocaleString('en')} ways, ${ok} of ${all.length} orders win, ${traps} tempting wrong first folds, ${mirrors} mirror lines to suspect (${Date.now() - t0} ms)  ${problems.join(', ') || 'ok'}`);
  if (only || problems.length) wins.slice(0, 10).forEach(w => console.log('     ' + w.map(name).join(' ')));
});
process.exit(bad ? 1 : 0);
