/* The Trick Laboratory (zip.html, its TRICK LABORATORY tab): players animate their own tricks and submit them to the
   Trick Library. STOP MOTION (the user, 2026-12-20), with the user's changes of 2026-12-21:
   - Every trick is 12 posed frames a second, smoothed on playback (js/trick-player.js blends between the frames).
   - The yoyo: drag it in any frame, or draw its path freehand: the path is kept (its own speed, 1 = the existing tricks'
     pace, easing in and out) and makes its own frames; change its speed or redraw it later and only its frames are
     made again, the poses on them spread over the new length.
   - The strings: all stop motion, each a line of points; a point dropped on a finger or the yoyo sticks to it. TAUT:
     straight between the points it's stuck to; SLACK: a smooth curve through points anywhere, kept relative to the
     stuck points either side, so a droop follows its string. A string added on a frame is on every frame after it.
   - Onion skin, a filmstrip, undo and redo, the draft kept in this browser (older drafts carried over).
   The trick's format is in js/trick-player.js. */
(function () {
  'use strict';
  var cv = document.querySelector('canvas.arc-lab'), tools = document.querySelector('.arc-labtools'), SH = window.ARCADE_SHOW, TP = window.TRICK_PLAYER;
  if (!cv || !tools || !SH || !SH.chars || !TP || !window.ARCADE || document.documentElement.classList.contains('m')) return;
  var W = 1045, H = 640, PIX = SH.PIX, COL = SH.COL, BASE = SH.chars.zip, FPS = TP.FPS;
  // the character as big as the box allows, feet at its foot
  var PIC = { w: 896, h: 1200, s: 4 / 15 }, ZL = 1.95, CX = W / 2, FY = 636, U = PIC.s * ZL;
  var VIEW = {
    map: function (p) { return { x: CX + (p.x - PIC.w / 2) * U, y: FY - (PIC.h - p.y) * U }; },
    inv: function (q) { return { x: (q.x - CX) / U + PIC.w / 2, y: PIC.h - (FY - q.y) / U }; }
  };
  var FINGERS = TP.FINGERS, GREEN = 'rgb(140, 255, 140)', ORANGE = 'rgb(255, 160, 40)';

  /* ---------- the trick (kept in this browser as it changes) ---------- */
  var DRAFT_KEY = 'trickLabStop';
  function blank() {   // a breakaway: the yoyo up to the left on one string from his knot
    return { v: 3, char: 'zip', blocks: [{ type: 'pose', frame: { yo: { x: -215, y: 185 }, fingers: {}, strings: [{ id: 's1', mode: 'taut', front: false, pts: [{ f: 'K' }, { yo: 1 }] }] } }] };
  }
  var trick = (function () {
    try {
      var raw = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
      if (raw && raw.v === 2) { try { localStorage.setItem(DRAFT_KEY + 'V2', JSON.stringify(raw)); } catch (e) {} }   // (the old draft, kept)
      var d = TP.convert(raw); if (d && d.blocks && d.blocks.length) return d;
    } catch (e) {}
    return blank();
  })();
  var flat = TP.flatten(trick), cur = 0, playing = false, tool = 'pose', onion = true, undo = [], redo = [];
  var selS = null, selPt = null, drag = null, newStr = null, pathRaw = null, redrawing = null, pathSpeed = 1, snapTo = null;
  function E() { return flat[cur]; }
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function noStart(k2, v) { return k2 === '_start' ? undefined : v; }
  function save() { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(trick, noStart)); } catch (e) {} }
  function snap() { return JSON.stringify([trick, cur], noStart); }
  function reflat() { flat = TP.flatten(trick); cur = Math.max(0, Math.min(flat.length - 1, cur)); }
  function change(fn) { undo.push(snap()); if (undo.length > 100) undo.shift(); redo = []; fn(); reflat(); save(); draw(); syncUI(); }
  function restore(s) { var u = JSON.parse(s); trick = u[0]; cur = u[1]; drag = null; selPt = null; reflat(); save(); draw(); syncUI(); }
  function undoIt() { if (!undo.length) return; redo.push(snap()); restore(undo.pop()); }
  function redoIt() { if (!redo.length) return; undo.push(snap()); restore(redo.pop()); }
  // before a drag (no change() round it): so it can be undone
  function beginEdit() { undo.push(snap()); if (undo.length > 100) undo.shift(); redo = []; }

  /* ---------- strings ---------- */
  function findS(f, id) { for (var i = 0; i < f.strings.length; i++) if (f.strings[i].id === id) return f.strings[i]; return null; }
  // a string's free points as places, to change it; then kept relative again
  function decode(e, s) { var pos = TP.resolve(e, s); s.pts = s.pts.map(function (p, i) { return TP.stuck(p) ? p : { x: Math.round(pos[i].x), y: Math.round(pos[i].y) }; }); }
  function encodeAll(e, s) { s.pts = s.pts.map(function (p, i) { return TP.stuck(p) ? p : TP.encode(e, s, i, { x: p.x, y: p.y }); }); }
  // a string's setting from this frame on
  function fromHere(fn) { change(function () { for (var i = cur; i < flat.length; i++) { var s = findS(flat[i].f, selS); if (s) fn(s, flat[i]); } }); }

  /* ---------- looks ---------- */
  var gameBox = cv.closest('.entry'), lbBox = tools.closest('.entry');
  var css = document.createElement('style');
  css.textContent =
    'html.arc-lab-on .arc-labjoin-top{margin-bottom:0}' +
    'html.arc-lab-on .arc-labjoin-bot{border-top:0;margin-top:0}' +
    '.arc-labtools{padding:10px 14px 12px;color:#fff;font:14px "Times New Roman",Times,serif}' +
    '.arc-labtools canvas.arc-film{display:block;width:100%!important;height:40px!important;max-height:40px;cursor:pointer}' +
    '.arc-tlrow{display:flex;align-items:center;gap:6px;margin-top:8px;flex-wrap:wrap}' +
    '.arc-tlrow .lbl{font:bold 12px Georgia,serif;color:var(--yellow);margin-right:2px}' +
    '.arc-tlrow .sep{width:10px}' +
    '.arc-tlrow .soft{color:rgba(255,255,255,.8)}' +
    '.arc-tb{font:bold 12px Georgia,serif;color:var(--blue);background:var(--yellow);border:2px outset var(--yellow);padding:2px 8px;cursor:pointer;border-radius:0;min-width:30px}' +
    '.arc-tb:hover,.arc-tb:focus-visible{background:#fff;border-color:#fff;outline:none}.arc-tb:active{border-style:inset}' +
    '.arc-tb.on{background:#fff;border-color:#fff;border-style:inset}' +
    '.arc-tb:disabled{opacity:.45;cursor:default}' +
    '.arc-fr{font:bold 13px Georgia,serif;color:var(--yellow);margin-left:6px}' +
    '.arc-tlrow label{font:13px "Times New Roman",Times,serif;color:#fff;display:inline-flex;align-items:center;gap:4px;cursor:pointer}' +
    '.arc-tlrow input[type=range]{width:110px;accent-color:var(--yellow)}' +
    '.arc-labnote{margin:8px 0 0;font-style:italic;color:rgba(255,255,255,.85);min-height:1.2em}';
  document.head.appendChild(css);
  gameBox.classList.add('arc-labjoin-top'); lbBox.classList.add('arc-labjoin-bot');
  var prevTab = window.ARCADE.onTab;
  window.ARCADE.onTab = function (g2) { if (prevTab) prevTab(g2); document.documentElement.classList.toggle('arc-lab-on', g2 === 'lab'); if (g2 !== 'lab') stop(); draw(); };
  document.documentElement.classList.toggle('arc-lab-on', window.ARCADE.tab === 'lab');

  function btn(a, label, title) { return '<button type="button" class="arc-tb" data-a="' + a + '"' + (title ? ' title="' + title + '"' : '') + '>' + label + '</button>'; }
  function speedLabel(v) { return '×' + (+v).toFixed(2); }
  tools.innerHTML = '<canvas class="arc-film" aria-label="Frames"></canvas>' +
    '<div class="arc-tlrow">' + btn('play', 'Play', 'Play / Stop (Space)') + btn('back', '◀', 'The frame before (←)') + btn('fwd', '▶', 'The next frame (→)') + '<span class="arc-fr"></span><span class="sep"></span>' +
      btn('add', '+ Frame', 'A copy of this frame, next: then move things a little') + btn('del', 'Delete frame', 'Delete this posed frame') +
      '<span class="sep"></span><label><input type="checkbox" data-v="onion" checked> Onion skin</label>' +
      '<span class="soft">12 frames per second, smoothed to 60 on playback.</span></div>' +
    '<div class="arc-tlrow"><span class="lbl">Tools</span>' + btn('t-pose', 'Pose', 'Drag the yoyo and the strings') + btn('t-path', 'Draw yoyo path', 'Draw where the yoyo goes: frames are made along it') +
      '<label data-v="speedL">Path speed <input type="range" min="0.25" max="3" step="0.05" data-v="pspeed"> <span data-v="pspeedv"></span></label>' +
      btn('t-string', '+ String', 'Click where it starts, then where it ends') + btn('t-fingers', 'Move fingers', 'Drag a finger point in this frame') + '</div>' +
    '<div class="arc-tlrow" data-v="pathrow"></div>' +
    '<div class="arc-tlrow" data-v="strrow"></div>' +
    '<div class="arc-tlrow">' + btn('undo', 'Undo', 'Undo (Ctrl+Z)') + btn('redo', 'Redo', 'Redo (Ctrl+Shift+Z or Ctrl+Y)') + btn('new', 'New trick', 'Start again from a breakaway') + '</div>' +
    '<p class="arc-labnote"></p>';
  var film = tools.querySelector('.arc-film'), fr = tools.querySelector('.arc-fr'), playBtn = tools.querySelector('[data-a="play"]'), note = tools.querySelector('.arc-labnote');
  function q(x) { return tools.querySelector(x); }
  var HINT = {
    pose: 'Drag the yoyo, or the strings: grab a string and drop it on a finger to hook it there. Click a point to pick it (Delete takes it away; so does right-click). Shift-drag on the yoyo to pull a string off it.',
    path: 'Draw where the yoyo goes from here (hold the mouse down). The path makes its own frames, after this one, at the path speed.',
    string: 'Click where the new string starts (a finger, the yoyo or anywhere), then where it ends. It’s on this frame and every frame after.',
    fingers: 'Drag a finger point to move it in this frame. Strings on it go with it.'
  };
  var noteOverride = '';
  function syncUI() {
    [].forEach.call(tools.querySelectorAll('[data-a^="t-"]'), function (b) { b.classList.toggle('on', b.getAttribute('data-a') === 't-' + tool); });
    var e = E(), inPath = !!e.path;
    q('[data-a="del"]').disabled = inPath || flat.length < 2;
    q('[data-a="undo"]').disabled = !undo.length; q('[data-a="redo"]').disabled = !redo.length;
    q('[data-v="pspeed"]').value = pathSpeed; q('[data-v="pspeedv"]').textContent = speedLabel(pathSpeed);
    q('[data-v="speedL"]').style.display = tool === 'path' && !redrawing ? '' : 'none';
    // the path this frame is on
    var prow = q('[data-v="pathrow"]');
    prow.innerHTML = inPath ? '<span class="lbl">Path ' + e.path.id + '</span><span class="soft">frame ' + (e.k + 1) + ' of ' + e.path.frames.length + '</span>' +
      '<label>Speed <input type="range" min="0.25" max="3" step="0.05" data-v="thisspeed" value="' + (e.path.speed || 1) + '"> <span data-v="thisspeedv">' + speedLabel(e.path.speed || 1) + '</span></label>' +
      btn('redraw', redrawing ? 'Draw it now…' : 'Redraw path', 'Draw this path again: only its frames are made again') + btn('pdel', 'Delete path') : '';
    prow.style.display = inPath ? '' : 'none';
    // the picked string
    var s = selS && findS(e.f, selS), row = q('[data-v="strrow"]');
    row.innerHTML = s ? '<span class="lbl">String ' + s.id + '</span>' +
      btn('m-taut', 'Taut', 'Straight between the points it’s stuck to') + btn('m-slack', 'Slack', 'A smooth curve through all its points') +
      btn('front', s.front ? 'In front of the yoyo' : 'Behind the yoyo', 'Click to swap') + btn('sdel', 'Delete string', 'Delete this string from this frame on (Delete)') +
      '<span class="soft">(this frame and the ones after it)</span>'
      : '<span class="lbl">Strings</span><span class="soft">Click a string to pick it: taut or slack, in front of the yoyo or behind.</span>';
    if (s) { row.querySelector('[data-a="m-taut"]').classList.toggle('on', s.mode === 'taut'); row.querySelector('[data-a="m-slack"]').classList.toggle('on', s.mode === 'slack'); }
    note.textContent = noteOverride || (redrawing ? 'Draw path ' + redrawing + ' again, from where it starts (hold the mouse down). Esc to leave it as it is.' : HINT[tool] || '');
  }

  /* ---------- drawing (the game's low-res look) ---------- */
  var buf = document.createElement('canvas'); buf.width = Math.ceil(W / PIX); buf.height = Math.ceil(H / PIX);
  var g = buf.getContext('2d'), ctx = cv.getContext('2d'), red = new Image(); red.src = 'assets/zip-yoyo.png'; red.onload = function () { draw(); };
  var holder = { cv: cv }, k = 1 / PIX;
  function ready(i) { return !!(i && i.complete && i.naturalWidth > 0); }
  function yoyoPic() { var n = window.ZIP_YOYO ? window.ZIP_YOYO.now() : 'red', i = window.ZIP_YOYO ? window.ZIP_YOYO.img(n) : red; return ready(i) ? i : red; }
  function poly(pts, color, width, dash) {
    if (pts.length < 2) return;
    g.strokeStyle = color; g.lineWidth = width * k; g.lineJoin = 'round'; g.lineCap = 'round'; g.setLineDash(dash ? dash.map(function (d) { return d * k; }) : []);
    g.beginPath(); pts.forEach(function (p, j) { var m = VIEW.map(p); if (j) g.lineTo(m.x * k, m.y * k); else g.moveTo(m.x * k, m.y * k); }); g.stroke(); g.setLineDash([]);
  }
  function dot(p, r, fill, ring) { var m = VIEW.map(p); g.beginPath(); g.arc(m.x * k, m.y * k, r * k, 0, Math.PI * 2); if (fill) { g.fillStyle = fill; g.fill(); } if (ring) { g.strokeStyle = ring; g.lineWidth = 2 * k; g.stroke(); } }
  function drawYoyo(p, alpha) {
    var im = yoyoPic(); if (!ready(im)) return;
    var y = VIEW.map(p), w = SH.SPRITE.w * U, h = SH.SPRITE.h * U;
    if (im !== red) { var kk = Math.min(w / im.naturalWidth, h / im.naturalHeight) * 1.05; w = im.naturalWidth * kk; h = im.naturalHeight * kk; }
    g.globalAlpha = alpha; g.drawImage(im, (y.x - w / 2) * k, (y.y - h / 2) * k, w * k, h * k); g.globalAlpha = 1;
  }
  function drawScene(sc, ghost) {
    var col = ghost || COL.string, wid = ghost ? 2 : 2 * 1.95;
    sc.lines.forEach(function (l) { if (!l.front) poly(l.pts, col, wid); });
    drawYoyo(sc.yo, ghost ? 0.28 : 1);
    sc.lines.forEach(function (l) { if (l.front) poly(l.pts, col, wid); });
  }
  var playT = 0;
  function draw() {
    if (window.ARCADE.tab !== 'lab') return;
    SH.fit(holder);
    var e = E(), sc = playing ? TP.sceneAt(flat, playT) : TP.sceneOf(e, drag && drag.kind === 'pt' ? { id: drag.id, i: drag.i } : null);
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = true;
    g.fillStyle = COL.blue; g.fillRect(0, 0, buf.width, buf.height);
    if (ready(BASE.pic)) { var w = PIC.w * U, h = PIC.h * U; g.drawImage(BASE.pic, (CX - w / 2) * k, (FY - h) * k, w * k, h * k); }
    // the fingers, where they are now
    g.font = 'bold ' + Math.round(14 * k) + 'px Georgia, serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
    Object.keys(FINGERS).forEach(function (n) {
      var p = sc.fingers[n]; dot(p, tool === 'fingers' ? 7 : 5, null, COL.yellow);
      var m = VIEW.map(p); g.fillStyle = COL.yellow; g.fillText(n, (m.x + 8) * k, (m.y - 10) * k);
    });
    if (!playing) {
      // the yoyo's way through the frames (faint, a dot a frame); the path this frame is on, brighter
      if (flat.length > 1) { poly(flat.map(function (x) { return x.yo; }), 'rgba(255,229,41,.3)', 1.5, [4, 4]); flat.forEach(function (x, i) { if (i !== cur) dot(x.yo, 2.5, 'rgba(255,229,41,.5)'); }); }
      if (e.path) poly([e.path._start].concat(flat.filter(function (x) { return x.path === e.path; }).map(function (x) { return x.yo; })), 'rgba(255,229,41,.8)', 2);
      if (onion) {
        if (cur > 0) drawScene(TP.sceneOf(flat[cur - 1]), 'rgba(140,255,140,.4)');
        if (cur < flat.length - 1) drawScene(TP.sceneOf(flat[cur + 1]), 'rgba(255,160,40,.35)');
      }
    }
    drawScene(sc);
    if (!playing) {
      // the picked string's points: stuck ones green rings, free ones white, the picked point orange
      var s = selS && findS(e.f, selS);
      if (s) {
        var pos = TP.resolve(e, s), vis = TP.shownIdx(s, drag && drag.kind === 'pt' && drag.id === s.id ? drag.i : -1);
        vis.forEach(function (i) { var pk = selPt && selPt.id === s.id && selPt.i === i; dot(pos[i], pk ? 7 : 5, pk ? ORANGE : TP.stuck(s.pts[i]) ? null : '#ffffff', pk ? '#ffffff' : GREEN); });
      }
      if (snapTo) dot(snapTo.pos, 11, null, ORANGE);
      if (newStr) dot(newStr.pos, 7, GREEN);
      if (pathRaw) poly(pathRaw, COL.yellow, 2);
    }
    ctx.imageSmoothingEnabled = false; ctx.drawImage(buf, 0, 0, cv.width, cv.height);
    drawFilm();
  }

  /* ---------- the filmstrip (a drawn path's frames underlined) ---------- */
  function drawFilm() {
    var dpr = window.devicePixelRatio || 1, w = Math.round(film.clientWidth * dpr), h = Math.round(film.clientHeight * dpr);
    if (!w || !h) return;
    if (film.width !== w || film.height !== h) { film.width = w; film.height = h; }
    var x = film.getContext('2d'), n = flat.length, cw = Math.min(34 * dpr, (w - 4 * dpr) / n), at = playing ? Math.min(n - 1, Math.floor(playT * FPS)) : cur;
    x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = COL.blue; x.fillRect(0, 0, w, h);
    x.font = 'bold ' + (10 * dpr) + 'px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    var every = cw >= 16 * dpr ? 1 : cw >= 4 * dpr ? 5 : 20;
    for (var i = 0; i < n; i++) {
      var xx = 2 * dpr + i * cw;
      x.fillStyle = i === at ? COL.yellow : 'rgba(255,255,255,.12)'; x.fillRect(xx + 1 * dpr, 3 * dpr, Math.max(1, cw - 2 * dpr), h - 10 * dpr);
      if (flat[i].path) { x.fillStyle = 'rgba(255,229,41,.75)'; x.fillRect(xx, h - 5 * dpr, cw, 3 * dpr); }
      if ((i + 1) % every === 0 || i === 0 || i === at) { x.fillStyle = i === at ? COL.blue : 'rgba(255,255,255,.8)'; if (cw >= 10 * dpr || i === at) x.fillText(String(i + 1), xx + cw / 2, (h - 7 * dpr) / 2 + 2 * dpr); }
    }
    fr.textContent = 'Frame ' + (at + 1) + ' of ' + n;
  }
  function filmAt(e) { var r = film.getBoundingClientRect(), n = flat.length, cw = Math.min(34, (r.width - 4) / n); return Math.max(0, Math.min(n - 1, Math.floor((e.clientX - r.left - 2) / cw))); }
  var filmDrag = false;
  film.addEventListener('mousedown', function (e) { filmDrag = true; stop(); go(filmAt(e)); });
  window.addEventListener('mousemove', function (e) { if (filmDrag) go(filmAt(e)); });
  window.addEventListener('mouseup', function () { filmDrag = false; });
  function go(i) { var c = Math.max(0, Math.min(flat.length - 1, i)); if (c !== cur) { selPt = null; noteOverride = ''; } cur = c; draw(); syncUI(); }

  /* ---------- playing: smooth, at the screen's rate ---------- */
  var last = 0;
  function play() {
    if (cur >= flat.length - 1) cur = 0;
    playT = cur / FPS; playing = true; playBtn.textContent = 'Stop'; last = 0; requestAnimationFrame(tick);
  }
  function tick(ts) {
    if (!playing) return;
    var dt = last ? Math.min(0.1, (ts - last) / 1000) : 0; last = ts;
    playT += dt;
    if (playT >= TP.duration(flat)) { playT = TP.duration(flat); stop(); return; }
    draw(); requestAnimationFrame(tick);
  }
  function stop() { if (!playing) return; playing = false; playBtn.textContent = 'Play'; cur = Math.max(0, Math.min(flat.length - 1, Math.round(playT * FPS))); draw(); syncUI(); }

  /* ---------- posing with the mouse ---------- */
  function evPoint(e) { var r = cv.getBoundingClientRect(); return VIEW.inv({ x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }); }
  function near(a, b, r) { return Math.hypot(a.x - b.x, a.y - b.y) < r / U; }
  function rnd(p) { return { x: Math.round(p.x), y: Math.round(p.y) }; }
  // what a string point can stick to here: a finger, or the yoyo
  function stickAt(p) {
    var e = E(), best = null, bd = 14 / U;
    Object.keys(FINGERS).forEach(function (n) { var f = TP.fingerPos(e.f, n), d = Math.hypot(f.x - p.x, f.y - p.y); if (d < bd) { bd = d; best = { a: { f: n }, pos: f }; } });
    if (!best && near(e.yo, p, 24)) best = { a: { yo: 1 }, pos: e.yo };
    return best;
  }
  function newId() { var n = 0; flat.forEach(function (x) { x.f.strings.forEach(function (s) { var m = /^s(\d+)$/.exec(s.id); if (m) n = Math.max(n, +m[1]); }); }); return 's' + (n + 1); }
  function newPid() { var n = 0; trick.blocks.forEach(function (b) { var m = /^p(\d+)$/.exec(b.id || ''); if (m) n = Math.max(n, +m[1]); }); return 'p' + (n + 1); }
  // the string and the place along it under the pointer (where a new point would go in its list)
  function stringAt(p) {
    var e = E(), best = null, bd = 10 / U;
    e.f.strings.forEach(function (s) {
      var pos = TP.resolve(e, s), idx = TP.shownIdx(s, -1), P = idx.map(function (i) { return pos[i]; });
      for (var j = 0; j < P.length - 1; j++) {
        var A = P[j], B = P[j + 1], l2 = (B.x - A.x) * (B.x - A.x) + (B.y - A.y) * (B.y - A.y), u = l2 ? Math.max(0, Math.min(1, ((p.x - A.x) * (B.x - A.x) + (p.y - A.y) * (B.y - A.y)) / l2)) : 0;
        var d = Math.hypot(A.x + (B.x - A.x) * u - p.x, A.y + (B.y - A.y) * u - p.y);
        if (d < bd) { bd = d; best = { s: s, at: idx[j + 1] }; }
      }
    });
    return best;
  }
  // a string's point under the pointer (the picked string's first); ones on the yoyo only with Shift
  function pointAt(p, shift) {
    var e = E(), list = e.f.strings.slice().sort(function (a, b) { return (b.id === selS) - (a.id === selS); }), out = null;
    list.some(function (s) {
      var pos = TP.resolve(e, s), vis = TP.shownIdx(s, -1);
      return vis.some(function (i) {
        if (s.pts[i].yo && !shift) return false;
        if (near(pos[i], p, 10)) { out = { s: s, i: i }; return true; }
        return false;
      });
    });
    return out;
  }
  function removePoint(id, i) {
    var s = findS(E().f, id); if (!s || s.pts.length <= 2) return false;
    change(function () { var s2 = findS(E().f, id); decode(E(), s2); s2.pts.splice(i, 1); encodeAll(E(), s2); selPt = null; });
    return true;
  }
  cv.addEventListener('contextmenu', function (e) { if (window.ARCADE.tab === 'lab') e.preventDefault(); });
  cv.addEventListener('mousedown', function (ev) {
    if (window.ARCADE.tab !== 'lab') return;
    stop(); noteOverride = '';
    var p = evPoint(ev), e = E();
    if (ev.button === 2) { var hit = pointAt(p, true); if (hit) { selS = hit.s.id; removePoint(hit.s.id, hit.i); } return; }
    if (ev.button !== 0) return;
    if (tool === 'string') {
      var st = stickAt(p), a = st ? { a: st.a, pos: st.pos } : { a: rnd(p), pos: rnd(p) };
      if (!newStr) { newStr = a; draw(); return; }
      var a0 = newStr.a, id = newId(); newStr = null;
      // on this frame and every frame after it (its ends stuck where they're stuck: one on the yoyo follows the yoyo)
      change(function () {
        for (var i = cur; i < flat.length; i++) {
          var s = { id: id, mode: 'taut', front: false, pts: [clone(a0), clone(a.a)] };
          flat[i].f.strings.push(s); encodeAll(flat[i], s);
        }
        selS = id;
      });
      return;
    }
    if (tool === 'path') {
      if (redrawing) { var b0 = null; trick.blocks.forEach(function (b) { if (b.id === redrawing) b0 = b; }); if (b0) { pathRaw = [rnd(b0._start), p]; draw(); } return; }
      if (e.path && e.k < e.path.frames.length - 1) { noteOverride = 'This frame is in the middle of path ' + e.path.id + '. Go to its last frame (or a posed frame) to draw on from there.'; syncUI(); return; }
      pathRaw = [rnd(e.yo), p]; draw(); return;
    }
    if (tool === 'fingers') {
      var fn = null; Object.keys(FINGERS).forEach(function (n) { if (near(TP.fingerPos(e.f, n), p, 12)) fn = n; });
      if (fn) { beginEdit(); drag = { kind: 'finger', n: fn }; }
      return;
    }
    // pose: a string's point (picked; dragged off what it's stuck to once it moves), the yoyo, or a string (grabbed
    // where it's pressed: a new point there)
    var pt = pointAt(p, ev.shiftKey);
    if (pt) {
      beginEdit(); selS = pt.s.id; selPt = { id: pt.s.id, i: pt.i };
      decode(e, pt.s);
      drag = { kind: 'pt', id: pt.s.id, i: pt.i, moved: false }; syncUI(); draw(); return;
    }
    if (near(e.yo, p, 26)) { beginEdit(); drag = { kind: 'yo', dx: e.yo.x - p.x, dy: e.yo.y - p.y }; return; }
    var sa = stringAt(p);
    if (sa) {
      beginEdit(); selS = sa.s.id;
      decode(e, sa.s); sa.s.pts.splice(sa.at, 0, rnd(p));
      selPt = { id: sa.s.id, i: sa.at }; drag = { kind: 'pt', id: sa.s.id, i: sa.at, made: true }; syncUI(); draw(); return;
    }
    selS = null; selPt = null; syncUI(); draw();
  });
  window.addEventListener('mousemove', function (ev) {
    if (window.ARCADE.tab !== 'lab' || (!drag && !pathRaw)) return;
    var p = evPoint(ev), e = E();
    if (pathRaw) { var lp = pathRaw[pathRaw.length - 1]; if (Math.hypot(lp.x - p.x, lp.y - p.y) > 6) pathRaw.push(rnd(p)); draw(); return; }
    if (drag.kind === 'yo') {
      var to = { x: Math.round(p.x + drag.dx), y: Math.round(p.y + drag.dy) };
      if (e.path) { var n0 = e.f.nudge || { x: 0, y: 0 }; e.f.nudge = { x: n0.x + to.x - e.yo.x, y: n0.y + to.y - e.yo.y }; }   // (a path's frame: nudged off its path)
      else e.f.yo = to;
      reflat();
    }
    else if (drag.kind === 'finger') { e.f.fingers = e.f.fingers || {}; e.f.fingers[drag.n] = rnd(p); }
    else if (drag.kind === 'pt') {
      var s = findS(e.f, drag.id); if (!s) return;
      s.pts[drag.i] = rnd(p); drag.moved = true;
      snapTo = stickAt(p);
    }
    draw();
  });
  window.addEventListener('mouseup', function () {
    if (pathRaw) { var raw = pathRaw; pathRaw = null; pathDone(raw); return; }
    if (!drag) return;
    var d = drag; drag = null;
    if (d.kind === 'pt') {
      var e = E(), s = findS(e.f, d.id);
      if (s) {
        if (snapTo) s.pts[d.i] = snapTo.a;   // (dropped on a finger or the yoyo: stuck to it)
        else if (s.mode === 'taut' && d.i > 0 && d.i < s.pts.length - 1 && (d.moved || d.made) && !TP.stuck(s.pts[d.i])) { s.pts.splice(d.i, 1); selPt = null; }   // (taut: let go in the air, it pulls straight)
        encodeAll(e, s);
      }
      snapTo = null;
      if (!d.moved && !d.made) undo.pop();   // (just a click: the point picked, nothing changed)
    }
    save(); draw(); syncUI();
  });
  // a path drawn: kept as its own block, its frames made from it (or, redrawn, only its frames made again)
  function pathDone(raw) {
    if (raw.length < 3) { draw(); return; }
    var o = raw[0], rel = raw.map(function (p) { return [Math.round(p.x - o.x), Math.round(p.y - o.y)]; });
    if (redrawing) {
      var id = redrawing; redrawing = null;
      change(function () { trick.blocks.forEach(function (b) { if (b.id === id) { b.pts = rel; TP.remap(b, TP.timing(b.pts, b.speed).length); } }); });
      return;
    }
    var e = E(), base = clone(e.f); delete base.yo; delete base.nudge; delete base.u;
    var blk = { type: 'path', id: newPid(), pts: rel, speed: pathSpeed, frames: [] };
    TP.remap(blk, TP.timing(rel, pathSpeed).length, base);
    change(function () { trick.blocks.splice(e.bi + 1, 0, blk); });
    var lastI = cur; flat.forEach(function (x, i) { if (x.path && x.path.id === blk.id) lastI = i; }); cur = lastI;
    noteOverride = 'Path ' + blk.id + ': ' + blk.frames.length + ' frames. Pose the strings in each (← → to step), change its speed below, or draw on from here.';
    draw(); syncUI();
  }
  // a path's speed changed: its frames made again; stay at the same point along it
  function setPathSpeed(id, v) {
    var u = E().path && E().path.id === id ? E().f.u : null;
    change(function () { trick.blocks.forEach(function (b) { if (b.id === id) { b.speed = v; TP.remap(b, TP.timing(b.pts, v).length); } }); });
    if (u != null) { var best = cur, bd = 9; flat.forEach(function (x, i) { if (x.path && x.path.id === id && Math.abs(x.f.u - u) < bd) { bd = Math.abs(x.f.u - u); best = i; } }); cur = best; draw(); syncUI(); }
  }

  /* ---------- buttons and keys ---------- */
  function deleteString() {
    var id = selS; if (!id) return;
    selS = null; selPt = null;
    change(function () { for (var i = cur; i < flat.length; i++) flat[i].f.strings = flat[i].f.strings.filter(function (s) { return s.id !== id; }); });
  }
  function deleteSelected() {
    if (selPt && removePoint(selPt.id, selPt.i)) return true;
    if (selS) { deleteString(); return true; }
    return false;
  }
  tools.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-a]'); if (!b) return;
    var a = b.getAttribute('data-a'), e = E(); noteOverride = '';
    if (a === 'play') { if (playing) stop(); else play(); }
    else if (a === 'back') { stop(); go(cur - 1); } else if (a === 'fwd') { stop(); go(cur + 1); }
    else if (a === 'add') {
      // a posed copy of this frame, next (from a path's frame: after the path)
      var after = e.path ? e.path.frames.length - 1 - e.k : 0, src = flat[cur + after], f = clone(src.f);
      delete f.u; delete f.nudge; f.yo = { x: Math.round(src.yo.x), y: Math.round(src.yo.y) };
      change(function () { trick.blocks.splice(src.bi + 1, 0, { type: 'pose', frame: f }); cur = cur + after + 1; });
      if (after) { noteOverride = 'Added after the end of path ' + e.path.id + '.'; syncUI(); }
    }
    else if (a === 'del') { if (!e.path && flat.length > 1) change(function () { trick.blocks.splice(e.bi, 1); }); }
    else if (a.indexOf('t-') === 0) { tool = a.slice(2); newStr = null; redrawing = null; syncUI(); draw(); }
    else if (a === 'm-taut' || a === 'm-slack') { var m = a.slice(2); fromHere(function (s) { s.mode = m; }); }
    else if (a === 'front') { var f0 = !findS(e.f, selS).front; fromHere(function (s) { s.front = f0; }); }
    else if (a === 'sdel') deleteString();
    else if (a === 'redraw') { tool = 'path'; redrawing = redrawing ? null : e.path.id; syncUI(); draw(); }
    else if (a === 'pdel') { if (confirm('Delete path ' + e.path.id + ' and its frames?')) { var bi = e.bi; change(function () { trick.blocks.splice(bi, 1); if (!trick.blocks.length) trick = blank(); }); } }
    else if (a === 'undo') undoIt(); else if (a === 'redo') redoIt();
    else if (a === 'new') { if (confirm('Start a new trick? This one goes (there’s Undo).')) { tool = 'pose'; redrawing = null; change(function () { trick = blank(); cur = 0; selS = null; selPt = null; }); } }
    b.blur();
  });
  tools.addEventListener('change', function (ev) {
    var v = ev.target.getAttribute('data-v');
    if (v === 'onion') { onion = ev.target.checked; draw(); }
    else if (v === 'thisspeed' && E().path) setPathSpeed(E().path.id, +ev.target.value);
  });
  tools.addEventListener('input', function (ev) {
    var v = ev.target.getAttribute('data-v');
    if (v === 'pspeed') { pathSpeed = +ev.target.value; q('[data-v="pspeedv"]').textContent = speedLabel(pathSpeed); }
    else if (v === 'thisspeed') q('[data-v="thisspeedv"]').textContent = speedLabel(ev.target.value);
  });
  window.addEventListener('keydown', function (ev) {
    if (window.ARCADE.tab !== 'lab' || (ev.target && /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName) && ev.target.type !== 'range' && ev.target.type !== 'checkbox')) return;
    var key = ev.key, mod = ev.ctrlKey || ev.metaKey;
    if (mod && (key === 'z' || key === 'Z')) { ev.preventDefault(); if (ev.shiftKey) redoIt(); else undoIt(); return; }
    if (mod && (key === 'y' || key === 'Y')) { ev.preventDefault(); redoIt(); return; }
    if (key === 'Delete' || key === 'Backspace') { if (deleteSelected()) ev.preventDefault(); return; }
    if (key === 'ArrowLeft') { ev.preventDefault(); stop(); go(cur - 1); }
    else if (key === 'ArrowRight') { ev.preventDefault(); stop(); go(cur + 1); }
    else if (key === ' ') { ev.preventDefault(); if (playing) stop(); else play(); }
    else if (key === 'Escape') { newStr = null; selS = null; selPt = null; redrawing = null; syncUI(); draw(); }
  });
  window.addEventListener('resize', draw);
  if (BASE.pic && !ready(BASE.pic)) BASE.pic.addEventListener('load', draw);
  save();
  syncUI();
  setTimeout(draw, 100);
  window.TRICK_LAB = { trick: function () { return trick; }, setTrick: function (x) { change(function () { trick = TP.convert(x) || x; cur = 0; selS = null; selPt = null; }); }, cur: function () { return cur; },
    go: function (i) { stop(); go(i); }, flat: function () { return flat; }, view: VIEW, playing: function () { return playing; }, playT: function () { return playT; } };
})();
