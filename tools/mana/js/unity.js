(function () {
  var cv = document.getElementById('mana-unity'); if (!cv) return;
  var ctx = cv.getContext('2d');
  var W0 = 904, H0 = 496, TAU = 2 * Math.PI;
  var BW = 88, BH = 110, GAP = 22, BX0 = 24, CY = 218, IX = 700, IS = 180;
  // bütün aşamalar hep birlikte etkin; kutudan kutuya ilerleyen nabız ve döngü yok (kullanıcı isteği)
  // ilimler: ad, renk, kapsadığı kutular (son grup görüntüyü de kapsar)
  var ILM = [[['Kuantum', 'Quantum'], '#C9A7FF', 0, 0], [['Termodinamik', 'Thermodynamics'], '#FF9E7A', 1, 1],   // ad: [Türkçe, English]
             [['Dinamik', 'Dynamics'], '#FFC46B', 2, 2], [['Elektromanyetizma', 'Electromagnetism'], '#8EC5FF', 3, 4],
             [['Sinyal işleme', 'Signal processing'], '#5FD4B8', 5, 6]];
  var COL = ['#C9A7FF', '#FF9E7A', '#FFC46B', '#8EC5FF', '#8EC5FF', '#5FD4B8'];
  var LAB = [['proton döner', 'proton spins'], ['milyonda 10 fazla', '+10 per million'], ['RF yatırır', 'RF tips'],
             ['bobinde sinyal', 'signal in coil'], ['gradient adres', 'gradient address'], ['k-uzayı dolar', 'k-space fills']];
  function bx(i) { return BX0 + i * (BW + GAP); }
  function cxOf(i) { return bx(i) + BW / 2; }
  function clamp(u) { return Math.max(0, Math.min(1, u)); }
  function hash(a, b) { var s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); }
  function rr(x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function txt(s, x, y, font, col, align) { ctx.fillStyle = col; ctx.font = font; ctx.textAlign = align || 'center'; ctx.fillText(s, x, y); }
  function arrow(x0, y0, x1, y1, col, w, hs) {
    var a = Math.atan2(y1 - y0, x1 - x0);
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0);
    ctx.lineTo(x1 - hs * 0.7 * Math.cos(a), y1 - hs * 0.7 * Math.sin(a)); ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x1, y1);
    ctx.lineTo(x1 - hs * Math.cos(a - 0.45), y1 - hs * Math.sin(a - 0.45));
    ctx.lineTo(x1 - hs * Math.cos(a + 0.45), y1 - hs * Math.sin(a + 0.45)); ctx.fill();
  }
  // küçük kesit görüntüsü (T₁ ağırlıklı)
  function gray(v, a) { var b = Math.round(255 * (0.05 + 0.95 * v * a)); return 'rgb(' + b + ',' + b + ',' + b + ')'; }
  function blob(cx, cy, rx, ry, amp, lobes) {
    ctx.beginPath();
    for (var k = 0; k <= 160; k++) {
      var th = TAU * k / 160, f = 1 + amp * Math.sin(lobes * th);
      if (k === 0) ctx.moveTo(cx + rx * f * Math.cos(th), cy + ry * f * Math.sin(th));
      else ctx.lineTo(cx + rx * f * Math.cos(th), cy + ry * f * Math.sin(th));
    }
    ctx.closePath();
  }
  function head(cx, cy, a) {
    var v = [1, 0.62, 0.42, 0.16];
    ctx.fillStyle = gray(v[0], a); blob(cx, cy, 64, 78, 0, 0); ctx.fill();
    ctx.fillStyle = '#0a0a0a'; blob(cx, cy, 58, 72, 0, 0); ctx.fill();
    ctx.fillStyle = gray(v[3], a); blob(cx, cy, 55, 69, 0, 0); ctx.fill();
    ctx.fillStyle = gray(v[2], a); blob(cx, cy, 52, 66, 0.035, 11); ctx.fill();
    ctx.fillStyle = gray(v[1], a); blob(cx, cy, 38, 51, 0.07, 9); ctx.fill();
    ctx.fillStyle = gray(v[3], a);
    ctx.beginPath(); ctx.ellipse(cx - 9, cy - 4, 6, 17, 0.25, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 9, cy - 4, 6, 17, -0.25, 0, TAU); ctx.fill();
  }

  // kutulardaki küçük hareketler
  var G = [
    function (cx, cy, tt) {                                  // 1 · proton B ekseni etrafında döner
      ctx.setLineDash([3, 3]); ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(cx, cy + 34); ctx.lineTo(cx, cy - 42); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(cx, cy - 24, 18, 5, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      var ph = TAU * 0.8 * tt;
      arrow(cx, cy + 16, cx + 18 * Math.cos(ph), cy - 24 + 5 * Math.sin(ph), COL[0], 2.6, 9);
      ctx.fillStyle = COL[0]; ctx.beginPath(); ctx.arc(cx, cy + 16, 7, 0, TAU); ctx.fill();
    },
    function (cx, cy, tt) {                                  // 2 · ısıl çalkantı; birkaçı fazladan yukarı
      var step = Math.floor(tt * 2.5);
      for (var r = 0; r < 4; r++) for (var c = 0; c < 5; c++) {
        var x = cx - 30 + 15 * c, y = cy - 26 + 18 * r, extra = (r === 1 && c === 1) || (r === 2 && c === 3);
        var up = extra || hash(r * 5 + c, step) > 0.5, col = extra ? 'rgba(255,211,138,1)' : 'rgba(255,255,255,0.55)';
        if (up) arrow(x, y + 7, x, y - 7, col, extra ? 2.4 : 1.6, 5); else arrow(x, y - 7, x, y + 7, col, 1.6, 5);
      }
    },
    function (cx, cy, tt) {                                  // 3 · RF M'yi yatırır, M dönerek iner ve döner
      var u = (tt % 3.2) / 3.2, R = 34, by = cy + 14;
      ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(cx, by, R, R * 0.3, 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,196,107,0.45)'; ctx.lineWidth = 1.4; ctx.beginPath();
      for (var k = 0; k <= 30; k++) {
        var tk = tt - 0.6 * (1 - k / 30), uk = ((tk % 3.2) + 3.2) % 3.2 / 3.2;
        var th = Math.PI / 2 * Math.sin(Math.PI * uk), ph = TAU * 1.2 * tk;
        var x = cx + R * Math.sin(th) * Math.cos(ph), y = by - R * Math.cos(th) + R * 0.3 * Math.sin(th) * Math.sin(ph);
        if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      var th0 = Math.PI / 2 * Math.sin(Math.PI * u), ph0 = TAU * 1.2 * tt;
      arrow(cx, by, cx + R * Math.sin(th0) * Math.cos(ph0), by - R * Math.cos(th0) + R * 0.3 * Math.sin(th0) * Math.sin(ph0), COL[2], 2.6, 9);
    },
    function (cx, cy, tt) {                                  // 4 · bobin ve gerilim
      var s = Math.abs(Math.sin(TAU * 0.9 * tt));
      ctx.strokeStyle = 'rgba(214,150,90,' + (0.55 + 0.45 * s).toFixed(3) + ')'; ctx.lineWidth = 2.2;
      for (var k = 0; k < 3; k++) { ctx.beginPath(); ctx.ellipse(cx - 26 + 8 * k, cy, 6, 22, 0, 0, TAU); ctx.stroke(); }
      ctx.strokeStyle = COL[3]; ctx.lineWidth = 2; ctx.beginPath();
      for (var x = 0; x <= 40; x++) {
        var y = cy - 14 * Math.sin(0.32 * x - TAU * 0.9 * tt);
        if (x === 0) ctx.moveTo(cx + 2 + x, y); else ctx.lineTo(cx + 2 + x, y);
      }
      ctx.stroke();
    },
    function (cx, cy, tt) {                                  // 5 · gradient açılıp kapanır: alan soldan sağa artar
      var g = 0.5 + 0.5 * Math.sin(TAU * 0.3 * tt);
      for (var i = 0; i < 5; i++) {
        var L = 34 + g * 20 * (i - 2) / 2, x = cx - 32 + 16 * i;
        arrow(x, cy + 32, x, cy + 32 - L, COL[4], 2.2, 7);
      }
    },
    function (cx, cy, tt) {                                  // 6 · k-uzayı satır satır dolar
      var n = Math.floor(tt * 9) % 44, S = 10;
      for (var r = 0; r < 6; r++) for (var c = 0; c < 6; c++) {
        var idx = r * 6 + c, x = cx - 30 + S * c, y = cy + 20 - S * r;
        var d = Math.hypot(c - 2.5, r - 2.5), b = Math.max(0.12, 1 - d / 3.6);
        ctx.fillStyle = idx < n ? 'rgba(255,226,170,' + (0.15 + 0.85 * b).toFixed(3) + ')' : 'rgba(255,255,255,0.05)';
        ctx.fillRect(x + 1, y - S + 1, S - 2, S - 2);
        if (idx === n) { ctx.strokeStyle = 'rgba(255,211,138,1)'; ctx.lineWidth = 1.4; ctx.strokeRect(x + 0.5, y - S + 0.5, S - 1, S - 1); }
      }
    }
  ];

  function draw(tt) {
    var bg = ctx.createLinearGradient(0, 0, 0, H0);
    bg.addColorStop(0, '#071027'); bg.addColorStop(1, '#0c1d3d');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W0, H0);
    // zincir oku
    ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(bx(0), CY); ctx.lineTo(IX - 6, CY); ctx.stroke();
    for (var a = 0; a < 6; a++) {
      var x1 = a < 5 ? bx(a + 1) - 3 : IX - 3;
      arrow(bx(a) + BW + 3, CY, x1, CY, 'rgba(255,255,255,0.55)', 1.5, 7);
    }
    // aşamalar: hepsi etkin, küçük hareketleri sürekli
    for (var i = 0; i < 6; i++) {
      var x = bx(i), cx = cxOf(i);
      rr(x, CY - BH / 2, BW, BH, 10); ctx.fillStyle = '#0b1733'; ctx.fill();
      ctx.strokeStyle = COL[i]; ctx.globalAlpha = 0.85; ctx.lineWidth = 1.6;
      rr(x, CY - BH / 2, BW, BH, 10); ctx.stroke(); ctx.globalAlpha = 1;
      ctx.save(); rr(x, CY - BH / 2, BW, BH, 10); ctx.clip(); G[i](cx, CY, tt); ctx.restore();
      txt(manaL(LAB[i]), cx, CY + BH / 2 + 24, '600 13px system-ui, sans-serif', 'rgba(255,255,255,0.88)');
    }
    // tek görüntü
    rr(IX, CY - IS / 2, IS, IS, 12); ctx.fillStyle = '#05070d'; ctx.fill();
    ctx.save(); rr(IX, CY - IS / 2, IS, IS, 12); ctx.clip(); head(IX + IS / 2, CY, 1); ctx.restore();
    ctx.strokeStyle = 'rgba(255,211,138,0.9)'; ctx.lineWidth = 1.6;
    rr(IX, CY - IS / 2, IS, IS, 12); ctx.stroke();
    txt(manaL('tek görüntü', 'single image'), IX + IS / 2, CY + IS / 2 + 24, '700 15px system-ui, sans-serif', 'rgba(255,211,138,1)');
    // ilimler
    for (var k = 0; k < ILM.length; k++) {
      var I = ILM[k], xa = bx(I[2]), xb = I[3] === 6 ? IX + IS : bx(I[3]) + BW, y = CY + IS / 2 + 44;
      ctx.strokeStyle = I[1]; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(xa + 2, y - 7); ctx.lineTo(xa + 2, y); ctx.lineTo(xb - 2, y); ctx.lineTo(xb - 2, y - 7); ctx.stroke();
      txt(manaL(I[0]), (xa + xb) / 2, y + 24, '700 14px system-ui, sans-serif', I[1]);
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
