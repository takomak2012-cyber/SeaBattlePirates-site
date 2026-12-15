/* «Морской бой: Пираты» — игровые экраны и логика.
   Порт GameView.kt на Canvas 2D. Виртуальная ширина 1080. */
(function () {
'use strict';

var VERSION = '1.40';
var SITE_URL = 'https://takomak2012-cyber.github.io/SeaBattlePirates-site/';
var N = SB.N, FLEET = SB.FLEET;
var S_UNK = SB.S_UNK, S_MISS = SB.S_MISS, S_CRACK = SB.S_CRACK, S_HIT = SB.S_HIT;
var Res = SB.Res, Campaign = SB.Campaign, Cond = SB.Cond;
var PIF = Math.PI;
var WORLD_H = 20 * 300 + 520;
var LETTERS = 'АБВГДЕЖЗИК';
/* Kotlin ARGB (0xAARRGGBB) → CSS rgba. */
function kc(v) {
    var a = ((v >>> 24) & 255) / 255;
    return 'rgba(' + ((v >> 16) & 255) + ',' + ((v >> 8) & 255) + ',' + (v & 255) + ',' + a.toFixed(3) + ')';
}

var Scene = { MENU: 0, MAP: 1, LOC: 2, SHOP: 3, PLACE: 4, BATTLE: 5, SHARE: 6, HELP: 7, STATS: 8 };
var D_NONE = 0, D_SURR = 1, D_WIN = 2, D_LOSE = 3, D_DAILY = 4;

function Btn(id, x, y, w, h, text, color, enabled, kind, icon) {
    this.id = id; this.x = x; this.y = y; this.w = w; this.h = h;
    this.text = text || ''; this.color = color || Art.GOLD;
    this.enabled = enabled !== false; this.kind = kind || 0; this.icon = icon || ''; this.on = true;
}
Btn.prototype.hit = function (px, py) {
    return this.enabled && px >= this.x && px <= this.x + this.w && py >= this.y && py <= this.y + this.h;
};
Btn.prototype.clone = function () {
    var b = new Btn(this.id, this.x, this.y, this.w, this.h, this.text, this.color, this.enabled, this.kind, this.icon);
    b.on = this.on; return b;
};

function proj(x, y, vx, vy, life, size, color, kind, g, text) {
    return { x: x, y: y, vx: vx, vy: vy, life: life, max: life, size: size, color: color, kind: kind || 0, g: g || 0, text: text || null };
}

function Game(cv) {
    this.cv = cv;
    this.ctx = cv.getContext('2d');
    this.prog = new SB.Progress();
    this.sfx = new Sfx();
    this.vw = 1080; this.vh = 1920; this.vhFull = 1920; this.sc = 1; this.safeTop = 0;
    this.scene = Scene.MENU; this.shopReturn = Scene.MENU;
    this.time = 0; this.last = 0; this.paused = false;
    this.btns = []; this.dlgStart = 0; this.downBtn = null; this.dialog = D_NONE;
    this.parts = []; this.toastText = ''; this.toastT = 0;

    this.mapY = 0; this.scrollY = 0; this.scrollMax = 0; this.contentBottom = 0;
    this.dragging = false; this.downX = 0; this.downY = 0; this.lastY = 0; this.pressed = false;
    this.selLoc = 0;

    this.myBoard = new SB.Board();
    this.selSize = 0; this.selHoriz = true; this.hover = null; this.picked = null;
    this.pickDown = null; this.moved = false; this.badFlash = 0;
    this.pbx = 0; this.pby = 270; this.pcs = 80; this.warmIdx = 0;

    this.mode = 0; this.curK = 0; this.curLoc = 0;
    this.foeBoard = new SB.Board(); this.foeArmor = 0; this.foeGun = 0;
    this.foeName = ''; this.foeSeed = 0; this.ai = null; this.myTurn = true;
    this.target = null; this.shot = null; this.aiTimer = 0; this.over = 0;
    this.dlgDelay = 0; this.gained = 0; this.starsEarned = 0; this.starBonus = 0;
    this.battleMood = 0; this.ebx = 0; this.eby = 280; this.ecs = 80;
    this.mbx = 0; this.mby = 0; this.mcs = 50;
    this.foeX = 270; this.foeY = 100;

    this.shake = 0; this.shakeDir = 1; this.sinks = []; this.lastEnemy = null;
    this.foeHurt = 0; this.foeCheer = 0;
    this.cond = 0; this.dlgAge = 0;
    this.dailyGold = 0; this.dailyDay = 0; this.dailyChecked = false;

    this.showFps = false; this.frameDt = 0.016; this.fpsText = '';
    this.shipCache = {}; this.capCache = {};
    this.adShown = 0;

    this.sfx.musicOn = this.prog.music; this.sfx.sfxOn = this.prog.sfx;
    if (!this.myBoard.decode(this.prog.layout)) {
        this.myBoard.randomize();
        this.prog.layout = this.myBoard.encode();
    }
    this.bindInput();
    this.resize();
    var self = this;
    window.addEventListener('resize', function () { self.resize(); });
    document.addEventListener('visibilitychange', function () {
        if (document.hidden) self.pause(); else self.resume();
    });
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
}

Game.prototype.pause = function () {
    this.paused = true; this.last = 0;
    try { this.sfx.pause(); } catch (e) {}
    try { Pkb.gameplayStop(); } catch (e) {}
};
Game.prototype.resume = function () {
    this.paused = false; this.last = 0;
    try { this.sfx.resume(); } catch (e) {}
    this.dailyChecked = false;
    this.checkDaily();
    requestAnimationFrame(this.loop);
};
Game.prototype.persist = function () {
    try { this.prog.save(); } catch (e) {}
    try { Pkb.saveCloud(this.prog.toJSON()); } catch (e) {}
};

/* ---------- размеры ---------- */
Game.prototype.resize = function () {
    var winW = Math.max(280, window.innerWidth), winH = Math.max(420, window.innerHeight);
    var stageW = winW, stageH = winH;
    /* На широком экране (десктоп) держим вертикальную сцену 9:16 по центру. */
    if (stageW > stageH * 0.60) stageW = Math.round(stageH * 0.60);
    this.stageW = stageW; this.stageH = stageH;
    this.sc = stageW / 1080;
    this.vhFull = stageH / this.sc;
    this.vh = this.vhFull;
    this.safeTop = 0;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    this.dpr = dpr;
    this.cv.width = Math.round(stageW * dpr);
    this.cv.height = Math.round(stageH * dpr);
    this.cv.style.width = stageW + 'px';
    this.cv.style.height = stageH + 'px';
    this.mapY = Math.max(0, Math.min(this.mapY, Math.max(0, WORLD_H - this.vh)));
    this.buildScene();
    this.checkDaily();
};

/* ---------- ежедневная награда ---------- */
Game.prototype.checkDaily = function () {
    if (this.dailyChecked) return;
    this.dailyChecked = true;
    var r = SB.Daily.claim(this.prog);
    if (!r) return;
    this.dailyGold = r.gold; this.dailyDay = r.day;
    this.dialog = D_DAILY;
    this.buildScene();
    this.sfx.play('clang');
    this.persist();
};

/* ---------- утилиты ---------- */
function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function rf(a, b) { return a + (b - a) * Math.random(); }
Game.prototype.toast = function (s) { this.toastText = s; this.toastT = 2.4; };
Game.prototype.vibe = function (ms) {
    if (!this.prog.vib || !this.vibSupport()) return false;
    try { return navigator.vibrate(ms) !== false; } catch (e) { return false; }
};
Game.prototype.vibSupport = function () {
    try { return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function'; } catch (e) { return false; }
};
Game.prototype.nodeX = function (i) { return 540 + 290 * Math.sin(i * 0.95 + 0.3); };
Game.prototype.nodeY = function (i) { return WORLD_H - 330 - i * 300; };

Game.prototype.addBtn = function (id, x, y, w, h, text, color, enabled, kind, icon) {
    var b = new Btn(id, x, y, w, h, text, color, enabled, kind, icon);
    this.btns.push(b); return b;
};
Game.prototype.byId = function (id) {
    for (var i = 0; i < this.btns.length; i++) if (this.btns[i].id === id) return this.btns[i];
    return null;
};
Game.prototype.setScene = function (s) {
    this.scene = s; this.dialog = D_NONE; this.target = null;
    this.hover = null; this.parts.length = 0; this.sinks.length = 0;
    if (s === Scene.MAP) {
        var cur = Math.min(19, Math.floor(this.prog.done / 5));
        this.mapY = clamp(this.nodeY(cur) - this.vh * 0.55, 0, Math.max(0, WORLD_H - this.vh));
    }
    if (s === Scene.PLACE) {
        this.picked = null; this.selSize = 0; this.warmIdx = 0;
        var sizes = [4, 3, 2, 1];
        for (var i = 0; i < sizes.length; i++) if (this.myBoard.need(sizes[i]) > 0) { this.selSize = sizes[i]; break; }
        this.layoutPlace();
    }
    this.buildScene();
    this.scrollY = 0;
};

Game.prototype.buildScene = function () {
    this.btns = [];
    var self = this;
    if (this.scene === Scene.MENU) {
        var y0 = this.menuTop();
        this.addBtn('play', 140, y0, 800, 128, 'ПРИКЛЮЧЕНИЕ', Art.GREEN, true, 0, 'ic_play');
        this.addBtn('quick', 140, y0 + 150, 800, 128, 'БЫСТРЫЙ БОЙ', Art.BLUE, true, 5, '');
        this.addBtn('shop', 140, y0 + 300, 800, 128, 'УЛУЧШЕНИЯ', Art.GOLD, true, 0, 'ic_shop');
        this.addBtn('share', 140, y0 + 450, 800, 128, 'ПОДЕЛИТЬСЯ', Art.PURPLE, true, 0, 'ic_share');
        this.addBtn('help', 140, y0 + 600, 390, 128, 'КАК ИГРАТЬ', Art.GREY, true, 0, 'ic_help');
        this.addBtn('stats', 550, y0 + 600, 390, 128, 'ДОСТИЖЕНИЯ', '#B88A36', true, 6, '');
        this.addBtn('mus', 700, 26, 100, 100, '', '#4A3520', true, 3).on = this.prog.music;
        this.addBtn('sfx', 820, 26, 100, 100, '', '#4A3520', true, 2).on = this.prog.sfx;
        if (this.vibSupport()) this.addBtn('vib', 940, 26, 100, 100, '', '#4A3520', true, 4).on = this.prog.vib;
        this.addBtn('fast', 580, 26, 100, 100, '', '#4A3520', true, 5).on = this.prog.fast;
    } else if (this.scene === Scene.MAP || this.scene === Scene.HELP || this.scene === Scene.STATS) {
        this.addBtn('back', 30, 30, 110, 110, '', Art.RED, true, 1);
    } else if (this.scene === Scene.SHARE) {
        this.addBtn('back', 30, 30, 110, 110, '', Art.RED, true, 1);
        if (navigator.share) this.addBtn('sharelink', 140, 1210, 800, 120, 'ПОДЕЛИТЬСЯ', Art.BLUE);
        this.addBtn('sendlink', 140, 1330, 800, 130, 'СКОПИРОВАТЬ ССЫЛКУ', Art.GREEN);
    } else if (this.scene === Scene.LOC) {
        this.addBtn('back', 30, 30, 110, 110, '', Art.RED, true, 1);
        var ch = this.locCardH(), top = this.locCardsTop();
        for (var b = 0; b < 5; b++) {
            var k = this.selLoc * 5 + b;
            if (k <= this.prog.done) {
                var replay = k < this.prog.done;
                this.addBtn('fight' + b, 780, top + b * (ch + 20) + ch / 2 - 55, 230, 110,
                    replay ? 'ЕЩЁ РАЗ' : 'В БОЙ!', replay ? Art.BLUE : Art.GREEN);
            }
        }
    } else if (this.scene === Scene.SHOP) {
        this.addBtn('back', 30, 30, 110, 110, '', Art.RED, true, 1);
        for (var i2 = 0; i2 < 2; i2++) {
            var lvl = i2 === 0 ? this.prog.armor : this.prog.gun;
            var cost = Campaign.upCost(lvl);
            var txt = lvl >= 10 ? 'МАКСИМУМ' : 'УЛУЧШИТЬ  ' + cost;
            this.addBtn(i2 === 0 ? 'upArmor' : 'upGun', 330, this.shopY(i2) + 410, 660, 120, txt, Art.GREEN,
                lvl < 10 && this.prog.gold >= cost);
        }
        for (var i3 = 0; i3 < 2; i3++) {
            var bought = i3 === 0 ? this.prog.relicPen : this.prog.relicArm;
            var rc = i3 === 0 ? SB.Relic.COST_PEN : SB.Relic.COST_ARM;
            this.addBtn(i3 === 0 ? 'relicPen' : 'relicArm', 750, this.relicY(i3) + 24, 270, 108,
                bought ? 'КУПЛЕНО' : 'КУПИТЬ', Art.GOLD, !bought && this.prog.gold >= rc);
        }
    } else if (this.scene === Scene.PLACE) {
        this.layoutPlace();
        this.addBtn('back', 30, 30, 110, 110, '', Art.RED, true, 1);
        var by = this.pby + N * this.pcs + 90 + 150 + 30;
        this.addBtn('rot', 60, by, 470, 120, 'ПОВЕРНУТЬ', Art.BLUE, true);
        this.addBtn('rand', 550, by, 470, 120, 'СЛУЧАЙНО', Art.PURPLE, true);
        this.addBtn('clear', 60, by + 140, 470, 120, 'ОЧИСТИТЬ', Art.GREY, true);
        this.addBtn('go', 550, by + 140, 470, 120, 'В БОЙ!', Art.GREEN, this.myBoard.complete());
    } else if (this.scene === Scene.BATTLE) {
        this.layoutBattle();
        this.addBtn('back', 30, 30, 110, 110, '', Art.RED, true, 1);
        this.addBtn('mus', 30, 152, 82, 82, '', '#4A3520', true, 3).on = this.prog.music;
        if (this.mode === 0) this.addBtn('fast', 124, 152, 82, 82, '', '#4A3520', true, 5).on = this.prog.fast;
        var rpx = this.mbx + N * this.mcs + this.mcs * 0.55 + 25;
        this.addBtn('fire', rpx, this.mby, 1040 - rpx, 130, 'ОГОНЬ!', Art.RED, false);
    }
    this.dlgStart = this.btns.length;
    this.buildDialog();
};

Game.prototype.buildDialog = function () {
    var py = this.vh / 2 - 330;
    if (this.dialog === D_SURR) {
        this.addBtn('surrYes', 160, py + 340, 760, 120, 'ДА, СДАТЬСЯ', Art.RED);
        this.addBtn('dlgClose', 160, py + 480, 760, 120, 'ПРОДОЛЖИТЬ', Art.GREEN);
    } else if (this.dialog === D_WIN) {
        if (this.mode === 0) {
            this.addBtn('next', 160, py + 505, 760, 120, 'ДАЛЬШЕ', Art.GREEN);
            this.addBtn('toShop', 160, py + 645, 760, 110, 'УЛУЧШЕНИЯ', Art.GOLD);
        } else this.addBtn('toMenu', 160, py + 440, 760, 120, 'В МЕНЮ', Art.GREEN);
    } else if (this.dialog === D_LOSE) {
        if (this.mode === 0) {
            this.addBtn('retry', 160, py + 390, 760, 120, 'ЕЩЁ РАЗ', Art.GREEN);
            this.addBtn('toShop', 160, py + 530, 760, 110, 'УЛУЧШЕНИЯ', Art.GOLD);
        } else this.addBtn('toMenu', 160, py + 440, 760, 120, 'В МЕНЮ', Art.GREEN);
    } else if (this.dialog === D_DAILY) {
        this.addBtn('dlgClose', 160, py + 400, 760, 120, 'ЗАБРАТЬ', Art.GREEN);
    }
};

Game.prototype.menuTop = function () { return this.vh - 80 - 5 * 150 + 20; };
Game.prototype.shopY = function (i) { return 290 + i * 600; };
Game.prototype.relicY = function (i) { return 1540 + i * 175; };
Game.prototype.locListTop = function () { return 350; };

Game.prototype.locCardH = function () {
    var avail = this.vh - this.locListTop() - 40;
    return clamp((avail - 4 * 20) / 5, 150, 330);
};
Game.prototype.locCardsTop = function () {
    var extra = this.vh - this.locListTop() - 40 - (5 * this.locCardH() + 4 * 20);
    return this.locListTop() + (extra > 0 ? extra / 2 : 0);
};
Game.prototype.layoutPlace = function () {
    var byWidth = (1080 - 16) / 11.1;
    this.pcs = Math.max(38, Math.min(96, Math.min(byWidth, (this.vh - 190 - 760) / 10)));
    this.pbx = (1080 - N * this.pcs) / 2;
    this.pby = 270;
};
Game.prototype.layoutBattle = function () {
    var padK = 0.42;
    var byWidth = (1080 - 16) / (N + padK * 2);
    var byHeight = (this.vh - 430) / 15.8;
    this.ecs = Math.max(40, Math.min(98, Math.min(byWidth, byHeight)));
    this.mcs = this.ecs * 0.58;
    this.ebx = (1080 - N * this.ecs) / 2;
    this.eby = 280;
    this.mbx = 34 + this.mcs * 0.5;
    this.mby = this.eby + N * this.ecs + 110;
};

/* ---------- клики ---------- */
Game.prototype.click = function (id) {
    var self = this;
    if (id === 'mus') {
        this.prog.music = !this.prog.music; this.sfx.setMusic(this.prog.music);
        var bm = this.byId('mus'); if (bm) bm.on = this.prog.music; this.persist();
    } else if (id === 'sfx') {
        this.prog.sfx = !this.prog.sfx; this.sfx.setSfx(this.prog.sfx);
        var bs = this.byId('sfx'); if (bs) bs.on = this.prog.sfx; this.persist();
    } else if (id === 'vib') {
        if (!this.prog.vib) {
            this.prog.vib = true;
            if (!this.vibe(25)) {
                this.prog.vib = false;
                this.toast('Вибрация недоступна в этом браузере');
            }
        } else {
            this.prog.vib = false;
        }
        var bv = this.byId('vib'); if (bv) bv.on = this.prog.vib;
        this.persist();
    } else if (id === 'fast') {
        this.prog.fast = !this.prog.fast;
        var bf = this.byId('fast'); if (bf) bf.on = this.prog.fast;
        this.vibe(25);
    } else if (id === 'play') {
        this.setScene(Scene.MAP);
    } else if (id === 'quick') {
        this.startQuickBattle();
    } else if (id === 'shop') {
        this.shopReturn = Scene.MENU; this.setScene(Scene.SHOP);
    } else if (id === 'share') {
        this.setScene(Scene.SHARE);
    } else if (id === 'help') {
        this.setScene(Scene.HELP);
    } else if (id === 'stats') {
        this.setScene(Scene.STATS);
    } else if (id === 'sendlink') {
        this.copyLink();
    } else if (id === 'sharelink') {
        this.shareLink();
    } else if (id === 'back') {
        this.onBack();
    } else if (id === 'upArmor') {
        this.buy(true);
    } else if (id === 'upGun') {
        this.buy(false);
    } else if (id === 'relicPen') {
        this.buyRelic(true);
    } else if (id === 'relicArm') {
        this.buyRelic(false);
    } else if (id.indexOf('fight') === 0) {
        this.startCampaignBattle(this.selLoc * 5 + parseInt(id.substring(5), 10));
    } else if (id === 'rot') {
        this.selHoriz = !this.selHoriz;
    } else if (id === 'rand') {
        this.myBoard.randomize(); this.selSize = 0; this.prog.layout = this.myBoard.encode(); this.persist();
    } else if (id === 'clear') {
        this.myBoard.clearAll(); this.prog.layout = ''; this.selSize = 4; this.selHoriz = true; this.persist();
    } else if (id === 'go') {
        if (!this.myBoard.complete()) return;
        this.prog.layout = this.myBoard.encode(); this.persist();
        this.beginBattle();
    } else if (id === 'fire') {
        this.fire();
    } else if (id === 'dlgClose') {
        this.dialog = D_NONE; this.buildScene();
        if (this.scene === Scene.BATTLE && this.over !== 0) this.maybeAd();
    } else if (id === 'surrYes') {
        if (this.over === 0) this.prog.recordBattle(false, false, false);
        this.dialog = D_NONE;
        this.leaveBattle();
    } else if (id === 'next') {
        var nk = this.curK + 1;
        if (nk >= 100) this.setScene(Scene.MENU);
        else { this.selLoc = Math.floor(nk / 5); this.setScene(Scene.LOC); }
        this.maybeAd();
    } else if (id === 'retry') {
        this.startCampaignBattle(this.curK);
        this.maybeAd();
    } else if (id === 'toShop') {
        this.shopReturn = Scene.LOC; this.selLoc = this.curLoc; this.setScene(Scene.SHOP);
    } else if (id === 'toMenu') {
        this.setScene(Scene.MENU);
        this.maybeAd();
    }
};

Game.prototype.onBack = function () {
    if (this.dialog !== D_NONE) {
        if (this.dialog === D_SURR) { this.dialog = D_NONE; this.buildScene(); }
        return true;
    }
    switch (this.scene) {
        case Scene.MENU: return false;
        case Scene.MAP: case Scene.HELP: case Scene.SHARE: case Scene.STATS: this.setScene(Scene.MENU); break;
        case Scene.SHOP: this.setScene(this.shopReturn); break;
        case Scene.LOC: this.setScene(Scene.MAP); break;
        case Scene.PLACE: this.setScene(Scene.LOC); break;
        case Scene.BATTLE:
            if (this.over === 0) { this.dialog = D_SURR; this.buildScene(); }
            else this.leaveBattle();
            break;
    }
    return true;
};
Game.prototype.leaveBattle = function () {
    this.selLoc = this.curLoc;
    this.setScene(Scene.LOC);
};

Game.prototype.buy = function (armor) {
    var lvl = armor ? this.prog.armor : this.prog.gun;
    var cost = Campaign.upCost(lvl);
    if (lvl >= 10 || this.prog.gold < cost) return;
    this.prog.gold -= cost;
    if (armor) this.prog.armor = lvl + 1; else this.prog.gun = lvl + 1;
    this.sfx.play('clang');
    var y = this.shopY(armor ? 0 : 1) + 200;
    this.addP(540, y, 0, -120, 1.4, 60, Art.GOLD, 3, 0, 'УЛУЧШЕНО!');
    for (var i = 0; i < 24; i++) this.addP(540, y, rf(-400, 400), rf(-500, 100), rf(0.6, 1.1), rf(5, 10), '#FFE14D', 0, 900);
    this.persist(); this.buildScene();
};
Game.prototype.buyRelic = function (pen) {
    var bought = pen ? this.prog.relicPen : this.prog.relicArm;
    var cost = pen ? SB.Relic.COST_PEN : SB.Relic.COST_ARM;
    if (bought || this.prog.gold < cost) return;
    this.prog.gold -= cost;
    if (pen) this.prog.relicPen = true; else this.prog.relicArm = true;
    this.sfx.play('clang');
    var y = this.relicY(pen ? 0 : 1) + 80;
    this.addP(540, y, 0, -120, 1.4, 60, '#FFE14D', 3, 0, 'РЕЛИКВИЯ!');
    for (var i = 0; i < 24; i++) this.addP(540, y, rf(-400, 400), rf(-500, 100), rf(0.6, 1.1), rf(5, 10), Art.GOLD, 0, 900);
    this.persist(); this.buildScene();
};

/* ---------- запуск боёв ---------- */
Game.prototype.captainSeed = function (k) {
    var base = k * 7 + 3;
    return Campaign.isBoss(k) ? base + Campaign.bossStyle(k) * 3 + Math.floor(k / 25) : base;
};
Game.prototype.startCampaignBattle = function (k) {
    this.mode = 0; this.curK = k; this.curLoc = Math.floor(k / 5);
    this.cond = Cond.of(this.curLoc);
    this.foeArmor = Campaign.armor(k); this.foeGun = Campaign.gun(k);
    this.foeBoard = new SB.Board();
    this.foeBoard.randomize();
    this.foeBoard.armor = this.foeArmor + (this.cond === Cond.ICE ? 2 : 0);
    this.foeBoard.halo = this.cond !== Cond.FOG;
    var profile = Campaign.isBoss(k) ? Campaign.bossStyle(k) : 0;
    this.ai = new SB.Ai(Campaign.aiLevel(k), Campaign.isBoss(k) || k >= 50, profile);
    this.foeName = Campaign.name(k); this.foeSeed = this.captainSeed(k);
    this.battleMood = Campaign.locMood[this.curLoc];
    this.setScene(Scene.PLACE);
    if (this.cond !== Cond.NONE) { this.toast(Cond.info(this.cond)); this.toastT = 3.6; }
};
Game.prototype.startQuickBattle = function () {
    this.mode = 1; this.curK = -1; this.curLoc = 0; this.cond = 0;
    var lvl = Math.min(10, 1 + Math.floor(this.prog.done / 12));
    this.foeArmor = lvl; this.foeGun = lvl;
    this.foeBoard = new SB.Board(); this.foeBoard.randomize();
    this.foeBoard.armor = this.foeArmor; this.foeBoard.halo = true;
    var k = Math.floor(Math.random() * 100);
    this.ai = new SB.Ai(Math.min(10, 2 + Math.floor(this.prog.done / 15)), true, 0);
    this.foeName = Campaign.name(k); this.foeSeed = k * 7 + 3;
    this.battleMood = 2;
    this.setScene(Scene.PLACE);
    this.toast('Быстрый бой: соперник готов');
};

Game.prototype.myGun = function () { return this.prog.gun + (this.mode === 0 ? Campaign.earlyBonus(this.curK) : 0); };
Game.prototype.beginBattle = function () {
    this.myBoard.resetShots();
    this.myBoard.armor = this.prog.armor + (this.mode === 0 ? Campaign.earlyBonus(this.curK) : 0);
    if (this.mode === 0 && this.cond === Cond.ICE) this.myBoard.armor += 2;
    this.myBoard.halo = !(this.mode === 0 && this.cond === Cond.FOG);
    this.sinks.length = 0; this.lastEnemy = null; this.foeHurt = 0; this.foeCheer = 0;
    this.myBoard.blockBonus = (this.mode === 0 && this.prog.relicArm) ? SB.Relic.BONUS_ARM : 0;
    this.over = 0; this.target = null; this.shot = null; this.gained = 0;
    this.myTurn = Math.random() < 0.5;
    this.aiTimer = this.aiDelay();
    this.setScene(Scene.BATTLE);
    if (this.mode === 0 && this.cond !== Cond.NONE) { this.toast(Cond.info(this.cond)); this.toastT = 3.6; }
    try { Pkb.gameplayStart(); } catch (e) {}
};

Game.prototype.aiDelay = function () { return (this.mode === 0 && this.prog.fast) ? 0.3 : 0.9; };
Game.prototype.projDur = function () { return (this.mode === 0 && this.prog.fast) ? 0.42 : 0.75; };

Game.prototype.launch = function (atFoe, cx0, cy0) {
    var cx = cx0, cy = cy0, drift = false;
    if (this.mode === 0 && this.cond === Cond.STORM && Math.random() < 0.15) {
        var tb = atFoe ? this.foeBoard : this.myBoard;
        var cand = [];
        for (var d = 0; d < 4; d++) {
            var nx = cx + (d === 0 ? 1 : d === 1 ? -1 : 0);
            var ny = cy + (d === 2 ? 1 : d === 3 ? -1 : 0);
            if (tb.inside(nx, ny) && (tb.state[ny][nx] === S_UNK || tb.state[ny][nx] === S_CRACK)) cand.push([nx, ny]);
        }
        if (cand.length) { var c = cand[Math.floor(Math.random() * cand.length)]; cx = c[0]; cy = c[1]; drift = true; }
    }
    var sx, sy, ex, ey;
    if (atFoe) {
        sx = this.mbx + this.mcs * 5; sy = this.mby + this.mcs * 5;
        ex = this.ebx + (cx + 0.5) * this.ecs; ey = this.eby + (cy + 0.5) * this.ecs;
    } else {
        sx = this.foeX; sy = this.foeY;
        ex = this.mbx + (cx + 0.5) * this.mcs; ey = this.mby + (cy + 0.5) * this.mcs;
    }
    this.shot = { sx: sx, sy: sy, ex: ex, ey: ey, t: 0, dur: this.projDur(), atFoe: atFoe, cx: cx, cy: cy };
    this.sfx.play('shot');
    if (drift) this.addP(ex, ey - 50, 0, -90, 1.3, 40, '#BFE3FF', 3, 0, 'КАЧКА!');
    for (var i = 0; i < 10; i++) this.addP(sx, sy, rf(-120, 120), rf(-160, -20), rf(0.5, 0.9), rf(14, 28), Art.alpha('#CCCCD6', 0.7), 0, -30);
};

Game.prototype.impact = function (p) {
    if (p.atFoe) {
        if (this.mode === 0 || this.mode === 1) {
            var extra = (this.mode === 0 && this.prog.relicPen) ? SB.Relic.BONUS_PEN : 0;
            var res = this.foeBoard.shoot(p.cx, p.cy, this.myGun(), extra);
            this.resolved(true, p.cx, p.cy, res);
        }
    } else {
        var res2 = this.myBoard.shoot(p.cx, p.cy, this.foeGun);
        this.resolved(false, p.cx, p.cy, res2);
    }
};

Game.prototype.resolved = function (mine, x, y, res) {
    if (mine) this.prog.recordShot(res === Res.HIT || res === Res.SINK, res === Res.SINK);
    var b = mine ? this.foeBoard : this.myBoard;
    var s = mine ? this.ecs : this.mcs;
    var cx = (mine ? this.ebx : this.mbx) + (x + 0.5) * s;
    var cy = (mine ? this.eby : this.mby) + (y + 0.5) * s;
    this.fx(res, cx, cy, s);
    if (res === Res.SINK) {
        this.shake = Math.max(this.shake, 16);
        var last = b.sunkShips[b.sunkShips.length - 1];
        if (last) this.startSink(!mine, last);
    } else if (res === Res.HIT) this.shake = Math.max(this.shake, 10);
    else this.shake = Math.max(this.shake, 4);
    if (mine) {
        if (res === Res.HIT) this.foeHurt = 0.6;
        else if (res === Res.SINK) this.foeHurt = 0.9;
    } else {
        this.lastEnemy = [x, y];
        if (res === Res.HIT || res === Res.SINK) this.foeCheer = 0.7;
    }
    if (b.sunkShips.length === FLEET.length) { this.finish(mine); return; }
    var again = res === Res.HIT || res === Res.SINK;
    this.myTurn = mine ? again : !again;
    if (!this.myTurn) this.aiTimer = this.aiDelay();
    if (this.mode === 0 && this.cond === Cond.LAVA && res === Res.MISS && Math.random() < 0.25) this.lavaBomb(mine);
};

Game.prototype.startSink = function (onMine, cells) {
    this.sinks.push({ cells: cells, onMine: onMine, t: 0 });
    var s = onMine ? this.mcs : this.ecs;
    var bx = onMine ? this.mbx : this.ebx;
    var by = onMine ? this.mby : this.eby;
    for (var i = 0; i < cells.length; i++) {
        var c = cells[i];
        var px = bx + (c[0] + 0.5) * s, py = by + (c[1] + 0.5) * s;
        this.addP(px, py, 0, 0, 1 + i * 0.12, s * 1.5, '#FFFFFF', 2);
        for (var j = 0; j < 3; j++) this.addP(px + rf(-0.3, 0.3) * s, py + rf(-0.3, 0.3) * s, rf(-15, 15), rf(-110, -50), rf(0.8, 1.5), s * rf(0.12, 0.22), '#BFEFFF', 4);
    }
};

Game.prototype.lavaBomb = function (onMine) {
    var b = onMine ? this.myBoard : this.foeBoard;
    var cells = [];
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) if (b.state[y][x] === S_UNK) cells.push([x, y]);
    if (!cells.length) return;
    var c = cells[Math.floor(Math.random() * cells.length)];
    var res = b.shoot(c[0], c[1], 10, 1);
    var s = onMine ? this.mcs : this.ecs;
    var cx = (onMine ? this.mbx : this.ebx) + (c[0] + 0.5) * s;
    var cy = (onMine ? this.mby : this.eby) + (c[1] + 0.5) * s;
    this.fx(res, cx, cy, s);
    this.addP(cx, cy - s, 0, -110, 1.5, 38, '#FF8A3D', 3, 0, 'ЛАВОВАЯ БОМБА!');
    this.shake = Math.max(this.shake, 12);
    if (res === Res.SINK) {
        var last = b.sunkShips[b.sunkShips.length - 1];
        if (last) this.startSink(onMine, last);
    }
    if (b.sunkShips.length === FLEET.length) this.finish(!onMine);
};

Game.prototype.finish = function (win) {
    if (this.over !== 0) return;
    this.over = win ? 1 : 2;
    var perfect = this.mode === 0 && win && this.myBoard.ships.every(function (s) { return !s.sunk(); });
    this.prog.recordBattle(win, this.mode === 0 && win && Campaign.isBoss(this.curK), perfect);
    this.gained = 0; this.starsEarned = 0; this.starBonus = 0;
    if (this.mode === 0 && win) {
        var first = this.curK === this.prog.done;
        this.gained = first ? Campaign.reward(this.curK) : Math.floor(Campaign.reward(this.curK) / 2);
        var lost = this.myBoard.ships.filter(function (s) { return s.sunk(); }).length;
        this.starsEarned = lost <= 2 ? 3 : lost <= 5 ? 2 : 1;
        var prev = this.prog.starsOf(this.curK);
        if (this.starsEarned > prev) {
            for (var st = prev + 1; st <= this.starsEarned; st++) if (st >= 2) this.starBonus += 10 + Math.floor(this.curK / 2);
            this.prog.setStars(this.curK, this.starsEarned);
        }
        this.gained += this.starBonus;
        this.prog.gold += this.gained;
        if (first && this.prog.done < 100) this.prog.done++;
    } else if (this.mode === 1 && win) {
        this.gained = 30; this.prog.gold += 30;
    }
    this.persist();
    this.dlgDelay = 1.4;
    try { Pkb.gameplayStop(); } catch (e) {}
};

Game.prototype.aiFire = function () {
    if (!this.ai) return;
    var c = this.ai.next(this.myBoard);
    if (c) this.launch(false, c[0], c[1]);
};

/* ---------- эффекты ---------- */
Game.prototype.addP = function (x, y, vx, vy, life, size, color, kind, g, text) {
    if (this.parts.length >= 200) return;
    this.parts.push(proj(x, y, vx, vy, life, size, color, kind, g, text));
};
Game.prototype.fx = function (res, x, y, s) {
    var f = s / 80, i;
    if (res === Res.MISS) {
        this.sfx.play('splash'); this.vibe(14);
        for (i = 0; i < 24; i++) {
            var a = -PIF / 2 + rf(-0.9, 0.9), v = rf(300, 700) * f;
            this.addP(x, y, Math.cos(a) * v, Math.sin(a) * v, rf(0.6, 1), rf(5, 10) * f, Math.random() < 0.5 ? '#FFFFFF' : '#9BE3FF', 0, 1500 * f);
        }
        this.addP(x, y, 0, 0, 0.7, s * 0.9, '#FFFFFF', 2);
        this.addP(x, y, 0, 0, 1.0, s * 1.3, '#BFEFFF', 2);
        this.addP(x, y - s * 0.4, 0, -90, 1.0, s * 0.45, '#FFFFFF', 3, 0, 'МИМО');
    } else if (res === Res.BLOCK) {
        this.sfx.play('clang'); this.vibe(40);
        for (i = 0; i < 26; i++) {
            var a2 = rf(0, 2 * PIF), v2 = rf(300, 800) * f;
            this.addP(x, y, Math.cos(a2) * v2, Math.sin(a2) * v2, rf(0.25, 0.5), 4, '#FFF2A8', 1);
        }
        this.addP(x, y, 0, 0, 0.5, s, '#D0DCEA', 2);
        this.addP(x, y - s * 0.4, 0, -90, 1.4, s * 0.5, '#D7E3F2', 3, 0, 'БРОНЯ ВЫДЕРЖАЛА!');
    } else {
        var big = res === Res.SINK;
        this.sfx.play(big ? 'sink' : 'hit'); this.vibe(big ? 85 : 40);
        var n = big ? 50 : 28;
        for (i = 0; i < n; i++) {
            var a3 = rf(0, 2 * PIF), v3 = rf(80, 520) * f;
            var c = ['#FFE14D', '#FF8A1E', '#E53A1C'][Math.floor(Math.random() * 3)];
            this.addP(x, y, Math.cos(a3) * v3, Math.sin(a3) * v3 - 60 * f, rf(0.5, 1), rf(10, 24) * f, c, 0, 200 * f);
        }
        var splinters = big ? 8 : 4;
        for (i = 0; i < splinters; i++) {
            var a4 = rf(0, 2 * PIF), v4 = rf(120, 300) * f;
            this.addP(x, y, Math.cos(a4) * v4, Math.sin(a4) * v4 - 55 * f, rf(0.28, 0.55), rf(7, 13) * f, i % 2 ? '#8A5528' : '#C28A52', 5, 380 * f);
        }
        for (i = 0; i < 12; i++) this.addP(x + rf(-20, 20) * f, y, rf(-40, 40) * f, rf(-160, -60) * f, rf(1, 1.8), rf(18, 34) * f, Art.alpha('#555560', 0.6), 0, -20);
        for (i = 0; i < 10; i++) {
            var a5 = rf(0, 2 * PIF), v5 = rf(150, 450) * f;
            this.addP(x, y, Math.cos(a5) * v5, Math.sin(a5) * v5 - 200 * f, rf(0.6, 1), rf(4, 8) * f, '#7A4520', 0, 1400 * f);
        }
        this.addP(x, y, 0, 0, 0.5, s * 1.1, '#FFE08A', 2);
        if (big) for (i = 0; i < 3; i++) this.addP(x, y, 0, 0, 0.9 + i * 0.2, s * (1.2 + i * 0.5), '#FFFFFF', 2);
        this.addP(x, y - s * 0.4, 0, -90, 1.5, s * (big ? 0.7 : 0.5), big ? '#FFD54F' : '#FF9A3D', 3, 0, big ? 'ПОТОПЛЕН!' : 'ПОПАДАНИЕ!');
    }
};
Game.prototype.confetti = function () {
    var cols = ['#FFD54F', '#FF5252', '#40C4FF', '#69F0AE', '#E040FB'];
    for (var i = 0; i < 110; i++) this.addP(rf(0, 1080), rf(-300, -20), rf(-60, 60), rf(200, 520), rf(3, 4), rf(8, 16), cols[Math.floor(Math.random() * cols.length)], 0, 60);
};

/* ---------- обновление ---------- */
Game.prototype.update = function (dt) {
    if (this.toastT > 0) this.toastT -= dt;
    if (this.foeHurt > 0) this.foeHurt -= dt;
    if (this.foeCheer > 0) this.foeCheer -= dt;
    if (this.dialog !== D_NONE) this.dlgAge += dt;
    if (this.badFlash > 0) this.badFlash -= dt;
    var i;
    for (i = this.sinks.length - 1; i >= 0; i--) { this.sinks[i].t += dt; if (this.sinks[i].t >= 1.2) this.sinks.splice(i, 1); }
    for (i = this.parts.length - 1; i >= 0; i--) {
        var p = this.parts[i];
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.life -= dt;
        if (p.life <= 0) this.parts.splice(i, 1);
    }
    var go = this.byId('go');
    if (go) go.enabled = this.myBoard.complete() && this.dialog === D_NONE;
    if (this.scene === Scene.BATTLE) {
        var pr = this.shot;
        if (pr) {
            pr.t += dt;
            if (pr.t >= pr.dur) { this.shot = null; this.impact(pr); }
        }
        if (this.over === 0 && !this.myTurn && !this.shot && this.dialog === D_NONE) {
            this.aiTimer -= dt;
            if (this.aiTimer <= 0) { this.aiTimer = 99; this.aiFire(); }
        }
        if (this.over !== 0 && this.dialog === D_NONE) {
            this.dlgDelay -= dt;
            if (this.dlgDelay <= 0) {
                this.dialog = this.over === 1 ? D_WIN : D_LOSE;
                this.dlgAge = 0;
                this.sfx.play(this.over === 1 ? 'win' : 'lose');
                this.vibe(this.over === 1 ? 70 : 90);
                if (this.over === 1) this.confetti();
                this.buildScene();
            }
        }
        if (this.shake > 0) { this.shake = Math.max(0, this.shake - dt * 24); this.shakeDir *= -1; }
        var fb = this.byId('fire');
        if (fb) fb.enabled = this.myTurn && this.target !== null && !this.shot && this.over === 0 && this.dialog === D_NONE;
    }
};

/* ---------- ввод ---------- */
Game.prototype.bindInput = function () {
    var self = this, cv = this.cv;
    function pos(e) {
        var r = cv.getBoundingClientRect();
        return { x: (e.clientX - r.left) / self.sc, y: (e.clientY - r.top) / self.sc - self.safeTop };
    }
    function down(e) {
        if (Pkb.gateOpen()) return;
        e.preventDefault();
        var p = pos(e);
        self.downBtn = self.hitBtn(p.x, p.y);
        self.downX = p.x; self.downY = p.y; self.lastY = p.y; self.dragging = false; self.pressed = true;
        if (!self.downBtn && self.dialog === D_NONE) self.sceneDown(p.x, p.y);
        try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    }
    function move(e) {
        if (Pkb.gateOpen()) return;
        var p = pos(e);
        if (!self.downBtn && self.dialog === D_NONE) self.sceneMove(p.x, p.y);
        else {
            /* прокрутка пальцем, если тянем по пустому месту */
            if (!self.downBtn && self.dialog === D_NONE) return;
        }
    }
    function up(e) {
        self.pressed = false;
        if (Pkb.gateOpen()) return;
        var p = pos(e);
        var b = self.downBtn;
        if (b) {
            var hit = b.y < 150 ? b.hit(p.x, p.y) : b.hit(p.x, p.y + self.scrollY);
            if (hit) {
                self.sfx.play('click'); self.vibe(10); self.click(b.id);
            }
        } else if (self.dialog === D_NONE) {
            self.sceneUp(p.x, p.y);
        }
        self.downBtn = null;
    }
    cv.addEventListener('pointerdown', down, { passive: false });
    cv.addEventListener('pointermove', move, { passive: false });
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', function () { self.downBtn = null; self.pressed = false; });
    cv.addEventListener('wheel', function (e) {
        if (self.dialog !== D_NONE) return;
        var dy = e.deltaY * 0.8;
        if (self.scene === Scene.MAP) {
            self.mapY = clamp(self.mapY + dy, 0, Math.max(0, WORLD_H - self.vh));
            e.preventDefault();
        } else if (self.scrollMax > 0) {
            self.scrollY = clamp(self.scrollY + dy, 0, self.scrollMax);
            e.preventDefault();
        }
    }, { passive: false });
    cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
};

Game.prototype.hitBtn = function (x, y) {
    var from = this.dialog !== D_NONE ? this.dlgStart : 0;
    for (var i = this.btns.length - 1; i >= from; i--) {
        var b = this.btns[i];
        if (b.y < 150) { if (b.hit(x, y)) return b; }
        else if (b.hit(x, y + this.scrollY)) return b;
    }
    return null;
};
Game.prototype.cellAt = function (x, y, bx, by, cs) {
    var cx = Math.floor((x - bx) / cs), cy = Math.floor((y - by) / cs);
    return (cx >= 0 && cx < N && cy >= 0 && cy < N) ? [cx, cy] : null;
};
Game.prototype.sceneDown = function (x, y) {
    if (this.scene !== Scene.PLACE) return;
    var cy = this.pby + N * this.pcs + 90;
    if (y >= cy && y <= cy + 150) {
        var sizes = [4, 3, 2, 1];
        for (var i = 0; i < 4; i++) {
            var bx = 56 + i * 246;
            if (x >= bx && x <= bx + 230) {
                if (this.myBoard.need(sizes[i]) > 0) this.selSize = sizes[i];
                else this.toast('Все корабли этого типа уже стоят');
            }
        }
        return;
    }
    var c = this.cellAt(x, y, this.pbx, this.pby, this.pcs);
    if (!c) return;
    this.moved = false; this.pickDown = c;
    var sh = this.myBoard.shipAt(c[0], c[1]);
    if (sh) {
        this.myBoard.ships.splice(this.myBoard.ships.indexOf(sh), 1);
        this.picked = sh; this.selSize = sh.size; this.selHoriz = sh.horiz; this.hover = c;
    } else if (this.selSize > 0) this.hover = c;
};
Game.prototype.sceneMove = function (x, y) {
    if (this.scene === Scene.PLACE) {
        var c = this.cellAt(x, y, this.pbx, this.pby, this.pcs);
        if (c && this.selSize > 0 && this.hover) {
            this.hover = c;
            var pd = this.pickDown;
            if (!pd || pd[0] !== c[0] || pd[1] !== c[1]) this.moved = true;
        }
        return;
    }
    /* Карта и прокрутка двигаются только при зажатой кнопке/пальце:
       без этого карта «ползала» за обычным движением курсора. */
    if (!this.pressed) return;
    if (this.scrollMax > 0 && this.dialog === D_NONE) {
        if (Math.abs(y - this.downY) > 12) this.dragging = true;
        if (this.dragging) this.scrollY = clamp(this.scrollY - (y - this.lastY), 0, this.scrollMax);
    } else if (this.scene === Scene.MAP) {
        if (Math.abs(y - this.downY) > 20) this.dragging = true;
        if (this.dragging) this.mapY = clamp(this.mapY - (y - this.lastY), 0, Math.max(0, WORLD_H - this.vh));
    }
    this.lastY = y;
};
Game.prototype.sceneUp = function (x, y) {
    if (this.scene === Scene.MAP) {
        if (this.dragging) return;
        for (var i = 0; i < 20; i++) {
            var dx = x - this.nodeX(i), dy = y - (this.nodeY(i) - this.mapY);
            if (dx * dx + dy * dy < 150 * 150 && y > 170) {
                if (i * 5 <= this.prog.done) { this.selLoc = i; this.setScene(Scene.LOC); }
                else this.toast('Сначала пройди предыдущую локацию');
                return;
            }
        }
    } else if (this.scene === Scene.PLACE) {
        this.placeUp(x, y);
    } else if (this.scene === Scene.BATTLE) {
        if (this.mode === 0 && this.over === 0 && this.dialog === D_NONE) {
            var pr = this.shot;
            if (pr) { pr.t = pr.dur; return; }
            if (!this.myTurn) { this.aiTimer = Math.min(this.aiTimer, 0.05); return; }
        }
        if (!this.myTurn || this.over !== 0 || this.shot || this.dialog !== D_NONE) return;
        var c = this.cellAt(x, y, this.ebx, this.eby, this.ecs);
        if (!c) return;
        var st = this.foeBoard.state[c[1]][c[0]];
        if (st !== S_UNK && st !== S_CRACK) return;
        var t = this.target;
        if (t && t[0] === c[0] && t[1] === c[1]) this.fire();
        else this.target = c;
    }
};
Game.prototype.placeUp = function (x, y) {
    var h = this.hover, pk = this.picked;
    if (!h || this.selSize === 0) { this.hover = null; this.picked = null; return; }
    if (pk && !this.moved) { this.picked = null; this.hover = null; return; }
    var cell = this.cellAt(x, y, this.pbx, this.pby, this.pcs) || h;
    var gx = Math.min(cell[0], this.selHoriz ? N - this.selSize : N - 1);
    var gy = Math.min(cell[1], this.selHoriz ? N - 1 : N - this.selSize);
    var g = new SB.Ship(this.selSize, gx, gy, this.selHoriz);
    if (this.myBoard.canPlace(g)) {
        this.myBoard.ships.push(g);
        if (this.myBoard.complete()) { this.prog.layout = this.myBoard.encode(); this.persist(); }
        this.sfx.play('click');
        if (this.myBoard.need(this.selSize) <= 0) {
            this.selSize = 0;
            var sizes = [4, 3, 2, 1];
            for (var i = 0; i < sizes.length; i++) if (this.myBoard.need(sizes[i]) > 0) { this.selSize = sizes[i]; break; }
        }
    } else {
        if (pk) { this.myBoard.ships.push(pk); this.selSize = 0; }
        else this.badFlash = 1.5;
    }
    this.picked = null; this.hover = null;
    this.buildScene();
};
Game.prototype.fire = function () {
    var tg = this.target;
    if (!tg || !this.myTurn || this.shot || this.over !== 0 || this.dialog !== D_NONE) return;
    var st = this.foeBoard.state[tg[1]][tg[0]];
    if (st !== S_UNK && st !== S_CRACK) return;
    this.launch(true, tg[0], tg[1]);
    this.target = null;
    if (!this.prog.tut) { this.prog.tut = true; this.persist(); }
};
Game.prototype.copyLink = function () {
    var self = this, url = SITE_URL;
    this.copyText(url, function (ok) {
        self.toast(ok ? 'Ссылка скопирована' : 'Не удалось скопировать — ссылка на экране');
    });
};
Game.prototype.copyText = function (text, done) {
    function fallback() {
        var ok = false;
        try {
            var ta = document.createElement('textarea');
            ta.value = text; ta.setAttribute('readonly', '');
            ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
            document.body.appendChild(ta);
            ta.focus(); ta.select(); ta.setSelectionRange(0, text.length);
            ok = document.execCommand('copy');
            document.body.removeChild(ta);
        } catch (e) { ok = false; }
        done(ok);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { done(true); }, fallback);
    } else fallback();
};
Game.prototype.shareLink = function () {
    var self = this, url = SITE_URL;
    if (!navigator.share) { this.copyLink(); return; }
    navigator.share({ title: 'Морской бой: Пираты', text: 'Сыграй в «Морской бой: Пираты»!', url: url }).then(function () {
        self.toast('Спасибо!');
    }).catch(function (err) {
        if (err && err.name === 'AbortError') return;
        self.copyLink();
    });
};
Game.prototype.maybeAd = function () {
    if (this.mode !== 0 || this.prog.done < 4) return;
    if (this.prog.battlesSinceAd < 3) return;
    this.prog.battlesSinceAd = 0;
    var self = this;
    try {
        Pkb.showFullscreen(function () {
            self.last = 0;
        });
    } catch (e) {}
};

/* ================= отрисовка ================= */
Game.prototype.drawBackdrop = function () {
    var ctx = this.ctx, m = 0, hz = 0, img = 'help', dim = 0.26;
    switch (this.scene) {
        case Scene.MENU: m = 0; hz = this.vhFull * 0.5; img = 'menu'; break;
        case Scene.MAP: m = 0; hz = 0; img = 'map'; dim = 0.10; break;
        case Scene.LOC: m = Campaign.locMood[this.selLoc]; hz = this.vhFull * 0.2; img = 'loc'; dim = 0.20; break;
        case Scene.SHOP: m = 1; hz = this.vhFull * 0.25; img = 'shop'; dim = 0.24; break;
        case Scene.PLACE: m = this.battleMood; hz = this.vhFull * 0.12; img = 'place'; dim = 0.16; break;
        case Scene.BATTLE: m = this.battleMood; hz = this.vhFull * 0.1; img = 'battle'; dim = 0.20; break;
        case Scene.SHARE: m = 0; hz = this.vhFull * 0.3; img = 'menu'; break;
        default: m = 6; hz = this.vhFull * 0.15; img = 'help'; break;
    }
    Art.backdropImg(ctx, this.vw, this.vhFull, img, dim);
};

Game.prototype.updateScroll = function () {
    this.scrollMax = Math.max(0, this.contentBottom - this.vh);
    this.scrollY = clamp(this.scrollY, 0, this.scrollMax);
};

Game.prototype.drawButtons = function (from, to) {
    for (var i = from; i < to; i++) {
        var b = this.btns[i];
        Art.button(this.ctx, b, b === this.downBtn && b.enabled);
    }
};
Game.prototype.drawFixedButtons = function (from, to) {
    for (var i = from; i < to; i++) {
        var b = this.btns[i];
        if (b.y < 150) Art.button(this.ctx, b, b === this.downBtn && b.enabled);
    }
};
Game.prototype.drawScrollBar = function () {
    if (this.scrollMax <= 0) return;
    var ctx = this.ctx;
    var h = Math.max(80, this.vh * this.vh / (this.vh + this.scrollMax));
    var y = (this.scrollY / this.scrollMax) * (this.vh - h);
    ctx.fillStyle = Art.alpha('#23160C', 0.45);
    ctx.beginPath();
    if (ctx.roundRect) { ctx.roundRect(this.vw - 18, y, 14, h, 7); }
    else ctx.rect(this.vw - 18, y, 14, h);
    ctx.fill();
    ctx.fillStyle = Art.alpha(Art.GOLD, 0.8);
    ctx.beginPath();
    if (ctx.roundRect) { ctx.roundRect(this.vw - 15, y + 4, 8, h - 8, 4); }
    else ctx.rect(this.vw - 15, y + 4, 8, h - 8);
    ctx.fill();
};

Game.prototype.drawGold = function (x, y, top, bot) {
    var ctx = this.ctx;
    Art.panel(ctx, x, y, 300, 90, 40, top || '#3B6FB6', bot || '#22407A');
    Art.coin(ctx, x + 50, y + 45, 30);
    Art.text(ctx, '' + this.prog.gold, x + 95, y + 63, 48, Art.WHITE, Art.INK, 'left');
};

Game.prototype.render = function () {
    var ctx = this.ctx;
    /* Высоту содержимого знает только прошедший кадр: draw*() ниже
       выставляет contentBottom заново. Иначе прокрутка всегда была бы 0. */
    var prevBottom = this.contentBottom;
    this.contentBottom = 0;
    this.scrollMax = Math.max(0, prevBottom - this.vh);
    this.scrollY = clamp(this.scrollY, 0, this.scrollMax);
    var scrolled = this.scrollMax > 0 && this.dialog === D_NONE;
    if (scrolled) { ctx.save(); ctx.translate(0, -this.scrollY); }
    switch (this.scene) {
        case Scene.MENU: this.drawMenu(); break;
        case Scene.MAP: this.drawMap(); break;
        case Scene.LOC: this.drawLoc(); break;
        case Scene.SHOP: this.drawShop(); break;
        case Scene.PLACE: this.drawPlace(); break;
        case Scene.BATTLE: this.drawBattle(); break;
        case Scene.SHARE: this.drawShare(); break;
        case Scene.HELP: this.drawHelp(); break;
        case Scene.STATS: this.drawStats(); break;
    }
    this.drawButtons(0, this.dlgStart);
    this.drawParticles();
    if (scrolled) ctx.restore();
    if (this.dialog === D_NONE) this.drawFixedButtons(0, this.dlgStart);
    this.drawScrollBar();
    if (this.dialog !== D_NONE) {
        ctx.fillStyle = Art.alpha(Art.BLACK, 0.55);
        ctx.fillRect(0, 0, this.vw, this.vh);
        this.drawDialog();
        this.drawButtons(this.dlgStart, this.btns.length);
        this.drawParticles();
    }
    if (this.toastT > 0) {
        var a = Math.min(1, this.toastT);
        Art.panel(ctx, 90, this.vh - 200, 900, 100, 30, Art.alpha('#2A3F6B', a), Art.alpha('#16254A', a));
        Art.textFit(ctx, this.toastText, 540, this.vh - 135, 40, 840);
    }
    Art.text(ctx, 'v' + VERSION, 28, this.vh - 22, 24, Art.alpha(Art.WHITE, 0.55), null, 'left');
};

/* ---------- меню ---------- */
Game.prototype.drawGulls = function (baseY, n, spread) {
    for (var i = 0; i < n; i++) {
        var sp = 46 + i * 17;
        var x = this.vw + 80 - ((this.time * sp + i * 430) % (this.vw + 260));
        var y = baseY + i * spread + Math.sin(this.time * 1.3 + i * 2) * 14;
        Art.gull(this.ctx, x, y, 22 + i * 4, this.time + i);
    }
};
Game.prototype.drawMenu = function () {
    var ctx = this.ctx, t = this.time;
    var bob = Math.sin(t * 1.6) * 8;
    Art.panel(ctx, 60, 210, 960, 290, 42, kc(0xD23A2818), kc(0xC51A1009), '#D3A64D');
    Art.text(ctx, 'МОРСКОЙ БОЙ', 540, 285 + bob, 110, Art.WHITE, '#2A1B10');
    Art.text(ctx, 'ПИРАТЫ', 540, 430 - bob, 170, '#FFC72E', '#5A2A00');
    Art.text(ctx, '20 ОСТРОВОВ  ·  100 СРАЖЕНИЙ  ·  20 БОССОВ', 540, 482, 27, '#EADCC2', '#2A1B10', 'center');
    var y0 = this.menuTop();
    var cy = (500 + y0) / 2 + 10;
    var r = Math.min(190, (y0 - 520) / 2.3);
    var wheelR = Math.max(70, Math.min(r * 1.95, Math.min(cy - 510, y0 - cy - 20)));
    Art.wheel(ctx, 540, cy, wheelR, t * 0.6);
    Art.captain(ctx, 540, cy + bob * 0.5, Math.max(50, r), 2, t, false, -1);
    this.drawGulls(560, 3, 70);
    this.drawGold(30, 30, '#4A3520', '#2A1B10');
};

/* ---------- карта ---------- */
Game.prototype.drawMapGulls = function () {
    for (var i = 0; i < 5; i++) {
        var y = (((360 + i * 540 - this.mapY * 0.85) % 2600) + 2600) % 2600;
        if (y < 270 || y > this.vh) continue;
        var x = this.vw + 80 - ((this.time * (38 + i * 11) + i * 360) % (this.vw + 260));
        Art.gull(this.ctx, x, y + Math.sin(this.time * 1.2 + i) * 12, 20 + (i % 3) * 5, this.time + i * 0.7);
    }
};
Game.prototype.drawMap = function () {
    var ctx = this.ctx, t = this.time;
    var cur = Math.min(19, Math.floor(this.prog.done / 5));
    for (var i = 0; i < 19; i++) {
        var x0 = this.nodeX(i), y0 = this.nodeY(i) - this.mapY;
        var x1 = this.nodeX(i + 1), y1 = this.nodeY(i + 1) - this.mapY;
        if (y0 < -100 || y1 > this.vh + 100) continue;
        var mx = (x0 + x1) / 2 + (i % 2 === 0 ? 90 : -90), my = (y0 + y1) / 2;
        ctx.save();
        ctx.strokeStyle = (i < cur || (i === cur && this.prog.done >= (i + 1) * 5)) ? Art.alpha('#FFD54F', 0.95) : Art.alpha(Art.WHITE, 0.8);
        ctx.lineWidth = 14; ctx.lineCap = 'round'; ctx.setLineDash([34, 26]);
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(mx, my, x1, y1); ctx.stroke();
        ctx.restore();
    }
    for (var j = 0; j < 20; j++) {
        var x = this.nodeX(j), y = this.nodeY(j) - this.mapY;
        if (y < -250 || y > this.vh + 250) continue;
        var unlocked = j * 5 <= this.prog.done;
        var picY = y - 18;
        if (!Art.islandPic(ctx, j, x, picY, 112)) {
            var mm = Art.MOODS[Campaign.locMood[j]];
            var g = ctx.createLinearGradient(x - 100, picY - 100, x + 100, picY + 100);
            g.addColorStop(0, mm.seaTop); g.addColorStop(1, mm.seaBot);
            ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, picY, 112, 0, 7); ctx.fill();
        }
        if (!unlocked) {
            ctx.fillStyle = Art.alpha('#0B111C', 0.45); ctx.beginPath(); ctx.arc(x, picY, 114, 0, 7); ctx.fill();
            ctx.fillStyle = Art.alpha('#0B111C', 0.88); ctx.beginPath(); ctx.arc(x + 84, picY + 84, 42, 0, 7); ctx.fill();
            ctx.strokeStyle = Art.alpha('#E8B44A', 0.7); ctx.lineWidth = 4;
            ctx.beginPath(); ctx.arc(x + 84, picY + 84, 42, 0, 7); ctx.stroke();
            Art.lock(ctx, x + 84, picY + 84, 26);
        }
        var dn = clamp(this.prog.done - j * 5, 0, 5);
        var bc = dn >= 5 ? Art.GREEN : (unlocked ? Art.GOLD : Art.GREY);
        var br = 46 + (j === cur ? Math.sin(t * 4) * 4 : 0);
        ctx.fillStyle = bc; ctx.beginPath(); ctx.arc(x - 105, y - 80, br, 0, 7); ctx.fill();
        ctx.strokeStyle = Art.INK; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(x - 105, y - 80, br, 0, 7); ctx.stroke();
        Art.text(ctx, '' + (j + 1), x - 105, y - 64, 46, Art.WHITE, Art.INK);
        Art.textFit(ctx, Campaign.locNames[j], x, y + 152, 38, 520);
        if (unlocked) {
            var st = this.prog.starsSum(j);
            Art.star(ctx, x + 112, y - 98, 23, st >= 15 ? '#FFD54F' : (st > 0 ? '#E0C060' : '#7A6A50'));
            Art.text(ctx, st + '/15', x + 112, y - 56, 30, Art.WHITE, Art.INK, 'center', 5);
        }
        Art.skull(ctx, x - 96, picY + 84, 30);
        for (var d = 0; d < 5; d++) {
            ctx.fillStyle = d < dn ? '#FFD54F' : Art.alpha('#16305C', 0.6);
            ctx.beginPath(); ctx.arc(x - 80 + d * 40, y + 188, 13, 0, 7); ctx.fill();
        }
        if (j === cur) {
            ctx.save(); ctx.translate(x + 175, y + 40); ctx.rotate((-20 + Math.sin(t * 1.5) * 4) * Math.PI / 180);
            Art.ship(ctx, 3, 56, t, false, false, false);
            Art.shipMotion(ctx, 3, 56, t, false);
            ctx.restore();
        }
    }
    this.drawMapGulls();
    Art.titleBanner(ctx, 'КАРТА ПРИКЛЮЧЕНИЙ', 28, 58, 700, 132, 54);
    this.drawGold(760, 40, '#4A3520', '#2A1B10');
};

