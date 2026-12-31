/* Lava Break: scene, lava picture, effects, heating walls, input and game flow. The rules live in sim.js, the levels in levels.js. */
(function () {
'use strict';
const T = THREE, D = Dam, LEVELS = DAM_LEVELS, snd = DamSound, sfx = snd.play, TL = D.CFG.TILE, $ = i => document.getElementById(i);
const R = Math.random, rr = (a, b) => a + R() * (b - a), cl = (v, a, b) => Math.max(a, Math.min(b, v)), V = (x, y, z) => new T.Vector3(x, y, z), C3 = c => new T.Color(c), pick = a => a[R() * a.length | 0];
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, buzz = n => { try { navigator.vibrate?.(n); } catch { /* not supported */ } };

/* ---------- scene ---------- */
const rd = new T.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' }), stage = $('stage');
let dpr = Math.min(devicePixelRatio || 1, 2); rd.shadowMap.enabled = true; rd.shadowMap.type = T.PCFShadowMap; rd.toneMapping = T.ACESFilmicToneMapping; rd.toneMappingExposure = 1.2;
const sc = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, 1, 200);
sc.add(new T.HemisphereLight(0xb9a4ff, 0x4a1f3c, 1.75)); const sun = new T.DirectionalLight(0xffe2d0, 2.3); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.002; Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 11, bottom: -11, near: 1, far: 50 }); sc.add(sun, sun.target);
const lamps = [0, 1, 2].map(() => { const l = new T.PointLight(0xff8a2e, 0, 7.5, 1.3); l.position.set(5, 10, 1.9); sc.add(l); return l; });
{ const sky = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthWrite: false, depthTest: false, vertexShader: 'varying float y;void main(){y=uv.y;gl_Position=vec4(position.xy,1.,1.);}', fragmentShader: 'varying float y;void main(){vec3 c=mix(vec3(.16,.028,.10),vec3(.03,.012,.085),smoothstep(.6,1.,y));gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}' })); sky.frustumCulled = false; sky.renderOrder = -9; sc.add(sky); }
const canvasTex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
// one tile fills -TL/2 to TL/2, and the shapes below use their own size as picture position
const tileTex = f => { const t = canvasTex(128, 128, f); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1 / TL, 1 / TL); t.offset.set(.5, .5); return t; };
const CRACKS = [[0, 40, 30, 50, 54, 30, 82, 62, 128, 46], [54, 30, 64, 0], [82, 62, 70, 94, 88, 128], [70, 94, 26, 106, 0, 96], [88, 62, 108, 88, 128, 92]];
const drawCracks = (x, style, w) => { x.strokeStyle = style; x.lineWidth = w; x.lineJoin = x.lineCap = 'round'; for (const p of CRACKS) { x.beginPath(); x.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); x.stroke(); } };
const TEX = {
  '#': tileTex((x, w) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, w); x.fillStyle = '#0a003010'; for (const y of [42, 85]) x.fillRect(0, y, w, 4); for (let i = 0; i < 14; i++) { x.fillStyle = R() < .5 ? '#ffffff30' : '#1a006014'; x.beginPath(); x.roundRect(R() * w, R() * w, rr(8, 26), rr(5, 10), 4); x.fill(); } }),
  b: tileTex((x, w) => { x.fillStyle = '#5b6f9a'; x.fillRect(0, 0, w, w); for (let r = 0; r < 2; r++) for (let k = -1; k < 2; k++) { x.fillStyle = (r + k) % 2 ? '#ffffff' : '#e6f1ff'; x.beginPath(); x.roundRect(k * 128 + (r % 2) * 64 + 5, r * 64 + 5, 118, 54, 10); x.fill(); x.fillStyle = '#ffffffb0'; x.beginPath(); x.roundRect(k * 128 + (r % 2) * 64 + 14, r * 64 + 10, 96, 7, 4); x.fill(); } }),
  c: tileTex((x, w) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, w); x.fillStyle = '#00000012'; x.beginPath(); x.moveTo(0, 40); x.lineTo(54, 30); x.lineTo(82, 62); x.lineTo(70, 94); x.lineTo(0, 96); x.fill(); drawCracks(x, '#7a4a2c', 11); drawCracks(x, '#2b0f14', 6); }),
};
Object.assign(TEX, {
  p: tileTex((x, w) => { x.fillStyle = '#5a3018'; x.fillRect(0, 0, w, w); for (let r = 0; r < 2; r++) { x.fillStyle = r ? '#fff' : '#ead6bd'; x.fillRect(0, r * 64 + 3, w, 58); x.fillStyle = '#ffffff70'; x.fillRect(0, r * 64 + 3, w, 6); x.strokeStyle = '#7a451c55'; x.lineWidth = 3; for (let i = 0; i < 3; i++) { const y = r * 64 + 18 + i * 14; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(40, y + rr(-6, 6), 86, y + rr(-6, 6), 128, y); x.stroke(); } x.fillStyle = '#4a2812'; for (const q of r ? [30] : [98]) { x.beginPath(); x.arc(q, r * 64 + 32, 5, 0, 7); x.fill(); } } }),
  k: tileTex((x, w) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, w); for (const [c, p] of [['#c9c2e8', [0, 0, 70, 0, 40, 60, 0, 44]], ['#a79fd0', [70, 0, 128, 0, 128, 70, 84, 88, 40, 60]], ['#dcd6f6', [0, 44, 40, 60, 30, 128, 0, 128]], ['#b9b1de', [40, 60, 84, 88, 70, 128, 30, 128]], ['#938bc0', [84, 88, 128, 70, 128, 128, 70, 128]]]) { x.fillStyle = c; x.beginPath(); for (let i = 0; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); x.fill(); } }),
  X: tileTex((x, w) => { x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, w); x.fillStyle = '#2a2350'; for (let i = -1; i < 4; i++) { x.beginPath(); x.moveTo(i * 64, 100); x.lineTo(i * 64 + 32, 100); x.lineTo(i * 64 + 96, 28); x.lineTo(i * 64 + 64, 28); x.fill(); } x.fillStyle = '#c3cbe8'; x.fillRect(0, 0, w, 26); x.fillRect(0, 102, w, 26); x.fillStyle = '#6d78a8'; for (const a of [16, 112]) for (const b of [13, 115]) { x.beginPath(); x.arc(a, b, 6, 0, 7); x.fill(); } }),
});
Object.assign(TEX, {
  r: tileTex((x, w) => { x.fillStyle = '#ffd9c4'; x.fillRect(0, 0, w, w); for (let r = 0; r < 3; r++) for (let k = -1; k < 3; k++) { x.fillStyle = (r + k) % 2 ? '#d8432f' : '#c2341f'; x.beginPath(); x.roundRect(k * 64 + (r % 2) * 32 + 3, r * 42.7 + 3, 58, 37, 5); x.fill(); x.fillStyle = '#ffffff38'; x.fillRect(k * 64 + (r % 2) * 32 + 9, r * 42.7 + 7, 46, 5); } }),
  s: tileTex((x, w) => { x.fillStyle = '#5d6a7c'; x.fillRect(0, 0, w, w); x.fillStyle = '#c9d4df'; x.beginPath(); x.roundRect(5, 5, w - 10, w - 10, 20); x.fill(); x.fillStyle = '#eef4f8'; x.beginPath(); x.roundRect(12, 10, w - 24, 22, 11); x.fill(); x.fillStyle = '#9dabbb'; x.beginPath(); x.roundRect(12, w - 28, w - 24, 16, 8); x.fill(); x.fillStyle = '#93a2b4'; for (const [a, b, c] of [[38, 58, 7], [88, 50, 5], [76, 82, 8], [34, 86, 4]]) { x.beginPath(); x.ellipse(a, b, c * 1.3, c, 0, 0, 7); x.fill(); } }),
  t: tileTex((x, w) => { x.fillStyle = '#140a24'; x.fillRect(0, 0, w, w); for (let k = 0; k < 3; k++) { x.fillStyle = '#ff2038'; x.beginPath(); x.roundRect(k * 37 + 10, 10, 34, w - 20, 9); x.fill(); x.fillStyle = '#ff8b93'; x.fillRect(k * 37 + 15, 14, 6, w - 28); } x.fillStyle = '#1a1230'; x.fillRect(0, 34, w, 60); x.fillStyle = '#fff6dc'; x.fillRect(0, 39, w, 50); x.fillStyle = '#1a1230'; for (const a of [8, 88]) { x.fillRect(a, 45, 32, 11); x.fillRect(a + 11, 45, 11, 38); } x.fillRect(47, 45, 10, 38); x.fillRect(71, 45, 10, 38); x.beginPath(); x.moveTo(47, 45); x.lineTo(59, 45); x.lineTo(81, 83); x.lineTo(69, 83); x.fill(); }),
});
const split = n => new T.MeshBasicMaterial({ map: tileTex(x => { x.clearRect(0, 0, 128, 128); const L = [[64, 60, 40, 34, 46, 0], [64, 60, 96, 48, 128, 60], [64, 60, 58, 92, 76, 128], [64, 60, 26, 72, 0, 64], [96, 48, 104, 20, 92, 0], [26, 72, 22, 102, 34, 128], [58, 92, 96, 98, 128, 104]].slice(0, n); for (const [c, w, d] of [['#ffffffa0', 9, 4], ['#1c0d1e', n > 4 ? 11 : 8, 0]]) { x.strokeStyle = c; x.lineWidth = w; x.lineJoin = x.lineCap = 'round'; for (const p of L) { x.beginPath(); x.moveTo(p[0], p[1] + d); for (let i = 2; i < p.length; i += 2) x.lineTo(p[i], p[i + 1] + d); x.stroke(); } } if (n > 4) { x.fillStyle = '#1c0d1e'; x.beginPath(); x.moveTo(50, 48); x.lineTo(78, 46); x.lineTo(80, 72); x.lineTo(56, 78); x.fill(); } }), transparent: true, depthWrite: false });      // what one hit leaves, and two
const glowTex = tileTex((x, w) => { x.fillStyle = '#000'; x.fillRect(0, 0, w, w); x.filter = 'blur(5px)'; drawCracks(x, '#8a8a8a', 22); x.filter = 'none'; drawCracks(x, '#fff', 8); });
const lam = o => new T.MeshLambertMaterial(o), inst = (geo, mat, n, shadow = true) => { const m = new T.InstancedMesh(geo, mat, n); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.setColorAt(0, C3(0xffffff)); m.frustumCulled = false; m.count = 0; m.castShadow = m.receiveShadow = shadow; sc.add(m); return m; };
const soft = (pts, b = .035) => { const s = new T.Shape(pts.map(p => new T.Vector2(...p))); return new T.ExtrudeGeometry(s, { depth: 2 - b * 2, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 1 }).translate(0, 0, -1 + b); }, h2 = TL / 2;
const cube = soft([[-h2, -h2], [h2, -h2], [h2, h2], [-h2, h2]]), wedge = soft([[-h2, -h2], [h2, -h2], [h2, h2]], .01);
const tiles = { '#': inst(cube, lam({ map: TEX['#'] }), 700), b: inst(cube, lam({ map: TEX.b }), 260), c: inst(cube, lam({ map: TEX.c }), 160), g: inst(cube, new T.MeshPhysicalMaterial({ color: 0xd6ecff, transparent: true, opacity: .32, roughness: .08, depthWrite: false }), 80, false), p: inst(cube, lam({ map: TEX.p }), 200), k: inst(cube, lam({ map: TEX.k }), 200), r: inst(cube, lam({ map: TEX.r }), 300), s: inst(cube, lam({ map: TEX.s }), 300), t: inst(cube, lam({ map: TEX.t, emissive: 0x501018, emissiveIntensity: .5 }), 60), hit1: inst(new T.PlaneGeometry(TL, TL), split(4), 300, false), hit2: inst(new T.PlaneGeometry(TL, TL), split(7), 300, false), X: inst(cube, lam({ map: TEX.X }), 120), x: inst(cube, lam({ map: TEX['#'] }), 12), w: inst(cube, new T.MeshLambertMaterial({ transparent: true, opacity: .62, depthWrite: false, emissive: 0x0a4a9a, emissiveIntensity: .5 }), 160, false), top: inst(new T.BoxGeometry(TL, .07, 2.02), new T.MeshBasicMaterial({ toneMapped: false }), 60, false), '/': inst(wedge, lam({}), 60), moss: inst(new T.BoxGeometry(TL, .1, 2.08), lam({}), 300) };
const veinG = new T.PlaneGeometry(TL, TL), vHeat = new T.InstancedBufferAttribute(new Float32Array(160 * 4), 4).setUsage(T.DynamicDrawUsage); veinG.setAttribute('heat', vHeat);      // heat: how far through at the middle of the tile, how much it changes across and up, how close to bursting
const veins = new T.InstancedMesh(veinG, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { map: { value: glowTex }, time: { value: 0 } }, vertexShader: `attribute vec4 heat;varying vec2 u,w;varying float t,b;void main(){u=uv;vec4 p=instanceMatrix*vec4(position,1.);w=p.xy;t=heat.x+dot(position.xy,heat.yz);b=heat.w;gl_Position=projectionMatrix*modelViewMatrix*p;}`, fragmentShader: `
  uniform sampler2D map;uniform float time;varying vec2 u,w;varying float t,b;
  float h(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  void main(){ float k=t+(n(w*5.)-.5)*.34+(n(w*11.+time*.3)-.5)*.08;                      // above 0: the heat has come this far
    float in_=smoothstep(-.02,.10,k),deep=clamp(k*1.1,0.,1.)*.75+b*.6,c=texture2D(map,u).r,open=smoothstep(.62-deep*.42-b*.16,.80-deep*.30-b*.1,c),halo=smoothstep(.04,.6,c);
    float beat=.93+.07*sin(time*6.+w.x*3.);vec3 rock=mix(vec3(.30,.012,.006),vec3(.86,.075,.004),smoothstep(0.,.55,deep));rock=mix(rock,vec3(1.,.27,.012),smoothstep(.5,1.1,deep+b*.4));
    vec3 vein=mix(vec3(1.,.30,.01),vec3(1.,.80,.25),smoothstep(.1,.8,deep));float edge=smoothstep(.0,.05,k)*smoothstep(.17,.05,k)*(1.-b);
    vec3 col=rock*beat*(.86+.28*n(w*9.));col+=vec3(1.,.16,.01)*halo*(.18+deep*.4);col=mix(col,vein*(.95+b*.25),open);col+=vec3(1.,.40,.05)*edge*.55;
    float al=in_*.94;gl_FragColor=vec4(col*al,al);
    #include <colorspace_fragment>
  }` }), 160); veins.frustumCulled = false; veins.count = 0; veins.renderOrder = 3; sc.add(veins);
