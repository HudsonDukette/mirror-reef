# Mirror Reef

A calm light-beam puzzle for the browser. Tap the glass tiles, turn the cyan beam, and light every prism on the seabed. Version 1.3.

26 hand-made levels. Works with mouse and touch. One small set of files. No build step, no libraries, no network calls. It runs offline from a folder.

![Mirror Reef cover](art/cover.png)

## Play

- **Download:** grab [`mirror-reef.zip`](mirror-reef.zip), unzip it, and open `index.html` in a browser.
- **Or from the repo:** open `index.html` directly. Nothing else is needed.

## How to play

- Tap a mirror or a splitter to turn it **45°**. Every tap counts as one move.
- Light the beam into **every prism** to clear the level. Light passes through prisms.
- **Rocks** stop the beam. **Splitters** send the beam two ways: straight on and off at an angle.
- A **drifting prism** (from level 13) moves one step along its dotted loop after every tap. Time your taps so it sits in the beam.
- **Moves** used and **par** (the fewest taps possible) are shown under the board.

### Stars

| Stars | Moves |
| ----- | ----- |
| 3 | Par or fewer |
| 2 | Par + 1 to par + 4 |
| 1 | More than par + 4 |

One slip costs four taps (a full 360° turn), so par + 4 is the "one mistake" line. Your best stars and best moves per level are saved in the browser (`localStorage`, key `mirror-reef-v1`).

### Controls

- Mouse: click a tile. Hover shows which tiles can turn.
- Touch: tap a tile.
- Keyboard: `R` restarts the level, `M` mutes sound, `Esc` goes back.
- The `♪` button in the top right mutes and unmutes. Sound is on by default.

## Levels

| # | Name | New idea |
| --- | --- | --- |
| 1 | First Light | Turn one mirror |
| 2 | Double Turn | Two mirrors |
| 3 | Around the Rocks | Rocks stop the beam |
| 4 | Twin Lights | Prisms let light pass: chain them |
| 5 | Cross Current | A corner of prisms |
| 6 | Split | First splitter |
| 7 | Fork in the Path | Rotate a splitter |
| 8 | Return | Splitter plus two mirrors |
| 9 | Narrow Pass | Rocks and a splitter |
| 10 | Glass Garden | One splitter, three prisms |
| 11 | Narrows | Two splitters, one mirror |
| 12 | Coral Gate | Four prisms from one beam |
| 13 | Drift | First drifting prism |
| 14 | Tide Walker | Two mirrors plus drift |
| 15 | Current | Splitter plus drift |
| 16 | Drift Net | Drift across a long beam |
| 17 | Ebb and Flow | Two branches, one drift |
| 18 | Rising Tide | Vertical beam plus drift |
| 19 | Coral Labyrinth | Five tiles, five prisms |
| 20 | Driftwood | Mirror climb, then drift |
| 21 | Undertow | Two splitters, one drift |
| 22 | Deep Blue | A fountain of split light |
| 23 | Night Current | Timing and turns |
| 24 | Mirror Reef | Finale: two drifting prisms, seven prisms total |
| 25 | Rockfall Reef | Level 24 with three rocks in the lanes |
| 26 | Cross Seas | Two emitters on one board |

Par values run from 2 to 10. Every level is checked by a breadth-first solver (`tools/solve.js`), so every par is the true minimum.

## Files

```
index.html          one page: title, level select, game, win and help overlays
css/style.css       deep navy and cyan styling, phone-first layout
js/engine.js        rules: mirror math, beam simulation, solver (no DOM)
js/levels.js        the 26 levels as small text grids
js/game.js          screen flow, canvas art, Web Audio sound, input, save data
art/                cover.png (630x500), screenshot-1..5.png (1280x720), extras
tools/solve.js      checks every level and its par: node tools/solve.js
tools/test-game.js  headless browser test (needs Playwright, not shipped in the zip)
mirror-reef.zip     the download: index.html, css/, js/, README.txt
```

## Art and sound

- All art is drawn in code with canvas shapes, gradients and glow. No images, no web fonts, no CDN.
- Palette: deep navy and cyan. No yellow, gold or amber anywhere.
- Sound is made with the Web Audio API: rotate tick, prism chime, level clear arpeggio, a soft "beam lost" tone, reset.

## Dev tools

```bash
node tools/solve.js              # verify all 26 levels, print par and counts
node tools/solve.js 17 --moves   # print level 17, its par and one solution
NODE_PATH=/path/to/node_modules node tools/test-game.js         # headless test
NODE_PATH=/path/to/node_modules SHOTS=1 node tools/test-game.js # test + refresh art/
```

`tools/test-game.js` opens `index.html` from disk (`file://`), plays all 26 levels with real mouse clicks, checks the win screen, stars, reset, mute, save data, and a phone-size run with touch taps. It fails on any console error or network request.

## License

Free to download and play. Please do not resell the game as your own.
