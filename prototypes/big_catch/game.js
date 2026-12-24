/* Big Catch: dragging the line, reeling in, sound, saving and drawing. The rules are in sim.js, the ponds in levels.js. */
const $ = id => document.getElementById(id), canvas = $('c'), g = canvas.getContext('2d'), { TAU } = ART;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let save = { lv: 0, done: [], mute: false };
try { save = { ...save, ...JSON.parse(localStorage.getItem('big_catch')) }; } catch (e) { /* start fresh */ }
const store = () => { try { localStorage.setItem('big_catch', JSON.stringify(save)); } catch (e) { /* private window: play without saving */ } };

/* ---------- Sound ---------- */
let audio;
function wake() { if (save.mute) return; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; audio = audio || new AC(); if (audio.state === 'suspended') audio.resume(); }
function tone(f0, f1, long, vol, type = 'sine', at = 0) {
  if (save.mute || !audio) return; const t = audio.currentTime + at, o = audio.createOscillator(), a = audio.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + long);
  a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(vol, t + .008); a.gain.exponentialRampToValueAtTime(.0001, t + long); o.connect(a); a.connect(audio.destination); o.start(t); o.stop(t + long + .02);
}
function splash(vol) {
  if (save.mute || !audio) return; const n = audio.sampleRate * .45 | 0, buf = audio.createBuffer(1, n, audio.sampleRate), d = buf.getChannelData(0);
  for (let k = 0; k < n; k++) d[k] = (Math.random() * 2 - 1) * (1 - k / n) ** 2.500;
  const s = audio.createBufferSource(), f = audio.createBiquadFilter(), a = audio.createGain(); s.buffer = buf; f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = .6; a.gain.value = vol; s.connect(f); f.connect(a); a.connect(audio.destination); s.start();
}
const step = k => 262 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19][Math.min(8, k)] / 12);
const pluck = k => { tone(step(k), step(k), .3, .16, 'triangle'); };
const gulp = k => { tone(step(k) * .5, step(k) * 1.500, .13, .24); tone(step(k) * 2, step(k) * 2, .2, .07, 'triangle', .06); };
const buzz = m => { if (!save.mute && navigator.vibrate && navigator.userActivation?.hasBeenActive !== false) navigator.vibrate(m); };

/* ---------- State ---------- */
let lv, L, p, left, turn, hooks, past, line, ptr, single, act, over, caught, note, touched = false;
let W, H, dpr, s, ox, oy, sea, boatX, back;
let look = [], bits = [], sharkAt, sharkFlip = 1, shake = 0, dip = 0, dipV = 0, bend = 0, clock = 0, words = null;

function load(n) {
  lv = n; L = LEVELS[n]; p = SIM.pond(L); left = p.all; turn = 0; hooks = L.hooks; past = []; caught = []; reset();
  look = p.fish.map(f => ({ size: SIM.LONG[p.size(f, 0)], pop: 0, flip: f.x < 50 ? 1 : -1, mouth: 0, dim: 1, shake: 0 }));
  sharkAt = p.shark(0) && { ...p.shark(0) }; sharkFlip = 1;
  $('name').textContent = L.name; $('tip').textContent = L.tip; save.lv = n; store(); layout(); buttons();
}
function reset() { line = []; ptr = null; single = -1; act = null; over = ''; note = null; bits = []; words = null; document.body.classList.remove('end'); }
const has = i => left >> i & 1, sizeNow = f => p.size(f, turn), mask = a => a.reduce((m, i) => m | 1 << i, 0);
function buttons() { $('undo').disabled = !past.length; $('reset').disabled = !past.length; }
function undo() {
  if (!past.length || act) return; const q = past.pop(); left = q.left; turn = q.turn; hooks = q.hooks; caught = q.caught; reset();
  p.fish.forEach(f => { if (has(f.i)) look[f.i].pop = Math.max(look[f.i].pop, .01); }); tone(420, 260, .18, .12, 'triangle'); buttons();
}
const X = x => ox + x * s, Y = y => oy + y * s;

