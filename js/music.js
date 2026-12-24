/* The site's music player (desktop only). A small music note sits just above the right end of the red line under
   the index header (on the entrance pages, above the right end of the welcome GIF's frame); the player, a small
   square, unfolds to the right from the end of that line, its top edge on the line, out beside the column.
   It holds the DJ (assets/dj.gif, still while paused), the song's name, a seek bar, and previous / play-pause /
   next / repeat, and a slim volume line on the right. Songs play in the order of the list.
   The songs are the files in the music/ folder (the builder, redesign-build-v3.ps1, lists them in js/playlist.js
   as window.DRQ_SONGS = [{ title, src }]), plus any uploaded on the private Music page. The site is separate
   pages, so the player remembers the song, the place in it, and whether it was open and playing, and picks up
   there on the next page. */
(function () {
  'use strict';
  // the line it sits on: the index header's, or on the entrance pages the top of the welcome GIF's frame
  var head = document.querySelector('main .index-head'), gif = !head && document.querySelector('.entrance main .gif');
  // desktops only: a wide window and a mouse
  var desk = window.matchMedia && matchMedia('(min-width: 821px) and (hover: hover) and (pointer: fine)').matches;
  if ((!head && !gif) || !desk) return;
  // the songs: the music folder's (js/playlist.js), then the ones uploaded on the private Music page (the leaderboard's
  // Worker lists them). It starts once that list is in, or without it if it's slow.
  var SONGS_URL = 'https://zip-leaderboard.tyler-vno.workers.dev/songs', started = false;
  function go(extra) { if (!started) { started = true; player((window.DRQ_SONGS || []).concat(extra || [])); } }
  if (window.fetch) fetch(SONGS_URL, { cache: 'no-store' }).then(function (r) { return r.json(); })
    .then(function (j) { go(j && Array.isArray(j.songs) ? j.songs : []); }).catch(function () { go([]); });
  else go([]);
  // (with no songs in the music folder, it waits longer for the uploaded ones)
  setTimeout(function () { go([]); }, (window.DRQ_SONGS || []).length ? 2500 : 10000);

function player(songs) {
  // st.src: which song (by its file, so adding or removing songs never moves it to another); st.i its place in the list
  var KEY = 'drqMusic', st = { open: false, playing: false, i: -1, src: '', t: 0, back: [], rep: false, vol: 0.8, list: false };
  try { var saved = JSON.parse(localStorage.getItem(KEY) || 'null'); if (saved) for (var k in st) if (k in saved) st[k] = saved[k]; } catch (e) {}
  if (st.src) { st.i = -1; for (var si = 0; si < songs.length; si++) if (songs[si].src === st.src) st.i = si; }
  if (!(st.i >= 0 && st.i < songs.length)) { st.i = songs.length - 1; st.t = 0; }   // (a first visit starts on the bottom song of the list)
  if (!Array.isArray(st.back)) st.back = [];
  st.back = st.back.filter(function (b) { return b >= 0 && b < songs.length; });
  function save() { if (songs[st.i]) st.src = songs[st.i].src; try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }

  var svg = function (d) { return '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="' + d + '" fill="currentColor"/></svg>'; };
  var I_PREV = svg('M3 3h2v10H3zM14 3v10L6 8z'), I_NEXT = svg('M11 3h2v10h-2zM2 3v10l8-5z');
  var I_PLAY = svg('M4 2.5v11L13.5 8z'), I_PAUSE = svg('M4 3h3v10H4zM9 3h3v10H9z');
  var NOTE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 18.2V6.6l12-2.9v11.6" fill="none" stroke="currentColor" stroke-width="2.2"/>' +
    '<path d="M8 6.6l12-2.9v3.1L8 9.7z" fill="currentColor"/><ellipse cx="5.6" cy="18.3" rx="3.1" ry="2.4" fill="currentColor"/>' +
    '<ellipse cx="17.6" cy="15.4" rx="3.1" ry="2.4" fill="currentColor"/></svg>';

  var I_REP = svg('M3 7V6a2 2 0 0 1 2-2h6V2l3 3-3 3V6H5v1zM13 9v1a2 2 0 0 1-2 2H5v2l-3-3 3-3v2h6V9z');
  // (2026-12-24) a CD: the song list's button
  var I_CD = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.4" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="8" cy="8" r="1.7" fill="currentColor"/><path d="M8 3.6A4.4 4.4 0 0 1 12.4 8" fill="none" stroke="currentColor" stroke-width="1"/></svg>';
  var I_VOL = svg('M2 6h3l4-3v10l-4-3H2zM11 5.5a3.5 3.5 0 0 1 0 5v-1.6a2 2 0 0 0 0-1.8z');

  // the strip along the line: in the index header itself, or in the space above the entrance GIF (looked for again
  // here, as the page may have been swapped while the song list was coming in)
  var h2 = document.querySelector('main .index-head'), g2 = !h2 && document.querySelector('.entrance main .gif');
  if (h2 || g2) { head = h2; gif = g2; }
  var host = head || gif.parentNode, bar = document.createElement('div');
  bar.className = 'mu-bar'; host.classList.add('mu-host'); host.appendChild(bar);
  function placeBar() { if (gif) { bar.style.top = '0'; bar.style.height = gif.offsetTop + 'px'; } }

  // the note, at the right end, just above the line
  var btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'mu-btn'; btn.title = 'Music player';
  btn.setAttribute('aria-controls', 'mu-panel'); btn.setAttribute('aria-label', 'Music player'); btn.innerHTML = NOTE;
  bar.appendChild(btn);

  // the player: a small square that unfolds to the right from the end of the line, its top edge on the line
  var p = document.createElement('aside');
  p.id = 'mu-panel'; p.className = 'mu-panel'; p.setAttribute('aria-label', 'Music player');
  p.innerHTML =
    '<div class="mu-dj"><img alt="" width="209" height="244"><canvas width="209" height="244" aria-hidden="true"></canvas></div>' +
    '<div class="mu-name"><span></span></div>' +
    '<div class="mu-seek" role="slider" tabindex="0" aria-label="Position in the song" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>' +
    '<div class="mu-ctl"><button type="button" class="mu-prev" title="Previous" aria-label="Previous song">' + I_PREV + '</button>' +
      '<button type="button" class="mu-play" title="Play" aria-label="Play">' + I_PLAY + '</button>' +
      '<button type="button" class="mu-next" title="Next" aria-label="Next song">' + I_NEXT + '</button>' +
      '<button type="button" class="mu-rep" title="Repeat this song" aria-pressed="false">' + I_REP + '</button></div>' +
    '<div class="mu-vol" role="slider" tabindex="0" title="Volume" aria-label="Volume" aria-valuemin="0" aria-valuemax="100" aria-valuenow="80"><i></i></div>' +
    '<span class="mu-vol-ic" aria-hidden="true">' + I_VOL + '</span>' +
    '<button type="button" class="mu-cd" title="Song list" aria-label="Song list" aria-expanded="false" aria-controls="mu-list">' + I_CD + '</button>' +
    '<div class="mu-list" id="mu-list" aria-label="Song list"></div>';
  bar.appendChild(p);
  // a window too narrow for it beside the column gets it just inside the column instead, under the line's right end
  function placeBox() {
    placeBar();
    p.classList.toggle('mu-inside', host.getBoundingClientRect().right + 12 + p.offsetWidth + 8 > document.documentElement.clientWidth);
    placeList();
  }
  // the song list opens to the right of the player (beside the side column); no room there: to its left
  function placeList() { var r = p.getBoundingClientRect(); if (r.width) p.classList.toggle('mu-lleft', r.right + 10 + 160 + 4 > document.documentElement.clientWidth); }
  placeBox(); window.addEventListener('resize', placeBox);
  // moving to another page without a reload (js/nav.js): the same player, still playing, moves into the new page's
  // header (or above its welcome GIF)
  window.DRQmusic = { reattach: function () {
    head = document.querySelector('main .index-head'); gif = !head && document.querySelector('.entrance main .gif');
    if (!head && !gif) { bar.remove(); return; }
    host = head || gif.parentNode; host.classList.add('mu-host');
    bar.style.top = ''; bar.style.height = '';
    host.appendChild(bar); placeBox();
  }, placeList: function () { placeList(); } };

  var $ = function (s) { return p.querySelector(s); };
  var img = $('.mu-dj img'), still = $('.mu-dj canvas'), name = $('.mu-name span'), seek = $('.mu-seek'), fill = $('.mu-seek i');
  var playB = $('.mu-play'), cdB = $('.mu-cd'), lst = $('.mu-list');
  var audio = new Audio(); audio.preload = 'metadata';

  // the DJ moves while the music plays; while paused, the gif is hidden behind a still of its current frame
  function dj(on) {
    if (!img.src) img.src = 'assets/dj.gif?v=1';
    if (on) { img.style.visibility = 'visible'; still.style.visibility = 'hidden'; return; }
    try {
      var g = still.getContext('2d'); g.clearRect(0, 0, still.width, still.height);
      if (img.complete && img.naturalWidth) { g.drawImage(img, 0, 0, still.width, still.height); img.style.visibility = 'hidden'; still.style.visibility = 'visible'; }
    } catch (e) {}
  }

  function showName() {
    var s = songs[st.i];
    name.textContent = s ? s.title : 'No songs yet';
    name.parentNode.classList.remove('mu-scroll');
    var over = name.scrollWidth - name.parentNode.clientWidth;
    if (over > 0) { name.style.setProperty('--mu-run', -over + 'px'); name.style.animationDuration = Math.max(6, over / 15) + 's'; name.parentNode.classList.add('mu-scroll'); }
    markList();
    if (s && 'mediaSession' in navigator) try { navigator.mediaSession.metadata = new MediaMetadata({ title: s.title, artist: 'Dr. Q Bellcurve' }); } catch (e) {}
  }

  function load(i, t) {
    if (!songs.length) return;
    st.i = (i + songs.length) % songs.length; st.t = t || 0;
    audio.src = songs[st.i].src;
    if (st.t) audio.addEventListener('loadedmetadata', function once() { audio.removeEventListener('loadedmetadata', once); try { audio.currentTime = st.t; } catch (e) {} });
    fill.style.width = '0%'; showName(); save();
  }
  function play() {
    if (!songs.length) return;
    if (!audio.src) load(st.i, st.t);
    var pr = audio.play();
    if (pr && pr.catch) pr.catch(function () { waitForTap(); });
  }
  // a browser won't start sound on a new page by itself until the visitor has clicked or pressed a key there:
  // when it refuses, the music starts again on the first click or key press anywhere on the page
  function waitForTap() {
    st.playing = true; save(); setPlayBtn(false);
    function go() { document.removeEventListener('pointerdown', go, true); document.removeEventListener('keydown', go, true); if (st.playing && audio.paused) audio.play().catch(function () {}); }
    document.addEventListener('pointerdown', go, true); document.addEventListener('keydown', go, true);
  }
  // in list order: Next goes to the following song (after the last, back to the first); Previous restarts the song
  // once it's past 3 seconds, otherwise goes to the one before it in the list
  function next() {
    if (!songs.length) return;
    load(st.i + 1, 0); play();
  }
  function prev() {
    if (audio.currentTime > 3 || songs.length < 2) { audio.currentTime = 0; return; }
    load(st.i - 1, 0); play();
  }
  function setPlayBtn(on) { playB.innerHTML = on ? I_PAUSE : I_PLAY; playB.title = on ? 'Pause' : 'Play'; playB.setAttribute('aria-label', playB.title); }

  audio.addEventListener('play', function () { st.playing = true; save(); setPlayBtn(true); dj(true); });
  audio.addEventListener('pause', function () { if (!audio.ended) { st.playing = false; save(); } setPlayBtn(false); dj(false); });
  var lastSave = 0;
  audio.addEventListener('timeupdate', function () {
    st.t = audio.currentTime;
    if (audio.duration) { var pc = st.t / audio.duration * 100; fill.style.width = pc + '%'; seek.setAttribute('aria-valuenow', Math.round(pc)); }
    if (Date.now() - lastSave > 1000) { lastSave = Date.now(); save(); }
  });
  // the end of a song: the same one again while Repeat is on, otherwise the next one in the list
  audio.addEventListener('ended', function () { if (st.rep) { audio.currentTime = 0; play(); } else next(); });
  var repB = $('.mu-rep');
  function setRep() { repB.classList.toggle('on', st.rep); repB.setAttribute('aria-pressed', st.rep); repB.title = st.rep ? 'Repeat this song: on' : 'Repeat this song'; }
  repB.addEventListener('click', function () { st.rep = !st.rep; setRep(); save(); });
  setRep();
  // a song that won't load: try it once more from the same place, then move on to another; after a few in a row
  // fail, stop (instead of running through the songs without playing any) and say so
  var fails = 0, retried = -1;
  audio.addEventListener('playing', function () { fails = 0; retried = -1; });
  audio.addEventListener('error', function () {
    if (!st.playing) return;
    if (retried !== st.i) { retried = st.i; var i = st.i, t = st.t; setTimeout(function () { if (st.i === i) { load(i, t); play(); } }, 1500); return; }
    fails++;
    if (fails >= Math.min(3, songs.length) || songs.length < 2) {
      fails = 0; retried = -1; st.playing = false; save(); setPlayBtn(false); dj(false);
      name.textContent = 'The songs won’t load right now. Try Play again in a bit';
      return;
    }
    setTimeout(next, 800);
  });

  // the seek bar: click (or drag) along it to jump; arrow keys go 5 seconds back or forward
  function seekTo(e) { var r = seek.getBoundingClientRect(); if (audio.duration) audio.currentTime = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * audio.duration; }
  seek.addEventListener('pointerdown', function (e) { seekTo(e); seek.setPointerCapture(e.pointerId); });
  seek.addEventListener('pointermove', function (e) { if (seek.hasPointerCapture(e.pointerId)) seekTo(e); });
  seek.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); audio.currentTime = Math.max(0, audio.currentTime + (e.key === 'ArrowLeft' ? -5 : 5)); }
  });
  // the volume: a slim line on the right, filling red from the bottom; click or drag along it, or the up / down arrow
  // keys; remembered from page to page
  var vol = $('.mu-vol'), volFill = $('.mu-vol i');
  function setVol(v) {
    st.vol = Math.round(Math.min(1, Math.max(0, v)) * 100) / 100;
    audio.volume = st.vol; volFill.style.height = st.vol * 100 + '%';
    vol.setAttribute('aria-valuenow', Math.round(st.vol * 100)); vol.title = 'Volume ' + Math.round(st.vol * 100) + '%';
    save();
  }
  function volTo(e) { var r = vol.getBoundingClientRect(); setVol((r.bottom - e.clientY) / r.height); }
  vol.addEventListener('pointerdown', function (e) { volTo(e); vol.setPointerCapture(e.pointerId); });
  vol.addEventListener('pointermove', function (e) { if (vol.hasPointerCapture(e.pointerId)) volTo(e); });
  vol.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); setVol(st.vol + (e.key === 'ArrowUp' ? 0.1 : -0.1)); }
  });
  setVol(typeof st.vol === 'number' ? st.vol : 0.8);
  playB.addEventListener('click', function () { if (audio.paused) play(); else audio.pause(); });
  $('.mu-prev').addEventListener('click', prev);
  $('.mu-next').addEventListener('click', next);
  if ('mediaSession' in navigator) try {
    navigator.mediaSession.setActionHandler('play', play);
    navigator.mediaSession.setActionHandler('pause', function () { audio.pause(); });
    navigator.mediaSession.setActionHandler('nexttrack', next);
    navigator.mediaSession.setActionHandler('previoustrack', prev);
  } catch (e) {}

  // (the user, 2026-12-24) the song list: folds out from the side when the CD is clicked, and stays open (song after
  // song, and from page to page) until the CD is clicked again. Each song's name, a thin light blue line between them;
  // the one playing has a small arrow beside it; a click plays that song
  function drawList() {
    lst.innerHTML = '';
    songs.forEach(function (s, i) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'mu-song'; b.title = s.title;
      var a = document.createElement('i'); a.className = 'mu-arr'; a.setAttribute('aria-hidden', 'true');
      var t = document.createElement('span'); t.className = 'mu-t'; t.textContent = s.title;
      b.appendChild(a); b.appendChild(t);
      b.addEventListener('click', function () { load(i, 0); play(); });
      lst.appendChild(b);
    });
    markList();
  }
  function markList() {
    if (!lst) return;
    [].forEach.call(lst.children, function (b, i) { var on = i === st.i; b.classList.toggle('cur', on); b.firstChild.textContent = on ? '\u25B8' : ''; if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
  }
  function setList(on, quick) {
    st.list = on; save();
    if (quick) { lst.classList.add('mu-quick'); requestAnimationFrame(function () { requestAnimationFrame(function () { lst.classList.remove('mu-quick'); }); }); }
    if (on) placeList();
    lst.classList.toggle('open', on); cdB.classList.toggle('on', on); cdB.setAttribute('aria-expanded', on);
    var cur = lst.querySelector('.cur'); if (on && cur) lst.scrollTop = Math.max(0, cur.offsetTop - lst.clientHeight / 2 + cur.offsetHeight / 2);
  }
  cdB.addEventListener('click', function () { setList(!st.list); });
  drawList();

  // open and close (the note button)
  function setOpen(on, quick) {
    st.open = on; save();
    if (quick) { p.classList.add('mu-quick'); requestAnimationFrame(function () { requestAnimationFrame(function () { p.classList.remove('mu-quick'); }); }); }
    p.classList.toggle('open', on); btn.classList.toggle('on', on); btn.setAttribute('aria-expanded', on);
    if (on) { dj(!audio.paused); showName(); placeList(); }
  }
  btn.addEventListener('click', function () { setOpen(!st.open); });
  img.addEventListener('load', function () { if (audio.paused) dj(false); });

  // pick up where the last page left off
  setPlayBtn(false);
  if (songs.length) { var wasPlaying = st.playing; load(st.i, st.t); if (wasPlaying) play(); }
  else showName();
  setOpen(st.open, true);
  setList(!!st.list, true);
  window.addEventListener('pagehide', function () { if (audio.src) st.t = audio.currentTime; save(); });
}
})();
