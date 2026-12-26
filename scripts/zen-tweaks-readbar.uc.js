// ==UserScript==
// @name  Zen Tweaks - reading ring and loading dots
// @include main
// ==/UserScript==
(() => {
  "use strict";
  try { window.__zenTweaksReadbar?.dispose(); } catch {}

  const ID = "zen-tweaks-readbar";
  const RING = `${ID}-enabled`;
  const DOTS = `${ID}-dots`;
  const ACTIVE = `${ID}-active`;
  const panel = document.getElementById("statuspanel");
  const label = document.getElementById("statuspanel-label");
  if (!panel || !label) return;

  // ----- Pill segment -----
  const chip = document.createElement("div");
  chip.id = `${ID}-chip`;
  chip.hidden = true;

  const SVG = "http://www.w3.org/2000/svg";
  const ring = document.createElementNS(SVG, "svg");
  ring.id = `${ID}-ring`;
  ring.setAttribute("viewBox", "0 0 20 20");
  for (const part of ["track", "fill"]) {
    const circle = document.createElementNS(SVG, "circle");
    circle.setAttribute("class", `${ID}-${part}`);
    for (const [k, v] of [["cx", 10], ["cy", 10], ["r", 7.5], ["pathLength", 100]]) {
      circle.setAttribute(k, v);
    }
    ring.append(circle);
  }

  const dots = document.createElement("div");
  dots.id = `${ID}-dots`;
  for (let i = 0; i < 3; i++) dots.append(document.createElement("span"));
  chip.append(ring, dots);
  panel.prepend(chip);

  // ----- State -----
  const progress = new WeakMap(); // browser -> 0..1
  let forced = false; // we removed the panel's "hidden"

  // Take the pill's look from Zen (and any theme mod) instead of guessing variables.
  const copyLook = () => {
    const had = panel.hasAttribute(ACTIVE);
    panel.removeAttribute(ACTIVE);
    const cs = getComputedStyle(label);
    for (const prop of ["color", "background-color", "background-image", "border-top",
      "border-bottom", "border-left", "border-radius", "box-shadow", "backdrop-filter", "margin"]) {
      const value = cs.getPropertyValue(prop);
      if (prop === "background-color" && value === "rgba(0, 0, 0, 0)") continue;
      chip.style.setProperty(prop, value);
    }
    if (had) panel.setAttribute(ACTIVE, "");
  };

  const update = () => {
    const p = progress.get(gBrowser.selectedBrowser) ?? 0;
    const loading = Services.prefs.getBoolPref(DOTS, false) &&
      gBrowser.selectedTab.hasAttribute("busy");
    const reading = !loading && Services.prefs.getBoolPref(RING, false) && p > 0.005;
    const active = (loading || reading) && !document.fullscreenElement;

    ring.style.display = reading ? "" : "none";
    dots.style.display = loading ? "" : "none";
    ring.style.setProperty(`--${ID}-progress`, String(Math.min(p, 1) * 100));

    if (active) {
      if (chip.hidden) copyLook();
      chip.hidden = false;
      panel.setAttribute(ACTIVE, "");
      if (panel.hidden) {
        forced = true;
        panel.hidden = false;
      }
    } else {
      chip.hidden = true;
      panel.removeAttribute(ACTIVE);
      if (forced && panel.hasAttribute("inactive")) panel.hidden = true;
      forced = false;
    }
  };

  // Zen hides the panel again after hovering a link, so put it back.
  const watcher = new MutationObserver(() => {
    if (panel.hasAttribute(ACTIVE) && panel.hidden) {
      forced = true;
      panel.hidden = false;
    }
  });
  watcher.observe(panel, { attributes: true, attributeFilter: ["hidden"] });

  // ----- Page side: sends the scroll position -----
  const token = `${ID}-${Date.now()}`;
  const source = `(() => {
    const send = () => {
      if (!content) return;
      const max = content.scrollMaxY;
      sendAsyncMessage("${token}:scroll", max > 0 ? content.scrollY / max : 0);
    };
    const events = ["scroll", "pageshow", "resize"];
    events.forEach(e => addEventListener(e, send, true));
    addMessageListener("${token}:ask", send);
    addMessageListener("${token}:stop", () =>
      events.forEach(e => removeEventListener(e, send, true)));
    send();
  })();`;
  const url = "data:," + encodeURIComponent(source);

  const mm = window.messageManager;
  const onScroll = message => {
    progress.set(message.target, message.data);
    if (message.target === gBrowser.selectedBrowser) update();
  };
  mm.addMessageListener(`${token}:scroll`, onScroll);
  mm.loadFrameScript(url, true);

  // ----- Tab events -----
  const onSelect = () => {
    update();
    if (!chip.hidden) copyLook();
    gBrowser.selectedBrowser.messageManager?.sendAsyncMessage(`${token}:ask`);
  };
  const onAttr = event => {
    if (event.target === gBrowser.selectedTab) update();
  };
  window.addEventListener("TabSelect", onSelect);
  window.addEventListener("TabAttrModified", onAttr);
  window.addEventListener("fullscreenchange", update);
  Services.prefs.addObserver(RING, update);
  Services.prefs.addObserver(DOTS, update);
  update();

  const dispose = () => {
    watcher.disconnect();
    mm.removeDelayedFrameScript(url);
    mm.broadcastAsyncMessage(`${token}:stop`);
    mm.removeMessageListener(`${token}:scroll`, onScroll);
    window.removeEventListener("TabSelect", onSelect);
    window.removeEventListener("TabAttrModified", onAttr);
    window.removeEventListener("fullscreenchange", update);
    window.removeEventListener("unload", dispose);
    Services.prefs.removeObserver(RING, update);
    Services.prefs.removeObserver(DOTS, update);
    chip.remove();
    panel.removeAttribute(ACTIVE);
    if (forced && panel.hasAttribute("inactive")) panel.hidden = true;
  };
  window.addEventListener("unload", dispose, { once: true });
  window.__zenTweaksReadbar = { dispose };
})();
