/* Lantern Garden: moving lanterns, sound, saving and putting each frame together.
   The rules of light are in sim.js, the gardens in levels.js, the drawing in art.js. */
const { RGB, mix, css, WHITE, TAU } = ART;
const $ = id => document.getElementById(id), canvas = $('c'), ctx = canvas.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const NAMES = { 1: 'R', 2: 'B', 4: 'Y' };

/* ---------- Saving ---------- */
const KEY = 'lantern_garden';
let save = { lv: 0, done: [], mute: false, board: null };
try { save = { ...save, ...JSON.parse(localStorage.getItem(KEY)) }; } catch (e) { /* start fresh */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* private window: play without saving */ } };

/* ---------- Sound: soft plucked notes with a little echo ---------- */
let audio, out;
function wake() {
  if (save.mute) return;
  if (!audio) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    audio = new AC(); out = audio.createGain(); out.gain.value = .5; out.connect(audio.destination);
    const echo = audio.createDelay(1), back = audio.createGain(), wet = audio.createGain();
    echo.delayTime.value = .27; back.gain.value = .34; wet.gain.value = .3;
    out.connect(echo); echo.connect(back); back.connect(echo); echo.connect(wet); wet.connect(audio.destination);
  }
  if (audio.state === 'suspended') audio.resume();
}
function note(step, at = 0, vol = .2, long = 1.1) {                 // steps of a pentatonic scale, so any two notes sound good together
  if (save.mute || !audio) return;
  const semis = [0, 2, 4, 7, 9][((step % 5) + 5) % 5] + 12 * Math.floor(step / 5), f = 261.63 * 2 ** (semis / 12), t = audio.currentTime + at;
  for (const [type, m, v] of [['sine', 1, 1], ['triangle', 2, .22], ['sine', 3.01, .1]]) {
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.value = f * m;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * v, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + long / Math.sqrt(m));
    o.connect(g); g.connect(out); o.start(t); o.stop(t + long);
  }
}
const buzz = ms => { if (!save.mute && navigator.vibrate && navigator.userActivation?.hasBeenActive !== false) navigator.vibrate(ms); };

/* ---------- State ---------- */
let lv, L, b, lanterns, kinds, past, won, hint, drag, picked, hover;       // picked: a lantern chosen by tapping instead of dragging
let light, arms, good = 0, awake = 0, wonAt = 0;
let W = 0, H = 0, dpr = 1, board = { x: 0, y: 0, s: 50 }, back, homes = [], perch = 40, slots;
let glowArm, glowCell, armColor, cellColor, blooms, spins, fringe = [], flies = [];

function load(n, restore) {
  lv = n; L = LEVELS[n]; b = SIM.parse(L);
  lanterns = b.tray.map((color, id) => ({ id, color, i: -1, x: 0, y: 0, lift: 0 }));
  kinds = [...b.start]; past = []; won = false; hint = drag = picked = null; hover = -1; awake = 0;
  if (restore && restore.at.length === lanterns.length && restore.kinds.length === kinds.length) { restore.at.forEach((i, k) => { lanterns[k].i = b.cells[i] && b.cells[i].type === 'free' ? i : -1; }); kinds = [...restore.kinds]; }
  glowArm = new Float32Array(b.cells.length * 4); glowCell = new Float32Array(b.cells.length); armColor = new Uint8Array(b.cells.length * 4); cellColor = new Uint8Array(b.cells.length);
  blooms = b.cells.map(c => ({ v: c.need === 0 ? 1 : 0, speed: 0 }));
  spins = kinds.map(k => k === '/' ? -Math.PI / 4 : Math.PI / 4);
  document.body.classList.remove('won');
  $('name').textContent = L.name; $('tip').textContent = L.tip;
  save.lv = n; keep(); layout();
  lanterns.forEach(l => { [l.x, l.y] = rest(l); });
  shine(); good = b.flowers.filter(happy).length; buttons();
}
function keep() { save.board = won ? null : { at: lanterns.map(l => l.i), kinds: [...kinds] }; store(); }

const happy = i => light[i] === b.cells[i].need;
const at = i => lanterns.find(l => l.i === i);

