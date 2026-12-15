/* «Морской бой: Пираты» — игровая модель.
   Порт Model.kt и Ai.kt с Android-версии. Без зависимостей от DOM. */
(function () {
'use strict';

var N = 10;
var FLEET = [4, 3, 3, 2, 2, 2, 1, 1, 1, 1];

var S_UNK = 0, S_MISS = 1, S_CRACK = 2, S_HIT = 3, S_SUNK = 4;
var Res = { MISS: 'miss', BLOCK: 'block', HIT: 'hit', SINK: 'sink' };

function rndInt(n) { return Math.floor(Math.random() * n); }
function rndFloat() { return Math.random(); }

/* ---------- корабль и поле ---------- */
function Ship(size, x, y, horiz) {
    this.size = size;
    this.x = x;
    this.y = y;
    this.horiz = horiz;
    this.hits = new Array(size).fill(false);
}
Ship.prototype.cells = function () {
    var out = [];
    for (var i = 0; i < this.size; i++) {
        out.push(this.horiz ? [this.x + i, this.y] : [this.x, this.y + i]);
    }
    return out;
};
Ship.prototype.sunk = function () {
    for (var i = 0; i < this.size; i++) if (!this.hits[i]) return false;
    return true;
};
Ship.prototype.indexOf = function (cx, cy) {
    if (this.horiz) {
        if (cy === this.y && cx >= this.x && cx < this.x + this.size) return cx - this.x;
    } else {
        if (cx === this.x && cy >= this.y && cy < this.y + this.size) return cy - this.y;
    }
    return -1;
};

function Board() {
    this.state = [];
    for (var y = 0; y < N; y++) this.state.push(new Array(N).fill(S_UNK));
    this.ships = [];
    this.sunkShips = [];       // массивы клеток [x,y] потопленных кораблей
    this.armor = 0;
    this.blockBonus = 0;
    this.halo = true;
}
Board.prototype.inside = function (x, y) { return x >= 0 && x < N && y >= 0 && y < N; };
Board.prototype.shipAt = function (x, y) {
    for (var i = 0; i < this.ships.length; i++) {
        if (this.ships[i].indexOf(x, y) >= 0) return this.ships[i];
    }
    return null;
};
Board.prototype.canPlace = function (s) {
    var cells = s.cells();
    for (var c = 0; c < cells.length; c++) {
        var cx = cells[c][0], cy = cells[c][1];
        if (!this.inside(cx, cy)) return false;
        for (var dx = -1; dx <= 1; dx++) for (var dy = -1; dy <= 1; dy++) {
            var o = this.shipAt(cx + dx, cy + dy);
            if (o && o !== s) return false;
        }
    }
    return true;
};
Board.prototype.placed = function (size) {
    var n = 0;
    for (var i = 0; i < this.ships.length; i++) if (this.ships[i].size === size) n++;
    return n;
};
Board.prototype.need = function (size) {
    var total = 0;
    for (var i = 0; i < FLEET.length; i++) if (FLEET[i] === size) total++;
    return total - this.placed(size);
};
Board.prototype.complete = function () { return this.ships.length === FLEET.length; };
Board.prototype.resetShots = function () {
    for (var y = 0; y < N; y++) this.state[y].fill(S_UNK);
    this.sunkShips = [];
    for (var i = 0; i < this.ships.length; i++) this.ships[i].hits.fill(false);
};
Board.prototype.clearAll = function () { this.ships = []; this.resetShots(); };
Board.prototype.randomize = function () {
    for (var guard = 0; guard < 200; guard++) {
        this.ships = [];
        var ok = true;
        for (var f = 0; f < FLEET.length; f++) {
            var sz = FLEET[f], placed = false;
            for (var tries = 0; tries < 300 && !placed; tries++) {
                var h = Math.random() < 0.5;
                var s = new Ship(sz,
                    rndInt(h ? N - sz + 1 : N),
                    rndInt(h ? N : N - sz + 1), h);
                if (this.canPlace(s)) { this.ships.push(s); placed = true; }
            }
            if (!placed) { ok = false; break; }
        }
        if (ok) { this.resetShots(); return; }
    }
    // крайне маловероятный запасной вариант
    this.clearAll();
};
/**
 * Выстрел. gun — уровень пушек стрелка, extraPen — бонус пробития.
 */
Board.prototype.shoot = function (x, y, gun, extraPen) {
    extraPen = extraPen || 0;
    var sh = this.shipAt(x, y);
    if (!sh) { this.state[y][x] = S_MISS; return Res.MISS; }
    if (this.state[y][x] !== S_CRACK) {
        var block = Math.min(0.9, Math.max(0, 0.09 * this.armor + this.blockBonus));
        var pen = Math.min(0.99, Math.max(0.05, 1 - block * (1 - 0.08 * gun) + extraPen));
        if (Math.random() > pen) { this.state[y][x] = S_CRACK; return Res.BLOCK; }
    }
    sh.hits[sh.indexOf(x, y)] = true;
    this.state[y][x] = S_HIT;
    if (sh.sunk()) { this.revealSunk(sh.cells()); return Res.SINK; }
    return Res.HIT;
};
Board.prototype.revealSunk = function (cells) {
    this.sunkShips.push(cells);
    for (var i = 0; i < cells.length; i++) this.state[cells[i][1]][cells[i][0]] = S_SUNK;
    if (this.halo) {
        for (var c = 0; c < cells.length; c++) {
            var cx = cells[c][0], cy = cells[c][1];
            for (var dx = -1; dx <= 1; dx++) for (var dy = -1; dy <= 1; dy++) {
                var nx = cx + dx, ny = cy + dy;
                if (this.inside(nx, ny) && this.state[ny][nx] === S_UNK) this.state[ny][nx] = S_MISS;
            }
        }
    }
};
Board.prototype.encode = function () {
    return this.ships.map(function (s) {
        return s.size + ',' + s.x + ',' + s.y + ',' + (s.horiz ? 1 : 0);
    }).join(';');
};
Board.prototype.decode = function (str) {
    try {
        if (!str) return false;
        var list = [];
        var parts = String(str).split(';');
        for (var i = 0; i < parts.length; i++) {
            var a = parts[i].split(',').map(Number);
            if (a.length < 4) throw new Error('bad');
            list.push(new Ship(a[0], a[1], a[2], a[3] === 1));
        }
        this.ships = [];
        for (var j = 0; j < list.length; j++) {
            if (!this.canPlace(list[j])) { this.ships = []; return false; }
            this.ships.push(list[j]);
        }
        var sizes = this.ships.map(function (s) { return s.size; }).sort(function (a, b) { return b - a; });
        var fleet = FLEET.slice().sort(function (a, b) { return b - a; });
        if (sizes.join(',') !== fleet.join(',')) { this.ships = []; return false; }
        this.resetShots();
        return true;
    } catch (e) { this.ships = []; return false; }
};

/* ---------- кампания ---------- */
var Campaign = {
    locNames: [
        'Бухта Новичков', 'Пальмовый остров', 'Лагуна Черепах', 'Риф Попугаев', 'Туманный залив',
        'Остров Сокровищ', 'Грозовой пролив', 'Закатный берег', 'Коралловый лабиринт', 'Бухта Контрабандистов',
        'Ночной порт', 'Остров Призраков', 'Кладбище кораблей', 'Вулканический атолл', 'Ледяной фьорд',
        'Пролив Кракена', 'Шторм-Рок', 'Золотая гавань', 'Врата Бездны', 'Логово Чёрной Бороды'
    ],
    locMood: [0, 0, 0, 0, 6, 1, 3, 1, 0, 1, 2, 2, 2, 5, 4, 3, 3, 1, 2, 5],
    nicks: [
        'Одноглазый Джек', 'Рыжая Борода', 'Капитан Сопля', 'Беззубый Билл', 'Мичман Пончик',
        'Весёлый Роджер', 'Тётушка Акула', 'Шторм Мак-Грог', 'Кривой Тони', 'Ржавый Крюк',
        'Сэр Попугай', 'Железный Пит', 'Мадам Ураган', 'Чёрный Жук', 'Дикий Дэви',
        'Старик Кракен', 'Бочонок Боб', 'Леди Клинок', 'Хромой Гарри', 'Дядя Абордаж',
        'Хитрый Фред', 'Призрак Мэри', 'Громила Гус', 'Адмирал Тритон', 'Гроза Морей'
    ],
    bosses: [
        'Краб-Капитан', 'Капитан Пальма', 'Королева Черепах', 'Адмирал Попугай', 'Туманный Призрак',
        'Хранитель Сокровищ', 'Лорд Гроза', 'Король Заката', 'Коралловая Королева', 'Барон Контрабанда',
        'Ночной Охотник', 'Леди Привидение', 'Капитан Скелет', 'Огненный Дракон', 'Ледяной Король',
        'Кракен', 'Повелитель Бурь', 'Золотой Король', 'Страж Бездны', 'ЧЁРНАЯ БОРОДА'
    ],
    isBoss: function (k) { return k % 5 === 4; },
    bossStyle: function (k) { return Math.min(19, Math.floor(k / 5)) % 5; },
    bossRole: function (k) {
        switch (this.bossStyle(k)) {
            case 1: return 'ОХОТНИК';
            case 2: return 'КАРТОГРАФ';
            case 3: return 'ПАТРУЛЬНЫЙ';
            case 4: return 'АДМИРАЛ';
            default: return 'КЛАССИК';
        }
    },
    bossRoleHint: function (k) {
        switch (this.bossStyle(k)) {
            case 1: return 'Преследует повреждённые корабли';
            case 2: return 'Тщательно рассчитывает вероятности';
            case 3: return 'Проверяет поле по секторам';
            case 4: return 'Сильно концентрируется на найденной цели';
            default: return 'Сбалансированная тактика';
        }
    },
    name: function (k) {
        return this.isBoss(k) ? this.bosses[Math.floor(k / 5)]
            : this.nicks[(Math.floor(k / 5) * 4 + k % 5) % this.nicks.length];
    },
    portraitFor: function (k) {
        var n = this.name(k).toLowerCase();
        if (n.indexOf('рыж') >= 0) return 1;
        if (n.indexOf('тётушка') >= 0 || n.indexOf('мадам') >= 0 || n.indexOf('леди') >= 0 ||
            n.indexOf('королева') >= 0 || n.indexOf('мэри') >= 0 || n.indexOf('жен') >= 0) return 5;
        if (n.indexOf('король') >= 0 || n.indexOf('барон') >= 0 || n.indexOf('лорд') >= 0 ||
            n.indexOf('хранитель') >= 0 || n.indexOf('страж') >= 0) return 6;
        if (n.indexOf('старик') >= 0 || n.indexOf('дядя') >= 0 || n.indexOf('адмирал') >= 0 ||
            n.indexOf('хромой') >= 0 || n.indexOf('повелитель') >= 0 || n.indexOf('кракен') >= 0 ||
            n.indexOf('борода') >= 0 || n.indexOf('призрак') >= 0) return 3;
        if (n.indexOf('мичман') >= 0 || n.indexOf('сэр') >= 0 || n.indexOf('сопля') >= 0 ||
            n.indexOf('билл') >= 0 || n.indexOf('жук') >= 0 || n.indexOf('фред') >= 0 ||
            n.indexOf('дэви') >= 0 || n.indexOf('гус') >= 0 || n.indexOf('тони') >= 0 ||
            n.indexOf('пит') >= 0 || n.indexOf('пончик') >= 0 || n.indexOf('крюк') >= 0) return 2;
        return 0;
    },
    isEarly: function (k) { return k < 3; },
    earlyBonus: function (k) { return this.isEarly(k) ? 1 : 0; },
    aiLevel: function (k) { return Math.floor(k / 10) - (this.isEarly(k) ? 2 : 0); },
    armor: function (k) {
        return Math.min(10, Math.floor(Math.floor(k / 5) / 3) + (this.isBoss(k) ? 1 : 0) + Math.floor(Math.floor(k / 5) / 8));
    },
    gun: function (k) {
        return Math.min(10, Math.floor(Math.floor(k / 5) / 3) + 1 + (this.isBoss(k) ? 1 : 0));
    },
    reward: function (k) { return 25 + k * 3 + (this.isBoss(k) ? 150 : 0); },
    upCost: function (level) { return 40 + 45 * level + 22 * level * level; }
};

/* ---------- прогресс ---------- */
var SAVE_KEY = 'sbp_save_v1';

function loadSave() {
    try {
        var raw = localStorage.getItem(SAVE_KEY);
        if (!raw) return {};
        var d = JSON.parse(raw);
        return d && typeof d === 'object' ? d : {};
    } catch (e) { return {}; }
}

function Progress() {
    this._d = loadSave();
    var d = this._d;
    if (typeof d.gold !== 'number') d.gold = 0;
    if (typeof d.armor !== 'number') d.armor = 0;
    if (typeof d.gun !== 'number') d.gun = 0;
    if (typeof d.done !== 'number') d.done = 0;
    if (typeof d.music !== 'boolean') d.music = d.sound !== false;
    if (typeof d.sfx !== 'boolean') d.sfx = d.sound !== false;
    if (typeof d.vib !== 'boolean') d.vib = true;
    if (typeof d.fast !== 'boolean') d.fast = false;
    if (typeof d.tut !== 'boolean') d.tut = false;
    if (typeof d.stars !== 'string') d.stars = '';
    if (typeof d.layout !== 'string') d.layout = '';
    if (typeof d.lastDaily !== 'number') d.lastDaily = 0;
    if (typeof d.streak !== 'number') d.streak = 0;
    if (typeof d.relicPen !== 'boolean') d.relicPen = false;
    if (typeof d.relicArm !== 'boolean') d.relicArm = false;
    ['statBattles', 'statWins', 'statLosses', 'statShots', 'statHits', 'statSunk', 'statBossWins', 'statPerfectWins', 'battlesSinceAd'].forEach(function (key) {
        if (typeof d[key] !== 'number') d[key] = 0;
    });
}
Progress.prototype.save = function () {
    this._d._updated = Date.now();
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this._d)); } catch (e) {}
};
Progress.prototype.toJSON = function () { return this._d; };

