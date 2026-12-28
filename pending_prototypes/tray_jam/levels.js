(function(root) {
  const LEVELS = [
    {
      id: 1,
      name: "1. Corner Rush",
      w: 4, h: 4,
      trayCap: 5,
      crates: [
        { id: 1, x: 0, y: 0, len: 1, dir: "h", color: "R" },
        { id: 2, x: 1, y: 0, len: 1, dir: "h", color: "T" },
        { id: 3, x: 2, y: 0, len: 1, dir: "v", color: "R" },
        { id: 4, x: 3, y: 0, len: 1, dir: "v", color: "T" },
        { id: 5, x: 0, y: 1, len: 1, dir: "v", color: "A" },
        { id: 6, x: 1, y: 1, len: 1, dir: "h", color: "R" },
        { id: 7, x: 2, y: 1, len: 1, dir: "h", color: "A" },
        { id: 8, x: 3, y: 1, len: 1, dir: "v", color: "T" },
        { id: 9, x: 1, y: 2, len: 1, dir: "v", color: "A" }
      ]
    },
    {
      id: 2,
      name: "2. Cross Dock",
      w: 4, h: 4,
      trayCap: 5,
      crates: [
        { id: 1, x: 0, y: 0, len: 2, dir: "h", color: "A" },
        { id: 2, x: 2, y: 0, len: 1, dir: "v", color: "R" },
        { id: 3, x: 3, y: 0, len: 1, dir: "v", color: "T" },
        { id: 4, x: 0, y: 1, len: 1, dir: "v", color: "R" },
        { id: 5, x: 1, y: 1, len: 1, dir: "h", color: "T" },
        { id: 6, x: 2, y: 1, len: 1, dir: "h", color: "A" },
        { id: 7, x: 3, y: 1, len: 2, dir: "v", color: "R" },
        { id: 8, x: 0, y: 2, len: 1, dir: "h", color: "T" },
        { id: 9, x: 1, y: 2, len: 1, dir: "v", color: "A" },
        { id: 10, x: 0, y: 3, len: 1, dir: "v", color: "V" },
        { id: 11, x: 1, y: 3, len: 1, dir: "h", color: "V" },
        { id: 12, x: 2, y: 3, len: 1, dir: "h", color: "V" }
      ]
    },
    {
      id: 3,
      name: "3. Tight Lane",
      w: 5, h: 4,
      trayCap: 5,
      walls: [[2, 1]],
      crates: [
        { id: 1, x: 0, y: 0, len: 1, dir: "h", color: "R" },
        { id: 2, x: 1, y: 0, len: 1, dir: "v", color: "A" },
        { id: 3, x: 2, y: 0, len: 1, dir: "v", color: "T" },
        { id: 4, x: 3, y: 0, len: 1, dir: "h", color: "R" },
        { id: 5, x: 4, y: 0, len: 1, dir: "v", color: "V" },
        { id: 6, x: 0, y: 1, len: 1, dir: "v", color: "T" },
        { id: 7, x: 1, y: 1, len: 1, dir: "v", color: "R" },
        { id: 8, x: 3, y: 1, len: 1, dir: "h", color: "A" },
        { id: 9, x: 4, y: 1, len: 1, dir: "v", color: "A" },
        { id: 10, x: 1, y: 2, len: 1, dir: "h", color: "V" },
        { id: 11, x: 2, y: 2, len: 1, dir: "v", color: "T" },
        { id: 12, x: 3, y: 2, len: 1, dir: "h", color: "V" }
      ]
    },
    {
      id: 4,
      name: "4. Freight Yard",
      w: 5, h: 5,
      trayCap: 5,
      crates: [
        { id: 1, x: 0, y: 0, len: 2, dir: "h", color: "T" },
        { id: 2, x: 2, y: 0, len: 1, dir: "v", color: "V" },
        { id: 3, x: 3, y: 0, len: 2, dir: "h", color: "R" },
        { id: 4, x: 0, y: 1, len: 1, dir: "h", color: "A" },
        { id: 5, x: 1, y: 1, len: 1, dir: "v", color: "R" },
        { id: 6, x: 2, y: 1, len: 1, dir: "h", color: "T" },
        { id: 7, x: 3, y: 1, len: 1, dir: "v", color: "A" },
        { id: 8, x: 4, y: 1, len: 1, dir: "h", color: "V" },
        { id: 9, x: 1, y: 2, len: 1, dir: "h", color: "V" },
        { id: 10, x: 2, y: 2, len: 1, dir: "v", color: "R" },
        { id: 11, x: 3, y: 2, len: 1, dir: "h", color: "T" },
        { id: 12, x: 2, y: 3, len: 1, dir: "v", color: "A" },
        { id: 13, x: 0, y: 3, len: 1, dir: "h", color: "R" },
        { id: 14, x: 4, y: 3, len: 1, dir: "v", color: "R" },
        { id: 15, x: 1, y: 4, len: 2, dir: "h", color: "R" }
      ]
    },
    {
      id: 5,
      name: "5. Port Lockdown",
      w: 5, h: 5,
      trayCap: 5,
      walls: [[2, 2]],
      crates: [
        { id: 1, x: 0, y: 0, len: 1, dir: "v", color: "V" },
        { id: 2, x: 1, y: 0, len: 1, dir: "h", color: "R" },
        { id: 3, x: 2, y: 0, len: 1, dir: "v", color: "A" },
        { id: 4, x: 3, y: 0, len: 1, dir: "h", color: "T" },
        { id: 5, x: 4, y: 0, len: 1, dir: "v", color: "R" },
        { id: 6, x: 0, y: 1, len: 1, dir: "h", color: "T" },
        { id: 7, x: 1, y: 1, len: 1, dir: "v", color: "V" },
        { id: 8, x: 3, y: 1, len: 1, dir: "v", color: "A" },
        { id: 9, x: 4, y: 1, len: 1, dir: "h", color: "V" },
        { id: 10, x: 0, y: 2, len: 1, dir: "h", color: "A" },
        { id: 11, x: 1, y: 2, len: 1, dir: "h", color: "R" },
        { id: 12, x: 3, y: 2, len: 1, dir: "h", color: "T" },
        { id: 13, x: 4, y: 2, len: 1, dir: "h", color: "A" },
        { id: 14, x: 1, y: 3, len: 1, dir: "v", color: "T" },
        { id: 15, x: 2, y: 3, len: 1, dir: "v", color: "R" },
        { id: 16, x: 3, y: 3, len: 1, dir: "v", color: "T" },
        { id: 17, x: 1, y: 4, len: 1, dir: "h", color: "A" },
        { id: 18, x: 3, y: 4, len: 1, dir: "h", color: "T" },
        { id: 19, x: 0, y: 4, len: 1, dir: "h", color: "A" },
        { id: 20, x: 2, y: 4, len: 1, dir: "h", color: "R" },
        { id: 21, x: 4, y: 4, len: 1, dir: "v", color: "R" }
      ]
    }
  ];

  if (typeof module !== "undefined" && module.exports) module.exports = { LEVELS };
  else root.TRAY_JAM_LEVELS = LEVELS;
})(typeof window !== "undefined" ? window : globalThis);
