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
  var cvs = [].slice.call(document.querySelectorAll('canvas.arc-show'));
  if (!cvs.length || document.documentElement.classList.contains('m')) return;
  var RK = window.ZIP_RANCID, YK = window.ZIP_YUUKI, TK = window.ZIP_TRICK;
  var W = 1045, H = 640, PIX = 2 / 1.2, FONT = 'Georgia, serif';
  var COL = { blue: (window.matchMedia && matchMedia('(color-gamut: p3)').matches ? 'rgb(20, 36, 186)' : 'rgb(0, 10, 168)'), yellow: 'rgb(255, 229, 41)', string: 'rgb(228, 228, 222)' };
  // ZIP's picture and trick view (js/zip-game.js: PIC, SPRITE, FEET; here a little closer than ZIP's 1.5 zoom)
  var PIC = { x: 402, y: 320, s: 4 / 15, w: 896, h: 1200 }, SPRITE = { w: 178, h: 194 }, Z = 1.7;
  var FEET = { x: PIC.x + PIC.w * PIC.s / 2, y: PIC.y + PIC.h * PIC.s };
  var TRAPEZE = { x: 484 + SPRITE.w / 2, y: 704 + SPRITE.h / 2 };
  var REST = [[{ x: 240, y: 641 }, { x: TRAPEZE.x, y: TRAPEZE.y + 4 }, { x: 786, y: 598 }], [{ x: TRAPEZE.x + 4, y: TRAPEZE.y - 3 }, { x: 789, y: 584 }]];
  var REPS = 5, HOLD = 0.7;   // Yuuki Slack's reps (the user: 5); how long the end of a throw stays before he's back at rest
  // their speeds: Green Triangle at Escolar's, the swing in the 1.5 mount at Buddha's first-round pace (eased between the
  // two); Buddha's Revenge a little quicker than ZIP's first round, with one last move: from the 1.5 mount it swings back
  // over between the hands and lands in the trapeze he starts in
  var B_RATE = 1.1, BUD_RATE = 1.35, LAND_T = 0.85, LAND_TOP = { x: 513, y: 360 };

  /* ---------- the characters ---------- */
  function ready(i) { return !!(i && i.complete && i.naturalWidth > 0); }
  function img(src) { var i = new Image(); i.onload = function () { shows.forEach(draw); }; i.src = src; return i; }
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
  BM.k = (H - HEAD_Y) / (BM.bottom - BM.hood);   // his picture's pixels to the box's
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
      return { x: W / 2 + (q.x - BM.cx) * BM.k, y: (q.y - BM.top) * BM.k };
    },
    drawPic: function (g, k) {
      var c = CHARS.bubble.pic, r = c.naturalWidth / 864, sw = 864, sh = BM.bottom;
      g.drawImage(c, 0, 0, sw * r, sh * r, (W / 2 - BM.cx * BM.k) * k, -BM.top * BM.k * k, sw * BM.k * k, sh * BM.k * k);
    },
    yoScale: BM.s * BM.k   // (ZIP's picture pixels to the box: the yoyo comes out smaller on him)
  };

  /* ---------- the tricks in the dropdown ---------- */
  // engine: how it plays (its own clock); char: who does it; the card's lines (a Trick Laboratory trick will carry its
  // maker's username as its credit)
  var TRICKS = {
    rancid: { label: 'Rancid Milk', title: 'RANCID MILK', engine: 'rancid', char: 'zip', by: 'Spencer Berry', credit: 'milkandoj' },
    yuuki: { label: 'Yuuki Slack', title: 'YUUKI SLACK', engine: 'yuuki', char: 'zip', by: 'Yuuki Spencer', credit: 'milkandoj' },
    green: { label: 'Green Triangle', title: 'GREEN TRIANGLE', engine: 'green', char: 'zip', by: 'Paul Escolar', credit: 'milkandoj' },
    buddha: { label: 'Buddha’s Revenge', title: 'BUDDHA’S REVENGE', engine: 'buddha', char: 'zip', by: 'Mick Lunzer', credit: 'milkandoj' },
    greenbubble: { label: 'Green Triangle (Bubble Mode)', title: 'GREEN TRIANGLE', engine: 'green', char: 'bubble', by: 'Paul Escolar', credit: 'milkandoj' }
  };
  var TAB = 'library';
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
  function drawCard(k) {
    if (!card) return;
    var i = TRICKS[k] || {};
    card.innerHTML = '<h3></h3><p class="by">Invented by <b></b></p><p class="by">Animation credit: <b></b></p>' + (i.about ? '<p class="about"></p>' : '');
    card.querySelector('h3').textContent = i.label || '';
    card.querySelectorAll('b')[0].textContent = i.by || 'unknown';
    card.querySelectorAll('b')[1].textContent = i.credit || 'unknown';
    if (i.about) card.querySelector('.about').textContent = i.about;
  }

  var red = img('assets/zip-yoyo.png');
  var shows = cvs.map(function (cv) {
    var kind = cv.getAttribute('data-trick');
    if (window.ARCADE && window.ARCADE.trick && TRICKS[window.ARCADE.trick]) kind = window.ARCADE.trick;   // (?game=library&trick=..., or the old ?game=rancid / yuuki)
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
    if (e === 'rancid') sh.run = { t: 0, end: -1 };
    else if (e === 'buddha') sh.run = { tt: 0, end: -1, seg: 'trick', lt: 0 };
    else if (e === 'green') sh.run = { seg: 'throw', tt: TK.ESC_THROW.a, end: -1 };
    else sh.run = { seg: 'm1', tt: YK.m1a, rep: 0, later: false, end: -1 };
  }
  function step(sh, dt) {
    var r = sh.run, e = eng(sh); if (!r) return;
    if (r.end >= 0) { r.end += dt; if (r.end > HOLD) sh.run = null; return; }
    if (e === 'rancid') { r.t += dt; if (r.t >= RK.total) { r.t = RK.total; r.end = 0; } return; }
    if (e === 'lab') { var D = window.TRICK_PLAYER.duration(r.flat); r.t += dt; if (r.t >= D) { r.t = D; r.end = 0; } return; }
    if (e === 'buddha') {
      if (r.seg === 'land') { r.lt += dt; if (r.lt >= LAND_T) { r.lt = LAND_T; r.end = 0; } return; }
      r.tt += dt * BUD_RATE; if (r.tt >= TK.TRICKS[0].end) { r.tt = TK.TRICKS[0].end; r.seg = 'land'; r.lt = 0; }
      return;
    }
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
    if (e === 'lab') {   // (a Laboratory trick: its first frame until it's thrown)
      var yim = yoyoPic(r ? sh.yoyo : yoyoName()); window.TRICK_PLAYER.setYoShape(window.TRICK_PLAYER.measureYo(yim, yim === red));   // (the yoyo's points by its own size, as in the Laboratory)
      var fl = r ? r.flat : TRICKS[sh.kind].flat;
      if (!fl) return { yo: TRAPEZE, back: REST, front: [] };
      var S = window.TRICK_PLAYER.sceneAt(fl, r ? r.t : 0);
      return { yo: S.yo, back: S.lines.filter(function (l) { return !l.front; }).map(function (l) { return l.pts; }), front: S.lines.filter(function (l) { return l.front; }).map(function (l) { return l.pts; }) };
    }
    if (!r) return { yo: TRAPEZE, back: REST, front: [] };
    if (e === 'rancid') {
      var A = RK.at(r.t);   // (js/zip-rancid.js holds its string ends on the yoyo itself now: ZIP and here alike)
      return { yo: A.yo, back: A.strs.filter(function (L) { return !L.front; }), front: A.strs.filter(function (L) { return L.front; }) };
    }
    if (e === 'buddha' && r.seg === 'land') {
      // over the top between the hands (a curve through LAND_TOP) and down into the trapeze; the strings as at rest
      var u = r.lt / LAND_T; u = u * u * (3 - 2 * u);
      var Y0 = TK.posAt(TK.TRICKS[0].end), v = 1 - u, P = { x: v * v * Y0.x + 2 * v * u * LAND_TOP.x + u * u * TRAPEZE.x, y: v * v * Y0.y + 2 * v * u * LAND_TOP.y + u * u * TRAPEZE.y };
      return { yo: P, back: [[{ x: 240, y: 641 }, { x: P.x, y: P.y + 4 }, { x: 786, y: 598 }], [{ x: P.x + 4, y: P.y - 3 }, { x: 789, y: 584 }]], front: [] };
    }
    if (e === 'buddha' || e === 'green') {   // (js/zip-trick.js: the step it's in, its strings as straight lines)
      var tt = e === 'green' && r.seg === 'throw' ? Math.min(r.tt, TK.ESC_THROW.m15) : r.tt;
      var i = TK.stepAt(tt), st = TK.STEPS[i], uu = Math.max(0, Math.min(1, (tt - TK.starts[i]) / st.dur)), Y = TK.posAt(tt);
      return { yo: Y, back: st.str(uu, Y), front: [] };
    }
    var B = YK.at(r.tt, r.later);
    return { yo: B.yo, back: B.strs, front: [] };
  }
  function strings(g, c, list, k) {
    g.strokeStyle = COL.string; g.lineWidth = Math.max(1, 2 * c.yoScale / (PIC.s * Z) * Z) * k; g.lineJoin = 'round'; g.lineCap = 'round';
    list.forEach(function (L) { g.beginPath(); L.forEach(function (p, j) { var q = c.map(p); if (j) g.lineTo(q.x * k, q.y * k); else g.moveTo(q.x * k, q.y * k); }); g.stroke(); });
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
  function draw(sh) {
    var g = sh.g, k = 1 / PIX, c = chr(sh);
    fit(sh);
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = true;
    g.fillStyle = COL.blue; g.fillRect(0, 0, sh.buf.width, sh.buf.height);
    // the title and the hint: plain yellow, the game's lettering
    g.fillStyle = COL.yellow; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.font = 'bold ' + Math.round(28 * k) + 'px ' + FONT; g.fillText(TRICKS[sh.kind].title, W / 2 * k, 78 * k);   // (below the trick dropdown in the corner)
    if (!sh.run) { g.font = 'bold ' + Math.round(26 * k) + 'px ' + FONT; g.fillText('Press ↑ to throw', W / 2 * k, 112 * k); }   // (only while nothing's playing)
    if (ready(c.pic)) c.drawPic(g, k);
    var sc = scene(sh);
    strings(g, c, sc.back, k);
    // the yoyo (the one picked when it was thrown; at rest, the one picked now), its shape kept, a shimmy as it spins
    var im = yoyoPic(sh.run ? sh.yoyo : yoyoName());
    if (ready(im)) {
      var w = SPRITE.w * c.yoScale, h = SPRITE.h * c.yoScale, y = c.map(sc.yo);
      if (im !== red) { var kk = Math.min(w / im.naturalWidth, h / im.naturalHeight) * 1.05; w = im.naturalWidth * kk; h = im.naturalHeight * kk; }
      g.save(); g.translate(y.x * k, y.y * k); if (sh.run) g.rotate(Math.sin(Date.now() / 22) * 0.12);
      g.drawImage(im, -w / 2 * k, -h / 2 * k, w * k, h * k); g.restore();
    }
    strings(g, c, sc.front, k);
    drawBtn(g, k);
    // blown up, chunky
    sh.ctx.imageSmoothingEnabled = false; sh.ctx.drawImage(sh.buf, 0, 0, sh.cv.width, sh.cv.height);
  }
  window.addEventListener('keydown', function (e) {
    if (!(e.key === 'ArrowUp' || e.key === 'Up')) return;
    if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (!window.ARCADE || window.ARCADE.tab !== TAB) return;
    shows.forEach(function (sh) { e.preventDefault(); if (!e.repeat && have(sh.kind)) throwIt(sh); });
  });
  var last = 0;
  function frame(ts) {
    var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0; last = ts;
    var tab = window.ARCADE && window.ARCADE.tab;
    shows.forEach(function (sh) { if (tab === TAB) { step(sh, dt); draw(sh); } else { if (sh.run) sh.run = null; if (big) setBig(sh, false); } });
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  function setBig(sh, on) {
    var scr = sh.cv.parentNode;
    if (on === big || !scr) return;
    big = on;
    if (scr.parentNode) scr.parentNode.style.minHeight = on ? scr.parentNode.offsetHeight + 'px' : '';   // (nothing below jumps up)
    if (on) {
      var w = Math.min(2 * sh.cv.clientWidth, window.innerWidth - 32, (window.innerHeight - 32) * W / H);
      if (!back) { back = document.createElement('div'); back.className = 'zip-backdrop'; back.addEventListener('click', function () { shows.forEach(function (x) { setBig(x, false); }); }); document.body.appendChild(back); }
      scr.style.width = Math.round(w) + 'px';
    } else scr.style.width = '';
    scr.classList.toggle('zip-big', on);
    document.documentElement.classList.toggle('zip-big-open', on);
    draw(sh); pickRedraw();
  }
  shows.forEach(function (sh) {
    function over(e) { var r = sh.cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H, b = btnBox(); return x >= b.x - 6 && x <= b.x + b.w + 6 && y >= b.y - 6 && y <= b.y + b.h + 6; }
    sh.cv.addEventListener('click', function (e) { if (over(e)) setBig(sh, !big); });
    sh.cv.addEventListener('mousemove', function (e) { sh.cv.style.cursor = over(e) ? 'pointer' : ''; });
  });
  window.addEventListener('keydown', function (e) {
    if (!window.ARCADE || window.ARCADE.tab !== TAB || (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName))) return;
    if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); shows.forEach(function (x) { setBig(x, !big); }); }
    else if (e.key === 'Escape' && big) shows.forEach(function (x) { setBig(x, false); });
  });
  window.addEventListener('resize', function () { if (big) shows.forEach(function (x) { setBig(x, false); setBig(x, true); }); pickRedraw(); });

  /* ---------- the trick dropdown: the trick and its arrow in the box's top-left corner, a plain list under it; its
     words in the game's own chunky lettering (drawn a game pixel at a time, at the box's size) ---------- */
  var pixes = [];
  function pixText(el, text, size, color) {
    var c = document.createElement('canvas'); c.className = 'arc-pix'; el.textContent = ''; el.appendChild(c);
    var o = { c: c, text: text, size: size, color: color }; pixes.push(o); pixRender(o); return o;
  }
  function pixRender(o) {
    var cv = shows[0] && shows[0].cv, css = (cv && cv.clientWidth ? cv.clientWidth : W) / W;   // page pixels to a game unit
    var x = o.c.getContext('2d'), f = 'bold ' + (o.size / PIX) + 'px ' + FONT;
    x.font = f; var w = Math.ceil(x.measureText(o.text).width) + 2, h = Math.ceil(o.size * 1.3 / PIX);
    o.c.width = w; o.c.height = h;
    x.font = f; x.fillStyle = o.color; x.textBaseline = 'alphabetic'; x.fillText(o.text, 1, Math.round(o.size / PIX));
    o.c.style.width = (w * PIX * css) + 'px'; o.c.style.height = (h * PIX * css) + 'px';
  }
  function pickRedraw() { pixes.forEach(pixRender); }
  function setTrick(sh, k) {
    if (!TRICKS[k]) return;
    sh.kind = k; sh.run = null; pixText(sh.label, TRICKS[k].label + ' ▾', 26, COL.yellow); draw(sh); drawCard(k);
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
  document.head.appendChild(css);
  shows.forEach(function (sh) {
    var box = sh.cv.parentNode; box.classList.add('arc-picked');   // (relative, by the stylesheet, so full screen can still fix it in place)
    var pk = document.createElement('div'); pk.className = 'arc-pick';
    var b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-haspopup', 'listbox'); pk.appendChild(b); sh.label = b;
    var ul = document.createElement('ul'); ul.setAttribute('role', 'listbox');
    sh.addItem = function (k) {
      if (!have(k)) return;
      var li = document.createElement('li'), o = document.createElement('button'); o.type = 'button'; o.setAttribute('role', 'option'); o.setAttribute('aria-label', TRICKS[k].label);
      pixText(o, TRICKS[k].label, 22, 'rgba(255, 229, 41, 0.72)');   // (smaller and lighter than the trick's own name)
      o.addEventListener('click', function () { setTrick(sh, k); pk.classList.remove('open'); b.blur(); o.blur(); });
      li.appendChild(o); ul.appendChild(li);
    };
    Object.keys(TRICKS).forEach(sh.addItem);
    pk.appendChild(ul); box.appendChild(pk);
    b.addEventListener('click', function (e) { e.stopPropagation(); pk.classList.toggle('open'); });
    document.addEventListener('click', function (e) { if (!pk.contains(e.target)) pk.classList.remove('open'); });
    b.setAttribute('aria-label', 'Trick: ' + TRICKS[sh.kind].label);
    pixText(b, TRICKS[sh.kind].label + ' ▾', 26, COL.yellow);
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
  window.addEventListener('load', pickRedraw); setTimeout(pickRedraw, 500);
  // (the Trick Laboratory, js/trick-lab.js, draws with the same characters, sizes and button)
  window.ARCADE_SHOW = { chars: CHARS, SPRITE: SPRITE, PIX: PIX, COL: COL, drawBtn: drawBtn, btnBox: btnBox, fit: fit, shows: shows, throwIt: throwIt, trick: function () { return shows[0] ? shows[0].kind : 'rancid'; }, setTrick: function (k) { if (shows[0]) setTrick(shows[0], k); } };
})();
