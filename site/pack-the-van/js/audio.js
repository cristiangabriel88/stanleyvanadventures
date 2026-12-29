/* Pack the Van: sound. Rain, wind and sea are real recordings (sounds/, credits in docs/pack-the-van.md);
   the effects, birds and crickets are synthesised in the browser.
   Nothing plays until the player has touched the game. */
(function () {
  "use strict";
  const PTV = window.PTV;
  const A = (PTV.audio = { ready: false });
  let ac = null, master, sfxG, ambG, noiseBuf, amb = null, ambTimer = null, ambId = null, ambNight = 0;
  const set = () => PTV.store.data.settings;

  A.init = function () {
    if (ac) { if (ac.state === "suspended") ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain(); master.connect(ac.destination);
    sfxG = ac.createGain(); sfxG.connect(master);
    ambG = ac.createGain(); ambG.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2; }
    A.ready = true;
    A.volumes();
    if (ambId) { const id = ambId; ambId = null; A.ambience(id, ambNight); }
  };
  A.volumes = function () {
    if (!ac) return;
    const s = set();
    sfxG.gain.setTargetAtTime(s.sfxOn ? s.sfx : 0, ac.currentTime, 0.03);
    ambG.gain.setTargetAtTime(s.ambOn ? s.amb * 0.8 : 0, ac.currentTime, 0.2);
  };
  A.pause = function (p) { if (ac) master.gain.setTargetAtTime(p ? 0 : 1, ac.currentTime, 0.1); };

  /* ---------- little building blocks ---------- */
  function tone(type, f0, f1, dur, vol, when, dest) {
    const t = ac.currentTime + (when || 0), o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || sfxG); o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(ftype, f0, f1, q, dur, vol, when, dest) {
    const t = ac.currentTime + (when || 0), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; s.loop = true; f.type = ftype; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest || sfxG); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  }
  const PENTA = [392, 440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5];
  let streak = 0, streakAt = 0;

  /* ---------- effects ---------- */
  const FX = {
    box() { noise("bandpass", 900, 2600, 1.2, 0.22, 0.5); noise("lowpass", 500, 200, 0.7, 0.16, 0.5, 0.16); tone("sine", 120, 70, 0.14, 0.35, 0.18); },
    pick() { tone("sine", 420, 700, 0.07, 0.22); noise("highpass", 3000, 3000, 0.5, 0.04, 0.08); },
    wood() { tone("sine", 190, 110, 0.11, 0.5); noise("lowpass", 900, 300, 0.8, 0.06, 0.35); },
    metal() { tone("sine", 190, 120, 0.08, 0.3); tone("triangle", 2100, 2050, 0.16, 0.1); tone("sine", 3150, 3100, 0.1, 0.05); },
    glass() { tone("sine", 220, 140, 0.08, 0.3); tone("sine", 1650, 1640, 0.2, 0.08); },
    soft() { noise("lowpass", 700, 200, 0.6, 0.14, 0.5); tone("sine", 110, 80, 0.1, 0.18); },
    paper() { noise("bandpass", 2400, 1400, 1.5, 0.08, 0.3); tone("sine", 200, 130, 0.07, 0.25); },
    open() { noise("bandpass", 500, 1300, 4, 0.16, 0.25); tone("sawtooth", 150, 230, 0.12, 0.03); tone("sine", 700, 500, 0.04, 0.15, 0.15); },
    close() { noise("bandpass", 1200, 450, 3, 0.12, 0.25); tone("sine", 140, 80, 0.12, 0.5, 0.1); noise("lowpass", 600, 200, 0.7, 0.05, 0.3, 0.1); },
    good() {
      const now = performance.now(); streak = now - streakAt < 6000 ? Math.min(streak + 1, PENTA.length - 2) : 0; streakAt = now;
      tone("triangle", PENTA[streak], PENTA[streak], 0.22, 0.16, 0.05); tone("sine", PENTA[streak + 1] * 2, PENTA[streak + 1] * 2, 0.3, 0.06, 0.12);
    },
    /* each right place in a row climbs the scale */
    combo(n) {
      const i = Math.min(n - 1, 11), f = PENTA[i % 5] * (i >= 10 ? 4 : i >= 5 ? 2 : 1) * 0.75;
      tone("triangle", f, f, 0.2, 0.16, 0.04); tone("square", f * 2, f * 2, 0.09, 0.022, 0.04); tone("sine", f * 1.5, f * 1.5, 0.28, 0.07, 0.1);
    },
    /* the multiplier goes up: a whoosh, a thump and a rising chord */
    mult(m) {
      noise("bandpass", 500, 3800, 1.1, 0.24, 0.32); tone("sine", 150, 48, 0.3, 0.5, 0.13);
      const run = [0, 2, 4, 5, 7].slice(0, m + 1);
      run.forEach((n, i) => { tone("square", PENTA[n], PENTA[n], 0.12, 0.035, 0.15 + i * 0.065); tone("triangle", PENTA[n], PENTA[n], 0.3, 0.13, 0.15 + i * 0.065); });
      const at = 0.18 + run.length * 0.065; for (const n of [2, 4, 7]) tone("triangle", PENTA[n], PENTA[n], 0.7, 0.08, at);
      if (m === 4) { /* two toots of the horn */ for (const t of [at + 0.15, at + 0.36]) { tone("sawtooth", 370, 370, 0.14, 0.05, t); tone("sawtooth", 466, 466, 0.14, 0.05, t); } }
    },
    broke() { tone("triangle", 440, 330, 0.12, 0.12); tone("triangle", 330, 220, 0.2, 0.12, 0.1); },
    no() { tone("sine", 200, 150, 0.12, 0.2); tone("sine", 160, 120, 0.14, 0.18, 0.09); },
    rotate() { noise("bandpass", 1800, 2600, 2, 0.06, 0.2); tone("sine", 600, 760, 0.05, 0.12); },
    tick() { tone("sine", 880, 880, 0.04, 0.1); },
    undo() { tone("sine", 520, 380, 0.09, 0.15); },
    unlock() { [0, 2, 4, 7].forEach((n, i) => tone("triangle", PENTA[n], PENTA[n], 0.35, 0.14, i * 0.09)); },
    done() {
      const mel = [0, 2, 4, 2, 5, 4, 7], dur = [0.18, 0.18, 0.18, 0.18, 0.18, 0.18, 0.7];
      let t = 0;
      mel.forEach((n, i) => { tone("triangle", PENTA[n], PENTA[n], dur[i] + 0.25, 0.16, t); tone("sine", PENTA[n] / 2, PENTA[n] / 2, dur[i] + 0.3, 0.1, t); t += dur[i]; });
      tone("sine", PENTA[7] * 2, PENTA[7] * 2, 1.2, 0.05, t - 0.6);
      /* the engine turns over, once */
      noise("lowpass", 90, 140, 2, 0.9, 0.25, t + 0.3); tone("sawtooth", 42, 58, 0.9, 0.06, t + 0.3);
    },
  };
  A.sfx = function (name, arg) { if (!ac || !set().sfxOn) return; try { (FX[name] || FX.wood)(arg); } catch (e) { /* audio is optional */ } };

  /* ---------- ambience ---------- */
  /* The recordings are fetched only when a scene needs them. Only the current one is kept decoded, to spare
     phone memory; the browser's cache keeps the file itself. If one cannot be loaded, the scene is just quieter. */
  const JOIN = 4; /* seconds of overlap that hide the place where the recording starts again */
  let last = { file: null, buf: null };
  function load(file) {
    if (last.file === file) return Promise.resolve(last.buf);
    return fetch("sounds/" + file + ".mp3").then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then((b) => new Promise((ok, no) => ac.decodeAudioData(b, ok, no)))
      .then((buf) => {
        /* the end fades into the beginning, so the loop has no seam */
        const n = Math.floor(JOIN * buf.sampleRate);
        for (let c = 0; c < buf.numberOfChannels; c++) {
          const d = buf.getChannelData(c), at = d.length - n;
          for (let i = 0; i < n; i++) { const k = i / n; d[i] = d[i] * Math.sqrt(k) + d[at + i] * Math.sqrt(1 - k); }
        }
        last = { file, buf };
        return buf;
      });
  }
  function fadeOut() {
    if (!amb) return;
    const { s, g } = amb, t = ac.currentTime; amb = null;
    g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.5); s.stop(t + 3); s.onended = () => g.disconnect();
  }
  const chirp = () => { const f = 2400 + Math.random() * 1800, n = 1 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) tone("sine", f, f * (1.1 + Math.random() * 0.4), 0.07, 0.035, i * 0.11, ambG); };
  const warble = () => { const f = 1700 + Math.random() * 600; for (let i = 0; i < 5; i++) tone("sine", f * (1 + (i % 2) * 0.18), f * (1.05 + (i % 2) * 0.1), 0.09, 0.03, i * 0.1, ambG); };
  const cricket = () => { for (let i = 0; i < 6; i++) tone("sine", 4300, 4300, 0.03, 0.012, i * 0.055, ambG); };
  const gull = () => { for (let i = 0; i < 3; i++) tone("triangle", 1500, 950, 0.22, 0.02, i * 0.3, ambG); };
  const plop = () => { tone("sine", 300, 620, 0.09, 0.04, 0, ambG); noise("bandpass", 1500, 800, 2, 0.12, 0.03, 0.02, ambG); };
  const owl = () => { tone("sine", 420, 400, 0.3, 0.03, 0, ambG); tone("sine", 400, 380, 0.5, 0.03, 0.45, ambG); };
  /* vol: kept low on purpose, weather belongs behind everything else. top: cuts the hiss above this pitch (Hz) */
  const AMB = {
    meadow: { file: "wind-grass", vol: 0.27, day: [[chirp, 0.3], [warble, 0.12]], night: [[cricket, 0.75], [owl, 0.02]] },
    lake: { file: "wind-grass", vol: 0.2, top: 2500, day: [[chirp, 0.12], [plop, 0.06], [warble, 0.06]], night: [[cricket, 0.4], [plop, 0.05]] },
    rain: { file: "rain", vol: 0.5, day: [], night: [] },
    wind: { file: "wind-open", vol: 0.3, day: [[chirp, 0.06]], night: [[cricket, 0.5], [owl, 0.03]] },
    snow: { file: "wind-open", vol: 0.22, top: 900, day: [[chirp, 0.02]], night: [[owl, 0.03]] },
    sea: { file: "sea", vol: 0.4, day: [[gull, 0.07]], night: [[cricket, 0.2]] },
  };
  A.ambience = function (id, night) {
    ambNight = night || 0;
    if (id === ambId) return;
    ambId = id;
    if (!ac) return;
    fadeOut();
    clearInterval(ambTimer);
    const def = AMB[id];
    if (!def) return;
    load(def.file).then((buf) => {
      if (ambId !== id || amb) return; /* moved on while it was loading */
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime;
      s.buffer = buf; s.loop = true; s.loopStart = 0; s.loopEnd = buf.duration - JOIN;
      f.type = "lowpass"; f.frequency.value = def.top || 18000; f.Q.value = 0.5;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(def.vol, t + 2.5);
      s.connect(f); f.connect(g); g.connect(ambG); s.start(t, Math.random() * (buf.duration - JOIN));
      amb = { s, g };
    }).catch(() => { /* no recording: birds and effects still play */ });
    ambTimer = setInterval(() => {
      if (!set().ambOn || document.hidden || ac.state !== "running") return;
      for (const [fn, p] of ambNight > 0.5 ? def.night : def.day) if (Math.random() < p * 0.45) fn();
    }, 450);
  };
  A.night = (n) => { ambNight = n; };
})();
