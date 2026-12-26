/* The "Join our mailing list" box (Home and Contact pages; the Store page's has only the email line: data-plain). Addresses go to the site's Cloudflare Worker
   (zip-leaderboard/worker.js, POST /subscribe); Doctor Q sees and downloads the list from its private page. */
(function () {
  'use strict';
  var API = 'https://zip-leaderboard.tyler-vno.workers.dev/subscribe';
  var EMAIL_RE = /^[^\s@<>()[\],;:"\\]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/;   // the server's rule
  [].forEach.call(document.querySelectorAll('.mailing-list'), function (box) {
    box.innerHTML =
      '<form class="ml-form" novalidate>' +
        (box.hasAttribute('data-plain') ? '' : '<div class="ml-text">' +
          '<p class="ml-dear">Dear Distinguished Client,</p>' +
          '<p>The Dr. Q Bellcurve Corporation extends its invitation to you.</p>' +
          '<p>By filling in your email we invite you to reach higher velocities, further extremes, and thresholds of power you would once have regarded as myth.</p>' +
          '<p>Our premium line of life enhancing products will take you there.</p>' +
          '<p class="ml-sign"><span class="ml-signin">-<img class="ml-sigimg" src="assets/doctorq-signature.png?v=3" alt="Doctor Q" width="769" height="204">, CEO of Dr. Q Bellcurve Corp.</span></p>' +
        '</div>') +
        '<p class="ml-row"><label>Email: <input class="ml-in" type="email" maxlength="120" autocomplete="email" inputmode="email"></label> ' +
          '<button type="submit" class="ml-btn">Join</button></p>' +
        '<div class="ml-trap" aria-hidden="true"><label>Website <input class="ml-website" tabindex="-1" autocomplete="off"></label></div>' +
        '<p class="ml-status" role="status"></p>' +
      '</form>';
    var form = box.querySelector('form'), input = box.querySelector('.ml-in'), btn = box.querySelector('.ml-btn');
    var status = box.querySelector('.ml-status'), trap = box.querySelector('.ml-website');
    // the sign-off stays on one line: on a narrow box its text and signature shrink together until it fits
    var sign = box.querySelector('.ml-sign'), signIn = box.querySelector('.ml-signin');
    function fitSign() {
      if (!sign) return;
      sign.style.fontSize = '';
      var room = sign.clientWidth, need = signIn.getBoundingClientRect().width;
      if (need > room && room > 0) {
        var fs = parseFloat(getComputedStyle(sign).fontSize);
        sign.style.fontSize = Math.floor(fs * room / need * 0.98 * 10) / 10 + 'px';
      }
    }
    fitSign();
    window.addEventListener('resize', fitSign);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitSign);
    function say(msg, bad) { status.textContent = msg; status.classList.toggle('ml-bad', !!bad); }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = input.value.trim();
      if (!EMAIL_RE.test(email)) { say("That email address doesn't look right.", true); input.focus(); return; }
      btn.disabled = true; say('Joining…');
      fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email, source: box.getAttribute('data-source') || '', website: trap.value }) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; }); })
        .then(function (res) {
          btn.disabled = false;
          if (!res.ok || !res.j.ok) { say(res.j.error || 'Something went wrong. Please try again.', true); return; }
          input.value = '';
          say(res.j.already ? "You're already on the list. Thanks!" : "You're on the list. Thank you!");
        })
        .catch(function () { btn.disabled = false; say("Couldn't reach the server. Please try again.", true); });
    });
  });
})();
