/* Checks every level without graphics:  node tools/check_levels.js [level numbers]
   - start: nobody overlaps anything or stands outside the arena, and flyers have a free track
   - physics: over many random throws, bodies never overlap each other, a wall or a block, and darts never leave the arena
   - preview: the predicted result is the same as the real throw
   - fewest: the fewest darts found that clear the level
   - no push: the same search with pushing switched off. A bigger number means pushing people together really saves darts here
   - planner / quick / random: how often three kinds of player win. The planner looks one throw ahead, the quick player just takes the
     throw that pops the most right now and is a bit sloppy, the random player throws at anyone. */
const { Worker, isMainThread, workerData, parentPort } = require('worker_threads'), path = require('path'), os = require('os');
const Sim = require('../sim.js'), LEVELS = require('../levels.js'), { CFG } = Sim;

if (isMainThread) {
  const want = process.argv.slice(2).map(Number).filter(Boolean), todo = (want.length ? want : LEVELS.map((_, i) => i + 1)), rows = {};
  let bad = 0, live = 0;
  const pump = () => {
    while (live < Math.max(1, Math.min(8, os.cpus().length - 2)) && todo.length) {
      const n = todo.shift(); live++;
      new Worker(__filename, { workerData: n }).on('message', r => rows[n] = r).on('error', e => { rows[n] = { problems: [e.stack] }; }).on('exit', () => {
        live--; if (todo.length || live) return pump();
        console.log('level darts fewest no push  planner quick random   worst overlap  first plan');
        for (const k of Object.keys(rows)) { const r = rows[k];
          console.log(`${k.padStart(5)} ${String(r.darts).padStart(5)} ${String(r.best).padStart(6)} ${String(r.flat).padStart(7)}  ${pc(r.planner)} ${pc(r.quick)} ${pc(r.random)}   ${(r.overlap || 0).toFixed(3).padStart(10)}     ${r.plan || ''}`);
          for (const p of r.problems) { bad++; console.log('      PROBLEM: ' + p); } }
        console.log(bad ? bad + ' problems' : 'No problems'); process.exitCode = bad ? 1 : 0;
      });
    }
  };
  const pc = v => (v === undefined ? '-' : Math.round(v * 100) + '%').padStart(6);
  pump();
} else parentPort.postMessage(check(workerData));

