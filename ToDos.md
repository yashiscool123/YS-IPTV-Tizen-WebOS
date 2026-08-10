# TO-DOs — YS IPTV (Tizen & webOS Port)

**Status legend:** pending / in_progress / completed / failed / cancelled
Long-lived history: `TASK_LOG.md`.

## Current Session (2026-08-10) — v1.0.0 TV Web Port Scaffold

- [x] Create shared web app codebase (`app/`) — HTML/CSS/JS 10-foot UI
- [x] Port M3U parser (`js/m3u.js`)
- [x] Port Xtream Codes client with port fallback (`js/xtream.js`)
- [x] Port Stalker handshake + channels + VOD API (`js/stalker.js`) mirroring Android `establishStalkerSession`
- [x] Port XMLTV EPG parser + now/next (`js/epg.js`)
- [x] Player engine abstraction: HTML5 → Tizen AVPlay → webOSMedia (`js/player.js`)
- [x] IndexedDB storage + auto-activate last source (`js/storage.js`, `js/app.js`)
- [x] Remote/D-pad key handling + focus manager (`js/remote.js`)
- [x] Tizen wrapper (`platforms/tizen/config.xml`) + webOS wrappers (`appinfo.json`, `manifest.json`)
- [x] Build scripts (`tools/build-tizen.cmd`, `tools/build-webos.cmd`) + app icon
- [x] Docs (README lineage map, CHANGELOG, KnownIssues, ToDos, TASK_LOG)
- [x] git init + commit + push to GitHub

## Backlog (next sessions)

- [ ] T-201 VOD Movies & Series catalog UI (Xtream + Stalker paginated)
- [ ] T-202 Source manager dialog (list / activate / delete / reorder)
- [ ] T-203 Favorites (channels + groups) persisted
- [ ] T-204 Stalker portal-issued device_id2/signature pairing
- [ ] T-205 Catch-up / archive playback (XTREAM timeshift, Stalker archive)
- [ ] T-206 EPG auto-refresh + 24h program grid
- [ ] T-207 Search with recent-query chips
- [ ] T-208 On-device validation: Tizen AVPlay raw-TS + webOS 6.0 webOSMedia
- [ ] T-209 Emulator test pass (Tizen Studio TV emulator, webOS IDE)
- [ ] T-210 Signed release pipeline (Tizen `.wgt` profile + webOS `.ipk` cert)