/* ---------- Layout ---------- */
function layout() {
  W = innerWidth; H = innerHeight; dpr = Math.min(2, devicePixelRatio || 1); canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  const top = $('top').getBoundingClientRect().bottom, foot = $('foot').getBoundingClientRect().top || H - 60;
  s = Math.min(W / 107, (foot - top - 6) / 145, 6.500); ox = (W - 100 * s) / 2; const free = foot - top - 145 * s; sea = top + 22 * s + free * .4; oy = sea + 2 * s; boatX = ox + 66 * s;
  back = document.createElement('canvas'); back.width = canvas.width; back.height = canvas.height; const b = back.getContext('2d'); b.scale(dpr, dpr);
  let f = b.createLinearGradient(0, 0, 0, sea); f.addColorStop(0, '#101a33'); f.addColorStop(1, '#3a3a5e'); b.fillStyle = f; b.fillRect(0, 0, W, sea + 4);
  b.fillStyle = '#f7e6b8'; b.beginPath(); b.arc(ox + 92 * s, sea - 17 * s, 3.200 * s, 0, TAU); b.fill(); b.fillStyle = '#23294a'; b.beginPath(); b.arc(ox + 93.700 * s, sea - 18 * s, 2.800 * s, 0, TAU); b.fill();
  f = b.createLinearGradient(0, sea, 0, H); f.addColorStop(0, '#1f6382'); f.addColorStop(.35, '#154a69'); f.addColorStop(1, '#0a2238'); b.fillStyle = f; b.fillRect(0, sea, W, H - sea);
  b.fillStyle = 'rgba(160,225,245,.045)'; for (let k = 0; k < 7; k++) { const x = W * (k / 6.500) - 40; b.beginPath(); b.moveTo(x, sea); b.lineTo(x + 26 + k % 3 * 16, sea); b.lineTo(x - 50 + k % 3 * 20, H); b.lineTo(x - 130, H); b.fill(); }
  const floor = Y(119) + Math.max(0, free) * .25; b.fillStyle = '#1d3a4c'; b.beginPath(); b.moveTo(0, H); b.lineTo(0, floor); for (let x = 0; x <= W + 20; x += 20) b.lineTo(x, floor + Math.sin(x * .021) * 5 + Math.sin(x * .05) * 2); b.lineTo(W + 20, H); b.fill();
  b.lineCap = 'round'; for (let k = 0; k < W / 26; k++) { const x = k * 26 + (k * 37 % 17), h = (9 + k * 53 % 21) * Math.min(1.300, s / 3.500); b.strokeStyle = k % 3 ? '#1f5a56' : '#2a7566'; b.lineWidth = 5; b.beginPath(); b.moveTo(x, floor + 9); b.quadraticCurveTo(x + (k % 2 ? 9 : -9), floor - h * .4, x + (k % 2 ? -2 : 3), floor - h); b.stroke(); }
  for (const r of p.rocks) {
    const x = X(r.x), y = Y(r.y), q = r.r * s; b.save(); b.translate(x, y);
    ART.shape(b, '#31465a', () => { for (let k = 0; k <= 10; k++) { const a = k / 10 * TAU, w = q * (k % 2 ? 1.010 : .93); k ? b.lineTo(Math.cos(a) * w, Math.sin(a) * w) : b.moveTo(w, 0); } });
    ART.shape(b, '#465f75', () => { for (let k = 0; k <= 8; k++) { const a = k / 8 * TAU + .3, w = q * .72; b.lineTo(Math.cos(a) * w - q * .1, Math.sin(a) * w - q * .13); } });
    ART.shape(b, '#5b768c', () => { for (let k = 0; k <= 6; k++) { const a = k / 6 * TAU, w = q * .38; b.lineTo(Math.cos(a) * w - q * .22, Math.sin(a) * w - q * .3); } });
    b.lineCap = 'round'; for (let k = 0; k < 5; k++) { b.strokeStyle = k % 2 ? '#2f8f68' : '#43ad7c'; b.lineWidth = q * .13; const x0 = q * (-.6 + k * .3); b.beginPath(); b.moveTo(x0, q * .62); b.quadraticCurveTo(x0 + q * (k % 2 ? .2 : -.2), q * .2, x0 + q * .05, -q * (.05 + k % 3 * .14)); b.stroke(); }
    b.restore();
  }
}

