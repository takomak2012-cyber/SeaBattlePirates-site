/* «Морской бой: Пираты» — стартовый экран версии для Пикабу Игр.
   Возрастная категория, условия и политика конфиденциальности до первого
   запуска. Документ открывается внутри страницы: внешних переходов нет,
   только почта поддержки. */
(function () {
'use strict';

var CONSENT_KEY = 'sbp_consent';

function $(id) { return document.getElementById(id); }

/* Игра проверяет этот флаг перед обработкой нажатий по канвасу. */
window.Pkb = window.Pkb || {};
window.Pkb.gateOpen = function () {
    var g = $('pkb-gate');
    return !!(g && g.classList.contains('active'));
};

function closeDoc(d) {
    if (d && d.parentNode) d.parentNode.removeChild(d);
}

function showDoc() {
    var d = document.createElement('div');
    d.className = 'overlay pkbgate pkb-doc active';
    d.setAttribute('role', 'dialog');
    d.setAttribute('aria-modal', 'true');
    d.innerHTML =
        '<div class="panel modal">' +
            '<button class="pkb-doc-close" type="button" aria-label="Закрыть">×</button>' +
            '<div class="pkb-doc-body" tabindex="0">' + (window.PKB_PRIVACY_HTML || '') + '</div>' +
            '<button class="btn btn-gold pkb-doc-ok" type="button">Понятно</button>' +
        '</div>';
    document.body.appendChild(d);

    var gateEl = $('pkb-gate');
    var gateWas = gateEl && gateEl.classList.contains('active');
    if (gateWas) gateEl.style.visibility = 'hidden';

    function hide() {
        if (gateEl) gateEl.style.visibility = '';
        closeDoc(d);
    }
    d.querySelector('.pkb-doc-close').addEventListener('click', hide);
    d.querySelector('.pkb-doc-ok').addEventListener('click', hide);
    d.addEventListener('click', function (e) { if (e.target === d) hide(); });
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape') hide(); });
    try { d.querySelector('.pkb-doc-close').focus({ preventScroll: true }); } catch (e) {}
}

function agreed() { try { return localStorage.getItem(CONSENT_KEY) === '1'; } catch (e) { return false; } }
function remember() { try { localStorage.setItem(CONSENT_KEY, '1'); } catch (e) {} }

function playClick() {
    try {
        if (window.SBApp && SBApp.game) {
            SBApp.game.sfx.unlock();
            SBApp.game.sfx.play('click');
        }
    } catch (e) {}
}

function gate() {
    var d = document.createElement('div');
    d.id = 'pkb-gate';
    d.className = 'overlay pkbgate';
    d.setAttribute('role', 'dialog');
    d.setAttribute('aria-modal', 'true');
    d.innerHTML =
        '<div class="panel modal">' +
            '<h2 class="ribbon"><span>Морской бой: Пираты</span></h2>' +
            '<p class="pkbgate-lead">Приключение на 20 островах: расставьте флот, сражайтесь с капитанами и боссами, улучшайте броню и пушки.</p>' +
            '<ul class="pkbgate-list">' +
                '<li><span class="pkbgate-age">6+</span><span>Возрастная категория</span></li>' +
                '<li><span class="pkbgate-age pkbgate-icon">🕹</span><span>Играйте без регистрации и покупок</span></li>' +
            '</ul>' +
            '<p class="pkbgate-legal">Игра бесплатна. Прогресс сохраняется в браузере и, на платформе Пикабу, в облаке игры. В игре показывается реклама Пикабу Игр. Внутриигровых покупок нет.</p>' +
            '<div class="modal-buttons">' +
                '<button class="btn btn-gold btn-lg" id="pkb-gate-play" type="button">Играть</button>' +
                '<div class="pkbgate-links">' +
                    '<button class="btn btn-teal btn-sm" id="pkb-gate-privacy" type="button">Политика конфиденциальности</button>' +
                    '<button class="btn btn-dark btn-sm" id="pkb-gate-support" type="button">Поддержка</button>' +
                '</div>' +
            '</div>' +
        '</div>';
    document.body.appendChild(d);

    $('pkb-gate-play').addEventListener('click', function () {
        remember();
        d.classList.remove('active');
        playClick();
    });
    $('pkb-gate-privacy').addEventListener('click', function () { showDoc(); });
    $('pkb-gate-support').addEventListener('click', function () { showDoc(); });
    return d;
}

function start() {
    var g = gate();
    if (!agreed()) g.classList.add('active');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
else start();

})();
