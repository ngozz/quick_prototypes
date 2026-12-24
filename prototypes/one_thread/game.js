/* One Thread: touch, coins, sound and drawing. The rules of sewing are in sim.js, the pictures in levels.js. */
const $ = id => document.getElementById(id), canvas = $('c'), g = canvas.getContext('2d'), TAU = Math.PI * 2;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const REVIVE = 40, UNDO = 5, FREE_UNDOS = 3;                               // prices in play coins, earned by finishing pictures

let save = { lv: 0, done: [], coins: 60, mute: false };
try { save = { ...save, ...JSON.parse(localStorage.getItem('one_thread')) }; } catch (e) { /* start fresh */ }
const store = () => { try { localStorage.setItem('one_thread', JSON.stringify(save)); } catch (e) { /* private window: play without saving */ } };

/* ---------- Sound ---------- */
let audio;
function wake() { if (save.mute) return; const AC = window.AudioContext || window.webkitAudioContext; if (!audio && AC) audio = new AC(); if (audio && audio.state === 'suspended') audio.resume(); }
function note(step, at = 0, vol = .12, long = .7, type = 'triangle') {
  if (save.mute || !audio) return;
  const f = 261.63 * 2 ** (([0, 2, 4, 7, 9][((step % 5) + 5) % 5] + 12 * Math.floor(step / 5)) / 12), t = audio.currentTime + at, o = audio.createOscillator(), v = audio.createGain();
  o.type = type; o.frequency.value = f; v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(vol, t + .008); v.gain.exponentialRampToValueAtTime(.0001, t + long);
  o.connect(v); v.connect(audio.destination); o.start(t); o.stop(t + long);
}
const buzz = ms => { if (!save.mute && navigator.vibrate && navigator.userActivation?.hasBeenActive) navigator.vibrate(ms); };

/* ---------- State ---------- */
let lv, L, b, state, path, left, full, undos, mode = 'play', endAt = 0, anchor = -1, aim = null, drag = null, touched = false, bad = 0;
let W, H, dpr, s, ox, oy, backdrop;

function load(n) {
  lv = n; L = LEVELS[n]; b = SIM.parse(L); state = SIM.fresh(); path = []; left = full = L.thread; undos = FREE_UNDOS; mode = 'play'; anchor = -1; aim = drag = null; touched = false;
  save.lv = n; store();
  document.body.classList.remove('over'); $('won').classList.remove('on'); $('lost').classList.remove('on');
  $('name').textContent = L.name; $('tip').textContent = L.tip; layout(); hud();
}
const holeAt = h => [ox + b.holes[h].x * s, oy + b.holes[h].y * s];
// Every line that could be sewn starting from hole h
const waysFrom = h => b.lines.flatMap((l, n) => [[l.a, false], [l.b, true]].filter(q => q[0] === h).map(q => ({ n, flip: q[1], ...SIM.move(b, state, n, q[1]) })));
const lineTo = (h, k) => waysFrom(h).find(w => { const l = b.lines[w.n]; return !(state.done >> w.n & 1) && (w.flip ? l.a : l.b) === k; });
const canMove = money => b.lines.some((_, n) => [false, true].some(f => { const m = SIM.move(b, state, n, f); return !m.why && (!money || m.cost <= left + 1e-6); }));

function sew(w) {
  if (w.why) { oops(w.why); return false; }
  if (w.cost > left + 1e-6) { oops('short'); return false; }
  const l = b.lines[w.n];
  path.push({ state, left, n: w.n, from: w.flip ? l.b : l.a, to: w.flip ? l.a : l.b, back: w.back ? state.at : -1, knot: w.knot, t: performance.now() });
  state = SIM.sew(b, state, w.n, w.flip); left -= w.cost; anchor = -1; aim = null; touched = true;
  note(path.length % 10, .1, .13); note(path.length % 10 + 5, .1, .04, .3, 'sine'); buzz(9);
  hud();
  if (SIM.finished(b, state)) win(); else if (!canMove(true)) lose();
  return true;
}
const WHY = { same: 'Come up through a different hole', button: 'The button is in the way', patch: 'Finish the patch first', short: 'Not enough thread for that' };
function oops(why) { if (!WHY[why]) return; toast(WHY[why]); note(-6, 0, .12, .25); buzz(25); bad = performance.now(); }
let toastTimer;
function toast(t) { const e = $('toast'); e.textContent = t; e.style.top = oy + 7.75 * s - 20 + 'px'; e.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => e.classList.remove('on'), 1500); }

