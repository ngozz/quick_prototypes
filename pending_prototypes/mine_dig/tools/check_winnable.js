const sim = require("../sim.js");
const { LEVELS } = require("../levels.js");

let allOk = true;
for (const lvl of LEVELS) {
  const st = sim.createState(lvl);
  const startKey = sim.coordKey(lvl.start[0], lvl.start[1]);
  if (st.board.mines.has(startKey)) {
    console.error(`FAIL L${lvl.id}: start tile is a mine`);
    allOk = false;
    continue;
  }
  const safeGemKeys = lvl.gems
    .map(g => sim.coordKey(g[0], g[1]))
    .filter(k => !st.board.mines.has(k));
  if (safeGemKeys.length < lvl.quota) {
    console.error(`FAIL L${lvl.id}: only ${safeGemKeys.length} safe gems for quota ${lvl.quota}`);
    allOk = false;
    continue;
  }
  const remaining = safeGemKeys.filter(k => !st.revealed.has(k));
  let picks = 0;
  for (const k of remaining) {
    if (st.status !== "playing") break;
    const [x, y] = k.split(",").map(Number);
    if (!st.revealed.has(k)) {
      sim.reveal(st, x, y);
      picks++;
    }
  }
  const ok = st.status === "won" && picks <= lvl.picks;
  if (!ok) allOk = false;
  console.log(
    `${ok ? "PASS" : "FAIL"} L${lvl.id} ${lvl.name}: ` +
    `${lvl.w}x${lvl.h}, mines=${lvl.mines.length}, gems=${safeGemKeys.length}, ` +
    `quota=${lvl.quota}, picks=${lvl.picks}, directGemPicks=${picks}, status=${st.status}`
  );
}
if (!allOk) process.exit(1);
console.log("All Mine Dig levels verified.");
