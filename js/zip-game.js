/* ZIP: a 60-second yoyo shooting game for the Dr. Q Bellcurve site.
   The character picture never moves; only his yoyo does. Aim with the left and right arrows,
   zip the yoyo out with the up arrow, pull it back early with the down arrow.
   Everything is drawn into a half-resolution buffer and scaled up without smoothing, for a
   slightly pixelated look. */
(function () {
'use strict';
var LIFE = window.DRQlife;   // (js/life.js: whatever this starts through it stops when the page is left)

/* ---------- layout and tuning ---------- */
var W = 1045, H = 640;          // the blue panel's inside, below the menu bars
var PIX = 2 / 1.2;              // size of one game pixel, in page pixels (bigger = chunkier)
var COL = { blue: (window.matchMedia && matchMedia('(color-gamut: p3)').matches ? 'rgb(20, 36, 186)' : 'rgb(0, 10, 168)'), yellow: 'rgb(255, 229, 41)', string: 'rgb(228, 228, 222)' };
var FONT = 'Georgia, serif';
// CLOSED: while the game's being worked on, it only plays on the owner's own browser (marked once by opening
// zip.html?dev=<their key>; only the key's SHA-256 is here); everyone else gets GAME IMPROVEMENTS IN PROGRESS on the
// game and the leaderboard. Local copies (file://) and the practice pages always play. Open (false) since 2026-12-26; keep arcade.js, lobby.js and side.js in step.
var CLOSED = false, DEV_HASH = '6f6e8aca8068687025fe4afa747da21ee05352e69f22692783dcb16fe6064fb3', CLOSED_MSG = 'GAME IMPROVEMENTS IN PROGRESS';
(function () {
  var m = /[?&]dev=([^&]+)/.exec(location.search);
  if (!m || !window.crypto || !crypto.subtle) return;
  crypto.subtle.digest('SHA-256', new TextEncoder().encode(decodeURIComponent(m[1]))).then(function (d) {
    var hex = Array.prototype.map.call(new Uint8Array(d), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
    if (hex === DEV_HASH) { try { localStorage.setItem('zipDev', '1'); } catch (e) {} location.replace(location.pathname); }
  });
})();
var OPEN = !CLOSED || location.protocol === 'file:' || !!window.ZIP_TRICK_ONLY || (function () { try { return localStorage.getItem('zipDev') === '1'; } catch (e) { return false; } })();
// The character cut-out (drawn at 239 x 320, 4/15 of the original picture) stands at the bottom, in the middle.
var PIC = { x: 402, y: 320, s: 4 / 15, w: 896, h: 1200 };
function ip(x, y) { return { x: PIC.x + x * PIC.s, y: PIC.y + y * PIC.s }; } // original picture pixel -> game
// Where zip-yoyo.png was cut out of the picture (its size is the yoyo's).
var SPRITE = { x: 484, y: 704, w: 178, h: 194 };
// At rest he holds a trapeze, the yoyo where it was cut out of the picture: the string runs from the knot on his thumb
// down through the yoyo's gap and back up to his pointing finger, and the yoyo's own string goes up over that finger.
// In the original picture's pixels:
var TRAPEZE = { x: SPRITE.x + SPRITE.w / 2, y: SPRITE.y + SPRITE.h / 2 };
var TRAPEZE_STRINGS = [
  [[240, 641], [TRAPEZE.x, TRAPEZE.y + 4], [786, 598]],   // knot -> down through the yoyo's gap -> up to the pointing finger
  [[TRAPEZE.x + 4, TRAPEZE.y - 3], [789, 584]]            // the yoyo's string, up over the top of that finger
];
var REST = ip(TRAPEZE.x, TRAPEZE.y);
var KNOT = ip(240, 641); // the string's knot on his thumb
var REST_STRINGS = TRAPEZE_STRINGS.map(function (line) { return line.map(function (p) { return ip(p[0], p[1]); }); });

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
// Yoyos to unlock; once one is, it's his yoyo from then on, and the browser remembers it (like the best score):
// the Hitman (hitman.png), for reaching round 5 of Buddha's Revenge (HITMAN.round); the Freehand 1 (freehand1.png), for
// a quintuple on both of Escolar's bars; the Wooly Marmot (woolymarmot.png), for three Jens quintuples in one game;
// the Peak (peak-yoyo.png), for scoring PEAK.score in one game; Dark Magic (darkmagic.png), for reaching round
// DARK.round of Buddha's Revenge; Project (project-yoyo.png), for submitting a
// trick in the Trick Laboratory (js/trick-lab.js, through ZIP_YOYO.unlock)
// Genesis (genesis-yoyo.png), for reaching rep GENESIS.rep of Yuuki Slack; Grind Machine 2 (grindmachine2.png), for
// scoring GRIND.score in one game; the Grail (grail-yoyo.png), for GRAIL.prims primordials in one zip. (The user,
// 2026-12-25: it took Good and Evil's place, and keeps its id and key, goodevil / zipGoodEvil, so whoever had that has it); 888 07 (888-yoyo.png), for an 8 on
// three different characters in one game (see gotEight)
var HITMAN = { round: 5 }, MARMOT = { quins: 3 }, PEAK = { score: 500000 }, DARK = { round: 12 }, GRAIL = { prims: 5 }, GENESIS = { rep: 4 };
var GRIND = { score: 1000000 }, Y888 = { quads: 2 };
// (the user, 2026-12-20) Addiction: ADDICT.secs of time made up in one game (all the trick time rewards together);
// Pyro: winning a live best of 5 in Buddha 1v1 (the user, 2026-12-25; js/buddha1v1.js, through ZIP_YOYO.unlock); Turbo Bumble Bee: a triple zip (3 or more hits in one zip) three zips in a row; 44Clash Cube: a final
// score with two 4s next to each other in it (the digits, leaving out the commas: 144,000 or 14,450 both count)
var ADDICT = { secs: 20 }, BEE = { run: 3 };
var UNLOCKS = { hitman: { key: 'zipHitman', name: 'HITMAN' }, freehand: { key: 'zipFreehand', name: 'FREEHAND 1' }, marmot: { key: 'zipMarmot', name: 'WOOLY MARMOT' },
  peak: { key: 'zipPeak', name: 'PEAK' }, darkmagic: { key: 'zipDarkMagic', name: 'DARK MAGIC' }, project: { key: 'zipProject', name: 'PROJECT' }, genesis: { key: 'zipGenesis', name: 'GENESIS' },
  grind: { key: 'zipGrind', name: 'GRIND MACHINE 2' }, goodevil: { key: 'zipGoodEvil', name: 'GRAIL' }, y888: { key: 'zip888', name: '888 07' },
  renegade: { key: 'zipRenegade', name: 'RENEGADE' },   // (Renegade: nothing unlocks it in play yet, until Rancid Milk)
  addiction: { key: 'zipAddiction', name: 'ADDICTION' }, pyro: { key: 'zipPyro', name: 'PYRO' }, bumblebee: { key: 'zipBumbleBee', name: 'TURBO BUMBLE BEE' }, clashcube: { key: 'zipClashCube', name: '44CLASH CUBE' } };
// the owner's browser only (see OPEN): zip.html?unlockall=1 unlocks every yoyo, to try them
(function () {
  if (!/[?&]unlockall=1/.test(location.search)) return;
  var dev = false; try { dev = localStorage.getItem('zipDev') === '1' || location.protocol === 'file:'; } catch (e) {}
  if (!dev) return;
  Object.keys(UNLOCKS).forEach(function (n) { try { localStorage.setItem(UNLOCKS[n].key, '1'); } catch (e) {} });
  location.replace(location.pathname);
})();
// and zip.html?lockall=1 locks them all again, back to the red yoyo, as if playing for the first time (owner only too)
(function () {
  if (!/[?&]lockall=1/.test(location.search)) return;
  var dev = false; try { dev = localStorage.getItem('zipDev') === '1' || location.protocol === 'file:'; } catch (e) {}
  if (!dev) return;
  Object.keys(UNLOCKS).forEach(function (n) { try { localStorage.removeItem(UNLOCKS[n].key); } catch (e) {} });
  try { localStorage.setItem('zipYoyo', 'red'); } catch (e) {}
  location.replace(location.pathname);
})();
function isUnlocked(n) { try { return window.localStorage.getItem(UNLOCKS[n].key) === '1'; } catch (e) { return false; } }
var unlocked = {}; Object.keys(UNLOCKS).forEach(function (n) { unlocked[n] = isUnlocked(n); });
function unlockYoyo(n) { try { window.localStorage.setItem(UNLOCKS[n].key, '1'); } catch (e) {} unlocked[n] = true; pickYoyo(n); }
// the YQYQ collection: every yoyo there is to have, in order (the rest of its 15 places are still to come)
// (null: a place still to be filled; peak, grind and renegade are still to come, shown only as blurs)
// (the red ZIP he starts with isn't one: it's on the start screen only)
var COLLECTION = ['hitman', 'freehand', 'marmot', 'genesis', 'peak', 'darkmagic', 'y888', 'grind', 'goodevil', 'project', 'addiction', 'renegade', 'pyro', 'bumblebee', 'clashcube'];
var COLL_SLOTS = 15, YOYO_NAMES = { red: 'RED ZIP' };
// a very blurry glimpse behind the question mark, for these while they're locked
// what unlocks each of them, shown at the foot of the box while the pointer's on its blur
var TEASE_HOW = { hitman: 'Buddha round 5', freehand: 'Escolar max', marmot: 'Quintuple or Nothing x3', genesis: 'Yuuki Slack',
  peak: '500,000', darkmagic: 'Buddha round 12', project: 'Submit a trick in the Trick Lab', grind: '1,000,000', renegade: 'A perfect Rancid Milk', addiction: 'Make up 20 seconds', pyro: 'Win a live Buddha 1v1', bumblebee: 'Triple zip x3 in a row', clashcube: 'Finish on a 44', goodevil: '5x ZIP', y888: 'Three 8s, three faces' };
var TEASE = { hitman: 'assets/blur-hitman.png?v=5', freehand: 'assets/blur-freehand.png?v=5', marmot: 'assets/blur-woolymarmot.png?v=5', peak: 'assets/blur-peak.png?v=6', grind: 'assets/blur-grindmachine2.png?v=5', renegade: 'assets/blur-renegade.png?v=5',
  darkmagic: 'assets/blur-darkmagic.png?v=5', project: 'assets/blur-project.png?v=6', goodevil: 'assets/blur-grail.png?v=2', genesis: 'assets/blur-genesis.png?v=6', y888: 'assets/blur-888.png?v=6',
  addiction: 'assets/blur-addiction.png', pyro: 'assets/blur-pyro.png', bumblebee: 'assets/blur-bumblebee.png', clashcube: 'assets/blur-clashcube.png' };
function yoyoName(n) { return YOYO_NAMES[n] || UNLOCKS[n].name; }
function haveYoyo(n) { return n === 'red' || !!unlocked[n]; }
// once one's unlocked, the side arrows choose his yoyo on the start and game-over screens; the choice is remembered too
var YOYO_KEY = 'zipYoyo';
function yoyoList() { return ['red'].concat(Object.keys(UNLOCKS).filter(function (n) { return unlocked[n]; })); }
function anyUnlocked() { return yoyoList().length > 1; }
var yoyoPick = (function () { try { var v = window.localStorage.getItem(YOYO_KEY); return UNLOCKS[v] ? v : 'red'; } catch (e) { return 'red'; } })();
function pickYoyo(name) { yoyoPick = name; try { window.localStorage.setItem(YOYO_KEY, name); } catch (e) {} collRefresh(); if (window.ZIP_YOYO) window.ZIP_YOYO.onPick.forEach(function (f) { f(name); }); }
function yoyoNow() { return unlocked[yoyoPick] ? yoyoPick : 'red'; }
// The public leaderboard (a Cloudflare Worker, see zip-leaderboard/worker.js). Empty = no leaderboard.
var LB_URL = 'https://zip-leaderboard.tyler-vno.workers.dev/scores';
var NAME_KEY = 'zipName', NAME_MAX = 12, NAME_OK = /^[A-Za-z0-9 ._!?-]$/;
var NAME_CYCLE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 ';

/* ---------- phones ---------- */
// ZIP needs arrow keys, so on the phone layout (js/mobile.js marks the page html.m) the game doesn't start:
// the game box shows its logo, where to play it and the character, and the box under it the live leaderboards (all-time
// on top) (the user, 2026-12-25: two boxes, as on a computer).
if (document.documentElement.classList.contains('m')) { phoneBoards(); return; }
function phoneBoards() {
  var box = document.getElementById('zip-game');
  box = box && box.parentNode;
  if (!box) return;
  window.ZIP_PHONE = { crt: phoneCrt, yoyo: phoneYoyo };   // (the other tabs' boxes, js/buddha1v1-phone.js and js/arcade-show.js, use these)
  box.innerHTML =
    '<div class="zipm" data-m-flow>' +
      // the text sits on a CRT: glow, scanlines and a flicker (css). (No pixel filter: iPhone Safari drew the
      // filtered text blank.)
      '<div class="zipm-crt" style="filter: none">' +
      '<img class="zipm-logo" src="assets/zipindex.png" alt="ZIP">' +
      '<p class="zipm-visit">Visit the Dr. Q site on your desktop to play</p>' +
      (OPEN ? '' : '<h3>' + CLOSED_MSG + '</h3>') +
      '</div>' +
      '<img class="zipm-char" src="assets/zip-character-cutout.png" alt="">' +
      '<canvas class="zipm-txt" aria-hidden="true"></canvas>' +
      '<canvas class="zipm-fx"></canvas>' +
    '</div>';
  phoneCrt(box.querySelector('.zipm'));
  phoneYoyo(box.querySelector('.zipm'), 'assets/zip-yoyo.png');
  box = document.querySelector('.arc-lb[data-g="zip"]');
  if (!OPEN || !box) return;
  box.innerHTML =
    '<div class="zipm" data-m-flow><div class="zipm-crt" style="filter: none">' +
      '<h3>ALL-TIME TOP 10 LEADERBOARD</h3><ol class="zipm-list" data-n="10" data-board="all"></ol>' +
      '<h3>TODAY\'S TOP 5 LEADERBOARD</h3><ol class="zipm-list" data-n="5" data-board="today"></ol>' +
      '<p class="zipm-note"></p>' +
    '</div><canvas class="zipm-txt" aria-hidden="true"></canvas></div>';
  var note = box.querySelector('.zipm-note');
  var crt = phoneCrt(box.querySelector('.zipm'));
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
    }).catch(function () { note.textContent = 'Leaderboard offline'; if (crt) crt(); });
  }
  fill(null);
  load();
  LIFE.every(load, 60000);   // keep it live while the page is open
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
      var full = getComputedStyle(panel).color;             // the real text is see-through once drawn
      var walker = document.createTreeWalker(area, NodeFilter.SHOW_TEXT, null, false), node, range = document.createRange();
      while ((node = walker.nextNode())) {
        var el = node.parentNode, cs = getComputedStyle(el), txt = node.nodeValue, m, re = /\S+/g;
        g.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
        var clip = cs.overflow === 'hidden' ? el.getBoundingClientRect() : null;
        var ink = el.closest('.zipm-dim') ? 'rgba(255, 229, 41, .62)' : full;   // (Buddha 1v1's losers and small print)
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
  function later() { if (!pending) { pending = true; LIFE.frame(draw); } }
  LIFE.on(window, 'resize', later);
  LIFE.on(window, 'load', later);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(later);
  [].forEach.call(area.querySelectorAll('img'), function (im) { im.addEventListener('load', later); });
  later();
  return later;
}
// The phone panel's character holds his yoyo on its mounted string, as in the game. Every few seconds he zips
// it up in an arc to the ZIP logo at the top of the panel and it whips back to his hand. Drawn on a canvas laid
// over the whole panel; the character picture itself is the <img>.
function phoneYoyo(panel, pic) {
  var cv = panel.querySelector('.zipm-fx'), who = panel.querySelector('.zipm-char'), logo = panel.querySelector('.zipm-logo');
  var ctx = cv.getContext && cv.getContext('2d');
  if (!ctx) return;
  var yoyo = new Image(); yoyo.src = pic;
  // in the original picture's pixels (896 x 1200), like the game's own numbers
  var REST0 = { x: TRAPEZE.x, y: TRAPEZE.y }, KNOT0 = { x: 240, y: 641 };
  var STRINGS0 = TRAPEZE_STRINGS;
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
    if (panel.closest('.arc-off')) { LIFE.frame(tick); return; }   // (its tab isn't the one showing)
    if (!still && !shot && now >= nextAt && !document.hidden) { measure(); shot = { t0: now }; nextAt = now + 1100 + 4000 + Math.random() * 3500; }
    draw(now);
    LIFE.frame(tick);
  }
  function redo() { measure(); draw(performance.now()); }
  LIFE.on(window, 'resize', redo);
  LIFE.on(window, 'load', redo);
  who.addEventListener('load', redo); yoyo.onload = redo;
  LIFE.after(redo, 0);
  LIFE.frame(tick);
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
// the titles over his head in the Jens and Escolar combos, all the same: the title, then a line under it (points or what
// to press), then a third if needed
var HEAD = { y: 130, size: 46, y2: 166, size2: 22, y3: 194 };
var HAND_L = { x: 240, y: 641 }, HAND_R = { x: 783, y: 598 }; // knot thumb and pointing finger, in picture pixels
var TRICK_TIME = { 2: 2, 3: 3, 4: 4, 5: 5 };    // seconds added to the clock for double, triple, quadruple and quintuple (the user: quintuple 5, was 10)
var TRICK_NAMES = { 2: 'DOUBLE OR NOTHING!', 3: 'TRIPLE OR NOTHING!', 4: 'QUADRUPLE OR NOTHING!', 5: 'QUINTUPLE OR NOTHING!' };
// the character grows and shrinks around the middle of his feet
var FEET = { x: PIC.x + PIC.w * PIC.s / 2, y: PIC.y + PIC.h * PIC.s };
function zoomPt(p, k) { return { x: FEET.x + (p.x - FEET.x) * k, y: FEET.y + (p.y - FEET.y) * k }; }
function lerpPt(a, b, k) { return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }; }
function ease(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }

// Escolar: as rare as Jens (they share his turn, half each) and worth the same; catching him starts the Escolar combo.
// w / h: his face's size (escolar.png, cropped to the face: crop)
var ESCOLAR = { pts: JENS.pts, w: 48, h: 72, r: 29, crop: { x: 92, y: 24, w: 161, h: 245 } };
// The Hitman yoyo (hitmanfront.png): as likely as Jens, Escolar and Yuuki (chance: its part of their shared roll); catching it starts Buddha's Revenge, the endless arrow game.
// w / h: its size on screen (the picture cropped to the yoyo: crop)
var GOLD = { pts: 1000, r: 30, chance: 0.05, w: 62, h: 70, crop: { x: 44, y: 22, w: 461, h: 521 } };
var TK = window.ZIP_TRICK || null;
// Yuuki (js/zip-yuuki.js): as rare as Jens and Escolar (they share his turn, a third each) and worth the same; catching
// him starts Yuuki Slack. w / h: his face's size (assets/yuuki.png, cropped to the face: crop; he only turns up once
// it has loaded)
var YK = window.ZIP_YUUKI || null;
var RK = window.ZIP_RANCID || null;   // Rancid Milk (js/zip-rancid.js, baked from zip-lab/rancid-lab.html)
var YUUKI = { pts: JENS.pts, w: 50, h: 72, crop: { x: 73, y: 10, w: 164, h: 235 } };
// lift: how far the zoomed-in view rises (none: he's the same size and in the same place as in the Jens combo)
// result: seconds the title stays up before he zooms back out (it stays on through the zoom out too, fading at its end)
var TRICK = { lift: 0, grow: COMBO.grow, shrink: COMBO.shrink, result: 1.0 };
// a point in the trick (in the character picture's pixels) -> the game, zoomed in and lifted as in the trick view
function tkPt(p) { return { x: FEET.x + (PIC.x + p.x * PIC.s - FEET.x) * s.zoom, y: FEET.y + (PIC.y + p.y * PIC.s - FEET.y) * s.zoom - s.lift }; }

