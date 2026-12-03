/* ZIP: a 60-second yoyo shooting game for the Dr. Q Bellcurve site.
   The character picture never moves; only his yoyo does. Aim with the left and right arrows,
   zip the yoyo out with the up arrow, pull it back early with the down arrow.
   Everything is drawn into a half-resolution buffer and scaled up without smoothing, for a
   slightly pixelated look. */
(function () {
'use strict';

/* ---------- layout and tuning ---------- */
var W = 1045, H = 640;          // the blue panel's inside, below the menu bars
var PIX = 2 / 1.2;              // size of one game pixel, in page pixels (bigger = chunkier)
var COL = { blue: 'rgb(0, 10, 168)', yellow: 'rgb(255, 229, 41)', string: 'rgb(228, 228, 222)' };
var FONT = 'Georgia, serif';
// The character cut-out (drawn at 239 x 320, 4/15 of the original picture) stands at the bottom, in the middle.
var PIC = { x: 402, y: 320, s: 4 / 15, w: 896, h: 1200 };
function ip(x, y) { return { x: PIC.x + x * PIC.s, y: PIC.y + y * PIC.s }; } // original picture pixel -> game
// Where zip-yoyo.png was cut out of the picture, so the yoyo sits exactly where it was.
var SPRITE = { x: 484, y: 704, w: 178, h: 194 };
var REST = ip(SPRITE.x + SPRITE.w / 2, SPRITE.y + SPRITE.h / 2);
var KNOT = ip(240, 641); // the string's knot on his thumb
// The mounted string, traced from the original picture.
var REST_STRINGS = [
  [[240, 641], [275, 652], [725, 598], [786, 593]],
  [[785, 618], [778, 650], [770, 672], [652, 778]],
  [[240, 641], [262, 656], [234, 690], [230, 808], [240, 816], [532, 841]]
].map(function (line) { return line.map(function (p) { return ip(p[0], p[1]); }); });

// REACH is the string length: long enough to touch the far (left) edge from his hand. Nearer edges stop it
// sooner, so fully extended it reaches the edge on both sides and the top.
var YO_R = 21, OUT_SPEED = 1500, BACK_SPEED = 1900;
var REACH = Math.max(REST.x - YO_R, W - YO_R - REST.x);
var AIM_MAX = 78, AIM_SPEED = 115; // degrees from straight up, degrees per second
var STEER_SPEED = 110;             // how fast the side arrows swing the string around his hand mid-flight, degrees per second
var SWEEP_MAX = 95;                // how far the string can swing from straight up, degrees (just past level)
var SWEEP_HOLD = 1.2;              // longest it can hang at full length sweeping before it comes back, seconds
var ROUND = 60;
var PRIM = { pts: 100, size: 74, r: 27, frames: 48, cols: 8, fw: 134, fh: 136, fps: 25 };
var JENS = { pts: 3000, w: 54, h: 72, r: 29, chance: 0.12 };
var BEST_KEY = 'zipShotBest';
// The public leaderboard (a Cloudflare Worker, see zip-leaderboard/worker.js). Empty = no leaderboard.
var LB_URL = 'https://zip-leaderboard.tyler-vno.workers.dev/scores';
var NAME_KEY = 'zipName', NAME_MAX = 12, NAME_OK = /^[A-Za-z0-9 ._!?-]$/;
var NAME_CYCLE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 ';

/* ---------- phones ---------- */
// ZIP needs arrow keys, so on the phone layout (js/mobile.js marks the page html.m) the game doesn't start:
// the game box shows where to play it, the live leaderboards (all-time on top) and the character instead.
if (document.documentElement.classList.contains('m')) { phoneBoards(); return; }
function phoneBoards() {
  var box = document.getElementById('zip-game');
  box = box && box.parentNode;
  if (!box) return;
  box.innerHTML =
    '<div class="zipm" data-m-flow>' +
      // the text sits on a CRT: glow, scanlines and a flicker (css). (No pixel filter: iPhone Safari drew the
      // filtered text blank.)
      '<div class="zipm-crt" style="filter: none">' +
      '<p class="zipm-visit">Visit the Dr. Q Bellcurve site on your desktop to play ' +
        '<img class="zipm-logo" src="assets/zipindex.png" alt="ZIP"></p>' +
      '<h3>ALL-TIME TOP 10 LEADERBOARD</h3><ol class="zipm-list" data-n="10" data-board="all"></ol>' +
      '<h3>TODAY\'S TOP 5 LEADERBOARD</h3><ol class="zipm-list" data-n="5" data-board="today"></ol>' +
      '<p class="zipm-note"></p>' +
      '</div>' +
      '<img class="zipm-char" src="assets/zip-character-cutout.png" alt="">' +
      '<canvas class="zipm-txt" aria-hidden="true"></canvas>' +
      '<canvas class="zipm-fx"></canvas>' +
    '</div>';
  var note = box.querySelector('.zipm-note');
  var crt = phoneCrt(box.querySelector('.zipm'));
  phoneYoyo(box.querySelector('.zipm'));
  function fill(data) {
    [].forEach.call(box.querySelectorAll('.zipm-list'), function (ol) {
      var rows = (data && data[ol.getAttribute('data-board')]) || [], n = +ol.getAttribute('data-n');
      ol.innerHTML = '';
      for (var i = 0; i < n; i++) {
        var li = document.createElement('li'), r = rows[i];
        var a = document.createElement('span'), b = document.createElement('span'), c = document.createElement('span');
        a.className = 'zipm-rank'; b.className = 'zipm-name'; c.className = 'zipm-score';
        a.textContent = (i + 1) + '.';
        b.textContent = r ? r.name : '—';
        c.textContent = r ? String(r.score).replace(/\B(?=(\d{3})+(?!\d))/g, ',') : '';
        li.appendChild(a); li.appendChild(b); li.appendChild(c);
        ol.appendChild(li);
      }
    });
    if (crt) crt();                                           // redraw the CRT text
  }
  function load() {
    if (!window.fetch) { note.textContent = 'Leaderboard offline'; return; }
    fetch(LB_URL, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      if (j && j.all) { fill(j); note.textContent = ''; } else throw 0;
    }).catch(function () { note.textContent = 'Leaderboard offline'; });
  }
  fill(null);
  load();
  setInterval(load, 60000);   // keep it live while the page is open
}
// Slightly pixelated CRT text, drawn the way the game draws: every word (and the ZIP logo) is painted at its
// place into a low-resolution buffer, with the phosphor glow and colour fringe, then blown up onto the panel
// without smoothing. The real text stays underneath, made invisible only once the drawing has worked, so if
// anything goes wrong the ordinary text shows instead.
function phoneCrt(panel) {
  var area = panel.querySelector('.zipm-crt'), cv = panel.querySelector('.zipm-txt');
  var out = cv.getContext && cv.getContext('2d');
  if (!out) return function () {};
  var buf = document.createElement('canvas'), g = buf.getContext('2d');
  var pending = false;
  function draw() {
    pending = false;
    try {
      var pr = panel.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
      var B = (dpr >= 2 ? 3 : 2) / dpr;                    // one "pixel" = about 3 real screen pixels
      var W = Math.ceil(pr.width), H = Math.ceil(pr.height);
      buf.width = Math.ceil(W / B); buf.height = Math.ceil(H / B);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      g.setTransform(1 / B, 0, 0, 1 / B, 0, 0);
      g.clearRect(0, 0, W, H);
      g.textBaseline = 'alphabetic';
      var ink = getComputedStyle(panel).color;              // the real text is see-through once drawn
      var walker = document.createTreeWalker(area, NodeFilter.SHOW_TEXT, null, false), node, range = document.createRange();
      while ((node = walker.nextNode())) {
        var el = node.parentNode, cs = getComputedStyle(el), txt = node.nodeValue, m, re = /\S+/g;
        g.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
        var clip = cs.overflow === 'hidden' ? el.getBoundingClientRect() : null;
        while ((m = re.exec(txt))) {
          range.setStart(node, m.index); range.setEnd(node, m.index + m[0].length);
          var r = range.getClientRects()[0];
          if (!r || !r.width) continue;
          var mt = g.measureText(m[0]), asc = mt.fontBoundingBoxAscent, desc = mt.fontBoundingBoxDescent;
          var x = r.left - pr.left, y = (asc ? r.top + (r.height - asc - desc) / 2 + asc : r.top + r.height * 0.78) - pr.top;
          g.save();
          if (clip) { g.beginPath(); g.rect(clip.left - pr.left, clip.top - pr.top, clip.width, clip.height); g.clip(); }
          g.fillStyle = 'rgba(255, 40, 20, .38)'; g.fillText(m[0], x - 1, y);       // colour fringe
          g.fillStyle = 'rgba(60, 170, 255, .32)'; g.fillText(m[0], x + 1, y);
          g.shadowColor = 'rgba(255, 229, 41, .6)'; g.shadowBlur = 6 / B;          // phosphor glow
          g.fillStyle = ink; g.fillText(m[0], x, y);
          g.restore();
        }
      }
      [].forEach.call(area.querySelectorAll('img'), function (im) {
        if (!im.complete || !im.naturalWidth) return;
        var r = im.getBoundingClientRect();
        g.drawImage(im, r.left - pr.left, r.top - pr.top, r.width, r.height);
      });
      out.setTransform(1, 0, 0, 1, 0, 0);
      out.imageSmoothingEnabled = false;
      out.clearRect(0, 0, cv.width, cv.height);
      out.drawImage(buf, 0, 0, buf.width, buf.height, 0, 0, buf.width * B * dpr, buf.height * B * dpr);
      area.classList.add('zipm-drawn');
    } catch (e) {
      area.classList.remove('zipm-drawn');                 // fall back to the plain text
    }
  }
  function later() { if (!pending) { pending = true; window.requestAnimationFrame(draw); } }
  window.addEventListener('resize', later);
  window.addEventListener('load', later);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(later);
  [].forEach.call(area.querySelectorAll('img'), function (im) { im.addEventListener('load', later); });
  later();
  return later;
}
// The phone panel's character holds his yoyo on its mounted string, as in the game. Every few seconds he zips
// it up in an arc to the ZIP logo at the top of the panel and it whips back to his hand. Drawn on a canvas laid
// over the whole panel; the character picture itself is the <img>.
function phoneYoyo(panel) {
  var cv = panel.querySelector('.zipm-fx'), who = panel.querySelector('.zipm-char'), logo = panel.querySelector('.zipm-logo');
  var ctx = cv.getContext && cv.getContext('2d');
  if (!ctx) return;
  var yoyo = new Image(); yoyo.src = 'assets/zip-yoyo.png';
  // in the original picture's pixels (896 x 1200), like the game's own numbers
  var REST0 = { x: SPRITE.x + SPRITE.w / 2, y: SPRITE.y + SPRITE.h / 2 }, KNOT0 = { x: 240, y: 641 };
  var STRINGS0 = [
    [[240, 641], [275, 652], [725, 598], [786, 593]],
    [[785, 618], [778, 650], [770, 672], [652, 778]],
    [[240, 641], [262, 656], [234, 690], [230, 808], [240, 816], [532, 841]]
  ];
  var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var shot = null, nextAt = performance.now() + 1500, geo = null;

  // where the character and the logo are on the panel right now
  function measure() {
    var pr = panel.getBoundingClientRect(), cr = who.getBoundingClientRect(), lr = logo.getBoundingClientRect();
    var dpr = window.devicePixelRatio || 1;
    if (cv.width !== Math.round(pr.width * dpr) || cv.height !== Math.round(pr.height * dpr)) {
      cv.width = Math.round(pr.width * dpr); cv.height = Math.round(pr.height * dpr);
    }
    var k = cr.width / 896;
    geo = { dpr: dpr, k: k, pt: function (x, y) { return { x: cr.left - pr.left + x * k, y: cr.top - pr.top + y * k }; },
      target: { x: lr.left - pr.left + lr.width / 2, y: lr.top - pr.top + lr.height / 2 } };
  }
  function bez(a, c, b, t) { var u = 1 - t; return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y }; }
  function draw(now) {
    if (!geo || !who.complete || !who.naturalWidth) return;
    var k = geo.k, rest = geo.pt(REST0.x, REST0.y), knot = geo.pt(KNOT0.x, KNOT0.y), pos = rest, spin = 0;
    ctx.setTransform(geo.dpr, 0, 0, geo.dpr, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.strokeStyle = 'rgb(228, 228, 222)'; ctx.lineWidth = Math.max(1, 7.5 * k); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (shot) {
      // out along a sideways arc to the logo, then straight back down the same way
      var t = (now - shot.t0) / 1000, OUT = 0.55, HOLD = 0.1, BACK = 0.45, f;
      if (t < OUT) f = 1 - Math.pow(1 - t / OUT, 2);
      else if (t < OUT + HOLD) f = 1;
      else if (t < OUT + HOLD + BACK) f = 1 - Math.pow((t - OUT - HOLD) / BACK, 2);
      else { shot = null; f = 0; }
      if (shot) {
        var tg = geo.target, dx = tg.x - rest.x, dy = tg.y - rest.y;
        var ctrl = { x: rest.x + dx / 2 + dy * 0.28, y: rest.y + dy / 2 - dx * 0.28 };
        pos = bez(rest, ctrl, tg, f); spin = Math.sin(now / 22) * 0.12;
      }
    }
    if (!shot) {
      STRINGS0.forEach(function (line) {
        ctx.beginPath();
        line.forEach(function (p, i) { var q = geo.pt(p[0], p[1]); if (i) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); });
        ctx.stroke();
      });
    } else {
      ctx.beginPath(); ctx.moveTo(knot.x, knot.y); ctx.lineTo(pos.x, pos.y); ctx.stroke();
    }
    if (yoyo.complete && yoyo.naturalWidth) {
      var w = SPRITE.w * k, h = SPRITE.h * k;
      ctx.save(); ctx.translate(pos.x, pos.y); ctx.rotate(spin); ctx.drawImage(yoyo, -w / 2, -h / 2, w, h); ctx.restore();
    }
  }
  function tick(now) {
    if (!still && !shot && now >= nextAt && !document.hidden) { measure(); shot = { t0: now }; nextAt = now + 1100 + 4000 + Math.random() * 3500; }
    draw(now);
    window.requestAnimationFrame(tick);
  }
  function redo() { measure(); draw(performance.now()); }
  window.addEventListener('resize', redo);
  window.addEventListener('load', redo);
  who.addEventListener('load', redo); yoyo.onload = redo;
  setTimeout(redo, 0);
  window.requestAnimationFrame(tick);
}

