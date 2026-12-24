/* Levels, 4 in each world. Each one is made by hand around a single idea.
   The middle of the island is 0, 0. x goes right, z comes towards you. Square islands reach 5 and 6, the round one 5.5 and 6.

   Blocks, one letter each:   w wood, 1 hit     i iron, 2 hits     s stone, 3 hits, shields what is behind it     t TNT
   A stack is written from the bottom up, and an n at the end is a ninja standing on top: 'wsn'

     tip, icon the message at the start and its picture (i, s, t, walker, house)
     map       11 rows of 9, back to front. A letter is one block, n a ninja on the ground, P the hero, . nothing
     tall      { A: 'wwn' }  letters in the map that stand for a stack
     stacks    { x, z, kind, rot }   stacks that are not on the map's squares
     houses    { type, x, z, rot, ninja, inside }   from houses.js. ninja: [x, z] where one stands on the top roof, inside: on the floor
     pyramids  { x, z, n, rot, ninja, core }   n x n at the bottom. core: what the hidden middle is made of
     walkers   { route: [[x, z], ...], loop, count }   bombs that walk a route, back and forth or in a loop.
               A blast lights them, they run on about 2.9 blocks, then go off. A new one starts after 5 seconds, unless once is set
     props     [kind, x, z, size]   see SOLID_PROPS in sim.js for the ones you bump into. Any blast clears them
     island    { a, b, p }   a wide and b deep from the middle. p 2 is an oval, 7 a rounded square. Ninjas and blocks can be blown off it
     theme     'grass', 'desert' or 'night'
     par       bombs for three stars. One more is two stars
   After changing a level run: node tools/check_winnable.js */
