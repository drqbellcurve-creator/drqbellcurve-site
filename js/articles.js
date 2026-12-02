/* The Articles page: the approved articles, from the site's Cloudflare Worker (zip-leaderboard/worker.js,
   GET /articles). The Index box lists their titles, newest first; one article at a time is shown in the box below
   (drawn by js/article-render.js), and choosing a title switches to it. #article-<id> in the address opens that one. */
(function () {
  'use strict';
  var API = 'https://zip-leaderboard.tyler-vno.workers.dev/articles';
  var index = document.getElementById('articles-index'), list = document.getElementById('articles');
  if (!index || !list || !window.DRQArticle) return;

  function show(articles) {
    var showing = document.querySelector('.index-head span');
    if (showing) showing.textContent = 'Showing ' + articles.length + (articles.length === 1 ? ' item' : ' items');
    if (!articles.length) return;   // the index box keeps "There are currently no articles....."
    index.innerHTML = '';
    var ol = document.createElement('ol'), items = [];
    ol.className = 'art-index';
    function open(i, scroll) {
      var a = articles[i];
      items.forEach(function (li, j) { li.classList.toggle('now', j === i); });
      list.innerHTML = '';
      list.appendChild(window.DRQArticle.render({
        id: a.id, title: a.title, author: a.author, day: a.day, body: a.body, youtube: a.youtube,
        images: (a.images || []).map(function (id) { return API + '/image/' + id; })
      }));
      // the page stays where it is when the new article's title can be seen in the window; when it can't (a long
      // index, or zoomed in), the article is brought up to the top of the window
      if (scroll) {
        var title = list.querySelector('.top') || list, r = title.getBoundingClientRect();
        if (r.top < 0 || r.bottom > window.innerHeight) list.scrollIntoView({ block: 'start' });
      }
    }
    articles.forEach(function (a, i) {
      var li = document.createElement('li'), link = document.createElement('a');
      link.textContent = a.title; link.href = '#article-' + a.id;
      link.addEventListener('click', function (e) {
        e.preventDefault(); open(i, true);
        try { history.replaceState(null, '', '#article-' + a.id); } catch (err) {}
      });
      li.appendChild(link); ol.appendChild(li); items.push(li);
    });
    index.appendChild(ol);
    var want = /^#article-(\d+)$/.exec(location.hash), start = 0;
    if (want) articles.forEach(function (a, i) { if (String(a.id) === want[1]) start = i; });
    open(start, !!want);
  }

  fetch(API).then(function (r) { return r.json(); })
    .then(function (j) { show((j && j.articles) || []); })
    .catch(function () {});   // offline or the server is down: the page keeps "There are currently no articles....."
})();
