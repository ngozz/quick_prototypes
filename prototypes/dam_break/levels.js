/* The levels, drawn with letters. One letter is one tile, half a unit wide.
   # rock, never breaks      b brick, breaks when hit      c cracked wall, also breaks when enough lava leans on it, all in one piece
   g glass, breaks when hit, all in one piece      / \ slopes      ~ lava      n monster      o boulder (the lower left of its 2 x 2 tiles)
   m powder keg, blows up when lava touches it      m: bombs
   Every level is 20 letters wide and 28 rows high, which fills a phone screen. Run tools/check_levels.js after changing anything here. */
(function (root) {
const raw = String.raw, map = s => s.trim().split('\n').map(r => r.trim());
const LEVELS = [
  { name: 'First drop', m: 2, tip: 'Tap the blue bricks to throw a bomb', map: map(raw`
    ....................
    ##................##
    ##~~~~~~~~~~~~~~~~##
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
    ##....n........n..##
    ###ccc##############
    ###ccc##############
    ##................##
    ##................##
    ##................##
    ##.....n....n..n..##
    ####################`) },
  { name: 'Under pressure', m: 2, tip: 'Enough lava heats a cracked wall until it bursts', map: map(raw`
    ....................
    ##..........########
    ##~~~~~~~~~~b.....##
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
    ###cccc#######ccc###
    ###cccc#######ccc###
    ##.......##.......##
    ##.......##.......##
    ##.......##.......##
    ##.n...n.##....n..##
    ####ccc######ccc####
    ####ccc######ccc####
    ##................##
    ##................##
    ##..n..n.....n..n.##
    ####################`) },
  { name: 'Powder kegs', m: 3, tip: 'Kegs blow up when lava touches them', map: map(raw`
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
  { name: 'The volcano', m: 3, tip: 'Wake it up', map: map(raw`
    ....................
    ##................##
    ##~~~~~~~~~~~~~~~~##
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
for (const L of LEVELS) { if (L.map.length !== 28) throw Error(`${L.name} has ${L.map.length} rows`); for (const r of L.map) if (r.length !== 20) throw Error(`${L.name}: "${r}" is ${r.length} letters`); }
root.DAM_LEVELS = LEVELS; if (typeof module !== 'undefined' && module.exports) module.exports = LEVELS;
})(typeof globalThis !== 'undefined' ? globalThis : this);
