/* The side column, on every page with the index header (the user, 2026-12-20): three boxes hanging from the header
   line on the right, each opened and closed by its icon above the line's right end: the YQYQ Collection (the butterfly
   yoyo), Lobby & Chat (the chat bubble) and the music player (the music note, js/music.js's own). A box opening while
   no other is open grows out sideways from the page's column (as the music player always has); with another open it
   grows down from the box above. Closing plays it backwards. It grows as tall as it needs, never scrolling.
   - The Collection: every yoyo there is to have, drawn as ZIP draws it; a yoyo you've got is picked with a click (it's
     the one used in every game). On the arcade (zip.html) ZIP uses this one (window.DRQside) instead of its own.
   - Lobby & Chat: one connection to the game server (the buddha-1v1 Worker) for who's waiting for a live 1v1 and the
     chat. On the arcade it also carries a live match (js/arcade.js takes the arcade's messages, ARCADE.onNet). You can wait
     from any page and keep browsing (a page change holds your place); an offer shows a banner, and Accept goes to the
     arcade's Buddha tab (zip.html?game=buddha&accept=...). Joining someone from another page goes to the arcade (&join=...).
   - Sending a yoyo (2026-12-23, desktop only): drag one you've got from the Collection into the chat. Its line ("NAME
     sent a HITMAN") has "Add to your collection" for anyone else who hasn't got one; the first to press it gets it
     and the sender's leaves their collection (the server tells both browsers, now or when they're next on the site).
     Not snagged in 24 hours: the line goes like any other and the sender keeps it. No limit on how many (the user).
   - The Cart (the cart icon, furthest from the edge; 2026-12-21): the store's cart (localStorage drqCart, as js/store.js
     keeps it): items, options, quantity − and +, Remove, the subtotal and Checkout (coming soon); prices and names from
     the store's server (drq-store). A count on the icon while it isn't empty.
   Owner-only for now, like the arcade (CLOSED: keep it in step with js/arcade.js, js/zip-game.js and js/lobby.js);
   everyone else keeps just the music player as before. Touch screens: the cart only, as an icon at the page's top right
   that opens over the whole screen (2026-12-25), and in the arcade the read-only lobby and chat.
   Stays running when js/nav.js swaps pages (its KEEP list), and moves into each new page's header (reattach). */
