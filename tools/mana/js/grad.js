(function () {
  var cv = document.getElementById('mana-grad'); if (!cv) return;
  var ctx = cv.getContext('2d');
  var W0 = 904, H0 = 496, TAU = 2 * Math.PI;
  var PER = 10.8, T1 = 2.8, T2 = 4.0, FADE = 0.4;          // 0–2.8 s gradient kapalı, 2.8–4 s açılır, sonra açık
  var N = 9, XC = 470, DX = 84, W = 0.55 * TAU, SPREAD = 0.6;
  var X = [], RAMP = [], GOLD = [255, 211, 138];
  function hsl(h, s, l) {
    s /= 100; l /= 100;
    var a = s * Math.min(l, 1 - l);
    function f(n) { var k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }
    return [f(0), f(8), f(4)];
  }
  for (var i = 0; i < N; i++) { X.push(XC + (i - 4) * DX); RAMP.push(hsl(210 - 200 * i / (N - 1), 85, 65)); }
  function smooth(u) { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }
  function gAt(t) { return smooth((t - T1) / (T2 - T1)); }
  function gInt(t) {                                         // ∫g dt, analitik: fazlar kare hızından bağımsız
    var L = T2 - T1;
    if (t <= T1) return 0;
    if (t <= T2) { var u = (t - T1) / L; return L * (u * u * u - u * u * u * u / 2); }
    return L / 2 + (t - T2);
  }
  function col(i, g, a) {                                    // kapalıyken hepsi altın; açıldıkça yavaş mavi → hızlı kırmızı
    var c = RAMP[i];
    return 'rgba(' + Math.round(GOLD[0] + (c[0] - GOLD[0]) * g) + ',' + Math.round(GOLD[1] + (c[1] - GOLD[1]) * g) + ',' +
      Math.round(GOLD[2] + (c[2] - GOLD[2]) * g) + ',' + a + ')';
  }
  function arrowHead(x0, y0, x1, y1, s, c) {
    var a = Math.atan2(y1 - y0, x1 - x0);
    ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x1, y1);
    ctx.lineTo(x1 - s * Math.cos(a - 0.45), y1 - s * Math.sin(a - 0.45));
    ctx.lineTo(x1 - s * Math.cos(a + 0.45), y1 - s * Math.sin(a + 0.45)); ctx.fill();
  }
  function rr(x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function txt(s, x, y, a, font, c, align) {
    if (a <= 0.01) return;
    ctx.globalAlpha = a; ctx.fillStyle = c; ctx.font = font; ctx.textAlign = align || 'center';
    ctx.fillText(s, x, y); ctx.globalAlpha = 1;
  }
  var F13 = '600 13px system-ui, sans-serif', F14 = '600 14px system-ui, sans-serif';

  function draw(tt) {
    var t = tt % PER, g = gAt(t), G = gInt(t);
    var bg = ctx.createLinearGradient(0, 0, 0, H0);
    bg.addColorStop(0, '#071027'); bg.addColorStop(1, '#0c1d3d');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W0, H0);
    var PH = [];
    for (var i = 0; i < N; i++) PH.push(W * t + W * SPREAD * (i - 4) / 4 * G);

    // satır adları
    var dim = 'rgba(255,255,255,0.45)';
    txt(manaL('alan', 'field'), 18, 118, 1, F13, dim, 'left'); txt(manaL('protonlar', 'protons'), 18, 252, 1, F13, dim, 'left');
    txt(manaL('sinyal', 'signal'), 18, 380, 1, F13, dim, 'left'); txt(manaL('frekans', 'frequency'), 18, 453, 1, F13, dim, 'left');

    // anahtar: gradient kapalı / açık
    var PX = XC - 100, PY = 12;
    rr(PX, PY, 200, 34, 17); ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fill();
    ctx.lineWidth = 1.4; ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.stroke();
    ctx.globalAlpha = g; ctx.strokeStyle = 'rgba(255,211,138,0.9)'; ctx.stroke(); ctx.globalAlpha = 1;
    rr(PX + 14, PY + 9, 34, 16, 8); ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fill();
    ctx.globalAlpha = g; ctx.fillStyle = 'rgba(255,211,138,0.9)'; ctx.fill(); ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(PX + 22 + 18 * g, PY + 17, 6, 0, TAU); ctx.fill();
    txt(manaL('gradient kapalı', 'gradient off'), PX + 60, PY + 22, 1 - g, '700 15px system-ui, sans-serif', 'rgba(255,255,255,0.85)', 'left');
    txt(manaL('gradient açık', 'gradient on'), PX + 60, PY + 22, g, '700 15px system-ui, sans-serif', 'rgba(255,211,138,1)', 'left');

    // sütun kılavuzları: açıkken her proton, sinyali ve frekansı aynı dikeyde
    ctx.setLineDash([3, 6]); ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.04 + 0.12 * g).toFixed(3) + ')';
    ctx.beginPath();
    for (var c0 = 0; c0 < N; c0++) { ctx.moveTo(X[c0], 162); ctx.lineTo(X[c0], 438); }
    ctx.stroke(); ctx.setLineDash([]);

    // alan: kapalıyken her yerde eşit, açıkken soldan sağa artar
    var BY = 152, xa = X[0] - 36, xb = X[N - 1] + 36;
    function Lx(x) { return 52 + g * 28 * (x - XC) / (4 * DX); }
    ctx.fillStyle = 'rgba(110,170,255,0.08)';
    ctx.beginPath(); ctx.moveTo(xa, BY); ctx.lineTo(xa, BY - Lx(xa)); ctx.lineTo(xb, BY - Lx(xb)); ctx.lineTo(xb, BY); ctx.closePath(); ctx.fill();
    ctx.setLineDash([5, 5]); ctx.strokeStyle = 'rgba(140,190,255,0.35)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(xa, BY - Lx(xa)); ctx.lineTo(xb, BY - Lx(xb)); ctx.stroke(); ctx.setLineDash([]);
    for (var a1 = 0; a1 < N; a1++) {
      var L = Lx(X[a1]), fc = 'rgba(150,195,255,0.95)';
      ctx.strokeStyle = fc; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(X[a1], BY); ctx.lineTo(X[a1], BY - L + 9); ctx.stroke();
      arrowHead(X[a1], BY, X[a1], BY - L, 12, fc);
    }
    txt(manaL('her yerde aynı alan', 'same field everywhere'), XC, 86, 1 - g, F14, 'rgba(170,205,255,0.9)');
    txt(manaL('zayıf alan', 'weak field'), X[0], BY - Lx(X[0]) - 12, g, F14, 'rgba(170,205,255,0.9)');
    txt(manaL('güçlü alan', 'strong field'), X[N - 1], BY - Lx(X[N - 1]) - 12, g, F14, 'rgba(170,205,255,0.9)');

    // kesit ve protonlar
    rr(100, 172, 740, 140, 18); ctx.fillStyle = 'rgba(255,255,255,0.035)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1.2; ctx.stroke();
    var PY0 = 292, EY = 216, RX = 20, RY = 6;
    for (var p = 0; p < N; p++) {
      var cx = X[p], ph = PH[p], cc = col(p, g, 1);
      ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(cx, PY0); ctx.lineTo(cx, EY - 16); ctx.stroke();
      ctx.setLineDash([2, 4]); ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.ellipse(cx, EY, RX, RY, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = col(p, g, 0.5); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(cx, EY, RX, RY, 0, ph - 1.4, ph); ctx.stroke();
      var tx = cx + RX * Math.cos(ph), ty = EY + RY * Math.sin(ph);
      var ang = Math.atan2(ty - PY0, tx - cx), hx = tx - 9 * Math.cos(ang), hy = ty - 9 * Math.sin(ang);
      ctx.strokeStyle = cc; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx, PY0); ctx.lineTo(hx, hy); ctx.stroke();
      arrowHead(cx, PY0, tx, ty, 12, cc);
      ctx.save(); ctx.shadowColor = cc; ctx.shadowBlur = 10;
      ctx.fillStyle = cc; ctx.beginPath(); ctx.arc(cx, PY0, 5.5, 0, TAU); ctx.fill(); ctx.restore();
    }
    txt(manaL('hepsi aynı hızda döner', 'all spin at the same rate'), XC, 334, 1 - g, F13, 'rgba(255,255,255,0.7)');
    txt(manaL('yavaş', 'slow'), X[0], 334, g, F13, 'rgba(255,255,255,0.7)');
    txt(manaL('hızlı', 'fast'), X[N - 1], 334, g, F13, 'rgba(255,255,255,0.7)');

    // sinyal: her proton kendi hızında salınır
    var WY = 376, WW = 64;
    for (var s = 0; s < N; s++) {
      var cyc = 1.5 * (1 + SPREAD * g * (s - 4) / 4), x0 = X[s] - WW / 2;
      ctx.strokeStyle = col(s, g, 0.95); ctx.lineWidth = 2.2; ctx.beginPath();
      for (var k = 0; k <= 48; k++) {
        var u = k / 48, y = WY - 17 * Math.sin(PH[s] - TAU * cyc * u);
        if (k === 0) ctx.moveTo(x0 + u * WW, y); else ctx.lineTo(x0 + u * WW, y);
      }
      ctx.stroke();
    }

    // frekans ekseni: kapalıyken hepsi tek noktada, açıkken her biri kendi yerinde
    var AY = 448;
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(104, AY); ctx.lineTo(836, AY); ctx.stroke();
    arrowHead(104, AY, 846, AY, 10, 'rgba(255,255,255,0.35)');
    for (var d = 0; d < N; d++) {
      var px = XC + g * (X[d] - XC), dc = col(d, g, 1);
      ctx.save(); ctx.shadowColor = dc; ctx.shadowBlur = 12;
      ctx.fillStyle = dc; ctx.beginPath(); ctx.arc(px, AY, 7, 0, TAU); ctx.fill(); ctx.restore();
    }
    txt(manaL('tek frekans: yerler ayırt edilemez', 'one frequency: positions cannot be told apart'), XC, 428, 1 - g, F14, 'rgba(255,211,138,0.95)');
    txt(manaL('düşük', 'low'), X[0], 476, 1, F13, 'rgba(255,255,255,0.55)');
    txt(manaL('yüksek', 'high'), X[N - 1], 476, 1, F13, 'rgba(255,255,255,0.55)');
    txt(manaL('her konumun kendi frekansı var', 'each position has its own frequency'), XC, 476, g, '700 15px system-ui, sans-serif', 'rgba(255,211,138,1)');

    // döngü başı ve sonu yumuşak geçiş
    var fa = t < FADE ? 1 - t / FADE : (t > PER - FADE ? (t - PER + FADE) / FADE : 0);
    if (fa > 0) { ctx.fillStyle = 'rgba(9,22,48,' + fa.toFixed(3) + ')'; ctx.fillRect(0, 0, W0, H0); }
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