const BASE = { '#': C3(0x6656cf), b: C3(0x2aa7f0), r: C3(0xffffff), s: C3(0xffffff), t: C3(0xffffff), c: C3(0xffdf9e), g: C3(0xffffff), '/': C3(0x6d58d6), moss: C3(0x2fd08c), p: C3(0xc98a52), k: C3(0x6a5fae), X: C3(0x36e58c), Y: C3(0xff58d2), x: C3(0x8f9acb), y: C3(0x8f9acb), v: C3(0x4b2a5e), w: C3(0x3aa5ff) }, BLUE = C3(0x2aa7f0), YELLOW = C3(0xffc928), DEBRIS = { r: C3(0xd8432f), s: C3(0xc3cedb), t: C3(0xff2f45) }, EMBER = C3(0xff5a1c), SOOT = C3(0x2c1638), COAL = C3(0xc9500a);
const wallTex = canvasTex(256, 256, (x, w) => { x.fillStyle = '#22103f'; x.fillRect(0, 0, w, w); for (let r = 0; r < 8; r++) for (let k = -1; k < 5; k++) { x.fillStyle = ['#3a2068', '#341c5e', '#402473'][(r * 3 + k + 5) % 3]; x.beginPath(); x.roundRect(k * 64 + (r % 2) * 32 + 2, r * 32 + 2, 60, 28, 5); x.fill(); } }); wallTex.wrapS = wallTex.wrapT = T.RepeatWrapping;
const back = new T.Mesh(new T.PlaneGeometry(1, 1), lam({ map: wallTex })), cliff = [0, 1, 2].map(() => new T.Mesh(new T.BoxGeometry(1, 1, 2), lam({ color: 0x372a78 }))); back.receiveShadow = true; sc.add(back, ...cliff);