function undo() {
  if (mode !== 'play' || !path.length) return;
  if (undos) undos--; else if (save.coins >= UNDO) { save.coins -= UNDO; store(); } else return;
  const p = path.pop(); state = p.state; left = p.left; anchor = -1; aim = null; note(-2, 0, .1, .3); hud();
}
function win() {
  mode = 'won'; endAt = performance.now() + 450;
  const first = !save.done.includes(lv), spare = Math.min(10, Math.floor(left)), earned = (first ? 15 : 5) + spare;
  if (first) save.done.push(lv);
  save.coins += earned; const todo = LEVELS.map((_, n) => n).filter(n => !save.done.includes(n)), next = lv + 1 < LEVELS.length ? lv + 1 : todo.length ? todo[0] : 0;
  save.lv = next; store();
  [0, 2, 4, 5, 7, 9, 10].forEach((k, i) => note(k, .5 + i * .09, .13, 1.4)); buzz([12, 70, 20]);
  $('wonTitle').textContent = todo.length ? L.name + ' finished' : 'Every picture finished'; $('wonText').textContent = `You earned ${earned} coins` + (spare ? `, ${spare} of them for spare thread` : '');
  $('next').textContent = todo.length ? 'Next picture' : 'See all pictures'; $('next').onclick = () => { wake(); todo.length ? load(next) : (load(next), openAll()); };
  const n = lv; setTimeout(() => { if (mode === 'won' && lv === n) { document.body.classList.add('over'); $('won').classList.add('on'); hud(); } }, calm.matches ? 300 : 1900);
}
let gift = 0;
function lose() {
  mode = 'lost'; const boxed = !canMove(false), todo = b.lines.filter((_, n) => !(state.done >> n & 1)).length;
  // A new thread can start anywhere, and there is always enough to finish, so nobody pays for nothing
  const need = SIM.best(b, { ...state, at: -1 }).cost; gift = Math.ceil(Math.max(need * 1.2 - left, full * .1));
  $('lostTitle').textContent = boxed ? 'No way through' : 'Out of thread';
  $('lostText').textContent = (todo === 1 ? 'Only one line to go' : `Only ${todo} lines to go`) + (save.coins < REVIVE ? `. A new thread costs ${REVIVE} coins` : '');
  $('revive').innerHTML = `Keep sewing, +${gift} thread <span class="coin"></span>${REVIVE}`; $('revive').disabled = save.coins < REVIVE;
  note(-4, .3, .14, .8); note(-6, .5, .14, 1);
  const n = lv; setTimeout(() => { if (mode === 'lost' && lv === n) { document.body.classList.add('over'); $('lost').classList.add('on'); } }, 700);
}
function revive() {
  if (mode !== 'lost' || save.coins < REVIVE) return;
  save.coins -= REVIVE; store(); left += gift; full = Math.max(full, left); state = { ...state, at: -1 }; mode = 'play'; path.forEach(p => { p.kept = true; });
  document.body.classList.remove('over'); $('lost').classList.remove('on'); toast('New thread: start anywhere'); note(5); note(7, .1); note(9, .2); hud();
}
function hud() {
  $('coins').textContent = save.coins;
  const c = L.colors[aim ? b.lines[aim.n].color : Math.max(0, state.color)], cost = aim && !aim.why ? aim.cost : 0, over = cost > left + 1e-6;
  document.documentElement.style.setProperty('--thread', c);
  $('left').style.width = Math.max(0, (left - (over ? left : cost)) / full * 100) + '%'; $('cost').style.width = Math.max(0, left) / full * 100 + '%';
  const w = 4 + 14 * Math.max(0, left / full); $('wound').setAttribute('width', w); $('wound').setAttribute('x', 17 - w / 2);
  $('num').textContent = Math.max(0, Math.floor(left - (over ? 0 : cost) + 1e-6)); $('spool').className = (over ? 'over ' : '') + (left / full < .2 ? 'low' : '');
  $('undo').innerHTML = undos ? `Undo <b>${undos}</b>` : `Undo <span class="coin"></span>${UNDO}`;
  $('undo').disabled = !path.length || path[path.length - 1].kept || !undos && save.coins < UNDO; $('reset').disabled = !path.length;
}