/* ---------- локация ---------- */
Game.prototype.drawLoc = function () {
    var ctx = this.ctx, t = this.time;
    this.drawGold(760, 40);
    Art.titleBanner(ctx, Campaign.locNames[this.selLoc], 52, 160, 670, 104, 66);
    Art.text(ctx, 'Локация ' + (this.selLoc + 1) + ' из 20', 540, 272, 40, Art.WHITE, Art.INK);
    var cd = Cond.of(this.selLoc);
    if (cd !== Cond.NONE) Art.textFit(ctx, Cond.info(cd), 540, 322, 32, 980, '#FFE08A', Art.INK);
    else Art.text(ctx, 'Цена победы — золото и новый враг', 540, 322, 32, '#E6F2FF', Art.INK, 'center');
    var ch = this.locCardH(), top = this.locCardsTop();
    for (var b = 0; b < 5; b++) {
        var k0 = this.selLoc * 5 + b, y = top + b * (ch + 20);
        var open = k0 <= this.prog.done, boss = Campaign.isBoss(k0);
        Art.panel(ctx, 40, y, 1000, ch, 36,
            boss ? kc(0xF25A1E1E) : kc(0xF23A2A18), boss ? kc(0xF23A1010) : kc(0xF2241708), boss ? kc(0xFF22080A) : kc(0xFF241708));
        var capX = 40 + ch * 0.5 + 10, capY = y + ch * 0.5 - 6, capR = ch * 0.34;
        Art.captain(ctx, capX, capY, capR, this.captainSeed(k0), t, false, Campaign.portraitFor(k0));
        if (boss) Art.bossSeal(ctx, capX, capY, capR, t);
        var tx = 40 + ch + 30, tw = Math.max(220, 760 - tx);
        Art.textFit(ctx, Campaign.name(k0), tx, y + ch * 0.32, boss ? 48 : 44, tw,
            boss ? '#FFD36A' : Art.WHITE, Art.INK, 'left');
        Art.text(ctx, 'Броня ' + Campaign.armor(k0) + '   Пушки ' + Campaign.gun(k0), tx, y + ch * 0.58, 32, '#EADCC2', Art.INK, 'left');
        Art.coin(ctx, tx + 20, y + ch * 0.8, 20);
        Art.text(ctx, '+' + Campaign.reward(k0), tx + 50, y + ch * 0.8 + 12, 36, Art.GOLD, '#5A2A00', 'left');
        if (boss) Art.textFit(ctx, 'БОСС · ' + Campaign.bossRole(k0), tx + 340, y + ch * 0.8 + 12, 31, 470, '#FFC56B', Art.INK, 'left');
        if (!open) {
            ctx.fillStyle = Art.alpha('#0A1530', 0.55);
            ctx.beginPath();
            if (ctx.roundRect) { ctx.roundRect(40, y, 1000, ch, 36); }
            else ctx.rect(40, y, 1000, ch);
            ctx.fill();
            Art.lock(ctx, 920, y + ch / 2, 48);
        } else if (k0 < this.prog.done) {
            Art.check(ctx, 750, y + ch / 2, 28);
            var st = this.prog.starsOf(k0);
            for (var i = 0; i < 3; i++) Art.star(ctx, tx + 215 + i * 40, y + ch * 0.8, 16, i < st ? '#FFD54F' : '#5A5046');
        }
    }
};

