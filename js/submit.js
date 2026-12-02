/* The "Submit an article" form (submit.html). It sends the article to the site's Cloudflare Worker
   (zip-leaderboard/worker.js, POST /articles), which keeps it as pending and emails Doctor Q a link to read and
   approve it; approved articles appear on the Articles page (js/articles.js). Big photos are shrunk here first, so
   they upload quickly and fit what the server keeps (1.8 MB each). */
(function () {
  'use strict';
  var URL_ = 'https://zip-leaderboard.tyler-vno.workers.dev/articles';
  var TITLE_MAX = 120, AUTHOR_MAX = 40, BODY_MAX = 20000, IMAGES_MAX = 4, IMAGE_BYTES = 1800000;
  var box = document.getElementById('submit-article');
  if (!box) return;

  box.innerHTML =
    '<form class="sa-form" novalidate>' +
      '<label class="sa-lab" for="sa-title">Title:</label>' +
      '<input id="sa-title" class="sa-line" name="title" maxlength="' + TITLE_MAX + '" autocomplete="off" required>' +
      '<label class="sa-lab" for="sa-author">Your name: <span class="sa-hint">(leave blank to stay anonymous)</span></label>' +
      '<input id="sa-author" class="sa-line" name="author" maxlength="' + AUTHOR_MAX + '" autocomplete="nickname">' +
      '<label class="sa-lab" for="sa-body">Article:</label>' +
      '<textarea id="sa-body" class="sa-text" name="body" maxlength="' + BODY_MAX + '" rows="12" required></textarea>' +
      '<p class="sa-count" aria-live="polite"></p>' +
      '<p class="sa-lab">Pictures: <span class="sa-hint">(up to ' + IMAGES_MAX + ')</span></p>' +
      '<div class="sa-pics"></div>' +
      '<label class="sa-add"><input type="file" class="sa-file" accept="image/jpeg,image/png,image/gif,image/webp" multiple>+ Add pictures</label>' +
      '<label class="sa-lab" for="sa-yt">YouTube video link: <span class="sa-hint">(optional)</span></label>' +
      '<input id="sa-yt" class="sa-line" name="youtube" inputmode="url" autocomplete="off" placeholder="https://www.youtube.com/watch?v=...">' +
      '<div class="sa-ytprev"></div>' +
      // a field people never see; robots fill it in, and the server quietly drops what they send
      '<div class="sa-trap" aria-hidden="true"><label>Website <input name="website" tabindex="-1" autocomplete="off"></label></div>' +
      '<p class="sa-note">Every article is read by Doctor Q before it goes up on the Articles page.</p>' +
      '<button type="submit" class="sa-send">Submit</button>' +
      '<p class="sa-status" role="status"></p>' +
    '</form>';

  var form = box.querySelector('.sa-form'), titleIn = form.querySelector('#sa-title'), bodyIn = form.querySelector('#sa-body');
  var count = form.querySelector('.sa-count'), pics = form.querySelector('.sa-pics'), fileIn = form.querySelector('.sa-file');
  var ytIn = form.querySelector('#sa-yt'), ytPrev = form.querySelector('.sa-ytprev');
  var status = form.querySelector('.sa-status'), send = form.querySelector('.sa-send'), addBtn = form.querySelector('.sa-add');
  var chosen = [];   // [{ blob, name, url }]

  function say(msg, bad) { status.textContent = msg; status.classList.toggle('sa-bad', !!bad); }
  function showCount() {
    var n = bodyIn.value.length;
    count.textContent = n ? n.toLocaleString() + ' / ' + BODY_MAX.toLocaleString() + ' characters' : '';
    count.classList.toggle('sa-bad', n >= BODY_MAX);
  }
  bodyIn.addEventListener('input', showCount);

  // the same rules as the server: watch?v=, youtu.be/, shorts/, embed/, live/
  function youtubeId(link) {
    var u;
    try { u = new URL(/^https?:\/\//i.test(link) ? link : 'https://' + link); } catch (e) { return null; }
    var host = u.hostname.toLowerCase().replace(/^(www|m|music)\./, ''), id = null, m;
    if (host === 'youtu.be') id = u.pathname.split('/')[1];
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      if (u.pathname === '/watch') id = u.searchParams.get('v');
      else if ((m = /^\/(?:shorts|embed|live|v)\/([^/?#]+)/.exec(u.pathname))) id = m[1];
    }
    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  }
  function showVideo() {
    var link = ytIn.value.trim(), id = link ? youtubeId(link) : null;
    ytPrev.innerHTML = '';
    ytIn.classList.toggle('sa-badin', !!link && !id);
    if (link && !id) { ytPrev.innerHTML = '<p class="sa-hint sa-bad">That doesn\'t look like a YouTube video link.</p>'; return; }
    if (id) { var im = new Image(); im.alt = 'Video preview'; im.src = 'https://img.youtube.com/vi/' + id + '/mqdefault.jpg'; ytPrev.appendChild(im); }
  }
  ytIn.addEventListener('input', showVideo);

  function drawPics() {
    pics.innerHTML = '';
    chosen.forEach(function (c, i) {
      var d = document.createElement('div'), im = new Image(), x = document.createElement('button');
      d.className = 'sa-pic'; im.src = c.url; im.alt = c.name;
      x.type = 'button'; x.className = 'sa-x'; x.textContent = '×'; x.setAttribute('aria-label', 'Remove ' + c.name);
      x.addEventListener('click', function () { URL.revokeObjectURL(c.url); chosen.splice(i, 1); drawPics(); });
      d.appendChild(im); d.appendChild(x); pics.appendChild(d);
    });
    addBtn.style.display = chosen.length >= IMAGES_MAX ? 'none' : '';
  }

  // GIFs are sent as they are (shrinking one would stop it moving); other pictures that are big are redrawn at
  // most 1800 pixels across as a JPEG
  function prepare(file) {
    return new Promise(function (done, fail) {
      if (!/^image\/(jpeg|png|gif|webp)$/.test(file.type)) return fail('Pictures can be JPEG, PNG, GIF or WebP');
      if (file.type === 'image/gif') return file.size <= IMAGE_BYTES ? done(file) : fail(file.name + ' is too big (GIFs can be up to 1.8 MB)');
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        var w = im.naturalWidth, h = im.naturalHeight, MAX = 1800;
        if (file.size <= 1200000 && w <= 2000 && h <= 2000) { URL.revokeObjectURL(url); return done(file); }
        var k = Math.min(1, MAX / Math.max(w, h)), cv = document.createElement('canvas');
        cv.width = Math.round(w * k); cv.height = Math.round(h * k);
        var g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(im, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url);
        (function tryQ(q) {
          cv.toBlob(function (b) {
            if (!b) return fail(file.name + " couldn't be read");
            if (b.size <= IMAGE_BYTES || q <= 0.5) return b.size <= IMAGE_BYTES ? done(b) : fail(file.name + ' is too big');
            tryQ(q - 0.1);
          }, 'image/jpeg', q);
        })(0.85);
      };
      im.onerror = function () { URL.revokeObjectURL(url); fail(file.name + " couldn't be read as a picture"); };
      im.src = url;
    });
  }
  fileIn.addEventListener('change', function () {
    var files = [].slice.call(fileIn.files || []);
    fileIn.value = '';
    if (chosen.length + files.length > IMAGES_MAX) { say('Up to ' + IMAGES_MAX + ' pictures.', true); files = files.slice(0, IMAGES_MAX - chosen.length); }
    else say('');
    files.reduce(function (p, f) {
      return p.then(function () {
        return prepare(f).then(function (blob) { chosen.push({ blob: blob, name: f.name, url: URL.createObjectURL(blob) }); drawPics(); },
                               function (msg) { say(msg, true); });
      });
    }, Promise.resolve());
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var title = titleIn.value.trim(), body = bodyIn.value.trim(), link = ytIn.value.trim();
    if (!title) { say('Please give your article a title.', true); titleIn.focus(); return; }
    if (!body) { say('Please write your article.', true); bodyIn.focus(); return; }
    if (link && !youtubeId(link)) { say("That doesn't look like a YouTube video link.", true); ytIn.focus(); return; }
    var data = new FormData(form);
    chosen.forEach(function (c, i) { data.append('images', c.blob, 'picture-' + (i + 1) + (c.blob.type === 'image/gif' ? '.gif' : '.jpg')); });
    send.disabled = true; say('Sending…');
    fetch(URL_, { method: 'POST', body: data })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        if (!res.ok || !res.j.ok) { send.disabled = false; say(res.j.error || 'Something went wrong. Please try again.', true); return; }
        chosen.forEach(function (c) { URL.revokeObjectURL(c.url); });
        box.innerHTML = '<div class="sa-done"><p><b>Thank you!</b></p><p>Your article was sent to Doctor Q. Once it\'s read and approved, ' +
          'it will appear on the <a href="articles.html">Articles</a> page.</p></div>';
      })
      .catch(function () { send.disabled = false; say("Couldn't reach the server. Please check your connection and try again.", true); });
  });
})();