Object.defineProperties(Progress.prototype, {
    gold: { get: function () { return this._d.gold; }, set: function (v) { this._d.gold = v; this.save(); } },
    armor: { get: function () { return this._d.armor; }, set: function (v) { this._d.armor = v; this.save(); } },
    gun: { get: function () { return this._d.gun; }, set: function (v) { this._d.gun = v; this.save(); } },
    done: { get: function () { return this._d.done; }, set: function (v) { this._d.done = v; this.save(); } },
    music: { get: function () { return this._d.music; }, set: function (v) { this._d.music = v; this.save(); } },
    sfx: { get: function () { return this._d.sfx; }, set: function (v) { this._d.sfx = v; this.save(); } },
    vib: { get: function () { return this._d.vib; }, set: function (v) { this._d.vib = v; this.save(); } },
    fast: { get: function () { return this._d.fast; }, set: function (v) { this._d.fast = v; this.save(); } },
    tut: { get: function () { return this._d.tut; }, set: function (v) { this._d.tut = v; this.save(); } },
    relicPen: { get: function () { return this._d.relicPen; }, set: function (v) { this._d.relicPen = v; this.save(); } },
    relicArm: { get: function () { return this._d.relicArm; }, set: function (v) { this._d.relicArm = v; this.save(); } },
    lastDaily: { get: function () { return this._d.lastDaily; }, set: function (v) { this._d.lastDaily = v; this.save(); } },
    streak: { get: function () { return this._d.streak; }, set: function (v) { this._d.streak = v; this.save(); } },
    layout: { get: function () { return this._d.layout; }, set: function (v) { this._d.layout = v; this.save(); } },
    totalBattles: { get: function () { return this._d.statBattles; } },
    totalWins: { get: function () { return this._d.statWins; } },
    totalLosses: { get: function () { return this._d.statLosses; } },
    totalShots: { get: function () { return this._d.statShots; } },
    totalHits: { get: function () { return this._d.statHits; } },
    totalSunk: { get: function () { return this._d.statSunk; } },
    bossWins: { get: function () { return this._d.statBossWins; } },
    perfectWins: { get: function () { return this._d.statPerfectWins; } },
    battlesSinceAd: { get: function () { return this._d.battlesSinceAd; }, set: function (v) { this._d.battlesSinceAd = v; this.save(); } }
});

