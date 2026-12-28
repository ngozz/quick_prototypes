/* The levels, drawn with letters. One letter is one tile, half a unit wide.
   # rock, never breaks      b brick, breaks when hit      c cracked wall, also breaks when enough water leans on it, all in one piece
   g glass, breaks when hit, all in one piece      / \ slopes      ~ water      n ninja      o boulder (the lower left of its 2 x 2 tiles)
   m fizz barrel, blows up when it gets wet      m: bombs
   Every row must be 20 letters. Run tools/check_levels.js after changing anything here. */
(function (root) {
const raw = String.raw, map = s => s.trim().split('\n').map(r => r.trim());
const LEVELS = [
  { name: 'First crack', m: 2, tip: 'Tap the bricks to throw a bomb', map: map(raw`
    ....................
    ##................##
    ##~~~~~~~~~~~~~~~~##
    ##~~~~~~~~~~~~~~~~##
    ##~~~~~~~~~~~~~~~~##
    ##~~~~~~~~~~~~~~~~##
    ##bbbbbbbbbbbbbbbb##
    ##bbbbbbbbbbbbbbbb##
    ##................##
    ##................##
    ##................##
    ##................##
    ##..n..n.....n....##
    ########cccc########
    ########cccc########
    ##................##
    ##................##
    ##................##
    ##................##
    ##...n.........n..##
    ####################`) },
  { name: 'Under pressure', m: 2, tip: 'Cracked walls burst when water leans on them', map: map(raw`
    ....................
    ##..........########
    ##~~~~~~~~~~b.....##
    ##~~~~~~~~~~b.....##
    ##~~~~~~~~~~b.....##
    ##~~~~~~~~~~b.....##
    ##~~~~~~~~~~b.....##
    ##~~~~~~~~~~b.n.n.##
    ##############ccc###
    ##############ccc###
    ##................##
    ##................##
    ##................##
    ##................##
    ##......n....n....##
    ###cccc#############
    ###cccc#############
    ##................##
    ##................##
    ##................##
    ##................##
    ##.......n...n.n..##
    ####################`) },
  { name: 'Fizz', m: 3, tip: 'Fizz barrels blow up when they get wet', map: map(raw`
    ....................
    ####............####
    ####~~~~~##~~~~~####
    ####~~~~~##~~~~~####
    ####~~~~~##~~~~~####
    ####~~~~~##~~~~~####
    ####~~~~~##~~~~~####
    ####~~~~~##~~~~~####
    ####~~~~~##~~~~~####
    ####bbbbb##bbbbb####
    ####bbbbb##bbbbb####
    ##......./\.......##
    ##......./##\.....##
    ##.......####.....##
    ##.n..m..####..n.n##
    #####bbbb####cccc###
    #####bbbb####cccc###
    ##........#.......##
    ##........#.......##
    ##........#.......##
    ##.n.n....#..m..n.##
    ##cccccc###bbbbb####
    ##cccccc###bbbbb####
    ##................##
    ##................##
    ##................##
    ##..n..n.....n..n.##
    ####################`) },
  { name: 'Boulder', m: 2, tip: 'Let it roll', map: map(raw`
    ....................
    ##..........g.....##
    ##..........g~~~~~##
    ##..........g~~~~~##
    ##.o..b.....g~~~~~##
    ##\...b.....g~~~~~##
    ###\..b.....g~~~~~##
    ####\.b.....g~~~~~##
    #####\......g~~~~~##
    ######\.....g~~~~~##
    #######\....g~~~~~##
    ########\...g~~~~~##
    #########...g~~~~~##
    #########ccc########
    #########ccc########
    ##................##
    ##................##
    ##................##
    ##................##
    ##.n.n........n.n.##
    ####cccc###bbbb#####
    ####cccc###bbbb#####
    ##.......##.......##
    ##.......##.......##
    ##.......##.......##
    ##.n...n.##.n...n.##
    ####################`) },
  { name: 'The big dam', m: 3, tip: 'Break it all', map: map(raw`
    ....................
    ##................##
    ##~~~~~~~~~~~~~~~~##
    ##~~~~~~~~~~~~~~~~##
    ##~~~~~~~~~~~~~~~~##
    ##~~~~~~~~~~~~~~~~##
    ##~~~~~~~~~~~~~~~~##
    ##bbbbbb####bbbbbb##
    ##bbbbbb####bbbbbb##
    ##......##........##
    ##......##........##
    ##......##........##
    ##......##.o......##
    ##.n..n.####\..n..##
    ###cccc######ccccc##
    ##................##
    ##................##
    ##................##
    ##..m..........n..##
    ####bbbb##g~~~g#####
    ##......##g~~~g...##
    ##......##ggggg...##
    ##................##
    ##................##
    ##.n..n.n.....n.n.##
    ####################`) },
];
for (const L of LEVELS) for (const r of L.map) if (r.length !== 20) throw Error(`${L.name}: "${r}" is ${r.length} letters`);
root.DAM_LEVELS = LEVELS; if (typeof module !== 'undefined' && module.exports) module.exports = LEVELS;
})(typeof globalThis !== 'undefined' ? globalThis : this);
