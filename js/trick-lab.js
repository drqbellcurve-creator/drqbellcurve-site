/* The Trick Laboratory (zip.html, its TRICK LABORATORY tab): players animate their own tricks and submit them to the
   Trick Library. Reworked as STOP MOTION (the user, 2026-12-20: the first version, with its paths, sections and
   prompts, was too complicated): a trick is a row of frames, each posed by hand, played one after another.
   - The yoyo: drag it in any frame, or draw its path freehand and frames are made along it (one every so many pixels).
   - The strings: all stop motion, each a line of points; a point dropped on a finger or the yoyo sticks to it (and moves
     with the yoyo when the yoyo moves). Each string is TAUT (straight between the points it's stuck to: grab it, hook
     it on a finger; let go elsewhere and it snaps back straight) or SLACK (a smooth curve through points anywhere).
   - Onion skin (the frames either side, faint), a filmstrip, undo, the draft kept in this browser.
   A trick: { v: 2, char, fps, frames: [{ yo: { x, y }, fingers: { K: { x, y } (moved ones only) },
     strings: [{ id, mode: 'taut' | 'slack', front, pts: [{ f: 'K' } | { yo: 1 } | { x, y }] }] }] },
   in the character picture's pixels (896 x 1200). */
(function () {
  'use strict';
  var cv = document.querySelector('canvas.arc-lab'), tools = document.querySelector('.arc-labtools'), SH = window.ARCADE_SHOW;
  if (!cv || !tools || !SH || !SH.chars || !window.ARCADE || document.documentElement.classList.contains('m')) return;
  var W = 1045, H = 640, PIX = SH.PIX, COL = SH.COL, BASE = SH.chars.zip;
  // the character as big as the box allows, feet at its foot
  var PIC = { w: 896, h: 1200, s: 4 / 15 }, ZL = 1.95, CX = W / 2, FY = 636, U = PIC.s * ZL;
  var VIEW = {
    map: function (p) { return { x: CX + (p.x - PIC.w / 2) * U, y: FY - (PIC.h - p.y) * U }; },
    inv: function (q) { return { x: (q.x - CX) / U + PIC.w / 2, y: PIC.h - (FY - q.y) / U }; }
  };
  // his fingers, three a hand: the throwhand (screen left) K, B, W; the other NI, J, M
  var FINGERS = { K: { x: 240, y: 641 }, B: { x: 190, y: 700 }, W: { x: 291, y: 712 }, NI: { x: 786, y: 593 }, J: { x: 718, y: 550 }, M: { x: 770, y: 648 } };
  var GREEN = 'rgb(140, 255, 140)', ORANGE = 'rgb(255, 160, 40)';

  /* ---------- the trick (kept in this browser as it changes) ---------- */
  var DRAFT_KEY = 'trickLabStop';
  function blank() {   // a breakaway: the yoyo up to the left on one string from his knot
    return { v: 2, char: 'zip', fps: 12, frames: [{ yo: { x: -215, y: 185 }, fingers: {}, strings: [{ id: 's1', mode: 'taut', front: false, pts: [{ f: 'K' }, { yo: 1 }] }] }] };
  }
  var trick = (function () { try { var d = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null'); if (d && d.v === 2 && d.frames && d.frames.length) return d; } catch (e) {} return blank(); })();
  var cur = 0, playing = false, tool = 'pose', onion = true, undo = [], selS = null, drag = null, newStr = null, pathRaw = null, spacing = 40, snapTo = null;
  function F() { return trick.frames[cur]; }
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function save() { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(trick)); } catch (e) {} }
  function change(fn) { undo.push(JSON.stringify([trick, cur])); if (undo.length > 100) undo.shift(); fn(); cur = Math.max(0, Math.min(trick.frames.length - 1, cur)); save(); draw(); syncUI(); }
  function undoIt() { if (!undo.length) return; var u = JSON.parse(undo.pop()); trick = u[0]; cur = Math.min(u[1], trick.frames.length - 1); drag = null; save(); draw(); syncUI(); }

  /* ---------- where things are in a frame ---------- */
  function fingerPos(fr, n) { return (fr.fingers && fr.fingers[n]) || FINGERS[n]; }
  function ptPos(fr, p) { return p.f ? fingerPos(fr, p.f) : p.yo ? fr.yo : p; }
  function stuck(p) { return !!(p.f || p.yo); }
  function findS(fr, id) { for (var i = 0; i < fr.strings.length; i++) if (fr.strings[i].id === id) return fr.strings[i]; return null; }
  // the points a string runs through as drawn: taut, only its ends and what it's stuck to; slack, all of them
  function shown(s) { return s.mode === 'taut' ? s.pts.map(function (p, i) { return i; }).filter(function (i) { return i === 0 || i === s.pts.length - 1 || stuck(s.pts[i]) || (drag && drag.kind === 'pt' && drag.id === s.id && drag.i === i); }) : s.pts.map(function (p, i) { return i; }); }
  function catmull(P) {
    if (P.length < 3) return P;
    var out = [P[0]];
    for (var i = 0; i < P.length - 1; i++) {
      var p0 = P[Math.max(i - 1, 0)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(i + 2, P.length - 1)];
      for (var k2 = 1; k2 <= 10; k2++) {
        var u = k2 / 10;
        var c = function (a, b, cc, d) { return 0.5 * (2 * b + (-a + cc) * u + (2 * a - 5 * b + 4 * cc - d) * u * u + (-a + 3 * b - 3 * cc + d) * u * u * u); };
        out.push({ x: c(p0.x, p1.x, p2.x, p3.x), y: c(p0.y, p1.y, p2.y, p3.y) });
      }
    }
    return out;
  }
  function lineOf(fr, s) { var P = shown(s).map(function (i) { return ptPos(fr, s.pts[i]); }); return s.mode === 'slack' ? catmull(P) : P; }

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
    '.arc-tb{font:bold 12px Georgia,serif;color:var(--blue);background:var(--yellow);border:2px outset var(--yellow);padding:2px 8px;cursor:pointer;border-radius:0;min-width:30px}' +
    '.arc-tb:hover,.arc-tb:focus-visible{background:#fff;border-color:#fff;outline:none}.arc-tb:active{border-style:inset}' +
    '.arc-tb.on{background:#fff;border-color:#fff;border-style:inset}' +
    '.arc-tb:disabled{opacity:.45;cursor:default}' +
    '.arc-fr{font:bold 13px Georgia,serif;color:var(--yellow);margin-left:6px}' +
    '.arc-tlrow label{font:13px "Times New Roman",Times,serif;color:#fff;display:inline-flex;align-items:center;gap:4px;cursor:pointer}' +
    '.arc-tlrow input[type=range]{width:110px;accent-color:var(--yellow)}' +
    '.arc-tlrow select{font:13px Georgia,serif}' +
    '.arc-labnote{margin:8px 0 0;font-style:italic;color:rgba(255,255,255,.85);min-height:1.2em}';
  document.head.appendChild(css);
  gameBox.classList.add('arc-labjoin-top'); lbBox.classList.add('arc-labjoin-bot');
  var prevTab = window.ARCADE.onTab;
  window.ARCADE.onTab = function (g2) { if (prevTab) prevTab(g2); document.documentElement.classList.toggle('arc-lab-on', g2 === 'lab'); if (g2 !== 'lab') stop(); draw(); };
  document.documentElement.classList.toggle('arc-lab-on', window.ARCADE.tab === 'lab');

  function btn(a, label, title) { return '<button type="button" class="arc-tb" data-a="' + a + '"' + (title ? ' title="' + title + '"' : '') + '>' + label + '</button>'; }
  tools.innerHTML = '<canvas class="arc-film" aria-label="Frames"></canvas>' +
    '<div class="arc-tlrow">' + btn('play', 'Play') + btn('back', '◀', 'The frame before (←)') + btn('fwd', '▶', 'The next frame (→)') + '<span class="arc-fr"></span><span class="sep"></span>' +
      btn('add', '+ Frame', 'A copy of this frame, next: then move things a little') + btn('del', 'Delete frame') +
      '<span class="sep"></span><label><input type="checkbox" data-v="onion" checked> Onion skin</label>' +
      '<label>Speed <select data-v="fps">' + [6, 8, 10, 12, 15, 20, 24, 30].map(function (n) { return '<option value="' + n + '">' + n + ' frames a second</option>'; }).join('') + '</select></label></div>' +
    '<div class="arc-tlrow"><span class="lbl">Tools</span>' + btn('t-pose', 'Pose', 'Drag the yoyo and the strings') + btn('t-path', 'Draw yoyo path', 'Draw where the yoyo goes: frames are made along it') +
      '<label data-v="spacingL">One frame every <input type="range" min="10" max="120" step="5" data-v="spacing"> <span data-v="spacingv"></span></label>' +
      btn('t-string', '+ String') + btn('t-fingers', 'Move fingers', 'Drag a finger point in this frame') + '</div>' +
    '<div class="arc-tlrow" data-v="strrow"></div>' +
    '<div class="arc-tlrow">' + btn('undo', 'Undo', 'Undo (Ctrl+Z)') + btn('new', 'New trick', 'Start again from a breakaway') + '</div>' +
    '<p class="arc-labnote"></p>';
  var film = tools.querySelector('.arc-film'), fr = tools.querySelector('.arc-fr'), playBtn = tools.querySelector('[data-a="play"]'), note = tools.querySelector('.arc-labnote');
  function q(x) { return tools.querySelector(x); }
  var HINT = {
    pose: 'Drag the yoyo, or the strings: grab a string and drop it on a finger to hook it there. Right-click a string’s point to take it away. Shift-drag on the yoyo to pull a string off it.',
    path: 'Draw where the yoyo goes from here (hold the mouse down). New frames are made along it, after this one.',
    string: 'Click where the new string starts (a finger, the yoyo or anywhere), then where it ends.',
    fingers: 'Drag a finger point to move it in this frame. Strings on it go with it.'
  };
  function syncUI() {
    [].forEach.call(tools.querySelectorAll('[data-a^="t-"]'), function (b) { b.classList.toggle('on', b.getAttribute('data-a') === 't-' + tool); });
    q('[data-a="del"]').disabled = trick.frames.length < 2;
    q('[data-a="undo"]').disabled = !undo.length;
    q('[data-v="fps"]').value = String(trick.fps || 12);
    q('[data-v="spacing"]').value = spacing; q('[data-v="spacingv"]').textContent = spacing + ' px';
    q('[data-v="spacingL"]').style.display = tool === 'path' ? '' : 'none';
    var s = selS && findS(F(), selS), row = q('[data-v="strrow"]');
    row.innerHTML = s ? '<span class="lbl">String ' + s.id + '</span>' +
      btn('m-taut', 'Taut', 'Straight between the points it’s stuck to') + btn('m-slack', 'Slack', 'A smooth curve through all its points') +
      btn('front', s.front ? 'In front of the yoyo' : 'Behind the yoyo', 'Click to swap') + btn('sdel', 'Delete string') +
      '<span style="color:rgba(255,255,255,.8)">(this frame and the ones after it)</span>'
      : '<span class="lbl">Strings</span><span style="color:rgba(255,255,255,.8)">Click a string to pick it: taut or slack, in front of the yoyo or behind.</span>';
    if (s) { row.querySelector('[data-a="m-taut"]').classList.toggle('on', s.mode === 'taut'); row.querySelector('[data-a="m-slack"]').classList.toggle('on', s.mode === 'slack'); }
    note.textContent = HINT[tool] || '';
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
  function drawFrame(fr0, ghost) {
    var col = ghost ? ghost : COL.string, wid = ghost ? 2 : 2 * 1.95;
    fr0.strings.forEach(function (s) { if (!s.front) poly(lineOf(fr0, s), col, wid); });
    drawYoyo(fr0.yo, ghost ? 0.28 : 1);
    fr0.strings.forEach(function (s) { if (s.front) poly(lineOf(fr0, s), col, wid); });
  }
  function draw() {
    if (window.ARCADE.tab !== 'lab') return;
    SH.fit(holder);
    var fr0 = F();
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = true;
    g.fillStyle = COL.blue; g.fillRect(0, 0, buf.width, buf.height);
    if (ready(BASE.pic)) { var w = PIC.w * U, h = PIC.h * U; g.drawImage(BASE.pic, (CX - w / 2) * k, (FY - h) * k, w * k, h * k); }
    // the fingers, where they are in this frame
    g.font = 'bold ' + Math.round(14 * k) + 'px Georgia, serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
    Object.keys(FINGERS).forEach(function (n) {
      var p = fingerPos(fr0, n); dot(p, tool === 'fingers' ? 7 : 5, null, COL.yellow);
      var m = VIEW.map(p); g.fillStyle = COL.yellow; g.fillText(n, (m.x + 8) * k, (m.y - 10) * k);
    });
    // the yoyo's way through the frames: faint, a dot a frame
    if (trick.frames.length > 1 && !playing) {
      poly(trick.frames.map(function (x) { return x.yo; }), 'rgba(255,229,41,.3)', 1.5, [4, 4]);
      trick.frames.forEach(function (x, i) { if (i !== cur) dot(x.yo, 2.5, 'rgba(255,229,41,.5)'); });
    }
    if (onion && !playing) {
      if (cur > 0) drawFrame(trick.frames[cur - 1], 'rgba(140,255,140,.4)');
      if (cur < trick.frames.length - 1) drawFrame(trick.frames[cur + 1], 'rgba(255,160,40,.35)');
    }
    drawFrame(fr0);
    // the picked string's points: stuck ones green rings, free ones white
    var s = selS && findS(fr0, selS);
    if (s && !playing) s.pts.forEach(function (p, i) { var hidden = s.mode === 'taut' && !stuck(p) && i > 0 && i < s.pts.length - 1; if (!hidden) dot(ptPos(fr0, p), 5, stuck(p) ? null : '#ffffff', GREEN); });
    if (snapTo) dot(snapTo.pos, 11, null, ORANGE);
    if (newStr) dot(ptPos(fr0, newStr), 7, GREEN);
    if (pathRaw) poly(pathRaw, COL.yellow, 2);
    ctx.imageSmoothingEnabled = false; ctx.drawImage(buf, 0, 0, cv.width, cv.height);
    drawFilm();
  }

  /* ---------- the filmstrip ---------- */
  function drawFilm() {
    var dpr = window.devicePixelRatio || 1, w = Math.round(film.clientWidth * dpr), h = Math.round(film.clientHeight * dpr);
    if (!w || !h) return;
    if (film.width !== w || film.height !== h) { film.width = w; film.height = h; }
    var x = film.getContext('2d'), n = trick.frames.length, cw = Math.min(34 * dpr, (w - 4 * dpr) / n);
    x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = COL.blue; x.fillRect(0, 0, w, h);
    x.font = 'bold ' + (10 * dpr) + 'px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    var every = cw >= 16 * dpr ? 1 : cw >= 4 * dpr ? 5 : 20;
    for (var i = 0; i < n; i++) {
      var xx = 2 * dpr + i * cw;
      x.fillStyle = i === cur ? COL.yellow : 'rgba(255,255,255,.12)'; x.fillRect(xx + 1 * dpr, 3 * dpr, Math.max(1, cw - 2 * dpr), h - 6 * dpr);
      if ((i + 1) % every === 0 || i === 0 || i === cur) { x.fillStyle = i === cur ? COL.blue : 'rgba(255,255,255,.8)'; if (cw >= 10 * dpr || i === cur) x.fillText(String(i + 1), xx + cw / 2, h / 2); }
    }
    fr.textContent = 'Frame ' + (cur + 1) + ' of ' + n;
  }
  function filmAt(e) { var r = film.getBoundingClientRect(), n = trick.frames.length, cw = Math.min(34, (r.width - 4) / n); return Math.max(0, Math.min(n - 1, Math.floor((e.clientX - r.left - 2) / cw))); }
  var filmDrag = false;
  film.addEventListener('mousedown', function (e) { filmDrag = true; stop(); go(filmAt(e)); });
  window.addEventListener('mousemove', function (e) { if (filmDrag) go(filmAt(e)); });
  window.addEventListener('mouseup', function () { filmDrag = false; });
  function go(i) { cur = Math.max(0, Math.min(trick.frames.length - 1, i)); draw(); syncUI(); }

  /* ---------- playing ---------- */
  var timer = null;
  function play() {
    if (cur >= trick.frames.length - 1) cur = 0;
    playing = true; playBtn.textContent = 'Stop'; draw();
    timer = setInterval(function () { if (cur >= trick.frames.length - 1) { stop(); return; } cur++; draw(); }, 1000 / (trick.fps || 12));
  }
  function stop() { if (timer) clearInterval(timer); timer = null; if (playing) { playing = false; playBtn.textContent = 'Play'; draw(); syncUI(); } }

  /* ---------- posing with the mouse ---------- */
  function evPoint(e) { var r = cv.getBoundingClientRect(); return VIEW.inv({ x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }); }
  function near(a, b, r) { return Math.hypot(a.x - b.x, a.y - b.y) < r / U; }
  // what a string point can stick to here: a finger, or the yoyo
  function stickAt(p) {
    var fr0 = F(), best = null, bd = 14 / U;
    Object.keys(FINGERS).forEach(function (n) { var f = fingerPos(fr0, n), d = Math.hypot(f.x - p.x, f.y - p.y); if (d < bd) { bd = d; best = { a: { f: n }, pos: f }; } });
    if (!best && near(fr0.yo, p, 24)) best = { a: { yo: 1 }, pos: fr0.yo };
    return best;
  }
  function newId() { var n = 0; trick.frames.forEach(function (x) { x.strings.forEach(function (s) { var m = /^s(\d+)$/.exec(s.id); if (m) n = Math.max(n, +m[1]); }); }); return 's' + (n + 1); }
  // the string and the place along it under the pointer (where a new point would go in its list)
  function stringAt(p) {
    var fr0 = F(), best = null, bd = 10 / U;
    fr0.strings.forEach(function (s) {
      var idx = shown(s), P = idx.map(function (i) { return ptPos(fr0, s.pts[i]); });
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
    var fr0 = F(), list = fr0.strings.slice().sort(function (a, b) { return (b.id === selS) - (a.id === selS); }), out = null;
    list.some(function (s) {
      return s.pts.some(function (pt, i) {
        if (pt.yo && !shift) return false;
        if (s.mode === 'taut' && !stuck(pt) && i > 0 && i < s.pts.length - 1) return false;
        if (near(ptPos(fr0, pt), p, 10)) { out = { s: s, i: i }; return true; }
        return false;
      });
    });
    return out;
  }
  cv.addEventListener('contextmenu', function (e) { if (window.ARCADE.tab === 'lab') e.preventDefault(); });
  cv.addEventListener('mousedown', function (e) {
    if (window.ARCADE.tab !== 'lab') return;
    stop();
    var p = evPoint(e), fr0 = F();
    if (e.button === 2) {   // (right-click: a string's point goes)
      var hit = pointAt(p, true);
      if (hit && hit.s.pts.length > 2) { selS = hit.s.id; change(function () { findS(F(), hit.s.id).pts.splice(hit.i, 1); }); }
      return;
    }
    if (e.button !== 0) return;
    if (tool === 'string') {
      var st = stickAt(p), a = st ? st.a : { x: Math.round(p.x), y: Math.round(p.y) };
      if (!newStr) { newStr = a; draw(); return; }
      var a0 = newStr, id = newId(); newStr = null;
      change(function () { F().strings.push({ id: id, mode: 'taut', front: false, pts: [a0, a] }); selS = id; });
      return;
    }
    if (tool === 'path') { pathRaw = [{ x: fr0.yo.x, y: fr0.yo.y }, p]; draw(); return; }
    if (tool === 'fingers') {
      var fn = null; Object.keys(FINGERS).forEach(function (n) { if (near(fingerPos(fr0, n), p, 12)) fn = n; });
      if (fn) { undo.push(JSON.stringify([trick, cur])); drag = { kind: 'finger', n: fn }; }
      return;
    }
    // pose: a string's point, the yoyo, or a string (grabbed where it's pressed: a new point there)
    var pt = pointAt(p, e.shiftKey);
    if (pt) {
      undo.push(JSON.stringify([trick, cur])); selS = pt.s.id;
      if (stuck(pt.s.pts[pt.i])) pt.s.pts[pt.i] = { x: Math.round(p.x), y: Math.round(p.y) };   // (pulled off what it was stuck to)
      drag = { kind: 'pt', id: pt.s.id, i: pt.i }; syncUI(); draw(); return;
    }
    if (near(fr0.yo, p, 26)) { undo.push(JSON.stringify([trick, cur])); drag = { kind: 'yo', dx: fr0.yo.x - p.x, dy: fr0.yo.y - p.y }; return; }
    var sa = stringAt(p);
    if (sa) {
      undo.push(JSON.stringify([trick, cur])); selS = sa.s.id;
      sa.s.pts.splice(sa.at, 0, { x: Math.round(p.x), y: Math.round(p.y) });
      drag = { kind: 'pt', id: sa.s.id, i: sa.at }; syncUI(); draw(); return;
    }
    selS = null; syncUI(); draw();
  });
  window.addEventListener('mousemove', function (e) {
    if (window.ARCADE.tab !== 'lab' || (!drag && !pathRaw)) return;
    var p = evPoint(e), fr0 = F();
    if (pathRaw) { var lp = pathRaw[pathRaw.length - 1]; if (Math.hypot(lp.x - p.x, lp.y - p.y) > 4) pathRaw.push(p); draw(); return; }
    if (drag.kind === 'yo') fr0.yo = { x: Math.round(p.x + drag.dx), y: Math.round(p.y + drag.dy) };
    else if (drag.kind === 'finger') { fr0.fingers = fr0.fingers || {}; fr0.fingers[drag.n] = { x: Math.round(p.x), y: Math.round(p.y) }; }
    else if (drag.kind === 'pt') {
      var s = findS(fr0, drag.id); if (!s) return;
      s.pts[drag.i] = { x: Math.round(p.x), y: Math.round(p.y) };
      snapTo = stickAt(p);
    }
    draw();
  });
  window.addEventListener('mouseup', function () {
    if (pathRaw) { var raw = pathRaw; pathRaw = null; pathFrames(raw); return; }
    if (!drag) return;
    var d = drag; drag = null;
    if (d.kind === 'pt') {
      var s = findS(F(), d.id);
      if (s) {
        if (snapTo) s.pts[d.i] = snapTo.a;   // (dropped on a finger or the yoyo: stuck to it)
        else if (s.mode === 'taut' && d.i > 0 && d.i < s.pts.length - 1) s.pts.splice(d.i, 1);   // (taut: let go in the air, it pulls straight)
      }
      snapTo = null;
    }
    save(); draw(); syncUI();
  });
  // the yoyo's path drawn: frames along it, one every so many pixels, after this one
  function pathFrames(raw) {
    var pts = [raw[0]], acc = 0;
    for (var i = 1; i < raw.length; i++) {
      var a = raw[i - 1], b = raw[i], d = Math.hypot(b.x - a.x, b.y - a.y);
      while (d > 0 && acc + d >= spacing) { var u = (spacing - acc) / d; a = { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }; pts.push(a); d = Math.hypot(b.x - a.x, b.y - a.y); acc = 0; }
      acc += d;
    }
    var last = raw[raw.length - 1]; if (Math.hypot(last.x - pts[pts.length - 1].x, last.y - pts[pts.length - 1].y) > spacing * 0.4) pts.push(last);
    if (pts.length < 2) { draw(); return; }
    change(function () {
      var base = F(), made = pts.slice(1).map(function (p) { var c = clone(base); c.yo = { x: Math.round(p.x), y: Math.round(p.y) }; return c; });
      trick.frames.splice.apply(trick.frames, [cur + 1, 0].concat(made)); cur += made.length;
    });
    note.textContent = (pts.length - 1) + ' frames made along the path. Pose the strings in each (← → to step), or draw on from here.';
  }

  /* ---------- buttons and keys ---------- */
  // a string's setting, from this frame on
  function fromHere(fn) { change(function () { for (var i = cur; i < trick.frames.length; i++) { var s = findS(trick.frames[i], selS); if (s) fn(s); } }); }
  tools.addEventListener('click', function (e) {
    var b = e.target.closest('[data-a]'); if (!b) return;
    var a = b.getAttribute('data-a');
    if (a === 'play') { if (playing) stop(); else play(); }
    else if (a === 'back') { stop(); go(cur - 1); } else if (a === 'fwd') { stop(); go(cur + 1); }
    else if (a === 'add') change(function () { trick.frames.splice(cur + 1, 0, clone(F())); cur++; });
    else if (a === 'del') { if (trick.frames.length > 1) change(function () { trick.frames.splice(cur, 1); }); }
    else if (a.indexOf('t-') === 0) { tool = a.slice(2); newStr = null; syncUI(); draw(); }
    else if (a === 'm-taut' || a === 'm-slack') { var m = a.slice(2); fromHere(function (s) { s.mode = m; }); }
    else if (a === 'front') { var f0 = !findS(F(), selS).front; fromHere(function (s) { s.front = f0; }); }
    else if (a === 'sdel') { if (confirm('Delete string ' + selS + ' from this frame on?')) { var id = selS; selS = null; change(function () { for (var i = cur; i < trick.frames.length; i++) trick.frames[i].strings = trick.frames[i].strings.filter(function (s) { return s.id !== id; }); }); } }
    else if (a === 'undo') undoIt();
    else if (a === 'new') { if (confirm('Start a new trick? This one goes (there’s Undo).')) change(function () { trick = blank(); cur = 0; selS = null; }); }
    b.blur();
  });
  tools.addEventListener('change', function (e) {
    var v = e.target.getAttribute('data-v');
    if (v === 'onion') { onion = e.target.checked; draw(); }
    else if (v === 'fps') { var n = +e.target.value; change(function () { trick.fps = n; }); }
  });
  tools.addEventListener('input', function (e) { if (e.target.getAttribute('data-v') === 'spacing') { spacing = +e.target.value; q('[data-v="spacingv"]').textContent = spacing + ' px'; } });
  window.addEventListener('keydown', function (e) {
    if (window.ARCADE.tab !== 'lab' || (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target.type !== 'range' && e.target.type !== 'checkbox')) return;
    if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z')) { e.preventDefault(); undoIt(); return; }
    if (e.key === 'ArrowLeft') { e.preventDefault(); stop(); go(cur - 1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); stop(); go(cur + 1); }
    else if (e.key === ' ') { e.preventDefault(); if (playing) stop(); else play(); }
    else if (e.key === 'Escape') { newStr = null; selS = null; syncUI(); draw(); }
  });
  window.addEventListener('resize', draw);
  if (BASE.pic && !ready(BASE.pic)) BASE.pic.addEventListener('load', draw);
  syncUI();
  setTimeout(draw, 100);
  window.TRICK_LAB = { trick: function () { return trick; }, setTrick: function (x) { change(function () { trick = x; cur = 0; selS = null; }); }, cur: function () { return cur; }, go: function (i) { stop(); go(i); }, view: VIEW, lineOf: lineOf };
})();