/* ---------- monsters and things ---------- */
function merge(parts) { const pos = [], nor = [], col = []; for (const [g0, c] of parts) { const g = g0.index ? g0.toNonIndexed() : g0, k = C3(c); pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) col.push(k.r, k.g, k.b); } const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); o.setAttribute('color', new T.Float32BufferAttribute(col, 3)); return o; }
const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1, d = 14) => new T.SphereGeometry(r, d, d * .75 | 0).scale(sx, sy, sz).translate(x, y, z), cone = (r, h, x, y, z, rz = 0) => new T.ConeGeometry(r, h, 8).rotateZ(rz).translate(x, y, z), bx = (w, h, d, x, y, z) => new T.BoxGeometry(w, h, d).translate(x, y, z);
const INK = 0x1a1230, BONE = 0xfff0c9, WHITE = 0xffffff, eye = (r, x, y, z) => [[ball(r, x, y, z, 1, 1, .6), WHITE], [ball(r * .5, x + r * .08, y - r * .06, z + r * .52, 1, 1, .5, 10), INK]], limbs = c => [[ball(.095, -.14, -.31, .05, 1.1, .7, 1.4, 10), c], [ball(.095, .14, -.31, .05, 1.1, .7, 1.4, 10), c], [ball(.08, -.31, -.06, .06, .8, 1.5, 1, 10), c], [ball(.08, .31, -.06, .06, .8, 1.5, 1, 10), c]];
const mouth = (y, w, z = .27) => [[ball(w, 0, y, z - .05, 1, .5, .5, 10), INK], [cone(.03, .07, -w * .45, y + .005, z + .015, Math.PI), WHITE], [cone(.03, .07, w * .45, y + .005, z + .015, Math.PI), WHITE]];
const KINDS = [
  [[ball(.31, 0, -.02, 0, 1, 1.06, .9), 0x86e83a], ...limbs(0x5fc41f), ...eye(.155, 0, .09, .2), ...mouth(-.15, .12), [cone(.075, .22, -.19, .31, 0, .45), BONE], [cone(.075, .22, .19, .31, 0, -.45), BONE]],
  [[ball(.3, 0, 0, 0, 1.08, .98, .9), 0xff5cb4], ...limbs(0xdb3a93), ...eye(.1, -.12, .08, .23), ...eye(.1, .12, .08, .23), ...mouth(-.13, .13), [cone(.11, .3, -.3, .24, 0, .95), 0xff5cb4], [cone(.11, .3, .3, .24, 0, -.95), 0xff5cb4], [ball(.05, 0, .42, 0, 1, 1, 1, 8), 0xffe04d], [new T.CylinderGeometry(.015, .015, .16, 5).translate(0, .33, 0), 0xdb3a93]],
  [[ball(.29, 0, .02, 0, .98, 1.16, .9), 0x35d5ff], ...limbs(0x12a7dd), ...eye(.12, -.11, .13, .19), ...eye(.085, .14, .1, .22), ...mouth(-.12, .11), [cone(.06, .17, -.13, .36, 0, .3), 0xffe04d], [cone(.07, .22, 0, .42, 0), 0xffe04d], [cone(.06, .17, .13, .36, 0, -.3), 0xffe04d]],
];
KINDS.push([[ball(.27, 0, 0, 0, 1.05, 1, .9), 0xffdf3d], ...eye(.105, -.105, .06, .2), ...eye(.105, .105, .06, .2), ...mouth(-.12, .11, .25), [cone(.07, .2, -.15, .28, 0, .25), 0x8a3fe0], [cone(.07, .2, .15, .28, 0, -.25), 0x8a3fe0], [ball(.05, -.08, -.27, .05, 1, .8, 1.3, 8), 0xe0a81e], [ball(.05, .08, -.27, .05, 1, .8, 1.3, 8), 0xe0a81e]]);
KINDS.push([[ball(.29, 0, .04, 0, 1, 1.08, .9), 0xfff1de], ...eye(.115, -.11, .1, .2), ...eye(.115, .11, .1, .2), ...mouth(-.1, .12), [ball(.13, -.14, -.3, .06, 1, .75, 1.5, 10), 0xff3b30], [ball(.13, .14, -.3, .06, 1, .75, 1.5, 10), 0xff3b30], [ball(.08, -.31, -.04, .06, .8, 1.5, 1, 10), 0xe6cdb0], [ball(.08, .31, -.04, .06, .8, 1.5, 1, 10), 0xe6cdb0], [ball(.27, 0, .2, 0, 1, .7, .92), 0xff3b30], [ball(.2, 0, .2, .17, 1.05, .22, 1, 10), 0xc41f22], [ball(.05, 0, .4, 0, 1, 1, 1, 8), 0xffffff]]);      // walks around: red cap and boots
const wingG = (() => { const s = new T.Shape(); s.moveTo(0, -.1); s.quadraticCurveTo(.2, .34, .56, .26); s.quadraticCurveTo(.5, .1, .54, -.06); s.quadraticCurveTo(.4, .02, .36, -.16); s.quadraticCurveTo(.22, -.04, .16, -.2); s.lineTo(0, -.1); return new T.ShapeGeometry(s, 8); })(), wings = inst(wingG, lam({ color: 0xa04bf2, side: T.DoubleSide, emissive: 0x3a1070, emissiveIntensity: .6 }), 24);
const gems = inst(new T.OctahedronGeometry(.2).scale(1, 1.25, 1), new T.MeshBasicMaterial({ toneMapped: false }), 8, false), mouths = inst(merge([-.55, .55].flatMap(z => [[new T.CylinderGeometry(.17, .44, .56, 14).translate(0, .03, z), 0x6b3a86], [new T.CylinderGeometry(.2, .23, .1, 14).translate(0, .3, z), 0x93569f], [new T.CylinderGeometry(.045, .07, .4, 6).rotateZ(.42).translate(.16, .06, z + .3), 0x4a2560], [new T.CylinderGeometry(.045, .07, .34, 6).rotateZ(-.5).translate(-.2, 0, z + .28), 0x4a2560]])), lam({ vertexColors: true }), 8), pits = inst(merge([-.55, .55].map(z => [new T.SphereGeometry(.16, 14, 8).scale(1, .55, 1).translate(0, .35, z), 0xffffff])), new T.MeshBasicMaterial({ toneMapped: false }), 8, false);
const beasts = KINDS.map(k => inst(merge(k), lam({ vertexColors: true, emissive: 0x33224a, emissiveIntensity: .7 }), 24));
const ghosts = inst(merge([[ball(.2, 0, .04, 0, 1, 1.1, .7), WHITE], [cone(.1, .22, -.1, -.16, 0, Math.PI), WHITE], [cone(.1, .24, .1, -.17, 0, Math.PI), WHITE], [ball(.035, -.07, .08, .13, 1, 1.4, .6, 8), INK], [ball(.035, .07, .08, .13, 1, 1.4, .6, 8), INK]]), new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .62, depthWrite: false }), 24, false); ghosts.renderOrder = 7;
const marks = inst(new T.ConeGeometry(.24, .46, 4).rotateX(Math.PI), new T.MeshBasicMaterial({ color: 0xb6f77c, toneMapped: false, depthTest: false }), 40, false); marks.renderOrder = 9;
const rockG = new T.IcosahedronGeometry(.64, 1); { const p = rockG.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + Math.sin(p.getX(i) * 9 + p.getY(i) * 7) * .045; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } rockG.computeVertexNormals(); }
const rocks = inst(rockG, lam({ color: 0xcfc6ff, flatShading: true }), 6), kegs = inst(merge([[new T.CylinderGeometry(.33, .33, .3, 16), 0xffffff], [new T.CylinderGeometry(.32, .3, .22, 16).translate(0, -.25, 0), 0xf0264f], [new T.CylinderGeometry(.3, .32, .22, 16).translate(0, .25, 0), 0xf0264f], [new T.CylinderGeometry(.02, .02, .2, 5).translate(.05, .44, 0), BONE], [bx(.09, .16, .03, -.12, 0, .32), INK], [bx(.09, .16, .03, 0, 0, .33), INK], [bx(.09, .16, .03, .12, 0, .32), INK]]), lam({ vertexColors: true }), 12);
const bombs = inst(merge([[ball(.25, 0, 0, 0), 0x35305c], [ball(.07, -.09, .1, .19, 1, 1, .6, 8), 0x9c93d8], [new T.CylinderGeometry(.075, .075, .1, 8).translate(0, .25, 0), 0x9c93d8], [ball(.08, 0, .36, 0), 0xffb52e]]), lam({ vertexColors: true }), 8);
const bits = inst(new T.BoxGeometry(1, 1, 1), lam({}), 360), puffs = inst(new T.IcosahedronGeometry(1, 1), new T.MeshBasicMaterial({ toneMapped: false }), 260, false), BIT = [], PUFF = [], GHOST = [];
const bit = (x, y, z, c, vx, vy, s) => { if (BIT.length < 360) BIT.push({ x, y, z, vx, vy, vz: rr(1, 5), s, sy: rr(.5, 1), c, t: 0, rx: R() * 6, rz: R() * 6, w: rr(-9, 9) }); };
const puff = (x, y, s, c, sp = 1, d = .5, up = .2, z = rr(.6, 1.5), drag = 2.5) => { if (PUFF.length < 260) { const a = R() * 6.3, v = rr(.3, 1) * sp; PUFF.push({ x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v + sp * up, s, c, t: 0, d: d * rr(.7, 1.3), drag }); } };
const lin = a => a.map(h => { const c = C3(h); return [c.r, c.g, c.b]; }), FIRE = lin([0xffe98a, 0xffa51f, 0xff5a12]), DUST = lin([0xa58bc4, 0x86709f]), ASH = lin([0x2a1c33, 0x3d2a45, 0x54405c]), STEAM = lin([0xf4f2ff, 0xd9d4f4, 0xffffff]), DROP = lin([0xffd34a, 0xff8a1c, 0xff6a10]);

/* ---------- lava: every particle is a soft dot on a hidden picture. Where dots add up there is lava.
   The picture also carries how hot it is and a random number that travels along, which is what makes the crust drift with the flow ---------- */
