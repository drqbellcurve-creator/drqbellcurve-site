/* The store (SHOP.html: the products; product.html?p=<link name>: one product; cart.html: the cart). Phase 1: no
   payments yet. Owner-only for now (the arcade's dev gate): everyone else still sees the offline note and the mailing
   list. Products, prices and stock come from the store's server (drq-store); the cart is kept in this browser
   (localStorage drqCart: [{ slug, opt, qty }]). A Preview link from the Products admin page carries the admin key in
   the address's # part (never sent anywhere but the store server): it's kept in this browser so drafts show too.
   Safe to run again after js/nav.js swaps the Store page in (it only fills in the page it finds). */
(function () {
  'use strict';
  var API = window.DRQ_STORE || 'https://drq-store.tyler-vno.workers.dev';
  var root = document.getElementById('store');
  if (!root) return;
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} return null; }
  var m = /[#&]storekey=([^&]+)/.exec(location.hash || '');
  if (m) { ls('storeAdminKey', decodeURIComponent(m[1])); try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} }
  var dev = ls('zipDev') === '1' || location.protocol === 'file:';
  if (!dev) return;   // (everyone else: the offline note and the mailing list, as the page has them)
  [].forEach.call(document.querySelectorAll('.store-public'), function (el) { el.hidden = true; });
  root.hidden = false;
  var akey = ls('storeAdminKey') || '', view = root.getAttribute('data-view') || 'grid';
  var q = akey ? 'key=' + encodeURIComponent(akey) : '';

  /* -- little helpers -- */
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function money(c) { return '$' + (c / 100).toFixed(2); }
  function cart() { try { var c = JSON.parse(ls('drqCart') || '[]'); return Array.isArray(c) ? c.filter(function (x) { return x && x.slug && x.qty > 0; }) : []; } catch (e) { return []; } }
  function saveCart(c) { ls('drqCart', JSON.stringify(c)); cartLink(); }
  function count() { return cart().reduce(function (a, x) { return a + x.qty; }, 0); }
  function get(path) { return fetch(API + path, { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : r.json().then(function (j) { throw j; }); }); }
  function sorry(msg) { root.innerHTML = ''; var b = el('article', 'entry'); b.appendChild(el('p', 'st-note', msg)); root.appendChild(b); }

  // the page header: the cart link with its count (on every store page)
  function cartLink() {
    var head = document.querySelector('.index-head > div'); if (!head) return;
    var a = head.querySelector('.st-cartlink');
    if (!a) { a = el('a', 'st-cartlink'); a.href = 'cart.html'; head.appendChild(a); }
    var n = count(); a.textContent = 'Cart (' + n + ')';
  }
  cartLink();
  var sub = document.querySelector('.index-head span');
  if (sub) sub.textContent = view === 'cart' ? 'Your cart' : 'Premium life-enhancing products';

  /* -- the products: two a row, each with its main photo, name, price, and Sold out if it is -- */
  if (view === 'grid') {
    root.innerHTML = '';
    var intro = el('article', 'entry');
    intro.appendChild(el('p', 'st-lede', 'Dear Distinguished Client, the Dr. Q Bellcurve Corporation presents its premium line. Each item is engineered at our Mountain-Top Temple to carry you toward higher velocities and thresholds of power you once regarded as myth.'));
    root.appendChild(intro);
    var grid = el('div', 'st-grid'); root.appendChild(grid);
    get('/products' + (q ? '?' + q : '')).then(function (o) {
      var list = (o && o.products) || [];
      if (!list.length) { grid.appendChild(el('p', 'st-note', 'The shelves are being stocked. Come back soon.')); return; }
      list.forEach(function (p) {
        var a = el('a', 'entry st-card'); a.href = 'product.html?p=' + encodeURIComponent(p.slug);
        var ph = el('div', 'st-ph'); if (p.photos[0]) { var im = el('img'); im.src = p.photos[0].thumb; im.alt = p.name; im.loading = 'lazy'; ph.appendChild(im); } a.appendChild(ph);
        a.appendChild(el('span', 'st-name', p.name));
        var line = el('span', 'st-price', fromPrice(p)); a.appendChild(line);
        if (p.soldOut) a.appendChild(el('span', 'st-sold', 'Sold out'));
        if (p.status && p.status !== 'live') a.appendChild(el('span', 'st-draft', 'DRAFT'));
        grid.appendChild(a);
      });
    }).catch(function () { grid.appendChild(el('p', 'st-note', 'The store couldn’t be reached. Please try again.')); });
  }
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
    if (p.status && p.status !== 'live') box.appendChild(el('p', 'st-draftnote', 'DRAFT: only you can see this (a preview).'));
    // the photos: the big one, ◀ ▶ under it, and the small ones to pick
    var viewer = el('div', 'st-view'), big = el('img', 'st-big'), at = 0;
    big.alt = p.name; viewer.appendChild(big);
    var nav = el('div', 'st-flip'), prev = el('button', 'st-btn st-small', '◀'), next = el('button', 'st-btn st-small', '▶'), thumbs = el('div', 'st-thumbs');
    prev.type = next.type = 'button'; prev.setAttribute('aria-label', 'Previous photo'); next.setAttribute('aria-label', 'Next photo');
    function show(i) {
      if (!p.photos.length) return;
      at = (i + p.photos.length) % p.photos.length; big.src = p.photos[at].full;
      [].forEach.call(thumbs.children, function (t, j) { t.classList.toggle('on', j === at); });
    }
    prev.onclick = function () { show(at - 1); }; next.onclick = function () { show(at + 1); };
    p.photos.forEach(function (ph, i) { var t = el('button', 'st-thumb'); t.type = 'button'; var im = el('img'); im.src = ph.thumb; im.alt = 'Photo ' + (i + 1); t.appendChild(im); t.onclick = function () { show(i); }; thumbs.appendChild(t); });
    if (p.photos.length > 1) { nav.appendChild(prev); nav.appendChild(thumbs); nav.appendChild(next); }
    if (p.photos.length) { box.appendChild(viewer); box.appendChild(nav); }
    box.appendChild(el('h3', 'st-title', p.name));
    var price = el('p', 'st-pprice'); box.appendChild(price);
    var desc = el('div', 'st-desc');
    String(p.description || '').split(/\n\s*\n/).forEach(function (para) { if (para.trim()) { var pe = el('p'); para.split('\n').forEach(function (ln, i) { if (i) pe.appendChild(el('br')); pe.appendChild(document.createTextNode(ln)); }); desc.appendChild(pe); } });
    box.appendChild(desc);
    // the option picker, the quantity, Add to cart
    var form = el('div', 'st-buy'), sel = null;
    if (p.options.length) {
      var lab = el('label', 'st-field'); lab.appendChild(el('span', '', (p.optionLabel || 'Option') + ': '));
      sel = el('select', 'st-in');
      p.options.forEach(function (op) { var oe = el('option', '', op.name + (op.soldOut ? ' (sold out)' : '')); oe.value = op.id; sel.appendChild(oe); });
      var firstFree = p.options.filter(function (op) { return !op.soldOut; })[0]; if (firstFree) sel.value = firstFree.id;
      lab.appendChild(sel); form.appendChild(lab);
    }
    var ql = el('label', 'st-field'); ql.appendChild(el('span', '', 'Quantity: '));
    var qty = el('input', 'st-in st-qty'); qty.type = 'number'; qty.min = 1; qty.max = 99; qty.value = 1; ql.appendChild(qty); form.appendChild(ql);
    var add = el('button', 'st-btn', 'Add to cart'); add.type = 'button'; form.appendChild(add);
    var said = el('p', 'st-said'); said.setAttribute('role', 'status');
    box.appendChild(form); box.appendChild(said);
    function opt() { return sel ? p.options.filter(function (op) { return String(op.id) === sel.value; })[0] : null; }
    function update() {
      var o = opt(), out = o ? o.soldOut : p.soldOut;
      price.textContent = money(o ? o.price : p.price) + (out ? '   ·   Sold out' : '');
      price.classList.toggle('st-out', !!out);
      add.disabled = !!out; add.textContent = out ? 'Sold out' : 'Add to cart';
      if (o && o.photo) { var i = p.photos.map(function (x) { return x.id; }).indexOf(o.photo.id); if (i >= 0) show(i); }
    }
    if (sel) sel.onchange = update;
    add.onclick = function () {
      var n = Math.max(1, Math.min(99, parseInt(qty.value, 10) || 1)), o = opt(), c = cart(), k = o ? o.id : 0;
      var have = c.filter(function (x) { return x.slug === p.slug && x.opt === k; })[0];
      if (have) have.qty = Math.min(99, have.qty + n); else c.push({ slug: p.slug, opt: k, qty: n });
      saveCart(c);
      said.innerHTML = ''; said.appendChild(document.createTextNode('Added to your cart. ')); var a = el('a', '', 'View your cart'); a.href = 'cart.html'; said.appendChild(a);
    };
    show(0); update();
    var back = el('p', 'st-back'); var ba = el('a', '', '← Back to the Store'); ba.href = 'SHOP.html'; back.appendChild(ba);
    root.appendChild(box); root.appendChild(back);
  }

  /* -- the cart: items, options, quantities, remove, subtotal; Checkout to come -- */
  if (view === 'cart') { root.innerHTML = ''; drawCart(); }
  function drawCart() {
    get('/products' + (q ? '?' + q : '')).then(function (o) { cartBox((o && o.products) || []); })
      .catch(function () { sorry('The store couldn’t be reached. Your cart is safe here; please try again.'); });
  }
  function cartBox(products) {
    root.innerHTML = '';
    var box = el('article', 'entry st-cart'); box.appendChild(el('div', 'top')).appendChild(el('span', 't', 'Your cart'));
    var c = cart(), total = 0, rows = el('div', 'st-rows');
    if (!c.length) {
      box.appendChild(el('p', 'st-note', 'Your cart is empty. The premium line awaits you in the Store.'));
      var a = el('a', 'st-btn', 'Visit the Store'); a.href = 'SHOP.html'; box.appendChild(a);
      root.appendChild(box); return;
    }
    c.forEach(function (it, idx) {
      var p = products.filter(function (x) { return x.slug === it.slug; })[0], o = p && it.opt ? p.options.filter(function (x) { return x.id === it.opt; })[0] : null;
      var row = el('div', 'st-row');
      var gone = !p || (it.opt && !o) || (!it.opt && p && p.options.length);
      var ph = el('div', 'st-rph'); var pic = p && ((o && o.photo) || p.photos[0]); if (pic) { var im = el('img'); im.src = pic.thumb; im.alt = ''; ph.appendChild(im); } row.appendChild(ph);
      var info = el('div', 'st-rinfo');
      var nm = el('a', 'st-rname', p ? p.name : it.slug); if (p) nm.href = 'product.html?p=' + encodeURIComponent(p.slug); info.appendChild(nm);
      if (o) info.appendChild(el('span', 'st-ropt', (p.optionLabel || 'Option') + ': ' + o.name));
      var each = gone ? 0 : o ? o.price : p.price, out = !gone && (o ? o.soldOut : p.soldOut);
      if (gone) info.appendChild(el('span', 'st-sold', 'No longer available'));
      else if (out) info.appendChild(el('span', 'st-sold', 'Sold out'));
      else info.appendChild(el('span', 'st-ropt', money(each) + ' each'));
      var qrow = el('div', 'st-rq');
      var minus = el('button', 'st-btn st-small', '−'), plus = el('button', 'st-btn st-small', '+'), n = el('span', 'st-rn', String(it.qty)), rm = el('button', 'st-link', 'Remove');
      minus.type = plus.type = rm.type = 'button'; minus.setAttribute('aria-label', 'One fewer'); plus.setAttribute('aria-label', 'One more');
      minus.onclick = function () { var cc = cart(); if (cc[idx].qty > 1) cc[idx].qty--; else cc.splice(idx, 1); saveCart(cc); cartBox(products); };
      plus.onclick = function () { var cc = cart(); cc[idx].qty = Math.min(99, cc[idx].qty + 1); saveCart(cc); cartBox(products); };
      rm.onclick = function () { var cc = cart(); cc.splice(idx, 1); saveCart(cc); cartBox(products); };
      if (!gone && !out) { qrow.appendChild(minus); qrow.appendChild(n); qrow.appendChild(plus); }
      qrow.appendChild(rm); info.appendChild(qrow); row.appendChild(info);
      var line = gone || out ? 0 : each * it.qty; total += line;
      row.appendChild(el('div', 'st-rtot', gone || out ? '' : money(line)));
      rows.appendChild(row);
    });
    box.appendChild(rows);
    var sum = el('p', 'st-sub'); sum.appendChild(el('span', '', 'Subtotal')); sum.appendChild(el('b', '', money(total) + ' CAD')); box.appendChild(sum);
    box.appendChild(el('p', 'st-note', 'Shipping and any taxes are added at checkout.'));
    var go = el('button', 'st-btn', 'Checkout coming soon'); go.type = 'button'; go.disabled = true; box.appendChild(go);
    root.appendChild(box);
    var back = el('p', 'st-back'); var ba = el('a', '', '← Keep shopping'); ba.href = 'SHOP.html'; back.appendChild(ba); root.appendChild(back);
  }
})();
