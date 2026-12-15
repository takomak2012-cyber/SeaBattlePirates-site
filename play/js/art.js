/* «Морской бой: Пираты» — графика на Canvas 2D.
   Порт Art.kt: панели, кнопки, иконки, корабли, портреты, эффекты.
   Все координаты — виртуальные 1080 px по ширине. */
(function () {
'use strict';
var PIF = Math.PI;
function k(v) { return v; }

var MOODS = [
    { skyTop: '#2E9BEA', skyBot: '#BDEBFF', seaTop: '#3BCBEA', seaBot: '#0A6BB5', kind: 0 },
    { skyTop: '#5B3FC4', skyBot: '#FFB56B', seaTop: '#6A86E8', seaBot: '#1F2A66', kind: 1 },
    { skyTop: '#15225E', skyBot: '#4A66C0', seaTop: '#3370C4', seaBot: '#0E1E48', kind: 2 },
    { skyTop: '#38424E', skyBot: '#8D9BAA', seaTop: '#4B7287', seaBot: '#12303F', kind: 3 },
    { skyTop: '#8ED2F5', skyBot: '#EAF8FF', seaTop: '#7CD8E8', seaBot: '#2A8DB5', kind: 4 },
    { skyTop: '#3A0E14', skyBot: '#FF6B2E', seaTop: '#7B3A58', seaBot: '#2A1030', kind: 5 },
    { skyTop: '#9DB2BD', skyBot: '#DDE7EC', seaTop: '#70A9B1', seaBot: '#2A5B6A', kind: 6 }
];

var Art = {
    MOODS: MOODS,
    lite: false,
    WHITE: '#FFFFFF', BLACK: '#000000', INK: '#1B1208',
    GOLD: '#E8B44A', GREEN: '#3FA05A', BLUE: '#2F6D9E', RED: '#B33A2B',
    PURPLE: '#7A4E9E', GREY: '#7C8CA3',
    images: {},
    ready: false
};

/* ---------- цвета ---------- */
function hexToRgb(c) {
    if (typeof c !== 'string') return { r: 0, g: 0, b: 0, a: 1 };
    if (c.indexOf('rgba') === 0 || c.indexOf('rgb') === 0) {
        var m = c.match(/[\d.]+/g) || [];
        return {
            r: parseInt(m[0] || 0, 10), g: parseInt(m[1] || 0, 10),
            b: parseInt(m[2] || 0, 10), a: m.length > 3 ? parseFloat(m[3]) : 1
        };
    }
    if (c.charAt(0) === '#') c = c.slice(1);
    if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
    var a = 1;
    if (c.length === 8) { a = parseInt(c.substring(6, 8), 16) / 255; c = c.substring(0, 6); }
    var n = parseInt(c.substring(0, 6), 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a: a };
}
Art.alpha = function (c, a) {
    var v = hexToRgb(c);
    return 'rgba(' + v.r + ',' + v.g + ',' + v.b + ',' + Math.max(0, Math.min(1, a)).toFixed(3) + ')';
};
Art.mix = function (a, b, t) {
    t = Math.max(0, Math.min(1, t));
    var x = hexToRgb(a), y = hexToRgb(b);
    function h(v) { v = Math.round(v); return ('0' + v.toString(16)).slice(-2); }
    var al = x.a + (y.a - x.a) * t;
    if (al >= 0.999) return '#' + h(x.r + (y.r - x.r) * t) + h(x.g + (y.g - x.g) * t) + h(x.b + (y.b - x.b) * t);
    return 'rgba(' + Math.round(x.r + (y.r - x.r) * t) + ',' + Math.round(x.g + (y.g - x.g) * t) + ',' +
        Math.round(x.b + (y.b - x.b) * t) + ',' + al.toFixed(3) + ')';
};

/* ---------- шрифты / текст ---------- */
function fontStr(size) {
    if (size >= 54) return '800 ' + size + 'px "Playfair Display", Georgia, serif';
    return '500 ' + size + 'px Lora, Georgia, serif';
}
Art.font = fontStr;
function fontFor(size) {
    size = Math.round(size * 10) / 10;
    return fontStr(size);
}
Art.textWidth = function (cv, s, size) {
    cv.save(); cv.font = fontFor(size);
    var w = cv.measureText(s).width; cv.restore();
    return w;
};
Art.text = function (cv, s, x, y, size, fill, stroke, align, sw, a) {
    fill = fill || Art.WHITE; stroke = stroke || Art.INK;
    align = align || 'center'; sw = (sw === undefined) ? size * 0.11 : sw; a = (a === undefined) ? 1 : a;
    if (a <= 0.01 || !s) return;
    cv.save();
    cv.font = fontFor(size);
    cv.textAlign = align; cv.textBaseline = 'alphabetic';
    cv.lineJoin = 'round'; cv.lineCap = 'round';
    if (sw > 0) {
        cv.strokeStyle = Art.alpha(stroke, a);
        cv.lineWidth = sw;
        cv.strokeText(s, x, y);
    }
    cv.fillStyle = Art.alpha(fill, a);
    cv.fillText(s, x, y);
    cv.restore();
};
Art.textFit = function (cv, s, x, y, size, maxW, fill, stroke, align) {
    var w = Art.textWidth(cv, s, size);
    var sz = (w > maxW && w > 0) ? size * maxW / w : size;
    Art.text(cv, s, x, y, sz, fill, stroke, align);
};
Art.wrap = function (cv, s, maxW, size) {
    var out = [];
    var paras = String(s).split('\n');
    for (var p = 0; p < paras.length; p++) {
        var line = '';
        var words = paras[p].split(' ');
        for (var i = 0; i < words.length; i++) {
            var t = line ? line + ' ' + words[i] : words[i];
            if (Art.textWidth(cv, t, size) > maxW && line) { out.push(line); line = words[i]; }
            else line = t;
        }
        out.push(line);
    }
    return out;
};

/* ---------- примитивы ---------- */
function rr(cv, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, Math.min(w, h) / 2));
    cv.beginPath();
    cv.moveTo(x + r, y);
    cv.arcTo(x + w, y, x + w, y + h, r);
    cv.arcTo(x + w, y + h, x, y + h, r);
    cv.arcTo(x, y + h, x, y, r);
    cv.arcTo(x, y, x + w, y, r);
    cv.closePath();
}
Art.rr = rr;
function fillRound(cv, x, y, w, h, r, color) {
    cv.fillStyle = color; rr(cv, x, y, w, h, r); cv.fill();
}
function strokeRound(cv, x, y, w, h, r, color, lw) {
    cv.strokeStyle = color; cv.lineWidth = lw; rr(cv, x, y, w, h, r); cv.stroke();
}
function vgrad(cv, y0, y1, stops) {
    var g = cv.createLinearGradient(0, y0, 0, y1);
    for (var i = 0; i < stops.length; i++) g.addColorStop(i / (stops.length - 1), stops[i]);
    return g;
}
function hgrad(cv, x0, x1, stops) {
    var g = cv.createLinearGradient(x0, 0, x1, 0);
    for (var i = 0; i < stops.length; i++) g.addColorStop(i / (stops.length - 1), stops[i]);
    return g;
}
function radGrad(cv, x, y, r, stops, ps) {
    var g = cv.createRadialGradient(x, y, 0, x, y, r);
    for (var i = 0; i < stops.length; i++) g.addColorStop(ps ? ps[i] : i / (stops.length - 1), stops[i]);
    return g;
}
Art.vgrad = vgrad; Art.hgrad = hgrad; Art.radGrad = radGrad;

/* ---------- загрузка картинок ---------- */
function loadImg(src) {
    return new Promise(function (resolve) {
        var im = new Image();
        im.onload = function () { resolve(im); };
        im.onerror = function () { resolve(null); };
        im.src = src;
    });
}
Art.load = function () {
    var list = [];
    ['menu', 'map', 'loc', 'shop', 'place', 'battle', 'bt', 'help'].forEach(function (n) {
        list.push(loadImg('assets/backgrounds/' + n + '.jpg').then(function (im) { Art.images['bg_' + n] = im; }));
    });
    for (var i = 0; i < 20; i++) {
        (function (idx) {
            var name = idx < 10 ? 'i0' + idx : 'i' + idx;
            list.push(loadImg('assets/islands/' + name + '.jpg').then(function (im) { Art.images['island' + idx] = im; }));
        })(i);
    }
    for (var p = 0; p <= 6; p++) {
        (function (idx) {
            list.push(loadImg('assets/portraits/p' + idx + '.jpg').then(function (im) { Art.images['cap' + idx] = im; }));
        })(p);
    }
    ['play', 'bt', 'shop', 'share', 'help'].forEach(function (n) {
        list.push(loadImg('assets/icons/ic_' + n + '.jpg').then(function (im) { Art.images['ic_' + n] = im; }));
    });
    list.push(loadImg('assets/wheel.png').then(function (im) { Art.images.wheel = im; }));
    list.push(loadImg('assets/qr-site.png').then(function (im) { Art.images.qrSite = im; }));
    if (window.PKB_LOGO) list.push(loadImg(window.PKB_LOGO).then(function (im) { Art.images.logo = im; }));
    return Promise.all(list).then(function () { Art.ready = true; });
};

