// ==UserScript==
// @name  Zen Tweaks - zoom lock
// @include main
// ==/UserScript==
(() => {
  try { window.__zenTweaksZoomlock?.dispose(); } catch {}

  const ENABLED = "zen-tweaks-zoomlock-enabled";
  const SAVED = "zen-tweaks-zoomlock-previous";
  const ACTION = "mousewheel.with_control.action"; // 0 = nothing, 3 = zoom

  const apply = () => {
    try {
      if (Services.prefs.getBoolPref(ENABLED, false)) {
        if (!Services.prefs.prefHasUserValue(SAVED)) {
          Services.prefs.setIntPref(SAVED, Services.prefs.getIntPref(ACTION, 3));
        }
        Services.prefs.setIntPref(ACTION, 0);
      } else if (Services.prefs.prefHasUserValue(SAVED)) {
        Services.prefs.setIntPref(ACTION, Services.prefs.getIntPref(SAVED, 3));
        Services.prefs.clearUserPref(SAVED);
      }
    } catch (e) {
      console.error("Zen Tweaks zoom lock:", e);
    }
  };

  const observer = { observe: apply };
  Services.prefs.addObserver(ENABLED, observer);
  window.__zenTweaksZoomlock = {
    dispose: () => Services.prefs.removeObserver(ENABLED, observer),
  };
  window.addEventListener("unload", () => window.__zenTweaksZoomlock?.dispose(), { once: true });
  apply();
})();