/* ---------- sound effects (made on the fly with Web Audio, no files) ---------- */
var MUTE_KEY = 'zipMuted';
var SFX = (function () {
  var a = null, master = null, muted = false, noiseBuf = null;
  try { muted = window.localStorage.getItem(MUTE_KEY) === '1'; } catch (e) {}
  function ctx() {
    if (LIFE.over()) return null;
    if (!a) {
      var A = window.AudioContext || window.webkitAudioContext;
      if (!A) return null;
      a = LIFE.sound(new A()); master = a.createGain(); master.gain.value = 0.22; master.connect(a.destination);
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
    // the milk game: a soft plip for milk; a fizz, a tang, a sour twang and a plop for the sour things; splashes
    plip: function () { tone(900, 0.07, { type: 'sine', to: 1500, vol: 0.35 }); },
    fizz: function () { whoosh(0.35, 3000, 7000, 0.35); tone(700, 0.12, { type: 'sine', to: 1400, vol: 0.18 }); },
    tang: function () { tone(1750, 0.09, { type: 'square', to: 1100, vol: 0.2 }); tone(2600, 0.05, { type: 'triangle', vol: 0.15, delay: 0.03 }); },
    twang: function () { tone(330, 0.18, { type: 'sawtooth', to: 220, vol: 0.18 }); },
    plop: function () { tone(260, 0.12, { type: 'sine', to: 120, vol: 0.45 }); },
    splash: function () { whoosh(0.18, 1800, 600, 0.3); },
    splat: function () { whoosh(0.15, 900, 200, 0.4); tone(140, 0.1, { type: 'sine', to: 60, vol: 0.4 }); },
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
    newBest: false, needRelease: false, zoom: 1, lift: 0, combo: null, trick: null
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
  var finished = false, timer = LIFE.after(function () { if (!finished) { finished = true; done('offline'); } }, 8000);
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
  if (!OPEN) t(CLOSED_MSG, LW / 2, LH / 2 + 14, 40, 'center');
  else {
  // the title blinks in step with the start screen's "Press ↑ to start"
  t('LIVE LEADERBOARD', LW / 2, 74, 40, 'center');   // (the user: steady; only ZIP's Press ↑ to start flashes)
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
  }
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
    LIFE.frame(lbLoop);
  }
})();
// (the user) one username for ZIP, Buddha 1v1 and the chat: kept under both keys, read from Buddha's (the chat's) first
function loadName() { try { return (window.localStorage.getItem('b1v1Name') || window.localStorage.getItem(NAME_KEY) || '').slice(0, NAME_MAX); } catch (e) { return ''; } }
function saveName(v) { try { window.localStorage.setItem(NAME_KEY, v); window.localStorage.setItem('b1v1Name', v); } catch (e) {} }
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

/* ---------- pausing ----------
   (the user) One pause, whatever caused it: the pause button ('button'), the arcade's challenge banner ('banner'),
   another arcade tab chosen ('tab': back on ZIP it stays paused, as by the button) and leaving the window ('away':
   it carries on by itself on coming back, a second down). It only holds a round in play; the button shows it. */
var pauseWhy = {};
function isPaused() { if (s.mode !== 'play') return false; for (var k in pauseWhy) if (pauseWhy[k]) return true; return false; }
function setPause(why, on) {
  if (why === 'tab' && !on && pauseWhy.tab) { pauseWhy.tab = false; pauseWhy.button = true; }   // (back on the tab: still paused)
  else pauseWhy[why] = !!on;
  if (on) keys.left = keys.right = keys.up = keys.down = false;
}
window.ZIP_PAUSE = { set: setPause, paused: isPaused, playing: function () { return s.mode === 'play'; } };
/* ---------- round flow ---------- */
function startRound() { pauseWhy.button = pauseWhy.tab = false; newState('play'); s.needRelease = true; SFX.start(); fetchTicket(s); }
function endRound() {
  s.mode = 'over'; s.overT = 0; SFX.end();
  if (s.yoState === 'out') s.yoState = 'back';
  if (s.score > best) { best = s.score; s.newBest = true; saveBest(best); }
  if (!PRACTICE && /44/.test(String(Math.floor(s.score)))) toUnlock('clashcube');
  checkLeaderboard();
}
function fire() {
  s.flyAng = s.aim;
  var a = s.flyAng * Math.PI / 180;
  s.dir = { x: Math.sin(a), y: -Math.cos(a) };
  if ((s.shotHits || 0) < 3) s.beeRun = 0;   // the zip before wasn't a triple: Turbo Bumble Bee's run starts over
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
function anySpecial() { return s.targets.some(function (x) { return !x.dead && (x.kind === 'jens' || x.kind === 'escolar' || x.kind === 'yuuki' || x.kind === 'gold' || x.kind === 'milk' || x.kind === 'buddha'); }); }
// the faces that share Jens's turn: Jens, and Escolar and Yuuki where their games are here (Yuuki once his picture is)
function faceKinds() { var k = ['jens']; if (TK) k.push('escolar'); if (YK && yuukiImg && ready(yuukiImg)) k.push('yuuki'); return k; }
// (the user) the trick games (Buddha's Revenge, Rancid Milk) come from hitting a yoyo, not a face: it looks like one of
// the yoyos unlocked so far, at random (the Hitman picture until any are), and which trick game it starts is random
function trickLook() { var u = COLLECTION.filter(function (n) { return unlocked[n]; }); return u.length ? pick(u) : ''; }
// what can come out on Jens's turn (the user): Jens, Escolar, Yuuki, Buddha's Revenge and Rancid Milk, each as likely
// as the others (where its game is here). (the user, 2026-12-19) The trick games have their own simple pictures, not
// yoyos: a Buddha face (kind 'buddha') starts Buddha's Revenge, a glass of milk with the milk sloshing in it (kind
// 'milk') starts Rancid Milk. (The flying yoyo, kind 'gold', isn't sent out now.)
function specialKinds() { var k = faceKinds(); if (TK) k.push('gold'); if (RK) k.push('milk'); return k; }   // (the user: back to the yoyo for Buddha's Revenge; the Buddha face, kind 'buddha', isn't sent out)
function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
// Jens, Escolar or the Hitman yoyo, coming in from one side and weaving across the top of the sky
function special(kind) {
  var p = progress(), side = Math.random() < 0.5 ? -1 : 1, t, game = '';
  if (kind === 'buddha')   // a simple Buddha face, drifting across like the glass
    t = { kind: 'buddha', r: GOLD.r, x: side < 0 ? -50 : W + 50, y0: rand(90, 260), vx: -side * rand(250, 320) * (1 + p * 0.3),
      vy: 0, amp: rand(20, 45), fr: rand(2, 3.2), ph: rand(0, 6) };
  else if (kind === 'milk')   // (the user) a glass of milk, floating across with the milk sloshing in it: Rancid Milk
    t = { kind: 'milk', r: GOLD.r, x: side < 0 ? -50 : W + 50, y0: rand(90, 260), vx: -side * rand(240, 310) * (1 + p * 0.3),
      vy: 0, amp: rand(20, 45), fr: rand(2, 3.2), ph: rand(0, 6) };
  else if (kind === 'gold')   // the Hitman yoyo: a little slower than Jens
    t = { kind: 'gold', r: GOLD.r, x: side < 0 ? -50 : W + 50, y0: rand(90, 260), vx: -side * rand(260, 340) * (1 + p * 0.3),
      vy: 0, amp: rand(25, 55), fr: rand(2.5, 4), ph: rand(0, 6), look: trickLook() };
  else
    t = { kind: kind, r: JENS.r, x: side < 0 ? -50 : W + 50, y0: rand(70, 250), vx: -side * rand(330, 430) * (1 + p * 0.3),
      vy: 0, amp: rand(30, 70), fr: rand(3, 5), ph: rand(0, 6) };
  t.y = t.y0; t.age = 0; t.frame0 = Math.floor(rand(0, PRIM.frames)); if (game) t.game = game;
  s.targets.push(t);
}
function spawn() {
  var p = progress(), side = Math.random() < 0.5 ? -1 : 1, t;
  var already = anySpecial();
  // Jens, Escolar, Yuuki, Buddha's Revenge and Rancid Milk: all as likely as each other (the user), one roll for them all
  if (!already && Math.random() < JENS.chance + GOLD.chance) { special(pick(specialKinds())); return; }
  if (Math.random() < 0.3) {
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
  if (t.kind === 'jens' || t.kind === 'escolar' || t.kind === 'yuuki' || t.kind === 'gold' || t.kind === 'milk' || t.kind === 'buddha') t.y = t.y0 + Math.sin(t.age * t.fr + t.ph) * t.amp;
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
  // Jens and Escolar keep their own multiplier; the Hitman yoyo has none
  var m = s.shotHits, face = t.kind === 'jens' || t.kind === 'escolar' || t.kind === 'yuuki';
  var mult = face ? m : t.kind === 'gold' || t.kind === 'milk' || t.kind === 'buddha' ? 1 : (m > 1 ? Math.pow(2, m) : 1);
  var pts = face ? JENS.pts * mult : t.kind === 'gold' || t.kind === 'milk' || t.kind === 'buddha' ? GOLD.pts : PRIM.pts * mult;
  s.score += pts;
  floatText('+' + fmt(pts) + (mult > 1 ? '  ×' + mult : ''), t.x, t.y);
  if (m === 2) s.banner = { text: 'DOUBLE ZIP!', t: 0 };
  else if (m === 3) s.banner = { text: 'TRIPLE ZIP!', t: 0 };
  else if (m > 3) s.banner = { text: 'ZIP ×' + m + '!', t: 0 };
  if (t.kind === 'prim') { s.shotPrims = (m === 1 ? 0 : s.shotPrims || 0) + 1; if (s.shotPrims >= GRAIL.prims && !PRACTICE) toUnlock('goodevil'); }   // (the Grail)
  else if (m === 1) s.shotPrims = 0;
  if (m === 3 && !PRACTICE) { s.beeRun = (s.beeRun || 0) + 1; if (s.beeRun >= BEE.run) toUnlock('bumblebee'); }
  burst(t);
  if (face || t.kind === 'gold' || t.kind === 'milk' || t.kind === 'buddha') SFX.jens(); else SFX.pop(m);
  // a TRIPLE ZIP (or more) of primordials brings out Jens, Escolar or the Hitman yoyo (one at random), if none is
  // on the way already
  if (m === 3 && t.kind === 'prim' && !s.combo && !s.trick && s.mode === 'play' && !anySpecial())
    special(pick(specialKinds()));
  if (s.combo || s.trick) return;
  if (t.kind === 'jens') startCombo();
  else if (t.kind === 'escolar') startTrick('escolar');
  else if (t.kind === 'yuuki') startTrick('yuuki');
  else if (t.kind === 'gold') { var lg = t.game ? null : pickTrickGame(); if (lg) startTrick('lab', lg); else startTrick(t.game || 'buddha'); }
  else if (t.kind === 'milk') startTrick('rancid');
  else if (t.kind === 'buddha') startTrick('buddha');
}

// a trick's time reward: added to the clock, and counted for Addiction
function addTime(sec) { s.time += sec; s.gained = (s.gained || 0) + sec; if (s.gained >= ADDICT.secs && !PRACTICE) toUnlock('addiction'); }
// a yoyo won: announced as soon as no trick is on (in the order they came)
function toUnlock(n) { if (unlocked[n]) return; s.toUnlock = s.toUnlock || []; if (s.toUnlock.indexOf(n) < 0) s.toUnlock.push(n); }
// 888 07: "an 8" on three different characters in one game. Two quadruples (or better) on Jens, Escolar or Yuuki
// Slack make an 8 there (4 + 4); reaching round 8 of Buddha's Revenge is the Hitman's 8
function countQuad(kind, w) {
  if (w < 4 || unlocked.y888) return;
  s.quads = s.quads || {}; s.quads[kind] = (s.quads[kind] || 0) + 1;
  if (s.quads[kind] >= Y888.quads) gotEight(kind);
}
function gotEight(kind) {
  if (unlocked.y888) return;
  s.eights = s.eights || {}; s.eights[kind] = true;
  if (Object.keys(s.eights).length >= 3) toUnlock('y888');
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
  countQuad('jens', c.wraps);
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
    // three Jens quintuples in one game: the Wooly Marmot (announced once the combo's over)
    if (c.wraps === 5) { s.jensQuins = (s.jensQuins || 0) + 1; if (s.jensQuins >= MARMOT.quins && !unlocked.marmot) c.unlocks = 'marmot'; }
    c.sub = '+' + fmt(bonus) + '   ·   Jens worth ' + fmt(JENS.pts * c.wraps);
    var extra = TRICK_TIME[c.wraps] || 0;
    if (extra) { addTime(extra); c.sub += '   ·   +' + extra + ' sec'; }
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
      if (c.unlocks) { unlockYoyo(c.unlocks); s.unlock = { t: 0, name: c.unlocks }; SFX.win(5); }
      s.zoom = 1; s.combo = null; s.yoState = 'rest'; s.yo = { x: REST.x, y: REST.y };
      s.hitShots++; s.spawnT = 0.5;
      if (keys.up) s.needRelease = true;
    }
  }
}
/* ---------- the string-trick mini games (js/zip-trick.js) ---------- */
// Two of them, each started by its own rare target. Both clear the sky, freeze the clock and zoom in like Jens, with
// the yoyo going back into his trapeze as he grows.
// ESCOLAR (Escolar's face, which turns up as often as Jens): two Jens power bars (see the Escolar section). The first
//   rises and falls while he holds the trapeze, and its stop throws the trick: the breakaway into the 1.5 mount, then
//   Green Triangle; quadruple or better there earns a second bar in the Green Triangle mount, for the Eiffel Tower.
//   It pays as the Jens trick of the better level. Below double the string snags.
// BUDDHA'S REVENGE (the Hitman yoyo, rarer): the arrow game, endless. Once he's full size the yoyo breaks away and
//   Buddha's Revenge plays round and round through the 1.5 mount. Red discs sit at random places on the yoyo's path
//   (never overlapping), each with an arrow the way the yoyo is going there, and a red ring closes on each one as the
//   yoyo gets there: press that arrow as it closes.
//   Every round is faster, with more discs and less time, and pays more. A wrong arrow, a press too early or a miss
//   snags the string and ends it.
var TRICK_COL = [COL.yellow, 'rgb(40, 214, 60)', 'rgb(242, 32, 15)'];   // the tricks' title colours
var ESC_NAMES = { 2: 'DOUBLE!', 3: 'TRIPLE!', 4: 'QUADRUPLE!', 5: 'QUINTUPLE!' };
// the second bar's levels, named for the multiplier they give the Eiffel Tower (same timing as the Jens levels)
var EIFFEL_NAMES = { 3: 'DOUBLE!', 4: 'TRIPLE!', 5: 'QUADRUPLE!' };
// seconds Escolar adds to the clock, from his first bar's level only
var ESC_TIME = { 2: 1, 3: 2, 4: 3, 5: 4 };   // (from the first bar only: double 1 s up to quintuple 4 s, as the user set)
// practice: a page that sets window.ZIP_TRICK_ONLY to 'escolar' or 'buddha' (zip-lab/minigame.html, zip-lab/buddha.html)
// plays only that mini game, again and again
var PRACTICE = (TK && (window.ZIP_TRICK_ONLY === 'escolar' || window.ZIP_TRICK_ONLY === 'buddha')) || (YK && window.ZIP_TRICK_ONLY === 'yuuki') || (RK && window.ZIP_TRICK_ONLY === 'rancid') ? window.ZIP_TRICK_ONLY : '';
// the stretches of the tricks' own time: the breakaway into the 1.5 mount, the rest of Buddha's Revenge (back into 1.5),
// Green Triangle, Eiffel Tower
var TK_M15 = 0;
if (TK) for (var tj = 0; tj < TK.STEPS.length; tj++) if (TK.STEPS[tj].name.indexOf('1.5 mount') === 0) { TK_M15 = TK.starts[tj]; break; }
var TK_T = TK ? { b: TK.TRICKS[0].end, ga: TK.starts[TK.TRICKS[1].a], gb: TK.TRICKS[1].end, ea: TK.starts[TK.TRICKS[2].a], eb: TK.TRICKS[2].end } : {};
// seconds for the yoyo to come off the trapeze onto the breakaway's path
var LEAVE = 0.3;
// Buddha's Revenge's rounds: speed (the trick's own time per second), discs (at most 7: more don't fit on the path
// without overlapping), the press window either side of a ring
// closing (seconds; PERFECT in the middle part of it), how early the ring shows, and the points (each times the round).
// The first round is gentler (slower, fewer discs, twice the window), as in the first version of the game.
function bRound(n) {
  var k = n - 1;
  var R = { rate: Math.min(1.2 + 0.15 * k, 2.6), discs: Math.min(4 + n, 7), good: Math.max(0.09, 0.17 - 0.008 * k),
    lead: Math.max(0.6, 0.9 - 0.03 * k), perfect: 100 * n, ok: 50 * n, bonus: 500 * n };
  if (n === 1) { R.rate = 1.1; R.discs = 4; R.good = 0.22; R.lead = 1.0; }
  return R;
}
var BR = { early: 0.4, perfect: 0.5, gap: 0.38, disc: 24, ring: 64 };   // perfect: the share of the window that's PERFECT   // early: presses sooner than this before a ring closes don't count
function startTrick(type, lab) {
  for (var i = 0; i < s.targets.length; i++) { var o = s.targets[i]; if (!o.dead) { o.dead = true; puff(o); } }
  s.banner = null;
  s.trick = { type: type, phase: 'run', seg: type === 'escolar' || type === 'yuuki' ? 'trapeze' : 'hold', t: 0, grow: 0, from: { x: s.yo.x, y: s.yo.y }, lt: LEAVE,
    tt: 0, bar: false, bt: 0, level: 0, stopped: -1, st: 0, wraps: -1, title: '', sub: '', ann: null, pts: 0, round: 1 };
  if (type === 'buddha') { s.trick.hits = bHits(1); s.trick.hit = 0; s.trick.next = bHits(2, s.trick.hits, 1); }
  if (type === 'lab') {   // a Trick Laboratory mini game: its name and credits as he grows
    var c0 = s.trick; c0.lab = lab; c0.sc = labScene(c0, 0); c0.hits = labHits(c0, 1); c0.hit = 0; c0.next = labHits(c0, 2, c0.hits);
    pop(String(lab.name).toUpperCase(), 'Invented by ' + lab.inventor, COL.yellow, 2.6, 'Animation credit: ' + lab.user);
  }
  if (type === 'rancid' && RMODE === 'bar') { s.trick.hits = rHits(1); s.trick.hit = 0; s.trick.next = []; s.trick.flaw = false; s.trick.glass = 0; s.trick.shown = 0; s.trick.sourShown = 0; }
  else if (type === 'rancid') { s.trick.hits = rHits(1); s.trick.hit = 0; s.trick.next = RMODE === 'drops' ? [] : rHits(2, s.trick.hits, 1); s.trick.flaw = false; s.trick.glass = 0; }
  s.yoState = 'combo';
  SFX.combo();
}
// off the trapeze and into the trick
function trickLeave() {
  var c = s.trick;
  c.seg = c.type === 'escolar' ? 'throw' : 'loop'; c.tt = c.type === 'escolar' ? TK.ESC_THROW.a : 0; c.lt = 0;
  c.leaveFrom = { x: s.yo.x, y: s.yo.y };
  SFX.loop();
}
// the yoyo at a point of the trick, easing in from the trapeze for its first moments
function trickAt(pic, dt) {
  var c = s.trick, p = tkPt(pic);
  if (c.lt < LEAVE) { c.lt += dt; p = lerpPt(c.leaveFrom, p, ease(c.lt / LEAVE)); }
  s.yo = p;
}
// the end of a run: a title (the points are already on the score)
function trickEnd(title, sub, color) {
  var c = s.trick;
  c.phase = 'result'; c.t = 0; c.title = title; c.sub = sub; c.tcol = color; c.bar = false;
}
function trickSnag(title, sub) {
  var c = s.trick;
  c.phase = 'snag'; c.t = 0; c.from = { x: s.yo.x, y: s.yo.y }; c.ann = null; c.bar = false; c.endTitle = title; c.endSub = sub;
  c.dropped = true;
  SFX.nothing();
}
function pop(text, line2, color, len, line3) { s.trick.ann = { text: text, pts: line2 || '', sub: line3 || '', color: color, t: 0, len: len }; }

/* -- Escolar -- */
// Two bars. The first, while he holds the trapeze, throws the trick: below double the string snags; double or triple
// is Green Triangle; quadruple or quintuple also gets a second bar once the yoyo is in the Green Triangle mount (where
// it swings slightly). The second needs quadruple or better for the Eiffel Tower; otherwise it stays in Green Triangle.
// The first bar pays as the Jens trick of its level (when Green Triangle lands); the second, if it's a quadruple or
// better, multiplies that (ESC.eiffel); the time is added once, from the first bar.
// combo: the least first-bar level for the second bar; goEiffel: the least second-bar level for the Eiffel Tower;
// eiffel: what it multiplies the Green Triangle's score by (2x triple, 3x quadruple, 4x quintuple); bail: the yoyo's swing back into the trapeze
// when the second bar misses it (picture pixels from the Green Triangle mount out wide to the right and round, the
// trapeze last) and its seconds
var ESC = { combo: 4, goEiffel: 3, eiffel: { 3: 2, 4: 3, 5: 4 }, whooshGap: 0.45, sway: 6, swayArm: 300, swayPeriod: 1.6,
  bail: [[860, 900], [1010, 760], [1030, 590], [920, 470], [760, 520], [640, 680]], bailT: 1.1 };
function escLevel(level) {
  var err = level < 0 ? 1 : 1 - level;
  return err <= COMBO.quint ? 5 : err <= COMBO.quad ? 4 : err <= COMBO.triple ? 3 : err <= COMBO.double ? 2 : 0;
}
function escBarUp() { var c = s.trick; c.bar = true; c.bt = 0; c.level = 0; }
// ↑ stops a bar (or it runs out)
function escStop() {
  var c = s.trick, w = escLevel(c.level);
  c.stopped = Math.max(0, c.level); c.st = 0; c.bar = false;
  SFX.press();
  if (c.seg === 'trapeze') {
    c.wraps = w; countQuad('escolar', w);
    if (!w) escMiss();
    else trickLeave();
  } else {
    // the second bar, in the Green Triangle mount
    c.wraps2 = w; countQuad('escolar', w);
    c.go = w >= ESC.goEiffel ? 'eiffel' : 'stay';
    floatText(w >= ESC.goEiffel ? EIFFEL_NAMES[w] : w ? 'NOT ENOUGH' : 'TOO LOW', BAR.cx, BAR.y - 26);
    if (c.go === 'eiffel') SFX.loop();
  }
}
// below double on the first bar (or no press): the Jens combo's miss, exactly. From the trapeze the yoyo makes one loop
// round his pointing hand and comes down on top of it, and that's NOTHING
function escMiss() {
  var c = s.trick;
  c.seg = 'miss'; c.mt = 0;
  c.miss = { loops: 0, wraps: 0, orbit: COMBO.wrapTime * 1.3 };
  c.miss.dur = c.miss.orbit + COMBO.landTime;
  SFX.loop();
}
// the first bar pays when Green Triangle lands, as the Jens trick of its level would
function escPay1() {
  var c = s.trick, w = c.wraps, p = ESCOLAR.pts * (w - 1);
  if (c.paid1) return p;   // already on the score: just what it was
  c.paid1 = true; s.score += p;
  floatText('+' + fmt(p), s.yo.x, s.yo.y - 30);
  return p;
}
// what Escolar is worth: his 3,000 and the run's bonus
function escWorth(bonus) { return 'Escolar worth ' + fmt(ESCOLAR.pts + bonus); }
// the run ends: Green Triangle pays as the Jens trick of the first bar's level would; the Eiffel Tower multiplies that
// (x2 for a quadruple on the second bar, x3 for a quintuple); the time comes once, from the first bar
function escLand(last) {
  var c = s.trick, n = last === 'eiffel' ? 2 : 1, extra = ESC_TIME[c.wraps] || 0;
  var p1 = escPay1(), total = p1, line, combo = '';
  if (n === 2) {
    if (c.wraps === 5 && c.wraps2 === 5 && !unlocked.freehand) c.unlocks = 'freehand';   // a quintuple on both bars: the Freehand 1
    var m = ESC.eiffel[c.wraps2], more = p1 * (m - 1);
    total = p1 * m; s.score += more; floatText('+' + fmt(more), s.yo.x, s.yo.y - 30);
    line = EIFFEL_NAMES[c.wraps2] + '  +' + fmt(total) + '   ·   ' + escWorth(total); combo = m + 'x Combo';
  } else line = ESC_NAMES[c.wraps] + '  +' + fmt(p1) + '   ·   ' + escWorth(p1);
  if (extra && !PRACTICE) addTime(extra);
  SFX.land(); SFX.win(n === 2 ? c.wraps2 : c.wraps);
  if (extra) line += '   ·   +' + extra + ' sec';
  pop(TK.TRICKS[n].name + '!', line, TRICK_COL[n], TRICK.result + TRICK.shrink, combo);   // the combo on its own line, in the trick's red
  trickEnd('', '');
}
// the second bar missed quadruple: the yoyo pops out of the Green Triangle mount, swings out wide to the right and
// round, and drops back into his trapeze: SO CLOSE. The first bar's points stay.
function escBail() {
  var c = s.trick;
  c.ann = null; c.seg = 'bail'; c.bt2 = 0;
  var pts = [c.mount].concat(ESC.bail.map(function (a) { return { x: a[0], y: a[1] }; }), [TRAPEZE]);
  c.bailAt = catmullAt(pts);
  SFX.nothing();
}
// a smooth curve through points, u from 0 to 1 (evenly by point)
function catmullAt(pts) {
  var n = pts.length - 1;
  return function (u) {
    var f = Math.max(0, Math.min(1, u)) * n, i = Math.min(Math.floor(f), n - 1), t = f - i;
    var p0 = pts[Math.max(i - 1, 0)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(i + 2, n)];
    function c(a, b, cc, d) { return 0.5 * (2 * b + (-a + cc) * t + (2 * a - 5 * b + 4 * cc - d) * t * t + (-a + 3 * b - 3 * cc + d) * t * t * t); }
    return { x: c(p0.x, p1.x, p2.x, p3.x), y: c(p0.y, p1.y, p2.y, p3.y) };
  };
}
function escBailLand() {
  var c = s.trick, extra = ESC_TIME[c.wraps] || 0;
  if (extra && !PRACTICE) addTime(extra);
  SFX.land();
  trickEnd('SO CLOSE!', 'No multiplier' + (extra ? '   ·   +' + extra + ' sec' : ''), COL.yellow);
}
// the slight swing in the Green Triangle mount (from high above it, starting from the middle)
function escSwayAngle(rt) { return Math.sin(2 * Math.PI * rt / ESC.swayPeriod); }
function escSway(c) {
  var a = ESC.sway * Math.PI / 180 * escSwayAngle(c.rt);
  return { x: c.mount.x + ESC.swayArm * Math.sin(a), y: c.mount.y - ESC.swayArm * (1 - Math.cos(a)) };
}
function updateEscolar(dt) {
  var c = s.trick;
  // the first bar comes up as in the Jens combo, while he holds the trapeze
  if (!c.bar && c.wraps < 0 && c.t >= COMBO.grow) escBarUp();
  if (c.bar) {
    c.bt += dt;
    var q = (c.bt / COMBO.barPeriod) % 1;
    c.level = q < 0.5 ? q * 2 : 2 - q * 2;          // up, then back down
    if (c.bt >= COMBO.barTimeout) { c.level = -1; escStop(); if (c.phase !== 'run') return; }
  }
  // its speed: the tricks' own, except the swing in the 1.5 mount at the start of Green Triangle, which plays at the
  // pace of Buddha's Revenge's first round so it looks the same (slowing as the throw comes into the mount); it eases
  // between the two
  var swing = (c.seg === 'throw' && c.tt > TK.ESC_THROW.m15 - 0.5) || (c.seg === 'green' && c.tt < c.gA + TK.GSW_T);
  var want = swing ? bRound(1).rate : TK.TRICKS[1].rate;
  c.rate = c.rate === undefined ? want : c.rate + (want - c.rate) * Math.min(1, dt * 7);
  var rate = c.rate;
  // the Jens trick's whoosh, in Green Triangle and the Eiffel Tower, as the yoyo sweeps through the bottom of a swing
  // (where it's lowest and fastest), never two closer than ESC.whooshGap seconds
  if ((c.seg === 'green' || c.seg === 'eiffel') && c.phase === 'run') {
    var wy = TK.posAt(c.tt).y;
    if (c.whY !== undefined) {
      var down = wy > c.whY + 0.01;
      if (c.whDown && !down && wy < c.whY - 0.01 && c.t - (c.whT || -9) >= ESC.whooshGap) { SFX.loop(); c.whT = c.t; }
      if (Math.abs(wy - c.whY) > 0.01) c.whDown = down;
    }
    c.whY = wy;
  }
  if (c.seg === 'bail') {
    c.bt2 += dt;
    var bu = Math.min(1, c.bt2 / ESC.bailT), be = 1 - (1 - bu) * (1 - bu);
    s.yo = tkPt(c.bailAt(be));
    if (bu >= 1 && c.phase === 'run') escBailLand();
    return;
  }
  if (c.seg === 'miss') {
    c.mt += dt;
    s.yo = trickPos(c.miss, Math.min(c.mt, c.miss.dur)).p;
    if (c.mt >= c.miss.dur) { SFX.land(); SFX.nothing(); trickEnd('NOTHING', 'Escolar stays at ' + fmt(ESCOLAR.pts), COL.yellow); c.missed = true; }
    return;
  }
  if (c.seg === 'throw') {
    // the breakaway into the 1.5 mount, and on into Green Triangle
    c.tt += dt * rate;
    trickAt(TK.posAt(Math.min(c.tt, TK.ESC_THROW.m15)), dt);
    // into Green Triangle (it starts with its swing to the right): always the short one (no big loop round both hands)
    if (c.tt >= TK.ESC_THROW.m15) { c.seg = 'green'; c.gA = TK.GREEN_SHORT.a; c.gB = TK.GREEN_SHORT.end; c.tt = c.gA; }
  } else if (c.seg === 'green') {
    c.tt += dt * rate;
    trickAt(TK.posAt(Math.min(c.tt, c.gB)), dt);
    if (c.tt >= c.gB) {
      c.tt = c.gB;
      if (c.wraps >= ESC.combo) {
        // in the Green Triangle mount: its name pops up, and the second bar for the Eiffel Tower
        var p1 = escPay1(); SFX.land(); SFX.win(c.wraps);
        pop(TK.TRICKS[1].name + '!', ESC_NAMES[c.wraps] + '  +' + fmt(p1) + '   ·   ' + escWorth(p1), TRICK_COL[1], 1e9, 'Combo multiplier');
        c.seg = 'wait'; c.rt = 0; c.mount = TK.posAt(c.gB); c.go = ''; escBarUp();
      } else escLand('green');
    }
  } else if (c.seg === 'wait') {
    // swinging slightly in the mount; once the second bar is stopped it goes (from the middle of a swing) or stays
    var was = escSwayAngle(c.rt);
    c.rt += dt;
    s.yo = tkPt(escSway(c));
    var mid = c.rt < dt * 1.5 || (was > 0) !== (escSwayAngle(c.rt) > 0);
    if (c.go === 'stay' && mid) { s.yo = tkPt(c.mount); escBail(); }
    else if (c.go === 'eiffel' && mid) { c.ann = null; c.seg = 'eiffel'; c.tt = TK_T.ea; }
  } else if (c.seg === 'eiffel') {
    c.tt += dt * TK.TRICKS[2].rate;
    trickAt(TK.posAt(Math.min(c.tt, TK_T.eb)), dt);
    if (c.tt >= TK_T.eb) { c.tt = TK_T.eb; escLand('eiffel'); }
  }
}

/* -- Yuuki Slack -- */
// Bars, one after another. The first, while he holds the trapeze, throws the trick: double or better plays move 1 and
// one rep of move 2 (below double: the Jens miss, NOTHING). Every rep of move 2 lands back in the mount it starts from,
// so it can go again: while a rep plays, the next bar comes up, and stopping it high enough plays one more. Each bar
// needs more than the last: the second triple, the third quadruple, the fourth and every one after quintuple. Each rep
// pays as the Jens trick of its bar's level when it lands, and a second more on the clock than the rep before (the
// first 1, the second 2, and so on, up to YU_TIME_MAX in all).
var YU_BAR_X = W - 95;   // its bar's middle: further right than the other bars, clear of the yoyo's laps (which reach x 830)
// a rep's colour, from how far the run has got (the level that rep needed, as the Jens combo colours its levels): reps
// 1 and 2 yellow, rep 3 (quadruple) orange, rep 4 on (quintuple) red. Whatever the bars were stopped at.
function yuCol(rep) { var w = yuNeed(rep); return w >= 5 ? 'rgb(242, 32, 15)' : w === 4 ? 'rgb(255, 140, 20)' : COL.yellow; }
var YU_TIME_MAX = 10;   // the most seconds a Yuuki Slack run adds (the user): 1 + 2 + 3 + 4
function yuNeed(n) { return Math.min(5, n + 1); }      // the least level bar n must reach
var YU_NEED_AT = { 2: COMBO.double, 3: COMBO.triple, 4: COMBO.quad, 5: COMBO.quint };   // that level's mark, from the bar's top
function yuStop() {
  var c = s.trick, w = escLevel(c.level), need = yuNeed(c.barN);
  c.stopped = Math.max(0, c.level); c.st = 0; c.bar = false;
  SFX.press();
  countQuad('yuuki', w);
  if (c.barN === 1) {
    c.wraps = w;
    if (w < need) { escMiss(); return; }
    c.levels = [w]; c.seg = 'm1'; c.tt = YK.m1a; c.pts = 0; SFX.loop();
  } else {
    c.next = w >= need ? w : 0;
    floatText(w >= need ? ESC_NAMES[w] : w ? 'NOT ENOUGH' : 'TOO LOW', YU_BAR_X, BAR.y - 40);
  }
}
// the next bar, for the rep after this one
function yuBar() { var c = s.trick; c.barN++; c.next = -1; escBarUp(); }
function yuWorth(bonus) { return 'Yuuki worth ' + fmt(YUUKI.pts + bonus); }
// a rep lands: it pays; then on into the next, or the end
function yuLand(over) {
  var c = s.trick, w = c.levels[c.rep - 1], p = YUUKI.pts * (w - 1), sec = Math.max(0, Math.min(c.rep, YU_TIME_MAX - (c.secs || 0)));
  c.pts += p; s.score += p; floatText('+' + fmt(p), s.yo.x, s.yo.y - 30);
  c.secs = (c.secs || 0) + sec; if (!PRACTICE) addTime(sec);
  SFX.land(); SFX.win(w);
  if (c.bar) { c.level = -1; yuStop(); }   // its bar wasn't stopped in time
  if (c.next > 0) {
    c.levels.push(c.next); c.rep++; c.later = true; c.tt = YK.p2a + over;
    if (c.rep >= GENESIS.rep && !unlocked.genesis) c.unlocks = 'genesis';   // (announced when the run's over)
    pop('REP ' + c.rep, ESC_NAMES[w] + '  +' + fmt(p) + (sec ? '   ·   +' + sec + ' sec' : ''), yuCol(c.rep), 1.1);
    yuBar(); SFX.loop();
    return;
  }
  var extra = c.secs;
  c.tt = YK.p2b;
  trickEnd('YUUKI SLACK!', c.rep + (c.rep === 1 ? ' rep' : ' reps') + '   ·   +' + fmt(c.pts) + '   ·   ' + yuWorth(c.pts) + (extra ? '   ·   +' + extra + ' sec' : ''), yuCol(c.rep));
}
function updateYuuki(dt) {
  var c = s.trick;
  // the first bar comes up as in the Jens combo, while he holds the trapeze
  if (!c.bar && c.wraps < 0 && c.t >= COMBO.grow) { c.barN = 0; yuBar(); }
  if (c.bar) {
    c.bt += dt;
    var q = (c.bt / COMBO.barPeriod) % 1;
    c.level = q < 0.5 ? q * 2 : 2 - q * 2;          // up, then back down
    if (c.bt >= COMBO.barTimeout) { c.level = -1; yuStop(); if (c.phase !== 'run') return; }
  }
  if (c.seg === 'miss') {
    c.mt += dt;
    s.yo = trickPos(c.miss, Math.min(c.mt, c.miss.dur)).p;
    if (c.mt >= c.miss.dur) { SFX.land(); SFX.nothing(); trickEnd('NOTHING', 'Yuuki stays at ' + fmt(YUUKI.pts), COL.yellow); c.missed = true; }
    return;
  }
  if (c.seg === 'm1') {
    // move 1, from the trapeze into the mount, straight on into the first rep (and up comes the second bar)
    c.tt += dt * YK.rate(c.tt);
    if (c.tt >= YK.m1b) { c.seg = 'rep'; c.rep = 1; c.later = false; c.tt = YK.p2a + (c.tt - YK.m1b); yuBar(); }
  } else if (c.seg === 'rep') {
    // a later rep's dip is a touch quicker (it comes into it faster)
    var r = YK.pace * (c.later && c.tt < YK.dipEnd ? YK.dipT / YK.dip2T : 1);
    c.tt += dt * r;
    if (c.tt >= YK.p2b) { yuLand(c.tt - YK.p2b); if (c.phase !== 'run') { s.yo = tkPt(YK.DON); return; } }
  } else return;
  var Y = YK.at(c.tt, c.later).yo;
  s.yo = tkPt(Y);
  // a whoosh as the yoyo sweeps through the bottom of a swing, never two closer than ESC.whooshGap seconds
  if (c.whY !== undefined) {
    var down = Y.y > c.whY + 0.5;
    if (c.whDown && !down && Y.y < c.whY - 0.5 && c.t - (c.whT || -9) >= ESC.whooshGap) { SFX.loop(); c.whT = c.t; }
    if (Math.abs(Y.y - c.whY) > 0.5) c.whDown = down;
  }
  c.whY = Y.y;
}

/* -- Buddha's Revenge -- */
// a round's discs: at random moments of the trick (different every round), at least BR.gap seconds apart, clear of
// its start and its landing; each on the yoyo's path where the yoyo will be then, its arrow the way the yoyo is going
// there. No two of a round's discs overlap: the spots are drawn again until they're all far enough apart.
var KEYS4 = ['left', 'right', 'up', 'down'];
// the arrow for the way the yoyo is going at trick time t (whichever of across or up/down it's mostly doing)
function headingKey(t) {
  var a = TK.posAt(t - 0.03), b = TK.posAt(t + 0.03), dx = b.x - a.x, dy = b.y - a.y;
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
}
// the least distance between two discs' middles, in picture pixels: two discs across (at the trick's zoom) and a gap
var DISC_APART = (2 * BR.disc + 10) / (PIC.s * COMBO.zoom);
// before: the round before's discs (with its number), so the first of these keep clear of its last ones, which can be on
// screen with them (the next round's discs show faintly as they come up, even before it starts)
function bHits(n, before, nb) {
  var R = bRound(n), t0 = (n === 1 ? 0 : TK_M15) + 0.6, t1 = TK_T.b - 0.35, gap = BR.gap * R.rate, count = R.discs;
  function spread(k) {
    var slack = t1 - t0 - (k - 1) * gap, u = [];
    for (var i = 0; i < k; i++) u.push(Math.random() * slack);
    u.sort(function (a, b) { return a - b; });
    return u.map(function (v, i) { var t = t0 + v + i * gap; return { t: t, at: TK.posAt(t) }; });
  }
  function apart(hs) {
    for (var i = 0; i < hs.length; i++) for (var j = i + 1; j < hs.length; j++)
      if (Math.hypot(hs[i].at.x - hs[j].at.x, hs[i].at.y - hs[j].at.y) < DISC_APART) return false;
    // and clear of the round before's last discs (its final two seconds) for this one's first ones (its first two)
    if (before) for (var p = 0; p < before.length; p++) {
      if ((TK_T.b - before[p].t) / bRound(nb).rate > 2) continue;
      for (var q = 0; q < hs.length; q++) if ((hs[q].t - TK_M15) / R.rate <= 2 && Math.hypot(before[p].at.x - hs[q].at.x, before[p].at.y - hs[q].at.y) < DISC_APART) return false;
    }
    return true;
  }
  while (count > 1 && t1 - t0 - (count - 1) * gap < 0) count--;
  var hs = null;
  // try a good many times; if a round really can't fit that many apart, it gets one fewer
  for (var k = count; k >= 1 && !hs; k--) for (var tries = 0; tries < 300; tries++) { var h = spread(k); if (apart(h)) { hs = h; break; } }
  return hs.map(function (h) { h.key = headingKey(h.t); return h; });
}
function bKey(k) {
  var c = s.trick, R = (c.type === 'rancid' ? rRound : c.type === 'lab' ? labRound : bRound)(c.round), h = c.hits[c.hit];
  if (!h || c.seg !== 'loop') return;
  var d = (h.t - c.tt) / R.rate;          // seconds until its ring closes (negative: it has)
  var milk = c.type === 'rancid' && RMODE === 'drops';
  if (d > R.good) { if (d <= BR.early) { floatText(milk ? 'SPILLED' : 'TOO EARLY', s.yo.x, s.yo.y - 30); if (milk) { milkFall(h); c.hit++; c.flaw = true; } else bOver(); } return; }
  if (k !== h.key) { floatText(milk ? 'SPILLED' : 'WRONG WAY', s.yo.x, s.yo.y - 30); if (milk) { milkFall(h); c.hit++; c.flaw = true; } else bOver(); return; }
  var perfect = Math.abs(d) <= R.good * BR.perfect, p = h.ing ? (perfect ? SOUR_PTS.perfect : SOUR_PTS.good) : perfect ? R.perfect : R.ok;
  if (!perfect) c.flaw = true;
  if (milk) { c.glass += perfect ? MG.perfect : MG.good; milkFly(h, perfect ? MG.perfect : MG.good); }
  c.pts += p; s.score += p; c.hit++;
  var q = tkPt(h.at); floatText((h.ing ? h.ing.name + (perfect ? '! +' : ' +') : perfect ? 'PERFECT +' : 'GOOD +') + fmt(p), q.x, q.y - 20);
  if (milk) SFX[h.ing ? h.ing.snd : 'plip'](); else SFX.loop();
}
// the end: a second on the clock for every round got past (reach round N, get N - 1 seconds), at most BR_TIME_MAX (the user: 7)
var BR_TIME_MAX = 7;
function bOver() {
  var c = s.trick, extra = Math.min(BR_TIME_MAX, c.round - 1);
  if (extra > 0 && !PRACTICE) addTime(extra);
  trickSnag('SNAGGED!', (c.type === 'lab' ? String(c.lab.name) + '   ·   ' : '') + 'Round ' + c.round + '   ·   ' + fmt(c.pts) + ' points' + (extra > 0 ? '   ·   +' + extra + ' sec' : ''));
}
function updateBuddha(dt) {
  var c = s.trick, R = bRound(c.round);
  // full size: the trick starts, swinging down from where it's held
  if (c.seg === 'hold') { if (c.grow >= TRICK.grow) { c.seg = 'loop'; c.tt = 0; SFX.loop(); } return; }
  c.tt += dt * R.rate;
  trickAt(TK.posAt(Math.min(c.tt, TK_T.b)), dt);
  var h = c.hits[c.hit];
  if (h && (c.tt - h.t) / R.rate > R.good) { floatText('MISS', s.yo.x, s.yo.y - 30); bOver(); return; }
  if (c.tt >= TK_T.b) {
    // back in the 1.5 mount: the round's bonus, and straight round again, faster
    c.pts += R.bonus; s.score += R.bonus;
    c.round++;
    // (unlocks are announced, and his yoyo switched, when it's over)
    if (c.round >= HITMAN.round && !unlocked.hitman) c.unlocks = 'hitman';
    if (c.round >= 8) gotEight('buddha');
    if (c.round >= DARK.round && !unlocked.darkmagic) { if (c.unlocks === 'hitman') unlockYoyo('hitman'); c.unlocks = 'darkmagic'; }
    pop('ROUND ' + c.round, "BUDDHA'S REVENGE  +" + fmt(R.bonus), COL.yellow, 1.2);
    SFX.land(); SFX.win(Math.min(5, 1 + c.round));
    c.tt = TK_M15 + (c.tt - TK_T.b); c.hits = c.next; c.hit = 0; c.next = bHits(c.round + 1, c.hits, c.round);
  }
}

/* -- Trick Laboratory mini games (the user, 2026-12-21) -- */
// Approved Trick Library tricks the owner made a mini game for (on the buddha-1v1 Worker: /lab/games): the trick
// played with js/trick-player.js; the owner's cues are a POOL of disc spots, and each round picks some at random by
// Buddha's Revenge's rules and density; otherwise Buddha's Revenge's game exactly (rounds faster and tighter, the same
// windows, points, snag and time). Round 1 plays any intro and the loop; later rounds the loop (the whole trick when
// none is marked), straight on if its end lines up with its start, else with a quick ease back. They share the flying yoyo with Buddha's Revenge: hitting it
// starts one of them at random. In the arcade only (behind the dev gate).
var LAB_GAMES = [], LAB_BACK = 0.3;
(function () {
  if (!window.ARCADE || !window.fetch) return;
  var srv = (window.B1V1_SERVER || 'wss://buddha-1v1.tyler-vno.workers.dev/ws').replace(/^ws/, 'http').replace(/\/ws$/, '');
  fetch(srv + '/lab/games').then(function (r) { return r.json(); }).then(function (o) { ((o && o.games) || []).forEach(function (x) { LAB_GAMES.push(x); }); }).catch(function () {});
})();
function labReady(x) {
  var TP = window.TRICK_PLAYER; if (!TP || !TP.mgPick || !x || !x.game || !x.game.cues || !x.game.cues.length) return null;
  if (!x.flat) { var t = TP.convert(x.trick); if (!t) return null; x.flat = TP.flatten(t); x.dur = TP.duration(x.flat); }
  return x.dur > 0 ? x : null;
}
// the flying yoyo's game: Buddha's Revenge or one of the Lab's, each as likely (null: Buddha's Revenge)
function pickTrickGame() {
  var pool = [null]; LAB_GAMES.forEach(function (x) { if (labReady(x)) pool.push(x); });
  return TK || pool.length > 1 ? pick(pool) : null;
}
// Buddha's Revenge's rounds at the trick's own speed for round 1 (js/trick-player.js, shared with the cue editor)
function labRound(n) { var TP = window.TRICK_PLAYER, c = s.trick; return TP.mgRound(n, TP.mgSpeed(c && c.lab && c.lab.game)); }   // (the game's start speed)
function labScene(c, t) {
  var TP = window.TRICK_PLAYER, im = yoyoImgOf(yoyoNow());
  if (ready(im)) TP.setYoShape(TP.measureYo(im, im === yoyoImg));   // (the yoyo's points by the picked yoyo's own size)
  return TP.sceneAt(c.lab.flat, clamp(t, 0, c.lab.dur));
}
// a round's discs: picked at random from the owner's pool of cues, by Buddha's Revenge's rules (js/trick-player.js)
function labHits(c, n, prev) { var h = window.TRICK_PLAYER.mgPick(c.lab.flat, c.lab.game, n, prev); h.forEach(function (x) { x.at = labScene(c, x.t).yo; }); return h; }
// the loop (seconds of the trick): a to b, and whether its end lines up with its start (then no easing back)
function labLoop(c) {
  if (!c.loop) { var TP = window.TRICK_PLAYER, sp = TP.mgSpec(c.lab.game, c.lab.flat.length); c.loop = { a: sp.a / 12, b: sp.b / 12, fa: sp.a, aligned: TP.mgAligned(c.lab.flat, sp.a, sp.b) }; }
  return c.loop;
}
function updateLab(dt) {
  var c = s.trick, R = labRound(c.round), L = labLoop(c);
  if (c.seg === 'hold') { c.sc = labScene(c, 0); if (c.grow >= TRICK.grow) { c.seg = 'loop'; c.tt = 0; SFX.loop(); } return; }
  if (c.seg === 'back') {   // between rounds, if the loop's end doesn't line up with its start: the yoyo eases back to it
    c.bk += dt; var u = ease(c.bk / LAB_BACK), y0 = labScene(c, L.a);
    c.sc = window.TRICK_PLAYER.sceneOf({ f: c.lab.flat[L.fa].f, yo: lerpPt(c.backPic, y0.yo, u) });
    s.yo = tkPt(c.sc.yo);
    if (c.bk >= LAB_BACK) { c.seg = 'loop'; c.tt = L.a; }
    return;
  }
  c.tt += dt * R.rate;
  c.sc = labScene(c, Math.min(c.tt, L.b)); s.yo = tkPt(c.sc.yo);
  var h = c.hits[c.hit];
  if (h && (c.tt - h.t) / R.rate > R.good) { floatText('MISS', s.yo.x, s.yo.y - 30); bOver(); return; }
  if (c.tt >= L.b) {
    // the loop done: the round's bonus, and round again from loop start (the intro only ever plays once), faster
    c.pts += R.bonus; s.score += R.bonus; c.round++;
    pop('ROUND ' + c.round, String(c.lab.name).toUpperCase() + '  +' + fmt(R.bonus), COL.yellow, 1.2);
    SFX.land(); SFX.win(Math.min(5, 1 + c.round));
    c.hits = c.next; c.hit = 0; c.next = labHits(c, c.round + 1, c.hits);
    if (L.aligned) c.tt = L.a + (c.tt - L.b);
    else { c.seg = 'back'; c.bk = 0; c.backPic = c.sc.yo; }
  }
}
function labLines(front) {
  var c = s.trick; if (!c || !c.sc) return;
  c.sc.lines.forEach(function (L) {
    if (!!L.front !== front) return;
    g.beginPath(); L.pts.forEach(function (p, j) { var q = tkPt(p); if (j) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); }); g.stroke();
  });
}

