/* Burn Down: scene, effects, input and game flow. The rules live in sim.js, the levels in levels.js. */
(function () {
'use strict';
const T = THREE, B = Burn, LEVELS = BURN_LEVELS, snd = BurnSound, sfx = snd.play, $ = i => document.getElementById(i);
const R = Math.random, rr = (a, b) => a + R() * (b - a), cl = (v, a, b) => Math.max(a, Math.min(b, v)), V = (x, y, z) => new T.Vector3(x, y, z), C3 = c => new T.Color(c);
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, buzz = n => { try { navigator.vibrate?.(n); } catch { /* not supported */ } };

/* ---------- scene ---------- */
const rd = new T.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' });
let dpr = Math.min(devicePixelRatio || 1, 2); rd.setPixelRatio(dpr); rd.shadowMap.enabled = true; rd.shadowMap.type = T.PCFShadowMap; rd.toneMapping = T.NeutralToneMapping; rd.toneMappingExposure = 1;      // keeps strong colours strong
const sc = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, 1, 260); sc.background = C3(0x2a1a55);
sc.add(new T.HemisphereLight(0xd6d6ff, 0x6a5590, 2.15));
const moon = new T.DirectionalLight(0xfff0e2, 2.4); moon.position.set(-8, 17, 10); moon.castShadow = true; moon.shadow.mapSize.set(1024, 1024); Object.assign(moon.shadow.camera, { left: -9, right: 9, top: 10, bottom: -9, near: 1, far: 45 }); moon.shadow.bias = -.0015; moon.shadow.normalBias = .03; moon.shadow.radius = 4; sc.add(moon, moon.target);
const lamps = [0, 1, 2].map(() => { const l = new T.PointLight(0xff7a26, 0, 15, 1.4); l.position.set(0, 3, 0); sc.add(l); return l; });
const canvasTex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };

// night sky, the same behind every view
{ const sky = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthWrite: false, depthTest: false, vertexShader: 'varying float y;void main(){y=uv.y;gl_Position=vec4(position.xy,1.,1.);}', fragmentShader: 'varying float y;void main(){vec3 c=mix(vec3(.032,.014,.085),vec3(.052,.018,.115),smoothstep(0.,.35,y));c=mix(c,vec3(.078,.02,.125),smoothstep(.3,.62,y));c=mix(c,vec3(.018,.012,.075),smoothstep(.62,1.,y));gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}' })); sky.frustumCulled = false; sky.renderOrder = -9; sc.add(sky);
  const g = new T.BufferGeometry(), p = []; for (let i = 0; i < 1700; i++) { const a = R() * 6.3, y = rr(-.8, .5), r = Math.sqrt(1 - y * y); p.push(Math.cos(a) * r * 180, y * 180, Math.sin(a) * r * 180); } g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); sc.add(new T.Points(g, new T.PointsMaterial({ color: 0xbfc4ff, size: 2, sizeAttenuation: false, fog: false, transparent: true, opacity: .55, depthWrite: false }))); }

// the ground is a picture that scorch marks are painted on
let isle = null, groundCtx = null, groundTex = null, groundDirty = 0; const PX = 512;
function makeIsle(r) {
  if (isle) { sc.remove(isle); isle.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); }); }
  isle = new T.Group(); groundTex = canvasTex(PX, PX, (x, w) => { groundCtx = x; x.fillStyle = '#45999a'; x.fillRect(0, 0, w, w);
    for (let i = 0; i < 90; i++) { const px = R() * w, py = R() * w, r = rr(5, 15); x.fillStyle = i % 3 ? '#2a858255' : '#4db0a744'; for (let k = 0; k < 3; k++) { x.beginPath(); const ox = px + rr(-r, r), oy = py + rr(-r, r) * .6; for (let q = 0; q < 6; q++) x.lineTo(ox + Math.cos(q * 1.047) * r, oy + Math.sin(q * 1.047) * r * .7); x.fill(); } }      // soft six-sided patches
    for (let i = 0; i < 80; i++) { const a = R() * 6.3, d = Math.sqrt(R()) * w * .47; x.fillStyle = '#bff5ec' + (i % 2 ? 'cc' : '77'); x.fillRect(w / 2 + Math.cos(a) * d, w / 2 + Math.sin(a) * d, rr(1.4, 3), 1.6); } });
  const top = new T.Mesh(new T.CircleGeometry(r, 72), new T.MeshLambertMaterial({ map: groundTex })); top.rotation.x = -Math.PI / 2; top.receiveShadow = true; isle.add(top); isle.r = r;
  const side = (r0, r1, y, h, c) => { const m = new T.Mesh(new T.CylinderGeometry(r0, r1, h, 72, 1), new T.MeshLambertMaterial({ color: c })); m.position.y = y - h / 2; isle.add(m); }; side(r, r * .985, -.01, .42, 0x1b6a6c); side(r * .97, r * .74, -.42, 3.6, 0x251650); sc.add(isle);
}
function scorch(x, z, r, a = .5) { const s = PX / 2 / isle.r, px = PX / 2 + x * s, py = PX / 2 + z * s, g = groundCtx.createRadialGradient(px, py, 0, px, py, r * s); g.addColorStop(0, `rgba(22,14,26,${a})`); g.addColorStop(.6, `rgba(22,14,26,${a * .6})`); g.addColorStop(1, 'rgba(22,14,26,0)'); groundCtx.fillStyle = g; groundCtx.fillRect(0, 0, PX, PX); groundDirty = 1; }

/* ---------- instanced things: planks, people, flames, soft sprites ---------- */
const GRAIN = canvasTex(256, 64, (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); for (let i = 0; i < 11; i++) { const y = (i + rr(.2, .8)) * h / 11, k = rr(2, 5), a = R() * 6; x.strokeStyle = `rgba(0,0,0,${rr(.05, .16)})`; x.lineWidth = rr(1, 2.6); for (const o of [-h, 0, h]) { x.beginPath(); for (let u = 0; u <= w; u += 8) x.lineTo(u, y + o + Math.sin(u / w * 6.283 + a) * k); x.stroke(); } } }); GRAIN.wrapS = GRAIN.wrapT = T.RepeatWrapping; GRAIN.colorSpace = T.NoColorSpace;
const inst = (geo, mat, n, shadow) => { const m = new T.InstancedMesh(geo, mat, n); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.setColorAt(0, C3(0xffffff)); m.instanceColor.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.castShadow = m.receiveShadow = !!shadow; sc.add(m); return m; };
/* Every wooden or stone piece is one box or drum with soft edges. bev says how a corner moves inwards, so the edge stays equally round on long and short pieces.
   ex: what it is made of (0 wood, 1 stone, 2 roof, 3 straw and bands), how much narrower the top is, edge size, a random number */
