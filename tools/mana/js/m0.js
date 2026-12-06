(function () {
  var cv = document.getElementById('mana-m0'); if (!cv) return;
  var ctx = cv.getContext('2d');
  var W0 = 904, H0 = 496, TAU = 2 * Math.PI, PER = 11;   // bir döngü 11 s: çırpınma → eşleşme → fazlalık → M₀
  var EQF = '"Cambria Math","STIX Two Math",Cambria,"Times New Roman",serif';
  function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function rr(p, x, y, w, h, r) {
    p.moveTo(x + r, y); p.lineTo(x + w - r, y); p.arcTo(x + w, y, x + w, y + r, r); p.lineTo(x + w, y + h - r);
    p.arcTo(x + w, y + h, x + w - r, y + h, r); p.lineTo(x + r, y + h); p.arcTo(x, y + h, x, y + h - r, r);
    p.lineTo(x, y + r); p.arcTo(x, y, x + r, y, r); p.closePath();
  }
  function arrow(x, y, dir, len, col, w) {               // dir: +1 yukarı, -1 aşağı; (x, y) okun ortası
    var y0 = y + dir * len / 2, y1 = y - dir * len / 2;
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1); ctx.stroke();
    var s = Math.max(5, w * 2.6);
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, y1 - dir * 1);
    ctx.lineTo(x - s * 0.55, y1 + dir * s); ctx.lineTo(x + s * 0.55, y1 + dir * s); ctx.fill();
  }
  function smooth(a, b, t) { var u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); }

  // büyütülmüş kesit: 16 × 7 hücre; yan yana iki hücre bir yuva. 51 yuvada ↑↓ çifti (sırası rastgele), 5 yuvada iki fazla ↑
  var rnd = rng(17), COLS = 16, ROWS = 7, GX = 336, GY = 112, CW = 24, CH = 50;
  var slots = [];
  for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c += 2) slots.push([r, c]);
  for (var i = slots.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), tmp = slots[i]; slots[i] = slots[j]; slots[j] = tmp; }
  var A = [];                                           // {x, y, dir, extra, pair, f, p}
  slots.forEach(function (s, k) {
    var x0 = GX + s[1] * CW + CW / 2, y0 = GY + s[0] * CH, extra = k < 5;
    var d0 = extra ? 1 : (rnd() < 0.5 ? 1 : -1);
    [0, 1].forEach(function (q) {
      A.push({ x: x0 + q * CW + (rnd() - 0.5) * 3, y: y0 + (rnd() - 0.5) * 4, dir: extra ? 1 : (q ? -d0 : d0),
               extra: extra, pair: extra ? -1 : k, f: 2 + rnd() * 5, p: rnd() * TAU, tilt: (rnd() - 0.5) * 0.25 });
    });
  });
  var EXTRA = A.filter(function (a) { return a.extra; });
  var MX = 812, MY0 = 372, MY1 = 150;                   // M₀ okunun yeri

  function draw(tt) {
    var t = tt % PER;
    var g = ctx.createLinearGradient(0, 0, 0, H0);
    g.addColorStop(0, '#071027'); g.addColorStop(1, '#0c1d3d');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W0, H0);
    // evreler (soldaki ölçü aleti de bunlara bağlı)
    var shake = 1 - smooth(1.6, 3, t);                  // 0–3 s: ısı çırpındırır
    var pairFade = smooth(3.4, 5.2, t);                 // 3.4–5.2 s: çiftler birbirini götürür
    var glow = smooth(5.2, 6.2, t);                     // fazlalık parlar
    var fly = smooth(6.8, 8.8, t);                      // fazlalık M₀ okunda toplanır
    var reset = smooth(10.3, 11, t);                    // döngü başına dön
    var grow = smooth(7.6, 9.2, t) * (1 - reset);       // M₀ oku büyür; bobinin duyduğu sinyal de onunla
    // doku (bedenden bir parça): içinde ışıldayan sayısız proton
    var tp = new Path2D(); rr(tp, 40, 352, 220, 104, 24);
    var tg = ctx.createLinearGradient(0, 352, 0, 456);
    tg.addColorStop(0, 'rgba(214,120,140,0.42)'); tg.addColorStop(1, 'rgba(150,70,105,0.42)');
    ctx.fillStyle = tg; ctx.fill(tp); ctx.strokeStyle = 'rgba(255,190,200,0.45)'; ctx.lineWidth = 1.2; ctx.stroke(tp);
    var sr = rng(5);
    for (var k = 0; k < 110; k++) {
      var u = sr(), v = sr(), w = sr(), px = 52 + 196 * u, py = 362 + 84 * v;
      ctx.fillStyle = 'rgba(255,225,200,' + (0.3 + 0.4 * (0.5 + 0.5 * Math.sin(tt * (1 + 2 * w) + 9 * u))).toFixed(3) + ')';
      ctx.fillRect(px, py, 1.6, 1.6);
    }
    ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText(manaL('doku', 'tissue'), 120, 440);
    // büyüteç: dokudaki küçük bir bölge sağdaki panelde büyütülmüş
    ctx.strokeStyle = 'rgba(170,215,255,0.85)'; ctx.lineWidth = 1.2; ctx.strokeRect(232, 380, 18, 18);
    ctx.setLineDash([5, 5]); ctx.strokeStyle = 'rgba(170,215,255,0.35)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(250, 380); ctx.lineTo(312, 22); ctx.moveTo(250, 398); ctx.lineTo(312, 474); ctx.stroke();
    ctx.setLineDash([]);
    // alıcı bobin: dokunun hemen üstünde bakır sarımlar; fazlalık toplanınca parlar
    ctx.save();
    if (grow > 0) { ctx.shadowColor = 'rgba(255,210,120,' + (0.9 * grow).toFixed(3) + ')'; ctx.shadowBlur = 14 * grow; }
    ctx.strokeStyle = 'rgb(' + Math.round(208 + 47 * grow) + ',' + Math.round(138 + 73 * grow) + ',' + Math.round(74 + 64 * grow) + ')';
    ctx.lineWidth = 4;
    for (var q = 0; q < 3; q++) { ctx.beginPath(); ctx.ellipse(150, 314 + q * 8, 92, 18, 0, 0, TAU); ctx.stroke(); }
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText(manaL('alıcı bobin', 'receive coil'), 165, 280);
    // kablo: bobinden ölçü aletine; sinyal varken üstünde akan ışık noktaları
    var C0 = [58, 322], C1 = [24, 280], C2 = [72, 232], C3 = [98, 200];
    function bez(s, i) { var r = 1 - s; return r * r * r * C0[i] + 3 * r * r * s * C1[i] + 3 * r * s * s * C2[i] + s * s * s * C3[i]; }
    ctx.strokeStyle = 'rgba(170,215,255,0.55)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(C0[0], C0[1]); ctx.bezierCurveTo(C1[0], C1[1], C2[0], C2[1], C3[0], C3[1]); ctx.stroke();
    if (grow > 0) {
      ctx.fillStyle = 'rgba(255,211,138,' + grow.toFixed(3) + ')';
      for (var d = 0; d < 4; d++) { var sd = (tt * 0.7 + d / 4) % 1; ctx.beginPath(); ctx.arc(bez(sd, 0), bez(sd, 1), 3.2, 0, TAU); ctx.fill(); }
    }
    // ölçü aleti: çiftler birbirini götürürken ibre sıfırda titrer; fazlalık toplanınca kalkar
    var hp = new Path2D(); rr(hp, 48, 40, 204, 160, 14);
    ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.strokeStyle = 'rgba(170,215,255,0.35)'; ctx.lineWidth = 1; ctx.fill(hp); ctx.stroke(hp);
    var DX = 150, DY = 166, RD = 92, A0 = Math.PI + 0.3, A1 = TAU - 0.3;
    ctx.strokeStyle = 'rgba(170,215,255,0.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(DX, DY, RD, A0, A1); ctx.stroke();
    for (var k2 = 0; k2 <= 10; k2++) {
      var aa = A0 + (A1 - A0) * k2 / 10, r1 = RD - (k2 % 5 ? 7 : 13);
      ctx.beginPath(); ctx.moveTo(DX + RD * Math.cos(aa), DY + RD * Math.sin(aa));
      ctx.lineTo(DX + r1 * Math.cos(aa), DY + r1 * Math.sin(aa)); ctx.stroke();
    }
    var val = 0.02 + 0.015 * Math.sin(tt * 23) * Math.sin(tt * 7.3) + 0.8 * grow + 0.012 * grow * Math.sin(tt * 9);
    var an = A0 + (A1 - A0) * val;
    if (grow > 0) {
      ctx.strokeStyle = 'rgba(255,211,138,' + grow.toFixed(3) + ')'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(DX, DY, RD, A0, an); ctx.stroke();
    }
    ctx.strokeStyle = 'rgb(' + Math.round(235 + 20 * grow) + ',' + Math.round(240 - 29 * grow) + ',' + Math.round(255 - 117 * grow) + ')';
    ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(DX, DY);
    ctx.lineTo(DX + (RD - 10) * Math.cos(an), DY + (RD - 10) * Math.sin(an)); ctx.stroke();
    ctx.fillStyle = 'rgba(235,240,255,0.95)'; ctx.beginPath(); ctx.arc(DX, DY, 5, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText(manaL('sinyal', 'signal'), DX, DY + 26);
    // büyütülmüş kesit paneli
    var pp = new Path2D(); rr(pp, 312, 22, 580, 452, 14);
    ctx.fillStyle = 'rgba(255,255,255,0.04)'; ctx.strokeStyle = 'rgba(170,215,255,0.35)'; ctx.lineWidth = 1; ctx.fill(pp); ctx.stroke(pp);
    ctx.fillStyle = '#ffd38a'; ctx.font = '800 26px system-ui, sans-serif';
    ctx.fillText(manaL('milyonda yalnız 10 fazla', 'only 10 extra per million'), 602, 72);
    // protonlar
    for (var n = 0; n < A.length; n++) {
      var a = A[n];
      var flip = shake > 0 && Math.sin(a.f * tt + a.p) > 1 - 0.9 * shake;
      var dir = flip ? -a.dir : a.dir;
      if (a.extra) {
        var x = a.x + (MX - a.x) * fly, y = a.y + (((MY0 + MY1) / 2) - a.y) * fly;
        var al = (1 - fly * 0.9) * (1 - reset);
        var col = glow > 0 && !flip ? 'rgba(255,' + Math.round(255 - 45 * glow) + ',' + Math.round(255 - 140 * glow) + ',' + al.toFixed(3) + ')'
                                    : 'rgba(255,255,255,' + (0.9 * al).toFixed(3) + ')';
        if (glow > 0) { ctx.save(); ctx.shadowColor = 'rgba(255,210,120,' + (0.9 * glow * al).toFixed(3) + ')'; ctx.shadowBlur = 12; }
        arrow(x, y, dir, 28, col, 2.2 + glow);
        if (glow > 0) ctx.restore();
      } else {
        var al2 = (0.9 - 0.75 * pairFade) * (1 - reset) + 0.9 * reset;
        if (reset > 0) al2 = 0.15 + 0.75 * reset;
        arrow(a.x, a.y, dir, 28, 'rgba(235,240,255,' + al2.toFixed(3) + ')', 1.8);
      }
    }
    // çiftleri birleştiren köprü: ↑ ile ↓ birbirini götürür
    if (pairFade > 0 && pairFade < 1) {
      ctx.strokeStyle = 'rgba(170,215,255,' + (0.6 * Math.sin(Math.PI * pairFade)).toFixed(3) + ')'; ctx.lineWidth = 1.4;
      for (var m = 0; m < A.length; m += 2) {
        if (A[m].extra) continue;
        ctx.beginPath(); ctx.moveTo(A[m].x, A[m].y + 20); ctx.lineTo(A[m].x, A[m].y + 24);
        ctx.lineTo(A[m + 1].x, A[m + 1].y + 24); ctx.lineTo(A[m + 1].x, A[m + 1].y + 20); ctx.stroke();
      }
    }
    // M₀: fazlalığın toplamı
    if (grow > 0) {
      var top = MY0 - (MY0 - MY1) * grow;
      ctx.save(); ctx.shadowColor = 'rgba(255,210,120,0.9)'; ctx.shadowBlur = 18;
      ctx.strokeStyle = 'rgba(255,211,138,' + grow.toFixed(3) + ')'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(MX, MY0); ctx.lineTo(MX, top + 18); ctx.stroke();
      ctx.fillStyle = 'rgba(255,211,138,' + grow.toFixed(3) + ')'; ctx.beginPath();
      ctx.moveTo(MX, top - 4); ctx.lineTo(MX - 15, top + 22); ctx.lineTo(MX + 15, top + 22); ctx.fill();
      ctx.restore();
      ctx.fillStyle = 'rgba(255,211,138,' + grow.toFixed(3) + ')'; ctx.textAlign = 'left';
      ctx.font = 'italic 30px ' + EQF; ctx.fillText('M', MX + 20, MY0 - 70);
      var wm = ctx.measureText('M').width; ctx.font = 'italic 17px ' + EQF; ctx.fillText('0', MX + 21 + wm, MY0 - 62);
    }
    ctx.textAlign = 'left';
  }

  var t0 = null;
  function frame(now) {
    requestAnimationFrame(frame);
    if (cv.offsetParent === null) { t0 = null; return; }    // sayfa görünmüyorsa çizme; açılınca baştan başla
    var w = Math.round(cv.getBoundingClientRect().width * (window.devicePixelRatio || 1));
    if (w > 0 && w !== cv.width) { cv.width = w; cv.height = Math.round(w * H0 / W0); }
    if (t0 === null) t0 = now;
    ctx.setTransform(cv.width / W0, 0, 0, cv.width / W0, 0, 0);
    draw((now - t0) / 1000);
  }
  requestAnimationFrame(frame);
})();
