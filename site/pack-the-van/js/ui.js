/* Pack the Van: menus, the tray, and everything that is not the van. */
(function () {
  "use strict";
  const PTV = window.PTV, G = PTV.game, ITEMS = PTV.ITEMS, V = PTV.VAN, Pix = PTV.Pix;
  const UI = (PTV.ui = {});
  const $ = (id) => document.getElementById(id);
  const SITE = "https://stanleyvanadventures.com", YT = "https://www.youtube.com/@stanley_van_adventures";

  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    for (const k in attrs || {}) {
      const v = attrs[k];
      if (k === "class") e.className = v; else if (k === "html") e.innerHTML = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else if (v !== false && v !== null && v !== undefined) e.setAttribute(k, v === true ? "" : v);
    }
    for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) e.append(kid.nodeType ? kid : document.createTextNode(kid));
    return e;
  }
  /* a sprite as a crisp <canvas>, scaled by whole numbers */
  function sprite(src, scale, cls) {
    const s = typeof src === "string" ? PTV.spr(src) : src, c = PTV.mk(s.width, s.height);
    c.getContext("2d").drawImage(s, 0, 0);
    c.style.width = s.width * scale + "px"; c.style.height = s.height * scale + "px";
    c.className = "px " + (cls || "");
    return c;
  }

  /* ---------- pixel icons and frames ---------- */
  const ICON = {
    menu: (p, c) => { p.r(1, 2, 10, 2, c); p.r(1, 5, 10, 2, c); p.r(1, 8, 10, 2, c); },
    undo: (p, c) => { p.ps(c, 1, 4, 2, 3, 2, 4, 2, 5, 3, 2, 3, 3, 3, 4, 3, 5, 3, 6); p.r(4, 3, 4, 2, c); p.ps(c, 8, 4, 9, 4, 9, 5, 10, 5, 10, 6, 10, 7, 9, 7, 9, 8, 8, 8); p.r(4, 9, 5, 2, c); p.p(8, 9, c); },
    plus: (p, c) => { p.r(5, 2, 2, 8, c); p.r(2, 5, 8, 2, c); },
    minus: (p, c) => { p.r(2, 5, 8, 2, c); },
    hint: (p, c) => { p.e(3, 0, 6, 7, c); p.r(4, 7, 4, 2, c); p.r(5, 10, 2, 1, c); p.p(4, 2, "rgba(0,0,0,0)"); p.clr(5, 2, 1, 2); },
    rotate: (p, c) => { p.eo(1, 2, 9, 9, c); p.eo(2, 3, 7, 7, c); p.clr(5, 0, 7, 6); p.ps(c, 5, 2, 5, 3, 6, 1, 6, 2, 6, 3, 6, 4, 7, 2, 7, 3, 8, 3, 7, 0, 7, 1, 7, 4, 7, 5, 8, 2, 8, 4, 9, 3); },
    close: (p, c) => { for (let i = 0; i < 8; i++) { p.r(2 + i, 2 + i, 2, 1, c); p.r(8 - i, 2 + i, 2, 1, c); } },
    check: (p, c) => { p.ps(c, 1, 6, 2, 6, 2, 7, 3, 7, 3, 8, 4, 8, 4, 9, 5, 8, 5, 7, 6, 7, 6, 6, 7, 6, 7, 5, 8, 5, 8, 4, 9, 4, 9, 3, 10, 3, 4, 7, 5, 9, 2, 5); },
    lock: (p, c) => { p.eo(3, 0, 6, 8, c); p.clr(0, 5, 12, 7); p.r(2, 5, 8, 6, c); p.clr(5, 7, 2, 2); },
    dot: (p, c) => { p.e(3, 3, 6, 6, c); },
    ring: (p, c) => { p.eo(3, 3, 6, 6, c); },
    back: (p, c) => { p.ps(c, 2, 5, 3, 4, 3, 5, 3, 6, 4, 3, 4, 4, 4, 5, 4, 6, 4, 7, 5, 2, 5, 3, 5, 7, 5, 8); p.r(5, 4, 5, 3, c); },
  };
  const iconCache = {};
  function icon(name, color, scale) {
    const key = name + color;
    if (!iconCache[key]) { const p = new Pix(12, 12); (ICON[name === "redo" ? "undo" : name])(p, color); if (name === "redo") { const f = new Pix(12, 12); f.g.translate(12, 0); f.g.scale(-1, 1); f.g.drawImage(p.c, 0, 0); iconCache[key] = f.c; } else iconCache[key] = p.c; }
    return sprite(iconCache[key], scale || 2, "icon");
  }
  function frames() {
    const set = (name, p) => document.documentElement.style.setProperty(name, "url(" + p.c.toDataURL() + ")");
    const frame = (fill, hi, lo, lip, lipH) => {
      const p = new Pix(16, 16 + lipH);
      p.rr(0, 0, 16, 16 + lipH, "ink", 2); p.rr(1, 1, 14, 14 + lipH, lip, 1); p.rr(1, 1, 14, 14, fill, 1);
      p.h(2, 1, 12, hi); p.v(1, 2, 12, hi); p.h(2, 14, 12, lo); p.v(14, 2, 12, lo);
      return p;
    };
    set("--f-panel", frame("c4", "#ffffff", "c3", "c2", 2));
    set("--f-btn", frame("t3", "t4", "t2", "t1", 3));
    set("--f-btn-down", frame("t2", "t3", "t1", "t1", 1));
    set("--f-btn2", frame("c4", "#ffffff", "c3", "c2", 3));
    set("--f-btn2-down", frame("c3", "c4", "c2", "c2", 1));
    set("--f-gold", frame("y3", "y4", "y2", "y1", 3));
    set("--f-chip", frame("ink2", "#5a4660", "ink", "ink", 0));
    const w = new Pix(96, 48); V.wood(w, 0, 0, 96, 48, 5, ["w3", "w2", "w4", "w1"]);
    for (const y of [0, 16, 32]) { w.h(0, y, 96, "w1"); w.h(0, y + 1, 96, "w4"); } w.v(30, 0, 16, "w1"); w.v(70, 16, 16, "w1"); w.v(12, 32, 16, "w1"); w.v(54, 32, 16, "w1");
    set("--wood", w);
  }

  /* ---------- logo ---------- */
  function logo() {
    const t = PTV.pixText("Pack the Van", "#fbf4de", 16);
    const p = new Pix(t.width + 34, 30, 0);
    const sh = PTV.pixText("Pack the Van", "#0e5f70", 16), ink = PTV.pixText("Pack the Van", "#241a2c", 16);
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1], [0, 2], [1, 2], [-1, 2], [2, 2], [2, 1], [0, 3], [1, 3], [2, 3]]) p.g.drawImage(ink, 3 + dx, 2 + dy);
    p.g.drawImage(sh, 4, 4); p.g.drawImage(sh, 3, 4); p.g.drawImage(t, 3, 2);
    const y = 25; p.r(2, y - 1, t.width + 4, 5, "ink"); p.r(3, y, t.width + 2, 3, "u2"); p.h(3, y, t.width + 2, "u3");
    const d = [[0, 8, 5, "p2"], [7, 3, 4, "t5"], [5, 14, 3, "g7"], [12, 10, 4, "p3"], [14, 1, 3, "p2"], [17, 16, 5, "t4"], [19, 7, 3, "g7"]];
    for (const [x, yy, s, c] of d) { p.e(t.width + 8 + x, yy, s + 2, s + 2, "ink"); p.e(t.width + 9 + x, yy + 1, s, s, c); }
    return p.c;
  }
  UI.logo = logo;

  /* ---------- screens ---------- */
  let screen = "title";
  UI.show = function (name) {
    screen = name;
    for (const s of document.querySelectorAll(".screen")) s.hidden = s.id !== "scr-" + name;
    $("hud").hidden = name !== "hud";
    document.body.dataset.screen = name;
    UI.measure();
    const first = document.querySelector("#scr-" + name + " [data-focus]"); if (first && matchMedia("(pointer:fine)").matches) first.focus({ preventScroll: true });
  };
  UI.measure = function () {
    scorePos = null;
    const hud = !$("hud").hidden;
    G.inset.top = hud ? $("topbar").getBoundingClientRect().bottom : 0;
    G.inset.bottom = hud ? window.innerHeight - $("bottom").getBoundingClientRect().top : 0;
    const rp = document.querySelector("#result:not([hidden]) .result"); if (hud && rp) G.inset.bottom = rp.offsetHeight + 14;
    if (screen === "title") { const m = $("title-menu").getBoundingClientRect(), l = $("logo").getBoundingClientRect(); G.inset.top = l.bottom; G.inset.bottom = window.innerHeight - m.top; }
  };

  function btn(label, on, cls, attrs) { return h("button", Object.assign({ class: "btn " + (cls || ""), type: "button", onclick: () => { PTV.audio.init(); PTV.audio.sfx("tick"); on(); } }, attrs || {}), label); }

  function buildTitle() {
    const st = PTV.store.data, cur = st.current;
    const lg = sprite(logo(), 1, "logo"); lg.id = "logo";
    const menu = $("title-menu"); menu.innerHTML = "";
    const next = PTV.LEVELS.find((l) => !(st.levels[l.id] && st.levels[l.id].done)) || PTV.LEVELS[0];
    const any = Object.keys(st.levels).length > 0;
    menu.append(
      h("div", { class: "row main" },
        cur ? btn("Continue", () => UI.resume(), "big", { "data-focus": true }) : null,
        btn(cur ? "New adventure" : any ? "Play: " + next.name : "Play", () => UI.play(next.id), cur ? "big alt" : "big", cur ? {} : { "data-focus": true })),
      h("div", { class: "row more" },
        btn("Choose adventure", () => { buildLevels(); UI.show("levels"); }, "alt"),
        btn("Free packing", () => UI.play("free"), "alt"),
        btn("Collection", () => { buildCollection("album"); UI.show("collection"); }, "alt"),
        btn("Settings", () => { buildSettings("title"); UI.show("settings"); }, "alt"),
        btn("How to play", () => { buildHow("title"); UI.show("how"); }, "alt")),
      h("p", { class: "credit" }, "A small game from ", h("a", { href: SITE, target: "_blank", rel: "noopener" }, "Stanley Van Adventures"), ". Watch the real van on ", h("a", { href: YT, target: "_blank", rel: "noopener" }, "YouTube"), "."));
    const old = $("logo"); old.replaceWith(lg);
    fitLogo();
  }
  function fitLogo() {
    const lg = $("logo"); if (!lg) return;
    const k = Math.max(2, Math.min(5, Math.floor(Math.min((window.innerWidth - 24) / lg.width, (window.innerHeight * 0.17) / lg.height))));
    lg.style.width = lg.width * k + "px"; lg.style.height = lg.height * k + "px";
  }
  UI.toTitle = function () { buildTitle(); UI.show("title"); G.title(); UI.measure(); G.fit(true); };

  UI.play = function (id) {
    const st = PTV.store.data;
    const go = () => {
      UI.show("hud");
      G.sec = 1;
      G.start(G.newSession(id), true);
      UI.measure(); G.fit(true);
      UI.toast(G.level.name);
      if (!st.howSeen) { st.howSeen = true; PTV.store.save(); setTimeout(() => UI.toast("Tap a box to unpack it."), 2600); }
    };
    if (st.current && !st.current.done && Object.values(st.current.items).some((p) => p.z)) confirmBox("Start a new adventure?", "Your unfinished " + PTV.level(st.current.level).name + " will be put away.", "Start", go); else go();
  };
  UI.resume = function () {
    const st = PTV.store.data; if (!st.current) return;
    /* drop anything a newer version no longer knows */
    for (const id in st.current.items) if (!ITEMS[id]) { UI.play(st.current.level); return; }
    UI.show("hud"); G.sec = G.sec || 1; G.start(st.current, false); UI.measure(); G.fit(true);
  };

  /* ---------- adventures ---------- */
  /* a small window onto the place itself, at the hour you would arrive */
  function thumb(scene, t) {
    const w = 128, hh = 80, c = PTV.mk(w, hh), g = PTV.ctx(c), buf = PTV.mk(w, hh), s = PTV.SC.get(scene), cam = { x: 772, y: 236, w, h: hh };
    const L = PTV.SC.drawBack(g, s, t, 7, cam, buf); PTV.SC.drawFront(g, s, t, 7, cam, buf, L);
    c.style.width = w + "px"; c.style.height = hh + "px"; c.className = "px thumb"; return c;
  }
  function modal(id, title, body, back) {
    const el = $("scr-" + id); el.innerHTML = "";
    el.append(h("div", { class: "panel sheet", role: "dialog", "aria-label": title },
      h("header", {}, h("button", { class: "ibtn alt", type: "button", "aria-label": "Back", "data-focus": true, onclick: () => { PTV.audio.sfx("tick"); back(); } }, icon("back", "#241a2c")), h("h2", {}, title)),
      h("div", { class: "body" }, body)));
  }
  function buildLevels() {
    const st = PTV.store.data;
    const cards = PTV.LEVELS.map((L) => {
      const rec = st.levels[L.id], open = PTV.store.unlocked(L.n);
      return h("button", { class: "card" + (open ? "" : " locked"), type: "button", disabled: !open, onclick: () => UI.play(L.id) },
        thumb(L.scene, (L.t0 + L.t1) / 2),
        h("div", { class: "meta" },
          h("h3", {}, L.n + ". " + L.name),
          h("p", {}, open ? L.blurb : "Finish " + PTV.LEVELS[L.n - 2].name + " to open this one."),
          open ? h("div", { class: "pips" }, rec && rec.done ? h("span", { class: "stamp" }, "Packed" + (rec.done > 1 ? " ×" + rec.done : "")) : null, rec && rec.best ? h("span", { class: "best" }, "Best " + PTV.combo.fmt(rec.best)) : null, [0, 1, 2].map((i) => icon(rec && rec.ch[i] ? "dot" : "ring", rec && rec.ch[i] ? "#7559b4" : "#c7a47d", 1))) : h("div", { class: "pips" }, icon("lock", "#8b6a50", 1))));
    });
    cards.push(h("button", { class: "card", type: "button", onclick: () => UI.play("free") }, thumb("sea", 0.3), h("div", { class: "meta" }, h("h3", {}, "Free Packing"), h("p", {}, PTV.FREE.blurb), h("div", { class: "pips" }, st.freeDone ? h("span", { class: "stamp" }, "Packed ×" + st.freeDone) : null))));
    modal("levels", "Choose an adventure", h("div", { class: "cards" }, cards), UI.toTitle);
  }

  /* ---------- collection ---------- */
  function savePicture(snap) {
    const c = G.snapshot(snap, 3, true);
    c.toBlob((blob) => {
      const name = "pack-the-van-" + snap.level + ".png";
      const file = new File([blob], name, { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] }) && matchMedia("(pointer:coarse)").matches) { navigator.share({ files: [file], title: "Pack the Van", text: "I packed Stanley for " + snap.name + "." }).catch(() => {}); return; }
      const a = h("a", { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      UI.toast("Picture saved.");
    }, "image/png");
  }
  function buildCollection(tab) {
    const st = PTV.store.data;
    const tabs = [["album", "Album"], ["objects", "Objects"], ["keeps", "Keepsakes"], ["ach", "Achievements"]];
    let body;
    if (tab === "album") {
      body = st.album.length ? h("div", { class: "album" }, st.album.map((a) => { const c = G.snapshot(a, 1); c.className = "px shot"; return h("figure", {}, c, h("figcaption", {}, h("span", {}, a.name + ", " + new Date(a.date).toLocaleDateString()), btn("Save picture", () => savePicture(a), "alt small"))); }))
        : h("p", { class: "empty" }, "Finished interiors are kept here. Pack an adventure to add the first one.");
    } else if (tab === "objects") {
      const info = h("p", { class: "objinfo" }, "Tap an object to read about it.");
      const seen = PTV.ITEM_IDS.filter((i) => st.seen[i]).length;
      body = h("div", {}, h("p", { class: "count" }, seen + " of " + PTV.ITEM_IDS.length + " found. Replays and Free Packing turn up new ones."), info,
        h("div", { class: "objs" }, PTV.ITEM_IDS.map((id) => {
          const ok = st.seen[id], s = PTV.spr(id), k = Math.max(1, Math.min(3, Math.floor(46 / Math.max(s.width, s.height))));
          return h("button", { class: "obj" + (ok ? "" : " unseen"), type: "button", "aria-label": ok ? ITEMS[id].name : "Not found yet", onclick: () => { info.textContent = ok ? ITEMS[id].name + ". " + ITEMS[id].desc : "Not found yet."; } }, sprite(ok ? id : PTV.sil(id, "#c7a47d"), k));
        })));
    } else if (tab === "keeps") {
      body = h("div", { class: "list" }, Object.keys(V.decor).map((id) => {
        const d = V.decor[id], have = st.decor[id], on = PTV.store.decorOn(id);
        return h("div", { class: "line" + (have ? "" : " off") }, icon(have ? "dot" : "lock", have ? "#23a7b4" : "#8b6a50", 2),
          h("div", {}, h("h3", {}, d.name), h("p", {}, have ? d.desc : PTV.KEEP_HOW[id] + ".")),
          have ? btn(on ? "In the van" : "Put away", () => { if (on) st.decorOff[id] = 1; else delete st.decorOff[id]; PTV.store.save(); buildCollection("keeps"); }, on ? "small" : "small alt", { "aria-pressed": on ? "true" : "false" }) : null);
      }));
    } else {
      body = h("div", { class: "list" }, PTV.ACH.map(([id, name, desc]) => h("div", { class: "line" + (st.ach[id] ? "" : " off") }, icon(st.ach[id] ? "check" : "ring", st.ach[id] ? "#7559b4" : "#8b6a50", 2), h("div", {}, h("h3", {}, name), h("p", {}, desc)))));
    }
    modal("collection", "Collection", [h("div", { class: "tabs", role: "tablist" }, tabs.map(([id, name]) => h("button", { class: "tab" + (id === tab ? " on" : ""), type: "button", role: "tab", "aria-selected": id === tab ? "true" : "false", onclick: () => { PTV.audio.sfx("tick"); buildCollection(id); } }, name))), body], UI.toTitle);
  }

  /* ---------- settings, how to play ---------- */
  function buildSettings(from) {
    const s = PTV.store.data.settings;
    const back = () => (from === "hud" ? (UI.show("hud"), pause()) : UI.toTitle());
    const row = (label, onKey, volKey) => h("div", { class: "setrow" },
      h("label", {}, h("input", { type: "checkbox", checked: s[onKey], onchange: (e) => { s[onKey] = e.target.checked; UI.calm(); PTV.audio.init(); PTV.audio.volumes(); PTV.store.save(); } }), h("span", { class: "box" }), label),
      volKey ? h("input", { type: "range", min: 0, max: 1, step: 0.05, value: s[volKey], "aria-label": label + " volume", oninput: (e) => { s[volKey] = +e.target.value; PTV.audio.init(); PTV.audio.volumes(); PTV.store.save(); }, onchange: () => { if (volKey === "sfx") PTV.audio.sfx("wood"); } }) : null);
    modal("settings", "Settings", [
      row("Sound effects", "sfxOn", "sfx"), row("Ambience", "ambOn", "amb"), row("Calm mode: no flashes, bursts or bouncing", "calm"),
      h("div", { class: "setrow end" }, btn("Erase all progress", () => confirmBox("Erase everything?", "Adventures, keepsakes, the album and achievements will be gone.", "Erase", () => { PTV.store.reset(); UI.toTitle(); UI.toast("Progress erased."); }), "alt small")),
      h("p", { class: "fine" }, "Everything is saved on this device only. Sounds are made in your browser; nothing is downloaded."),
    ], back);
  }
  function buildHow(from) {
    const back = () => (from === "hud" ? (UI.show("hud"), pause()) : UI.toTitle());
    const step = (spr, title, text) => h("div", { class: "line" }, sprite(spr, 2), h("div", {}, h("h3", {}, title), h("p", {}, text)));
    modal("how", "How to play", [
      h("div", { class: "list" },
        step("box_closed", "Unpack", "Tap a box to take out the next thing. Up to five things can wait in the tray."),
        step("kettle", "Find it a place", "Drag it into the van, or tap it and then tap where it should go. It settles into the nearest spot that fits."),
        step("book_red.b", "Stack and turn", "Small things can sit on flat things. Turn the thing in your hand with the Turn button, a right-click or R."),
        step("camera_bag", "Open things", "Tap cupboards, drawers, the fridge, the stove lid and the roof vent to open them. Tap the camera bag to pack things inside it."),
        step("mug_enamel", "Build a streak", "Every right place scores 100, or 150 inside a cupboard, drawer or bag. Three right places in a row make it x2, six x3 and ten x4. A wrong place ends the streak. There is no clock."),
        step("boots", "Make it feel right", "Most things are at home in several places. When everything is unpacked, anything in an odd place glows amber. Move it and you are ready to go.")),
      h("p", { class: "fine" }, "Keys: R turn, Z undo, Y redo, H show where it belongs, N and Enter to step through places, O open every cupboard, arrows to look around, + and − to zoom, Esc to cancel. On a phone, pinch to zoom and drag the background to look around."),
    ], back);
  }
  function confirmBox(title, text, yes, fn) {
    const el = $("confirm"); el.innerHTML = ""; el.hidden = false;
    const close = () => { el.hidden = true; };
    el.append(h("div", { class: "panel dialog", role: "alertdialog", "aria-label": title }, h("h2", {}, title), h("p", {}, text), h("div", { class: "row" }, btn("Cancel", close, "alt"), btn(yes, () => { close(); fn(); }))));
    el.querySelector(".btn").focus();
  }
  UI.confirmOpen = () => !$("confirm").hidden;

  /* ---------- HUD ---------- */
  function buildHud() {
    const ib = (name, label, fn, id) => h("button", { class: "ibtn", type: "button", id, "aria-label": label, title: label, onclick: () => { PTV.audio.init(); fn(); } }, icon(name, "#fbf4de"));
    $("topbar").append(
      ib("menu", "Menu", pause),
      h("div", { class: "where" }, h("strong", { id: "lv-name" }), h("span", { id: "lv-count" })),
      h("div", { id: "score", role: "img" }, h("span", { id: "sc-num" }, "0"), h("span", { id: "sc-mult" }), h("span", { id: "sc-pips" })),
      h("div", { class: "tools" }, ib("hint", "Show where it belongs (H)", UI.hint, "b-hint"), ib("undo", "Undo (Z)", G.undo, "b-undo"), ib("redo", "Redo (Y)", G.redo, "b-redo"), ib("minus", "Zoom out", () => G.zoom(-1), "b-zo"), ib("plus", "Zoom in", () => G.zoom(1), "b-zi")));
    $("sections").append(...V.sections.map((s, i) => h("button", { class: "chip", type: "button", "data-i": i, onclick: () => { PTV.audio.sfx("tick"); G.goSection(i); UI.camChanged(i); } }, s.name)));
    $("info").append(h("div", { class: "txt" }, h("strong", { id: "it-name" }), h("span", { id: "it-desc" })),
      h("button", { class: "btn small alt", id: "b-rot", type: "button", onclick: () => G.rotate() }, icon("rotate", "#241a2c", 1), "Turn"),
      h("button", { class: "btn gold", id: "b-ready", type: "button", onclick: () => { PTV.audio.init(); G.finish(); } }, "Ready to roll"));
  }
  UI.hint = function () {
    const id = G.held ? G.held.id : G.sel;
    if (!id) { const o = G.s && G.unpacked() ? G.oop() : []; if (o.length) { G.select(o[0]); const r = G.rect(o[0]); if (r) G.lookAt(r.x); UI.hint(); } else UI.toast("Pick something up first, then ask."); return; }
    G.hint = G.time + 4;
    const it = ITEMS[id], names = [...new Set(it.homes.map((k) => (PTV.STORE.includes(k) ? "any of the four cupboards" : PTV.KIND_NAME[k])))];
    UI.toast(G.level.free ? "Anywhere it fits. There are no rules here." : it.name + " is at home in " + names.slice(0, 3).join(", ").replace(/, ([^,]*)$/, " or $1") + (names.length > 3 ? ", and a few other places." : "."));
  };

  /* ---------- score ---------- */
  let shown = 0, meterKey = "", scorePos = null;
  /* centre of the score in CSS pixels: where the dots fly to */
  UI.scoreAt = function () {
    if (!scorePos) { const r = $("sc-num").getBoundingClientRect(); scorePos = { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
    return scorePos;
  };
  UI.scoreTick = function (dt) {
    const s = G.s, el = $("score"); if (!s) return;
    if (el.hidden !== !!G.level.free) { el.hidden = !!G.level.free; scorePos = null; }
    if (shown !== s.score) {
      if (s.score < shown) shown = s.score;
      else if (!UI.hold || G.time > UI.hold) shown = Math.min(s.score, shown + Math.max(10, Math.ceil(((s.score - shown) * dt * 9) / 10) * 10));
      const old = $("sc-num").textContent.length;
      $("sc-num").textContent = PTV.combo.fmt(shown); if (old !== $("sc-num").textContent.length) scorePos = null;
    }
    const p = PTV.combo.progress(s.combo), key = p.m + "/" + p.have + "/" + p.need;
    if (key === meterKey) return;
    const up = meterKey && +meterKey[0] < p.m; meterKey = key;
    const chip = $("sc-mult"); chip.textContent = "x" + p.m; chip.className = "m" + p.m + (up ? " up" : "");
    $("sc-pips").replaceChildren(...Array.from({ length: p.need }, (_, i) => h("i", { class: i < p.have ? "on" : "" })));
    el.setAttribute("aria-label", "Score " + s.score + ", multiplier times " + p.m);
  };
  UI.comboBroke = function (had) {
    if (had < 2) return;
    PTV.audio.sfx("broke"); const el = $("score"); el.classList.remove("broke"); void el.offsetWidth; el.classList.add("broke");
  };

  let trayKey = "";
  UI.refresh = function () {
    if (!G.s || $("hud").hidden) return;
    const s = G.s, c = G.counts();
    $("lv-name").textContent = G.level.name; $("lv-count").textContent = c.placed + " of " + c.total + (window.innerWidth < 420 ? "" : " packed");
    $("b-undo").disabled = !G.undoStack.length; $("b-redo").disabled = !G.redoStack.length;
    /* tray: boxes, then loose things */
    const key = JSON.stringify([s.boxes.map((b) => b.items.length), s.tray, s.tray.map((i) => s.items[i].v), G.sel, !!G.held]);
    if (key !== trayKey) {
      trayKey = key;
      const tr = $("tray"); tr.innerHTML = "";
      const boxes = h("div", { class: "boxes" }, s.boxes.map((b, i) => {
        const left = b.items.length;
        return h("button", { class: "boxbtn" + (left ? "" : " done"), type: "button", disabled: !left, "aria-label": b.label + " box, " + left + " left", onclick: () => G.openBox(i) },
          sprite(left === b.n ? "box_closed" : left ? "box_open" : "box_empty", 2), h("span", { class: "lbl" }, b.label), left ? h("span", { class: "n" }, left) : null);
      }));
      const loose = h("div", { class: "loose", id: "loose" }, s.tray.map((id) => {
        const sp = ITEMS[id].poses[s.items[id].v].s, sz = PTV.spr(sp), k = Math.max(1, Math.min(3, Math.floor(60 / sz.height), Math.floor(84 / sz.width)));
        return h("button", { class: "loosebtn" + (G.sel === id ? " sel" : ""), type: "button", "data-id": id, "aria-label": ITEMS[id].name, "aria-pressed": G.sel === id ? "true" : "false", onpointerdown: (e) => { if (e.button !== 2) G.trayDown(id, e); }, onkeydown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); G.select(G.sel === id ? null : id); } }, oncontextmenu: (e) => { e.preventDefault(); G.select(id); G.rotate(); } }, sprite(sp, k));
      }), !s.tray.length && s.boxes.some((b) => b.items.length) ? h("span", { class: "tip" }, "Tap a box to unpack") : null);
      tr.append(boxes, loose);
    }
    /* what is in your hand */
    const id = G.held ? G.held.id : G.sel, ready = G.unpacked() && !G.oop().length, oop = G.unpacked() ? G.oop().length : 0;
    $("it-name").textContent = id ? ITEMS[id].name : ready ? (s.done ? "Still packed." : "Everything has a place.") : oop ? oop + (oop === 1 ? " thing isn't" : " things aren't") + " at home yet." : "";
    $("it-desc").textContent = id ? ITEMS[id].desc : ready ? "Keep arranging, or hit the road." : oop ? "They glow amber. Tap the lightbulb to see where one belongs." : "";
    $("b-rot").hidden = !id || ITEMS[id].poses.length < 2;
    $("b-ready").hidden = !ready || !!id;
    $("info").classList.toggle("blank", !id && !ready && !oop);
    UI.camChanged();
    const before = G.inset.bottom; UI.measure(); if (Math.abs(before - G.inset.bottom) > 6) G.fit(false);
  };
  UI.popTray = function (id) { const el = document.querySelector('.loosebtn[data-id="' + id + '"]'); if (el) { el.classList.add("pop"); el.scrollIntoView({ block: "nearest", inline: "end" }); } };
  UI.camChanged = function () {
    if ($("hud").hidden) return;
    const v = G.view(), small = v.w < 690;
    $("sections").hidden = !small || G.mode !== "play";
    if (small) { const cur = G.currentSection(); for (const b of $("sections").children) b.classList.toggle("on", +b.dataset.i === cur); }
    $("b-zi").disabled = G.cam.s >= G.maxS; $("b-zo").disabled = G.cam.s <= G.minS;
  };
  UI.nudge = function () { const i = $("info"); i.classList.remove("shake"); void i.offsetWidth; i.classList.add("shake"); };

  /* the thing in your hand follows the pointer as its own little canvas */
  UI.heldSprite = function () {
    const hd = G.held, el = $("held"), s = PTV.spr(ITEMS[hd.id].poses[hd.v].s), k = G.cssScale();
    el.width = s.width; el.height = s.height; el.getContext("2d").drawImage(s, 0, 0);
    el.style.width = s.width * k + "px"; el.style.height = s.height * k + "px"; el.hidden = false;
  };
  UI.moveHeld = function (x, y, ok, touch, hide) {
    const el = $("held"); if (hide) { el.hidden = true; return; }
    const w = parseFloat(el.style.width), hh = parseFloat(el.style.height);
    el.style.transform = "translate(" + Math.round(x - w / 2) + "px," + Math.round(y - hh / 2 - (touch ? 30 : 0)) + "px)";
    el.classList.toggle("ghosted", ok);
  };

  /* ---------- toast ---------- */
  let toastT = null;
  UI.toast = function (msg, kind) {
    const t = $("toast"); t.textContent = msg; t.className = "toast show " + (kind || ""); t.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(() => { t.className = "toast"; }, kind === "ach" ? 3600 : 2600);
  };

  /* ---------- pause ---------- */
  function pause() {
    if (!G.s) return;
    const ch = G.challenges(), el = $("pause"); el.innerHTML = ""; el.hidden = false;
    const close = () => { el.hidden = true; };
    el.append(h("div", { class: "panel dialog", role: "dialog", "aria-label": "Paused" },
      h("h2", {}, G.level.name), h("p", { class: "blurb" }, G.level.blurb),
      ch.length ? h("div", { class: "chs" }, h("h3", {}, "If you feel like it"), ch.map((c) => h("p", { class: c.ok ? "ok" : "" }, icon(c.ok ? "check" : "ring", c.ok ? "#7559b4" : "#8b6a50", 1), c.text))) : null,
      h("div", { class: "col" },
        btn("Back to packing", close, "", { "data-focus": true }),
        btn("Start this one again", () => confirmBox("Start again?", "Everything goes back in the boxes.", "Start again", () => { close(); G.resetLevel(); }), "alt"),
        btn("Settings", () => { close(); buildSettings("hud"); UI.show("settings"); }, "alt"),
        btn("How to play", () => { close(); buildHow("hud"); UI.show("how"); }, "alt"),
        btn("Save and leave", () => { close(); PTV.store.save(true); UI.toTitle(); }, "alt"))));
    el.querySelector("[data-focus]").focus();
  }
  UI.pause = pause;
  UI.pauseOpen = () => !$("pause").hidden;
  UI.closePause = () => { $("pause").hidden = true; };

  /* ---------- result ---------- */
  UI.showResult = function (res) {
    UI.lastRes = res;
    const st = PTV.store.data, L = G.level, el = $("result"); el.innerHTML = ""; el.hidden = false;
    $("bottom").hidden = true; $("sections").hidden = true; $("score").hidden = true; UI.measure();
    const next = L.free ? null : PTV.LEVELS[L.n];
    const close = () => { el.hidden = true; el.innerHTML = ""; $("bottom").hidden = false; };
    el.append(h("div", { class: "panel result", role: "dialog", "aria-label": "Adventure packed" },
      h("div", { class: "head" }, h("h2", {}, "Packed."), h("p", {}, L.free ? "Free packing, done your way." : L.name + ". Stanley is ready.")),
      res.score ? h("div", { class: "tally" }, h("strong", { id: "tally" }, "0"), h("span", {},
        (res.score.best ? (res.score.prev ? "New best, up from " + PTV.combo.fmt(res.score.prev) + ". " : "") : "Your best is " + PTV.combo.fmt(res.score.prev) + ". ") +
        "Longest streak: " + res.score.longest + "." + (res.score.bonus ? " Challenges added " + PTV.combo.fmt(res.score.bonus) + "." : ""))) : null,
      h("div", { class: "cols" },
        res.ch.length ? h("div", { class: "chs" }, res.ch.map((c) => h("p", { class: c.ok ? "ok" : "" }, icon(c.ok ? "check" : "ring", c.ok ? "#7559b4" : "#8b6a50", 1), c.text))) : null,
        res.unlocked.length || res.ach.length ? h("div", { class: "got" },
          res.unlocked.map((d) => h("p", {}, h("b", {}, "New keepsake: "), V.decor[d].name)),
          res.ach.map((a) => h("p", {}, h("b", {}, "Achievement: "), PTV.ACH.find((x) => x[0] === a)[1]))) : null),
      h("div", { class: "row" },
        btn(matchMedia("(pointer:coarse)").matches && navigator.canShare ? "Share picture" : "Save picture", () => savePicture(st.album[0]), "gold", { "data-focus": true }),
        next ? btn("Next: " + next.name, () => { close(); UI.play(next.id); }) : btn(L.free ? "Pack another pile" : "Play again", () => { close(); UI.play(L.id); }),
        btn("Keep arranging", () => { close(); G.mode = "play"; UI.measure(); G.fit(false); UI.refresh(); }, "alt"),
        btn("Menu", () => { close(); UI.toTitle(); }, "alt")),
      h("p", { class: "credit" }, "See the real Stanley at ", h("a", { href: SITE, target: "_blank", rel: "noopener" }, "stanleyvanadventures.com"), " and on ", h("a", { href: YT, target: "_blank", rel: "noopener" }, "YouTube"), ".")));
    UI.measure(); G.fit(false);
    if (res.score) {
      const el2 = $("tally"), t0 = performance.now() + (st.settings.calm ? -5000 : 1200), n = res.score.total;
      const roll = (t) => { if (!el2.isConnected) return; const u = Math.max(0, Math.min(1, (t - t0) / 1100)); el2.textContent = PTV.combo.fmt(Math.round((n * (1 - Math.pow(1 - u, 3))) / 10) * 10); if (u < 1) requestAnimationFrame(roll); };
      requestAnimationFrame(roll);
    }
    if (res.unlocked.length || res.ach.length) setTimeout(() => PTV.audio.sfx("unlock"), 1900);
  };

  /* ---------- keys ---------- */
  function keys(e) {
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    const k = e.key.toLowerCase();
    if (k === "escape") {
      if (UI.confirmOpen()) { $("confirm").hidden = true; return; }
      if (UI.pauseOpen()) { UI.closePause(); return; }
      if (screen !== "hud" && screen !== "title") { const b = document.querySelector("#scr-" + screen + " header .ibtn"); if (b) b.click(); return; }
      if (screen === "hud" && !G.cancel() && G.mode === "play") pause();
      return;
    }
    if (screen !== "hud" || G.mode !== "play" || UI.pauseOpen() || UI.confirmOpen()) return;
    if (e.ctrlKey || e.metaKey) { if (k === "z") { e.preventDefault(); e.shiftKey ? G.redo() : G.undo(); } else if (k === "y") { e.preventDefault(); G.redo(); } return; }
    const v = G.view();
    if (k === "r") G.rotate(); else if (k === "z") G.undo(); else if (k === "y") G.redo(); else if (k === "h") UI.hint();
    else if (k === "n") G.cycleSpot(e.shiftKey ? -1 : 1);
    else if (k === "enter" && G.kb) { e.preventDefault(); G.confirmSpot(); }
    else if (k === "o") { const any = V.comps.some((c) => !c.solo && !G.s.open[c.id]); for (const c of V.comps) if (!c.solo) { if (any) G.s.open[c.id] = true; else delete G.s.open[c.id]; } PTV.audio.sfx(any ? "open" : "close"); }
    else if (k === "+" || k === "=") G.zoom(1); else if (k === "-") G.zoom(-1);
    else if (k === "arrowleft") { G.cam.tx -= v.w * 0.3; G.lookAt(G.cam.tx + v.w / 2); } else if (k === "arrowright") { G.cam.tx += v.w * 0.3; G.lookAt(G.cam.tx + v.w / 2); }
    else if (k === "arrowup") { e.preventDefault(); G.cam.ty -= 40; G.lookAt(G.cam.tx + v.w / 2); } else if (k === "arrowdown") { e.preventDefault(); G.cam.ty += 40; G.lookAt(G.cam.tx + v.w / 2); }
    else if (k >= "1" && k <= "4" && !e.target.closest("button")) G.goSection(+k - 1);
    else if (k === "b") { const i = G.s.boxes.findIndex((b) => b.items.length); if (i >= 0) G.openBox(i); }
  }

  UI.calm = () => document.body.classList.toggle("calm", !!PTV.store.data.settings.calm);
  UI.init = function () {
    UI.calm();
    frames(); buildHud();
    document.addEventListener("keydown", keys);
    window.addEventListener("resize", () => { fitLogo(); });
    document.addEventListener("pointerdown", () => PTV.audio.init(), { once: true });
    UI.toTitle();
  };
})();
