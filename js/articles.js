/* The Articles page: the approved articles, from the site's Cloudflare Worker (zip-leaderboard/worker.js,
   GET /articles), each in its own box, newest first, with an index of their titles. Everything people wrote is
   shown as plain text, never as HTML. */
(function () {
  'use strict';
  var API = 'https://zip-leaderboard.tyler-vno.workers.dev/articles';
  var index = document.getElementById('articles-index'), list = document.getElementById('articles');
  if (!index || !list) return;

  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function niceDay(d) {
    var p = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || '');
    return p ? MONTHS[+p[2] - 1] + ' ' + (+p[3]) + ', ' + p[1] : '';
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  function show(articles) {
    var showing = document.querySelector('.index-head span');
    if (showing) showing.textContent = 'Showing ' + articles.length + (articles.length === 1 ? ' item' : ' items');
    if (!articles.length) return;   // the index box keeps "There are currently no articles....."
    index.innerHTML = '';
    var ol = el('ol', 'art-index');
    articles.forEach(function (a) {
      var li = el('li'), link = el('a', null, a.title);
      link.href = '#article-' + a.id; li.appendChild(link); ol.appendChild(li);

      var box = el('article', 'entry art'), top = el('div', 'top');
      box.id = 'article-' + a.id;
      top.appendChild(el('span', 't', a.title)); box.appendChild(top);
      box.appendChild(el('p', 'art-by', 'by ' + a.author + (a.day ? ', ' + niceDay(a.day) : '')));
      String(a.body).split(/\n\s*\n/).forEach(function (para) { if (para.trim()) box.appendChild(el('p', 'art-p', para.trim())); });
      (a.images || []).forEach(function (id) {
        var im = el('img', 'art-img'); im.src = API + '/image/' + id; im.alt = ''; im.loading = 'lazy'; box.appendChild(im);
      });
      if (a.youtube && /^[A-Za-z0-9_-]{11}$/.test(a.youtube)) {
        var v = el('div', 'art-video'), f = document.createElement('iframe');
        f.src = 'https://www.youtube-nocookie.com/embed/' + a.youtube; f.title = a.title; f.loading = 'lazy'; f.referrerPolicy = 'strict-origin-when-cross-origin';
        f.allow = 'accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen'; f.allowFullscreen = true;
        v.appendChild(f); box.appendChild(v);
      }
      list.appendChild(box);
    });
    index.appendChild(ol);
  }

  fetch(API).then(function (r) { return r.json(); })
    .then(function (j) { show((j && j.articles) || []); })
    .catch(function () {});   // offline or the server is down: the page keeps "There are currently no articles....."
})();
