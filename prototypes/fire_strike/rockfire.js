/* Fire Strike: the fire on the rock. game.js says where the rock is, this draws the flames.
   They are little clouds of fire that are born on the rock and stay behind when it moves, so the tail is where the rock really was.
   Each frame: begin(), then rest() for the rock that waits and fly() for every rock in the air, then end() */
(function (root) {
'use strict';
root.StrikeRockFire = ({ T, V, sc, cam }) => {
  const R = Math.random, rr = (a, b) => a + R() * (b - a), UP = V(0, 1, 0), MAX = 420, P = [], _v = V(), _d = V(), _s = V();
  const NOISE = 'float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}';
  /* Round clouds of fire that tear apart as they get older. rocks: where the rocks are. While one waits, no cloud covers its face or cuts through it: they fade out at its rim (bare 1). Once it is thrown the fire closes over it and it is a ball of fire (bare 0), with the clouds drawn in front of it so that none is cut */
  const rocks = Array.from({ length: 8 }, () => new T.Vector4()), bare = Array(8).fill(1); let nr = 0;
  const sg = new T.InstancedBufferGeometry(), at = new T.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(T.DynamicDrawUsage), co = new T.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(T.DynamicDrawUsage), bk = new T.InstancedBufferAttribute(new Float32Array(MAX), 1).setUsage(T.DynamicDrawUsage); { const g = new T.PlaneGeometry(2, 2); sg.index = g.index; sg.setAttribute('position', g.attributes.position); sg.setAttribute('at', at); sg.setAttribute('co', co); sg.setAttribute('back', bk); sg.instanceCount = 0; }
  const softM = new T.Mesh(sg, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { rocks: { value: rocks }, bare: { value: bare } }, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendEquation: T.AddEquation,
    vertexShader: 'attribute vec4 at,co;attribute float back;varying vec2 u,k;varying vec3 w;void main(){k=co.xy;u=position.xy;float c=cos(co.z),s=sin(co.z);vec2 q=vec2(u.x*.82,u.y*co.w);vec4 v=viewMatrix*vec4(at.xyz,1.);v.xy+=vec2(q.x*c-q.y*s,q.x*s+q.y*c)*at.w;w=(inverse(viewMatrix)*v).xyz;v.xyz*=1.+back/length(v.xyz);gl_Position=projectionMatrix*v;}',
    fragmentShader: NOISE + 'uniform vec4 rocks[8];uniform float bare[8];varying vec2 u,k;varying vec3 w;void main(){float t=k.x,d=1.-length(u);if(d<=0.)discard;float n=n3(vec3(u*2.1,k.y*31.+t*1.6))*.65+n3(vec3(u*4.6,k.y*17.-t*2.))*.35,a=smoothstep(t*.5,t*.5+.62,d*(.5+n*1.15));float h=clamp(.64-t*.95+(a-.5)*.42+(n-.5)*.6,0.,1.);vec3 c=mix(vec3(.42,.03,.01),vec3(1.,.26,.02),smoothstep(0.,.32,h));c=mix(c,vec3(1.,.6,.05),smoothstep(.3,.66,h));c=mix(c,vec3(1.,.93,.55),smoothstep(.72,1.05,h));a*=smoothstep(1.,.6,t)*.8;vec3 r=normalize(w-cameraPosition);for(int i=0;i<8;i++){if(rocks[i].w<=0.)continue;float q=length(cross(rocks[i].xyz-cameraPosition,r))/rocks[i].w;a*=mix(1.,smoothstep(.7+.2*n,1.04,q),bare[i]);}gl_FragColor=vec4(c*a,a*.94);\n#include <colorspace_fragment>\n}' })); softM.frustumCulled = false; softM.renderOrder = 4; sc.add(softM);
  let behind = 0, dt = 0, debt = 0; const was = V(); let first = true, base = V();
  /* one little flame. home: it belongs to the waiting rock and moves along with the machine. dir: where its tip points */
  const born = (p, v, dir, s, d, home, back = 0) => { if (P.length < MAX) P.push({ p: p.clone(), v: v.clone(), dir: dir.clone(), s, d, t: 0, home, back, id: R(), a: R() * 6 }); };
  /* The same direction without the part that points at the camera, so a tail never shows its round end */
  const flat = (p, d) => { const n = V().copy(cam.position).sub(p).normalize(), w = d.clone().addScaledVector(n, -d.dot(n) * .97); return w.lengthSq() < .003 ? w.copy(UP) : w.normalize(); };
  return {
    begin(dt1) { dt = dt1; nr = 0; for (let j = P.length; j--;) { const f = P[j]; f.t += dt / f.d; if (f.t >= 1) { P[j] = P[P.length - 1]; P.pop(); continue; } f.p.addScaledVector(f.v, dt); if (f.home) { const k = Math.exp(-dt * 3.2); f.p.x *= k; f.p.z *= k; } else f.v.multiplyScalar(Math.exp(-dt * 7)); } },
    /* The waiting rock. at: where it is, stand: the machine it lies on, on: how big it is (0: none), turned: the bowl is between us and the rock, cover: how far the fire has closed over it, 0 to 1 */
    rest(at1, stand, r, on, turned, cover = 0) {
      behind = turned ? r * 1.7 : 0; if (on) bare[nr] = 1 - cover, rocks[nr++].set(at1.x, at1.y, at1.z, r * on);
      base.copy(at1); _v.copy(at1).sub(stand); if (!first) { _s.copy(was).sub(_v).multiplyScalar(on ? .4 - .22 * cover : 1); if (_s.length() < r * 9) for (const f of P) if (f.home) f.p.add(_s); } first = false; was.copy(_v); if (!on) { for (const f of P) if (f.home) f.t += dt * 7; return; }
      for (debt += dt * (95 + cover * 260) * on; debt > 1; debt--) {                // most are born at the back and on the sides, so the cloth stays in view
        const a = R() * 6.283, h = rr(-.25, .95), w = Math.sqrt(1 - h * h), z = Math.sin(a) * w, x = Math.cos(a) * w; if (z > .45 && h < .75 && R() >= cover) { debt += .6; if (R() < .8) continue; } _v.set(x, h, z).multiplyScalar(r * 1.02); const mid = 1 - Math.abs(x);
        born(_v, _d.set(x * r * .5, r * rr(1.6, 2.6) * (.7 + mid * .7), 0), UP, r * rr(.6, .95) * (.75 + mid * .45), rr(.3, .5) * (.75 + mid * .45) * (1 - cover * .45), true, -r * 1.3 * cover); }
    },
    /* A rock in the air: p now, q a moment ago, u: how much of the way it has flown */
    fly(a, p, q, r, u) {
      if (nr < 8) bare[nr] = 0, rocks[nr++].set(p.x, p.y, p.z, r);
      _s.copy(p).sub(q); const go = _s.length(); if (go < 1e-5) return; const back = _s.clone().multiplyScalar(-1 / go), vel = _s.clone().multiplyScalar(1 / Math.max(dt, .004));
      const front = u < .16 ? r * 1.3 : -r * 1.5, tip = flat(p, back), n = Math.min(26, Math.ceil(go / r * 4.5) + 1); for (let i = 0; i < n; i++) { const u = (i + R()) / n, b = R() * 6.283, k = Math.sqrt(R()); _d.set(Math.cos(b), Math.sin(b), 0).applyQuaternion(cam.quaternion).multiplyScalar(r * k * .8); _v.copy(q).lerp(p, u).add(_d).addScaledVector(back, r * .45); _d.multiplyScalar(-1.5).addScaledVector(vel, .32); _d.y += r * 2; _d.addScaledVector(_v.clone().sub(p).addScaledVector(back, -_v.clone().sub(p).dot(back)), -3); born(_v, _d, tip, r * rr(.7, 1.05) * (1.2 - k * .5), rr(.09, .2) * (1.35 - k * .8), false, front); }
      for (let i = 0; i < 11; i++) { const b = R() * 6.283, k = Math.sqrt(R()) * .85; _v.set(Math.cos(b) * k, Math.sin(b) * k, 0).applyQuaternion(cam.quaternion).multiplyScalar(r).addScaledVector(tip, -r * .12).add(p); born(_v, _d.copy(vel).multiplyScalar(1.02), tip, r * rr(.62, .95), rr(.07, .13), false, u < .012 ? r * 1.3 : -r * 1.3); P[P.length - 1].t = rr(0, .45); }      // the ball of fire itself: flies along with the rock and hides it
    },
    end() {
      let n = 0; const right = V().setFromMatrixColumn(cam.matrixWorld, 0), up = V().setFromMatrixColumn(cam.matrixWorld, 1); for (const f of P) { if (f.home) _v.copy(f.p).add(base); else _v.copy(f.p); const u = f.t;
        const x = f.dir.dot(right), y = f.dir.dot(up), s = f.s * (.75 + u * .55); at.array.set([_v.x, _v.y, _v.z, s], n * 4); bk.array[n] = f.home && behind ? behind : f.back; co.array.set([u, f.id, Math.atan2(-x, y), 1.25], n++ * 4); }
      sg.instanceCount = n; at.needsUpdate = co.needsUpdate = bk.needsUpdate = true; for (let i = nr; i < 8; i++) rocks[i].w = 0;
    } };
};
})(typeof globalThis !== 'undefined' ? globalThis : this);
