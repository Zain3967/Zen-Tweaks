// ==UserScript==
// @name           Zen Tweaks - Tab switch animation time
// @include        main
// ==/UserScript==

// String prefs don't reach CSS on their own, so this copies the typed time.
(() => {
  window.__zenTweaksTabSwitch?.dispose();

  const PREF = "zen-tweaks-tabswitch-time";
  const VAR = "--zen-tweaks-tabswitch-time";
  const root = document.documentElement;

  const apply = () => {
    let raw = "";
    try {
      raw = Services.prefs.getStringPref(PREF, "").trim();
    } catch {}

    // Accepts "300" or "300ms". Empty or invalid uses each animation's own time.
    const match = raw.match(/^(\d+)\s*(ms)?$/i);
    const time = match ? Number(match[1]) : 0;
    if (time >= 50 && time <= 3000) {
      root.style.setProperty(VAR, `${time}ms`);
    } else {
      root.style.removeProperty(VAR);
    }
  };

  const observer = { observe: apply };
  Services.prefs.addObserver(PREF, observer);
  apply();

  const dispose = () => {
    Services.prefs.removeObserver(PREF, observer);
    root.style.removeProperty(VAR);
    window.removeEventListener("unload", dispose);
    delete window.__zenTweaksTabSwitch;
  };

  window.addEventListener("unload", dispose);
  window.__zenTweaksTabSwitch = { dispose };
})();