/* ---------- панели и кнопки ---------- */
Art.panel = function (cv, x, y, w, h, rad, top, bot, border) {
    border = border || Art.INK;
    cv.save();
    cv.fillStyle = Art.alpha(Art.BLACK, 0.16); rr(cv, x - 3, y + rad * 0.52, w + 6, h + rad * 0.58, rad); cv.fill();
    cv.fillStyle = Art.alpha(Art.BLACK, 0.22); rr(cv, x, y + rad * 0.3, w, h + rad * 0.32, rad); cv.fill();
    var tp2 = Art.mix(top, '#2A1B10', 0.26), bt2 = Art.mix(bot, '#20140B', 0.26);
    cv.fillStyle = vgrad(cv, y, y + h, [Art.mix(tp2, Art.WHITE, 0.16), tp2, bt2, Art.mix(bt2, Art.BLACK, 0.25)]);
    rr(cv, x, y, w, h, rad); cv.fill();
    strokeRound(cv, x, y, w, h, rad, border, 5);
    strokeRound(cv, x + 5, y + 5, w - 10, h - 10, rad * 0.9, Art.alpha(Art.GOLD, 0.35), 2.5);
    cv.fillStyle = Art.alpha(Art.WHITE, 0.09); rr(cv, x + 10, y + 8, w - 20, h * 0.33, rad * 0.8); cv.fill();
    strokeRound(cv, x + 10, y + 8, w - 20, h * 0.33, rad * 0.8, Art.alpha(Art.WHITE, 0.16), 2);
    cv.fillStyle = Art.alpha(Art.BLACK, 0.10); rr(cv, x + 8, y + h * 0.74, w - 16, h * 0.26 - 8, rad * 0.7); cv.fill();
    cv.restore();
};

Art.titleBanner = function (cv, title, x, y, w, h, size, textColor) {
    size = size || 62; textColor = textColor || Art.WHITE;
    var rad = Math.min(h * 0.30, 30);
    Art.panel(cv, x, y, w, h, rad, '#68482A', '#24150B', '#120B05');
    cv.save();
    strokeRound(cv, x + 7, y + 7, w - 14, h - 14, rad * 0.78, Art.alpha(Art.GOLD, 0.78), Math.max(2, h * 0.025));
    cv.strokeStyle = Art.alpha(Art.WHITE, 0.16); cv.lineWidth = 2;
    cv.beginPath(); cv.moveTo(x + w * 0.17, y + h * 0.16); cv.lineTo(x + w * 0.83, y + h * 0.16); cv.stroke();
    var cy = y + h * 0.5, bolt = Math.max(4, h * 0.045);
    [x + 20, x + w - 20].forEach(function (bx) {
        cv.fillStyle = '#D9B36C'; cv.beginPath(); cv.arc(bx, cy, bolt, 0, 7); cv.fill();
        cv.fillStyle = Art.alpha(Art.BLACK, 0.48); cv.beginPath(); cv.arc(bx + bolt * 0.18, cy + bolt * 0.18, bolt * 0.38, 0, 7); cv.fill();
    });
    cv.restore();
    Art.star(cv, x + w * 0.105, cy, h * 0.19, '#FFD56A');
    Art.star(cv, x + w * 0.895, cy, h * 0.19, '#FFD56A');
    Art.textFit(cv, title, x + w * 0.5, y + h * 0.68, size, w * 0.70, textColor, '#170D06');
};

