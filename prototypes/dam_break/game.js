/* Lava Break: scene, lava picture, effects, heat meters, input and game flow. The rules live in sim.js, the levels in levels.js. */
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
const glowTex = tileTex((x, w) => { x.fillStyle = '#000'; x.fillRect(0, 0, w, w); x.filter = 'blur(5px)'; drawCracks(x, '#8a8a8a', 22); x.filter = 'none'; drawCracks(x, '#fff', 8); });
const lam = o => new T.MeshLambertMaterial(o), inst = (geo, mat, n, shadow = true) => { const m = new T.InstancedMesh(geo, mat, n); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.setColorAt(0, C3(0xffffff)); m.frustumCulled = false; m.count = 0; m.castShadow = m.receiveShadow = shadow; sc.add(m); return m; };
const soft = (pts, b = .035) => { const s = new T.Shape(pts.map(p => new T.Vector2(...p))); return new T.ExtrudeGeometry(s, { depth: 2 - b * 2, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 1 }).translate(0, 0, -1 + b); }, h2 = TL / 2;
const cube = soft([[-h2, -h2], [h2, -h2], [h2, h2], [-h2, h2]]), wedge = soft([[-h2, -h2], [h2, -h2], [h2, h2]], .01);
const tiles = { '#': inst(cube, lam({ map: TEX['#'] }), 700), b: inst(cube, lam({ map: TEX.b }), 260), c: inst(cube, lam({ map: TEX.c }), 160), g: inst(cube, new T.MeshPhysicalMaterial({ color: 0xd6ecff, transparent: true, opacity: .32, roughness: .08, depthWrite: false }), 80, false), '/': inst(wedge, lam({}), 60), moss: inst(new T.BoxGeometry(TL, .1, 2.08), lam({}), 300) };
const veins = inst(new T.ShapeGeometry(new T.Shape([[-h2, -h2], [h2, -h2], [h2, h2], [-h2, h2]].map(p => new T.Vector2(...p)))), new T.MeshBasicMaterial({ map: glowTex, transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }), 160, false); veins.renderOrder = 6;
const BASE = { '#': C3(0x6656cf), b: C3(0x2aa7f0), c: C3(0xffdf9e), g: C3(0xffffff), '/': C3(0x6d58d6), moss: C3(0x2fd08c) }, EMBER = C3(0xff5a1c), SOOT = C3(0x2c1638), COAL = C3(0xc9500a);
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
const beasts = KINDS.map(k => inst(merge(k), lam({ vertexColors: true, emissive: 0x33224a, emissiveIntensity: .7 }), 24));
const ghosts = inst(merge([[ball(.2, 0, .04, 0, 1, 1.1, .7), WHITE], [cone(.1, .22, -.1, -.16, 0, Math.PI), WHITE], [cone(.1, .24, .1, -.17, 0, Math.PI), WHITE], [ball(.035, -.07, .08, .13, 1, 1.4, .6, 8), INK], [ball(.035, .07, .08, .13, 1, 1.4, .6, 8), INK]]), new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .62, depthWrite: false }), 24, false); ghosts.renderOrder = 7;
const marks = inst(new T.ConeGeometry(.24, .46, 4).rotateX(Math.PI), new T.MeshBasicMaterial({ color: 0xb6f77c, toneMapped: false, depthTest: false }), 40, false); marks.renderOrder = 9;
const rockG = new T.IcosahedronGeometry(.64, 1); { const p = rockG.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + Math.sin(p.getX(i) * 9 + p.getY(i) * 7) * .045; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } rockG.computeVertexNormals(); }
const rocks = inst(rockG, lam({ color: 0xcfc6ff, flatShading: true }), 6), kegs = inst(merge([[new T.CylinderGeometry(.33, .33, .3, 16), 0xffffff], [new T.CylinderGeometry(.32, .3, .22, 16).translate(0, -.25, 0), 0xf0264f], [new T.CylinderGeometry(.3, .32, .22, 16).translate(0, .25, 0), 0xf0264f], [new T.CylinderGeometry(.02, .02, .2, 5).translate(.05, .44, 0), BONE], [bx(.09, .16, .03, -.12, 0, .32), INK], [bx(.09, .16, .03, 0, 0, .33), INK], [bx(.09, .16, .03, .12, 0, .32), INK]]), lam({ vertexColors: true }), 12);
const bombs = inst(merge([[ball(.25, 0, 0, 0), 0x35305c], [ball(.07, -.09, .1, .19, 1, 1, .6, 8), 0x9c93d8], [new T.CylinderGeometry(.075, .075, .1, 8).translate(0, .25, 0), 0x9c93d8], [ball(.08, 0, .36, 0), 0xffb52e]]), lam({ vertexColors: true }), 8);
const bits = inst(new T.BoxGeometry(1, 1, 1), lam({}), 360), puffs = inst(new T.IcosahedronGeometry(1, 1), new T.MeshBasicMaterial({ toneMapped: false }), 260, false), BIT = [], PUFF = [], GHOST = [];
const bit = (x, y, z, c, vx, vy, s) => { if (BIT.length < 360) BIT.push({ x, y, z, vx, vy, vz: rr(1, 5), s, sy: rr(.5, 1), c, t: 0, rx: R() * 6, rz: R() * 6, w: rr(-9, 9) }); };
const puff = (x, y, s, c, sp = 1, d = .5, up = .2, z = rr(.6, 1.5), drag = 2.5) => { if (PUFF.length < 260) { const a = R() * 6.3, v = rr(.3, 1) * sp; PUFF.push({ x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v + sp * up, s, c, t: 0, d: d * rr(.7, 1.3), drag }); } };
const lin = a => a.map(h => { const c = C3(h); return [c.r, c.g, c.b]; }), FIRE = lin([0xffe98a, 0xffa51f, 0xff5a12]), DUST = lin([0xa58bc4, 0x86709f]), ASH = lin([0x2a1c33, 0x3d2a45, 0x54405c]), DROP = lin([0xffd34a, 0xff8a1c, 0xff6a10]);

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

