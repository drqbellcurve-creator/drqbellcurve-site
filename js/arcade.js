/* The arcade (zip.html): every live game in one page (the user's plan, 2026-12-20).
   - Tabs on the game box's top edge: ZIP, BUDDHA 1v1, RANCID MILK (coming soon). A tab swaps the game and the
     leaderboard box under it, without a reload; zip.html?game=buddha (or zip, rancid) opens one.
   - A column on the right, hanging from the header line: MUSIC (the site's player, opened by its note), LOBBY & CHAT
     (one panel, opened by the chat bubble next to the note) and YQYQ COLLECTION (ZIP's, on the ZIP tab). Each folds
     to its title bar.
   - One connection to the game server (the buddha-1v1 Worker) for the shared lobby queue, the chat and a live 1v1
     match (js/buddha1v1.js sends and gets its match through window.ARCADE). Waiting players get a banner over the game
     box when someone wants to play (it pauses ZIP); on the Buddha tab the match just starts.
   Owner-only for now, like ZIP itself (CLOSED: keep it in step with js/zip-game.js's): everyone else gets ZIP's
   GAME IMPROVEMENTS IN PROGRESS and none of this.
   Loads before the games (they look for window.ARCADE). */
(function () {
  'use strict';
  var CLOSED = true;
  var OPEN = !CLOSED || location.protocol === 'file:' || (function () { try { return localStorage.getItem('zipDev') === '1'; } catch (e) { return false; } })();
  var phone = document.documentElement.classList.contains('m');
  var scrs = [].slice.call(document.querySelectorAll('.arc-scr')), lbs = [].slice.call(document.querySelectorAll('.arc-lb'));
  if (!scrs.length) return;
  if (!OPEN) {   // closed: ZIP's notice only (the other games' boxes go before their scripts can start)
    scrs.concat(lbs).forEach(function (el) { if (el.getAttribute('data-g') !== 'zip') el.remove(); });
    return;
  }

  var GAMES = { zip: 'ZIP', buddha: 'BUDDHA 1v1', rancid: 'RANCID MILK', yuuki: 'YUUKI SLACK' };
  var GAME_NAMES = { buddha: 'Buddha 1v1' };   // (in the lobby and chat)
  var SERVER = window.B1V1_SERVER || 'wss://buddha-1v1.tyler-vno.workers.dev/ws';
  var YEL = 'rgb(255, 229, 41)', RED = 'rgb(242, 32, 15)';
  var A = window.ARCADE = { tab: 'zip', send: send, queue: queueUp, queueList: function () { return queue.map(function (e) { return { qid: e.qid, name: e.name, game: e.game, busy: e.busy, mine: e.qid === myQid }; }); } };

  /* ---------- looks ---------- */
  var css = document.createElement('style');
  css.textContent =
    // the tabs: on the game box's top edge; the chosen one is open into the box (blue, no line under it)
    '.arc-tabs{display:flex;gap:6px;margin:0 0 -2px 10px;position:relative;z-index:2}' +
    '.arc-tab{font:bold 15px Georgia,serif;color:var(--yellow);background:var(--blue);border:2px solid var(--red);border-bottom-color:var(--red);padding:5px 12px 4px;cursor:pointer;border-radius:0;letter-spacing:.02em}' +
    '.arc-tab:hover{color:var(--red);background:var(--sticker,rgb(255,240,31))}' +
    '.arc-tab.on{border-bottom-color:var(--blue);color:var(--yellow);background:var(--blue);cursor:default}' +
    // a game or board not shown: kept its width (the games size themselves from it), out of sight
    '.arc-off{position:absolute!important;left:-99999px!important;top:0;width:100%;visibility:hidden}' +
    '.arc-note{margin:0;padding:26px 12px;text-align:center;font:bold 22px Georgia,serif;color:var(--yellow)}' +
    // the banner over the game box
    '.arc-banner{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:40;background:var(--blue);border:3px solid var(--yellow);padding:16px 24px 14px;text-align:center;min-width:320px;box-shadow:0 0 0 4px var(--red)}' +
    '.arc-banner b{display:block;font:bold 24px Georgia,serif;color:var(--yellow);margin:0 0 4px}' +
    '.arc-banner span{display:block;font:italic 15px "Times New Roman",Times,serif;color:#fff;margin:0 0 12px}' +
    '.arc-btn{font:bold 15px Georgia,serif;color:var(--red);background:var(--yellow);border:2px solid var(--yellow);padding:4px 14px;margin:0 6px;cursor:pointer;border-radius:0}' +
    '.arc-btn:hover{color:var(--yellow);background:var(--red);border-color:var(--red)}' +
    '.arc-btn.no{color:#fff;background:transparent;border-color:#fff}.arc-btn.no:hover{color:var(--red);background:#fff}' +
    // the column: from the header line down, a little way out to the right of the page's column; never lower than
    // the leaderboard box's bottom (fit(), below)
    '.arc-col{position:absolute;top:100%;left:calc(100% + 12px);width:160px;z-index:30;display:flex;flex-direction:column;gap:6px;box-sizing:border-box}' +
    '.arc-col.capped{overflow-y:auto;scrollbar-width:thin;scrollbar-color:var(--red) transparent}' +
    '.arc-col.under{position:static;width:auto;margin:0 0 18px}' +
    // (it hangs from the header, whose own b, span and img looks mustn't reach in)
    '.index-head .arc-col b,.index-head .arc-col span{display:inline;font-size:inherit;line-height:inherit;font-family:inherit;color:inherit}' +
    // a box: a thin red line; inside, red and white (yellow only to pick something out)
    '.arc-sec{border:1px solid var(--red);background:var(--blue);flex:none}' +
    // its title bar: a thin plain bar, the title in red low-res letters (a little canvas), a small arrow to fold it
    '.arc-bar{display:flex;align-items:center;justify-content:space-between;width:100%;box-sizing:border-box;height:17px;background:transparent;border:0;border-bottom:1px solid var(--red);padding:0 5px;cursor:pointer;border-radius:0}' +
    '.arc-sec.fold .arc-bar{border-bottom:0}' +
    '.arc-bar canvas{display:block;image-rendering:pixelated;image-rendering:crisp-edges}' +
    '.arc-bar i{font-style:normal;font-size:9px;line-height:1;color:#fff}' +
    '.arc-bar:hover i,.arc-bar:focus-visible i{color:var(--yellow)}.arc-bar:focus-visible{outline:1px dotted #fff;outline-offset:-2px}' +
    '.arc-sec.fold .arc-body{display:none}' +
    // the music player and the collection, inside it (not hung on their own)
    'html .arc-col .mu-panel{position:relative!important;left:auto!important;right:auto!important;top:auto!important;width:100%;border:0;clip-path:none!important;visibility:visible!important;transition:none!important}' +
    'html .arc-col .mu-panel:not(.open){display:none}' +
    'html .arc-col .zip-coll{position:relative!important;left:auto!important;top:auto!important;width:100%!important;border:0;clip-path:none!important;visibility:visible!important;transition:none!important}' +
    'html .arc-col .zip-coll:not(.open){display:none}' +
    // lobby & chat: an old IRC window. Small plain type on the blue, names in red, what they say in white
    '.arc-lobby{padding:3px 5px;border-bottom:1px solid var(--red);font:11px/15px Verdana,Tahoma,sans-serif;color:#fff}' +
    '.arc-lobby p{margin:0}' +
    '.index-head .arc-col .arc-lobby b{color:var(--red);font-weight:bold}' +
    '.arc-lobby p.me{color:var(--yellow)}.index-head .arc-col .arc-lobby p.me b{color:var(--yellow)}' +
    '.arc-link{font:11px Verdana,Tahoma,sans-serif;color:#fff;background:none;border:0;padding:0;margin-left:4px;cursor:pointer;text-decoration:underline;border-radius:0}' +
    '.arc-link:hover,.arc-link:focus-visible{color:var(--yellow);outline:none}' +
    '.arc-log{height:105px;overflow-y:auto;padding:2px 5px;font:11px/15px Verdana,Tahoma,sans-serif;color:#fff;scrollbar-width:thin;scrollbar-color:var(--red) transparent}' +
    '.arc-log p{margin:0;overflow-wrap:anywhere}' +
    '.index-head .arc-col .arc-log b{color:var(--red);font-weight:bold}' +
    '.arc-log .w{color:var(--yellow)}.index-head .arc-col .arc-log .w b{color:var(--yellow)}' +
    '.arc-say{display:flex;border-top:1px solid var(--red)}' +
    '.arc-say input{flex:1;min-width:0;font:11px Verdana,Tahoma,sans-serif;border:0;padding:3px 5px;background:var(--blue);color:#fff;border-radius:0;outline:none}' +
    '.arc-say input::placeholder{color:rgba(255,255,255,.55)}' +
    '.arc-say button{font:11px Verdana,Tahoma,sans-serif;color:#fff;background:none;border:0;border-left:1px solid var(--red);padding:0 6px;cursor:pointer;border-radius:0}' +
    '.arc-say button:hover,.arc-say button:focus-visible{color:var(--yellow);outline:none}' +
    '.arc-err{font:italic 11px Verdana,Tahoma,sans-serif;color:#fff;padding:1px 5px 3px}' +
    '.arc-err:empty{display:none}' +
    // the chat bubble, beside the music note above the header line (the same size of box); lit (and counting) while
    // someone's waiting
    '.arc-bub{position:absolute;right:26px;bottom:4px;width:18px;height:18px;display:grid;place-items:center;padding:0;margin:0;cursor:pointer;color:var(--yellow);background:transparent;border:0;border-radius:0}' +
    '.arc-bub svg{width:14px;height:14px;display:block}' +
    '.arc-bub:hover,.arc-bub.on{color:var(--red);background:var(--sticker,rgb(255,240,31))}' +
    '.arc-bub.on:hover{color:var(--yellow);background:var(--red)}' +
    '.arc-bub.lit{color:var(--red);background:var(--yellow)}' +
    '.arc-bub .n{position:absolute;top:-9px;right:-9px;min-width:15px;height:15px;padding:0 3px;box-sizing:border-box;border-radius:8px;background:var(--red);color:#fff;font:bold 11px/15px Georgia,serif;text-align:center;box-shadow:0 0 0 2px var(--blue);pointer-events:none}' +
    '.arc-bub .n:empty{display:none}' +
    // the collection's toggle: a tiny yoyo, beside the bubble
    '.arc-bub.arc-yo{right:52px}' +
    // phones: the lobby and chat under the leaderboard, to read
    '.arc-col.ph{position:static;width:auto;margin:0 0 18px}';
  document.head.appendChild(css);

  /* ---------- tabs ---------- */
  var gameBox = scrs[0].closest('.entry'), lbBox = lbs.length ? lbs[0].closest('.entry') : null;
  if (getComputedStyle(gameBox).position === 'static') gameBox.style.position = 'relative';
  var tabs = document.createElement('div'); tabs.className = 'arc-tabs'; tabs.setAttribute('role', 'tablist');
  Object.keys(GAMES).forEach(function (g) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'arc-tab'; b.textContent = GAMES[g]; b.setAttribute('data-g', g); b.setAttribute('role', 'tab');
    b.addEventListener('click', function () { pickTab(g); });
    tabs.appendChild(b);
  });
  gameBox.parentNode.insertBefore(tabs, gameBox);
  function pickTab(g, first) {
    if (!GAMES[g]) g = 'zip';
    // (a live 1v1 match keeps its tab till it's over)
    if (!first && g !== 'buddha' && window.B1V1 && window.B1V1.busy && window.B1V1.busy()) { flash('Finish the match first'); return; }
    A.tab = g;
    document.documentElement.classList.add('arc-ready');
    scrs.concat(lbs).forEach(function (el) { el.classList.toggle('arc-off', el.getAttribute('data-g') !== g); });
    [].forEach.call(tabs.children, function (b) { var on = b.getAttribute('data-g') === g; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    if (window.ZIP_PAUSE) window.ZIP_PAUSE.set('tab', g !== 'zip');
    if (A.onTab) A.onTab(g);
    fit();
    if (!first) try { history.replaceState(null, '', location.pathname + (g === 'zip' ? '' : '?game=' + g)); } catch (e) {}
    if (document.activeElement && document.activeElement.blur && document.activeElement.classList.contains('arc-tab')) document.activeElement.blur();   // (arrow keys back to the game)
  }
  function flash(msg) {
    var f = document.createElement('div'); f.className = 'arc-banner'; f.innerHTML = '<b></b>'; f.firstChild.textContent = msg;
    gameBox.appendChild(f); setTimeout(function () { f.remove(); }, 1600);
  }
  /* ---------- the column ---------- */
  var head = document.querySelector('main .index-head');
  var col = document.createElement('div'); col.className = 'arc-col' + (phone ? ' ph' : '');
  // a title in red, drawn small and blown up without smoothing: the low-res arcade look (title bars only)
  function pixTitle(text) {
    var c = document.createElement('canvas'), x = c.getContext('2d'), k = 2, f = 'bold 6px Georgia, serif';
    x.font = f; var w = Math.ceil(x.measureText(text).width) + 2;
    c.width = w; c.height = 8; x.font = f; x.fillStyle = RED; x.textBaseline = 'alphabetic'; x.fillText(text, 1, 6.5);
    c.style.width = w * k + 'px'; c.style.height = 8 * k + 'px';
    return c;
  }
  function section(key, title, onBar) {
    var el = document.createElement('div'); el.className = 'arc-sec';
    var bar = document.createElement('button'); bar.type = 'button'; bar.className = 'arc-bar'; bar.setAttribute('aria-label', title);
    bar.appendChild(pixTitle(title)); bar.appendChild(document.createElement('i'));
    var body = document.createElement('div'); body.className = 'arc-body';
    el.appendChild(bar); el.appendChild(body); col.appendChild(el);
    bar.addEventListener('click', onBar);
    return { el: el, bar: bar, body: body, set: function (open) { el.classList.toggle('fold', !open); bar.lastChild.textContent = open ? '▾' : '▸'; bar.setAttribute('aria-expanded', open); fit(); } };
  }
  var secMusic = phone ? null : section('music', 'MUSIC', function () { var b = document.querySelector('.mu-btn'); if (b) b.click(); });
  var secChat = section('chat', phone ? 'LOBBY & CHAT' : 'LOBBY & CHAT', function () { chatOpen(!chatIsOpen); });
  var secColl = phone ? null : section('coll', 'YQYQ COLLECTION', function () { if (window.ZIP_COLL) window.ZIP_COLL.toggle(); });
  if (secColl) { var slot = document.createElement('div'); slot.id = 'arc-coll'; secColl.body.appendChild(slot); }
  if (phone) (lbBox || gameBox).parentNode.insertBefore(col, (lbBox || gameBox).nextSibling);
  else if (head) { if (getComputedStyle(head).position === 'static') head.style.position = 'relative'; head.appendChild(col); }
  // no room on the right (a narrow window): under the leaderboard instead
  function roomy() {
    if (phone || !head) return;
    var r = head.getBoundingClientRect(), fits = r.right + 12 + 160 + 8 <= document.documentElement.clientWidth;
    if (fits && col.parentNode !== head) { col.classList.remove('under'); head.appendChild(col); }
    else if (!fits && col.parentNode === head) { col.classList.add('under'); (lbBox || gameBox).parentNode.insertBefore(col, (lbBox || gameBox).nextSibling); }
  }
  roomy(); window.addEventListener('resize', function () { roomy(); fit(); });
  // (the user) the column never runs lower than the leaderboard box's bottom, so it never sets the page's bottom:
  // the chat gives up lines first (7 down to 3), then the column scrolls in itself
  var LOG_H = 105, LOG_MIN = 45;
  function fit() {
    if (!log) return;
    log.style.height = LOG_H + 'px'; col.style.maxHeight = ''; col.classList.remove('capped');
    if (phone || !lbBox || col.parentNode !== head) return;
    var room = lbBox.getBoundingClientRect().bottom - col.getBoundingClientRect().top, over = col.offsetHeight - room;
    if (over > 0 && chatIsOpen) { var h = Math.max(LOG_MIN, LOG_H - over); over -= LOG_H - h; log.style.height = h + 'px'; log.scrollTop = log.scrollHeight; }
    if (over > 0) { col.style.maxHeight = Math.max(60, room) + 'px'; col.classList.add('capped'); }
  }
  if (window.ResizeObserver) { var ro = new ResizeObserver(function () { fit(); }); [gameBox, lbBox].forEach(function (e) { if (e) ro.observe(e); }); }
  // the music player: moved into its section once js/music.js has made it; its bar follows it open and shut
  var musicDone = false, collDone = false;   // (each moved in and watched once)
  function musicIn() {
    if (musicDone) return true;
    var mu = document.getElementById('mu-panel');
    if (!mu || !secMusic) return !!mu;
    musicDone = true;
    secMusic.body.appendChild(mu);
    var sync = function () { secMusic.set(mu.classList.contains('open')); };
    sync(); new MutationObserver(sync).observe(mu, { attributes: true, attributeFilter: ['class'] });
    bubbleIn();
    return true;
  }
  // the collection's bar follows it too (it's made by js/zip-game.js, into #arc-coll)
  function collIn() {
    if (collDone) return true;
    var c = document.querySelector('#arc-coll .zip-coll');
    if (!c || !secColl) return !!c;
    collDone = true;
    var sync = function () { var o = c.classList.contains('open'); secColl.set(o); yoBtn.classList.toggle('on', o); };
    sync(); new MutationObserver(sync).observe(c, { attributes: true, attributeFilter: ['class'] });
    return true;
  }
  if (secColl) secColl.set(false);
  if (secMusic) secMusic.set(false);
  var waitFor = new MutationObserver(function () { var a = musicIn(), b = collIn(); if (a && b) waitFor.disconnect(); });
  if (!(musicIn() && collIn())) waitFor.observe(document.documentElement, { childList: true, subtree: true });

  /* ---------- the chat bubble (beside the music note) ---------- */
  var bub = document.createElement('button'); bub.type = 'button'; bub.className = 'arc-bub'; bub.title = 'Lobby and chat'; bub.setAttribute('aria-label', 'Lobby and chat');
  // (a classic filled chat bubble: rounded, a small tail at the bottom left, as plain as the music note)
  bub.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3h8a6 6 0 0 1 6 6v2a6 6 0 0 1-6 6h-6l-6 4.5 1.6-5.4A6 6 0 0 1 2 11V9a6 6 0 0 1 6-6z" fill="currentColor"/></svg><span class="n"></span>';
  bub.addEventListener('click', function () { chatOpen(!chatIsOpen); });
  // (the user) the collection's toggle, a tiny filled yoyo on its string, beside the bubble (it opens and folds its box)
  var yoBtn = document.createElement('button'); yoBtn.type = 'button'; yoBtn.className = 'arc-bub arc-yo'; yoBtn.title = 'YQYQ Collection'; yoBtn.setAttribute('aria-label', 'YQYQ Collection');
  yoBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 0h2v6h-2z" fill="currentColor"/><path fill-rule="evenodd" d="M12 5a9.5 9.5 0 1 1 0 19 9.5 9.5 0 0 1 0-19zm0 7a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z" fill="currentColor"/></svg>';
  yoBtn.addEventListener('click', function () { if (window.ZIP_COLL) window.ZIP_COLL.toggle(); });
  function bubbleIn() {
    if (phone || bub.parentNode) return;
    var bar = document.querySelector('.mu-bar');
    if (bar) { bar.appendChild(bub); bar.appendChild(yoBtn); }
  }
  // (no music on the page after a while: the bubble goes at the header line's right end by itself)
  setTimeout(function () { if (!bub.parentNode && head && !phone) { bub.style.right = '0'; yoBtn.style.right = '26px'; head.appendChild(bub); head.appendChild(yoBtn); } }, 3000);

  /* ---------- lobby & chat ---------- */
  var lob = document.createElement('div'); lob.className = 'arc-lobby';
  var log = document.createElement('div'); log.className = 'arc-log'; log.setAttribute('aria-live', 'polite');
  var err = document.createElement('div'); err.className = 'arc-err';
  secChat.body.appendChild(lob); secChat.body.appendChild(log); secChat.body.appendChild(err);
  var sayBox = null;
  if (!phone) {
    sayBox = document.createElement('form'); sayBox.className = 'arc-say';
    sayBox.innerHTML = '<input maxlength="200" autocomplete="off" aria-label="Say something"><button type="submit">Say</button>';
    secChat.body.appendChild(sayBox);
    sayBox.addEventListener('submit', function (e) {
      e.preventDefault();
      var inp = sayBox.firstChild, v = inp.value.trim();
      if (!v) return;
      if (!myName()) {   // the first thing typed, with no username yet, is the username
        if (!/^[A-Za-z0-9 ._!?-]{1,12}$/.test(v)) { err.textContent = 'Usernames: up to 12 letters, numbers, spaces or . _ ! ? -'; return; }
        try { localStorage.setItem('b1v1Name', v); } catch (x) {}
        inp.value = ''; err.textContent = ''; placeholder(); return;
      }
      send({ t: 'say', name: myName(), text: v }); inp.value = '';
    });
  }
  function placeholder() { if (sayBox) sayBox.firstChild.placeholder = myName() ? 'Say something' : 'Type a username first'; }
  placeholder();
  var chatIsOpen = (function () { try { return localStorage.getItem('arcChat') !== '0'; } catch (e) { return true; } })();
  function chatOpen(on) { chatIsOpen = on; secChat.set(on); bub.classList.toggle('on', on); try { localStorage.setItem('arcChat', on ? '1' : '0'); } catch (e) {} if (on) log.scrollTop = log.scrollHeight; }
  chatOpen(chatIsOpen);

  function myName() { try { var n = (localStorage.getItem('b1v1Name') || localStorage.getItem('zipName') || '').trim(); return /^[A-Za-z0-9 ._!?-]{1,12}$/.test(n) ? n : ''; } catch (e) { return ''; } }
  function cid() { try { var id = localStorage.getItem('b1v1Id'); if (!id) { id = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('b1v1Id', id); } return id; } catch (e) { return ''; } }
  // the yoyo picked in the collection (js/zip-game.js), sent with a wait or a Join so the other player sees it
  function yoyo() { return window.ZIP_YOYO ? window.ZIP_YOYO.now() : 'red'; }

  var queue = [], myQid = 0, asking = '', lines = [], connected = false;
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function joinBtn(qid) {
    var b = el('button', 'arc-link', 'join'); b.type = 'button';
    b.addEventListener('click', function () {
      if (!myName()) { chatOpen(true); err.textContent = 'Type a username in the chat box first, then Join'; if (sayBox) sayBox.firstChild.focus(); return; }
      send({ t: 'qjoin', qid: qid, name: myName(), yoyo: yoyo() });
    });
    return b;
  }
  function drawLobby() {
    lob.textContent = '';
    if (!connected) { lob.appendChild(el('p', '', 'Connecting to the lobby…')); return; }
    var others = queue.filter(function (e) { return e.qid !== myQid; });
    queue.forEach(function (e) {
      var p = el('p', e.qid === myQid ? 'me' : ''); p.appendChild(el('b', '', e.qid === myQid ? 'You' : e.name)); p.appendChild(document.createTextNode((e.qid === myQid ? ': waiting for ' : ' · ') + (GAME_NAMES[e.game] || e.game)));
      if (e.qid === myQid) {
        var lv = el('button', 'arc-link', 'leave'); lv.type = 'button';
        lv.addEventListener('click', function () { unqueue(); });
        p.appendChild(lv);
      } else if (!phone) { if (e.busy) p.appendChild(document.createTextNode(' (asked)')); else p.appendChild(joinBtn(e.qid)); }
      lob.appendChild(p);
    });
    if (asking) lob.appendChild(el('p', '', 'Asking ' + asking + ' to play…'));
    if (!queue.length && !asking) lob.appendChild(el('p', '', 'Nobody waiting'));
    if (!myQid && !asking && !phone) {
      var p2 = el('p'), w = el('button', 'arc-link', 'wait for Buddha 1v1'); w.type = 'button'; w.style.marginLeft = '0';
      w.addEventListener('click', function () {
        if (!myName()) { chatOpen(true); err.textContent = 'Type a username in the chat box first'; if (sayBox) sayBox.firstChild.focus(); return; }
        queueUp('buddha', myName(), yoyo());
      });
      p2.appendChild(w); lob.appendChild(p2);
    }
    if (phone) lob.appendChild(el('p', '', 'Play on a computer to join'));
    // the bubble: lit, with how many are waiting (not counting you)
    var n = others.filter(function (e) { return !e.busy; }).length;
    bub.classList.toggle('lit', n > 0); bub.lastChild.textContent = n ? (n > 9 ? '9+' : String(n)) : '';
    bub.title = n ? n + (n === 1 ? ' player waiting' : ' players waiting') + ' for a 1v1' : 'Lobby and chat';
  }
  function drawLine(m) {
    var p = el('p'); p.setAttribute('data-id', m.id);
    if (m.kind === 'wait') {
      p.className = 'w'; p.appendChild(document.createTextNode('* ')); p.appendChild(el('b', '', m.name)); p.appendChild(document.createTextNode(' is waiting for ' + (GAME_NAMES[m.game] || m.game)));
      var live = queue.some(function (e) { return e.qid === m.qid && !e.busy; }) && m.qid !== myQid;
      if (live && !phone) p.appendChild(joinBtn(m.qid));
    } else { p.appendChild(el('b', '', m.name + ':')); p.appendChild(document.createTextNode(' ' + m.text)); }
    return p;
  }
  function drawLog() {
    var atEnd = log.scrollTop + log.clientHeight >= log.scrollHeight - 8;
    log.textContent = '';
    if (!lines.length) log.appendChild(el('p', '', connected ? '* no one has said anything yet' : ''));
    lines.forEach(function (m) { log.appendChild(drawLine(m)); });
    if (atEnd) log.scrollTop = log.scrollHeight;
  }

  /* ---------- the banner (someone wants to play you) ---------- */
  var banner = null;
  function showOffer(m) {
    closeBanner();
    var left = 20;
    banner = el('div', 'arc-banner');
    banner.appendChild(el('b', '', m.name + ' wants to play'));
    var sub = el('span', '', (GAME_NAMES[m.game] || m.game) + '  ·  answer in ' + left + ' s');
    banner.appendChild(sub);
    var yes = el('button', 'arc-btn', 'Accept'), no = el('button', 'arc-btn no', 'Decline'); yes.type = no.type = 'button';
    yes.addEventListener('click', function () { send({ t: 'accept', oid: m.oid }); closeBanner(true); pickTab('buddha'); });
    no.addEventListener('click', function () { send({ t: 'decline', oid: m.oid }); closeBanner(); });
    banner.appendChild(yes); banner.appendChild(no);
    gameBox.appendChild(banner);
    if (window.ZIP_PAUSE) window.ZIP_PAUSE.set('banner', true);
    banner.tick = setInterval(function () { left--; sub.textContent = (GAME_NAMES[m.game] || m.game) + '  ·  answer in ' + Math.max(0, left) + ' s'; if (left <= 0) closeBanner(); }, 1000);
    yes.focus();
  }
  function closeBanner(accepted) {
    if (!banner) return;
    clearInterval(banner.tick); banner.remove(); banner = null;
    // (declined: ZIP carries on; accepted: it stays paused under the other tab)
    if (window.ZIP_PAUSE) { window.ZIP_PAUSE.set('banner', false); if (accepted) window.ZIP_PAUSE.set('button', true); }
  }

  /* ---------- the connection ---------- */
  var ws = null, pingT = 0, retry = 1000;
  function send(m) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); }
  function queueUp(game, name, yoyo) { send({ t: 'queue', game: game, name: name, yoyo: yoyo }); }
  function unqueue() { send({ t: 'unqueue' }); myQid = 0; asking = ''; toGame({ t: 'unqueued' }); drawLobby(); drawLog(); }
  function toGame(m) { if (window.B1V1 && window.B1V1.net) window.B1V1.net(m); }
  var GAME_T = { queued: 1, offering: 1, declined: 1, qerr: 1, match: 1, game: 1, ev: 1, prog: 1, snag: 1, result: 1, lapdone: 1, left: 1, badname: 1 };
  function onMsg(m) {
    if (m.t === 'hi') { queue = m.queue || []; lines = m.chat || []; drawLobby(); drawLog(); return; }
    if (m.t === 'queue') { queue = m.queue || []; if (myQid && !queue.some(function (e) { return e.qid === myQid; })) myQid = 0; drawLobby(); drawLog(); return; }
    if (m.t === 'chat') { lines.push(m.msg); if (lines.length > 80) lines.shift(); drawLog(); return; }
    if (m.t === 'chatdel') { lines = lines.filter(function (x) { return x.id !== m.id; }); drawLog(); return; }
    if (m.t === 'chaterr') { err.textContent = { slow: 'One line a second, please', repeat: 'You just said that', rude: 'That line can’t go in the chat', banned: 'You can’t chat right now' }[m.why] || 'That didn’t send'; setTimeout(function () { err.textContent = ''; }, 4000); return; }
    if (m.t === 'queued') { myQid = m.qid; asking = ''; drawLobby(); drawLog(); }
    if (m.t === 'offering') { asking = String(m.name || ''); drawLobby(); }
    if (m.t === 'declined') { asking = ''; err.textContent = (m.name || 'They') + ' can’t play right now' + (m.requeued ? ': you’re waiting yourself now' : ''); setTimeout(function () { err.textContent = ''; }, 5000); drawLobby(); }
    if (m.t === 'qerr') { asking = ''; err.textContent = m.why === 'banned' ? 'You can’t play online right now' : m.why === 'busy' ? 'Someone has already asked them' : 'They’re not waiting any more'; setTimeout(function () { err.textContent = ''; }, 4000); drawLobby(); }
    if (m.t === 'badname') { asking = ''; err.textContent = 'Please pick a different username'; try { localStorage.removeItem('b1v1Name'); } catch (e) {} placeholder(); drawLobby(); }
    if (m.t === 'offer') {
      // on the Buddha tab already: straight in (its screen says OPPONENT FOUND, then counts down)
      if (A.tab === 'buddha') { send({ t: 'accept', oid: m.oid }); return; }
      showOffer(m); return;
    }
    if (m.t === 'offergone') { closeBanner(); err.textContent = 'They’ve gone'; setTimeout(function () { err.textContent = ''; }, 4000); return; }
    if (m.t === 'match') { closeBanner(true); myQid = 0; asking = ''; pickTab('buddha'); drawLobby(); }
    if (GAME_T[m.t]) toGame(m);
  }
  function connect() {
    try { ws = new WebSocket(SERVER); } catch (e) { later(); return; }
    var mine = ws;
    ws.onopen = function () { connected = true; retry = 1000; send({ t: 'hello', cid: cid() }); clearInterval(pingT); pingT = setInterval(function () { send({ t: 'ping' }); }, 5000); drawLobby(); };
    ws.onmessage = function (e) { var m; try { m = JSON.parse(e.data); } catch (x) { return; } if (ws === mine) onMsg(m); };
    ws.onclose = function () {
      if (ws !== mine) return;
      connected = false; clearInterval(pingT); myQid = 0; asking = ''; closeBanner(); toGame({ t: 'closed' }); drawLobby(); later();
    };
  }
  function later() { setTimeout(function () { if (!document.hidden) connect(); else document.addEventListener('visibilitychange', function again() { if (!document.hidden) { document.removeEventListener('visibilitychange', again); connect(); } }); }, retry); retry = Math.min(retry * 2, 30000); }
  window.addEventListener('pagehide', function () { if (ws) { try { ws.send(JSON.stringify({ t: 'leave' })); ws.close(); } catch (e) {} } });
  drawLobby(); drawLog();
  connect();

  // the tab to start on (?game=), once the games below have loaded
  var start = (/[?&]game=([a-z]+)/.exec(location.search) || [])[1] || 'zip';
  pickTab(start, true);
  window.addEventListener('load', function () { pickTab(A.tab, true); });
})();
