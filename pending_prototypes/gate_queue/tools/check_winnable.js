const sim = require("../sim.js");
const { LEVELS } = require("../levels.js");

function bfs(lvl) {
  const start = sim.createState({ ...lvl, moves: 60 });
  const q = [{ st: start, dist: 0 }];
  const seen = new Set();
  const stateKey = s => s.queueIdx + "|" + s.blocks.map(b => `${b.id}:${b.x},${b.y}`).sort().join(";");
  seen.add(stateKey(start));
  let visited = 0;
  while (q.length > 0 && visited < 40000) {
    visited++;
    const { st, dist } = q.shift();
    if (st.status === "won") return dist;
    for (const b of st.blocks) {
      for (const dir of ["U", "D", "L", "R"]) {
        const nxt = sim.cloneState(st);
        const res = sim.moveBlock(nxt, b.id, dir);
        if (!res.ok) continue;
        if (nxt.status === "won") return dist + 1;
        const k = stateKey(nxt);
        if (!seen.has(k)) {
          seen.add(k);
          q.push({ st: nxt, dist: dist + 1 });
        }
      }
    }
  }
  return -1;
}

let allOk = true;
for (const lvl of LEVELS) {
  const minMoves = bfs(lvl);
  const ok = minMoves > 0 && minMoves <= lvl.moves;
  if (!ok) allOk = false;
  console.log(`${ok ? "PASS" : "FAIL"} L${lvl.id} ${lvl.name}: minMoves=${minMoves}, budget=${lvl.moves}, queue=${lvl.queue.join("->")}`);
}
if (!allOk) process.exit(1);
console.log("All Gate Queue levels verified.");
