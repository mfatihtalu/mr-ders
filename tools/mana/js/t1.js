(function () {
  var cv = document.getElementById('mana-t1'); if (!cv) return;
  var ctx = cv.getContext('2d');
  var W0 = 904, H0 = 496, TAU = 2 * Math.PI;
  // dokular: ad, T₁ (ms, 3 T), renk
  var TIS = [[['yağ', 'fat'], 380, '#FFC46B'], [['beyaz cevher', 'white matter'], 830, '#8EC5FF'],   // ad: [Türkçe, English]
             [['gri cevher', 'gray matter'], 1330, '#C9A7FF'], [['BOS', 'CSF'], 4000, '#5FD4B8']];
  var X0 = 70, X1 = 520, YT = 92, YB = 380, TMAX = 2000, MARK = [500, 2000];
  var LEAD = 0.6, RUN = 6, FADE = 0.4;                      // bir kez: 0.6 s bekle, 6 s çiz, uzun TR kesiti 0.5 s belirsin, dur
  function X(ms) { return X0 + (X1 - X0) * ms / TMAX; }
  function Y(v) { return YB - (YB - YT) * v; }
  function mz(ms, T1) { return 1 - Math.exp(-ms / T1); }
  function clamp(u) { return Math.max(0, Math.min(1, u)); }
  // her TR'de okunan Mz; görüntü kendi en parlağına göre pencerelenir
  var VAL = MARK.map(function (tr) {
    var v = TIS.map(function (d) { return mz(tr, d[1]); }), mx = Math.max.apply(null, v);
    return v.map(function (a) { return a / mx; });
  });
  function txt(s, x, y, font, col, align) { ctx.fillStyle = col; ctx.font = font; ctx.textAlign = align || 'left'; ctx.fillText(s, x, y); }
  function gray(v, a) { var b = Math.round(255 * (0.05 + 0.95 * v * a)); return 'rgb(' + b + ',' + b + ',' + b + ')'; }
  function blob(cx, cy, rx, ry, amp, lobes) {
    ctx.beginPath();
    for (var k = 0; k <= 160; k++) {
      var th = TAU * k / 160, f = 1 + amp * Math.sin(lobes * th), x = cx + rx * f * Math.cos(th), y = cy + ry * f * Math.sin(th);
      if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }
  function head(cx, cy, v, a) {                            // v: [yağ, beyaz cevher, gri cevher, BOS] parlaklığı
    ctx.fillStyle = gray(v[0], a); blob(cx, cy, 64, 78, 0, 0); ctx.fill();        // kafa derisi altı yağ
    ctx.fillStyle = '#0a0a0a'; blob(cx, cy, 58, 72, 0, 0); ctx.fill();             // kemik: sinyal yok
    ctx.fillStyle = gray(v[3], a); blob(cx, cy, 55, 69, 0, 0); ctx.fill();        // ince sıvı katmanı
    ctx.fillStyle = gray(v[2], a); blob(cx, cy, 52, 66, 0.035, 11); ctx.fill();   // gri cevher (kıvrımlı)
    ctx.fillStyle = gray(v[1], a); blob(cx, cy, 38, 51, 0.07, 9); ctx.fill();     // beyaz cevher
    ctx.fillStyle = gray(v[3], a);                                                  // ventriküller (BOS)
    ctx.beginPath(); ctx.ellipse(cx - 9, cy - 4, 6, 17, 0.25, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 9, cy - 4, 6, 17, -0.25, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.18 * (1 - a)).toFixed(3) + ')'; ctx.lineWidth = 1;
    blob(cx, cy, 64, 78, 0, 0); ctx.stroke();
  }
  var F12 = '600 12px system-ui, sans-serif', F13 = '600 13px system-ui, sans-serif', F15 = '700 15px system-ui, sans-serif';
  var GOLD = 'rgba(255,211,138,1)', DIM = 'rgba(255,255,255,0.55)';

  function draw(tt) {
    var t = Math.min(tt, LEAD + RUN + 0.6), ms = Math.max(0, Math.min(TMAX, (t - LEAD) / RUN * TMAX));
    var bg = ctx.createLinearGradient(0, 0, 0, H0);
    bg.addColorStop(0, '#071027'); bg.addColorStop(1, '#0c1d3d');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W0, H0);

    // eksenler
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(X0, YT - 6); ctx.lineTo(X0, YB); ctx.lineTo(X1 + 12, YB); ctx.stroke();
    ctx.setLineDash([3, 5]); ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.beginPath(); ctx.moveTo(X0, YT); ctx.lineTo(X1, YT); ctx.stroke(); ctx.setLineDash([]);
    txt('Mz', X0 - 10, YT + 5, F13, DIM, 'right'); txt('0', X0 - 10, YB + 4, F12, DIM, 'right');
    for (var k = 0; k <= TMAX; k += 500) txt(String(k), X(k), YB + 20, F12, DIM, 'center');
    txt(manaL('RF\'ten sonra geçen süre (ms)', 'time after RF (ms)'), (X0 + X1) / 2, YB + 40, F12, DIM, 'center');

    // RF (t = 0): hepsi sıfırdan başlar
    var rf = t < LEAD ? Math.sin(Math.PI * t / LEAD) : 0;
    ctx.strokeStyle = 'rgba(255,211,138,' + (0.45 + 0.55 * rf).toFixed(3) + ')'; ctx.lineWidth = 2 + 3 * rf;
    ctx.beginPath(); ctx.moveTo(X0, YT - 8); ctx.lineTo(X0, YB); ctx.stroke();
    txt('RF', X0, YT - 16, F15, GOLD, 'center');
    // okuma anları: kısa TR ve uzun TR
    var LAB = [['kısa TR', 'short TR'], ['uzun TR', 'long TR']];
    for (var q = 0; q < 2; q++) {
      var tc = LEAD + RUN * MARK[q] / TMAX, age = t - tc, glow = age >= 0 && age < 0.6 ? 1 - age / 0.6 : 0;
      ctx.setLineDash([5, 5]); ctx.strokeStyle = 'rgba(255,211,138,' + (0.45 + 0.5 * glow).toFixed(3) + ')';
      ctx.lineWidth = 1.4 + 2.5 * glow;
      ctx.beginPath(); ctx.moveTo(X(MARK[q]), YT - 8); ctx.lineTo(X(MARK[q]), YB); ctx.stroke(); ctx.setLineDash([]);
      txt(manaL(LAB[q]), X(MARK[q]), YT - 16, F15, GOLD, 'center');
    }
    // toparlanma eğrileri: gelecek kısmı soluk, geçilen kısmı parlak
    for (var d = 0; d < TIS.length; d++) {
      var T1 = TIS[d][1], col = TIS[d][2];
      ctx.globalAlpha = 0.25; ctx.strokeStyle = col; ctx.lineWidth = 1.4; ctx.setLineDash([4, 4]);
      ctx.beginPath();
      for (var s = 0; s <= TMAX; s += 20) { if (s === 0) ctx.moveTo(X(s), Y(mz(s, T1))); else ctx.lineTo(X(s), Y(mz(s, T1))); }
      ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
      if (t >= LEAD) {
        ctx.lineWidth = 2.8; ctx.beginPath();
        for (var s2 = 0; s2 <= ms; s2 += 10) { if (s2 === 0) ctx.moveTo(X(s2), Y(mz(s2, T1))); else ctx.lineTo(X(s2), Y(mz(s2, T1))); }
        ctx.lineTo(X(ms), Y(mz(ms, T1))); ctx.stroke();
        if (ms < TMAX) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(X(ms), Y(mz(ms, T1)), 4, 0, TAU); ctx.fill(); }
      }
      for (var q2 = 0; q2 < 2; q2++) if (ms >= MARK[q2]) {
        ctx.save(); ctx.shadowColor = col; ctx.shadowBlur = 10; ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(X(MARK[q2]), Y(mz(MARK[q2], T1)), 5.5, 0, TAU); ctx.fill(); ctx.restore();
      }
    }
    if (t >= LEAD && ms < TMAX) {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(X(ms), YT - 4); ctx.lineTo(X(ms), YB); ctx.stroke();
    }
    // renk anahtarı (T₁ değerleri)
    var lx = X0;
    txt('T₁:', lx, 470, F13, DIM); lx += 30;
    for (var d2 = 0; d2 < TIS.length; d2++) {
      ctx.strokeStyle = TIS[d2][2]; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(lx, 465); ctx.lineTo(lx + 16, 465); ctx.stroke();
      var lab = manaL(TIS[d2][0]) + ' ' + TIS[d2][1] + ' ms';
      txt(lab, lx + 22, 470, F13, 'rgba(255,255,255,0.8)'); ctx.font = F13; lx += 22 + ctx.measureText(lab).width + 20;
    }

    // görüntüler: kısa TR'de okununca biri, uzun TR'de okununca öbürü belirir
    var CX = 690, CY = [165, 365], TIT = [['kısa TR · 500 ms', 'short TR · 500 ms'], ['uzun TR · 2000 ms', 'long TR · 2000 ms']];
    for (var g = 0; g < 2; g++) {
      var a = clamp((t - (LEAD + RUN * MARK[g] / TMAX)) / 0.5);
      head(CX, CY[g], VAL[g], a);
      txt(manaL(TIT[g]), CX, CY[g] - 90, F15, 'rgba(255,255,255,0.88)', 'center');
    }
    // üst görüntüde doku adları
    var LB = [[TIS[0][0], 104, 733, 107], [TIS[2][0], 132, 735, 140], [TIS[1][0], 168, 718, 172], [TIS[3][0], 200, 701, 175]];
    for (var l = 0; l < LB.length; l++) {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(772, LB[l][1] - 4); ctx.lineTo(LB[l][2], LB[l][3]); ctx.stroke();
      txt(manaL(LB[l][0]), 776, LB[l][1], F12, TIS[[0, 2, 1, 3][l]][2]);
    }

    var fa = t < FADE ? 1 - t / FADE : 0;                    // bir kez çalışır, sonda durur (döngü yok)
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