const MAXP = 700, MAXR = 160, SOOT = [0, 1, 2, 3].map(() => new T.Vector4()), sootA = [0, 0, 0, 0], LOOK = { soot: { value: SOOT }, sootA: { value: sootA }, grain: { value: GRAIN }, time: { value: 0 } };
const VERT = `attribute vec3 bev;attribute vec4 ex;varying vec3 vP,vS,vW;varying vec2 vG;varying vec3 vE;
vec3 sizeOf(){return vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));}
vec3 shape(vec3 s){vec3 p=position;p.x*=1.-ex.y*(position.y+.5);return p+bev*min(ex.z,.3*min(s.x,min(s.y,s.z)))/max(s,vec3(1e-4));}\n`;
const soft = (m, depth) => { m.onBeforeCompile = s => { Object.assign(s.uniforms, LOOK); s.vertexShader = VERT + s.vertexShader.replace('#include <beginnormal_vertex>', depth ? '#include <beginnormal_vertex>' : 'vec3 objectNormal=normal*sizeOf();').replace('#include <begin_vertex>', depth ? 'vec3 transformed=shape(sizeOf());' : `vec3 sz=sizeOf(),transformed=shape(sz);vP=transformed;vS=sz;vE=vec3(ex.x,ex.w,abs(normal.y));vec3 q=transformed*sz;
vG=uv.x>-.5?vec2(q.y,uv.x*3.):sz.x>=sz.y&&sz.x>=sz.z?vec2(q.x,q.y+q.z):sz.y>=sz.z?vec2(q.y,q.x+q.z):vec2(q.z,q.x+q.y);vW=(instanceMatrix*vec4(transformed,1.)).xyz;`);
  if (!depth) s.fragmentShader = `uniform vec4 soot[4];uniform float sootA[4];uniform sampler2D grain;uniform float time;varying vec3 vP,vS,vW;varying vec2 vG;varying vec3 vE;\n` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
float g=texture2D(grain,vec2(vG.x*.3+vE.y*7.,vG.y*.8+vE.y*3.)).r;
if(vE.x<.5)diffuseColor.rgb*=mix(1.,g,.9);else if(vE.x<2.5){diffuseColor.rgb*=mix(1.,g,.25);float n=max(1.,floor(vS.y/(vE.x<1.5?.21:.24)+.5)),q=(vP.y+.5)*n,d=abs(fract(q+.5)-.5)*vS.y/n,w=fwidth(vP.y)*vS.y;
if(q>.5&&q<n-.5&&vE.z<.6)diffuseColor.rgb*=1.-(vE.x<1.5?.3:.2)*(1.-smoothstep(.004,.012+w*1.2,d))*clamp(.03/max(w,.001),0.,1.);}
else if(vE.x>4.5){float a=atan(vP.z,vP.x),l=.27+.035*sin(a*3.+time*2.2+vE.y*20.)+.02*sin(a*5.-time*3.1),d=vP.y-l,w=fwidth(vP.y);vec3 c=diffuseColor.rgb*(.8+.5*smoothstep(-.5,.27,vP.y))+vec3(.05,.12,.12)*smoothstep(.55,.95,sin(a*4.+sin(vP.y*9.-time*1.5)*1.1+vE.y*9.));c=mix(c,vec3(.72,.93,1.),smoothstep(-.075-w,-.075+w,d));diffuseColor.rgb=mix(c,vec3(.30,.42,.60),smoothstep(-w,w,d));}
else if(vE.x>3.5){float s=sin((vP.x+vP.y*1.7+vP.z)*9.+vE.y*20.);diffuseColor.rgb*=.9+.16*smoothstep(.2,.9,s);diffuseColor.rgb+=vec3(.10,.13,.16)*smoothstep(.75,1.,s);}
else diffuseColor.rgb*=mix(1.,g,.55);
for(int i=0;i<4;i++){if(sootA[i]<=0.)continue;vec3 r=(vW-soot[i].xyz)/soot[i].w;float l=length(r);if(l>1.3)continue;vec3 u=r/max(l,.01);float e=.78+.12*sin(u.x*9.+soot[i].w*50.)*sin(u.y*8.+2.)+.1*sin(u.y*15.+u.x*11.+u.z*7.);float k=1.-smoothstep(e*.45,e*1.15,l);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.012,.01,.016),k*sootA[i]);}`).replace('#include <emissivemap_fragment>', 'if(vE.x>2.5)totalEmissiveRadiance+=diffuseColor.rgb*.42;'); }; m.customProgramCacheKey = () => 'soft' + !!depth; return m; };
function softBox() {                                                             // 6 faces, 12 edge strips, 8 corners: 44 triangles
  const p = [], n = [], b = [], ix = [], id = {}, S3 = [-1, 1]; for (let a = 0; a < 3; a++) for (const s of S3) for (const u of S3) for (const v of S3) { const c = [0, 0, 0], m = [0, 0, 0]; c[a] = s; c[(a + 1) % 3] = u; c[(a + 2) % 3] = v; m[a] = s; id[a + ':' + c] = p.length / 3; p.push(...c.map(x => x / 2)); n.push(...m); b.push(...c.map((x, i) => m[i] - x)); }
  const at = (a, c) => id[a + ':' + c], tri = (i, j, k) => { const P = q => V(p[q * 3] * 2 + b[q * 3] * .3, p[q * 3 + 1] * 2 + b[q * 3 + 1] * .3, p[q * 3 + 2] * 2 + b[q * 3 + 2] * .3), A = P(i), N = P(j).sub(A).cross(P(k).sub(A)); N.dot(A) > 0 ? ix.push(i, j, k) : ix.push(i, k, j); }, quad = (i, j, k, l) => { tri(i, j, k); tri(j, l, k); };
  for (let a = 0; a < 3; a++) { const mk = (x, y, z) => { const c = [0, 0, 0]; c[a] = x; c[(a + 1) % 3] = y; c[(a + 2) % 3] = z; return c; }; for (const s of S3) { quad(at(a, mk(s, -1, -1)), at(a, mk(s, 1, -1)), at(a, mk(s, -1, 1)), at(a, mk(s, 1, 1))); for (const u of S3) quad(at(a, mk(s, u, -1)), at((a + 1) % 3, mk(s, u, -1)), at(a, mk(s, u, 1)), at((a + 1) % 3, mk(s, u, 1))); } }
  for (const x of S3) for (const y of S3) for (const z of S3) tri(at(0, [x, y, z]), at(1, [x, y, z]), at(2, [x, y, z])); return pack(p, n, b, Array(p.length / 3 * 2).fill(-1), ix);
}
function softDrum(k = 18) { const p = [], n = [], b = [], t = [], ix = []; for (let i = 0; i <= k; i++) { const a = i / k * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); for (const y of [-1, 1]) { p.push(c / 2, y / 2, s / 2, c / 2, y / 2, s / 2); n.push(0, y, 0, c, 0, s); b.push(-c, 0, -s, 0, -y, 0); t.push(i / k, 0, i / k, 0); } } const m = p.length / 3; p.push(0, -.5, 0, 0, .5, 0); n.push(0, -1, 0, 0, 1, 0); b.push(0, 0, 0, 0, 0, 0); t.push(0, 0, 0, 0);
  for (let i = 0; i < k; i++) { const o = i * 4, q = o + 4; ix.push(m, o, q, m + 1, q + 2, o + 2, o, o + 1, q, q, o + 1, q + 1, o + 1, o + 3, q + 1, q + 1, o + 3, q + 3, o + 3, o + 2, q + 3, q + 3, o + 2, q + 2); } return pack(p, n, b, t, ix); }
function pack(p, n, b, t, ix) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('bev', new T.Float32BufferAttribute(b, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(t, 2)); g.setIndex(ix); return g; }
const softMat = soft(new T.MeshLambertMaterial({ color: 0xffffff })), softDepth = soft(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }), true);
const [planks, drums] = [[softBox(), MAXP], [softDrum(), MAXR]].map(([g, n]) => { g.setAttribute('ex', new T.InstancedBufferAttribute(new Float32Array(n * 4), 4)); const m = inst(g, softMat, n, true); m.customDepthMaterial = softDepth; return m; });
const dim = inst(new T.BoxGeometry(1, 1, 1), new T.MeshLambertMaterial({ color: 0x2a2554, side: T.BackSide }), 60); dim.castShadow = dim.receiveShadow = false;      // the dark inside of stone rooms: only the far walls are drawn
function merge(parts) {                                                         // [geometry, colour] to one geometry with colours in it
  const pos = [], nor = [], col = []; for (const [g0, c] of parts) { const g = g0.index ? g0.toNonIndexed() : g0, k = C3(c); pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) col.push(k.r, k.g, k.b); }
  const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); o.setAttribute('color', new T.Float32BufferAttribute(col, 3)); return o;
}
const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1, d = 12) => new T.SphereGeometry(r, d, d * .75 | 0).scale(sx, sy, sz).translate(x, y, z);
const lathe = (l, k = 20) => new T.LatheGeometry(l.map(([x, y]) => new T.Vector2(x, y)), k);
const MINT = 0x62dcab, BAND = 0x9af5d3;
const men = inst(merge([[ball(.2, 0, .2, 0, 1, 1.05, .9, 14), 0x3fc492], [ball(.27, 0, .56, 0, 1, 1, 1, 18), MINT], [new T.SphereGeometry(.281, 18, 4, 0, 6.2832, 1.0, .4).translate(0, .56, 0), BAND], [ball(.043, -.1, .575, .25, 1, 1, .6, 10), 0xffffff], [ball(.043, .1, .575, .25, 1, 1, .6, 10), 0xffffff], [new T.BoxGeometry(.09, .018, .02).translate(0, .47, .252), 0x1c7a5c], [ball(.075, -.1, .05, .04, 1, .8, 1.3, 8), 0x3fc492], [ball(.075, .1, .05, .04, 1, .8, 1.3, 8), 0x3fc492]]), new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x2f9a74, emissiveIntensity: .85 }), 40, true);
const drop = lathe([[0, -1], [.5, -.86], [.86, -.5], [1, 0], [.84, .5], [.5, 1.05], [.2, 1.6], [0, 1.95]], 9);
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
const HOT = [3.2, 1.5, .4], DUST = [.62, .5, .5], SMOG = [.12, .1, .17], STEAM = [.95, 1, 1.05], WATER = [.35, 1.1, 2.2];
const RAIN = [[3, .5, .8], [.4, 2.2, 3], [2.9, 2, .4], [.6, 3, 1.2], [2, .7, 3], [3, 1.2, .3]];

/* ---------- props ---------- */
const pencil = (x, z, i, h = .42) => [[new T.CylinderGeometry(.095, .095, h, 12).translate(x, .4 + h / 2, z), [0xe04fc0, 0x3fb6ff, 0xffc93d][i % 3]], [new T.ConeGeometry(.11, .22, 12).translate(x, .51 + h, z), 0xf3efff]];
const propG = {
  barrel: merge([[lathe([[0, 0], [.33, 0], [.36, .04], [.4, .43], [.36, .82], [.33, .86], [.3, .82], [0, .82]]), 0xd9212f], [new T.CylinderGeometry(.395, .395, .09, 20).translate(0, .2, 0), 0x2a2240], [new T.CylinderGeometry(.395, .395, .09, 20).translate(0, .66, 0), 0x2a2240], [new T.CylinderGeometry(.03, .03, .22, 6).translate(.08, .92, 0), 0xf5e6c8]]),
  drum: merge([[lathe([[0, 0], [.5, 0], [.55, .05], [.56, .32], [.5, .4], [.3, .43], [.28, .5], [.16, .52], [.13, .47], [0, .47]], 28), 0x4433e6], [new T.CylinderGeometry(.575, .575, .09, 28).translate(0, .11, 0), 0xffc21f], [new T.CylinderGeometry(.575, .575, .06, 28).translate(0, .27, 0), 0xa04bf2]]),
  hay: merge([[lathe([[0, 0], [.74, 0], [.76, .06], [.67, .72], [.6, .9], [.46, 1.05], [.25, 1.14], [0, 1.17]], 28), 0xdcae4c]]),
  tree: merge([[new T.CylinderGeometry(.13, .17, .5, 12).translate(0, .25, 0), 0x5a3340], ...[[.82, .42, .95], [.68, .98, .85], [.53, 1.5, .75], [.37, 1.98, .72]].map(([r, y, h], i) => [lathe([[0, y + .04], [r * .9, y], [r, y + .05], [r * .93, y + .13], [r * .22, y + h * .95], [0, y + h]], 22), [0x1c9a90, 0x22a598, 0x2ab0a0, 0x36bdaa][i]])]),
};
let propM = [];
/* Balloons: striped, with four ropes down to the basket, which is one of the parts in sim.js */
const AIR = [[0xff4b5f, 0xfff1dc], [0x2cc4e8, 0xfff1dc], [0xffb21c, 0x7446e6]].map(a => a.map(C3)), SHRED = [], SCRAP = [0xe22c3a, 0xc61e2e, 0xff961a].map(C3);
const balloonG = AIR.map(([a, b]) => { const g = new T.LatheGeometry([[0, -1.22], [.2, -1.2], [.3, -1.08], [.62, -.62], [.93, -.08], [1.0, .34], [.86, .78], [.5, 1.08], [0, 1.18]].map(p => new T.Vector2(...p)), 40), n = g.attributes.position.count, c = new Float32Array(n * 3), P = g.attributes.position; for (let i = 0; i < n; i++) { const u = Math.floor((Math.atan2(P.getZ(i), P.getX(i)) / Math.PI + 1) * 5 + .001) % 2, k = P.getY(i) < -1.05 ? C3(0x5a3340) : u ? b : a; c.set([k.r, k.g, k.b], i * 3); } g.setAttribute('color', new T.BufferAttribute(c, 3)); return g; });
const ropeG = merge([-1, 1].flatMap(x => [-1, 1].map(z => { const g = new T.CylinderGeometry(.025, .025, 1.02, 5), o = new T.Object3D(); o.position.set(x * .42, -1.55, z * .42); o.quaternion.setFromUnitVectors(V(0, 1, 0), V(-x * .38, .95, -z * .38).normalize()); o.updateMatrix(); return [g.applyMatrix4(o.matrix), 0xe8d2a8]; }))), shreds = inst(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ side: T.DoubleSide }), 120);
let AIRM = [];
const drumsF = inst(propG.drum, new T.MeshLambertMaterial({ vertexColors: true }), 8, true), sticks = inst(merge([[new T.CylinderGeometry(.075, .075, .36, 12), 0xffffff], [new T.CylinderGeometry(.079, .079, .07, 12).translate(0, .06, 0), 0xf4f0ff], [new T.ConeGeometry(.105, .2, 12).translate(0, .28, 0), 0xffffff], [new T.CylinderGeometry(.045, .06, .05, 8).translate(0, -.2, 0), 0x3a3350]]), new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x555555, emissiveIntensity: .35 }), 130, true);
const ROCKET = [0xff3f7f, 0x2fd0ff, 0xffd02a, 0x4be36b, 0xa864ff, 0xff8a2a].map(C3);

/* ---------- game state ---------- */
const PAL = { wood: 0xce8e58, dark: 0xad6f42, stone: 0x9c96ae, sill: 0xb5aecb, straw: 0xffb60a, band: 0xd61a1a, red: 0xd92a3c, teal: 0x1ba6c2, plum: 0x7446e6, ice: 0xa9ecff, water: 0x2f86ff }, COL = {}; for (const k in PAL) COL[k] = C3(PAL[k]); const CHAR = C3(0x1a1218), MADE = { stone: 1, sill: 1, red: 2, teal: 2, plum: 2, straw: 3, band: 3, ice: 4, water: 5 };
const saved = JSON.parse(localStorage.getItem('burn_down') || '{"at":0,"best":{}}'), save = () => localStorage.setItem('burn_down', JSON.stringify(saved));
let stone = [], S, n = cl(saved.at, 0, LEVELS.length - 1), state = 'play', slow = 1, slowT = 0, shake = 0, clock = 0, waitT = 0, yaw = 0, yawTo = 0, zoom = 1, look = V(0, 0, 0), focus = V(), popped = 0, dist = 30, midY = 3, show = 0, zoomIn = 1;
const on = (k, a, b, c) => ({
  light(c2, p) { sfx.light(); for (let i = 0; i < 3; i++) flame(p.x, c2.y0 + rr(.1, .7), p.z, .3); for (let i = 0; i < 4; i++) spark(p.x, c2.y0 + .5, p.z, 3, HOT); },
  land(q) { const st = q.cell && q.cell.k.burn === 0; for (let i = 0; i < 9; i++) SHRED.push({ x: q.x, y: q.y, z: q.z, vx: rr(-3, 3), vy: rr(1, 4.5), vz: rr(-3, 3), a: R() * 6, w: rr(-9, 9), s: rr(.1, .2), c: SCRAP[i % 3], t: .8 });      // the rock bursts into scraps of cloth
    for (let i = 0; i < 9; i++) spark(q.x, q.y, q.z, 4.5, HOT); for (let i = 0; i < (st ? 1 : 5); i++) flame(q.x + rr(-.2, .2), q.y, q.z + rr(-.2, .2), .3); if (q.y < .5 && !st) scorch(q.x, q.z, 1.1, .4); buzz(8); },
  fizz(q) { sfx.ash(); sooty(q); tell('Stone does not burn'); },
  post(c2, p) { for (let i = 0; i < 6; i++) spark(p.x, c2.y0 + c2.hy, p.z, 3.5, HOT); },
  crack(c2, up) { sfx.crack(); if (up > 1) shake = Math.max(shake, .1); for (let i = 0; i < 8; i++) smoke(c2.pos.x + rr(-1, 1) * c2.hx, c2.y0, c2.pos.z + rr(-1, 1) * c2.hz, .7, DUST, .3); },
  slam(q, u) { sfx.crash(.5 * u); shake = Math.max(shake, .35 * u); buzz(18); for (let i = 0; i < 12; i++) smoke(q.x + rr(-1, 1), q.y + rr(0, .4), q.z + rr(-1, 1), .8, DUST, .4, .8, 1.2, 2); for (let i = 0; i < 8; i++) spark(q.x, q.y + .2, q.z, 5, HOT); },
  hit(e) { shake = Math.max(shake, .4); sfx.crash(.7); for (let i = 0; i < 14; i++) { spark(e.pos.x, e.pos.y, e.pos.z, 7, HOT); smoke(e.pos.x + rr(-1, 1) * e.hx, e.pos.y + rr(-.7, .7), e.pos.z + rr(-1, 1) * e.hz, .9, DUST, .4); } buzz(20); },
  crash(p, sp, hot, big = 1) { const u = cl(sp / 13 * (.6 + big * .3), .2, 1); shake = Math.max(shake, .15 + u * .45); sfx.crash(u); scorch(p.x, p.z, 1 + big * .8, hot ? .5 : .2); buzz(15 + u * 25 | 0);
    for (let i = 0; i < 9 + u * 11; i++) smoke(p.x + rr(-1, 1) * big, rr(.1, .8), p.z + rr(-1, 1) * big, rr(.9, 1.8), DUST, .42, 1, 1.5, 2.8); if (hot) for (let i = 0; i < 16; i++) spark(p.x, .5, p.z, 5 + u * 6, HOT); },
  boom(p) { shake = 1; sfx.boom(); buzz(60); flash.push({ x: p.x, y: p.y, z: p.z, t: 0 }); scorch(p.x, p.z, 3, .75); for (let i = 0; i < 34; i++) { const a = R() * 6.3, d = R() * 1.2; flame(p.x + Math.cos(a) * d, p.y + rr(-.2, 1.2), p.z + Math.sin(a) * d, rr(.5, 1), 3.4); } for (let i = 0; i < 46; i++) spark(p.x, p.y, p.z, 13, HOT, .17, 1.1); for (let i = 0; i < 16; i++) smoke(p.x + rr(-1, 1), p.y + rr(0, 1), p.z + rr(-1, 1), rr(1.6, 2.6), SMOG, .55, 2.4, 2, 2); },
  drip(c2, k) { if (k > .1) { sfx.drip(); for (let i = 0; i < 7; i++) smoke(c2.pos.x + rr(-.3, .3), c2.pos.y + rr(-.5, .5), c2.pos.z + rr(-.3, .3), rr(.35, .6), STEAM, .55, 1.6, .9, .5); } if (R() < k * 9) for (let i = 0; i < 3; i++) spark(c2.pos.x + rr(-.3, .3), c2.pos.y + rr(-1, .6) * c2.hy, c2.pos.z + rr(-.3, .3), 1.2, WATER, .13, .5, 11); },
  melted(c2) { sfx.shatter(); for (let i = 0; i < 26; i++) spark(c2.pos.x, c2.pos.y, c2.pos.z, 6, WATER, .16, .8, 11); for (let i = 0; i < 8; i++) smoke(c2.pos.x, c2.pos.y, c2.pos.z, .7, STEAM, .5, 1.4, 1, 1.2); },
  steam(p) { for (let i = 0; i < 9; i++) smoke(p.x + rr(-.8, .8), p.y + rr(-.5, .5), p.z + rr(-.8, .8), rr(.8, 1.4), STEAM, .5, 2.2, 1.6, .8); },
  splash(p, c2) { sfx.splash(); shake = Math.max(shake, .4); buzz(25); spill(p, c2); if (state === 'play' && p.y > -.5) tell('The water put the fire out', 1.8); },
  bomb(p) { shake = Math.max(shake, .75); sfx.boom(); buzz(45); flash.push({ x: p.x, y: p.y, z: p.z, t: 0, s: .8 }); if (p.y < 2) scorch(p.x, p.z, 2.2, .6); for (let i = 0; i < 26; i++) flame(p.x + rr(-.8, .8), p.y + rr(-.3, .9), p.z + rr(-.8, .8), rr(.4, .8), 2.8); for (let i = 0; i < 34; i++) spark(p.x, p.y, p.z, 10, HOT, .16, 1); for (let i = 0; i < 9; i++) smoke(p.x + rr(-.8, .8), p.y, p.z + rr(-.8, .8), rr(1.2, 2), SMOG, .5, 2.2, 1.8, 1.8); },
  popped(b) { sfx.balloon(); shake = Math.max(shake, .3); buzz(20); const h = AIR[b.i % 3]; for (let i = 0; i < 34; i++) SHRED.push({ x: b.up.x + rr(-.5, .5), y: b.up.y + rr(-.6, .6), z: b.up.z + rr(-.5, .5), vx: rr(-4, 4), vy: rr(-1, 5), vz: rr(-4, 4), a: R() * 6, w: rr(-9, 9), s: rr(.12, .3), c: h[i % 2], t: 0 }); for (let i = 0; i < 16; i++) flame(b.up.x + rr(-.5, .5), b.up.y - .6 + rr(-.4, .4), b.up.z + rr(-.5, .5), rr(.3, .55), 1.6); },
  fuse(w) { sfx.fuse(); }, whoosh() { sfx.whoosh(); },
  rocket(p, i, w) { sfx.whoosh(); buzz(6); shake = Math.max(shake, .1); const d = B.SLOTS[i]; for (let k = 0; k < 5; k++) smoke(p.x - d.dx * .2, p.y - .1, p.z - d.dz * .2, rr(.35, .6), DUST, .5, .7, .8, .6); for (let k = 0; k < 9; k++) spark(p.x, p.y, p.z, 4, HOT, .12, .4, 4); },
  burst(r) {                                                                     // a round star with a second colour inside. The ones in the sky are bigger and hang longer
    sfx.pop(); const c2 = RAIN[r.hue % RAIN.length], c3 = RAIN[(r.hue + 2) % RAIN.length], big = r.sky ? r.big || 1 : 0, N = big ? 40 * big | 0 : 26, v = big ? 6.2 * big : 5; shake = Math.max(shake, big ? .06 : .18); flash.push({ x: r.b.x, y: r.b.y, z: r.b.z, t: 0, c: c2, s: big ? .75 : .6 });
    for (let i = 0; i < N; i++) { if (SP.length > 640) break; const y = 1 - (i + .5) / N * 2, a = i * 2.4, k = Math.sqrt(1 - y * y), u = v * (i % 3 ? 1 : .52) * rr(.92, 1.06); SP.push({ x: r.b.x, y: r.b.y, z: r.b.z, vx: Math.cos(a) * k * u, vy: y * u, vz: Math.sin(a) * k * u, c: i % 3 ? c2 : c3, s: big ? .2 : .17, t: 0, d: (big ? 1.5 : 1) * rr(.8, 1.1), g: 3.2, drag: 1.7 }); } },
  fling() { popped++; sfx.ninja(popped); hud(true); },
  out(g) { if (g.pos.y > -1) for (let i = 0; i < 7; i++) smoke(g.pos.x + rr(-.2, .2), .3, g.pos.z + rr(-.2, .2), .7, [.75, .95, .88], .7, 1.4, .6, 1.3); },
  
  last() { slowT = calm ? 0 : 1.5; wide = true; },                               // the end begins: slower, and the camera steps back to show all of it
})[k]?.(a, b, c);
const flash = [], soots = [], ash = [];

/* ---------- water from a broken tank ----------
   Round drops burst out and pour down, puddles spread on what is below and soak away. A puddle on a deck ends at its edges, where the water runs over and down to the ground */
const DROPS = [], POOLS = [], MAXD = 260, MAXW = 10;
const dropM = inst(new T.SphereGeometry(1, 10, 8), new T.MeshLambertMaterial({ color: 0xffffff, emissive: 0x1a62d8, emissiveIntensity: .75 }), MAXD), BLUE = [0x2f8dff, 0x58b4ff, 0xa6e2ff].map(C3);
const poolG = new T.InstancedBufferGeometry(); { const g = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2); poolG.index = g.index; poolG.setAttribute('position', g.attributes.position); for (const [k, m] of [['at', 4], ['clip', 4], ['go', 4]]) poolG.setAttribute(k, new T.InstancedBufferAttribute(new Float32Array(MAXW * m), m).setUsage(T.DynamicDrawUsage)); poolG.instanceCount = 0; }
/* at: middle and full size, clip: middle and half size of the deck it lies on, go: how far spread, how dry, random number, damp mark */
const poolM = new T.Mesh(poolG, new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { time: LOOK.time, isle: { value: 8 } },
  vertexShader: 'attribute vec4 at,clip,go;varying vec2 u,w;varying vec4 c,g;void main(){u=position.xz*1.25;c=clip;g=go;vec3 p=vec3(at.x+u.x*at.w,at.y,at.z+u.y*at.w);w=p.xz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
  fragmentShader: `uniform float time,isle;varying vec2 u,w;varying vec4 c,g;void main(){vec2 e=c.zw-abs(w-c.xy);if(min(e.x,e.y)<0.||length(w)>isle-.03)discard;
float a=atan(u.y,u.x),b=1.+.09*sin(a*3.+g.z*7.)+.07*sin(a*5.+g.z*17.)+.04*sin(a*8.-g.z*5.),l=length(u)/b,f=fwidth(l)+.004,r=g.x*(1.-.75*g.y),wet=1.-smoothstep(r-f,r+f,l),damp=(1.-smoothstep(g.x*.9,g.x,l))*g.w;
float q=r-l,rim=1.-smoothstep(.03,.075,abs(q-.05)),v=sin(w.x*3.1+time*1.7+sin(w.y*2.7+time)*1.3)*sin(w.y*3.7-time*1.3+g.z*9.);vec3 k=mix(vec3(.02,.17,.72),vec3(.05,.36,.98),smoothstep(-.5,.7,v));k=mix(k,vec3(.55,.86,1.),max(rim*.75,smoothstep(.62,.72,v)*.8));
float al=wet*.88*(1.-smoothstep(.8,1.,g.y));gl_FragColor=vec4(mix(vec3(.015,.05,.12),k,al/max(.001,al+damp*(1.-al))),al+damp*(1.-al));
#include <colorspace_fragment>
}` })); poolM.frustumCulled = false; poolM.renderOrder = 1; sc.add(poolM);
/* The top of what is below a point: a part, the ground, or nothing past the rim */
function below(x, y, z) { let top = Math.hypot(x, z) < isle.r ? 0 : -99, c = null; for (const e of S.cells) if (e.st === 'stand' && e.type !== 'rope' && e.top < y + .1 && e.top > top && Math.abs(x - e.at.x) < e.hx && Math.abs(z - e.at.z) < e.hz) { top = e.top; c = e; } return { top, c }; }
const wetDrop = (x, y, z, vx, vy, vz, s) => { if (DROPS.length < MAXD) DROPS.push({ x, y, z, vx, vy, vz, s, c: BLUE[R() * 3 | 0], t: 0 }); };
const pool = (x, y, z, r, c, wait = 0) => { if (POOLS.length >= MAXW) POOLS.shift(); POOLS.push({ x, y, z, r, c, t: -wait, id: R(), run: 0 }); };
function spill(p, c) {
  const v = c.v; for (let i = 0; i < 110; i++) { const a = R() * 6.3, d = Math.sqrt(R()) * c.hx, k = rr(.6, 4.4); wetDrop(p.x + Math.cos(a) * d, p.y + rr(-.9, .8) * c.hy, p.z + Math.sin(a) * d, Math.cos(a) * k + v.x * .3, rr(-.5, 5.2) + Math.max(0, v.y) * .3, Math.sin(a) * k + v.z * .3, rr(.07, .21)); }
  for (let i = 0; i < 34; i++) spark(p.x, p.y + .2, p.z, 7, WATER, rr(.12, .22), .8, 13); for (let i = 0; i < 9; i++) smoke(p.x + rr(-.8, .8), p.y + rr(-.4, .4), p.z + rr(-.8, .8), rr(.8, 1.4), STEAM, .28, 1.2, 1.1, 2);
  if (p.y < -.5) return; const s = below(p.x, p.y - c.hy * .5, p.z); if (s.top < -1) return; const e = s.c;
  if (!e) return pool(p.x, .02, p.z, 2.3, null, .08); if (e.type !== 'roof') pool(p.x, e.top + .02, p.z, 1.9, e, .05);
  const t = e.t, x = p.x - t.cells[0].at.x, dx = Math.sin(yaw), dz = Math.cos(yaw), far = Math.max(...t.cells.map(q => q.st === 'stand' && q.y0 < 1.5 ? Math.abs(q.at.x - p.x) * Math.abs(dx) + Math.abs(q.at.z - p.z) * Math.abs(dz) + Math.abs(dx) * q.hx + Math.abs(dz) * q.hz : 0)) + .7, gx = p.x + dx * far + (x ? Math.sign(x) * dz * .4 : 0), gz = p.z + dz * far; if (Math.hypot(gx, gz) < isle.r - .4) pool(gx, .02, gz, 1.7, null, .45);      // what runs over the edge gathers in front of the building
}
function drawWater(dt) {
  LOOK.time.value = clock; let n = 0, i = 0; const A = poolG.attributes;
  for (let j = DROPS.length; j--;) { const f = DROPS[j]; f.t += dt; f.vy -= 15 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; const s = f.vy < 0 && f.y < 14 ? below(f.x, f.y - f.vy * dt * 1.5, f.z) : null;
    if (f.t > 3 || f.y < -14 || (s && f.y < s.top + .04)) { if (s && s.top > -1 && R() < .3) for (let q = 0; q < 2; q++) spark(f.x, s.top + .08, f.z, 1.7, WATER, .08, .35, 9); DROPS[j] = DROPS[DROPS.length - 1]; DROPS.pop(); } }
  for (const f of DROPS) { const l = Math.hypot(f.vx, f.vy, f.vz), k = 1 + Math.min(1.1, l * .09), w = f.s / Math.sqrt(k); _m.compose(_v.set(f.x, f.y, f.z), _q.setFromUnitVectors(UP, l > .1 ? _r.set(f.vx / l, f.vy / l, f.vz / l) : UP), _s.set(w, f.s * k, w)); dropM.setMatrixAt(n, _m); dropM.setColorAt(n++, f.c); }
  dropM.count = n; dropM.instanceMatrix.needsUpdate = dropM.instanceColor.needsUpdate = true;
  for (let j = POOLS.length; j--;) { const f = POOLS[j], c = f.c; f.t += dt; if (c && c.st !== 'stand') { if (f.t > 0 && f.t < 3) for (let q = 0; q < 14; q++) wetDrop(f.x + rr(-1, 1), c.pos.y + .2, f.z + rr(-.8, .8), rr(-1, 1), rr(-1, 1), rr(-1, 1), rr(.05, .12)); POOLS.splice(j, 1); continue; } if (f.t > 6) { POOLS.splice(j, 1); continue; } if (f.t < 0) continue;
    const go = 1 - Math.pow(1 - Math.min(1, f.t / .75), 3), dry = cl((f.t - 1.5) / 2.3, 0, 1); if (c && f.t < 1.3) for (f.run += dt * 75; f.run > 1; f.run--) { const a = R() * 6.3, x = f.x + Math.cos(a) * f.r * go, z = f.z + Math.sin(a) * f.r * go, ex = Math.abs(x - c.at.x) - c.hx, ez = Math.abs(z - c.at.z) - c.hz; if (ex < 0 && ez < 0) continue; wetDrop(cl(x, c.at.x - c.hx - .1, c.at.x + c.hx + .1), f.y - .08, cl(z, c.at.z - c.hz - .1, c.at.z + c.hz + .1), Math.cos(a) * .7, 0, Math.sin(a) * .7, rr(.06, .14)); }
    A.at.array.set([f.x, f.y, f.z, f.r], i * 4); A.clip.array.set(c ? [c.at.x, c.at.z, c.hx, c.hz] : [0, 0, 99, 99], i * 4); A.go.array.set([go, dry, f.id, .4 * go * (1 - cl((f.t - 3.4) / 2.4, 0, 1))], i * 4); i++; }
  poolG.instanceCount = i; poolM.visible = i > 0; poolM.material.uniforms.isle.value = isle.r; A.at.needsUpdate = A.clip.needsUpdate = A.go.needsUpdate = true;
}
/* Black ash on stone: a mark painted onto whatever stone is within reach of the hit, so it wraps around edges and never hangs in the air. It moves with the piece it hit and is gone after about 3 seconds */
function sooty(q) {
  const k = q.piece; if (k && k.st !== 'lost') { if (soots.length > 3) soots.shift(); soots.push({ k, c: k.c, p: V(q.x, q.y, q.z).sub(k.pos).applyQuaternion(_q.copy(k.q).invert()), r: rr(.72, .82), t: 0 }); }
  _r.copy(cam.position).sub(_v.set(q.x, q.y, q.z)).normalize().multiplyScalar(.25); const x = q.x + _r.x, y = q.y + _r.y, z = q.z + _r.z;
  for (let i = 0; i < 7; i++) smoke(x, y, z, rr(.35, .6), i < 4 ? SMOG : DUST, .6, 1.3, 1.2, .8);
  for (let i = 0; i < 26; i++) ash.push({ x: x + rr(-.15, .15), y: y + rr(-.15, .15), z: z + rr(-.15, .15), vx: _r.x * 5 + rr(-1.6, 1.6), vy: rr(.2, 2.6), vz: _r.z * 5 + rr(-1.6, 1.6), s: rr(.06, .13), t: 0, d: rr(1, 2.1), a: R() * 6 });
}

/* Long levels go over several islands with one lot of fireballs. stage: which island, before: fireballs used on the ones before, ahead: ninjas on the ones to come */
let stage = 0, before = 0, ahead = 0, fly = 0, lift = 0;
const heads = L => L.builds.flat().reduce((a, o) => a + (o.n || 0), 0) + (L.guys || []).length + (L.balloons || []).reduce((a, b) => a + (b.n || 2), 0);
function start(i, keep, st = 0, left = 0) {
  n = i; saved.at = i; save(); const Lv = LEVELS[i], all = Lv.stages, L = all ? { ...all[st], m: st ? left : Lv.m } : Lv; stage = st; if (!st) { before = 0; lift = 0; } ahead = all ? all.slice(st + 1).reduce((a, q) => a + heads(q), 0) : 0; S = B.make(L, 1 + (R() * 1e6 | 0), on); state = 'play'; wide = false; slow = 1; slowT = 0; shake = 0; waitT = 0; popped = 0; FL.length = SM.length = SP.length = flash.length = 0; if (!keep) { yaw = yawTo = 0; if (!manual && !calm) { yaw = -.7; intro = 1.6; } }
  makeIsle(L.isle); soots.length = ash.length = DROPS.length = POOLS.length = 0; let a = 0, b = 0; for (const k of S.planks) { k.done = false; k.m = k.round ? drums : planks; k.i = k.round ? b++ : a++; k.m.geometry.attributes.ex.array.set([MADE[k.col] || 0, k.tp || 0, k.round ? .05 : .045, R()], k.i * 4); } planks.count = a; drums.count = b; planks.geometry.attributes.ex.needsUpdate = drums.geometry.attributes.ex.needsUpdate = true; stone = S.cells.filter(c => c.type === 'brick');
  for (const p of propM) { sc.remove(p.m); p.m.material.dispose(); }
  propM = S.props.filter(p => p.kind !== 'works').map(p => { const m = new T.Mesh(propG[p.kind], new T.MeshLambertMaterial({ vertexColors: true })); m.position.set(p.x, 0, p.z); m.rotation.y = p.turn = R() * 6; if (p.kind === 'tree') m.scale.setScalar(p.s * .9); m.castShadow = true; sc.add(m); return { m, p }; });
  for (const c of S.cells) if (c.load === 'b') { const m = new T.Mesh(propG.barrel, new T.MeshLambertMaterial({ vertexColors: true })); m.castShadow = true; sc.add(m); propM.push({ m, c }); }
  for (const m of AIRM) sc.remove(m); AIRM = S.balloons.map(b => { const g = new T.Group(), m = new T.Mesh(balloonG[b.i % 3], new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x402030, emissiveIntensity: .5 })); m.castShadow = true; g.add(m, new T.Mesh(ropeG, new T.MeshLambertMaterial({ vertexColors: true }))); sc.add(g); return g; }); SHRED.length = 0;
  hud(); $('lv').innerHTML = `Level ${i + 1}<small>${Lv.name}</small>${all ? `<span class="isles" aria-label="Island ${st + 1} of ${all.length}">${all.map((q, j) => `<i class="${j < st ? 'done' : j === st ? 'now' : ''}"></i>`).join('')}</span>` : ''}`; $('sheet').hidden = true; $('menu').hidden = true; $('foot').hidden = false; $('big').className = ''; if (L.tip || !st) tell(L.tip || Lv.tip, st ? 4 : 99); else tell(`Island ${st + 1} of ${all.length}`, 2.5); coaching(); hud(); resize(); fit(true); if (intro > 0) zoom = 1.12;
}
/* First time on level 2: nothing can be thrown until the island has been turned, as one pillar hides behind a wall */
let coach = 0, turned = 0;
function coaching() { coach = n === 1 && !saved.turned ? 1 : 0; turned = 0; $('coach').hidden = !coach; if (coach) { $('tip').classList.add('off'); tipT = 0; } }
function turnedBy(d) { if (!coach) return; turned += Math.abs(d); if (turned < .95) return; coach = 0; saved.turned = 1; save(); $('coach').hidden = true; sfx.win(); tell('Now burn both golden pillars!', 5); }
let tipT = 0; function tell(s, d = 2) { $('tip').textContent = s; $('tip').classList.remove('off'); tipT = d; }
function hud(bump) { $('nn').textContent = S.left + ahead; { const e = $('mt'), t = e.lastElementChild; if (t.textContent !== '' + S.matches) { t.textContent = S.matches; e.setAttribute('aria-label', `Shots left: ${S.matches}`); e.classList.toggle('low', S.matches < 2); e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); } } if (bump) { const e = $('nin'); e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); } }
function big(a, b, lose) { const e = $('big'); e.innerHTML = `${a}<small>${b}</small>`; e.className = 'go' + (lose ? ' lose' : ''); }
function sheet(...bs) { const e = $('sheet'); e.innerHTML = ''; bs.forEach(([t, f], i) => { const b = document.createElement('button'); b.className = 'btn' + (i ? ' alt' : ''); b.textContent = t; b.onclick = f; e.append(b); }); e.hidden = false; $('foot').hidden = true; }
const plural = (k, w) => `${k} ${w}${k === 1 ? '' : 's'}`;
/* Stars: three for the fewest fireballs it takes, two up to half of the spare ones */
const starsFor = (u, L) => { const p = L.par || 1; return u <= p ? 3 : u <= p + Math.max(1, (L.m - p) / 2) ? 2 : 1; }, STAR = '<svg viewBox="0 0 24 24"><path d="M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.9l-6.4 3.5L7 14.3l-5.3-5 7.2-.9z"/></svg>', starRow = k => `<span class="stars">${[0, 1, 2].map(i => `<i class="${i < k ? 'on' : ''}">${STAR}</i>`).join('')}</span>`;
function won() {
  state = 'won'; show = 1.5; sfx.win(); const u = before + S.used, old = saved.best[n]; if (!old || u < old) saved.best[n] = u; save(); big(`Burned down!${starRow(starsFor(u, LEVELS[n]))}`, u === 1 ? 'With a single shot!' : `With ${plural(u, 'shot')}${old && u < old ? '. New best!' : ''}`);
  S.cells.filter(c => c.st === 'stand' && B.burns(c) && !c.lit).forEach(c => { if (c.k.weak || c.y0 < .1 || R() < .2) B.later(S, rr(.1, 1.6), () => B.lightAll(S, c)); });
  for (let i = 0; i < 12; i++) B.later(S, i * .28 + rr(0, .2), () => { const a = yaw + rr(-1, 1), x = Math.sin(a) * -isle.r * rr(.5, 1.1), z = Math.cos(a) * -isle.r * rr(.7, 1.1); S.rockets.push({ a: V(x, -2, z), b: V(x + rr(-2, 2), rr(8, 12), z), t: 0, d: rr(.7, 1), up: 0, pos: V(x, -2, z), hue: i, sky: 1 }); sfx.whoosh(); });
}
/* This island is done: fly up and on to the next one */
function travel() { state = 'fly'; fly = 0; sfx.fly(); if (tipT > 0) tipT = .1; }
function flying(real) { fly += real; const e = Math.min(1, fly / 1.15); lift = 38 * e * e * e; if (e < 1) return; before += S.used; start(n, false, stage + 1, S.matches); lift = 30; }
function lost() {                                                              // show plainly who is left and how close it was
  state = 'lost'; show = 1.3; sfx.lose(); const l = S.guys.filter(g => g.st === 'in' || g.st === 'ground'); focus.set(0, 0, 0); for (const g of l) focus.add(g.pos); focus.multiplyScalar(1 / Math.max(1, l.length)); if (l.length > 3) focus.copy(home);
  const all = S.left + ahead; zoomIn = l.length && l.length < 4 ? .7 : 1; big(all < 5 ? 'So close!' : 'Out of shots', `${plural(all, 'ninja')} left`, true);
}

/* ---------- camera ---------- */
const _v = V(), _r = V(), UP = V(0, 1, 0), _m = new T.Matrix4(), _q = new T.Quaternion(), _q2 = new T.Quaternion(), _s = V(), _c = C3(0), home = V();
let W = 1, H = 1, pitch = .4, corners = [], fitYaw = 1e9, fitY = 0, intro = 0, wide = false; const WIDE = 1.36, manual = /[?&]manual/.test(location.search);
function resize() { const a = $('app'); W = a.clientWidth || 1; H = a.clientHeight || 1; rd.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); fitYaw = 1e9; }
/* What must stay on the screen: every part and everything that can be hit, but not the trees */
function fit(now) {
  if (!S) return; corners = []; const put = (x, y, z, a, b, c) => { for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) corners.push([x + i * a, y + j * b, z + k * c]); };
  for (const c of S.cells) { const e = S.L.builds[c.t.i]?.[c.i].trim && c.type !== 'roof' ? .4 : .1; put(c.at.x, c.at.y, c.at.z, c.hx + e, c.hy, c.hz + e); }; for (const p of S.props) if (p.kind !== 'tree') put(p.x, .5, p.z, .6, .5, .6); for (const g of S.guys) if (!g.cell) put(g.pos.x, .5, g.pos.z, .4, .5, .4);
  pitch = S.L.pitch || .4; midY = Math.max(...S.cells.map(c => c.top)) * .4; fitYaw = 1e9; if (now) { frameUp(); look.copy(home); zoom = 1; }
}
/* One distance and one centre that work from every side, so the picture does not breathe or drift while the island turns. The front must fit completely, other sides may lose a little at the edges */
const VIEWS = [['close', 1.1], ['normal', 1.3], ['far', 1.5], ['very far', 1.75]], view = () => VIEWS[saved.view ?? 1] || VIEWS[1];                                                               // extra space around it all
function frameUp() {
  if (fitYaw === 0) return; fitYaw = 0; const t = Math.tan(cam.fov * Math.PI / 360), sp = Math.sin(pitch), cp = Math.cos(pitch), hi = t * (1 - 2 * Math.min(.2, 80 / H)), lo = t * (1 - 2 * Math.min(.34, 132 / H)), L = [];
  for (let i = 0; i < 24; i++) { const w = i / 24 * Math.PI * 2, sy = Math.sin(w), cy = Math.cos(w), tx = t * cam.aspect * (i ? 1.24 : .93); for (const [x, y, z] of corners) { const f = x * sy + z * cy, h = y - midY; L.push([Math.abs(x * cy - z * sy), h * cp - f * sp, h * sp + f * cp, tx]); } }      // right, up, towards the camera
  const ok = d => { let e = -1e9, f = 1e9; for (const [x, y, z, tx] of L) { const k = d - z; if (k < 1 || x > k * tx) return false; e = Math.max(e, y - k * hi); f = Math.min(f, y + k * lo); } if (e > f) return false; fitY = (e + f) / 2; return true; };
  let a = 5, b = 140; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (ok(m)) b = m; else a = m; } ok(b); dist = b * view()[1]; home.set(0, midY + fitY / cp, 0);
}
function camera(dt) {
  if (coach && !turned && !ptr) yawTo = Math.sin(clock * 1.7) * .16; if (intro > 0) { intro -= dt; if (ptr) intro = 0; } yaw += (yawTo - yaw) * Math.min(1, dt * (intro > 0 ? 2.6 : coach && !turned ? 5 : 11)); frameUp(); const near = state === 'lost' ? zoomIn : wide || state === 'won' ? Math.max(1.08, WIDE * 1.15 / view()[1]) : 1, k = Math.min(1, dt * (near > 1 ? 1.7 : 3.2)); zoom += (near - zoom) * k; _v.copy(home); if (state === 'lost') _v.copy(focus); else if (near > 1) _v.y -= midY * .22; if (near === 1 && zoom > .995) look.lerp(_v, Math.min(1, dt * 14)); else look.lerp(_v, k);
  const d = dist * zoom, sh = calm ? 0 : shake * shake * .5; cam.position.set(look.x + Math.sin(yaw) * Math.cos(pitch) * d, look.y + Math.sin(pitch) * d, look.z + Math.cos(yaw) * Math.cos(pitch) * d); cam.position.x += rr(-sh, sh); cam.position.y += rr(-sh, sh); if (lift > 0 && state !== 'fly') lift = lift < .02 ? 0 : lift * Math.exp(-dt * 3.4); cam.position.y += lift; cam.lookAt(look.x, look.y + lift, look.z); cam.updateMatrixWorld(); shake = Math.max(0, shake - dt * 1.7);
}

/* ---------- input: tap throws, drag looks around ---------- */
const ray = new T.Raycaster(), loc = new T.Ray(), box = new T.Box3(), hitP = V(); let ptr = null;
function aim(px, py) {
  ray.setFromCamera({ x: px / W * 2 - 1, y: 1 - py / H * 2 }, cam); const o = ray.ray.origin, d = ray.ray.direction; let best = null, bd = 1e9; _r.setFromMatrixColumn(cam.matrixWorld, 0).setY(0).normalize();
  for (const c of S.cells) if (c.st === 'stand') { _q.copy(c.q).invert(); loc.origin.copy(o).sub(c.pos).applyQuaternion(_q); loc.direction.copy(d).applyQuaternion(_q); const m = c.k.weak ? .3 : .16; box.min.set(-c.hx - m, -c.hy, -c.hz - m); box.max.set(c.hx + m, c.hy, c.hz + m); if (!loc.intersectBox(box, hitP)) continue; const e = hitP.distanceTo(loc.origin); if (e > bd) continue; bd = e; hitP.applyQuaternion(c.q).add(c.pos);
    const s = ((hitP.x - c.pos.x) * _r.x + (hitP.z - c.pos.z) * _r.z) / (Math.abs(_r.x) * c.hx + Math.abs(_r.z) * c.hz), dir = Math.abs(s) > (c.k.weak ? .05 : .28) ? { x: _r.x * Math.sign(s), z: _r.z * Math.sign(s) } : { x: Math.sin(yaw), z: Math.cos(yaw) }; best = { cell: c, dir, x: hitP.x, y: hitP.y, z: hitP.z }; }
  for (const b of S.balloons) if (!b.gone) for (const [q, r] of [[b.up, 1.15], [b.c.pos, .85]]) { const t = _v.copy(q).sub(o).dot(d); if (t < bd && ray.ray.distanceToPoint(q) < r) { bd = t; best = { balloon: b, x: b.up.x, y: b.up.y, z: b.up.z }; } }
  if (best && best.cell && best.cell.k.burn === 0) onStone(best, o, d);
  for (const g of S.guys) if (g.st === 'ground') { _v.copy(g.pos).setY(.5); const t = _v.clone().sub(o).dot(d); if (t < bd && ray.ray.distanceToPoint(_v) < .7) { bd = t; best = { x: g.pos.x, y: .1, z: g.pos.z }; } }
  for (const p of S.props) if (!p.gone) { const h = p.kind === 'tree' ? 1.2 : .45; _v.set(p.x, h, p.z); const t = _v.clone().sub(o).dot(d); if (t < bd && ray.ray.distanceToPoint(_v) < (p.kind === 'tree' ? .8 : .85)) { bd = t; best = { prop: p, x: p.x, y: h, z: p.z }; } }
  if (!best && d.y < 0) { const t = -o.y / d.y, x = o.x + d.x * t, z = o.z + d.z * t; if (Math.hypot(x, z) < isle.r) best = { x, y: .1, z }; } return best;
}
/* Moves a hit on a stone part to the exact stone it touches. Through an open window: to the nearest edge of it */
function onStone(a, o, d) {
  let bd = _v.set(a.x, a.y, a.z).distanceTo(o) + .7, near = 1e9, p = null; const q = V(a.x, a.y, a.z), u = V();
  for (const k of a.cell.planks) { _q.copy(k.q).invert(); loc.origin.copy(o).sub(k.pos).applyQuaternion(_q); loc.direction.copy(d).applyQuaternion(_q); box.min.copy(k.h).negate(); box.max.copy(k.h); if (loc.intersectBox(box, u)) { const e = u.distanceTo(loc.origin); if (e < bd) { bd = e; near = -1; p = V().copy(u).applyQuaternion(k.q).add(k.pos); a.piece = k; } } if (near < 0) continue;
    box.clampPoint(_v.copy(q).sub(k.pos).applyQuaternion(_q), u); const e = u.distanceTo(_v); if (e < near) { near = e; p = V().copy(u).applyQuaternion(k.q).add(k.pos); a.piece = k; } }
  if (p) { a.x = p.x; a.y = p.y; a.z = p.z; }
}
function tap(px, py) {
  if (state !== 'play' || !S.left) return; if (coach) { const e = $('coach'); e.classList.remove('nudge'); void e.offsetWidth; e.classList.add('nudge'); return; } const a = aim(px, py); if (!a) return; if (S.matches < 1) return;
  a.rock = true; B.throwAt(S, a); sfx.throw(); hud(); if (tipT > .05) tipT = .01; const left = S.matches; if (left < 2) B.later(S, B.CFG.FLY, () => { if (state === 'play' && S.matches === left) tell(left ? 'Last shot!' : 'No shots left. Hope for the best!', left ? 1.6 : 2.5); });      // not before the rock has flown past
}
const C = $('c');
C.addEventListener('pointerdown', e => { snd.wake(); if (ptr) return; ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, drag: false }; try { C.setPointerCapture(e.pointerId); } catch { /* made by a test */ } });
C.addEventListener('pointermove', e => { if (!ptr || e.pointerId !== ptr.id) return; if (!ptr.drag && Math.hypot(e.clientX - ptr.x0, e.clientY - ptr.y0) > 14) ptr.drag = true; if (ptr.drag) { const d = (e.clientX - ptr.x) * .0075; if (coach && !turned) yawTo = yaw; yawTo -= d; turnedBy(d); } ptr.x = e.clientX; ptr.y = e.clientY; });
C.addEventListener('pointerup', e => { if (!ptr || e.pointerId !== ptr.id) return; const p = ptr; ptr = null; if (!p.drag) { const b = C.getBoundingClientRect(); tap(p.x0 - b.left, p.y0 - b.top); } }); C.addEventListener('pointercancel', () => { ptr = null; });
$('again').onclick = () => { snd.wake(); start(n, true); };
$('pause').onclick = () => { snd.wake(); const g = $('grid'); g.innerHTML = ''; LEVELS.forEach((L, i) => { const b = document.createElement('button'); b.innerHTML = `${i + 1}${starRow(saved.best[i] ? starsFor(saved.best[i], L) : 0)}`; b.setAttribute('aria-label', `Level ${i + 1}, ${L.name}`); b.className = (saved.best[i] ? 'done ' : '') + (i === n ? 'cur' : ''); b.onclick = () => start(i); g.append(b); }); $('snd').textContent = `Sound: ${snd.on ? 'on' : 'off'}`; $('menu').hidden = false; };
const viewText = () => { $('view').textContent = `Camera: ${view()[0]}`; }; viewText(); $('view').onclick = () => { saved.view = ((saved.view ?? 1) + 1) % VIEWS.length; save(); viewText(); fitYaw = 1e9; };
$('resume').onclick = () => { $('menu').hidden = true; }; $('snd').onclick = () => { snd.toggle(); $('snd').textContent = `Sound: ${snd.on ? 'on' : 'off'}`; };
addEventListener('resize', resize); document.addEventListener('visibilitychange', () => snd.hush(document.hidden)); C.addEventListener('contextmenu', e => e.preventDefault());

/* ---------- drawing the state ---------- */
const hot = [];
function drawPlanks(dt) {
  const dirty = new Set();
  S.planks.forEach((k, i) => {
    const c = k.st === 'cell' ? k.c : null, fire = c ? c.fire : k.fire || k.lit; if (fire) k.char = Math.min(1, k.char + dt * .32);
    if (k.done && !fire && !(c && c.st !== 'stand') && k.st !== 'fly' && k.col !== 'ice' && (k.st !== 'lost' || k.hid)) { if (k.wasHot) { k.wasHot = false; } else return; }
    if (k.st === 'lost') { _m.makeScale(0, 0, 0); k.hid = true; } else { _s.copy(k.h).multiplyScalar(2); if (k.col === 'ice') { if (c) { const w = 1 - .5 * Math.min(1, c.melt || 0); _s.x *= w; _s.z *= w; } else _s.multiplyScalar(Math.max(0, 1 - Math.max(0, S.t - k.t0 - .6) / 3.4)); } _m.compose(k.pos, k.q, _s); } k.m.setMatrixAt(k.i, _m); dirty.add(k.m);
    _c.copy(COL[k.col]).multiplyScalar(.62 + k.tint * .38); if (k.char) { _c.lerp(CHAR, k.char * .92); if (fire) { const g = (.35 + .3 * Math.sin(clock * 9 + i * 1.7)) * Math.min(1, k.char * 3); _c.r += g * 1.5; _c.g += g * .42; _c.b += g * .06; } } k.m.setColorAt(k.i, _c); k.wasHot = !!fire; k.done = true;
  });
  for (const m of dirty) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
  let i = 0; for (const c of stone) if (c.st !== 'gone') { _m.compose(_v.set(0, -.012, 0).applyQuaternion(c.q).add(c.pos), c.q, _s.set(c.hx * 2 - .56, c.h - .164, c.hz * 2 - .56)); dim.setMatrixAt(i++, _m); } dim.count = i; dim.instanceMatrix.needsUpdate = true;
  for (let j = soots.length; j--;) { const m = soots[j]; m.t += dt * (m.k.c === m.c ? 1 : 6); if (m.t >= 3 || m.k.st === 'lost') soots.splice(j, 1); }      // the part broke: fade at once
  for (let j = 0; j < 4; j++) { const m = soots[j]; sootA[j] = m ? .93 * Math.min(1, m.t * 14) * (1 - cl((m.t - .8) / 2.1, 0, 1)) : 0; if (m) { _v.copy(m.p).applyQuaternion(m.k.q).add(m.k.pos); SOOT[j].set(_v.x, _v.y, _v.z, m.r); } }
}
const marks = inst(new T.ConeGeometry(.24, .46, 14).rotateX(Math.PI), new T.MeshBasicMaterial({ color: 0x7df0c4, toneMapped: false, depthTest: false }), 40); marks.renderOrder = 5;
function drawMen() {
  for (const t of S.builds) t.hot = t.cells.some(c => c.st === 'stand' && c.fire);
  let i = 0; for (const g of S.guys) { if (g.st === 'out') continue; const c = g.cell, cheer = state === 'lost', scared = !cheer && c && (c.t.hot || (c.st !== 'stand' && c.st !== 'float')); _v.copy(g.pos); let sq = 1;
    if (g.st === 'fly') { _q.setFromAxisAngle(_s.set(1, .3, .4).normalize(), (S.t - g.t0) * g.spin); _v.y += .3; }
    else { const base = scared ? clock * 14 + g.ph : clock * 2.2 + g.ph; _q.setFromAxisAngle(UP, scared ? Math.sin(clock * 6 + g.ph) * 1.6 : yaw * .9 + g.a + Math.sin(clock * .7 + g.ph) * .35); if (c && c.st !== 'stand') _q.premultiply(c.q); if (scared) _v.y += Math.abs(Math.sin(base)) * .16; else sq = 1 + Math.sin(base) * .035; if (cheer) { _v.y += Math.abs(Math.sin(clock * 7 + g.ph)) * .3; } }
    _m.compose(_v, _q, _s.set(1.18 / sq, 1.18 * sq, 1.18 / sq)); men.setMatrixAt(i, _m); men.setColorAt(i++, _c.setRGB(1, 1, 1)); }
  men.count = i; men.instanceMatrix.needsUpdate = true; i = 0;
  if (state === 'lost') for (const g of S.guys) if (g.st === 'in' || g.st === 'ground') { _m.compose(_v.copy(g.pos).setY(g.pos.y + 1.65 + Math.sin(clock * 6) * .18), _q.setFromAxisAngle(UP, clock * 2), _s.set(1, 1, 1)); marks.setMatrixAt(i++, _m); }
  marks.count = i; marks.instanceMatrix.needsUpdate = true;
}
function emit(dt) {                                                             // new flames and smoke from everything that burns
  hot.length = 0; const at = (p, w) => hot.push([p.x, p.y, p.z, w]);
  for (const c of S.cells) { if (!c.fire || c.st === 'gone' || c.planks.length === 0) continue; at(c.pos, 1);
    if (c.st === 'stand') { for (const p of c.posts) { if (!p.lit || p.lit > S.t) continue; const u = Math.min(1, (S.t - p.lit) / .8); for (let q = dt * (c.k.four ? 9 + u * 15 : c.type === 'deck' ? 26 * c.hx : 24 + 12 * c.hx); q > R();  q--) { const m = R() * .75; if (c.k.four) _v.set(p.x + (c.pos.x - p.x) * m * rr(.2, 1) + rr(-.12, .12), c.y0 + rr(.05, c.h) * (.35 + .65 * u), p.z + (c.pos.z - p.z) * (R() < .5 ? m : 0) + rr(-.12, .12)); else { const wide = c.type === 'deck', e = R() < .7 ? 1 : R() < .5 ? -1 : 0; _v.set(c.pos.x + rr(-1, 1) * c.hx, c.y0 + rr(.1, 1) * c.h, c.pos.z + (wide && e ? e : rr(-1, 1)) * c.hz); } flame(_v.x, _v.y, _v.z, c.type === 'deck' ? rr(.14, .3) : .2 + u * rr(.12, .3)); } } }
    else for (let q = dt * 46; q > R(); q--) flame(c.pos.x + rr(-1, 1) * c.hx, c.pos.y + rr(-1, 1) * c.hy, c.pos.z + rr(-1, 1) * c.hz, rr(.3, .52), 1.4);
    if (R() < dt * 5) smoke(c.pos.x + rr(-.6, .6), c.pos.y + 1, c.pos.z + rr(-.6, .6), rr(.8, 1.4), SMOG, .34, 2.6, 2.2); if (R() < dt * 5) spark(c.pos.x, c.pos.y + .5, c.pos.z, 2.2, HOT, .09, 1.6, -1.2); }
  let l = 0; for (const k of S.loose) if (k.fire && k.st !== 'lost') { if (l++ % 3 === 0) at(k.pos, .25); if (R() < dt * 4.5) flame(k.pos.x + rr(-.3, .3), k.pos.y + .1, k.pos.z + rr(-.3, .3), rr(.14, .32), 1.5); }
  for (const b of S.bridges) if (!b.cut) for (const k of b.segs) if (k.lit) { at(k.pos, .25); if (R() < dt * 16) flame(k.pos.x, k.pos.y + .1, k.pos.z + rr(-.2, .2), rr(.2, .34)); }
  for (const p of S.patches) { at(_v.set(p.x, .3, p.z), .7); for (let q = dt * 34; q > R(); q--) { const a = R() * 6.3, d = Math.sqrt(R()) * p.r * .8; flame(p.x + Math.cos(a) * d, .1, p.z + Math.sin(a) * d, rr(.18, .34)); } }
  for (const { m, p, c } of propM) {
    if (c) { m.visible = !!c.load; if (c.load) { m.position.copy(_v.set(0, -c.h / 2 + .12, -.1).applyQuaternion(c.q).add(c.pos)); m.quaternion.copy(c.q); } continue; }
    if (p.log) { const k = p.log; m.quaternion.copy(k.q); m.position.set(0, -k.h.y, 0).applyQuaternion(k.q).add(k.pos); m.visible = k.st !== 'lost'; }      // knocked over: it goes where its log goes
    else if (p.down && p.kind === 'hay') { const u = Math.min(1, (S.t - p.down) * 4); m.scale.set(1 + u * .25, 1 - u * .55, 1 + u * .25); }      // something fell on it
    if (!p.lit || p.lit > S.t) continue; const age = S.t - p.lit; if (p.gone) { if (p.kind === 'tree') { m.material.color.set(0x2a2028); m.scale.set(.5, p.s * .5, .5); } else m.visible = false; if (!p.marked) { p.marked = true; scorch(p.x, p.z, 1.3, .6); } continue; }
    if (p.kind === 'barrel') { m.scale.setScalar(1 + Math.sin(age * 40) * .06 + age * .3); if (R() < dt * 60) spark(p.x, 1, p.z, 3, HOT); continue; }
    at(_v.set(p.x, .8, p.z), .8); m.material.color.setScalar(cl(1 - age * .33, .12, 1)); for (let q = dt * 40; q > R(); q--) { const a = R() * 6.3, y = R(), d = (1 - y) * .7; flame(p.x + Math.cos(a) * d, .2 + y * (p.kind === 'tree' ? 2.3 * p.s : .9), p.z + Math.sin(a) * d, rr(.22, .42)); } }
  snd.burning(hot.reduce((a, h) => a + h[3], 0));
}
/* ---------- the trebuchet and its burning rocks ----------
   It stands on its own bit of rock at the bottom of the screen and goes where the camera goes. A tap swings the arm (SWING seconds), then the rock flies the rest of CFG.FLY */
const SWING = .17, REST = 2.05, UPTO = -.1, PIVOT = 1.5, ARM = 1.8, ROCK = .42;
const beam = (a, b, w, c) => { const d = b.clone().sub(a), m = new T.Matrix4().compose(a.clone().add(b).multiplyScalar(.5), new T.Quaternion().setFromUnitVectors(UP, d.clone().normalize()), V(w, d.length(), w)); return [m, c]; };
const block = (x, y, z, w, h, d, c) => [new T.Matrix4().compose(V(x, y, z), new T.Quaternion(), V(w, h, d)), c];
const FRAME = [-1, 1].flatMap(s => [block(s * .58, .11, 0, .24, .22, 2.1, 'dark'), beam(V(s * .58, .15, .72), V(s * .58, PIVOT + .06, .02), .19, 'wood'), beam(V(s * .58, .15, -.72), V(s * .58, PIVOT + .06, -.02), .19, 'wood')]).concat([block(0, .13, -.78, 1.3, .17, .2, 'dark'), block(0, PIVOT, 0, 1.5, .17, .17, 'dark')]);
const LEVER = [block(0, (ARM - .8) / 2, 0, .19, ARM + .8, .19, 'wood'), block(0, -.82, 0, .74, .6, .6, 'stone'), block(0, -.82, 0, .78, .15, .64, 'red')];      // y goes along the arm: the bowl is up, the weight is down
const treM = inst(softBox(), softMat, 16), treRoot = new T.Group(), treArm = new T.Group(); { const n = FRAME.length + LEVER.length, ex = new Float32Array(64); [...FRAME, ...LEVER].forEach(([, c], i) => { ex.set([c === 'stone' ? 1 : c === 'red' ? 3 : 0, 0, .05, i * .13 % 1], i * 4); treM.setColorAt(i, COL[c]); }); treM.geometry.setAttribute('ex', new T.InstancedBufferAttribute(ex, 4)); treM.count = n; }
{ const pad = new T.Mesh(merge([[new T.CylinderGeometry(1.6, 1.57, .16, 40).translate(0, -.08, 0), 0x3b9496], [new T.CylinderGeometry(1.57, 1.52, .16, 40).translate(0, -.24, 0), 0x1b6a6c], [new T.CylinderGeometry(1.48, .9, 1.6, 40).translate(0, -1.1, 0), 0x251650]]), new T.MeshLambertMaterial({ vertexColors: true })), bowl = new T.Mesh(new T.LatheGeometry([[0, -.34], [.26, -.3], [.44, -.13], [.5, .06], [.43, .06], [.37, -.08], [.22, -.2], [0, -.23]].map(p => new T.Vector2(...p)), 24).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ color: 0x9a5c34, side: T.DoubleSide })); bowl.position.set(0, ARM, -.12); treArm.position.y = PIVOT; treArm.add(bowl); treRoot.add(pad, treArm); sc.add(treRoot); }
/* The rock: a ball of red and orange sackcloth, sewn together with thick rope */
const rockM = (() => {
  const w = 512, h = 256, tex = canvasTex(w, h, x => { const im = x.createImageData(w, h), D = im.data, C = [[250, 134, 14], [206, 30, 44], [172, 18, 34]]; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const th = (j + .5) / h * Math.PI, ph = i / w * Math.PI * 2, y = Math.cos(th), px = -Math.cos(ph) * Math.sin(th), a = (Math.atan2(y, px) / Math.PI / 2 + 1.25) % 1, c = C[a * 3 | 0], q = i * .19635 * 1.5, r = j * .3927, k = .56 + .5 * Math.pow(Math.abs(((Math.floor(i / 6) + Math.floor(j / 6)) % 2 ? Math.sin(i / 6 * Math.PI) : Math.sin(j / 6 * Math.PI))), .7), o = (j * w + i) * 4; D[o] = Math.min(255, c[0] * k); D[o + 1] = c[1] * k; D[o + 2] = c[2] * k; D[o + 3] = 255; } x.putImageData(im, 0, 0); });
  const ball = new T.MeshLambertMaterial({ map: tex, emissiveMap: tex, emissive: 0xff7040, emissiveIntensity: .2 }), rope = [], o = new T.Object3D(); for (let s = 0; s < 3; s++) { const b = (s / 3 - .25) * Math.PI * 2; for (let k = 0; k < 13; k++) { const a = .13 + k * .235, p = V(Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b), Math.cos(a)), d = V(Math.cos(a) * Math.cos(b), Math.cos(a) * Math.sin(b), -Math.sin(a)); o.position.copy(p); o.quaternion.setFromUnitVectors(UP, d); o.updateMatrix(); rope.push([new T.CapsuleGeometry(.075, .1, 3, 8).applyMatrix4(o.matrix), 0xf0c288]); } }
  const g = new T.SphereGeometry(1, 28, 20), rg = merge(rope), rm = new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x7a4a20, emissiveIntensity: .6 }); return Array.from({ length: 5 }, () => { const m = new T.Group(); m.add(new T.Mesh(g, ball), new T.Mesh(rg, rm)); m.visible = false; sc.add(m); return m; });
})();
/* Its fire: one flat picture behind the ball with the tail, one in front with the tongues that lick over it. at: middle and size, to: which way the tail goes on the screen, tail length, random number, front or back */
const fireG = new T.InstancedBufferGeometry(); { const g = new T.PlaneGeometry(4, 5.4).translate(0, 1.2, 0); fireG.index = g.index; fireG.setAttribute('position', g.attributes.position); fireG.setAttribute('at', new T.InstancedBufferAttribute(new Float32Array(40), 4).setUsage(T.DynamicDrawUsage)); fireG.setAttribute('to', new T.InstancedBufferAttribute(new Float32Array(40), 4).setUsage(T.DynamicDrawUsage)); fireG.instanceCount = 0; }
const fireM = new T.Mesh(fireG, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: LOOK.time },
  vertexShader: 'attribute vec4 at,to;varying vec2 p;varying vec3 k;void main(){p=position.xy;k=vec3(to.z,abs(to.w),step(0.,to.w));vec4 v=viewMatrix*vec4(at.xyz,1.);v.xy+=(p.y*to.xy+p.x*vec2(to.y,-to.x))*at.w;v.xyz*=1.-(k.z>.5?1.05:-.2)*at.w/length(v.xyz);gl_Position=projectionMatrix*v;}',
  fragmentShader: `uniform float time;varying vec2 p;varying vec3 k;
