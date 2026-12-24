/* Snap Band: dragging, the band, sound and drawing. The rules are in sim.js, the levels in levels.js. */
const $ = id => document.getElementById(id), canvas = $('c'), ctx = canvas.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)');
const HUE = { r: '#ff5964', b: '#4d9bff', y: '#ffd23f', g: '#4fce7b' }, WORD = { r: 'red', b: 'blue', y: 'yellow', g: 'green' }, TAU = Math.PI * 2;
let save = { lv: 0, done: [], mute: false };
try { save = { ...save, ...JSON.parse(localStorage.getItem('snap_band')) }; } catch (e) { /* start fresh */ }
const store = () => { try { localStorage.setItem('snap_band', JSON.stringify(save)); } catch (e) { /* private window: play without saving */ } };

/* ---------- Sound ---------- */
let audio;
function wake() { if (save.mute) return; const AC = window.AudioContext || window.webkitAudioContext; if (!audio && AC) audio = new AC(); if (audio && audio.state === 'suspended') audio.resume(); }
function tone(f, to, long, vol, type = 'triangle', at = 0) {
  if (save.mute || !audio) return;
  const t = audio.currentTime + at, o = audio.createOscillator(), g = audio.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + long);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + long); o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + long);
}
const stretch = n => tone(170 + n * 34, 220 + n * 40, .13, .16), twang = () => { tone(420, 90, .28, .22, 'sawtooth'); tone(840, 130, .12, .12); };
const pop = k => tone(330 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19][Math.min(8, k)] / 12), 700, .12, .2, 'sine', k * .035), thud = () => tone(150, 70, .22, .2);
const buzz = ms => { if (!save.mute && navigator.vibrate && navigator.userActivation?.hasBeenActive !== false) navigator.vibrate(ms); };

/* ---------- State ---------- */
let lv, L, s, W, H, dpr, d, ox, oy, look = new Map(), drag = null, bd = null, loose = null, busy = 0, bits = [], words = [], shakeT = 0, timer = [];
const X = x => ox + x * d, Y = y => oy - y * d, later = (ms, f) => timer.push(setTimeout(f, ms));

function load(n) {
  timer.forEach(clearTimeout); timer = []; lv = n; L = LEVELS[n]; s = SIM.start(L); drag = bd = loose = null; busy = 0; bits = []; words = [];
  $('name').textContent = L.name; $('tip').textContent = L.tip; save.lv = n; store(); if ($('end').open) $('end').close();
  hud(); layout(); look.clear();
  for (const q of SIM.all(s)) look.set(q.b.id, { x: q.x, y: q.y + (calm.matches ? 0 : 9 + q.r * .5), vx: 0, vy: 0, sx: 0, sy: 0 });
}
const dot = (k, t = '') => `<span class="dot" style="background:${k === 'any' ? 'conic-gradient(#ff5964 0 33%,#4d9bff 0 66%,#ffd23f 0)' : HUE[k]}">${t}</span>`;
function hud() {
  $('goal').innerHTML = L.orders ? L.orders.slice(s.order, s.order + 2).map((o, i) => `<span class="card ${i ? 'later' : ''}" aria-label="${Object.entries(o).map(([k, n]) => n + ' ' + WORD[k]).join(' and ')}">${Object.entries(o).map(([k, n]) => dot(k).repeat(n)).join('')}</span>`).join('') + (s.order >= L.orders.length ? '<span class="chip done">All done</span>' : L.orders.length - s.order > 2 ? `<span class="more">+${L.orders.length - s.order - 2}</span>` : '')
    : Object.entries(L.goal).map(([k, n]) => `<span class="chip ${(s.got[k] || 0) >= n ? 'done' : ''}">${dot(k)}${Math.min(n, s.got[k] || 0)} / ${n}</span>`).join('');
  $('snaps').firstChild.textContent = s.left; $('snaps').classList.toggle('low', s.left <= 2);
}
function layout() {
  W = innerWidth; H = innerHeight; dpr = Math.min(2, devicePixelRatio || 1); canvas.width = W * dpr; canvas.height = H * dpr;
  const top = $('top').getBoundingClientRect().bottom + 12, wide = (SIM.COLS - 1) * SIM.DX + 1;
  d = Math.min((W - 30) / wide, (H - top - 30) / (SIM.ROWS + .1), 74);
  ox = W / 2 - (SIM.COLS - 1) * SIM.DX * d / 2; oy = Math.min(H - 24, top + (H - top - 20 + SIM.ROWS * d) / 2) - d / 2;
}

