/* The games page's "life" (the user, 2026-12-25: the games page swaps in like the other pages, so the music never breaks).
   js/nav.js brings zip.html in and takes it out without a reload, so whatever the games start has to be stopped by hand
   when they go. The games' scripts start everything through this instead of the browser's own calls: listeners on the
   window or document (on), repeating and one-off timers (every, after), animation frames (frame), sound (sound), things
   added outside the page's own box (mine), and anything else to do on leaving (onEnd). end() stops the lot, and from then
   on nothing more can be started by a game that's gone (a late answer from a server, say).
   Loads before the games, each time the page comes in: a new life each time. */
(function () {
  'use strict';
  if (window.DRQlife) window.DRQlife.end();
  var over = false, offs = [], ends = [], held = [], timers = {}, frames = {};
  // (swapped in: the browser's own DOMContentLoaded and load are long past, so those wait for begin(), once every script has run)
  var swapped = document.readyState === 'complete' && !!window.DRQswapping;
  var GLOBALS = ['ARCADE', 'ARCADE_SHOW', 'B1V1', 'TRICK_LAB', 'TRICK_LAB_LASTVIDEO', 'TRICK_PLAYER', 'ZIP_COLL', 'ZIP_PAUSE', 'ZIP_PHONE', 'ZIP_RANCID', 'ZIP_TRICK', 'ZIP_YOYO', 'ZIP_YUUKI'];
  var CLASSES = ['arc-ready', 'arc-lab-on', 'zip-big-open', 'zip-coll-out'];
  function safe(f) { try { f(); } catch (e) { if (window.console) console.error(e); } }
  var L = window.DRQlife = {
    over: function () { return over; },
    on: function (to, type, f, opt) {
      if (over) return;
      if (swapped && (type === 'load' || type === 'DOMContentLoaded') && (to === window || to === document)) { held.push(f); return; }
      to.addEventListener(type, f, opt); offs.push(function () { to.removeEventListener(type, f, opt); });
    },
    every: function (f, ms) { if (over) return 0; var id = setInterval(f, ms); timers[id] = 1; return id; },
    after: function (f, ms) { if (over) return 0; var id = setTimeout(function () { delete timers[id]; f(); }, ms); timers[id] = 1; return id; },
    frame: function (f) { if (over) return 0; var id = requestAnimationFrame(function (t) { delete frames[id]; f(t); }); frames[id] = 1; return id; },
    // a game's sound (an AudioContext): closed on leaving, which cuts off whatever is still sounding
    sound: function (a) { L.onEnd(function () { if (a.state !== 'closed') a.close(); }); return a; },
    mine: function (node) { L.onEnd(function () { node.remove(); }); return node; },
    onEnd: function (f) { if (over) safe(f); else ends.push(f); },
    begin: function () { var h = held; held = []; swapped = false; h.forEach(function (f) { if (!over) safe(f); }); },
    end: function () {
      if (over) return;
      ends.forEach(safe);   // (first, while the games can still speak to the server: a match is left properly)
      over = true;
      offs.forEach(safe);
      Object.keys(timers).forEach(function (id) { clearTimeout(+id); clearInterval(+id); });
      Object.keys(frames).forEach(function (id) { cancelAnimationFrame(+id); });
      offs = []; ends = []; held = []; timers = {}; frames = {};
      GLOBALS.forEach(function (k) { delete window[k]; });
      CLASSES.forEach(function (c) { document.documentElement.classList.remove(c); });
    }
  };
})();
