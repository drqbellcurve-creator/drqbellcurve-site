/* Buddha's Revenge 1v1 on phones (the page's html.m, as on ZIP's page): the game needs arrow keys, so its two boxes show
   ZIP's style of CRT card instead (the user, 2026-12-25). The game's box: the Buddha 1v1 logo, where to play it, and the
   yellow Buddha, who now and then zips his yellow yoyo up to the logo and back. The box under it: the all-time top 10 and
   the 7 latest matches from the game's server. The CRT text and the yoyo are js/zip-game.js's (window.ZIP_PHONE). */
(function () {
  'use strict';
  var P = window.ZIP_PHONE, LIFE = window.DRQlife;
  if (!document.documentElement.classList.contains('m') || !P) return;
  var cv = document.getElementById('b1v1'), top = cv && cv.parentNode, box = document.querySelector('.arc-lb[data-g="buddha"]');
  if (!top || !box) return;
  var URL_ = 'https://buddha-1v1.tyler-vno.workers.dev/scores';
  top.innerHTML =
    '<div class="zipm" data-m-flow>' +
      '<div class="zipm-crt" style="filter: none">' +
      '<img class="zipm-logo" src="assets/buddha1v1index.png?v=2" alt="Buddha 1v1">' +
      '<p class="zipm-visit">Visit the Dr. Q site on your desktop to play</p>' +
      '</div>' +
      '<img class="zipm-char" src="assets/buddha-yellow-cutout.png" alt="">' +
      '<canvas class="zipm-txt" aria-hidden="true"></canvas>' +
      '<canvas class="zipm-fx"></canvas>' +
    '</div>';
  P.crt(top.querySelector('.zipm'));
  P.yoyo(top.querySelector('.zipm'), 'assets/zip-yoyo-yellow.png');
  box.innerHTML =
    '<div class="zipm" data-m-flow><div class="zipm-crt" style="filter: none">' +
      '<h3>ALL-TIME TOP 10 LEADERBOARD</h3><ol class="zipm-list" data-board="all"></ol>' +
      '<h3>RECENT MATCHES</h3><ol class="zipm-list b1m-matches" data-board="recent"></ol>' +
      '<p class="zipm-note"></p>' +
      '<p class="b1m-lap zipm-dim">Scores come from your best round.</p>' +
    '</div><canvas class="zipm-txt" aria-hidden="true"></canvas></div>';
  var note = box.querySelector('.zipm-note'), crt = P.crt(box.querySelector('.zipm'));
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
    var ms = ((data && (data.recent || data.today)) || []).slice(0, 7);   // (the user: the latest 7)
    if (!ms.length) { var e = document.createElement('li'); e.appendChild(span('zipm-name', data ? 'No matches yet' : '—')); rec.appendChild(e); }
    ms.forEach(function (m) {
      var li = document.createElement('li');
      var w = document.createElement('div'); w.className = 'b1m-w'; w.appendChild(span('zipm-rank', String(m.ww))); w.appendChild(span('zipm-name', m.w));
      var l = document.createElement('div'); l.className = 'b1m-l zipm-dim'; l.appendChild(span('zipm-rank', String(m.lw))); l.appendChild(span('zipm-name', m.l));
      li.appendChild(w); li.appendChild(l); rec.appendChild(li);
    });
    crt();
  }
  function load() {
    fetch(URL_, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      if (j && j.all) { note.textContent = ''; fill(j); } else throw 0;
    }).catch(function () { note.textContent = 'Leaderboard offline'; crt(); });
  }
  fill(null);
  load();
  LIFE.every(function () { if (!document.hidden) load(); }, 60000);
})();