/* ---------- Touch: drag along a line, keep dragging to go on, or tap hole by hole ---------- */
const near = (x, y, r) => { let best = -1, d = r * s; b.holes.forEach((_, h) => { if (!waysFrom(h).some(w => w.why !== 'sewn')) return; const [a, c] = holeAt(h), q = Math.hypot(a - x, c - y); if (q < d) { d = q; best = h; } }); return best; };
function toLine(x, y, p, q) { const dx = q[0] - p[0], dy = q[1] - p[1], t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(p[0] + dx * t - x, p[1] + dy * t - y); }
function follow(x, y) {                                                    // finds the line the finger is moving along
  aim = null; if (anchor < 0) return;
  let d = .62 * s; const [ax, ay] = holeAt(anchor);
  if (Math.hypot(x - ax, y - ay) < .3 * s) { hud(); return; }
  for (const w of waysFrom(anchor)) { if (w.why === 'sewn') continue; const l = b.lines[w.n], q = toLine(x, y, holeAt(anchor), holeAt(w.flip ? l.a : l.b)); if (q < d) { d = q; aim = w; } }
  hud();
}
canvas.addEventListener('pointerdown', e => {
  wake(); if (mode !== 'play' || drag || e.button) return;
  const x = e.clientX, y = e.clientY, h = near(x, y, .62);
  drag = { id: e.pointerId, x, y }; try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ }
  if (h < 0) { anchor = -1; aim = null; hud(); return; }
  const w = anchor >= 0 && h !== anchor ? lineTo(anchor, h) : null;
  if (w) { if (!sew(w)) { anchor = -1; hud(); } return; }
  start(h);
});
function start(h) {
  const ways = waysFrom(h).filter(w => w.why !== 'sewn');
  if (ways.every(w => w.why)) { oops(ways[0].why); anchor = -1; hud(); return; }
  anchor = h; note(-5, 0, .05, .15, 'sine'); hud();
}
canvas.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id || mode !== 'play') return;
  const x = drag.x = e.clientX, y = drag.y = e.clientY;
  if (anchor >= 0) {
    follow(x, y);
    if (aim) { const l = b.lines[aim.n], [ex, ey] = holeAt(aim.flip ? l.a : l.b); if (Math.hypot(ex - x, ey - y) < .36 * s && !sew(aim)) { anchor = -1; aim = null; drag.stop = true; hud(); } return; }
  }
  if (drag.stop) return;
  const h = near(x, y, .36); if (h >= 0 && h !== anchor && waysFrom(h).some(w => !w.why)) { anchor = h; hud(); }
});
const up = e => { if (!drag || e.pointerId !== drag.id) return; drag = null; aim = null; hud(); };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);

