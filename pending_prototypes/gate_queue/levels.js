(function(root) {
  const LEVELS = [
    {
      id: 1,
      name: "1. First Boarding",
      w: 4, h: 4,
      exitX: 1,
      moves: 7,
      walls: [[0, 0], [3, 0]],
      queue: ["T", "R"],
      blocks: [
        { id: 1, x: 1, y: 0, color: "R" },
        { id: 2, x: 1, y: 1, color: "T" }
      ]
    },
    {
      id: 2,
      name: "2. Three in Line",
      w: 4, h: 4,
      exitX: 2,
      moves: 11,
      walls: [[0, 0], [3, 1]],
      queue: ["A", "T", "R"],
      blocks: [
        { id: 1, x: 2, y: 0, color: "R" },
        { id: 2, x: 2, y: 1, color: "T" },
        { id: 3, x: 1, y: 2, color: "A" }
      ]
    },
    {
      id: 3,
      name: "3. Side Track",
      w: 4, h: 4,
      exitX: 1,
      moves: 10,
      walls: [[0, 1], [3, 2]],
      queue: ["T", "A", "R"],
      blocks: [
        { id: 1, x: 1, y: 0, color: "A" },
        { id: 2, x: 2, y: 0, color: "R" },
        { id: 3, x: 1, y: 2, color: "T" }
      ]
    },
    {
      id: 4,
      name: "4. Rush Order",
      w: 4, h: 4,
      exitX: 1,
      moves: 17,
      walls: [[0, 0], [3, 0], [2, 2]],
      queue: ["V", "R", "T", "A"],
      blocks: [
        { id: 1, x: 1, y: 0, color: "R" },
        { id: 2, x: 1, y: 1, color: "A" },
        { id: 3, x: 2, y: 1, color: "T" },
        { id: 4, x: 0, y: 2, color: "V" }
      ]
    },
    {
      id: 5,
      name: "5. Express Gate",
      w: 4, h: 4,
      exitX: 2,
      moves: 18,
      walls: [[0, 0], [3, 0], [1, 2]],
      queue: ["R", "V", "A", "T"],
      blocks: [
        { id: 1, x: 2, y: 0, color: "T" },
        { id: 2, x: 2, y: 1, color: "A" },
        { id: 3, x: 2, y: 2, color: "V" },
        { id: 4, x: 2, y: 3, color: "R" }
      ]
    }
  ];

  if (typeof module !== "undefined" && module.exports) module.exports = { LEVELS };
  else root.GATE_QUEUE_LEVELS = LEVELS;
})(typeof window !== "undefined" ? window : globalThis);
