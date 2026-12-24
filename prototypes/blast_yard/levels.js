/* Levels. Each one is made by hand around a single idea.
   The arena is 9 wide (x -4.5 to 4.5) and 11 deep (z -5.5 at the back to 5.5 at the front).

   Blocks, one letter each:   w wood, 1 hit     i iron, 2 hits     s stone, 3 hits, shields what is behind it     t TNT
   A stack is written from the bottom up, and an n at the end is a ninja standing on top: 'wsn'

     tip       shown when the level starts
     map       11 rows of 9, back to front. A letter is one block, n a ninja on the ground, P the hero, . nothing
     tall      { A: 'wwn' }  letters in the map that stand for a stack
     stacks    { x, z, kind, rot }   stacks that are not on the map's squares
     pyramids  { x, z, n, rot, ninja, core }   n x n at the bottom. core: what the hidden middle is made of
     houses    { type, x, z, rot, ninja }   from houses.js. ninja: [x, z] where one stands on the top roof, in panels from its middle
     island    { a, b }   an oval island, a wide and b deep from the middle. Ninjas and blocks can be blown off it
     props     [kind, x, z, size]   cactus (solid, any blast removes it) or rock (flat, just for looks)
     theme     'desert', or nothing for the metal yard
     walkers   { route: [[x, z], ...], loop, count }   bombs that walk a route, back and forth or in a loop.
               A blast lights them, they run on about 2.9 blocks, then go off.
               A new one starts after 5 seconds, unless once is set
     par       bombs for three stars. One more is two stars
   After changing a level run: node tools/check_winnable.js */