/* -- Rancid Milk -- */
// its rounds (the user): the trick never gets faster; each round has two more discs (to RR.max), the same press window
// MILK GLASS (a page setting window.ZIP_RANCID_MODE = 'drops'; the user's pick): the disc game, but the discs are milk
// drops with rings, and they fill a glass of milk: a PERFECT is a big splash (MG.perfect), a GOOD a small one; a miss, a
// wrong arrow or an early press just spills that drop (no snag). One round; a full glass earns a second round (more
// drops, a fresh glass), and that's the end.
var RMODE = window.ZIP_RANCID_MODE === 'discs' ? 'discs' : window.ZIP_RANCID_MODE === 'bar' ? 'bar' : 'drops';   // the milk glass game (the discs and power bar versions only on their lab pages)
// THE POWER BAR VERSION (the user): one bar before the trick, as in the Jens combo, decides how it goes; then the trick
// plays once by itself, pouring into the glass as it goes: double half a glass of milk, triple a full glass, quadruple a
// full glass half soured, quintuple a full glass turned all the way: RANCID MILK
var RB = { pts: { 2: 3000, 3: 6000, 4: 10000, 5: 16000 }, time: { 2: 0, 3: 2, 4: 2, 5: 5 },
  title: { 2: 'HALF A GLASS', 3: 'FULL GLASS!', 4: 'MILK HALF SOUR', 5: 'RANCID MILK!' }, milk: { 2: 0.5, 3: 1, 4: 1, 5: 1 }, sour: { 2: 0, 3: 0, 4: 0.5, 5: 1 } };