(function () {
  'use strict';
  if (window.DRQside) return;
  var CLOSED = false;   // (open since 2026-12-26: see js/arcade.js. This closes the cart too)
  var OPEN = !CLOSED || location.protocol === 'file:' || (function () { try { return localStorage.getItem('zipDev') === '1'; } catch (e) { return false; } })();
  if (!OPEN) return;
  function arcade() { return !!window.ARCADE; }
  // touch: a phone or tablet (never a computer's narrow window); there the cart has its own icon and panel (pc below).
  // phone: no column beside the page either (a wide tablet's games page still has one)
  var touch = !(window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches);
  var phone = document.documentElement.classList.contains('m') || (touch && !arcade());
  var SERVER = window.B1V1_SERVER || 'wss://buddha-1v1.tyler-vno.workers.dev/ws';
  var GAME_NAMES = { buddha: 'Buddha 1v1' };
  var YEL = 'rgb(255, 229, 41)', BLUE = (window.matchMedia && matchMedia('(color-gamut: p3)').matches ? 'rgb(20, 36, 186)' : 'rgb(0, 10, 168)');
  var head = document.querySelector('main .index-head');
  function gif() { return !document.querySelector('main .index-head') && document.querySelector('.entrance main .gif'); }
  if (!head && !gif() && !phone) return;
  var S = window.DRQside = {};

  /* ---------- looks ---------- */
  var css = document.createElement('style');
  css.textContent =
    // the column: from the header line down, a little way out to the right of the page's column. It never scrolls:
    // it's as tall as what's open in it, past the page's foot if need be, with some blue below the last box
    '.arc-col{position:absolute;top:100%;left:calc(100% + 12px);width:160px;z-index:30;display:flex;flex-direction:column;gap:8px;box-sizing:border-box;padding-bottom:48px}' +
    // (nothing open in it: no width, so a zoomed-in page doesn't scroll sideways to nothing)
    '.arc-col:not(.ph):not(:has(>.arc-sec:not([hidden]))){width:0;padding:0}' +
    // (it hangs from the header, whose own b, span and img looks mustn't reach in)
    '.index-head .arc-col b,.index-head .arc-col span{display:inline;font-size:inherit;line-height:inherit;font-family:inherit;color:inherit}' +
    // a box: the music player's thick red frame; inside, yellow and white only
    '.arc-sec{border:2px solid var(--red);background:var(--blue);flex:none}.arc-sec[hidden]{display:none}' +
    // the lobby & chat box's two titles: yellow, plain; the one red line inside it is under the lobby part
    '.arc-h{font:bold 13px Georgia,serif;color:var(--yellow);padding:4px 6px 1px;letter-spacing:.02em}' +
    '.arc-lobpart{border-bottom:2px solid var(--red)}' +
    // the music player and the collection, inside it (not hung on their own)
    'html .arc-col .mu-panel{position:relative!important;left:auto!important;right:auto!important;top:auto!important;width:100%;border:0;clip-path:none!important;visibility:visible!important;transition:none!important}' +
    'html .arc-col .zip-coll{position:relative!important;left:auto!important;top:auto!important;width:100%!important;border:0;clip-path:none!important;visibility:visible!important;transition:none!important}' +
    'html .arc-col .zip-coll:not(.open){display:none}' +
    // lobby & chat, plain like the Guest Book: Times on the blue, names in yellow, what they say in white
    '.arc-lobby{padding:1px 6px 5px;font:13px/1.3 "Times New Roman",Times,serif;color:#fff}' +
    '.arc-lobby p{margin:0 0 2px}.arc-lobby p:last-child{margin:0}' +
    '.index-head .arc-col .arc-lobby b{color:var(--yellow);font-weight:bold}' +
    '.arc-lobby p.me{color:var(--yellow)}' +
    '.arc-link{font:13px "Times New Roman",Times,serif;color:#fff;background:none;border:0;padding:0;margin-left:4px;cursor:pointer;text-decoration:underline;text-underline-offset:2px;border-radius:0}' +
    '.arc-link:hover,.arc-link:focus-visible{color:var(--yellow);outline:none}' +
    // Wait for Buddha 1v1: a real button, yellow (blue letters)
    '.arc-wait{display:inline-block;white-space:nowrap;margin:3px 0 1px;font:bold 11px Georgia,serif;color:var(--blue);background:var(--yellow);border:2px outset var(--yellow);padding:1px 5px;cursor:pointer;border-radius:0}' +
    '.arc-wait:hover,.arc-wait:focus-visible{background:#fff;border-color:#fff;outline:none}.arc-wait:active{border-style:inset}' +
    '.arc-log{height:105px;overflow-y:auto;padding:1px 6px 3px;font:13px/15px "Times New Roman",Times,serif;color:#fff}' +
    // (Chrome, Edge, Safari: drawn bars, no arrows; Firefox: its thin bar in the same colours)
    '@supports not selector(::-webkit-scrollbar){.arc-log{scrollbar-width:thin;scrollbar-color:var(--yellow) rgba(255,229,41,.22)}}' +
    '.arc-log::-webkit-scrollbar{width:4px}.arc-log::-webkit-scrollbar-button{display:none;height:0}.arc-log::-webkit-scrollbar-track{background:rgba(255,229,41,.22)}.arc-log::-webkit-scrollbar-thumb{background:var(--yellow)}' +
    '.arc-log p{margin:0;overflow-wrap:anywhere}' +
    '.index-head .arc-col .arc-log b{color:var(--yellow);font-weight:bold}' +
    '.arc-log .w{color:var(--yellow)}' +
    '.arc-say{display:flex;align-items:flex-end;gap:6px;padding:2px 6px 5px}' +
    '.arc-say input{flex:1;min-width:0;font:13px "Times New Roman",Times,serif;border:0;border-bottom:1px solid #fff;padding:2px 1px 1px;background:transparent;color:#fff;caret-color:#fff;border-radius:0;outline:none}' +
    '.arc-say input:focus{border-bottom-color:var(--yellow)}' +
    '.arc-say input::placeholder{color:rgba(255,255,255,.6)}' +
    '.arc-say button{flex:none;font:13px "Times New Roman",Times,serif;color:#fff;background:none;border:0;padding:2px 0 1px;cursor:pointer;border-radius:0}' +
    '.arc-say button:hover,.arc-say button:focus-visible{text-decoration:underline;text-underline-offset:3px;color:var(--yellow);outline:none}' +
    '.arc-err{font:italic 12px "Times New Roman",Times,serif;color:#fff;padding:0 6px 4px}' +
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
    // the collection's toggle: a tiny yoyo, beside the bubble; the cart's beside that
    '.arc-bub.arc-yo{right:52px}' +
    '.arc-bub.arc-cartbtn{right:78px}' +
    // the cart box: the items (a small photo, the name, the option, − n +, Remove, the price), the subtotal, Checkout
    '.arc-cartbox{padding:2px 5px 7px;font:13px/1.3 "Times New Roman",Times,serif;color:#fff}' +
    // (the user, 2026-12-21: first line the small square thumbnail and the name across the rest; second line, the whole
    // width, the option, − n +, Remove, and the price at the right)
    '.arc-crow{display:grid;grid-template-columns:30px minmax(0,1fr);gap:2px 4px;align-items:center;padding:5px 3px;margin:0 -3px;border-bottom:1px solid rgba(242,32,15,.6);transition:box-shadow .9s,background-color .9s}' +
    '.arc-crow.flash{box-shadow:inset 0 0 0 2px var(--yellow);background-color:rgba(255,240,31,.14);transition:none}' +
    '.arc-cph{align-self:center;width:30px;height:30px;line-height:0}.arc-cph img{width:100%;height:100%;object-fit:contain}' +
    '.arc-cl1,.arc-cl2{display:flex;align-items:center;gap:4px;min-width:0}' +
    '.arc-cl1 .arc-cname{flex:1;min-width:0;overflow-wrap:break-word}' +
    '.arc-cl2{grid-column:1/3;flex-wrap:wrap;gap:1px}.arc-cl2 .arc-copt{flex:0 1 auto;min-width:1.5em;margin-right:auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '.arc-cl2 .arc-pm{width:14px;height:14px;font-size:11px}.arc-cl2 .q{min-width:9px}' +
    '.arc-cl2 .arc-link{margin-left:3px;font-size:10.5px}' +
    'html .arc-col .arc-cname{display:block;font:bold 11.5px/1.25 Georgia,serif;color:var(--yellow);text-decoration:none}' +
    'html .arc-col a.arc-cname:hover{background:var(--sticker);color:var(--red)}' +
    'html .arc-col .arc-copt{display:block;font-style:italic;font-size:12px}' +
    'html .arc-col .arc-cout{display:block;font:bold 12px Georgia,serif;color:var(--red)}' +
    '.arc-cl2 .q{text-align:center}html .arc-col .arc-cl2 .t{flex:none;margin-left:auto;padding-left:4px;font-weight:bold;font-size:12px}' +
    '.arc-pm:disabled{opacity:.4;cursor:default}' +
    '.arc-pm{font:bold 12px/1 Georgia,serif;width:17px;height:17px;padding:0;cursor:pointer;color:var(--red);background:var(--yellow);border:2px outset var(--yellow);border-radius:0}' +
    '.arc-pm:hover,.arc-pm:focus-visible{background:var(--red);color:var(--yellow);border-color:var(--red);outline:none}' +
    '.arc-csub{display:flex;justify-content:space-between;margin:6px 0 2px;font:bold 13px Georgia,serif;color:var(--yellow)}' +
    '.arc-cnote{margin:0 0 5px;font-style:italic;font-size:12px}' +
    '.arc-cgo{display:block;width:100%;margin-top:6px;font:bold 12px Georgia,serif;color:var(--red);background:var(--sticker,rgb(255,240,31));border:2px outset var(--sticker,rgb(255,240,31));padding:3px 4px;border-radius:0;cursor:pointer}' +
    '.arc-cgo:hover:not(:disabled),.arc-cgo:focus-visible{background:var(--red);color:var(--yellow);border-color:var(--red);outline:none}.arc-cgo:disabled{opacity:.5;cursor:default}' +
    '.arc-cship{display:flex;align-items:center;justify-content:space-between;gap:6px;margin:6px 0 3px;font:12px "Times New Roman",Times,serif;color:#fff}' +
    '.arc-csel{min-width:0;flex:1;max-width:none;font:11.5px "Times New Roman",Times,serif;color:#fff;background:transparent;border:0;border-bottom:1px solid #fff;border-radius:0;padding:1px 0}' +
    '.arc-csel:focus{border-bottom-color:var(--yellow);outline:none}.arc-csel option{color:#000}' +
    'html .arc-col .arc-cmsg{margin:0 0 6px;font:italic 12px "Times New Roman",Times,serif;color:rgb(255,140,120)}html .arc-col .arc-cclr{font-style:normal}' +
    'html .arc-col .arc-cgbnote{margin:5px 0 0}' +
    '.arc-cline{display:flex;justify-content:space-between;font:12px "Times New Roman",Times,serif;color:#fff}' +
    '.arc-cerr{margin:4px 0 0;font:italic 12px "Times New Roman",Times,serif;color:rgb(255,140,120)}.arc-cerr:empty{display:none}' +
    // the cart on touch screens: a small icon in the page's top right corner (the logo a little lower, to make room), and
    // the cart over the whole screen: the title and ✕, the items scrolling, the totals and Checkout always in sight
    'html.has-cart .page{position:relative;padding-top:44px}' +
    '.pc-btn{position:absolute;top:0;right:0;z-index:40;width:52px;height:48px;padding:0;margin:0;display:grid;place-items:center;color:var(--yellow);background:transparent;border:0;border-radius:0;-webkit-tap-highlight-color:transparent;touch-action:manipulation}' +
    '.pc-btn svg{width:23px;height:23px;display:block}' +
    '.pc-btn .n{position:absolute;top:5px;right:5px;min-width:16px;height:16px;padding:0 4px;box-sizing:border-box;border-radius:8px;background:var(--red);color:#fff;font:bold 11px/16px Georgia,serif;text-align:center;box-shadow:0 0 0 2px var(--blue)}.pc-btn .n:empty{display:none}' +
    '.pc-btn.bump .n{animation:pc-bump .45s ease}@keyframes pc-bump{40%{transform:scale(1.55)}}' +
    'html.pc-open,html.pc-open body{overflow:hidden}' +
    '.pc{position:fixed;inset:0;z-index:1500;display:flex;flex-direction:column;background:var(--blue);color:#fff;font:17px/1.35 "Times New Roman",Times,serif;overscroll-behavior:contain}.pc[hidden]{display:none}' +
    '.pc-head{flex:none;display:flex;align-items:center;justify-content:space-between;padding:calc(6px + env(safe-area-inset-top)) 4px 6px 16px;border-bottom:3px solid var(--red)}' +
    '.pc-head b{font:bold 23px Georgia,serif;color:var(--yellow)}' +
    '.pc-x{width:48px;height:44px;padding:0;font:26px/1 Georgia,serif;color:var(--yellow);background:transparent;border:0}' +
    '.pc-body{flex:1;min-height:0;display:flex;flex-direction:column}' +
    '.pc .arc-cartbox{flex:1;min-height:0;display:flex;flex-direction:column;padding:0;font:17px/1.35 "Times New Roman",Times,serif}' +
    '.pc-list{flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding:4px 16px 12px}' +
    '.pc-foot{flex:none;border-top:3px solid var(--red);padding:10px 16px calc(14px + env(safe-area-inset-bottom))}' +
    '.pc .arc-crow{grid-template-columns:72px minmax(0,1fr);grid-template-rows:auto auto;gap:4px 12px;margin:0 -6px;padding:12px 6px}' +
    '.pc .arc-cph{width:72px;height:72px;grid-row:1/3;align-self:start}' +
    '.pc .arc-cl1 .arc-cname,.pc a.arc-cname{display:block;font:bold 17px/1.25 Georgia,serif;color:var(--yellow);text-decoration:none}' +
    '.pc .arc-cl2{grid-column:2;gap:2px 4px}.pc .arc-cl2 .arc-copt{flex:1 0 100%;font-style:italic;font-size:16px;white-space:normal;margin:0 0 4px}.pc .arc-cl2 .arc-copt:empty{display:none}' +
    '.pc .arc-cout{flex:1 0 100%;font:bold 16px Georgia,serif;color:rgb(255,140,120)}' +
    '.pc .arc-cl2 .arc-pm{width:36px;height:36px;font-size:20px;touch-action:manipulation}.pc .arc-cl2 .q{min-width:30px;font-size:18px}' +
    '.pc .arc-cl2 .arc-link{font-size:16px;margin-left:8px;padding:8px 4px}.pc .arc-cl2 .t{margin-left:auto;font-weight:bold;font-size:17px}' +
    '.pc .arc-cship{font-size:17px;margin:0 0 8px;gap:12px}.pc .arc-csel{font-size:16px;padding:6px 0;height:36px}' +
    '.pc .arc-cline{font-size:16px}.pc .arc-csub{font-size:19px;margin:4px 0 0}' +
    '.pc .arc-cgo{font-size:20px;padding:9px 6px;margin-top:10px;touch-action:manipulation}' +
    '.pc .arc-cnote{font-size:16px;margin:12px 0}.pc .arc-cgbnote{margin:8px 0 0}' +
    '.pc .arc-cmsg,.pc .arc-cerr{font:italic 16px/1.35 "Times New Roman",Times,serif;color:rgb(255,140,120);margin:8px 0}.pc .arc-cclr{font-size:16px;padding:6px 0}' +
    // phones: the lobby and chat under the leaderboard, to read
    '.arc-col.ph{position:static;width:auto;margin:0 0 18px;padding-bottom:0}' +
    '.arc-collcv{display:block;width:100%;image-rendering:pixelated}' +
    // the Chat title's own username (a plain yellow link), and yours in the chat
    '.arc-hchat{display:flex;justify-content:space-between;align-items:baseline;padding-bottom:4px}' +
    '.arc-me{font:12px "Times New Roman",Times,serif;color:var(--yellow);background:none;border:0;padding:0;cursor:pointer;text-decoration:underline;text-underline-offset:2px;max-width:60%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;border-radius:0}' +
    '.arc-me:hover,.arc-me:focus-visible{color:#fff;outline:none}' +
    '.arc-log b.mine{cursor:pointer}.arc-log b.mine:hover{text-decoration:underline}' +
    // the red "!" (a live player waiting), as on the menu's ZIP logo
    '.arc-bang,.index-head .arc-col .arc-bang{display:inline-block;width:13px;height:13px;margin:0 4px 0 0;border-radius:50%;background:var(--red);color:#fff;font:bold 10px/13px Georgia,serif;text-align:center;vertical-align:1px}' +
    // an offer away from the arcade: a banner at the top of the window
    '.arc-offer{position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:2000;background:var(--blue);border:3px solid var(--yellow);box-shadow:0 0 0 4px var(--red);padding:10px 18px 12px;text-align:center;font:15px "Times New Roman",Times,serif;color:#fff}' +
    '.arc-offer b{display:block;font:bold 20px Georgia,serif;color:var(--yellow);margin:0 0 6px}' +
    '.arc-offer button{font:bold 14px Georgia,serif;margin:8px 5px 0;padding:3px 12px;cursor:pointer;border-radius:0;color:var(--blue);background:var(--yellow);border:2px outset var(--yellow)}' +
    '.arc-offer button.no{color:#fff;background:transparent;border:2px solid #fff}' +
    // a yoyo sent in the chat: its picture a little smaller than the Collection's, the line beside it, the button under
    '.arc-log p.g{margin:3px 0 4px}.arc-gtop{display:flex;align-items:center;gap:5px}' +
    // (as big as the Collection shows them: its pictures are fitted into a 32px square, so these are too; the header's own
    // img size mustn't reach in)
    'html .arc-col img.arc-gico{flex:none;width:32px;height:32px;object-fit:contain;transform:none}' +
    // (the user, 2026-12-23: a plain link, not bold, like the Submit link in the Articles page's paragraph: white, underlined; on hover red on yellow, no underline)
    'html .arc-col .arc-snag{display:inline-block;margin:2px 0 0;white-space:nowrap;font:13px/15px "Times New Roman",Times,serif;color:#fff;background:none;border:0;padding:0;cursor:pointer;border-radius:0;text-decoration:underline;text-underline-offset:3px;text-align:left}' +
    'html .arc-col .arc-snag:hover:not(:disabled),html .arc-col .arc-snag:focus-visible{background:var(--sticker,rgb(255,240,31));color:var(--red);text-decoration:none;outline:none}html .arc-col .arc-snag:disabled{text-decoration:none;opacity:.7;cursor:default}' +
    'html .arc-col .arc-gnote{display:block;font-style:italic;font-size:12px;color:rgba(255,255,255,.75);margin:1px 0 0 37px}' +
    // dragging one from the Collection: its picture follows the pointer; over the Chat part (not the Lobby) that part lightens
    // (the user, 2026-12-23: no outline)
    '.arc-ghost{position:fixed;z-index:3000;width:30px;height:30px;object-fit:contain;pointer-events:none;transform:translate(-50%,-50%)}' +
    '.arc-sec.arc-drop.over>.arc-body>:not(.arc-lobpart){background:rgb(30,46,196)}' +
    // opening and closing: the box is clipped while it moves (see show())
    '.arc-sec.moving{overflow:hidden}';
  document.head.appendChild(css);

  /* ---------- the column and its boxes ---------- */
  var col = document.createElement('div'); col.className = 'arc-col' + (phone ? ' ph' : '');
  function section(key) {
    var el = document.createElement('div'); el.className = 'arc-sec arc-' + key; el.hidden = true;
    var body = document.createElement('div'); body.className = 'arc-body';
    el.appendChild(body); col.appendChild(el);
    return { el: el, body: body, open: false };
  }
  // down the column: the music player, lobby & chat, the collection
  var secMusic = phone ? null : section('music'), secChat = section('chat'), secColl = phone ? null : section('coll'), secCart = touch ? cartPanel() : section('cart');
  // the touch cart: the same cart, over the whole screen
  function cartPanel() {
    var p = document.createElement('div'); p.className = 'pc'; p.hidden = true; p.setAttribute('role', 'dialog'); p.setAttribute('aria-modal', 'true'); p.setAttribute('aria-label', 'Cart');
    p.innerHTML = '<div class="pc-head"><b>Cart</b><button type="button" class="pc-x" aria-label="Close the cart">✕</button></div><div class="pc-body"></div>';
    p.querySelector('.pc-x').addEventListener('click', function () { cartOpen(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && secCart.open) cartOpen(false); });
    document.body.appendChild(p);
    return { el: p, body: p.lastChild, open: false, pc: true };
  }
  function boxes() { return [secMusic, secChat, secColl, touch ? null : secCart].filter(Boolean); }
  // open or close a box: sideways out of the page's column if it's the only one open, else down from the box above
  var DUR = 300;
  function show(sec, open, quick) {
    if (!sec || (sec.open === open && !quick)) return;
    sec.open = open;
    var el = sec.el, others = boxes().some(function (b) { return b !== sec && b.open; });
    if (sec.anim) { sec.anim.cancel(); sec.anim = null; }
    if (quick || !el.animate) { el.hidden = !open; el.classList.remove('moving'); return; }
    el.hidden = false;
    var h = el.offsetHeight, frames;
    if (others) frames = [{ height: '0px', marginTop: '-8px', clipPath: 'inset(0 0 100% 0)' }, { height: h + 'px', marginTop: '0px', clipPath: 'inset(0 0 0 0)' }];
    else frames = [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }];
    if (!open) frames.reverse();
    el.classList.add('moving');
    var a = sec.anim = el.animate(frames, { duration: DUR, easing: 'ease' });
    a.onfinish = function () { if (sec.anim !== a) return; sec.anim = null; el.classList.remove('moving'); if (!sec.open) el.hidden = true; };
  }
  S.col = col;
  // beside the page's column, from the header line, always (the user, 2026-12-25): zoomed in, the window's edge may cut
  // it off (the page scrolls sideways to it), but it never moves into the middle column
  function place() {
    if (phone) return;
    head = document.querySelector('main .index-head');
    var gf = gif();
    if (!head && gf) {   // (the entrance: beside its GIF, from the GIF's top)
      var host = gf.parentNode;
      if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
      col.style.top = gf.offsetTop + 'px';
      if (col.parentNode !== host) host.appendChild(col);
      return;
    }
    col.style.top = '';
    if (!head) { col.remove(); return; }
    if (getComputedStyle(head).position === 'static') head.style.position = 'relative';
    if (col.parentNode !== head) head.appendChild(col);
  }
  if (!phone) place();   // (phones: no lobby or chat anywhere, the games page included: the user, 2026-12-26)
  window.addEventListener('resize', place);

  /* ---------- the icons above the header line: the yoyo (collection) and the bubble (lobby & chat), beside the note ---------- */
  var bub = document.createElement('button'); bub.type = 'button'; bub.className = 'arc-bub'; bub.title = 'Lobby and chat'; bub.setAttribute('aria-label', 'Lobby and chat');
  // (a classic filled chat bubble: round, a pronounced tail at the bottom left, as plain as the music note)
  bub.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2C6.5 2 2 5.7 2 10.3c0 2.7 1.5 5 3.9 6.6L3.5 22.5l6.3-3.5c.7.1 1.4.2 2.2.2 5.5 0 10-3.8 10-8.4S17.5 2 12 2z" fill="currentColor"/></svg><span class="n"></span>';
  bub.addEventListener('click', function () { chatOpen(!secChat.open); });
  // (the collection's: the butterfly yoyo seen side on, as on ZIP's old button)
  var yoBtn = document.createElement('button'); yoBtn.type = 'button'; yoBtn.className = 'arc-bub arc-yo'; yoBtn.title = 'YQYQ Collection'; yoBtn.setAttribute('aria-label', 'YQYQ Collection');
  yoBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.6 8.2L21 2.5v19l-7.4-5.7zM10.4 8.2L3 2.5v19l7.4-5.7z" fill="currentColor"/></svg>';
  yoBtn.addEventListener('click', function () { collOpen(!secColl.open); });
  // (the cart's: a plain shopping cart, with a count while it isn't empty)
  var cartBtn = document.createElement('button'); cartBtn.type = 'button'; cartBtn.className = 'arc-bub arc-cartbtn'; cartBtn.title = 'Cart'; cartBtn.setAttribute('aria-label', 'Cart');
  cartBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1 3.6h3.1l3.1 11.6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/><path d="M6.3 7h16.3l-2.4 7.4c-.2.5-.6.8-1.1.8H8.4z" fill="currentColor"/><circle cx="9.5" cy="19.5" r="2" fill="currentColor"/><circle cx="17.5" cy="19.5" r="2" fill="currentColor"/></svg><span class="n"></span>';
  cartBtn.addEventListener('click', function () { cartOpen(!(secCart && secCart.open)); });
  if (touch) {   // (its own place, at the page's top right)
    // (the user, 2026-12-26: filled in like the computer's, a little lighter: a finer handle, a slimmer basket, smaller wheels)
    cartBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1.4 4h2.9l3.3 12.3h11.9" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M5.9 7.2h16.1l-2.2 6.3c-.2.5-.6.8-1.1.8H7.8z" fill="currentColor"/><circle cx="9.6" cy="19.7" r="1.6" fill="currentColor"/><circle cx="17.5" cy="19.7" r="1.6" fill="currentColor"/></svg><span class="n"></span>';
    cartBtn.className = 'pc-btn'; document.documentElement.classList.add('has-cart');
    (document.querySelector('.page') || document.body).appendChild(cartBtn);
  }
  function iconsIn() {
    if (phone) return;
    var bar = document.querySelector('.mu-bar');
    if (bar && bub.parentNode !== bar) { bub.style.right = ''; yoBtn.style.right = ''; cartBtn.style.right = ''; bar.appendChild(bub); bar.appendChild(yoBtn); if (!touch) bar.appendChild(cartBtn); }
  }
  // (no music on the page after a while: the icons go at the header line's right end by themselves)
  setTimeout(function () { if (!bub.parentNode && head && !phone) { bub.style.right = '0'; yoBtn.style.right = '26px'; cartBtn.style.right = '52px'; head.appendChild(bub); head.appendChild(yoBtn); if (!touch) head.appendChild(cartBtn); } }, 3000);

  /* ---------- the music player: moved into its box; the note (js/music.js's) opens and closes it ---------- */
  var musicDone = false;
  function musicIn() {
    if (musicDone || !secMusic) return true;
    var mu = document.getElementById('mu-panel');
    if (!mu) return false;
    musicDone = true;
    secMusic.body.appendChild(mu);
    var sync = function (quick) { show(secMusic, mu.classList.contains('open'), quick); };
    sync(true); new MutationObserver(function () { sync(false); }).observe(mu, { attributes: true, attributeFilter: ['class'] });
    iconsIn();
    return true;
  }
  var waitFor = new MutationObserver(function () { if (musicIn()) waitFor.disconnect(); });
  if (!musicIn()) waitFor.observe(document.documentElement, { childList: true, subtree: true });

  /* ---------- the YQYQ collection (drawn as ZIP draws it: chunky, yellow Georgia; keep its lists in step with
     js/zip-game.js's COLLECTION, UNLOCKS, TEASE and TEASE_HOW) ---------- */
  var COLLECTION = ['hitman', 'freehand', 'marmot', 'genesis', 'peak', 'darkmagic', 'y888', 'grind', 'goodevil', 'project', 'addiction', 'renegade', 'pyro', 'bumblebee', 'clashcube'];
  var YO = {   // [localStorage key, name, picture]
    hitman: ['zipHitman', 'HITMAN', 'assets/hitman.png'], freehand: ['zipFreehand', 'FREEHAND 1', 'assets/freehand1.png'], marmot: ['zipMarmot', 'WOOLY MARMOT', 'assets/woolymarmot.png?v=2'],
    genesis: ['zipGenesis', 'GENESIS', 'assets/genesis-yoyo.png?v=2'], peak: ['zipPeak', 'PEAK', 'assets/peak-yoyo.png?v=2'], darkmagic: ['zipDarkMagic', 'DARK MAGIC', 'assets/darkmagic.png'],
    y888: ['zip888', '888 07', 'assets/888-yoyo.png?v=2'], grind: ['zipGrind', 'GRIND MACHINE 2', 'assets/grindmachine2.png'], goodevil: ['zipGoodEvil', 'GRAIL', 'assets/grail-yoyo.png?v=2'],
    project: ['zipProject', 'PROJECT', 'assets/project-yoyo.png?v=2'], addiction: ['zipAddiction', 'ADDICTION', 'assets/addiction-yoyo.png'], renegade: ['zipRenegade', 'RENEGADE', 'assets/renegade-yoyo.png'],
    pyro: ['zipPyro', 'PYRO', 'assets/pyro-yoyo.png'], bumblebee: ['zipBumbleBee', 'TURBO BUMBLE BEE', 'assets/bumblebee-yoyo.png'], clashcube: ['zipClashCube', '44CLASH CUBE', 'assets/clashcube-yoyo.png']
  };
  var TEASE = { hitman: 'assets/blur-hitman.png?v=5', freehand: 'assets/blur-freehand.png?v=5', marmot: 'assets/blur-woolymarmot.png?v=5', peak: 'assets/blur-peak.png?v=6', grind: 'assets/blur-grindmachine2.png?v=5', renegade: 'assets/blur-renegade.png?v=5',
    darkmagic: 'assets/blur-darkmagic.png?v=5', project: 'assets/blur-project.png?v=6', goodevil: 'assets/blur-grail.png?v=2', genesis: 'assets/blur-genesis.png?v=6', y888: 'assets/blur-888.png?v=6',
    addiction: 'assets/blur-addiction.png', pyro: 'assets/blur-pyro.png', bumblebee: 'assets/blur-bumblebee.png', clashcube: 'assets/blur-clashcube.png' };
  var TEASE_HOW = { hitman: 'Buddha round 5', freehand: 'Escolar max', marmot: 'Quintuple or Nothing x3', genesis: 'Yuuki Slack',
    peak: '500,000', darkmagic: 'Buddha round 12', project: 'Submit a trick in the Trick Lab', grind: '1,000,000', renegade: 'A perfect Rancid Milk', addiction: 'Make up 20 seconds', pyro: 'Win a live Buddha 1v1', bumblebee: 'Triple zip x3 in a row', clashcube: 'Finish on a 44', goodevil: '5x ZIP', y888: 'Three 8s, three faces' };
  var COLL_TOP = 24, COLL_ROW = 38, COLL_BOX = 34, COLL_FOOT = 24, SLOTS = 15, GK = 1.13;   // (GK: its pixels to a page pixel, about ZIP's)
  var imgs = {}, teases = {};
  function img(map, n, src) { if (!map[n]) { map[n] = new Image(); map[n].onload = function () { collRefresh(); }; map[n].src = src; } return map[n]; }
  function ready(i) { return !!(i && i.complete && i.naturalWidth > 0); }
  function have(n) { try { return localStorage.getItem(YO[n][0]) === '1'; } catch (e) { return false; } }
  var coll = null;
  function collBuild() {
    if (coll || !secColl) return coll;
    var c = document.createElement('canvas'); c.className = 'arc-collcv';
    secColl.body.appendChild(c);
    coll = { cv: c, hover: -1 };
    function hoverAt(e) {
      var r = c.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
      var cc = Math.floor(px / (c.clientWidth / 3)), row = Math.floor((py - COLL_TOP) / COLL_ROW), i = row * 3 + cc;
      return py >= COLL_TOP && row < Math.ceil(SLOTS / 3) && cc >= 0 && cc < 3 && i < SLOTS ? i : -1;
    }
    c.addEventListener('mousemove', function (e) { var i = hoverAt(e); if (i !== coll.hover) { coll.hover = i; collRefresh(); } c.style.cursor = pickable(i) ? 'pointer' : 'default'; c.title = i >= 0 && COLLECTION[i] && have(COLLECTION[i]) && !phone ? (pickable(i) ? 'Click to use it.' : 'Pause the game to switch to it.') + ' Drag it into the chat to send it to someone' : ''; });
    c.addEventListener('mouseleave', function () { if (coll.hover !== -1) { coll.hover = -1; collRefresh(); } });
    c.addEventListener('click', function (e) { if (coll.dragged) { coll.dragged = false; return; } var i = hoverAt(e); if (pickable(i)) pick(COLLECTION[i]); });
    // (2026-12-23) press on a yoyo you've got and move: drag it into the chat to send it (a press that doesn't move is a click)
    var drag = null;
    function over(e) { var r = secChat.el.getBoundingClientRect(), top = hChat.getBoundingClientRect().top; return !secChat.el.hidden && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= top && e.clientY <= r.bottom; }
    function dragEnd() { if (!drag) return; if (drag.ghost) drag.ghost.remove(); secChat.el.classList.remove('arc-drop', 'over'); document.documentElement.style.cursor = ''; drag = null; }
    c.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      var i = hoverAt(e), n = COLLECTION[i];
      if (i < 0 || !n || !have(n)) return;
      drag = { n: n, x: e.clientX, y: e.clientY, ghost: null };
      try { c.setPointerCapture(e.pointerId); } catch (x) {}
    });
    c.addEventListener('pointermove', function (e) {
      if (!drag) return;
      if (!drag.ghost) {
        if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) < 6) return;
        var g = drag.ghost = document.createElement('img'); g.className = 'arc-ghost'; g.alt = ''; g.src = YO[drag.n][2];
        document.body.appendChild(g);
        if (!secChat.open) chatOpen(true);
        secChat.el.classList.add('arc-drop'); document.documentElement.style.cursor = 'grabbing';
      }
      drag.ghost.style.left = e.clientX + 'px'; drag.ghost.style.top = e.clientY + 'px';
      secChat.el.classList.toggle('over', over(e));
    });
    c.addEventListener('pointerup', function (e) {
      if (!drag) return;
      var d = drag, hit = d.ghost && over(e);
      if (d.ghost) coll.dragged = true;   // (the click that follows isn't a pick)
      dragEnd();
      if (hit) giftSend(d.n);
    });
    c.addEventListener('pointercancel', dragEnd);
    return coll;
  }
  // a yoyo you've got, when no game's in the way (ZIP mid-round on its own tab), becomes the one used everywhere
  function pickable(i) { var n = COLLECTION[i]; return i >= 0 && !!n && have(n) && (!window.ZIP_YOYO || !window.ZIP_YOYO.canPick || window.ZIP_YOYO.canPick()); }
  function pick(n) {
    if (window.ZIP_YOYO && window.ZIP_YOYO.pick) window.ZIP_YOYO.pick(n);
    else try { localStorage.setItem('zipYoyo', n); } catch (e) {}
    collRefresh();
  }
  function corners(x, cx, cy, box) {
    var hb = box / 2 - 2, a = 7;
    x.strokeStyle = YEL; x.lineWidth = 2; x.lineCap = 'square'; x.beginPath();
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (d) { var px = cx + d[0] * hb, py = cy + d[1] * hb; x.moveTo(px - d[0] * a, py); x.lineTo(px, py); x.lineTo(px, py - d[1] * a); });
    x.stroke();
  }
  function collRefresh() {
    if (!coll || !secColl || !secColl.open) return;
    var c = coll.cv, cw = c.clientWidth, ch = COLL_TOP + COLL_ROW * Math.ceil(SLOTS / 3) + COLL_FOOT;
    c.style.height = ch + 'px';
    if (!cw) return;
    var bw = Math.max(1, Math.round(cw * GK)), bh = Math.max(1, Math.round(ch * GK));
    var b = coll.buf || (coll.buf = document.createElement('canvas')); b.width = bw; b.height = bh;
    var x = b.getContext('2d');
    x.setTransform(GK, 0, 0, GK, 0, 0); x.imageSmoothingEnabled = true;
    x.fillStyle = BLUE; x.fillRect(0, 0, cw, ch);
    function t(str, tx, ty, size) { x.font = 'bold ' + size + 'px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = YEL; x.fillText(str, tx, ty); }
    t('YQYQ COLLECTION', cw / 2, 17, 12);
    var colW = cw / 3, note = '';
    for (var i = 0; i < SLOTS; i++) {
      var n = COLLECTION[i], cx = colW * (i % 3 + 0.5), cy = COLL_TOP + COLL_ROW * Math.floor(i / 3) + COLL_BOX / 2 + 2;
      if (n && have(n)) {
        var im = img(imgs, n, YO[n][2]);
        if (ready(im)) { var s2 = (COLL_BOX - 2) / Math.max(im.naturalWidth, im.naturalHeight), w2 = im.naturalWidth * s2, h2 = im.naturalHeight * s2; x.drawImage(im, cx - w2 / 2, cy - h2 / 2, w2, h2); }
        if (i === coll.hover) { corners(x, cx, cy, COLL_BOX); note = YO[n][1]; }
      } else {
        var ti = n && TEASE[n] ? img(teases, n, TEASE[n]) : null, teased = ready(ti), hov = i === coll.hover;
        if (teased) { var s3 = (COLL_BOX - 2) / Math.max(ti.naturalWidth, ti.naturalHeight); x.globalAlpha = 0.85; x.drawImage(ti, cx - ti.naturalWidth * s3 / 2, cy - ti.naturalHeight * s3 / 2, ti.naturalWidth * s3, ti.naturalHeight * s3); x.globalAlpha = 1; }
        if (!teased || hov) corners(x, cx, cy, COLL_BOX);
        t('?', cx, cy + 7, 18);
        if (teased && hov && TEASE_HOW[n]) note = TEASE_HOW[n];
      }
    }
    // at the foot: the name of the yoyo under the pointer, or what unlocks the blur under it (one line, else two)
    if (note) {
      var fy = ch - COLL_FOOT, fsz = 10, lines = [note];
      x.font = 'bold ' + fsz + 'px Georgia, serif';
      if (x.measureText(note).width > cw - 8) {
        var wds = note.split(' '), half = Math.ceil(wds.length / 2); lines = [wds.slice(0, half).join(' '), wds.slice(half).join(' ')];
        while (fsz > 6 && Math.max(x.measureText(lines[0]).width, x.measureText(lines[1]).width) > cw - 8) { fsz -= 0.5; x.font = 'bold ' + fsz + 'px Georgia, serif'; }
      }
      if (lines.length > 1) fsz = Math.min(fsz, 9.5);
      lines.forEach(function (L, j) { t(L, cw / 2, fy + (lines.length === 1 ? 14 : 9) + j * 10.5, fsz); });
    } else {
      // (the user, 2026-12-23) not on a yoyo: how to give one away, small and light blue, on one line (as big as fits)
      var hint = 'Drag a yo-yo into chat to give it away.', hs = 9;
      x.font = hs + 'px Georgia, serif'; while (hs > 5 && x.measureText(hint).width > cw - 6) { hs -= 0.25; x.font = hs + 'px Georgia, serif'; }
      x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = 'rgb(160, 200, 255)';
      x.fillText(hint, cw / 2, ch - COLL_FOOT + 14);
    }
    var dpr = window.devicePixelRatio || 1, W2 = Math.round(cw * dpr), H2 = Math.round(ch * dpr);
    if (c.width !== W2 || c.height !== H2) { c.width = W2; c.height = H2; }
    var o = c.getContext('2d'); o.imageSmoothingEnabled = false; o.drawImage(b, 0, 0, bw, bh, 0, 0, W2, H2);
  }
  function collOpen(on, quick) {
    if (!secColl) return;
    collBuild();
    var cv = coll.cv; cv.style.height = (COLL_TOP + COLL_ROW * Math.ceil(SLOTS / 3) + COLL_FOOT) + 'px';   // (its height before it grows)
    show(secColl, on, quick);
    yoBtn.classList.toggle('on', on);
    try { localStorage.setItem('zipCollOpen', on ? '1' : '0'); } catch (e) {}
    collRefresh();
  }
  S.collRefresh = collRefresh;
  // the words "YQYQ Collection" on a page (Home's announcement; the user, 2026-12-26): a link that opens the panel; on
  // phones, which have no panel, they stay plain words
  function collLinks() {
    if (!secColl) return;
    [].forEach.call(document.querySelectorAll('span.collopen'), function (s) {
      var a = document.createElement('a'); a.href = '#'; a.className = 'collopen'; a.textContent = s.textContent;
      a.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (!secColl.open) collOpen(true); });
      s.parentNode.replaceChild(a, s);
    });
  }
  collLinks();
  S.collToggle = function () { collOpen(!(secColl && secColl.open)); };
  S.collIsOpen = function () { return !!(secColl && secColl.open); };
  window.addEventListener('storage', function (e) { if (e.key && /^zip/.test(e.key)) { collRefresh(); if (typeof drawLog === 'function' && log) drawLog(); } });   // (unlocked or picked in another tab)

  /* ---------- lobby & chat ---------- */
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  var hLob = el('div', 'arc-h', 'Lobby'), lob = el('div', 'arc-lobby'), lobPart = el('div', 'arc-part arc-lobpart');
  // the Chat title, with your username at its right (click it to change it)
  var hChat = el('div', 'arc-h arc-hchat'), log = el('div', 'arc-log'), err = el('div', 'arc-err');
  hChat.appendChild(el('span', '', 'Chat'));
  var meBtn = el('button', 'arc-me'); meBtn.type = 'button'; meBtn.title = 'Your username: click to change it';
  meBtn.addEventListener('click', function () { renameStart(); });
  hChat.appendChild(meBtn);
  log.setAttribute('aria-live', 'polite');
  lobPart.appendChild(hLob); lobPart.appendChild(lob);
  secChat.body.appendChild(lobPart); secChat.body.appendChild(hChat); secChat.body.appendChild(log); secChat.body.appendChild(err);
  var sayBox = null;
  if (!phone) {
    sayBox = el('form', 'arc-say');
    sayBox.innerHTML = '<input maxlength="200" autocomplete="off" aria-label="Say something"><button type="submit">Say</button>';
    secChat.body.appendChild(sayBox);
    sayBox.addEventListener('submit', function (e) {
      e.preventDefault();
      var inp = sayBox.firstChild, v = inp.value.trim();
      // no username yet, or changing it: what's typed is the username (the bar says so)
      if (naming()) {
        if (!v) { if (renaming) renameEnd(); return; }
        v = v.replace(/\s+/g, ' ');
        if (!/^[A-Za-z0-9 ._!?-]{1,12}$/.test(v)) { say('Usernames: up to 12 letters, numbers, spaces or . _ ! ? -'); return; }
        setName(v); inp.value = ''; renaming = false; err.textContent = ''; placeholder(); return;
      }
      if (!v) return;
      send({ t: 'say', name: myName(), text: v }); inp.value = '';
    });
    sayBox.firstChild.addEventListener('keydown', function (e) { if (e.key === 'Escape' && renaming) { e.preventDefault(); renameEnd(); } });
  }
  function say(msg, ms) { err.textContent = msg; clearTimeout(say.t); say.t = setTimeout(function () { err.textContent = ''; }, ms || 4000); }
  // (the user) one username for ZIP, Buddha 1v1 and the chat: set here, it's set for them all (both keys)
  var renaming = false;
  function naming() { return renaming || !myName(); }
  function setName(v) { try { localStorage.setItem('b1v1Name', v); localStorage.setItem('zipName', v); } catch (x) {} drawLog(); }
  function renameStart() { if (!sayBox) return; renaming = true; if (!secChat.open) chatOpen(true); var i = sayBox.firstChild; i.value = myName(); placeholder(); i.focus(); i.select(); }
  function renameEnd() { renaming = false; if (sayBox) sayBox.firstChild.value = ''; placeholder(); }
  function placeholder() {
    var n = myName();
    meBtn.textContent = n; meBtn.hidden = !n || phone;
    if (!sayBox) return;
    sayBox.firstChild.placeholder = renaming ? 'New username' : n ? 'Say something' : 'Pick a username first';
    sayBox.lastChild.textContent = naming() ? 'OK' : 'Say';
  }
  window.addEventListener('storage', function (e) { if (e.key === 'b1v1Name' || e.key === 'zipName') { placeholder(); drawLog(); } });
  placeholder();
  function chatOpen(on, quick) {
    show(secChat, on, quick); bub.classList.toggle('on', on); unread();
    try { localStorage.setItem('arcChat', on ? '1' : '0'); } catch (e) {}
    if (on) log.scrollTop = log.scrollHeight;
  }
  function myName() { try { var n = (localStorage.getItem('b1v1Name') || localStorage.getItem('zipName') || '').trim(); return /^[A-Za-z0-9 ._!?-]{1,12}$/.test(n) ? n : ''; } catch (e) { return ''; } }
  function cid() { try { var id = localStorage.getItem('b1v1Id'); if (!id) { id = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('b1v1Id', id); } return id; } catch (e) { return ''; } }
  function yoyo() { if (window.ZIP_YOYO) return window.ZIP_YOYO.now(); try { var n = localStorage.getItem('zipYoyo'); return n && YO[n] && have(n) ? n : 'red'; } catch (e) { return 'red'; } }

  var queue = [], myQid = 0, asking = '', lines = [], connected = false;
  // Join and the lobby button: here on the arcade; anywhere else, at the arcade (a live match plays there)
  function goTo(url) { if (window.DRQgo) window.DRQgo(url); else location.href = url; }   // (js/nav.js: no reload, the music plays on)
  function join(qid) {
    if (!myName()) { chatOpen(true); say('Type a username in the chat box first, then Join'); if (sayBox) sayBox.firstChild.focus(); return; }
    if (!arcade()) { goTo('zip.html?game=buddha&join=' + qid); return; }
    send({ t: 'qjoin', qid: qid, name: myName(), yoyo: yoyo() });
  }
  function wait() {
    if (!myName()) { chatOpen(true); say('Type a username in the chat box first'); if (sayBox) sayBox.firstChild.focus(); return; }
    // someone's waiting already: the server asks them at once, and the match plays on the games page, so be there for it
    if (!arcade() && queue.some(function (e) { return e.qid !== myQid && !e.busy; })) { goTo('zip.html?game=buddha&wait=1'); return; }
    queueUp('buddha', myName(), yoyo());   // (from any page: keep browsing; when someone wants to play, a banner)
  }
  function joinBtn(qid) { var b = el('button', 'arc-link', 'join'); b.type = 'button'; b.addEventListener('click', function () { join(qid); }); return b; }
  function drawLobby() {
    if (window.DRQlobby) window.DRQlobby.mark();   // (the "!" on Games and on the Buddha tab)
    lob.textContent = '';
    if (!connected) { lob.appendChild(el('p', '', 'Connecting to the lobby…')); return; }
    var others = queue.filter(function (e) { return e.qid !== myQid; });
    queue.forEach(function (e) {
      var p = el('p', e.qid === myQid ? 'me' : ''); if (e.qid !== myQid && !e.busy) p.appendChild(el('span', 'arc-bang', '!')); p.appendChild(el('b', '', e.qid === myQid ? 'You' : e.name)); p.appendChild(document.createTextNode(e.qid === myQid ? ': waiting for ' + (GAME_NAMES[e.game] || e.game) : ' is waiting' + (e.busy && !phone ? ' (asked)' : '')));
      if (e.qid === myQid) { var lv = el('button', 'arc-link', 'leave'); lv.type = 'button'; lv.addEventListener('click', function () { unqueue(); }); p.appendChild(lv); }
      // (the user, 2026-12-25: no join link here: the button below does it, and the chat's line has one)
      lob.appendChild(p);
    });
    if (asking) lob.appendChild(el('p', '', 'Asking ' + asking + ' to play…'));
    if (!queue.length && !asking) lob.appendChild(el('p', '', 'Nobody waiting'));
    if (!myQid && !asking && !phone) {
      var p2 = el('p'), w = el('button', 'arc-wait', 'Join Buddha 1v1 lobby'); w.type = 'button';
      w.addEventListener('click', wait); p2.appendChild(w); lob.appendChild(p2);
    }
    if (phone) lob.appendChild(el('p', '', 'Play on a computer to join'));
    // the bubble: lit, with how many are waiting (not counting you)
    var n = others.filter(function (e) { return !e.busy; }).length;
    bub.classList.toggle('lit', n > 0);   // (no "!" on it: the user, 2026-12-25)
    unread();
  }
  function drawLine(m) {
    var p = el('p'); p.setAttribute('data-id', m.id);
    if (m.kind === 'wait') {
      p.className = 'w'; p.appendChild(document.createTextNode('* ')); p.appendChild(el('b', '', m.name)); p.appendChild(document.createTextNode(' is waiting for ' + (GAME_NAMES[m.game] || m.game)));
      var live = queue.some(function (e) { return e.qid === m.qid && !e.busy; }) && m.qid !== myQid;
      if (live && !phone) p.appendChild(joinBtn(m.qid));
    } else if (m.kind === 'gift' && YO[m.text]) {
      return giftLine(m, p);
    } else if (m.kind === 'snagged' && YO[m.text]) {
      p.className = 'w'; p.appendChild(el('b', '', m.name)); p.appendChild(document.createTextNode(' snagged the ' + YO[m.text][1] + ' for their collection.'));
    } else {
      var nb = el('b', '', m.name + ':');
      if (!phone && m.name === myName()) { nb.className = 'mine'; nb.title = 'Your username: click to change it'; nb.addEventListener('click', renameStart); }
      p.appendChild(nb); p.appendChild(document.createTextNode(' ' + m.text));
    }
    return p;
  }
  // (the user, 2026-12-25) the bubble's number: other people's new messages (and yo-yos sent) since the chat was last open, on
  // this page or an earlier one (arcSeen: the last line seen). Not your own, not the "is waiting" notices; opening it clears it
  function unread() {
    var seen = null, top = 0, me = myName();
    try { seen = localStorage.getItem('arcSeen'); } catch (e) {}
    lines.forEach(function (m) { top = Math.max(top, +m.id || 0); });
    if (connected && lines.length && (secChat.open || seen === null) && top > (+seen || 0)) { seen = top; try { localStorage.setItem('arcSeen', String(top)); } catch (e) {} }
    var n = secChat.open || seen === null ? 0 : lines.filter(function (m) { return m.id > +seen && m.kind !== 'wait' && m.kind !== 'snagged' && m.name !== me; }).length;
    bub.lastChild.textContent = !n ? '' : n > 9 ? '9+' : n;
    bubTitle(n);
  }
  function bubTitle(n) {
    var w = queue.filter(function (e) { return e.qid !== myQid && !e.busy; }).length;
    bub.title = [w ? w + (w === 1 ? ' player waiting' : ' players waiting') + ' for a 1v1' : '', n ? n + (n === 1 ? ' new message' : ' new messages') : ''].filter(Boolean).join(', ') || 'Lobby and chat';
  }
  function drawLog() {
    unread();
    var atEnd = log.scrollTop + log.clientHeight >= log.scrollHeight - 8;
    log.textContent = '';
    if (!lines.length) log.appendChild(el('p', '', connected ? '* no one has said anything yet' : ''));
    lines.forEach(function (m) { log.appendChild(drawLine(m)); });
    if (atEnd) log.scrollTop = log.scrollHeight;
  }

  /* ---------- yoyos sent in the chat ---------- */
  var myGifts = {}, claiming = {};   // (id: yoyo, of this browser's still waiting; ids asked for)
  function an(name) { return /^(A|E|I|O|U|8)/.test(name) ? 'an ' : 'a '; }   // (an ADDICTION, an 888 07)
  function giftLine(m, p) {
    var y = m.text, top = el('div', 'arc-gtop'), ico = el('img', 'arc-gico'), t = el('span');
    p.className = 'g'; ico.src = YO[y][2]; ico.alt = '';
    t.appendChild(el('b', '', m.name)); t.appendChild(document.createTextNode(' sent ' + an(YO[y][1]) + YO[y][1]));
    top.appendChild(ico); top.appendChild(t); p.appendChild(top);
    if (m.taker) p.appendChild(el('span', 'arc-gnote', 'Snagged by ' + m.taker));
    else if (myGifts[m.id]) p.appendChild(el('span', 'arc-gnote', 'Waiting for someone to snag it'));
    else if (phone) {}
    else if (have(y)) p.appendChild(el('span', 'arc-gnote', 'You already have this one'));
    else {
      var b = el('button', 'arc-snag', claiming[m.id] ? 'Adding…' : 'Add to your collection'); b.type = 'button'; b.disabled = !!claiming[m.id];
      b.addEventListener('click', function () { claim(m); });
      p.appendChild(b);
    }
    return p;
  }
  function needName(what) { chatOpen(true); say('Type a username in the chat box first, then ' + what); if (sayBox) sayBox.firstChild.focus(); }
  function giftSend(n) {
    if (!connected) { say('The chat isn’t connected right now'); return; }
    if (!myName()) { needName('drag it in again'); return; }
    if (!have(n)) return;
    var mine = Object.keys(myGifts);
    if (mine.some(function (id) { return myGifts[id] === n; })) { say('Your ' + YO[n][1] + ' is already waiting in the chat'); return; }
    send({ t: 'gift', name: myName(), yoyo: n });
  }
  function claim(m) {
    if (!myName()) { needName('press Add'); return; }
    if (have(m.text)) { drawLog(); return; }
    claiming[m.id] = true; drawLog();
    send({ t: 'claim', id: m.id, name: myName() });
  }
  // the server's word that a yoyo came or went: into / out of the collection here, then tell it so
  function giftNotes(list) {
    var gave = [], got = [];
    (list || []).forEach(function (x) {
      if (!YO[x.yoyo]) return;
      try { if (x.kind === 'got') { localStorage.setItem(YO[x.yoyo][0], '1'); got.push(x.id); } else { localStorage.removeItem(YO[x.yoyo][0]); gave.push(x.id); } } catch (e) { return; }
      delete myGifts[x.id];
    });
    if (!gave.length && !got.length) return;
    if (window.ZIP_YOYO && window.ZIP_YOYO.sync) window.ZIP_YOYO.sync();
    collRefresh(); drawLog();
    send({ t: 'noted', gave: gave, got: got });
  }
  var GIFT_ERR = { already: 'That one’s already waiting in the chat', yoyo: 'That yo-yo can’t be sent',
    muted: 'You can’t send or snag yo-yos right now', banned: 'You can’t send or snag yo-yos right now', slow: 'One at a time, please',
    gone: 'That yo-yo isn’t there any more', taken: 'Someone already snagged it', self: 'That’s your own yo-yo', have: 'You already have that one', name: 'Please pick a different username' };

  /* ---------- the connection ---------- */
  var ws = null, pingT = 0, retry = 1000, pending = null, acceptOid = 0;
  // (arrived from another page's Join or lobby button: do it once connected, then tidy the address)
  function fromAddress() {
    var j = /[?&]join=(\d+)/.exec(location.search), w = /[?&]wait=1/.test(location.search), ac = /[?&]accept=(\d+)/.exec(location.search);
    if (arcade() && ac) { acceptOid = +ac[1]; try { history.replaceState(null, '', location.pathname + '?game=buddha'); } catch (e) {} }
    if (arcade() && (j || w)) { pending = j ? { t: 'qjoin', qid: +j[1] } : { t: 'queue', game: 'buddha' }; try { history.replaceState(null, '', location.pathname + '?game=buddha'); } catch (e) {} }
  }
  fromAddress();
  function sendPending() { if (pending && myName()) { var p = pending; pending = null; p.name = myName(); p.yoyo = yoyo(); send(p); } }
  function send(m) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); }
  function queueUp(game, name, yy) { send({ t: 'queue', game: game, name: name, yoyo: yy }); }
  function unqueue() { send({ t: 'unqueue' }); myQid = 0; asking = ''; toArcade({ t: 'unqueued' }); drawLobby(); drawLog(); }
  function toArcade(m) { if (window.ARCADE && window.ARCADE.onNet) window.ARCADE.onNet(m); }
  function onMsg(m) {
    if (m.t === 'hi') {
      queue = m.queue || []; lines = m.chat || []; myGifts = {}; claiming = {};
      (m.gifts || []).forEach(function (g) { myGifts[g.id] = g.yoyo; });
      drawLobby(); drawLog(); giftNotes(m.notes);
      sendPending();
      return;
    }
    if (m.t === 'queue') { queue = m.queue || []; if (myQid && !queue.some(function (e) { return e.qid === myQid; })) myQid = 0; drawLobby(); drawLog(); return; }
    if (m.t === 'chat') { lines.push(m.msg); if (lines.length > 80) lines.shift(); drawLog(); return; }
    if (m.t === 'chatdel') { lines = lines.filter(function (x) { return x.id !== m.id; }); delete myGifts[m.id]; drawLog(); return; }
    if (m.t === 'gifted') { myGifts[m.id] = m.yoyo; drawLog(); return; }
    if (m.t === 'claimed') { lines.forEach(function (x) { if (x.id === m.id) x.taker = m.taker; }); delete claiming[m.id]; delete myGifts[m.id]; drawLog(); return; }
    if (m.t === 'got' || m.t === 'gave') { giftNotes([{ id: m.id, yoyo: m.yoyo, kind: m.t }]); return; }
    if (m.t === 'gifterr') { if (m.id) delete claiming[m.id]; say(GIFT_ERR[m.why] || 'That didn’t work'); drawLog(); return; }
    if (m.t === 'chaterr') { say({ slow: 'One line a second, please', repeat: 'You just said that', rude: 'That line can’t go in the chat', banned: 'You can’t chat right now' }[m.why] || 'That didn’t send'); return; }
    if (m.t === 'queued') { myQid = m.qid; asking = ''; drawLobby(); drawLog(); }
    if (m.t === 'offering') { asking = String(m.name || ''); drawLobby(); }
    if (m.t === 'declined') { asking = ''; say((m.name || 'They') + ' can’t play right now' + (m.requeued ? ': you’re waiting yourself now' : ''), 5000); drawLobby(); }
    if (m.t === 'qerr') { asking = ''; say(m.why === 'banned' ? 'You can’t play online right now' : m.why === 'busy' ? 'Someone has already asked them' : 'They’re not waiting any more'); drawLobby(); }
    if (m.t === 'badname') { asking = ''; say('Please pick a different username'); try { localStorage.removeItem('b1v1Name'); localStorage.removeItem('zipName'); } catch (e) {} placeholder(); drawLobby(); }
    if (m.t === 'offergone') say('They’ve gone');
    if (m.t === 'match') { myQid = 0; asking = ''; drawLobby(); offerClose(); }
    if (m.t === 'offer' && acceptOid && m.oid === acceptOid) { acceptOid = 0; send({ t: 'accept', oid: m.oid }); return; }   // (accepted on the page before)
    if (m.t === 'offer' && !arcade()) { offerShow(m); return; }
    if (m.t === 'offergone' || m.t === 'declined') offerClose();
    toArcade(m);   // (the arcade: offers, the banner, a match and its games)
  }
  function connect() {
    try { ws = new WebSocket(SERVER); } catch (e) { later(); return; }
    var mine = ws;
    ws.onopen = function () { connected = true; retry = 1000; send({ t: 'hello', cid: cid() }); clearInterval(pingT); pingT = setInterval(function () { send({ t: 'ping' }); }, 5000); drawLobby(); };
    ws.onmessage = function (e) { var m; try { m = JSON.parse(e.data); } catch (x) { return; } if (ws === mine) onMsg(m); };
    ws.onclose = function () { if (ws !== mine) return; connected = false; clearInterval(pingT); myQid = 0; asking = ''; toArcade({ t: 'closed' }); drawLobby(); later(); };
  }
  function later() { setTimeout(function () { if (!document.hidden) connect(); else document.addEventListener('visibilitychange', function again() { if (!document.hidden) { document.removeEventListener('visibilitychange', again); connect(); } }); }, retry); retry = Math.min(retry * 2, 30000); }
  // leaving the page: waiting, your place is held a moment for the next page (the server's 'move'); else out
  window.addEventListener('pagehide', function () { if (ws) { try { if (myQid) ws.send(JSON.stringify({ t: 'move' })); ws.send(JSON.stringify({ t: 'leave' })); ws.close(); } catch (e) {} } });
  // someone wants to play you while you're elsewhere on the site: Accept takes you to the arcade's Buddha tab, where
  // the match starts (your place and their offer are held while the page changes)
  var offerEl = null;
  function offerShow(m, secs) {
    offerClose();
    var left = secs || 20, box = el('div', 'arc-offer'), sub = el('div', '', 'Buddha 1v1  ·  answer in ' + left + ' s');
    box.appendChild(el('b', '', m.name + ' wants to play'));
    box.appendChild(sub);
    var yes = el('button', '', 'Accept'), no = el('button', 'no', 'Decline'); yes.type = no.type = 'button';
    yes.addEventListener('click', function () { if (!window.DRQgo) send({ t: 'move' }); offerClose(); goTo('zip.html?game=buddha&accept=' + m.oid); });
    no.addEventListener('click', function () { send({ t: 'decline', oid: m.oid }); offerClose(); });
    box.appendChild(yes); box.appendChild(no);
    document.body.appendChild(box); offerEl = box;
    box.tick = setInterval(function () { left--; sub.textContent = 'Buddha 1v1  ·  answer in ' + Math.max(0, left) + ' s'; if (left <= 0) offerClose(); }, 1000);
    yes.focus();
  }
  function offerClose() { if (!offerEl) return; clearInterval(offerEl.tick); offerEl.remove(); offerEl = null; }
  S.offer = offerShow;   // (js/arcade.js: an offer still open as the games are left)
  S.send = send; S.queueUp = queueUp; S.unqueue = unqueue; S.say = say;
  S.online = function () { return connected; };
  S.queueList = function () { return queue.map(function (e) { return { qid: e.qid, name: e.name, game: e.game, busy: e.busy, mine: e.qid === myQid }; }); };

  /* ---------- the cart (the store's; kept in this browser as js/store.js keeps it) ---------- */
  var STORE = window.DRQ_STORE || 'https://drq-store.tyler-vno.workers.dev', prods = null, prodsAt = 0, prodsBusy = false, cartBody = null;
  function cartItems() { try { var c = JSON.parse(localStorage.getItem('drqCart') || '[]'); return Array.isArray(c) ? c.filter(function (x) { return x && x.slug && x.qty > 0; }) : []; } catch (e) { return []; } }
  function cartSave(c) { cartMsgText = ''; checkoutErr = ''; try { localStorage.setItem('drqCart', JSON.stringify(c)); } catch (e) {} cartDraw(); }
  function money(c) { return '$' + (c / 100).toFixed(2); }
  function loadProds(force) {
    if (prodsBusy || (!force && prods && Date.now() - prodsAt < 30000)) return;
    prodsBusy = true;
    var k = ''; try { k = localStorage.getItem('storeAdminKey') || ''; } catch (e) {}   // (a Preview link's key: drafts in the cart too)
    fetch(STORE + '/products' + (k ? '?key=' + encodeURIComponent(k) : ''), { cache: 'no-store' }).then(function (r) { return r.json(); })
      .then(function (o) { prods = (o && o.products) || []; prodsAt = Date.now(); prodsBusy = false; cartDraw(); })
      .catch(function () { prodsBusy = false; prods = prods || null; cartDraw(true); });
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  // (the user, 2026-12-21) with anything in the cart its box is at the top of the column, above every other box; empty,
  // at the bottom. Moving while it shows, it slides there in front of the others (a slight shadow) over a quarter of a
  // second while they slide behind it; the first placing on a page just puts it there
  var cartAtTop = null;
  function cartPlace(full) {
    if (!secCart || secCart.pc || cartAtTop === full) return;
    var first = cartAtTop === null; cartAtTop = full;
    var shown = [].slice.call(col.children).filter(function (e) { return !e.hidden && e.offsetHeight; });
    var was = shown.map(function (e) { return e.getBoundingClientRect().top; });
    if (full) col.insertBefore(secCart.el, col.firstChild); else col.appendChild(secCart.el);
    if (first || secCart.el.hidden || !secCart.el.animate) return;
    var SH = '0 6px 14px rgba(0, 0, 0, .45)';
    shown.forEach(function (e, i) {
      var d = was[i] - e.getBoundingClientRect().top; if (Math.abs(d) < 1) return;
      var lead = e === secCart.el;
      e.style.position = 'relative'; e.style.zIndex = lead ? '3' : '1';
      var a = e.animate(lead ? [{ transform: 'translateY(' + d + 'px)', boxShadow: SH }, { transform: 'translateY(0)', boxShadow: SH, offset: 0.85 }, { transform: 'translateY(0)', boxShadow: 'none' }]
        : [{ transform: 'translateY(' + d + 'px)' }, { transform: 'translateY(0)' }], { duration: 250, easing: 'ease' });
      a.onfinish = a.oncancel = function () { e.style.position = ''; e.style.zIndex = ''; };
    });
  }
  function cartDraw(failed) {
    var c = cartItems(), n = c.reduce(function (a, x) { return a + x.qty; }, 0);
    cartBtn.querySelector('.n').textContent = n ? String(n) : '';
    cartPlace(n > 0);
    if (!secCart || !secCart.open) return;
    if (!cartBody) { if (!secCart.pc) secCart.body.appendChild(el('div', 'arc-h', 'Cart')); cartBody = el('div', 'arc-cartbox'); secCart.body.appendChild(cartBody); }
    var wasAt = secCart.pc && cartBody.querySelector('.pc-list'), scr = wasAt ? wasAt.scrollTop : 0;
    cartBody.innerHTML = '';
    // (the touch panel: everything goes in its scrolling list, then the totals part under it)
    var cartBox = cartBody, foot = cartBody;
    if (secCart.pc) { cartBox = el('div', 'pc-list'); cartBody.appendChild(cartBox); foot = cartBox; }
    if (!c.length) { cartBox.appendChild(el('p', 'arc-cnote', 'Your cart is empty.')); var a = el('a', 'arc-cname', 'Visit the Store'); a.href = 'SHOP.html'; a.style.display = 'inline-block'; cartBox.appendChild(a); return; }   // (the link's highlight just its words)
    if (!prods) { cartBox.appendChild(el('p', 'arc-cnote', failed ? 'The store couldn’t be reached.' : 'Loading…')); if (!failed) loadProds(); return; }
    loadProds();   // (fresh prices and stock, now and then)
    var total = 0;
    // group buys (the user, 2026-12-22): a cart holds normal items or one group buy, never both. (A group buy item: its
    // product is a group buy now, or it was added as one)
    var gbOf = function (it) { var p = prods.filter(function (x) { return x.slug === it.slug; })[0]; return p ? !!p.groupBuy : !!it.gb; };
    var gbs = c.filter(gbOf), isGb = gbs.length > 0, mixed = isGb && (gbs.length < c.length || gbs.some(function (x) { return x.slug !== gbs[0].slug; }));
    var gbP = isGb ? prods.filter(function (x) { return x.slug === gbs[0].slug; })[0] : null, gbN = gbs.reduce(function (t, x) { return t + x.qty; }, 0);
    var msg = mixed ? 'Group buys can’t share a cart with other items. Finish or clear your cart first.' : cartMsgText;
    if (msg) {
      var mp = el('p', 'arc-cmsg', msg); cartBox.appendChild(mp);
      var clr = el('button', 'arc-link arc-cclr', 'Clear cart'); clr.type = 'button'; clr.onclick = function () { cartMsgText = ''; cartSave([]); }; mp.appendChild(document.createTextNode(' ')); mp.appendChild(clr);
    }
    c.forEach(function (it, idx) {
      var p = prods.filter(function (x) { return x.slug === it.slug; })[0], o = p && it.opt ? p.options.filter(function (x) { return x.id === it.opt; })[0] : null;
      var gone = !p || (it.opt && !o) || (!it.opt && p.options.length), each = gone ? 0 : o ? o.price : p.price, out = !gone && (o ? o.soldOut : p.soldOut);
      var left = gone ? null : o ? o.left : p.left;   // (counted stock: + stops there)
      var g = !gone && p.groupBuy, shut = g && g.state !== 'open';
      if (g) { left = g.perJoin - gbN + it.qty; out = shut; }
      else if (!gone && p.perCart) left = left == null ? p.perCart : Math.min(left, p.perCart);   // (2026-12-23: all but yo-yos, at most 15 of each)
      var row = el('div', 'arc-crow'), ph = el('div', 'arc-cph'), pic = p && ((o && o.photo) || p.photos[0]);
      row.setAttribute('data-k', it.slug + '|' + (it.opt || 0));
      if (pic) { var im = el('img'); im.src = pic.thumb; im.alt = ''; ph.appendChild(im); }
      row.appendChild(ph);
      // first line: the name, and its price; second: the option, − n +, Remove
      var l1 = el('div', 'arc-cl1'), nm = el(p ? 'a' : 'span', 'arc-cname', p ? p.name : it.slug); if (p) nm.href = 'product.html?p=' + encodeURIComponent(p.slug);
      l1.appendChild(nm);
      var l2 = el('div', 'arc-cl2');
      l2.appendChild(gone ? el('span', 'arc-cout', 'No longer available') : out ? el('span', 'arc-cout', p.unavailable ? 'Unavailable' : shut ? (g.state === 'full' ? 'Group buy full' : 'Group buy ended') : 'Sold out') : el('span', 'arc-copt', o ? o.name : ''));
      function step(d) { var cc = cartItems(); if (!cc[idx]) return; cc[idx].qty = Math.min(99, cc[idx].qty + d); if (cc[idx].qty < 1) cc.splice(idx, 1); cartSave(cc); }
      if (!gone && !out) {
        var mi = el('button', 'arc-pm', '−'), pl = el('button', 'arc-pm', '+'); mi.type = pl.type = 'button'; mi.setAttribute('aria-label', 'One fewer'); pl.setAttribute('aria-label', 'One more');
        pl.disabled = it.qty >= Math.min(99, left == null ? 99 : left);
        mi.onclick = function () { step(-1); }; pl.onclick = function () { step(1); };
        l2.appendChild(mi); l2.appendChild(el('span', 'q', String(it.qty))); l2.appendChild(pl);
      }
      var rm = el('button', 'arc-link', 'Remove'); rm.type = 'button'; rm.onclick = function () { var cc = cartItems(); cc.splice(idx, 1); cartSave(cc); }; l2.appendChild(rm);
      if (!gone && !out) { l2.appendChild(el('span', 't', money(each * it.qty))); total += each * it.qty; }
      row.appendChild(l1); row.appendChild(l2);
      var wait = flashUntil - Date.now();   // (lit for a moment, then fading; still lit if the box is redrawn meanwhile)
      if (flashKey === it.slug + '|' + (it.opt || 0) && wait > 0) { row.classList.add('flash'); setTimeout(function () { row.classList.remove('flash'); }, wait); }
      cartBox.appendChild(row);
    });
    if (secCart.pc) { cartBox.scrollTop = scr; foot = el('div', 'pc-foot'); cartBody.appendChild(foot); }
    // where it's shipping to (one flat fee an order; the store's server sets the real fee and only takes addresses there),
    // the subtotal, shipping and total, and Checkout (the returns line is on Stripe's page, by the Pay button)
    var region = shipTo(), shipRow = el('label', 'arc-cship'); shipRow.appendChild(el('span', '', 'Ship to'));
    var sel = el('select', 'arc-csel');
    Object.keys(SHIP).forEach(function (k) { var o = el('option', '', SHIP[k][0] + ' $' + SHIP[k][1] / 100); o.value = k; sel.appendChild(o); });
    sel.value = region; sel.onchange = function () { try { localStorage.setItem('storeShipTo', sel.value); } catch (e) {} cartDraw(); };
    shipRow.appendChild(sel); foot.appendChild(shipRow);
    function row(a, b, big) { var r = el('div', big ? 'arc-csub' : 'arc-cline'); r.appendChild(el('span', '', a)); r.appendChild(el('span', '', b)); foot.appendChild(r); }
    row('Subtotal', money(total)); row('Shipping', money(SHIP[region][1])); row('Total', money(total + SHIP[region][1]) + ' USD', true);
    var blocked = mixed || c.some(function (it) { var p = prods.filter(function (x) { return x.slug === it.slug; })[0], o = p && it.opt ? p.options.filter(function (x) { return x.id === it.opt; })[0] : null; return !p || (it.opt && !o) || (!it.opt && p.options.length) || (p.groupBuy ? p.groupBuy.state !== 'open' : o ? o.soldOut : p.soldOut); });
    var join = isGb && !mixed;
    var go = el('button', 'arc-cgo', checkingOut ? 'Opening the payment page…' : join ? 'Join group buy' : 'Checkout'); go.type = 'button'; go.disabled = blocked || checkingOut || total <= 0;
    go.onclick = join ? joinGroupBuy : function () { checkout(); }; foot.appendChild(go);
    if (join) foot.appendChild(el('p', 'arc-cnote arc-cgbnote', 'Your card is only charged if the goal is met after the group buy ends.'   /* (the user's wording, 2026-12-22) */));
    var err = el('p', 'arc-cerr', mixed ? '' : blocked ? (isGb ? 'This group buy is closed. Remove it to shop.' : 'Remove what’s sold out or unavailable first.') : checkoutErr); foot.appendChild(err);
  }
  // Checkout: the cart and where it's going to the store's server, which checks it all and answers with Stripe's page
  var SHIP = { us: ['United States', 700], ca: ['Canada', 1500], intl: ['Everywhere else', 2000] }, checkingOut = false, checkoutErr = '', cartMsgText = '';
  function joinGroupBuy() { checkout('/join'); }   // (Stripe's page that saves the card: 2026-12-23)
  // the store page's message for the Cart box (the no-mixing rule); cleared when the cart changes
  S.cartMsg = function (t) { cartMsgText = t || ''; checkoutErr = ''; cartDraw(); };
  function shipTo() { try { var v = localStorage.getItem('storeShipTo'); return SHIP[v] ? v : 'us'; } catch (e) { return 'us'; } }
  function checkout(route) {
    if (checkingOut) return;
    checkingOut = true; checkoutErr = ''; cartDraw();
    var k = ''; try { k = localStorage.getItem('storeAdminKey') || ''; } catch (e) {}
    fetch(STORE + (route === '/join' ? '/join' : '/checkout'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: cartItems(), region: shipTo(), key: k || undefined }) })
      .then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (o) { if (o.url) { location.href = o.url; return; } checkingOut = false; checkoutErr = o.err || 'Checkout didn’t work. Please try again.'; prodsAt = 0; cartDraw(); })
      .catch(function () { checkingOut = false; checkoutErr = 'Couldn’t reach the store. Please try again.'; cartDraw(); });
  }
  // back from Stripe's page with the browser's own Back: the page as it was left, so its button works again
  window.addEventListener('pageshow', function (e) { if (e.persisted && checkingOut) { checkingOut = false; cartDraw(); } });
  function cartOpen(on, quick) {
    if (!secCart) return;
    if (secCart.pc) {
      if (secCart.open === on) { cartDraw(); return; }
      secCart.open = on; secCart.el.hidden = !on; document.documentElement.classList.toggle('pc-open', on);
      cartDraw(); (on ? secCart.el.querySelector('.pc-x') : cartBtn).focus({ preventScroll: true });
      return;
    }
    if (on) { var was = secCart.open; secCart.open = true; cartDraw(); secCart.open = was; }   // (filled before it grows, so it grows to its height)
    show(secCart, on, quick); cartBtn.classList.toggle('on', on);
    try { localStorage.setItem('storeCartOpen', on ? '1' : '0'); } catch (e) {}
    cartDraw();
  }
  S.cartOpen = function (on) { cartOpen(on !== false); };
  // (js/store.js: on a touch screen an item added just makes the icon's number jump; the cart opens from the icon)
  if (touch) S.cartBump = function () { cartBtn.classList.remove('bump'); void cartBtn.offsetWidth; cartBtn.classList.add('bump'); };
  S.cartRefresh = function () { prodsAt = 0; cartDraw(); };
  var flashKey = '', flashUntil = 0;
  S.cartFlash = function (slug, opt) { flashKey = slug + '|' + (opt || 0); flashUntil = Date.now() + 700; cartDraw(); };
  window.addEventListener('storage', function (e) { if (e.key === 'drqCart') cartDraw(); if (e.key === 'arcSeen') unread(); });   // (changed in another tab)

  // the boxes as they were left (no animation on arriving)
  var keepChat = (function () { try { return localStorage.getItem('arcChat') !== '0'; } catch (e) { return true; } })();
  // the collection (the user, 2026-12-21): open by itself the first time someone comes to the ZIP page (the arcade); after
  // that, as they left it (collOpen keeps their choice). Other pages, before any choice: closed
  var keepColl = (function () { try { var k = localStorage.getItem('zipCollOpen'); return k === '1' || (k === null && (arcade() || /(^|\/)zip\.html$/i.test(location.pathname))); } catch (e) { return false; } })();
  if (secColl && keepColl) collOpen(true, true);
  var keepCart = (function () { try { return localStorage.getItem('storeCartOpen') === '1'; } catch (e) { return false; } })();
  if (secCart && keepCart && !touch) cartOpen(true, true); else cartDraw();
  if (phone) return;   // (phones: the cart only)
  chatOpen(keepChat, true);
  drawLobby(); drawLog();
  connect();
  // js/nav.js swapped the page: into the new page's header (the music bar, with the icons in it, moves by itself)
  S.reattach = function () { place(); iconsIn(); collRefresh(); collLinks(); };
  // ... and the games page is in, its games running: what the address asked for (a Join or Accept from another page), or the
  // place in the lobby this connection already has, handed to the games
  S.arrived = function () {
    if (!arcade()) return;
    fromAddress();
    if (connected && acceptOid) { var oid = acceptOid; acceptOid = 0; send({ t: 'accept', oid: oid }); }
    else if (connected && pending) sendPending();
    else if (myQid) toArcade({ t: 'queued', qid: myQid });
    else if (asking) toArcade({ t: 'offering', name: asking });
    var k; try { k = localStorage.getItem('zipCollOpen'); } catch (e) {}
    if (secColl && k === null) collOpen(true, true);   // (open the first time someone comes to the games)
  };
})();
