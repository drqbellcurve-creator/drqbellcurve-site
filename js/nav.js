/* Moving between the site's pages without reloading, so the music player keeps playing (desktop only, like the
   player). A click on a link to another of the site's pages fetches that page and swaps it in: its title, its
   stylesheets, its body, then its own scripts run again. The address bar, Back and Forward work as usual.
   Anything else (other sites, files, new tabs, the pages in HARD, or any trouble at all) is an ordinary page load,
   and the player picks up from where it was, as before. */
(function () {
  'use strict';
  var desk = window.matchMedia && matchMedia('(min-width: 821px) and (hover: hover) and (pointer: fine)').matches;
  if (!desk || !window.fetch || !window.DOMParser || !history.pushState || window.DRQgo) return;
  // the games page swaps too (the user, 2026-12-25): js/life.js, loaded with it, stops everything its games started on leaving.
  // pages that always load normally: the article form keeps its own state; the phone welcome page
  // is a different site layout. The store's pages swap like the rest (2026-12-23: the music carries on from product to
  // product); only the pages Stripe sends buyers back to load normally (they're only ever reached from Stripe, and the
  // thank-you page empties the cart)
  var HARD = ['submit.html', 'buddha1v1.html', 'welcome_dear_friend.html', 'thanks.html', 'cancelled.html'];
  // scripts that stay running from page to page (the player and this) and aren't run again
  var KEEP = /(^|\/)js\/(playlist|music|nav|lobby|side)\.js(\?|$)/;
  var busy = 0, added = [];

  function file(u) { return (u.pathname.split('/').pop() || 'index.html').toLowerCase(); }
  function ours(u) {
    return u.origin === location.origin && /\.html$|\/$/.test(u.pathname) && HARD.indexOf(file(u)) < 0;
  }
  // remember where the page was scrolled, for Back / Forward
  function keepScroll() { try { history.replaceState({ drq: 1, y: window.scrollY }, ''); } catch (e) {} }
  try { history.scrollRestoration = 'manual'; } catch (e) {}
  keepScroll();

  function go(href, push, y) {
    var u = new URL(href, location.href), n = ++busy;
    // (a window narrowed since: the games page has a phone layout of its own, chosen as it loads)
    if (!ours(u) || (file(u) === 'zip.html' && innerWidth <= 820)) { location.href = u.href; return; }
    if (push) keepScroll();
    document.documentElement.classList.add('drq-going');
    fetch(u.href, { credentials: 'same-origin', cache: 'no-cache' }).then(function (r) {
      if (!r.ok || !/html/.test(r.headers.get('Content-Type') || '')) throw new Error('not a page');
      return r.text();
    }).then(function (text) {
      if (n !== busy) return;
      var doc = new DOMParser().parseFromString(text, 'text/html'), page = doc.querySelector('body > .page');
      // a page without this script (or without the usual layout) is loaded the ordinary way
      if (!page || !doc.querySelector('script[src*="js/nav.js"]')) throw new Error('not one of ours');
      return swapCss(doc).then(function () {
        if (n !== busy) return;
        if (push) history.pushState({ drq: 1, y: 0 }, '', u.href);
        swap(doc, page);
        if (typeof y === 'number') window.scrollTo(0, y);
        else if (u.hash && document.getElementById(decodeURIComponent(u.hash.slice(1)))) document.getElementById(decodeURIComponent(u.hash.slice(1))).scrollIntoView();
        else window.scrollTo(0, 0);
        return runScripts(doc, n);
      });
    }).then(function () {
      if (n !== busy) return;
      document.documentElement.classList.remove('drq-going');
      // the games' scripts are all in: what they left for the page's load, then the side column's word to them
      if (window.DRQlife) window.DRQlife.begin();
      if (window.DRQside && window.DRQside.arrived) window.DRQside.arrived();
    }).catch(function (err) { window.DRQnavErr = String(err && (err.stack || err.message) || err); if (n === busy) location.href = u.href; });
  }

  // the new page's stylesheets: add the ones it has that this one doesn't (and wait for them, so it never shows
  // unstyled), then drop the ones it doesn't have
  function swapCss(doc) {
    // (each goes in where the page has it, before the ones that follow, so the same rules win as on an ordinary load; a page's
    // own <style data-page>, the games', goes with it)
    var SEL = 'head link[rel="stylesheet"], head style[data-page]';
    function key(l) { return l.tagName === 'STYLE' ? l.textContent : l.getAttribute('href'); }
    var want = [].slice.call(doc.querySelectorAll(SEL)), have = [].slice.call(document.querySelectorAll(SEL)), waits = [], next = null;
    var keys = want.map(key);
    want.reverse().forEach(function (w) {
      var l = have.filter(function (x) { return key(x) === key(w); })[0];
      if (!l) {
        l = document.importNode(w, true);
        if (l.tagName === 'LINK') waits.push(new Promise(function (ok) { l.onload = l.onerror = ok; setTimeout(ok, 3000); }));
        var at = next || have.filter(function (x) { return keys.indexOf(key(x)) < 0; }).pop();
        if (next) document.head.insertBefore(l, next); else if (at) document.head.insertBefore(l, at.nextSibling); else document.head.appendChild(l);
      }
      next = l;
    });
    return Promise.all(waits).then(function () {
      have.forEach(function (l) { if (keys.indexOf(key(l)) < 0) l.remove(); });
    });
  }

  function swap(doc, page) {
    if (window.DRQlife) window.DRQlife.end();   // the games, if that's the page being left: everything they started stops
    window.DRQswapping = true;
    document.title = doc.title;
    // the body's own attributes (the phone welcome page has some; the others none)
    [].slice.call(document.body.attributes).forEach(function (a) { document.body.removeAttribute(a.name); });
    [].forEach.call(doc.body.attributes, function (a) { document.body.setAttribute(a.name, a.value); });
    var old = document.querySelector('body > .page');
    var fresh = document.importNode(page, true);
    if (old) old.replaceWith(fresh); else document.body.insertBefore(fresh, document.body.firstChild);
    // the last page's own scripts go (they have already run)
    added.forEach(function (s) { s.remove(); }); added = [];
    // the player moves into the new page's header
    if (window.DRQmusic) window.DRQmusic.reattach();
    // the red "!" on the Buddha 1v1 logo, if someone is waiting (js/lobby.js)
    if (window.DRQlobby) window.DRQlobby.mark();
    // the side column (js/side.js) moves into the new page's header too
    if (window.DRQside && window.DRQside.reattach) window.DRQside.reattach();
  }

  // the new page's scripts, in order (not the ones that stay running): each waits for the one before, as on a load
  function runScripts(doc, n) {
    var list = [].filter.call(doc.querySelectorAll('body script'), function (s) { return !(s.src && KEEP.test(s.getAttribute("src"))); });
    return list.reduce(function (p, s) {
      return p.then(function () {
        if (n !== busy) return;   // (already off to another page)
        return new Promise(function (ok) {
          var el = document.createElement('script');
          if (s.getAttribute('src')) { el.src = s.getAttribute('src'); el.onload = el.onerror = ok; }
          else el.textContent = s.textContent;
          document.body.appendChild(el); added.push(el);
          if (!s.getAttribute('src')) ok();
        });
      });
    }, Promise.resolve());
  }

  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || a.target && a.target !== '_self' || a.hasAttribute('download')) return;
    var u = new URL(a.href, location.href);
    if (!ours(u)) return;
    // a link to a spot on this same page: the browser's own jump
    if (u.pathname === location.pathname && u.search === location.search && u.hash) return;
    e.preventDefault();
    go(u.href, true);
  });
  // Back / Forward: only when it changes page (a page's own history steps, like the article preview, are its own)
  var here = location.pathname + location.search;
  window.addEventListener('popstate', function (e) {
    var now = location.pathname + location.search;
    if (now === here) return;
    go(location.href, false, e.state && typeof e.state.y === 'number' ? e.state.y : 0);
  });
  // keep "here" up to date after every move
  var push0 = history.pushState;
  history.pushState = function () { var r = push0.apply(history, arguments); here = location.pathname + location.search; return r; };
  var rep0 = history.replaceState;   // (the games put their tab in the address)
  history.replaceState = function () { var r = rep0.apply(history, arguments); here = location.pathname + location.search; return r; };
  window.addEventListener('popstate', function () { here = location.pathname + location.search; });
  window.DRQgo = function (href) { go(href, true); };
})();
