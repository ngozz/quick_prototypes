/* Burn Down: scene, effects, input and game flow. The rules live in sim.js, the levels in levels.js. */
(function () {
'use strict';
const T = THREE, B = Burn, LEVELS = BURN_LEVELS, snd = BurnSound, sfx = snd.play, $ = i => document.getElementById(i);
const R = Math.random, rr = (a, b) => a + R() * (b - a), cl = (v, a, b) => Math.max(a, Math.min(b, v)), V = (x, y, z) => new T.Vector3(x, y, z), C3 = c => new T.Color(c);
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, buzz = n => { try { navigator.vibrate?.(n); } catch { /* not supported */ } };

/* ---------- scene ---------- */
const rd = new T.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' });
let dpr = Math.min(devicePixelRatio || 1, 2); rd.setPixelRatio(dpr); rd.shadowMap.enabled = true; rd.shadowMap.type = T.PCFShadowMap; rd.toneMapping = T.ACESFilmicToneMapping; rd.toneMappingExposure = 1.25;
const sc = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, 1, 260); sc.background = C3(0x15123a); 
sc.add(new T.HemisphereLight(0x8f9cff, 0x3a2a5c, 1.7));
const moon = new T.DirectionalLight(0xc6d2ff, 2.3); moon.position.set(-9, 17, 7); moon.castShadow = true; moon.shadow.mapSize.set(1024, 1024); Object.assign(moon.shadow.camera, { left: -11, right: 11, top: 12, bottom: -11, near: 1, far: 45 }); moon.shadow.bias = -.002; moon.shadow.radius = 3; sc.add(moon, moon.target);
const lamps = [0, 1, 2].map(() => { const l = new T.PointLight(0xff7a26, 0, 15, 1.4); l.position.set(0, 3, 0); sc.add(l); return l; });
const canvasTex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };

// night sky, the same behind every view
{ const sky = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthWrite: false, depthTest: false, vertexShader: 'varying float y;void main(){y=uv.y;gl_Position=vec4(position.xy,1.,1.);}', fragmentShader: 'varying float y;void main(){vec3 c=mix(vec3(.028,.012,.05),vec3(.036,.016,.10),smoothstep(0.,.35,y));c=mix(c,vec3(.10,.03,.13),smoothstep(.3,.6,y));c=mix(c,vec3(.012,.012,.045),smoothstep(.55,1.,y));gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}' })); sky.frustumCulled = false; sky.renderOrder = -9; sc.add(sky);
  const g = new T.BufferGeometry(), p = []; for (let i = 0; i < 900; i++) { const a = R() * 6.3, y = rr(-.8, .5), r = Math.sqrt(1 - y * y); p.push(Math.cos(a) * r * 180, y * 180, Math.sin(a) * r * 180); } g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); sc.add(new T.Points(g, new T.PointsMaterial({ color: 0xbfc4ff, size: 1.8, sizeAttenuation: false, fog: false, transparent: true, opacity: .55, depthWrite: false }))); }

// the ground is a picture that scorch marks are painted on
let isle = null, groundCtx = null, groundTex = null, groundDirty = 0; const PX = 512;
function makeIsle(r) {
  if (isle) { sc.remove(isle); isle.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); }); }
  isle = new T.Group(); groundTex = canvasTex(PX, PX, (x, w) => { groundCtx = x; x.fillStyle = '#4f8a6b'; x.fillRect(0, 0, w, w);
    for (let i = 0; i < 900; i++) { x.fillStyle = R() < .5 ? '#5a9a7633' : '#3d705a44'; x.beginPath(); x.ellipse(R() * w, R() * w, rr(3, 14), rr(2, 7), R() * 3, 0, 7); x.fill(); }
    for (let i = 0; i < 160; i++) { const a = R() * 6.3, d = R() * w * .47; x.fillStyle = ['#cfe8a8', '#f3c6e6', '#a9d8ff'][i % 3] + '99'; x.beginPath(); x.arc(w / 2 + Math.cos(a) * d, w / 2 + Math.sin(a) * d, 1.4, 0, 7); x.fill(); } });
  const top = new T.Mesh(new T.CircleGeometry(r, 48), new T.MeshLambertMaterial({ map: groundTex })); top.rotation.x = -Math.PI / 2; top.receiveShadow = true; isle.add(top); isle.r = r;
  const side = (r0, r1, y, h, c) => { const m = new T.Mesh(new T.CylinderGeometry(r0, r1, h, 48, 1), new T.MeshLambertMaterial({ color: c })); m.position.y = y - h / 2; isle.add(m); }; side(r, r * .985, -.01, .45, 0x3b7559); side(r * .97, r * .8, -.44, 3.4, 0x5b4468); sc.add(isle);
}
function scorch(x, z, r, a = .5) { const s = PX / 2 / isle.r, px = PX / 2 + x * s, py = PX / 2 + z * s, g = groundCtx.createRadialGradient(px, py, 0, px, py, r * s); g.addColorStop(0, `rgba(22,14,26,${a})`); g.addColorStop(.6, `rgba(22,14,26,${a * .6})`); g.addColorStop(1, 'rgba(22,14,26,0)'); groundCtx.fillStyle = g; groundCtx.fillRect(0, 0, PX, PX); groundDirty = 1; }