/* ---------- the Jens combo ---------- */
// Hitting Jens freezes the clock, clears the sky and makes him 50% bigger. A power bar rises and falls;
// stopping it on the red mark throws a string trick: the yoyo orbits both hands and lands on the string
// between them. Each wrap makes that Jens worth another 3,000.
var COMBO = {
  zoom: 1.5, grow: 0.53, shrink: 0.53, result: 1.4,
  barPeriod: 0.96, barTimeout: 4,         // seconds for the bar to go up and back down; seconds before it counts as no throw
  // how far below the top of the bar (as a share of it) still counts; quintuple is dead on the top
  quint: 0.015, quad: 0.0375, triple: 0.0825, double: 0.20,
  wrapTime: 0.8, landTime: 0.6             // seconds per loop round the hands; seconds for the drop over the right hand onto the string
};
var HAND_L = { x: 240, y: 641 }, HAND_R = { x: 783, y: 598 }; // knot thumb and pointing finger, in picture pixels
var TRICK_TIME = { 2: 2, 3: 3, 4: 4, 5: 10 };   // seconds added to the clock for double, triple, quadruple and quintuple
var TRICK_NAMES = { 2: 'DOUBLE OR NOTHING!', 3: 'TRIPLE OR NOTHING!', 4: 'QUADRUPLE OR NOTHING!', 5: 'QUINTUPLE OR NOTHING!' };
// the character grows and shrinks around the middle of his feet
var FEET = { x: PIC.x + PIC.w * PIC.s / 2, y: PIC.y + PIC.h * PIC.s };
function zoomPt(p, k) { return { x: FEET.x + (p.x - FEET.x) * k, y: FEET.y + (p.y - FEET.y) * k }; }
function lerpPt(a, b, k) { return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }; }
function ease(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }

