(function () {
  var cv = document.getElementById('mana-faraday'); if (!cv) return;
  var ctx = cv.getContext('2d');
  var W0 = 904, H0 = 496, TAU = 2 * Math.PI, OM = TAU / 1.7;   // gösterimde bir tur 1.7 s
  var EQF = '"Cambria Math","STIX Two Math",Cambria,"Times New Roman",serif';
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
  // beden (içerisi) ve bobin, ekran (dışarısı)
  var body = new Path2D();
  body.moveTo(250 + 36, 92); body.arc(250, 92, 36, 0, TAU); body.closePath();
  rr(body, 236, 120, 28, 26, 6);
  rr(body, 150, 140, 200, 330, 48);
  var PX = 250, PY = 330, H = 150, RX = 92, RY = 26;       // M'nin dayanak noktası, koni yüksekliği, tabanın yarıçapları
  var CX = 470, CY = 300, CRX = 20, CRY = 74;               // bobin (ekseni yatay: M'ye bakar)
  var SX0 = 600, SY0 = 150, SW = 270, SH = 200;             // gerilim ekranı

  function sig(ph) { return Math.sin(ph); }                 // bobinde gerilim ∝ akının değişimi (M bobine dönükken akı en büyük)

  function draw(t) {
    var g = ctx.createLinearGradient(0, 0, 0, H0);
    g.addColorStop(0, '#071027'); g.addColorStop(1, '#0c1d3d');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W0, H0);
    var ph = OM * t, s = sig(ph), amp = Math.abs(s);
    // beden
    ctx.save(); ctx.shadowColor = 'rgba(255,220,190,0.45)'; ctx.shadowBlur = 16;
    ctx.fillStyle = 'rgba(250,215,185,0.16)'; ctx.fill(body); ctx.restore();
    // dönme ekseni (B₀)
    ctx.setLineDash([5, 5]); ctx.strokeStyle = 'rgba(125,200,255,0.45)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(PX, PY + 40); ctx.lineTo(PX, PY - H - 40); ctx.stroke(); ctx.setLineDash([]);
    arrowHead(PX, PY - H - 20, PX, PY - H - 46, 9, 'rgba(125,200,255,0.7)');
    // koninin tabanı ve ucun izi
    var EY = PY - H * 0.62;
    ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(PX, EY, RX, RY, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(255,211,138,0.8)'; ctx.lineWidth = 2.6; ctx.beginPath();
    for (var q = 0; q <= 30; q++) {
      var a = ph - 1.4 + 1.4 * q / 30, ex = PX + RX * Math.cos(a), ey = EY + RY * Math.sin(a);
      if (q === 0) ctx.moveTo(ex, ey); else ctx.lineTo(ex, ey);
    }
    ctx.stroke();
    // M: bobine (sağa) dönükken cos = 1
    var tx = PX + RX * Math.cos(ph), ty = EY + RY * Math.sin(ph), far = Math.sin(ph) < 0;
    ctx.save(); ctx.shadowColor = 'rgba(255,210,120,0.9)'; ctx.shadowBlur = 14;
    ctx.strokeStyle = far ? 'rgba(255,211,138,0.6)' : 'rgba(255,211,138,1)'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(PX, PY); ctx.lineTo(tx, ty); ctx.stroke();
    arrowHead(PX, PY, tx, ty, 18, far ? 'rgba(255,211,138,0.6)' : 'rgba(255,211,138,1)');
    ctx.restore();
    ctx.fillStyle = 'rgba(255,211,138,0.95)'; ctx.textAlign = 'left'; ctx.font = 'italic 26px ' + EQF;
    ctx.fillText('M', PX + 16, PY + 30);
    var gp = ctx.createRadialGradient(PX - 3, PY - 3, 1, PX, PY, 9);
    gp.addColorStop(0, '#ffd9b0'); gp.addColorStop(1, '#e76f51');
    ctx.fillStyle = gp; ctx.beginPath(); ctx.arc(PX, PY, 9, 0, TAU); ctx.fill();
    // M'nin alanı bobine uzanır (M bobine dönükken yoğun)
    var fx = Math.max(0, Math.cos(ph));
    ctx.strokeStyle = 'rgba(255,211,138,' + (0.08 + 0.4 * fx).toFixed(3) + ')'; ctx.lineWidth = 1.4;
    ctx.setLineDash([3, 5]);                                  // kesikli: kablolarla karışmasın
    for (var k = -2; k <= 2; k++) {
      ctx.beginPath(); ctx.moveTo(tx, ty);
      ctx.quadraticCurveTo((tx + CX) / 2, ty + k * 34, CX - 4, CY + k * 26); ctx.stroke();
    }
    ctx.setLineDash([]);
    // bobin: birkaç sarım; içinden geçen akı değiştikçe akım akar, bobin parlar
    for (var w = 0; w < 4; w++) {
      var ox = CX + w * 9;
      ctx.save(); ctx.shadowColor = 'rgba(255,170,90,' + (0.9 * amp).toFixed(3) + ')'; ctx.shadowBlur = 4 + 16 * amp;
      ctx.strokeStyle = 'rgba(' + Math.round(200 + 55 * amp) + ',' + Math.round(130 + 80 * amp) + ',' + Math.round(70 + 60 * amp) + ',0.95)';
      ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(ox, CY, CRX, CRY, 0, 0, TAU); ctx.stroke(); ctx.restore();
    }
    // kablolar
    ctx.strokeStyle = 'rgba(' + Math.round(200 + 55 * amp) + ',150,90,0.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(CX + 27, CY - CRY + 6); ctx.bezierCurveTo(540, 180, 560, 200, SX0, SY0 + 40); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(CX + 27, CY + CRY - 6); ctx.bezierCurveTo(540, 420, 560, 330, SX0, SY0 + SH - 40); ctx.stroke();
    // gerilim ekranı: dönüşle eş zamanlı sinüs
    var sp = new Path2D(); rr(sp, SX0, SY0, SW, SH, 12);
    ctx.fillStyle = 'rgba(10,30,25,0.85)'; ctx.fill(sp);
    ctx.strokeStyle = 'rgba(120,230,170,0.45)'; ctx.lineWidth = 1.4; ctx.stroke(sp);
    ctx.strokeStyle = 'rgba(120,230,170,0.15)'; ctx.lineWidth = 1;
    for (var gx = 1; gx < 6; gx++) { ctx.beginPath(); ctx.moveTo(SX0 + gx * SW / 6, SY0 + 8); ctx.lineTo(SX0 + gx * SW / 6, SY0 + SH - 8); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(SX0 + 8, SY0 + SH / 2); ctx.lineTo(SX0 + SW - 8, SY0 + SH / 2); ctx.stroke();
    var mid = SY0 + SH / 2, A = SH * 0.36, pxs = 110;      // pxs: ekranın kayma hızı (px / s)
    ctx.save(); ctx.shadowColor = 'rgba(120,255,180,0.9)'; ctx.shadowBlur = 8;
    ctx.strokeStyle = 'rgba(140,255,190,0.95)'; ctx.lineWidth = 2.4; ctx.beginPath();
    for (var x = 0; x <= SW - 24; x += 2) {
      var tb = t - (SW - 24 - x) / pxs, yv = mid - A * sig(OM * tb);
      if (x === 0) ctx.moveTo(SX0 + 12 + x, yv); else ctx.lineTo(SX0 + 12 + x, yv);
    }
    ctx.stroke(); ctx.restore();
    ctx.fillStyle = '#d8ffe8'; ctx.beginPath(); ctx.arc(SX0 + SW - 12, mid - A * s, 4.5, 0, TAU); ctx.fill();
    // etiketler
    ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,0.65)'; ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillText(manaL('bobin', 'coil'), CX + 14, CY + CRY + 28);
    ctx.fillText(manaL('gerilim', 'voltage'), SX0 + SW / 2, SY0 - 14);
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
