/* Stan's Journal: page behaviour.
   The same movement as the main page (js/stanley.js): one gliding scroll that
   settles onto full-screen sections, reveals as things come into view, a top
   bar that steps aside on the way down, and the back-to-top button. The three
   blocks below are taken from stanley.js as they are, so a change to the feel
   of one page should be made in both files.
   The pages are complete without this file; it only adds the movement. */
(function () {
  "use strict";
  var root = document.documentElement;
  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  // The screens the scroll settles on: the index's three, and an article's opening and closing screens.
  var SCREENS = "main > section:not([hidden]), main > article > section";

  /* ---------- keep reading: three entries in view, arrows for the rest ---------- */
  function carousels() {
    $$("[data-carousel]").forEach(function (box) {
      var track = $("[data-track]", box), prev = $("[data-prev]", box), next = $("[data-next]", box);
      if (!track || !prev || !next) return;
      var calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      function step() {
        var c = track.children[0];
        return c ? c.getBoundingClientRect().width + (parseFloat(getComputedStyle(track).columnGap) || 0) : track.clientWidth;
      }
      function update() {
        var max = track.scrollWidth - track.clientWidth;
        prev.disabled = track.scrollLeft <= 2;
        next.disabled = track.scrollLeft >= max - 2;
        box.classList.toggle("has-arrows", max > 2);
      }
      function go(dir) { track.scrollBy({ left: dir * step(), behavior: calm ? "auto" : "smooth" }); }
      prev.addEventListener("click", function () { go(-1); });
      next.addEventListener("click", function () { go(1); });
      track.addEventListener("scroll", update, { passive: true });
      window.addEventListener("resize", update);
      update();
    });
  }

  /* ---------- reveals, top bar ---------- */
  function motion() {
    var targets = $$(".reveal, .j-reveal");
    var pending = [];
    var io = null;
    function reveal(t) { t.classList.add("is-in"); if (io) io.unobserve(t); }
    if (!("IntersectionObserver" in window)) {
      targets.forEach(reveal);
    } else {
      io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) reveal(e.target); });
      }, { rootMargin: "0px 0px -6% 0px", threshold: 0.01 });
      targets.forEach(function (t) { io.observe(t); });
      pending = targets.slice();
    }

    var bar = $("[data-topbar]");
    // The top bar takes the ink of whichever section is under it.
    // Read from where the sections sit, so it is right in both directions and when the scroll rests exactly on an edge.
    var sections = $$(SCREENS);
    function tone(vh) {
      var line = vh * 0.03, light = false;
      for (var i = 0; i < sections.length; i++) {
        var r = sections[i].getBoundingClientRect();
        if (r.top <= line && r.bottom > line) { light = sections[i].classList.contains("tone-light"); break; }
      }
      bar.classList.toggle("on-light", light);
    }
    var lastY = window.scrollY;
    var drifting = [];
    if (drifting.length) root.classList.add("has-parallax");
    var ticking = false;
    function frame() {
      ticking = false;
      var y = window.scrollY, vh = window.innerHeight;
      if (bar) { bar.classList.toggle("is-hidden", y > lastY && y > vh * 0.6); tone(vh); }
      lastY = y;
      // Anything jumped over (a fast fling, an anchor link) is shown, not left hidden.
      if (pending.length) pending = pending.filter(function (t) {
        if (t.classList.contains("is-in")) return false;
        if (t.getBoundingClientRect().top < vh) { reveal(t); return false; }
        return true;
      });
      drifting.forEach(function (ph) {
        var r = ph.getBoundingClientRect();
        if (r.bottom < -100 || r.top > vh + 100) return;
        var p = (r.top + r.height / 2 - vh / 2) / (vh + r.height); // about -0.5..0.5
        ph.querySelector("img").style.setProperty("--py", (p * -7).toFixed(2) + "%");
      });
    }
    window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }, { passive: true });
    frame();
  }


  /* ---------- smooth scroll ----------
     Wheel, trackpad and keyboard scrolling all become one glide that eases
     into place. Always on, whatever the OS animation setting says; touch
     keeps the device's own momentum (it fires no wheel events). In-page links
     travel with a long ease-out. Paused while a dialog is open.
     Section snap: once a wheel or key scroll comes to rest with the next (or
     previous) section filling at least half the screen, a soft spring carries the page
     the rest of the way, picking up the glide's own speed so it never jolts. */
  var GLIDE = 5.2; // lower = longer, silkier glide
  var SNAP_SPRING = 5; // lower = slower, lazier settle into a section
  var SNAP_IDLE = 140; // ms of quiet input before deciding to snap
  function smoothScroll() {
    var target = window.scrollY, current = target, lastSet = target;
    var running = false, lastT = 0, tween = null, snap = null, vel = 0;
    function maxY() { return document.documentElement.scrollHeight - window.innerHeight; }
    function clamp(y) { return Math.max(0, Math.min(maxY(), y)); }
    // While the script drives the page, native scroll-snap (phones) stands aside.
    function gliding(on) { root.classList.toggle("is-gliding", on); if (!on && root.style.overflow) root.style.overflow = ""; }
    function stop() { running = false; tween = null; snap = null; vel = 0; target = current = window.scrollY; springK = SNAP_SPRING; gliding(false); }
    function tick(now) {
      if (!running) return;
      // Something else moved the page (scrollbar drag, keyboard, find): let it win.
      if (Math.abs(window.scrollY - lastSet) > 3 && now > graceUntil) { stop(); return; }
      var dt = Math.min(64, now - (lastT || now)) / 1000;
      lastT = now;
      if (tween) {
        var p = Math.min(1, (now - tween.start) / tween.dur);
        var e = p === 1 ? 1 : tween.ease ? tween.ease(p) : 1 - Math.pow(2, -10 * p); // default: ease-out expo
        current = tween.from + (tween.to - tween.from) * e;
        if (p === 1) { running = false; tween = null; target = current; }
      } else if (snap != null) {
        // Critically damped spring: starts from the current speed, eases in without overshoot.
        var acc = springK * springK * (snap - current) - 2 * springK * vel;
        vel += acc * dt;
        current += vel * dt;
        if (Math.abs(snap - current) < 1 && Math.abs(vel) < 20) {
          current = target = snap; snap = null; vel = 0; running = false;
        }
      } else {
        var prev = current;
        current += (target - current) * (1 - Math.exp(-dt * GLIDE));
        if (dt > 0) vel = (current - prev) / dt;
        if (Math.abs(target - current) < 0.25) { current = target; running = false; vel = 0; }
      }
      lastSet = Math.round(current);
      window.scrollTo(0, current);
      if (running) requestAnimationFrame(tick); else gliding(false);
    }
    function run() {
      if (running) return;
      running = true; lastT = 0; lastSet = window.scrollY; vel = 0;
      gliding(true);
      requestAnimationFrame(tick);
    }

    function glideBy(dy) {
      if (!running || tween || snap != null) { tween = null; snap = null; springK = SNAP_SPRING; target = current = window.scrollY; }
      target = clamp(target + dy);
      run();
      scheduleSnap(dy);
    }

    // Snap: after input goes quiet, look from where the glide will land. Going
    // down, settle on the next section once it fills at least half the screen;
    // going up, on the section above once it does. The snap only ever carries
    // the page further the way it was already moving (or eases it to a stop a
    // little early on a section edge it would have glided past): it never pulls
    // back against the scroll, so a short scroll is simply a short scroll.
    var snapTimer = 0, snapDir = 0;
    function scheduleSnap(dy) {
      if (!dy) return;
      snapDir = dy > 0 ? 1 : -1;
      clearTimeout(snapTimer);
      snapTimer = setTimeout(trySnap, SNAP_IDLE);
    }
    function trySnap() {
      if (tween || document.querySelector("dialog[open]")) return;
      var vh = window.innerHeight, half = vh / 2, now = window.scrollY;
      var land = running ? target : now, best = null, bestDist = Infinity;
      $$(SCREENS).forEach(function (s) {
        var r = s.getBoundingClientRect();
        var top = Math.round(r.top + now), rel = top - land, relBottom = top + r.height - land;
        var ok = false;
        if (snapDir > 0) {
          // Still ahead of where the page is now, and filling at least half the
          // screen at landing (or overshot by less than half a screen).
          ok = top > now + 0.5 && rel <= half && rel >= -half;
        } else {
          // Still above where the page is now; at landing, the section fills at
          // least half the screen (or was passed by less than half a screen).
          ok = top < now - 0.5 && rel > -vh && rel <= half && relBottom >= half;
        }
        if (ok && Math.abs(rel) < bestDist) { best = top; bestDist = Math.abs(rel); }
      });
      if (best == null) return;
      best = clamp(best);
      if (Math.abs(best - land) < 0.5) return;
      if (!running) run();
      snap = best;
    }
    function glideTo(y) { glideBy(clamp(y) - (running && !tween ? target : window.scrollY)); }

    // Wheel and trackpad. Touch screens never send wheel events, so phones keep native momentum.
    window.addEventListener("wheel", function (e) {
      if (e.ctrlKey || e.defaultPrevented || document.querySelector("dialog[open]")) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      e.preventDefault();
      var unit = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? window.innerHeight : 1;
      glideBy(e.deltaY * unit);
    }, { passive: false });

    // Keyboard: arrows, Page Up/Down, Space, Home/End glide too.
    window.addEventListener("keydown", function (e) {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || document.querySelector("dialog[open]")) return;
      var t = e.target;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (e.key === " " && t && t.closest && t.closest("button, a")) return;
      var page = window.innerHeight * 0.85;
      var dy = { ArrowDown: 120, ArrowUp: -120, PageDown: page, PageUp: -page, " ": e.shiftKey ? -page : page }[e.key];
      if (e.key === "Home") { e.preventDefault(); glideTo(0); return; }
      if (e.key === "End") { e.preventDefault(); glideTo(maxY()); return; }
      if (dy == null) return;
      e.preventDefault();
      glideBy(dy);
    });

    // Anchor links: a long, settling glide to the section.
    document.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#"]');
      if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return;
      var dest = a.getAttribute("href") === "#" ? null : document.getElementById(a.getAttribute("href").slice(1));
      if (!dest) return;
      e.preventDefault();
      var to = clamp(dest.getBoundingClientRect().top + window.scrollY);
      var dist = Math.abs(to - window.scrollY);
      tween = { from: window.scrollY, to: to, start: performance.now(), dur: Math.min(1800, 700 + dist * 0.35) };
      current = window.scrollY;
      running = false; run();
      if (history.replaceState) history.replaceState(null, "", a.getAttribute("href"));
      // Keyboard users land where they asked to go.
      if (!dest.hasAttribute("tabindex")) dest.setAttribute("tabindex", "-1");
      dest.focus({ preventScroll: true });
    });

    // Touch (phones, tablets): the moment the finger lifts, read how fast the
    // page was moving and predict where the swipe's momentum would come to rest.
    // If that is close to a section edge in the swipe's direction (the next
    // screen at least half in view), the page carries on from the finger's own
    // speed and settles onto the edge in one continuous, damped motion: no stop,
    // no pause, no second push. Otherwise the native momentum runs untouched.
    // It never pulls back against the swipe, and any new touch takes over.
    var coarse = window.matchMedia && window.matchMedia("(hover: none) and (pointer: coarse)");
    var TOUCH_SPRING = 4.2; // lower = softer, longer settle
    var MOMENTUM = 0.5; // seconds: how far a fling carries, as velocity x this (iOS and Android decay)
    var samples = [], lastDir = 0, graceUntil = 0, springK = SNAP_SPRING;
    function snapPoints() {
      var vh = window.innerHeight, pts = [];
      $$(SCREENS).forEach(function (s) {
        var r = s.getBoundingClientRect(), top = r.top + window.scrollY;
        if (r.height <= vh + 2) { pts.push(top - (vh - r.height) / 2); return; } // fits: centred on the screen
        pts.push(top); // taller than the screen: its start at the top...
        pts.push(top + r.height - vh); // ...or its end on the screen's bottom
      });
      return pts.map(clamp);
    }
    function sample() {
      var t = performance.now(), y = window.scrollY, last = samples[samples.length - 1];
      if (last && y !== last.y) lastDir = y > last.y ? 1 : -1;
      samples.push({ t: t, y: y });
      while (samples.length > 2 && t - samples[0].t > 100) samples.shift();
    }
    function release() {
      if (running || document.querySelector("dialog[open]")) return;
      sample();
      var first = samples[0], last = samples[samples.length - 1];
      var v = last && first && last.t - first.t > 8 ? (last.y - first.y) / ((last.t - first.t) / 1000) : 0; // px/s
      var dir = v > 40 ? 1 : v < -40 ? -1 : lastDir;
      if (!dir) return;
      var y = window.scrollY, land = clamp(y + v * MOMENTUM), reach = window.innerHeight * 0.5;
      var best = null, bestD = Infinity;
      snapPoints().forEach(function (p) {
        if ((p - y) * dir <= 1) return; // only ahead, in the swipe's direction
        var d = Math.abs(p - land);
        if (d <= reach && d < bestD) { best = p; bestD = d; }
      });
      if (best == null) return;
      // Start from the finger's speed, capped so the spring can never overshoot.
      var dist = Math.max(1, Math.abs(best - y));
      springK = Math.min(11, Math.max(TOUCH_SPRING, Math.abs(v) / dist));
      var speed = Math.min(Math.abs(v), springK * dist);
      snap = best; current = target = y; tween = null;
      // Stop the browser's own momentum before it starts, so the two never fight
      // (iOS keeps flinging otherwise). Released the moment the settle ends or a finger lands.
      root.style.overflow = "hidden";
      graceUntil = performance.now() + 160; // native momentum may still nudge the first frames
      run();
      vel = dir * speed;
    }
    if (coarse && coarse.matches) {
      window.addEventListener("touchstart", function () { samples = []; if (running) stop(); sample(); }, { passive: true });
      window.addEventListener("touchmove", sample, { passive: true });
      window.addEventListener("scroll", function () { if (!running) sample(); }, { passive: true });
      window.addEventListener("touchend", release, { passive: true });
    }

    // Back to top: appears once the opening is
    // behind you, and carries the page home on the same long, settling glide.
    var toTop = $("[data-to-top]");
    if (toTop) {
      var shown = false;
      var checkTop = function () {
        var on = window.scrollY > window.innerHeight * 0.9;
        if (on === shown) return;
        shown = on;
        toTop.classList.toggle("is-shown", on);
        toTop.setAttribute("aria-hidden", on ? "false" : "true");
        toTop.tabIndex = on ? 0 : -1;
      };
      window.addEventListener("scroll", checkTop, { passive: true });
      checkTop();
      toTop.addEventListener("click", function () {
        var from = window.scrollY;
        if (running) stop();
        tween = { from: from, to: 0, start: performance.now(), dur: Math.min(1800, 800 + from * 0.12) };
        current = from; run();
        var opening = $("[data-opening]");
        if (opening) { if (!opening.hasAttribute("tabindex")) opening.setAttribute("tabindex", "-1"); opening.focus({ preventScroll: true }); }
      });
    }

    root.classList.add("has-smooth-scroll");
  }


  /* ---------- background image warm-up ----------
     Once the opening has fully loaded, quietly fetch and decode every
     lazy image further down the page, top to bottom, a few at a time. The
     reveals still play as before, but the pictures are already there when
     they fade in, instead of arriving mid-scroll. Skipped on Save-Data. */
  function warmImages() {
    var conn = navigator.connection;
    if (conn && conn.saveData) return;
    var queue = $$("img[loading='lazy']");
    var active = 0, MAX = 3;
    function next() {
      while (active < MAX && queue.length) {
        (function (img) {
          active++;
          var done = function () {
            img.removeEventListener("load", onLoad);
            img.removeEventListener("error", done);
            active--; next();
          };
          var onLoad = function () {
            var d = img.decode ? img.decode().catch(function () {}) : Promise.resolve();
            d.then(done);
          };
          if (img.complete && img.naturalWidth) { onLoad(); return; }
          img.addEventListener("load", onLoad);
          img.addEventListener("error", done);
          img.loading = "eager"; // starts the fetch now, with the same srcset choice
        })(queue.shift());
      }
    }
    var idle = window.requestIdleCallback || function (cb) { return setTimeout(cb, 200); };
    function start() { idle(next, { timeout: 1500 }); }
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
  }


  smoothScroll();
  // the opening screen (journal index) fades in the way the main page's does
  requestAnimationFrame(function () { root.classList.add("is-ready"); });
  motion();
  warmImages();
  carousels();
})();
