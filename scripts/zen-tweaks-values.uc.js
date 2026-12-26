// ==UserScript==
// @name  Zen Tweaks - typed values
// @include main
// ==/UserScript==
(() => {
  try { window.__zenTweaksValues?.dispose(); } catch {}

  // setting name: [CSS property used to validate it, unit for bare numbers]
  const VALUES = {
    "caret-thickness": ["width", "px"],
    "caret-glide": ["transition-duration", "ms"],
    "caret-custom-color": ["color", ""],
    "urlbaranim-time": ["animation-duration", "ms"],
    "urlbarblur-amount": ["width", "px"],
    "urlbarzoom-amount": ["scale", ""],
    "urlbarrows-color": ["color", ""],
    "splitborder-custom-color": ["color", ""],
    "menuicon-custom-color": ["color", ""],
    "librarypreview-blur-amount": ["width", "px"],
    "foldericon-color": ["color", ""],
    "folderbg-color": ["color", ""],
    "folderbg-radius": ["width", "px"],
    "folderstrip-color": ["color", ""],
    "exticons-custom-color": ["color", ""],
    "exticons-intensity": ["opacity", "%"],
    "menuhover-custom-color": ["color", ""],
    "menuhover-custom-textcolor": ["color", ""],
    "readbar-custom-color": ["color", ""],
  };
  const root = document.documentElement;

  const apply = () => {
    for (const [name, [prop, unit]] of Object.entries(VALUES)) {
      const id = "zen-tweaks-" + name;
      let value = "";
      try { value = Services.prefs.getStringPref(id, "").trim(); } catch {}
      if (unit && /^\d*\.?\d+$/.test(value)) value += unit;
      // Empty or invalid input falls back to the default in the CSS
      if (value && CSS.supports(prop, value)) root.style.setProperty("--" + id, value);
      else root.style.removeProperty("--" + id);
    }
  };
  // Sine writes typed settings to :root even when empty, which blocks the CSS defaults
  const stripSine = () => {
    for (const sheet of document.adoptedStyleSheets)
      for (const rule of sheet.cssRules)
        for (const name of Object.keys(VALUES))
          rule.style?.removeProperty("--zen-tweaks-" + name);
  };
  // Sine re-adds its theme elements whenever it rebuilds those variables
  const sineWatch = new MutationObserver(stripSine);
  sineWatch.observe(document.body, { childList: true });
  stripSine();

  const names = Object.keys(VALUES).map(n => "zen-tweaks-" + n);
  names.forEach(n => Services.prefs.addObserver(n, apply));
  apply();

  const dispose = () => {
    sineWatch.disconnect();
    names.forEach(n => Services.prefs.removeObserver(n, apply));
  };
  window.addEventListener("unload", dispose, { once: true });
  window.__zenTweaksValues = { dispose };
})();
