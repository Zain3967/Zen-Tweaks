// ==UserScript==
// @name  Zen Tweaks - Settings button
// @include main
// ==/UserScript==
(() => {
  const PREF = "zen-tweaks-settings-enabled";
  if (window.__zenTweaksSettings) return;
  window.__zenTweaksSettings = true;

  // Read on every click, so toggling the checkbox works live.
  // Handles a bool or a "true"/"1" string pref (checkbox format is unverified).
  const enabled = () => {
    try {
      const t = Services.prefs.getPrefType(PREF);
      if (t === Services.prefs.PREF_BOOL) return Services.prefs.getBoolPref(PREF);
      if (t === Services.prefs.PREF_STRING)
        return ["true", "1"].includes(Services.prefs.getStringPref(PREF));
    } catch {}
    return false;
  };

  let last = 0;
  const openFull = () => {
    const now = Date.now();
    if (now - last < 300) return; // click + command can both fire
    last = now;
    const existing = gBrowser.tabs.find(t =>
      t.linkedBrowser?.currentURI?.spec.startsWith("about:preferences"));
    gBrowser.selectedTab =
      existing || gBrowser.addTrustedTab("about:preferences#general");
  };

  const onEvent = e => {
    if (!e.target?.closest?.("#preferences-button")) return;
    if (e.type === "click" && e.button !== 0) return;
    if (!enabled()) return; // off = native behavior
    e.preventDefault();
    e.stopImmediatePropagation();
    openFull();
  };

  window.addEventListener("click", onEvent, true);
  window.addEventListener("command", onEvent, true);
})();
