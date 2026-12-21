/* The Trick Laboratory (zip.html, its TRICK LABORATORY tab; the user's plan of 2026-12-20): players animate their own
   tricks and submit them to the Trick Library. Built in phases; this is phase 1: the joined boxes, the canvas with the
   character and his finger pivots, the timeline (play, stop, scrub, frame by frame), and the trick engine playing a
   test trick written by hand.

   window.TRICK_ENGINE: a trick as data (no code, no recorded frames), played the same way here and, later, in the
   Trick Library. Everything is in the character picture's pixels (ZIP's character: 896 x 1200).
     { v: 1, title, char, pivots: [{ id, x, y }],
       start: { yo: { x, y }, strings: [{ id, route, front }] },
       sections: [{ from: { x, y },                       (where its path was drawn from: it's moved to start where the
                                                            section before ended, so the trick never jumps)
                    path: [pieces], easeIn, easeOut,
                    events: [{ t, type, s, ... }] }] }    (t: seconds into the section)
     pieces: { type: 'line', to: { x, y }, speed } | { type: 'arc', c, rx, ry, a0, a1, speed } (an ellipse's arc, degrees)
             | { type: 'curve', pts: [[x, y] ...], speed } (a smooth curve through points: how the existing tricks' paths are made)
     a string is a route: anchors it runs through, end to end: { f: 'K' } a finger, { p: 'p1' } a pivot, { yo: 1 } the
       yoyo, { s: 's2', u: 0.5 } a point along another string. It's worked out afresh every frame, so a string tied to
       the yoyo is always on it.
     events: catch { s, at, i } (the string bends round at, as its i-th point), release { s, at }, add { s, route,
       front }, remove { s }, anchor { s, end: 0 | 1, at }. */
