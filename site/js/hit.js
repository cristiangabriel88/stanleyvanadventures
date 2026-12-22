/* Stanley Van Adventures: anonymous visit statistics.
   No cookies, nothing stored on the device, no third parties. One page view is
   kept in memory and sent once, as the visitor leaves or switches away, to
   /api/hit (netlify/functions/hit.mts). Switching back and leaving again
   resends the same record, which replaces the first.
   It never runs on the author's devices ("Leave out this device" on /stats/),
   in automated browsers, or off the real site. See /privacy/ for the details. */
(function () {
  "use strict";
  var loc = location;
  var real = loc.hostname === "stanleyvanadventures.com" || loc.host === "localhost:8888";
  try { if (localStorage.getItem("sva:mine") === "1") real = false; } catch (e) { /* storage blocked */ }
  if (!real || navigator.webdriver || !navigator.sendBeacon) return;

  var started = Date.now(), lastInput = started, active = 0;
  var hex = function (n) { var a = new Uint8Array(n); crypto.getRandomValues(a); return Array.prototype.map.call(a, function (b) { return ("0" + b.toString(16)).slice(-2); }).join(""); };
  var q = new URLSearchParams(loc.search);
  var ref = "";
  try { var r = document.referrer && new URL(document.referrer); if (r && r.host !== loc.host) ref = r.hostname.replace(/^www\./, ""); } catch (e) { /* bad referrer */ }
  var w = innerWidth;
  var now = new Date();

  var v = {
    id: hex(12),
    p: loc.pathname,
    nf: document.documentElement.hasAttribute("data-404") ? loc.pathname : "",
    r: ref,
    us: q.get("utm_source") || q.get("ref") || "",
    um: q.get("utm_medium") || "",
    uc: q.get("utm_campaign") || "",
    l: (navigator.language || "").slice(0, 2).toLowerCase(),
    t: matchMedia("(pointer: coarse)").matches,
    w: w < 480 ? "xs" : w < 768 ? "s" : w < 1024 ? "m" : w < 1440 ? "l" : "xl",
    dk: matchMedia("(prefers-color-scheme: dark)").matches,
    h: now.getHours(),
    wd: now.getDay(),
    s: 0, sc: 0, ld: 0,
    sec: [], st: [], o: [], fm: [], snd: false,
  };
  var add = function (list, x) { if (x && list.indexOf(x) < 0 && list.length < 40) list.push(x); };

  // engaged time: 5 s ticks while the tab is visible and was touched in the last 2 minutes
  ["pointerdown", "pointermove", "keydown", "wheel", "touchstart", "scroll"].forEach(function (e) {
    addEventListener(e, function () { lastInput = Date.now(); }, { passive: true });
  });
  setInterval(function () {
    if (document.visibilityState === "visible" && Date.now() - lastInput < 120000) active += 5;
  }, 5000);

  // how far down the page
  var depth = function () {
    var h = document.documentElement.scrollHeight - innerHeight;
    var p = h > 0 ? Math.round((100 * scrollY) / h) : 100;
    if (p > v.sc) v.sc = Math.min(100, p);
  };
  addEventListener("scroll", depth, { passive: true });

  // which parts of the page were actually seen
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        var s = e.target;
        add(v.sec, s.id || (s.classList.contains("opening") ? "opening" : s.classList.contains("closing") ? "closing" : ""));
        io.unobserve(s);
      });
    }, { threshold: 0.35 });
    document.querySelectorAll("main > section").forEach(function (s) { io.observe(s); });
  }

  // what was opened or followed
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("a, button");
    if (!t) return;
    var out = t.getAttribute("data-out");
    if (out) add(v.o, out);
    if (t.hasAttribute("data-frame")) {
      var s = (window.STANLEY && window.STANLEY.stills || [])[+t.getAttribute("data-frame")];
      if (s) add(v.st, s.slug);
    }
    if (t.classList.contains("frame-src")) {
      var m = /[?&]v=([\w-]{11})/.exec(t.href);
      add(v.o, "film-moment");
      if (m) add(v.fm, m[1]);
    }
    if (t.classList.contains("cinema-yt")) add(v.o, "youtube-film");
    if (t.hasAttribute("data-hero-sound") || t.classList.contains("rec-toggle")) v.snd = true;
  }, true);

  var sent = 0;
  var send = function () {
    depth();
    v.s = Math.min(active, Math.round((Date.now() - started) / 1000));
    if (!v.ld) {
      var n = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
      if (n && n.loadEventEnd > 0) v.ld = Math.round(n.loadEventEnd);
    }
    // nothing new since the last copy: save the request
    var body = JSON.stringify(v);
    if (body === sent) return;
    sent = body;
    try { navigator.sendBeacon("/api/hit", body); } catch (e) { /* never in the way */ }
  };
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") send(); });
  addEventListener("pagehide", send);
})();