/* ---------- sound effects (made on the fly with Web Audio, no files) ---------- */
var MUTE_KEY = 'zipMuted';
var SFX = (function () {
  var a = null, master = null, muted = false, noiseBuf = null;
  try { muted = window.localStorage.getItem(MUTE_KEY) === '1'; } catch (e) {}
  function ctx() {
    if (!a) {
      var A = window.AudioContext || window.webkitAudioContext;
      if (!A) return null;
      a = new A(); master = a.createGain(); master.gain.value = 0.22; master.connect(a.destination);
    }
    if (a.state === 'suspended') a.resume();
    return a;
  }
  // one beep: frequency (optionally sliding to o.to), length in seconds
  function tone(freq, dur, o) {
    o = o || {};
    var c = ctx(); if (!c || muted) return;
    var t0 = c.currentTime + (o.delay || 0), osc = c.createOscillator(), gn = c.createGain();
    osc.type = o.type || 'square';
    osc.frequency.setValueAtTime(freq, t0);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
    gn.gain.setValueAtTime(0.0001, t0);
    gn.gain.exponentialRampToValueAtTime(o.vol || 0.4, t0 + 0.01);
    gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gn); gn.connect(master); osc.start(t0); osc.stop(t0 + dur + 0.03);
  }
  // a whoosh: filtered noise sweeping from one pitch to another
  function whoosh(dur, from, to, vol, delay) {
    var c = ctx(); if (!c || muted) return;
    if (!noiseBuf) {
      noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    var t0 = c.currentTime + (delay || 0), src = c.createBufferSource(), f = c.createBiquadFilter(), gn = c.createGain();
    src.buffer = noiseBuf; f.type = 'bandpass'; f.Q.value = 2.5;
    f.frequency.setValueAtTime(from, t0); f.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    gn.gain.setValueAtTime(0.0001, t0); gn.gain.exponentialRampToValueAtTime(vol || 0.5, t0 + dur * 0.3);
    gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(gn); gn.connect(master); src.start(t0); src.stop(t0 + dur + 0.03);
  }
  function notes(list, step, o) { for (var i = 0; i < list.length; i++) tone(list[i], o.dur || 0.12, { type: o.type, vol: o.vol, delay: i * step }); }
  return {
    wake: ctx,
    isMuted: function () { return muted; },
    toggle: function () { muted = !muted; try { window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch (e) {} },
    start: function () { notes([440, 660, 880], 0.07, { type: 'square', vol: 0.25, dur: 0.1 }); },
    zip: function () { whoosh(0.28, 700, 3200, 0.6); tone(260, 0.18, { type: 'sawtooth', to: 900, vol: 0.12 }); },
    back: function () { whoosh(0.2, 2400, 600, 0.35); },
    pop: function (n) { // higher for each extra blob in the same zip
      var f = 620 * Math.pow(1.19, n - 1);
      tone(f, 0.09, { type: 'square', to: f * 1.6, vol: 0.3 }); whoosh(0.06, 3000, 1500, 0.25);
    },
    jens: function () { notes([523, 659, 784, 1047], 0.06, { type: 'triangle', vol: 0.45, dur: 0.14 }); },
    combo: function () { tone(180, 0.55, { type: 'sawtooth', to: 900, vol: 0.14 }); whoosh(0.5, 300, 2000, 0.25); },
    press: function () { tone(1300, 0.05, { type: 'square', vol: 0.3 }); },
    loop: function () { whoosh(0.3, 500, 2600, 0.45); },
    land: function () { tone(190, 0.14, { type: 'sine', to: 70, vol: 0.6 }); tone(900, 0.04, { type: 'square', vol: 0.15 }); },
    win: function (wraps) { // a bigger fanfare for a bigger trick
      var scale = [523, 659, 784, 1047, 1319, 1568], list = scale.slice(0, wraps + 1);
      notes(list, 0.09, { type: 'square', vol: 0.22, dur: 0.16 });
      tone(list[list.length - 1], 0.45, { type: 'triangle', vol: 0.35, delay: list.length * 0.09 });
    },
    nothing: function () { tone(330, 0.28, { type: 'sawtooth', to: 250, vol: 0.18 }); tone(250, 0.45, { type: 'sawtooth', to: 150, vol: 0.18, delay: 0.3 }); },
    tick: function () { tone(1000, 0.035, { type: 'square', vol: 0.12 }); },
    end: function () { tone(392, 0.2, { type: 'square', vol: 0.25 }); tone(330, 0.2, { type: 'square', vol: 0.25, delay: 0.22 }); tone(262, 0.5, { type: 'square', vol: 0.25, delay: 0.44 }); }
  };
})();

/* ---------- state ---------- */
var keys = { left: false, right: false, up: false, down: false };
var best = loadBest(), s;

function newState(mode) {
  s = {
    mode: mode, aim: 0, time: ROUND, t: 0, score: 0, hits: 0, shots: 0, hitShots: 0,
    yo: { x: REST.x, y: REST.y }, yoState: 'rest', dir: { x: 0, y: -1 }, dist: 0, shotHits: 0,
    trail: [], targets: [], parts: [], texts: [], banner: null, spawnT: 0.3, overT: 0,
    newBest: false, needRelease: false, zoom: 1, combo: null
  };
}

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function rand(a, b) { return a + Math.random() * (b - a); }
function fmt(n) { return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
function loadBest() { try { return parseInt(window.localStorage.getItem(BEST_KEY), 10) || 0; } catch (e) { return 0; } }
function saveBest(v) { try { window.localStorage.setItem(BEST_KEY, String(v)); } catch (e) {} }

/* ---------- public leaderboard ---------- */
// boards = { all: [{name, score}] top 10, today: [...] top 5 }, or null until loaded
var boards = null;
function lbRequest(method, body, done) {
  if (!LB_URL || !window.fetch) { done('offline'); return; }
  var finished = false, timer = setTimeout(function () { if (!finished) { finished = true; done('offline'); } }, 8000);
  var opt = { method: method, cache: 'no-store' };
  if (body) { opt.headers = { 'Content-Type': 'application/json' }; opt.body = JSON.stringify(body); }
  fetch(LB_URL, opt).then(function (r) {
    return r.json().then(function (j) { return { ok: r.ok, j: j }; });
  }).then(function (res) {
    if (finished) return; finished = true; clearTimeout(timer);
    if (res.ok && res.j && res.j.all) { boards = res.j; boardsBox(); done(null); } else done((res.j && res.j.error) || 'offline');
  }).catch(function () { if (!finished) { finished = true; clearTimeout(timer); done('offline'); } });
}
// A round's ticket: the leaderboard hands one out as each round starts, and only takes a score with an unused ticket
// from at least a round earlier (so a score can't simply be made up and sent without playing).
function fetchTicket(round) {
  if (!LB_URL || !window.fetch) return;
  fetch(LB_URL + '/ticket', { cache: 'no-store' }).then(function (r) { return r.json(); })
    .then(function (j) { if (j && j.ticket) round.ticket = j.ticket; }).catch(function () {});
}
// The page's leaderboard box under the game (#zip-boards-cv), drawn the way the game draws: yellow Georgia bold on
// the game's blue, into a low-resolution buffer that is blown up without smoothing (the CRT scanlines are css).
var lbMine = null;
function boardsBox(mine) {
  if (mine) lbMine = mine;
  var cv = document.getElementById('zip-boards-cv');
  if (!cv || !cv.getContext) return;
  var LW = 1045, LH = 470, dpr = window.devicePixelRatio || 1, cw = cv.clientWidth || LW;
  var bw = Math.ceil(LW / PIX), bh = Math.ceil(LH / PIX);
  var buf = boardsBox.buf || (boardsBox.buf = document.createElement('canvas')); buf.width = bw; buf.height = bh;
  var b = buf.getContext('2d');
  b.setTransform(1 / PIX, 0, 0, 1 / PIX, 0, 0); b.imageSmoothingEnabled = true;
  b.fillStyle = COL.blue; b.fillRect(0, 0, LW, LH);
  function t(str, x, y, size, align, color) { b.font = 'bold ' + size + 'px ' + FONT; b.textAlign = align || 'left'; b.textBaseline = 'alphabetic'; b.fillStyle = color || COL.yellow; b.fillText(str, x, y); }
  // the title blinks in step with the start screen's "Press ↑ to start"
  if (Math.floor(Date.now() / 450) % 2) t('LIVE LEADERBOARD', LW / 2, 74, 40, 'center');
  function board(x, w, title, rows, n) {
    var marked = false;
    t(title, x + w / 2, 132, 22, 'center');
    for (var i = 0; i < n; i++) {
      var y = 176 + i * 28, r = rows[i];
      if (r && lbMine && !marked && r.name === lbMine.name && r.score === lbMine.score) { marked = true; b.fillStyle = 'rgb(242, 32, 15)'; b.fillRect(x - 10, y - 21, w + 20, 27); }
      t((i + 1) + '.', x + 30, y, 20, 'right');
      t(r ? r.name : '—', x + 42, y, 20);
      if (r) t(fmt(r.score), x + w, y, 20, 'right');
    }
  }
  var rowsA = (boards && boards.all) || [], rowsT = (boards && boards.today) || [];
  board(110, 340, 'ALL-TIME TOP 10', rowsA, 10);
  board(LW - 110 - 340, 340, "TODAY'S TOP 5", rowsT, 5);
  if (!boards) t('Loading…', LW / 2, 440, 18, 'center');
  var W2 = Math.round(cw * dpr), H2 = Math.round(cw * LH / LW * dpr);
  if (cv.width !== W2 || cv.height !== H2) { cv.width = W2; cv.height = H2; }
  var o = cv.getContext('2d'); o.imageSmoothingEnabled = false; o.drawImage(buf, 0, 0, bw, bh, 0, 0, W2, H2);
}
// redraw whenever the blink flips or the box changes size, so it keeps the game's own pixel size and timing
(function lbLoop() {
  var cv = document.getElementById('zip-boards-cv');
  if (cv) {
    var key = Math.floor(Date.now() / 450) % 2 + ':' + cv.clientWidth + ':' + (window.devicePixelRatio || 1) + ':' + (boards ? JSON.stringify(boards) : '') + ':' + (lbMine ? lbMine.name + lbMine.score : '');
    if (key !== lbLoop.key) { lbLoop.key = key; boardsBox(); }
    window.requestAnimationFrame(lbLoop);
  }
})();
function loadName() { try { return (window.localStorage.getItem(NAME_KEY) || '').slice(0, NAME_MAX); } catch (e) { return ''; } }
function saveName(v) { try { window.localStorage.setItem(NAME_KEY, v); } catch (e) {} }
// does this score earn a place on either board?
function qualifies(score) {
  if (!boards || score <= 0 || !s.hits) return false;
  var a = boards.all, t = boards.today;
  return a.length < 10 || score > a[a.length - 1].score || t.length < 5 || score > t[t.length - 1].score;
}
// after a round: fetch fresh boards, then ask for a name if the score makes it
function checkLeaderboard() {
  if (!LB_URL) return;
  var me = s;
  me.lb = { phase: 'checking', name: '', cur: 0, err: '' };
  lbRequest('GET', null, function (err) {
    if (s !== me) return;
    if (err) { me.lb.phase = 'error'; return; }
    if (qualifies(me.score)) { var n = loadName(); me.lb.phase = 'enter'; me.lb.name = n; me.lb.cur = Math.min(n.length, NAME_MAX - 1); }
    else me.lb.phase = 'done';
  });
}
function submitName() {
  var lb = s.lb, name = lb.name.replace(/\s+/g, ' ').trim(), me = s;
  if (!name) { lb.err = 'Type a name first'; return; }
  lb.phase = 'sending'; lb.err = '';
  lbRequest('POST', { name: name, score: Math.round(me.score), hits: me.hits, shots: me.shots, ticket: me.ticket || '' }, function (err) {
    if (s !== me) return;
    if (err) { lb.phase = 'enter'; lb.err = err === 'offline' ? 'Could not reach the leaderboard, Enter to retry' : err; return; }
    saveName(name); lb.phase = 'done'; lb.mine = { name: name, score: Math.round(me.score) }; boardsBox(lb.mine);
    SFX.win(2);
  });
}
function lbBusy() { return s.lb && (s.lb.phase === 'checking' || s.lb.phase === 'enter' || s.lb.phase === 'sending'); }
// typing a name: letters type in, Backspace deletes, ↑ ↓ change the letter, ← → move, Enter saves, Esc skips
function nameKey(e) {
  var lb = s.lb, k = e.key, nm = lb.name;
  if (e.ctrlKey || e.metaKey || e.altKey) return false;
  if (k === 'Enter') { submitName(); return true; }
  if (k === 'Escape') { lb.phase = 'done'; return true; }
  if (k === 'Backspace') { if (lb.cur > 0) { lb.name = nm.slice(0, lb.cur - 1) + nm.slice(lb.cur); lb.cur--; } lb.err = ''; return true; }
  var arrow = MAP[k];
  if (arrow === 'left') { lb.cur = Math.max(0, lb.cur - 1); return true; }
  if (arrow === 'right') { if (lb.cur < nm.length && lb.cur < NAME_MAX - 1) lb.cur++; return true; }
  if (arrow === 'up' || arrow === 'down') {
    if (lb.cur >= nm.length) nm += arrow === 'up' ? NAME_CYCLE.charAt(NAME_CYCLE.length - 1) : NAME_CYCLE.charAt(1);
    var i = NAME_CYCLE.indexOf(nm.charAt(lb.cur).toUpperCase());
    var c = NAME_CYCLE.charAt((i + (arrow === 'up' ? 1 : -1) + NAME_CYCLE.length) % NAME_CYCLE.length);
    lb.name = nm.slice(0, lb.cur) + c + nm.slice(lb.cur + 1); lb.err = ''; SFX.tick(); return true;
  }
  if (k.length === 1 && NAME_OK.test(k)) {
    if (lb.cur < NAME_MAX) { lb.name = nm.slice(0, lb.cur) + k + nm.slice(lb.cur + 1); lb.cur = Math.min(lb.cur + 1, NAME_MAX - 1); }
    lb.err = ''; return true;
  }
  return false;
}

/* ---------- round flow ---------- */
function startRound() { newState('play'); s.needRelease = true; SFX.start(); fetchTicket(s); }
function endRound() {
  s.mode = 'over'; s.overT = 0; SFX.end();
  if (s.yoState === 'out') s.yoState = 'back';
  if (s.score > best) { best = s.score; s.newBest = true; saveBest(best); }
  checkLeaderboard();
}
function fire() {
  s.flyAng = s.aim;
  var a = s.flyAng * Math.PI / 180;
  s.dir = { x: Math.sin(a), y: -Math.cos(a) };
  s.yoState = 'out'; s.dist = 0; s.hold = 0; s.shotHits = 0; s.shots++;
  SFX.zip();
}
// how far the yoyo can go from his hand in a direction: the string's length, or less if a wall is closer
function reachAlong(d) {
  var m = REACH;
  if (d.x > 1e-6) m = Math.min(m, (W - YO_R - REST.x) / d.x);
  if (d.x < -1e-6) m = Math.min(m, (YO_R - REST.x) / d.x);
  if (d.y > 1e-6) m = Math.min(m, (H - YO_R - REST.y) / d.y);
  if (d.y < -1e-6) m = Math.min(m, (YO_R - REST.y) / d.y);
  return Math.max(0, m);
}
function recall() { if (s.yoState === 'out') s.yoState = 'back'; }

/* ---------- targets ---------- */
function progress() { return clamp(1 - s.time / ROUND, 0, 1); }
function spawn() {
  var p = progress(), side = Math.random() < 0.5 ? -1 : 1, t;
  var jensUp = s.targets.some(function (x) { return x.kind === 'jens'; });
  if (!jensUp && Math.random() < JENS.chance) {
    // Jens: rare, fast, weaving across the top of the sky
    t = { kind: 'jens', r: JENS.r, x: side < 0 ? -50 : W + 50, y0: rand(70, 250), vx: -side * rand(330, 430) * (1 + p * 0.3),
      vy: 0, amp: rand(30, 70), fr: rand(3, 5), ph: rand(0, 6) };
    t.y = t.y0;
  } else if (Math.random() < 0.3) {
    // primordial rising from below, beside him rather than through him
    var bx = rand(50, W - 50);
    if (bx > 390 && bx < 655) bx += bx < 522 ? -200 : 200;
    t = { kind: 'prim', r: PRIM.r, x: bx, y: H + 50, vx: rand(-25, 25), vy: -rand(75, 120) * (1 + p * 0.6), ph: rand(0, 6) };
  } else {
    // primordial drifting across
    t = { kind: 'prim', r: PRIM.r, x: side < 0 ? -50 : W + 50, y: rand(60, 380), vx: -side * rand(120, 230) * (1 + p * 0.5),
      vy: rand(-12, 12), ph: rand(0, 6) };
  }
  t.age = 0; t.frame0 = Math.floor(rand(0, PRIM.frames));
  s.targets.push(t);
}
function moveTarget(t, dt) {
  t.age += dt;
  t.x += t.vx * dt;
  if (t.kind === 'jens') t.y = t.y0 + Math.sin(t.age * t.fr + t.ph) * t.amp;
  else { t.y += t.vy * dt; t.y += Math.sin(t.age * 1.8 + t.ph) * 14 * dt; }
}
function offscreen(t) { return t.x < -140 || t.x > W + 140 || t.y < -110; }
function touches(t) {
  var ex = s.yo.x - t.x, ey = s.yo.y - t.y, rr = YO_R + t.r;
  return ex * ex + ey * ey < rr * rr;
}
function hit(t) {
  t.dead = true; s.shotHits++; s.hits++;
  // primordials in the same zip: 100, then 400, 800, 1,600 ... (the 2nd is x4, and each one after doubles)
  // Jens keeps his own multiplier
  var m = s.shotHits, mult = t.kind === 'jens' ? m : (m > 1 ? Math.pow(2, m) : 1);
  var pts = (t.kind === 'jens' ? JENS.pts : PRIM.pts) * mult;
  s.score += pts;
  floatText('+' + fmt(pts) + (mult > 1 ? '  ×' + mult : ''), t.x, t.y);
  if (m === 2) s.banner = { text: 'DOUBLE ZIP!', t: 0 };
  else if (m === 3) s.banner = { text: 'TRIPLE ZIP!', t: 0 };
  else if (m > 3) s.banner = { text: 'ZIP ×' + m + '!', t: 0 };
  burst(t);
  if (t.kind === 'jens') SFX.jens(); else SFX.pop(m);
  if (t.kind === 'jens' && !s.combo) startCombo();
}

/* ---------- Jens combo flow ---------- */
function startCombo() {
  // the rest of the sky vanishes (no points), the yoyo heads home
  for (var i = 0; i < s.targets.length; i++) {
    var o = s.targets[i];
    if (!o.dead) { o.dead = true; puff(o); }
  }
  s.banner = null;
  s.combo = { phase: 'grow', t: 0, from: { x: s.yo.x, y: s.yo.y }, level: 0, wraps: 0, turnsDone: 0 };
  s.yoState = 'combo';
  SFX.combo();
}
function judgeCombo() {
  var c = s.combo, err = 1 - c.level;   // the closer to the (red) top, the better the trick
  c.wraps = err <= COMBO.quint ? 5 : err <= COMBO.quad ? 4 : err <= COMBO.triple ? 3 : err <= COMBO.double ? 2 : 0;
  // the string already runs between his hands, so a trick of N strands takes N - 1 loops round both hands
  c.loops = c.wraps ? c.wraps - 1 : 0;
  c.phase = 'trick'; c.t = 0;
  SFX.press(); SFX.loop();
  c.orbit = COMBO.wrapTime * (c.loops ? c.loops + 0.375 : 1.3); // the loops, plus the last stretch up to the top right
  c.dur = c.orbit + COMBO.landTime;
}
function trickGeometry() {
  var k = COMBO.zoom, L = zoomPt(ip(HAND_L.x, HAND_L.y), k), R = zoomPt(ip(HAND_R.x, HAND_R.y), k);
  return { L: L, R: R, C: lerpPt(L, R, 0.5), S: zoomPt(REST, k), k: k };
}
// The trick's path at time t: orbit the hands, finish at the top right, then drop over the right hand into the middle.
// Returns the yoyo's position and how many full wraps are done.
function orbitAt(c, G, v) {
  var k = G.k, sweep, th, p;
  if (c.loops) {
    // around both hands: an ellipse along the line between them, starting under the string, up the right side, over the top
    var phi = Math.atan2(G.R.y - G.L.y, G.R.x - G.L.x), dx = G.R.x - G.L.x, dy = G.R.y - G.L.y, half = Math.sqrt(dx * dx + dy * dy) / 2;
    // sized so the yoyo passes about 76px (in the enlarged view) from each hand at its closest
    var ax = half + 51 * k, ay = 63 * k, cos = Math.cos(phi), sin = Math.sin(phi);
    sweep = Math.PI * 2 * c.loops + Math.PI * 0.75;    // ends at the upper right, above his right hand
    th = Math.PI / 2 - v * sweep;
    var lx = ax * Math.cos(th), ly = ay * Math.sin(th);
    p = { x: G.C.x + lx * cos - ly * sin, y: G.C.y + lx * sin + ly * cos };
  } else {
    // the miss: one loop around the right hand only, ending on top of it
    var r = 60 * k, a0 = Math.atan2(G.S.y - G.R.y, G.S.x - G.R.x), top = -Math.PI / 2;
    sweep = Math.PI * 2 + ((a0 - top) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    th = a0 - v * sweep;
    p = { x: G.R.x + r * Math.cos(th), y: G.R.y + r * Math.sin(th) };
  }
  return { p: p, turns: Math.floor(v * sweep / (Math.PI * 2) + 1e-6) };
}
function trickPos(c, t) {
  var G = trickGeometry(), k = G.k;
  if (t <= c.orbit) {
    var v = t / c.orbit, o = orbitAt(c, G, v), p = o.p;
    if (v < 0.1) p = lerpPt(G.S, p, ease(v / 0.1));    // ease off the mount into the orbit
    return { p: p, turns: c.loops ? Math.min(o.turns, c.loops) : 0 };
  }
  // the landing: from the top right, arc over the right hand and drop onto the string between the hands
  var e = ease((t - c.orbit) / COMBO.landTime), a = orbitAt(c, G, 1).p;
  var ctl = { x: G.R.x - (G.R.x - G.C.x) * 0.35, y: Math.min(a.y, G.R.y) - 55 * k };
  var q = 1 - e;
  return {
    p: { x: q * q * a.x + 2 * q * e * ctl.x + e * e * G.C.x, y: q * q * a.y + 2 * q * e * ctl.y + e * e * G.C.y },
    turns: c.loops, landing: true
  };
}
function finishTrick() {
  var c = s.combo;
  if (c.wraps) {
    var bonus = JENS.pts * (c.wraps - 1);
    s.score += bonus;
    c.title = TRICK_NAMES[c.wraps];
    c.sub = '+' + fmt(bonus) + '   ·   Jens worth ' + fmt(JENS.pts * c.wraps);
    var extra = TRICK_TIME[c.wraps] || 0;
    if (extra) { s.time += extra; c.sub += '   ·   +' + extra + ' sec'; }
    floatText('+' + fmt(bonus), s.yo.x, s.yo.y - 30);
    SFX.land(); SFX.win(c.wraps);
  } else {
    c.title = 'NOTHING';
    c.sub = 'Jens stays at ' + fmt(JENS.pts);
    SFX.land(); SFX.nothing();
  }
  c.phase = 'result'; c.t = 0;
}
function updateCombo(dt) {
  var c = s.combo, k;
  c.t += dt;
  if (c.phase === 'grow') {
    k = ease(c.t / COMBO.grow);
    s.zoom = 1 + (COMBO.zoom - 1) * k;
    var to = zoomPt(REST, s.zoom);
    s.yo = lerpPt(c.from, to, k);
    if (c.t >= COMBO.grow) { c.phase = 'power'; c.t = 0; }
  } else if (c.phase === 'power') {
    var q = (c.t / COMBO.barPeriod) % 1;
    c.level = q < 0.5 ? q * 2 : 2 - q * 2;          // up, then back down
    s.yo = zoomPt(REST, s.zoom);
    if (c.t >= COMBO.barTimeout) { c.level = -1; judgeCombo(); }
  } else if (c.phase === 'trick') {
    var tp = trickPos(c, Math.min(c.t, c.dur));
    s.yo = tp.p;
    if (tp.turns > c.turnsDone && tp.turns < c.loops) SFX.loop();  // a whoosh for every loop round the hands
    c.turnsDone = tp.turns;
    if (c.t >= c.dur) finishTrick();
  } else if (c.phase === 'result') {
    if (c.t >= COMBO.result) { c.phase = 'shrink'; c.t = 0; c.from = { x: s.yo.x, y: s.yo.y }; }
  } else if (c.phase === 'shrink') {
    k = ease(c.t / COMBO.shrink);
    s.zoom = COMBO.zoom - (COMBO.zoom - 1) * k;
    s.yo = lerpPt(c.from, REST, k);
    if (c.t >= COMBO.shrink) {
      s.zoom = 1; s.combo = null; s.yoState = 'rest'; s.yo = { x: REST.x, y: REST.y };
      s.hitShots++; s.spawnT = 0.5;
      if (keys.up) s.needRelease = true;
    }
  }
}
function puff(t) {
  for (var i = 0; i < 6; i++) {
    var a = rand(0, Math.PI * 2), v = rand(60, 160);
    s.parts.push({ x: t.x, y: t.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.25, 0.45), t: 0, c: '#ffffff', sz: rand(3, 6) });
  }
}
function burst(t) {
  var cols = t.kind === 'jens' ? [COL.yellow, '#ffffff', 'rgb(242, 32, 15)'] : ['#ffffff', 'rgb(205, 232, 245)', 'rgb(160, 200, 235)'];
  for (var i = 0; i < 14; i++) {
    var a = rand(0, Math.PI * 2), v = rand(120, 360);
    s.parts.push({ x: t.x, y: t.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, life: rand(0.4, 0.8), t: 0, c: cols[i % cols.length], sz: rand(4, 9) });
  }
}
function floatText(text, x, y) { s.texts.push({ text: text, x: x, y: y, t: 0 }); }

/* ---------- simulation ---------- */
function update(dt) {
  // during the Jens combo the clock is paused and nothing else moves
  if (s.combo) { updateCombo(dt); updateFx(dt); return; }
  var dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  // side arrows aim while the yoyo is in his hand, and steer it while it's flying out
  if (s.mode !== 'over' && s.yoState === 'rest') s.aim = clamp(s.aim + dir * AIM_SPEED * dt, -AIM_MAX, AIM_MAX);

  if (s.mode === 'play') {
    s.t += dt; s.time -= dt;
    var sec = Math.ceil(s.time);
    if (sec <= 10 && sec > 0 && sec !== s.lastSec) SFX.tick();   // countdown ticks for the last ten seconds
    s.lastSec = sec;
    if (s.time <= 0) { s.time = 0; endRound(); }
    s.spawnT -= dt;
    if (s.mode === 'play' && s.spawnT <= 0 && s.targets.length < 12) {
      spawn(); s.spawnT = (0.9 - 0.45 * progress()) * rand(0.7, 1.3);
    }
    if (keys.up && !s.needRelease && s.yoState === 'rest') fire();
  } else if (s.mode === 'over') s.overT += dt;

  if (s.yoState === 'out') {
    // the string pivots at his hand: the side arrows swing it sideways (across the throw)
    // while the yoyo keeps travelling outward along it
    var sweeping = dir && s.mode === 'play';
    if (sweeping) s.flyAng = clamp(s.flyAng + dir * STEER_SPEED * dt, -SWEEP_MAX, SWEEP_MAX);
    var fa = s.flyAng * Math.PI / 180;
    s.dir = { x: Math.sin(fa), y: -Math.cos(fa) };
    // at full length it hangs there and keeps sweeping for as long as a side arrow is held (up to SWEEP_HOLD)
    var maxD = reachAlong(s.dir);
    s.dist = Math.min(maxD, s.dist + OUT_SPEED * dt);
    var full = s.dist >= maxD - 0.5;
    if (full) s.hold += dt;
    s.yo.x = REST.x + s.dir.x * s.dist; s.yo.y = REST.y + s.dir.y * s.dist;
    if (full && (!sweeping || s.hold >= SWEEP_HOLD)) s.yoState = 'back';
  } else if (s.yoState === 'back') {
    var dx = REST.x - s.yo.x, dy = REST.y - s.yo.y, d = Math.sqrt(dx * dx + dy * dy), st = BACK_SPEED * dt;
    if (d <= st) {
      s.yo.x = REST.x; s.yo.y = REST.y; s.yoState = 'rest';
      // the next throw aims where the last one was swept to
      s.aim = clamp(s.flyAng, -AIM_MAX, AIM_MAX);
      if (s.shotHits) s.hitShots++;
    } else { s.yo.x += dx / d * st; s.yo.y += dy / d * st; }
  }
  if (s.yoState === 'back' && s.prevYo === 'out') SFX.back();
  s.prevYo = s.yoState;
  if (s.yoState !== 'rest' && s.mode === 'play') {
    for (var i = 0; i < s.targets.length; i++) if (!s.targets[i].dead && touches(s.targets[i])) hit(s.targets[i]);
  }

  for (i = 0; i < s.targets.length; i++) moveTarget(s.targets[i], dt);
  updateFx(dt);
}
function updateFx(dt) {
  var i;
  s.targets = s.targets.filter(function (t) { return !t.dead && !offscreen(t); });
  for (i = 0; i < s.parts.length; i++) {
    var p = s.parts[i]; p.t += dt; p.vy += 700 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
  }
  s.parts = s.parts.filter(function (p) { return p.t < p.life; });
  for (i = 0; i < s.texts.length; i++) s.texts[i].t += dt;
  s.texts = s.texts.filter(function (x) { return x.t < 0.9; });
  if (s.banner) { s.banner.t += dt; if (s.banner.t > 1.2) s.banner = null; }
}

/* ---------- drawing ---------- */
var cv = document.getElementById('zip-game');
if (!cv || !cv.getContext) return;
var ctx = cv.getContext('2d');
// the low-resolution buffer everything is drawn into
var buf = document.createElement('canvas');
buf.width = Math.ceil(W / PIX); buf.height = Math.ceil(H / PIX);
var g = buf.getContext('2d');

function loadImg(src) { var i = new Image(); i.src = src; return i; }
var pic = loadImg('assets/zip-character-cutout.png'), yoyoImg = loadImg('assets/zip-yoyo.png'),
  logo = loadImg('assets/zipindex.png'), primImg = loadImg('assets/zip-primordial-sheet.png'),
  jensImg = loadImg('assets/zip-jens.png');
function ready(i) { return i.complete && i.naturalWidth > 0; }

function resize() {
  var pc = document.getElementById('page-center');
  // the page's real zoom (the phone layout overrides the desktop one), times how wide the canvas is shown
  var z = (pc && parseFloat(window.getComputedStyle(pc).zoom)) || 1;
  var sc = z * (window.devicePixelRatio || 1) * ((cv.clientWidth || W) / W);
  var w = Math.max(1, Math.round(W * sc)), h = Math.max(1, Math.round(H * sc));
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
}
function text(t, x, y, size, align, color) {
  g.font = 'bold ' + size + 'px ' + FONT; g.textAlign = align || 'left'; g.textBaseline = 'alphabetic';
  g.fillStyle = color || COL.yellow; g.fillText(t, x, y);
}
function circle(x, y, r) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); }