(function () {
  const row = (z, xs, kind = 's') => xs.map(x => ({ x, z, kind }));
  const GRASS = { theme: 'grass', island: { a: 5, b: 6, p: 7 } }, DESERT = { theme: 'desert', island: { a: 5.5, b: 6 } }, NIGHT = { theme: 'night', island: { a: 5, b: 6, p: 7 } };
  const HOLE = [-4.83, -3.83, -2.83, -1.83, -0.83, 0.83, 1.83, 2.83, 3.83, 4.83];      // a wall whose middle gap only a walking bomb fits through

  window.LEVELS = [
    // ---------------- grass island ----------------
    // One bomb between two crates gets both
    { name: 'First fuse', ...GRASS, bombs: 4, par: 2, start: [0, 3.8],
      houses: [{ type: 'cabin', x: 2.9, z: -3.1, rot: -34, ninja: [-0.4, 0.4] }, { type: 'hut', x: -3.2, z: -3.3, rot: 32 }],
      stacks: [{ x: -0.9, z: -0.4, kind: 'wn' }, { x: 0.9, z: -0.4, kind: 'wn' }, { x: 0, z: -1.7, kind: 'w' }, { x: -3.3, z: 0.8, kind: 'w', rot: 12 }, { x: 3.4, z: 1.4, kind: 'sw', rot: -8 }],
      props: [['tree', -4.2, -5], ['tree', 0.2, -5], ['tree', 4.3, -5.1], ['tree', -4.3, 3], ['tree', 4.2, 4.8], ['bush', -4.3, -1.2], ['bush', -3, 5], ['bush', 4.3, -0.8], ['flower', -2, 2.6], ['flower', 2.3, 3], ['flower', -1.6, -4.4], ['rock', 1.8, 4.7], ['rock', -4.2, 1.9, 0.7]] },

    // The roofs are out of reach, so take the walls out from under them. The last one hides indoors
    { name: 'House call', ...GRASS, tip: 'Too high to hit. Blow out the wall under them.', icon: 'house', bombs: 5, par: 3, start: [-0.4, 4.4],
      houses: [{ type: 'villa', x: -2.75, z: -2.7, rot: 38, ninja: [0.4, 0.4] }, { type: 'tower', x: 2.75, z: -2.7, rot: -38, ninja: [-0.4, 0.4] }, { type: 'den', x: 3, z: 2.5, rot: -30, inside: [0, 0.3] }],
      stacks: [{ x: -3.4, z: 2.2, kind: 'ws', rot: 10 }, { x: -2.3, z: 2.9, kind: 'w', rot: -8 }, { x: 0, z: -4.7, kind: 'sw' }, { x: 0, z: 0.2, kind: 's' }],
      props: [['tree', -4.4, 0.4], ['tree', 4.4, 0.2], ['tree', 4.3, -5], ['tree', -4.4, 5], ['bush', -4.4, -5], ['bush', 1.3, -4.9], ['bush', 1.8, 5], ['flower', -1.6, 0.8], ['flower', 1.2, 1.3], ['flower', -2.2, 4.4], ['rock', 0.9, 3.4, 0.7]] },

    // First a way in, then the middle
    { name: 'Walled in', ...GRASS, tip: 'Break the wall, step in, and leave a present.', icon: 'w', bombs: 5, par: 3,
      map: ['.........',
            '..swwws..',
            '..wn.nw..',
            '..w...w..',
            '..w.n.w..',
            '..swwws..',
            '.........',
            '.........',
            '.........',
            '....P....',
            '.........'],
      houses: [{ type: 'cabin', x: -3.1, z: 2.9, rot: 34, ninja: [0.4, 0.4] }, { type: 'hut', x: 3.3, z: 2.9, rot: -32 }],
      props: [['tree', -4, -4.6], ['tree', 4, -4.6], ['tree', -4.2, -1], ['tree', 4.2, -1.4], ['bush', -3.7, -2.8], ['bush', 3.7, -3], ['bush', 4.3, 5], ['bush', -1, 5.2], ['flower', 1.7, 1.6], ['flower', -1.3, 1.2], ['flower', 0, -5.2], ['rock', 1.5, 4.8]] },

    // Three ninjas, each with a stone at their back. The middle sees all of them
    { name: 'The perfect spot', ...GRASS, tip: 'Stone blocks the blast. Find the spot that sees all three.', icon: 's', bombs: 4, par: 2, start: [0.2, 4.6],
      houses: [{ type: 'den', x: 3.1, z: 3, rot: -30, inside: [0, 0.3] }, { type: 'hut', x: -3.3, z: 2.9, rot: 32 }],
      stacks: [...row(-2.25, [-1.05, 1.05]), ...row(-0.15, [-1.05, 1.05]), ...row(-3.5, [0]), ...row(-1.2, [-2.3, 2.3]),
        { x: 0, z: -2.5, kind: 'n' }, { x: -1.3, z: -1.2, kind: 'n' }, { x: 1.3, z: -1.2, kind: 'n' }, { x: -3.6, z: -4.5, kind: 'ws' }, { x: 3.6, z: -4.5, kind: 'sw' }],
      props: [['tree', -4.3, -2.4], ['tree', 4.3, -2.6], ['tree', -1.8, -4.8], ['tree', 4.3, 0.6], ['bush', 1.8, -4.8], ['bush', -4.3, 0.6], ['bush', -1.4, 5.1], ['flower', 0, 1.6], ['flower', -2.4, 0.6], ['flower', 2.4, 0.9], ['rock', 1.2, 3.1, 0.7]] },

    // ---------------- desert ----------------
    // One bomb at the start of the trail does everything
    { name: 'Powder trail', ...DESERT, tip: 'TNT goes off when a blast touches it. Follow the trail.', icon: 't', bombs: 4, par: 1, start: [0.8, 4.6],
      houses: [{ type: 'keep', x: -3.65, z: 1.25, rot: 38, ninja: [0.4, 0.4] }, { type: 'keep', x: 3.75, z: 0.75, rot: -38, ninja: [-0.4, 0.4] }],
      stacks: [...row(-4.5, [-2, -1, 0, 1, 2]), ...row(-3.5, [-2, 2]), ...row(-2.5, [-2, 2]), ...row(-1.5, [-2, -1, 1, 2]), { x: -0.95, z: -2.45, kind: 'n' }, { x: 0.95, z: -2.45, kind: 'n' },
        { x: 0, z: -2.5, kind: 't' }, { x: 0, z: -1.5, kind: 't' }, { x: 0, z: -0.25, kind: 't' }, { x: 0, z: 1.05, kind: 't' }, { x: -1.1, z: 1.75, kind: 't', rot: 15 }, { x: -2.2, z: 2.35, kind: 't' }, { x: 1.25, z: 1.35, kind: 't', rot: 20 }, { x: 2.4, z: 1.9, kind: 't' }],
      props: [['cactus', -4.2, -2], ['cactus', 4, -2.2], ['cactus', 3.2, 3.8], ['cactus', -3.4, -3.6], ['rock', 1.9, 3], ['rock', -0.8, 3.9, 0.6], ['rock', 3.2, -3.6, 0.7], ['rock', -3.6, 3.9, 0.7]] },

    // TNT sits in the middle of the bottom layer. Dig to it
    { name: 'Pyramid', ...DESERT, tip: 'Something is hidden in the middle. Dig for it.', icon: 't', bombs: 7, par: 4, start: [-1.4, 4.7],
      pyramids: [{ x: 0, z: -0.7, n: 4, rot: 45, ninja: true, core: 't' }],
      houses: [{ type: 'cabin', x: -3.3, z: -3.3, rot: 38, ninja: [0.4, 0.4] }, { type: 'cabin', x: 3.3, z: -3.3, rot: -38, ninja: [-0.4, 0.4] }, { type: 'hut', x: 3.5, z: 2.7, rot: -32 }],
      stacks: [{ x: -3.9, z: 1.6, kind: 'wn', rot: 14 }, ...row(-5, [0]), { x: 0.6, z: 4.5, kind: 's' }],
      props: [['cactus', -2.7, 3.9], ['cactus', 4.8, 0.2], ['cactus', -1.2, -4.9], ['cactus', 2, 4.7], ['rock', -4.6, 0], ['rock', 1.4, 3.3, 0.6], ['rock', 1.3, -4.6, 0.7]] },

    // You do not fit through the gap, the walking bomb does. Light it just before it goes in
    { name: 'Special delivery', ...DESERT, tip: 'You can’t fit through the gap. The walking bomb can. Light it and it runs on.', icon: 'walker', bombs: 5, par: 2, start: [0.7, 4.6],
      houses: [{ type: 'tower', x: 3.1, z: 2.1, rot: -38, ninja: [-0.4, 0.4] }, { type: 'hut', x: -3.3, z: -3.2, rot: 32 }],
      stacks: [...row(-1, HOLE), { x: -0.95, z: -3.3, kind: 'n' }, { x: 0.95, z: -3.3, kind: 'n' }, { x: 0, z: -4, kind: 'n' }, { x: -3.7, z: 3, kind: 'w', rot: 10 }, { x: 3.1, z: -3.4, kind: 'ws', rot: -10 }],
      props: [['cactus', -4.6, 1.2], ['cactus', 2, 4.7], ['cactus', 2, -4.8], ['cactus', -1.6, 3.6], ['rock', -2.4, 4.4], ['rock', 1.4, 0.9, 0.6], ['rock', 3.9, -2.2, 0.6]],
      walkers: [{ route: [[-2.6, 1.7], [0, 1.7], [0, -3]] }] },

    // An iron crate stands on the route. Clear it, then deliver. The two on the roofs: take the walls out from under them
    { name: 'Open the gate', tip: 'Blocks turn the walking bomb back. Clear its way.', icon: 'i', bombs: 8, par: 5, start: [1.1, 4.1], ...DESERT,
      houses: [{ type: 'villa', x: -2.95, z: -3.05, rot: 38, ninja: [0.4, 0.4] }, { type: 'tower', x: 3.1, z: 2, rot: -38, ninja: [-0.4, 0.4] }, { type: 'hut', x: -4.45, z: 0.8, rot: 32 }],
      stacks: [...row(-3.8, [-0.95, 0.05, 1.05, 2.05, 3.05]), ...row(-2.8, [-0.95, 3.05]), ...row(-1.8, [-0.95, 3.05]), ...row(-0.8, [-0.95, 0.22, 1.88, 3.05]),
        { x: 0.35, z: -2.55, kind: 'n' }, { x: 1.75, z: -2.55, kind: 'n' }, { x: -0.75, z: 1.05, kind: 'i' }, { x: -1.35, z: 2.45, kind: 's' }, { x: -1.35, z: 3.45, kind: 'sw' }, { x: 4.4, z: -1.1, kind: 'ws', rot: 10 }],
      props: [['cactus', -4.75, -1.5], ['cactus', 0.5, 2.1], ['cactus', -0.2, 5.3], ['cactus', 3.1, 4.3], ['cactus', 4.35, -2.6], ['rock', -0.5, 3.1, 1], ['rock', 0.15, 2.8, 0.5], ['rock', 0.35, 4.9, 0.5], ['rock', -3.9, 2.4, 0.6], ['rock', 3.9, -0.1, 0.5]],
      walkers: [{ route: [[-3.1, 3.9], [-2.3, 1.05], [1.05, 1.05], [1.05, -2.1]] }] },

    // ---------------- night rooftop ----------------
    // Iron takes two hits, or two bombs at once. In the corner, a vault
    { name: 'Iron', ...NIGHT, tip: 'Iron takes two hits. Or two bombs at once.', icon: 'i', bombs: 6, par: 4, start: [0.4, 4.4],
      houses: [{ type: 'keep', x: 2.7, z: -0.8, rot: -38, ninja: [-0.4, 0.4] }],
      stacks: [{ x: -2.2, z: 0.6, kind: 'iin' }, { x: -4, z: -4.9, kind: 'n' }, { x: -3, z: -4.9, kind: 'i' }, { x: -3, z: -3.9, kind: 'i' }, { x: -4, z: -3.9, kind: 'i' }, { x: 0.2, z: -3, kind: 'i', rot: 45 }, { x: 3.4, z: 3.2, kind: 'wi', rot: 10 }, { x: -3.6, z: 3.4, kind: 'sw', rot: -8 }],
      props: [['ac', 1.9, -4.8], ['ac', 3, -4.8], ['antenna', 4.2, -4.6], ['plant', -4.3, -1.4], ['plant', 4.3, 1.6], ['dish', -0.9, -5], ['plant', -4.3, 5], ['vent', 1.6, 2.6], ['vent', -1.5, 3.4]] },

    // From up there a blast reaches both sides
    { name: 'Over the wall', ...NIGHT, tip: 'TNT on top of a wall reaches the other side.', icon: 't', bombs: 6, par: 3, start: [1.2, 4.3],
      map: ['....s....',
            '....s....',
            '....s....',
            '....s....',
            'ssAsssBss',
            '.........',
            '.........',
            '.........',
            '.........',
            '.........',
            '.........'],
      tall: { A: 'st', B: 'st' },
      houses: [{ type: 'cabin', x: 2.35, z: -2.75, rot: 0, ninja: [-0.4, 0.4] }, { type: 'villa', x: -2.8, z: 2.4, rot: 38, ninja: [0.4, 0.4] }],
      stacks: [{ x: -2.55, z: -1.95, kind: 'n' }, { x: -1.45, z: -1.95, kind: 'n' }, { x: 3.6, z: 1.6, kind: 'sw', rot: 8 }, { x: 3.5, z: 4.4, kind: 'w', rot: -12 }],
      props: [['antenna', 4.2, -4.8], ['ac', -3.9, -4.7], ['ac', -2.8, -4.7], ['plant', -0.9, -4.8], ['dish', 1.1, -5], ['plant', 4.4, 0.2], ['plant', -0.6, 5.2], ['vent', 1.4, 1.6], ['vent', 2.2, 5]] },

    // One bomb sets off the whole ring, and the TNT carries it to the middle
    { name: 'Chain reaction', ...NIGHT, tip: 'Light one and get out of the way. There are no new ones.', icon: 'walker', bombs: 4, par: 2, start: [0, 4.9],
      houses: [{ type: 'keep', x: 0, z: -0.4, rot: 45, ninja: [0.4, 0.4] }, { type: 'cabin', x: -3.95, z: -1.8, rot: 0, ninja: [0.4, 0.4] }, { type: 'cabin', x: 3.95, z: -1.8, rot: 0, ninja: [-0.4, 0.4] }, { type: 'cabin', x: -3.95, z: 1.2, rot: 0, ninja: [0.4, -0.4] }, { type: 'cabin', x: 3.95, z: 1.2, rot: 0, ninja: [-0.4, -0.4] }],
      stacks: [{ x: 1.75, z: -0.4, kind: 't' }, { x: -1.75, z: -0.4, kind: 't' }, { x: 3.75, z: -0.3, kind: 't' }, { x: -3.75, z: -0.3, kind: 't' }, { x: 0, z: -4.3, kind: 'wwn' }, ...row(4.4, [-1.7, 1.7])],
      props: [['plant', -4.2, 4.8], ['plant', 4.2, 4.8], ['antenna', -4, -4.8], ['ac', 3.9, -4.7], ['ac', 2.8, -4.8], ['dish', -2.4, -4.9], ['vent', -3, 3.6], ['vent', 3, 3.6]],
      walkers: [{ route: [[-2.65, -3.1], [2.65, -3.1], [2.65, 2.4], [-2.65, 2.4]], loop: true, count: 10, once: true }] },

    // Everything at once
    { name: 'The fortress', ...NIGHT, tip: 'Walls, iron, TNT and a full house. All yours.', icon: 'house', bombs: 9, par: 6, start: [0, 4.9],
      map: ['sssssssss',
            's.......s',
            's.......s',
            's.......s',
            's.......s',
            'sssiwisss',
            '.........',
            '.........',
            '.........',
            '.........',
            '.........'],
      houses: [{ type: 'tower', x: 0.1, z: -2.9, rot: -38, ninja: [-0.4, 0.4] }, { type: 'den', x: -3.1, z: 3, rot: 30, inside: [0, 0.3] }, { type: 'keep', x: 3.1, z: 3, rot: -36, ninja: [-0.4, 0.4] }],
      stacks: [{ x: -2.9, z: -3.9, kind: 'n' }, { x: 2.9, z: -3.9, kind: 'n' }, { x: -1.9, z: -3, kind: 't' }, { x: 2.1, z: -3.2, kind: 't' }, { x: -1.6, z: -1.2, kind: 't' }],
      props: [['plant', -4.3, 5.1], ['plant', 4.4, 5], ['vent', -0.9, 2.4], ['vent', 1.1, 3.4], ['barrel', -4.3, 1.1], ['barrel', 4.3, 1.1]] },
  ];
})();
