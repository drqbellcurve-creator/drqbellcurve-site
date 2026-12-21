/* Trick player: the Trick Laboratory's tricks (stop motion), worked out and played smoothly. Shared by the Laboratory
   (js/trick-lab.js) and, next, the Trick Library, so both play a trick the same way.
   A trick (version 3, the user's changes of 2026-12-21):
     { v: 3, char: 'zip', blocks: [ block, ... ] }   in time order; every trick is 12 posed frames a second
     a block is a posed frame:  { type: 'pose', frame: { yo: { x, y }, fingers: {...}, strings: [...] } }
              or a drawn path:  { type: 'path', id: 'p1', pts: [[dx, dy] ...] (from where the yoyo starts it), speed: 1,
                                  frames: [{ u (0 to 1: how far along, in time), nudge?: { x, y }, fingers, strings }] }
       a path's frames have no yo: it's worked out from the path, its speed (1 = the existing tricks' pace) and its ease
       in and out, starting wherever the yoyo is in the frame before. Change its speed or shape and only its own frames
       are remade, the poses on them spread over the new length by u.
     a string: { id, mode: 'taut' | 'slack', front, pts: [ point ... ] } end to end; a point is { f: 'K' } (stuck to a
       finger), { yo: 1 } (stuck to the yoyo) or free: { u, v } along and across the line between the stuck points either
       side of it (so a slack shape follows its string), { dx, dy, side: 'a' | 'b' } from the one stuck point beside it,
       or { x, y } (nothing stuck either side). All in the character picture's pixels (896 x 1200). */
