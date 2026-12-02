/* How an article's box is drawn, shared by the Articles page (js/articles.js) and the Submit page's preview
   (js/submit.js), so the preview is exactly what will go up. Writers place their pictures and video in the text
   with [IMAGE 1] ... [IMAGE 4] and [VIDEO]; any not placed go after the text. Everything people wrote is shown as
   plain text, never as HTML. */
(function () {
  'use strict';
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function niceDay(d) {
    var p = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || '');
    return p ? MONTHS[+p[2] - 1] + ' ' + (+p[3]) + ', ' + p[1] : '';
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function video(id, title) {
    var v = el('div', 'art-video'), f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + id; f.title = title || 'Video'; f.loading = 'lazy';
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    f.allow = 'accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen'; f.allowFullscreen = true;
    v.appendChild(f); return v;
  }
  var MARK = /\[\s*(IMAGE\s*([1-4])|VIDEO)\s*\]/gi;

  // a = { id?, title, author, day?, body, youtube?, images: [src, ...] }
  function render(a) {
    var box = el('article', 'entry art'), top = el('div', 'top'), used = {}, vidUsed = false;
    var images = a.images || [], yt = a.youtube && /^[A-Za-z0-9_-]{11}$/.test(a.youtube) ? a.youtube : null;
    if (a.id != null) box.id = 'article-' + a.id;
    top.appendChild(el('span', 't', a.title)); box.appendChild(top);
    box.appendChild(el('p', 'art-by', 'by ' + a.author + (a.day ? ', ' + niceDay(a.day) : '')));
    function text(chunk) {
      chunk.split(/\n\s*\n/).forEach(function (para) {
        para = para.replace(/^\s*\n|\n\s*$/g, '');
        if (para.trim()) box.appendChild(el('p', 'art-p', para.trim()));
      });
    }
    function image(n) {
      if (used[n] || !images[n - 1]) return;
      used[n] = true;
      var im = el('img', 'art-img'); im.src = images[n - 1]; im.alt = 'Picture ' + n; im.loading = 'lazy'; box.appendChild(im);
    }
    var body = String(a.body || ''), last = 0, m;
    MARK.lastIndex = 0;
    while ((m = MARK.exec(body))) {
      text(body.slice(last, m.index)); last = MARK.lastIndex;
      if (m[2]) image(+m[2]);
      else if (yt && !vidUsed) { vidUsed = true; box.appendChild(video(yt, a.title)); }
    }
    text(body.slice(last));
    for (var n = 1; n <= images.length; n++) image(n);          // pictures not placed in the text
    if (yt && !vidUsed) box.appendChild(video(yt, a.title));   // the video, if not placed
    return box;
  }
  window.DRQArticle = { render: render, niceDay: niceDay };
})();
