// ==UserScript==
// @name           Zen Tweaks - Tab switch animations
// @include        main
// ==/UserScript==

// JavaScript, because CSS cannot wait for the new page to be painted.
(() => {
  window.__zenTweaksTabSwitch?.dispose();

  const PREFIX = "zen-tweaks-tabswitch-";
  const SPRING = "cubic-bezier(0.34, 1.38, 0.64, 1)";
  const SMOOTH = "cubic-bezier(0.22, 1, 0.36, 1)";
  const MAX_WAIT = 350;

  // [starting state, default ms, easing]. Each one ends at the normal state.
  const STYLES = {
    bounce: [{ translate: "0 0 -52.6px" }, 460, SPRING],
    rise:   [{ translate: "0 40px", opacity: 0.3 }, 280, SMOOTH],
    glide:  [{ translate: "60px 0", opacity: 0.3 }, 280, SMOOTH],
    settle: [{ scale: "1.06", opacity: 0.3 }, 300, SMOOTH],
    drop:   [{ translate: "0 -40px", opacity: 0.3 }, 280, SMOOTH],
    fade:   [{ opacity: 0 }, 200, "ease-out"],
  };
  const END = { scale: "1", translate: "0 0", opacity: 1 };

  let frame = 0;
  let retry = 0;
  let animation = null;
  let container = null;

  const stop = () => {
    cancelAnimationFrame(frame);
    animation?.cancel();
    animation = null;
    window.gBrowser?.tabpanels?.style.removeProperty("perspective");
  };

  const play = (target) => {
    const style = STYLES[Services.prefs.getStringPref(`${PREFIX}style`, "bounce")];
    if (!style) return;
    const [from, defaultTime, easing] = style;

    const typed = Services.prefs.getStringPref(`${PREFIX}time`, "").trim().match(/^(\d+)\s*(ms)?$/i);
    const time = typed ? Number(typed[1]) : 0;
    const duration = time >= 50 && time <= 3000 ? time : defaultTime;

    const to = Object.fromEntries(Object.keys(from).map((key) => [key, END[key]]));
        // Perspective is needed for depth movement, and only while it plays.
    if (from === STYLES.bounce[0]) gBrowser.tabpanels.style.perspective = "1000px";
    animation = target.animate([from, to], { duration, easing });
    animation.onfinish = () => gBrowser.tabpanels.style.removeProperty("perspective");
  };

  const onSelect = () => {
    stop();
    if (!Services.prefs.getBoolPref(`${PREFIX}enabled`, true)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const tab = gBrowser.selectedTab;
    const started = performance.now();

    // Check each frame until the new page is shown, then animate it.
    const check = () => {
      if (tab !== gBrowser.selectedTab) return;
      const browser = tab.linkedBrowser;
      const target = browser?.closest(".browserSidebarContainer");
      const switcher = gBrowser._switcher;
      const ready =
        target?.classList.contains("deck-selected") &&
        !(switcher && switcher.requestedTab === tab && switcher.visibleTab !== tab) &&
        (!browser.isRemoteBrowser || browser.hasLayers || tab.hasAttribute("pending"));

      if (!ready && performance.now() - started < MAX_WAIT) {
        frame = requestAnimationFrame(check);
        return;
      }
      if (!target || target.classList.contains("zen-glance-background")) return;
      if (gBrowser.tabpanels.getAttribute("zen-split-view") === "true") return;
      const outer = Services.prefs.getStringPref(`${PREFIX}style`, "bounce") === "bounce";
      play(outer ? target : target.querySelector(":scope > .browserContainer") || target);
    };
    frame = requestAnimationFrame(check);
  };

  const init = () => {
    if (!window.gBrowser?.tabContainer) {
      retry = setTimeout(init, 250);
      return;
    }
    container = gBrowser.tabContainer;
    container.addEventListener("TabSelect", onSelect);
  };

  const dispose = () => {
    clearTimeout(retry);
    stop();
    container?.removeEventListener("TabSelect", onSelect);
    window.removeEventListener("unload", dispose);
    delete window.__zenTweaksTabSwitch;
  };

  window.addEventListener("unload", dispose);
  window.__zenTweaksTabSwitch = { dispose };
  init();
})();