Progress.prototype.starsOf = function (k) {
    var s = this._d.stars;
    return (k >= 0 && k < s.length) ? Math.max(0, Math.min(3, s.charCodeAt(k) - 48)) : 0;
};
Progress.prototype.setStars = function (k, v) {
    if (k < 0 || k >= 100) return;
    var s = this._d.stars || '';
    while (s.length < 100) s += '0';
    s = s.substring(0, k) + String(Math.max(0, Math.min(3, v))) + s.substring(k + 1);
    this._d.stars = s;
    this.save();
};
Progress.prototype.starsSum = function (loc) {
    var t = 0;
    for (var b = 0; b < 5; b++) t += this.starsOf(loc * 5 + b);
    return t;
};
Progress.prototype.recordShot = function (hit, sunk) {
    this._d.statShots++;
    if (hit) this._d.statHits++;
    if (sunk) this._d.statSunk++;
    this.save();
};
Progress.prototype.recordBattle = function (win, boss, perfect) {
    this._d.statBattles++;
    if (win) this._d.statWins++; else this._d.statLosses++;
    if (win && boss) this._d.statBossWins++;
    if (win && perfect) this._d.statPerfectWins++;
    this._d.battlesSinceAd++;
    this.save();
};
Progress.prototype.replaceData = function (data) {
    if (!data || typeof data !== 'object') return false;
    // сохраняем только знакомые ключи, чтобы не тащить мусор
    var allowed = ['gold', 'armor', 'gun', 'done', 'sound', 'music', 'sfx', 'vib', 'fast', 'tut',
        'stars', 'layout', 'lastDaily', 'streak', 'relicPen', 'relicArm',
        'statBattles', 'statWins', 'statLosses', 'statShots', 'statHits', 'statSunk',
        'statBossWins', 'statPerfectWins', 'battlesSinceAd', '_updated'];
    for (var i = 0; i < allowed.length; i++) {
        if (Object.prototype.hasOwnProperty.call(data, allowed[i])) this._d[allowed[i]] = data[allowed[i]];
    }
    this.save();
    return true;
};

