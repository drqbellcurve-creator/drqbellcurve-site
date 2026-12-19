/* Yuuki Slack, for the ZIP game: GENERATED from zip-lab/yuuki-lab.html by zip-lab/make-yuuki.js (don't edit here).
   Move 1 from the trapeze into the mount, then move 2, which lands back in that mount and can go again.
   Everything is in the character picture's pixels (896 x 1200). */
(function () {
'use strict';
var P = {
  K:  { x: 240, y: 641, name: 'throwhand: knot on the thumb' },
  W:  { x: 291, y: 712, name: 'throwhand: where it catches the loop' },
  NI: { x: 786, y: 593, name: 'non-throwhand: index fingertip' },
  NT: { x: 789, y: 584, name: 'top of that finger (the yoyo\'s string goes over it)' }
};
var TRAPEZE = { x: 573, y: 801 };                  // the yoyo at rest, as in js/zip-game.js
var DON = { x: 515, y: 770 };                      // the double or nothing: the yoyo between the hands, below them
var SPRITE = { w: 178, h: 194 };
function sub(a, b) { return { x: a.x - b.x, y: a.y - b.y }; }
function len(v) { return Math.hypot(v.x, v.y); }
function lerp(a, b, t) { return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }; }
function ease(u) { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }

// a smooth curve through points (Catmull-Rom), measured so it can be run at a steady speed
function catmull(pts) {
  var n = pts.length - 1;
  return function (f) {
    f = Math.max(0, Math.min(n, f));
    var i = Math.min(Math.floor(f), n - 1), u = f - i, p0 = pts[Math.max(i - 1, 0)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(i + 2, n)];
    function c(a, b, cc, d) { return 0.5 * (2 * b + (-a + cc) * u + (2 * a - 5 * b + 4 * cc - d) * u * u + (-a + 3 * b - 3 * cc + d) * u * u * u); }
    return { x: c(p0.x, p1.x, p2.x, p3.x), y: c(p0.y, p1.y, p2.y, p3.y) };
  };
}
function makePath(pts) {
  var n = pts.length - 1, at = catmull(pts);
  var F = [0], Dd = [0], q = at(0);
  for (var f = 0.01; f <= n + 1e-9; f += 0.01) { var r = at(f); F.push(f); Dd.push(Dd[Dd.length - 1] + len(sub(r, q))); q = r; }
  return {
    length: Dd[Dd.length - 1],
    atDist: function (d) { var lo = 0, hi = Dd.length - 1; while (hi - lo > 1) { var m = (lo + hi) >> 1; if (Dd[m] < d) lo = m; else hi = m; } return at(F[lo] + (F[hi] - F[lo]) * (d - Dd[lo]) / ((Dd[hi] - Dd[lo]) || 1)); }
  };
}

// Two paths (drag their dots with "edit the paths"):
// YOYO: from the trapeze round NI (about 300 from it, the yoyo's string over the finger): down and under it, up its
//   right side, over the top, down its left side, and into the double or nothing.
// LOOP: the far end of the loop of slack (the bottom of the U): it starts at the yoyo (the string runs through its
//   gap in the trapeze), swings out wider than the yoyo, under, up the right, over the top, and down onto the
//   throwhand (P.W), passing the yoyo on the way.
var PATHS = {
  yoyo: [[573, 801], [684, 873], [838, 887], [997, 804], [1080, 645], [1056, 467], [935, 335], [760, 296], [594, 365], [506, 491], [488, 593], [DON.x, DON.y]],
  loop: [[573, 805], [600, 960], [780, 1070], [1050, 985], [1200, 720], [1160, 420], [960, 240], [700, 200], [460, 270], [310, 420], [P.W.x, P.W.y]],
  // move 2: from the bottom of the dip, it bounces up off the string and goes round NI twice, clockwise (the other
  // way from move 1: left, up, over the top, down the right, under), and lands back in the double or nothing
  circle: [[548, 812], [500, 712], [476, 593], [567, 374], [786, 283], [1005, 374], [1096, 593], [1005, 812], [786, 903], [567, 812],
           [476, 593], [567, 374], [786, 283], [1005, 374], [1096, 593], [1005, 812], [786, 903], [645, 869], [DON.x, DON.y]]
};
// The slack, as the user shaped it (2026-12-18), at moments of the swing: the loose string from the knot (K) to NI runs
// through these points (a smooth curve; K and NI are its ends). Between two of them each shape blends into the next;
// before the first it grows out of the trapeze, after the last it goes on into the catch. (The times belong to the
// timing below: if the paths or SPEED change, these need shaping again.) yo: where the yoyo was in that shot, when it
// differs from where it is now: the string near it moves with it.
var SLACK_KEYS = [
  { t: 0.4817, yo: [579, 805], sp: [[319, 696], [399, 751], [475, 801], [557, 845], [603, 823], [627, 773], [714, 666]] },
  { t: 0.5049, yo: [590, 813], sp: [[313, 711], [389, 779], [475, 845], [545, 873], [597, 858], [657, 758], [709, 686]] },
  { t: 0.5197, yo: [600, 821], sp: [[310, 721], [383, 800], [452, 855], [510, 893], [607, 878], [657, 773], [717, 696]] },
  { t: 0.5704, yo: [654, 859], sp: [[299, 756], [365, 868], [452, 945], [532, 972], [605, 965], [694, 838], [719, 751]] },
  { t: 0.6275, yo: [744, 888], sp: [[330, 796], [465, 937], [560, 1012], [644, 1025], [712, 1005], [757, 905], [774, 761]] },
  { t: 0.6866, yo: [842, 886], sp: [[352, 763], [502, 910], [632, 1000], [742, 1025], [804, 1005], [864, 898], [841, 771]] },
  { t: 0.7225, yo: [899, 867], sp: [[368, 760], [555, 913], [677, 987], [801, 1025], [894, 990], [933, 885], [879, 758]] },
  { t: 0.7584, yo: [952, 840], sp: [[381, 761], [523, 880], [622, 945], [801, 995], [904, 975], [996, 843], [910, 730]] },
  { t: 0.8092, yo: [1015, 784], sp: [[390, 774], [587, 913], [771, 972], [933, 970], [1016, 920], [1063, 798], [955, 700]] },
  { t: 1.005, sp: [[1051, 751], [1210, 557], [1063, 424]] },
  { t: 1.0835, sp: [[981, 726], [1165, 398], [996, 318]] },
  { t: 1.1119, sp: [[1016, 741], [1150, 366], [923, 298]] },
  { t: 1.1436, sp: [[933, 738], [1068, 407], [894, 246]] },
  { t: 1.1686, sp: [[874, 736], [1105, 316], [819, 229]] },
  { t: 1.2676, sp: [[904, 707], [864, 139], [654, 311]] },
  { t: 1.3204, sp: [[866, 644], [754, 179], [605, 410]] },
  { t: 1.3627, sp: [[851, 664], [729, 219], [515, 390]] },
  { t: 1.4282, sp: [[814, 657], [602, 316], [497, 505]] },
  { t: 1.4641, sp: [[861, 654], [555, 301], [485, 535]] },
  { t: 1.4789, yo: [488, 567], sp: [[480, 666], [744, 666], [806, 564], [612, 335], [408, 348], [438, 517], [502, 587]] },
  { t: 1.4873, yo: [488, 581], sp: [[659, 666], [854, 621], [722, 397], [607, 345], [515, 350], [440, 407], [487, 559]] },
  { t: 1.4935, yo: [488, 591], sp: [[449, 658], [659, 666], [854, 620], [754, 438], [470, 343], [390, 480], [465, 601]] },
  { t: 1.5298, yo: [494, 646], sp: [[443, 689], [624, 701], [828, 617], [725, 445], [510, 427], [373, 549], [430, 669]] },
  { t: 1.5661, yo: [501, 692], sp: [[437, 675], [635, 685], [808, 613], [580, 497], [375, 502], [325, 626], [596, 681]] },
  { t: 1.7087, yo: [512, 748], sp: [[470, 661], [595, 656], [819, 589], [629, 564], [418, 621], [293, 726], [537, 756]] },
  { t: 1.9498, yo: [515, 770], sp: [[472, 639], [607, 631], [784, 597], [555, 594], [378, 651], [293, 721], [530, 781]] },
  // move 2: the user drawing the mount themselves (2026-12-18)
  { t: 2.0045, yo: [517, 773], sp: [[447, 640], [624, 622], [754, 585], [552, 622], [288, 707], [527, 799], [565, 771]] },
  { t: 2.2703, yo: [545, 806], sp: [[425, 644], [607, 624], [752, 592], [470, 662], [303, 716], [527, 841], [545, 833]] },
  // (from here the yoyo is off round NI and the string no longer rides on it: no yo, so the string stays where drawn)
  { t: 2.3154, sp: [[447, 643], [653, 615], [655, 616], [454, 666], [333, 743], [510, 813], [639, 740]] },
  { t: 2.3469, sp: [[447, 643], [653, 615], [655, 616], [454, 666], [313, 713], [465, 768], [634, 733]] },
  { t: 2.3903, sp: [[416, 644], [592, 624], [722, 597], [457, 668], [295, 711], [490, 762], [657, 713]] },
  { t: 2.5496, sp: [[447, 643], [774, 589], [659, 631], [470, 676], [288, 711], [485, 748], [667, 694]] },
  { t: 3.2478, sp: [[447, 643], [776, 594], [672, 619], [477, 669], [305, 721], [467, 743], [602, 701]] },
  // the second lap: the slack catches the yoyo again and follows it round NI (yo: it rides on the yoyo again)
  { t: 3.2613, yo: [514, 736], sp: [[436, 644], [630, 617], [746, 602], [556, 648], [286, 711], [428, 699], [587, 672]] },
  { t: 3.3244, yo: [476, 597], sp: [[436, 644], [630, 617], [746, 602], [565, 662], [286, 704], [443, 532], [550, 532]] },
  { t: 3.4505, yo: [566, 375], sp: [[413, 617], [600, 602], [712, 595], [556, 648], [295, 582], [550, 288], [662, 410]] },
  { t: 3.6037, yo: [784, 283], sp: [[436, 644], [605, 639], [734, 592], [512, 535], [415, 366], [759, 214], [821, 313]] },
  { t: 3.7748, yo: [1024, 396], sp: [[436, 644], [577, 637], [734, 587], [637, 403], [774, 273], [1046, 313], [1080, 398]] },
  { t: 3.9325, yo: [1073, 702], sp: [[436, 644], [575, 637], [722, 597], [859, 473], [1036, 388], [1148, 505], [1103, 711]] },
  { t: 4.0541, yo: [845, 890], sp: [[436, 644], [587, 632], [734, 592], [983, 547], [1093, 689], [1038, 831], [864, 921]] },
  { t: 4.1802, yo: [547, 797], sp: [[436, 644], [612, 619], [814, 592], [948, 786], [846, 911], [682, 950], [517, 811]] },
  // (the 4.2703 shot, drawn for the old ending with the yoyo resting in the double or nothing, is left out: these
  // replace it)
  // move 2's turn: on up round 60 degrees, slowing, and back the other way
  { t: 4.254, yo: [477, 665], sp: [[455, 644], [666, 608], [829, 654], [699, 826], [410, 891], [338, 766], [467, 607]] },
  { t: 4.3103, yo: [477, 567], sp: [[454, 644], [664, 609], [823, 655], [497, 816], [288, 741], [395, 565], [532, 505]] },
  { t: 4.3245, yo: [480, 547], sp: [[430, 634], [664, 609], [823, 655], [415, 771], [295, 711], [390, 557], [537, 492]] },
  { t: 4.5061, yo: [503, 466], sp: [[454, 644], [664, 609], [823, 655], [415, 744], [300, 721], [433, 557], [565, 532]] },
  // the counterclockwise laps
  { t: 4.5866, yo: [481, 538], sp: [[458, 644], [673, 609], [794, 617], [572, 717], [276, 694], [385, 562], [475, 607]] },
  { t: 4.6387, yo: [473, 618], sp: [[458, 644], [673, 609], [754, 647], [532, 724], [295, 709], [353, 612], [512, 684]] },
  { t: 4.7113, yo: [512, 766], sp: [[458, 644], [673, 609], [734, 602], [537, 664], [385, 721], [462, 814], [555, 821]] },
  // (4.7934 on: the user's redrawn and new shots, 2026-12-18)
  { t: 4.7934, yo: [682, 886], sp: [[458, 644], [555, 622], [590, 662], [555, 694], [405, 764], [487, 921], [689, 960]] },
  { t: 4.9236, yo: [1002, 815], sp: [[458, 644], [542, 706], [572, 758], [605, 825], [649, 911], [859, 945], [1063, 833]] },
  { t: 5.0858, yo: [1073, 477], sp: [[428, 668], [575, 720], [764, 780], [956, 790], [1123, 749], [1173, 595], [1120, 430]] },
  { t: 5.4464, yo: [587, 355], sp: [[420, 632], [540, 584], [617, 531], [919, 264], [859, 124], [664, 194], [565, 336]] },
  { t: 5.5746, yo: [477, 563], sp: [[457, 646], [644, 524], [644, 347], [415, 235], [256, 380], [425, 596], [490, 595]] },
  { t: 5.6527, yo: [499, 737], sp: [[393, 599], [368, 491], [261, 457], [186, 516], [223, 698], [393, 810], [522, 775]] },
  { t: 5.7348, yo: [649, 875], sp: [[156, 764], [161, 844], [278, 943], [390, 981], [485, 978], [605, 963], [669, 914]] },
  { t: 5.837, yo: [915, 875], sp: [[415, 881], [560, 1018], [672, 1068], [814, 1068], [901, 1021], [936, 946], [936, 844]] },
  { t: 5.9992, yo: [1094, 557], sp: [[440, 645], [786, 774], [946, 792], [1036, 744], [1138, 670], [1148, 568], [1068, 530]] },
  { t: 6.3016, yo: [727, 289], sp: [[440, 645], [747, 641], [894, 586], [1011, 357], [953, 248], [717, 248], [714, 302]] },
  { t: 6.4938, yo: [492, 493], sp: [[605, 692], [816, 619], [704, 346], [624, 266], [535, 239], [452, 326], [480, 483]] },
  { t: 6.5196, yo: [480, 544], sp: [[454, 678], [670, 688], [814, 573], [647, 371], [475, 346], [413, 425], [452, 565]] },
  { t: 6.5817, yo: [480, 680], sp: [[454, 678], [654, 652], [754, 575], [378, 470], [253, 492], [291, 585], [475, 719]] },
  { t: 6.6137, yo: [503, 747], sp: [[454, 678], [632, 642], [742, 580], [477, 602], [318, 659], [286, 724], [497, 774]] },
  // landed back in the mount (the end of move 2)
  { t: 6.6778, end: true, yo: [515, 770], sp: [[243, 639], [358, 632], [567, 609], [749, 592], [565, 637], [283, 711], [502, 781]] }
];
var SPEED = 1500;         // the yoyo's speed, picture pixels a second
var HOLD = 0.45;          // how long it holds the trapeze, and the double or nothing
var LAG = 1.6;            // how far the loop lags behind early on (1 = not at all; it always arrives on time)
var CATCH = 0.86;         // where the yoyo is (as a fraction of its flight) when it stops to hang left of NI
var LOOPOVER = 0.49;     // from there: the yoyo settles into the double or nothing while the loop swings on over the
                          // top and down onto W (was 0.65: the user wanted it taut sooner)
var PACE = 1.2;           // the whole trick plays 20% faster than the times here (shot times stay as they are)
var M1_FAST = 1.15;       // move 1 plays a further 15% faster (the 20% more on top came off again: the user wanted it slower)
var P2_FAST = 1.05;       // move 2 plays 5% faster
var M1_END_FAST = 1.25;   // and the last 15% of its motion (the pull taut into the double or nothing) 25% faster again
// how fast the trick plays at a moment (times the times here), with short smooth changes so the yoyo doesn't jerk
function rateAt(tt) {
  var m1end = starts[4], tail = m1end - 0.15 * (m1end - starts[1]), w = 0.3;   // (w: long, gentle changes of speed)
  function sm(x, a) { return ease((x - a + w / 2) / w); }   // 0 before a, 1 after, over w
  var r = P2_FAST + (M1_FAST - P2_FAST) * (1 - sm(tt, m1end));
  r *= 1 + (M1_END_FAST - 1) * sm(tt, tail) * (1 - sm(tt, m1end));
  return PACE * r;
}
// how long a stretch takes to watch, in real seconds
function realDur(a, b) { var s = 0, n = 60; for (var k = 0; k < n; k++) s += (b - a) / n / rateAt(a + (b - a) * (k + 0.5) / n); return s; }
var KEEP = 0.35;          // how much speed the yoyo still has arriving in the double or nothing (it never stops there)
var DIP_T = 0.28;        // move 2: the yoyo pushes down on the string it sits on, to bounce off it
var TOP_V = 1500, GRAV = 4000;   // round the circle: its speed at the top, and how much faster it gets lower down
var SAG = 22;             // the string it bounced off, nearly straight while the yoyo is away

var STEPS, starts, TOTAL, PATH = {}, SWING_T;
var REPS = 1;             // how many times move 2 goes round in a row
var P2_START, P2_LEN, P2_END, REP_STARTS = [];   // move 2's first run: where it starts, how long it takes, where it ends
// a path run with its own speed at each point (vAt(d, q, L): speed at distance d along it, at point q, of length L)
function timed(path, vAt) {
  var N = 300, L = path.length, D = [0], T = [0];
  for (var k = 1; k <= N; k++) { var d = L * k / N, q = path.atDist(d - L / N / 2); D.push(d); T.push(T[k - 1] + (L / N) / Math.max(30, vAt(d - L / N / 2, q, L))); }
  return { dur: T[N], at: function (u) {
    var tt = T[N] * Math.max(0, Math.min(1, u)), lo = 0, hi = N;
    while (hi - lo > 1) { var m = (lo + hi) >> 1; if (T[m] < tt) lo = m; else hi = m; }
    return path.atDist(D[lo] + (D[hi] - D[lo]) * ((tt - T[lo]) / ((T[hi] - T[lo]) || 1)));
  } };
}
// round NI: slowest at the top, faster lower down (topY: the circle's top)
var TOPY = 0;
function swingV(q) { return Math.sqrt(TOP_V * TOP_V + 2 * GRAV * Math.max(0, q.y - TOPY)); }
// an arc round NI from angle a0 to a1 (degrees, clockwise on screen as they grow), on the circle's radius, passing
// through the double or nothing where it crosses it
var R_CIRC = 310, A_DON = Math.atan2(DON.y - P.NI.y, DON.x - P.NI.x) * 180 / Math.PI, R_DON = Math.hypot(DON.x - P.NI.x, DON.y - P.NI.y);
function arcPath(a0, a1) {
  var pts = [], n = Math.ceil(Math.abs(a1 - a0) / 5);
  for (var k = 0; k <= n; k++) {
    var a = a0 + (a1 - a0) * k / n, off = Math.abs(((a - A_DON) % 360 + 540) % 360 - 180);
    var r = R_CIRC + (R_DON - R_CIRC) * Math.max(0, 1 - off / 40), rad = a * Math.PI / 180;
    pts.push({ x: P.NI.x + r * Math.cos(rad), y: P.NI.y + r * Math.sin(rad) });
  }
  return makePath(pts);
}
var TURN_DEG = 60;        // past the double or nothing it carries on clockwise this far, slows, and turns back
var CCW_DEG = 720 + TURN_DEG;   // then counterclockwise: twice round, and back to the double or nothing
var CIRC, TURN, CCW, CCW_VEND, LAND_K = 0.25;
function buildCircle() {
  var pc = PATH.circle; TOPY = Infinity;
  for (var k = 0; k <= 300; k++) TOPY = Math.min(TOPY, pc.atDist(pc.length * k / 300).y);
  // launched off the string, then round twice, still at full speed through the double or nothing
  CIRC = timed(pc, function (d, q) { return swingV(q) * Math.min(1, 0.2 + d / 90); });
  // on up another 60 degrees, slowing steadily to a stop, to turn round
  var tp = arcPath(A_DON, A_DON + TURN_DEG), v0 = swingV(DON);
  TURN = { dur: 2 * tp.length / v0, at: function (u) { u = Math.max(0, Math.min(1, u)); return tp.atDist(tp.length * (1 - (1 - u) * (1 - u))); } };
  // and back the other way, picking up speed from the stop, twice round, easing a little into the double or nothing
  var cp = arcPath(A_DON + TURN_DEG, A_DON + TURN_DEG - CCW_DEG);
  // (it slows into the mount, to LAND_K of its speed: then pushes on down into the next rep's dip, the same way)
  CCW = timed(cp, function (d, q, L) { return Math.min(swingV(q), 40 + Math.sqrt(2 * 9000 * d)) * Math.max(LAND_K, Math.min(1, (L - d) / 220 + LAND_K)); });
  CCW_VEND = swingV(DON) * LAND_K;
}
function circleAt(u) { return CIRC.at(u); }
function build() {
  Object.keys(PATHS).forEach(function (k) { PATH[k] = makePath(PATHS[k].map(function (a) { return { x: a[0], y: a[1] }; })); });
  SWING_T = PATH.yoyo.length / SPEED;
  buildCircle();
  var DIP = { x: PATHS.circle[0][0], y: PATHS.circle[0][1] };
  // the dip: on from the mount at the speed it came in with (a, in the dip's own terms), slowing to the bottom
  function dipAt(a) { return function (u) { return lerp(DON, DIP, a * (u * u * u - 2 * u * u + u) + 3 * u * u - 2 * u * u * u); }; }
  var dipLen = Math.hypot(DIP.x - DON.x, DIP.y - DON.y);
  function part(u0, u1) { return function (u) { return yoAt(u0 + (u1 - u0) * u); }; }
  STEPS = [
    { name: 'The trapeze: the string from the throwhand runs down through the yoyo\'s gap and up to NI', dur: HOLD, yo: function () { return TRAPEZE; }, kind: 'rest' },
    { name: 'The yoyo swings down and under NI: the throwhand\'s side goes slack, a loose U', dur: SWING_T * 0.32, yo: part(0, 0.32), kind: 'swing', u: [0, 0.32] },
    { name: 'Up the right side of NI and over the top: the loop of slack follows it round', dur: SWING_T * (CATCH - 0.32), yo: part(0.32, CATCH), kind: 'swing', u: [0.32, CATCH] },
    { name: 'The loop swings on over the top and round onto W, as the yoyo settles between the hands: the slack has made the double or nothing', dur: LOOPOVER, yo: settle, kind: 'loop' },
  ];
  var P2 = [
    { name: 'Move 2: the yoyo dips down, pushing on the string it sits on, to gain momentum', dur: DIP_T, yo: dipAt(0.7), kind: 'dip' },   // goes on at the speed it arrived with (a), slowing to the bottom of the dip
    { name: 'It bounces up off the string (which goes nearly straight and taut) and goes round NI twice, clockwise', dur: CIRC.dur, yo: circleAt, kind: 'circle' },
    { name: 'On up round another 60 degrees, slowing, to turn round', dur: TURN.dur, yo: TURN.at, kind: 'turn' },
    { name: 'Back the other way: twice round NI, counterclockwise, on the same circle', dur: CCW.dur, yo: CCW.at, kind: 'ccw' },
  ];
  // move 2 lands back in the mount it started from, so it can go again and again (the game: how many reps)
  for (var r = 0; r < REPS; r++) P2.forEach(function (s) {
    // after the first, each rep's dip carries on from the landing at the landing's speed (it comes in faster than move 1 did)
    if (r > 0 && s.kind === 'dip') s = Object.assign({}, s, { dur: 3 * dipLen / CCW_VEND, yo: dipAt(3) });
    STEPS.push(Object.assign({}, s, { name: (REPS > 1 ? 'Rep ' + (r + 1) + ' of move 2. ' : '') + s.name, rep: r })); });
  STEPS.push({ name: 'Back in the mount (the end of the run)', dur: 0.3, yo: function () { return DON; }, kind: 'don' });
  starts = []; TOTAL = 0;
  STEPS.forEach(function (s) { starts.push(TOTAL); TOTAL += s.dur; });
  P2_START = starts[4]; P2_LEN = P2.reduce(function (a, s) { return a + s.dur; }, 0); P2_END = P2_START + P2_LEN;
  // (later reps' dips can be a touch shorter: map their times by where each rep starts)
  REP_STARTS = []; STEPS.forEach(function (s, i) { if (s.kind === 'dip') REP_STARTS.push(starts[i]); });
  KEYS = null;
  buildM1();
}
// after the swing: on along its path from CATCH into the double or nothing, at the speed it had, slowing to rest
function settle(u) {
  var v0 = LOOPOVER / (SWING_T * (1 - CATCH));   // its speed going in, in this step's terms
  // starts at that speed and slows, but never stops: it reaches the double or nothing still moving, and carries on
  // down into move 2's dip
  var h = (1 - KEEP) * (1 - Math.pow(1 - u, Math.max(1, v0))) + KEEP * u;
  var tw0 = timeWarp(CATCH);   // (not through timeWarp's soft landing, which would stop it dead at the end)
  return PATH.yoyo.atDist(PATH.yoyo.length * (tw0 + (1 - tw0) * Math.max(0, Math.min(1, h))));
}
// the yoyo along its path: a soft start, steady, a soft landing
function timeWarp(u) { var a = 0.1; u = Math.max(0, Math.min(1, u)); if (u < a) return u * u / (2 * a) / (1 - a); if (u > 1 - a) { var v = 1 - u; return 1 - v * v / (2 * a) / (1 - a); } return (u - a / 2) / (1 - a); }
function yoAt(U) { return PATH.yoyo.atDist(PATH.yoyo.length * timeWarp(U)); }
// the loop's far end: behind the yoyo at first, catching up, and onto the throwhand at CATCH
function loopAt(U) { var v = Math.min(1, U / CATCH); return PATH.loop.atDist(PATH.loop.length * Math.pow(v, LAG)); }

function stepAt(tt) { var i = 0; while (i < STEPS.length - 1 && tt >= starts[i + 1]) i++; return i; }
function uIn(tt) { var i = stepAt(tt); return Math.max(0, Math.min(1, (tt - starts[i]) / STEPS[i].dur)); }
function posAt(tt) { if (M1 && tt > starts[1] && tt < starts[4]) return m1At(tt); var i = stepAt(tt); return STEPS[i].yo(uIn(tt)); }
// move 1, smoothed: how far along its path the yoyo is at each moment, as the steps have it, but averaged over a
// moment either side (M1_SMOOTH), so its speed changes gently (where the swing hands over to the settle it slowed all
// at once). The ends stay put: it still leaves the trapeze from rest and reaches the mount on time.
var M1 = null, M1_SMOOTH = 0.09;
function rawDist(tt) {
  var i = stepAt(tt), st = STEPS[i], u = uIn(tt), L = PATH.yoyo.length;
  if (st.kind === 'swing') return L * timeWarp(st.u[0] + (st.u[1] - st.u[0]) * u);
  if (st.kind === 'loop') { var v0 = LOOPOVER / (SWING_T * (1 - CATCH)), h = (1 - KEEP) * (1 - Math.pow(1 - u, Math.max(1, v0))) + KEEP * u, tw0 = timeWarp(CATCH); return L * (tw0 + (1 - tw0) * Math.max(0, Math.min(1, h))); }
  return tt <= starts[1] ? 0 : L;
}
function buildM1() {
  M1 = null;
  var a = starts[1], b = starts[4], N = 400, T = [], D = [], L = PATH.yoyo.length, vEnd = (rawDist(b) - rawDist(b - 0.002)) / 0.002;
  function raw(t) { return t < a ? 0 : t > b ? L + vEnd * (t - b) : rawDist(t); }
  for (var k = 0; k <= N; k++) {
    var t = a + (b - a) * k / N, sg = Math.min(M1_SMOOTH, (t - a) / 2.5, (b - t) / 2.5), sum = 0, wt = 0;
    if (sg < 1e-4) { T.push(t); D.push(raw(t)); continue; }
    for (var j = -20; j <= 20; j++) { var x = j / 8, w = Math.exp(-x * x / 2); sum += w * raw(t + x * sg); wt += w; }
    T.push(t); D.push(sum / wt);
  }
  M1 = { a: a, b: b, N: N, D: D };
}
function m1At(tt) { var f = (tt - M1.a) / (M1.b - M1.a) * M1.N, i = Math.max(0, Math.min(M1.N - 1, Math.floor(f))), w = f - i; return PATH.yoyo.atDist(Math.max(0, Math.min(PATH.yoyo.length, M1.D[i] + (M1.D[i + 1] - M1.D[i]) * w))); }

// ---- the strings: a list of points (straight lines), or {sp: points} (a smooth curve through them) ----
function strings(tt) {
  var i = stepAt(tt), s = STEPS[i], Y = posAt(tt);
  var yoStr = [{ x: Y.x + 4, y: Y.y - 3 }, P.NT];                     // the yoyo's own string, up over NI's finger
  if (s.kind === 'rest') return [[P.K, { x: Y.x, y: Y.y + 4 }, { x: 786, y: 598 }], yoStr];
  // from leaving the trapeze to the end: the one slack string (knot to NI, 7 dots to shape) as the user has drawn it,
  // and the yoyo's own string. After the user's last shot it stays as that shot until they draw the next (the user
  // draws the mount themselves: no made-up double or nothing)
  return [{ sp: slackAt(tt) }, yoStr];
}
// the slack at a moment: move 2's later reps run the strings of its first run (as the user drew them), starting from
// the mount the last rep landed in
function slackAt(tt) {
  if (tt < P2_END) return keyedSlack(tt);
  var r = 0; while (r < REPS - 1 && tt >= REP_STARTS[r + 1]) r++;
  var i = stepAt(tt), s = STEPS[i];
  if (s.rep === undefined) return keyedSlack(P2_END);   // the end of the run: held in the mount
  // the same moment in the first rep: the same step, the same way through it
  var j = 4 + (i - 4) % (STEPS.length - 5 > 0 ? (STEPS.length - 5) / REPS : 1), m = starts[j] + uIn(tt) * STEPS[j].dur;
  var cur = keyedSlack(m), W = 0.1;
  if (m >= P2_START + W) return cur;
  var from = keyedSlack(P2_END), w = ease((m - P2_START) / W);
  return cur.map(function (p, j) { return lerp(from[j], p, w); });
}
// the slack as worked out (used where there's no shot: at the start, and on into the catch)
function modelSlack(U) {
  // swinging: the loose throwhand side runs from the knot, sagging, out to the loop's far end and back in to NI
  var A = loopAt(U), slack = Math.sin(Math.PI * Math.min(1, U / CATCH));
  var M = lerp(P.K, A, 0.5); M = { x: M.x, y: M.y + 80 * slack };
  // the loop's far end is a rounded U-turn: the leg from the throwhand comes out to it on one side, the leg back to
  // NI leaves it on the other (the throwhand's side first)
  var rel = sub(A, P.NI), rl = len(rel) || 1, ru = { x: rel.x / rl, y: rel.y / rl }, tg = { x: -ru.y, y: ru.x };
  if (tg.x * (P.K.x - P.NI.x) + tg.y * (P.K.y - P.NI.y) < 0) tg = { x: -tg.x, y: -tg.y };
  var wd = 75 * slack, inw = 60 * slack;
  var B1 = { x: A.x - ru.x * inw + tg.x * wd, y: A.y - ru.y * inw + tg.y * wd }, B2 = { x: A.x - ru.x * inw - tg.x * wd, y: A.y - ru.y * inw - tg.y * wd };
  return [P.K].concat(A.y > P.K.y + 150 ? [M] : [], [B1, A, B2], [P.NI]);
}
// a curve through points, as N + 1 points evenly spaced along it (so two shapes can be blended point by point)
var RES = 48;             // points along the slack for blending (the shaping tool shows every sixth)
function resample(pts, straight) {
  var cu = catmull(pts), n = pts.length - 1, dense = [], dl = [0];
  for (var f = 0; f <= n + 1e-9; f += n / 600) { var ff = Math.min(f, n), i0 = Math.min(Math.floor(ff), n - 1); dense.push(straight ? lerp(pts[i0], pts[i0 + 1], ff - i0) : cu(ff)); }
  for (var i = 1; i < dense.length; i++) dl.push(dl[i - 1] + len(sub(dense[i], dense[i - 1])));
  var out = [], tot = dl[dl.length - 1], j = 0;
  for (var k = 0; k <= RES; k++) { var d = tot * k / RES; while (j < dl.length - 2 && dl[j + 1] < d) j++; var w = (d - dl[j]) / ((dl[j + 1] - dl[j]) || 1); out.push(lerp(dense[j], dense[j + 1], Math.max(0, Math.min(1, w)))); }
  return out;
}
var KEYS = null;
function keysFor() {
  if (KEYS) return KEYS;
  var sw0 = starts[1];   // from leaving the trapeze on
  KEYS = [{ t: sw0, pts: resample(modelSlack(0)) }]
    .concat(SLACK_KEYS.map(function (k) {
      var pts = resample([P.K].concat(k.sp.map(function (a) { return { x: a[0], y: a[1] }; }), [P.NI]));
      if (k.yo) {   // the yoyo has moved on since this shot: the string near it goes with it
        var Y = posAt(k.end ? P2_END : k.t), dx = Y.x - k.yo[0], dy = Y.y - k.yo[1];
        pts = pts.map(function (p, j) { if (j < pts.length * 0.6 || j === pts.length - 1) return p;   // only the loop's end, which runs round the yoyo (the leg from the knot stays put)
 var d = Math.hypot(p.x - k.yo[0], p.y - k.yo[1]), w = Math.exp(-(d / 140) * (d / 140)); return { x: p.x + dx * w, y: p.y + dy * w }; });
      }
      return { t: k.end ? P2_END : k.t, pts: pts };
    }))
    .filter(function (k) { return k.t >= sw0 && k.t <= TOTAL; });
  return KEYS;
}
// move 1's string, smoothed (the user found it shaky there): its shots are blended with tangents that respect how far
// apart in time they are (some are only 0.01 s apart, which made the plain blend overshoot and wobble), and each moment
// is then averaged with the moments either side (SLACK_SMOOTH), easing off toward move 1's ends so they stay put
var SLACK_SMOOTH = 0.05;
function keyedSlack(tt) {
  // (from leaving the trapeze, a shot, to a shot in move 2's dip, where the smoothing has eased off to nothing)
  var a = starts[1], b = M1_SMOOTH_END();
  if (!(tt > a && tt < b)) return keyedM1(tt);   // (move 2 too: time-aware tangents, so the speed carries on smoothly through the hand-over)
  var sg = Math.min(SLACK_SMOOTH, (tt - a) / 2.5, (b - tt) / 2.5), acc = null, wt = 0;
  for (var j = -6; j <= 6; j++) {
    var x = j / 3, w = Math.exp(-x * x / 2), P = keyedM1(Math.max(a, Math.min(b, tt + x * sg)));
    if (!acc) acc = P.map(function () { return { x: 0, y: 0 }; });
    for (var k = 0; k < P.length; k++) { acc[k].x += w * P[k].x; acc[k].y += w * P[k].y; }
    wt += w;
  }
  return acc.map(function (p) { return { x: p.x / wt, y: p.y / wt }; });
}
// the shots blended with time-aware tangents (non-uniform Catmull-Rom, as a cubic Hermite through them)
// (on through the dip: to move 2's second shot, so the quick change into its first one is eased too)
function M1_SMOOTH_END() { var K2 = keysFor(), n = 0; for (var i = 0; i < K2.length; i++) if (K2[i].t >= starts[4] && ++n === 2) return K2[i].t; return starts[4]; }
function keyedM1(tt) {
  var K2 = keysFor(), i = 0;
  while (i < K2.length - 2 && tt > K2[i + 1].t) i++;
  var A = K2[i], B = K2[i + 1], P0 = K2[Math.max(0, i - 1)], P3 = K2[Math.min(K2.length - 1, i + 2)];
  var h = (B.t - A.t) || 1e-6, u = Math.max(0, Math.min(1, (tt - A.t) / h));
  var h00 = 2 * u * u * u - 3 * u * u + 1, h10 = u * u * u - 2 * u * u + u, h01 = -2 * u * u * u + 3 * u * u, h11 = u * u * u - u * u;
  function tan(prev, cur, next) { var d = (next.t - prev.t) || 1e-6; return function (j, c) { return (next.pts[j][c] - prev.pts[j][c]) / d; }; }
  var mA = tan(P0, A, B), mB = tan(A, B, P3);
  return A.pts.map(function (p, j) { return { x: h00 * p.x + h10 * h * mA(j, 'x') + h01 * B.pts[j].x + h11 * h * mB(j, 'x'), y: h00 * p.y + h10 * h * mA(j, 'y') + h01 * B.pts[j].y + h11 * h * mB(j, 'y') }; });
}
function keyedRaw(tt) {
  var K2 = keysFor(), i = 0;
  while (i < K2.length - 2 && tt > K2[i + 1].t) i++;
  // a smooth blend through the shapes (Catmull-Rom, point by point), so it doesn't hitch at each one
  var p0 = K2[Math.max(0, i - 1)], a = K2[i], b = K2[i + 1], p3 = K2[Math.min(K2.length - 1, i + 2)], u = Math.max(0, Math.min(1, (tt - a.t) / ((b.t - a.t) || 1)));
  function c(q0, q1, q2, q3) { return 0.5 * (2 * q1 + (-q0 + q2) * u + (2 * q0 - 5 * q1 + 4 * q2 - q3) * u * u + (-q0 + 3 * q1 - 3 * q2 + q3) * u * u * u); }
  return a.pts.map(function (p, j) { return { x: c(p0.pts[j].x, p.x, b.pts[j].x, p3.pts[j].x), y: c(p0.pts[j].y, p.y, b.pts[j].y, p3.pts[j].y) }; });
}

build();
var DIP = { x: PATHS.circle[0][0], y: PATHS.circle[0][1] }, DIP_LEN = Math.hypot(DIP.x - DON.x, DIP.y - DON.y);
var DIP2_T = 3 * DIP_LEN / CCW_VEND;   // a later rep's dip: on from the landing at its speed
function dip2(u) { u = Math.max(0, Math.min(1, u)); var a = 3; return lerp(DON, DIP, a * (u * u * u - 2 * u * u + u) + 3 * u * u - 2 * u * u * u); }
function dense(pts) { var cu = catmull(pts), n = pts.length - 1, o = []; for (var f = 0; f <= n + 1e-9; f += 0.25) o.push(cu(f)); return o; }
// the trick at lab time tt (later: a second or later rep of move 2): the yoyo, and the strings as lists of points
function at(tt, later) {
  var Y, sl;
  if (tt >= P2_END) { Y = DON; sl = keyedSlack(P2_END); }
  else {
    var i = stepAt(tt), s = STEPS[i];
    Y = later && s.kind === 'dip' ? dip2(uIn(tt)) : posAt(tt);
    sl = keyedSlack(tt);
    if (later && tt < P2_START + 0.1) {   // a later rep starts from the mount the last one landed in
      var from = keyedSlack(P2_END), w = ease((tt - P2_START) / 0.1);
      sl = sl.map(function (p, j) { return lerp(from[j], p, w); });
    }
  }
  return { yo: Y, strs: [dense(sl), [{ x: Y.x + 4, y: Y.y - 3 }, P.NT]] };
}
window.ZIP_YUUKI = {
  TRAPEZE: TRAPEZE, DON: DON,
  m1a: starts[1], m1b: P2_START,        // move 1, in lab time
  p2a: P2_START, p2b: P2_END,           // one rep of move 2
  dipEnd: P2_START + DIP_T,             // the end of a rep's dip
  dipT: DIP_T, dip2T: DIP2_T,
  rate: rateAt,                         // lab time per second at a moment (move 2 plays at PACE)
  pace: PACE * P2_FAST,               // move 2's speed (lab time per second)
  at: at
};
})();
