/* Mirror Reef - game rules.
   Pure logic, no DOM. Loads in the browser and in Node (for the solver). */
(function (root) {
  'use strict';

  var DX = [0, 1, 0, -1];                 // N, E, S, W
  var DY = [-1, 0, 1, 0];
  var DIR_CHARS = '^>v<';
  var ORI_CHARS = ['-', '\\', '|', '/'];  // each tap turns a tile clockwise by 45 degrees

  /* Reflect a beam direction (0-3) off a mirror at orientation ori (0-3). */
  function reflect(ori, dir) {
    var dx = DX[dir], dy = DY[dir], rx, ry;
    if (ori === 0)      { rx = dx;  ry = -dy; }  //  -
    else if (ori === 1) { rx = dy;  ry = dx;  }  //  \
    else if (ori === 2) { rx = -dx; ry = dy;  }  //  |
    else                { rx = -dy; ry = -dx; }  //  /
    for (var d = 0; d < 4; d++) if (DX[d] === rx && DY[d] === ry) return d;
    return dir;
  }

  function lcm(a, b) {
    var x = a, y = b;
    while (y) { var t = x % y; x = y; y = t; }
    return a / x * b;
  }

  /* Turn level text into a level object. Tile characters:
     .  empty            #  rock (stops light)
     - \ | /  mirror     S  splitter (\), T  splitter (/)
     ^ > v <  emitter    P  prism
     movers: list of paths, each a list of [x, y] cells, all empty (.) */
  function parse(def) {
    var grid = def.grid;
    var h = grid.length, w = grid[0].length;
    var level = {
      id: def.id, name: def.name, hint: def.hint || '', w: w, h: h, par: def.par,
      rot: [], rotAt: {}, emitters: [], prisms: [], movers: [], rocks: []
    };
    for (var y = 0; y < h; y++) {
      var row = grid[y];
      if (row.length !== w) throw new Error('Level ' + def.id + ': row ' + y + ' has wrong width');
      for (var x = 0; x < w; x++) {
        var ch = row.charAt(x), k = y * w + x;
        var oi = ORI_CHARS.indexOf(ch);
        if (oi >= 0) {
          level.rotAt[k] = level.rot.length;
          level.rot.push({ x: x, y: y, kind: 'mirror', ori: oi });
        } else if (ch === 'S' || ch === 'T') {
          level.rotAt[k] = level.rot.length;
          level.rot.push({ x: x, y: y, kind: 'split', ori: ch === 'S' ? 1 : 3 });
        } else if (DIR_CHARS.indexOf(ch) >= 0) {
          level.emitters.push({ x: x, y: y, dir: DIR_CHARS.indexOf(ch) });
        } else if (ch === 'P') {
          level.prisms.push({ x: x, y: y });
        } else if (ch === '#') {
          level.rocks.push({ x: x, y: y });
        } else if (ch !== '.' && ch !== ' ') {
          throw new Error('Level ' + def.id + ': unknown tile "' + ch + '"');
        }
      }
    }
    var period = 1;
    (def.movers || []).forEach(function (path) {
      if (!path.length) throw new Error('Level ' + def.id + ': empty mover path');
      var seen = {};
      path.forEach(function (p) {
        var k = p[1] * w + p[0];
        if (p[0] < 0 || p[1] < 0 || p[0] >= w || p[1] >= h) throw new Error('Level ' + def.id + ': mover off board');
        if (grid[p[1]].charAt(p[0]) !== '.') throw new Error('Level ' + def.id + ': mover path must use empty cells');
        if (seen[k]) throw new Error('Level ' + def.id + ': mover path repeats a cell');
        seen[k] = true;
      });
      period = lcm(period, path.length);
      level.movers.push({
        path: path.map(function (p) { return { x: p[0], y: p[1] }; })
      });
    });
    level.period = period;
    level.prismCount = level.prisms.length + level.movers.length;
    return level;
  }

  /* Fire every emitter and return the beams, lit prisms and win state.
     oris: orientation per rotatable tile. phase: current mover step. */
  function simulate(level, oris, phase) {
    var w = level.w, h = level.h;
    var lit = new Array(level.prismCount).fill(false);
    var segs = [];
    var moversAt = {}, staticAt = {}, rockAt = {}, emitAt = {};
    var i;
    for (i = 0; i < level.movers.length; i++) {
      var path = level.movers[i].path, p = path[phase % path.length];
      moversAt[p.y * w + p.x] = i;
    }
    for (i = 0; i < level.prisms.length; i++) staticAt[level.prisms[i].y * w + level.prisms[i].x] = i;
    for (i = 0; i < level.rocks.length; i++) rockAt[level.rocks[i].y * w + level.rocks[i].x] = true;
    for (i = 0; i < level.emitters.length; i++) emitAt[level.emitters[i].y * w + level.emitters[i].x] = true;

    var seen = {};
    var rays = level.emitters.map(function (e) {
      return { x: e.x, y: e.y, px: e.x + 0.5, py: e.y + 0.5, dir: e.dir };
    });
    var steps = 0, limit = w * h * 8 + 16;
    while (rays.length && steps++ < limit) {
      var r = rays.pop();
      var x = r.x, y = r.y, px = r.px, py = r.py, dir = r.dir;
      for (;;) {
        var dx = DX[dir], dy = DY[dir];
        var nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) {
          segs.push({ x1: px, y1: py, x2: dx > 0 ? w : dx < 0 ? 0 : px, y2: dy > 0 ? h : dy < 0 ? 0 : py });
          break;
        }
        var cx = nx + 0.5, cy = ny + 0.5, k = ny * w + nx, sk = k * 4 + dir;
        if (seen[sk]) { segs.push({ x1: px, y1: py, x2: cx, y2: cy }); break; }
        seen[sk] = true;
        var ri = level.rotAt[k];
        if (ri !== undefined) {
          segs.push({ x1: px, y1: py, x2: cx, y2: cy });
          var nd = reflect(oris[ri], dir);
          px = cx; py = cy; x = nx; y = ny;
          /* A splitter sends a second beam off at an angle; the first beam goes straight on. */
          if (level.rot[ri].kind === 'split') rays.push({ x: nx, y: ny, px: cx, py: cy, dir: nd });
          else dir = nd;
          continue;
        }
        if (moversAt[k] !== undefined) lit[level.prisms.length + moversAt[k]] = true;
        if (staticAt[k] !== undefined) lit[staticAt[k]] = true;
        if (rockAt[k] || emitAt[k]) { segs.push({ x1: px, y1: py, x2: cx, y2: cy }); break; }
        x = nx; y = ny;
      }
    }
    var count = 0;
    for (i = 0; i < lit.length; i++) if (lit[i]) count++;
    return { lit: lit, segs: segs, litCount: count, won: count === lit.length };
  }

  /* Breadth-first search for the fewest taps. Returns { par, moves } or null. */
  function solve(level) {
    var k = level.rot.length, period = level.period, space = 1 << (2 * k);
    if (space * period > 400000) return null;
    function decode(code) {
      var o = [];
      for (var i = 0; i < k; i++) { o.push((code >> (2 * i)) & 3); }
      return o;
    }
    var startCode = 0;
    for (var i = 0; i < k; i++) startCode += level.rot[i].ori << (2 * i);
    var startKey = startCode * period;
    var prev = new Map();
    prev.set(startKey, null);
    var queue = [startKey];
    for (var qi = 0; qi < queue.length; qi++) {
      var key = queue[qi];
      var code = Math.floor(key / period), phase = key % period;
      var res = simulate(level, decode(code), phase);
      if (res.won) {
        var moves = [], cur = key;
        while (prev.get(cur)) { var step = prev.get(cur); moves.unshift(step[1]); cur = step[0]; }
        return { par: moves.length, moves: moves, states: queue.length };
      }
      for (var t = 0; t < k; t++) {
        var shift = 2 * t, o = (code >> shift) & 3;
        var nc = o === 3 ? code - (3 << shift) : code + (1 << shift);
        var nk = nc * period + (phase + 1) % period;
        if (!prev.has(nk)) { prev.set(nk, [key, t]); queue.push(nk); }
      }
    }
    return null;
  }

  root.MirrorEngine = { parse: parse, simulate: simulate, solve: solve, reflect: reflect, ORI_CHARS: ORI_CHARS };
})(typeof window !== 'undefined' ? window : globalThis);
