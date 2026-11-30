/* The guest book on the contact page. Messages are kept by the site's Cloudflare Worker (zip-leaderboard/worker.js,
   /guestbook): one message per person per day, and only the newest 25, older ones deleted. Everything visitors
   write is shown as plain text, never as HTML. */
(function () {
  'use strict';
  var URL = 'https://zip-leaderboard.tyler-vno.workers.dev/guestbook';
  var NAME_KEY = 'gbName', NAME_MAX = 24, MSG_MAX = 280;
  var box = document.getElementById('guestbook');
  if (!box) return;

  box.innerHTML =
    '<form class="gb-form" novalidate>' +
      // laid out like an old-web guest book: a little table of labelled one-line fields with "Post" at the end of
      // the message line, then the entries under a centred heading
      '<table class="gb-table"><tr><th><label for="gb-name">Name:</label></th>' +
        '<td><input id="gb-name" class="gb-name-in" name="name" maxlength="' + NAME_MAX + '" autocomplete="nickname"></td><td></td></tr>' +
      '<tr><th><label for="gb-msg">Message:</label></th>' +
        '<td><input id="gb-msg" class="gb-msg-in" name="message" maxlength="' + MSG_MAX + '" autocomplete="off"></td>' +
        '<td><button type="submit" class="gb-post">Post</button></td></tr></table>' +
      '<p class="gb-status" role="status"></p>' +
    '</form>' +
    '<p class="gb-title">~ Signatures ~</p>' +
    '<div class="gb-list" aria-live="polite"><p class="gb-empty">Loading the guest book…</p></div>';

  var form = box.querySelector('.gb-form'), nameIn = box.querySelector('.gb-name-in'), msgIn = box.querySelector('.gb-msg-in');
  var status = box.querySelector('.gb-status'), list = box.querySelector('.gb-list');
  var button = box.querySelector('.gb-post');
  try { nameIn.value = (window.localStorage.getItem(NAME_KEY) || '').slice(0, NAME_MAX); } catch (e) {}

  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function niceDay(d) {   // "2026-11-29" -> "Nov 29, 2026"
    var p = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || '');
    return p ? MONTHS[+p[2] - 1] + ' ' + (+p[3]) + ', ' + p[1] : '';
  }
  function show(messages) {
    list.innerHTML = '';
    if (!messages.length) { list.innerHTML = '<p class="gb-empty">No messages yet. Be the first to sign!</p>'; fitBox(); return; }
    messages.forEach(function (m, i) {
      // "#3  Name wrote on Nov 29, 2026:" with the message indented underneath, a rule between entries
      var entry = document.createElement('div'), head = document.createElement('p'), num = document.createElement('span');
      var who = document.createElement('b'), when = document.createElement('span'), text = document.createElement('p');
      entry.className = 'gb-entry'; head.className = 'gb-head'; num.className = 'gb-num'; text.className = 'gb-text';
      num.textContent = '#' + (messages.length - i); who.textContent = m.name; when.textContent = niceDay(m.day); text.textContent = m.message;
      head.appendChild(num); head.appendChild(document.createTextNode(' ')); head.appendChild(who);
      head.appendChild(document.createTextNode(' wrote on ')); head.appendChild(when); head.appendChild(document.createTextNode(':'));
      entry.appendChild(head); entry.appendChild(text);
      list.appendChild(entry);
    });
    fitBox();
  }
  // The page is laid out at fixed positions, so once the entries are in, size the box to fit them and bring the
  // panel's bottom edge and the copyright line up (or down) to sit just below the oldest message.
  // (Phones lay the page out on their own, so this only runs on desktop.)
  function fitBox() {
    if (document.documentElement.classList.contains('m')) return;
    var foot = document.getElementById('contact.head.173449908844'), panel = document.getElementById('contact.head.173449156198');
    var spacer = document.getElementById('contact.head.17344802293');
    if (!foot || !panel) return;
    box.style.height = 'auto';
    var bottom = box.offsetTop + box.offsetHeight;             // outer bottom edge, in page pixels
    var footTop = bottom + 30;
    foot.style.top = footTop + 'px';
    panel.style.height = (footTop + 47 - 250) + 'px';         // keeps the copyright line's usual place in the panel
    if (spacer) spacer.style.top = (footTop + 204) + 'px';
  }
  function say(text, bad) { status.textContent = text; status.className = 'gb-status' + (bad ? ' gb-bad' : ''); }
  function request(opts) {
    return fetch(URL, opts).then(function (r) {
      return r.json().then(function (j) { if (!r.ok || !j.messages) throw new Error((j && j.error) || 'offline'); return j; });
    });
  }

  function load() {
    if (!window.fetch) { list.innerHTML = '<p class="gb-empty">The guest book needs a newer browser.</p>'; return; }
    request({ cache: 'no-store' }).then(function (j) { show(j.messages); })
      .catch(function () { list.innerHTML = '<p class="gb-empty">The guest book is resting. Try again later.</p>'; fitBox(); });
  }

  // no count: the message itself turns red once it reaches the 280-character limit
  function counted() { msgIn.classList.toggle('gb-full', msgIn.value.length >= MSG_MAX); }
  msgIn.addEventListener('input', counted);
  // words the guest book refuses: no message, the writing just turns red until it's changed
  function refused(on) { nameIn.classList.toggle('gb-refused', on); msgIn.classList.toggle('gb-refused', on); }
  nameIn.addEventListener('input', function () { refused(false); });
  msgIn.addEventListener('input', function () { refused(false); });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = nameIn.value.replace(/\s+/g, ' ').trim(), message = msgIn.value.trim();
    if (!name) { say('Please write your name.', true); nameIn.focus(); return; }
    if (!message) { say('Please write a message.', true); msgIn.focus(); return; }
    button.disabled = true; say('Signing…');
    request({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: name, message: message }) })
      .then(function (j) {
        show(j.messages); msgIn.value = ''; counted();
        try { window.localStorage.setItem(NAME_KEY, name); } catch (e2) {}
        say('Thanks for signing!');
      })
      .catch(function (err) {
        if (/friendly/i.test(err.message)) { say(''); refused(true); return; }
        say(err.message === 'offline' || /fetch/i.test(err.message) ? 'Could not reach the guest book. Please try again.' : err.message, true);
      })
      .then(function () { button.disabled = false; });
  });

  load();
})();