/* ---------- heat meters: how much lava a cracked wall has, out of what it takes to burst ---------- */
let METERS = [];
function makeMeters() {
  for (const m of METERS) { sc.remove(m.mesh); m.tex.dispose(); m.mesh.material.dispose(); } METERS = [];
  for (const g of S.groups) if (g.kind === 'c') { let x0 = 99, x1 = 0, y0 = 99, y1 = 0; for (const k of g.tiles) { const x = k % S.W, y = Math.floor(k / S.W); x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
    const c = document.createElement('canvas'); c.width = 256; c.height = 84; const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; const mesh = new T.Mesh(new T.PlaneGeometry(2.16, .709), new T.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, toneMapped: false })); mesh.renderOrder = 8; mesh.position.set((x0 + x1) / 2 * TL, (y0 + y1) / 2 * TL, 1.2); sc.add(mesh); METERS.push({ g, c, tex, mesh, u: 0, seen: 0, pct: -1 }); }
}
function drawMeters(dt) {
  for (const m of METERS) { const g = m.g; if (g.gone) { m.mesh.visible = false; continue; } const real = g.load / g.need, over = g.dmg; m.u += (Math.min(1, real) - m.u) * Math.min(1, dt * 5); if (real >= 1) m.u = Math.max(m.u, .99); m.seen = cl(m.seen + (real > .03 ? dt * 5 : -dt * .5), 0, 1);
    const pct = Math.round(m.u * 100), full = real >= 1, flash = full && Math.sin(clock * (14 + over * 16)) > 0; if (Math.floor(pct / 20) > Math.floor(Math.max(0, m.pct) / 20)) sfx.meter(m.u); m.mesh.visible = true; m.mesh.material.opacity = .82 + m.seen * .18; const s = .7 + m.seen * .3 + (full ? .1 + over * .16 + (flash ? .04 : 0) : 0); m.mesh.scale.set(s, s, 1);
    if (pct === m.pct && !full && !m.wasFull) continue; m.pct = pct; m.wasFull = full; const x = m.c.getContext('2d'); x.clearRect(0, 0, 256, 84); x.fillStyle = '#1d0a33'; x.beginPath(); x.roundRect(4, 10, 248, 64, 32); x.fill();
    if (full) { x.fillStyle = flash ? '#ffffff' : '#ffb02e'; x.beginPath(); x.roundRect(12, 18, 232, 48, 24); x.fill(); x.fillStyle = '#7a1200'; x.font = "400 40px 'Lilita One',sans-serif"; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('BURST!', 128, 44); }
    else { x.fillStyle = '#4a2a78'; x.beginPath(); x.roundRect(12, 18, 232, 48, 24); x.fill(); if (pct > 1) { const gr = x.createLinearGradient(12, 0, 244, 0); gr.addColorStop(0, '#e8260e'); gr.addColorStop(.6, '#ff7a14'); gr.addColorStop(1, '#ffe05a'); x.fillStyle = gr; x.save(); x.beginPath(); x.roundRect(12, 18, 232, 48, 24); x.clip(); x.fillRect(12, 18, 232 * m.u, 48); x.fillStyle = '#ffffff50'; x.fillRect(12, 24, 232 * m.u, 8); x.restore(); }
      x.fillStyle = '#ff9a1f'; x.strokeStyle = '#1d0a33'; x.lineWidth = 6; x.beginPath(); x.moveTo(42, 20); x.bezierCurveTo(66, 46, 58, 64, 42, 64); x.bezierCurveTo(26, 64, 18, 46, 42, 20); x.stroke(); x.fill(); if (pct > 0) { x.font = "400 40px 'Lilita One',sans-serif"; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 8; x.lineJoin = 'round'; x.strokeText(pct + '%', 146, 45); x.fillStyle = '#fff'; x.fillText(pct + '%', 146, 45); } }
    m.tex.needsUpdate = true; }
}

