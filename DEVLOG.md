# Mirror Reef is out

New game up on my page: **Mirror Reef**. It is a light puzzle, and it is free to download.

## What it is

You get a light on a dark seabed and a grid of tiles. Tap a mirror and it turns 45°. The cyan beam moves with it. Light every prism on the board and the level is done.

That is the whole idea. Then I kept adding one small thing at a time:

- Levels 1 to 5: mirrors only. Some levels have two or three prisms, so one beam has to pass through all of them.
- Level 6 adds a **splitter**. It sends the light two ways: straight on and off at an angle.
- Rocks show up early. They stop the beam, so the light has to go around.
- Level 13 adds a **drifting prism**. It slides one step along its dotted loop after every tap. Now the order of your taps matters, not just the final mirror angles.

## What is in it

- 24 levels. Short, one idea each, a gentle climb.
- Moves used and par on the board. Clear a level in par moves or fewer for 3 stars. One slip costs four taps, so you get 2 stars up to par + 4.
- A soft cyan look. Deep navy, no hud clutter.
- Simple sound: rotate tick, prism chime, a little arpeggio when the level clears, and a low tone when you cut the beam. Mute button is in the corner, sound is on by default.
- Plays with mouse or touch, fits a phone screen, saves your stars.

## How it was built

No engine, no build step, no images. One `index.html`, one CSS file, three small JavaScript files. The board, the beam, the glow and the prisms are all canvas shapes and gradients. Sound is Web Audio.

I also wrote a small solver that searches every mirror setting for each level. It tells me the true par, and it caught two levels that could be solved faster than I planned. Every par in the game comes from that solver.

## Download

Get `mirror-reef.zip` from the page, unzip it, and open `index.html`. It works offline, straight from the folder.

If a level stops you, tell me which one. I read every comment.
