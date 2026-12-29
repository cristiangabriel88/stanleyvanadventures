/* Pack the Van: start-up. */
(function () {
  "use strict";
  const PTV = window.PTV;
  function boot() {
    PTV.store.load();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches && !localStorage.getItem("pack-the-van.v1")) PTV.store.data.settings.calm = true;
    PTV.game.init(document.getElementById("stage"));
    PTV.ui.init();
    /* favicon: the miniature Stanley */
    const s = PTV.spr("mini_stanley"), c = PTV.mk(32, 32), g = PTV.ctx(c);
    g.drawImage(s, 0, 0, s.width, s.height, 5, 9, s.width, s.height);
    const big = PTV.mk(64, 64), bg = PTV.ctx(big); bg.drawImage(c, 0, 0, 64, 64);
    const l = document.createElement("link"); l.rel = "icon"; l.href = big.toDataURL(); document.head.append(l);
  }
  /* the pixel font has to be in before any text is drawn to a canvas */
  const ready = document.fonts && document.fonts.load ? Promise.race([document.fonts.load('16px "DotGothic16"'), new Promise((r) => setTimeout(r, 1800))]) : Promise.resolve();
  ready.then(boot, boot);
})();
