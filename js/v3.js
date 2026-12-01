/* Lines that should run exactly the width of their box (the copyright line, YQ-YQs' specs): the font is sized so
   the one line fills the width, and resized whenever the window changes. */
(function () {
  'use strict';
  function fit() {
    var els = document.querySelectorAll('footer, .fitline');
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
  fit();
  window.addEventListener('resize', fit);
  window.addEventListener('load', fit);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
})();
