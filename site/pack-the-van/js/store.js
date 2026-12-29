/* Pack the Van: saved progress (localStorage). */
(function () {
  "use strict";
  const PTV = window.PTV, KEY = "pack-the-van.v1";
  const fresh = () => ({
    v: 1,
    settings: { sfx: 0.8, amb: 0.6, sfxOn: true, ambOn: true, calm: false },
    levels: {}, ach: {}, decor: {}, decorOff: {}, seen: {}, album: [], current: null, freeDone: 0, howSeen: false,
  });
  const S = (PTV.store = { data: fresh() });
  S.load = function () {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) { const d = JSON.parse(raw); if (d && d.v === 1) S.data = Object.assign(fresh(), d, { settings: Object.assign(fresh().settings, d.settings) }); }
    } catch (e) { /* private mode or corrupt save: start fresh */ }
  };
  let timer = null;
  S.save = function (now) {
    clearTimeout(timer);
    const go = () => { try { localStorage.setItem(KEY, JSON.stringify(S.data)); } catch (e) { /* storage full or blocked */ } };
    if (now) go(); else timer = setTimeout(go, 400);
  };
  S.reset = function () { const st = S.data.settings; S.data = fresh(); S.data.settings = st; S.save(true); };
  S.unlocked = (n) => n <= 1 || !!(S.data.levels[PTV.LEVELS[n - 2].id] && S.data.levels[PTV.LEVELS[n - 2].id].done);
  S.decorOn = (id) => !!S.data.decor[id] && !S.data.decorOff[id];
})();
