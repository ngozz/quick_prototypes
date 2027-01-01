# Quick Prototypes

Small web games for trying out gameplay ideas. Play them at https://ngozz.github.io/quick_prototypes/, or open `index.html` in a browser. There is no server or build step.

## Structure

```
index.html          home screen
prototypes.js       the list of games it shows
404.html            sends links from before the move to the right game
sw.js, fresh.js     make browsers check for a new version on every load
prototypes/<id>/
  index.html        the game
  cover.webp        its picture on the home screen
```

Anything else a game needs (scripts, source art, tools) stays in its own folder.

## Add a prototype

1. Create `prototypes/<id>/index.html`. Put `<script src="../../fresh.js"></script>` before `</body>` so updates show at once.
2. Add a square `cover.webp`, about 640 px wide.
3. Add an entry to `prototypes.js`. The game with the newest date is featured at the top.

## Always show the newest version

GitHub Pages tells browsers to keep files for 10 minutes, so after a push a normal refresh can still show the old game. Two small files fix that:

- `sw.js` is a service worker: a script the browser keeps running between the page and the server. For every file, on every load, it makes the browser ask GitHub "has this changed?" Unchanged files are not downloaded again, so loading stays fast. Without internet it uses the saved copy.
- `fresh.js` turns `sw.js` on. Every page loads it.

To use it on another GitHub Pages site:

1. Copy `sw.js` and `fresh.js` next to the main `index.html`. Keep them together at the top of the site, because `sw.js` only covers its own folder and the folders inside it.
2. Put `<script src="fresh.js"></script>` before `</body>` on every page. Pages in subfolders need the path up to it, such as `../../fresh.js`.
3. Push, then open the site once to turn it on. That first visit can still show an old copy. From the next load on, it is always the newest.

Good to know:

- GitHub needs about a minute after a push to publish. Refreshing before that shows the old version.
- A page that is already open does not change by itself. It has to be refreshed.
- It only works on a website (https or localhost), not when a file is opened straight from disk.
- To check that it is on, open the browser's developer tools, then Application, then Service workers. `sw.js` should say "activated".

## Tools

- `prototypes/dam_break/tools/check_levels.js` plays every Lava Break level without graphics and reports the fewest bombs needed, how often a careless and a sensible player win, and how many monsters are left when they lose. Run it with Node after changing a level or the rules in `sim.js`. It takes up to a minute a level, so give it a level number and run several at once.
- `prototypes/dam_break/tools/check_small.js` does the same for the levels with small bombs (11 and up): it plays them like an average and a sharp player and reports how many bombs each one used. `node check_small.js LEVEL GAMES FIRST_GAME`, with `SHOW=1` it tells what every bomb did. The simulated players waste more bombs at the end of a level than people do.
- `prototypes/fire_strike/tools/` has the same checks for the new Fire Strike as `prototypes/burn_down/tools/` below for the old one, and `check_layers.js`, which finds houses and soldiers on an edge and tells which houses fire can reach. Run it with Node after changing a level.
- `prototypes/burn_down/tools/check_edge.js` plays Fire Strike games and looks for planks, trees or parts inside the island, planks that float, and things that vanish in view. Run it with Node, with a level number, after changing the island or how things fall.
- `prototypes/burn_down/tools/check_physics.js` plays Fire Strike games and measures how deep and how long falling parts overlap anything. It should report 0 deep overlaps. Run it with Node after changing how things fall in `sim.js` or `solid.js`.
- `prototypes/burn_down/tools/check_fireworks.js` fires the same shot at every firework drum with many seeds and lists what the rockets go for. Each drum should show nearly the same list every time. Run it with Node, with a level number, after changing the fireworks or a level that has them.
- `prototypes/burn_down/tools/check_levels.js` plays every Fire Strike level without graphics and reports the fewest shots needed, how often a careless and a sensible player win, and how many soldiers are left when they lose. Run it with Node after changing a level or the rules in `sim.js`.
- `prototypes/dart_pop/tools/check_levels.js` plays every Dart Pop level without graphics. It checks that nobody ever overlaps, that darts stay inside and that the aim preview is exact, and reports the fewest darts needed and how often three kinds of player win. Run it with Node after changing a level or the rules in `sim.js`.
- `prototypes/wood_puzzle/tools/build_level.py` cuts `source/portrait.png` into pieces and generates a pile that can be won.
- `prototypes/lantern/check_winnable.py` checks whether every Lantern level can be solved.
- `prototypes/one_thread/tools/check_levels.js` finds the least thread that finishes each One Thread picture and how often two simple players win. Run it with Node after changing a picture or the rules in `sim.js`.
- `prototypes/lantern_garden/tools/check_levels.js` tries every way to play each Lantern Garden level and lists the ways that win. Run it with Node after changing a level or the rules in `sim.js`.
- `prototypes/snap_band/tools/check_levels.js` plays every Snap Band level with a planning, a sensible and a careless player and reports how often each wins. Run it with Node after changing a level or the rules in `sim.js`.
- `prototypes/big_catch/tools/check_levels.js` finds the fewest hooks that clear each Big Catch pond and how often careless players manage it. Run it with Node after changing a pond or the rules in `sim.js`.
- `prototypes/leaky_boat/tools/check_levels.js` finds a way to save every Leaky Boat level and reports how often different kinds of player win. Run it with Node after changing a level or the rules in `sim.js`.
- `prototypes/inkfold/tools/check_levels.js` tries every way to fold each Inkfold level and reports how many win, and how many wrong folds look tempting. It also checks that the preview matches the real fold. Run it with Node after changing a level or the rules in `sim.js`.
- `prototypes/blast_yard/tools/check_winnable.js` plays every Blast Yard level many times without graphics and reports the fewest bombs that won. Run it with Node after changing a level or the numbers in `sim.js`.