const WMAX = 2600, lPos = new T.BufferAttribute(new Float32Array(WMAX * 3), 3).setUsage(T.DynamicDrawUsage), lSeed = new T.BufferAttribute(new Float32Array(WMAX), 1).setUsage(T.DynamicDrawUsage), lGeo = new T.BufferGeometry(); lGeo.setAttribute('position', lPos); lGeo.setAttribute('seed', lSeed); lGeo.boundingSphere = new T.Sphere(V(0, 0, 0), 99);
const fine = rd.extensions.has('EXT_color_buffer_float') || rd.extensions.has('EXT_color_buffer_half_float'), AMP = fine ? .3 : .1;
const lScene = new T.Scene(), lCam = new T.OrthographicCamera(0, 1, 1, 0, -10, 10), dots = new T.Points(lGeo, new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, uniforms: { size: { value: 10 }, amp: { value: AMP } }, vertexShader: 'uniform float size;attribute float seed;varying vec2 f;void main(){f=vec2(position.z,seed);gl_Position=projectionMatrix*viewMatrix*vec4(position.xy,0.,1.);gl_PointSize=size;}', fragmentShader: 'uniform float amp;varying vec2 f;void main(){float d=length(gl_PointCoord*2.-1.);float a=max(0.,1.-d*d);a=a*a*amp;gl_FragColor=vec4(a,a*f.x,a*f.y,a);}' })); dots.frustumCulled = false; lScene.add(dots);
const U = { tex: { value: null }, glow: { value: null }, px: { value: new T.Vector2() }, box: { value: new T.Vector2() }, time: { value: 0 }, amp: { value: AMP } }, VS = 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const HEAD = `uniform sampler2D tex,glow;uniform vec2 px,box;uniform float time,amp;varying vec2 u;
  float h21(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
  float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
  vec3 ramp(float t){vec3 c=mix(vec3(.22,.006,.02),vec3(.80,.035,.004),smoothstep(0.,.34,t));c=mix(c,vec3(1.,.19,.004),smoothstep(.28,.6,t));c=mix(c,vec3(1.,.55,.03),smoothstep(.58,.9,t));return mix(c,vec3(1.,.93,.46),smoothstep(.88,1.22,t));}`;
const shader = (frag, add) => new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? T.AdditiveBlending : T.NormalBlending, uniforms: U, vertexShader: VS, fragmentShader: HEAD + frag });
const front = new T.Mesh(new T.PlaneGeometry(1, 1), shader(`
  void main(){ vec4 t=texture2D(tex,u);float d=t.r/amp,a=smoothstep(.6,.84,d);if(a<.01)discard;
    float heat=t.g/max(t.r,.0001),id=clamp((t.b/max(t.r,.0001)-.5)*3.2+.5,0.,1.);vec2 w=u*box;
    float up=texture2D(tex,u+vec2(0.,px.y*7.)).r/amp,dn=texture2D(tex,u-vec2(0.,px.y*7.)).r/amp,lf=texture2D(tex,u-vec2(px.x*6.,0.)).r/amp,rt=texture2D(tex,u+vec2(px.x*6.,0.)).r/amp;
    float n=vn(w*2.1+vec2(id*2.4,time*.10))*.62+vn(w*5.3-vec2(time*.12,id*3.))*.38,m=n*.66+id*.34;
    float rim=smoothstep(3.2,.8,d),top=smoothstep(1.5,.5,up),cool=1.-smoothstep(.14,.55,heat);
    float plate=smoothstep(.47,.545,m)*cool*(1.-rim*.35),vein=(1.-smoothstep(0.,.075,abs(m-.46)))*cool;
    float T=.27+heat*.40+(n-.5)*.62+(id-.5)*.34+rim*.24+top*.22;
    vec3 c=ramp(T);c=mix(c,ramp(T*.42),smoothstep(.50,.62,m)*.62*(1.-rim*.6)*(1.-cool));
    vec3 crust=mix(vec3(.030,.006,.012),vec3(.13,.012,.010),smoothstep(.8,.5,m))+vec3(.11,.026,.02)*smoothstep(.0,.05,vn((w+vec2(-.03,.03))*2.1+vec2(id*2.4,time*.10))-vn(w*2.1+vec2(id*2.4,time*.10)));
    c=mix(c,crust,plate*.92);c+=vec3(1.,.36,.03)*vein*.8;
    vec2 g=vec2(rt-lf,up-dn);float lit=clamp(dot(normalize(vec3(-g*.35,1.)),normalize(vec3(-.45,.7,.55))),0.,1.);
    c*=.82+lit*.34;c+=vec3(1.,.78,.36)*pow(lit,22.)*(.22+heat*.22)*(1.-plate);
    c=mix(c,vec3(1.,.80,.26),top*(.66+.3*heat));
    gl_FragColor=vec4(c,a);
    #include <colorspace_fragment>
  }`)), behind = new T.Mesh(new T.PlaneGeometry(1, 1), shader(`
  void main(){ vec4 t=texture2D(tex,u);float d=t.r/amp,a=smoothstep(.6,.9,d);if(a<.01)discard;float up=texture2D(tex,u+vec2(0.,px.y*8.)).r/amp;gl_FragColor=vec4(mix(vec3(.34,.02,.01),vec3(1.,.34,.03),smoothstep(1.6,.5,up)*.9),a);
    #include <colorspace_fragment>
  }`));
const haloF = k => `void main(){ float g=texture2D(glow,u).r,d=texture2D(tex,u).r/amp;gl_FragColor=vec4(vec3(1.,.27,.02)*g*${k}*(1.-smoothstep(.3,.9,d)*.85),1.); }`;
const wallGlow = new T.Mesh(new T.PlaneGeometry(1, 1), shader(haloF('.62'), true)), airGlow = new T.Mesh(new T.PlaneGeometry(1, 1), shader(haloF('.15'), true));      // light on the back wall, and a little in the air
front.renderOrder = 4; behind.renderOrder = 1; wallGlow.renderOrder = 0; airGlow.renderOrder = 5; tiles.g.renderOrder = 6; sc.add(front, behind, wallGlow, airGlow);
const bScene = new T.Scene(), bCam = new T.OrthographicCamera(-.5, .5, .5, -.5, -1, 1), bQuad = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: U, vertexShader: VS, fragmentShader: HEAD + `
  void main(){ float s=0.;for(int i=0;i<18;i++){float a=float(i)*2.4,r=sqrt((float(i)+.5)/18.)*1.15;vec4 t=texture2D(tex,u+vec2(cos(a),sin(a))*r/box);s+=smoothstep(.3,.9,t.r/amp)*(.35+.9*t.g/max(t.r,.0001));} gl_FragColor=vec4(s/18.,0.,0.,1.); }` })); bScene.add(bQuad);
let lRT = null, bRT = null;
function setLava() {
  const y0 = -1, y1 = S.h + .5, w = S.w, h = y1 - y0, W = 600, H = Math.round(W * h / w); lRT?.dispose(); bRT?.dispose(); lRT = new T.WebGLRenderTarget(W, H, { depthBuffer: false, type: fine ? T.HalfFloatType : T.UnsignedByteType }); bRT = new T.WebGLRenderTarget(W / 10, H / 10 | 0, { depthBuffer: false });
  U.tex.value = lRT.texture; U.glow.value = bRT.texture; U.px.value.set(1 / W, 1 / H); U.box.value.set(w, h); Object.assign(lCam, { left: 0, right: w, top: y1, bottom: y0 }); lCam.updateProjectionMatrix(); dots.material.uniforms.size.value = .76 * W / w;
  for (const [m, z] of [[front, .965], [behind, -.95], [wallGlow, -.98], [airGlow, 1.12]]) { m.scale.set(w, h, 1); m.position.set(w / 2, (y0 + y1) / 2, z); }
}
function drawLava() {
  const a = lPos.array, b = lSeed.array; for (let i = 0; i < S.n; i++) { a[i * 3] = S.x[i]; a[i * 3 + 1] = S.y[i]; a[i * 3 + 2] = S.heat[i]; b[i] = S.seed[i]; }
  lPos.needsUpdate = lSeed.needsUpdate = true; lGeo.setDrawRange(0, S.n); U.time.value = clock; rd.setClearColor(0, 0); rd.setRenderTarget(lRT); rd.clear(); rd.render(lScene, lCam); rd.setRenderTarget(bRT); rd.render(bScene, bCam); rd.setRenderTarget(null);
}

/* ---------- cracked walls: no meter, the wall shows it. Heat creeps through it from the side the lava is on, as far as the lava is enough.
   When it has gone all the way through, the cracks open wide, the wall sags and drips, and it bursts ---------- */