function rStop() {
  var c = s.trick, w = escLevel(c.level);
  c.stopped = Math.max(0, c.level); c.st = 0; c.bar = false; c.wraps = w;
  SFX.press();
  if (!w) { trickSnag('SPILLED!', 'Below double   ·   no milk'); return; }
  // the pours: one at each of the trick's moments (as many as the milk game's drops); the milk first, then the sour
  var n = c.hits.length, nm = RB.sour[w] ? Math.ceil(n / 2) : n, ns = n - nm;
  c.pours = c.hits.map(function (h, i) {
    var sour = i >= nm;
    return { t: h.t, sour: sour, amt: sour ? MG.cap[1] * RB.sour[w] / ns : MG.cap[0] * RB.milk[w] / nm, ing: sour ? SOUR[Math.floor(Math.random() * SOUR.length)] : null };
  });
  c.pour = 0; c.seg = 'loop'; c.tt = 0; SFX.loop();
  floatText(ESC_NAMES[w], BAR.cx, BAR.y - 26);
}
function updateRancidBar(dt) {
  var c = s.trick;
  c.st += dt;
  if (c.seg === 'hold') {
    if (c.grow < TRICK.grow) return;
    if (!c.bar && c.wraps < 0) { c.bar = true; c.bt = 0; c.level = 0; }
    if (c.bar) {
      c.bt += dt;
      var q = (c.bt / COMBO.barPeriod) % 1;
      c.level = q < 0.5 ? q * 2 : 2 - q * 2;
      if (c.bt >= COMBO.barTimeout) { c.level = -1; rStop(); }
    }
    return;
  }
  c.tt = Math.min(RK.total, c.tt + dt);
  s.yo = tkPt(RK.at(c.tt).yo);
  // each pour leaves the yoyo at its moment and arcs into the glass
  while (c.pour < c.pours.length && c.pours[c.pour].t <= c.tt) {
    var p = c.pours[c.pour++]; c.mfx = c.mfx || [];
    c.mfx.push({ k: 'arc', x0: s.yo.x, y0: s.yo.y, x1: GLASS.x + GLASS.w / 2, y1: GLASS.y + 8, t: 0, dur: 0.45, col: p.ing ? p.ing.col : '#ffffff', amt: p.amt, sour: p.sour });
    if (p.ing) { floatText(p.ing.name, s.yo.x, s.yo.y - 24); SFX.fizz(); } else SFX.plip();
  }
  updateMilkFx(dt);
  // the end, once the trick's done and the last pour is in the glass
  if (c.tt >= RK.total && !c.mfx.some(function (e) { return e.k === 'arc'; })) {
    var w = c.wraps, p2 = RB.pts[w], secs = RB.time[w];
    c.pts += p2; s.score += p2;
    if (secs && !PRACTICE) addTime(secs);
    SFX.land(); SFX.win(w);
    trickEnd(RB.title[w], ESC_NAMES[w] + '  +' + fmt(p2) + (secs ? '   ·   +' + secs + ' sec' : ''), w === 5 ? 'rgb(160, 205, 70)' : w >= 3 ? COL.yellow : '#ffffff');
  }
}
var MG = { perfect: 2, good: 1, drops: [10, 12], cap: [16, 20] };
// (the user) a full glass in round 1: round 2's drops are sour things to turn the milk rancid, each worth a lot more
// (the user: the colours vibrant)
// (the user: vibrant, but still the colour of the thing)
var SOUR = [{ name: 'ORANGE JUICE', col: 'rgb(255, 140, 0)' }, { name: 'VINEGAR', col: 'rgb(222, 160, 50)' },
  { name: 'LEMON JUICE', col: 'rgb(255, 232, 30)' }, { name: 'PICKLE JUICE', col: 'rgb(165, 210, 30)' }, { name: 'SOUR CREAM', col: 'rgb(255, 246, 214)' }];
