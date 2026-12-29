/* Pack the Van: tiny pixel-art toolkit.
   Every sprite in the game is drawn in code with this, at 1 world pixel = 1 canvas pixel,
   then scaled up with nearest-neighbour. No image files. */
(function () {
  "use strict";
  const PTV = (window.PTV = window.PTV || {});

  /* Master palette. Stanley's turquoise, the Fischer oak, the grey tweed. */
  const PAL = {
    ink: "#241a2c", ink2: "#3d2c3e",
    t0: "#0a4352", t1: "#0e5f70", t2: "#16869a", t3: "#23a7b4", t4: "#62d0cb", t5: "#b9eee2",
    w0: "#4e2f1d", w1: "#75482a", w2: "#a36a35", w3: "#cc9450", w4: "#e4b871", w5: "#f4dba0", w6: "#fbeecb",
    k1: "#3f261c", k2: "#5f3824", k3: "#80502f", k4: "#a06c3f",
    g0: "#1f2028", g1: "#32343f", g2: "#4f5464", g3: "#767d8e", g4: "#a4abb6", g5: "#d0d5d6", g6: "#eeeee4", g7: "#fbfaf2",
    r0: "#5a1a2a", r1: "#8a2434", r2: "#bf3640", r3: "#e25c4c", r4: "#f39a7e",
    o1: "#b5561f", o2: "#e2832f", o3: "#f6ae58",
    y1: "#c48a1e", y2: "#eebb3a", y3: "#f9dc6e", y4: "#fdf0b0",
    p1: "#a8487a", p2: "#e07aa4", p3: "#f6aec6", p4: "#fcdbe4",
    u0: "#2f2550", u1: "#4d3b80", u2: "#7559b4", u3: "#a58fe2", u4: "#d3c7f5",
    n0: "#17301f", n1: "#27482f", n2: "#3d6e3e", n3: "#64994b", n4: "#9ec55f", n5: "#d2e290",
    b0: "#182342", b1: "#27396a", b2: "#3b5ea0", b3: "#5e92d4", b4: "#9dcbf0", b5: "#d5ecfa",
    c1: "#8b6a50", c2: "#c7a47d", c3: "#ead7ae", c4: "#fbf4de",
    s1: "#7a5a48", s2: "#a57c62", s3: "#d4a888",
  };
  PTV.PAL = PAL;
  const col = (c) => PAL[c] || c;
  PTV.col = col;

  function mk(w, h) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, w | 0);
    c.height = Math.max(1, h | 0);
    return c;
  }
  PTV.mk = mk;
  PTV.ctx = function (c) {
    const g = c.getContext("2d");
    g.imageSmoothingEnabled = false;
    return g;
  };

  function rgb(h) {
    h = col(h);
    if (h[0] === "#") {
      if (h.length === 4) return [parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16), parseInt(h[3] + h[3], 16)];
      return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
    }
    const m = h.match(/[\d.]+/g);
    return [+m[0], +m[1], +m[2]];
  }
  function toHex(a) {
    return "#" + a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
  }
  function mix(a, b, t) {
    const A = rgb(a), B = rgb(b);
    return toHex([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]);
  }
  PTV.rgb = rgb; PTV.mix = mix; PTV.toHex = toHex;

  class Pix {
    constructor(w, h, pad) {
      this.pad = pad || 0;
      this.pw = w; this.ph = h;
      this.c = mk(w + this.pad * 2, h + this.pad * 2);
      this.g = PTV.ctx(this.c);
      this.g.translate(this.pad, this.pad);
    }
    r(x, y, w, h, c) { this.g.fillStyle = col(c); this.g.fillRect(x, y, w, h); return this; }
    p(x, y, c) { return this.r(x, y, 1, 1, c); }
    h(x, y, n, c) { return this.r(x, y, n, 1, c); }
    v(x, y, n, c) { return this.r(x, y, 1, n, c); }
    clr(x, y, w, h) { this.g.clearRect(x, y, w, h); return this; }
    /* several pixels: ps(color, x,y, x,y, ...) */
    ps(c, ...xy) { for (let i = 0; i < xy.length; i += 2) this.r(xy[i], xy[i + 1], 1, 1, c); return this; }
    l(x0, y0, x1, y1, c) {
      x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0;
      const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
      let e = dx + dy;
      this.g.fillStyle = col(c);
      for (;;) {
        this.g.fillRect(x0, y0, 1, 1);
        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * e;
        if (e2 >= dy) { e += dy; x0 += sx; }
        if (e2 <= dx) { e += dx; y0 += sy; }
      }
      return this;
    }
    /* filled ellipse inside the box x,y,w,h */
    e(x, y, w, h, c) {
      this.g.fillStyle = col(c);
      for (let j = 0; j < h; j++) {
        const yy = (j + 0.5 - h / 2) / (h / 2);
        const half = Math.sqrt(Math.max(0, 1 - yy * yy)) * (w / 2);
        const a = Math.round(w / 2 - half), b = Math.round(w / 2 + half);
        if (b > a) this.g.fillRect(x + a, y + j, b - a, 1);
      }
      return this;
    }
    /* ellipse ring */
    eo(x, y, w, h, c) {
      const t = new Pix(w, h); t.e(0, 0, w, h, "#fff");
      const d = t.g.getImageData(0, 0, w, h).data;
      const on = (i, j) => i >= 0 && j >= 0 && i < w && j < h && d[(j * w + i) * 4 + 3] > 0;
      this.g.fillStyle = col(c);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++)
        if (on(i, j) && !(on(i - 1, j) && on(i + 1, j) && on(i, j - 1) && on(i, j + 1))) this.g.fillRect(x + i, y + j, 1, 1);
      return this;
    }
    /* rounded rect, corner radius 1..3 in pixels */
    rr(x, y, w, h, c, rad) {
      rad = rad === undefined ? 1 : rad;
      this.g.fillStyle = col(c);
      const cut = rad === 1 ? [1] : rad === 2 ? [2, 1] : rad === 3 ? [3, 2, 1] : [];
      for (let j = 0; j < h; j++) {
        const k = Math.min(j, h - 1 - j);
        const in_ = k < cut.length ? cut[k] : 0;
        this.g.fillRect(x + in_, y + j, w - in_ * 2, 1);
      }
      return this;
    }
    poly(pts, c) {
      let minY = Infinity, maxY = -Infinity;
      for (const p of pts) { minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
      this.g.fillStyle = col(c);
      for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
        const yy = y + 0.5, xs = [];
        for (let i = 0; i < pts.length; i++) {
          const a = pts[i], b = pts[(i + 1) % pts.length];
          if ((a[1] <= yy && b[1] > yy) || (b[1] <= yy && a[1] > yy))
            xs.push(a[0] + ((yy - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
        }
        xs.sort((p, q) => p - q);
        for (let i = 0; i + 1 < xs.length; i += 2) {
          const x0 = Math.round(xs[i]), x1 = Math.round(xs[i + 1]);
          if (x1 > x0) this.g.fillRect(x0, y, x1 - x0, 1);
        }
      }
      return this;
    }
    /* checkerboard dither of colour c over a rect */
    di(x, y, w, h, c, ph) {
      this.g.fillStyle = col(c);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++)
        if (((x + i + y + j + (ph || 0)) & 1) === 0) this.g.fillRect(x + i, y + j, 1, 1);
      return this;
    }
    /* sparse dither: one pixel in four */
    di4(x, y, w, h, c, ph) {
      this.g.fillStyle = col(c);
      ph = ph || 0;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const X = x + i, Y = y + j;
        if ((X & 1) === (ph & 1) && (Y & 1) === ((ph >> 1) & 1) && ((X >> 1) + (Y >> 1)) % 2 === 0) this.g.fillRect(X, Y, 1, 1);
      }
      return this;
    }
    img(src, x, y) { this.g.drawImage(src.c || src, x, y); return this; }
    /* Coloured outline ("selout"): each edge pixel takes a darkened version of its neighbour. */
    outline(strength, only) {
      const W = this.c.width, H = this.c.height;
      const id = this.g.getImageData(0, 0, W, H), d = id.data, src = new Uint8ClampedArray(d);
      const ink = rgb("ink"), s = strength === undefined ? 0.72 : strength;
      const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? -1 : (y * W + x) * 4);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        if (src[i + 3] > 40) continue;
        let n = 0, r = 0, g = 0, b = 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const k = at(x + dx, y + dy);
          if (k >= 0 && src[k + 3] > 200) { n++; r += src[k]; g += src[k + 1]; b += src[k + 2]; }
        }
        if (!n) continue;
        d[i] = r / n + (ink[0] - r / n) * s;
        d[i + 1] = g / n + (ink[1] - g / n) * s;
        d[i + 2] = b / n + (ink[2] - b / n) * s;
        d[i + 3] = 255;
      }
      this.g.putImageData(id, 0, 0);
      return this;
    }
  }
  PTV.Pix = Pix;

  /* ---- sprite registry: lazily built, cached ---- */
  const defs = {}, cache = {};
  PTV.def = function (name, w, h, fn, opt) { defs[name] = { w, h, fn, opt: opt || {} }; };
  PTV.hasSprite = (n) => !!defs[n];
  PTV.spr = function (name) {
    if (cache[name]) return cache[name];
    const m = name.match(/^(.*)~([fr])$/);
    let c;
    if (m) {
      const s = PTV.spr(m[1]);
      if (m[2] === "f") {
        c = mk(s.width, s.height);
        const g = PTV.ctx(c);
        g.translate(s.width, 0); g.scale(-1, 1); g.drawImage(s, 0, 0);
      } else {
        c = mk(s.height, s.width);
        const g = PTV.ctx(c);
        g.translate(0, s.width); g.rotate(-Math.PI / 2); g.drawImage(s, 0, 0);
      }
    } else {
      const d = defs[name];
      if (!d) throw new Error("no sprite " + name);
      const pad = d.opt.raw ? 0 : 1;
      const p = new Pix(d.w, d.h, pad);
      d.fn(p);
      if (!d.opt.raw) p.outline(d.opt.soft ? 0.5 : 0.72);
      c = p.c;
    }
    cache[name] = c;
    return c;
  };
  PTV.spriteNames = () => Object.keys(defs);

  /* White silhouette of a sprite, for highlights and ghosts. */
  const silCache = {};
  PTV.sil = function (name, color) {
    const key = name + "|" + color;
    if (silCache[key]) return silCache[key];
    const s = PTV.spr(name), c = mk(s.width, s.height), g = PTV.ctx(c);
    g.drawImage(s, 0, 0);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = col(color);
    g.fillRect(0, 0, c.width, c.height);
    return (silCache[key] = c);
  };
  /* 1px halo around a sprite (canvas is 2px larger each way → offset -1,-1 when drawing). */
  const haloCache = {};
  PTV.halo = function (name, color) {
    const key = name + "|" + color;
    if (haloCache[key]) return haloCache[key];
    const s = PTV.sil(name, color), c = mk(s.width + 2, s.height + 2), g = PTV.ctx(c);
    for (const [dx, dy] of [[0, 1], [2, 1], [1, 0], [1, 2]]) g.drawImage(s, dx, dy);
    g.globalCompositeOperation = "destination-out";
    g.drawImage(s, 1, 1);
    return (haloCache[key] = c);
  };

  /* Crisp bitmap text from the pixel font (alpha is thresholded). */
  PTV.FONT = '"DotGothic16", "Courier New", monospace';
  PTV.pixText = function (str, color, size) {
    size = size || 16;
    const m = mk(8, 8).getContext("2d");
    m.font = size + "px " + PTV.FONT;
    const w = Math.ceil(m.measureText(str).width) + 2, h = Math.ceil(size * 1.25);
    const c = mk(w, h), g = c.getContext("2d");
    g.font = size + "px " + PTV.FONT;
    g.textBaseline = "alphabetic";
    g.fillStyle = "#fff";
    g.fillText(str, 1, Math.round(size * 0.95));
    const id = g.getImageData(0, 0, w, h), d = id.data, k = rgb(color);
    for (let i = 0; i < d.length; i += 4) {
      const on = d[i + 3] > 110;
      d[i] = k[0]; d[i + 1] = k[1]; d[i + 2] = k[2]; d[i + 3] = on ? 255 : 0;
    }
    g.putImageData(id, 0, 0);
    return c;
  };

  /* Stepped, dithered glow disc for lamps. */
  const glowCache = {};
  PTV.glow = function (rad, color) {
    const key = rad + color;
    if (glowCache[key]) return glowCache[key];
    const c = mk(rad * 2, rad * 2), g = PTV.ctx(c), k = rgb(color);
    const id = g.createImageData(rad * 2, rad * 2), d = id.data;
    const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    for (let y = 0; y < rad * 2; y++) for (let x = 0; x < rad * 2; x++) {
      const dd = Math.hypot(x + 0.5 - rad, y + 0.5 - rad) / rad;
      if (dd >= 1) continue;
      let a = Math.pow(1 - dd, 1.6) * 5;
      const fl = Math.floor(a), fr = a - fl;
      a = fl + (fr > (bayer[(y & 3) * 4 + (x & 3)] + 0.5) / 16 ? 1 : 0);
      const i = (y * rad * 2 + x) * 4;
      d[i] = k[0]; d[i + 1] = k[1]; d[i + 2] = k[2]; d[i + 3] = Math.min(255, a * 30);
    }
    g.putImageData(id, 0, 0);
    return (glowCache[key] = c);
  };

  /* Deterministic random numbers. */
  PTV.rng = function (seed) {
    let s = (seed >>> 0) || 1;
    const f = function () {
      s += 0x6d2b79f5;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.int = (a, b) => a + Math.floor(f() * (b - a + 1));
    f.pick = (arr) => arr[Math.floor(f() * arr.length)];
    f.shuffle = (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    return f;
  };
})();
