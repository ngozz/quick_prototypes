/* Inkfold: dragging, folding, sound and saving. The rules are in sim.js, the blots in levels.js, the painting in art.js. */
const $ = id => document.getElementById(id), canvas = $('c'), ctx = canvas.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const R2 = Math.SQRT1_2, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const Title = s => s[0].toUpperCase() + s.slice(1);

/* ---------- Saving ---------- */
// Solved blots are saved by what they look like, so moving a level around never marks the wrong one.
// The first version saved numbers instead: OLD is the order it had
const OLD = ['a butterfly', 'a crown', 'a cooking pot', 'a rainbow', 'a rocket', 'a robot', 'an umbrella', 'a leaping frog', 'a cat', 'an hourglass'];
const place = seen => LEVELS.findIndex(q => q.seen === seen), solved = n => save.done.includes(LEVELS[n].seen);
let save = { v: 2, at: '', done: [], mute: false, path: [] };
try {
  const old = JSON.parse(localStorage.getItem('inkfold')) || {}, done = Array.isArray(old.done) ? old.done : [];
  save.mute = !!old.mute; save.done = [...new Set(old.v === 2 ? done : done.map(n => OLD[n]))].filter(q => place(q) >= 0);
  if (old.v === 2) { save.at = String(old.at); if (Array.isArray(old.path)) save.path = old.path; }
} catch (e) { /* start fresh */ }
const store = () => { try { localStorage.setItem('inkfold', JSON.stringify(save)); } catch (e) { /* private window: play without saving */ } };

/* ---------- Sound: rustling paper, a soft press, a few warm notes ---------- */
let audio, out, hiss;
function wake() {
  if (save.mute) return;
  if (!audio) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    audio = new AC(); out = audio.createGain(); out.gain.value = .55; out.connect(audio.destination);
    hiss = audio.createBuffer(1, audio.sampleRate, audio.sampleRate); const d = hiss.getChannelData(0); let h = 0;
    for (let k = 0; k < d.length; k++) { if (Math.random() < .02) h = .4 + Math.random() * .6; h *= .995; d[k] = (Math.random() * 2 - 1) * (.25 + h); }      // crackles, so it sounds like paper and not wind
  }
  if (audio.state === 'suspended') audio.resume();
}
function rustle(from, to, long, vol) {
  if (save.mute || !audio) return;
  const t = audio.currentTime, s = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain();
  s.buffer = hiss; f.type = 'bandpass'; f.Q.value = .8; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + long);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + long * .3); g.gain.exponentialRampToValueAtTime(.0001, t + long);
  s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * .4, long);
}
function tone(freq, at, vol, long, type = 'sine', to = freq) {
  if (save.mute || !audio) return;
  const t = audio.currentTime + at, o = audio.createOscillator(), g = audio.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + long);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + long);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + long);
}
const buzz = ms => { if (!save.mute && navigator.vibrate && navigator.userActivation?.hasBeenActive !== false) navigator.vibrate(ms); };

/* ---------- State ---------- */
let lv, L, S, list, path, state, won, drag, anim, hint, stuck, fresh = 0;
let W, H, dpr, sheet = { x: 0, y: 0, size: 100 }, goal = { x: 0, y: 0, size: 60 }, art, goalArt, freshArt;

// Where a crease is on the sheet: a direction, and how far from the middle in cells
function line(c) {
  const n = S.n;
  return c.type === 'v' ? { nx: 1, ny: 0, o: c.at - n / 2 } : c.type === 'h' ? { nx: 0, ny: 1, o: c.at - n / 2 }
    : c.type === 'a' ? { nx: R2, ny: R2, o: (c.at + 1 - n) * R2 } : { nx: R2, ny: -R2, o: -c.at * R2 };
}
const flip = l => ({ nx: -l.nx, ny: -l.ny, o: -l.o });
const name = c => c.type + c.at;