var SOUR_PTS = { perfect: 750, good: 300 };
// (the user) a rancid milk should score at least as much as a quintuple (Jens x5: 15,000): turning the milk fully
// rancid adds this, so even the barest rancid run (a just-full glass, then just enough sour) makes about 15,500
var RANCID_BONUS = 6000;
var RANCID_TIME = { full: 2, rancid: 5 };   // seconds on the clock: a full glass (round 2 reached), a rancid milk (in all)
SOUR.forEach(function (x) { x.snd = 'fizz'; });   // (the user: all the sour things make the orange juice's fizz)
// the glass on screen (its top middle, where milk lands), and the flying milk
var GLASS = { x: W - 120, y: 150, w: 52, h: 90 };
function milkFly(h, amt) {
  var c = s.trick, q = tkPt(h.at); c.mfx = c.mfx || [];
  c.mfx.push({ k: 'arc', x0: q.x, y0: q.y, x1: GLASS.x + GLASS.w / 2, y1: GLASS.y + 8, t: 0, dur: 0.45, col: h.ing ? h.ing.col : '#ffffff', amt: amt });
}
function milkFall(h) {
  var c = s.trick, q = tkPt(h.at); c.mfx = c.mfx || [];
  c.mfx.push({ k: 'fall', x: q.x, y: q.y, vy: 0, t: 0, col: h.ing ? h.ing.col : '#ffffff' });
}
function updateMilkFx(dt) {
  var c = s.trick; if (!c.mfx) c.mfx = [];
  if (c.shown === undefined) c.shown = 0;
  c.slosh = (c.slosh || 0) * Math.exp(-dt * 2.6);
  var keep = [];
  c.mfx.forEach(function (e) {
    e.t += dt;
    if (e.k === 'arc') {
      if (e.t < e.dur) { keep.push(e); return; }
      if (e.sour) c.sourShown = (c.sourShown || 0) + e.amt; else c.shown += e.amt;
      c.slosh = Math.min(1.6, c.slosh + 1); SFX.splash();
      for (var i = 0; i < 6; i++) keep.push({ k: 'drip', x: e.x1 + (Math.random() - 0.5) * 20, y: e.y1, vx: (Math.random() - 0.5) * 120, vy: -60 - Math.random() * 110, t: 0, col: e.col });
    } else if (e.k === 'drip') { e.vy += 520 * dt; e.x += e.vx * dt; e.y += e.vy * dt; if (e.t < 0.45) keep.push(e); }
    else if (e.k === 'fall') {
      e.vy += 1300 * dt; e.y += e.vy * dt;
      if (e.y >= H - 34) { keep.push({ k: 'splat', x: e.x, y: H - 30, t: 0, col: e.col }); SFX.splat(); } else keep.push(e);
    } else if (e.k === 'splat') { if (e.t < 0.9) keep.push(e); }
  });
  c.mfx = keep;
}
function drawMilkFx() {
  var c = s.trick; if (!c.mfx) return;
  c.mfx.forEach(function (e) {
    g.fillStyle = e.col;
    if (e.k === 'arc') {   // milk flying in an arc into the glass
      var u = e.t / e.dur, x = e.x0 + (e.x1 - e.x0) * u, y = e.y0 + (e.y1 - e.y0) * u - Math.sin(Math.PI * u) * 110;
      for (var j = 0; j < 4; j++) { var uj = Math.max(0, u - j * 0.04), xj = e.x0 + (e.x1 - e.x0) * uj, yj = e.y0 + (e.y1 - e.y0) * uj - Math.sin(Math.PI * uj) * 110; circle(xj, yj, 6 - j * 1.2); g.fill(); }
    } else if (e.k === 'drip') { circle(e.x, e.y, 3); g.fill(); }
    else if (e.k === 'fall') { milkDrop(e.x, e.y, BR.disc * 0.6); }
    else if (e.k === 'splat') { g.globalAlpha = Math.max(0, 1 - e.t / 0.9); g.beginPath(); g.ellipse(e.x, e.y, 22 + e.t * 18, 5, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; }
  });
}
function sourHits() { return rHits(2).map(function (h) { h.ing = SOUR[Math.floor(Math.random() * SOUR.length)]; return h; }); }
var RR = { rate: 1.0, discs: 4, more: 2, max: 24, good: 0.2, lead: 1.0 };
// DROPS AT THE TURNS (the user, 2026-12-25, played and approved): never random. The same moments of the trick every time, about a second apart, each where the yoyo slows down or
// turns, its arrow the way it's going there (a stop's just before it stops). Round 2 is the same spots, each a hair
// earlier or later, with one more at either end (r: 2), and the trick a little faster
var RTURNS = RMODE === 'drops', RT_RATE = [1, 1.15], RT = [
  { t: 0.76, d: 0, r: 2 },    // the first lap's right side, going up
  { t: 1.26, d: 0.03 },       // the second lap's left side, going down
  { t: 2.20, d: -0.03 },      // the third lap's left side, down again
  { t: 3.30, d: -0.03 },      // the little pop up, just before it drops
  { t: 4.42, d: 0.04 },       // the far side of the loop round NI, where it slows
  { t: 5.28, d: -0.03 },      // the pop to his nose
  { t: 6.40, d: 0.04 },       // over the top, round K
  { t: 7.60, d: -0.03 },      // the top of the swing up past his glasses
  { t: 8.50, d: 0.03 },       // the left side, turning down
  { t: 9.42, d: -0.04 },      // over the top of the throwhand
  { t: 10.36, d: 0.02 },      // the stop between his hands
  { t: 11.34, d: 0, r: 2 }];  // the last pop, before the landing
function rTurnHits(n) {
  return RT.filter(function (x) { return !x.r || n >= x.r; }).map(function (x) { var t = x.t + (n > 1 ? x.d : 0); return { t: t, at: RK.at(t).yo, key: rHeading(t) }; });
}
function rRound(n) { return { rate: RTURNS ? RT_RATE[Math.min(n, 2) - 1] : RR.rate, discs: RMODE !== 'discs' ? MG.drops[Math.min(n, 2) - 1] : Math.min(RR.discs + RR.more * (n - 1), RR.max), good: RR.good, lead: RR.lead, perfect: 100 * n, ok: 50 * n, bonus: 500 * n }; }
// (the user: Buddha's Revenge's game for it) the same discs, arrows and rings on the yoyo's path, round after round,
// each faster; but a round is the whole trick, from the breakaway to its last mount, and then it starts again. A round
// with every press PERFECT is a perfect Rancid Milk: it unlocks the Renegade.
function rHeading(t) { var a = RK.at(t - 0.03).yo, b = RK.at(t + 0.03).yo, dx = b.x - a.x, dy = b.y - a.y; return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); }
function rHits(n, before, nb) {
  if (RTURNS) return rTurnHits(n);
  var R = rRound(n), t0 = 0.6, t1 = RK.total - 0.35, gap = BR.gap * R.rate, count = R.discs;
  function spread(k) {
    var slack = t1 - t0 - (k - 1) * gap, u = [];
    for (var i = 0; i < k; i++) u.push(Math.random() * slack);
    u.sort(function (a, b) { return a - b; });
    return u.map(function (v, i) { var t = t0 + v + i * gap; return { t: t, at: RK.at(t).yo }; });
  }
  function apart(hs) {
    for (var i = 0; i < hs.length; i++) for (var j = i + 1; j < hs.length; j++)
      if (Math.hypot(hs[i].at.x - hs[j].at.x, hs[i].at.y - hs[j].at.y) < DISC_APART) return false;
    if (before) for (var p = 0; p < before.length; p++) {
      if ((RK.total - before[p].t) / rRound(nb).rate > 2) continue;
      for (var q = 0; q < hs.length; q++) if (hs[q].t / R.rate <= 2 && Math.hypot(before[p].at.x - hs[q].at.x, before[p].at.y - hs[q].at.y) < DISC_APART) return false;
    }
    return true;
  }
  while (count > 1 && t1 - t0 - (count - 1) * gap < 0) count--;
  var hs = null;
  for (var k = count; k >= 1 && !hs; k--) for (var tries = 0; tries < 300; tries++) { var h = spread(k); if (apart(h)) { hs = h; break; } }
  return hs.map(function (h) { h.key = rHeading(h.t); return h; });
}
// milk drops: the yoyo, tilted, on the trick's path; catching drops; a round's end
function updateRancid(dt) {
  var c = s.trick, R = rRound(c.round);
  if (RMODE === 'bar') { updateRancidBar(dt); return; }

  if (c.seg === 'hold') { if (c.grow >= TRICK.grow) { c.seg = 'loop'; c.tt = 0; SFX.loop(); } return; }
  c.tt += dt * R.rate;
  s.yo = tkPt(RK.at(Math.min(c.tt, RK.total)).yo);
  var h = c.hits[c.hit];
  if (h && (c.tt - h.t) / R.rate > R.good) {
    if (RMODE === 'drops') { floatText('SPILLED', s.yo.x, s.yo.y - 30); milkFall(h); c.hit++; c.flaw = true; }
    else { floatText('MISS', s.yo.x, s.yo.y - 30); bOver(); return; }
  }
  if (RMODE === 'drops') updateMilkFx(dt);
  if (RMODE === 'drops' && c.tt >= RK.total) {
    // the glass: full in round 1 earns round 2; otherwise (or after round 2) that's it
    var cap = MG.cap[c.round - 1], full = c.glass >= cap, pct = Math.min(100, Math.round(c.glass / cap * 100));
    if (!c.flaw && !unlocked.renegade) c.unlocks = 'renegade';
    var bonus = full ? R.bonus + (c.round === 2 ? RANCID_BONUS : 0) : 0; c.pts += bonus; s.score += bonus;
    if (full && c.round === 1) {
      pop('FULL GLASS!', 'ROUND 2  +' + fmt(bonus), COL.yellow, 1.3); SFX.win(5);
      c.round = 2; c.tt -= RK.total; c.hits = sourHits(); c.hit = 0; c.glass = 0; c.shown = 0; c.flaw = false;
      return;
    }
    s.yo = tkPt(RK.at(RK.total).yo);
    // time on the clock (the user): nothing short of a full glass, 2 s for a full glass, 5 s in all for a rancid milk
    var secs = c.round === 2 ? (full ? RANCID_TIME.rancid : RANCID_TIME.full) : 0;
    if (secs && !PRACTICE) addTime(secs);
    var tsub = secs ? '   ·   +' + secs + ' sec' : '';
    if (c.round === 2) trickEnd(full ? 'RANCID MILK!' : 'MILK ' + pct + '% SOUR', (full ? 'Rancid bonus +' + fmt(RANCID_BONUS) + '   ·   ' : '') + fmt(c.pts) + ' points' + tsub, full ? 'rgb(160, 205, 70)' : '#ffffff');
    else trickEnd(full ? 'FULL GLASS!' : 'GLASS ' + pct + '% FULL', fmt(c.pts) + ' points' + tsub, full ? COL.yellow : '#ffffff');
    SFX.land();
    return;
  }
  if (c.tt >= RK.total) {
    // the trick done: the round's bonus, a perfect one unlocks the Renegade, and round again from the breakaway, faster
    c.pts += R.bonus; s.score += R.bonus;
    if (!c.flaw && !unlocked.renegade) c.unlocks = 'renegade';
    pop(c.flaw ? 'ROUND ' + (c.round + 1) : 'PERFECT RANCID MILK!', 'RANCID MILK  +' + fmt(R.bonus), c.flaw ? COL.yellow : 'rgb(242, 32, 15)', 1.2);
    c.round++;
    SFX.land(); SFX.win(Math.min(5, 1 + c.round));
    c.tt = c.tt - RK.total; c.hits = c.next; c.hit = 0; c.next = rHits(c.round + 1, c.hits, c.round); c.flaw = false;
  }
}

// the arrow keys during a mini game
function trickKey(k, down) {
  var c = s.trick;
  if (!down || c.phase !== 'run') return;
  if (c.type === 'escolar') { if (k === 'up' && c.bar) escStop(); }
  else if (c.type === 'yuuki') { if (k === 'up' && c.bar) yuStop(); }
  else if (c.type === 'rancid' && RMODE === 'bar') { if (k === 'up' && c.bar) rStop(); }
  else bKey(k);
}
function updateTrick(dt) {
  var c = s.trick, k;
  c.t += dt; c.st += dt;
  if (c.ann) c.ann.t += dt;
  // the zoom in, with the yoyo going back into the trapeze (from wherever it caught the target), as in the Jens combo
  if (c.grow < TRICK.grow) {
    c.grow = Math.min(TRICK.grow, c.grow + dt);
    k = ease(c.grow / TRICK.grow);
    s.zoom = 1 + (COMBO.zoom - 1) * k; s.lift = TRICK.lift * k;
  }
  if (c.phase === 'run' && c.seg === 'trapeze') s.yo = lerpPt(c.from, zoomPt(REST, s.zoom), ease(c.grow / TRICK.grow));
  // Buddha's Revenge: from the first frame the string's straight out, 45 degrees up to the left, the yoyo as high as
  // the top of his head (where the trick starts)
  if (c.phase === 'run' && c.seg === 'hold') s.yo = c.type === 'rancid' ? tkPt(RK.at(0).yo) : c.type === 'lab' ? tkPt(c.sc.yo) : tkPt(TK.posAt(0));
  if (c.phase === 'run') { if (c.type === 'escolar') updateEscolar(dt); else if (c.type === 'yuuki') updateYuuki(dt); else if (c.type === 'rancid') updateRancid(dt); else if (c.type === 'lab') updateLab(dt); else updateBuddha(dt); }
  else if (c.phase === 'snag') {
    // the snagged yoyo drops away (in Buddha's Revenge it lands just below his feet, still in view)
    var fy = c.from.y + 1400 * c.t * c.t, land = c.type === 'buddha' || c.type === 'rancid' || c.type === 'lab' ? H - 34 : 1e9;
    s.yo = { x: c.from.x + 60 * Math.min(c.t, c.landT || 9), y: Math.min(fy, land) };
    if (fy >= land && !c.landT) { c.landT = c.t; SFX.land(); }
    if (c.t >= 0.9) trickEnd(c.endTitle, c.endSub, 'rgb(242, 32, 15)');
  } else if (c.phase === 'result') {
    if (c.t >= TRICK.result) { c.phase = 'shrink'; c.t = 0; c.from = { x: s.yo.x, y: s.yo.y }; }
  } else if (c.phase === 'shrink') {
    k = ease(c.t / TRICK.shrink);
    s.zoom = COMBO.zoom - (COMBO.zoom - 1) * k; s.lift = TRICK.lift * (1 - k);
    s.yo = lerpPt(c.from, REST, k);
    if (c.t >= TRICK.shrink) {
      var unlocks = s.trick.unlocks;
      s.zoom = 1; s.lift = 0; s.trick = null; s.yoState = 'rest'; s.yo = { x: REST.x, y: REST.y };
      if (unlocks) { unlockYoyo(unlocks); s.unlock = { t: 0, name: unlocks }; SFX.win(5); }
      if (PRACTICE) { s.practiceWait = true; return; }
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
  var cols = t.kind === 'jens' || t.kind === 'escolar' || t.kind === 'yuuki' || t.kind === 'gold' || t.kind === 'milk' || t.kind === 'buddha' ? [COL.yellow, '#ffffff', 'rgb(242, 32, 15)'] : ['#ffffff', 'rgb(205, 232, 245)', 'rgb(160, 200, 235)'];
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
  if (s.trick) { updateTrick(dt); updateFx(dt); return; }
  if (s.mode === 'play' && !PRACTICE && s.score >= PEAK.score && !unlocked.peak) toUnlock('peak');
  if (s.mode === 'play' && !PRACTICE && s.score >= GRIND.score && !unlocked.grind) toUnlock('grind');
  // unlocks waiting to be announced, one at a time, once nothing else is going on
  if (s.toUnlock && s.toUnlock.length && !s.unlock) { var un = s.toUnlock.shift(); if (!unlocked[un]) { unlockYoyo(un); s.unlock = { t: 0, name: un }; SFX.win(5); } }
  if (s.practiceWait) { updateFx(dt); return; }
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
  if (s.unlock) { s.unlock.t += dt; if (s.unlock.t > UNLOCK_T) s.unlock = null; }
}

/* ---------- drawing ---------- */
var cv = document.getElementById('zip-game');
if (!cv || !cv.getContext) return;
var ctx = cv.getContext('2d');
// the low-resolution buffer everything is drawn into
var buf = document.createElement('canvas');
buf.width = Math.ceil(W / PIX); buf.height = Math.ceil(H / PIX);
var g = buf.getContext('2d');

function loadImg(src) { var i = new Image(); i.onload = function () { if (coll && coll.open) collRefresh(); }; i.src = src; return i; }   // (an open collection redraws as its pictures arrive)
var pic = loadImg('assets/zip-character-cutout.png'), yoyoImg = loadImg('assets/zip-yoyo.png'),
  logo = loadImg('assets/zipindex.png'), primImg = loadImg('assets/zip-primordial-sheet.png'),
  jensImg = loadImg('assets/zip-jens.png'), escolarImg = loadImg('assets/escolar.png'), hitmanImg = loadImg('assets/hitmanfront.png'),
  hitmanYoyo = loadImg('assets/hitman.png'), freehandYoyo = loadImg('assets/freehand1.png'), marmotYoyo = loadImg('assets/woolymarmot.png?v=2'), peakYoyo = loadImg('assets/peak-yoyo.png?v=2'), darkYoyo = loadImg('assets/darkmagic.png'), projectYoyo = loadImg('assets/project-yoyo.png?v=2'), genesisYoyo = loadImg('assets/genesis-yoyo.png?v=2'), grindYoyo = loadImg('assets/grindmachine2.png'), goodEvilYoyo = loadImg('assets/grail-yoyo.png?v=2'), y888Yoyo = loadImg('assets/888-yoyo.png?v=2'), renegadeYoyo = loadImg('assets/renegade-yoyo.png'),
  moreYoyo = { addiction: loadImg('assets/addiction-yoyo.png'), pyro: loadImg('assets/pyro-yoyo.png'), bumblebee: loadImg('assets/bumblebee-yoyo.png'), clashcube: loadImg('assets/clashcube-yoyo.png') }, teaseImg = {}, yuukiImg = YK ? loadImg('assets/yuuki.png') : null;
function ready(i) { return i.complete && i.naturalWidth > 0; }
Object.keys(TEASE).forEach(function (n) { teaseImg[n] = loadImg(TEASE[n]); });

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
// the trapeze's strings to wherever the yoyo is, at the view's zoom: from the knot to the yoyo and on to his pointing
// finger, and the yoyo's own string over that finger. Used while he shrinks back, so the strings from NI stay.
function drawTrapezeTo(yo) {
  var T = TRAPEZE_STRINGS, z = s.zoom;
  function at(p) { var q = zoomPt(ip(p[0], p[1]), z); q.y -= s.lift; return q; }
  var k = at(T[0][0]), n1 = at(T[0][2]), n2 = at(T[1][1]);
  g.beginPath(); g.moveTo(k.x, k.y); g.lineTo(yo.x, yo.y); g.lineTo(n1.x, n1.y); g.stroke();
  line(yo, n2);
}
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
  if (c.phase === 'grow') { line(zoomPt(KNOT, z), s.yo); return; }
  if (c.phase === 'shrink') { drawTrapezeTo(s.yo); return; }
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
// the trick's strings: tight, straight lines between his hands and the yoyo (as set out in js/zip-trick.js)
function drawTrickStrings() {
  var c = s.trick;
  g.strokeStyle = COL.string; g.lineWidth = 2 * s.zoom; g.lineJoin = 'round'; g.lineCap = 'round';
  var kn = zoomPt(KNOT, s.zoom); kn.y -= s.lift;
  if (c.phase === 'shrink') { if (c.type === 'buddha' || c.type === 'rancid' || c.type === 'lab') line(kn, s.yo); else drawTrapezeTo(s.yo); return; }   // Buddha's Revenge: just the string from K
  if (c.dropped) { line(kn, s.yo); return; }
  if (c.seg === 'bail') { drawTrapezeTo(s.yo); return; }   // Escolar's swing back into the trapeze
  // the Escolar miss: the string across, and from his pointing hand to the yoyo, with the loop round that hand once
  // it comes down on it (as the Jens combo draws its miss)
  if (c.seg === 'miss') {
    var G = trickGeometry(), landing = c.missed || !!trickPos(c.miss, Math.min(c.mt, c.miss.dur)).landing;
    line(G.L, G.R);
    if (landing) { circle(G.R.x, G.R.y, 7 * G.k); g.stroke(); }
    line(G.R, s.yo);
    return;
  }
  // holding the trapeze (as the Jens combo does): one string from the knot while the yoyo comes back to it, then the
  // trapeze's strings; one string again while it comes off onto the trick's path
  if (c.seg === 'trapeze') {
    if (c.grow < TRICK.grow) { line(kn, s.yo); return; }
    REST_STRINGS.forEach(function (L) {
      g.beginPath();
      L.forEach(function (p, j) { var q = zoomPt(p, s.zoom); if (j) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); });
      g.stroke();
    });
    return;
  }
  // a Trick Laboratory mini game: the trick's own strings (the ones over the yoyo after it, drawTrickFront)
  if (c.type === 'lab') { labLines(false); return; }
  // Rancid Milk: its baked strings (the ones over the yoyo are drawn after it, drawTrickFront)
  if (c.type === 'rancid') {
    rStrs(c).forEach(function (L) {
      if (L.front) return;
      g.beginPath(); L.forEach(function (p, j) { var q = tkPt(p); if (j) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); }); g.stroke();
    });
    return;
  }
  // Yuuki Slack: its own strings (the slack as the user shaped it, and the yoyo's own string), from the trapeze on
  if (c.type === 'yuuki') {
    YK.at(c.tt, c.later).strs.forEach(function (L) {
      g.beginPath();
      L.forEach(function (p, j) { var q = tkPt(p); if (j) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); });
      g.stroke();
    });
    return;
  }
  if (c.lt < LEAVE) { line(kn, s.yo); return; }
  var i = TK.stepAt(c.tt), st = TK.STEPS[i], u = clamp((c.tt - TK.starts[i]) / st.dur, 0, 1), Y = c.type === 'escolar' && c.seg === 'wait' && c.phase === 'run' ? escSway(c) : TK.posAt(c.tt);
  st.str(u, Y).forEach(function (L) {
    g.beginPath();
    L.forEach(function (p, j) { var q = tkPt(p); if (j) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); });
    g.stroke();
  });
}
// Rancid Milk's strings at the moment, their ends on the yoyo moved with its tilt (milk drops)
function rStrs(c) {
  var A = RK.at(c.seg === 'hold' ? 0 : Math.min(c.tt, RK.total)), ox = c.ox || 0;
  if (!ox) return A.strs;
  return A.strs.map(function (L) { var o = L.map(function (p) { return Math.hypot(p.x - A.yo.x, p.y - A.yo.y) < 45 ? { x: p.x + ox, y: p.y } : p; }); o.front = L.front; return o; });
}
// Rancid Milk's strings the yoyo passes behind
function drawTrickFront() {
  var c = s.trick;
  if (c && c.type === 'lab' && c.phase === 'run' && !c.dropped) { g.strokeStyle = COL.string; g.lineWidth = 2 * s.zoom; g.lineJoin = 'round'; g.lineCap = 'round'; labLines(true); return; }
  if (!c || c.type !== 'rancid' || c.phase !== 'run' || c.dropped) return;
  g.strokeStyle = COL.string; g.lineWidth = 2 * s.zoom; g.lineJoin = 'round'; g.lineCap = 'round';
  rStrs(c).forEach(function (L) {
    if (!L.front) return;
    g.beginPath(); L.forEach(function (p, j) { var q = tkPt(p); if (j) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); }); g.stroke();
  });
}
function drawStrings() {
  if (s.combo) { drawComboStrings(); return; }
  if (s.trick) { drawTrickStrings(); return; }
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
  if (s.yoState !== 'rest' || s.mode === 'over' || PRACTICE) return;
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
  } else if (t.kind === 'escolar') {
    // Escolar's face, rocking like Jens's
    if (!ready(escolarImg)) return;
    var cr = ESCOLAR.crop;
    g.save(); g.translate(t.x, t.y); g.rotate(Math.sin(t.age * 6) * 0.18);
    g.drawImage(escolarImg, cr.x, cr.y, cr.w, cr.h, -ESCOLAR.w / 2, -ESCOLAR.h / 2, ESCOLAR.w, ESCOLAR.h);
    g.restore();
  } else if (t.kind === 'yuuki') {
    // Yuuki's face, rocking like Jens's and Escolar's
    if (!ready(yuukiImg)) return;
    var yc = YUUKI.crop;
    g.save(); g.translate(t.x, t.y); g.rotate(Math.sin(t.age * 6) * 0.18);
    g.drawImage(yuukiImg, yc.x, yc.y, yc.w, yc.h, -YUUKI.w / 2, -YUUKI.h / 2, YUUKI.w, YUUKI.h);
    g.restore();
  } else if (t.kind === 'buddha') {
    drawBuddhaFace(t);
  } else if (t.kind === 'milk') {
    drawFlyingMilk(t);
  } else if (t.kind === 'gold') {
    // the Hitman yoyo, rocking like Jens's and Escolar's faces
    var li = t.look ? yoyoImgOf(t.look) : null;
    if (li && ready(li)) {   // one of the unlocked yoyos, fitted to the same size
      var sc = Math.min(GOLD.w / li.naturalWidth, GOLD.h / li.naturalHeight), lw = li.naturalWidth * sc, lh = li.naturalHeight * sc;
      g.save(); g.translate(t.x, t.y); g.rotate(Math.sin(t.age * 6) * 0.18); g.drawImage(li, -lw / 2, -lh / 2, lw, lh); g.restore(); return;
    }
    if (!ready(hitmanImg)) return;
    var hc = GOLD.crop;
    g.save(); g.translate(t.x, t.y); g.rotate(Math.sin(t.age * 6) * 0.18);
    g.drawImage(hitmanImg, hc.x, hc.y, hc.w, hc.h, -GOLD.w / 2, -GOLD.h / 2, GOLD.w, GOLD.h);
    g.restore();
  }
}

