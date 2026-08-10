# YS IPTV — Tizen (Samsung) & webOS (LG) TV Port

Cross-platform web-app port of the [YS IPTV Android app](https://github.com/yashiscool123/YS-IPTV) for **Samsung Tizen Smart TVs** and **LG webOS Smart TVs**. Both platforms run HTML5/JavaScript web apps, so a single shared codebase (`app/`) serves both; only the thin platform manifests differ (`platforms/`).

**Version:** 1.0.0 (port skeleton / MVP) — feature parity is tracked in `KnownIssues.md` and `ToDos.md`.

---

## 📐 Architecture

```
app/                        ← shared web app (same code runs on both TVs)
├── index.html              ← 10-foot UI shell (3-column: groups / channels / player)
├── css/styles.css          ← TV styling + D-pad focus states
└── js/
    ├── app.js              ← main controller: rendering, focus, playback flow
    ├── remote.js           ← D-pad/media-key handling + Focus manager
    ├── m3u.js              ← M3U parser (port of M3uParser.kt)
    ├── xtream.js           ← Xtream Codes client + port fallback (port of candidateXtreamUrls)
    ├── stalker.js          ← Stalker MAG handshake + channels/VOD (port of establishStalkerSession)
    ├── epg.js              ← XMLTV EPG parser + now/next (port of XmlTvParser.kt)
    ├── player.js           ← engine abstraction: HTML5 → Tizen AVPlay → webOSMedia
    └── storage.js          ← IndexedDB store (port of Room DB roles)

platforms/
├── tizen/config.xml        ← Tizen web app manifest (Samsung)
└── webos/                  ← webOS app manifests (LG):
    ├── appinfo.json        ← webOS TV 5.0+ / 6.0 (IPK)
    └── manifest.json       ← webOS TV 6.0+ permissions

tools/
├── build-tizen.cmd         ← stages app/ + config.xml → tizen build-web → wgt
└── build-webos.cmd         ← stages app/ + appinfo.json → ares-package → ipk
```

---

## 🔄 Port Lineage (Android → JS)

| Android Module (YS IPTV repo) | JS Module (this repo) | Status |
| :--- | :--- | :--- |
| `M3uParser.kt` | `js/m3u.js` | ✅ Ported |
| `IptvRepository.candidateXtreamUrls` | `js/xtream.js` `candidateBases` (8080/80/25461/8000/8880/443 fallback) | ✅ Ported |
| `IptvRepository.resolveStalkerEndpointCandidates` | `js/stalker.js` `resolveEndpoints` | ✅ Ported |
| `IptvRepository.establishStalkerSession` (multi-endpoint × multi-STB model + dead-endpoint pruning) | `js/stalker.js` `handshake` | ✅ Ported |
| `UniversalPortalDetector.STB_MODELS_FALLBACK` (MAG270/250/254/322/420/520/AuraHD) | `js/stalker.js` `STB_MODELS_FALLBACK` | ✅ Ported |
| `IptvRepository.loadStalkerPlaylist` (channels, genres, profile expiry, VOD pagination) | `js/stalker.js` `getChannels/getGenres/getProfile/getVod` | ✅ Ported |
| `XmlTvParser.kt` | `js/epg.js` | ✅ Ported |
| `fastCheckConnection` (short-timeout probe) | `js/m3u.js` `probe` | ✅ Ported |
| `PlayerAutoDetector` + `PlayerActivity` | `js/player.js` (HTML5 / AVPlay / webOSMedia) | 🔶 Ported (native engines are platform-plugin hooks) |
| `PlayerPreferenceManager` (engine switch) | `js/player.js` `detect()` | 🔶 Partial |
| `VlcPlayerActivity` / external players | ❌ N/A on TV (no VLC on Tizen/webOS) | 🚫 Out of scope |
| `AppSecurityValidator` (DEX integrity / anti-hook) | ❌ Web apps can't verify DEX | 🚫 Out of scope (noted in KnownIssues) |
| `GlideConfigModule` low-RAM cache caps | `css/styles.css` (no image lib; lazy `onerror` hiding) | ✅ N/A → simplified |
| Room DB (`Channel/Playlist/VodItem/FavoriteChannel/EpgProgram`) | `js/storage.js` IndexedDB stores | ✅ Ported (MVP subset) |
| EPG auto-refresh Worker | 🔶 Manual refresh per source load | Pending (T-206) |
| Stream Recorder FGS | ❌ Not on TV | 🚫 Out of scope |
| Reminders / exact alarms | ❌ Not on TV | 🚫 Out of scope |

---

## 🚀 Features (MVP v1.0.0)

- **M3U / M3U8 playlists** — full `#EXTINF` attribute parsing (tvg-id, tvg-logo, group-title, catchup tags), remote URL loading.
- **Xtream Codes portals** — `player_api.php` live channels + categories, automatic **port fallback** (8080 → 80 → 25461 → 8000 → 8880 → 443), account expiry from `get_user_info`.
- **Stalker MAG portals** — full handshake emulation with **multi-endpoint × multi-STB-model fallback** (MAG270/250/254/322/420/520/AuraHD), token persistence, `get_profile` expiry, genre + channel loading, `create_link` playback URLs.
- **Live TV player** — engine auto-detection: HTML5 `<video>` (HLS on both TV platforms) → **Tizen AVPlay** (raw TS/DASH) → **webOSMedia** (raw TS), each with graceful fallback.
- **TV remote support** — D-pad navigation with visible focus states, OK/ENTER, Back, channel +/- and media keys, 0-9 quick channel zapping, on-screen 10-foot UI.
- **EPG strip** — XMLTV now/next lookup for the selected channel.
- **Durable storage** — IndexedDB keeps sources, channels, groups and settings across restarts; auto-activates the last active source on boot.

## 🗺️ Roadmap

See `ToDos.md` for the full backlog (VOD/series catalogs, EPG auto-refresh, favorites, source manager UI, catch-up/archive, Tizen webKit debugger support, webOS 6.0+ IPK signing, TV emulator testing).

---

## 🛠️ Building

### Prerequisites
- **Tizen:** [Tizen Studio](https://developer.tizen.org/development/tizen-studio/download) with the TV extension (includes `tizen` CLI). Create a certificate profile in *Certificate Manager* for signing.
- **webOS:** [webOS TV SDK](https://webostv.developer.lge.com/develop/tools/cli-introduction) (`ares-package` CLI) or the webOS TV IDE.

### Tizen (Samsung)
```bat
tools\build-tizen.cmd            REM unsigned wgt
tools\build-tizen.cmd MyProfile  REM signed wgt
```
Output: `build\tizen-wgt\YSIPTV.wgt` → install via Tizen Studio Device Manager (SDB) or USB dev mode.

### webOS (LG)
```bat
tools\build-webos.cmd
```
Output: `build\webos-ipk\com.ys.iptv.webos_1.0.0_all.ipk` → install via `ares-install` / webOS TV IDE / developer mode app.

### Testing without TV hardware
Both platforms provide emulators (Tizen TV Emulator in Tizen Studio; webOS TV IDE simulator). The app also runs in any desktop browser — use keyboard arrows/Enter for the remote (Back = Escape).

---

## 📦 Release History

See `CHANGELOG.md`. Release notes are created per release (`ReleaseNotes_*.md`).
