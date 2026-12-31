/* Fire Strike: scene, effects, input and game flow. The rules live in sim.js, the levels in levels.js. */
(function () {
'use strict';
const T = THREE, B = Burn, LEVELS = STRIKE_LEVELS, snd = BurnSound, sfx = snd.play, $ = i => document.getElementById(i);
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
{ const sky = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthWrite: false, depthTest: false, vertexShader: 'varying float y;void main(){y=uv.y;gl_Position=vec4(position.xy,1.,1.);}', fragmentShader: 'varying float y;void main(){vec3 c=mix(vec3(.045,.009,.13),vec3(.060,.0095,.148),smoothstep(0.,.45,y));c=mix(c,vec3(.024,.0075,.105),smoothstep(.55,1.,y));gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}' })); sky.frustumCulled = false; sky.renderOrder = -9; sc.add(sky);
  const g = new T.BufferGeometry(), p = []; for (let i = 0; i < 1700; i++) { const a = R() * 6.3, y = rr(-.8, .5), r = Math.sqrt(1 - y * y); p.push(Math.cos(a) * r * 180, y * 180, Math.sin(a) * r * 180); } g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); sc.add(new T.Points(g, new T.PointsMaterial({ color: 0xbfc4ff, size: 2, sizeAttenuation: false, fog: false, transparent: true, opacity: .55, depthWrite: false }))); }

// the ground is a picture that scorch marks are painted on
let isle = null, groundCtx = null, groundTex = null, groundDirty = 0; const PX = 512;
function makeIsle(land) {
  if (isle) { sc.remove(isle); isle.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); }); }
  const E = land.E, k = 7 / E; isle = new T.Group(); isle.E = E; groundTex = canvasTex(PX, PX, (x, w) => { groundCtx = x; x.fillStyle = '#2b807c'; x.fillRect(0, 0, w, w);
    for (let i = 0; i < 34; i++) { const px = R() * w, py = R() * w, r = rr(50, 120) * k, g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, i % 2 ? '#22706e33' : '#37998f40'); g.addColorStop(1, '#2b807c00'); x.fillStyle = g; x.fillRect(0, 0, w, w); }      // soft lighter and darker spots
    for (let i = 0; i < 26; i++) { x.fillStyle = '#9fe6dc55'; x.fillRect(R() * w, R() * w, rr(1.4, 2.6) * k, 1.4 * k); } });
  /* one flat piece of ground at height y. The picture lies on all of them from above, so marks end up on the right one */
  const plate = (loops, y, tint) => { const shapes = []; for (const { pts, hole } of loops) { const p = pts.map(([x, z]) => new T.Vector2(x, -z)); if (hole) shapes[shapes.length - 1].holes.push(new T.Path(p)); else shapes.push(new T.Shape(p)); }
  const g = new T.ShapeGeometry(shapes).rotateX(-Math.PI / 2).translate(0, y, 0), P = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < P.count; i++) uv.setXY(i, (P.getX(i) / E + 1) / 2, (1 - P.getZ(i) / E) / 2);
  const top = new T.Mesh(g, new T.MeshLambertMaterial({ map: groundTex, side: T.DoubleSide, color: C3(0xffffff).multiplyScalar(tint) })); top.receiveShadow = true; isle.add(top); if (y) { const low = new T.Mesh(g.clone().translate(0, -.22, 0), new T.MeshLambertMaterial({ colorWrite: false, depthWrite: false, side: T.DoubleSide })); low.castShadow = true; isle.add(low); } };      // a sheet just below throws the shadow, so the ground has none on itself
  plate(land.loops, 0, 1);
  /* the rim and the dark rock below it, set in the further down it goes */
  const step = (x, z, d, l) => { const o = {}; for (let i = 0; i < 6; i++) { const e = l.sd(x, z) + d; l.out(x, z, o); x -= o.x * e; z -= o.z * e; } return [x, z]; };
  const wall = (y0, in0, y1, in1, c, l = land) => { const pos = [], ix = []; for (const { pts } of l.loops) { const b = pos.length / 3, n = pts.length; for (const [x, z] of pts) { const a = in0 ? step(x, z, in0, l) : [x, z], c = in1 ? step(x, z, in1, l) : [x, z]; pos.push(a[0], y0, a[1], c[0], y1, c[1]); } for (let i = 0; i < n; i++) { const p = b + i * 2, q = b + (i + 1) % n * 2; ix.push(p, p + 1, q, q, p + 1, q + 1); } } const w = new T.BufferGeometry(); w.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); w.setIndex(ix); w.computeVertexNormals(); const m = new T.Mesh(w, new T.MeshLambertMaterial({ color: c, side: T.DoubleSide })); m.receiveShadow = l !== land; isle.add(m); };
  wall(0, 0, -.42, .08, 0x14504f); wall(-.42, .2, -4.02, 1.35, 0x1a0d47);
  for (const [i, l] of (land.steps || []).entries()) { plate(l.loops, l.y, 1.1 + i * .09); wall(l.y, 0, l.y - .3, .03, 0x185d5b, l); wall(l.y - .3, .09, -.02, .02, 0x25145c, l); }
  for (const q of land.ramps) {                                                  // a ramp: a slope of ground with sides
    const pos = [], uv = [], ix = [], side = [], jx = [], n = 10; for (let i = 0; i <= n; i++) { const t = q.end * i / n, y = q.y0 + (q.y1 - q.y0) * Math.min(1, t / q.len) + (t > q.len ? -.012 : .004); for (const e of [-1, 1]) { const x = q.x + q.ux * t - q.uz * q.w * e, z = q.z + q.uz * t + q.ux * q.w * e; pos.push(x, y, z); uv.push((x / E + 1) / 2, (1 - z / E) / 2); side.push(x, y, z, x, q.y0 - .03, z); } if (i < n) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); for (const e of [0, 2]) { const b = i * 4 + e; jx.push(b, b + 1, b + 4, b + 1, b + 5, b + 4); } } }
    const make = (P, I, U, m) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); if (U) g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const o = new T.Mesh(g, m); o.receiveShadow = true; isle.add(o); return o; }; make(pos, ix, uv, new T.MeshLambertMaterial({ map: groundTex, side: T.DoubleSide, color: C3(0xffffff).multiplyScalar(1.06) })); make(side, jx, null, new T.MeshLambertMaterial({ color: 0x185d5b, side: T.DoubleSide })); }
  sc.add(isle); const m = moon.shadow.camera, q = E + 2.5; m.left = -q; m.right = q; m.top = q + 1 + land.top; m.bottom = -q; m.updateProjectionMatrix();
}
function scorch(x, z, r, a = .5) { const s = PX / 2 / isle.E, px = PX / 2 + x * s, py = PX / 2 + z * s, g = groundCtx.createRadialGradient(px, py, 0, px, py, r * s); g.addColorStop(0, `rgba(22,14,26,${a})`); g.addColorStop(.6, `rgba(22,14,26,${a * .6})`); g.addColorStop(1, 'rgba(22,14,26,0)'); groundCtx.fillStyle = g; groundCtx.fillRect(0, 0, PX, PX); groundDirty = 1; }

/* ---------- instanced things: planks, people, flames, soft sprites ---------- */
const GRAIN = canvasTex(256, 64, (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); for (let i = 0; i < 11; i++) { const y = (i + rr(.2, .8)) * h / 11, k = rr(2, 5), a = R() * 6; x.strokeStyle = `rgba(0,0,0,${rr(.05, .16)})`; x.lineWidth = rr(1, 2.6); for (const o of [-h, 0, h]) { x.beginPath(); for (let u = 0; u <= w; u += 8) x.lineTo(u, y + o + Math.sin(u / w * 6.283 + a) * k); x.stroke(); } } }); GRAIN.wrapS = GRAIN.wrapT = T.RepeatWrapping; GRAIN.colorSpace = T.NoColorSpace;
const inst = (geo, mat, n, shadow) => { const m = new T.InstancedMesh(geo, mat, n); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.setColorAt(0, C3(0xffffff)); m.instanceColor.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.castShadow = m.receiveShadow = !!shadow; sc.add(m); return m; };
/* Every wooden or stone piece is one box or drum with soft edges. bev says how a corner moves inwards, so the edge stays equally round on long and short pieces.
   eat: how far a broken piece of wood has burned away.   ex: what it is made of and which lines are on it, see MADE, how much narrower the top is (below 0: both ways), edge size, a random number */