/* ---------- Dragging the line ---------- */
const near = (x, y, reach) => { let best = -1, d = 1; for (const f of p.fish) if (has(f.i)) { const a = Math.max(SIM.LONG[sizeNow(f)] * reach, 5.500 / (reach > 1 ? 1 : 1.200)), q = Math.hypot((X(f.x) - x) / s / a, (Y(f.y) - y) / s / Math.max(a * .7, reach > 1 ? 5.500 : 3.600)); if (q < d) { d = q; best = f.i; } } return best; };
const options = () => line.length ? p.next(turn, line[line.length - 1], left, mask(line)) : [];
function say(text, i) { note = { text, i, at: clock }; }
canvas.addEventListener('pointerdown', e => {
  wake(); touched = true; if (act || over || ptr || e.button) return;
  const i = near(e.clientX, e.clientY, 1.250); if (i < 0) { single = -1; return; }
  if (single === i) { single = -1; cast([i]); return; }
  single = -1; line = [i]; ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, bad: -1 }; look[i].pop = .25; pluck(0); buzz(6); note = null;
  try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ }
});
canvas.addEventListener('pointermove', e => {
  if (!ptr || e.pointerId !== ptr.id) { if (e.pointerType === 'mouse') canvas.style.cursor = !act && !over && near(e.clientX, e.clientY, 1.100) >= 0 ? 'pointer' : ''; return; }
  const x0 = ptr.x, y0 = ptr.y, n = Math.max(1, Math.ceil(Math.hypot(e.clientX - x0, e.clientY - y0) / (3 * s)));   // a quick swipe still touches every fish on the way
  for (let k = 1; k <= n && ptr; k++) { ptr.x = x0 + (e.clientX - x0) * k / n; ptr.y = y0 + (e.clientY - y0) * k / n; hover(); }
});
function hover() {
  const i = near(ptr.x, ptr.y, .85), last = line[line.length - 1];
  if (i < 0 || i === last) { if (i === last) ptr.bad = -1; if (i < 0) ptr.bad = -1; return; }
  if (line.includes(i)) return;
  if (options().includes(i)) { line.push(i); look[i].pop = .35; ptr.bad = -1; note = null; pluck(line.length - 1); buzz(8); for (let k = 0; k < 6; k++) bubble(p.fish[i].x, p.fish[i].y); return; }
  if (ptr.bad === i) return; ptr.bad = i;
  const need = sizeNow(p.fish[last]) + 1;
  if (sizeNow(p.fish[i]) !== need) return;                                // just passing over: say nothing until the player lets go here
  const l = p.links[turn % p.cycle][last].find(q => q.j === i), rest = l.fishy & left & ~mask(line);
  for (const f of p.fish) if (rest >> f.i & 1) look[f.i].shake = 1;
  say(l.rock >= 0 ? 'Rock in the way' : l.shark ? 'Shark in the way' : 'Fish in the way', i); tone(170, 130, .12, .1, 'square'); buzz(15);
}
// Holding still on a fish that is already on the line takes off the ones after it. Just passing over it is fine
function linger(dt) {
  const i = ptr ? near(ptr.x, ptr.y, .85) : -1, k = line.indexOf(i);
  if (!ptr || k < 0 || k === line.length - 1) { if (ptr) ptr.held = 0; return; }
  ptr.held = (ptr.held || 0) + dt; if (ptr.held > .2) { line.length = k + 1; ptr.held = 0; look[i].pop = .3; pluck(k); buzz(6); }
}
function drop(e, cancel) {
  if (!ptr || e.pointerId !== ptr.id) return; const q = ptr, l = line, close = near(q.x, q.y, 1.250);
  if (!cancel && close >= 0 && options().includes(close)) l.push(close);   // let go right beside a fish: count it
  ptr = null;
  if (cancel) { line = []; return; }
  if (l.length > 1) { line = []; cast(l); return; }
  line = []; const i = near(q.x, q.y, .85), f = p.fish[l[0]];
  if (i >= 0 && i !== l[0]) { if (!note || clock - note.at > .6) { const z = sizeNow(f); say(z === 5 ? 'Nothing eats a 5' : `A ${z} is bait for a ${z + 1}`, l[0]); } }
  else if (i === l[0]) { single = l[0]; say('Tap again to catch just this one', l[0]); }
}
canvas.addEventListener('pointerup', e => drop(e, false)); canvas.addEventListener('pointercancel', e => drop(e, true));