// Where every lantern would be if `l` were put on square `i`. Two lanterns trade places
function arrange(l, i) {
  const spots = lanterns.map(q => q.i), other = i >= 0 ? at(i) : null;
  if (other && other !== l) spots[other.id] = l.i;
  spots[l.id] = i;
  return spots;
}
// Works out the light for what is on screen, including the lantern being carried
function shine() {
  const l = drag && drag.moved ? drag.l : hover >= 0 ? picked : null;
  const spots = l ? arrange(l, l === picked ? hover : drag.cell) : lanterns.map(q => q.i);
  ({ light, arms } = SIM.trace(b, lanterns.filter(q => spots[q.id] >= 0).map(q => ({ i: spots[q.id], color: q.color })), kinds));
  const now = b.flowers.filter(happy).length;
  if (now > good) { note(4 + now, 0, .13); }
  good = now;
}

function remember() { past.push({ at: lanterns.map(l => l.i), kinds: [...kinds] }); }
function settle() {                                                       // after every move
  shine(); clearHint();
  if (SIM.solved(b, light)) win();
  keep(); buttons();
}
function put(l, i) {
  const spots = arrange(l, i);
  if (spots.every((s, k) => s === lanterns[k].i)) { shine(); return; }
  remember(); lanterns.forEach(q => { q.i = spots[q.id]; });
  note(i < 0 ? -3 : { 1: 0, 2: 2, 4: 4 }[l.color], 0, .22); buzz(8);
  settle();
}
function turn(t) { remember(); kinds[t] = kinds[t] === '/' ? '\\' : '/'; note(7, 0, .1, .35); note(9, .05, .07, .35); buzz(8); settle(); }
function undo() { if (won || !past.length) return; const p = past.pop(); lanterns.forEach((l, k) => { l.i = p.at[k]; }); kinds = [...p.kinds]; picked = null; hover = -1; note(-2, 0, .14, .5); settle(); }
function reset() {
  if (won || !changed()) return;
  remember(); lanterns.forEach(l => { l.i = -1; }); kinds = [...b.start]; picked = null; hover = -1; note(-4, 0, .16, .6); settle();
}
const changed = () => lanterns.some(l => l.i >= 0) || kinds.some((k, t) => k !== b.start[t]);
function buttons() { $('undo').disabled = !past.length; $('reset').disabled = !changed(); }

/* ---------- Hints: show one right place, and leave placing it to the player ---------- */
function answer() {
  const [spots, turns] = L.answer.split(' ').reduce((a, w) => (/^[RBY]\d\d$/.test(w) ? a[0].push({ color: SIM.BIT[w[0]], i: +w[1] * b.w + +w[2] }) : a[1] = w, a), [[], '']);
  return { spots, turns };
}
function showHint() {
  if (won) return;
  const { spots, turns } = answer(), spot = spots.find(s => !(at(s.i) && at(s.i).color === s.color)), t = [...turns].findIndex((k, j) => k !== kinds[j]);
  hint = spot ? { spot } : t >= 0 ? { t, kind: turns[t] } : null;
  note(8, 0, .1); note(10, .09, .1);
}
function clearHint() { if (hint && (hint.spot ? at(hint.spot.i) && at(hint.spot.i).color === hint.spot.color : kinds[hint.t] === hint.kind)) hint = null; }

function win() {
  won = true; wonAt = performance.now(); picked = drag = hint = null; hover = -1;
  if (!save.done.includes(lv)) save.done.push(lv);
  [0, 2, 4, 5, 7, 9, 10].forEach((s, k) => note(s, .12 + k * .095, .17, 2)); buzz([12, 60, 20]);
  const left = LEVELS.map((_, n) => n).filter(n => !save.done.includes(n)), all = !left.length;
  const next = all ? (lv + 1) % LEVELS.length : lv + 1 < LEVELS.length ? lv + 1 : left[0];
  save.lv = next;                                                         // coming back later opens the next one
  $('wonText').textContent = all && lv === LEVELS.length - 1 ? 'Every garden is awake' : 'The garden is awake';
  $('next').textContent = all && lv === LEVELS.length - 1 ? 'See all gardens' : 'Next garden';
  $('next').onclick = () => { wake(); if (all && lv === LEVELS.length - 1) openGardens(); else load(next); };
  setTimeout(() => { if (won) { document.body.classList.add('won'); $('next').focus({ preventScroll: true, focusVisible: false }); } }, calm.matches ? 200 : 1100);
}