/* ---------- game state ---------- */
const saved = JSON.parse(localStorage.getItem('lava_break') || '{"at":0,"best":{}}'), save = () => localStorage.setItem('lava_break', JSON.stringify(saved));
let S, n = cl(saved.at, 0, LEVELS.length - 1), state = 'play', slow = 1, slowT = 0, shake = 0, clock = 0, waitT = 0, popped = 0, show = 0, tilesDirty = true, dist = 30, zoom = 1, zoomTo = 1, tipT = 0, wreck = [], warm = null, count = null, tick = 0, midY = 7; const look = V(0, 0, 0), focus = V(0, 0, 0);
const at = i => [(i % S.W + .5) * TL, (Math.floor(i / S.W) + .5) * TL], chunk = (x, y, c, vx, vy, k = 4) => { for (let i = 0; i < k; i++) bit(x + rr(-.2, .2), y + rr(-.2, .2), rr(-.6, 1), c, vx + rr(-2.5, 2.5), vy + rr(-1, 3.5), rr(.12, .27)); };
const on = (k, a, b, c, d) => ({
  tile(i, t, vx, vy) { const [x, y] = at(i); tilesDirty = true; chunk(x, y, BASE[t], vx, vy, t === 'g' ? 6 : 4); if (R() < .6) puff(x, y, rr(.2, .4), pick(DUST), 1.4, .7); },
  burst(g) { if (g.kind === 'g') sfx.glass(); else { sfx.burst(); for (const i of g.tiles) { const [x, y] = at(i); for (let k = 0; k < 4; k++) puff(x, y, rr(.12, .34), pick(FIRE), 4.2, .45); } } shake = Math.max(shake, .7); buzz(35); },
  crackle(g) { sfx.crackle(); for (const i of g.tiles) if (R() < .7) { const [x, y] = at(i); bit(x + rr(-.2, .2), y, 1, BASE.c, rr(-.6, .6), rr(-.5, 1), .11); puff(x, y - .2, .12, pick(FIRE), .8, .5); } },
  land(q) { sfx.bomb(); shake = Math.max(shake, .4); buzz(20); for (let i = 0; i < 16; i++) puff(q.x, q.y, rr(.16, .42), pick(FIRE), 3.2, .32); for (let i = 0; i < 6; i++) puff(q.x, q.y, rr(.25, .5), pick(DUST), 1.8, .7); },
  boom(q) { sfx.boom(); shake = 1; buzz(60); for (let i = 0; i < 44; i++) puff(q.x, q.y, rr(.3, .8), pick(FIRE), 7, .45); for (let i = 0; i < 16; i++) puff(q.x, q.y, rr(.25, .5), pick(ASH), 4, .8, .5); for (let i = 0; i < 20; i++) spray(q.x, q.y, 7); },
  fuse(q) { sfx.fuse(); }, thud(q, h) { sfx.thud(cl(h / 9, .1, 1)); if (h > 4) { shake = Math.max(shake, .25); for (let i = 0; i < 6; i++) puff(q.x, q.y - q.r, .25, pick(DUST), 1.5, .5); } }, smash() { sfx.thud(1); shake = Math.max(shake, .35); buzz(20); },
  out(g) { popped++; sfx.monster(popped); hud(true); for (let i = 0; i < 10; i++) puff(g.x, g.y, rr(.12, .3), pick(FIRE), 2.6, .4, .6); for (let i = 0; i < 6; i++) spray(g.x, g.y, 4); },
  gone(g) { for (let i = 0; i < 7; i++) puff(g.x, g.y + .2, rr(.08, .2), pick(ASH), 1.4, .8, 1.1); if (GHOST.length < 24) GHOST.push({ x: g.x, y: g.y + .3, t: 0, ph: R() * 6 }); },
  last() { slowT = calm ? 0 : 1.2; const g = S.guys.filter(g => g.st === 'alive'); focus.set(0, 0, 0); for (const q of g) focus.add(_v.set(q.x, q.y, 0)); focus.multiplyScalar(1 / Math.max(1, g.length)); },
})[k]?.(a, b, c, d);
const spray = (x, y, v) => { if (PUFF.length < 260) { const a = rr(.3, 2.8), s = v * rr(.4, 1); PUFF.push({ x, y, z: rr(.9, 1.4), vx: Math.cos(a) * s, vy: Math.sin(a) * s, s: rr(.05, .11), c: pick(DROP), t: 0, d: rr(.5, .9), g: 13, drag: .3 }); } };      // drops of lava that fly in an arc

