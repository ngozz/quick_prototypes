/* Burn Down: the fire on the rock that is thrown, in three looks. Soft is the one in use, the others can be picked in the menu. game.js says where the rock is, this draws the flames.
   Toon and Soft are made of little flames that are born on the rock and stay behind when it moves, so the tail is where the rock really was.
   Painted is one flowing skin around the rock.
   Each frame: begin(), then rest() for the rock that waits and fly() for every rock in the air, then end() */
(function (root) {
'use strict';
root.BurnRockFire = ({ T, V, sc, drop, time, cam }) => {
  const R = Math.random, rr = (a, b) => a + R() * (b - a), UP = V(0, 1, 0), MAX = 420, P = [], _v = V(), _d = V(), _s = V(), _q = new T.Quaternion(), _m = new T.Matrix4(), _c = new T.Color(), Y = V(0, 1, 0);
  const NOISE = 'float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}';
  /* Toon: the same pointed drops the buildings burn with */
  const toon = new T.InstancedMesh(drop, new T.MeshBasicMaterial({ toneMapped: false, fog: false }), MAX); toon.setColorAt(0, _c); toon.frustumCulled = false; sc.add(toon);
  /* Soft: round clouds of fire that tear apart as they get older. rocks: where the rocks are, no cloud covers the face of one or cuts through it: it fades out at the rim, so the fire comes from around and behind it */
  const rocks = Array.from({ length: 8 }, () => new T.Vector4()); let nr = 0;
  const sg = new T.InstancedBufferGeometry(), at = new T.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(T.DynamicDrawUsage), co = new T.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(T.DynamicDrawUsage), bk = new T.InstancedBufferAttribute(new Float32Array(MAX), 1).setUsage(T.DynamicDrawUsage); { const g = new T.PlaneGeometry(2, 2); sg.index = g.index; sg.setAttribute('position', g.attributes.position); sg.setAttribute('at', at); sg.setAttribute('co', co); sg.setAttribute('back', bk); sg.instanceCount = 0; }
  const softM = new T.Mesh(sg, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { rocks: { value: rocks } }, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendEquation: T.AddEquation,
    vertexShader: 'attribute vec4 at,co;attribute float back;varying vec2 u,k;varying vec3 w;void main(){k=co.xy;u=position.xy;float c=cos(co.z),s=sin(co.z);vec2 q=vec2(u.x*.82,u.y*co.w);vec4 v=viewMatrix*vec4(at.xyz,1.);v.xy+=vec2(q.x*c-q.y*s,q.x*s+q.y*c)*at.w;w=(inverse(viewMatrix)*v).xyz;v.xyz*=1.+back/length(v.xyz);gl_Position=projectionMatrix*v;}',
    fragmentShader: NOISE + 'uniform vec4 rocks[8];varying vec2 u,k;varying vec3 w;void main(){float t=k.x,d=1.-length(u);if(d<=0.)discard;float n=n3(vec3(u*2.1,k.y*31.+t*1.6))*.65+n3(vec3(u*4.6,k.y*17.-t*2.))*.35,a=smoothstep(t*.5,t*.5+.62,d*(.5+n*1.15));float h=clamp(.7-t*.95+(a-.5)*.3+(n-.5)*.35,0.,1.);vec3 c=mix(vec3(.42,.03,.01),vec3(1.,.26,.02),smoothstep(0.,.32,h));c=mix(c,vec3(1.,.6,.05),smoothstep(.3,.66,h));c=mix(c,vec3(1.,.93,.55),smoothstep(.72,1.05,h));a*=smoothstep(1.,.6,t)*.8;vec3 r=normalize(w-cameraPosition);for(int i=0;i<8;i++){if(rocks[i].w<=0.)continue;float q=length(cross(rocks[i].xyz-cameraPosition,r))/rocks[i].w;a*=smoothstep(.7+.2*n,1.04,q);}gl_FragColor=vec4(c*a,a*.94);\n#include <colorspace_fragment>\n}' })); softM.frustumCulled = false; softM.renderOrder = 4; sc.add(softM);
  /* Painted: a ball that is pulled out into tongues on the side the flames blow to, with holes where the cloth shows */
  const pg = new T.InstancedBufferGeometry(), pa = new T.InstancedBufferAttribute(new Float32Array(32), 4).setUsage(T.DynamicDrawUsage), pd = new T.InstancedBufferAttribute(new Float32Array(32), 4).setUsage(T.DynamicDrawUsage); { const g = new T.SphereGeometry(1, 56, 40); pg.index = g.index; pg.setAttribute('position', g.attributes.position); pg.setAttribute('at', pa); pg.setAttribute('to', pd); pg.instanceCount = 0; }
  const skin = new T.Mesh(pg, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { time },
    vertexShader: NOISE + 'uniform float time;attribute vec4 at,to;varying vec3 q;varying float k,e,o;void main(){vec3 n=position,t=normalize(to.xyz);float len=length(to.xyz),d=dot(n,t);k=smoothstep(-.55,1.,d);vec3 side=n-d*t;float f=n3(n*2.6-t*time*3.4+at.w*9.),g=n3(side*4.2+at.w*7.-t*time*1.3);e=k*k*(.35+1.1*g*f*1.7);vec3 sway=vec3(n3(vec3(time*2.3,at.w,1.))-.5,0.,n3(vec3(time*2.1,at.w,5.))-.5)*k*k*len*.5;vec3 p=side*(1.07+.12*f+.12*k-.45*k*k*k)+t*(d*1.06+len*e)+sway;q=n*2.4-t*(time*3.1+e*1.4)+at.w*13.;o=dot(n,normalize(cameraPosition-at.xyz));gl_Position=projectionMatrix*viewMatrix*vec4(at.xyz+p*to.w,1.);}',
    fragmentShader: NOISE + 'varying vec3 q;varying float k,e,o;void main(){float n=n3(q)*.62+n3(q*2.3)*.38,cut=mix(.66,.24,smoothstep(.1,.75,k))+smoothstep(.45,1.5,e)*.34+smoothstep(.1,.85,o)*.3*(1.-smoothstep(.12,.5,e)),m=n-cut,w=fwidth(m)+.012,a=smoothstep(-w,w,m);if(a<.02)discard;float h=smoothstep(0.,.42,m)*.95-smoothstep(.1,1.1,e)*.7;vec3 c=mix(vec3(.93,.17,.01),vec3(1.,.5,.03),smoothstep(-.45,.1,h));c=mix(c,vec3(1.,.76,.1),smoothstep(.12,.6,h));c=mix(c,vec3(1.,.9,.38),smoothstep(.75,1.,h));gl_FragColor=vec4(c,a*.94);\n#include <colorspace_fragment>\n}' })); skin.frustumCulled = false; skin.renderOrder = 4; sc.add(skin);

  const NAMES = ['Soft', 'Painted', 'Toon']; let behind = 0, style = 0, dt = 0, skins = 0, yaw = 0, debt = 0; const hold = V(0, 1, 0), was = V(); let first = true, base = V();
  /* one little flame. home: it belongs to the waiting rock and moves along with the machine. dir: where its tip points */
  const born = (p, v, dir, s, d, home) => { if (P.length < MAX) P.push({ p: p.clone(), v: v.clone(), dir: dir.clone(), s, d, t: 0, home, id: R(), a: R() * 6 }); };
  const wrap = (p, r, tail, len, id) => { if (skins > 7) return; pa.array.set([p.x, p.y, p.z, id], skins * 4); _d.copy(tail).normalize().multiplyScalar(len); pd.array.set([_d.x, _d.y, _d.z, r], skins++ * 4); };
  /* The same direction without the part that points at the camera, so a tail never shows its round end */
  const flat = (p, d) => { const n = V().copy(cam.position).sub(p).normalize(), w = d.clone().addScaledVector(n, -d.dot(n) * .97); return w.lengthSq() < .003 ? w.copy(UP) : w.normalize(); };
  return { names: NAMES,
    begin(s0, dt1) { const s = [1, 2, 0][s0]; if (s !== style) P.length = 0; style = s; dt = dt1; skins = nr = 0; for (let j = P.length; j--;) { const f = P[j]; f.t += dt / f.d; if (f.t >= 1) { P[j] = P[P.length - 1]; P.pop(); continue; } f.p.addScaledVector(f.v, dt); if (f.home) { const k = Math.exp(-dt * 3.2); f.p.x *= k; f.p.z *= k; } else f.v.multiplyScalar(Math.exp(-dt * 7)); } },
    /* The waiting rock. at: where it is, stand: the machine it lies on, y: how far the camera is turned, on: how big it is (0: none), turned: the bowl is between us and the rock */
    rest(at1, stand, y, r, on, turned) {
      behind = turned ? r * 1.7 : 0; if (on) rocks[nr++].set(at1.x, at1.y, at1.z, r * on);
      yaw = y; base.copy(at1); _v.copy(at1).sub(stand).applyAxisAngle(Y, -y); if (!first) { _s.copy(was).sub(_v).multiplyScalar(on ? .4 : 1); if (_s.length() < r * 9) for (const f of P) if (f.home) f.p.add(_s); } first = false; const move = _s.length() / Math.max(.001, dt) / r; was.copy(_v); if (!on) { for (const f of P) if (f.home) f.t += dt * 7; return; }
      if (style === 2) { _d.copy(_s).applyAxisAngle(Y, y); hold.lerp(_d.multiplyScalar(1 / Math.max(.001, dt * 16)).add(V(0, r, 0)), Math.min(1, dt * 20)); wrap(at1, r, flat(at1, hold), 1.35 + Math.min(.6, move * .02), .37); return; }
      for (debt += dt * (style ? 95 : 62) * on; debt > 1; debt--) {                // most are born at the back and on the sides, so the cloth stays in view
        const a = R() * 6.283, h = rr(-.25, .95), w = Math.sqrt(1 - h * h), z = Math.sin(a) * w, x = Math.cos(a) * w; if (z > .45 && h < .75) { debt += .6; if (R() < .8) continue; } _v.set(x, h, z).multiplyScalar(r * (style ? 1.02 : .94)); const mid = 1 - Math.abs(x);
        born(_v, _d.set(x * r * .5, r * rr(1.6, 2.6) * (.7 + mid * .7), 0), UP, r * (style ? rr(.6, .95) : rr(.26, .44)) * (.75 + mid * .45), rr(.3, .5) * (.75 + mid * .45), true); }
    },
    /* A rock in the air: p now, q a moment ago */
    fly(a, p, q, r) {
      if (nr < 8) rocks[nr++].set(p.x, p.y, p.z, r);
      _s.copy(p).sub(q); const go = _s.length(); if (go < 1e-5) return; const back = _s.clone().multiplyScalar(-1 / go), vel = _s.clone().multiplyScalar(1 / Math.max(dt, .004));
      if (style === 2) { const w = flat(p, back); a.tail ||= w.clone(); a.tail.lerp(w, 1 - Math.exp(-dt * 30)); wrap(p, r, a.tail, 3, a.seed || .5); return; }
      const tip = flat(p, back), n = Math.min(26, Math.ceil(go / r * (style ? 4.5 : 2)) + 1); for (let i = 0; i < n; i++) { const u = (i + R()) / n, b = R() * 6.283, k = style ? rr(.6, 1.05) : Math.sqrt(R()); _d.set(Math.cos(b), Math.sin(b), 0).applyQuaternion(cam.quaternion).multiplyScalar(r * k * .8); _v.copy(q).lerp(p, u).add(_d).addScaledVector(back, r * .45); _d.multiplyScalar(-1.5).addScaledVector(vel, .32); _d.y += r * 2; _d.addScaledVector(_v.clone().sub(p).addScaledVector(back, -_v.clone().sub(p).dot(back)), -3); born(_v, _d, tip, r * (style ? rr(.7, 1.05) : rr(.42, .66)) * (1.2 - k * .5), rr(.09, .2) * (1.35 - k * .8), false); }
    },
    end() {
      let n = 0; const right = V().setFromMatrixColumn(cam.matrixWorld, 0), up = V().setFromMatrixColumn(cam.matrixWorld, 1); if (style < 2) for (const f of P) { if (f.home) _v.copy(f.p).applyAxisAngle(Y, yaw).add(base); else _v.copy(f.p); const u = f.t;
        if (!style) { const s = f.s * (u < .18 ? .45 + u * 3.05 : 1 - (u - .18) * 1.1); _q.setFromUnitVectors(UP, f.dir); _m.compose(_v, _q, _s.set(s, s * (1.15 + u * .9), s)); toon.setMatrixAt(n, _m); if (u < .3) _c.setRGB(1, .7 - u * 1.3, .09 - u * .25); else _c.setRGB(1 - (u - .3) * .6, .31 - (u - .3) * .42, .012); toon.setColorAt(n++, _c); }
        else { const x = f.dir.dot(right), y = f.dir.dot(up), s = f.s * (.75 + u * .55); at.array.set([_v.x, _v.y, _v.z, s], n * 4); bk.array[n] = f.home ? behind : 0; co.array.set([u, f.id, Math.atan2(-x, y), 1.25], n++ * 4); } }
      toon.count = style === 0 ? n : 0; toon.instanceMatrix.needsUpdate = toon.instanceColor.needsUpdate = true; sg.instanceCount = style === 1 ? n : 0; softM.visible = style === 1; at.needsUpdate = co.needsUpdate = bk.needsUpdate = true; for (let i = nr; i < 8; i++) rocks[i].w = 0; pg.instanceCount = skins; skin.visible = skins > 0; pa.needsUpdate = pd.needsUpdate = true;
    } };
};
})(typeof globalThis !== 'undefined' ? globalThis : this);
