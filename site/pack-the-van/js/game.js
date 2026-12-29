/* Pack the Van: the game itself.
   Session state, placement rules, input, camera, and the world renderer. */
(function () {
  "use strict";
  const PTV = window.PTV, V = PTV.VAN, SC = PTV.SC, ITEMS = PTV.ITEMS;
  const G = (PTV.game = { mode: "idle", s: null, sel: null, held: null, time: 0, anim: {}, fx: [], bump: {}, hint: 0, ext: 0, tNow: 0.3 });
  const TRAY_MAX = 5;
  const cam = (G.cam = { x: 0, y: 0, s: 2, tx: 0, ty: 0 });
  let canvas, ctx, wb, wbg, sbuf, dpr = 1, cssW = 0, cssH = 0;
  G.inset = { top: 0, bottom: 0 };

  /* ================= session ================= */
  G.newSession = function (levelId, seed) {
    const L = PTV.level(levelId), st = PTV.store.data;
    seed = seed || (Date.now() % 2147483647);
    const r = PTV.rng(seed);
    let ids;
    if (L.free) {
      const all = r.shuffle(PTV.ITEM_IDS);
      ids = all.slice(0, 15 + r.int(0, 4));
    } else {
      ids = L.core.concat(r.shuffle(L.pool).slice(0, L.pick));
      const played = st.levels[L.id] && st.levels[L.id].done;
      if (played) {
        /* replays swap a few things and may hide something rare */
        const extra = r.shuffle(L.pool.filter((i) => !ids.includes(i))).slice(0, 1);
        ids = ids.concat(extra);
        if (r() < 0.6) { const rare = r.shuffle(PTV.RARE.filter((i) => !ids.includes(i)))[0]; if (rare) ids.push(rare); }
      }
    }
    const boxes = L.boxes.map((b) => ({ label: b.label, tags: b.tags, items: [] }));
    for (const id of ids) {
      const it = ITEMS[id];
      const b = boxes.find((bx) => bx.tags.includes("*") || it.tags.some((t) => bx.tags.includes(t)));
      b.items.push(id);
    }
    const items = {};
    for (const id of ids) items[id] = { v: 0, z: null };
    const scene = L.scene || r.pick(["field", "lake", "ridge", "snow", "sea", "forest"]);
    return {
      level: L.id, seed, scene, boxes: boxes.filter((b) => b.items.length).map((b) => ({ label: b.label, items: r.shuffle(b.items), n: b.items.length })),
      tray: [], items, open: {}, checks: 0, clean: null, done: false,
    };
  };

  G.start = function (session, intro) {
    G.s = session; G.sel = null; G.held = null; G.undoStack = []; G.redoStack = []; G.fx = []; G.kb = null;
    G.level = PTV.level(session.level); G.scene = SC.get(session.scene);
    PTV.combo.setup(session); PTV.combo.clear();
    for (const c of V.comps) G.anim[c.id] = session.open[c.id] ? 1 : 0;
    for (const k in session.open) if (k.startsWith("bag:") || !V.comp(k)) delete session.open[k];
    /* a save from an older van: anything resting somewhere that no longer exists goes back to the tray */
    const evict = (id) => { session.items[id] = { v: 0 }; if (!session.tray.includes(id)) session.tray.push(id); session.done = false; };
    for (const id in session.items) {
      const q = session.items[id];
      if ((q.v || 0) >= ITEMS[id].poses.length) { evict(id); continue; }
      if (!q.z || q.z.startsWith("in:")) continue;
      const z = V.zone(q.z);
      if (!z || (z.anchor === "bottom" && (q.e || 0) + PTV.poseSize(id, q.v)[1] > z.head + 1)) evict(id);
    }
    for (const id in session.items) { const q = session.items[id]; if (q.z && q.z.startsWith("in:") && !(session.items[q.z.slice(3)] || {}).z) evict(id); }
    G.mode = session.done ? "finale" : "play";
    G.ext = intro ? 1 : 0; G.extT = intro ? G.time + 0.5 : 0;
    G.tNow = G.targetT();
    PTV.store.data.current = session.done ? null : session; PTV.store.save();
    PTV.audio.ambience(G.scene.ambience, 0);
    G.fit(true);
    PTV.ui.refresh();
  };
  G.title = function () {
    G.mode = "title"; G.s = null; G.sel = null; G.held = null; G.scene = SC.get("title"); G.ext = 1; G.extT = 0; G.tNow = 0.5;
    PTV.audio.ambience("meadow", 0);
    G.fit(true);
  };

  /* ================= zones ================= */
  function bagZone(bagId) {
    const r = G.rect(bagId);
    if (!r) return null;
    const x0 = Math.max(44, Math.min(660, Math.round(r.x + r.w / 2 - 33)));
    return { id: "in:" + bagId, kind: "bag", x0, x1: x0 + 66, y: r.y - 11, head: 22, lanes: 1, anchor: "bottom", z: 20, bag: bagId, name: "Camera bag" };
  }
  G.zone = function (zid) { return zid.startsWith("in:") ? bagZone(zid.slice(3)) : V.zone(zid); };
  function zoneActive(z) {
    const o = G.s.open;
    if (z.bag) { const bp = G.s.items[z.bag]; return !!o["bag:" + z.bag] && bp && bp.z && zoneActive(G.zone(bp.z)); }
    return (!z.comp || !!o[z.comp]) && (!z.when || z.when(o));
  }
  G.zoneActive = zoneActive;
  function allZones() {
    const out = V.zones.slice();
    for (const id in G.s.items) if (ITEMS[id].container && G.s.items[id].z) { const z = bagZone(id); if (z) out.push(z); }
    return out;
  }
  const isHome = (id, z) => G.level.free || ITEMS[id].homes.includes(z.kind);
  G.isHome = isHome;
  const laneY = (z, l) => z.y + (l || 0) * 3;

  /* world rectangle of a placed item */
  G.rect = function (id, p) {
    p = p || G.s.items[id];
    if (!p || !p.z) return null;
    const z = G.zone(p.z);
    if (!z) return null;
    const [w, h] = PTV.poseSize(id, p.v);
    if (z.anchor === "top") return { x: z.x0 + p.x, y: z.y - 1, w, h };
    if (z.anchor === "free") return { x: z.x0 + p.x, y: z.y + p.y, w, h };
    return { x: z.x0 + p.x, y: laneY(z, p.l) + 1 - (p.e || 0) - h, w, h };
  };
  function inZone(zid, lane, except) {
    const out = [];
    for (const id in G.s.items) { const p = G.s.items[id]; if (p.z === zid && id !== except && (lane === undefined || (p.l || 0) === lane)) out.push(id); }
    return out;
  }

  /* Where would this thing come to rest at x? Returns elevation or -1. */
  function rest(z, lane, x, w, h, id, pose, except) {
    const it = ITEMS[id];
    let top = 0; const over = [];
    for (const o of inZone(z.id, lane, except)) {
      const p = G.s.items[o], [ow, oh] = PTV.poseSize(o, p.v);
      if (p.x < x + w - 1 && p.x + ow - 1 > x) { const t = (p.e || 0) + oh - 1; over.push([o, p, ow, t]); if (t > top) top = t; }
    }
    if (over.length) {
      if (!it.st || pose.lying) return -1;
      let cover = 0, maxW = 0;
      for (const [o, p, ow, t] of over) {
        if (t !== top) continue;
        if (!ITEMS[o].poses[p.v].flat) return -1;
        cover += Math.min(x + w, p.x + ow) - Math.max(x, p.x); maxW = Math.max(maxW, ow);
      }
      if (cover < w * 0.62 || w > maxW + 5) return -1;
    }
    if (top + h > z.head + 1) return -1;
    return top;
  }

  /* Nearest valid spot in a zone to a world point. */
  function findSpot(id, v, z, wx, wy, except) {
    const it = ITEMS[id], pose = it.poses[v], [w, h] = PTV.poseSize(id, v), zw = z.x1 - z.x0;
    if (w > zw) return null;
    if (z.kind === "bag" && (it.container || h > 22)) return null;
    if (z.anchor === "free") {
      if (!it.pin) return null;
      const maxY = z.head - h; if (maxY < 0) return null;
      const others = inZone(z.id, undefined, except).map((o) => { const p = G.s.items[o], s = PTV.poseSize(o, p.v); return [p.x, p.y, s[0], s[1]]; });
      const cx = Math.max(0, Math.min(zw - w, Math.round(wx - w / 2 - z.x0))), cy = Math.max(0, Math.min(maxY, Math.round(wy - h / 2 - z.y)));
      let best = null;
      for (let dy = -40; dy <= 40; dy += 2) for (let dx = -60; dx <= 60; dx += 2) {
        const x = cx + dx, y = cy + dy; if (x < 0 || y < 0 || x > zw - w || y > maxY) continue;
        const d = Math.abs(dx) + Math.abs(dy); if (best && d >= best.cost) continue;
        if (others.some((o) => x < o[0] + o[2] && x + w > o[0] && y < o[1] + o[3] && y + h > o[1])) continue;
        best = { z: z.id, x, y, l: 0, e: 0, cost: d };
      }
      return best;
    }
    if (z.anchor === "top") {
      if (!it.hang || h > z.head) return null;
      const cx = Math.max(0, Math.min(zw - w, Math.round(wx - w / 2 - z.x0)));
      const others = inZone(z.id, undefined, except).map((o) => [G.s.items[o].x, PTV.poseSize(o, G.s.items[o].v)[0]]);
      for (let d = 0; d <= zw; d++) for (const x of d ? [cx - d, cx + d] : [cx]) {
        if (x < 0 || x > zw - w) continue;
        if (!others.some((o) => x < o[0] + o[1] - 1 && x + w - 1 > o[0])) return { z: z.id, x, l: 0, e: 0, cost: d };
      }
      return null;
    }
    const cx = Math.max(0, Math.min(zw - w, Math.round(wx - w / 2 - z.x0)));
    const lanes = []; for (let l = 0; l < z.lanes; l++) lanes.push(l);
    lanes.sort((a, b) => Math.abs(wy - laneY(z, a)) - Math.abs(wy - laneY(z, b)));
    if (z.lanes > 1) { const front = wy > z.y + 1 ? 1 : 0; lanes.sort((a, b) => (a === front ? -1 : b === front ? 1 : 0)); }
    let best = null;
    lanes.forEach((l, li) => {
      for (let d = 0; d <= zw; d++) {
        if (best && d + li * 5 >= best.cost) break;
        for (const x of d ? [cx - d, cx + d] : [cx]) {
          if (x < 0 || x > zw - w) continue;
          const e = rest(z, l, x, w, h, id, pose, except);
          if (e >= 0) { best = { z: z.id, x, l, e, cost: d + li * 5 }; return; }
        }
      }
    });
    return best;
  }
  G.findSpot = findSpot;

  function catchRect(z) {
    if (z.anchor === "free") return [z.x0 - 4, z.y - 4, z.x1 + 4, z.y + z.head + 4];
    if (z.anchor === "top") return [z.x0 - 4, z.y - 8, z.x1 + 4, z.y + Math.min(z.head, 44)];
    return [z.x0 - 5, z.y - z.head, z.x1 + 5, z.y + 12];
  }
  /* Best spot for an item near a world point, across every reachable zone. */
  function candidate(id, v, wx, wy, except) {
    let best = null;
    for (const z of allZones()) {
      if (!zoneActive(z)) continue;
      const r = catchRect(z);
      const dx = wx < r[0] ? r[0] - wx : wx > r[2] ? wx - r[2] : 0, dy = wy < r[1] ? r[1] - wy : wy > r[3] ? wy - r[3] : 0;
      if (dx > 12 || dy > 12) continue;
      const sp = findSpot(id, v, z, wx, wy, except);
      if (!sp) continue;
      sp.home = isHome(id, z);
      const anchorD = z.anchor === "free" ? 0 : Math.abs(wy - (z.anchor === "top" ? z.y + 10 : z.y - 8)) * 0.25;
      sp.score = sp.cost + (dx + dy) * 2 + anchorD + (sp.home ? 0 : 14) + (z.kind === "bag" ? -6 : 0);
      if (!best || sp.score < best.score) best = sp;
    }
    if (best && best.cost > 70) return null;
    return best;
  }
  G.candidate = candidate;

  function settle(zid) {
    const z = G.zone(zid); if (!z || z.anchor !== "bottom") return;
    for (let l = 0; l < z.lanes; l++) {
      const ids = inZone(zid, l).sort((a, b) => (G.s.items[a].e || 0) - (G.s.items[b].e || 0));
      const done = [];
      for (const id of ids) {
        const p = G.s.items[id], [w, h] = PTV.poseSize(id, p.v); let top = 0;
        for (const o of done) { const q = G.s.items[o], [ow, oh] = PTV.poseSize(o, q.v); if (q.x < p.x + w - 1 && q.x + ow - 1 > p.x) top = Math.max(top, q.e + oh - 1); }
        p.e = top; done.push(id);
      }
    }
  }
  function lift(id) {
    const p = G.s.items[id], zid = p.z;
    const i = G.s.tray.indexOf(id); if (i >= 0) G.s.tray.splice(i, 1);
    p.z = null;
    if (zid) settle(zid);
    if (ITEMS[id].container) delete G.s.open["bag:" + id];
  }
  function put(id, sp, v) {
    const p = G.s.items[id];
    p.v = v; p.z = sp.z; p.x = sp.x; p.l = sp.l || 0; p.e = sp.e || 0; p.y = sp.y || 0;
    G.bump[id] = G.time;
  }

  /* ================= undo ================= */
  const core = () => JSON.stringify({ b: G.s.boxes, t: G.s.tray, i: G.s.items, lid: !!G.s.open.lid, sc: G.s.score, co: G.s.combo, lg: G.s.longest, sd: G.s.scored });
  function applyCore(str) { const c = JSON.parse(str); G.s.boxes = c.b; G.s.tray = c.t; G.s.items = c.i; G.s.score = c.sc; G.s.combo = c.co; G.s.longest = c.lg; G.s.scored = c.sd; if (c.lid) G.s.open.lid = true; else delete G.s.open.lid; }
  function pushUndo(snap) { G.undoStack.push(snap || core()); if (G.undoStack.length > 80) G.undoStack.shift(); G.redoStack = []; }
  G.undo = function () {
    if (G.mode !== "play" || G.held || !G.undoStack.length) return;
    /* undo gives points back, but it does not mend a broken streak */
    const streak = G.s.combo;
    G.redoStack.push(core()); applyCore(G.undoStack.pop()); G.s.combo = Math.min(streak, G.s.combo); G.sel = null; PTV.combo.clear(); PTV.audio.sfx("undo"); changed();
  };
  G.redo = function () {
    if (G.mode !== "play" || G.held || !G.redoStack.length) return;
    G.undoStack.push(core()); applyCore(G.redoStack.pop()); G.sel = null; PTV.audio.sfx("undo"); changed();
  };
  G.resetLevel = function () { const s = G.newSession(G.s.level, G.s.seed); s.scene = G.s.scene; G.start(s, false); };

  /* ================= progress ================= */
  G.counts = function () {
    let total = 0, placed = 0;
    for (const id in G.s.items) { total++; if (G.s.items[id].z) placed++; }
    return { total, placed };
  };
  G.targetT = function () { const c = G.counts(), L = G.level; return L.t0 + (L.t1 - L.t0) * (c.total ? c.placed / c.total : 0); };
  G.unpacked = () => G.s.boxes.every((b) => !b.items.length) && !G.s.tray.length && !G.held;
  G.oop = function () {
    const out = [];
    if (G.level.free) return out;
    for (const id in G.s.items) { const p = G.s.items[id]; if (p.z) { const z = G.zone(p.z); if (z && !isHome(id, z)) out.push(id); } }
    return out;
  };
  const kindOf = (zid) => (zid.startsWith("in:") ? "bag" : V.zone(zid).kind);
  G.q = function () {
    const s = G.s;
    return {
      in: (id, ...k) => !s.items[id] || (!!s.items[id].z && k.includes(kindOf(s.items[id].z))),
      all: (tag, ...k) => { const ids = Object.keys(s.items).filter((i) => ITEMS[i].tags.includes(tag)); return ids.length > 0 && ids.every((i) => s.items[i].z && k.includes(kindOf(s.items[i].z))); },
      count: (k) => Object.keys(s.items).filter((i) => s.items[i].z && kindOf(s.items[i].z) === k).length,
      empty: (zid) => G.unpacked() && !inZone(zid).length,
      stacked: (tag) => Object.keys(s.items).filter((i) => ITEMS[i].tags.includes(tag) && s.items[i].z && s.items[i].e > 0).length,
    };
  };
  G.challenges = function () { const q = G.q(); return G.level.ch.map(([text, f]) => ({ text, ok: !!f(q) })); };

  function changed(quiet) {
    const s = G.s, st = PTV.store.data;
    if (G.unpacked() && s.clean === null) { s.clean = G.oop().length === 0; s.checks++; if (!s.clean) PTV.ui.toast("Almost. A few things aren't at home yet."); }
    for (const id in s.items) if (s.items[id].z && s.items[id].e > 0) {
      const p = s.items[id];
      if (inZone(p.z, p.l || 0, id).some((o) => { const q = s.items[o]; return q.e > 0 && q.e < p.e && q.x < p.x + PTV.poseSize(id, p.v)[0] && q.x + PTV.poseSize(o, q.v)[0] > p.x; })) G.award("stack");
    }
    if (!G.level.free && G.level.ch.length) { const c = G.challenges(); if ((s.level === "weekend" && c[0].ok && G.q().count("counter") >= 3 && s.items.kettle.z) || (s.level === "great" && c[1].ok && s.items.moka_pot.z && s.items.mug_cat.z && s.items.mug_enamel.z)) G.award("coffee"); if (s.level === "photo" && c[0].ok) G.award("photo"); }
    st.current = s; PTV.store.save();
    if (!quiet) PTV.ui.refresh();
  }
  G.changed = changed;
  G.award = function (id) {
    const st = PTV.store.data;
    if (st.ach[id]) return false;
    st.ach[id] = Date.now(); PTV.store.save();
    const a = PTV.ACH.find((x) => x[0] === id);
    PTV.ui.toast("Achievement: " + a[1], "ach"); PTV.audio.sfx("unlock");
    return true;
  };

  /* ================= actions ================= */
  G.openBox = function (i) {
    if (G.mode !== "play" || G.held) return;
    const b = G.s.boxes[i];
    if (!b || !b.items.length) return;
    if (G.s.tray.length >= TRAY_MAX) { PTV.ui.toast("Find a place for these first."); PTV.audio.sfx("no"); return; }
    pushUndo();
    const first = b.items.length === b.n;
    const id = b.items.pop();
    G.s.tray.push(id); G.sel = id; G.kb = null;
    PTV.store.data.seen[id] = 1;
    PTV.audio.sfx(first ? "box" : "pick");
    if (Object.keys(PTV.store.data.seen).length >= 60) G.award("collector");
    changed();
    PTV.ui.popTray(id);
  };
  G.toggleComp = function (c, force) {
    const o = G.s.open, want = force === undefined ? !o[c.id] : force;
    if (!!o[c.id] === want) return true;
    if (c.type === "lid") {
      const busy = want ? inZone("lidTop").length : inZone("stove").length + inZone("sink").length;
      if (busy) { PTV.ui.toast(want ? "Clear the lid before lifting it." : "Take things off the stove and sink first."); PTV.audio.sfx("no"); return false; }
    }
    if (want) o[c.id] = true; else delete o[c.id];
    PTV.audio.sfx(want ? "open" : "close");
    PTV.store.save();
    return true;
  };
  G.select = function (id) {
    if (G.sel === id) return;
    G.sel = id; G.kb = null;
    if (id) { PTV.audio.sfx("tick"); if (ITEMS[id].container && G.s.items[id].z) G.s.open["bag:" + id] = true; }
    PTV.ui.refresh();
  };
  G.rotate = function () {
    const id = G.held ? G.held.id : G.sel;
    if (!id || G.mode !== "play") return;
    const it = ITEMS[id], n = it.poses.length;
    if (n < 2) { PTV.ui.toast(it.name + " looks the same from every side."); return; }
    if (G.held) { G.held.v = (G.held.v + 1) % n; PTV.audio.sfx("rotate"); PTV.ui.heldSprite(); G.moveHeld(G.held.cx, G.held.cy); return; }
    const p = G.s.items[id];
    if (!p.z) { pushUndo(); p.v = (p.v + 1) % n; PTV.audio.sfx("rotate"); changed(); return; }
    const snap = core(), r = G.rect(id), zid = p.z;
    lift(id);
    for (let k = 1; k < n; k++) {
      const v = (p.v + k) % n;
      const sp = findSpot(id, v, G.zone(zid), r.x + r.w / 2, r.y + r.h / 2) || candidate(id, v, r.x + r.w / 2, r.y + r.h);
      if (sp && sp.cost < 30) { pushUndo(snap); put(id, sp, v); PTV.audio.sfx("rotate"); changed(); return; }
    }
    applyCore(snap); PTV.audio.sfx("no"); PTV.ui.toast("No room to turn it here.");
  };
  function success(id, sp) {
    const it = ITEMS[id], r = G.rect(id);
    PTV.audio.sfx(it.sound);
    const z = G.zone(sp.z), scored = !G.level.free && !G.s.done && PTV.combo.placed(G.s, id, sp.home, !!(z.comp || z.bag), r.x + r.w / 2, r.y + r.h / 2);
    if (sp.home) { if (!scored) PTV.audio.sfx("good"); sparkle(r.x + r.w / 2, r.y + r.h / 2, 5); }
    dust(r.x + r.w / 2, r.y + r.h, sp.z);
    changed();
  }
  function sparkle(x, y, n) { if (PTV.store.data.settings.calm) n = 2; for (let i = 0; i < n; i++) G.fx.push({ k: "star", x: x + (Math.random() - 0.5) * 22, y: y + (Math.random() - 0.5) * 16, vy: -8 - Math.random() * 10, vx: (Math.random() - 0.5) * 10, t: G.time + i * 0.05, life: 0.55, c: ["#fff", "#f9dc6e", "#f6aec6", "#b9eee2"][i % 4] }); }
  function dust(x, y, zid) { const z = G.zone(zid); if (!z || z.anchor !== "bottom") return; for (let i = 0; i < 4; i++) G.fx.push({ k: "dust", x: x + (i - 1.5) * 4, y: y - 1, vx: (i - 1.5) * 9, vy: -5, t: G.time, life: 0.3, c: "#f4ead0" }); }
  G.sparkle = sparkle;

  /* ---- drag ---- */
  G.pickUp = function (id, cx, cy) {
    const p = G.s.items[id];
    G.held = { id, v: p.v, snap: core(), fromTray: !p.z, cand: null, cx, cy };
    lift(id);
    G.sel = id; G.kb = null;
    PTV.audio.sfx("pick");
    PTV.ui.heldSprite(); PTV.ui.refresh();
    G.moveHeld(cx, cy);
  };
  G.moveHeld = function (cx, cy) {
    const h = G.held; if (!h) return;
    h.cx = cx; h.cy = cy;
    const inWorld = cy > G.inset.top && cy < cssH - G.inset.bottom;
    const w = G.toWorld(cx, cy - (h.touch ? 30 : 0));
    h.cand = inWorld ? candidate(h.id, h.v, w.x, w.y) : null;
    /* hovering a closed cupboard, drawer or bag opens it */
    let target = null;
    if (inWorld) {
      const c = compAt(w.x, w.y);
      if (c && !G.s.open[c.id] && !c.solo) target = "c:" + c.id;
      else { const b = itemAt(w.x, w.y, 2); if (b && ITEMS[b].container && !G.s.open["bag:" + b]) target = "b:" + b; }
    }
    if (target !== h.hover) { h.hover = target; h.hoverAt = G.time; }
    PTV.ui.moveHeld(cx, cy, !!h.cand, h.touch);
  };
  G.drop = function (cx, cy) {
    const h = G.held; if (!h) return;
    G.moveHeld(cx, cy);
    G.held = null;
    if (h.cand) { pushUndo(h.snap); put(h.id, h.cand, h.v); G.sel = null; success(h.id, h.cand); }
    else if (cy >= cssH - G.inset.bottom) {
      if (!h.fromTray) pushUndo(h.snap);
      G.s.items[h.id].v = h.v; G.s.tray.push(h.id); G.sel = h.id; PTV.audio.sfx("soft"); changed();
    } else { applyCore(h.snap); G.sel = h.id; PTV.audio.sfx("no"); changed(); }
    PTV.ui.moveHeld(0, 0, false, false, true);
  };
  G.cancel = function () {
    if (G.held) { const h = G.held; G.held = null; applyCore(h.snap); PTV.ui.moveHeld(0, 0, false, false, true); changed(); return true; }
    if (G.sel) { G.sel = null; G.kb = null; PTV.ui.refresh(); return true; }
    return false;
  };
  /* tap-to-place: move the selected thing to a world point */
  function placeSelAt(wx, wy) {
    const id = G.sel, p = G.s.items[id], snap = core();
    const wasTray = !p.z;
    lift(id);
    const sp = candidate(id, p.v, wx, wy);
    if (!sp) { applyCore(snap); return false; }
    pushUndo(snap); put(id, sp, p.v); G.sel = null; G.kb = null; success(id, sp);
    return true;
  }
  /* keyboard: step through places the selected thing could go */
  G.cycleSpot = function (dir) {
    const id = G.sel; if (!id || G.mode !== "play") return;
    const p = G.s.items[id], list = [];
    for (const z of allZones()) {
      if (!zoneActive(z)) continue;
      const sp = findSpot(id, p.v, z, (z.x0 + z.x1) / 2, z.y, id);
      if (sp) { sp.home = isHome(id, z); list.push(sp); }
    }
    list.sort((a, b) => (b.home ? 1 : 0) - (a.home ? 1 : 0));
    if (!list.length) return;
    const i = G.kb ? (list.findIndex((s) => s.z === G.kb.z) + dir + list.length) % list.length : 0;
    G.kb = list[i];
    const z = G.zone(G.kb.z); G.lookAt((z.x0 + z.x1) / 2);
  };
  G.confirmSpot = function () {
    if (!G.kb || !G.sel) return;
    const id = G.sel, p = G.s.items[id], snap = core(), z = G.zone(G.kb.z);
    lift(id);
    const sp = findSpot(id, p.v, z, z.x0 + G.kb.x, z.y);
    if (!sp) { applyCore(snap); return; }
    sp.home = isHome(id, z); pushUndo(snap); put(id, sp, p.v); G.sel = null; G.kb = null; success(id, sp);
  };

  /* ================= finishing ================= */
  G.finish = function () {
    if (G.mode !== "play" || !G.unpacked() || G.oop().length) return;
    const s = G.s, st = PTV.store.data, L = G.level, res = { unlocked: [], ach: [], ch: G.challenges() };
    if (s.done) {
      /* rearranged after finishing: refresh the album picture, nothing else */
      if (st.album[0] && st.album[0].date === s.albumDate) { st.album[0].items = JSON.parse(JSON.stringify(s.items)); st.album[0].lid = !!s.open.lid; PTV.store.save(true); }
      for (const c of V.comps) if (!c.solo) delete s.open[c.id];
      G.sel = null; G.mode = "finale"; G.fit(true); PTV.ui.showResult(res); return;
    }
    s.done = true; G.sel = null; PTV.combo.clear();
    const rec = (st.levels[L.id] = st.levels[L.id] || { done: 0, ch: [] });
    const before = rec.done;
    if (!L.free) {
      const bonus = res.ch.filter((c) => c.ok).length * 500;
      s.score += bonus;
      res.score = { total: s.score, bonus, longest: s.longest, best: s.score > (rec.best || 0), prev: rec.best || 0 };
      rec.best = Math.max(rec.best || 0, s.score);
    }
    rec.done++;
    res.ch.forEach((c, i) => { if (c.ok) rec.ch[i] = true; });
    const give = (d) => { if (!st.decor[d]) { st.decor[d] = 1; res.unlocked.push(d); } };
    const aw = (a) => { if (!st.ach[a]) { st.ach[a] = Date.now(); res.ach.push(a); } };
    if (L.free) { st.freeDone++; aw("free"); give("daisy"); }
    else {
      aw("place"); give(L.keepsake);
      if (before) aw("again");
      if (L.id === "rain") aw("rain");
      if (L.id === "great") aw("nothing");
      if (res.ch.length && res.ch.every((c) => c.ok)) aw("expert");
      if (PTV.LEVELS.every((l) => st.levels[l.id] && st.levels[l.id].done)) aw("every");
      if (PTV.LEVELS.filter((l) => st.levels[l.id] && [0, 1, 2].every((i) => st.levels[l.id].ch[i])).length >= 2) give("ferns");
    }
    if (s.clean) aw("first");
    if (Object.keys(st.decor).length >= 5) aw("keeps");
    s.albumDate = Date.now(); for (const id in s.items) st.seen[id] = 1;
    st.album.unshift({ level: L.id, name: L.name, scene: s.scene, items: JSON.parse(JSON.stringify(s.items)), lid: !!s.open.lid, decor: Object.keys(st.decor).filter((d) => PTV.store.decorOn(d)), date: s.albumDate });
    if (st.album.length > 18) st.album.length = 18;
    st.current = null; PTV.store.save(true);
    for (const c of V.comps) if (!c.solo) delete s.open[c.id];
    G.mode = "finale"; G.finaleAt = G.time;
    PTV.audio.sfx("done");
    G.fit(true);
    PTV.ui.showResult(res);
  };

  /* ================= camera ================= */
  G.toWorld = (cx, cy) => ({ x: cam.x + (cx * dpr) / cam.s, y: cam.y + (cy * dpr) / cam.s });
  G.view = () => ({ w: (cssW * dpr) / cam.s, h: (cssH * dpr) / cam.s, top: (G.inset.top * dpr) / cam.s, bottom: (G.inset.bottom * dpr) / cam.s });
  function clampCam() {
    const v = G.view(), X0 = 22, X1 = 746, Y0 = 60, Y1 = 384;
    const uw = v.w, uh = v.h - v.top - v.bottom;
    cam.tx = uw >= X1 - X0 ? (X0 + X1) / 2 - uw / 2 : Math.max(X0, Math.min(X1 - uw, cam.tx));
    cam.ty = uh >= Y1 - Y0 ? (Y0 + Y1) / 2 - uh / 2 - v.top : Math.max(Y0 - v.top, Math.min(Y1 - uh - v.top, cam.ty));
  }
  /* On the title screen Stanley is drawn at half the scale of the scenery, so he sits in the
     landscape with trees his own size. Returns the van's own whole-number scale. */
  function titleVan() {
    const uh = (cssH - G.inset.top - G.inset.bottom) * dpr;
    return Math.max(1, Math.floor(Math.min((cssW * dpr * 0.5) / 690, (uh * 0.6) / 272)));
  }
  G.baseScale = function () {
    const uh = (cssH - G.inset.top - G.inset.bottom) * dpr, w = cssW * dpr;
    if (G.mode === "title") return 2 * titleVan();
    if (G.mode === "finale") return Math.max(1, Math.floor(Math.min(w / 560, ((cssH - G.inset.bottom) * dpr) / 286)) || 1);
    /* show the whole van when it stays a comfortable size; otherwise come in close and let the sections do the travelling */
    const whole = Math.floor(Math.min(w / 700, uh / 270)), close = Math.min(Math.floor(uh / 222), Math.floor(w / 220), Math.ceil(2 * dpr));
    return Math.max(1, whole, close);
  };
  G.fit = function (snap) {
    if (!canvas) return;
    cam.s = G.baseScale(); G.minS = Math.max(1, Math.floor(Math.min((cssW * dpr) / 700, ((cssH - G.inset.top - G.inset.bottom) * dpr) / 286)) || 1); G.minS = Math.min(G.minS, cam.s); G.maxS = cam.s + 3;
    sizeBuffers();
    const v = G.view();
    if (G.mode === "title") { cam.tx = 384 - v.w / 2; cam.ty = Math.round(Math.max(298 - (v.top + v.h - v.bottom) / 2, 390 - (v.h - v.bottom))); }
    else if (G.mode === "finale") { const uh = v.h - v.bottom; cam.tx = 384 - v.w / 2; cam.ty = Math.round(uh >= 290 + v.top ? 236 - (uh - v.top) / 2 - v.top : 372 - uh); }
    else { cam.tx = (G.s && v.w < 700 ? V.sections[G.sec || 0].x0 + (V.sections[G.sec || 0].x1 - V.sections[G.sec || 0].x0) / 2 : 384) - v.w / 2; cam.ty = 228 - (v.h - v.top - v.bottom) / 2 - v.top; clampCam(); }
    if (snap) { cam.x = cam.tx; cam.y = cam.ty; }
    if (PTV.ui) PTV.ui.camChanged();
  };
  G.zoom = function (d, cx, cy) {
    const ns = Math.max(G.minS, Math.min(G.maxS, cam.s + d));
    if (ns === cam.s) return;
    cx = cx === undefined ? cssW / 2 : cx; cy = cy === undefined ? (cssH + G.inset.top - G.inset.bottom) / 2 : cy;
    const w = G.toWorld(cx, cy);
    cam.s = ns; sizeBuffers();
    cam.tx = cam.x = w.x - (cx * dpr) / ns; cam.ty = cam.y = w.y - (cy * dpr) / ns;
    clampCam(); cam.x = cam.tx; cam.y = cam.ty;
    PTV.ui.camChanged();
  };
  G.lookAt = function (wx, wy) {
    const v = G.view();
    if (wx < cam.tx + 30 || wx > cam.tx + v.w - 30) cam.tx = wx - v.w / 2;
    if (wy !== undefined) cam.ty = wy - (v.h - v.top - v.bottom) / 2 - v.top;
    clampCam();
  };
  G.goSection = function (i) { G.sec = i; const sct = V.sections[i], v = G.view(); cam.tx = (sct.x0 + sct.x1) / 2 - v.w / 2; clampCam(); };
  G.currentSection = function () { const v = G.view(), c = cam.tx + v.w / 2; let best = 0, bd = 1e9; V.sections.forEach((s, i) => { const d = Math.abs((s.x0 + s.x1) / 2 - c); if (d < bd) { bd = d; best = i; } }); return best; };

  function sizeBuffers() {
    const w = Math.ceil((cssW * dpr) / cam.s) + 1, h = Math.ceil((cssH * dpr) / cam.s) + 1;
    if (!wb || wb.width !== w || wb.height !== h) { wb = PTV.mk(w, h); wbg = PTV.ctx(wb); sbuf = PTV.mk(w, h); }
  }
  G.resize = function () {
    dpr = Math.max(1, Math.round((window.devicePixelRatio || 1) * 100) / 100);
    cssW = window.innerWidth; cssH = window.innerHeight;
    canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
    canvas.style.width = cssW + "px"; canvas.style.height = cssH + "px";
    if (PTV.ui) PTV.ui.measure();
    G.fit(true);
  };
  G.cssScale = () => cam.s / dpr;

  /* ================= hit testing ================= */
  const alphaCache = {};
  function alphaAt(name, x, y) {
    let a = alphaCache[name];
    if (!a) { const s = PTV.spr(name); a = alphaCache[name] = { w: s.width, h: s.height, d: s.getContext("2d").getImageData(0, 0, s.width, s.height).data }; }
    if (x < 0 || y < 0 || x >= a.w || y >= a.h) return false;
    return a.d[(y * a.w + x) * 4 + 3] > 30;
  }
  function drawList() {
    const out = [];
    for (const id in G.s.items) {
      const p = G.s.items[id]; if (!p.z) continue;
      const z = G.zone(p.z); if (!z) continue;
      if (z.bag ? !zoneActive(z) : (z.comp && (G.anim[z.comp] || 0) < 0.5) || (z.when && !z.when(G.s.open))) continue;
      const r = G.rect(id); if (!r) continue;
      out.push({ id, p, z, r, key: z.z * 1e6 + (p.l || 0) * 1e5 + (p.e || 0) * 1e3 + p.x });
    }
    return out.sort((a, b) => a.key - b.key);
  }
  function itemAt(wx, wy, pad) {
    const list = drawList(); let near = null, nd = 1e9;
    for (let i = list.length - 1; i >= 0; i--) {
      const d = list[i], r = d.r;
      if (alphaAt(ITEMS[d.id].poses[d.p.v].s, Math.floor(wx - r.x), Math.floor(wy - r.y))) return d.id;
    }
    for (let i = list.length - 1; i >= 0; i--) {
      const r = list[i].r;
      if (wx >= r.x - pad && wx <= r.x + r.w + pad && wy >= r.y - pad && wy <= r.y + r.h + pad) { const dd = Math.hypot(wx - r.x - r.w / 2, wy - r.y - r.h / 2); if (dd < nd) { nd = dd; near = list[i].id; } }
    }
    return near;
  }
  G.itemAt = itemAt;
  function compAt(wx, wy) {
    for (const c of V.comps) {
      if (c.type === "lid") { const up = !!G.s.open.lid; if (wx >= 500 && wx <= 566 && (up ? wy >= 148 && wy <= 208 : wy >= 203 && wy <= 220)) return c; continue; }
      if (wx >= c.x && wx <= c.x + c.w && wy >= c.y && wy <= c.y + c.h) return c;
    }
    return null;
  }

  /* ================= input ================= */
  const pts = new Map();
  let ptr = null, pinch = null;
  function down(e) {
    if (G.mode !== "play" && G.mode !== "finale") return;
    PTV.audio.init();
    if (e.button === 2) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2 && !G.held) { const a = [...pts.values()]; pinch = { d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y), s: cam.s }; ptr = null; return; }
    const w = G.toWorld(e.clientX, e.clientY), touch = e.pointerType !== "mouse";
    const item = G.mode === "play" ? itemAt(w.x, w.y, touch ? 5 : 1) : null;
    ptr = { id: e.pointerId, sx: e.clientX, sy: e.clientY, moved: false, mode: "none", item, comp: G.mode === "play" ? compAt(w.x, w.y) : null, cx: cam.tx, cy: cam.ty, touch, w };
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* not capturable */ }
  }
  function move(e) {
    if (pts.has(e.pointerId)) pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pts.size === 2) {
      const a = [...pts.values()], d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y), want = Math.round(pinch.s * (d / pinch.d));
      if (want !== cam.s) G.zoom(want - cam.s, (a[0].x + a[1].x) / 2, (a[0].y + a[1].y) / 2);
      return;
    }
    if (G.held && G.held.pid === e.pointerId) { G.moveHeld(e.clientX, e.clientY); return; }
    if (!ptr || ptr.id !== e.pointerId) {
      if (e.pointerType === "mouse" && G.mode === "play") { G.hover = G.toWorld(e.clientX, e.clientY); G.hoverIn = e.clientY > G.inset.top && e.clientY < cssH - G.inset.bottom && e.target === canvas; }
      return;
    }
    const dx = e.clientX - ptr.sx, dy = e.clientY - ptr.sy;
    if (!ptr.moved && Math.hypot(dx, dy) > (ptr.touch ? 9 : 5)) {
      ptr.moved = true;
      if (ptr.item && G.mode === "play") { ptr.mode = "drag"; G.pickUp(ptr.item, e.clientX, e.clientY); G.held.pid = e.pointerId; G.held.touch = ptr.touch; }
      else ptr.mode = "pan";
    }
    if (ptr.mode === "pan") { cam.tx = ptr.cx - (dx * dpr) / cam.s; cam.ty = ptr.cy - (dy * dpr) / cam.s; clampCam(); cam.x = cam.tx; cam.y = cam.ty; PTV.ui.camChanged(); }
  }
  function up(e) {
    pts.delete(e.pointerId);
    if (pinch) { if (pts.size < 2) pinch = null; return; }
    if (G.held && G.held.pid === e.pointerId) { G.drop(e.clientX, e.clientY); ptr = null; return; }
    if (!ptr || ptr.id !== e.pointerId) return;
    const p = ptr; ptr = null;
    if (!p.moved && G.mode === "play") tap(p);
  }
  function tap(p) {
    const w = p.w;
    if (G.sel) {
      if (p.item === G.sel) { if (ITEMS[G.sel].container) delete G.s.open["bag:" + G.sel]; G.sel = null; G.kb = null; PTV.ui.refresh(); return; }
      if (placeSelAt(w.x, w.y)) return;
      if (p.comp && !p.item) { G.toggleComp(p.comp); return; }
      if (p.item) { G.select(p.item); return; }
      PTV.audio.sfx("no"); PTV.ui.nudge();
      return;
    }
    if (p.item) { G.select(p.item); return; }
    if (p.comp) { G.toggleComp(p.comp); return; }
    for (const k in G.s.open) if (k.startsWith("bag:")) delete G.s.open[k];
  }
  /* dragging out of the tray starts here (called by the UI) */
  G.trayDown = function (id, e) {
    PTV.audio.init();
    const sx = e.clientX, sy = e.clientY, pid = e.pointerId, touch = e.pointerType !== "mouse";
    let moved = false;
    const mv = (ev) => {
      if (ev.pointerId !== pid) return;
      if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) > (touch ? 9 : 5)) {
        /* a mostly sideways swipe on touch scrolls the tray instead */
        if (touch && Math.abs(ev.clientX - sx) > Math.abs(ev.clientY - sy) * 1.6) { end(ev, true); return; }
        moved = true; G.pickUp(id, ev.clientX, ev.clientY); G.held.pid = pid; G.held.touch = touch;
      }
      if (moved) { ev.preventDefault(); G.moveHeld(ev.clientX, ev.clientY); }
    };
    const end = (ev, abort) => {
      if (ev.pointerId !== pid) return;
      window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", end); window.removeEventListener("pointercancel", cancel);
      if (abort === true) return;
      if (moved) G.drop(ev.clientX, ev.clientY); else G.select(G.sel === id ? null : id);
    };
    const cancel = (ev) => { if (ev.pointerId !== pid) return; window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", end); window.removeEventListener("pointercancel", cancel); if (moved) G.cancel(); };
    window.addEventListener("pointermove", mv, { passive: false }); window.addEventListener("pointerup", end); window.addEventListener("pointercancel", cancel);
  };

  /* ================= rendering ================= */
  function drawItem(g, id, v, x, y) { g.drawImage(PTV.spr(ITEMS[id].poses[v].s), x, y); }
  const STEAMY = { mug_enamel: 1, mug_cat: 1, teapot: 1, pot: 1, kettle: 1, moka_pot: 1 };

  /* Draw a whole scene. o: {scene, t, time, items, open, anim, decor, ext, overlay} */
  G.renderWorld = function (g, c, buf, o) {
    const s = o.scene, time = o.time;
    const L = SC.drawBack(g, s, o.t, time, c, buf);
    const lightsOn = L.amb[1] > 0.3 || (s.rain && o.t > 0.25);
    g.save(); g.translate(-c.x, -c.y + (o.hop || 0));
    g.drawImage(V.back, 0, 0);
    if (s.rain) {
      g.fillStyle = "rgba(210,228,245,0.55)";
      for (const [x, y, w, h] of [[148, 160, 96, 44], [250, 160, 90, 44], [426, 158, 132, 42], [584, 162, 58, 48]]) for (let i = 0; i < w / 5; i++) {
        const px = x + ((i * 37) % w), sp = 9 + ((i * 13) % 14), py = ((time * sp + i * 17) % (h + 10)) - 5;
        if (py > 0 && py < h - 2) { g.fillRect(px, y + Math.floor(py), 1, 2); if (i % 3 === 0) g.fillRect(px, y + Math.floor(py) - 3, 1, 1); }
      }
    }
    if (s.snowcap) {
      g.fillStyle = "#ffffff";
      for (const [x0, x1] of [[56, 286], [330, 608]]) { g.fillRect(x0, 89, x1 - x0, 5); for (let x = x0; x < x1 - 2; x += 3) g.fillRect(x, 87 + ((x * 7) % 3), 3, 3); }
      for (let i = 0; i < 21; i++) g.fillRect(607 + i * 2, 91 + Math.round(i * 2.4), 4, 3);
      g.fillStyle = "#dfe8f2"; g.fillRect(56, 94, 230, 1); g.fillRect(330, 94, 278, 1); g.fillStyle = "#ffffff"; g.fillRect(30, 316, 26, 2); g.fillRect(700, 314, 34, 2); g.fillRect(696, 232, 22, 3);
    }
    const dec = o.decor || {};
    V.drawCurtains(g, time, !!dec.curtains, s.rain || s.snow ? 0.2 : 0.6);
    for (const k of ["garland", "pothos", "ferns", "rug", "bunting", "daisy"]) if (dec[k]) V.drawDecor(g, k, time, lightsOn);
    V.drawLid(g, V.comp("lid"), o.anim.lid || 0);
    const list = o.list, later = [];
    const glows = []; let lamp = false;
    for (const d of list) {
      if (d.z.bag) { later.push(d); continue; }
      const by = G.bump[d.id] !== undefined && o.live ? Math.max(0, 1 - (time - G.bump[d.id]) / 0.12) : 0;
      const y = d.r.y - Math.round(by * 4);
      if (d.z.anchor === "bottom" && !(d.p.e > 0)) { g.fillStyle = "rgba(40,24,20,0.28)"; g.fillRect(d.r.x + 1, d.r.y + d.r.h - 1, d.r.w - 2, 1); }
      drawItem(g, d.id, d.p.v, d.r.x, y);
      if (STEAMY[d.id] && (d.z.kind === "stove" || ((d.z.kind === "counter" || d.z.kind === "table") && d.id !== "kettle" && d.id !== "moka_pot" && d.id !== "pot"))) {
        g.fillStyle = "rgba(255,255,255,0.75)";
        for (let k = 0; k < 3; k++) { const ph = (time * 0.6 + k / 3) % 1; g.globalAlpha = (1 - ph) * 0.8; g.fillRect(d.r.x + (d.id === "kettle" ? 1 : 3) + Math.round(Math.sin(ph * 6 + k) * 1.5) + k, d.r.y - 1 - Math.round(ph * 9), 1, 2); }
        g.globalAlpha = 1;
      }
      if (d.id === "lantern") glows.push([d.r.x + d.r.w / 2, d.r.y + 9, 34]);
      else if (d.id === "candle") glows.push([d.r.x + d.r.w / 2, d.r.y + 8, 28]);
      else if (d.id === "van_lamp") { glows.push([d.r.x + d.r.w / 2, d.r.y + 9, 96], [d.r.x + d.r.w / 2, d.r.y + 9, 30]); lamp = true; }
    }
    for (const cmp of V.comps) if (cmp.type !== "lid") V.drawFront(g, cmp, o.anim[cmp.id] || 0);
    if (dec.lights) V.drawDecor(g, "lights", time, lightsOn);
    if (o.ext > 0.01) { g.globalAlpha = Math.min(1, o.ext); g.drawImage(V.exterior, 0, 0); g.globalAlpha = 1; if (s.snowcap) { g.fillStyle = "#fff"; g.fillRect(56, 89, 552, 5); } }
    /* the van lamp works whenever the light starts to go, not only at night */
    const lit = lightsOn || (lamp && L.amb[1] > 0.04);
    /* evening falls inside too, but the lamps hold it back */
    if (L.amb[1] > 0.01) {
      g.save(); g.beginPath(); V.silhouette.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.clip();
      g.globalAlpha = L.amb[1] * (lit && o.ext < 0.5 ? (lamp ? 0.3 : 0.5) : 0.85); g.fillStyle = L.amb[0]; g.fillRect(30, 30, 710, 344);
      g.restore(); g.globalAlpha = 1;
    }
    if (lit && o.ext < 0.5) {
      g.globalCompositeOperation = "lighter";
      const fl = 0.9 + 0.1 * Math.sin(time * 7) * Math.sin(time * 2.3);
      g.globalAlpha = Math.min(1, 0.35 + L.amb[1] * 0.9);
      if (lightsOn) for (const [x, y] of V.lights) { const gl = PTV.glow(56, "#ffb060"); g.drawImage(gl, x - 56, y - 30); }
      g.globalAlpha = Math.min(1, (0.5 + L.amb[1]) * fl);
      /* the light stays under the roof */
      g.save(); g.beginPath(); g.moveTo(52, 334); g.lineTo(52, 106); g.lineTo(600, 106); g.lineTo(644, 150); g.lineTo(692, 236); g.lineTo(692, 334); g.closePath(); g.clip();
      for (const [x, y, r] of glows) { const gl = PTV.glow(r, "#ffc070"); g.drawImage(gl, Math.round(x - r), Math.round(y - r)); }
      g.restore();
      g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
    } else if (o.ext >= 0.5 && L.amb[1] > 0.3) {
      /* from outside at night: the windows glow */
      g.globalCompositeOperation = "lighter"; g.globalAlpha = Math.min(0.9, L.amb[1] * 1.3);
      g.fillStyle = "#ffb050"; for (const [x, y, w, h] of [[146, 164, 180, 54], [360, 164, 132, 54], [518, 164, 118, 48]]) g.fillRect(x, y, w, h);
      for (const x of [236, 426, 577]) g.drawImage(PTV.glow(70, "#ffa040"), x - 70, 190 - 70);
      g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
    }
    g.restore();
    SC.drawFront(g, s, o.t, time, c, buf, L);
    if (o.overlay) { g.save(); g.translate(-c.x, -c.y); o.overlay(g, later, L); g.restore(); }
    return L;
  };

  function overlay(g, later) {
    const s = G.s, time = G.time;
    /* hints: where the selected thing is at home */
    const hintId = G.held ? G.held.id : G.sel;
    if (G.hint > time && hintId) {
      const a = 0.45 + 0.35 * Math.sin(time * 6);
      const seen = {};
      for (const z of allZones()) {
        if (!isHome(hintId, z)) continue;
        let r;
        if (z.comp && !s.open[z.comp]) { const cmp = V.comp(z.comp); if (seen[cmp.id]) continue; seen[cmp.id] = 1; r = [cmp.x, cmp.y, cmp.w, cmp.h]; }
        else if (z.when && !z.when(s.open)) { if (seen.lid) continue; seen.lid = 1; r = [502, 204, 62, 14]; }
        else if (z.bag && !zoneActive(z)) { const br = G.rect(z.bag); r = [br.x, br.y, br.w, br.h]; }
        else r = z.anchor === "free" ? [z.x0, z.y, z.x1 - z.x0, z.head] : z.anchor === "top" ? [z.x0, z.y, z.x1 - z.x0, 12] : [z.x0, z.y - 10, z.x1 - z.x0, 12];
        g.fillStyle = "rgba(255,255,255," + (a * 0.28).toFixed(2) + ")"; g.fillRect(r[0], r[1], r[2], r[3]);
        g.fillStyle = "rgba(255,255,255," + a.toFixed(2) + ")";
        for (let x = 0; x < r[2]; x += 4) { g.fillRect(r[0] + x + (Math.floor(time * 6) % 4 < 2 ? 0 : 2), r[1], 2, 1); g.fillRect(r[0] + x, r[1] + r[3] - 1, 2, 1); }
        for (let y = 0; y < r[3]; y += 4) { g.fillRect(r[0], r[1] + y, 1, 2); g.fillRect(r[0] + r[2] - 1, r[1] + y, 1, 2); }
      }
    }
    /* things that are not at home yet, once everything is unpacked */
    if (G.unpacked() && G.mode === "play") {
      for (const id of G.oop()) {
        const p = s.items[id], z = G.zone(p.z); if (z.comp && !s.open[z.comp]) { const cmp = V.comp(z.comp); if (Math.sin(time * 5) > 0) { g.fillStyle = "#f6ae58"; g.fillRect(cmp.x + cmp.w / 2 - 1, cmp.y - 6, 3, 3); g.fillRect(cmp.x + cmp.w / 2, cmp.y - 2, 1, 1); } continue; }
        if (z.bag && !zoneActive(z)) continue;
        const r = G.rect(id), wob = Math.round(Math.sin(time * 9 + r.x) * 0.6);
        g.globalAlpha = 0.6 + 0.4 * Math.sin(time * 5); g.drawImage(PTV.halo(ITEMS[id].poses[p.v].s, "#f6ae58"), r.x - 1 + wob, r.y - 1); g.globalAlpha = 1;
      }
    }
    /* camera bag contents */
    const bags = {};
    for (const d of later) (bags[d.z.id] = bags[d.z.id] || []).push(d);
    for (const id in s.items) if (ITEMS[id].container && s.open["bag:" + id]) {
      const z = bagZone(id); if (!z || !zoneActive(z)) continue;
      const x = z.x0 - 3, y = z.y - 25, w = 72, h = 30, br = G.rect(id);
      g.fillStyle = "#241a2c"; g.fillRect(x + 1, y - 1, w - 2, h + 2); g.fillRect(x - 1, y + 1, w + 2, h - 2); g.fillRect(x, y, w, h);
      g.fillStyle = "#fbf4de"; g.fillRect(x + 1, y, w - 2, h); g.fillRect(x, y + 1, w, h - 2);
      g.fillStyle = "#ead7ae"; g.fillRect(x + 2, y + h - 4, w - 4, 3); g.fillStyle = "#c7a47d"; g.fillRect(x + 2, y + h - 2, w - 4, 1);
      const tx = Math.round(br.x + br.w / 2); g.fillStyle = "#241a2c"; g.fillRect(tx - 3, y + h + 1, 7, 1); g.fillRect(tx - 2, y + h + 2, 5, 1); g.fillRect(tx - 1, y + h + 3, 3, 1);
      g.fillStyle = "#fbf4de"; g.fillRect(tx - 2, y + h, 5, 1); g.fillRect(tx - 1, y + h + 1, 3, 1);
      for (const d of bags[z.id] || []) drawItem(g, d.id, d.p.v, d.r.x, d.r.y);
      if (!(bags[z.id] || []).length) { g.fillStyle = "#c7a47d"; for (let i = 0; i < 3; i++) g.fillRect(x + 28 + i * 6, y + 14, 3, 3); }
    }
    /* selection */
    if (G.sel && !G.held && s.items[G.sel] && s.items[G.sel].z) {
      const r = G.rect(G.sel), d = later.concat(G._list).find((q) => q.id === G.sel);
      if (r && d) g.drawImage(PTV.halo(ITEMS[G.sel].poses[s.items[G.sel].v].s, "#ffffff"), r.x - 1, r.y - 1 - (Math.sin(time * 5) > 0 ? 1 : 0));
    }
    /* ghost: where the thing in hand would land */
    let gh = null, gid = null, gv = 0;
    if (G.held && G.held.cand) { gh = G.held.cand; gid = G.held.id; gv = G.held.v; }
    else if (G.kb && G.sel) { gh = G.kb; gid = G.sel; gv = s.items[gid].v; }
    else if (G.sel && G.hoverIn && !G.held && !ptr) {
      const p = s.items[G.sel];
      const c = candidate(G.sel, p.v, G.hover.x, G.hover.y, G.sel);
      if (c && !(c.z === p.z && Math.abs(c.x - p.x) < 2)) { gh = c; gid = G.sel; gv = p.v; }
    }
    if (gh) {
      const r = G.rect(gid, { z: gh.z, x: gh.x, l: gh.l, e: gh.e, y: gh.y, v: gv });
      if (r) {
        const sp = ITEMS[gid].poses[gv].s;
        g.globalAlpha = 0.62; drawItem(g, gid, gv, r.x, r.y); g.globalAlpha = 0.6 + 0.4 * Math.sin(time * 8);
        g.drawImage(PTV.halo(sp, gh.home ? "#ffffff" : "#f6ae58"), r.x - 1, r.y - 1); g.globalAlpha = 1;
      }
    }
    PTV.combo.drawWorld(g, s);
    /* sparkles and dust */
    for (const f of G.fx) {
      const u = (time - f.t) / f.life; if (u < 0 || u > 1) continue;
      const x = Math.round(f.x + f.vx * u * f.life), y = Math.round(f.y + f.vy * u * f.life);
      g.fillStyle = f.c; g.globalAlpha = 1 - u * u;
      if (f.k === "star") { g.fillRect(x, y, 1, 1); if (u < 0.6) { g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); } }
      else g.fillRect(x, y, 2, 1);
    }
    g.globalAlpha = 1;
  }

  let last = 0, lastDraw = 0;
  function frame(ts) {
    requestAnimationFrame(frame);
    if (document.hidden) { last = ts; return; }
    if (ts - lastDraw < 24) return;
    const dt = Math.min(0.1, (ts - last) / 1000 || 0); last = ts; lastDraw = ts;
    G.time += dt;
    if (G.mode === "idle") return;
    const time = G.time, s = G.s;
    PTV.combo.tick(time);
    /* animate */
    cam.x += (cam.tx - cam.x) * Math.min(1, dt * 9); cam.y += (cam.ty - cam.y) * Math.min(1, dt * 9);
    if (Math.abs(cam.tx - cam.x) < 0.4) cam.x = cam.tx; if (Math.abs(cam.ty - cam.y) < 0.4) cam.y = cam.ty;
    if (s) {
      for (const c of V.comps) { const t = s.open[c.id] || (c.type === "vent" && PTV.combo.ventOpen()) ? 1 : 0, a = G.anim[c.id] || 0; G.anim[c.id] = a + Math.sign(t - a) * Math.min(Math.abs(t - a), dt * 9); }
      const tt = G.mode === "finale" ? G.level.t1 : G.targetT(); G.tNow += (tt - G.tNow) * Math.min(1, dt * 0.9);
      if (G.extT && time > G.extT) G.ext = Math.max(0, G.ext - dt * 1.4);
      const h = G.held;
      if (h) {
        if (h.hover && time - h.hoverAt > 0.38) {
          if (h.hover[0] === "c") G.toggleComp(V.comp(h.hover.slice(2)), true); else s.open["bag:" + h.hover.slice(2)] = true;
          h.hover = null; G.moveHeld(h.cx, h.cy);
        }
        /* drag near an edge to scroll the van */
        const edge = 38, v = G.view(); let mvx = 0;
        if (h.cx < edge) mvx = -1; else if (h.cx > cssW - edge) mvx = 1;
        if (mvx && v.w < 720) { cam.tx += mvx * dt * 150; clampCam(); G.moveHeld(h.cx, h.cy); PTV.ui.camChanged(); }
      }
      if (G.fx.length && G.fx.every((f) => time > f.t + f.life)) G.fx = [];
      PTV.audio.night(SC.at(G.scene, G.tNow).stars > 0.3 || G.scene.rain ? 1 : 0);
    } else if (G.mode === "title") {
      G.tNow = 0.42 + 0.2 * Math.sin(time * 0.02);
    }
    /* draw the world at one pixel per world pixel, then scale it up */
    const c = { x: Math.round(cam.x), y: Math.round(cam.y), w: wb.width, h: wb.height };
    const st = PTV.store;
    const decor = {}; for (const k in V.decor) if (st.decorOn(k)) decor[k] = 1;
    ctx.imageSmoothingEnabled = false;
    if (G.mode === "title") { drawTitle(c, time); return; }
    G._list = s ? drawList() : [];
    G.renderWorld(wbg, c, sbuf, { scene: G.scene, t: G.tNow, time, list: G._list, anim: s ? G.anim : {}, decor, ext: G.ext, overlay: s && G.mode === "play" ? overlay : null, live: true, hop: s && G.mode === "play" ? PTV.combo.hop() : 0 });
    if (s && G.mode === "play") {
      const at = PTV.ui.scoreAt(), k = dpr / cam.s;
      PTV.combo.drawScreen(wbg, G.view(), c, { x: at.x * k, y: at.y * k });
      PTV.ui.scoreTick(dt);
    }
    ctx.drawImage(wb, 0, 0, wb.width * cam.s, wb.height * cam.s);
  }

  /* title: scenery, then the smaller van, then the grass in front of his wheels */
  let tv = null;
  function drawTitle(c, time) {
    const w = wb.width * cam.s, h = wb.height * cam.s, k = cam.s / 2;
    const L = SC.drawBack(wbg, G.scene, G.tNow, time, c, sbuf);
    ctx.drawImage(wb, 0, 0, w, h);
    tv = tv || PTV.mk(V.exterior.width, V.exterior.height);
    const g = PTV.ctx(tv);
    g.clearRect(0, 0, tv.width, tv.height); g.drawImage(V.exterior, 0, 0);
    if (L.amb[1] > 0.01) { g.globalCompositeOperation = "source-atop"; g.globalAlpha = L.amb[1] * 0.85; g.fillStyle = L.amb[0]; g.fillRect(0, 0, tv.width, tv.height); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; }
    ctx.drawImage(tv, (384 - c.x) * cam.s - 384 * k, (366 - c.y) * cam.s - 366 * k, tv.width * k, tv.height * k);
    wbg.clearRect(0, 0, wb.width, wb.height);
    SC.drawFront(wbg, G.scene, G.tNow, time, c, sbuf, L);
    ctx.drawImage(wb, 0, 0, w, h);
  }

  /* Render a saved interior (album, export). */
  G.snapshot = function (snap, scale, sign) {
    const keepS = G.s, keepA = G.anim, keepL = G.level;
    G.s = { items: snap.items, open: snap.lid ? { lid: true } : {}, boxes: [], tray: [] }; G.anim = { lid: snap.lid ? 1 : 0 }; G.level = PTV.level(snap.level);
    const c = { x: 12, y: 58, w: 744, h: 330 }, b = PTV.mk(c.w, c.h), g = PTV.ctx(b), buf = PTV.mk(c.w, c.h);
    const decor = {}; for (const k of snap.decor || []) decor[k] = 1;
    const scene = SC.get(snap.scene);
    G.renderWorld(g, c, buf, { scene, t: G.level.t1, time: 3.3, list: drawList(), anim: G.anim, decor, ext: 0, overlay: null });
    G.s = keepS; G.anim = keepA; G.level = keepL;
    if (sign) {
      const put = (str, x, y, right) => { const sh = PTV.pixText(str, "#241a2c"), t = PTV.pixText(str, "#fbf4de"), X = right ? x - t.width : x; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1]]) g.drawImage(sh, X + dx, y + dy); g.drawImage(t, X, y); };
      put(snap.name, 8, c.h - 24); put("stanleyvanadventures.com", c.w - 8, c.h - 24, true);
    }
    if (!scale || scale === 1) return b;
    const out = PTV.mk(c.w * scale, c.h * scale), og = PTV.ctx(out);
    og.drawImage(b, 0, 0, out.width, out.height);
    return out;
  };

  /* ================= boot ================= */
  G.init = function (cv) {
    canvas = cv; ctx = canvas.getContext("2d");
    V.build();
    canvas.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", (e) => { pts.delete(e.pointerId); pinch = null; if (G.held && G.held.pid === e.pointerId) G.cancel(); ptr = null; });
    canvas.addEventListener("contextmenu", (e) => { e.preventDefault(); G.rotate(); });
    canvas.addEventListener("wheel", (e) => { if (G.mode !== "play") return; e.preventDefault(); G.zoom(e.deltaY < 0 ? 1 : -1, e.clientX, e.clientY); }, { passive: false });
    window.addEventListener("resize", G.resize);
    window.addEventListener("orientationchange", () => setTimeout(G.resize, 200));
    document.addEventListener("visibilitychange", () => PTV.audio.pause(document.hidden));
    G.resize();
    requestAnimationFrame(frame);
  };

  /* ================= test hooks ================= */
  G.debug = {
    /* Unpack and place everything at a valid home. Returns the ids that found no home. */
    solve() {
      const s = G.s, fail = [];
      for (const c of V.comps) if (!c.solo) s.open[c.id] = true;
      const ids = []; for (const b of s.boxes) { ids.push(...b.items); b.items = []; } ids.push(...s.tray); s.tray = [];
      ids.sort((a, b) => { const A = PTV.poseSize(a, 0), B = PTV.poseSize(b, 0); return (ITEMS[b].homes.length < 3 ? 1e4 : 0) + B[0] * B[1] - ((ITEMS[a].homes.length < 3 ? 1e4 : 0) + A[0] * A[1]); });
      const bag = ids.indexOf("camera_bag"); if (bag > 0) { ids.splice(bag, 1); ids.unshift("camera_bag"); }
      for (const id of ids) {
        let done = false;
        const tryAll = () => {
          for (const kind of ITEMS[id].homes) for (const z of allZones()) {
            if (z.kind !== kind) continue;
            if (z.bag) s.open["bag:" + z.bag] = true;
            if (!zoneActive(z)) continue;
            for (let v = 0; v < ITEMS[id].poses.length; v++) { const sp = findSpot(id, v, z, z.x0, z.y); if (sp) { put(id, sp, v); return true; } }
          }
          return false;
        };
        done = tryAll();
        if (!done && !s.open.lid && !inZone("lidTop").length) { s.open.lid = true; done = tryAll(); if (!done) delete s.open.lid; }
        if (!done) { fail.push(id); s.tray.push(id); }
      }
      changed();
      return fail;
    },
    state: () => G.s,
  };
})();