function mergeCloud(prog, cloud) {
    if (!cloud || typeof cloud !== 'object') return false;
    var localTime = prog._d._updated || 0;
    var cloudTime = cloud._updated || 0;
    if (cloudTime > localTime) return prog.replaceData(cloud);
    return false;
}

/* ---------- ежедневная награда ---------- */
var Daily = {
    rewards: [40, 60, 80, 110, 140, 180, 240],
    today: function () {
        var d = new Date();
        var start = new Date(d.getFullYear(), 0, 0);
        var day = Math.floor((d - start) / 86400000);
        return d.getFullYear() * 1000 + day;
    },
    reward: function (streak) {
        return this.rewards[((Math.max(1, streak) - 1) % this.rewards.length)];
    },
    isClaimed: function (p) { return p.lastDaily >= this.today(); },
    claim: function (p) {
        var t = this.today();
        if (p.lastDaily >= t) return null;
        p.streak = (p.lastDaily === t - 1) ? p.streak + 1 : 1;
        p.lastDaily = t;
        var gold = this.reward(p.streak);
        p.gold += gold;
        return { gold: gold, day: ((p.streak - 1) % this.rewards.length) + 1 };
    }
};

/* ---------- реликвии и условия локаций ---------- */
var Relic = { COST_PEN: 1500, COST_ARM: 2500, BONUS_PEN: 0.06, BONUS_ARM: 0.06 };

