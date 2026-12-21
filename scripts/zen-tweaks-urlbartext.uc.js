// ==UserScript==
// @name  Zen Tweaks - urlbar text
// @include main
// ==/UserScript==
// JS is needed because CSS can't change placeholder text.
(() => {
  try { window.__zenTweaksUrlbarText?.dispose(); } catch {}

  const PREF = "zen-tweaks-urlbartext-";
  const TEXTS = {
    minimal: "Search",
    friendly: "Where to?",
    curious: "What are you looking for?",
    playful: "Down which rabbit hole today?",
    blank: " ",
  };
  const urlbar = document.getElementById("urlbar");
  const input = document.getElementById("urlbar-input");
  if (!input) return;

  let zen = null;  // Zen's own text, for restoring
  let ours = null;

  const wanted = () => {
    if (urlbar.hasAttribute("searchmode")) return null;
    const mode = Services.prefs.getStringPref(PREF + "mode", "native");
    if (mode === "custom") {
      return Services.prefs.getStringPref(PREF + "custom", "").trim() || null;
    }
    return TEXTS[mode] ?? null;
  };

  const apply = () => {
    const current = input.getAttribute("placeholder");
    if (current !== ours) zen = current;
    ours = wanted();
    const next = ours ?? zen;
    if (next !== null && next !== current) input.setAttribute("placeholder", next);
  };

  // Zen resets the placeholder now and then, so reapply when it does
  const observer = new MutationObserver(apply);
  observer.observe(input, { attributeFilter: ["placeholder"] });
  observer.observe(urlbar, { attributeFilter: ["searchmode"] });
  const NAMES = [PREF + "mode", PREF + "custom"];
  NAMES.forEach(n => Services.prefs.addObserver(n, apply));
  apply();

  const dispose = () => {
    observer.disconnect();
    NAMES.forEach(n => Services.prefs.removeObserver(n, apply));
    if (ours !== null && zen !== null) input.setAttribute("placeholder", zen);
  };
  window.addEventListener("unload", dispose, { once: true });
  window.__zenTweaksUrlbarText = { dispose };
})();