float h(vec2 a){return fract(sin(dot(a,vec2(127.1,311.7)))*43758.5);}float n(vec2 a){vec2 i=floor(a),f=fract(a);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){float t=time,r=length(p),e=k.y*40.,d,m,c;
if(k.z<.5){float s=max(0.,p.y)/k.x,x=p.x-(n(vec2(p.y*1.1-t*4.,e))-.5)*1.7*s,w=1.13*pow(max(0.,1.-s),.55);d=p.y<0.?1.-r/1.13:1.-abs(x)/max(w,.001);if(s>=1.)d=-1.;float a=atan(p.x,-p.y),b=a-(r-1.)*.9*sign(a),g=n(vec2(b*2.6+e*3.,t*2.3)),o=(1.1+1.1*g*g*smoothstep(1.,2.3,abs(a))*min(1.,k.x*.4)-r)*.8;d-=smoothstep(.12,.9,s)*.85*n(vec2(p.x*2.3+e,p.y*1.2-t*5.));d=max(d,o);m=smoothstep(0.,.05,d);c=smoothstep(.02,.16,d)-smoothstep(.3,.75,d)*.55*smoothstep(.1,.5,s)-s*.45;}
else{float a=atan(p.x,-p.y),b=a-(1.-r)*1.7*clamp(a*1.6,-1.,1.),g=n(vec2(b*2.4+e,t*1.7)),q=1.04-(.02+k.y*.0+.95*g*g*g*smoothstep(2.7,.9,abs(a)))*min(1.,k.x*.36);d=min(r-q,1.16-r);m=smoothstep(0.,.045,d);c=smoothstep(.0,.3,r-q)*.95+.12;}
if(m<.02)discard;gl_FragColor=vec4(mix(vec3(1.,.33,.015),mix(vec3(1.,.6,.02),vec3(1.,.84,.16),smoothstep(.45,1.,c)),smoothstep(0.,.45,c)),m);
#include <colorspace_fragment>
}` })); fireM.frustumCulled = false; fireM.renderOrder = 4; sc.add(fireM);
const arm = { v: 0, from: 0, cur: null, since: 9, load: 1, yaw: 0, hide: 0 };
function drawShots(dt, real) {
  /* where it stands: always the same place and size on the screen. It sinks out of the picture when buttons or the turning lesson need the room */
  const away = coach || state === 'won' || state === 'lost' ? 1 : 0, D = Math.min(26, dist * zoom * .5), s = D / 33, t = Math.tan(cam.fov * Math.PI / 360); arm.hide += (away - arm.hide) * Math.min(1, real * 6); treRoot.visible = treM.visible = arm.hide < .97;
  treRoot.position.set(0, (-.86 - arm.hide * .5) * t * D, -D).applyQuaternion(cam.quaternion).add(cam.position); treRoot.scale.setScalar(s);
  const cur = S.throws.reduce((a, q) => q.rock && B.CFG.FLY - q.t < SWING ? q : a, null); let k = 0, n = 0; const old = arm.v;
  if (cur) { if (cur !== arm.cur) { arm.cur = cur; arm.from = arm.v; } const u = cl((B.CFG.FLY - cur.t) / SWING, 0, 1); arm.v = arm.from < .4 ? arm.from + (1 - arm.from) * u * u : u < .45 ? arm.from + (.35 - arm.from) * u / .45 : .35 + .65 * ((u - .45) / .55) ** 2; arm.since = 0; arm.load = 1; _v.set(cur.x, cur.y, cur.z).project(cam); arm.yaw += (cl(-_v.x * .5, -.4, .4) - arm.yaw) * Math.min(1, dt * 22); }
  else { arm.since += dt; if (arm.since < .2) arm.v = 1 + Math.sin(arm.since * 32) * Math.exp(-arm.since * 14) * .09; else arm.v += (0 - arm.v) * (1 - Math.exp(-dt * 8)); if (arm.since < .34) arm.load = 0; else if (S.matches > 0) arm.load = Math.min(1, arm.load + dt * 6); else arm.load = 0; if (arm.since > .5) arm.yaw *= Math.exp(-dt * 5); }
  treRoot.rotation.y = yaw + arm.yaw; treArm.rotation.x = REST + (UPTO - REST) * arm.v; treRoot.updateMatrixWorld(); let i = 0; for (const [m] of FRAME) treM.setMatrixAt(i++, _m.multiplyMatrices(treRoot.matrixWorld, m)); for (const [m] of LEVER) treM.setMatrixAt(i++, _m.multiplyMatrices(treArm.matrixWorld, m)); treM.instanceMatrix.needsUpdate = true;
  const held = V(0, ARM, -.34).applyMatrix4(treArm.matrixWorld), right = V().setFromMatrixColumn(cam.matrixWorld, 0), up = V().setFromMatrixColumn(cam.matrixWorld, 1), A = fireG.attributes;
  const put = (p, r, tail, len, spin, seed) => { if (k >= rockM.length) return; const m = rockM[k++]; m.visible = true; m.position.copy(p); m.scale.setScalar(r); m.quaternion.copy(cam.quaternion).multiply(_q2.setFromAxisAngle(_s.set(0, 0, 1), 1.3)).multiply(_q.setFromAxisAngle(_s.set(.3, .9, .1).normalize(), spin)); let x = tail.dot(right), y = tail.dot(up); const l = Math.hypot(x, y); if (l < .001) { x = 0; y = 1; } else { x /= l; y /= l; } for (const f of [-1, 1]) { A.at.array.set([p.x, p.y, p.z, r], n * 4); A.to.array.set([x, y, len, f * seed], n++ * 4); } glow.put(p.x, p.y, p.z, r * 6, 1, .36, .07, .3); };
  if (arm.load > 0 && treRoot.visible) put(held, ROCK * s * arm.load, UP, 1.75, .5, .31);
  for (const a of S.throws) if (a.rock) {
    const age = B.CFG.FLY - a.t; if (age < SWING) { if (a !== cur) a.from ||= held.clone(); continue; } if (!a.from) { a.from = held.clone(); a.seed = rr(.1, .9); for (let q = 0; q < 6; q++) spark(held.x, held.y, held.z, 2.4, HOT, .09, .4, 5); }
    const u = cl((age - SWING) / (B.CFG.FLY - SWING), 0, 1), at = (v, o) => { o.copy(a.from).lerp(_s.set(a.x, a.y, a.z), v); o.y += Math.sin(v * Math.PI) * 1.5; return o; }, p = at(u, V()), tail = at(Math.max(0, u - .06), V()).sub(p); if (u < .07) tail.set(0, -1, 0);
    put(p, ROCK * (s + (1.08 - s) * u), tail, 3.3, .5 - u * 5, a.seed || .5); if (R() < dt * 40) spark(p.x, p.y, p.z, 1.1, HOT, .08, .4, 3);
  }
  for (let j = k; j < rockM.length; j++) rockM[j].visible = false; fireG.instanceCount = n; fireM.visible = n > 0; A.at.needsUpdate = A.to.needsUpdate = true;
}
/* The firework drums: rockets stand in their places until they fly, the drum kicks back at every shot, then stays behind, black and smoking */
function drawWorks(dt) {
  let d = 0, k = 0; const p = V(), q = new T.Quaternion(), dir = V();
  for (const w of S.works) { if (w.pos.y < -30) continue; const on = w.lit && w.n < B.SHOTS, tr = on ? .02 + (w.n ? 0 : (S.t - w.lit) * .12) : 0, kick = w.kick * w.kick;
    q.copy(w.q); if (kick > .01) q.premultiply(_q.setFromAxisAngle(_v.set(-w.kz, 0, w.kx), kick * .3)); p.copy(w.pos); p.x += rr(-tr, tr) - w.kx * kick * .1; p.z += rr(-tr, tr) - w.kz * kick * .1; _m.compose(p, q, _s.set(w.size * (1 + kick * .1), w.size * (1 - kick * .16), w.size * (1 + kick * .1))); drumsF.setMatrixAt(d, _m); drumsF.setColorAt(d++, _c.setRGB(1, 1, 1).lerp(CHAR, w.n / B.SHOTS * .8));
    for (let i = 0; i < B.SHOTS; i++) if (w.full[i]) { const h = B.SLOTS[i], next = on && w.order[w.n] === i, j = next ? .025 : 0; _q.setFromUnitVectors(UP, dir.set(h.dx * Math.sin(h.lean), Math.cos(h.lean), h.dz * Math.sin(h.lean))).premultiply(q); _v.set(h.dx * h.r + rr(-j, j), h.y + rr(-j, j), h.dz * h.r + rr(-j, j)).multiplyScalar(w.size).applyQuaternion(q).add(p); if (next && R() < dt * 70) spark(_v.x, _v.y - .15, _v.z, 1.6, HOT, .1, .3, 5); _m.compose(_v, _q, _s.setScalar(w.size)); sticks.setMatrixAt(k, _m); sticks.setColorAt(k++, ROCKET[i % 6]); }
    if (on) { _v.set(0, .55 * w.size, 0).applyQuaternion(q).add(p); for (let n = dt * 90; n > R(); n--) spark(_v.x, _v.y, _v.z, rr(2, 4.5), R() < .7 ? HOT : pick(RAIN), .1, .5, 9); glow.put(_v.x, _v.y, _v.z, 1.8, 1.5, .8, .3, .4); } else if (w.lit && S.t - w.lit < 7 && R() < dt * 7) smoke(p.x, p.y + .5, p.z, rr(.35, .6), SMOG, .4, 1.6, 1.6, .3); }
  for (const r of S.rockets) if (k < 130) { dir.copy(r.pos).sub(r.was || r.a); if (dir.lengthSq() < 1e-6) dir.copy(r.b).sub(r.a); _m.compose(r.pos, _q.setFromUnitVectors(UP, dir.normalize()), _s.setScalar(1.1)); sticks.setMatrixAt(k, _m); sticks.setColorAt(k++, ROCKET[r.hue % 6]); }
  for (const [m, n] of [[drumsF, d], [sticks, k]]) { m.count = n; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; }
}
const pick = a => a[R() * a.length | 0];
/* Slow clouds below the island */
const CLOUDS = Array.from({ length: 13 }, (_, i) => ({ a: i * 2.4, r: rr(8, 15), y: rr(-9.5, -5.5), s: rr(5, 8.5), v: rr(.012, .03) * (i % 2 ? 1 : -1), al: rr(.16, .3) }));
function drawFx(dt, real) {
  glow.begin(); haze.begin(); let i = 0; for (const c of CLOUDS) { c.a += c.v * dt; for (const [x, y, k] of [[0, 0, 1], [.42, -.06, .74], [-.45, -.08, .66]]) haze.put(Math.cos(c.a) * c.r + Math.sin(c.a) * x * c.s, c.y + y * c.s, Math.sin(c.a) * c.r - Math.cos(c.a) * x * c.s, c.s * k, (.19 + c.v), .12, .40, c.al); }
  for (let j = FL.length; j--;) { const f = FL[j]; f.t += dt / f.d; if (f.t >= 1) { FL[j] = FL[FL.length - 1]; FL.pop(); continue; } f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; }
  for (const f of FL) { const u = f.t, s = f.s * (u < .2 ? .5 + u * 2.5 : 1 - (u - .2) * 1.05); _q.setFromAxisAngle(_v.set(0, 1, 0), f.a); _m.compose(_v.set(f.x, f.y, f.z), _q, _s.set(s, s * 1.15, s)); flames.setMatrixAt(i, _m); if (u < .4) _c.setRGB(1, .72 - u * 1.25, .13 - u * .3); else _c.setRGB(1 - (u - .4) * .95, .22 - (u - .4) * .33, .01); flames.setColorAt(i++, _c); }
  for (let j = SM.length; j--;) { const f = SM[j]; f.t += dt / f.d; if (f.t >= 1) { SM[j] = SM[SM.length - 1]; SM.pop(); continue; } const k = Math.exp(-dt * 1.6); f.vx *= k; f.vz *= k; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; haze.put(f.x, f.y, f.z, f.s * (1 + f.t * 1.6), f.c[0] * .55, f.c[1] * .55, f.c[2] * .6, f.al * (1 - f.t) * Math.min(1, f.t * 8)); }
  for (const h of hot) glow.put(h[0], h[1] + .4, h[2], 3.2 + h[3] * 3.4, 1, .36, .08, .16 + .16 * h[3] + Math.sin(clock * 13 + h[0]) * .02);
  for (let j = SP.length; j--;) { const f = SP[j]; f.t += dt / f.d; if (f.t >= 1 || (f.y < -6)) { SP[j] = SP[SP.length - 1]; SP.pop(); continue; } f.vy -= f.g * dt; if (f.drag) { const k = Math.exp(-dt * f.drag); f.vx *= k; f.vy *= k; f.vz *= k; } f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; if (f.y < .05 && f.vy < 0 && f.g > 0 && Math.hypot(f.x, f.z) < isle.r) f.vy *= -.4; glow.put(f.x, f.y, f.z, f.s * 2.6 * (1.1 - f.t), ...f.c, 1 - f.t * f.t); }
  for (let j = flash.length; j--;) { const f = flash[j]; f.t += real * 2.6; if (f.t >= 1) { flash.splice(j, 1); continue; } const c = f.c || [2.6, 1.5, .6]; glow.put(f.x, f.y, f.z, (6 + f.t * 9) * (f.s || 1), ...c, (1 - f.t) * (1 - f.t) * 1.2); }
  for (const r of S.rockets) { const c = RAIN[r.hue % RAIN.length]; glow.put(r.pos.x, r.pos.y, r.pos.z, 1, ...c, .7); for (let q = dt * 130; q > R(); q--) spark(r.pos.x, r.pos.y, r.pos.z, .6, R() < .6 ? HOT : c, .11, .55, 1); }
  drawWorks(dt); drawWater(dt);
  S.balloons.forEach((b, j) => { const m = AIRM[j]; m.visible = !b.gone; if (b.gone) return; m.position.copy(b.up); m.quaternion.copy(b.c.q); _v.set(0, -1.25, 0).applyQuaternion(b.c.q).add(b.up); if (Math.sin(clock * 1.1 + j * 2) > .1 && R() < dt * 26) { flame(_v.x, _v.y - .1, _v.z, rr(.12, .2), .7); FL[FL.length - 1].d = .25; } });      // the burner hisses now and then
  for (let j = SHRED.length; j--;) { const f = SHRED[j]; f.t += dt; if (f.t > 2.6) { SHRED.splice(j, 1); continue; } const q2 = Math.exp(-dt * 1.8); f.vx *= q2; f.vz *= q2; f.vy = Math.max(-2.4, f.vy - 7 * dt); f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; f.a += f.w * dt; }
  SHRED.slice(0, 120).forEach((f, j) => { const u = f.s * cl((2.6 - f.t) * 2, 0, 1); _m.compose(_v.set(f.x, f.y, f.z), _q.setFromAxisAngle(_r.set(.6, .5, .62), f.a), _s.set(u, u * .7, 1)); shreds.setMatrixAt(j, _m); shreds.setColorAt(j, f.c); }); shreds.count = Math.min(120, SHRED.length); shreds.instanceMatrix.needsUpdate = shreds.instanceColor.needsUpdate = true;
  drawShots(dt, real);
  flames.count = i; flames.instanceMatrix.needsUpdate = true; flames.instanceColor.needsUpdate = true;
  for (let j = ash.length; j--;) { const f = ash[j]; f.t += dt / f.d; if (f.t >= 1) { ash[j] = ash[ash.length - 1]; ash.pop(); continue; } f.vy += (-1.1 - f.vy) * Math.min(1, dt * 2.6); const k2 = Math.exp(-dt * 2.2); f.vx *= k2; f.vz *= k2; f.x += (f.vx + Math.sin(clock * 5 + f.a) * .35) * dt; f.y += f.vy * dt; f.z += f.vz * dt; haze.put(f.x, f.y, f.z, f.s * 1.5, .02, .015, .03, .95 * (1 - f.t * f.t)); }
  glow.end(); haze.end();
  const sum = lamps.map(() => [0, 0, 0, 0]); for (const h of hot) { let b = 0, bd = 1e9; lamps.forEach((l, j) => { const d = (l.position.x - h[0]) ** 2 + (l.position.z - h[2]) ** 2 + j * .5; if (d < bd) { bd = d; b = j; } }); const s = sum[b]; s[0] += h[0] * h[3]; s[1] += h[1] * h[3]; s[2] += h[2] * h[3]; s[3] += h[3]; }
  lamps.forEach((l, j) => { const s = sum[j], k = Math.min(1, real * 7); if (s[3]) l.position.lerp(_v.set(s[0] / s[3], s[1] / s[3] + 1.2, s[2] / s[3] + .8), k); else if (hot.length) { const h = hot[R() * hot.length | 0]; if (l.intensity < .6) l.position.set(h[0], h[1] + 1, h[2]); } const to = s[3] ? Math.min(30, 10 + s[3] * 4.5) * rr(.88, 1.1) : 0; l.intensity += (to - l.intensity) * k; });
  if (groundDirty) { groundTex.needsUpdate = true; groundDirty = 0; }
}
/* ---------- the loop ---------- */
let prev = 0, slowFrames = 0;
function advance(real) {
  if ($('menu').hidden) {
    if (slowT > 0) slowT -= real; slow += ((slowT > 0 ? .28 : 1) - slow) * Math.min(1, real * (slowT > 0 ? 14 : 3)); const dt = real * slow; clock += dt; const k = Math.ceil(dt / .018); for (let i = 0; i < k; i++) B.step(S, dt / k);
    if (tipT > 0 && (tipT -= real) <= 0) $('tip').classList.add('off');
    if (state === 'play') { if (!S.left) { waitT += real; if ((slowT <= 0 && waitT > .5) || waitT > 2.4) { if (!ahead) won(); else if (S.matches > 0) travel(); else lost(); } } else if (S.matches < 1 && !B.busy(S)) { waitT += real; if (waitT > .45) lost(); } else waitT = 0; }
    else if (state === 'fly') flying(real);
    else if (show > 0 && (show -= real) <= 0) { if (state === 'won') { const more = n < LEVELS.length - 1; sheet([more ? 'Next level' : 'Play from the start', () => start(more ? n + 1 : 0)], ['Again', () => start(n)]); } else sheet(['Try again', () => start(n, true)]); }
    drawPlanks(dt); drawMen(); emit(dt); camera(real); drawFx(dt, real);
  }
  rd.render(sc, cam);
}
function frame(now) { requestAnimationFrame(frame); const ms = now - prev; prev = now; if (ms > 26 && ms < 200) { if (++slowFrames > 50 && dpr > 1) { dpr = Math.max(1, dpr - .35); rd.setPixelRatio(dpr); resize(); slowFrames = 0; } } else if (slowFrames > 0) slowFrames -= .5; advance(Math.min(ms / 1000, .05)); }
start(n); window.burnDown = { aim, get marks() { return soots; }, get W() { return W; }, get H() { return H; }, get pitch() { return pitch; }, get info() { return rd.info.render; }, set yaw(v) { yaw = yawTo = v; }, get S() { return S; }, get state() { return state; }, get stage() { return stage; }, start, tap, advance, cam };
if (!manual) requestAnimationFrame(t => { prev = t; frame(t); });
})();
