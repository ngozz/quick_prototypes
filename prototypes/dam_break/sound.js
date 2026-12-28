/* All sounds are made here, there are no audio files. */
(function (root) {
'use strict';
let AC = null, out, noiseBuf, rush, on = localStorage.getItem('dam_sound') !== 'off'; const last = {}, R = Math.random;
function wake() {
  if (AC) return AC.resume(); try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  const comp = AC.createDynamicsCompressor(); out = AC.createGain(); out.gain.value = on ? .8 : 0; out.connect(comp).connect(AC.destination);
  noiseBuf = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate); const a = noiseBuf.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = R() * 2 - 1;
  const b = AC.createBuffer(1, AC.sampleRate * 3, AC.sampleRate), d = b.getChannelData(0); let v = 0, w = 0;                   // rushing water: soft noise that swells
  for (let i = 0; i < d.length; i++) { const e = i / d.length * Math.PI * 2; v += (R() * 2 - 1 - v) * .16; w = w * .97 + v * .03; d[i] = (v - w * .4) * (.75 + .25 * Math.sin(e * 5) * Math.sin(e * 3)); }
  const s = AC.createBufferSource(); s.buffer = b; s.loop = true; rush = AC.createGain(); rush.gain.value = 0; s.connect(rush).connect(out); s.start();
}
const ok = (k, gap) => { if (!AC || !on) return false; const t = AC.currentTime; if (t - (last[k] || -9) < gap) return false; last[k] = t; return true; };
function tone(type, f0, f1, d, v, at = 0) { const t = AC.currentTime + at, o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d); }
function noise(d, f0, f1, v, type = 'lowpass', at = 0) { const t = AC.currentTime + at, s = AC.createBufferSource(), l = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = noiseBuf; l.type = type; l.frequency.setValueAtTime(f0, t); l.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(l).connect(g).connect(out); s.start(t, R()); s.stop(t + d); }
const play = {
  throw() { if (ok('t', .03)) noise(.25, 500, 1900, .22, 'bandpass'); },
  bomb() { if (ok('b', .05)) { noise(.55, 1900, 70, .9); tone('sine', 130, 34, .4, .7); } },
  boom() { if (ok('B', .05)) { noise(1, 2600, 50, 1.2); tone('sine', 120, 26, .8, 1); } },
  crackle() { if (ok('k', .09)) for (let i = 0; i < 3; i++) noise(.05, 2300, 800, .45, 'bandpass', i * .05 + R() * .04); },
  burst() { if (ok('u', .06)) { noise(.7, 1500, 110, .9); tone('sine', 90, 36, .4, .5); noise(1.2, 700, 2200, .35, 'bandpass', .08); } },
  glass() { if (ok('g', .06)) { for (let i = 0; i < 7; i++) tone('triangle', 1700 + R() * 2800, 1500 + R() * 2000, .12 + R() * .2, .14, R() * .16); noise(.4, 6000, 2500, .4, 'highpass'); } },
  thud(p) { if (ok('h', .09)) { tone('sine', 100, 38, .25, .25 + p * .4); noise(.15, 700, 120, .2 + p * .3); } },
  fuse() { if (ok('f', .05)) noise(.5, 2500, 7000, .3, 'highpass'); },
  clang() { if (ok('c', .1)) { tone('triangle', 520, 480, .12, .2); tone('triangle', 790, 760, .1, .12); } },
  ninja(n) { if (AC && on) { const f = 440 * Math.pow(2, [0, 2, 4, 7, 9][n % 5] / 12 + Math.min(2, Math.floor(n / 5)) * .5); tone('sine', f * .6, f * 1.5, .13, .35); } },
  win() { if (AC && on) [0, 4, 7, 12, 16].forEach((s, i) => tone('triangle', 392 * Math.pow(2, s / 12), 392 * Math.pow(2, s / 12), .6, .28, i * .09)); },
  lose() { if (AC && on) [7, 3, 0].forEach((s, i) => tone('triangle', 262 * Math.pow(2, s / 12), 255 * Math.pow(2, s / 12), .4, .28, i * .16)); },
};
root.DamSound = { play, wake, rush(n) { if (rush) rush.gain.setTargetAtTime(Math.min(.8, n), AC.currentTime, .15); }, get on() { return on; }, toggle() { on = !on; localStorage.setItem('dam_sound', on ? 'on' : 'off'); if (out) out.gain.value = on ? .8 : 0; }, hush(h) { if (AC) h ? AC.suspend() : AC.resume(); } };
})(window);
