const sim = require("../sim.js");
const { LEVELS } = require("../levels.js");

function checkColorCounts(lvl) {
  const counts = {};
  for (const c of lvl.crates) counts[c.color] = (counts[c.color] || 0) + 1;
  for (const [col, n] of Object.entries(counts)) {
    if (n % 3 !== 0) return `Color ${col} count ${n} is not multiple of 3`;
  }
  return null;
}

function solve(lvl) {
  const start = sim.createState(lvl);
  const visited = new Set();
  const stack = [start];
  let steps = 0;
  while (stack.length > 0 && steps < 25000) {
    steps++;
    const cur = stack.pop();
    if (cur.status === "won") return true;
    if (cur.status !== "playing") continue;
    const key = cur.crates.map(c => c.id).join(",") + "|" + cur.tray.join("");
    if (visited.has(key)) continue;
    visited.add(key);

    const candidates = [];
    for (const c of cur.crates) {
      if (sim.canExit(cur, c)) {
        const inTray = cur.tray.filter(t => t === c.color).length;
        candidates.push({ id: c.id, score: inTray });
      }
    }
    candidates.sort((a, b) => a.score - b.score);
    for (const cand of candidates) {
      const nxt = sim.cloneState(cur);
      sim.tapCrate(nxt, cand.id);
      if (nxt.status === "won") return true;
      if (nxt.status === "playing") stack.push(nxt);
    }
  }
  return false;
}

let allOk = true;
for (const lvl of LEVELS) {
  const err = checkColorCounts(lvl);
  if (err) {
    console.error(`FAIL L${lvl.id}: ${err}`);
    allOk = false;
    continue;
  }
  const occ = new Set();
  let overlap = false;
  for (const c of lvl.crates) {
    const w = c.dir === "h" ? c.len : 1;
    const h = c.dir === "v" ? c.len : 1;
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        const k = (c.x + dx) + "," + (c.y + dy);
        if (occ.has(k)) overlap = true;
        occ.add(k);
      }
    }
  }
  if (overlap) {
    console.error(`FAIL L${lvl.id}: overlapping crates`);
    allOk = false;
    continue;
  }
  const ok = solve(lvl);
  if (!ok) allOk = false;
  console.log(`${ok ? "PASS" : "FAIL"} L${lvl.id} ${lvl.name}: ${lvl.w}x${lvl.h}, crates=${lvl.crates.length}, tray=${lvl.trayCap}`);
}
if (!allOk) process.exit(1);
console.log("All Tray Jam levels verified.");
