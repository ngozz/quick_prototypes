window.PENDING_PROTOTYPES = [
  {
    slug: "mine_dig",
    title: "Mine Dig",
    baseGames: "Minesweeper × Gold Miner",
    twist: "Classic neighbor mine numbers paired with a buried gem quota and tight pickaxe move budget.",
    reviveHook: "Near-miss loss when hitting a mine (Defuse & Revive) or running out of picks (+3 Picks for 50 coins).",
    levels: 5,
    addedAt: "2026-12-27",
    status: "rejected",
    path: "./mine_dig/"
  },
  {
    slug: "tray_jam",
    title: "Tray Jam",
    baseGames: "Rush Hour × Triple Match",
    twist: "Unblock directional crates to launch them into a 5-slot match-3 tray — exit order matters so the tray never overflows.",
    reviveHook: "Near-miss Tray Overflow showing a waiting pair (e.g., 2 Coral in tray!) with +1 Tray Slot revive for 50 coins.",
    levels: 5,
    addedAt: "2026-12-28",
    status: "pending",
    path: "./tray_jam/"
  },
  {
    slug: "gate_queue",
    title: "Gate Queue",
    baseGames: "Color Block Jam × Bus Jam",
    twist: "Slide colored blocks inside a tight grid where only the active front color in the top gate queue can exit.",
    reviveHook: "Tight BFS-tuned move budget triggers '1 block left!' fail state with +4 Moves revive for 50 coins.",
    levels: 5,
    addedAt: "2026-12-28",
    status: "pending",
    path: "./gate_queue/"
  },
  {
    slug: "screw_merge",
    title: "Screw Merge",
    baseGames: "Screw Jam × Merge-2 / 2048",
    twist: "Unscrew numbered bolts from overlapping plates so they drop straight into 4 gravity rails and auto-merge matching pairs in chains.",
    reviveHook: "Near-miss Rail Overflow highlights waiting merges and remaining bolts, offering Sweep Rails & Continue for 50 coins.",
    levels: 5,
    addedAt: "2026-12-29",
    status: "pending",
    path: "./screw_merge/"
  },
  {
    slug: "arrow_blast",
    title: "Arrow Blast",
    baseGames: "Arrow Escape × Pixel Flow",
    twist: "Fire directional arrows that pierce matching-color core targets while wrong colors or other arrows block the shot and cost a heart.",
    reviveHook: "Zero-heart near-miss ('1 target left!') offers +2 Hearts & Clear Blocker for 50 coins.",
    levels: 5,
    addedAt: "2026-12-29",
    status: "pending",
    path: "./arrow_blast/"
  },
  {
    slug: "pour_lock",
    title: "Pour Lock",
    baseGames: "Water Sort × Sealed Flasks",
    twist: "Complete a full matching-color flask to shatter its wax seal and unlock reserve tubes under a tight BFS-tuned pour budget.",
    reviveHook: "Out of pours offers +4 Extra Pours; deadlock offers +1 Reserve Tube & +3 Pours for 50 coins.",
    levels: 5,
    addedAt: "2026-12-30",
    status: "pending",
    path: "./pour_lock/"
  },
  {
    slug: "tile_weld",
    title: "Tile Weld",
    baseGames: "Block Blast × Match-4 Clusters",
    twist: "Place polyomino pieces onto a 5×5 board where orthogonal 4+ matching color clusters auto-weld and burst alongside full lines.",
    reviveHook: "No-space near-miss ('X tiles left!') offers Bomb 3×3 Center (counts toward goal!) & Continue for 50 coins.",
    levels: 5,
    addedAt: "2026-12-30",
    status: "pending",
    path: "./tile_weld/"
  },
  {
    slug: "hole_grow",
    title: "Hole Grow",
    baseGames: "Hole Stars × Turn-Based Grid Puzzle",
    twist: "Move a growing black hole step-by-step where larger tiers block your path until you swallow enough smaller items to level up.",
    reviveHook: "BFS-tuned exact +2 step margin triggers '1 item left!' near-miss with +4 Extra Steps for 50 coins.",
    levels: 5,
    addedAt: "2026-12-31",
    status: "pending",
    path: "./hole_grow/"
  },
  {
    slug: "slide_pair",
    title: "Slide Pair",
    baseGames: "Mahjong Flow × Line-of-Sight Match",
    twist: "Match identical tiles along clear rows/columns or slide tiles into open lanes to unblock and align pairs under a tight move cap.",
    reviveHook: "Zero-move near-miss ('1 pair left!') offers +4 Moves & Auto-Pair for 50 coins.",
    levels: 5,
    addedAt: "2026-12-31",
    status: "pending",
    path: "./slide_pair/"
  },
  {
    slug: "blast_drop",
    title: "Blast Drop",
    baseGames: "Toon Blast / Royal Match × Rocket Crafting",
    twist: "Tap 2+ matching tiles to drop gravity blocks and chip adjacent armored crates; clearing 4+ crafts a Row/Col Rocket right on the tapped cell.",
    reviveHook: "Tight +2-move budget triggers '1 crate left!' near-miss with +4 Extra Moves (or Drop Rocket +3 Moves) for 50 coins.",
    levels: 5,
    addedAt: "2027-01-01",
    status: "pending",
    path: "./blast_drop/"
  },
  {
    slug: "cross_fill",
    title: "Cross Fill",
    baseGames: "Nonogram / Picross × Auto-Cross Chain Deduction",
    twist: "Clue-guided 5×5 picture grid where completing any row or column automatically crosses out remaining empties under 3-heart stakes.",
    reviveHook: "Zero-heart near-miss ('1 tile left!') offers +2 Hearts & Reveal Hint Tile for 50 coins.",
    levels: 5,
    addedAt: "2027-01-01",
    status: "pending",
    path: "./cross_fill/"
  }
];