$('undo').onclick = () => { wake(); undo(); }; $('reset').onclick = $('again').onclick = () => { wake(); load(lv); }; $('revive').onclick = () => { wake(); revive(); };
function soundButton() { $('sound').setAttribute('aria-label', save.mute ? 'Turn sound on' : 'Turn sound off'); $('sound').innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/>' + (save.mute ? '<path d="m16 9.500 5 5m0-5-5 5"/>' : '<path d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>') + '</svg>'; }
$('sound').onclick = () => { save.mute = !save.mute; store(); soundButton(); if (!save.mute) { wake(); note(5); } };
function openAll() {
  $('list').replaceChildren(...LEVELS.map((q, n) => { const e = document.createElement('button'), d = save.done.includes(n); e.textContent = `${n + 1}. ${q.name}`; e.className = d ? 'done' : ''; if (d) e.setAttribute('aria-label', q.name + ', finished'); if (n === lv) e.setAttribute('aria-current', 'true'); e.onclick = () => { $('all').close(); load(n); }; return e; }));
  $('all').showModal(); $('list').children[lv].focus();
}
$('menu').onclick = openAll; $('close').onclick = () => $('all').close(); $('all').onclick = e => { if (e.target === $('all')) $('all').close(); };
addEventListener('keydown', e => { if (!$('all').open && e.key.toLowerCase() === 'z') undo(); });
addEventListener('resize', layout);

/* ---------- Drawing ---------- */
function layout() {
  W = innerWidth; H = innerHeight; dpr = Math.min(2, devicePixelRatio || 1); canvas.width = W * dpr; canvas.height = H * dpr;
  const y0 = $('top').getBoundingClientRect().bottom + 8, y1 = $('low').getBoundingClientRect().top - 12;
  s = Math.min((W - 20) / 7.3, (y1 - y0) / 8.3, 82); ox = W / 2 - 3 * s; oy = (y0 + y1) / 2 - 3.5 * s;
  backdrop = document.createElement('canvas'); backdrop.width = canvas.width; backdrop.height = canvas.height;
  const q = backdrop.getContext('2d'); q.scale(dpr, dpr);
  q.fillStyle = '#17131a'; q.fillRect(0, 0, W, H);
  const x = ox - .65 * s, y = oy - .65 * s, w = 7.3 * s, h = 8.3 * s;
  q.fillStyle = '#0c090e'; q.beginPath(); q.roundRect(x, y + s * .1, w, h, s * .35); q.fill();
  q.beginPath(); q.roundRect(x, y, w, h, s * .35); q.fillStyle = '#51455a'; q.fill(); q.save(); q.clip();
  for (let k = 0; k < w + h; k += 4) { q.fillStyle = k % 8 ? '#ffffff08' : '#00000012'; q.fillRect(x + k, y, 2, h); q.fillRect(x, y + k, w, 2); }
  q.restore(); q.strokeStyle = '#8a7a94'; q.lineWidth = 2; q.setLineDash([s * .16, s * .12]); q.beginPath(); q.roundRect(x + s * .14, y + s * .14, w - s * .28, h - s * .28, s * .25); q.stroke();
}
const poly = t => { g.beginPath(); t.split(' ').forEach(p => g.lineTo(+p[0], +p[1])); g.closePath(); };
const seg = (p, q, k = 1, sag = 0) => { const x = p.x + (q.x - p.x) * k, y = p.y + (q.y - p.y) * k; g.beginPath(); g.moveTo(p.x, p.y); g.quadraticCurveTo((p.x + x) / 2 - (y - p.y) * sag, (p.y + y) / 2 + (x - p.x) * sag, x, y); };
function thread(p, q, color, k, sag) {
  seg(p, q, k, sag); g.lineCap = 'round'; g.lineWidth = .2; g.strokeStyle = '#0006'; g.stroke(); g.lineWidth = .145; g.strokeStyle = color; g.stroke();
  g.lineWidth = .05; g.strokeStyle = '#ffffff80'; g.setLineDash([.05, .09]); g.lineCap = 'butt'; g.stroke(); g.setLineDash([]);
}
const clamp = v => Math.max(0, Math.min(1, v)), out = v => 1 - (1 - v) ** 3;
function frame(now) {
  requestAnimationFrame(frame);
  const t = calm.matches ? 0 : now / 1000, won = mode === 'won' ? (calm.matches ? 9 : (now - endAt) / 1000) : -1, bloom = clamp((won - .45) * 2);
  g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(backdrop, 0, 0); g.setTransform(dpr * s, 0, 0, dpr * s, ox * dpr, oy * dpr); g.lineJoin = 'round';
  g.save();
  if (bloom > 0 && !calm.matches) {                                        // the finished picture comes alive
    const u = won - .45, m = L.move;
    if (m === 'beat') { const k = 1 + .035 * Math.sin(u * 5) * bloom; g.translate(3, 3.5); g.scale(k, k); g.translate(-3, -3.5); }
    if (m === 'sway') { g.translate(3, 7); g.rotate(.05 * Math.sin(u * 2.2) * bloom); g.translate(-3, -7); }
    if (m === 'boat') { g.translate(3, 6 + .1 * Math.sin(u * 2.6)); g.rotate(.06 * Math.sin(u * 1.7) * bloom); g.translate(-3, -6); }
    if (m === 'drive') g.translate(.16 * Math.sin(u * 1.6), -.05 * Math.abs(Math.sin(u * 9)));
  }
  (L.patches || []).forEach(p => { poly(p.area); g.fillStyle = p.felt; g.fill(); g.lineWidth = .34; g.strokeStyle = p.felt; g.stroke(); });
  if (bloom > 0) L.fill.forEach(([c, a, y, r], k) => { const v = out(clamp(bloom * 1.6 - k * .15)); g.globalAlpha = v; g.fillStyle = c; if (r) { g.beginPath(); g.arc(a, y, r * v, 0, TAU); } else poly(a); g.fill(); g.globalAlpha = 1; });

  // Lines still to sew, then the thread behind the cloth
  b.lines.forEach((l, n) => { if (state.done >> n & 1) return; const p = b.holes[l.a], q = b.holes[l.b], shut = state.patch >= 0 && l.patch !== state.patch; g.globalAlpha = shut ? .2 : .85; seg(p, q); g.lineCap = 'round'; g.lineWidth = .075; g.strokeStyle = L.colors[l.color]; g.setLineDash([.03, .17]); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; });
  const back = (p, q, c, a, k = 1) => { seg(p, q, k); g.lineCap = 'butt'; g.lineWidth = .07; g.globalAlpha = a; g.strokeStyle = c; g.setLineDash([.13, .1]); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; };
  if (won < .6) path.forEach(p => { if (p.back >= 0) back(b.holes[p.back], b.holes[p.from], L.colors[b.lines[p.n].color], .42 * (1 - clamp(won * 2)), calm.matches ? 1 : clamp((now - p.t) / 110)); });

  // Holes. The ones the needle can come up through are bright
  if (won < .5) b.holes.forEach((p, h) => {
    const ways = waysFrom(h).filter(w => w.why !== 'sewn'), open = mode === 'play' && ways.some(w => !w.why);
    g.beginPath(); g.arc(p.x, p.y, open ? .15 + (touched ? .02 : .035) * Math.sin(t * 4) : .09, 0, TAU); g.fillStyle = open ? '#f6ede4' : '#2a212e'; g.fill();
    if (open) { g.beginPath(); g.arc(p.x, p.y, .07, 0, TAU); g.fillStyle = '#2a212e'; g.fill(); }
  });

  path.forEach((p, k) => {
    const age = calm.matches ? 1 : clamp((now - p.t - (p.back >= 0 ? 100 : 0)) / 170), pull = won > -1 && won < 0 ? 0 : won >= 0 ? clamp(won * 3 - k / path.length) : 0;
    if (age > 0) thread(b.holes[p.from], b.holes[p.to], L.colors[b.lines[p.n].color], out(age), .13 / b.lines[p.n].len * (k % 2 ? 1 : -1) * (1 - pull) * age);
  });
  if (L.move === 'twinkle' && bloom > 0) path.forEach((p, k) => { if (b.lines[p.n].color) { const a = b.holes[p.from], q = b.holes[p.to]; g.globalAlpha = .3 + .3 * Math.sin(t * 5 + k * 2); g.fillStyle = L.colors[1]; g.beginPath(); g.arc((a.x + q.x) / 2, (a.y + q.y) / 2, .3, 0, TAU); g.fill(); g.globalAlpha = 1; } });

  const stuck = now - bad < 400;
  b.buttons.forEach((o, k) => {
    g.save(); g.translate(o.x + (stuck && !calm.matches ? .05 * Math.sin(now / 25) : 0), o.y); if (bloom > 0 && L.move === 'drive') g.rotate(.16 * Math.sin((won - .45) * 1.6) / o.r * 2);
    const r = Math.max(.42, o.r - .12); g.beginPath(); g.arc(0, .06, r, 0, TAU); g.fillStyle = '#0007'; g.fill(); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fillStyle = '#4fb3a5'; g.fill(); g.beginPath(); g.arc(0, 0, r * .74, 0, TAU); g.fillStyle = '#3c9487'; g.fill();
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.beginPath(); g.arc(x * r * .24, y * r * .24, r * .12, 0, TAU); g.fillStyle = '#17312d'; g.fill(); }
    g.restore();
  });
  if (L.face && bloom > 0) { g.save(); g.translate(L.face[0], L.face[1]); g.scale(out(bloom), out(bloom)); g.fillStyle = g.strokeStyle = '#53290a'; for (const d of [-1, 1]) { g.beginPath(); g.ellipse(d * .5, -.2, .13, Math.sin(t * 1.3) > .97 ? .02 : .19, 0, 0, TAU); g.fill(); } g.lineWidth = .11; g.lineCap = 'round'; g.beginPath(); g.arc(0, .1, .55, .35, Math.PI - .35); g.stroke(); g.restore(); }
  g.restore();

  // The needle, and a preview of the next stitch
  if (mode === 'play') {
    const c = L.colors[aim ? b.lines[aim.n].color : anchor >= 0 && waysFrom(anchor).some(w => !w.why && !w.knot) || state.color < 0 ? Math.max(0, state.color) : state.color];
    if (state.at >= 0) { const p = b.holes[state.at]; g.beginPath(); g.arc(p.x, p.y, .21, 0, TAU); g.lineWidth = .06; g.strokeStyle = L.colors[state.color]; g.stroke(); }
    if (anchor >= 0) {
      const p = b.holes[anchor], knot = aim ? aim.knot : waysFrom(anchor).every(w => w.why || w.knot);
      if (state.at >= 0 && !knot) back(b.holes[state.at], p, c, .9);
      let n = { x: p.x, y: p.y };
      if (drag) { const x = (drag.x - ox) / s, y = (drag.y - oy) / s; if (aim) { const l = b.lines[aim.n], q = b.holes[aim.flip ? l.a : l.b], d = clamp(((x - p.x) * (q.x - p.x) + (y - p.y) * (q.y - p.y)) / l.len ** 2); n = { x: p.x + (q.x - p.x) * d, y: p.y + (q.y - p.y) * d }; } }
      if (n.x !== p.x || n.y !== p.y) thread(p, n, aim && aim.cost > left + 1e-6 ? '#ff5b5b' : c, 1, 0);
      else for (const w of waysFrom(anchor)) if (!w.why) { const l = b.lines[w.n]; g.globalAlpha = .35 + .15 * Math.sin(t * 6); seg(p, b.holes[w.flip ? l.a : l.b]); g.lineWidth = .16; g.lineCap = 'round'; g.strokeStyle = L.colors[l.color]; g.stroke(); g.globalAlpha = 1; }
      needle(n.x, n.y);
    }
    if (!touched && lv === 0 && !drag && anchor < 0) {                     // first ever move: show the gesture
      const l = b.lines[0], p = b.holes[l.a], q = b.holes[l.b], k = calm.matches ? .5 : clamp((t % 1.8) * 1.2 - .2), x = p.x + (q.x - p.x) * k, y = p.y + (q.y - p.y) * k;
      thread(p, { x, y }, L.colors[0], 1, 0); g.save(); g.translate(x + .05, y + .1); g.scale(.017, .017); g.rotate(-.3); g.fillStyle = '#ffe0c4'; g.strokeStyle = '#4b2f22'; g.lineWidth = 4; g.beginPath(); g.moveTo(-9, 0); g.bezierCurveTo(-9, -12, 9, -12, 9, 0); g.lineTo(9, 32); g.quadraticCurveTo(38, 28, 38, 50); g.lineTo(38, 72); g.quadraticCurveTo(34, 102, 6, 102); g.quadraticCurveTo(-18, 100, -28, 80); g.lineTo(-40, 58); g.quadraticCurveTo(-38, 42, -26, 50); g.lineTo(-9, 64); g.closePath(); g.fill(); g.stroke(); g.restore();
    }
  }
}
function needle(x, y) { g.save(); g.translate(x, y); g.rotate(-.75); g.lineCap = 'round'; g.lineWidth = .12; g.strokeStyle = '#0006'; g.beginPath(); g.moveTo(.06, .05); g.lineTo(1.05, .05); g.stroke(); g.lineWidth = .085; g.strokeStyle = '#e8f1f6'; g.beginPath(); g.moveTo(0, 0); g.lineTo(1, 0); g.stroke(); g.lineWidth = .03; g.strokeStyle = '#5b6970'; g.beginPath(); g.moveTo(.76, 0); g.lineTo(.92, 0); g.stroke(); g.restore(); }

soundButton(); load(Math.max(0, Math.min(LEVELS.length - 1, save.lv | 0))); requestAnimationFrame(frame);
