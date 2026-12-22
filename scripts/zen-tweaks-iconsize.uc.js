// ==UserScript==
// @name           Zen Tweaks - Icon sizes
// @include        main
// ==/UserScript==

// Adapted from Icon Tweaker (MIT): https://github.com/allecsc/Icon-Tweaker
(() => {
  window.__zenTweaksIconSize?.dispose();

  const root = document.documentElement;
  const PREFIX = "zen-tweaks-iconsize-";

  // name: default size in px, used for the loading spinner scale
  const SIZES = { essentials: 16, pinned: 16, normal: 16, workspace: 10 };

  const clear = (name) => {
    root.removeAttribute(`${PREFIX}${name}-set`);
    root.style.removeProperty(`--${PREFIX}${name}`);
    root.style.removeProperty(`--${PREFIX}${name}-scale`);
  };

  const apply = (name) => {
    let raw = "";
    try {
      raw = Services.prefs.getStringPref(`${PREFIX}${name}-size`, "").trim();
    } catch {}

    // Accepts "20" or "20px". Empty or invalid keeps the default.
    const match = raw.match(/^(\d+(?:\.\d+)?)\s*(px)?$/i);
    const size = match ? Number(match[1]) : 0;
    if (size < 8 || size > 64) {
      clear(name);
      return;
    }

    root.style.setProperty(`--${PREFIX}${name}`, `${size}px`);
    root.style.setProperty(`--${PREFIX}${name}-scale`, String(Math.min(size / SIZES[name], 2.2)));
    root.setAttribute(`${PREFIX}${name}-set`, "true");
  };

  // One observer per exact pref name
  const observers = Object.keys(SIZES).map((name) => {
    const pref = `${PREFIX}${name}-size`;
    const observer = { observe: () => apply(name) };
    Services.prefs.addObserver(pref, observer);
    apply(name);
    return { pref, observer };
  });

  const dispose = () => {
    for (const { pref, observer } of observers) {
      Services.prefs.removeObserver(pref, observer);
    }
    Object.keys(SIZES).forEach(clear);
    window.removeEventListener("unload", dispose);
    delete window.__zenTweaksIconSize;
  };

  window.addEventListener("unload", dispose);
  window.__zenTweaksIconSize = { dispose };
})();
