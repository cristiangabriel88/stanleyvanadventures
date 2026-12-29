/* Pack the Van: Stanley himself.
   The cutaway interior, the exterior, every cupboard and drawer, and the places things can go.
   World is 768 x 400 pixels; the van's nose points right. */
(function () {
  "use strict";
  const PTV = window.PTV, Pix = PTV.Pix;
  const W = 768, H = 400, GROUND = 366, FLOOR = 306;
  const VAN = (PTV.VAN = { W, H, GROUND, FLOOR });

  const L1 = "#dccdae", L2 = "#cfbd9a", L3 = "#b9a482", LOFT1 = "#d6c8ac", LOFT2 = "#c6b696";

  /* ---------- materials ---------- */
  function wood(p, x, y, w, h, seed, pal) {
    pal = pal || ["w4", "w3", "w5", "w2"];
    const r = PTV.rng(seed || x * 31 + y * 7 + w);
    p.r(x, y, w, h, pal[0]);
    const n = Math.round((w * h) / 64);
    for (let i = 0; i < n; i++) {
      const len = r.int(4, Math.max(5, Math.min(18, w - 2))), yy = y + r.int(0, h - 1), xx = x + r.int(0, Math.max(0, w - len));
      p.h(xx, yy, Math.min(len, x + w - xx), r() < 0.6 ? pal[1] : pal[2]);
    }
    if (w > 20 && h > 14) { const kx = x + r.int(5, w - 8), ky = y + r.int(4, h - 5); p.h(kx, ky, 3, pal[3]); p.p(kx + 1, ky - 1, pal[1]); p.p(kx + 1, ky + 1, pal[1]); }
  }
  function tweed(p, x, y, w, h, a, b, c) {
    a = a || "g3"; b = b || "g4"; c = c || "g2";
    p.r(x, y, w, h, a);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const X = x + i, Y = y + j, band = (X >> 2) & 1;
      const k = (((band ? X + Y : X - Y) % 4) + 4) % 4;
      if (k === 0) p.p(X, Y, b); else if (k === 2 && ((X + Y) & 1)) p.p(X, Y, c);
    }
  }
  function handle(p, x, y) {
    p.rr(x, y, 9, 7, "k3", 2); p.r(x + 2, y + 2, 5, 3, "k1"); p.h(x + 2, y + 1, 5, "k4"); p.h(x + 2, y + 5, 5, "k2"); p.p(x + 2, y + 2, "ink");
  }
  function panel(w, h, seed, opt) {
    opt = opt || {};
    const p = new Pix(w, h);
    wood(p, 0, 0, w, h, seed);
    p.h(0, 0, w, "w5"); p.v(0, 0, h, "w5"); p.h(0, h - 1, w, "w2"); p.v(w - 1, 0, h, "w2");
    p.h(0, h - 1, w, "w1");
    if (opt.inset) { p.h(3, 3, w - 6, "w3"); p.v(3, 3, h - 6, "w3"); p.h(3, h - 4, w - 6, "w5"); p.v(w - 4, 3, h - 6, "w5"); }
    if (opt.handle !== false) handle(p, opt.hx !== undefined ? opt.hx : Math.floor(w / 2) - 4, opt.hy !== undefined ? opt.hy : Math.floor(h / 2) - 3);
    if (opt.deco) opt.deco(p);
    return p.c;
  }

  /* ---------- compartments ---------- */
  const comps = (VAN.comps = [
    { id: "bench", type: "drawer", x: 144, y: 268, w: 82, h: 34, name: "Under-bench locker" },
    { id: "wardU", type: "door", hinge: "l", x: 352, y: 152, w: 60, h: 74, name: "Wardrobe" },
    { id: "wardL", type: "door", hinge: "l", x: 352, y: 232, w: 60, h: 70, name: "Linen cupboard" },
    { id: "dr1", type: "drawer", x: 420, y: 224, w: 76, h: 22, name: "Top drawer" },
    { id: "dr2", type: "drawer", x: 420, y: 246, w: 76, h: 22, name: "Middle drawer" },
    { id: "dr3", type: "drawer", x: 420, y: 268, w: 76, h: 22, name: "Bottom drawer" },
    { id: "fridge", type: "door", hinge: "r", x: 504, y: 238, w: 58, h: 66, name: "Fridge" },
    { id: "rearA", type: "door", hinge: "l", x: 54, y: 150, w: 60, h: 36, name: "Rear cupboard" },
    { id: "rearB", type: "door", hinge: "l", x: 54, y: 188, w: 60, h: 36, name: "Rear cupboard" },
    { id: "glove", type: "drawer", x: 656, y: 238, w: 30, h: 24, name: "Glovebox" },
    { id: "lid", type: "lid", solo: true, x: 502, y: 204, w: 62, h: 14, name: "Stove lid" },
    /* the roof vent holds nothing; x,y,w,h is where you tap, vx is the hatch itself */
    { id: "vent", type: "vent", solo: true, x: 282, y: 80, w: 52, h: 32, vx: 288, vw: 40, name: "Roof vent" },
  ]);
  VAN.comp = (id) => comps.find((c) => c.id === id);

  /* ---------- zones: where things can rest ----------
     anchor "bottom": items stand on y (lane k stands 3px nearer). "top": items hang from y.
     "free": items pin anywhere inside the rect. */
  const Z = (id, kind, x0, x1, y, head, o) => Object.assign({ id, kind, x0, x1, y, head, lanes: 1, anchor: "bottom", z: 5 }, o || {});
  const zones = (VAN.zones = [
    Z("loftWall", "wall", 62, 200, 108, 16, { anchor: "free", z: 1, name: "Loft wall", sec: 0 }),
    Z("loft", "bed", 60, 342, 128, 21, { lanes: 2, z: 2, name: "Loft bed", sec: 0 }),
    Z("hooks", "hooks", 264, 342, 153, 82, { anchor: "top", z: 3, name: "Hooks by the window", sec: 1 }),
    Z("rearA", "cupboard", 57, 111, 184, 30, { comp: "rearA", z: 3, name: "Rear cupboard", sec: 0 }),
    Z("rearB", "cupboard", 57, 111, 222, 30, { comp: "rearB", z: 3, name: "Rear cupboard", sec: 0 }),
    Z("rearBed", "seat", 56, 114, 247, 20, { z: 3, name: "Rear mattress", sec: 0 }),
    Z("boot", "boot", 56, 114, 302, 43, { lanes: 2, z: 4, name: "Trunk", sec: 0 }),
    Z("bench", "seat", 140, 252, 247, 58, { lanes: 2, z: 5, name: "Bench seat", sec: 0 }),
    Z("benchDrawer", "bigdrawer", 147, 223, 299, 27, { comp: "bench", z: 5, name: "Under-bench locker", sec: 0 }),
    Z("wardRail", "rail", 355, 409, 157, 67, { anchor: "top", comp: "wardU", z: 4, name: "Wardrobe rail", sec: 1 }),
    Z("wardS1", "wardrobe", 354, 410, 265, 30, { comp: "wardL", z: 4, name: "Linen cupboard", sec: 1 }),
    Z("wardS2", "wardrobe", 354, 410, 301, 32, { comp: "wardL", z: 4, name: "Linen cupboard", sec: 1 }),
    Z("counter", "counter", 420, 498, 215, 58, { z: 5, name: "Worktop", sec: 2 }),
    Z("dr1", "drawer", 423, 493, 243, 16, { comp: "dr1", z: 5, name: "Top drawer", sec: 2 }),
    Z("dr2", "drawer", 423, 493, 265, 16, { comp: "dr2", z: 5, name: "Middle drawer", sec: 2 }),
    Z("dr3", "drawer", 423, 493, 287, 16, { comp: "dr3", z: 5, name: "Bottom drawer", sec: 2 }),
    Z("lidTop", "counter", 504, 562, 209, 52, { z: 5, name: "Worktop", sec: 2, when: (o) => !o.lid }),
    Z("stove", "stove", 505, 539, 211, 54, { z: 5, name: "Stove", sec: 2, when: (o) => o.lid }),
    Z("sink", "sink", 542, 562, 213, 26, { z: 5, name: "Sink", sec: 2, when: (o) => o.lid }),
    Z("fridge1", "fridge", 507, 559, 269, 27, { comp: "fridge", z: 5, name: "Fridge", sec: 2 }),
    Z("fridge2", "fridge", 507, 559, 301, 28, { comp: "fridge", z: 5, name: "Fridge", sec: 2 }),
    Z("table", "table", 263, 341, 225, 62, { lanes: 2, z: 6, name: "Table", sec: 1 }),
    Z("floor", "floor", 264, 346, 304, 68, { z: 7, name: "By the door", sec: 1 }),
    Z("seat", "seat", 592, 630, 252, 56, { z: 5, name: "Front seat", sec: 3 }),
    Z("dash", "dash", 644, 684, 225, 22, { z: 5, name: "Dashboard", sec: 3 }),
    Z("glove", "glove", 658, 684, 259, 18, { comp: "glove", z: 5, name: "Glovebox", sec: 3 }),
  ]);
  VAN.zone = (id) => zones.find((z) => z.id === id);
  VAN.sections = [
    { name: "Rear", x0: 36, x1: 262 }, { name: "Table", x0: 240, x1: 440 }, { name: "Kitchen", x0: 340, x1: 574 }, { name: "Cab", x0: 540, x1: 736 },
  ];
  VAN.lights = [[120, 152], [200, 152], [300, 152], [382, 152], [460, 152], [530, 152], [600, 156], [261, 122]];
  VAN.silhouette = [[38, 146], [38, 110], [58, 92], [608, 92], [652, 150], [694, 232], [726, 264], [728, 336], [36, 336]];

  /* ---------- the cutaway ---------- */
  function roofInnerY(x) { return x <= 600 ? 106 : 106 + (x - 600); }
  VAN.roofInnerY = roofInnerY;

  function drawWheel(p, cx, cy) {
    p.e(cx - 27, cy - 27, 54, 54, "g0"); p.eo(cx - 27, cy - 27, 54, 54, "ink"); p.eo(cx - 25, cy - 25, 50, 50, "g1");
    p.e(cx - 17, cy - 17, 34, 34, "g4"); p.eo(cx - 17, cy - 17, 34, 34, "g2"); p.e(cx - 15, cy - 16, 28, 28, "g5"); p.e(cx - 13, cy - 13, 26, 26, "g4");
    for (let a = 0; a < 8; a++) { const x = Math.round(cx + Math.cos((a * Math.PI) / 4 + 0.39) * 10), y = Math.round(cy + Math.sin((a * Math.PI) / 4 + 0.39) * 10); p.r(x - 1, y - 1, 3, 3, "g1"); p.p(x - 1, y - 1, "g2"); }
    p.e(cx - 5, cy - 5, 10, 10, "g2"); p.e(cx - 4, cy - 4, 7, 7, "g5"); p.p(cx - 2, cy - 2, "g7");
    for (let a = 0; a < 20; a++) { const x = Math.round(cx + Math.cos(a * 0.314) * 23), y = Math.round(cy + Math.sin(a * 0.314) * 23); p.p(x, y, "g2"); }
  }
  function drawSill(p, x0, x1) {
    p.r(x0, FLOOR, x1 - x0, 28, "t3"); p.h(x0, FLOOR, x1 - x0, "t4"); p.h(x0, FLOOR + 1, x1 - x0, "t4");
    p.r(x0, FLOOR + 12, x1 - x0, 4, "u2"); p.h(x0, FLOOR + 12, x1 - x0, "u3");
    p.r(x0, FLOOR + 22, x1 - x0, 6, "t2"); p.h(x0, FLOOR + 27, x1 - x0, "t0"); p.r(x0, FLOOR + 28, x1 - x0, 3, "g0");
  }
  function dots(p, ox, oy, sc) {
    /* the pastel dots that climb Stanley's side */
    const d = [[0, 0, 5, "p2"], [8, -5, 4, "t5"], [5, -13, 5, "g7"], [14, -10, 3, "p3"], [16, -20, 5, "p2"], [24, -16, 3, "t5"], [9, -24, 3, "p3"], [27, -27, 4, "g7"], [20, -32, 3, "p2"], [33, -22, 3, "p3"], [36, -34, 4, "t5"], [30, -40, 2, "p3"], [-6, -8, 3, "t5"], [42, -28, 2, "g7"], [-10, 2, 2, "p3"], [46, -40, 3, "p2"]];
    for (const [x, y, s, c] of d) { const S = Math.max(2, Math.round(s * sc)); p.e(ox + Math.round(x * sc), oy + Math.round(y * sc), S, S, c); }
  }

  function buildBack() {
    const p = new Pix(W, H);
    /* far wall */
    p.r(52, 146, 640, 160, L1); p.di4(52, 146, 640, 160, L2, 0);
    p.poly([[52, 146], [52, 112], [58, 106], [600, 106], [644, 150], [644, 146]], LOFT1);
    for (let x = 100; x < 600; x += 92) p.v(x, 106, 30, LOFT2);
    p.di4(52, 126, 560, 12, LOFT2, 1);
    /* boot recess */
    p.r(52, 146, 64, 160, L2); p.di4(52, 146, 64, 160, L3, 2); p.v(115, 146, 160, L3);
    /* floor */
    p.r(52, 296, 640, 10, "c2"); p.di4(52, 296, 640, 10, "c1", 1); p.h(52, 296, 640, "c3"); p.h(52, 305, 640, "c1");

    /* windows: holes, frames, glass */
    const glass = (x, y, w, h) => {
      p.r(x - 3, y - 3, w + 6, h + 6, "g1"); p.r(x - 2, y - 2, w + 4, h + 4, "g2"); p.h(x - 2, y - 2, w + 4, "g3");
      p.clr(x, y, w, h); p.g.fillStyle = "rgba(200,235,240,0.13)"; p.g.fillRect(x, y, w, h);
      p.g.fillStyle = "rgba(255,255,255,0.16)";
      for (let i = 0; i < h; i++) { p.g.fillRect(x + w - 30 - i, y + i, 7, 1); p.g.fillRect(x + w - 18 - i, y + i, 2, 1); }
    };
    glass(148, 160, 96, 44); glass(250, 160, 90, 44); p.r(244, 157, 6, 50, "g1"); p.v(246, 158, 48, "g3");
    glass(426, 158, 132, 42);
    /* cab side window */
    p.poly([[577, 155], [644, 155], [682, 215], [577, 215]], "g1");
    p.g.globalCompositeOperation = "destination-out"; p.poly([[581, 159], [641, 159], [675, 211], [581, 211]], "#000"); p.g.globalCompositeOperation = "source-over";
    p.g.fillStyle = "rgba(200,235,240,0.13)"; p.poly([[581, 159], [641, 159], [675, 211], [581, 211]], "rgba(200,235,240,0.13)");
    p.r(566, 212, 126, 94, "g3"); p.di4(566, 212, 126, 94, "g2", 0); p.h(566, 212, 126, "g4"); p.r(584, 262, 60, 4, "g2"); p.r(590, 240, 14, 5, "g1");

    /* loft platform and mattress */
    wood(p, 52, 136, 296, 10, 11); p.h(52, 136, 296, "w5"); p.h(52, 145, 296, "w1"); p.h(52, 144, 296, "w2");
    tweed(p, 56, 126, 288, 10, "g4", "g5", "g3"); p.h(56, 126, 288, "g6"); p.h(56, 130, 288, "g3"); p.h(56, 135, 288, "g2");
    p.ps("g2", 56, 126, 343, 126);
    /* reading lamp in the loft */
    p.r(248, 107, 26, 3, "c3"); p.h(248, 109, 26, "c1"); p.r(252, 110, 18, 2, "y4");

    /* bench */
    tweed(p, 116, 190, 22, 72); p.rr(116, 188, 22, 6, "g4", 2); p.v(137, 194, 68, "g1"); p.v(116, 192, 70, "g4"); p.h(118, 188, 18, "g5");
    tweed(p, 132, 250, 122, 12); p.r(132, 246, 122, 4, "g4"); p.h(132, 246, 122, "g5"); p.di(132, 247, 122, 2, "g3"); p.h(132, 261, 122, "g1"); p.v(253, 247, 14, "g2"); p.ps(L1, 253, 246);
    wood(p, 116, 262, 138, 44, 3); p.h(116, 262, 138, "w2"); p.v(253, 262, 44, "w2"); p.h(116, 305, 138, "w1"); p.v(116, 262, 44, "w5");
    p.r(146, 270, 78, 30, "k1"); p.r(146, 270, 78, 3, "ink"); p.h(146, 299, 78, "k2");
    p.e(231, 276, 18, 18, "g1"); p.e(233, 278, 14, 14, "g0"); p.eo(235, 280, 10, 10, "g2"); p.p(239, 284, "g3"); p.di4(234, 279, 12, 12, "g2", 1);

    /* fold-out table */
    p.r(298, 232, 4, 68, "g4"); p.v(298, 232, 68, "g6"); p.v(301, 232, 68, "g2"); p.r(288, 300, 24, 4, "g3"); p.h(288, 300, 24, "g5"); p.h(288, 303, 24, "g1");
    p.l(300, 250, 326, 232, "g3"); p.l(300, 251, 326, 233, "g2");
    p.rr(259, 224, 86, 9, "w3", 2); p.rr(259, 223, 86, 5, "w5", 2); p.h(262, 223, 80, "w6"); p.di4(262, 224, 80, 3, "w4", 0); p.h(260, 232, 84, "w1"); p.h(261, 228, 82, "w4");
    /* door mat */
    p.r(268, 298, 72, 7, "t2"); for (let x = 270; x < 338; x += 6) p.r(x, 299, 3, 5, "t4"); p.h(268, 304, 72, "t0"); p.h(268, 298, 72, "t3");
    /* hook rail */
    wood(p, 260, 147, 86, 5, 9); p.h(260, 151, 86, "w1");
    for (let x = 270; x <= 336; x += 16) { p.r(x, 150, 2, 4, "y2"); p.p(x, 153, "y1"); p.p(x + 1, 150, "y4"); }

    /* wardrobe carcass */
    wood(p, 348, 146, 68, 160, 21); p.v(348, 146, 160, "w5"); p.v(415, 146, 160, "w2"); p.h(348, 305, 68, "w1");
    const cavity = (x, y, w, h, c1, c2) => { p.r(x, y, w, h, c1 || "k2"); p.di4(x, y, w, h, c2 || "k1", 0); p.r(x, y, w, 4, "k1"); p.v(x, y, h, "k1"); p.v(x + 1, y, h, "k1"); };
    cavity(352, 152, 60, 74); p.h(354, 156, 56, "g4"); p.h(354, 157, 56, "g2"); p.ps("g5", 354, 155, 409, 155);
    cavity(352, 232, 60, 70); wood(p, 352, 266, 60, 3, 4); p.h(352, 268, 60, "w1"); p.r(352, 269, 60, 2, "ink");
    p.h(352, 301, 60, "k3");

    /* the back: two cupboards under the loft, a mattress level with the bench, the trunk beneath */
    wood(p, 52, 146, 64, 80, 91); p.v(115, 146, 80, "w2"); p.h(52, 225, 64, "w1"); p.r(52, 226, 64, 2, "rgba(60,40,30,0.25)");
    cavity(54, 150, 60, 36); p.h(54, 185, 60, "k3"); cavity(54, 188, 60, 36); p.h(54, 223, 60, "k3");
    p.r(52, 246, 64, 3, "g4"); p.h(52, 246, 64, "g5"); tweed(p, 52, 249, 64, 7); p.h(52, 255, 64, "g1"); p.v(115, 247, 9, "g2");
    wood(p, 52, 256, 64, 3, 5); p.h(52, 258, 64, "w1");
    p.r(52, 259, 64, 37, "#9c8666"); p.di4(52, 259, 64, 37, "#8a7458", 0); p.r(52, 259, 64, 3, "#7a664c"); p.v(52, 259, 37, "#7a664c"); p.v(115, 259, 37, "#8a7458");

    /* kitchen block */
    wood(p, 416, 222, 84, 84, 31); p.v(416, 222, 84, "w5"); p.h(416, 305, 84, "w1"); p.v(499, 222, 84, "w2");
    for (const y of [224, 246, 268]) { cavity(420, y, 76, 22); p.h(420, y + 20, 76, "k3"); p.h(420, y + 21, 76, "w2"); }
    /* the little red three-dot panel and the vent */
    p.r(423, 292, 12, 12, "c4"); p.h(423, 292, 12, "g7"); p.h(423, 303, 12, "c2"); p.ps("r2", 428, 294, 428, 297, 428, 300); p.ps("r3", 429, 294, 429, 297, 429, 300); p.ps("r1", 428, 295, 429, 295, 428, 298, 429, 298, 428, 301, 429, 301);
    p.r(438, 293, 14, 10, "g1"); for (let y = 294; y < 302; y += 2) p.h(439, y, 12, "g3");
    p.r(458, 292, 36, 12, "w3"); p.h(458, 292, 36, "w2"); p.v(458, 292, 12, "w2"); p.h(458, 303, 36, "w5"); p.rr(472, 295, 8, 6, "k3", 2); p.r(474, 297, 4, 2, "k1");
    /* worktop */
    p.r(414, 210, 88, 6, "k3"); for (const x of [420, 441, 466, 480]) p.h(x, 211 + (x % 3), 14, "k4"); p.h(414, 210, 88, "k4");
    p.r(414, 216, 88, 6, "k2"); p.h(414, 216, 88, "k1"); p.h(414, 221, 88, "ink"); p.h(416, 218, 84, "k3");
    p.r(438, 211, 20, 3, "g1"); p.di(438, 211, 20, 3, "g2");

    /* fridge block */
    wood(p, 500, 218, 66, 88, 41); p.v(500, 218, 88, "w5"); p.v(565, 218, 88, "w2"); p.h(500, 305, 66, "w1");
    p.r(504, 221, 58, 15, "w3"); p.h(504, 221, 58, "w2"); p.r(512, 224, 7, 8, "g1"); p.r(522, 224, 7, 8, "g1"); p.ps("g4", 514, 226, 524, 226); p.r(513, 229, 5, 2, "g2"); p.r(523, 229, 5, 2, "g2");
    p.r(538, 224, 20, 8, "g4"); p.h(538, 224, 20, "g5"); p.p(541, 228, "n4"); p.e(549, 225, 6, 6, "g2"); p.p(551, 227, "g5");
    p.r(504, 238, 58, 66, "g6"); p.di4(504, 238, 58, 66, "g5", 0); p.r(504, 238, 58, 3, "g4"); p.v(504, 238, 66, "g4"); p.v(505, 238, 66, "g5");
    p.h(506, 270, 54, "g3"); p.h(506, 271, 54, "g7"); p.di(506, 270, 54, 1, "g4"); p.h(506, 302, 54, "g4"); p.r(552, 242, 6, 3, "y4"); p.h(506, 303, 54, "g3");
    /* hob and sink under the lid */
    p.r(500, 210, 66, 5, "g5"); p.h(500, 210, 66, "g7"); p.r(500, 215, 66, 3, "g3"); p.h(500, 217, 66, "g1");
    p.e(506, 209, 14, 5, "g1"); p.e(523, 209, 14, 5, "g1"); p.h(509, 211, 8, "g3"); p.h(526, 211, 8, "g3"); p.ps("b3", 512, 210, 529, 210);
    p.r(542, 211, 20, 3, "g2"); p.h(542, 213, 20, "g4"); p.h(543, 211, 18, "g1"); p.r(551, 205, 2, 6, "g4"); p.r(551, 204, 6, 2, "g4"); p.p(556, 206, "g3");

    /* a slim rail where the high roof meets the wall */
    wood(p, 348, 142, 288, 4, 61); p.h(348, 142, 288, "w5"); p.h(348, 145, 288, "w1");

    /* cab: seat, dash, wheel */
    p.r(590, 270, 34, 36, "g2"); p.v(590, 270, 36, "g3"); p.h(590, 305, 34, "g0"); p.r(586, 296, 42, 10, "g1"); p.h(586, 296, 42, "g2");
    tweed(p, 582, 254, 50, 16); p.r(582, 250, 50, 4, "g4"); p.h(582, 250, 50, "g5"); p.h(582, 269, 50, "g1"); p.v(631, 252, 16, "g2");
    p.poly([[574, 196], [590, 194], [594, 256], [578, 256]], "g3");
    for (let y = 196; y < 256; y++) for (let x = 574; x < 595; x++) { const lx = 574 + ((y - 196) * 4) / 60; if (x >= lx && x < lx + 16 && ((x + y) % 4 === 0)) p.p(x, y, "g4"); }
    p.l(590, 194, 594, 256, "g1"); p.l(574, 196, 578, 256, "g4");
    p.rr(572, 172, 16, 20, "g3", 3); p.v(573, 176, 12, "g4"); p.v(587, 175, 14, "g1"); p.r(579, 192, 3, 4, "g1");
    p.poly([[642, 226], [692, 226], [692, 306], [656, 306], [648, 262]], "g2"); p.h(642, 226, 50, "g4"); p.h(643, 227, 49, "g3"); p.l(642, 228, 648, 262, "g1"); p.l(648, 262, 656, 305, "g1");
    p.r(656, 238, 30, 24, "g0"); p.h(656, 259, 30, "g1"); p.h(656, 260, 30, "g2");
    p.r(660, 270, 22, 10, "g1"); p.r(662, 272, 8, 6, "g0"); p.ps("y3", 674, 273, 677, 273, 674, 276); p.p(677, 276, "t4");
    p.l(630, 205, 643, 246, "g0"); p.l(631, 205, 644, 246, "g1"); p.l(632, 205, 645, 246, "g0"); p.l(638, 228, 650, 240, "g1"); p.l(638, 229, 650, 241, "g1");

    /* nothing exists beyond the windscreen */
    p.g.globalCompositeOperation = "destination-out"; p.poly([[646, 140], [700, 140], [700, 236], [694, 236]], "#000"); p.g.globalCompositeOperation = "source-over";

    /* ---- shell ---- */
    const outer = [[40, 146], [40, 110], [46, 99], [58, 94], [606, 94], [652, 150]];
    const inner = [[52, 146], [52, 112], [58, 106], [600, 106], [644, 150]];
    const shell = new Pix(W, H);
    shell.poly(outer.concat([[40, 150]]), "g6");
    shell.g.globalCompositeOperation = "destination-out"; shell.poly(inner.concat([[52, 150]]), "#000"); shell.g.globalCompositeOperation = "source-over";
    p.img(shell, 0, 0);
    p.h(58, 94, 548, "g7"); p.h(58, 95, 548, "g7"); p.l(46, 99, 58, 94, "g7"); p.h(58, 105, 542, "g4"); p.v(51, 112, 34, "g4"); p.l(600, 105, 644, 149, "g4"); p.l(607, 94, 652, 149, "g5"); p.v(40, 110, 36, "g5");
    p.h(40, 146, 12, "g4");
    /* the roof vent: a hole through the shell, closed by its hatch */
    p.clr(290, 92, 36, 15); p.v(289, 94, 12, "g3"); p.v(326, 94, 12, "g3"); p.r(286, 106, 44, 2, "g7"); p.h(286, 107, 44, "g4");
    /* rear wall */
    p.r(40, 147, 12, 187, "t3"); p.v(40, 147, 187, "t2"); p.v(51, 147, 159, "t1"); p.v(41, 147, 187, "t4");
    p.r(38, 250, 5, 18, "r2"); p.r(38, 250, 5, 6, "o2"); p.p(39, 252, "o3");
    /* A-pillar and nose */
    for (let i = 0; i < 5; i++) p.l(644 + i, 150, 690 + i, 232, i === 0 ? "t4" : i === 4 ? "t1" : "t3");
    p.poly([[692, 232], [720, 254], [726, 268], [726, 324], [706, 334], [692, 334]], "t3");
    p.l(692, 232, 720, 254, "t4"); p.l(692, 233, 720, 255, "t4"); p.v(692, 234, 100, "t1"); p.v(693, 236, 98, "t2");
    p.r(714, 262, 12, 12, "g7"); p.r(716, 264, 8, 8, "y4"); p.h(714, 273, 12, "g4"); p.r(714, 276, 12, 5, "o2"); p.h(714, 276, 12, "o3");
    p.r(704, 286, 22, 3, "g1"); p.r(704, 292, 22, 3, "g1");
    /* sill, stripe, dots, bumpers, wheels */
    drawSill(p, 40, 716);
    dots(p, 300, 324, 0.42);
    p.rr(30, 318, 26, 13, "g1", 2); p.h(32, 318, 22, "g3"); p.rr(700, 316, 34, 14, "g1", 2); p.h(702, 316, 30, "g3");
    for (const cx of [170, 628]) { p.g.save(); p.g.beginPath(); p.g.rect(0, FLOOR + 1, W, 33); p.g.clip(); p.e(cx - 33, 339 - 33, 66, 66, "g0"); p.eo(cx - 33, 339 - 33, 66, 66, "t1"); p.g.restore(); drawWheel(p, cx, 339); }
    return p.c;
  }

  /* ---------- exterior (title screen and the opening of each adventure) ---------- */
  function buildExterior() {
    const p = new Pix(W, H);
    p.poly([[40, 150], [40, 110], [46, 99], [58, 94], [606, 94], [652, 150]], "g6");
    p.h(58, 94, 548, "g7"); p.h(58, 95, 548, "g7"); p.l(46, 99, 58, 94, "g7");
    p.di4(40, 126, 596, 22, "g5", 0); p.h(40, 124, 590, "g5");
    p.l(607, 94, 652, 149, "g4"); p.h(40, 146, 608, "g4"); p.h(40, 147, 610, "g3");
    for (let x = 120; x < 600; x += 110) p.v(x, 98, 46, "g5");
    /* roof vent, shut */
    p.r(286, 91, 44, 4, "g5"); p.h(286, 91, 44, "g7"); p.h(286, 94, 44, "g4"); p.v(286, 91, 4, "g4"); p.v(329, 91, 4, "g4");
    /* body */
    p.poly([[40, 148], [650, 148], [692, 232], [720, 254], [726, 268], [726, 324], [706, 334], [40, 334]], "t3");
    p.r(40, 148, 610, 3, "t4"); p.di4(40, 150, 610, 80, "t4", 0); p.r(40, 290, 686, 44, "t2"); p.di(40, 284, 686, 6, "t2");
    p.v(40, 148, 186, "t2"); p.v(41, 148, 186, "t4");
    p.l(650, 148, 692, 232, "t4"); p.l(692, 232, 720, 254, "t4"); p.l(692, 233, 720, 255, "t5");
    /* stripe */
    p.r(40, 276, 686, 5, "u2"); p.h(40, 276, 686, "u3"); p.h(40, 280, 686, "u1");
    /* windows */
    const win = (x, y, w, h) => { p.rr(x - 3, y - 3, w + 6, h + 6, "g1", 3); p.rr(x, y, w, h, "b0", 2); p.r(x + 1, y + 1, w - 2, h - 2, "b1"); p.g.fillStyle = "rgba(170,215,235,0.25)"; for (let i = 0; i < h - 2; i++) { p.g.fillRect(x + w - 34 - i, y + 1 + i, 12, 1); p.g.fillRect(x + w - 16 - i, y + 1 + i, 3, 1); } };
    /* three windows: rear side, sliding door, cab door */
    win(146, 164, 180, 54); win(360, 164, 132, 54);
    p.poly([[514, 160], [640, 160], [676, 216], [514, 216]], "g1"); p.poly([[518, 164], [637, 164], [668, 212], [518, 212]], "b1");
    p.g.fillStyle = "rgba(170,215,235,0.25)"; for (let i = 0; i < 46; i++) { p.g.fillRect(606 - i, 165 + i, 14, 1); p.g.fillRect(628 - i, 165 + i, 3, 1); }
    /* waist crease, then the doors: sliding door in the middle, cab door ahead of it */
    p.r(40, 240, 622, 2, "t2"); p.h(40, 242, 622, "t4");
    for (const x of [344, 504]) { p.v(x, 152, 154, "t1"); p.v(x + 1, 152, 154, "t4"); }
    p.v(662, 216, 90, "t1"); p.v(663, 218, 88, "t4"); p.l(662, 216, 670, 204, "t1");
    /* the rail the sliding door runs back along */
    p.r(170, 229, 174, 3, "t1"); p.h(170, 231, 174, "t4"); p.r(167, 228, 4, 5, "g1");
    /* handles: front edge of the sliding door, rear edge of the cab door */
    p.rr(486, 247, 13, 6, "g1", 1); p.h(487, 248, 11, "g3"); p.rr(511, 247, 14, 6, "g1", 1); p.h(512, 248, 12, "g3");
    /* wing indicator, grille slats */
    p.r(684, 250, 5, 3, "o2"); p.p(684, 250, "o3"); p.r(716, 286, 10, 2, "t1"); p.r(716, 291, 10, 2, "t1"); p.r(716, 296, 10, 2, "t1");
    /* the dots, and "Piccolo" */
    dots(p, 296, 300, 1.25);
    p.ps("g7", 372, 300, 373, 299, 374, 298, 375, 299, 376, 300, 377, 299, 378, 298, 380, 300, 381, 299, 383, 300, 384, 298, 386, 300, 387, 299, 389, 300, 390, 298, 392, 300, 393, 299, 394, 300);
    p.ps("p3", 371, 302, 374, 302, 378, 302, 382, 302, 386, 302, 390, 302, 394, 302);
    /* mirror, lights, bumpers */
    p.rr(664, 196, 10, 16, "g1", 2); p.r(666, 198, 6, 12, "b2"); p.p(667, 199, "b4"); p.r(660, 206, 5, 3, "g1");
    p.r(714, 262, 12, 12, "g7"); p.r(716, 264, 8, 8, "y4"); p.h(714, 273, 12, "g4"); p.r(712, 276, 14, 5, "o2"); p.h(712, 276, 14, "o3");
    p.r(38, 250, 6, 22, "r2"); p.r(38, 250, 6, 7, "o2"); p.r(38, 266, 6, 6, "g7");
    p.r(40, 306, 686, 3, "t1"); p.r(40, 328, 668, 6, "t1"); p.h(40, 334, 668, "g0"); p.r(40, 335, 668, 2, "g0");
    p.rr(30, 316, 28, 14, "g1", 2); p.h(32, 316, 24, "g3"); p.rr(698, 314, 36, 16, "g1", 2); p.h(700, 314, 32, "g3");
    for (const cx of [170, 628]) { p.e(cx - 34, 339 - 34, 68, 68, "g0"); p.eo(cx - 34, 339 - 34, 68, 68, "t1"); drawWheel(p, cx, 339); }
    p.g.clearRect(0, 367, W, 40);
    return p.c;
  }

  /* ---------- fronts ---------- */
  function buildFronts() {
    for (const c of comps) {
      if (c.type === "door") {
        const fr = c.id === "fridge";
        c.front = panel(c.w, c.h, c.x + c.y, {
          inset: !fr, hx: c.hinge === "l" ? c.w - 14 : 5, hy: fr ? 6 : Math.floor(c.h / 2) - 3,
          deco: fr ? (p) => { p.r(0, 0, c.w, 4, "g4"); p.h(0, 0, c.w, "g6"); p.h(0, 3, c.w, "g2"); p.r(6, 20, 14, 5, "t3"); p.h(6, 20, 14, "t4"); p.ps("g7", 8, 22, 10, 22, 12, 22, 14, 22, 17, 22); } : null,
        });
        const e = new Pix(5, c.h); e.r(0, 0, 5, c.h, "w2"); e.v(0, 0, c.h, "w4"); e.v(4, 0, c.h, "w1"); e.h(0, 0, 5, "w5"); e.h(0, c.h - 1, 5, "w0"); c.edge = e.c;
      } else if (c.type === "drawer") {
        const g = c.id === "glove";
        if (g) { const p = new Pix(c.w, c.h); p.r(0, 0, c.w, c.h, "g2"); p.h(0, 0, c.w, "g4"); p.v(0, 0, c.h, "g3"); p.h(0, c.h - 1, c.w, "g0"); p.v(c.w - 1, 0, c.h, "g1"); p.rr(10, 4, 10, 4, "g1", 1); p.h(11, 5, 8, "g0"); c.front = p.c; }
        else c.front = panel(c.w, c.h, c.x + c.y * 3, { inset: c.h > 26 });
        const l = new Pix(c.w, 9);
        if (g) { l.r(0, 0, c.w, 9, "g2"); l.h(0, 0, c.w, "g4"); l.h(0, 8, c.w, "g0"); l.rr(10, 3, 10, 3, "g1", 1); }
        else { wood(l, 0, 0, c.w, 9, c.x); l.h(0, 0, c.w, "w6"); l.h(0, 1, c.w, "w5"); l.h(0, 8, c.w, "w1"); l.v(0, 0, 9, "w5"); l.v(c.w - 1, 0, 9, "w2"); l.rr(Math.floor(c.w / 2) - 4, 2, 9, 5, "k3", 2); l.r(Math.floor(c.w / 2) - 2, 4, 5, 2, "k1"); }
        c.lip = l.c;
      } else if (c.type === "lid") {
        const p = new Pix(66, 14);
        wood(p, 0, 0, 66, 8, 71, ["w4", "w3", "w5", "w2"]); p.h(0, 0, 66, "w6"); p.h(0, 1, 66, "w5");
        p.r(0, 8, 66, 6, "w2"); p.h(0, 8, 66, "w3"); p.h(0, 12, 66, "g1"); p.h(0, 13, 66, "ink"); p.r(26, 9, 14, 3, "g1"); p.h(27, 10, 12, "g3");
        c.front = p.c;
        const u = new Pix(66, 62);
        wood(u, 0, 0, 66, 62, 72, ["w3", "w2", "w4", "w1"]); u.h(0, 0, 66, "w5"); u.v(0, 0, 62, "w4"); u.v(65, 0, 62, "w1"); u.r(0, 58, 66, 4, "g1"); u.h(0, 58, 66, "g3");
        u.r(4, 4, 58, 2, "w2"); u.r(4, 52, 58, 2, "w2");
        c.up = u.c;
      }
    }
  }

  /* ---------- keepsakes: fixed decorations you unlock ---------- */
  const decor = (VAN.decor = {
    lights: { name: "String lights", desc: "Warm bulbs along the roof. They come on at dusk.", layer: "front" },
    garland: { name: "Flower garland", desc: "A paper lei that has hung by the kitchen window for years.", layer: "back" },
    pothos: { name: "Pothos by the window", desc: "It survives every trip, somehow.", layer: "back" },
    ferns: { name: "Loft ferns", desc: "Two small ferns up in the loft.", layer: "back" },
    rug: { name: "Woven rug", desc: "A striped rug from a village market.", layer: "back" },
    bunting: { name: "Photo line", desc: "Small prints pegged under the roof, over the kitchen.", layer: "back" },
    daisy: { name: "Dashboard daisy", desc: "It nods on every bump.", layer: "back" },
    curtains: { name: "Dotted curtains", desc: "Pastel dots, to match the outside.", layer: "back" },
  });
  const LIGHT_COLS = ["y3", "o3", "p3", "y3", "t5", "y4"];
  VAN.drawDecor = function (g, id, t, lit) {
    const R = (x, y, w, h, c) => { g.fillStyle = PTV.col(c); g.fillRect(x, y, w, h); };
    if (id === "lights") {
      for (let x = 58; x < 564; x += 2) { const sag = Math.round(Math.sin(((x - 58) / 23) * Math.PI) * 1.6 + 1.6); R(x, 147 + sag, 2, 1, "k1"); }
      let i = 0;
      for (let x = 64; x < 562; x += 11.5, i++) {
        const X = Math.round(x), sag = Math.round(Math.sin(((X - 58) / 23) * Math.PI) * 1.6 + 1.6);
        const on = lit && Math.sin(t * 1.3 + i * 2.1) > -0.92;
        R(X, 149 + sag, 2, 3, on ? LIGHT_COLS[i % 6] : "c2"); if (on) R(X, 149 + sag, 1, 1, "#fff");
      }
    } else if (id === "garland") {
      const cols = ["p2", "y3", "o3", "u3", "r3", "p3", "y2", "p2", "o2", "u3"];
      for (let i = 0; i < 10; i++) { const y = 150 + i * 6, x = 417 + Math.round(Math.sin(i * 1.2) * 1.5); g.drawImage(blossom(cols[i]), x, y); }
    } else if (id === "pothos") {
      R(540, 203, 12, 8, "g6"); R(540, 203, 12, 1, "g7"); R(541, 210, 10, 1, "g4"); R(550, 204, 2, 7, "g5");
      const sway = Math.round(Math.sin(t * 0.7) * 0.6);
      const leaf = (x, y, c) => { R(x, y, 4, 3, c); R(x + 1, y - 1, 2, 1, c); R(x + 1, y + 3, 2, 1, c); R(x + 1, y, 1, 2, "n5"); };
      leaf(538 + sway, 195, "n3"); leaf(546, 192, "n4"); leaf(551 + sway, 197, "n3"); leaf(533 + sway, 201, "n4"); leaf(554, 204, "n3"); leaf(543 + sway, 198, "n2");
      R(545, 196, 1, 8, "n2");
    } else if (id === "ferns") {
      for (const [x, y] of [[158, 112], [88, 116]]) {
        R(x, y + 6, 10, 8, "o1"); R(x, y + 6, 10, 1, "o2"); R(x + 1, y + 13, 8, 1, "k2");
        const sway = Math.round(Math.sin(t * 0.8 + x) * 0.7);
        for (let k = -3; k <= 3; k++) { const dx = k * 2, len = 9 - Math.abs(k); for (let j = 0; j < len; j++) R(x + 5 + dx + Math.round((k * j) / 5) + (j > 5 ? sway : 0), y + 6 - j, 1, 1, j % 2 ? "n4" : "n3"); }
      }
    } else if (id === "rug") {
      R(266, 297, 78, 9, "r2"); const c = ["y2", "c4", "t3", "c4", "y2"]; for (let i = 0; i < 5; i++) R(266, 298 + i * 1.5, 78, 1, c[i]);
      for (let x = 268; x < 344; x += 8) { R(x, 300, 4, 3, "u2"); R(x + 1, 301, 2, 1, "c4"); }
      for (let x = 264; x < 346; x += 3) { R(x, 297, 1, 9, "c3"); }
      R(266, 297, 78, 1, "r3"); R(266, 305, 78, 1, "r0");
    } else if (id === "bunting") {
      for (let x = 366; x < 538; x += 2) R(x, 108 + Math.round(Math.sin(((x - 366) / 43) * Math.PI) * 2), 2, 1, "c1");
      let i = 0; const cs = [["b4", "n3"], ["o3", "u1"], ["p3", "t3"], ["y3", "n2"], ["b5", "g4"], ["o2", "r1"], ["t4", "b2"], ["p4", "o2"]];
      for (let x = 376; x < 530; x += 20, i++) { const y = 109 + Math.round(Math.sin(((x - 366) / 43) * Math.PI) * 2); R(x, y, 9, 10, "g7"); R(x + 1, y + 1, 7, 6, cs[i][0]); R(x + 1, y + 5, 7, 2, cs[i][1]); R(x + 4, y - 1, 2, 2, "r3"); R(x + 8, y, 1, 10, "g5"); }
    } else if (id === "daisy") {
      const b = Math.round(Math.sin(t * 2.2) * 1);
      R(668, 219, 6, 7, "o1"); R(668, 219, 6, 1, "o2"); R(670, 211, 1, 8, "n3"); R(671 + b, 208, 1, 4, "n3");
      R(669 + b, 205, 5, 5, "g7"); R(670 + b, 204, 3, 7, "g7"); R(670 + b, 206, 3, 3, "y2");
    }
  };
  const blossoms = {};
  function blossom(c) {
    if (blossoms[c]) return blossoms[c];
    const p = new Pix(7, 7); p.r(2, 0, 3, 7, c); p.r(0, 2, 7, 3, c); p.r(1, 1, 5, 5, c); p.r(3, 3, 1, 1, "g7"); p.p(2, 1, "g7"); p.p(5, 5, "ink2");
    return (blossoms[c] = p.c);
  }

  /* curtains: drawn live so they can sway */
  const CURT = [[148, 160, 44, 1], [330, 160, 44, -1], [426, 158, 42, 1], [548, 158, 42, -1]];
  VAN.drawCurtains = function (g, t, dotted, wind) {
    for (let ci = 0; ci < CURT.length; ci++) {
      const [x, y, h, dir] = CURT[ci];
      g.fillStyle = PTV.col("k2"); g.fillRect(x - 3, y - 4, 16, 2);
      for (let j = 0; j < h + 4; j++) {
        const sw = Math.round(Math.sin(t * 0.9 + ci * 1.7 + j * 0.09) * (j / h) * (1.2 + wind * 1.5));
        const wv = j < 4 ? 11 : 9 + Math.round(Math.sin(j * 0.35 + ci) * 1);
        const X = (dir > 0 ? x - 1 : x + 11 - wv) + sw;
        for (let i = 0; i < wv; i++) {
          const fold = (i + (ci & 1)) % 3;
          g.fillStyle = PTV.col(dotted ? (fold === 0 ? "c3" : "c4") : fold === 0 ? "y1" : fold === 1 ? "y2" : "y3");
          g.fillRect(X + i, y - 2 + j, 1, 1);
        }
        if (dotted && j % 6 === 3) { g.fillStyle = PTV.col(["p2", "t4", "u3"][(j / 6 + ci) % 3 | 0]); g.fillRect(X + 2 + ((j / 6) % 2 | 0) * 4, y - 2 + j, 2, 2); }
        g.fillStyle = PTV.col(dotted ? "c2" : "o1"); g.fillRect(dir > 0 ? X + wv - 1 : X, y - 2 + j, 1, 1);
      }
      g.fillStyle = PTV.col(dotted ? "p2" : "t3"); g.fillRect((dir > 0 ? x - 1 : x + 2), y + 24, 9, 2);
    }
  };

  /* ---------- front-of-compartment drawing ---------- */
  VAN.drawFront = function (g, c, a) {
    /* a: 0 closed … 1 open */
    if (c.type === "door") {
      if (a <= 0.02) { g.drawImage(c.front, c.x, c.y); return; }
      const w = Math.max(0, Math.round(c.w * (1 - a)));
      if (w > 5) {
        const x = c.hinge === "l" ? c.x : c.x + c.w - w;
        g.drawImage(c.front, 0, 0, c.w, c.h, x, c.y, w, c.h);
        g.fillStyle = "rgba(40,22,14," + (0.35 * a).toFixed(2) + ")"; g.fillRect(x, c.y, w, c.h);
      } else {
        g.drawImage(c.edge, c.hinge === "l" ? c.x - 4 : c.x + c.w - 1, c.y);
      }
    } else if (c.type === "vent") {
      const R = (x, y, w, h, col) => { g.fillStyle = PTV.col(col); g.fillRect(x, y, w, h); };
      const ry = 94;
      if (a <= 0.02) { R(c.vx - 2, ry - 3, c.vw + 4, 4, "g5"); R(c.vx - 2, ry - 3, c.vw + 4, 1, "g7"); R(c.vx, ry + 1, c.vw, 11, "g5"); R(c.vx, ry + 11, c.vw, 1, "g3"); R(c.vx + 16, ry + 13, 8, 2, "g2"); return; }
      /* hinged at the front edge, it lifts towards the back to 45 degrees; a strut holds it */
      const ang = (a * Math.PI) / 4, cs = Math.cos(ang), sn = Math.sin(ang), len = c.vw + 2, hx = c.vx + c.vw;
      const ex = hx - Math.round(len * cs), ey = ry - Math.round(len * sn);
      for (let i = 0; i <= 12; i++) R(Math.round(ex + 3 + ((c.vx + 3 - ex - 3) * i) / 12), Math.round(ey + 2 + ((ry + 1 - ey - 2) * i) / 12), 1, 2, "g2");
      for (let i = 0; i <= len; i++) { const x = hx - Math.round(i * cs), y = ry - 2 - Math.round(i * sn); R(x, y - 1, 2, 2, "g7"); R(x, y + 1, 2, 3, "g5"); R(x, y + 4, 2, 1, "g3"); }
    } else if (c.type === "drawer") {
      if (a <= 0.5) g.drawImage(c.front, c.x, c.y + Math.round(a * 4));
      else { g.fillStyle = "rgba(30,16,12,0.35)"; g.fillRect(c.x, c.y + c.h - 5, c.w, 7); g.drawImage(c.lip, c.x, c.y + c.h - 9 + Math.round(a * 3)); }
    }
  };
  VAN.drawLid = function (g, c, a) {
    if (a < 0.5) g.drawImage(c.front, c.x - 2, c.y);
    else g.drawImage(c.up, c.x - 2, 148);
  };

  VAN.build = function () {
    if (VAN.back) return;
    VAN.back = buildBack();
    VAN.exterior = buildExterior();
    buildFronts();
  };
  VAN.wood = wood; VAN.tweed = tweed;
})();
