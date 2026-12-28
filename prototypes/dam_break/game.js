/* Dam Break: scene, water picture, effects, input and game flow. The rules live in sim.js, the levels in levels.js. */
(function () {
'use strict';
const T = THREE, D = Dam, LEVELS = DAM_LEVELS, snd = DamSound, sfx = snd.play, TL = D.CFG.TILE, $ = i => document.getElementById(i);
const R = Math.random, rr = (a, b) => a + R() * (b - a), cl = (v, a, b) => Math.max(a, Math.min(b, v)), V = (x, y, z) => new T.Vector3(x, y, z), C3 = c => new T.Color(c);
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, buzz = n => { try { navigator.vibrate?.(n); } catch { /* not supported */ } };

/* ---------- scene ---------- */
const rd = new T.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' });
let dpr = Math.min(devicePixelRatio || 1, 2); rd.setPixelRatio(dpr); rd.shadowMap.enabled = true; rd.shadowMap.type = T.PCFShadowMap; rd.toneMapping = T.ACESFilmicToneMapping; rd.toneMappingExposure = 1.15;
const sc = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, 1, 200);
sc.add(new T.HemisphereLight(0xa9c4ff, 0x3b3358, 1.9)); const sun = new T.DirectionalLight(0xffe9cf, 2.6); sun.position.set(-3, 18, 13); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.002; Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 10, bottom: -10, near: 1, far: 50 }); sc.add(sun, sun.target);
{ const sky = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthWrite: false, depthTest: false, vertexShader: 'varying float y;void main(){y=uv.y;gl_Position=vec4(position.xy,1.,1.);}', fragmentShader: 'varying float y;void main(){vec3 c=mix(vec3(.05,.07,.15),vec3(.012,.018,.05),smoothstep(.55,1.,y));gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}' })); sky.frustumCulled = false; sky.renderOrder = -9; sc.add(sky); }
const canvasTex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
const speck = (x, w, n, a) => { for (let i = 0; i < n; i++) { x.fillStyle = R() < .5 ? `rgba(255,255,255,${a})` : `rgba(10,10,40,${a})`; x.fillRect(R() * w, R() * w, rr(2, 9), rr(2, 6)); } };
const TEX = {
  '#': canvasTex(64, 64, (x, w) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, w); speck(x, w, 26, .07); }),
  b: canvasTex(96, 96, (x, w) => { x.fillStyle = '#6d3f3a'; x.fillRect(0, 0, w, w); for (let r = 0; r < 3; r++) for (let k = -1; k < 2; k++) { x.fillStyle = ['#ffffff', '#efe4e0', '#dfcfca'][(r * 2 + k + 3) % 3]; x.beginPath(); x.roundRect(k * 64 + (r % 2) * 32 + 2, r * 32 + 2, 60, 28, 4); x.fill(); } speck(x, w, 14, .06); }),
  c: canvasTex(96, 96, (x, w) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, w); speck(x, w, 16, .07); x.lineJoin = 'round'; for (const [c, l] of [['#3a2418', 6], ['#120a08', 3]]) { x.strokeStyle = c; x.lineWidth = l; for (const p of [[0, 30, 22, 38, 40, 22, 62, 46, 96, 34], [40, 22, 48, 0], [62, 46, 52, 70, 66, 96], [52, 70, 20, 80, 0, 72], [66, 46, 82, 66, 96, 70]]) { x.beginPath(); x.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); x.stroke(); } } }),
};
const inst = (geo, mat, n, shadow = true) => { const m = new T.InstancedMesh(geo, mat, n); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.setColorAt(0, C3(0xffffff)); m.frustumCulled = false; m.count = 0; m.castShadow = m.receiveShadow = shadow; sc.add(m); return m; };
const cube = new T.BoxGeometry(TL, TL, 2), lam = o => new T.MeshLambertMaterial(o), wedge = (() => { const s = new T.Shape(); s.moveTo(-TL / 2, -TL / 2); s.lineTo(TL / 2, -TL / 2); s.lineTo(TL / 2, TL / 2); return new T.ExtrudeGeometry(s, { depth: 2, bevelEnabled: false }).translate(0, 0, -1); })();
const tiles = { '#': inst(cube, lam({ map: TEX['#'] }), 700), b: inst(cube, lam({ map: TEX.b }), 260), c: inst(cube, lam({ map: TEX.c }), 160), g: inst(cube, new T.MeshPhysicalMaterial({ color: 0xbfeaff, transparent: true, opacity: .34, roughness: .1, depthWrite: false }), 80, false), '/': inst(wedge, lam({}), 40), moss: inst(new T.BoxGeometry(TL, .09, 2.06), lam({}), 260) };
const BASE = { '#': C3(0x55648f), b: C3(0xd4735c), c: C3(0xf0cf8a), g: C3(0xffffff), '/': C3(0x55648f), moss: C3(0x5fa77e) };
const wallTex = canvasTex(256, 256, (x, w) => { x.fillStyle = '#1b2440'; x.fillRect(0, 0, w, w); for (let r = 0; r < 8; r++) for (let k = -1; k < 5; k++) { x.fillStyle = ['#26325a', '#232e52', '#2a3762'][(r * 3 + k + 5) % 3]; x.fillRect(k * 64 + (r % 2) * 32 + 2, r * 32 + 2, 60, 28); } }); wallTex.wrapS = wallTex.wrapT = T.RepeatWrapping;
const back = new T.Mesh(new T.PlaneGeometry(1, 1), lam({ map: wallTex })), cliff = [0, 1, 2].map(() => new T.Mesh(new T.BoxGeometry(1, 1, 2), lam({ color: 0x222b4a }))); back.receiveShadow = true; sc.add(back, ...cliff);
function merge(parts) { const pos = [], nor = [], col = []; for (const [g0, c] of parts) { const g = g0.index ? g0.toNonIndexed() : g0, k = C3(c); pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) col.push(k.r, k.g, k.b); } const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); o.setAttribute('color', new T.Float32BufferAttribute(col, 3)); return o; }
const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1, d = 12) => new T.SphereGeometry(r, d, d * .75 | 0).scale(sx, sy, sz).translate(x, y, z), RED = 0xff5a5f, INK = 0x1a1d3c;
// ninjas are red here, so they stand out against the water. Middle of the body is 0, 0
const men = inst(merge([[ball(.2, 0, .2, 0, 1, 1.05, .9), RED], [ball(.27, 0, .56, 0), RED], [new T.CylinderGeometry(.279, .279, .17, 14).translate(0, .57, 0), INK], [ball(.055, -.1, .575, .255, 1, 1, .5, 8), 0xffffff], [ball(.055, .1, .575, .255, 1, 1, .5, 8), 0xffffff], [new T.BoxGeometry(.2, .07, .04).rotateZ(.5).translate(.3, .5, -.2), INK], [ball(.075, -.1, .05, .04, 1, .8, 1.3, 8), INK], [ball(.075, .1, .05, .04, 1, .8, 1.3, 8), INK]]).translate(0, -.4, 0), lam({ vertexColors: true, emissive: 0x7a1f28, emissiveIntensity: .5 }), 40);
const rings = inst(merge([0, 1, 2, 3, 4, 5, 6, 7].map(i => [new T.TorusGeometry(.33, .1, 8, 5, Math.PI / 4).rotateZ(i * Math.PI / 4).rotateX(Math.PI / 2), i % 2 ? 0xffffff : 0xffa62b])), lam({ vertexColors: true }), 40);
const marks = inst(new T.ConeGeometry(.24, .46, 4).rotateX(Math.PI), new T.MeshBasicMaterial({ color: 0xffd34d, toneMapped: false, depthTest: false }), 40, false); marks.renderOrder = 9;
const rockG = new T.IcosahedronGeometry(.64, 1); { const p = rockG.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + Math.sin(p.getX(i) * 9 + p.getY(i) * 7) * .045; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } rockG.computeVertexNormals(); }
const rocks = inst(rockG, lam({ color: 0xaab2cc, flatShading: true }), 6), kegs = inst(merge([[new T.CylinderGeometry(.32, .32, .72, 14), 0x7a4fe0], [new T.CylinderGeometry(.335, .335, .09, 14).translate(0, .2, 0), 0xffd34d], [new T.CylinderGeometry(.335, .335, .09, 14).translate(0, -.2, 0), 0xffd34d], [new T.BoxGeometry(.08, .2, .03).translate(0, .03, .33), 0xffffff], [new T.BoxGeometry(.08, .07, .03).translate(0, -.13, .33), 0xffffff]]), lam({ vertexColors: true }), 12);
const bombs = inst(merge([[ball(.24, 0, 0, 0), 0x2b3350], [new T.CylinderGeometry(.07, .07, .1, 8).translate(0, .25, 0), 0x8292b5], [ball(.07, 0, .36, 0), 0xffb52e]]), lam({ vertexColors: true }), 8);
const bits = inst(new T.BoxGeometry(1, 1, 1), lam({}), 360), puffs = inst(new T.IcosahedronGeometry(1, 1), new T.MeshBasicMaterial({ toneMapped: false }), 200, false), BIT = [], PUFF = [];
const bit = (x, y, z, c, vx, vy, s) => { if (BIT.length < 360) BIT.push({ x, y, z, vx, vy, vz: rr(1, 5), s, sy: rr(.5, 1), c, t: 0, rx: R() * 6, rz: R() * 6, w: rr(-9, 9) }); };
const puff = (x, y, s, c, sp = 1, d = .5) => { if (PUFF.length < 200) { const a = R() * 6.3, v = rr(.3, 1) * sp; PUFF.push({ x, y, z: rr(.6, 1.5), vx: Math.cos(a) * v, vy: Math.sin(a) * v + sp * .2, s, c, t: 0, d: d * rr(.7, 1.3) }); } };
const FIRE = [[1, .85, .4], [1, .5, .08], [.95, .22, .05]], DUST = [[.5, .42, .4], [.4, .34, .36]], FOAM = [[.85, .97, 1], [.6, .88, 1]], pick = a => a[R() * a.length | 0];

