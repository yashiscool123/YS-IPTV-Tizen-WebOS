/* YS IPTV - Player abstraction for Tizen & webOS
   Engine priority: native platform player (AVPlay / webOSMedia) for formats
   HTML5 <video> cannot handle (raw TS, DASH, high-bitrate HLS), then HTML5.
   Engine selection mirrors PlayerAutoDetector (scheme + path-extension match). */
"use strict";

const Player = (() => {

    let videoEl = null;
    let currentEngine = "html5";
    let currentUrl = "";
    let onState = null;

    const TIZEN = typeof tizen !== "undefined";
    const WEBOS = typeof webOS !== "undefined";

    /* Detect if a stream needs the native player: raw MPEG-TS / RTMP /
       UDP multicast / .ts extension / Stalker create_link on non-TS output. */
    function needsNative(url) {
        const u = url.toLowerCase();
        if (u.startsWith("rtmp://") || u.startsWith("udp://") || u.startsWith("rtsp://")) return true;
        const path = u.split("?")[0];
        if (/\.ts($|\/)/.test(path) || /\.flv($|\/)/.test(path) || /\.mpeg($|\/)/.test(path)) return true;
        return false;
    }

    function isHls(url) {
        return /\.m3u8($|\?)/i.test(url.split("?")[0]);
    }

    function detect(url) {
        if (needsNative(url)) {
            if (TIZEN && typeof tizen.avplay !== "undefined") return "avplay";
            if (WEBOS && typeof webOSMedia !== "undefined") return "webosmedia";
        }
        return "html5";
    }

    function setCallbacks(opts) {
        if (opts && opts.onState) onState = opts.onState;
    }

    function state(msg) {
        if (onState) onState(msg);
    }

    async function play(url, opts) {
        stop();
        currentUrl = url;
        const engine = detect(url);
        currentEngine = engine;
        state("Engine: " + engine.toUpperCase());
        if (engine === "html5") {
            playHtml5(url, opts);
        } else if (engine === "avplay") {
            playAvplay(url, opts);
        } else if (engine === "webosmedia") {
            playWebosMedia(url, opts);
        }
    }

    function playHtml5(url, opts) {
        videoEl = document.getElementById("video");
        videoEl.src = url;
        videoEl.volume = (opts && opts.volume != null) ? opts.volume : 1;
        videoEl.play().catch(() => state("Playback blocked or unsupported format"));
        videoEl.onerror = () => state("HTML5 error: " + (videoEl.error ? videoEl.error.message || videoEl.error.code : "unknown"));
        videoEl.onwaiting = () => state("Buffering...");
        videoEl.onplaying = () => state("Playing (HTML5)");
        videoEl.onstalled = () => state("Stalled — retrying...");
    }

    /* Tizen AVPlay native player (tv.product API). Works on Tizen 4.0+. */
    function playAvplay(url, opts) {
        try {
            const player = tizen.avplay.getPlayer();
            const info = tizen.avplay.getPlayerInfo();
            const formats = info && info.supportedFormatList ? info.supportedFormatList : [];
            if (formats.indexOf("HLS") === -1 && isHls(url)) {
                state("AVPlay lacks HLS — falling back to HTML5");
                playHtml5(url, opts);
                return;
            }
            player.init(url);
            player.setDisplayRect(0, 0, window.innerWidth, window.innerHeight);
            player.setListener({
                onerror: (e) => state("AVPlay error: " + (e && e.msg ? e.msg : e)),
                onbufferingstart: () => state("Buffering..."),
                onbufferingcomplete: () => state("Playing (AVPlay)"),
                onplaycomplete: () => state("Playback ended")
            });
            player.prepareAsync(function () {
                player.setStreamingProperty("ADAPTIVE_INFO", JSON.stringify({ isHls: true, startPos: 0, adaptive: true }));
                player.play();
            }, function (e) { state("AVPlay prepare error: " + JSON.stringify(e)); });
        } catch (e) {
            state("AVPlay init failed — falling back to HTML5");
            playHtml5(url, opts);
        }
    }

    /* webOS TV media plugin (webOS TV 5.0+). */
    function playWebosMedia(url, opts) {
        try {
            const mediaPlayer = new webOSMedia({
                keepContextInBackground: true,
                audioType: "ALL",
                seekTo: 0,
                videoDisplay: { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight, displayMode: "letterbox" }
            });
            mediaPlayer.load(url, {
                mediaOptions: {
                    mediaType: isHls(url) ? "HLS" : (needsNative(url) ? "MEDIA_OPT_RAW" : "MEDIA_OPT_RAW"),
                    option: {
                        "appId": "com.ys.iptv.webos",
                        "acgAudioType": "ALL"
                    }
                }
            });
            mediaPlayer.on("mediaStateChanged", (stateInfo) => {
                if (stateInfo.state === "PLAYING") state("Playing (webOSMedia)");
            });
            mediaPlayer.on("error", (e) => state("webOSMedia error: " + JSON.stringify(e)));
            mediaPlayer.play(0);
        } catch (e) {
            state("webOSMedia init failed — falling back to HTML5");
            playHtml5(url, opts);
        }
    }

    function stop() {
        if (currentEngine === "avplay") {
            try { tizen.avplay.getPlayer().close(); } catch (_) {}
        }
        if (currentEngine === "html5" && videoEl) {
            videoEl.pause();
            videoEl.removeAttribute("src");
            videoEl.load();
        }
        currentUrl = "";
    }

    function pause() {
        if (currentEngine === "html5" && videoEl) videoEl.pause();
    }

    function resume() {
        if (currentEngine === "html5" && videoEl) videoEl.play();
    }

    return { detect, needsNative, play, stop, pause, resume, setCallbacks };
})();