let WALLS = [];
function makeWalls() {
  WALLS = S.groups.map(g => { let x0 = 99, x1 = 0, y0 = 99, y1 = 0; for (const k of g.tiles) { const x = k % S.W, y = Math.floor(k / S.W); x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); } return { g, x0: x0 * TL, x1: x1 * TL, y0: y0 * TL, y1: y1 * TL, u: 0, dx: 0, dy: 1, q: 0 }; });
}
function heatWalls(dt) {
  for (const w of WALLS) { const g = w.g; if (g.gone || g.kind !== 'c') continue; const real = Math.min(1, g.load / g.need); w.u += (real - w.u) * Math.min(1, dt * (real > w.u ? 4 : .9)); if (real >= 1) w.u = Math.max(w.u, .97);
    if (g.load > 3) { let up = 0, dn = 0, lf = 0, rt = 0; for (const k of g.tiles) { up += count[k + S.W] || 0; dn += count[k - S.W] || 0; lf += count[k - 1] || 0; rt += count[k + 1] || 0; } const m = Math.max(up, dn, lf, rt); if (m > 2 && w.u < .5) { w.dx = m === lf ? -1 : m === rt ? 1 : 0; w.dy = w.dx ? 0 : m === up ? 1 : -1; } }      // which side the heat comes from
    const q = Math.floor(w.u * 4); if (q > w.q && q < 4) sfx.crackle(); w.q = q; const cx = (w.x0 + w.x1) / 2, cy = (w.y0 + w.y1) / 2, hx = (w.x1 - w.x0) / 2, hy = (w.y1 - w.y0) / 2, far = () => w.dx ? [cx - w.dx * hx, cy + rr(-1, 1) * hy] : [cx + rr(-1, 1) * hx, cy - w.dy * hy];
    if (w.u > .45 && R() < dt * (w.u - .3) * 9) { const [x, y] = far(); bit(x, y, rr(.7, 1.05), BASE.c, rr(-.4, .4), 0, rr(.05, .1)); }      // crumbs, then smoke, then drops of lava come out on the far side
    if (w.u > .7 && R() < dt * 9) { const [x, y] = far(); puff(x, y, rr(.07, .16), pick(DUST), .5, .8, .6, 1.1); } if (g.dmg > 0 && R() < dt * (14 + g.dmg * 40)) { const [x, y] = far(); if (PUFF.length < 240) PUFF.push({ x, y, z: 1.08, vx: rr(-.5, .5) - w.dx * 1.4, vy: rr(-.6, .3), s: rr(.05, .12), c: pick(DROP), t: 0, d: rr(.4, .7), g: 11, drag: .2 }); } }
}

/* ---------- game state ---------- */
const saved = JSON.parse(localStorage.getItem('lava_break') || '{"at":0,"best":{}}'), save = () => localStorage.setItem('lava_break', JSON.stringify(saved));
let S, n = cl(saved.at, 0, LEVELS.length - 1), state = 'play', slow = 1, slowT = 0, shake = 0, clock = 0, waitT = 0, popped = 0, show = 0, tilesDirty = true, dist = 30, zoom = 1, zoomTo = 1, tipT = 0, wreck = [], warm = null, count = null, tick = 0, midY = 7; const look = V(0, 0, 0), focus = V(0, 0, 0);
const at = i => [(i % S.W + .5) * TL, (Math.floor(i / S.W) + .5) * TL], chunk = (x, y, c, vx, vy, k = 4) => { for (let i = 0; i < k; i++) bit(x + rr(-.2, .2), y + rr(-.2, .2), rr(-.6, 1), c, vx + rr(-2.5, 2.5), vy + rr(-1, 3.5), rr(.12, .27)); };
const on = (k, a, b, c, d) => ({
  tile(i, t, vx, vy) { const [x, y] = at(i); tilesDirty = true; chunk(x, y, DEBRIS[t] || BASE[t], vx, vy, t === 'g' ? 6 : 4); if (R() < .6) puff(x, y, rr(.2, .4), pick(DUST), 1.4, .7); },
  burst(g) { if (g.kind === 'g') sfx.glass(); else { sfx.burst(); for (const i of g.tiles) { const [x, y] = at(i); for (let k = 0; k < 4; k++) puff(x, y, rr(.12, .34), pick(FIRE), 4.2, .45); } } shake = Math.max(shake, .7); buzz(35); },
  crackle(g) { sfx.crackle(); for (const i of g.tiles) if (R() < .7) { const [x, y] = at(i); bit(x + rr(-.2, .2), y, 1, BASE.c, rr(-.6, .6), rr(-.5, 1), .11); puff(x, y - .2, .12, pick(FIRE), .8, .5); } },
  crack(i, t) { tilesDirty = true; const [x, y] = at(i); sfx.crackle(); for (let k = 0; k < 3; k++) bit(x + rr(-.2, .2), y + rr(-.2, .2), 1, DEBRIS[t], rr(-2, 2), rr(0, 3), rr(.06, .13)); puff(x, y, rr(.12, .22), pick(DUST), 1, .5); },
  tnt(q) { sfx.boom(); tilesDirty = true; shake = Math.max(shake, .75); buzz(45); for (let i = 0; i < 26; i++) puff(q.x, q.y, rr(.22, .55), pick(FIRE), 5, .4); for (let i = 0; i < 8; i++) puff(q.x, q.y, rr(.2, .4), pick(ASH), 3, .8, .5); for (let i = 0; i < 8; i++) spray(q.x, q.y, 6); },
  land(q) { sfx.bomb(); shake = Math.max(shake, .4); buzz(20); for (let i = 0; i < 16; i++) puff(q.x, q.y, rr(.16, .42), pick(FIRE), 3.2, .32); for (let i = 0; i < 6; i++) puff(q.x, q.y, rr(.25, .5), pick(DUST), 1.8, .7); },
  boom(q) { sfx.boom(); shake = 1; buzz(60); for (let i = 0; i < 44; i++) puff(q.x, q.y, rr(.3, .8), pick(FIRE), 7, .45); for (let i = 0; i < 16; i++) puff(q.x, q.y, rr(.25, .5), pick(ASH), 4, .8, .5); for (let i = 0; i < 20; i++) spray(q.x, q.y, 7); },
  catch(k) { sfx.light(); const [x, y] = at(k); for (let i = 0; i < 5; i++) puff(x, y, rr(.12, .26), pick(FIRE), 1.4, .45, .8); },
  burnt(k) { tilesDirty = true; const [x, y] = at(k); chunk(x, y, SOOT, 0, 0, 3); for (let i = 0; i < 4; i++) puff(x, y, rr(.1, .22), pick(i % 2 ? FIRE : ASH), 1.2, .6, .7); },
  chill(k) { tilesDirty = true; sfx.steam(); const [x, y] = at(k); for (let i = 0; i < 7; i++) puff(x + rr(-.2, .2), y + .2, rr(.14, .34), pick(STEAM), 1.3, 1, 1.5, rr(.9, 1.4)); },
  switch(s) { sfx.chime(); shake = Math.max(shake, .3); buzz(30); const c = BASE[s.gate]; for (let i = 0; i < 20; i++) puff(s.x, s.y, rr(.08, .2), [c.r, c.g, c.b], 4, .55); },
  gate(k, g, i) { tilesDirty = true; if (i % 2 === 0) sfx.clank(); shake = Math.max(shake, .22); const [x, y] = at(k), c = BASE[g]; for (let j = 0; j < 3; j++) puff(x, y, rr(.08, .2), j ? pick(DUST) : [c.r, c.g, c.b], 1.8, .4); },
  wake(v) { sfx.rumble(); shake = Math.max(shake, .6); buzz(50); for (let i = 0; i < 10; i++) puff(v.x, v.y + .4, rr(.12, .3), pick(ASH), 1.6, .8, 1.4); }, spent(v) { for (let i = 0; i < 6; i++) puff(v.x, v.y + .5, rr(.12, .3), pick(ASH), 1, 1, 1.4); },
  fuse(q) { sfx.fuse(); }, thud(q, h) { sfx.thud(cl(h / 9, .1, 1)); if (h > 4) { shake = Math.max(shake, .25); for (let i = 0; i < 6; i++) puff(q.x, q.y - q.r, .25, pick(DUST), 1.5, .5); } }, smash() { sfx.thud(1); shake = Math.max(shake, .35); buzz(20); },
  out(g) { popped++; sfx.monster(popped); hud('nin'); for (let i = 0; i < 10; i++) puff(g.x, g.y, rr(.12, .3), pick(FIRE), 2.6, .4, .6); for (let i = 0; i < 6; i++) spray(g.x, g.y, 4); },
  gone(g) { for (let i = 0; i < 7; i++) puff(g.x, g.y + .2, rr(.08, .2), pick(ASH), 1.4, .8, 1.1); if (GHOST.length < 24) GHOST.push({ x: g.x, y: g.y + .3, t: 0, ph: R() * 6 }); },
  last() { slowT = calm ? 0 : 1.2; const g = S.guys.filter(g => g.st === 'alive'); focus.set(0, 0, 0); for (const q of g) focus.add(_v.set(q.x, q.y, 0)); focus.multiplyScalar(1 / Math.max(1, g.length)); },
})[k]?.(a, b, c, d);
const spray = (x, y, v) => { if (PUFF.length < 260) { const a = rr(.3, 2.8), s = v * rr(.4, 1); PUFF.push({ x, y, z: rr(.9, 1.4), vx: Math.cos(a) * s, vy: Math.sin(a) * s, s: rr(.05, .11), c: pick(DROP), t: 0, d: rr(.5, .9), g: 13, drag: .3 }); } };      // drops of lava that fly in an arc

