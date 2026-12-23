// ==UserScript==
// @name  Zen Tweaks - scrollbar
// @include main
// ==/UserScript==
(() => {
  try { window.__zenTweaksScrollbar?.dispose(); } catch {}

  const P = "zen-tweaks-scrollbar-";
  const SIZE = "widget.non-native-theme.scrollbar.size.override";
  const sss = Cc["@mozilla.org/content/style-sheet-service;1"]
    .getService(Ci.nsIStyleSheetService);
  const str = n => {
    try { return Services.prefs.getStringPref(P + n, "").trim(); } catch { return ""; }
  };

  // Turns Zen variables into a real color that web pages can use too
  const resolve = value => {
    const probe = document.createElement("span");
    probe.style.color = value;
    document.documentElement.appendChild(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  };

  const css = () => {
    const mode = str("color") || "accent";
    const custom = str("custom");
    let color = "currentColor"; // "text" follows each page's text color
    if (mode === "custom" && custom && CSS.supports("color", custom)) color = resolve(custom);
    else if (mode !== "text") color = resolve("var(--zen-primary-color, currentColor)");

    const n = parseFloat(str("opacity"));
    const rest = Number.isFinite(n) ? Math.min(Math.max(n, 0), 100) : 45;
    const thumb = o => `color-mix(in srgb, ${color} ${o}%, transparent) transparent`;

    return `
      :root, :root * { scrollbar-color: ${thumb(rest)} !important; }
            :root:hover, :root *:hover { scrollbar-color: ${thumb(Math.round(Math.min(rest * 1.4, 100)))} !important; }
      @media (prefers-reduced-motion: no-preference) {
        :where(:root, :root *) { transition: scrollbar-color 0.25s ease; }
      }`;
  };

  // Thickness is a browser preference; only reset it if this mod set it
  const setSize = on => {
    const n = parseInt(str("thickness"), 10);
    if (on && n > 0) {
      Services.prefs.setIntPref(SIZE, Math.min(n, 40));
      Services.prefs.setBoolPref(P + "sized", true);
    } else if (Services.prefs.getBoolPref(P + "sized", false)) {
      Services.prefs.clearUserPref(SIZE);
      Services.prefs.clearUserPref(P + "sized");
    }
  };

  const apply = () => {
    try {
      const on = Services.prefs.getBoolPref(P + "enabled", false);
      setSize(on);
      const uri = on
        ? Services.io.newURI("data:text/css;charset=utf-8," + encodeURIComponent(css()))
        : null;
      const old = Services.prefs.getStringPref(P + "sheet", "");
      if (old && old !== uri?.spec) {
        const prev = Services.io.newURI(old);
        if (sss.sheetRegistered(prev, sss.USER_SHEET)) sss.unregisterSheet(prev, sss.USER_SHEET);
      }
      if (uri && !sss.sheetRegistered(uri, sss.USER_SHEET)) {
        sss.loadAndRegisterSheet(uri, sss.USER_SHEET);
      }
      Services.prefs.setStringPref(P + "sheet", uri?.spec ?? "");
    } catch (e) {
      console.error("Zen Tweaks scrollbar:", e);
    }
  };

  let timer;
  const later = () => { clearTimeout(timer); timer = setTimeout(apply, 150); };
  const observer = { observe: later };
  const names = ["enabled", "color", "custom", "opacity", "thickness"].map(n => P + n);
  names.forEach(n => Services.prefs.addObserver(n, observer));
  // Refresh the accent color after workspace or theme changes
  window.addEventListener("TabSelect", later);
  window.addEventListener("activate", later);

  window.__zenTweaksScrollbar = {
    dispose() {
      clearTimeout(timer);
      names.forEach(n => Services.prefs.removeObserver(n, observer));
      window.removeEventListener("TabSelect", later);
      window.removeEventListener("activate", later);
    },
  };
  window.addEventListener("unload", () => window.__zenTweaksScrollbar?.dispose(), { once: true });
  setTimeout(apply, 2000);
})();