function check(n) {
  const L = LEVELS[n - 1], problems = []; let seed = n * 7919 + 1, overlap = 0;
  const R = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const settle = S => { for (let i = 0; i < 1200 && Sim.busy(S); i++) Sim.step(S); if (Sim.busy(S)) problems.push('never comes to rest'); };
  const worst = (S, start) => { let w = 0, who = ''; const E = S.ents.filter(e => e.state < 2);
    for (let i = 0; i < E.length; i++) { const a = E[i], ex = a.r + Math.abs(a.ax) * a.l, ey = a.r + Math.abs(a.ay) * a.l;
      const put = (v, s) => { if (v > w) { w = v; who = a.kind + a.type + ' ' + s; } };
      put(Math.max(Math.abs(a.x) + ex - CFG.W, ey - a.y, a.y + ey - CFG.D), 'wall');
      for (let j = i + 1; j < E.length; j++) put(a.r + E[j].r - Sim.between(a, E[j])[2], E[j].kind + E[j].type);
      for (const b of S.boxes) { if (b.type === 'spike' && !start) continue; const p = Sim.boxPush(a, b); if (p) put(p[2], b.type); } }
    return [w, who]; };
  const s0 = Sim.makeSim(L), w0 = worst(s0, true); if (w0[0] > 1e-6) problems.push(`starts overlapping: ${w0[1]} by ${w0[0].toFixed(2)}`);
  if (L.fly) { const S = Sim.makeSim(L, k => { if (k === 'turn') turned = true; }); let turned = false; for (let i = 0; i < 1500; i++) { Sim.step(S); const w = worst(S, true); if (w[0] > 1e-6) { problems.push('flyer track is not free: ' + w[1]); break; } } if (turned) problems.push('a flyer is blocked from the start'); }

  // random throws, watched at every step
  for (let g = 0; g < 40; g++) {
    const S = Sim.makeSim(L); S.darts = 6;
    for (let w = R() * 200 | 0; w--;) Sim.step(S);
    while (S.darts && Sim.menLeft(S)) {
      const a = (R() * 2 - 1) * Sim.MAX_ANGLE * 1.2, p = Sim.predict(S, a, true).after; Sim.fire(S, a);
      for (let i = 0; i < 900 && Sim.busy(S); i++) { Sim.step(S);
        const w = worst(S); if (w[0] > overlap) { overlap = w[0]; if (w[0] > .04 && problems.length < 6) problems.push(`overlap while moving: ${w[1]} by ${w[0].toFixed(3)}`); }
        const d = S.dart; if (d && (Math.abs(d.x) > CFG.W + 1e-6 || d.y > CFG.D + 1e-6)) problems.push('dart left the arena'); }
      const key = Q => Q.ents.map(e => e.state + ':' + e.x.toFixed(6) + ',' + e.y.toFixed(6)).join('|'); if (key(p) !== key(S)) problems.push('preview differs from the throw');
    }
  }

  // fewest darts: beam search over many angles (and a few waiting times when something flies)
  const ang = []; for (let i = 0; i < 71; i++) ang.push((i / 70 * 2 - 1) * Sim.MAX_ANGLE);
  const waits = L.fly ? [0, .6, 1.3] : [0], score = S => { let s = Sim.menLeft(S) * 2; for (const e of S.ents) if (e.state < 2 && e.shield) s += 1; return s; };
  const wait = (S, t) => { if (!t) return S; const C = Sim.clone(S); for (let i = t / CFG.STEP; i > 0; i--) Sim.step(C); return C; };
  const search = (width, max) => { let beam = [{ S: Sim.makeSim(L), plan: [] }];
    for (let d = 1; d <= max; d++) { const next = new Map();
      for (const b of beam) for (const w of waits) { const B = wait(b.S, w); for (const a of ang) {
        const A = Sim.predict(B, a, true).after, p = [...b.plan, (a * 57.3 | 0) + '°' + (w ? '+' + w + 's' : '')];
        if (!Sim.menLeft(A)) return [d, p.join(' ')];
        const k = A.ents.map(e => e.state ? '' : (e.x * 4 | 0) + ',' + (e.y * 4 | 0)).join(); if (!next.has(k)) next.set(k, { S: A, plan: p, v: score(A) + R() * .9 });
      } }
      beam = [...next.values()].sort((a, b) => a.v - b.v).slice(0, width);
    }
    return ['>' + max, '']; };
  const [best, plan] = search(L.fly ? 14 : 36, 8), push = CFG.PUSH; CFG.PUSH = 0; const [flat] = search(8, 9); CFG.PUSH = push;

  // players
  const aims = (S, k) => { const T = S.ents.filter(e => e.state < 2).concat(S.boxes.filter(b => b.type === 'mirror').map(b => ({ x: b.x, y: b.y, r: .6 }))), o = []; for (let i = 0; i < k; i++) { const e = T[R() * T.length | 0]; o.push(Sim.angleTo(e.x + (R() - .5) * e.r * 2, e.y)); } return o; };
  const pick = (S, k, deep) => { let bv = 1e9, ba = 0; for (const a of aims(S, k)) { const A = Sim.predict(S, a, true).after; let v = score(A) + R() * .5;
      if (deep && Sim.menLeft(A)) { let m = 1e9; for (const c of aims(A, 10)) m = Math.min(m, score(Sim.predict(A, c, true).after)); v = m + R() * .5; } else if (deep) v = -9; if (v < bv) { bv = v; ba = a; } } return ba; };
  const play = (N, f) => { let w = 0; for (let g = 0; g < N; g++) { const S = Sim.makeSim(L); while (S.darts && Sim.menLeft(S)) { if (L.fly) for (let i = R() * 150 | 0; i--;) Sim.step(S); Sim.fire(S, f(S)); settle(S); } if (!Sim.menLeft(S)) w++; } return w / N; };
  return { darts: L.darts, best, flat, plan, overlap, problems: [...new Set(problems)].slice(0, 6), planner: play(20, S => pick(S, 14, true)), quick: play(60, S => pick(S, 6) + (R() - .5) * .05), random: play(100, S => aims(S, 1)[0]) };
}
