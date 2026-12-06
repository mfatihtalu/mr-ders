(function () {
  var cv = document.getElementById('mana-bloch'); if (!cv) return;
  var ctx = cv.getContext('2d');
  var W0 = 904, H0 = 496, TAU = 2 * Math.PI;
  var PER = 11.5, TEND = 10, OM = TAU / 1.25, T2 = 2.0, T1 = 3.6;   // gösterim: T₂ < T₁, bir dönüş 1.25 s
  var EQF = '"Cambria Math","STIX Two Math",Cambria,"Times New Roman",serif';
  var CW = 'rgba(160,215,255,1)', CG = 'rgba(120,235,160,1)', CO = 'rgba(255,180,110,1)', CM = 'rgba(255,211,138,1)';
  function arrowHead(x0, y0, x1, y1, s, col) {
    var a = Math.atan2(y1 - y0, x1 - x0);
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x1, y1);
    ctx.lineTo(x1 - s * Math.cos(a - 0.45), y1 - s * Math.sin(a - 0.45));
    ctx.lineTo(x1 - s * Math.cos(a + 0.45), y1 - s * Math.sin(a + 0.45)); ctx.fill();
  }
  function vec(x0, y0, x1, y1, col, w, head) {
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    if (Math.hypot(x1 - x0, y1 - y0) > head) arrowHead(x0, y0, x1, y1, head, col);
  }
  function label(x, y, base, s, col, big, small, bold) {      // base + alt indis
    ctx.fillStyle = col; ctx.textAlign = 'left';
    ctx.font = (bold ? 'bold ' : '') + 'italic ' + big + 'px ' + EQF; ctx.fillText(base, x, y);
    var w = ctx.measureText(base).width;
    if (s) { ctx.font = 'italic ' + small + 'px ' + EQF; ctx.fillText(s, x + w + 1, y + small * 0.45); }
  }
  // Bloch denklemi: parçalar [metin, alt indis mi, kalın mı, renk, terim no]
  var EQ = [['d', 0, 0, CW, 0], ['M', 0, 1, CW, 0], ['/dt = ', 0, 0, CW, 0],
            ['γ ', 0, 0, CW, 1], ['M', 0, 1, CW, 1], [' × ', 0, 0, CW, 1], ['B', 0, 1, CW, 1],
            ['  −  ', 0, 0, 'rgba(255,255,255,0.8)', 0],
            ['M', 0, 1, CG, 2], ['xy', 1, 0, CG, 2], [' / T', 0, 0, CG, 2], ['2', 1, 0, CG, 2],
            ['  −  ', 0, 0, 'rgba(255,255,255,0.8)', 0],
            ['(M', 0, 0, CO, 3], ['z', 1, 0, CO, 3], [' − M', 0, 0, CO, 3], ['0', 1, 0, CO, 3], [') ẑ / T', 0, 0, CO, 3], ['1', 1, 0, CO, 3]];
  function eqFont(p) { return (p[2] ? 'bold ' : '') + 'italic ' + (p[1] ? 15 : 26) + 'px ' + EQF; }
  function drawEq(cx, y) {
    var tot = 0, ws = [];
    EQ.forEach(function (p) { ctx.font = eqFont(p); var w = ctx.measureText(p[0]).width; ws.push(w); tot += w; });
    var x = cx - tot / 2, span = { 1: [1e9, -1e9], 2: [1e9, -1e9], 3: [1e9, -1e9] };
    ctx.textAlign = 'left';
    EQ.forEach(function (p, i) {
      ctx.font = eqFont(p); ctx.fillStyle = p[3]; ctx.fillText(p[0], x, y + (p[1] ? 7 : 0));
      if (p[4]) { span[p[4]][0] = Math.min(span[p[4]][0], x); span[p[4]][1] = Math.max(span[p[4]][1], x + ws[i]); }
      x += ws[i];
    });
    ctx.textAlign = 'center'; ctx.font = '700 13px system-ui, sans-serif';
    [[1, manaL('döndürür', 'rotates'), CW], [2, manaL('söndürür', 'decays'), CG], [3, manaL('toparlar', 'recovers'), CO]].forEach(function (q) {
      var s = span[q[0]], mx = (s[0] + s[1]) / 2;
      ctx.strokeStyle = q[2]; ctx.globalAlpha = 0.5; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(s[0], y + 14); ctx.lineTo(s[1], y + 14); ctx.stroke(); ctx.globalAlpha = 1;
      ctx.fillStyle = q[2]; ctx.fillText(q[1], mx, y + 32);
    });
  }

  // 3B görünüm: z dikey (B₀), x sağa, y derinlik (0.32 basık)
  var OX = 235, OY = 352, LL = 150;
  function P(mx, my, mz) { return [OX + LL * mx, OY - LL * mz + 0.32 * LL * my]; }
  function state(t) {                                     // 90° darbeden t s sonra
    var mxy = Math.exp(-t / T2), mz = 1 - Math.exp(-t / T1), ph = OM * t;
    return { mx: mxy * Math.cos(ph), my: mxy * Math.sin(ph), mz: mz, mxy: mxy };
  }
  // grafikler
  var GX0 = 520, GX1 = 880, G1Y = 205, G1A = 62, G2Y0 = 452, G2Y1 = 330;
  function gx(t) { return GX0 + (GX1 - GX0) * t / TEND; }

  function draw(tt) {
    var t = Math.min(tt % PER, TEND);
    var g = ctx.createLinearGradient(0, 0, 0, H0);
    g.addColorStop(0, '#071027'); g.addColorStop(1, '#0c1d3d');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W0, H0);
    drawEq(W0 / 2, 52);
    // eksenler ve yatay düzlem
    ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(OX, OY, LL, 0.32 * LL, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.moveTo(OX - LL - 10, OY); ctx.lineTo(OX + LL + 10, OY); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(OX - 0.32 * LL * 0.9, OY - 0.32 * LL * 0.9 * 0.2); ctx.lineTo(OX + 0.32 * LL * 0.9, OY + 0.32 * LL * 0.9 * 0.2); ctx.stroke();
    ctx.setLineDash([5, 5]); ctx.strokeStyle = 'rgba(125,200,255,0.55)';
    ctx.beginPath(); ctx.moveTo(OX, OY + 40); ctx.lineTo(OX, OY - LL - 34); ctx.stroke(); ctx.setLineDash([]);
    arrowHead(OX, OY - LL - 14, OX, OY - LL - 42, 9, 'rgba(125,200,255,0.8)');
    label(OX + 10, OY - LL - 26, 'B', '0', 'rgba(160,215,255,0.9)', 18, 12);
    // ucun izi: sarmal
    ctx.strokeStyle = 'rgba(255,211,138,0.45)'; ctx.lineWidth = 1.5; ctx.beginPath();
    for (var s = 0, first = true; s <= t; s += 0.02) {
      var q = state(s), pq = P(q.mx, q.my, q.mz);
      if (first) { ctx.moveTo(pq[0], pq[1]); first = false; } else ctx.lineTo(pq[0], pq[1]);
    }
    ctx.stroke();
    var st = state(t), pt = P(st.mx, st.my, st.mz), pxy = P(st.mx, st.my, 0), pz = P(0, 0, st.mz);
    // M_xy: yatay düzlemdeki pay (yeşil); M_z: dikey pay (turuncu)
    ctx.setLineDash([3, 4]); ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(pt[0], pt[1]); ctx.lineTo(pxy[0], pxy[1]); ctx.moveTo(pt[0], pt[1]); ctx.lineTo(pz[0], pz[1]); ctx.stroke();
    ctx.setLineDash([]);
    vec(OX, OY, pxy[0], pxy[1], CG, 4, 12);
    vec(OX, OY, pz[0], pz[1], CO, 4, 12);
    ctx.save(); ctx.shadowColor = 'rgba(255,210,120,0.9)'; ctx.shadowBlur = 12;
    vec(OX, OY, pt[0], pt[1], CM, 5.5, 16); ctx.restore();
    var gp = ctx.createRadialGradient(OX - 3, OY - 3, 1, OX, OY, 8);
    gp.addColorStop(0, '#ffd9b0'); gp.addColorStop(1, '#e76f51');
    ctx.fillStyle = gp; ctx.beginPath(); ctx.arc(OX, OY, 8, 0, TAU); ctx.fill();
    label(pt[0] + 10, pt[1] - 8, 'M', '', CM, 24, 0, true);
    label(pxy[0] + (st.mx >= 0 ? 8 : -46), pxy[1] + 26, 'M', 'xy', CG, 20, 13, true);
    label(st.mx < 0 ? OX + 12 : OX - 46, pz[1] + 6, 'M', 'z', CO, 20, 13, false);   // M'nin olmadığı tarafta
    // grafik 1: M_xy salınımı ve zarfı (söner)
    ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(GX0, G1Y); ctx.lineTo(GX1, G1Y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(GX0, G1Y - G1A - 12); ctx.lineTo(GX0, G1Y + G1A + 12); ctx.stroke();
    ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(120,235,160,0.45)';
    [1, -1].forEach(function (sg) {
      ctx.beginPath();
      for (var s2 = 0; s2 <= TEND; s2 += 0.05) { var yv = G1Y - sg * G1A * Math.exp(-s2 / T2); if (s2 === 0) ctx.moveTo(gx(s2), yv); else ctx.lineTo(gx(s2), yv); }
      ctx.stroke();
    });
    ctx.setLineDash([]);
    ctx.strokeStyle = CG; ctx.lineWidth = 2.2; ctx.beginPath();
    for (var s3 = 0; s3 <= t; s3 += 0.01) { var q3 = state(s3), y3 = G1Y - G1A * q3.mx; if (s3 === 0) ctx.moveTo(gx(s3), y3); else ctx.lineTo(gx(s3), y3); }
    ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(gx(t), G1Y - G1A * st.mx, 4, 0, TAU); ctx.fill();
    label(GX0 + 6, G1Y - G1A - 18, 'M', 'xy', CG, 20, 13, true);
    // grafik 2: M_z toparlanması
    ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(GX0, G2Y0); ctx.lineTo(GX1, G2Y0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(GX0, G2Y0); ctx.lineTo(GX0, G2Y1 - 14); ctx.stroke();
    ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(255,180,110,0.45)';
    ctx.beginPath(); ctx.moveTo(GX0, G2Y1); ctx.lineTo(GX1, G2Y1); ctx.stroke(); ctx.setLineDash([]);
    label(GX1 - 30, G2Y1 - 8, 'M', '0', 'rgba(255,180,110,0.8)', 16, 11);
    ctx.strokeStyle = CO; ctx.lineWidth = 2.4; ctx.beginPath();
    for (var s4 = 0; s4 <= t; s4 += 0.02) { var y4 = G2Y0 - (G2Y0 - G2Y1) * state(s4).mz; if (s4 === 0) ctx.moveTo(gx(s4), y4); else ctx.lineTo(gx(s4), y4); }
    ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(gx(t), G2Y0 - (G2Y0 - G2Y1) * st.mz, 4, 0, TAU); ctx.fill();
    label(GX0 + 6, G2Y1 - 22, 'M', 'z', CO, 20, 13, false);
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.textAlign = 'right'; ctx.font = 'italic 15px ' + EQF;
    ctx.fillText('t', GX1, G2Y0 + 20); ctx.fillText('t', GX1, G1Y + 20);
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