function load(n, again) {
  lv = n; L = LEVELS[n]; S = SIM.parse(L); list = SIM.creases(S.n, S.corners);
  path = []; state = S.start; won = false; drag = anim = hint = null; stuck = false; fresh = 0;
  if (again) for (const p of again) { const c = list.find(q => name(q) === p); if (c && path.length < S.folds) { path.push(c); state = SIM.fold(S, state, c); } }
  if (SIM.won(S, state)) { path = []; state = S.start; }
  document.body.classList.remove('won'); $('name').textContent = 'Blot ' + (n + 1);
  check(); keep(); layout();
  if (!n && !save.done.length && !path.length) hint = nextCrease();          // show a new player the very first move
}
function keep() { if (!won) { save.at = L.seen; save.path = path.map(name); } store(); }
const left = () => S.folds - path.length;
function check() {                                                       // stuck: this can't become the picture any more, so say so now and not three folds later
  won = SIM.won(S, state); const extra = SIM.spilled(S, state);
  stuck = !won && (left() <= 0 || extra || !SIM.solve(S, state, left(), 1).length);
  say(!stuck ? L.tip : extra ? 'Oops, some ink landed outside. Just undo that fold.' : left() <= 0 ? 'So close! Some spots are still empty. Undo and try another fold.'
    : 'The rest can’t be reached from here. Undo and try another fold.', stuck);
  $('undo').disabled = $('reset').disabled = !path.length; $('undo').classList.toggle('call', stuck);
}
function say(text, alert) { $('tip').textContent = text; $('tip').classList.toggle('alert', !!alert); }
function repaint() { art = ART.sheet(S, state, sheet.size * dpr, true); wakeUp(); }

function undo() {
  if (won || anim || !path.length) return;
  path.pop(); state = path.reduce((st, c) => SIM.fold(S, st, c), S.start); hint = null; drag = null; fresh = 0; rustle(2600, 900, .22, .22); check(); keep(); repaint();
}
function reset() { if (won || anim || !path.length) return; path = []; state = S.start; hint = null; drag = null; fresh = 0; rustle(3000, 700, .3, .25); check(); keep(); repaint(); }
function nextCrease() {
  const way = stuck ? null : SIM.solve(S, state, left(), 1)[0]; if (!way) return null;
  const l = line(way[0]); return l.o < -.01 ? flip(l) : l;                 // show the smaller side folding over
}
function showHint() {
  if (won || anim) return;
  hint = nextCrease();
  if (!hint) { nudge(); return; }
  tone(660, 0, .12, .5); tone(880, .09, .1, .6); wakeUp();
}
const nudge = () => $('undo').animate([{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }], 260);

/* ---------- Folding ---------- */
function commit(c, l) {                                            // l: the crease as the hand folded it
  const next = SIM.fold(S, state, c), same = SIM.key(next) === SIM.key(state);
  hint = null; drag = null; anim = { t0: performance.now(), l, c, next, same, step: 0 }; say(L.tip); rustle(1200, 2400, .3, .26); wakeUp();
}
const OVER = 330, PRESS = 190, OPEN = 560;
function advance(now) {                                                  // returns the crease and the angle to draw
  const a = anim, q = calm.matches ? .3 : 1, t = (now - a.t0) / q;
  if (t < OVER) { const k = t / OVER; return { ...a.l, angle: calm.matches ? Math.PI : Math.PI * k * k * (3 - 2 * k) }; }
  if (a.step === 0) { a.step = 1; tone(95, 0, .5, .16, 'sine', 48); rustle(700, 300, .14, .3); buzz(14); }
  if (t < OVER + PRESS) return { ...a.l, angle: Math.PI, press: Math.sin((t - OVER) / PRESS * Math.PI) };
  if (a.step === 1) {
    a.step = 2; rustle(900, 3200, .42, .3);
    if (!a.same) {
      freshArt = ART.ink(S.n, a.next.ink.map((v, i) => v === state.ink[i] ? 0 : v), S.wax, ART.fine(sheet.size * dpr / S.n));
      path.push(a.c); state = a.next; art = ART.sheet(S, state, sheet.size * dpr, true); fresh = now;
    }
  }
  const k = Math.min(1, (t - OVER - PRESS) / OPEN);
  if (k < 1 && !calm.matches) return { ...a.l, angle: Math.PI * (1 - (k < .5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k))) };
  anim = null;
  if (a.same) { say('No new ink there, so that fold is free.'); tone(220, 0, .08, .3); } else { check(); keep(); if (won) win(a.l); else if (stuck) { tone(247, 0, .12, .5); tone(196, .12, .12, .7); } else tone([392, 440, 523, 587][path.length % 4], 0, .1, .6); }
  return null;
}
let dance = null;
function win(l) {
  dance = { t0: performance.now(), l };
  if (!solved(lv)) save.done.push(L.seen);
  const open = LEVELS.map((_, n) => n).filter(n => !solved(n)), last = !open.length, next = lv + 1 < LEVELS.length ? lv + 1 : last ? 0 : open[0];
  save.at = LEVELS[next].seen; save.path = []; store();
  [392, 494, 587, 784, 988].forEach((f, k) => { tone(f, .1 + k * .1, .16, 1.4); tone(f * 2, .1 + k * .1, .04, .8, 'triangle'); }); buzz([12, 50, 18]);
  $('name').textContent = Title(L.seen.replace(/^an? /, '')); say('It looks like ' + L.seen + '.');
  $('next').textContent = last ? 'See all blots' : 'Next blot'; $('next').onclick = () => { wake(); if (last) openList(); else load(next); };
  setTimeout(() => { if (won) { document.body.classList.add('won'); $('next').focus({ preventScroll: true, focusVisible: false }); } }, calm.matches ? 150 : 900);
}

