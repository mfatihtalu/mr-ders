(function () {
  var cv = document.getElementById('mana-rez'); if (!cv) return;
  var ctx = cv.getContext('2d');
  var W0 = 904, H0 = 496, TAU = 2 * Math.PI, PER = 10, OM = TAU / 1.2;   // döngü 10 s; gösterimde bir dönüş 1.2 s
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
  function smooth(a, b, t) { var u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); }
  var RF0 = 1.4, RF1 = 4.6;                                   // RF açık aralığı (s)
  var L = 140;                                                // M'nin boyu

  // eğim θ (0: B₀ yönünde dik, π/2: yatırılmış) ve dönüş açısı φ'den ucun ekrandaki yeri
  function tip(cx, cy, th, ph) {
    return [cx + L * Math.sin(th) * Math.cos(ph), cy - L * Math.cos(th) + 0.3 * L * Math.sin(th) * Math.sin(ph)];
  }
  function thetaOf(match, t) {
    if (match) {
      if (t < RF0) return 0;
      if (t < RF1) return (Math.PI / 2) * smooth(RF0, RF1, t);
      if (t < 7.8) return Math.PI / 2;
      return (Math.PI / 2) * (1 - smooth(7.8, 9.8, t));       // RF kesildikten sonra yavaşça toparlanır
    }
    if (t < RF0 || t > RF1) return 0;                         // frekans tutmuyor: yalnız küçük bir titreme
    var u = (t - RF0) / (RF1 - RF0);
    return 0.22 * 0.5 * (1 - Math.cos(TAU * 3 * u));
  }

  function panel(x0, match, t, tt) {
    var w = 430, cx = x0 + 250, cy = 340;
    var col = match ? 'rgba(120,235,160,' : 'rgba(255,150,110,';
    var pp = new Path2D(); rr(pp, x0, 14, w, 468, 14);
    ctx.fillStyle = 'rgba(255,255,255,0.04)'; ctx.strokeStyle = col + '0.45)'; ctx.lineWidth = 1.4; ctx.fill(pp); ctx.stroke(pp);
    ctx.textAlign = 'center'; ctx.fillStyle = col + '1)'; ctx.font = '800 20px system-ui, sans-serif';
    ctx.fillText(match ? manaL('RF = protonun frekansı', 'RF = proton frequency') : manaL('RF ≠ protonun frekansı', 'RF ≠ proton frequency'), x0 + w / 2, 50);
    // B₀ ekseni
    ctx.setLineDash([5, 5]); ctx.strokeStyle = 'rgba(125,200,255,0.5)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(cx, cy + 60); ctx.lineTo(cx, cy - L - 40); ctx.stroke(); ctx.setLineDash([]);
    arrowHead(cx, cy - L - 20, cx, cy - L - 48, 9, 'rgba(125,200,255,0.8)');
    ctx.fillStyle = 'rgba(160,215,255,0.9)'; ctx.textAlign = 'left'; ctx.font = 'italic 18px ' + EQF;
    ctx.fillText('B', cx + 10, cy - L - 32); ctx.font = 'italic 12px ' + EQF; ctx.fillText('0', cx + 22, cy - L - 27);
    // yatay düzlem (yatırılınca M'nin döndüğü yer)
    ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(cx, cy, L, 0.3 * L, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    // RF anteni ve dalgası
    var ax = x0 + 46, ay = cy - 70, on = t > RF0 && t < RF1;
    ctx.strokeStyle = col + (on ? '0.95)' : '0.4)'); ctx.lineWidth = 2.4;
    for (var k = 0; k < 4; k++) { ctx.beginPath(); ctx.ellipse(ax + k * 7, ay, 7, 26, 0, 0, TAU); ctx.stroke(); }
    ctx.fillStyle = col + '0.9)'; ctx.textAlign = 'center'; ctx.font = '700 14px system-ui, sans-serif'; ctx.fillText('RF', ax + 10, ay + 50);
    if (on) {
      var fade = Math.min(1, (t - RF0) / 0.3, (RF1 - t) / 0.3);
      var k0 = match ? 0.085 : 0.13;                          // dalga boyu farkı: frekans farkının görüntüsü
      ctx.save(); ctx.shadowColor = col + '0.9)'; ctx.shadowBlur = 8;
      ctx.strokeStyle = col + (0.9 * fade).toFixed(3) + ')'; ctx.lineWidth = 2.2; ctx.beginPath();
      for (var x = ax + 34; x <= cx - 26; x += 3) {
        var d = (x - ax - 34) / (cx - 26 - ax - 34), yv = ay + 40 * d + 16 * Math.sin(k0 * x - 9 * tt) * (1 - 0.3 * d);
        if (x === ax + 34) ctx.moveTo(x, yv); else ctx.lineTo(x, yv);
      }
      ctx.stroke(); ctx.restore();
    }
    // M: eğim ve dönüş
    var th = thetaOf(match, t), ph = OM * tt;
    if (match && t > RF0 && t < RF1 + 0.6) {                  // yatırılırken ucun sarmal izi
      ctx.strokeStyle = 'rgba(255,211,138,0.55)'; ctx.lineWidth = 1.6; ctx.beginPath();
      var first = true;
      for (var s = Math.max(RF0, t - 2.6); s <= t; s += 0.02) {
        var p2 = tip(cx, cy, thetaOf(true, s), OM * (tt - (t - s)));
        if (first) { ctx.moveTo(p2[0], p2[1]); first = false; } else ctx.lineTo(p2[0], p2[1]);
      }
      ctx.stroke();
    }
    var p = tip(cx, cy, th, ph), far = th > 0.3 && Math.sin(ph) < 0;
    ctx.save(); ctx.shadowColor = 'rgba(255,210,120,0.9)'; ctx.shadowBlur = 14;
    ctx.strokeStyle = far ? 'rgba(255,211,138,0.6)' : 'rgba(255,211,138,1)'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(p[0], p[1]); ctx.stroke();
    arrowHead(cx, cy, p[0], p[1], 18, far ? 'rgba(255,211,138,0.6)' : 'rgba(255,211,138,1)');
    ctx.restore();
    var g = ctx.createRadialGradient(cx - 3, cy - 3, 1, cx, cy, 9);
    g.addColorStop(0, '#ffd9b0'); g.addColorStop(1, '#e76f51');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, 9, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,211,138,0.95)'; ctx.textAlign = 'left'; ctx.font = 'italic 24px ' + EQF;
    ctx.fillText('M', cx - 34, cy + 30);
    // sonuç
    var res = match ? smooth(RF1 - 0.4, RF1 + 0.4, t) * (1 - smooth(7.6, 8.2, t)) : smooth(RF1 - 0.4, RF1 + 0.4, t) * (1 - smooth(7.6, 8.2, t));
    if (res > 0) {
      ctx.textAlign = 'center'; ctx.fillStyle = col + res.toFixed(3) + ')'; ctx.font = '700 18px system-ui, sans-serif';
      ctx.fillText(match ? manaL('yatırıldı: 90°', 'tipped: 90°') : manaL('yatmadı', 'not tipped'), cx - 20, 452);
    }
  }

  function draw(tt) {
    var t = tt % PER;
    var g = ctx.createLinearGradient(0, 0, 0, H0);
    g.addColorStop(0, '#071027'); g.addColorStop(1, '#0c1d3d');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W0, H0);
    panel(14, true, t, tt);
    panel(460, false, t, tt);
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
