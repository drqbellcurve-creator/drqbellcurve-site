/* Trick player: the Trick Laboratory's tricks (stop motion), worked out and played smoothly. Shared by the Laboratory
   (js/trick-lab.js) and, next, the Trick Library, so both play a trick the same way.
   A trick (version 4, the user's changes of 2026-12-21):
     { v: 4, char: 'zip', blocks: [ block, ... ] }   in time order; every trick is 12 posed frames a second
     a block is a posed frame:  { type: 'pose', frame: FRAME (with yo: { x, y }) }
              or a drawn path:  { type: 'path', id: 'p1', pts: [[dx, dy] ...] (from where the yoyo starts it), speed: 1, easeIn?, easeOut?,
                                  frames: [ FRAME + { u (0 to 1: how far along, in time), i (its place in the path's timing), nudge?: { x, y } } ], n }
                 or a part:     { type: 'part', id: 'part1', name, lock, reps (1, or more for linked repeats), color,
                                  blocks: [ pose and path blocks ] }   (linked repeats: the same blocks played reps times)
       a path's frames have no yo: it's worked out from the path, its speed (1 = the existing tricks' pace) and its ease
       in and out, starting wherever the yoyo is in the frame before. Change its speed or shape and only its own frames
       are remade, the poses on them spread over the new length by u.
     FRAME = { points: { K: { x, y, key? }, P1: { x, y, key? } | { ride: { s: 's2', at: 0.4 }, x, y, key? } },
               strings: [{ id, mode: 'taut' | 'slack', front, pts: [ point ... ] }] }
       points: the six fingers (only when moved; otherwise where they always are) and the maker's own points P1, P2…;
       a point riding a string is at `at` (0 to 1) of the way along it (x, y: where it was, if the string's gone);
       key marks the frame it was moved on (a move carries on to later frames until the next key).
     a string's point: { f: 'K' } (stuck to a finger), { p: 'P1' } (stuck to a point of the maker's), { yo: 1..5 } (the
       yoyo's five points: its middle, two thirds down to its bottom edge, just right of its middle, its right edge, its top edge), or free: { u, v } along and
       across the line between the stuck points either side of it (so a slack shape follows its string), { dx, dy,
       side: 'a' | 'b' } from the one stuck point beside it, or { x, y } (nothing stuck either side).
   All in the character picture's pixels (896 x 1200). */
