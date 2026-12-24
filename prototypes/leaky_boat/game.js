/* Leaky Boat: dragging, drawing, sound and saving. The rules are in sim.js, the boats in levels.js. */
const $ = id => document.getElementById(id), canvas = $('c'), g = canvas.getContext('2d'), TAU = Math.PI * 2;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let save = { lv: 0, done: [], mute: false };
try { save = { ...save, ...JSON.parse(localStorage.getItem('leaky_boat')) }; } catch (e) { /* start fresh */ }
const store = () => { try { localStorage.setItem('leaky_boat', JSON.stringify(save)); } catch (e) { /* private window: play without saving */ } };

/* ---------- Sound ---------- */
let audio, hiss;
function wake() {
  if (save.mute) return;
  if (!audio) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    audio = new AC(); hiss = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
    const d = hiss.getChannelData(0); for (let k = 0; k < d.length; k++) d[k] = Math.random() * 2 - 1;
  }
  if (audio.state === 'suspended') audio.resume();
}
function tone(f, at = 0, long = .2, vol = .15, to = f, type = 'triangle') {
  if (save.mute || !audio) return;
  const t = audio.currentTime + at, o = audio.createOscillator(), v = audio.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + long);
  v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.0001, t + long); o.connect(v); v.connect(audio.destination); o.start(t); o.stop(t + long);
}
function noise(f, at = 0, long = .3, vol = .15, to = f) {
  if (save.mute || !audio) return;
  const t = audio.currentTime + at, n = audio.createBufferSource(), q = audio.createBiquadFilter(), v = audio.createGain();
  n.buffer = hiss; q.type = 'bandpass'; q.frequency.setValueAtTime(f, t); q.frequency.exponentialRampToValueAtTime(to, t + long);
  v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.0001, t + long); n.connect(q); q.connect(v); v.connect(audio.destination); n.start(t, 0, long); n.stop(t + long);
}
const buzz = ms => { if (!save.mute && navigator.vibrate && navigator.userActivation?.hasBeenActive) navigator.vibrate(ms); };

/* ---------- State ---------- */
let lv, L, S, past, drag = null, shown = 0, ended = 0, drops = {}, snap = null, shake = 0, bits = [];
let W, H, dpr, s, ox, oy, tray, stars;
function load(n) {
  lv = n; L = LEVELS[n]; S = SIM.start(L); past = []; drag = null; shown = 0; ended = 0; drops = {}; snap = null; bits = [];
  document.body.classList.remove('over'); $('name').textContent = L.name; $('tip').textContent = L.tip;
  save.lv = n; store(); layout(); buttons();
}
function buttons() { $('undo').disabled = $('reset').disabled = !past.length; }
function put(slot, r, c) {
  const out = SIM.play(S, slot, r, c); if (!out) return false;
  past.push(S); const id = S.count; S = out.s; drops[id] = performance.now();
  tone(190, 0, .1, .3, 90); noise(900, 0, .07, .25); tone(210, .1, .09, .2, 100); buzz(12);
  if (S.state === 'won') { finish(true); return true; }
  noise(500, .16, .35, Math.min(.2, .03 + out.news.added * .01), 1400);
  if (S.state === 'lost') { finish(false); return true; }
  if (out.news.opened.length) { noise(2400, .3, .25, .3, 300); tone(320, .3, .2, .12, 70, 'sawtooth'); shake = .5; buzz([20, 40, 20]); burst(out.news.opened, '#d9a25f'); }
  if (out.news.bite !== null) { snap = { i: out.news.bite, t: performance.now(), hit: out.news.bitten.length }; tone(150, .3, .12, .35, 50, 'square'); if (snap.hit) { noise(1600, .33, .2, .35, 300); shake = 1; buzz([30, 30, 50]); burst(out.news.bitten, '#e8c07d'); } }
  buttons(); return true;
}
function burst(list, color) { if (calm.matches) return; for (const i of list) for (let k = 0; k < 5; k++) { const [x, y] = mid(i); bits.push({ x, y, vx: (Math.random() - .5) * 240, vy: -80 - Math.random() * 190, a: Math.random() * 6, life: 1, color }); } }
function finish(won) {
  ended = performance.now(); buttons();
  if (won) { if (!save.done.includes(lv)) save.done.push(lv); [523, 659, 784, 1047].forEach((f, k) => tone(f, .15 + k * .11, .5, .16)); }
  else { [330, 262, 196, 131].forEach((f, k) => tone(f, .2 + k * .16, .35, .16, f * .85)); noise(300, .5, 1, .25, 120); buzz([60, 60, 120]); }
  const last = lv === LEVELS.length - 1, spare = Math.round((1 - S.water / L.room) * 100);
  if (won) { save.lv = last ? 0 : lv + 1; store(); }
  $('endTitle').textContent = won ? 'Safe and dry!' : 'The boat sank'; $('endText').textContent = won ? (S.water ? `You kept ${spare}% of the boat dry.` : 'Not a drop got in.') : 'Look for the leak that hurts most.';
  $('next').textContent = won ? (last ? 'See all boats' : 'Next boat') : 'Try again';
  $('next').onclick = () => { wake(); if (won && last) openBoats(); else load(won ? lv + 1 : lv); };
  const mine = ended; setTimeout(() => { if (ended === mine) document.body.classList.add('over'); }, calm.matches ? 200 : won ? 900 : 1500);
}

