/* The arcade's Trick Library (zip.html, its TRICK LIBRARY tab; the user, 2026-12-20): a dropdown in the box's top-left
   corner picks the trick (Rancid Milk, Yuuki Slack); the character
   in ZIP's trick view, the yoyo picked in the collection, and ↑ throws the trick once (Yuuki Slack: 5 reps). ↑ again
   throws it again straight away; a yoyo picked meanwhile is used from the next throw. No menus.
   The tricks are ZIP's own, baked: js/zip-rancid.js (window.ZIP_RANCID) and js/zip-yuuki.js (window.ZIP_YUUKI); the
   yoyo pictures come from js/zip-game.js (window.ZIP_YOYO). Needs <canvas class="arc-show" data-trick="rancid|yuuki">. */
(function () {
  'use strict';
  var cvs = [].slice.call(document.querySelectorAll('canvas.arc-show'));
  if (!cvs.length || document.documentElement.classList.contains('m')) return;
  var RK = window.ZIP_RANCID, YK = window.ZIP_YUUKI, TK = window.ZIP_TRICK;   // (TK: Buddha's Revenge and Green Triangle, js/zip-trick.js)
  var W = 1045, H = 640, PIX = 2 / 1.2;   // drawn small and blown up, as ZIP is
  var COL = { blue: (window.matchMedia && matchMedia('(color-gamut: p3)').matches ? 'rgb(20, 36, 186)' : 'rgb(0, 10, 168)'), yellow: 'rgb(255, 229, 41)', string: 'rgb(228, 228, 222)' };
  // ZIP's picture and trick view (js/zip-game.js: PIC, SPRITE, FEET, the 1.5 zoom; TRAPEZE and its strings)
  var PIC = { x: 402, y: 320, s: 4 / 15, w: 896, h: 1200 }, SPRITE = { w: 178, h: 194 }, Z = 1.7;   // (a bit closer than ZIP's 1.5)
  var FEET = { x: PIC.x + PIC.w * PIC.s / 2, y: PIC.y + PIC.h * PIC.s };
  var TRAPEZE = { x: 484 + SPRITE.w / 2, y: 704 + SPRITE.h / 2 };
  var REST = [[{ x: 240, y: 641 }, { x: TRAPEZE.x, y: TRAPEZE.y + 4 }, { x: 786, y: 598 }], [{ x: TRAPEZE.x + 4, y: TRAPEZE.y - 3 }, { x: 789, y: 584 }]];
  var REPS = 5, HOLD = 0.7;   // Yuuki Slack's reps (the user: 5); how long the end of a throw stays before he's back at rest
  var NAMES = { rancid: 'RANCID MILK', rancidfix: 'RANCID MILK', yuuki: 'YUUKI SLACK', green: 'GREEN TRIANGLE', buddha: 'BUDDHA’S REVENGE' };
  var LABELS = { rancid: 'Rancid Milk', rancidfix: 'Rancid Milk (fixed)', yuuki: 'Yuuki Slack', green: 'Green Triangle', buddha: 'Buddha’s Revenge' }, TAB = 'library';
  // their speeds as ZIP plays them: Buddha's Revenge at its first round's; Green Triangle at Escolar's, the swing in the
  // 1.5 mount at Buddha's first-round pace (eased between the two)
  var B_RATE = 1.1;
  // (the user) Buddha's Revenge here: a little quicker than ZIP's first round, and one last move: from the 1.5 mount it
  // swings back over between the hands and lands in the trapeze he starts in
  var BUD_RATE = 1.35, LAND_T = 0.85, LAND_TOP = { x: 513, y: 360 };
  // (Rancid Milk, as the user chose, 2026-12-20; and its test entry) in its last two moves the yoyo runs ahead of the strings tied to it,
  // so a string's end is left in the air for a frame or two. Here every string is kept, and an end that has fallen
  // behind (at no hand, not on another string, further from the yoyo than the 72 the trick ties them at) is put back
  // where the others are: on the yoyo's edge, the same way out from its middle, hidden behind it. Nothing else changes:
  // the same yoyo path, timing and length
  var RK_FIX_FROM = 8.5, TIE = 72, HANDS = [[190, 700], [240, 641], [291, 712], [786, 593], [789, 584], [786, 598]];
  // (for the user's approval: "Rancid Milk (fixed)" now tries one more thing) where a string bends at a finger (the
  // lab's K, W, NI and B: the knot on the thumb, where the throwhand catches it, the index fingertip, the back of the
  // hand), the corner is rounded a little, as if it wraps round the finger: a short curve from ROUND short of the corner
  // on one side to ROUND past it on the other. Corners elsewhere (strings crossing in the mount) stay sharp, and the
  // points the string runs through are unchanged
  var FINGERS = [[240, 641], [291, 712], [786, 593], [190, 700]], ROUND = 10;
  function roundFingers(L) {
    if (L.length < 3) return L;
    var o = [L[0]];
    for (var i = 1; i < L.length - 1; i++) {
      var P = L[i], A = L[i - 1], B = L[i + 1];
      var atFinger = FINGERS.some(function (f) { return Math.hypot(f[0] - P.x, f[1] - P.y) < 12; });
      var la = Math.hypot(A.x - P.x, A.y - P.y), lb = Math.hypot(B.x - P.x, B.y - P.y);
      if (!atFinger || la < 1 || lb < 1) { o.push(P); continue; }
      var r = Math.min(ROUND, la * 0.4, lb * 0.4);
      var P1 = { x: P.x + (A.x - P.x) * r / la, y: P.y + (A.y - P.y) * r / la }, P2 = { x: P.x + (B.x - P.x) * r / lb, y: P.y + (B.y - P.y) * r / lb };
      for (var k = 0; k <= 6; k++) { var u = k / 6, v = 1 - u; o.push({ x: v * v * P1.x + 2 * v * u * P.x + u * u * P2.x, y: v * v * P1.y + 2 * v * u * P.y + u * u * P2.y }); }
    }
    o.push(L[L.length - 1]); o.front = L.front;
    return o;
  }
  function unstray(A, t) {
    if (t < RK_FIX_FROM) return A.strs;
    var S = A.strs.map(function (L) { var o = L.map(function (p) { return { x: p.x, y: p.y }; }); o.front = L.front; return o; });
    function d(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
    S.forEach(function (L, k) {
      [0, L.length - 1].forEach(function (e) {
        var p = L[e];
        if (HANDS.some(function (h) { return Math.hypot(h[0] - p.x, h[1] - p.y) < 25; })) return;
        if (A.strs.some(function (M, kk) { return M.some(function (q, qi) { return (kk !== k || Math.abs(qi - e) > 1) && d(q, p) < 8; }); })) return;
        var r = d(A.yo, p);
        if (r > TIE && r < 400) { p.x = A.yo.x + (p.x - A.yo.x) * TIE / r; p.y = A.yo.y + (p.y - A.yo.y) * TIE / r; }
      });
    });
    return S;
  }

  // (the user) each trick's card, under the game box: its name, who invented it, and the animation credit. A trick made
  // in the Trick Laboratory will carry its maker's username as its credit (credit, per trick). Descriptions: the user's, later
  var INFO = {
    rancid: { by: 'Spencer Berry', credit: 'milkandoj' },
    rancidfix: { by: 'Spencer Berry', credit: 'milkandoj' },
    yuuki: { by: 'Yuuki Spencer', credit: 'milkandoj' },
    green: { by: 'Paul Escolar', credit: 'milkandoj' },
    buddha: { by: 'Mick Lunzer', credit: 'milkandoj' }
  };
  var card = document.querySelector('.arc-lb[data-g="library"] .arc-info');
  function drawCard(k) {
    if (!card) return;
    var i = INFO[k] || {};
    card.innerHTML = '<h3></h3><p class="by">Invented by <b></b></p><p class="by">Animation credit: <b></b></p>' + (i.about ? '<p class="about"></p>' : '');
    card.querySelector('h3').textContent = LABELS[k] || '';
    card.querySelectorAll('b')[0].textContent = i.by || 'unknown';
    card.querySelectorAll('b')[1].textContent = i.credit || 'unknown';
    if (i.about) card.querySelector('.about').textContent = i.about;
  }
  function pt(p) { return { x: FEET.x + (PIC.x + p.x * PIC.s - FEET.x) * Z, y: FEET.y + (PIC.y + p.y * PIC.s - FEET.y) * Z }; }
  function ready(i) { return i && i.complete && i.naturalWidth > 0; }
  var pic = new Image(); pic.src = 'assets/zip-character-cutout.png';
  var red = new Image(); red.src = 'assets/zip-yoyo.png';

  var shows = cvs.map(function (cv) {
    var kind = cv.getAttribute('data-trick');
    if (window.ARCADE && window.ARCADE.trick && NAMES[window.ARCADE.trick]) kind = window.ARCADE.trick;   // (?game=library&trick=..., or the old ?game=rancid / yuuki)
    var buf = document.createElement('canvas'); buf.width = Math.round(W / PIX); buf.height = Math.round(H / PIX);
    return { cv: cv, ctx: cv.getContext('2d'), buf: buf, g: buf.getContext('2d'), kind: kind, run: null, yoyo: '' };
  }).filter(Boolean);

  function yoyoName() { return window.ZIP_YOYO ? window.ZIP_YOYO.now() : 'red'; }
  function yoyoPic(n) { var i = window.ZIP_YOYO ? window.ZIP_YOYO.img(n) : red; return ready(i) ? i : red; }
  // a throw: the trick's own clock (Rancid Milk: seconds; Yuuki Slack: its lab time, with the rep it's on)
  function throwIt(sh) {
    sh.yoyo = yoyoName();
    if (sh.kind === 'rancid' || sh.kind === 'rancidfix') sh.run = { t: 0, end: -1 };
    else if (sh.kind === 'buddha') sh.run = { tt: 0, end: -1, seg: 'trick', lt: 0 };
    else if (sh.kind === 'green') sh.run = { seg: 'throw', tt: TK.ESC_THROW.a, end: -1 };
    else sh.run = { seg: 'm1', tt: YK.m1a, rep: 0, later: false, end: -1 };
  }
  function step(sh, dt) {
    var r = sh.run; if (!r) return;
    if (r.end >= 0) { r.end += dt; if (r.end > HOLD) sh.run = null; return; }
    if (sh.kind === 'rancid' || sh.kind === 'rancidfix') { r.t += dt; if (r.t >= RK.total) { r.t = RK.total; r.end = 0; } return; }
    if (sh.kind === 'buddha') {
      if (r.seg === 'land') { r.lt += dt; if (r.lt >= LAND_T) { r.lt = LAND_T; r.end = 0; } return; }
      r.tt += dt * BUD_RATE; if (r.tt >= TK.TRICKS[0].end) { r.tt = TK.TRICKS[0].end; r.seg = 'land'; r.lt = 0; }
      return;
    }
    if (sh.kind === 'green') {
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
  // where things are now: the yoyo, the strings behind it, the strings over it (Rancid Milk has some)
  function scene(sh) {
    var r = sh.run;
    if (!r) return { yo: TRAPEZE, back: REST, front: [] };
    if (sh.kind === 'rancid' || sh.kind === 'rancidfix') {
      var A = RK.at(r.t);
      // (the user chose the fixed one as Rancid Milk; the test entry also rounds the string round the fingers)
      A = { yo: A.yo, strs: unstray(A, r.t) };
      if (sh.kind === 'rancidfix') A.strs = A.strs.map(roundFingers);
      return { yo: A.yo, back: A.strs.filter(function (L) { return !L.front; }), front: A.strs.filter(function (L) { return L.front; }) };
    }
    if (sh.kind === 'buddha' && r.seg === 'land') {
      // over the top between the hands (a curve through LAND_TOP) and down into the trapeze; the strings as at rest
      var u = r.lt / LAND_T; u = u * u * (3 - 2 * u);
      var Y0 = TK.posAt(TK.TRICKS[0].end), v = 1 - u, P = { x: v * v * Y0.x + 2 * v * u * LAND_TOP.x + u * u * TRAPEZE.x, y: v * v * Y0.y + 2 * v * u * LAND_TOP.y + u * u * TRAPEZE.y };
      return { yo: P, back: [[{ x: 240, y: 641 }, { x: P.x, y: P.y + 4 }, { x: 786, y: 598 }], [{ x: P.x + 4, y: P.y - 3 }, { x: 789, y: 584 }]], front: [] };
    }
    if (sh.kind === 'buddha' || sh.kind === 'green') {   // (js/zip-trick.js: the step it's in, its strings as straight lines)
      var tt = sh.kind === 'green' && r.seg === 'throw' ? Math.min(r.tt, TK.ESC_THROW.m15) : r.tt;
      var i = TK.stepAt(tt), st = TK.STEPS[i], u = Math.max(0, Math.min(1, (tt - TK.starts[i]) / st.dur)), Y = TK.posAt(tt);
      return { yo: Y, back: st.str(u, Y), front: [] };
    }
    var B = YK.at(r.tt, r.later);
    return { yo: B.yo, back: B.strs, front: [] };
  }
  function strings(g, list) {
    g.strokeStyle = COL.string; g.lineWidth = 2 * Z / PIX; g.lineJoin = 'round'; g.lineCap = 'round';
    list.forEach(function (L) { g.beginPath(); L.forEach(function (p, j) { var q = pt(p); if (j) g.lineTo(q.x / PIX, q.y / PIX); else g.moveTo(q.x / PIX, q.y / PIX); }); g.stroke(); });
  }
  function draw(sh) {
    var g = sh.g, k = 1 / PIX;
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = true;
    g.fillStyle = COL.blue; g.fillRect(0, 0, sh.buf.width, sh.buf.height);
    // the title and the hint: plain yellow
    g.fillStyle = COL.yellow; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.font = 'bold ' + Math.round(28 * k) + 'px Georgia, serif'; g.fillText(NAMES[sh.kind], W / 2 * k, 60 * k);   // (small enough to clear the trick dropdown in the corner)
    // (the user) the hint only while nothing's playing
    if (!sh.run) { g.font = 'bold ' + Math.round(26 * k) + 'px Georgia, serif'; g.fillText('Press ↑ to throw', W / 2 * k, 96 * k); }
    // him, zoomed in as in ZIP's trick view
    if (ready(pic)) { var tl = pt({ x: 0, y: 0 }); g.drawImage(pic, tl.x * k, tl.y * k, PIC.w * PIC.s * Z * k, PIC.h * PIC.s * Z * k); }
    var sc = scene(sh);
    strings(g, sc.back);
    // the yoyo (the one picked when it was thrown; at rest, the one picked now), its shape kept, a shimmy as it spins
    var img = yoyoPic(sh.run ? sh.yoyo : yoyoName());
    if (ready(img)) {
      var w = SPRITE.w * PIC.s * Z, h = SPRITE.h * PIC.s * Z, y = pt(sc.yo);
      if (img !== red) { var kk = Math.min(w / img.naturalWidth, h / img.naturalHeight) * 1.05; w = img.naturalWidth * kk; h = img.naturalHeight * kk; }
      g.save(); g.translate(y.x * k, y.y * k); if (sh.run) g.rotate(Math.sin(Date.now() / 22) * 0.12);
      g.drawImage(img, -w / 2 * k, -h / 2 * k, w * k, h * k); g.restore();
    }
    strings(g, sc.front);
    drawBtn(g, k);
    // blown up, chunky
    sh.ctx.imageSmoothingEnabled = false; sh.ctx.drawImage(sh.buf, 0, 0, sh.cv.width, sh.cv.height);
  }
  window.addEventListener('keydown', function (e) {
    if (!(e.key === 'ArrowUp' || e.key === 'Up')) return;
    if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    var tab = window.ARCADE && window.ARCADE.tab;
    if (tab !== TAB) return;
    shows.forEach(function (sh) { e.preventDefault(); if (!e.repeat && have(sh.kind)) throwIt(sh); });
  });
  var last = 0;
  function frame(ts) {
    var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0; last = ts;
    var tab = window.ARCADE && window.ARCADE.tab;
    shows.forEach(function (sh) { if (tab === TAB) { step(sh, dt); draw(sh); } else { if (sh.run) sh.run = null; if (big) setBig(sh, false); } });
    requestAnimationFrame(frame);
  }
  pic.onload = red.onload = function () { shows.forEach(draw); };
  requestAnimationFrame(frame);
  var BTN = { w: 74, h: 42 }, big = false, back = null;
  function btnBox() { return { x: W - BTN.w - 14, y: H - BTN.h - 14, w: BTN.w, h: BTN.h }; }
  function drawBtn(g, k) {
    var b = btnBox(), a = big ? 9 : 13, x0 = b.x * k, y0 = b.y * k, w = b.w * k, h = b.h * k; a *= k;
    g.strokeStyle = COL.yellow; g.lineWidth = 3 * k; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath();
    [[x0, y0, 1, 1], [x0 + w, y0, -1, 1], [x0, y0 + h, 1, -1], [x0 + w, y0 + h, -1, -1]].forEach(function (q) {
      var cx = q[0], cy = q[1], dx = q[2], dy = q[3];
      if (!big) { g.moveTo(cx + dx * a, cy); g.lineTo(cx, cy); g.lineTo(cx, cy + dy * a); }
      else { var ix = cx + dx * a, iy = cy + dy * a; g.moveTo(cx, iy); g.lineTo(ix, iy); g.lineTo(ix, cy); }
    });
    g.stroke();
    g.font = 'bold ' + Math.round(13 * k) + 'px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = COL.yellow;
    g.fillText('PRESS F', (b.x + b.w / 2) * k, (b.y + b.h / 2 + 1) * k); g.textBaseline = 'alphabetic';
  }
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
    draw(sh);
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
  window.addEventListener('resize', function () { if (big) shows.forEach(function (x) { setBig(x, false); setBig(x, true); }); });
  function have(k) { return k === 'rancid' || k === 'rancidfix' ? !!RK : k === 'yuuki' ? !!YK : k === 'buddha' || k === 'green' ? !!TK : false; }
  // the trick dropdown: plain yellow "Rancid Milk ▼" in the box's top-left corner; a click lists the tricks
  function setTrick(sh, k) {
    if (!NAMES[k]) return;
    sh.kind = k; sh.run = null; sh.label.textContent = LABELS[k] + ' ▾'; draw(sh); drawCard(k);
    if (window.ARCADE && window.ARCADE.tab === TAB) try { history.replaceState(null, '', location.pathname + '?game=library&trick=' + k); } catch (e) {}
  }
  var css = document.createElement('style');
  css.textContent = '.arc-picked:not(.zip-big){position:relative}.arc-pick{position:absolute;left:8px;top:6px;z-index:5;font:bold 14px Georgia,serif}' +
    '.arc-pick>button{font:inherit;color:var(--yellow);background:transparent;border:0;padding:2px 4px;cursor:pointer;border-radius:0}' +
    '.arc-pick>button:hover,.arc-pick>button:focus-visible,.arc-pick.open>button{text-decoration:underline;text-underline-offset:3px;outline:none}' +
    '.arc-pick ul{display:none;list-style:none;margin:0;padding:2px 0 0;background:var(--blue)}' +
    '.arc-pick.open ul{display:block}' +
    '.arc-pick li button{display:block;text-align:left;font:normal 13px Georgia,serif;color:rgba(255,229,41,.72);background:transparent;border:0;padding:2px 4px;cursor:pointer;white-space:nowrap;border-radius:0}' +
    '.arc-pick li button:hover,.arc-pick li button:focus-visible{color:var(--yellow);text-decoration:underline;text-underline-offset:3px;outline:none}' +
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
    Object.keys(NAMES).forEach(function (k) {
      if (!have(k)) return;
      var li = document.createElement('li'), o = document.createElement('button'); o.type = 'button'; o.textContent = LABELS[k]; o.setAttribute('role', 'option');
      o.addEventListener('click', function () { setTrick(sh, k); pk.classList.remove('open'); b.blur(); o.blur(); });
      li.appendChild(o); ul.appendChild(li);
    });
    pk.appendChild(ul); box.appendChild(pk);
    b.addEventListener('click', function (e) { e.stopPropagation(); pk.classList.toggle('open'); });
    document.addEventListener('click', function (e) { if (!pk.contains(e.target)) pk.classList.remove('open'); });
    b.textContent = LABELS[sh.kind] + ' ▾';
    drawCard(sh.kind);
  });
  window.ARCADE_SHOW = { shows: shows, throwIt: throwIt, trick: function () { return shows[0] ? shows[0].kind : 'rancid'; }, setTrick: function (k) { if (shows[0]) setTrick(shows[0], k); } };
})();
