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
      '<label class="gb-label">Name<input class="gb-name-in" name="name" maxlength="' + NAME_MAX + '" autocomplete="nickname"></label>' +
      '<label class="gb-label">Message<textarea class="gb-msg-in" name="message" maxlength="' + MSG_MAX + '" rows="3"></textarea></label>' +
      '<div class="gb-actions"><span class="gb-count">0 / ' + MSG_MAX + '</span>' +
        '<button type="submit" class="gb-sign">Sign the guest book</button></div>' +
      '<p class="gb-status" role="status"></p>' +
    '</form>' +
    '<div class="gb-list" aria-live="polite"><p class="gb-empty">Loading the guest book…</p></div>';

  var form = box.querySelector('.gb-form'), nameIn = box.querySelector('.gb-name-in'), msgIn = box.querySelector('.gb-msg-in');
  var count = box.querySelector('.gb-count'), status = box.querySelector('.gb-status'), list = box.querySelector('.gb-list');
  var button = box.querySelector('.gb-sign');
  try { nameIn.value = (window.localStorage.getItem(NAME_KEY) || '').slice(0, NAME_MAX); } catch (e) {}

  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function niceDay(d) {   // "2026-11-29" -> "Nov 29, 2026"
    var p = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || '');
    return p ? MONTHS[+p[2] - 1] + ' ' + (+p[3]) + ', ' + p[1] : '';
  }
  function show(messages) {
    list.innerHTML = '';
    if (!messages.length) { list.innerHTML = '<p class="gb-empty">No messages yet. Be the first to sign!</p>'; return; }
    messages.forEach(function (m) {
      var entry = document.createElement('div'), head = document.createElement('div');
      var who = document.createElement('span'), when = document.createElement('span'), text = document.createElement('p');
      entry.className = 'gb-entry'; head.className = 'gb-head'; who.className = 'gb-who'; when.className = 'gb-when'; text.className = 'gb-text';
      who.textContent = m.name; when.textContent = niceDay(m.day); text.textContent = m.message;
      head.appendChild(who); head.appendChild(when); entry.appendChild(head); entry.appendChild(text);
      list.appendChild(entry);
    });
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
      .catch(function () { list.innerHTML = '<p class="gb-empty">The guest book is resting. Try again later.</p>'; });
  }

  msgIn.addEventListener('input', function () { count.textContent = msgIn.value.length + ' / ' + MSG_MAX; });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = nameIn.value.replace(/\s+/g, ' ').trim(), message = msgIn.value.trim();
    if (!name) { say('Please write your name.', true); nameIn.focus(); return; }
    if (!message) { say('Please write a message.', true); msgIn.focus(); return; }
    button.disabled = true; say('Signing…');
    request({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: name, message: message }) })
      .then(function (j) {
        show(j.messages); msgIn.value = ''; count.textContent = '0 / ' + MSG_MAX;
        try { window.localStorage.setItem(NAME_KEY, name); } catch (e2) {}
        say('Thanks for signing!');
      })
      .catch(function (err) { say(err.message === 'offline' || /fetch/i.test(err.message) ? 'Could not reach the guest book. Please try again.' : err.message, true); })
      .then(function () { button.disabled = false; });
  });

  load();
})();
