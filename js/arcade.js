/* The arcade (zip.html): every live game in one page (the user's plan, 2026-12-20).
   - Tabs on the game box's top edge: ZIP, BUDDHA 1v1, RANCID MILK (coming soon). A tab swaps the game and the
     leaderboard box under it, without a reload; zip.html?game=buddha (or zip, rancid, yuuki) opens one.
   - The side column (the music player, Lobby & Chat, the YQYQ Collection) is js/side.js's, on every page; its
     connection to the game server carries this page's offers and live matches too (ARCADE.onNet, below).
   - One connection to the game server (the buddha-1v1 Worker) for the shared lobby queue, the chat and a live 1v1
     match (js/buddha1v1.js sends and gets its match through window.ARCADE). Waiting players get a banner over the game
     box when someone wants to play (it pauses ZIP); on the Buddha tab the match just starts.
   Owner-only for now, like ZIP itself (CLOSED: keep it in step with js/zip-game.js's): everyone else gets ZIP's
   GAME IMPROVEMENTS IN PROGRESS and none of this.
   Loads before the games (they look for window.ARCADE). */
(function () {
  'use strict';
  var LIFE = window.DRQlife;   // (js/life.js: whatever this starts through it stops when the page is left)
  var CLOSED = false;   // (open to everyone since 2026-12-26, the launch; true closes the games again, in all four files)
  var OPEN = !CLOSED || location.protocol === 'file:' || (function () { try { return localStorage.getItem('zipDev') === '1'; } catch (e) { return false; } })();
  var phone = document.documentElement.classList.contains('m');
  var scrs = [].slice.call(document.querySelectorAll('.arc-scr')), lbs = [].slice.call(document.querySelectorAll('.arc-lb'));
  if (!scrs.length) return;
  if (!OPEN) {   // closed: ZIP's notice only (the other games' boxes go before their scripts can start)
    scrs.concat(lbs).forEach(function (el) { if (el.getAttribute('data-g') !== 'zip') el.remove(); });
    return;
  }

  var GAMES = { zip: 'ZIP', buddha: 'BUDDHA 1v1', library: 'TRICK LIBRARY', lab: 'TRICK LABORATORY' };
  // the page header's line under the title, for each tab (the user, 2026-12-21)
  var SUBS = { zip: 'Play to unlock the YQYQ Collection', buddha: 'Join a live game in the lobby', library: 'Browse the library', lab: 'Animate a yo-yo trick and submit it to the Trick Library' };
  if (phone) { SUBS.buddha = 'Live leaderboard'; SUBS.lab = ''; }   // (phones have no lobby; and the Laboratory's box says it all)
  var GAME_NAMES = { buddha: 'Buddha 1v1' };   // (in the lobby and chat)
  var YEL = 'rgb(255, 229, 41)', RED = 'rgb(242, 32, 15)';
  var A = window.ARCADE = { tab: 'zip', send: function (m) { send(m); }, queue: function (g, n, y) { queueUp(g, n, y); }, queueList: function () { return side() ? side().queueList() : []; } };

  /* ---------- looks ---------- */
  var css = document.createElement('style');
  css.textContent =
    // the tabs: on the game box's top edge; the chosen one is open into the box (blue, no line under it)
    // (the user) folder tabs: their red frame 2px (as they were); they sit over the game box's top line (--bw, its own
    // width, read off the box), and the chosen one has no bottom edge and covers that line, so it opens straight into the box
    '.arc-tabs{display:flex;align-items:flex-end;gap:6px;margin:0 0 calc(-1 * var(--bw,2px)) 10px;position:relative;z-index:2}' +
    '.arc-tab{font:bold 13px Georgia,serif;white-space:nowrap;color:var(--yellow);background:var(--blue);border:2px solid var(--red);padding:5px 9px 4px;cursor:pointer;border-radius:0;letter-spacing:.02em}' +
    '.arc-tab:hover{color:var(--red);background:var(--sticker,rgb(255,240,31))}' +
    '.arc-tab.on{border-bottom:0;padding-bottom:calc(4px + var(--bw,2px));color:var(--yellow);background:var(--blue);cursor:default}' +
    // a game or board not shown: kept its width (the games size themselves from it), out of sight
    '.arc-off{position:absolute!important;left:-99999px!important;top:0;width:100%;visibility:hidden}' +
    '.arc-note{margin:0;padding:26px 12px;text-align:center;font:bold 22px Georgia,serif;color:var(--yellow)}' +
    // the banner over the game box
    '.arc-banner{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:40;background:var(--blue);border:3px solid var(--yellow);padding:16px 24px 14px;text-align:center;min-width:320px;box-shadow:0 0 0 4px var(--red)}' +
    '.arc-banner b{display:block;font:bold 24px Georgia,serif;color:var(--yellow);margin:0 0 4px}' +
    '.arc-banner span{display:block;font:italic 15px "Times New Roman",Times,serif;color:#fff;margin:0 0 12px}' +
    // a line over the game (the user, 2026-12-21): plain yellow lettering, no card; it fades away
    '.arc-line{position:absolute;left:4%;right:4%;top:13%;z-index:40;text-align:center;font:bold 18px Georgia,serif;color:var(--yellow);pointer-events:none;transition:opacity .5s}' +
    '.arc-line.fade{opacity:0}' +
    '.arc-btn{font:bold 15px Georgia,serif;color:var(--red);background:var(--yellow);border:2px solid var(--yellow);padding:4px 14px;margin:0 6px;cursor:pointer;border-radius:0}' +
    '.arc-btn:hover{color:var(--yellow);background:var(--red);border-color:var(--red)}' +
    '.arc-btn.no{color:#fff;background:transparent;border-color:#fff}.arc-btn.no:hover{color:var(--red);background:#fff}' +
    '';
  document.head.appendChild(LIFE.mine(css));

  /* ---------- tabs ---------- */
  var gameBox = scrs[0].closest('.entry'), lbBox = lbs.length ? lbs[0].closest('.entry') : null;
  if (getComputedStyle(gameBox).position === 'static') gameBox.style.position = 'relative';
  var tabs = document.createElement('div'); tabs.className = 'arc-tabs'; tabs.setAttribute('role', 'tablist');
  Object.keys(GAMES).forEach(function (g) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'arc-tab'; b.textContent = GAMES[g]; b.setAttribute('data-g', g); b.setAttribute('role', 'tab');
    if (phone) b.innerHTML = GAMES[g].replace(' ', '<br>');   // (two short lines, so all four fit across a phone)
    b.addEventListener('click', function () { pickTab(g); });
    tabs.appendChild(b);
  });
  gameBox.parentNode.insertBefore(tabs, gameBox);
  // phones: every tab the same height and lettering; the lettering comes down a touch, for all four alike, if a phone's
  // own fonts are too wide for them
  function fitTabs() {
    if (!phone) return;
    for (var s = 12.5; s >= 8; s -= 0.25) { tabs.style.setProperty('--ts', s + 'px'); if (tabs.scrollWidth <= tabs.clientWidth) break; }
  }
  fitTabs(); LIFE.on(window, 'resize', fitTabs); LIFE.on(window, 'load', fitTabs);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitTabs);
  function tabBorder() { tabs.style.setProperty('--bw', getComputedStyle(gameBox).borderTopWidth || '2px'); }
  tabBorder(); LIFE.on(window, 'resize', tabBorder);
  function pickTab(g, first) {
    if (!GAMES[g]) g = 'zip';
    // leaving Buddha's Revenge 1v1 (the user, 2026-12-21): practice, or a match that's decided, never stops you; a live
    // match or someone's Best of 3 being taken: the first click warns, a second click (while the warning shows) leaves
    // and forfeits; posting your own Best of 3: not till it's played
    var B = window.B1V1;
    if (!first && g !== 'buddha' && A.tab === 'buddha' && B && B.leaveRule) {
      var rule = B.leaveRule();
      if (rule === 'block') { flash('Finish the match first', 1600); return; }
      if (rule === 'forfeit') {
        if (!(armed && Date.now() < armed)) { armed = Date.now() + WARN_MS; flash('Leaving now counts as a forfeit. Click again to leave.', WARN_MS - 500); return; }
        armed = 0; clearFlash(); B.leftTab('forfeit');
      } else B.leftTab('free');
    }
    A.tab = g;
    var hs = document.querySelector('main .index-head span'); if (hs && SUBS[g] != null) hs.textContent = SUBS[g];
    document.documentElement.classList.add('arc-ready');
    scrs.concat(lbs).forEach(function (el) { el.classList.toggle('arc-off', el.getAttribute('data-g') !== g); });
    [].forEach.call(tabs.children, function (b) { var on = b.getAttribute('data-g') === g; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    if (phone && lbBox) lbBox.style.display = g === 'lab' ? 'none' : 'block';   // (on phones the Laboratory's words are all in the one box)
    if (window.ZIP_PAUSE) window.ZIP_PAUSE.set('tab', g !== 'zip');
    if (A.onTab) A.onTab(g);
    if (window.DRQlobby) window.DRQlobby.mark();   // (the "!": on the Buddha tab, or, once it's open, in its game)
    // (the Trick Library's address names its trick: ?game=library&trick=...; old ?game=rancid / yuuki links still land on it)
    var q = g === 'zip' ? '' : '?game=' + g + (g === 'library' ? '&trick=' + (window.ARCADE_SHOW ? window.ARCADE_SHOW.trick() : 'rancid') : '');
    if (!first) try { history.replaceState(null, '', location.pathname + q); } catch (e) {}
    if (document.activeElement && document.activeElement.blur && document.activeElement.classList.contains('arc-tab')) document.activeElement.blur();   // (arrow keys back to the game)
  }
  var WARN_MS = 4000, armed = 0, flashEl = null, flashT = 0;
  function clearFlash() { if (flashEl) { flashEl.remove(); flashEl = null; } clearTimeout(flashT); }
  // one line of plain yellow lettering over the game, sized to the box, fading after ms
  function flash(msg, ms) {
    clearFlash();
    var f = flashEl = document.createElement('div'); f.className = 'arc-line'; f.textContent = msg;
    f.style.fontSize = Math.max(13, Math.round(gameBox.clientWidth * 0.031)) + 'px';
    gameBox.appendChild(f);
    flashT = LIFE.after(function () { f.classList.add('fade'); flashT = LIFE.after(function () { if (flashEl === f) clearFlash(); }, 500); }, ms || 1600);
  }
  // the Trick Laboratory: coming soon (drawn as the games are: yellow Georgia on the blue)
  [].forEach.call(document.querySelectorAll('canvas.arc-soon'), function (c) {
    var x = c.getContext('2d'); if (!x) return;
    x.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--blue') || 'rgb(0, 10, 168)'; x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = YEL; x.textAlign = 'center';
    x.font = 'bold 56px Georgia, serif'; x.fillText('TRICK LABORATORY', c.width / 2, c.height / 2 - 30);
    x.font = 'bold 32px Georgia, serif'; x.fillText('COMING SOON', c.width / 2, c.height / 2 + 22);
    x.font = 'bold 20px Georgia, serif'; x.fillText('Animate your own trick and submit it to the Trick Library', c.width / 2, c.height / 2 + 64);
  });
  /* ---------- the banner (someone wants to play you) ---------- */
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  var banner = null;
  function showOffer(m) {
    closeBanner();
    var left = 20;
    banner = el('div', 'arc-banner'); banner.offer = m; banner.left = function () { return left; };
    banner.appendChild(el('b', '', m.name + ' wants to play'));
    var sub = el('span', '', (GAME_NAMES[m.game] || m.game) + '  ·  answer in ' + left + ' s');
    banner.appendChild(sub);
    var yes = el('button', 'arc-btn', 'Accept'), no = el('button', 'arc-btn no', 'Decline'); yes.type = no.type = 'button';
    yes.addEventListener('click', function () { send({ t: 'accept', oid: m.oid }); closeBanner(true); pickTab('buddha'); });
    no.addEventListener('click', function () { send({ t: 'decline', oid: m.oid }); closeBanner(); });
    banner.appendChild(yes); banner.appendChild(no);
    gameBox.appendChild(banner);
    if (window.ZIP_PAUSE) window.ZIP_PAUSE.set('banner', true);
    banner.tick = LIFE.every(function () { left--; sub.textContent = (GAME_NAMES[m.game] || m.game) + '  ·  answer in ' + Math.max(0, left) + ' s'; if (left <= 0) closeBanner(); }, 1000);
    yes.focus();
  }
  // leaving the games with someone still asking: the side column's own banner carries on asking
  LIFE.onEnd(function () { if (banner && side() && side().offer) side().offer(banner.offer, banner.left()); });
  function closeBanner(accepted) {
    if (!banner) return;
    clearInterval(banner.tick); banner.remove(); banner = null;
    // (declined: ZIP carries on; accepted: it stays paused under the other tab)
    if (window.ZIP_PAUSE) { window.ZIP_PAUSE.set('banner', false); if (accepted) window.ZIP_PAUSE.set('button', true); }
  }

  /* ---------- the connection: js/side.js's (the lobby and chat's), which hands this page its messages ---------- */
  function side() { return window.DRQside || null; }
  function send(m) { if (side()) side().send(m); }
  function queueUp(game, name, yoyo) { if (side()) side().queueUp(game, name, yoyo); }
  function toGame(m) { if (window.B1V1 && window.B1V1.net) window.B1V1.net(m); }
  var GAME_T = { queued: 1, offering: 1, declined: 1, qerr: 1, match: 1, game: 1, ev: 1, prog: 1, snag: 1, result: 1, lapdone: 1, left: 1, oppgone: 1, badname: 1, unqueued: 1, closed: 1 };
  A.onNet = function (m) {
    if (m.t === 'offer') {
      // on the Buddha tab already: straight in (its screen says OPPONENT FOUND, then counts down)
      if (A.tab === 'buddha') { send({ t: 'accept', oid: m.oid }); return; }
      showOffer(m); return;
    }
    if (m.t === 'offergone' || m.t === 'closed') closeBanner();
    if (m.t === 'match') { closeBanner(true); pickTab('buddha'); }
    if (GAME_T[m.t]) toGame(m);
  };

  // the tab to start on (?game=), once the games below have loaded
  var start = (/[?&]game=([a-z]+)/.exec(location.search) || [])[1] || 'zip';
  if (start === 'rancid' || start === 'yuuki') { A.trick = start; start = 'library'; }   // (old links: the Trick Library, on that trick)
  else if (start === 'library') A.trick = (/[?&]trick=([a-z0-9]+)/.exec(location.search) || [])[1] || '';
  pickTab(start, true);
  LIFE.on(window, 'load', function () { pickTab(A.tab, true); });
})();
