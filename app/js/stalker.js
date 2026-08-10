/* YS IPTV - Stalker MAG portal client (ported from IptvRepository.kt)
   Mirrors the Android logic exactly:
   - resolveStalkerEndpointCandidates (multi-endpoint fallback)
   - STB_MODELS_FALLBACK (MAG270/250/254/322/420/520/AuraHD)
   - handshake with token parse (js.token or Set-Cookie)
   - get_profile expiry, genres, channel queries, VOD pagination */
"use strict";

const Stalker = (() => {

    const STB_MODELS_FALLBACK = [
        ["MAG270", "Mozilla/5.0 (QtEmbedded; U; Linux; C) AppleWebKit/533.3 (KHTML, like Gecko) MAG200 stbapp ver: 2 rev: 270 Safari/533.3"],
        ["MAG250", "Mozilla/5.0 (QtEmbedded; U; Linux; C) AppleWebKit/533.3 (KHTML, like Gecko) MAG200 stbapp ver: 2 rev: 250 Safari/533.3"],
        ["MAG254", "Mozilla/5.0 (QtEmbedded; U; Linux; C) AppleWebKit/533.3 (KHTML, like Gecko) MAG200 stbapp ver: 2 rev: 254 Safari/533.3"],
        ["MAG322", "Mozilla/5.0 (QtEmbedded; U; Linux; C) AppleWebKit/533.3 (KHTML, like Gecko) MAG322 stbapp ver: 2 rev: 322 Safari/533.3"],
        ["MAG420", "Mozilla/5.0 (QtEmbedded; U; Linux; C) AppleWebKit/533.3 (KHTML, like Gecko) MAG420 stbapp ver: 2 rev: 420 Safari/533.3"],
        ["MAG520", "Mozilla/5.0 (QtEmbedded; U; Linux; C) AppleWebKit/533.3 (KHTML, like Gecko) MAG520 stbapp ver: 2 rev: 520 Safari/533.3"],
        ["AuraHD", "Mozilla/5.0 (QtEmbedded; U; Linux; C) AppleWebKit/533.3 (KHTML, like Gecko) AuraHD stbapp ver: 2 rev: 250 Safari/533.3"]
    ];

    /* Mirror of resolveStalkerEndpointCandidates() in IptvRepository.kt */
    function resolveEndpoints(inputUrl) {
        const trimmed = inputUrl.trim();
        if (!trimmed) return [];
        const candidates = [];

        if (/\.php$/i.test(trimmed)) candidates.push(trimmed);

        let cleanBase = trimmed.replace(/\/+$/, "").split("?")[0];
        const subpathsToStrip = [
            "/server/load.php", "/server/handshake.php", "/server/auth.php",
            "/load.php", "/handshake.php", "/auth.php",
            "/c/index.html", "/c/index.php", "/c"
        ];
        for (const sub of subpathsToStrip) {
            if (cleanBase.toLowerCase().endsWith(sub.toLowerCase())) {
                cleanBase = cleanBase.slice(0, cleanBase.length - sub.length).replace(/\/+$/, "");
            }
        }

        let rawBase = trimmed.replace(/\/+$/, "");
        if (/\.php$/i.test(rawBase)) rawBase = rawBase.slice(0, rawBase.lastIndexOf("/")).replace(/\/+$/, "");

        candidates.push(cleanBase + "/server/load.php");
        if (rawBase !== cleanBase) candidates.push(rawBase + "/server/load.php");
        candidates.push(cleanBase + "/server/handshake.php");
        if (rawBase !== cleanBase) candidates.push(rawBase + "/server/handshake.php");
        candidates.push(cleanBase + "/server/auth.php");
        if (rawBase !== cleanBase) candidates.push(rawBase + "/server/auth.php");
        candidates.push(cleanBase + "/load.php");
        if (rawBase !== cleanBase) candidates.push(rawBase + "/load.php");

        return [...new Set(candidates)];
    }

    /* Expand endpoints to include scheme variants when the user omitted them. */
    function expandEndpoints(inputUrl) {
        const eps = [];
        for (const ep of resolveEndpoints(inputUrl)) {
            if (ep.includes("://")) eps.push(ep);
            else { eps.push("https://" + ep); eps.push("http://" + ep); }
        }
        return [...new Set(eps)];
    }

    function formatMac(mac) {
        const clean = (mac || "").replace(/[^0-9A-Fa-f]/g, "").toUpperCase();
        return clean.length >= 12 ? clean.slice(0, 12) : clean.padEnd(12, "0");
    }

    function magSerial(mac) {
        const clean = formatMac(mac);
        let n = 0;
        for (const ch of clean) n = (n * 31 + ch.charCodeAt(0)) >>> 0;
        return "YS" + String(n % 100000000).padStart(8, "0");
    }

    async function request(url, extraHeaders) {
        const headers = Object.assign({ "Accept": "*/*" }, extraHeaders || {});
        const resp = await fetch(url, { method: "GET", headers, cache: "no-store" });
        if (!resp.ok) throw new Error("HTTP " + resp.status);
        return resp;
    }

    /* token = js.token from JSON body, else Set-Cookie token=... */
    function parseToken(jsonText, resp) {
        if (jsonText) {
            try {
                const obj = JSON.parse(jsonText);
                const js = obj && obj.js;
                if (js && typeof js.token === "string" && js.token) return js.token;
            } catch (_) {}
        }
        const cookie = resp.headers.get("set-cookie") || "";
        const m = cookie.match(/token=([^;]+)/);
        return m ? m[1] : null;
    }

    function parseExpiry(jsonText) {
        if (!jsonText) return "";
        try {
            const obj = JSON.parse(jsonText);
            const js = obj && obj.js;
            if (!js) return "";
            const e = js.account_expire_date || js.expire_date || js.expiry;
            if (typeof e === "string" && e && e !== "0" && e !== "0000-00-00 00:00:00") return e;
        } catch (_) {}
        return "";
    }

    /* Multi-endpoint x multi-STB-model handshake, mirroring establishStalkerSession() */
    async function handshake(playlist, onProgress) {
        const mac = formatMac(playlist.macAddress);
        const stbType = playlist.stbType || "MAG270";
        const serial = playlist.serialNumber || magSerial(mac);
        const endpoints = expandEndpoints(playlist.url);
        const models = [...new Map([[stbType, 1], ...STB_MODELS_FALLBACK].map(([k]) => [k, 1])).keys()];
        const total = models.length * endpoints.length;
        let attempt = 0;
        const deadEndpoints = new Set();
        let lastError = "Stalker handshake failed";

        for (const model of models) {
            const modelUa = models.length > 1 && model === stbType
                ? STB_MODELS_FALLBACK.find(([m]) => m === stbType)
                    ? STB_MODELS_FALLBACK.find(([m]) => m === stbType)[1]
                    : STB_MODELS_FALLBACK[0][1]
                : STB_MODELS_FALLBACK.find(([m]) => m === model)
                    ? STB_MODELS_FALLBACK.find(([m]) => m === model)[1]
                    : STB_MODELS_FALLBACK[0][1];

            for (const endpoint of endpoints) {
                if (deadEndpoints.has(endpoint)) continue;
                attempt++;
                const host = endpoint.split("://")[1].split("/")[0];
                onProgress && onProgress("Stalker handshake " + attempt + "/" + total + " — " + model + " @ " + host + "...");
                try {
                    const url = endpoint +
                        "?type=stb&action=handshake" +
                        "&mac=" + encodeURIComponent(mac) +
                        "&stb_type=" + encodeURIComponent(model) +
                        "&sn=" + encodeURIComponent(serial) +
                        "&device_id=" + encodeURIComponent(mac) +
                        "&device_id2=" + encodeURIComponent(mac) +
                        "&signature=" + encodeURIComponent("00000000000000000000000000000000") +
                        "&token=&JsHttpRequest=1-xml";
                    const resp = await request(url, {
                        "Cookie": "mac=" + mac + "; stb_lang=en; timezone=UTC",
                        "User-Agent": modelUa,
                        "X-User-Agent": "Model: " + model + "; Link: WiFi"
                    });
                    const body = await resp.text();
                    const token = parseToken(body, resp);
                    if (token) {
                        return { token, endpoint, model };
                    }
                    lastError = "Stalker handshake failed (no token)";
                } catch (e) {
                    lastError = "Stalker handshake failed: " + (e && e.message ? e.message : e);
                    if (e instanceof TypeError || /fetch|network|timed out/i.test(String(e && e.message))) {
                        deadEndpoints.add(endpoint);
                    }
                }
            }
        }
        throw new Error(lastError);
    }

    async function getProfile(endpoint, model, mac, token) {
        try {
            const url = endpoint + "?type=stb&action=get_profile&mac=" + encodeURIComponent(mac) +
                "&stb_type=" + encodeURIComponent(model) + "&token=" + encodeURIComponent(token) +
                "&JsHttpRequest=1-xml";
            const resp = await request(url, {
                "Cookie": "mac=" + mac + "; token=" + token + "; stb_lang=en; timezone=UTC",
                "Authorization": "Bearer " + token,
                "User-Agent": STB_MODELS_FALLBACK.find(([m]) => m === model)
                    ? STB_MODELS_FALLBACK.find(([m]) => m === model)[1]
                    : STB_MODELS_FALLBACK[0][1]
            });
            return await resp.text();
        } catch (_) {
            return null;
        }
    }

    async function getGenres(endpoint, type, mac, token) {
        const actions = ["get_genres", "get_categories"];
        for (const act of actions) {
            try {
                const url = endpoint + "?type=" + type + "&action=" + act + "&mac=" + encodeURIComponent(mac) +
                    "&token=" + encodeURIComponent(token) + "&JsHttpRequest=1-xml";
                const resp = await request(url, {
                    "Cookie": "mac=" + mac + "; token=" + token + "; stb_lang=en; timezone=UTC",
                    "Authorization": "Bearer " + token
                });
                const data = JSON.parse(await resp.text());
                const js = data && data.js;
                if (js && Array.isArray(js)) {
                    const map = {};
                    js.forEach((g) => { if (g.id) map[g.id] = g.title || g.name || g; });
                    return map;
                }
            } catch (_) {}
        }
        return {};
    }

    async function getChannels(endpoint, mac, token) {
        const encMac = encodeURIComponent(mac);
        const encTok = encodeURIComponent(token);
        const queries = [
            "?type=itv&action=get_all_channels&mac=" + encMac + "&token=" + encTok + "&JsHttpRequest=1-xml",
            "?type=itv&action=get_ordered_list&mac=" + encMac + "&token=" + encTok + "&genre=0&JsHttpRequest=1-xml",
            "?type=itv&action=get_ordered_list&mac=" + encMac + "&token=" + encTok + "&genre=*&JsHttpRequest=1-xml",
            "?type=itv&action=get_ordered_list&mac=" + encMac + "&token=" + encTok + "&sortby=number&JsHttpRequest=1-xml"
        ];
        const seen = new Map();
        for (const q of queries) {
            try {
                const resp = await request(endpoint + q, {
                    "Cookie": "mac=" + mac + "; token=" + token + "; stb_lang=en; timezone=UTC",
                    "Authorization": "Bearer " + token
                });
                const data = JSON.parse(await resp.text());
                const js = data && data.js;
                if (js && Array.isArray(js)) {
                    js.forEach((c) => {
                        if (!c || (!c.name && !c.caption && !c.cmd)) return;
                        const id = String(c.id || c.ch_id || c.number || "");
                        const name = c.name || c.o_name || c.caption || c.title || "";
                        const cmd = c.cmd || c.url || "";
                        if (name && !seen.has(id + "|" + name)) {
                            seen.set(id + "|" + name, {
                                id, name, cmd,
                                logo: c.logo || c.logo_url || c.icon || "",
                                genreId: String(c.tv_genre_id || c.genre_id || ""),
                                epgId: String(c.tv_genre_id || "")
                            });
                        }
                    });
                    if (seen.size > 0) break;
                }
            } catch (_) {}
        }
        return [...seen.values()];
    }

    async function getVod(endpoint, type, mac, token, maxPages = 10) {
        const items = [];
        for (let p = 1; p <= maxPages; p++) {
            let got = [];
            const queries = [
                "?type=" + type + "&action=get_ordered_list&mac=" + encodeURIComponent(mac) +
                "&token=" + encodeURIComponent(token) + "&genre=0&p=" + p + "&max_page_items=1000&sortby=added&JsHttpRequest=1-xml",
                "?type=" + type + "&action=get_all_epg&mac=" + encodeURIComponent(mac) +
                "&token=" + encodeURIComponent(token) + "&p=" + p + "&max_page_items=1000&sortby=added&JsHttpRequest=1-xml"
            ];
            for (const q of queries) {
                try {
                    const resp = await request(endpoint + q, {
                        "Cookie": "mac=" + mac + "; token=" + token,
                        "Authorization": "Bearer " + token
                    });
                    const data = JSON.parse(await resp.text());
                    const js = data && data.js;
                    const total = data && data.total_items;
                    if (js && Array.isArray(js)) {
                        got = js.map((v) => ({
                            id: String(v.id || ""),
                            name: v.name || v.o_name || "",
                            cmd: v.cmd || "",
                            logo: v.logo || v.screenshot_uri || "",
                            genreId: String(v.tv_genre_id || v.category_id || ""),
                            type
                        })).filter((v) => v.id && v.name);
                    }
                    if (got.length > 0) break;
                } catch (_) {}
            }
            items.push(...got);
            if (got.length < 1000) break; // last page
        }
        return items;
    }

    return { STB_MODELS_FALLBACK, resolveEndpoints, expandEndpoints, formatMac, magSerial, handshake, getProfile, parseExpiry, getGenres, getChannels, getVod };
})();
