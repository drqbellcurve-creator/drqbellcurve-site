/* A red "!" on the menu's Buddha 1v1 logo while someone is waiting in Buddha's Revenge 1v1's lobby (desktop only,
   like the game). It asks the game's server (the buddha-1v1 Worker, GET /status) when the page opens and every
   POLL seconds while it's open and showing; with js/nav.js swapping pages it carries on, and marks each new page's menu. */
(function () {
  'use strict';
  var desk = window.matchMedia && matchMedia('(min-width: 821px) and (hover: hover) and (pointer: fine)').matches;
  if (!desk || !window.fetch || window.DRQlobby) return;
  var URL_ = 'https://buddha-1v1.tyler-vno.workers.dev/status', POLL = 30, waiting = false, name = '';
  var st = document.createElement('style');
  st.textContent = '.side nav a.b1v1-link{position:relative}' +
    '.b1v1-bang{position:absolute;top:-7px;right:-12px;width:17px;height:17px;border-radius:50%;background:rgb(242,32,15);color:#fff;' +
    'font:bold 13px/17px Georgia,serif;text-align:center;box-shadow:0 0 0 2px rgb(0,10,168);pointer-events:none;animation:b1v1-bang 1s ease-in-out infinite alternate}' +
    '@keyframes b1v1-bang{from{transform:scale(1)}to{transform:scale(1.18)}}';
  document.head.appendChild(st);
  // put the "!" on (or take it off) the menu's link on the page as it is now
  function mark() {
    // Home's announcement line under the Buddha 1v1 logo: "! Player has joined the lobby !" (a link to the game), only
    // while someone is waiting (the box grows a line for it: .anngames.b1v1-on)
    [].forEach.call(document.querySelectorAll('.b1v1wait'), function (p) {
      var a = p.querySelector('a'), row = p.closest && p.closest('.anngames');
      p.hidden = !waiting;
      if (row) row.classList.toggle('b1v1-on', waiting);
      if (!waiting || !a || a.firstChild) return;
      var b1 = document.createElement('span'); b1.className = 'bang'; a.appendChild(b1);
      a.appendChild(document.createTextNode('Player has joined the lobby'));
      var b2 = document.createElement('span'); b2.className = 'bang'; a.appendChild(b2);
    });
    // (the link with the logo: on the 1v1 page itself it points back to the Vault, so it's found by its picture)
    [].forEach.call(document.querySelectorAll('.side nav img.zy[src*="buddha1v1index"], .b1v1ann img[src*="buddha1v1index"]'), function (img) {
      var a = img.parentNode;
      var b = a.querySelector('.b1v1-bang');
      a.classList.add('b1v1-link');
      if (waiting && !b) { b = document.createElement('span'); b.className = 'b1v1-bang'; b.textContent = '!'; a.appendChild(b); }
      if (!waiting && b) b.remove();
      if (waiting) a.title = name + ' is waiting for an opponent in Buddha’s Revenge 1v1'; else a.removeAttribute('title');
    });
  }
  function ask() {
    if (document.hidden) return;
    fetch(URL_, { cache: 'no-store' }).then(function (r) { return r.json(); })
      .then(function (j) { waiting = !!(j && j.waiting); name = j && j.name || ''; mark(); }).catch(function () {});
  }
  ask();
  setInterval(ask, POLL * 1000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) ask(); });
  // a page swapped in by js/nav.js: mark its menu too
  window.DRQlobby = { mark: mark };
})();
