// ==UserScript==
// @name  Zen Tweaks - checkbox bridge
// @include main
// ==/UserScript==
(() => {
  if (window.__zenTweaksCore) return;
  window.__zenTweaksCore = true;
  const P = "zen-tweaks-";
  const root = document.documentElement;
  const sync = () => {
    for (const name of Services.prefs.getChildList(P)) {
      if (Services.prefs.getPrefType(name) !== Services.prefs.PREF_BOOL) continue;
      root.setAttribute(name, String(Services.prefs.getBoolPref(name)));
    }
  };
  const obs = { observe: sync };
  sync();
  Services.prefs.addObserver(P, obs);
  window.addEventListener("unload", () => Services.prefs.removeObserver(P, obs), { once: true });
})();
