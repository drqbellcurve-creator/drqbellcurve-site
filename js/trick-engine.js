/* The trick engine (the user's Trick Laboratory plan, 2026-12-20): a trick as data, not code and not recorded frames,
   played the same way in the Trick Laboratory (js/trick-lab.js) and, later, the Trick Library. Everything is in the
   character picture's pixels (ZIP's character: 896 x 1200).
     { v: 1, title, char, pivots: [{ id, x, y }],
       start: { yo: { x, y }, strings: [{ id, route, front }] },
       sections: [{ from: { x, y },          where its path was drawn from: it's moved to start where the section
                                               before ended, so the trick never jumps (and later sections follow edits)
                    path: [pieces], easeIn, easeOut,
                    events: [{ t, type, s, ... }] }] }      t: seconds into the section
     pieces, each from where the one before ended: { type: 'line', to: { x, y } } | { type: 'arc', c, rx, ry, a0, a1 }
       (an ellipse's arc, angles in degrees; moved to start where the last ended) | { type: 'curve', pts: [[x, y] ...] }
       (a smooth curve through points, as the existing tricks' paths are made); each with its own speed (1 = steady).
     a string is a route, the anchors it runs through end to end: { f: 'K' } a finger, { p: 'p1' } a pivot, { yo: 1 }
       the yoyo, { s: 's2', u: 0.5 } a point along another string. Worked out afresh every frame, so a string tied to the
       yoyo is always on it.
     events: catch { s, at, i } (the string bends round at, as its i-th point), release { s, at }, add { s, route, front },
       remove { s }, anchor { s, end: 0 | 1, at }, front { s, front } (in front of the yoyo or behind it), pass { s, at }
       (the maker chose to let the string pass by a finger it swept across: kept so they aren't asked again; changes nothing),
       yopass { s, seg: [end, end], side: 'front' | 'behind' } (the yoyo's path crossed that piece of the string, in front
       of it or behind it), wrap { s, at, i, seg } (the yoyo went round a finger its string hangs from: one more wrap there),
       land { s, i, seg, bend, lid } (the yoyo landed on the string: it folds there, two segments out of the yoyo; bend 0 to 1).

     pivots can move: { id, x, y, moves: [{ sec, t, pts: [[dx, dy] ...] from where it is, speed }] }.
     the fingers too: trick.fingerMoves { K: [the same moves] }.
     trick.lens: { stringId: most picture pixels it can stretch to } (700 if not set): only for the stretch warning. */
