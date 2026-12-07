/* Buddha's Revenge 1v1 on phones (the page's html.m, as on ZIP's page): the game needs arrow keys, so the game box
   shows ZIP's style of CRT score card instead: where to play it (with the Buddha 1v1 logo), the all-time top 10 and
   the recent matches from the game's server, and the yellow Buddha at the bottom, who now and then zips his yellow
   yoyo up to the logo and back. The CRT text drawing and the yoyo are js/zip-game.js's phone ones (phoneCrt,
   phoneYoyo), copied. */
(function () {
  'use strict';
  if (!document.documentElement.classList.contains('m')) return;
  var cv = document.getElementById('b1v1'), box = cv && cv.parentNode;
  if (!box) return;
  var URL_ = 'https://buddha-1v1.tyler-vno.workers.dev/scores';
  box.innerHTML =
    '<div class="zipm" data-m-flow>' +
      '<div class="zipm-crt" style="filter: none">' +
      '<p class="zipm-visit">Visit the Dr. Q Bellcurve site on your desktop to play ' +
        '<img class="zipm-logo" src="assets/buddha1v1index.png?v=2" alt="Buddha 1v1"></p>' +
      '<h3>ALL-TIME TOP 10 LEADERBOARD</h3><ol class="zipm-list" data-board="all"></ol>' +
      '<h3>RECENT MATCHES</h3><ol class="zipm-list b1m-matches" data-board="recent"></ol>' +
      '<p class="zipm-note"></p>' +
      '<p class="b1m-lap">Scores come from the victory lap: whoever wins a match plays on for their final round</p>' +
      '</div>' +
      '<img class="zipm-char" src="assets/buddha-yellow-cutout.png" alt="">' +
      '<canvas class="zipm-txt" aria-hidden="true"></canvas>' +
      '<canvas class="zipm-fx"></canvas>' +
    '</div>';
  var note = box.querySelector('.zipm-note');
  var crt = phoneCrt(box.querySelector('.zipm'));
  phoneYoyo(box.querySelector('.zipm'));
  function span(cls, text) { var s = document.createElement('span'); s.className = cls; s.textContent = text; return s; }
  function fill(data) {
    var all = box.querySelector('[data-board="all"]'), rec = box.querySelector('[data-board="recent"]');
    all.innerHTML = '';
    for (var i = 0; i < 10; i++) {
      var r = data && data.all && data.all[i], li = document.createElement('li');
      li.appendChild(span('zipm-rank', (i + 1) + '.'));
      li.appendChild(span('zipm-name', r ? r.name : '—'));
      li.appendChild(span('zipm-score', r ? String(r.score).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + ' R' + r.round : ''));
      all.appendChild(li);
    }
    // each match: the winner, then the loser, each with the games they won
    rec.innerHTML = '';
    var ms = (data && (data.recent || data.today)) || [];
    if (!ms.length) { var e = document.createElement('li'); e.appendChild(span('zipm-name', data ? 'No matches yet' : '—')); rec.appendChild(e); }
    ms.forEach(function (m) {
      var li = document.createElement('li');
      var w = document.createElement('div'); w.className = 'b1m-w'; w.appendChild(span('zipm-rank', String(m.ww))); w.appendChild(span('zipm-name', m.w));
      var l = document.createElement('div'); l.className = 'b1m-l'; l.appendChild(span('zipm-rank', String(m.lw))); l.appendChild(span('zipm-name', m.l));
      li.appendChild(w); li.appendChild(l); rec.appendChild(li);
    });
    if (crt) crt();
  }
  function load() {
    if (!window.fetch) { note.textContent = 'Leaderboard offline'; return; }
    fetch(URL_, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      if (j && j.all) { fill(j); note.textContent = ''; } else throw 0;
    }).catch(function () { note.textContent = 'Leaderboard offline'; if (crt) crt(); });
  }
  fill(null);
  load();
  setInterval(function () { if (!document.hidden) load(); }, 60000);

  // the CRT text: every word (and the logo) painted at its place into a low-resolution buffer, with the phosphor
  // glow and colour fringe, blown up onto the card without smoothing (the real text stays underneath, see-through
  // only once the drawing has worked)
  function phoneCrt(panel) {
    var area = panel.querySelector('.zipm-crt'), c = panel.querySelector('.zipm-txt');
    var out = c.getContext && c.getContext('2d');
    if (!out) return function () {};
    var buf = document.createElement('canvas'), g = buf.getContext('2d'), pending = false;
    function draw() {
      pending = false;
      try {
        var pr = panel.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
        var B = (dpr >= 2 ? 3 : 2) / dpr;
        var W = Math.ceil(pr.width), H = Math.ceil(pr.height);
        buf.width = Math.ceil(W / B); buf.height = Math.ceil(H / B);
        c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
        g.setTransform(1 / B, 0, 0, 1 / B, 0, 0);
        g.clearRect(0, 0, W, H);
        g.textBaseline = 'alphabetic';
        var panelInk = getComputedStyle(panel).color;   // (the real text turns see-through once drawn)
        var walker = document.createTreeWalker(area, NodeFilter.SHOW_TEXT, null, false), node, range = document.createRange();
        while ((node = walker.nextNode())) {
          var el = node.parentNode, cs = getComputedStyle(el), txt = node.nodeValue, m, re = /\S+/g;
          g.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
          // the losers' lines and the note dimmer
          var ink = el.closest && el.closest('.b1m-l, .b1m-lap') ? 'rgba(255, 229, 41, .62)' : panelInk, clip = cs.overflow === 'hidden' ? el.getBoundingClientRect() : null;
          while ((m = re.exec(txt))) {
            range.setStart(node, m.index); range.setEnd(node, m.index + m[0].length);
            var r = range.getClientRects()[0];
            if (!r || !r.width) continue;
            var mt = g.measureText(m[0]), asc = mt.fontBoundingBoxAscent, desc = mt.fontBoundingBoxDescent;
            var x = r.left - pr.left, y = (asc ? r.top + (r.height - asc - desc) / 2 + asc : r.top + r.height * 0.78) - pr.top;
            g.save();
            if (clip) { g.beginPath(); g.rect(clip.left - pr.left, clip.top - pr.top, clip.width, clip.height); g.clip(); }
            g.fillStyle = 'rgba(255, 40, 20, .38)'; g.fillText(m[0], x - 1, y);
            g.fillStyle = 'rgba(60, 170, 255, .32)'; g.fillText(m[0], x + 1, y);
            g.shadowColor = 'rgba(255, 229, 41, .6)'; g.shadowBlur = 6 / B;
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
        out.clearRect(0, 0, c.width, c.height);
        out.drawImage(buf, 0, 0, buf.width, buf.height, 0, 0, buf.width * B * dpr, buf.height * B * dpr);
        area.classList.add('zipm-drawn');
      } catch (e) { area.classList.remove('zipm-drawn'); }
    }
    function later() { if (!pending) { pending = true; window.requestAnimationFrame(draw); } }
    window.addEventListener('resize', later);
    window.addEventListener('load', later);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(later);
    [].forEach.call(area.querySelectorAll('img'), function (im) { im.addEventListener('load', later); });
    later();
    return later;
  }

  // the yellow Buddha holds his yellow yoyo on its mounted string; every few seconds he zips it up in an arc to the
  // logo and it whips back to his hand (in the original picture's pixels, 896 x 1200, as in the game)
  function phoneYoyo(panel) {
    var c = panel.querySelector('.zipm-fx'), who = panel.querySelector('.zipm-char'), logo = panel.querySelector('.zipm-logo');
    var ctx = c.getContext && c.getContext('2d');
    if (!ctx) return;
    var yoyo = new Image(); yoyo.src = 'assets/zip-yoyo-yellow.png';
    var SPRITE = { x: 484, y: 704, w: 178, h: 194 }, REST0 = { x: SPRITE.x + SPRITE.w / 2, y: SPRITE.y + SPRITE.h / 2 }, KNOT0 = { x: 240, y: 641 };
    var STRINGS0 = [[[240, 641], [REST0.x, REST0.y + 4], [786, 598]], [[REST0.x + 4, REST0.y - 3], [789, 584]]];
    var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var shot = null, nextAt = performance.now() + 1500, geo = null;
    function measure() {
      var pr = panel.getBoundingClientRect(), cr = who.getBoundingClientRect(), lr = logo.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
      if (c.width !== Math.round(pr.width * dpr) || c.height !== Math.round(pr.height * dpr)) { c.width = Math.round(pr.width * dpr); c.height = Math.round(pr.height * dpr); }
      var k = cr.width / 896;
      geo = { dpr: dpr, k: k, pt: function (x, y) { return { x: cr.left - pr.left + x * k, y: cr.top - pr.top + y * k }; },
        target: { x: lr.left - pr.left + lr.width / 2, y: lr.top - pr.top + lr.height / 2 } };
    }
    function bez(a, q, b, t) { var u = 1 - t; return { x: u * u * a.x + 2 * u * t * q.x + t * t * b.x, y: u * u * a.y + 2 * u * t * q.y + t * t * b.y }; }
    function draw(now) {
      if (!geo || !who.complete || !who.naturalWidth) return;
      var k = geo.k, rest = geo.pt(REST0.x, REST0.y), knot = geo.pt(KNOT0.x, KNOT0.y), pos = rest, spin = 0;
      ctx.setTransform(geo.dpr, 0, 0, geo.dpr, 0, 0);
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.strokeStyle = 'rgb(228, 228, 222)'; ctx.lineWidth = Math.max(1, 7.5 * k); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (shot) {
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
      if (!shot) STRINGS0.forEach(function (line) {
        ctx.beginPath();
        line.forEach(function (p, i) { var q = geo.pt(p[0], p[1]); if (i) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); });
        ctx.stroke();
      });
      else { ctx.beginPath(); ctx.moveTo(knot.x, knot.y); ctx.lineTo(pos.x, pos.y); ctx.stroke(); }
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
})();