/* ---------- instanced things: planks, people, flames, soft sprites ---------- */
const WOOD = canvasTex(64, 64, (x, w) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, w); for (let i = 0; i < 13; i++) { x.strokeStyle = `rgba(70,40,30,${rr(.08, .26)})`; x.lineWidth = rr(1, 2.4); const y = R() * w; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(20, y + rr(-3, 3), 44, y + rr(-3, 3), w, y); x.stroke(); } });
const inst = (geo, mat, n, shadow) => { const m = new T.InstancedMesh(geo, mat, n); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.setColorAt(0, C3(0xffffff)); m.instanceColor.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.castShadow = m.receiveShadow = !!shadow; sc.add(m); return m; };
const MAXP = 900, planks = inst(new T.BoxGeometry(1, 1, 1), new T.MeshLambertMaterial({ map: WOOD }), MAXP, true);
function merge(parts) {                                                         // [geometry, colour] to one geometry with colours in it
  const pos = [], nor = [], col = []; for (const [g0, c] of parts) { const g = g0.index ? g0.toNonIndexed() : g0, k = C3(c); pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) col.push(k.r, k.g, k.b); }
  const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); o.setAttribute('color', new T.Float32BufferAttribute(col, 3)); return o;
}
const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1, d = 12) => new T.SphereGeometry(r, d, d * .75 | 0).scale(sx, sy, sz).translate(x, y, z);
const MINT = 0x6ff0bf, INK = 0x1a1d3c;
const men = inst(merge([[ball(.2, 0, .2, 0, 1, 1.05, .9), MINT], [ball(.27, 0, .56, 0), MINT], [new T.CylinderGeometry(.279, .279, .17, 14).translate(0, .57, 0), INK], [ball(.05, -.1, .575, .255, 1, 1, .5, 8), 0xffffff], [ball(.05, .1, .575, .255, 1, 1, .5, 8), 0xffffff], [new T.BoxGeometry(.2, .07, .04).rotateZ(.5).translate(.3, .5, -.2), INK], [ball(.075, -.1, .05, .04, 1, .8, 1.3, 8), INK], [ball(.075, .1, .05, .04, 1, .8, 1.3, 8), INK]]), new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x2f8f6c, emissiveIntensity: .75 }), 40, true);
const drop = new T.IcosahedronGeometry(1, 1); { const p = drop.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > 0) { const k = 1 - y * .82; p.setXYZ(i, p.getX(i) * k, y * 1.9, p.getZ(i) * k); } } }
const flames = inst(drop, new T.MeshBasicMaterial({ toneMapped: false, fog: false }), 620);
function sprites(n, add) {
  const g = new T.InstancedBufferGeometry(); g.index = new T.PlaneGeometry(1, 1).index; g.setAttribute('position', new T.PlaneGeometry(1, 1).attributes.position); g.setAttribute('uv', new T.PlaneGeometry(1, 1).attributes.uv);
  const a = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage), c = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage); g.setAttribute('at', a); g.setAttribute('co', c);
  const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? T.AdditiveBlending : T.NormalBlending, vertexShader: 'attribute vec4 at,co;varying vec4 k;varying vec2 u;void main(){k=co;u=uv*2.-1.;vec4 p=viewMatrix*vec4(at.xyz,1.);p.xyz*=1.-at.w*.45/length(p.xyz);p.xy+=position.xy*at.w;gl_Position=projectionMatrix*p;}', fragmentShader: add ? 'varying vec4 k;varying vec2 u;void main(){float d=max(0.,1.-length(u));gl_FragColor=vec4(k.rgb*k.a*d*d,1.);}' : 'varying vec4 k;varying vec2 u;void main(){float d=smoothstep(1.,.35,length(u));gl_FragColor=vec4(k.rgb,k.a*d);}' }));
  m.frustumCulled = false; m.renderOrder = add ? 3 : 2; sc.add(m); let i = 0; g.instanceCount = 0;
  return { begin() { i = 0; }, put(x, y, z, s, r, g2, b, al) { if (i >= n) return; a.array.set([x, y, z, s], i * 4); c.array.set([r, g2, b, al], i * 4); i++; }, end() { g.instanceCount = i; a.needsUpdate = c.needsUpdate = true; } };
}
const glow = sprites(700, true), haze = sprites(300, false);
const FL = [], SM = [], SP = [];                                                // flames, smoke and dust, sparks
const flame = (x, y, z, s, up = 2) => { if (FL.length < 620) FL.push({ x, y, z, s, vx: rr(-.35, .35), vy: rr(.7, 1.2) * up, vz: rr(-.35, .35), t: 0, d: rr(.38, .7), a: R() * 6 }); };
const smoke = (x, y, z, s, c, al, up = 1.2, d = 1.6, out = .5) => { if (SM.length < 300) SM.push({ x, y, z, s, c, al, vx: rr(-out, out), vy: rr(.5, 1) * up, vz: rr(-out, out), t: 0, d: d * rr(.7, 1.3) }); };
const spark = (x, y, z, v, c, s = .13, d = .9, g = 9) => { if (SP.length < 520) { const a = R() * 6.3, u = rr(-.2, 1), k = Math.sqrt(1 - u * u) * v * rr(.4, 1); SP.push({ x, y, z, vx: Math.cos(a) * k, vy: u * v, vz: Math.sin(a) * k, c, s, t: 0, d: d * rr(.6, 1.2), g }); } };
const HOT = [3.2, 1.5, .4], DUST = [.62, .5, .5], SOOT = [.12, .1, .17];
const RAIN = [[3, .5, .8], [.4, 2.2, 3], [2.9, 2, .4], [.6, 3, 1.2], [2, .7, 3], [3, 1.2, .3]];

