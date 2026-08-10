/* YS IPTV - M3U playlist parser (ported from Android M3uParser.kt) */
"use strict";

const M3U = (() => {
    /* Parse raw M3U/M3U8 text into channels.
       Mirrors the Android parser: #EXTM3U header, #EXTINF with
       tvg-id / tvg-logo / group-title attributes, name, stream URL. */
    function parse(text) {
        const channels = [];
        const lines = text.split(/\r?\n/);
        let pending = null;

        for (let raw of lines) {
            const line = raw.trim();
            if (!line) continue;

            if (line.startsWith("#EXTM3U")) {
                continue; // header
            } else if (line.startsWith("#EXTINF")) {
                pending = parseExtInf(line);
            } else if (line.startsWith("#EXTGRP:")) {
                if (pending) pending.group = line.slice(8).trim();
            } else if (line.startsWith("#")) {
                continue; // comments, EPG markers, etc.
            } else if (pending) {
                pending.url = line;
                if (pending.name) channels.push(pending);
                pending = null;
            }
        }
        return channels;
    }

    function parseExtInf(line) {
        const item = { name: "", url: "", logo: "", group: "", tvgId: "", tvgName: "", duration: -1, catchupDays: 0, catchupType: "" };
        // Attributes appear between "#EXTINF:" and the first comma.
        const rest = line.replace(/^#EXTINF:\s*/, "");
        const comma = rest.indexOf(",");
        const attrsPart = comma >= 0 ? rest.slice(0, comma) : rest;
        if (comma >= 0) item.name = rest.slice(comma + 1).trim();

        const durMatch = attrsPart.match(/^([-\d.]+)/);
        if (durMatch) item.duration = parseFloat(durMatch[1]) || -1;

        const attrRe = /([a-zA-Z0-9_-]+)="([^"]*)"/g;
        let m;
        while ((m = attrRe.exec(attrsPart)) !== null) {
            const k = m[1].toLowerCase(), v = m[2];
            switch (k) {
                case "tvg-id": item.tvgId = v; break;
                case "tvg-name": item.tvgName = v; break;
                case "tvg-logo": item.logo = v; break;
                case "group-title": item.group = v; break;
                case "tvg-chno": item.chno = parseInt(v, 10) || 0; break;
                case "catchup": item.catchupType = v; break;
                case "catchup-days": item.catchupDays = parseInt(v, 10) || 0; break;
            }
        }
        return item;
    }

    /* Quick reachability probe (mirrors fastCheckConnection semantics). */
    async function probe(url, timeoutMs = 8000) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        try {
            const resp = await fetch(url, {
                method: "HEAD",
                signal: controller.signal,
                redirect: "follow",
                cache: "no-store"
            });
            const ok = resp.ok || (resp.status >= 200 && resp.status < 400) || resp.status === 405 || resp.status === 401;
            return ok ? null : new Error("HTTP " + resp.status);
        } catch (e) {
            if (e.name === "AbortError") return new Error("Connection timed out");
            return e instanceof Error ? e : new Error(String(e));
        } finally {
            clearTimeout(timer);
        }
    }

    return { parse, probe };
})();