Art.iconPic = function (cv, id, cx, cy, r) {
    var im = Art.images['ic_' + id];
    if (!im) return false;
    Art.disc(cv, im, cx, cy, r);
    return true;
};
Art.disc = function (cv, im, cx, cy, r, ring) {
    ring = ring || '#1A1208';
    cv.save();
    cv.fillStyle = Art.alpha(Art.BLACK, 0.3); cv.beginPath(); cv.arc(cx + r * 0.04, cy + r * 0.1, r, 0, 7); cv.fill();
    cv.beginPath(); cv.arc(cx, cy, r, 0, 7); cv.clip();
    if (im) {
        var s = Math.max((r * 2) / im.width, (r * 2) / im.height);
        var dw = im.width * s, dh = im.height * s;
        cv.drawImage(im, cx - dw / 2, cy - dh / 2, dw, dh);
    } else {
        cv.fillStyle = '#2F6D9E'; cv.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
    cv.restore();
    cv.strokeStyle = ring; cv.lineWidth = Math.max(1, r * 0.09);
    cv.beginPath(); cv.arc(cx, cy, r + r * 0.04, 0, 7); cv.stroke();
    cv.strokeStyle = Art.alpha(Art.WHITE, 0.22); cv.lineWidth = Math.max(1, r * 0.03);
    cv.beginPath(); cv.arc(cx, cy, r - r * 0.02, 0, 7); cv.stroke();
};

Art.button = function (cv, b, down) {
    var off = down ? b.h * 0.045 : 0;
    var base = b.enabled ? Art.mix(b.color, '#2A1B10', 0.30) : '#8A8079';
    var top = base, lit = Art.mix(top, Art.WHITE, 0.3), bot = Art.mix(top, Art.BLACK, 0.52);
    var y = b.y + off, rad = b.h * 0.3;
    cv.save();
    fillRound(cv, b.x, b.y + b.h * 0.09, b.w, b.h, rad, Art.mix(bot, Art.BLACK, 0.5));
    cv.fillStyle = vgrad(cv, y, y + b.h * 0.92, [lit, top, Art.mix(top, Art.BLACK, 0.22)]);
    rr(cv, b.x, y, b.w, b.h * 0.92, rad); cv.fill();
    strokeRound(cv, b.x, y, b.w, b.h * 0.92, rad, '#24150A', 5);
    strokeRound(cv, b.x + 4, y + 4, b.w - 8, b.h * 0.92 - 8, rad * 0.9, Art.alpha(Art.GOLD, 0.42), 2.5);
    cv.fillStyle = vgrad(cv, y + b.h * 0.04, y + b.h * 0.42, [Art.alpha(Art.WHITE, 0.22), Art.alpha(Art.WHITE, 0.02)]);
    rr(cv, b.x + b.w * 0.04, y + b.h * 0.04, b.w * 0.92, b.h * 0.38, rad * 0.85); cv.fill();
    strokeRound(cv, b.x + b.w * 0.05, y + b.h * 0.07, b.w * 0.9, b.h * 0.33, rad * 0.8, Art.alpha(Art.WHITE, 0.16), 2.5);
    fillRound(cv, b.x + b.w * 0.06, y + b.h * 0.66, b.w * 0.88, b.h * 0.2, rad * 0.7, Art.alpha(Art.BLACK, 0.14));
    var cx = b.x + b.w / 2, cy = y + b.h * 0.45;
    cv.lineJoin = 'round'; cv.lineCap = 'round';
    if (b.kind === 1) {
        var r = b.h * 0.22;
        cv.beginPath();
        cv.moveTo(cx - r, cy); cv.lineTo(cx + r * 0.2, cy - r); cv.lineTo(cx + r * 0.2, cy - r * 0.4);
        cv.lineTo(cx + r, cy - r * 0.4); cv.lineTo(cx + r, cy + r * 0.4); cv.lineTo(cx + r * 0.2, cy + r * 0.4);
        cv.lineTo(cx + r * 0.2, cy + r); cv.closePath();
        cv.fillStyle = Art.WHITE; cv.fill(); cv.strokeStyle = Art.INK; cv.lineWidth = 5; cv.stroke();
    } else if (b.kind === 2 || b.kind === 3 || b.kind === 4) {
        Art.drawToggleIcon(cv, b.kind, cx, cy, b.h * 0.21, b.on);
    } else if (b.kind === 5) {
        var rr2 = b.h * 0.2;
        for (var i = 0; i < 2; i++) {
            var ox = cx - rr2 * 0.55 + i * rr2 * 1.1;
            cv.beginPath(); cv.moveTo(ox - rr2 * 0.5, cy - rr2); cv.lineTo(ox + rr2 * 0.6, cy); cv.lineTo(ox - rr2 * 0.5, cy + rr2); cv.closePath();
            cv.fillStyle = Art.WHITE; cv.fill(); cv.strokeStyle = Art.INK; cv.lineWidth = 4; cv.stroke();
        }
        if (!b.on) Art.disabledCross(cv, cx, cy, b.h * 0.2);
    } else if (b.kind === 6) {
        Art.trophy(cv, b.x + b.w * 0.18, cy, b.h * 0.17);
        var tcx = b.x + b.w * 0.60, size = b.h * 0.34;
        while (size > 12 && Art.textWidth(cv, b.text, size) > b.w * 0.66) size -= 1;
        Art.text(cv, b.text, tcx, cy + size * 0.34, size, Art.WHITE, Art.mix(top, Art.BLACK, 0.55));
    } else {
        var tcx2 = cx, maxW = b.w - 40;
        if (b.icon && Art.iconPic(cv, b.icon, b.x + b.h * 0.66, cy, b.h * 0.33)) {
            tcx2 = cx + b.h * 0.42; maxW = b.w - b.h * 1.05 - 30;
        }
        var size2 = b.h * 0.4;
        var tw = Art.textWidth(cv, b.text, size2);
        if (tw > maxW) size2 *= maxW / tw;
        Art.text(cv, b.text, tcx2, cy + size2 * 0.38, size2, Art.mix(Art.mix(top, Art.BLACK, 0.5), Art.BLACK, 0.3), Art.mix(top, Art.BLACK, 0.7));
        Art.text(cv, b.text, tcx2, cy + size2 * 0.34, size2, Art.WHITE, Art.mix(top, Art.BLACK, 0.55));
    }
    cv.restore();
};

Art.disabledCross = function (cv, cx, cy, r) {
    cv.strokeStyle = '#E53935'; cv.lineWidth = Math.max(6, r * 0.42); cv.lineCap = 'round';
    cv.beginPath(); cv.moveTo(cx - r * 1.25, cy + r * 1.05); cv.lineTo(cx + r * 1.2, cy - r * 1.3); cv.stroke();
};

Art.drawToggleIcon = function (cv, kind, cx, cy, r, on) {
    cv.save();
    if (kind === 2) {
        cv.beginPath();
        cv.moveTo(cx - r, cy - r * 0.4); cv.lineTo(cx - r * 0.3, cy - r * 0.4); cv.lineTo(cx + r * 0.3, cy - r);
        cv.lineTo(cx + r * 0.3, cy + r); cv.lineTo(cx - r * 0.3, cy + r * 0.4); cv.lineTo(cx - r, cy + r * 0.4); cv.closePath();
        cv.fillStyle = Art.WHITE; cv.fill(); cv.strokeStyle = Art.INK; cv.lineWidth = 4; cv.stroke();
        if (on) {
            cv.strokeStyle = Art.alpha(Art.WHITE, 0.95); cv.lineWidth = 7;
            cv.beginPath(); cv.arc(cx, cy, r * 0.95, -0.9, 0.9); cv.stroke();
            cv.strokeStyle = Art.alpha(Art.WHITE, 0.55); cv.lineWidth = 5;
            cv.beginPath(); cv.arc(cx, cy, r * 1.5, -0.9, 0.9); cv.stroke();
        } else Art.disabledCross(cv, cx, cy, r);
    } else if (kind === 3) {
        cv.fillStyle = Art.WHITE;
        cv.beginPath(); cv.ellipse(cx - r * 0.75, cy + r * 0.65, r * 0.5, r * 0.4, -0.3, 0, 7); cv.fill();
        cv.strokeStyle = Art.INK; cv.lineWidth = 4; cv.stroke();
        cv.beginPath(); cv.ellipse(cx + r * 0.65, cy + r * 0.2, r * 0.5, r * 0.4, -0.3, 0, 7); cv.fill(); cv.stroke();
        cv.strokeStyle = Art.WHITE; cv.lineWidth = 9; cv.lineCap = 'round';
        cv.beginPath(); cv.moveTo(cx - r * 0.25, cy + r * 0.65); cv.lineTo(cx - r * 0.25, cy - r * 1.05);
        cv.lineTo(cx + r * 1.15, cy - r * 1.5); cv.lineTo(cx + r * 1.15, cy + r * 0.2); cv.stroke();
        if (!on) Art.disabledCross(cv, cx, cy, r);
    } else if (kind === 4) {
        cv.strokeStyle = Art.WHITE; cv.lineWidth = 9;
        rr(cv, cx - r * 0.5, cy - r, r, r * 2, r * 0.3); cv.stroke();
        cv.fillStyle = Art.alpha(Art.WHITE, 0.95); cv.beginPath(); cv.arc(cx, cy + r * 0.58, r * 0.15, 0, 7); cv.fill();
        cv.strokeStyle = Art.alpha(Art.WHITE, 0.95); cv.lineWidth = 7;
        cv.beginPath(); cv.arc(cx - r * 0.9, cy, r * 0.55, 2.1, 4.2); cv.stroke();
        cv.beginPath(); cv.arc(cx + r * 0.9, cy, r * 0.55, -1.05, 1.05); cv.stroke();
        if (!on) Art.disabledCross(cv, cx, cy, r);
    }
    cv.restore();
};

/* ---------- иконки ---------- */
Art.coin = function (cv, cx, cy, r) {
    cv.save();
    cv.fillStyle = Art.alpha(Art.BLACK, 0.25); cv.beginPath(); cv.arc(cx + r * 0.1, cy + r * 0.14, r, 0, 7); cv.fill();
    cv.fillStyle = radGrad(cv, cx - r * 0.35, cy - r * 0.4, r * 1.5,
        ['#FFFCC0', '#FFD24A', '#E08A00'], [0, 0.55, 1]);
    cv.beginPath(); cv.arc(cx, cy, r, 0, 7); cv.fill();
    cv.strokeStyle = '#9A5B00'; cv.lineWidth = r * 0.13; cv.stroke();
    cv.strokeStyle = 'rgba(255,246,196,0.9)'; cv.lineWidth = r * 0.1;
    cv.beginPath(); cv.arc(cx, cy, r * 0.7, 0, 7); cv.stroke();
    cv.strokeStyle = 'rgba(179,107,0,0.55)'; cv.lineWidth = r * 0.06;
    cv.beginPath(); cv.arc(cx, cy, r * 0.58, 0, 7); cv.stroke();
    cv.fillStyle = 'rgba(255,255,255,0.85)';
    cv.beginPath(); cv.ellipse(cx - r * 0.25, cy - r * 0.58, r * 0.27, r * 0.2, -0.5, 0, 7); cv.fill();
    cv.fillStyle = 'rgba(255,255,255,0.5)'; cv.beginPath(); cv.arc(cx + r * 0.34, cy + r * 0.42, r * 0.09, 0, 7); cv.fill();
    cv.restore();
};

Art.shield = function (cv, cx, cy, r) {
    cv.save();
    cv.beginPath();
    cv.moveTo(cx - r * 0.85, cy - r * 0.8); cv.quadraticCurveTo(cx, cy - r * 1.1, cx + r * 0.85, cy - r * 0.8);
    cv.quadraticCurveTo(cx + r * 0.95, cy + r * 0.5, cx, cy + r * 1.1);
    cv.quadraticCurveTo(cx - r * 0.95, cy + r * 0.5, cx - r * 0.85, cy - r * 0.8); cv.closePath();
    cv.fillStyle = cv.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    cv.fillStyle.addColorStop(0, '#E8C377'); cv.fillStyle.addColorStop(1, '#8A5F1B');
    cv.fill();
    cv.strokeStyle = '#3A2410'; cv.lineWidth = r * 0.1; cv.stroke();
    cv.fillStyle = radGrad(cv, cx - r * 0.15, cy - r * 0.25, r * 0.6, ['#6B5A48', '#241708']);
    cv.beginPath(); cv.arc(cx, cy - r * 0.05, r * 0.42, 0, 7); cv.fill();
    cv.strokeStyle = '#24150A'; cv.lineWidth = r * 0.06; cv.stroke();
    cv.restore();
};

Art.cannonIcon = function (cv, cx, cy, r) {
    cv.save();
    cv.translate(cx, cy); cv.rotate(-22 * Math.PI / 180); cv.translate(-cx, -cy);
    fillRound(cv, cx - r, cy - r * 0.35, r * 1.9, r * 0.7, r * 0.3, '#4C5466');
    fillRound(cv, cx + r * 0.7, cy - r * 0.45, r * 0.35, r * 0.9, r * 0.15, '#7C8496');
    fillRound(cv, cx - r * 0.8, cy - r * 0.28, r * 1.4, r * 0.2, r * 0.1, 'rgba(255,255,255,0.45)');
    cv.fillStyle = '#C79A46'; cv.fillRect(cx + r * 0.35, cy - r * 0.33, r * 0.13, r * 0.66);
    cv.restore();
    cv.fillStyle = '#7A4520'; cv.beginPath(); cv.arc(cx - r * 0.3, cy + r * 0.45, r * 0.45, 0, 7); cv.fill();
    cv.strokeStyle = '#3A210E'; cv.lineWidth = r * 0.08; cv.stroke();
    cv.fillStyle = '#D9A867'; cv.beginPath(); cv.arc(cx - r * 0.3, cy + r * 0.45, r * 0.15, 0, 7); cv.fill();
};

Art.lock = function (cv, cx, cy, r) {
    cv.save();
    cv.strokeStyle = '#5F6B7C'; cv.lineWidth = r * 0.18;
    cv.beginPath(); cv.arc(cx, cy - r * 0.4, r * 0.45, Math.PI, 0); cv.stroke();
    cv.beginPath(); cv.moveTo(cx - r * 0.45, cy - r * 0.4); cv.lineTo(cx - r * 0.45, cy); cv.moveTo(cx + r * 0.45, cy - r * 0.4); cv.lineTo(cx + r * 0.45, cy); cv.stroke();
    cv.fillStyle = vgrad(cv, cy - r * 0.1, cy + r, ['#DDE3EC', '#8493A8']);
    rr(cv, cx - r * 0.75, cy - r * 0.1, r * 1.5, r * 1.05, r * 0.2); cv.fill();
    strokeRound(cv, cx - r * 0.75, cy - r * 0.1, r * 1.5, r * 1.05, r * 0.2, '#3A4558', r * 0.08);
    cv.fillStyle = '#3A4558'; cv.beginPath(); cv.arc(cx, cy + r * 0.38, r * 0.15, 0, 7); cv.fill();
    cv.restore();
};

Art.check = function (cv, cx, cy, r) {
    cv.save();
    cv.fillStyle = Art.GREEN; cv.beginPath(); cv.arc(cx, cy, r, 0, 7); cv.fill();
    cv.strokeStyle = '#1B6B31'; cv.lineWidth = r * 0.12; cv.stroke();
    cv.strokeStyle = Art.WHITE; cv.lineWidth = r * 0.26; cv.lineCap = 'round'; cv.lineJoin = 'round';
    cv.beginPath(); cv.moveTo(cx - r * 0.45, cy); cv.lineTo(cx - r * 0.1, cy + r * 0.38); cv.lineTo(cx + r * 0.5, cy - r * 0.35); cv.stroke();
    cv.restore();
};

Art.star = function (cv, cx, cy, r, col) {
    cv.save();
    cv.beginPath();
    for (var i = 0; i < 10; i++) {
        var rr2 = (i % 2 === 0) ? r : r * 0.45;
        var a = -PIF / 2 + i * PIF / 5;
        var px = cx + Math.cos(a) * rr2, py = cy + Math.sin(a) * rr2;
        if (i === 0) cv.moveTo(px, py); else cv.lineTo(px, py);
    }
    cv.closePath();
    cv.fillStyle = col; cv.fill();
    cv.strokeStyle = Art.mix(col, Art.BLACK, 0.5); cv.lineWidth = r * 0.12; cv.stroke();
    cv.restore();
};

Art.trophy = function (cv, cx, cy, r) {
    cv.save();
    cv.strokeStyle = '#FFD978'; cv.lineWidth = r * 0.16;
    cv.beginPath(); cv.arc(cx - r * 0.58, cy - r * 0.1, r * 0.37, 1.5, 4.8); cv.stroke();
    cv.beginPath(); cv.arc(cx + r * 0.58, cy - r * 0.1, r * 0.37, -1.66, 1.66); cv.stroke();
    cv.beginPath();
    cv.moveTo(cx - r * 0.62, cy - r * 0.62); cv.lineTo(cx + r * 0.62, cy - r * 0.62);
    cv.lineTo(cx + r * 0.47, cy + r * 0.05);
    cv.quadraticCurveTo(cx, cy + r * 0.72, cx - r * 0.47, cy + r * 0.05); cv.closePath();
    cv.fillStyle = vgrad(cv, cy - r * 0.62, cy + r * 0.55, ['#FFF1A8', '#FFC42E', '#B36B13']); cv.fill();
    cv.strokeStyle = '#5A2A00'; cv.lineWidth = r * 0.09; cv.stroke();
    cv.strokeStyle = '#FFD978'; cv.lineWidth = r * 0.18;
    cv.beginPath(); cv.moveTo(cx, cy + r * 0.53); cv.lineTo(cx, cy + r * 0.95); cv.stroke();
    fillRound(cv, cx - r * 0.48, cy + r * 0.88, r * 0.96, r * 0.2, r * 0.08, '#FFD15A');
    Art.star(cv, cx, cy - r * 0.08, r * 0.28, '#8A4A08');
    cv.strokeStyle = 'rgba(255,255,255,0.55)'; cv.lineWidth = r * 0.06;
    cv.beginPath(); cv.moveTo(cx - r * 0.3, cy - r * 0.45); cv.lineTo(cx + r * 0.24, cy - r * 0.45); cv.stroke();
    cv.restore();
};

Art.skull = function (cv, cx, cy, r) {
    cv.save();
    cv.fillStyle = Art.alpha(Art.BLACK, 0.3); cv.beginPath(); cv.arc(cx + r * 0.06, cy + r * 0.1, r, 0, 7); cv.fill();
    cv.fillStyle = vgrad(cv, cy - r, cy + r, ['#8C2A2A', '#3A0F10']);
    cv.beginPath(); cv.arc(cx, cy, r, 0, 7); cv.fill();
    cv.strokeStyle = '#24150A'; cv.lineWidth = r * 0.12; cv.stroke();
    cv.strokeStyle = 'rgba(232,180,74,0.7)'; cv.lineWidth = r * 0.05;
    cv.beginPath(); cv.arc(cx, cy, r * 0.88, 0, 7); cv.stroke();
    cv.fillStyle = '#F4EEDD'; cv.beginPath(); cv.arc(cx, cy - r * 0.12, r * 0.42, 0, 7); cv.fill();
    fillRound(cv, cx - r * 0.24, cy + r * 0.08, r * 0.48, r * 0.4, r * 0.08, '#F4EEDD');
    cv.fillStyle = '#24150A';
    cv.beginPath(); cv.arc(cx - r * 0.16, cy - r * 0.14, r * 0.11, 0, 7); cv.fill();
    cv.beginPath(); cv.arc(cx + r * 0.16, cy - r * 0.14, r * 0.11, 0, 7); cv.fill();
    cv.beginPath(); cv.moveTo(cx, cy - r * 0.02); cv.lineTo(cx - r * 0.06, cy + r * 0.1); cv.lineTo(cx + r * 0.06, cy + r * 0.1); cv.closePath(); cv.fill();
    cv.strokeStyle = '#24150A'; cv.lineWidth = r * 0.04;
    [-1, 0, 1].forEach(function (i) {
        cv.beginPath(); cv.moveTo(cx + i * r * 0.1, cy + r * 0.26); cv.lineTo(cx + i * r * 0.1, cy + r * 0.44); cv.stroke();
    });
    cv.restore();
};

Art.bossSeal = function (cv, cx, cy, r, t) {
    cv.save();
    cv.strokeStyle = 'rgba(232,180,74,0.85)'; cv.lineWidth = r * 0.075;
    cv.beginPath(); cv.arc(cx, cy - r * 0.08, r * 1.42, 0, 7); cv.stroke();
    for (var i = 0; i < 8; i++) {
        var a = i * PIF / 4 + (t || 0) * 0.15;
        cv.fillStyle = i % 2 ? '#C9A24E' : '#FFD56A';
        cv.save(); cv.translate(cx + Math.cos(a) * r * 1.55, cy - r * 0.08 + Math.sin(a) * r * 1.55);
        cv.rotate(a); cv.beginPath(); cv.moveTo(0, -r * 0.09); cv.lineTo(r * 0.12, 0); cv.lineTo(0, r * 0.09); cv.lineTo(-r * 0.12, 0); cv.fill(); cv.restore();
    }
    cv.restore();
};

Art.gull = function (cv, x, y, s, t) {
    var flap = Math.sin(t * 7) * 0.5;
    cv.save();
    cv.strokeStyle = 'rgba(255,255,255,0.92)'; cv.lineWidth = s * 0.16; cv.lineCap = 'round';
    cv.beginPath(); cv.moveTo(x - s, y - s * (0.1 + flap * 0.5));
    cv.quadraticCurveTo(x - s * 0.5, y - s * (0.55 + flap), x, y);
    cv.quadraticCurveTo(x + s * 0.5, y - s * (0.55 - flap), x + s, y - s * (0.1 - flap * 0.5));
    cv.stroke(); cv.restore();
};

Art.arrowDown = function (cv, x, y, s, t) {
    var by = y - s * 1.9 - Math.abs(Math.sin(t * 5)) * s * 0.5;
    cv.save();
    cv.beginPath();
    cv.moveTo(x, by + s * 1.5); cv.lineTo(x - s * 0.9, by + s * 0.5); cv.lineTo(x - s * 0.38, by + s * 0.5);
    cv.lineTo(x - s * 0.38, by - s * 0.5); cv.lineTo(x + s * 0.38, by - s * 0.5); cv.lineTo(x + s * 0.38, by + s * 0.5);
    cv.lineTo(x + s * 0.9, by + s * 0.5); cv.closePath();
    cv.save(); cv.translate(s * 0.08, s * 0.12); cv.fillStyle = Art.alpha(Art.BLACK, 0.25); cv.fill(); cv.restore();
    cv.fillStyle = '#FFD54F'; cv.fill();
    cv.strokeStyle = '#5A2A00'; cv.lineWidth = s * 0.14; cv.lineJoin = 'round'; cv.stroke();
    cv.restore();
};

/* ---------- фоны и портреты ---------- */
Art.backdropImg = function (cv, w, h, name, dim) {
    dim = (dim === undefined) ? 0.3 : dim;
    var im = Art.images['bg_' + name];
    cv.save();
    if (im) {
        var kk = Math.max(w / im.width, h / im.height);
        var dw = im.width * kk, dh = im.height * kk;
        if (cv.filter !== undefined) {
            var grade = { battle: 'saturate(1.28) brightness(1.10)', place: 'saturate(1.28) brightness(1.10)',
                menu: 'saturate(1.16) brightness(1.04)', loc: 'saturate(1.14) brightness(1.06)',
                shop: 'saturate(1.14) brightness(1.06)', bt: 'saturate(1.14) brightness(1.06)' }[name] || 'saturate(1.08) brightness(1.02)';
            cv.filter = grade;
        }
        cv.drawImage(im, (w - dw) / 2, (h - dh) / 2, dw, dh);
        cv.filter = 'none';
    } else {
        cv.fillStyle = vgrad(cv, 0, h, ['#2E9BEA', '#BDEBFF', '#3BCBEA', '#0A6BB5']);
        cv.fillRect(0, 0, w, h);
    }
    cv.fillStyle = vgrad(cv, 0, h, [Art.alpha(Art.BLACK, dim + 0.26), Art.alpha(Art.BLACK, dim * 0.42), Art.alpha(Art.BLACK, dim + 0.44)]);
    cv.fillRect(0, 0, w, h);
    var rg = cv.createRadialGradient(w / 2, h * 0.48, Math.min(w, h) * 0.28, w / 2, h * 0.48, Math.max(w, h) * 0.72);
    rg.addColorStop(0, 'rgba(0,0,0,0)'); rg.addColorStop(1, 'rgba(0,0,0,0.42)');
    cv.fillStyle = rg; cv.fillRect(0, 0, w, h);
    cv.restore();
    return !!im;
};

Art.captain = function (cv, cx, cy, r, seed, t, forceProcedural, pic) {
    var idx = (pic !== undefined && pic >= 0) ? pic : Math.abs(seed) % 6;
    if (idx === 4) idx = 0;
    if (idx > 6) idx = 0;
    var im = Art.images['cap' + idx];
    var rad = r * 1.2;
    var ccy = cy + r * 0.08;
    cv.save();
    cv.fillStyle = Art.alpha(Art.BLACK, 0.4);
    cv.beginPath(); cv.arc(cx + rad * 0.06, ccy + rad * 0.12, rad * 1.06, 0, 7); cv.fill();
    cv.beginPath(); cv.arc(cx, ccy, rad, 0, 7); cv.clip();
    if (im) {
        var kk = Math.max((rad * 2) / im.width, (rad * 2) / im.height);
        var dw = im.width * kk, dh = im.height * kk;
        cv.drawImage(im, cx - dw / 2, ccy - dh / 2, dw, dh);
    } else {
        cv.fillStyle = '#C98A4E'; cv.fillRect(cx - rad, ccy - rad, rad * 2, rad * 2);
    }
    cv.restore();
    cv.strokeStyle = '#20120A'; cv.lineWidth = rad * 0.1;
    cv.beginPath(); cv.arc(cx, ccy, rad + rad * 0.045, 0, 7); cv.stroke();
    var g = cv.createLinearGradient(cx, ccy - rad, cx, ccy + rad);
    g.addColorStop(0, '#F6DE9E'); g.addColorStop(0.5, '#B07C22'); g.addColorStop(1, '#6B4512');
    cv.strokeStyle = g; cv.lineWidth = rad * 0.075;
    cv.beginPath(); cv.arc(cx, ccy, rad + rad * 0.005, 0, 7); cv.stroke();
    cv.strokeStyle = 'rgba(255,243,206,0.7)'; cv.lineWidth = Math.max(1, rad * 0.016);
    cv.beginPath(); cv.arc(cx, ccy, rad, 0, 7); cv.stroke();
};

Art.islandPic = function (cv, idx, x, y, r) {
    var im = Art.images['island' + idx];
    if (!im) return false;
    Art.disc(cv, im, x, y, r, '#24180C');
    return true;
};

Art.wheel = function (cv, cx, cy, r, rot) {
    var im = Art.images.wheel;
    if (!im) return;
    cv.save();
    cv.translate(cx, cy); cv.rotate(rot); cv.globalAlpha = 0.9;
    cv.drawImage(im, -r, -r, r * 2, r * 2);
    cv.restore();
};

/* ---------- корабль ---------- */
function hullPath(cv, len, c, ins) {
    var l = c * 0.05 + ins;
    var rr2 = len - c * 0.03 - ins;
    var tp = c * 0.14 + ins;
    var bt = c * 0.86 - ins;
    var m = c * 0.5;
    var bow = Math.min(c * 0.95, (rr2 - l) * 0.45);
    var rs = c * 0.16;
    cv.beginPath();
    cv.moveTo(l + rs, tp); cv.lineTo(rr2 - bow, tp);
    cv.bezierCurveTo(rr2 - bow * 0.35, tp, rr2, m - (m - tp) * 0.45, rr2, m);
    cv.bezierCurveTo(rr2, m + (bt - m) * 0.45, rr2 - bow * 0.35, bt, rr2 - bow, bt);
    cv.lineTo(l + rs, bt); cv.quadraticCurveTo(l, bt, l, bt - rs); cv.lineTo(l, tp + rs);
    cv.quadraticCurveTo(l, tp, l + rs, tp); cv.closePath();
}

Art.ship = function (cv, size, c, t, foe, sunk, drawFlag) {
    if (drawFlag === undefined) drawFlag = true;
    var len = size * c, m = c * 0.5;
    var bob = sunk ? 0 : Math.sin(t * 2) * c * 0.015;
    function sh(col) { return sunk ? Art.mix(col, '#0E1218', 0.55) : col; }
    cv.save(); cv.translate(0, bob);
    cv.fillStyle = 'rgba(0,32,60,0.30)';
    cv.beginPath(); cv.ellipse(len / 2, c * 0.61, len * 0.49, c * 0.42, 0, 0, 7); cv.fill();
    var cols = foe ? ['#141018', '#3A2C38', '#5A4650', '#3A2C38', '#141018'] : ['#3A1E0C', '#7A4520', '#A9692F', '#7A4520', '#3A1E0C'];
    hullPath(cv, len, c, 0);
    cv.fillStyle = vgrad(cv, c * 0.10, c * 0.90, cols.map(sh)); cv.fill();
    cv.strokeStyle = sh('#2B160A'); cv.lineWidth = c * 0.038; cv.stroke();
    hullPath(cv, len, c, c * 0.05); cv.strokeStyle = sh(foe ? '#B71C1C' : '#2F8FEF'); cv.lineWidth = c * 0.034; cv.stroke();
    hullPath(cv, len, c, c * 0.085); cv.strokeStyle = Art.alpha(sh(Art.GOLD), 0.75); cv.lineWidth = c * 0.012; cv.stroke();
    hullPath(cv, len, c, c * 0.022); cv.strokeStyle = Art.alpha(sh(Art.GOLD), 0.45); cv.lineWidth = c * 0.01; cv.stroke();
    hullPath(cv, len, c, c * 0.12);
    cv.fillStyle = sh(foe ? '#7A6052' : '#E5BC77'); cv.fill();
    cv.save(); cv.clip();
    var idx = 0, yy = c * 0.22;
    while (yy < c * 0.88) {
        cv.strokeStyle = Art.alpha(sh('#8A5A2B'), 0.45); cv.lineWidth = c * 0.012;
        cv.beginPath(); cv.moveTo(0, yy); cv.lineTo(len, yy); cv.stroke();
        if (idx % 2 === 0) { cv.fillStyle = Art.alpha(sh('#B8874E'), 0.13); cv.fillRect(0, yy, len, c * 0.07); }
        yy += c * 0.07; idx++;
    }
    cv.strokeStyle = 'rgba(255,255,255,0.12)'; cv.lineWidth = c * 0.045;
    cv.beginPath(); cv.moveTo(c * 0.25, m); cv.lineTo(len - c * 0.55, m); cv.stroke();
    cv.restore();
    if (size >= 2) {
        var cnt = size - 1;
        for (var i = 0; i < cnt; i++) {
            var px = c * 0.35 + (len - c * 1.3) * (i + 0.5) / cnt;
            [c * 0.2, c * 0.8].forEach(function (py) {
                cv.fillStyle = sh('#1A1C24'); cv.beginPath(); cv.arc(px, py, c * 0.055, 0, 7); cv.fill();
                cv.strokeStyle = Art.alpha(sh(Art.GOLD), 0.55); cv.lineWidth = c * 0.012; cv.stroke();
            });
        }
    }
    var cw = 0;
    if (size >= 3) {
        cw = c * (size === 4 ? 0.62 : 0.5);
        fillRound(cv, c * 0.1, m - c * 0.27, c * 0.02 + cw, c * 0.54, c * 0.08, sh('#5A3216'));
        cv.fillStyle = vgrad(cv, m - c * 0.24, m + c * 0.24, [sh('#C98A4E'), sh('#9A6231')]);
        rr(cv, c * 0.14, m - c * 0.23, cw - c * 0.04, c * 0.46, c * 0.06); cv.fill();
        cv.strokeStyle = Art.alpha(sh(Art.WHITE), 0.25); cv.lineWidth = c * 0.014;
        cv.beginPath(); cv.moveTo(c * 0.18, m - c * 0.2); cv.lineTo(c * 0.06 + cw, m - c * 0.2); cv.stroke();
        cv.fillStyle = sh(sunk ? '#2A2A34' : '#FFE9A0');
        [[0.34, -0.2], [0.34, 0.2], [0.62, -0.2], [0.62, 0.2]].forEach(function (w) {
            cv.beginPath(); cv.arc(c * 0.14 + cw * w[0], m + c * w[1], c * 0.028, 0, 7); cv.fill();
        });
    }
    var n = size === 1 ? 1 : size === 2 ? 1 : size === 3 ? 2 : 3;
    var sx0 = size >= 3 ? c * 0.12 + cw + c * 0.16 : c * 0.2;
    var sx1 = len - c * 0.5;
    var span = Math.max(sx1 - sx0, c * 0.45);
    var sailH = c * (size === 1 ? 0.66 : size === 2 ? 0.78 : 0.84);
    var firstMast = 0;
    for (var mi = 0; mi < n; mi++) {
        var mx = sx0 + span * (mi + 0.5) / n;
        if (mi === 0) firstMast = mx;
        var y0 = m - sailH / 2, y1 = m + sailH / 2;
        var th = c * 0.14;
        var belly = Math.max(c * 0.3, Math.min(span / n * 0.82, len - mx - c * 0.16));
        var lee = th * 0.55 + belly * 0.3;
        cv.fillStyle = Art.alpha(sh('#3A2410'), 0.16);
        cv.beginPath(); cv.ellipse(mx + belly * 0.25, m, belly * 0.65, th * 0.9, 0, 0, 7); cv.fill();
        if (!sunk) {
            cv.strokeStyle = sh('#4A2A12'); cv.lineWidth = c * 0.05;
            cv.beginPath(); cv.moveTo(mx - th * 0.3, y0); cv.lineTo(mx - th * 0.3, y1); cv.stroke();
            cv.beginPath();
            cv.moveTo(mx - th * 0.2, y0);
            cv.quadraticCurveTo(mx + belly, m, mx - th * 0.2, y1);
            cv.lineTo(mx + th * 0.55 + belly * 0.06, y1);
            cv.quadraticCurveTo(mx + lee, m, mx + th * 0.55 + belly * 0.06, y0);
            cv.closePath();
            cv.fillStyle = hgrad(cv, mx - th * 0.3, mx + lee, foe
                ? ['#6A567E', '#8A76A0', '#4A3A58', '#2E2438']
                : ['#FFFFFF', '#FFFDF5', '#F3E4C2', '#D9C49A']);
            cv.fill();
            cv.strokeStyle = sh(foe ? '#140F1C' : '#8F7B50'); cv.lineWidth = c * 0.02; cv.stroke();
            cv.strokeStyle = Art.alpha(sh(foe ? '#1C1422' : '#B39C6E'), 0.5); cv.lineWidth = c * 0.012;
            for (var s = 1; s <= 2; s++) {
                var fy = s / 3, sy = y0 + sailH * fy;
                var bw = belly * 0.92 * Math.sin(fy * PIF);
                cv.beginPath(); cv.moveTo(mx - th * 0.2, sy); cv.quadraticCurveTo(mx + bw, sy + c * 0.018, mx + th * 0.55 + belly * 0.2, sy); cv.stroke();
            }
            cv.strokeStyle = 'rgba(255,255,255,0.55)'; cv.lineWidth = c * 0.014;
            cv.beginPath(); cv.moveTo(mx - th * 0.18, y0 + c * 0.06); cv.quadraticCurveTo(mx + belly * 0.98, m, mx - th * 0.18, y1 - c * 0.06); cv.stroke();
            if (foe) {
                cv.strokeStyle = sh('#B71C1C'); cv.lineWidth = c * 0.028;
                cv.beginPath(); cv.moveTo(mx + belly * 0.55, y0 + sailH * 0.18); cv.lineTo(mx + belly * 0.55, y1 - sailH * 0.18); cv.stroke();
            }
            cv.fillStyle = sh('#3A2410'); cv.beginPath(); cv.arc(mx, m, c * 0.065, 0, 7); cv.fill();
            cv.fillStyle = sh('#C49A62'); cv.beginPath(); cv.arc(mx - c * 0.018, m - c * 0.018, c * 0.03, 0, 7); cv.fill();
            if (mi === 0 && size >= 3) {
                cv.strokeStyle = sh('#5A3418'); cv.lineWidth = c * 0.04; cv.beginPath(); cv.arc(mx, m, c * 0.14, 0, 7); cv.stroke();
                cv.strokeStyle = Art.alpha(sh('#D9A867'), 0.8); cv.lineWidth = c * 0.022; cv.beginPath(); cv.arc(mx, m, c * 0.14, 0, 7); cv.stroke();
            }
        } else {
            cv.strokeStyle = sh('#241A16'); cv.lineWidth = c * 0.045;
            cv.beginPath(); cv.moveTo(mx - th * 0.3, m - c * 0.14); cv.lineTo(mx + belly * 0.28, m + c * 0.26);
            cv.lineTo(mx + belly * 0.48, m + c * 0.34); cv.stroke();
            cv.beginPath();
            cv.moveTo(mx - th * 0.22, m - c * 0.22); cv.lineTo(mx + belly * 0.48, m - c * 0.13);
            cv.lineTo(mx + belly * 0.36, m + c * 0.02); cv.lineTo(mx + belly * 0.18, m - c * 0.01);
            cv.lineTo(mx + belly * 0.12, m + c * 0.19); cv.lineTo(mx - th * 0.18, m + c * 0.1); cv.closePath();
            cv.fillStyle = hgrad(cv, mx, mx + belly * 0.55, ['#5B5960', '#34343A', '#20232A']); cv.fill();
            cv.strokeStyle = 'rgba(21,23,28,0.8)'; cv.lineWidth = c * 0.018; cv.stroke();
        }
    }
    if (size >= 2 && !sunk && drawFlag) {
        var fx = firstMast, fl = c * 0.42, w = Math.sin(t * 5) * c * 0.05;
        cv.beginPath(); cv.moveTo(fx, m - c * 0.05);
        cv.quadraticCurveTo(fx - fl * 0.5, m - c * 0.05 + w, fx - fl, m + w * 1.5);
        cv.quadraticCurveTo(fx - fl * 0.5, m + c * 0.1 + w, fx, m + c * 0.09); cv.closePath();
        cv.fillStyle = hgrad(cv, fx - fl, fx, [Art.mix(foe ? '#111018' : '#E53935', Art.BLACK, 0.35), foe ? '#111018' : '#FF5A4A']); cv.fill();
        cv.fillStyle = '#FFFFFF'; cv.beginPath(); cv.arc(fx - fl * 0.45, m + c * 0.02 + w * 0.5, c * 0.032, 0, 7); cv.fill();
    }
    cv.strokeStyle = 'rgba(255,255,255,0.28)'; cv.lineWidth = c * 0.03;
    cv.beginPath(); cv.moveTo(c * 0.2, c * 0.175); cv.lineTo(Math.max(c * 0.3, len - c * 0.9), c * 0.175); cv.stroke();
    if (!sunk) {
        cv.fillStyle = 'rgba(255,255,255,0.5)';
        [[len - c * 0.2, c * 0.34, c * 0.05], [len - c * 0.16, c * 0.5, c * 0.065], [len - c * 0.2, c * 0.66, c * 0.05]].forEach(function (f) {
            cv.beginPath(); cv.arc(f[0], f[1], f[2], 0, 7); cv.fill();
        });
    }
    if (sunk) { hullPath(cv, len, c, 0); cv.fillStyle = 'rgba(0,16,24,0.42)'; cv.fill(); }
    cv.restore();
};

Art.shipMotion = function (cv, size, c, t, foe) {
    var mid = c * 0.5, phase = t * 2.8 + size * 1.7;
    var lanes = Art.lite ? [0] : [-1, 0, 1];
    cv.save();
    for (var li = 0; li < lanes.length; li++) {
        var lane = lanes[li], yBase = mid + lane * c * 0.13;
        cv.beginPath(); cv.moveTo(-c * 0.43, yBase + Math.sin(phase + lane) * c * 0.025);
        for (var step = 1; step <= 5; step++) {
            var u = step / 5, x = -c * 0.43 + c * 0.57 * u;
            cv.lineTo(x, yBase + Math.sin(phase + lane * 1.8 + u * 5.2) * c * (0.025 + 0.025 * u));
        }
        cv.strokeStyle = Art.alpha(Art.WHITE, Art.lite ? 0.16 : 0.12 + (lane + 1) * 0.035);
        cv.lineWidth = c * 0.025; cv.stroke();
    }
    var wake = 0.5 + 0.5 * Math.sin(phase * 1.35);
    cv.fillStyle = Art.alpha(Art.WHITE, 0.20 + wake * 0.18);
    cv.beginPath(); cv.arc(c * 0.08, mid - c * 0.23, c * (0.022 + wake * 0.012), 0, 7); cv.fill();
    cv.restore();
};

/* ---------- следы, огонь, прицел ---------- */
Art.ripple = function (cv, cx, cy, c, t) {
    var pr = (t * 0.62) % 1, fade = 1 - pr;
    cv.save();
    cv.strokeStyle = Art.alpha(Art.WHITE, 0.58 * fade + 0.12); cv.lineWidth = c * 0.045;
    cv.beginPath(); cv.ellipse(cx, cy, c * (0.16 + pr * 0.30), c * (0.07 + pr * 0.10), 0, 0, 7); cv.stroke();
    if (!Art.lite) {
        cv.strokeStyle = Art.alpha('#BFEFFF', 0.34 * fade); cv.lineWidth = c * 0.028;
        cv.beginPath(); cv.ellipse(cx, cy, c * (0.08 + pr * 0.18), c * (0.035 + pr * 0.06), 0, 0, 7); cv.stroke();
        cv.strokeStyle = Art.alpha(Art.WHITE, 0.40 * fade); cv.lineWidth = c * 0.022;
        cv.beginPath(); cv.moveTo(cx - c * 0.14, cy - c * 0.015); cv.lineTo(cx - c * 0.28, cy - c * 0.05);
        cv.moveTo(cx + c * 0.14, cy + c * 0.015); cv.lineTo(cx + c * 0.28, cy + c * 0.05); cv.stroke();
    }
    cv.fillStyle = 'rgba(255,255,255,0.68)'; cv.beginPath(); cv.arc(cx, cy, c * 0.035, 0, 7); cv.fill();
    cv.restore();
};

Art.crackPlate = function (cv, x, y, c, t) {
    var i = c * 0.12;
    cv.save();
    cv.fillStyle = cv.createLinearGradient(x, y, x + c, y + c);
    cv.fillStyle.addColorStop(0, '#E8EEF6'); cv.fillStyle.addColorStop(1, '#8493A8');
    rr(cv, x + i, y + i, c - 2 * i, c - 2 * i, c * 0.12); cv.fill();
    strokeRound(cv, x + i, y + i, c - 2 * i, c - 2 * i, c * 0.12, '#33415A', c * 0.04);
    cv.fillStyle = '#4A5870';
    [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(function (d) {
        cv.beginPath(); cv.arc(x + i * 2 + d[0] * (c - i * 4), y + i * 2 + d[1] * (c - i * 4), c * 0.035, 0, 7); cv.fill();
    });
    cv.strokeStyle = '#1F2A3C'; cv.lineWidth = c * 0.05; cv.lineJoin = 'round';
    cv.beginPath();
    cv.moveTo(x + c * 0.25, y + c * 0.2); cv.lineTo(x + c * 0.45, y + c * 0.42); cv.lineTo(x + c * 0.38, y + c * 0.55);
    cv.lineTo(x + c * 0.62, y + c * 0.7); cv.lineTo(x + c * 0.74, y + c * 0.82);
    cv.moveTo(x + c * 0.45, y + c * 0.42); cv.lineTo(x + c * 0.29, y + c * 0.51); cv.lineTo(x + c * 0.22, y + c * 0.68);
    if (!Art.lite) {
        cv.moveTo(x + c * 0.38, y + c * 0.55); cv.lineTo(x + c * 0.53, y + c * 0.50);
        cv.moveTo(x + c * 0.62, y + c * 0.7); cv.lineTo(x + c * 0.77, y + c * 0.62);
    }
    cv.stroke();
    var glint = 0.5 + 0.5 * Math.sin(t * 4);
    cv.strokeStyle = Art.alpha(Art.WHITE, 0.14 + glint * 0.22); cv.lineWidth = c * 0.022;
    cv.beginPath(); cv.moveTo(x + c * 0.18, y + c * 0.18); cv.lineTo(x + c * (0.32 + glint * 0.14), y + c * 0.26); cv.stroke();
    cv.restore();
};

Art.hitScorch = function (cv, cx, cy, c, t) {
    var pulse = 0.5 + 0.5 * Math.sin(t * 3.2);
    cv.save();
    if (Art.lite) {
        cv.fillStyle = 'rgba(23,18,15,0.82)'; cv.beginPath(); cv.arc(cx, cy, c * 0.34, 0, 7); cv.fill();
        cv.strokeStyle = 'rgba(9,13,18,0.78)'; cv.lineWidth = c * 0.028;
        cv.beginPath(); cv.moveTo(cx - c * 0.04, cy); cv.lineTo(cx - c * 0.23, cy - c * 0.19);
        cv.moveTo(cx + c * 0.02, cy); cv.lineTo(cx + c * 0.21, cy + c * 0.16); cv.stroke();
        cv.restore(); return;
    }
    cv.fillStyle = radGrad(cv, cx, cy, c * 0.56, ['rgba(17,21,27,0.88)', 'rgba(48,52,58,0.12)']);
    cv.beginPath(); cv.arc(cx, cy, c * 0.52, 0, 7); cv.fill();
    cv.strokeStyle = 'rgba(13,17,24,0.72)'; cv.lineWidth = c * 0.055;
    cv.beginPath(); cv.arc(cx, cy, c * (0.34 + pulse * 0.025), 0, 7); cv.stroke();
    cv.strokeStyle = Art.alpha('#FF7A32', 0.22 + pulse * 0.12); cv.lineWidth = c * 0.035;
    cv.beginPath(); cv.arc(cx, cy, c * 0.23, 0, 7); cv.stroke();
    cv.strokeStyle = 'rgba(9,13,18,0.82)'; cv.lineWidth = c * 0.028; cv.lineJoin = 'round';
    cv.beginPath();
    cv.moveTo(cx - c * 0.12, cy - c * 0.12); cv.lineTo(cx - c * 0.28, cy - c * 0.29); cv.lineTo(cx - c * 0.22, cy - c * 0.36);
    cv.moveTo(cx + c * 0.10, cy - c * 0.08); cv.lineTo(cx + c * 0.27, cy - c * 0.24);
    if (!Art.lite) {
        cv.moveTo(cx + c * 0.08, cy + c * 0.10); cv.lineTo(cx + c * 0.25, cy + c * 0.28);
        cv.moveTo(cx - c * 0.08, cy + c * 0.10); cv.lineTo(cx - c * 0.24, cy + c * 0.31);
    }
    cv.stroke(); cv.restore();
};

Art.hullDamage = function (cv, cx, cy, c, t) {
    var pulse = 0.5 + 0.5 * Math.sin(t * 3.6);
    cv.save();
    if (Art.lite) {
        cv.fillStyle = 'rgba(23,18,15,0.76)'; cv.beginPath(); cv.arc(cx, cy, c * 0.31, 0, 7); cv.fill();
        cv.strokeStyle = 'rgba(8,11,14,0.88)'; cv.lineWidth = c * 0.03;
        cv.beginPath(); cv.moveTo(cx - c * 0.03, cy); cv.lineTo(cx - c * 0.21, cy - c * 0.15);
        cv.moveTo(cx + c * 0.02, cy); cv.lineTo(cx + c * 0.19, cy + c * 0.14); cv.stroke();
        cv.restore(); return;
    }
    cv.fillStyle = radGrad(cv, cx, cy, c * 0.43, ['rgba(23,18,15,0.92)', 'rgba(59,37,23,0.10)']);
    cv.beginPath(); cv.ellipse(cx, cy, c * 0.34, c * 0.22, 0, 0, 7); cv.fill();
    cv.strokeStyle = 'rgba(8,11,14,0.9)'; cv.lineWidth = c * 0.032; cv.lineJoin = 'round';
    cv.beginPath();
    cv.moveTo(cx - c * 0.04, cy - c * 0.03); cv.lineTo(cx - c * 0.22, cy - c * 0.17); cv.lineTo(cx - c * 0.27, cy - c * 0.12);
    cv.moveTo(cx + c * 0.02, cy + c * 0.02); cv.lineTo(cx + c * 0.20, cy + c * 0.16);
    cv.moveTo(cx - c * 0.02, cy + c * 0.01); cv.lineTo(cx - c * 0.16, cy + c * 0.19);
    cv.moveTo(cx + c * 0.04, cy - c * 0.01); cv.lineTo(cx + c * 0.22, cy - c * 0.16);
    cv.stroke();
    cv.fillStyle = Art.alpha('#FF9A3D', 0.18 + pulse * 0.22);
    cv.beginPath(); cv.arc(cx - c * 0.20, cy - c * 0.18, c * 0.025, 0, 7); cv.fill();
    cv.beginPath(); cv.arc(cx + c * 0.24, cy + c * 0.12, c * 0.018, 0, 7); cv.fill();
    cv.restore();
};

Art.flame = function (cv, cx, cy, r, t, seed) {
    var ph = (t * 12 + seed * 1.7);
    var fl = Math.sin(ph) * r * 0.12, lean = Math.sin(ph * 2 + 1) * r * 0.10;
    cv.save(); cv.translate(cx, cy);
    cv.fillStyle = radGrad(cv, 0, 0, r * 1.5, ['rgba(255,154,46,0.85)', 'rgba(255,154,46,0.28)', 'rgba(255,154,46,0)'], [0, 0.38, 1]);
    cv.beginPath(); cv.arc(0, 0, r * 1.5, 0, 7); cv.fill();
    cv.beginPath();
    cv.moveTo(lean, -r * 1.15 - fl);
    cv.bezierCurveTo(r * 0.9, -r * 0.2, r * 0.7, r * 0.8, 0, r * 0.8);
    cv.bezierCurveTo(-r * 0.7, r * 0.8, -r * 0.9, -r * 0.2, lean, -r * 1.15 - fl);
    cv.closePath();
    cv.fillStyle = vgrad(cv, -r * 1.2, r * 0.8, ['#FFD84D', '#E5391C']); cv.fill();
    cv.beginPath();
    cv.moveTo(r * 0.45, -r * 0.1);
    cv.quadraticCurveTo(r * 0.95 + lean, -r * 0.7 - fl * 0.6, r * 0.62 + lean, -r * 0.95 - fl);
    cv.quadraticCurveTo(r * 0.5, -r * 0.45, r * 0.15, r * 0.2); cv.closePath();
    cv.fillStyle = 'rgba(255,138,30,0.85)'; cv.fill();
    cv.fillStyle = '#FFF3B0';
    cv.beginPath(); cv.ellipse(0, r * 0.17, r * 0.3, r * 0.48, 0, 0, 7); cv.fill();
    cv.restore();
};

Art.wreckDebris = function (cv, cx, cy, c, seed, t) {
    var ph = t * 1.8 + seed * 1.37;
    cv.save();
    cv.translate(cx + Math.sin(ph) * c * 0.08, cy + Math.cos(ph * 0.7) * c * 0.04);
    cv.rotate((-13 + Math.sin(ph * 0.8) * 5) * Math.PI / 180);
    fillRound(cv, -c * 0.32, -c * 0.055, c * 0.42, c * 0.1, c * 0.025, '#754323');
    cv.strokeStyle = 'rgba(36,22,13,0.8)'; cv.lineWidth = c * 0.012;
    cv.beginPath(); cv.moveTo(-c * 0.21, -c * 0.035); cv.lineTo(c * 0.02, -c * 0.035); cv.stroke();
    cv.fillStyle = '#D8B16E'; cv.beginPath(); cv.arc(-c * 0.25, 0, c * 0.016, 0, 7); cv.fill();
    cv.restore();
    cv.save();
    cv.translate(cx - c * 0.04 + Math.cos(ph) * c * 0.11, cy + c * 0.22);
    cv.rotate((18 + Math.sin(ph + 1) * 8) * Math.PI / 180);
    fillRound(cv, -c * 0.20, -c * 0.035, c * 0.36, c * 0.07, c * 0.02, '#4C2B19');
    cv.restore();
    var bubble = (t * 0.65 + seed * 0.19) % 1;
    var by = cy + c * 0.18 - bubble * c * 0.46, br = c * (0.035 + bubble * 0.025);
    cv.strokeStyle = Art.alpha('#E9F8FF', 0.30 + bubble * 0.32); cv.lineWidth = Math.max(1.5, c * 0.018);
    cv.beginPath(); cv.arc(cx + Math.sin(ph) * c * 0.2, by, br, 0, 7); cv.stroke();
};

Art.crosshair = function (cv, cx, cy, c, t) {
    var r = c * 0.42, pulse = 1 + Math.sin(t * 8) * 0.15;
    cv.save();
    cv.strokeStyle = 'rgba(255,59,48,0.95)'; cv.lineWidth = c * 0.07;
    cv.beginPath(); cv.arc(cx, cy, r * pulse, 0, 7); cv.stroke();
    var a = t * 2;
    for (var i = 0; i < 4; i++) {
        var ang = a + i * PIF / 2;
        cv.beginPath();
        cv.moveTo(cx + Math.cos(ang) * r * 0.7, cy + Math.sin(ang) * r * 0.7);
        cv.lineTo(cx + Math.cos(ang) * r * 1.35, cy + Math.sin(ang) * r * 1.35); cv.stroke();
    }
    cv.fillStyle = '#FF3B30'; cv.beginPath(); cv.arc(cx, cy, c * 0.06 * pulse, 0, 7); cv.fill();
    cv.strokeStyle = 'rgba(255,59,48,0.35)'; cv.lineWidth = c * 0.03;
    cv.beginPath(); cv.arc(cx, cy, r * 1.15 * pulse, 0, 7); cv.stroke();
    cv.restore();
};

Art.projectileTrail = function (cv, x, y, sx, sy, progress) {
    var dx = x - sx, dy = y - sy, len = Math.max(1, Math.hypot(dx, dy));
    var nx = dx / len, ny = dy / len, tail = Art.lite ? 22 : 42;
    var fade = Math.max(0.35, Math.min(1, 1 - progress * 0.35));
    cv.save();
    cv.strokeStyle = Art.alpha('#D8E8F4', 0.22 * fade); cv.lineWidth = Art.lite ? 3 : 5;
    cv.beginPath(); cv.moveTo(x - nx * 4, y - ny * 4); cv.lineTo(x - nx * tail, y - ny * tail); cv.stroke();
    if (!Art.lite) {
        cv.strokeStyle = Art.alpha(Art.WHITE, 0.20 * fade); cv.lineWidth = 2;
        cv.beginPath(); cv.moveTo(x - nx * 6 + ny * 4, y - ny * 6 - nx * 4);
        cv.lineTo(x - nx * tail * 0.72 + ny * 4, y - ny * tail * 0.72 - nx * 4); cv.stroke();
    }
    cv.restore();
};

Art.ball = function (cv, x, y, r) {
    cv.save();
    cv.fillStyle = Art.alpha(Art.BLACK, 0.3); cv.beginPath(); cv.arc(x + r * 0.2, y + r * 0.3, r, 0, 7); cv.fill();
    cv.fillStyle = radGrad(cv, x - r * 0.3, y - r * 0.3, r * 1.4, ['#8A93A3', '#1B1F28']);
    cv.beginPath(); cv.arc(x, y, r, 0, 7); cv.fill();
    cv.fillStyle = 'rgba(255,255,255,0.8)'; cv.beginPath(); cv.arc(x - r * 0.35, y - r * 0.35, r * 0.2, 0, 7); cv.fill();
    cv.restore();
};

window.Art = Art;
})();
