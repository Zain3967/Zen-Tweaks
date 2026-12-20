// ==UserScript==
// @name  Zen Tweaks - New tab button text
// @include main
// ==/UserScript==
(() => {
  if (window.__zenTweaksNewtab) return;
  window.__zenTweaksNewtab = true;
  const MAP = {
    "zen-tweaks-newtab-text": ["--zen-tweaks-newtab-text", "Where to?"],
    "zen-tweaks-newtab-urlbar-text": ["--zen-tweaks-newtab-urlbar-text", "okay, spill"],
  };
  const apply = () => {
    for (const [pref, [prop, def]] of Object.entries(MAP)) {
      let t = def;
      try { t = Services.prefs.getStringPref(pref, def).replace(/[\r\n]+/g, " ").trim() || def; } catch {}
      document.documentElement.style.setProperty(prop, JSON.stringify(t));
    }
  };
  const obs = { observe: apply };
  apply();
  for (const p of Object.keys(MAP)) Services.prefs.addObserver(p, obs);
  window.addEventListener("unload", () => {
    for (const p of Object.keys(MAP)) Services.prefs.removeObserver(p, obs);
  }, { once: true });
})();