/* ---------- магазин ---------- */
Game.prototype.drawShop = function () {
    var ctx = this.ctx;
    Art.titleBanner(ctx, 'УЛУЧШЕНИЯ', 52, 160, 670, 104, 70);
    this.drawGold(760, 40);
    for (var i = 0; i < 2; i++) {
        var y = this.shopY(i), lvl = i === 0 ? this.prog.armor : this.prog.gun;
        Art.panel(ctx, 40, y, 1000, 560, 40, kc(0xF2362415), kc(0xF2221609), '#0F0903');
        if (i === 0) Art.shield(ctx, 185, y + 190, 100); else Art.cannonIcon(ctx, 185, y + 190, 90);
        Art.text(ctx, i === 0 ? 'БРОНЯ' : 'ПУШКИ', 330, y + 100, 70, Art.GOLD, '#5A2A00', 'left');
        var desc = i === 0
            ? 'Броня выдерживает попадание: на корабле появляется трещина, а второй выстрел точно пробьёт. Шанс выдержать: ' + (9 * lvl) + '%'
            : 'Пушки пробивают броню: каждый уровень снимает 8% шанса блока. Сейчас снимает: ' + (8 * lvl) + '%';
        var lines = Art.wrap(ctx, desc, 650, 31).slice(0, 4), ty = y + 150;
        for (var li = 0; li < lines.length; li++) {
            Art.text(ctx, lines[li], 330, ty, 31, Art.WHITE, Art.INK, 'left');
            ty += 38;
        }
        for (var s = 0; s < 10; s++) {
            var on = s < lvl;
            ctx.fillStyle = on ? '#FFC72E' : Art.alpha('#3A2410', 0.9);
            ctx.beginPath();
            if (ctx.roundRect) { ctx.roundRect(330 + s * 67, y + 320, 60, 40, 12); }
            else ctx.rect(330 + s * 67, y + 320, 60, 40);
            ctx.fill();
        }
        Art.text(ctx, 'Уровень ' + lvl + ' / 10', 330, y + 395, 34, Art.WHITE, Art.INK, 'left');
    }
    Art.text(ctx, 'РЕЛИКВИИ', 540, 1498, 40, Art.GOLD, '#3A2410');
    var rn = ['КОМПАС КОРСАРА', 'КИРАСА ИЗ ЧЕШУИ'];
    var rd = ['+6% к шансу пробить броню · 1500', '+6% к шансу выдержать попадание · 2500'];
    var rb = [this.prog.relicPen, this.prog.relicArm];
    for (var r = 0; r < 2; r++) {
        var ry = this.relicY(r);
        Art.panel(ctx, 40, ry, 1000, 155, 30, kc(0xF2362415), kc(0xF2221609), '#0F0903');
        Art.text(ctx, rn[r], 80, ry + 58, 38, rb[r] ? '#7BE08A' : Art.GOLD, '#3A2410', 'left');
        Art.text(ctx, rd[r], 80, ry + 110, 30, '#EADCC2', '#3A2410', 'left');
    }
    Art.textFit(ctx, 'Золото — награда за победы. Реликвии работают в приключении', 540, this.relicY(1) + 215, 32, 960, '#E6F2FF');
    this.contentBottom = this.relicY(1) + 245;
};

