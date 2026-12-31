/* All sounds are made here, there are no audio files. */
(function (root) {
'use strict';
let AC = null, out, noiseBuf, fire, on = localStorage.getItem('burn_sound') !== 'off'; const last = {}, R = Math.random;
function wake() {
  if (AC) return AC.resume(); try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  const comp = AC.createDynamicsCompressor(); out = AC.createGain(); out.gain.value = on ? .8 : 0; out.connect(comp).connect(AC.destination);
  noiseBuf = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate); const a = noiseBuf.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = R() * 2 - 1;
  const b = AC.createBuffer(1, AC.sampleRate * 3, AC.sampleRate), d = b.getChannelData(0); let v = 0;                          // crackling: a low rumble with random pops
  for (let i = 0; i < d.length; i++) { v = v * .985 + (R() * 2 - 1) * .03; d[i] = v; } for (let k = 0; k < 70; k++) { const i = R() * (d.length - 900) | 0, g = .2 + R() * .6; for (let j = 0; j < 500; j++) d[i + j] += (R() * 2 - 1) * g * Math.exp(-j / 70); }
  const s = AC.createBufferSource(); s.buffer = b; s.loop = true; fire = AC.createGain(); fire.gain.value = 0; s.connect(fire).connect(out); s.start();
}
const ok = (k, gap) => { if (!AC || !on) return false; const t = AC.currentTime; if (t - (last[k] || -9) < gap) return false; last[k] = t; return true; };
function tone(type, f0, f1, d, v, at = 0) { const t = AC.currentTime + at, o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d); }
function noise(d, f0, f1, v, type = 'lowpass', at = 0) { const t = AC.currentTime + at, s = AC.createBufferSource(), l = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = noiseBuf; l.type = type; l.frequency.setValueAtTime(f0, t); l.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(l).connect(g).connect(out); s.start(t, R()); s.stop(t + d); }
const play = {
  throw() { if (ok('t', .03)) { tone('triangle', 210, 85, .12, .3); noise(.09, 900, 300, .3, 'bandpass'); noise(.42, 380, 1900, .34, 'bandpass', .12); tone('sine', 150, 70, .3, .16, .12); } },
  ash() { if (ok('a', .05)) { noise(.16, 900, 140, .5); noise(.7, 5200, 1500, .16, 'bandpass', .05); } },
  light() { if (ok('l', .09)) noise(.35, 2400, 500, .3, 'bandpass'); },
  crack() { if (ok('c', .08)) { tone('sawtooth', 130, 48, .5, .16); for (let i = 0; i < 4; i++) noise(.06, 2200, 700, .5, 'bandpass', i * .07 + R() * .04); } },
  crash(p) { if (ok('h', .07)) { noise(.3 + p * .5, 1500, 90, .35 + p * .6); tone('sine', 95, 34, .35, .3 + p * .5); for (let i = 0; i < 3; i++) noise(.05, 1900, 900, .3, 'bandpass', .05 + R() * .25); } },
  boom() { if (ok('b', .06)) { noise(1.1, 2600, 50, 1.2); tone('sine', 120, 26, .8, 1); } },
  whoosh() { if (ok('w', .05)) noise(.5, 700, 4200, .22, 'bandpass'); },
  fly() { if (ok('F', .3)) { noise(1.3, 300, 2600, .45, 'bandpass'); [0, 4, 7].forEach((s, i) => tone('triangle', 392 * Math.pow(2, s / 12), 392 * Math.pow(2, s / 12), .3, .2, i * .08)); } },
  drip() { if (ok('d', .12)) { noise(.35, 5200, 2600, .2, 'highpass'); tone('sine', 900, 1500, .07, .12); } },
  shatter() { if (ok('s', .06)) for (let i = 0; i < 6; i++) tone('triangle', 1500 + R() * 2400, 1200 + R() * 1500, .12 + R() * .18, .13, R() * .13); },
  splash() { if (ok('S', .08)) { noise(.9, 2600, 300, .8, 'bandpass'); noise(1.3, 6500, 2500, .28, 'highpass', .1); } },
  gush() { if (ok('g', .06)) { noise(1.3, 500, 2600, .8, 'bandpass'); noise(.9, 1600, 60, .9); tone('sine', 90, 30, .7, .6); } },
  clank() { if (ok('k', .05)) { tone('square', 1250, 900, .09, .1); tone('triangle', 2100, 1500, .3, .22); noise(.06, 5000, 3000, .4, 'highpass'); } },
  hose() { if (ok('H', .16)) noise(.3, 4200, 2200, .12, 'bandpass'); },
  balloon() { if (ok('B', .06)) { noise(.1, 3000, 900, .9); tone('sine', 320, 70, .2, .5); noise(.5, 1800, 500, .2, 'bandpass', .06); } },
  fuse() { if (ok('f', .1)) noise(.6, 3000, 7500, .22, 'highpass'); },
  pop() { if (ok('p', .05)) { noise(.4, 3800, 900, .35, 'bandpass'); tone('sine', 220, 60, .25, .35); } },
  down(n) { if (AC && on) { const f = 440 * Math.pow(2, [0, 2, 4, 7, 9][n % 5] / 12 + Math.min(2, Math.floor(n / 5)) * .5); tone('triangle', f, f * 1.5, .16, .3); } },
  win() { if (AC && on) [0, 4, 7, 12, 16].forEach((s, i) => tone('triangle', 392 * Math.pow(2, s / 12), 392 * Math.pow(2, s / 12), .6, .28, i * .09)); },
  lose() { if (AC && on) [7, 3, 0].forEach((s, i) => tone('triangle', 262 * Math.pow(2, s / 12), 255 * Math.pow(2, s / 12), .4, .28, i * .16)); },
};
root.BurnSound = { play, wake, burning(n) { if (fire) fire.gain.setTargetAtTime(Math.min(.75, n * .09), AC.currentTime, .15); }, get on() { return on; }, toggle() { on = !on; localStorage.setItem('burn_sound', on ? 'on' : 'off'); if (out) out.gain.value = on ? .8 : 0; }, hush(h) { if (AC) h ? AC.suspend() : AC.resume(); } };
})(window);
