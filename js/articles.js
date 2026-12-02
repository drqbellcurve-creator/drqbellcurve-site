/* The Articles page: the approved articles, from the site's Cloudflare Worker (zip-leaderboard/worker.js,
   GET /articles), each in its own box (drawn by js/article-render.js), newest first, with an index of their titles. */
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
    var ol = document.createElement('ol'); ol.className = 'art-index';
    articles.forEach(function (a) {
      var li = document.createElement('li'), link = document.createElement('a');
      link.textContent = a.title; link.href = '#article-' + a.id; li.appendChild(link); ol.appendChild(li);
      list.appendChild(window.DRQArticle.render({
        id: a.id, title: a.title, author: a.author, day: a.day, body: a.body, youtube: a.youtube,
        images: (a.images || []).map(function (id) { return API + '/image/' + id; })
      }));
    });
    index.appendChild(ol);
  }

  fetch(API).then(function (r) { return r.json(); })
    .then(function (j) { show((j && j.articles) || []); })
    .catch(function () {});   // offline or the server is down: the page keeps "There are currently no articles....."
})();
