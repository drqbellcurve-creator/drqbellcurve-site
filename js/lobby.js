/* The arcade's lobby, on every page (desktop): a red "!" on the menu's Games link while anyone is waiting for a live
   1v1 in the arcade (zip.html). It reads the one shared queue the arcade keeps on the game server (the buddha-1v1
   Worker, GET /status -> queue: [{ qid, name, game, busy }]), when the page opens and every POLL seconds while it's
   open and showing; with js/nav.js swapping pages it carries on, and marks each new page's menu.
   Owner-only for now, like the arcade itself (CLOSED: keep it in step with js/arcade.js and js/zip-game.js). */
(function () {
  'use strict';
  var desk = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (!desk || !window.fetch || window.DRQlobby) return;
  var CLOSED = false;   // (open since 2026-12-26: see js/arcade.js)
  var OPEN = !CLOSED || location.protocol === 'file:' || (function () { try { return localStorage.getItem('zipDev') === '1'; } catch (e) { return false; } })();
  if (!OPEN) { window.DRQlobby = { mark: function () {} }; return; }
  var URL_ = (window.B1V1_SERVER || 'wss://buddha-1v1.tyler-vno.workers.dev/ws').replace(/^ws/, 'http').replace(/\/ws$/, '/status'), POLL = 30, polled = [];
  var NAMES = { buddha: 'Buddha 1v1' };
  var st = document.createElement('style');
  st.textContent = '.side nav a.arc-link-n,.arc-tab.arc-link-n{position:relative}.arc-tab .arc-n{top:-10px;right:-9px;z-index:3}' +
    '.arc-n{position:absolute;top:-7px;right:-12px;min-width:17px;height:17px;padding:0 3px;box-sizing:border-box;border-radius:9px;background:rgb(242,32,15);color:#fff;' +
    'font:bold 13px/17px Georgia,serif;text-align:center;box-shadow:0 0 0 2px var(--blue,rgb(0,10,168));pointer-events:none;animation:arc-n 1s ease-in-out infinite alternate}' +
    '@keyframes arc-n{from{transform:scale(1)}to{transform:scale(1.18)}}';
  document.head.appendChild(st);
  // put the "!" on (or take it off) the menu's Games link or, on the games page, the BUDDHA 1v1 tab instead (the user,
  // 2026-12-25). The side column's own connection knows at once, and which one is you (never marked); else the list asked for here
  function mark() {
    var S = window.DRQside, list = S && S.online && S.online() ? S.queueList().filter(function (e) { return !e.mine; }) : polled;
    var tabs = !!window.ARCADE && !!document.querySelector('.arc-tab[data-g="buddha"]'), waiting = list.filter(function (e) { return !e.busy; }).length;
    [].forEach.call(document.querySelectorAll('.side nav a[href="zip.html"], .arc-tab[data-g="buddha"]'), function (a) {
      var b = a.querySelector('.arc-n'), n = tabs && (a.tagName === 'A' || window.ARCADE.tab === 'buddha') ? 0 : waiting;   // (on the Buddha tab: on the game's own join button, js/buddha1v1.js)
      a.classList.add('arc-link-n');
      if (n && !b) { b = document.createElement('span'); b.className = 'arc-n'; a.appendChild(b); }
      if (!n && b) b.remove();
      if (n) {
        b.textContent = '!';   // (the user: a "!" means a live player waiting; numbers are only for Best of 3s waiting for you)
        a.title = list.length === 1 ? list[0].name + ' is waiting for ' + (NAMES[list[0].game] || 'a 1v1') : n + ' players are waiting for a 1v1';
      } else a.removeAttribute('title');
    });
  }
  function ask() {
    if (document.hidden) return;
    fetch(URL_, { cache: 'no-store' }).then(function (r) { return r.json(); })
      .then(function (j) { polled = (j && j.queue) || []; mark(); }).catch(function () {});
  }
  ask();
  setInterval(ask, POLL * 1000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) ask(); });
  // a page swapped in by js/nav.js: mark its menu too
  window.DRQlobby = { mark: mark };
})();