/* ---------- Dragging ---------- */
const under = (x, y, near) => { let best = null, q = near; for (const o of SIM.all(s)) { const e = Math.hypot(X(o.x) - x, Y(o.y) - y) / d; if (e < q) { q = e; best = o; } } return best; };
function choose(o) {
  if (!o || o.b.k === 'bomb') return;
  const i = drag.list.findIndex(q => q.b.id === o.b.id), n = drag.list.length;
  if (i >= 0) { if (i === n - 2 && (bd.bad.length || bd.stuck)) { drag.list.pop(); refresh(-1); } return; }   // sliding back lets go of a ball that spoiled the band
  const need = SIM.want(s), same = !n || drag.list.every(q => q.b.k === o.b.k);
  if (n && bd.inside.some(q => q.b.id === o.b.id) && !need) return;
  if (!same && !(need && (bd.count[o.b.k] || 0) < (need[o.b.k] || 0))) return;
  if (same && n && need && !(need[o.b.k] > (bd.count[o.b.k] || 0)) && Object.keys(bd.count).length > 1) return;
  const from = n ? drag.list[n - 1] : o; o.ax = from.ax ?? o.x; o.ay = from.ay ?? o.y; drag.list.push(o); refresh(1);
}
function refresh(way) { bd = SIM.band(s, drag.list.map(q => [q.c, q.r])); drag.kick = way * .12; stretch(bd.inside.length + (way < 0 ? -1 : 0)); if (way > 0) buzz(6); }
canvas.addEventListener('pointerdown', e => { wake(); if (busy || drag || e.button) return; const o = under(e.clientX, e.clientY, .62); if (!o || o.b.k === 'bomb') return; drag = { id: e.pointerId, list: [], x: e.clientX, y: e.clientY, kick: 0, r: .3 }; try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ } choose(o); });
canvas.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  const n = Math.ceil(Math.hypot(e.clientX - drag.x, e.clientY - drag.y) / (d * .3)) || 1, x = drag.x, y = drag.y;
  for (let k = 1; k <= n; k++) choose(under(x + (e.clientX - x) * k / n, y + (e.clientY - y) * k / n, .42));
  drag.x = e.clientX; drag.y = e.clientY;
});
function release(e, cancel) {
  if (!drag || e.pointerId !== drag.id) return;
  const g = drag, b = bd; drag = null; bd = null;
  if (cancel) return;
  if (!b.ok) { loose = { g, b, t: 0 }; if (g.list.length > 1) { thud(); buzz([10, 40, 10]); } b.bad.forEach(q => { look.get(q.b.id).no = .4; });
    if (g.list.length > 1) say(b.stuck ? 'A peg is in the way' : b.bad.length ? 'Something else is inside' : SIM.want(s) ? 'Match the card, or 3 of one color' : 'Needs 3 or more', X(b.inside[0].x), Y(b.inside[0].y) - d); return; }
  fire(g, b);
}
canvas.addEventListener('pointerup', e => release(e, false)); canvas.addEventListener('pointercancel', e => release(e, true));

