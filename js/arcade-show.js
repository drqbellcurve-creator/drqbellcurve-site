/* The arcade's Trick Library (zip.html, its TRICK LIBRARY tab; the user, 2026-12-20): a dropdown in the box's top-left
   corner picks the trick; the character, the yoyo picked in the collection, and ↑ throws the trick once (Yuuki Slack:
   5 reps). ↑ again throws it again straight away; a yoyo picked meanwhile is used from the next throw. No menus.
   The tricks are ZIP's own: js/zip-rancid.js (window.ZIP_RANCID), js/zip-yuuki.js (window.ZIP_YUUKI) and js/zip-trick.js
   (window.ZIP_TRICK: Buddha's Revenge, Green Triangle); the yoyo pictures come from js/zip-game.js (window.ZIP_YOYO).
   Characters (CHARS): a trick is worked out in ZIP's character picture's pixels (896 x 1200) and drawn on a character
   by its map(): ZIP's own as ZIP draws its trick view; Bubble Mode with each named finger point put on his own hands and
   everything else scaled to his finger spacing (see CHARS.bubble).
   Drawn as ZIP is: small (a game pixel is PIX across) and blown up without smoothing. Needs <canvas class="arc-show">. */
(function () {
  'use strict';
  var LIFE = window.DRQlife;   // (js/life.js: whatever this starts through it stops when the page is left)
  var cvs = [].slice.call(document.querySelectorAll('canvas.arc-show'));
  // phones (html.m; the user, 2026-12-25): the box is taller than it's wide, a tap throws the trick, and the character and
  // his trick are fitted to it together (view, below); the words get the phone cards' CRT look (js/zip-game.js: ZIP_PHONE)
  var PH = document.documentElement.classList.contains('m'), PHONE = window.ZIP_PHONE;
  if (!cvs.length || (PH && !PHONE)) return;
  var RK = window.ZIP_RANCID, YK = window.ZIP_YUUKI, TK = window.ZIP_TRICK;
  var W = PH ? 640 : 1045, H = PH ? 900 : 640, PIX = 2 / 1.2, FONT = 'Georgia, serif';
  var CW = 1045, CH = 640;   // (the box the characters' own places are worked out in: a computer's)
  var COL = { blue: (window.matchMedia && matchMedia('(color-gamut: p3)').matches ? 'rgb(20, 36, 186)' : 'rgb(0, 10, 168)'), yellow: 'rgb(255, 229, 41)', string: 'rgb(228, 228, 222)' };
  // ZIP's picture and trick view (js/zip-game.js: PIC, SPRITE, FEET; here a little closer than ZIP's 1.5 zoom)
  var PIC = { x: 402, y: 320, s: 4 / 15, w: 896, h: 1200 }, SPRITE = { w: 178, h: 194 }, Z = 1.7;
  var FEET = { x: PIC.x + PIC.w * PIC.s / 2, y: PIC.y + PIC.h * PIC.s };
  var TRAPEZE = { x: 484 + SPRITE.w / 2, y: 704 + SPRITE.h / 2 };
  var REST = [[{ x: 240, y: 641 }, { x: TRAPEZE.x, y: TRAPEZE.y + 4 }, { x: 786, y: 598 }], [{ x: TRAPEZE.x + 4, y: TRAPEZE.y - 3 }, { x: 789, y: 584 }]];
  // Bubble Mode's Rancid Milk (the user, 2026-12-26): at rest and all through the trick the string is on his throwhand's
  // pointing finger, never the thumb (CHARS.bubblepoint, below); that finger is lower, so his yoyo hangs lower at rest. The
  // trick starts from that pose (LEAD: the swing out to its first frame) and settles back into it (SETTLE). His Yuuki Slack
  // keeps the thumb, exactly as it was. (The phones' Trick Laboratory picture is this resting pose too.)
  var BW = { x: 291, y: 712 }, BN = { x: 786, y: 598 }, LOW = { x: TRAPEZE.x - 15, y: TRAPEZE.y + 105 }, LEAD = 0.42, SETTLE = 0.3;
  var BREST = [[BW, { x: LOW.x, y: LOW.y + 4 }, BN], [{ x: LOW.x + 4, y: LOW.y - 3 }, { x: 789, y: 584 }]];
  function mix(a, b, u) { return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }; }
  function soft(u) { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }
  // a moment of a trick (its yoyo and strings), w of the way over to the resting pose: the string up to the yoyo goes to the
  // side from his pointing finger, the rest of it to the side up to his other finger
  function toRest(sc, w) {
    if (w <= 0) return sc;
    var back = sc.back.map(function (L, i) {
      var n = L.length - 1, d = L.map(function (p) { return Math.hypot(p.x - sc.yo.x, p.y - sc.yo.y); });
      if (i) { var a = BREST[1][0], b = BREST[1][1]; if (d[0] > d[n]) { a = b; b = BREST[1][0]; } return L.map(function (p, j) { return mix(p, mix(a, b, j / n), w); }); }
      var m = 1; for (var j = 1; j < n; j++) if (d[j] < d[m]) m = j;
      return L.map(function (p, j) { return mix(p, j <= m ? mix(BW, BREST[0][1], j / m) : mix(BREST[0][1], BN, (j - m) / (n - m)), w); });
    });
    return { yo: mix(sc.yo, LOW, w), back: back, front: sc.front };
  }
  // Rancid Milk's swing out: the string lets go of his other finger and the yoyo swings down and out round his throwhand,
  // the string moving to where the trick holds it, to a stop where the trick begins (u: 0 to 1)
  function swingOut(u) {
    var A = RK.at(0), h1 = A.strs[0][0], e = soft(u), h = mix(BW, h1, e);
    var a0 = Math.atan2(LOW.y - BW.y, LOW.x - BW.x), a1 = Math.atan2(A.yo.y - h1.y, A.yo.x - h1.x), r0 = Math.hypot(LOW.y - BW.y, LOW.x - BW.x), r1 = Math.hypot(A.yo.y - h1.y, A.yo.x - h1.x);
    var an = a0 + (a1 - a0) * e, r = r0 + (r1 - r0) * e * e, yo = { x: h.x + Math.cos(an) * r, y: h.y + Math.sin(an) * r }, off = soft(u / 0.4);
    var back = [[h, mix({ x: yo.x, y: yo.y + 4 }, yo, e)]];
    if (off < 1) { back[0].push(mix(BN, yo, off)); back.push([{ x: yo.x + 4, y: yo.y - 3 }, mix(BREST[1][1], yo, off)]); }
    return { yo: yo, back: back, front: [] };
  }
  var REPS = 5, HOLD = 0.7;   // Yuuki Slack's reps (the user: 5); how long the end of a throw stays before he's back at rest
  // their speeds: Green Triangle at Escolar's, the swing in the 1.5 mount at Buddha's first-round pace (eased between the
  // two); Buddha's Revenge a little quicker than ZIP's first round: the breakaway and one rep, and it stays still in the
  // 1.5 mount it ends in (the user, 2026-12-21: no move back into the trapeze) until the next throw
  var B_RATE = 1.1, BUD_RATE = 1.35;

  /* ---------- the characters ---------- */
  function ready(i) { return !!(i && i.complete && i.naturalWidth > 0); }
  function img(src) { var i = new Image(); i.onload = function () { shows.forEach(draw); if (still) still(); }; if (PH) later.push([i, src]); else i.src = src; return i; }
  var still = null;   // (phones: draws the Trick Laboratory's picture, below)
  var later = [];   // (on a phone the pictures are fetched when the tab is first opened)
  function fetchPics() { later.splice(0).forEach(function (a) { a[0].src = a[1]; }); }
  var CHARS = {
    // ZIP's character, zoomed as in its trick view
    zip: {
      pic: img('assets/zip-character-cutout.png'),
      map: function (p) { return { x: FEET.x + (PIC.x + p.x * PIC.s - FEET.x) * Z, y: FEET.y + (PIC.y + p.y * PIC.s - FEET.y) * Z }; },
      drawPic: function (g, k) { var c = CHARS.zip, tl = c.map({ x: 0, y: 0 }); g.drawImage(c.pic, tl.x * k, tl.y * k, PIC.w * PIC.s * Z * k, PIC.h * PIC.s * Z * k); },
      yoScale: PIC.s * Z
    }
  };
  // Bubble Mode (assets/BubbleMode.png, 864 x 1152; the user, 2026-12-20): bigger than ZIP's character, so his lower
  // quarter is cropped off (rows BM.top to BM.bottom fill the box's height). His hands are closer together, so the trick
  // is scaled to his finger spacing: the distance between his two index fingertips over the distance between K and NI.
  // The named points the strings run through go on his own hands (BM.pts: ZIP's point -> his); any other point (the
  // yoyo, its path, anything in the air) is moved and scaled with the hands' middle, so the paths keep their shape
  // (his hood's top, picture row 55, comes HEAD_Y down the box, under the title; row 842, about three quarters of the
  // way down him, is the box's bottom)
  var BM = { hood: 55, bottom: 842, cx: 410 }, HEAD_Y = 125;
  BM.k = (CH - HEAD_Y) / (BM.bottom - BM.hood);   // his picture's pixels to the box's
  BM.top = BM.hood - HEAD_Y / BM.k;               // (the picture row at the box's top: above his picture)
  var BMK = { x: 436, y: 580 }, BMNI = { x: 657, y: 489 };   // his right index fingertip (the throwhand) and his left one
  var ZK = { x: 240, y: 641 }, ZNI = { x: 786, y: 593 };
  BM.s = Math.hypot(BMNI.x - BMK.x, BMNI.y - BMK.y) / Math.hypot(ZNI.x - ZK.x, ZNI.y - ZK.y);
  BM.mid = { x: (BMK.x + BMNI.x) / 2, y: (BMK.y + BMNI.y) / 2 }; BM.zmid = { x: (ZK.x + ZNI.x) / 2, y: (ZK.y + ZNI.y) / 2 };
  function along(f, dy) { return { x: BMK.x + (BMNI.x - BMK.x) * f, y: BMK.y + (BMNI.y - BMK.y) * f + dy * BM.s }; }
  BM.pts = [
    [ZK, BMK],                                           // K, the string's knot: on his throwhand's index fingertip
    [ZNI, BMNI],                                         // NI: his other index fingertip
    [{ x: 255, y: 610 }, { x: 399, y: 528 }],            // W (where the string comes back over the throwhand): the top of his hand, between thumb and index
    [{ x: 222, y: 665 }, { x: 386, y: 588 }],            // KL (the outer side of the throwhand, where the loop hangs): the outer edge of his hand
    [{ x: 517, y: 618 }, along((517 - 240) / 546, -2)],  // M1 and M2 (on the string across between the hands): the same way along his
    [{ x: 539, y: 616 }, along((539 - 240) / 546, -4)],
    [{ x: 790, y: 583 }, { x: 659, y: 484 }],            // NT (the top of NI's finger) and the rest pose's NI points: just above, at his fingertip
    [{ x: 789, y: 584 }, { x: 659, y: 485 }],
    [{ x: 786, y: 598 }, { x: 656, y: 492 }]
  ];
  CHARS.bubble = {
    pic: img('assets/bubblemode-648.png'),   // (a 3/4-size copy of the user's BubbleMode.png: his points below are in the original's 864 x 1152 pixels)
    map: function (p) {
      var q = null;
      for (var i = 0; i < BM.pts.length; i++) { var a = BM.pts[i][0]; if (Math.abs(a.x - p.x) < 0.5 && Math.abs(a.y - p.y) < 0.5) { q = BM.pts[i][1]; break; } }
      if (!q) q = { x: BM.mid.x + (p.x - BM.zmid.x) * BM.s, y: BM.mid.y + (p.y - BM.zmid.y) * BM.s };
      return { x: CW / 2 + (q.x - BM.cx) * BM.k, y: (q.y - BM.top) * BM.k };
    },
    drawPic: function (g, k) {
      var c = CHARS.bubble.pic, r = c.naturalWidth / 864, sw = 864, sh = BM.bottom;
      g.drawImage(c, 0, 0, sw * r, sh * r, (CW / 2 - BM.cx * BM.k) * k, -BM.top * BM.k * k, sw * BM.k * k, sh * BM.k * k);
    },
    yoScale: BM.s * BM.k   // (ZIP's picture pixels to the box: the yoyo comes out smaller on him)
  };

  // Bubble Mode, whole (the user, 2026-12-21, for Rancid Milk): his full body as big as the box allows (hood top, picture
  // row 54, BF.pad below the box's top; his shoes' bottom, row 1103, BF.pad above its bottom), well right of the trick
  // dropdown, with the title and hint to his right. The trick is fitted to his hands: on each hand his thumb tip, index
  // fingertip and the curled fingers just under the index take the matching ZIP points (BF.pts: ZIP's -> his, in the
  // original 864 x 1152 picture's pixels); everything is scaled and turned by the best fit of those six (the yoyo's
  // path, the strings, the yoyo's size), and bent near the hands just enough to land each point exactly on his
  var BF = { top: 54, bottom: 1103, cx: 432, pad: 12, at: 470 };
  BF.k = (CH - 2 * BF.pad) / (BF.bottom - BF.top);
  BF.pts = [
    [{ x: 240, y: 641 }, { x: 413, y: 499 }],   // K (ZIP: the knot, on the throwhand's thumb): his throwhand's thumb tip
    [{ x: 291, y: 712 }, { x: 436, y: 580 }],   // W (the throwhand's pointing finger, near its tip): his throwhand's index fingertip
    [{ x: 190, y: 700 }, { x: 413, y: 558 }],   // B (the throwhand's back, past the fingers): his curled fingers under the index
    [{ x: 786, y: 593 }, { x: 657, y: 489 }],   // NI (the other hand's index finger): his other index fingertip
    [{ x: 718, y: 550 }, { x: 604, y: 445 }],   // J (the other hand's thumb tip): his other thumb tip
    [{ x: 770, y: 648 }, { x: 613, y: 499 }]    // M (the other hand's curled middle finger): his curled fingers under that index
  ];
  (function () {
    var P = BF.pts, n = P.length, mz = { x: 0, y: 0 }, mb = { x: 0, y: 0 }, a = 0, b = 0, d = 0;
    P.forEach(function (q) { mz.x += q[0].x / n; mz.y += q[0].y / n; mb.x += q[1].x / n; mb.y += q[1].y / n; });
    P.forEach(function (q) { var x = q[0].x - mz.x, y = q[0].y - mz.y, u = q[1].x - mb.x, v = q[1].y - mb.y; a += x * u + y * v; b += x * v - y * u; d += x * x + y * y; });
    a /= d; b /= d; BF.s = Math.hypot(a, b);
    BF.sim = function (p) { return { x: mb.x + a * (p.x - mz.x) - b * (p.y - mz.y), y: mb.y + b * (p.x - mz.x) + a * (p.y - mz.y) }; };
    // what's left over at each point, spread smoothly round it (gaussian, SIG of ZIP's pixels) so each lands exactly
    var SIG = 45, kern = function (p, q) { var dx = p.x - q.x, dy = p.y - q.y; return Math.exp(-(dx * dx + dy * dy) / (SIG * SIG)); };
    var M = P.map(function (r) { return P.map(function (c) { return kern(r[0], c[0]); }); });
    function solve(rhs) {   // (6 x 6, Gauss-Jordan)
      var A = M.map(function (row, i) { return row.concat([rhs[i]]); });
      for (var c = 0; c < n; c++) { var p = c; for (var r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; var t = A[c]; A[c] = A[p]; A[p] = t;
        for (var r2 = 0; r2 < n; r2++) if (r2 !== c) { var f = A[r2][c] / A[c][c]; for (var j = c; j <= n; j++) A[r2][j] -= f * A[c][j]; } }
      return A.map(function (row, i) { return row[n] / row[i]; });
    }
    var wx = solve(P.map(function (q) { return q[1].x - BF.sim(q[0]).x; })), wy = solve(P.map(function (q) { return q[1].y - BF.sim(q[0]).y; }));
    BF.kern = kern; BF.solve = solve;
    BF.warp = function (p) { var q = BF.sim(p); P.forEach(function (c, i) { var w = kern(p, c[0]); q.x += wx[i] * w; q.y += wy[i] * w; }); return q; };
  })();
  // (a stretch of string between two points that land exactly, a and b: scaled and turned as one)
  function piece(L, i, j, out) {
    var a = L[i], b = L[j], A = BF.warp(a), B = BF.warp(b), dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
    var ex = B.x - A.x, ey = B.y - A.y, c = d2 < 1 ? BF.s : (ex * dx + ey * dy) / d2, sn = d2 < 1 ? 0 : (ey * dx - ex * dy) / d2;
    for (var m = i; m <= j; m++) { var x = L[m].x - a.x, y = L[m].y - a.y; out[m] = { x: A.x + c * x - sn * y, y: A.y + sn * x + c * y }; }
  }
  // the yoyo carrying the slack (the user, 2026-12-21): where the slack goes behind the yoyo (round its axle), that
  // stretch is placed by the yoyo exactly as in the regular version, only scaled and turned with the trick, so it stays
  // on the yoyo and the yoyo never runs ahead of it; the stretches between (out to his hands) are each scaled as one.
  // YO_R: the yoyo picture's visible disc (155 x 169 of its 178 x 194), in ZIP's picture pixels
  var YO_R = { x: 78, y: 85 }, YO_FADE = 3;
  BF.lin = function (v) { var q = BF.sim({ x: v.x, y: v.y }), o = BF.sim({ x: 0, y: 0 }); return { x: q.x - o.x, y: q.y - o.y }; };
  BF.slack = function (L, yo) {
    var n = L.length; if (n < 3) return L.map(BF.warp);
    // the whole string scaled and turned as one, by where its two ends land (its shape is the original's)
    var a = L[0], b = L[n - 1], A = BF.warp(a), B = BF.warp(b), dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy || 1;
    var ex = B.x - A.x, ey = B.y - A.y, c = (ex * dx + ey * dy) / d2, sn = (ey * dx - ex * dy) / d2;
    var out = L.map(function (p) { var x = p.x - a.x, y = p.y - a.y; return { x: A.x + c * x - sn * y, y: A.y + sn * x + c * y }; });
    if (!yo) return out;
    // near the yoyo: eased onto where it is by the yoyo in the regular version (fully, wherever it's behind the yoyo;
    // fading out over YO_FADE more of the yoyo's radius), so the yoyo carries it and never runs ahead of it
    var Y = BF.warp(yo);
    for (var i = 1; i < n - 1; i++) {
      var r = Math.hypot((L[i].x - yo.x) / YO_R.x, (L[i].y - yo.y) / YO_R.y); if (r >= 1 + YO_FADE) continue;
      var w = r <= 1 ? 1 : 1 - (r - 1) / YO_FADE; w = w * w * (3 - 2 * w);
      var v = { x: (L[i].x - yo.x) * BF.s, y: (L[i].y - yo.y) * BF.s };   // (just scaled: the yoyo picture is drawn upright)
      out[i] = { x: out[i].x + (Y.x + v.x - out[i].x) * w, y: out[i].y + (Y.y + v.y - out[i].y) * w };
    }
    return out;
  };
  // the same fit, but the throwhand's three points (its thumb K, pointing finger W and curled fingers B) all on his pointing fingertip
  (function () {
    var P = BF.pts, T = P.map(function (q, i) { return i < 3 ? P[1][1] : q[1]; });
    var wx = BF.solve(P.map(function (q, i) { return T[i].x - BF.sim(q[0]).x; })), wy = BF.solve(P.map(function (q, i) { return T[i].y - BF.sim(q[0]).y; }));
    BF.point = function (p) { var q = BF.sim(p); P.forEach(function (c, i) { var w = BF.kern(p, c[0]); q.x += wx[i] * w; q.y += wy[i] * w; }); return q; };
  })();
  CHARS.bubblefull = {
    pic: CHARS.bubble.pic,
    map: function (p) { var q = BF.warp(p); return { x: BF.at + (q.x - BF.cx) * BF.k, y: BF.pad + (q.y - BF.top) * BF.k }; },
    drawPic: function (g, k) {
      var c = CHARS.bubble.pic, r = c.naturalWidth / 864;
      g.drawImage(c, 0, BF.top * r, 864 * r, (BF.bottom - BF.top) * r, (BF.at - BF.cx * BF.k) * k, BF.pad * k, 864 * BF.k * k, (BF.bottom - BF.top) * BF.k * k);
    },
    yoScale: BF.s * BF.k,
    place: function (q) { return { x: BF.at + (q.x - BF.cx) * BF.k, y: BF.pad + (q.y - BF.top) * BF.k }; },
    slackLine: function (L, yo) { var P = CHARS.bubblefull.place; return BF.slack(L, yo).map(P); }
  };

  CHARS.bubblepoint = {
    pic: CHARS.bubble.pic, drawPic: CHARS.bubblefull.drawPic, yoScale: CHARS.bubblefull.yoScale, place: CHARS.bubblefull.place,
    map: function (p) { return CHARS.bubblefull.place(BF.point(p)); }
  };

  /* ---------- the tricks in the dropdown ---------- */
  // engine: how it plays (its own clock); char: who does it; the card's lines (a Trick Laboratory trick will carry its
  // maker's username as its credit)
  var TRICKS = {
    rancid: { label: 'Rancid Milk', title: 'RANCID MILK', engine: 'rancid', char: 'zip', by: 'Spencer Berry', credit: 'milkandoj' },
    rancidbubble: { label: 'Rancid Milk (Bubble Mode)', title: 'RANCID MILK', engine: 'rancid', char: 'bubblepoint', by: 'Spencer Berry', credit: 'milkandoj', textX: 840 },
    yuuki: { label: 'Yuuki Slack', title: 'YUUKI SLACK', engine: 'yuuki', char: 'zip', by: 'Yuuki Spencer', credit: 'milkandoj' },
    yuukibubble: { label: 'Yuuki Slack (Bubble Mode)', title: 'YUUKI SLACK', engine: 'yuuki', char: 'bubblefull', by: 'Yuuki Spencer', credit: 'milkandoj', textX: 840, slack: true },
    green: { label: 'Green Triangle', title: 'GREEN TRIANGLE', engine: 'green', char: 'zip', by: 'Paul Escolar', credit: 'milkandoj' },
    buddha: { label: 'Buddha’s Revenge', title: 'BUDDHA’S REVENGE', engine: 'buddha', char: 'zip', by: 'Mick Lunzer', credit: 'milkandoj' }
  };
  var TAB = 'library';
  var GONE = { greenbubble: 'green' };   // (entries taken out: their old links open this one instead)
  function have(k) { var t = TRICKS[k], e = t && t.engine; return e === 'rancid' ? !!RK : e === 'yuuki' ? !!YK : e === 'buddha' || e === 'green' ? !!TK : e === 'lab' ? !!window.TRICK_PLAYER : false; }
  // the Trick Laboratory's approved tricks (the buddha-1v1 Worker's /lab/tricks): in the dropdown after these, each
  // fetched when first picked, played with js/trick-player.js (the Laboratory's own smooth playback)
  var LAB_SRV = (window.B1V1_SERVER || 'wss://buddha-1v1.tyler-vno.workers.dev/ws').replace(/^ws/, 'http').replace(/\/ws$/, '');
  function labLoad(k, then) {
    var t = TRICKS[k]; if (!t || t.flat) { if (then) then(); return; }
    if (t.loading) return; t.loading = true;
    fetch(LAB_SRV + '/lab/trick?id=' + t.labId).then(function (r) { return r.json(); }).then(function (o) {
      var TP = window.TRICK_PLAYER, d = o && o.trick && TP && TP.convert(o.trick); t.loading = false;
      if (d) { t.flat = TP.flatten(d); if (then) then(); }
    }).catch(function () { t.loading = false; });
  }
  var card = document.querySelector('.arc-lb[data-g="library"] .arc-info');
  var cardCrt = null;
  function drawCard(k) {
    if (!card) return;
    var i = TRICKS[k] || {};
    if (PH) {
      if (!cardCrt) {
        card.parentNode.innerHTML = '<div class="zipm" data-m-flow><div class="zipm-crt zipm-card" style="filter: none" aria-live="polite"></div><canvas class="zipm-txt" aria-hidden="true"></canvas></div>';
        card = document.querySelector('.arc-lb[data-g="library"] .zipm-card'); cardCrt = PHONE.crt(card.parentNode);
      }
      card.innerHTML = '<h3></h3><p></p><p></p>';
      card.children[0].textContent = i.label || ''; card.children[1].textContent = 'Invented by ' + (i.by || 'unknown'); card.children[2].textContent = 'Animation credit: ' + (i.credit || 'unknown');
      cardCrt(); return;
    }
    card.innerHTML = '<h3></h3><p class="by">Invented by <b></b></p><p class="by">Animation credit: <b></b></p>' + (i.about ? '<p class="about"></p>' : '');
    card.querySelector('h3').textContent = i.label || '';
    card.querySelectorAll('b')[0].textContent = i.by || 'unknown';
    card.querySelectorAll('b')[1].textContent = i.credit || 'unknown';
    if (i.about) card.querySelector('.about').textContent = i.about;
  }

  var red = img('assets/zip-yoyo.png');
  var shows = cvs.map(function (cv) {
    var kind = cv.getAttribute('data-trick');
    var want = window.ARCADE && window.ARCADE.trick;
    if (want && GONE[want]) { want = GONE[want]; try { history.replaceState(null, '', location.pathname + '?game=library&trick=' + want); } catch (e) {} }
    if (want && TRICKS[want]) kind = want;   // (?game=library&trick=..., or the old ?game=rancid / yuuki)
    if (!TRICKS[kind]) kind = 'rancid';
    var buf = document.createElement('canvas'); buf.width = Math.ceil(W / PIX); buf.height = Math.ceil(H / PIX);
    return { cv: cv, ctx: cv.getContext('2d'), buf: buf, g: buf.getContext('2d'), kind: kind, run: null, yoyo: '' };
  });

  function yoyoName() { return window.ZIP_YOYO ? window.ZIP_YOYO.now() : 'red'; }
  function yoyoPic(n) { var i = window.ZIP_YOYO ? window.ZIP_YOYO.img(n) : red; return ready(i) ? i : red; }
  function eng(sh) { return TRICKS[sh.kind].engine; }
  function chr(sh) { return CHARS[TRICKS[sh.kind].char]; }
  // a throw: the trick's own clock
  function throwIt(sh) {
    sh.yoyo = yoyoName();
    var e = eng(sh);
    if (e === 'lab') { var lt = TRICKS[sh.kind]; if (!lt.flat) { labLoad(sh.kind, function () { throwIt(sh); }); return; } sh.run = { t: 0, end: -1, flat: lt.flat }; return; }
    if (e === 'rancid') sh.run = { t: chr(sh) === CHARS.bubblepoint ? -LEAD : 0, end: -1 };
    else if (e === 'buddha') sh.run = { tt: 0, end: -1 };
    else if (e === 'green') sh.run = { seg: 'throw', tt: TK.ESC_THROW.a, end: -1 };
    else sh.run = { seg: 'm1', tt: YK.m1a, rep: 0, later: false, end: -1 };
  }
  function step(sh, dt) {
    var r = sh.run, e = eng(sh); if (!r) return;
    if (r.end >= 0) { r.end += dt; if (r.end > HOLD + (chr(sh) === CHARS.bubblepoint ? SETTLE : 0) && !r.stay) sh.run = null; return; }
    if (e === 'rancid') { r.t += dt; if (r.t >= RK.total) { r.t = RK.total; r.end = 0; } return; }
    if (e === 'lab') { var D = window.TRICK_PLAYER.duration(r.flat); r.t += dt; if (r.t >= D) { r.t = D; r.end = 0; } return; }
    if (e === 'buddha') { r.tt += dt * BUD_RATE; if (r.tt >= TK.TRICKS[0].end) { r.tt = TK.TRICKS[0].end; r.end = 0; r.stay = true; } return; }
    if (e === 'green') {
      var swing = (r.seg === 'throw' && r.tt > TK.ESC_THROW.m15 - 0.5) || (r.seg === 'green' && r.tt < TK.GREEN_SHORT.a + TK.GSW_T);
      var want = swing ? B_RATE : TK.TRICKS[1].rate;
      r.rate = r.rate === undefined ? want : r.rate + (want - r.rate) * Math.min(1, dt * 7);
      r.tt += dt * r.rate;
      if (r.seg === 'throw' && r.tt >= TK.ESC_THROW.m15) { r.seg = 'green'; r.tt = TK.GREEN_SHORT.a; }
      else if (r.seg === 'green' && r.tt >= TK.GREEN_SHORT.end) { r.tt = TK.GREEN_SHORT.end; r.end = 0; }
      return;
    }
    // Yuuki Slack, as ZIP plays it: move 1 into the mount, then move 2 again and again (a later rep's dip a touch quicker)
    if (r.seg === 'm1') {
      r.tt += dt * YK.rate(r.tt);
      if (r.tt >= YK.m1b) { r.seg = 'rep'; r.rep = 1; r.later = false; r.tt = YK.p2a + (r.tt - YK.m1b); }
      return;
    }
    r.tt += dt * YK.pace * (r.later && r.tt < YK.dipEnd ? YK.dipT / YK.dip2T : 1);
    if (r.tt >= YK.p2b) {
      if (r.rep >= REPS) { r.tt = YK.p2b; r.end = 0; return; }
      r.rep++; r.later = true; r.tt = YK.p2a + (r.tt - YK.p2b);
    }
  }
  // where things are now (in ZIP's picture pixels): the yoyo, the strings behind it, the strings over it
  function scene(sh) {
    var r = sh.run, e = eng(sh);
    if (chr(sh) === CHARS.bubblepoint) {
      if (!r) return { yo: LOW, back: BREST, front: [] };
      if (r.t < 0) return swingOut(1 + r.t / LEAD);
      return toRest(moment(r, e), r.end > HOLD ? soft((r.end - HOLD) / SETTLE) : 0);
    }
    if (e === 'lab') {   // (a Laboratory trick: its first frame until it's thrown)
      var yim = yoyoPic(r ? sh.yoyo : yoyoName()); window.TRICK_PLAYER.setYoShape(window.TRICK_PLAYER.measureYo(yim, yim === red));   // (the yoyo's points by its own size, as in the Laboratory)
      var fl = r ? r.flat : TRICKS[sh.kind].flat;
      if (!fl) return { yo: TRAPEZE, back: REST, front: [] };
      var S = window.TRICK_PLAYER.sceneAt(fl, r ? r.t : 0);
      return { yo: S.yo, back: S.lines.filter(function (l) { return !l.front; }).map(function (l) { return l.pts; }), front: S.lines.filter(function (l) { return l.front; }).map(function (l) { return l.pts; }) };
    }
    if (!r) return { yo: TRAPEZE, back: REST, front: [] };
    return moment(r, e);
  }
  function moment(r, e) {
    if (e === 'rancid') {
      var A = RK.at(r.t);   // (js/zip-rancid.js holds its string ends on the yoyo itself now: ZIP and here alike)
      return { yo: A.yo, back: A.strs.filter(function (L) { return !L.front; }), front: A.strs.filter(function (L) { return L.front; }) };
    }
    if (e === 'buddha' || e === 'green') {   // (js/zip-trick.js: the step it's in, its strings as straight lines)
      var tt = e === 'green' && r.seg === 'throw' ? Math.min(r.tt, TK.ESC_THROW.m15) : r.tt;
      var i = TK.stepAt(tt), st = TK.STEPS[i], uu = Math.max(0, Math.min(1, (tt - TK.starts[i]) / st.dur)), Y = TK.posAt(tt);
      return { yo: Y, back: st.str(uu, Y), front: [] };
    }
    var B = YK.at(r.tt, r.later);
    return { yo: B.yo, back: B.strs, front: [] };
  }
  function strings(g, c, list, k, yo, slack) {
    g.strokeStyle = COL.string; g.lineWidth = Math.max(1, 2 * c.yoScale / (PIC.s * Z) * Z) * k; g.lineJoin = 'round'; g.lineCap = 'round';
    list.forEach(function (L) { g.beginPath(); var M = slack && c.slackLine ? c.slackLine(L, yo) : null; L.forEach(function (p, j) { var q = M ? M[j] : c.map(p); if (j) g.lineTo(q.x * k, q.y * k); else g.moveTo(q.x * k, q.y * k); }); g.stroke(); });
  }
  // ZIP's PRESS F button, exactly: its corners and words, its size (92 x 54 drawn at 0.85 from its bottom-left corner)
  // and its place (22 in from the right, 12 up from the bottom); F and Esc too
  var BTN_K = 0.85, BTN = { x: W - 22 - Math.round(92 * BTN_K), bottom: H - 12, w: 92, h: 54 }, big = false, back = null;
  function btnBox() { return { x: BTN.x, y: BTN.bottom - BTN.h * BTN_K, w: BTN.w * BTN_K, h: BTN.h * BTN_K }; }
  function drawBtn(g, k) {
    g.save(); g.scale(k, k); g.translate(BTN.x, BTN.bottom); g.scale(BTN_K, BTN_K); g.translate(0, -BTN.h);
    var w = BTN.w, h = BTN.h, a = big ? 13 : 18;
    g.strokeStyle = COL.yellow; g.lineWidth = 4; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath();
    [[0, 0, 1, 1], [w, 0, -1, 1], [0, h, 1, -1], [w, h, -1, -1]].forEach(function (q) {
      var cx = q[0], cy = q[1], dx = q[2], dy = q[3];
      if (!big) { g.moveTo(cx + dx * a, cy); g.lineTo(cx, cy); g.lineTo(cx, cy + dy * a); }
      else { var ix = cx + dx * a, iy = cy + dy * a; g.moveTo(cx, iy); g.lineTo(ix, iy); g.lineTo(ix, cy); }
    });
    g.stroke();
    g.font = 'bold 18px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = COL.yellow; g.fillText('PRESS F', w / 2, h / 2 + 7);
    g.restore();
  }
  // the canvas as many pixels as it shows (as ZIP's: the page's zoom, the screen's pixels), so blowing the small
  // picture up stays chunky and sharp
  function fit(sh) {
    var pc = document.getElementById('page-center'), z = (pc && parseFloat(getComputedStyle(pc).zoom)) || 1;
    var sc = z * (window.devicePixelRatio || 1) * ((sh.cv.clientWidth || W) / W), w = Math.max(1, Math.round(W * sc)), h = Math.max(1, Math.round(H * sc));
    if (sh.cv.width !== w || sh.cv.height !== h) { sh.cv.width = w; sh.cv.height = h; }
  }
  // a phone's view of the trick: the character and everything his trick does (played through once, unseen, to see how far
  // the yoyo and strings go), scaled together to fill the box under the title
  var INK = { zip: { x0: 90, y0: 32, x1: 838, y1: 1170 }, bubblefull: { x0: 206, y0: 53, x1: 660, y1: 1104 } }; INK.bubblepoint = INK.bubblefull;   // (the characters themselves in their pictures)
  function view(sh) {
    var tr = TRICKS[sh.kind], done = tr.engine !== 'lab' || !!tr.flat;
    if (tr.view && tr.viewDone === done) return tr.view;
    var c = chr(sh), I = INK[tr.char], at = c.place ? c.place : c.map, a = at({ x: I.x0, y: I.y0 }), b = at({ x: I.x1, y: I.y1 });
    var x0 = a.x, y0 = a.y, x1 = b.x, y1 = b.y, f = { kind: sh.kind, run: null }, rx = SPRITE.w / 2 * c.yoScale, ry = SPRITE.h / 2 * c.yoScale;
    function add(p, mx, my) { x0 = Math.min(x0, p.x - mx); x1 = Math.max(x1, p.x + mx); y0 = Math.min(y0, p.y - my); y1 = Math.max(y1, p.y + my); }
    if (done) throwIt(f);
    for (var n = 0; n < 1500; n++) {
      var s = scene(f); add(c.map(s.yo), rx, ry);
      s.back.concat(s.front).forEach(function (L) { (tr.slack && c.slackLine ? c.slackLine(L, s.yo) : L.map(c.map)).forEach(function (p) { add(p, 2, 2); }); });
      if (!f.run || f.run.end >= 0) break;
      step(f, 1 / 25);
    }
    var L = 16, T = 168, R = W - 16, B = H - 18, z = Math.min((R - L) / (x1 - x0), (B - T) / (y1 - y0));
    tr.viewDone = done;
    return (tr.view = { z: z, x: (L + R) / 2 - (x0 + x1) / 2 * z, y: B - y1 * z - Math.max(0, B - T - (y1 - y0) * z) * 0.5 });   // (halfway up what's left over)
  }
  // words as the phone cards draw them: a little colour fringe and a glow
  function crtText(g, text, x, y, color) {
    g.save();
    g.fillStyle = 'rgba(255, 40, 20, .38)'; g.fillText(text, x - 1, y);
    g.fillStyle = 'rgba(60, 170, 255, .32)'; g.fillText(text, x + 1, y);
    g.shadowColor = 'rgba(255, 229, 41, .6)'; g.shadowBlur = 5;
    g.fillStyle = color || COL.yellow; g.fillText(text, x, y); g.restore();
  }
  function drawPhone(sh, g, k, c) {
    var t = TRICKS[sh.kind], size = 38;
    g.fillStyle = COL.yellow; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    do { g.font = 'bold ' + Math.round(size * k) + 'px ' + FONT; size -= 2; } while (size > 18 && g.measureText(t.title).width > (W - 30) * k);
    crtText(g, t.title, W / 2 * k, 112 * k);
    if (!sh.run || (sh.run.stay && sh.run.end > HOLD)) { g.font = 'bold ' + Math.round(29 * k) + 'px ' + FONT; crtText(g, 'Tap to throw', W / 2 * k, 150 * k); }
    var v = view(sh); g.save(); g.translate(v.x * k, v.y * k); g.scale(v.z, v.z);
    drawTrick(sh, g, k, c); g.restore();
  }
  function draw(sh) {
    var g = sh.g, k = 1 / PIX, c = chr(sh);
    fit(sh);
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = true;
    g.fillStyle = COL.blue; g.fillRect(0, 0, sh.buf.width, sh.buf.height);
    if (PH) { drawPhone(sh, g, k, c); sh.ctx.imageSmoothingEnabled = false; sh.ctx.drawImage(sh.buf, 0, 0, sh.cv.width, sh.cv.height); return; }
    // the title and the hint: plain yellow, the game's lettering
    g.fillStyle = COL.yellow; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    var tx = TRICKS[sh.kind].textX || W / 2;   // (the middle; or off to the side, clear of a character who fills the box)
    g.font = 'bold ' + Math.round(28 * k) + 'px ' + FONT; g.fillText(TRICKS[sh.kind].title, tx * k, 78 * k);   // (below the trick dropdown in the corner)
    if (!sh.run || (sh.run.stay && sh.run.end > HOLD)) { g.font = 'bold ' + Math.round(26 * k) + 'px ' + FONT; g.fillText('Press ↑ to throw', tx * k, 112 * k); }   // (only while nothing's playing)
    drawTrick(sh, g, k, c);
    drawBtn(g, k);
    // blown up, chunky
    sh.ctx.imageSmoothingEnabled = false; sh.ctx.drawImage(sh.buf, 0, 0, sh.cv.width, sh.cv.height);
  }
  function drawTrick(sh, g, k, c) {
    if (ready(c.pic)) c.drawPic(g, k);
    var sc = scene(sh);
    var slk = !!TRICKS[sh.kind].slack;   // (a slack trick on a fitted character: its loose string keeps its shape)
    strings(g, c, sc.back, k, sc.yo, slk);
    // the yoyo (the one picked when it was thrown; at rest, the one picked now), its shape kept, a shimmy as it spins
    var im = sh.pic || yoyoPic(sh.run ? sh.yoyo : yoyoName());
    if (ready(im)) {
      var w = SPRITE.w * c.yoScale, h = SPRITE.h * c.yoScale, y = c.map(sc.yo);
      if (im !== red) { var kk = Math.min(w / im.naturalWidth, h / im.naturalHeight) * 1.05; w = im.naturalWidth * kk; h = im.naturalHeight * kk; }
      g.save(); g.translate(y.x * k, y.y * k); if (sh.run) g.rotate(Math.sin(Date.now() / 22) * 0.12);
      g.drawImage(im, -w / 2 * k, -h / 2 * k, w * k, h * k); g.restore();
    }
    strings(g, c, sc.front, k, sc.yo, slk);
  }
  LIFE.on(window, 'keydown', function (e) {
    if (!(e.key === 'ArrowUp' || e.key === 'Up')) return;
    if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (!window.ARCADE || window.ARCADE.tab !== TAB) return;
    shows.forEach(function (sh) { e.preventDefault(); if (!e.repeat && have(sh.kind)) throwIt(sh); });
  });
  // (the user, 2026-12-25) the space bar throws too, and does nothing else on this tab: caught before anything on the page
  // hears it, so it can't press a button clicked earlier (the music player's) or scroll the page. Typing keeps its spaces
  function spaceKey(e) {
    if ((e.key !== ' ' && e.key !== 'Spacebar') || e.ctrlKey || e.altKey || e.metaKey) return;
    if (!window.ARCADE || window.ARCADE.tab !== TAB) return;
    if (e.target && (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.type === 'keydown' && !e.repeat) shows.forEach(function (sh) { if (have(sh.kind)) throwIt(sh); });
  }
  LIFE.on(window, 'keydown', spaceKey, true);
  LIFE.on(window, 'keyup', spaceKey, true);
  var last = 0;
  function frame(ts) {
    var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0; last = ts;
    var tab = window.ARCADE && window.ARCADE.tab;
    if ((tab === TAB || (PH && tab === 'lab')) && later.length) fetchPics();
    shows.forEach(function (sh) { if (tab === TAB) { step(sh, dt); draw(sh); } else { if (sh.run) sh.run = null; if (big) setBig(sh, false); } });
    LIFE.frame(frame);
  }
  LIFE.frame(frame);
  function setBig(sh, on) {
    var scr = sh.cv.parentNode;
    if (on === big || !scr) return;
    big = on;
    if (scr.parentNode) scr.parentNode.style.minHeight = on ? scr.parentNode.offsetHeight + 'px' : '';   // (nothing below jumps up)
    if (on) {
      var w = Math.min(2 * sh.cv.clientWidth, window.innerWidth - 32, (window.innerHeight - 32) * W / H);
      if (!back) { back = document.createElement('div'); back.className = 'zip-backdrop'; back.addEventListener('click', function () { shows.forEach(function (x) { setBig(x, false); }); }); document.body.appendChild(LIFE.mine(back)); }
      scr.style.width = Math.round(w) + 'px';
    } else scr.style.width = '';
    scr.classList.toggle('zip-big', on);
    document.documentElement.classList.toggle('zip-big-open', on);
    draw(sh); pickRedraw();
  }
  if (PH) shows.forEach(function (sh) {   // (a tap throws; one that's just closing the dropdown doesn't)
    sh.cv.addEventListener('click', function () { if (!document.querySelector('.arc-pick.open') && have(sh.kind)) throwIt(sh); });
  });
  else shows.forEach(function (sh) {
    function over(e) { var r = sh.cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H, b = btnBox(); return x >= b.x - 6 && x <= b.x + b.w + 6 && y >= b.y - 6 && y <= b.y + b.h + 6; }
    sh.cv.addEventListener('click', function (e) { if (over(e)) setBig(sh, !big); });
    sh.cv.addEventListener('mousemove', function (e) { sh.cv.style.cursor = over(e) ? 'pointer' : ''; });
  });
  LIFE.on(window, 'keydown', function (e) {
    if (!window.ARCADE || window.ARCADE.tab !== TAB || (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName))) return;
    if (!PH && (e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); shows.forEach(function (x) { setBig(x, !big); }); }
    else if (e.key === 'Escape' && big) shows.forEach(function (x) { setBig(x, false); });
  });
  LIFE.on(window, 'resize', function () { if (big) shows.forEach(function (x) { setBig(x, false); setBig(x, true); }); pickRedraw(); });

  /* ---------- the trick dropdown: the trick and its arrow in the box's top-left corner, a plain list under it; its
     words in the game's own chunky lettering (drawn a game pixel at a time, at the box's size) ---------- */
  var pixes = [], PICK = PH ? 32 : 26;
  function pixText(el, text, size, color) {
    var c = document.createElement('canvas'); c.className = 'arc-pix'; el.textContent = ''; el.appendChild(c);
    var o = { c: c, text: text, size: size, color: color }; pixes.push(o); pixRender(o); return o;
  }
  function pixRender(o) {
    var cv = shows[0] && shows[0].cv, css = (cv && cv.clientWidth ? cv.clientWidth : W) / W;   // page pixels to a game unit
    var x = o.c.getContext('2d'), f = 'bold ' + (o.size / PIX) + 'px ' + FONT;
    x.font = f; var w = Math.ceil(x.measureText(o.text).width) + 2, h = Math.ceil(o.size * 1.3 / PIX);
    o.c.width = w; o.c.height = h;
    x.font = f; x.fillStyle = o.color; x.textBaseline = 'alphabetic'; if (PH) crtText(x, o.text, 1, Math.round(o.size / PIX), o.color); else x.fillText(o.text, 1, Math.round(o.size / PIX));
    o.c.style.width = (w * PIX * css) + 'px'; o.c.style.height = (h * PIX * css) + 'px';
  }
  function pickRedraw() { pixes.forEach(pixRender); }
  function setTrick(sh, k) {
    if (GONE[k]) k = GONE[k];
    if (!TRICKS[k]) return;
    sh.kind = k; sh.run = null; pixText(sh.label, TRICKS[k].label + ' ▾', PICK, COL.yellow); draw(sh); drawCard(k);
    if (TRICKS[k].engine === 'lab') labLoad(k, function () { draw(sh); });
    if (window.ARCADE && window.ARCADE.tab === TAB) try { history.replaceState(null, '', location.pathname + '?game=library&trick=' + k); } catch (e) {}
  }
  var css = document.createElement('style');
  css.textContent = '.arc-picked:not(.zip-big){position:relative}.arc-pick{position:absolute;left:8px;top:6px;z-index:5}' +
    '.arc-pix{display:block;image-rendering:pixelated;image-rendering:crisp-edges}' +
    '.arc-pick>button{display:block;background:transparent;border:0;padding:2px 4px;cursor:pointer;border-radius:0;border-bottom:2px solid transparent}' +
    '.arc-pick>button:hover,.arc-pick>button:focus-visible,.arc-pick.open>button{border-bottom-color:var(--yellow);outline:none}' +
    '.arc-pick ul{display:none;list-style:none;margin:0;padding:2px 0 0;background:var(--blue)}' +
    '.arc-pick.open ul{display:block}' +
    '.arc-pick li button{display:block;background:transparent;border:0;padding:2px 4px;cursor:pointer;border-radius:0;border-bottom:1px solid transparent}' +
    '.arc-pick li button:hover,.arc-pick li button:focus-visible{border-bottom-color:var(--yellow);outline:none}' +
    // the card (in the leaderboard box's place: its thick red frame; yellow and white)
    '.arc-info{padding:12px 18px 14px;color:#fff;font:14px/1.4 "Times New Roman",Times,serif}' +
    '.arc-info h3{margin:0 0 4px;font:normal 20px Georgia,serif;color:var(--yellow)}' +
    '.arc-info p{margin:0 0 3px}.arc-info .by b{color:var(--yellow);font-weight:bold}' +
    '.arc-info .about{margin-top:8px;font-style:italic}';
  document.head.appendChild(LIFE.mine(css));
  if (PH) {   // the CRT card's scanlines and flicker over the trick, and the Trick Laboratory's words in its box
    shows.forEach(function (sh) { var z = document.createElement('div'); z.className = 'zipm zipm-lib'; z.setAttribute('data-m-flow', ''); sh.cv.parentNode.insertBefore(z, sh.cv); z.appendChild(sh.cv); sh.cv.width = W; sh.cv.height = H; });
    var labBox = document.querySelector('.arc-scr[data-g="lab"]');
    if (labBox) {
      labBox.innerHTML = '<div class="zipm zipm-lab" data-m-flow><div class="zipm-crt" style="filter: none"><p>Animate your own trick frame by frame, and submit it to the Trick Library.</p>' +
        '<canvas class="zipm-still" role="img" aria-label="Bubble Mode holding the Renegade yo-yo in a trapeze"></canvas>' +
        '<p>Visit the Dr. Q site on your desktop to start animating.</p></div><canvas class="zipm-txt" aria-hidden="true"></canvas></div>';
      var labCrt = PHONE.crt(labBox.firstChild), sc = labBox.querySelector('.zipm-still'), ren = img('assets/renegade-yoyo.png');
      // Bubble Mode, whole, with the Renegade resting in a trapeze: the Trick Library's own drawing, sharp and still
      still = function () {
        var c = CHARS.bubblefull, I = INK.bubblefull, a = c.place({ x: I.x0, y: I.y0 }), b = c.place({ x: I.x1, y: I.y1 }), pad = 6, k = 2.2;
        sc.width = Math.round((b.x - a.x + 2 * pad) * k); sc.height = Math.round((b.y - a.y + 2 * pad) * k);
        var g = sc.getContext('2d'); g.imageSmoothingQuality = 'high'; g.translate((pad - a.x) * k, (pad - a.y) * k);
        if (ready(c.pic) && ready(ren)) drawTrick({ kind: 'rancidbubble', run: null, pic: ren }, g, k, c);
        labCrt();
      };
      still();
    }
  }
  shows.forEach(function (sh) {
    var box = sh.cv.parentNode; box.classList.add('arc-picked');   // (relative, by the stylesheet, so full screen can still fix it in place)
    var pk = document.createElement('div'); pk.className = 'arc-pick';
    var b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-haspopup', 'listbox'); pk.appendChild(b); sh.label = b;
    var ul = document.createElement('ul'); ul.setAttribute('role', 'listbox');
    sh.addItem = function (k) {
      if (!have(k)) return;
      var li = document.createElement('li'), o = document.createElement('button'); o.type = 'button'; o.setAttribute('role', 'option'); o.setAttribute('aria-label', TRICKS[k].label);
      pixText(o, TRICKS[k].label, PH ? 30 : 22, PH ? COL.yellow : 'rgba(255, 229, 41, 0.72)');   // (smaller and lighter than the trick's own name)
      o.addEventListener('click', function () { setTrick(sh, k); pk.classList.remove('open'); b.blur(); o.blur(); });
      li.appendChild(o); ul.appendChild(li);
    };
    Object.keys(TRICKS).forEach(sh.addItem);
    pk.appendChild(ul); box.appendChild(pk);
    b.addEventListener('click', function (e) { e.stopPropagation(); pk.classList.toggle('open'); });
    LIFE.on(document, 'click', function (e) { if (!pk.contains(e.target)) pk.classList.remove('open'); });
    b.setAttribute('aria-label', 'Trick: ' + TRICKS[sh.kind].label);
    pixText(b, TRICKS[sh.kind].label + ' ▾', PICK, COL.yellow);
    drawCard(sh.kind);
  });
  // the approved Laboratory tricks, added to the dropdown (and opened, if the address asks for one: ?trick=lab12)
  fetch(LAB_SRV + '/lab/tricks').then(function (r) { return r.json(); }).then(function (o) {
    ((o && o.tricks) || []).forEach(function (x) {
      var k = 'lab' + x.id; if (TRICKS[k]) return;
      TRICKS[k] = { label: x.name, title: String(x.name).toUpperCase(), engine: 'lab', char: 'zip', by: x.inventor, credit: x.user, labId: x.id };
      shows.forEach(function (sh) { if (sh.addItem) sh.addItem(k); });
    });
    var want = window.ARCADE && window.ARCADE.trick;
    if (want && /^lab\d+$/.test(want) && TRICKS[want]) shows.forEach(function (sh) { setTrick(sh, want); });
  }).catch(function () {});
  // (the box's width settles once the page is laid out: the lettering follows it)
  LIFE.on(window, 'load', pickRedraw); LIFE.after(pickRedraw, 500);
  // (the Trick Laboratory, js/trick-lab.js, draws with the same characters, sizes and button)
  window.ARCADE_SHOW = { chars: CHARS, SPRITE: SPRITE, PIX: PIX, COL: COL, drawBtn: drawBtn, btnBox: btnBox, fit: fit, shows: shows, throwIt: throwIt, trick: function () { return shows[0] ? shows[0].kind : 'rancid'; }, setTrick: function (k) { if (shows[0]) setTrick(shows[0], k); } };
})();