function line(a, b) { g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); }
function drawComboStrings() {
  var c = s.combo, z = s.zoom, i;
  g.strokeStyle = COL.string; g.lineWidth = 2 * z; g.lineJoin = 'round'; g.lineCap = 'round';
  if (c.phase === 'power') {
    for (i = 0; i < REST_STRINGS.length; i++) {
      var Lz = REST_STRINGS[i].map(function (p) { return zoomPt(p, z); });
      g.beginPath(); g.moveTo(Lz[0].x, Lz[0].y);
      for (var j = 1; j < Lz.length; j++) g.lineTo(Lz[j].x, Lz[j].y);
      g.stroke();
    }
    return;
  }
  if (c.phase === 'grow' || c.phase === 'shrink') { line(zoomPt(KNOT, z), s.yo); return; }
  // trick and result: the string between his hands, one more strand for every wrap so far
  var G = trickGeometry(), done, landing;
  if (c.phase === 'result') { done = c.loops; landing = true; }
  else { var tp = trickPos(c, Math.min(c.t, c.dur)); done = tp.turns; landing = !!tp.landing; }
  var nx = -(G.R.y - G.L.y), ny = G.R.x - G.L.x, nl = Math.sqrt(nx * nx + ny * ny) || 1;
  nx /= nl; ny /= nl;
  line(G.L, G.R);
  if (c.wraps) {
    for (i = 1; i <= Math.min(done, c.loops); i++) {
      var off = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 3.5 * G.k;
      line({ x: G.L.x + nx * off, y: G.L.y + ny * off }, { x: G.R.x + nx * off, y: G.R.y + ny * off });
    }
    line(G.R, s.yo);
  } else {
    if (landing) { circle(G.R.x, G.R.y, 7 * G.k); g.stroke(); }   // the single loop round the right hand
    line(G.R, s.yo);
  }
}
function drawStrings() {
  if (s.combo) { drawComboStrings(); return; }
  g.strokeStyle = COL.string; g.lineWidth = 2; g.lineJoin = 'round'; g.lineCap = 'round';
  if (s.yoState === 'rest') {
    for (var i = 0; i < REST_STRINGS.length; i++) {
      var L = REST_STRINGS[i];
      g.beginPath(); g.moveTo(L[0].x, L[0].y);
      for (var j = 1; j < L.length; j++) g.lineTo(L[j].x, L[j].y);
      g.stroke();
    }
  } else {
    g.beginPath(); g.moveTo(KNOT.x, KNOT.y); g.lineTo(s.yo.x, s.yo.y); g.stroke();
  }
}

