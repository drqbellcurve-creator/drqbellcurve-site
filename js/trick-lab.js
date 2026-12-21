/* The Trick Laboratory (zip.html, its TRICK LABORATORY tab; the user's plan of 2026-12-20): players animate their own
   tricks and submit them to the Trick Library. Built in phases. Phase 1: the joined boxes, the canvas with the
   character and his finger pivots, the timeline (play, stop, scrub, frame by frame). Phase 2 (this): the yoyo's path,
   section by section, from pieces: lines, circles and ellipses (swept round as far as wanted: the trim), curves through
   points, and freehand (smoothed into a curve through points); each piece starts where the last ended, so the path
   can't come apart; each has its own speed; a section eases in and out if set. Sections chain: each starts where the
   one before ended, and going back to change one carries the later ones along. Undo, and the draft kept in this browser.
   The trick itself is data (see js/trick-engine.js); this file is the tool. */
(function () {
  'use strict';
  var cv = document.querySelector('canvas.arc-lab'), tools = document.querySelector('.arc-labtools');
  var TE = window.TRICK_ENGINE, SH = window.ARCADE_SHOW;
  if (!cv || !tools || !TE || !SH || !SH.chars || !window.ARCADE || document.documentElement.classList.contains('m')) return;
  var W = 1045, H = 640, PIX = SH.PIX, COL = SH.COL, FPS = TE.FPS;
  var BASE = SH.chars.zip;   // (the character's picture)
  // the character in the Laboratory: as big as the box's height allows (the user: no title, more room), feet at its foot
  var PIC = { w: 896, h: 1200, s: 4 / 15 }, ZL = 1.95, CX = W / 2, FY = 636;
  var VIEW = {
    map: function (p) { return { x: CX + (p.x - PIC.w / 2) * PIC.s * ZL, y: FY - (PIC.h - p.y) * PIC.s * ZL }; },
    inv: function (q) { return { x: (q.x - CX) / (PIC.s * ZL) + PIC.w / 2, y: PIC.h - (FY - q.y) / (PIC.s * ZL) }; },
    drawPic: function (g, k) { var w = PIC.w * PIC.s * ZL, h = PIC.h * PIC.s * ZL; g.drawImage(BASE.pic, (CX - w / 2) * k, (FY - h) * k, w * k, h * k); },
    yoScale: PIC.s * ZL
  };

  /* ---------- the trick being made (the draft: kept in this browser as it changes) ---------- */
  var DRAFT_KEY = 'trickLabDraft';
  function blank() {
    var T = TE.TRAPEZE;
    return { v: 1, title: '', char: 'zip', pivots: [],
      start: { yo: { x: T.x, y: T.y }, strings: [{ id: 's1', route: [{ f: 'K' }, { yo: 1 }, { f: 'NI' }] }] },
      sections: [{ from: { x: T.x, y: T.y }, path: [], easeIn: true, easeOut: true, events: [] }] };
  }
  // a test trick written by hand (roughly Buddha's Revenge's first move), to see the player work
  function test() {
    return { v: 1, title: 'Test trick', char: 'zip', pivots: [],
      start: { yo: { x: -369, y: 32 }, strings: [{ id: 's1', route: [{ f: 'K' }, { yo: 1 }] }] },
      sections: [
        { from: { x: -369, y: 32 }, path: [{ type: 'curve', pts: [[-470, 420], [-418, 874], [-300, 1120], [0, 1270], [471, 1290], [900, 1180], [1110, 900], [1130, 563]] }], easeIn: true, events: [] },
        { from: { x: 1130, y: 563 }, path: [{ type: 'curve', pts: [[1020, 320], [700, 195], [391, 190], [80, 300], [-192, 683]] }], events: [{ t: 0, type: 'catch', s: 's1', at: { f: 'NI' }, i: 1 }] },
        { from: { x: -192, y: 683 }, path: [{ type: 'curve', pts: [[-140, 930], [40, 1050], [290, 1070], [500, 960], [575, 763], [500, 540]] }], events: [{ t: 0, type: 'catch', s: 's1', at: { f: 'W' }, i: 2 }] },
        { from: { x: 500, y: 540 }, path: [{ type: 'curve', pts: [[310, 462], [130, 560], [100, 740], [140, 890], [205, 950], [252, 905]] }], easeOut: true,
          events: [{ t: 0.12, type: 'add', s: 's2', route: [{ f: 'B' }, { yo: 1 }] }] }
      ] };
  }
  var trick = (function () { try { var d = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null'); if (d && d.v === 1 && d.sections && d.sections.length) return d; } catch (e) {} return blank(); })();
  var E = TE.build(trick), t = 0, playing = false, cs = 0, tool = 'line', sel = -1, pending = null, snapOn = true, undo = [];
  function rebuild() { E = TE.build(trick); if (t > E.total) t = E.total; }
  function save() { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(trick)); } catch (e) {} }
  function change(fn) { undo.push(JSON.stringify(trick)); if (undo.length > 80) undo.shift(); fn(); rebuild(); save(); draw(); syncUI(); }
  function undoIt() { if (!undo.length) return; trick = JSON.parse(undo.pop()); cs = Math.min(cs, trick.sections.length - 1); sel = -1; pending = null; rebuild(); save(); draw(); syncUI(); }

  /* ---------- looks ---------- */
  var gameBox = cv.closest('.entry'), lbBox = tools.closest('.entry');
  var css = document.createElement('style');
  css.textContent =
    'html.arc-lab-on .arc-labjoin-top{margin-bottom:0}' +
    'html.arc-lab-on .arc-labjoin-bot{border-top:0;margin-top:0}' +
    '.arc-labtools{padding:10px 14px 12px;color:#fff;font:14px "Times New Roman",Times,serif}' +
    '.arc-labtools canvas.arc-tl{display:block;width:100%!important;height:56px!important;max-height:56px;cursor:pointer}' +
    '.arc-tlrow{display:flex;align-items:center;gap:6px;margin-top:8px;flex-wrap:wrap}' +
    '.arc-tlrow .lbl{font:bold 12px Georgia,serif;color:var(--yellow);margin-right:2px}' +
    '.arc-tlrow .sep{width:10px}' +
    '.arc-tb{font:bold 12px Georgia,serif;color:var(--blue);background:var(--yellow);border:2px outset var(--yellow);padding:2px 8px;cursor:pointer;border-radius:0;min-width:30px}' +
    '.arc-tb:hover,.arc-tb:focus-visible{background:#fff;border-color:#fff;outline:none}.arc-tb:active{border-style:inset}' +
    '.arc-tb.on{background:#fff;border-color:#fff;border-style:inset}' +
    '.arc-tb:disabled{opacity:.45;cursor:default}' +
    '.arc-fr{font:bold 13px Georgia,serif;color:var(--yellow);margin-left:6px}' +
    '.arc-tlrow label{font:13px "Times New Roman",Times,serif;color:#fff;display:inline-flex;align-items:center;gap:3px;cursor:pointer}' +
    '.arc-tlrow input[type=range]{width:120px;accent-color:var(--yellow)}' +
    '.arc-labnote{margin:8px 0 0;font-style:italic;color:rgba(255,255,255,.85);min-height:1.2em}';
  document.head.appendChild(css);
  gameBox.classList.add('arc-labjoin-top'); lbBox.classList.add('arc-labjoin-bot');
  var prevTab = window.ARCADE.onTab;
  window.ARCADE.onTab = function (g) { if (prevTab) prevTab(g); document.documentElement.classList.toggle('arc-lab-on', g === 'lab'); if (g !== 'lab') stop(); draw(); };
  document.documentElement.classList.toggle('arc-lab-on', window.ARCADE.tab === 'lab');

  function btn(a, label, title) { return '<button type="button" class="arc-tb" data-a="' + a + '"' + (title ? ' title="' + title + '"' : '') + '>' + label + '</button>'; }
  tools.innerHTML = '<canvas class="arc-tl" aria-label="Timeline"></canvas>' +
    '<div class="arc-tlrow">' + btn('play', 'Play') + btn('back', '◀', 'One frame back (←)') + btn('fwd', '▶', 'One frame on (→)') + btn('start', '⏮', 'To the start') + '<span class="arc-fr"></span></div>' +
    '<div class="arc-tlrow"><span class="lbl">Section</span>' + btn('secprev', '◀', 'The section before') + '<span class="arc-fr" data-v="sec"></span>' + btn('secnext', '▶', 'The next section') +
      btn('secadd', '+ Section', 'A new section after this one, starting where it ends') + btn('secdel', 'Delete section') + '<span class="sep"></span>' +
      '<label><input type="checkbox" data-v="easeIn"> Ease in</label><label><input type="checkbox" data-v="easeOut"> Ease out</label></div>' +
    '<div class="arc-tlrow"><span class="lbl">Path</span>' + btn('t-edit', 'Edit', 'Pick a piece; drag its ends or points') + btn('t-line', 'Line') + btn('t-circle', 'Circle') + btn('t-ellipse', 'Ellipse') +
      btn('t-curve', 'Curve', 'A smooth curve through points you click') + btn('t-free', 'Freehand') + '<span class="sep"></span>' + btn('del', 'Delete piece') + btn('undo', 'Undo', 'Undo (Ctrl+Z)') +
      '<span class="sep"></span><label>Speed <input type="range" min="0.25" max="3" step="0.05" data-v="speed"></label><span class="arc-fr" data-v="speedv"></span>' +
      '<span class="sep"></span><label><input type="checkbox" data-v="snap" checked> Snap to fingers</label></div>' +
    '<div class="arc-tlrow">' + btn('new', 'New trick', 'Start again from the trapeze') + btn('test', 'Load the test trick') + '</div>' +
    '<p class="arc-labnote"></p>';
  var tl = tools.querySelector('.arc-tl'), fr = tools.querySelector('.arc-fr'), playBtn = tools.querySelector('[data-a="play"]'), note = tools.querySelector('.arc-labnote');
  function q(sel2) { return tools.querySelector(sel2); }
  var HINT = {
    edit: 'Click a piece to pick it (its speed shows on the slider); drag its end, its points or a circle’s middle to reshape or trim it.',
    line: 'Click where the line ends. It starts where the path is now.',
    circle: 'Click the circle’s middle: it goes through where the path is now. Then move round it as far as you want, and click.',
    ellipse: 'Click the ellipse’s middle, move to shape it and click; then move round it as far as you want, and click.',
    curve: 'Click points for the curve to pass through; double-click or press Enter to finish (Esc to drop it).',
    free: 'Hold the mouse down and draw; it becomes a smooth curve through points when you let go.'
  };
  function syncUI() {
    [].forEach.call(tools.querySelectorAll('[data-a^="t-"]'), function (b) { b.classList.toggle('on', b.getAttribute('data-a') === 't-' + tool); });
    var sec = trick.sections[cs];
    q('[data-v="sec"]').textContent = (cs + 1) + ' of ' + trick.sections.length;
    q('[data-v="easeIn"]').checked = !!sec.easeIn; q('[data-v="easeOut"]').checked = !!sec.easeOut;
    q('[data-a="secprev"]').disabled = cs === 0; q('[data-a="secnext"]').disabled = cs >= trick.sections.length - 1;
    q('[data-a="secdel"]').disabled = trick.sections.length < 2;
    var pc = sel >= 0 && sec.path[sel], sp = pc ? pc.speed || 1 : 1;
    q('[data-v="speed"]').disabled = !pc; q('[data-v="speed"]').value = sp;
    q('[data-v="speedv"]').textContent = pc ? sp.toFixed(2) + '×' : 'pick a piece';
    q('[data-a="del"]').disabled = !sec.path.length;
    q('[data-a="undo"]').disabled = !undo.length;
    note.textContent = HINT[tool] || '';
  }

  /* ---------- drawing ---------- */
  var buf = document.createElement('canvas'); buf.width = Math.ceil(W / PIX); buf.height = Math.ceil(H / PIX);
  var g = buf.getContext('2d'), ctx = cv.getContext('2d'), red = new Image(); red.src = 'assets/zip-yoyo.png'; red.onload = function () { draw(); };
  var holder = { cv: cv };
  function ready(i) { return !!(i && i.complete && i.naturalWidth > 0); }
  function yoyoPic() { var n = window.ZIP_YOYO ? window.ZIP_YOYO.now() : 'red', i = window.ZIP_YOYO ? window.ZIP_YOYO.img(n) : red; return ready(i) ? i : red; }
  function poly(pts, k, color, width, dash) {
    if (pts.length < 2) return;
    g.strokeStyle = color; g.lineWidth = width * k; g.lineJoin = 'round'; g.lineCap = 'round'; g.setLineDash(dash ? dash.map(function (d) { return d * k; }) : []);
    g.beginPath(); pts.forEach(function (p, j) { var m = VIEW.map(p); if (j) g.lineTo(m.x * k, m.y * k); else g.moveTo(m.x * k, m.y * k); }); g.stroke(); g.setLineDash([]);
  }
  function dot(p, k, r, fill, ring) { var m = VIEW.map(p); g.beginPath(); g.arc(m.x * k, m.y * k, r * k, 0, Math.PI * 2); if (fill) { g.fillStyle = fill; g.fill(); } if (ring) { g.strokeStyle = ring; g.lineWidth = 2 * k; g.stroke(); } }
  function square(p, k, color) { var m = VIEW.map(p), r = 5; g.fillStyle = color; g.fillRect((m.x - r) * k, (m.y - r) * k, 2 * r * k, 2 * r * k); }
  function chainEnd() { var s = E.sections[cs]; return s ? s.end : trick.start.yo; }
  function draw() {
    if (window.ARCADE.tab !== 'lab') return;
    var k = 1 / PIX;
    SH.fit(holder);
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = true;
    g.fillStyle = COL.blue; g.fillRect(0, 0, buf.width, buf.height);
    if (ready(BASE.pic)) VIEW.drawPic(g, k);
    // the finger pivots: small rings, named
    g.font = 'bold ' + Math.round(14 * k) + 'px Georgia, serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
    Object.keys(E.fingers).forEach(function (n) {
      dot(E.fingers[n], k, 5, null, COL.yellow);
      var m = VIEW.map(E.fingers[n]); g.fillStyle = COL.yellow; g.fillText(n, (m.x + 8) * k, (m.y - 10) * k);
    });
    // the path: the other sections faint, this one bright, the piece picked in white
    E.sections.forEach(function (s, i) {
      if (i === cs) return;
      poly(s.samples, k, 'rgba(255,255,255,.35)', 1.5);
    });
    var S = E.sections[cs];
    if (S) {
      S.pieces.forEach(function (pp, j) { poly(S.samples.slice(pp.s0, pp.s1 + 1), k, j === sel ? '#ffffff' : COL.yellow, j === sel ? 3 : 2.2); });
      dot(S.start, k, 6, null, 'rgb(140, 255, 140)');   // where this section starts (where the last one ended)
      if (tool === 'edit') S.pieces.forEach(function (pp, j) {
        square(pp.end, k, j === sel ? '#ffffff' : COL.yellow);
        if (pp.pc.type === 'curve') pp.pc.pts.forEach(function (c) { dot({ x: c[0], y: c[1] }, k, 4, 'rgba(255,255,255,.9)'); });
        if (pp.pc.type === 'arc') { dot(pp.pc.c, k, 4, null, '#ffffff'); }
      });
    }
    if (pending) drawPending(k);
    // the strings and the yoyo, at the playhead
    var sc = E.at(t);
    sc.strs.forEach(function (L) { if (!L.front) poly(L, k, COL.string, 2 * 1.95); });
    var im = yoyoPic(), y = VIEW.map(sc.yo), w = SH.SPRITE.w * VIEW.yoScale, h = SH.SPRITE.h * VIEW.yoScale;
    if (ready(im)) {
      if (im !== red) { var kk = Math.min(w / im.naturalWidth, h / im.naturalHeight) * 1.05; w = im.naturalWidth * kk; h = im.naturalHeight * kk; }
      g.drawImage(im, (y.x - w / 2) * k, (y.y - h / 2) * k, w * k, h * k);
    }
    sc.strs.forEach(function (L) { if (L.front) poly(L, k, COL.string, 2 * 1.95); });
    ctx.imageSmoothingEnabled = false; ctx.drawImage(buf, 0, 0, cv.width, cv.height);
    drawTimeline();
  }
  // a piece being made, dashed
  function drawPending(k) {
    var S = chainEnd(), pc = pendingPiece();
    if (pc) { var fn = TE.pieceFn(pc, S), pts = []; for (var i = 0; i <= 120; i++) pts.push(fn(i / 120)); poly(pts, k, COL.yellow, 2, [6, 5]); }
    if (pending.c) dot(pending.c, k, 4, null, '#ffffff');
    if (pending.kind === 'ellipse' && !pending.fixed && pending.rx) {   // (its whole shape, while it's being shaped)
      var o = []; for (var a = 0; a <= 64; a++) o.push({ x: pending.c.x + pending.rx * Math.cos(a / 64 * Math.PI * 2), y: pending.c.y + pending.ry * Math.sin(a / 64 * Math.PI * 2) });
      poly(o, k, 'rgba(255,255,255,.5)', 1.5, [4, 4]);
    }
    if (pending.kind === 'circle' && pending.r) {
      var o2 = []; for (var b = 0; b <= 64; b++) o2.push({ x: pending.c.x + pending.r * Math.cos(b / 64 * Math.PI * 2), y: pending.c.y + pending.r * Math.sin(b / 64 * Math.PI * 2) });
      poly(o2, k, 'rgba(255,255,255,.5)', 1.5, [4, 4]);
    }
    if (pending.raw) poly(pending.raw, k, '#ffffff', 2);
  }

  /* ---------- the timeline ---------- */
  var MARK = { catch: COL.yellow, release: '#ffffff', add: 'rgb(242, 32, 15)', remove: 'rgb(242, 32, 15)', anchor: 'rgb(120, 220, 255)', slack: 'rgb(140, 255, 140)', taut: 'rgb(140, 255, 140)' };
  function drawTimeline() {
    var dpr = window.devicePixelRatio || 1, w = Math.round(tl.clientWidth * dpr), h = Math.round(tl.clientHeight * dpr);
    if (!w || !h) return;
    if (tl.width !== w || tl.height !== h) { tl.width = w; tl.height = h; }
    var x = tl.getContext('2d'), X = function (tt) { return 6 * dpr + (w - 12 * dpr) * tt / E.total; };
    x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = COL.blue; x.fillRect(0, 0, w, h);
    E.sections.forEach(function (s, i) {
      x.fillStyle = i % 2 ? 'rgba(255,255,255,.06)' : 'rgba(255,255,255,.12)'; x.fillRect(X(s.t0), 4 * dpr, X(s.t1) - X(s.t0), h - 24 * dpr);
      if (i === cs) { x.strokeStyle = COL.yellow; x.lineWidth = 2 * dpr; x.strokeRect(X(s.t0) + dpr, 5 * dpr, X(s.t1) - X(s.t0) - 2 * dpr, h - 26 * dpr); }
      x.fillStyle = 'rgba(255,229,41,.85)'; x.font = 'bold ' + (10 * dpr) + 'px Georgia, serif'; x.textAlign = 'left'; x.fillText(String(i + 1), X(s.t0) + 4 * dpr, 16 * dpr);
    });
    var every = (w / E.frames) > 6 * dpr ? 1 : (w / E.frames) > 1.4 * dpr ? 5 : 30;
    x.fillStyle = 'rgba(255,255,255,.5)';
    for (var f = 0; f <= E.frames; f += every) { var xx = X(f / FPS); x.fillRect(xx, h - 20 * dpr, 1 * dpr, f % 30 ? 4 * dpr : 8 * dpr); }
    x.fillStyle = 'rgba(255,255,255,.75)'; x.font = (9 * dpr) + 'px Georgia, serif'; x.textAlign = 'center';
    for (var sN = 0; sN <= E.total; sN++) x.fillText(String(sN * FPS), X(sN), h - 3 * dpr);
    E.markers.forEach(function (m) {
      var xx = X(m.time);
      if (m.type === 'section') { x.fillStyle = 'rgb(242, 32, 15)'; x.fillRect(xx - 1 * dpr, 4 * dpr, 2 * dpr, h - 24 * dpr); return; }
      x.fillStyle = MARK[m.type] || '#fff'; x.beginPath(); x.moveTo(xx, 22 * dpr); x.lineTo(xx - 5 * dpr, 30 * dpr); x.lineTo(xx + 5 * dpr, 30 * dpr); x.closePath(); x.fill();
    });
    var px = X(t); x.fillStyle = COL.yellow; x.fillRect(px - 1 * dpr, 0, 2 * dpr, h - 20 * dpr);
    fr.textContent = 'Frame ' + Math.round(t * FPS) + ' of ' + E.frames + '   ·   ' + t.toFixed(2) + ' s';
  }
  function secAt(tt) { var i = 0; E.sections.forEach(function (s, j) { if (tt >= s.t0 - 1e-9) i = j; }); return i; }
  function scrubTo(e) { var r = tl.getBoundingClientRect(), u = (e.clientX - r.left - 6) / (r.width - 12); setT(Math.max(0, Math.min(1, u)) * E.total); var c = secAt(t); if (c !== cs) { cs = c; sel = -1; pending = null; syncUI(); draw(); } }
  var dragging = false;
  tl.addEventListener('mousedown', function (e) { dragging = true; stop(); scrubTo(e); });
  window.addEventListener('mousemove', function (e) { if (dragging) scrubTo(e); });
  window.addEventListener('mouseup', function () { dragging = false; });
  tl.addEventListener('mousemove', function (e) {
    var r = tl.getBoundingClientRect(), x = e.clientX - r.left, best = null, bd = 7;
    E.markers.forEach(function (m) { var mx = 6 + (r.width - 12) * m.time / E.total; if (Math.abs(mx - x) < bd) { bd = Math.abs(mx - x); best = m; } });
    tl.title = best ? best.label + ' (frame ' + Math.round(best.time * FPS) + ')' : '';
  });

  /* ---------- playing and stepping ---------- */
  function setT(v) { t = Math.max(0, Math.min(E.total, v)); draw(); }
  function frameStep(d) { stop(); setT((Math.round(t * FPS) + d) / FPS); }
  function play() { if (t >= E.total - 1e-6) t = 0; playing = true; playBtn.textContent = 'Stop'; last = 0; requestAnimationFrame(tick); }
  function stop() { playing = false; playBtn.textContent = 'Play'; }
  var last = 0;
  function tick(ts) {
    if (!playing) return;
    var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0; last = ts;
    t += dt; if (t >= E.total) { t = E.total; stop(); }
    draw(); if (playing) requestAnimationFrame(tick);
  }

  /* ---------- making the path ---------- */
  function deg(a) { return a * 180 / Math.PI; }
  function ang(c, p, rx, ry) { return Math.atan2((p.y - c.y) / (ry || 1), (p.x - c.x) / (rx || 1)); }
  function unwrap(prev, a) { var d = a - prev; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }
  // the section's pieces are kept as drawn; it's shown moved by (dx, dy): points from the screen are moved back
  function toDrawn(p) { var s = E.sections[cs]; return s ? { x: p.x - s.dx, y: p.y - s.dy } : p; }
  function snap(p) {
    if (!snapOn) return p;
    var best = null, bd = 14 / (PIC.s * ZL);   // (14 of the box's units)
    Object.keys(E.fingers).forEach(function (n) { var f = E.fingers[n], d = Math.hypot(f.x - p.x, f.y - p.y); if (d < bd) { bd = d; best = f; } });
    (trick.pivots || []).forEach(function (f) { var d = Math.hypot(f.x - p.x, f.y - p.y); if (d < bd) { bd = d; best = f; } });
    return best ? { x: best.x, y: best.y } : p;
  }
  function evPoint(e) { var r = cv.getBoundingClientRect(); return VIEW.inv({ x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }); }
  // the piece being made, as it would be (in the screen's place: from the path's end now)
  function pendingPiece() {
    if (!pending) return null;
    if (pending.kind === 'line' && pending.to) return { type: 'line', to: pending.to };
    if ((pending.kind === 'circle' || pending.kind === 'ellipse') && pending.sweep != null) {
      var rx = pending.kind === 'circle' ? pending.r : pending.rx, ry = pending.kind === 'circle' ? pending.r : pending.ry;
      return { type: 'arc', c: pending.c, rx: rx, ry: ry, a0: deg(pending.a0), a1: deg(pending.a0 + pending.sweep) };
    }
    if (pending.kind === 'curve' && pending.pts.length) return { type: 'curve', pts: pending.pts.concat(pending.mouse ? [pending.mouse] : []).map(function (p) { return [p.x, p.y]; }) };
    return null;
  }
  function addPiece(pc) {
    // (kept as drawn: moved back by the section's shift)
    var s = E.sections[cs], dx = s ? s.dx : 0, dy = s ? s.dy : 0;
    function back(p) { return { x: p.x - dx, y: p.y - dy }; }
    if (pc.to) pc.to = back(pc.to);
    if (pc.c) pc.c = back(pc.c);
    if (pc.pts) pc.pts = pc.pts.map(function (p) { var b = back({ x: p[0], y: p[1] }); return [Math.round(b.x), Math.round(b.y)]; });
    ['rx', 'ry', 'a0', 'a1'].forEach(function (k2) { if (pc[k2] != null) pc[k2] = Math.round(pc[k2] * 10) / 10; });
    if (pc.to) pc.to = { x: Math.round(pc.to.x), y: Math.round(pc.to.y) };
    if (pc.c) pc.c = { x: Math.round(pc.c.x), y: Math.round(pc.c.y) };
    pc.speed = 1;
    change(function () { trick.sections[cs].path.push(pc); sel = trick.sections[cs].path.length - 1; });
    pending = null;
    // the playhead to the new end of this section, to see it
    t = E.sections[cs].t1 - 1e-6; draw();
  }
  // simplify a freehand line into points for a smooth curve: one every SPACE picture pixels along it
  function simplify(raw) {
    var SPACE = 60, out = [], acc = 0;
    for (var i = 1; i < raw.length; i++) { acc += Math.hypot(raw[i].x - raw[i - 1].x, raw[i].y - raw[i - 1].y); if (acc >= SPACE) { out.push(raw[i]); acc = 0; } }
    var lastP = raw[raw.length - 1]; if (!out.length || out[out.length - 1] !== lastP) out.push(lastP);
    return out;
  }
  var drag = null;   // (edit: what's being dragged)
  cv.addEventListener('mousedown', function (e) {
    if (window.ARCADE.tab !== 'lab' || e.button !== 0) return;
    stop();
    var p = evPoint(e), S = chainEnd();
    if (tool === 'edit') { drag = pick(p); if (!drag) { sel = pieceAt(p); syncUI(); draw(); } else { undo.push(JSON.stringify(trick)); sel = drag.j; syncUI(); } return; }
    if (tool === 'free') { pending = { kind: 'free', raw: [S, p] }; draw(); return; }
    var sp = snap(p);
    if (tool === 'line') { addPiece({ type: 'line', to: sp }); return; }
    if (tool === 'circle') {
      if (!pending) { pending = { kind: 'circle', c: sp, r: Math.hypot(S.x - sp.x, S.y - sp.y), a0: ang(sp, S), sweep: 0, prev: ang(sp, S) }; draw(); }
      else if (Math.abs(pending.sweep) > 0.05) addPiece(pendingPiece());
      return;
    }
    if (tool === 'ellipse') {
      if (!pending) { pending = { kind: 'ellipse', c: sp }; ellipseShape(p); draw(); }
      else if (!pending.fixed) { pending.fixed = true; pending.a0 = ang(pending.c, S, pending.rx, pending.ry); pending.prev = pending.a0; pending.sweep = 0; draw(); }
      else if (Math.abs(pending.sweep) > 0.05) addPiece(pendingPiece());
      return;
    }
    if (tool === 'curve') {
      if (!pending) pending = { kind: 'curve', pts: [] };
      var lp = pending.pts[pending.pts.length - 1];
      if (!lp || Math.hypot(lp.x - sp.x, lp.y - sp.y) > 3) pending.pts.push(sp);
      draw(); return;
    }
  });
  function ellipseShape(p) {
    var S = chainEnd(), c = pending.c, kx = Math.abs(p.x - c.x) || 1, ky = Math.abs(p.y - c.y) || 1, ratio = Math.max(0.2, Math.min(5, ky / kx));
    var rx = Math.hypot(S.x - c.x, (S.y - c.y) / ratio) || 40;
    pending.rx = rx; pending.ry = rx * ratio;
  }
  cv.addEventListener('mousemove', function (e) {
    if (window.ARCADE.tab !== 'lab') return;
    var p = evPoint(e);
    if (drag) { dragTo(drag, snap(p)); return; }
    if (!pending) return;
    if (pending.kind === 'free') { var lp = pending.raw[pending.raw.length - 1]; if (Math.hypot(lp.x - p.x, lp.y - p.y) > 8) pending.raw.push(p); draw(); return; }
    if (pending.kind === 'circle' || (pending.kind === 'ellipse' && pending.fixed)) {
      var a = pending.kind === 'circle' ? ang(pending.c, p) : ang(pending.c, p, pending.rx, pending.ry);
      pending.sweep += unwrap(pending.prev, a); pending.prev = a; draw(); return;
    }
    if (pending.kind === 'ellipse') { ellipseShape(p); draw(); return; }
    if (pending.kind === 'curve') { pending.mouse = snap(p); draw(); }
  });
  window.addEventListener('mouseup', function () {
    if (drag) { drag = null; rebuild(); save(); draw(); syncUI(); }
    if (pending && pending.kind === 'free') {
      var pts = simplify(pending.raw.slice(1));
      if (pts.length) addPiece({ type: 'curve', pts: pts.map(function (q2) { return [q2.x, q2.y]; }) }); else { pending = null; draw(); }
    }
  });
  cv.addEventListener('dblclick', function () { if (pending && pending.kind === 'curve' && pending.pts.length) { pending.mouse = null; addPiece(pendingPiece()); } });
  // edit: the handle under the pointer (a piece's end, a curve's point, a circle's middle)
  function pick(p) {
    var S = E.sections[cs]; if (!S) return null;
    var r = 10 / (PIC.s * ZL), best = null, bd = r;
    S.pieces.forEach(function (pp, j) {
      function test2(pt, what, i) { var d = Math.hypot(pt.x - p.x, pt.y - p.y); if (d < bd) { bd = d; best = { j: j, what: what, i: i }; } }
      test2(pp.end, 'end');
      if (pp.pc.type === 'curve') pp.pc.pts.forEach(function (c, i) { test2({ x: c[0], y: c[1] }, 'pt', i); });
      if (pp.pc.type === 'arc') test2(pp.pc.c, 'c');
    });
    return best;
  }
  function pieceAt(p) {
    var S = E.sections[cs]; if (!S) return -1;
    var best = -1, bd = 12 / (PIC.s * ZL);
    S.samples.forEach(function (s2) { if (s2.pi < 0) return; var d = Math.hypot(s2.x - p.x, s2.y - p.y); if (d < bd) { bd = d; best = s2.pi; } });
    return best;
  }
  // a handle dragged: the piece (as drawn) changes; later pieces follow from its new end
  function dragTo(d, p) {
    var sec = trick.sections[cs], pc = sec.path[d.j], S = E.sections[cs], pp = S.pieces[d.j], dp = toDrawn(p);
    if (d.what === 'end') {
      if (pc.type === 'line') pc.to = { x: Math.round(dp.x), y: Math.round(dp.y) };
      else if (pc.type === 'curve') { if (pc.pts.length) pc.pts[pc.pts.length - 1] = [Math.round(dp.x), Math.round(dp.y)]; }
      else if (pc.type === 'arc') {   // (round it, further or less far: the trim)
        var c = pp.pc.c, a = Math.atan2((p.y - c.y) / pc.ry, (p.x - c.x) / pc.rx), was = pc.a1 * Math.PI / 180;
        pc.a1 = Math.round(deg(was + unwrap(was, a)) * 10) / 10;
      }
    } else if (d.what === 'pt') pc.pts[d.i] = [Math.round(dp.x), Math.round(dp.y)];
    else if (d.what === 'c') {   // (its middle: it still starts at the same place, so its size and start angle follow)
      var st = pp.start, ratio = pc.ry / pc.rx, rx = Math.hypot(st.x - p.x, (st.y - p.y) / ratio) || 20, a0 = Math.atan2((st.y - p.y) / (rx * ratio), (st.x - p.x) / rx), sw = (pc.a1 - pc.a0);
      pc.c = { x: Math.round(dp.x), y: Math.round(dp.y) }; pc.rx = Math.round(rx * 10) / 10; pc.ry = Math.round(rx * ratio * 10) / 10; pc.a0 = Math.round(deg(a0) * 10) / 10; pc.a1 = pc.a0 + sw;
    }
    rebuild(); draw();
  }

  /* ---------- the buttons, keys and checkboxes ---------- */
  tools.addEventListener('click', function (e) {
    var b = e.target.closest('[data-a]'); if (!b) return;
    var a = b.getAttribute('data-a');
    if (a === 'play') { if (playing) stop(); else play(); }
    else if (a === 'back') frameStep(-1); else if (a === 'fwd') frameStep(1); else if (a === 'start') { stop(); setT(0); }
    else if (a.indexOf('t-') === 0) { tool = a.slice(2); pending = null; syncUI(); draw(); }
    else if (a === 'secprev' || a === 'secnext') { cs = Math.max(0, Math.min(trick.sections.length - 1, cs + (a === 'secnext' ? 1 : -1))); sel = -1; pending = null; t = E.sections[cs].t0; syncUI(); draw(); }
    else if (a === 'secadd') {
      var end = E.sections[cs].end;
      change(function () { trick.sections.splice(cs + 1, 0, { from: { x: Math.round(end.x), y: Math.round(end.y) }, path: [], easeIn: false, easeOut: true, events: [] }); cs++; sel = -1; });
      t = E.sections[cs].t0; if (tool === 'edit') tool = 'line'; syncUI(); draw();
    }
    else if (a === 'secdel') { if (trick.sections.length > 1 && confirm('Delete section ' + (cs + 1) + '?')) change(function () { trick.sections.splice(cs, 1); cs = Math.max(0, cs - 1); sel = -1; }); }
    else if (a === 'del') { var sec = trick.sections[cs]; if (sec.path.length) change(function () { sec.path.splice(sel >= 0 ? sel : sec.path.length - 1, 1); sel = -1; }); }
    else if (a === 'undo') undoIt();
    else if (a === 'new') { if (confirm('Start a new trick? This one goes (there’s Undo).')) change(function () { trick = blank(); cs = 0; sel = -1; t = 0; }); }
    else if (a === 'test') { if (confirm('Load the test trick in place of this one? (there’s Undo)')) change(function () { trick = test(); cs = 0; sel = -1; t = 0; }); }
    b.blur();
  });
  tools.addEventListener('change', function (e) {
    var v = e.target.getAttribute('data-v'); if (!v) return;
    if (v === 'easeIn' || v === 'easeOut') { var c2 = e.target.checked; change(function () { trick.sections[cs][v] = c2; }); }
    else if (v === 'snap') snapOn = e.target.checked;
  });
  tools.addEventListener('input', function (e) {
    if (e.target.getAttribute('data-v') !== 'speed' || sel < 0) return;
    var pc = trick.sections[cs].path[sel]; if (!pc) return;
    if (!tools.__speedUndo) { undo.push(JSON.stringify(trick)); tools.__speedUndo = true; }
    pc.speed = +e.target.value; rebuild(); save(); draw(); q('[data-v="speedv"]').textContent = pc.speed.toFixed(2) + '×';
  });
  tools.addEventListener('change', function (e) { if (e.target.getAttribute('data-v') === 'speed') tools.__speedUndo = false; });
  window.addEventListener('keydown', function (e) {
    if (window.ARCADE.tab !== 'lab' || (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'range' && e.target.type !== 'checkbox')) return;
    if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z')) { e.preventDefault(); undoIt(); return; }
    if (e.key === 'ArrowLeft') { e.preventDefault(); frameStep(-1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); frameStep(1); }
    else if (e.key === ' ') { e.preventDefault(); if (playing) stop(); else play(); }
    else if (e.key === 'Enter' && pending && pending.kind === 'curve' && pending.pts.length) { e.preventDefault(); pending.mouse = null; addPiece(pendingPiece()); }
    else if (e.key === 'Escape' && pending) { pending = null; draw(); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && tool === 'edit' && sel >= 0) { e.preventDefault(); var sec = trick.sections[cs]; change(function () { sec.path.splice(sel, 1); sel = -1; }); }
  });
  window.addEventListener('resize', draw);
  if (BASE.pic && !ready(BASE.pic)) BASE.pic.addEventListener('load', draw);
  syncUI();
  setTimeout(draw, 100);
  window.TRICK_LAB = { engine: function () { return E; }, setT: setT, trick: function () { return trick; }, setTrick: function (x) { change(function () { trick = x; cs = 0; sel = -1; }); }, view: VIEW };
})();