/* ---------- Layout ---------- */
function layout() {
  W = innerWidth; H = innerHeight; dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  const side = W > H && H < 560; document.body.classList.toggle('side', side);
  const foot = $('foot').getBoundingClientRect(), top = $('top').getBoundingClientRect();
  let x0, y0, x1, y1;
  if (side) { x0 = top.right + 14; x1 = W - 176; y0 = 14; y1 = H - 14; }
  else { perch = Math.min(76, Math.max(46, H * .092)); x0 = 14; x1 = W - 14; y0 = top.bottom + 12; y1 = foot.top - perch * 1.75; }
  const snap = v => Math.round(v * dpr) / dpr;                            // whole pixels, so beams join up between squares
  const s = Math.floor(Math.min((x1 - x0) / b.w, (y1 - y0) / b.h, 92) * dpr / 2) * 2 / dpr;
  board = { s, x: snap((x0 + x1 - s * b.w) / 2), y: snap((y0 + y1 - s * b.h) / 2) };
  const n = lanterns.length;
  if (side) {
    perch = Math.min(56, (foot.top - 30) / Math.ceil(n / 2));
    homes = lanterns.map((_, k) => [W - 90 + (n > 1 ? (k % 2 ? .62 : -.62) * perch : 0), 20 + perch * (.6 + (k >> 1) * 1.08)]);
    slots = { x: W - 170, y: 0, w: 170, h: foot.top };
  } else {
    const y = Math.min(foot.top - perch * .82, board.y + s * b.h + perch * 1.15), gap = Math.min(perch * 1.35, (W - perch * 1.5) / Math.max(1, n - 1));
    homes = lanterns.map((_, k) => [W / 2 + (k - (n - 1) / 2) * gap, y + sag(k, n)]);
    slots = { x: 0, y: y - perch * .72, w: W, h: H };
  }
  back = ART.backdrop(W, H, dpr, board, b, lv + 1);
  const rnd = ART.seeded(lv * 31 + 7);
  fringe = [];                                                            // flowers around the edge that open when the garden is solved
  for (let k = 0; k < 34; k++) {
    const p = rnd() * 2 * (b.w + b.h), off = .22 + rnd() * .5;
    const [x, y] = p < b.w ? [p, -off] : p < b.w + b.h ? [b.w + off, p - b.w] : p < 2 * b.w + b.h ? [p - b.w - b.h, b.h + off] : [-off, p - 2 * b.w - b.h];
    if (!side && board.y + y * s < top.bottom + s * .3) continue;         // keep the words readable
    fringe.push({ x: board.x + x * s, y: board.y + y * s, need: 1 + (rnd() * 7 | 0), size: s * (.42 + rnd() * .4), turn: rnd() * TAU, wait: rnd() * .5 });
  }
  flies = Array.from({ length: 26 }, () => ({ x: rnd() * W, y: rnd() * H, p: rnd() * TAU, q: .5 + rnd() }));
}
const sag = (k, n) => n < 2 ? perch * .1 : perch * .1 * (1 - (2 * k / (n - 1) - 1) ** 2);
const mid = i => [board.x + (i % b.w + .5) * board.s, board.y + ((i / b.w | 0) + .5) * board.s];
const rest = l => l.i >= 0 ? mid(l.i) : homes[l.id];
function cellAt(x, y) {
  const c = Math.floor((x - board.x) / board.s), r = Math.floor((y - board.y) / board.s);
  return r < 0 || c < 0 || r >= b.h || c >= b.w ? -1 : r * b.w + c;
}

