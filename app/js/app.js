/* YS IPTV - main application controller (Tizen & webOS shared) */
"use strict";

const App = (() => {

    let state = {
        playlists: [],
        active: null,          // playlist
        channels: [],          // all channels of active playlist
        groups: [],            // group names
        selectedGroup: "All",
        epgMap: null,          // channelId -> programmes
        focused: "channels",   // which list owns focus
        modalOpen: false
    };

    const $ = (id) => document.getElementById(id);

    function toast(msg, ms) {
        const t = $("toast");
        t.textContent = msg;
        t.classList.remove("hidden");
        setTimeout(() => t.classList.add("hidden"), ms || 3000);
    }

    /* ---------------- Rendering ---------------- */

    function renderGroups() {
        const el = $("groups-list");
        el.innerHTML = "";
        ["All", ...state.groups].forEach((g) => {
            const div = document.createElement("div");
            div.className = "group-item focusable" + (g === state.selectedGroup ? " active" : "");
            div.textContent = g;
            div.onActivate = () => { state.selectedGroup = g; renderGroups(); renderChannels(); };
            el.appendChild(div);
        });
    }

    function filteredChannels() {
        if (state.selectedGroup === "All") return state.channels;
        return state.channels.filter((c) => c.group === state.selectedGroup);
    }

    function renderChannels(keepIndex) {
        const el = $("channels-list");
        const items = filteredChannels();
        el.innerHTML = "";
        items.forEach((c, i) => {
            const div = document.createElement("div");
            div.className = "channel-item focusable" + (i === 0 ? " active" : "");
            if (c.logo) {
                const img = document.createElement("img");
                img.src = c.logo;
                img.alt = "";
                img.onerror = () => { img.style.visibility = "hidden"; };
                div.appendChild(img);
            } else {
                const img = document.createElement("img");
                img.alt = "";
                img.style.visibility = "hidden";
                div.appendChild(img);
            }
            const num = document.createElement("span");
            num.className = "num";
            num.textContent = String(i + 1);
            const name = document.createElement("span");
            name.className = "name";
            name.textContent = c.name;
            div.appendChild(num);
            div.appendChild(name);

            if (state.epgMap) {
                const now = EPG.findNow(state.epgMap, c.epgChannelId || c.tvgId || c.id, Math.floor(Date.now() / 1000));
                if (now && now.current) {
                    const nowEl = document.createElement("span");
                    nowEl.className = "now";
                    nowEl.textContent = EPG.clockTime(now.current.start) + " " + now.current.title;
                    div.appendChild(nowEl);
                }
            }

            div.onActivate = () => playChannel(c);
            el.appendChild(div);
        });

        const chFocus = {
            element: el,
            focusables: () => [...el.querySelectorAll(".channel-item")],
            columns: (items) => [items]
        };
        Focus.setContainer(chFocus);
        updateChannelFocus();
    }

    function updateChannelFocus() {
        const el = $("channels-list");
        [...el.querySelectorAll(".channel-item")].forEach((c, i) => {
            c.classList.toggle("active", i === 0);
        });
    }

    function renderEpgStrip(channel) {
        const nowEl = $("epg-now");
        nowEl.innerHTML = "";
        if (!channel) { nowEl.textContent = "Select a channel to view the program guide."; return; }
        nowEl.textContent = channel.name + " — no EPG data";
        if (!state.epgMap) return;
        const found = EPG.findNow(state.epgMap, channel.epgChannelId || channel.tvgId || channel.id, Math.floor(Date.now() / 1000));
        if (!found) return;
        let html = "<b>" + channel.name + "</b><br>";
        if (found.current) html += EPG.clockTime(found.current.start) + " " + found.current.title;
        if (found.next) html += " &nbsp;•&nbsp; Next: " + EPG.clockTime(found.next.start) + " " + found.next.title;
        nowEl.innerHTML = html;
    }

    /* ---------------- Playback ---------------- */

    async function playChannel(channel) {
        $("player-title").textContent = channel.name;
        $("player-state").textContent = "Loading...";
        renderEpgStrip(channel);

        const pl = state.active;
        if (!pl) return toast("No active source");

        try {
            let url = channel.streamUrl;
            if (pl.type === "XTREAM") {
                url = channel.base ? channel.base + channel.streamUrl : channel.streamUrl;
            } else if (pl.type === "STALKER" && pl.sessionEndpoint) {
                url = pl.sessionEndpoint + "?type=itv&action=create_link&cmd=" + encodeURIComponent(channel.cmd) +
                    "&mac=" + encodeURIComponent(Stalker.formatMac(pl.macAddress)) +
                    "&token=" + encodeURIComponent(pl.sessionToken) + "&JsHttpRequest=1-xml";
            }
            Player.setCallbacks({ onState: (m) => { $("player-state").textContent = m; } });
            await Player.play(url, {});
        } catch (e) {
            toast("Playback failed: " + (e && e.message ? e.message : e));
        }
    }

    /* ---------------- Source loading ---------------- */

    async function loadSource(pl) {
        toast("Connecting to '" + pl.name + "'...");
        try {
            if (pl.type === "M3U") {
                const resp = await fetch(pl.url, { cache: "no-store" });
                if (!resp.ok) throw new Error("HTTP " + resp.status);
                const text = await resp.text();
                const channels = M3U.parse(text);
                if (!channels.length) throw new Error("No channels found in M3U");
                state.channels = channels.map((c) => Object.assign({}, c, { group: c.group || "Ungrouped", type: "LIVE" }));
            } else if (pl.type === "XTREAM") {
                const base = pl.url.replace(/\/+$/, "");
                const full = base + ":" + (pl.port || "") + "/";
                const result = await Xtream.loadLive(pl.url + (pl.port ? ":" + pl.port : ""), (m) => $("player-state").textContent = m);
                state.channels = result.channels.map((c) => Object.assign({}, c, { base: result.base }));
                pl.base = result.base;
                try {
                    const info = await Xtream.getUserInfo(result.base);
                    const exp = Xtream.parseExpiry(info);
                    if (exp) pl.expiry = Xtream.formatExpiry(exp);
                } catch (_) {}
            } else if (pl.type === "STALKER") {
                if (!pl.macAddress) throw new Error("Stalker portal requires a MAC address");
                const session = await Stalker.handshake(pl, (m) => $("player-state").textContent = m);
                pl.sessionEndpoint = session.endpoint;
                pl.sessionToken = session.token;
                pl.sessionModel = session.model;
                const profile = await Stalker.getProfile(session.endpoint, session.model, pl.macAddress, session.token);
                const exp = Stalker.parseExpiry(profile);
                if (exp) pl.expiry = exp;
                const genres = await Stalker.getGenres(session.endpoint, "itv", Stalker.formatMac(pl.macAddress), session.token);
                const channels = await Stalker.getChannels(session.endpoint, Stalker.formatMac(pl.macAddress), session.token);
                if (!channels.length) throw new Error("Stalker portal returned no channels");
                state.channels = channels.map((c) => ({
                    id: c.id, name: c.name, cmd: c.cmd, logo: c.logo,
                    group: typeof genres[c.genreId] === "string" ? genres[c.genreId] : (genres[c.genreId] && genres[c.genreId].title) || "Stalker",
                    epgChannelId: c.epgId, type: "LIVE"
                }));
            } else {
                throw new Error("Unsupported type: " + pl.type);
            }

            state.groups = ["All", ...new Set(state.channels.map((c) => c.group || "Ungrouped"))];
            state.selectedGroup = "All";
            state.epgMap = null;

            await Store.setActive(pl.id);
            state.active = pl;
            await Store.put("playlists", pl);
            await Store.saveChannels(pl.id, state.channels);

            renderGroups();
            renderChannels();
            toast("Source '" + pl.name + "' connected" + (pl.expiry ? " (Expires: " + pl.expiry + ")" : ""));
        } catch (e) {
            toast("Connection failed: " + (e && e.message ? e.message : e));
        }
    }

    async function bootActiveSource() {
        const all = await Store.getAll("playlists");
        const active = all.find((p) => p.isActive);
        if (active) {
            state.playlists = all;
            await loadSource(active);
        }
    }

    /* ---------------- Modal: sources & add form ---------------- */

    function showSourceList() {
        state.modalOpen = true;
        const modal = $("modal-backdrop");
        $("modal-title").textContent = "Manage Sources";
        const body = modal.querySelector(".form-row, .modal-actions");
        modal.classList.remove("hidden");
        toast("Source manager: SELECT a saved source to activate, RED = delete");
    }

    function showAddForm() {
        state.modalOpen = true;
        $("modal-backdrop").classList.remove("hidden");
        $("modal-title").textContent = "Add Source";
        document.querySelectorAll(".form-row").forEach((r) => {
            r.style.display = "flex";
            if (r.id === "row-user" || r.id === "row-pass") r.style.display = "none";
        });
        $("row-mac").classList.add("hidden");
        $("row-serial").classList.add("hidden");
        $("row-stb").classList.add("hidden");
        $("f-type").onchange = syncFormFields;
    }

    function syncFormFields() {
        const t = $("f-type").value;
        const show = (id, on) => { const el = $(id); on ? el.classList.remove("hidden") : el.classList.add("hidden"); };
        show("row-user", t === "XTREAM");
        show("row-pass", t === "XTREAM");
        show("row-mac", t === "STALKER");
        show("row-serial", t === "STALKER");
        show("row-stb", t === "STALKER");
    }

    function closeModal() {
        state.modalOpen = false;
        $("modal-backdrop").classList.add("hidden");
    }

    async function saveSource() {
        const name = $("f-name").value.trim();
        const url = $("f-url").value.trim();
        const type = $("f-type").value;
        if (!name || !url) return toast("Enter name and URL");
        const pl = {
            name, url, type,
            username: $("f-user").value.trim(),
            password: $("f-pass").value.trim(),
            macAddress: $("f-mac").value.trim(),
            serialNumber: $("f-serial").value.trim(),
            stbType: $("f-stb").value,
            expiry: ""
        };
        closeModal();
        const id = await Store.addPlaylist(pl);
        pl.id = id;
        state.playlists = await Store.getAll("playlists");
        await loadSource(pl);
    }

    /* ---------------- Search ---------------- */

    function openSearch() {
        toast("Type to search — ENTER to filter, BACK to close");
    }

    /* ---------------- Boot ---------------- */

    function boot() {
        $("ver").textContent = "v" + App.VERSION;
        $("btn-sources").onActivate = showAddForm;
        $("btn-search").onActivate = openSearch;
        $("btn-save-source").onActivate = saveSource;
        $("btn-cancel-source").onActivate = closeModal;
        $("f-type").onchange = syncFormFields;
        $("f-mac").oninput = (e) => { e.target.value = e.target.value.replace(/[^0-9A-Fa-f:]/g, ""); };

        syncFormFields();

        Remote.listen(handleKey);

        Store.open()
            .then(bootActiveSource)
            .then(() => {
                if (!state.active) {
                    state.channels = [];
                    state.groups = ["All"];
                    renderGroups();
                    renderChannels();
                    toast("Press SOURCES to add your first IPTV source");
                }
            })
            .catch((e) => toast("Storage error: " + e.message));
    }

    function handleKey(code) {
        const K = Remote.KEYS;

        if (state.modalOpen) {
            if (code === K.BACK || code === K.ESCAPE || code === K.EXIT) { closeModal(); return true; }
            if (code === K.ENTER) { saveSource(); return true; }
            return false;
        }

        if (code === K.BACK || code === K.ESCAPE || code === K.EXIT) {
            if (Player.currentUrl) { Player.stop(); $("player-state").textContent = "Stopped"; }
            return true;
        }
        if (code === K.UP) { Focus.move("up"); return true; }
        if (code === K.DOWN) { Focus.move("down"); return true; }
        if (code === K.ENTER) { Focus.activate(); return true; }
        if (code === K.CH_UP || code === K.PAGE_UP) { zap(-1); return true; }
        if (code === K.CH_DOWN || code === K.PAGE_DOWN) { zap(1); return true; }
        if (code === K.PLAY || code === K.PAUSE) { Player.pause(); Player.resume(); return true; }
        if (code === K.REWIND) { zap(-1); return true; }
        if (code === K.FAST_FWD) { zap(1); return true; }
        if (code === K.RED) { toast("Delete source: not implemented in MVP"); return true; }
        if (Remote.isNumberKey({ keyCode: code })) { numberZap(Remote.digitOf({ keyCode: code })); return true; }
        return false;
    }

    function zap(dir) {
        const items = filteredChannels();
        if (!items.length) return;
        const current = Focus.current();
        let idx = items.findIndex((c) => current && current.textContent && current.textContent.includes(c.name));
        idx = idx < 0 ? 0 : idx;
        const next = (idx + dir + items.length) % items.length;
        playChannel(items[next]);
        const els = $("channels-list").querySelectorAll(".channel-item");
        els.forEach((el, i) => el.classList.toggle("active", i === next));
    }

    let numberBuffer = "";
    let numberTimer = null;
    function numberZap(digit) {
        numberBuffer += String(digit);
        clearTimeout(numberTimer);
        numberTimer = setTimeout(() => { numberBuffer = ""; }, 1200);
        const n = parseInt(numberBuffer, 10);
        const items = filteredChannels();
        if (n >= 1 && n <= items.length) {
            playChannel(items[n - 1]);
            const els = $("channels-list").querySelectorAll(".channel-item");
            els.forEach((el, i) => el.classList.toggle("active", i === n - 1));
        }
    }

    document.addEventListener("DOMContentLoaded", boot);

    return { VERSION: "1.0.0", state };
})();
