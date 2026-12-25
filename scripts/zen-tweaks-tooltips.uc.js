// ==UserScript==
// @name  Zen Tweaks - styled tooltips
// @include main
// ==/UserScript==
(() => {
  try { window.__zenTweaksTooltips?.dispose(); } catch {}

  const PREF = "zen-tweaks-tooltips-enabled";
  const TEXT = "zen-tweaks-tooltips-text"; // holds tooltiptext while hovered
  const ID = "zen-tweaks-tooltips-tooltip";

  const popupSet = document.getElementById("mainPopupSet");
  if (!popupSet) return;

  const tip = document.createXULElement("tooltip");
  tip.id = ID;
  popupSet.appendChild(tip);

  let current = null;

  const restore = () => {
    if (!current) return;
    const el = current;
    current = null;
    const text = el.getAttribute(TEXT);
    el.removeAttribute(TEXT);
    // Order matters: drop "tooltip" first, then give "tooltiptext" back
    el.removeAttribute("tooltip");
    // Keep a newer text if Zen or an extension set one meanwhile
    if (!el.hasAttribute("tooltiptext")) el.setAttribute("tooltiptext", text);
  };

  const onOver = event => {
    const el = event.target.closest?.(`[tooltiptext], [${TEXT}]`);
    if (el === current) return;
    restore();
    if (!el || !Services.prefs.getBoolPref(PREF, false)) return;
    if (el.namespaceURI !== tip.namespaceURI || el.hasAttribute("tooltip")) return;
    const text = el.getAttribute("tooltiptext");
    if (!text) return;
    el.setAttribute(TEXT, text);
    // tooltiptext wins over "tooltip", so it has to be set aside first
    el.removeAttribute("tooltiptext");
    el.setAttribute("tooltip", ID);
    current = el;
  };

  const onOut = event => {
    if (current && !current.contains(event.relatedTarget)) restore();
  };

  tip.addEventListener("popupshowing", event => {
    const el = tip.triggerNode?.closest(`[${TEXT}]`);
    if (!el) return event.preventDefault();
    tip.setAttribute("label", el.getAttribute("tooltiptext") || el.getAttribute(TEXT));
  });

  window.addEventListener("mouseover", onOver, true);
  window.addEventListener("mouseout", onOut, true);

  const dispose = () => {
    window.removeEventListener("mouseover", onOver, true);
    window.removeEventListener("mouseout", onOut, true);
    restore();
    tip.remove();
  };
  window.addEventListener("unload", dispose, { once: true });
  window.__zenTweaksTooltips = { dispose };
})();
