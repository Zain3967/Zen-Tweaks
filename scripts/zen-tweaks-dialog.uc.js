// ==UserScript==
// @name  Zen Tweaks - prompt windows
// @include main
// ==/UserScript==
(() => {
  try { window.__zenTweaksDialog?.dispose(); } catch {}

  const PREF = "zen-tweaks-dialog-enabled";
  const TOPIC = "common-dialog-loaded"; // sent by Firefox when a prompt is ready

  // Added inside the dialog's shadow tree, where the mod's CSS doesn't reach
  const BUTTON_CSS = `
    button {
      appearance: none !important;
      border: none !important;
      border-radius: 12px !important;
      min-width: 120px !important;
      min-height: 36px !important;
      margin-inline-start: 8px !important;
      padding: 8px 1.2em !important;
      font-size: 14px !important;
      background: color-mix(in srgb, currentColor 8%, transparent) !important;
      color: var(--arrowpanel-color, CanvasText) !important;
      -moz-window-dragging: no-drag;
      transition: background-color 0.2s, filter 0.2s, scale 0.2s;
    }
    button:hover { background: color-mix(in srgb, currentColor 14%, transparent) !important; }
    button[default="true"] {
      background: var(--zen-primary-color, SelectedItem) !important;
      color: var(--ctp-crust, Canvas) !important;
    }
    button[default="true"]:hover { filter: brightness(1.1); }
    button:hover:active { scale: 0.98; }
    button:disabled { opacity: 0.4; }
  `;
  
  const observer = {
    observe(win) {
      try {
        // Only separate windows; prompts inside the browser have a parent
        if (!Services.prefs.getBoolPref(PREF, false) || win.browsingContext?.parent) return;
          const root = win.document.querySelector("dialog")?.shadowRoot;
        if (root && !root.zenTweaksStyled) {
          const sheet = new win.CSSStyleSheet();
          sheet.replaceSync(BUTTON_CSS);
          root.adoptedStyleSheets.push(sheet);
          root.zenTweaksStyled = true; // one copy, even with several browser windows
        }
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
