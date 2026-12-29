/* Pack the Van: scoring and the streak show.
   Points come from putting things where they are at home. Right places in a row raise the
   multiplier; there is no clock. Stanley does the celebrating: his stripes, his dots,
   his headlights and his roof vent. */
(function () {
  "use strict";
  const PTV = window.PTV, Pix = PTV.Pix;
  const STEPS = [3, 6, 10]; /* right places in a row for x2, x3, x4 */
  const C = (PTV.combo = { STEPS });
  const DOTS = ["#f6aec6", "#b9eee2", "#fbfaf2", "#e07aa4", "#62d0cb", "#f9dc6e", "#a58fe2"];
  /* face top, face, face low, side, bands of the stripe, words */
  const LOOK = {
    2: { f: ["#fbfaf2", "#b9eee2", "#62d0cb"], side: "#0e5f70", bands: ["#0e5f70", "#23a7b4", "#62d0cb", "#23a7b4", "#0e5f70"], rays: ["#62d0cb", "#b9eee2"], say: "Nicely packed" },
    3: { f: ["#fbfaf2", "#fcdbe4", "#f6aec6"], side: "#a8487a", bands: ["#4d3b80", "#7559b4", "#e07aa4", "#7559b4", "#4d3b80"], rays: ["#e07aa4", "#a58fe2"], say: "Everything fits" },
    4: { f: ["#fbfaf2", "#fdf0b0", "#f9dc6e"], side: "#b5561f", bands: ["#e25c4c", "#f6ae58", "#f9dc6e", "#62d0cb", "#a58fe2"], rays: ["#f9dc6e", "#f6aec6"], say: "Stanley is impressed" },
  };
  C.LOOK = LOOK;
  C.mult = (n) => 1 + STEPS.filter((s) => n >= s).length;
  C.progress = function (n) {
    const m = C.mult(n); if (m === 4) return { m, have: 4, need: 4 };
    const from = m === 1 ? 0 : STEPS[m - 2]; return { m, have: n - from, need: STEPS[m - 1] - from };
  };
  C.fmt = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ",");
  const calm = () => PTV.store.data.settings.calm;

  /* ---------- the rules ---------- */
  C.setup = function (s) {
    if (s.score !== undefined) return;
    s.score = 0; s.combo = 0; s.longest = 0; s.scored = {}; s.missed = {};
    for (const id in s.items) if (s.items[id].z) s.scored[id] = 1;
  };
  /* x,y: middle of the thing, in world pixels. tucked: it went inside something that closes. */
  C.placed = function (s, id, home, tucked, x, y) {
    if (s.scored[id]) return false;
    if (!home) {
      const had = s.combo; s.combo = 0; s.missed[id] = 1;
      if (had) { floats.push({ t: now, x, y: y - 10, img: label("Not its place", "#ead7ae"), life: 1.1 }); PTV.ui.comboBroke(had); }
      return true;
    }
    const before = C.mult(s.combo); s.combo++; s.longest = Math.max(s.longest, s.combo);
    const m = C.mult(s.combo), pts = ((s.missed[id] ? 50 : 100) + (tucked ? 50 : 0)) * m;
    s.scored[id] = 1; s.score += pts;
    floats.push({ t: now, x, y: y - 10, img: label("+" + pts, m > 1 ? LOOK[m].f[2] : "#fbf4de"), life: 1.2, big: m > 1 });
    const n = calm() ? 2 : 3 + m * 3;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.4;
      fly.push({ t: now + i * 0.025, x, y, bx: Math.cos(a) * (12 + m * 5), by: Math.sin(a) * (10 + m * 4), c: DOTS[i % DOTS.length], s: 2 + (i % 3), life: 0.75 });
    }
    PTV.audio.sfx("combo", s.combo);
    if (m > before) { splash = { t: now, m }; PTV.audio.sfx("mult", m); if (m === 4) party = now + 2.4; if (!calm()) confetti(m); }
    return true;
  };

  /* ---------- the show ---------- */
  let now = 0, floats = [], fly = [], bits = [], splash = null, party = 0;
  C.clear = function () { floats = []; fly = []; bits = []; splash = null; party = 0; };
  C.busy = () => !!(splash || floats.length || fly.length || bits.length);
  /* the roof vent flies open for x4 */
  C.ventOpen = () => now < party;
  /* Stanley hops on his springs when the multiplier goes up */
  C.hop = function () {
    if (!splash || calm()) return 0;
    const u = now - splash.t, n = splash.m - 1; if (u > n * 0.24) return 0;
    return -Math.round(Math.abs(Math.sin((u / 0.24) * Math.PI)) * (3 + splash.m) * (1 - u / (n * 0.3)));
  };
  function confetti(m) {
    const vent = m === 4;
    for (let i = 0; i < 16 + m * 16; i++) {
      const spread = vent ? (Math.random() - 0.5) * 230 : (Math.random() - 0.5) * 60;
      bits.push(vent
        ? { t: now + 0.15 + Math.random() * 1.1, x: 308 + (Math.random() - 0.5) * 26, y: 94, vx: spread, vy: -150 - Math.random() * 110, c: DOTS[i % 7], s: 2 + (i % 3), life: 2.3 }
        : { t: now + Math.random() * 0.25, x: (i & 1 ? 170 : 628) + (Math.random() - 0.5) * 40, y: 358, vx: spread * 1.6, vy: -90 - Math.random() * 90, c: DOTS[i % 7], s: 2 + (i % 2), life: 1.4 });
    }
  }
  const labels = {};
  function label(str, color) {
    const k = str + color; if (labels[k]) return labels[k];
    const t = PTV.pixText(str, color), o = PTV.pixText(str, "#241a2c"), p = new Pix(t.width + 2, t.height + 3);
    for (const [x, y] of [[0, 1], [2, 1], [1, 0], [1, 2], [0, 0], [2, 0], [0, 2], [2, 2], [1, 3], [0, 3], [2, 3]]) p.g.drawImage(o, x, y);
    p.g.drawImage(t, 1, 1);
    return (labels[k] = p.c);
  }
  const dot = (g, x, y, s, c) => {
    x = Math.round(x - s / 2); y = Math.round(y - s / 2);
    g.fillStyle = "#241a2c"; g.fillRect(x - 1, y, s + 2, s); g.fillRect(x, y - 1, s, s + 2);
    g.fillStyle = c; if (s < 4) g.fillRect(x, y, s, s); else { g.fillRect(x + 1, y, s - 2, s); g.fillRect(x, y + 1, s, s - 2); }
  };

  /* the numerals, cut like painted signwriting: ink edge, deep side, three-tone face, dots */
  const big = {};
  function numeral(m) {
    if (big[m]) return big[m];
    const W = 66, H = 50, k = new Pix(W, H), w = "#fff";
    k.poly([[0, 17], [8, 17], [24, 38], [16, 38]], w); k.poly([[16, 17], [24, 17], [8, 38], [0, 38]], w);
    if (m === 2) {
      k.e(30, 0, 28, 26, w); k.clr(38, 8, 12, 10); k.clr(30, 13, 9, 14); k.clr(38, 16, 8, 10);
      k.poly([[48, 14], [58, 14], [58, 18], [42, 31], [30, 31]], w); k.r(30, 29, 28, 9, w);
    } else if (m === 3) {
      k.e(30, 0, 27, 22, w); k.e(29, 16, 29, 23, w); k.clr(38, 7, 10, 8); k.clr(38, 23, 11, 8); k.clr(28, 8, 11, 6); k.clr(28, 24, 11, 6); k.r(39, 15, 8, 8, w);
    } else { k.poly([[44, 0], [54, 0], [38, 23], [28, 23]], w); k.r(28, 22, 32, 8, w); k.r(44, 11, 10, 27, w); }
    const d = k.g.getImageData(0, 0, W, H).data, on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && d[(y * W + x) * 4 + 3] > 0;
    const L = LOOK[m], out = new Pix(W + 6, H + 6), P = 2, dep = 5;
    for (let y = -2; y < H + 8; y++) for (let x = -2; x < W + 2; x++) {
      let side = false, edge = false;
      for (let j = 0; j <= dep; j++) if (on(x, y - j)) side = true;
      if (!side) for (let j = -1; j <= dep + 1 && !edge; j++) for (let i = -1; i <= 1; i++) if (on(x + i, y - j)) { edge = true; break; }
      if (side || edge) out.p(x + P, y + P, side ? L.side : "ink");
      if (on(x, y)) {
        let c = y < 12 || (y < 24 && x < 26) ? L.f[0] : y < 27 ? L.f[1] : L.f[2];
        if (!on(x, y - 1) || !on(x - 1, y)) c = "#ffffff"; else if (!on(x, y + 1)) c = L.f[2];
        out.p(x + P, y + P, c);
      }
    }
    return (big[m] = out.c);
  }
  C.numeral = numeral;

  const back = (u) => 1 + 2.4 * Math.pow(u - 1, 3) + 1.4 * Math.pow(u - 1, 2);
  const clamp = (v) => Math.max(0, Math.min(1, v));

  /* moving dots along Stanley's own stripe while a multiplier is running; drawn in world pixels */
  C.drawWorld = function (g, s) {
    const m = C.mult(s.combo || 0);
    if (m > 1 && !s.done) {
      const gap = [0, 0, 44, 28, 17][m], v = calm() ? 0 : m * 16;
      for (let i = 0, x = 42 + ((now * v) % gap); x < 700; x += gap, i++) {
        if (Math.abs(x - 170) < 34 || Math.abs(x - 628) < 34) continue;
        g.fillStyle = DOTS[(((i - Math.floor((now * v) / gap)) % 7) + 7) % 7]; g.fillRect(Math.round(x), 317, 4, 6); g.fillRect(Math.round(x) - 1, 318, 6, 4);
      }
    }
    if (splash && !calm()) {
      const u = now - splash.t, flashes = splash.m - 1, ph = (u % 0.3) / 0.3;
      if (u < flashes * 0.3 && ph < 0.6) {
        g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.75 * (1 - ph);
        g.drawImage(PTV.glow(44, "#ffe9a0"), 720 - 44, 268 - 44);
        g.fillStyle = "#6a5a30"; for (let i = 0; i < 70; i++) g.fillRect(726 + i * 2, 266 - Math.round(i * 0.35), 2, 5 + Math.round(i * 0.95));
        g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
      }
    }
    bits = bits.filter((b) => now < b.t + b.life);
    for (const b of bits) {
      const u = now - b.t; if (u < 0) continue;
      const y = b.y + b.vy * u + 120 * u * u; if (y > 364) continue;
      dot(g, b.x + b.vx * u * (1 - u * 0.12) + Math.sin(u * 7 + b.vx) * 3, y, b.s, b.c);
    }
  };

  /* in view pixels: v = {w,h,top,bottom}, toView(wx,wy), target = where the score sits */
  C.drawScreen = function (g, v, cam, target) {
    fly = fly.filter((f) => now < f.t + f.life);
    for (const f of fly) {
      const u = clamp((now - f.t) / f.life); if (now < f.t) continue;
      const out = clamp(u / 0.35), home = clamp((u - 0.35) / 0.65), e = home * home;
      const sx = f.x - cam.x + f.bx * (1 - (1 - out) * (1 - out)), sy = f.y - cam.y + f.by * (1 - (1 - out) * (1 - out));
      dot(g, sx + (target.x - sx) * e, sy + (target.y - sy) * e - Math.sin(home * Math.PI) * 14, f.s, f.c);
    }
    if (splash) {
      const u = now - splash.t, m = splash.m, L = LOOK[m], end = 1.55;
      if (u > end) splash = null;
      else {
        const still = calm(), k = v.w >= 500 ? 2 : 1, cx = Math.round(v.w / 2), cy = Math.round(v.top + (v.h - v.top - v.bottom) * 0.44);
        /* one soft flash */
        if (!still && u < 0.09) { g.fillStyle = "rgba(255,250,235,0.34)"; g.fillRect(0, 0, v.w + 2, v.h + 2); }
        const inn = clamp(u / 0.16), leave = clamp((u - 1.15) / 0.22);
        /* sun rays, turning slowly behind everything */
        const R = Math.round((still ? 0 : 62 + m * 9) * k * back(clamp(u / 0.28)) * (1 - leave));
        if (R > 2) {
          const n = 8 + m * 2, turn = u * 0.8;
          for (let i = 0; i < n; i++) {
            const a = turn + (i / n) * Math.PI * 2, wd = (Math.PI / n) * 0.52, far = R * (i & 1 ? 0.78 : 1);
            ray(g, cx, cy, a - wd, a + wd, far + 2, "#241a2c"); ray(g, cx, cy, a - wd * 0.8, a + wd * 0.8, far, L.rays[i & 1]);
          }
        }
        /* Stanley's stripes sweep across, stepped like paint */
        const bh = 5 * k, y0 = cy - Math.round((bh * 5) / 2);
        L.bands.forEach((c, i) => {
          const lag = i * 0.03, a = Math.round((v.w + 2) * clamp((u - 0.02 - lag) / 0.16)), b = Math.round((v.w + 2) * clamp((u - 1.12 - lag) / 0.2));
          if (a <= b) return;
          if (i === 0) { g.fillStyle = "#241a2c"; g.fillRect(b, y0 - 1, a - b, 1); } if (i === 4) { g.fillStyle = "#241a2c"; g.fillRect(b, y0 + bh * 5, a - b, 1); }
          g.fillStyle = c; g.fillRect(b, y0 + i * bh, a - b, bh);
          if (!still) { g.fillStyle = "rgba(255,255,255,0.4)"; for (let q = 0; q < 5; q++) { const x = ((q * 137 + i * 61 + u * (420 + i * 60)) % (v.w + 60)) - 40; if (x > b && x + 22 < a) g.fillRect(Math.round(x), y0 + i * bh + (q % bh), 10 + (q % 3) * 6, 1); } }
        });
        /* ring of dots */
        if (!still) {
          const ru = clamp((u - 0.08) / 0.5), n = 10 + m * 3;
          if (ru > 0 && ru < 1) for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, r = (24 + 82 * (1 - (1 - ru) * (1 - ru))) * k * (i & 1 ? 1 : 0.8); dot(g, cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.72, Math.max(1, Math.round((6 - ru * 5) * k)), DOTS[i % 7]); }
        }
        /* the number slams in, squashes, then flies off to the score */
        const img = numeral(m);
        let sx = k, sy = k, x = cx, y = cy;
        if (!still) {
          if (u < 0.14) { const q = 1 + (1 - inn) * 2.2; sx = sy = k * q; }
          else if (u < 0.24) { sx = k * 1.18; sy = k * 0.8; y += 4 * k; } else if (u < 0.32) { sx = k * 0.92; sy = k * 1.12; y -= 2 * k; }
          else if (u < 1.2) y += Math.round(Math.sin((u - 0.32) * 9) * 1.5) * k;
        }
        const go = clamp((u - 1.2) / 0.33);
        if (go > 0) { const e = go * go; x += (target.x - x) * e; y += (target.y - y) * e; sx *= 1 - e * 0.8; sy *= 1 - e * 0.8; }
        const w = Math.max(1, Math.round(img.width * sx)), h = Math.max(1, Math.round(img.height * sy));
        g.drawImage(img, Math.round(x - w / 2), Math.round(y - h / 2), w, h);
        if (u > 0.3 && u < 1.15) {
          const t = label(L.say, "#fbf4de"), show = Math.round(t.width * clamp((u - 0.3) / 0.18));
          const tx = Math.round(cx - t.width / 2), ty = cy + 27 * k;
          g.fillStyle = "#241a2c"; g.fillRect(tx - 5, ty + 1, show + 10, t.height); g.fillStyle = L.bands[1]; g.fillRect(tx - 5, ty + t.height + 1, show + 10, 2);
          g.drawImage(t, 0, 0, show, t.height, tx, ty, show, t.height);
        }
      }
    }
    floats = floats.filter((f) => now < f.t + f.life);
    for (const f of floats) {
      const u = (now - f.t) / f.life, rise = (1 - Math.pow(1 - u, 3)) * 22, pop = !calm() && f.big && u < 0.14 ? 2 : 1;
      if (u > 0.75 && Math.floor(now * 24) % 2) continue; /* blinks out, as sprites do */
      const w = f.img.width * pop, h = f.img.height * pop, x = Math.max(2, Math.min(v.w - w - 2, f.x - cam.x - w / 2)), y = Math.max(v.top + 2, f.y - cam.y - rise - h);
      g.drawImage(f.img, Math.round(x), Math.round(y), w, h);
    }
  };
  function ray(g, cx, cy, a0, a1, r, c) {
    const pts = [[cx, cy], [cx + Math.cos(a0) * r, cy + Math.sin(a0) * r], [cx + Math.cos(a1) * r, cy + Math.sin(a1) * r]];
    Pix.prototype.poly.call({ g }, pts, c);
  }
  C.tick = function (t) { now = t; };
})();