/* ---------- расстановка ---------- */
Game.prototype.curGhost = function () {
    var h = this.hover;
    if (!h || this.selSize === 0) return null;
    var gx = Math.min(h[0], this.selHoriz ? N - this.selSize : N - 1);
    var gy = Math.min(h[1], this.selHoriz ? N - 1 : N - this.selSize);
    return new SB.Ship(this.selSize, gx, gy, this.selHoriz);
};
Game.prototype.drawPlace = function () {
    var ctx = this.ctx, t = this.time;
    this.layoutPlace();
    Art.text(ctx, 'РАССТАВЬ ФЛОТ', 590, 100, 70, Art.WHITE, Art.INK);
    Art.textFit(ctx, 'Враг: ' + this.foeName, 590, 160, 38, 760, '#E6F2FF');
    this.drawBoard(this.myBoard, this.pbx, this.pby, this.pcs, true, false, Art.MOODS[this.battleMood]);
    var g = this.curGhost();
    if (g) {
        var ok = this.myBoard.canPlace(g);
        var cells = g.cells();
        for (var i = 0; i < cells.length; i++) {
            var c = cells[i];
            if (!this.myBoard.inside(c[0], c[1])) continue;
            ctx.fillStyle = Art.alpha(ok ? '#3DDC6B' : '#FF4B3E', 0.45);
            ctx.fillRect(this.pbx + c[0] * this.pcs, this.pby + c[1] * this.pcs, this.pcs, this.pcs);
        }
        ctx.globalAlpha = 0.75;
        this.drawShipAt(g.size, g.x, g.y, g.horiz, this.pbx, this.pby, this.pcs, false, false);
        ctx.globalAlpha = 1;
    }
    if (this.badFlash > 0) {
        this.badFlash -= this.frameDt;
        Art.text(ctx, 'Сюда нельзя: корабли не должны касаться!', 540, this.pby - 70, 34, '#FF8A80', Art.INK);
    }
    var cy = this.pby + N * this.pcs + 90;
    var sizes = [4, 3, 2, 1];
    for (var j = 0; j < 4; j++) {
        var s = sizes[j], x = 56 + j * 246, rem = this.myBoard.need(s), sel = s === this.selSize;
        Art.panel(ctx, x, cy, 230, 150, 30, sel ? '#FFC72E' : '#3B6FB6', sel ? '#E08A00' : '#22407A', sel ? '#5A2A00' : Art.INK);
        ctx.save(); ctx.translate(x + 115 - s * 17, cy + 30);
        Art.ship(ctx, s, 34, t, false, false, false);
        Art.shipMotion(ctx, s, 34, t, false);
        ctx.restore();
        Art.text(ctx, '×' + rem, x + 115, cy + 128, 44, rem > 0 ? Art.WHITE : '#9FB4D6', Art.INK);
    }
};