/* ---------- water: every particle is a soft dot on a hidden picture. Where dots add up there is water ---------- */
const WMAX = 2600, wPos = new T.BufferAttribute(new Float32Array(WMAX * 3), 3).setUsage(T.DynamicDrawUsage), wGeo = new T.BufferGeometry(); wGeo.setAttribute('position', wPos);
const wScene = new T.Scene(), wCam = new T.OrthographicCamera(0, 1, 1, 0, -10, 10), dots = new T.Points(wGeo, new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, uniforms: { size: { value: 10 } }, vertexShader: 'uniform float size;varying float f;void main(){f=position.z;gl_Position=projectionMatrix*viewMatrix*vec4(position.xy,0.,1.);gl_PointSize=size;}', fragmentShader: 'varying float f;void main(){float d=length(gl_PointCoord*2.-1.);float a=max(0.,1.-d*d);a=a*a*.46;gl_FragColor=vec4(a,a*f,0.,a);}' })); dots.frustumCulled = false; wScene.add(dots);
let wRT = null; const wU = { tex: { value: null }, px: { value: new T.Vector2() }, time: { value: 0 }, deep: { value: 0 }, box: { value: new T.Vector2() } };
const wMat = deep => new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...wU, deep: { value: deep } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `
  uniform sampler2D tex;uniform vec2 px,box;uniform float time,deep;varying vec2 u;
  void main(){ vec4 t=texture2D(tex,u);float a=smoothstep(.3,.4,t.r);if(a<.01)discard;
    float up=texture2D(tex,u+vec2(0.,px.y*7.)).r,l=texture2D(tex,u-vec2(px.x*3.,0.)).r,r=texture2D(tex,u+vec2(px.x*3.,0.)).r,far=texture2D(tex,u+vec2(0.,px.y*40.)).r;
    float foam=clamp(t.g/max(t.r,.05),0.,1.);foam=smoothstep(.25,.95,foam);
    float top=smoothstep(.5,.2,up),edge=smoothstep(.75,.32,t.r);vec2 w=u*box;
    float ray=sin(w.x*1.7+w.y*.9+time*.7)*sin(w.x*.8-w.y*1.6-time*.5);
    vec3 c=mix(vec3(.012,.20,.42),vec3(.02,.42,.68),smoothstep(.1,.8,1.-far*.8)+ray*.12);
    c=mix(c,vec3(.10,.66,.86),edge*.55+(r-l)*.25);c=mix(c,vec3(.62,.93,1.),clamp(foam*.75+top*.8,0.,1.));
    float al=mix(.74,.95,clamp(foam*.7+top,0.,1.));if(deep>.5){c=mix(vec3(.006,.10,.24),vec3(.12,.5,.7),top*.6);al=.85;}
    gl_FragColor=vec4(c,a*al);
    #include <colorspace_fragment>
  }` });
