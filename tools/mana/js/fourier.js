(function () {
  var cv = document.getElementById('mana-fourier'); if (!cv) return;
  var ctx = cv.getContext('2d');
  var W0 = 904, H0 = 496, TAU = 2 * Math.PI, N = 64, H = N / 2;
  var CT = new Float64Array(N), ST = new Float64Array(N);
  for (var q = 0; q < N; q++) { CT[q] = Math.cos(TAU * q / N); ST[q] = Math.sin(TAU * q / N); }
  // fantom: kafa kesitine benzer elipsler (merkez u, v; yarı eksenler; dönme°; değer), 2 × 2 alt örnekleme
  var EL = [[0, 0, 0.70, 0.90, 0, 1.0], [0, -0.02, 0.64, 0.84, 0, -0.55], [0.2, 0.05, 0.10, 0.28, -18, -0.3],
            [-0.2, 0.05, 0.13, 0.34, 18, -0.3], [0, -0.45, 0.07, 0.07, 0, 0.4], [0, 0.5, 0.16, 0.10, 0, 0.25]];
  function phantom(u, v) {
    var s = 0;
    for (var e = 0; e < EL.length; e++) {
      var E = EL[e], a = E[4] * Math.PI / 180, du = u - E[0], dv = v - E[1];
      var ru = du * Math.cos(a) + dv * Math.sin(a), rv = -du * Math.sin(a) + dv * Math.cos(a);
      if (ru * ru / (E[2] * E[2]) + rv * rv / (E[3] * E[3]) <= 1) s += E[5];
    }
    return s;
  }
  var F0 = new Float64Array(N * N);
  for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) {
    var acc = 0;
    for (var sy = 0; sy < 2; sy++) for (var sx = 0; sx < 2; sx++)
      acc += phantom(-1 + (2 * c + 0.5 + sx) / N, 1 - (2 * r + 0.5 + sy) / N);
    F0[r * N + c] = acc / 4;
  }
  // 2B ayrık Fourier dönüşümü (önce satırlar, sonra sütunlar): k-uzayı
  var Rr = new Float64Array(N * N), Ri = new Float64Array(N * N), Kr = new Float64Array(N * N), Ki = new Float64Array(N * N);
  for (var y0 = 0; y0 < N; y0++) for (var kx0 = 0; kx0 < N; kx0++) {
    var K = kx0 - H, sr = 0, si = 0;
    for (var x0 = 0; x0 < N; x0++) { var i0 = ((K * x0) % N + N) % N; sr += F0[y0 * N + x0] * CT[i0]; si -= F0[y0 * N + x0] * ST[i0]; }
    Rr[y0 * N + kx0] = sr; Ri[y0 * N + kx0] = si;
  }
  for (var ky1 = 0; ky1 < N; ky1++) for (var kx1 = 0; kx1 < N; kx1++) {
    var KY = ky1 - H, sr2 = 0, si2 = 0;
    for (var y1 = 0; y1 < N; y1++) {
      var i1 = ((KY * y1) % N + N) % N, cr = CT[i1], ci = -ST[i1], ar = Rr[y1 * N + kx1], ai = Ri[y1 * N + kx1];
      sr2 += ar * cr - ai * ci; si2 += ar * ci + ai * cr;
    }
    Kr[ky1 * N + kx1] = sr2; Ki[ky1 * N + kx1] = si2;
  }
  // ekleme sırası: merkezden dışa; her adımda k ve −k birlikte (toplam hep gerçel)
  function wrap(k) { return ((k + H) % N + N) % N - H; }
  function ix(kx, ky) { return (ky + H) * N + (kx + H); }
  var ORD = [];
  for (var a1 = 0; a1 < N; a1++) for (var b1 = 0; b1 < N; b1++) ORD.push([b1 - H, a1 - H]);
  ORD.sort(function (p, q) {
    return (p[0] * p[0] + p[1] * p[1]) - (q[0] * q[0] + q[1] * q[1]) || Math.atan2(p[1], p[0]) - Math.atan2(q[1], q[0]);
  });
  var seen = new Uint8Array(N * N), GRP = [];
  for (var g = 0; g < ORD.length; g++) {
    var A = ORD[g], j0 = ix(A[0], A[1]); if (seen[j0]) continue;
    var j1 = ix(wrap(-A[0]), wrap(-A[1]));
    seen[j0] = 1; seen[j1] = 1;
    GRP.push(j1 === j0 ? [j0] : [j0, j1]);
  }
  var STEPS = GRP.length, TB = 12, HOLD = 3, PER = TB + HOLD, RATE = Math.log(STEPS) / TB, FADE = 0.4;
  var stepOf = new Int32Array(N * N);
  for (var s1 = 0; s1 < STEPS; s1++) for (var m1 = 0; m1 < GRP[s1].length; m1++) stepOf[GRP[s1][m1]] = s1;
  var IMG = new Float64Array(N * N), done = 0;
  function addStep(s) {
    var G = GRP[s];
    for (var m = 0; m < G.length; m++) {
      var id = G[m], kx = id % N - H, ky = Math.floor(id / N) - H, fr = Kr[id] / (N * N), fi = Ki[id] / (N * N);
      for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
        var t = (((kx * x + ky * y) % N) + N) % N;
        IMG[y * N + x] += fr * CT[t] - fi * ST[t];
      }
    }
  }
  function off() { var e = document.createElement('canvas'); e.width = N; e.height = N; return e; }
  var cK = off(), cP = off(), cI = off(), xK = cK.getContext('2d'), xP = cP.getContext('2d'), xI = cI.getContext('2d');
  var dK = xK.createImageData(N, N), dP = xP.createImageData(N, N), dI = xI.createImageData(N, N);
  var LOGK = new Float64Array(N * N), mx = 0;
  for (var z0 = 0; z0 < N * N; z0++) { LOGK[z0] = Math.log(1 + Math.hypot(Kr[z0], Ki[z0])); if (LOGK[z0] > mx) mx = LOGK[z0]; }
  for (var z1 = 0; z1 < N * N; z1++) LOGK[z1] /= mx;
  function putK(m) {                                       // kullanılmış hücreler parlak, sıradakiler sönük
    var d = dK.data;
    for (var z = 0; z < N * N; z++) {
      var v = LOGK[z], b = stepOf[z] < m ? 30 + 225 * v : 8 + 34 * v;
      d[4 * z] = b; d[4 * z + 1] = b * 0.94; d[4 * z + 2] = b * 0.82; d[4 * z + 3] = 255;
    }
    xK.putImageData(dK, 0, 0);
  }
  function putI() {
    var d = dI.data;
    for (var z = 0; z < N * N; z++) {
      var b = 255 * Math.max(0, Math.min(1, IMG[z]));
      d[4 * z] = b; d[4 * z + 1] = b; d[4 * z + 2] = b; d[4 * z + 3] = 255;
    }
    xI.putImageData(dI, 0, 0);
  }
  function putP(s) {                                       // seçilen hücrenin deseni (kendi fazıyla)
    var id = GRP[s][0], kx = id % N - H, ky = Math.floor(id / N) - H, phs = Math.atan2(Ki[id], Kr[id]), d = dP.data;
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      var b = 255 * (0.5 + 0.5 * Math.cos(TAU * (kx * x + ky * y) / N + phs)), z = y * N + x;
      d[4 * z] = b; d[4 * z + 1] = b * 0.92; d[4 * z + 2] = b * 0.75; d[4 * z + 3] = 255;
    }
    xP.putImageData(dP, 0, 0);
  }
  function rr(x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function txt(s, x, y, font, col) { ctx.fillStyle = col; ctx.font = font; ctx.textAlign = 'center'; ctx.fillText(s, x, y); }
  var PS = 270, PX = [20, 317, 614], PY = 108, lastM = -1, lastPat = -1, patT = -1e9;
  var TIT = [['k-uzayı', 'k-space'], ['bu hücrenin deseni', 'this cell’s pattern'], ['desenlerin toplamı', 'sum of the patterns']];   // [Türkçe, English]
  var CAP = [['merkez kaba, kenar ince desen', 'center: coarse, edges: fine patterns'], ['yönü ve sıklığı hücrenin yerinden', 'direction and spacing from its position'],
             ['eklendikçe görüntü keskinleşir', 'the image sharpens as they add up']];
  var GOLD = 'rgba(255,211,138,1)';

  function draw(tt) {
    var t = tt % PER, m = Math.min(STEPS, Math.max(1, Math.floor(Math.exp(RATE * t))));
    if (m < done) { IMG.fill(0); done = 0; }               // döngü başı: baştan kur
    while (done < m) { addStep(done); done++; }
    if (m !== lastM) { putK(m); putI(); lastM = m; }
    var ps = m - 1;
    if (ps !== lastPat && (ps < 30 || tt - patT > 0.12 || tt < patT)) { putP(ps); lastPat = ps; patT = tt; }

    var bg = ctx.createLinearGradient(0, 0, 0, H0);
    bg.addColorStop(0, '#071027'); bg.addColorStop(1, '#0c1d3d');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W0, H0);
    var SRC = [cK, cP, cI], hold = m >= STEPS;
    for (var p = 0; p < 3; p++) {
      ctx.save(); rr(PX[p], PY, PS, PS, 10); ctx.clip();
      ctx.imageSmoothingEnabled = p === 2;
      ctx.globalAlpha = p === 1 && hold ? 0.3 : 1;
      ctx.drawImage(SRC[p], PX[p], PY, PS, PS);
      ctx.restore(); ctx.globalAlpha = 1;
      rr(PX[p], PY, PS, PS, 10); ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1.2; ctx.stroke();
      txt(manaL(TIT[p]), PX[p] + PS / 2, PY - 14, '700 16px system-ui, sans-serif', 'rgba(255,255,255,0.88)');
      txt(manaL(CAP[p]), PX[p] + PS / 2, PY + PS + 28, '600 13px system-ui, sans-serif', 'rgba(255,255,255,0.55)');
    }
    if (!hold) {                                             // k-uzayında seçilen hücre(ler)
      var G = GRP[ps];
      ctx.strokeStyle = GOLD; ctx.lineWidth = 2;
      for (var q2 = 0; q2 < G.length; q2++) {
        var cx = PX[0] + (G[q2] % N + 0.5) * PS / N, cy = PY + (Math.floor(G[q2] / N) + 0.5) * PS / N;
        ctx.beginPath(); ctx.arc(cx, cy, 7, 0, TAU); ctx.stroke();
      }
    }
    txt('→', (PX[0] + PS + PX[1]) / 2, PY + PS / 2 + 9, '800 26px system-ui, sans-serif', GOLD);
    txt('+', (PX[1] + PS + PX[2]) / 2, PY + PS / 2 + 10, '800 30px system-ui, sans-serif', GOLD);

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