/* ---------- A cast: each fish swallows the one before, then the last one is hauled up ---------- */
function cast(l) {
  past.push({ left, turn, hooks, caught: [...caught] }); hooks--; note = null; single = -1; buttons();
  act = { l, k: 0, t: 0, stage: l.length > 1 ? 'eat' : 'pull', x: p.fish[l[0]].x, y: p.fish[l[0]].y, sizes: l.map(i => sizeNow(p.fish[i])), a: 0 };
  if (act.stage === 'pull') pull();
}
function pull() { act.stage = 'pull'; act.t = 0; act.x0 = act.x; act.y0 = act.y; bend = 1; tone(180, 760, .42, .12, 'sawtooth'); buzz(20); }
function bubble(x, y, v = 1) { if (calm.matches) return; bits.push({ kind: 'b', x: x + (Math.random() - .5) * 6, y: y + (Math.random() - .5) * 4, vx: (Math.random() - .5) * 14 * v, vy: -8 - Math.random() * 16, r: .5 + Math.random() * 1.100, life: 1, fade: .9 + Math.random() }); }
function run(dt) {
  if (!act) return; act.t += dt; const { l } = act, n = l.length;
  if (act.stage === 'eat') {
    const long = Math.max(.1, .2 - act.k * .018), a = p.fish[l[act.k]], b = p.fish[l[act.k + 1]], q = Math.min(1, act.t / long), e = q * q;
    act.x = a.x + (b.x - a.x) * e; act.y = a.y + (b.y - a.y) * e; look[l[act.k + 1]].mouth = 1; look[b.i].flip = a.x < b.x ? -1 : 1;
    if (Math.random() < .5) bubble(act.x, act.y);
    if (q === 1) { left &= ~(1 << a.i); act.k++; act.t = 0; look[b.i].pop = .75; look[b.i].mouth = 0; gulp(act.k); buzz(10 + act.k * 4); shake = calm.matches ? 0 : act.k * .5; for (let k = 0; k < 7; k++) bubble(b.x, b.y, 1.600); words = { text: '+' + (act.k + 1), x: b.x, y: b.y - 9, at: clock, big: 0 }; act.x = b.x; act.y = b.y; if (act.k === n - 1) act.stage = 'full'; }
  } else if (act.stage === 'full') { if (act.t > .16) pull(); }
  else if (act.stage === 'pull') {
    const long = calm.matches ? .25 : .5, q = Math.min(1, act.t / long), tx = (boatX - ox) / s + ART.tip[0], ty = (sea - oy) / s - 7, e = q * q * (2.200 - 1.200 * q); act.a = Math.min(1, q * 3);
    act.x = act.x0 + (tx - act.x0) * e; act.y = act.y0 + (ty - act.y0) * e; if (Math.random() < .8) bubble(act.x, act.y + 4);
    if (q === 1) { left &= ~(1 << l[n - 1]); act.stage = 'fly'; act.t = 0; act.x0 = act.x; act.y0 = act.y; bend = 0; splash(.12 + n * .05); shake = calm.matches ? 0 : n * 1.100; buzz([15, 20, 10 + n * 8]);
      if (!calm.matches) for (let k = 0; k < 12 + n * 7; k++) bits.push({ kind: 'd', x: act.x + (Math.random() - .5) * 9, y: (sea - oy) / s, vx: (Math.random() - .5) * (24 + n * 8), vy: -18 - Math.random() * (22 + n * 7), r: .5 + Math.random() * .9, life: 1, fade: .8 }); }
  } else if (act.stage === 'fly') {
    const q = Math.min(1, act.t / (calm.matches ? .15 : .4)), tx = (boatX - ox) / s + 13, ty = (sea - oy) / s - 6; act.x = act.x0 + (tx - act.x0) * q; act.y = act.y0 + (ty - act.y0) * q - Math.sin(q * Math.PI) * 12; act.a = 1 + q * 5;
    if (q === 1) {
      dipV = 16 + n * 7; tone(130, 60, .2, .3); for (let k = 0; k < n; k++) pluckUp(k);
      if (!calm.matches && n > 1) act.sizes.forEach((z, k) => bits.push({ kind: 'f', size: z, x: act.x, y: act.y - 3, vx: (k - (n - 1) / 2) * 9, vy: -34 - Math.random() * 10, r: 2.200 + z * .35, life: 1, fade: 1.050, spin: (Math.random() - .5) * 10, a: 0 }));
      caught.push(...act.sizes); words = { text: n > 1 ? n + ' fish!' : '1 fish', x: 50, y: 13, at: clock, big: n }; act = null; turn++; after();
    }
  }
}
const pluckUp = k => tone(step(k) * 2, step(k) * 2, .35, .1, 'triangle', k * .055);
function after() {
  p.fish.forEach(f => { if (f.puffer && has(f.i)) look[f.i].pop = .3; });
  if (!left) {
    over = 'won'; if (!save.done.includes(lv)) save.done.push(lv); store(); [0, 2, 3, 5, 7].forEach((k, j) => tone(step(k), step(k), .7, .14, 'triangle', .25 + j * .1));
    const last = lv === LEVELS.length - 1; finish('Pond cleared!', hooks ? `${hooks} ${hooks > 1 ? 'hooks' : 'hook'} to spare` : 'With your very last hook', last ? 'See all ponds' : 'Next pond', () => last ? ponds() : load(lv + 1), false);
  } else if (!hooks) {
    const n = p.fish.filter(f => has(f.i)).length; over = 'lost'; tone(300, 150, .5, .16, 'triangle', .2);
    finish('Out of hooks', n > 1 ? `${n} fish got away` : 'One fish got away', 'Try again', () => load(lv), true);
  }
}
function finish(title, text, go, act, takeBack) { $('endTitle').textContent = title; $('endText').textContent = text; $('go').textContent = go; $('go').onclick = () => { wake(); act(); }; $('back').style.display = takeBack ? '' : 'none'; const at = lv; setTimeout(() => { if (over && at === lv) document.body.classList.add('end'); }, calm.matches ? 100 : 750); }