function drawAim() {
  if (s.yoState !== 'rest' || s.mode === 'over') return;
  var a = s.aim * Math.PI / 180, dx = Math.sin(a), dy = -Math.cos(a);
  g.fillStyle = COL.yellow;
  for (var d = 34; d < 190; d += 16) {
    g.globalAlpha = 1 - (d - 34) / 180;
    g.fillRect(REST.x + dx * d - 3, REST.y + dy * d - 3, 6, 6);
  }
  g.globalAlpha = 0.5;
  var hx = REST.x + dx * 205, hy = REST.y + dy * 205, px = -dy, py = dx;
  g.beginPath();
  g.moveTo(hx + dx * 12, hy + dy * 12); g.lineTo(hx + px * 8, hy + py * 8); g.lineTo(hx - px * 8, hy - py * 8);
  g.closePath(); g.fill(); g.globalAlpha = 1;
}

function drawTarget(t) {
  if (t.kind === 'prim') {
    if (!ready(primImg)) return;
    var f = (t.frame0 + Math.floor(t.age * PRIM.fps)) % PRIM.frames;
    var sx = (f % PRIM.cols) * PRIM.fw, sy = Math.floor(f / PRIM.cols) * PRIM.fh;
    var w = PRIM.size, h = PRIM.size * PRIM.fh / PRIM.fw;
    g.drawImage(primImg, sx, sy, PRIM.fw, PRIM.fh, t.x - w / 2, t.y - h / 2, w, h);
  } else if (t.kind === 'jens') {
    if (!ready(jensImg)) return;
    g.save(); g.translate(t.x, t.y); g.rotate(Math.sin(t.age * 6) * 0.18);
    g.drawImage(jensImg, -JENS.w / 2, -JENS.h / 2, JENS.w, JENS.h);
    g.restore();
  }
}