var Cond = {
    NONE: 0, STORM: 1, FOG: 2, ICE: 3, LAVA: 4,
    of: function (loc) {
        switch (Campaign.locMood[Math.max(0, Math.min(19, loc))]) {
            case 3: return this.STORM;
            case 6: return this.FOG;
            case 4: return this.ICE;
            case 5: return this.LAVA;
            default: return this.NONE;
        }
    },
    title: function (c) {
        switch (c) { case 1: return 'Шторм'; case 2: return 'Туман'; case 3: return 'Лёд'; case 4: return 'Лава'; default: return ''; }
    },
    badge: function (c) {
        switch (c) { case 1: return 'качка 15%'; case 2: return 'без ореола'; case 3: return 'броня +2'; case 4: return 'бомбы после промаха'; default: return ''; }
    },
    info: function (c) {
        switch (c) {
            case 1: return 'Шторм: 15% выстрелов сносит на соседнюю клетку';
            case 2: return 'Туман: вокруг потопленных кораблей клетки не отмечаются';
            case 3: return 'Лёд: у всех кораблей броня +2';
            case 4: return 'Лава: после промаха — 25% бомба на поле стрелявшего';
            default: return '';
        }
    }
};

/* ---------- компьютерный капитан ---------- */
function Ai(level, prob, style) {
    this.level = level;
    this.prob = !!prob;
    this.style = style || 0;
}
Ai.prototype.next = function (b) {
    var cracked = [], hits = [], unk = [];
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
        var st = b.state[y][x];
        if (st === S_CRACK) cracked.push([x, y]);
        else if (st === S_HIT) hits.push([x, y]);
        else if (st === S_UNK) unk.push([x, y]);
    }
    if (cracked.length) return cracked[rndInt(cracked.length)];

    if (this.prob && unk.length) {
        if (this.style === 1 && hits.length && Math.random() < 0.88) {
            var hunt = this.target(b, hits);
            if (hunt) return hunt;
        }
        var lazyBase = [0.12, 0.05, 0.015, 0.085, 0.02][this.style] || 0.12;
        var lazyChance = Math.max(0.01, Math.min(0.12, lazyBase - 0.008 * this.level));
        if (Math.random() < lazyChance) return unk[rndInt(unk.length)];
        var d = this.density(b, hits.length > 0);
        if (d) return d;
    }

    var smart = [0.6 + 0.04 * this.level, 0.90, 0.82, 0.68, 0.90][this.style];
    if (smart === undefined) smart = 0.6 + 0.04 * this.level;
    if (hits.length && Math.random() < smart) {
        var c = this.target(b, hits);
        if (c) return c;
    }
    if (!unk.length) return hits.length ? hits[0] : [0, 0];
    var par = unk.filter(function (p) { return (p[0] + p[1]) % 2 === 0; });
    var pool = (this.level >= 2 && par.length && Math.random() < 0.8) ? par : unk;
    return pool[rndInt(pool.length)];
};
Ai.prototype.density = function (b, hunting) {
    var left = [0, 0, 0, 0, 0];
    for (var f = 0; f < FLEET.length; f++) left[FLEET[f]]++;
    for (var ss = 0; ss < b.sunkShips.length; ss++) {
        var sz0 = b.sunkShips[ss].length;
        if (sz0 >= 1 && sz0 <= 4) left[sz0]--;
    }
    var score = [];
    for (var y = 0; y < N; y++) score.push(new Array(N).fill(0));
    var hitWeight = [30, 55, 38, 22, 75][this.style] || 30;
    for (var size = 1; size <= 4; size++) {
        var cnt = left[size];
        if (cnt <= 0) continue;
        for (var dir = 0; dir <= 1; dir++) {
            var maxX = dir === 0 ? N - size : N - 1;
            var maxY = dir === 0 ? N - 1 : N - size;
            for (var yy = 0; yy <= maxY; yy++) for (var xx = 0; xx <= maxX; xx++) {
                var ok = true, hitsIn = 0;
                for (var i = 0; i < size; i++) {
                    var cx = dir === 0 ? xx + i : xx;
                    var cy = dir === 0 ? yy : yy + i;
                    var st = b.state[cy][cx];
                    if (st === S_UNK) continue;
                    if (st === S_HIT) { hitsIn++; continue; }
                    ok = false; break;
                }
                if (!ok) continue;
                var w = (hunting && hitsIn > 0) ? hitWeight * hitsIn : 1;
                for (var j = 0; j < size; j++) {
                    var cx2 = dir === 0 ? xx + j : xx;
                    var cy2 = dir === 0 ? yy : yy + j;
                    if (b.state[cy2][cx2] === S_UNK) score[cy2][cx2] += w * cnt;
                }
            }
        }
    }
    var best = 0, cands = [];
    for (var y2 = 0; y2 < N; y2++) for (var x2 = 0; x2 < N; x2++) {
        if (b.state[y2][x2] !== S_UNK) continue;
        var v = score[y2][x2];
        if (v > best) { best = v; cands = [[x2, y2]]; }
        else if (v === best && v > 0) cands.push([x2, y2]);
    }
    if (!cands.length) return null;
    if (this.style === 3) {
        var checker = cands.filter(function (p) { return (p[0] + p[1]) % 2 === 0; });
        if (checker.length) cands = checker;
    }
    return cands[rndInt(cands.length)];
};
Ai.prototype.target = function (b, hits) {
    for (var h = 0; h < hits.length; h++) {
        var x = hits[h][0], y = hits[h][1];
        var self = this;
        function st(cx, cy) { return b.inside(cx, cy) ? b.state[cy][cx] : -1; }
        var cand = [];
        var horiz = st(x - 1, y) === S_HIT || st(x + 1, y) === S_HIT;
        var vert = st(x, y - 1) === S_HIT || st(x, y + 1) === S_HIT;
        if (horiz || vert) {
            var dx = horiz ? 1 : 0, dy = horiz ? 0 : 1;
            var ax = x, ay = y;
            while (st(ax - dx, ay - dy) === S_HIT) { ax -= dx; ay -= dy; }
            if (st(ax - dx, ay - dy) === S_UNK) cand.push([ax - dx, ay - dy]);
            var bx = x, by = y;
            while (st(bx + dx, by + dy) === S_HIT) { bx += dx; by += dy; }
            if (st(bx + dx, by + dy) === S_UNK) cand.push([bx + dx, by + dy]);
        } else {
            var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
            for (var d = 0; d < dirs.length; d++) {
                if (st(x + dirs[d][0], y + dirs[d][1]) === S_UNK) cand.push([x + dirs[d][0], y + dirs[d][1]]);
            }
        }
        if (cand.length) return cand[rndInt(cand.length)];
    }
    return null;
};

window.SB = {
    N: N, FLEET: FLEET,
    S_UNK: S_UNK, S_MISS: S_MISS, S_CRACK: S_CRACK, S_HIT: S_HIT, S_SUNK: S_SUNK,
    Res: Res, Ship: Ship, Board: Board,
    Campaign: Campaign, Progress: Progress, Daily: Daily, Relic: Relic, Cond: Cond, Ai: Ai,
    mergeCloud: mergeCloud, SAVE_KEY: SAVE_KEY
};
})();
