/* Lines that should run exactly the width of their box (the copyright line, YQ-YQs' specs): the font is sized so
   the one line fills the width, and resized whenever the window changes. */
(function () {
  'use strict';
  // run again after a page swap (js/nav.js): just fit the new page's lines (the listeners are already in place)
  if (window.DRQv3) { window.DRQv3(); return; }
  // a phone: a narrow touch screen (a computer's narrow or zoomed window keeps the desktop layout; as in css/v3.css)
  function phone() { return window.innerWidth <= 760 && !(window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches); }
  function fit() {
    // on phones the copyright line wraps to two readable lines instead (css), so only the other lines are fitted
    var els = document.querySelectorAll(phone() ? '.fitline' : 'footer, .fitline');
    for (var i = 0; i < els.length; i++) {
      var el = els[i], w = el.clientWidth;
      if (!w) continue;
      var lo = 6, hi = 40;
      for (var k = 0; k < 18; k++) {
        var mid = (lo + hi) / 2;
        el.style.fontSize = mid + 'px';
        if (el.scrollWidth <= w) lo = mid; else hi = mid;
      }
      el.style.fontSize = Math.floor(lo * 10) / 10 + 'px';
    }
  }
  // phones: the copyright as two even lines ("...YQ-YQ" / "R&D Laboratory..."), its font sized so the lines fill
  // the width with ordinary word spacing
  function fitFoot() {
    var f = document.querySelector('footer');
    if (!f) return;
    var holder = f.querySelector('a') || f;   // the line is a link (the copyleft notice): split inside it, keeping the link
    if (!f.dataset.full) f.dataset.full = holder.innerHTML;
    if (!phone()) { if (f.dataset.split) { holder.innerHTML = f.dataset.full; delete f.dataset.split; } return; }
    if (!f.dataset.split) {
      var t = holder.textContent.replace(/\s+/g, ' ').trim(), words = t.split(' '), best = 1, diff = 1e9;
      for (var i = 1; i < words.length; i++) { var d = Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length); if (d < diff) { diff = d; best = i; } }
      holder.innerHTML = '';
      [words.slice(0, best).join(' '), words.slice(best).join(' ')].forEach(function (s) { var sp = document.createElement('span'); sp.className = 'fl'; sp.textContent = s; holder.appendChild(sp); });
      f.dataset.split = '1';
    }
    var lines = f.querySelectorAll('.fl'), w = f.clientWidth, lo = 6, hi = 40;
    for (var k = 0; k < 18; k++) {
      var mid = (lo + hi) / 2, ok = true;
      f.style.setProperty('font-size', mid + 'px', 'important');
      for (var j = 0; j < lines.length; j++) if (lines[j].scrollWidth > w) ok = false;
      if (ok) lo = mid; else hi = mid;
    }
    f.style.setProperty('font-size', Math.floor(lo * 10) / 10 + 'px', 'important');
  }
  // YQ-YQs specs: three to a line; one font size for both lines, as large as lets the longer line fill the box
  function fitSpecs() {
    [].forEach.call(document.querySelectorAll('.specfit'), function (box) {
      // phones: three to a line, the last two on their own line at the left (the user, 2026-12-26); computers: four
      var per = matchMedia('(max-width: 760px) and (pointer: coarse), (max-width: 760px) and (hover: none)').matches ? 3 : 4;
      var bits = [].slice.call(box.querySelectorAll('.ln span')), row;
      if (box.querySelector('.ln').children.length !== per) {
        box.textContent = '';
        bits.forEach(function (b, i) {
          if (i % per === 0) { row = document.createElement('p'); row.className = 'ln'; box.appendChild(row); }
          row.appendChild(b);
        });
        if (bits.length % per) row.className = 'ln short';
      }
      var lines = box.querySelectorAll('.ln'), w = box.clientWidth, lo = 6, hi = 40;
      if (!w) return;
      for (var k = 0; k < 18; k++) {
        var mid = (lo + hi) / 2, ok = true;
        box.style.fontSize = mid + 'px';
        for (var j = 0; j < lines.length; j++) if (lines[j].scrollWidth > w) ok = false;
        if (ok) lo = mid; else hi = mid;
      }
      box.style.fontSize = Math.floor(lo * 10) / 10 + 'px';   // the longer line fills the width; the gaps stay small
    });
  }
  fit(); fitFoot(); fitSpecs();
  window.addEventListener('resize', fitSpecs);
  window.addEventListener('load', fitSpecs);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitSpecs);
  window.addEventListener('resize', fitFoot);
  window.addEventListener('load', fitFoot);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitFoot);
  window.addEventListener('resize', fit);
  window.addEventListener('load', fit);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);

  /* Boxes marked .pixtext (the Library's Nietzsche quote) show their writing in chunky pixels, like the ZIP game:
     every word is painted at its place into a low-resolution image, which is blown up over the box without
     smoothing. The real text stays underneath and only turns see-through once the drawing has worked. */
  var BLOCK = 2 / 1.2 / 1.75;   // one pixel of the drawing, in page pixels: 75% finer than the game's
  function pixelate(box) {
    try {
      var cv = box.querySelector(':scope > canvas.pixlayer');
      if (!cv) { cv = document.createElement('canvas'); cv.className = 'pixlayer'; cv.setAttribute('aria-hidden', 'true'); box.appendChild(cv); }
      box.classList.remove('pixdrawn');
      var br = box.getBoundingClientRect(), W = Math.ceil(br.width), H = Math.ceil(br.height), dpr = window.devicePixelRatio || 1;
      if (!W || !H) return;
      var buf = document.createElement('canvas'); buf.width = Math.ceil(W / BLOCK); buf.height = Math.ceil(H / BLOCK);
      var g = buf.getContext('2d'); g.setTransform(1 / BLOCK, 0, 0, 1 / BLOCK, 0, 0); g.textBaseline = 'alphabetic';
      var walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT, null, false), node, range = document.createRange();
      while ((node = walker.nextNode())) {
        if (node.parentNode === cv) continue;
        var cs = getComputedStyle(node.parentNode), m, re = /\S+/g;
        g.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily; g.fillStyle = cs.color;
        while ((m = re.exec(node.nodeValue))) {
          range.setStart(node, m.index); range.setEnd(node, m.index + m[0].length);
          var rects = range.getClientRects(), r = rects[0]; if (!r || !r.width) continue;
          var mt = g.measureText(m[0]), asc = mt.fontBoundingBoxAscent, desc = mt.fontBoundingBoxDescent;
          var base = function (rr) { return (asc ? rr.top + (rr.height - asc - desc) / 2 + asc : rr.top + rr.height * 0.78) - br.top; };
          if (rects.length === 1) { g.fillText(m[0], r.left - br.left, base(r)); continue; }
          // a word broken across lines: each letter where it really sits
          for (var k = 0; k < m[0].length; k++) {
            range.setStart(node, m.index + k); range.setEnd(node, m.index + k + 1);
            var cr = range.getClientRects()[0]; if (cr && cr.width) g.fillText(m[0].charAt(k), cr.left - br.left, base(cr));
          }
        }
      }
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      var o = cv.getContext('2d'); o.imageSmoothingEnabled = false;
      o.drawImage(buf, 0, 0, buf.width, buf.height, 0, 0, buf.width * BLOCK * dpr, buf.height * BLOCK * dpr);
      box.classList.add('pixdrawn');
    } catch (e) { box.classList.remove('pixdrawn'); }
  }
  function pixAll() { [].forEach.call(document.querySelectorAll('.pixtext'), pixelate); }
  var pending = false;
  function later() { if (!pending) { pending = true; window.requestAnimationFrame(function () { pending = false; pixAll(); }); } }
  later();
  window.addEventListener('resize', later);
  window.addEventListener('load', later);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(later);
  // (the new page's pictures may still be coming in: fit again once they have)
  window.DRQv3 = function () {
    fit(); fitFoot(); fitSpecs(); later();
    [].forEach.call(document.images, function (im) { if (!im.complete) im.addEventListener('load', function () { fitSpecs(); later(); }, { once: true }); });
  };
})();