const front = new T.Mesh(new T.PlaneGeometry(1, 1), wMat(0)), behind = new T.Mesh(new T.PlaneGeometry(1, 1), wMat(1)); front.renderOrder = 4; behind.renderOrder = 1; tiles.g.renderOrder = 5; sc.add(front, behind);
function setWater() {
  const y0 = -1, y1 = S.h + .5, w = S.w, h = y1 - y0, W = 560, H = Math.round(W * h / w); wRT?.dispose(); wRT = new T.WebGLRenderTarget(W, H, { depthBuffer: false }); wU.tex.value = wRT.texture; wU.px.value.set(1 / W, 1 / H); wU.box.value.set(w, h);
  Object.assign(wCam, { left: 0, right: w, top: y1, bottom: y0 }); wCam.updateProjectionMatrix(); dots.material.uniforms.size.value = .74 * W / w;
  for (const [m, z] of [[front, .97], [behind, -.94]]) { m.scale.set(w, h, 1); m.position.set(w / 2, (y0 + y1) / 2, z); for (const k of ['tex', 'px', 'box', 'time']) m.material.uniforms[k] = wU[k]; }
}
function drawWater() {
  const a = wPos.array; for (let i = 0; i < S.n; i++) { a[i * 3] = S.x[i]; a[i * 3 + 1] = S.y[i]; const v = Math.hypot(S.vx[i], S.vy[i]); a[i * 3 + 2] = cl((v - 1.8) / 7, 0, 1) + (S.calm[i] < 1.1 ? .25 : 0); }
  wPos.needsUpdate = true; wGeo.setDrawRange(0, S.n); wU.time.value = clock; rd.setRenderTarget(wRT); rd.setClearColor(0, 0); rd.clear(); rd.render(wScene, wCam); rd.setRenderTarget(null);
}