// a simple Buddha face flying by, rocking gently: a golden face, hair in little curls with the bump on top, long
// earlobes, eyes closed in two calm arcs, the dot between the brows and a small smile
function drawBuddhaFace(t) {
  var GOLDC = 'rgb(245, 192, 50)', EDGE = 'rgb(176, 112, 20)', HAIR = 'rgb(18, 16, 22)', w = 26, h = 31;
  g.save(); g.translate(t.x, t.y); g.rotate(Math.sin(t.age * 4 + t.ph) * 0.14); g.scale(1.2, 1.2);
  g.lineWidth = 2; g.strokeStyle = EDGE; g.lineJoin = 'round'; g.lineCap = 'round';
  // the long earlobes, behind the face
  [-1, 1].forEach(function (d) { g.fillStyle = GOLDC; g.beginPath(); g.ellipse(d * (w - 2), 6, 7, 17, d * 0.12, 0, Math.PI * 2); g.fill(); g.stroke(); });
  // the hair: a cap of little curls and the bump on top
  g.fillStyle = HAIR; g.beginPath(); g.ellipse(0, -h + 2, 9, 8, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(0, -8, w + 1, h - 4, 0, Math.PI, 0); g.fill();
  // the face
  g.fillStyle = GOLDC; g.beginPath(); g.moveTo(-w, -6); g.bezierCurveTo(-w, 22, -12, h, 0, h); g.bezierCurveTo(12, h, w, 22, w, -6); g.bezierCurveTo(w, -12, -w, -12, -w, -6); g.fill(); g.stroke();
  g.fillStyle = 'rgba(255, 255, 255, 0.35)';
  for (var i = -3; i <= 3; i++) { circle(i * 7, -14 - Math.cos(i * 0.45) * 5, 2); g.fill(); }
  g.fillStyle = 'rgba(255, 255, 255, 0.3)'; circle(0, -h + 1, 2.2); g.fill();
  // the brows, the closed eyes, the dot, the nose and the smile
  g.strokeStyle = 'rgb(120, 70, 10)';
  [-1, 1].forEach(function (d) {
    g.beginPath(); g.arc(d * 10, 1, 8, Math.PI * 1.15, Math.PI * 1.85); g.stroke();   // brow
    g.beginPath(); g.arc(d * 10, 3, 6, Math.PI * 0.15, Math.PI * 0.85); g.stroke();    // closed eye
  });
  g.fillStyle = 'rgb(220, 40, 30)'; circle(0, -3, 2.2); g.fill();
  g.beginPath(); g.moveTo(0, 4); g.quadraticCurveTo(-3, 13, 1, 15); g.stroke();
  g.beginPath(); g.arc(0, 15, 7, Math.PI * 0.25, Math.PI * 0.75); g.stroke();
  g.restore();
}
// the glass of milk flying by: tipping as it bobs, the milk sloshing against the tilt
function drawFlyingMilk(t) {
  var gw = 46, gh = 64, tilt = Math.sin(t.age * t.fr + t.ph + 1.2) * 0.22, now = t.age;
  g.save(); g.translate(t.x, t.y); g.rotate(tilt);
  g.beginPath(); g.moveTo(-gw / 2, -gh / 2); g.lineTo(-gw / 2 + 5, gh / 2); g.lineTo(gw / 2 - 5, gh / 2); g.lineTo(gw / 2, -gh / 2); g.closePath();
  g.fillStyle = 'rgba(255, 255, 255, 0.18)'; g.fill(); g.save(); g.clip();
  // the surface stays roughly level (against the glass's tilt), with a wave running across it
  var lvl = -gh / 2 + 18, sl = -tilt * 0.9;
  g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(-gw, gh);
  for (var x = -gw / 2 - 4; x <= gw / 2 + 4; x += 3) g.lineTo(x, lvl + Math.tan(sl) * x + Math.sin(x * 0.25 + now * 8) * 2.2);
  g.lineTo(gw, gh); g.closePath(); g.fill(); g.restore();
  g.strokeStyle = 'rgba(255, 255, 255, 0.85)'; g.lineWidth = 2.5; g.lineJoin = 'round';   // (the user: no yellow)
  g.beginPath(); g.moveTo(-gw / 2, -gh / 2); g.lineTo(-gw / 2 + 5, gh / 2); g.lineTo(gw / 2 - 5, gh / 2); g.lineTo(gw / 2, -gh / 2); g.stroke();
  g.restore();
}
// a yoyo's picture
function yoyoImgOf(n) { return n === 'hitman' ? hitmanYoyo : n === 'freehand' ? freehandYoyo : n === 'marmot' ? marmotYoyo : n === 'peak' ? peakYoyo : n === 'darkmagic' ? darkYoyo : n === 'project' ? projectYoyo : n === 'genesis' ? genesisYoyo : n === 'grind' ? grindYoyo : n === 'goodevil' ? goodEvilYoyo : n === 'y888' ? y888Yoyo : n === 'renegade' ? renegadeYoyo : moreYoyo[n] || yoyoImg; }
// his yoyo: the red one he starts with, or one he's unlocked (drawn in the same space, keeping its shape)
function drawYoyo() {
  var img = yoyoImgOf(yoyoNow());
  if (!ready(img)) img = yoyoImg;
  if (!ready(img)) return;
  var w = SPRITE.w * PIC.s * s.zoom, h = SPRITE.h * PIC.s * s.zoom, i;
  if (img !== yoyoImg) { var k = Math.min(w / img.naturalWidth, h / img.naturalHeight) * 1.05; w = img.naturalWidth * k; h = img.naturalHeight * k; }
  for (i = 0; i < s.trail.length; i++) {
    g.globalAlpha = 0.08 + 0.3 * (i / s.trail.length);
    g.drawImage(img, s.trail[i].x - w / 2, s.trail[i].y - h / 2, w, h);
  }
  g.globalAlpha = 1;
  g.save(); g.translate(s.yo.x, s.yo.y);
  if (s.yoState !== 'rest') g.rotate(Math.sin(Date.now() / 22) * 0.12); // spinning shimmy while it flies
  g.drawImage(img, -w / 2, -h / 2, w, h);
  g.restore();
}
// the unlock announcement, on the main screen once the mini game is over: the yoyo, big, and its name
var UNLOCK_T = 3.2;
function drawUnlock(given) {
  var u = given || s.unlock;
  if (!u || u.t > UNLOCK_T) return;
  var pop = Math.min(1, u.t / 0.18), cx = W / 2, cy = 262;   // cy: the picture's middle, above his head
  g.globalAlpha = u.t > UNLOCK_T - 0.4 ? Math.max(0, (UNLOCK_T - u.t) / 0.4) : 1;
  var ui = yoyoImgOf(u.name || 'hitman');
  if (ready(ui)) {
    var hh = 100 * (0.6 + 0.4 * pop), ww = hh * ui.naturalWidth / ui.naturalHeight;
    g.save(); g.translate(cx, cy); g.rotate(Math.sin(u.t * 5) * 0.1); g.drawImage(ui, -ww / 2, -hh / 2, ww, hh); g.restore();
  }
  tText(UNLOCKS[u.name || 'hitman'].name + ' UNLOCKED!', cx, HEAD.y + 20, Math.round(HEAD.size * (0.6 + 0.4 * pop)), 'rgb(242, 32, 15)');
  tText('A new yoyo: yours from now on', cx, HEAD.y2 + 20, HEAD.size2, '#ffffff');
  g.globalAlpha = 1;
}

function drawHud() {
  if (s.mode === 'title') return;
  if (PRACTICE) { text('SCORE', 24, 34, 18); text(fmt(s.score), 24, 70, 34); return; }
  text('SCORE', 24, 34, 18);
  text(fmt(s.score), 24, 70, 34);
  text('BEST', W - 24, 34, 18, 'right');
  text(fmt(Math.max(best, s.score)), W - 24, 70, 34, 'right');
  var low = s.time <= 10 && s.mode === 'play';
  if (s.mode === 'play' && (!low || Math.floor(Date.now() / 250) % 2)) {
    text('TIME', W / 2, 34, 18, 'center');
    text(String(Math.ceil(s.time)), W / 2, 76, 42, 'center');
  }
  text('← → aim    ↑ zip    ↓ pull back', COLL_BTN.x - 24, H - 18, 20, 'right');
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
// the power bar at a level (0 bottom to 1 top)
function drawBar(level, mark) {
  var lv = clamp(level, 0, 1), fy = BAR.y + BAR.h * (1 - lv);
  g.save(); barShape(); g.clip();
  var grad = g.createLinearGradient(0, BAR.y + BAR.h, 0, BAR.y);
  for (var gi = 0; gi < BAR_STOPS.length; gi++) grad.addColorStop(BAR_STOPS[gi][0], 'rgb(' + BAR_STOPS[gi][1].join(', ') + ')');
  g.fillStyle = grad; g.fillRect(BAR.cx - BAR.top, fy, BAR.top * 2, BAR.y + BAR.h - fy);
  g.restore();
  barShape(); g.strokeStyle = COL.yellow; g.lineWidth = 4; g.lineJoin = 'round'; g.stroke();
  text('POWER', BAR.cx, BAR.y + BAR.h + 30, 18, 'center');
  // mark: how far down from the top still counts (Yuuki Slack's bars): a yellow triangle each side, just outside the bar,
  // pointing in at that height; nothing over the bar itself (the user, 2026-12-27)
  if (mark !== undefined) {
    var my = BAR.y + BAR.h * mark, half = (BAR.top + (BAR.bottom - BAR.top) * mark) / 2 + 6;   // (the tips, clear of the bar's outline)
    g.fillStyle = COL.yellow;
    [-1, 1].forEach(function (d) { var x = BAR.cx + d * half; g.beginPath(); g.moveTo(x, my); g.lineTo(x + d * 16, my - 9.5); g.lineTo(x + d * 16, my + 9.5); g.closePath(); g.fill(); });
  }
}
function drawCombo() {
  var c = s.combo;
  if (!c) return;
  if (c.phase === 'power' || c.phase === 'trick') drawBar(c.level);
  if (c.phase === 'power') {
    text('JENS COMBO!', W / 2, HEAD.y, HEAD.size, 'center');
    text('Press ↑ as close to the top as you can', W / 2, HEAD.y2, HEAD.size2, 'center');
  }
  if (c.phase === 'result') {
    var k = Math.min(1, c.t / 0.12);
    g.globalAlpha = c.t > COMBO.result - 0.3 ? Math.max(0, (COMBO.result - c.t) / 0.3) : 1;
    // the top two tricks get their own colours: quintuple red, quadruple orange
    var tc = c.wraps === 5 ? 'rgb(242, 32, 15)' : c.wraps === 4 ? 'rgb(255, 140, 20)' : null;
    text(c.title, W / 2, HEAD.y, Math.round(HEAD.size * (0.6 + 0.4 * k)), 'center', tc);
    text(c.sub, W / 2, HEAD.y2, HEAD.size2, 'center');
    g.globalAlpha = 1;
  }
}

// lettering for the trick: yellow with a blue edge so it reads over the character
function tText(str, x, y, size, color) {
  g.font = 'bold ' + size + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.lineWidth = 5; g.lineJoin = 'round'; g.strokeStyle = COL.blue; g.strokeText(str, x, y);
  g.fillStyle = color || COL.yellow; g.fillText(str, x, y);
}
// Buddha's Revenge's discs, under the yoyo so it runs over them: red with a white arrow, and a red ring closing on
// the next one; the ones after it faint
var ARROWS = { left: '←', right: '→', up: '↑', down: '↓' };
// a thick arrow (a shaft and a head), size s across, pointing left, right, up or down
function fatArrow(x, y, s, dir, col) {
  var ang = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 }[dir];
  g.save(); g.translate(x, y); g.rotate(ang); g.fillStyle = col; g.beginPath();
  g.moveTo(-s, -s * 0.22); g.lineTo(s * 0.1, -s * 0.22); g.lineTo(s * 0.1, -s * 0.6); g.lineTo(s, 0); g.lineTo(s * 0.1, s * 0.6); g.lineTo(s * 0.1, s * 0.22); g.lineTo(-s, s * 0.22); g.closePath(); g.fill(); g.restore();
}
// a ring that's round with a gentle peak at the top, its tip rounded
function peakRing(x, y, r) {
  var a0 = -140 * Math.PI / 180, a1 = -40 * Math.PI / 180, A = { x: x + r * Math.cos(a0), y: y + r * Math.sin(a0) }, B = { x: x + r * Math.cos(a1), y: y + r * Math.sin(a1) };
  g.beginPath(); g.moveTo(A.x, A.y); g.arcTo(x, y - r * 1.38, B.x, B.y, r * 0.3); g.lineTo(B.x, B.y); g.arc(x, y, r, a1, a0 + 2 * Math.PI); g.closePath();
}
function dropPath(x, y, r) {   // a milk drop's outline, its round end's middle at (x, y)
  g.beginPath(); g.moveTo(x, y - r * 2.1); g.quadraticCurveTo(x + r * 1.1, y - r * 0.5, x + r, y); g.arc(x, y, r, 0, Math.PI); g.quadraticCurveTo(x - r * 1.1, y - r * 0.5, x, y - r * 2.1); g.closePath();
}
function milkDrop(x, y, r) { dropPath(x, y, r); g.fill(); }
function drawGlass() {
  var c = s.trick, gx = GLASS.x, gy = GLASS.y, gw = GLASS.w, gh = GLASS.h, cap = MG.cap[Math.min(c.round, 2) - 1];
  // (the user) round 2 keeps round 1's full glass of milk: the sour things don't fill it, they turn it: sourness
  var bm = RMODE === 'bar', sour = bm ? (c.sourShown || 0) > 0 : c.round === 2;
  var sf = bm ? Math.min(1, (c.sourShown || 0) / MG.cap[1]) : Math.min(1, (c.shown || 0) / cap), fill = bm ? Math.min(1, (c.shown || 0) / MG.cap[0]) : sour ? 1 : sf, now = Date.now() / 1000;
  var lvl = gy + gh - 3 - (gh - 6) * fill, amp = 3.5 * (c.slosh || 0);
  // the milk: white; in round 2 going green and lumpy as it sours
  var col = sour ? 'rgb(' + Math.round(255 - 90 * sf) + ', ' + Math.round(255 - 53 * sf) + ', ' + Math.round(255 - 170 * sf) + ')' : '#ffffff';
  if (fill > 0) {
    g.save(); g.beginPath(); g.moveTo(gx + 3, gy); g.lineTo(gx + 7, gy + gh - 2); g.lineTo(gx + gw - 7, gy + gh - 2); g.lineTo(gx + gw - 3, gy); g.closePath(); g.clip();
    g.fillStyle = col; g.beginPath(); g.moveTo(gx, gy + gh);
    for (var x = 0; x <= gw; x += 4) g.lineTo(gx + x, lvl + Math.sin(x * 0.22 + now * 9) * amp);
    g.lineTo(gx + gw, gy + gh); g.closePath(); g.fill();
    if (sour) {   // curds floating in it
      g.fillStyle = 'rgba(255, 252, 230, 0.9)';
      for (var k = 0; k < 14 * sf; k++) { var cx2 = gx + 9 + ((k * 37) % (gw - 18)), cy2 = lvl + 6 + ((k * 23) % Math.max(6, gy + gh - lvl - 10)) + Math.sin(now * 2 + k) * 1.5; circle(cx2, cy2, 2 + (k % 3)); g.fill(); }
      if (sf >= 1) {   // rancid: bubbling
        g.strokeStyle = 'rgba(255, 255, 255, 0.8)'; g.lineWidth = 1.5;
        for (var b = 0; b < 5; b++) { var ph = (now * 0.8 + b * 0.37) % 1; circle(gx + 10 + b * 8, gy + gh - 6 - ph * (gh - 10), 2.5); g.stroke(); }
      }
    }
    g.restore();
  }
  g.strokeStyle = COL.yellow; g.lineWidth = 3; g.beginPath(); g.moveTo(gx, gy); g.lineTo(gx + 5, gy + gh); g.lineTo(gx + gw - 5, gy + gh); g.lineTo(gx + gw, gy); g.stroke();
  text(sour ? 'SOUR' : 'MILK', gx + gw / 2, gy - 10, 18, 'center');
  if (!bm) text('ROUND ' + c.round, gx + gw / 2, gy + gh + 24, 16, 'center');
  drawMilkFx();
}
function drawTrickDiscs() {
  var c = s.trick;

  if (c && c.type === 'rancid' && RMODE !== 'discs' && (c.phase === 'run' || c.phase === 'result')) drawGlass();   // (kept up with the result)
  if (c && c.type === 'rancid' && RMODE === 'bar') return;
  if (!c || (c.type !== 'buddha' && c.type !== 'rancid' && c.type !== 'lab') || c.phase !== 'run' || c.seg !== 'loop') return;
  var rk = c.type === 'rancid', lb = c.type === 'lab', RF = rk ? rRound : lb ? labRound : bRound, R = RF(c.round), Rn = RF(c.round + 1), RED = 'rgb(242, 32, 15)', toEnd = ((rk ? RK.total : lb ? labLoop(c).b : TK_T.b) - c.tt) / R.rate;
  // this round's discs still to come, then the next round's (seconds until each ring closes, counting on into the
  // next round at its speed): each shows once it's within the lead, the very next one solid with its ring closing
  var list = [];
  for (var j = c.hit; j < c.hits.length; j++) list.push({ h: c.hits[j], left: (c.hits[j].t - c.tt) / R.rate, lead: R.lead });
  (c.next || []).forEach(function (h) { list.push({ h: h, left: toEnd + (lb ? (labLoop(c).aligned ? 0 : LAB_BACK) + (h.t - labLoop(c).a) / Rn.rate : (h.t - (rk ? 0 : TK_M15)) / Rn.rate), lead: Rn.lead }); });
  for (var k = 0; k < list.length; k++) {
    var d = list[k];
    if (d.left > d.lead) break;
    var q = tkPt(d.h.at), now = k === 0;
    g.globalAlpha = now ? 1 : 0.4;
    if (rk && RMODE === 'drops') {   // a milk drop, its arrow in it, and a white ring closing on it
      // (the user) a small milk drop (or, in round 2, a sour one in its own colour), its arrow, and a round ring closing
      var dr = BR.disc * 0.72, dc = d.h.ing ? d.h.ing.col : '#ffffff';
      g.fillStyle = dc; milkDrop(q.x, q.y + 6, dr);
      text(ARROWS[d.h.key], q.x, q.y + 12, 22, 'center', COL.blue);
      if (now) { g.lineWidth = 4; g.strokeStyle = dc; circle(q.x, q.y, BR.disc + BR.ring * Math.max(0, d.left) / d.lead); g.stroke(); }
    } else {
      g.fillStyle = RED; circle(q.x, q.y, BR.disc); g.fill();
      text(ARROWS[d.h.key], q.x, q.y + 11, 30, 'center', '#ffffff');
      if (now) { g.lineWidth = 4; g.strokeStyle = RED; circle(q.x, q.y, BR.disc + BR.ring * Math.max(0, d.left) / d.lead); g.stroke(); }
    }
    g.globalAlpha = 1;
  }
}
function drawTrick() {
  var c = s.trick;
  if (!c) return;
  var cx = W / 2, RED = 'rgb(242, 32, 15)';
  // Escolar: the Jens power bar beside him, with the title and what to press over his head; frozen a moment once stopped
  if (c.type === 'escolar') {
    if (c.bar && c.phase === 'run') {
      drawBar(c.level);
      if (c.seg === 'trapeze') { tText('ESCOLAR COMBO!', cx, HEAD.y, HEAD.size); tText('Press ↑ as close to the top as you can', cx, HEAD.y2, HEAD.size2); }
    } else if (c.stopped >= 0 && c.st < 0.6) drawBar(c.stopped);
  } else if (c.type === 'rancid' && RMODE === 'bar') {
    if (c.bar && c.phase === 'run') { drawBar(c.level); tText('RANCID MILK', cx, HEAD.y, HEAD.size); tText('Press ↑ as close to the top as you can', cx, HEAD.y2, HEAD.size2); }
    else if (c.stopped >= 0 && c.st < 0.6) drawBar(c.stopped);
  } else if (c.type === 'yuuki') {
    // Yuuki Slack: the bar, marked where it has to reach, and what that is above it
    // (further right than the other bars: the yoyo's laps round his pointing hand swing out to where they are)
    var nd = yuNeed(c.barN || 1), bx = BAR.cx; BAR.cx = YU_BAR_X;
    if (c.bar && c.phase === 'run') {
      drawBar(c.level, YU_NEED_AT[nd]);
      text(ESC_NAMES[nd].replace('!', '') + ' OR BETTER', BAR.cx, BAR.y - 14, 15, 'center', '#ffffff');
      if (c.seg === 'trapeze') { tText('YUUKI SLACK!', cx, HEAD.y, HEAD.size); tText('Press ↑ above the arrows for every rep', cx, HEAD.y2, HEAD.size2); }
    } else if (c.stopped >= 0 && c.st < 0.6) drawBar(c.stopped, YU_NEED_AT[nd]);
    BAR.cx = bx;
  } else if (c.phase === 'run' && c.round === 1 && c.hit === 0 && !c.ann) {
    if (c.type === 'rancid') { tText('RANCID MILK', cx, HEAD.y, HEAD.size); tText(RMODE === 'drops' ? 'Press each arrow as its ring closes to fill the glass' : 'Press each arrow as its ring closes', cx, HEAD.y2, HEAD.size2); }
    else { tText("BUDDHA'S REVENGE", cx, HEAD.y, HEAD.size); tText('Press each arrow as its ring closes', cx, HEAD.y2, HEAD.size2); }
  }
  // a landed trick or a new round, popping up in its colour (the Eiffel Tower's red)
  if (c.ann && c.ann.t < c.ann.len) {
    var a = c.ann, pop = Math.min(1, a.t / 0.12), size = Math.round(HEAD.size * (0.6 + 0.4 * pop));
    g.globalAlpha = a.t > a.len - 0.3 ? Math.max(0, (a.len - a.t) / 0.3) : 1;
    tText(a.text, cx, HEAD.y, size, a.color);
    if (a.pts) tText(a.pts, cx, HEAD.y2, HEAD.size2, '#ffffff');
    if (a.sub) tText(a.sub, cx, HEAD.y3, HEAD.size2, a.color);
    g.globalAlpha = 1;
  }
  // the end's title: up through the result and the zoom out, fading over the zoom out's last part
  if (c.title && (c.phase === 'result' || c.phase === 'shrink')) {
    g.globalAlpha = c.phase === 'shrink' ? Math.max(0, Math.min(1, (TRICK.shrink - c.t) / 0.25)) : 1;
    tText(c.title, cx, HEAD.y, HEAD.size, c.tcol || RED);
    tText(c.sub, cx, HEAD.y2, HEAD.size2, '#ffffff');
    g.globalAlpha = 1;
  }
}
// the yoyo picker on the start screen (once one is unlocked), in one row above his head: the red yoyo and the ones
// unlocked, the chosen one boxed, "choose your yoyo" above. The row is never wider than the lines of words above it
// (PICK_SPAN): with more yoyos than fit, it scrolls sideways (smoothly) to keep the chosen one in view as the arrows
// move through them
var PICK_SPAN = 560, pickScroll = null;
function drawPicker(cx, y) {
  var size = 40, list = yoyoList(), n = list.length, apart = n > 2 ? 90 : 150, sel = Math.max(0, list.indexOf(yoyoNow()));
  var fits = Math.floor(PICK_SPAN / apart) + 1, half = n > fits ? PICK_SPAN / 2 : (n > 2 ? apart * (n - 1) / 2 : apart);
  // which place sits at the row's middle: the middle of them all if they fit, else following the chosen one
  var want = n <= fits ? (n - 1) / 2 : Math.max((fits - 1) / 2, Math.min(n - 1 - (fits - 1) / 2, sel));
  pickScroll = pickScroll === null ? want : pickScroll + (want - pickScroll) * 0.2;
  if (Math.abs(want - pickScroll) < 0.002) pickScroll = want;
  text('←', cx - half - 44, y + 8, 24, 'center'); text('→', cx + half + 44, y + 8, 24, 'center');
  text('choose your yoyo', cx, y - 34, 16, 'center');
  g.save(); g.beginPath(); g.rect(cx - half - size / 2 - 8, y - size, 2 * half + size + 16, 2 * size); g.clip();
  list.forEach(function (name, i) {
    var img = yoyoImgOf(name), x = n > 2 ? cx + (i - pickScroll) * apart : cx + (i ? 1 : -1) * apart;
    if (!ready(img) || Math.abs(x - cx) > half + size) return;
    var k = size / Math.max(img.naturalWidth, img.naturalHeight), w = img.naturalWidth * k, h = img.naturalHeight * k;
    // fading toward the row's ends when it scrolls
    var edge = n > fits ? Math.max(0, Math.min(1, (half + size / 2 - Math.abs(x - cx)) / (size * 0.9))) : 1;
    g.globalAlpha = (name === yoyoNow() ? 1 : 0.45) * edge;
    g.drawImage(img, x - w / 2, y - h / 2, w, h);
    g.globalAlpha = edge;
    if (name === yoyoNow()) { g.strokeStyle = COL.yellow; g.lineWidth = 3; g.strokeRect(x - size / 2 - 6, y - size / 2 - 6, size + 12, size + 12); }
    g.globalAlpha = 1;
  });
  g.restore();
}
function drawOverlay() {
  var cx = W / 2, blink = Math.floor(Date.now() / 450) % 2;
  if (PRACTICE) {
    if (s.practiceWait && !s.unlock) {   // (not over an unlock announcement)
      tText(PRACTICE === 'escolar' ? 'ESCOLAR COMBO!' : PRACTICE === 'yuuki' ? 'YUUKI SLACK!' : PRACTICE === 'rancid' ? 'RANCID MILK!' : "BUDDHA'S REVENGE", cx, HEAD.y, HEAD.size);
      tText(s.score ? 'Last run: ' + fmt(s.score) : PRACTICE === 'escolar' ? 'Stop the bar as close to the top as you can' : PRACTICE === 'yuuki' ? 'Stop each bar above its arrows for another rep' : PRACTICE === 'rancid' && RMODE === 'drops' ? 'Press each drop\'s arrow as its ring closes: fill the glass' : 'Press each arrow as its ring closes', cx, HEAD.y2, HEAD.size2, '#ffffff');
      if (blink) tText('Press ↑ to play', cx, HEAD.y3 + 12, 28);
    }
    return;
  }
  if (s.mode === 'title') {
    if (ready(logo)) g.drawImage(logo, cx - 193, 36, 386, 94);
    text('← → aim, then steer     ↑ zip the yoyo     ↓ pull it back', cx, 160, 24, 'center');
    text('60 seconds. Hit several in one zip to multiply.', cx, 188, 20, 'center');
    text('Hit the faces and yo-yos for trick bonuses.', cx, 211, 20, 'center');
    if (blink) text('Press ↑ to start', cx, 245, 28, 'center');
    if (anyUnlocked()) drawPicker(cx, 304);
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
    if (s.hideBoards && anyUnlocked()) drawPicker(cx, 304);   // (the user) ↓: the start screen's yoyo picker, in the boards' place
    else if (anyUnlocked() && s.overT > 1 && !lbBusy()) text('←  yoyo: ' + (UNLOCKS[yoyoNow()] ? UNLOCKS[yoyoNow()].name : 'RED') + '  →', cx, 288, 18, 'center');
    if (lb && lb.phase === 'error' && s.overT > 1 && !s.hideBoards) text('Leaderboard offline', cx, 262, 18, 'center');
  }
  // the boards show after a round (where your new place is marked); the start screen keeps clear of them, since the
  // page lists them in their own box below the game
  // (the user) ↓ takes them off that screen (for the rest of it) and brings up the yoyo picker
  if (s.mode === 'over' && s.overT > 0.4 && boards && !s.hideBoards) {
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
  if (!OPEN) {   // closed: the logo, him, and the notice
    if (ready(logo)) g.drawImage(logo, W / 2 - 193, 36, 386, 94);
    if (ready(pic)) g.drawImage(pic, PIC.x, PIC.y, PIC.w * PIC.s, PIC.h * PIC.s);
    text(CLOSED_MSG, W / 2, 196, 34, 'center');
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; ctx.drawImage(buf, 0, 0, buf.width, buf.height, 0, 0, cv.width, cv.height);
    return;
  }
  if (ready(pic)) {
    var z = s.zoom, tl = zoomPt({ x: PIC.x, y: PIC.y }, z);
    g.drawImage(pic, tl.x, tl.y - s.lift, PIC.w * PIC.s * z, PIC.h * PIC.s * z);
  }
  drawAim();
  for (var i = 0; i < s.targets.length; i++) drawTarget(s.targets[i]);
  drawTrickDiscs();
  drawStrings();
  drawYoyo();
  drawTrickFront();
  drawFx();
  drawCombo();
  drawTrick();
  drawHud();
  drawUnlock();
  drawOverlay();
  drawSpeaker();
  drawSizeBtn();
  drawPauseBtn();
  drawCollBtn();
  // blow the buffer up to the page without smoothing: chunky pixels
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(buf, 0, 0, buf.width, buf.height, 0, 0, cv.width, cv.height);
}

/* ---------- input + loop ---------- */
// a speaker symbol in the bottom-left corner toggles the sound: sound waves when on, an X when off
var SOUND_BTN = { x: 22, y: H - 50, w: 52, h: 36 };
// the sound and big-screen buttons are drawn this much smaller (the user: 15%), shrunk toward their bottom-left
// corners; their click areas shrink with them (btnBox)
var BTN_K = 0.85;
function btnBox(B) { return { x: B.x, y: B.y + B.h * (1 - BTN_K), w: B.w * BTN_K, h: B.h * BTN_K }; }
function btnShrink(B) { g.translate(B.x, B.y + B.h); g.scale(BTN_K, BTN_K); g.translate(-B.x, -(B.y + B.h)); }
function drawSpeaker() {
  g.save(); btnShrink(SOUND_BTN); drawSpeaker0(); g.restore();
}
function drawSpeaker0() {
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
  var B = btnBox(SOUND_BTN);
  return x >= B.x - 8 && x <= B.x + B.w + 8 && y >= B.y - 8 && y <= B.y + B.h + 8;
}
// An expand symbol in the bottom-right corner opens the game at twice its size (as wide as the window allows),
// centred over a dimmed page; the same button (now arrows pointing in), Esc, or a click outside puts it back.
// (beside the sound button, on the left; F does it too)
// (the user, 2026-12-20) bottom-right, where the collection button was (that's in the page's header now); its right and
// bottom edges where that button's were (it's drawn shrunk by BTN_K from its bottom-left corner)
var SIZE_BTN = { x: W - 22 - Math.round(92 * BTN_K), y: H - 66, w: 92, h: 54 }, big = false, backdrop = null;
// (the user) the pause button: beside PRESS F, the sound button's size and look (a plain yellow sign, no box); two
// bars while it's going, a play triangle while it's paused (whatever paused it). Always there; it works in a round
var PAUSE_BTN = { x: 84, y: H - 50, w: 52, h: 36 };   // (beside the sound button: the bottom-left keeps just those two)
function pauseBtnOn() { return OPEN && !PRACTICE; }
function drawPauseBtn() {
  if (!pauseBtnOn()) return;
  g.save(); btnShrink(PAUSE_BTN);
  var x = PAUSE_BTN.x, y = PAUSE_BTN.y, w = PAUSE_BTN.w, h = PAUSE_BTN.h;
  var cy = y + h / 2, bh = 34, bw = 10;
  g.fillStyle = COL.yellow;
  if (isPaused()) { g.beginPath(); g.moveTo(x + 12, cy - bh / 2); g.lineTo(x + 12, cy + bh / 2); g.lineTo(x + 12 + bh * 0.85, cy); g.closePath(); g.fill(); }
  else { g.fillRect(x + 10, cy - bh / 2, bw, bh); g.fillRect(x + 10 + bw + 9, cy - bh / 2, bw, bh); }
  g.restore();
  // paused (not under the arcade's banner, which says its own): the word, in the middle
  if (isPaused() && !pauseWhy.banner) { text('PAUSED', W / 2, 250, 56, 'center'); text('Press space to carry on', W / 2, 290, 22, 'center'); }
}
function pauseToggle() { if (isPaused()) { pauseWhy.button = pauseWhy.tab = false; } else setPause('button', true); SFX.wake(); SFX.press(); }
function overPauseBtn(e) {
  if (!pauseBtnOn()) return false;
  var r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
  var B = btnBox(PAUSE_BTN);
  return x >= B.x - 6 && x <= B.x + B.w + 6 && y >= B.y - 6 && y <= B.y + B.h + 6;
}
function drawSizeBtn() { g.save(); btnShrink(SIZE_BTN); drawSizeBtn0(); g.restore(); }
function drawSizeBtn0() {
  var x = SIZE_BTN.x, y = SIZE_BTN.y, w = SIZE_BTN.w, h = SIZE_BTN.h, a = big ? 13 : 18;   // (shorter pointing in: clear of PRESS F)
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
  // (the user) PRESS F inside it, F being the key that does the same
  text('PRESS F', x + w / 2, y + h / 2 + 7, 18, 'center');   // (one line, through the gap between the corners)
}
function overSizeBtn(e) {
  var r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
  var B = btnBox(SIZE_BTN);
  return x >= B.x - 8 && x <= B.x + B.w + 8 && y >= B.y - 8 && y <= B.y + B.h + 8;
}
// (the user) full screen is the game alone, centred: no music player and no collection beside it (the music player
// stays behind the blue, as it was; the collection closes, and comes back out after if it was out)
var EDGE = 16, normCvW = 0, collWasOut = false;
function bigLayout() {
  var w = Math.min(2 * normCvW, window.innerWidth - 2 * EDGE, (window.innerHeight - 2 * EDGE) * W / H);
  cv.parentNode.style.width = Math.round(w) + 'px';
}
function setBig(on) {
  var scr = cv.parentNode;
  if (on === big || !scr) return;
  if (on) normCvW = cv.clientWidth;
  big = on;
  // hold the game's place on the page while it's lifted out, so nothing below jumps up
  if (scr.parentNode) scr.parentNode.style.minHeight = on ? scr.parentNode.offsetHeight + 'px' : '';
  if (on && !backdrop) {
    backdrop = document.createElement('div'); backdrop.className = 'zip-backdrop';
    backdrop.addEventListener('click', function () { setBig(false); });
    document.body.appendChild(LIFE.mine(backdrop));
  }
  if (!on) scr.style.width = '';
  scr.classList.toggle('zip-big', on);
  document.documentElement.classList.toggle('zip-big-open', on);
  if (on) { collWasOut = !!(coll && coll.open); if (collWasOut) collOpen(false); bigLayout(); }
  else if (collWasOut) collOpen(true);
}

/* ---------- the YQYQ collection ---------- */
// A small button in the bottom-right corner (a tiny yellow butterfly yoyo seen side on, YQYQ, and COLLECTION under
// it) unfolds a tall box from the side of the game, exactly like the music player's (same left edge and width, the
// same unrolling): the 15 places of the collection, each yoyo with its name under it, and hollow yellow corners with a
// question mark for each one not unlocked yet. Drawn at the game's own low resolution. It's only to look at: the yoyo
// is chosen on the start screen. With the music player out it sits just below it, sliding down as the player opens and
// back up as it closes; otherwise its top is level with the game's.
var COLL_BTN = { x: W - 22 - 92, y: H - 58, w: 92, h: 46 }, coll = null;
// the box's layout, in page pixels: where the places start, each row's height, a place's size (its height follows)
var COLL_TOP = 24, COLL_ROW = 38, COLL_BOX = 34;   // (no names under them now: the rows sit closer)
var COLL_FOOT = 24;   // the foot of the box, for what unlocks the yoyo under the pointer
// (the user) in the arcade's column it looks as it used to: its yellow title over the yoyos, their names and clues at the foot
function cTop() { return COLL_TOP; }
function collHeight() { return cTop() + COLL_ROW * Math.ceil(COLL_SLOTS / 3) + COLL_FOOT + (coll && coll.inCol ? 0 : 2 + 4); }   // (and its frame)
// the butterfly yoyo side on: two halves flaring out from a thin axle
function butterfly(x, y, r, col) {
  g.fillStyle = col; g.beginPath();
  [-1, 1].forEach(function (d) {
    g.moveTo(x + d * 1.4, y - r * 0.38); g.lineTo(x + d * r * 0.95, y - r); g.lineTo(x + d * r * 0.95, y + r); g.lineTo(x + d * 1.4, y + r * 0.38); g.closePath();
  });
  g.fill();
}
var collHover = false;
function drawCollBtn() {
  if (big || window.ARCADE) return;   // (the arcade: the toggle is the yoyo in the header)
  var x = COLL_BTN.x, y = COLL_BTN.y, w = COLL_BTN.w, h = COLL_BTN.h, on = coll && coll.open, RED = 'rgb(242, 32, 15)';
  // like the music note: red on yellow on hover and while open; yellow on red on hover while open
  var bg = on && collHover ? RED : (on || collHover ? COL.yellow : null);
  if (bg) { g.fillStyle = bg; g.fillRect(x, y, w, h); }
  g.strokeStyle = bg || COL.yellow; g.lineWidth = 3; g.strokeRect(x, y, w, h);
  var fg = on && collHover ? COL.yellow : (bg ? RED : COL.yellow);
  // (the user) the yoyo and YQYQ together, centred above COLLECTION
  g.font = 'bold 16px ' + FONT; var tw = g.measureText('YQYQ').width, bw = 9 * 0.95 * 2, gap = 5.5, left = x + w / 2 - (bw + gap + tw) / 2;
  butterfly(left + bw / 2, y + 16, 9, fg);
  text('YQYQ', left + bw + gap, y + 22, 16, 'left', fg);
  text('COLLECTION', x + w / 2, y + 39, 12, 'center', fg);
}
function overCollBtn(e) {
  if (big || window.ARCADE) return false;
  var r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
  return x >= COLL_BTN.x - 4 && x <= COLL_BTN.x + COLL_BTN.w + 4 && y >= COLL_BTN.y - 4 && y <= COLL_BTN.y + COLL_BTN.h + 4;
}
function collBuild() {
  if (coll) return coll;
  var art = cv.closest ? cv.closest('.entry') : null;
  if (!art) return null;
  if (!document.getElementById('zip-coll-css')) {
    var css = document.createElement('style'); css.id = 'zip-coll-css';
    // the music player's box exactly: blue, a red 2px frame, unrolling to the right; it also slides up and down
    css.textContent =
      '.zip-coll{position:absolute;left:calc(100% + 12px);top:0;z-index:29;width:160px;box-sizing:border-box;background:var(--blue);border:2px solid var(--red);' +
        'clip-path:inset(0 100% 0 0);visibility:hidden;transition:clip-path .3s ease,top .3s ease,visibility 0s linear .3s}' +
      '.zip-coll.open{clip-path:inset(0 0 0 0);visibility:visible;transition:clip-path .3s ease,top .3s ease}' +
      '.zip-coll.zq{transition:none}' +
      '.zip-coll canvas{display:block;width:100%;height:100%;image-rendering:pixelated}' +
      // while the collection is out, the music player unrolls downward from its top edge and rolls back up (instead
      // of from the side), and the box slides down and up with it
      'html.zip-coll-out .mu-panel{clip-path:inset(0 0 100% 0)}html.zip-coll-out .mu-panel.open{clip-path:inset(0 0 0 0)}';
    document.head.appendChild(LIFE.mine(css));
  }
  if (getComputedStyle(art).position === 'static') art.style.position = 'relative';
  var p = document.createElement('div'); p.className = 'zip-coll'; p.setAttribute('aria-label', 'YQYQ collection');
  p.innerHTML = '<canvas></canvas>';
  // (on the arcade page: in its right-hand column, the bottom section, under its own title bar)
  var slot = document.getElementById('arc-coll');
  (slot || art).appendChild(p);
  coll = { el: p, art: art, cv: p.firstChild, open: false, hover: -1, inCol: !!slot };
  // the pointer over a place: which one (by the box's own layout)
  function hoverAt(e) {
    var r = coll.cv.getBoundingClientRect(), k = coll.cv.clientWidth / (r.width || 1), px = (e.clientX - r.left) * k, py = (e.clientY - r.top) * k;
    var col = Math.floor(px / (coll.cv.clientWidth / 3)), row = Math.floor((py - cTop()) / COLL_ROW), i = row * 3 + col;
    return py >= cTop() && row < Math.ceil(COLL_SLOTS / 3) && col >= 0 && col < 3 && i < COLL_SLOTS ? i : -1;
  }
  coll.cv.addEventListener('mousemove', function (e) {
    var i = hoverAt(e); if (i !== coll.hover) { coll.hover = i; collRefresh(); }
    coll.cv.style.cursor = collPickable(i) ? 'pointer' : 'default';
  });
  // between games (the start and end screens), clicking a yoyo you have makes it his
  coll.cv.addEventListener('click', function (e) {
    var i = hoverAt(e);
    if (collPickable(i)) { pickYoyo(COLLECTION[i]); SFX.wake(); SFX.press(); }
  });
  coll.cv.addEventListener('mouseleave', function () { if (coll.hover !== -1) { coll.hover = -1; collRefresh(); } });
  // follow the music player up and down; it may not be built yet (the panel now opens as the page loads), so wait for it
  var follow = function () {
    var mu = document.getElementById('mu-panel');
    if (!mu) return false;
    new MutationObserver(collPlace).observe(mu, { attributes: true, attributeFilter: ['class'] });
    collPlace(); return true;
  };
  if (window.MutationObserver && !follow()) {
    var wait = new MutationObserver(function () { if (follow()) wait.disconnect(); });
    wait.observe(document.documentElement, { childList: true, subtree: true });
  }
  LIFE.on(window, 'resize', function () { collPlace(); collRefresh(); });
  return coll;
}
// in line with the music player: its left edge, and just under it while it's out
function collPlace() {
  if (!coll) return;
  if (coll.inCol) { coll.el.style.height = collHeight() + 'px'; return; }   // (the arcade's column places it)
  var art = coll.art, ar = art.getBoundingClientRect(), k = art.offsetHeight / (ar.height || 1), mu = document.getElementById('mu-panel'), top = 0;
  if (mu && !mu.classList.contains('mu-inside')) {
    var mr = mu.getBoundingClientRect();
    coll.el.style.left = Math.round((mr.left - ar.left) * k - art.clientLeft) + 'px';   // (measured from inside its frame)
    coll.el.style.width = Math.round(mr.width * k) + 'px';
    if (mu.classList.contains('open')) top = Math.max(0, (mr.bottom - ar.top) * k + 12 - art.clientTop);
  }
  coll.el.style.top = Math.round(top) + 'px';
  coll.el.style.height = collHeight() + 'px';
}
// a place you can pick from: a yoyo you have, while no game (or trick) is going on
// (the arcade: on another tab ZIP is held, so a yoyo can be picked then too: it's the one used in every game)
function collPickable(i) { var n = COLLECTION[i]; return i >= 0 && !!n && haveYoyo(n) && ((s.mode !== 'play' && !s.trick && !s.combo) || (window.ARCADE && window.ARCADE.tab !== 'zip')); }
// a place's hollow yellow corners
function collCorners(x, cx, cy, box, col) {
  var hb = box / 2 - 2, a = 7;
  x.strokeStyle = col || COL.yellow; x.lineWidth = 2; x.lineCap = 'square'; x.beginPath();
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (d) {
    var px = cx + d[0] * hb, py = cy + d[1] * hb;
    x.moveTo(px - d[0] * a, py); x.lineTo(px, py); x.lineTo(px, py - d[1] * a);
  });
  x.stroke();
}
// the box's picture, at the game's resolution (as many of its pixels to a page pixel as the game has)
function collRefresh() {
  if (window.DRQside && window.DRQside.collRefresh) window.DRQside.collRefresh();   // (the side column's collection: picks and unlocks show there)
  if (!coll || !coll.open) return;
  var c = coll.cv, cw = c.clientWidth, ch = c.clientHeight;
  if (!cw || !ch) return;
  var gk = buf.width / (cv.clientWidth || W);            // game pixels per page pixel
  var bw = Math.max(1, Math.round(cw * gk)), bh = Math.max(1, Math.round(ch * gk));
  var b = coll.buf || (coll.buf = document.createElement('canvas')); b.width = bw; b.height = bh;
  var x = b.getContext('2d');
  x.setTransform(gk, 0, 0, gk, 0, 0); x.imageSmoothingEnabled = true;
  x.fillStyle = COL.blue; x.fillRect(0, 0, cw, ch);
  function t(str, tx, ty, size, color) { x.font = 'bold ' + size + 'px ' + FONT; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = color || COL.yellow; x.fillText(str, tx, ty); }
  t('YQYQ COLLECTION', cw / 2, 17, 12);
  var cols = 3, colW = cw / cols, top = cTop(), rowH = COLL_ROW, box = COLL_BOX, note = '';
  for (var i = 0; i < COLL_SLOTS; i++) {
    var n = COLLECTION[i], cx = colW * (i % cols + 0.5), cy = top + rowH * Math.floor(i / cols) + box / 2 + 2;
    if (n && haveYoyo(n)) {
      var img = yoyoImgOf(n);
      if (ready(img)) { var s2 = (box - 2) / Math.max(img.naturalWidth, img.naturalHeight), w2 = img.naturalWidth * s2, h2 = img.naturalHeight * s2; x.drawImage(img, cx - w2 / 2, cy - h2 / 2, w2, h2); }
      // with the pointer on it: its corners, and its name at the foot
      if (i === coll.hover) { collCorners(x, cx, cy, box); note = yoyoName(n); }
    } else {
      // a blur of what's to come, behind the question mark
      var ti = n && teaseImg[n];
      if (ti && ready(ti)) { var s3 = (box - 2) / Math.max(ti.naturalWidth, ti.naturalHeight); x.globalAlpha = 0.85; x.drawImage(ti, cx - ti.naturalWidth * s3 / 2, cy - ti.naturalHeight * s3 / 2, ti.naturalWidth * s3, ti.naturalHeight * s3); x.globalAlpha = 1; }
      // hollow: just the corners, in yellow, and a question mark (a blur's corners only while the pointer's on it)
      var teased = !!(ti && ready(ti)), hov = i === coll.hover;
      if (!teased || hov) collCorners(x, cx, cy, box);
      t('?', cx, cy + 7, 18);
      if (teased && hov && TEASE_HOW[n]) note = TEASE_HOW[n];
    }
  }
  // at the foot: the name of the yoyo under the pointer, or what unlocks the blur under it: one line if it fits, else two, smaller if need be
  if (note) {
    var fy = ch - COLL_FOOT, fsz = 10, lines = [note];
    x.font = 'bold ' + fsz + 'px ' + FONT;
    if (x.measureText(note).width > cw - 8) {
      var wds = note.split(' '), half = Math.ceil(wds.length / 2); lines = [wds.slice(0, half).join(' '), wds.slice(half).join(' ')];
      while (fsz > 6 && Math.max(x.measureText(lines[0]).width, x.measureText(lines[1]).width) > cw - 8) { fsz -= 0.5; x.font = 'bold ' + fsz + 'px ' + FONT; }
    }
    if (lines.length > 1) fsz = Math.min(fsz, 9.5);
    lines.forEach(function (L, j) { t(L, cw / 2, fy + (lines.length === 1 ? 14 : 9) + j * 10.5, fsz); });   // (yellow, like all its lettering)
  }
  var dpr = window.devicePixelRatio || 1, W2 = Math.round(cw * dpr), H2 = Math.round(ch * dpr);
  if (c.width !== W2 || c.height !== H2) { c.width = W2; c.height = H2; }
  var o = c.getContext('2d'); o.imageSmoothingEnabled = false; o.drawImage(b, 0, 0, bw, bh, 0, 0, W2, H2);
}
function collOpen(on) {
  if (!on && !coll) return;
  if (!collBuild()) return;
  coll.open = on; collPlace();
  coll.el.classList.toggle('open', on);
  document.documentElement.classList.toggle('zip-coll-out', on);
  collRefresh();
}
LIFE.on(window, 'resize', function () { if (big) bigLayout(); });
cv.addEventListener('click', function (e) {
  if (overSoundBtn(e)) { SFX.toggle(); SFX.wake(); SFX.press(); }
  else if (overSizeBtn(e)) { setBig(!big); SFX.wake(); SFX.press(); }
  else if (overPauseBtn(e) && s.mode === 'play') pauseToggle();
  else if (overCollBtn(e)) {   // (silent: the user wanted no sound for it)
    var on = !(coll && coll.open); collOpen(on);
    try { localStorage.setItem('zipCollOpen', on ? '1' : '0'); } catch (e2) {}
  }
});
// the collection starts open, and a refresh keeps it as it was left (open or closed); it's there already, without unrolling
// (a page with the site's side column, js/side.js, which loads after this: its collection is the one; ZIP's own isn't made)
if (OPEN) LIFE.on(document, 'DOMContentLoaded', function () {
  if (window.DRQside) return;
  var keep; try { keep = localStorage.getItem('zipCollOpen'); } catch (e) {}
  if (keep === '0' || !collBuild()) return;
  coll.el.classList.add('zq'); collOpen(true);
  LIFE.after(function () { coll.el.classList.remove('zq'); }, 600);
});
// (the arcade's other games: the yoyo picked, and any yoyo's picture by name)
window.ZIP_YOYO = { now: function () { return yoyoNow(); }, img: function (n) { return n && n !== 'red' ? yoyoImgOf(n) : yoyoImg; }, ready: ready, onPick: [],
  // (the side column's collection picks through these: not mid-round on ZIP's own tab)
  // (the Trick Laboratory and Buddha 1v1: a yoyo won there, and ZIP's announcement of it, t seconds in, on a canvas set to ZIP's own
  // 1045 x 640; unlock is false if it was already won, drawUnlock false once it's over)
  unlock: function (n, quiet, again) { if (!UNLOCKS[n] || (isUnlocked(n) && !again)) return false; unlockYoyo(n); if (!quiet) SFX.win(5); return true; },
  drawUnlock: function (n, t, to) { var was = g; g = to; try { drawUnlock({ t: t, name: n }); } finally { g = was; } return t <= UNLOCK_T; },
  pick: function (n) { unlocked[n] = isUnlocked(n); if (unlocked[n]) pickYoyo(n); },
  // (the side column, after a yoyo came or went through the chat: read the collection again; his yoyo given away: red)
  sync: function () { var was = yoyoNow(); Object.keys(UNLOCKS).forEach(function (n) { unlocked[n] = isUnlocked(n); }); collRefresh(); var now = yoyoNow(); if (now !== was) window.ZIP_YOYO.onPick.forEach(function (f) { f(now); }); },
  // (the user, 2026-12-25: in a round only while it's paused; between rounds as always)
  canPick: function () { return (s.mode !== 'play' && !s.trick && !s.combo) || isPaused() || !!(window.ARCADE && window.ARCADE.tab !== 'zip'); } };
// (the arcade column's title bar opens and folds it, as the button in the game does)
window.ZIP_COLL = { toggle: function () { if (window.DRQside) { window.DRQside.collToggle(); return; } var on = !(coll && coll.open); collOpen(on); try { localStorage.setItem('zipCollOpen', on ? '1' : '0'); } catch (e) {} }, isOpen: function () { return !!(coll && coll.open); } };
cv.addEventListener('mouseleave', function () { collHover = false; });
cv.addEventListener('mousemove', function (e) { collHover = overCollBtn(e); cv.style.cursor = overSoundBtn(e) || overSizeBtn(e) || overPauseBtn(e) || overCollBtn(e) ? 'pointer' : 'default'; });
var MAP = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Left: 'left', Right: 'right', Up: 'up', Down: 'down' };
// (the user, 2026-12-25) the space bar pauses ZIP and carries on, and does nothing else on its tab: caught before anything
// on the page hears it, so it can't press a button clicked earlier (the music player's), start the music or scroll the
// page. Typing (the chat, a username, a leaderboard name) keeps its spaces
function spaceKey(e) {
  if ((e.key !== ' ' && e.key !== 'Spacebar') || e.ctrlKey || e.altKey || e.metaKey || !OPEN) return;
  if (window.ARCADE && window.ARCADE.tab !== 'zip') return;
  if (e.target && (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable)) return;
  if (s.mode === 'over' && s.lb && s.lb.phase === 'enter') return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (e.type === 'keydown' && !e.repeat && s.mode === 'play' && pauseBtnOn()) pauseToggle();
}
LIFE.on(window, 'keydown', spaceKey, true);
LIFE.on(window, 'keyup', spaceKey, true);
LIFE.on(window, 'keydown', function (e) {
  if (!OPEN) return;
  if (window.ARCADE && window.ARCADE.tab !== 'zip') return;   // (another arcade tab has the keys)
  if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;   // (typing in the arcade's chat)
  if (isPaused() && MAP[e.key]) { e.preventDefault(); return; }
  if (big && e.key === 'Escape' && !(s.mode === 'over' && s.lb && s.lb.phase === 'enter')) { setBig(false); e.preventDefault(); return; }
  if (s.mode === 'over' && s.lb && s.lb.phase === 'enter') {
    SFX.wake();
    if (nameKey(e)) e.preventDefault();
    return;
  }
  // F: the big screen, on and off
  if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey) { setBig(!big); SFX.wake(); e.preventDefault(); return; }
  var k = MAP[e.key];
  if (!k) return;
  e.preventDefault();
  SFX.wake();   // browsers only allow sound after a key press or click
  if (s.trick) { if (!keys[k]) trickKey(k, true); keys[k] = true; return; }
  if (PRACTICE) { if (!keys[k] && k === 'up' && s.practiceWait) { s.practiceWait = false; s.score = 0; startTrick(PRACTICE); } keys[k] = true; return; }
  if (!keys[k]) {
    if (k === 'up') {
      if (s.combo && s.combo.phase === 'power') judgeCombo();
      else if (s.mode === 'title' || (s.mode === 'over' && s.overT > 1 && !lbBusy())) startRound();
    } else if (k === 'down' && s.mode === 'play' && !s.combo) recall();
    else if (k === 'down' && s.mode === 'over' && s.overT > 1 && !lbBusy()) { if (!s.hideBoards) { s.hideBoards = true; SFX.press(); } }
    else if ((k === 'left' || k === 'right') && anyUnlocked() && (s.mode === 'title' || (s.mode === 'over' && s.overT > 1 && !lbBusy()))) {
      var L = yoyoList(), at = L.indexOf(yoyoNow()) + (k === 'right' ? 1 : -1);
      pickYoyo(L[(at + L.length) % L.length]); SFX.press();
    }
  }
  keys[k] = true;
});
LIFE.on(window, 'keyup', function (e) {
  var k = MAP[e.key];
  if (!k) return;
  e.preventDefault();
  keys[k] = false;
  if (s.trick) trickKey(k, false);
  if (k === 'up') s.needRelease = false;
});
LIFE.on(window, 'blur', function () { keys.left = keys.right = keys.up = keys.down = false; s.needRelease = false; });
// leaving for another tab or window: the game waits (the browser stops its frames), but coming back costs a second
var AWAY_COST = 1;
LIFE.on(document, 'visibilitychange', function () {
  if (document.hidden) { s.away = s.mode === 'play' && !PRACTICE; if (s.away) setPause('away', true); return; }
  setPause('away', false);
  if (!s.away) return;
  s.away = false;
  if (s.mode !== 'play') return;
  s.time = Math.max(0.001, s.time - AWAY_COST);   // (at zero the round ends on the next frame, as usual)
  floatText('-' + AWAY_COST + ' sec', W / 2, 108);   // under the clock
  SFX.tick();
});