/* ---------- props ---------- */
const propG = {
  barrel: merge([[new T.CylinderGeometry(.36, .36, .86, 14).translate(0, .43, 0), 0xd9382f], [new T.CylinderGeometry(.375, .375, .1, 14).translate(0, .2, 0), 0x2a2240], [new T.CylinderGeometry(.375, .375, .1, 14).translate(0, .66, 0), 0x2a2240], [new T.BoxGeometry(.3, .2, .02).translate(0, .43, .36), 0xffd34d], [new T.CylinderGeometry(.03, .03, .22, 6).translate(.08, .95, 0), 0xf5e6c8]]),
  works: merge([[new T.BoxGeometry(1, .5, .8).translate(0, .25, 0), 0x5b46c9], [new T.BoxGeometry(1.04, .12, .84).translate(0, .25, 0), 0xffd34d], ...[-.3, 0, .3].flatMap((x, i) => [-.18, .18].map((z, j) => [new T.CylinderGeometry(.09, .09, .42, 8).translate(x, .66, z), [0xff5a7a, 0x4ddcff, 0xfff07a][(i + j) % 3]])), ...[-.3, 0, .3].flatMap(x => [-.18, .18].map(z => [new T.ConeGeometry(.13, .2, 8).translate(x, .97, z), 0xffffff]))]),
  hay: merge([[new T.CylinderGeometry(.62, .75, .7, 12).translate(0, .35, 0), 0xe6b84a], [new T.SphereGeometry(.62, 12, 6, 0, 7, 0, 1.57).scale(1, .75, 1).translate(0, .7, 0), 0xf0c75e]]),
  tree: merge([[new T.CylinderGeometry(.12, .17, .9, 7).translate(0, .45, 0), 0x6b4637], [new T.ConeGeometry(.8, 1.2, 8).translate(0, 1.2, 0), 0x2f8f72], [new T.ConeGeometry(.62, 1.05, 8).translate(0, 1.85, 0), 0x37a37f], [new T.ConeGeometry(.42, .9, 8).translate(0, 2.45, 0), 0x46b98f]]),
};
let propM = []; const match = new T.Mesh(merge([[new T.BoxGeometry(.09, .75, .09), 0xe9c48d], [ball(.1, 0, .4, 0, 1, 1.3, 1, 8), 0xff5a3c]]), new T.MeshLambertMaterial({ vertexColors: true })); const matchM = [0, 1, 2, 3, 4, 5].map(() => { const m = match.clone(); m.visible = false; sc.add(m); return m; });

/* ---------- game state ---------- */
const PAL = { wood: 0xd39a5e, dark: 0x9a6238, floor: 0xbd8450, stone: 0xbdb2a0, brick: 0xa08d80, straw: 0xf5c02e, band: 0xe23b32, red: 0xe5483f, teal: 0x22b3a6, plum: 0x9a5be0 }, COL = {}; for (const k in PAL) COL[k] = C3(PAL[k]); const CHAR = C3(0x201820);
const saved = JSON.parse(localStorage.getItem('burn_down') || '{"at":0,"best":{}}'), save = () => localStorage.setItem('burn_down', JSON.stringify(saved));
let S, n = cl(saved.at, 0, LEVELS.length - 1), state = 'play', slow = 1, slowT = 0, shake = 0, clock = 0, waitT = 0, yaw = 0, yawTo = 0, zoom = 1, look = V(0, 0, 0), focus = V(), popped = 0, dist = 30, midY = 3, show = 0, zoomIn = 1;
const on = (k, a, b, c) => ({
  light(c2, p) { sfx.light(); for (let i = 0; i < 3; i++) flame(p.x, c2.y0 + rr(.1, .7), p.z, .3); for (let i = 0; i < 4; i++) spark(p.x, c2.y0 + .5, p.z, 3, HOT); },
  land(q) { for (let i = 0; i < 9; i++) spark(q.x, q.y, q.z, 4.5, HOT); for (let i = 0; i < 5; i++) flame(q.x + rr(-.2, .2), q.y, q.z + rr(-.2, .2), .3); if (q.y < .5) scorch(q.x, q.z, 1.1, .4); buzz(8); },
  fizz(q) { for (let i = 0; i < 6; i++) smoke(q.x, q.y, q.z, .5, DUST, .5); tell('Stone does not burn'); },
  post(c2, p) { for (let i = 0; i < 6; i++) spark(p.x, c2.y0 + c2.hy, p.z, 3.5, HOT); },
  crack(c2, up) { sfx.crack(); if (up > 1) shake = Math.max(shake, .1); for (let i = 0; i < 8; i++) smoke(c2.pos.x + rr(-1, 1) * c2.hx, c2.y0, c2.pos.z + rr(-1, 1) * c2.hz, .7, DUST, .3); },
  slam(q, u) { sfx.crash(.5 * u); shake = Math.max(shake, .35 * u); buzz(18); for (let i = 0; i < 12; i++) smoke(q.x + rr(-1, 1), q.y + rr(0, .4), q.z + rr(-1, 1), .8, DUST, .4, .8, 1.2, 2); for (let i = 0; i < 8; i++) spark(q.x, q.y + .2, q.z, 5, HOT); },
  hit(e) { shake = Math.max(shake, .4); sfx.crash(.7); for (let i = 0; i < 14; i++) { spark(e.pos.x, e.pos.y, e.pos.z, 7, HOT); smoke(e.pos.x + rr(-1, 1) * e.hx, e.pos.y + rr(-.7, .7), e.pos.z + rr(-1, 1) * e.hz, .9, DUST, .4); } buzz(20); },
  crash(p, sp, hot, big = 1) { const u = cl(sp / 13 * (.6 + big * .3), .2, 1); shake = Math.max(shake, .15 + u * .45); sfx.crash(u); scorch(p.x, p.z, 1 + big * .8, hot ? .5 : .2); buzz(15 + u * 25 | 0);
    for (let i = 0; i < 9 + u * 11; i++) smoke(p.x + rr(-1, 1) * big, rr(.1, .8), p.z + rr(-1, 1) * big, rr(.9, 1.8), DUST, .42, 1, 1.5, 2.8); if (hot) for (let i = 0; i < 16; i++) spark(p.x, .5, p.z, 5 + u * 6, HOT); },
  boom(p) { shake = 1; sfx.boom(); buzz(60); flash.push({ x: p.x, y: p.y, z: p.z, t: 0 }); scorch(p.x, p.z, 3, .75); for (let i = 0; i < 34; i++) { const a = R() * 6.3, d = R() * 1.2; flame(p.x + Math.cos(a) * d, p.y + rr(-.2, 1.2), p.z + Math.sin(a) * d, rr(.5, 1), 3.4); } for (let i = 0; i < 46; i++) spark(p.x, p.y, p.z, 13, HOT, .17, 1.1); for (let i = 0; i < 16; i++) smoke(p.x + rr(-1, 1), p.y + rr(0, 1), p.z + rr(-1, 1), rr(1.6, 2.6), SOOT, .55, 2.4, 2, 2); },
  whoosh() { sfx.whoosh(); }, rocket() { sfx.whoosh(); },
  burst(r) { sfx.pop(); shake = Math.max(shake, .18); const c2 = RAIN[r.hue % RAIN.length]; flash.push({ x: r.b.x, y: r.b.y, z: r.b.z, t: 0, c: c2, s: .6 }); for (let i = 0; i < 26; i++) spark(r.b.x, r.b.y, r.b.z, 6.5, c2, .17, 1.1, 5); },
  fling() { popped++; sfx.ninja(popped); hud(true); },
  out(g) { if (g.pos.y > -1) for (let i = 0; i < 7; i++) smoke(g.pos.x + rr(-.2, .2), .3, g.pos.z + rr(-.2, .2), .7, [.75, .95, .88], .7, 1.4, .6, 1.3); },
  
  last() { slowT = calm ? 0 : 1.5; focus.set(0, 0, 0); let k = 0; for (const g of S.guys) if (g.st !== 'out') { focus.add(g.pos); k++; } focus.multiplyScalar(1 / Math.max(1, k)); },
})[k]?.(a, b, c);
const flash = [];

