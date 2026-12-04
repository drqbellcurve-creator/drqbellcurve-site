/* The string tricks for ZIP (js/zip-game.js): Buddha's Revenge, then the combo tricks Green Triangle and Eiffel Tower.
   Worked out in zip-lab/buddha-lab.html (the trick lab) and copied from there: every position is in the character
   picture's own pixels (896 x 1200), where K is the string's knot on his throwhand thumb and NI his other hand's
   index fingertip. STEPS run one after another (each with a length in seconds, where the yoyo is, and the tight
   strings as straight lines); TRICKS says which steps make each trick.
   window.ZIP_TRICK = { STEPS, starts, TOTAL, TRICKS, stepAt, posAt, P }. */
(function () {
'use strict';
var P = {
  K:  { x: 240, y: 641, name: 'throwhand: knot on the thumb' },
  NI: { x: 786, y: 593, name: 'non-throwhand: index fingertip' }
};

var L = 700;                       // the string's length, in picture pixels
function sub(a, b) { return { x: a.x - b.x, y: a.y - b.y }; }
function len(v) { return Math.hypot(v.x, v.y); }
function ang(c, p) { return Math.atan2(p.y - c.y, p.x - c.x); }
function on(c, r, a) { return { x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a) }; }
function ease(u) { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }
var D = Math.PI / 180;
var aNI = ang(P.K, P.NI), dNI = len(sub(P.NI, P.K)), rNI = L - dNI;

// The trick as steps: each has a name, a length in seconds, and where the yoyo is and which way the string runs at
// moment u (0 to 1). "path" lists the points the string runs through from the knot; 'Y' is the yoyo.
function arc(c, r, a0, a1) { return function (u) { return on(c, r, a0 + (a1 - a0) * ease(u)); }; }
// Keeping the yoyo close, with clean arcs: each path is pulled in towards the middle between the hands as a whole,
// so its loops stay round. Within REACH.r of that middle nothing moves (the hands, the mounts, and the loops right
// round the hands); further out the distance from it is eased in smoothly (t beyond r becomes t / (1 + t / c), so
// the further out, the more). Buddha's Revenge uses the gentlest c that keeps the path's lowest point above lim.low.
// The Escolar combo instead squashes everything below lim.y0 evenly upwards (an even squash keeps a loop a clean oval,
// where pinning just its bottom would flatten it), just enough that the lowest point reaches lim.floor, blending in over
// lim.blend pixels so there's no corner where it starts.
// For reference: the sole of his left shoe is at y 1166, and the yoyo is about 180 across.
var MIDH = { x: (P.K.x + P.NI.x) / 2, y: (P.K.y + P.NI.y) / 2 };
var REACH = { r: 400 };
// Buddha's Revenge: a wide path, and at the bottom of its big swing the yoyo's middle reaches the sole of his left
// shoe (so it dips half a yoyo below his shoes)
var WIDE = { c: 1400, low: 1163 };
// the Escolar combo: tighter (c), and the yoyo's path (its middle) stays half a yoyo above that sole, so above 1076
// (1072, as the smoothing can bulge a little). The squash starts below the Green Triangle mount (y 936).
var LOW = { c: 520, y0: 940, blend: 60, floor: 1072 };
var RAW = null;   // as drawn
function pullIn(p, c) {
  var dx = p.x - MIDH.x, dy = p.y - MIDH.y, d = Math.hypot(dx, dy), t = d - REACH.r;
  if (t <= 0 || !isFinite(c)) return p;
  var f = (REACH.r + t / (1 + t / c)) / d;
  return { x: MIDH.x + dx * f, y: MIDH.y + dy * f };
}
// the Escolar squash: below y0, s of the distance (blending in from 1 over `blend` pixels)
function squash(p, lim, s) {
  var t = p.y - lim.y0;
  if (t <= 0) return p;
  return { x: p.x, y: lim.y0 + s * t + (1 - s) * lim.blend * (1 - Math.exp(-t / lim.blend)) };
}
function catmull(pts) {
  var n = pts.length - 1;
  return function (f) {
    f = Math.max(0, Math.min(n, f));
    var i = Math.min(Math.floor(f), n - 1), u = f - i, p0 = pts[Math.max(i - 1, 0)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(i + 2, n)];
    function c(a, b, cc, d) { return 0.5 * (2 * b + (-a + cc) * u + (2 * a - 5 * b + 4 * cc - d) * u * u + (-a + 3 * b - 3 * cc + d) * u * u * u); }
    return { x: c(p0.x, p1.x, p2.x, p3.x), y: c(p0.y, p1.y, p2.y, p3.y) };
  };
}
// a smooth path through points (pulled in by lim; RAW = as drawn), with its length measured so it can be run at any
// speed. lead(first): points to start from, worked out once the path is pulled in (given its first point) and not moved. A Catmull-Rom curve through the points, resampled every
// PSTEP pixels along it and lightly smoothed (a moving average over PSMOOTH samples either side, narrowing to nothing
// at the ends so they stay put). f is a position along the original points: 0 at the first, 1 at the next ...
var PSTEP = 3, PSMOOTH = 10, PPASSES = 2;
function makePath(raw, lim, lead) {
  raw = raw.map(function (a) { return { x: a[0], y: a[1] }; });
  var n = raw.length - 1;
  function mapped(c) { return raw.map(function (p) { return pullIn(p, c); }); }
  function lowest(spl) { var m = -1e9; for (var f = 0; f <= n; f += 0.01) m = Math.max(m, spl(f).y); return m; }
  var pts = raw;
  if (lim) {
    // the gentlest pull that keeps its lowest point above lim.low
    var c = lim.c;
    if (lim.low && lowest(catmull(mapped(c))) > lim.low) {
      var lo = 20, hi = c;
      for (var it = 0; it < 30; it++) { var mid = (lo + hi) / 2; if (lowest(catmull(mapped(mid))) > lim.low) hi = mid; else lo = mid; }
      c = lo;
    }
    pts = mapped(c);
  }
  if (lead) pts = lead(pts[0]).concat(pts);
  n = pts.length - 1;
  var spl = catmull(pts);
  // the curve's own length at each f (every 0.01)
  var S = [0], q = spl(0), f, i;
  for (f = 0.01; f <= n + 1e-9; f += 0.01) { var r = spl(f); S.push(S[S.length - 1] + len(sub(r, q))); q = r; }
  var total = S[S.length - 1];
  function rawAtF(ff) { var k = Math.max(0, Math.min(S.length - 1, ff / 0.01)), j = Math.min(Math.floor(k), S.length - 2); return S[j] + (S[j + 1] - S[j]) * (k - j); }
  function fAtRaw(d) { var lo2 = 0, hi2 = S.length - 1; while (hi2 - lo2 > 1) { var m = (lo2 + hi2) >> 1; if (S[m] < d) lo2 = m; else hi2 = m; } return (lo2 + (d - S[lo2]) / ((S[hi2] - S[lo2]) || 1)) * 0.01; }
  // resampled evenly along it, eased up (Escolar), then smoothed
  var U = [];
  for (var d = 0; d < total; d += PSTEP) U.push(spl(fAtRaw(d)));
  U.push(spl(n));
  if (lim) {
    if (lim.floor) {
      // the even squash, just enough that the lowest point reaches lim.floor
      var T = -1e9; U.forEach(function (p) { T = Math.max(T, p.y - lim.y0); });
      if (T > lim.floor - lim.y0) {
        var b = lim.blend * (1 - Math.exp(-T / lim.blend)), sq = (lim.floor - lim.y0 - b) / (T - b);
        U = U.map(function (p) { return squash(p, lim, sq); });
      }
    }
    for (var pass = 0; pass < PPASSES; pass++) {
      U = U.map(function (p, j, A) {
        var w = Math.min(PSMOOTH, j, A.length - 1 - j), sx = 0, sy = 0;
        if (!w) return p;
        for (var o = -w; o <= w; o++) { sx += A[j + o].x; sy += A[j + o].y; }
        return { x: sx / (2 * w + 1), y: sy / (2 * w + 1) };
      });
    }
  }
  // the finished path's own length at each sample
  var N = [0];
  for (i = 1; i < U.length; i++) N.push(N[i - 1] + len(sub(U[i], U[i - 1])));
  function uAt(k) { k = Math.max(0, Math.min(U.length - 1, k)); var j = Math.min(Math.floor(k), U.length - 2), w = k - j; return { x: U[j].x + (U[j + 1].x - U[j].x) * w, y: U[j].y + (U[j + 1].y - U[j].y) * w }; }
  function nAt(k) { k = Math.max(0, Math.min(U.length - 1, k)); var j = Math.min(Math.floor(k), U.length - 2); return N[j] + (N[j + 1] - N[j]) * (k - j); }
  function at(ff) { return uAt(rawAtF(ff) / PSTEP); }
  function distAtF(ff) { return nAt(rawAtF(ff) / PSTEP); }
  function atDist(dd) {
    var lo3 = 0, hi3 = N.length - 1; while (hi3 - lo3 > 1) { var m = (lo3 + hi3) >> 1; if (N[m] < dd) lo3 = m; else hi3 = m; }
    var w = (dd - N[lo3]) / ((N[hi3] - N[lo3]) || 1); return { x: U[lo3].x + (U[hi3].x - U[lo3].x) * w, y: U[lo3].y + (U[hi3].y - U[lo3].y) * w };
  }
  return { at: at, atDist: atDist, distAtF: distAtF, length: N[N.length - 1], end: U[U.length - 1] };
}
// ---- the 1.5 mount (from 1.5reference01 / 02) ----
// The yoyo's flight, traced from 1.5reference02, in picture pixels: one smooth curve through these points.
var FLIGHT_PTS = [
  [-418, 874], [-300, 1120], [0, 1270], [471, 1290], [900, 1180], [1110, 900], [1130, 563],   // 0-6: breakaway, under him and up past NI
  [1020, 320], [700, 195], [391, 190], [80, 300], [-192, 683],                               // 7-11: over the top and down past the throwhand
  [-140, 930], [40, 1050], [290, 1070], [500, 960], [575, 763],                              // 12-16: under, and up between K and NI
  [500, 540], [310, 462], [130, 560], [100, 740], [140, 890], [205, 950]                     // 17-22: over K, down its left side and round up into the mount
];
var SPEED = makePath(FLIGHT_PTS, RAW).length / 3.6;   // picture pixels a second: the whole flight as drawn took 3.6 seconds
// Buddha's Revenge starts with the string straight out from the knot, 45 degrees up to the left, the yoyo level with
// the top of his head (y 32), and swings down from there round his hand (an arc, the string shortening a little) into
// the breakaway
var B_START = { x: P.K.x - (P.K.y - 32), y: 32 };
// the breakaway from there, one clean arc: part of an upright oval, from B_START (its upper left, 45 degrees round)
// down the left side, under his feet (its bottom at WIDE.low: the sole of his left shoe) and up past his pointing hand
// to where the (pulled in) traced flight goes up past NI (its point 6), which it then carries on from. Points every
// B_LEAD.step round the oval, B_START first; B_LEAD.skip: the traced points it stands in for
function B_LEAD(first) {
  var s45 = Math.SQRT1_2, B = (WIDE.low - B_START.y) / (1 + s45), y0 = WIDE.low - B;
  var af = Math.asin(Math.max(-1, Math.min(1, (first.y - y0) / B))), A = (first.x - B_START.x) / (Math.cos(af) + s45), x0 = B_START.x + s45 * A;
  var out = [], a0 = 225 * D;
  for (var a = a0; a > af + B_LEAD.step * 0.5; a -= B_LEAD.step) out.push({ x: x0 + A * Math.cos(a), y: y0 + B * Math.sin(a) });
  out[0] = B_START;
  B_LEAD.count = out.length;
  return out;
}
B_LEAD.step = 12 * D;
B_LEAD.skip = 6;
// where the string meets the throwhand: W is where it comes back over the top of the hand from NI,
// KL is where the loop round the yoyo's gap hangs from (the hand's outer side)
var W = { x: 255, y: 610 }, KL = { x: 222, y: 665 };
// the 1.5 mount: the yoyo hangs straight below the throwhand, about half a hand down
var MOUNT_Y = { x: 252, y: 905 };
// the breakaway into the 1.5 mount, as steps, along a flight pulled in by lim (the yoyo keeps the same speed, so a
// path pulled in closer gets round sooner). lead: where it starts from, before the traced flight (see B_LEAD).
function move1(lim, lead) {
  // the flight runs on into the 1.5 mount itself, so the settle is part of the same smooth curve
  var pts = (lead ? FLIGHT_PTS.slice(lead.skip) : FLIGHT_PTS).concat([[MOUNT_Y.x, MOUNT_Y.y]]);
  var FL = makePath(pts, lim, lead), o = lead ? lead.count - lead.skip : 0;   // o: how far the traced points have moved along
  var END = FLIGHT_PTS.length - 1 + o, dEnd = FL.distAtF(END), dAll = FL.length;
  function fly(a, b) { var da = FL.distAtF(a), db = FL.distAtF(b); return function (u) { return FL.atDist(da + (db - da) * u); }; }
  function flyTime(a, b) { return (FL.distAtF(b) - FL.distAtF(a)) / SPEED; }
  // the moment the yoyo comes up through the two strings between the hands (crosses the line from K to NI)
  var CROSS = (function () {
    for (var f = 15 + o; f < 18 + o; f += 0.005) {
      var p = FL.at(f), lineY = P.K.y + (p.x - P.K.x) * (P.NI.y - P.K.y) / (P.NI.x - P.K.x);
      if (p.x > P.K.x && p.x < P.NI.x && p.y < lineY) return f;
    }
    return 16.5 + o;
  })();
  // tight string everywhere: each step lists its strings as straight lines through these points
  return [
    { name: 'Breakaway: the yoyo swings down under him and up past NI', dur: flyTime(0, 6 + o), yo: fly(0, 6 + o), str: function (u, Y) { return [[P.K, Y]]; } },
    { name: 'The string catches NI; the yoyo goes over the top and down past the throwhand', dur: flyTime(6 + o, 11 + o), yo: fly(6 + o, 11 + o), str: function (u, Y) { return [[P.K, P.NI, Y]]; } },
    { name: 'The string comes back over the throwhand: two strings between the hands. The yoyo swings under him', dur: flyTime(11 + o, 16 + o), yo: fly(11 + o, 16 + o), str: function (u, Y) { return [[P.K, P.NI, W, Y]]; } },
    { name: 'Up through the two strings between the hands', dur: flyTime(16 + o, CROSS), yo: fly(16 + o, CROSS), str: function (u, Y) { return [[P.K, P.NI, W, Y]]; } },
    { name: 'A loop now hangs round the yoyo\'s gap: a second string from the throwhand. Over the hand and down its outer side', dur: flyTime(CROSS, END), yo: fly(CROSS, END),
      str: function (u, Y) { return [[P.K, P.NI, W, Y], [KL, Y]]; } },
    { name: 'It settles straight below the throwhand',
      dur: 1.6 * (dAll - dEnd) / SPEED, yo: function (u) { var e = u * (1.6 - 0.6 * u); /* arrives at full speed, slows but never stops */ return FL.atDist(dEnd + (dAll - dEnd) * e); },
      str: function (u, Y) { return [[P.K, P.NI, W, Y], [KL, Y]]; } },
    { name: '1.5 mount: two strings across between the hands, two strings down from the throwhand to the yoyo', dur: 0.001, yo: function () { return MOUNT_Y; },
      str: function (u, Y) { return [[P.K, P.NI, W, Y], [KL, Y]]; } }
  ];
}
var STEPS = move1(WIDE, B_LEAD);

// ---- move 2: from the 1.5 mount, a little pendulum toward NI, then the other way round (clockwise on screen):
// back left, up and over the throwhand, across the top, round the right side of NI, landing a hand below NI ----
var R2 = len(sub(MOUNT_Y, W)), A0 = ang(W, MOUNT_Y), SWING = 24 * D;   // the strings' length from the hand; the little swing, in degrees
var BELOW_NI = { x: 790, y: 850 };                                       // where it lands: a full hand below NI
var NT = { x: 790, y: 583 };                                             // the top of NI's finger, where the strings now cross it
var PATH2 = makePath([
  [MOUNT_Y.x, MOUNT_Y.y], [120, 872], [10, 760], [-45, 610], [10, 450], [130, 345], [300, 298],   // back left and up over the throwhand
  [520, 318], [740, 388], [930, 470], [1010, 610], [960, 770], [870, 845], [BELOW_NI.x, BELOW_NI.y] // across the top, round NI, down under it
], WIDE);
// speed along it: picks up from the pendulum's speed to full speed, holds it, then slows to a stop for the landing
var V0 = SWING * Math.PI / 0.55 * R2, V1 = SPEED, STOP = 260;
function v2(d) { var L2 = PATH2.length; if (d > L2 - STOP) return Math.max(V1 * (L2 - d) / STOP, 0.4 * V1); return V0 + (V1 - V0) * Math.min(1, d / (L2 * 0.25)); }
var T2 = [0], D2 = [0];
for (var dd = 0; dd < PATH2.length; dd += 2) { T2.push(T2[T2.length - 1] + 2 / v2(dd + 1)); D2.push(Math.min(dd + 2, PATH2.length)); }
function distAtTime2(t) { var lo = 0, hi = T2.length - 1; while (hi - lo > 1) { var m = (lo + hi) >> 1; if (T2[m] < t) lo = m; else hi = m; } return D2[lo] + (D2[hi] - D2[lo]) * (t - T2[lo]) / ((T2[hi] - T2[lo]) || 1); }
function timeAtDist2(d) { var i = 0; while (i < D2.length - 1 && D2[i] < d) i++; return T2[i]; }
// From here on the string makes a triangle: the throwhand, NI, and the yoyo.
//  - K to NI: the string across between the hands (it stays put)
//  - NI to the yoyo: the top string from NI. While the yoyo hangs below the throwhand it bends over the top of the
//    hand (NI -> W -> yoyo); once the yoyo rises above the line from NI through W it comes off the hand and runs
//    straight from NI to the yoyo, the triangle's long side
//  - the throwhand to the yoyo: the loop round the yoyo's gap (KL -> yoyo); once the yoyo comes round past level with NI,
//    this one swings under NI and runs straight from the throwhand to the yoyo: the second triangle
function side(a, b, p) { return (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x); }
var UNW2 = (function () {        // the top string comes off the throwhand
  for (var d = 0; d < PATH2.length; d += 2) { if (side(P.NI, W, PATH2.atDist(d)) > 0) return timeAtDist2(d); }
  return 0.3;
})();
var WRAP2 = (function () {       // the throwhand's string swings under NI
  for (var d = PATH2.length * 0.5; d < PATH2.length; d += 2) {
    var y = PATH2.atDist(d);
    if (y.x > NT.x && side(KL, NT, y) > 0) return timeAtDist2(d);
  }
  return T2[T2.length - 1] * 0.8;
})();
var TEND2 = T2[T2.length - 1], LAND2 = Math.max(WRAP2, timeAtDist2(PATH2.length - STOP));
function run2(t0, t1) { return function (u) { return PATH2.atDist(distAtTime2(t0 + (t1 - t0) * u)); }; }
var ACROSS = [P.K, P.NI];
STEPS.push(
  { name: 'Move 2: a little pendulum swing toward NI', dur: 0.55, yo: function (u) { return on(W, R2, A0 - SWING * Math.sin(Math.PI * u)); },
    str: function (u, Y) { return [ACROSS, [P.NI, W, Y], [KL, Y]]; } },
  { name: 'On the way back it keeps going: left, and up past the throwhand', dur: UNW2, yo: run2(0, UNW2),
    str: function (u, Y) { return [ACROSS, [P.NI, W, Y], [KL, Y]]; } },
  { name: 'The top string comes off the hand and runs straight from NI to the yoyo: a triangle, over the top', dur: WRAP2 - UNW2, yo: run2(UNW2, WRAP2),
    str: function (u, Y) { return [ACROSS, [P.NI, Y], [KL, Y]]; } },
  { name: 'Past level with NI: the throwhand\'s string swings under NI and runs straight to the yoyo, a second triangle', dur: LAND2 - WRAP2, yo: run2(WRAP2, LAND2),
    str: function (u, Y) { return [ACROSS, [P.NI, Y], [KL, Y]]; } },
  { name: 'It settles a full hand below NI', dur: TEND2 - LAND2, yo: run2(LAND2, TEND2),
    str: function (u, Y) { return [ACROSS, [P.NI, Y], [KL, Y]]; } },
  { name: 'Below NI: the triangle from the throwhand: across to NI, down from NI, and straight back from the throwhand', dur: 0.001, yo: function () { return BELOW_NI; },
    str: function (u, Y) { return [ACROSS, [P.NI, Y], [KL, Y]]; } }
);

// ---- move 3: from below NI, a little pendulum to the left, then back right and up round the top of NI (anticlockwise
// on screen), down through the middle between the hands and onto the string across them: it pulls that string down
// into a V, a triangle pointing down with the yoyo at its tip, a hand's width below the hands ----
// speed along a path: picks up from v0 to full speed over the first quarter, then slows to a stop over the last `stop`
function timed(path, v0, v1, stop, vEnd) {   // vEnd: the speed it arrives at (it never quite stops unless told to)
  function v(d) { var L = path.length; if (d > L - stop) return Math.max(v1 * (L - d) / stop, vEnd || 90); return v0 + (v1 - v0) * Math.min(1, d / (L * 0.25)); }
  var T = [0], Ds = [0];
  for (var d = 0; d < path.length; d += 2) { T.push(T[T.length - 1] + 2 / v(d + 1)); Ds.push(Math.min(d + 2, path.length)); }
  function distAt(t) { var lo = 0, hi = T.length - 1; while (hi - lo > 1) { var m = (lo + hi) >> 1; if (T[m] < t) lo = m; else hi = m; } return Ds[lo] + (Ds[hi] - Ds[lo]) * (t - T[lo]) / ((T[hi] - T[lo]) || 1); }
  function timeAt(d) { var i = 0; while (i < Ds.length - 1 && Ds[i] < d) i++; return T[i]; }
  return { end: T[T.length - 1], timeAt: timeAt, run: function (t0, t1) { return function (u) { return path.atDist(distAt(t0 + (t1 - t0) * u)); }; } };
}
var R3 = len(sub(BELOW_NI, P.NI)), A3 = ang(P.NI, BELOW_NI), SW3 = 20 * D, PEND3 = 0.6;
var V_MID = { x: 515, y: 800 };   // the V's tip: midway between the hands, a hand's width below them
function aroundNI(deg) { return [P.NI.x + R3 * Math.cos(deg * D), P.NI.y + R3 * Math.sin(deg * D)]; }
var PATH3 = makePath([[BELOW_NI.x, BELOW_NI.y], aroundNI(60), aroundNI(20), aroundNI(-20), aroundNI(-60), aroundNI(-100), aroundNI(-140), aroundNI(-170),
  [522, 650], [516, 740], [V_MID.x, V_MID.y]], WIDE);
var RUN3 = timed(PATH3, SW3 * Math.PI / PEND3 * R3, SPEED, 200, 0.4 * SPEED);
// the moment it comes down through the string across the hands and catches it
var CATCH3 = (function () { for (var d = PATH3.length * 0.6; d < PATH3.length; d += 2) if (side(P.K, P.NI, PATH3.atDist(d)) > 0) return RUN3.timeAt(d); return RUN3.end * 0.9; })();
// the moment the yoyo, coming up round the right of NI, rises past level with NI: the top string from K now runs
// straight to the yoyo, one side of a triangle (K, NI, yoyo) that changes shape over the top
var PAR3 = (function () { for (var d = 0; d < PATH3.length; d += 2) { var y = PATH3.atDist(d); if (y.x > P.NI.x && y.y < P.NI.y) return RUN3.timeAt(d); } return CATCH3 * 0.4; })();
STEPS.push(
  { name: 'Move 3: a little pendulum swing to the left, hanging from NI', dur: PEND3, yo: function (u) { return on(P.NI, R3, A3 + SW3 * Math.sin(Math.PI * u)); },
    str: function (u, Y) { return [ACROSS, [P.NI, Y], [KL, Y]]; } },
  { name: 'Back to the right and up round the right side of NI', dur: PAR3, yo: RUN3.run(0, PAR3),
    str: function (u, Y) { return [ACROSS, [P.NI, Y], [KL, Y]]; } },
  { name: 'Past level with NI: the top string from K runs straight to the yoyo, a triangle that changes shape over the top', dur: CATCH3 - PAR3, yo: RUN3.run(PAR3, CATCH3),
    str: function (u, Y) { return [ACROSS, [P.K, Y], [P.NI, Y]]; } },
  { name: 'Between the hands the triangle flattens to lines; then one string from each hand goes down to the yoyo, under the string across', dur: RUN3.end - CATCH3, yo: RUN3.run(CATCH3, RUN3.end),
    str: function (u, Y) { return [ACROSS, [P.K, Y], [P.NI, Y]]; } },
  { name: 'The mount: an upside-down triangle, the string across the hands its top side, the yoyo at its tip a hand\'s width below', dur: 0.001, yo: function () { return V_MID; },
    str: function (u, Y) { return [ACROSS, [P.K, Y], [P.NI, Y]]; } }
);

// ---- move 4, the last: from the upside-down triangle back into the 1.5 mount. The yoyo sinks and the triangle
// lengthens (the hands stay where they are); then the triangle snaps short again, and that throws the yoyo up through
// the middle between the hands, over the back of the throwhand and down into the 1.5 mount.
var SINK = 130;                            // how far the yoyo sinks (picture pixels)
var LOW4 = { x: V_MID.x, y: V_MID.y + SINK };
var PATH4 = makePath([[LOW4.x, LOW4.y], [V_MID.x, V_MID.y], [513, 650], [500, 540], [310, 462], [130, 560], [100, 740], [140, 890], [205, 950], [MOUNT_Y.x, MOUNT_Y.y]], WIDE);
var RUN4 = timed(PATH4, 500, SPEED, 220, 0.4 * SPEED);
// the moment it comes up through the string across the hands; and the moment the string from NI comes down over the top
// of the throwhand (the yoyo has gone over it and down its far side)
var UP4 = (function () { for (var d = 0; d < PATH4.length; d += 2) if (side(P.K, P.NI, PATH4.atDist(d)) < 0) return RUN4.timeAt(d); return 0.2; })();
var OVER4 = (function () { for (var d = PATH4.length * 0.4; d < PATH4.length; d += 2) { var y = PATH4.atDist(d); if (y.x < W.x && side(P.NI, W, y) < 0) return RUN4.timeAt(d); } return RUN4.end * 0.8; })();
STEPS.push(
  { name: 'Move 4: the yoyo sinks and the triangle lengthens', dur: 0.55,
    yo: function (u) { var e = u * (1.3 - 0.3 * u);   /* still moving when it turns back up */ return { x: V_MID.x, y: V_MID.y + SINK * e }; },
    str: function (u, Y) { return [ACROSS, [P.K, Y], [P.NI, Y]]; } },
  { name: 'The triangle snaps short and throws the yoyo up through the middle', key: 'up', dur: UP4, yo: RUN4.run(0, UP4),
    str: function (u, Y) { return [ACROSS, [P.K, Y], [P.NI, Y]]; } },
  { name: 'Up through the string across the hands, over the back of the throwhand', dur: OVER4 - UP4, yo: RUN4.run(UP4, OVER4),
    str: function (u, Y) { return [ACROSS, [P.NI, Y], [KL, Y]]; } },
  { name: 'Down its far side: the string from NI comes over the top of the throwhand, and it settles in the 1.5 mount', key: 'left', overK: true, dur: RUN4.end - OVER4, yo: RUN4.run(OVER4, RUN4.end),
    str: function (u, Y) { return [[P.K, P.NI, W, Y], [KL, Y]]; } },
  { name: 'Back in the 1.5 mount', dur: 0.001, yo: function () { return MOUNT_Y; },
    str: function (u, Y) { return [[P.K, P.NI, W, Y], [KL, Y]]; } }
);

// ======== GREEN TRIANGLE: the first combo trick, from the 1.5 mount that Buddha's Revenge ends in ========
// The yoyo's path, traced from greentrianglereference01.PNG (drawn at 0.498 of the picture, offset 217.5, 8.8) and
// smoothed: clockwise the whole way. From the 1.5 mount left and up round the throwhand, over it, down through the
// middle under NI, the big loop (up the far right, over both hands and his head, down the left, under his feet), up
// round NI's right side, over NI and down its left side, finishing just right of the middle below the hands.
var GREF = [[300,494],[260,482],[230,462],[210,435],[203,400],[203,360],[215,330],[235,302],[270,285],[310,270],[345,253],[375,258],[395,278],
  [415,312],[440,345],[465,395],[490,430],[520,465],[555,500],[600,520],[660,527],[705,518],[740,495],[765,462],[782,420],[787,350],[775,300],
  [745,250],[700,210],[600,178],[500,150],[400,143],[300,145],[250,152],[212,168],[190,200],[170,245],[158,300],[155,380],[162,460],[185,500],
  [230,535],[300,562],[370,582],[450,592],[550,594],[640,590],[690,573],[712,540],[730,480],[745,420],[745,370],[733,330],[712,298],[680,265],
  [640,247],[580,240],[530,245],[505,262],[492,300],[487,350],[490,410],[500,455],[518,485]];
var GPTS = GREF.map(function (a) { return [(a[0] - 217.5) / 0.498, (a[1] - 8.8) / 0.498]; });
// smoothing: each point eased toward its neighbours a few times (the ends stay put), taking out the hand-drawn wobble
for (var sm = 0; sm < 4; sm++) GPTS = GPTS.map(function (p, i, a) { return i === 0 || i === a.length - 1 ? p : [(a[i - 1][0] + 2 * p[0] + a[i + 1][0]) / 4, (a[i - 1][1] + 2 * p[1] + a[i + 1][1]) / 4]; });
// the start, out of the swing in the 1.5 mount: the swing is an arc round the hand at R2 (about 295); the traced path
// goes round the same hand further out (about 360), so its first three points are replaced by an arc that carries on
// from the swing and widens smoothly out to the trace where they're going the same way (its fourth point), with no kick
(function () {
  var j = GPTS[3], a1 = Math.atan2(j[1] - W.y, j[0] - W.x), r1 = Math.hypot(j[0] - W.x, j[1] - W.y);
  for (var i = 0; i < 3; i++) {
    var k = (i + 1) / 4, e = k * k * (3 - 2 * k), p = on(W, R2 + (r1 - R2) * e, A0 + (a1 - A0) * k);
    GPTS[i] = [p.x, p.y];
  }
})();
var G_END = { x: (575 - 217.5) / 0.498, y: (475 - 8.8) / 0.498 };   // where it settles (greentrianglereference02.PNG)
// Green Triangle starts with the same swing to the right in the 1.5 mount as move 2 of Buddha's Revenge, and
// comes back through the mount at the swing's speed, on round to the left and up over the throwhand
var GSW = SWING, GSW_T = 0.55, GSW_V = GSW * Math.PI / GSW_T * R2;
// the green triangle: the string across from K over NI and down to the yoyo, and the yoyo's own string looped over the
// string across at its middle, M, so two strings come down from there
var M_ = { x: 527, y: 620 }, M1 = { x: 517, y: 618 }, M2 = { x: 539, y: 616 };
var TRI = function (u, Y) { return [ACROSS, [P.NI, Y], [KL, Y]]; };
var STR_15 = function (u, Y) { return [[P.K, P.NI, W, Y], [KL, Y]]; };
var STR_G = function (u, Y) { return [[P.K, P.NI, Y], [M1, Y], [M2, Y]]; };
// a Green Triangle through these traced points: its path, how it runs, and the moments the strings change
function greenRun(pts) {
  var path = makePath([[MOUNT_Y.x, MOUNT_Y.y]].concat(pts, [[G_END.x, G_END.y]]), LOW), run = timed(path, GSW_V, SPEED, 220);
  // the top string from NI comes off the throwhand (as in move 2); and the last time it comes down through the string
  // across, between the hands, where its string catches that one
  var unw = (function () { for (var d = 0; d < path.length; d += 2) if (side(P.NI, W, path.atDist(d)) > 0) return run.timeAt(d); return 0.2; })();
  var cat = (function () {
    var last = path.length * 0.8;
    for (var d = path.length * 0.8; d < path.length; d += 2) { var y = path.atDist(d); if (side(P.K, P.NI, y) < 0) last = d; }
    return run.timeAt(last + 2);
  })();
  return { path: path, run: run, unw: unw, cat: cat, at: function (i) { return run.timeAt(path.distAtF(i)); } };
}
// its steps: the swing in 1.5, then the stretches between `marks` (named), then the finished mount
function greenSteps(G, marks, names) {
  STEPS.push({ name: 'Green Triangle: a swing to the right in the 1.5 mount (as in move 2)', dur: GSW_T, yo: function (u) { return on(W, R2, A0 - GSW * Math.sin(Math.PI * u)); }, str: STR_15 });
  names.forEach(function (nm, k) {
    var t0 = marks[k], t1 = marks[k + 1], last = k === names.length - 1;
    STEPS.push({ name: nm, dur: t1 - t0, yo: G.run.run(t0, t1), str: k === 0 ? STR_15 : last ? STR_G : TRI });
  });
  STEPS.push({ name: 'GREEN TRIANGLE: the string across is its top side, one string down from NI, two down from the middle', dur: 0.5, yo: function () { return G.path.end; }, str: STR_G });
}
// the full Green Triangle (after a quadruple or quintuple): the big loop round both hands before it goes in
var GF = greenRun(GPTS), PATHG = GF.path;
var GSTART = STEPS.length;
greenSteps(GF, [0, GF.unw, GF.at(19), GF.at(26), GF.at(39), GF.at(49), GF.cat, GF.run.end], [
  'Green Triangle: from the 1.5 mount, left and up round the throwhand',
  'Over the throwhand: the string from NI comes off the hand and runs straight to the yoyo; down through the middle, under NI',
  'Up the far right side: the big loop starts',
  'Over both hands and his head, and down the left side',
  'Under his feet and up the right side of NI',
  'Over NI and down its left side, between the hands',
  'Its string catches the string across, in the middle: it settles into the green triangle'
]);
// the short Green Triangle (after a double or triple): no big loop. After its first time under and up round NI it goes
// over the top of NI and straight down between the hands, onto the full one's last stretch (from point 58), with one
// point between to join them round NI
var G_JOIN = on(P.NI, 175, -112 * D);
var GS = greenRun(GPTS.slice(0, 29).concat([[G_JOIN.x, G_JOIN.y]], GPTS.slice(58)));

// ======== EIFFEL TOWER: the final super multiplier, from the Green Triangle mount ========
// The path, traced from effeltowerpath01.PNG (drawn at 0.502 of the picture, offset 307.5, 54.2) by following the red line,
// put in the order its loops join, clockwise throughout: up through the middle; round NI; the big loop (over NI, down the
// far right, under his feet, up the left, over the throwhand, back to the middle); then down through the middle, under,
// up the left, over the top of the throwhand and down through the middle to finish.
var ETRACE = [[676,527],[674,523],[669,508],[667,494],[665,479],[661,465],[654,451],[646,438],[638,426],[631,413],[625,399],[620,385],[612,372],[605,359],[598,345],[591,332],[582,320],[571,311],[559,300],[549,290],[538,279],[526,270],[513,263],[500,256],[487,249],[473,243],[458,240],[444,237],[429,235],[414,234],[399,233],[384,235],[369,238],[355,243],[342,251],[330,259],[318,268],[310,281],[303,294],[299,308],[295,323],[290,337],[288,352],[290,367],[294,381],[295,396],[297,411],[301,425],[307,439],[314,452],[320,466],[324,481],[328,495],[336,508],[347,517],[359,526],[372,534],[385,541],[397,550],[410,558],[425,562],[440,562],[455,559],[469,557],[484,553],[497,546],[509,537],[519,526],[528,514],[535,501],[540,486],[546,473],[551,459],[554,444],[560,430],[566,416],[571,402],[576,388],[581,374],[588,361],[595,347],[596,333],[585,323],[573,314],[562,303],[552,292],[541,282],[530,272],[517,265],[503,258],[490,251],[477,244],[462,240],[447,238],[432,236],[418,234],[403,233],[388,234],[373,237],[359,242],[346,249],[333,257],[321,266],[311,277],[305,291],[300,305],[297,319],[291,333],[288,348],[290,363],[295,377],[295,392],[296,407],[300,421],[305,435],[312,449],[318,462],[323,477],[327,491],[334,504],[344,515],[356,524],[369,532],[382,539],[394,548],[407,556],[421,561],[436,562],[451,560],[466,558],[480,554],[494,548],[506,539],[517,529],[526,517],[534,504],[538,490],[544,476],[550,462],[554,448],[559,433],[564,420],[570,406],[575,392],[580,378],[586,364],[593,351],[596,336],[586,325],[575,315],[564,305],[553,294],[543,283],[531,274],[519,266],[506,259],[492,252],[478,246],[464,241],[449,238],[435,236],[420,235],[405,233],[390,234],[375,236],[361,241],[347,248],[335,256],[322,264],[312,275],[306,289],[300,303],[297,317],[292,331],[288,346],[289,361],[294,375],[295,390],[293,405],[292,420],[292,435],[296,449],[301,463],[308,477],[314,491],[319,505],[327,517],[336,529],[345,541],[356,552],[366,562],[379,571],[392,579],[404,586],[417,594],[430,602],[443,610],[456,617],[469,624],[483,630],[497,635],[512,639],[526,643],[541,647],[555,649],[570,652],[585,654],[600,656],[615,657],[630,657],[645,657],[660,657],[675,655],[690,654],[704,651],[719,648],[733,643],[747,637],[761,631],[774,624],[788,618],[801,610],[814,603],[826,595],[838,586],[849,575],[858,563],[867,551],[876,539],[885,527],[893,515],[900,502],[907,488],[912,474],[913,459],[912,444],[909,429],[904,415],[897,402],[889,389],[880,377],[870,366],[860,355],[850,343],[840,332],[830,322],[818,313],[806,304],[794,295],[783,284],[772,274],[759,267],[745,262],[730,258],[716,256],[701,253],[686,250],[671,251],[657,256],[643,261],[632,271],[622,282],[610,292],[599,301],[595,316],[597,330],[596,345],[590,359],[582,372],[577,386],[571,400],[567,414],[561,428],[555,442],[550,456],[546,470],[541,484],[534,498],[529,512],[521,524],[511,535],[499,544],[486,552],[472,557],[457,559],[442,561],[427,562],[413,559],[399,552],[387,543],[375,535],[362,527],[349,519],[338,509],[328,497],[323,484],[319,469],[315,455],[309,441],[302,427],[297,413],[295,399],[294,384],[298,369],[305,356],[313,343],[321,330],[331,319],[344,311],[358,307],[373,304],[387,300],[401,295],[416,293],[431,294],[446,296],[461,299],[474,305],[487,313],[500,321],[511,331],[523,340],[534,350],[544,361],[553,374],[560,387],[568,399],[577,412],[584,424],[590,438],[595,452],[598,467],[597,482],[595,497],[593,512],[591,526],[590,536]];
var ENI = [[610,295],[660,283],[740,285],[800,300],[835,340],[845,400],[830,440],[790,470],[720,482],[660,470],[625,440],[605,400],[598,360]];
var ESEG = [ETRACE.slice(0, 16), ENI, ETRACE.slice(147, 266).reverse(), ETRACE.slice(266)];
var EREF = [], EMARK = [];
ESEG.forEach(function (s, k) { s.forEach(function (p, i) { if (i % 2 === 0 || i === s.length - 1 || k === 1) EREF.push(p); }); EMARK.push(EREF.length - 1); });
var EPTS = EREF.map(function (a) { return [(a[0] - 307.5) / 0.502, (a[1] - 54.2) / 0.502]; });
for (var sm2 = 0; sm2 < 4; sm2++) EPTS = EPTS.map(function (p, i, a) { return i === 0 || i === a.length - 1 ? p : [(a[i - 1][0] + 2 * p[0] + a[i + 1][0]) / 4, (a[i - 1][1] + 2 * p[1] + a[i + 1][1]) / 4]; });
EPTS[0] = [G_END.x, G_END.y];
// the tower (effeltowermount02.PNG, drawn at 0.502, offset 146.5, 2.2): the yoyo low down, under the middle
var E_END = { x: (445 - 146.5) / 0.502, y: (505 - 2.2) / 0.502 };   // as drawn; the path eases it up above the LOW line (PATHE.end)
var EM = { x: (455 - 146.5) / 0.502, y: (309 - 2.2) / 0.502 };   // the top of the tower, on the string across
var PATHE = makePath(EPTS.concat([[E_END.x, E_END.y]]), LOW);
var RUNE = timed(PATHE, 500, SPEED, 220);
function eTime(i) { return RUNE.timeAt(PATHE.distAtF(i)); }
// where the string from K meets the string from NI to the yoyo: a little under halfway down it
function EJ(Y) { return { x: P.NI.x + (Y.x - P.NI.x) * 0.42, y: P.NI.y + (Y.y - P.NI.y) * 0.42 }; }
var TOWER = function (u, Y) { var j = EJ(Y); return [ACROSS, [P.NI, Y], [P.K, j], [j, EM, Y]]; };
// leaving the Green Triangle: until it rises up through the string across, the triangle's strings stay as they were
var E_UP = (function () { for (var d = 0; d < PATHE.length * 0.2; d += 2) if (side(P.K, P.NI, PATHE.atDist(d)) < 0) return RUNE.timeAt(d); return 0.1; })();
// the last time it comes down through the string across: the strings make the tower from there
var E_DOWN = (function () { var last = PATHE.length * 0.85; for (var d = PATHE.length * 0.85; d < PATHE.length; d += 2) if (side(P.K, P.NI, PATHE.atDist(d)) < 0) last = d; return RUNE.timeAt(last + 2); })();
var ESTART = STEPS.length;
var eMarks = [0, E_UP, eTime(EMARK[0]), eTime(EMARK[1]), eTime(EMARK[2]), E_DOWN, RUNE.end];
var eNames = [
  'Eiffel Tower: from the Green Triangle, up through the middle',
  'Up through the string across: the triangle between the hands and the yoyo again',
  'Round NI: over it, down its right side, under it, back to the middle',
  'The big loop: over NI, down the far right, under his feet, up the left, over the throwhand, back to the middle',
  'Down through the middle, under, up the left and over the top of the throwhand',
  'Down through the middle for the last time: the strings build the tower'
];
eNames.forEach(function (nm, k) {
  var t0 = eMarks[k], t1 = eMarks[k + 1];
  STEPS.push({ name: nm, dur: t1 - t0, yo: RUNE.run(t0, t1),
    str: k === 0 ? function (u, Y) { return [[P.K, P.NI, Y], [M1, Y], [M2, Y]]; } : k === 5 ? TOWER : TRI });
});
STEPS.push({ name: 'EIFFEL TOWER: the string across, NI down to the yoyo, K across to it, and the tower\'s crossbar and leg from the middle', dur: 0.5, yo: function () { return PATHE.end; }, str: TOWER });
var EEND = STEPS.length;
// the Escolar combo's own breakaway into the 1.5 mount (lower than Buddha's Revenge's), after everything else
var XSTART = STEPS.length;
STEPS = STEPS.concat(move1(LOW));
// and its short Green Triangle (after a double or triple), after that
var GS_START = STEPS.length;
greenSteps(GS, [0, GS.unw, GS.at(19), GS.cat, GS.run.end], [
  'Green Triangle: from the 1.5 mount, left and up round the throwhand',
  'Over the throwhand: the string from NI comes off the hand and runs straight to the yoyo; down through the middle, under NI',
  'Up the right side of NI, over it, and straight down its left side, between the hands',
  'Its string catches the string across, in the middle: it settles into the green triangle'
]);
var starts = [], TOTAL = 0;
STEPS.forEach(function (s) { starts.push(TOTAL); TOTAL += s.dur; });
function stepAt(tt) { var i = STEPS.length - 1; while (i > 0 && starts[i] > tt) i--; return i; }
// each trick: rate = how fast it plays (all quick); land = its points; mult = what it multiplies the run by
var TRICKS = [
  { name: "BUDDHA'S REVENGE", a: 0, b: GSTART, land: 3000, mult: 1, rate: 2 },
  { name: 'GREEN TRIANGLE', a: GSTART, b: ESTART, land: 3000, mult: 2, rate: 2.3 },
  { name: 'EIFFEL TOWER', a: ESTART, b: EEND, land: 5000, mult: 3, rate: 2.3 }
];
function posAt(tt) { var i = stepAt(tt); return STEPS[i].yo(Math.max(0, Math.min(1, (tt - starts[i]) / STEPS[i].dur))); }
TRICKS.forEach(function (tr) {
  tr.end = starts[tr.b - 1];          // it lands: the start of its last step (the finished mount)
});
// ESC_THROW: the Escolar combo's breakaway, from its start to the moment it's in the 1.5 mount
var ESC_THROW = { a: starts[XSTART], m15: starts[GS_START - 1] };
// GREEN_SHORT: the short Green Triangle, from its swing in 1.5 to the moment it's in the mount
var GREEN_SHORT = { a: starts[GS_START], end: starts[STEPS.length - 1] };
window.ZIP_TRICK = { STEPS: STEPS, starts: starts, TOTAL: TOTAL, TRICKS: TRICKS, stepAt: stepAt, posAt: posAt, P: P, ESC_THROW: ESC_THROW, GREEN_SHORT: GREEN_SHORT, GSW_T: GSW_T };
})();
