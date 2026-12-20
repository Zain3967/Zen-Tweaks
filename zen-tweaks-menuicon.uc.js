// ==UserScript==
// @name  Zen Tweaks - Menu button icon (custom URL)
// @include main
// ==/UserScript==
(() => {
  // Re-adding the mod runs this again: replace the previous copy.
  try { window.__zenTweaksMenuicon?.dispose?.(); } catch {}

  const PREF = "zen-tweaks-menuicon-url";
  const VAR = "--zen-tweaks-menuicon-url";
  const root = document.documentElement;

  const apply = () => {
    let url = "";
    try { url = Services.prefs.getStringPref(PREF, "").trim(); } catch {}
    // A pasted Windows path like C:\Icons\my icon.png becomes a file:/// URL
    if (/^[A-Za-z]:[\\/]/.test(url)) url = "file:///" + encodeURI(url.replace(/\\/g, "/"));
    const ok = /^(https?:|file:|data:image\/|chrome:|resource:|moz-extension:)/i.test(url)
      && !/[\u0000-\u001f]/.test(url);
    if (!ok) {
      root.style.removeProperty(VAR); // falls back to the default in the CSS
      return;
    }
    root.style.setProperty(VAR, `url(${JSON.stringify(url)})`);
  };

  const obs = { observe: apply };
  apply();
  Services.prefs.addObserver(PREF, obs);
  window.__zenTweaksMenuicon = {
    dispose() { Services.prefs.removeObserver(PREF, obs); },
  };
  window.addEventListener("unload", () => window.__zenTweaksMenuicon?.dispose(), { once: true });
})();