function drawYoyo() {
  if (!ready(yoyoImg)) return;
  var w = SPRITE.w * PIC.s * s.zoom, h = SPRITE.h * PIC.s * s.zoom, i;
  for (i = 0; i < s.trail.length; i++) {
    g.globalAlpha = 0.08 + 0.3 * (i / s.trail.length);
    g.drawImage(yoyoImg, s.trail[i].x - w / 2, s.trail[i].y - h / 2, w, h);
  }
  g.globalAlpha = 1;
  g.save(); g.translate(s.yo.x, s.yo.y);
  if (s.yoState !== 'rest') g.rotate(Math.sin(Date.now() / 22) * 0.12); // spinning shimmy while it flies
  g.drawImage(yoyoImg, -w / 2, -h / 2, w, h);
  g.restore();
}

function drawHud() {
  if (s.mode === 'title') return;
  text('SCORE', 24, 34, 18);
  text(fmt(s.score), 24, 70, 34);
  text('BEST', W - 24, 34, 18, 'right');
  text(fmt(Math.max(best, s.score)), W - 24, 70, 34, 'right');
  var low = s.time <= 10 && s.mode === 'play';
  if (s.mode === 'play' && (!low || Math.floor(Date.now() / 250) % 2)) {
    text('TIME', W / 2, 34, 18, 'center');
    text(String(Math.ceil(s.time)), W / 2, 76, 42, 'center');
  }
  text('← → aim / steer    ↑ zip    ↓ pull back', W - 90, H - 18, 20, 'right');
}