/* ---------- Touch and mouse ---------- */
const free = i => i >= 0 && b.cells[i].type === 'free';
function lanternAt(x, y) {
  const on = lanterns.find(l => l.i >= 0 && l.i === cellAt(x, y)); if (on) return on;
  let best = null, d = perch * .8;
  for (const l of lanterns) if (l.i < 0) { const q = Math.hypot(l.x - x, l.y - y); if (q < d) { d = q; best = l; } }
  return best;
}
canvas.addEventListener('pointerdown', e => {
  wake(); if (won || drag || e.button) return;
  const x = e.clientX, y = e.clientY, i = cellAt(x, y), l = lanternAt(x, y);
  if (picked && !(l && l.i < 0)) {                                        // second tap: put the chosen lantern here
    const p = picked;
    if (free(i)) { picked = null; hover = -1; if (l !== p) put(p, i); else shine(); return; }
    if (y > slots.y && x > slots.x && i < 0) { picked = null; hover = -1; put(p, -1); return; }
  }
  if (l) { drag = { l, id: e.pointerId, x0: x, y0: y, x, y, moved: false, cell: l.i, up: e.pointerType === 'mouse' ? 0 : board.s * .75 }; try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ } return; }
  if (i >= 0 && b.cells[i].turn !== undefined) { turn(b.cells[i].turn); return; }
  picked = null; hover = -1; shine();
});
canvas.addEventListener('pointermove', e => {
  const x = e.clientX, y = e.clientY;
  if (drag && e.pointerId === drag.id) {
    drag.x = x; drag.y = y;
    if (!drag.moved && Math.hypot(x - drag.x0, y - drag.y0) > 7) { drag.moved = true; picked = null; hover = -1; buzz(5); }
    if (drag.moved) { const i = cellAt(x, y - drag.up), c = free(i) ? i : -1; if (c !== drag.cell || drag.fresh !== true) { drag.cell = c; drag.fresh = true; shine(); } }
  } else if (!drag && e.pointerType === 'mouse') {
    const i = cellAt(x, y), l = lanternAt(x, y);
    if (picked) { const h = free(i) ? i : -1; if (h !== hover) { hover = h; shine(); } }
    canvas.style.cursor = won ? '' : l ? 'grab' : i >= 0 && b.cells[i].turn !== undefined || picked && free(i) ? 'pointer' : '';
  }
});
function drop(e, cancel) {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag; drag = null;
  if (!d.moved) { if (cancel) return; picked = picked === d.l ? null : d.l; hover = -1; if (picked) note(3, 0, .07, .3); shine(); return; }
  if (cancel) { shine(); return; }
  if (d.cell < 0 && cellAt(d.x, d.y - d.up) >= 0) { shine(); return; }    // dropped on something solid: goes back where it was
  put(d.l, d.cell);
}
canvas.addEventListener('pointerup', e => drop(e, false));
canvas.addEventListener('pointercancel', e => drop(e, true));

$('undo').onclick = () => { wake(); undo(); };
$('reset').onclick = () => { wake(); reset(); };
$('hint').onclick = () => { wake(); showHint(); };
function soundButton() {
  $('sound').setAttribute('aria-label', save.mute ? 'Turn sound on' : 'Turn sound off');
  $('sound').innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/>' + (save.mute ? '<path d="m16 9.500 5 5m0-5-5 5"/>' : '<path d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>') + '</svg>';
}
$('sound').onclick = () => { save.mute = !save.mute; store(); soundButton(); if (!save.mute) { wake(); note(4); } };
function openGardens() {
  $('list').replaceChildren(...LEVELS.map((g, n) => {
    const e = document.createElement('button'), done = save.done.includes(n);
    e.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 12c-3-3-3-7 0-9 3 2 3 6 0 9zm0 0c4-1.500 7.500 0 8.500 3.500-3.500 1-7-.5-8.500-3.500zm0 0c-1.500 3-5 4.500-8.500 3.500C4.500 12 8 10.500 12 12zm0 0v9"/></svg>';
    e.append(g.name); e.className = done ? 'done' : ''; e.setAttribute('aria-label', g.name + (done ? ', solved' : ''));
    if (n === lv) e.setAttribute('aria-current', 'true');
    e.onclick = () => { $('gardens').close(); load(n); };
    return e;
  }));
  $('gardens').showModal(); $('list').children[lv].focus();
}
$('menu').onclick = openGardens; $('close').onclick = () => $('gardens').close();
$('gardens').onclick = e => { if (e.target === $('gardens')) $('gardens').close(); };
addEventListener('keydown', e => {
  if ($('gardens').open || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === 'z') undo(); else if (e.ctrlKey) return; else if (k === 'r') reset(); else if (k === 'h') showHint(); else if (k === 'escape') { picked = null; hover = -1; shine(); }
});
addEventListener('resize', () => { layout(); lanterns.forEach(l => { [l.x, l.y] = rest(l); }); });

/* ---------- Drawing ---------- */
const spot = (x, y, s, draw) => { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); draw(); ctx.restore(); };
function fade(strength, shown, goal, rate) {                               // light swells and dies down. It keeps its color while it fades out
  for (let k = 0; k < goal.length; k++) { if (goal[k]) shown[k] = goal[k]; strength[k] += ((goal[k] ? 1 : 0) - strength[k]) * rate; }
}