/* ---------- Layout ---------- */
function layout() {
  W = innerWidth; H = innerHeight; dpr = Math.min(2, devicePixelRatio || 1); canvas.width = W * dpr; canvas.height = H * dpr;
  const top = $('top').getBoundingClientRect().bottom + 48, foot = $('foot').getBoundingClientRect().top - 8, wide = Math.min(W, 560);
  s = Math.floor(Math.min((wide - 44) / S.w, (foot - top - 40) / (S.h + 2.55), 74)); ox = Math.round((W - s * S.w) / 2);
  const th = s * 2.05, spare = foot - top - 40 - s * S.h - th; oy = Math.round(top + spare * .35);
  tray = { x: (W - wide) / 2 + 10, y: Math.min(foot - th, oy + s * S.h + 40 + spare * .3), w: wide - 20, h: th };
  stars = Array.from({ length: 40 }, (_, k) => [(k * 97.3) % W, (k * 53.7) % (oy + s * 2), .5 + k % 3 * .5]);
}
const mid = i => [ox + (i % S.w + .5) * s, oy + ((i / S.w | 0) + .5) * s];
const small = () => Math.min(s * .56, tray.w / 4 / 3.5);
const slotAt = k => { const w = (tray.w - 8) / 4; return [tray.x + 4 + w * (k + .5), tray.y + tray.h / 2 - 4, w]; };
const size = shape => { const q = SIM.cells(shape); return [1 + Math.max(...q.map(v => v[1])), 1 + Math.max(...q.map(v => v[0]))]; };

/* ---------- Dragging ---------- */
function aim() {                                                          // where the patch would go: the nearest place that works, if one is close
  const shape = SIM.shapeIn(S, drag.slot), [w, h] = size(shape), fx = (drag.x - ox) / s - w / 2, fy = (drag.y - drag.up - oy) / s - h / 2;
  drag.spot = null; let best = .85;
  for (let r = Math.floor(fy) - 1; r <= fy + 2; r++) for (let c = Math.floor(fx) - 1; c <= fx + 2; c++) {
    const d = Math.hypot(fx - c, fy - r); if (d < best) { const at = SIM.spot(S, drag.slot, r, c); if (at) { best = d; drag.spot = { r, c, at }; } }
  }
}
canvas.addEventListener('pointerdown', e => {
  wake(); if (S.state !== 'play' || drag || e.button) return;
  for (let k = 0; k < 4; k++) {
    const [x, y, w] = slotAt(k); if (!SIM.shapeIn(S, k) || Math.abs(e.clientX - x) > w / 2 || Math.abs(e.clientY - y) > tray.h / 2 + 6) continue;
    const [, h] = size(SIM.shapeIn(S, k));
    drag = { slot: k, id: e.pointerId, x: e.clientX, y: e.clientY, up: e.pointerType === 'mouse' ? 0 : s * (h / 2 + .55), spot: null }; tone(420, 0, .06, .08); buzz(5);
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ }
    return;
  }
});
canvas.addEventListener('pointermove', e => { if (drag && e.pointerId === drag.id) { drag.x = e.clientX; drag.y = e.clientY; aim(); } });
canvas.addEventListener('pointerup', e => { if (!drag || e.pointerId !== drag.id) return; drag.x = e.clientX; drag.y = e.clientY; aim(); const d = drag; drag = null; if (d.spot) put(d.slot, d.spot.r, d.spot.c); });
canvas.addEventListener('pointercancel', () => { drag = null; });

