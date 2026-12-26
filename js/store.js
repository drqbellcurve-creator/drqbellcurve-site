/* The store (SHOP.html: the products; product.html?p=<link name>: one product; the cart is the side column's Cart
   box, js/side.js, opened by the cart icon in the header). Open to
   everyone since 2026-12-26 (the launch; to close it again, put the offline note back in the builder and stop here). Products, prices and stock come from the store's server (drq-store); the cart is kept in this browser
   (localStorage drqCart: [{ slug, opt, qty }]). A Preview link from the Products admin page carries the admin key in
   the address's # part (never sent anywhere but the store server): it's kept in this browser so drafts show too.
   Safe to run again after js/nav.js swaps the Store page in (it only fills in the page it finds). */
(function () {
  'use strict';
  var API = window.DRQ_STORE || 'https://drq-store.tyler-vno.workers.dev';
  // (2026-12-23) js/nav.js swaps store and product pages in without a reload (the music keeps playing) and runs this
  // again each time: the last run's window-wide listeners come off first, and a full-screen photo left open is closed
  (window.DRQstoreOff || []).forEach(function (f) { try { f(); } catch (e) {} }); window.DRQstoreOff = [];
  function on(t, ev, f) { t.addEventListener(ev, f); window.DRQstoreOff.push(function () { t.removeEventListener(ev, f); }); }
  [].forEach.call(document.querySelectorAll('.st-full'), function (x) { x.remove(); }); document.documentElement.classList.remove('st-full-open');
  var root = document.getElementById('store');
  if (!root) return;
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} return null; }
  var m = /[#&]storekey=([^&]+)/.exec(location.hash || '');
  if (m) { ls('storeAdminKey', decodeURIComponent(m[1])); try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} }
  // (2026-12-21) the pages Stripe sends buyers back to: thanks.html (the cart emptied, the order number shown) and
  // cancelled.html (the cart left as it was). Not behind the dev gate: only someone who's been to checkout lands there
  var back = root.getAttribute('data-view');
  if (back === 'thanks' || back === 'cancelled') {
    root.hidden = false;
    // (2026-12-23) a group buy: ?gb=1 after joining (the card saved, nothing charged), ?gb=paid after paying by the link
    // a failed card's email gives; the page's words changed to fit
    var gbBack = (/[?&]gb=(1|paid)/.exec(location.search) || [])[1];
    function el0(tag, text) { var e = document.createElement(tag); if (text != null) e.textContent = text; return e; }
    // (the user's wording, 2026-12-23) the joined page: its own title and lines, the Contact link and Back to the Store kept
    var box = root.previousElementSibling;
    if (back === 'thanks' && gbBack === '1' && box) {
      var tt = box.querySelector('.t'); if (tt) tt.textContent = 'You’ve joined the group buy.';
      var cu = box.querySelector('a[href="contact.html"]'), home = box.querySelector('a[href="SHOP.html"]');
      [].forEach.call(box.querySelectorAll('p'), function (x) { x.remove(); });
      ['Your card has been saved. Nothing has been charged.', 'Your card will only be charged if the goal is met after the group buy ends.',
        'A confirmation has been sent to your email, with a link to leave the group buy before it ends.'].forEach(function (t) { box.appendChild(el0('p', t)); });
      var qp = el0('p', 'Questions? '); if (cu) { cu.textContent = 'Contact us'; qp.appendChild(cu); } qp.appendChild(document.createTextNode('.')); box.appendChild(qp);
      if (home) { var hp = el0('p'); hp.appendChild(home); box.appendChild(hp); }
    }
    // paid by the link after a failed card: the thank-you page as it is, its first line saying so
    if (back === 'thanks' && gbBack === 'paid' && box) { var p0 = box.querySelector('p'); if (p0) p0.textContent = 'Your payment was received. Your group buy order is paid.'; }
    if (back === 'thanks') {
      if (gbBack !== 'paid') { ls('drqCart', null); if (window.DRQside && window.DRQside.cartRefresh) window.DRQside.cartRefresh(); }
      var sid = /[?&]session_id=([^&]+)/.exec(location.search), num = document.getElementById('st-orderno');
      if (sid && num && gbBack !== '1') fetch(API + '/order?session_id=' + sid[1], { cache: 'no-store' }).then(function (r) { return r.json(); })
        .then(function (o) { if (o && o.number) { num.textContent = 'Order number: ' + o.number; num.hidden = false; } }).catch(function () {});
    }
    return;
  }
  root.hidden = false;
  var akey = ls('storeAdminKey') || '', view = root.getAttribute('data-view') || 'grid';
  var q = akey ? 'key=' + encodeURIComponent(akey) : '';

  /* -- little helpers -- */
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function money(c) { return '$' + (c / 100).toFixed(2); }
  function cart() { try { var c = JSON.parse(ls('drqCart') || '[]'); return Array.isArray(c) ? c.filter(function (x) { return x && x.slug && x.qty > 0; }) : []; } catch (e) { return []; } }
  function saveCart(c) { ls('drqCart', JSON.stringify(c)); if (window.DRQside && window.DRQside.cartRefresh) window.DRQside.cartRefresh(); }
  function get(path) { return fetch(API + path, { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : r.json().then(function (j) { throw j; }); }); }
  function sorry(msg) { root.innerHTML = ''; var b = el('article', 'entry'); b.appendChild(el('p', 'st-note', msg)); root.appendChild(b); }

  var sub = document.querySelector('.index-head span');
  if (sub) sub.textContent = 'Official goods';

  /* -- the products: two a row, each with its main photo, name, price, and Sold out if it is -- */
  if (view === 'grid') {
    root.innerHTML = '';
    // the optional banner (a picture and a line, set on the Products admin page; nothing while both are empty)
    var bannerBox = el('article', 'entry st-banner'); bannerBox.hidden = true; root.appendChild(bannerBox);
    var grid = el('div', 'st-grid'); root.appendChild(grid);
    get('/products' + (q ? '?' + q : '')).then(function (o) {
      var bn = (o && o.banner) || {};
      if (bn.image || bn.text) {
        if (bn.image) { var bi = el('img', 'st-bimg'); bi.src = bn.image; bi.alt = bn.text || ''; bannerBox.appendChild(bi); }
        if (bn.text) bannerBox.appendChild(el('p', 'st-btext', bn.text));
        bannerBox.hidden = false;
      }
      var list = (o && o.products) || [];
      if (!list.length) { grid.appendChild(el('p', 'st-note', 'The shelves are being stocked. Come back soon.')); return; }
      list.forEach(function (p) {
        var a = el('a', 'entry st-card'); a.href = 'product.html?p=' + encodeURIComponent(p.slug);
        var ph = el('div', 'st-ph'); if (p.photos[0]) { var im = el('img'); im.src = p.photos[0].thumb; im.alt = p.name; im.loading = 'lazy'; ph.appendChild(im); } a.appendChild(ph);
        a.appendChild(el('span', 'st-name', p.name));
        var line = el('span', 'st-price'); line.appendChild(el('span', '', fromPrice(p)));
        var tags = el('span', 'st-tags');
        if (p.unavailable) tags.appendChild(el('span', 'st-sold', 'Unavailable'));   // (2026-12-25: a status of its own, set in the product's editor)
        else if (p.soldOut) tags.appendChild(el('span', 'st-sold', 'Sold out'));
        if (p.groupBuy && !p.unavailable) tags.appendChild(el('span', 'st-gbtag', p.groupBuy.state === 'open' ? 'Group buy' : p.groupBuy.state === 'full' ? 'Group buy · Full' : 'Group buy · Ended'));
        if (p.status === 'draft') tags.appendChild(el('span', 'st-draft', 'DRAFT'));
        line.appendChild(tags); a.appendChild(line);
        grid.appendChild(a);
      });
      fitAll();
    }).catch(function () { grid.appendChild(el('p', 'st-note', 'The store couldn’t be reached. Please try again.')); });
  }
  // (the user, 2026-12-23) titles stay on one line: one too long for its card (or the product page) is shrunk just enough
  // to fit; shorter ones keep the normal size. Again once the fonts load and when the window changes size.
  function fitText(t) {
    t.style.fontSize = '';
    var size = parseFloat(getComputedStyle(t).fontSize), room = t.clientWidth;
    for (var i = 0; i < 40 && room && t.scrollWidth > room; i++) { size = Math.min(size - 0.25, Math.floor(size * room / t.scrollWidth * 4) / 4); t.style.fontSize = size + 'px'; }
  }
  function fitAll() { [].forEach.call(document.querySelectorAll('.st-name, .st-title'), fitText); }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitAll);
  on(window, 'resize', fitAll);
  // a group buy's end date as "March 1"
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function gbDay(d) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || ''); return m ? MONTHS[+m[2] - 1] + ' ' + (+m[3]) : ''; }
  // the cart's no-mixing rule (the user, 2026-12-22): a cart holds normal items or one group buy, never both
  function mixMsg() { return 'Group buys can’t share a cart with other items. Finish or clear your cart first.'; }   // (the user's wording, 2026-12-22, both ways round)
  // "from $40.00" when its options differ in price
  function fromPrice(p) {
    var ps = p.options.length ? p.options.map(function (o) { return o.price; }) : [p.price], lo = Math.min.apply(null, ps), hi = Math.max.apply(null, ps);
    return (lo !== hi ? 'from ' : '') + money(lo);
  }

  /* -- one product: photos to flip through, name, price, description, option, quantity, Add to cart -- */
  if (view === 'product') {
    var slug = (/[?&]p=([^&#]+)/.exec(location.search) || [])[1];
    if (!slug) { sorry('That product isn’t here. Back to the Store.'); return; }
    root.innerHTML = '';
    get('/product?slug=' + slug + (q ? '&' + q : '')).then(function (o) { drawProduct(o.product); })
      .catch(function () { sorry('That product isn’t in the store (or not yet).'); });
  }
  function drawProduct(p) {
    document.title = p.name + ' · Store';
    var box = el('article', 'entry st-prod');
    if (p.status === 'draft') box.appendChild(el('p', 'st-draftnote', 'DRAFT: only you can see this (a preview).'));
    // the photos: a square frame; the thumbnails in a strip down its side (the two together no wider than the column),
    // the strip scrolling with a fade at its foot when there are more than fit; a thumbnail picks a photo. A click on
    // the big one opens it full screen (the user, 2026-12-23: as ZIP's full screen, the photo alone on the blue; a
    // click or Escape closes it). With colours, the photos shown are the chosen colour's, then those for every colour
    var gallery = el('div', 'st-gallery'), strip = el('div', 'st-strip'), viewer = el('div', 'st-view'), big = el('img', 'st-big'), at = 0, pics = p.photos.slice();
    big.alt = p.name; viewer.appendChild(big);
    function show(i) {
      if (!pics.length) return;
      at = (i + pics.length) % pics.length; big.src = pics[at].full;
      [].forEach.call(strip.children, function (t, j) { t.classList.toggle('on', j === at); });
    }
    var wrap = el('div', 'st-stripwrap'); wrap.appendChild(strip); gallery.appendChild(wrap);   // (the strip as tall as the photo, whatever it holds)
    var fade = function () { wrap.classList.toggle('st-more-below', strip.scrollHeight - strip.clientHeight - strip.scrollTop > 2); };
    strip.addEventListener('scroll', fade); on(window, 'resize', fade);
    function buildStrip() {
      strip.innerHTML = '';
      pics.forEach(function (ph, i) { var t = el('button', 'st-thumb'); t.type = 'button'; var im = el('img'); im.src = ph.thumb; im.alt = 'Photo ' + (i + 1); t.appendChild(im); t.onclick = function () { show(i); }; strip.appendChild(t); });
      wrap.hidden = pics.length < 2; strip.scrollTop = 0; setTimeout(fade, 0); setTimeout(fade, 400);
    }
    buildStrip();
    big.classList.add('st-zoom'); big.title = 'Full screen';
    // (the user, 2026-12-23) in full screen the left and right arrow keys go through all of the product's photos, round
    // the ends, starting from the one shown
    var full = null, fi = null, fat = 0;
    function fullShow(i) { var all = p.photos; if (!all.length || !fi) return; fat = (i + all.length) % all.length; fi.src = all[fat].full; }
    function fullOpen(on) {
      if (on && !full) {
        full = el('div', 'st-full'); fi = el('img'); fi.alt = p.name; full.appendChild(fi);
        var cur = pics[at] ? p.photos.map(function (x) { return x.id; }).indexOf(pics[at].id) : 0; fullShow(cur < 0 ? 0 : cur);
        full.onclick = function () { fullOpen(false); };
        swipe(full, function (d) { fullShow(fat + d); });
        document.body.appendChild(full); document.documentElement.classList.add('st-full-open');
      } else if (!on && full) { full.parentNode.removeChild(full); full = null; fi = null; document.documentElement.classList.remove('st-full-open'); }
    }
    big.onclick = function () { if (pics.length) fullOpen(true); };
    on(document, 'keydown', function (e) {
      if (!full) return;
      if (e.key === 'Escape') { fullOpen(false); e.preventDefault(); }
      else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { fullShow(fat + (e.key === 'ArrowRight' ? 1 : -1)); e.preventDefault(); }
    });
    // touch: swipe sideways through the photos, in the page and full screen (a tap still opens and closes it)
    function swipe(node, go) {
      var x0 = null, y0 = 0, moved = false;
      node.addEventListener('touchstart', function (e) { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; moved = false; }, { passive: true });
      node.addEventListener('touchend', function (e) {
        if (x0 === null || (window.visualViewport && visualViewport.scale > 1.05)) return;
        var t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0; x0 = null;
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) { moved = true; go(dx < 0 ? 1 : -1); setTimeout(function () { moved = false; }, 150); }
      }, { passive: true });
      node.addEventListener('click', function (e) { if (moved) { e.stopPropagation(); e.preventDefault(); } }, true);
    }
    swipe(viewer, function (d) { if (pics.length > 1) show(at + d); });
    gallery.appendChild(viewer);
    if (p.photos.length) box.appendChild(gallery);
    box.appendChild(el('h3', 'st-title', p.name)); fitAll();
    var price = el('p', 'st-pprice'); box.appendChild(price);
    var gb = p.groupBuy;
    if (gb) {
      // the group buy (the user, 2026-12-22): "32 of 50 joined · ends March 1", the maximum if there is one, and a bar
      var gbBox = el('div', 'st-gb'), bar = el('div', 'st-gbbar'), fill = el('div', 'st-gbfill');
      fill.style.width = Math.min(100, gb.goal ? gb.joined / gb.goal * 100 : 0) + '%'; bar.appendChild(fill);
      if (gb.joined >= gb.goal) bar.classList.add('st-gbmet');
      gbBox.appendChild(bar);
      gbBox.appendChild(el('p', 'st-gbtext', gb.joined + ' of ' + gb.goal + ' joined · ' + (gb.state === 'ended' ? 'ended ' : 'ends ') + gbDay(gb.end) + (gb.max ? ' · max ' + gb.max : '') + (gb.state === 'full' ? ' · Full' : '') + (gb.result === 'missed' ? ' · goal not met' : gb.result === 'charged' ? ' · goal met' : '')));
      gbBox.appendChild(el('p', 'st-gbnote', 'Group buy: your card is saved when you join, and only charged if the goal is met.'));
      box.appendChild(gbBox);
    }
    var desc = el('div', 'st-desc');
    String(p.description || '').split(/\n\s*\n/).forEach(function (para) { if (para.trim()) { var pe = el('p'); para.split('\n').forEach(function (ln, i) { if (i) pe.appendChild(el('br')); pe.appendChild(document.createTextNode(ln)); }); desc.appendChild(pe); } });
    box.appendChild(desc);
    if (p.specs && p.specs.length) {
      var specs = el('dl', 'st-specs');
      p.specs.forEach(function (x) { var d = el('div'); d.appendChild(el('dt', '', x[0] ? x[0] + ':' : '')); d.appendChild(el('dd', '', (x[1] || '') + '//')); specs.appendChild(d); });
      box.appendChild(specs);
    }
    // the option picker (a few short choices: a row of small buttons, sold-out ones greyed and not clickable; many:
    // a dropdown), the quantity (− n +, from 1 up to what's left), Add to cart
    var form = el('div', 'st-buy'), sel = null, chosen = null, n = 1;
    // (2026-12-23) colours, each with its own sizes: a colour row and a size row; a size the colour doesn't come in (or
    // that's sold out in it) greyed. The colour starts on the first one not sold out; the size is left for the buyer
    var two = !!(p.colours && p.colours.length), colour = null, size = null, label2 = p.option2Label || 'Size';
    function ofColour(c) { return p.options.filter(function (op) { return op.colour === c; }); }
    function colourOut(c) { return ofColour(c).every(function (op) { return op.soldOut; }); }
    function sizeOk(c, s) { return ofColour(c).some(function (op) { return op.size === s && !op.soldOut; }); }
    function colourPics(c) { var own = p.photos.filter(function (ph) { return ph.colour === c; }), all = p.photos.filter(function (ph) { return !ph.colour; }); return own.length || all.length ? own.concat(all) : p.photos.slice(); }
    // a row of small buttons (few short ones) or a dropdown
    function chooser(label, items, pick) {
      var lab = el('div', 'st-field st-optrow'); lab.appendChild(el('span', '', label + ': '));
      var chips = items.length <= 8 && items.every(function (it) { return it.text.length <= 16; }), box, api = {};
      if (chips) {
        box = el('div', 'st-chips');
        items.forEach(function (it) { var b = el('button', 'st-chip', it.text); b.type = 'button'; b.onclick = function () { pick(it.key); }; it.b = b; box.appendChild(b); });
        api.set = function (key, ok) { items.forEach(function (it) { it.b.classList.toggle('on', it.key === key); it.b.disabled = !ok(it.key); it.b.title = ok(it.key) ? '' : 'Sold out'; }); };
      } else {
        box = el('select', 'st-in'); var none = el('option', '', '(choose)'); none.value = ''; none.disabled = true; box.appendChild(none);
        items.forEach(function (it, i) { var oe = el('option', '', it.text); oe.value = String(i); it.o = oe; box.appendChild(oe); });
        box.onchange = function () { var it = items[+box.value]; if (it) pick(it.key); };
        api.set = function (key, ok) { box.value = ''; items.forEach(function (it, i) { it.o.disabled = !ok(it.key); it.o.textContent = it.text + (ok(it.key) ? '' : ' (sold out)'); if (it.key === key) box.value = String(i); }); };
      }
      lab.appendChild(box); api.el = lab; return api;
    }
    var cPick = null, sPick = null;
    var few = p.options.length && p.options.length <= 6 && p.options.every(function (op) { return op.name.length <= 14; });
    var firstFree = p.options.filter(function (op) { return !op.soldOut; })[0] || p.options[0] || null;
    if (two) {
      var sizes = []; p.options.forEach(function (op) { if (sizes.indexOf(op.size) < 0) sizes.push(op.size); });
      cPick = chooser(p.optionLabel || 'Colour', p.colours.map(function (c) { return { key: c.id, text: c.name }; }), function (k) {
        colour = k; if (size != null && !p.unavailable && !sizeOk(colour, size)) size = null; n = 1;
        pics = colourPics(colour); buildStrip(); show(0); update();
      });
      sPick = chooser(label2, sizes.map(function (z) { return { key: z, text: z }; }), function (k) { size = k; n = 1; update(); });
      form.appendChild(cPick.el); form.appendChild(sPick.el);
      var c0 = p.colours.filter(function (c) { return !c.soldOut; })[0] || p.colours[0];
      colour = c0.id; pics = colourPics(colour); buildStrip();
      if (sizes.length === 1 && sizeOk(colour, sizes[0])) size = sizes[0];   // (one size only: nothing to choose)
    } else if (p.options.length) {
      var lab = el('div', 'st-field st-optrow'); lab.appendChild(el('span', '', (p.optionLabel || 'Option') + ': '));
      if (few) {
        var row = el('div', 'st-chips');
        p.options.forEach(function (op) {
          var b = el('button', 'st-chip', op.name); b.type = 'button'; b.disabled = !!op.soldOut && !p.unavailable; b.setAttribute('data-id', op.id);
          if (b.disabled) b.title = 'Sold out';
          b.onclick = function () { chosen = op; n = 1; update(); };
          row.appendChild(b);
        });
        lab.appendChild(row);
      } else {
        sel = el('select', 'st-in');
        p.options.forEach(function (op) { var oe = el('option', '', op.name + (op.soldOut && !p.unavailable ? ' (sold out)' : '')); oe.value = op.id; oe.disabled = !!op.soldOut && !p.unavailable; sel.appendChild(oe); });
        sel.onchange = function () { chosen = p.options.filter(function (op) { return String(op.id) === sel.value; })[0]; n = 1; update(); };
        lab.appendChild(sel);
      }
      form.appendChild(lab);
      chosen = firstFree; if (sel && chosen) sel.value = chosen.id;
    }
    var ql = el('div', 'st-field'); ql.appendChild(el('span', '', 'Quantity: '));
    var minus = el('button', 'st-btn st-small', '−'), qn = el('span', 'st-qn', '1'), plus = el('button', 'st-btn st-small', '+');
    minus.type = plus.type = 'button'; minus.setAttribute('aria-label', 'One fewer'); plus.setAttribute('aria-label', 'One more');
    ql.appendChild(minus); ql.appendChild(qn); ql.appendChild(plus); form.appendChild(ql);
    var add = el('button', 'st-btn', 'Add to cart'); add.type = 'button'; form.appendChild(add);
    var said = el('p', 'st-said'); said.setAttribute('role', 'status');
    box.appendChild(form); box.appendChild(said);
    function inCart() { var k = chosen ? chosen.id : 0; return cart().filter(function (x) { return x.slug === p.slug && x.opt === k; }).reduce(function (t, x) { return t + x.qty; }, 0); }
    // how many more can go in the cart: what's left (counted stock) less what's in the cart already; 99 at most
    function most() {
      if (gb) return Math.max(0, gb.perJoin - cart().filter(function (x) { return x.slug === p.slug; }).reduce(function (t, x) { return t + x.qty; }, 0));
      // (the user, 2026-12-23) all but yo-yos: at most p.perCart (15) of each option in the cart; yo-yos only their stock
      var left = chosen ? chosen.left : p.left; return Math.max(0, Math.min(99, left == null ? 99 : left, p.perCart || 99) - inCart());
    }
    function update() {
      if (two) chosen = size == null ? null : ofColour(colour).filter(function (op) { return op.size === size; })[0] || null;
      var need = two && !chosen, out = two ? colourOut(colour) || (chosen && chosen.soldOut) : chosen ? chosen.soldOut : p.soldOut, max = need ? 0 : most();
      n = Math.max(1, Math.min(n, Math.max(1, max)));
      if (need) { var cps = ofColour(colour).map(function (op) { return op.price; }), lo = Math.min.apply(null, cps), hi = Math.max.apply(null, cps); price.textContent = (lo !== hi ? 'from ' : '') + money(lo); }
      else price.textContent = money(chosen ? chosen.price : p.price);
      if (p.unavailable) out = true;   // (its colours and options can still be looked at: only buying is off)
      if (out) price.appendChild(el('span', 'st-psold', p.unavailable ? 'Unavailable' : 'Sold out'));
      [].forEach.call(form.querySelectorAll('.st-chip'), function (b) { b.classList.toggle('on', !!chosen && b.getAttribute('data-id') === String(chosen.id)); });
      qn.textContent = String(n); minus.disabled = n <= 1 || out; plus.disabled = n >= max || out;
      add.disabled = !!out || max < 1; add.textContent = p.unavailable ? 'Unavailable' : out ? 'Sold out' : max < 1 ? (p.perCart && inCart() >= p.perCart ? p.perCart + ' in your cart (the most)' : 'All in your cart') : 'Add to cart';
      if (gb && !p.unavailable) {
        var shut = gb.state !== 'open';
        minus.disabled = minus.disabled || shut; plus.disabled = plus.disabled || shut;
        add.disabled = shut || max < 1;
        add.textContent = gb.state === 'full' ? 'Full' : gb.state === 'ended' ? 'Ended' : max < 1 ? gb.perJoin + ' in your cart (the most)' : 'Add to group buy';
      }
      if (two) {
        cPick.set(colour, function (c) { return p.unavailable || !colourOut(c); });
        sPick.set(size, function (z) { return sizeOk(colour, z) || (p.unavailable && ofColour(colour).some(function (op) { return op.size === z; })); });
        if (need && !out) { add.disabled = true; add.textContent = 'Choose a ' + label2.toLowerCase(); minus.disabled = plus.disabled = true; }
        return;
      }
      if (chosen && chosen.photo) { var i = p.photos.map(function (x) { return x.id; }).indexOf(chosen.photo.id); if (i >= 0) show(i); }
    }
    minus.onclick = function () { n--; update(); };
    plus.onclick = function () { n++; update(); };
    add.onclick = function () {
      var k = chosen ? chosen.id : 0, m = Math.min(n, most()), c = cart(), S0 = window.DRQside;
      if (m < 1) return;
      // no mixing: a group buy alone in the cart, or only normal items
      var clash = gb ? c.some(function (x) { return x.slug !== p.slug || !x.gb; }) : c.some(function (x) { return x.gb; });
      if (clash) {
        said.textContent = S0 && S0.cartBump ? 'See your cart.' : 'See the Cart box.';
        if (S0 && S0.cartMsg) { S0.cartMsg(mixMsg(!!gb)); if (S0.cartOpen) S0.cartOpen(true); }
        return;
      }
      if (S0 && S0.cartMsg) S0.cartMsg('');
      var have = c.filter(function (x) { return x.slug === p.slug && x.opt === k; })[0];
      if (have) have.qty = Math.min(99, have.qty + m); else c.push(gb ? { slug: p.slug, opt: k, qty: m, gb: 1 } : { slug: p.slug, opt: k, qty: m });
      saveCart(c); n = 1; update();
      said.textContent = gb ? 'Added to your cart. Join the group buy from the cart.' : 'Added to your cart.';
      var S = window.DRQside;   // (the Cart box, in the side column: opened, the item just added lit up a moment)
      if (S && S.cartBump) {   // (a touch screen: the page stays, the cart icon's number jumps, and a link to the cart)
        S.cartBump(); said.textContent += ' ';
        var vc = el('button', 'st-viewcart', 'View cart'); vc.type = 'button'; vc.onclick = function () { S.cartOpen(true); }; said.appendChild(vc);
      } else if (S && S.cartOpen) { S.cartOpen(true); if (S.cartFlash) S.cartFlash(p.slug, k); }
    };
    show(0); update();
    // the links under it: the previous product on the left, the next on the right (both round the ends). Visitors are
    // only ever sent Live products; previewing with the admin key (akey) the list has the drafts too, and they count
    var back = el('p', 'st-back');
    get('/products' + (q ? '?' + q : '')).then(function (o) {
      var list = (o && o.products) || [], n = list.length, i = list.map(function (x) { return x.slug; }).indexOf(p.slug);
      function live(x) { return x.slug !== p.slug && (akey || x.status !== 'draft'); }
      function step(d) { for (var k = 1; k <= n; k++) { var x = list[(((i < 0 ? (d > 0 ? -1 : n) : i) + d * k) % n + n) % n]; if (live(x)) return x; } return null; }
      var pv = step(-1), nx = step(1);
      function link(x, cls, text) { var a = el('a', cls, text); a.href = 'product.html?p=' + encodeURIComponent(x.slug); return a; }
      back.appendChild(pv ? link(pv, 'st-prev', '←\u00a0' + pv.name) : el('span'));
      if (nx) back.appendChild(link(nx, 'st-next', nx.name + '\u00a0→'));
    }).catch(function () {});
    root.appendChild(box); root.appendChild(back);
  }

})();