const MAXP = 2000, MAXR = 160, SOOT = [0, 1, 2, 3].map(() => new T.Vector4()), sootA = [0, 0, 0, 0], LOOK = { soot: { value: SOOT }, sootA: { value: sootA }, grain: { value: GRAIN }, time: { value: 0 } };
const VERT = `attribute vec3 bev;attribute vec4 ex;varying vec3 vP,vS,vW;varying vec2 vG;varying vec3 vE;attribute float eat;varying float vB;varying vec4 vL;
vec3 sizeOf(){return vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));}
vec3 shape(vec3 s){vec3 p=position;float k=1.-abs(ex.y)*(position.y+.5);p.x*=k;if(ex.y<0.||uv.x>-.5)p.z*=k;return p+bev*min(ex.z,.3*min(s.x,min(s.y,s.z)))/max(s,vec3(1e-4));}\n`;
const soft = (m, depth) => { m.onBeforeCompile = s => { Object.assign(s.uniforms, LOOK); s.vertexShader = VERT + s.vertexShader.replace('#include <beginnormal_vertex>', depth ? '#include <beginnormal_vertex>' : 'vec3 objectNormal=normal*sizeOf();').replace('#include <begin_vertex>', depth ? 'vec3 transformed=shape(sizeOf())*(eat>.6?0.:1.);' : `vB=eat;vL=vec4(normal,uv.x>-.5?1.:0.);vec3 sz=sizeOf(),transformed=shape(sz);vP=transformed;vS=sz;vE=vec3(ex.x,ex.w,abs(normal.y));vec3 q=transformed*sz;
vG=uv.x>-.5?vec2(q.y,uv.x*3.):sz.x>=sz.y&&sz.x>=sz.z?vec2(q.x,q.y+q.z):sz.y>=sz.z?vec2(q.y,q.x+q.z):vec2(q.z,q.x+q.y);vW=(instanceMatrix*vec4(transformed,1.)).xyz;`);
  if (!depth) s.fragmentShader = `uniform vec4 soot[4];uniform float sootA[4];uniform sampler2D grain;uniform float time;varying vec3 vP,vS,vW;varying vec2 vG;varying vec3 vE;varying float vB;varying vec4 vL;
#define GR(v,sz,wd) {float d=abs(fract((v)+.5)-.5)*(sz),fw=fwidth((v)*(sz));dk=(1.-smoothstep(wd*.45,wd+fw,d))*clamp(wd*2./max(fw,.001),0.,1.);float e=(fract((v)+.5)-.5)*(sz);lp=smoothstep(wd*.9,wd*1.5,-e)*(1.-smoothstep(wd*1.6,wd*3.+fw,-e))*clamp(wd*2./max(fw,.001),0.,1.);}
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}\n` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
float g=texture2D(grain,vec2(vG.x*.3+vE.y*7.,vG.y*.8+vE.y*3.)).r;vec3 q0=vP*vS;bool cap=abs(vL.y)>.7,dr=vL.w>.5;float ang=atan(q0.z,q0.x);vec2 f=cap?q0.xz:dr?vec2(ang*vS.x*.5,q0.y):abs(vL.z)>abs(vL.x)?q0.xy:q0.zy;vec2 fs=cap?vS.xz:dr?vec2(vS.x*3.1416,vS.y):abs(vL.z)>abs(vL.x)?vS.xy:vS.zy;float dk=0.,lp=0.,tone=0.;
if(vE.x>.5&&vE.x<1.5){float h=cap?.5:.25,w=cap?.95:.5,n=max(1.,floor(fs.y/h+.5)),y=(f.y/fs.y+.5)*n,ro=floor(clamp(y,0.,n-.01)),m=max(1.,floor(fs.x/w+.5)),x=(f.x/fs.x+.5)*m+.5*mod(ro,2.);GR(y,fs.y/n,.026)if(y<.12||y>n-.12)dk*=0.;float a=dk,b=lp;dk=lp=0.;GR(x,fs.x/m,.026)if(m<1.5&&mod(ro,2.)<.5)dk=0.;dk=max(a,dk);lp=max(b,lp);tone=h3(vec3(ro+vE.y*9.,floor(x),3.))-.5;}
else if(vE.x>1.5&&vE.x<2.5){float n=max(1.,floor(fs.y/(cap?.24:.19)+.5)),y=(f.y/fs.y+.5)*n;GR(y,fs.y/n,.02)if(y<.12||y>n-.12)dk=lp=0.;tone=h3(vec3(floor(y)+vE.y*9.,1.,3.))-.5;}
else if(vE.x>2.5&&vE.x<3.5){float n=max(1.,floor(vS.x/.25+.5)),x=(vP.x+.5)*n;if(abs(vL.x)<.7){GR(x,vS.x/n,.02)if(x<.12||x>n-.12)dk=lp=0.;tone=h3(vec3(floor(x)+vE.y*9.,1.,3.))-.5;}}
else if(vE.x>6.5&&vE.x<7.5){float n=20.,x=(ang/6.2832+.5)*n;if(!cap){GR(x,length(q0.xz)*6.2832/n,.018)tone=h3(vec3(floor(x),1.,3.))-.5;}}
if(vE.x<3.5||vE.x>6.5&&vE.x<8.5){diffuseColor.rgb*=mix(1.,g,vE.x>.5&&vE.x<1.5?.12:.42)*(1.+tone*.13)*(1.-.46*dk)*(1.+.16*lp);diffuseColor.rgb*=.93+.09*smoothstep(-.5,.5,vP.y);}
else if(vE.x>5.5){float s=sin((q0.x+q0.y*.7+q0.z)*3.2+vE.y*6.);diffuseColor.rgb*=.88+.1*g;diffuseColor.rgb+=vec3(.13,.17,.22)*smoothstep(.72,.98,s);if(!cap&&fs.x>.6){vec2 e=abs(abs(f)-fs*.5+.09);float d=length(e);diffuseColor.rgb*=1.-.35*(1.-smoothstep(.028,.04,d));diffuseColor.rgb+=.16*(1.-smoothstep(.012,.026,d));}}
else if(vE.x>4.5){if(cap){float l=length(vP.xz)*2.,w=sin(q0.x*7.+time*1.3+sin(q0.z*5.+time)*1.2)*sin(q0.z*8.-time*1.1);diffuseColor.rgb=mix(vec3(.02,.42,.98),vec3(.10,.68,1.),smoothstep(-.5,.7,w)*.7+.3*(1.-l));diffuseColor.rgb+=vec3(.35,.4,.3)*smoothstep(.80,.93,w)*.8;diffuseColor.rgb*=1.-.35*smoothstep(.86,1.,l);}else{float t=fract(ang*.955+q0.y*.35+.2);diffuseColor.rgb*=.82+.3*(vP.y+.5);diffuseColor.rgb+=vec3(.16,.22,.2)*smoothstep(.30,.33,t)*(1.-smoothstep(.55,.58,t))*smoothstep(-.42,-.2,vP.y);}}
else{float s=sin((q0.x+q0.y*1.7+q0.z)*6.+vE.y*20.);diffuseColor.rgb*=.9+.14*smoothstep(.1,.9,s);diffuseColor.rgb+=vec3(.12,.12,.10)*smoothstep(.55,.62,s);if(cap)diffuseColor.rgb+=.06;}
for(int i=0;i<4;i++){if(sootA[i]<=0.)continue;vec3 r=(vW-soot[i].xyz)/soot[i].w;float l=length(r);if(l>1.3)continue;vec3 u=r/max(l,.01);float e=.78+.12*sin(u.x*9.+soot[i].w*50.)*sin(u.y*8.+2.)+.1*sin(u.y*15.+u.x*11.+u.z*7.);float k=1.-smoothstep(e*.45,e*1.15,l);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.012,.01,.016),k*sootA[i]);}
vec3 burnE=vec3(0.);if(vB>.001){float x=smoothstep(.12,1.,vB)*1.04;vec3 q=vP*vS+vE.y*31.;float n=n3(q*5.),nf=n3(q*13.),mx=max(vS.x,max(vS.y,vS.z)),lc=vS.x>=mx?vP.x:vS.z>=mx?vP.z:vP.y,d=(1.-abs(lc)*2.)*.72+n*.28-x;
diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.030,.022,.040),vec3(.085,.07,.10),nf*nf),max(.55*smoothstep(0.,.35,vB),smoothstep(.34,0.,d)*step(.0001,x)));
if(x>.001){if(d<0.)discard;burnE+=vec3(1.,.62,.10)*(1.-smoothstep(0.,.035,d))*1.7+vec3(1.,.20,.015)*(1.-smoothstep(.02,.13,d))*1.05;}
float cr=1.-smoothstep(0.,.075,abs(n3(q*4.2+7.)-.5));burnE+=vec3(1.,.27,.03)*smoothstep(0.,.12,vB)*(1.-.5*vB)*(cr*1.15+.12);if(!gl_FrontFacing){diffuseColor.rgb=vec3(.02,.014,.03);burnE+=vec3(.44,.07,.01);}}`).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*(vE.x>3.5&&vE.x<5.5?.42:.1)+burnE;'); }; m.customProgramCacheKey = () => 'soft' + !!depth; return m; };
function softBox() {                                                             // 6 faces, 12 edge strips, 8 corners: 44 triangles
  const p = [], n = [], b = [], ix = [], id = {}, S3 = [-1, 1]; for (let a = 0; a < 3; a++) for (const s of S3) for (const u of S3) for (const v of S3) { const c = [0, 0, 0], m = [0, 0, 0]; c[a] = s; c[(a + 1) % 3] = u; c[(a + 2) % 3] = v; m[a] = s; id[a + ':' + c] = p.length / 3; p.push(...c.map(x => x / 2)); n.push(...m); b.push(...c.map((x, i) => m[i] - x)); }
  const at = (a, c) => id[a + ':' + c], tri = (i, j, k) => { const P = q => V(p[q * 3] * 2 + b[q * 3] * .3, p[q * 3 + 1] * 2 + b[q * 3 + 1] * .3, p[q * 3 + 2] * 2 + b[q * 3 + 2] * .3), A = P(i), N = P(j).sub(A).cross(P(k).sub(A)); N.dot(A) > 0 ? ix.push(i, j, k) : ix.push(i, k, j); }, quad = (i, j, k, l) => { tri(i, j, k); tri(j, l, k); };
  for (let a = 0; a < 3; a++) { const mk = (x, y, z) => { const c = [0, 0, 0]; c[a] = x; c[(a + 1) % 3] = y; c[(a + 2) % 3] = z; return c; }; for (const s of S3) { quad(at(a, mk(s, -1, -1)), at(a, mk(s, 1, -1)), at(a, mk(s, -1, 1)), at(a, mk(s, 1, 1))); for (const u of S3) quad(at(a, mk(s, u, -1)), at((a + 1) % 3, mk(s, u, -1)), at(a, mk(s, u, 1)), at((a + 1) % 3, mk(s, u, 1))); } }
  for (const x of S3) for (const y of S3) for (const z of S3) tri(at(0, [x, y, z]), at(1, [x, y, z]), at(2, [x, y, z])); return pack(p, n, b, Array(p.length / 3 * 2).fill(-1), ix);
}
function softDrum(k = 26) { const p = [], n = [], b = [], t = [], ix = []; for (let i = 0; i <= k; i++) { const a = i / k * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); for (const y of [-1, 1]) { p.push(c / 2, y / 2, s / 2, c / 2, y / 2, s / 2); n.push(0, y, 0, c, 0, s); b.push(-c, 0, -s, 0, -y, 0); t.push(i / k, 0, i / k, 0); } } const m = p.length / 3; p.push(0, -.5, 0, 0, .5, 0); n.push(0, -1, 0, 0, 1, 0); b.push(0, 0, 0, 0, 0, 0); t.push(0, 0, 0, 0);
  for (let i = 0; i < k; i++) { const o = i * 4, q = o + 4; ix.push(m, o, q, m + 1, q + 2, o + 2, o, o + 1, q, q, o + 1, q + 1, o + 1, o + 3, q + 1, q + 1, o + 3, q + 3, o + 3, o + 2, q + 3, q + 3, o + 2, q + 2); } return pack(p, n, b, t, ix); }
function pack(p, n, b, t, ix) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('bev', new T.Float32BufferAttribute(b, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(t, 2)); g.setIndex(ix); return g; }
const softMat = soft(new T.MeshPhongMaterial({ color: 0xffffff, shininess: 26, specular: 0x26262c, side: T.DoubleSide, shadowSide: T.FrontSide })), softDepth = soft(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }), true);
const [planks, drums] = [[softBox(), MAXP], [softDrum(), MAXR]].map(([g, n]) => { g.setAttribute('ex', new T.InstancedBufferAttribute(new Float32Array(n * 4), 4)); g.setAttribute('eat', new T.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(T.DynamicDrawUsage)); const m = inst(g, softMat, n, true); m.customDepthMaterial = softDepth; return m; });
const dim = inst(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ color: 0xffffff, side: T.BackSide }), 80); dim.castShadow = dim.receiveShadow = false;      // the dark inside of rooms: only the far walls are drawn
function merge(parts) {                                                         // [geometry, colour] to one geometry with colours in it
  const pos = [], nor = [], col = []; for (const [g0, c] of parts) { const g = g0.index ? g0.toNonIndexed() : g0, k = C3(c); pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) col.push(k.r, k.g, k.b); }
  const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); o.setAttribute('color', new T.Float32BufferAttribute(col, 3)); return o;
}
const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1, d = 12) => new T.SphereGeometry(r, d, d * .75 | 0).scale(sx, sy, sz).translate(x, y, z);
const lathe = (l, k = 20) => new T.LatheGeometry(l.map(([x, y]) => new T.Vector2(x, y)), k);
const LOOKS = StrikeSoldiers({ T, V, merge, lathe }), cloth = c => { const m = new T.MeshPhongMaterial({ vertexColors: true, shininess: 38, specular: 0x3c3c44, ...c }); m.onBeforeCompile = q => { q.fragmentShader = q.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*.34;'); }; return m; };      // a little light of their own, so they stand out at night
const men = Object.fromEntries(Object.entries(LOOKS.kinds).map(([k, g]) => [k, inst(g, cloth(), 40, true)])), chutes = inst(LOOKS.canopy, cloth({ side: T.DoubleSide }), 12, true), cords = inst(LOOKS.lines, cloth(), 12), gear = inst(LOOKS.shield, cloth(), 12, true), GEAR = [];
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
  tnt: merge([[lathe([[0, 0], [.27, 0], [.315, .03], [.385, .2], [.41, .4], [.385, .6], [.335, .73], [.28, .79], [.235, .8], [.21, .765], [0, .76]], 26), 0xe52a26], [lathe([[.3895, .215], [.402, .235], [.417, .4], [.402, .565], [.3895, .585]], 26), 0xf6d9d2], [new T.TubeGeometry(new T.CatmullRomCurve3([V(0, .74, 0), V(.005, .9, 0), V(.06, 1.02, .01), V(.17, 1.07, .02)]), 12, .036, 8), 0x3f3a44], [new T.SphereGeometry(.05, 10, 8).translate(.18, 1.07, .02), 0xff7a1a],
    ...[[-.2, .475, .19, .05, 0], [-.2, .375, .055, .17, 0], [-.06, .4, .05, .22, 0], [.06, .4, .05, .22, 0], [0, .4, .052, .235, .5], [.2, .475, .19, .05, 0], [.2, .375, .055, .17, 0]].map(([x, y, w, h, a]) => [new T.BoxGeometry(w, h, .03).rotateZ(a).rotateY(x * 2.4).translate(x * .92, y, .008 + Math.sqrt(.41 ** 2 - (x * .92) ** 2)), 0x3a1a1c])]),
  gas: merge([[new T.CapsuleGeometry(.16, .42, 4, 12).scale(1.9, 1, 1.15).translate(0, .4, 0), 0x7fd61f], [new T.BoxGeometry(.5, .5, .4).translate(0, .4, 0), 0x7fd61f], [new T.TorusGeometry(.12, .035, 8, 14, Math.PI).translate(-.06, .74, 0), 0x3f8f12], [new T.CylinderGeometry(.06, .07, .16, 10).rotateZ(-.6).translate(.24, .78, 0), 0x2a2240], [new T.CylinderGeometry(.055, .055, .07, 10).rotateZ(-.6).translate(.295, .86, 0), 0xffc21f], [new T.CircleGeometry(.17, 24).translate(0, .4, .206), 0x2a2240], [new T.CircleGeometry(.1, 20).scale(1, 1.1, 1).translate(0, .365, .214), 0xff8a1f], [new T.ConeGeometry(.085, .2, 12).scale(1, 1, .1).translate(.01, .49, .214), 0xff8a1f], [new T.CircleGeometry(.05, 14).translate(0, .345, .226), 0xffe27a]]),
  drum: merge([[lathe([[0, 0], [.5, 0], [.55, .05], [.56, .32], [.5, .4], [.3, .43], [.28, .5], [.16, .52], [.13, .47], [0, .47]], 28), 0xf08a24], [new T.CylinderGeometry(.575, .575, .09, 28).translate(0, .11, 0), 0xb35a14], [new T.CylinderGeometry(.575, .575, .06, 28).translate(0, .28, 0), 0xffa838]]),
  tree: merge([[new T.CylinderGeometry(.13, .17, .5, 12).translate(0, .25, 0), 0x5a3340], ...[[.82, .42, .95], [.68, .98, .85], [.53, 1.5, .75], [.37, 1.98, .72]].map(([r, y, h], i) => [lathe([[0, y + .04], [r * .9, y], [r, y + .05], [r * .93, y + .13], [r * .22, y + h * .95], [0, y + h]], 22), [0x128a80, 0x189488, 0x1f9f92, 0x28ab9c][i]])]),
};
/* Carpets of dry golden grass. Two tufts of broad bent blades for each point, tall in the middle of a carpet and low at its edge, the ground under them is dark gold with a firm edge, because a soft edge over the teal ground looks green.
   Burnt, the ground is brown with grey ash and only short dark stalks are left, which glow for a moment */
function tuft(n, seed) {
  const pos = [], nor = [], col = [], f = i => { const v = Math.sin(i * 91.7 + seed * 37.3) * 4375.85; return v - Math.floor(v); };
  for (let i = 0; i < n; i++) { const a = i * 2.4 + f(i) * .8, d = .05 + f(i + 20) * .2, h = .2 + f(i + 40) * .17, w = .06 + f(i + 60) * .022, lean = .1 + f(i + 80) * .26, t = a + (f(i + 100) - .5) * 1.6, sx = Math.cos(t), sz = -Math.sin(t), tint = .9 + f(i + 120) * .2, L = [];
    for (const [v, k] of [[0, .8], [.4, 1], [.75, .66], [1, .08]]) { const o = d + lean * v * v, x = Math.sin(a) * o, z = Math.cos(a) * o, y = h * v * (1 - lean * v * .5), c = (.62 + .5 * v) * tint; L.push([[x - sx * w * k, y, z - sz * w * k], [x + sx * w * k, y, z + sz * w * k], c]); }
    for (let j = 0; j < 3; j++) { const [p, q, c] = L[j], [u, v, e] = L[j + 1]; for (const [m, k] of [[p, c], [q, c], [u, e], [q, c], [v, e], [u, e]]) { pos.push(...m); nor.push(Math.sin(a) * .25, .95, Math.cos(a) * .25 + .1); col.push(k, k, k * .92); } } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); return g;
}
const GRASSN = 420, bladeMat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }); bladeMat.onBeforeCompile = q => { q.fragmentShader = q.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;'); };      // both sides of a blade get the same light
const blades = [tuft(6, 1), tuft(6, 2)].map(g => inst(g, bladeMat, GRASSN)); for (const m of blades) m.receiveShadow = true;
const BLOB = canvasTex(128, 128, (x, w) => { x.fillStyle = '#000'; x.fillRect(0, 0, w, w); for (let i = 0; i < 46; i++) { const a = R() * 6.3, d = Math.sqrt(R()) * w * .25, r = w * rr(.12, .25), px = w / 2 + Math.cos(a) * d, py = w / 2 + Math.sin(a) * d, g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(255,255,255,.3)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); } }); BLOB.colorSpace = T.NoColorSpace;
const sod = inst(new T.PlaneGeometry(1.12, 1.12).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ alphaMap: BLOB, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), GRASSN); sod.material.onBeforeCompile = q => { q.fragmentShader = q.fragmentShader.replace('#include <alphamap_fragment>', '#include <alphamap_fragment>\ndiffuseColor.a=mix(diffuseColor.a,smoothstep(.5,.62,diffuseColor.a),smoothstep(.05,.2,vColor.r-vColor.g));'); }; sod.receiveShadow = true; sod.renderOrder = 0;
const LUSH = [0xf2ab1e, 0xffc136, 0xe8980f, 0xf9b62c, 0xdb8812].map(C3), SOD = [0xc47a10, 0xb86f0e].map(C3), SOIL = [0x34402f, 0x3f4a3a, 0x5d6a5c].map(C3), STALK = [0x141a16, 0x1f2620, 0x4d554c].map(C3), EMBER = C3(0xff7a1a), DAMPG = C3(0x7a4a1c);
function drawGrass(dt) {
  let i = 0; for (const g of S.grass) { if (i >= GRASSN) break; const a = g.lit ? Math.max(0, S.t - g.lit) : 0, u = Math.min(1, a / 1.5), wet = !g.lit && g.wet > S.t, w = Math.sin(clock * 1.5 + g.x * .8 + g.z * .5) * .09 + Math.sin(clock * 3.1 + g.x * 2.3) * .03, h2 = g.h * 7 % 1, tall = (.55 + .6 * g.edge) * (.8 + g.h * .5), glowing = g.gone ? Math.max(0, 1 - (a - 1.7) / 2.6) * (.55 + .45 * Math.sin(clock * 7 + g.h * 40)) : 0;
    for (let j = 0; j < 2; j++) { const e = j ? h2 : g.h, x = g.x + (e - .5) * .34, z = g.z + ((e * 13 % 1) - .5) * .34, left = e < .3 ? .2 : .3 + e * .3, k = 1 - u * (1 - left);      // some burn down to the ground
      _m.compose(_v.set(x, S.land.h(x, z), z), _q.setFromAxisAngle(_s.set(.5, 0, .85), w * (1 - u)).multiply(_q2.setFromAxisAngle(UP, e * 6.3)), _s.set(1.15 - u * .35, tall * k * (j ? .85 : 1), 1.15 - u * .35)); blades[j].setMatrixAt(i, _m);
      _c.copy(LUSH[(g.id * 3 + j * 2 + (e * 9 | 0)) % 5]); if (wet) _c.lerp(DAMPG, .55); if (a) _c.lerp(EMBER, Math.min(1, a * 4)).lerp(STALK[e * 3 | 0], u * u); if (glowing > .02 && e > .5) _c.lerp(EMBER, glowing * .7); blades[j].setColorAt(i, _c); }
    _q.setFromAxisAngle(UP, g.h * 6.3); const up = S.land.ramps.length && S.land.on(g.x, g.z); if (up && up.y === g.y) _q.premultiply(_q2.setFromAxisAngle(_s.set(-up.r.uz, 0, up.r.ux), Math.atan2(up.r.y1 - up.r.y0, up.r.len)));
    _m.compose(_v.set(g.x, g.y + .012 + g.h * .01, g.z), _q, _s.setScalar((.8 + .3 * g.edge) * (1 - u * (.1 + .14 * h2)))); sod.setMatrixAt(i, _m); _c.copy(SOD[g.id % 2]); if (wet) _c.lerp(DAMPG, .5); _c.lerp(SOIL[h2 * 3 | 0], u); sod.setColorAt(i++, _c);
    if (a > 0 && !g.gone && a < 1.6) { if (g.id % 3 === 0) hot.push([g.x, g.y + .4, g.z, .4]); for (let q = dt * (a < .9 ? 17 : 8); q > R(); q--) flame(g.x + rr(-.22, .22), g.y + .12, g.z + rr(-.22, .22), rr(.17, .33) * (a < 1 ? 1 : .7), 1.7); if (R() < dt * .5) smoke(g.x, g.y + .7, g.z, rr(.4, .8), SMOG, .22, 2, 1.8); }
    else if (g.gone && a < 4.5 && R() < dt * .35) { smoke(g.x, g.y + .2, g.z, rr(.25, .5), [.4, .38, .42], .2, 1.1, 1.8, .2); } }
  for (const m of [...blades, sod]) { m.count = i; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; }
}
let propM = [];
/* Scraps of cloth that flutter down */
const SHRED = [], SCRAP = [0xe22c3a, 0xc61e2e, 0xff961a].map(C3), SILK = [0xff7a2a, 0xfff3e0].map(C3), shreds = inst(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ side: T.DoubleSide }), 120);
const drumsF = inst(propG.drum, new T.MeshLambertMaterial({ vertexColors: true }), 8, true), sticks = inst(merge([[new T.CylinderGeometry(.075, .075, .36, 12), 0xffffff], [new T.CylinderGeometry(.079, .079, .07, 12).translate(0, .06, 0), 0xf4f0ff], [new T.ConeGeometry(.105, .2, 12).translate(0, .28, 0), 0xffffff], [new T.CylinderGeometry(.045, .06, .05, 8).translate(0, -.2, 0), 0x3a3350]]), new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x555555, emissiveIntensity: .35 }), 130, true);
const ROCKET = [0xff3f7f, 0x2fd0ff, 0xffd02a, 0x4be36b, 0xa864ff, 0xff8a2a].map(C3);

/* ---------- game state ---------- */
const PAL = { wallB: 0xc8864c, logB: 0xd69a60, beamB: 0xd0925a, floor: 0xc4834a, wallA: 0xf08a24, logA: 0xffa838, beamA: 0xf79c2c, stone: 0xa7a2c6, slab: 0xb3aecf, steel: 0x7f9fd2, iron: 0x5469ad, ice: 0x8fe6f4, water: 0x1a8bff, tub: 0xd8761c, tubD: 0xc0640f }, ROOFS = { red: 0xe8453a, terra: 0xcc6656, brown: 0xc47d46, plum: 0x7a4be0, teal: 0x1b9fb8, slate: 0xaaa6c8, A: 0xe8571f };
/* What a colour is made of and its lines: 0 plain wood, 1 bricks, 2 boards one above the other, 3 boards side by side, 7 boards that meet in a point, 8 plain stone, 4 ice, 5 water, 6 steel */
const COL = {}, CHAR = C3(0x1a1218), MADE = { wallB: 2, logB: 2, wallA: 2, logA: 2, stone: 1, slab: 8, steel: 6, iron: 6, ice: 4, water: 5 }; for (const k in PAL) COL[k] = C3(PAL[k]); for (const k in ROOFS) for (const [e, m, l] of [['', 0, 1], ['P', 3, 1], ['R', 0, 1.12], ['F', 2, 1], ['H', 2, 1], ['C', 7, 1]]) { COL[(k === 'A' ? 'roofA' : k) + e] = C3(ROOFS[k]).multiplyScalar(l); MADE[(k === 'A' ? 'roofA' : k) + e] = m; } COL.dark = COL.beamB;
const SAVE = 'fire_strike_full', saved = JSON.parse(localStorage.getItem(SAVE) || '{"at":0,"best":{}}'), save = () => localStorage.setItem(SAVE, JSON.stringify(saved));
let stone = [], S, n = cl(saved.at, 0, LEVELS.length - 1), state = 'play', slow = 1, slowT = 0, shake = 0, clock = 0, waitT = 0, zoom = 1, look = V(0, 0, 0), focus = V(), popped = 0, dist = 30, show = 0, zoomIn = 1;
const on = (k, a, b, c) => ({
  light(c2, p) { sfx.light(); for (let i = 0; i < 3; i++) flame(p.x, c2.y0 + rr(.1, .7), p.z, .3); for (let i = 0; i < 4; i++) spark(p.x, c2.y0 + .5, p.z, 3, HOT); },
  land(q) { const st = q.cell && q.cell.k.burn === 0; for (let i = 0; i < 9; i++) SHRED.push({ x: q.x, y: q.y, z: q.z, vx: rr(-3, 3), vy: rr(1, 4.5), vz: rr(-3, 3), a: R() * 6, w: rr(-9, 9), s: rr(.1, .2), c: SCRAP[i % 3], t: .8 });      // the rock bursts into scraps of cloth
    for (let i = 0; i < 9; i++) spark(q.x, q.y, q.z, 4.5, HOT); for (let i = 0; i < (st ? 1 : 5); i++) flame(q.x + rr(-.2, .2), q.y, q.z + rr(-.2, .2), .3); if (q.y - S.land.h(q.x, q.z) < .5 && !st) scorch(q.x, q.z, 1.1, .4); buzz(8); },
  fizz(q) { sfx.ash(); sooty(q); tell(q.cell.k.metal ? 'Steel does not burn' : 'Concrete does not burn'); },
  post(c2, p) { for (let i = 0; i < 6; i++) spark(p.x, c2.y0 + c2.hy, p.z, 3.5, HOT); },
  crack(c2, up) { sfx.crack(); if (up > 1) shake = Math.max(shake, .1); for (let i = 0; i < 8; i++) smoke(c2.pos.x + rr(-1, 1) * c2.hx, c2.y0, c2.pos.z + rr(-1, 1) * c2.hz, .7, DUST, .3); },
  slam(q, u) { sfx.crash(.5 * u); shake = Math.max(shake, .35 * u); buzz(18); for (let i = 0; i < 12; i++) smoke(q.x + rr(-1, 1), q.y + rr(0, .4), q.z + rr(-1, 1), .8, DUST, .4, .8, 1.2, 2); for (let i = 0; i < 8; i++) spark(q.x, q.y + .2, q.z, 5, HOT); },
  hit(e) { shake = Math.max(shake, .4); sfx.crash(.7); for (let i = 0; i < 14; i++) { spark(e.pos.x, e.pos.y, e.pos.z, 7, HOT); smoke(e.pos.x + rr(-1, 1) * e.hx, e.pos.y + rr(-.7, .7), e.pos.z + rr(-1, 1) * e.hz, .9, DUST, .4); } buzz(20); },
  crash(p, sp, hot, big = 1) { const u = cl(sp / 13 * (.6 + big * .3), .2, 1); shake = Math.max(shake, .15 + u * .45); sfx.crash(u); scorch(p.x, p.z, 1 + big * .8, hot ? .5 : .2); buzz(15 + u * 25 | 0);
    for (let i = 0; i < 9 + u * 11; i++) smoke(p.x + rr(-1, 1) * big, S.land.h(p.x, p.z) + rr(.1, .8), p.z + rr(-1, 1) * big, rr(.9, 1.8), DUST, .42, 1, 1.5, 2.8); if (hot) for (let i = 0; i < 16; i++) spark(p.x, S.land.h(p.x, p.z) + .5, p.z, 5 + u * 6, HOT); },
  boom(p) { shake = 1; sfx.boom(); buzz(60); flash.push({ x: p.x, y: p.y, z: p.z, t: 0 }); scorch(p.x, p.z, 3, .75); for (let i = 0; i < 34; i++) { const a = R() * 6.3, d = R() * 1.2; flame(p.x + Math.cos(a) * d, p.y + rr(-.2, 1.2), p.z + Math.sin(a) * d, rr(.5, 1), 3.4); } for (let i = 0; i < 46; i++) spark(p.x, p.y, p.z, 13, HOT, .17, 1.1); for (let i = 0; i < 16; i++) smoke(p.x + rr(-1, 1), p.y + rr(0, 1), p.z + rr(-1, 1), rr(1.6, 2.6), SMOG, .55, 2.4, 2, 2); },
  drip(c2, k) { if (k > .1) { sfx.drip(); for (let i = 0; i < 7; i++) smoke(c2.pos.x + rr(-.3, .3), c2.pos.y + rr(-.5, .5), c2.pos.z + rr(-.3, .3), rr(.35, .6), STEAM, .55, 1.6, .9, .5); } if (R() < k * 9) for (let i = 0; i < 3; i++) spark(c2.pos.x + rr(-.3, .3), c2.pos.y + rr(-1, .6) * c2.hy, c2.pos.z + rr(-.3, .3), 1.2, WATER, .13, .5, 11); },
  melted(c2) { sfx.shatter(); for (let i = 0; i < 26; i++) spark(c2.pos.x, c2.pos.y, c2.pos.z, 6, WATER, .16, .8, 11); for (let i = 0; i < 8; i++) smoke(c2.pos.x, c2.pos.y, c2.pos.z, .7, STEAM, .5, 1.4, 1, 1.2); },
  steam(p) { for (let i = 0; i < 9; i++) smoke(p.x + rr(-.8, .8), p.y + rr(-.5, .5), p.z + rr(-.8, .8), rr(.8, 1.4), STEAM, .5, 2.2, 1.6, .8); },
  splash(p, c2) { sfx.splash(); shake = Math.max(shake, .4); buzz(25); spill(p, c2); if (state === 'play' && p.y > -.5) tell('The water put the fire out', 1.8); },
  gush(p) { shake = Math.max(shake, .7); sfx.gush(); buzz(45); flash.push({ x: p.x, y: p.y + .6, z: p.z, t: 0, s: 1.1 }); if (p.y < 2) scorch(p.x, p.z, B.CFG.GAS * .8, .6); for (let i = 0; i < 60; i++) { const a = R() * 6.3; flame(p.x + Math.cos(a) * .4, p.y + rr(0, .5), p.z + Math.sin(a) * .4, rr(.45, .8), 1.2); const f = FL[FL.length - 1]; f.vx = Math.cos(a) * rr(4, 8); f.vz = Math.sin(a) * rr(4, 8); f.d = rr(.4, .65); } for (let i = 0; i < 40; i++) { flame(p.x + rr(-.5, .5), p.y + rr(0, .8), p.z + rr(-.5, .5), rr(.6, 1.15), rr(7, 12)); FL[FL.length - 1].d = rr(.45, .8); } for (let i = 0; i < 30; i++) spark(p.x, p.y, p.z, 9, HOT, .15, 1); for (let i = 0; i < 12; i++) smoke(p.x + rr(-1.4, 1.4), p.y + rr(.5, 3), p.z + rr(-1.4, 1.4), rr(1.4, 2.4), SMOG, .5, 2.6, 2, 2); },
  shield(g) { sfx.clank(); buzz(20); shake = Math.max(shake, .2); GEAR.push({ x: g.pos.x, y: g.pos.y + .5, z: g.pos.z + .3, vx: rr(-2.5, 2.5), vy: rr(4, 6), vz: rr(1.5, 3.5), a: 0, w: rr(6, 11), t: 0 }); for (let i = 0; i < 12; i++) spark(g.pos.x, g.pos.y + .5, g.pos.z + .3, 5, [3, 2.2, .7], .12, .5, 6); if (state === 'play' && !saved.gold) { saved.gold = 1; tell('His shield is gone. Hit him again!', 2.6); } },
  stand(g) { for (let i = 0; i < 6; i++) smoke(g.pos.x + rr(-.3, .3), g.pos.y + .15, g.pos.z + rr(-.3, .3), .5, DUST, .5, .6, .6, 1); },
  gone(k) { if (!k.on) for (const e of k.h.length() > .8 ? [-.5, .5] : [0]) { tipOf(k, e, _v); sootMark(_v.x, _v.z, rr(1, 1.45), .075); } },
  fuse(w) { sfx.fuse(); }, whoosh() { sfx.whoosh(); },
  rocket(p, i, w) { sfx.whoosh(); buzz(6); shake = Math.max(shake, .1); const d = B.SLOTS[i]; for (let k = 0; k < 5; k++) smoke(p.x - d.dx * .2, p.y - .1, p.z - d.dz * .2, rr(.35, .6), DUST, .5, .7, .8, .6); for (let k = 0; k < 9; k++) spark(p.x, p.y, p.z, 4, HOT, .12, .4, 4); },
  burst(r) {                                                                     // a round star with a second colour inside. The ones in the sky are bigger and hang longer
    sfx.pop(); const c2 = RAIN[r.hue % RAIN.length], c3 = RAIN[(r.hue + 2) % RAIN.length], big = r.sky ? r.big || 1 : 0, N = big ? 40 * big | 0 : 26, v = big ? 6.2 * big : 5; shake = Math.max(shake, big ? .06 : .18); flash.push({ x: r.b.x, y: r.b.y, z: r.b.z, t: 0, c: c2, s: big ? .75 : .6 });
    for (let i = 0; i < N; i++) { if (SP.length > 640) break; const y = 1 - (i + .5) / N * 2, a = i * 2.4, k = Math.sqrt(1 - y * y), u = v * (i % 3 ? 1 : .52) * rr(.92, 1.06); SP.push({ x: r.b.x, y: r.b.y, z: r.b.z, vx: Math.cos(a) * k * u, vy: y * u, vz: Math.sin(a) * k * u, c: i % 3 ? c2 : c3, s: big ? .2 : .17, t: 0, d: (big ? 1.5 : 1) * rr(.8, 1.1), g: 3.2, drag: 1.7 }); } },
  fling(g) { popped++; sfx.down(popped); hud(true); if (g.kind === 'p') { sfx.balloon(); for (let i = 0; i < 26; i++) SHRED.push({ x: g.pos.x + rr(-.8, .8), y: g.pos.y + 1.9 + rr(-.3, .4), z: g.pos.z + rr(-.8, .8), vx: rr(-3, 3), vy: rr(-1, 4), vz: rr(-3, 3), a: R() * 6, w: rr(-9, 9), s: rr(.14, .3), c: SILK[i % 2], t: 0 }); for (let i = 0; i < 12; i++) flame(g.pos.x + rr(-.6, .6), g.pos.y + 1.7 + rr(-.3, .4), g.pos.z + rr(-.6, .6), rr(.3, .5), 1.6); } },
  out(g) { if (g.pos.y > -1) for (let i = 0; i < 7; i++) smoke(g.pos.x + rr(-.2, .2), .3, g.pos.z + rr(-.2, .2), .7, [.95, .9, .85], .7, 1.4, .6, 1.3); },
  
  last() { slowT = calm ? 0 : 1.5; wide = true; },                               // the end begins: slower, and the camera steps back to show all of it
})[k]?.(a, b, c);
const flash = [], soots = [], ash = [];

/* ---------- water from a broken tank ----------
   Round drops burst out and pour down, puddles spread on what is below and soak away. A puddle on a deck ends at its edges, where the water runs over and down to the ground */
const DROPS = [], POOLS = [], MAXD = 260, MAXW = 10;
const dropM = inst(new T.SphereGeometry(1, 10, 8), new T.MeshLambertMaterial({ color: 0xffffff, emissive: 0x1a62d8, emissiveIntensity: .75 }), MAXD), BLUE = [0x2f8dff, 0x58b4ff, 0xa6e2ff].map(C3);
const poolG = new T.InstancedBufferGeometry(); { const g = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2); poolG.index = g.index; poolG.setAttribute('position', g.attributes.position); for (const [k, m] of [['at', 4], ['clip', 4], ['go', 4]]) poolG.setAttribute(k, new T.InstancedBufferAttribute(new Float32Array(MAXW * m), m).setUsage(T.DynamicDrawUsage)); poolG.instanceCount = 0; }
/* at: middle and full size, clip: middle and half size of the deck it lies on, go: how far spread, how dry, random number, damp mark */
const poolM = new T.Mesh(poolG, new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { time: LOOK.time },
  vertexShader: 'attribute vec4 at,clip,go;varying vec2 u,w;varying vec4 c,g;void main(){u=position.xz*1.25;c=clip;g=go;vec3 p=vec3(at.x+u.x*at.w,at.y,at.z+u.y*at.w);w=p.xz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
  fragmentShader: `uniform float time;varying vec2 u,w;varying vec4 c,g;void main(){vec2 e=c.zw-abs(w-c.xy);if(min(e.x,e.y)<0.)discard;
float a=atan(u.y,u.x),b=1.+.09*sin(a*3.+g.z*7.)+.07*sin(a*5.+g.z*17.)+.04*sin(a*8.-g.z*5.),l=length(u)/b,f=fwidth(l)+.004,r=g.x*(1.-.75*g.y),wet=1.-smoothstep(r-f,r+f,l),damp=(1.-smoothstep(g.x*.9,g.x,l))*g.w;
float q=r-l,rim=1.-smoothstep(.03,.075,abs(q-.05)),v=sin(w.x*3.1+time*1.7+sin(w.y*2.7+time)*1.3)*sin(w.y*3.7-time*1.3+g.z*9.);vec3 k=mix(vec3(.02,.17,.72),vec3(.05,.36,.98),smoothstep(-.5,.7,v));k=mix(k,vec3(.55,.86,1.),max(rim*.75,smoothstep(.62,.72,v)*.8));
float al=wet*.88*(1.-smoothstep(.8,1.,g.y));gl_FragColor=vec4(mix(vec3(.015,.05,.12),k,al/max(.001,al+damp*(1.-al))),al+damp*(1.-al));
#include <colorspace_fragment>
}` })); poolM.frustumCulled = false; poolM.renderOrder = 1; sc.add(poolM);
/* The top of what is below a point: a part, the ground, or nothing past the rim */
function below(x, y, z) { let top = S.land.sd(x, z) < 0 ? S.land.h(x, z) : -99, c = null; for (const e of S.cells) if (e.st === 'stand' && e.top < y + .1 && e.top > top && Math.abs(x - e.at.x) < e.hx && Math.abs(z - e.at.z) < e.hz) { top = e.top; c = e; } return { top, c }; }
const wetDrop = (x, y, z, vx, vy, vz, s) => { if (DROPS.length < MAXD) DROPS.push({ x, y, z, vx, vy, vz, s, c: BLUE[R() * 3 | 0], t: 0 }); };
const pool = (x, y, z, r, c, wait = 0) => { if (POOLS.length >= MAXW) POOLS.shift(); POOLS.push({ x, y, z, r, c, t: -wait, id: R(), run: 0 }); };
function spill(p, c) {
  const v = c.v; for (let i = 0; i < 110; i++) { const a = R() * 6.3, d = Math.sqrt(R()) * c.hx, k = rr(.6, 4.4); wetDrop(p.x + Math.cos(a) * d, p.y + rr(-.9, .8) * c.hy, p.z + Math.sin(a) * d, Math.cos(a) * k + v.x * .3, rr(-.5, 5.2) + Math.max(0, v.y) * .3, Math.sin(a) * k + v.z * .3, rr(.07, .21)); }
  for (let i = 0; i < 34; i++) spark(p.x, p.y + .2, p.z, 7, WATER, rr(.12, .22), .8, 13); for (let i = 0; i < 9; i++) smoke(p.x + rr(-.8, .8), p.y + rr(-.4, .4), p.z + rr(-.8, .8), rr(.8, 1.4), STEAM, .28, 1.2, 1.1, 2);
  if (p.y < -.5) return; const s = below(p.x, p.y - c.hy * .5, p.z); if (s.top < -1) return; const e = s.c;
  const room = (x, z, r) => Math.min(r, -S.land.sd(x, z) / 1.2); if (!e) return pool(p.x, s.top + .02, p.z, room(p.x, p.z, 2.3), null, .08); if (e.type !== 'roof' && e.form === 'box') pool(p.x, e.top + .02, p.z, 1.9, e, .05);
  const t = e.t, front = Math.max(...t.cells.map(q => q.st === 'stand' && q.y0 - t.g < 1.5 ? q.at.z + q.hz : -99), p.z) + .7, side = p.x + Math.sign(p.x - t.cells[0].at.x) * .4; if (S.land.sd(side, front) < -.5 && Math.abs(S.land.h(side, front) - t.g) < .1) pool(side, t.g + .02, front, room(side, front, 1.7), null, .45);      // what runs over the edge gathers in front of the building
}
function drawWater(dt) {
  LOOK.time.value = clock; let n = 0, i = 0; const A = poolG.attributes;
  for (let j = DROPS.length; j--;) { const f = DROPS[j]; f.t += dt; f.vy -= 15 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; const s = f.vy < 0 && f.y < 14 ? below(f.x, f.y - f.vy * dt * 1.5, f.z) : null;
    if (f.t > (f.end || 3) || f.y < -14 || (s && f.y < s.top + .04)) { if (s && s.top > -1 && R() < .3) for (let q = 0; q < 2; q++) spark(f.x, s.top + .08, f.z, 1.7, WATER, .08, .35, 9); DROPS[j] = DROPS[DROPS.length - 1]; DROPS.pop(); } }
  for (const f of DROPS) { const l = Math.hypot(f.vx, f.vy, f.vz), k = 1 + Math.min(1.1, l * .09), w = f.s / Math.sqrt(k); _m.compose(_v.set(f.x, f.y, f.z), _q.setFromUnitVectors(UP, l > .1 ? _r.set(f.vx / l, f.vy / l, f.vz / l) : UP), _s.set(w, f.s * k, w)); dropM.setMatrixAt(n, _m); dropM.setColorAt(n++, f.c); }
  dropM.count = n; dropM.instanceMatrix.needsUpdate = dropM.instanceColor.needsUpdate = true;
  for (let j = POOLS.length; j--;) { const f = POOLS[j], c = f.c; f.t += dt; if (c && c.st !== 'stand') { if (f.t > 0 && f.t < 3) for (let q = 0; q < 14; q++) wetDrop(f.x + rr(-1, 1), c.pos.y + .2, f.z + rr(-.8, .8), rr(-1, 1), rr(-1, 1), rr(-1, 1), rr(.05, .12)); POOLS.splice(j, 1); continue; } if (f.t > 6) { POOLS.splice(j, 1); continue; } if (f.t < 0) continue;
    const go = 1 - Math.pow(1 - Math.min(1, f.t / .75), 3), dry = cl((f.t - 1.5) / 2.3, 0, 1); if (c && f.t < 1.3) for (f.run += dt * 75; f.run > 1; f.run--) { const a = R() * 6.3, x = f.x + Math.cos(a) * f.r * go, z = f.z + Math.sin(a) * f.r * go, ex = Math.abs(x - c.at.x) - c.hx, ez = Math.abs(z - c.at.z) - c.hz; if (ex < 0 && ez < 0) continue; wetDrop(cl(x, c.at.x - c.hx - .1, c.at.x + c.hx + .1), f.y - .08, cl(z, c.at.z - c.hz - .1, c.at.z + c.hz + .1), Math.cos(a) * .7, 0, Math.sin(a) * .7, rr(.06, .14)); }
    A.at.array.set([f.x, f.y, f.z, f.r], i * 4); A.clip.array.set(c ? [c.at.x, c.at.z, c.hx, c.hz] : [0, 0, 99, 99], i * 4); A.go.array.set([go, dry, f.id, .4 * go * (1 - cl((f.t - 3.4) / 2.4, 0, 1))], i * 4); i++; }
  poolG.instanceCount = i; poolM.visible = i > 0; A.at.needsUpdate = A.clip.needsUpdate = A.go.needsUpdate = true;
}
/* Black ash on stone: a mark painted onto whatever stone is within reach of the hit, so it wraps around edges and never hangs in the air. It moves with the piece it hit and is gone after about 3 seconds */
function sooty(q) {
  const k = q.piece; if (k && k.st !== 'lost') { if (soots.length > 3) soots.shift(); soots.push({ k, c: k.c, p: V(q.x, q.y, q.z).sub(k.pos).applyQuaternion(_q.copy(k.q).invert()), r: rr(.72, .82), t: 0 }); }
  _r.copy(cam.position).sub(_v.set(q.x, q.y, q.z)).normalize().multiplyScalar(.25); const x = q.x + _r.x, y = q.y + _r.y, z = q.z + _r.z;
  for (let i = 0; i < 7; i++) smoke(x, y, z, rr(.35, .6), i < 4 ? SMOG : DUST, .6, 1.3, 1.2, .8);
  for (let i = 0; i < 26; i++) ash.push({ x: x + rr(-.15, .15), y: y + rr(-.15, .15), z: z + rr(-.15, .15), vx: _r.x * 5 + rr(-1.6, 1.6), vy: rr(.2, 2.6), vz: _r.z * 5 + rr(-1.6, 1.6), s: rr(.06, .13), t: 0, d: rr(1, 2.1), a: R() * 6 });
}

function start(i, keep) {
  n = i; saved.at = i; save(); const L = LEVELS[i]; S = B.make(L, 1 + (R() * 1e6 | 0), on); state = 'play'; wide = false; slow = 1; slowT = 0; shake = 0; waitT = 0; popped = 0; FL.length = SM.length = SP.length = flash.length = SHRED.length = GEAR.length = 0;
  makeIsle(S.land); for (const m of [planks, drums]) { m.geometry.attributes.eat.array.fill(0); m.geometry.attributes.eat.needsUpdate = true; } soots.length = ash.length = DROPS.length = POOLS.length = 0; let a = 0, b = 0; for (const k of S.planks) { k.done = false; k.m = k.round ? drums : planks; k.i = k.round ? b++ : a++; k.m.geometry.attributes.ex.array.set([MADE[k.col] || 0, k.tp || 0, k.round ? .05 : .045, R()], k.i * 4); } planks.count = a; drums.count = b; planks.geometry.attributes.ex.needsUpdate = drums.geometry.attributes.ex.needsUpdate = true; stone = S.cells.filter(c => ['room', 'amber', 'brick', 'vault'].includes(c.type));
  for (const p of propM) { sc.remove(p.m); p.m.material.dispose(); }
  propM = S.props.filter(p => p.kind !== 'works').map(p => { const m = new T.Mesh(propG[p.kind], p.kind === 'tree' ? new T.MeshLambertMaterial({ vertexColors: true }) : new T.MeshPhongMaterial({ vertexColors: true, shininess: 40, specular: 0x4a4a50, emissive: 0x1c0806 })); m.position.set(p.x, p.y, p.z); m.rotation.y = p.turn = p.kind === 'tnt' || p.kind === 'gas' ? rr(-.25, .25) : R() * 6; m.scale.setScalar(p.kind === 'tree' ? p.s * .9 : 1.3); m.castShadow = true; sc.add(m); return { m, p }; });
  for (const c of S.cells) if (c.load === 'b' || c.load === 'g') { const m = new T.Mesh(propG[c.load === 'b' ? 'tnt' : 'gas'], new T.MeshLambertMaterial({ vertexColors: true })); m.castShadow = true; sc.add(m); propM.push({ m, c }); }
  $('lv').innerHTML = `Level ${i + 1}<small>${L.name}</small>`; $('sheet').hidden = true; $('menu').hidden = true; $('foot').hidden = false; $('big').className = ''; tell(L.tip, i ? 5 : 99); hud(); resize(); fit(); if (!keep && !manual && !calm) zoom = 1.14;
}
let tipT = 0; function tell(s, d = 2) { $('tip').textContent = s; $('tip').classList.remove('off'); tipT = d; }
function hud(bump) { $('nn').textContent = S.left; { const e = $('mt'), t = e.lastElementChild; if (t.textContent !== '' + S.matches) { t.textContent = S.matches; e.setAttribute('aria-label', `Shots left: ${S.matches}`); e.classList.toggle('low', S.matches < 2); e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); } } if (bump) { const e = $('nin'); e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); } }
function big(a, b, lose) { const e = $('big'); e.innerHTML = `${a}<small>${b}</small>`; e.className = 'go' + (lose ? ' lose' : ''); }
function sheet(...bs) { const e = $('sheet'); e.innerHTML = ''; bs.forEach(([t, f], i) => { const b = document.createElement('button'); b.className = 'btn' + (i ? ' alt' : ''); b.textContent = t; b.onclick = f; e.append(b); }); e.hidden = false; $('foot').hidden = true; }
const plural = (k, w) => `${k} ${w}${k === 1 ? '' : 's'}`;
/* Stars: three for the fewest shots it takes, two up to half of the spare ones */
const starsFor = (u, L) => { const p = L.par || 1; return u <= p ? 3 : u <= p + Math.max(1, (L.m - p) / 2) ? 2 : 1; }, STAR = '<svg viewBox="0 0 24 24"><path d="M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.9l-6.4 3.5L7 14.3l-5.3-5 7.2-.9z"/></svg>', starRow = k => `<span class="stars">${[0, 1, 2].map(i => `<i class="${i < k ? 'on' : ''}">${STAR}</i>`).join('')}</span>`;
function won() {
  state = 'won'; show = 1.5; sfx.win(); const u = S.used, old = saved.best[n]; if (!old || u < old) saved.best[n] = u; save(); big(`Fire strike!${starRow(starsFor(u, LEVELS[n]))}`, u === 1 ? 'With a single shot!' : `With ${plural(u, 'shot')}${old && u < old ? '. New best!' : ''}`);
  S.cells.filter(c => c.st === 'stand' && B.burns(c) && !c.lit).forEach(c => { if (c.k.weak || c.y0 < .1 || R() < .2) B.later(S, rr(.1, 1.6), () => B.lightAll(S, c)); });
  for (let i = 0; i < 12; i++) B.later(S, i * .28 + rr(0, .2), () => { const a = rr(-1, 1), x = Math.sin(a) * -isle.E * rr(.5, 1.1), z = Math.cos(a) * -isle.E * rr(.7, 1.1); S.rockets.push({ a: V(x, -2, z), b: V(x + rr(-2, 2), rr(8, 12), z), t: 0, d: rr(.7, 1), up: 0, pos: V(x, -2, z), hue: i, sky: 1 }); sfx.whoosh(); });
}
function lost() {                                                              // show plainly who is left and how close it was
  state = 'lost'; show = 1.3; sfx.lose(); const l = S.guys.filter(g => g.st === 'in' || g.st === 'ground' || g.st === 'para'); focus.set(0, 0, 0); for (const g of l) focus.add(g.pos); focus.multiplyScalar(1 / Math.max(1, l.length)); if (l.length > 3) focus.copy(home);
  const all = S.left; zoomIn = l.length && l.length < 4 ? .7 : 1; big(all < 5 ? 'So close!' : 'Out of shots', `${plural(all, 'soldier')} left`, true);
}

/* ---------- camera ---------- */
const VIEW = 16 * Math.PI / 180, TILT = .62, _v = V(), _r = V(), UP = V(0, 1, 0), _m = new T.Matrix4(), _q = new T.Quaternion(), _q2 = new T.Quaternion(), _s = V(), _c = C3(0), home = V();
let W = 1, H = 1, pitch = .62, corners = [], stale = true, midY = 3, wide = false; const manual = /[?&]manual/.test(location.search);
function resize() { const a = $('app'); W = a.clientWidth || 1; H = a.clientHeight || 1; rd.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); stale = true; }
/* What must stay on the screen: the whole map, every part and everyone in the air */
function fit() {
  corners = []; const put = (x, y, z, a, b, c) => { for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) corners.push([x + i * a, y + j * b, z + k * c]); };
  for (const c of S.cells) put(c.at.x, c.at.y, c.at.z, c.hx + .1, c.hy, c.hz + .1); for (const { pts } of S.land.loops) for (const [x, z] of pts) corners.push([x, 0, z]); for (const l of S.land.steps || []) for (const { pts } of l.loops) for (const [x, z] of pts) corners.push([x, l.y, z]); for (const g of S.paras) for (let i = 0; i < 8; i++) { const a = i * .785, f = g.fly; put(f.x + Math.sin(a) * f.r, f.y + 1.2, f.z + Math.cos(a) * f.r * (f.flat ?? 1), 1.05, 1.4, .4); }
  pitch = saved.angle != null ? saved.angle * Math.PI / 180 : S.L.pitch || VIEW; midY = Math.max(...S.cells.map(c => c.top)) * .4; stale = true; frameUp(); look.copy(home); zoom = 1;
}
/* How far away the camera stands and what it looks at, so that all of it fits between the numbers at the top and the slingshot at the bottom */
function frameUp() {
  if (!stale) return; stale = false; const t = Math.tan(cam.fov * Math.PI / 360), sp = Math.sin(pitch), cp = Math.cos(pitch), hi = t * (1 - 2 * Math.min(.2, 74 / H)), lo = t * (1 - 2 * .2), tx = t * cam.aspect * .965, L = corners.map(([x, y, z]) => { const h = y - midY; return [Math.abs(x), h * cp - z * sp, h * sp + z * cp]; });      // right, up, towards the camera
  const ok = d => { let e = -1e9, f = 1e9; for (const [x, y, z] of L) { const k = d - z; if (k < 1 || x > k * tx) return false; e = Math.max(e, y - k * hi); f = Math.min(f, y + k * lo); } if (e > f) return false; home.set(0, midY + (e + f) / 2 * cp, -(e + f) / 2 * sp); return true; };
  let a = 5, b = 160; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (ok(m)) b = m; else a = m; } dist = b * 1.02; ok(dist);
}
function camera(dt) {
  frameUp(); const near = state === 'lost' ? zoomIn : wide || state === 'won' ? 1.12 : 1, k = Math.min(1, dt * (near > 1 ? 1.7 : 3.2)); zoom += (near - zoom) * k; look.lerp(state === 'lost' ? focus : home, k);
  const d = dist * zoom, sh = calm ? 0 : shake * shake * .5; cam.position.set(look.x + rr(-sh, sh), look.y + Math.sin(pitch) * d + rr(-sh, sh), look.z + Math.cos(pitch) * d); cam.up.set(0, Math.cos(pitch), -Math.sin(pitch)); cam.lookAt(look); cam.updateMatrixWorld(); shake = Math.max(0, shake - dt * 1.7);
}

/* ---------- input: a tap shoots ---------- */
const ray = new T.Raycaster(), loc = new T.Ray(), box = new T.Box3(), hitP = V(); let ptr = null;
/* Where a look from o in direction d meets the ground */
function floor(o, d) {
  const at = t => ({ t, x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t }), L = S.land, far = -o.y / d.y, end = Math.min(far, dist * zoom + 28); if (!L.steps) { const p = at(far); return L.sd(p.x, p.z) < 0 ? { ...p, y: 0 } : null; }
  for (let t = Math.min(end, Math.max((L.top + .01 - o.y) / d.y, dist * zoom - 28, 0)), q = t; ; q = t, t = Math.min(end, t + .12)) { let p = at(t); if (L.sd(p.x, p.z) < 0 && p.y <= L.h(p.x, p.z) + 1e-4) { let a = q, b = t; for (let i = 0; i < 8; i++) { const m = (a + b) / 2; p = at(m); if (p.y <= L.h(p.x, p.z)) b = m; else a = m; } p = at(b); return { ...p, y: Math.min(p.y + .02, L.h(p.x, p.z)) }; } if (t >= end) return null; }
}
/* What is under this point of the screen: exactly, the way it looks. fit: how much sense it makes to shoot there, 0 is best, none at all: a rock would do nothing */
function see(px, py) {
  ray.setFromCamera({ x: px / W * 2 - 1, y: 1 - py / H * 2 }, cam); const o = ray.ray.origin, d = ray.ray.direction; let best = null, bd = 1e9; _r.setFromMatrixColumn(cam.matrixWorld, 0).setY(0).normalize();
  for (const c of S.cells) if (c.st === 'stand') { _q.copy(c.q).invert(); loc.origin.copy(o).sub(c.pos).applyQuaternion(_q); loc.direction.copy(d).applyQuaternion(_q); box.min.set(-c.hx, -c.hy, -c.hz); box.max.set(c.hx, c.hy, c.hz); if (!loc.intersectBox(box, hitP)) continue; const e = hitP.distanceTo(loc.origin); if (e > bd) continue; bd = e; hitP.applyQuaternion(c.q).add(c.pos);
    const s = ((hitP.x - c.pos.x) * _r.x + (hitP.z - c.pos.z) * _r.z) / (Math.abs(_r.x) * c.hx + Math.abs(_r.z) * c.hz), dir = Math.abs(s) > (c.k.weak ? .05 : .28) ? { x: _r.x * Math.sign(s), z: _r.z * Math.sign(s) } : { x: 0, z: 1 }; best = { cell: c, dir, x: hitP.x, y: hitP.y, z: hitP.z }; }
  for (const g of S.guys) { const air = g.st === 'para', inside = g.st === 'in' && g.cell.st === 'stand'; if (!air && !inside && g.st !== 'ground') continue; for (const [h, r] of air ? [[.7, .8], [2.2, 1.1]] : [[.6, .56], [1.2, .5]]) { _v.copy(g.pos).y += h; const t = _v.clone().sub(o).dot(d); if ((t < bd || (inside && best && best.cell === g.cell)) && ray.ray.distanceToPoint(_v) < r) { bd = Math.min(bd, t); best = shotAt(g); } } }      // soldiers can be hit directly, also through a window
  for (const p of S.props) if (!p.gone) { const h = p.y + (p.kind === 'tree' ? 1.2 : .45); _v.set(p.x, h, p.z); const t = _v.clone().sub(o).dot(d); if (t < bd && ray.ray.distanceToPoint(_v) < (p.kind === 'tree' ? .7 : .6)) { bd = t; best = { prop: p, x: p.x, y: h, z: p.z }; } }
  for (const b of S.bridges) if (!b.cut) for (let i = 0; i < b.segs.length; i++) { const k = b.segs[i]; _q.copy(k.q).invert(); loc.origin.copy(o).sub(k.pos).applyQuaternion(_q); loc.direction.copy(d).applyQuaternion(_q); box.max.copy(k.h).addScalar(.06); box.min.copy(box.max).negate(); if (!loc.intersectBox(box, hitP)) continue; const e = hitP.distanceTo(loc.origin); if (e > bd) continue; bd = e; best = { bridge: b, seg: i, x: k.pos.x, y: k.pos.y, z: k.pos.z }; }
  // a higher layer can hide what is behind it
  const f = d.y < 0 && floor(o, d); if (f && (!best || (S.land.steps && f.t < bd - .35))) { const { x, y, z } = f, g = S.grass.find(g => !g.lit && !g.gone && Math.abs(g.y - y) < .5 && Math.hypot(g.x - x, g.z - z) < .45); best = g ? { grass: g, x, y: y + .1, z } : { x, y: y + .1, z }; bd = f.t; } if (!best) return null; best.far = bd;
  const c = best.cell, p = best.prop; best.fit = best.guy ? 0 : best.grass ? 10 : best.bridge ? (best.bridge.segs[best.seg].lit ? 18 : 4) : p ? p.kind === 'tree' ? 14 : p.lit ? 18 : 0 : !c ? undefined : c.type === 'tank' ? 9 : !c.k.burn ? undefined : (c.k.weak ? 0 : c.type === 'roof' || c.type === 'lid' ? 13 : c.type === 'deck' ? 11 : 4) + (c.lit ? 12 : 0); return best;
}
const shotAt = g => ({ guy: g, dir: { x: 0, z: 1 }, x: g.pos.x, y: g.pos.y + .7, z: g.pos.z });
/* The rock goes where the player taps. The help is small and stays with what is under the finger:
   on a building it only looks for something better in that same building, or for something small right in front of it. It never picks what is behind.
   On open ground it takes the small thing next to the finger, if there is one. A tap on a concrete or steel room means the soldiers seen in it */
const FINGER = 24, home0 = g => g.guy ? g.guy.cell && g.guy.cell.t : g.cell && g.cell.t;
function aim(px, py) {
  const mid = see(px, py), t = mid && home0(mid); let best = null, bs = 1e9; const offer = (a, r) => { if (a && a.fit !== undefined && a.fit + r < bs) { bs = a.fit + r; best = a; } }; offer(mid, 0);
  if (mid && mid.cell && mid.fit === undefined) for (const g of mid.cell.guys) { _v.copy(g.pos).y += .75; _v.project(cam); const x = (_v.x + 1) / 2 * W, y = (1 - _v.y) / 2 * H, a = see(x, y); if (a && a.guy && a.guy.cell === mid.cell) offer(a, Math.min(FINGER - 4, Math.hypot(x - px, y - py))); }
  for (let r = 4; r <= FINGER && r < bs; r += 4) for (let i = 0, k = 6 + r / 3; i < k; i++) { const u = (i + .5) / k * Math.PI * 2, a = see(px + Math.sin(u) * r, py + Math.cos(u) * r); if (!a || a.fit === undefined) continue; if (t && home0(a) !== t && (a.far > mid.far || r > 14)) continue; offer(a, r); }
  return best || mid;
}
/* The way of the rock: from the slingshot in a bow to where it goes. It is a real thing and cannot fly through buildings: it goes higher until the way is free. If it never is, it hits what stands there */
const nest = V(), route = (a, v, o) => { o.copy(a.from).lerp(_s.set(a.x, a.y, a.z), v); o.y += Math.sin(v * Math.PI) * a.arc; return o; };
function clear(a) {
  const own = home0(a), q = V(); let wall = null; a.from = nest.clone();
  for (a.arc of [1.5, 2.6, 4, 5.6, 7.5]) { let hit = null; for (let i = 6; i < 40 && !hit; i++) { route(a, i / 40, q); for (const c of S.cells) if (c.st === 'stand' && c.t !== own && Math.abs(q.x - c.pos.x) < c.hx + .22 && Math.abs(q.y - c.pos.y) < c.hy + .22 && Math.abs(q.z - c.pos.z) < c.hz + .22 && Math.hypot(q.x - a.x, q.y - a.y, q.z - a.z) > .5) { hit = c; break; } if (!hit && S.land.steps && S.land.sd(q.x, q.z) < 0 && q.y < S.land.h(q.x, q.z) - .02 && q.y > 0 && Math.hypot(q.x - a.x, q.y - a.y, q.z - a.z) > .7) hit = 1; } if (!hit) { a.from = null; return a; } if (hit !== 1) wall ||= [hit, q.clone()]; }
  if (!wall) { a.from = null; return a; } const [c, w] = wall; return { cell: c, dir: { x: 0, z: 1 }, x: w.x, y: w.y, z: w.z, fit: 0, arc: 1.5 };
}
function tap(px, py) {
  if (state !== 'play' || !S.left) return; if (S.matches < 1) return; let a = aim(px, py); if (!a) return;
  if (a.fit === undefined && a.cell) { sfx.ash(); tell(a.cell.k.metal ? 'Steel does not burn' : 'Concrete does not burn', 1.4); return; }      // a rock would do nothing here, so it stays in the slingshot
  a = clear(a); a.rock = true; B.throwAt(S, a); sfx.throw(); hud(); if (tipT > .05) tipT = .01; const left = S.matches; if (left < 2) B.later(S, B.CFG.FLY, () => { if (state === 'play' && S.matches === left) tell(left ? 'Last shot!' : 'No shots left. Hope for the best!', left ? 1.6 : 2.5); });      // not before the rock has flown past
}
const C = $('c');
C.addEventListener('pointerdown', e => { snd.wake(); const b = C.getBoundingClientRect(); tap(e.clientX - b.left, e.clientY - b.top); });
$('again').onclick = () => { snd.wake(); start(n, true); };
$('pause').onclick = () => { snd.wake(); const g = $('grid'); g.innerHTML = ''; LEVELS.forEach((L, i) => { const b = document.createElement('button'); b.innerHTML = `${i + 1}${starRow(saved.best[i] ? starsFor(saved.best[i], L) : 0)}`; b.setAttribute('aria-label', `Level ${i + 1}, ${L.name}`); b.className = (saved.best[i] ? 'done ' : '') + (i === n ? 'cur' : ''); b.onclick = () => start(i); g.append(b); }); $('snd').textContent = `Sound: ${snd.on ? 'on' : 'off'}`; showAngle(); $('menu').hidden = false; };
/* Viewing angle, the same for all levels: 0 is exactly from the side, 90 straight from above. While the slider moves, the menu makes way for the map */
const degrees = () => Math.round(pitch * 180 / Math.PI), showAngle = () => { $('ang').value = degrees(); $('angv').textContent = degrees() + '°'; $('angr').disabled = saved.angle == null; };
function setAngle(a) { saved.angle = a; save(); fit(); camera(0); drawMen(0); drawFx(0, 0); showAngle(); }      // the game stands still behind the menu, so the view is moved from here
$('ang').oninput = e => { $('menu').classList.add('peek'); setAngle(+e.target.value); }; for (const e of ['change', 'pointerup', 'pointercancel', 'blur']) $('ang').addEventListener(e, () => $('menu').classList.remove('peek')); $('angr').onclick = () => setAngle(null);
$('resume').onclick = () => { $('menu').hidden = true; }; $('snd').onclick = () => { snd.toggle(); $('snd').textContent = `Sound: ${snd.on ? 'on' : 'off'}`; };
addEventListener('resize', resize); document.addEventListener('visibilitychange', () => snd.hush(document.hidden)); C.addEventListener('contextmenu', e => e.preventDefault());

/* ---------- drawing the state ---------- */
const hot = [];
/* The end of a piece of wood, or a point between: s from -1 to 1 */
const tipOf = (k, s, o) => { const h = k.h, a = h.x >= h.y ? (h.x >= h.z ? 0 : 2) : h.y >= h.z ? 1 : 2; return o.set(0, 0, 0).setComponent(a, h.getComponent(a) * s).applyQuaternion(k.q).add(k.pos); };
/* Flames follow the glowing edge from both ends to the middle, sparks rise */
function eaten(k, dt) {
  const a = k.m.geometry.attributes.eat, p = k.eat, x = cl((p - .12) / .88, 0, 1), e = x * x * (3 - 2 * x); a.array[k.i] = Math.min(.999, p); a.needsUpdate = true;
  if (R() < dt * 9 * (1 - p)) { tipOf(k, (R() < .5 ? -1 : 1) * (1 - e) * rr(.75, 1), _v); flame(_v.x, _v.y + .05, _v.z, rr(.13, .25), 1.5); } if (R() < dt * 4) { tipOf(k, rr(-1, 1), _v); spark(_v.x, _v.y, _v.z, rr(.5, 1.4), HOT, .075, 1.5, -1.6); } if (R() < dt * .7) smoke(k.pos.x, k.pos.y + .3, k.pos.z, rr(.4, .7), SMOG, .22, 1.6, 1.6, .4);
}
/* What stays is a soft dark mark on the ground */
const SOOTY = [0, 1, 2].map(() => { const c = document.createElement('canvas'), w = c.width = c.height = 128, x = c.getContext('2d'); for (let i = 0; i < 26; i++) { const a = R() * 6.3, d = Math.sqrt(R()) * w * .24, px = w / 2 + Math.cos(a) * d, py = w / 2 + Math.sin(a) * d, r = w * rr(.1, .24), g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(20,14,30,.24)'); g.addColorStop(.55, 'rgba(20,14,30,.13)'); g.addColorStop(1, 'rgba(20,14,30,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); } return c; });
function sootMark(x, z, r, a) { if (S.land.sd(x, z) > -.1) return; const s = PX / 2 / isle.E, g = groundCtx; g.save(); g.globalAlpha = a; g.translate(PX / 2 + x * s, PX / 2 + z * s); g.rotate(R() * 6.3); g.drawImage(SOOTY[R() * 3 | 0], -r * s, -r * s, r * s * 2, r * s * 2); g.restore(); groundDirty = 1; }
function drawPlanks(dt) {
  const dirty = new Set();
  S.planks.forEach((k, i) => {
    if (!k.m) { if (planks.count >= MAXP) return; k.m = planks; k.i = planks.count++; k.done = false; planks.geometry.attributes.ex.array.set([MADE[k.col] || 0, k.tp || 0, .045, R()], k.i * 4); planks.geometry.attributes.ex.needsUpdate = true; }      // a piece of a board that snapped
    const c = k.st === 'cell' ? k.c : null, fire = c ? c.fire : k.fire || k.lit || k.eat > 0; if (k.eat > 0 && k.st !== 'lost') eaten(k, dt); if (fire) k.char = Math.min(1, k.char + dt * .32);
    if (k.done && !fire && !(c && c.st !== 'stand') && k.st !== 'fly' && k.col !== 'ice' && (k.st !== 'lost' || k.hid)) { if (k.wasHot) { k.wasHot = false; } else return; }
    if (k.st === 'lost') { _m.makeScale(0, 0, 0); k.hid = true; } else { _s.copy(k.h).multiplyScalar(2); if (k.col === 'ice') { if (c) { const w = 1 - .5 * Math.min(1, c.melt || 0); _s.x *= w; _s.z *= w; } else _s.multiplyScalar(Math.max(0, 1 - Math.max(0, S.t - k.t0 - .6) / 3.4)); } _m.compose(k.pos, k.q, _s); } k.m.setMatrixAt(k.i, _m); dirty.add(k.m);
    _c.copy(COL[k.col]).multiplyScalar(.62 + k.tint * .38); if (k.char) { _c.lerp(CHAR, k.char * .92); if (fire && !k.eat) { const g = (.35 + .3 * Math.sin(clock * 9 + i * 1.7)) * Math.min(1, k.char * 3); _c.r += g * 1.5; _c.g += g * .42; _c.b += g * .06; } } k.m.setColorAt(k.i, _c); k.wasHot = !!fire; k.done = true;
  });
  for (const m of dirty) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
  let i = 0; for (const c of stone) if (c.st !== 'gone') { const w = c.form === 'round' ? 1.8 : c.form === 'hex' ? 1.4 : 2; _m.compose(_v.set(0, .02, 0).applyQuaternion(c.q).add(c.pos), c.q, _s.set(c.hx * w - .38, c.h - .3, c.hz * (c.form === 'round' ? w : 2) - .38)); dim.setMatrixAt(i, _m); dim.setColorAt(i++, c.fire && c.st === 'stand' ? _c.setRGB(.34, .1, .02) : c.k.concrete || c.k.metal ? _c.setRGB(.022, .02, .035) : _c.setRGB(.05, .018, .008)); } dim.count = i; dim.instanceMatrix.needsUpdate = dim.instanceColor.needsUpdate = true;
  for (let j = soots.length; j--;) { const m = soots[j]; m.t += dt * (m.k.c === m.c ? 1 : 6); if (m.t >= 3 || m.k.st === 'lost') soots.splice(j, 1); }      // the part broke: fade at once
  for (let j = 0; j < 4; j++) { const m = soots[j]; sootA[j] = m ? .93 * Math.min(1, m.t * 14) * (1 - cl((m.t - .8) / 2.1, 0, 1)) : 0; if (m) { _v.copy(m.p).applyQuaternion(m.k.q).add(m.k.pos); SOOT[j].set(_v.x, _v.y, _v.z, m.r); } }
}
const marks = inst(new T.ConeGeometry(.24, .46, 14).rotateX(Math.PI), new T.MeshBasicMaterial({ color: 0x7df0c4, toneMapped: false, depthTest: false }), 40); marks.renderOrder = 5;
/* How big a soldier is drawn: as large as fits in a window, larger outside. A knight is a head taller */
const sizeOf = g => (g.st === 'in' && g.cell.type !== 'deck' ? (g.kind === 'g' ? 1.17 : 1.33) : g.st === 'para' ? 1.2 : 1.5 * (g.kind === 'g' ? 1.13 : 1));
function drawMen(dt) {
  for (const t of S.builds) t.hot = t.cells.some(c => c.st === 'stand' && c.fire);
  const count = {}, dir = V(); let air = 0; for (const k in men) count[k] = 0;
  for (const g of S.guys) { if (g.st === 'out') continue; const c = g.cell, cheer = state === 'lost', scared = !cheer && !g.aim && !g.hose && c && (c.t.hot || c.st !== 'stand'); _v.copy(g.pos); let sq = 1;
    if (g.st === 'fly') { _q.setFromAxisAngle(_s.set(1, .3, .4).normalize(), (S.t - g.t0) * g.spin); _v.y += .3; }
    else { const walks = g.kind === 'b' && !scared && !cheer && (c || g.to) && S.t >= g.rest, base = scared ? clock * 14 + g.ph : walks ? clock * 9 + g.ph : clock * 2.2 + g.ph; let a = scared ? Math.sin(clock * 6 + g.ph) * 1.6 : walks ? g.way : g.a * .5 + Math.sin(clock * .7 + g.ph) * .3; if (g.st === 'para') a = g.way; if (g.aim || g.hose) { dir.copy((g.aim || g.hose).pos).sub(g.pos); if ((g.aim && g.aim === c) || dir.z * dir.z + dir.x * dir.x < .5) dir.z = Math.max(dir.z, 0) + 1; a = Math.atan2(dir.x, dir.z) + Math.sin(clock * 2.4 + g.ph) * .3; }
      g.yaw ??= a; const off = Math.atan2(Math.sin(a - g.yaw), Math.cos(a - g.yaw)); g.yaw += off * Math.min(1, dt * (scared ? 12 : g.st === 'para' ? 6 : 5)); a = g.yaw;      // nobody turns in one jump
      _q.setFromAxisAngle(UP, a); if (g.st === 'para') _q.multiply(_q2.setFromAxisAngle(_s.set(0, 0, 1), Math.sin(S.t * 1.3 + g.id) * .06 - Math.sign(g.fly.v) * .17)).multiply(_q2.setFromAxisAngle(_s.set(1, 0, 0), .08)); else _q.premultiply(_q2.setFromAxisAngle(_s.set(1, 0, 0), -Math.min(.55, pitch * .39))); if (c && c.st !== 'stand') _q.premultiply(c.q); if (scared) _v.y += Math.abs(Math.sin(base)) * .16; else if (walks) _v.y += Math.abs(Math.sin(base)) * .06; else sq = 1 + Math.sin(base) * .03; if (cheer && g.st !== 'para') _v.y += Math.abs(Math.sin(clock * 7 + g.ph)) * .3;
      if ((g.aim || g.hose) && Math.abs(off) < .8) hose(g, dir, a, dt); }
    const k = g.kind === 'g' && g.hp < 2 ? 'n' : g.kind; g.size ??= sizeOf(g); g.size += (sizeOf(g) - g.size) * Math.min(1, dt * 6); const z = g.size; _m.compose(_v, _q, _s.set(z / sq, z * sq, z / sq)); if (count[k] < 40) men[k].setMatrixAt(count[k]++, _m); if (g.st === 'para' && air < 12) { chutes.setMatrixAt(air, _m); cords.setMatrixAt(air++, _m); } }
  for (const k in men) { men[k].count = count[k]; men[k].instanceMatrix.needsUpdate = true; } chutes.count = cords.count = air; chutes.instanceMatrix.needsUpdate = cords.instanceMatrix.needsUpdate = true; let i = 0;
  if (state === 'lost') for (const g of S.guys) if (g.st === 'in' || g.st === 'ground') { _m.compose(_v.copy(g.pos).setY(g.pos.y + 2.3 + Math.sin(clock * 6) * .18), _q.setFromAxisAngle(UP, clock * 2), _s.set(1, 1, 1)); if (i < 40) marks.setMatrixAt(i++, _m); }
  marks.count = i; marks.instanceMatrix.needsUpdate = true; i = 0;
  for (let j = GEAR.length; j--;) { const f = GEAR[j]; f.t += dt; if (f.t > 2.2 || f.y < -9) { GEAR.splice(j, 1); continue; } f.vy -= 15 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; f.a += f.w * dt; const gy = S.land.h(f.x, f.z) + .15; if (f.y < gy && f.vy < 0 && S.land.sd(f.x, f.z) < 0) { f.y = gy; f.vy *= -.45; f.vx *= .6; f.vz *= .6; f.w *= .5; } if (i < 12) { _m.compose(_v.set(f.x, f.y, f.z), _q.setFromAxisAngle(_s.set(.8, .5, .33).normalize(), f.a), _s.setScalar(1.12 * cl((2.2 - f.t) * 3, 0, 1))); gear.setMatrixAt(i++, _m); } }      // shields that were knocked away
  gear.count = i; gear.instanceMatrix.needsUpdate = true;
}
/* The stream of a firefighter: drops thrown so that they come down on the fire */
function hose(g, dir, a, dt) { const x = g.pos.x + (Math.sin(a) * .5 + Math.cos(a) * .25) * g.size, y = g.pos.y + .37 * g.size, z = g.pos.z + (Math.cos(a) * .5 - Math.sin(a) * .25) * g.size, T0 = .34; for (g.flow = (g.flow || 0) + dt * 90; g.flow > 1; g.flow--) { const e = g.aim || g.hose, d = [e.pos.x + (Math.sin(clock * 2.4 + g.ph) * (g.pos.z > e.pos.z ? -.65 : .65) + rr(-.15, .15)) * e.hx - x, e.pos.y + rr(-.3, .4) * e.hy - y, e.pos.z + e.hz * .7 * Math.sign(g.pos.z - e.pos.z || 1) - z]; wetDrop(x, y, z, d[0] / T0, d[1] / T0 + 7.5 * T0, d[2] / T0, rr(.05, .11)); if (DROPS.length) DROPS[DROPS.length - 1].end = T0; } if (R() < dt * 12) smoke((g.aim || g.hose).pos.x + rr(-.5, .5), (g.aim || g.hose).pos.y + rr(-.3, .5), (g.aim || g.hose).pos.z + rr(-.5, .5), rr(.5, .9), STEAM, .45, 1.8, 1, .8); if (R() < dt * 6) sfx.hose(); }
function emit(dt) {                                                             // new flames and smoke from everything that burns
  hot.length = 0; const at = (p, w) => hot.push([p.x, p.y, p.z, w]);
  for (const c of S.cells) { if (!c.fire || c.st === 'gone' || c.planks.length === 0) continue; at(c.pos, 1);
    if (c.st === 'stand') { for (const p of c.posts) { if (!p.lit || p.lit > S.t) continue; const u = Math.min(1, (S.t - p.lit) / .8); for (let q = dt * (c.k.four ? 9 + u * 15 : c.type === 'deck' ? 26 * c.hx : 24 + 12 * c.hx); q > R();  q--) { const m = R() * .75; if (c.k.four) _v.set(p.x + (c.pos.x - p.x) * m * rr(.2, 1) + rr(-.12, .12), c.y0 + rr(.05, c.h) * (.35 + .65 * u), p.z + (c.pos.z - p.z) * (R() < .5 ? m : 0) + rr(-.12, .12)); else { const wide = c.type === 'deck', e = R() < .7 ? 1 : R() < .5 ? -1 : 0; _v.set(c.pos.x + rr(-1, 1) * c.hx, c.y0 + rr(.1, 1) * c.h, c.pos.z + (wide && e ? e : rr(-1, 1)) * c.hz); } flame(_v.x, _v.y, _v.z, c.type === 'deck' ? rr(.14, .3) : .2 + u * rr(.12, .3)); if (c.k.straw) { const f = FL[FL.length - 1]; f.s *= 1.55; f.x += (f.x - c.pos.x) * .3; f.z += (f.z - c.pos.z) * .3; f.vy *= 1.25; } } } }
    else for (let q = dt * 46; q > R(); q--) flame(c.pos.x + rr(-1, 1) * c.hx, c.pos.y + rr(-1, 1) * c.hy, c.pos.z + rr(-1, 1) * c.hz, rr(.3, .52), 1.4);
    if (R() < dt * 5) smoke(c.pos.x + rr(-.6, .6), c.pos.y + 1, c.pos.z + rr(-.6, .6), rr(.8, 1.4), SMOG, .34, 2.6, 2.2); if (R() < dt * 5) spark(c.pos.x, c.pos.y + .5, c.pos.z, 2.2, HOT, .09, 1.6, -1.2); }
  let l = 0; for (const k of S.loose) if (k.fire && k.st !== 'lost') { if (l++ % 3 === 0) at(k.pos, .25); if (R() < dt * 4.5) flame(k.pos.x + rr(-.3, .3), k.pos.y + .1, k.pos.z + rr(-.3, .3), rr(.14, .32), 1.5); }
  for (const b of S.bridges) if (!b.cut) for (const k of b.segs) if (k.lit) { at(k.pos, .25); if (R() < dt * 16) flame(k.pos.x, k.pos.y + .1, k.pos.z + rr(-.2, .2), rr(.2, .34)); }
  for (const p of S.patches) { at(_v.set(p.x, p.y + .3, p.z), .7); for (let q = dt * 34; q > R(); q--) { const a = R() * 6.3, d = Math.sqrt(R()) * p.r * .8; flame(p.x + Math.cos(a) * d, p.y + .1, p.z + Math.sin(a) * d, rr(.18, .34)); } }
  for (const { m, p, c } of propM) {
    if (c) { m.visible = !!c.load; if (c.load) { m.position.copy(_v.set(0, -c.h / 2 + .12, -.1).applyQuaternion(c.q).add(c.pos)); m.quaternion.copy(c.q); } continue; }
    if (p.log) { const k = p.log; m.quaternion.copy(k.q); m.position.set(0, -k.h.y, 0).applyQuaternion(k.q).add(k.pos); m.visible = k.st !== 'lost'; }      // knocked over: it goes where its log goes
    if (!p.lit || p.lit > S.t) continue; const age = S.t - p.lit; if (p.gone) { if (p.kind === 'tree') { m.material.color.set(0x2a2028); m.scale.set(.5, p.s * .5, .5); } else m.visible = false; if (!p.marked) { p.marked = true; scorch(p.x, p.z, 1.3, .6); } continue; }
    if (p.kind === 'tnt' || p.kind === 'gas') { m.scale.setScalar(1 + Math.sin(age * 40) * .06 + age * .3); if (R() < dt * 60) spark(p.x, p.y + 1, p.z, 3, HOT); continue; }
    at(_v.set(p.x, p.y + .8, p.z), .8); m.material.color.setScalar(cl(1 - age * .33, .12, 1)); for (let q = dt * 40; q > R(); q--) { const a = R() * 6.3, y = R(), d = (1 - y) * .7; flame(p.x + Math.cos(a) * d, p.y + .2 + y * (p.kind === 'tree' ? 2.3 * p.s : .9), p.z + Math.sin(a) * d, rr(.22, .42)); } }
  snd.burning(hot.reduce((a, h) => a + h[3], 0));
}
/* ---------- the slingshot and its burning rocks ----------
   It stands on its own bit of rock at the bottom of the screen and goes where the camera goes. A tap lets go of the pouch (SWING seconds), then the rock flies the rest of CFG.FLY */
const SWING = .17, SLING = StrikeSling({ T, V, merge }); sc.add(SLING.root);
/* The rock: a ball of red and orange sackcloth, sewn together with thick rope */
const rockM = (() => {
  const w = 512, h = 256, tex = canvasTex(w, h, x => { const im = x.createImageData(w, h), D = im.data, C = [[250, 134, 14], [206, 30, 44], [172, 18, 34]]; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const th = (j + .5) / h * Math.PI, ph = i / w * Math.PI * 2, y = Math.cos(th), px = -Math.cos(ph) * Math.sin(th), a = (Math.atan2(y, px) / Math.PI / 2 + 1.25) % 1, c = C[a * 3 | 0], q = i * .19635 * 1.5, r = j * .3927, k = .56 + .5 * Math.pow(Math.abs(((Math.floor(i / 6) + Math.floor(j / 6)) % 2 ? Math.sin(i / 6 * Math.PI) : Math.sin(j / 6 * Math.PI))), .7), o = (j * w + i) * 4; D[o] = Math.min(255, c[0] * k); D[o + 1] = c[1] * k; D[o + 2] = c[2] * k; D[o + 3] = 255; } x.putImageData(im, 0, 0); });
  const ball = new T.MeshLambertMaterial({ map: tex, emissiveMap: tex, emissive: 0xff7040, emissiveIntensity: .2 }), rope = [], o = new T.Object3D(); for (let s = 0; s < 3; s++) { const b = (s / 3 - .25) * Math.PI * 2; for (let k = 0; k < 13; k++) { const a = .13 + k * .235, p = V(Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b), Math.cos(a)), d = V(Math.cos(a) * Math.cos(b), Math.cos(a) * Math.sin(b), -Math.sin(a)); o.position.copy(p); o.quaternion.setFromUnitVectors(UP, d); o.updateMatrix(); rope.push([new T.CapsuleGeometry(.075, .1, 3, 8).applyMatrix4(o.matrix), 0xf0c288]); } }
  const g = new T.SphereGeometry(1, 28, 20), rg = merge(rope), rm = new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x7a4a20, emissiveIntensity: .6 }); for (const m of [ball, rm]) m.onBeforeCompile = q => { q.fragmentShader = q.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(1.,.3,.02)*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.)*1.1;'); };      // lit by its own fire around the edge
  return Array.from({ length: 5 }, () => { const m = new T.Group(); m.add(new T.Mesh(g, ball), new T.Mesh(rg, rm)); m.visible = false; sc.add(m); return m; });
})();
const rockFire = StrikeRockFire({ T, V, sc, cam });
const arm = { v: 0, from: 0, cur: null, since: 9, load: 1, yaw: 0, hide: 0 };
function drawShots(dt, real) {
  const cur = S.throws.reduce((a, q) => q.rock && B.CFG.FLY - q.t < SWING ? q : a, null);
  /* where it stands: always the same place and size on the screen. It sinks out of the picture when buttons need the room */
  const away = state === 'won' || state === 'lost' ? 1 : 0, D = Math.min(26, dist * zoom * .5), s = D / 33, t = Math.tan(cam.fov * Math.PI / 360), body = SLING.root; arm.hide += (away - arm.hide) * Math.min(1, real * 6); body.visible = arm.hide < .97;
  body.position.set(0, (-.86 - arm.hide * .5) * t * D, -D).applyQuaternion(cam.quaternion).add(cam.position); const sq = arm.since < .7 ? Math.sin(arm.since * 24) * Math.exp(-arm.since * 6) * .065 : cur ? -.05 : 0; body.scale.set(s * (1 - sq * .6), s * (1 + sq), s * (1 - sq * .6));      // it bounces after the shot
  let k = 0; rockFire.begin(dt);
  if (cur) { if (cur !== arm.cur) { arm.cur = cur; arm.from = arm.v; } const u = cl((B.CFG.FLY - cur.t) / SWING, 0, 1); arm.v = arm.from < .4 ? arm.from + (1 - arm.from) * u * u : u < .45 ? arm.from + (.35 - arm.from) * u / .45 : .35 + .65 * ((u - .45) / .55) ** 2; arm.since = 0; arm.load = 1; _v.set(cur.x, cur.y, cur.z).project(cam); arm.yaw += (cl(-_v.x * .5, -.4, .4) - arm.yaw) * Math.min(1, dt * 22); }
  else { arm.since += dt; if (arm.since < .2) arm.v = 1 + Math.sin(arm.since * 32) * Math.exp(-arm.since * 14) * .09; else arm.v += (0 - arm.v) * (1 - Math.exp(-dt * 8)); if (arm.since < .34) arm.load = 0; else if (S.matches > 0) arm.load = Math.min(1, arm.load + dt * 6); else arm.load = 0; if (arm.since > .5) arm.yaw *= Math.exp(-dt * 5); }
  body.quaternion.copy(cam.quaternion).multiply(_q.setFromAxisAngle(_s.set(1, 0, 0), TILT)).multiply(_q2.setFromAxisAngle(UP, arm.yaw));      // looks the same from every viewing angle
  const spot = SLING.pose(arm.v); body.updateMatrixWorld(); const ROCK = SLING.rock;
  const held = spot.applyMatrix4(body.matrixWorld);
  const put = (p, r, spin) => { if (k >= rockM.length) return; const m = rockM[k++]; m.visible = true; m.position.copy(p); m.scale.setScalar(r); m.quaternion.copy(cam.quaternion).multiply(_q2.setFromAxisAngle(_s.set(0, 0, 1), 1.3)).multiply(_q.setFromAxisAngle(_s.set(.3, .9, .1).normalize(), spin)); glow.put(p.x, p.y + r * .5, p.z, r * 7, 1, .34, .06, .3 + Math.sin(clock * 17) * .04 + Math.sin(clock * 29) * .03); };
  const waits = arm.load > 0 && body.visible; if (waits) { put(held, ROCK * s * arm.load, .5); nest.copy(held); } rockFire.rest(held, body.position, ROCK * s, waits ? arm.load : 0, !cur && arm.v > .03, cur ? cl((B.CFG.FLY - cur.t) / SWING * 1.8, 0, 1) : 0);
  for (const a of S.throws) if (a.rock) {
    const age = B.CFG.FLY - a.t; if (age < SWING) { if (a !== cur) a.from ||= held.clone(); continue; } if (!a.from) { a.from = held.clone(); a.seed = rr(.1, .9); } a.last ||= a.from.clone();
    const u = cl((age - SWING) / (B.CFG.FLY - SWING), 0, 1), p = route(a, u, V()), r = ROCK * (s + (1.08 - s) * u);
    put(p, r, .5 - u * 5); rockFire.fly(a, p, a.last, r, u); a.last.copy(p); if (R() < dt * 50) { const b = R() * 6.3; _v.set(Math.cos(b), Math.sin(b), 0).applyQuaternion(cam.quaternion).multiplyScalar(r * 1.15).add(p); spark(_v.x, _v.y, _v.z, 1.6, HOT, .04, .45, 4); }
  }
  for (let j = k; j < rockM.length; j++) rockM[j].visible = false; rockFire.end();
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
  for (let j = SP.length; j--;) { const f = SP[j]; f.t += dt / f.d; if (f.t >= 1 || (f.y < -6)) { SP[j] = SP[SP.length - 1]; SP.pop(); continue; } f.vy -= f.g * dt; if (f.drag) { const k = Math.exp(-dt * f.drag); f.vx *= k; f.vy *= k; f.vz *= k; } f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; if (f.y < S.land.top + .05 && f.vy < 0 && f.g > 0 && S.land.sd(f.x, f.z) < 0 && f.y < S.land.h(f.x, f.z) + .05) f.vy *= -.4; glow.put(f.x, f.y, f.z, f.s * 2.6 * (1.1 - f.t), ...f.c, 1 - f.t * f.t); }
  for (let j = flash.length; j--;) { const f = flash[j]; f.t += real * 2.6; if (f.t >= 1) { flash.splice(j, 1); continue; } const c = f.c || [2.6, 1.5, .6]; glow.put(f.x, f.y, f.z, (6 + f.t * 9) * (f.s || 1), ...c, (1 - f.t) * (1 - f.t) * 1.2); }
  for (const r of S.rockets) { const c = RAIN[r.hue % RAIN.length]; glow.put(r.pos.x, r.pos.y, r.pos.z, 1, ...c, .7); for (let q = dt * 130; q > R(); q--) spark(r.pos.x, r.pos.y, r.pos.z, .6, R() < .6 ? HOT : c, .11, .55, 1); }
  drawWorks(dt); drawWater(dt);
  for (let j = SHRED.length; j--;) { const f = SHRED[j]; f.t += dt; if (f.t > 2.6) { SHRED.splice(j, 1); continue; } const q2 = Math.exp(-dt * 1.8); f.vx *= q2; f.vz *= q2; f.vy = Math.max(-2.4, f.vy - 7 * dt); f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; f.a += f.w * dt; }
  SHRED.slice(0, 120).forEach((f, j) => { const u = f.s * cl((2.6 - f.t) * 2, 0, 1); _m.compose(_v.set(f.x, f.y, f.z), _q.setFromAxisAngle(_r.set(.6, .5, .62), f.a), _s.set(u, u * .7, 1)); shreds.setMatrixAt(j, _m); shreds.setColorAt(j, f.c); }); shreds.count = Math.min(120, SHRED.length); shreds.instanceMatrix.needsUpdate = shreds.instanceColor.needsUpdate = true;
  drawShots(dt, real);
  flames.count = i; flames.instanceMatrix.needsUpdate = true; flames.instanceColor.needsUpdate = true;
  for (let j = ash.length; j--;) { const f = ash[j]; f.t += dt / f.d; if (f.t >= 1) { ash[j] = ash[ash.length - 1]; ash.pop(); continue; } f.vy += (-1.1 - f.vy) * Math.min(1, dt * 2.6); const k2 = Math.exp(-dt * 2.2); f.vx *= k2; f.vz *= k2; f.x += (f.vx + Math.sin(clock * 5 + f.a) * .35) * dt; f.y += f.vy * dt; f.z += f.vz * dt; haze.put(f.x, f.y, f.z, f.s * 1.5, .02, .015, .03, .95 * (1 - f.t * f.t)); }
  glow.end(); haze.end();
  const sum = lamps.map(() => [0, 0, 0, 0]); for (const h of hot) { let b = 0, bd = 1e9; lamps.forEach((l, j) => { const d = (l.position.x - h[0]) ** 2 + (l.position.z - h[2]) ** 2 + j * .5; if (d < bd) { bd = d; b = j; } }); const s = sum[b]; s[0] += h[0] * h[3]; s[1] += h[1] * h[3]; s[2] += h[2] * h[3]; s[3] += h[3]; }
  lamps.forEach((l, j) => { const s = sum[j], k = Math.min(1, real * 7); if (s[3]) l.position.lerp(_v.set(s[0] / s[3], s[1] / s[3] + 1.2, s[2] / s[3] + .8), k); else if (hot.length) { const h = hot[R() * hot.length | 0]; if (l.intensity < .6) l.position.set(h[0], h[1] + 1, h[2]); } const to = s[3] ? Math.min(30, 10 + s[3] * 4.5) * rr(.88, 1.1) : 0; l.intensity += (to - l.intensity) * k; });
  if (groundDirty && clock - (groundTex.at ?? -1) > .08) { groundTex.needsUpdate = true; groundTex.at = clock; groundDirty = 0; }
}
/* ---------- the loop ---------- */
let prev = 0, slowFrames = 0;
function advance(real) {
  if ($('menu').hidden) {
    if (slowT > 0) slowT -= real; slow += ((slowT > 0 ? .28 : 1) - slow) * Math.min(1, real * (slowT > 0 ? 14 : 3)); const dt = real * slow; clock += dt; const k = Math.ceil(dt / .018); for (let i = 0; i < k; i++) B.step(S, dt / k);
    if (tipT > 0 && (tipT -= real) <= 0) $('tip').classList.add('off');
    if (state === 'play') { if (!S.left) { waitT += real; if ((slowT <= 0 && waitT > .5) || waitT > 2.4) { won(); } } else if (S.matches < 1 && !B.busy(S)) { waitT += real; if (waitT > .45) lost(); } else waitT = 0; }
    else if (show > 0 && (show -= real) <= 0) { if (state === 'won') { const more = n < LEVELS.length - 1; sheet([more ? 'Next level' : 'Play from the start', () => start(more ? n + 1 : 0)], ['Again', () => start(n)]); } else sheet(['Try again', () => start(n, true)]); }
    drawPlanks(dt); drawMen(dt); emit(dt); drawGrass(dt); camera(real); drawFx(dt, real);
  }
  rd.render(sc, cam);
}
function frame(now) { requestAnimationFrame(frame); const ms = now - prev; prev = now; if (ms > 26 && ms < 200) { if (++slowFrames > 50 && dpr > 1) { dpr = Math.max(1, dpr - .35); rd.setPixelRatio(dpr); resize(); slowFrames = 0; } } else if (slowFrames > 0) slowFrames -= .5; advance(Math.min(ms / 1000, .05)); }
start(n); window.fireStrike = { aim, get marks() { return soots; }, get W() { return W; }, get H() { return H; }, get pitch() { return pitch; }, get info() { return rd.info.render; }, get S() { return S; }, get state() { return state; }, start, tap, advance, cam };
if (!manual) requestAnimationFrame(t => { prev = t; frame(t); });
})();
