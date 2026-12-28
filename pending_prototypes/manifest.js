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
  }
];