/* ---------- game state ---------- */
const saved = JSON.parse(localStorage.getItem('dam_break') || '{"at":0,"best":{}}'), save = () => localStorage.setItem('dam_break', JSON.stringify(saved));
let S, n = cl(saved.at, 0, LEVELS.length - 1), state = 'play', slow = 1, slowT = 0, shake = 0, clock = 0, waitT = 0, popped = 0, show = 0, tilesDirty = true, dist = 30, zoom = 1, zoomTo = 1, tipT = 0, wreck = []; const look = V(0, 0, 0), focus = V(0, 0, 0);
const chunk = (x, y, c, vx, vy, k = 4) => { for (let i = 0; i < k; i++) bit(x + rr(-.2, .2), y + rr(-.2, .2), rr(-.6, 1), c, vx + rr(-2.5, 2.5), vy + rr(-1, 3.5), rr(.12, .27)); };
const on = (k, a, b, c, d) => ({
  tile(i, t, vx, vy) { const x = (i % S.W + .5) * TL, y = (Math.floor(i / S.W) + .5) * TL; tilesDirty = true; chunk(x, y, BASE[t], vx, vy, t === 'g' ? 6 : 4); if (R() < .6) puff(x, y, rr(.2, .4), pick(DUST), 1.4, .7); },
  burst(g) { if (g.kind === 'g') sfx.glass(); else sfx.burst(); shake = Math.max(shake, .55); buzz(30); },
  crackle(g) { sfx.crackle(); tilesDirty = true; for (const i of g.tiles) if (R() < .6) { const x = (i % S.W + .5) * TL, y = (Math.floor(i / S.W) + .5) * TL; bit(x + rr(-.2, .2), y, 1, BASE.c, rr(-.6, .6), rr(-.5, 1), .1); puff(x, y - .2, .16, pick(DUST), .5, .5); } },
  land(q) { sfx.bomb(); shake = Math.max(shake, .4); buzz(20); for (let i = 0; i < 16; i++) puff(q.x, q.y, rr(.16, .42), pick(FIRE), 3.2, .32); for (let i = 0; i < 6; i++) puff(q.x, q.y, rr(.25, .5), pick(DUST), 1.8, .7); },
  boom(q) { sfx.boom(); shake = 1; buzz(60); for (let i = 0; i < 26; i++) puff(q.x, q.y, rr(.3, .75), pick(R() < .55 ? FIRE : [[.66, .4, 1], [.45, .2, .95]]), 6, .42); for (let i = 0; i < 14; i++) puff(q.x, q.y, rr(.3, .6), pick(FOAM), 5, .6); },
  fuse(q) { sfx.fuse(); for (let i = 0; i < 6; i++) puff(q.x, q.y + .3, .14, pick(FOAM), 1.6, .4); }, thud(q, h) { sfx.thud(cl(h / 9, .1, 1)); if (h > 4) { shake = Math.max(shake, .25); for (let i = 0; i < 6; i++) puff(q.x, q.y - q.r, .25, pick(DUST), 1.5, .5); } }, smash() { sfx.thud(1); shake = Math.max(shake, .35); buzz(20); },
  out(g) { popped++; sfx.ninja(popped); hud(true); for (let i = 0; i < 7; i++) puff(g.x, g.y + .2, rr(.1, .2), pick(FOAM), 2.6, .4); },
  last() { slowT = calm ? 0 : 1.1; const g = S.guys.filter(g => g.st === 'dry'); focus.set(0, 0, 0); for (const q of g) focus.add(_v.set(q.x, q.y, 0)); focus.multiplyScalar(1 / Math.max(1, g.length)); },
})[k]?.(a, b, c, d);