/* ---------- бой ---------- */
Game.prototype.drawBattle = function () {
    var ctx = this.ctx, t = this.time;
    this.layoutBattle();
    var rpx = this.mbx + N * this.mcs + this.mcs * 0.55 + 25;
    var fb = this.byId('fire');
    if (fb) { fb.x = rpx; fb.y = this.mby; fb.w = 1040 - rpx; }
    var m = Art.MOODS[this.battleMood] || Art.MOODS[0];
    var ox = 0, oy = Math.sin(t * 2) * 3;
    if (this.foeHurt > 0) ox = Math.sin(t * 70) * 8 * Math.min(1, this.foeHurt / 0.9);
    if (this.foeCheer > 0) oy -= Math.abs(Math.sin(this.foeCheer / 0.7 * PIF * 2)) * 16;
    if (this.over === 2) oy -= Math.abs(Math.sin(t * 7)) * 14;
    var bossEnemy = this.mode === 0 && Campaign.isBoss(this.curK);
    Art.captain(ctx, this.foeX + ox, this.foeY + oy, 52, this.foeSeed, t, false,
        this.mode === 0 ? Campaign.portraitFor(this.curK) : -1);
    var tintA = this.foeHurt > 0 ? 0.38 * Math.min(1, this.foeHurt / 0.9) : (this.over === 1 ? 0.30 : 0);
    if (tintA > 0) {
        ctx.fillStyle = Art.alpha(this.over === 1 ? '#2A3342' : '#E53935', tintA);
        ctx.beginPath(); ctx.arc(this.foeX + ox, this.foeY + oy + 4, 62, 0, 7); ctx.fill();
    }
    if (bossEnemy) Art.bossSeal(ctx, this.foeX + ox, this.foeY + oy, 52, t);
    var isBoss = bossEnemy;
    Art.textFit(ctx, this.foeName, 350, 85, 40, 400, isBoss ? '#FFD36A' : Art.WHITE, Art.INK, 'left');
    Art.text(ctx, 'Броня ' + this.foeArmor + '   Пушки ' + this.foeGun, 350, 132, 32, '#EADCC2', Art.INK, 'left');
    if (this.mode === 0) {
        var tags = [];
        if (isBoss) tags.push('БОСС: ' + Campaign.bossRole(this.curK));
        if (this.cond !== Cond.NONE) tags.push(Cond.title(this.cond) + ' · ' + Cond.badge(this.cond));
        if (tags.length) Art.textFit(ctx, tags.join('  |  '), 350, 172, 27, 390, isBoss ? '#FFD36A' : '#FFE08A', Art.INK, 'left');
    }
    this.drawGold(760, 40);
    var pulse = 1 + Math.sin(t * 5) * 0.04;
    var banner = this.over === 1 ? 'ПОБЕДА!' : this.over === 2 ? 'ПОРАЖЕНИЕ' :
        (!this.myTurn ? 'Ход соперника...' : (this.shot ? 'Огонь!' : (this.target === null ? 'ВАШ ХОД — выбери клетку' : 'Нажми ОГОНЬ!')));
    Art.text(ctx, banner, 540, 215, 44 * (this.myTurn ? pulse : 1), this.myTurn ? '#FFE14D' : '#FFB3A8', Art.INK);
    var sx = this.shake > 0 ? Math.sin(t * 60) * this.shake * this.shakeDir : 0;
    ctx.save(); ctx.translate(sx, 0);
    this.drawBoard(this.foeBoard, this.ebx, this.eby, this.ecs, false, true, m);
    this.drawBoard(this.myBoard, this.mbx, this.mby, this.mcs, true, false, m);
    var tg = this.target;
    if (tg && this.myTurn) Art.crosshair(ctx, this.ebx + (tg[0] + 0.5) * this.ecs, this.eby + (tg[1] + 0.5) * this.ecs, this.ecs, t);
    Art.text(ctx, 'ВАШ ФЛОТ', this.mbx + N * this.mcs / 2, this.mby - this.mcs * 0.62 - 6, 30, Art.WHITE, Art.INK);
    Art.text(ctx, 'Флот врага:', rpx + (1040 - rpx) / 2, this.mby + 200, 34, Art.WHITE, Art.INK);
    for (var i = 0; i < 4; i++) {
        var s = [4, 3, 2, 1][i];
        var total = 0;
        for (var f = 0; f < FLEET.length; f++) if (FLEET[f] === s) total++;
        var sunk = 0;
        for (var q = 0; q < this.foeBoard.sunkShips.length; q++) if (this.foeBoard.sunkShips[q].length === s) sunk++;
        var yy = this.mby + 235 + i * 62;
        ctx.save(); ctx.translate(rpx + 10, yy);
        Art.ship(ctx, s, 30, t, true, false, false);
        Art.shipMotion(ctx, s, 30, t, true);
        ctx.restore();
        Art.text(ctx, '×' + (total - sunk), rpx + 160, yy + 36, 40, total - sunk > 0 ? Art.WHITE : '#8FA3C7', Art.INK, 'left');
    }
    var alive = 0;
    for (var a = 0; a < this.myBoard.ships.length; a++) if (!this.myBoard.ships[a].sunk()) alive++;
    Art.text(ctx, 'Ваши корабли: ' + alive + '/10', rpx + (1040 - rpx) / 2, this.mby + N * this.mcs + 10, 30, Art.WHITE, Art.INK);
    ctx.restore();
    if (this.mode === 0 && this.curK === 0 && this.prog.done === 0 && !this.prog.tut && this.over === 0 && this.target === null && this.myTurn && !this.shot) {
        Art.arrowDown(ctx, this.ebx + 5.5 * this.ecs, this.eby + 4.2 * this.ecs, 46, t);
    }
    var pr = this.shot;
    if (pr) {
        var u = clamp(pr.t / pr.dur, 0, 1);
        var px = pr.sx + (pr.ex - pr.sx) * u;
        var py = pr.sy + (pr.ey - pr.sy) * u - 4 * 260 * u * (1 - u);
        Art.projectileTrail(ctx, px, py, pr.sx, pr.sy, u);
        Art.ball(ctx, px, py, 15 * (1 + 0.7 * Math.sin(u * PIF)));
        if (pr.t < 0.12) {
            var fa = 1 - pr.t / 0.12;
            ctx.fillStyle = Art.alpha(Art.WHITE, fa);
            ctx.beginPath(); ctx.arc(pr.sx, pr.sy, 20 * (1 + 0.5 * fa), 0, 7); ctx.fill();
            ctx.fillStyle = Art.alpha('#FFE14D', 0.7 * fa);
            ctx.beginPath(); ctx.arc(pr.sx, pr.sy, 34 * fa, 0, 7); ctx.fill();
        }
    }
};

