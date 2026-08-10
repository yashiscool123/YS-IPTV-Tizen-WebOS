/* YS IPTV - Remote / D-pad key handling shared by Tizen & webOS.
   Keycodes below are standard TV remote codes used on both platforms. */
"use strict";

const Remote = (() => {
    const KEYS = {
        UP: 38, DOWN: 40, LEFT: 37, RIGHT: 39,
        ENTER: 13, BACK: 10086, EXIT: 27, ESCAPE: 461,
        CH_UP: 33, CH_DOWN: 34, PAGE_UP: 33, PAGE_DOWN: 34,
        PLAY: 415, PAUSE: 19, STOP: 413, REWIND: 412, FAST_FWD: 417,
        RED: 403, GREEN: 404, YELLOW: 405, BLUE: 406,
        ZERO: 48, NINE: 57
    };

    function codeOf(e) {
        return e.keyCode || e.which || e.code;
    }

    function isNumberKey(e) {
        const c = codeOf(e);
        return c >= KEYS.ZERO && c <= KEYS.NINE;
    }

    function digitOf(e) {
        return codeOf(e) - KEYS.ZERO;
    }

    /* Attach a single key handler that drives the app's focus manager. */
    function listen(handler) {
        document.addEventListener("keydown", (e) => {
            const c = codeOf(e);
            const consumed = handler(c, e);
            if (consumed !== false) e.preventDefault();
        }, false);
    }

    return { KEYS, codeOf, isNumberKey, digitOf, listen };
})();

/* Minimal D-pad focus manager: focusable elements live inside containers
   that expose a `.focusables()` method; movement keeps focus inside. */
const Focus = (() => {
    let container = null;   // { element, focusables: () => [] }
    let index = 0;

    function setContainer(c) {
        container = c;
        index = 0;
        update();
    }

    function update() {
        const items = container ? container.focusables() : [];
        items.forEach((el, i) => {
            el.classList.toggle("focused", i === index);
            if (i === index) {
                try { el.scrollIntoView({ block: "nearest" }); } catch (_) {}
            }
        });
        return items[index];
    }

    function current() {
        return container ? container.focusables()[index] : null;
    }

    function move(dir) {
        if (!container) return null;
        const items = container.focusables();
        if (items.length === 0) return null;
        const cols = container.columns ? container.columns(items) : [items];
        const col = cols.findIndex((c) => c.includes(items[index]));
        if (col < 0) return null;
        if (dir === "left" || dir === "right") {
            const target = col + (dir === "right" ? 1 : -1);
            if (target >= 0 && target < cols.length) {
                index = Math.min(index, cols[target].length - 1);
            } else {
                return null; // let the app-level handler take over
            }
        } else {
            const step = dir === "up" ? -1 : 1;
            const next = index + step;
            if (next >= 0 && next < items.length) index = next;
            else return null;
        }
        return update();
    }

    function activate() {
        const el = current();
        if (el && el.onActivate) el.onActivate();
        return el;
    }

    return { setContainer, move, activate, current, update };
})();
