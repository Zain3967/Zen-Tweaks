// ==UserScript==
// @name  Zen Tweaks - urlbar domain
// @include main
// ==/UserScript==
// JS is needed because CSS can't shorten the text of an input.
(() => {
  try { window.__zenTweaksUrlbarDomain?.dispose(); } catch {}

  const READY = "zen-tweaks-urlbardomain-ready";
  const urlbar = document.getElementById("urlbar");
  const box = urlbar?.querySelector(".urlbar-input-box");
  if (!box) return; // native behavior stays

  const label = document.createElement("span");
  label.className = "zen-tweaks-urlbardomain-label";
  box.append(label);

  const update = () => {
    try {
      const uri = gBrowser.selectedBrowser.currentURI;
      let host = "";
      if (uri.schemeIs("http") || uri.schemeIs("https")) {
        try { host = Services.eTLD.getBaseDomain(uri); }
        catch { host = uri.displayHost; } // IP addresses, localhost
      }
      label.textContent = host;
      urlbar.toggleAttribute(READY, !!host);
    } catch {
      urlbar.removeAttribute(READY);
    }
  };

  const progress = {
    onLocationChange(browser) {
      if (browser === gBrowser.selectedBrowser) update();
    },
  };

  let started = false;
  const start = () => {
    if (started || !window.gBrowser?.tabContainer) return;
    started = true;
    gBrowser.addTabsProgressListener(progress);
    gBrowser.tabContainer.addEventListener("TabSelect", update);
    update();
  };

  window.__zenTweaksUrlbarDomain = {
    dispose() {
      if (started) {
        gBrowser.removeTabsProgressListener(progress);
        gBrowser.tabContainer.removeEventListener("TabSelect", update);
      }
      label.remove();
      urlbar.removeAttribute(READY);
    },
  };

  if (window.gBrowserInit?.delayedStartupFinished) start();
  else window.addEventListener("MozAfterPaint", start, { once: true });
})();