function start(i) {
  n = i; saved.at = i; save(); const L = LEVELS[i]; S = null; const s = D.make(L, 1 + (R() * 1e6 | 0), on); S = s; state = 'play'; slow = 1; slowT = 0; shake = 0; waitT = 0; popped = 0; zoomTo = 1; tilesDirty = true; wreck = []; BIT.length = PUFF.length = 0;
  setWater(); back.scale.set(S.w, S.h - TL, 1); back.position.set(S.w / 2, (S.h - TL) / 2, -1); wallTex.repeat.set(S.w / 4, S.h / 4);
  cliff[0].scale.set(16, S.h + 6, 1); cliff[0].position.set(-8, S.h / 2 - 4, 0); cliff[1].scale.set(16, S.h + 6, 1); cliff[1].position.set(S.w + 8, S.h / 2 - 4, 0); cliff[2].scale.set(S.w, 14, 1); cliff[2].position.set(S.w / 2, -7, 0); sun.position.set(S.w / 2 - 4, S.h + 8, 15); sun.target.position.set(S.w / 2, S.h / 2, 0);
  $('mt').innerHTML = '<i></i>'.repeat(L.m); $('lv').innerHTML = `Level ${i + 1}<small>${L.name}</small>`; $('sheet').hidden = $('menu').hidden = true; $('foot').hidden = false; $('big').className = ''; tell(L.tip, 99); hud(); resize(); look.set(S.w / 2, midY, 0); zoom = 1;
}
let midY = 5; function tell(s, d = 2) { $('tip').textContent = s; $('tip').classList.remove('off'); tipT = d; }
function hud(bump) { $('nn').textContent = S.left; [...$('mt').children].forEach((e, i) => e.classList.toggle('no', i >= S.bombs)); if (bump) { const e = $('nin'); e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); } }
function big(a, b, lose) { const e = $('big'); e.innerHTML = `${a}<small>${b}</small>`; e.className = 'go' + (lose ? ' lose' : ''); }
function sheet(...bs) { const e = $('sheet'); e.innerHTML = ''; bs.forEach(([t, f], i) => { const b = document.createElement('button'); b.className = 'btn' + (i ? ' alt' : ''); b.textContent = t; b.onclick = f; e.append(b); }); e.hidden = false; $('foot').hidden = true; }
const plural = (k, w) => `${k} ${w}${k === 1 ? '' : 's'}`;
function won() { state = 'won'; show = 1.8; sfx.win(); const u = S.used, old = saved.best[n]; if (!old || u < old) saved.best[n] = u; save(); big('All washed out!', u === 1 ? 'With a single bomb!' : `With ${plural(u, 'bomb')}${old && u < old ? '. New best!' : ''}`);
  wreck = S.map.map((t, i) => 'bcg'.includes(t || '-') ? i : -1).filter(i => i >= 0).sort((a, b) => b - a + rr(-30, 30)); }                                     // then the rest of the dam goes too
