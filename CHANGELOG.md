# YS IPTV (Tizen & webOS) — Changelog

## v1.0.0 — Initial TV Web Port (2026-08-10)

### Platform
- New web-app project for **Samsung Tizen** and **LG webOS** Smart TVs — single shared HTML5/JS codebase with thin platform manifests (`platforms/tizen/config.xml`, `platforms/webos/appinfo.json` + `manifest.json`).
- Build scripts for both SDKs: `tools/build-tizen.cmd` (Tizen Studio CLI → `.wgt`) and `tools/build-webos.cmd` (webOS CLI → `.ipk`).
- 10-foot TV UI: three-column layout (groups / channels / player), D-pad focus framework, on-screen EPG strip, add-source modal.

### Ported Features (lineage from Android app)
- **M3U parser** (`js/m3u.js`) — `#EXTINF` attributes, tvg-id/logo, group-title, catchup tags; fast `HEAD` connectivity probe.
- **Xtream Codes client** (`js/xtream.js`) — live channels + categories, **port fallback** (8080→80→25461→8000→8880→443), account expiry from `get_user_info`.
- **Stalker MAG portal client** (`js/stalker.js`) — exact port of `establishStalkerSession`: multi-endpoint × multi-STB-model fallback (MAG270/250/254/322/420/520/AuraHD), dead-endpoint pruning, token parse (`js.token`/Set-Cookie), `get_profile` expiry, genres, channel queries, VOD pagination API.
- **EPG** (`js/epg.js`) — XMLTV parser + now/next lookup.
- **Player engine abstraction** (`js/player.js`) — HTML5 `<video>` → **Tizen AVPlay** → **webOSMedia**, with per-engine fallback.
- **Durable storage** (`js/storage.js`) — IndexedDB: playlists, channels, groups, EPG, settings; auto-activates last source on boot.
- **Remote control** (`js/remote.js`) — D-pad, OK, Back, channel+/- keys, media keys, 0-9 quick zapping.

### Known Gaps (tracked in KnownIssues.md / ToDos.md)
- VOD/Series catalog UI pending; EPG auto-refresh pending; DRM/security-suite intentionally out of scope; raw-TS playback needs on-device validation per TV OS generation.

### Build
- Local web build verified in browser (keyboard remote simulation); Tizen/webOS packages generated via CLI scripts (requires Tizen Studio / webOS SDK on the build machine).
