// ==UserScript==
// @name  Zen Tweaks - urlbar rows
// @include main
// ==/UserScript==
// JS is needed because CSS can't tell whether the mouse or the keys moved last.
(() => {
  try { window.__zenTweaksUrlbarRows?.dispose(); } catch {}

   const KEYS = "zen-tweaks-urlbarrows-keys";
  const urlbar = document.getElementById("urlbar");
  if (!urlbar) return;

  const onMove = () => urlbar.removeAttribute(KEYS);
  const onKey = e => {
    const nav = ["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Tab"];
    urlbar.toggleAttribute(KEYS, nav.includes(e.key));
  };
  urlbar.addEventListener("mousemove", onMove);
  window.addEventListener("keydown", onKey, true);

  window.__zenTweaksUrlbarRows = {
    dispose() {
      urlbar.removeEventListener("mousemove", onMove);
      window.removeEventListener("keydown", onKey, true);
      urlbar.removeAttribute(KEYS);
    },
  };
})();