function start(i) {
  n = i; saved.at = i; save(); const L = LEVELS[i]; S = D.make(L, 1 + (R() * 1e6 | 0), on); state = 'play'; slow = 1; slowT = 0; shake = 0; waitT = 0; popped = 0; zoomTo = 1; tilesDirty = true; wreck = []; BIT.length = PUFF.length = GHOST.length = 0; warm = new Float32Array(S.W * S.H); count = new Uint8Array(S.W * S.H);
  setLava(); makeMeters(); back.scale.set(S.w, S.h - TL, 1); back.position.set(S.w / 2, (S.h - TL) / 2, -1); wallTex.repeat.set(S.w / 4, S.h / 4);
  cliff[0].scale.set(16, S.h + 6, 1); cliff[0].position.set(-8, S.h / 2 - 3.25, 0); cliff[1].scale.set(16, S.h + 6, 1); cliff[1].position.set(S.w + 8, S.h / 2 - 3.25, 0); cliff[2].scale.set(S.w, 14, 1); cliff[2].position.set(S.w / 2, -7, 0); sun.position.set(S.w / 2 - 4, S.h + 8, 15); sun.target.position.set(S.w / 2, S.h / 2, 0);
  $('mt').innerHTML = '<i></i>'.repeat(L.m); $('lv').innerHTML = `Level ${i + 1}<small>${L.name}</small>`; $('sheet').hidden = $('menu').hidden = true; $('foot').hidden = false; $('big').className = ''; tell(L.tip, 99); hud(); resize(); look.set(S.w / 2, midY, 0); zoom = 1;
}
function tell(s, d = 2) { $('tip').textContent = s; $('tip').classList.remove('off'); tipT = d; }
function hud(bump) { $('nn').textContent = S.left; [...$('mt').children].forEach((e, i) => e.classList.toggle('no', i >= S.bombs)); if (bump) { const e = $('nin'); e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); } }
function big(a, b, lose) { const e = $('big'); e.innerHTML = `${a}<small>${b}</small>`; e.className = 'go' + (lose ? ' lose' : ''); }
function sheet(...bs) { const e = $('sheet'); e.innerHTML = ''; bs.forEach(([t, f], i) => { const b = document.createElement('button'); b.className = 'btn' + (i ? ' alt' : ''); b.textContent = t; b.onclick = f; e.append(b); }); e.hidden = false; $('foot').hidden = true; }
const plural = (k, w) => `${k} ${w}${k === 1 ? '' : 's'}`;
function won() { state = 'won'; show = 1.8; sfx.win(); const u = S.used, old = saved.best[n]; if (!old || u < old) saved.best[n] = u; save(); big('All fried!', u === 1 ? 'With a single bomb!' : `With ${plural(u, 'bomb')}${old && u < old ? '. New best!' : ''}`);
  wreck = S.map.map((t, i) => 'bcg'.includes(t || '-') ? i : -1).filter(i => i >= 0).sort((a, b) => b - a + rr(-30, 30)); }                                     // then everything else comes down too