let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000 || 0), t = calm.matches ? 0 : now / 1000, s = board.s; last = now;
  const quick = calm.matches ? 1 : 1 - Math.exp(-dt * 16), slow = calm.matches ? 1 : 1 - Math.exp(-dt * 5);
  if (won) awake = calm.matches ? 1 : Math.min(1.6, (now - wonAt) / 1000);
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(back, 0, 0); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Light: a pool on the ground, then the beams
  const n = b.cells.length, beat = .94 + .06 * Math.sin(t * 2.1);
  fade(glowCell, cellColor, light, quick); fade(glowArm, armColor, arms, quick);
  ctx.save(); ctx.beginPath(); ctx.roundRect(board.x - s * .06, board.y - s * .06, s * b.w + s * .12, s * b.h + s * .12, s * .2); ctx.clip();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < n; i++) if (glowCell[i] > .01) { const [x, y] = mid(i); ART.glow(ctx, cellColor[i], x, y, s * .95, .3 * glowCell[i] * beat); }
  ctx.globalCompositeOperation = 'source-over';
  for (let i = 0; i < n; i++) for (let d = 0; d < 4; d++) {
    const k = i * 4 + d; if (glowArm[k] < .01) continue;
    const [x, y] = mid(i); ART.beam(ctx, x, y, s, d, armColor[k], cellColor[i] | armColor[k], glowArm[k] * beat);
  }
  ctx.restore();

  // Where the lantern can go
  const carried = drag && drag.moved ? drag.l : null, target = carried ? drag.cell : hover;
  if (carried || picked) b.cells.forEach((c, i) => { if (c.type !== 'free' || at(i)) return; const [x, y] = mid(i); ctx.fillStyle = 'rgba(243,234,216,.34)'; ctx.beginPath(); ctx.arc(x, y, s * .045, 0, TAU); ctx.fill(); });
  if (target >= 0) { const [x, y] = mid(target), c = (carried || picked).color; ctx.lineWidth = 2.5; ctx.strokeStyle = css(mix(RGB[c], WHITE, .35)); ctx.beginPath(); ctx.roundRect(x - s * .46, y - s * .46, s * .92, s * .92, s * .13); ctx.stroke(); }

  // Everything standing in the garden
  b.cells.forEach((c, i) => {
    const [x, y] = mid(i);
    if (c.type === 'flower') {
      const f = blooms[i], ok = happy(i), some = !ok && light[i] && !(light[i] & ~c.need), goal = ok ? 1 : some ? .3 : 0;
      if (calm.matches) f.v = goal; else for (let h = dt; h > 0; h -= .01) { const q = Math.min(h, .01); f.speed += ((goal - f.v) * 170 - f.speed * 15) * q; f.v += f.speed * q; }
      const v = Math.max(0, f.v), sway = Math.sin(t * .9 + i * 1.7) * .06, wave = won ? Math.max(0, 1 - Math.abs(awake * 1.6 - .3 - Math.hypot(i % b.w - b.w / 2, (i / b.w | 0) - b.h / 2) * .16) * 3) : 0;
      if (c.need) ART.glow(ctx, c.need, x, y - s * .05, s * (.62 + wave * .4), .42 * v); else ART.glow(ctx, 7, x, y - s * .05, s * .55, .2 * v);
      spot(x, y - s * .06, s * (1 + wave * .22), () => c.need ? ART.flower(ctx, c.need, v, sway) : ART.moonflower(ctx, v, sway));
      spot(x, y + s * .355, s, () => ART.wants(ctx, c.need, light[i]));
    } else if (c.type === 'mirror') {
      const kind = c.turn === undefined ? c.kind : kinds[c.turn], goal = kind === '/' ? -Math.PI / 4 : Math.PI / 4;
      if (c.turn !== undefined) spins[c.turn] += (goal - spins[c.turn]) * quick;
      if (hint && hint.t === c.turn && c.turn !== undefined) { ctx.lineWidth = 3; ctx.strokeStyle = `rgba(255,226,150,${.55 + .4 * Math.sin(now / 220)})`; ctx.beginPath(); ctx.arc(x, y, s * .5, 0, TAU); ctx.stroke(); }
      spot(x, y, s, () => ART.mirror(ctx, c.turn === undefined ? goal : spins[c.turn], c.turn !== undefined));
    } else if (c.type === 'prism') spot(x, y, s, () => ART.prism(ctx, t));
    else if (c.type === 'glass') spot(x, y, s, () => ART.glass(ctx, c.color));
    else if (c.type === 'fixed') { ART.glow(ctx, c.color, x, y, s * .8, .55 * beat); spot(x, y, s, () => ART.stoneLantern(ctx, c.color)); }
  });
  if (hint && hint.spot) { const [x, y] = mid(hint.spot.i); ctx.globalAlpha = .5 + .25 * Math.sin(now / 260); spot(x, y, s * .92, () => ART.lantern(ctx, hint.spot.color)); ctx.globalAlpha = 1; ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(255,226,150,.9)'; ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.roundRect(x - s * .46, y - s * .46, s * .92, s * .92, s * .13); ctx.stroke(); ctx.setLineDash([]); }

  // Garden edge waking up
  if (won) for (const f of fringe) { const q = Math.min(1, Math.max(0, (awake - .25 - f.wait) * 2.6)); if (q) { const v = 1 - (1 - q) ** 3; ART.glow(ctx, f.need, f.x, f.y, f.size * .7, .3 * v); spot(f.x, f.y, f.size * v, () => ART.flower(ctx, f.need, v, f.turn)); } }

  // The branch the lanterns hang from
  const side = document.body.classList.contains('side'), waiting = lanterns.filter(l => l.i < 0 || l === carried);
  if (!side && !document.body.classList.contains('won')) {
    const y = homes[0][1] - perch * .5, r = Math.min(W / 2 - 20, perch * (.9 + lanterns.length * .75));
    ctx.strokeStyle = '#4a3522'; ctx.lineCap = 'round'; ctx.lineWidth = perch * .1; ctx.beginPath(); ctx.moveTo(W / 2 - r, y - perch * .04); ctx.quadraticCurveTo(W / 2, y + perch * .16, W / 2 + r, y - perch * .06); ctx.stroke();
    ctx.strokeStyle = '#6b4e31'; ctx.lineWidth = perch * .035; ctx.beginPath(); ctx.moveTo(W / 2 - r, y - perch * .06); ctx.quadraticCurveTo(W / 2, y + perch * .14, W / 2 + r, y - perch * .08); ctx.stroke(); ctx.lineCap = 'butt';
    ctx.fillStyle = '#2c6244'; for (const [u, a] of [[-1, -.9], [-.93, 2.2], [.97, .8], [.9, -2.4]]) { ctx.save(); ctx.translate(W / 2 + r * u, y - perch * .05); ctx.rotate(a); ART.petal(ctx, 1, perch * .36); ctx.fill(); ctx.restore(); }
  }

  // Lanterns glide to where they belong. The one in hand is drawn last
  for (const l of [...lanterns].sort((p, q) => (p === carried) - (q === carried))) {
    const held = l === carried, [gx, gy] = held ? [drag.x, drag.y - drag.up] : rest(l), f = held ? 1 : quick;
    l.x += (gx - l.x) * f; l.y += (gy - l.y) * f; l.lift += ((held || l === picked ? 1 : 0) - l.lift) * quick;
    const size = (l.i >= 0 || held ? s : perch) * (1 + .13 * l.lift), swing = l.i < 0 && !held ? Math.sin(t * 1.3 + l.id * 1.9) * .05 : 0;
    ART.glow(ctx, l.color, l.x, l.y, size * (.85 + .2 * l.lift), (l.i >= 0 || held ? .6 : .34) * beat);
    if (l === picked) { ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(255,240,210,.9)'; ctx.beginPath(); ctx.arc(l.x, l.y, size * .47, 0, TAU); ctx.stroke(); }
    ctx.save(); ctx.translate(l.x, l.y); ctx.rotate(swing); ctx.scale(size, size); ART.lantern(ctx, l.color); ctx.restore();
  }

  // Fireflies: more of them come out with every flower that opens
  const show = 5 + 21 * (won ? 1 : good / b.flowers.length);
  flies.forEach((f, k) => {
    f.a = (f.a || 0) + ((k < show ? 1 : 0) - (f.a || 0)) * slow * .4;
    const x = f.x + Math.sin(t * .31 * f.q + f.p) * 46, y = f.y + Math.cos(t * .23 * f.q + f.p * 2) * 38, blink = .35 + .65 * Math.max(0, Math.sin(t * 1.1 * f.q + f.p * 3));
    ART.glow(ctx, 4, x, y, 11, f.a * blink * .55); ctx.fillStyle = `rgba(255,244,190,${f.a * blink * .9})`; ctx.beginPath(); ctx.arc(x, y, 1.3, 0, TAU); ctx.fill();
  });
}

soundButton();
load(Math.min(LEVELS.length - 1, Math.max(0, save.lv | 0)), save.board);
requestAnimationFrame(frame);