/* ---------- Layout ---------- */
function layout() {
  W = innerWidth; H = innerHeight; dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  const wide = W > H * 1.15; document.body.classList.toggle('wide', wide);
  const top = $('top').getBoundingClientRect(), foot = $('foot').getBoundingClientRect(), cell = v => Math.floor(v / S.n) * S.n;
  if (wide) {
    const y0 = top.bottom + 14, y1 = foot.top - 44, g = cell(Math.min(230, y1 - y0));
    goal = { size: g, x: top.left + 140, y: y0 + Math.min((y1 - y0) / 2, g / 2 + 30) };
    const x0 = top.right + 36, x1 = Math.min(W - 24, W / 2 + 480), z = cell(Math.min(x1 - x0, H - 64, 640));
    sheet = { size: z, x: (x0 + x1) / 2, y: H / 2 };
  } else {
    const y0 = top.bottom + 8, y1 = foot.top - 16, room = y1 - y0, z = cell(Math.min(W - 36, 560, (room - 40) * .72)), g = cell(clamp(room - z - 40, 70, 170));
    const gap = Math.max(12, (room - z - g - 0) / 3);
    goal = { size: g, x: W / 2 - 46, y: y0 + gap * .7 + g / 2 }; sheet = { size: z, x: W / 2, y: y1 - gap * .7 - z / 2 };
  }
  goalArt = ART.sheet(S, { ink: S.goal, dry: S.goal.map(() => false) }, goal.size * dpr);
  repaint();
}

/* ---------- One thumb: drag anywhere, in the direction the paper should go ---------- */
const GAIN = 1.65;                                                       // the paper moves farther than the thumb, so the middle is easy to reach
function follow(x, y) {
  const dx = x - drag.x0, dy = y - drag.y0, far = Math.hypot(dx, dy), u = sheet.size / S.n;
  if (!drag.dir || far < 14) {
    drag.dir = null; if (far < 14) { drag.crease = null; drag.drops = []; caption(); return; }
    const step = S.corners ? Math.PI / 4 : Math.PI / 2, a = Math.round(Math.atan2(dy, dx) / step) * step;
    drag.dir = [Math.cos(a), Math.sin(a)].map(v => Math.abs(v) < .01 ? 0 : v); rustle(1200, 2200, .14, .1);
  }
  const [mx, my] = drag.dir, edge = (Math.abs(mx) + Math.abs(my)) * S.n / 2, t = Math.max(0, dx * mx + dy * my) * GAIN / u;
  let best = null, gap = 1e9; drag.o = edge - t / 2;
  for (const c of list) {
    let l = line(c); if (Math.abs(l.nx * mx + l.ny * my) < .99) continue;
    if (l.nx * mx + l.ny * my > 0) l = flip(l);
    const q = Math.abs(l.o - drag.o); if (q < gap) { gap = q; best = { c, l }; }
  }
  const ok = drag.o < edge - .28 ? best : null;
  if ((ok && ok.c) !== (drag.crease && drag.crease.c)) { if (ok) { tone(1400, 0, .025, .05, 'triangle'); buzz(4); } drag.crease = ok; drag.drops = ok ? SIM.preview(S, state, ok.c) : []; }
  caption();
}
function caption() {                                                     // says what letting go would do
  const d = drag.drops || []; say(!drag.crease ? 'Let go here and nothing folds.' : d.some(q => q.bad) ? 'The red drops would land outside the picture.' : d.length ? 'Let go to fold.' : 'No ink would land there.', d.some(q => q.bad));
}
const cancel = () => { drag = null; say(L.tip); wakeUp(); };
canvas.addEventListener('pointerdown', e => {
  wake(); if (won || anim || drag || e.button) return;
  if (stuck) { nudge(); return; }
  drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, dir: null, crease: null, o: 0 };
  try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ }
});
canvas.addEventListener('pointermove', e => { if (drag && e.pointerId === drag.id) { follow(e.clientX, e.clientY); wakeUp(); } });
canvas.addEventListener('pointerup', e => {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag; if (d.dir && d.crease) commit(d.crease.c, d.crease.l); else cancel();
});
canvas.addEventListener('pointercancel', e => { if (drag && e.pointerId === drag.id) cancel(); });

