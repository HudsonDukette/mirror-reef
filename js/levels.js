/* Mirror Reef - 26 hand-made levels.
   Tiles: . empty  # rock  - \ | / mirror  S splitter(\)  T splitter(/)  ^ > v < emitter  P prism
   A mover path lists empty cells the drifting prism visits, one step after every tap.
   par = fewest taps. tools/solve.js checks every level and its par. */
(function (root) {
  'use strict';

  root.MirrorLevels = [
    { id: 1, name: 'First Light', par: 2, hint: 'Tap a mirror to turn it 45°. Light the prism.',
      grid: [
        '.....',
        '..P..',
        '.>\\..',
        '.....',
        '.....'
      ] },
    { id: 2, name: 'Double Turn', par: 4, hint: 'Each tap turns a tile 45°. Light every prism.',
      grid: [
        '......',
        'P./...',
        '.>\\...',
        '......',
        '......'
      ] },
    { id: 3, name: 'Around the Rocks', par: 6, hint: 'Rocks stop the beam. Route around them.',
      grid: [
        '......',
        '.\\../.',
        '>\\##..',
        '....P.',
        '......'
      ] },
    { id: 4, name: 'Twin Lights', par: 4, hint: 'Light passes through a prism. Chain them.',
      grid: [
        '.......',
        '.......',
        '..\\P...',
        '..P....',
        '>.\\....',
        '.......'
      ] },
    { id: 5, name: 'Cross Current', par: 6, hint: 'Some prisms sit behind a corner.',
      grid: [
        '.......',
        '.......',
        '.\\/.#..',
        '>.\\....',
        '.P.....',
        '.P.....',
        '.......'
      ] },
    { id: 6, name: 'Split', par: 4, hint: 'A splitter sends light two ways.',
      grid: [
        '.......',
        '.......',
        '.......',
        '.>T.TP.',
        '.......',
        '..P.P..',
        '.......'
      ] },
    { id: 7, name: 'Fork in the Path', par: 4, hint: 'Splitters turn 45° too.',
      grid: [
        '.......',
        '.......',
        '.......',
        '.>T...P',
        '../..P.',
        '.......'
      ] },
    { id: 8, name: 'Return', par: 6, hint: 'Send the beams round the bend.',
      grid: [
        '.......',
        '.......',
        '.......',
        '.>T..P.',
        '....P..',
        '../.\\..',
        '.......'
      ] },
    { id: 9, name: 'Narrow Pass', par: 6, hint: 'Rocks block light. Find the open path.',
      grid: [
        '........',
        '........',
        '..#.....',
        '.....P..',
        '>./.#...',
        '../..SP.',
        '........'
      ] },
    { id: 10, name: 'Glass Garden', par: 6, hint: 'One splitter, three prisms.',
      grid: [
        '......',
        '..#...',
        '.P/...',
        '>.S./.',
        '....P.',
        '....P.'
      ] },
    { id: 11, name: 'Narrows', par: 6, hint: 'Two splitters, one mirror.',
      grid: [
        '........',
        '....P...',
        '........',
        '.>T.S.P.',
        '.#...#..',
        '../...P.',
        '........'
      ] },
    { id: 12, name: 'Coral Gate', par: 6, hint: 'One beam, four prisms.',
      grid: [
        '......',
        '.PP...',
        '.PP...',
        './T...',
        '......',
        '>.\\.#.',
        '......'
      ] },
    { id: 13, name: 'Drift', par: 4, hint: 'New: the drifting prism moves one step after every tap.',
      grid: [
        '.......',
        '..\\...P',
        '..P....',
        '>.\\....',
        '.......'
      ],
      movers: [[[4,1],[4,0],[5,0],[5,1]]] },
    { id: 14, name: 'Tide Walker', par: 4, hint: 'Watch where the prism will be next.',
      grid: [
        '.......',
        '.......',
        '..\\P...',
        '..P....',
        '>.\\....',
        '.......'
      ],
      movers: [[[4,2],[4,1],[5,1],[5,2]]] },
    { id: 15, name: 'Current', par: 4, hint: 'Split the light, then time the drift.',
      grid: [
        '.......',
        '.......',
        '.>T...P',
        '../PP..',
        '.......'
      ],
      movers: [[[4,2],[5,2],[5,1],[4,1]]] },
    { id: 16, name: 'Drift Net', par: 4, hint: 'The drift crosses the beam. Count your taps.',
      grid: [
        '........',
        '........',
        '..#.....',
        '....#...',
        '>./....#',
        '../P...P'
      ],
      movers: [[[4,5],[4,4],[5,4],[5,5]]] },
    { id: 17, name: 'Ebb and Flow', par: 4, hint: 'Two branches, one drifting prism.',
      grid: [
        '........',
        '>./.#...',
        '........',
        '..T...PP',
        '..P.....',
        '..#.....',
        '........'
      ],
      movers: [[[4,3],[4,2],[5,2],[5,3]]] },
    { id: 18, name: 'Rising Tide', par: 4, hint: 'Turn the beam up the reef.',
      grid: [
        '.......',
        '.P.#...',
        '.......',
        '.S....P',
        '.P.....',
        '>\\.....'
      ],
      movers: [[[4,3],[4,2],[5,2],[5,3]]] },
    { id: 19, name: 'Coral Labyrinth', par: 10, hint: 'Five prisms, five tiles.',
      grid: [
        '>./..#.',
        '....P.#',
        '..T.\\..',
        '..P....',
        '../.TP.',
        '....P..',
        '....P..'
      ] },
    { id: 20, name: 'Driftwood', par: 6, hint: 'Climb the reef, then ride the drift.',
      grid: [
        '.......',
        '.....#.',
        '.P/....',
        '..P....',
        '..S...P',
        '.......',
        '>.\\....'
      ],
      movers: [[[4,3],[5,3],[5,4],[4,4]]] },
    { id: 21, name: 'Undertow', par: 6, hint: 'Two splits and a slow drift.',
      grid: [
        '........',
        '........',
        '.P/.....',
        '.#......',
        '>.S.T..P',
        '....P...',
        '....P.#.',
        '........'
      ],
      movers: [[[5,5],[6,5],[6,4],[5,4]]] },
    { id: 22, name: 'Deep Blue', par: 8, hint: 'A fountain of light.',
      grid: [
        '..P.....',
        '..P.....',
        '........',
        '..S.T.P.',
        '....P.#.',
        '..S..P/.',
        '......P.',
        '..^.....'
      ] },
    { id: 23, name: 'Night Current', par: 6, hint: 'Timing is everything.',
      grid: [
        '........',
        'P./.....',
        '..P.....',
        '..S....P',
        '.....#..',
        '>.\\.....'
      ],
      movers: [[[4,2],[5,2],[5,3],[4,3]]] },
    { id: 24, name: 'Mirror Reef', par: 8, hint: 'Every prism. Every beam. The whole reef.',
      grid: [
        '........',
        '.P/.....',
        '........',
        '..P.....',
        '..S....P',
        '..P.....',
        '..S...P.',
        '........',
        '>.\\.....'
      ],
      movers: [[[4,6],[4,5],[5,5],[5,6]],[[4,4],[4,3],[5,3],[5,4]]] },
    { id: 25, name: 'Rockfall Reef', par: 8, hint: 'Three rocks fell on the reef. Same prisms, less room.',
      grid: [
        '........',
        '.P/.....',
        '........',
        '..P.....',
        '#.S....P',
        '..P...#.',
        '..S...P.',
        '#.......',
        '>.\\.....'
      ],
      movers: [[[4,6],[4,5],[5,5],[5,6]],[[4,4],[4,3],[5,3],[5,4]]] },
    { id: 26, name: 'Cross Seas', par: 7, hint: 'Two emitters. Light every prism.',
      grid: [
        '..P.v..P',
        '..-.....',
        '........',
        '>.S....S',
        '....-..P',
        '........',
        '....../.'
      ] }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