function undo() { if (S.state !== 'play' || !past.length) return; S = past.pop(); snap = null; tone(300, 0, .1, .1, 200); buttons(); }
$('undo').onclick = () => { wake(); undo(); };
$('reset').onclick = () => { wake(); load(lv); };
function soundButton() { $('sound').setAttribute('aria-label', save.mute ? 'Turn sound on' : 'Turn sound off'); $('sound').innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/>' + (save.mute ? '<path d="m16 9.500 5 5m0-5-5 5"/>' : '<path d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>') + '</svg>'; }
$('sound').onclick = () => { save.mute = !save.mute; store(); soundButton(); if (!save.mute) { wake(); tone(520); } };
function openBoats() {
  $('list').replaceChildren(...LEVELS.map((l, n) => { const e = document.createElement('button'), done = document.createElement('small'); done.textContent = save.done.includes(n) ? 'Saved' : ''; e.append(`${n + 1}. ${l.name}`, done); if (n === lv) e.setAttribute('aria-current', 'true'); e.onclick = () => { $('boats').close(); load(n); }; return e; }));
  $('boats').showModal(); $('list').children[lv].focus();
}
$('menu').onclick = openBoats; $('close').onclick = () => $('boats').close();
addEventListener('keydown', e => { if ($('boats').open) return; if (e.key === 'z') undo(); else if (e.key === 'r' && !e.ctrlKey && !e.metaKey) load(lv); });
addEventListener('resize', layout);

/* ---------- Drawing ---------- */
const box = (x, y, w, h, r, fill) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = fill; g.fill(); };
const text = (t, x, y, px, fill, align = 'center') => { g.font = `700 ${px}px 'Trebuchet MS', system-ui, sans-serif`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = fill; g.fillText(t, x, y); };
function plank(at, q, cork, glow) {                                       // at: squares as [x, y] corners, q: their size
  const has = new Set(at.map(p => p.map(Math.round).join()));
  if (cork) { const [x, y] = at[0]; g.beginPath(); g.arc(x + q / 2, y + q / 2, q * .4, 0, TAU); g.fillStyle = '#b98a5e'; g.fill(); g.lineWidth = q * .06; g.strokeStyle = '#7c5535'; g.stroke(); g.fillStyle = '#8d6541'; for (const [a, b] of [[-.14, -.1], [.12, .06], [-.04, .18], [.1, -.18]]) { g.beginPath(); g.arc(x + q * (.5 + a), y + q * (.5 + b), q * .04, 0, TAU); g.fill(); } return; }
  for (const [dy, col] of [[q * .07, '#6d4524'], [0, glow || '#e2b472']]) for (const [x, y] of at) {
    const right = has.has([x + q, y].map(Math.round).join()), down = has.has([x, y + q].map(Math.round).join());
    box(x + 1.5, y + 1.5 + dy, q - 3 + (right ? 4 : 0), q - 3 + (down ? 4 : 0), q * .1, col);
  }
  g.strokeStyle = '#c08e4d'; g.lineWidth = Math.max(1, q * .03);
  for (const [x, y] of at) { g.beginPath(); g.moveTo(x + q * .15, y + q * .36); g.lineTo(x + q * .85, y + q * .36); g.moveTo(x + q * .2, y + q * .68); g.lineTo(x + q * .75, y + q * .68); g.stroke(); g.fillStyle = '#5a3a1c'; g.beginPath(); g.arc(x + q * .5, y + q * .52, q * .07, 0, TAU); g.fill(); }
}
function hole(x, y, q, fast, t, i) {
  box(x + q * .06, y + q * .06, q * .88, q * .88, q * .16, fast ? '#ff6b57' : '#5b3719'); box(x + q * .13, y + q * .13, q * .74, q * .74, q * .12, '#0d2a40');
  const n = fast ? 3 : 1, len = q * (fast ? .95 : .62);
  g.lineCap = 'round';
  for (let k = 0; k < n; k++) { const px = x + q * (.5 + (k - (n - 1) / 2) * .22), sway = Math.sin(t * 7 + i + k * 2) * q * .04; g.strokeStyle = fast ? '#d5f3ff' : '#8fd6f5'; g.lineWidth = q * (fast ? .13 : .11); g.beginPath(); g.moveTo(px, y + q * .4); g.quadraticCurveTo(px + sway, y + q * .7, px + sway * 1.5, y + q * .4 + len * (.86 + .14 * Math.sin(t * 9 + i * 3 + k))); g.stroke(); }
}
function jaws(x, y, q, gape) {
  for (const f of [-1, 1]) { g.save(); g.translate(x, y); g.scale(1, f); g.translate(0, -gape * q * .42); g.beginPath(); g.moveTo(-q * .48, 0); for (let k = 0; k < 4; k++) { g.lineTo(q * (-.36 + k * .24), q * .2); g.lineTo(q * (-.24 + k * .24), 0); } g.quadraticCurveTo(q * .46, -q * .3, 0, -q * .32); g.quadraticCurveTo(-q * .46, -q * .3, -q * .48, 0); g.fillStyle = '#54b35f'; g.fill(); g.lineWidth = q * .05; g.strokeStyle = '#17351f'; g.stroke(); g.restore(); }
}
function cat(x, y, q, mood, t) {
  g.save(); g.translate(x, y); g.scale(q, q); g.rotate(mood === 2 ? Math.sin(t * 12) * .05 : 0); g.fillStyle = '#f0a33e';
  g.beginPath(); g.roundRect(-.3, -.12, .6, .5, .2); g.fill(); g.beginPath(); g.moveTo(-.33, -.2); g.lineTo(-.3, -.68); g.lineTo(-.08, -.48); g.lineTo(.08, -.48); g.lineTo(.3, -.68); g.lineTo(.33, -.2); g.fill(); g.beginPath(); g.arc(0, -.2, .34, 0, TAU); g.fill();
  g.fillStyle = '#2b1b17'; const e = mood === 2 ? .075 : .05; for (const k of [-.13, .13]) { g.beginPath(); g.arc(k, -.23, e, 0, TAU); g.fill(); }
  g.strokeStyle = '#2b1b17'; g.lineWidth = .05; g.lineCap = 'round'; g.beginPath(); if (mood === 0) g.arc(0, -.14, .1, .3, 2.84); else if (mood === 1) { g.moveTo(-.08, -.05); g.lineTo(.08, -.05); } else g.arc(0, .02, .09, 3.5, 5.9); g.stroke(); g.restore();
}

