(function () {
  var cv = document.getElementById('mana-echo'); if (!cv) return;
  var ctx = cv.getContext('2d');
  var W0 = 904, H0 = 496, TAU = 2 * Math.PI;
  var TE = 6, PER = 10, FLIP = 0.5, T2 = 14;               // gösterim: 90° t = 0, 180° t = TE/2, echo t = TE
  var N = 9, DW = [], COL = [];
  for (var i = 0; i < N; i++) {                             // yavaştan (mavi) hızlıya (kırmızı) dönen protonlar
    DW.push((i - (N - 1) / 2) * 0.24);
    var h = 210 - 200 * i / (N - 1);
    COL.push('hsl(' + h + ',85%,65%)');
  }
  function arrowHead(x0, y0, x1, y1, s, col) {
    var a = Math.atan2(y1 - y0, x1 - x0);
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x1, y1);
    ctx.lineTo(x1 - s * Math.cos(a - 0.45), y1 - s * Math.sin(a - 0.45));
    ctx.lineTo(x1 - s * Math.cos(a + 0.45), y1 - s * Math.sin(a + 0.45)); ctx.fill();
  }
  // bir protonun yatay düzlemdeki yönü (dx, dy): dy > 0 yukarı. 180° yatay eksen etrafında aynalar (dy → −dy).
  function dir(i, t) {
    var h = TE / 2;
    if (t <= h) { var a = DW[i] * t; return [Math.sin(a), Math.cos(a)]; }
    if (t <= h + FLIP) {                                    // 180° darbe: aynalanma (döner gibi çevrilir)
      var a2 = DW[i] * h, u = (t - h) / FLIP;
      return [Math.sin(a2), Math.cos(a2) * Math.cos(Math.PI * u)];
    }
    var a3 = Math.PI - DW[i] * h + DW[i] * (t - h - FLIP);   // aynalandıktan sonra aynı hızla devam: TE'de hepsi aynı yönde
    return [Math.sin(a3), Math.cos(a3)];
  }
  function sumAt(t) {
    var sx = 0, sy = 0;
    for (var i = 0; i < N; i++) { var d = dir(i, t); sx += d[0]; sy += d[1]; }
    var dec = Math.exp(-t / T2);
    return [sx / N * dec, sy / N * dec];
  }
  // zaman çizelgesi
  var TX0 = 470, TX1 = 880, RFY = 150, SY = 380, SA = 150;
  function tx(t) { return TX0 + (TX1 - TX0) * t / 8.5; }
  function sinc(x0, amp, w) {
    ctx.beginPath();
    for (var k = -40; k <= 40; k++) {
      var u = k / 40, v = Math.abs(u) < 1e-6 ? 1 : Math.sin(3 * Math.PI * u) / (3 * Math.PI * u);
      var x = x0 + u * w, y = RFY - amp * v * (0.54 + 0.46 * Math.cos(Math.PI * u));
      if (k === -40) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // sinyal büyüklüğü (|toplam|), TE ile hizalı: 180° aynalaması TE'de sinyali geri getirir
  var SIG = [];
  for (var s = 0; s <= 8.5 + 1e-9; s += 0.02) { var q = sumAt(s); SIG.push([s, Math.hypot(q[0], q[1])]); }

  function draw(tt) {
    var t = tt % PER, tc = Math.min(t, 8.5);
    var g = ctx.createLinearGradient(0, 0, 0, H0);
    g.addColorStop(0, '#071027'); g.addColorStop(1, '#0c1d3d');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W0, H0);
    // yatay düzlem (yukarıdan)
    var CX = 220, CY = 250, R = 170;
    ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(CX, CY, R, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(CX - R, CY); ctx.lineTo(CX + R, CY); ctx.moveTo(CX, CY - R); ctx.lineTo(CX, CY + R); ctx.stroke();
    var h = TE / 2, flash = tc > h && tc < h + FLIP ? Math.sin(Math.PI * (tc - h) / FLIP) : 0;
    if (flash > 0) {                                         // 180° darbe anı
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.5 * flash).toFixed(3) + ')'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(CX - R - 10, CY); ctx.lineTo(CX + R + 10, CY); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,' + flash.toFixed(3) + ')'; ctx.font = '800 22px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('180°', CX + R - 30, CY - 14);
    }
    var dec = Math.exp(-tc / T2);
    for (var i = 0; i < N; i++) {
      var d = dir(i, tc), x1 = CX + R * 0.88 * dec * d[0], y1 = CY - R * 0.88 * dec * d[1];
      ctx.strokeStyle = COL[i]; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(CX, CY); ctx.lineTo(x1, y1); ctx.stroke();
      arrowHead(CX, CY, x1, y1, 11, COL[i]);
    }
    var sm = sumAt(tc), sx = CX + R * 0.88 * sm[0], sy = CY - R * 0.88 * sm[1];
    ctx.save(); ctx.shadowColor = 'rgba(255,210,120,0.95)'; ctx.shadowBlur = 16;
    ctx.strokeStyle = 'rgba(255,211,138,1)'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(CX, CY); ctx.lineTo(sx, sy); ctx.stroke();
    if (Math.hypot(sx - CX, sy - CY) > 20) arrowHead(CX, CY, sx, sy, 20, 'rgba(255,211,138,1)');
    ctx.restore();
    ctx.fillStyle = '#ffd9b0'; ctx.beginPath(); ctx.arc(CX, CY, 7, 0, TAU); ctx.fill();
    // zaman çizelgesi: RF darbeleri
    ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(TX0 - 6, RFY); ctx.lineTo(TX1, RFY); ctx.moveTo(TX0 - 6, SY); ctx.lineTo(TX1, SY); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
    sinc(tx(0) + 10, 34, 18); sinc(tx(h + FLIP / 2), 62, 18);
    ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText('90°', tx(0) + 10, RFY + 26); ctx.fillText('180°', tx(h + FLIP / 2), RFY + 26);
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.font = '600 13px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('RF', TX0 - 6, RFY - 74);
    ctx.fillText(manaL('sinyal', 'signal'), TX0 - 6, SY - SA - 22);
    // sinyal: FID söner, TE'de echo
    ctx.fillStyle = 'rgba(120,235,160,0.16)'; ctx.strokeStyle = 'rgba(120,235,160,0.95)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(tx(0), SY);
    for (var k2 = 0; k2 < SIG.length && SIG[k2][0] <= tc; k2++) ctx.lineTo(tx(SIG[k2][0]), SY - SA * SIG[k2][1]);
    var last = Math.min(k2 - 1, SIG.length - 1);
    ctx.lineTo(tx(SIG[Math.max(last, 0)][0]), SY); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(tx(0), SY - SA * SIG[0][1]);
    for (var k3 = 1; k3 < SIG.length && SIG[k3][0] <= tc; k3++) ctx.lineTo(tx(SIG[k3][0]), SY - SA * SIG[k3][1]);
    ctx.stroke();
    // TE işareti ve imleç
    ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(tx(TE + FLIP), RFY + 40); ctx.lineTo(tx(TE + FLIP), SY + 6); ctx.stroke(); ctx.setLineDash([]);
    ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillText('TE', tx(TE + FLIP), SY + 26);
    if (tc > 0.6) { ctx.fillStyle = 'rgba(120,235,160,0.9)'; ctx.fillText('FID', tx(0.55), SY - SA * 0.55); }
    if (tc > TE + FLIP - 0.4) { ctx.fillStyle = 'rgba(120,235,160,1)'; ctx.font = '800 17px system-ui, sans-serif'; ctx.fillText('echo', tx(TE + FLIP), SY - SA - 10); }
    ctx.strokeStyle = 'rgba(255,211,138,0.85)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(tx(tc), RFY - 70); ctx.lineTo(tx(tc), SY + 6); ctx.stroke();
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
