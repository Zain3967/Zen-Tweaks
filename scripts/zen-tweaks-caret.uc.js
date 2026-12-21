// Zen Tweaks: caret
// Draws a custom caret over any focused single-line text field in the browser
// window (and inside popup panels and popovers), and glides it between characters.
// Look, color and speed come from CSS variables set in chrome.css, which
// are driven by the Sine preferences. Read each frame, so changes apply live
// as long as Sine updates the preference attributes live.
//
// Fail safe: the native caret is hidden only while this script is actively
// drawing the custom one. On any error the native caret comes back.
(() => {
    "use strict";

    const NAME = "zen-tweaks-caret";
    if (window.__zenTweaksCaret) return;
    window.__zenTweaksCaret = true;

    const HTML = "http://www.w3.org/1999/xhtml";
    const root = document.documentElement;
    const rootCS = getComputedStyle(root);
    const ctx = document.createElementNS(HTML, "canvas").getContext("2d");

    // Types whose caret position can be measured from the text.
    // Not included: number (no caret position), password (masked text).
    const TYPES = new Set(["text", "search", "url", "tel", "email"]);
    const IDLE_FRAMES = 120;

    let anchor = null;
    let caret = null;
    let field = null;
    let fieldCS = null;
    let hiddenField = null;
    let host = null;
    let raf = 0;
    let steadyTimer = 0;
    let idle = 0;
    let checked = false;
    let font = "";
    let lastKey = "";
    let lastShape = "";
    let lastColor = "";
    const failedHosts = new WeakSet();

    const readVar = (name) => rootCS.getPropertyValue(name).trim();
    const isEnabled = () => readVar("--zen-tweaks-caret-enabled") !== "0";

    function isSupported(el) {
        if (!el || el.localName !== "input" || !TYPES.has(el.type)) return false;
        const cs = getComputedStyle(el);
        if (cs.direction === "rtl") return false;
        if (!["start", "left", "center"].includes(cs.textAlign)) return false;
        return true;
    }

    function ensureElements() {
        if (anchor) return;
        anchor = document.createElementNS(HTML, "div");
        anchor.id = `${NAME}-anchor`;
        caret = document.createElementNS(HTML, "div");
        caret.id = NAME;
        anchor.appendChild(caret);
    }

    // A field inside a popup panel or an open popover (like the floating urlbar)
    // needs the caret inside it, or the top layer would draw over the caret.
    function findHost(el) {
        for (let n = el; n; n = n.parentElement || n.getRootNode().host) {
            if (n.localName === "panel") return n;
            try {
                if (n.matches(":popover-open")) return n;
            } catch (e) {}
        }
        return root;
    }

    function attach(h) {
        host = h;
        anchor.dataset.host = h === root ? "window" : "popup";
        if (anchor.parentNode !== h) h.appendChild(anchor);
    }

    // Moves the caret into a new host without gliding from the old spot.
    function rehost(h) {
        attach(h);
        lastKey = "";
        checked = false;
        caret.classList.add(`${NAME}-instant`);
        requestAnimationFrame(() =>
            requestAnimationFrame(() => caret && caret.classList.remove(`${NAME}-instant`))
        );
    }

    function grab(el) {
        release();
        ensureElements();
        const h = findHost(el);
        if (failedHosts.has(h)) return; // custom caret can't render here, keep native

        field = el;
        fieldCS = getComputedStyle(el);
        attach(h);
        lastKey = "";
        lastShape = "";
        lastColor = "";
        idle = 0;
        checked = false;
        // First placement snaps into place instead of gliding from the old spot.
        caret.classList.add(`${NAME}-instant`, `${NAME}-hidden`);
        requestAnimationFrame(() =>
            requestAnimationFrame(() => caret && caret.classList.remove(`${NAME}-instant`))
        );

        el.style.setProperty("caret-color", "transparent", "important");
        hiddenField = el;
        loop();
    }

    function release() {
        cancelAnimationFrame(raf);
        if (hiddenField) {
            hiddenField.style.removeProperty("caret-color");
            hiddenField = null;
        }
        if (caret) caret.classList.add(`${NAME}-hidden`);
        field = null;
    }

    function loop() {
        if (!field) return;
        try {
            update();
        } catch (e) {
            console.error("[Zen Tweaks caret]", e);
            release();
            return;
        }
        if (field) raf = requestAnimationFrame(loop);
    }

    function update() {
        if (!isEnabled() || !field.isConnected) {
            release();
            return;
        }

        // The host can change while typing, for example when the urlbar
        // becomes a popover. Move the caret along with it.
        const h = findHost(field);
        if (h !== host) {
            if (failedHosts.has(h)) {
                release();
                return;
            }
            rehost(h);
        }

        const rect = field.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) {
            caret.classList.add(`${NAME}-hidden`);
            if (++idle > IDLE_FRAMES) release();
            return;
        }
        idle = 0;

        const value = field.value;
        const idx = field.selectionStart;
        if (idx === null) {
            release();
            return;
        }
        const collapsed = idx === field.selectionEnd;

        const f = `${fieldCS.fontStyle} ${fieldCS.fontWeight} ${fieldCS.fontSize} ${fieldCS.fontFamily}`;
        if (f !== font) ctx.font = font = f;

        const ls = parseFloat(fieldCS.letterSpacing) || 0;
        const padL = parseFloat(fieldCS.paddingLeft) + parseFloat(fieldCS.borderLeftWidth);
        const padR = parseFloat(fieldCS.paddingRight) + parseFloat(fieldCS.borderRightWidth);

        const before = ctx.measureText(value.slice(0, idx)).width + ls * idx;
        const ch = idx < value.length ? String.fromCodePoint(value.codePointAt(idx)) : "0";
        const cw = Math.max(ctx.measureText(ch).width + ls, 3);
        const lh = Math.round(parseFloat(fieldCS.fontSize) * 1.3);

        const a = anchor.getBoundingClientRect();
        let center = 0;
        if (fieldCS.textAlign === "center") {
            const total = ctx.measureText(value).width + ls * value.length;
            center = Math.max(0, (rect.width - padL - padR - total) / 2);
        }
        const viewX = rect.left + padL + center + before - field.scrollLeft;
        const x = Math.round(viewX - a.left);
        const y = Math.round(rect.top + (rect.height - lh) / 2 - a.top);

        const visible =
            collapsed &&
            viewX >= rect.left + padL - 1 &&
            viewX <= rect.right - padR + 1;
        caret.classList.toggle(`${NAME}-hidden`, !visible);

        const shape = readVar("--zen-tweaks-caret-shape") || "line";
        if (shape !== lastShape) caret.dataset.shape = lastShape = shape;

        // Used by the "Text color" setting.
        if (fieldCS.color !== lastColor) {
            lastColor = fieldCS.color;
            caret.style.setProperty("--zen-tweaks-caret-field-color", lastColor);
        }

        const key = `${x}|${y}|${cw}|${lh}`;
        if (key !== lastKey) {
            lastKey = key;
            caret.style.translate = `${x}px ${y}px`;
            caret.style.setProperty("--zen-tweaks-caret-cw", `${cw}px`);
            caret.style.setProperty("--zen-tweaks-caret-lh", `${lh}px`);

            // Stop blinking while moving, resume shortly after, like a native caret.
            caret.classList.add(`${NAME}-steady`);
            clearTimeout(steadyTimer);
            steadyTimer = setTimeout(() => caret && caret.classList.remove(`${NAME}-steady`), 450);
        }

        // One-time safety check: if the caret has no size here (for example a
        // popup that doesn't render our element), give the native caret back.
        if (visible && !checked) {
            checked = true;
            if (caret.getBoundingClientRect().width === 0) {
                failedHosts.add(host);
                release();
            }
        }
    }

    document.addEventListener(
        "focusin",
        (e) => {
            const el = e.composedPath()[0];
            if (isEnabled() && isSupported(el)) grab(el);
            else release();
        },
        true
    );

    document.addEventListener(
        "focusout",
        (e) => {
            if (field && e.composedPath()[0] === field) release();
        },
        true
    );
})();
