/* Phone layout for the Dr. Q Bellcurve site.
   The pages are a Hotglue export: every box is absolutely positioned on a 1693px-wide canvas, which a phone
   can only show shrunk to a quarter of its size. On narrow screens this script rebuilds each page as a single
   column instead, keeping the site's own boxes, colours and fonts:
     - boxes that frame other things (the blue panel, white text boxes) keep their look and hold their contents,
     - things that sit side by side (menu items, picture frames) become rows that wrap,
     - captions stay with their picture, thin red bars stay as dividers, empty spacer boxes are dropped.
   Desktop is untouched: the script returns immediately on wide screens.
   Add ?mobile=1 to a page's address to preview the phone layout on a computer (?mobile=0 forces desktop). */
(function () {
  'use strict';
  var de = document.documentElement;
  var force = /[?&]mobile=([01])/.exec(location.search);
  var vw = Math.min(de.clientWidth || 9999, window.innerWidth || 9999);
  // a phone held sideways is wider than 820px, so also catch small touch screens
  var phone = window.screen && Math.min(screen.width, screen.height) <= 600 &&
    window.matchMedia && matchMedia('(pointer: coarse)').matches;
  // (the user, 2026-12-25) never on a computer, however narrow its window or far it's zoomed in
  var desk = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (!(force ? force[1] === '1' : !desk && (vw <= 820 || phone))) return;
  de.classList.add('m');
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();

  function run() {
    try { build(); } catch (e) { if (window.console) console.error('mobile layout:', e); }
    de.classList.add('m-ready');
    fitIslands();
    window.addEventListener('resize', fitIslands);
    window.addEventListener('load', fitIslands);
  }

  function px(v) { return parseFloat(v) || 0; }
  function isClear(c) { return !c || c === 'transparent' || /rgba\([^)]*,\s*0(\.0+)?\)$/.test(c); }
  function hasBorder(st) {
    return st.borderStyle && st.borderStyle !== 'none' &&
      (px(st.borderTopWidth) + px(st.borderRightWidth) + px(st.borderBottomWidth) + px(st.borderLeftWidth)) > 0;
  }
  // an object's box on the desktop canvas, including padding and borders
  function boxOf(o) {
    var st = o.style, x = px(st.left), y = px(st.top);
    var w = px(st.width) + px(st.paddingLeft) + px(st.paddingRight) + (hasBorder(st) ? px(st.borderLeftWidth) + px(st.borderRightWidth) : 0);
    var h = px(st.height) + px(st.paddingTop) + px(st.paddingBottom) + (hasBorder(st) ? px(st.borderTopWidth) + px(st.borderBottomWidth) : 0);
    return { x: x, y: y, r: x + w, b: y + h };
  }
  function area(u) { return (u.r - u.x) * (u.b - u.y); }
  function hOverlap(a, b) { return Math.max(0, Math.min(a.r, b.r) - Math.max(a.x, b.x)); }
  // mostly inside a box: starts inside it and at least 70% of it overlaps (Hotglue boxes often poke out a little)
  function within(a, c) {
    if (a.y < c.y - 14 || a.x < c.x - 14) return false;
    var ix = Math.max(0, Math.min(a.r, c.r) - Math.max(a.x, c.x)), iy = Math.max(0, Math.min(a.b, c.b) - Math.max(a.y, c.y));
    return ix * iy >= 0.7 * Math.max(1, area(a));
  }
  function inside(a, c, tol) { return a.x >= c.x - tol && a.r <= c.r + tol && a.y >= c.y - tol && a.b <= c.b + tol; }

  // drop <br>s and blank text at the start and end of a text box (Hotglue pads boxes with them)
  function trimBreaks(el) {
    ['firstChild', 'lastChild'].forEach(function (end) {
      var n;
      while ((n = el[end]) && ((n.nodeType === 3 && !n.nodeValue.trim()) || n.nodeName === 'BR')) el.removeChild(n);
    });
  }
  function scaleFont(o) {
    var f = px(o.style.fontSize);
    if (f > 16) o.style.fontSize = Math.min(34, Math.max(16, Math.round(f * 0.8))) + 'px';
  }

  // A narrow column of words spaced out with <br>s (like "DR / Q / BELLCURVE" beside three paragraphs) is
  // a set of labels lined up with the text next to it. Split it into one box per word, each at its own height,
  // so every label lands just above the paragraph it belongs to.
  function splitLabels(pc) {
    [].slice.call(pc.children).forEach(function (o) {
      if (!o.classList.contains('object') || !o.classList.contains('text') || px(o.style.width) > 120) return;
      if (o.getElementsByTagName('br').length < 2 || o.querySelector('img, a')) return;
      var lh = parseFloat(o.style.lineHeight), fs = px(o.style.fontSize) || 16;
      lh = /em$/.test(o.style.lineHeight) ? lh * fs : /px$/.test(o.style.lineHeight) ? lh : fs * 1.2;
      var lines = o.innerHTML.split(/<br\s*\/?>/i), top = px(o.style.top) + px(o.style.paddingTop);
      lines.forEach(function (html, i) {
        if (!html.replace(/&nbsp;/g, '').trim()) return;
        var c = o.cloneNode(false);
        c.removeAttribute('id');
        c.innerHTML = html.trim();
        c.style.top = (top + i * lh) + 'px'; c.style.height = lh + 'px';
        c.style.paddingTop = c.style.paddingBottom = '0px';
        pc.insertBefore(c, o);
      });
      pc.removeChild(o);
    });
  }

  function build() {
    var pc = document.getElementById('page-center');
    if (!pc) return;
    splitLabels(pc);
    var units = [];
    [].slice.call(pc.children).forEach(function (el) {
      if (el.tagName === 'SCRIPT') return;
      var objs = el.classList.contains('object') ? [el] : [].slice.call(el.querySelectorAll('.object'));
      if (!objs.length) return;
      var bx = objs.map(boxOf);
      var u = {
        el: el, objs: objs, main: objs[0],
        x: Math.min.apply(null, bx.map(function (b) { return b.x; })), y: Math.min.apply(null, bx.map(function (b) { return b.y; })),
        r: Math.max.apply(null, bx.map(function (b) { return b.r; })), b: Math.max.apply(null, bx.map(function (b) { return b.b; })),
        kids: [], parent: null
      };
      objs.forEach(function (o) { if (o.classList.contains('text')) trimBreaks(o); });
      // (a box marked data-m-flow holds a page of its own, like the ZIP page's phone panel: never a picture)
      u.media = !!el.querySelector('img, video, canvas, iframe, svg') && !el.querySelector('[data-m-flow]');
      u.text = !!el.textContent.trim();
      var st = u.main.style;
      u.origCss = st.cssText; u.origClass = u.main.className;
      u.decorated =objs.length === 1 && (!isClear(st.backgroundColor) || hasBorder(st));
      u.island = objs.length > 1;
      if (!u.media && !u.text) {
        if (!u.decorated) u.kind = 'hide';
        else if (u.b - u.y <= 16 && u.r - u.x >= 200) u.kind = 'bar';
        else u.kind = 'box';
      } else u.kind = u.island ? 'island' : u.media ? 'media' : 'text';
      units.push(u);
    });

    units = inlineButtons(units);

    // who sits inside whom: each thing goes into the smallest decorated box that contains it
    var live =units.filter(function (u) { return u.kind !== 'hide'; });
    live.forEach(function (u) {
      var best = null;
      live.forEach(function (c) {
        if (c === u || !c.decorated || c.kind === 'bar' || c.kind === 'media' || area(c) <= area(u)) return;
        // an empty box with no border is a plain patch of colour (YQ-YQs has one covering its desktop copyright),
        // never a frame around other things
        if (c.kind === 'box' && !hasBorder(c.main.style)) return;
        if (within(u, c) && (!best || area(c) < area(best))) best = c;
      });
      u.parent = best;
      if (best) best.kids.push(u);
    });
    var roots = live.filter(function (u) { return !u.parent; });

    // an empty coloured box laid over a picture's left or right edge (the opening GIF has one) hides that part
    // of the picture on desktop; remember how much, so the phone layout can trim the same strip off
    units.forEach(function (b) {
      if (b.kind !== 'box' || b.kids.length) return;
      units.forEach(function (m) {
        if (m.kind !== 'media') return;
        var ms = m.main.style, bd = hasBorder(ms);
        var cx = m.x + (bd ? px(ms.borderLeftWidth) : 0) + px(ms.paddingLeft), cr = cx + px(ms.width);
        var cy = m.y + (bd ? px(ms.borderTopWidth) : 0) + px(ms.paddingTop), cb = cy + px(ms.height);
        if (b.y > cy + 20 || b.b < cb - 20) return;              // must cover the picture's full height
        if (b.x > cx && b.x < cr && b.r >= cr - 2) m.cropR = Math.max(m.cropR || 0, cr - b.x);
        if (b.r < cr && b.r > cx && b.x <= cx + 2) m.cropL = Math.max(m.cropL || 0, b.r - cx);
      });
    });
    keepHiddenLinks(pc, units);
    // no X back to the opening page on phones: once you've entered the site, you stay in it
    units.forEach(function (u) {
      if (u.el.tagName === 'A' && /^index\.html$/i.test(u.el.getAttribute('href') || '') && u.text) u.kind = 'hide';
    });
    units.forEach(function (u) { if (u.kind === 'hide') u.el.style.display = 'none'; });
    units.forEach(function (u) {
      if (u.kind === 'hide') return;
      if (u.kind === 'box' && !u.kids.length) { u.el.style.display = 'none'; return; }
      style(u);
    });
    layout(pc, roots);
    // the page's own spacer boxes are gone, so leave a little room at the bottom
    pc.style.paddingBottom = '40px';
  }

  // A small link button laid over the end of a paragraph ("...on the contact page: [Contact]", or
  // "Please [Contact] us to have an article featured") is part of that sentence: put it inline at the end of the
  // paragraph, and bring along any short text that continues the sentence right after the button.
  function inlineButtons(units) {
    var gone = [];
    units.forEach(function (b) {
      if (b.kind !== 'text' || b.el.tagName !== 'A' || !b.decorated || b.el.textContent.trim().length > 20) return;
      var para = null;
      units.forEach(function (p) {
        if (p === b || p.kind !== 'text' || p.el.tagName === 'A' || p.decorated || gone.indexOf(p) >= 0) return;
        var ix = Math.max(0, Math.min(b.r, p.r) - Math.max(b.x, p.x)), iy = Math.max(0, Math.min(b.b, p.b) - Math.max(b.y, p.y));
        if (ix * iy >= 0.6 * area(b) && (!para || area(p) < area(para))) para = p;
      });
      if (!para) return;
      var rest = null;
      units.forEach(function (n) {
        if (n === b || n === para || n.kind !== 'text' || n.el.tagName === 'A' || n.decorated) return;
        if (Math.abs(n.y - b.y) <= 10 && n.x >= b.r - 4 && n.x <= b.r + 40 && n.b - n.y <= 40) rest = n;
      });
      var o = b.main, st = o.style;
      st.position = 'static'; st.display = 'inline-block'; st.width = 'auto'; st.height = 'auto';
      st.padding = '0 6px'; st.fontSize = '0.9em'; st.lineHeight = '1.3';
      b.el.style.display = 'inline';
      para.main.appendChild(document.createTextNode(' '));
      para.main.appendChild(b.el);
      gone.push(b);
      if (rest) {
        para.main.appendChild(document.createTextNode(' '));
        while (rest.main.firstChild) para.main.appendChild(rest.main.firstChild);
        rest.el.parentNode.removeChild(rest.el);
        gone.push(rest);
      }
    });
    return units.filter(function (u) { return gone.indexOf(u) < 0; });
  }

  // Hotglue makes a picture clickable by laying an invisible link box over it, and the opening pages have one
  // covering the whole background. Those boxes are dropped on phones, so move their links: onto the picture
  // they cover, or, for a box covering most of the page, onto taps on the page's background.
  function keepHiddenLinks(pc, units) {
    var all = { x: Infinity, y: Infinity, r: -Infinity, b: -Infinity };
    units.forEach(function (u) { all.x = Math.min(all.x, u.x); all.y = Math.min(all.y, u.y); all.r = Math.max(all.r, u.r); all.b = Math.max(all.b, u.b); });
    var pics = units.filter(function (u) { return u.kind === 'media' && u.el.tagName !== 'A'; });
    units.forEach(function (u) {
      if (u.kind !== 'hide' || u.el.tagName !== 'A' || !u.el.getAttribute('href')) return;
      var best = null, bestShare = 0;
      pics.forEach(function (m) {
        var ix = Math.max(0, Math.min(u.r, m.r) - Math.max(u.x, m.x)), iy = Math.max(0, Math.min(u.b, m.b) - Math.max(u.y, m.y));
        var share = ix * iy / Math.max(1, area(m));
        if (share > bestShare && area(u) <= 1.5 * area(m)) { best = m; bestShare = share; }
      });
      if (best && bestShare >= 0.5) {
        var a = u.el.cloneNode(false);
        best.el.parentNode.insertBefore(a, best.el);
        a.appendChild(best.el);
        best.el = a;
        pics.splice(pics.indexOf(best), 1);
      } else if (area(u) >= 0.5 * area(all)) {
        var href = u.el.href;
        // iPhones only send taps on plain backgrounds to the page when it looks clickable
        document.body.style.cursor = 'pointer';
        document.addEventListener('click', function (e) {
          var t = e.target;
          if (t === pc || t === document.body || t === de ||
            (t.classList && (t.classList.contains('m-row') || t.classList.contains('m-grp')))) location.href = href;
        });
      }
    });
  }

  function style(u) {
    var o = u.main, st = o.style;
    if (u.kind === 'island') {
      // several boxes behind one link (a sticker under a logo, a frame with its title): keep their
      // arrangement and shrink the whole group to fit the screen
      var el = u.el;
      el.classList.add('m-isle');
      el.style.width = (u.r - u.x) + 'px'; el.style.height = (u.b - u.y) + 'px';
      u.objs.forEach(function (c) {
        c.style.left = (px(c.style.left) - u.x) + 'px'; c.style.top = (px(c.style.top) - u.y) + 'px';
      });
      return;
    }
    if (u.kind === 'media') return;   // pictures are laid out by picIsland()
    o.classList.add('m-flow');
    if (u.kind === 'bar') { o.classList.add('m-bar'); return; }
    if (hasBorder(st)) {
      // halve thick borders so they don't swamp a small screen
      ['Top', 'Right', 'Bottom', 'Left'].forEach(function (s) {
        var w = px(st['border' + s + 'Width']);
        if (w > 4) st['border' + s + 'Width'] = Math.round(w / 2) + 'px';
      });
    }
    o.classList.add(u.kind === 'box' ? 'm-box' : 'm-text');
    if (u.kids.length) o.classList.add('m-holder');
    // plain text boxes: big desktop margins would leave a thin column on a phone
    if (!u.decorated) ['Top', 'Right', 'Bottom', 'Left'].forEach(function (s) {
      if (px(st['padding' + s]) > 10) st['padding' + s] = '10px';
    });
    // the X in the page's top-left corner sits a tenth of the way across the screen
    if (!u.parent && u.x < 100 && u.y < 80 && u.r - u.x < 200 && u.el.tagName === 'A') {
      st.paddingLeft = '0px'; st.marginLeft = 'calc(10vw - 12px)';  // 12px = the page's side margin
    }
    if (u.text) scaleFont(o);
    // the copyright line always stays on one line; fitLines() sizes its font to the screen
    if (/^\s*©/.test(o.textContent)) o.classList.add('m-oneline');
    // Hotglue squeezes some single-line texts with a line height under 1; once they wrap, the lines would overlap
    if (/em$/.test(st.lineHeight) && parseFloat(st.lineHeight) < 1) st.lineHeight = '1.15em';
    [].slice.call(o.querySelectorAll('[style*="font-size"]')).forEach(scaleFont);
  }

  // lay out a list of things inside a parent element, top to bottom, grouping side-by-side things into rows
  function layout(parentEl, list) {
    // captions (text just below a picture) and titles laid over a picture travel with the picture
    var media = list.filter(function (u) { return u.kind === 'media'; });
    var groups = [];
    list.forEach(function (u) {
      // a small picture laid on top of a bigger one (HQ's logo in the corner of the mountain photo) stays on it,
      // at the same spot, scaled with it
      if (u.kind === 'media' && !u.kids.length) {
        var under = null;
        media.forEach(function (m) { if (m !== u && area(m) > 2 * area(u) && inside(u, m, 4) && (!under || area(m) < area(under))) under = m; });
        if (under) { (under.badges = under.badges || []).push(u); return; }
      }
      // (titles only: short texts, never the copyright line)
      if (u.kind === 'text' && !u.kids.length && u.b - u.y <= 60 && !/^\s*©/.test(u.el.textContent)) {
        var tw = u.r - u.x, host = null, where = 'after';
        media.forEach(function (m) {
          if (host) return;
          if (inside(u, m, 4)) {
            host = m;
            // a title written on the frame's thick bottom edge stays on that edge; one over the top half of
            // the picture goes above it; anything else goes below it
            var bb = hasBorder(m.main.style) ? px(m.main.style.borderBottomWidth) : 0;
            where = bb >= 24 && u.y >= m.b - bb - 8 ? 'edge' : (u.y + u.b) / 2 < (m.y + m.b) / 2 ? 'before' : 'after';
            if (where === 'edge') u.edge = bb;
          }   // text below the frame (not on it) stays ordinary page text
        });
        // a title on the lower part of a framed picture (on its red edge) is drawn with the picture; other text
        // over a picture stays full-size page text, just above the picture (top half) or below it
        if (host && hasBorder(host.main.style) && where !== 'before') {
          (host.grp = host.grp || { before: [], after: [] }).after.push(u); return;
        }
        if (host && where === 'before') u.y = host.y - 0.5;
      }
      groups.push(u);
    });
    groups.sort(function (a, b) { return a.y - b.y || a.x - b.x; });

    var rows = [];
    groups.forEach(function (u) {
      var row = rows[rows.length - 1];
      // things at the page's far left edge (the X in the top corner) keep a row of their own, on the left
      var edge = function (v) { return v.x < 100 && v.r - v.x < 200; };
      var fits = row && u.kind !== 'bar' && row[0].kind !== 'bar' && !edge(u) && !row.some(edge) && Math.abs(u.y - row[0].y) <= 25 &&
        row.every(function (v) { return hOverlap(u, v) <= 4; });
      if (fits) row.push(u); else rows.push([u]);
    });

    // a menu sitting beside a picture (the gallery's Image / Video tabs) goes above it, not after it
    var split = [];
    rows.forEach(function (row) {
      var menus = row.filter(isMenu), rest = row.filter(function (u) { return !isMenu(u); });
      if (menus.length && rest.some(function (u) { return u.kind === 'media'; })) { split.push(menus); split.push(rest); }
      else split.push(row);
    });
    rows = split;

    rows.forEach(function (row) {
      row.sort(function (a, b) { return a.x - b.x; });
      var rowEl = document.createElement('div');
      rowEl.className = 'm-row' + (row.length > 1 ? ' m-multi' : '');
      row.forEach(function (u) {
        var node = u.kind === 'media' ? picIsland(u) : u.el;
        rowEl.appendChild(node);
        if (u.kids.length) layout(u.main, u.kids);
      });
      parentEl.appendChild(rowEl);
    });
    // anything left over (scripts, hidden spacers) stays where it was, after the rows
  }
  function byY(a, b) { return a.y - b.y; }
  // A picture keeps its desktop arrangement: its frame, the title on or under the frame, anything laid over it.
  // The group is drawn exactly as on desktop and shrunk as a whole to fit the screen (fitGroups), so pictures
  // never get squashed and titles never spill off their frames.
  function picIsland(u) {
    var members = [u].concat(u.grp ? u.grp.before.concat(u.grp.after) : [], u.badges || []);
    members.forEach(function (m) { if (m !== u) { m.main.style.cssText = m.origCss; m.main.className = m.origClass; } });
    fixFrame(u);
    var vid = !!u.main.querySelector('video');
    // titles on the frame's bottom edge would shrink with the picture to near-unreadable, so they are drawn
    // bigger inside the frame (half again on pictures, double on videos), centred on the red edge; fitCaptions()
    // trims any that would run past the frame
    var ms = u.main.style, fb = boxOf(u.main), bb = hasBorder(ms) ? px(ms.borderBottomWidth) : 0;
    (u.grp ? u.grp.after : []).forEach(function (t) {
      var s = t.main.style;
      if (!bb || t.y < fb.b - bb - 8) return;
      var fs = px(s.fontSize) * (vid ? 2 : 1.5), lh = fs * 1.2;
      s.fontSize = fs + 'px'; s.lineHeight = lh + 'px'; s.height = lh + 'px'; s.whiteSpace = 'nowrap';
      s.width = Math.max(40, fb.r - px(ms.borderRightWidth) - px(s.left) - 6) + 'px';
      s.top = (fb.b - bb + (bb - lh) / 2) + 'px';
      t.main.setAttribute('data-m-fit', '');
      t.main.setAttribute('data-m-fs', fs);
    });
    var objs = [];
    members.forEach(function (m) { objs = objs.concat(m.objs); });
    var bx = objs.map(boxOf);
    var ux = Math.min.apply(null, bx.map(function (b) { return b.x; })), uy = Math.min.apply(null, bx.map(function (b) { return b.y; }));
    var ur = Math.max.apply(null, bx.map(function (b) { return b.r; })), ub = Math.max.apply(null, bx.map(function (b) { return b.b; }));
    var wrap = document.createElement('div');
    wrap.className = 'm-isle';
    wrap.style.width = (ur - ux) + 'px'; wrap.style.height = (ub - uy) + 'px';
    members.forEach(function (m) { wrap.appendChild(m.el); });
    objs.forEach(function (o, i) { o.style.left = (bx[i].x - ux) + 'px'; o.style.top = (bx[i].y - uy) + 'px'; });
    if (!vid) return wrap;
    // iPhone Safari doesn't zoom a video's picture along with its box, so videos showed cropped inside their
    // player: shrink video frames with a transform instead, inside a holder sized to the shrunk frame
    wrap.classList.add('m-tf');
    var holder = document.createElement('div');
    holder.className = 'm-scaler';
    holder.appendChild(wrap);
    return holder;
  }
  // even out a picture's frame and trim any strip that is hidden on desktop
  function fixFrame(u) {
    var o = u.main, st = o.style;
    // a page can ask for a zoomed-in crop on phones: data-m-crop="x y w h" in the picture's desktop pixels
    var crop = (o.getAttribute('data-m-crop') || '').trim().split(/\s+/).map(Number);
    if (crop.length === 4 && crop.every(function (n) { return n >= 0; })) {
      var pic = o.querySelector('img, video');
      if (pic) {
        var ps = pic.style;
        ps.position = 'absolute'; ps.left = -crop[0] + 'px'; ps.top = -crop[1] + 'px';
        ps.width = px(st.width) + 'px'; ps.height = px(st.height) + 'px'; ps.maxWidth = 'none';
        st.width = crop[2] + 'px'; st.height = crop[3] + 'px'; st.overflow = 'hidden';
      }
      return;
    }
      // a frame much thicker on one side (the opening GIF's, whose extra width is hidden by a strip on
      // desktop) would push the picture off-centre: give both sides the thinner width
      // and frames a few pixels thicker on one side look lopsided on a phone: make the two sides match
      if (hasBorder(st)) {
        var bl = px(st.borderLeftWidth), br = px(st.borderRightWidth);
        if (Math.min(bl, br) > 0 && bl !== br)
          st.borderLeftWidth = st.borderRightWidth =
            (Math.max(bl, br) >= 2 * Math.min(bl, br) ? Math.min(bl, br) : Math.round((bl + br) / 2)) + 'px';
      }
      var pl = px(st.paddingLeft), pr = px(st.paddingRight);
      if (pl !== pr) st.paddingLeft = st.paddingRight = Math.round((pl + pr) / 2) + 'px';
      var w = px(st.width), h = px(st.height);
      var side =hasBorder(st) ? px(st.borderLeftWidth) + px(st.borderRightWidth) : 0;
      side += px(st.paddingLeft) + px(st.paddingRight);
      var cl = u.cropL || 0, cr = u.cropR || 0, shown = w - cl - cr;
      if (w && h && shown > 0.5 * w) {
        if (cl || cr) {
          // show only the part that is visible on desktop
          st.width = shown + 'px'; st.overflow = 'hidden';
          var inner = o.querySelector('img, video, canvas');
          if (inner) {
            inner.style.setProperty('width', (w / shown * 100) + '%', 'important');
            inner.style.setProperty('max-width', 'none', 'important');
            inner.style.marginLeft = -(cl / shown * 100) + '%';
          }
        }
      }
  }
  // a box of menu tabs: only short texts, at least one a link (the current page's tab often isn't one)
  function isMenu(u) {
    return u.kids.length > 0 && u.kids.every(function (k) { return k.kind === 'text'; }) &&
      u.kids.some(function (k) { return k.el.tagName === 'A' || k.el.querySelector('a'); });
  }

  // shrink grouped boxes to the width they have, and one-line texts to fit across
  function fitIslands() {
    fitLines();
    fitFill();
    fitGroups();
  }
  // the copyright line: the biggest font (up to its normal size) that still fits on two lines
  function fitLines() {
    [].slice.call(document.querySelectorAll('.m-oneline')).forEach(function (el) {
      if (!el.dataset.fs) el.dataset.fs = px(el.style.fontSize) || px(getComputedStyle(el).fontSize) || 16;
      var lo = 6, hi = +el.dataset.fs;
      function lines(fs) {
        el.style.fontSize = fs + 'px';
        var cs = getComputedStyle(el), h = el.clientHeight - px(cs.paddingTop) - px(cs.paddingBottom);
        return Math.round(h / (px(cs.lineHeight) || fs * 1.15));
      }
      if (lines(hi) <= 2) return;
      while (hi - lo > 0.25) { var mid = (lo + hi) / 2; if (lines(mid) <= 2) lo = mid; else hi = mid; }
      el.style.fontSize = Math.floor(lo * 4) / 4 + 'px';
    });
  }
  // texts marked data-m-fill (YQ-YQs' spec line): as big as possible without adding a line, every line
  // stretched edge to edge, so the text fills its box across
  function fitFill() {
    [].slice.call(document.querySelectorAll('[data-m-fill]')).forEach(function (el) {
      if (!el.dataset.fs) {
        el.dataset.fs = px(el.style.fontSize) || 16;
        // a list of items ending in "//" is set two to a line
        var items = el.textContent.trim().split(/\/\/\s*/).filter(Boolean);
        if (items.length > 2) {
          var html = [];
          for (var i = 0; i < items.length; i += 2) html.push(items.slice(i, i + 2).map(function (t) { return esc(t) + '//'; }).join(' '));
          el.innerHTML = html.join('<br>');
        }
        el.style.whiteSpace = 'nowrap'; el.style.textAlign = 'justify'; el.style.textAlignLast = 'justify';
        el.style.lineHeight = '1.3em';
      }
      // the biggest font at which the longest line still fits across
      var lo = 8, hi = 44;
      while (hi - lo > 0.25) {
        var mid = (lo + hi) / 2;
        el.style.fontSize = mid + 'px';
        if (el.scrollWidth <= el.clientWidth) lo = mid; else hi = mid;
      }
      el.style.fontSize = Math.floor(lo * 4) / 4 + 'px';
    });
  }
  function esc(t) { var d = document.createElement('div'); d.textContent = t; return d.innerHTML; }
  function fitGroups() {
    fitCaptions();
    [].slice.call(document.querySelectorAll('.m-isle')).forEach(function (el) {
      var tf = el.classList.contains('m-tf'), box = tf ? el.parentNode : el;
      el.style.zoom = 1; el.style.transform = '';
      var avail = box.parentNode.clientWidth, w = px(el.style.width), h = px(el.style.height);
      // a group can ask to be drawn smaller on phones (the ZIP logo in the Vault menu: data-m-scale="0.75")
      var k = parseFloat(el.getAttribute('data-m-scale')) || 1;
      if (!w || !avail) return;
      k = Math.min(k, avail / w);
      if (tf) { el.style.transform = 'scale(' + k + ')'; box.style.width = w * k + 'px'; box.style.height = h * k + 'px'; }
      else el.style.zoom = k;
    });
  }
  // enlarged frame titles: back to their enlarged size, then trimmed if they run past the frame
  function fitCaptions() {
    [].slice.call(document.querySelectorAll('[data-m-fit]')).forEach(function (el) {
      var fs = +el.getAttribute('data-m-fs');
      el.style.fontSize = fs + 'px';
      if (el.scrollWidth > el.clientWidth && el.scrollWidth) el.style.fontSize = Math.floor(fs * el.clientWidth / el.scrollWidth) + 'px';
    });
  }
})();
