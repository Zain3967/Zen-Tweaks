// ==UserScript==
// @name  Zen Tweaks - reading ring and loading dots
// @include main
// ==/UserScript==
(() => {
  "use strict";
  try { window.__zenTweaksReadbar?.dispose(); } catch {}

    const ID = "zen-tweaks-readbar";
  const DOTS = `${ID}-dots`;
  const ACTIVE = `${ID}-active`;
  const panel = document.getElementById("statuspanel");
  const label = document.getElementById("statuspanel-label");
  if (!panel || !label) return;

  const chip = document.createElement("div");
  chip.id = `${ID}-chip`;
  chip.hidden = true;
  const dots = document.createElement("div");
  dots.id = `${ID}-dots`;
  for (let i = 0; i < 3; i++) dots.append(document.createElement("span"));
  chip.append(dots);
  panel.append(chip);

  let forced = false; // we removed the panel's "hidden"

  // Take the pill's look from Zen (and any theme mod) instead of guessing variables.
  const copyLook = () => {
    const had = panel.hasAttribute(ACTIVE);
    panel.removeAttribute(ACTIVE);
    const cs = getComputedStyle(label);
    for (const prop of ["color", "background-color", "background-image", "border-top",
      "border-right", "border-bottom", "border-left", "border-radius", "box-shadow",
      "backdrop-filter", "margin"]) {
      const value = cs.getPropertyValue(prop);
      if (prop === "background-color" && value === "rgba(0, 0, 0, 0)") continue;
      chip.style.setProperty(prop, value);
    }
    if (had) panel.setAttribute(ACTIVE, "");
  };

  // Zen's loading text ends in an ellipsis, which would double our dots.
  const trim = () => {
    if (!panel.hasAttribute(ACTIVE)) return;
    const text = label.getAttribute("value") || "";
    const short = text.replace(/\s*(…|\.\.\.)\s*$/, "");
    if (short !== text) label.setAttribute("value", short);
  };

  const update = () => {
    const active = Services.prefs.getBoolPref(DOTS, false) &&
      gBrowser.selectedTab.hasAttribute("busy") && !document.fullscreenElement;
    if (active) {
      if (chip.hidden) copyLook();
      chip.hidden = false;
      panel.setAttribute(ACTIVE, "");
      if (panel.hidden) {
        forced = true;
        panel.hidden = false;
      }
      trim();
    } else {
      chip.hidden = true;
      panel.removeAttribute(ACTIVE);
      if (forced && panel.hasAttribute("inactive")) panel.hidden = true;
      forced = false;
    }
  };

  // Zen hides the panel again after hovering a link, so put it back.
  const panelWatch = new MutationObserver(() => {
    if (panel.hasAttribute(ACTIVE) && panel.hidden) {
      forced = true;
      panel.hidden = false;
    }
  });
  panelWatch.observe(panel, { attributes: true, attributeFilter: ["hidden"] });
  const textWatch = new MutationObserver(trim);
  textWatch.observe(label, { attributes: true, attributeFilter: ["value"] });

  const onSelect = () => {
    update();
    if (!chip.hidden) copyLook();
  };
  const onAttr = event => {
    if (event.target === gBrowser.selectedTab) update();
  };
  window.addEventListener("TabSelect", onSelect);
  window.addEventListener("TabAttrModified", onAttr);
  window.addEventListener("fullscreenchange", update);
  Services.prefs.addObserver(DOTS, update);
  update();

  const dispose = () => {
    panelWatch.disconnect();
    textWatch.disconnect();
    window.removeEventListener("TabSelect", onSelect);
    window.removeEventListener("TabAttrModified", onAttr);
    window.removeEventListener("fullscreenchange", update);
    window.removeEventListener("unload", dispose);
    Services.prefs.removeObserver(DOTS, update);
    chip.remove();
    panel.removeAttribute(ACTIVE);
    if (forced && panel.hasAttribute("inactive")) panel.hidden = true;
  };
  window.addEventListener("unload", dispose, { once: true });
  window.__zenTweaksReadbar = { dispose };
})();