(function () {
  'use strict';
  // the yoyo's five points (the user, 2026-12-21), placed by the yoyo picture's own edges (straight up, right and down
  // from its middle, in picture pixels: the red yoyo's 83, 77 and 80; setYoShape() for the yoyo picked): 1 its middle;
  // 2 two thirds of the way down to its bottom edge; 3 just right of its middle; 4 just inside its right edge; 5 just
  // inside its top edge
  var FPS = 12, SPEED = 1100, N_BLEND = 48, SPRITE = { w: 178, h: 194 }, YS = { up: 83, right: 77, down: 80 };
  function yoOff(n) { return n === 2 ? [0, Math.round(YS.down * 2 / 3)] : n === 3 ? [Math.round(YS.right * 0.36), 0] : n === 4 ? [Math.round(YS.right * 0.92), 0] : n === 5 ? [0, -Math.round(YS.up * 0.88)] : [0, 0]; }
  function setYoShape(sh) { if (sh && sh.up > 10 && sh.right > 10 && sh.down > 10) YS = { up: sh.up, right: sh.right, down: sh.down }; }
  // a yoyo picture's edges straight up, right and down from its middle, in picture pixels, as it's drawn (the red one at
  // its own size; a Collection one fitted to the same box, a touch bigger): measured once per picture
  var shapes = {};
  function measureYo(img, isRed) {
    if (!img || !img.naturalWidth) return null;
    if (shapes[img.src]) return shapes[img.src];
    try {
      var nw = img.naturalWidth, nh = img.naturalHeight, c = document.createElement('canvas'); c.width = nw; c.height = nh;
      var x = c.getContext('2d'); x.drawImage(img, 0, 0); var d = x.getImageData(0, 0, nw, nh).data, cx = Math.floor(nw / 2), cy = Math.floor(nh / 2);
      function a(px, py) { return d[(py * nw + px) * 4 + 3]; }
      var top = cy, bot = cy, right = cx; for (var y = 0; y < nh; y++) if (a(cx, y) > 128) { top = y; break; }
      for (var y2 = nh - 1; y2 >= 0; y2--) if (a(cx, y2) > 128) { bot = y2; break; }
      for (var x2 = nw - 1; x2 >= 0; x2--) if (a(x2, cy) > 128) { right = x2; break; }
      var sc = isRed ? SPRITE.w / nw : Math.min(SPRITE.w / nw, SPRITE.h / nh) * 1.05;
      return (shapes[img.src] = { up: (cy - top) * sc, right: (right - cx) * sc, down: (bot - cy) * sc });
    } catch (e) { return null; }
  }
  var FINGERS = { K: { x: 240, y: 641 }, B: { x: 190, y: 700 }, W: { x: 291, y: 712 }, NI: { x: 786, y: 593 }, J: { x: 718, y: 550 }, M: { x: 770, y: 648 } };
  function P(a) { return Array.isArray(a) ? { x: a[0], y: a[1] } : { x: a.x, y: a.y }; }
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function lerp(a, b, f) { return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }; }
  function stuck(p) { return !!(p && (p.f || p.p || p.yo)); }

  /* ---------- lines ---------- */
  function catmull(P2) {
    if (P2.length < 3) return P2;
    var out = [P2[0]];
    for (var i = 0; i < P2.length - 1; i++) {
      var p0 = P2[Math.max(i - 1, 0)], p1 = P2[i], p2 = P2[i + 1], p3 = P2[Math.min(i + 2, P2.length - 1)];
      for (var k = 1; k <= 10; k++) {
        var u = k / 10, c = function (a, b, cc, d) { return 0.5 * (2 * b + (-a + cc) * u + (2 * a - 5 * b + 4 * cc - d) * u * u + (-a + 3 * b - 3 * cc + d) * u * u * u); };
        out.push({ x: c(p0.x, p1.x, p2.x, p3.x), y: c(p0.y, p1.y, p2.y, p3.y) });
      }
    }
    return out;
  }
  function cumul(L) { var c = [0]; for (var i = 1; i < L.length; i++) c.push(c[i - 1] + dist(L[i - 1], L[i])); return c; }
  // the place `at` (0 to 1) of the way along a line
  function along(L, at) {
    if (!L || !L.length) return null;
    if (L.length < 2) return { x: L[0].x, y: L[0].y };
    var c = cumul(L), tot = c[c.length - 1], want = tot * Math.max(0, Math.min(1, at)), j = 1;
    while (j < L.length - 1 && c[j] < want) j++;
    var d = c[j] - c[j - 1], u = d ? Math.max(0, Math.min(1, (want - c[j - 1]) / d)) : 0;
    return lerp(L[j - 1], L[j], u);
  }
  // the nearest place on a line to p: { at, pos, d }
  function nearestOn(L, p) {
    if (!L || L.length < 2) return null;
    var c = cumul(L), tot = c[c.length - 1] || 1, best = null;
    for (var j = 0; j < L.length - 1; j++) {
      var A = L[j], B = L[j + 1], l2 = (B.x - A.x) * (B.x - A.x) + (B.y - A.y) * (B.y - A.y), u = l2 ? Math.max(0, Math.min(1, ((p.x - A.x) * (B.x - A.x) + (p.y - A.y) * (B.y - A.y)) / l2)) : 0;
      var q = lerp(A, B, u), d = dist(q, p);
      if (!best || d < best.d) best = { at: (c[j] + Math.sqrt(l2) * u) / tot, pos: q, d: d };
    }
    return best;
  }
  function shownIdx(s, show) { return s.pts.map(function (p, i) { return i; }).filter(function (i) { return s.mode !== 'taut' || i === 0 || i === s.pts.length - 1 || stuck(s.pts[i]) || i === show; }); }
  function sides(list, i) {   // the stuck points either side of point i
    var a = -1, b = -1, j;
    for (j = i - 1; j >= 0; j--) if (stuck(list[j])) { a = j; break; }
    for (j = i + 1; j < list.length; j++) if (stuck(list[j])) { b = j; break; }
    return [a, b];
  }

  /* ---------- a frame's world: where every point is and every string runs (worked out on demand: a point can ride a
     string whose end is on another point) ---------- */
  // e: { f: the frame, yo: where the yoyo is in it }
  function world(e) {
    var f = e.f, pts = f.points || {}, memo = {}, lines = {}, busy = {};
    function yoPt(n) { var d = yoOff(n); return d[0] || d[1] ? { x: e.yo.x + d[0], y: e.yo.y + d[1] } : e.yo; }
    function findS(id) { var ss = f.strings || []; for (var i = 0; i < ss.length; i++) if (ss[i].id === id) return ss[i]; return null; }
    function pt(id) {
      if (memo.hasOwnProperty(id)) return memo[id];
      var v = pts[id], out;
      if (!v) out = FINGERS[id] ? { x: FINGERS[id].x, y: FINGERS[id].y } : null;
      else if (v.ride) {
        var back = v.x != null ? { x: v.x, y: v.y } : e.yo;
        if (busy['p:' + id]) return back;   // (going round in a loop: where it was)
        busy['p:' + id] = 1; var L = line(v.ride.s); busy['p:' + id] = 0;
        out = (L && along(L, v.ride.at)) || back;
      } else out = { x: v.x, y: v.y };
      memo[id] = out; return out;
    }
    function anchor(a) { return a.f ? pt(a.f) : a.p ? pt(a.p) : a.yo ? yoPt(a.yo) : null; }
    function resolveS(s) {
      var list = s.pts, pos = list.map(function (p) { return stuck(p) ? (anchor(p) || e.yo) : null; });
      list.forEach(function (p, i) {
        if (pos[i]) return;
        var sd = sides(list, i), A = sd[0] >= 0 ? pos[sd[0]] : null, B = sd[1] >= 0 ? pos[sd[1]] : null;
        if (p.u != null && A && B) { var dx = B.x - A.x, dy = B.y - A.y; pos[i] = { x: A.x + p.u * dx - p.v * dy, y: A.y + p.u * dy + p.v * dx }; }
        else if (p.dx != null && (p.side === 'b' ? B : A)) { var O = p.side === 'b' ? B : A; pos[i] = { x: O.x + p.dx, y: O.y + p.dy }; }
        else if (p.x != null) pos[i] = { x: p.x, y: p.y };
        else pos[i] = A || B || e.yo;
      });
      return pos;
    }
    function lineOfS(s, show) { var pos = resolveS(s), L = shownIdx(s, show).map(function (i) { return pos[i]; }); return s.mode === 'slack' ? catmull(L) : L; }
    function line(sid) {
      if (lines.hasOwnProperty(sid)) return lines[sid];
      if (busy['s:' + sid]) return null;
      busy['s:' + sid] = 1; var s = findS(sid), L = s ? lineOfS(s, -1) : null; busy['s:' + sid] = 0;
      lines[sid] = L; return L;
    }
    // a free point at pos, kept relative to the stuck points either side of it
    function encode(s, i, pos) {
      var list = s.pts, sd = sides(list, i), A = sd[0] >= 0 ? (anchor(list[sd[0]]) || e.yo) : null, B = sd[1] >= 0 ? (anchor(list[sd[1]]) || e.yo) : null;
      function r(n) { return Math.round(n * 10000) / 10000; }
      if (A && B && dist(A, B) >= 8) { var dx = B.x - A.x, dy = B.y - A.y, l2 = dx * dx + dy * dy, px = pos.x - A.x, py = pos.y - A.y; return { u: r((px * dx + py * dy) / l2), v: r((-px * dy + py * dx) / l2) }; }
      if (A) return { dx: Math.round(pos.x - A.x), dy: Math.round(pos.y - A.y), side: 'a' };
      if (B) return { dx: Math.round(pos.x - B.x), dy: Math.round(pos.y - B.y), side: 'b' };
      return { x: Math.round(pos.x), y: Math.round(pos.y) };
    }
    return { pt: pt, anchor: anchor, yoPt: yoPt, resolveS: resolveS, lineOfS: lineOfS, line: line, encode: encode, findS: findS };
  }
  function resolve(e, s) { return world(e).resolveS(s); }
  function encode(e, s, i, pos) { return world(e).encode(s, i, pos); }
  function lineOf(e, s, show) { return world(e).lineOfS(s, show); }
  // every point in a frame: the six fingers, then the maker's own
  function pointIds(f) {
    var own = Object.keys(f.points || {}).filter(function (id) { return !FINGERS[id]; }).sort(function (a, b) { return (parseInt(a.slice(1), 10) || 0) - (parseInt(b.slice(1), 10) || 0); });
    return Object.keys(FINGERS).concat(own);
  }

  /* ---------- drawn paths: where the yoyo is in each of a path's frames ---------- */
  // the path at its speed, easing in (from 35% of its speed over the first 140 px) and out (to 30% over the last 220;
  // a path's easeIn / easeOut false: not, where a path was split for a part),
  // cut into frames 1/12 s apart: the yoyo's place (from the path's start) in each, the last at the path's end
  function timing(pts, speed, opt) {
    var L = (pts || []).map(P); if (!L.length) L = [{ x: 0, y: 0 }];
    var cum = cumul(L), len = cum[cum.length - 1];
    function at(s) { var j = 1; while (j < L.length - 1 && cum[j] < s) j++; var a = L[j - 1], b = L[j] || a, d = cum[j] - cum[j - 1], u = d ? Math.max(0, Math.min(1, (s - cum[j - 1]) / d)) : 0; return lerp(a, b, u); }
    if (len < 1) return [at(len)];
    var V = SPEED * (speed || 1), IN = opt && opt.easeIn === false ? 0 : Math.min(140, len / 2), OUT = opt && opt.easeOut === false ? 0 : Math.min(220, len / 2), ds = 2, T = [0], S = [0];
    for (var s = ds; s < len + ds; s += ds) {
      var sm = Math.min(len, s) - ds / 2, k = (IN ? 0.35 + 0.65 * Math.min(1, sm / IN) : 1) * (OUT ? 0.3 + 0.7 * Math.min(1, (len - sm) / OUT) : 1);
      T.push(T[T.length - 1] + (Math.min(len, s) - S[S.length - 1]) / (V * k)); S.push(Math.min(len, s));
    }
    var tot = T[T.length - 1], N = Math.max(1, Math.round(tot * FPS)), out = [], q = 0;
    for (var f = 1; f <= N; f++) {
      var want = tot * f / N; while (q < T.length - 2 && T[q + 1] < want) q++;
      var dt = T[q + 1] - T[q], w = dt ? Math.max(0, Math.min(1, (want - T[q]) / dt)) : 1;
      out.push(at(S[q] + (S[q + 1] - S[q]) * w));
    }
    return out;
  }
  // a path's frames made again for N frames: each takes the pose nearest the same point in time. Squeezed into fewer
  // frames, the frame most unlike its neighbours (a pose the maker made) wins over plain copies landing on the same new
  // frame, so no posing is lost
  function remap(b, N, base) {
    var old = b.frames || [], out = [], won = {};
    function key(f) { return JSON.stringify([f.strings, f.points, f.nudge]); }
    old.forEach(function (f, i) {
      var kf = key(f), changed = (i > 0 && kf !== key(old[i - 1]) ? 1 : 0) + (i < old.length - 1 && kf !== key(old[i + 1]) ? 1 : 0);
      var u0 = f.u == null ? 1 : f.u, j = Math.max(1, Math.min(N, Math.round(u0 * N))), d = Math.abs(u0 - j / N), w = won[j];
      if (!w || changed > w.changed || (changed === w.changed && d < w.d)) won[j] = { f: f, changed: changed, d: d };
    });
    for (var j = 1; j <= N; j++) {
      var u = j / N, src = won[j] ? won[j].f : null, bd = 9;
      if (!src) old.forEach(function (f) { var d = Math.abs((f.u == null ? 1 : f.u) - u); if (d < bd) { bd = d; src = f; } });
      var c = clone(src || base || { points: {}, strings: [] }); delete c.yo; delete c.nudge; c.u = Math.round(u * 10000) / 10000; c.i = j - 1;
      out.push(c);
    }
    b.frames = out; b.n = N;
  }

  /* ---------- the trick as a row of frames ---------- */
  // [{ f: the frame (to edit), list / li: the blocks it's in and its place there, top: its place in the trick's own
  //    blocks, part / rep: the part it's in and which repeat, k: its place in a path, path, start: where the path set
  //    off, yo: where the yoyo is }]. A linked repeat's frames are the same frames, met again.
  function flatten(trick) {
    var out = [], prev = { x: -215, y: 185 }, prevF = null;
    function walk(list, top, part, rep) {
      list.forEach(function (b, li) {
        var T = top == null ? li : top;
        if (b.type === 'part') { var n = Math.max(1, b.reps || 1); for (var r = 0; r < n; r++) walk(b.blocks || [], li, b, r); return; }
        if (b.type === 'pose') { var y = P(b.frame.yo); out.push({ f: b.frame, list: list, li: li, top: T, part: part, rep: rep, k: 0, yo: y }); prev = y; prevF = b.frame; return; }
        var tm = timing(b.pts, b.speed, b);
        // (made again when its timing has changed; frames deleted from it stay deleted until then. No frames yet: posed as
        // the frame before. A path saved before frames kept their place: each in its own place if they all fit)
        if (b.n == null && b.frames && b.frames.length === tm.length) { b.n = tm.length; b.frames.forEach(function (f, j) { f.i = j; }); }
        if (!b.frames || b.n !== tm.length) remap(b, tm.length, (b.frames && b.frames[b.frames.length - 1]) || prevF);
        var st = { x: prev.x, y: prev.y };
        b.frames.forEach(function (f, j) { var q = tm[f.i != null ? Math.min(f.i, tm.length - 1) : j], n2 = f.nudge || { x: 0, y: 0 }; out.push({ f: f, list: list, li: li, top: T, part: part, rep: rep, k: j, path: b, start: st, yo: { x: st.x + q.x + n2.x, y: st.y + q.y + n2.y } }); });
        if (b.frames.length) { prev = out[out.length - 1].yo; prevF = b.frames[b.frames.length - 1]; }
      });
    }
    walk(trick.blocks || [], null, null, null);
    return out;
  }
  function sceneOf(e, show) {
    var w = world(e), points = {};
    pointIds(e.f).forEach(function (id) { var q = w.pt(id); if (q) points[id] = { x: q.x, y: q.y, ride: !!(e.f.points && e.f.points[id] && e.f.points[id].ride) }; });
    return { yo: e.yo, yoPts: [1, 2, 3, 4, 5].map(function (n) { return w.yoPt(n); }), points: points, lines: (e.f.strings || []).map(function (s) {
      var pos = w.resolveS(s), pins = [];
      s.pts.forEach(function (p, i) { if (stuck(p) || i === 0 || i === s.pts.length - 1) pins.push(i); });
      return { id: s.id, front: !!s.front, mode: s.mode, pts: w.lineOfS(s, show && show.id === s.id ? show.i : -1), ctrl: pos, pins: pins,
        pinSig: pins.map(function (i) { return stuck(s.pts[i]) ? JSON.stringify(s.pts[i]) : '~'; }), split: s.split || null,
        sig: s.mode + '|' + pins.map(function (i) { return stuck(s.pts[i]) ? JSON.stringify(s.pts[i]) : '~'; }).join('|') };
    }) };
  }
  // smooth playback: between two posed frames, the yoyo (both its points), every point and each string (the same
  // string in both: each spread into the same number of points along it, so a different number of points still blends)
  function resample(L, n) {
    if (L.length < 2) { var o = []; for (var z = 0; z < n; z++) o.push(L[0]); return o; }
    var c = cumul(L), tot = c[c.length - 1], out = [], j = 1;
    for (var k = 0; k < n; k++) {
      var want = tot * k / (n - 1); while (j < L.length - 1 && c[j] < want) j++;
      var d = c[j] - c[j - 1], u = d ? Math.max(0, Math.min(1, (want - c[j - 1]) / d)) : 0;
      out.push(lerp(L[j - 1], L[j], u));
    }
    return out;
  }
  // M: the first frame's own strings and points worked out with the yoyo where it is at this moment, for anything in the
  // first frame only (a string deleted at the next frame stays on the yoyo until it goes, instead of being left behind)
  // a string stuck to the same things in both frames, blended without shaking: each stuck point (finger, point, riding
  // point, yoyo point) goes straight to its own place, and only the free stretches between them blend, each on its own
  // (as many points either side: point by point; otherwise each spread along its stretch). Taut: straight between its
  // stuck points; slack: a smooth curve through all its points.
  function blendPinned(la, lb, f) {
    var ctrl = [], P = la.pins, Q = lb.pins;
    for (var k = 0; k < P.length; k++) {
      ctrl.push(lerp(la.ctrl[P[k]], lb.ctrl[Q[k]], f));
      if (k === P.length - 1) break;
      var fa = la.ctrl.slice(P[k] + 1, P[k + 1]), fb = lb.ctrl.slice(Q[k] + 1, Q[k + 1]), n = Math.max(fa.length, fb.length);
      if (!n) continue;
      if (fa.length === fb.length) { for (var j = 0; j < n; j++) ctrl.push(lerp(fa[j], fb[j], f)); continue; }
      var ra = resample([la.ctrl[P[k]]].concat(fa, [la.ctrl[P[k + 1]]]), n + 2), rb = resample([lb.ctrl[Q[k]]].concat(fb, [lb.ctrl[Q[k + 1]]]), n + 2);
      for (var j2 = 1; j2 <= n; j2++) ctrl.push(lerp(ra[j2], rb[j2], f));
    }
    var pts = la.mode === 'taut' ? P.map(function (i, k2) { return lerp(la.ctrl[i], lb.ctrl[Q[k2]], f); }) : catmull(ctrl);
    return { id: la.id, front: f < 0.5 ? la.front : lb.front, pts: pts };
  }
  // MA / MB: each frame's own strings worked out with everything they're tied to (the yoyo, the fingers, the points) at
  // this moment's blended places. A string in only one of the two frames is drawn from these, and the change happens
  // halfway: the first frame's until then, the second's after. A string split in two at the second frame (its halves
  // say which string they came from) blends as the one string it was, dividing at the halfway point.
  function morph(a, b, f) { var n = Math.max(a.length, b.length, 2), ra = resample(a, n), rb = resample(b, n); return ra.map(function (p, i) { return lerp(p, rb[i], f); }); }
  function blend(A, B, f, MA, MB) {
    var points = {}, lines = [], used = {};
    Object.keys(A.points).forEach(function (id) { var a = A.points[id], b = B.points[id]; points[id] = b ? { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, ride: a.ride } : (MA && MA.points[id]) || a; });
    function find(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }
    A.lines.forEach(function (la) {
      var lb = find(B.lines, la.id);
      if (lb) {
        used[lb.id] = 1;
        if (la.sig && la.sig === lb.sig) { lines.push(blendPinned(la, lb, f)); return; }   // (stuck to the same things in both: by its stuck points)
        var ra = resample(la.pts, N_BLEND), rb = resample(lb.pts, N_BLEND);
        lines.push({ id: la.id, front: f < 0.5 ? la.front : lb.front, pts: ra.map(function (p, i) { return lerp(p, rb[i], f); }) });
        return;
      }
      // split in two at the next frame: blended as the one string, divided at the halfway point
      var h0 = null, h1 = null; B.lines.forEach(function (x) { if (x.split && x.split.from === la.id) { if (x.split.half === 0) h0 = x; else h1 = x; } });
      if (h0 && h1 && !find(A.lines, h0.id) && !find(A.lines, h1.id)) {
        var off = h0.ctrl.length - 1, comb = { mode: h0.mode, ctrl: h0.ctrl.concat(h1.ctrl.slice(1)), pins: h0.pins.concat(h1.pins.slice(1).map(function (i) { return i + off; })) };
        comb.sig = h0.mode + '|' + h0.pinSig.concat(h1.pinSig.slice(1)).join('|');
        if (comb.sig === la.sig) {
          used[h0.id] = used[h1.id] = 1;
          // its shape eases from the one string's (cut at the split point) to the two halves' own, over the step
          var kp = h0.pins.length - 1, at = la.pins[kp], full = blendPinned(la, comb, f).pts, cut = la.mode === 'taut' ? kp : comb.pins[kp] * 10;
          var la0 = { mode: la.mode, ctrl: la.ctrl.slice(0, at + 1), pins: la.pins.slice(0, kp + 1) }, la1 = { mode: la.mode, ctrl: la.ctrl.slice(at), pins: la.pins.slice(kp).map(function (i) { return i - at; }) };
          var m0 = morph(full.slice(0, cut + 1), blendPinned(la0, h0, f).pts, f), m1 = morph(full.slice(cut), blendPinned(la1, h1, f).pts, f);
          if (f < 0.5) lines.push({ id: la.id, front: la.front, pts: m0.concat(m1.slice(1)) });
          else lines.push({ id: h0.id, front: h0.front, pts: m0 }, { id: h1.id, front: h1.front, pts: m1 });
          return;
        }
      }
      if (f < 0.5) lines.push((MA && find(MA.lines, la.id)) || la);   // (gone at the next frame: till halfway, on the yoyo and fingers as they move)
    });
    B.lines.forEach(function (lb) { if (!used[lb.id] && !find(A.lines, lb.id) && f >= 0.5) lines.push((MB && find(MB.lines, lb.id)) || lb); });   // (new at the next frame: from halfway)
    return { yo: lerp(A.yo, B.yo, f), yoPts: A.yoPts.map(function (p, i) { return lerp(p, B.yoPts[i], f); }), points: points, lines: lines };
  }
  function duration(flat) { return Math.max(0, flat.length - 1) / FPS; }
  function sceneAt(flat, t) {
    var x = Math.max(0, t) * FPS, k = Math.floor(x);
    if (k >= flat.length - 1) return sceneOf(flat[flat.length - 1]);
    var A = flat[k], B = flat[k + 1], f = x - k, SA = sceneOf(A), SB = sceneOf(B), yo = lerp(A.yo, B.yo, f), pts = {};
    // everything strings can be tied to, at this moment: the fingers and points blended (a point only in one frame: there)
    Object.keys(SA.points).concat(Object.keys(SB.points)).forEach(function (id) { var a = SA.points[id], b = SB.points[id]; pts[id] = a && b ? lerp(a, b, f) : { x: (a || b).x, y: (a || b).y }; });
    return blend(SA, SB, f, sceneOf({ f: { points: pts, strings: A.f.strings || [] }, yo: yo }), sceneOf({ f: { points: pts, strings: B.f.strings || [] }, yo: yo }));
  }

  /* ---------- tricks saved before: version 2 (frames only), version 3 (blocks, fingers moved per frame) ---------- */
  function framesOf(blocks, fn) { (blocks || []).forEach(function (b) { if (b.type === 'pose') fn(b.frame); else if (b.type === 'path') (b.frames || []).forEach(fn); else if (b.type === 'part') framesOf(b.blocks, fn); }); }
  function fingersToPoints(f) {   // (a finger moved on a frame before: moved on that frame only, so marked as a move there)
    var pts = f.points || {};
    Object.keys(f.fingers || {}).forEach(function (n) { var q = f.fingers[n]; pts[n] = { x: q.x, y: q.y, key: true }; });
    delete f.fingers; f.points = pts;
  }
  function convert(t0) {
    if (!t0 || typeof t0 !== 'object') return null;
    var t = clone(t0);
    if (t.v === 2) {
      if (!Array.isArray(t.frames) || !t.frames.length) return null;
      t = { v: 4, char: t.char || 'zip', blocks: t.frames.map(function (fr) {
        var f = clone(fr); fingersToPoints(f); var e = { f: f, yo: P(f.yo) };
        (f.strings || []).forEach(function (s) { s.pts = s.pts.map(function (p, i) { return stuck(p) ? p : encode(e, s, i, { x: p.x, y: p.y }); }); });
        return { type: 'pose', frame: f };
      }) };
    } else if (t.v === 3) { framesOf(t.blocks, fingersToPoints); t.v = 4; }
    if (t.v !== 4 || !Array.isArray(t.blocks) || !t.blocks.length) return null;
    framesOf(t.blocks, function (f) { f.points = f.points || {}; f.strings = f.strings || []; });
    return t;
  }
  /* ---------- ZIP mini games from Lab tricks: Buddha's Revenge's rounds, played on the owner's pool of cues ----------
     game: { v: 2, cues: [{ f: frame, key }], loop: { a, b } (frames; none: the whole trick), frames: the trick's frame
     count when the cues were saved, speed: round 1's speed as a multiple of the animated speed (none: 1) }. Round 1 plays from the first frame (the intro, if the loop starts later) to loop
     end; later rounds the loop. Each round picks its discs at random from the cues in what it plays. */
  // Buddha's Revenge's rounds: round 1 at the game's start speed (a multiple of the trick's animated speed; 1 if none),
  // later rounds faster from there as in Buddha's Revenge (its speeds over 1.1); its windows and points
  function mgSpeed(game) { var v = game && +game.speed; return v >= 0.25 && v <= 3 ? v : 1; }
  function mgRound(n, speed) {
    var k = n - 1, R = { rate: Math.min(1.2 + 0.15 * k, 2.6) / 1.1, good: Math.max(0.09, 0.17 - 0.008 * k), lead: Math.max(0.6, 0.9 - 0.03 * k), perfect: 100 * n, ok: 50 * n, bonus: 500 * n };
    if (n === 1) { R.rate = 1; R.good = 0.22; R.lead = 1.0; }
    R.rate *= speed >= 0.25 && speed <= 3 ? speed : 1;
    return R;
  }
  // discs in a round: Buddha's Revenge's discs per second of play (round 1: 4 in 8.39 s; round 2: 6 in 3.92 s; then 7 a
  // round as it speeds up), for this section's length in the trick's own seconds; at least 1, at most 7
  var MG_DENS = [0.477, 1.25, 1.455], MG = { gap: 0.38, apart: 145, startPad: 0.6, endPad: 0.35, early: 0.4, perfect: 0.5, back: 0.3 };
  function mgCount(n, len) { return Math.max(1, Math.min(7, Math.round(MG_DENS[Math.min(n, 3) - 1] * len))); }
  // the game's loop (frames a to b), within the trick
  function mgSpec(game, N) {
    var L = game && game.loop, a = L && L.a != null ? L.a : 0, b = L && L.b != null ? L.b : N - 1;
    a = Math.max(0, Math.min(N - 1, a)); b = Math.max(0, Math.min(N - 1, b)); if (b <= a) { a = 0; b = N - 1; }
    return { a: a, b: b };
  }
  // does the loop's last frame line up with its first (the yoyo within 3 px, the strings stuck to the same things,
  // the points where they were)? Then rounds go straight on; otherwise the yoyo eases back
  function mgAligned(flat, a, b) {
    var A = flat[a], B = flat[b]; if (!A || !B || a === b) return false;
    if (dist(A.yo, B.yo) > 3) return false;
    function sig(f) { return (f.strings || []).map(function (s) { return s.id + ':' + JSON.stringify(s.pts.filter(stuck)); }).sort().join('|'); }
    if (sig(A.f) !== sig(B.f)) return false;
    var wa = world(A), wb = world(B), ok = true;
    pointIds(A.f).concat(pointIds(B.f)).forEach(function (id) { var p = wa.pt(id), q = wb.pt(id); if (!!p !== !!q || (p && dist(p, q) > 3)) ok = false; });
    return ok;
  }
  // a round's discs: a random pick from the cues in what it plays, by Buddha's Revenge's rules (clear of the round's
  // start and end, at least MG.gap seconds apart at its speed, discs 145 picture pixels apart, clear of the round
  // before's last ones); fewer if the pool can't fill it. prev: the round before's discs (and n - 1)
  function mgPick(flat, game, n, prev) {
    var N = flat.length, sp = mgSpec(game, N), R = mgRound(n, mgSpeed(game)), t0 = n === 1 ? 0 : sp.a / FPS, t1 = sp.b / FPS;
    var pool = ((game && game.cues) || []).filter(function (c) { return c.f < N && c.f / FPS >= t0 + MG.startPad && c.f / FPS <= t1 - MG.endPad; })
      .map(function (c) { return { t: c.f / FPS, f: c.f, key: c.key, at: flat[c.f].yo }; });
    var want = Math.min(mgCount(n, t1 - t0), pool.length), Rp = n > 1 ? mgRound(n - 1, mgSpeed(game)) : null, best = [];
    function fits(list, h) {
      for (var i = 0; i < list.length; i++) { if (Math.abs(list[i].t - h.t) / R.rate < MG.gap) return false; if (dist(list[i].at, h.at) < MG.apart) return false; }
      if (prev && Rp && (h.t - t0) / R.rate <= 2) for (var j = 0; j < prev.length; j++) if ((t1 - prev[j].t) / Rp.rate <= 2 && dist(prev[j].at, h.at) < MG.apart) return false;
      return true;
    }
    for (var tries = 0; tries < 300 && best.length < want; tries++) {
      var sh = pool.slice(); for (var i = sh.length - 1; i > 0; i--) { var r = Math.floor(Math.random() * (i + 1)), x = sh[i]; sh[i] = sh[r]; sh[r] = x; }
      var got = []; sh.forEach(function (h) { if (got.length < want && fits(got, h)) got.push(h); });
      if (got.length > best.length) best = got;
    }
    return best.sort(function (a, b) { return a.t - b.t; });
  }
  window.TRICK_PLAYER = { mgSpeed: mgSpeed, mgRound: mgRound, mgCount: mgCount, mgSpec: mgSpec, mgAligned: mgAligned, mgPick: mgPick, MG: MG, FPS: FPS, SPEED: SPEED, FINGERS: FINGERS, yoOff: yoOff, setYoShape: setYoShape, measureYo: measureYo, stuck: stuck, world: world, resolve: resolve, encode: encode, lineOf: lineOf, shownIdx: shownIdx,
    along: along, nearestOn: nearestOn, pointIds: pointIds, timing: timing, remap: remap, flatten: flatten, framesOf: framesOf, sceneOf: sceneOf, sceneAt: sceneAt, duration: duration, convert: convert };
})();