function start(i, keep) {
  n = i; saved.at = i; save(); const L = LEVELS[i]; S = B.make(L, 1 + (R() * 1e6 | 0), on); state = 'play'; slow = 1; slowT = 0; shake = 0; waitT = 0; popped = 0; FL.length = SM.length = SP.length = flash.length = 0; if (!keep) yaw = yawTo = 0;
  makeIsle(L.isle); planks.count = S.planks.length; for (const k of S.planks) k.done = false;
  for (const p of propM) { sc.remove(p.m); p.m.material.dispose(); }
  propM = S.props.map(p => { const m = new T.Mesh(propG[p.kind], new T.MeshLambertMaterial({ vertexColors: true })); m.position.set(p.x, 0, p.z); m.rotation.y = R() * 6; if (p.kind === 'tree') m.scale.setScalar(p.s * .9); m.castShadow = true; sc.add(m); return { m, p }; });
  for (const c of S.cells) if (c.load) { const m = new T.Mesh(propG[c.load === 'b' ? 'barrel' : 'works'], new T.MeshLambertMaterial({ vertexColors: true })); m.castShadow = true; if (c.load === 'f') m.scale.setScalar(.75); sc.add(m); propM.push({ m, c }); }
  $('mt').innerHTML = '<i></i>'.repeat(L.m); $('lv').innerHTML = `Level ${i + 1}<small>${L.name}</small>`; $('sheet').hidden = true; $('menu').hidden = true; $('foot').hidden = false; $('big').className = ''; tell(L.tip, 99); hud(); resize(); fit(true);
}
let tipT = 0; function tell(s, d = 2) { $('tip').textContent = s; $('tip').classList.remove('off'); tipT = d; }
function hud(bump) { $('nn').textContent = S.left; [...$('mt').children].forEach((e, i) => e.classList.toggle('no', i >= S.matches)); if (bump) { const e = $('nin'); e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); } }
function big(a, b, lose) { const e = $('big'); e.innerHTML = `${a}<small>${b}</small>`; e.className = 'go' + (lose ? ' lose' : ''); }
function sheet(...bs) { const e = $('sheet'); e.innerHTML = ''; bs.forEach(([t, f], i) => { const b = document.createElement('button'); b.className = 'btn' + (i ? ' alt' : ''); b.textContent = t; b.onclick = f; e.append(b); }); e.hidden = false; $('foot').hidden = true; }
const plural = (k, w) => `${k} ${w}${k === 1 ? '' : w === 'match' ? 'es' : 's'}`;
function won() {
  state = 'won'; show = 1.5; sfx.win(); const u = S.used, old = saved.best[n]; if (!old || u < old) saved.best[n] = u; save(); big('Burned down!', u === 1 ? 'With a single match!' : `With ${plural(u, 'match')}${old && u < old ? '. New best!' : ''}`);
  S.cells.filter(c => c.st === 'stand' && B.burns(c) && !c.lit).forEach(c => { if (c.k.weak || c.y0 < .1 || R() < .2) B.later(S, rr(.1, 1.6), () => B.lightAll(S, c)); });
  for (let i = 0; i < 12; i++) B.later(S, i * .28 + rr(0, .2), () => { const a = yaw + rr(-1, 1), x = Math.sin(a) * -isle.r * rr(.5, 1.1), z = Math.cos(a) * -isle.r * rr(.7, 1.1); S.rockets.push({ a: V(x, -2, z), b: V(x + rr(-2, 2), rr(8, 12), z), t: 0, d: rr(.7, 1), up: 0, pos: V(x, -2, z), hue: i }); sfx.whoosh(); });
}
function lost() {                                                              // show plainly who is left and how close it was
  state = 'lost'; show = 1.3; sfx.lose(); const l = S.guys.filter(g => g.st === 'in' || g.st === 'ground'); focus.set(0, 0, 0); for (const g of l) focus.add(g.pos); focus.multiplyScalar(1 / Math.max(1, l.length)); if (l.length > 3) focus.lerp(V(0, midY, 0), .6);
  zoomIn = l.length < 4 ? .55 : .8; big(S.left < 4 ? 'So close!' : 'Out of matches', `${plural(S.left, 'ninja')} left`, true);
}

