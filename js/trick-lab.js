/* The Trick Laboratory (zip.html, its TRICK LABORATORY tab): players animate their own tricks and submit them to the
   Trick Library. STOP MOTION (the user, 2026-12-20), with the user's changes of 2026-12-21:
   - My tricks: up to 10 named tricks in this browser (open, new, rename, duplicate, delete), each autosaved; export a
     trick as a file (the backup: browser storage goes if the browser's data is cleared) and import one.
   - Every trick is 12 posed frames a second, smoothed on playback (js/trick-player.js blends between the frames).
   - The yoyo: drag it in any frame, or draw its path: the path is kept (its own speed, easing in and out) and makes
     its own frames; change its speed or redraw it and only its frames are made again.
   - The strings: stop motion, each a line of points; a point dropped on a finger, a point of the maker's or one of
     the yoyo's five points sticks to it (and grabs off it like any other). TAUT or SLACK. Added on a frame: on every
     frame after it. Clear strings: none from this frame on.
   - Move points: the fingers and the maker's own FIXED points P1, P2… (never on a string); a move carries on to later
     frames until the point's next move (ghosted on the frames before). + Riding point: a point riding a string.
   - Frames: delete any (a path's frame: the yoyo skips that moment), or several picked on the filmstrip. Nothing
     deleted asks first: Undo brings it back. (Parts were taken out, 2026-12-21: a trick saved with them opens plain.)
   - Onion skin, Show path, a filmstrip, undo and redo.
   The trick's format is in js/trick-player.js. */