(function () {
  const row = (z, xs, kind = 's') => xs.map(x => ({ x, z, kind }));
  const HOLE = [-3.83, -2.83, -1.83, -0.83, 0.83, 1.83, 2.83, 3.83];      // a wall whose middle gap only a walking bomb fits through

  window.LEVELS = [
    // One bomb between two crates gets both
    { name: 'First fuse', bombs: 4, par: 2, start: [0, 3.6],
      stacks: [{ x: -0.9, z: -0.6, kind: 'wn' }, { x: 0.9, z: -0.6, kind: 'wn' }, { x: 0, z: -1.9, kind: 'w' }, { x: 2.9, z: -1, kind: 'wn', rot: -12 }, { x: -2.9, z: -1, kind: 'w', rot: 12 },
        { x: -4, z: -4.9, kind: 'w' }, { x: 4, z: -4.9, kind: 'w' }, ...row(-3, [-3, 3]), ...row(1, [-3, 3]), ...row(-4.2, [0]), ...row(4.6, [-1.6, 1.6])] },

    // Out of reach at the top, so take out the bottom. The two in the middle can share a bomb
    { name: 'Timber', tip: 'Too high to hit. Blow up the bottom and let them fall.', bombs: 5, par: 3, start: [0, 4.4],
      stacks: [{ x: -1, z: -0.4, kind: 'wwwn' }, { x: 1, z: -0.4, kind: 'wwswn' }, { x: -3.6, z: -1.8, kind: 'wwsin', rot: 20 }, { x: 3.6, z: -1.8, kind: 'wwin', rot: -20 },
        { x: -2.2, z: 3.9, kind: 'w', rot: 10 }, { x: 2.4, z: 3.7, kind: 'ws', rot: -8 }, { x: 0, z: -4.6, kind: 'sw' }, ...row(2.4, [-4, 4]), ...row(-4.9, [-2.6, 2.6])] },

    // First a way in, then the middle
    { name: 'Walled in', tip: 'Break the wall, step in, and leave a present.', bombs: 4, par: 2,
      map: ['.........',
            '..swwws..',
            '..wn.nw..',
            '..w...w..',
            '..w.n.w..',
            '..swwws..',
            '.........',
            '.s.....s.',
            '.........',
            '....P....',
            '.s.....s.'] },

    // Iron takes two hits, or two bombs at once. On the right the wood underneath is the weak point
    { name: 'Iron', tip: 'Iron takes two hits. Or two bombs at once.', bombs: 8, par: 6, start: [0, 4.2],
      stacks: [{ x: -2.2, z: 0, kind: 'iin' }, { x: 2.2, z: 0, kind: 'wwiin' }, { x: -4, z: -4.95, kind: 'n' }, { x: -3, z: -4.95, kind: 'i' }, { x: -3, z: -3.95, kind: 'i' }, { x: -4, z: -3.95, kind: 'i' },
        { x: 3.4, z: -4, kind: 'wi', rot: 10 }, { x: 0, z: -2.2, kind: 'i', rot: 45 }, ...row(1.9, [-4, 0, 4]), ...row(-4.9, [0])] },

    // Three ninjas, each with a stone at their back. The middle sees all of them
    { name: 'The perfect spot', tip: 'Stone blocks the blast and takes three hits. Find the spot that sees everyone.', bombs: 4, par: 1, start: [3.4, 4.6],
      stacks: [...row(-1.85, [-1.05, 1.05]), ...row(0.25, [-1.05, 1.05]), ...row(-3.1, [0]), ...row(-0.8, [-2.3, 2.3]),
        { x: 0, z: -2.1, kind: 'n' }, { x: -1.3, z: -0.8, kind: 'n' }, { x: 1.3, z: -0.8, kind: 'n' },
        { x: -4, z: -4.9, kind: 'ws' }, { x: 4, z: -4.9, kind: 'sw' }, { x: -2.8, z: 3.6, kind: 'w', rot: 14 }, { x: 2, z: 3.2, kind: 's' }] },

    // One bomb at the start of the trail does everything
    { name: 'Powder trail', tip: 'TNT goes off when a blast touches it. Follow the trail.', bombs: 4, par: 1, start: [0.6, 4.6],
      map: ['..sssss..',
            '..sn.ns..',
            '..s.t.s..',
            '..sstss..',
            '.........',
            '.........',
            '.........',
            '.........',
            '.........',
            '.........',
            '.........'],
      stacks: [{ x: 0, z: -0.6, kind: 't' }, { x: -0.2, z: 0.8, kind: 't' }, { x: -1.4, z: 1.7, kind: 't', rot: 15 }, { x: -2.6, z: 2.5, kind: 't' },
        { x: 1.2, z: 0.5, kind: 't', rot: 20 }, { x: 2.5, z: 1.1, kind: 't' }, { x: 3.7, z: 1.3, kind: 'wwn' }, { x: -3.8, z: 2, kind: 'wwn' }] },

    // TNT sits in the middle of the bottom layer. Dig to it
    { name: 'Pyramid', tip: 'Something is hidden in the middle. Dig for it.', bombs: 7, par: 4, start: [-2.2, 4.4],
      pyramids: [{ x: 0, z: -0.7, n: 4, rot: 45, ninja: true, core: 't' }],
      stacks: [{ x: -3.7, z: -3.8, kind: 'wn' }, { x: 3.7, z: -3.8, kind: 'wwn' }, { x: 3.8, z: 0.9, kind: 'wn' }, ...row(1.2, [-4]), ...row(2.3, [3.9]), ...row(-4.9, [-1.6, 1.6]), ...row(4.6, [0.2, -4, 3.4])] },

    // From up there a blast reaches both sides. On the right the TNT climbs up to a ninja nothing else can reach
    { name: 'Over the wall', tip: 'TNT on top of a wall reaches the other side.', bombs: 5, par: 2,
      map: ['.........',
            'sssss....',
            's...s...D',
            'ssAss...C',
            '........B',
            '........t',
            '.........',
            '.w.....s.',
            '.........',
            '....P....',
            's.......s'],
      tall: { A: 'st', B: 'st', C: 'sst', D: 'sssn' },
      stacks: [{ x: -2.55, z: -2.95, kind: 'n' }, { x: -1.45, z: -2.95, kind: 'n' }] },

    // You do not fit through the gap, the walking bomb does. Light it just before it goes in
    { name: 'Special delivery', tip: 'You can’t fit through the gap. The walking bomb can. Light it and it runs on.', bombs: 5, par: 2, start: [2.2, 4.2],
      stacks: [...row(-1, HOLE), { x: -0.95, z: -3.3, kind: 'n' }, { x: 0.95, z: -3.3, kind: 'n' }, { x: 0, z: -4, kind: 'n' }, { x: 3.7, z: 2.2, kind: 'wwn' }, { x: -3.8, z: 3.6, kind: 'w', rot: 10 },
        ...row(4.9, [-4, 4]), { x: 2.2, z: 1.4, kind: 'sw' }, { x: -3.6, z: -4.6, kind: 'sw' }, { x: 3.6, z: -4.6, kind: 'ws' }],
      walkers: [{ route: [[-2.6, 1.7], [0, 1.7], [0, -3]] }] },

    // An iron crate stands on the route. Clear it, then deliver. The two on the roofs: take the walls out from under them
    { name: 'Open the gate', tip: 'Blocks turn the walking bomb back. Clear its way.', icon: 'i', bombs: 8, par: 5, start: [1.1, 4.1], island: { a: 5.5, b: 6 }, theme: 'desert',
      houses: [{ type: 'villa', x: -2.95, z: -3.05, rot: 38, ninja: [0.4, 0.4] }, { type: 'tower', x: 3.1, z: 2, rot: -38, ninja: [-0.4, 0.4] }, { type: 'hut', x: -4.45, z: 0.8, rot: 32 }],
      stacks: [...row(-3.8, [-0.95, 0.05, 1.05, 2.05, 3.05]), ...row(-2.8, [-0.95, 3.05]), ...row(-1.8, [-0.95, 3.05]), ...row(-0.8, [-0.95, 0.22, 1.88, 3.05]),
        { x: 0.35, z: -2.55, kind: 'n' }, { x: 1.75, z: -2.55, kind: 'n' }, { x: -0.75, z: 1.05, kind: 'i' }, { x: -1.35, z: 2.45, kind: 's' }, { x: -1.35, z: 3.45, kind: 'sw' }, { x: 4.4, z: -1.1, kind: 'ws', rot: 10 }],
      props: [['cactus', -4.75, -1.5], ['cactus', 0.5, 2.1], ['cactus', -0.2, 5.3], ['cactus', 3.1, 4.3], ['cactus', 4.35, -2.6], ['rock', -0.5, 3.1, 1], ['rock', 0.15, 2.8, 0.5], ['rock', 0.35, 4.9, 0.5], ['rock', -3.9, 2.4, 0.6], ['rock', 3.9, -0.1, 0.5]],
      walkers: [{ route: [[-3.1, 3.9], [-2.3, 1.05], [1.05, 1.05], [1.05, -2.1]] }] },

    // One bomb sets off the whole ring, and the TNT carries it to the middle
    { name: 'Chain reaction', tip: 'Light one and get out of the way. There are no new ones.', bombs: 4, par: 2, start: [0, 4.6],
      pyramids: [{ x: 0, z: -0.4, n: 2, ninja: true }],
      stacks: [{ x: -3.5, z: -1.7, kind: 'wwn' }, { x: 3.5, z: -1.7, kind: 'wwn' }, { x: -3.5, z: 1.1, kind: 'wwn' }, { x: 3.5, z: 1.1, kind: 'wwn' }, { x: 0, z: -4, kind: 'wwn' }, { x: 1.55, z: -0.4, kind: 't' }, { x: -1.55, z: -0.4, kind: 't' },
        ...row(4.7, [-4, 4]), ...row(3.8, [-1.6, 1.6])],
      walkers: [{ route: [[-2.6, -3.1], [2.6, -3.1], [2.6, 2.3], [-2.6, 2.3]], loop: true, count: 8, once: true }] },

    // Everything at once
    { name: 'The fortress', tip: 'Walls, iron, TNT. All yours.', bombs: 8, par: 5,
      map: ['sssssssss',
            's..n.n..s',
            's..iti..s',
            's..tAt..s',
            's.......s',
            'sssiwisss',
            '.........',
            'B.......C',
            '...t.t...',
            '.s.....s.',
            '....P....'],
      tall: { A: 'iwwn', B: 'wwsn', C: 'wwin' } },
  ];
})();