function lost() { state = 'lost'; show = 1.3; sfx.lose(); const l = S.guys.filter(g => g.st === 'dry'); focus.set(0, 0, 0); for (const g of l) focus.add(_v.set(g.x, g.y, 0)); focus.multiplyScalar(1 / Math.max(1, l.length)); zoomTo = l.length < 4 ? .62 : .85; if (l.length > 3) focus.lerp(_v.set(S.w / 2, midY, 0), .5); big(l.length < 4 ? 'So close!' : 'Out of bombs', `${plural(S.left, 'ninja')} still dry`, true); }

/* ---------- camera ---------- */
const _v = V(0, 0, 0), _q = new T.Quaternion(), _m = new T.Matrix4(), _s = V(1, 1, 1), _e = new T.Euler(), _c = C3(0), UP = V(0, 1, 0);
function resize() { const w = innerWidth, h = innerHeight; rd.setPixelRatio(dpr); rd.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); if (!S) return; const t = Math.tan(cam.fov * Math.PI / 360), usable = 1 - 190 / h; dist = Math.max((S.w / 2 - .1) / (t * cam.aspect), (S.h + .4) / 2 / (t * Math.max(.5, usable))) + 1; midY = S.h / 2 - .15 - 12 / h * dist * t * 2; }
function camera(dt) {
  const near = state === 'lost' || slowT > 0; zoom += ((state === 'lost' ? zoomTo : slowT > 0 ? .8 : 1) - zoom) * Math.min(1, dt * 3.2); _v.set(S.w / 2, midY, 0); if (near) _v.lerp(focus, state === 'lost' ? .9 : .4); look.lerp(_v, Math.min(1, dt * 3.2));
  const d = dist * zoom, k = calm ? 0 : shake * shake * .28; cam.position.set(look.x + rr(-k, k), look.y + d * .05 + rr(-k, k), d); cam.lookAt(look.x, look.y, 0); shake = Math.max(0, shake - dt * 1.9);
}

/* ---------- input ---------- */
const ray = new T.Raycaster(), hit = V(0, 0, 0), plane = new T.Plane(V(0, 0, 1), -1), C = $('c');
function tap(px, py) {
  if (state !== 'play' || !S.left || S.bombs < 1) return; ray.setFromCamera({ x: px / innerWidth * 2 - 1, y: 1 - py / innerHeight * 2 }, cam); if (!ray.ray.intersectPlane(plane, hit)) return;
  const a = D.breakable(S, hit.x, hit.y); if (!a) { if (tipT < 2 || tipT > 9) { sfx.clang(); if (S.used) tell('Hit bricks, cracks or glass', 1.4); } return; }
  D.throwAt(S, a.x, a.y, { from: [S.w / 2 + (px / innerWidth - .5) * 3, look.y - dist * .25, dist * .55], spin: rr(6, 12) }); sfx.throw(); hud(); if (tipT > 2) tipT = .5; if (S.bombs === 1) tell('Last bomb!', 1.6); else if (!S.bombs) tell('No bombs left. Let it flow!', 2.5);
}
C.addEventListener('pointerdown', e => { snd.wake(); tap(e.clientX, e.clientY); }); C.addEventListener('contextmenu', e => e.preventDefault());
$('again').onclick = () => { snd.wake(); start(n); };
$('pause').onclick = () => { snd.wake(); const g = $('grid'); g.innerHTML = ''; LEVELS.forEach((L, i) => { const b = document.createElement('button'); b.textContent = i + 1; b.setAttribute('aria-label', `Level ${i + 1}, ${L.name}`); b.className = (saved.best[i] ? 'done ' : '') + (i === n ? 'cur' : ''); b.onclick = () => start(i); g.append(b); }); $('snd').textContent = `Sound: ${snd.on ? 'on' : 'off'}`; $('menu').hidden = false; };
$('resume').onclick = () => { $('menu').hidden = true; }; $('snd').onclick = () => { snd.toggle(); $('snd').textContent = `Sound: ${snd.on ? 'on' : 'off'}`; };
addEventListener('resize', resize); document.addEventListener('visibilitychange', () => snd.hush(document.hidden));

