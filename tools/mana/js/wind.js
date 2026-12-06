(function () {
  var cv = document.getElementById('mana-wind'); if (!cv) return;
  var ctx = cv.getContext('2d');
  var W0 = 904, H0 = 496, EX = 585, EY = 248, S = 12.5;       // alan GEO_BOX ile aynı; Dünya merkezi (px), ölçek (px / Dünya yarıçapı)
  var TAU = 2 * Math.PI, RE = 1.5;                               // Dünya çizimde 1.5 birim (görünsün diye büyütüldü)
  var A = 10;                                                    // manyetopozun burnu: 10 Dünya yarıçapı
  var U = 9;                                                     // rüzgâr hızı (birim / s)
  function sx(x) { return EX + x * S; }
  function sy(y) { return EY - y * S; }
  function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // manyetopoz: düzgün akış + kaynak (Rankine yarı-cismi). Gündüz yönünden açı p (0: Güneş'e bakan burun).
  function Rmp(p) { return p < 1e-4 ? A : A * p / Math.sin(p); }
  function Rbs(p) { return 13 * Math.pow(p < 1e-4 ? 1 : p / Math.sin(p), 1.25); }   // yay şoku
  function inside(x, y) {                                        // manyetosferin içinde mi?
    var r = Math.hypot(x, y), p = Math.atan2(Math.abs(y), -x);
    return p < Math.PI - 1e-3 && r < Rmp(p);
  }
  function vel(x, y) {                                           // yarı-cisim etrafında potansiyel akış
    var r2 = x * x + y * y + 1e-6;
    return [U * (1 + A * x / r2), U * (A * y / r2)];
  }

  // alan çizgileri (birim: Dünya yarıçapı; x gece tarafına doğru +, y kuzey +)
  var LINES = [];                                               // {pts:[x,y,...], ax, ay, ang}
  function closed(L, side) {
    var l0 = Math.acos(Math.sqrt(RE / L)), pts = [];
    for (var k = 0; k <= 60; k++) {
      var lam = -l0 + 2 * l0 * k / 60, r = L * Math.cos(lam) * Math.cos(lam), x, y;
      if (side < 0) {                                            // gündüz: burunda sıkışır
        var p = Math.abs(lam), Rm = 0.93 * Rmp(p), rc = r / Math.pow(1 + Math.pow(r / Rm, 3), 1 / 3);
        x = -rc * Math.cos(lam); y = rc * Math.sin(lam);
      } else {                                                   // gece: kuyruğa doğru uzar
        x = r * Math.cos(lam) * (1 + 0.012 * Math.min(L, 9) * Math.min(L, 9)); y = r * Math.sin(lam);
      }
      pts.push(x, y);
    }
    return pts;
  }
  [2.4, 3.4, 4.8, 6.6, 9.0, 12.5].forEach(function (L, n) {     // yön oku yalnız dış çizgilerde (kalabalık olmasın)
    [-1, 1].forEach(function (side) { LINES.push({ pts: closed(L, side), arrow: n >= 3 ? 30 : -1, dir: 1 }); });
  });
  function bez(p0, p1, p2, p3) {
    var pts = [];
    for (var k = 0; k <= 60; k++) {
      var t = k / 60, u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
      pts.push(a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]);
    }
    return pts;
  }
  [[75, 5.6], [83, 8.0], [91, 10.5], [99, 13.0]].forEach(function (o) {   // açık çizgiler: kutup başlığından kuyruğa
    [1, -1].forEach(function (ns) {
      var al = o[0] * Math.PI / 180, cx = Math.cos(al), cy = Math.sin(al) * ns;
      var pts = bez([RE * cx, RE * cy], [4.6 * cx, 4.6 * cy], [8, o[1] * ns], [34, o[1] * 1.12 * ns]);
      LINES.push({ pts: pts, arrow: 36, dir: ns > 0 ? -1 : 1 });  // kuzey lobu Dünya'ya, güney lobu Dünya'dan
    });
  });

  // Güneş rüzgârı
  var rnd = rng(3), WP = [], NW = 320;
  function spawn(p, first) {
    p.x = (first ? -46 + rnd() * 70 : -46 + rnd() * 3); p.y = (rnd() * 2 - 1) * 21; p.b = 0.6 + 0.4 * rnd();
    if (inside(p.x, p.y)) p.x = -46;
  }
  for (var k = 0; k < NW; k++) { var p = {}; spawn(p, true); WP.push(p); }
  function stepWind(dt) {
    for (var i = 0; i < WP.length; i++) {
      var p = WP[i];
      for (var sub = 0; sub < 3; sub++) {
        var v = vel(p.x, p.y), h = dt / 3, nx = p.x + v[0] * h, ny = p.y + v[1] * h;
        if (inside(nx, ny)) {                                   // sınırdan içeri girmesin: dışa it
          var pp = Math.atan2(Math.abs(ny), -nx), rr = Rmp(pp) * 1.01;
          nx = -rr * Math.cos(pp); ny = rr * Math.sin(pp) * (ny < 0 ? -1 : 1);
        }
        p.x = nx; p.y = ny;
      }
      if (sx(p.x) > W0 + 10 || Math.abs(sy(p.y) - H0 / 2) > H0 / 2 + 20) spawn(p, false);
    }
  }
  for (var w0 = 0; w0 < 600; w0++) stepWind(1 / 60);            // açılışta dengeye otursun (geçici yığılma olmasın)

  // kutup ışığına inen parçacıklar: burun-kutup arasındaki girişten (kasp) kutba
  var CUSP = [1, -1].map(function (ns) {
    var p0 = [-Rmp(1.0) * Math.cos(1.0), Rmp(1.0) * Math.sin(1.0) * ns], al = 100 * Math.PI / 180;
    return bez(p0, [-5.5, 6.8 * ns], [-1.6, 3.4 * ns], [RE * Math.cos(al), RE * Math.sin(al) * ns]);
  });

  var srnd = rng(9), STARS = [];
  for (var s = 0; s < 120; s++) STARS.push([srnd() * W0, srnd() * H0, 0.4 + srnd() * 1.0, srnd() * TAU, 0.5 + srnd() * 1.5]);

  function polyline(pts) {
    ctx.beginPath(); ctx.moveTo(sx(pts[0]), sy(pts[1]));
    for (var i = 2; i < pts.length; i += 2) ctx.lineTo(sx(pts[i]), sy(pts[i + 1]));
  }
  function arrowAt(pts, k, dir, col) {
    var i = 2 * k, x = sx(pts[i]), y = sy(pts[i + 1]);
    var ang = Math.atan2(sy(pts[i + 3]) - sy(pts[i - 1]), sx(pts[i + 2]) - sx(pts[i - 2])) + (dir < 0 ? Math.PI : 0);
    ctx.fillStyle = col; ctx.beginPath();
    ctx.moveTo(x + 6 * Math.cos(ang), y + 6 * Math.sin(ang));
    ctx.lineTo(x + 6 * Math.cos(ang + 2.5), y + 6 * Math.sin(ang + 2.5));
    ctx.lineTo(x + 6 * Math.cos(ang - 2.5), y + 6 * Math.sin(ang - 2.5)); ctx.fill();
  }
  function boundary(fn, pmax) {
    ctx.beginPath();
    for (var k = -100; k <= 100; k++) {
      var p = pmax * k / 100, r = fn(Math.abs(p)), x = -r * Math.cos(p), y = r * Math.sin(p);
      if (k === -100) ctx.moveTo(sx(x), sy(y)); else ctx.lineTo(sx(x), sy(y));
    }
  }

  var last = null;
  function draw(t, dt) {
    var g = ctx.createLinearGradient(0, 0, 0, H0);
    g.addColorStop(0, '#060b1e'); g.addColorStop(1, '#0d1938');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W0, H0);
    for (var k = 0; k < STARS.length; k++) {
      var st = STARS[k];
      ctx.fillStyle = 'rgba(255,255,255,' + (0.2 + 0.3 * (0.5 + 0.5 * Math.sin(t * st[4] + st[3]))).toFixed(3) + ')';
      ctx.fillRect(st[0], st[1], st[2], st[2]);
    }
    // Güneş
    var scx = -175, scy = EY, sr = 232, fl = 1 + 0.03 * Math.sin(t * 1.7);
    var co = ctx.createRadialGradient(scx, scy, sr * 0.9, scx, scy, sr * 1.45 * fl);
    co.addColorStop(0, 'rgba(255,200,90,0.55)'); co.addColorStop(1, 'rgba(255,140,40,0)');
    ctx.fillStyle = co; ctx.beginPath(); ctx.arc(scx, scy, sr * 1.45 * fl, 0, TAU); ctx.fill();
    var sg = ctx.createRadialGradient(scx + 60, scy - 40, 20, scx, scy, sr);
    sg.addColorStop(0, '#fff6d0'); sg.addColorStop(0.7, '#ffcf4a'); sg.addColorStop(1, '#f39a1f');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(scx, scy, sr, 0, TAU); ctx.fill();
    // korunan boşluk (manyetosfer) ve sınırları
    boundary(Rmp, 2.6);
    var mg = ctx.createRadialGradient(sx(0), sy(0), 10, sx(0), sy(0), 22 * S);
    mg.addColorStop(0, 'rgba(90,160,255,0.16)'); mg.addColorStop(1, 'rgba(90,160,255,0.04)');
    ctx.fillStyle = mg; ctx.closePath(); ctx.fill();             // uçlar ekranın çok dışında; kapanış görünmez
    boundary(Rmp, 2.6);
    ctx.strokeStyle = 'rgba(140,200,255,0.45)'; ctx.lineWidth = 2; ctx.stroke();
    boundary(Rbs, 2.2);
    ctx.strokeStyle = 'rgba(255,225,170,0.22)'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 6]); ctx.stroke(); ctx.setLineDash([]);
    // alan çizgileri ve yön okları
    ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(125,200,255,0.45)';
    for (var l = 0; l < LINES.length; l++) { polyline(LINES[l].pts); ctx.stroke(); }
    for (var l2 = 0; l2 < LINES.length; l2++)
      if (LINES[l2].arrow > 0) arrowAt(LINES[l2].pts, LINES[l2].arrow, LINES[l2].dir, 'rgba(190,230,255,0.85)');
    // Güneş rüzgârı: parçacıklar akışla ilerler, manyetosferin önünde yayılıp dolaşır
    if (dt > 0) stepWind(dt);
    ctx.lineCap = 'round'; ctx.lineWidth = 1.6;
    for (var i = 0; i < WP.length; i++) {
      var p = WP[i];
      var v2 = vel(p.x, p.y), sp = Math.hypot(v2[0], v2[1]) + 1e-6;
      var len = 0.55 + 0.9 * sp / U;
      var r = Math.hypot(p.x, p.y), pa = Math.atan2(Math.abs(p.y), -p.x);
      var sheath = pa < 2.2 && r < Rbs(pa);
      ctx.strokeStyle = sheath ? 'rgba(255,170,95,' + (0.75 * p.b).toFixed(3) + ')' : 'rgba(255,238,175,' + (0.7 * p.b).toFixed(3) + ')';
      ctx.beginPath(); ctx.moveTo(sx(p.x - v2[0] / sp * len), sy(p.y - v2[1] / sp * len)); ctx.lineTo(sx(p.x), sy(p.y)); ctx.stroke();
    }
    // Dünya
    var eg = ctx.createRadialGradient(sx(-0.6), sy(0.5), 2, sx(0), sy(0), RE * S);
    eg.addColorStop(0, '#9fd3ff'); eg.addColorStop(0.5, '#2f7ad6'); eg.addColorStop(1, '#0d2550');
    ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(sx(0), sy(0), RE * S, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,20,0.45)'; ctx.beginPath(); ctx.arc(sx(0), sy(0), RE * S, -Math.PI / 2, Math.PI / 2); ctx.fill();
    // kutup ışıkları
    var au = 0.55 + 0.35 * Math.sin(t * 2.3);
    [1, -1].forEach(function (ns) {
      ctx.save(); ctx.shadowColor = 'rgba(90,255,170,0.95)'; ctx.shadowBlur = 14;
      ctx.strokeStyle = 'rgba(110,255,180,' + au.toFixed(3) + ')'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(sx(0), sy(ns * RE * 0.93), RE * S * 0.42, RE * S * 0.13, 0, 0, TAU); ctx.stroke();
      ctx.restore();
    });
    // kasptan kutba inen parçacıklar
    for (var c = 0; c < CUSP.length; c++) {
      var pts = CUSP[c];
      for (var d = 0; d < 5; d++) {
        var u = (t / 3.2 + d / 5 + c * 0.1) % 1, kk = Math.floor(u * 60) * 2;
        ctx.fillStyle = 'rgba(140,255,190,' + (0.35 + 0.6 * u).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(sx(pts[kk]), sy(pts[kk + 1]), 1.8, 0, TAU); ctx.fill();
      }
    }
  }

  var t0 = null;
  function frame(now) {
    requestAnimationFrame(frame);
    if (cv.offsetParent === null) { last = null; return; }     // sayfa görünmüyorsa çizme
    var w = Math.round(cv.getBoundingClientRect().width * (window.devicePixelRatio || 1));
    if (w > 0 && w !== cv.width) { cv.width = w; cv.height = Math.round(w * H0 / W0); }
    if (t0 === null) t0 = now;
    var dt = last === null ? 0 : Math.min((now - last) / 1000, 0.05); last = now;
    ctx.setTransform(cv.width / W0, 0, 0, cv.width / W0, 0, 0);
    draw((now - t0) / 1000, dt);
  }
  requestAnimationFrame(frame);
})();
