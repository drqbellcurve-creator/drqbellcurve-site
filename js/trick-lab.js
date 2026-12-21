/* The Trick Laboratory (zip.html, its TRICK LABORATORY tab): players animate their own tricks and submit them to the
   Trick Library. STOP MOTION (the user, 2026-12-20), with the user's changes of 2026-12-21:
   - My tricks: up to 10 named tricks in this browser (open, new, rename, duplicate, delete), each autosaved; export a
     trick as a file (the backup: browser storage goes if the browser's data is cleared) and import one.
   - Every trick is 12 posed frames a second, smoothed on playback (js/trick-player.js blends between the frames).
   - The yoyo: drag it in any frame, or draw its path: the path is kept (its own speed, easing in and out) and makes
     its own frames; change its speed or redraw it and only its frames are made again.
   - The strings: stop motion, each a line of points; a point dropped on a finger, a point of the maker's or the yoyo
     (its middle or its second point, near its bottom edge) sticks to it. TAUT or SLACK. Added on a frame: on every
     frame after it.
   - Move points: the fingers and the maker's own points P1, P2…; a move carries on to later frames until the point's
     next move (shown ghosted on the frames before). A point of the maker's dropped on a string rides along it.
   - Parts: a run of frames named ("Mount"), shown on the filmstrip; locked parts can't be changed and changes from
     outside stop at their edges; copies, linked repeats, and joins checked (with Match).
   - Onion skin, a filmstrip, undo and redo.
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
  var FINGERS = TP.FINGERS, GREEN = 'rgb(140, 255, 140)', ORANGE = 'rgb(255, 160, 40)', RED = 'rgb(255, 90, 70)';
  var PART_COLS = ['rgb(255, 120, 220)', 'rgb(120, 220, 255)', 'rgb(140, 255, 140)', 'rgb(255, 160, 40)', 'rgb(200, 160, 255)'];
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
    return TP.convert(t) || blank();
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
    storageNote = ok ? '' : 'This browser’s storage is full, so the latest changes aren’t saved. Export the trick, or delete one.';
  }
  function uniqueName(base) { var n = base, i = 2; while (index.list.some(function (x) { return x.name === n; })) n = base + ' ' + (i++); return n; }
  function newEntryId() { return 't' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36); }

  /* ---------- the open trick ---------- */
  var flat = TP.flatten(trick), cur = 0, playing = false, tool = 'pose', onion = true, undo = [], redo = [];
  var selS = null, selPt = null, selPoint = null, drag = null, newStr = null, pathRaw = null, redrawing = null, pathSpeed = 1, snapTo = null, snapRide = null;
  var range = null, rangeFrom = null, noteOverride = '';
  function E() { return flat[cur]; }
  function locked(e) { return !!(e && e.part && e.part.lock); }
  function lockNote(e) { noteOverride = 'This frame is in the locked part “' + e.part.name + '”. Unlock it to change it.'; syncUI(); }
  function guard() { if (locked(E())) { lockNote(E()); return true; } return false; }
  function snap() { return JSON.stringify([trick, cur]); }
  function reflat() { flat = TP.flatten(trick); cur = Math.max(0, Math.min(flat.length - 1, cur)); }
  function change(fn) { undo.push(snap()); if (undo.length > 100) undo.shift(); redo = []; fn(); reflat(); save(); draw(); syncUI(); }
  function restore(s) { var u = JSON.parse(s); trick = u[0]; cur = u[1]; drag = null; selPt = null; reflat(); save(); draw(); syncUI(); }
  function undoIt() { if (!undo.length) return; redo.push(snap()); restore(undo.pop()); }
  function redoIt() { if (!redo.length) return; undo.push(snap()); restore(redo.pop()); }
  function beginEdit() { undo.push(snap()); if (undo.length > 100) undo.shift(); redo = []; }   // (before a drag)
  // this frame and every frame after it, each once (a linked repeat's frames come round again), skipping locked parts
  function laterFrames(fn) { var seen = []; for (var i = cur; i < flat.length; i++) { var e = flat[i]; if (locked(e) || seen.indexOf(e.f) >= 0) continue; seen.push(e.f); if (fn(e, i) === false) return; } }
  function openTrick(id) {
    stop(); save();
    curId = id; index.cur = id; trick = readTrick(id); undo = []; redo = []; cur = 0;
    selS = selPt = selPoint = null; range = rangeFrom = null; tool = 'pose'; redrawing = null; newStr = null; noteOverride = '';
    reflat(); save(); draw(); syncUI();
  }
  function addEntry(name, t) {
    if (index.list.length >= MAX || !t) { noteOverride = 'My tricks is full (' + MAX + '). Delete or export one first.'; syncUI(); return false; }
    var id = newEntryId(); index.list.push({ id: id, name: uniqueName(name), updated: Date.now() });
    if (!lsSet(tkey(id), JSON.stringify(t))) { index.list.pop(); noteOverride = 'This browser’s storage is full. Delete or export a trick first.'; syncUI(); return false; }
    openTrick(id); return true;
  }

  /* ---------- strings ---------- */
  function findS(f, id) { for (var i = 0; i < f.strings.length; i++) if (f.strings[i].id === id) return f.strings[i]; return null; }
  // a string's free points as places, to change it; then kept relative again
  function decode(e, s) { var pos = TP.resolve(e, s); s.pts = s.pts.map(function (p, i) { return TP.stuck(p) ? p : rnd(pos[i]); }); }
  function encodeAll(e, s) { var w = TP.world(e); s.pts = s.pts.map(function (p, i) { return TP.stuck(p) ? p : w.encode(s, i, { x: p.x, y: p.y }); }); }
  function fromHere(fn) { if (guard()) return; change(function () { laterFrames(function (e) { var s = findS(e.f, selS); if (s) fn(s, e); }); }); }

  /* ---------- looks ---------- */
  var gameBox = cv.closest('.entry'), lbBox = tools.closest('.entry');
  var css = document.createElement('style');
  css.textContent =
    'html.arc-lab-on .arc-labjoin-top{margin-bottom:0}' +
    'html.arc-lab-on .arc-labjoin-bot{border-top:0;margin-top:0}' +
    '.arc-labtools{padding:10px 14px 12px;color:#fff;font:14px "Times New Roman",Times,serif}' +
    '.arc-labtools canvas.arc-film{display:block;width:100%!important;height:58px!important;max-height:58px;cursor:pointer}' +
    '.arc-tlrow{display:flex;align-items:center;gap:6px;margin-top:8px;flex-wrap:wrap}' +
    '.arc-tlrow:first-child{margin-top:0}' +
    '.arc-tlrow .lbl{font:bold 12px Georgia,serif;color:var(--yellow);margin-right:2px}' +
    '.arc-tlrow .sep{width:10px}' +
    '.arc-tlrow .soft{color:rgba(255,255,255,.8)}' +
    '.arc-tlrow .warn{color:rgb(255,140,120);font-weight:bold}' +
    '.arc-tb{font:bold 12px Georgia,serif;color:var(--blue);background:var(--yellow);border:2px outset var(--yellow);padding:2px 8px;cursor:pointer;border-radius:0;min-width:30px}' +
    '.arc-tb:hover,.arc-tb:focus-visible{background:#fff;border-color:#fff;outline:none}.arc-tb:active{border-style:inset}' +
    '.arc-tb.on{background:#fff;border-color:#fff;border-style:inset}' +
    '.arc-tb:disabled{opacity:.45;cursor:default}' +
    '.arc-fr{font:bold 13px Georgia,serif;color:var(--yellow);margin-left:6px}' +
    '.arc-tlrow label{font:13px "Times New Roman",Times,serif;color:#fff;display:inline-flex;align-items:center;gap:4px;cursor:pointer}' +
    '.arc-tlrow input[type=range]{width:110px;accent-color:var(--yellow)}' +
    '.arc-labtools input[type=text],.arc-labtools input[type=number]{font:15px "Times New Roman",Times,serif;color:#fff;caret-color:#fff;background:transparent;border:0;border-bottom:2px solid #fff;border-radius:0;padding:2px 2px 1px;outline:0;width:170px}' +
    '.arc-labtools input[type=number]{width:44px}' +
    '.arc-labtools input[type=text]:focus,.arc-labtools input[type=number]:focus{border-bottom-color:var(--yellow)}' +
    '.arc-askrow{padding:4px 0 2px}.arc-askrow .q{color:#fff}' +
    '.arc-tlrow select{font:bold 13px Georgia,serif;color:var(--blue);background:#fff;border:2px solid var(--yellow);max-width:230px}' +
    '.arc-labnote{margin:8px 0 0;font-style:italic;color:rgba(255,255,255,.85);min-height:1.2em}';
  document.head.appendChild(css);
  gameBox.classList.add('arc-labjoin-top'); lbBox.classList.add('arc-labjoin-bot');
  var prevTab = window.ARCADE.onTab;
  window.ARCADE.onTab = function (g2) { if (prevTab) prevTab(g2); document.documentElement.classList.toggle('arc-lab-on', g2 === 'lab'); if (g2 !== 'lab') stop(); draw(); };
  document.documentElement.classList.toggle('arc-lab-on', window.ARCADE.tab === 'lab');

  // every button's tooltip: what it does and how, in two or three short lines, its key last (the user, 2026-12-21)
  var TIP = {
    play: 'Plays the trick from this frame, smoothed between frames.\nStops by itself at the end.\nSpace',
    back: 'Steps one posed frame back (as posed, no smoothing).\n←', fwd: 'Steps one posed frame on (as posed, no smoothing).\n→',
    add: 'Adds a copy of this frame right after it, to move things a little.\nOn a path’s frame it goes after the path.\nN',
    del: 'Deletes this posed frame (a path’s frames go with Delete path).',
    'onion': 'Shows the frame before (green) and after (orange) faintly,\nand where each point goes at its next move.\nO',
    't-pose': 'Drag the yoyo or a string’s point; grab a string anywhere to bend it.\nDrop a point on a finger, a point or a yoyo point to stick it. Right-click or Delete removes a point; Shift-drag on the yoyo pulls a string off it.\nP',
    't-path': 'Hold the mouse down and draw where the yoyo goes from here; the path makes its own frames at the path speed.\nA path after this frame (or the rest of the one it’s on) is replaced, its poses carried over; Undo brings it back.\nD',
    't-string': 'Click where a new string starts (a finger, a point, a yoyo point or anywhere), then where it ends.\nIt’s on this frame and every frame after.\nS',
    't-points': 'Drag a finger or your own point: it moves here and on later frames until its next move.\nClick empty space for a fixed point (P1, P2…): it stays where it’s put on every later frame until moved again, and never attaches to a string. Delete removes it from this frame on.\nM',
    't-ride': 'Click on a string: a point appears there, stuck to that string, and moves with it on every later frame, even as the string swings through the air.\nOther strings can stick to it: that’s how one string catches on another. With Move points, drag it along the string on any frame to change where it rides, or drag it well away to detach it. Finger points don’t ride strings.\nR',
    'm-taut': 'The picked string runs straight between the points it’s stuck to; a point let go in the air pulls straight.\nThis frame and the ones after.\nT',
    'm-slack': 'The picked string curves through all its points: grab the string to add a point, drag points to shape the curve.\nRight-click or Delete removes a point; drop one on a finger or yoyo point to stick it.\nL',
    front: 'Puts the picked string in front of the yoyo or behind it, from this frame on.\nF',
    sdel: 'Deletes the picked string from this frame on.\nDelete', ptdel: 'Deletes your picked point from this frame on (strings on it stay where they were).\nDelete',
    redraw: 'Draw this path again from where it starts (hold the mouse down).\nOnly its frames are made again; the poses on them spread over the new length.\nEsc cancels',
    pdel: 'Deletes this path and its frames.',
    mkpart: 'Pick frames on the filmstrip: drag from one frame to another, or click one and Shift-click another; then this makes them a named part, like Mount.\nParts keep finished work safe: lock one and “from this frame on” changes stop at its edge. A move that repeats can be animated once and set to repeat, so fixing one rep fixes them all.',
    unpick: 'Lets go of the picked frames.\nEsc',
    plock: 'Locks or unlocks this part. Lock it once it’s finished: nothing inside it can be changed,\nand “from this frame on” changes (strings added or deleted, taut or slack, moved points) stop at its edge and carry on after it.',
    pren: 'Renames this part.',
    pcopy: 'Puts a copy of this part right after it, to change on its own (changing the copy leaves this one as it is).\nFor a move that repeats exactly, use Linked repeats instead, so fixing one fixes all.',
    reps: 'Linked repeats: how many times this part plays in a row. Animate one rep and set it to repeat:\nthe repeats are the same frames, so fixing any one fixes them all (good for tricks like Yuuki Slack).',
    prem: 'Takes the part away; its frames stay (linked repeats become separate copies).',
    match: 'Makes this part’s first frame match the frame before it: the yoyo, the strings and the points.',
    undo: 'Undoes the last change.\nCtrl+Z', redo: 'Does again what was undone.\nCtrl+Shift+Z or Ctrl+Y',
    tnew: 'Starts a new trick from a breakaway; this one stays in My tricks (up to 10).', tren: 'Renames this trick.',
    tdup: 'Makes a copy of this trick in My tricks.', tdel: 'Deletes this trick from this browser for good (Export it first to keep a copy).',
    texp: 'Downloads this trick as a file.\nBrowser storage is wiped if you clear your browser data, so this is your backup.',
    timp: 'Loads a trick file into a new entry in My tricks.',
    submit: 'Sends this trick to be reviewed for the Trick Library,\nwith who invented it and your username as the animation credit.',
    ssend: 'Sends it for review.', scancel: 'Closes the form without sending.'
  };
  function btn(a, label, title) { var t = TIP[a] || title; return '<button type="button" class="arc-tb" data-a="' + a + '"' + (t ? ' title="' + esc(t) + '"' : '') + '>' + label + '</button>'; }
  function speedLabel(v) { return '×' + (+v).toFixed(2); }
  tools.innerHTML =
    '<canvas class="arc-film" aria-label="Frames"></canvas>' +
    '<div class="arc-tlrow">' + btn('play', 'Play', 'Play / Stop (Space)') + btn('back', '◀', 'The frame before (←)') + btn('fwd', '▶', 'The next frame (→)') + '<span class="arc-fr"></span><span class="sep"></span>' +
      btn('add', '+ Frame', 'A copy of this frame, next: then move things a little') + btn('del', 'Delete frame', 'Delete this posed frame') +
      '<span class="sep"></span><label title="' + esc(TIP.onion) + '"><input type="checkbox" data-v="onion" checked> Onion skin</label>' +
      '<span class="soft">12 frames per second, smoothed to 60 on playback.</span></div>' +
    '<div class="arc-tlrow"><span class="lbl">Tools</span>' + btn('t-pose', 'Pose', 'Drag the yoyo and the strings') + btn('t-path', 'Draw yoyo path', 'Draw where the yoyo goes: frames are made along it') +
      '<label data-v="speedL">Path speed <input type="range" min="0.25" max="3" step="0.05" data-v="pspeed"> <span data-v="pspeedv"></span></label>' +
      btn('t-string', '+ String', 'Click where it starts, then where it ends') + btn('t-points', 'Move points') + btn('t-ride', '+ Riding point') + '</div>' +
    '<div class="arc-tlrow" data-v="pathrow"></div>' +
    '<div class="arc-tlrow" data-v="strrow"></div>' +
    '<div class="arc-tlrow" data-v="ptrow"></div>' +
    '<div class="arc-tlrow" data-v="partrow"></div>' +
    '<div class="arc-tlrow">' + btn('undo', 'Undo', 'Undo (Ctrl+Z)') + btn('redo', 'Redo', 'Redo (Ctrl+Shift+Z or Ctrl+Y)') + '</div>' +
    '<div class="arc-tlrow"><span class="lbl">My tricks</span><select data-v="mytricks" aria-label="My tricks"></select>' +
      btn('tnew', 'New') + btn('tren', 'Rename') + btn('tdup', 'Duplicate') + btn('tdel', 'Delete') + btn('texp', 'Export') + btn('timp', 'Import') +
      '<input type="file" accept=".json,application/json" data-v="impfile" hidden>' + btn('submit', 'Submit to Trick Library') + '</div>' +
    '<div class="arc-tlrow" data-v="subform" style="display:none"></div>' +
    '<div class="arc-tlrow" data-v="subs" style="display:none"></div>' +
    '<p class="arc-labnote"></p>';
  var film = tools.querySelector('.arc-film'), fr = tools.querySelector('.arc-fr'), playBtn = tools.querySelector('[data-a="play"]'), note = tools.querySelector('.arc-labnote'), impFile = tools.querySelector('[data-v="impfile"]');
  function q(x) { return tools.querySelector(x); }
  var HINT = {
    pose: 'Drag the yoyo, or the strings: grab a string and drop it on a finger, a point or the yoyo to stick it there. Click a string’s point to pick it (Delete takes it away; so does right-click). Shift-drag on the yoyo to pull a string off it.',
    path: 'Draw where the yoyo goes from here (hold the mouse down). The path makes its own frames at the path speed. If a path comes after this frame (or this frame is partway along one), the new one replaces it, its poses carried over; Undo brings the old one back.',
    string: 'Click where the new string starts (a finger, a point, the yoyo or anywhere), then where it ends. It’s on this frame and every frame after.',
    points: 'Drag a point to move it on this frame and the ones after, until it’s moved again (the ghost shows where it goes next). Click empty space for a fixed point of your own (it never attaches to a string). A riding point drags along its string, or off it if dragged well away. Delete takes your point away from this frame on.',
    ride: 'Click on a string: a point appears there and rides it from this frame on, moving with the string as it’s animated. Other strings can stick to it (one string catching on another).'
  };

  /* ---------- parts: where they are, and whether their joins match ---------- */
  function partSpans() {   // each part's (and repeat's) frames on the filmstrip
    var out = [];
    flat.forEach(function (e, i) { var l = out[out.length - 1]; if (!e.part) return; if (l && l.part === e.part && l.rep === e.rep && l.b === i - 1) l.b = i; else out.push({ part: e.part, rep: e.rep, a: i, b: i }); });
    return out;
  }
  function stuckSig(f) { return (f.strings || []).map(function (s) { return s.id + ':' + JSON.stringify(s.pts.filter(TP.stuck)); }).sort().join('|'); }
  function sameState(a, b, yoA, yoB) {
    if (yoA && yoB && Math.hypot(yoA.x - yoB.x, yoA.y - yoB.y) > 3) return false;
    if (stuckSig(a.f) !== stuckSig(b.f)) return false;
    var wa = TP.world(a), wb = TP.world(b), ids = TP.pointIds(a.f).concat(TP.pointIds(b.f)), ok = true;
    ids.forEach(function (id) { var pa = wa.pt(id), pb = wb.pt(id); if (!!pa !== !!pb || (pa && Math.hypot(pa.x - pb.x, pa.y - pb.y) > 3)) ok = false; });
    return ok;
  }
  function joins() {
    var out = [];
    partSpans().forEach(function (sp) {
      var first = flat[sp.a];
      if (sp.rep === 0 && sp.a > 0) { var prev = flat[sp.a - 1]; out.push({ kind: 'join', part: sp.part, at: sp.a, ok: sameState(prev, first, prev.yo, first.path ? first.start : first.yo) }); }
      if (sp.rep === 1) {   // (a linked repeat: its end should meet its own start)
        var s0 = null; partSpans().forEach(function (x) { if (x.part === sp.part && x.rep === 0) s0 = x; });
        if (s0) { var f0 = flat[s0.a], last = flat[s0.b]; out.push({ kind: 'rep', part: sp.part, at: sp.a, ok: sameState(last, f0, last.yo, f0.path ? f0.start : f0.yo) }); }
      }
    });
    return out;
  }

  function syncUI() {
    // My tricks
    var sel = q('[data-v="mytricks"]');
    sel.innerHTML = index.list.map(function (x) { return '<option value="' + x.id + '"' + (x.id === curId ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('');
    [].forEach.call(tools.querySelectorAll('[data-a^="t-"]'), function (b) { b.classList.toggle('on', b.getAttribute('data-a') === 't-' + tool); });
    var e = E(), inPath = !!e.path, lk = locked(e);
    q('[data-a="del"]').disabled = inPath || flat.length < 2 || lk;
    q('[data-a="add"]').disabled = lk;
    q('[data-a="undo"]').disabled = !undo.length; q('[data-a="redo"]').disabled = !redo.length;
    q('[data-v="pspeed"]').value = pathSpeed; q('[data-v="pspeedv"]').textContent = speedLabel(pathSpeed);
    q('[data-v="speedL"]').style.display = tool === 'path' && !redrawing ? '' : 'none';
    q('[data-a="t-path"]').textContent = flat.some(function (x) { return !!x.path; }) ? 'Continue yoyo path' : 'Draw yoyo path';
    // parts
    var prow = q('[data-v="partrow"]'), js = joins();
    var pk = picked();
    if (pk) prow.innerHTML = '<span class="lbl">Parts</span><span class="soft">' + (pk.a === pk.b ? 'Frame ' + (pk.a + 1) : 'Frames ' + (pk.a + 1) + '–' + (pk.b + 1)) + ' picked.</span>' +
      (pk.inPart ? '<span class="warn">That run takes in a part: a part can’t hold another part.</span>' : btn('mkpart', 'Make part')) + btn('unpick', 'Cancel');
    else if (e.part) {
      var pt = e.part, bad = js.filter(function (j) { return j.part === pt && !j.ok; });
      prow.innerHTML = '<span class="lbl" style="color:' + PART_COLS[(pt.color || 0) % PART_COLS.length] + '">Part “' + esc(pt.name) + '”</span>' + (pt.reps > 1 ? '<span class="soft">repeat ' + (e.rep + 1) + ' of ' + pt.reps + '</span>' : '') +
        btn('plock', pt.lock ? 'Unlock' : 'Lock', pt.lock ? 'Let it be changed again' : 'Nothing can change it, and changes from outside stop at its edges') + btn('pren', 'Rename') +
        btn('pcopy', 'Copy', 'An independent copy, right after it') +
        '<label title="' + esc(TIP.reps) + '">Linked repeats <input type="number" min="1" max="20" data-v="reps" value="' + (pt.reps || 1) + '"></label>' +
        btn('prem', 'Remove part', 'Takes the part away; its frames stay') +
        bad.map(function (j) { return j.kind === 'join' ? '<span class="warn">Its first frame doesn’t match the frame before.</span>' + btn('match', 'Match', 'Make its first frame match the frame before (yoyo, strings and points)') : '<span class="warn">The end of a repeat doesn’t line up with its start.</span>'; }).join('');
    } else prow.innerHTML = '<span class="lbl">Parts</span>' + btn('mkpart', 'Make part', 'Makes the frames picked (or this frame’s block) a part, like “Mount”') + '<span class="soft">Drag across the filmstrip (or click a frame, then Shift-click another) to pick a run of frames.</span>' +
      (js.some(function (j) { return !j.ok; }) ? '<span class="warn">A part’s join doesn’t match (! on the filmstrip).</span>' : '');
    // the path this frame is on
    var parow = q('[data-v="pathrow"]');
    parow.innerHTML = inPath ? '<span class="lbl">Path ' + e.path.id + '</span><span class="soft">frame ' + (e.k + 1) + ' of ' + e.path.frames.length + '</span>' +
      '<label>Speed <input type="range" min="0.25" max="3" step="0.05" data-v="thisspeed" value="' + (e.path.speed || 1) + '"' + (lk ? ' disabled' : '') + '> <span data-v="thisspeedv">' + speedLabel(e.path.speed || 1) + '</span></label>' +
      btn('redraw', redrawing ? 'Draw it now…' : 'Redraw path', 'Draw this path again: only its frames are made again') + btn('pdel', 'Delete path') : '';
    parow.style.display = inPath ? '' : 'none';
    // the picked string
    var s = selS && findS(e.f, selS), row = q('[data-v="strrow"]');
    row.innerHTML = s ? '<span class="lbl">String ' + s.id + '</span>' +
      btn('m-taut', 'Taut', 'Straight between the points it’s stuck to') + btn('m-slack', 'Slack', 'A smooth curve through all its points') +
      btn('front', s.front ? 'In front of the yoyo' : 'Behind the yoyo', 'Click to swap') + btn('sdel', 'Delete string', 'Delete this string from this frame on (Delete)') +
      '<span class="soft">(this frame and the ones after it)</span>'
      : '<span class="lbl">Strings</span><span class="soft">Click a string to pick it: taut or slack, in front of the yoyo or behind.</span>';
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
    var e = E(), sc = playing ? TP.sceneAt(flat, playT) : TP.sceneOf(e, drag && drag.kind === 'pt' ? { id: drag.id, i: drag.i } : null);
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = true;
    g.fillStyle = COL.blue; g.fillRect(0, 0, buf.width, buf.height);
    if (ready(BASE.pic)) { var w = PIC.w * U, h = PIC.h * U; g.drawImage(BASE.pic, (CX - w / 2) * k, (FY - h) * k, w * k, h * k); }
    g.font = 'bold ' + Math.round(14 * k) + 'px Georgia, serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
    if (!playing) {
      // the yoyo's way through the frames (faint, a dot a frame); the path this frame is on, brighter
      if (flat.length > 1) { poly(flat.map(function (x) { return x.yo; }), 'rgba(255,229,41,.3)', 1.5, [4, 4]); flat.forEach(function (x, i) { if (i !== cur) dot(x.yo, 2.5, 'rgba(255,229,41,.5)'); }); }
      if (e.path) poly([e.start].concat(flat.filter(function (x) { return x.path === e.path && x.start === e.start; }).map(function (x) { return x.yo; })), 'rgba(255,229,41,.8)', 2);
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
      var p = sc.points[id], fing = !!FINGERS[id], pk = tool === 'points' && selPoint === id && !playing, col = pk ? ORANGE : fing ? COL.yellow : '#ffffff';
      dot(p, tool === 'points' ? 7 : 5, p.ride ? col : null, col); label(p, id, col);
    });
    if (!playing) {
      dot(sc.yo, 3, 'rgba(255,255,255,.7)'); dot(sc.yo2, 3, 'rgba(255,255,255,.7)'); dot(sc.yo3, 3, 'rgba(255,255,255,.7)');   // (the yoyo's three points)
      // the picked string's points: stuck ones green rings, free ones white, the picked point orange
      var s = selS && findS(e.f, selS);
      if (s) {
        var pos = TP.resolve(e, s), vis = TP.shownIdx(s, drag && drag.kind === 'pt' && drag.id === s.id ? drag.i : -1);
        vis.forEach(function (i) { var pk = selPt && selPt.id === s.id && selPt.i === i; dot(pos[i], pk ? 7 : 5, pk ? ORANGE : TP.stuck(s.pts[i]) ? null : '#ffffff', pk ? '#ffffff' : GREEN); });
      }
      if (snapTo) dot(snapTo.pos, 11, null, ORANGE);
      if (snapRide) dot(snapRide.pos, 11, null, ORANGE);
      if (newStr) dot(newStr.pos, 7, GREEN);
      if (pathRaw) poly(pathRaw, COL.yellow, 2);
    }
    ctx.imageSmoothingEnabled = false; ctx.drawImage(buf, 0, 0, cv.width, cv.height);
    drawFilm();
  }

  /* ---------- the filmstrip: frames, a drawn path's underlined, parts as labelled bands above ---------- */
  var BAND = 16;
  function drawFilm() {
    var dpr = window.devicePixelRatio || 1, w = Math.round(film.clientWidth * dpr), h = Math.round(film.clientHeight * dpr);
    if (!w || !h) return;
    if (film.width !== w || film.height !== h) { film.width = w; film.height = h; }
    var x = film.getContext('2d'), n = flat.length, cw = Math.min(34 * dpr, (w - 4 * dpr) / n), at = playing ? Math.min(n - 1, Math.floor(playT * FPS)) : cur, top = (BAND + 2) * dpr;
    x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = COL.blue; x.fillRect(0, 0, w, h);
    x.textBaseline = 'middle';
    // parts
    x.font = 'bold ' + (10 * dpr) + 'px Georgia, serif'; x.textAlign = 'left';
    partSpans().forEach(function (sp) {
      var x0 = 2 * dpr + sp.a * cw, x1 = 2 * dpr + (sp.b + 1) * cw, col = PART_COLS[(sp.part.color || 0) % PART_COLS.length];
      x.fillStyle = col; x.globalAlpha = sp.rep ? 0.6 : 0.9; x.fillRect(x0 + 1 * dpr, 1 * dpr, x1 - x0 - 2 * dpr, BAND * dpr); x.globalAlpha = 1;
      x.save(); x.beginPath(); x.rect(x0, 0, x1 - x0, BAND * dpr); x.clip();
      x.fillStyle = COL.blue; x.fillText((sp.part.lock ? '🔒 ' : '') + sp.part.name + (sp.part.reps > 1 ? ' ' + (sp.rep + 1) + '/' + sp.part.reps : ''), x0 + 4 * dpr, (BAND / 2 + 1) * dpr);
      x.restore();
    });
    // the frames
    x.textAlign = 'center';
    var every = cw >= 16 * dpr ? 1 : cw >= 4 * dpr ? 5 : 20, pk = picked(), ra = pk ? pk.a : -1, rb = pk ? pk.b : -1;
    for (var i = 0; i < n; i++) {
      var xx = 2 * dpr + i * cw;
      x.fillStyle = i === at ? COL.yellow : (i >= ra && i <= rb) ? (pk.inPart ? 'rgba(255,90,70,.55)' : 'rgba(255,229,41,.45)') : 'rgba(255,255,255,.12)'; x.fillRect(xx + 1 * dpr, top, Math.max(1, cw - 2 * dpr), h - top - 7 * dpr);
      if (flat[i].path) { x.fillStyle = 'rgba(255,229,41,.75)'; x.fillRect(xx, h - 5 * dpr, cw, 3 * dpr); }
      if ((i + 1) % every === 0 || i === 0 || i === at) { x.fillStyle = i === at ? COL.blue : 'rgba(255,255,255,.8)'; if (cw >= 10 * dpr || i === at) x.fillText(String(i + 1), xx + cw / 2, top + (h - top - 7 * dpr) / 2); }
    }
    // joins that don't match: a red ! at the join
    x.font = 'bold ' + (13 * dpr) + 'px Georgia, serif';
    joins().forEach(function (j) {
      if (j.ok) return; var xx = 2 * dpr + j.at * cw;
      x.fillStyle = RED; x.fillRect(xx - 1 * dpr, top, 2 * dpr, h - top - 7 * dpr);
      x.beginPath(); x.arc(xx, top + 8 * dpr, 7 * dpr, 0, Math.PI * 2); x.fill(); x.fillStyle = '#fff'; x.fillText('!', xx, top + 8 * dpr);
    });
    fr.textContent = 'Frame ' + (at + 1) + ' of ' + n;
  }
  function filmAt(e) { var r = film.getBoundingClientRect(), n = flat.length, cw = Math.min(34, (r.width - 4) / n); return { i: Math.max(0, Math.min(n - 1, Math.floor((e.clientX - r.left - 2) / cw))), band: e.clientY - r.top < BAND + 1 }; }
  var filmDrag = false;
  film.addEventListener('mousedown', function (ev) {
    stop(); noteOverride = '';
    var h = filmAt(ev), e = flat[h.i];
    if (h.band && e.part) {   // (a part's label: to its first frame, and its controls)
      var first = h.i; while (first > 0 && flat[first - 1].part === e.part && flat[first - 1].rep === e.rep) first--;
      range = null; go(first); return;
    }
    if (ev.shiftKey) { if (rangeFrom == null) rangeFrom = cur; range = { a: rangeFrom, b: h.i }; go(h.i, true); return; }
    range = null; rangeFrom = h.i; filmDrag = { from: h.i }; go(h.i);
  });
  // dragging across it picks the run from where it was pressed (either way); a plain click only goes to the frame
  window.addEventListener('mousemove', function (ev) { if (!filmDrag) return; var i = filmAt(ev).i; if (i !== filmDrag.from || range) range = { a: filmDrag.from, b: i }; go(i, true); });
  window.addEventListener('mouseup', function () { filmDrag = null; });
  function go(i, keepRange) { var c = Math.max(0, Math.min(flat.length - 1, i)); if (c !== cur) { selPt = null; noteOverride = ''; } if (!keepRange) range = null; cur = c; draw(); syncUI(); }

  /* ---------- playing: smooth, at the screen's rate ---------- */
  var last = 0;
  function play() { if (cur >= flat.length - 1) cur = 0; playT = cur / FPS; playing = true; playBtn.textContent = 'Stop'; last = 0; requestAnimationFrame(tick); }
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
  // what a string point can stick to here: a finger, a point of the maker's, the yoyo's second point or its middle
  function stickAt(p) {
    var e = E(), w = TP.world(e), best = null, bd = 14 / U;
    TP.pointIds(e.f).forEach(function (id) { var q2 = w.pt(id); if (!q2) return; var d = Math.hypot(q2.x - p.x, q2.y - p.y); if (d < bd) { bd = d; best = { a: FINGERS[id] ? { f: id } : { p: id }, pos: q2 }; } });
    if (best) return best;
    // the yoyo's three points (its middle, just right of it, its lower point): the nearest, close by; else its middle
    var yb = null, yd = 12 / U; [1, 3, 2].forEach(function (n) { var q2 = w.yoPt(n), d = Math.hypot(q2.x - p.x, q2.y - p.y); if (d < yd) { yd = d; yb = { a: { yo: n }, pos: q2 }; } });
    if (yb) return yb;
    if (near(e.yo, p, 24)) return { a: { yo: 1 }, pos: e.yo };
    return null;
  }
  function allFrames(fn) { TP.framesOf(trick.blocks, fn); }
  function newId() { var n = 0; allFrames(function (f) { (f.strings || []).forEach(function (s) { var m = /^s(\d+)$/.exec(s.id); if (m) n = Math.max(n, +m[1]); }); }); return 's' + (n + 1); }
  function newPointId() { var n = 0; allFrames(function (f) { Object.keys(f.points || {}).forEach(function (id) { var m = /^P(\d+)$/.exec(id); if (m) n = Math.max(n, +m[1]); }); }); return 'P' + (n + 1); }
  function maxIn(re, list) { var n = 0; function walk(bs) { bs.forEach(function (b) { var m = re.exec(b.id || ''); if (m) n = Math.max(n, +m[1]); if (b.blocks) walk(b.blocks); }); } walk(list); return n; }
  var pidN = 0;
  function newPid() { pidN = Math.max(pidN, maxIn(/^p(\d+)$/, trick.blocks)) + 1; return 'p' + pidN; }
  function newPartId() { return 'part' + (maxIn(/^part(\d+)$/, trick.blocks) + 1); }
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
  // a string's point under the pointer (the picked string's first); ones on the yoyo only with Shift
  function pointAt(p, shift) {
    var e = E(), list = e.f.strings.slice().sort(function (a, b) { return (b.id === selS) - (a.id === selS); }), out = null;
    list.some(function (s) {
      var pos = TP.resolve(e, s), vis = TP.shownIdx(s, -1);
      return vis.some(function (i) { if (s.pts[i].yo && !shift) return false; if (near(pos[i], p, 10)) { out = { s: s, i: i }; return true; } return false; });
    });
    return out;
  }
  function removePoint(id, i) {
    var s = findS(E().f, id); if (!s || s.pts.length <= 2) return false;
    change(function () { var s2 = findS(E().f, id); decode(E(), s2); s2.pts.splice(i, 1); encodeAll(E(), s2); selPt = null; });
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
    });
  }
  cv.addEventListener('contextmenu', function (e) { if (window.ARCADE.tab === 'lab') e.preventDefault(); });
  cv.addEventListener('mousedown', function (ev) {
    if (window.ARCADE.tab !== 'lab') return;
    stop(); noteOverride = '';
    var p = evPoint(ev), e = E();
    if (ev.button !== 0 && ev.button !== 2) return;
    if (locked(e)) { lockNote(e); return; }
    if (ev.button === 2) { var hit = pointAt(p, true); if (hit) { selS = hit.s.id; removePoint(hit.s.id, hit.i); } return; }
    if (tool === 'string') {
      var st = stickAt(p), a = st ? { a: st.a, pos: st.pos } : { a: rnd(p), pos: rnd(p) };
      if (!newStr) { newStr = a; draw(); return; }
      var a0 = newStr.a, id = newId(); newStr = null;
      // on this frame and every frame after it (its ends stuck where they're stuck: one on the yoyo follows the yoyo)
      change(function () { laterFrames(function (x) { var s = { id: id, mode: 'taut', front: false, pts: [clone(a0), clone(a.a)] }; x.f.strings.push(s); encodeAll(x, s); }); selS = id; });
      return;
    }
    if (tool === 'path') {
      if (redrawing) { pathRaw = [rnd(redrawing.start), p]; draw(); return; }
      pathRaw = [rnd(e.yo), p]; draw(); return;
    }
    if (tool === 'ride') {
      var on = stringNear(p, 12);
      if (!on) { noteOverride = 'Click on a string: the riding point goes there.'; syncUI(); return; }
      var rp = newPointId();
      change(function () { var first = true; laterFrames(function (x) { x.f.points = x.f.points || {}; var v = { ride: { s: on.s, at: Math.round(on.at * 1000) / 1000 }, x: Math.round(on.pos.x), y: Math.round(on.pos.y) }; if (first) { v.key = true; first = false; } x.f.points[rp] = v; }); selPoint = rp; });
      noteOverride = 'Point ' + rp + ' rides string ' + on.s + ' from this frame on. Strings can stick to it; with Move points, drag it along the string, or well away to detach it.'; syncUI(); return;
    }
    if (tool === 'points') {
      var ph = pointHit(p);
      if (ph) {
        beginEdit(); selPoint = ph; var v0 = (e.f.points || {})[ph];
        drag = { kind: 'point', id: ph, moved: false, rideS: v0 && v0.ride ? v0.ride.s : null }; syncUI(); draw(); return;
      }
      var np = newPointId();   // (empty space: a new point, on this frame and every one after it)
      change(function () { var first = true; laterFrames(function (x) { x.f.points = x.f.points || {}; var v = rnd(p); if (first) { v.key = true; first = false; } x.f.points[np] = v; }); selPoint = np; });
      return;
    }
    // pose: a string's point (dragged off what it's stuck to once it moves), the yoyo, or a string (grabbed where it's
    // pressed: a new point there)
    var pt = pointAt(p, ev.shiftKey);
    if (pt) { beginEdit(); selS = pt.s.id; selPt = { id: pt.s.id, i: pt.i }; decode(e, pt.s); drag = { kind: 'pt', id: pt.s.id, i: pt.i, moved: false }; syncUI(); draw(); return; }
    if (near(e.yo, p, 26)) { beginEdit(); drag = { kind: 'yo', dx: e.yo.x - p.x, dy: e.yo.y - p.y }; return; }
    var sa = stringAt(p);
    if (sa) { beginEdit(); selS = sa.s.id; decode(e, sa.s); sa.s.pts.splice(sa.at, 0, rnd(p)); selPt = { id: sa.s.id, i: sa.at }; drag = { kind: 'pt', id: sa.s.id, i: sa.at, made: true }; syncUI(); draw(); return; }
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
  window.addEventListener('mouseup', function () {
    if (pathRaw) { var raw = pathRaw; pathRaw = null; pathDone(raw); return; }
    if (!drag) return;
    var d = drag, e = E(); drag = null;
    if (d.kind === 'pt') {
      var s = findS(e.f, d.id);
      if (s) {
        if (snapTo) s.pts[d.i] = snapTo.a;   // (dropped on a finger, a point or the yoyo: stuck to it)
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
  function pathDone(raw) {
    if (raw.length < 3) { draw(); return; }
    var o = raw[0], rel = raw.map(function (p) { return [Math.round(p.x - o.x), Math.round(p.y - o.y)]; });
    if (redrawing) { var b0 = redrawing.block; redrawing = null; change(function () { b0.pts = rel; TP.remap(b0, TP.timing(b0.pts, b0.speed, b0).length); }); return; }
    var e = E(), base = clone(e.f); delete base.yo; delete base.nudge; delete base.u;
    Object.keys(base.points || {}).forEach(function (id) { delete base.points[id].key; });
    var n = TP.timing(rel, pathSpeed).length;
    // drawn from the middle of a path: that path ends here, and the new one replaces the rest of it (the user,
    // 2026-12-21); the poses on the rest go onto the new path's frames, spread by how far along they were
    if (e.path && e.k < e.path.frames.length - 1) {
      var A = e.path, k = e.k, AL = A.pts.map(function (p) { return { x: p[0], y: p[1] }; }), here = TP.nearestOn(AL, TP.timing(A.pts, A.speed, A)[k]);
      var keep = A.frames.slice(0, k + 1), rest = A.frames.slice(k + 1);
      var nb = { type: 'path', id: newPid(), pts: rel, speed: pathSpeed, frames: rest.map(function (f, j) { var c = clone(f); c.u = (j + 1) / rest.length; delete c.nudge; return c; }) };
      TP.remap(nb, n, base);
      change(function () {
        A.pts = cutAt(A.pts, here ? here.at : 1);
        A.frames = keep.map(function (f, j) { f.u = (j + 1) / keep.length; return f; }); TP.remap(A, TP.timing(A.pts, A.speed, A).length);
        e.list.splice(e.li + 1, 0, nb);
      });
      return landOn(nb, 'Path ' + A.id + ' now ends here, and path ' + nb.id + ' replaces the rest of it (Undo brings it back)');
    }
    // a path right after this frame: the new one replaces it (its poses spread over the new frames, as for a speed change)
    var next = e.list[e.li + 1];
    if (next && next.type === 'path') {
      change(function () { next.pts = rel; next.speed = pathSpeed; TP.remap(next, n); });
      return landOn(next, 'Path ' + next.id + ' replaced, its poses carried onto the new frames (Undo brings the old one back)');
    }
    var blk = { type: 'path', id: newPid(), pts: rel, speed: pathSpeed, frames: [] };
    TP.remap(blk, n, base);
    change(function () { e.list.splice(e.li + 1, 0, blk); });
    landOn(blk, 'Path ' + blk.id);
  }
  // after drawing: on the path's last frame, saying what happened
  function landOn(b, what) {
    var lastI = cur; flat.forEach(function (x, i) { if (x.path === b) lastI = i; }); cur = lastI;
    noteOverride = what + ': ' + b.frames.length + ' frames. Pose the strings in each (← → to step), change its speed below, or draw on from here.';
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
    change(function () { b.speed = v; TP.remap(b, TP.timing(b.pts, v, b).length); });
    if (u != null) { var best = cur, bd = 9; flat.forEach(function (x, i) { if (x.path === b && Math.abs(x.f.u - u) < bd) { bd = Math.abs(x.f.u - u); best = i; } }); cur = best; draw(); syncUI(); }
  }

  /* ---------- parts ---------- */
  function renamePaths(b) { if (b.type === 'path') b.id = newPid(); (b.blocks || []).forEach(renamePaths); }
  function topPart(e) { return e.part ? e.part : null; }
  function partIndex(pt) { return trick.blocks.indexOf(pt); }
  function picked() {
    if (!range) return null;
    var a = Math.min(range.a, range.b), b = Math.max(range.a, range.b), inPart = false;
    for (var i = a; i <= b; i++) if (flat[i].part) inPart = true;
    return { a: a, b: b, inPart: inPart };
  }
  // a path split in two after its frame k: its frames up to k stay, the rest go to a new path right after it; the yoyo
  // keeps going across the split (no ease out before it or in after it). Returns the new path
  function splitPath(A, list, k) {
    var tm = TP.timing(A.pts, A.speed, A), here = TP.nearestOn(A.pts.map(function (p) { return { x: p[0], y: p[1] }; }), tm[k]), at = here ? here.at : 1;
    var c = [0], i; for (i = 1; i < A.pts.length; i++) c.push(c[i - 1] + Math.hypot(A.pts[i][0] - A.pts[i - 1][0], A.pts[i][1] - A.pts[i - 1][1]));
    var cutP = cutAt(A.pts, at), O = cutP[cutP.length - 1], want = c[c.length - 1] * at, p2 = [[0, 0]];
    for (i = 1; i < A.pts.length; i++) if (c[i] > want) p2.push([A.pts[i][0] - O[0], A.pts[i][1] - O[1]]);
    var keep = A.frames.slice(0, k + 1), rest = A.frames.slice(k + 1);
    var B = { type: 'path', id: newPid(), pts: p2.length > 1 ? p2 : [[0, 0], [0, 0]], speed: A.speed, easeIn: false, easeOut: A.easeOut, frames: rest.map(function (f, j) { f.u = (j + 1) / rest.length; return f; }) };
    A.pts = cutP; A.easeOut = false; A.frames = keep.map(function (f, j) { f.u = (j + 1) / keep.length; return f; });
    [A, B].forEach(function (P) { var n = TP.timing(P.pts, P.speed, P).length; if (n !== P.frames.length) TP.remap(P, n); });   // (the same number of frames: kept as they are)
    list.splice(list.indexOf(A) + 1, 0, B);
    return B;
  }
  function makePart() {
    var pk = picked() || { a: cur, b: cur, inPart: !!flat[cur].part };
    if (pk.inPart) { noteOverride = 'A part can’t hold another part: pick frames outside the parts.'; syncUI(); return; }
    var n = trick.blocks.filter(function (x) { return x.type === 'part'; }).length;
    ask({ text: 'Name the part (frames ' + (pk.a + 1) + '–' + (pk.b + 1) + '):', value: 'Part ' + (n + 1), yes: 'Make part', max: 30, after: q('[data-v="partrow"]'), onYes: function (name) {
      name = name.slice(0, 30) || 'Part ' + (n + 1);
      var used = []; trick.blocks.forEach(function (x) { if (x.type === 'part') used.push(x.color || 0); });
      var color = 0; while (used.indexOf(color) >= 0 && color < PART_COLS.length) color++;
      change(function () {
        // (a pick that starts or ends partway along a path: the path split there, so the part is just those frames)
        var ea = flat[pk.a], eb = flat[pk.b], first = ea.path || trick.blocks[ea.top], last = eb.path || trick.blocks[eb.top];
        if (eb.path && eb.k < eb.path.frames.length - 1) splitPath(eb.path, trick.blocks, eb.k);
        if (ea.path && ea.k > 0) { var nb = splitPath(ea.path, trick.blocks, ea.k - 1); if (last === ea.path) last = nb; first = nb; }
        var t0 = trick.blocks.indexOf(first), t1 = trick.blocks.indexOf(last);
        var inner = trick.blocks.splice(t0, t1 - t0 + 1); trick.blocks.splice(t0, 0, { type: 'part', id: newPartId(), name: name, lock: false, reps: 1, color: color % PART_COLS.length, blocks: inner }); range = null; rangeFrom = null;
      });
    } });
  }
  function removePart(pt) {
    var i = partIndex(pt); if (i < 0) return;
    change(function () {
      var out = []; for (var r = 0; r < Math.max(1, pt.reps || 1); r++) pt.blocks.forEach(function (b) { var c = r ? clone(b) : b; if (r) renamePaths(c); out.push(c); });   // (linked repeats: each its own frames now)
      trick.blocks.splice.apply(trick.blocks, [i, 1].concat(out));
    });
  }
  function copyPart(pt) {
    var i = partIndex(pt); if (i < 0) return;
    change(function () { var c = clone(pt); c.id = newPartId(); c.name = pt.name + ' copy'; c.lock = false; c.color = ((pt.color || 0) + 1) % PART_COLS.length; c.blocks.forEach(renamePaths); trick.blocks.splice(i + 1, 0, c); });
  }
  function matchJoin(pt) {
    if (pt.lock) { noteOverride = 'Unlock “' + pt.name + '” to match its join.'; syncUI(); return; }
    var j = null; joins().forEach(function (x) { if (x.part === pt && x.kind === 'join') j = x; });
    if (!j) return;
    var F = flat[j.at], prev = flat[j.at - 1];
    change(function () {
      F.f.strings = clone(prev.f.strings); F.f.points = clone(prev.f.points || {});
      Object.keys(F.f.points).forEach(function (id) { F.f.points[id].key = true; });
      if (!F.path) F.f.yo = rnd(prev.yo);
    });
  }

  /* ---------- Submit to Trick Library (the buddha-1v1 Worker keeps them for the owner's review) ---------- */
  var SRV = (window.B1V1_SERVER || 'wss://buddha-1v1.tyler-vno.workers.dev/ws').replace(/^ws/, 'http').replace(/\/ws$/, ''), LAB_BYTES = 300000, LAB_PENDING = 3;
  var NAME_RE = /^[A-Za-z0-9 ._!?-]{1,12}$/;   // (a username, as for ZIP, Buddha 1v1 and the chat)
  function cid() { try { var id = localStorage.getItem('b1v1Id'); if (!id) { id = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('b1v1Id', id); } return id; } catch (e) { return ''; } }
  function username() { try { return localStorage.getItem('b1v1Name') || localStorage.getItem('zipName') || ''; } catch (e) { return ''; } }
  function setUsername(n) { try { localStorage.setItem('b1v1Name', n); localStorage.setItem('zipName', n); } catch (e) {} }
  var subForm = q('[data-v="subform"]'), subsRow = q('[data-v="subs"]'), mine = [];
  function openSubmit() {
    if (subForm.style.display !== 'none') { subForm.style.display = 'none'; return; }
    var u = username();
    subForm.innerHTML = '<span class="lbl">Submit to Trick Library</span>' +
      '<label>Trick name <input type="text" data-v="sname" maxlength="40"></label>' +
      '<label title="Who invented the trick (often not who animated it)">Invented by <input type="text" data-v="sinv" maxlength="40"></label>' +
      (u ? '<span class="soft">Animation credit: <b style="color:var(--yellow)"></b></span>' : '<label title="Your username for ZIP, Buddha 1v1 and the chat; it’s the animation credit">Your username <input type="text" data-v="suser" maxlength="12" placeholder="pick one"></label>') +
      btn('ssend', 'Send') + btn('scancel', 'Cancel');
    if (u) subForm.querySelector('b').textContent = u;
    subForm.querySelector('[data-v="sname"]').value = entry(curId).name === 'Untitled trick' ? '' : entry(curId).name;
    subForm.style.display = ''; subForm.querySelector('[data-v="sname"]').focus();
  }
  function sayErr(t) { noteOverride = t; syncUI(); }
  var WHY = { name: 'Give the trick a name (up to 40 letters).', inventor: 'Say who invented the trick (up to 40 letters).', user: 'A username is 1–12 letters, numbers, spaces or . _ ! ? -',
    rude: 'Those words aren’t allowed: please choose others.', big: 'This trick is too big to send. Try fewer frames.', pending: 'You already have ' + LAB_PENDING + ' tricks waiting for review. Send this one once one of those has been reviewed.',
    banned: 'This browser can’t send tricks.', bad: 'That trick couldn’t be read. Try again.' };
  function sendSubmit() {
    var name = (subForm.querySelector('[data-v="sname"]').value || '').trim(), inv = (subForm.querySelector('[data-v="sinv"]').value || '').trim();
    var uIn = subForm.querySelector('[data-v="suser"]'), user = uIn ? (uIn.value || '').trim() : username();
    if (!name) return sayErr(WHY.name);
    if (!inv) return sayErr(WHY.inventor);
    if (!NAME_RE.test(user)) return sayErr(uIn ? 'Pick a username for the animation credit: ' + WHY.user.charAt(0).toLowerCase() + WHY.user.slice(1) : WHY.user);
    var body = JSON.stringify(trick);
    if (body.length > LAB_BYTES) return sayErr('This trick is too big to send (' + Math.ceil(body.length / 1024) + ' KB; the most is ' + Math.floor(LAB_BYTES / 1024) + ' KB). Try fewer frames.');
    if (mine.filter(function (x) { return x.status === 'pending'; }).length >= LAB_PENDING) return sayErr(WHY.pending);
    sayErr('Sending…');
    fetch(SRV + '/lab/submit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: name, inventor: inv, user: user, cid: cid(), trick: body }) })
      .then(function (r) { return r.json(); })
      .then(function (o) {
        if (!o || !o.ok) return sayErr(WHY[o && o.err] || 'It couldn’t be sent. Try again in a moment.');
        if (uIn) setUsername(user);
        subForm.style.display = 'none';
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

  /* ---------- buttons and keys ---------- */
  function deleteString() {
    if (guard()) return;
    var id = selS; if (!id) return;
    ask({ text: 'Delete string ' + id + ' from this frame on?', yes: 'Delete', after: q('[data-v="strrow"]'), onYes: function () {
      selS = null; selPt = null;
      change(function () { laterFrames(function (x) { x.f.strings = x.f.strings.filter(function (s) { return s.id !== id; }); }); });
    } });
  }
  function deleteSelected() {
    if ((tool === 'points' || tool === 'ride') && selPoint) { deletePoint(selPoint); return true; }
    if (selPt) { if (guard()) return true; if (removePoint(selPt.id, selPt.i)) return true; }
    if (selS) { deleteString(); return true; }
    return false;
  }
  function download(name, text) {
    var a = document.createElement('a'), url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }
  tools.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-a]'); if (!b) return;
    var a = b.getAttribute('data-a'), e = E(), pt = topPart(e); noteOverride = '';
    if (a === 'play') { if (playing) stop(); else play(); }
    else if (a === 'back') { stop(); go(cur - 1); } else if (a === 'fwd') { stop(); go(cur + 1); }
    // My tricks
    else if (a === 'tnew') { if (index.list.length >= MAX) addEntry('', null); else ask({ text: 'Name the new trick:', value: '', yes: 'Start it', after: b.closest('.arc-tlrow'), onYes: function (n) { addEntry(n || 'Untitled trick', blank()); } }); }
    else if (a === 'tren') ask({ text: 'Rename this trick:', value: entry(curId).name, yes: 'Rename', after: b.closest('.arc-tlrow'), onYes: function (n) { if (n) { entry(curId).name = n.slice(0, 40); save(); syncUI(); } } });
    else if (a === 'tdup') addEntry(entry(curId).name + ' copy', clone(trick));
    else if (a === 'tdel') ask({ text: 'Delete “' + entry(curId).name + '” for good? (Export it first to keep a copy.)', yes: 'Delete', after: b.closest('.arc-tlrow'), onYes: function () {
      var i = index.list.indexOf(entry(curId)); lsDel(tkey(curId)); index.list.splice(i, 1);
      if (!index.list.length) { var id = newEntryId(); index.list.push({ id: id, name: 'Untitled trick', updated: Date.now() }); lsSet(tkey(id), JSON.stringify(blank())); }
      var to = index.list[Math.min(i, index.list.length - 1)].id; curId = to; trick = readTrick(to); lsSet(IDX, JSON.stringify(index));
      openTrick(to);
    } });
    else if (a === 'texp') download((entry(curId).name.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') || 'trick') + '.json', JSON.stringify({ format: 'drqbellcurve-trick', name: entry(curId).name, trick: trick }));
    else if (a === 'timp') { impFile.value = ''; impFile.click(); }
    // frames
    else if (a === 'add') {
      if (guard()) return;
      var after = e.path ? e.path.frames.length - 1 - e.k : 0, src = flat[cur + after], f = clone(src.f);   // (from a path's frame: after the path)
      delete f.u; delete f.nudge; f.yo = rnd(src.yo); Object.keys(f.points || {}).forEach(function (id) { delete f.points[id].key; });
      change(function () { src.list.splice(src.li + 1, 0, { type: 'pose', frame: f }); cur = cur + after + 1; });
      if (after) { noteOverride = 'Added after the end of path ' + e.path.id + '.'; syncUI(); }
    }
    else if (a === 'del') { if (guard()) return; if (!e.path && flat.length > 1) change(function () { e.list.splice(e.li, 1); if (e.part && !e.part.blocks.length) trick.blocks.splice(partIndex(e.part), 1); }); }
    else if (a.indexOf('t-') === 0) { tool = a.slice(2); newStr = null; redrawing = null; syncUI(); draw(); }
    // strings
    else if (a === 'm-taut' || a === 'm-slack') { var m = a.slice(2); fromHere(function (s) { s.mode = m; }); }
    else if (a === 'front') { var f0 = !findS(e.f, selS).front; fromHere(function (s) { s.front = f0; }); }
    else if (a === 'sdel') deleteString();
    else if (a === 'ptdel') deletePoint(selPoint);
    // paths
    else if (a === 'redraw') { if (guard()) return; tool = 'path'; redrawing = redrawing ? null : { block: e.path, id: e.path.id, start: e.start }; syncUI(); draw(); }
    else if (a === 'pdel') { if (guard()) return; ask({ text: 'Delete path ' + e.path.id + ' and its frames?', yes: 'Delete', after: q('[data-v="pathrow"]'), onYes: function () { change(function () { e.list.splice(e.li, 1); if (e.part && !e.part.blocks.length) trick.blocks.splice(partIndex(e.part), 1); if (!trick.blocks.length) trick = blank(); }); } }); }
    // parts
    else if (a === 'mkpart') makePart();
    else if (a === 'unpick') { range = null; rangeFrom = null; syncUI(); draw(); }
    else if (a === 'plock' && pt) change(function () { pt.lock = !pt.lock; });
    else if (a === 'pren' && pt) ask({ text: 'Rename the part:', value: pt.name, yes: 'Rename', max: 30, after: q('[data-v="partrow"]'), onYes: function (n) { if (n) change(function () { pt.name = n.slice(0, 30); }); } });
    else if (a === 'pcopy' && pt) copyPart(pt);
    else if (a === 'prem' && pt) ask({ text: 'Remove the part “' + pt.name + '”? Its frames stay.', yes: 'Remove', after: q('[data-v="partrow"]'), onYes: function () { removePart(pt); } });
    else if (a === 'askyes') askDone(true); else if (a === 'askno') askDone(false);
    else if (a === 'match' && pt) matchJoin(pt);
    else if (a === 'submit') openSubmit();
    else if (a === 'ssend') sendSubmit();
    else if (a === 'scancel') { subForm.style.display = 'none'; noteOverride = ''; syncUI(); }
    else if (a === 'undo') undoIt(); else if (a === 'redo') redoIt();
    b.blur();
  });
  tools.addEventListener('change', function (ev) {
    var v = ev.target.getAttribute('data-v'), e = E();
    if (v === 'onion') { onion = ev.target.checked; draw(); }
    else if (v === 'mytricks') openTrick(ev.target.value);
    else if (v === 'thisspeed' && e.path) { if (guard()) { syncUI(); return; } setPathSpeed(e.path, +ev.target.value); }
    else if (v === 'reps' && e.part) { var n = Math.max(1, Math.min(20, Math.round(+ev.target.value) || 1)), pt = e.part; if (pt.lock) { lockNote(e); return; } change(function () { pt.reps = n; }); }
    else if (v === 'impfile') {
      var file = ev.target.files && ev.target.files[0]; if (!file) return;
      if (file.size > 1500000) { noteOverride = 'That file is too big to be a trick.'; syncUI(); return; }
      var rd = new FileReader();
      rd.onload = function () {
        var obj = null; try { obj = JSON.parse(rd.result); } catch (e2) {}
        var t = obj && TP.convert(obj.trick || obj);
        if (!t) { noteOverride = 'That file isn’t a trick from the Trick Laboratory.'; syncUI(); return; }
        addEntry(String((obj && obj.name) || file.name.replace(/\.json$/i, '')).slice(0, 40) || 'Imported trick', t);
      };
      rd.readAsText(file);
    }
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
    // a letter for each button (none while Ctrl, Alt or Cmd is held)
    if (!mod && !ev.altKey && key.length === 1) {
      var L = key.toLowerCase(), act = { p: 't-pose', d: 't-path', s: 't-string', m: 't-points', r: 't-ride', n: 'add', t: 'm-taut', l: 'm-slack', f: 'front' }[L];
      if (L === 'o') { ev.preventDefault(); onion = !onion; q('[data-v="onion"]').checked = onion; draw(); return; }
      if (act) { var bt = q('[data-a="' + act + '"]'); ev.preventDefault(); if (bt && !bt.disabled) bt.click(); else if (/^m-|front/.test(act)) { noteOverride = 'Pick a string first (click it).'; syncUI(); } return; }
    }
    if (key === 'ArrowLeft') { ev.preventDefault(); stop(); go(cur - 1); }
    else if (key === 'ArrowRight') { ev.preventDefault(); stop(); go(cur + 1); }
    else if (key === ' ') { ev.preventDefault(); if (playing) stop(); else play(); }
    else if (key === 'Escape') { newStr = null; selS = null; selPt = null; selPoint = null; redrawing = null; range = null; rangeFrom = null; syncUI(); draw(); }
  });
  window.addEventListener('resize', draw);
  if (BASE.pic && !ready(BASE.pic)) BASE.pic.addEventListener('load', draw);
  save();
  syncUI();
  setTimeout(draw, 100);
  window.TRICK_LAB = { trick: function () { return trick; }, setTrick: function (x) { change(function () { trick = TP.convert(x) || x; cur = 0; selS = null; selPt = null; }); }, cur: function () { return cur; },
    go: function (i) { stop(); go(i); }, flat: function () { return flat; }, view: VIEW, playing: function () { return playing; }, playT: function () { return playT; },
    index: function () { return index; }, open: openTrick, range: function (a, b) { rangeFrom = a; range = { a: a, b: b }; syncUI(); draw(); }, joins: joins };
})();
