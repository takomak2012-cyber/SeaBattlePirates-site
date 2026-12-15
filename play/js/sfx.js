/* Синтез звука WebAudio — порт Sfx.kt. Внешних аудиофайлов нет. */
(function () {
'use strict';

function Sfx() {
    this.ctx = null;
    this.buffers = {};
    this.music = null;
    this.musicSource = null;
    this.musicOn = true;
    this.sfxOn = true;
    this.paused = false;
    this.ready = false;
    this.seed = 7;
    this.sr = 22050;
    this.musicGain = null;
}

Sfx.prototype.noise = function () {
    this.seed = (this.seed * 1103515245 + 12345) & 0x7fffffff;
    return (this.seed / 0x7fffffff) * 2 - 1;
};
Sfx.prototype.hz = function (m) { return 440 * Math.pow(2, (m - 69) / 12); };
Sfx.prototype.s = function (f, t) { return Math.sin(2 * Math.PI * f * t); };

Sfx.prototype.gen = function (sec, fn) {
    var n = Math.floor(this.sr * sec);
    var out = new Float32Array(n);
    for (var i = 0; i < n; i++) {
        var t = i / this.sr;
        var v = fn(t, t / sec);
        out[i] = Math.max(-1, Math.min(1, v)) * 0.92;
    }
    return out;
};

Sfx.prototype.buffer = function (data) {
    var c = this.ctx;
    var b = c.createBuffer(1, data.length, this.sr);
    b.copyToChannel(data, 0);
    return b;
};

Sfx.prototype.build = function () {
    var self = this;
    var lp = 0;
    function reset() { lp = 0; }

    this.buffers.boom = this.buffer(this.gen(0.7, function (t, u) {
        lp += (self.noise() - lp) * 0.12;
        return lp * Math.exp(-t * 6) * 1.6 + self.s(55 * (1 - 0.4 * u), t) * Math.exp(-t * 5);
    }));
    reset();
    this.buffers.shot = this.buffer(this.gen(0.4, function (t, u) {
        lp += (self.noise() - lp) * 0.25;
        return lp * Math.exp(-t * 9) * 1.4 + self.s(90 * (1 - 0.5 * u), t) * Math.exp(-t * 8) * 0.8;
    }));
    reset();
    this.buffers.hit = this.buffer(this.gen(0.6, function (t, u) {
        lp += (self.noise() - lp) * 0.3;
        return lp * Math.exp(-t * 7) * 1.7 + self.noise() * Math.exp(-t * 25) * 0.5 + self.s(120 * (1 - 0.5 * u), t) * Math.exp(-t * 6);
    }));
    reset();
    this.buffers.splash = this.buffer(this.gen(0.45, function (t) {
        lp += (self.noise() - lp) * 0.55;
        return (lp * 0.9 + self.noise() * 0.15) * Math.exp(-t * 7) * (1 - Math.exp(-t * 80));
    }));
    reset();
    this.buffers.clang = this.buffer(this.gen(0.55, function (t) {
        return (self.s(880, t) + 0.6 * self.s(1318, t) + 0.4 * self.s(2093, t) + 0.3 * self.s(3010, t)) * Math.exp(-t * 7) * 0.5;
    }));
    reset();
    this.buffers.sink = this.buffer(this.gen(1.1, function (t, u) {
        lp += (self.noise() - lp) * 0.2;
        return self.s(420 * (1 - u) + 70, t) * Math.exp(-t * 2.2) * 0.7 + lp * Math.exp(-t * 3) * 0.8 +
            ((t * 18) % 1 < 0.2 ? self.noise() * 0.15 * (1 - u) : 0);
    }));
    reset();
    this.buffers.click = this.buffer(this.gen(0.05, function (t) {
        return self.s(1300, t) * Math.exp(-t * 60) * 0.6;
    }));
    reset();
    this.buffers.win = this.buffer(this.gen(1.0, function (t) {
        var notes = [72, 76, 79, 84];
        var i = Math.min(3, Math.floor(t / 0.18));
        var lt = t - i * 0.18;
        return (self.s(self.hz(notes[i]), lt) + 0.4 * self.s(self.hz(notes[i]) * 2, lt)) * Math.exp(-lt * 3) * 0.5;
    }));
    reset();
    this.buffers.lose = this.buffer(this.gen(1.0, function (t) {
        var notes = [67, 64, 62, 55];
        var i = Math.min(3, Math.floor(t / 0.22));
        var lt = t - i * 0.22;
        return (self.s(self.hz(notes[i]), lt) + 0.3 * self.s(self.hz(notes[i]) * 0.5, lt)) * Math.exp(-lt * 2.5) * 0.5;
    }));
    reset();

    var lead = [62, 0, 62, 65, 69, 0, 69, 67, 65, 0, 65, 64, 62, 0, 0, 0,
        62, 0, 62, 65, 69, 0, 72, 70, 69, 67, 65, 64, 62, 0, 0, 0];
    var bass = [50, 0, 0, 0, 57, 0, 0, 0, 50, 0, 0, 0, 57, 0, 0, 0,
        50, 0, 0, 0, 57, 0, 0, 0, 53, 0, 0, 0, 50, 0, 0, 0];
    var step = 0.22;
    var total = lead.length * step;
    var mus = this.gen(total, function (t) {
        var i = Math.min(lead.length - 1, Math.floor(t / step));
        var lt = t - i * step;
        var env = Math.exp(-lt * 4);
        var v = 0;
        if (lead[i] > 0) v += (self.s(self.hz(lead[i]), lt) * 0.6 + self.s(self.hz(lead[i]) * 2, lt) * 0.15) * env * 0.5;
        if (bass[i] > 0) v += self.s(self.hz(bass[i]), lt) * Math.exp(-lt * 2) * 0.5;
        return v;
    });
    this.musicBuffer = this.buffer(mus);
    this.ready = true;
    this.startMusic();
};

Sfx.prototype.unlock = function () {
    var self = this;
    if (!this.ctx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        try { this.ctx = new AC(); } catch (e) { return; }
        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = 0.22;
        this.musicGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended' && !this.paused) {
        this.ctx.resume().catch(function () {});
    }
    if (!this.ready) {
        try { this.build(); } catch (e) { this.ready = false; }
    }
    if (this.musicOn && !this.musicSource) this.startMusic();
};

Sfx.prototype.startMusic = function () {
    if (!this.ctx || !this.musicBuffer || this.musicSource || this.paused) return;
    try {
        var src = this.ctx.createBufferSource();
        src.buffer = this.musicBuffer;
        src.loop = true;
        src.connect(this.musicGain);
        src.start();
        this.musicSource = src;
    } catch (e) {}
};

Sfx.prototype.stopMusic = function () {
    if (this.musicSource) {
        try { this.musicSource.stop(); } catch (e) {}
        try { this.musicSource.disconnect(); } catch (e) {}
        this.musicSource = null;
    }
};

Sfx.prototype.play = function (name) {
    if (!this.sfxOn || !this.ctx || !this.buffers[name]) return;
    try {
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(function () {});
        var src = this.ctx.createBufferSource();
        src.buffer = this.buffers[name];
        var g = this.ctx.createGain();
        g.gain.value = 1;
        src.connect(g); g.connect(this.ctx.destination);
        src.start();
    } catch (e) {}
};

Sfx.prototype.setMusic = function (on) {
    this.musicOn = !!on;
    if (!this.ctx) return;
    if (this.musicOn) { this.startMusic(); }
    else { this.stopMusic(); }
};
Sfx.prototype.setSfx = function (on) { this.sfxOn = !!on; };
Sfx.prototype.pause = function () {
    this.paused = true;
    this.stopMusic();
    if (this.ctx && this.ctx.state === 'running') { try { this.ctx.suspend(); } catch (e) {} }
};
Sfx.prototype.resume = function () {
    this.paused = false;
    if (this.ctx && this.ctx.state === 'suspended') { try { this.ctx.resume(); } catch (e) {} }
    if (this.musicOn) this.startMusic();
};

window.Sfx = Sfx;
})();