function drawFx() {
  var i;
  for (i = 0; i < s.parts.length; i++) {
    var p = s.parts[i]; g.globalAlpha = 1 - p.t / p.life; g.fillStyle = p.c;
    g.fillRect(p.x - p.sz / 2, p.y - p.sz / 2, p.sz, p.sz);
  }
  for (i = 0; i < s.texts.length; i++) {
    var f = s.texts[i]; g.globalAlpha = 1 - f.t / 0.9;
    text(f.text, f.x, f.y - 24 - f.t * 50, 24, 'center');
  }
  g.globalAlpha = 1;
  if (s.banner) {
    var b = s.banner, k = Math.min(1, b.t / 0.12);
    g.globalAlpha = b.t > 0.8 ? Math.max(0, 1 - (b.t - 0.8) / 0.4) : 1;
    text(b.text, W / 2, 160, Math.round(56 * (0.6 + 0.4 * k)), 'center');
    g.globalAlpha = 1;
  }
}

// the throw power bar beside him, and the trick's result
// a tapered bar, wide at the top and narrow at the bottom, filling from yellow up to pure red
var BAR = { cx: 807, y: 210, h: 300, top: 64, bottom: 16 };
// the bar's colours from bottom (0) to top (1), and the colour at any level on it
var BAR_STOPS = [[0, [255, 229, 41]], [0.55, [255, 140, 20]], [1, [255, 0, 0]]];
function barShape() {
  var b = BAR.y + BAR.h;
  g.beginPath();
  g.moveTo(BAR.cx - BAR.top / 2, BAR.y); g.lineTo(BAR.cx + BAR.top / 2, BAR.y);
  g.lineTo(BAR.cx + BAR.bottom / 2, b); g.lineTo(BAR.cx - BAR.bottom / 2, b); g.closePath();
}
function drawCombo() {
  var c = s.combo;
  if (!c) return;
  if (c.phase === 'power' || c.phase === 'trick') {
    var lv = clamp(c.level, 0, 1), fy = BAR.y + BAR.h * (1 - lv);
    g.save(); barShape(); g.clip();
    var grad = g.createLinearGradient(0, BAR.y + BAR.h, 0, BAR.y);
    for (var gi = 0; gi < BAR_STOPS.length; gi++) grad.addColorStop(BAR_STOPS[gi][0], 'rgb(' + BAR_STOPS[gi][1].join(', ') + ')');
    g.fillStyle = grad; g.fillRect(BAR.cx - BAR.top, fy, BAR.top * 2, BAR.y + BAR.h - fy);
    g.restore();
    barShape(); g.strokeStyle = COL.yellow; g.lineWidth = 4; g.lineJoin = 'round'; g.stroke();
    text('POWER', BAR.cx, BAR.y + BAR.h + 30, 18, 'center');
  }
  if (c.phase === 'power') {
    text('JENS COMBO!', W / 2, 130, 46, 'center');
    text('Press ↑ as close to the top as you can', W / 2, 166, 22, 'center');
  }
  if (c.phase === 'result') {
    var k = Math.min(1, c.t / 0.12);
    g.globalAlpha = c.t > COMBO.result - 0.3 ? Math.max(0, (COMBO.result - c.t) / 0.3) : 1;
    // the top two tricks get their own colours: quintuple red, quadruple orange
    var tc = c.wraps === 5 ? 'rgb(242, 32, 15)' : c.wraps === 4 ? 'rgb(255, 140, 20)' : null;
    text(c.title, W / 2, 140, Math.round(48 * (0.6 + 0.4 * k)), 'center', tc);
    text(c.sub, W / 2, 178, 24, 'center');
    g.globalAlpha = 1;
  }
}

function drawOverlay() {
  var cx = W / 2, blink = Math.floor(Date.now() / 450) % 2;
  if (s.mode === 'title') {
    if (ready(logo)) g.drawImage(logo, cx - 193, 36, 386, 94);
    text('← → aim, then steer     ↑ zip the yoyo     ↓ pull it back', cx, 172, 24, 'center');
    text('60 seconds. Hit several in one zip to multiply. Hit Jens for a trick bonus.', cx, 204, 20, 'center');
    if (blink) text('Press ↑ to start', cx, 240, 28, 'center');
  } else if (s.mode === 'over' && s.overT > 0.4) {
    text('TIME!', cx, 92, 56, 'center');
    text('Score  ' + fmt(s.score), cx, 136, 28, 'center');
    text(s.newBest ? 'NEW BEST!' : 'Best  ' + fmt(best), cx, 168, 22, 'center');
    var acc = s.shots ? Math.round(100 * s.hitShots / s.shots) : 0;
    text('Hits ' + s.hits + '   ·   Accuracy ' + acc + '%', cx, 196, 19, 'center');
    var lb = s.lb;
    if (lb && lb.phase === 'enter') drawNameEntry(lb, cx);
    else if (lb && lb.phase === 'checking') text('Checking the leaderboard…', cx, 232, 22, 'center');
    else if (lb && lb.phase === 'sending') text('Saving…', cx, 232, 22, 'center');
    else if (s.overT > 1 && blink) text('Press ↑ to play again', cx, 232, 24, 'center');
    if (lb && lb.phase === 'error' && s.overT > 1) text('Leaderboard offline', cx, 262, 18, 'center');
  }
  // the boards show after a round (where your new place is marked); the start screen keeps clear of them, since the
  // page lists them in their own box below the game
  if (s.mode === 'over' && s.overT > 0.4 && boards) {
    var mine = s.mode === 'over' && s.lb && s.lb.mine;
    drawBoard(40, 300, 'ALL-TIME TOP 10', boards.all, 10, mine);
    drawBoard(W - 340, 300, "TODAY'S TOP 5", boards.today, 5, mine);
  }
}
// one board: a title, then ranked rows of name and score; the player's new entry sits on a red bar
function drawBoard(x, w, title, rows, n, mine) {
  var y = 300, step = 26, marked = false;
  text(title, x + w / 2, y, 20, 'center');
  for (var i = 0; i < n; i++) {
    var ry = y + 32 + i * step, r = rows[i];
    if (r && mine && !marked && r.name === mine.name && r.score === mine.score) {
      marked = true; g.fillStyle = 'rgb(242, 32, 15)'; g.fillRect(x - 8, ry - 19, w + 16, 25);
    }
    text((i + 1) + '.', x + 26, ry, 18, 'right');
    text(r ? r.name : '—', x + 36, ry, 18, 'left');
    if (r) text(fmt(r.score), x + w, ry, 18, 'right');
  }
}
// the name entry: twelve slots, the current one blinking red
function drawNameEntry(lb, cx) {
  text('You made the leaderboard! Type your name:', cx, 230, 22, 'center');
  var cw = 26, x0 = cx - NAME_MAX * cw / 2, y = 272, on = Math.floor(Date.now() / 300) % 2;
  for (var i = 0; i < NAME_MAX; i++) {
    var sx = x0 + i * cw + cw / 2, cur = i === lb.cur;
    g.fillStyle = cur && on ? 'rgb(242, 32, 15)' : COL.yellow;
    g.fillRect(sx - 9, y + 6, 18, 3);
    var ch = lb.name.charAt(i);
    if (ch && ch !== ' ') text(ch, sx, y, 26, 'center');
  }
  text(lb.err || 'Enter to save   ·   Esc to skip', cx, y + 34, 17, 'center', lb.err ? 'rgb(242, 32, 15)' : null);
}