(function () {
  'use strict';
  var FPS = 12, SPEED = 1100, N_BLEND = 48;
  var FINGERS = { K: { x: 240, y: 641 }, B: { x: 190, y: 700 }, W: { x: 291, y: 712 }, NI: { x: 786, y: 593 }, J: { x: 718, y: 550 }, M: { x: 770, y: 648 } };
  function P(a) { return Array.isArray(a) ? { x: a[0], y: a[1] } : { x: a.x, y: a.y }; }
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function stuck(p) { return !!(p.f || p.yo); }
  function fingerPos(f, n) { return (f.fingers && f.fingers[n]) || FINGERS[n]; }

  /* ---------- a string's points in a frame ---------- */
  function sides(pts, i) {   // the stuck points either side of point i
    var a = -1, b = -1, j;
    for (j = i - 1; j >= 0; j--) if (stuck(pts[j])) { a = j; break; }
    for (j = i + 1; j < pts.length; j++) if (stuck(pts[j])) { b = j; break; }
    return [a, b];
  }
  // e: { f: the frame, yo: where the yoyo is in it }
  function resolve(e, s) {
    var pts = s.pts, pos = pts.map(function (p) { return p.f ? fingerPos(e.f, p.f) : p.yo ? e.yo : null; });
    pts.forEach(function (p, i) {
      if (pos[i]) return;
      var sd = sides(pts, i), A = sd[0] >= 0 ? pos[sd[0]] : null, B = sd[1] >= 0 ? pos[sd[1]] : null;
      if (p.u != null && A && B) { var dx = B.x - A.x, dy = B.y - A.y; pos[i] = { x: A.x + p.u * dx - p.v * dy, y: A.y + p.u * dy + p.v * dx }; }
      else if (p.dx != null && (p.side === 'b' ? B : A)) { var O = p.side === 'b' ? B : A; pos[i] = { x: O.x + p.dx, y: O.y + p.dy }; }
      else if (p.x != null) pos[i] = { x: p.x, y: p.y };
      else pos[i] = A || B || e.yo;
    });
    return pos;
  }
  // a free point at pos, kept relative to the stuck points either side of it
  function encode(e, s, i, pos) {
    var pts = s.pts, sd = sides(pts, i), A = sd[0] >= 0 ? (pts[sd[0]].f ? fingerPos(e.f, pts[sd[0]].f) : e.yo) : null, B = sd[1] >= 0 ? (pts[sd[1]].f ? fingerPos(e.f, pts[sd[1]].f) : e.yo) : null;
    function r(n) { return Math.round(n * 10000) / 10000; }
    if (A && B && dist(A, B) >= 8) { var dx = B.x - A.x, dy = B.y - A.y, l2 = dx * dx + dy * dy, px = pos.x - A.x, py = pos.y - A.y; return { u: r((px * dx + py * dy) / l2), v: r((-px * dy + py * dx) / l2) }; }
    if (A) return { dx: Math.round(pos.x - A.x), dy: Math.round(pos.y - A.y), side: 'a' };
    if (B) return { dx: Math.round(pos.x - B.x), dy: Math.round(pos.y - B.y), side: 'b' };
    return { x: Math.round(pos.x), y: Math.round(pos.y) };
  }
  // the line a string is drawn as: taut, straight through its ends and what it's stuck to (and point `show`, being
  // dragged); slack, a smooth curve through all its points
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
  function shownIdx(s, show) { return s.pts.map(function (p, i) { return i; }).filter(function (i) { return s.mode !== 'taut' || i === 0 || i === s.pts.length - 1 || stuck(s.pts[i]) || i === show; }); }
  function lineOf(e, s, show) { var pos = resolve(e, s), L = shownIdx(s, show).map(function (i) { return pos[i]; }); return s.mode === 'slack' ? catmull(L) : L; }

  /* ---------- drawn paths: where the yoyo is in each of a path's frames ---------- */
  // the path at its speed, easing in (from 35% of its speed over the first 140 px) and out (to 30% over the last 220),
  // cut into frames 1/12 s apart: the yoyo's place (from the path's start) in each, the last at the path's end
  function timing(pts, speed) {
    var L = (pts || []).map(P); if (!L.length) L = [{ x: 0, y: 0 }];
    var cum = [0]; for (var i = 1; i < L.length; i++) cum.push(cum[i - 1] + dist(L[i - 1], L[i]));
    var len = cum[cum.length - 1];
    function at(s) { var j = 1; while (j < L.length - 1 && cum[j] < s) j++; var a = L[j - 1], b = L[j] || a, d = cum[j] - cum[j - 1], u = d ? Math.max(0, Math.min(1, (s - cum[j - 1]) / d)) : 0; return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }; }
    if (len < 1) return [at(len)];
    var V = SPEED * (speed || 1), IN = Math.min(140, len / 2), OUT = Math.min(220, len / 2), ds = 2, T = [0], S = [0];
    for (var s = ds; s < len + ds; s += ds) {
      var sm = Math.min(len, s) - ds / 2, k = (0.35 + 0.65 * Math.min(1, sm / IN)) * (0.3 + 0.7 * Math.min(1, (len - sm) / OUT));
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
    function key(f) { return JSON.stringify([f.strings, f.fingers, f.nudge]); }
    old.forEach(function (f, i) {
      var kf = key(f), changed = (i > 0 && kf !== key(old[i - 1]) ? 1 : 0) + (i < old.length - 1 && kf !== key(old[i + 1]) ? 1 : 0), j = Math.max(1, Math.min(N, Math.round((f.u == null ? 1 : f.u) * N))), d = Math.abs((f.u == null ? 1 : f.u) - j / N), w = won[j];
      if (!w || changed > w.changed || (changed === w.changed && d < w.d)) won[j] = { f: f, changed: changed, d: d };
    });
    for (var j = 1; j <= N; j++) {
      var u = j / N, src = won[j] ? won[j].f : null, bd = 9;
      if (!src) old.forEach(function (f) { var d = Math.abs((f.u == null ? 1 : f.u) - u); if (d < bd) { bd = d; src = f; } });
      var c = clone(src || base || { fingers: {}, strings: [] }); delete c.yo; delete c.nudge; c.u = Math.round(u * 10000) / 10000;
      out.push(c);
    }
    b.frames = out;
  }

  /* ---------- the trick as a row of frames ---------- */
  // [{ f: the frame (to edit), bi: its block, k: its place in the block, yo: where the yoyo is }]
  function flatten(trick) {
    var out = [], prev = { x: -215, y: 185 };
    (trick.blocks || []).forEach(function (b, bi) {
      if (b.type === 'pose') { var y = P(b.frame.yo); out.push({ f: b.frame, bi: bi, k: 0, yo: y }); prev = y; return; }
      var tm = timing(b.pts, b.speed);
      if (!b.frames || b.frames.length !== tm.length) remap(b, tm.length, (b.frames && b.frames[b.frames.length - 1]) || null);
      var st = { x: prev.x, y: prev.y }; b._start = st;
      b.frames.forEach(function (f, j) { var q = tm[j], n = f.nudge || { x: 0, y: 0 }, y2 = { x: st.x + q.x + n.x, y: st.y + q.y + n.y }; out.push({ f: f, bi: bi, k: j, yo: y2, path: b }); });
      if (b.frames.length) prev = out[out.length - 1].yo;
    });
    return out;
  }
  function sceneOf(e, show) {
    var fingers = {}; Object.keys(FINGERS).forEach(function (n) { fingers[n] = fingerPos(e.f, n); });
    return { yo: e.yo, fingers: fingers, lines: (e.f.strings || []).map(function (s) { return { id: s.id, front: !!s.front, pts: lineOf(e, s, show && show.id === s.id ? show.i : -1) }; }) };
  }
  // smooth playback: between two posed frames, the yoyo, the fingers and each string (the same string in both: each
  // spread into the same number of points along it, so a different number of points still blends) part way
  function resample(L, n) {
    if (L.length < 2) { var o = []; for (var z = 0; z < n; z++) o.push(L[0]); return o; }
    var cum = [0]; for (var i = 1; i < L.length; i++) cum.push(cum[i - 1] + dist(L[i - 1], L[i]));
    var tot = cum[cum.length - 1], out = [], j = 1;
    for (var k = 0; k < n; k++) {
      var want = tot * k / (n - 1); while (j < L.length - 1 && cum[j] < want) j++;
      var d = cum[j] - cum[j - 1], u = d ? Math.max(0, Math.min(1, (want - cum[j - 1]) / d)) : 0;
      out.push({ x: L[j - 1].x + (L[j].x - L[j - 1].x) * u, y: L[j - 1].y + (L[j].y - L[j - 1].y) * u });
    }
    return out;
  }
  function lerp(a, b, f) { return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }; }
  function blend(A, B, f) {
    var fingers = {}; Object.keys(A.fingers).forEach(function (n) { fingers[n] = lerp(A.fingers[n], B.fingers[n], f); });
    return { yo: lerp(A.yo, B.yo, f), fingers: fingers, lines: A.lines.map(function (la) {
      var lb = null; B.lines.forEach(function (x) { if (x.id === la.id) lb = x; });
      if (!lb) return la;   // (gone in the next frame: it goes at the change)
      var ra = resample(la.pts, N_BLEND), rb = resample(lb.pts, N_BLEND);
      return { id: la.id, front: f < 0.5 ? la.front : lb.front, pts: ra.map(function (p, i) { return lerp(p, rb[i], f); }) };
    }) };
  }
  function duration(flat) { return Math.max(0, flat.length - 1) / FPS; }
  function sceneAt(flat, t) {
    var x = Math.max(0, t) * FPS, k = Math.floor(x);
    if (k >= flat.length - 1) return sceneOf(flat[flat.length - 1]);
    return blend(sceneOf(flat[k]), sceneOf(flat[k + 1]), x - k);
  }

  /* ---------- tricks saved by the Laboratory before (version 2: frames only, free points where they were) ---------- */
  function convert(t) {
    if (!t) return null;
    if (t.v === 3) return t;
    if (t.v !== 2 || !t.frames || !t.frames.length) return null;
    return { v: 3, char: t.char || 'zip', blocks: t.frames.map(function (fr) {
      var f = clone(fr), e = { f: f, yo: P(f.yo) };
      (f.strings || []).forEach(function (s) { s.pts = s.pts.map(function (p, i) { return stuck(p) ? p : encode(e, s, i, { x: p.x, y: p.y }); }); });
      return { type: 'pose', frame: f };
    }) };
  }
  window.TRICK_PLAYER = { FPS: FPS, SPEED: SPEED, FINGERS: FINGERS, stuck: stuck, fingerPos: fingerPos, resolve: resolve, encode: encode, lineOf: lineOf, shownIdx: shownIdx,
    timing: timing, remap: remap, flatten: flatten, sceneOf: sceneOf, sceneAt: sceneAt, duration: duration, convert: convert };
})();