/* ---------- корабль на поле ---------- */
Game.prototype.drawShipAt = function (size, x, y, horiz, bx, by, cs, foe, sunk, u) {
    var ctx = this.ctx, t = this.time;
    ctx.save();
    var phase = t * 2 + x * 0.7 + y * 1.3;
    var bobY = (!sunk && this.scene === Scene.BATTLE) ? Math.sin(phase) * cs * 0.018 : 0;
    var sinkY = (sunk && u !== undefined) ? u * cs * 0.16 : 0;
    if (horiz) ctx.translate(bx + x * cs, by + y * cs + bobY + sinkY);
    else { ctx.translate(bx + (x + 1) * cs, by + y * cs + bobY + sinkY); ctx.rotate(PIF / 2); }
    var cxm = size * cs / 2;
    if (sunk && u !== undefined) {
        var sgn = (x + y) % 2 === 0 ? 1 : -1;
        var wob = Math.sin(u * PIF * 3) * (1 - u) * 4;
        ctx.translate(cxm, cs / 2); ctx.rotate((sgn * 8 * u + wob) * PIF / 180); ctx.translate(-cxm, -cs / 2);
        var dip = 1 - 0.12 * u;
        ctx.translate(cxm, cs / 2); ctx.scale(dip, dip); ctx.translate(-cxm, -cs / 2);
        ctx.globalAlpha = 1 - u;
        Art.ship(ctx, size, cs, t, foe, false, false);
        ctx.globalAlpha = u;
        Art.ship(ctx, size, cs, t, foe, true, false);
        ctx.globalAlpha = 1;
    } else {
        if (sunk) {
            ctx.translate(cxm, cs / 2); ctx.rotate(((x + y) % 2 === 0 ? 5 : -5) * PIF / 180); ctx.translate(-cxm, -cs / 2);
        } else if (this.scene === Scene.BATTLE) {
            ctx.translate(cxm, cs / 2); ctx.rotate(Math.sin(phase * 0.8) * 0.014); ctx.translate(-cxm, -cs / 2);
        }
        Art.ship(ctx, size, cs, t + x * 0.7 + y * 1.3, foe, sunk, false);
        if (!sunk) Art.shipMotion(ctx, size, cs, t + x * 0.7 + y * 1.3, foe);
    }
    ctx.restore();
};