function render() {
  g.setTransform(1 / PIX, 0, 0, 1 / PIX, 0, 0);
  g.imageSmoothingEnabled = true;
  g.fillStyle = COL.blue; g.fillRect(0, 0, W, H);
  if (ready(pic)) {
    var z = s.zoom, tl = zoomPt({ x: PIC.x, y: PIC.y }, z);
    g.drawImage(pic, tl.x, tl.y, PIC.w * PIC.s * z, PIC.h * PIC.s * z);
  }
  drawAim();
  for (var i = 0; i < s.targets.length; i++) drawTarget(s.targets[i]);
  drawStrings();
  drawYoyo();
  drawFx();
  drawCombo();
  drawHud();
  drawOverlay();
  drawSpeaker();
  drawSizeBtn();
  // blow the buffer up to the page without smoothing: chunky pixels
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(buf, 0, 0, buf.width, buf.height, 0, 0, cv.width, cv.height);
}

/* ---------- input + loop ---------- */
// a speaker symbol in the bottom-left corner toggles the sound: sound waves when on, an X when off
var SOUND_BTN = { x: 22, y: H - 50, w: 52, h: 36 };
function drawSpeaker() {
  var x = SOUND_BTN.x, y = SOUND_BTN.y, cy = y + SOUND_BTN.h / 2;
  g.fillStyle = COL.yellow; g.strokeStyle = COL.yellow; g.lineCap = 'round'; g.lineJoin = 'round';
  // the speaker: a small box with a cone opening to the right
  g.beginPath();
  g.moveTo(x, cy - 7); g.lineTo(x + 9, cy - 7); g.lineTo(x + 21, cy - 17);
  g.lineTo(x + 21, cy + 17); g.lineTo(x + 9, cy + 7); g.lineTo(x, cy + 7); g.closePath(); g.fill();
  g.lineWidth = 4;
  if (SFX.isMuted()) {
    g.beginPath(); g.moveTo(x + 30, cy - 9); g.lineTo(x + 48, cy + 9); g.moveTo(x + 48, cy - 9); g.lineTo(x + 30, cy + 9); g.stroke();
  } else {
    g.beginPath(); g.arc(x + 22, cy, 11, -0.8, 0.8); g.stroke();
    g.beginPath(); g.arc(x + 22, cy, 21, -0.85, 0.85); g.stroke();
  }
}
function overSoundBtn(e) {
  var r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
  return x >= SOUND_BTN.x - 8 && x <= SOUND_BTN.x + SOUND_BTN.w + 8 && y >= SOUND_BTN.y - 8 && y <= SOUND_BTN.y + SOUND_BTN.h + 8;
}
// An expand symbol in the bottom-right corner opens the game at twice its size (as wide as the window allows),
// centred over a dimmed page; the same button (now arrows pointing in), Esc, or a click outside puts it back.
var SIZE_BTN = { x: W - 68, y: H - 50, w: 46, h: 36 }, big = false, backdrop = null;
function drawSizeBtn() {
  var x = SIZE_BTN.x, y = SIZE_BTN.y, w = SIZE_BTN.w, h = SIZE_BTN.h, a = 13;
  g.strokeStyle = COL.yellow; g.lineWidth = 4; g.lineCap = 'round'; g.lineJoin = 'round';
  // four corner brackets: pointing out to expand, pointing in to shrink back
  var corners = [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]];
  g.beginPath();
  corners.forEach(function (c) {
    var cx = c[0], cy = c[1], dx = c[2], dy = c[3];
    if (!big) { g.moveTo(cx + dx * a, cy); g.lineTo(cx, cy); g.lineTo(cx, cy + dy * a); }
    else { var ix = cx + dx * a, iy = cy + dy * a; g.moveTo(cx, iy); g.lineTo(ix, iy); g.lineTo(ix, cy); }
  });
  g.stroke();
}
function overSizeBtn(e) {
  var r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
  return x >= SIZE_BTN.x - 8 && x <= SIZE_BTN.x + SIZE_BTN.w + 8 && y >= SIZE_BTN.y - 8 && y <= SIZE_BTN.y + SIZE_BTN.h + 8;
}
function setBig(on) {
  var scr = cv.parentNode;
  if (on === big || !scr) return;
  big = on;
  // hold the game's place on the page while it's lifted out, so nothing below jumps up
  if (scr.parentNode) scr.parentNode.style.minHeight = on ? scr.parentNode.offsetHeight + 'px' : '';
  if (on) {
    var w = Math.min(2 * cv.clientWidth, window.innerWidth - 32, (window.innerHeight - 32) * W / H);
    if (!backdrop) {
      backdrop = document.createElement('div'); backdrop.className = 'zip-backdrop';
      backdrop.addEventListener('click', function () { setBig(false); });
      document.body.appendChild(backdrop);
    }
    scr.style.width = Math.round(w) + 'px';
  } else scr.style.width = '';
  scr.classList.toggle('zip-big', on);
  document.documentElement.classList.toggle('zip-big-open', on);
}
window.addEventListener('resize', function () { if (big) { setBig(false); setBig(true); } });
cv.addEventListener('click', function (e) {
  if (overSoundBtn(e)) { SFX.toggle(); SFX.wake(); SFX.press(); }
  else if (overSizeBtn(e)) { setBig(!big); SFX.wake(); SFX.press(); }
});
cv.addEventListener('mousemove', function (e) { cv.style.cursor = overSoundBtn(e) || overSizeBtn(e) ? 'pointer' : 'default'; });
var MAP = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Left: 'left', Right: 'right', Up: 'up', Down: 'down' };
window.addEventListener('keydown', function (e) {
  if (big && e.key === 'Escape' && !(s.mode === 'over' && s.lb && s.lb.phase === 'enter')) { setBig(false); e.preventDefault(); return; }
  if (s.mode === 'over' && s.lb && s.lb.phase === 'enter') {
    SFX.wake();
    if (nameKey(e)) e.preventDefault();
    return;
  }
  var k = MAP[e.key];
  if (!k) return;
  e.preventDefault();
  SFX.wake();   // browsers only allow sound after a key press or click
  if (!keys[k]) {
    if (k === 'up') {
      if (s.combo && s.combo.phase === 'power') judgeCombo();
      else if (s.mode === 'title' || (s.mode === 'over' && s.overT > 1 && !lbBusy())) startRound();
    } else if (k === 'down' && s.mode === 'play' && !s.combo) recall();
  }
  keys[k] = true;
});
window.addEventListener('keyup', function (e) {
  var k = MAP[e.key];
  if (!k) return;
  e.preventDefault();
  keys[k] = false;
  if (k === 'up') s.needRelease = false;
});
window.addEventListener('blur', function () { keys.left = keys.right = keys.up = keys.down = false; s.needRelease = false; });

var STEP = 1 / 240, acc = 0, last = 0;
function frame(ts) {
  var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0;
  last = ts; acc += dt;
  while (acc >= STEP) { update(STEP); acc -= STEP; }
  if (s.yoState !== 'rest') { s.trail.push({ x: s.yo.x, y: s.yo.y }); if (s.trail.length > 5) s.trail.shift(); }
  else if (s.trail.length) s.trail.shift();
  resize();
  render();
  window.requestAnimationFrame(frame);
}
newState('title');
boardsBox();
lbRequest('GET', null, function () {});   // fill the leaderboard box below the game
setInterval(function () { if (s.mode !== 'play') lbRequest('GET', null, function () {}); }, 60000);   // and keep it live
window.requestAnimationFrame(frame);
})();
