(function(root) {
  const LEVELS = [
    {
      id: 1,
      name: "1. First Vein",
      w: 5, h: 5,
      start: [0, 0],
      picks: 11,
      quota: 5,
      mines: [[3, 0], [4, 2], [1, 4]],
      gems: [[1, 1], [2, 2], [4, 1], [0, 4], [3, 4]]
    },
    {
      id: 2,
      name: "2. Shallow Shaft",
      w: 5, h: 5,
      start: [2, 2],
      picks: 11,
      quota: 6,
      mines: [[0, 1], [4, 1], [1, 4], [3, 3]],
      gems: [[0, 0], [2, 0], [4, 0], [0, 3], [4, 3], [2, 4]]
    },
    {
      id: 3,
      name: "3. Blast Pocket",
      w: 6, h: 6,
      start: [0, 0],
      picks: 15,
      quota: 8,
      mines: [[4, 0], [2, 2], [5, 2], [1, 4], [3, 4], [5, 5]],
      gems: [[1, 1], [3, 1], [5, 0], [0, 3], [3, 3], [4, 3], [0, 5], [4, 5]]
    },
    {
      id: 4,
      name: "4. Fault Line",
      w: 6, h: 6,
      start: [0, 5],
      picks: 16,
      quota: 9,
      mines: [[1, 0], [3, 1], [5, 1], [2, 2], [4, 3], [1, 3], [5, 4]],
      gems: [[0, 0], [2, 0], [4, 0], [5, 2], [0, 2], [3, 3], [2, 4], [4, 5], [5, 5]]
    },
    {
      id: 5,
      name: "5. Core Vault",
      w: 7, h: 6,
      start: [0, 0],
      picks: 19,
      quota: 11,
      mines: [[3, 0], [6, 0], [2, 2], [4, 2], [1, 3], [5, 3], [3, 4], [6, 4], [1, 5]],
      gems: [[2, 0], [5, 0], [1, 1], [4, 1], [6, 2], [0, 3], [3, 3], [2, 4], [5, 4], [0, 5], [4, 5]]
    }
  ];

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { LEVELS };
  } else {
    root.MINE_DIG_LEVELS = LEVELS;
  }
})(typeof window !== "undefined" ? window : globalThis);
