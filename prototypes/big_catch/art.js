/* Drawing. A fish is drawn facing right, with a body that reaches from -1 to 1, so the caller scales it by its size. */
(function () {
  const TAU = Math.PI * 2, BODY = ['', '#ff9f6b', '#ffd23f', '#6fdc8c', '#b98bff', '#ff6480'], DARK = ['', '#c9603a', '#cf9410', '#2f9a57', '#7546c9', '#bf2c50'];
  const shape = (g, f, d) => { g.beginPath(); d(); g.fillStyle = f; g.fill(); };
  // mouth: 0 closed to 1 wide open
  function fish(g, size, o = {}) {
    const { mouth = 0, look = [1, 0], number = true, flip = 1, puffer = false, tail = 0 } = o, c = puffer ? '#4fd3d8' : BODY[size], d = puffer ? '#1f8c9c' : DARK[size];
    const tall = size === 1 && !puffer ? .46 : .62;
    g.save(); g.scale(flip, 1);
    shape(g, d, () => { g.moveTo(-.8, 0); g.quadraticCurveTo(-1.200, -.1 + tail, -1.420, -.46 + tail); g.quadraticCurveTo(-1.240, tail, -1.420, .46 + tail); g.quadraticCurveTo(-1.200, .1 + tail, -.8, 0); });
    if (puffer) for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; shape(g, d, () => { g.moveTo(Math.cos(a - .09) * .94, Math.sin(a - .09) * .6); g.lineTo(Math.cos(a) * 1.170, Math.sin(a) * .83); g.lineTo(Math.cos(a + .09) * .94, Math.sin(a + .09) * .6); }); }
    else if (size > 1) shape(g, d, () => { const h = size === 3 ? -1.080 : size === 5 ? -.96 : -.86; g.moveTo(-.5, -.4); g.quadraticCurveTo(-.3, h, .1 - (size === 3 ? .2 : 0), h); g.quadraticCurveTo(.12, -.6, .4, -.46); });
    shape(g, c, () => g.ellipse(0, 0, 1, tall, 0, 0, TAU));
    g.save(); g.beginPath(); g.ellipse(0, 0, 1, tall, 0, 0, TAU); g.clip();
    shape(g, 'rgba(255,255,255,.26)', () => g.ellipse(.05, tall * .95, .85, tall * .55, 0, 0, TAU));
    if (size === 2 && !puffer) { g.fillStyle = d; g.globalAlpha = .55; g.fillRect(-.72, -1, .13, 2); g.fillRect(.16, -1, .1, 2); g.globalAlpha = 1; }
    if (size === 4 && !puffer) for (const [x, y, r] of [[-.62, -.22, .1], [-.42, -.4, .07], [-.7, .1, .06], [.12, -.42, .08]]) shape(g, d, () => g.arc(x, y, r, 0, TAU));
    g.restore();
    if (mouth > .02) {
      shape(g, '#3a1022', () => { g.moveTo(1.040, -.06 - .3 * mouth); g.quadraticCurveTo(.45, .12, 1.040, .16 + .3 * mouth); g.closePath(); });
      if (size > 3) for (const y of [-1, 1]) shape(g, '#fff', () => { g.moveTo(.84, .06 + y * .2 * mouth); g.lineTo(.93, .06 + y * .02); g.lineTo(1, .05 + y * .26 * mouth); });
    } else { g.beginPath(); g.moveTo(.62, .2); g.quadraticCurveTo(.76, .3, .92, .17); g.lineWidth = .055; g.strokeStyle = '#3a1022'; g.lineCap = 'round'; g.stroke(); }
    const e = size === 1 ? .17 : size === 5 ? .125 : .15;
    shape(g, '#fff', () => g.arc(.56, -.17, e, 0, TAU)); shape(g, '#14202e', () => g.arc(.56 + look[0] * flip * e * .38, -.17 + look[1] * e * .38, e * .56, 0, TAU));
    g.restore();
    if (number) { const x = -.2 * flip; shape(g, 'rgba(20,16,34,.62)', () => g.arc(x, .02, size === 1 ? .36 : .3, 0, TAU)); g.fillStyle = '#fff'; g.font = `700 ${size === 1 ? .56 : .46}px 'Trebuchet MS', sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(size, x, .04); }
  }
  function shark(g, flip, t) {
    g.save(); g.scale(flip, 1); const sway = Math.sin(t * 3) * .8;
    shape(g, '#5c7189', () => { g.moveTo(-11, 0); g.lineTo(-17.500, -7 + sway); g.lineTo(-15, sway); g.lineTo(-17, 5 + sway); });
    shape(g, '#5c7189', () => { g.moveTo(-3, -4); g.quadraticCurveTo(0, -11, 4, -10.500); g.quadraticCurveTo(3, -6, 5, -4); });
    shape(g, '#8096ad', () => { g.moveTo(-13, 0); g.quadraticCurveTo(-2, -8, 9, -4.500); g.quadraticCurveTo(14, -2.500, 14, -.5); g.quadraticCurveTo(8, 6, -2, 5); g.quadraticCurveTo(-9, 4, -13, 0); });
    shape(g, '#dbe5ec', () => { g.moveTo(13, .8); g.quadraticCurveTo(7, 6, -2, 5); g.quadraticCurveTo(-6, 4.400, -9, 2.600); g.quadraticCurveTo(2, 3.500, 13, .8); });
    shape(g, '#5c7189', () => { g.moveTo(1, 2.500); g.lineTo(-3, 8); g.lineTo(5, 3); });
    shape(g, '#fff', () => { for (let k = 0; k < 4; k++) { g.moveTo(6 + k * 1.500, 2.600 - k * .45); g.lineTo(6.800 + k * 1.500, 4.200 - k * .5); g.lineTo(7.500 + k * 1.500, 2.200 - k * .45); } });
    shape(g, '#0f1925', () => g.arc(8.600, -1.700, .95, 0, TAU)); g.beginPath(); g.moveTo(7, -3.500); g.lineTo(10, -2.500); g.lineWidth = .8; g.strokeStyle = '#41556b'; g.stroke();
    g.restore();
  }
  // boat, cat and rod. Drawn around the water line. tip is where the line leaves the rod
  const tip = [-17, -13];
  function boat(g, caught, bend, mood) {
    g.lineCap = 'round'; g.strokeStyle = '#8b5a33'; g.lineWidth = 1; g.beginPath(); g.moveTo(3, -5); g.quadraticCurveTo(-7, -17 + bend * 2, tip[0], tip[1] + bend * 5); g.stroke();
    caught.slice(-9).forEach((s, k) => { g.save(); g.translate(8.500 + (k % 5) * 3.100, -3.500 - (k / 5 | 0) * 2.200); g.rotate(-1.200 + (k * 37 % 10) * .06); g.scale(2.600, 2.600); fish(g, s, { number: false }); g.restore(); });
    shape(g, '#f0a33e', () => { g.roundRect(-3.500, -9, 8, 9, 3); }); shape(g, '#f0a33e', () => { g.moveTo(-4, -12); g.lineTo(-3.600, -18.500); g.lineTo(-.6, -15.500); g.lineTo(2.600, -15.500); g.lineTo(5.500, -18.500); g.lineTo(6, -12); });
    shape(g, '#f0a33e', () => g.arc(1, -11.500, 5, 0, TAU));
    g.fillStyle = '#2a1a12'; if (mood > 0) { g.strokeStyle = '#2a1a12'; g.lineWidth = .7; for (const x of [-1.200, 2.600]) { g.beginPath(); g.arc(x, -11.500, .9, Math.PI, 0); g.stroke(); } } else for (const x of [-1.200, 2.600]) { g.beginPath(); g.arc(x, -12, .75, 0, TAU); g.fill(); }
    g.strokeStyle = '#2a1a12'; g.lineWidth = .6; g.beginPath(); mood < 0 ? (g.moveTo(-.5, -8.600), g.quadraticCurveTo(.7, -9.800, 1.900, -8.600)) : (g.moveTo(-.6, -9.700), g.quadraticCurveTo(.7, -8.300, 2, -9.700)); g.stroke();
    shape(g, '#c8503a', () => { g.moveTo(-13, -4); g.lineTo(27, -4); g.quadraticCurveTo(24, 5, 18, 5); g.lineTo(-5, 5); g.quadraticCurveTo(-11, 4, -13, -4); });
    shape(g, '#f1d9ae', () => g.roundRect(-14, -5, 42, 2.200, 1.100));
  }
  function hook(g, on) { g.lineCap = 'round'; g.lineWidth = 3; g.strokeStyle = on ? '#fff3d8' : 'rgba(255,255,255,.2)'; g.beginPath(); g.arc(0, -9, 2.500, 0, TAU); g.moveTo(0, -6); g.lineTo(0, 4); g.arc(-5, 4, 5, 0, Math.PI * .95); g.stroke(); }
  window.ART = { fish, shark, boat, hook, tip, BODY, shape, TAU };
})();