function lost() { state = 'lost'; show = 1.3; sfx.lose(); const l = S.guys.filter(g => g.st === 'alive'); focus.set(0, 0, 0); for (const g of l) focus.add(_v.set(g.x, g.y, 0)); focus.multiplyScalar(1 / Math.max(1, l.length)); zoomTo = l.length < 4 ? .55 : .85; if (l.length > 3) focus.lerp(_v.set(S.w / 2, midY, 0), .5); big(l.length < 4 ? 'So close!' : 'Out of bombs', `${plural(S.left, 'monster')} survived`, true); }

/* ---------- camera: the level fills the space between the top bar and the bombs ---------- */
const _v = V(0, 0, 0), _q = new T.Quaternion(), _m = new T.Matrix4(), _s = V(1, 1, 1), _e = new T.Euler(), _c = C3(0), UP = V(0, 1, 0);
function resize() { const w = stage.clientWidth, h = stage.clientHeight; rd.setPixelRatio(dpr); rd.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); if (!S) return; const t = Math.tan(cam.fov * Math.PI / 360), top = 60, low = 62; dist = Math.max((S.w / 2 - .12) / (t * cam.aspect), S.h / 2 / (t * (1 - (top + low) / h))) + 1; midY = S.h / 2 - (low - top) / 2 / h * dist * t * 2; }
function camera(dt) {
  const near = state === 'lost' || slowT > 0; zoom += ((state === 'lost' ? zoomTo : slowT > 0 ? .8 : 1) - zoom) * Math.min(1, dt * 3.2); _v.set(S.w / 2, midY, 0); if (near) _v.lerp(focus, state === 'lost' ? .9 : .4); look.lerp(_v, Math.min(1, dt * 3.2));
  const d = dist * zoom, k = calm ? 0 : shake * shake * .26; cam.position.set(look.x + rr(-k, k), look.y + d * .035 + rr(-k, k), d); cam.lookAt(look.x, look.y, 0); shake = Math.max(0, shake - dt * 1.9);
}

