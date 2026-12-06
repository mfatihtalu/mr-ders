(function () {
  var cv = document.getElementById('mana-mr'); if (!cv) return;
  var ctx = cv.getContext('2d');
  var W0 = 904, H0 = 496, TAU = 2 * Math.PI;
  var OM_E = TAU / 1.6, OM_M = TAU / 0.11;   // gösterimde Dünya'da bir tur 1.6 s, MR'da 0.11 s (gerçek oran 60 000)
  var EQF = '"Cambria Math","STIX Two Math",Cambria,"Times New Roman",serif';
  function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  var rnd = rng(31);
  function rr(p, x, y, w, h, r) {
    p.moveTo(x + r, y); p.lineTo(x + w - r, y); p.arcTo(x + w, y, x + w, y + r, r); p.lineTo(x + w, y + h - r);
    p.arcTo(x + w, y + h, x + w - r, y + h, r); p.lineTo(x + r, y + h); p.arcTo(x, y + h, x, y + h - r, r);
    p.lineTo(x, y + r); p.arcTo(x, y, x + r, y, r); p.closePath();
  }
  function arrowHead(x0, y0, x1, y1, s, col) {
    var a = Math.atan2(y1 - y0, x1 - x0);
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x1, y1);
    ctx.lineTo(x1 - s * Math.cos(a - 0.45), y1 - s * Math.sin(a - 0.45));
    ctx.lineTo(x1 - s * Math.cos(a + 0.45), y1 - s * Math.sin(a + 0.45)); ctx.fill();
  }
  function sub(base, s, x, y, big, small, col) {        // "B" + alt indis
    ctx.fillStyle = col; ctx.textAlign = 'left';
    ctx.font = 'italic ' + big + 'px ' + EQF; ctx.fillText(base, x, y);
    var w = ctx.measureText(base).width;
    ctx.font = 'italic ' + small + 'px ' + EQF; ctx.fillText(s, x + w + 1, y + small * 0.45);
  }

  // mıknatıs (yandan kesit): üst ve alt blok, aradaki tünel; hasta masada yatar, başı ve gövdesi tünelde
  var BX0 = 300, BX1 = 600, BY0 = 170, BY1 = 352;
  var body = new Path2D();
  body.moveTo(562, 284); body.arc(540, 284, 22, 0, TAU); body.closePath();      // baş
  rr(body, 512, 276, 12, 16, 3);                                               // boyun
  rr(body, 378, 256, 138, 56, 18);                                             // gövde
  rr(body, 150, 268, 236, 21, 9); rr(body, 150, 291, 236, 21, 9);              // bacaklar
  var PR = [];
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (var py = 272; py <= 300; py += 22)
    for (var px = BX0 + 12; px <= 545; px += 23)
      if (ctx.isPointInPath(body, px, py) && ctx.isPointInPath(body, px + 16, py) &&
          ctx.isPointInPath(body, px + 8, py - 7) && ctx.isPointInPath(body, px + 8, py + 7)) PR.push({ x: px, y: py, p: rnd() * TAU });

  function fastProton(x, y, ph) {                       // ekseni yatay (B₀ yönü): uç, dikey bir elips çizer
    for (var k = 5; k >= 0; k--) {                      // hızdan bulanık iz
      var a = ph - k * 0.55, tx = x + 15 + 2.2 * Math.cos(a), ty = y - 7.5 * Math.sin(a);
      ctx.strokeStyle = 'rgba(255,255,255,' + (k ? 0.13 : 0.95) + ')'; ctx.lineWidth = k ? 1.4 : 1.8;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(tx, ty); ctx.stroke();
      if (!k) arrowHead(x, y, tx, ty, 6, 'rgba(255,255,255,0.95)');
    }
    var g = ctx.createRadialGradient(x - 1, y - 1, 0.4, x, y, 3.6);
    g.addColorStop(0, '#ffd9b0'); g.addColorStop(1, '#e76f51');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 3.6, 0, TAU); ctx.fill();
  }
  function cone(X, PY, EYc, RX, RY, ph, blur) {         // panel: ekseni dikey koni, dönen moment
    ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(X, EYc, RX, RY, 0, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(X, PY); ctx.lineTo(X - RX, EYc); ctx.moveTo(X, PY); ctx.lineTo(X + RX, EYc); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(125,200,255,0.9)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(X, PY + 18); ctx.lineTo(X, EYc - 30); ctx.stroke();
    arrowHead(X, EYc - 10, X, EYc - 36, 9, 'rgba(125,200,255,0.95)');
    var n = blur ? 7 : 0;
    for (var k = n; k >= 0; k--) {
      var a = ph - k * 0.5, tx = X + RX * Math.sin(a), ty = EYc - RY * Math.cos(a), far = Math.cos(a) > 0;
      var al = k ? 0.13 : (far ? 0.6 : 0.95);
      ctx.strokeStyle = 'rgba(255,255,255,' + al + ')'; ctx.lineWidth = k ? 2 : 2.6;
      ctx.beginPath(); ctx.moveTo(X, PY); ctx.lineTo(tx, ty); ctx.stroke();
      if (!k) arrowHead(X, PY, tx, ty, 9, 'rgba(255,255,255,' + al + ')');
    }
    var g = ctx.createRadialGradient(X - 3, PY - 3, 1, X, PY, 8);
    g.addColorStop(0, '#ffd9b0'); g.addColorStop(1, '#e76f51');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(X, PY, 8, 0, TAU); ctx.fill();
  }

  function draw(t) {
    var g = ctx.createLinearGradient(0, 0, 0, H0);
    g.addColorStop(0, '#071027'); g.addColorStop(1, '#0c1d3d');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W0, H0);
    // tünelin dışında yalnız Dünya'nın zayıf alanı
    ctx.strokeStyle = 'rgba(125,200,255,0.18)'; ctx.lineWidth = 1.1;
    [40, 115, 190, 640].forEach(function (lx) {
      ctx.beginPath(); ctx.moveTo(lx, 440); ctx.lineTo(lx, 30); ctx.stroke();
      arrowHead(lx, 60, lx, 26, 7, 'rgba(125,200,255,0.45)');
    });
    sub('B', manaL('Dünya', 'Earth'), 50, 44, 16, 11, 'rgba(160,215,255,0.9)');
    // zemin
    ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(20, 432); ctx.lineTo(672, 432); ctx.stroke();
    // tünelin içi ve güçlü B₀
    ctx.fillStyle = 'rgba(20,45,95,0.55)'; ctx.fillRect(BX0, BY0, BX1 - BX0, BY1 - BY0);
    ctx.strokeStyle = 'rgba(125,200,255,0.55)'; ctx.lineWidth = 1.6;
    [188, 212, 236, 336].forEach(function (ly) {
      ctx.beginPath(); ctx.moveTo(BX0 + 6, ly); ctx.lineTo(BX1 - 8, ly); ctx.stroke();
      arrowHead(BX1 - 40, ly, BX1 - 6, ly, 8, 'rgba(125,200,255,0.85)');
    });
    // mıknatıs blokları
    var mg = ctx.createLinearGradient(0, 70, 0, 432);
    mg.addColorStop(0, 'rgba(120,160,205,0.42)'); mg.addColorStop(1, 'rgba(70,105,150,0.42)');
    var top = new Path2D(); rr(top, BX0, 70, BX1 - BX0, BY0 - 70, 16);
    var bot = new Path2D(); rr(bot, BX0, BY1, BX1 - BX0, 432 - BY1, 16);
    ctx.fillStyle = mg; ctx.fill(top); ctx.fill(bot);
    ctx.strokeStyle = 'rgba(160,200,240,0.55)'; ctx.lineWidth = 1.4; ctx.stroke(top); ctx.stroke(bot);
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText(manaL('MR mıknatısı', 'MRI magnet'), (BX0 + BX1) / 2, 104);
    var bw = 0; ctx.font = 'italic 26px ' + EQF; bw = ctx.measureText('B').width;
    sub('B', '0', (BX0 + BX1) / 2 - 44, 142, 26, 15, 'rgba(160,215,255,0.95)');
    ctx.fillStyle = 'rgba(160,215,255,0.95)'; ctx.font = '700 22px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('= 3 T', (BX0 + BX1) / 2 - 44 + bw + 16, 142);
    // tünel ağzı
    ctx.strokeStyle = 'rgba(160,200,240,0.6)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(BX0, (BY0 + BY1) / 2, 16, (BY1 - BY0) / 2, 0, 0, TAU); ctx.stroke();
    // masa ve hasta
    ctx.fillStyle = 'rgba(200,210,225,0.35)'; ctx.fillRect(60, 312, 560, 10);
    ctx.fillStyle = 'rgba(200,210,225,0.22)'; ctx.fillRect(110, 322, 34, 110);
    ctx.save(); ctx.shadowColor = 'rgba(255,220,190,0.5)'; ctx.shadowBlur = 12;
    ctx.fillStyle = 'rgba(250,215,185,0.24)'; ctx.fill(body); ctx.restore();
    // tüneldeki protonlar: hepsi aynı ve çok yüksek hızda
    for (var i = 0; i < PR.length; i++) fastProton(PR[i].x, PR[i].y, PR[i].p + OM_M * t);
    // sağ panel: denklem ve iki proton
    ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1;
    var pp = new Path2D(); rr(pp, 694, 10, 200, H0 - 20, 12); ctx.fill(pp); ctx.stroke(pp);
    ctx.font = 'italic 30px ' + EQF; var w1 = ctx.measureText('ω').width, w2 = ctx.measureText(' = γB').width;
    ctx.font = 'italic 16px ' + EQF; var w0 = ctx.measureText('0').width;
    var x0 = 794 - (w1 + w0 + w2 + w0) / 2;
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'left';
    ctx.font = 'italic 30px ' + EQF; ctx.fillText('ω', x0, 62);
    ctx.font = 'italic 16px ' + EQF; ctx.fillText('0', x0 + w1 + 1, 70);
    ctx.font = 'italic 30px ' + EQF; ctx.fillText(' = γB', x0 + w1 + w0 + 1, 62);
    ctx.font = 'italic 16px ' + EQF; ctx.fillText('0', x0 + w1 + w0 + w2 + 2, 70);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText(manaL('Dünya · 50 µT', 'Earth · 50 µT'), 794, 104);
    cone(794, 212, 152, 28, 8, OM_E * t, false);
    ctx.fillStyle = '#ffffff'; ctx.font = '700 15px system-ui, sans-serif'; ctx.fillText(manaL('saniyede ≈ 2100 tur', '≈ 2100 turns/s'), 794, 246);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.beginPath(); ctx.moveTo(714, 266); ctx.lineTo(874, 266); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.font = '600 13px system-ui, sans-serif'; ctx.fillText(manaL('MR · 3 T', 'MRI · 3 T'), 794, 292);
    cone(794, 400, 340, 28, 8, OM_M * t, true);
    ctx.fillStyle = '#ffffff'; ctx.font = '700 15px system-ui, sans-serif'; ctx.fillText(manaL('saniyede ≈ 128 milyon tur', '≈ 128 million turns/s'), 794, 434);
    ctx.fillStyle = 'rgba(255,214,140,0.95)'; ctx.font = '700 14px system-ui, sans-serif'; ctx.fillText(manaL('60 000 kat hızlı', '60 000 times faster'), 794, 462);
    ctx.textAlign = 'left';
  }

  var t0 = null;
  function frame(now) {
    requestAnimationFrame(frame);
    if (cv.offsetParent === null) return;                    // sayfa görünmüyorsa çizme
    var w = Math.round(cv.getBoundingClientRect().width * (window.devicePixelRatio || 1));
    if (w > 0 && w !== cv.width) { cv.width = w; cv.height = Math.round(w * H0 / W0); }
    if (t0 === null) t0 = now;
    ctx.setTransform(cv.width / W0, 0, 0, cv.width / W0, 0, 0);
    draw((now - t0) / 1000);
  }
  requestAnimationFrame(frame);
})();
