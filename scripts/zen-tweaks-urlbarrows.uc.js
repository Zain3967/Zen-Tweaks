// ==UserScript==
// @name  Zen Tweaks - urlbar rows
// @include main
// ==/UserScript==
// JS is needed because CSS can't tell whether the mouse or the keys moved last.
(() => {
  try { window.__zenTweaksUrlbarRows?.dispose(); } catch {}

  const MOUSE = "zen-tweaks-urlbarrows-mouse";
  const urlbar = document.getElementById("urlbar");
  if (!urlbar) return;

  const onMove = e => {
    if (e.target.closest?.(".urlbarView-row")) urlbar.setAttribute(MOUSE, "");
  };
  const onKey = e => {
    if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Tab"].includes(e.key)) {
      urlbar.removeAttribute(MOUSE);
    }
  };
  urlbar.addEventListener("mousemove", onMove);
  window.addEventListener("keydown", onKey, true);

  window.__zenTweaksUrlbarRows = {
    dispose() {
      urlbar.removeEventListener("mousemove", onMove);
      window.removeEventListener("keydown", onKey, true);
      urlbar.removeAttribute(MOUSE);
    },
  };
})();