(function () {
  'use strict';
  var SPEED = 1100;   // picture pixels a second at speed 1 (about the existing tricks' pace)
  var FPS = 30;
  // the fingers, by name: ZIP's character (the existing tricks' points; Rancid Milk's own W is W2 here)
  var FINGERS = {
    zip: { K: { x: 240, y: 641 }, W: { x: 255, y: 610 }, KL: { x: 222, y: 665 }, NI: { x: 786, y: 593 }, NT: { x: 790, y: 583 },
      B: { x: 190, y: 700 }, J: { x: 718, y: 550 }, M: { x: 770, y: 648 }, W2: { x: 291, y: 712 } }
  };
  var FINGER_NAMES = {
    K: 'the knot on his thumb', W: 'the top of his throwhand', KL: 'the outer side of his throwhand', NI: 'his index fingertip',
    NT: 'the top of that finger', B: 'the back of his throwhand', J: 'his other thumb', M: 'his middle finger', W2: 'where his throwhand catches the string'
  };
  function P(a) { return Array.isArray(a) ? { x: a[0], y: a[1] } : { x: a.x, y: a.y }; }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function catmull(pts) {
    var n = pts.length - 1;
    return function (f) {
      f = Math.max(0, Math.min(n, f));
      var i = Math.min(Math.floor(f), n - 1), u = f - i, p0 = pts[Math.max(i - 1, 0)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(i + 2, n)];
      function c(a, b, cc, d) { return 0.5 * (2 * b + (-a + cc) * u + (2 * a - 5 * b + 4 * cc - d) * u * u + (-a + 3 * b - 3 * cc + d) * u * u * u); }
      return { x: c(p0.x, p1.x, p2.x, p3.x), y: c(p0.y, p1.y, p2.y, p3.y) };
    };
  }
  // a piece from S: a function of u (0 to 1) giving where it is, and the point it starts from as drawn (to move it on)
  function pieceFn(pc, S) {
    if (pc.type === 'line') { var B = P(pc.to); return function (u) { return { x: S.x + (B.x - S.x) * u, y: S.y + (B.y - S.y) * u }; }; }
    if (pc.type === 'arc') {
      var c = P(pc.c), a0 = pc.a0 * Math.PI / 180, a1 = pc.a1 * Math.PI / 180;
      var st = { x: c.x + pc.rx * Math.cos(a0), y: c.y + pc.ry * Math.sin(a0) }, dx = S.x - st.x, dy = S.y - st.y;   // (moved to start at S)
      return function (u) { var a = a0 + (a1 - a0) * u; return { x: c.x + dx + pc.rx * Math.cos(a), y: c.y + dy + pc.ry * Math.sin(a) }; };
    }
    var pts = [S].concat((pc.pts || []).map(P)), cu = catmull(pts), n = pts.length - 1;
    return function (u) { return cu(u * n); };
  }
  // a section's path from S: sampled every couple of pixels, each sample with its speed and its time
  function buildSection(sec, S) {
    var from = sec.from ? P(sec.from) : S, dx = S.x - from.x, dy = S.y - from.y;
    function mv(p) { return { x: p.x + dx, y: p.y + dy }; }
    var samples = [{ x: S.x, y: S.y, d: 0, v: 1 }], cur = S;
    (sec.path || []).forEach(function (pc0) {
      var pc = JSON.parse(JSON.stringify(pc0));   // (the section's points moved by dx, dy: it starts where the one before ended)
      if (pc.to) pc.to = mv(P(pc.to));
      if (pc.c) pc.c = mv(P(pc.c));
      if (pc.pts) pc.pts = pc.pts.map(function (q) { var r = mv(P(q)); return [r.x, r.y]; });
      var fn = pieceFn(pc, cur), N = 400, prev = cur, sp = pc.speed || 1;
      for (var i = 1; i <= N; i++) {
        var q = fn(i / N), L = dist(prev, q);
        if (L < 0.5 && i < N) continue;
        var last = samples[samples.length - 1];
        samples.push({ x: q.x, y: q.y, d: last.d + L, v: sp }); prev = q;
      }
      cur = fn(1);
    });
    var total = samples[samples.length - 1].d, t = 0;
    // its time: steady speed (times each piece's), easing in at the start and out at the landing
    var IN = 140, OUT = 220;
    samples[0].t = 0;
    for (var j = 1; j < samples.length; j++) {
      var a = samples[j - 1], b = samples[j], dm = (a.d + b.d) / 2, k = 1;
      if (sec.easeIn && dm < IN) k *= 0.35 + 0.65 * dm / IN;
      if (sec.easeOut && total - dm < OUT) k *= 0.3 + 0.7 * (total - dm) / OUT;
      t += (b.d - a.d) / (SPEED * b.v * k);
      b.t = t;
    }
    return { samples: samples, dur: Math.max(t, 0.001), end: cur, length: total };
  }
  function build(trick) {
    var ch = FINGERS[trick.char || 'zip'] || FINGERS.zip, pivots = {};
    (trick.pivots || []).forEach(function (p) { pivots[p.id] = { x: p.x, y: p.y }; });
    var S = P(trick.start.yo), t0 = 0, secs = [], events = [];
    (trick.sections || []).forEach(function (sec, i) {
      var b = buildSection(sec, S);
      b.t0 = t0; b.t1 = t0 + b.dur; b.index = i; secs.push(b);
      (sec.events || []).forEach(function (e) { var e2 = JSON.parse(JSON.stringify(e)); e2.time = t0 + Math.min(e.t || 0, b.dur); e2.section = i; events.push(e2); });
      t0 = b.t1; S = b.end;
    });
    events.sort(function (a, b) { return a.time - b.time; });
    var total = t0;
    function yoAt(t) {
      if (!secs.length) return P(trick.start.yo);
      t = Math.max(0, Math.min(total, t));
      var s = secs[0]; for (var i = 0; i < secs.length; i++) if (t >= secs[i].t0) s = secs[i];
      var tl = t - s.t0, A = s.samples, lo = 0, hi = A.length - 1;
      while (hi - lo > 1) { var m = (lo + hi) >> 1; if (A[m].t < tl) lo = m; else hi = m; }
      var a = A[lo], b = A[hi], u = b.t > a.t ? Math.max(0, Math.min(1, (tl - a.t) / (b.t - a.t))) : 0;
      return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
    }
    // the strings at time t: the starting ones, with every event up to t applied
    function stringsAt(t) {
      var S2 = (trick.start.strings || []).map(function (s) { return { id: s.id, route: s.route.slice(), front: !!s.front }; });
      function find(id) { for (var i = 0; i < S2.length; i++) if (S2[i].id === id) return S2[i]; return null; }
      function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
      events.forEach(function (e) {
        if (e.time > t + 1e-9) return;
        var s = find(e.s);
        if (e.type === 'add') { if (!s) S2.push({ id: e.s, route: e.route.slice(), front: !!e.front }); }
        else if (!s) return;
        else if (e.type === 'remove') S2.splice(S2.indexOf(s), 1);
        else if (e.type === 'catch') s.route.splice(Math.max(1, Math.min(s.route.length - 1, e.i == null ? s.route.length - 1 : e.i)), 0, e.at);
        else if (e.type === 'release') { for (var i = 1; i < s.route.length - 1; i++) if (same(s.route[i], e.at)) { s.route.splice(i, 1); break; } }
        else if (e.type === 'anchor') s.route[e.end ? s.route.length - 1 : 0] = e.at;
      });
      return S2;
    }
    function at(t) {
      var yo = yoAt(t), S2 = stringsAt(t), done = {};
      function where(a, depth) {
        if (a.f) return ch[a.f] || { x: 0, y: 0 };
        if (a.p) return pivots[a.p] || { x: 0, y: 0 };
        if (a.yo) return yo;
        if (a.s && depth < 4) { var o = null; S2.forEach(function (x) { if (x.id === a.s) o = x; }); return o ? along(pts(o, depth + 1), a.u == null ? 0.5 : a.u) : { x: 0, y: 0 }; }
        return { x: 0, y: 0 };
      }
      function pts(s, depth) { return s.route.map(function (a) { return where(a, depth || 0); }); }
      function along(L, u) {
        var tot = 0, i; for (i = 1; i < L.length; i++) tot += dist(L[i - 1], L[i]);
        var want = tot * u; for (i = 1; i < L.length; i++) { var d = dist(L[i - 1], L[i]); if (want <= d || i === L.length - 1) { var w = d ? Math.min(1, want / d) : 0; return { x: L[i - 1].x + (L[i].x - L[i - 1].x) * w, y: L[i - 1].y + (L[i].y - L[i - 1].y) * w }; } want -= d; }
        return L[0];
      }
      return { yo: yo, strs: S2.map(function (s) { var L = pts(s); L.front = s.front; L.id = s.id; return L; }) };
    }
    var markers = [];
    secs.forEach(function (s, i) { if (i) markers.push({ time: s.t0, type: 'section', label: 'Section ' + (i + 1) }); });
    events.forEach(function (e) { markers.push({ time: e.time, type: e.type, label: e.type + ' ' + e.s + (e.at && e.at.f ? ' ' + e.at.f : '') }); });
    return { total: total, fps: FPS, frames: Math.max(1, Math.round(total * FPS)), sections: secs, at: at, markers: markers, fingers: ch };
  }
  window.TRICK_ENGINE = { build: build, FINGERS: FINGERS, FINGER_NAMES: FINGER_NAMES, FPS: FPS, SPEED: SPEED };

  /* ---------- the Laboratory (phase 1) ---------- */
  var cv = document.querySelector('canvas.arc-lab'), tools = document.querySelector('.arc-labtools');
  if (!cv || !tools || !window.ARCADE || document.documentElement.classList.contains('m')) return;
  var SH = window.ARCADE_SHOW; if (!SH || !SH.chars) return;
  var W = 1045, H = 640, PIX = SH.PIX, COL = SH.COL, CH = SH.chars.zip;
  // the test trick (written by hand, to try the engine): Buddha's Revenge's first move, roughly, in four sections:
  // the breakaway (string from the knot), over the top catching NI, back over the throwhand catching W, and into the
  // 1.5 mount with the loop round the yoyo's gap (a second string from KL)
  var TEST = {
    v: 1, title: 'Test trick', char: 'zip', pivots: [],
    start: { yo: { x: -369, y: 32 }, strings: [{ id: 's1', route: [{ f: 'K' }, { yo: 1 }] }] },
    sections: [
      { path: [{ type: 'curve', pts: [[-470, 420], [-418, 874], [-300, 1120], [0, 1270], [471, 1290], [900, 1180], [1110, 900], [1130, 563]] }], easeIn: true },
      { path: [{ type: 'curve', pts: [[1020, 320], [700, 195], [391, 190], [80, 300], [-192, 683]] }], events: [{ t: 0, type: 'catch', s: 's1', at: { f: 'NI' }, i: 1 }] },
      { path: [{ type: 'curve', pts: [[-140, 930], [40, 1050], [290, 1070], [500, 960], [575, 763], [500, 540]] }], events: [{ t: 0, type: 'catch', s: 's1', at: { f: 'W' }, i: 2 }] },
      { path: [{ type: 'curve', pts: [[310, 462], [130, 560], [100, 740], [140, 890], [205, 950], [252, 905]] }], easeOut: true,
        events: [{ t: 0.12, type: 'add', s: 's2', route: [{ f: 'KL' }, { yo: 1 }] }] }
    ]
  };
  var trick = TEST, E = TRICK_ENGINE.build(trick), t = 0, playing = false;

  /* -- looks: the two boxes joined (one red line between them), the tools' rows -- */
  var gameBox = cv.closest('.entry'), lbBox = tools.closest('.entry');
  var css = document.createElement('style');
  css.textContent =
    'html.arc-lab-on .arc-labjoin-top{margin-bottom:0}' +
    'html.arc-lab-on .arc-labjoin-bot{border-top:0;margin-top:0}' +
    '.arc-labtools{padding:10px 14px 12px;color:#fff;font:14px "Times New Roman",Times,serif}' +
    '.arc-labtools canvas.arc-tl{display:block;width:100%!important;height:56px!important;max-height:56px;cursor:pointer}' +
    '.arc-tlrow{display:flex;align-items:center;gap:8px;margin-top:8px;flex-wrap:wrap}' +
    '.arc-tb{font:bold 12px Georgia,serif;color:var(--blue);background:var(--yellow);border:2px outset var(--yellow);padding:2px 9px;cursor:pointer;border-radius:0;min-width:34px}' +
    '.arc-tb:hover,.arc-tb:focus-visible{background:#fff;border-color:#fff;outline:none}.arc-tb:active{border-style:inset}' +
    '.arc-fr{font:bold 13px Georgia,serif;color:var(--yellow);margin-left:6px}' +
    '.arc-labnote{margin:8px 0 0;font-style:italic;color:rgba(255,255,255,.8)}';
  document.head.appendChild(css);
  gameBox.classList.add('arc-labjoin-top'); lbBox.classList.add('arc-labjoin-bot');
  var prevTab = window.ARCADE.onTab;
  window.ARCADE.onTab = function (g) { if (prevTab) prevTab(g); document.documentElement.classList.toggle('arc-lab-on', g === 'lab'); if (g !== 'lab') stop(); draw(); };
  document.documentElement.classList.toggle('arc-lab-on', window.ARCADE.tab === 'lab');

  tools.innerHTML = '<canvas class="arc-tl" aria-label="Timeline"></canvas>' +
    '<div class="arc-tlrow"><button type="button" class="arc-tb" data-a="play">Play</button><button type="button" class="arc-tb" data-a="back" title="One frame back (←)">◀</button>' +
    '<button type="button" class="arc-tb" data-a="fwd" title="One frame on (→)">▶</button><button type="button" class="arc-tb" data-a="start" title="To the start">⏮</button><span class="arc-fr"></span></div>' +
    '<p class="arc-labnote">Phase 1: the player, with a test trick written by hand (roughly Buddha’s Revenge’s first move). The drawing tools come next.</p>';
  var tl = tools.querySelector('.arc-tl'), fr = tools.querySelector('.arc-fr'), playBtn = tools.querySelector('[data-a="play"]');

  /* -- the canvas: the character, his finger pivots, the strings and the yoyo; drawn small and blown up, as the games are -- */
  var buf = document.createElement('canvas'); buf.width = Math.ceil(W / PIX); buf.height = Math.ceil(H / PIX);
  var g = buf.getContext('2d'), ctx = cv.getContext('2d'), red = new Image(); red.src = 'assets/zip-yoyo.png'; red.onload = function () { draw(); };
  var holder = { cv: cv };
  function ready(i) { return !!(i && i.complete && i.naturalWidth > 0); }
  function yoyoPic() { var n = window.ZIP_YOYO ? window.ZIP_YOYO.now() : 'red', i = window.ZIP_YOYO ? window.ZIP_YOYO.img(n) : red; return ready(i) ? i : red; }
  function draw() {
    if (window.ARCADE.tab !== 'lab') return;
    var k = 1 / PIX;
    SH.fit(holder);
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = true;
    g.fillStyle = COL.blue; g.fillRect(0, 0, buf.width, buf.height);
    if (ready(CH.pic)) CH.drawPic(g, k);
    // the finger pivots: small rings, named
    g.font = 'bold ' + Math.round(13 * k) + 'px Georgia, serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
    Object.keys(E.fingers).forEach(function (n) {
      var q = CH.map(E.fingers[n]);
      g.strokeStyle = COL.yellow; g.lineWidth = 2 * k; g.beginPath(); g.arc(q.x * k, q.y * k, 5 * k, 0, Math.PI * 2); g.stroke();
      g.fillStyle = COL.yellow; g.fillText(n, (q.x + 8) * k, (q.y - 9) * k);
    });
    var sc = E.at(t);
    function strs(front) {
      g.strokeStyle = COL.string; g.lineWidth = 2 * 1.7 * k; g.lineJoin = 'round'; g.lineCap = 'round';
      sc.strs.forEach(function (L) { if (!!L.front !== front) return; g.beginPath(); L.forEach(function (p, j) { var q = CH.map(p); if (j) g.lineTo(q.x * k, q.y * k); else g.moveTo(q.x * k, q.y * k); }); g.stroke(); });
    }
    strs(false);
    var im = yoyoPic(), y = CH.map(sc.yo), w = SH.SPRITE.w * CH.yoScale, h = SH.SPRITE.h * CH.yoScale;
    if (ready(im)) {
      if (im !== red) { var kk = Math.min(w / im.naturalWidth, h / im.naturalHeight) * 1.05; w = im.naturalWidth * kk; h = im.naturalHeight * kk; }
      g.drawImage(im, (y.x - w / 2) * k, (y.y - h / 2) * k, w * k, h * k);
    }
    strs(true);
    g.fillStyle = COL.yellow; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.font = 'bold ' + Math.round(28 * k) + 'px Georgia, serif'; g.fillText('TRICK LABORATORY', W / 2 * k, 50 * k);
    ctx.imageSmoothingEnabled = false; ctx.drawImage(buf, 0, 0, cv.width, cv.height);
    drawTimeline();
  }

  /* -- the timeline: sections as bands, events as marks, frames ticked, the playhead; click or drag to scrub -- */
  var MARK = { catch: COL.yellow, release: '#ffffff', add: 'rgb(242, 32, 15)', remove: 'rgb(242, 32, 15)', anchor: 'rgb(120, 220, 255)', slack: 'rgb(140, 255, 140)', taut: 'rgb(140, 255, 140)' };
  function drawTimeline() {
    var dpr = window.devicePixelRatio || 1, w = Math.round(tl.clientWidth * dpr), h = Math.round(tl.clientHeight * dpr);
    if (!w || !h) return;
    if (tl.width !== w || tl.height !== h) { tl.width = w; tl.height = h; }
    var x = tl.getContext('2d'), X = function (tt) { return 6 * dpr + (w - 12 * dpr) * tt / E.total; };
    x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = COL.blue; x.fillRect(0, 0, w, h);
    // sections: alternate bands, their numbers
    E.sections.forEach(function (s, i) {
      x.fillStyle = i % 2 ? 'rgba(255,255,255,.06)' : 'rgba(255,255,255,.12)'; x.fillRect(X(s.t0), 4 * dpr, X(s.t1) - X(s.t0), h - 24 * dpr);
      x.fillStyle = 'rgba(255,229,41,.75)'; x.font = 'bold ' + (10 * dpr) + 'px Georgia, serif'; x.textAlign = 'left'; x.fillText(String(i + 1), X(s.t0) + 3 * dpr, 15 * dpr);
    });
    // frame ticks (every frame when they fit, else every 5th / 30th), numbered every second
    var every = (w / E.frames) > 6 * dpr ? 1 : (w / E.frames) > 1.4 * dpr ? 5 : 30;
    x.fillStyle = 'rgba(255,255,255,.5)';
    for (var f = 0; f <= E.frames; f += every) { var xx = X(f / E.fps); x.fillRect(xx, h - 20 * dpr, 1 * dpr, f % 30 ? 4 * dpr : 8 * dpr); }
    x.fillStyle = 'rgba(255,255,255,.75)'; x.font = (9 * dpr) + 'px Georgia, serif'; x.textAlign = 'center';
    for (var sN = 0; sN <= E.total; sN++) x.fillText(String(sN * E.fps), X(sN), h - 3 * dpr);
    // events and section boundaries
    E.markers.forEach(function (m) {
      var xx = X(m.time);
      if (m.type === 'section') { x.fillStyle = 'rgb(242, 32, 15)'; x.fillRect(xx - 1 * dpr, 4 * dpr, 2 * dpr, h - 24 * dpr); return; }
      x.fillStyle = MARK[m.type] || '#fff'; x.beginPath(); x.moveTo(xx, 22 * dpr); x.lineTo(xx - 5 * dpr, 30 * dpr); x.lineTo(xx + 5 * dpr, 30 * dpr); x.closePath(); x.fill();
    });
    // the playhead
    var px = X(t); x.fillStyle = COL.yellow; x.fillRect(px - 1 * dpr, 0, 2 * dpr, h - 20 * dpr);
    var n = Math.round(t * E.fps);
    fr.textContent = 'Frame ' + n + ' of ' + E.frames + '   ·   ' + t.toFixed(2) + ' s';
  }
  function scrubTo(e) { var r = tl.getBoundingClientRect(), u = (e.clientX - r.left - 6) / (r.width - 12); setT(Math.max(0, Math.min(1, u)) * E.total); }
  var dragging = false;
  tl.addEventListener('mousedown', function (e) { dragging = true; stop(); scrubTo(e); });
  window.addEventListener('mousemove', function (e) { if (dragging) scrubTo(e); });
  window.addEventListener('mouseup', function () { dragging = false; });
  // (the hover tells what a mark is)
  tl.addEventListener('mousemove', function (e) {
    var r = tl.getBoundingClientRect(), x = e.clientX - r.left, best = null, bd = 7;
    E.markers.forEach(function (m) { var mx = 6 + (r.width - 12) * m.time / E.total; if (Math.abs(mx - x) < bd) { bd = Math.abs(mx - x); best = m; } });
    tl.title = best ? best.label + ' (frame ' + Math.round(best.time * E.fps) + ')' : '';
  });

  /* -- playing and stepping -- */
  function setT(v) { t = Math.max(0, Math.min(E.total, v)); draw(); }
  function frameStep(d) { stop(); setT((Math.round(t * E.fps) + d) / E.fps); }
  function play() { if (t >= E.total - 1e-6) t = 0; playing = true; playBtn.textContent = 'Stop'; last = 0; requestAnimationFrame(tick); }
  function stop() { playing = false; playBtn.textContent = 'Play'; }
  var last = 0;
  function tick(ts) {
    if (!playing) return;
    var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0; last = ts;
    t += dt; if (t >= E.total) { t = E.total; stop(); }
    draw(); if (playing) requestAnimationFrame(tick);
  }
  tools.addEventListener('click', function (e) {
    var b = e.target.closest('[data-a]'); if (!b) return;
    var a = b.getAttribute('data-a');
    if (a === 'play') { if (playing) stop(); else play(); }
    else if (a === 'back') frameStep(-1); else if (a === 'fwd') frameStep(1); else if (a === 'start') { stop(); setT(0); }
    b.blur();
  });
  window.addEventListener('keydown', function (e) {
    if (window.ARCADE.tab !== 'lab' || (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName))) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); frameStep(-1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); frameStep(1); }
    else if (e.key === ' ') { e.preventDefault(); if (playing) stop(); else play(); }
  });
  window.addEventListener('resize', draw);
  if (CH.pic && !ready(CH.pic)) CH.pic.addEventListener('load', draw);
  setTimeout(draw, 100);
  window.TRICK_LAB = { engine: function () { return E; }, setT: setT, trick: function () { return trick; } };
})();
