/* YS IPTV - Durable storage (IndexedDB). Mirrors the Android Room DB roles:
   playlists (sources), channels, groups, epg, settings. */
"use strict";

const Store = (() => {
    const DB_NAME = "ys_iptv";
    const DB_VER = 1;

    let db = null;

    function open() {
        return new Promise((resolve, reject) => {
            if (db) return resolve(db);
            const req = indexedDB.open(DB_NAME, DB_VER);
            req.onupgradeneeded = (e) => {
                const d = e.target.result;
                if (!d.objectStoreNames.contains("playlists")) {
                    d.createObjectStore("playlists", { keyPath: "id" });
                }
                if (!d.objectStoreNames.contains("channels")) {
                    d.createObjectStore("channels", { keyPath: "id", autoIncrement: true }).createIndex("playlistId", "playlistId", { unique: false });
                }
                if (!d.objectStoreNames.contains("epg")) {
                    d.createObjectStore("epg", { keyPath: "channelId" });
                }
                if (!d.objectStoreNames.contains("settings")) {
                    d.createObjectStore("settings", { keyPath: "key" });
                }
            };
            req.onsuccess = () => { db = req.result; resolve(db); };
            req.onerror = () => reject(req.error);
        });
    }

    function tx(storeName, mode, fn) {
        return open().then((d) => new Promise((resolve, reject) => {
            const t = d.transaction(storeName, mode);
            const store = t.objectStore(storeName);
            const out = fn(store);
            t.oncomplete = () => resolve(out);
            t.onerror = () => reject(t.error);
            t.onabort = () => reject(t.error);
        }));
    }

    function put(storeName, value) {
        return tx(storeName, "readwrite", (s) => s.put(value));
    }

    function del(storeName, key) {
        return tx(storeName, "readwrite", (s) => s.delete(key));
    }

    function clear(storeName) {
        return tx(storeName, "readwrite", (s) => s.clear());
    }

    function getAll(storeName) {
        return tx(storeName, "readonly", (s) => s.getAll());
    }

    function get(storeName, key) {
        return open().then((d) => new Promise((resolve, reject) => {
            const req = d.transaction(storeName, "readonly").objectStore(storeName).get(key);
            req.onsuccess = () => resolve(req.result || null);
            req.onerror = () => reject(req.error);
        }));
    }

    async function addPlaylist(pl) {
        const all = await getAll("playlists");
        pl.id = pl.id || (all.length ? Math.max(...all.map((p) => p.id)) + 1 : 1);
        pl.isActive = false;
        await put("playlists", pl);
        return pl.id;
    }

    async function setActive(id) {
        const all = await getAll("playlists");
        for (const p of all) {
            await put("playlists", Object.assign({}, p, { isActive: p.id === id }));
        }
    }

    async function saveChannels(playlistId, channels) {
        await clear("channels");
        for (const c of channels) await put("channels", Object.assign({}, c, { playlistId }));
    }

    return { open, put, del, clear, getAll, get, addPlaylist, setActive, saveChannels };
})();