function start(i) {
  n = i; saved.at = i; save(); const L = LEVELS[i]; S = D.make(L, 1 + (R() * 1e6 | 0), on); state = 'play'; slow = 1; slowT = 0; shake = 0; waitT = 0; popped = 0; zoomTo = 1; tilesDirty = true; wreck = []; BIT.length = PUFF.length = GHOST.length = 0; warm = new Float32Array(S.W * S.H); count = new Uint8Array(S.W * S.H);
  setLava(); makeWalls(); back.scale.set(S.w, S.h - TL, 1); back.position.set(S.w / 2, (S.h - TL) / 2, -1); wallTex.repeat.set(S.w / 4, S.h / 4);
  cliff[0].scale.set(16, S.h + 6, 1); cliff[0].position.set(-8, S.h / 2 - 3.25, 0); cliff[1].scale.set(16, S.h + 6, 1); cliff[1].position.set(S.w + 8, S.h / 2 - 3.25, 0); cliff[2].scale.set(S.w, 14, 1); cliff[2].position.set(S.w / 2, -7, 0); sun.position.set(S.w / 2 - 4, S.h + 8, 15); sun.target.position.set(S.w / 2, S.h / 2, 0);
  BASE.b.copy(L.small ? YELLOW : BLUE); $('lv').textContent = `Level ${i + 1}: ${L.name}`; $('sheet').hidden = $('menu').hidden = true; $('foot').hidden = false; $('big').className = ''; tell(L.tip, 99); hud(); resize(); look.set(S.w / 2, midY, 0); zoom = 1;
}
function tell(s, d = 2) { $('tip').textContent = s; $('tip').classList.remove('off'); tipT = d; }
function hud(bump) { $('nn').textContent = S.left; $('mn').textContent = S.bombs; $('mt').classList.toggle('low', S.bombs <= (S.L.m > 6 ? 3 : 1)); if (bump) { const e = $(bump); e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); } }
function big(a, b, lose) { const e = $('big'); e.innerHTML = `${a}<small>${b}</small>`; e.className = 'go' + (lose ? ' lose' : ''); }
function sheet(...bs) { const e = $('sheet'); e.innerHTML = ''; bs.forEach(([t, f], i) => { const b = document.createElement('button'); b.className = 'btn' + (i ? ' alt' : ''); b.textContent = t; b.onclick = f; e.append(b); }); e.hidden = false; $('foot').hidden = true; }
const plural = (k, w) => `${k} ${w}${k === 1 ? '' : 's'}`;
let spareT = 0;
function won() { state = 'won'; sfx.win(); const u = S.used, old = saved.best[n]; if (!old || u < old) saved.best[n] = u; save(); show = 1.8 + S.bombs * .13; spareT = .35; big('All fried!', S.bombs ? `${plural(S.bombs, 'bomb')} to spare!` : 'With the very last bomb!');
  wreck = S.map.map((t, i) => D.SOFT.includes(t || '-') ? i : -1).filter(i => i >= 0).sort((a, b) => b - a + rr(-30, 30)); }                                     // then everything else comes down too, first with the bombs that are left
function spare(dt) { if ((spareT -= dt) > 0) return; spareT = .13; const l = wreck.filter(k => S.map[k]), k = l.length ? l[R() * l.length | 0] : S.W * (3 + R() * (S.H - 6) | 0) + 3 + (R() * (S.W - 6) | 0), [x, y] = at(k); D.throwAt(S, x, y, { from: [S.w / 2 + rr(-2, 2), look.y - dist * .2, dist * .55], spin: rr(6, 12), bonus: true }); sfx.throw(); hud('mt'); }
function lost() { state = 'lost'; show = 1.3; sfx.lose(); const l = S.guys.filter(g => g.st === 'alive'); focus.set(0, 0, 0); for (const g of l) focus.add(_v.set(g.x, g.y, 0)); focus.multiplyScalar(1 / Math.max(1, l.length)); zoomTo = l.length < 4 ? .55 : .85; if (l.length > 3) focus.lerp(_v.set(S.w / 2, midY, 0), .5); big(l.length < 4 ? 'So close!' : 'Out of bombs', `${plural(S.left, 'monster')} survived`, true); }

/* ---------- camera: the level fills the space between the top bar and its name ---------- */
const _v = V(0, 0, 0), _q = new T.Quaternion(), _m = new T.Matrix4(), _s = V(1, 1, 1), _e = new T.Euler(), _c = C3(0), UP = V(0, 1, 0);
function resize() { const w = stage.clientWidth, h = stage.clientHeight; rd.setPixelRatio(dpr); rd.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); if (!S) return; const t = Math.tan(cam.fov * Math.PI / 360), top = 62, low = 40; dist = Math.max((S.w / 2 - .12) / (t * cam.aspect), S.h / 2 / (t * (1 - (top + low) / h))) + 1; midY = S.h / 2 - (low - top) / 2 / h * dist * t * 2; }
function camera(dt) {
  const near = state === 'lost'; zoom += ((near ? zoomTo : 1) - zoom) * Math.min(1, dt * 3.2); _v.set(S.w / 2, midY, 0); if (near) _v.lerp(focus, .9); look.lerp(_v, Math.min(1, dt * 3.2));
  const d = dist * zoom, k = calm ? 0 : shake * shake * .26; cam.position.set(look.x + rr(-k, k), look.y + d * .035 + rr(-k, k), d); cam.lookAt(look.x, look.y, 0); shake = Math.max(0, shake - dt * 1.9);
}

/* ---------- input ---------- */
const ray = new T.Raycaster(), hit = V(0, 0, 0), plane = new T.Plane(V(0, 0, 1), -1), C = $('c');
// small bombs land right where the finger was, unless there is nothing to break there
function tap(px, py) {                                                             // px, py: from the top left of the game picture
  if (state !== 'play' || !S.left || S.bombs < 1) return; const w = stage.clientWidth, h = stage.clientHeight; ray.setFromCamera({ x: px / w * 2 - 1, y: 1 - py / h * 2 }, cam); if (!ray.ray.intersectPlane(plane, hit)) return;
  const fly = S.guys.filter(g => g.fly && g.st === 'alive').map(g => [g, Math.hypot(g.x - hit.x, g.y - hit.y)]).sort((p, q) => p[1] - q[1])[0], got = fly && fly[1] < .55 ? fly[0] : null, a = got || (S.L.small && D.reaches(S, hit.x, hit.y) ? { x: hit.x, y: hit.y } : D.breakable(S, hit.x, hit.y)); if (!a) { if (tipT < 2 || tipT > 9) { sfx.clang(); for (let i = 0; i < 4; i++) puff(hit.x, hit.y, .1, pick(DUST), 1.4, .35); if (S.used) tell('Too hard. Hit bricks, cracks, wood or glass', 1.4); } return; }
  D.throwAt(S, a.x, a.y, { at: got, from: [S.w / 2 + (px / w - .5) * 3, look.y - dist * .2, dist * .55], spin: rr(6, 12) }); sfx.throw(); hud('mt'); if (tipT > 2) tipT = .5; if (S.bombs === 1) tell('Last bomb!', 1.6); else if (!S.bombs) tell('No bombs left. Let it flow!', 2.5);
}
C.addEventListener('pointerdown', e => { snd.wake(); const r = C.getBoundingClientRect(); tap(e.clientX - r.left, e.clientY - r.top); }); C.addEventListener('contextmenu', e => e.preventDefault());
$('again').onclick = () => { snd.wake(); start(n); };
$('pause').onclick = () => { snd.wake(); const g = $('grid'); g.innerHTML = ''; LEVELS.forEach((L, i) => { const b = document.createElement('button'); b.textContent = i + 1; b.setAttribute('aria-label', `Level ${i + 1}, ${L.name}`); b.className = (saved.best[i] ? 'done ' : '') + (i === n ? 'cur' : ''); b.onclick = () => start(i); g.append(b); }); $('snd').textContent = `Sound: ${snd.on ? 'on' : 'off'}`; $('menu').hidden = false; };
$('resume').onclick = () => { $('menu').hidden = true; }; $('snd').onclick = () => { snd.toggle(); $('snd').textContent = `Sound: ${snd.on ? 'on' : 'off'}`; };
addEventListener('resize', resize); document.addEventListener('visibilitychange', () => snd.hush(document.hidden));

