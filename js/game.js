/* Mirror Reef - screen flow, canvas art, sound and input.
   Art is drawn with canvas shapes, gradients and glow. No images, no web fonts. */
(function () {
  'use strict';

  var E = window.MirrorEngine;
  var levels = window.MirrorLevels.map(E.parse);
  var TAU = Math.PI * 2;

  function $(id) { return document.getElementById(id); }
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* ------------------------------------------------------------------ save */

  var SAVE_KEY = 'mirror-reef-v1';
  var save = { stars: {}, best: {}, unlocked: 1, muted: false };
  try {
    var raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      var data = JSON.parse(raw);
      if (data && typeof data === 'object') {
        save.stars = data.stars && typeof data.stars === 'object' ? data.stars : {};
        save.best = data.best && typeof data.best === 'object' ? data.best : {};
        save.unlocked = clamp(data.unlocked | 0, 1, levels.length);
        save.muted = !!data.muted;
      }
    }
  } catch (err) { /* storage can be blocked on file://; the game still plays */ }

  function persist() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (err) { /* ignore */ }
  }

  function totalStars() {
    var n = 0;
    for (var i = 0; i < levels.length; i++) n += save.stars[levels[i].id] || 0;
    return n;
  }

  /* ----------------------------------------------------------------- sound */

  var Sound = (function () {
    var ctx = null;
    function get() {
      if (!ctx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        try { ctx = new AC(); } catch (err) { return null; }
      }
      if (ctx.state === 'suspended') { try { ctx.resume(); } catch (err) { /* ignore */ } }
      return ctx;
    }
    function tone(freq, delay, dur, type, vol, endFreq) {
      var c = get();
      if (!c || save.muted) return;
      var t0 = c.currentTime + delay;
      var o = c.createOscillator(), g = c.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t0);
      if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g);
      g.connect(c.destination);
      o.start(t0);
      o.stop(t0 + dur + 0.04);
    }
    var CHIME = [587.33, 659.25, 783.99, 880.0, 987.77, 1174.66, 1318.51];
    return {
      wake: function () { get(); },
      rotate: function () {
        tone(520, 0, 0.075, 'triangle', 0.05, 640);
        tone(1040, 0.012, 0.04, 'sine', 0.014, 1180);
      },
      prism: function (count) {
        var n = clamp(count, 1, 4);
        for (var i = 0; i < n; i++) {
          var f = CHIME[Math.min(CHIME.length - 1, i + 1)];
          tone(f, i * 0.07, 0.34, 'sine', 0.07);
          tone(f * 2, i * 0.07, 0.2, 'triangle', 0.016);
        }
      },
      fail: function () {
        tone(233, 0, 0.24, 'sine', 0.055, 116);
        tone(155, 0.02, 0.26, 'triangle', 0.03, 104);
      },
      clear: function () {
        var notes = [587.33, 739.99, 880.0, 1174.66, 1479.98];
        for (var i = 0; i < notes.length; i++) {
          tone(notes[i], i * 0.085, 0.55, 'sine', 0.075);
          tone(notes[i] * 2, i * 0.085, 0.28, 'triangle', 0.016);
        }
      },
      reset: function () { tone(420, 0, 0.12, 'sine', 0.035, 280); },
      ui: function () { tone(760, 0, 0.05, 'sine', 0.03, 900); }
    };
  })();

  /* --------------------------------------------------------------- drawing */

  var rockCtx = null;

  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  /* Additive beam: three stroked passes plus two travelling pulses. */
  function drawBeam(ctx, segs, u, alpha, t) {
    if (!segs.length || alpha <= 0.01) return;
    var i, s;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (i = 0; i < segs.length; i++) {
      s = segs[i];
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
    }
    ctx.lineWidth = u * 0.46; ctx.strokeStyle = 'rgba(22,142,196,' + (0.13 * alpha).toFixed(3) + ')'; ctx.stroke();
    ctx.lineWidth = u * 0.2;  ctx.strokeStyle = 'rgba(70,225,250,' + (0.34 * alpha).toFixed(3) + ')'; ctx.stroke();
    ctx.lineWidth = u * 0.07; ctx.strokeStyle = 'rgba(218,252,255,' + (0.96 * alpha).toFixed(3) + ')'; ctx.stroke();

    var total = 0, lens = [];
    for (i = 0; i < segs.length; i++) {
      s = segs[i];
      var l = Math.hypot(s.x2 - s.x1, s.y2 - s.y1);
      lens.push(l);
      total += l;
    }
    if (total > 2) {
      for (var k = 0; k < 2; k++) {
        var d = (((t * 0.00024 + k * 0.5) % 1) + 1) % 1 * total;
        for (i = 0; i < segs.length; i++) {
          if (d <= lens[i] || i === segs.length - 1) {
            s = segs[i];
            var f = lens[i] > 0 ? clamp(d / lens[i], 0, 1) : 0;
            var px = s.x1 + (s.x2 - s.x1) * f, py = s.y1 + (s.y2 - s.y1) * f;
            var pg = ctx.createRadialGradient(px, py, 0, px, py, u * 0.36);
            pg.addColorStop(0, 'rgba(255,255,255,' + (0.9 * alpha).toFixed(3) + ')');
            pg.addColorStop(0.32, 'rgba(140,248,255,' + (0.48 * alpha).toFixed(3) + ')');
            pg.addColorStop(1, 'rgba(95,242,255,0)');
            ctx.fillStyle = pg;
            ctx.beginPath();
            ctx.arc(px, py, u * 0.36, 0, TAU);
            ctx.fill();
            break;
          }
          d -= lens[i];
        }
      }
    }
    ctx.restore();
  }

  function drawMirror(ctx, cx, cy, u, angle, opts) {
    opts = opts || {};
    var L = u * (opts.split ? 0.19 : 0.27);
    ctx.save();
    ctx.translate(cx, cy);
    if (opts.split) {
      var s = u * 0.37;
      ctx.beginPath();
      ctx.moveTo(0, -s); ctx.lineTo(s, 0); ctx.lineTo(0, s); ctx.lineTo(-s, 0);
      ctx.closePath();
      ctx.fillStyle = 'rgba(28,128,172,0.20)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(120,232,252,0.5)';
      ctx.lineWidth = Math.max(1, u * 0.032);
      ctx.stroke();
      ctx.fillStyle = 'rgba(165,244,255,0.6)';
      for (var i = 0; i < 4; i++) {
        var a = i * Math.PI / 2;
        ctx.beginPath();
        ctx.arc(Math.sin(a) * s * 0.98, -Math.cos(a) * s * 0.98, u * 0.032, 0, TAU);
        ctx.fill();
      }
    }
    ctx.rotate(angle);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-L, 0);
    ctx.lineTo(L, 0);
    ctx.lineWidth = u * 0.17; ctx.strokeStyle = 'rgba(60,205,240,0.15)'; ctx.stroke();
    ctx.lineWidth = u * 0.09; ctx.strokeStyle = '#3fd4f0'; ctx.stroke();
    ctx.lineWidth = u * 0.048; ctx.strokeStyle = '#c9fbff'; ctx.stroke();
    ctx.lineWidth = Math.max(1, u * 0.016); ctx.strokeStyle = '#ffffff'; ctx.stroke();
    ctx.fillStyle = '#c4f8ff';
    ctx.beginPath();
    ctx.arc(-L, 0, u * 0.048, 0, TAU);
    ctx.arc(L, 0, u * 0.048, 0, TAU);
    ctx.fill();
    if (opts.split) {
      ctx.rotate(-angle);
      ctx.fillStyle = '#ecfeff';
      ctx.beginPath();
      ctx.arc(0, 0, u * 0.088, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#2aa9cf';
      ctx.beginPath();
      ctx.arc(0, 0, u * 0.045, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawPrism(ctx, cx, cy, u, lit, flare, t) {
    var r = u * 0.27;
    ctx.save();
    ctx.translate(cx, cy);
    if (lit) {
      var halo = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 3.4);
      halo.addColorStop(0, 'rgba(150,248,255,0.5)');
      halo.addColorStop(0.35, 'rgba(70,220,248,0.17)');
      halo.addColorStop(1, 'rgba(60,210,245,0)');
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, r * 3.4, 0, TAU);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.16); ctx.lineTo(r * 0.9, 0); ctx.lineTo(0, r * 1.16); ctx.lineTo(-r * 0.9, 0);
    ctx.closePath();
    var g = ctx.createLinearGradient(-r, -r, r, r);
    if (lit) {
      g.addColorStop(0, '#ecfeff'); g.addColorStop(0.45, '#7df3ff'); g.addColorStop(1, '#1a9cc0');
    } else {
      g.addColorStop(0, '#1a4d73'); g.addColorStop(1, '#0a2a48');
    }
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = Math.max(1, u * 0.03);
    ctx.strokeStyle = lit ? '#d6fcff' : 'rgba(110,200,230,0.45)';
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.16); ctx.lineTo(0, r * 1.16);
    ctx.moveTo(-r * 0.9, 0); ctx.lineTo(r * 0.9, 0);
    ctx.lineWidth = Math.max(1, u * 0.02);
    ctx.strokeStyle = lit ? 'rgba(8,60,90,0.32)' : 'rgba(110,200,230,0.2)';
    ctx.stroke();
    if (lit) {
      var pr = r * (1.55 + 0.14 * Math.sin(t * 0.004 + flare));
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(190,250,255,0.72)';
      ctx.lineWidth = Math.max(1, u * 0.026);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-pr * 1.55, 0); ctx.lineTo(pr * 1.55, 0);
      ctx.moveTo(0, -pr * 1.55); ctx.lineTo(0, pr * 1.55);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.96)';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.26, 0, TAU);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
  }

  function drawEmitter(ctx, cx, cy, u, dir, t) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalCompositeOperation = 'lighter';
    var halo = ctx.createRadialGradient(0, 0, 0, 0, 0, u * 0.52);
    halo.addColorStop(0, 'rgba(95,242,255,' + (0.30 + 0.08 * Math.sin(t * 0.004)).toFixed(3) + ')');
    halo.addColorStop(1, 'rgba(95,242,255,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, u * 0.52, 0, TAU);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    var g = ctx.createRadialGradient(-u * 0.08, -u * 0.08, 0, 0, 0, u * 0.3);
    g.addColorStop(0, '#1d608e');
    g.addColorStop(1, '#071d36');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, u * 0.27, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(125,234,252,0.8)';
    ctx.lineWidth = Math.max(1, u * 0.04);
    ctx.stroke();
    ctx.rotate([-Math.PI / 2, 0, Math.PI / 2, Math.PI][dir]);
    ctx.fillStyle = '#ecfeff';
    ctx.beginPath();
    ctx.moveTo(u * 0.38, 0); ctx.lineTo(u * 0.17, -u * 0.13); ctx.lineTo(u * 0.17, u * 0.13);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#aef9ff';
    ctx.beginPath();
    ctx.arc(u * 0.04, 0, u * 0.085, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  var ROCK_SHAPES = [
    [[-0.95, -0.2], [-0.55, -0.88], [0.2, -0.95], [0.86, -0.42], [0.95, 0.3], [0.42, 0.88], [-0.35, 0.82], [-0.92, 0.42]],
    [[-0.9, -0.35], [-0.3, -0.9], [0.5, -0.82], [0.95, -0.2], [0.7, 0.55], [0.05, 0.92], [-0.62, 0.72], [-0.95, 0.15]],
    [[-0.82, -0.5], [-0.15, -0.98], [0.62, -0.7], [0.96, -0.05], [0.6, 0.74], [-0.12, 0.95], [-0.85, 0.48]]
  ];

  function drawRock(ctx, cx, cy, u, seed) {
    var pts = ROCK_SHAPES[Math.abs(seed) % ROCK_SHAPES.length], r = u * 0.35, n = pts.length, i;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.beginPath();
    ctx.moveTo((pts[n - 1][0] + pts[0][0]) / 2 * r, (pts[n - 1][1] + pts[0][1]) / 2 * r);
    for (i = 0; i < n; i++) {
      var p = pts[i], q = pts[(i + 1) % n];
      ctx.quadraticCurveTo(p[0] * r, p[1] * r, (p[0] + q[0]) / 2 * r, (p[1] + q[1]) / 2 * r);
    }
    ctx.closePath();
    var g = ctx.createLinearGradient(-r * 0.5, -r, r * 0.5, r);
    g.addColorStop(0, '#1c486d');
    g.addColorStop(0.5, '#0d2b4a');
    g.addColorStop(1, '#051527');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(125,210,240,0.24)';
    ctx.lineWidth = Math.max(1, u * 0.032);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(-r * 0.28, -r * 0.4, r * 0.3, r * 0.13, -0.6, 0, TAU);
    ctx.fillStyle = 'rgba(150,225,250,0.14)';
    ctx.fill();
    ctx.fillStyle = 'rgba(140,215,245,0.18)';
    ctx.beginPath();
    ctx.arc(r * 0.25, r * 0.18, r * 0.07, 0, TAU);
    ctx.arc(-r * 0.15, r * 0.34, r * 0.05, 0, TAU);
    ctx.arc(r * 0.1, -r * 0.24, r * 0.045, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawBoardPanel(ctx, ox, oy, bw, bh, u) {
    var r = u * 0.32;
    rr(ctx, ox, oy, bw, bh, r);
    var bg = ctx.createLinearGradient(0, oy, 0, oy + bh);
    bg.addColorStop(0, '#0b2747');
    bg.addColorStop(0.5, '#061c36');
    bg.addColorStop(1, '#031022');
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.save();
    ctx.clip();
    var glow = ctx.createRadialGradient(ox + bw * 0.5, oy - bh * 0.12, 0, ox + bw * 0.5, oy - bh * 0.12, Math.max(bw, bh) * 0.95);
    glow.addColorStop(0, 'rgba(44,156,206,0.22)');
    glow.addColorStop(1, 'rgba(44,156,206,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(ox, oy, bw, bh);
    ctx.restore();
    rr(ctx, ox + 0.75, oy + 0.75, bw - 1.5, bh - 1.5, r);
    ctx.strokeStyle = 'rgba(95,242,255,0.24)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  /* ------------------------------------------------------------ board view */

  var bctx = $('board').getContext('2d');
  var tctx = $('title-canvas').getContext('2d');
  var view = { cell: 40, ox: 0, oy: 0, bw: 0, bh: 0, w: 0, h: 0, dpr: 1 };
  var titleDpr = 1;

  var current = 'title';
  var game = null;

  function layoutTitle() {
    var cv = $('title-canvas');
    var w = cv.clientWidth || window.innerWidth || 360;
    var h = cv.clientHeight || window.innerHeight || 640;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    titleDpr = dpr;
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
  }

  function layoutBoard() {
    if (!game) return;
    var stage = $('stage'), rect = stage.getBoundingClientRect(), lv = game.lv;
    var maxW = Math.max(160, rect.width - 16);
    var maxH = Math.max(160, rect.height - 8);
    var rim = 0.42;
    var cell = Math.max(18, Math.floor(Math.min(maxW / (lv.w + rim * 2), maxH / (lv.h + rim * 2))));
    var bw = cell * lv.w, bh = cell * lv.h, margin = Math.round(cell * rim);
    var cw = bw + margin * 2, ch = bh + margin * 2;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var cv = $('board');
    cv.style.width = cw + 'px';
    cv.style.height = ch + 'px';
    cv.width = Math.round(cw * dpr);
    cv.height = Math.round(ch * dpr);
    view = { cell: cell, ox: margin, oy: margin, bw: bw, bh: bh, w: cw, h: ch, dpr: dpr };
  }

  function renderBoard(t) {
    var g = game, lv = g.lv, ctx = bctx, v = view, u = v.cell, ox = v.ox, oy = v.oy, i, x, y;
    ctx.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
    ctx.clearRect(0, 0, v.w, v.h);

    drawBoardPanel(ctx, ox, oy, v.bw, v.bh, u);

    /* cell tiles */
    var inset = u * 0.075;
    for (y = 0; y < lv.h; y++) {
      for (x = 0; x < lv.w; x++) {
        rr(ctx, ox + x * u + inset, oy + y * u + inset, u - inset * 2, u - inset * 2, u * 0.17);
        ctx.fillStyle = 'rgba(14,46,82,0.5)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(95,242,255,0.055)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    /* hover ring on the tile under the mouse */
    if (g.hover >= 0 && !g.done) {
      var ht = lv.rot[g.hover];
      rr(ctx, ox + ht.x * u + inset, oy + ht.y * u + inset, u - inset * 2, u - inset * 2, u * 0.17);
      ctx.fillStyle = 'rgba(46,158,206,0.16)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(140,248,255,0.62)';
      ctx.lineWidth = Math.max(1.5, u * 0.032);
      ctx.stroke();
    }

    /* drift paths */
    for (i = 0; i < lv.movers.length; i++) {
      var path = lv.movers[i].path;
      ctx.save();
      ctx.beginPath();
      for (var pi = 0; pi < path.length; pi++) {
        var p = path[pi], qx = ox + (p.x + 0.5) * u, qy = oy + (p.y + 0.5) * u;
        if (pi === 0) ctx.moveTo(qx, qy); else ctx.lineTo(qx, qy);
      }
      ctx.closePath();
      ctx.setLineDash([u * 0.05, u * 0.13]);
      ctx.lineDashOffset = -t * 0.012;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(95,242,255,0.30)';
      ctx.lineWidth = Math.max(1.4, u * 0.034);
      ctx.stroke();
      ctx.restore();
    }

    /* rocks */
    for (i = 0; i < lv.rocks.length; i++) {
      var rk = lv.rocks[i];
      drawRock(ctx, ox + (rk.x + 0.5) * u, oy + (rk.y + 0.5) * u, u, rk.x * 3 + rk.y * 5 + 1);
    }

    /* mirrors and splitters (animated 45 degree turns) */
    for (i = 0; i < lv.rot.length; i++) {
      var rt = lv.rot[i], tv = g.tiles[i];
      drawMirror(ctx, ox + (rt.x + 0.5) * u, oy + (rt.y + 0.5) * u, u, tv.angle, { split: rt.kind === 'split' });
    }

    /* emitters */
    for (i = 0; i < lv.emitters.length; i++) {
      var em = lv.emitters[i];
      drawEmitter(ctx, ox + (em.x + 0.5) * u, oy + (em.y + 0.5) * u, u, em.dir, t);
    }

    /* beams */
    var segs = [];
    for (i = 0; i < g.res.segs.length; i++) {
      var s = g.res.segs[i];
      segs.push({ x1: ox + s.x1 * u, y1: oy + s.y1 * u, x2: ox + s.x2 * u, y2: oy + s.y2 * u });
    }
    ctx.save();
    rr(ctx, ox, oy, v.bw, v.bh, u * 0.32);
    ctx.clip();
    drawBeam(ctx, segs, u, g.beamA, t);
    ctx.restore();

    /* static prisms */
    for (i = 0; i < lv.prisms.length; i++) {
      var pr = lv.prisms[i];
      drawPrism(ctx, ox + (pr.x + 0.5) * u, oy + (pr.y + 0.5) * u, u, g.res.lit[i], i, t);
    }

    /* drifting prisms */
    for (i = 0; i < g.movers.length; i++) {
      var mv = g.movers[i], mx = ox + (mv.x + 0.5) * u, my = oy + (mv.y + 0.5) * u;
      ctx.save();
      ctx.translate(mx, my);
      ctx.beginPath();
      ctx.arc(0, 0, u * 0.42, 0, TAU);
      ctx.setLineDash([u * 0.045, u * 0.07]);
      ctx.lineDashOffset = t * 0.02;
      ctx.strokeStyle = 'rgba(95,242,255,0.36)';
      ctx.lineWidth = Math.max(1.2, u * 0.028);
      ctx.stroke();
      ctx.restore();
      drawPrism(ctx, mx, my, u, g.res.lit[lv.prisms.length + i], i + 3, t);
    }

    /* prism hit bursts */
    if (g.bursts.length) {
      ctx.save();
      rr(ctx, ox, oy, v.bw, v.bh, u * 0.32);
      ctx.clip();
      ctx.globalCompositeOperation = 'lighter';
      g.bursts = g.bursts.filter(function (b) { return t - b.t0 < 520; });
      for (i = 0; i < g.bursts.length; i++) {
        var b = g.bursts[i], k = clamp((t - b.t0) / 520, 0, 1), ease = 1 - Math.pow(1 - k, 3);
        var bx = ox + b.x * u, by = oy + b.y * u, rad = u * (0.3 + ease * 0.56);
        ctx.beginPath();
        ctx.arc(bx, by, rad, 0, TAU);
        ctx.strokeStyle = 'rgba(150,248,255,' + (0.5 * (1 - k)).toFixed(3) + ')';
        ctx.lineWidth = Math.max(1, u * 0.05 * (1 - k));
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(bx, by, rad * 0.6, 0, TAU);
        ctx.fillStyle = 'rgba(120,240,255,' + (0.1 * (1 - k)).toFixed(3) + ')';
        ctx.fill();
      }
      ctx.restore();
    }
  }

  /* ------------------------------------------------------------ title view */

  var MOTES = [];
  for (var mi = 0; mi < 34; mi++) {
    MOTES.push({
      x: (mi * 0.6180339 + 0.07) % 1,
      y: (mi * 0.381966 + 0.11) % 1,
      s: 0.5 + ((mi * 37) % 10) / 9,
      v: 0.4 + ((mi * 17) % 7) * 0.16,
      ph: mi * 1.7
    });
  }

  function renderTitle(t) {
    var cv = $('title-canvas'), ctx = tctx, i;
    var w = cv.width / titleDpr, h = cv.height / titleDpr;
    if (w < 2 || h < 2) return;
    ctx.setTransform(titleDpr, 0, 0, titleDpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    var cover = document.body.classList.contains('is-cover');
    var u = Math.max(34, Math.min(w, h) * 0.17);
    var lowY = h * (cover ? 0.755 : 0.705);
    var highY = h * (cover ? 0.545 : 0.505);
    if (!cover && h > w * 1.25) { lowY = h * 0.69; highY = h * 0.515; }
    var ex = w * 0.135, ax = w * 0.365, px = w * 0.705;

    /* ambient glow around the prism side */
    var g1 = ctx.createRadialGradient(px, highY, 0, px, highY, Math.max(w, h) * 0.5);
    g1.addColorStop(0, 'rgba(40,160,205,0.22)');
    g1.addColorStop(1, 'rgba(40,160,205,0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, w, h);

    /* drifting motes */
    for (i = 0; i < MOTES.length; i++) {
      var m = MOTES[i];
      var my = (((m.y - t * 0.0000042 * m.v) % 1) + 1) % 1;
      var mx = m.x + Math.sin(t * 0.00038 + m.ph) * 0.012;
      var a = 0.10 + 0.24 * (0.5 + 0.5 * Math.sin(t * 0.0013 + m.ph));
      ctx.beginPath();
      ctx.arc(mx * w, my * h, m.s * 1.4, 0, TAU);
      ctx.fillStyle = 'rgba(120,235,255,' + a.toFixed(3) + ')';
      ctx.fill();
    }

    /* soft tile pads under the mirrors */
    var pads = [[ax, lowY], [ax, highY]];
    for (i = 0; i < pads.length; i++) {
      rr(ctx, pads[i][0] - u * 0.44, pads[i][1] - u * 0.44, u * 0.88, u * 0.88, u * 0.17);
      ctx.fillStyle = 'rgba(8,30,56,0.72)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(95,242,255,0.18)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    /* beam: emitter -> mirror -> mirror -> prism */
    var pts = [{ x: ex + u * 0.32, y: lowY }, { x: ax, y: lowY }, { x: ax, y: highY }, { x: px, y: highY }];
    var segs = [];
    for (i = 0; i < pts.length - 1; i++) segs.push({ x1: pts[i].x, y1: pts[i].y, x2: pts[i + 1].x, y2: pts[i + 1].y });
    drawBeam(ctx, segs, u * 0.85, 0.94, t);

    drawMirror(ctx, ax, lowY, u, -Math.PI / 4, {});
    drawMirror(ctx, ax, highY, u, -Math.PI / 4, {});
    drawEmitter(ctx, ex, lowY, u, 1, t);
    drawPrism(ctx, px, highY, u * 1.22, true, 0, t);

    /* seabed shade at the bottom of the scene */
    if (!cover) {
      var g2 = ctx.createLinearGradient(0, h * 0.8, 0, h);
      g2.addColorStop(0, 'rgba(2,9,20,0)');
      g2.addColorStop(1, 'rgba(2,8,18,0.78)');
      ctx.fillStyle = g2;
      ctx.fillRect(0, h * 0.8, w, h * 0.2);
    }
  }

  /* ------------------------------------------------------------- game flow */

  function updateHud(bump) {
    if (!game) return;
    $('g-moves').textContent = game.moves;
    if (bump) {
      var el = $('g-moves');
      el.classList.remove('bump');
      void el.offsetWidth;
      el.classList.add('bump');
    }
  }

  function prismCell(i) {
    var lv = game.lv;
    if (i < lv.prisms.length) return { x: lv.prisms[i].x + 0.5, y: lv.prisms[i].y + 0.5 };
    var mv = game.movers[i - lv.prisms.length];
    return { x: mv.tx + 0.5, y: mv.ty + 0.5 };
  }

  function startLevel(index) {
    var lv = levels[index];
    if (!lv) return;
    var hasStar = save.unlocked >= lv.id || save.stars[lv.id] > 0;
    game = {
      idx: index, lv: lv,
      oris: lv.rot.map(function (t) { return t.ori; }),
      tiles: lv.rot.map(function (t) { return { angle: t.ori * Math.PI / 4, target: t.ori * Math.PI / 4 }; }),
      movers: lv.movers.map(function (m) { return { x: m.path[0].x, y: m.path[0].y, tx: m.path[0].x, ty: m.path[0].y }; }),
      phase: 0, moves: 0, res: null, bursts: [], won: false, done: false, hover: -1, beamA: 0, stars: 0, winTimer: 0, newBest: false
    };
    game.res = E.simulate(lv, game.oris, 0);
    $('g-num').textContent = pad2(lv.id);
    $('g-name').textContent = lv.name;
    $('g-par').textContent = lv.par;
    $('g-hint').textContent = lv.hint;
    $('win').hidden = true;
    $('g-moves').classList.remove('bump');
    if (!hasStar) { /* keep going: level select gates locked levels */ }
    show('game');
    updateHud(false);
  }

  function tapTile(ri) {
    var g = game;
    if (!g || g.done) return;
    var lv = g.lv, before = g.res.lit, i;
    g.oris[ri] = (g.oris[ri] + 1) & 3;
    g.tiles[ri].target += Math.PI / 4;
    g.moves++;
    g.phase = (g.phase + 1) % lv.period;
    for (i = 0; i < g.movers.length; i++) {
      var p = lv.movers[i].path[g.phase % lv.movers[i].path.length];
      g.movers[i].tx = p.x;
      g.movers[i].ty = p.y;
    }
    var res = E.simulate(lv, g.oris, g.phase);
    g.res = res;
    var fresh = 0, beforeCount = 0;
    for (i = 0; i < res.lit.length; i++) {
      if (res.lit[i] && !before[i]) fresh++;
      if (before[i]) beforeCount++;
    }
    updateHud(true);
    if (fresh > 0) {
      var total = 0;
      for (i = 0; i < res.lit.length; i++) if (res.lit[i] && !before[i]) { var c = prismCell(i); g.bursts.push({ x: c.x, y: c.y, t0: performance.now() }); total++; }
      Sound.prism(total);
    } else if (res.litCount < beforeCount) {
      Sound.fail();
    } else {
      Sound.rotate();
    }
    if (res.won) winLevel();
  }

  function winLevel() {
    var g = game, lv = g.lv, id = lv.id;
    g.done = true;
    g.won = true;
    /* A slip costs 4 taps (a full 360 degree turn), so par + 4 is the 2 star line. */
    var stars = g.moves <= lv.par ? 3 : g.moves <= lv.par + 4 ? 2 : 1;
    g.stars = stars;
    if (stars > (save.stars[id] || 0)) save.stars[id] = stars;
    var prevBest = save.best[id];
    g.newBest = !(prevBest > 0) || g.moves < prevBest;
    if (g.newBest) save.best[id] = g.moves;
    if (save.unlocked < Math.min(levels.length, id + 1)) save.unlocked = Math.min(levels.length, id + 1);
    persist();
    g.winTimer = setTimeout(function () {
      if (game !== g) return;
      showWin(stars);
    }, 720);
  }

  function showWin(stars) {
    var g = game, lv = g.lv, last = g.idx === levels.length - 1;
    var box = $('win-stars');
    box.innerHTML = '';
    for (var i = 0; i < 3; i++) {
      var s = document.createElement('i');
      s.className = 'star';
      box.appendChild(s);
      if (i < stars) {
        (function (el, n) { setTimeout(function () { el.classList.add('on'); }, 240 + n * 180); })(s, i);
      }
    }
    $('win-kicker').textContent = last ? 'Reef complete' : 'Level ' + pad2(lv.id) + ' clear';
    $('win-name').textContent = lv.name;
    var bestMoves = save.best[lv.id] || g.moves;
    var bestText = ' · best ' + bestMoves + (bestMoves === 1 ? ' move' : ' moves');
    $('win-line').textContent = last
      ? g.moves + ' moves · par ' + lv.par + ' · ' + totalStars() + ' of ' + levels.length * 3 + ' stars' + bestText
      : g.moves + (g.moves === 1 ? ' move' : ' moves') + ' · par ' + lv.par + bestText;
    $('win-comment').textContent = (stars === 3 ? 'Perfect par.' : stars === 2 ? 'So close. Par is ' + lv.par + '.' : 'Cleared. Par is ' + lv.par + '.') + (g.newBest && save.stars[lv.id] ? ' New best.' : '');
    $('win-next').textContent = last ? 'Title' : 'Next';
    box.setAttribute('aria-label', stars + ' of 3 stars');
    $('win').hidden = false;
    Sound.clear();
  }

  function resetLevel() {
    if (!game) return;
    var g = game;
    clearTimeout(g.winTimer);
    var lv = g.lv;
    g.oris = lv.rot.map(function (t) { return t.ori; });
    g.tiles.forEach(function (t, i) { t.target = lv.rot[i].ori * Math.PI / 4; });
    g.movers.forEach(function (m, i) { m.tx = lv.movers[i].path[0].x; m.ty = lv.movers[i].path[0].y; });
    g.phase = 0;
    g.moves = 0;
    g.bursts = [];
    g.done = false;
    g.won = false;
    g.newBest = false;
    g.beamA = 0.3;
    g.res = E.simulate(lv, g.oris, 0);
    $('win').hidden = true;
    updateHud(true);
    Sound.reset();
  }

  function updateTitle() {
    $('title-stars').textContent = totalStars();
  }

  function buildLevels() {
    var grid = $('level-grid');
    grid.innerHTML = '';
    levels.forEach(function (lv, i) {
      var locked = lv.id > save.unlocked;
      var stars = save.stars[lv.id] || 0;
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'lv' + (locked ? ' is-locked' : '') + (stars === 3 ? ' is-perfect' : '');
      b.disabled = locked;
      var bestMoves = save.best[lv.id];
      var bestLabel = bestMoves > 0 ? ', best ' + bestMoves + (bestMoves === 1 ? ' move' : ' moves') : '';
      b.setAttribute('aria-label', 'Level ' + lv.id + ', ' + lv.name + (locked ? ', locked' : ', ' + stars + ' of 3 stars' + bestLabel));
      if (bestMoves > 0) b.title = 'Best ' + bestMoves + (bestMoves === 1 ? ' move' : ' moves');
      var num = document.createElement('span');
      num.className = 'lv-num';
      num.textContent = pad2(lv.id);
      var name = document.createElement('span');
      name.className = 'lv-name';
      name.textContent = lv.name;
      var st = document.createElement('span');
      st.className = 'lv-stars';
      for (var n = 0; n < 3; n++) {
        var si = document.createElement('i');
        si.className = 's' + (n < stars ? ' on' : '');
        st.appendChild(si);
      }
      b.appendChild(num);
      b.appendChild(name);
      b.appendChild(st);
      if (!locked) {
        b.addEventListener('click', function () {
          Sound.wake();
          Sound.ui();
          startLevel(i);
        });
      }
      grid.appendChild(b);
    });
    $('lv-stars').textContent = totalStars() + ' / ' + levels.length * 3;
  }

  function show(name) {
    current = name;
    ['title', 'levels', 'game'].forEach(function (n) {
      $('screen-' + n).classList.toggle('is-active', n === name);
    });
    if (name === 'title') {
      layoutTitle();
      updateTitle();
    } else if (name === 'levels') {
      $('help').hidden = true;
      buildLevels();
    } else if (name === 'game') {
      $('help').hidden = true;
      layoutBoard();
    }
  }

  function goTitle() {
    if (game) { clearTimeout(game.winTimer); }
    game = null;
    show('title');
  }

  function goLevels() {
    if (game) { clearTimeout(game.winTimer); game = null; }
    show('levels');
  }

  function playNext() {
    if (!game) return;
    Sound.wake();
    if (game.idx + 1 < levels.length) { Sound.ui(); startLevel(game.idx + 1); }
    else { goTitle(); }
  }

  function updateSoundButtons() {
    var b = $('g-sound');
    b.classList.toggle('is-muted', save.muted);
    b.setAttribute('aria-label', save.muted ? 'Unmute sound' : 'Mute sound');
    b.setAttribute('aria-pressed', String(save.muted));
  }

  function toggleMute() {
    save.muted = !save.muted;
    persist();
    updateSoundButtons();
    if (!save.muted) { Sound.wake(); Sound.ui(); }
  }

  /* ----------------------------------------------------------------- input */

  function pxToCell(e) {
    var cv = $('board'), r = cv.getBoundingClientRect();
    var sx = view.w / r.width, sy = view.h / r.height;
    var px = (e.clientX - r.left) * sx, py = (e.clientY - r.top) * sy;
    return { x: Math.floor((px - view.ox) / view.cell), y: Math.floor((py - view.oy) / view.cell) };
  }

  function bindEvents() {
    var cv = $('board');

    cv.addEventListener('pointerdown', function (e) {
      if (!game || game.done) return;
      e.preventDefault();
      Sound.wake();
      var c = pxToCell(e);
      if (c.x < 0 || c.y < 0 || c.x >= game.lv.w || c.y >= game.lv.h) return;
      var ri = game.lv.rotAt[c.y * game.lv.w + c.x];
      if (ri === undefined) return;
      game.hover = ri;
      tapTile(ri);
    });

    cv.addEventListener('pointermove', function (e) {
      if (!game || e.pointerType === 'touch') return;
      var c = pxToCell(e), h = -1;
      if (c.x >= 0 && c.y >= 0 && c.x < game.lv.w && c.y < game.lv.h) {
        var ri = game.lv.rotAt[c.y * game.lv.w + c.x];
        if (ri !== undefined) h = ri;
      }
      game.hover = h;
      cv.style.cursor = h >= 0 && !game.done ? 'pointer' : 'default';
    });

    cv.addEventListener('pointerleave', function () { if (game) game.hover = -1; });
    cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    $('btn-play').addEventListener('click', function () {
      Sound.wake(); Sound.ui();
      var next = -1;
      for (var i = 0; i < levels.length; i++) {
        if (levels[i].id <= save.unlocked && !save.stars[levels[i].id]) { next = i; break; }
      }
      startLevel(next === -1 ? 0 : next);
    });
    $('btn-levels').addEventListener('click', function () { Sound.wake(); Sound.ui(); show('levels'); });
    $('btn-help').addEventListener('click', function () { Sound.wake(); Sound.ui(); $('help').hidden = false; });
    $('help-close').addEventListener('click', function () { $('help').hidden = true; });
    $('help').addEventListener('click', function (e) { if (e.target === $('help')) $('help').hidden = true; });

    $('lv-back').addEventListener('click', function () { Sound.ui(); goTitle(); });
    $('g-back').addEventListener('click', function () { Sound.ui(); goLevels(); });
    $('g-reset').addEventListener('click', function () { Sound.wake(); resetLevel(); });
    $('g-sound').addEventListener('click', toggleMute);

    $('win-replay').addEventListener('click', function () { if (game) { Sound.ui(); resetLevel(); } });
    $('win-levels').addEventListener('click', function () { Sound.ui(); goLevels(); });
    $('win-next').addEventListener('click', playNext);

    window.addEventListener('resize', function () {
      layoutTitle();
      if (current === 'game') layoutBoard();
    });
    window.addEventListener('orientationchange', function () {
      setTimeout(function () { layoutTitle(); if (current === 'game') layoutBoard(); }, 120);
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (!$('help').hidden) { $('help').hidden = true; return; }
        if (current === 'game') goLevels();
        else if (current === 'levels') goTitle();
        return;
      }
      if (e.key === 'm' || e.key === 'M') { Sound.wake(); toggleMute(); return; }
      if (current === 'game' && (e.key === 'r' || e.key === 'R')) { Sound.wake(); resetLevel(); }
    });
  }

  /* ------------------------------------------------------------------ loop */

  var lastT = 0;

  function frame(t) {
    var dt = lastT ? Math.min(0.05, (t - lastT) / 1000) : 0.016;
    lastT = t;
    if (current === 'title') {
      renderTitle(t);
    } else if (current === 'game' && game) {
      var g = game, i;
      for (i = 0; i < g.tiles.length; i++) {
        var tv = g.tiles[i], diff = tv.target - tv.angle;
        if (Math.abs(diff) > 0.002) tv.angle += diff * Math.min(1, dt * 15);
        else tv.angle = tv.target;
      }
      for (i = 0; i < g.movers.length; i++) {
        var mv = g.movers[i], k = Math.min(1, dt * 11);
        mv.x += (mv.tx - mv.x) * k;
        mv.y += (mv.ty - mv.y) * k;
      }
      g.beamA += (1 - g.beamA) * Math.min(1, dt * 12);
      renderBoard(t);
    }
    requestAnimationFrame(frame);
  }

  /* Small read-only hook for automated tests. */
  window.MirrorReefDebug = {
    state: function () {
      return {
        screen: current,
        levelId: game ? game.lv.id : 0,
        levelName: game ? game.lv.name : '',
        moves: game ? game.moves : 0,
        par: game ? game.lv.par : 0,
        won: game ? game.won : false,
        lit: game ? game.res.litCount : 0,
        prisms: game ? game.lv.prismCount : 0,
        cell: view.cell, ox: view.ox, oy: view.oy, cw: view.w, ch: view.h,
        muted: save.muted, unlocked: save.unlocked,
        stars: JSON.parse(JSON.stringify(save.stars)),
        best: JSON.parse(JSON.stringify(save.best))
      };
    }
  };

  /* ------------------------------------------------------------------ init */

  if (/[?&]cover=1/.test(window.location.search)) document.body.classList.add('is-cover');
  bindEvents();
  updateSoundButtons();
  updateTitle();
  layoutTitle();
  requestAnimationFrame(frame);
})();
