// ==UserScript==
// @name        Zen Tweaks: Ctrl+Tab switcher
// @description Tweak 2 of Zen Tweaks. Tab switcher shown while Ctrl is held, in a list style or a cards style.
// @include     main
// ==/UserScript==

(() => {
  "use strict";

  // ---------------------------------------------------------------------------
  // Names. Everything is prefixed zen-tweaks-ctrltab (see README naming rule).
  // ---------------------------------------------------------------------------
  const KEY = "gZenTweaksCtrlTab";
  const ID = "zen-tweaks-ctrltab";
 const PREF_ENABLED = `${ID}-enabled`; // boolean (checkbox)
  const PREF_STYLE = `${ID}-style`; // "list" | "cards"
  const PREF_SORT = `${ID}-sort`; // "recent" | "order"
  const VAR_DURATION = `--${ID}-duration`;
  const VAR_EASING = `--${ID}-easing`;
  const LOG = `[${ID}]`;

  // Behaviour constants (not user settings).
  const SHOW_DELAY_MS = 130; // quick Ctrl+Tab taps switch without flashing the panel
  const MIN_CAPTURE_WIDTH = 320; // px, smallest thumbnail capture
  const MAX_CAPTURE_WIDTH = 1600; // px, largest thumbnail capture
  const CAPTURE_QUALITY = 0.92;
  const PRELOAD_RADIUS = 6; // capture thumbnails this many tabs around the selection
  const WHEEL_THROTTLE_MS = 70;
  const MAX_STAGGER_STEPS = 14; // entrance stagger stops growing after this many items

  const C = name => `${ID}-${name}`;

  const el = (tag, name) => {
    const node = document.createElement(tag);
    if (name) {
      node.className = C(name);
    }
    return node;
  };

  const getStr = (pref, fallback) => {
    try {
      return Services.prefs.getStringPref(pref, fallback);
    } catch (e) {
      return fallback;
    }
  };

  const cssVar = name =>
    getComputedStyle(document.documentElement).getPropertyValue(name).trim();

  const cssMs = (name, fallback = 0) => {
    const value = cssVar(name);
    const number = parseFloat(value);
    if (!Number.isFinite(number)) {
      return fallback;
    }
    if (value.endsWith("ms")) {
      return number;
    }
    if (value.endsWith("s")) {
      return number * 1000;
    }
    return fallback;
  };

  const stop = event => {
    event.preventDefault();
    event.stopImmediatePropagation();
  };

  // Re-running the script (mod update) replaces the old instance.
  if (window[KEY] && typeof window[KEY].destroy === "function") {
    try {
      window[KEY].destroy();
    } catch (e) {
      console.error(LOG, e);
    }
  }

  class ZenTweaksCtrlTab {
    #win;
    #root = null;
    #viewport = null;
    #track = null;
    #highlight = null;
    #preview = null;

    #open = false; // Ctrl+Tab session is active
    #shown = false; // panel is visible
    #layout = "list";
    #tabs = [];
    #items = [];
    #index = 0;

    #thumbs = new Map(); // tab -> blob URL
    #thumbWidths = new Map(); // tab -> capture width in px
    #needWidth = 0; // capture width wanted for the current layout
    #tried = new Set();
    #needsFresh = new Set();
    #pumping = false;
    #gen = 0;

    #showTimer = 0;
    #hideTimer = 0;
    #lastWheel = 0;

    constructor(win) {
      this.#win = win;
    }

    // -------------------------------------------------------------------------
    // Lifecycle
    // -------------------------------------------------------------------------
    init() {
      const root = document.createElement("div");
      root.id = ID;
      root.setAttribute("popover", "manual");
      root.setAttribute("role", "dialog");
      root.setAttribute("aria-label", "Tab switcher");
      document.documentElement.append(root);
      this.#root = root;

      // Listeners last, so a failure above leaves native Ctrl+Tab untouched.
      this.#win.addEventListener("keydown", this.#onKeyDown, true);
      this.#win.addEventListener("keyup", this.#onKeyUp, true);
      this.#win.addEventListener("blur", this.#onBlur);
      this.#win.addEventListener("TabClose", this.#onTabClose);
      this.#win.addEventListener("unload", this.#onUnload, { once: true });
    }

    destroy() {
      clearTimeout(this.#showTimer);
      clearTimeout(this.#hideTimer);
      this.#open = false;
      this.#shown = false;
      this.#win.removeEventListener("keydown", this.#onKeyDown, true);
      this.#win.removeEventListener("keyup", this.#onKeyUp, true);
      this.#win.removeEventListener("blur", this.#onBlur);
      this.#win.removeEventListener("TabClose", this.#onTabClose);
      this.#win.removeEventListener("unload", this.#onUnload);
      for (const url of this.#thumbs.values()) {
        URL.revokeObjectURL(url);
      }
      this.#thumbs.clear();
      this.#thumbWidths.clear();
      try {
        if (this.#root?.matches(":popover-open")) {
          this.#root.hidePopover();
        }
      } catch (e) {}
      this.#root?.remove();
      if (this.#win[KEY] === this) {
        delete this.#win[KEY];
      }
    }

    #onUnload = () => this.destroy();

    // -------------------------------------------------------------------------
    // Keyboard
    // -------------------------------------------------------------------------
    #onKeyDown = event => {
      try {
        if (this.#open) {
          // Ctrl was released without us seeing the keyup: finish the session.
          if (!event.ctrlKey) {
            this.#close(true);
            return;
          }
          switch (event.key) {
            case "Escape":
              stop(event);
              this.#close(false);
              return;
            case "Enter":
              stop(event);
              this.#close(true);
              return;
            case "Tab":
              stop(event);
              this.#goTo(this.#index + (event.shiftKey ? -1 : 1));
              return;
            case "Home":
              stop(event);
              this.#goTo(0);
              return;
            case "End":
              stop(event);
              this.#goTo(-1);
              return;
          }
          const [next, prev] =
            this.#layout === "cards"
              ? ["ArrowRight", "ArrowLeft"]
              : ["ArrowDown", "ArrowUp"];
          if (event.key === next) {
            stop(event);
            this.#goTo(this.#index + 1);
          } else if (event.key === prev) {
            stop(event);
            this.#goTo(this.#index - 1);
          }
          return;
        }

        if (
          event.ctrlKey &&
          !event.altKey &&
          !event.metaKey &&
          event.key === "Tab"
        ) {
if (!Services.prefs.getBoolPref(PREF_ENABLED, false)) {
            return; // native behaviour
          }
          stop(event);
          this.#openSession(event.shiftKey);
        }
      } catch (e) {
        console.error(LOG, e);
      }
    };

    #onKeyUp = event => {
      if (this.#open && event.key === "Control") {
        this.#close(true);
      }
    };

    #onBlur = () => {
      if (this.#open) {
        this.#close(false);
      }
    };

    #onTabClose = event => {
      const tab = event.target;
      const url = this.#thumbs.get(tab);
      if (url) {
        URL.revokeObjectURL(url);
        this.#thumbs.delete(tab);
      }
      this.#thumbWidths.delete(tab);
      if (!this.#open) {
        return;
      }
      const i = this.#tabs.indexOf(tab);
      if (i < 0) {
        return;
      }
      this.#tabs.splice(i, 1);
      if (this.#tabs.length < 2) {
        this.#close(false);
        return;
      }
      if (i < this.#index) {
        this.#index--;
      } else if (this.#index >= this.#tabs.length) {
        this.#index = this.#tabs.length - 1;
      }
      this.#render();
      if (this.#shown) {
        this.#placeInstantly();
      }
    };

    // -------------------------------------------------------------------------
    // Session: open / show / hide / close
    // -------------------------------------------------------------------------
    // Only tabs that are loaded: unopened essentials and asleep tabs carry the
    // "pending" attribute and are left out.
    #collectTabs() {
      const source = gBrowser.visibleTabs ?? Array.from(gBrowser.tabs);
      const tabs = source.filter(
        tab => !tab.closing && !tab.hasAttribute("pending")
      );
      if (getStr(PREF_SORT, "recent") === "recent") {
        tabs.sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0));
      }
      return tabs;
    }

    #openSession(backwards) {
      const tabs = this.#collectTabs();
      if (tabs.length < 2) {
        return;
      }
      const current = Math.max(0, tabs.indexOf(gBrowser.selectedTab));
      this.#tabs = tabs;
      this.#layout = getStr(PREF_STYLE, "list") === "cards" ? "cards" : "list";
      this.#index =
        (current + (backwards ? -1 : 1) + tabs.length) % tabs.length;
      this.#open = true;
      this.#gen++;
      this.#tried = new Set();
      this.#needsFresh = new Set([gBrowser.selectedTab]);
      this.#needWidth = 0;
      clearTimeout(this.#hideTimer);
      this.#render();
      this.#showTimer = setTimeout(() => this.#show(), SHOW_DELAY_MS);
    }

    #show() {
      if (!this.#open || this.#shown) {
        return;
      }
      clearTimeout(this.#showTimer);
      clearTimeout(this.#hideTimer);
      this.#shown = true;
      const root = this.#root;
      try {
        if (!root.matches(":popover-open")) {
          root.showPopover();
        }
      } catch (e) {
        // Fail safe: if the panel can't be shown, still switch tabs.
        console.error(LOG, "showPopover failed", e);
        this.#shown = false;
        this.#close(true);
        return;
      }
      this.#placeInstantly();
      this.#needWidth = this.#computeCaptureWidth();
      void root.offsetWidth; // commit the start state so the transition runs
      root.classList.add(C("open"));
      this.#pump(this.#gen);
    }

    #hide() {
      if (!this.#shown) {
        return;
      }
      this.#shown = false;
      this.#root.classList.remove(C("open"));
      clearTimeout(this.#hideTimer);
      const ms = cssMs(VAR_DURATION, 0);
      this.#hideTimer = setTimeout(() => this.#finishHide(), ms + 40);
    }

    #finishHide() {
      try {
        if (this.#root.matches(":popover-open")) {
          this.#root.hidePopover();
        }
      } catch (e) {}
      if (!this.#open) {
        this.#reset();
      }
    }

    #close(commit) {
      if (!this.#open) {
        return;
      }
      clearTimeout(this.#showTimer);
      const tab = this.#tabs[this.#index];
      this.#open = false;
      this.#gen++;
      if (this.#shown) {
        this.#hide();
      } else {
        this.#reset();
      }
      if (commit && tab && !tab.closing && tab !== gBrowser.selectedTab) {
        gBrowser.selectedTab = tab;
      }
    }

    #reset() {
      this.#root.replaceChildren();
      this.#items = [];
      this.#tabs = [];
      this.#preview = null;
      this.#highlight = null;
      this.#viewport = null;
      this.#track = null;
      this.#index = 0;
    }

    // -------------------------------------------------------------------------
    // Rendering
    // -------------------------------------------------------------------------
    #iconFor(tab) {
      try {
        return gBrowser.getIcon(tab) || "";
      } catch (e) {
        return "";
      }
    }

    #hostFor(tab) {
      try {
        const uri = tab.linkedBrowser?.currentURI;
        if (uri?.scheme === "moz-extension") {
          try {
            return WebExtensionPolicy.getByURI(uri)?.name || "Extension";
          } catch (e) {
            return "Extension";
          }
        }
        return uri?.asciiHost || uri?.spec || "";
      } catch (e) {
        return "";
      }
    }

    #urlFor(tab) {
      try {
        const uri = tab.linkedBrowser?.currentURI;
        if (uri?.scheme === "moz-extension") {
          return this.#hostFor(tab);
        }
        return uri?.spec || "";
      } catch (e) {
        return "";
      }
    }

    #render() {
      const root = this.#root;
      root.setAttribute(`${ID}-layout`, this.#layout);
      root.replaceChildren();

      const scrim = el("div", "scrim");
      scrim.addEventListener("click", () => this.#close(false));

      const surface = el("div", "surface");
      surface.addEventListener(
        "wheel",
        event => {
          event.preventDefault();
          const now = performance.now();
          if (now - this.#lastWheel < WHEEL_THROTTLE_MS) {
            return;
          }
          const delta =
            Math.abs(event.deltaY) >= Math.abs(event.deltaX)
              ? event.deltaY
              : event.deltaX;
          if (!delta) {
            return;
          }
          this.#lastWheel = now;
          this.#goTo(this.#index + (delta > 0 ? 1 : -1));
        },
        { passive: false }
      );

      const viewport = el("div", "viewport");
      const track = el("div", "track");
      track.setAttribute("role", "listbox");
      const highlight = el("div", "highlight");
      track.append(highlight);

      this.#items = this.#tabs.map((tab, i) => this.#buildItem(tab, i));
      track.append(...this.#items);
      viewport.append(track);
      surface.append(viewport);

      this.#viewport = viewport;
      this.#track = track;
      this.#highlight = highlight;
      this.#preview = null;

      if (this.#layout === "list") {
        surface.append(this.#buildPreview());
        this.#syncPreview(false);
      }

      root.append(scrim, surface);
    }

    // List items: icon + title row. Card items: thumbnail with an icon badge,
    // and a caption (title + host) that only the selected card shows.
    #buildItem(tab, i) {
      const cards = this.#layout === "cards";
      const item = el("div", "item");
      item.setAttribute("role", "option");
      item.setAttribute("aria-selected", i === this.#index ? "true" : "false");
      item.style.setProperty(`--${ID}-i`, String(Math.min(i, MAX_STAGGER_STEPS)));
      if (i === this.#index) {
        item.classList.add(C("selected"));
      }

      const iconSrc = this.#iconFor(tab);
      const info = el("div", "info");
      const text = el("div", "text");
      const title = el("div", "title");
      title.textContent = tab.label || "New Tab";
      text.append(title);

      if (cards) {
        const media = el("div", "media");
        const thumb = el("div", "thumb");
        const thumbImg = el("img", "thumb-img");
        thumbImg.alt = "";
        const thumbIcon = el("img", "thumb-icon");
        thumbIcon.alt = "";
        if (iconSrc) {
          thumbIcon.src = iconSrc;
        }
        thumb.append(thumbImg, thumbIcon);

        const badge = el("div", "badge");
        const badgeImg = el("img", "badge-img");
        badgeImg.alt = "";
        if (iconSrc) {
          badgeImg.src = iconSrc;
        }
        badge.append(badgeImg);
        media.append(thumb, badge);

        const sub = el("div", "sub");
        sub.textContent = this.#hostFor(tab);
        text.append(sub);
        info.append(text);
        item.append(media, info);

        const url = this.#thumbs.get(tab);
        if (url) {
          thumbImg.src = url;
          item.classList.add(C("has-thumb"));
        }
      } else {
        const icon = el("img", "icon");
        icon.alt = "";
        if (iconSrc) {
          icon.src = iconSrc;
        }
        info.append(icon, text);
        item.append(info);
      }

      item.addEventListener("click", () => {
        this.#index = i;
        this.#close(true);
      });
      // mousemove, not mouseenter: scrolling under a still pointer must not select.
      item.addEventListener("mousemove", () => {
        if (this.#open && this.#index !== i) {
          this.#select(i, { scroll: false });
        }
      });
      return item;
    }

    #buildPreview() {
      const wrap = el("div", "preview");
      const frame = el("div", "preview-frame");
      const img = el("img", "preview-img");
      img.alt = "";
      const icon = el("img", "preview-icon");
      icon.alt = "";
      frame.append(img, icon);
      const meta = el("div", "preview-meta");
      const title = el("div", "preview-title");
      const url = el("div", "preview-url");
      meta.append(title, url);
      wrap.append(frame, meta);
      this.#preview = { frame, img, icon, meta, title, url };
      return wrap;
    }

    #syncPreview(animate) {
      const p = this.#preview;
      const tab = this.#tabs[this.#index];
      if (!p || !tab) {
        return;
      }
      const thumb = this.#thumbs.get(tab);
      if (thumb) {
        p.img.src = thumb;
        p.frame.classList.add(C("has-thumb"));
      } else {
        p.img.removeAttribute("src");
        p.frame.classList.remove(C("has-thumb"));
      }
      const icon = this.#iconFor(tab);
      if (icon) {
        p.icon.src = icon;
      } else {
        p.icon.removeAttribute("src");
      }
      p.title.textContent = tab.label || "New Tab";
      p.url.textContent = this.#urlFor(tab);

      const ms = cssMs(VAR_DURATION, 0);
      if (animate && ms > 0) {
        const easing = cssVar(VAR_EASING) || "ease-out";
        p.frame.animate(
          [
            { opacity: 0, transform: "translateY(8px) scale(0.985)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: ms, easing }
        );
        p.meta.animate(
          [
            { opacity: 0, transform: "translateY(6px)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: ms, easing, delay: ms * 0.15, fill: "backwards" }
        );
      }
    }

    #applyThumb(i) {
      const tab = this.#tabs[i];
      const item = this.#items[i];
      const url = this.#thumbs.get(tab);
      if (!item || !url) {
        return;
      }
      const img = item.querySelector(`.${C("thumb-img")}`);
      if (img) {
        img.src = url;
      }
      item.classList.add(C("has-thumb"));
    }

    // -------------------------------------------------------------------------
    // Selection, highlight, scrolling
    // -------------------------------------------------------------------------
    #goTo(i) {
      if (!this.#open) {
        return;
      }
      this.#select(i);
      if (!this.#shown) {
        this.#show(); // navigating makes the panel appear straight away
      }
    }

    #select(i, { scroll = true } = {}) {
      const n = this.#tabs.length;
      if (!n) {
        return;
      }
      const next = ((i % n) + n) % n;
      const prev = this.#index;
      this.#index = next;

      const prevItem = this.#items[prev];
      const nextItem = this.#items[next];
      prevItem?.classList.remove(C("selected"));
      prevItem?.setAttribute("aria-selected", "false");
      nextItem?.classList.add(C("selected"));
      nextItem?.setAttribute("aria-selected", "true");

      if (!this.#shown) {
        return;
      }
      this.#moveHighlight(false);
      if (scroll) {
        this.#scrollToSelected(false);
      }
      if (prev !== next) {
        this.#syncPreview(true);
      }
      this.#pump(this.#gen);
    }

    #placeInstantly() {
      this.#moveHighlight(true);
      this.#scrollToSelected(true);
      this.#syncPreview(false);
    }

    // Only transform is animated; item sizes are uniform so width/height are set once.
    #moveHighlight(instant) {
      const item = this.#items[this.#index];
      const hl = this.#highlight;
      if (!item || !hl) {
        return;
      }
      if (instant) {
        hl.classList.add(C("no-anim"));
      }
      hl.style.width = `${item.offsetWidth}px`;
      hl.style.height = `${item.offsetHeight}px`;
      hl.style.transform = `translate(${item.offsetLeft}px, ${item.offsetTop}px)`;
      if (instant) {
        void hl.offsetWidth;
        hl.classList.remove(C("no-anim"));
      }
    }

    #scrollToSelected(instant) {
      const item = this.#items[this.#index];
      const vp = this.#viewport;
      if (!item || !vp || !this.#track) {
        return;
      }
      const smooth = !instant && cssMs(VAR_DURATION, 0) > 0;
      const options = { behavior: smooth ? "smooth" : "auto" };
      if (this.#layout === "cards") {
        options.left =
          this.#track.offsetLeft + item.offsetLeft - (vp.clientWidth - item.offsetWidth) / 2;
      } else {
        options.top =
          this.#track.offsetTop + item.offsetTop - (vp.clientHeight - item.offsetHeight) / 2;
      }
      vp.scrollTo(options);
    }

    // -------------------------------------------------------------------------
    // Thumbnails (captured lazily, nearest to the selection first)
    // -------------------------------------------------------------------------
    get #pageThumbs() {
      try {
        return (
          window.PageThumbs ??
          ChromeUtils.importESModule("resource://gre/modules/PageThumbs.sys.mjs")
            .PageThumbs
        );
      } catch (e) {
        return null;
      }
    }

    #aspectRatio() {
      const rect = gBrowser.selectedBrowser?.getBoundingClientRect();
      return rect && rect.height ? rect.width / rect.height : 16 / 10;
    }

    // Capture at the size the thumbnail is actually drawn (times the display
    // scale), enough to cover its frame, so nothing is upscaled and blurry.
    #computeCaptureWidth() {
      const dpr = this.#win.devicePixelRatio || 1;
      const target =
        this.#layout === "list"
          ? this.#preview?.frame
          : this.#items[0]?.querySelector(`.${C("thumb")}`);
      const cssW = target?.offsetWidth || 0;
      const cssH = target?.offsetHeight || 0;
      const wanted = Math.max(cssW * dpr, cssH * dpr * this.#aspectRatio());
      return Math.min(
        Math.max(Math.round(wanted), MIN_CAPTURE_WIDTH),
        MAX_CAPTURE_WIDTH
      );
    }

    #nextToCapture() {
      const n = this.#tabs.length;
      const radius = Math.min(PRELOAD_RADIUS, n);
      for (let d = 0; d <= radius; d++) {
        for (const offset of d === 0 ? [0] : [d, -d]) {
          const tab = this.#tabs[(((this.#index + offset) % n) + n) % n];
          if (
            !tab ||
            this.#tried.has(tab) ||
            tab.closing ||
            tab.hasAttribute("pending")
          ) {
            continue;
          }
          const tooSmall =
            (this.#thumbWidths.get(tab) || 0) < this.#needWidth * 0.9;
          if (!this.#thumbs.has(tab) || this.#needsFresh.has(tab) || tooSmall) {
            return tab;
          }
        }
      }
      return null;
    }

    async #capture(tab) {
      const browser = tab.linkedBrowser;
      const pageThumbs = this.#pageThumbs;
      if (!browser || !pageThumbs) {
        return;
      }
      const width = this.#needWidth || 640;
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = Math.round(width / this.#aspectRatio());
      await pageThumbs.captureToCanvas(browser, canvas, { fullViewport: true });
      const blob = await new Promise(resolve =>
        canvas.toBlob(resolve, "image/webp", CAPTURE_QUALITY)
      );
      if (!blob) {
        return;
      }
      const old = this.#thumbs.get(tab);
      if (old) {
        URL.revokeObjectURL(old);
      }
      this.#thumbs.set(tab, URL.createObjectURL(blob));
      this.#thumbWidths.set(tab, width);
    }

    async #pump(gen) {
      if (this.#pumping) {
        return;
      }
      this.#pumping = true;
      try {
        while (this.#open && gen === this.#gen) {
          const tab = this.#nextToCapture();
          if (!tab) {
            break;
          }
          this.#tried.add(tab);
          this.#needsFresh.delete(tab);
          try {
            await this.#capture(tab);
          } catch (e) {
            // Leave this tab without a preview; the favicon placeholder stays.
          }
          if (!this.#open || gen !== this.#gen) {
            break;
          }
          const i = this.#tabs.indexOf(tab);
          if (i >= 0) {
            this.#applyThumb(i);
            if (i === this.#index) {
              this.#syncPreview(false);
            }
          }
        }
      } finally {
        this.#pumping = false;
        // A newer session asked for a pump while this one was finishing.
        if (this.#open && this.#shown && gen !== this.#gen) {
          this.#pump(this.#gen);
        }
      }
    }
  }

  const start = () => {
    try {
      const instance = new ZenTweaksCtrlTab(window);
      instance.init();
      window[KEY] = instance;
    } catch (e) {
      console.error(LOG, "failed to start; native Ctrl+Tab is unchanged", e);
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
})();