$('undo').onclick = () => { wake(); undo(); }; $('reset').onclick = () => { wake(); reset(); }; $('hint').onclick = () => { wake(); showHint(); };
function soundButton() {
  $('sound').setAttribute('aria-label', save.mute ? 'Turn sound on' : 'Turn sound off');
  $('sound').innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/>' + (save.mute ? '<path d="m16 9.500 5 5m0-5-5 5"/>' : '<path d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>') + '</svg>';
}
$('sound').onclick = () => { save.mute = !save.mute; store(); soundButton(); if (!save.mute) { wake(); tone(587, 0, .14, .5); } };
function openList() {
  $('list').replaceChildren(...LEVELS.map((q, n) => {
    const e = document.createElement('button'), done = solved(n); let pic;
    if (done) { const s = SIM.parse(q); pic = ART.sheet(s, { ink: s.goal, dry: s.goal.map(() => false) }, 120).front; } else { pic = document.createElement('i'); pic.textContent = n + 1; }
    e.append(pic, done ? Title(q.seen.replace(/^an? /, '')) : 'Blot ' + (n + 1));
    if (n === lv) e.setAttribute('aria-current', 'true');
    e.onclick = () => { $('blots').close(); load(n); };
    return e;
  }));
  $('blots').showModal(); $('list').children[lv].focus();
}
$('menu').onclick = openList; $('close').onclick = () => $('blots').close();
$('blots').onclick = e => { if (e.target === $('blots')) $('blots').close(); };
addEventListener('keydown', e => {
  if ($('blots').open || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase(); if (k === 'z') undo(); else if (e.ctrlKey) return; else if (k === 'r') reset(); else if (k === 'h') showHint();
});
addEventListener('resize', layout);

/* ---------- Drawing. Only runs while something moves ---------- */
let running = false;
function wakeUp() { if (!running) { running = true; requestAnimationFrame(frame); } }
function frame(now) {
  running = false;
  let f = null, angle = Math.PI;
  if (anim) { f = advance(now); if (f) angle = f.angle; }
  const size = sheet.size, u = size / S.n;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);

  // The picture to make, and the folds that are left
  const g = goal; ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(g.x - g.size / 2 + 3, g.y - g.size / 2 + 5, g.size, g.size);
  ctx.drawImage(goalArt.front, g.x - g.size / 2, g.y - g.size / 2, g.size, g.size);
  ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(236,230,218,.34)'; ctx.strokeRect(g.x - g.size / 2 - 5, g.y - g.size / 2 - 5, g.size + 10, g.size + 10);
  const wide = document.body.classList.contains('wide'), n = S.folds, shown = left() - (anim && !anim.same && anim.step < 2 ? 1 : 0);
  ctx.font = '600 14px system-ui, "Segoe UI", sans-serif'; ctx.fillStyle = '#a49eb3'; ctx.textBaseline = 'middle';
  const lx = wide ? g.x - n * 11 - 22 : g.x + g.size / 2 + 24, ly = wide ? g.y + g.size / 2 + 26 : g.y - 12;
  ctx.textAlign = 'left'; ctx.fillText('Folds', lx, ly);
  for (let k = 0; k < n; k++) { const x = (wide ? lx + 50 : lx) + k * 22, y = wide ? ly - 8 : ly + 14, on = k < shown; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 16, y); ctx.lineTo(x + 16, y + 16); ctx.closePath(); ctx.fillStyle = on ? '#f0b64e' : '#2a2739'; ctx.fill(); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 16, y + 16); ctx.lineTo(x, y + 16); ctx.closePath(); ctx.fillStyle = on ? '#b27f2b' : '#211f2e'; ctx.fill(); }

  ctx.save(); ctx.translate(sheet.x, sheet.y);
  if (f) {
    const { nx, ny } = f, o = f.o * u, sq = 1 - .018 * (f.press || 0), over = angle > Math.PI / 2; ctx.scale(sq, sq);
    ctx.save(); ctx.beginPath(); ctx.rect(-size / 2, -size / 2, size, size); ctx.clip(); ctx.translate(4, 7); ART.half(ctx, size, nx, ny, o, false); ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(-size / 2, -size / 2, size, size); ctx.restore();
    ART.still(ctx, art, size, nx, ny, o);
    if (over) { const c = -Math.cos(angle); ctx.save(); ctx.translate(-nx * 5 + 2, -ny * 5 + 6); ctx.fillStyle = `rgba(0,0,0,${.2 + .22 * c})`; ART.shape(ctx, size, nx, ny, o, c); ctx.restore(); }
    ART.flap(ctx, art, size, nx, ny, o, angle);
    if (angle > 3.1) {                                                   // a soft roll of light along the fold
      ctx.save(); const roll = ctx.createLinearGradient(nx * o, ny * o, nx * (o - u * .7), ny * (o - u * .7)); roll.addColorStop(0, 'rgba(255,248,230,.26)'); roll.addColorStop(.25, 'rgba(255,248,230,.05)'); roll.addColorStop(.6, 'rgba(0,0,0,.12)'); roll.addColorStop(1, 'rgba(0,0,0,0)');
      const t = Math.atan2(ny, nx); ctx.translate(nx * o, ny * o); ctx.rotate(t); ctx.scale(-1, 1); ctx.rotate(-t); ctx.translate(-nx * o, -ny * o); ART.half(ctx, size, nx, ny, o, true); ctx.beginPath(); ctx.rect(-size / 2, -size / 2, size, size); ctx.clip();
      ctx.translate(nx * o, ny * o); ctx.rotate(t); ctx.scale(-1, 1); ctx.rotate(-t); ctx.translate(-nx * o, -ny * o); ctx.fillStyle = roll; ctx.fillRect(-size, -size, size * 2, size * 2); ctx.restore();
    }
  } else {
    const t = dance ? (now - dance.t0) / 1000 : 9, beat = won && !calm.matches && t < 2.2 ? Math.abs(Math.sin(t * 4.3)) * .75 * (1 - t / 2.2) : 0;
    ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(-size / 2 + 4, -size / 2 + 7, size, size);
    if (beat > .01) { const l = dance.l, o = l.o * u; ART.flap(ctx, art, size, l.nx, l.ny, o, beat); ART.flap(ctx, art, size, -l.nx, -l.ny, -o, beat); }       // it flutters along the last crease
    else ctx.drawImage(art.front, -size / 2, -size / 2, size, size);
  }

  if (!f && fresh && now - fresh < 1500 && freshArt && !calm.matches && !won) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .5 * (1 - (now - fresh) / 1500); ctx.drawImage(freshArt, -size / 2, -size / 2, size, size); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
  if (!f && drag && drag.crease) {                                       // the sheet stays flat while choosing, and shows where this fold would print
    const l = drag.crease.l, o = l.o * u, q = size * .74, tx = -l.ny, ty = l.nx, beat = calm.matches ? 0 : Math.sin(now / 160);
    ctx.save(); ART.half(ctx, size, l.nx, l.ny, o, true); ctx.fillStyle = 'rgba(8,7,14,.34)'; ctx.fillRect(-size / 2, -size / 2, size, size); ctx.restore();       // this side lifts up
    ctx.fillStyle = 'rgba(236,230,218,.1)'; ART.shape(ctx, size, l.nx, l.ny, o, 1);                                                                                  // and comes down here
    ctx.save(); ctx.beginPath(); ctx.rect(-size / 2 - 9, -size / 2 - 9, size + 18, size + 18); ctx.clip(); ctx.lineWidth = 3; ctx.strokeStyle = '#ffd27a'; ctx.setLineDash([9, 7]);
    ctx.beginPath(); ctx.moveTo(l.nx * o + tx * q, l.ny * o + ty * q); ctx.lineTo(l.nx * o - tx * q, l.ny * o - ty * q); ctx.stroke(); ctx.restore();
    for (const d of drag.drops) ART.ghost(ctx, (d.i % S.n + .5) * u - size / 2, ((d.i / S.n | 0) + .5) * u - size / 2, u, d, beat);
  }
  if (!f && stuck) S.goal.forEach((v, i) => {                            // show what is too much and, when the folds are gone, what is missing
    const have = state.ink[i]; if (have === v || !(have & ~v) && left() > 0) return; const x = (i % S.n + .5) * u - size / 2, y = ((i / S.n | 0) + .5) * u - size / 2, r = u * .17; ctx.lineCap = 'round'; ctx.lineWidth = Math.max(2, u * .05);
    if (have & ~v) { ctx.strokeStyle = '#2a0b08'; ctx.lineWidth *= 2.2; for (const k of [0, 1]) { ctx.beginPath(); ctx.moveTo(x - r, y - r); ctx.lineTo(x + r, y + r); ctx.moveTo(x + r, y - r); ctx.lineTo(x - r, y + r); ctx.stroke(); ctx.strokeStyle = '#ff8468'; ctx.lineWidth = Math.max(2, u * .05); } }
    else { ctx.strokeStyle = `rgb(${ART.COLOR[v].join()})`; ctx.setLineDash([u * .1, u * .1]); ctx.beginPath(); ctx.arc(x, y, u * .3, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
  });
  if (!f && hint && !(drag && drag.crease)) {
    const l = hint, q = size * .74, p = calm.matches ? .5 : now / 900 % 1, tx = -l.ny, ty = l.nx; ctx.save(); ctx.beginPath(); ctx.rect(-size / 2 - 12, -size / 2 - 12, size + 24, size + 24); ctx.clip();
    ctx.save(); ART.half(ctx, size, l.nx, l.ny, l.o * u, true); ctx.fillStyle = 'rgba(240,182,78,.13)'; ctx.fillRect(-size / 2, -size / 2, size, size); ctx.restore();
    ctx.lineWidth = 3; ctx.strokeStyle = '#ffd27a'; ctx.setLineDash([9, 7]); ctx.beginPath(); ctx.moveTo(l.nx * l.o * u + tx * q, l.ny * l.o * u + ty * q); ctx.lineTo(l.nx * l.o * u - tx * q, l.ny * l.o * u - ty * q); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
    const d = l.o * u + u * (1.1 - p * 2.2), cx = l.nx * d, cy = l.ny * d; ctx.globalAlpha = Math.sin(p * Math.PI) || (calm.matches ? 1 : 0); ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = '#fff1cf';
    ctx.beginPath(); ctx.moveTo(cx + l.nx * 11 + tx * 13, cy + l.ny * 11 + ty * 13); ctx.lineTo(cx, cy); ctx.lineTo(cx + l.nx * 11 - tx * 13, cy + l.ny * 11 - ty * 13); ctx.stroke(); ctx.globalAlpha = 1; ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
  }
  ctx.restore();
  if (anim || (drag && drag.crease && !calm.matches) || (hint && !calm.matches) || (fresh && now - fresh < 1500) || (won && dance && now - dance.t0 < 2400)) wakeUp();
}

soundButton();
{ const n = place(save.at); if (n >= 0) load(n, save.path); else load(Math.max(0, LEVELS.findIndex((_, k) => !solved(k)))); }
