/* Houses. Each is a kit of wall and roof panels, so a blast can take out a corner and whatever nothing holds up falls.
   u is the width of a panel, h the height of a floor. A tier is one floor, w by d panels, x and z shift it on the one below.
   Panels are named floor + side + number, left to right seen from outside: '0+z1'. Roof panels: '0r' + column + row.
   With rot > 0 you see sides +z and -x, with rot < 0 you see +z and +x.
   parts says what each panel carries. It breaks and falls together with its panel. */
window.HOUSES = {
  villa: { u: 0.8, h: 1.08, tiers: [{ w: 3, d: 2 }, { w: 2, d: 2, x: 0.5 }],
    parts: { '0+z0': ['window'], '0+z1': ['door'], '0+z2': ['window'], '0-x0': ['window'], '0-x1': ['stairs'], '1+z0': ['arch'], '1+z1': ['arch'], '1-x0': ['arch'], '1-x1': ['door'],
      '0r00': ['fence'], '0r01': ['fence', 'awning'], '1r00': ['fence'], '1r10': ['fence'], '1r01': ['fence'], '1r11': ['fence'] } },
  tower: { u: 0.8, h: 1.08, tiers: [{ w: 3, d: 2 }, { w: 2, d: 2, x: 0.5 }],
    parts: { '0+z0': ['window'], '0+z1': ['door'], '0+z2': ['window'], '0+x0': ['ladder'], '0+x1': ['archdoor'], '1+z0': ['door'], '1+z1': ['window'], '1+x0': ['window', 'flag'], '1+x1': ['arch'],
      '0r00': ['fence'], '0r01': ['fence'], '1r00': ['fence'], '1r10': ['fence'], '1r01': ['fence'], '1r11': ['fence'] } },
  hut: { u: 0.7, h: 0.96, tiers: [{ w: 2, d: 2 }],
    parts: { '0+z0': ['archdoor'], '0+z1': ['window'], '0-x0': ['window'], '0+x0': ['window'], '0r00': ['stripes'], '0r01': ['post'] } },
};
