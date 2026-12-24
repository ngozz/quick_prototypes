/* The pictures. Each one is made by hand. Points are written xy on a grid 7 wide (0 to 6) and 8 high (0 to 7).

   lines     paths to sew in the first color. '30 12 36' is a line from 3,0 to 1,2 and another on to 3,6
   second    paths in the second color
   patches   { lines, area, felt, second }  has to be finished once it is started
   buttons   [x, y, size]  thread behind the cloth can't pass under them
   thread    how much is on the spool. The checker says how little would do
   colors    thread colors. fill, face, move: what the finished picture looks like
   After changing a picture run: node tools/check_levels.js */
(function () {
  const LEVELS = [
    // Loose lines: just go around
    { name: 'Sun', tip: 'Drag along each line to sew it.', thread: 50, colors: ['#ffce4a'], move: 'beat',
      lines: ['31 30', '51 60', '53 63', '55 66', '35 36', '15 06', '13 03', '11 00'],
      fill: [['#f2a93b', 3, 3, 1.55]], face: [3, 3, 1] },

    // Lines that touch: come up through another hole
    { name: 'Kite', tip: 'The thread also runs behind the cloth. Short trips save thread.', thread: 54, colors: ['#ff7d6e'], move: 'sway',
      lines: ['30 12 36 52 30', '30 32 36', '12 32 52'],
      fill: [['#c9483f', '30 12 32'], ['#e8a13c', '30 52 32'], ['#e8a13c', '12 32 36'], ['#c9483f', '52 32 36']] },

    { name: 'Home', tip: 'Watch the spool. Which end should you start from?', thread: 56, colors: ['#8fd0ff'], move: 'beat',
      lines: ['13 31 53 13', '13 16 56 53', '26 24 34 36'],
      fill: [['#c2574a', '13 31 53'], ['#5a7fa6', '13 53 56 16'], ['#e9b04e', '24 34 36 26']] },

    // The button closes the short way across
    { name: 'Daisy', tip: 'Thread can’t pass behind a button.', thread: 42, colors: ['#ffd9ec'], move: 'sway', buttons: [[3, 3, .8]],
      lines: ['30 42 63 44 36 24 03 22 30', '36 37'],
      fill: [['#c76d98', '30 42 63 44 36 24 03 22']] },

    { name: 'Little Car', tip: 'Two buttons for wheels. Plan which side you finish on.', thread: 42, colors: ['#ffb45e'], move: 'drive', buttons: [[1, 5, .8], [5, 5, .8]],
      lines: ['04 03 13 21 41 53 63 64', '31 33', '13 53', '25 45'],
      fill: [['#b8533e', '04 03 63 64 65 05'], ['#7fb0c9', '13 21 41 53']] },

    // A new thread costs a knot but starts anywhere, so changing color is also a way to jump
    { name: 'Tulip', tip: 'Another color needs a new thread. It costs a small knot, but it can start anywhere.', thread: 48, colors: ['#ff6f91', '#7bd67f'], move: 'sway',
      lines: ['10 13 34 53 50 32 10'], second: ['34 37', '37 15 36', '37 55 36'],
      fill: [['#b93d62', '10 13 34 53 50 32'], ['#3f8a50', '37 15 36'], ['#3f8a50', '37 55 36']] },

    { name: 'Winter Tree', tip: 'Change color when it saves you a long trip.', thread: 50, colors: ['#74d992', '#ffd45c'], move: 'twinkle',
      lines: ['30 12 22 05 65 42 52 30', '35 37'], second: ['21 41', '23 43', '14 34', '44 54'],
      fill: [['#2f7a4e', '30 12 22 05 65 42 52']] },

    // Once you start a patch you are locked in, so where you enter and leave matters
    { name: 'Love Letter', tip: 'A patch has to be finished once you start it. Think about where you come out.', thread: 73, colors: ['#f3e3c3', '#ff7d8f'], move: 'beat',
      lines: ['01 61 66 06 01', '06 25', '66 45'], patches: [{ lines: ['33 22 13 35 53 42 33'], area: '33 22 13 35 53 42', felt: '#7c2b3c' }],
      fill: [['#8a7357', '01 61 66 06'], ['#d9455f', '33 22 13 35 53 42']] },

    { name: 'Owl', tip: 'Big eyes in the way, and a patch on the belly.', thread: 49, colors: ['#e9c08c'], move: 'beat', buttons: [[2, 2, .55], [4, 2, .55]],
      lines: ['10 21 41 50 55 37 15 10', '33 34'], patches: [{ lines: ['24 35 44', '25 36 45'], area: '24 44 45 36 25', felt: '#6b4a35' }],
      fill: [['#7a5236', '10 21 41 50 55 37 15'], ['#c08d58', '24 44 45 36 25']] },

    { name: 'Night Sail', tip: 'Colors, a button and a patch. Take your time.', thread: 54, colors: ['#7cc4ff', '#ffd98a'], move: 'boat', buttons: [[3, 6, .6]],
      lines: ['05 65 57 17 05', '35 30'], second: ['30 04 34'], patches: [{ lines: ['31 64 34', '43 53'], second: true, area: '31 64 34', felt: '#6d5430' }],
      fill: [['#2f6697', '05 65 57 17'], ['#d9a94e', '30 04 34'], ['#c4783e', '31 64 34']] },
  ];
  if (typeof module !== 'undefined') module.exports = LEVELS; else window.LEVELS = LEVELS;
})();
