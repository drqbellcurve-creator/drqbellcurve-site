/* Buddha's Revenge 1v1: two Buddha's Revenge games side by side, best of 5. Its own game, apart from ZIP (it only
   borrows the trick's paths from js/zip-trick.js, and copies Buddha's Revenge's rules from js/zip-game.js, so ZIP
   is never changed by it).
   Each game, both players get exactly the same discs (the same random seed) and play at the same time until they
   snag. The higher round wins the game (the points if it's the same round); the first to 3 wins the match. As soon
   as the one still going has passed the one who snagged, that game is theirs.
   A board's presses are judged on its own: the player's from the keyboard; the other board's are given to it as
   (trick time, arrow) pairs, from the computer player here, and later from the other player over the network.
   Needs: <canvas id="b1v1"> and js/zip-trick.js loaded first. */
(function () {
  'use strict';
  var LIFE = window.DRQlife;   // (js/life.js: whatever this starts through it stops when the page is left)
  // phones get the score card instead (js/buddha1v1-phone.js)
  if (document.documentElement.classList.contains('m')) return;
  var TK = window.ZIP_TRICK, cv = document.getElementById('b1v1');
  if (!TK || !cv || !cv.getContext) return;

  /* ---------- the world (as in ZIP: the same picture, sizes and trick view) ---------- */
  var W = 1045, H = 640, PIX = 2 / 1.2;
  var COL = { blue: (window.matchMedia && matchMedia('(color-gamut: p3)').matches ? 'rgb(20, 36, 186)' : 'rgb(0, 10, 168)'), yellow: 'rgb(255, 229, 41)', string: 'rgb(228, 228, 222)', red: 'rgb(242, 32, 15)' };
  var FONT = 'Georgia, serif';
  var PIC = { x: 402, y: 320, s: 4 / 15, w: 896, h: 1200 };
  var SPRITE = { w: 178, h: 194 };
  var KNOT = { x: PIC.x + 240 * PIC.s, y: PIC.y + 641 * PIC.s };
  var ZOOM = 1.5;
  var FEET = { x: PIC.x + PIC.w * PIC.s / 2, y: PIC.y + PIC.h * PIC.s };
  function zoomPt(p, k) { return { x: FEET.x + (p.x - FEET.x) * k, y: FEET.y + (p.y - FEET.y) * k }; }
  function tkPt(p) { return { x: FEET.x + (PIC.x + p.x * PIC.s - FEET.x) * ZOOM, y: FEET.y + (PIC.y + p.y * PIC.s - FEET.y) * ZOOM }; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function fmt(n) { return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

  // the trick's times: the breakaway into the 1.5 mount, and the end of a lap (back in 1.5)
  var TK_M15 = 0;
  for (var j = 0; j < TK.STEPS.length; j++) if (TK.STEPS[j].name.indexOf('1.5 mount') === 0) { TK_M15 = TK.starts[j]; break; }
  var LAP_END = TK.TRICKS[0].end;

  /* ---------- Buddha's Revenge's rules (as in ZIP) ---------- */
  function bRound(n) {
    var k = n - 1;
    var R = { rate: Math.min(1.2 + 0.15 * k, 2.6), discs: Math.min(4 + n, 7), good: Math.max(0.09, 0.17 - 0.008 * k),
      lead: Math.max(0.6, 0.9 - 0.03 * k), perfect: 100 * n, ok: 50 * n, bonus: 500 * n };
    if (n === 1) { R.rate = 1.1; R.discs = 4; R.good = 0.22; R.lead = 1.0; }
    return R;
  }
  var BR = { early: 0.4, perfect: 0.5, gap: 0.38, disc: 24, ring: 64 };
  var DISC_APART = (2 * BR.disc + 10) / (PIC.s * ZOOM);
  function headingKey(t) {
    var a = TK.posAt(t - 0.03), b = TK.posAt(t + 0.03), dx = b.x - a.x, dy = b.y - a.y;
    return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
  }
  // a seeded random number maker, so both boards get exactly the same discs
  function rng(seed) {
    var a = seed >>> 0;
    return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function bHits(rand, n, before, nb) {
    var R = bRound(n), t0 = TK_M15 + 0.6, t1 = LAP_END - 0.35, gap = BR.gap * R.rate, count = R.discs;
    function spread(k) {
      var slack = t1 - t0 - (k - 1) * gap, u = [];
      for (var i = 0; i < k; i++) u.push(rand() * slack);
      u.sort(function (a, b) { return a - b; });
      return u.map(function (v, i) { var t = t0 + v + i * gap; return { t: t, at: TK.posAt(t) }; });
    }
    function apart(hs) {
      for (var i = 0; i < hs.length; i++) for (var j = i + 1; j < hs.length; j++)
        if (Math.hypot(hs[i].at.x - hs[j].at.x, hs[i].at.y - hs[j].at.y) < DISC_APART) return false;
      if (before) for (var p = 0; p < before.length; p++) {
        if ((LAP_END - before[p].t) / bRound(nb).rate > 2) continue;
        for (var q = 0; q < hs.length; q++) if ((hs[q].t - TK_M15) / R.rate <= 2 && Math.hypot(before[p].at.x - hs[q].at.x, before[p].at.y - hs[q].at.y) < DISC_APART) return false;
      }
      return true;
    }
    while (count > 1 && t1 - t0 - (count - 1) * gap < 0) count--;
    var hs = null;
    for (var k = count; k >= 1 && !hs; k--) for (var tries = 0; tries < 300; tries++) { var h = spread(k); if (apart(h)) { hs = h; break; } }
    return hs.map(function (h) { h.key = headingKey(h.t); return h; });
  }

  /* ---------- a board: one player's Buddha's Revenge ----------
     Unlike ZIP's (which starts with the breakaway, swinging out wide), every game starts with the yoyo hanging in the
     1.5 mount, and every round, the first too, loops from there: so a board only needs the loop's narrower space. */
  // phase: 'wait' (held, before the start), 'run', 'snag' (the yoyo dropping), 'done'
  function Board(name, local) {
    this.name = name; this.local = local; this.wins = 0;
    this.buf = document.createElement('canvas'); this.buf.width = Math.ceil(W / PIX); this.buf.height = Math.ceil(H / PIX);
    this.g = this.buf.getContext('2d');
    this.queue = [];   // presses to make at trick times: [{ tt, key }] (the computer player, or the other player)
  }
  Board.prototype.reset = function (seed) {
    this.rand = rng(seed);
    this.phase = 'wait'; this.round = 1; this.tt = TK_M15; this.pts = 0; this.t = 0;
    this.hits = bHits(this.rand, 1); this.hit = 0; this.next = bHits(this.rand, 2, this.hits, 1);
    this.yo = tkPt(TK.posAt(TK_M15)); this.trail = []; this.texts = []; this.ann = null; this.dropped = false; this.landT = 0;
    this.title = ''; this.sub = ''; this.queue = []; this.ev = [];
  };
  Board.prototype.go = function () { this.phase = 'run'; if (this.local) SFX.loop(); };
  Board.prototype.float = function (text) { this.texts.push({ text: text, x: this.yo.x, y: this.yo.y - 30, t: 0 }); };
  // an arrow pressed now, or (the other player's, passed on over the network) at the trick time it was pressed there
  Board.prototype.press = function (k, at) {
    if (this.phase !== 'run') return;
    var tt = typeof at === 'number' ? at : this.tt;
    var R = bRound(this.round), h = this.hits[this.hit], fail = '';
    if (h) {
      var d = (h.t - tt) / R.rate;
      if (d > R.good) { if (d <= BR.early) fail = 'TOO EARLY'; }
      else if (k !== h.key) fail = 'WRONG WAY';
      else {
        var perfect = Math.abs(d) <= R.good * BR.perfect, p = perfect ? R.perfect : R.ok;
        this.pts += p; this.hit++;
        var q = tkPt(h.at); this.texts.push({ text: (perfect ? 'PERFECT +' : 'GOOD +') + fmt(p), x: q.x, y: q.y - 20, t: 0 });
        if (this.local) SFX.loop();
      }
    }
    // (passed on before a snag it causes, so the other side sees the press, then the snag)
    if (this.onPress) this.onPress(tt, k);
    if (fail) this.over(fail);
  };
  Board.prototype.over = function (why) {
    if (this.phase !== 'run') return;
    if (why) this.float(why);
    this.why = why || '';
    this.phase = 'snag'; this.t = 0; this.from = { x: this.yo.x, y: this.yo.y }; this.ann = null; this.dropped = true;
    this.title = 'SNAGGED!'; this.sub = 'Round ' + this.round + '  ·  ' + fmt(this.pts);
    if (this.local) SFX.nothing(); else SFX.thud();
    if (this.onSnag) this.onSnag();
  };
  Board.prototype.update = function (dt) {
    this.t += dt;
    var i;
    for (i = this.texts.length - 1; i >= 0; i--) { this.texts[i].t += dt; if (this.texts[i].t > 0.9) this.texts.splice(i, 1); }
    if (this.ann) this.ann.t += dt;
    if (this.phase === 'run') {
      var R = bRound(this.round);
      // the other player's board waits for their messages (it never decides a miss itself); it runs a moment behind
      // them (DELAY), so their presses are usually in before it gets there
      if (this.remote && this.queue.length === 0 && this.hits[this.hit] && this.tt + dt * R.rate > this.hits[this.hit].t + R.good * R.rate * 0.9) return this.hold();
      this.tt += dt * R.rate;
      while (this.queue.length && this.queue[0].tt <= this.tt && this.phase === 'run') {
        var e = this.queue.shift();
        if (e.snag) this.over(e.why || 'SNAGGED'); else this.press(e.key, this.remote ? e.tt : undefined);
      }
      if (this.phase !== 'run') return;
      this.yo = tkPt(TK.posAt(Math.min(this.tt, LAP_END)));
      var h = this.hits[this.hit];
      if (!this.remote && h && (this.tt - h.t) / R.rate > R.good) { this.over('MISS'); return; }
      if (this.tt >= LAP_END) {
        this.pts += R.bonus; this.round++;
        this.ann = { text: 'ROUND ' + this.round, sub: '+' + fmt(R.bonus), t: 0, len: 1.2 };
        if (this.local) { SFX.land(); SFX.win(Math.min(5, this.round)); }
        this.tt = TK_M15 + (this.tt - LAP_END); this.hits = this.next; this.hit = 0;
        this.next = bHits(this.rand, this.round + 1, this.hits, this.round);
        if (this.onRound) this.onRound();
      }
    } else if (this.phase === 'snag') {
      var fy = this.from.y + 1400 * this.t * this.t, land = H - 34;
      this.yo = { x: this.from.x + 60 * Math.min(this.t, this.landT || 9), y: Math.min(fy, land) };
      if (fy >= land && !this.landT) { this.landT = this.t; if (this.local) SFX.land(); }
      if (this.t >= 0.9) this.phase = 'done';
    }
    if (this.phase === 'run' || this.phase === 'snag') { this.trail.push({ x: this.yo.x, y: this.yo.y }); if (this.trail.length > 6) this.trail.shift(); }
  };
  // the other player's board, waiting on a disc for word of their press (or that they missed it): it stays put
  Board.prototype.hold = function () { this.held = true; };
  // the score to compare: the round, then the points
  Board.prototype.mark = function () { return this.round * 1e7 + this.pts; };

  /* ---------- the computer player ---------- */
  // it plans each disc's press as the disc comes up: a little off the moment the ring closes (more so each round),
  // and now and then the wrong arrow
  function botPlan(b) {
    if (b.phase !== 'run') return;
    var R = bRound(b.round);
    b.hits.forEach(function (h) {
      if (h.planned) return; h.planned = true;
      var sd = 0.035 + 0.011 * b.round, err = (b.rand2() + b.rand2() + b.rand2() - 1.5) * sd * 2;
      var key = b.rand2() < 0.004 * b.round ? ['left', 'right', 'up', 'down'][Math.floor(b.rand2() * 4)] : h.key;
      b.queue.push({ tt: h.t + err * R.rate, key: key });
    });
    b.queue.sort(function (a, c) { return a.tt - c.tt; });
  }

  /* ---------- sound (as in ZIP, made on the fly) ---------- */
  var SFX = (function () {
    var a = null, master = null, muted = false, noiseBuf = null;
    try { muted = window.localStorage.getItem('zipMuted') === '1'; } catch (e) {}
    function ctx() {
      if (LIFE.over()) return null;
      if (!a) { var A = window.AudioContext || window.webkitAudioContext; if (!A) return null; a = LIFE.sound(new A()); master = a.createGain(); master.gain.value = 0.22; master.connect(a.destination); }
      if (a.state === 'suspended') a.resume();
      return a;
    }
    function tone(freq, dur, o) {
      o = o || {}; var c = ctx(); if (!c || muted) return;
      var t0 = c.currentTime + (o.delay || 0), osc = c.createOscillator(), gn = c.createGain();
      osc.type = o.type || 'square'; osc.frequency.setValueAtTime(freq, t0);
      if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
      gn.gain.setValueAtTime(0.0001, t0); gn.gain.exponentialRampToValueAtTime(o.vol || 0.4, t0 + 0.01); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gn); gn.connect(master); osc.start(t0); osc.stop(t0 + dur + 0.03);
    }
    function whoosh(dur, from, to, vol) {
      var c = ctx(); if (!c || muted) return;
      if (!noiseBuf) { noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate); var d = noiseBuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      var t0 = c.currentTime, src = c.createBufferSource(), f = c.createBiquadFilter(), gn = c.createGain();
      src.buffer = noiseBuf; f.type = 'bandpass'; f.Q.value = 2.5;
      f.frequency.setValueAtTime(from, t0); f.frequency.exponentialRampToValueAtTime(to, t0 + dur);
      gn.gain.setValueAtTime(0.0001, t0); gn.gain.exponentialRampToValueAtTime(vol || 0.5, t0 + dur * 0.3); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f); f.connect(gn); gn.connect(master); src.start(t0); src.stop(t0 + dur + 0.03);
    }
    function notes(list, step, o) { for (var i = 0; i < list.length; i++) tone(list[i], o.dur || 0.12, { type: o.type, vol: o.vol, delay: i * step }); }
    return {
      wake: ctx,
      isMuted: function () { return muted; },
      toggle: function () { muted = !muted; try { window.localStorage.setItem('zipMuted', muted ? '1' : '0'); } catch (e) {} },
      loop: function () { whoosh(0.3, 500, 2600, 0.45); },
      land: function () { tone(190, 0.14, { type: 'sine', to: 70, vol: 0.6 }); tone(900, 0.04, { type: 'square', vol: 0.15 }); },
      thud: function () { tone(150, 0.12, { type: 'sine', to: 60, vol: 0.35 }); },
      win: function (n) { var sc = [523, 659, 784, 1047, 1319, 1568], l = sc.slice(0, n + 1); notes(l, 0.09, { type: 'square', vol: 0.22, dur: 0.16 }); tone(l[l.length - 1], 0.45, { type: 'triangle', vol: 0.35, delay: l.length * 0.09 }); },
      nothing: function () { tone(330, 0.28, { type: 'sawtooth', to: 250, vol: 0.18 }); tone(250, 0.45, { type: 'sawtooth', to: 150, vol: 0.18, delay: 0.3 }); },
      tick: function () { tone(1000, 0.05, { type: 'square', vol: 0.2 }); },
      go: function () { tone(1500, 0.18, { type: 'square', vol: 0.25 }); },
      start: function () { notes([440, 660, 880], 0.07, { type: 'square', vol: 0.25, dur: 0.1 }); },
      end: function () { tone(392, 0.2, { type: 'square', vol: 0.25 }); tone(330, 0.2, { type: 'square', vol: 0.25, delay: 0.22 }); tone(262, 0.5, { type: 'square', vol: 0.25, delay: 0.44 }); }
    };
  })();

  /* ---------- pictures ---------- */
  function loadImg(src) { var i = new Image(); i.src = src; return i; }
  function ready(i) { return i.complete && i.naturalWidth > 0; }
  var pic = loadImg('assets/zip-character-cutout.png'), yellowPic = loadImg('assets/buddha-yellow-cutout.png'), titleImg = loadImg('assets/buddhasrevenge1v1.png'),
    redYoyo = loadImg('assets/zip-yoyo.png'), yellowYoyo = loadImg('assets/zip-yoyo-yellow.png'), hitmanYoyo = loadImg('assets/hitman.png');
  // the player's own yoyo: the Hitman if they've unlocked it in ZIP and chosen it there
  // a board's yoyo picture: its player's own (a collection yoyo by name), else the Hitman, else red here and yellow there
  function yoyoOf(b) {
    var Z = window.ZIP_YOYO, n = b.yoyo;
    if (Z && n && n !== 'red') { var im = Z.img(n); if (ready(im)) return im; }
    return b.hitman && ready(hitmanYoyo) ? hitmanYoyo : !b.local && ready(yellowYoyo) ? yellowYoyo : redYoyo;
  }
  function myYoyo() { return window.ZIP_YOYO ? window.ZIP_YOYO.now() : mineHitman ? 'hitman' : 'red'; }
  var mineHitman = (function () { try { return localStorage.getItem('zipHitman') === '1' && localStorage.getItem('zipYoyo') === 'hitman'; } catch (e) { return false; } })();
  // the start screen's picture: him (red) holding his yoyo still in the 1.5 mount, drawn once at full resolution and cut
  // to just him, his strings and the yoyo
  var heroCv = null;
  function hero() {
    var hy = yoyoOf(me);   // (the arcade: him with the yoyo you've picked in the collection)
    if (heroCv && heroCv.yo === hy) return heroCv;
    if (!ready(pic) || !ready(redYoyo)) return null;
    var tt = TK_M15 + 0.001, si = TK.stepAt(tt), st = TK.STEPS[si], u = clamp((tt - TK.starts[si]) / st.dur, 0, 1), Y = TK.posAt(tt);
    var lines = st.str(u, Y).map(function (L) { return L.map(tkPt); }), yo = tkPt(Y);
    var yw = SPRITE.w * PIC.s * ZOOM, yh = SPRITE.h * PIC.s * ZOOM;
    var a = zoomPt({ x: PIC.x + 92 * PIC.s, y: PIC.y + 32 * PIC.s }, ZOOM), b = zoomPt({ x: PIC.x + 836 * PIC.s, y: PIC.y + 1166 * PIC.s }, ZOOM);
    var x0 = Math.min(a.x, yo.x - yw / 2), x1 = Math.max(b.x, yo.x + yw / 2), y0 = Math.min(a.y, yo.y - yh / 2), y1 = Math.max(b.y, yo.y + yh / 2);
    lines.forEach(function (L) { L.forEach(function (p) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }); });
    x0 -= 4; y0 -= 4; x1 += 4; y1 += 4;
    var c = document.createElement('canvas'); c.width = Math.ceil(x1 - x0); c.height = Math.ceil(y1 - y0);
    var g = c.getContext('2d'); g.translate(-x0, -y0);
    var tl = zoomPt({ x: PIC.x, y: PIC.y }, ZOOM); g.drawImage(pic, tl.x, tl.y, PIC.w * PIC.s * ZOOM, PIC.h * PIC.s * ZOOM);
    g.strokeStyle = COL.string; g.lineWidth = 2 * ZOOM; g.lineJoin = 'round'; g.lineCap = 'round';
    lines.forEach(function (L) { g.beginPath(); L.forEach(function (q, j) { if (j) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); }); g.stroke(); });
    if (hy !== redYoyo && hy !== yellowYoyo) { var hk = Math.min(yw / hy.naturalWidth, yh / hy.naturalHeight) * 1.05; yw = hy.naturalWidth * hk; yh = hy.naturalHeight * hk; }
    g.drawImage(hy, yo.x - yw / 2, yo.y - yh / 2, yw, yh);
    c.yo = hy;
    return (heroCv = c);
  }

  /* ---------- drawing a board (into its own chunky buffer, in ZIP's world coordinates) ---------- */
  var ARROWS = { left: '←', right: '→', up: '↑', down: '↓' };
  var HEAD = { y: 175, size: 54, y2: 214, size2: 28 };
  function drawBoard(b) {
    var g = b.g;
    function text(t, x, y, size, color, edge) {
      g.font = 'bold ' + size + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      if (edge) { g.lineWidth = 5; g.lineJoin = 'round'; g.strokeStyle = COL.blue; g.strokeText(t, x, y); }
      g.fillStyle = color || COL.yellow; g.fillText(t, x, y);
    }
    function circle(x, y, r) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); }
    function line(a, c) { g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(c.x, c.y); g.stroke(); }
    g.setTransform(1 / PIX, 0, 0, 1 / PIX, 0, 0); g.imageSmoothingEnabled = true;
    g.fillStyle = COL.blue; g.fillRect(0, 0, W, H);
    // him: in red on this player's board, in yellow on the other's
    var who = b.local ? pic : yellowPic;
    if (!ready(who)) who = pic;
    if (ready(who)) { var tl = zoomPt({ x: PIC.x, y: PIC.y }, ZOOM); g.drawImage(who, tl.x, tl.y, PIC.w * PIC.s * ZOOM, PIC.h * PIC.s * ZOOM); }
    // the discs: this round's still to come, then the next round's, each once it's within its lead; the very next solid
    // with its ring closing
    if (b.phase === 'run') {
      var R = bRound(b.round), Rn = bRound(b.round + 1), toEnd = (LAP_END - b.tt) / R.rate, list = [], k;
      for (k = b.hit; k < b.hits.length; k++) list.push({ h: b.hits[k], left: (b.hits[k].t - b.tt) / R.rate, lead: R.lead });
      b.next.forEach(function (h) { list.push({ h: h, left: toEnd + (h.t - TK_M15) / Rn.rate, lead: Rn.lead }); });
      for (k = 0; k < list.length; k++) {
        var d = list[k]; if (d.left > d.lead) break;
        var q = tkPt(d.h.at), now = k === 0;
        g.globalAlpha = now ? 1 : 0.4;
        g.fillStyle = COL.red; circle(q.x, q.y, BR.disc); g.fill();
        text(ARROWS[d.h.key], q.x, q.y + 11, 30, '#ffffff');
        if (now) { g.lineWidth = 4; g.strokeStyle = COL.red; circle(q.x, q.y, BR.disc + BR.ring * Math.max(0, d.left) / d.lead); g.stroke(); }
        g.globalAlpha = 1;
      }
    }
    // the strings: tight and straight between his hands and the yoyo (as js/zip-trick.js sets them out); one string
    // from the knot once it has snagged
    g.strokeStyle = COL.string; g.lineWidth = 2 * ZOOM; g.lineJoin = 'round'; g.lineCap = 'round';
    var kn = zoomPt(KNOT, ZOOM);
    if (b.dropped) line(kn, b.yo);
    else {
      var tt = Math.min(b.tt, LAP_END), si = TK.stepAt(tt), st = TK.STEPS[si], u = clamp((tt - TK.starts[si]) / st.dur, 0, 1), Y = TK.posAt(tt);
      st.str(u, Y).forEach(function (L) { g.beginPath(); L.forEach(function (p, j) { var q = tkPt(p); if (j) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); }); g.stroke(); });
    }
    // the yoyo, with its trail
    // the yoyo: the Hitman if that player chose it (in ZIP); otherwise red for this player, yellow for the other
    // (the arcade: the yoyo that player picked in the collection, whichever it is: a flex if it's one you haven't got)
    var img = yoyoOf(b);
    if (ready(img)) {
      var w = SPRITE.w * PIC.s * ZOOM, h = SPRITE.h * PIC.s * ZOOM;
      if (img !== redYoyo && img !== yellowYoyo) { var kk = Math.min(w / img.naturalWidth, h / img.naturalHeight) * 1.05; w = img.naturalWidth * kk; h = img.naturalHeight * kk; }
      for (var i = 0; i < b.trail.length; i++) { g.globalAlpha = 0.08 + 0.3 * (i / b.trail.length); g.drawImage(img, b.trail[i].x - w / 2, b.trail[i].y - h / 2, w, h); }
      g.globalAlpha = 1;
      g.save(); g.translate(b.yo.x, b.yo.y); if (b.phase === 'run') g.rotate(Math.sin(Date.now() / 22) * 0.12); g.drawImage(img, -w / 2, -h / 2, w, h); g.restore();
    }
    // floating words (PERFECT, MISS ...)
    b.texts.forEach(function (f) { g.globalAlpha = Math.max(0, 1 - f.t / 0.9); text(f.text, f.x, f.y - 24 - f.t * 50, 28, COL.yellow, true); });
    g.globalAlpha = 1;
    // a new round, popping up
    if (b.ann && b.ann.t < b.ann.len) {
      var a = b.ann, pop = Math.min(1, a.t / 0.12);
      g.globalAlpha = a.t > a.len - 0.3 ? Math.max(0, (a.len - a.t) / 0.3) : 1;
      text(a.text, FEET.x, HEAD.y, Math.round(HEAD.size * (0.6 + 0.4 * pop)), COL.yellow, true);
      text(a.sub, FEET.x, HEAD.y2, HEAD.size2, '#ffffff', true);
      g.globalAlpha = 1;
    }
    if (b.phase === 'done' || b.phase === 'snag') { text(b.title, FEET.x, HEAD.y, HEAD.size, COL.red, true); text(b.sub, FEET.x, HEAD.y2, HEAD.size2, '#ffffff', true); }
  }

  /* ---------- the whole window: a strip along the top, the two boards under it ---------- */
  // each board shows only the part of the world in use: the yoyo's whole path (with room for a disc) and him (his
  // picture's visible part: x 92-836, y 32-1166 of its 896 x 1200), side by side, at SC of ZIP's size
  var CROP = (function () {
    var x0 = 1e9, x1 = -1e9, y0 = 1e9;
    for (var t = TK_M15; t <= LAP_END; t += 0.02) { var p = tkPt(TK.posAt(t)); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); }
    var a = tkPt({ x: 92, y: 32 }), b = tkPt({ x: 836, y: 1166 });
    x0 = Math.max(0, Math.min(x0 - BR.disc - 8, a.x - 8)); x1 = Math.min(W, Math.max(x1 + BR.disc + 8, b.x + 8));
    var top = Math.max(0, Math.min(y0 - BR.disc - 8, a.y - 8, HEAD.y - HEAD.size - 6));
    return { x: x0, y: top, w: x1 - x0, h: H - top };
  })();
  // (the arcade: a thin bar, no title picture: the tab says which game it is)
  var TOP = window.ARCADE ? 52 : 84, GAP = 6, SC = 0.8, PW = Math.round(CROP.w * SC), PH = Math.round(CROP.h * SC), CW = 2 * PW + GAP, CH = TOP + PH;
  // (the arcade) as tall for its width as ZIP's and the Trick Library's boxes (1045 x 640): the extra goes to the boards, as
  // more sky above him (the crop starts higher)
  if (window.ARCADE) { var want = Math.round(CW * 640 / 1045), more = (want - CH) / SC; if (more > 0) { more = Math.min(more, CROP.y); CROP.y -= more; CROP.h += more; PH = Math.round(CROP.h * SC); CH = TOP + PH; } }
  cv.width = CW; cv.height = CH;
  var ctx = cv.getContext('2d');
  var me = new Board('YOU', true), them = new Board('OPPONENT', false);
  them.rand2 = Math.random;

  /* ---------- the match ----------
     Against the computer (M.online false) the page runs it all. Online, the server (buddha-1v1, see its src/index.js)
     pairs the players, starts each game with the seed for both, passes on each player's presses, and says who won.
     modes: 'title'; online: 'connecting', 'lobby' (waiting for someone), 'matched' (paired, game 1 coming);
     'count' (3, 2, 1), 'play', 'between' (a game's result), 'over' (the match's); online again: 'again' (asked for
     another match, waiting on them); 'gone' (a message: the other player left, the connection was lost ...) */
  var M = { mode: 'title', t: 0, game: 0, msg: '', msg2: '', winner: null, online: false, note: '', overNext: false };
  var SERVER = window.B1V1_SERVER || 'wss://buddha-1v1.tyler-vno.workers.dev/ws';
  // who's waiting in the lobby (for the title screen): asked of the server every few seconds while on the title
  var lobby = { name: '', list: [], chals: 0, mine: null }, STATUS = SERVER.replace(/^ws/, 'http').replace(/\/ws$/, '/status');
  function askLobby() {
    if (!((M.mode === 'title' || M.mode === 'name' || M.mode === 'chals') && !document.hidden && window.fetch)) return;
    var get = function (path) { return fetch(STATUS.replace(/\/status$/, path), { cache: 'no-store' }).then(function (r) { return r.json(); }); };
    get('/status').then(function (j) { lobby.name = j && j.waiting ? String(j.name || 'Someone') : ''; }).catch(function () {});
    // the challenges waiting (the list, for the take screen) and this browser's own latest one
    get('/challenges').then(function (j) { lobby.list = (j && j.open) || []; lobby.chals = lobby.list.length; }).catch(function () {});
    get('/mine?cid=' + encodeURIComponent(clientId())).then(function (j) { lobby.mine = j && j.mine; }).catch(function () {});
  }
  LIFE.after(askLobby, 300); LIFE.every(askLobby, 5000);
  // a waiting Best of 3's poster, by its id (for "Beat Tyler's Best of 3")
  function chalName(id) { var L = lobby.list || []; for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i].name; return ''; }
  // the results of your Best of 3s already shown here (their ids, kept in this browser): each is shown once
  function seenIds() { try { return JSON.parse(localStorage.getItem('b1v1Seen') || '[]'); } catch (e) { return []; } }
  function news() {
    var d = lobby.mine && lobby.mine.done, s = seenIds();
    if (!d) return null;
    for (var i = d.length - 1; i >= 0; i--) if (s.indexOf(d[i].id) < 0) return d[i];   // the oldest one not yet shown first
    return null;
  }
  function seeNews() { var n = news(); if (!n) return; var s = seenIds(); s.push(n.id); try { localStorage.setItem('b1v1Seen', JSON.stringify(s.slice(-40))); } catch (e) {} }
  var DELAY = 0.35;   // seconds the other player's board runs behind them, so their presses are in before it gets there
  // the name the other player sees: the one saved in ZIP's leaderboard, if any
  var myName = (function () { try { var n = (localStorage.getItem('b1v1Name') || localStorage.getItem('zipName') || '').trim(); return /^[A-Za-z0-9 ._!?-]{1,12}$/.test(n) ? n : ''; } catch (e) { return ''; } })() || 'PLAYER';
  me.hitman = mineHitman;
  // (the arcade: the yoyo picked in the collection, changed there whenever no game's on)
  me.yoyo = myYoyo();
  if (window.ZIP_YOYO) window.ZIP_YOYO.onPick.push(function (n) { if (!busy()) me.yoyo = n; });

  // practice: this player's board alone (as when leaving a Best of 3), one game, and the score isn't sent anywhere
  function practice() { M.online = false; M.solo = 'practice'; M.chal = null; M.target = null; M.sdone = null; M.of = 1; me.name = savedName() || myName; me.wins = 0; them.wins = 0; them.name = 'PRACTICE'; M.game = 0; nextGame(); SFX.start(); }
  function newMatch() { M.online = false; them.name = 'COMPUTER'; them.hitman = false; me.wins = 0; them.wins = 0; M.game = 0; nextGame(); SFX.start(); }
  function nextGame() { startGame(M.game + 1, Math.floor(Math.random() * 4294967296)); }
  function startGame(n, seed) {
    M.game = n; me.reset(seed); them.reset(seed); them.remote = M.online; them.goT = 0;
    M.mode = 'count'; M.t = 0; M.lastTick = 4;
  }
  // a game's result: the one still going stops where they are (they've won it)
  // (lapper: the match winner's board, which plays on: the victory lap)
  function showResult(w, lapper) {
    [me, them].forEach(function (b) { if (b !== lapper && (b.phase === 'run' || b.goT > 0)) { b.phase = 'done'; b.goT = 0; b.title = 'WINS!'; b.sub = 'Round ' + b.round + '  ·  ' + fmt(b.pts); } });
    if (w === 'draw') { M.msg = 'A DRAW!'; M.msg2 = 'This game is played again'; }
    else { M.msg = (w === me ? 'YOU WIN' : (M.online ? them.name : 'COMPUTER') + ' WINS') + ' GAME ' + M.game; M.msg2 = ''; if (w === me) SFX.win(3); }
    M.mode = 'between'; M.t = 0;
  }

  /* -- online -- */
  var ws = null, pingT = null;
  // (the arcade, zip.html: a live match goes through its one connection, window.ARCADE; Best of 3s and practice as before)
  function arc() { return window.ARCADE && window.ARCADE.send ? window.ARCADE : null; }
  function send(m) { if (M.viaArc && arc()) { arc().send(m); return; } if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); }
  // how: 'live' (the lobby, to play someone now), 'post' (play a challenge on your own) or 'take' (play one; id: which)
  function goOnline(how, id) {
    how = how || 'live';
    if (how === 'live' && arc()) {   // the arcade: into its shared queue (the side column shows it too)
      myName = savedName() || myName;
      M.solo = null; M.chal = null; M.sres = null; M.sdone = null; M.target = null; M.viaArc = true;
      M.online = true; M.mode = 'connecting'; M.t = 0; me.wins = 0; them.wins = 0; M.game = 0; them.name = '...'; them.hitman = false;
      me.name = myName; M.lapRes = null; M.lapper = null; M.ask = '';
      me.reset(1); them.reset(1);
      me.yoyo = myYoyo(); arc().queue('buddha', myName, me.yoyo);
      return;
    }
    M.solo = how === 'live' ? null : how; M.chal = null; M.sres = null; M.sdone = null; M.target = null;
    M.online = true; M.mode = 'connecting'; M.t = 0; me.wins = 0; them.wins = 0; M.game = 0; them.name = '...'; them.hitman = false;
    me.name = myName; M.lapRes = null; M.lapper = null;
    me.reset(1); them.reset(1);
    try { ws = new WebSocket(SERVER); } catch (e) { gone("Couldn't reach the game server"); return; }
    var mine = ws;
    // (cid: this browser's own id, so joining again from it replaces its old lobby place; a ping every 5 seconds,
    // as the server takes out anyone silent for 20)
    ws.onopen = function () { send({ t: how === 'live' ? 'join' : how, id: id, name: myName, yoyo: mineHitman ? 'hitman' : 'red', cid: clientId() }); pingT = LIFE.every(function () { send({ t: 'ping' }); }, 5000); };
    ws.onmessage = function (e) { var m; try { m = JSON.parse(e.data); } catch (x) { return; } if (ws === mine) onNet(m); };
    ws.onclose = function () { if (ws === mine) gone(M.mode === 'connecting' ? "Couldn't reach the game server" : 'The connection was lost'); };
  }
  // this browser's id (made once, kept)
  function clientId() {
    try { var id = localStorage.getItem('b1v1Id'); if (!id) { id = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('b1v1Id', id); } return id; }
    catch (e) { return ''; }
  }
  // leaving the page: out of the lobby or the match straight away (so no one is left waiting for this page)
  LIFE.on(window, 'pagehide', function () { if (ws) leave(); });
  // (and when js/nav.js takes the games away: a Best of 3's own connection closes, a live match is left, as on closing the page;
  // only waiting in the lobby: the place is kept, as the side column's connection goes on)
  LIFE.onEnd(function () { if (ws) leave(); else if (M.viaArc && M.online && ['title', 'lobby', 'connecting', 'gone', 'name'].indexOf(M.mode) < 0) leave(); });
  // out of the lobby or the match (telling the server), back to the title or a message
  function leave() {
    if (M.viaArc) { M.viaArc = false; if (arc()) { arc().send({ t: 'unqueue' }); arc().send({ t: 'leave' }); } return; }
    clearInterval(pingT);
    if (ws) { var w = ws; ws = null; try { w.send(JSON.stringify({ t: 'leave' })); } catch (e) {} try { w.close(); } catch (e) {} }
  }
  function gone(note) { leave(); M.online = false; M.solo = null; M.mode = note ? 'gone' : 'title'; M.note = note || ''; M.t = 0; LIFE.after(askLobby, 50); }
  function onNet(m) {
    // -- challenges (played on your own; see CHALLENGES in the server) --
    if (m.t === 'cerr') { gone(m.why || 'That didn’t work'); return; }
    if (m.t === 'chal') { M.chal = { name: String(m.name || 'PLAYER').slice(0, 12), targets: m.targets || [] }; them.name = M.chal.name; return; }
    if (m.t === 'game' && m.solo) {
      if (m.n === 1) { me.wins = 0; them.wins = 0; }
      M.target = m.target || null; M.of = m.of || 3; M.sdone = null;
      if (M.solo === 'post') them.name = 'BEST OF 3';
      startGame(m.n, m.seed >>> 0);
      // the right-hand side of the strip: the score to beat in this game (or nothing, posting)
      them.round = M.target ? M.target[0] : 0; them.pts = M.target ? M.target[1] : 0;
      return;
    }
    if (m.t === 'sres') {
      var mine = 'Round ' + m.mine[0] + '  ·  ' + fmt(m.mine[1]);
      if (M.solo === 'take') {
        me.wins = m.wins[0]; them.wins = m.wins[1];
        M.msg = m.outcome === 'win' ? 'YOU BEAT IT!' : m.outcome === 'lose' ? 'NOT ENOUGH' : 'A DRAW';
        M.msg2 = 'You: ' + mine + '   ·   ' + M.chal.name + ': Round ' + m.target[0] + '  ·  ' + fmt(m.target[1]);
        if (m.outcome === 'win') SFX.win(3);
      } else { M.msg = 'GAME ' + m.n + ' OF ' + (M.of || 3); M.msg2 = mine; }
      M.mode = 'between'; M.t = 0;
      return;
    }
    if (m.t === 'sdone') { M.sdone = m; if (m.boards) scores.data = m.boards; if (m.lap && m.lap.counted && m.winner === 'you') LB.mine = { name: m.lap.name, score: m.lap.score }; return; }
    if (m.t === 'lobby') { M.mode = 'lobby'; M.t = 0; }
    else if (m.t === 'badname') { leave(); M.online = false; M.mode = 'name'; M.t = 0; M.nameErr = 2; }
    else if (m.t === 'match') {
      them.name = String(m.opp && m.opp.name || 'PLAYER').slice(0, 12); them.hitman = m.opp && m.opp.yoyo === 'hitman';
      them.yoyo = m.opp && /^[a-z0-9]{1,16}$/.test(m.opp.yoyo || '') ? m.opp.yoyo : 'red'; me.yoyo = myYoyo();
      me.wins = 0; them.wins = 0; M.game = 0; M.mode = 'matched'; M.t = 0; M.newYoyo = ''; M.overNext = false; M.forfeit = false; M.oppGone = false; M.fun = !!m.fun; SFX.start();
    }
    else if (m.t === 'game') { if (m.n === 1) { me.wins = 0; them.wins = 0; } startGame(m.n, m.seed >>> 0); }
    else if (m.t === 'ev') them.queue.push({ tt: +m.tt, key: m.key });
    else if (m.t === 'snag') them.queue.push({ tt: +m.tt, snag: true, why: m.why === 'MISS' ? 'MISS' : '' });
    else if (m.t === 'result') {
      me.wins = m.wins[0]; them.wins = m.wins[1];
      // the other board runs a moment behind: show where they really finished
      if (m.marks && m.marks[1] && m.marks[1][0] >= them.round) { them.round = m.marks[1][0]; them.pts = m.marks[1][1]; }
      M.lapper = m.lap === 'you' ? me : m.lap === 'them' ? them : null;
      showResult(m.winner === 'you' ? me : m.winner === 'them' ? them : 'draw', M.lapper);
      M.overNext = !!m.over; M.lapRes = null;
      if (m.over && m.winner === 'you') winPyro();
      // the match is won and the winner is still going: their victory lap
      if (M.lapper) { M.mode = 'lap'; M.t = 0; SFX.win(5); }
    }
    else if (m.t === 'lapdone') {
      M.lapRes = m; if (m.boards) scores.data = m.boards;
      if (m.mine && m.mine.counted) LB.mine = { name: m.mine.name, score: m.mine.score };   // (your best game) marked on the leaderboard under the game
      if (M.lapper === them && them.phase === 'run') them.queue.push({ tt: them.tt, snag: true, why: '' });
      M.lapper = null;
      M.mode = 'between'; M.t = 2.6 - 1.2;   // a moment to see the snag, then the match's end
    }
    else if (m.t === 'left' && m.forfeit && m.lap) {
      // they left while this player's game was going: it's this player's victory lap, played to the end (the score
      // comes with lapdone, then the result screen)
      if (them.phase !== 'snag') them.phase = 'done'; them.goT = 0;
      them.title = 'LEFT'; them.sub = 'A forfeit';
      me.wins = m.wins[0]; them.wins = m.wins[1]; M.forfeit = true; M.overNext = true; M.lapRes = null; winPyro();
      M.msg = 'YOU WIN BY FORFEIT'; M.msg2 = them.name + ' left the match';
      if (M.mode === 'play' && me.phase === 'run') { M.lapper = me; M.mode = 'lap'; M.t = 0; SFX.win(5); }
      else { M.lapper = null; M.mode = 'between'; M.t = 0; send({ t: 'snag', tt: me.tt || 0, round: me.round || 1, pts: me.pts || 0 }); }   // (not yet under way: no lap, the match ends)
    }
    else if (m.t === 'oppgone') {   // they've gone once the match was decided: no rematch (a victory lap still going carries on)
      M.oppGone = true;
      if (M.mode === 'again') gone(them.name + ' has gone');
    }
    else if (m.t === 'left' && m.forfeit) {
      [me, them].forEach(function (b) { if (b.phase === 'run' || b.goT > 0) { b.phase = 'done'; b.goT = 0; } });
      me.wins = m.wins[0]; them.wins = m.wins[1]; M.winner = me; M.forfeit = true; M.lapper = null; M.lapRes = { mine: m.mine }; winPyro();
      if (m.boards) scores.data = m.boards;
      if (m.mine && m.mine.counted) LB.mine = { name: m.mine.name, score: m.mine.score };
      M.mode = 'over'; M.t = 0; SFX.win(5);
    }
    else if (m.t === 'left') {
      var mid = M.mode === 'count' || M.mode === 'play' || M.mode === 'between' || M.mode === 'matched';
      gone(them.name + (mid ? ' left the match: it’s yours' : ' has gone'));
    }
  }
  // (the user, 2026-12-25) a live best of 5 won (a forfeit too): the Pyro yoyo, once. It's theirs the moment the match is
  // decided; ZIP's announcement of it comes over the match's end screen
  // (the user, 2026-12-31) not when both players are on the same connection (M.fun): that match is just for fun
  function winPyro() { if (M.fun) return; var Z = window.ZIP_YOYO; if (Z && Z.unlock && Z.unlock('pyro', true)) M.newYoyo = 'pyro'; }
  // the arcade's messages for this game (window.ARCADE passes them on): the shared queue's, and a match's
  function arcNet(m) {
    if (m.t === 'queued') { if (M.mode === 'title' || M.mode === 'connecting' || M.mode === 'name' || M.mode === 'gone' || M.mode === 'lobby') { M.viaArc = true; M.online = true; M.solo = null; M.mode = 'lobby'; M.t = 0; M.ask = ''; } return; }
    if (m.t === 'offering') { M.viaArc = true; M.online = true; M.solo = null; M.mode = 'lobby'; M.t = 0; M.ask = String(m.name || '').slice(0, 12); return; }
    if (m.t === 'declined') { if (!M.viaArc) return; if (m.requeued) { M.mode = 'lobby'; M.ask = ''; M.note2 = String(m.name || '') + ' can’t play right now: you’re waiting yourself'; } else gone(String(m.name || 'They') + ' can’t play right now'); return; }
    if (m.t === 'unqueued') { if (M.viaArc && (M.mode === 'lobby' || M.mode === 'connecting')) { M.viaArc = false; M.online = false; M.mode = 'title'; M.t = 0; } return; }
    if (m.t === 'closed') { if (M.viaArc) { M.viaArc = false; M.online = false; M.mode = 'gone'; M.note = 'The connection was lost'; M.t = 0; } return; }
    if (m.t === 'qerr') { if (M.viaArc && M.mode === 'connecting') { M.viaArc = false; M.online = false; M.mode = 'gone'; M.note = m.why === 'banned' ? 'You can’t play online right now' : 'That didn’t work'; M.t = 0; } return; }
    if (m.t === 'match' && !M.viaArc) {   // matched from the side column or the banner, not from this screen
      M.viaArc = true; M.online = true; M.solo = null; M.chal = null; M.target = null; M.sdone = null; M.lapRes = null; M.lapper = null;
      myName = savedName() || myName; me.name = myName;
    }
    if (!M.viaArc) return;
    onNet(m);
  }
  // in a game (a live match, a Best of 3 or practice): the arcade keeps its tabs still till it's over
  function busy() { return ['matched', 'count', 'play', 'between', 'lap', 'again'].indexOf(M.mode) >= 0; }
  function leaveRule() {
    if (!busy() || M.solo === 'practice' || (!M.online && !M.solo)) return 'free';
    if (M.mode === 'lap' || M.mode === 'again' || M.overNext || M.sdone) return 'free';   // (the match is decided)
    if (M.solo === 'post') return 'free';   // (posting your own Best of 3: just abandoned, nothing kept; see leftTab)
    return 'forfeit';
  }
  // the arcade's other tab, picked: practice just stops; a forfeit leaves the match (the server records it)
  function leftTab(how) {
    if (how === 'forfeit') { gone(''); return; }
    if (M.solo === 'practice' && busy()) { M.solo = null; M.mode = 'title'; M.t = 0; }
    // a Best of 3 you were posting: abandoned (the server only keeps one once all its games are played, so it isn't one of yours)
    else if (M.solo === 'post' && busy() && !M.sdone) gone('');
  }
  // this player's own board tells the server (and so the other player) what happens on it
  me.onPress = function (tt, k) { if (M.online) send({ t: 'ev', tt: tt, key: k, round: me.round, pts: me.pts }); };
  me.onRound = function () { if (M.online) send({ t: 'prog', round: me.round, pts: me.pts }); };
  me.onSnag = function () { if (M.online) send({ t: 'snag', tt: me.tt, round: me.round, pts: me.pts, why: me.why }); };
  // has the game been decided? (both down, or the one still going has passed the one who snagged)
  function decide() {
    var a = me, b = them, aDown = a.phase === 'snag' || a.phase === 'done', bDown = b.phase === 'snag' || b.phase === 'done';
    if (aDown && bDown) return a.mark() > b.mark() ? a : b.mark() > a.mark() ? b : 'draw';
    if (aDown && b.mark() > a.mark()) return b;
    if (bDown && a.mark() > b.mark()) return a;
    return null;
  }
  function update(dt) {
    M.t += dt;
    if (M.mode === 'count') {
      var n = Math.ceil(3 - M.t / 0.7);
      if (n < M.lastTick && n > 0) { M.lastTick = n; SFX.tick(); }
      if (M.t >= 2.1) {
        M.mode = 'play'; M.t = 0; me.go(); SFX.go();
        if (M.solo) { them.phase = 'wait'; }   // (a challenge: only this player's board plays)
        else if (M.online) them.goT = DELAY; else them.go();
      }
    }
    if (M.mode === 'play' || M.mode === 'between' || M.mode === 'lap') {
      if (!M.online && !M.solo) botPlan(them);
      me.update(dt);
      if (them.goT > 0) { them.goT -= dt; if (them.goT <= 0) { them.goT = 0; them.go(); } }
      else them.update(dt);
    }
    if (M.mode === 'play' && M.solo === 'practice') {
      // practice: over once the yoyo has dropped
      if (me.phase === 'done') { M.sdone = { kind: 'practice', round: me.round, pts: me.pts }; M.msg = 'PRACTICE OVER'; M.msg2 = 'Round ' + me.round + '  ·  ' + fmt(me.pts); M.mode = 'between'; M.t = 0; }
    } else if (M.mode === 'play' && !M.online) {
      var w = decide();
      if (w) {
        if (w === 'draw') M.game--; else w.wins++;
        showResult(w);
      }
    } else if (M.mode === 'between' && M.solo === 'practice') {
      // practice: its result box stays up, with go again / go back, until a key is pressed
    } else if (M.mode === 'between' && M.t > 2.6 && M.solo) {
      // a challenge: the server starts each game; once it says it's all done, the end screen
      if (M.sdone) { M.mode = 'over'; M.t = 0; var won = M.sdone.kind === 'post' ? M.sdone.ok : M.sdone.winner === 'you'; if (won) SFX.win(5); else SFX.end(); }
    } else if (M.mode === 'between' && M.t > 2.6) {
      // the match is over (online the server says so, and sends the victory lap's score; it also starts the next
      // game itself)
      if (M.online ? M.overNext && M.lapRes : me.wins >= 3 || them.wins >= 3) { M.mode = 'over'; M.t = 0; M.winner = me.wins >= 3 ? me : them; if (M.winner === me) SFX.win(5); else SFX.end(); }
      else if (!M.online) nextGame();
    } else if (M.mode === 'gone' && M.t > 3.5) { M.mode = 'title'; M.t = 0; }
  }

  // the arcade's bar: thin, one row each side (name, a tiny picture of their yoyo, the games won), round and points
  // small under it, and the game in the middle
  function stripArc() {
    ctx.fillStyle = COL.blue; ctx.fillRect(0, 0, CW, TOP);
    // (the user) one row, its middle halfway down the bar (above the red line): name, their yoyo (1.5 times the old
    // size) and the games won at each side, the game in the middle (each board shows its own round and points)
    var my = (TOP - 3) / 2;
    function t(str, x, size, color, align) { ctx.font = 'bold ' + size + 'px ' + FONT; ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = color || COL.yellow; ctx.fillText(str, x, my + 1); }
    var solo = M.solo && M.mode !== 'title' && M.mode !== 'name';
    var bo3 = M.solo === 'practice' ? 'Practice' : M.solo === 'take' && M.chal ? M.chal.name + '’s Best of 3' : 'Your Best of 3';
    t(solo ? (M.game && M.solo !== 'practice' ? bo3 + '  ·  game ' + M.game + ' of ' + (M.of || 3) : bo3) : M.game ? 'Game ' + M.game + '  ·  best of 5' : 'Best of 5', CW / 2, 18);
    [[me, 16, 'left', 1], [them, CW - 16, 'right', -1]].forEach(function (s) {
      var b = s[0], x = s[1], al = s[2], dir = s[3];
      if (solo && b === them && (M.solo === 'practice' || M.solo === 'post')) { t(M.solo === 'practice' ? 'PRACTICE' : 'POSTING', x, 22, COL.yellow, al); return; }
      // (taking a Best of 3: the score to beat in this game, in the poster's place; the boards show each round and points)
      if (solo && b === them && M.solo === 'take' && M.game) { t('To beat: Round ' + b.round + '  ·  ' + fmt(b.pts), x, 17, COL.yellow, al); return; }
      var nm = b === them && !M.online && !solo && M.mode === 'title' ? 'OPPONENT' : b.name;
      t(nm, x, 19, COL.yellow, al);
      ctx.font = 'bold 19px ' + FONT; var nx = x + dir * ctx.measureText(nm).width;
      var yi = yoyoOf(b);
      if (ready(yi)) { var ih = 36, iw = ih * yi.naturalWidth / yi.naturalHeight; ctx.drawImage(yi, dir > 0 ? nx + 8 : nx - 8 - iw, my - ih / 2, iw, ih); nx += dir * (iw + 8); }
      if (!(solo && (M.solo === 'post' || M.solo === 'practice')))
        for (var i = 0; i < (solo ? 2 : 3); i++) { ctx.beginPath(); ctx.arc(nx + dir * (15 + i * 16), my, 6, 0, Math.PI * 2); ctx.fillStyle = i < b.wins ? COL.red : 'rgba(255,255,255,.25)'; ctx.fill(); }
    });
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = COL.red; ctx.fillRect(0, TOP - 3, CW, 3);
    if (!(M.solo && M.mode !== 'title' && M.mode !== 'name')) ctx.fillRect(PW + GAP / 2 - 1.5, TOP, 3, PH);
  }
  function strip() {
    if (window.ARCADE) { stripArc(); return; }
    ctx.fillStyle = COL.blue; ctx.fillRect(0, 0, CW, TOP);
    function t(str, x, y, size, color, align) { ctx.font = 'bold ' + size + 'px ' + FONT; ctx.textAlign = align || 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = color || COL.yellow; ctx.fillText(str, x, y); }
    // the title picture (its lettering, if it hasn't loaded)
    if (ready(titleImg)) { var th = 40, tw = th * titleImg.naturalWidth / titleImg.naturalHeight; ctx.drawImage(titleImg, CW / 2 - tw / 2, 8, tw, th); }
    else t("BUDDHA'S REVENGE 1v1", CW / 2, 34, 28);
    var solo = M.solo && M.mode !== 'title' && M.mode !== 'name';
    var bo3 = M.solo === 'practice' ? 'Practice' : M.solo === 'take' && M.chal ? M.chal.name + '’s Best of 3' : 'Your Best of 3';
    t(solo ? (M.game && M.solo !== 'practice' ? bo3 + '  ·  game ' + M.game + ' of ' + (M.of || 3) : bo3) : M.game ? 'Game ' + M.game + '  ·  best of 5' : 'Best of 5', CW / 2, 62, 17);
    // each side, out at its edge: the name with the games won (filled dots), and the round and points now. In a
    // challenge the right side is the poster's: their score to beat in this game (or, posting, just which game)
    [[me, 22, 'left', 1], [them, CW - 22, 'right', -1]].forEach(function (s) {
      var b = s[0], x = s[1], al = s[2], dir = s[3];
      if (solo && b === them && M.solo === 'practice') { t('PRACTICE', x, 34, 24, COL.yellow, al); t('Just for you: the score isn’t kept', x, 64, 15, COL.yellow, al); return; }
      if (solo && b === them && M.solo === 'post') { t('POSTING', x, 34, 24, COL.yellow, al); t('Your 3 scores are the Best of 3', x, 64, 15, COL.yellow, al); return; }
      t(b.name, x, 34, 24, COL.yellow, al);
      ctx.font = 'bold 24px ' + FONT; var nw = ctx.measureText(b.name).width;
      if (!(solo && (M.solo === 'post' || M.solo === 'practice')))
        for (var i = 0; i < (solo ? 2 : 3); i++) { ctx.beginPath(); ctx.arc(x + dir * (nw + 20 + i * 22), 26, 7, 0, Math.PI * 2); ctx.fillStyle = i < b.wins ? COL.red : 'rgba(255,255,255,.25)'; ctx.fill(); }
      if (M.game) t((solo && b === them ? 'To beat: ' : '') + 'Round ' + b.round + '  ·  ' + fmt(b.pts), x, 64, 18, COL.yellow, al);
    });
    ctx.fillStyle = COL.red; ctx.fillRect(0, TOP - 3, CW, 3);
    if (!(M.solo && M.mode !== 'title' && M.mode !== 'name')) ctx.fillRect(PW + GAP / 2 - 1.5, TOP, 3, PH);
  }
  // the screens over the boards, in ZIP's style (but sharp): bold yellow Georgia, no outline, the "Press" lines blinking (as
  // ZIP's start screen does), red for bad news
  var findBtn = null;   // (the arcade's Find a match button, where it was last drawn)
  // (the arcade) the line under its Find a match button: how many are waiting in the lobby (not counting you)
  function lobbyCount() {
    var q = (arc().queueList() || []).filter(function (e) { return e.game === 'buddha' && !e.mine; }), n = q.length;
    return n ? n + (n === 1 ? ' player waiting' : ' players waiting') + ' in the lobby' : 'No one waiting in the lobby right now';
  }
  function overlay() {
    function t(str, y, size, color) {
      ctx.font = 'bold ' + size + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = color || COL.yellow; ctx.fillText(str, CW / 2, y);
    }
    var blink = Math.floor(Date.now() / 450) % 2, mid = TOP + PH * (M.mode === 'title' ? 0.37 : 0.42);
    // (the user, 2026-12-21: no cards: the messages are plain yellow lettering over the scene, where it doesn't cover the
    // characters: beside him when he's alone (practice, a Best of 3), at the bottom between them in a match, under their
    // hands and clear of their yoyos). lines: [text, size, colour]; each is wrapped to the space, the block centred there
    function msgBlock(lines) {
      var one = M.solo, x = one ? CW * 0.82 : CW / 2, maxW = (one ? 0.30 : 0.29) * CW, out = [];
      lines.forEach(function (l) {
        if (!l || !l[0]) return;
        ctx.font = 'bold ' + l[1] + 'px ' + FONT;
        var words = String(l[0]).split(' '), cur = '';
        words.forEach(function (w) { var tr = cur ? cur + ' ' + w : w; if (cur && ctx.measureText(tr).width > maxW) { out.push([cur, l[1], l[2]]); cur = w; } else cur = tr; });
        if (cur) out.push([cur.trim(), l[1], l[2]]);
      });
      var hgt = out.reduce(function (a, l) { return a + l[1] * 1.2; }, 0);
      var y = one ? TOP + PH * 0.5 - hgt / 2 : TOP + PH - 16 - hgt;
      out.forEach(function (l) { y += l[1] * 1.2; ctx.font = 'bold ' + l[1] + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = l[2] || COL.yellow; ctx.fillText(l[0], x, y - l[1] * 0.2); });
    }
    // (the arcade's title: a lighter blue over the two ghosts, so the other player's yellow still shows through)
    function shade() { ctx.fillStyle = COL.blue.replace('rgb', 'rgba').replace(')', arc() && (M.mode === 'title' || (M.mode === 'lobby' && M.viaArc)) ? ', .74)' : ', .86)'); ctx.fillRect(0, TOP, CW, PH); }
    var dots = '...'.slice(0, 1 + Math.floor(M.t * 2) % 3);
    findBtn = null;
    var arcWait = M.mode === 'lobby' && M.viaArc;   // (the arcade: waiting in its queue shows the title, its button saying so)
    if (M.mode === 'title' || arcWait) {
      shade();
      // the title, the line under it, then him and the menu side by side as one block, centred under them: the menu's
      // lines all start on one left edge
      var tw2 = Math.min(CW * 0.6, 480), th2 = ready(titleImg) ? tw2 * titleImg.naturalHeight / titleImg.naturalWidth : 50, ty = TOP + 16;
      if (ready(titleImg)) ctx.drawImage(titleImg, CW / 2 - tw2 / 2, ty, tw2, th2);
      else t("BUDDHA'S REVENGE 1v1", ty + 44, 44);
      var introY = ty + th2 + 22;
      t('Press each arrow as the ring closes around it.', introY, 21);
      var dim = 'rgba(255, 229, 41, .62)', n = lobby.chals, num = n > 9 ? '9+' : String(n);
      var badgeA = 'Take on someone’s 3 scores   ·   ', badgeB = n ? (n === 1 ? ' game waiting' : ' games waiting') : 'none waiting right now';
      // what's happening to yours: how many wait, someone playing one now, or the latest result
      var mc = lobby.mine, ml = '';
      if (mc) {
        var res = mc.result;
        ml = mc.playing ? mc.playing + ' is playing your Best of 3 now'
          : mc.waiting ? (mc.waiting >= 2 ? 'Your ' + mc.waiting + ' Best of 3s are waiting to be beaten' : 'Your Best of 3 is waiting to be beaten')
          : !res ? '' : res.winner === 'taker' ? mc.taker + ' beat your Best of 3, ' + res.wins[0] + '–' + res.wins[1]
          : res.winner === 'poster' ? mc.taker + ' couldn’t beat your Best of 3: you won ' + res.wins[1] + '–' + res.wins[0]
          : mc.taker + ' drew your Best of 3';
      }
      // who's waiting in the lobby, not counting you or anyone already asked
      var waitName = lobby.name, waitN = 1;
      if (arc()) { var q = (arc().queueList() || []).filter(function (e) { return e.game === 'buddha' && !e.mine && !e.busy; }); waitN = q.length; waitName = waitN ? q[0].name + (waitN > 1 ? ' and ' + (waitN - 1) + ' more' : '') : ''; }
      // the menu's rows: [text, size, colour, gap above]
      var rows = [
        [arc() ? (arcWait ? (M.ask ? 'Asking ' + M.ask + '... cancel' : 'Waiting... cancel') : 'Press ↑ to join live game') : 'Press ↑ to play someone online', 21, null, 0, arc() ? 'find' : 'up'], // (the user, 2026-12-25: with someone waiting, the "!" and their name under the button, as in the lobby panel)
        arc() && !arcWait && waitName ? [waitName + (waitN > 1 ? ' are waiting' : ' is waiting'), 17, null, 30, 'wait']
          : [arc() ? (arcWait ? lobbyCount() : 'Join Buddha 1v1 lobby') : 'Battle someone live', 15, dim, arc() ? 30 : 19],
        ['Press ↓ to leave a Best of 3', 21, null, 30], ['Set 3 scores for anyone to beat', 15, dim, 19],
        ['Press → to beat a Best of 3', 21, null, 30], ['', 15, dim, 19, 'badge'],
        ['Press ← to practise', 21, null, 30], ['Play on your own: the score isn’t kept', 15, dim, 19]
      ];
      if (ml) rows.push([ml, 15, 'rgba(255, 229, 41, .85)', 36]);
      if (waitName && !arc()) rows.push([waitName + ' is waiting', 19, null, ml ? 26 : 36, 'wait']);
      var bw = 0, bh = 0, r, wd;
      function rowW(r) {
        if (r[4] === 'badge') { ctx.font = 'bold 15px ' + FONT; var w = ctx.measureText(badgeA).width + ctx.measureText(badgeB).width; if (n) { ctx.font = 'bold 13px ' + FONT; w += Math.max(19, ctx.measureText(num).width + 10); } return w; }
        ctx.font = 'bold ' + r[1] + 'px ' + FONT; return ctx.measureText(r[0]).width + (r[4] === 'wait' ? 30 : 0);
      }
      for (var ri = 0; ri < rows.length; ri++) { bw = Math.max(bw, rowW(rows[ri])); bh += rows[ri][3]; }
      bh += 21 + 6;   // the first row's height, and the last's descenders
      var hc = hero(), top2 = introY + 26, room = TOP + PH - 14 - top2;
      var hh = Math.min(room, Math.max(bh + 40, 230)), hw = hc ? hh * hc.width / hc.height : 0, gap = hc ? 34 : 0;
      var ux = CW / 2 - (hw + gap + bw) / 2, bx = ux + hw + gap;
      if (hc) ctx.drawImage(hc, ux, top2 + (room - hh) / 2, hw, hh);
      var yy = top2 + (room - bh) / 2 + 21;
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      for (ri = 0; ri < rows.length; ri++) {
        r = rows[ri]; if (ri) yy += r[3];
        ctx.font = 'bold ' + r[1] + 'px ' + FONT; ctx.fillStyle = r[2] || COL.yellow; ctx.textAlign = 'left';
        if (r[4] === 'up') { if (blink) ctx.fillText(r[0], bx, yy); }
        else if (r[4] === 'find') {   // (the arcade) a plain button: yellow, blue letters, like the lobby's
          var fw = ctx.measureText(r[0]).width + 36, fh = 34;
          findBtn = { x: bx - 2, y: yy - 25, w: fw, h: fh };
          ctx.fillStyle = COL.yellow; ctx.fillRect(findBtn.x, findBtn.y, fw, fh);
          if (arcWait || blink) { ctx.fillStyle = COL.blue; ctx.textAlign = 'center'; ctx.fillText(r[0], findBtn.x + fw / 2, yy - 2); ctx.textAlign = 'left'; }   // (its words flash, as ZIP's Press ↑ to start)
        }
        else if (r[4] === 'badge') {
          var wa = ctx.measureText(badgeA).width; ctx.fillText(badgeA, bx, yy);
          if (!n) { ctx.fillText(badgeB, bx + wa, yy); continue; }
          ctx.font = 'bold 13px ' + FONT; var bdw = Math.max(19, ctx.measureText(num).width + 10), bdh = 19, bdx = bx + wa, bdy = yy - 14;
          ctx.fillStyle = COL.red; ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(bdx, bdy, bdw, bdh, bdh / 2); else ctx.rect(bdx, bdy, bdw, bdh);
          ctx.fill();
          ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.fillText(num, bdx + bdw / 2, bdy + 14);
          ctx.textAlign = 'left'; ctx.font = 'bold 15px ' + FONT; ctx.fillStyle = dim; ctx.fillText(badgeB, bdx + bdw, yy);
        } else if (r[4] === 'wait') {
          // someone already waiting in the lobby: a red "!" like the menu's, then their name
          // (beating, as the menu's does)
          ctx.save(); ctx.translate(bx + 11, yy - 6); var beat = (arc() ? 0.86 : 1) * (1 + 0.12 * (0.5 - 0.5 * Math.cos(Date.now() / 1000 * Math.PI))); ctx.scale(beat, beat);
          ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fillStyle = COL.red; ctx.fill();
          ctx.font = 'bold 16px ' + FONT; ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff'; ctx.fillText('!', 0, 5.5); ctx.restore();
          ctx.font = 'bold ' + r[1] + 'px ' + FONT; ctx.textAlign = 'left'; ctx.fillStyle = COL.yellow; ctx.fillText(r[0], bx + 30, yy);
        } else ctx.fillText(r[0], bx, yy);
      }
      ctx.textAlign = 'center';
      // someone has played one of your Best of 3s since you were last here: the result, once, over the title
      var nw = M.mode === 'title' && news();
      if (nw) {
        var rr = nw.result || {}, tk = nw.taker || 'Someone', wn = rr.wins || [0, 0], won = rr.winner === 'poster', lost = rr.winner === 'taker';
        var games = (nw.scores || []).length, bh2 = 150 + games * 26 + (won && rr.lap ? 26 : 0), by2 = TOP + (PH - bh2) / 2;
        ctx.fillStyle = COL.blue.replace('rgb', 'rgba').replace(')', ', .985)'); ctx.fillRect(0, TOP, CW, PH);   // (the menu dimmed right out under it: no card)
        t('YOUR BEST OF 3 WAS PLAYED', by2 + 32, 16, 'rgba(255, 229, 41, .8)');
        t(lost ? tk + ' beat it' : won ? (rr.forfeit ? 'You won! ' + tk + ' left partway: a forfeit' : 'You won! ' + tk + ' couldn’t beat it') : tk + ' drew with it', by2 + 66, 30, lost ? COL.red : COL.yellow);
        t('You ' + wn[1] + ' – ' + wn[0] + ' ' + tk, by2 + 98, 22);
        var sc = function (s) { return s ? 'Round ' + s[0] + ' · ' + fmt(s[1]) : '—'; };
        for (var gi = 0; gi < games; gi++)
          t('Game ' + (gi + 1) + ':   you ' + sc(nw.scores[gi]) + '   ·   ' + tk + ' ' + (rr.mine ? sc(rr.mine[gi]) : '?'), by2 + 128 + gi * 26, 17);
        if (won && rr.lap) t(rr.lap.counted ? 'Your best game went on the leaderboard: ' + fmt(rr.lap.score) + ' points' : 'Your best game didn’t make the leaderboard', by2 + 128 + games * 26, 16);
        if (blink) t('Press any arrow key to carry on', by2 + bh2 - 14, 16);
      }
    } else if (M.mode === 'name') {
      // as ZIP's leaderboard name entry: twelve slots, the next one's line blinking red
      shade();
      t('Type your username:', mid - 30, 26);
      // what's coming, under the slots
      var how = M.after && M.after.how, tn = how === 'take' && chalName(M.after.id);
      t(how === 'post' ? 'Play 3 games: your 3 scores wait for anyone to beat' : how === 'take' ? 'Play their 3 games with the same discs: beat more of their scores to win'
        : 'Your best round of the match goes on the leaderboard', mid + 102, 16, 'rgba(255, 229, 41, .8)');
      var cw = 28, x0 = CW / 2 - NAME_MAX * cw / 2, ny = mid + 22, on = Math.floor(Date.now() / 300) % 2, nm = M.nameBuf || '';
      for (var i = 0; i < NAME_MAX; i++) {
        var sx = x0 + i * cw + cw / 2, cur = i === Math.min(nm.length, NAME_MAX - 1);
        ctx.fillStyle = cur && on ? COL.red : COL.yellow; ctx.fillRect(sx - 10, ny + 7, 20, 3);
        var ch = nm.charAt(i);
        if (ch && ch !== ' ') { ctx.font = 'bold 28px ' + FONT; ctx.textAlign = 'center'; ctx.fillStyle = COL.yellow; ctx.fillText(ch, sx, ny); }
      }
      t(M.nameErr === 2 ? 'Please pick a different username' : M.nameErr ? 'Type a name first' : (M.after && M.after.how === 'post' ? 'Press ↑ to start your Best of 3' : M.after && M.after.how === 'take' ? 'Press ↑ to beat ' + (tn ? tn + '’s' : 'their') + ' Best of 3' : 'Press ↑ to join the lobby') + '   ·   ← to go back', ny + 42, 18, M.nameErr ? COL.red : null);
    } else if (M.mode === 'connecting') {
      shade(); t('Connecting' + dots, mid, 32);
    } else if (M.mode === 'lobby') {
      shade();
      {
      t('Waiting for an opponent' + dots, mid - 10, 34);
      t('The match starts as soon as someone else comes to play', mid + 24, 19);
      }
      if (!M.viaArc) { if (blink) t('Press ← to stop waiting', mid + 62, 22);
      t('No one online? Press ↓ to leave a Best of 3 instead', mid + 104, 19, 'rgba(255, 229, 41, .8)'); }
    } else if (M.mode === 'matched') {
      shade(); if (M.viaArc) t('OPPONENT FOUND', mid - 52, 30); t(me.name + '  vs  ' + them.name, mid, 44); t('Game 1 is coming up', mid + 38, 22);
      if (M.fun) t('Same connection: just for fun', mid + 74, 20, 'rgba(255, 229, 41, .8)');
    } else if (M.mode === 'again') {
      shade(); t('Waiting for ' + them.name + dots, mid, 32); t('They need to press ↑ too   ·   ← to leave', mid + 34, 19);
    } else if (M.mode === 'gone') {
      shade(); t(M.note, mid, 28);
    } else if (M.mode === 'count') {
      var n = Math.ceil(3 - M.t / 0.7);
      // (a challenge: the score to beat in this game; the winner's best game counts for the leaderboard)
      msgBlock([[n > 0 ? String(n) : 'GO!', M.solo ? 84 : 64], [M.solo === 'practice' ? 'Practice' : M.solo ? 'Game ' + M.game + ' of ' + (M.of || 3) : 'Game ' + M.game, 24],
        M.solo === 'take' && M.target ? ['To beat: Round ' + M.target[0] + '  ·  ' + fmt(M.target[1]), 18] : !M.solo && M.fun && M.game === 1 ? ['Same connection:', 17] : null,
        !M.solo && M.fun && M.game === 1 ? ['just for fun', 17] : null]);
    } else if (M.mode === 'between' && M.solo === 'practice' && M.t > 0.3) {
      msgBlock([[M.msg, 34], [M.msg2, 20], ['Press ↑ to go again', 19, blink ? COL.yellow : 'rgba(255, 229, 41, .7)'], ['← to go back', 19, blink ? COL.yellow : 'rgba(255, 229, 41, .7)']]);
    } else if (M.mode === 'between' && M.t > 0.6) {
      msgBlock([[M.msg, M.solo ? 34 : 30, M.solo === 'post' || M.solo === 'practice' || M.msg.indexOf('YOU') === 0 || M.msg.indexOf('A DRAW') === 0 ? COL.yellow : COL.red]]
        .concat(String(M.msg2 || '').split('   ·   ').map(function (x) { return [x, 18]; })));
    } else if (M.mode === 'lap') {
      // over the winner's board: VICTORY LAP (flashing), and that it counts
      var lx = (M.lapper === me ? 0 : PW + GAP) + PW / 2, ly = TOP + 34;
      var lt = M.lapper === me ? 'Victory lap: set a high score' : them.name + '’s victory lap';
      ctx.font = 'bold 26px ' + FONT; ctx.textAlign = 'center'; ctx.fillStyle = blink ? COL.yellow : COL.red; ctx.fillText(lt, lx, ly);
    } else if (M.mode === 'over' && M.solo && M.sdone) {
      // a challenge's end: posted (your three scores), or taken (who won, and the winner's best game, which counts)
      shade();
      var sd = M.sdone, y0 = TOP + 50;
      if (sd.kind === 'post') {
        if (sd.ok) {
          t('YOUR BEST OF 3 IS UP!', y0, 40);
          t('Your scores: ' + sd.scores.map(function (s) { return 'Round ' + s[0] + ' · ' + fmt(s[1]); }).join('   /   '), y0 + 42, 19);
          t('It waits for anyone to beat it.', y0 + 76, 19);
          t('You’ll see how it went here, next time you come.', y0 + 100, 19);
        } else { t('THAT RUN DIDN’T COUNT', y0, 34, COL.red); t('Something about it wasn’t possible. Try posting again.', y0 + 40, 19); }
      } else {
        var w = sd.winner;
        t(w === 'you' ? 'YOU BEAT ' + M.chal.name.toUpperCase() + '’S BEST OF 3!' : w === 'them' ? M.chal.name.toUpperCase() + '’S BEST OF 3 HOLDS' : 'A DRAW', y0, 38, w === 'you' ? COL.yellow : w === 'them' ? COL.red : COL.yellow);
        t(sd.wins[0] + ' – ' + sd.wins[1], y0 + 40, 30);
        var lp = sd.lap;
        if (lp) {
          t((w === 'you' ? 'Your' : lp.name + '’s') + ' best game: ' + fmt(lp.score) + ' points  ·  round ' + lp.round, y0 + 80, 20);
          t(lp.counted ? (lp.rank <= 10 ? '#' + lp.rank + ' on the leaderboard!' : 'On the leaderboard at #' + lp.rank) : 'It didn’t count for the leaderboard', y0 + 106, 17, lp.counted ? null : COL.red);
          drawBoardList(scores.data && scores.data.all, CW / 2, y0 + 140, 5, lp.counted ? lp.name : '', lp.score);
        }
      }
      if (M.t > 1 && blink) t('Press ← to go back', TOP + PH - 22, 22);
    } else if (M.mode === 'chals') {
      // the challenges waiting to be taken: pick one with up / down, take it with right (left to go back)
      shade();
      t('BEAT A BEST OF 3', TOP + 46, 32);
      t('Play their 3 games with the same discs: beat more of their scores to win.', TOP + 72, 16);
      t('Top score of the match qualifies for the leaderboard', TOP + 95, 16, 'rgba(255, 229, 41, .8)');
      var L = lobby.list || [];
      if (!L.length) t('No Best of 3s waiting right now', mid + 20, 20);
      M.sel = Math.max(0, Math.min(M.sel || 0, L.length - 1));
      var first = Math.max(0, Math.min(M.sel - 3, L.length - 7));
      for (var ci = first; ci < Math.min(L.length, first + 7); ci++) {
        var c = L[ci], cy = TOP + 136 + (ci - first) * 34, on2 = ci === M.sel;
        if (on2) { ctx.fillStyle = COL.red; ctx.fillRect(CW / 2 - 330, cy - 23, 660, 32); }
        ctx.font = 'bold 20px ' + FONT; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = COL.yellow;
        ctx.textAlign = 'center'; ctx.fillText('Beat ' + c.name + '’s Best of 3', CW / 2, cy);   // (just the name: their scores show once it's taken)
      }
      t('↑ ↓ choose   ·   → to take it   ·   ← back', TOP + PH - 22, 18);
    } else if (M.mode === 'over') {
      shade();
      var top0 = TOP + 50;
      if (M.forfeit) t(them.name + ' LEFT: YOU WIN BY FORFEIT', top0, 36);
      else t(M.winner === me ? 'YOU WIN THE MATCH!' : them.name + ' WINS THE MATCH', top0, 40, M.winner === me ? COL.yellow : COL.red);
      t(me.wins + ' – ' + them.wins, top0 + 40, 30);
      // (the user, 2026-12-20) your best game of the match is your score (the winner's last game with its victory lap)
      var lr = M.lapRes, mn = lr && lr.mine;
      if (mn) {
        t(mn.score ? 'Your best: ' + fmt(mn.score) + ' points  ·  game ' + mn.game + ', round ' + mn.round : 'No score this match', top0 + 82, 22);
        t(mn.counted ? (mn.rank <= 10 ? '#' + mn.rank + ' on the leaderboard!' : 'On the leaderboard at #' + mn.rank) : 'It didn’t count for the leaderboard', top0 + 110, 18, mn.counted ? null : COL.red);
        drawBoardList(scores.data && scores.data.all, CW / 2, top0 + 146, 5, mn.counted ? mn.name : '', mn.score);
      }
      var foot = [M.oppGone && !M.forfeit ? them.name + ' has gone' : '', M.fun ? 'Same connection: just for fun' : ''].filter(Boolean).join('   ·   ');
      if (foot) t(foot, TOP + PH - 52, 18, 'rgba(255, 229, 41, .8)');
      if (M.t > 1 && blink) t(M.forfeit || M.oppGone ? 'Press ← to leave' : 'Press ↑ for a rematch   ·   ← to leave', TOP + PH - 22, 22);
      if (M.newYoyo) {   // (a yoyo just won: ZIP's announcement, then the end screen)
        ctx.save(); ctx.globalAlpha = 0.92; ctx.fillStyle = COL.blue; ctx.fillRect(0, TOP, CW, PH); ctx.globalAlpha = 1;
        ctx.scale(CW / 1045, CW / 1045);
        if (!window.ZIP_YOYO.drawUnlock(M.newYoyo, M.t, ctx)) M.newYoyo = '';
        ctx.restore();
      }
    }
  }
  /* -- the high scores (the server's GET /scores: { all: top 10, today: top 5 }) -- */
  var scores = { data: null, err: false };
  function loadScores() {
    scores.err = false;
    fetch(SERVER.replace(/^ws/, 'http').replace(/\/ws$/, '/scores'), { cache: 'no-store' }).then(function (r) { return r.json(); })
      .then(function (j) { scores.data = j; }).catch(function () { scores.err = true; });
  }
  // The page's leaderboard box under the game (#b1v1-boards), laid out as ZIP's,
  // with a note on where its scores come from. Fetched as the page opens and every 30 seconds.
  var LB = { el: document.getElementById('b1v1-boards'), key: '', mine: null, scroll: 0, target: 0, maxScroll: 0, mv: null, thumb: null };
  function lbBox() {
    var c = LB.el; if (!c || !c.getContext) return;
    var LW = 1045, LH = 520, dpr = window.devicePixelRatio || 1, cw = c.clientWidth || LW;
    // at the screen's own resolution (sharp), not ZIP's chunky pixels
    var bw = Math.max(1, Math.round(cw * dpr)), bh = Math.max(1, Math.round(cw * LH / LW * dpr));
    var bf = lbBox.buf || (lbBox.buf = document.createElement('canvas')); bf.width = bw; bf.height = bh;
    var b = bf.getContext('2d');
    b.setTransform(bw / LW, 0, 0, bh / LH, 0, 0); b.imageSmoothingEnabled = true;
    b.fillStyle = COL.blue; b.fillRect(0, 0, LW, LH);
    function t(str, x, y, size, align, color) { b.font = 'bold ' + size + 'px ' + FONT; b.textAlign = align || 'left'; b.textBaseline = 'alphabetic'; b.fillStyle = color || COL.yellow; b.fillText(str, x, y); }
    t('LIVE LEADERBOARD', LW / 2, 74, 40, 'center');
    var d = scores.data, mine = LB.mine;
    function board(x, w, title, rows, n) {
      var marked = false;
      t(title, x + w / 2, 132, 22, 'center');
      for (var i = 0; i < n; i++) {
        var y = 176 + i * 28, r = rows[i];
        if (r && mine && !marked && r.name === mine.name && r.score === mine.score) { marked = true; b.fillStyle = COL.red; b.fillRect(x - 10, y - 21, w + 20, 27); }
        t((i + 1) + '.', x + 30, y, 20, 'right');
        t(r ? r.name : '—', x + 42, y, 20);
        // the points, then the round they reached
        if (r) { t(fmt(r.score), x + w - 92, y, 20, 'right'); t('Round ' + r.round, x + w, y, 17, 'right'); }
      }
    }
    board(70, 410, 'ALL-TIME TOP 10', (d && d.all) || [], 10);
    // the recent matches (the last 20, newest first): the winner above, the loser below, each with the games they won.
    // The list scrolls inside its own window (MV), with a thin yellow scroll bar beside it (see the wheel and drag
    // handling under this function)
    (function (x, w) {
      var ms = (d && (d.recent || d.today)) || [], MV = LB.mv = { x: x, y: 150, w: w, h: LH - 210, row: 48 };
      t('RECENT MATCHES', x + w / 2, 132, 22, 'center');
      if (d && !ms.length) t('No matches yet', x + w / 2, 186, 19, 'center');
      var total = ms.length * MV.row + 6, max = Math.max(0, total - MV.h);
      LB.maxScroll = max; LB.scroll = Math.max(0, Math.min(LB.scroll, max)); LB.target = Math.max(0, Math.min(LB.target, max));
      b.save(); b.beginPath(); b.rect(x - 12, MV.y, w + 12, MV.h); b.clip();
      for (var i = 0; i < ms.length; i++) {
        var m = ms[i], y = MV.y + 26 + i * MV.row - LB.scroll;
        if (y < MV.y - MV.row || y > MV.y + MV.h + MV.row) continue;
        t(String(m.ww), x + 34, y, 20, 'right'); t(m.w, x + 48, y, 20);
        t(String(m.lw), x + 34, y + 22, 17, 'right', 'rgba(255, 229, 41, .62)'); t(m.l + (m.f ? '  (forfeit)' : ''), x + 48, y + 22, 17, 'left', 'rgba(255, 229, 41, .62)');
        if (i < ms.length - 1) { b.fillStyle = 'rgba(242, 32, 15, .55)'; b.fillRect(x, y + 32, w - 16, 1.5); }
      }
      b.restore();
      // the scroll bar: a faint yellow track, the yellow thumb on it (only when there's more than fits)
      if (max > 0) {
        var tx = x + w - 4, th = Math.max(15, MV.h * MV.h / total / 2), ty = MV.y + (MV.h - th) * LB.scroll / max;
        b.fillStyle = 'rgba(255, 229, 41, .22)'; b.fillRect(tx, MV.y, 4, MV.h);
        b.fillStyle = COL.yellow; b.fillRect(tx, ty, 4, th);
        LB.thumb = { y: ty, h: th, track: MV.h - th };
      } else LB.thumb = null;
    })(LW - 70 - 410, 410);
    if (!d) t(scores.err ? 'Leaderboard offline' : 'Loading…', LW / 2, 400, 18, 'center');
    // where the scores come from
    t('Scores come from your best round.', LW / 2, LH - 28, 19, 'center');
    var W2 = Math.round(cw * dpr), H2 = Math.round(cw * LH / LW * dpr);
    if (c.width !== W2 || c.height !== H2) { c.width = W2; c.height = H2; }
    var o = c.getContext('2d'); o.imageSmoothingEnabled = false; o.drawImage(bf, 0, 0, bw, bh, 0, 0, W2, H2);
  }
  if (LB.el) {
    // scrolling today's matches: the mouse wheel over the list, or dragging the scroll bar's thumb (or the list
    // itself, on a touch screen)
    var lbPt = function (e) { var r = LB.el.getBoundingClientRect(), k = 1045 / r.width; return { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k, k: k }; };
    var inList = function (p) { var m = LB.mv; return m && p.x >= m.x - 12 && p.x <= m.x + m.w + 4 && p.y >= m.y && p.y <= m.y + m.h; };
    // (dragging moves it straight there; the wheel sets where it's heading, and it glides there a little each frame)
    var scrollTo = function (v) { LB.scroll = LB.target = Math.max(0, Math.min(LB.maxScroll, v)); };
    LB.el.addEventListener('wheel', function (e) {
      var p = lbPt(e);
      if (!inList(p) || !LB.maxScroll) return;
      e.preventDefault();
      // about half the browser's usual step, eased in over several frames
      LB.target = Math.max(0, Math.min(LB.maxScroll, LB.target + (e.deltaMode === 1 ? e.deltaY * 40 : e.deltaY) * p.k * 0.45));
    }, { passive: false });
    var drag = null;
    LB.el.addEventListener('pointerdown', function (e) {
      var p = lbPt(e), m = LB.mv;
      if (!inList(p) || !LB.maxScroll) return;
      var onBar = p.x >= m.x + m.w - 14;
      // on the bar: the thumb follows the pointer (a click on the track jumps there); on the list: it drags
      if (onBar && LB.thumb && (p.y < LB.thumb.y || p.y > LB.thumb.y + LB.thumb.h)) scrollTo((p.y - m.y - LB.thumb.h / 2) / LB.thumb.track * LB.maxScroll);
      drag = { bar: onBar, y: p.y, s: LB.scroll };
      LB.el.setPointerCapture(e.pointerId); e.preventDefault();
    });
    LB.el.addEventListener('pointermove', function (e) {
      var p = lbPt(e);
      LB.el.style.cursor = drag ? 'grabbing' : inList(p) && LB.maxScroll ? (p.x >= LB.mv.x + LB.mv.w - 14 ? 'pointer' : 'grab') : '';
      if (!drag) return;
      if (drag.bar) scrollTo(drag.s + (p.y - drag.y) / (LB.thumb ? LB.thumb.track : 1) * LB.maxScroll);
      else scrollTo(drag.s - (p.y - drag.y));
    });
    var endDrag = function () { drag = null; };
    LB.el.addEventListener('pointerup', endDrag); LB.el.addEventListener('pointercancel', endDrag);
    LB.el.style.touchAction = 'pan-x';
    loadScores(); LIFE.every(function () { if (!document.hidden) loadScores(); }, 30000);
    (function lbLoop() {
      // the glide: a fifth of the way to where it's heading each frame
      if (Math.abs(LB.target - LB.scroll) > 0.3) LB.scroll += (LB.target - LB.scroll) * 0.2; else LB.scroll = LB.target;
      var key = Math.floor(Date.now() / 450) % 2 + ':' + LB.el.clientWidth + ':' + (window.devicePixelRatio || 1) + ':' + JSON.stringify(scores.data) + ':' + scores.err + ':' + JSON.stringify(LB.mine) + ':' + LB.scroll.toFixed(1);
      if (key !== LB.key) { LB.key = key; lbBox(); }
      LIFE.frame(lbLoop);
    })();
  }
  // a list of scores in a column centred on cx, as ZIP's boards: place, name, points; the new one on a red bar
  function drawBoardList(list, cx, y, n, myN, myS) {
    list = list || [];
    ctx.font = 'bold 18px ' + FONT; ctx.textBaseline = 'alphabetic';
    var marked = false;
    for (var i = 0; i < n; i++) {
      var s = list[i], yy = y + i * 25, mine = s && !marked && myN && s.name === myN && s.score === myS;
      if (mine) { marked = true; ctx.fillStyle = COL.red; ctx.fillRect(cx - 150, yy - 19, 345, 25); }
      ctx.fillStyle = COL.yellow;
      ctx.textAlign = 'right'; ctx.fillText((i + 1) + '.', cx - 112, yy);
      ctx.textAlign = 'left'; ctx.fillText(s ? s.name : '—', cx - 102, yy);
      if (s) { ctx.textAlign = 'right'; ctx.fillText(fmt(s.score), cx + 110, yy); ctx.font = 'bold 15px ' + FONT; ctx.fillText('Round ' + s.round, cx + 186, yy); ctx.font = 'bold 18px ' + FONT; }
    }
  }
  // page's column on the title screen (the page's css: .b1v1-big, body.b1v1-on)
  // That's the player's choice (remembered): the corner button turns it off and on on any screen (Esc or a click off it turns it off); clicked on, the menus go full-window too. Only on the
  // site's page (the practice page doesn't have the css).
  var wrap = cv.parentNode, bigNow = null, sitePage = !!document.querySelector('.b1v1-m'), bigMenus = false;   // (bigMenus: the button was clicked on this visit, so the menus go full-window too)
  var bigPref = (function () { try { return localStorage.getItem('b1v1Big') !== '0'; } catch (e) { return true; } })();
  function setBigPref(v) { bigPref = v; bigMenus = v; try { localStorage.setItem('b1v1Big', v ? '1' : '0'); } catch (e) {} }
  function setBig() {
    var on = sitePage && bigPref && (bigMenus || (M.mode !== 'title' && M.mode !== 'name' && M.mode !== 'chals'));
    // (the arcade: only on its own tab, and not just waiting in the lobby, so the page stays to hand)
    if (window.ARCADE && (window.ARCADE.tab !== 'buddha' || M.mode === 'lobby' || M.mode === 'connecting' || M.mode === 'gone')) on = false;
    if (on === bigNow) return;
    bigNow = on; wrap.classList.toggle('b1v1-big', on); document.body.classList.toggle('b1v1-on', on);
    // as big as it really is (or the window allows), not stretched
    wrap.style.width = on ? 'min(' + CW + 'px, 96vw, calc(94vh * ' + (CW / CH).toFixed(3) + '))' : '';
  }
  // the corner button: four corner marks, bright while full-window play is on
  // (the arcade: ZIP's PRESS F button, its corners and its words, in the same bottom-right corner; F does it too)
  var SIZE_BTN = { w: 34, h: 26 };
  // ZIP's PRESS F, in ZIP's game units: 92 x 54 drawn at 0.85 from its bottom-left corner, 22 in from the right, 12 up
  var PF = { k: 0.85, w: 92, h: 54, bottom: 640 - 12 }; PF.x = 1045 - 22 - Math.round(PF.w * PF.k);
  function sizeBtn() {
    if (window.ARCADE) { var f = CW / 1045; return { x: PF.x * f, y: CH - (640 - PF.bottom + PF.h * PF.k) * f, w: PF.w * PF.k * f, h: PF.h * PF.k * f }; }
    return { x: CW - SIZE_BTN.w - 8, y: CH - SIZE_BTN.h - 8, w: SIZE_BTN.w, h: SIZE_BTN.h };
  }
  function drawSizeBtn() {
    if (!sitePage) return;
    if (window.ARCADE) {
      // ZIP's PRESS F exactly: drawn in ZIP's game units (its 1045 x 640 box) a game pixel at a time, then laid on this
      // canvas at the same size and corner (this one's narrower: f to a game unit)
      var f = CW / 1045, x0 = PF.x - 6, y0 = PF.bottom - PF.h * PF.k - 6, wz = PF.w * PF.k + 12, hz = PF.h * PF.k + 12;
      var off = drawSizeBtn.off || (drawSizeBtn.off = document.createElement('canvas'));
      off.width = Math.ceil(wz / PIX); off.height = Math.ceil(hz / PIX);
      var o = off.getContext('2d'); o.clearRect(0, 0, off.width, off.height);
      o.save(); o.scale(1 / PIX, 1 / PIX); o.translate(-x0, -y0); o.translate(PF.x, PF.bottom); o.scale(PF.k, PF.k); o.translate(0, -PF.h);
      var a = bigNow ? 13 : 18, w = PF.w, h = PF.h;
      o.strokeStyle = COL.yellow; o.lineWidth = 4; o.lineCap = 'round'; o.lineJoin = 'round'; o.beginPath();
      [[0, 0, 1, 1], [w, 0, -1, 1], [0, h, 1, -1], [w, h, -1, -1]].forEach(function (q) {
        var cx = q[0], cy = q[1], dx = q[2], dy = q[3];
        if (!bigNow) { o.moveTo(cx + dx * a, cy); o.lineTo(cx, cy); o.lineTo(cx, cy + dy * a); }
        else { var ix = cx + dx * a, iy = cy + dy * a; o.moveTo(cx, iy); o.lineTo(ix, iy); o.lineTo(ix, cy); }
      });
      o.stroke();
      o.font = 'bold 18px ' + FONT; o.textAlign = 'center'; o.textBaseline = 'alphabetic'; o.fillStyle = COL.yellow; o.fillText('PRESS F', w / 2, h / 2 + 7);
      o.restore();
      ctx.imageSmoothingEnabled = false; ctx.drawImage(off, 0, 0, off.width, off.height, x0 * f, CH - (640 - y0) * f, wz * f, hz * f); ctx.imageSmoothingEnabled = true;
      return;
    }
    var b = sizeBtn(), c = 9;
    ctx.globalAlpha = bigNow ? 1 : 0.55; ctx.strokeStyle = COL.yellow; ctx.lineWidth = 3; ctx.lineCap = 'square';
    ctx.beginPath();
    ctx.moveTo(b.x, b.y + c); ctx.lineTo(b.x, b.y); ctx.lineTo(b.x + c, b.y);
    ctx.moveTo(b.x + b.w - c, b.y); ctx.lineTo(b.x + b.w, b.y); ctx.lineTo(b.x + b.w, b.y + c);
    ctx.moveTo(b.x + b.w, b.y + b.h - c); ctx.lineTo(b.x + b.w, b.y + b.h); ctx.lineTo(b.x + b.w - c, b.y + b.h);
    ctx.moveTo(b.x + c, b.y + b.h); ctx.lineTo(b.x, b.y + b.h); ctx.lineTo(b.x, b.y + b.h - c);
    ctx.stroke(); ctx.globalAlpha = 1;
  }
  function overSizeBtn(e) {
    if (!sitePage) return false;
    var r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * CW / r.width, y = (e.clientY - r.top) * CH / r.height, b = sizeBtn();
    return x >= b.x - 6 && x <= b.x + b.w + 6 && y >= b.y - 6 && y <= b.y + b.h + 6;
  }
  cv.addEventListener('click', function (e) {
    if (overSizeBtn(e)) { setBigPref(!bigNow); bigNow = null; return; }
    if (findBtn && (M.mode === 'title' || M.mode === 'lobby') && !news()) {   // (the arcade's Find a match / Waiting... cancel)
      var r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * CW / r.width, y = (e.clientY - r.top) * CH / r.height;
      if (x >= findBtn.x && x <= findBtn.x + findBtn.w && y >= findBtn.y && y <= findBtn.y + findBtn.h) {
        if (M.mode === 'lobby') gone('');
        else { M.after = { how: 'live' }; M.mode = 'name'; M.t = 0; M.nameBuf = savedName(); M.nameErr = 0; }
      }
    }
  });   // (works on every screen, menus included)
  // a click on the see-through blue around the full-window game (anywhere off the game box) turns it off, as Esc does
  LIFE.on(document, 'click', function (e) { if (bigNow && !wrap.contains(e.target)) { e.preventDefault(); setBigPref(false); bigNow = null; } }, true);
  cv.addEventListener('mousemove', function (e) {
    var over = overSizeBtn(e);
    cv.style.cursor = over ? 'pointer' : '';
    cv.title = over ? (bigNow ? 'Full-window play is on: click to play in the page' : 'Full-window play is off: click to turn it on') : '';
  });
  function render() {
    setBig();
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = true;
    ctx.fillStyle = COL.blue; ctx.fillRect(0, 0, CW, CH);   // the whole box each time (nothing left over from the screen before)
    strip();
    ctx.imageSmoothingEnabled = false;
    // (a challenge: this player's board alone, in the middle, and wider than a half: the closing rings round the
    // discs at the sides of the path have room, instead of being cut off)
    if (M.solo && M.mode !== 'title' && M.mode !== 'name') {
      var ex = BR.ring + 24, sx = Math.max(0, CROP.x - ex), sw = Math.min(W, CROP.x + CROP.w + ex) - sx, dw = sw * SC;
      drawBoard(me);
      ctx.drawImage(me.buf, sx / PIX, CROP.y / PIX, sw / PIX, CROP.h / PIX, (CW - dw) / 2, TOP, dw, PH);
    } else [[me, 0], [them, PW + GAP]].forEach(function (s) {
      drawBoard(s[0]);
      ctx.drawImage(s[0].buf, CROP.x / PIX, CROP.y / PIX, CROP.w / PIX, CROP.h / PIX, s[1], TOP, PW, PH);
    });
    ctx.imageSmoothingEnabled = true;
    overlay();
    drawSizeBtn();
  }

  /* ---------- keys and the loop ---------- */
  var MAP = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Left: 'left', Right: 'right', Up: 'up', Down: 'down' };
  // the username, typed before going online (remembered for next time): letters, numbers, spaces and . _ ! ? -
  var NAME_MAX = 12, NAME_CH = /^[A-Za-z0-9 ._!?-]$/;
  function savedName() { try { return (localStorage.getItem('b1v1Name') || localStorage.getItem('zipName') || '').slice(0, NAME_MAX); } catch (e) { return ''; } }
  function nameKey(e) {
    if ((e.key === 'ArrowUp' || e.key === 'Up') && (e.repeat || M.t < 0.3)) return true;   // (not the ↑ still held from the title)
    if (e.key === 'Enter') return true;   // (the user: ↑ only, as everywhere else in the game)
    if (e.key === 'ArrowUp' || e.key === 'Up') {
      var n = M.nameBuf.replace(/\s+/g, ' ').trim();
      if (!n) { M.nameErr = 1; return; }
      myName = n; try { localStorage.setItem('b1v1Name', n); localStorage.setItem('zipName', n); } catch (x) {}   // (one username for ZIP, Buddha 1v1 and the chat)
      goOnline(M.after && M.after.how, M.after && M.after.id);
    } else if (e.key === 'Escape' || e.key === 'ArrowLeft') { M.mode = 'title'; M.t = 0; }   // (left: back, as in every menu here)
    else if (e.key === 'Backspace') M.nameBuf = M.nameBuf.slice(0, -1);
    else if (e.key.length === 1 && NAME_CH.test(e.key) && M.nameBuf.length < NAME_MAX) { M.nameBuf += e.key; M.nameErr = 0; }
    else return false;
    return true;
  }
  LIFE.on(window, 'keydown', function (e) {
    if (window.ARCADE && window.ARCADE.tab !== 'buddha') return;   // (another arcade tab has the keys)
    if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;   // (typing in the arcade's chat)
    if (M.mode === 'name') { if (nameKey(e)) e.preventDefault(); return; }
    if (e.key === 'Escape' && bigNow) { setBigPref(false); bigNow = null; return; }
    // (the arcade: F, as in ZIP, turns the big screen on and off)
    if (window.ARCADE && (e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); setBigPref(!bigNow); bigNow = null; return; }
    var k = MAP[e.key];   // (arrows only: no Enter in the menus, the user)
    if (!k) return;
    e.preventDefault();
    if (e.repeat) return;
    if (M.mode === 'between' && M.solo === 'practice') { if (M.t > 0.3) { if (k === 'up') practice(); else if (k === 'left') gone(''); } return; }
    if (M.mode === 'play' || (M.mode === 'lap' && M.lapper === me)) { me.press(k); return; }
    if (M.mode === 'play') { me.press(k); return; }
    // the title: up to play someone now, down to post a challenge, right to see the ones waiting (each asks for the
    // username first)
    var askName = function (how, id) { M.after = { how: how, id: id }; M.mode = 'name'; M.t = 0; M.nameBuf = savedName(); M.nameErr = 0; };
    if (M.mode === 'title' && news()) { seeNews(); return; }   // (a Best of 3 result showing: any arrow puts it away)
    if (M.mode === 'title' && k === 'left') { practice(); return; }   // (practice: no username needed, nothing is sent)
    if (M.mode === 'title') { if (k === 'up') askName('live'); else if (k === 'down') askName('post'); else if (k === 'right') { M.mode = 'chals'; M.t = 0; M.sel = 0; askLobby(); } return; }
    if (M.mode === 'chals') {
      var L = lobby.list || [];
      if (k === 'left') { M.mode = 'title'; M.t = 0; }
      else if (k === 'up') M.sel = Math.max(0, (M.sel || 0) - 1);
      else if (k === 'down') M.sel = Math.min(L.length - 1, (M.sel || 0) + 1);
      else if (k === 'right' && L[M.sel || 0]) askName('take', L[M.sel || 0].id);
      return;
    }
    if (M.mode === 'over' && M.solo && M.t > 1) { if (k === 'left') gone(''); else if (k === 'up' && M.solo === 'practice') practice(); return; }
    if (M.mode === 'lobby' && k === 'down') { leave(); goOnline('post'); return; }   // (no one online: leave a Best of 3 instead)
    if (M.mode === 'connecting' || M.mode === 'lobby' || M.mode === 'again') { if (k === 'left') gone(''); return; }
    if (M.mode === 'gone') { M.mode = 'title'; M.t = 0; return; }
    if (M.mode === 'over' && M.t > 1) {
      if (k === 'left') { if (M.online) gone(''); else { M.mode = 'title'; M.t = 0; } }
      else if (k === 'up') { if (M.forfeit || M.oppGone) return; if (M.online) { send({ t: 'again' }); M.mode = 'again'; M.t = 0; } else newMatch(); }   // (no rematch: they've gone)
    }
  });
  var STEP = 1 / 240, acc = 0, last = 0;
  function frame(ts) {
    var dt = last ? Math.min(0.1, (ts - last) / 1000) : 0; last = ts;
    acc += dt;
    while (acc >= STEP) { update(STEP); acc -= STEP; }
    render();
    LIFE.frame(frame);
  }
  me.reset(1); them.reset(1);
  LIFE.frame(frame);
  // for testing
  window.B1V1 = { M: M, me: me, them: them, update: update, newMatch: newMatch, goOnline: goOnline, net: arcNet, busy: busy, leaveRule: leaveRule, leftTab: leftTab, leave: function () { if (M.viaArc) gone(''); } };
})();
