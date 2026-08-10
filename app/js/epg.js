/* YS IPTV - XMLTV EPG parser + now/next lookup (ported from XmlTvParser.kt) */
"use strict";

const EPG = (() => {

    /* Parse XMLTV text into { channelId -> [ {start, stop, title, desc} ] }.
       Handles the two common channel-id bindings: <tv channel="id"> and
       <channel id="..."><display-name>. */
    function parse(text) {
        const doc = new DOMParser().parseFromString(text, "text/xml");
        const programmes = doc.getElementsByTagName("programme");
        const map = {};
        for (const p of programmes) {
            const chId = p.getAttribute("channel");
            if (!chId) continue;
            const startRaw = p.getAttribute("start");
            const stopRaw = p.getAttribute("stop");
            const titleEl = p.getElementsByTagName("title")[0];
            const descEl = p.getElementsByTagName("desc")[0];
            if (!titleEl || !startRaw) continue;
            if (!map[chId]) map[chId] = [];
            map[chId].push({
                start: parseXmlTvTime(startRaw),
                stop: stopRaw ? parseXmlTvTime(stopRaw) : 0,
                title: titleEl.textContent || "",
                desc: descEl ? descEl.textContent || "" : ""
            });
        }
        for (const k in map) {
            map[k].sort((a, b) => a.start - b.start);
        }
        return map;
    }

    /* "20260810203000 +0000" -> epoch seconds */
    function parseXmlTvTime(s) {
        const m = s.match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/);
        if (!m) return 0;
        return Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) / 1000);
    }

    function findNow(map, channelId, nowEpoch) {
        const list = map[channelId];
        if (!list || list.length === 0) return null;
        for (let i = 0; i < list.length; i++) {
            const p = list[i];
            const next = list[i + 1];
            if (p.start <= nowEpoch && (p.stop > nowEpoch || p.stop === 0) && (!next || next.start > nowEpoch)) {
                return { current: p, next: next || null };
            }
        }
        // If nothing matched, fall back to the last programme before now
        let best = null;
        for (const p of list) {
            if (p.start <= nowEpoch) best = p;
            else break;
        }
        if (best) return { current: best, next: null };
        return { current: list[0], next: list[1] || null };
    }

    function clockTime(epoch) {
        if (!epoch) return "--:--";
        const d = new Date(epoch * 1000);
        return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
    }

    return { parse, parseXmlTvTime, findNow, clockTime };
})();