/* ---------- drawing ---------- */
const noise = i => { const v = Math.sin(i * 127.1) * 43758.5; return v - Math.floor(v); };
function drawTiles() {
  tilesDirty = false; const k = {}; for (const t in tiles) k[t] = 0; const put = (t, x, y, c, q, z = 0) => { _m.compose(_v.set(x, y, z), q || _q.identity(), _s.set(1, 1, 1)); tiles[t].setMatrixAt(k[t], _m); tiles[t].setColorAt(k[t]++, c); };
  S.map.forEach((t, i) => { if (!t) return; const x = (i % S.W + .5) * TL, y = (Math.floor(i / S.W) + .5) * TL, v = noise(i);
    if (t === '#') { put('#', x, y, _c.copy(BASE['#']).multiplyScalar(.86 + v * .2), null, v * .05); if (i + S.W < S.map.length && !S.map[i + S.W]) put('moss', x, y + TL / 2, _c.copy(BASE.moss).multiplyScalar(.8 + v * .35)); }
    else if (t === '/' || t === '\\') put('/', x, y, _c.copy(BASE['/']).multiplyScalar(1.05), t === '/' ? null : _q.setFromAxisAngle(UP, Math.PI));
    else { const g = S.group[i] >= 0 ? S.groups[S.group[i]] : null; put(t, x, y, _c.copy(BASE[t]).multiplyScalar((t === 'g' ? 1 : .9 + v * .18) * (g && t === 'c' ? 1 - g.dmg * .35 : 1)), null, t === 'c' ? .04 : 0); } });
  for (const t in tiles) { tiles[t].count = k[t]; tiles[t].instanceMatrix.needsUpdate = true; if (tiles[t].instanceColor) tiles[t].instanceColor.needsUpdate = true; }
}
const done = (m, i, col) => { m.count = i; m.instanceMatrix.needsUpdate = true; if (col && m.instanceColor) m.instanceColor.needsUpdate = true; };
function drawThings(dt) {
  let i = 0, r = 0, k = 0; for (const g of S.guys) { if (g.st === 'gone') continue; const dry = g.st === 'dry', cheer = state === 'lost' && dry, scared = dry && !cheer && (g.wet > .05 || S.fast > .12); let y = g.y + .02, tilt = 0, sq = 1; const zz = ((g.id * 37) % 5 - 2) * .12;
    if (!dry) { tilt = Math.sin(clock * 3 + g.ph) * .35 - cl(g.vx * .06, -.6, .6); _q.setFromEuler(_e.set(.12, Math.sin(clock * 1.7 + g.ph) * .7, tilt)); _m.compose(_v.set(g.x, g.y - .1, zz), _q, _s.set(1, 1, 1)); rings.setMatrixAt(r++, _m); y += .06; } else { if (cheer) y += Math.abs(Math.sin(clock * 7 + g.ph)) * .28; else if (scared) y += Math.abs(Math.sin(clock * 13 + g.ph)) * .1; else sq = 1 + Math.sin(clock * 2.2 + g.ph) * .035; _q.setFromAxisAngle(UP, scared ? Math.sin(clock * 6 + g.ph) * 1.2 : g.a + Math.sin(clock * .7 + g.ph) * .3); }
    _m.compose(_v.set(g.x, y, zz), _q, _s.set(.95 / sq, .95 * sq, .95 / sq)); men.setMatrixAt(i++, _m); if (cheer) { _m.compose(_v.set(g.x, g.y + 1 + Math.sin(clock * 6) * .12, 1), _q.setFromAxisAngle(UP, clock * 2), _s.set(1, 1, 1)); marks.setMatrixAt(k++, _m); } }
  done(men, i); done(rings, r); done(marks, k); i = 0; for (const b of S.rocks) { _q.setFromAxisAngle(_v.set(0, 0, 1), b.turn); _m.compose(_v.set(b.x, b.y, 0), _q, _s.set(1, 1, 1)); rocks.setMatrixAt(i++, _m); } done(rocks, i);
  i = 0; for (const f of S.fizz) if (!f.gone) { const u = f.lit ? 1 + Math.sin(clock * 45) * .08 + (S.t - f.lit) * .5 : 1; _m.compose(_v.set(f.x, f.y, 0), _q.identity(), _s.set(u, u, u)); kegs.setMatrixAt(i++, _m); if (f.lit && R() < dt * 50) puff(f.x, f.y + .3, .12, pick(FOAM), 2.4, .35); } done(kegs, i);
  i = 0; for (const a of S.throws) if (a.from && i < 8) { const u = 1 - a.t / D.CFG.FLY; _v.set(a.from[0] + (a.x - a.from[0]) * u, a.from[1] + (a.y - a.from[1]) * u + Math.sin(u * Math.PI) * 1.4, a.from[2] + (1 - a.from[2]) * u); _m.compose(_v, _q.setFromEuler(_e.set(u * a.spin, 0, .4)), _s.set(1, 1, 1)); bombs.setMatrixAt(i++, _m); } done(bombs, i);
  for (let j = BIT.length; j--;) { const b = BIT[j]; b.t += dt; b.vy -= 17 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z = Math.min(2.2, b.z + b.vz * dt); b.rx += b.w * dt; if (b.y < -4 || b.t > 2.2) { BIT[j] = BIT[BIT.length - 1]; BIT.pop(); } }
  BIT.forEach((b, j) => { const u = b.s * cl((2.2 - b.t) * 3, 0, 1); _m.compose(_v.set(b.x, b.y, b.z), _q.setFromEuler(_e.set(b.rx, b.rx * .7, b.rz)), _s.set(u * 1.3, u * b.sy, u)); bits.setMatrixAt(j, _m); bits.setColorAt(j, b.c); }); done(bits, BIT.length, true);
  for (let j = PUFF.length; j--;) { const p = PUFF[j]; p.t += dt / p.d; if (p.t >= 1) { PUFF[j] = PUFF[PUFF.length - 1]; PUFF.pop(); continue; } p.x += p.vx * dt; p.y += p.vy * dt; const f = Math.exp(-dt * 2.5); p.vx *= f; p.vy *= f; }
  PUFF.forEach((p, j) => { const u = p.s * (p.t < .25 ? .4 + p.t * 2.4 : 1 - (p.t - .25) * 1.33); _m.compose(_v.set(p.x, p.y, p.z), _q.identity(), _s.set(u, u, u)); puffs.setMatrixAt(j, _m); puffs.setColorAt(j, _c.setRGB(...p.c)); }); done(puffs, PUFF.length, true);
}
/* ---------- the loop ---------- */
let prev = 0, slowFrames = 0;
function advance(real) {
  if ($('menu').hidden) {
    if (slowT > 0) slowT -= real; slow += ((slowT > 0 ? .3 : 1) - slow) * Math.min(1, real * (slowT > 0 ? 14 : 3)); const dt = real * slow; clock += dt; D.step(S, dt);
    if (tipT > 0 && (tipT -= real) <= 0) $('tip').classList.add('off'); snd.rush(S.fast * 1.3);
    if (state === 'play') { if (!S.left) { waitT += real; if (waitT > 1) won(); } else if (S.bombs < 1 && !D.busy(S)) { waitT += real; if (waitT > .3) lost(); } else waitT = 0; }
    else { if (state === 'won' && wreck.length) for (let k = 0; k < 2 && wreck.length; k++) if (R() < real * 45) D.breakTile(S, wreck.pop(), rr(-2, 2), rr(0, 3)); if (show > 0 && (show -= real) <= 0) { if (state === 'won') { const more = n < LEVELS.length - 1; sheet([more ? 'Next level' : 'Play from the start', () => start(more ? n + 1 : 0)], ['Again', () => start(n)]); } else sheet(['Try again', () => start(n)]); } }
    if (tilesDirty) drawTiles(); drawThings(dt); camera(real); drawWater();
  }
  rd.render(sc, cam);
}
function frame(now) { requestAnimationFrame(frame); const ms = now - prev; prev = now; if (ms > 26 && ms < 200) { if (++slowFrames > 50 && dpr > 1) { dpr = Math.max(1, dpr - .35); resize(); slowFrames = 0; } } else if (slowFrames > 0) slowFrames -= .5; advance(Math.min(ms / 1000, .034)); }
start(n); window.damBreak = { get S() { return S; }, get state() { return state; }, start, tap, advance, cam };
if (!/[?&]manual/.test(location.search)) requestAnimationFrame(t => { prev = t; frame(t); });
})();
