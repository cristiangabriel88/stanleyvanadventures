/* Pack the Van: the places Stanley parks.
   Each scene is painted once into a wide strip (world x from -256 to 1024), then
   lit by the time of day. Clouds, birds, reeds, rain and snow move on top. */
(function () {
  "use strict";
  const PTV = window.PTV, Pix = PTV.Pix, mix = PTV.mix, col = PTV.col;
  const SW = 1280, OX = 256, SH = 400;
  const SC = (PTV.SC = { SW, OX });

  /* ---------- painters ---------- */
  function ridge(p, base, amp, c, seed, rough, shade) {
    const r = PTV.rng(seed), a1 = r() * 6, a2 = r() * 6, a3 = r() * 6;
    for (let x = -OX; x < SW - OX; x++) {
      const y = Math.round(base - amp * (0.55 * Math.sin(x / 190 + a1) + 0.3 * Math.sin(x / 71 + a2) + (rough || 0.15) * Math.sin(x / 23 + a3)));
      p.r(x, y, 1, SH - y, c);
      if (shade) p.r(x, y, 1, 2, shade);
    }
  }
  function oak(p, x, y, s, c, seed) {
    const r = PTV.rng(seed);
    const th = Math.round(s * 0.55);
    p.r(x - 1, y - th, Math.max(2, Math.round(s / 9)), th, "k2"); p.r(x - 1, y - th, 1, th, "k3");
    const blobs = [];
    for (let i = 0; i < 6; i++) blobs.push([x + r.int(-s * 0.45, s * 0.45), y - th - r.int(0, s * 0.5), r.int(s * 0.38, s * 0.62)]);
    for (const [bx, by, br] of blobs) p.e(bx - br, by - br * 0.8 + 2, br * 2, br * 1.6, c[0]);
    for (const [bx, by, br] of blobs) p.e(bx - br, by - br * 0.8, br * 2 - 2, br * 1.5 - 2, c[1]);
    for (const [bx, by, br] of blobs) { p.e(bx - br * 0.8, by - br * 0.75, br, br * 0.7, c[2]); p.di4(bx - br, by - br * 0.6, br * 2, br, c[0], seed & 3); }
  }
  function pine(p, x, y, h, c, snow) {
    const w = Math.round(h * 0.42);
    p.r(x - 1, y - 4, 2, 4, "k2");
    const tiers = Math.max(3, Math.round(h / 9));
    for (let i = 0; i < tiers; i++) {
      const ty = y - 3 - ((h - 3) * (i + 1)) / tiers, by = y - 3 - ((h - 3) * i) / tiers + 3, tw = (w * (tiers - i)) / tiers + 1;
      p.poly([[x, ty], [x + tw, by], [x - tw, by]], c[0]); p.poly([[x, ty], [x, by], [x - tw, by]], c[1]);
      if (snow) { p.poly([[x, ty], [x + tw * 0.5, ty + (by - ty) * 0.5], [x - tw * 0.5, ty + (by - ty) * 0.5]], "g7"); p.h(x - tw + 1, by - 1, tw, "g6"); }
    }
  }
  function bare(p, x, y, h, c, seed, snow) {
    const r = PTV.rng(seed);
    const br = (x0, y0, ang, len, d) => {
      const x1 = x0 + Math.cos(ang) * len, y1 = y0 - Math.sin(ang) * len;
      p.l(x0, y0, x1, y1, c); if (d > 2) p.l(x0 + 1, y0, x1 + 1, y1, c);
      if (snow && d < 3 && Math.abs(Math.cos(ang)) > 0.5) p.l(x0, y0 - 1, x1, y1 - 1, "g7");
      if (d > 0) { br(x1, y1, ang + 0.3 + r() * 0.5, len * 0.68, d - 1); br(x1, y1, ang - 0.3 - r() * 0.5, len * 0.68, d - 1); if (r() < 0.4) br(x1, y1, ang + (r() - 0.5) * 0.3, len * 0.6, d - 1); }
    };
    br(x, y, Math.PI / 2 + (r() - 0.5) * 0.2, h * 0.36, 4);
  }
  function birch(p, x, y, h, c, seed) {
    const r = PTV.rng(seed);
    p.r(x, y - h, 2, h, "g7"); p.v(x + 1, y - h, h, "g5");
    for (let i = 0; i < h / 5; i++) p.p(x + r.int(0, 1), y - r.int(2, h - 2), "g1");
    for (let i = 0; i < 5; i++) { const bx = x + r.int(-7, 7), by = y - h + r.int(-4, 8), s = r.int(5, 9); p.e(bx - s, by - s * 0.7, s * 2, s * 1.4, c[0]); p.e(bx - s, by - s * 0.8, s * 1.6, s, c[1]); }
  }
  function tufts(p, y0, y1, c, n, seed, len) {
    const r = PTV.rng(seed);
    for (let i = 0; i < n; i++) { const x = r.int(-OX, SW - OX), y = r.int(y0, y1), l = r.int(1, len || 3); p.v(x, y - l, l, c[r.int(0, c.length - 1)]); if (r() < 0.4) p.p(x + 1, y - 1, c[0]); }
  }
  function speck(p, y0, y1, c, n, seed, w) {
    const r = PTV.rng(seed);
    for (let i = 0; i < n; i++) p.h(r.int(-OX, SW - OX), r.int(y0, y1), r.int(1, w || 4), c[r.int(0, c.length - 1)]);
  }
  function rock(p, x, y, w, h, c, seed) {
    const r = PTV.rng(seed), pts = [[x, y]];
    for (let i = 1; i < 6; i++) pts.push([x + (w * i) / 6, y - h * (0.5 + r() * 0.5) * Math.sin((i / 6) * Math.PI) - 2]);
    pts.push([x + w, y]);
    p.poly(pts, c[1]); p.poly(pts.map(([px, py]) => [px + w * 0.25, Math.min(y, py + h * 0.3)]).concat([[x + w, y]]), c[0]);
    p.l(pts[1][0], pts[1][1], pts[2][0], pts[2][1], c[2]); p.l(pts[2][0], pts[2][1], pts[3][0], pts[3][1], c[2]);
  }
  function haystack(p, x, y) {
    p.poly([[x - 9, y], [x - 7, y - 12], [x, y - 22], [x + 7, y - 12], [x + 9, y]], "y1"); p.poly([[x - 9, y], [x - 7, y - 12], [x, y - 22], [x, y]], "y2");
    p.v(x, y - 27, 6, "k2"); p.l(x - 5, y - 10, x - 3, y - 2, "y3"); p.l(x + 3, y - 12, x + 5, y - 3, "o1");
  }
  function sheep(p, x, y, f) {
    p.e(x, y - 7, 10, 7, "g7"); p.e(x + 1, y - 7, 6, 4, "#ffffff"); p.r(x + (f ? -2 : 9), y - 6, 3, 3, "g1"); p.r(x + 2, y - 1, 1, 2, "g1"); p.r(x + 7, y - 1, 1, 2, "g1"); p.h(x + 1, y - 1, 8, "g5");
  }
  function church(p, x, y) {
    p.r(x, y - 16, 18, 16, "g7"); p.r(x + 12, y - 16, 6, 16, "g5"); p.poly([[x - 2, y - 16], [x + 9, y - 25], [x + 20, y - 16]], "k2");
    p.r(x + 4, y - 30, 7, 14, "g6"); p.poly([[x + 2, y - 30], [x + 7.5, y - 48], [x + 13, y - 30]], "k1"); p.poly([[x + 2, y - 30], [x + 7.5, y - 48], [x + 7.5, y - 30]], "k2");
    p.v(x + 7, y - 52, 5, "g1"); p.h(x + 6, y - 50, 3, "g1"); p.r(x + 6, y - 26, 3, 5, "b1"); p.r(x + 13, y - 9, 3, 5, "b1"); p.r(x + 3, y - 6, 4, 6, "k2");
  }
  function shadowUnderVan(p, c) { p.g.fillStyle = c; for (let i = 0; i < 4; i++) p.g.fillRect(52 - i * 6, 362 + i, 676 + i * 12, 1); for (let i = 0; i < 4; i++) p.g.fillRect(34 + i * 8, 366 + i, 712 - i * 16, 1); }

  SC.paint = { ridge, oak, pine, birch, tufts, speck, rock, haystack, sheep, church }; /* also used by tools/pack-the-van/share.html */

  /* ---------- the scenes ---------- */
  const scenes = {};
  SC.scenes = scenes;

  scenes.field = {
    name: "The golden field", ground: "#c99a3a", horizon: 268, ambience: "meadow", birds: true, fireflies: true, clouds: 5,
    sky: [
      { t: 0, top: "#5aa2dc", mid: "#a5d6ec", hor: "#e9f2d6", amb: ["#f0a040", 0], sun: [880, 96], stars: 0 },
      { t: 0.6, top: "#5a86c8", mid: "#f1c27c", hor: "#f9e2a4", amb: ["#e07a28", 0.14], sun: [900, 200], stars: 0 },
      { t: 1, top: "#27295f", mid: "#b8527a", hor: "#f5a05a", amb: ["#352863", 0.44], sun: [910, 262], stars: 0.45 },
    ],
    paint(p, f) {
      ridge(p, 262, 16, "#8fb7b0", 3, 0.1); ridge(p, 272, 10, "#6f9f78", 9, 0.12);
      p.r(-OX, 276, SW, 130, "#d9aa3e");
      for (let i = 0; i < 34; i++) oak(p, -250 + i * 17 + (i % 3) * 5, 282 + (i % 4), 22 + (i % 5) * 3, ["n1", "n2", "n3"], i + 5);
      for (let i = 0; i < 9; i++) oak(p, 760 + i * 30, 280, 20 + (i % 3) * 4, ["n1", "n2", "n3"], i + 80);
      haystack(p, 470, 292); haystack(p, 520, 288); haystack(p, 884, 300);
      p.r(-OX, 300, SW, 110, "#d2a038"); speck(p, 280, 300, ["#e6c058", "#c08a2c"], 300, 4, 9);
      speck(p, 300, 400, ["#e8c45c", "#b9822a", "#dfb046"], 1500, 5, 6); tufts(p, 304, 398, ["#f0d070", "#a8741f", "#e2b548"], 1300, 6, 4);
      p.poly([[560, 400], [640, 330], [700, 318], [1024, 306], [1024, 314], [706, 326], [660, 340], [620, 400]], "#b98a34");
      oak(p, -90, 352, 86, ["n0", "n1", "n2"], 41); oak(p, 842, 346, 70, ["n0", "n1", "n2"], 43);
      shadowUnderVan(p, "rgba(90,60,20,0.45)");
      f.r(-OX, 8, SW, 40, "#c99a3a"); speck(f, 8, 44, ["#e0b24a", "#a8741f"], 500, 8, 5); tufts(f, 6, 44, ["#f0d070", "#a8741f", "#e2b548", "#f6e08c"], 1100, 7, 6);
    },
    sway: [[-90, 352, 86, 41], [842, 346, 70, 43]],
  };

  scenes.title = Object.assign({}, scenes.field, {
    name: "Somewhere in Dobrogea",
    paint(p, f) {
      ridge(p, 246, 26, "#9fb9c8", 13, 0.08); ridge(p, 262, 18, "#86ab9a", 3, 0.1); ridge(p, 274, 10, "#6f9f78", 9, 0.12);
      church(p, 792, 276); for (let i = 0; i < 6; i++) { p.r(752 + i * 9, 271 - (i % 2) * 2, 7, 5, i % 2 ? "g7" : "c3"); p.poly([[751 + i * 9, 271 - (i % 2) * 2], [755.5 + i * 9, 266 - (i % 2) * 2], [760 + i * 9, 271 - (i % 2) * 2]], "r2"); }
      p.r(-OX, 276, SW, 130, "#d9aa3e");
      for (let i = 0; i < 22; i++) oak(p, -250 + i * 17 + (i % 3) * 5, 282 + (i % 4), 22 + (i % 5) * 3, ["n1", "n2", "n3"], i + 5);
      for (let i = 0; i < 6; i++) oak(p, 850 + i * 30, 281, 20 + (i % 3) * 5, ["n1", "n2", "n3"], i + 80);
      haystack(p, -52, 294); haystack(p, -14, 290); haystack(p, 12, 297); haystack(p, 950, 300);
      p.r(-OX, 300, SW, 110, "#d2a038"); speck(p, 280, 300, ["#e6c058", "#c08a2c"], 300, 4, 9);
      speck(p, 300, 400, ["#e8c45c", "#b9822a", "#dfb046"], 1500, 5, 6); tufts(p, 304, 398, ["#f0d070", "#a8741f", "#e2b548"], 1300, 6, 4);
      sheep(p, 752, 306); sheep(p, 774, 311, 1); sheep(p, 800, 304); sheep(p, 930, 318, 1); sheep(p, -36, 316); sheep(p, -200, 310, 1);
      oak(p, -110, 356, 92, ["n0", "n1", "n2"], 41); oak(p, 866, 350, 78, ["n0", "n1", "n2"], 43);
      /* Stanley is half size here, and so is his shadow */
      for (let i = 0; i < 4; i++) p.r(218 - i * 2, 363 + i, 332 + i * 4, 1, "rgba(90,60,20,0.45)");
      f.r(-OX, 8, SW, 40, "#c99a3a"); speck(f, 8, 44, ["#e0b24a", "#a8741f"], 500, 8, 5); tufts(f, 6, 44, ["#f0d070", "#a8741f", "#e2b548", "#f6e08c"], 1100, 7, 6);
    },
    sway: [[-110, 356, 92, 41], [866, 350, 78, 43]],
  });

  scenes.lake = {
    name: "The foggy lake", ground: "#4d6b43", horizon: 262, ambience: "lake", birds: true, fog: 1, clouds: 0, water: [264, 322], reeds: true,
    sky: [
      { t: 0, top: "#a9b7b4", mid: "#c6d0c9", hor: "#e2e7dd", amb: ["#8fa3a8", 0.2], sun: null, stars: 0 },
      { t: 0.7, top: "#93b3c6", mid: "#c3d8d8", hor: "#ebe9d2", amb: ["#8fa3a8", 0.06], sun: [820, 120], stars: 0 },
      { t: 1, top: "#6f9fca", mid: "#b6d6e0", hor: "#f3ecc8", amb: ["#f0c060", 0.06], sun: [860, 150], stars: 0 },
    ],
    paint(p, f) {
      ridge(p, 252, 8, "#a9bdb8", 5, 0.1);
      for (let i = 0; i < 70; i++) pine(p, -250 + i * 19 + (i % 4) * 3, 264, 14 + (i % 5) * 3, ["#7f9f97", "#8fb0a6"]);
      p.r(-OX, 264, SW, 60, "#9db5ad"); p.di(-OX, 264, SW, 8, "#86a39b");
      for (let y = 272; y < 322; y += 2) p.r(-OX, y, SW, 1, y % 4 ? "#93aea6" : "#a8c0b8");
      speck(p, 266, 320, ["#c2d4cc", "#84a098"], 420, 7, 14);
      p.r(-OX, 320, SW, 90, "#55764a"); for (let x = -OX; x < SW - OX; x++) { const y = Math.round(321 + Math.sin(x / 37) * 2 + Math.sin(x / 11) * 1); p.r(x, y - 3, 1, 4, "#3f5d3a"); }
      speck(p, 322, 400, ["#668a54", "#456540", "#7a9a5c"], 1400, 8, 6); tufts(p, 326, 398, ["#7a9a5c", "#3b5637", "#8fae64"], 1000, 9, 4);
      for (const [x, s] of [[-170, 76], [-110, 60], [-40, 88], [810, 80], [880, 64], [950, 90]]) pine(p, x, 350, s, ["#234a3a", "#2f6048"]);
      birch(p, 30, 346, 62, ["#b98a2c", "#e0b040"], 3); birch(p, 778, 350, 70, ["#c0802a", "#e8b848"], 4);
      shadowUnderVan(p, "rgba(30,50,30,0.45)");
      f.r(-OX, 8, SW, 40, "#4d6b43"); speck(f, 8, 44, ["#668a54", "#3b5637"], 500, 10, 5); tufts(f, 6, 44, ["#7a9a5c", "#3b5637", "#8fae64"], 1200, 11, 6);
    },
  };

  scenes.forest = {
    name: "The forest in the rain", ground: "#3a4a38", horizon: 250, ambience: "rain", rain: 1, clouds: 0, puddles: true,
    sky: [
      { t: 0, top: "#5b6878", mid: "#7c8a94", hor: "#a3adb0", amb: ["#2c3a5c", 0.3], sun: null, stars: 0 },
      { t: 0.6, top: "#3d4760", mid: "#5d6880", hor: "#8088a0", amb: ["#1c2448", 0.46], sun: null, stars: 0 },
      { t: 1, top: "#141a33", mid: "#232b4c", hor: "#3a4264", amb: ["#0e1434", 0.62], sun: null, stars: 0 },
    ],
    paint(p, f) {
      for (let i = 0; i < 80; i++) pine(p, -250 + i * 16 + (i % 3) * 4, 262, 44 + (i % 6) * 7, ["#6a7f84", "#78908f"]);
      for (let i = 0; i < 60; i++) pine(p, -246 + i * 22 + (i % 4) * 5, 286, 64 + (i % 5) * 11, ["#3f5c56", "#4d6e62"]);
      p.r(-OX, 284, SW, 120, "#3f5240");
      for (let i = 0; i < 26; i++) { const x = -240 + i * 51 + (i % 3) * 13; if (x > 40 && x < 720) continue; pine(p, x, 340 + (i % 3) * 6, 120 + (i % 4) * 22, ["#1f3a34", "#2a4c40"]); }
      for (let i = 0; i < 14; i++) pine(p, 60 + i * 50, 300, 90 + (i % 4) * 16, ["#2d4a44", "#3a5c4e"]);
      p.r(-OX, 300, SW, 110, "#3f5240"); speck(p, 300, 400, ["#4c6248", "#33443a", "#5a6e4a", "#6a5a3c"], 1600, 12, 6); tufts(p, 304, 398, ["#5a7250", "#2c3c30"], 900, 13, 4);
      for (const [x, y, w] of [[120, 384, 60], [420, 390, 90], [650, 380, 50], [-120, 376, 70], [880, 388, 80]]) { p.e(x, y, w, 8, "#55687a"); p.e(x + 3, y + 1, w - 8, 5, "#6c8092"); p.h(x + 8, y + 2, w / 3, "#8a9cae"); }
      shadowUnderVan(p, "rgba(16,26,24,0.5)");
      f.r(-OX, 8, SW, 40, "#3a4a38"); speck(f, 8, 44, ["#4c6248", "#2c3a30", "#6a5a3c"], 500, 15, 5); tufts(f, 6, 44, ["#5a7250", "#2c3c30", "#6f8a58"], 900, 16, 5);
    },
  };

  scenes.ridge = {
    name: "The old mountains", ground: "#a8873e", horizon: 258, ambience: "wind", birds: true, clouds: 3, milky: true, fireflies: false,
    sky: [
      { t: 0, top: "#4c82c4", mid: "#f0b46c", hor: "#f9de9e", amb: ["#f09030", 0.14], sun: [900, 190], stars: 0 },
      { t: 0.45, top: "#2b2b70", mid: "#b25078", hor: "#f08c4c", amb: ["#40286a", 0.38], sun: [910, 256], stars: 0.35 },
      { t: 1, top: "#060a22", mid: "#131944", hor: "#2b2c66", amb: ["#0c1034", 0.6], sun: null, stars: 1, moon: [180, 70] },
    ],
    paint(p, f) {
      ridge(p, 232, 34, "#8d86b8", 21, 0.2, "#a59ccb"); ridge(p, 250, 26, "#7c6f9c", 22, 0.25, "#9486b3"); ridge(p, 268, 18, "#8a7a62", 23, 0.3, "#a8946e");
      p.r(-OX, 280, SW, 130, "#b8944a"); ridge(p, 286, 6, "#b8944a", 24, 0.3);
      for (const [x, y, w, h, s] of [[-200, 300, 90, 40, 1], [-60, 296, 60, 26, 2], [760, 302, 110, 52, 3], [900, 296, 70, 30, 4], [300, 290, 40, 14, 5], [520, 292, 54, 18, 6]]) rock(p, x, y, w, h, ["#6e6676", "#8d8494", "#b6adba"], s);
      speck(p, 286, 400, ["#caa658", "#9a7a36", "#d8b868"], 1500, 25, 6); tufts(p, 290, 398, ["#dcc070", "#8a6a2c", "#c8a850"], 1000, 26, 4);
      bare(p, -30, 348, 110, "k1", 5); oak(p, -34, 300, 30, ["n0", "n1", "n2"], 6); oak(p, 812, 344, 50, ["n0", "n1", "n2"], 7);
      rock(p, 730, 372, 80, 30, ["#5e5666", "#7d7484", "#a69daa"], 8); rock(p, -140, 376, 70, 24, ["#5e5666", "#7d7484", "#a69daa"], 9);
      shadowUnderVan(p, "rgba(70,50,20,0.45)");
      f.r(-OX, 8, SW, 40, "#a8873e"); speck(f, 8, 44, ["#caa658", "#86682a"], 500, 27, 5); tufts(f, 6, 44, ["#dcc070", "#8a6a2c", "#c8a850"], 900, 28, 5);
      rock(f, 60, 40, 46, 16, ["#5e5666", "#7d7484", "#a69daa"], 10); rock(f, 560, 44, 36, 12, ["#5e5666", "#7d7484", "#a69daa"], 11);
    },
    sway: [[812, 344, 50, 7]],
  };

  scenes.snow = {
    name: "The winter road", ground: "#dfe8f2", horizon: 262, ambience: "snow", snow: 1, clouds: 2, snowcap: true,
    sky: [
      { t: 0, top: "#8cb6e0", mid: "#cde2f2", hor: "#f3f6f8", amb: ["#b8ccf4", 0.08], sun: [860, 130], stars: 0 },
      { t: 0.6, top: "#5a6cb0", mid: "#c8a8c8", hor: "#f6c8b0", amb: ["#5a5a9c", 0.26], sun: [900, 240], stars: 0.1 },
      { t: 1, top: "#1c2558", mid: "#4a4a8c", hor: "#c88aa0", amb: ["#232a66", 0.5], sun: null, stars: 0.7, moon: [150, 80] },
    ],
    paint(p, f) {
      ridge(p, 250, 20, "#b9cde4", 31, 0.1, "#e8f0f8"); ridge(p, 266, 12, "#a4bcd8", 32, 0.12, "#dfe9f4");
      for (let i = 0; i < 60; i++) pine(p, -250 + i * 22 + (i % 4) * 4, 276, 20 + (i % 5) * 5, ["#4d6e7a", "#5f8088"], true);
      p.r(-OX, 274, SW, 130, "#e6eef6"); ridge(p, 282, 5, "#eef4fa", 33, 0.2);
      for (let y = 290; y < 400; y += 9) for (let x = -OX; x < SW - OX; x += 2) { const yy = y + Math.round(Math.sin(x / 40 + y) * 3); if ((x + y) % 4 === 0) p.p(x, yy, "#cfdcec"); }
      speck(p, 284, 400, ["#ffffff", "#d3e0ee"], 700, 34, 8);
      for (let i = 0; i < 9; i++) { const x = [-220, -150, -70, 20, 760, 830, 900, 960, 1000][i]; bare(p, x, 340 + (i % 3) * 8, 90 + (i % 4) * 14, "#4a3c40", i + 3, true); }
      for (const [x, s] of [[-180, 70], [790, 84], [940, 66]]) pine(p, x, 356, s, ["#2f5058", "#3d6468"], true);
      p.poly([[540, 400], [640, 330], [700, 316], [1024, 300], [1024, 310], [706, 326], [668, 340], [640, 400]], "#d3dfec");
      shadowUnderVan(p, "rgba(90,110,150,0.4)");
      f.r(-OX, 8, SW, 40, "#dfe8f2"); for (let x = -OX; x < SW - OX; x++) { const y = Math.round(8 + Math.sin(x / 31) * 2 + Math.sin(x / 9)); f.r(x, y - 2, 1, 3, "#f4f8fc"); }
      speck(f, 10, 44, ["#ffffff", "#c8d6e8"], 400, 35, 8);
    },
  };

  scenes.sea = {
    name: "The Black Sea shore", ground: "#d6bc88", horizon: 270, ambience: "sea", birds: true, clouds: 6, water: [270, 314], waves: true,
    sky: [
      { t: 0, top: "#57a0da", mid: "#a6d8f0", hor: "#f6e8c4", amb: ["#f0c060", 0.03], sun: [780, 110], stars: 0 },
      { t: 0.55, top: "#48589f", mid: "#e68aa0", hor: "#f9c88e", amb: ["#b04a78", 0.2], sun: [820, 254], stars: 0.1 },
      { t: 1, top: "#0b1036", mid: "#262868", hor: "#674a8a", amb: ["#141440", 0.56], sun: null, stars: 0.9, moon: [820, 90] },
    ],
    paint(p, f) {
      p.r(-OX, 270, SW, 46, "#3f86b4"); p.r(-OX, 270, SW, 3, "#6fb0d0"); p.di(-OX, 273, SW, 3, "#5a9cc4");
      for (let y = 276; y < 314; y += 3) p.r(-OX, y, SW, 1, "#4f96c0");
      speck(p, 272, 312, ["#8cc6e0", "#2f6f9c"], 500, 41, 12);
      p.r(-OX, 312, SW, 90, "#dcc490"); for (let x = -OX; x < SW - OX; x++) { const y = Math.round(313 + Math.sin(x / 60) * 3 + Math.sin(x / 17) * 1); p.r(x, y - 3, 1, 5, "#ecdcb0"); p.r(x, y - 4, 1, 1, "#ffffff"); }
      speck(p, 318, 400, ["#e8d4a4", "#c4a874", "#f2e2b8"], 1500, 42, 7);
      for (let i = 0; i < 40; i++) { const r = PTV.rng(i + 50), x = r.int(-OX, SW - OX), y = r.int(336, 398); if (x > 20 && x < 740 && y > 350) continue; for (let k = -2; k <= 2; k++) p.l(x, y, x + k * 2, y - 7 + Math.abs(k), k % 2 ? "#7a9a5c" : "#9cb46c"); }
      p.poly([[-256, 330], [-120, 322], [-20, 334], [-256, 350]], "#e8d4a4"); p.poly([[800, 336], [900, 322], [1024, 326], [1024, 346]], "#e8d4a4");
      for (const [x, y] of [[-60, 372], [300, 392], [790, 380], [900, 366]]) { p.e(x, y, 7, 4, "p3"); p.p(x + 2, y + 1, "g7"); }
      shadowUnderVan(p, "rgba(110,80,40,0.4)");
      f.r(-OX, 8, SW, 40, "#d6bc88"); speck(f, 8, 44, ["#e8d4a4", "#b89c68"], 500, 43, 6);
      for (let i = 0; i < 26; i++) { const r = PTV.rng(i + 90), x = r.int(-OX, SW - OX), y = r.int(14, 40); for (let k = -2; k <= 2; k++) f.l(x, y, x + k * 2, y - 8 + Math.abs(k), k % 2 ? "#7a9a5c" : "#9cb46c"); }
    },
  };

  /* ---------- building ---------- */
  function build(s) {
    if (s.stat) return s;
    const p = new Pix(SW, SH), f = new Pix(SW, 48);
    p.g.translate(OX, 0); f.g.translate(OX, 0);
    s.paint(p, f);
    s.stat = p.c; s.fore = f.c;
    /* near trees that sway are re-drawn as separate canopies */
    s.swayS = (s.sway || []).map(([x, y, sz, seed]) => {
      const c = new Pix(sz * 2 + 8, sz * 2);
      c.g.translate(sz + 4 - x, sz * 2 - y + Math.round(sz * 0.3)); oak(c, x, y, sz, ["n0", "n1", "n2"], seed);
      c.g.setTransform(1, 0, 0, 1, 0, 0); c.g.clearRect(0, sz * 2 - Math.round(sz * 0.3) - 2, sz * 2 + 8, sz);
      return { c: c.c, x: x - sz - 4, y: y - sz * 2 - Math.round(sz * 0.3) };
    });
    const r = PTV.rng(77);
    s.cloudS = [];
    for (let i = 0; i < (s.clouds || 0); i++) {
      const w = r.int(40, 90), c = new Pix(w, 20);
      for (let k = 0; k < 5; k++) { const bw = r.int(w * 0.3, w * 0.55), bx = r.int(0, w - bw); c.e(bx, r.int(2, 8), bw, r.int(8, 12), "#ffffff"); }
      c.r(4, 14, w - 8, 4, "#ffffff"); c.di(6, 15, w - 12, 3, "#dfe8f0"); c.clr(0, 18, w, 2);
      s.cloudS.push({ c: c.c, x: r.int(0, SW), y: r.int(30, 170), v: 1.5 + r() * 2.5 });
    }
    s.starS = [];
    for (let i = 0; i < 170; i++) s.starS.push([r.int(0, SW), r.int(-120, 250), r(), r() < 0.12]);
    if (s.milky) for (let i = 0; i < 420; i++) { const u = r(), x = u * SW, y = 190 - u * 300 + (r() + r() + r() - 1.5) * 46; s.starS.push([x | 0, y | 0, r() * 0.6, false]); }
    s.reedS = [];
    if (s.reeds) for (let i = 0; i < 46; i++) { const x = r.int(-OX, SW - OX); if (x > 30 && x < 730 && i % 3) continue; s.reedS.push([x, r.int(322, 334), r.int(14, 30), r() * 6]); }
    return s;
  }
  SC.get = (id) => build(scenes[id] || scenes.field);

  /* ---------- time of day ---------- */
  SC.at = function (s, t) {
    const k = s.sky; let a = k[0], b = k[k.length - 1];
    for (let i = 0; i < k.length - 1; i++) if (t >= k[i].t && t <= k[i + 1].t) { a = k[i]; b = k[i + 1]; break; }
    const u = b.t === a.t ? 0 : Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t)));
    const lerpP = (p, q) => (p && q ? [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u] : u < 0.5 ? p : q);
    return {
      top: mix(a.top, b.top, u), mid: mix(a.mid, b.mid, u), hor: mix(a.hor, b.hor, u),
      amb: [mix(a.amb[0], b.amb[0], u), a.amb[1] + (b.amb[1] - a.amb[1]) * u],
      sun: lerpP(a.sun, b.sun), sunA: a.sun && b.sun ? 1 : a.sun ? 1 - u : b.sun ? u : 0,
      moon: b.moon || a.moon || null, moonA: b.moon ? (a.moon ? 1 : u) : 0,
      stars: a.stars + (b.stars - a.stars) * u,
    };
  };

  const skyCache = {};
  function skyPattern(s, t, key) {
    const q = Math.round(t * 48);
    const kk = key + q;
    if (skyCache[kk]) return skyCache[kk];
    const L = SC.at(s, q / 48), H = s.horizon + 8, c = PTV.mk(2, H), g = PTV.ctx(c), N = 18;
    const colAt = (i) => { const f = i / (N - 1); return f < 0.55 ? mix(L.top, L.mid, f / 0.55) : mix(L.mid, L.hor, (f - 0.55) / 0.45); };
    for (let y = 0; y < H; y++) {
      const f = (y / H) * N, i = Math.min(N - 1, Math.floor(f)), fr = f - i;
      g.fillStyle = colAt(i); g.fillRect(0, y, 2, 1);
      if (fr > 0.7 && i < N - 1) { g.fillStyle = colAt(i + 1); g.fillRect(y & 1, y, 1, 1); }
    }
    return (skyCache[kk] = { c, L });
  }

  /* Sky and everything behind the van. cam = {x,y,w,h} in world pixels. */
  SC.drawBack = function (g, s, t, time, cam, buf) {
    const sk = skyPattern(s, t, s.name), L = SC.at(s, t);
    g.fillStyle = L.top; g.fillRect(0, 0, cam.w, cam.h);
    for (let x = 0; x < cam.w; x += 2) g.drawImage(sk.c, x, -cam.y);
    /* stars */
    if (L.stars > 0.02) {
      for (let i = 0; i < s.starS.length; i++) {
        const st = s.starS[i], x = st[0] - OX - cam.x, y = st[1] - cam.y;
        if (x < 0 || y < 0 || x >= cam.w || y >= cam.h) continue;
        const tw = 0.55 + 0.45 * Math.sin(time * (1 + st[2] * 2) + i);
        g.globalAlpha = Math.min(1, L.stars * (0.35 + st[2] * 0.65) * tw);
        g.fillStyle = "#fff"; g.fillRect(x, y, 1, 1);
        if (st[3]) { g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); }
      }
      g.globalAlpha = 1;
    }
    const disc = (pos, r, c1, c2, a) => {
      if (!pos || a <= 0.02) return;
      g.globalAlpha = a;
      const gl = PTV.glow(r * 3, c2); g.drawImage(gl, Math.round(pos[0] - cam.x - r * 3), Math.round(pos[1] - cam.y - r * 3));
      g.fillStyle = c1;
      for (let j = -r; j < r; j++) { const half = Math.round(Math.sqrt(r * r - (j + 0.5) * (j + 0.5))); g.fillRect(Math.round(pos[0] - cam.x) - half, Math.round(pos[1] - cam.y) + j, half * 2, 1); }
      g.globalAlpha = 1;
    };
    disc(L.sun, 11, mix("#fff6c8", "#ffb86a", Math.min(1, t * 1.2)), "#ffe9a0", L.sunA);
    disc(L.moon, 9, "#f4f2e0", "#c8d0ff", L.moonA);
    if (L.moon && L.moonA > 0.02) { g.globalAlpha = L.moonA; g.fillStyle = "#d8d6c4"; g.fillRect(Math.round(L.moon[0] - cam.x) - 3, Math.round(L.moon[1] - cam.y) - 2, 3, 2); g.fillRect(Math.round(L.moon[0] - cam.x) + 2, Math.round(L.moon[1] - cam.y) + 3, 2, 2); g.globalAlpha = 1; }

    /* scenery into the buffer, then tint it by the hour */
    const b = buf.getContext("2d");
    b.globalCompositeOperation = "source-over"; b.clearRect(0, 0, cam.w, cam.h);
    for (const cl of s.cloudS) {
      const x = ((cl.x + time * cl.v) % (SW + 120)) - 120 - OX;
      b.drawImage(cl.c, Math.round(x - cam.x), Math.round(cl.y - cam.y));
    }
    strip(b, s.stat, cam, -cam.y);
    for (let i = 0; i < s.swayS.length; i++) { const w = s.swayS[i]; b.drawImage(w.c, w.x - cam.x + Math.round(Math.sin(time * 0.8 + i * 2) * 1.2), w.y - cam.y); }
    if (s.water) {
      b.fillStyle = "rgba(255,255,255,0.35)";
      for (let i = 0; i < 46; i++) {
        const y = s.water[0] + 4 + ((i * 37) % (s.water[1] - s.water[0] - 6)), x = ((i * 97 + time * (3 + (i % 5))) % SW) - OX, w = 3 + (i % 4) * 2;
        if (Math.sin(time * 1.3 + i) > -0.2) b.fillRect(Math.round(x - cam.x), y - cam.y, w, 1);
      }
      if (s.waves) for (let k = 0; k < 3; k++) {
        const ph = (time * 0.16 + k / 3) % 1, y = Math.round(300 + ph * 14);
        b.fillStyle = "rgba(255,255,255," + (0.9 * Math.sin(ph * Math.PI)).toFixed(2) + ")";
        for (let x = -OX; x < SW - OX; x += 4) b.fillRect(x - cam.x, y - cam.y + Math.round(Math.sin(x / 26 + k * 2) * 1.5), 3, 1);
      }
    }
    for (const rd of s.reedS) {
      const sw = Math.sin(time * 1.1 + rd[3]);
      for (let j = 0; j < rd[2]; j++) { b.fillStyle = j > rd[2] - 5 ? "#6b4a2a" : j % 5 ? "#5c7a44" : "#7a9a58"; b.fillRect(Math.round(rd[0] + (sw * j * j) / 300) - cam.x, rd[1] - j - cam.y, j > rd[2] - 5 ? 2 : 1, 1); }
    }
    if (L.amb[1] > 0.005) { b.globalCompositeOperation = "source-atop"; b.globalAlpha = L.amb[1]; b.fillStyle = L.amb[0]; b.fillRect(0, 0, cam.w, cam.h); b.globalAlpha = 1; b.globalCompositeOperation = "source-over"; }
    g.drawImage(buf, 0, 0);

    if (s.fog) {
      const a = s.fog * Math.max(0, 1 - t * 1.15);
      if (a > 0.02) {
        g.fillStyle = "rgba(232,238,232," + (a * 0.14).toFixed(3) + ")"; g.fillRect(0, 236 - cam.y, cam.w, 110);
        for (let k = 0; k < 6; k++) {
          const y = 228 + k * 20 + Math.round(Math.sin(time * 0.2 + k) * 4), x = ((time * (3 + k * 2) + k * 330) % 1000) - 800;
          for (let j = 0; j < 6; j++) { g.fillStyle = "rgba(232,238,232," + (a * 0.07).toFixed(3) + ")"; g.fillRect(Math.round(x + j * 36 - cam.x), y + j * 2 - cam.y, 1800 - j * 72, 14 - j * 2); }
        }
      }
    }
    /* birds */
    if (s.birds && L.stars < 0.4) {
      const cyc = 23, ph = (time % cyc) / cyc, flock = Math.floor(time / cyc);
      if (ph < 0.6) {
        const r = PTV.rng(flock * 13 + 5), dir = r() < 0.5 ? 1 : -1, n = r.int(3, 6), y0 = r.int(70, 190);
        g.fillStyle = mix("#2a2a3a", L.top, 0.3);
        for (let i = 0; i < n; i++) {
          const u = ph / 0.6, x = (dir > 0 ? -OX + u * (SW + 80) : SW - OX - u * (SW + 80)) - i * 14 * dir + ((i * 7) % 5), y = y0 + ((i * 11) % 9) - i * 3 + Math.sin(time * 2 + i) * 2;
          const flap = Math.sin(time * 9 + i * 1.7) > 0, X = Math.round(x - cam.x), Y = Math.round(y - cam.y);
          g.fillRect(X, Y, 2, 1); g.fillRect(X - 2, Y + (flap ? -1 : 1), 2, 1); g.fillRect(X + 2, Y + (flap ? -1 : 1), 2, 1);
        }
      }
    }
    /* rain and snow behind the van */
    weather(g, s, time, cam, 0);
    return L;
  };

  function weather(g, s, time, cam, layer) {
    if (s.rain) {
      g.fillStyle = "rgba(200,220,240,0.5)";
      const n = Math.round((cam.w * cam.h) / (layer ? 2600 : 520));
      for (let i = 0; i < n; i++) {
        const sp = 300 + ((i * 53) % 130), x = (((i * 197.3 + layer * 71) % cam.w) + time * -40 + cam.w * 9) % cam.w, y = (((i * 91.7) % cam.h) + time * sp) % cam.h;
        g.fillRect(x | 0, y | 0, 1, 3); g.fillRect((x | 0) - 1, (y | 0) + 3, 1, 2);
      }
    }
    if (s.snow) {
      const n = Math.round((cam.w * cam.h) / (layer ? 4200 : 900));
      for (let i = 0; i < n; i++) {
        const sp = 14 + ((i * 53) % 22), x = (((i * 197.3 + layer * 71) % cam.w) + Math.sin(time * 0.7 + i) * 6 + time * 5 + cam.w * 9) % cam.w, y = (((i * 91.7) % cam.h) + time * sp) % cam.h;
        g.fillStyle = i % 3 ? "rgba(255,255,255,0.9)" : "rgba(230,240,255,0.7)";
        g.fillRect(x | 0, y | 0, i % 7 === 0 ? 2 : 1, i % 7 === 0 ? 2 : 1);
      }
    }
  }

  /* the painted strip, mirrored past both ends so any screen width is covered */
  function strip(b, img, cam, y) {
    const x = -OX - cam.x;
    b.drawImage(img, x, y);
    if (x > 0) { b.save(); b.translate(x, 0); b.scale(-1, 1); b.drawImage(img, 0, y); b.restore(); }
    if (x + SW < cam.w) { b.save(); b.translate(x + SW * 2, 0); b.scale(-1, 1); b.drawImage(img, 0, y); b.restore(); }
  }
  /* Grass, sand or snow in front of the wheels, fog, fireflies. Drawn after the van. */
  SC.drawFront = function (g, s, t, time, cam, buf, L) {
    const b = buf.getContext("2d");
    b.globalCompositeOperation = "source-over"; b.clearRect(0, 0, cam.w, cam.h);
    strip(b, s.fore, cam, 356 - cam.y);
    /* below the strip the ground simply carries on */
    for (let y = 404; y - cam.y < cam.h; y += 30) { b.save(); b.beginPath(); b.rect(0, y - cam.y, cam.w, 30); b.clip(); strip(b, s.fore, cam, y - 16 - cam.y); b.restore(); }
    if (s.puddles) {
      b.fillStyle = "rgba(210,225,240,0.6)";
      for (let i = 0; i < 16; i++) { const ph = (time * 1.4 + i * 0.37) % 1, x = ((i * 173) % 1100) - 200, y = 376 + ((i * 29) % 20), w = Math.round(2 + ph * 8); if (ph < 0.7) { b.fillRect(x - w - cam.x, y - cam.y, 2, 1); b.fillRect(x + w - cam.x, y - cam.y, 2, 1); b.fillRect(x - cam.x, y - 1 - cam.y, 1, 1); } }
    }
    if (L.amb[1] > 0.005) { b.globalCompositeOperation = "source-atop"; b.globalAlpha = L.amb[1]; b.fillStyle = L.amb[0]; b.fillRect(0, 0, cam.w, cam.h); b.globalAlpha = 1; b.globalCompositeOperation = "source-over"; }
    g.drawImage(buf, 0, 0);
    if (s.fog) {
      const a = s.fog * Math.max(0, 1 - t * 1.15);
      if (a > 0.02) for (let k = 0; k < 3; k++) {
        const y = 350 + k * 14, x = ((time * (5 + k * 3) + k * 400) % 900) - 700;
        g.fillStyle = "rgba(232,238,232," + (a * 0.2).toFixed(3) + ")";
        for (let j = 0; j < 4; j++) g.fillRect(Math.round(x + j * 40 - cam.x), y + j * 2 - cam.y, 1700 - j * 80, 2);
      }
    }
    if (s.fireflies && L.stars > 0.2) {
      for (let i = 0; i < 16; i++) {
        const x = ((i * 211) % 1180) - 220 + Math.sin(time * 0.5 + i) * 14, y = 330 + ((i * 53) % 50) + Math.cos(time * 0.7 + i * 2) * 6;
        if (Math.sin(time * 1.6 + i * 1.9) > 0.1) { g.fillStyle = "#f6f08a"; g.fillRect(Math.round(x - cam.x), Math.round(y - cam.y), 1, 1); g.fillStyle = "rgba(246,240,138,0.3)"; g.fillRect(Math.round(x - cam.x) - 1, Math.round(y - cam.y) - 1, 3, 3); }
      }
    }
    weather(g, s, time, cam, 1);
  };
})();
