/* «Морской бой: Пираты» — интеграция с Пикабу Играми (SDK PkbSDK).
   На странице Пикабу игра получает облачное сохранение и рекламу.
   Локально, на GitHub Pages и в файле SDK не инициализируется —
   игра продолжает работать на обычном localStorage. */
(function () {
'use strict';

var sdk = null;
var CLOUD_KEY = 'save';

function loadSdkScript() {
    if (window.PkbSDK) return Promise.resolve(window.PkbSDK);
    return new Promise(function (resolve) {
        var done = false;
        function finish(v) { if (!done) { done = true; resolve(v || null); } }
        var s = document.createElement('script');
        s.src = 'https://games.pikabu.ru/sdk/sdk.js';
        s.async = true;
        s.onload = function () { finish(window.PkbSDK); };
        s.onerror = function () { finish(null); };
        setTimeout(function () { finish(window.PkbSDK); }, 7000);
        document.head.appendChild(s);
    });
}

function readSave() {
    if (!sdk || !sdk.storage) return Promise.resolve(null);
    try {
        var v = sdk.storage.get(CLOUD_KEY);
        if (v && typeof v.then === 'function') return v.then(function (r) {
            return r && typeof r === 'object' ? r : null;
        }).catch(function () { return null; });
        return Promise.resolve(v && typeof v === 'object' ? v : null);
    } catch (e) { return Promise.resolve(null); }
}

var Pkb = window.Pkb = {
    sdk: null, ready: false, inPikabu: false, playerName: '', uid: null,
    cloud: null, adShowing: false, debug: /[?&]debug\b/.test(location.search),

    init: function () {
        var self = this;
        this.initPromise = new Promise(function (resolve) {
            var done = false;
            function finish() { if (!done) { done = true; resolve(self); } }
            /* Если SDK не отвечает, игра всё равно запускается. */
            setTimeout(finish, 3500);
            loadSdkScript().then(function (P) {
                if (!P || typeof P.init !== 'function') { finish(); return null; }
                return P.init().then(function (api) {
                    if (!api) { finish(); return null; }
                    sdk = api; self.sdk = api; self.ready = true; self.inPikabu = true;
                    try {
                        var pl = api.player || {};
                        if (pl.name) self.playerName = String(pl.name);
                        if (pl.id) self.uid = String(pl.id);
                        if (api.on) api.on('userAuthorized', function (p) {
                            if (p && p.name) self.playerName = String(p.name);
                            if (p && p.id) self.uid = String(p.id);
                        });
                    } catch (e) {}
                    return readSave().then(function (cloud) {
                        self.cloud = cloud || null;
                        return null;
                    }).catch(function () {});
                }).catch(function () { finish(); });
            }).catch(function () { finish(); }).then(function () { finish(); });
        });
        return this.initPromise;
    },

    hasStorage: function () { return !!(sdk && sdk.storage); },

    saveCloud: function (data) {
        if (!sdk || !sdk.storage || !data) return;
        try { sdk.storage.set(CLOUD_KEY, data); } catch (e) {}
    },

    loadingReady: function () {
        if (sdk && sdk.gameStarted) {
            try { sdk.gameStarted(); } catch (e) {}
        }
    },
    gameplayStart: function () {},
    gameplayStop: function () {},

    /* Межстраничная реклама. cb(shown) — true, если ролик реально был. */
    showFullscreen: function (cb) {
        var self = this, done = false, timer = null;
        function end(shown) {
            if (done) return; done = true;
            if (timer) clearTimeout(timer);
            self.adShowing = false;
            try { if (window.SBApp && SBApp.game) SBApp.game.sfx.resume(); } catch (e) {}
            if (cb) cb(!!shown);
        }
        if (!sdk || !sdk.ads || !sdk.ads.fullscreen) { end(false); return; }
        self.adShowing = true;
        try { if (window.SBApp && SBApp.game) SBApp.game.sfx.pause(); } catch (e) {}
        timer = setTimeout(function () { end(false); }, 150000);
        var ad = sdk.ads.fullscreen;
        var can;
        try { can = ad.canShow(); } catch (e) { can = Promise.resolve(false); }
        Promise.resolve(can).then(function (ok) {
            if (!ok) { end(false); return; }
            return ad.show().then(function (r) { end(!!(r && r.rendered === true)); });
        }).catch(function () { end(false); });
    },

    showRewarded: function (cb) {
        var self = this, done = false, timer = null;
        function end(ok) {
            if (done) return; done = true;
            if (timer) clearTimeout(timer);
            self.adShowing = false;
            try { if (window.SBApp && SBApp.game) SBApp.game.sfx.resume(); } catch (e) {}
            if (cb) cb(!!ok);
        }
        if (!sdk || !sdk.ads || !sdk.ads.rewarded) { end(false); return; }
        self.adShowing = true;
        try { if (window.SBApp && SBApp.game) SBApp.game.sfx.pause(); } catch (e) {}
        timer = setTimeout(function () { end(false); }, 150000);
        var ad = sdk.ads.rewarded;
        var can;
        try { can = ad.canShow(); } catch (e) { can = Promise.resolve(false); }
        Promise.resolve(can).then(function (ok) {
            if (!ok) { end(false); return; }
            return ad.show().then(function (r) { end(!!(r && r.reward === true)); });
        }).catch(function () { end(false); });
    }
};

function flushQuiet() {
    try { if (sdk && sdk.storage && sdk.storage.flush) sdk.storage.flush(); } catch (e) {}
}
window.addEventListener('pagehide', flushQuiet);
document.addEventListener('visibilitychange', function () {
    if (document.hidden) flushQuiet();
});
})();