/* ---------- поле ---------- */
Game.prototype.drawBoard = function (b, bx, by, cs, own, foe, m) {
    var ctx = this.ctx, t = this.time;
    var pad = cs * 0.42, side = N * cs;
    Art.panel(ctx, bx - pad, by - pad, side + pad * 2, side + pad * 2, 24, '#FFFBEA', '#F3E6BE', '#7A4520');
    ctx.strokeStyle = Art.alpha('#4A90D9', 0.35); ctx.lineWidth = 1.5;
    var gx = bx - pad + 12;
    while (gx < bx + side + pad - 8) {
        ctx.beginPath(); ctx.moveTo(gx, by - pad + 8); ctx.lineTo(gx, by + side + pad - 8); ctx.stroke();
        gx += cs / 2;
    }
    var gy = by - pad + 12;
    while (gy < by + side + pad - 8) {
        ctx.beginPath(); ctx.moveTo(bx - pad + 8, gy); ctx.lineTo(bx + side + pad - 8, gy); ctx.stroke();
        gy += cs / 2;
    }
    for (var i = 0; i < N; i++) {
        Art.text(ctx, LETTERS.charAt(i), bx + (i + 0.5) * cs, by - pad * 0.30, cs * 0.36, '#2C4F9E', Art.WHITE);
        Art.text(ctx, '' + (i + 1), bx - pad * 0.5, by + (i + 0.5) * cs + cs * 0.13, cs * 0.34, '#2C4F9E', Art.WHITE);
    }
    ctx.save();
    ctx.beginPath();
    if (ctx.roundRect) { ctx.roundRect(bx, by, side, side, 12); }
    else ctx.rect(bx, by, side, side);
    ctx.clip();
    var wg = ctx.createLinearGradient(0, by, 0, by + side);
    wg.addColorStop(0, Art.mix(m.seaTop, Art.WHITE, 0.10));
    wg.addColorStop(1, Art.mix(m.seaBot, '#2A8FD0', 0.40));
    ctx.fillStyle = wg; ctx.fillRect(bx, by, side, side);
    var glx = bx + side * 0.62;
    var sg = ctx.createLinearGradient(glx - side * 0.5, 0, glx + side * 0.5, 0);
    sg.addColorStop(0, Art.alpha('#FFF3C4', 0.13));
    sg.addColorStop(0.5, Art.alpha('#FFF3C4', 0.05));
    sg.addColorStop(1, Art.alpha('#FFF3C4', 0.01));
    ctx.fillStyle = sg; ctx.fillRect(bx, by, side, side);
    ctx.fillStyle = Art.alpha(Art.WHITE, 0.18);
    ctx.fillRect(bx, by, side, cs * 0.18);
    ctx.fillRect(bx, by + side - cs * 0.18, side, cs * 0.18);
    ctx.fillRect(bx, by, cs * 0.18, side);
    ctx.fillRect(bx + side - cs * 0.18, by, cs * 0.18, side);
    ctx.strokeStyle = Art.alpha(Art.WHITE, 0.30); ctx.lineWidth = 1.5;
    for (var k = 0; k <= N; k++) {
        ctx.beginPath(); ctx.moveTo(bx + k * cs, by); ctx.lineTo(bx + k * cs, by + side); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(bx, by + k * cs); ctx.lineTo(bx + side, by + k * cs); ctx.stroke();
    }
    ctx.strokeStyle = Art.alpha(Art.WHITE, 0.34); ctx.lineWidth = 2.2;
    for (var layer = 0; layer < 4; layer++) {
        var amp = cs * (0.05 + layer * 0.032), freq = 0.04 + layer * 0.026, speed = 1 + layer * 0.4;
        ctx.strokeStyle = Art.alpha(Art.WHITE, (0.08 + layer * 0.075) * (1 - layer * 0.10));
        var wy = by + (layer + 0.5) * side / 4;
        ctx.beginPath(); ctx.moveTo(bx, wy);
        for (var xx = bx; xx <= bx + side; xx += 14) ctx.lineTo(xx, wy + Math.sin(xx * freq + t * speed + layer * 1.3) * amp);
        ctx.stroke();
    }
    ctx.restore();
    if (own) {
        for (var si = 0; si < b.ships.length; si++) {
            var sh = b.ships[si];
            if (!sh.sunk()) this.drawShipAt(sh.size, sh.x, sh.y, sh.horiz, bx, by, cs, false, false);
        }
    }
    for (var sc = 0; sc < b.sunkShips.length; sc++) {
        var cells = b.sunkShips[sc];
        var mx = 10, my = 10;
        for (var ci = 0; ci < cells.length; ci++) { mx = Math.min(mx, cells[ci][0]); my = Math.min(my, cells[ci][1]); }
        var horiz = cells.length === 1 || cells[0][1] === cells[1][1];
        ctx.strokeStyle = Art.alpha(Art.WHITE, 0.55); ctx.lineWidth = 3;
        ctx.beginPath();
        if (ctx.roundRect) {
            ctx.roundRect(bx + mx * cs - 4, by + my * cs - 4,
                (horiz ? cells.length : 1) * cs + 8, (horiz ? 1 : cells.length) * cs + 8, cs * 0.4);
        } else ctx.rect(bx + mx * cs - 4, by + my * cs - 4,
            (horiz ? cells.length : 1) * cs + 8, (horiz ? 1 : cells.length) * cs + 8);
        ctx.stroke();
        var su = -1;
        for (var sa = 0; sa < this.sinks.length; sa++) {
            if (this.sinks[sa].cells === cells) { su = clamp(this.sinks[sa].t / 1.2, 0, 1); break; }
        }
        this.drawShipAt(cells.length, mx, my, horiz, bx, by, cs, foe, true, su < 0 ? undefined : su);
        if (su < 0) {
            var wcx = bx + (mx + (horiz ? cells.length * 0.5 : 0.5)) * cs;
            var wcy = by + (my + (horiz ? 0.5 : cells.length * 0.5)) * cs;
            Art.wreckDebris(ctx, wcx, wcy, cs, mx * 7 + my * 13 + cells.length, t);
        }
    }
    for (var yy = 0; yy < N; yy++) for (var xx2 = 0; xx2 < N; xx2++) {
        var cx = bx + (xx2 + 0.5) * cs, cy = by + (yy + 0.5) * cs;
        var st = b.state[yy][xx2];
        if (st === S_MISS) Art.ripple(ctx, cx, cy, cs, t + xx2 + yy);
        else if (st === S_CRACK) Art.crackPlate(ctx, bx + xx2 * cs, by + yy * cs, cs, t + xx2 + yy);
        else if (st === S_HIT) {
            var ht = t + xx2 * 0.4 + yy;
            if (own && b.shipAt(xx2, yy)) Art.hullDamage(ctx, cx, cy, cs, ht);
            else Art.hitScorch(ctx, cx, cy, cs, ht);
            Art.flame(ctx, cx, cy, cs * 0.32, t, xx2 * 7 + yy);
            var sp = (t * 0.55 + (xx2 * 7 + yy) * 0.37) % 1;
            ctx.fillStyle = Art.alpha('#3A3A46', 0.30 * (1 - sp));
            ctx.beginPath();
            ctx.arc(cx + Math.sin(t * 1.6 + xx2 + yy) * cs * 0.08, cy - cs * (0.32 + 0.55 * sp), cs * (0.10 + 0.16 * sp), 0, 7);
            ctx.fill();
        }
    }
    var le = this.lastEnemy;
    if (own && le && this.scene === Scene.BATTLE && this.over === 0) {
        var pu = 0.5 + 0.5 * Math.sin(t * 6);
        ctx.strokeStyle = Art.alpha('#FFE14D', 0.55 + 0.4 * pu); ctx.lineWidth = cs * 0.09;
        ctx.beginPath(); ctx.arc(bx + (le[0] + 0.5) * cs, by + (le[1] + 0.5) * cs, cs * (0.5 + 0.08 * pu), 0, 7); ctx.stroke();
    }
    ctx.strokeStyle = '#1D4F8F'; ctx.lineWidth = 5;
    ctx.beginPath();
    if (ctx.roundRect) { ctx.roundRect(bx, by, side, side, 12); }
    else ctx.rect(bx, by, side, side);
    ctx.stroke();
};

/* ---------- поделиться ---------- */
Game.prototype.drawShare = function () {
    var ctx = this.ctx;
    Art.titleBanner(ctx, 'ПОДЕЛИТЬСЯ', 120, 78, 840, 82, 68);
    Art.panel(ctx, 110, 230, 860, 960, 50, '#FFF3D6', '#F2D9A0', '#7A4520');
    Art.text(ctx, 'Отправь ссылку другу!', 540, 330, 54, '#7A3A00', '#FFF3D6');
    var qr = Art.images ? Art.images.qrSite : null;
    Art.panel(ctx, 348, 378, 384, 384, 28, '#FFFFFF', '#FFFFFF', '#7A4520');
    if (qr) {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(qr, 366, 396, 348, 348);
        ctx.imageSmoothingEnabled = true;
    }
    Art.text(ctx, 'Наведи камеру телефона', 540, 800, 36, '#7A3A00', '#FFF3D6');
    var lines = Art.wrap(ctx, SITE_URL, 760, 29).slice(0, 3), y = 850;
    for (var i = 0; i < lines.length; i++) { Art.text(ctx, lines[i], 540, y, 29, '#16305C', '#FFF3D6'); y += 38; }
    Art.text(ctx, 'Прогресс сохраняется в браузере', 540, 1010, 30, '#7A4520', '#FFF3D6');
    var stars = this.prog.starsTotal ? this.prog.starsTotal() : 0;
    Art.text(ctx, 'Звёзд собрано: ' + stars, 540, 1065, 28, '#7A4520', '#FFF3D6');
    this.contentBottom = 1500;
};
Game.prototype.starsTotal = function () {
    var s = 0;
    for (var i = 0; i < 100; i++) s += this.prog.starsOf(i);
    return s;
};

