/* The arcade's trick showrooms (zip.html, the RANCID MILK and YUUKI SLACK tabs; the user, 2026-12-20): the character
   in ZIP's trick view, the yoyo picked in the collection, and ↑ throws the trick once (Yuuki Slack: 7 reps). ↑ again
   throws it again straight away; a yoyo picked meanwhile is used from the next throw. No menus.
   The tricks are ZIP's own, baked: js/zip-rancid.js (window.ZIP_RANCID) and js/zip-yuuki.js (window.ZIP_YUUKI); the
   yoyo pictures come from js/zip-game.js (window.ZIP_YOYO). Needs <canvas class="arc-show" data-trick="rancid|yuuki">. */
(function () {
  'use strict';
  var cvs = [].slice.call(document.querySelectorAll('canvas.arc-show'));
  if (!cvs.length || document.documentElement.classList.contains('m')) return;
  var RK = window.ZIP_RANCID, YK = window.ZIP_YUUKI;
  var W = 1045, H = 640, PIX = 2 / 1.2;   // drawn small and blown up, as ZIP is
  var COL = { blue: (window.matchMedia && matchMedia('(color-gamut: p3)').matches ? 'rgb(20, 36, 186)' : 'rgb(0, 10, 168)'), yellow: 'rgb(255, 229, 41)', string: 'rgb(228, 228, 222)' };
  // ZIP's picture and trick view (js/zip-game.js: PIC, SPRITE, FEET, the 1.5 zoom; TRAPEZE and its strings)
  var PIC = { x: 402, y: 320, s: 4 / 15, w: 896, h: 1200 }, SPRITE = { w: 178, h: 194 }, Z = 1.5;
  var FEET = { x: PIC.x + PIC.w * PIC.s / 2, y: PIC.y + PIC.h * PIC.s };
  var TRAPEZE = { x: 484 + SPRITE.w / 2, y: 704 + SPRITE.h / 2 };
  var REST = [[{ x: 240, y: 641 }, { x: TRAPEZE.x, y: TRAPEZE.y + 4 }, { x: 786, y: 598 }], [{ x: TRAPEZE.x + 4, y: TRAPEZE.y - 3 }, { x: 789, y: 584 }]];
  var REPS = 7, HOLD = 0.7;   // Yuuki Slack's reps; how long the end of a throw stays before he's back at rest
  var NAMES = { rancid: 'RANCID MILK', yuuki: 'YUUKI SLACK' };
  function pt(p) { return { x: FEET.x + (PIC.x + p.x * PIC.s - FEET.x) * Z, y: FEET.y + (PIC.y + p.y * PIC.s - FEET.y) * Z }; }
  function ready(i) { return i && i.complete && i.naturalWidth > 0; }
  var pic = new Image(); pic.src = 'assets/zip-character-cutout.png';
  var red = new Image(); red.src = 'assets/zip-yoyo.png';

  var shows = cvs.map(function (cv) {
    var kind = cv.getAttribute('data-trick');
    if (kind === 'rancid' && !RK) return null;
    if (kind === 'yuuki' && !YK) return null;
    var buf = document.createElement('canvas'); buf.width = Math.round(W / PIX); buf.height = Math.round(H / PIX);
    return { cv: cv, ctx: cv.getContext('2d'), buf: buf, g: buf.getContext('2d'), kind: kind, run: null, yoyo: '' };
  }).filter(Boolean);

  function yoyoName() { return window.ZIP_YOYO ? window.ZIP_YOYO.now() : 'red'; }
  function yoyoPic(n) { var i = window.ZIP_YOYO ? window.ZIP_YOYO.img(n) : red; return ready(i) ? i : red; }
  // a throw: the trick's own clock (Rancid Milk: seconds; Yuuki Slack: its lab time, with the rep it's on)
  function throwIt(sh) {
    sh.yoyo = yoyoName();
    if (sh.kind === 'rancid') sh.run = { t: 0, end: -1 };
    else sh.run = { seg: 'm1', tt: YK.m1a, rep: 0, later: false, end: -1 };
  }
  function step(sh, dt) {
    var r = sh.run; if (!r) return;
    if (r.end >= 0) { r.end += dt; if (r.end > HOLD) sh.run = null; return; }
    if (sh.kind === 'rancid') { r.t += dt; if (r.t >= RK.total) { r.t = RK.total; r.end = 0; } return; }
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
    if (sh.kind === 'rancid') {
      var A = RK.at(r.t);
      return { yo: A.yo, back: A.strs.filter(function (L) { return !L.front; }), front: A.strs.filter(function (L) { return L.front; }) };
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
    g.font = 'bold ' + Math.round(48 * k) + 'px Georgia, serif'; g.fillText(NAMES[sh.kind], W / 2 * k, 64 * k);
    if (!sh.run || Math.floor(Date.now() / 450) % 2) { g.font = 'bold ' + Math.round(30 * k) + 'px Georgia, serif'; g.fillText(sh.run ? 'Press ↑ to throw again' : 'Press ↑ to throw', W / 2 * k, 104 * k); }
    if (sh.run && sh.kind === 'yuuki' && sh.run.rep) { g.font = 'bold ' + Math.round(24 * k) + 'px Georgia, serif'; g.fillText('Rep ' + sh.run.rep + ' of ' + REPS, W / 2 * k, 138 * k); }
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
    // blown up, chunky
    sh.ctx.imageSmoothingEnabled = false; sh.ctx.drawImage(sh.buf, 0, 0, sh.cv.width, sh.cv.height);
  }
  window.addEventListener('keydown', function (e) {
    if (!(e.key === 'ArrowUp' || e.key === 'Up')) return;
    if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    var tab = window.ARCADE && window.ARCADE.tab;
    shows.forEach(function (sh) { if (sh.kind === tab) { e.preventDefault(); if (!e.repeat) throwIt(sh); } });
  });
  var last = 0;
  function frame(ts) {
    var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0; last = ts;
    var tab = window.ARCADE && window.ARCADE.tab;
    shows.forEach(function (sh) { if (sh.kind === tab) { step(sh, dt); draw(sh); } else if (sh.run) sh.run = null; });
    requestAnimationFrame(frame);
  }
  pic.onload = red.onload = function () { shows.forEach(draw); };
  requestAnimationFrame(frame);
  window.ARCADE_SHOW = { shows: shows, throwIt: throwIt };
})();
