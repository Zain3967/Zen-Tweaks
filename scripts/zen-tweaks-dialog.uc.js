// ==UserScript==
// @name  Zen Tweaks - prompt windows
// @include main
// ==/UserScript==
(() => {
  try { window.__zenTweaksDialog?.dispose(); } catch {}

  const PREF = "zen-tweaks-dialog-enabled";
  const TOPIC = "common-dialog-loaded"; // sent by Firefox when a prompt is ready

  const observer = {
    observe(win) {
      try {
        // Only separate windows; prompts inside the browser have a parent
        if (!Services.prefs.getBoolPref(PREF, false) || win.browsingContext?.parent) return;
        // Mark the default button so CSS can give it the accent color
        win.document
          .querySelector("dialog")
          ?.shadowRoot?.querySelector('[default="true"]')
          ?.part.add("zen-tweaks-dialog-default");
        // CSS can't remove the Windows title bar and its buttons
        win.windowUtils.setCustomTitlebar(true);
        win.sizeToContent();
      } catch (error) {
        console.error("Zen Tweaks dialog:", error);
      }
    },
  };

  Services.obs.addObserver(observer, TOPIC);

  let active = true;
  const dispose = () => {
    if (!active) return;
    active = false;
    Services.obs.removeObserver(observer, TOPIC);
  };
  window.addEventListener("unload", dispose, { once: true });
  window.__zenTweaksDialog = { dispose };
})();