let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000 || 0), t = calm.matches ? 0 : now / 1000; last = now;
  shown += (S.water - shown) * (calm.matches ? 1 : 1 - Math.exp(-dt * 6)); shake = Math.max(0, shake - dt * 2.5);
  const lost = S.state === 'lost', sink = lost && !calm.matches ? Math.max(0, (now - ended - 350) / 1000) ** 2 * H * .35 : 0, bw = s * S.w, bh = s * S.h, full = Math.min(1, shown / L.room);
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#0b1a26'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#cfe3ee'; for (const [x, y, r] of stars) { g.globalAlpha = .35; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } g.globalAlpha = 1;
  const wave = (y, col, k) => { g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 20; x += 20) g.lineTo(x, y + Math.sin(x * .025 + t * k) * 4); g.lineTo(W, H); g.fillStyle = col; g.fill(); };
  const sea = oy + bh * (.62 - .56 * full); wave(sea - 8, '#15405a', 1.1); wave(sea, '#123650', -.8);

  g.save(); g.translate(calm.matches ? 0 : Math.sin(now / 18) * shake * 5, sink + (calm.matches || lost ? 0 : Math.sin(t * 1.2) * 1.5));
  const danger = full > .7 ? 2 : full > .4 ? 1 : 0; cat(ox + bw - s * .5, oy - 12 - s * .14, s * .95, S.state === 'won' ? 0 : lost ? 2 : danger, t);
  const rad = [10, 10, s * 1.15, s * 1.15];
  box(ox - 14, oy - 14, bw + 28, bh + 26, rad.map(v => v + 8), '#5f3a1c'); box(ox - 4, oy - 4, bw + 8, bh + 8, rad, '#93602f');
  g.save(); g.beginPath(); g.roundRect(ox - 4, oy - 4, bw + 8, bh + 8, rad); g.clip();
  g.fillStyle = '#7f5128'; for (let r = 1; r < S.h; r++) g.fillRect(ox - 4, oy + r * s - 1.5, bw + 8, 3);
  for (let r = 0; r < S.h; r++) for (let c = r % 2 ? 2 : 3; c < S.w; c += 4) g.fillRect(ox + c * s - 1, oy + r * s, 2, s);

  S.leak.forEach((n, i) => {                                              // cracks
    if (!S.crack[i] || S.patch[i] >= 0) return;
    const [x, y] = mid(i), k = S.crack[i], hot = k <= 2;
    g.strokeStyle = hot ? '#ff8d6b' : '#3d2410'; g.lineWidth = s * .06; g.lineJoin = 'round'; g.beginPath(); g.moveTo(x - s * .4, y - s * .3); g.lineTo(x - s * .16, y - s * .14); g.lineTo(x - s * .24, y + s * .12); g.lineTo(x + s * .1, y + s * .2); g.lineTo(x + s * .38, y + s * .4); g.moveTo(x - s * .16, y - s * .14); g.lineTo(x + s * .16, y - s * .24); g.lineTo(x + s * .36, y - s * .12); g.stroke();
    g.beginPath(); g.arc(x, y, s * .22, 0, TAU); g.fillStyle = hot ? '#d8412f' : '#3d2410'; g.fill(); text(k, x, y + 1, s * .3, '#fff');
  });
  S.leak.forEach((n, i) => { if (SIM.open(S, i)) { const [x, y] = mid(i); hole(x - s / 2, y - s / 2, s, n > 1, t, i); } });
  const groups = {}; S.patch.forEach((id, i) => { if (id >= 0) (groups[id] = groups[id] || []).push(i); });
  for (const id in groups) {
    const age = calm.matches ? 1 : Math.min(1, (now - (drops[id] || 0)) / 160), k = 1 + (1 - age) * .3, at = groups[id].map(i => mid(i)), cx = at.reduce((a, p) => a + p[0], 0) / at.length, cy = at.reduce((a, p) => a + p[1], 0) / at.length;
    g.save(); g.translate(cx, cy); g.scale(k, k); g.translate(-cx, -cy); plank(at.map(p => [p[0] - s / 2, p[1] - s / 2]), s, at.length === 1); g.restore();
  }

  // Water inside, and where it will be after the next move
  const level = w => oy + bh + 4 - (bh + 4) * Math.min(1, w / L.room);
  const after = drag && drag.spot ? SIM.play(S, drag.slot, drag.spot.r, drag.spot.c) : null, coming = after ? after.news.added : SIM.flow(S);
  const fill = (y, col) => { g.beginPath(); g.moveTo(ox - 4, oy + bh + 8); for (let x = ox - 4; x <= ox + bw + 24; x += 16) g.lineTo(x, y + Math.sin(x * .05 + t * 2.4) * 2.5); g.lineTo(ox + bw + 24, oy + bh + 8); g.fillStyle = col; g.fill(); };
  if (shown > .1) { fill(level(shown), 'rgba(52,152,205,.42)'); g.beginPath(); for (let x = ox - 4; x <= ox + bw + 20; x += 16) g.lineTo(x, level(shown) + Math.sin(x * .05 + t * 2.4) * 2.5); g.lineWidth = 3; g.strokeStyle = '#bdeaff'; g.stroke(); }
  g.restore();
  if (S.state === 'play' && coming) {
    const y = Math.max(oy + 2, level(S.water + coming)), bad = S.water + coming >= L.room; g.setLineDash([7, 6]); g.lineWidth = 3; g.strokeStyle = bad ? '#ff6b57' : '#eafaff'; g.beginPath(); g.moveTo(ox, y); g.lineTo(ox + bw, y); g.stroke(); g.setLineDash([]);
  }

  // The crocodile: its shadow shows where it bites next
  const bite = SIM.nextBite(S);
  if (bite && S.state === 'play') { const [x, y] = mid(bite.r * S.w + bite.c), n = bite.at - S.turn, pulse = n === 1 ? .5 + .5 * Math.sin(now / 110) : 0; g.globalAlpha = .92; g.beginPath(); g.roundRect(x - s * .5, y - s * .5, s, s, s * .14); g.lineWidth = 4; g.strokeStyle = n === 1 ? `rgba(255,107,87,${.5 + .5 * pulse})` : '#7ddc88'; g.stroke(); jaws(x, y, s * .8, 1.05); g.globalAlpha = 1; g.beginPath(); g.arc(x, y, s * .23, 0, TAU); g.fillStyle = '#17351f'; g.fill(); text(n, x, y + 1, s * .32, '#fff'); }
  if (snap) { const a = (now - snap.t) / 1000; if (a > .8) snap = null; else { const [x, y] = mid(snap.i); jaws(x, y, s * 1.7, a < .22 ? 1.2 - a * 5 : .1); } }
  if (drag && drag.spot) { g.globalAlpha = .85; plank(drag.spot.at.map(i => mid(i).map(v => v - s / 2)), s, drag.slot === 3, '#9fdc8f'); g.globalAlpha = 1; }
  g.restore();
  bits = bits.filter(p => (p.life -= dt * 1.3) > 0); for (const p of bits) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 620 * dt; g.save(); g.translate(p.x, p.y); g.rotate(p.a + p.life * 6); g.globalAlpha = p.life; g.fillStyle = p.color; g.fillRect(-5, -3, 10, 6); g.restore(); }

  // Counter above the boat
  if (S.state === 'play') {
    const win = after && after.s.state === 'won', left = win ? 99 : after ? (after.s.state === 'lost' ? 0 : 1 + SIM.floats(after.s)) : SIM.floats(S);
    const msg = win ? 'All dry!' : left <= 0 ? 'Sinks now!' : left === 1 ? 'Sinks next move!' : `Sinks in ${left} moves`, y = oy - 38, col = win ? '#9fdc8f' : left <= 2 ? '#ff8d7a' : '#eef3ee';
    text(msg, ox - 8, y, 19, col, 'left');
    const m = win ? '' : `+${coming}`; if (m) { g.font = "700 19px 'Trebuchet MS', system-ui, sans-serif"; const x = ox + bw - s * 1.35; g.beginPath(); g.moveTo(x - g.measureText(m).width - 14, y - 9); g.quadraticCurveTo(x - g.measureText(m).width - 5, y + 4, x - g.measureText(m).width - 14, y + 7); g.quadraticCurveTo(x - g.measureText(m).width - 23, y + 4, x - g.measureText(m).width - 14, y - 9); g.fillStyle = '#7fd0f5'; g.fill(); text(m, x, y, 19, after && coming < SIM.flow(S) ? '#9fdc8f' : '#bdeaff', 'right'); }
  }

  // Tray
  box(tray.x, tray.y, tray.w, tray.h, 20, '#0a1a27e0'); const q = small();
  for (let k = 0; k < 4; k++) {
    const shape = SIM.shapeIn(S, k), [x, y] = slotAt(k);
    if (k === 3) { g.fillStyle = '#1e3a4e'; g.fillRect(x - (tray.w - 8) / 8 - 1, tray.y + 16, 2, tray.h - 32); }
    if (!shape || drag && drag.slot === k) continue;
    const [w, h] = size(shape); plank(SIM.cells(shape).map(([r, c]) => [x - w * q / 2 + c * q, y - h * q / 2 + r * q]), q, k === 3);
    if (k === 3) text('Corks', x, tray.y + tray.h - 15, 13, '#a5bac6');
  }
  const more = Math.max(0, L.patches.length - S.dealt); if (S.state === 'play') text(more ? `${more} more patch${more > 1 ? 'es' : ''} coming` : S.tray.some(Boolean) ? 'Last patches' : 'Only corks left', tray.x + (tray.w - 8) * 3 / 8, tray.y + tray.h - 15, 13, '#7f97a5');
  if (drag) { const shape = SIM.shapeIn(S, drag.slot), [w, h] = size(shape), z = drag.spot ? .55 : 1; g.globalAlpha = z; plank(SIM.cells(shape).map(([r, c]) => [drag.x - w * s / 2 + c * s, drag.y - drag.up - h * s / 2 + r * s]), s, drag.slot === 3); g.globalAlpha = 1; }
}

soundButton();
load(Math.min(LEVELS.length - 1, Math.max(0, save.lv | 0)));
requestAnimationFrame(frame);
