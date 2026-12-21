/* The Trick Laboratory (zip.html, its TRICK LABORATORY tab; the user's plan of 2026-12-20): players animate their own
   tricks and submit them to the Trick Library. Built in phases. Phase 1: the joined boxes, the canvas with the
   character and his finger pivots, the timeline (play, stop, scrub, frame by frame). Phase 2: the yoyo's path,
   section by section, from pieces: lines, circles (swept round as far as wanted: the trim), curves through
   points, and freehand (smoothed into a curve through points); each piece starts where the last ended, so the path
   can't come apart; each has its own speed; a section eases in and out if set. Sections chain: each starts where the
   one before ended, and going back to change one carries the later ones along. Undo, and the draft kept in this browser.
   Phase 3 (this): strings, each end on a finger, a pivot, the yoyo or a point along another string; one sweeping across a
   finger or pivot stops the playback and asks: catch it or pass by. Release, in front of the yoyo or behind it, move an
   end, take a string away, the maker's own pivots, and the stretch warning (each string's length, 700 unless set).
   Phase 4: slack, stop motion: a piece of string shaped at key frames (relative to its ends), blended between.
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
  // a new trick starts in a breakaway (the user, 2026-12-20): the yoyo held up to the left, on the string from his knot
  var BREAKAWAY = { x: -215, y: 185 };   // (650 from the knot: inside a string's 700)
  function blank() {
    var B = BREAKAWAY;
    return { v: 1, title: '', char: 'zip', pivots: [], lens: {},
      start: { yo: { x: B.x, y: B.y }, strings: [{ id: 's1', route: [{ f: 'K' }, { yo: 1 }] }] },
      sections: [{ from: { x: B.x, y: B.y }, path: [], easeIn: true, easeOut: true, events: [] }] };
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
  function rebuild() { E = TE.build(trick); if (t > E.total) t = E.total; scan(); }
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
    '.arc-strs{margin-top:6px;display:flex;flex-direction:column;gap:4px}.arc-str{display:flex;align-items:center;gap:5px;flex-wrap:wrap;font:14px "Times New Roman",Times,serif}.arc-str b{color:var(--yellow);font:bold 13px Georgia,serif}' +
    '.arc-str input[type=number]{width:62px;font:13px Georgia,serif}' +
    '.arc-ask{margin-top:8px;padding:6px 10px;border:2px solid var(--yellow);color:#fff;font:15px "Times New Roman",Times,serif}.arc-ask[hidden]{display:none}.arc-ask b{color:var(--yellow)}' +
    '.arc-warn{font:bold 12px Georgia,serif;color:rgb(255, 140, 120)}' +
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
    '<div class="arc-tlrow"><span class="lbl">Path</span>' + btn('t-edit', 'Edit', 'Pick a piece; drag its ends or points') + btn('t-line', 'Line') + btn('t-circle', 'Circle') +
      btn('t-curve', 'Curve', 'A smooth curve through points you click') + btn('t-free', 'Freehand') + '<span class="sep"></span>' + btn('del', 'Delete piece') + btn('undo', 'Undo', 'Undo (Ctrl+Z)') +
      '<span class="sep"></span><label>Speed <input type="range" min="0.25" max="3" step="0.05" data-v="speed"></label><span class="arc-fr" data-v="speedv"></span>' +
      '<span class="sep"></span><label><input type="checkbox" data-v="snap" checked> Snap to fingers</label></div>' +
    '<div class="arc-tlrow"><span class="lbl">Strings</span>' + btn('t-string', '+ String', 'Click one end, then the other: a finger, a pivot, the yoyo or another string') + btn('t-pivot', '+ Pivot', 'Click to place a pivot; click one to take it away') + btn('t-slack', 'Slack', 'Shape a piece of string frame by frame') + btn('t-pmove', 'Animate point', 'Press on a finger point or one of your pivots and draw where it goes') + '<span class="sep"></span><span class="arc-warn"></span></div>' +
    '<div class="arc-ask" hidden></div><div class="arc-strs"></div><div class="arc-strs arc-pvs"></div><div class="arc-strs arc-sls"></div>' +
    '<div class="arc-tlrow">' + btn('new', 'New trick', 'Start again from a breakaway') + btn('test', 'Load the test trick') + '</div>' +
    '<p class="arc-labnote"></p>';
  var tl = tools.querySelector('.arc-tl'), fr = tools.querySelector('.arc-fr'), playBtn = tools.querySelector('[data-a="play"]'), note = tools.querySelector('.arc-labnote');
  function q(sel2) { return tools.querySelector(sel2); }
  var HINT = {
    edit: 'Click a piece to pick it (its speed shows on the slider); drag its end, its points or a circle’s middle to reshape or trim it.',
    line: 'Click where the line ends. It starts where the path is now.',
    circle: 'Click the circle’s middle: it goes through where the path is now. Then move round it as far as you want, and click.',
    curve: 'Click points for the curve to pass through; double-click or press Enter to finish (Esc to drop it).',
    string: 'Click where the new string’s first end goes (a finger, a pivot, the yoyo or another string), then its other end. It appears at the playhead.',
    pivot: 'Click to place a pivot a string can catch on (it has no finger: anywhere you like). Click a pivot to take it away.',
    slack: 'Click a piece of string to pick it, then drag its points: this frame becomes a key frame, and the frames between key frames blend. Double-click the string for a new point; Alt-click or right-click a point to take it away. Drop a point on a finger or pivot to catch the string there. ← → step a frame; the frames either side show faintly.',
    pmove: 'Press on a finger point (K, B, W, NI, J, M) or one of your pivots and draw where it goes. It sets off at the playhead’s frame; its speed is in the list below.',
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
      if (((trick.fingerMoves || {})[n] || []).length) { var tr = []; for (var i = 0; i <= 120; i++) tr.push(E.fingerAt(n, E.total * i / 120)); poly(tr, k, 'rgba(255,229,41,.4)', 1.5, [5, 4]); }
      var fp = E.fingerAt(n, t);
      dot(fp, k, 5, null, COL.yellow);
      var m = VIEW.map(fp); g.fillStyle = COL.yellow; g.fillText(n, (m.x + 8) * k, (m.y - 10) * k);
    });
    // the maker's own pivots: white
    (trick.pivots || []).forEach(function (pv0) {
      (pv0.moves || []).length && (function () {   // (where it goes: faint)
        var tr = []; for (var i = 0; i <= 120; i++) tr.push(E.pivotAt(pv0.id, E.total * i / 120));
        poly(tr, k, 'rgba(255,255,255,.4)', 1.5, [5, 4]);
      })();
      var pv = E.pivotAt(pv0.id, t); pv.id = pv0.id;
      dot(pv, k, 5, null, '#ffffff');
      var m = VIEW.map(pv); g.fillStyle = '#ffffff'; g.fillText(pv.id, (m.x + 8) * k, (m.y - 10) * k);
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
    var sc = E.at(t), cnt = segsOff(sc.routes);
    Object.keys(cnt).forEach(function (n) {   // (more than one segment off a point: how many, by its name)
      if (cnt[n].n < 2) return; var q = E.fingers[n] ? E.fingerAt(n, t) : E.pivotAt(n, t), m = VIEW.map(q);
      g.fillStyle = '#ffffff'; g.font = 'bold ' + Math.round(12 / PIX) + 'px Georgia, serif'; g.fillText('×' + cnt[n].n, (m.x + 8 + (n.length > 1 ? 18 : 10)) / PIX, (m.y - 10) / PIX);
    });
    function sCol(L) { return polyLen(L) > lenOf(L.id) ? 'rgb(255, 90, 70)' : COL.string; }   // (stretched past its length: red)
    function line(L, j) { return [L[j]].concat((L.slack && L.slack[j]) || []).concat([L[j + 1]]); }
    if (tool === 'slack') [-1, 1].forEach(function (d) {   // (onion skin: the frames either side)
      var tt = t + d / FPS; if (tt < 0 || tt > E.total) return;
      E.at(tt).strs.forEach(function (L) { for (var j = 0; j < L.length - 1; j++) poly(line(L, j), k, d < 0 ? 'rgba(140,255,140,.35)' : 'rgba(255,160,40,.3)', 2); });
    });
    function pieces(front) { sc.strs.forEach(function (L) { var col = sCol(L); for (var j = 0; j < L.length - 1; j++) if (!!L.segFront[j] === front) poly(line(L, j), k, col, 2 * 1.95); }); }
    pieces(false);
    var im = yoyoPic(), y = VIEW.map(sc.yo), w = SH.SPRITE.w * VIEW.yoScale, h = SH.SPRITE.h * VIEW.yoScale;
    if (ready(im)) {
      if (im !== red) { var kk = Math.min(w / im.naturalWidth, h / im.naturalHeight) * 1.05; w = im.naturalWidth * kk; h = im.naturalHeight * kk; }
      g.drawImage(im, (y.x - w / 2) * k, (y.y - h / 2) * k, w * k, h * k);
    }
    pieces(true);
    var c = firstAsk(); if (c && t >= c.time - 0.5 / FPS) { dot(c, k, 11, null, 'rgb(255, 160, 40)'); dot(c, k, 15, null, 'rgb(255, 160, 40)'); }
    if (strPend) dot(strPend, k, 7, 'rgb(140, 255, 140)');
    if (tool === 'slack' && slackSel) { var hh = handles(); if (hh) { poly([hh.info.A, hh.info.B], k, 'rgba(140,255,140,.35)', 1, [3, 4]); hh.pts.forEach(function (q) { dot(q, k, 5, hh.key ? 'rgb(140, 255, 140)' : null, 'rgb(140, 255, 140)'); }); dot(hh.info.A, k, 3, '#fff'); dot(hh.info.B, k, 3, '#fff'); } }
    ctx.imageSmoothingEnabled = false; ctx.drawImage(buf, 0, 0, cv.width, cv.height);
    drawTimeline(); renderStrs();
  }
  // a piece being made, dashed
  function drawPending(k) {
    var S = chainEnd(), pc = pendingPiece();
    if (pc) { var fn = TE.pieceFn(pc, S), pts = []; for (var i = 0; i <= 120; i++) pts.push(fn(i / 120)); poly(pts, k, COL.yellow, 2, [6, 5]); }
    if (pending.c) dot(pending.c, k, 4, null, '#ffffff');
    if (pending.kind === 'circle' && pending.r) {
      var o2 = []; for (var b = 0; b <= 64; b++) o2.push({ x: pending.c.x + pending.r * Math.cos(b / 64 * Math.PI * 2), y: pending.c.y + pending.r * Math.sin(b / 64 * Math.PI * 2) });
      poly(o2, k, 'rgba(255,255,255,.5)', 1.5, [4, 4]);
    }
    if (pending.raw) poly(pending.raw, k, '#ffffff', 2);
  }

  /* ---------- the timeline ---------- */
  var MARK = { catch: COL.yellow, release: '#ffffff', add: 'rgb(242, 32, 15)', remove: 'rgb(242, 32, 15)', anchor: 'rgb(120, 220, 255)', land: 'rgb(255, 120, 220)', pmove: '#ffffff', yopass: 'rgba(255,255,255,.55)', front: 'rgba(255,255,255,.55)', slack: 'rgb(140, 255, 140)', taut: 'rgb(140, 255, 140)' };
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
    STRETCH.forEach(function (r) { x.fillStyle = 'rgb(255, 90, 70)'; x.fillRect(X(r.t0), h - 23 * dpr, Math.max(2 * dpr, X(r.t1) - X(r.t0)), 3 * dpr); });
    x.font = 'bold ' + (11 * dpr) + 'px Georgia, serif'; x.textAlign = 'center';
    CROSS.forEach(function (c2) { var xx = X(c2.time); x.fillStyle = 'rgb(255, 160, 40)'; x.fillRect(xx - 1 * dpr, 20 * dpr, 2 * dpr, h - 40 * dpr); x.fillText('?', xx, 44 * dpr); });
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
    var t0 = t; t += dt; if (t >= E.total) { t = E.total; stop(); }
    var c = firstAsk(); if (c && t0 < c.time && t >= c.time) { t = c.time; stop(); }   // (a string sweeps across a finger: stop and ask)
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
    Object.keys(E.fingers).forEach(function (n) { var f = E.fingerAt(n, t), d = Math.hypot(f.x - p.x, f.y - p.y); if (d < bd) { bd = d; best = f; } });
    (trick.pivots || []).forEach(function (pv) { var f = E.pivotAt(pv.id, t), d = Math.hypot(f.x - p.x, f.y - p.y); if (d < bd) { bd = d; best = f; } });
    return best ? { x: best.x, y: best.y } : p;
  }
  function evPoint(e) { var r = cv.getBoundingClientRect(); return VIEW.inv({ x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }); }
  // the piece being made, as it would be (in the screen's place: from the path's end now)
  function pendingPiece() {
    if (!pending) return null;
    if (pending.kind === 'line' && pending.to) return { type: 'line', to: pending.to };
    if (pending.kind === 'circle' && pending.sweep != null) {
      return { type: 'arc', c: pending.c, rx: pending.r, ry: pending.r, a0: deg(pending.a0), a1: deg(pending.a0 + pending.sweep) };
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
  // a finger's or pivot's list of moves (made if asked)
  function moveList(id, isF, make) {
    if (isF) { trick.fingerMoves = trick.fingerMoves || {}; if (!trick.fingerMoves[id] && make) trick.fingerMoves[id] = []; return trick.fingerMoves[id] || []; }
    var pv = (trick.pivots || []).filter(function (x) { return x.id === id; })[0]; if (!pv) return [];
    if (!pv.moves && make) pv.moves = []; return pv.moves || [];
  }
  function allMoveLists() { var L = []; (trick.pivots || []).forEach(function (pv) { if (pv.moves) L.push(pv.moves); }); (trick.slack || []).forEach(function (r) { L.push(r.keys); }); Object.keys(trick.fingerMoves || {}).forEach(function (n) { L.push(trick.fingerMoves[n]); }); return L; }
  function simplify(raw, space) {
    var SPACE = space || 60, out = [], acc = 0;
    for (var i = 1; i < raw.length; i++) { acc += Math.hypot(raw[i].x - raw[i - 1].x, raw[i].y - raw[i - 1].y); if (acc >= SPACE) { out.push(raw[i]); acc = 0; } }
    var lastP = raw[raw.length - 1]; if (!out.length || out[out.length - 1] !== lastP) out.push(lastP);
    return out;
  }
  var drag = null;   // (edit: what's being dragged)
  cv.addEventListener('mousedown', function (e) {
    if (window.ARCADE.tab !== 'lab' || (e.button !== 0 && !(e.button === 2 && tool === 'slack'))) return;
    stop();
    var p = evPoint(e), S = chainEnd();
    if (stringClick(p)) return;
    if (tool === 'slack') { slackDown(e, p); return; }
    if (tool === 'pmove') {
      var hit = null, hd = 14 / U;
      points(t).forEach(function (pt) { var d = Math.hypot(pt.x - p.x, pt.y - p.y); if (d < hd) { hd = d; hit = { id: pt.a.f || pt.a.p, finger: !!pt.a.f, x: pt.x, y: pt.y }; } });
      if (!hit) { note.textContent = 'Press on a finger point or one of your pivots, and draw where it goes.'; return; }
      pending = { kind: 'pfree', id: hit.id, finger: hit.finger, raw: [{ x: hit.x, y: hit.y }] }; draw(); return;
    }
    if (tool === 'edit') { drag = pick(p); if (!drag) { sel = pieceAt(p); syncUI(); draw(); } else { undo.push(JSON.stringify(trick)); sel = drag.j; syncUI(); } return; }
    if (tool === 'free') { pending = { kind: 'free', raw: [S, p] }; draw(); return; }
    var sp = snap(p);
    if (tool === 'line') { addPiece({ type: 'line', to: sp }); return; }
    if (tool === 'circle') {
      if (!pending) { pending = { kind: 'circle', c: sp, r: Math.hypot(S.x - sp.x, S.y - sp.y), a0: ang(sp, S), sweep: 0, prev: ang(sp, S) }; draw(); }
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
  cv.addEventListener('mousemove', function (e) {
    if (window.ARCADE.tab !== 'lab') return;
    var p = evPoint(e);
    if (sdrag) { slackMove(p); return; }
    if (drag) { dragTo(drag, snap(p)); return; }
    if (!pending) return;
    if (pending.kind === 'pfree') { var lq = pending.raw[pending.raw.length - 1]; if (Math.hypot(lq.x - p.x, lq.y - p.y) > 6) pending.raw.push(p); draw(); return; }
    if (pending.kind === 'free') { var lp = pending.raw[pending.raw.length - 1]; if (Math.hypot(lp.x - p.x, lp.y - p.y) > 8) pending.raw.push(p); draw(); return; }
    if (pending.kind === 'circle') {
      var a = ang(pending.c, p);
      pending.sweep += unwrap(pending.prev, a); pending.prev = a; draw(); return;
    }
    if (pending.kind === 'curve') { pending.mouse = snap(p); draw(); }
  });
  window.addEventListener('mouseup', function () {
    if (sdrag) slackUp();
    if (drag) { drag = null; rebuild(); save(); draw(); syncUI(); }
    if (pending && pending.kind === 'pfree') {
      var o = pending.raw[0], pts2 = simplify(pending.raw.slice(1), 30), id = pending.id, isF = pending.finger; pending = null;
      if (pts2.length && Math.hypot(pts2[pts2.length - 1].x - o.x, pts2[pts2.length - 1].y - o.y) + pts2.length > 4) {
        var si = secAt(t), rel = pts2.map(function (q4) { return [Math.round(q4.x - o.x), Math.round(q4.y - o.y)]; });
        change(function () { moveList(id, isF, true).push({ sec: si, t: Math.max(0, t - E.sections[si].t0), pts: rel, speed: 0.4 }); });
      } else draw();
    }
    if (pending && pending.kind === 'free') {
      var pts = simplify(pending.raw.slice(1));
      if (pts.length) addPiece({ type: 'curve', pts: pts.map(function (q2) { return [q2.x, q2.y]; }) }); else { pending = null; draw(); }
    }
  });
  cv.addEventListener('contextmenu', function (e) { if (tool === 'slack') e.preventDefault(); });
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

  /* ---------- the strings (phase 3): each end on a finger, a pivot, the yoyo or another string; when a string sweeps
     across a finger or pivot the maker is asked: catch it, or let it pass by ---------- */
  var U = PIC.s * ZL, strPend = null, moving = null, CROSS = [], STRETCH = [], strSig = '';
  function nm(a) { return a.f ? a.f : a.p ? a.p : a.yo ? 'yoyo' : a.s ? 'on ' + a.s : '?'; }
  function sameA(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  function lenOf(id) { return (trick.lens && trick.lens[id]) || 700; }
  function polyLen(L) { var d = 0; for (var i = 1; i < L.length; i++) d += Math.hypot(L[i].x - L[i - 1].x, L[i].y - L[i - 1].y); return d; }
  function points(tt) {   // the fingers and pivots a string can catch (pivots where they are at tt)
    var out = [];
    Object.keys(E.fingers).forEach(function (n) { var q = E.fingerAt(n, tt == null ? t : tt); out.push({ a: { f: n }, x: q.x, y: q.y }); });
    (trick.pivots || []).forEach(function (p) { var q = E.pivotAt(p.id, tt == null ? t : tt); out.push({ a: { p: p.id }, x: q.x, y: q.y }); });
    return out;
  }
  // every place, through the trick, a string sweeps across a finger or pivot (and whether the maker has said what
  // happens there), and where a string stretches past its length
  function scan() {
    var dt = 1 / 120, prev = null, found = [], over = [], P = points(0), P0 = P, decided = [];
    trick.sections.forEach(function (sec, i) { (sec.events || []).forEach(function (e) { if (E.sections[i] && /^(catch|pass|land|yopass|wrap)$/.test(e.type)) decided.push({ yo: e.type === 'land' || e.type === 'yopass' || e.type === 'wrap', s: e.s, at: e.at, seg: e.seg, time: E.sections[i].t0 + (e.t || 0) }); }); });
    for (var n = 0, N = Math.ceil(E.total / dt), tt = 0; n <= N; n++, tt = Math.min(E.total, n * dt)) {
      var sc = E.at(tt), now = {}; P0 = P; P = points(tt);
      sc.strs.forEach(function (L, k) {
        now[L.id] = { L: L, route: sc.routes[k].route };
        if (polyLen(L) > lenOf(L.id)) over.push({ time: tt, s: L.id });
        var was = prev && prev[L.id];
        if (!was || was.route.length !== sc.routes[k].route.length || !sameA(was.route, sc.routes[k].route)) return;
        for (var j = 0; j < L.length - 1; j++) {
          var A = L[j], B = L[j + 1], A0 = was.L[j], B0 = was.L[j + 1], r0 = sc.routes[k].route[j], r1 = sc.routes[k].route[j + 1];
          if (Math.hypot(B.x - A.x, B.y - A.y) < 8) continue;
          if (!r0.yo && !r1.yo) {   // (the yoyo's path through this piece of string: from either side)
            var Y0 = prev.__yo, Y = sc.yo, d0 = (B0.x - A0.x) * (Y0.y - A0.y) - (B0.y - A0.y) * (Y0.x - A0.x), d1 = (B.x - A.x) * (Y.y - A.y) - (B.y - A.y) * (Y.x - A.x);
            if (d0 * d1 < 0) {
              var ll = (B.x - A.x) * (B.x - A.x) + (B.y - A.y) * (B.y - A.y), uu = ((Y.x - A.x) * (B.x - A.x) + (Y.y - A.y) * (B.y - A.y)) / ll;
              var key = TE.segKey(r0, r1);
              if (uu > 0.02 && uu < 0.98 && !found.some(function (f) { return f.yo && f.s === L.id && f.key === key && tt - f.time < 0.12; }))
                found.push({ yo: true, time: tt, s: L.id, i: j + 1, seg: [r0, r1], key: key, x: Y.x, y: Y.y });
            }
          }
          P.forEach(function (pt, pi) {
            var pt0 = P0[pi] || pt;   // (a pivot moving across a string counts too)
            if (sameA(pt.a, r0) || sameA(pt.a, r1) || Math.hypot(pt.x - A.x, pt.y - A.y) < 6 || Math.hypot(pt.x - B.x, pt.y - B.y) < 6) return;
            var c0 = (B0.x - A0.x) * (pt0.y - A0.y) - (B0.y - A0.y) * (pt0.x - A0.x), c1 = (B.x - A.x) * (pt.y - A.y) - (B.y - A.y) * (pt.x - A.x);
            if (!(c0 * c1 < 0)) return;
            var l2 = (B.x - A.x) * (B.x - A.x) + (B.y - A.y) * (B.y - A.y), u = ((pt.x - A.x) * (B.x - A.x) + (pt.y - A.y) * (B.y - A.y)) / l2;
            if (u < 0.02 || u > 0.98) return;
            if (found.some(function (f) { return !f.yo && f.s === L.id && sameA(f.at, pt.a) && tt - f.time < 0.12; })) return;
            found.push({ time: tt, s: L.id, at: pt.a, i: j + 1, x: pt.x, y: pt.y });
          });
        }
      });
      now.__yo = sc.yo; prev = now;
    }
    found.forEach(function (f) { f.done = decided.some(function (d) { return !!d.yo === !!f.yo && d.s === f.s && (f.yo ? !d.seg || TE.segKey(d.seg[0], d.seg[1]) === f.key : sameA(d.at, f.at)) && Math.abs(d.time - f.time) < 0.2; }); });
    CROSS = found.filter(function (f) { return !f.done; });
    // the stretches, as runs of time
    STRETCH = [];
    over.forEach(function (o) { var r = STRETCH[STRETCH.length - 1]; if (r && r.s === o.s && o.time - r.t1 < dt * 1.5) r.t1 = o.time; else STRETCH.push({ s: o.s, t0: o.time, t1: o.time }); });
    strSig = '';
  }
  // an event at the playhead (in the section it's in)
  function addEvent(ev, at) {
    var tt = at == null ? t : at, i = secAt(tt);
    ev.t = Math.max(0, tt - E.sections[i].t0);
    change(function () { (trick.sections[i].events = trick.sections[i].events || []).push(ev); });
    t = tt; draw();
  }
  function newId() {
    var n = 0;
    function see(id) { var m = /^s(\d+)$/.exec(id || ''); if (m) n = Math.max(n, +m[1]); }
    trick.start.strings.forEach(function (s2) { see(s2.id); });
    trick.sections.forEach(function (sec) { (sec.events || []).forEach(function (e) { see(e.s); }); });
    return 's' + (n + 1);
  }
  // what's under a click, for a string's end: a finger or pivot, the yoyo, or a point along a string
  function target(p, notS) {
    var best = null, bd = 16 / U;
    points().forEach(function (pt) { var d = Math.hypot(pt.x - p.x, pt.y - p.y); if (d < bd) { bd = d; best = { a: pt.a, x: pt.x, y: pt.y }; } });
    if (best) return best;
    var sc = E.at(t), yo = sc.yo;
    if (Math.hypot(yo.x - p.x, yo.y - p.y) < 28 / U) return { a: { yo: 1 }, x: yo.x, y: yo.y };
    bd = 10 / U;
    sc.strs.forEach(function (L) {
      if (L.id === notS) return;
      var tot = polyLen(L), acc = 0;
      for (var j = 0; j < L.length - 1; j++) {
        var A = L[j], B = L[j + 1], l2 = (B.x - A.x) * (B.x - A.x) + (B.y - A.y) * (B.y - A.y), sl = Math.sqrt(l2);
        var u = l2 ? Math.max(0, Math.min(1, ((p.x - A.x) * (B.x - A.x) + (p.y - A.y) * (B.y - A.y)) / l2)) : 0, q2 = { x: A.x + (B.x - A.x) * u, y: A.y + (B.y - A.y) * u }, d = Math.hypot(q2.x - p.x, q2.y - p.y);
        if (d < bd && tot) { bd = d; best = { a: { s: L.id, u: Math.round((acc + sl * u) / tot * 1000) / 1000 }, x: q2.x, y: q2.y }; }
        acc += sl;
      }
    });
    return best;
  }
  function stringClick(p) {
    if (moving) {
      var tg = target(p, moving.s);
      if (!tg) { note.textContent = 'Click a finger, a pivot, the yoyo or another string for this end.'; return true; }
      var mv = moving; moving = null; addEvent({ type: 'anchor', s: mv.s, end: mv.end, at: tg.a }); syncUI(); return true;
    }
    if (tool === 'string') {
      var tg2 = target(p);
      if (!tg2) { note.textContent = 'An end goes on a finger, a pivot, the yoyo or another string: click one.'; return true; }
      if (!strPend) { strPend = tg2; note.textContent = 'Now click where its other end goes.'; draw(); return true; }
      if (sameA(strPend.a, tg2.a)) return true;
      var a1 = strPend.a; strPend = null;
      addEvent({ type: 'add', s: newId(), route: [a1, tg2.a], front: false }); syncUI(); return true;
    }
    if (tool === 'pivot') {
      var hit = null; (trick.pivots || []).forEach(function (pv) { var q = E.pivotAt(pv.id, t); if (Math.hypot(q.x - p.x, q.y - p.y) < 12 / U) hit = pv; });
      if (hit) {
        if (JSON.stringify(trick.sections) .indexOf('"p":"' + hit.id + '"') >= 0 || JSON.stringify(trick.start).indexOf('"p":"' + hit.id + '"') >= 0) { note.textContent = 'Pivot ' + hit.id + ' has a string on it in this trick, so it stays.'; return true; }
        change(function () { trick.pivots.splice(trick.pivots.indexOf(hit), 1); }); return true;
      }
      var n = 0; (trick.pivots || []).forEach(function (pv) { var m = /^p(\d+)$/.exec(pv.id); if (m) n = Math.max(n, +m[1]); });
      change(function () { (trick.pivots = trick.pivots || []).push({ id: 'p' + (n + 1), x: Math.round(p.x), y: Math.round(p.y) }); }); return true;
    }
    return false;
  }
  // the list of the strings at the playhead, and the question when one sweeps across a finger
  var strsBox = tools.querySelector('.arc-strs'), pvsBox = tools.querySelector('.arc-pvs'), slsBox = tools.querySelector('.arc-sls'), askBox = tools.querySelector('.arc-ask'), warn = tools.querySelector('.arc-warn');
  // how many pieces of string come off each finger and pivot (and how many of those run into the yoyo): a trapeze has
  // two off NI, both into the yoyo; another wrap round NI makes more
  function segsOff(routes) {
    var c = {};
    routes.forEach(function (r) {
      for (var j = 0; j < r.route.length - 1; j++) {
        var a = r.route[j], b = r.route[j + 1];
        [[a, b], [b, a]].forEach(function (ab) { var n = ab[0].f || ab[0].p; if (!n) return; c[n] = c[n] || { n: 0, yo: 0 }; c[n].n++; if (ab[1].yo) c[n].yo++; });
      }
    });
    return c;
  }
  function firstAsk() { return CROSS.length ? CROSS[0] : null; }
  function renderStrs() {
    var sc = E.at(t), c = firstAsk(), ask = c && t >= c.time - 0.5 / FPS ? c : null;
    var sig = JSON.stringify([sc.routes, trick.pivots, trick.fingerMoves, trick.slack, slackSel, (trick.slack || []).map(function (r) { return !!keyAtT(r); }), trick.lens, moving, ask && [ask.s, ask.time], CROSS.length, STRETCH.length]);
    if (sig === strSig) return; strSig = sig;
    strsBox.innerHTML = sc.routes.map(function (r) {
      var mids = r.route.slice(1, -1).map(function (a, i) {
        if (a.yo && a.lid) return ' <label>Bend <input type="range" min="0" max="100" step="5" data-v="bend" data-lid="' + a.lid + '" value="' + Math.round(a.bend * 100) + '"></label> ' + btn('srel" data-s="' + r.id + '" data-i="' + (i + 1), 'Let go of the yoyo');
        return a.yo || a.s ? '' : btn('srel" data-s="' + r.id + '" data-i="' + (i + 1), 'Release ' + nm(a));
      }).join('');
      var on = moving && moving.s === r.id;
      return '<div class="arc-str"><b>' + r.id + '</b> <span>' + r.route.map(nm).join(' → ') + '</span> ' +
        btn('sfront" data-s="' + r.id, r.front ? 'In front' : 'Behind', 'In front of the yoyo or behind it: click to swap') +
        mids + btn('smove" data-s="' + r.id + '" data-end="0', on && moving.end === 0 ? 'Click its new place…' : 'Move ' + nm(r.route[0]) + ' end') +
        btn('smove" data-s="' + r.id + '" data-end="1', on && moving.end === 1 ? 'Click its new place…' : 'Move ' + nm(r.route[r.route.length - 1]) + ' end') +
        ' <label>Length <input type="number" min="100" max="3000" step="10" data-v="len" data-s="' + r.id + '" value="' + lenOf(r.id) + '"></label> ' +
        btn('sdel" data-s="' + r.id, 'Remove') + '</div>';
    }).join('') + (function () { var c1 = segsOff(sc.routes), ks = Object.keys(c1); return ks.length ? '<div class="arc-str"><b>Segments off</b> ' + ks.map(function (n) { return n + ' ' + c1[n].n + (c1[n].yo ? ' (' + c1[n].yo + ' into the yoyo)' : ''); }).join(' · ') + '</div>' : ''; })() || '<div class="arc-str"><i>No strings here. “+ String” adds one at the playhead.</i></div>';
    var movers = Object.keys(E.fingers).filter(function (n) { return ((trick.fingerMoves || {})[n] || []).length; }).map(function (n) { return { id: n, f: 1, moves: trick.fingerMoves[n] }; })
      .concat((trick.pivots || []).map(function (pv) { return { id: pv.id, f: 0, moves: pv.moves }; }));
    pvsBox.innerHTML = movers.map(function (pv) {
      var mv = (pv.moves || []).map(function (m, i) {
        var at0 = E.sections[m.sec] ? E.sections[m.sec].t0 + (m.t || 0) : 0;
        return ' <span>moves at frame ' + Math.round(at0 * FPS) + '</span> <label>Speed <input type="range" min="0.1" max="2" step="0.05" data-v="pspeed" data-f="' + pv.f + '" data-id="' + pv.id + '" data-m="' + i + '" value="' + (m.speed || 0.4) + '"></label>' + btn('pmdel" data-f="' + pv.f + '" data-id="' + pv.id + '" data-m="' + i, 'Delete move');
      }).join('');
      return '<div class="arc-str"><b>' + pv.id + '</b>' + (mv || ' <i>stays put (Animate point to move it)</i>') + '</div>';
    }).join('');
    slsBox.innerHTML = (trick.slack || []).map(function (r, i) {
      var on = slackSel && slackSel.s === r.s && slackSel.key === TE.segKey(r.seg[0], r.seg[1]), here = keyAtT(r);
      return '<div class="arc-str"><b>' + r.s + '</b> slack on ' + nm(r.seg[0]) + '–' + nm(r.seg[1]) + ': ' + r.keys.length + (r.keys.length === 1 ? ' key frame' : ' key frames') + (on ? ' (picked)' : '') + ' ' +
        btn('slpick" data-n="' + i, 'Pick') + btn('sltaut" data-n="' + i, 'Taut here', 'A key frame here with the string straight: to ease it back to taut') +
        (here ? btn('slkdel" data-n="' + i, 'Delete this frame’s key') : '') + btn('slclr" data-n="' + i, 'Clear slack') + '</div>';
    }).join('');
    if (ask) {
      askBox.hidden = false;
      askBox.innerHTML = ask.yo
        ? 'The yoyo crosses string ' + ask.s + '’s <b>' + nm(ask.seg[0]) + '–' + nm(ask.seg[1]) + '</b> segment (frame ' + Math.round(ask.time * FPS) + '). ' + btn('yofront', 'Pass in front') + ' ' + btn('yobehind', 'Pass behind') + ' ' + btn('land', 'Land on it') + (wrapAt(ask) ? ' ' + btn('wrap', 'Wrap round ' + nm(wrapAt(ask).at)) : '') +
          ' <label title="How far the string gives under the yoyo: 0% it stays straight and the yoyo rides along it; 100% the yoyo follows your path and the string folds all the way">Bend <input type="range" min="0" max="100" step="5" data-v="askbend" value="' + askBend + '"> <span data-v="askbendv">' + askBend + '%</span></label>'
        : 'String <b>' + ask.s + '</b> sweeps across <b>' + nm(ask.at) + '</b> (frame ' + Math.round(ask.time * FPS) + ')' + (function () { var c0 = segsOff(E.at(ask.time).routes)[nm(ask.at)]; return c0 ? ', which already has ' + c0.n + (c0.n === 1 ? ' segment' : ' segments') + ' off it' : ''; })() + '. ' + btn('catch', 'Catch it') + ' ' + btn('pass', 'Pass by');
    } else { askBox.hidden = true; askBox.innerHTML = ''; }
    var w = [];
    if (CROSS.length) w.push(CROSS.length + (CROSS.length === 1 ? ' crossing' : ' crossings') + ' to decide (? on the timeline)');
    STRETCH.forEach(function (r) { w.push('String ' + r.s + ' stretches past its length, frames ' + Math.round(r.t0 * FPS) + '–' + Math.round(r.t1 * FPS)); });
    warn.textContent = w.join(' · ');
  }
  var askBend = 50;
  // the yoyo crossing a piece of its own string at a finger it hangs from (… X → P → yoyo, crossing X–P): it can go round
  // P once more. Where the new wrap goes in the string
  function wrapAt(c) {
    if (!c || !c.yo) return null;
    var r = null; E.at(c.time).routes.forEach(function (x) { if (x.id === c.s) r = x.route; });
    if (!r) return null;
    var out = null;
    [c.i - 1, c.i].forEach(function (k) {
      if (out || k < 0 || k >= r.length) return; var P = r[k]; if (!(P.f || P.p)) return;
      if (r[k + 1] && r[k + 1].yo && k + 1 !== c.i) out = { at: P, i: k + 1 };
      else if (r[k - 1] && r[k - 1].yo && k - 1 !== c.i - 1) out = { at: P, i: k };
    });
    return out;
  }
  function decide(how) {
    var c = firstAsk(); if (!c || !!c.yo !== /^(yofront|yobehind|land|wrap)$/.test(how)) return;   // (only the question being asked)
    if (how === 'catch') addEvent({ type: 'catch', s: c.s, at: c.at, i: c.i }, c.time);
    else if (how === 'pass') addEvent({ type: 'pass', s: c.s, at: c.at }, c.time);
    else if (how === 'yofront' || how === 'yobehind') addEvent({ type: 'yopass', s: c.s, seg: c.seg, side: how === 'yofront' ? 'front' : 'behind' }, c.time);
    else if (how === 'wrap') { var wa = wrapAt(c); if (wa) addEvent({ type: 'wrap', s: c.s, at: wa.at, i: wa.i, seg: c.seg }, c.time); }
    else if (how === 'land') {
      var n = 0; trick.sections.forEach(function (sec) { (sec.events || []).forEach(function (e) { var m = /^L(\d+)$/.exec(e.lid || ''); if (m) n = Math.max(n, +m[1]); }); });
      addEvent({ type: 'land', s: c.s, i: c.i, seg: c.seg, bend: askBend / 100, lid: 'L' + (n + 1) }, c.time);
    }
  }

  /* ---------- slack (phase 4, stop motion): pick a piece of string, drag its points; that frame becomes a key frame,
     and the frames between key frames blend. Before the first and after the last it's taut ---------- */
  var slackSel = null, sdrag = null;
  function keyTime(k) { var s3 = E.sections[k.sec]; return s3 ? s3.t0 + (k.t || 0) : -1; }
  function findRun(sid, key) { var r = null; (trick.slack || []).forEach(function (x) { if (x.s === sid && TE.segKey(x.seg[0], x.seg[1]) === key) r = x; }); return r; }
  function keyAtT(run) { var k = null; if (run) run.keys.forEach(function (x) { if (Math.abs(keyTime(x) - t) < 0.5 / FPS) k = x; }); return k; }
  // the picked piece at the playhead: its ends (in the run's direction) and where it is in the string
  function segInfo(sel2) {
    if (!sel2) return null;
    var sc = E.at(t), out = null;
    sc.routes.forEach(function (r, k) {
      if (r.id !== sel2.s || out) return;
      for (var j = 0; j < r.route.length - 1; j++) if (TE.segKey(r.route[j], r.route[j + 1]) === sel2.key) {
        var fwd = sameA(r.route[j], sel2.seg[0]), L = sc.strs[k];
        out = { j: j, A: fwd ? L[j] : L[j + 1], B: fwd ? L[j + 1] : L[j], L: L, r0: r.route[j], r1: r.route[j + 1] }; break;
      }
    });
    return out;
  }
  function toUV(p, A, B) { var dx = B.x - A.x, dy = B.y - A.y, l2 = dx * dx + dy * dy || 1, px = p.x - A.x, py = p.y - A.y; return [Math.round((px * dx + py * dy) / l2 * 1000) / 1000, Math.round((-px * dy + py * dx) / l2 * 1000) / 1000]; }
  function fromUV(q, A, B) { var dx = B.x - A.x, dy = B.y - A.y; return { x: A.x + q[0] * dx - q[1] * dy, y: A.y + q[0] * dy + q[1] * dx }; }
  // the points to start this frame's shape from: the key frames either side (blended if they match), or straight
  function startPts(run) {
    if (!run || !run.keys.length) return [[0.25, 0], [0.5, 0], [0.75, 0]];
    var before = null, after = null;
    run.keys.forEach(function (k) { var kt = keyTime(k); if (kt <= t && (!before || kt > keyTime(before))) before = k; if (kt > t && (!after || kt < keyTime(after))) after = k; });
    var a = before || after, b = after || before;
    if (a && b && a !== b && a.pts.length === b.pts.length && a.pts.length) { var f = (t - keyTime(a)) / (keyTime(b) - keyTime(a)); return a.pts.map(function (p, i) { return [p[0] + (b.pts[i][0] - p[0]) * f, p[1] + (b.pts[i][1] - p[1]) * f]; }); }
    var src = (a && a.pts.length) ? a : (b && b.pts.length) ? b : null;
    return src ? src.pts.map(function (p) { return p.slice(); }) : [[0.25, 0], [0.5, 0], [0.75, 0]];
  }
  // this frame's key (made if asked)
  function ensureKey(make) {
    var run = findRun(slackSel.s, slackSel.key), k = keyAtT(run);
    if (k || !make) return k;
    if (!run) { run = { s: slackSel.s, seg: slackSel.seg, keys: [] }; (trick.slack = trick.slack || []).push(run); }
    var si = secAt(t); k = { sec: si, t: Math.max(0, t - E.sections[si].t0), pts: startPts(run) }; run.keys.push(k);
    return k;
  }
  function handles() {
    var info = segInfo(slackSel); if (!info) return null;
    var run = findRun(slackSel.s, slackSel.key), k = keyAtT(run), pts = k ? k.pts : startPts(run);
    return { info: info, key: !!k, pts: pts.map(function (q) { return fromUV(q, info.A, info.B); }) };
  }
  // a click in slack: a point to drag (or take away), the string to add a point to, or a piece of string to pick
  function slackDown(e, p) {
    var h = handles(), r = 10 / U;
    if (h) {
      var hi = -1, bd = r; h.pts.forEach(function (q, i) { var d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; hi = i; } });
      if (hi >= 0) {
        if (e.altKey || e.button === 2) { change(function () { var k = ensureKey(true); k.pts.splice(hi, 1); }); return; }
        undo.push(JSON.stringify(trick)); ensureKey(true); sdrag = { i: hi }; E = TE.build(trick); draw(); return;
      }
    }
    if (e.button !== 0) return;
    // the piece of string under the pointer (with its slack)
    var sc = E.at(t), best = null; bd = 10 / U;
    sc.strs.forEach(function (L, k) {
      for (var j = 0; j < L.length - 1; j++) {
        var line = [L[j]].concat((L.slack && L.slack[j]) || []).concat([L[j + 1]]);
        for (var m = 0; m < line.length - 1; m++) {
          var A = line[m], B = line[m + 1], l2 = (B.x - A.x) * (B.x - A.x) + (B.y - A.y) * (B.y - A.y), u = l2 ? Math.max(0, Math.min(1, ((p.x - A.x) * (B.x - A.x) + (p.y - A.y) * (B.y - A.y)) / l2)) : 0;
          var d = Math.hypot(A.x + (B.x - A.x) * u - p.x, A.y + (B.y - A.y) * u - p.y);
          if (d < bd) { bd = d; var r0 = sc.routes[k].route[j], r1 = sc.routes[k].route[j + 1]; best = { s: L.id, key: TE.segKey(r0, r1), seg: [r0, r1] }; }
        }
      }
    });
    if (!best) { slackSel = null; strSig = ''; draw(); return; }
    var again = slackSel && slackSel.s === best.s && slackSel.key === best.key;
    if (!again) { var run0 = findRun(best.s, best.key); if (run0) best.seg = run0.seg; slackSel = best; strSig = ''; draw(); return; }
    if (e.detail >= 2) {   // (a double-click on the picked piece: a new point there)
      var info = segInfo(slackSel); if (!info) return;
      var uv = toUV(p, info.A, info.B);
      change(function () { var k = ensureKey(true), i = 0; while (i < k.pts.length && k.pts[i][0] < uv[0]) i++; k.pts.splice(i, 0, uv); });
    }
  }
  function slackMove(p) {
    var info = segInfo(slackSel), k = ensureKey(false); if (!info || !k) return;
    var near = null, nd = 14 / U;
    points(t).forEach(function (pt) { if (sameA(pt.a, info.r0) || sameA(pt.a, info.r1)) return; var d = Math.hypot(pt.x - p.x, pt.y - p.y); if (d < nd) { nd = d; near = pt; } });
    sdrag.snap = near;
    k.pts[sdrag.i] = toUV(near || p, info.A, info.B);
    E = TE.build(trick); draw();
  }
  function slackUp() {
    var d = sdrag; sdrag = null;
    if (d.snap) {   // (dropped on a finger or pivot: the string is caught there)
      var info = segInfo(slackSel), k = ensureKey(false);
      if (info && k) { k.pts.splice(d.i, 1); var at = d.snap.a; rebuild(); addEvent({ type: 'catch', s: slackSel.s, at: at, i: info.j + 1 }); slackSel = null; syncUI(); return; }
    }
    rebuild(); save(); draw(); syncUI();
  }

  /* ---------- the buttons, keys and checkboxes ---------- */
  tools.addEventListener('click', function (e) {
    var b = e.target.closest('[data-a]'); if (!b) return;
    var a = b.getAttribute('data-a');
    if (a === 'play') { if (playing) stop(); else play(); }
    else if (a === 'back') frameStep(-1); else if (a === 'fwd') frameStep(1); else if (a === 'start') { stop(); setT(0); }
    else if (a.indexOf('t-') === 0) { tool = a.slice(2); pending = null; strPend = null; moving = null; if (tool !== 'slack') slackSel = null; strSig = ''; syncUI(); draw(); }
    else if (/^(catch|pass|yofront|yobehind|land|wrap)$/.test(a)) decide(a);
    else if (a === 'sfront') { var id = b.getAttribute('data-s'), r0 = E.at(t).routes.filter(function (r) { return r.id === id; })[0]; if (r0) addEvent({ type: 'front', s: id, front: !r0.front }); }
    else if (a === 'srel') { var id2 = b.getAttribute('data-s'), r1 = E.at(t).routes.filter(function (r) { return r.id === id2; })[0]; if (r1) addEvent({ type: 'release', s: id2, at: r1.route[+b.getAttribute('data-i')], i: +b.getAttribute('data-i') }); }
    else if (a === 'smove') { var mv = { s: b.getAttribute('data-s'), end: +b.getAttribute('data-end') }; moving = moving && moving.s === mv.s && moving.end === mv.end ? null : mv; strPend = null; note.textContent = moving ? 'Click where this end goes now: a finger, a pivot, the yoyo or another string.' : HINT[tool]; strSig = ''; draw(); }
    else if (/^sl(pick|taut|kdel|clr)$/.test(a)) {
      var run = (trick.slack || [])[+b.getAttribute('data-n')]; if (!run) return;
      var sel3 = { s: run.s, key: TE.segKey(run.seg[0], run.seg[1]), seg: run.seg };
      if (a === 'slpick') { tool = 'slack'; slackSel = sel3; strSig = ''; syncUI(); draw(); }
      else if (a === 'sltaut') { slackSel = sel3; change(function () { var k = ensureKey(true); k.pts = []; }); }
      else if (a === 'slkdel') { var kk = keyAtT(run); change(function () { run.keys.splice(run.keys.indexOf(kk), 1); if (!run.keys.length) trick.slack.splice(trick.slack.indexOf(run), 1); }); }
      else if (a === 'slclr' && confirm('Clear all the slack on this piece of string?')) { change(function () { trick.slack.splice(trick.slack.indexOf(run), 1); if (slackSel && slackSel.key === sel3.key) slackSel = null; }); }
    }
    else if (a === 'pmdel') { var pid = b.getAttribute('data-id'), pf = b.getAttribute('data-f') === '1', mi = +b.getAttribute('data-m'); change(function () { moveList(pid, pf).splice(mi, 1); }); }
    else if (a === 'sdel') { var id3 = b.getAttribute('data-s'); if (confirm('Take string ' + id3 + ' away from here on?')) addEvent({ type: 'remove', s: id3 }); }
    else if (a === 'secprev' || a === 'secnext') { cs = Math.max(0, Math.min(trick.sections.length - 1, cs + (a === 'secnext' ? 1 : -1))); sel = -1; pending = null; t = E.sections[cs].t0; syncUI(); draw(); }
    else if (a === 'secadd') {
      var end = E.sections[cs].end;
      change(function () { allMoveLists().forEach(function (L) { L.forEach(function (m) { if (m.sec > cs) m.sec++; }); }); trick.sections.splice(cs + 1, 0, { from: { x: Math.round(end.x), y: Math.round(end.y) }, path: [], easeIn: false, easeOut: true, events: [] }); cs++; sel = -1; });
      t = E.sections[cs].t0; if (tool === 'edit') tool = 'line'; syncUI(); draw();
    }
    else if (a === 'secdel') { if (trick.sections.length > 1 && confirm('Delete section ' + (cs + 1) + '?')) change(function () { allMoveLists().forEach(function (L) { for (var i = L.length - 1; i >= 0; i--) { if (L[i].sec === cs) L.splice(i, 1); else if (L[i].sec > cs) L[i].sec--; } }); trick.sections.splice(cs, 1); cs = Math.max(0, cs - 1); sel = -1; }); }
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
    else if (v === 'pspeed') { var pid = e.target.getAttribute('data-id'), pf = e.target.getAttribute('data-f') === '1', mi = +e.target.getAttribute('data-m'), spv = +e.target.value; change(function () { var L = moveList(pid, pf); if (L[mi]) L[mi].speed = spv; }); }
    else if (v === 'bend') { var lid = e.target.getAttribute('data-lid'), bv = +e.target.value / 100; change(function () { trick.sections.forEach(function (sec) { (sec.events || []).forEach(function (ev) { if (ev.lid === lid) ev.bend = bv; }); }); }); }
    else if (v === 'len') { var id = e.target.getAttribute('data-s'), L = Math.max(100, Math.min(3000, +e.target.value || 700)); change(function () { trick.lens = trick.lens || {}; trick.lens[id] = L; }); }
  });
  tools.addEventListener('input', function (e) {
    if (e.target.getAttribute('data-v') === 'askbend') { askBend = +e.target.value; var sp = tools.querySelector('[data-v=askbendv]'); if (sp) sp.textContent = askBend + '%'; return; }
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
    else if (e.key === 'Escape' && (pending || strPend || moving)) { pending = null; strPend = null; moving = null; strSig = ''; note.textContent = HINT[tool] || ''; draw(); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && tool === 'edit' && sel >= 0) { e.preventDefault(); var sec = trick.sections[cs]; change(function () { sec.path.splice(sel, 1); sel = -1; }); }
  });
  window.addEventListener('resize', draw);
  if (BASE.pic && !ready(BASE.pic)) BASE.pic.addEventListener('load', draw);
  scan();
  syncUI();
  setTimeout(draw, 100);
  window.TRICK_LAB = { engine: function () { return E; }, setT: setT, trick: function () { return trick; }, setTrick: function (x) { change(function () { trick = x; cs = 0; sel = -1; }); }, view: VIEW };
})();