var STEP = 1 / 240, acc = 0, last = 0;
function frame(ts) {
  var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0;
  last = ts; acc += dt;
  if (isPaused()) acc = 0;   // (paused: everything holds still; it's still drawn)
  while (acc >= STEP) { update(STEP); acc -= STEP; }
  if (s.yoState !== 'rest') { s.trail.push({ x: s.yo.x, y: s.yo.y }); if (s.trail.length > 5) s.trail.shift(); }
  else if (s.trail.length) s.trail.shift();
  resize();
  render();
  LIFE.frame(frame);
}
newState('title');
if (PRACTICE) { newState('play'); s.practiceWait = true; }
// for testing (a page that sets window.ZIP_TEST): the game's state
if (window.ZIP_TEST) window.ZIP_TEST = { state: function () { return s; }, special: special, hit: hit, trickLook: trickLook, specialKinds: specialKinds, unlocked: unlocked, addTime: addTime, fire: fire, endRound: endRound, startTrick: startTrick, pickTrickGame: pickTrickGame, labGames: function () { return LAB_GAMES; } };
boardsBox();
lbRequest('GET', null, function () {});   // fill the leaderboard box below the game
LIFE.every(function () { if (s.mode !== 'play') lbRequest('GET', null, function () {}); }, 60000);   // and keep it live
LIFE.frame(frame);
})();