/* ---------- Drawing ---------- */
const put = (x, y, k, d, a = 0) => { g.save(); g.translate(x, y); if (a) g.rotate(a); g.scale(k, k); d(); g.restore(); };
const label = (t, x, y, size, color) => { g.font = `700 ${size}px 'Trebuchet MS', 'Segoe UI', sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = size * .24; g.lineJoin = 'round'; g.strokeStyle = 'rgba(8,20,34,.85)'; g.strokeText(t, x, y); g.fillStyle = color; g.fillText(t, x, y); };
let last = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.04, (now - last) / 1000 || 0); last = now; clock += dt; const t = calm.matches ? 0 : clock, quick = 1 - Math.exp(-dt * 14);
  run(dt); linger(dt);
  dipV += (-dip * 160 - dipV * 9) * dt; dip += dipV * dt; shake *= Math.exp(-dt * 9);
  g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(back, 0, 0); g.setTransform(dpr, 0, 0, dpr, Math.sin(clock * 71) * shake * dpr, Math.cos(clock * 83) * shake * dpr);
  const open = ptr ? options() : [], tail = line[line.length - 1];

  // Surface, boat and hooks
  g.strokeStyle = 'rgba(176,232,250,.75)'; g.lineWidth = Math.max(2, s * .7); g.beginPath(); for (let x = -10; x <= W + 10; x += 8) g.lineTo(x, sea + Math.sin(x * .03 + t * 1.500) * s * .55); g.stroke();
  const by = sea + Math.sin(t * 1.300) * s * .5 + dip * s * .12; put(boatX, by, s, () => ART.boat(g, caught, bend, over === 'won' || act && act.stage === 'fly' ? 1 : over === 'lost' ? -1 : 0), Math.sin(t * 1.100) * .02);
  for (let k = 0; k < L.hooks; k++) put(Math.max(20, ox + 5 * s) + 13 + k * 28, sea - 7 * s, 1.250, () => ART.hook(g, k < hooks));

  // The shark, where it goes, and where it will be after this cast
  if (sharkAt) {
    const q = p.shark(turn), nx = p.shark(turn + 1); if (Math.abs(q.x - sharkAt.x) > 1) sharkFlip = q.x > sharkAt.x ? 1 : -1; else if (Math.abs(nx.x - q.x) > 1 && Math.abs(sharkAt.x - q.x) < .5) sharkFlip = nx.x > q.x ? 1 : -1;
    sharkAt.x += (q.x - sharkAt.x) * quick * .3; sharkAt.y += (q.y - sharkAt.y) * quick * .3;
    g.setLineDash([2, 9]); g.lineCap = 'round'; g.lineWidth = 3; g.strokeStyle = 'rgba(214,232,244,.4)'; g.beginPath(); p.route.forEach(r => g.lineTo(X(r.x), Y(r.y))); g.stroke(); g.setLineDash([]);
    g.globalAlpha = .24; put(X(nx.x), Y(nx.y), s, () => ART.shark(g, nx.x > q.x ? 1 : -1, 0)); g.globalAlpha = 1;
  }

  // The line
  const pts = act && act.stage === 'eat' ? act.l.slice(act.k).map((i, k) => k ? p.fish[i] : act) : line.map(i => p.fish[i]);
  if (pts.length) {
    const path = () => { g.beginPath(); pts.forEach(q => g.lineTo(X(q.x), Y(q.y))); };
    g.lineCap = g.lineJoin = 'round'; path(); g.lineWidth = 11; g.strokeStyle = 'rgba(255,226,150,.22)'; g.stroke(); path(); g.lineWidth = 4.500; g.strokeStyle = '#fff3d0'; g.stroke();
    if (ptr) { const f = p.fish[tail], no = ptr.bad >= 0 && note; g.setLineDash([3, 10]); g.beginPath(); g.moveTo(X(f.x), Y(f.y)); no ? g.lineTo(X(p.fish[ptr.bad].x), Y(p.fish[ptr.bad].y)) : g.lineTo(ptr.x, ptr.y); g.lineWidth = 4; g.strokeStyle = no ? '#ff7d6e' : 'rgba(255,243,208,.8)'; g.stroke(); g.setLineDash([]); }
  }

  // Fish, small ones on top
  for (const f of [...p.fish].sort((a, b) => sizeNow(b) - sizeNow(a))) {
    const v = look[f.i], z = act && act.l.includes(f.i) ? act.sizes[act.l.indexOf(f.i)] : sizeNow(f), can = open.includes(f.i), on = line.includes(f.i), moving = act && act.l[act.stage === 'eat' ? act.k : act.l.length - 1] === f.i;
    v.size += (SIM.LONG[z] - v.size) * quick; v.pop *= Math.exp(-dt * 7); v.shake *= Math.exp(-dt * 6); v.mouth += ((can ? .75 + .25 * Math.sin(t * 9) : act && act.stage === 'eat' && act.l[act.k + 1] === f.i ? 1 : 0) - v.mouth) * quick; v.dim += ((ptr && !can && !on ? .42 : 1) - v.dim) * quick;
    if (!has(f.i) && !(moving && act.stage === 'fly')) continue;
    let x = X(f.x), y = Y(f.y) + Math.sin(t * 1.200 + f.i * 1.900) * s * .5, a = 0, flip = v.flip, k = v.size * s * (1 + v.pop * .5);
    if (moving && act.stage !== 'full') { x = X(act.x); y = Y(act.y); if (act.stage === 'eat') flip = p.fish[act.l[act.k + 1]].x > f.x ? 1 : -1; else { flip = 1; a = -Math.PI / 2 * Math.min(1, act.a) + (act.stage === 'fly' ? act.a - 1 : Math.sin(act.t * 40) * .12); k *= act.stage === 'fly' ? 1 - .5 * Math.min(1, act.t / .4) : 1; } }
    x += Math.sin(clock * 50) * v.shake * 4; const fat = moving && act.stage !== 'eat' ? 1 + act.l.length * .035 : 1;
    if (moving && act.stage === 'pull') { g.strokeStyle = '#fff3d0'; g.lineWidth = 3; g.beginPath(); g.moveTo(boatX + ART.tip[0] * s, by + (ART.tip[1] + bend * 5) * s); g.lineTo(x, y); g.stroke(); }
    if (can) { g.strokeStyle = `rgba(255,232,150,${.65 + .3 * Math.sin(t * 7)})`; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y, k * 1.180 + 5, k * .82 + 5, 0, 0, TAU); g.stroke(); }
    if (single === f.i) { g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y, k * 1.180 + 5, k * .82 + 5, 0, 0, TAU); g.stroke(); }
    let gaze = [Math.cos(t * .4 + f.i), Math.sin(t * .3 + f.i) * .6]; if (ptr) { const d = Math.hypot(ptr.x - x, ptr.y - y) || 1; gaze = [(ptr.x - x) / d, (ptr.y - y) / d]; if (can) v.flip = ptr.x > x + 4 ? 1 : ptr.x < x - 4 ? -1 : v.flip; }
    g.globalAlpha = v.dim; g.save(); g.translate(x, y); g.rotate(a); g.scale(k * fat, k * (2 * fat - 1) * (1 + v.pop * .18)); ART.fish(g, z, { flip, mouth: v.mouth, look: gaze, puffer: f.puffer, tail: Math.sin(t * (moving ? 30 : 4) + f.i) * .09, number: !a }); g.restore();
    if (f.puffer && !moving && !act) { const o = p.size(f, turn + 1), ny = y + k * .62 + 9; g.fillStyle = 'rgba(8,20,34,.8)'; g.beginPath(); g.roundRect(x - 17, ny - 8, 34, 17, 8.500); g.fill(); g.fillStyle = '#9ff0f2'; g.font = "700 13px 'Trebuchet MS', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('→ ' + o, x, ny + 1); }
    g.globalAlpha = 1;
  }
  if (sharkAt) put(X(sharkAt.x), Y(sharkAt.y) + Math.sin(t) * s * .4, s, () => ART.shark(g, sharkFlip, t));

  // Bubbles, drops and fish tumbling into the boat
  bits = bits.filter(q => (q.life -= dt * q.fade) > 0);
  for (const q of bits) {
    q.x += q.vx * dt; q.y += q.vy * dt; if (q.kind !== 'b') q.vy += (q.kind === 'f' ? 75 : 95) * dt; g.globalAlpha = Math.min(1, q.life * 2);
    if (q.kind === 'f') { q.a += q.spin * dt; put(X(q.x), Y(q.y), q.r * s, () => ART.fish(g, q.size, { number: false }), q.a); }
    else { g.beginPath(); g.arc(X(q.x), Y(q.y), q.r * s, 0, TAU); if (q.kind === 'b') { g.strokeStyle = 'rgba(200,240,255,.75)'; g.lineWidth = 1.500; g.stroke(); } else { g.fillStyle = '#bfeaf8'; g.fill(); } } g.globalAlpha = 1;
  }
  if (words && clock - words.at < 1) { const q = clock - words.at; g.globalAlpha = Math.min(1, (1 - q) * 3); label(words.text, X(words.x), Y(words.y) - q * 16, (words.big ? 22 + words.big * 4 : 24) * (1 + .5 * Math.exp(-q * 14)), '#ffe08a'); g.globalAlpha = 1; }
  if (note && clock - note.at < (single >= 0 ? 99 : 1.600)) { const f = p.fish[note.i]; g.font = "700 15px 'Trebuchet MS', sans-serif"; const w = g.measureText(note.text).width + 24, x = Math.max(w / 2 + 8, Math.min(W - w / 2 - 8, X(f.x))), y = Y(f.y) - SIM.LONG[sizeNow(f)] * s * .8 - 28; g.fillStyle = '#f4efe2'; g.beginPath(); g.roundRect(x - w / 2, y - 15, w, 30, 15); g.fill(); g.fillStyle = '#1a2a3a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(note.text, x, y + 1); }

  // Show how on the first pond, until the player touches it
  if (lv === 0 && !touched && left === p.all) {
    const way = [6, 4, 2, 0].map(i => p.fish[i]), q = (clock * .42) % 1.350, u = Math.min(.999, q) * (way.length - 1), k = u | 0, e = u - k, x = X(way[k].x + (way[k + 1].x - way[k].x) * e), y = Y(way[k].y + (way[k + 1].y - way[k].y) * e);
    g.globalAlpha = q > 1.150 ? (1.350 - q) * 5 : 1; g.setLineDash([3, 10]); g.lineWidth = 4; g.strokeStyle = '#fff3d0'; g.lineCap = 'round'; g.beginPath(); for (let j = 0; j <= k; j++) g.lineTo(X(way[j].x), Y(way[j].y)); g.lineTo(x, y); g.stroke(); g.setLineDash([]);
    g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(x, y, 22, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 11, 0, TAU); g.fill(); g.globalAlpha = 1;
  }
}

/* ---------- Buttons ---------- */
$('undo').onclick = () => { wake(); undo(); }; $('back').onclick = () => { wake(); undo(); }; $('reset').onclick = () => { wake(); if (!act) load(lv); };
function soundButton() { $('sound').setAttribute('aria-label', save.mute ? 'Turn sound on' : 'Turn sound off'); $('sound').innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/>' + (save.mute ? '<path d="m16 9.500 5 5m0-5-5 5"/>' : '<path d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>') + '</svg>'; }
$('sound').onclick = () => { save.mute = !save.mute; store(); soundButton(); wake(); pluck(4); };
function ponds() {
  $('list').replaceChildren(...LEVELS.map((q, n) => { const e = document.createElement('button'), done = save.done.includes(n); e.append(`${n + 1}. ${q.name}`); if (done) e.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" aria-label="cleared"><path d="m5 13 4.500 4.500L19 7"/></svg>'); if (n === lv) e.setAttribute('aria-current', 'true'); e.onclick = () => { $('ponds').close(); load(n); }; return e; }));
  $('ponds').showModal(); $('list').children[lv].focus();
}
$('menu').onclick = ponds; $('close').onclick = () => $('ponds').close(); $('ponds').onclick = e => { if (e.target === $('ponds')) $('ponds').close(); };
addEventListener('keydown', e => { if ($('ponds').open || e.altKey || e.metaKey) return; if (e.key.toLowerCase() === 'z') undo(); else if (e.key.toLowerCase() === 'r' && !e.ctrlKey && !act) load(lv); });
addEventListener('resize', layout);
soundButton(); load(Math.max(0, Math.min(LEVELS.length - 1, save.lv | 0))); requestAnimationFrame(frame);
