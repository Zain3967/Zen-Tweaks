// ==UserScript==
// @name  Zen Tweaks - checkbox bridge
// @include main
// ==/UserScript==
(() => {
  // Re-adding the mod runs this again: replace the previous copy.
  try { window.__zenTweaksCore?.dispose?.(); } catch {}

  const P = "zen-tweaks-";
  const root = document.documentElement;
  const watched = new Map(); // pref name -> observer

  const mirror = name => {
    try {
      if (Services.prefs.getPrefType(name) === Services.prefs.PREF_BOOL) {
        root.setAttribute(name, String(Services.prefs.getBoolPref(name)));
      }
    } catch {}
  };
  const watch = name => {
    if (watched.has(name)) return;
    const o = { observe: () => mirror(name) };
    Services.prefs.addObserver(name, o);
    watched.set(name, o);
  };
  const syncAll = () => {
    for (const name of Services.prefs.getChildList(P)) {
      watch(name);
      mirror(name);
    }
  };

  // Also picks up prefs that appear later (a mod re-added with new settings).
  const catchAll = { observe: syncAll };
  syncAll();
  Services.prefs.addObserver(P, catchAll);

  window.__zenTweaksCore = {
    dispose() {
      for (const [n, o] of watched) Services.prefs.removeObserver(n, o);
      watched.clear();
      Services.prefs.removeObserver(P, catchAll);
    },
  };
  window.addEventListener("unload", () => window.__zenTweaksCore?.dispose(), { once: true });
})();