/* ---------- drawing ---------- */
const noise = i => { const v = Math.sin(i * 127.1) * 43758.5; return v - Math.floor(v); };
function heatTiles(dt) {                                                           // tiles next to lava heat up, and the lamps follow the lava
  count.fill(0); const sum = lamps.map(() => [0, 0, 0]); for (let i = 0; i < S.n; i++) { const k = Math.floor(S.y[i] / TL) * S.W + Math.floor(S.x[i] / TL); if (k >= 0 && k < count.length && count[k] < 250) count[k]++;
    if (i % 5 === 0) { let b = 0, bd = 1e9; for (let j = 0; j < 3; j++) { const l = lamps[j].position, d = (l.x - S.x[i]) ** 2 + (l.y - S.y[i]) ** 2 + j * .4; if (d < bd) { bd = d; b = j; } } const q = .25 + S.heat[i]; sum[b][0] += S.x[i] * q; sum[b][1] += S.y[i] * q; sum[b][2] += q; } }
  lamps.forEach((l, j) => { const s = sum[j], k = Math.min(1, dt * 5); if (s[2]) { l.position.x += (s[0] / s[2] - l.position.x) * k; l.position.y += (s[1] / s[2] - l.position.y) * k; } else if (S.n) { const i = R() * S.n | 0; l.position.set(S.x[i], S.y[i], 1.9); } l.intensity += (Math.min(20, s[2] * .34) * rr(.92, 1.06) - l.intensity) * k; });
  for (let k = 0; k < warm.length; k++) { if (!S.map[k]) continue; const x = k % S.W, c = Math.max(x ? count[k - 1] : 0, x < S.W - 1 ? count[k + 1] : 0, count[k + S.W] || 0, count[k - S.W] || 0, count[k]), side = Math.max(x ? warm[k - 1] : 0, x < S.W - 1 ? warm[k + 1] : 0, warm[k + S.W] || 0, warm[k - S.W] || 0) * .62, to = c > 2 ? 1 : side > .08 ? side : 0; warm[k] += (to - warm[k]) * Math.min(1, dt * (to ? 1.6 : .35)); }
}
function drawTiles() {
  tilesDirty = false; const k = { v: 0 }; for (const t in tiles) k[t] = 0; const put = (t, x, y, q, z = 0, s = 1) => { _m.compose(_v.set(x, y, z), q || _q.identity(), _s.set(s, s, 1)); tiles[t].setMatrixAt(k[t], _m); tiles[t].setColorAt(k[t]++, _c); };
  S.map.forEach((t, i) => { if (!t) return; const [x, y] = at(i), v = noise(i), w = warm[i];
    if (t === '#' || t === '/' || t === '\\') { _c.copy(BASE['#']).multiplyScalar(.93 + v * .13).lerp(COAL, w * w * .8); if (t === '#') put('#', x, y); else put('/', x, y, t === '/' ? null : _q.setFromAxisAngle(UP, Math.PI)); if (t === '#' && i + S.W < S.map.length && !S.map[i + S.W]) { _c.copy(BASE.moss).multiplyScalar(.88 + v * .22).lerp(SOOT, w * .85); put('moss', x, y + h2); } }
    else { const g = S.group[i] >= 0 ? S.groups[S.group[i]] : null; _c.copy(BASE[t]).multiplyScalar(t === 'g' ? 1 : .94 + v * .12); if (t === 'b') _c.lerp(SOOT, w * .16);
      if (t === 't') { const f = S.fuses.get(i); if (f) { const u = 1.06 + Math.sin(clock * 50) * .05; if (Math.sin(clock * 44) > 0) _c.setRGB(2.4, 2, 1.6); put('t', x, y, null, .12, u); } else { _c.multiplyScalar(1.12 + Math.sin(clock * 3.2 + v * 6) * .12); put('t', x, y, null, .06, 1.12); } return; }
      if (t === 'r' || t === 's') { put(t, x, y); const h = (t === 'r' ? 2 : 3) - S.hp[i]; if (h > 0) { _c.setRGB(1, 1, 1); put(h > 1 || t === 'r' ? 'hit2' : 'hit1', x, y, _q.setFromAxisAngle(V(0, 0, 1), Math.floor(v * 4) * Math.PI / 2), 1.02); } return; } if (t === 'w') { const up = S.map[i + S.W] !== 'w'; if (up) { _c.set(0xbfeaff); put('top', x, y + h2 - .05 + Math.sin(clock * 2.4 + x * 2.2) * .018); } _c.copy(BASE.w); put('w', x, y); return; }
      if (t === 'v') return; if (t === 'x' || t === 'y') { put('x', x, y); return; } if (t === 'X' || t === 'Y') { put('X', x, y); return; }
      if (t === 'p' || t === 'k') { const h = t === 'p' ? (S.burning.has(i) ? (S.t - S.burning.get(i)) / D.CFG.WOOD : 0) : cl(1 - (S.t - S.cold[i]) / 3.2, 0, 1); if (t === 'p') _c.lerp(SOOT, h * .75); put(t, x, y); if (h > .02 && k.v < 159) { _m.makeTranslation(x, y, 1.03); veins.setMatrixAt(k.v, _m); vHeat.array.set([h * 1.1, 0, 0, t === 'p' ? h * .5 : 0], k.v * 4); k.v++; } return; }      // burning planks glow, fresh stone cools down
      if (t !== 'c') { put(t, x, y); return; }
      const o = WALLS[g.id], d = g.dmg, cx = (o.x0 + o.x1) / 2, cy = (o.y0 + o.y1) / 2, hx = (o.x1 - o.x0) / 2, hy = (o.y1 - o.y0) / 2, bow = o.dx ? 1 - ((y - cy) / hy) ** 2 : 1 - ((x - cx) / hx) ** 2, push = bow * (d * d * .2 + d * .05), jit = d > .45 ? Math.sin(clock * 70 + i) * .012 * d : 0;
      const px = x - o.dx * push + jit, py = y - o.dy * push, z = .02 + d * .1; _c.lerp(SOOT, o.u * .22); put('c', px, py, null, z, 1);                               // it bends away from the lava before it goes
      if (o.u > .015) { const L = (o.dx ? hx : hy) * 2, far = o.dx ? (cx + o.dx * hx - x) * o.dx : (cy + o.dy * hy - y) * o.dy, full = o.u * 1.28 - .1 + d * .6; _m.makeTranslation(px, py, 1.012 + z); veins.setMatrixAt(k.v, _m); vHeat.array.set([full - far / L, o.dx / L, o.dy / L, Math.min(1, d)], k.v * 4); k.v++; } } });
  for (const t in tiles) { tiles[t].count = k[t]; tiles[t].instanceMatrix.needsUpdate = true; if (tiles[t].instanceColor) tiles[t].instanceColor.needsUpdate = true; } veins.count = k.v; veins.instanceMatrix.needsUpdate = vHeat.needsUpdate = true; veins.material.uniforms.time.value = clock;
}
const done = (m, i, col) => { m.count = i; m.instanceMatrix.needsUpdate = true; if (col && m.instanceColor) m.instanceColor.needsUpdate = true; };
function drawThings(dt) {
  let i = 0, k = 0; let nw = 0; const c = KINDS.map(() => 0), panic = S.fast > .1; for (const g of S.guys) { if (g.st === 'gone') continue; const cheer = state === 'lost' && g.st === 'alive', scared = g.st === 'alive' && !cheer && (g.hot > .02 || panic || !!g.sees); let y = g.y + .02, sx = 1, sy = 1, ry = g.a + Math.sin(clock * .7 + g.ph) * .35, rz = 0; const zz = ((g.id * 37) % 5 - 2) * .12; _c.setRGB(1, 1, 1);
    if (g.st === 'dead') { const u = cl((S.t - g.t0) / D.CFG.BURN, 0, 1); y += Math.sin(Math.min(1, u * 1.6) * Math.PI) * .42; sy = 1 + Math.sin(u * 22) * .16 * (1 - u); sx = 1 / sy * (1 - u * .15); rz = Math.sin(u * 26) * .3; ry = u * 5; if (u < .16) _c.setRGB(3, 2, .8); else _c.setRGB(1.2, .35, .12).lerp(_k.setRGB(.045, .03, .05), Math.min(1, (u - .16) * 1.9)); if (R() < dt * 34) puff(g.x + rr(-.2, .2), y + rr(-.1, .3), rr(.1, .22), pick(u < .6 ? FIRE : ASH), .7, .4, 2); }      // a hop, a flash, then charcoal
    else if (cheer) { const h = Math.abs(Math.sin(clock * 7 + g.ph)); y += h * .3; sy = 1 + h * .1; rz = Math.sin(clock * 7 + g.ph) * .14; } else if (scared) { const h = Math.abs(Math.sin(clock * 12 + g.ph)); y += h * .13; ry = Math.sin(clock * 5 + g.ph) * .9; sy = 1 + h * .1; } else if (g.walk && Math.abs(g.vx) > .3 && g.floor) { g.face = (g.face || 0) + (Math.sign(g.vx) * 1.05 - (g.face || 0)) * Math.min(1, dt * 9); const w = clock * 11 + g.ph; y += Math.abs(Math.sin(w)) * .06; rz = Math.sin(w) * .13; ry = g.face; } else if (g.walk) { g.face = (g.face || 0) * (1 - Math.min(1, dt * 5)); ry = g.face + Math.sin(clock * 1.3 + g.ph) * .4; sy = 1 + Math.sin(clock * 3 + g.ph) * .04; } else { sy = 1 + Math.sin(clock * 2.4 + g.ph) * .045; sx = 1 / sy; }
    _m.compose(_v.set(g.x, y - (1 - sy) * .36, zz), _q.setFromEuler(_e.set(0, ry, rz)), _s.set(sx * 1.08, sy * 1.08, sx * 1.08)); if (g.fly && g.st === 'alive' && nw < 23) { const flap = Math.sin(clock * (S.t - (g.scared || -9) < .3 ? 34 : 15) + g.ph) * .75; for (const s of [-1, 1]) { wings.setMatrixAt(nw++, new T.Matrix4().compose(V(g.x + s * .2, y + .04, zz - .05), new T.Quaternion().setFromEuler(new T.Euler(0, (s < 0 ? Math.PI : 0) - s * flap, 0)), V(1.05, 1.05, 1.05))); } } const m = beasts[g.kind]; m.setMatrixAt(c[g.kind], _m); m.setColorAt(c[g.kind]++, _c); if (cheer) { _m.compose(_v.set(g.x, g.y + 1.05 + Math.sin(clock * 6) * .12, 1), _q.setFromAxisAngle(UP, clock * 2), _s.set(1, 1, 1)); marks.setMatrixAt(k++, _m); } }
  beasts.forEach((m, j) => done(m, c[j], true)); done(marks, k); done(wings, nw);
  let q = 0; for (const s of S.switches) { const col = BASE[s.gate], p = s.on ? 1.5 : .62 + s.heat * .8 + Math.sin(clock * 3) * .06; _m.compose(_v.set(s.x, s.y, 1.06), _q.setFromAxisAngle(UP, clock * (s.on ? 3 : .9)), _s.setScalar(1 + s.heat * .15)); gems.setMatrixAt(q, _m); gems.setColorAt(q++, _c.copy(col).multiplyScalar(p)); } done(gems, q, true);
  q = 0; for (const v of S.vents) { const a = v.lit && !v.done ? 1 : 0, tr = a ? .02 : 0; _m.compose(_v.set(v.x + rr(-tr, tr), v.y, 0), _q.identity(), _s.set(1, 1, 1)); mouths.setMatrixAt(q, _m); pits.setMatrixAt(q, _m); pits.setColorAt(q++, a ? _c.setRGB(1, .62, .12) : v.done ? _c.setRGB(.06, .02, .05) : _c.setRGB(.55 + Math.sin(clock * 2.6) * .12, .09, .02)); } done(mouths, q); done(pits, q, true);
  for (let j = GHOST.length; j--;) if ((GHOST[j].t += dt / 1.5) >= 1) GHOST.splice(j, 1); GHOST.forEach((g, j) => { const u = g.t, s = (u < .15 ? u / .15 : 1 - cl((u - .7) / .3, 0, 1)) * .95; _m.compose(_v.set(g.x + Math.sin(u * 8 + g.ph) * .16, g.y + u * 1.7, 1.3), _q.setFromEuler(_e.set(0, Math.sin(u * 7) * .4, 0)), _s.set(s, s, s)); ghosts.setMatrixAt(j, _m); }); done(ghosts, GHOST.length);
  i = 0; for (const b of S.rocks) { _q.setFromAxisAngle(_v.set(0, 0, 1), b.turn); _m.compose(_v.set(b.x, b.y, 0), _q, _s.set(1, 1, 1)); rocks.setMatrixAt(i, _m); rocks.setColorAt(i++, _c.setRGB(1, 1, 1).lerp(EMBER, b.hot * .5)); } done(rocks, i, true);
  i = 0; for (const f of S.kegs) if (!f.gone) { const u = f.lit ? 1 + Math.sin(clock * 45) * .08 + (S.t - f.lit) * .5 : 1; _m.compose(_v.set(f.x, f.y, 0), _q.identity(), _s.set(u, u, u)); kegs.setMatrixAt(i, _m); kegs.setColorAt(i++, _c.setRGB(1, 1, 1).multiplyScalar(f.lit && Math.sin(clock * 40) > 0 ? 2.2 : 1)); if (f.lit && R() < dt * 60) puff(f.x, f.y + .45, .1, pick(FIRE), 2.4, .35); } done(kegs, i, true);
  i = 0; for (const a of S.throws) if (a.from && i < 8) { const u = 1 - a.t / D.CFG.FLY; _v.set(a.from[0] + (a.x - a.from[0]) * u, a.from[1] + (a.y - a.from[1]) * u + Math.sin(u * Math.PI) * 1.4, a.from[2] + (1 - a.from[2]) * u); _m.compose(_v, _q.setFromEuler(_e.set(u * a.spin, 0, .4)), _s.set(1, 1, 1)); bombs.setMatrixAt(i++, _m); } done(bombs, i);
  for (let j = BIT.length; j--;) { const b = BIT[j]; b.t += dt; b.vy -= 17 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z = Math.min(2.2, b.z + b.vz * dt); b.rx += b.w * dt; if (b.y < -4 || b.t > 2.2) { BIT[j] = BIT[BIT.length - 1]; BIT.pop(); } }
  BIT.forEach((b, j) => { const u = b.s * cl((2.2 - b.t) * 3, 0, 1); _m.compose(_v.set(b.x, b.y, b.z), _q.setFromEuler(_e.set(b.rx, b.rx * .7, b.rz)), _s.set(u * 1.3, u * b.sy, u)); bits.setMatrixAt(j, _m); bits.setColorAt(j, b.c); }); done(bits, BIT.length, true);
  for (let j = PUFF.length; j--;) { const p = PUFF[j]; p.t += dt / p.d; if (p.t >= 1) { PUFF[j] = PUFF[PUFF.length - 1]; PUFF.pop(); continue; } if (p.g) p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; const f = Math.exp(-dt * p.drag); p.vx *= f; p.vy *= f; }
  PUFF.forEach((p, j) => { const u = p.s * (p.bub ? (p.t < .85 ? Math.sqrt(p.t / .85) : 1.25) : p.t < .25 ? .4 + p.t * 2.4 : 1 - (p.t - .25) * 1.33); _m.compose(_v.set(p.x, p.y, p.z), _q.identity(), _s.set(u, u, u)); puffs.setMatrixAt(j, _m); puffs.setColorAt(j, _c.setRGB(...p.c)); }); done(puffs, PUFF.length, true);
}
const _k = C3(0);
function lavaFx(dt) {                                                              // embers rise from the surface, bubbles swell and pop, fast lava throws drops
  for (const k of S.burning.keys()) if (R() < dt * 16) { const [x, y] = at(k); puff(x + rr(-.25, .25), y + rr(-.1, .3), rr(.1, .22), pick(FIRE), .5, .5, 2.4, rr(.8, 1.15)); }
  for (const v of S.vents) if (v.lit && !v.done) { shake = Math.max(shake, .24); if (S.t - v.lit > .7 && R() < dt * 40) spray(v.x + rr(-.15, .15), v.y + .5, 8.5); }
  if (!S.n) return; for (let q = dt * 60; q > R(); q--) { const i = R() * S.n | 0, x = S.x[i], y = S.y[i], k = (Math.floor(y / TL) + 1) * S.W + Math.floor(x / TL), open = k < count.length && k >= 0 && !S.map[k] && count[k] < 3, v = Math.hypot(S.vx[i], S.vy[i]);
    if (v > 5 && S.calm[i] < 1.9 && R() < .6) spray(x, y, 3.4); else if (open && R() < .5) PUFF.length < 200 && PUFF.push({ x, y: y + .1, z: rr(.5, 1.2), vx: rr(-.3, .3), vy: rr(.7, 1.9), s: rr(.025, .06), c: pick(FIRE), t: 0, d: rr(.9, 1.9), drag: .3 }); else if (open && v < .8 && R() < .22 && PUFF.length < 200) { PUFF.push({ x, y: y + .12, z: .95, vx: 0, vy: .1, s: rr(.08, .17), c: DROP[1], t: 0, d: rr(.5, .9), drag: 1, bub: true }); } }
}
/* ---------- the loop ---------- */
let prev = 0, slowFrames = 0;
function advance(real) {
  if ($('menu').hidden) {
    if (slowT > 0) slowT -= real; slow += ((slowT > 0 ? .3 : 1) - slow) * Math.min(1, real * (slowT > 0 ? 14 : 3)); const dt = real * slow; clock += dt; D.step(S, dt);
    if (tipT > 0 && (tipT -= real) <= 0) $('tip').classList.add('off'); snd.rush(.12 + S.fast * 1.4);
    if (state === 'play') { if (!S.left) { waitT += real; if (waitT > 1.1) won(); } else if (S.bombs < 1 && !D.busy(S)) { waitT += real; if (waitT > .3) lost(); } else waitT = 0; }
    else { if (state === 'won' && S.bombs) spare(real); else if (state === 'won' && wreck.length) for (let k = 0; k < 2 && wreck.length; k++) if (R() < real * 45) D.breakTile(S, wreck.pop(), rr(-2, 2), rr(0, 3)); if (show > 0 && (show -= real) <= 0) { if (state === 'won') { const more = n < LEVELS.length - 1; sheet([more ? 'Next level' : 'Play from the start', () => start(more ? n + 1 : 0)], ['Again', () => start(n)]); } else sheet(['Try again', () => start(n)]); } }
    heatTiles(dt); heatWalls(dt); if (tilesDirty || ++tick % 2 === 0) drawTiles(); lavaFx(dt); drawThings(dt); camera(real); drawLava();
  }
  rd.render(sc, cam);
}
function frame(now) { requestAnimationFrame(frame); const ms = now - prev; prev = now; if (ms > 26 && ms < 200) { if (++slowFrames > 50 && dpr > 1) { dpr = Math.max(1, dpr - .35); resize(); slowFrames = 0; } } else if (slowFrames > 0) slowFrames -= .5; advance(Math.min(ms / 1000, .034)); }
start(n); window.damBreak = { get S() { return S; }, get state() { return state; }, start, tap, advance, cam };
if (!/[?&]manual/.test(location.search)) requestAnimationFrame(t => { prev = t; frame(t); });
})();