function fire(g, b) {
  busy = 1; loose = { g, b, t: 0, ok: true }; twang(); buzz([14, 30, 24]);
  later(calm.matches ? 60 : 190, () => {
    const out = SIM.snap(s, b), n = b.inside.length, cx = b.inside.reduce((a, q) => a + q.x, 0) / n, cy = b.inside.reduce((a, q) => a + q.y, 0) / n;
    b.inside.forEach((q, k) => { pop(k); burst(q.x, q.y, HUE[q.b.k], 9); look.delete(q.b.id); }); out.doused.forEach(q => { burst(q.x, q.y, '#9fd8ff', 14); look.delete(q.b.id); say('Fuse out!', X(q.x), Y(q.y)); });
    if (!calm.matches) shakeT = .12 + n * .02;
    say(out.order ? 'Order done!' : out.free ? n + '! Free snap' : '+' + n, X(cx), Y(cy) - d * .4, true);
    for (const q of SIM.all(s)) { const p = look.get(q.b.id); if (!p) { const up = out.fell.filter(id => s.cols[q.c].some(o => o.id === id)).length; look.set(q.b.id, { x: q.x, y: q.y + (calm.matches ? 0 : up + 1.5), vx: 0, vy: 0, sx: 0, sy: 0 }); }
      else if (!calm.matches && !out.fell.includes(q.b.id)) { const u = Math.hypot(p.x - cx, p.y - cy) || 1; if (u < 3.2) { p.vx += (p.x - cx) / u * 5 / u; p.vy += (p.y - cy) / u * 5 / u; } } }
    hud(); if (out.blew) { burst(out.blew.x, out.blew.y, '#ffb454', 50); tone(120, 30, .7, .4, 'sawtooth'); shakeT = .5; }
    if (s.won || s.lost) { later(900, finish); return; }
    later(calm.matches ? 80 : 330, () => { busy = 0; if (!drag && !SIM.moves(s, 150).length) { for (let k = 0; k < 9 && !SIM.moves(s, 150).length; k++) SIM.shake(s); shakeT = .4; say('Shake!', W / 2, Y(4), true); } });
  });
}
function finish() {
  if (s.won) { if (!save.done.includes(lv)) save.done.push(lv); store(); [0, 2, 4, 7].forEach(k => pop(k + 1)); }
  const last = lv === LEVELS.length - 1;
  $('endTitle').textContent = s.won ? (last ? 'That was the last one!' : 'Snapped it!') : s.lost === 'bomb' ? 'Boom!' : 'Out of snaps';
  $('endText').textContent = s.won ? (s.left ? s.left + (s.left === 1 ? ' snap' : ' snaps') + ' to spare.' : 'With your very last snap.') : s.lost === 'bomb' ? 'A fuse ran out. Pop a band right next to a bomb to put it out.' : 'Bands of 6 or more give a snap back.';
  if (!s.won && L.orders && s.lost === 'snaps') $('endText').textContent = (L.orders.length - s.order) + ' to go. Use spare snaps to bring the right colors together.';
  $('next').textContent = s.won ? (last ? 'See all levels' : 'Next level') : 'Try again';
  $('next').onclick = () => { wake(); $('end').close(); if (!s.won) load(lv); else if (last) openLevels(); else load(lv + 1); };
  $('again').hidden = !s.won; $('end').showModal();
}
$('again').onclick = () => load(lv); $('restart').onclick = () => { wake(); load(lv); }; $('end').oncancel = e => e.preventDefault();
function soundButton() { $('sound').setAttribute('aria-label', save.mute ? 'Turn sound on' : 'Turn sound off'); $('sound').innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/>' + (save.mute ? '<path d="m16 9.500 5 5m0-5-5 5"/>' : '<path d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>') + '</svg>'; }
$('sound').onclick = () => { save.mute = !save.mute; store(); soundButton(); if (!save.mute) { wake(); pop(2); } };
function openLevels() {
  $('list').replaceChildren(...LEVELS.map((l, n) => { const e = document.createElement('button'); e.innerHTML = `<span>${n + 1}. ${l.name}</span><i>${save.done.includes(n) ? 'Done' : ''}</i>`; if (n === lv) e.setAttribute('aria-current', 'true'); e.onclick = () => { $('levels').close(); load(n); }; return e; }));
  $('levels').showModal(); $('list').children[lv].focus();
}
$('menu').onclick = openLevels; $('close').onclick = () => $('levels').close(); $('levels').onclose = () => { if ((s.won || s.lost) && !$('end').open && busy) finish(); };
addEventListener('resize', layout);

/* ---------- Drawing ---------- */
function burst(x, y, color, n) { if (calm.matches) n = 3; for (let k = 0; k < n; k++) { const a = Math.random() * TAU, v = 2 + Math.random() * 5; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 2, t: 1, color, r: .04 + Math.random() * .08 }); } }
function say(t, x, y, big) { words.push({ t, x: Math.max(90, Math.min(W - 90, x)), y, big, a: 1 }); }
function face(r, mood) {
  ctx.fillStyle = '#231a2e'; for (const q of [-1, 1]) { ctx.beginPath(); if (mood === 'eek') ctx.arc(q * r * .3, -r * .1, r * .15, 0, TAU); else ctx.arc(q * r * .3, -r * .08, r * .1, 0, TAU); ctx.fill(); }
  ctx.strokeStyle = '#231a2e'; ctx.lineWidth = r * .09; ctx.lineCap = 'round'; ctx.beginPath();
  if (mood === 'eek') { ctx.arc(0, r * .32, r * .13, 0, TAU); } else { ctx.arc(0, r * .1, r * .26, .3, Math.PI - .3); } ctx.stroke();
}
function ball(p, b, mood) {
  const r = d * .455; ctx.save(); ctx.translate(X(p.x + p.sx) + (p.no ? Math.sin(p.no * 60) * 4 : 0), Y(p.y + p.sy));
  const sq = Math.max(-.16, Math.min(.16, p.vy * .012)); ctx.scale(1 - sq, 1 + sq); if (p.scale) ctx.scale(p.scale, p.scale);
  if (b.k === 'bomb') {
    ctx.fillStyle = b.fuse <= 1 && Math.sin(performance.now() / 90) > 0 ? '#7a2730' : '#120f1c'; ctx.beginPath(); ctx.arc(0, r * .06, r * .92, 0, TAU); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#6d6288'; ctx.stroke();
    ctx.strokeStyle = '#c79a62'; ctx.lineWidth = r * .14; ctx.beginPath(); ctx.moveTo(r * .3, -r * .75); ctx.quadraticCurveTo(r * .5, -r * 1.1, r * .75, -r * .85); ctx.stroke();
    ctx.fillStyle = '#ffcf5c'; ctx.beginPath(); ctx.arc(r * .78, -r * .85, r * (.17 + .06 * Math.sin(performance.now() / 70)), 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = `700 ${r * .95}px 'Trebuchet MS', sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(b.fuse, 0, r * .12);
  } else {
    ctx.fillStyle = HUE[b.k]; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,.13)'; ctx.beginPath(); ctx.arc(0, 0, r, .25, Math.PI - .25); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.ellipse(-r * .38, -r * .52, r * .24, r * .14, -.5, 0, TAU); ctx.fill();
    face(r, mood);
  }
  ctx.restore();
}
const layer = document.createElement('canvas'), lc = layer.getContext('2d');
function paint(poly, alpha, passes) {                                        // draws on a layer of its own, so overlapping strokes don't show
  if (layer.width !== canvas.width || layer.height !== canvas.height) { layer.width = canvas.width; layer.height = canvas.height; }
  lc.setTransform(1, 0, 0, 1, 0, 0); lc.globalCompositeOperation = 'source-over'; lc.clearRect(0, 0, layer.width, layer.height); lc.setTransform(dpr, 0, 0, dpr, 0, 0); lc.lineJoin = lc.lineCap = 'round';
  for (const [w, c] of passes) {
    lc.globalCompositeOperation = c ? 'source-over' : 'destination-out'; lc.fillStyle = lc.strokeStyle = c || '#000'; lc.lineWidth = Math.max(1, w); lc.beginPath();
    poly.forEach((p, k) => k ? lc.lineTo(X(p[0]), Y(p[1])) : lc.moveTo(X(p[0]), Y(p[1]))); if (poly.length === 1) lc.lineTo(X(poly[0][0]) + .1, Y(poly[0][1])); lc.closePath(); lc.stroke(); lc.fill();
  }
  ctx.save(); ctx.globalAlpha = alpha; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(layer, 0, 0); ctx.restore();
}
const drawBand = (poly, r, thick, color, alpha, edge) => paint(poly, alpha, [[2 * r * d + thick * 2, edge], [2 * r * d + thick * 1.1, color], [2 * r * d, '']]);   // a thick outline with its middle cut out

let last = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.034, (now - last) / 1000 || 0), soft = calm.matches ? 1 : 1 - Math.exp(-dt * 22); last = now;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#1b1628'; ctx.fillRect(0, 0, W, H);
  if (shakeT > 0) { shakeT -= dt; if (!calm.matches) ctx.translate((Math.random() - .5) * shakeT * 26, (Math.random() - .5) * shakeT * 26); }
  const bx = X(0) - d * .58, bw = ((SIM.COLS - 1) * SIM.DX + 1.16) * d, by = Y(SIM.ROWS - .42), bh = Y(-.58) - by;
  ctx.fillStyle = '#2c2540'; ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, d * .4); ctx.fill(); ctx.strokeStyle = '#4a4069'; ctx.lineWidth = 3; ctx.stroke();

  // The band follows the balls and leans a little toward the finger
  let poly = null, R = .5, thick = 7, color = '#ffb454', edge = '#b97220', alpha = 1; const pegs = (L.pegs || []).map(([c, r]) => [SIM.px(c), SIM.py(c, r)]);
  if (drag) {
    for (const q of drag.list) { q.ax += (q.x - q.ax) * soft; q.ay += (q.y - q.ay) * soft; }
    const z = drag.list[drag.list.length - 1], fx = (drag.x - ox) / d - z.x, fy = (oy - drag.y) / d - z.y, f = Math.hypot(fx, fy) || 1, pull = Math.min(.26, f * .4) / f, pts = drag.list.map(q => [q.ax, q.ay]);
    pts.push([z.ax + fx * pull, z.ay + fy * pull]); poly = SIM.loop(pts, pegs).poly; if (poly.length < 1) poly = [[z.ax, z.ay]];
    drag.v = (drag.v || 0) + (-(drag.kick) * 420 - (drag.v || 0) * 16) * dt; drag.kick += drag.v * dt; if (calm.matches) drag.kick = 0; R = .5 + drag.kick; thick = Math.max(4.5, 9 - drag.list.length * .5);
    if (bd.bad.length || bd.stuck) { color = '#ff6b6b'; edge = '#7d1f2a'; } else if (bd.ok) { color = '#fff3d6'; edge = '#ffb454'; thick += 1; }
    paint(poly, bd.ok ? .32 : .18, [[2 * R * d, bd.bad.length || bd.stuck ? '#ff5a5a' : bd.ok ? '#ffdc96' : '#ffb454']]);
  }
  const live = drag ? bd : null, inside = new Set(live ? live.inside.map(q => q.b.id) : []), bad = new Set(live ? live.bad.map(q => q.b.id) : []);
  let squeeze = 0;
  if (loose) { loose.t += dt / (loose.ok ? .19 : .24); const k = Math.min(1, loose.t); if (loose.ok) { squeeze = k * k; if (loose.t > 1.9) { loose = null; squeeze = 0; } } else if (k >= 1) loose = null; }
  const mx = loose && loose.ok ? loose.b.inside.reduce((a, q) => a + q.x, 0) / loose.b.inside.length : 0, my = loose && loose.ok ? loose.b.inside.reduce((a, q) => a + q.y, 0) / loose.b.inside.length : 0;

  for (const g of pegs) { ctx.fillStyle = '#120f1c'; ctx.beginPath(); ctx.arc(X(g[0]), Y(g[1]) + 3, d * .17, 0, TAU); ctx.fill(); ctx.fillStyle = '#cfd6e6'; ctx.beginPath(); ctx.arc(X(g[0]), Y(g[1]), d * .16, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(X(g[0]) - d * .04, Y(g[1]) - d * .05, d * .05, 0, TAU); ctx.fill(); }
  ctx.save(); ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, d * .4); ctx.clip();
  for (const q of SIM.all(s)) {
    const p = look.get(q.b.id); if (!p) continue;
    if (calm.matches) { p.x = q.x; p.y = q.y; } else for (let h = dt; h > 0; h -= .012) { const e = Math.min(h, .012); p.vx += ((q.x - p.x) * 190 - p.vx * 17) * e; p.vy += ((q.y - p.y) * 150 - p.vy * 15) * e; p.vy = Math.max(-26, p.vy); p.x += p.vx * e; p.y += p.vy * e; }
    let tx = 0, ty = 0;
    if (poly && !inside.has(q.b.id)) {                                        // the band nudges its neighbors aside
      const e = poly.reduce((a, v, i) => { const w = poly[(i + 1) % poly.length], ux = w[0] - v[0], uy = w[1] - v[1], l = ux * ux + uy * uy, k = l ? Math.max(0, Math.min(1, ((q.x - v[0]) * ux + (q.y - v[1]) * uy) / l)) : 0, cx = q.x - v[0] - k * ux, cy = q.y - v[1] - k * uy, m = Math.hypot(cx, cy); return m < a.m ? { m, cx, cy } : a; }, { m: 9, cx: 0, cy: 0 });
      const over = R + .5 - e.m; if (over > 0 && e.m > .01) { tx = e.cx / e.m * over * .55; ty = e.cy / e.m * over * .55; }
    }
    p.sx += (tx - p.sx) * soft; p.sy += (ty - p.sy) * soft; if (p.no) p.no = Math.max(0, p.no - dt);
    const mine = squeeze && loose.b.inside.some(o => o.b.id === q.b.id); if (mine) { p.sx = (mx - q.x) * squeeze * .42; p.sy = (my - q.y) * squeeze * .42; p.scale = 1 - squeeze * .12; }
    ball(p, q.b, bad.has(q.b.id) || mine || p.no ? 'eek' : '');
    if (bad.has(q.b.id)) { const x = X(q.x), y = Y(q.y), r = d * .42; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); ctx.fillStyle = '#e5384a'; ctx.beginPath(); ctx.arc(x + r * .72, y - r * .72, d * .16, 0, TAU); ctx.fill(); ctx.lineWidth = 2.5; ctx.beginPath(); const u = d * .065; ctx.moveTo(x + r * .72 - u, y - r * .72 - u); ctx.lineTo(x + r * .72 + u, y - r * .72 + u); ctx.moveTo(x + r * .72 + u, y - r * .72 - u); ctx.lineTo(x + r * .72 - u, y - r * .72 + u); ctx.stroke(); }
  }
  ctx.restore();
  if (live && live.stuck) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(X(live.stuck[0]), Y(live.stuck[1]), d * .28, 0, TAU); ctx.stroke(); }
  if (loose) {
    const k = Math.min(1, loose.t), b = loose.b, ps = b.poly; let c = [0, 0]; ps.forEach(p => { c[0] += p[0] / ps.length; c[1] += p[1] / ps.length; });
    if (loose.ok) { if (loose.t < 1) { const q = 1 - .42 * k * k; poly = ps.map(p => [mx + (p[0] - mx) * q, my + (p[1] - my) * q]); R = .5 - .04 * k; thick = 7 + 6 * k; color = '#fff3d6'; } else { const u = loose.t - 1; poly = ps.map(p => [mx + (p[0] - mx) * (.5 + u * 1.5), my + (p[1] - my) * (.5 + u * 1.5)]); R = .45 + u * .5; thick = 8 * (1 - u); alpha = 1 - u / .9; color = '#fff3d6'; } }
    else { const q = 1 - k; poly = ps.map(p => [c[0] + (p[0] - c[0]) * q, c[1] + (p[1] - c[1]) * q]); R = .5 * q; alpha = q; color = '#ff6b6b'; edge = '#7d1f2a'; }
  }
  if (poly && alpha > .02) drawBand(poly, R, Math.max(1, thick), color, alpha, edge);

  if (live && drag.list.length) {                                             // what is in the band right now, just above the finger
    const o = live.ok && !live.fits ? null : SIM.want(s), x = Math.max(50, Math.min(W - 50, drag.x)), y = Math.max(by - 6, drag.y - d * 1.55);
    ctx.font = "700 20px 'Trebuchet MS', sans-serif"; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const parts = o ? Object.keys(o).map(k => [k, (live.count[k] || 0) + '/' + o[k]]) : [[live.inside[0].b.k, String(live.inside.filter(q => q.b.k === live.inside[0].b.k).length)]], w = parts.length * 58 + (o ? 8 : 4);
    ctx.fillStyle = live.ok ? '#256b40' : live.bad.length || live.stuck ? '#7d1f2a' : '#120f1cdd'; ctx.beginPath(); ctx.roundRect(x - w / 2, y - 18, w, 36, 18); ctx.fill();
    parts.forEach(([k, v], i) => { const c = x + (i - (parts.length - 1) / 2) * 56; ctx.fillStyle = HUE[k]; ctx.beginPath(); ctx.arc(c - 14, y, 8, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillText(v, c + 11, y + 1); });
  }
  bits = bits.filter(p => p.t > 0); for (const p of bits) { p.t -= dt * 1.9; p.vy -= 13 * dt; p.x += p.vx * dt; p.y += p.vy * dt; ctx.globalAlpha = Math.max(0, p.t); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), p.r * d, 0, TAU); ctx.fill(); }
  words = words.filter(w => w.a > 0); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; for (const w of words) { w.a -= dt * .85; w.y -= dt * 34; ctx.globalAlpha = Math.min(1, w.a * 2.5); ctx.font = `700 ${w.big ? 28 : 18}px 'Trebuchet MS', sans-serif`; ctx.lineWidth = 6; ctx.strokeStyle = '#1b1628'; ctx.lineJoin = 'round'; ctx.strokeText(w.t, w.x, w.y); ctx.fillStyle = '#fff'; ctx.fillText(w.t, w.x, w.y); }
  ctx.globalAlpha = 1;
}
soundButton(); load(Math.max(0, Math.min(LEVELS.length - 1, save.lv | 0))); requestAnimationFrame(frame);
