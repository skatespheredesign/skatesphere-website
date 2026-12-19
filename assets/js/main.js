/* Skatesphere — small interactions (menu, card flips on touch, drag-to-scroll testimonials) */
(function (init) {
  /* While the page loader (loader.js) is up, hold everything — above all the entrance animations — until it lifts */
  var done = false;
  function go() { if (!done) { done = true; init(); } }
  if (document.documentElement.hasAttribute('data-loading')) {
    document.addEventListener('ss:loaded', go);
    setTimeout(go, 10000);
  } else go();
})(function () {
  'use strict';

  /* ---- Menu ---- */
  var nav = document.querySelector('.nav');
  var toggle = nav && nav.querySelector('.nav__menu');
  if (toggle) {
    var setOpen = function (open) {
      nav.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    };
    toggle.addEventListener('click', function () { setOpen(!nav.classList.contains('is-open')); });
    nav.querySelectorAll('.nav__panel a').forEach(function (a) {
      a.addEventListener('click', function () { setOpen(false); });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) { setOpen(false); toggle.focus(); }
    });
    document.addEventListener('click', function (e) {
      if (nav.classList.contains('is-open') && !nav.contains(e.target)) setOpen(false);
    });
  }

  /* ---- Floating menu bar: slides away while scrolling down, comes back on any scroll up.
     Always shown near the top of the page, while its menu is open, and when it has keyboard focus. ---- */
  if (nav) {
    var lastY = window.scrollY, ticking = false;
    var place = function () {
      ticking = false;
      var y = Math.max(0, window.scrollY), dy = y - lastY;
      nav.classList.toggle('is-floating', y > 8);
      if (y < 120 || nav.classList.contains('is-open') || nav.querySelector(':focus-visible')) {
        nav.classList.remove('is-hidden'); lastY = y; return;
      }
      if (Math.abs(dy) < 6) return;          // ignore tiny jitters (trackpads, address bars)
      nav.classList.toggle('is-hidden', dy > 0);
      lastY = y;
    };
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(place); }
    }, { passive: true });
    nav.addEventListener('focusin', function () { nav.classList.remove('is-hidden'); });
    place();
  }

  /* ---- "What we run on" cards: tap to flip on touch screens, Enter/Space on keyboard ---- */
  var cards = document.querySelectorAll('.flip');
  var canHover = window.matchMedia('(hover: hover)').matches;
  cards.forEach(function (card) {
    card.addEventListener('click', function () {
      if (canHover) return;
      var on = !card.classList.contains('is-active');
      cards.forEach(function (c) { c.classList.remove('is-active'); });
      card.classList.toggle('is-active', on);
    });
    card.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); card.classList.toggle('is-active'); }
    });
    card.addEventListener('blur', function () { card.classList.remove('is-active'); });
  });

  /* ---- Testimonials: cards keep scrolling in a loop, slow down on hover so a review can be read;
          still draggable with a mouse and swipeable on touch ---- */
  var calmMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var scroller = document.querySelector('.reviews');
  if (scroller) {
    var track = scroller.querySelector('.reviews__track');
    var dragging = false, moved = false, startX = 0, startScroll = 0;

    // Mouse drag
    scroller.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      dragging = true; moved = false;
      startX = e.clientX; startScroll = scroller.scrollLeft;
    });
    window.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var dx = e.clientX - startX;
      if (Math.abs(dx) > 3) { moved = true; scroller.classList.add('is-dragging'); }
      scroller.scrollLeft = startScroll - dx;
    });
    window.addEventListener('pointerup', function () {
      if (!dragging) return;
      dragging = false;
      scroller.classList.remove('is-dragging');
      if (marquee) marquee.syncFromUser();
    });
    scroller.addEventListener('click', function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); } }, true);
    scroller.addEventListener('keydown', function (e) {
      var step = scroller.querySelector('.review').getBoundingClientRect().width + 20;
      if (e.key === 'ArrowRight') { e.preventDefault(); scroller.scrollBy({ left: step, behavior: 'smooth' }); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); scroller.scrollBy({ left: -step, behavior: 'smooth' }); }
    });

    // Endless auto-scroll
    var marquee = null;
    if (track && !calmMotion) {
      var originals = Array.prototype.slice.call(track.children);
      originals.forEach(function (li) {            // one copy of the cards so the loop is seamless
        var copy = li.cloneNode(true);
        copy.setAttribute('aria-hidden', 'true');
        copy.classList.add('is-copy');
        track.appendChild(copy);
      });
      scroller.classList.add('is-marquee');
      var firstCopy = track.querySelector('.is-copy');
      var loopWidth = function () { return firstCopy.offsetLeft - originals[0].offsetLeft; };
      var cardWidth = function () { return originals[0].getBoundingClientRect().width; };

      var pos = scroller.scrollLeft, lastSet = pos, speed = 0, last = 0;
      var hovering = false, pausedUntil = 0, inView = true;
      var NORMAL = 0.11, SLOW = 0.022;              // in card-widths per second
      marquee = {
        syncFromUser: function () { pos = scroller.scrollLeft; lastSet = pos; pausedUntil = performance.now() + 1200; }
      };
      scroller.addEventListener('mouseenter', function () { hovering = true; });
      scroller.addEventListener('mouseleave', function () { hovering = false; });
      scroller.addEventListener('focusin', function () { hovering = true; });
      scroller.addEventListener('focusout', function () { hovering = false; });
      scroller.addEventListener('touchstart', function () { pausedUntil = Infinity; }, { passive: true });
      scroller.addEventListener('touchend', function () { marquee.syncFromUser(); pausedUntil = performance.now() + 2000; }, { passive: true });
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (entries) { inView = entries[0].isIntersecting; }).observe(scroller);
      }
      var tick = function (now) {
        var dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
        last = now;
        if (!dragging) {
          if (Math.abs(scroller.scrollLeft - lastSet) > 2) marquee.syncFromUser();   // wheel, keys or swipe
          var target = (now < pausedUntil || !inView) ? 0 : (hovering ? SLOW : NORMAL) * cardWidth();
          speed += (target - speed) * Math.min(1, dt * 3);                             // ease between speeds
          pos += speed * dt;
          var w = loopWidth();
          if (w > 0) { if (pos >= w) pos -= w; if (pos < 0) pos += w; }
          scroller.scrollLeft = pos;
          lastSet = scroller.scrollLeft;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
  }

  /* ---- Mascot: start its brow + grin + lens-shine loop once it scrolls into view ---- */
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('.mascot, .ab-mascot, .sv-mascot').forEach(function (mascot) {   // home band + About + Services
    if (calm) return;
    var start = function () {
      var stage = mascot.closest('.sphere');
      if (stage) stage.setAttribute('data-shown', 'true');
      setTimeout(function () {
        mascot.querySelectorAll('animate, animateTransform').forEach(function (a) {
          if (a.beginElement) a.beginElement();
        });
      }, mascot.classList.contains('ab-mascot') ? 2000 : mascot.classList.contains('sv-mascot') ? 1500 : 400);   // the About + Services mascots first pop into place
    };
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        if (entries.some(function (en) { return en.isIntersecting; })) { io.disconnect(); start(); }
      }, { threshold: 0.35 });
      var stage = mascot.closest('.sphere');             // Services: the mascot starts off-screen, so watch its section,
      io.observe(stage || mascot);                       // which also cues its roll-in (CSS)
    } else {
      start();
    }
  });

  /* ---- Home intro: tap the ball and the sticks play the drum roll again, every time.
          (A tap while they're still drumming is let go, so the roll never jumps back half-way.) ---- */
  var introDot = document.querySelector('.intro__dot');
  if (introDot && !calm) {
    var introArt = introDot.closest('.intro__art');
    var introStick = introArt && introArt.querySelector('.intro__stick--a');
    introDot.addEventListener('click', function () {
      var busy = introStick && introStick.getAnimations && introStick.getAnimations().some(function (a) {
        return a.playState === 'running';
      });
      if (busy) return;
      introArt.classList.remove('is-again');
      introArt.classList.add('is-reset');        // a moment with no animation at all, so the same ones
      void introArt.offsetWidth;                 // can start again from the top
      introArt.classList.remove('is-reset');
      introArt.classList.add('is-again');
    });
  }

  /* ---- Chalk arrow by the services: draws itself when it scrolls into view, and again when you point at the list ---- */
  var arrow = document.querySelector('.band__arrow');
  if (arrow && !calm) {
    var pens = arrow.querySelectorAll('.chalk-pen');
    var strokes = arrow.querySelectorAll('animate');
    pens.forEach(function (p) { p.setAttribute('stroke-dashoffset', p.getAttribute('data-len')); });  // start hidden
    var lastDraw = 0;
    var draw = function () {
      var now = Date.now();
      if (now - lastDraw < 1200) return;
      lastDraw = now;
      strokes.forEach(function (a) { if (a.beginElement) a.beginElement(); });
    };
    if ('IntersectionObserver' in window) {
      var io2 = new IntersectionObserver(function (entries) {
        if (entries.some(function (en) { return en.isIntersecting; })) { io2.disconnect(); draw(); }
      }, { threshold: 0.6 });
      io2.observe(arrow);
    } else {
      draw();
    }
    var list = document.querySelector('.services');
    if (list) list.addEventListener('mouseenter', draw);
  }

  /* ---- Home, "For the love of the design game": on touch screens a tap turns the dog round (hover does it with a mouse) ---- */
  document.querySelectorAll('.about__photo--turn').forEach(function (fig) {
    fig.addEventListener('click', function () { fig.classList.toggle('is-turned'); });
    fig.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') fig.classList.remove('is-turned'); });
  });

  /* ...and the first time each of these photos is properly in view, it turns by itself once, for a moment,
     so people see there's something to play with. After that it's hover / tap only. (Not with reduced motion.) */
  if (!calm && 'IntersectionObserver' in window) {
    document.querySelectorAll('.about__photo--turn').forEach(function (fig) {
      var look = fig.querySelector('.about__look');
      if (!look) return;
      var seen = new IntersectionObserver(function (entries) {
        if (!entries.some(function (en) { return en.isIntersecting; })) return;
        seen.disconnect();
        var ready = look.decode ? look.decode().catch(function () {}) : Promise.resolve();   // wait for the second photo
        ready.then(function () {
          setTimeout(function () {
            fig.classList.add('is-peek');
            setTimeout(function () { fig.classList.remove('is-peek'); }, 1600);
          }, 900);
        });
      }, { threshold: 0.6 });
      seen.observe(fig);
    });
  }

  /* ---- Dream bubbles: pop in towards the photo, one second after it scrolls into view ---- */
  var bubbles = document.querySelector('.bubbles');
  var photo = document.querySelector('.about__photo');
  if (bubbles && photo && !calm && 'IntersectionObserver' in window) {
    bubbles.classList.add('is-waiting');
    var io3 = new IntersectionObserver(function (entries) {
      if (entries.some(function (en) { return en.isIntersecting; })) {
        io3.disconnect();
        setTimeout(function () { bubbles.classList.add('is-in'); }, 1000);
      }
    }, { threshold: 0.3 });
    io3.observe(photo);
  }

  /* ---- About page: the dashed line rolls like a wave from the start; when the section comes into view
          the boat sails in from the left along the line, rocking on the wave, and stays bobbing in its spot ---- */
  var track = document.querySelector('.sail__track');
  if (track && !calm) {
    var UNITS = 1407;                    // track width in Figma px; everything below is in these units
    var A = 10, WAVELEN = 600, PERIOD = 2.8;         // wave height, length and time for one swell (s)
    var SAIL_TIME = 6.5;                 // seconds for the boat to come in
    // centre line of the dashes, used as the boat's course
    var P = [[50.5, 311], [248.5, 326], [429, 291], [585.5, 224.5], [713.5, 159], [992, 38.5], [1133, 26], [1252.5, 53], [1367.5, 127]];
    var M = P.map(function (pt, i) {    // tangents for a smooth curve through the points
      var a = P[Math.max(i - 1, 0)], b = P[Math.min(i + 1, P.length - 1)];
      return (b[1] - a[1]) / (b[0] - a[0]);
    });
    var course = function (x) {          // y of the line at x, and its slope
      if (x <= P[0][0]) return { y: P[0][1] + M[0] * (x - P[0][0]), k: M[0] };
      if (x >= P[P.length - 1][0]) { var l = P.length - 1; return { y: P[l][1] + M[l] * (x - P[l][0]), k: M[l] }; }
      var i = 0; while (x > P[i + 1][0]) i++;
      var x0 = P[i][0], x1 = P[i + 1][0], h = x1 - x0, t = (x - x0) / h;
      var y0 = P[i][1], y1 = P[i + 1][1], m0 = M[i] * h, m1 = M[i + 1] * h;
      var t2 = t * t, t3 = t2 * t;
      var y = (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * m1;
      var dy = ((6 * t2 - 6 * t) * y0 + (3 * t2 - 4 * t + 1) * m0 + (-6 * t2 + 6 * t) * y1 + (3 * t2 - 2 * t) * m1) / h;
      return { y: y, k: dy };
    };
    var swell = function (x, time) {     // wave offset and slope at x (the crests travel to the right)
      var ph = 2 * Math.PI * (time / PERIOD - x / WAVELEN);
      return { y: A * Math.sin(ph), k: -A * (2 * Math.PI / WAVELEN) * Math.cos(ph) };
    };
    var deg = function (k) { return Math.atan(k) * 180 / Math.PI; };
    var dashes = Array.prototype.slice.call(track.querySelectorAll('.sail__dash')).map(function (el) {
      return { el: el, x: parseFloat(el.getAttribute('data-x')) };
    });
    var boat = track.querySelector('.sail__boat');
    var REST = parseFloat(boat.getAttribute('data-x'));           // where it parks: on top of dash 10
    var BASE_X = parseFloat(boat.getAttribute('data-base-x'));    // centre of the boat's base, at its CSS spot
    var BASE_Y = parseFloat(boat.getAttribute('data-base-y'));
    var LIFT = 3.5;                                                 // base sits just on top of the line, not through it
    var scale = 1, swellScale = 1, startX = -400, sailFrom = -1, inView = false, drawn = false, t0 = performance.now();
    var measure = function () {
      scale = track.offsetWidth / UNITS || 1;
      swellScale = Math.max(scale, 0.5);                  // keep the swell visible on small screens
      // start just past the left edge of the screen, whatever its width
      var leftPx = track.getBoundingClientRect().left + boat.offsetLeft + boat.offsetWidth;
      startX = REST - leftPx / scale - 30;
    };
    var ease = function (p) { return 1 - Math.pow(1 - p, 3); };
    var frame = function (now) {
      var time = (now - t0) / 1000;
      if (inView || !drawn) {                                // only animate while the section is on screen
        drawn = true;
        dashes.forEach(function (d) {
          var w = swell(d.x, time);
          d.el.style.transform = 'translateY(' + (w.y * swellScale).toFixed(2) + 'px) rotate(' + deg(w.k).toFixed(2) + 'deg)';
        });
        var p = sailFrom < 0 ? 0 : Math.min(Math.max((now - sailFrom) / (SAIL_TIME * 1000), 0), 1);
        var e = ease(p);
        var x = startX + (REST - startX) * e;
        var c = course(x), w = swell(x, time);
        var n = Math.sqrt(1 + c.k * c.k);
        var bx = x + LIFT * c.k / n, by = c.y - LIFT / n;   // point just above the line, where the base sits
        var lean = deg(c.k);                               // the base follows the slope of the wave
        var rock = deg(w.k) * (1 + 0.3 * (1 - e));          // once parked it rocks exactly with the dash under it
        boat.style.transform = 'translate(' + ((bx - BASE_X) * scale).toFixed(2) + 'px,' + ((by - BASE_Y) * scale + w.y * swellScale).toFixed(2) + 'px) rotate(' + (lean + rock).toFixed(2) + 'deg)';
      }
      requestAnimationFrame(frame);
    };
    measure();
    window.addEventListener('resize', measure);
    requestAnimationFrame(frame);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        inView = entries[0].isIntersecting;
        if (inView && sailFrom < 0 && entries[0].intersectionRatio >= 0.35) sailFrom = performance.now() + 300;
      }, { threshold: [0, 0.35] }).observe(track);
    } else {
      sailFrom = performance.now();
    }
  }

  /* ---- About page, "in it for the long haul": a ball rolls in from above the heading along the long table path,
          growing as it comes closer; the path and then the table unroll behind it like a carpet. When the ball has
          rolled off the near edge, the table is laid (plates and glasses first, then the five dishes). ---- */
  var stage = document.querySelector('.table__stage');
  if (stage) {
    var tableBox = stage.closest('.table');
    var routeEl = document.getElementById('haul-route');
    var setTable = function () { tableBox.classList.add('is-set'); };
    if (calm || !routeEl || !('IntersectionObserver' in window) || !window.requestAnimationFrame) {
      setTable();
    } else {
      var R = JSON.parse(routeEl.textContent);
      var laid = stage.querySelector('.table__laid');
      var funcs = stage.querySelectorAll('#carpet-front feFuncR, #carpet-front feFuncG, #carpet-front feFuncB');
      var SLOPE = 90;
      var unroll = function (p) { funcs.forEach(function (f) { f.setAttribute('intercept', (SLOPE * p).toFixed(3)); }); };
      var ball = stage.querySelector('.table__ball');
      var ribbonEl = stage.querySelector('.table__ribbon');
      laid.setAttribute('mask', 'url(#carpet)');
      var ribbonOn = getComputedStyle(ribbonEl).display !== 'none';
      // the course: position, ball size and apparent size (for timing)
      var pts = [];
      if (ribbonOn) R.ribbon.forEach(function (p) {
        pts.push({ x: p[0], y: p[1], r: 0.5 * p[2] + 3, w: p[2] + 6, ph: 0 });
      });
      var nT = R.table.length;
      R.table.forEach(function (p, i) {
        var v = i / (nT - 1);
        pts.push({ x: p[0], y: p[1], r: 20 + 34 * Math.pow(v, 1.2), w: 70 + 200 * v, ph: 1 });
      });
      R.exit.forEach(function (p, i) { pts.push({ x: p[0], y: p[1], r: 54 + i * 1.2, w: 270, ph: 2 }); });
      // how far along the whole course (path + table) each step is, matching carpet-map.png
      var whole = R.ribbon.concat(R.table), clen = [0];
      for (i = 1; i < whole.length; i++) clen.push(clen[i - 1] + Math.hypot(whole[i][0] - whole[i - 1][0], whole[i][1] - whole[i - 1][1]));
      var CTOTAL = clen[clen.length - 1], skip = ribbonOn ? 0 : R.ribbon.length;
      for (i = 0; i < pts.length; i++) pts[i].s = pts[i].ph === 2 ? 1.1 : clen[i + skip] / CTOTAL;
      // far away it moves slowly, close up quickly (time per step ~ distance / apparent size)
      var PHASE = [1.9, 1.0, 0.35];
      var wsum = [0, 0, 0], i;
      for (i = 1; i < pts.length; i++) {
        pts[i].dw = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y) / pts[i].w;
        wsum[pts[i].ph] += pts[i].dw;
      }
      pts[0].t = 0;
      for (i = 1; i < pts.length; i++) pts[i].t = pts[i - 1].t + (wsum[pts[i].ph] ? pts[i].dw / wsum[pts[i].ph] * PHASE[pts[i].ph] : 0);
      var TOTAL = pts[pts.length - 1].t;
      var at = function (t) {
        var lo = 0, hi = pts.length - 1;
        while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (pts[mid].t <= t) lo = mid; else hi = mid; }
        var a = pts[lo], b = pts[hi], k = b.t > a.t ? Math.min(Math.max((t - a.t) / (b.t - a.t), 0), 1) : 0;
        return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, r: a.r + (b.r - a.r) * k, s: a.s + (b.s - a.s) * k, ph: b.ph };
      };
      var t0 = 0, finished = false;
      unroll(0);
      var step = function (now) {
        if (!t0) t0 = now;
        var t = (now - t0) / 1000 - 0.25;                 // the ball pops up first, then rolls
        var p = at(Math.max(t, 0));
        var grow = Math.min(Math.max((now - t0) / 250, 0), 1);
        ball.setAttribute('cx', p.x.toFixed(1)); ball.setAttribute('cy', p.y.toFixed(1));
        ball.setAttribute('r', (p.r * (grow < 1 ? 1.25 * grow - 0.25 * grow * grow * grow : 1)).toFixed(1));
        if (t > 0) unroll(p.s + p.r * 0.5 / CTOTAL);              // the rug is unrolled up to just under the ball
        if (p.ph === 2) {
          unroll(1.2);                                                     // everything left is unrolled
          var out = Math.min((t - (TOTAL - PHASE[2])) / PHASE[2], 1);
          ball.style.opacity = String(1 - out);
        }
        if (t < TOTAL) { requestAnimationFrame(step); return; }
        if (!finished) {
          finished = true;
          ball.setAttribute('r', '0');
          setTimeout(function () { laid.removeAttribute('mask'); }, 500);
          setTable();
        }
      };
      var go = function () { requestAnimationFrame(step); };
      var watch = ribbonOn ? document.querySelector('.haul__copy') : tableBox;
      var io5 = new IntersectionObserver(function (entries) {
        if (entries.some(function (en) { return en.isIntersecting; })) { io5.disconnect(); go(); }
      }, { threshold: ribbonOn ? 0.6 : 0.3 });
      io5.observe(watch);
    }
  }

  /* ---- About page: "What are you hungry for?" — each dish on the table opens its card.
          Back / next step through the menu; close, Esc or a click outside closes it. ---- */
  var pick = document.getElementById('pick');
  if (pick) {
    var haul = pick.closest('.haul');
    var items = Array.prototype.slice.call(document.querySelectorAll('.pick__menu > li'));
    var dishImg = pick.querySelector('.pick__dish img');
    var dishBox = pick.querySelector('.pick__dish');
    var card = pick.querySelector('.pick__card');
    var titleEl = pick.querySelector('.pick__title');
    var bodyEl = pick.querySelector('.pick__body');
    var nextLabel = pick.querySelector('.pick__next-label');
    var current = 0, opener = null;
    var replay = function (el) { el.classList.remove('is-new'); void el.offsetWidth; el.classList.add('is-new'); };
    var show = function (i) {
      current = (i + items.length) % items.length;
      var it = items[current];
      dishImg.src = 'assets/img/dish-' + it.getAttribute('data-dish') + '.svg';
      titleEl.textContent = it.querySelector('h4').textContent;
      bodyEl.innerHTML = '';
      it.querySelectorAll('p').forEach(function (p) { bodyEl.appendChild(p.cloneNode(true)); });
      nextLabel.textContent = it.getAttribute('data-next') || 'Next on the menu';
      replay(dishBox); replay(card);
    };
    var open = function (i, from) {
      opener = from || null;
      show(i);
      pick.hidden = false;
      haul.classList.add('is-picking');
      document.documentElement.classList.add('is-picking');
      pick.querySelector('.pick__close').focus({ preventScroll: true });
    };
    var close = function () {
      if (pick.hidden) return;
      pick.hidden = true;
      haul.classList.remove('is-picking');
      document.documentElement.classList.remove('is-picking');
      if (opener) opener.focus({ preventScroll: true });
    };
    document.querySelectorAll('.dish').forEach(function (b) {
      b.addEventListener('click', function () { open(parseInt(b.getAttribute('data-pick'), 10) || 0, b); });
    });
    pick.querySelectorAll('[data-pick-close]').forEach(function (b) { b.addEventListener('click', close); });
    pick.querySelectorAll('[data-pick-step]').forEach(function (b) {
      b.addEventListener('click', function () { show(current + parseInt(b.getAttribute('data-pick-step'), 10)); });
    });
    var me = pick.querySelector('[data-pick-me]');
    if (me) me.addEventListener('click', function () { opener = null; close(); });
    document.addEventListener('keydown', function (e) {
      if (pick.hidden) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight') show(current + 1);
      if (e.key === 'ArrowLeft') show(current - 1);
      if (e.key === 'Tab') {                       // keep keyboard focus inside the card
        var f = Array.prototype.slice.call(pick.querySelectorAll('button, a[href]'));
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
  }

  /* ---- Services: the bee buzzes across the honeycomb in reading order — I spy · with my · little · eye… —
          over the sleepy face and out to its spot by the "!!", where it keeps hovering (CSS) ---- */
  var comb = document.querySelector('.hive__comb');
  if (comb) {
    var bee = comb.querySelector('.hive__buzz');
    var land = function () { comb.classList.add('bee-out', 'bee-home'); if (bee) bee.style.transform = ''; };
    if (!bee || calm || !('IntersectionObserver' in window) || !window.requestAnimationFrame) {
      land();
    } else {
      var fly = function () {
        var box = comb.getBoundingClientRect();
        var at = function (el) {
          var r = el.getBoundingClientRect();
          return { x: r.left - box.left + r.width / 2, y: r.top - box.top + r.height / 2, w: r.width, h: r.height };
        };
        var rest = at(bee);                                     // where it ends up (its CSS spot)
        var cellW = comb.querySelector('.hex--1').getBoundingClientRect().width;
        // where it pauses in each cell (as a share of the cell's width and height): up above its word, in the
        // empty top part, so it never sits on the step name + question that show when a cell is tapped
        // (those fill the lower half) or on the little picture in the first cell (top middle)
        var words = [1, 2, 3, 4].map(function (i) { return comb.querySelector('.hex__label--' + i); });
        var SPOTS = [[0.82, 0.36], [0.64, 0.37], [0.29, 0.36], [0.42, 0.35]];
        var stops = SPOTS.map(function (s, i) {
          var H = comb.querySelector('.hex--' + (i + 1)).getBoundingClientRect();
          return { x: H.left - box.left + H.width * s[0], y: H.top - box.top + H.height * s[1] };
        });
        var face = at(comb.querySelector('.hex--5'));
        var pts = [{ x: -box.left - rest.w, y: stops[0].y - cellW * 0.4 }]      // comes in from the left edge of the screen
          .concat(stops)
          .concat([{ x: face.x, y: face.y - cellW * 0.3 }, { x: rest.x, y: rest.y }]);
        // smooth curve through the points (Catmull-Rom as cubic Béziers)
        var P = function (i) { return pts[Math.max(0, Math.min(pts.length - 1, i))]; };
        var bez = function (i, t) {
          var p0 = P(i), p1 = P(i + 1), a = P(i - 1), b = P(i + 2), u = 1 - t;
          var c1 = { x: p0.x + (p1.x - a.x) / 6, y: p0.y + (p1.y - a.y) / 6 };
          var c2 = { x: p1.x - (b.x - p0.x) / 6, y: p1.y - (b.y - p0.y) / 6 };
          return {
            x: u * u * u * p0.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * p1.x,
            y: u * u * u * p0.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * p1.y
          };
        };
        // legs between stops (the last one runs over the face and out to the side in one go)
        var legs = [[0], [1], [2], [3], [4, 5]].map(function (segs, n) {
          var samples = [], len = 0, prev = null;
          segs.forEach(function (s) {
            for (var j = 0; j <= 60; j++) {
              var p = bez(s, j / 60);
              if (prev) len += Math.hypot(p.x - prev.x, p.y - prev.y);
              samples.push({ x: p.x, y: p.y, l: len }); prev = p;
            }
          });
          return { s: samples, len: len, dur: 380 + len / cellW * 480, word: words[n] };
        });
        var DWELL = 340;
        var pointAt = function (leg, f) {
          var want = f * leg.len, s = leg.s, i = 1;
          while (i < s.length - 1 && s[i].l < want) i++;
          var a = s[i - 1], b = s[i], t = b.l > a.l ? (want - a.l) / (b.l - a.l) : 0;
          return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
        };
        var ease = function (t) { return -(Math.cos(Math.PI * t) - 1) / 2; };
        var leg = 0, legStart = null, dwellUntil = 0, last = null, face_ = 1, tilt = 0;
        var buzz = function (w) { if (!w) return; w.classList.remove('is-buzzed'); void w.offsetWidth; w.classList.add('is-buzzed'); };
        var place = function (p, speed) {
          if (last) {
            var vx = p.x - last.x, vy = p.y - last.y;
            if (Math.abs(vx) > 0.6) face_ += ((vx > 0 ? 1 : -1) - face_) * 0.2;               // turns round smoothly
            var lean = Math.max(-22, Math.min(22, Math.atan2(vy, Math.abs(vx) + 0.001) * 57.3 * 0.45));
            tilt += (lean * Math.min(1, speed) - tilt) * 0.2;                                 // leans into the climb / dive
          }
          last = p;
          bee.style.transform = 'translate(' + (p.x - rest.x).toFixed(1) + 'px,' + (p.y - rest.y).toFixed(1) + 'px) scaleX(' + face_.toFixed(3) + ') rotate(' + tilt.toFixed(2) + 'deg)';
        };
        place(legs[0].s[0], 0);
        comb.classList.add('bee-out');
        var inView = function (L) {             // is the end of this leg on screen? (on phones the cells run past the fold)
          var end = L.s[L.s.length - 1], y = comb.getBoundingClientRect().top + end.y;
          return y > 40 && y < window.innerHeight - 40;
        };
        var step = function (now) {
          if (legStart === null) legStart = now;
          if (now < dwellUntil) { requestAnimationFrame(step); return; }      // hovering at a word
          if (now - legStart < 20 && !inView(legs[leg])) {                     // waits there until you scroll on
            legStart = dwellUntil = now + 120; requestAnimationFrame(step); return;
          }
          var L = legs[leg], t = Math.min(1, (now - legStart) / L.dur), e = ease(t);
          var p = pointAt(L, e);
          // a little side-to-side wobble while flying, like a real bee
          var q = pointAt(L, Math.min(1, e + 0.01)), nx = -(q.y - p.y), ny = q.x - p.x, nl = Math.hypot(nx, ny) || 1;
          var wob = Math.sin(e * L.len / (cellW * 0.5) * Math.PI * 2) * cellW * 0.028 * Math.sin(Math.PI * t);
          place({ x: p.x + nx / nl * wob, y: p.y + ny / nl * wob }, Math.sin(Math.PI * t) * 2);
          if (t < 1) { requestAnimationFrame(step); return; }
          if (leg < legs.length - 1) {
            buzz(L.word);
            leg++; legStart = now + DWELL; dwellUntil = now + DWELL;
            requestAnimationFrame(step);
          } else {
            land();
          }
        };
        requestAnimationFrame(step);
      };
      var watch = new IntersectionObserver(function (entries) {
        if (!entries[0].isIntersecting) return;
        watch.disconnect();
        setTimeout(fly, 900);              // once the cells have risen into place
      }, { threshold: 0.35 });
      watch.observe(comb);
    }
  }

  /* ---- Services: "Read more" opens a service's detail points, "Read less" folds them away ---- */
  document.querySelectorAll('.svc__toggle').forEach(function (btn) {
    var item = btn.closest('.svc');
    var label = btn.querySelector('.svc__toggle-text');
    btn.addEventListener('click', function () {
      var open = !item.classList.contains('is-open');
      item.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (label) label.textContent = open ? 'Read less' : 'Read more';
    });
  });

  /* ---- Services: copy the email address ---- */
  document.querySelectorAll('.reach__copy').forEach(function (btn) {
    var note = btn.parentNode.querySelector('.reach__copied');
    var timer;
    btn.addEventListener('click', function () {
      var text = btn.getAttribute('data-copy');
      var done = function () {
        if (!note) return;
        note.textContent = 'Copied!';
        clearTimeout(timer);
        timer = setTimeout(function () { note.textContent = ''; }, 2000);
      };
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(done, function () { fallback(); });
      } else { fallback(); }
      function fallback() {
        var ta = document.createElement('textarea');
        ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); done(); } catch (e) { if (note) note.textContent = text; }
        document.body.removeChild(ta);
      }
    });
  });

  /* ---- Services + Contact: the enquiry form opens the visitor's email app with everything filled in
          (a static site has no server to post to; swap this for a form service when one is set up) ---- */
  document.querySelectorAll('.reach__form, .hello__form').forEach(function (reach) {
    var status = reach.querySelector('.reach__status');
    var label = reach.querySelector('[data-status-label]');   // Contact: short notes show on the button itself
    var send = label && label.closest('button');
    var idle = label ? label.textContent : '';
    var timer;
    var button = reach.querySelector('button[type="submit"]');
    var say = function (text, kind, ms) {        // ms: how long a note stays on the button (0 = until the next one)
      if (status) status.textContent = text;
      if (!label) return;
      label.textContent = text;
      send.setAttribute('data-note', kind);
      clearTimeout(timer);
      if (ms !== 0) timer = setTimeout(function () { label.textContent = idle; send.removeAttribute('data-note'); }, ms || 2600);
    };
    reach.addEventListener('input', function (e) { if (e.target.value.trim()) e.target.removeAttribute('aria-invalid'); });
    reach.addEventListener('submit', function (e) {
      e.preventDefault();
      var fields = Array.prototype.slice.call(reach.querySelectorAll('.reach__field'));
      var empty = fields.filter(function (f) { return !f.value.trim(); });
      fields.forEach(function (f) { if (f.value.trim()) f.removeAttribute('aria-invalid'); else f.setAttribute('aria-invalid', 'true'); });
      if (empty.length) {
        say(label ? 'Fill in all three' : 'Please fill in all three fields.', 'error');
        empty[0].focus();
        return;
      }
      if (button.disabled) return;
      // Sent through Web3Forms straight to contact@skatespheredesign.com — the visitor never leaves the page
      var data = {};
      new FormData(reach).forEach(function (v, k) { data[k] = typeof v === 'string' ? v.trim() : v; });
      if (data.botcheck) return;                                   // only a bot ticks the hidden box
      data.subject = (data.subject || 'New message from the Skatesphere website').replace('the Skatesphere website', data.name + ', via the website');
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.contact)) data.email = data.contact;   // so "Reply" goes straight to them
      button.disabled = true;
      say('Sending…', 'busy', 0);
      fetch(reach.action, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || !j.success) throw new Error(j.message || r.status); }); })
        .then(function () {
          reach.reset();
          say(label ? 'Sent! Talk soon' : 'Sent! We’ll get back to you soon.', 'ok', 5000);
        })
        .catch(function () {
          say(label ? 'Didn’t send, try again' : 'That didn’t go through. Please try again, or email contact@skatespheredesign.com.', 'error', 6000);
        })
        .then(function () { button.disabled = false; });
    });
  });

  /* ---- Contact: the skater does an ollie when you point at it (or tap it) ---- */
  document.querySelectorAll('.skater').forEach(function (sk) {
    if (calm) return;
    var jump = function () {
      if (sk.classList.contains('is-ollie')) return;
      if (document.documentElement.getAttribute('data-motion') === 'on' && sk.getAttribute('data-shown') !== 'true') return;   // still rolling in
      sk.classList.add('is-ollie');
    };
    sk.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') jump(); });
    sk.addEventListener('click', jump);
    sk.addEventListener('animationend', function (e) { if (e.animationName === 'skate-ollie') sk.classList.remove('is-ollie'); });
  });

  /* ---- Footer: "Let's Talk." types itself out behind a blinking orange caret,
          then the "We're good" underline draws ---- */
  if (!calm && 'IntersectionObserver' in window) {
    document.querySelectorAll('.footer__talk, .sendoff__title').forEach(function (h) {   // + Contact's "Happy Send-offs."
      var label = '', ink = document.createElement('span'), steps = [];
      ink.setAttribute('aria-hidden', 'true');
      Array.prototype.slice.call(h.childNodes).forEach(function (n) {
        if (n.nodeName === 'BR') { label += ' '; var br = document.createElement('br'); ink.appendChild(br); steps.push(br); }
        else if (n.nodeType === 3) {
          Array.prototype.forEach.call(n.textContent, function (ch) {
            label += ch;
            var c = document.createElement('span'); c.className = 'tc'; c.textContent = ch;
            ink.appendChild(c); steps.push(c);
          });
        }
      });
      if (!steps.length) return;
      var caret = document.createElement('span'); caret.className = 'type-caret';
      ink.insertBefore(caret, ink.firstChild);
      var sr = document.createElement('span'); sr.className = 'sr-only'; sr.textContent = label.replace(/\s+/g, ' ').trim();
      h.textContent = ''; h.appendChild(sr); h.appendChild(ink);

      var line = h.parentNode.querySelector('.scribble--footer, .sendoff__tag');   // its underline (or tagline) waits for the typing
      if (line) line.setAttribute('data-shown-by', 'type');

      var go = new IntersectionObserver(function (entries) {
        if (!entries[0].isIntersecting) return;
        go.disconnect();
        var i = 0;
        function next() {
          if (i >= steps.length) {
            h.removeAttribute('data-typing');
            if (line) line.setAttribute('data-shown', 'true');
            return;
          }
          var s = steps[i++];
          if (s.nodeName === 'BR') { ink.insertBefore(caret, s.nextSibling); setTimeout(next, 280); return; }
          s.classList.add('on');
          ink.insertBefore(caret, s.nextSibling);
          setTimeout(next, 85 + Math.random() * 70);   // a human rhythm, not a metronome
        }
        setTimeout(function () { h.setAttribute('data-typing', ''); next(); }, 550);   // caret blinks once, then the keys start
      }, { threshold: 0.6 });
      go.observe(h);
    });
  }

  /* ---- Work photos: hide each one until it has fully arrived, then fade it in over its blurred preview ---- */
  document.querySelectorAll('.work__media > img, .proj__hero > img, .proj__ph > img').forEach(function (img) {
    if (img.complete && img.naturalWidth) return;
    img.classList.add('is-loading');
    img.addEventListener('load', function () { img.classList.remove('is-loading'); }, { once: true });
  });

  /* ---- Works: each pair of tiles gives equal weight — pointing at the small tile swaps the two sizes.
          The swap follows the tile you're on (not the exact pixel), so the moving edges can't make it flicker. ---- */
  document.querySelectorAll('.works__grid').forEach(function (row) {
    var small = row.querySelector('.work--1'), big = row.querySelector('.work--2');
    if (!small || !big) return;
    var swap = function (on) { row.classList.toggle('is-swapped', on); };
    small.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') swap(true); });
    big.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') swap(false); });
    row.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') swap(false); });
    small.addEventListener('focus', function () { swap(true); });
    big.addEventListener('focus', function () { swap(false); });
    row.addEventListener('focusout', function (e) { if (!row.contains(e.relatedTarget)) swap(false); });
  });

  /* ---- Reveal on scroll: rows/tiles rise into place, orange underlines draw themselves ---- */
  var reveals = Array.prototype.filter.call(document.querySelectorAll('.reveal, .scribble, .draw, .cue'),   // .cue = just a start signal for a CSS animation   // .scribble = orange underlines, .draw = chalk drawings
    function (el) { return !el.hasAttribute('data-shown-by'); });
  if (reveals.length && !calm && 'IntersectionObserver' in window) {
    document.documentElement.setAttribute('data-motion', 'on');
    void document.body.offsetHeight;   // settle the hidden state first, so things already on screen still draw/slide in
    var io4 = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.setAttribute('data-shown', 'true'); io4.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.1 });
    reveals.forEach(function (el) { io4.observe(el); });
  }

  /* ---- Contact: "Give us a call" dials on a phone; a computer can't place the call, so there it opens WhatsApp ---- */
  var call = document.querySelector('.hello__call[data-whatsapp]');
  if (call && window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    call.href = call.getAttribute('data-whatsapp');
    call.target = '_blank';
    call.rel = 'noopener';
  }

  /* ---- Custom cursor (mouse / trackpad only): a blue dot with a dashed ring that trails behind it.
          The ring opens up over anything clickable, turns cream over blue sections, and steps aside for
          text fields so the normal text cursor shows there. Phones and tablets keep their own behaviour. ---- */
  (function () {
    if (!window.matchMedia || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    var root = document.createElement('div');
    root.className = 'cursor';
    root.setAttribute('aria-hidden', 'true');
    root.innerHTML = '<span class="cursor__ring"></span><span class="cursor__dot"></span>';
    document.body.appendChild(root);
    document.documentElement.classList.add('has-cursor');
    var dot = root.querySelector('.cursor__dot'), ring = root.querySelector('.cursor__ring');
    var x = -100, y = -100, rx = -100, ry = -100, raf = 0;
    var LAG = calm ? 1 : .18;                       // how quickly the ring catches up (1 = no trail)
    var CLICK = 'a, button, [role="button"], label, summary, select, [tabindex]:not([tabindex="-1"]), .hex, .about__photo--turn, .intro__dot, [data-cursor="hover"]';
    var TEXT = 'input:not([type="checkbox"]):not([type="radio"]):not([type="submit"]):not([type="button"]), textarea, [contenteditable="true"]';
    var shade = new WeakMap();
    var isBlue = function (s) {                     // our blue (#211FFE), solid or glass
      var m = /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/.exec(s);
      return !!m && +m[1] < 90 && +m[2] < 90 && +m[3] > 200 && (m[4] === undefined || +m[4] >= .45);
    };
    var onBlue = function (el) {                    // is the nearest painted background behind this element blue?
      if (shade.has(el)) return shade.get(el);
      var blue = false;
      for (var n = el; n && n.nodeType === 1; n = n.parentElement) {
        var cs = getComputedStyle(n), bg = cs.backgroundColor;
        if (/rgb\(33, 31, 254\)/.test(cs.backgroundImage)) { blue = true; break; }   // e.g. the footer's blue
        var a = /rgba\([^)]*,\s*([\d.]+)\)/.exec(bg);
        if (bg !== 'transparent' && (!a || +a[1] >= .45)) { blue = isBlue(bg); break; }
      }
      shade.set(el, blue);
      return blue;
    };
    var frame = function () {
      rx += (x - rx) * LAG; ry += (y - ry) * LAG;
      dot.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
      ring.style.transform = 'translate3d(' + rx + 'px,' + ry + 'px,0)';
      raf = (Math.abs(x - rx) > .1 || Math.abs(y - ry) > .1) ? requestAnimationFrame(frame) : 0;
    };
    window.addEventListener('mousemove', function (e) {
      x = e.clientX; y = e.clientY;
      if (!root.classList.contains('is-on')) { rx = x; ry = y; root.classList.add('is-on'); }
      if (!raf) raf = requestAnimationFrame(frame);
    }, { passive: true });
    document.addEventListener('mouseover', function (e) {
      var t = e.target && e.target.nodeType === 1 ? e.target : null;
      if (!t) return;
      root.classList.toggle('is-text', !!t.closest(TEXT));
      root.classList.toggle('is-hover', !!t.closest(CLICK));
      root.classList.toggle('is-light', onBlue(t));
    });
    document.documentElement.addEventListener('mouseleave', function () { root.classList.remove('is-on'); });
    window.addEventListener('mousedown', function () { root.classList.add('is-down'); });
    window.addEventListener('mouseup', function () { root.classList.remove('is-down'); });
    window.addEventListener('scroll', function () { shade = new WeakMap(); }, { passive: true });   // the menu bar turns to glass
  })();
});
