/* The "Submit an article" form (submit.html). Preview shows the article exactly as its box will look on the
   Articles page (drawn by js/article-render.js), with Edit and Submit underneath. Submit sends it to the site's
   Cloudflare Worker (zip-leaderboard/worker.js, POST /articles), which keeps it as pending and emails Doctor Q a
   link to read and approve it. Big photos are shrunk here first (the server keeps up to 1.8 MB each). */
(function () {
  'use strict';
  var URL_ = 'https://zip-leaderboard.tyler-vno.workers.dev/articles';
  var TITLE_MAX = 120, AUTHOR_MAX = 40, EMAIL_MAX = 120, BODY_MAX = 20000, IMAGES_MAX = 4, IMAGE_BYTES = 1800000;
  var EMAIL_RE = /^[^\s@<>()[\],;:"\\]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/;   // the server's rule
  var box = document.getElementById('submit-article');
  if (!box || !window.DRQArticle) return;
  var formBox = box.closest('.entry'), head = document.querySelector('.index-head b'), headText = head ? head.textContent : '';

  box.innerHTML =
    '<form class="sa-form" novalidate>' +
      '<table class="sa-table">' +
        '<tr><th><label for="sa-title">Title:</label></th><td><input id="sa-title" class="sa-in" maxlength="' + TITLE_MAX + '" autocomplete="off"></td></tr>' +
        '<tr><th><label for="sa-author">Name:</label></th><td><input id="sa-author" class="sa-in" maxlength="' + AUTHOR_MAX + '" autocomplete="nickname"></td></tr>' +
      '</table>' +
      '<p class="sa-lab"><label for="sa-body">Article:</label></p>' +
      '<textarea id="sa-body" class="sa-text" maxlength="' + BODY_MAX + '" rows="14"></textarea>' +
      '<p class="sa-count" aria-live="polite"></p>' +
      '<hr class="sa-hr">' +
      '<p class="sa-lab">Uploads:</p>' +
      '<p class="sa-hint">Up to ' + IMAGES_MAX + ' pictures and one YouTube video. To place them in your article, type ' +
        '<code>[IMAGE 1]</code> to <code>[IMAGE 4]</code> or <code>[VIDEO]</code> where they should go; anything not placed goes at the end.</p>' +
      '<p class="sa-row"><label for="sa-file">Pictures:</label> <input type="file" id="sa-file" class="sa-file" accept="image/jpeg,image/png,image/gif,image/webp" multiple></p>' +
      '<ol class="sa-pics"></ol>' +
      '<p class="sa-row"><label for="sa-yt">YouTube link:</label> <input id="sa-yt" class="sa-in sa-yt" inputmode="url" autocomplete="off"></p>' +
      '<div class="sa-ytprev"></div>' +
      // a field people never see; robots fill it in, and the server quietly drops what they send
      '<div class="sa-trap" aria-hidden="true"><label>Website <input name="website" class="sa-website" tabindex="-1" autocomplete="off"></label></div>' +
      '<hr class="sa-hr">' +
      '<p class="sa-row"><label for="sa-email">Email:</label> <input id="sa-email" class="sa-in sa-em" type="email" maxlength="' + EMAIL_MAX + '" autocomplete="email" inputmode="email"></p>' +
      '<p class="sa-note">Optional: only Doctor Q sees your email (it\'s never shown on the site), so he can write back if your article isn\'t posted. ' +
        'Every article is read by Doctor Q before it goes up on the Articles page.</p>' +
      '<p class="sa-buttons"><button type="submit" class="sa-btn">Preview</button></p>' +
      '<p class="sa-status" role="status"></p>' +
    '</form>';

  var form = box.querySelector('.sa-form'), titleIn = form.querySelector('#sa-title'), authorIn = form.querySelector('#sa-author');
  var emailIn = form.querySelector('#sa-email');
  var bodyIn = form.querySelector('#sa-body'), count = form.querySelector('.sa-count'), pics = form.querySelector('.sa-pics');
  var fileIn = form.querySelector('#sa-file'), ytIn = form.querySelector('#sa-yt'), ytPrev = form.querySelector('.sa-ytprev');
  var status = form.querySelector('.sa-status'), trap = form.querySelector('.sa-website');
  // (the user, 2026-12-25) the page swaps in without a reload (js/nav.js), so the music plays on. What's been written is kept
  // while they look around the site, and is there again when they come back (not after a refresh, or once it's sent)
  var draft = window.DRQdraft = window.DRQdraft || { text: {}, chosen: [] };
  var chosen = draft.chosen;   // [{ blob, name, url }]
  function here() { return document.contains(box); }   // (false once another page has been swapped in)
  var preview = null;

  function say(el, msg, bad) { el.textContent = msg; el.classList.toggle('sa-bad', !!bad); }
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
    if (link && !id) { var p = document.createElement('p'); p.className = 'sa-hint sa-bad'; p.textContent = "That doesn't look like a YouTube video link."; ytPrev.appendChild(p); return; }
    if (id) { var im = new Image(); im.alt = 'Video preview'; im.src = 'https://img.youtube.com/vi/' + id + '/mqdefault.jpg'; ytPrev.appendChild(im); }
  }
  ytIn.addEventListener('input', showVideo);
  var FIELDS = { title: titleIn, author: authorIn, email: emailIn, body: bodyIn, link: ytIn };
  function keep() { Object.keys(FIELDS).forEach(function (k) { draft.text[k] = FIELDS[k].value; }); }
  form.addEventListener('input', keep);

  // the pictures, numbered as the writer refers to them: [IMAGE 1], [IMAGE 2], ...
  function drawPics() {
    pics.innerHTML = '';
    chosen.forEach(function (c, i) {
      var li = document.createElement('li'), im = new Image(), tag = document.createElement('code'), nm = document.createElement('span'), x = document.createElement('a');
      im.src = c.url; im.alt = ''; tag.textContent = '[IMAGE ' + (i + 1) + ']'; nm.textContent = ' ' + c.name + ' ';
      x.href = '#'; x.textContent = '(remove)';
      x.addEventListener('click', function (e) { e.preventDefault(); URL.revokeObjectURL(c.url); chosen.splice(i, 1); drawPics(); });
      li.appendChild(im); li.appendChild(tag); li.appendChild(nm); li.appendChild(x); pics.appendChild(li);
    });
    fileIn.disabled = chosen.length >= IMAGES_MAX;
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
    if (chosen.length + files.length > IMAGES_MAX) { say(status, 'Up to ' + IMAGES_MAX + ' pictures.', true); files = files.slice(0, IMAGES_MAX - chosen.length); }
    else say(status, '');
    files.reduce(function (p, f) {
      return p.then(function () {
        return prepare(f).then(function (blob) { chosen.push({ blob: blob, name: f.name, url: URL.createObjectURL(blob) }); drawPics(); },
                               function (msg) { say(status, msg, true); });
      });
    }, Promise.resolve());
  });

  Object.keys(FIELDS).forEach(function (k) { if (draft.text[k]) FIELDS[k].value = draft.text[k]; });
  showCount(); showVideo(); drawPics();

  function values() {
    return { title: titleIn.value.trim(), author: authorIn.value.trim(), email: emailIn.value.trim(), body: bodyIn.value.trim(), link: ytIn.value.trim() };
  }
  function check(v) {
    if (!v.title) return [titleIn, 'Please give your article a title.'];
    if (!v.author) return [authorIn, 'Please give your name.'];
    if (v.email && !EMAIL_RE.test(v.email)) return [emailIn, "That email address doesn't look right (or leave it blank)."];
    if (!v.body) return [bodyIn, 'Please write your article.'];
    if (v.link && !youtubeId(v.link)) return [ytIn, "That doesn't look like a YouTube video link."];
    return null;
  }
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }

  // ---------- the preview: the article's box as it will look, then Edit and Submit ----------
  function showPreview() {
    var v = values(), bad = check(v);
    if (bad) { say(status, bad[1], true); bad[0].focus(); return; }
    say(status, '');
    preview = document.createElement('div'); preview.className = 'sa-preview';
    var note = document.createElement('p'); note.className = 'sa-pnote';
    note.textContent = 'This is how your article will look on the Articles page. Choose Edit to change something, or Submit to send it to Doctor Q.';
    preview.appendChild(note);
    preview.appendChild(window.DRQArticle.render({ title: v.title, author: v.author, day: today(), body: v.body,
      youtube: v.link ? youtubeId(v.link) : null, images: chosen.map(function (c) { return c.url; }) }));
    var bar = document.createElement('p'), edit = document.createElement('button'), send = document.createElement('button'), st = document.createElement('p');
    bar.className = 'sa-buttons'; st.className = 'sa-status'; st.setAttribute('role', 'status');
    edit.type = 'button'; edit.className = 'sa-btn'; edit.textContent = 'Edit';
    send.type = 'button'; send.className = 'sa-btn'; send.textContent = 'Submit';
    edit.addEventListener('click', function () { if (history.state && history.state.saPreview) history.back(); else showEdit(); });
    send.addEventListener('click', function () { submit(v, edit, send, st); });
    bar.appendChild(edit); bar.appendChild(send); preview.appendChild(bar); preview.appendChild(st);
    formBox.hidden = true;
    formBox.parentNode.insertBefore(preview, formBox.nextSibling);
    if (head) head.textContent = 'Index: Preview';
    try { history.pushState({ saPreview: 1 }, ''); } catch (e) {}
    window.scrollTo(0, 0);
  }
  function showEdit() {
    if (preview) { preview.remove(); preview = null; }
    formBox.hidden = false;
    if (head) head.textContent = headText;
    window.scrollTo(0, 0);
  }
  window.addEventListener('popstate', function pop() { if (!here()) { window.removeEventListener('popstate', pop); return; } if (preview) showEdit(); });
  form.addEventListener('submit', function (e) { e.preventDefault(); showPreview(); });

  function submit(v, edit, send, st) {
    var data = new FormData();
    data.append('title', v.title); data.append('author', v.author); data.append('email', v.email); data.append('body', v.body);
    data.append('youtube', v.link); data.append('website', trap.value);
    chosen.forEach(function (c, i) { data.append('images', c.blob, 'picture-' + (i + 1) + (c.blob.type === 'image/gif' ? '.gif' : '.jpg')); });
    edit.disabled = send.disabled = true; say(st, 'Sending…');
    fetch(URL_, { method: 'POST', body: data })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        if (!res.ok || !res.j.ok) { edit.disabled = send.disabled = false; say(st, res.j.error || 'Something went wrong. Please try again.', true); return; }
        chosen.forEach(function (c) { URL.revokeObjectURL(c.url); });
        if (window.DRQdraft === draft) window.DRQdraft = null;
        if (!here()) return;   // (sent, but they've gone to another page meanwhile)
        try { history.replaceState(null, ''); } catch (e) {}
        if (preview) { preview.remove(); preview = null; }
        if (head) head.textContent = headText;
        formBox.hidden = false;
        box.innerHTML = '<div class="sa-done"><p>Thank you!</p><p>Your article was sent to Doctor Q. Once it\'s read and approved, ' +
          'it will appear on the <a href="articles.html">Articles</a> page.</p></div>';
        window.scrollTo(0, 0);
      })
      .catch(function () { edit.disabled = send.disabled = false; say(st, "Couldn't reach the server. Please check your connection and try again.", true); });
  }
})();
