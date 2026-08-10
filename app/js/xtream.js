/* YS IPTV - Xtream Codes client (ported from IptvRepository.kt)
   Includes the custom-port fallback list mirroring candidateXtreamUrls:
   8080, 80, 25461, 8000, 8880, 443. */
"use strict";

const Xtream = (() => {

    /* Build candidate base URLs with scheme + port fallbacks. */
    function candidateBases(inputUrl) {
        const trimmed = inputUrl.trim().replace(/\/+$/, "");
        if (!trimmed) return [];
        const urls = new Set();
        let scheme = "", host = "", port = "", path = "";

        const m = trimmed.match(/^(https?:\/\/)([^/:]+)(?::(\d+))?(\/.*)?$/i);
        if (m) {
            scheme = m[1]; host = m[2]; port = m[3] || ""; path = (m[4] || "").replace(/\/+$/, "");
        } else {
            // No scheme: assume https first, then http
            const mm = trimmed.match(/^([^/:]+)(?::(\d+))?(\/.*)?$/);
            if (mm) { host = mm[1]; port = mm[2] || ""; path = (mm[3] || "").replace(/\/+$/, ""); }
        }
        if (!host) return [];

        const schemes = scheme ? [scheme] : ["https://", "http://"];
        const ports = port ? [port] : ["8080", "80", "25461", "8000", "8880", "443"];
        for (const s of schemes) {
            for (const p of ports) {
                const base = s + host + (p ? ":" + p : "") + "/";
                urls.add(base);
            }
        }
        // Also keep the raw input as a final candidate
        urls.add(scheme ? scheme + host + (port ? ":" + port : "") + path + "/" : trimmed + "/");
        return [...urls];
    }

    async function jsonFetch(base, apiPath) {
        const url = base + apiPath;
        const resp = await fetch(url, { method: "GET", cache: "no-store" });
        if (!resp.ok) throw new Error("HTTP " + resp.status + " @ " + url);
        return resp.json();
    }

    async function getLiveCategories(base) {
        return jsonFetch(base, "player_api.php?action=get_live_categories");
    }

    async function getLiveStreams(base) {
        return jsonFetch(base, "player_api.php?action=get_live_streams");
    }

    async function getVodCategories(base) {
        return jsonFetch(base, "player_api.php?action=get_vod_categories");
    }

    async function getVodStreams(base, page = 1) {
        return jsonFetch(base, "player_api.php?action=get_vod_streams&page=" + page);
    }

    async function getSeriesCategories(base) {
        return jsonFetch(base, "player_api.php?action=get_series_categories");
    }

    async function getSeries(base, page = 1) {
        return jsonFetch(base, "player_api.php?action=get_series&page=" + page);
    }

    /* user_info: account status, expiry, plan, connection limits, trial. */
    async function getUserInfo(base) {
        return jsonFetch(base, "player_api.php?action=get_user_info");
    }

    function parseExpiry(userInfo) {
        if (!userInfo || !userInfo.user_info) return "";
        const exp = userInfo.user_info.exp_date;
        if (!exp || exp === "0" || exp === "null" || exp === "1970-01-01 00:00:00") return "";
        return exp;
    }

    function formatExpiry(raw) {
        if (!raw) return "Not Provided";
        const d = new Date(raw.includes(" ") ? raw.replace(" ", "T") : raw);
        if (isNaN(d.getTime())) return raw;
        const dd = String(d.getDate()).padStart(2, "0");
        const mm = String(d.getMonth() + 1).padStart(2, "0");
        return dd + "/" + mm + "/" + d.getFullYear();
    }

    /* Load live TV: try each candidate base until one returns channels. */
    async function loadLive(base, onProgress) {
        let lastError = null;
        for (const b of candidateBases(base)) {
            try {
                onProgress && onProgress("Querying " + b + "player_api.php...");
                const streams = await getLiveStreams(b);
                if (Array.isArray(streams) && streams.length > 0) {
                    let categories = [];
                    try { categories = await getLiveCategories(b); } catch (_) {}
                    const catMap = {};
                    (categories || []).forEach((c) => { catMap[c.category_id] = c.category_name; });
                    return {
                        base: b,
                        channels: streams.map((s) => ({
                            id: String(s.stream_id),
                            name: s.name || "",
                            logo: s.stream_icon || "",
                            group: catMap[s.category_id] || s.group_title || "Ungrouped",
                            epgChannelId: s.epg_channel_id || "",
                            streamUrl: b + s.stream_id,
                            type: "LIVE"
                        }))
                    };
                }
                lastError = new Error("Portal returned no channels");
            } catch (e) {
                lastError = e;
            }
        }
        throw lastError || new Error("Xtream connection failed");
    }

    return { candidateBases, loadLive, getUserInfo, parseExpiry, formatExpiry, getLiveCategories, getLiveStreams, getVodCategories, getVodStreams, getSeriesCategories, getSeries };
})();