(function () {
  'use strict';
  var LIFE = window.DRQlife;   // (js/life.js: whatever this starts through it stops when the page is left)
  var cv = document.querySelector('canvas.arc-lab'), tools = document.querySelector('.arc-labtools'), SH = window.ARCADE_SHOW, TP = window.TRICK_PLAYER;
  if (!cv || !tools || !SH || !SH.chars || !TP || !window.ARCADE || document.documentElement.classList.contains('m')) return;
  var W = 1045, H = 640, PIX = SH.PIX, COL = SH.COL, BASE = SH.chars.zip, FPS = TP.FPS;
  // the character as big as the box allows, feet at its foot
  var PIC = { w: 896, h: 1200, s: 4 / 15 }, ZL = 1.95, CX = W / 2, FY = 636, U = PIC.s * ZL;
  var VIEW = {
    map: function (p) { return { x: CX + (p.x - PIC.w / 2) * U, y: FY - (PIC.h - p.y) * U }; },
    inv: function (q) { return { x: (q.x - CX) / U + PIC.w / 2, y: PIC.h - (FY - q.y) / U }; }
  };
  var FINGERS = TP.FINGERS, GREEN = 'rgb(140, 255, 140)', ORANGE = 'rgb(255, 160, 40)', RED = 'rgb(255, 90, 70)';
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function rnd(p) { return { x: Math.round(p.x), y: Math.round(p.y) }; }

  /* ---------- My tricks (this browser) ---------- */
  var IDX = 'trickLabIndex', MAX = 10;
  function tkey(id) { return 'trickLab:' + id; }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function blank() {   // a breakaway: the yoyo up to the left on one string from his knot
    return { v: 4, char: 'zip', blocks: [{ type: 'pose', frame: { yo: { x: -215, y: 185 }, points: {}, strings: [{ id: 's1', mode: 'taut', front: false, pts: [{ f: 'K' }, { yo: 1 }] }] } }] };
  }
  function readTrick(id) {
    var raw = lsGet(tkey(id)), t = null; try { t = JSON.parse(raw || 'null'); } catch (e) {}
    if (t && t.v && t.v !== 4) lsSet(tkey(id) + ':backup-v' + t.v, raw);   // (an older trick: kept as it was)
    t = unpart(TP.convert(t));
    if (hasFreehand(t) && !lsGet(tkey(id) + ':backup-freehand')) lsSet(tkey(id) + ':backup-freehand', JSON.stringify(t));   // (paths drawn freehand: kept as they were, once)
    return t || blank();
  }
  var index = (function () {
    var ix = null; try { ix = JSON.parse(lsGet(IDX) || 'null'); } catch (e) {}
    if (ix && ix.list && ix.list.length) return ix;
    // the single draft from before becomes the first entry (and stays as it was, as a backup)
    var old = lsGet('trickLabStop'), t = null; try { t = JSON.parse(old || 'null'); } catch (e) {}
    if (old) lsSet('trickLabStopBackup', old);
    ix = { v: 1, cur: 't1', list: [{ id: 't1', name: 'Untitled trick', updated: Date.now() }] };
    lsSet(tkey('t1'), JSON.stringify(TP.convert(t) || blank())); lsSet(IDX, JSON.stringify(ix));
    return ix;
  })();
  function entry(id) { for (var i = 0; i < index.list.length; i++) if (index.list[i].id === id) return index.list[i]; return null; }
  var curId = entry(index.cur) ? index.cur : index.list[0].id;
  var trick = readTrick(curId), storageNote = '';
  function save() {
    var ok = lsSet(tkey(curId), JSON.stringify(trick)), en = entry(curId);
    if (en) en.updated = Date.now(); index.cur = curId; lsSet(IDX, JSON.stringify(index));
    storageNote = ok ? '' : 'This browser’s storage is full, so the latest changes aren’t saved. Use Export trick data to keep a copy, or delete a trick.';
  }
  function uniqueName(base) { var n = base, i = 2; while (index.list.some(function (x) { return x.name === n; })) n = base + ' ' + (i++); return n; }
  function newEntryId() { return 't' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36); }

  /* ---------- the open trick ---------- */
  curves(trick.blocks);
  var flat = TP.flatten(trick), cur = 0, playing = false, tool = 'pose', onion = true, undo = [], redo = [];
  var selS = null, selPt = null, selPoint = null, drag = null, newStr = null, placing = null, hoverP = null, redrawing = null, pathSpeed = 1.5, snapTo = null, snapRide = null;
  var range = null, rangeFrom = null, noteOverride = '', showPath = true, showPts = true, splitting = false, speedEdit = null, speedTmp = 1, hoverYo = null;
  function E() { return flat[cur]; }
  function locked(e) { return !!(e && e.part && e.part.lock); }
  function lockNote(e) { noteOverride = 'This frame is in the locked part “' + e.part.name + '”. Unlock it to change it.'; syncUI(); }
  function guard() { if (locked(E())) { lockNote(E()); return true; } return false; }
  function snap() { return JSON.stringify([trick, cur]); }
  function reflat() { curves(trick.blocks); flat = TP.flatten(trick); cur = Math.max(0, Math.min(flat.length - 1, cur)); }
  /* ---------- yoyo paths: a smooth curve through points the maker clicks (the user, 2026-12-24) ----------
     A path keeps ctrl: [[dx, dy] ...] (its points, from where it starts; the first is its start) and pts: the curve through
     them, every few pixels, which is what the player times and plays. A path drawn freehand before (pts only) gets just
     enough points to keep its shape the first time it's opened. */
  function P2(a) { return { x: a[0], y: a[1] }; }
  // a centripetal Catmull-Rom curve through the points (no loops or overshoot where points are unevenly spaced), its
  // ends running straight on
  function curveThrough(C) {
    var L = []; C.forEach(function (p) { var q = L[L.length - 1]; if (!q || Math.hypot(p.x - q.x, p.y - q.y) > 0.5) L.push(p); });
    if (L.length < 2) return L.length ? [L[0], L[0]] : [];
    var out = [{ x: L[0].x, y: L[0].y }], n = L.length;
    for (var i = 0; i < n - 1; i++) {
      var p1 = L[i], p2 = L[i + 1], p0 = i ? L[i - 1] : { x: 2 * p1.x - p2.x, y: 2 * p1.y - p2.y }, p3 = i + 2 < n ? L[i + 2] : { x: 2 * p2.x - p1.x, y: 2 * p2.y - p1.y };
      var t0 = 0, t1 = t0 + Math.max(1e-3, Math.sqrt(Math.hypot(p1.x - p0.x, p1.y - p0.y))), t2 = t1 + Math.max(1e-3, Math.sqrt(Math.hypot(p2.x - p1.x, p2.y - p1.y))), t3 = t2 + Math.max(1e-3, Math.sqrt(Math.hypot(p3.x - p2.x, p3.y - p2.y)));
      var steps = Math.max(2, Math.ceil(Math.hypot(p2.x - p1.x, p2.y - p1.y) / 4));
      for (var k2 = 1; k2 <= steps; k2++) {
        var t = t1 + (t2 - t1) * k2 / steps;
        var mix = function (a, b, ta, tb) { var w = (t - ta) / (tb - ta); return { x: a.x + (b.x - a.x) * w, y: a.y + (b.y - a.y) * w }; };
        var A1 = mix(p0, p1, t0, t1), A2 = mix(p1, p2, t1, t2), A3 = mix(p2, p3, t2, t3), B1 = mix(A1, A2, t0, t2), B2 = mix(A2, A3, t1, t3);
        out.push(mix(B1, B2, t1, t2));
      }
    }
    return out;
  }
  function curvePts(ctrl) { return curveThrough(ctrl.map(P2)).map(function (p) { return [Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10]; }); }
  function distToLine(p, L) {
    var bd = 1e9;
    for (var j = 0; j < L.length - 1; j++) {
      var A = L[j], B = L[j + 1], l2 = (B.x - A.x) * (B.x - A.x) + (B.y - A.y) * (B.y - A.y), u = l2 ? Math.max(0, Math.min(1, ((p.x - A.x) * (B.x - A.x) + (p.y - A.y) * (B.y - A.y)) / l2)) : 0;
      var d = Math.hypot(A.x + (B.x - A.x) * u - p.x, A.y + (B.y - A.y) * u - p.y); if (d < bd) bd = d;
    }
    return bd;
  }
  // few points whose curve stays within FIT_TOL picture pixels of a freehand line (under one of the Lab's own pixels on
  // screen, so the hand's wobble isn't kept as points)
  var FIT_TOL = 8;
  function fitCtrl(pts) {
    var L = (pts || []).map(P2); if (L.length < 2) return [[0, 0], [0, 0]];
    function rdp(a, b, out) {
      var A = L[a], B = L[b], best = -1, bd = 40;
      for (var i = a + 1; i < b; i++) { var d = distToLine(L[i], [A, B]); if (d > bd) { bd = d; best = i; } }
      if (best < 0) return; rdp(a, best, out); out.push(best); rdp(best, b, out);
    }
    var keep = [0]; rdp(0, L.length - 1, keep); keep.push(L.length - 1);
    for (var round = 0; round < 200; round++) {
      var cu = curveThrough(keep.map(function (i) { return L[i]; })), worst = -1, wd = FIT_TOL;
      for (var i = 1; i < L.length - 1; i++) { var d = distToLine(L[i], cu); if (d > wd) { wd = d; worst = i; } }
      if (worst < 0 || keep.indexOf(worst) >= 0) break;
      keep.push(worst); keep.sort(function (a, b) { return a - b; });
    }
    var o = L[0];
    return keep.map(function (i) { return [Math.round(L[i].x - o.x), Math.round(L[i].y - o.y)]; });
  }
  function setCurve(b, ctrl) { b.ctrl = ctrl; b.pts = curvePts(ctrl); }
  function curves(list) { (list || []).forEach(function (b) { if (b.type === 'part') curves(b.blocks); else if (b.type === 'path' && !b.ctrl) toCurve(b); }); }
  // a freehand path made a curve: its frames kept as they are. (Frames the maker deleted from it stay deleted: where its
  // timing changes length, each frame keeps its place along it instead of the path's frames being made again)
  function toCurve(b) {
    var n0 = b.n; setCurve(b, fitCtrl(b.pts));
    var N = TP.timing(b.pts, b.speed, b).length;
    if (n0 != null && b.frames && b.frames.length < n0 && N !== n0) { b.frames.forEach(function (f) { if (f.i != null) f.i = Math.round(f.i * (N - 1) / Math.max(1, n0 - 1)); }); b.n = N; }
  }
  function hasFreehand(t) { return !!(t && (t.blocks || []).some(function (b) { return b.type === 'path' && !b.ctrl; })); }
  // every edit is kept with a short plain name (shown under Undo and Redo)
  function change(fn, name) { undo.push({ s: snap(), n: name || 'Change' }); if (undo.length > 100) undo.shift(); redo = []; fn(); reflat(); save(); draw(); syncUI(); }
  function restore(s) { var u = JSON.parse(s); trick = u[0]; cur = u[1]; drag = null; selPt = null; reflat(); save(); draw(); syncUI(); }
  var flashU = '', flashR = '', flashT = 0;
  function flashCap(u, r) { flashU = u; flashR = r; clearTimeout(flashT); flashT = LIFE.after(function () { flashU = flashR = ''; syncUI(); }, 2500); }
  function undoIt() { if (!undo.length) return; var x = undo.pop(); redo.push({ s: snap(), n: x.n }); flashCap('Undid: ' + x.n, ''); restore(x.s); }
  function redoIt() { if (!redo.length) return; var x = redo.pop(); undo.push({ s: snap(), n: x.n }); flashCap('', 'Redid: ' + x.n); restore(x.s); }
  function beginEdit(name) { undo.push({ s: snap(), n: name || 'Change' }); if (undo.length > 100) undo.shift(); redo = []; }   // (before a drag)
  function nameEdit(name) { if (undo.length) undo[undo.length - 1].n = name; }   // (a drag's name, once it's known)
  // this frame and every frame after it, each once (a linked repeat's frames come round again), skipping locked parts
  function laterFrames(fn) { var seen = []; for (var i = cur; i < flat.length; i++) { var e = flat[i]; if (locked(e) || seen.indexOf(e.f) >= 0) continue; seen.push(e.f); if (fn(e, i) === false) return; } }
  function openTrick(id) {
    stop(); save();
    curId = id; index.cur = id; trick = readTrick(id); undo = []; redo = []; cur = 0;
    selS = selPt = selPoint = null; range = rangeFrom = null; tool = 'pose'; redrawing = null; newStr = null; noteOverride = '';
    reflat(); save(); draw(); syncUI();
  }
  function addEntry(name, t) {
    if (index.list.length >= MAX || !t) { noteOverride = 'My tricks is full (' + MAX + '). Delete one first (Export trick data keeps a copy).'; syncUI(); return false; }
    var id = newEntryId(); index.list.push({ id: id, name: uniqueName(name), updated: Date.now() });
    if (!lsSet(tkey(id), JSON.stringify(t))) { index.list.pop(); noteOverride = 'This browser’s storage is full. Delete or export a trick first.'; syncUI(); return false; }
    openTrick(id); return true;
  }

  /* ---------- strings ---------- */
  function findS(f, id) { for (var i = 0; i < f.strings.length; i++) if (f.strings[i].id === id) return f.strings[i]; return null; }
  // a string's free points as places, to change it; then kept relative again
  function decode(e, s) { var pos = TP.resolve(e, s); s.pts = s.pts.map(function (p, i) { return TP.stuck(p) ? p : rnd(pos[i]); }); }
  function encodeAll(e, s) { var w = TP.world(e); s.pts = s.pts.map(function (p, i) { return TP.stuck(p) ? p : w.encode(s, i, { x: p.x, y: p.y }); }); }
  function fromHere(fn, name) { if (guard()) return; change(function () { laterFrames(function (e) { var s = findS(e.f, selS); if (s) fn(s, e); }); }, name); }

  /* ---------- looks ---------- */
  var gameBox = cv.closest('.entry'), lbBox = tools.closest('.entry');
  var css = document.createElement('style');
  css.textContent =
    'html.arc-lab-on .arc-labjoin-top{margin-bottom:0}' +
    'html.arc-lab-on .arc-labjoin-bot{border-top:0;margin-top:0}' +
    '.arc-labtools{padding:8px 12px 10px;color:#fff;font:13px "Times New Roman",Times,serif}' +
    '.arc-labtools canvas.arc-film{display:block;width:100%!important;height:40px!important;max-height:40px;cursor:pointer}' +
    '.arc-tlrow{display:flex;align-items:center;gap:4px;margin-top:5px;flex-wrap:wrap}' +
    '.arc-tlrow:first-child{margin-top:0}' +
    '.arc-tlrow .lbl{font:bold 11px Georgia,serif;color:var(--yellow);margin-right:2px}' +
    '.arc-tlrow .sep{width:6px}' +
    '.arc-tlrow .soft{color:rgba(255,255,255,.8)}' +
    '.arc-tlrow .warn{color:rgb(255,140,120);font-weight:bold}' +
    '.arc-tb{font:bold 11px Georgia,serif;color:var(--blue);background:var(--yellow);border:2px outset var(--yellow);padding:1px 6px;cursor:pointer;border-radius:0;min-width:24px;line-height:1.3}' +
    '.arc-tb:hover,.arc-tb:focus-visible{background:#fff;border-color:#fff;outline:none}.arc-tb:active{border-style:inset}' +
    '.arc-tb.on{background:#fff;border-color:#fff;border-style:inset}' +
    '.arc-tb:disabled{opacity:.45;cursor:default}' +
    '.arc-labtools .arc-subline{flex-basis:100%;display:flex;align-items:center;gap:6px;margin:2px 0;font:12px "Times New Roman",Times,serif;color:#fff}' +
    '.arc-subline .k{width:100px;flex:none}.arc-labtools .arc-subbtns{gap:4px;margin:6px 0 4px}' +
    '.arc-labtools input.arc-req::placeholder{color:rgb(255,90,70);opacity:1;font-style:italic}' +
    '.arc-subarr{font-size:11px;margin-left:3px;vertical-align:0}' +
    '.arc-fr{font:bold 12px Georgia,serif;color:var(--yellow);margin-left:4px}' +
    '.arc-tlrow label{font:12px "Times New Roman",Times,serif;color:#fff;display:inline-flex;align-items:center;gap:3px;cursor:pointer}' +
    '.arc-tlrow input[type=range]{width:100px;accent-color:var(--yellow)}' +
    '.arc-labtools input[type=text],.arc-labtools input[type=number]{font:15px "Times New Roman",Times,serif;color:#fff;caret-color:#fff;background:transparent;border:0;border-bottom:2px solid #fff;border-radius:0;padding:2px 2px 1px;outline:0;width:170px}' +
    '.arc-labtools input[type=number]{width:44px}' +
    '.arc-labtools input[type=text]:focus,.arc-labtools input[type=number]:focus{border-bottom-color:var(--yellow)}' +
    '.arc-askrow{padding:4px 0 2px}.arc-askrow .q{color:#fff}' +
    '.arc-ucol{display:inline-flex;flex-direction:column;align-items:flex-start;gap:1px;margin-right:8px}' +
    '.arc-ucap{font:11px "Times New Roman",Times,serif;color:rgb(140,200,255);min-height:13px;max-width:240px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.arc-tlrow select{font:bold 13px Georgia,serif;color:var(--blue);background:#fff;border:2px solid var(--yellow);max-width:230px}' +
    '.arc-labtip{margin:4px 0 0;font:13px Georgia,serif;color:var(--yellow)}' +
    '.arc-labnote{margin:2px 0 4px;font-style:italic;font-size:12px;color:rgba(255,255,255,.85);min-height:1.2em}';
  document.head.appendChild(LIFE.mine(css));
  gameBox.classList.add('arc-labjoin-top'); lbBox.classList.add('arc-labjoin-bot');
  var prevTab = window.ARCADE.onTab;
  window.ARCADE.onTab = function (g2) { if (prevTab) prevTab(g2); document.documentElement.classList.toggle('arc-lab-on', g2 === 'lab'); if (g2 !== 'lab') stop(); draw(); };
  document.documentElement.classList.toggle('arc-lab-on', window.ARCADE.tab === 'lab');

  // every button's tooltip: what it does and how, in two or three short lines, its key last (the user, 2026-12-21)
  var TIP = {
    play: 'Plays the trick smoothly from this frame. Press again to stop.\nSpace',
    back: 'Goes to the frame before.\n←',
    fwd: 'Goes to the next frame.\n→',
    add: 'Adds a copy of this frame right after it. Change the copy a little to make the next step of the animation.\nN',
    del: 'Deletes this frame. To delete several (the button then says Delete frames), pick them on the filmstrip first: drag across them, or click one and Shift-click another. Undo brings them back.\nDelete (with frames picked)',
    onion: 'Shows the frame before in green and the frame after in orange, faintly. Also shows where each point moves next.\nO',
    showpath: 'Shows the yo-yo’s path as a dotted line, with a dot for each frame.',
    showpts: 'Shows the six finger points and their names while you edit.',
    nextspeed: 'How fast the yo-yo travels along the next path you draw. New paths start at ×1.50.',
    ssplit: 'Splits the picked string in two at one of its tied points, on this frame and the frames after it. Press Split string, then click the point. Each new string can then go in front of the yo-yo or behind it on its own.',
    scopy: 'Copies every string on this frame onto the next frame, replacing all the strings there: each string’s shape, its points, what each end is tied to, taut or slack, and in front or behind. Only the next frame changes. Undo brings its old strings back.',
    sclear: 'Removes every string from this frame and all the frames after it. Undo brings them back.',
    pspeed: 'Changes how fast the yo-yo travels along this path. Move the slider, then press Apply.',
    papply: 'Uses the new speed. The path’s frames are made again, and its poses are spread to fit.',
    pcancel: 'Keeps the speed as it was.',
    't-pose': 'Drag the yo-yo to move it. Drag a string to bend it. Drag a string’s point onto a finger or a green yo-yo point to tie it there. To remove a point, click it and press Delete, or right-click it.\nP',
    't-path': 'Hold the mouse down and draw where the yo-yo goes. When you let go, it becomes a smooth curve with points you can drag to reshape it, and the path makes the frames for you. Drag the path to add a point, or right-click a point to remove it. Drawing from a frame replaces any path that comes after it.\nD',
    't-string': 'Click where a new string starts, then where it ends. Click on a finger, a point or a green yo-yo point to tie that end to it. The string appears on this frame and every frame after it.\nS',
    't-ride': 'Click on a string to add a point that rides along it. The point moves with the string on every frame after this one, and other strings can be tied to it. Drag it along the string to move it, or far away to unhook it. To remove it, click it and press Delete, or right-click it.\nR',
    't-points': 'Drag a finger point to move it. Click empty space to add a point that stays where you put it. A moved point stays there on later frames until you move it again. To remove one of your points, click it and press Delete, or right-click it.\nM',
    'm-taut': 'Makes the picked string pull straight between the points it’s tied to, on this frame and the frames after it.\nT',
    'm-slack': 'Makes the picked string hang in a smooth curve, on this frame and the frames after it. Drag the string to add bend points and shape it.\nL',
    front: 'Puts the picked string in front of the yo-yo or behind it, on this frame and the frames after it.\nF',
    sdel: 'Deletes the picked string from this frame on. Undo brings it back.\nDelete',
    ptdel: 'Deletes the picked point from this frame on. Strings tied to it stay where they are.\nDelete',
    redraw: 'Draw this path again from its start. Only this path’s frames are made again.\nEsc cancels',
    pdel: 'Deletes this path and its frames. Undo brings it back.',
    undo: 'Undoes the last change. The change is named under the button.\nCtrl+Z',
    redo: 'Redoes the change you just undid. It’s named under the button.\nCtrl+Shift+Z or Ctrl+Y',
    tnew: 'Starts a new trick. Your other tricks stay in the list. You can keep up to 10.',
    tren: 'Renames this trick.',
    tdup: 'Makes a copy of this trick.',
    tdel: 'Deletes this trick from this browser for good. Use Export trick data first if you want to keep a copy.',
    texp: 'Saves this trick as a file on your computer. Your tricks are kept in this browser, and clearing its data deletes them, so export to keep a backup.',
    timp: 'Opens a trick file and adds it to your tricks.',
    tvid: 'Makes a vertical phone video of this trick, played once on the site blue with the yo-yo you have picked, and downloads it as an MP4 you can send to your phone and post on Instagram. It’s cropped as narrow as the trick allows.',
    sendback: 'Replaces the approved Trick Library trick this came from with your edited version. Its name, inventor and animation credit stay the same. Only you see this.',
    submit: 'Sends this trick to be reviewed for the Trick Library, with who invented it and your username as the animator.',
    ssend: 'Sends the trick for review.', scancel: 'Closes the form without sending.',
    inv: 'The person who invented the trick. This is often not the person who animated it.',
    uname: 'Your username. It’s shown as the animation credit.'
  };
  function btn(a, label, title) { var t = TIP[a] || title; return '<button type="button" class="arc-tb" data-a="' + a + '"' + (t ? ' title="' + esc(t) + '"' : '') + '>' + label + '</button>'; }
  function speedLabel(v) { return '×' + (+v).toFixed(2); }
  tools.innerHTML =
    '<canvas class="arc-film" aria-label="Frames"></canvas>' +
    '<div class="arc-tlrow">' + btn('play', 'Play', 'Play / Stop (Space)') + btn('back', '◀', 'The frame before (←)') + btn('fwd', '▶', 'The next frame (→)') + '<span class="arc-fr"></span><span class="sep"></span>' +
      btn('add', '+ Frame', 'A copy of this frame, next: then move things a little') + btn('del', 'Delete frame', 'Delete this posed frame') +
      '<span class="sep"></span><label title="' + esc(TIP.onion) + '"><input type="checkbox" data-v="onion" checked> Onion skin</label>' +
      '<label title="' + esc(TIP.showpath) + '"><input type="checkbox" data-v="showpath" checked> Show path</label>' +
      '<label title="' + esc(TIP.showpts) + '"><input type="checkbox" data-v="showpts" checked> Show points</label>' +
      '<span class="soft">12 frames per second, smoothed to 60 on playback.</span></div>' +
    '<div class="arc-tlrow"><span class="lbl">Tools</span>' + btn('t-pose', 'Pose') + btn('t-path', 'Draw yoyo path') + btn('t-string', '+ String') + btn('t-ride', '+ Riding point') + btn('t-points', 'Move points') + '</div>' +
    '<p class="arc-labtip">Tip: hover over any button to see what it does.</p>' +
    '<div class="arc-tlrow" data-v="speedL"><label title="' + esc(TIP.nextspeed) + '">Path speed <input type="range" min="0.25" max="3" step="0.05" data-v="pspeed"> <span data-v="pspeedv"></span></label></div>' +
    '<div class="arc-tlrow" data-v="pathrow"></div>' +
    '<div class="arc-tlrow" data-v="strrow"></div>' +
    '<div class="arc-tlrow" data-v="ptrow"></div>' +
    '<div class="arc-tlrow"><span class="arc-ucol">' + btn('undo', 'Undo') + '<span class="arc-ucap" data-v="ucap"></span></span><span class="arc-ucol">' + btn('redo', 'Redo') + '<span class="arc-ucap" data-v="rcap"></span></span></div>' +
    '<p class="arc-labnote"></p>' +   // (the user, 2026-12-22: the help text right under Undo, Redo and their captions)
    '<div class="arc-tlrow"><span class="lbl">My tricks</span><select data-v="mytricks" aria-label="My tricks"></select>' +
      btn('tnew', 'New') + btn('tren', 'Rename') + btn('tdup', 'Duplicate') + btn('tdel', 'Delete') + btn('texp', 'Export trick data') + btn('timp', 'Import trick data') + btn('tvid', 'Export vertical video') +
      '<input type="file" accept=".json,application/json" data-v="impfile" hidden>' + btn('submit', 'Submit to Trick Library <span class="arc-subarr" aria-hidden="true">▾</span>') + btn('sendback', 'Send back to Trick Library') + '</div>' +
    '<div class="arc-tlrow" data-v="subform" style="display:none"></div>' +
    '<div class="arc-tlrow" data-v="subs" style="display:none"></div>';
  var film = tools.querySelector('.arc-film'), fr = tools.querySelector('.arc-fr'), playBtn = tools.querySelector('[data-a="play"]'), note = tools.querySelector('.arc-labnote'), impFile = tools.querySelector('[data-v="impfile"]');
  function q(x) { return tools.querySelector(x); }
  var HINT = {
    pose: 'Drag the yo-yo to move it. Drag a string to bend it, or drag a string’s point onto a finger or a green yo-yo point to tie it there. Click a point and press Delete (or right-click it) to remove it.',
    path: 'Hold the mouse down and draw where the yo-yo goes from here. When you let go it becomes a smooth curve: drag its points to reshape it, drag the path to add a point, right-click a point to remove it. Drawing from a frame replaces any path after it.',
    string: 'Click where the new string starts, then where it ends. Click on a finger, a point or a green yo-yo point to tie that end to it.',
    points: 'Drag a finger point to move it. Click empty space to add a point that stays where you put it. Click a point and press Delete (or right-click it) to remove it.',
    ride: 'Click on a string to add a point that rides along it. Drag it along the string to move it, or far away to unhook it. Other strings can be tied to it.'
  };

  function syncUI() {
    // My tricks
    var sel = q('[data-v="mytricks"]');
    sel.innerHTML = index.list.map(function (x) { return '<option value="' + x.id + '"' + (x.id === curId ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('');
    [].forEach.call(tools.querySelectorAll('[data-a^="t-"]'), function (b) { b.classList.toggle('on', b.getAttribute('data-a') === 't-' + tool); });
    var e = E(), inPath = !!e.path, lk = locked(e);
    var pkd = picked(), delB = q('[data-a="del"]');
    delB.disabled = flat.length < 2; delB.textContent = pkd && pkd.b > pkd.a ? 'Delete frames' : 'Delete frame';   // (more than one picked: plural, the user 2026-12-22)
    q('[data-a="add"]').disabled = lk;
    q('[data-a="sendback"]').style.display = trick.lib && adminKey() ? '' : 'none';
    q('[data-a="submit"]').style.display = trick.lib ? 'none' : '';
    var sb = q('[data-a="ssend"]'); if (sb) sb.textContent = wasSent() ? 'Resend' : 'Send';
    q('[data-a="undo"]').disabled = !undo.length; q('[data-a="redo"]').disabled = !redo.length;
    q('[data-v="ucap"]').textContent = flashU || (undo.length ? undo[undo.length - 1].n : '');
    q('[data-v="rcap"]').textContent = flashR || (redo.length ? redo[redo.length - 1].n : '');
    q('[data-v="pspeed"]').value = pathSpeed; q('[data-v="pspeedv"]').textContent = speedLabel(pathSpeed);
    q('[data-v="speedL"]').style.display = tool === 'path' && !redrawing ? '' : 'none';
    q('[data-a="t-path"]').textContent = flat.some(function (x) { return !!x.path; }) ? 'Continue yoyo path' : 'Draw yoyo path';
    // the path this frame is on
    var parow = q('[data-v="pathrow"]');
    parow.innerHTML = inPath ? '<span class="lbl">Path ' + e.path.id + '</span><span class="soft">frame ' + (e.k + 1) + ' of ' + e.path.frames.length + ', speed ' + speedLabel(e.path.speed || 1) + '</span>' +
      (speedEdit === e.path ? '<label>Speed <input type="range" min="0.25" max="3" step="0.05" data-v="thisspeed" value="' + speedTmp + '"> <span data-v="thisspeedv">' + speedLabel(speedTmp) + '</span></label>' + btn('papply', 'Apply') + btn('pcancel', 'Cancel')
        : btn('pspeed', 'Edit path speed')) +
      btn('redraw', redrawing ? 'Draw it now…' : 'Redraw path', 'Draw this path again: only its frames are made again') + btn('pdel', 'Delete path') : '';
    if (speedEdit && speedEdit !== e.path) speedEdit = null;
    parow.style.display = inPath ? '' : 'none';
    // the picked string
    var s = selS && findS(e.f, selS), row = q('[data-v="strrow"]');
    row.innerHTML = s ? '<span class="lbl">String ' + s.id + '</span>' +
      btn('m-taut', 'Taut', 'Straight between the points it’s stuck to') + btn('m-slack', 'Slack', 'A smooth curve through all its points') +
      btn('front', s.front ? 'In front of the yoyo' : 'Behind the yoyo', 'Click to swap') + btn('ssplit', splitting ? 'Click a tied point…' : 'Split string') + btn('sdel', 'Delete string', 'Delete this string from this frame on (Delete)') +
      '<span class="soft">(this frame and the ones after it)</span>'
      : '<span class="lbl">Strings</span><span class="soft">Click a string to pick it: taut or slack, in front of the yoyo or behind.</span>';
    row.innerHTML += btn('scopy', 'Copy strings to next frame') + btn('sclear', 'Clear strings');
    row.querySelector('[data-a="scopy"]').disabled = cur >= flat.length - 1;
    if (s) { row.querySelector('[data-a="m-taut"]').classList.toggle('on', s.mode === 'taut'); row.querySelector('[data-a="m-slack"]').classList.toggle('on', s.mode === 'slack'); }
    // the picked point
    var prw = q('[data-v="ptrow"]'), pv = selPoint && (e.f.points || {})[selPoint];
    if ((tool === 'points' || tool === 'ride') && selPoint && (pv || FINGERS[selPoint])) {
      prw.innerHTML = '<span class="lbl">Point ' + selPoint + '</span>' + (pv && pv.ride ? '<span class="soft">riding string ' + pv.ride.s + ', ' + Math.round(pv.ride.at * 100) + '% of the way along</span>' : FINGERS[selPoint] ? '' : '<span class="soft">a fixed point</span>') +
        (FINGERS[selPoint] ? '<span class="soft">a finger: drag it to move it</span>' : btn('ptdel', 'Delete point', 'Delete this point from this frame on (Delete)'));
      prw.style.display = '';
    } else prw.style.display = 'none';
    note.textContent = storageNote || noteOverride || (redrawing ? 'Draw path ' + redrawing.id + ' again, from where it starts (hold the mouse down). Esc to leave it as it is.' : HINT[tool] || '');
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
  function label(p, text, color) { var m = VIEW.map(p); g.fillStyle = color; g.fillText(text, (m.x + 8) * k, (m.y - 10) * k); }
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
  // the next frame where a point is moved again (for its ghost)
  function nextMove(id) { for (var j = cur + 1; j < flat.length; j++) { var v = (flat[j].f.points || {})[id]; if (v && v.key) return j; } return -1; }
  var playT = 0;
  function draw() {
    if (window.ARCADE.tab !== 'lab') return;
    SH.fit(holder);
    var yim = yoyoPic(); TP.setYoShape(TP.measureYo(yim, yim === red));   // (the yoyo's points by the picked yoyo's own size)
    var e = E(), sc = playing ? TP.sceneAt(flat, playT) : TP.sceneOf(e, drag && drag.kind === 'pt' ? { id: drag.id, i: drag.i } : null);
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = true;
    g.fillStyle = COL.blue; g.fillRect(0, 0, buf.width, buf.height);
    if (ready(BASE.pic)) { var w = PIC.w * U, h = PIC.h * U; g.drawImage(BASE.pic, (CX - w / 2) * k, (FY - h) * k, w * k, h * k); }
    g.font = 'bold ' + Math.round(14 * k) + 'px Georgia, serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
    if (!playing) {
      // the yoyo's way through the frames (faint, a dot a frame); the path this frame is on, brighter
      if (showPath && flat.length > 1) { poly(flat.map(function (x) { return x.yo; }), 'rgba(255,229,41,.3)', 1.5, [4, 4]); flat.forEach(function (x, i) { if (i !== cur) dot(x.yo, 2.5, 'rgba(255,229,41,.5)'); }); }
      if (showPath && e.path) poly([e.start].concat(flat.filter(function (x) { return x.path === e.path && x.start === e.start; }).map(function (x) { return x.yo; })), 'rgba(255,229,41,.8)', 2);
      if (onion) {
        if (cur > 0) drawScene(TP.sceneOf(flat[cur - 1]), 'rgba(140,255,140,.4)');
        if (cur < flat.length - 1) drawScene(TP.sceneOf(flat[cur + 1]), 'rgba(255,160,40,.35)');
        // where each point goes next (its next move), ghosted
        Object.keys(sc.points).forEach(function (id) {
          var j = nextMove(id); if (j < 0) return;
          var to = TP.world(flat[j]).pt(id), now = sc.points[id];
          if (to && Math.hypot(to.x - now.x, to.y - now.y) > 3) { poly([now, to], 'rgba(255,160,40,.45)', 1.5, [3, 4]); dot(to, 6, null, 'rgba(255,160,40,.75)'); }
        });
      }
    }
    drawScene(sc);
    // the points: fingers yellow, the maker's own white (filled when riding a string), the picked one orange
    Object.keys(sc.points).forEach(function (id) {
      var p = sc.points[id], fing = !!FINGERS[id], pk = (tool === 'points' || tool === 'ride') && selPoint === id && !playing, col = pk ? ORANGE : fing ? COL.yellow : '#ffffff';
      if (fing && (playing || !showPts)) return;   // (the fingers: only while editing, and with Show points on)
      dot(p, tool === 'points' ? 7 : 5, p.ride ? col : null, col); label(p, id, col);
    });
    if (!playing) {
      sc.yoPts.forEach(function (q2) { dot(q2, 3.5, 'rgb(40, 255, 90)', 'rgba(0, 0, 0, .6)'); });   // (the yoyo's five points: bright green, a dark rim)
      if (hoverYo && !drag) dot(hoverYo, 11, null, ORANGE);   // (a string end on a yoyo point, about to be grabbed)
      // the picked string's points: stuck ones green rings, free ones white, the picked point orange
      var s = selS && findS(e.f, selS);
      if (s) {
        var pos = TP.resolve(e, s), vis = TP.shownIdx(s, drag && drag.kind === 'pt' && drag.id === s.id ? drag.i : -1);
        vis.forEach(function (i) { var pk = selPt && selPt.id === s.id && selPt.i === i; dot(pos[i], pk ? 7 : 5, pk ? ORANGE : TP.stuck(s.pts[i]) ? null : '#ffffff', pk ? '#ffffff' : GREEN); });
      }
      if (snapTo) dot(snapTo.pos, 11, null, ORANGE);
      if (snapRide) dot(snapRide.pos, 11, null, ORANGE);
      if (newStr) dot(newStr.pos, 7, GREEN);
      if (tool === 'path') {
        if (placing) {   // (being drawn: the line as the mouse goes)
          poly([placing.start].concat(placing.pts), COL.yellow, 2);
          dot(placing.start, 5, GREEN, 'rgba(0,0,0,.6)');
        } else {
          var ep = editPath();   // (the path here: its curve and its points, to drag)
          if (ep) { poly(ep.line, 'rgba(255,229,41,.9)', 2); ep.pts.forEach(function (q2, j) { if (j) dot(q2, drag && drag.kind === 'ctrl' && drag.i === j ? 8 : 6, drag && drag.kind === 'ctrl' && drag.i === j ? ORANGE : '#ffffff', COL.yellow); else dot(q2, 4, GREEN, 'rgba(0,0,0,.6)'); }); }
        }
      }
    }
    // a brand-new, empty trick (its one starting frame): a suggestion near the top, in the game's own lettering. (Not
    // 'no path yet': a trick from the first stop-motion version keeps its drawn paths as plain frames, with no path in it)
    if (!playing && flat.length === 1) {
      // (the user, 2026-12-22) a title above it, in bold red, showing and hiding with it
      g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      g.font = 'bold ' + Math.round(30 * k) + 'px Georgia, serif'; g.fillStyle = 'rgb(242, 32, 15)';
      g.fillText('Trick Animation Lab', W / 2 * k, 42 * k);
      g.font = 'bold ' + Math.round(22 * k) + 'px Georgia, serif'; g.fillStyle = COL.yellow;
      g.fillText('Suggestion: start by drawing the yo-yo’s path.', W / 2 * k, 74 * k);
    }
    if (won) { g.globalAlpha = 0.65; g.fillStyle = COL.blue; g.fillRect(0, 0, buf.width, buf.height); g.globalAlpha = 1; g.setTransform(k, 0, 0, k, 0, 0); window.ZIP_YOYO.drawUnlock(won.n, (performance.now() - won.at) / 1000, g); g.setTransform(1, 0, 0, 1, 0, 0); }
    ctx.imageSmoothingEnabled = false; ctx.drawImage(buf, 0, 0, cv.width, cv.height);
    drawFilm();
  }

  // (the user, 2026-12-25) a trick submitted wins the Project yoyo the moment Send is pressed, whatever the server says
  // after (no approval, no waiting), and the first time also for someone who already had it (from ZIP's old 6x): ZIP's own announcement over the Lab's picture,
  // and it's in the YQYQ collection, as any other unlock (the panel isn't opened: the user)
  var won = null;
  function winYoyo(n) {
    var Z = window.ZIP_YOYO;
    var shown = false; try { shown = localStorage.getItem('labWon-' + n) === '1'; } catch (e) {}
    if (!Z || !Z.unlock || !Z.unlock(n, false, !shown)) return;
    try { localStorage.setItem('labWon-' + n, '1'); } catch (e) {}
    won = { n: n, at: performance.now() };
    var r = cv.getBoundingClientRect();
    if (r.top < 0 || r.top + r.height * 0.5 > window.innerHeight) cv.scrollIntoView({ block: 'start', behavior: 'smooth' });
    (function step() {
      if (performance.now() - won.at < 3200) { draw(); LIFE.frame(step); return; }
      won = null; draw();
    })();
  }

  /* ---------- the filmstrip: frames, a drawn path's underlined, parts as labelled bands above ---------- */
  var BAND = 0;
  function drawFilm() {
    var dpr = window.devicePixelRatio || 1, w = Math.round(film.clientWidth * dpr), h = Math.round(film.clientHeight * dpr);
    if (!w || !h) return;
    if (film.width !== w || film.height !== h) { film.width = w; film.height = h; }
    var x = film.getContext('2d'), n = flat.length, cw = Math.min(34 * dpr, (w - 4 * dpr) / n), at = playing ? Math.min(n - 1, Math.floor(playT * FPS)) : cur, top = (BAND + 2) * dpr;
    x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = COL.blue; x.fillRect(0, 0, w, h);
    x.textBaseline = 'middle';
    // the frames
    x.textAlign = 'center';
    var every = cw >= 16 * dpr ? 1 : cw >= 4 * dpr ? 5 : 20, pk = picked(), ra = pk ? pk.a : -1, rb = pk ? pk.b : -1;
    for (var i = 0; i < n; i++) {
      var xx = 2 * dpr + i * cw;
      x.fillStyle = i === at ? COL.yellow : (i >= ra && i <= rb) ? 'rgba(255,229,41,.45)' : 'rgba(255,255,255,.12)'; x.fillRect(xx + 1 * dpr, top, Math.max(1, cw - 2 * dpr), h - top - 7 * dpr);
      if (flat[i].path) { x.fillStyle = 'rgba(255,229,41,.75)'; x.fillRect(xx, h - 5 * dpr, cw, 3 * dpr); }
      if ((i + 1) % every === 0 || i === 0 || i === at) { x.fillStyle = i === at ? COL.blue : 'rgba(255,255,255,.8)'; if (cw >= 10 * dpr || i === at) x.fillText(String(i + 1), xx + cw / 2, top + (h - top - 7 * dpr) / 2); }
    }
    fr.textContent = pk && pk.b > pk.a && !playing ? 'Frames ' + (pk.a + 1) + '–' + (pk.b + 1) + ' picked, of ' + n : 'Frame ' + (at + 1) + ' of ' + n;
  }
  function filmAt(e) { var r = film.getBoundingClientRect(), n = flat.length, cw = Math.min(34, (r.width - 4) / n); return { i: Math.max(0, Math.min(n - 1, Math.floor((e.clientX - r.left - 2) / cw))), band: e.clientY - r.top < BAND + 1 }; }
  var filmDrag = false;
  film.addEventListener('mousedown', function (ev) {
    stop(); noteOverride = '';
    var h = filmAt(ev);
    if (ev.shiftKey) { if (rangeFrom == null) rangeFrom = cur; range = { a: rangeFrom, b: h.i }; go(h.i, true); return; }
    range = null; rangeFrom = h.i; filmDrag = { from: h.i }; go(h.i);
  });
  // dragging across it picks the run from where it was pressed (either way); a plain click only goes to the frame
  LIFE.on(window, 'mousemove', function (ev) { if (!filmDrag) return; var i = filmAt(ev).i; if (i !== filmDrag.from || range) range = { a: filmDrag.from, b: i }; go(i, true); });
  LIFE.on(window, 'mouseup', function () { filmDrag = null; });
  function go(i, keepRange) { var c = Math.max(0, Math.min(flat.length - 1, i)); if (c !== cur) { selPt = null; noteOverride = ''; } if (!keepRange) range = null; cur = c; draw(); syncUI(); }

  /* ---------- playing: smooth, at the screen's rate ---------- */
  var last = 0;
  function play() { if (cur >= flat.length - 1) cur = 0; playT = cur / FPS; playing = true; playBtn.textContent = 'Stop'; last = 0; LIFE.frame(tick); }
  function tick(ts) {
    if (!playing) return;
    var dt = last ? Math.min(0.1, (ts - last) / 1000) : 0; last = ts;
    playT += dt;
    if (playT >= TP.duration(flat)) { playT = TP.duration(flat); stop(); return; }
    draw(); LIFE.frame(tick);
  }
  function stop() { if (!playing) return; playing = false; playBtn.textContent = 'Play'; cur = Math.max(0, Math.min(flat.length - 1, Math.round(playT * FPS))); draw(); syncUI(); }

  /* ---------- posing with the mouse ---------- */
  function evPoint(e) { var r = cv.getBoundingClientRect(); return VIEW.inv({ x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }); }
  function near(a, b, r) { return Math.hypot(a.x - b.x, a.y - b.y) < r / U; }
  // on the yoyo: anywhere inside its picture's own outline (measured up, right and down from its middle), right up to
  // its edge and a few pixels past it
  function onYoyo(p, yo) {
    var im = yoyoPic(), sh = TP.measureYo(im, im === red) || { up: 83, right: 77, down: 80 }, dx = p.x - yo.x, dy = p.y - yo.y;
    var rx = sh.right + 4 / U, ry = (dy < 0 ? sh.up : sh.down) + 4 / U;
    return (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) <= 1;
  }
  // what a string point can stick to here: a finger, a point of the maker's, the yoyo's second point or its middle
  function stickAt(p) {
    var e = E(), w = TP.world(e), best = null, bd = 14 / U;
    TP.pointIds(e.f).forEach(function (id) { var q2 = w.pt(id); if (!q2) return; var d = Math.hypot(q2.x - p.x, q2.y - p.y); if (d < bd) { bd = d; best = { a: FINGERS[id] ? { f: id } : { p: id }, pos: q2 }; } });
    if (best) return best;
    // the yoyo's five points: the nearest one close by; else its middle
    var yb = null, yd = 12 / U; [1, 2, 3, 4, 5].forEach(function (n) { var q2 = w.yoPt(n), d = Math.hypot(q2.x - p.x, q2.y - p.y); if (d < yd) { yd = d; yb = { a: { yo: n }, pos: q2 }; } });
    if (yb) return yb;
    if (near(e.yo, p, 24)) return { a: { yo: 1 }, pos: e.yo };
    return null;
  }
  function allFrames(fn) { TP.framesOf(trick.blocks, fn); }
  function splitAt(i) {
    var s0 = findS(E().f, selS); if (!s0) return;
    var anchor = JSON.stringify(s0.pts[i]), n = 0, name = s0.pts[i].f || s0.pts[i].p || 'yoyo point ' + s0.pts[i].yo, from = s0.id;
    allFrames(function (f) { (f.strings || []).forEach(function (x) { var m = /^s(\d+)$/.exec(x.id); if (m) n = Math.max(n, +m[1]); }); });
    var a = 's' + (n + 1), b = 's' + (n + 2);
    change(function () {
      laterFrames(function (x) {
        var k = -1, s = null; (x.f.strings || []).forEach(function (y, j) { if (y.id === from) { k = j; s = y; } });
        if (!s) return;
        var at = -1; for (var j = 1; j < s.pts.length - 1; j++) if (JSON.stringify(s.pts[j]) === anchor) { at = j; break; }
        if (at < 0) return;   // (not tied there on this frame: left whole)
        var h0 = { id: a, mode: s.mode, front: !!s.front, split: { from: from, half: 0 }, pts: s.pts.slice(0, at + 1) }, h1 = { id: b, mode: s.mode, front: !!s.front, split: { from: from, half: 1 }, pts: s.pts.slice(at) };
        x.f.strings.splice(k, 1, h0, h1);
      });
      selS = a; selPt = null;
    }, 'Split string ' + from + ' at ' + name);
    noteOverride = 'String ' + from + ' is now ' + a + ' and ' + b + ', split at ' + name + ' from this frame on. Each can go in front of the yo-yo or behind it.'; syncUI();
  }
  function newId() { var n = 0; allFrames(function (f) { (f.strings || []).forEach(function (s) { var m = /^s(\d+)$/.exec(s.id); if (m) n = Math.max(n, +m[1]); }); }); return 's' + (n + 1); }
  function newPointId() { var n = 0; allFrames(function (f) { Object.keys(f.points || {}).forEach(function (id) { var m = /^P(\d+)$/.exec(id); if (m) n = Math.max(n, +m[1]); }); }); return 'P' + (n + 1); }
  function maxIn(re, list) { var n = 0; function walk(bs) { bs.forEach(function (b) { var m = re.exec(b.id || ''); if (m) n = Math.max(n, +m[1]); if (b.blocks) walk(b.blocks); }); } walk(list); return n; }
  var pidN = 0;
  function newPid() { pidN = Math.max(pidN, maxIn(/^p(\d+)$/, trick.blocks)) + 1; return 'p' + pidN; }
  // the string and the place along it under the pointer (where a new point would go in its list)
  function stringAt(p) {
    var e = E(), best = null, bd = 10 / U;
    e.f.strings.forEach(function (s) {
      var pos = TP.resolve(e, s), idx = TP.shownIdx(s, -1), P2 = idx.map(function (i) { return pos[i]; });
      for (var j = 0; j < P2.length - 1; j++) {
        var A = P2[j], B = P2[j + 1], l2 = (B.x - A.x) * (B.x - A.x) + (B.y - A.y) * (B.y - A.y), u = l2 ? Math.max(0, Math.min(1, ((p.x - A.x) * (B.x - A.x) + (p.y - A.y) * (B.y - A.y)) / l2)) : 0;
        var d = Math.hypot(A.x + (B.x - A.x) * u - p.x, A.y + (B.y - A.y) * u - p.y);
        if (d < bd) { bd = d; best = { s: s, at: idx[j + 1] }; }
      }
    });
    return best;
  }
  // a string's point under the pointer (the picked string's first); one on a yoyo point only right on it (elsewhere on
  // the yoyo, the yoyo itself is grabbed)
  function pointAt(p) {
    var e = E(), list = e.f.strings.slice().sort(function (a, b) { return (b.id === selS) - (a.id === selS); }), out = null;
    list.some(function (s) {
      var pos = TP.resolve(e, s), vis = TP.shownIdx(s, -1);
      return vis.some(function (i) { if (near(pos[i], p, s.pts[i].yo ? 8 : 10)) { out = { s: s, i: i }; return true; } return false; });
    });
    return out;
  }
  // the yoyo point under the pointer with a string end on it (for the ring as the mouse goes over it)
  function yoGrab(p) { var hit = pointAt(p); return hit && hit.s.pts[hit.i].yo ? TP.world(E()).yoPt(hit.s.pts[hit.i].yo) : null; }
  function removePoint(id, i) {
    var s = findS(E().f, id); if (!s || s.pts.length <= 2) return false;
    change(function () { var s2 = findS(E().f, id); decode(E(), s2); s2.pts.splice(i, 1); encodeAll(E(), s2); selPt = null; }, 'Remove a point from string ' + id);
    return true;
  }
  // a point (finger or the maker's) under the pointer
  function pointHit(p) { var e = E(), w = TP.world(e), hit = null, bd = 12 / U; TP.pointIds(e.f).forEach(function (id) { var q2 = w.pt(id); if (q2) { var d = Math.hypot(q2.x - p.x, q2.y - p.y); if (d < bd) { bd = d; hit = id; } } }); return hit; }
  // does string sid hang on point pid (through its ends, or points riding other strings)? (a point can't ride it then)
  function hangsOn(f, sid, pid, seen) {
    seen = seen || []; if (seen.indexOf(sid) >= 0) return false; seen.push(sid);
    var s = findS(f, sid); if (!s) return false;
    return s.pts.some(function (a) { if (!a.p) return false; if (a.p === pid) return true; var v = (f.points || {})[a.p]; return !!(v && v.ride && hangsOn(f, v.ride.s, pid, seen)); });
  }
  // the string nearest p, for point pid to ride. (A string hanging on pid moves with it as it's dragged, so it isn't a
  // place to drop it, unless it's well away from the point there: then it's a loop, and refused at the drop)
  function stringNear(p, r, pid) {
    var e = E(), w = TP.world(e), best = null;
    e.f.strings.forEach(function (s) {
      var n = TP.nearestOn(w.line(s.id), p); if (!n || n.d >= r / U) return;
      if (pid && hangsOn(e.f, s.id, pid) && Math.hypot(n.pos.x - p.x, n.pos.y - p.y) < 1 && near(n.pos, w.pt(pid) || p, 20)) return;
      if (pid && hangsOn(e.f, s.id, pid)) { var L = w.line(s.id), ends = [L[0], L[L.length - 1]]; if (ends.some(function (q2) { return near(q2, p, 20); })) return; }
      if (!best || n.d < best.d) best = { s: s.id, at: n.at, pos: n.pos, d: n.d };
    });
    return best;
  }
  // a point moved: on this frame and the later ones, until a frame where it's moved again
  function applyPoint(id, val) {
    var first = true;
    laterFrames(function (x) {
      var pts = x.f.points = x.f.points || {}, v0 = pts[id];
      if (!first && ((v0 && v0.key) || (!v0 && !FINGERS[id]))) return false;
      var v = clone(val); delete v.key; if (first) v.key = true; pts[id] = v; first = false;
    });
  }
  function deletePoint(id) {
    if (FINGERS[id]) { noteOverride = 'Fingers stay: drag one to move it.'; syncUI(); return; }
    if (guard()) return;
    change(function () {
      laterFrames(function (x) {
        var pts = x.f.points || {}; if (!pts[id]) return;
        var where = TP.world(x).pt(id) || x.yo;
        (x.f.strings || []).forEach(function (s) { decode(x, s); s.pts = s.pts.map(function (a) { return a.p === id ? rnd(where) : a; }); });   // (strings on it: left where they were)
        delete pts[id];
        (x.f.strings || []).forEach(function (s) { encodeAll(x, s); });
      });
      selPoint = null;
    }, 'Delete point ' + id);
  }
  cv.addEventListener('contextmenu', function (e) { if (window.ARCADE.tab === 'lab') e.preventDefault(); });
  cv.addEventListener('mousedown', function (ev) {
    if (window.ARCADE.tab !== 'lab') return;
    stop(); noteOverride = '';
    var p = evPoint(ev), e = E();
    if (ev.button !== 0 && ev.button !== 2) return;
    if (locked(e)) { lockNote(e); return; }
    if (splitting && ev.button === 0) {
      splitting = false;
      var ss = findS(e.f, selS), spos = ss ? TP.resolve(e, ss) : [], si = -1;
      if (ss) for (var j3 = 1; j3 < ss.pts.length - 1; j3++) if (TP.stuck(ss.pts[j3]) && near(spos[j3], p, 12)) si = j3;
      if (si < 0) { noteOverride = 'That isn’t one of the string’s tied points. Press Split string and click a point it’s tied to, between its ends.'; syncUI(); return; }
      splitAt(si); return;
    }
    if (ev.button === 2 && tool === 'path') {
      if (placing) return;
      var ep2 = editPath(), hj = -1; if (ep2) ep2.pts.forEach(function (q2, j) { if (j && near(q2, p, 10)) hj = j; });
      if (hj > 0) {
        if (ep2.b.ctrl.length <= 2) { noteOverride = 'A path needs at least one point after its start. Delete path removes it.'; syncUI(); return; }
        var b2 = ep2.b; change(function () { b2.ctrl.splice(hj, 1); setCurve(b2, b2.ctrl); }, 'Remove a point from path ' + b2.id);
      }
      return;
    }
    if (ev.button === 2) {
      var own = pointHit(p); if (own && !FINGERS[own]) { deletePoint(own); return; }
      var hit = pointAt(p); if (hit) { selS = hit.s.id; removePoint(hit.s.id, hit.i); } return;
    }
    if (tool === 'string') {
      var st = stickAt(p), a = st ? { a: st.a, pos: st.pos } : { a: rnd(p), pos: rnd(p) };
      if (!newStr) { newStr = a; draw(); return; }
      var a0 = newStr.a, id = newId(); newStr = null;
      // on this frame and every frame after it (its ends stuck where they're stuck: one on the yoyo follows the yoyo)
      change(function () { laterFrames(function (x) { var s = { id: id, mode: 'taut', front: false, pts: [clone(a0), clone(a.a)] }; x.f.strings.push(s); encodeAll(x, s); }); selS = id; }, 'Add string ' + id);
      return;
    }
    if (tool === 'path') {
      var ep = !redrawing && editPath();
      if (ep) {
        var hi = -1; ep.pts.forEach(function (q2, j) { if (j && near(q2, p, 10) && (hi < 0 || Math.hypot(q2.x - p.x, q2.y - p.y) < Math.hypot(ep.pts[hi].x - p.x, ep.pts[hi].y - p.y))) hi = j; });
        var orig = clone(ep.b.frames || []), n0 = ep.b.n;
        if (hi > 0) { beginEdit('Reshape path ' + ep.b.id); drag = { kind: 'ctrl', b: ep.b, i: hi, start: ep.start, orig: orig, n0: n0, moved: false }; draw(); return; }
        if (distToLine(p, ep.line) < 8 / U) {   // (pressed on the curve itself: a new point there, dragged)
          var at = insertAt(ep, p); beginEdit('Reshape path ' + ep.b.id);
          ep.b.ctrl.splice(at, 0, [Math.round(p.x - ep.start.x), Math.round(p.y - ep.start.y)]);
          drag = { kind: 'ctrl', b: ep.b, i: at, start: ep.start, orig: orig, n0: n0, moved: false, made: true }; draw(); return;
        }
      }
      placing = { start: rnd(redrawing ? redrawing.start : e.yo), pts: [rnd(p)] }; syncUI(); draw(); return;   // (held down: drawn freehand until let go)
    }
    if (tool === 'ride') {
      var mine = pointHit(p);
      if (mine && !FINGERS[mine]) { beginEdit('Move point ' + mine); selPoint = mine; var vr = (e.f.points || {})[mine]; drag = { kind: 'point', id: mine, moved: false, rideS: vr && vr.ride ? vr.ride.s : null }; syncUI(); draw(); return; }
      var on = stringNear(p, 12);
      if (!on) { noteOverride = 'Click on a string: the riding point goes there.'; syncUI(); return; }
      var rp = newPointId();
      change(function () { var first = true; laterFrames(function (x) { x.f.points = x.f.points || {}; var v = { ride: { s: on.s, at: Math.round(on.at * 1000) / 1000 }, x: Math.round(on.pos.x), y: Math.round(on.pos.y) }; if (first) { v.key = true; first = false; } x.f.points[rp] = v; }); selPoint = rp; }, 'Add riding point ' + rp);
      noteOverride = 'Point ' + rp + ' rides string ' + on.s + ' from this frame on. Strings can stick to it; with Move points, drag it along the string, or well away to detach it.'; syncUI(); return;
    }
    if (tool === 'points') {
      var ph = pointHit(p);
      if (ph) {
        beginEdit((FINGERS[ph] ? 'Move finger ' : 'Move point ') + ph); selPoint = ph; var v0 = (e.f.points || {})[ph];
        drag = { kind: 'point', id: ph, moved: false, rideS: v0 && v0.ride ? v0.ride.s : null }; syncUI(); draw(); return;
      }
      var np = newPointId();   // (empty space: a new point, on this frame and every one after it)
      change(function () { var first = true; laterFrames(function (x) { x.f.points = x.f.points || {}; var v = rnd(p); if (first) { v.key = true; first = false; } x.f.points[np] = v; }); selPoint = np; }, 'Add point ' + np);
      return;
    }
    // pose: a string's point (dragged off what it's stuck to once it moves), the yoyo, or a string (grabbed where it's
    // pressed: a new point there)
    var pt = pointAt(p);
    if (pt) { beginEdit('Move a point of string ' + pt.s.id); selS = pt.s.id; selPt = { id: pt.s.id, i: pt.i }; decode(e, pt.s); drag = { kind: 'pt', id: pt.s.id, i: pt.i, moved: false }; syncUI(); draw(); return; }
    if (onYoyo(p, e.yo)) { beginEdit('Move the yoyo'); drag = { kind: 'yo', dx: e.yo.x - p.x, dy: e.yo.y - p.y }; return; }
    var sa = stringAt(p);
    if (sa) { beginEdit('Bend string ' + sa.s.id); selS = sa.s.id; decode(e, sa.s); sa.s.pts.splice(sa.at, 0, rnd(p)); selPt = { id: sa.s.id, i: sa.at }; drag = { kind: 'pt', id: sa.s.id, i: sa.at, made: true }; syncUI(); draw(); return; }
    selS = null; selPt = null; syncUI(); draw();
  });
  cv.addEventListener('mousemove', function (ev) {
    if (window.ARCADE.tab !== 'lab' || drag || playing) return;
    var hy = tool === 'pose' ? yoGrab(evPoint(ev)) : null;
    if (!!hy !== !!hoverYo || (hy && hoverYo && (hy.x !== hoverYo.x || hy.y !== hoverYo.y))) { hoverYo = hy; draw(); }
  });
  cv.addEventListener('mouseleave', function () { if (hoverYo) { hoverYo = null; draw(); } });
  LIFE.on(window, 'mousemove', function (ev) {
    if (window.ARCADE.tab !== 'lab') return;
    if (placing) { var lp = placing.pts[placing.pts.length - 1], pm = evPoint(ev); if (Math.hypot(lp.x - pm.x, lp.y - pm.y) > 4) { placing.pts.push(rnd(pm)); draw(); } return; }
    if (!drag) return;
    var p = evPoint(ev), e = E();
    if (drag.kind === 'ctrl') {   // (a path's point dragged: its curve and its frames made again as it goes, from the frames it had)
      var b = drag.b; b.ctrl[drag.i] = [Math.round(p.x - drag.start.x), Math.round(p.y - drag.start.y)]; b.pts = curvePts(b.ctrl);
      b.frames = clone(drag.orig); b.n = drag.n0; drag.moved = true; reflat(); draw(); return;
    }
    if (drag.kind === 'yo') {
      var to = { x: Math.round(p.x + drag.dx), y: Math.round(p.y + drag.dy) };
      if (e.path) { var n0 = e.f.nudge || { x: 0, y: 0 }; e.f.nudge = { x: n0.x + to.x - e.yo.x, y: n0.y + to.y - e.yo.y }; }   // (a path's frame: nudged off its path)
      else e.f.yo = to;
      reflat();
    } else if (drag.kind === 'point') {
      var pts = e.f.points = e.f.points || {}; drag.moved = true; snapRide = null;
      if (drag.rideS && !FINGERS[drag.id]) {   // (riding: along its string, or off it if dragged well away)
        var own = TP.nearestOn(TP.world(e).line(drag.rideS), p);
        if (own && own.d < 24 / U) { pts[drag.id] = { ride: { s: drag.rideS, at: Math.round(own.at * 1000) / 1000 }, x: Math.round(own.pos.x), y: Math.round(own.pos.y) }; draw(); return; }
      }
      pts[drag.id] = rnd(p);
    } else if (drag.kind === 'pt') {
      var s = findS(e.f, drag.id); if (!s) return;
      s.pts[drag.i] = rnd(p); drag.moved = true; snapTo = stickAt(p);
    }
    draw();
  });
  LIFE.on(window, 'mouseup', function () {
    if (placing) { finishPath(); return; }
    if (!drag) return;
    var d = drag, e = E(); drag = null;
    if (d.kind === 'ctrl') { if (!d.moved && !d.made) undo.pop(); else if (d.made) nameEdit('Add a point to path ' + d.b.id); save(); draw(); syncUI(); return; }
    if (d.kind === 'pt') {
      var s = findS(e.f, d.id);
      if (s) {
        if (snapTo) { s.pts[d.i] = snapTo.a; nameEdit('Stick string ' + s.id + ' to ' + (snapTo.a.f || snapTo.a.p || 'yoyo point ' + snapTo.a.yo)); }   // (dropped on a finger, a point or the yoyo: stuck to it)
        else if (s.mode === 'taut' && d.i > 0 && d.i < s.pts.length - 1 && (d.moved || d.made) && !TP.stuck(s.pts[d.i])) { s.pts.splice(d.i, 1); selPt = null; }   // (taut: let go in the air, it pulls straight)
        encodeAll(e, s);
      }
      snapTo = null;
      if (!d.moved && !d.made) undo.pop();   // (just a click: the point picked, nothing changed)
    } else if (d.kind === 'point') {
      if (!d.moved) { undo.pop(); syncUI(); draw(); return; }
      var v = clone((e.f.points || {})[d.id] || rnd(e.yo));
      applyPoint(d.id, v); reflat();
    }
    save(); draw(); syncUI();
  });
  // a path drawn: kept as its own block, its frames made from it (or, redrawn, only its frames made again)
  // the path drawn (the user, 2026-12-24: freehand again): let go, it becomes a smooth curve through as few points as
  // keep its shape (fitCtrl), points to drag afterwards
  function finishPath() {
    var pl = placing; placing = null; hoverP = null;
    if (!pl || pl.pts.length < 2) { syncUI(); draw(); return; }
    var raw = [pl.start].concat(pl.pts), o = raw[0], ctrl = fitCtrl(raw.map(function (q2) { return [q2.x - o.x, q2.y - o.y]; }));
    pathDone(ctrl.map(function (c) { return { x: o.x + c[0], y: o.y + c[1] }; }));
  }
  // the path the maker can reshape here: this frame's, or (on a posed frame) the one drawn from it. Its points in place
  function editPath() {
    var e = E(); if (!e) return null;
    var b = e.path, st = e.start;
    if (!b) { var nx = e.list[e.li + 1]; if (nx && nx.type === 'path') { b = nx; st = e.yo; } }
    if (!b || !b.ctrl) return null;
    var pts = b.ctrl.map(function (c) { return { x: st.x + c[0], y: st.y + c[1] }; });
    return { b: b, start: st, pts: pts, line: b.pts.map(function (c) { return { x: st.x + c[0], y: st.y + c[1] }; }) };
  }
  // where a point pressed on a path's curve goes among its points (by how far along the curve it is)
  function insertAt(ep, p) {
    var L = ep.line, best = 0, bd = 1e9, c = [0];
    for (var j = 1; j < L.length; j++) c.push(c[j - 1] + Math.hypot(L[j].x - L[j - 1].x, L[j].y - L[j - 1].y));
    for (var j2 = 0; j2 < L.length; j2++) { var d = Math.hypot(L[j2].x - p.x, L[j2].y - p.y); if (d < bd) { bd = d; best = j2; } }
    var want = c[best], at = 1;
    ep.pts.forEach(function (q2, i) { if (!i) return; var bi = 0, bdd = 1e9; for (var j3 = 0; j3 < L.length; j3++) { var d3 = Math.hypot(L[j3].x - q2.x, L[j3].y - q2.y); if (d3 < bdd) { bdd = d3; bi = j3; } } if (c[bi] < want) at = i + 1; });
    return at;
  }
  function pathDone(raw) {
    if (raw.length < 2) { draw(); return; }
    var o = raw[0], ctrl = raw.map(function (p) { return [Math.round(p.x - o.x), Math.round(p.y - o.y)]; }), rel = curvePts(ctrl);
    if (redrawing) { var b0 = redrawing.block; redrawing = null; change(function () { setCurve(b0, ctrl); TP.remap(b0, TP.timing(b0.pts, b0.speed, b0).length); }, 'Redraw path ' + b0.id); return; }
    var e = E(), base = clone(e.f); delete base.yo; delete base.nudge; delete base.u;
    Object.keys(base.points || {}).forEach(function (id) { delete base.points[id].key; });
    var n = TP.timing(rel, pathSpeed).length;
    // drawn from the middle of a path: that path ends here, and the new one replaces the rest of it (the user,
    // 2026-12-21); the poses on the rest go onto the new path's frames, spread by how far along they were
    if (e.path && e.k < e.path.frames.length - 1) {
      var A = e.path, k = e.k, AL = A.pts.map(function (p) { return { x: p[0], y: p[1] }; }), here = TP.nearestOn(AL, TP.timing(A.pts, A.speed, A)[e.f.i != null ? e.f.i : k]);
      var keep = A.frames.slice(0, k + 1), rest = A.frames.slice(k + 1);
      var nb = { type: 'path', id: newPid(), ctrl: ctrl, pts: rel, speed: pathSpeed, frames: rest.map(function (f, j) { var c = clone(f); c.u = (j + 1) / rest.length; delete c.nudge; return c; }) };
      TP.remap(nb, n, base);
      change(function () {
        A.pts = cutAt(A.pts, here ? here.at : 1); A.ctrl = fitCtrl(A.pts); A.pts = curvePts(A.ctrl);
        A.frames = keep.map(function (f, j) { f.u = (j + 1) / keep.length; return f; }); TP.remap(A, TP.timing(A.pts, A.speed, A).length);
        e.list.splice(e.li + 1, 0, nb);
      }, 'Draw path ' + nb.id + ' (the rest of ' + A.id + ' replaced)');
      return landOn(nb, 'Path ' + A.id + ' now ends here, and path ' + nb.id + ' replaces the rest of it (Undo brings it back)');
    }
    // a path right after this frame: the new one replaces it (its poses spread over the new frames, as for a speed change)
    var next = e.list[e.li + 1];
    if (next && next.type === 'path') {
      change(function () { setCurve(next, ctrl); next.speed = pathSpeed; TP.remap(next, n); }, 'Replace path ' + next.id);
      return landOn(next, 'Path ' + next.id + ' replaced, its poses carried onto the new frames (Undo brings the old one back)');
    }
    var blk = { type: 'path', id: newPid(), ctrl: ctrl, pts: rel, speed: pathSpeed, frames: [] };
    TP.remap(blk, n, base);
    change(function () { e.list.splice(e.li + 1, 0, blk); }, 'Draw path ' + blk.id);
    landOn(blk, 'Path ' + blk.id);
  }
  // after drawing: still on the frame it was drawn from (the user, 2026-12-24), saying what happened
  function landOn(b, what) {
    noteOverride = what + ': ' + b.frames.length + ' frames, after this one. Drag its points to reshape it, press → to step through them and pose the strings, or change its speed below.';
    draw(); syncUI();
  }
  // a path's points up to `frac` of the way along it (the cut ending at that very place)
  function cutAt(pts, frac) {
    var c = [0], i; for (i = 1; i < pts.length; i++) c.push(c[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    var want = c[c.length - 1] * Math.max(0, Math.min(1, frac)), out = [pts[0]];
    for (i = 1; i < pts.length; i++) {
      if (c[i] < want) { out.push(pts[i]); continue; }
      var d = c[i] - c[i - 1], u = d ? (want - c[i - 1]) / d : 0;
      out.push([Math.round(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * u), Math.round(pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * u)]); break;
    }
    return out.length < 2 ? [pts[0], pts[0]] : out;
  }
  // a path's speed changed: its frames made again; stay at the same point along it
  function setPathSpeed(b, v) {
    var u = E().path === b ? E().f.u : null;
    change(function () { b.speed = v; TP.remap(b, TP.timing(b.pts, v, b).length); }, 'Path ' + b.id + ' speed ' + speedLabel(v));
    if (u != null) { var best = cur, bd = 9; flat.forEach(function (x, i) { if (x.path === b && Math.abs(x.f.u - u) < bd) { bd = Math.abs(x.f.u - u); best = i; } }); cur = best; draw(); syncUI(); }
  }

  // the frames picked on the filmstrip (dragged across, or a click then a Shift-click)
  function picked() { return range ? { a: Math.min(range.a, range.b), b: Math.max(range.a, range.b) } : null; }
  // frames deleted (a path's: that moment goes, the yoyo skipping to the next one's place; the rest of the path stays)
  function deleteFrames(a, b) {
    // every frame picked (the user, 2026-12-22): all but the first go, and the first stays
    var all = a <= 0 && b >= flat.length - 1;
    if (all) a = 1;
    if (flat.length < 2 || a > b) { noteOverride = 'A trick needs at least one frame.'; syncUI(); return; }
    var gone = flat.slice(a, b + 1).map(function (e) { return { e: e, blk: e.list[e.li] }; });
    change(function () {
      gone.forEach(function (x) {
        if (x.e.path) { var fs2 = x.e.path.frames, j = fs2.indexOf(x.e.f); if (j >= 0) fs2.splice(j, 1); if (!fs2.length) { var k2 = x.e.list.indexOf(x.e.path); if (k2 >= 0) x.e.list.splice(k2, 1); } }
        else { var k3 = x.e.list.indexOf(x.blk); if (k3 >= 0) x.e.list.splice(k3, 1); }
      });
      range = null; rangeFrom = null; cur = Math.min(a, flat.length - 1);
    }, a === b ? 'Delete frame ' + (a + 1) : 'Delete frames ' + (a + 1) + '–' + (b + 1));
    if (all) { noteOverride = 'Deleted every frame but the first (a trick keeps at least one). Undo brings them back.'; syncUI(); }
  }
  // a trick saved with parts (since taken out): its frames as plain blocks, linked repeats as separate copies
  function unpart(t) {
    if (!t || !t.blocks || !t.blocks.some(function (b) { return b.type === 'part'; })) return t;
    var out = [];
    t.blocks.forEach(function (b) {
      if (b.type !== 'part') { out.push(b); return; }
      for (var r = 0; r < Math.max(1, b.reps || 1); r++) (b.blocks || []).forEach(function (x) { var c = r ? clone(x) : x; if (r && c.type === 'path') c.id = c.id + '-' + (r + 1); out.push(c); });
    });
    t.blocks = out; return t;
  }
  /* ---------- Submit to Trick Library (the buddha-1v1 Worker keeps them for the owner's review) ---------- */
  var SRV = (window.B1V1_SERVER || 'wss://buddha-1v1.tyler-vno.workers.dev/ws').replace(/^ws/, 'http').replace(/\/ws$/, ''), LAB_BYTES = 300000, LAB_PENDING = 3;
  var NAME_RE = /^[A-Za-z0-9 ._!?-]{1,12}$/;   // (a username, as for ZIP, Buddha 1v1 and the chat)
  function cid() { try { var id = localStorage.getItem('b1v1Id'); if (!id) { id = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('b1v1Id', id); } return id; } catch (e) { return ''; } }
  function username() { try { return localStorage.getItem('b1v1Name') || localStorage.getItem('zipName') || ''; } catch (e) { return ''; } }
  function setUsername(n) { try { localStorage.setItem('b1v1Name', n); localStorage.setItem('zipName', n); } catch (e) {} }
  // (the user, 2026-12-22) the Submit button's arrow: down while the form is shut, up while it's open
  function subShow(on) { subForm.style.display = on ? '' : 'none'; var ar = q('.arc-subarr'); if (ar) ar.textContent = on ? '▴' : '▾'; }
  var subForm = q('[data-v="subform"]'), subsRow = q('[data-v="subs"]'), mine = [];
  // (the user, 2026-12-25) a trick already sent: its Send button says Resend, and works the same (an edited version). Marked in
  // My tricks as it's sent; ones sent before that are known by their name among this browser's submissions
  function wasSent() { var en = entry(curId); return !!en && (!!en.sent || (en.name !== 'Untitled trick' && (mine || []).some(function (x) { return x.name === en.name; }))); }
  function openSubmit() {
    if (subForm.style.display !== 'none') { subShow(false); return; }
    var u = username();
    // (the user, 2026-12-22) each field on its own line, Send and Cancel underneath
    subForm.innerHTML = '<span class="lbl" style="flex-basis:100%">Submit to Trick Library</span>' +
      '<label class="arc-subline"><span class="k">Trick name</span><input type="text" data-v="sname" maxlength="40"></label>' +
      '<label class="arc-subline" title="' + esc(TIP.inv) + '"><span class="k">Invented by</span><input type="text" data-v="sinv" maxlength="40"></label>' +
      (u ? '<span class="arc-subline"><span class="k">Animation credit</span><b style="color:var(--yellow)"></b></span>' : '<label class="arc-subline" title="' + esc(TIP.uname) + '"><span class="k">Animation credit</span><input type="text" data-v="suser" maxlength="12" placeholder="your username"></label>') +
      '<span class="arc-subline arc-subbtns">' + btn('ssend', wasSent() ? 'Resend' : 'Send') + btn('scancel', 'Cancel') + '</span>' + '<span class="soft" style="flex-basis:100%;font-size:12px;font-style:italic">Tricks are reviewed by hand. Approved tricks appear in the Trick Library within a few days.</span><span style="flex-basis:100%;font-size:12px;font-style:italic;font-weight:bold;color:var(--red)">Standout tricks will become ZIP mini games.</span>';
    if (u) subForm.querySelector('b').textContent = u;
    subForm.querySelector('[data-v="sname"]').value = entry(curId).name === 'Untitled trick' ? '' : entry(curId).name;
    subShow(true); subForm.querySelector('[data-v="sname"]').focus();
  }
  function sayErr(t) { noteOverride = t; syncUI(); }
  var WHY = { name: 'Give the trick a name (up to 40 letters).', inventor: 'Say who invented the trick (up to 40 letters).', user: 'A username is 1–12 letters, numbers, spaces or . _ ! ? -',
    rude: 'Those words aren’t allowed: please choose others.', big: 'This trick is too big to send. Try fewer frames.', pending: 'You already have ' + LAB_PENDING + ' tricks waiting for review. Send this one once one of those has been reviewed.',
    banned: 'This browser can’t send tricks.', bad: 'That trick couldn’t be read. Try again.' };
  function sendSubmit() {
    var name = (subForm.querySelector('[data-v="sname"]').value || '').trim(), inv = (subForm.querySelector('[data-v="sinv"]').value || '').trim();
    var uIn = subForm.querySelector('[data-v="suser"]'), user = uIn ? (uIn.value || '').trim() : username();
    // (the user, 2026-12-22) an empty field: nothing is sent, and "Required" shows in red inside it until typing starts there
    var empty = [subForm.querySelector('[data-v="sname"]'), subForm.querySelector('[data-v="sinv"]'), uIn].filter(function (x) { return x && !(x.value || '').trim(); });
    if (empty.length) {
      empty.forEach(function (x) {
        if (x.classList.contains('arc-req')) return;
        x.value = ''; x.setAttribute('data-ph', x.getAttribute('placeholder') || ''); x.setAttribute('placeholder', 'Required'); x.classList.add('arc-req');
        x.addEventListener('input', function un() { x.classList.remove('arc-req'); x.setAttribute('placeholder', x.getAttribute('data-ph')); x.removeEventListener('input', un); });
      });
      sayErr(''); empty[0].focus(); return;
    }
    if (!name) return sayErr(WHY.name);
    if (!inv) return sayErr(WHY.inventor);
    if (!NAME_RE.test(user)) return sayErr(uIn ? 'Pick a username for the animation credit: ' + WHY.user.charAt(0).toLowerCase() + WHY.user.slice(1) : WHY.user);
    winYoyo('project');
    var body = JSON.stringify(trick);
    if (body.length > LAB_BYTES) return sayErr('This trick is too big to send (' + Math.ceil(body.length / 1024) + ' KB; the most is ' + Math.floor(LAB_BYTES / 1024) + ' KB). Try fewer frames.');
    if (mine.filter(function (x) { return x.status === 'pending'; }).length >= LAB_PENDING) return sayErr(WHY.pending);
    sayErr('Sending…');
    var sending = curId;   // (another trick may be open by the time the answer comes)
    fetch(SRV + '/lab/submit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: name, inventor: inv, user: user, cid: cid(), trick: body }) })
      .then(function (r) { return r.json(); })
      .then(function (o) {
        if (!o || !o.ok) return sayErr(WHY[o && o.err] || 'It couldn’t be sent. Try again in a moment.');
        if (uIn) setUsername(user);
        var en = entry(sending); if (en) { en.sent = 1; lsSet(IDX, JSON.stringify(index)); }
        subShow(false);
        sayErr('Sent! “' + name + '” is waiting for review. It stays in My tricks either way.');
        loadMine();
      })
      .catch(function () { sayErr('Couldn’t reach the server. Try again in a moment.'); });
  }
  // the browser's own submissions: waiting, or in the Trick Library (a rejected one is gone)
  function loadMine() {
    fetch(SRV + '/lab/mine?cid=' + encodeURIComponent(cid())).then(function (r) { return r.json(); }).then(function (o) {
      mine = (o && o.mine) || [];
      if (!mine.length) { subsRow.style.display = 'none'; return; }
      subsRow.innerHTML = '<span class="lbl">Sent</span><span class="soft"></span>';
      subsRow.querySelector('.soft').textContent = mine.slice(0, 6).map(function (x) { return '“' + x.name + '” ' + (x.status === 'pending' ? 'waiting for review' : 'in the Trick Library'); }).join(' · ');
      subsRow.style.display = '';
    }).catch(function () {});
  }
  loadMine();

  /* ---------- the owner's own: Open in my Lab (from Trick review) and Send back to Trick Library ---------- */
  function adminKey() { try { return localStorage.getItem('trickLabAdminKey') || ''; } catch (e) { return ''; } }
  function openFromLink() {
    var m = /[#&]labopen=(\d+)&key=([^&]+)/.exec(location.hash || ''); if (!m) return;
    try { localStorage.setItem('trickLabAdminKey', decodeURIComponent(m[2])); } catch (e) {}
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}   // (the key out of the address at once)
    var id = +m[1];
    fetch(SRV + '/lab/trick?id=' + id).then(function (r) { return r.json(); }).then(function (o) {
      var t = o && o.trick && unpart(TP.convert(o.trick));
      if (!t) { noteOverride = 'That trick couldn’t be opened (it may have been removed).'; syncUI(); return; }
      t.lib = { id: id, name: o.name };
      if (addEntry(o.name, t)) { noteOverride = '“' + o.name + '” is open in your Lab. Edit it, then press Send back to Trick Library to replace the approved one.'; syncUI(); }
    }).catch(function () { noteOverride = 'Couldn’t reach the server to open that trick.'; syncUI(); });
  }
  openFromLink(); LIFE.on(window, 'hashchange', openFromLink);   // (also when the Lab's already open in this tab)
  function sendBack() {
    var key = adminKey(), lib = trick.lib; if (!key || !lib) return;
    ask({ text: 'Replace “' + lib.name + '” in the Trick Library with this version?', yes: 'Send back', after: q('[data-a="sendback"]').closest('.arc-tlrow'), onYes: function () {
      var t = JSON.parse(JSON.stringify(trick)); delete t.lib;
      noteOverride = 'Sending…'; syncUI();
      fetch(SRV + '/lab/adminupdate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: lib.id, key: key, trick: JSON.stringify(t) }) })
        .then(function (r) { return r.json(); })
        .then(function (o) { noteOverride = o && o.ok ? '“' + lib.name + '” in the Trick Library is now this version. Check its ZIP mini game’s cues if the frames changed.' : o && o.err === 'key' ? 'The admin key was refused. Open the trick again from Trick review.' : o && o.err === 'gone' ? 'That trick isn’t in the Trick Library any more.' : 'It couldn’t be sent.'; syncUI(); })
        .catch(function () { noteOverride = 'Couldn’t reach the server.'; syncUI(); });
    } });
  }

  /* ---------- questions in the page (no browser pop-ups): a name to type on its underline, or Yes / Cancel ---------- */
  var askRow = document.createElement('div'), askCb = null; askRow.className = 'arc-tlrow arc-askrow'; askRow.style.display = 'none';
  // o: { text, value (a name to type: its starting words), yes (the button), max, after (the row it goes under), onYes(value) }
  function ask(o) {
    askCb = o;
    askRow.innerHTML = '<span class="q"></span>' + (o.value !== undefined ? '<input type="text" data-v="askin" maxlength="' + (o.max || 40) + '">' : '') + btn('askyes', o.yes || 'Yes') + btn('askno', 'Cancel');
    askRow.querySelector('.q').textContent = o.text;
    var row = o.after || q('[data-v="strrow"]'); row.parentNode.insertBefore(askRow, row.nextSibling); askRow.style.display = '';
    var inp = askRow.querySelector('input'); if (inp) { inp.value = o.value || ''; inp.focus(); inp.select(); } else askRow.querySelector('[data-a="askyes"]').focus();
  }
  function askDone(yes) {
    var o = askCb, inp = askRow.querySelector('input'), v = inp ? inp.value.trim() : true; askCb = null; askRow.style.display = 'none';
    if (yes && o) o.onYes(v);
  }
  askRow.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' && ev.target.tagName === 'INPUT') { ev.preventDefault(); askDone(true); } else if (ev.key === 'Escape') { ev.preventDefault(); askDone(false); } });

  /* ---------- Export vertical video (the user, 2026-12-24): the trick played once, 9:16, as an MP4 for phones ----------
     Drawn as on playback (60 frames a second, the Lab's own low-res look, no points), on the site blue, with the yoyo
     picked. Cropped round everything that moves: the yoyo (its whole picture), every string and the hand (all three of
     its fingers) of any finger a string is tied to, over the whole trick; then as narrow as 9:16 allows. H.264 through
     the browser's own encoder (WebCodecs), put in an MP4 file here (vidMp4). */
  var VID = { w: 1080, h: 1920, fps: 60, hold: 0.5, minLen: 3, blue: 'rgb(0, 10, 168)' }, vidBusy = false;
  var HANDS = [['K', 'B', 'W'], ['NI', 'J', 'M']];
  function vidCrop(fl, im) {
    var sh = TP.measureYo(im, im === red) || { up: 83, right: 77, down: 80 }, D = TP.duration(fl), x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    function add(x, y, m) { x0 = Math.min(x0, x - m); y0 = Math.min(y0, y - m); x1 = Math.max(x1, x + m); y1 = Math.max(y1, y + m); }
    for (var t = 0; t <= D + 1e-9; t += 1 / VID.fps) {
      var sc = TP.sceneAt(fl, Math.min(t, D)), used = {};
      x0 = Math.min(x0, sc.yo.x - sh.right - 12); x1 = Math.max(x1, sc.yo.x + sh.right + 12); y0 = Math.min(y0, sc.yo.y - sh.up - 12); y1 = Math.max(y1, sc.yo.y + sh.down + 12);
      sc.lines.forEach(function (l) {
        l.pts.forEach(function (q2) { add(q2.x, q2.y, 12); });
        Object.keys(sc.points).forEach(function (id) { var pp = sc.points[id]; if (l.pts.some(function (q2) { return Math.hypot(q2.x - pp.x, q2.y - pp.y) < 3; })) used[id] = 1; });
      });
      HANDS.forEach(function (h) { if (h.some(function (id) { return used[id]; })) h.forEach(function (id) { var pp = sc.points[id]; if (pp) add(pp.x, pp.y, 55); }); });
    }
    var cw = Math.max(x1 - x0, (y1 - y0) * VID.w / VID.h), ch = cw * VID.h / VID.w;
    return { x: (x0 + x1) / 2 - cw / 2, y: (y0 + y1) / 2 - ch / 2, w: cw, h: ch };
  }
  // one video frame: drawn small (the Lab's own pixel size) then blown up without smoothing, as the Lab is
  function vidFrame(out, buf2, crop, sc, im) {
    var b = buf2.getContext('2d'), s2 = buf2.width / crop.w;
    b.setTransform(1, 0, 0, 1, 0, 0); b.imageSmoothingEnabled = true; b.fillStyle = VID.blue; b.fillRect(0, 0, buf2.width, buf2.height);
    b.setTransform(s2, 0, 0, s2, -crop.x * s2, -crop.y * s2);
    if (ready(BASE.pic)) b.drawImage(BASE.pic, 0, 0, PIC.w, PIC.h);
    function line(pts) { if (pts.length < 2) return; b.strokeStyle = COL.string; b.lineWidth = 2 * 1.95 / PIX / s2; b.lineJoin = 'round'; b.lineCap = 'round'; b.beginPath(); pts.forEach(function (q2, j) { if (j) b.lineTo(q2.x, q2.y); else b.moveTo(q2.x, q2.y); }); b.stroke(); }
    sc.lines.forEach(function (l) { if (!l.front) line(l.pts); });
    if (ready(im)) { var w = SH.SPRITE.w, h = SH.SPRITE.h; if (im !== red) { var kk = Math.min(w / im.naturalWidth, h / im.naturalHeight) * 1.05; w = im.naturalWidth * kk; h = im.naturalHeight * kk; } b.drawImage(im, sc.yo.x - w / 2, sc.yo.y - h / 2, w, h); }
    sc.lines.forEach(function (l) { if (l.front) line(l.pts); });
    var o = out.getContext('2d'); o.imageSmoothingEnabled = false; o.drawImage(buf2, 0, 0, out.width, out.height);
  }
  function exportVideo(btnEl) {
    if (vidBusy) return;
    if (!window.VideoEncoder || !window.VideoFrame) { noteOverride = 'This browser can’t make videos. Try it in Chrome or Edge.'; syncUI(); return; }
    stop();
    var fl = TP.flatten(JSON.parse(JSON.stringify(trick))), D = TP.duration(fl), im = yoyoPic(), yim = im; TP.setYoShape(TP.measureYo(yim, yim === red));
    if (fl.length < 2) { noteOverride = 'This trick is a single frame, so there’s nothing to play yet.'; syncUI(); return; }
    var crop = vidCrop(fl, im), out = document.createElement('canvas'); out.width = VID.w; out.height = VID.h;
    // the Lab's pixel size: a pixel of it is PIX / U picture pixels; blown up a whole number of times
    var F2 = Math.max(2, Math.round(VID.w / (crop.w * U / PIX))); while (VID.w % F2 || VID.h % F2) F2++;
    var buf2 = document.createElement('canvas'); buf2.width = VID.w / F2; buf2.height = VID.h / F2;
    var total = Math.round(D * VID.fps) + 1, hold = Math.max(Math.round(VID.hold * VID.fps), Math.round(VID.minLen * VID.fps) - total), N = total + hold;
    var codecs = ['avc1.42E02A', 'avc1.4D402A', 'avc1.64002A', 'avc1.42E028', 'avc1.640028'], chunks = [], desc = null, failed = null;
    var name = (entry(curId).name.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') || 'trick') + '-vertical.mp4';
    vidBusy = true; btnEl.disabled = true; noteOverride = 'Making the video…'; syncUI();
    function pick(i) {
      if (i >= codecs.length) return Promise.resolve(null);
      var cfg = { codec: codecs[i], width: VID.w, height: VID.h, bitrate: 12e6, framerate: VID.fps, avc: { format: 'avc' } };
      return VideoEncoder.isConfigSupported(cfg).then(function (r) { return r.supported ? cfg : pick(i + 1); }, function () { return pick(i + 1); });
    }
    function done(msg) { vidBusy = false; btnEl.disabled = false; noteOverride = msg; syncUI(); }
    pick(0).then(function (cfg) {
      if (!cfg) return done('This browser can’t make MP4 videos. Try it in Chrome or Edge.');
      var enc = new VideoEncoder({ output: function (ch, meta) {
        var d = new Uint8Array(ch.byteLength); ch.copyTo(d); chunks.push({ d: d, key: ch.type === 'key', ts: ch.timestamp });
        if (meta && meta.decoderConfig && meta.decoderConfig.description && !desc) { var dd = meta.decoderConfig.description; desc = ArrayBuffer.isView(dd) ? new Uint8Array(dd.buffer.slice(dd.byteOffset, dd.byteOffset + dd.byteLength)) : new Uint8Array(dd.slice(0)); }
      }, error: function (er) { failed = er; } });
      enc.configure(cfg);
      LIFE.onEnd(function () { if (enc.state !== 'closed') enc.close(); });
      var i = 0;
      function step() {
        if (failed) return done('The video couldn’t be made (' + (failed.message || failed) + ').');
        if (enc.encodeQueueSize > 6) { LIFE.after(step, 5); return; }
        var end = Math.min(N, i + 4);
        for (; i < end; i++) {
          vidFrame(out, buf2, crop, TP.sceneAt(fl, Math.min(D, i / VID.fps)), im);
          var vf = new VideoFrame(out, { timestamp: Math.round(i * 1e6 / VID.fps), duration: Math.round(1e6 / VID.fps) });
          enc.encode(vf, { keyFrame: i % (VID.fps * 2) === 0 }); vf.close();
        }
        noteOverride = 'Making the video… ' + Math.round(i / N * 100) + '%'; syncUI();
        if (i < N) { LIFE.after(step, 0); return; }
        enc.flush().then(function () {
          enc.close();
          if (!desc || chunks.length !== N) return done('The video couldn’t be made. Try again.');
          var blob = new Blob([vidMp4(chunks, desc, VID.w, VID.h, VID.fps)], { type: 'video/mp4' });
          var a2 = document.createElement('a'), url = URL.createObjectURL(blob); a2.href = url; a2.download = name; document.body.appendChild(a2); a2.click(); a2.remove();
          setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
          window.TRICK_LAB_LASTVIDEO = blob;
          done('Video saved: ' + name + ' (' + (Math.round(N / VID.fps * 10) / 10) + ' s, ' + VID.w + ' × ' + VID.h + ', ' + (Math.round(blob.size / 1e5) / 10) + ' MB).');
        }, function (er) { done('The video couldn’t be made (' + (er && er.message || er) + ').'); });
      }
      step();
    });
  }
  // an MP4 file (one H.264 video track, the samples in one run, the index first so phones can start it at once)
  function vidMp4(chunks, avcC, w, h, fps) {
    var TS = fps * 1000, DT = 1000, n = chunks.length;
    function u32(v) { return [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255]; }
    function u16(v) { return [(v >>> 8) & 255, v & 255]; }
    function str(t) { return t.split('').map(function (c) { return c.charCodeAt(0); }); }
    function cat(parts) { var len = 0; parts.forEach(function (p2) { len += p2.length; }); var o = new Uint8Array(len), at = 0; parts.forEach(function (p2) { o.set(p2, at); at += p2.length; }); return o; }
    function box(type) { var parts = [].slice.call(arguments, 1).map(function (p2) { return p2 instanceof Uint8Array ? p2 : new Uint8Array(p2); }), body = cat(parts); return cat([new Uint8Array(u32(body.length + 8).concat(str(type))), body]); }
    function full(type, vf) { return box.apply(null, [type, u32(vf)].concat([].slice.call(arguments, 2))); }
    var MATRIX = [].concat(u32(0x10000), u32(0), u32(0), u32(0), u32(0x10000), u32(0), u32(0), u32(0), u32(0x40000000));
    var durMs = Math.round(n * 1000 / fps), dur = n * DT;
    // (composition offsets, in case the encoder reorders frames)
    var pts = chunks.map(function (c) { return Math.round(c.ts * TS / 1e6); }), shift = 0;
    pts.forEach(function (p2, i) { shift = Math.max(shift, i * DT - p2); });
    var offs = pts.map(function (p2, i) { return p2 + shift - i * DT; }), needCtts = offs.some(function (x) { return x !== 0; });
    var ftyp = box('ftyp', str('isom'), u32(512), str('isomiso2avc1mp41'));
    function moov(mdatAt) {
      var avc1 = box('avc1', [0, 0, 0, 0, 0, 0], u16(1), new Array(16).fill(0), u16(w), u16(h), u32(0x480000), u32(0x480000), u32(0), u16(1), new Array(32).fill(0), u16(0x18), u16(0xffff),
        box('avcC', avcC), box('colr', str('nclx'), u16(1), u16(1), u16(1), [0]));
      var stbl = box('stbl', full('stsd', 0, u32(1), avc1), full('stts', 0, u32(1), u32(n), u32(DT)),
        needCtts ? full('ctts', 0, u32(n), [].concat.apply([], offs.map(function (x) { return u32(1).concat(u32(x)); }))) : new Uint8Array(0),
        full('stss', 0, u32(chunks.filter(function (c) { return c.key; }).length), [].concat.apply([], chunks.map(function (c, i) { return c.key ? u32(i + 1) : []; }))),
        full('stsc', 0, u32(1), u32(1), u32(n), u32(1)),
        full('stsz', 0, u32(0), u32(n), [].concat.apply([], chunks.map(function (c) { return u32(c.d.length); }))),
        full('stco', 0, u32(1), u32(mdatAt)));
      var minf = box('minf', full('vmhd', 1, u16(0), [0, 0, 0, 0, 0, 0]), box('dinf', full('dref', 0, u32(1), full('url ', 1))), stbl);
      var mdia = box('mdia', full('mdhd', 0, u32(0), u32(0), u32(TS), u32(dur + shift), u16(0x55c4), u16(0)), full('hdlr', 0, u32(0), str('vide'), new Array(12).fill(0), str('VideoHandler'), [0]), minf);
      var tkhd = full('tkhd', 3, u32(0), u32(0), u32(1), u32(0), u32(durMs), new Array(8).fill(0), u16(0), u16(0), u16(0), u16(0), MATRIX, u32(w * 65536), u32(h * 65536));
      return box('moov', full('mvhd', 0, u32(0), u32(0), u32(1000), u32(durMs), u32(0x10000), u16(0x100), new Array(10).fill(0), MATRIX, new Array(24).fill(0), u32(2)), box('trak', tkhd, mdia));
    }
    var m0 = moov(0), mdatAt = ftyp.length + m0.length + 8, mv = moov(mdatAt), data = cat(chunks.map(function (c) { return c.d; }));
    return cat([ftyp, mv, new Uint8Array(u32(data.length + 8).concat(str('mdat'))), data]);
  }

  /* ---------- buttons and keys ---------- */
  function deleteString() {
    if (guard()) return;
    var id = selS; if (!id) return;
    selS = null; selPt = null;
    change(function () { laterFrames(function (x) { x.f.strings = x.f.strings.filter(function (s) { return s.id !== id; }); }); }, 'Delete string ' + id);
  }
  function deleteSelected() {
    if ((tool === 'points' || tool === 'ride') && selPoint) { deletePoint(selPoint); return true; }
    if (selPt) { if (guard()) return true; if (removePoint(selPt.id, selPt.i)) return true; }
    if (selS) { deleteString(); return true; }
    var pk = picked(); if (pk) { deleteFrames(pk.a, pk.b); return true; }
    return false;
  }
  function download(name, text) {
    var a = document.createElement('a'), url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }
  tools.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-a]'); if (!b) return;
    var a = b.getAttribute('data-a'), e = E(); noteOverride = '';
    if (a === 'play') { if (playing) stop(); else play(); }
    else if (a === 'back') { stop(); go(cur - 1); } else if (a === 'fwd') { stop(); go(cur + 1); }
    // My tricks
    else if (a === 'tnew') { if (index.list.length >= MAX) addEntry('', null); else ask({ text: 'Name the new trick:', value: '', yes: 'Start it', after: b.closest('.arc-tlrow'), onYes: function (n) { addEntry(n || 'Untitled trick', blank()); } }); }
    else if (a === 'tren') ask({ text: 'Rename this trick:', value: entry(curId).name, yes: 'Rename', after: b.closest('.arc-tlrow'), onYes: function (n) { if (n) { entry(curId).name = n.slice(0, 40); save(); syncUI(); } } });
    else if (a === 'tdup') addEntry(entry(curId).name + ' copy', clone(trick));
    else if (a === 'tdel') ask({ text: 'Delete “' + entry(curId).name + '” for good? (Export trick data first to keep a copy.)', yes: 'Delete', after: b.closest('.arc-tlrow'), onYes: function () {
      var i = index.list.indexOf(entry(curId)); lsDel(tkey(curId)); index.list.splice(i, 1);
      if (!index.list.length) { var id = newEntryId(); index.list.push({ id: id, name: 'Untitled trick', updated: Date.now() }); lsSet(tkey(id), JSON.stringify(blank())); }
      var to = index.list[Math.min(i, index.list.length - 1)].id; curId = to; trick = readTrick(to); lsSet(IDX, JSON.stringify(index));
      openTrick(to);
    } });
    else if (a === 'texp') download((entry(curId).name.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') || 'trick') + '.json', JSON.stringify({ format: 'drqbellcurve-trick', name: entry(curId).name, trick: trick }));
    else if (a === 'timp') { impFile.value = ''; impFile.click(); }
    else if (a === 'tvid') exportVideo(b);
    // frames
    else if (a === 'add') {
      if (guard()) return;
      var after = e.path ? e.path.frames.length - 1 - e.k : 0, src = flat[cur + after], f = clone(src.f);   // (from a path's frame: after the path)
      delete f.u; delete f.nudge; f.yo = rnd(src.yo); Object.keys(f.points || {}).forEach(function (id) { delete f.points[id].key; });
      change(function () { src.list.splice(src.li + 1, 0, { type: 'pose', frame: f }); cur = cur + after + 1; }, 'Add frame');
      if (after) { noteOverride = 'Added after the end of path ' + e.path.id + '.'; syncUI(); }
    }
    else if (a === 'del') { var pk = picked(); if (pk) deleteFrames(pk.a, pk.b); else deleteFrames(cur, cur); }
    else if (a.indexOf('t-') === 0) { tool = a.slice(2); newStr = null; redrawing = null; placing = null; hoverP = null; syncUI(); draw(); }
    // strings
    else if (a === 'm-taut' || a === 'm-slack') { var m = a.slice(2); fromHere(function (s) { s.mode = m; }, (m === 'taut' ? 'Taut' : 'Slack') + ' string ' + selS); }
    else if (a === 'front') { var f0 = !findS(e.f, selS).front; fromHere(function (s) { s.front = f0; }, 'String ' + selS + (f0 ? ' in front of the yoyo' : ' behind the yoyo')); }
    else if (a === 'sdel') deleteString();
    else if (a === 'ssplit') {
      var sp = findS(e.f, selS), has = sp && sp.pts.some(function (x, j) { return j > 0 && j < sp.pts.length - 1 && TP.stuck(x); });
      if (!has) { noteOverride = 'This string isn’t tied to anything between its ends, so there’s nowhere to split it.'; syncUI(); }
      else { splitting = !splitting; noteOverride = splitting ? 'Click one of the string’s tied points (between its ends) to split it there.' : ''; syncUI(); }
    }
    // (the user, 2026-12-22) this frame's strings, exactly, onto the next frame in place of its own (the free points are kept
    // relative to what the string is tied to, so the shape comes along); a point a string is tied to that the next frame
    // doesn't have is brought along too, so the ends stay tied
    else if (a === 'scopy') {
      var nx = flat[cur + 1];
      if (!nx) { noteOverride = 'This is the last frame, so there’s no next frame to copy the strings to.'; syncUI(); }
      else if (locked(nx)) { noteOverride = 'The next frame is in the locked part “' + nx.part.name + '”. Unlock it to change it.'; syncUI(); }
      else if (nx.f === e.f) { noteOverride = 'The next frame is this same frame, repeated, so its strings are already these.'; syncUI(); }
      else {
        var n0 = (e.f.strings || []).length;
        change(function () {
          var src = e.f, dst = nx.f, sp = src.points || {};
          dst.strings = clone(src.strings || []);
          dst.strings.forEach(function (st) { st.pts.forEach(function (p) { if (p.p && sp[p.p] && !(dst.points && dst.points[p.p])) { dst.points = dst.points || {}; dst.points[p.p] = clone(sp[p.p]); } }); });
        }, 'Copy strings to next frame');
        noteOverride = n0 ? 'Copied ' + n0 + (n0 === 1 ? ' string' : ' strings') + ' to frame ' + (cur + 2) + ' (Undo brings its old strings back).' : 'This frame has no strings, so frame ' + (cur + 2) + ' now has none either (Undo brings them back).';
        syncUI();
      }
    }
    else if (a === 'sclear') { selS = null; selPt = null; change(function () { laterFrames(function (x) { x.f.strings = []; }); }, 'Clear strings'); noteOverride = 'Strings cleared from this frame on (Undo brings them back).'; syncUI(); }
    else if (a === 'ptdel') deletePoint(selPoint);
    // paths
    else if (a === 'redraw') { if (guard()) return; tool = 'path'; placing = null; redrawing = redrawing ? null : { block: e.path, id: e.path.id, start: e.start }; syncUI(); draw(); }
    else if (a === 'pdel') { var pb = e.path, pl = e.list; change(function () { var k4 = pl.indexOf(pb); if (k4 >= 0) pl.splice(k4, 1); if (!trick.blocks.length) trick = blank(); }, 'Delete path ' + pb.id); }
    else if (a === 'pspeed') { speedEdit = e.path; speedTmp = e.path.speed || 1; syncUI(); }
    else if (a === 'pcancel') { speedEdit = null; syncUI(); }
    else if (a === 'papply') { var sb = speedEdit; speedEdit = null; if (sb) setPathSpeed(sb, speedTmp); else syncUI(); }
    else if (a === 'askyes') askDone(true); else if (a === 'askno') askDone(false);
    else if (a === 'submit') openSubmit();
    else if (a === 'sendback') sendBack();
    else if (a === 'ssend') sendSubmit();
    else if (a === 'scancel') { subShow(false); noteOverride = ''; syncUI(); }
    else if (a === 'undo') undoIt(); else if (a === 'redo') redoIt();
    b.blur();
  });
  tools.addEventListener('change', function (ev) {
    var v = ev.target.getAttribute('data-v'), e = E();
    if (v === 'onion') { onion = ev.target.checked; draw(); }
    else if (v === 'mytricks') openTrick(ev.target.value);
    else if (v === 'showpath') { showPath = ev.target.checked; draw(); }
    else if (v === 'showpts') { showPts = ev.target.checked; draw(); }
    else if (v === 'impfile') {
      var file = ev.target.files && ev.target.files[0]; if (!file) return;
      if (file.size > 1500000) { noteOverride = 'That file is too big to be a trick.'; syncUI(); return; }
      var rd = new FileReader();
      rd.onload = function () {
        var obj = null; try { obj = JSON.parse(rd.result); } catch (e2) {}
        var t = obj && unpart(TP.convert(obj.trick || obj));
        if (!t) { noteOverride = 'That file isn’t a trick from the Trick Laboratory.'; syncUI(); return; }
        addEntry(String((obj && obj.name) || file.name.replace(/\.json$/i, '')).slice(0, 40) || 'Imported trick', t);
      };
      rd.readAsText(file);
    }
  });
  tools.addEventListener('input', function (ev) {
    var v = ev.target.getAttribute('data-v');
    if (v === 'pspeed') { pathSpeed = +ev.target.value; q('[data-v="pspeedv"]').textContent = speedLabel(pathSpeed); }
    else if (v === 'thisspeed') { speedTmp = +ev.target.value; q('[data-v="thisspeedv"]').textContent = speedLabel(speedTmp); }
  });
  LIFE.on(window, 'keydown', function (ev) {
    if (window.ARCADE.tab !== 'lab' || (ev.target && /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName) && ev.target.type !== 'range' && ev.target.type !== 'checkbox')) return;
    var key = ev.key, mod = ev.ctrlKey || ev.metaKey;
    if (mod && (key === 'z' || key === 'Z')) { ev.preventDefault(); if (ev.shiftKey) redoIt(); else undoIt(); return; }
    if (mod && (key === 'y' || key === 'Y')) { ev.preventDefault(); redoIt(); return; }
    if (key === 'Delete' || key === 'Backspace') { if (deleteSelected()) ev.preventDefault(); return; }
    // a letter for each button (none while Ctrl, Alt or Cmd is held)
    if (!mod && !ev.altKey && key.length === 1) {
      var L = key.toLowerCase(), act = { p: 't-pose', d: 't-path', s: 't-string', m: 't-points', r: 't-ride', n: 'add', t: 'm-taut', l: 'm-slack', f: 'front' }[L];
      if (L === 'o') { ev.preventDefault(); onion = !onion; q('[data-v="onion"]').checked = onion; draw(); return; }
      if (act) { var bt = q('[data-a="' + act + '"]'); ev.preventDefault(); if (bt && !bt.disabled) bt.click(); else if (/^m-|front/.test(act)) { noteOverride = 'Pick a string first (click it).'; syncUI(); } return; }
    }
    if (key === 'ArrowLeft') { ev.preventDefault(); stop(); go(cur - 1); }
    else if (key === 'ArrowRight') { ev.preventDefault(); stop(); go(cur + 1); }
    else if (key === ' ') { ev.preventDefault(); if (playing) stop(); else play(); }
    else if (key === 'Escape') { placing = null; hoverP = null; splitting = false; newStr = null; selS = null; selPt = null; selPoint = null; redrawing = null; range = null; rangeFrom = null; syncUI(); draw(); }
  });
  LIFE.on(window, 'resize', draw);
  if (BASE.pic && !ready(BASE.pic)) BASE.pic.addEventListener('load', draw);
  save();
  syncUI();
  LIFE.after(draw, 100);
  window.TRICK_LAB = { trick: function () { return trick; }, setTrick: function (x) { change(function () { trick = unpart(TP.convert(x) || x); cur = 0; selS = null; selPt = null; }, 'Load a trick'); }, cur: function () { return cur; },
    go: function (i) { stop(); go(i); }, flat: function () { return flat; }, view: VIEW, playing: function () { return playing; }, playT: function () { return playT; },
    index: function () { return index; }, open: openTrick, range: function (a, b) { rangeFrom = a; range = { a: a, b: b }; syncUI(); draw(); } };
})();