/* ---------- camera ---------- */
const PITCH = .32, _v = V(), _r = V(), UP = V(0, 1, 0), _m = new T.Matrix4(), _q = new T.Quaternion(), _q2 = new T.Quaternion(), _s = V(), _c = C3(0);
function resize() { const w = innerWidth, h = innerHeight; rd.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); fit(true); }
function fit() {                                                                // far enough back to see every tower, from any side
  if (!S) return; let r = 0, h = 0, rx = 3.6; for (const c of S.cells) { r = Math.max(r, Math.hypot(c.at.x, c.at.z) + Math.min(c.hx, c.hz)); h = Math.max(h, c.top); rx = Math.max(rx, Math.abs(c.at.x) + c.hx + .45); } const tan = Math.tan(cam.fov * Math.PI / 360);
  const tall = h * Math.cos(PITCH) + r * 2 * Math.sin(PITCH); dist = Math.max(rx / (tan * cam.aspect) + (cam.aspect < 1 ? r * .55 : r), tall / (2 * tan * .68) + r * .4); midY = h * .4; look.set(0, midY, 0);
}
function camera(dt) {
  yaw += (yawTo - yaw) * Math.min(1, dt * 12); const near = state === 'lost' ? zoomIn : slowT > 0 ? .74 : 1, z = near; zoom += (z - zoom) * Math.min(1, dt * 3.2); _v.set(0, midY, 0); if (state === 'lost') _v.copy(focus); else if (slowT > 0) _v.lerp(focus, .45); look.lerp(_v, Math.min(1, dt * 3.2));
  const d = dist * zoom, sh = calm ? 0 : shake * shake * .5; cam.position.set(look.x + Math.sin(yaw) * Math.cos(PITCH) * d, look.y + Math.sin(PITCH) * d, look.z + Math.cos(yaw) * Math.cos(PITCH) * d); cam.position.x += rr(-sh, sh); cam.position.y += rr(-sh, sh); cam.lookAt(look); shake = Math.max(0, shake - dt * 1.7);
}

/* ---------- input: tap throws, drag looks around ---------- */
const ray = new T.Raycaster(), loc = new T.Ray(), box = new T.Box3(), hitP = V(); let ptr = null;
function aim(px, py) {
  ray.setFromCamera({ x: px / innerWidth * 2 - 1, y: 1 - py / innerHeight * 2 }, cam); const o = ray.ray.origin, d = ray.ray.direction; let best = null, bd = 1e9; _r.setFromMatrixColumn(cam.matrixWorld, 0).setY(0).normalize();
  for (const c of S.cells) if (c.st === 'stand') { _q.copy(c.q).invert(); loc.origin.copy(o).sub(c.pos).applyQuaternion(_q); loc.direction.copy(d).applyQuaternion(_q); const m = c.k.weak ? .3 : .16; box.min.set(-c.hx - m, -c.hy, -c.hz - m); box.max.set(c.hx + m, c.hy, c.hz + m); if (!loc.intersectBox(box, hitP)) continue; const e = hitP.distanceTo(loc.origin); if (e > bd) continue; bd = e; hitP.applyQuaternion(c.q).add(c.pos);
    const s = ((hitP.x - c.pos.x) * _r.x + (hitP.z - c.pos.z) * _r.z) / (Math.abs(_r.x) * c.hx + Math.abs(_r.z) * c.hz), dir = Math.abs(s) > (c.k.weak ? .05 : .28) ? { x: _r.x * Math.sign(s), z: _r.z * Math.sign(s) } : { x: Math.sin(yaw), z: Math.cos(yaw) }; best = { cell: c, dir, x: hitP.x, y: hitP.y, z: hitP.z }; }
  for (const g of S.guys) if (g.st === 'ground') { _v.copy(g.pos).setY(.5); const t = _v.clone().sub(o).dot(d); if (t < bd && ray.ray.distanceToPoint(_v) < .7) { bd = t; best = { x: g.pos.x, y: .1, z: g.pos.z }; } }
  for (const p of S.props) if (!p.gone) { const h = p.kind === 'tree' ? 1.2 : .45; _v.set(p.x, h, p.z); const t = _v.clone().sub(o).dot(d); if (t < bd && ray.ray.distanceToPoint(_v) < (p.kind === 'tree' ? .8 : .85)) { bd = t; best = { prop: p, x: p.x, y: h, z: p.z }; } }
  if (!best && d.y < 0) { const t = -o.y / d.y, x = o.x + d.x * t, z = o.z + d.z * t; if (Math.hypot(x, z) < isle.r) best = { x, y: .1, z }; } return best;
}
function tap(px, py) {
  if (state !== 'play' || !S.left) return; const a = aim(px, py); if (!a) return; if (S.matches < 1) return;
  a.from = V(((px / innerWidth) * 2 - 1) * .25, -1.02, .5).unproject(cam).sub(cam.position).normalize().multiplyScalar(dist * .4).add(cam.position); a.spin = rr(8, 14); B.throwAt(S, a); sfx.throw(); hud(); if (tipT > 2) tipT = .4; if (S.matches === 1) tell('Last match!', 1.6); else if (!S.matches) tell('No matches left. Hope for the best!', 2.5);
}
const C = $('c');
C.addEventListener('pointerdown', e => { snd.wake(); if (ptr) return; ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, drag: false }; try { C.setPointerCapture(e.pointerId); } catch { /* made by a test */ } });
C.addEventListener('pointermove', e => { if (!ptr || e.pointerId !== ptr.id) return; if (!ptr.drag && Math.hypot(e.clientX - ptr.x0, e.clientY - ptr.y0) > 14) ptr.drag = true; if (ptr.drag) yawTo -= (e.clientX - ptr.x) * .0075; ptr.x = e.clientX; ptr.y = e.clientY; });
C.addEventListener('pointerup', e => { if (!ptr || e.pointerId !== ptr.id) return; const p = ptr; ptr = null; if (!p.drag) tap(p.x0, p.y0); }); C.addEventListener('pointercancel', () => { ptr = null; });
$('again').onclick = () => { snd.wake(); start(n, true); };
$('pause').onclick = () => { snd.wake(); const g = $('grid'); g.innerHTML = ''; LEVELS.forEach((L, i) => { const b = document.createElement('button'); b.textContent = i + 1; b.setAttribute('aria-label', `Level ${i + 1}, ${L.name}`); b.className = (saved.best[i] ? 'done ' : '') + (i === n ? 'cur' : ''); b.onclick = () => start(i); g.append(b); }); $('snd').textContent = `Sound: ${snd.on ? 'on' : 'off'}`; $('menu').hidden = false; };
$('resume').onclick = () => { $('menu').hidden = true; }; $('snd').onclick = () => { snd.toggle(); $('snd').textContent = `Sound: ${snd.on ? 'on' : 'off'}`; };
addEventListener('resize', resize); document.addEventListener('visibilitychange', () => snd.hush(document.hidden)); C.addEventListener('contextmenu', e => e.preventDefault());

