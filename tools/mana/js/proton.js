(function () {
  var cv = document.getElementById('mana-proton'); if (!cv) return;
  var ctx = cv.getContext('2d');
  var W0 = 904, H0 = 496, TAU = 2 * Math.PI;   // GEO_BOX ile aynı (tam çerçeve)
  var OM = TAU / 1.6;                                   // gösterimde bir tur 1.6 s (gerçekte 1/2100 s)
  var EQF = '"Cambria Math","STIX Two Math",Cambria,"Times New Roman",serif';
  function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  var rnd = rng(21);

  // insan silueti (ayakta, önden)
  function rr(p, x, y, w, h, r) {
    p.moveTo(x + r, y); p.lineTo(x + w - r, y); p.arcTo(x + w, y, x + w, y + r, r); p.lineTo(x + w, y + h - r);
    p.arcTo(x + w, y + h, x + w - r, y + h, r); p.lineTo(x + r, y + h); p.arcTo(x, y + h, x, y + h - r, r);
    p.lineTo(x, y + r); p.arcTo(x, y, x + r, y, r); p.closePath();
  }
  var HX = 610, HK = 1.3, FY = 478, body = new Path2D();             // HK: ölçek, FY: ayak tabanı
  function hy(y) { return FY - (352 - y) * HK; }                       // 352: ölçeksiz çizimde ayak tabanı
  body.moveTo(HX + 17 * HK, hy(112)); body.arc(HX, hy(112), 17 * HK, 0, TAU); body.closePath();
  rr(body, HX - 7 * HK, hy(122), 14 * HK, 16 * HK, 4 * HK);             // boyun
  rr(body, HX - 28 * HK, hy(133), 56 * HK, 112 * HK, 14 * HK);
  rr(body, HX - 46 * HK, hy(138), 16 * HK, 98 * HK, 8 * HK); rr(body, HX + 30 * HK, hy(138), 16 * HK, 98 * HK, 8 * HK);
  rr(body, HX - 25 * HK, hy(238), 23 * HK, 114 * HK, 9 * HK); rr(body, HX + 2 * HK, hy(238), 23 * HK, 114 * HK, 9 * HK);

  // protonlar: denizde ve bedende; hepsi aynı hızda (OM), başlangıç açıları rastgele
  var PR = [], KX = 265, KY = 330, KS = 34;                 // KX, KY, KS: denizdeki 1 mm³ küpün yeri ve boyu
  for (var cx = 30; cx <= 500; cx += 47)
    for (var cy = 268; cy <= 478; cy += 42) {
      var px0 = cx + (rnd() - 0.5) * 12, py0 = cy + (rnd() - 0.5) * 10, pp0 = rnd() * TAU;
      if (px0 > KX - 40 && px0 < KX + 40 && py0 > KY - 75 && py0 < KY + 66) continue;   // küpün ve çizginin yeri boş
      PR.push({ x: px0, y: py0, p: pp0 });
    }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (var by = hy(150); by <= FY - 4; by += 19)
    for (var bx = HX - 58; bx <= HX + 58; bx += 17)
      if (ctx.isPointInPath(body, bx, by) && ctx.isPointInPath(body, bx, by - 14) &&
          ctx.isPointInPath(body, bx - 6, by - 7) && ctx.isPointInPath(body, bx + 6, by - 7))
        PR.push({ x: bx, y: by, p: rnd() * TAU });

  function arrowHead(x0, y0, x1, y1, s, col) {
    var a = Math.atan2(y1 - y0, x1 - x0);
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x1, y1);
    ctx.lineTo(x1 - s * Math.cos(a - 0.45), y1 - s * Math.sin(a - 0.45));
    ctx.lineTo(x1 - s * Math.cos(a + 0.45), y1 - s * Math.sin(a + 0.45)); ctx.fill();
  }
  function proton(x, y, ph, h, a, b, big) {             // taban (x, y); ucu yüksekliği h olan koni tabanında döner
    var s = Math.sin(ph), c = Math.cos(ph), tx = x + a * s, ty = y - h - b * c, far = c > 0;
    var col = far ? 'rgba(235,245,255,0.55)' : 'rgba(255,255,255,0.95)';
    ctx.strokeStyle = col; ctx.lineWidth = big ? 2.8 : 1.5;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(tx, ty); ctx.stroke();
    arrowHead(x, y, tx, ty, big ? 11 : 4.5, col);
    var g = ctx.createRadialGradient(x - 0.3 * (big ? 10 : 2.6), y - 0.3 * (big ? 10 : 2.6), 0.5, x, y, big ? 10 : 2.8);
    g.addColorStop(0, '#ffd9b0'); g.addColorStop(1, '#e76f51');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, big ? 10 : 2.8, 0, TAU); ctx.fill();
  }
  function eqText(cx, y) {
    ctx.fillStyle = '#ffffff'; ctx.textBaseline = 'alphabetic';
    var s1 = 'ω = γB', s2 = manaL('Dünya', 'Earth');
    ctx.font = 'italic 30px ' + EQF; var w1 = ctx.measureText(s1).width;
    ctx.font = 'italic 16px ' + EQF; var w2 = ctx.measureText(s2).width;
    var x0 = cx - (w1 + w2) / 2;
    ctx.font = 'italic 30px ' + EQF; ctx.textAlign = 'left'; ctx.fillText(s1, x0, y);
    ctx.font = 'italic 16px ' + EQF; ctx.fillText(s2, x0 + w1 + 1, y + 8);
  }

  function draw(t) {
    var g = ctx.createLinearGradient(0, 0, 0, H0);
    g.addColorStop(0, '#071027'); g.addColorStop(1, '#0c1d3d');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W0, H0);
    // deniz
    var sea = ctx.createLinearGradient(0, 160, 0, H0);
    sea.addColorStop(0, 'rgba(32,110,190,0.85)'); sea.addColorStop(1, 'rgba(10,40,90,0.95)');
    ctx.fillStyle = sea; ctx.beginPath(); ctx.moveTo(0, H0);
    for (var x = 0; x <= 520; x += 8) ctx.lineTo(x, 222 + 5 * Math.sin(0.024 * x + 1.1 * t) + 3 * Math.sin(0.061 * x - 0.7 * t));
    ctx.lineTo(548, H0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(160,215,255,0.55)'; ctx.lineWidth = 1.5; ctx.beginPath();
    for (var x2 = 0; x2 <= 520; x2 += 8) {
      var yy = 222 + 5 * Math.sin(0.024 * x2 + 1.1 * t) + 3 * Math.sin(0.061 * x2 - 0.7 * t);
      if (x2 === 0) ctx.moveTo(x2, yy); else ctx.lineTo(x2, yy);
    }
    ctx.stroke();
    // kıyı ve insan
    ctx.fillStyle = 'rgba(190,160,110,0.35)'; ctx.beginPath();
    ctx.moveTo(520, H0); ctx.lineTo(548, FY); ctx.lineTo(684, FY); ctx.lineTo(684, H0); ctx.closePath(); ctx.fill();
    ctx.save(); ctx.shadowColor = 'rgba(255,220,190,0.55)'; ctx.shadowBlur = 14;      // tek parça siluet: iç kenar yok
    ctx.fillStyle = 'rgba(250,215,185,0.22)'; ctx.fill(body); ctx.restore();
    // Dünya'nın alanı: her yerde aynı yönde, denizin ve bedenin içinden geçer
    ctx.strokeStyle = 'rgba(125,200,255,0.22)'; ctx.lineWidth = 1.2;
    for (var k = 0; k < 8; k++) {
      var lx = 40 + 85 * k;
      ctx.beginPath(); ctx.moveTo(lx, H0 - 8); ctx.lineTo(lx, 26); ctx.stroke();
      arrowHead(lx, 60, lx, 22, 8, 'rgba(125,200,255,0.55)');
    }
    ctx.fillStyle = 'rgba(160,215,255,0.95)'; ctx.font = 'italic 18px ' + EQF; ctx.textAlign = 'left';
    ctx.fillText('B', 50, 40); ctx.font = 'italic 12px ' + EQF; ctx.fillText(manaL('Dünya', 'Earth'), 62, 46);
    // protonlar
    var ph = OM * t;
    for (var i = 0; i < PR.length; i++) proton(PR[i].x, PR[i].y, PR[i].p + ph, 13, 6.5, 2, false);
    // denizde 1 mm³ su küpü (izometrik) ve üstteki boşlukta proton sayısı
    var kdx = KS * 0.87, kdy = KS * 0.5;
    var kT = [[KX, KY - kdy], [KX + kdx, KY], [KX, KY + kdy], [KX - kdx, KY]];
    var kL = [[KX - kdx, KY], [KX, KY + kdy], [KX, KY + kdy + KS], [KX - kdx, KY + KS]];
    var kR = [[KX, KY + kdy], [KX + kdx, KY], [KX + kdx, KY + KS], [KX, KY + kdy + KS]];
    [[kL, 'rgba(70,150,230,0.55)'], [kR, 'rgba(50,120,205,0.6)'], [kT, 'rgba(130,195,250,0.6)']].forEach(function (f) {
      ctx.fillStyle = f[1]; ctx.beginPath(); ctx.moveTo(f[0][0][0], f[0][0][1]);
      for (var q = 1; q < 4; q++) ctx.lineTo(f[0][q][0], f[0][q][1]); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(210,235,255,0.95)'; ctx.lineWidth = 1.3; ctx.stroke();
    });
    var kr = rng(5);                                       // küpün içinde ışıldayan sayısız proton
    for (var kq = 0; kq < 60; kq++) {
      var ku = kr(), kv = kr(), kw = kr(), kpx = KX - kdx + 2 * kdx * ku, kpy = KY - kdy + kv * (2 * kdy + KS);
      if (Math.abs(kpx - KX) / kdx + Math.abs(kpy - (KY + KS / 2)) / (kdy + KS / 2) > 1) continue;
      ctx.fillStyle = 'rgba(255,225,195,' + (0.4 + 0.45 * (0.5 + 0.5 * Math.sin(t * (1 + 2 * kw) + 9 * ku))).toFixed(3) + ')';
      ctx.fillRect(kpx, kpy, 1.5, 1.5);
    }
    var BXc = KX, BY0 = 92, BY1 = 170;
    ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(255,211,138,0.7)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(KX, BY1); ctx.lineTo(KX, KY - kdy - 4); ctx.stroke(); ctx.setLineDash([]);
    var lb = new Path2D(); rr(lb, BXc - 128, BY0, 256, BY1 - BY0, 12);
    ctx.fillStyle = 'rgba(7,16,39,0.82)'; ctx.fill(lb);
    ctx.strokeStyle = 'rgba(255,211,138,0.45)'; ctx.lineWidth = 1.2; ctx.stroke(lb);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.88)'; ctx.font = '600 17px system-ui, sans-serif';
    ctx.fillText(manaL('1 mm³ suda', 'in 1 mm³ of water'), BXc, BY0 + 28);
    var n1 = '6.7 × 10¹⁹', n2 = manaL(' proton', ' protons');
    ctx.font = '800 28px system-ui, sans-serif'; var w1 = ctx.measureText(n1).width;
    ctx.font = '600 18px system-ui, sans-serif'; var w2 = ctx.measureText(n2).width;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd38a'; ctx.font = '800 28px system-ui, sans-serif'; ctx.fillText(n1, BXc - (w1 + w2) / 2, BY0 + 64);
    ctx.fillStyle = 'rgba(255,255,255,0.88)'; ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillText(n2, BXc - (w1 + w2) / 2 + w1, BY0 + 64);
    // sağ panel: tek protonun yakın planı, denklem ve hız
    ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1;
    var pp = new Path2D(); rr(pp, 694, 10, 200, H0 - 20, 12); ctx.fill(pp); ctx.stroke(pp);
    eqText(794, 66);
    var X = 794, PY = 352, EYc = 186, RX = 46, RY = 12;
    ctx.strokeStyle = 'rgba(125,200,255,0.9)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(X, 392); ctx.lineTo(X, 122); ctx.stroke();
    arrowHead(X, 146, X, 116, 10, 'rgba(125,200,255,0.95)');
    ctx.fillStyle = 'rgba(160,215,255,0.95)'; ctx.font = 'italic 16px ' + EQF; ctx.fillText('B', X + 9, 128);
    ctx.font = 'italic 11px ' + EQF; ctx.fillText(manaL('Dünya', 'Earth'), X + 20, 133);
    ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(X, EYc, RX, RY, 0, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(X, PY); ctx.lineTo(X - RX, EYc); ctx.moveTo(X, PY); ctx.lineTo(X + RX, EYc); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(255,214,140,0.85)'; ctx.lineWidth = 2.4; ctx.beginPath();   // ucun izi: dönüş yönü
    for (var q = 0; q <= 24; q++) {
      var a2 = ph - 1.3 + 1.3 * q / 24;
      var ex = X + RX * Math.sin(a2), ey = EYc - RY * Math.cos(a2);
      if (q === 0) ctx.moveTo(ex, ey); else ctx.lineTo(ex, ey);
    }
    ctx.stroke();
    proton(X, PY, ph, PY - EYc, RX, RY, true);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.font = '12px system-ui, sans-serif'; ctx.fillText('proton', X, 382);
    ctx.fillStyle = '#ffffff'; ctx.font = '700 18px system-ui, sans-serif'; ctx.fillText(manaL('saniyede ≈ 2100 tur', '≈ 2100 turns/s'), X, 446);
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
