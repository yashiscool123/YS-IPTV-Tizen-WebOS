# YS IPTV (Tizen & webOS) — Known Issues & Feature Tracking

Tracks known limitations of the TV web-app port vs. the Android original, plus feature backlog.

---

## Active & Immediate Fixes

### 1. Raw MPEG-TS playback depends on native player plugins
- **Issue**: Many IPTV channels stream raw MPEG-TS, which HTML5 `<video>` cannot play on either platform.
- **Status**: 🔶 Partial — `js/player.js` routes `.ts`/RTMP/UDP/FLV to **Tizen AVPlay** (`tizen.avplay`) and **webOSMedia**; needs on-device validation per TV generation (Tizen 4.0+, webOS 5.0+).
- **Action**: Test on real devices; tune `setStreamingProperty` / webOS media options per TV OS version.

### 2. DRM / pay-TV channels
- **Issue**: Widevine / PlayReady DRM channels are not supported (web apps require the TV's native DRM plugin + commercial licensing).
- **Status**: ❌ Out of scope for the web port (same as most free IPTV apps).

### 3. Security suite not portable
- **Issue**: Android's DEX-integrity verification, Frida/Xposed anti-hook and APK signature checks have no web equivalent.
- **Status**: ❌ Out of scope — documented as a known gap vs. Android release.

### 4. Stalker handshake: device_id / signature
- **Issue**: Some newer portals require portal-issued `device_id2` + `signature` from a prior auth flow; MVP sends derived values.
- **Status**: 🔶 Partial — handshake falls back across endpoints/models; portal-issued signature pairing is a future enhancement (T-204).

### 5. VOD / Series catalogs not yet rendered
- **Issue**: `js/stalker.js` `getVod()` and Xtream VOD/Series fetchers exist, but the UI only renders Live TV in the MVP.
- **Status**: ⏳ Pending (T-201).

### 6. EPG auto-refresh
- **Issue**: EPG is fetched at source load; no periodic auto-refresh worker yet.
- **Status**: ⏳ Pending (T-206).

### 7. Browser/emulator CORS
- **Issue**: When testing in a desktop browser, portal APIs may block cross-origin requests; on-device (Tizen/webOS) CORS is relaxed for app URLs.
- **Status**: Workaround — browser test with CORS-disabled flags; real target is the TV runtime.

---

## Feature Backlog (mapped to ToDos.md)

| ID | Feature | Priority |
| :-- | :--- | :--- |
| T-201 | VOD Movies & Series catalog UI (Xtream + Stalker pagination) | High |
| T-202 | Source manager (list/activate/delete) full dialog | High |
| T-203 | Favorites (channels + groups) | Medium |
| T-204 | Stalker portal-issued device_id2/signature pairing | Medium |
| T-205 | Catch-up / archive (XTREAM timeshift + Stalker archive) | Medium |
| T-206 | EPG auto-refresh + program-grid view | Medium |
| T-207 | Search with recent-queries chips | Medium |
| T-208 | Tizen AVPlay DASH/TS tuning & webOS 6.0 validation | High |
| T-209 | TV emulator (Tizen Studio / webOS IDE) test pass | High |
| T-210 | webOS 6.0+ signed IPK + Tizen signed wgt release pipeline | High |
