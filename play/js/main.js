/* «Морской бой: Пираты» — запуск: SDK Пикабу, шрифты, ассеты, игра. */
(function () {
'use strict';

var canvas = document.getElementById('game');
var loading = document.getElementById('loading');
var loadText = document.getElementById('loading-text');

function fontsReady() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    return Promise.all([
        document.fonts.load('800 40px "Playfair Display"'),
        document.fonts.load('500 30px Lora'),
        document.fonts.load('700 20px Nunito')
    ]).catch(function () {});
}

function hideLoading() {
    if (loading) loading.classList.add('hidden');
}

function fail(msg) {
    if (loadText) loadText.textContent = msg;
}

function boot() {
    window.SBApp = window.SBApp || {};
    window.SBApp.version = SBGame.VERSION;

    /* SDK и ассеты грузим параллельно. */
    Pkb.init();
    Promise.all([Art.load(), fontsReady()]).then(function () {
        return Pkb.initPromise || Promise.resolve();
    }).then(function () {
        var game = new SBGame.Game(canvas);
        window.SBApp.game = game;

        /* Облачное сохранение: более свежее заменяет локальное. */
        if (Pkb.cloud) {
            if (SB.mergeCloud(game.prog, Pkb.cloud)) {
                game.buildScene();
                game.toast('Облачное сохранение загружено');
            } else {
                var save = game.prog.toJSON();
                if (save && save._updated) Pkb.saveCloud(save);
            }
        } else {
            var first = game.prog.toJSON();
            if (first && first._updated) Pkb.saveCloud(first);
        }

        hideLoading();
        Pkb.loadingReady();

        /* Первый жест включает WebAudio (требование браузеров). */
        var unlocked = false;
        function unlock() {
            if (unlocked) return;
            unlocked = true;
            try { game.sfx.unlock(); } catch (e) {}
            document.removeEventListener('pointerdown', unlock, true);
            document.removeEventListener('touchstart', unlock, true);
            document.removeEventListener('keydown', unlock, true);
        }
        document.addEventListener('pointerdown', unlock, true);
        document.addEventListener('touchstart', unlock, true);
        document.addEventListener('keydown', unlock, true);

        /* На смене видимости игра ставится на паузу сама (см. Game). */
        window.addEventListener('pagehide', function () {
            if (window.SBApp.game) try { SBApp.game.persist(); } catch (e) {}
        });
    }).catch(function (e) {
        if (window.console) console.error(e);
        fail('Не удалось загрузить игру. Обновите страницу.');
    });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();

})();