/* ---------- input ---------- */
const ray = new T.Raycaster(), hit = V(0, 0, 0), plane = new T.Plane(V(0, 0, 1), -1), C = $('c');
function tap(px, py) {                                                             // px, py: from the top left of the game picture
  if (state !== 'play' || !S.left || S.bombs < 1) return; const w = stage.clientWidth, h = stage.clientHeight; ray.setFromCamera({ x: px / w * 2 - 1, y: 1 - py / h * 2 }, cam); if (!ray.ray.intersectPlane(plane, hit)) return;
  const a = D.breakable(S, hit.x, hit.y); if (!a) { if (tipT < 2 || tipT > 9) { sfx.clang(); for (let i = 0; i < 4; i++) puff(hit.x, hit.y, .1, pick(DUST), 1.4, .35); if (S.used) tell('Hit blue bricks, cracks or glass', 1.4); } return; }
  D.throwAt(S, a.x, a.y, { from: [S.w / 2 + (px / w - .5) * 3, look.y - dist * .2, dist * .55], spin: rr(6, 12) }); sfx.throw(); hud(); if (tipT > 2) tipT = .5; if (S.bombs === 1) tell('Last bomb!', 1.6); else if (!S.bombs) tell('No bombs left. Let it flow!', 2.5);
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
  tilesDirty = false; const k = { v: 0 }; for (const t in tiles) k[t] = 0; const put = (t, x, y, q, z = 0, s = 1) => { _m.compose(_v.set(x, y, z), q || _q.identity(), _s.set(s, s, 1)); tiles[t].setMatrixAt(k[t], _m); tiles[t].setColorAt(k[t]++, _c); }, load = S.groups.map(g => g.kind === 'c' ? Math.min(1, g.load / g.need) : 0);
  S.map.forEach((t, i) => { if (!t) return; const [x, y] = at(i), v = noise(i), w = warm[i];
    if (t === '#' || t === '/' || t === '\\') { _c.copy(BASE['#']).multiplyScalar(.93 + v * .13).lerp(COAL, w * w * .8); if (t === '#') put('#', x, y); else put('/', x, y, t === '/' ? null : _q.setFromAxisAngle(UP, Math.PI)); if (t === '#' && i + S.W < S.map.length && !S.map[i + S.W]) { _c.copy(BASE.moss).multiplyScalar(.88 + v * .22).lerp(SOOT, w * .85); put('moss', x, y + h2); } }
    else { const g = S.group[i] >= 0 ? S.groups[S.group[i]] : null; _c.copy(BASE[t]).multiplyScalar(t === 'g' ? 1 : .94 + v * .12); if (t === 'b') _c.lerp(SOOT, w * .16); if (t !== 'c') { put(t, x, y); return; }
      const u = load[g.id], h = cl(u * .85 + g.dmg * .8 + w * u * .3, 0, 1.6), s = 1 + g.dmg * .05; _c.lerp(EMBER, cl(h * .55 - .08, 0, .8)); put('c', x, y, null, .03 + g.dmg * .12, s);
      if (h > .02) { _m.compose(_v.set(x, y, 1.045 + g.dmg * .12), _q.identity(), _s.set(s, s, 1)); veins.setMatrixAt(k.v, _m); const p = h * (.9 + Math.sin(clock * 5 + v * 6) * .1); veins.setColorAt(k.v++, _c.setRGB(Math.min(1.6, p * 1.7), Math.min(1.3, p * p * .75), p * p * p * .3)); } } });      // cracks light up red, then orange, then yellow
  for (const t in tiles) { tiles[t].count = k[t]; tiles[t].instanceMatrix.needsUpdate = true; if (tiles[t].instanceColor) tiles[t].instanceColor.needsUpdate = true; } done(veins, k.v, true);
}
const done = (m, i, col) => { m.count = i; m.instanceMatrix.needsUpdate = true; if (col && m.instanceColor) m.instanceColor.needsUpdate = true; };
function drawThings(dt) {
  let i = 0, k = 0; const c = [0, 0, 0], panic = S.fast > .1; for (const g of S.guys) { if (g.st === 'gone') continue; const cheer = state === 'lost' && g.st === 'alive', scared = g.st === 'alive' && !cheer && (g.hot > .02 || panic); let y = g.y + .02, sx = 1, sy = 1, ry = g.a + Math.sin(clock * .7 + g.ph) * .35, rz = 0; const zz = ((g.id * 37) % 5 - 2) * .12; _c.setRGB(1, 1, 1);
    if (g.st === 'dead') { const u = cl((S.t - g.t0) / D.CFG.BURN, 0, 1); y += Math.sin(Math.min(1, u * 1.6) * Math.PI) * .42; sy = 1 + Math.sin(u * 22) * .16 * (1 - u); sx = 1 / sy * (1 - u * .15); rz = Math.sin(u * 26) * .3; ry = u * 5; if (u < .16) _c.setRGB(3, 2, .8); else _c.setRGB(1.2, .35, .12).lerp(_k.setRGB(.045, .03, .05), Math.min(1, (u - .16) * 1.9)); if (R() < dt * 34) puff(g.x + rr(-.2, .2), y + rr(-.1, .3), rr(.1, .22), pick(u < .6 ? FIRE : ASH), .7, .4, 2); }      // a hop, a flash, then charcoal
    else if (cheer) { const h = Math.abs(Math.sin(clock * 7 + g.ph)); y += h * .3; sy = 1 + h * .1; rz = Math.sin(clock * 7 + g.ph) * .14; } else if (scared) { const h = Math.abs(Math.sin(clock * 12 + g.ph)); y += h * .13; ry = Math.sin(clock * 5 + g.ph) * .9; sy = 1 + h * .1; } else { sy = 1 + Math.sin(clock * 2.4 + g.ph) * .045; sx = 1 / sy; }
    _m.compose(_v.set(g.x, y - (1 - sy) * .36, zz), _q.setFromEuler(_e.set(0, ry, rz)), _s.set(sx * 1.08, sy * 1.08, sx * 1.08)); const m = beasts[g.kind]; m.setMatrixAt(c[g.kind], _m); m.setColorAt(c[g.kind]++, _c); if (cheer) { _m.compose(_v.set(g.x, g.y + 1.05 + Math.sin(clock * 6) * .12, 1), _q.setFromAxisAngle(UP, clock * 2), _s.set(1, 1, 1)); marks.setMatrixAt(k++, _m); } }
  beasts.forEach((m, j) => done(m, c[j], true)); done(marks, k);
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
    else { if (state === 'won' && wreck.length) for (let k = 0; k < 2 && wreck.length; k++) if (R() < real * 45) D.breakTile(S, wreck.pop(), rr(-2, 2), rr(0, 3)); if (show > 0 && (show -= real) <= 0) { if (state === 'won') { const more = n < LEVELS.length - 1; sheet([more ? 'Next level' : 'Play from the start', () => start(more ? n + 1 : 0)], ['Again', () => start(n)]); } else sheet(['Try again', () => start(n)]); } }
    heatTiles(dt); if (tilesDirty || ++tick % 3 === 0) drawTiles(); lavaFx(dt); drawThings(dt); drawMeters(real); camera(real); drawLava();
  }
  rd.render(sc, cam);
}
function frame(now) { requestAnimationFrame(frame); const ms = now - prev; prev = now; if (ms > 26 && ms < 200) { if (++slowFrames > 50 && dpr > 1) { dpr = Math.max(1, dpr - .35); resize(); slowFrames = 0; } } else if (slowFrames > 0) slowFrames -= .5; advance(Math.min(ms / 1000, .034)); }
start(n); document.fonts?.ready.then(() => METERS.forEach(m => { m.pct = -1; })); window.damBreak = { get S() { return S; }, get state() { return state; }, start, tap, advance, cam };
if (!/[?&]manual/.test(location.search)) requestAnimationFrame(t => { prev = t; frame(t); });
})();