/* ---------- drawing the state ---------- */
const hot = [];
function drawPlanks(dt) {
  let moved = false, tinted = false; const pulse = .5 + .5 * Math.sin(clock * 4.2);
  S.planks.forEach((k, i) => {
    const c = k.st === 'cell' ? k.c : null, fire = c ? c.fire : k.fire || k.lit; if (fire) k.char = Math.min(1, k.char + dt * .32);
    const weak = c && c.k.weak && c.st === 'stand' && !c.lit; if (k.done && !fire && !weak && !(c && c.st !== 'stand') && k.st !== 'fly') { if (k.wasHot) { k.wasHot = false; } else return; }
    if (k.st === 'lost') _m.makeScale(0, 0, 0); else { _m.compose(k.pos, k.q, _s.copy(k.h).multiplyScalar(2)); } planks.setMatrixAt(i, _m); moved = true;
    _c.copy(COL[k.col]).multiplyScalar(k.tint); if (k.char) { _c.lerp(CHAR, k.char * .92); if (fire) { const g = (.35 + .3 * Math.sin(clock * 9 + i * 1.7)) * Math.min(1, k.char * 3); _c.r += g * 1.5; _c.g += g * .42; _c.b += g * .06; } } if (weak) _c.multiplyScalar(1.15 + pulse * .75); planks.setColorAt(i, _c); tinted = true; k.wasHot = !!fire; k.done = true;
  });
  if (moved) planks.instanceMatrix.needsUpdate = true; if (tinted) planks.instanceColor.needsUpdate = true;
}
const marks = inst(new T.ConeGeometry(.32, .62, 4).rotateX(Math.PI), new T.MeshBasicMaterial({ color: 0x7df0c4, toneMapped: false, depthTest: false }), 40); marks.renderOrder = 5;
function drawMen() {
  for (const t of S.builds) t.hot = t.cells.some(c => c.st === 'stand' && c.fire);
  let i = 0; for (const g of S.guys) { if (g.st === 'out') continue; const c = g.cell, cheer = state === 'lost', scared = !cheer && c && (c.t.hot || c.st !== 'stand'); _v.copy(g.pos); let sq = 1;
    if (g.st === 'fly') { _q.setFromAxisAngle(_s.set(1, .3, .4).normalize(), (S.t - g.t0) * g.spin); _v.y += .3; }
    else { const base = scared ? clock * 14 + g.ph : clock * 2.2 + g.ph; _q.setFromAxisAngle(UP, scared ? Math.sin(clock * 6 + g.ph) * 1.6 : yaw * .9 + g.a + Math.sin(clock * .7 + g.ph) * .35); if (c && c.st !== 'stand') _q.premultiply(c.q); if (scared) _v.y += Math.abs(Math.sin(base)) * .16; else sq = 1 + Math.sin(base) * .035; if (cheer) { _v.y += Math.abs(Math.sin(clock * 7 + g.ph)) * .3; } }
    _m.compose(_v, _q, _s.set(1.18 / sq, 1.18 * sq, 1.18 / sq)); men.setMatrixAt(i, _m); men.setColorAt(i++, _c.setRGB(1, 1, 1)); }
  men.count = i; men.instanceMatrix.needsUpdate = true; i = 0;
  if (state === 'lost') for (const g of S.guys) if (g.st === 'in' || g.st === 'ground') { _m.compose(_v.copy(g.pos).setY(g.pos.y + 2.5 + Math.sin(clock * 6) * .18), _q.setFromAxisAngle(UP, clock * 2), _s.set(1, 1, 1)); marks.setMatrixAt(i++, _m); }
  marks.count = i; marks.instanceMatrix.needsUpdate = true;
}
function emit(dt) {                                                             // new flames and smoke from everything that burns
  hot.length = 0; const at = (p, w) => hot.push([p.x, p.y, p.z, w]);
  for (const c of S.cells) { if (!c.fire || c.st === 'gone' || c.planks.length === 0) continue; at(c.pos, 1);
    if (c.st === 'stand') { for (const p of c.posts) { if (!p.lit || p.lit > S.t) continue; const u = Math.min(1, (S.t - p.lit) / .8); for (let q = dt * (c.k.four ? 9 + u * 15 : c.type === 'deck' ? 26 * c.hx : 24 + 12 * c.hx); q > R();  q--) { const m = R() * .75; if (c.k.four) _v.set(p.x + (c.pos.x - p.x) * m * rr(.2, 1) + rr(-.12, .12), c.y0 + rr(.05, c.h) * (.35 + .65 * u), p.z + (c.pos.z - p.z) * (R() < .5 ? m : 0) + rr(-.12, .12)); else { const wide = c.type === 'deck', e = R() < .7 ? 1 : R() < .5 ? -1 : 0; _v.set(c.pos.x + rr(-1, 1) * c.hx, c.y0 + rr(.1, 1) * c.h, c.pos.z + (wide && e ? e : rr(-1, 1)) * c.hz); } flame(_v.x, _v.y, _v.z, c.type === 'deck' ? rr(.14, .3) : .2 + u * rr(.12, .3)); } } }
    else for (let q = dt * 46; q > R(); q--) flame(c.pos.x + rr(-1, 1) * c.hx, c.pos.y + rr(-1, 1) * c.hy, c.pos.z + rr(-1, 1) * c.hz, rr(.3, .52), 1.4);
    if (R() < dt * 5) smoke(c.pos.x + rr(-.6, .6), c.pos.y + 1, c.pos.z + rr(-.6, .6), rr(.8, 1.4), SOOT, .34, 2.6, 2.2); if (R() < dt * 5) spark(c.pos.x, c.pos.y + .5, c.pos.z, 2.2, HOT, .09, 1.6, -1.2); }
  let l = 0; for (const k of S.loose) if (k.fire && k.st !== 'lost') { if (l++ % 3 === 0) at(k.pos, .25); if (R() < dt * 4.5) flame(k.pos.x + rr(-.3, .3), k.pos.y + .1, k.pos.z + rr(-.3, .3), rr(.14, .32), 1.5); }
  for (const b of S.bridges) if (!b.cut) for (const k of b.segs) if (k.lit) { at(k.pos, .25); if (R() < dt * 16) flame(k.pos.x, k.pos.y + .1, k.pos.z + rr(-.2, .2), rr(.2, .34)); }
  for (const p of S.patches) { at(_v.set(p.x, .3, p.z), .7); for (let q = dt * 34; q > R(); q--) { const a = R() * 6.3, d = Math.sqrt(R()) * p.r * .8; flame(p.x + Math.cos(a) * d, .1, p.z + Math.sin(a) * d, rr(.18, .34)); } }
  for (const { m, p, c } of propM) {
    if (c) { m.visible = !!c.load; if (c.load) { m.position.copy(_v.set(0, -c.h / 2 + .12, -.1).applyQuaternion(c.q).add(c.pos)); m.quaternion.copy(c.q); } continue; }
    if (!p.lit || p.lit > S.t) continue; const age = S.t - p.lit; if (p.gone) { if (p.kind === 'tree') { m.material.color.set(0x2a2028); m.scale.set(.5, p.s * .5, .5); } else m.visible = false; if (!p.marked) { p.marked = true; scorch(p.x, p.z, 1.3, .6); } continue; }
    if (p.kind === 'barrel' || p.kind === 'works') { m.scale.setScalar(1 + Math.sin(age * 40) * .06 + age * .3); if (R() < dt * 60) spark(p.x, 1, p.z, 3, HOT); continue; }
    at(_v.set(p.x, .8, p.z), .8); m.material.color.setScalar(cl(1 - age * .33, .12, 1)); for (let q = dt * 40; q > R(); q--) { const a = R() * 6.3, y = R(), d = (1 - y) * .7; flame(p.x + Math.cos(a) * d, .2 + y * (p.kind === 'tree' ? 2.3 * p.s : .9), p.z + Math.sin(a) * d, rr(.22, .42)); } }
  snd.burning(hot.reduce((a, h) => a + h[3], 0));
}
function drawFx(dt, real) {
  glow.begin(); haze.begin(); let i = 0;
  for (let j = FL.length; j--;) { const f = FL[j]; f.t += dt / f.d; if (f.t >= 1) { FL[j] = FL[FL.length - 1]; FL.pop(); continue; } f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; }
  for (const f of FL) { const u = f.t, s = f.s * (u < .2 ? .5 + u * 2.5 : 1 - (u - .2) * 1.05); _q.setFromAxisAngle(_v.set(0, 1, 0), f.a); _m.compose(_v.set(f.x, f.y, f.z), _q, _s.set(s, s * 1.15, s)); flames.setMatrixAt(i, _m); if (u < .4) _c.setRGB(1, .72 - u * 1.25, .13 - u * .3); else _c.setRGB(1 - (u - .4) * .95, .22 - (u - .4) * .33, .01); flames.setColorAt(i++, _c); }
  flames.count = i; flames.instanceMatrix.needsUpdate = true; flames.instanceColor.needsUpdate = true;
  for (let j = SM.length; j--;) { const f = SM[j]; f.t += dt / f.d; if (f.t >= 1) { SM[j] = SM[SM.length - 1]; SM.pop(); continue; } const k = Math.exp(-dt * 1.6); f.vx *= k; f.vz *= k; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; haze.put(f.x, f.y, f.z, f.s * (1 + f.t * 1.6), f.c[0] * .55, f.c[1] * .55, f.c[2] * .6, f.al * (1 - f.t) * Math.min(1, f.t * 8)); }
  for (const c of S.cells) if (c.k.weak && c.st === 'stand' && !c.lit && state === 'play') glow.put(c.pos.x, c.pos.y, c.pos.z, 2.6 + Math.sin(clock * 4.2) * .4, 1, .68, .12, .3 + Math.sin(clock * 4.2) * .12);
  for (const h of hot) glow.put(h[0], h[1] + .4, h[2], 3.2 + h[3] * 3.4, 1, .36, .08, .16 + .16 * h[3] + Math.sin(clock * 13 + h[0]) * .02);
  for (let j = SP.length; j--;) { const f = SP[j]; f.t += dt / f.d; if (f.t >= 1 || (f.y < -6)) { SP[j] = SP[SP.length - 1]; SP.pop(); continue; } f.vy -= f.g * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; if (f.y < .05 && f.vy < 0 && f.g > 0 && Math.hypot(f.x, f.z) < isle.r) f.vy *= -.4; glow.put(f.x, f.y, f.z, f.s * 2.6 * (1.1 - f.t), ...f.c, 1 - f.t * f.t); }
  for (let j = flash.length; j--;) { const f = flash[j]; f.t += real * 2.6; if (f.t >= 1) { flash.splice(j, 1); continue; } const c = f.c || [2.6, 1.5, .6]; glow.put(f.x, f.y, f.z, (6 + f.t * 9) * (f.s || 1), ...c, (1 - f.t) * (1 - f.t) * 1.2); }
  for (const r of S.rockets) { const c = RAIN[r.hue % RAIN.length]; glow.put(r.pos.x, r.pos.y, r.pos.z, 1.1, ...c, 1); for (let q = 0; q < 2; q++) spark(r.pos.x, r.pos.y, r.pos.z, .7, HOT, .1, .5, 1); }
  matchM.forEach((m, j) => { const a = S.throws[j]; m.visible = !!(a && a.from); if (!m.visible) return; const u = 1 - a.t / B.CFG.FLY; m.position.copy(a.from).lerp(_v.set(a.x, a.y, a.z), u); m.position.y += Math.sin(u * Math.PI) * 1.6; m.rotation.set(-u * a.spin, 0, .4); m.scale.setScalar(1.25 - u * .3); flame(m.position.x, m.position.y + .1, m.position.z, .24, .6); glow.put(m.position.x, m.position.y, m.position.z, 2, 1.6, .7, .2, .7); });
  glow.end(); haze.end();
  const sum = lamps.map(() => [0, 0, 0, 0]); for (const h of hot) { let b = 0, bd = 1e9; lamps.forEach((l, j) => { const d = (l.position.x - h[0]) ** 2 + (l.position.z - h[2]) ** 2 + j * .5; if (d < bd) { bd = d; b = j; } }); const s = sum[b]; s[0] += h[0] * h[3]; s[1] += h[1] * h[3]; s[2] += h[2] * h[3]; s[3] += h[3]; }
  lamps.forEach((l, j) => { const s = sum[j], k = Math.min(1, real * 7); if (s[3]) l.position.lerp(_v.set(s[0] / s[3], s[1] / s[3] + 1.2, s[2] / s[3] + .8), k); else if (hot.length) { const h = hot[R() * hot.length | 0]; if (l.intensity < .6) l.position.set(h[0], h[1] + 1, h[2]); } const to = s[3] ? Math.min(42, 14 + s[3] * 6) * rr(.88, 1.1) : 0; l.intensity += (to - l.intensity) * k; });
  if (groundDirty) { groundTex.needsUpdate = true; groundDirty = 0; }
}
/* ---------- the loop ---------- */
let prev = 0, slowFrames = 0;
function advance(real) {
  if ($('menu').hidden) {
    if (slowT > 0) slowT -= real; slow += ((slowT > 0 ? .28 : 1) - slow) * Math.min(1, real * (slowT > 0 ? 14 : 3)); const dt = real * slow; clock += dt; const k = Math.ceil(dt / .018); for (let i = 0; i < k; i++) B.step(S, dt / k);
    if (tipT > 0 && (tipT -= real) <= 0) $('tip').classList.add('off');
    if (state === 'play') { if (!S.left) { waitT += real; if ((slowT <= 0 && waitT > .5) || waitT > 2.4) won(); } else if (S.matches < 1 && !B.busy(S)) { waitT += real; if (waitT > .45) lost(); } else waitT = 0; }
    else if (show > 0 && (show -= real) <= 0) { if (state === 'won') { const more = n < LEVELS.length - 1; sheet([more ? 'Next level' : 'Play from the start', () => start(more ? n + 1 : 0)], ['Again', () => start(n)]); } else sheet(['Try again', () => start(n, true)]); }
    drawPlanks(dt); drawMen(); emit(dt); camera(real); drawFx(dt, real);
  }
  rd.render(sc, cam);
}
function frame(now) { requestAnimationFrame(frame); const ms = now - prev; prev = now; if (ms > 26 && ms < 200) { if (++slowFrames > 50 && dpr > 1) { dpr = Math.max(1, dpr - .35); rd.setPixelRatio(dpr); resize(); slowFrames = 0; } } else if (slowFrames > 0) slowFrames -= .5; advance(Math.min(ms / 1000, .05)); }
start(n); window.burnDown = { get S() { return S; }, get state() { return state; }, start, tap, advance, cam };
if (!/[?&]manual/.test(location.search)) requestAnimationFrame(t => { prev = t; frame(t); });
})();
