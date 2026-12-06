(function () {
  var cv = document.getElementById('esma-geo'); if (!cv) return;
  var ctx = cv.getContext('2d');
  var W0 = 904, H0 = 496, CX = 452, CY = 254, R = 146;
  var D2R = Math.PI / 180, TAU = 2 * Math.PI;
  var TILT = 23.4 * D2R, ELEV = 13 * D2R, MAGT = 10 * D2R;
  var cT = Math.cos(TILT), sT = Math.sin(TILT), cE = Math.cos(ELEV), sE = Math.sin(ELEV);
  var cM = Math.cos(MAGT), sM = Math.sin(MAGT);
  var WE = TAU / 18;                         // Dünya: bir tur 18 s; iç çekirdek ve alan da bu hızla döner
  var RI = 0.22, RO = 0.55;                  // iç çekirdek, dış çekirdek (Dünya yarıçapı birimi)

  function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // gövde (y: dönme ekseni) -> ekran: önce eksen etrafında dönme, sonra hafif yukarıdan bakış, sonra eksen eğikliği
  var P = [0, 0, 0];
  function proj(x, y, z, th) {
    var c = Math.cos(th), s = Math.sin(th);
    var x1 = x * c + z * s, z1 = -x * s + z * c;
    var y2 = y * cE - z1 * sE, z2 = y * sE + z1 * cE;
    var x3 = x1 * cT + y2 * sT, y3 = -x1 * sT + y2 * cT;
    P[0] = CX + x3 * R; P[1] = CY - y3 * R; P[2] = z2; return P;
  }

  // kara: kaba kıta sınırları (boylam, enlem)
  var POLY = [
    [-168,66,-156,71,-130,70,-110,73,-90,72,-80,68,-75,62,-65,60,-60,52,-55,48,-66,44,-70,42,-76,38,-76,35,-81,31,-80,26,-82,25,-83,29,-90,30,-97,27,-97,22,-92,18,-88,16,-84,11,-80,8,-78,8,-83,10,-87,13,-92,15,-97,16,-105,20,-110,24,-112,29,-117,32,-121,35,-124,40,-124,47,-128,51,-133,56,-140,60,-150,61,-158,58,-165,61],
    [-80,8,-77,1,-81,-4,-79,-10,-76,-14,-71,-18,-70,-24,-72,-32,-73,-40,-75,-50,-70,-55,-66,-55,-68,-50,-65,-45,-62,-39,-57,-36,-53,-33,-48,-26,-41,-22,-39,-15,-35,-8,-35,-5,-41,-2,-50,0,-52,4,-58,7,-62,10,-68,11,-73,11,-77,9],
    [-17,21,-16,15,-17,12,-13,8,-8,4,-2,5,5,6,9,4,10,1,9,-3,12,-6,13,-12,12,-18,15,-27,18,-33,20,-35,26,-34,31,-29,33,-25,35,-21,40,-16,41,-11,39,-5,42,-1,46,2,51,11,44,11,43,13,39,16,37,20,35,24,33,28,32,31,25,32,20,31,15,32,11,33,10,37,3,37,-2,35,-6,36,-10,30,-13,27],
    [-10,36,-9,43,-2,44,-5,48,0,50,5,53,8,57,5,62,12,66,20,70,30,71,40,68,45,68,55,70,70,73,80,73,95,76,110,77,130,72,140,72,160,70,170,68,180,66,178,62,163,60,160,55,156,51,150,59,143,59,140,54,136,47,130,42,127,38,126,35,122,31,121,28,117,23,110,21,108,16,109,12,105,9,103,10,100,13,99,8,102,3,104,1,101,3,98,8,98,16,94,17,92,22,87,21,80,15,77,8,73,17,72,21,67,24,62,25,57,26,56,24,59,22,55,17,52,16,45,13,43,15,39,21,35,28,34,31,35,36,30,36,27,37,26,40,23,40,22,37,20,40,19,42,16,43,13,45,12,44,15,40,16,38,12,38,10,44,7,43,3,43,0,41,-1,37,-5,36],
    [114,-22,114,-26,115,-34,118,-35,124,-34,131,-31,137,-33,140,-38,146,-39,150,-37,153,-32,153,-25,146,-19,145,-15,142,-11,141,-17,136,-12,131,-12,127,-14,122,-18],
    [-73,78,-60,82,-30,83,-20,80,-20,72,-25,68,-40,65,-43,60,-50,62,-54,67,-58,75],
    [-6,50,-5,58,-2,58,1,52], [130,31,135,34,141,38,142,45,140,42,136,36,130,33],
    [44,-25,47,-25,50,-15,49,-12,44,-17], [109,1,114,4,118,6,119,1,116,-4,110,-3],
    [95,5,98,4,106,-6,102,-4], [131,-1,141,-3,150,-10,141,-9,134,-4],
    [166,-46,172,-41,178,-38,174,-41,168,-47], [-24,64,-14,64,-15,66,-22,66]
  ];
  function inPoly(x, y, p) {
    var inside = false;
    for (var i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      var xi = p[i], yi = p[i + 1], xj = p[j], yj = p[j + 1];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  function isLand(lon, lat) {
    if (lat < -70 + 3 * Math.sin(3 * lon * D2R)) return true;
    for (var k = 0; k < POLY.length; k++) if (inPoly(lon, lat, POLY[k])) return true;
    return false;
  }
  function fib(n) {
    var a = [], ga = Math.PI * (3 - Math.sqrt(5));
    for (var i = 0; i < n; i++) {
      var y = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - y * y), ph = i * ga;
      a.push(r * Math.sin(ph), y, r * Math.cos(ph));
    }
    return a;
  }
  var land = [], all = fib(9000);
  for (var i = 0; i < all.length; i += 3) {
    var lat = Math.asin(all[i + 1]) / D2R, lon = Math.atan2(all[i], all[i + 2]) / D2R;
    if (isLand(lon, lat)) land.push(all[i], all[i + 1], all[i + 2]);
  }
  // sıvı dış çekirdek: konveksiyon döngüleri. İç çekirdeğin yanında ısınan demir dışarı yükselir, dışta soğur ve
  // geri çöker. Döngüler dört meridyen yarı-düzleminde, her birinde kuzey ve güney olmak üzere ikişer tane; sıcak kol
  // ekvatorda yükselir, soğuk kol kutba yakın çöker. Dünya'nın dönmesi döngüleri hafifçe burar (düzlem dışı kayma).
  // Döngüler Dünya ile birlikte döner (gövde koordinatı).
  var NL = 8, RM = (RI + RO) / 2, AR = 0.125, PER = 7;
  var LOOPS = [];
  for (var lq = 0; lq < NL; lq++) {
    var north = lq % 2 === 0;
    LOOPS.push({ ph: Math.floor(lq / 2) * TAU / 4 + 0.35, tm: (north ? 50 : 130) * D2R, at: 37 * D2R, sg: north ? -1 : 1 });
  }
  function spow(v, e) { return (v < 0 ? -1 : 1) * Math.pow(Math.abs(v), e); }
  var Q = [0, 0, 0];
  function loopPos(L, u, j) {           // u: döngü üzerindeki konum (0–1), j: bant içindeki kayma
    var a = TAU * u, r = RM - (AR + j) * spow(Math.cos(a), 0.6), th = L.tm + L.sg * (L.at + j) * spow(Math.sin(a), 0.6);
    var ph = L.ph + 0.22 * Math.sin(a);                         // dönmenin burması
    var st = Math.sin(th);
    Q[0] = r * st * Math.sin(ph); Q[1] = r * Math.cos(th); Q[2] = r * st * Math.cos(ph); return Q;
  }
  function heat(u) { return 0.5 + 0.5 * Math.cos(TAU * (u - 0.62)); }   // 1: sıcak (yükselen kol), 0: soğuk
  var rnd = rng(11), PT = [];
  for (var k = 0; k < NL * 34; k++) PT.push({ L: LOOPS[k % NL], u0: rnd(), j: (rnd() - 0.5) * 0.05 });
  function loopLines(th, front) {                               // döngülerin soluk yolu
    ctx.lineWidth = 1; ctx.strokeStyle = front ? 'rgba(255,220,160,0.22)' : 'rgba(255,200,140,0.10)';
    for (var lq = 0; lq < NL; lq++) {
      ctx.beginPath(); var on = false;
      for (var q = 0; q <= 64; q++) {
        var c = loopPos(LOOPS[lq], q / 64, 0); proj(c[0], c[1], c[2], th);
        if ((P[2] >= 0) === front) { if (on) ctx.lineTo(P[0], P[1]); else ctx.moveTo(P[0], P[1]); on = true; } else on = false;
      }
      ctx.stroke();
    }
  }
  function flowColor(h, a) {                                     // sıcak: açık sarı, soğuk: koyu turuncu-kırmızı
    return 'rgba(' + Math.round(205 + 50 * h) + ',' + Math.round(55 + 190 * h) + ',' + Math.round(40 + 165 * h) + ',' + a.toFixed(3) + ')';
  }

  // manyetik alan çizgileri (dipol, ekseni dönme ekseninden 10° sapık; Dünya ile birlikte döner)
  var FL = [];
  [1.5, 2.05, 2.75].forEach(function (Lv) {
    for (var q = 0; q < 6; q++) {
      var pm = q * Math.PI / 3 + 0.35, t0 = Math.asin(1 / Math.sqrt(Lv)), pts = [];
      for (var j = 0; j <= 90; j++) {
        var th = (Math.PI - t0) - (Math.PI - 2 * t0) * j / 90;      // güney yarımküreden kuzeye
        var r = Lv * Math.sin(th) * Math.sin(th);
        var xm = r * Math.sin(th) * Math.cos(pm), ym = r * Math.cos(th), zm = r * Math.sin(th) * Math.sin(pm);
        pts.push(xm * cM + ym * sM, -xm * sM + ym * cM, zm);
      }
      FL.push(pts);
    }
  });

  var srnd = rng(5), STARS = [];
  for (var k2 = 0; k2 < 150; k2++) STARS.push([srnd() * W0, srnd() * H0, 0.4 + srnd() * 1.1, srnd() * TAU, 0.5 + srnd() * 1.5]);

  function fieldPass(th, t, front) {
    ctx.lineWidth = 1.2;
    for (var f = 0; f < FL.length; f++) {
      var pts = FL[f], prevX = 0, prevY = 0, prevZ = 0;
      ctx.beginPath();
      for (var j = 0; j < pts.length; j += 3) {
        proj(pts[j], pts[j + 1], pts[j + 2], th);
        if (j > 0 && ((prevZ + P[2] >= 0) === front)) { ctx.moveTo(prevX, prevY); ctx.lineTo(P[0], P[1]); }
        prevX = P[0]; prevY = P[1]; prevZ = P[2];
      }
      ctx.strokeStyle = front ? 'rgba(125,200,255,0.42)' : 'rgba(125,200,255,0.16)';
      ctx.stroke();
      // çizginin tepesinde yerinde duran bir yön oku (güneyden kuzeye); çizgiyle birlikte döner, çizgi boyunca kaymaz
      var jm = 45 * 3, a0 = proj(pts[jm - 3], pts[jm - 2], pts[jm - 1], th).slice(), a1 = proj(pts[jm + 3], pts[jm + 4], pts[jm + 5], th).slice();
      var am = proj(pts[jm], pts[jm + 1], pts[jm + 2], th);
      if ((am[2] >= 0) === front) {
        var ang = Math.atan2(a1[1] - a0[1], a1[0] - a0[0]), sz = front ? 6.5 : 4.5;
        ctx.fillStyle = front ? 'rgba(190,230,255,0.9)' : 'rgba(190,230,255,0.3)';
        ctx.beginPath();
        ctx.moveTo(am[0] + sz * Math.cos(ang), am[1] + sz * Math.sin(ang));
        ctx.lineTo(am[0] + sz * Math.cos(ang + 2.5), am[1] + sz * Math.sin(ang + 2.5));
        ctx.lineTo(am[0] + sz * Math.cos(ang - 2.5), am[1] + sz * Math.sin(ang - 2.5));
        ctx.fill();
      }
    }
  }

  function axisSeg(y0, y1, style, dash) {
    var a = proj(0, y0, 0, 0).slice(), b = proj(0, y1, 0, 0);
    ctx.strokeStyle = style; ctx.lineWidth = 1.4; ctx.setLineDash(dash);
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); ctx.setLineDash([]);
  }

  function draw(t) {
    var th = WE * t;
    // uzay
    var g = ctx.createLinearGradient(0, 0, 0, H0);
    g.addColorStop(0, '#060b1e'); g.addColorStop(1, '#0d1938');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W0, H0);
    for (var k = 0; k < STARS.length; k++) {
      var s = STARS[k];
      ctx.fillStyle = 'rgba(255,255,255,' + (0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t * s[4] + s[3]))).toFixed(3) + ')';
      ctx.fillRect(s[0], s[1], s[2], s[2]);
    }
    // arka: alan çizgileri, eksenin güney ucu
    fieldPass(th, t, false);
    axisSeg(-1.5, -1.0, 'rgba(255,255,255,0.35)', [5, 5]);
    // gezegen gövdesi
    var b = ctx.createRadialGradient(CX - 0.35 * R, CY - 0.4 * R, 0.1 * R, CX, CY, R);
    b.addColorStop(0, '#16305e'); b.addColorStop(1, '#081430');
    ctx.fillStyle = b; ctx.beginPath(); ctx.arc(CX, CY, R, 0, TAU); ctx.fill();
    // arka yüzdeki karalar (gövdenin içinden soluk)
    ctx.fillStyle = 'rgba(120,190,140,0.10)';
    for (var i = 0; i < land.length; i += 3) {
      proj(land[i], land[i + 1], land[i + 2], th);
      if (P[2] < 0) ctx.fillRect(P[0] - 0.8, P[1] - 0.8, 1.6, 1.6);
    }
    // manto
    var m = ctx.createRadialGradient(CX, CY, RO * R, CX, CY, 0.98 * R);
    m.addColorStop(0, 'rgba(190,70,35,0.55)'); m.addColorStop(0.55, 'rgba(140,45,35,0.30)'); m.addColorStop(1, 'rgba(70,25,40,0.05)');
    ctx.fillStyle = m; ctx.beginPath(); ctx.arc(CX, CY, 0.98 * R, 0, TAU); ctx.fill();
    // sıvı dış çekirdek: parlayan hacim
    var o = ctx.createRadialGradient(CX, CY, RI * R, CX, CY, RO * R);
    o.addColorStop(0, 'rgba(255,175,70,0.62)'); o.addColorStop(0.7, 'rgba(235,105,30,0.42)'); o.addColorStop(1, 'rgba(200,60,25,0.2)');
    ctx.save(); ctx.shadowColor = 'rgba(255,140,40,0.6)'; ctx.shadowBlur = 22;
    ctx.fillStyle = o; ctx.beginPath(); ctx.arc(CX, CY, RO * R, 0, TAU); ctx.fill(); ctx.restore();
    // akış: önce arkadakiler, iç çekirdek, sonra öndekiler
    var front = [];
    loopLines(th, false);
    ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (var k3 = 0; k3 < PT.length; k3++) {                  // iz: döngü boyunca beş anlık konum
      var p = PT[k3], tr = [], u = 0;
      for (var e = 4; e >= 0; e--) {
        var te = t - 0.1 * e; u = ((p.u0 + te / PER) % 1 + 1) % 1;
        var cc = loopPos(p.L, u, p.j); proj(cc[0], cc[1], cc[2], WE * te); tr.push(P[0], P[1]);
      }
      if (P[2] >= 0) { front.push(tr, P[2], heat(u)); continue; }
      ctx.strokeStyle = flowColor(heat(u), 0.32);
      ctx.beginPath(); ctx.moveTo(tr[0], tr[1]);
      for (var e2 = 2; e2 < tr.length; e2 += 2) ctx.lineTo(tr[e2], tr[e2 + 1]);
      ctx.stroke();
    }
    // katı iç çekirdek: pürüzsüz; Dünya ile aynı hızda döndüğü için ayrıca hareket etmez
    var ic = ctx.createRadialGradient(CX - 0.35 * RI * R, CY - 0.4 * RI * R, 1, CX, CY, RI * R);
    ic.addColorStop(0, '#fffbe6'); ic.addColorStop(0.45, '#ffd75a'); ic.addColorStop(1, '#d9901c');
    ctx.save(); ctx.shadowColor = 'rgba(255,230,140,0.9)'; ctx.shadowBlur = 18;
    ctx.fillStyle = ic; ctx.beginPath(); ctx.arc(CX, CY, RI * R, 0, TAU); ctx.fill(); ctx.restore();
    loopLines(th, true);
    ctx.lineWidth = 2;
    for (var f2 = 0; f2 < front.length; f2 += 3) {
      var q2 = front[f2];
      ctx.strokeStyle = flowColor(front[f2 + 2], 0.6 + 0.4 * front[f2 + 1]);
      ctx.beginPath(); ctx.moveTo(q2[0], q2[1]);
      for (var e3 = 2; e3 < q2.length; e3 += 2) ctx.lineTo(q2[e3], q2[e3 + 1]);
      ctx.stroke();
    }
    // eksen gövdenin içinden
    axisSeg(-1.0, 1.0, 'rgba(255,255,255,0.22)', [4, 5]);
    // okyanus kabuğu: camsı mavi, kenarda koyulaşır
    var sh = ctx.createRadialGradient(CX, CY, 0.55 * R, CX, CY, R);
    sh.addColorStop(0, 'rgba(40,110,210,0.10)'); sh.addColorStop(0.8, 'rgba(45,120,220,0.30)'); sh.addColorStop(1, 'rgba(90,170,255,0.55)');
    ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(CX, CY, R, 0, TAU); ctx.fill();
    // ön yüzdeki karalar
    for (var i3 = 0; i3 < land.length; i3 += 3) {
      proj(land[i3], land[i3 + 1], land[i3 + 2], th);
      if (P[2] >= 0) {
        ctx.fillStyle = 'rgba(150,215,150,' + (0.25 + 0.7 * P[2]).toFixed(3) + ')';
        ctx.fillRect(P[0] - 1.1, P[1] - 1.1, 2.2, 2.2);
      }
    }
    // ışık ve atmosfer
    var lg = ctx.createLinearGradient(CX - R, CY - R, CX + R, CY + R);
    lg.addColorStop(0, 'rgba(255,255,255,0.10)'); lg.addColorStop(0.55, 'rgba(0,0,0,0)'); lg.addColorStop(1, 'rgba(0,0,20,0.35)');
    ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(CX, CY, R, 0, TAU); ctx.fill();
    ctx.save(); ctx.shadowColor = 'rgba(120,190,255,0.9)'; ctx.shadowBlur = 16;
    ctx.strokeStyle = 'rgba(150,205,255,0.7)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(CX, CY, R + 0.5, 0, TAU); ctx.stroke(); ctx.restore();
    // ön: eksenin kuzey ucu, dönüş yönü, alan çizgileri
    axisSeg(1.0, 1.55, 'rgba(255,255,255,0.75)', [5, 5]);
    var ry = 1.32, rr2 = 0.2, a0 = -0.6, a1 = a0 + 1.6 * Math.PI;
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.5; ctx.beginPath();
    for (var q = 0; q <= 48; q++) {
      var a = a0 + (a1 - a0) * q / 48; proj(rr2 * Math.sin(a), ry, rr2 * Math.cos(a), 0);
      if (q === 0) ctx.moveTo(P[0], P[1]); else ctx.lineTo(P[0], P[1]);
    }
    ctx.stroke();
    var e1 = proj(rr2 * Math.sin(a1 - 0.25), ry, rr2 * Math.cos(a1 - 0.25), 0).slice(), e2 = proj(rr2 * Math.sin(a1), ry, rr2 * Math.cos(a1), 0);
    var ang = Math.atan2(e2[1] - e1[1], e2[0] - e1[0]);
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath();
    ctx.moveTo(e2[0] + 6 * Math.cos(ang), e2[1] + 6 * Math.sin(ang));
    ctx.lineTo(e2[0] + 6 * Math.cos(ang + 2.5), e2[1] + 6 * Math.sin(ang + 2.5));
    ctx.lineTo(e2[0] + 6 * Math.cos(ang - 2.5), e2[1] + 6 * Math.sin(ang - 2.5)); ctx.fill();
    var ad = th % TAU; proj(rr2 * Math.sin(ad), ry, rr2 * Math.cos(ad), 0);
    ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.beginPath(); ctx.arc(P[0], P[1], 2.4, 0, TAU); ctx.fill();
    fieldPass(th, t, true);
  }

  var t0 = null, scale = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (cv.offsetParent === null) return;                    // slayt görünmüyorsa çizme
    var w = Math.round(cv.getBoundingClientRect().width * (window.devicePixelRatio || 1));
    if (w > 0 && w !== cv.width) { cv.width = w; cv.height = Math.round(w * H0 / W0); }
    scale = cv.width / W0;
    if (t0 === null) t0 = now;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    draw((now - t0) / 1000);
  }
  requestAnimationFrame(frame);
})();