/* ---------- помощь ---------- */
Game.prototype.drawHelp = function () {
    var ctx = this.ctx;
    Art.titleBanner(ctx, 'КАК ИГРАТЬ', 120, 78, 840, 82, 68);
    var txt = '• У каждого игрока поле 10×10 и флот: 4 одноклеточных, 3 двухклеточных, 2 трёхклеточных и 1 четырёхклеточный корабль. Корабли не должны касаться друг друга, даже углами.\n' +
        '• Стреляй по клеткам вражеского поля. Попал — стреляешь снова, промахнулся — ход переходит врагу.\n' +
        '• Броня: если выстрел не пробил броню, на корабле остаётся трещина и ход переходит врагу, но следующий выстрел в эту клетку точно попадёт.\n' +
        '• Пушки повышают шанс пробить броню врага с первого выстрела.\n' +
        '• За победы получаешь золото. Трать его в «Улучшениях» на броню и пушки (до 10 уровня).\n' +
        '• Заходи каждый день — за вход дают золото, и с каждым днём подряд награда больше (цикл из 7 дней).\n' +
        '• В приключении 20 локаций по 5 битв. Последняя битва локации — босс. Враги становятся сильнее с каждой битвой.\n' +
        '• У боссов разные стили: Охотник преследует повреждённые корабли, Картограф рассчитывает вероятности, Патрульный меняет сектор поиска, Адмирал особенно опасен после первого попадания.\n' +
        '• Быстрый бой — короткая схватка с сильным соперником без сюжета. Золото за победу — 30.\n' +
        '• Расстановка: перетащи корабль на поле или выбери его внизу и коснись клетки. Коснись корабля на поле, чтобы поднять его.\n' +
        '• Звёзды за бой в приключении: 1 — победа, 2 — потеряно не больше 5 кораблей, 3 — не больше 2. За новые 2-ю и 3-ю звёзды — бонус золотом.\n' +
        '• Особые условия: Шторм сносит часть выстрелов на соседнюю клетку, Туман убирает отметки вокруг потопленных кораблей, Лёд даёт всем кораблям +2 брони, Лава после промаха бросает бомбу на поле промахнувшегося.\n' +
        '• Тап по экрану в бою пропускает полёт ядра и ожидание хода врага; кнопка со стрелками включает быстрый бой.';
    var lines = Art.wrap(ctx, txt, 920, 33);
    Art.panel(ctx, 40, 120, 1000, 88 + lines.length * 44, 36, kc(0xE62A1B10), kc(0xE2170F08), '#3A2410');
    var y = 180;
    for (var i = 0; i < lines.length; i++) {
        Art.text(ctx, lines[i], 80, y, 33, '#F6ECDA', Art.INK, 'left', 3);
        y += 44;
    }
    this.contentBottom = y + 30;
};

/* ---------- статистика ---------- */
Game.prototype.drawStats = function () {
    var ctx = this.ctx;
    Art.titleBanner(ctx, 'СТАТИСТИКА И ДОСТИЖЕНИЯ', 120, 78, 840, 82, 56);
    var acc = this.prog.totalShots > 0 ? Math.floor(this.prog.totalHits * 100 / this.prog.totalShots) : 0;
    Art.panel(ctx, 40, 180, 1000, 250, 36, kc(0xF23A2A18), kc(0xF2241708), '#120C05');
    var topL = ['СРАЖЕНИЯ', 'ПОБЕДЫ', 'ПОРАЖЕНИЯ'];
    var botL = ['ПОПАДАНИЯ', 'ТОЧНОСТЬ', 'ПОТОПЛЕНО'];
    var topV = [this.prog.totalBattles, this.prog.totalWins, this.prog.totalLosses];
    var botV = [this.prog.totalHits, acc + '%', this.prog.totalSunk];
    for (var i = 0; i < 3; i++) {
        var x = [205, 540, 875][i];
        Art.text(ctx, topL[i], x, 250, 27, '#EADCC2', Art.INK);
        Art.text(ctx, '' + topV[i], x, 310, 50, Art.GOLD, '#5A2A00');
        Art.text(ctx, botL[i], x, 360, 27, '#EADCC2', Art.INK);
        Art.text(ctx, '' + botV[i], x, 414, 44, Art.WHITE, Art.INK);
    }
    var titles = ['Первый трофей', 'Десять побед', 'Меткий капитан', 'Охотник за кораблями',
        'Гроза боссов', 'Безупречный капитан', 'Долгая кампания', 'Легенда семи морей'];
    var details = [
        'Одержи первую победу · ' + this.prog.totalWins + '/1',
        'Одержи 10 побед · ' + this.prog.totalWins + '/10',
        'Сделай минимум 50 выстрелов с точностью от 55% · ' + this.prog.totalShots + '/50',
        'Потопи 100 кораблей · ' + this.prog.totalSunk + '/100',
        'Победи 5 боссов · ' + this.prog.bossWins + '/5',
        'Выиграй бой, не потеряв ни одного корабля · ' + this.prog.perfectWins + '/1',
        'Проведи 100 сражений · ' + this.prog.totalBattles + '/100',
        'Одержи 50 побед · ' + this.prog.totalWins + '/50'
    ];
    var unlocked = [
        this.prog.totalWins >= 1,
        this.prog.totalWins >= 10,
        this.prog.totalShots >= 50 && this.prog.totalHits * 100 >= this.prog.totalShots * 55,
        this.prog.totalSunk >= 100,
        this.prog.bossWins >= 5,
        this.prog.perfectWins >= 1,
        this.prog.totalBattles >= 100,
        this.prog.totalWins >= 50
    ];
    var top = 470;
    for (var j = 0; j < titles.length; j++) {
        var y = top + j * 138, on = unlocked[j];
        Art.panel(ctx, 40, y, 1000, 124, 28,
            on ? kc(0xF24A3A1B) : kc(0xE62A1B10), on ? kc(0xF22B1B0D) : kc(0xE2170F08), on ? '#B88A36' : '#3A2410');
        if (on) Art.check(ctx, 112, y + 62, 34); else Art.lock(ctx, 112, y + 62, 30);
        Art.text(ctx, titles[j], 180, y + 51, 37, on ? Art.GOLD : Art.WHITE, Art.INK, 'left');
        Art.textFit(ctx, details[j], 180, y + 94, 28, 780, '#EADCC2', Art.INK, 'left');
        if (on) Art.star(ctx, 980, y + 62, 25, '#FFD54F');
    }
    this.contentBottom = top + titles.length * 138 + 36;
};

/* ---------- диалоги ---------- */
Game.prototype.drawDialog = function () {
    var ctx = this.ctx;
    var py = this.vh / 2 - 330;
    var h = this.dialog === D_SURR ? 640 : this.dialog === D_WIN ? (this.mode === 0 ? 785 : 640) :
        this.dialog === D_LOSE ? (this.mode === 0 ? 740 : 640) : 600;
    Art.panel(ctx, 100, py, 880, h, 50, kc(0xF23A2A18), kc(0xF2241708), '#120C05');
    var gr = ctx.createLinearGradient(0, py, 0, py + 16);
    gr.addColorStop(0, '#FFC72E'); gr.addColorStop(1, '#5A2A00');
    ctx.fillStyle = gr;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(100, py, 880, 16, 8); else ctx.rect(100, py, 880, 16);
    ctx.fill();
    if (this.dialog === D_SURR) {
        Art.text(ctx, 'СДАЁМСЯ?', 540, py + 130, 90, Art.GOLD, '#5A2A00');
        Art.text(ctx, 'Бой будет проигран', 540, py + 220, 44);
        Art.textFit(ctx, 'но флот цел и можно попробовать снова', 540, py + 280, 32, 800, '#EADCC2');
    } else if (this.dialog === D_WIN) {
        Art.text(ctx, 'ПОБЕДА!', 540, py + 140, 120, Art.GOLD, '#5A2A00');
        var bossVictory = this.mode === 0 && Campaign.isBoss(this.curK);
        if (bossVictory) Art.star(ctx, 835, py + 155, 72, Art.alpha('#FFD54F', 0.22));
        Art.trophy(ctx, 835, py + 155, bossVictory ? 52 : 43);
        if (bossVictory) Art.text(ctx, 'БОСС', 835, py + 225, 24, '#FFD36A', Art.INK);
        Art.coin(ctx, 440, py + 235, 38);
        Art.text(ctx, '+' + this.gained, 500, py + 252, 64, Art.WHITE, Art.INK, 'left');
        var msg = (this.mode === 0 && this.curK === 99 && this.prog.done >= 100) ? 'Ты покорил все моря!' : (bossVictory ? 'Босс повержен! Новая локация открыта' : 'Отличная стрельба, капитан!');
        if (this.mode === 0) {
            for (var i = 0; i < 3; i++) {
                var pop = clamp((this.dlgAge - 0.25 - i * 0.28) / 0.3, 0, 1);
                var on = i < this.starsEarned;
                var rr = 50 * (on ? 0.4 + 0.6 * pop + 0.25 * Math.sin(pop * PIF) : 1);
                Art.star(ctx, 540 + (i - 1) * 130, py + 345, rr, on ? '#FFD54F' : '#5A5046');
            }
            if (this.starBonus > 0) Art.text(ctx, 'Звёзды дали +' + this.starBonus, 540, py + 418, 32, '#FFE08A', Art.INK);
            Art.textFit(ctx, msg, 540, py + 470, 40, 800, '#EADCC2');
        } else Art.textFit(ctx, msg, 540, py + 320, 40, 800, '#EADCC2');
    } else if (this.dialog === D_LOSE) {
        Art.text(ctx, 'ПОРАЖЕНИЕ', 540, py + 140, 100, '#FF8A80', Art.INK);
        Art.skull(ctx, 835, py + 155, 46);
        Art.text(ctx, 'Твой флот ушёл на дно...', 540, py + 240, 42);
        Art.textFit(ctx, this.mode === 0 ? 'Прокачай броню и пушки — и в бой!' : 'В следующий раз повезёт!', 540, py + 310, 36, 800, '#EADCC2');
    } else if (this.dialog === D_DAILY) {
        Art.text(ctx, 'ЕЖЕДНЕВНЫЙ БОНУС', 540, py + 120, 58, Art.GOLD, '#5A2A00');
        Art.coin(ctx, 420, py + 240, 46);
        Art.text(ctx, '+' + this.dailyGold, 470, py + 262, 84, Art.WHITE, Art.INK, 'left');
        Art.textFit(ctx, 'День ' + this.dailyDay + ' из 7 — заходите каждый день, награда растёт', 540, py + 330, 32, 800, '#EADCC2');
    }
};

/* ---------- частицы ---------- */
Game.prototype.drawParticles = function () {
    var ctx = this.ctx;
    for (var i = 0; i < this.parts.length; i++) {
        var pt = this.parts[i];
        var a = clamp(pt.life / pt.max, 0, 1);
        if (pt.kind === 0) {
            ctx.fillStyle = Art.alpha(pt.color, Math.min(1, a * 1.6));
            ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size * (0.35 + 0.65 * a), 0, 7); ctx.fill();
        } else if (pt.kind === 1) {
            ctx.strokeStyle = Art.alpha(pt.color, a); ctx.lineWidth = pt.size;
            ctx.beginPath(); ctx.moveTo(pt.x, pt.y); ctx.lineTo(pt.x - pt.vx * 0.03, pt.y - pt.vy * 0.03); ctx.stroke();
        } else if (pt.kind === 2) {
            ctx.strokeStyle = Art.alpha(pt.color, a); ctx.lineWidth = 8 * a + 2;
            ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size * (1 - a) * 0.6 + 6, 0, 7); ctx.stroke();
        } else if (pt.kind === 3) {
            Art.text(ctx, pt.text || '', pt.x, pt.y, pt.size, pt.color, Art.INK, 'center', pt.size * 0.2, Math.min(1, a * 2));
        } else if (pt.kind === 4) {
            ctx.strokeStyle = Art.alpha('#E8FAFF', a * 0.9); ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size * (0.7 + 0.5 * (1 - a)), 0, 7); ctx.stroke();
        } else if (pt.kind === 5) {
            ctx.strokeStyle = Art.alpha(pt.color, a); ctx.lineWidth = Math.max(2, pt.size * 0.38);
            ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(pt.x, pt.y); ctx.lineTo(pt.x - pt.vx * 0.035, pt.y - pt.vy * 0.035); ctx.stroke();
            ctx.lineCap = 'butt';
        }
    }
};

/* ---------- кадр ---------- */
Game.prototype.loop = function (ts) {
    requestAnimationFrame(this.loop);
    if (this.paused) return;
    var now = ts || 0;
    var raw = this.last ? (now - this.last) / 1000 : 0.016;
    this.last = now;
    var dt = Math.min(0.05, raw > 0 ? raw : 0.016);
    this.frameDt = dt;
    this.time += dt;
    this.update(dt);
    var ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.stageW, this.stageH);
    ctx.save();
    ctx.scale(this.sc, this.sc);
    this.drawBackdrop();
    ctx.save();
    ctx.translate(0, this.safeTop);
    ctx.beginPath(); ctx.rect(0, 0, this.vw, this.vh + 2); ctx.clip();
    this.render();
    ctx.restore();
    ctx.restore();
    if (this.showFps && this.fpsText) {
        ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(0, this.stageH - 34, this.stageW, 34);
        ctx.fillStyle = '#9BFFB0'; ctx.font = '600 13px monospace'; ctx.textAlign = 'left';
        ctx.fillText(this.fpsText, 8, this.stageH - 12);
    }
    if (this.showFps) {
        if (raw > 0.004 && raw < 0.5) {
            this.fpsAcc = (this.fpsAcc || 0) + raw;
            this.fpsFrames = (this.fpsFrames || 0) + 1;
            if (this.fpsAcc >= 0.5) {
                this.fpsText = Math.round(this.fpsFrames / this.fpsAcc) + ' FPS';
                this.fpsAcc = 0; this.fpsFrames = 0;
            }
        }
    }
};

window.SBGame = { Game: Game, VERSION: VERSION, Scene: Scene };
})();
