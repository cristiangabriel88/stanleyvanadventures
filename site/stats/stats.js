/* The author's statistics (/stats/): asks for the passphrase, fetches the days from /api/stats
   (netlify/functions/stats.mts) and shows what they add up to. Every value here started in a stranger's
   browser, so it only ever reaches the page as text. */
(function () {
  "use strict";
  var KEY = "sva:stats-key", MINE = "sva:mine";
  var $ = function (id) { return document.getElementById(id); };
  var DATA = window.STANLEY || {};

  function el(tag, cls) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    for (var i = 2; i < arguments.length; i++) if (arguments[i] != null) e.append(arguments[i]);
    return e;
  }
  var pct = function (n, of) { return (of ? Math.round((100 * n) / of) : 0) + "%"; };
  var fmt = function (n) { return n.toLocaleString("en-GB"); };
  var secs = function (s) { return s < 60 ? Math.round(s) + " s" : s < 3600 ? (s / 60).toFixed(1) + " min" : (s / 3600).toFixed(1) + " h"; };
  var words = function (s) { s = String(s).replace(/[-_]+/g, " ").trim(); return s ? s[0].toUpperCase() + s.slice(1) : "Not known"; };
  var dayName = function (d) { return new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short" }); };
  var today = function () { return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest" }).format(new Date()); };
  var addDays = function (d, n) { var x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  var regions, langs;
  try { regions = new Intl.DisplayNames(["en"], { type: "region" }); langs = new Intl.DisplayNames(["en"], { type: "language" }); } catch (e) { /* old browser */ }
  var country = function (c) { if (c === "??") return "Not known"; try { return regions ? regions.of(c) : c; } catch (e) { return c; } };
  var language = function (l) { if (l === "??") return "Not known"; try { return langs ? langs.of(l) : l; } catch (e) { return l; } };
  var film = function (id) {
    var f = (DATA.films || []).filter(function (x) { return x.id === id; })[0];
    return f ? (f.short || f.title) : (DATA.sources || {})[id] || id;
  };

  var tip = $("tip");
  function hover(e, text) {
    e.addEventListener("pointermove", function (v) {
      tip.textContent = text; tip.style.display = "block";
      tip.style.left = Math.max(8, Math.min(v.clientX + 12, innerWidth - tip.offsetWidth - 8)) + "px";
      tip.style.top = Math.max(8, v.clientY - tip.offsetHeight - 10) + "px";
    });
    e.addEventListener("pointerleave", function () { tip.style.display = "none"; });
  }
  function part(title, sub) {
    var s = el("section", "", el("h2", "", title), el("p", "quiet", sub));
    for (var i = 2; i < arguments.length; i++) s.append(arguments[i]);
    return s;
  }

  /** rows: [name, count, note?]. One line each over a gauge measured against `of`. */
  function bars(rows, of, show) {
    show = show || 10;
    if (!of || !rows.length) return el("p", "quiet", "Nothing yet.");
    var box = el("div");
    rows.slice(0, show).forEach(function (r) {
      var lit = el("b"); lit.style.width = Math.min(100, (100 * r[1]) / of) + "%";
      var row = el("div", r[1] ? "bar" : "bar none", el("div", "", el("span", "n", r[0]), el("span", "v", fmt(r[1])), el("span", "p", pct(r[1], of))), el("i", "", r[1] ? lit : null));
      hover(row, r[0] + ": " + fmt(r[1]) + " of " + fmt(of) + (r[2] ? ". " + r[2] : ""));
      box.append(row);
    });
    if (rows.length > show) box.append(el("p", "quiet", "and " + (rows.length - show) + " more"));
    return box;
  }
  /** A tally {key: n} as rows, largest first, names made readable by `name`. */
  var rows = function (c, name) {
    return Object.keys(c || {}).map(function (k) { return [name ? name(k) : k, c[k]]; }).sort(function (a, b) { return b[1] - a[1]; });
  };
  /** Rows in a fixed order (sections, buckets, hours): every one shown, even at zero. */
  var ordered = function (c, keys, name) { return keys.map(function (k) { return [name ? name(k) : k, (c || {})[k] || 0]; }); };

  /** Adds the days together: numbers summed, tallies merged. */
  function total(days) {
    var t = {};
    days.forEach(function (d) {
      Object.keys(d).forEach(function (k) {
        if (k === "day") return;
        if (typeof d[k] === "number") t[k] = (t[k] || 0) + d[k];
        else { var c = t[k] || (t[k] = {}); Object.keys(d[k]).forEach(function (kk) { c[kk] = (c[kk] || 0) + d[k][kk]; }); }
      });
    });
    return t;
  }

  /** Visitors and views per day (per week beyond 100 days). */
  function daily(days, from, to) {
    var by = {}; days.forEach(function (d) { by[d.day] = d; });
    var weekly = (new Date(to) - new Date(from)) / 864e5 > 100;
    var list = [];
    for (var d = from; d <= to;) {
      var v = 0, p = 0, start = d;
      for (var i = 0; i < (weekly ? 7 : 1) && d <= to; i++) { if (by[d]) { v += by[d].visitors; p += by[d].views; } d = addDays(d, 1); }
      list.push([start, v, p]);
    }
    var top = Math.max(1, Math.max.apply(null, list.map(function (x) { return x[2]; })));
    var box = el("div", "cols");
    list.forEach(function (x) {
      var a = el("span"); a.style.height = (100 * x[1]) / top + "%";
      var b = el("span", "views"); b.style.height = (100 * x[2]) / top + "%";
      var col = el("div", "", x[1] ? a : null, x[2] ? b : null);
      hover(col, (weekly ? "The week of " : "") + dayName(x[0]) + ": " + fmt(x[1]) + " visitors, " + fmt(x[2]) + " views");
      box.append(col);
    });
    var legend = el("p", "quiet", "At most " + fmt(top) + " views in a " + (weekly ? "week" : "day"));
    legend.append(el("i", "key"), "visitors", el("i", "key views"), "views");
    return part(weekly ? "Each week" : "Each day", "", box, el("div", "ends quiet", el("span", "", dayName(list[0][0])), el("span", "", "today")), legend);
  }

  /** The hours of the day as small columns. */
  function hours(c) {
    var top = 1, h = [];
    for (var i = 0; i < 24; i++) { var k = String(i).padStart(2, "0"); h.push([k, (c || {})[k] || 0]); top = Math.max(top, h[i][1]); }
    var box = el("div", "cols short");
    h.forEach(function (x) {
      var s = el("span"); s.style.height = (100 * x[1]) / top + "%";
      var col = el("div", "", x[1] ? s : null); hover(col, x[0] + ":00 to " + x[0] + ":59 (their local time): " + fmt(x[1]));
      box.append(col);
    });
    return el("div", "", box, el("div", "ends quiet", el("span", "", "midnight"), el("span", "", "noon"), el("span", "", "23:00")));
  }

  var SECTIONS = [["opening", "The opening"], ["intro", "Introduction"], ["studio", "The travelling studio"], ["films", "Selected films"], ["still-frames", "Still Frames"], ["colour", "Colour & Light"], ["sound", "The Sound of Places"], ["process", "Beyond the frame"], ["closing", "The closing"]];
  var OUTS = { subscribe: "Subscribe button", youtube: "YouTube channel", "youtube-film": "A film on YouTube (player)", "film-moment": "A still's moment in its film", instagram: "Instagram", email: "Email", portfolio: "More of my work (portfolio)" };
  var TIMES = ["0-9 s", "10-29 s", "30-59 s", "1-3 min", "3-10 min", "10+ min"];
  var LOADS = ["under 1 s", "1-2 s", "2-4 s", "over 4 s"];
  var WIDTHS = { xs: "Under 480 px", s: "480 to 767 px", m: "768 to 1023 px", l: "1024 to 1439 px", xl: "1440 px and wider" };
  var WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  /** The median from the engaged-time buckets: the bucket the middle view falls in. */
  function medianBucket(c, n) {
    var seen = 0;
    for (var i = 0; i < TIMES.length; i++) { seen += (c || {})[TIMES[i]] || 0; if (seen >= n / 2) return TIMES[i]; }
    return "–";
  }

  var range = "30", got = null;
  function drawFilters() {
    $("filters").replaceChildren.apply($("filters"), [["1", "today"], ["7", "7 days"], ["30", "30 days"], ["90", "90 days"], ["365", "a year"], ["0", "all time"]].map(function (o) {
      var b = el("button", "", o[1]);
      b.type = "button"; b.setAttribute("aria-pressed", String(range === o[0]));
      b.addEventListener("click", function () { range = o[0]; drawFilters(); load(); });
      return b;
    }));
  }

  function draw() {
    var body = $("body"), to = got.today;
    var from = +range ? addDays(to, 1 - +range) : got.first;
    var days = got.days.filter(function (d) { return d.day >= from; });
    var t = total(days), N = t.views || 0;
    if (!N) { var p = part("No one yet", "Visits appear here a moment after someone leaves a page."); p.style.marginTop = "2.6rem"; body.replaceChildren(p); return; }
    var sec = t.section || {}, out = t.out || {};
    var clicks = Object.keys(out).reduce(function (a, k) { return a + out[k]; }, 0);
    var sum = function (v, name, note) { return el("div", "", el("b", "", v), el("span", "", name), el("p", "quiet", note)); };
    var bounce = N - (t.engaged || 0);

    body.replaceChildren(
      el("div", "sums",
        sum(fmt(t.visitors || 0), "visitors", "different people each day, added up"),
        sum(fmt(N), "page views", (t.visitors ? (N / t.visitors).toFixed(1) : "0") + " per visitor"),
        sum(medianBucket(t.timeB, N), "typical time", "engaged, half stay longer · average " + secs((t.time || 0) / N)),
        sum(pct(t.engaged || 0, N), "stayed a while", fmt(bounce) + " left within 10 s"),
        sum(pct(sec.closing || 0, N), "saw the end", "reached the closing screen"),
        sum(fmt(out.subscribe || 0), "subscribe clicks", fmt(clicks) + " clicks out in all")),
      daily(days, from, to),
      el("div", "grid",
        part("How far they got", "Of " + fmt(N) + " views, how many saw each part of the page", bars(SECTIONS.filter(function (s) { return sec[s[0]] || ["films", "colour", "sound"].indexOf(s[0]) < 0; }).map(function (s) { return [s[1], sec[s[0]] || 0]; }), N, 12)),
        part("How far they scrolled", "The furthest point, in quarters of the page", bars(ordered(t.scroll, ["0", "25", "50", "75", "100"], function (k) { return k === "100" ? "To the bottom" : k === "0" ? "Barely scrolled" : "At least " + k + "%"; }), N)),
        part("Time spent", "Engaged time: the tab visible and in use", bars(ordered(t.timeB, TIMES), N)),
        part("Where they went next", "Clicks out of the site", bars(rows(out, function (k) { return OUTS[k] || k; }), N)),
        part("Where they came from", "The site that sent them, or direct", bars(rows(t.ref), N, 15)),
        part("Campaigns", "Links tagged source / medium / campaign (?utm_source=... or ?ref=...)", bars(rows(t.utm), N)),
        part("Countries", "Where they were", bars(rows(t.country, country), N, 15)),
        part("Languages", "Their browser's language", bars(rows(t.lang, language), N)),
        part("Devices", "Phone, tablet or computer", bars(rows(t.device), N)),
        part("Browsers", "", bars(rows(t.browser), N)),
        part("Systems", "", bars(rows(t.os), N)),
        part("Screen widths", "The window, in CSS pixels", bars(Object.keys(WIDTHS).map(function (k) { return [WIDTHS[k], (t.width || {})[k] || 0]; }), N)),
        part("Hour of day", "When they visit, in their own time", hours(t.hour)),
        part("Day of the week", "", bars(ordered(t.weekday, WEEK), N, 7)),
        part("Still frames opened", "Photographs looked at full size", bars(rows(t.still, words), N, 15)),
        part("Moments followed", "Stills whose film moment was opened on YouTube", bars(rows(t.moment, film), N)),
        part("Pages", "Views of each page", bars(rows(t.path), N)),
        part("Not found", "Missing pages people (not bots) landed on", bars(rows(t.notfound), N)),
        part("Load time", "Until the page had fully loaded", bars(ordered(t.load, LOADS), N)),
        part("Look and sound", "", bars([["Dark mode", (t.theme || {}).dark || 0], ["Light mode", (t.theme || {}).light || 0], ["Played a sound", t.sound || 0]], N)))
    );
  }

  // ---- the passphrase
  function ask(msg) { $("page").hidden = true; $("login").hidden = false; $("msg").textContent = msg || ""; $("key").focus(); }
  function load() {
    var key = localStorage.getItem(KEY);
    if (!key) { ask(); return; }
    var from = +range ? addDays(today(), 1 - +range) : "";
    fetch("/api/stats?from=" + from, { headers: { "x-stats-key": encodeURIComponent(key) } }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (res.status === 401) localStorage.removeItem(KEY);
        if (!res.ok || !data.days) {
          ask(data.error || (res.status === 404 ? "The statistics functions were not uploaded (use npm run upload)." : res.status === 429 ? "Too many tries. Wait a minute." : "The server answered " + res.status + ". Try again."));
          return;
        }
        got = data;
        $("login").hidden = true; $("page").hidden = false;
        draw();
      });
    }).catch(function () { ask("The statistics could not be reached. Try again."); });
  }
  $("login").addEventListener("submit", function (e) { e.preventDefault(); var k = $("key"); localStorage.setItem(KEY, k.value); k.value = ""; load(); });
  var mine = $("mine");
  mine.checked = localStorage.getItem(MINE) === "1";
  mine.addEventListener("change", function () { if (mine.checked) localStorage.setItem(MINE, "1"); else localStorage.removeItem(MINE); });
  $("out").addEventListener("click", function () { localStorage.removeItem(KEY); ask(); });
  drawFilters();
  load();
})();
