// ==UserScript==
// @name        Zen Tweaks - Clear downloads
// @description Adds a "clear downloads" button to the Library's Downloads filter panel
// @include     main
// ==/UserScript==
(() => {
  "use strict";
  const GROUP_ID = "zen-tweaks-cleardownloads-group";
  const BTN_ID = "zen-tweaks-cleardownloads-button";
  const PREF_MODE = "zen-tweaks-cleardownloads-mode";
  const ARMED = "zen-tweaks-cleardownloads-armed";
  const BUSY = "zen-tweaks-cleardownloads-busy";

  // Gets the same Download objects the Library shows, using its own addView pattern.
  const collect = () =>
    new Promise(resolve => {
      const data = window.DownloadsCommon.getData(window, true);
      const list = [];
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        try { data.removeView(view); } catch (e) {}
        resolve(list);
      };
      const view = {
        onDownloadBatchStarting() {},
        onDownloadBatchEnded() { setTimeout(finish, 0); },
        onDownloadAdded(d) { list.push(d); },
        onDownloadChanged() {},
        onDownloadRemoved() {},
      };
      data.addView(view);
      setTimeout(finish, 3000);
    });

  // Never touches active or resumable (partial/blocked) downloads.
  const clearable = async mode => {
    const all = await collect();
    await Promise.allSettled(all.map(d => d.refresh()));
    return all.filter(d =>
      d.stopped && !d.hasPartialData && !d.hasBlockedData &&
      (mode === "missing" ? d.target.exists === false : true)
    );
  };

  const idleLabel = () =>
    Services.prefs.getStringPref(PREF_MODE, "finished") === "missing"
      ? "Clear missing files"
      : "Clear all downloads";

  const inject = () => {
    const inner = document.querySelector(
      "zen-library-downloads-section .zen-library-filter-panel-inner"
    );
    if (!inner || inner.querySelector("#" + GROUP_ID)) return;

    // Reuse Zen's own classes so spacing and pill styling match.
    const strip = el =>
      el ? [...el.classList].filter(c => !/active|selected|checked|pressed/i.test(c)).join(" ") : "";
    const refGroup = inner.querySelector(".zen-library-filter-group");
    const refOptions = inner.querySelector(".zen-library-filter-options");

    const group = document.createElement("div");
    group.id = GROUP_ID;
    group.className = strip(refGroup);
    const options = document.createElement("div");
    options.className = strip(refOptions);
    const btn = document.createElement("button");
    btn.id = BTN_ID;
    btn.type = "button";
    btn.className = strip(refOptions?.firstElementChild);
    btn.textContent = idleLabel();
    options.appendChild(btn);
    group.appendChild(options);
    inner.appendChild(group);

    let timer = null;
    const reset = () => {
      clearTimeout(timer);
      btn.removeAttribute(ARMED);
      btn.removeAttribute(BUSY);
      btn.textContent = idleLabel();
    };
    const flash = text => {
      btn.textContent = text;
      clearTimeout(timer);
      timer = setTimeout(reset, 2500);
    };

    btn.addEventListener("click", async () => {
      if (btn.hasAttribute(BUSY)) return;
      const mode = Services.prefs.getStringPref(PREF_MODE, "finished");
      try {
        btn.setAttribute(BUSY, "");
        const items = await clearable(mode);
        btn.removeAttribute(BUSY);
        if (!items.length) return flash("Nothing to clear");
        if (!btn.hasAttribute(ARMED)) {
          btn.setAttribute(ARMED, "");
          btn.textContent = `Click again to remove ${items.length}`;
          clearTimeout(timer);
          timer = setTimeout(reset, 4000);
          return;
        }
        btn.setAttribute(BUSY, "");
        btn.textContent = "Removing…";
        for (const d of items) {
          try { await window.DownloadsCommon.deleteDownload(d); } catch (e) { console.error(e); }
        }
        btn.removeAttribute(ARMED);
        flash(`Removed ${items.length}`);
      } catch (e) {
        console.error("zen-tweaks-cleardownloads:", e);
        reset();
      }
    });
  };

  // The Library renders lazily, so re-check whenever the DOM changes (throttled).
  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      try { inject(); } catch (e) { console.error(e); }
    });
  }).observe(document.documentElement, { childList: true, subtree: true });
  inject();
})();
