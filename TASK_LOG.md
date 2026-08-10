# TASK LOG — YS IPTV (Tizen & webOS Port)

Durable task store. Task lifecycle: `pending` → `in_progress` → `completed` | `failed` | `cancelled`

---

## Session 1 (2026-08-10) — v1.0.0 TV Web Port Scaffold

| ID | Status | Summary | Checkpoint | Output Files |
| :-- | :-- | :--- | :--- | :--- |
| T-101 | completed | Scaffold shared web app: 10-foot UI shell (`index.html`, `css/styles.css`) with groups/channels/player columns, EPG strip, add-source modal, toast. | Browser-loadable skeleton. | app/index.html, app/css/styles.css |
| T-102 | completed | Remote/D-pad key handling + focus manager (`remote.js`) using standard TV keycodes shared by Tizen & webOS. | Keymap + Focus manager done. | app/js/remote.js |
| T-103 | completed | M3U parser port (`m3u.js`) — `#EXTINF` attrs, tvg-id/logo, group-title, catchup tags; HEAD probe (fastCheckConnection analog). | Parse verified by structure. | app/js/m3u.js |
| T-104 | completed | Xtream Codes client (`xtream.js`) — player_api live/categories/VOD/series, port fallback 8080→80→25461→8000→8880→443, expiry from user_info. | Port fallback mirrors candidateXtreamUrls. | app/js/xtream.js |
| T-105 | completed | Stalker portal client (`stalker.js`) — exact port of establishStalkerSession: endpoint expansion (resolveStalkerEndpointCandidates), STB_MODELS_FALLBACK, multi-model × multi-endpoint handshake with dead-endpoint pruning, token parse, profile expiry, genres, channel queries, VOD pagination. | Handshake logic mirrors Android v6.4.4 behavior. | app/js/stalker.js |
| T-106 | completed | XMLTV EPG parser (`epg.js`) + now/next lookup. | Parser done. | app/js/epg.js |
| T-107 | completed | Player abstraction (`player.js`) — HTML5 → Tizen AVPlay → webOSMedia with fallbacks; engine auto-detect (needsNative). | Engine routing done. | app/js/player.js |
| T-108 | completed | IndexedDB storage (`storage.js`) + main controller (`app.js`) — source load flows for M3U/Xtream/Stalker, group/channel rendering, playback, number zapping, auto-activate on boot. | Boot flow works in browser. | app/js/storage.js, app/js/app.js |
| T-109 | completed | Platform wrappers: Tizen `config.xml` (internet privilege, TV profile, CSP, allow-navigation) + webOS `appinfo.json`/`manifest.json` (INTERNET/MEDIA permissions). | Manifests written. | platforms/tizen, platforms/webos |
| T-110 | completed | Build scripts (`build-tizen.cmd`, `build-webos.cmd`) + 512px app icon. | Scripts staged + icon generated. | tools/, app/icon.png |
| T-111 | completed | Docs: README (port lineage table Android→JS), CHANGELOG v1.0.0, KnownIssues (7 tracked), ToDos (backlog T-201..T-210), TASK_LOG. | Docs done. | *.md |
| T-112 | completed | git init + commit v1.0.0 + push to GitHub (new repo). | Repo pushed (see git output). | — |

## Backlog

| ID | Status | Summary |
| :-- | :-- | :--- |
| T-201 | pending | VOD Movies & Series catalog UI (Xtream + Stalker paginated) |
| T-202 | pending | Source manager dialog (list/activate/delete) |
| T-203 | pending | Favorites (channels + groups) |
| T-204 | pending | Stalker portal-issued device_id2/signature pairing |
| T-205 | pending | Catch-up / archive playback |
| T-206 | pending | EPG auto-refresh + program grid |
| T-207 | pending | Search with recent-query chips |
| T-208 | pending | On-device validation: Tizen AVPlay raw-TS, webOS 6.0 webOSMedia |
| T-209 | pending | Emulator test pass (Tizen Studio TV emulator, webOS IDE) |
| T-210 | pending | Signed release pipeline (Tizen wgt profile + webOS ipk cert) |