(function () {
  'use strict';
  var SPEED = 1100;   // picture pixels a second at speed 1 (about the existing tricks' pace)
  var FPS = 30;
  // the fingers, by name, three a hand (the user, 2026-12-20): his left hand (the throwhand, on the screen's left) K, B,
  // W; his right NI, J, M. (W is where the throwhand catches the string, as in Rancid Milk)
  var FINGERS = {
    zip: { K: { x: 240, y: 641 }, B: { x: 190, y: 700 }, W: { x: 291, y: 712 }, NI: { x: 786, y: 593 }, J: { x: 718, y: 550 }, M: { x: 770, y: 648 } }
  };
  var FINGER_NAMES = { K: 'the knot on his thumb', B: 'the back of his throwhand', W: 'where his throwhand catches the string',
    NI: 'his index fingertip', J: 'his other thumb', M: 'his middle finger' };
  var TRAPEZE = { x: 573, y: 801 };   // the yoyo at rest, in the trapeze
  // a piece of string between two of its points, named by its ends (either way round)
  function segKey(a, b) { var x = JSON.stringify(a), y = JSON.stringify(b); return x < y ? x + '|' + y : y + '|' + x; }
  function aName(a) { return a.f || a.p || (a.yo ? 'yoyo' : a.s ? 'on ' + a.s : '?'); }
  function P(a) { return Array.isArray(a) ? { x: a[0], y: a[1] } : { x: a.x, y: a.y }; }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function catmull(pts) {
    var n = pts.length - 1;
    return function (f) {
      f = Math.max(0, Math.min(n, f));
      if (n < 1) return pts[0];
      var i = Math.min(Math.floor(f), n - 1), u = f - i, p0 = pts[Math.max(i - 1, 0)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(i + 2, n)];
      function c(a, b, cc, d) { return 0.5 * (2 * b + (-a + cc) * u + (2 * a - 5 * b + 4 * cc - d) * u * u + (-a + 3 * b - 3 * cc + d) * u * u * u); }
      return { x: c(p0.x, p1.x, p2.x, p3.x), y: c(p0.y, p1.y, p2.y, p3.y) };
    };
  }
  // a piece from S: where it is at u (0 to 1)
  function pieceFn(pc, S) {
    if (pc.type === 'line') { var B = P(pc.to); return function (u) { return { x: S.x + (B.x - S.x) * u, y: S.y + (B.y - S.y) * u }; }; }
    if (pc.type === 'arc') {
      var c = P(pc.c), a0 = pc.a0 * Math.PI / 180, a1 = pc.a1 * Math.PI / 180;
      var st = { x: c.x + pc.rx * Math.cos(a0), y: c.y + pc.ry * Math.sin(a0) }, dx = S.x - st.x, dy = S.y - st.y;   // (moved to start at S)
      return function (u) { var a = a0 + (a1 - a0) * u; return { x: c.x + dx + pc.rx * Math.cos(a), y: c.y + dy + pc.ry * Math.sin(a) }; };
    }
    var pts = [S].concat((pc.pts || []).map(P)), cu = catmull(pts), n = pts.length - 1;
    return function (u) { return n ? cu(u * n) : S; };
  }
  // a section's pieces moved by (dx, dy): it starts where the section before ended
  function moved(pc0, dx, dy) {
    var pc = JSON.parse(JSON.stringify(pc0));
    function mv(p) { var q = P(p); return { x: q.x + dx, y: q.y + dy }; }
    if (pc.to) pc.to = mv(pc.to);
    if (pc.c) pc.c = mv(pc.c);
    if (pc.pts) pc.pts = pc.pts.map(function (q) { var r = mv(q); return [r.x, r.y]; });
    return pc;
  }
  // a section's path from S: sampled every pixel or two, each sample with its speed and its time; and its pieces
  function buildSection(sec, S) {
    var from = sec.from ? P(sec.from) : S, dx = S.x - from.x, dy = S.y - from.y;
    var samples = [{ x: S.x, y: S.y, d: 0, v: 1, pi: -1 }], cur = S, pieces = [];
    (sec.path || []).forEach(function (pc0, pi) {
      var pc = moved(pc0, dx, dy), fn = pieceFn(pc, cur), N = 400, prev = cur, sp = pc.speed || 1, first = samples.length;
      for (var i = 1; i <= N; i++) {
        var q = fn(i / N), L = dist(prev, q);
        if (L < 0.5 && i < N) continue;
        var last = samples[samples.length - 1];
        samples.push({ x: q.x, y: q.y, d: last.d + L, v: sp, pi: pi }); prev = q;
      }
      pieces.push({ start: cur, end: fn(1), pc: pc, fn: fn, s0: first - 1, s1: samples.length - 1 });
      cur = fn(1);
    });
    var total = samples[samples.length - 1].d, t = 0, IN = 140, OUT = 220;
    // its time: steady speed (times each piece's), easing in at the start and out at the landing
    samples[0].t = 0;
    for (var j = 1; j < samples.length; j++) {
      var a = samples[j - 1], b = samples[j], dm = (a.d + b.d) / 2, k = 1;
      if (sec.easeIn && dm < IN) k *= 0.35 + 0.65 * dm / IN;
      if (sec.easeOut && total - dm < OUT) k *= 0.3 + 0.7 * (total - dm) / OUT;
      t += (b.d - a.d) / (SPEED * b.v * k);
      b.t = t;
    }
    return { samples: samples, dur: Math.max(t, 1 / FPS), start: S, end: cur, length: total, pieces: pieces, dx: dx, dy: dy };
  }
  // a slack shape: its points (u, v) with the ends (0, 0) and (1, 0), as a smooth curve of SLN points evenly spaced along it
  var SLN = 22;
  function reshape(pts) {
    var all = [{ x: 0, y: 0 }].concat(pts.map(P)).concat([{ x: 1, y: 0 }]), cu = catmull(all), n = all.length - 1, sm = [{ x: 0, y: 0, d: 0 }];
    for (var i = 1; i <= 16 * n; i++) { var q = cu(i / 16), l = sm[sm.length - 1]; sm.push({ x: q.x, y: q.y, d: l.d + Math.hypot(q.x - l.x, q.y - l.y) }); }
    var tot = sm[sm.length - 1].d, out = [], j = 0;
    for (var k = 0; k < SLN; k++) {
      var want = tot * k / (SLN - 1); while (j < sm.length - 2 && sm[j + 1].d < want) j++;
      var a = sm[j], b = sm[j + 1], u = b.d > a.d ? Math.max(0, Math.min(1, (want - a.d) / (b.d - a.d))) : 0;
      out.push({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
    }
    return out;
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
    // the maker's pivots can move (phase 3b): each move a path drawn by hand from where the pivot is, starting at a
    // time in a section and going at a steady speed; moves add up, so each starts where the pivot has got to
    var PV = {}, FV = {}, moveEnds = 0;
    function moves(list) {
      return (list || []).map(function (m) {
        var sec = secs[m.sec]; if (!sec || !m.pts || !m.pts.length) return null;
        var pts = [{ x: 0, y: 0 }].concat(m.pts.map(P)), cu = catmull(pts), n = pts.length - 1, sm = [{ x: 0, y: 0, d: 0 }], N = 60 * n;
        for (var i = 1; i <= N; i++) { var q = cu(i / N * n), l = sm[sm.length - 1]; sm.push({ x: q.x, y: q.y, d: l.d + Math.hypot(q.x - l.x, q.y - l.y) }); }
        var len = sm[sm.length - 1].d, t0m = sec.t0 + (m.t || 0), dur = Math.max(1 / FPS, len / (SPEED * (m.speed || 0.4)));
        moveEnds = Math.max(moveEnds, t0m + dur);
        return { t0: t0m, dur: dur, len: len, sm: sm };
      }).filter(Boolean).sort(function (a, b) { return a.t0 - b.t0; });
    }
    (trick.pivots || []).forEach(function (p) { PV[p.id] = { x: p.x, y: p.y, moves: moves(p.moves) }; });
    // the fingers can move the same way (the user: K, B, W, NI, J and M too): trick.fingerMoves { K: [moves] }
    Object.keys(ch).forEach(function (n) { FV[n] = { x: ch[n].x, y: ch[n].y, moves: moves((trick.fingerMoves || {})[n]) }; });
    function pivotAt(id, t) { return moverAt(PV[id], t); }
    function fingerAt(n, t) { return moverAt(FV[n], t); }
    function moverAt(p, t) {
      if (!p) return { x: 0, y: 0 };
      var x = p.x, y = p.y;
      p.moves.forEach(function (m) {
        var f = (t - m.t0) / m.dur; if (f <= 0) return; f = Math.min(1, f);
        var want = f * m.len, A = m.sm, lo = 0, hi = A.length - 1;
        while (hi - lo > 1) { var md = (lo + hi) >> 1; if (A[md].d < want) lo = md; else hi = md; }
        var a = A[lo], b = A[hi], u = b.d > a.d ? (want - a.d) / (b.d - a.d) : 0;
        x += a.x + (b.x - a.x) * u; y += a.y + (b.y - a.y) * u;
      });
      return { x: x, y: y };
    }
    // slack (phase 4, stop motion): a piece of a string, between two of its points, drawn in shapes at key frames; the
    // frames between blend. A shape is kept relative to the piece's ends (u along it, v across it, in its lengths), so it
    // moves with them. trick.slack: [{ s, seg: [end, end], keys: [{ sec, t, pts: [[u, v] ...] }] }]; no points = taut.
    var SL = (trick.slack || []).map(function (run) {
      var ks = (run.keys || []).map(function (k) { var sec = secs[k.sec]; return sec ? { time: sec.t0 + (k.t || 0), shape: reshape(k.pts || []), taut: !(k.pts || []).length } : null; })
        .filter(Boolean).sort(function (a, b) { return a.time - b.time; });
      return { s: run.s, key: segKey(run.seg[0], run.seg[1]), first: JSON.stringify(run.seg[0]), keys: ks };
    }).filter(function (r) { return r.keys.length; });
    function slackAt(sid, key, t) {
      var run = null; SL.forEach(function (r) { if (r.s === sid && r.key === key) run = r; });
      if (!run) return null;
      var K = run.keys, eps = 1e-6;
      if (t < K[0].time - eps || t > K[K.length - 1].time + eps) return null;
      var i = 0; while (i < K.length - 1 && K[i + 1].time <= t + eps) i++;
      var a = K[i], b = K[i + 1], sh;
      if (!b || b.time - a.time < eps) { if (a.taut) return null; sh = a.shape; }
      else {
        if (a.taut && b.taut) return null;
        var f = (t - a.time) / (b.time - a.time); f = f * f * (3 - 2 * f);
        sh = a.shape.map(function (p, j) { var q = b.shape[j]; return { x: p.x + (q.x - p.x) * f, y: p.y + (q.y - p.y) * f }; });
      }
      return { run: run, shape: sh };
    }
    var total = Math.max(t0, moveEnds, 1 / FPS);
    function yoAt(t) {
      if (!secs.length) return P(trick.start.yo);
      t = Math.max(0, Math.min(total, t));
      var s = secs[0]; for (var i = 0; i < secs.length; i++) if (t >= secs[i].t0) s = secs[i];
      var tl = t - s.t0, A = s.samples, lo = 0, hi = A.length - 1;
      if (hi < 1) return { x: A[0].x, y: A[0].y };
      while (hi - lo > 1) { var m = (lo + hi) >> 1; if (A[m].t < tl) lo = m; else hi = m; }
      var a = A[lo], b = A[hi], u = b.t > a.t ? Math.max(0, Math.min(1, (tl - a.t) / (b.t - a.t))) : 0;
      return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
    }
    // the strings at time t: the starting ones, with every event up to t applied
    function stringsAt(t) {
      var S2 = (trick.start.strings || []).map(function (s) { return { id: s.id, route: s.route.slice(), front: !!s.front, segFront: {} }; });
      function find(id) { for (var i = 0; i < S2.length; i++) if (S2[i].id === id) return S2[i]; return null; }
      function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
      events.forEach(function (e) {
        if (e.time > t + 1e-9) return;
        var s = find(e.s);
        if (e.type === 'add') { if (!s) S2.push({ id: e.s, route: e.route.slice(), front: !!e.front, segFront: {} }); }
        else if (!s) return;
        else if (e.type === 'remove') S2.splice(S2.indexOf(s), 1);
        else if (e.type === 'catch' || e.type === 'wrap') s.route.splice(Math.max(1, Math.min(s.route.length - 1, e.i == null ? s.route.length - 1 : e.i)), 0, e.at);
        else if (e.type === 'release') {   // (that one wrap: a finger the string goes round twice keeps the other)
          if (e.i != null && e.i > 0 && e.i < s.route.length - 1 && same(s.route[e.i], e.at)) s.route.splice(e.i, 1);
          else for (var i = 1; i < s.route.length - 1; i++) if (same(s.route[i], e.at)) { s.route.splice(i, 1); break; }
        }
        else if (e.type === 'anchor') s.route[e.end ? s.route.length - 1 : 0] = e.at;
        else if (e.type === 'front') { s.front = !!e.front; s.segFront = {}; }
        else if (e.type === 'yopass') {   // (the yoyo went behind this piece of the string: that piece is in front of it)
          if (e.seg) s.segFront[segKey(e.seg[0], e.seg[1])] = e.side === 'behind'; else s.front = e.side === 'behind';
        }
        else if (e.type === 'land') s.route.splice(Math.max(1, Math.min(s.route.length - 1, e.i == null ? 1 : e.i)), 0, { yo: 1, bend: e.bend == null ? 0.5 : e.bend, lid: e.lid });
      });
      return S2;
    }
    function at(t) {
      var yo0 = yoAt(t), yo = yo0, S2 = stringsAt(t);
      function where(a, depth) {
        if (a.f) return fingerAt(a.f, t);
        if (a.p) return pivotAt(a.p, t);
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
      // a yoyo landed on a string: the string folds at the yoyo; how far it gives (bend 0 to 1) holds the yoyo back
      // toward the line the string would run along without it
      S2.some(function (s) {
        return s.route.some(function (a, i) {
          if (!a.yo || a.bend == null || i < 1 || i > s.route.length - 2 || s.route[i - 1].yo || s.route[i + 1].yo) return false;
          var A = where(s.route[i - 1], 0), B = where(s.route[i + 1], 0), l2 = (B.x - A.x) * (B.x - A.x) + (B.y - A.y) * (B.y - A.y);
          var u = l2 ? Math.max(0, Math.min(1, ((yo0.x - A.x) * (B.x - A.x) + (yo0.y - A.y) * (B.y - A.y)) / l2)) : 0, N = { x: A.x + (B.x - A.x) * u, y: A.y + (B.y - A.y) * u };
          yo = { x: N.x + (yo0.x - N.x) * a.bend, y: N.y + (yo0.y - N.y) * a.bend };
          return true;
        });
      });
      return { yo: yo, routes: S2, strs: S2.map(function (s) {
        var L = pts(s); L.front = s.front; L.id = s.id;
        // the slack pieces: their in-between points, in the picture
        L.slack = {};
        for (var j = 0; j < s.route.length - 1; j++) {
          var sl = slackAt(s.id, segKey(s.route[j], s.route[j + 1]), t); if (!sl) continue;
          var fwd = JSON.stringify(s.route[j]) === sl.run.first, A = fwd ? L[j] : L[j + 1], B = fwd ? L[j + 1] : L[j], dx = B.x - A.x, dy = B.y - A.y;
          var mid = sl.shape.slice(1, -1).map(function (q) { return { x: A.x + q.x * dx - q.y * dy, y: A.y + q.x * dy + q.y * dx }; });
          L.slack[j] = fwd ? mid : mid.reverse();
        }
        L.segFront = s.route.slice(1).map(function (a, j) { var k = segKey(s.route[j], a); return k in s.segFront ? s.segFront[k] : s.front; });   // (each piece: in front of the yoyo or behind)
        return L;
      }) };
    }
    var markers = [];
    secs.forEach(function (s, i) { if (i) markers.push({ time: s.t0, type: 'section', label: 'Section ' + (i + 1) }); });
    (trick.slack || []).forEach(function (run) { (run.keys || []).forEach(function (k) { var sec = secs[k.sec]; if (sec) markers.push({ time: sec.t0 + (k.t || 0), type: (k.pts || []).length ? 'slack' : 'taut', label: run.s + ' ' + ((k.pts || []).length ? 'slack' : 'taut') + ' ' + aName(run.seg[0]) + '–' + aName(run.seg[1]) }); }); });
    [PV, FV].forEach(function (V) { Object.keys(V).forEach(function (id) { V[id].moves.forEach(function (m) { markers.push({ time: m.t0, type: 'pmove', label: id + ' moves' }); }); }); });
    events.forEach(function (e) { if (e.type === 'pass') return; markers.push({ time: e.time, type: e.type, label: e.type + ' ' + e.s + (e.at ? ' ' + aName(e.at) : '') + (e.seg ? ' ' + aName(e.seg[0]) + '–' + aName(e.seg[1]) : '') }); });
    return { total: total, fps: FPS, frames: Math.max(1, Math.round(total * FPS)), sections: secs, at: at, markers: markers, fingers: ch, pivots: pivots, pivotAt: pivotAt, fingerAt: fingerAt };
  }
  window.TRICK_ENGINE = { build: build, segKey: segKey, pieceFn: pieceFn, FINGERS: FINGERS, FINGER_NAMES: FINGER_NAMES, TRAPEZE: TRAPEZE, FPS: FPS, SPEED: SPEED };
})();
