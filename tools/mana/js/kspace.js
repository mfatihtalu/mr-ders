(function () {
  var cv = document.getElementById('mana-kspace'); if (!cv) return;
  var ctx = cv.getContext('2d');
  var W0 = 904, H0 = 496, TAU = 2 * Math.PI;
  var NR = 9, NC = 11, R = 0.02;                           // 9 satır (her biri bir TR), satırda 11 örnek; R: gradient rampası
  var DUR = [], START = [], PER = 0, HOLD = 2.8, FADE = 0.4;
  for (var n0 = 0; n0 < NR; n0++) { DUR.push(n0 < 2 ? 3.6 : 1.8); START.push(PER); PER += DUR[n0]; }
  var TFILL = PER; PER += HOLD;                            // ilk iki TR yavaş, sonra hızlı; sonunda dolu k-uzayı bekler
  // bir TR içindeki zamanlar (0–1): RF, Gy + Gx(−), Gx(+) okuma, ADC penceresi
  var RF1 = 0.10, P0 = 0.14, P1 = 0.30, X0 = 0.34, X1 = 0.86, A0 = 0.36, A1 = 0.84;
  var SC = NC / (A1 - A0);                                 // Gx alanı → hücre (kx)
  var PRE = -0.5 * (X1 - X0 - R) / (P1 - P0 - R);          // Gx(−): alanı okumanın yarısı, echo satır ortasında
  var TK = [];
  for (var k0 = 0; k0 < NC; k0++) TK.push(A0 + (k0 + 0.5) / NC * (A1 - A0));   // örnek anları = hücre merkezleri
  var STEP = [[0, 0.12], [0.12, 0.32], [0.32, 0.88], [0.88, 1]];
  var PILL = [['RF: protonları yatır', 'RF: tip the protons'], ['Gy + Gx(−): satıra git', 'Gy + Gx(−): go to the row'],   // [Türkçe, English]
              ['Gx(+) + ADC: hücreye yaz', 'Gx(+) + ADC: write the cells'], ['bekle, sonraki TR', 'wait, next TR']];

  function trapV(u, t0, t1) {                              // birim genlikli yamuk gradient
    if (u <= t0 || u >= t1) return 0;
    return Math.min(1, (u - t0) / R, (t1 - u) / R);
  }
  function trapA(u, t0, t1) {                              // yamuğun t0'dan u'ya kadar alanı
    if (u <= t0) return 0;
    var L = t1 - t0, x = Math.min(u, t1) - t0;
    if (x <= R) return x * x / (2 * R);
    if (x <= L - R) return R / 2 + (x - R);
    var y = L - x; return (L - R) - y * y / (2 * R);
  }
  function kxAt(u) { return SC * (PRE * trapA(u, P0, P1) + trapA(u, X0, X1)); }        // k = gradient alanı
  function kyAt(u, n) { return (n - 4) * trapA(u, P0, P1) / (P1 - P0 - R); }
  function sinc(x) { return Math.abs(x) < 1e-6 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x); }
  function mag(a, b) { return Math.abs(sinc(0.18 * a) * sinc(0.2 * b)); }                // o k'deki sinyal büyüklüğü

  var TX0 = 140, TX1 = 580, RFY = 82, GYY = 160, GXY = 255, SY = 362, ADY = 368;
  function tx(u) { return TX0 + (TX1 - TX0) * u; }
  var CS = 24, GX0 = 615, GY0 = 100;
  function kX(a) { return GX0 + (a + NC / 2) * CS; }
  function kY(b) { return GY0 + (NR / 2 - b) * CS; }
  function rr(x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function txt(s, x, y, font, c, align) { ctx.fillStyle = c; ctx.font = font; ctx.textAlign = align || 'left'; ctx.fillText(s, x, y); }
  function curve(f, u0, u1, base) {                        // f(u) → y; base verilirse alan kapatılır
    ctx.beginPath();
    if (base !== undefined) ctx.moveTo(tx(u0), base);
    for (var v = u0; v <= u1 + 1e-9; v += 0.002) {
      if (base === undefined && v === u0) ctx.moveTo(tx(v), f(v)); else ctx.lineTo(tx(v), f(v));
    }
    if (base !== undefined) { ctx.lineTo(tx(u1), base); ctx.closePath(); }
  }
  function upTo(u, fn) { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, tx(u), H0); ctx.clip(); fn(); ctx.restore(); }
  var F12 = '600 12px system-ui, sans-serif', F13 = '600 13px system-ui, sans-serif', F15 = '700 15px system-ui, sans-serif';

  function draw(tt) {
    var t = tt % PER, hold = t >= TFILL, n = NR, u = 1;
    if (!hold) { n = 0; while (n < NR - 1 && t >= START[n + 1]) n++; u = (t - START[n]) / DUR[n]; }
    var st = hold ? -1 : (u < 0.12 ? 0 : u < 0.32 ? 1 : u < 0.88 ? 2 : 3);
    var bg = ctx.createLinearGradient(0, 0, 0, H0);
    bg.addColorStop(0, '#071027'); bg.addColorStop(1, '#0c1d3d');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W0, H0);

    // adım bantları ve numaraları
    for (var b = 0; b < 4; b++) {
      var on = b === st, xa = tx(STEP[b][0]), xb = tx(STEP[b][1]);
      ctx.fillStyle = on ? 'rgba(255,211,138,0.09)' : 'rgba(255,255,255,0.025)';
      ctx.fillRect(xa + 1, 36, xb - xa - 2, 352);
      ctx.fillStyle = on ? 'rgba(255,211,138,1)' : 'rgba(255,255,255,0.16)';
      ctx.beginPath(); ctx.arc((xa + xb) / 2, 22, 10, 0, TAU); ctx.fill();
      txt(String(b + 1), (xa + xb) / 2, 27, '800 13px system-ui, sans-serif', on ? '#1a1206' : 'rgba(255,255,255,0.8)', 'center');
    }
    // satır adları ve taban çizgileri
    var lab = 'rgba(255,255,255,0.8)', dim = 'rgba(255,255,255,0.45)';
    txt('RF', 20, RFY + 5, F15, lab);
    txt('Gy', 20, GYY - 2, F15, lab); txt(manaL('faz · y', 'phase · y'), 20, GYY + 16, F12, dim);
    txt('Gx', 20, GXY - 2, F15, lab); txt(manaL('frekans · x', 'frequency · x'), 20, GXY + 16, F12, dim);
    txt(manaL('sinyal', 'signal'), 20, SY - 14, F15, lab); txt('ADC', 20, ADY + 11, F15, lab);
    ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1; ctx.beginPath();
    [RFY, GYY, GXY, SY].forEach(function (y) { ctx.moveTo(TX0, y); ctx.lineTo(TX1, y); });
    ctx.stroke();

    // RF darbesi
    var rf = function (v) {
      if (v >= RF1) return RFY;
      var w = (v - RF1 / 2) / (RF1 / 2), s = Math.abs(w) < 1e-6 ? 1 : Math.sin(3 * Math.PI * w) / (3 * Math.PI * w);
      return RFY - 40 * s * (0.54 + 0.46 * Math.cos(Math.PI * w));
    };
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.25)'; curve(rf, 0, RF1); ctx.stroke();
    if (!hold) upTo(u, function () { ctx.strokeStyle = 'rgba(255,255,255,0.95)'; curve(rf, 0, RF1); ctx.stroke(); });

    // Gy: her TR'de bir basamak (merdiven); bu TR'ninki vurgulu
    for (var m = 0; m < NR; m++) {
      var am = 36 * (m - 4) / 4;
      ctx.strokeStyle = 'rgba(140,190,255,0.16)'; ctx.lineWidth = 1;
      curve(function (v) { return GYY - am * trapV(v, P0, P1); }, P0 - 0.01, P1 + 0.01); ctx.stroke();
    }
    if (!hold) {
      var an = 36 * (n - 4) / 4, gy = function (v) { return GYY - an * trapV(v, P0, P1); };
      ctx.fillStyle = 'rgba(140,190,255,0.14)'; curve(gy, P0, P1, GYY); ctx.fill();
      upTo(u, function () {
        ctx.fillStyle = 'rgba(140,190,255,0.35)'; curve(gy, P0, P1, GYY); ctx.fill();
        ctx.strokeStyle = 'rgba(160,205,255,1)'; ctx.lineWidth = 2.4; curve(gy, P0 - 0.01, P1 + 0.01); ctx.stroke();
      });
    }

    // Gx: önce ters (−) sonra okuma (+); her TR'de aynı
    var gx = function (v) { return GXY - 26 * (PRE * trapV(v, P0, P1) + trapV(v, X0, X1)); };
    ctx.fillStyle = 'rgba(140,190,255,0.12)'; curve(gx, P0, X1, GXY); ctx.fill();
    ctx.strokeStyle = 'rgba(140,190,255,0.3)'; ctx.lineWidth = 1.4; curve(gx, 0.12, 0.88); ctx.stroke();
    if (!hold) upTo(u, function () {
      ctx.fillStyle = 'rgba(140,190,255,0.35)'; curve(gx, P0, X1, GXY); ctx.fill();
      ctx.strokeStyle = 'rgba(160,205,255,1)'; ctx.lineWidth = 2.4; curve(gx, 0.12, Math.min(u, 0.88)); ctx.stroke();
    });
    txt('−', tx((P0 + P1) / 2), GXY + 62, '800 16px system-ui, sans-serif', 'rgba(160,205,255,0.8)', 'center');
    txt('+', tx(0.6), GXY - 34, '800 16px system-ui, sans-serif', 'rgba(160,205,255,0.8)', 'center');

    // sinyal: o anki k'deki büyüklük (FID söner, satırın ortasında echo)
    var adcOn = !hold && u >= A0 && u <= A1;
    if (!hold && u > RF1) {
      var sg = function (v) { return SY - 48 * mag(kxAt(v), kyAt(v, n)); };
      ctx.fillStyle = 'rgba(120,235,160,0.16)'; curve(sg, RF1, u, SY); ctx.fill();
      ctx.strokeStyle = 'rgba(120,235,160,0.95)'; ctx.lineWidth = 2.2; curve(sg, RF1, u); ctx.stroke();
    }
    // ADC penceresi ve örnek anları
    rr(tx(A0), ADY, tx(A1) - tx(A0), 14, 5);
    ctx.fillStyle = adcOn ? 'rgba(255,211,138,0.35)' : 'rgba(255,255,255,0.07)'; ctx.fill();
    ctx.strokeStyle = adcOn ? 'rgba(255,211,138,0.9)' : 'rgba(255,255,255,0.2)'; ctx.lineWidth = 1; ctx.stroke();
    for (var k = 0; k < NC; k++) {
      var xs = tx(TK[k]), got = hold || u >= TK[k];
      ctx.fillStyle = got && !hold ? 'rgba(255,211,138,1)' : 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.arc(xs, ADY + 7, got && !hold ? 3.5 : 2.5, 0, TAU); ctx.fill();
      if (got && !hold) {
        var ys = SY - 48 * mag(k - 5, n - 4);
        ctx.strokeStyle = 'rgba(255,211,138,0.35)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(xs, ys); ctx.lineTo(xs, ADY); ctx.stroke();
        ctx.fillStyle = 'rgba(255,211,138,1)'; ctx.beginPath(); ctx.arc(xs, ys, 3.5, 0, TAU); ctx.fill();
      }
    }
    // imleç
    if (!hold) {
      ctx.strokeStyle = 'rgba(255,211,138,0.9)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(tx(u), 34); ctx.lineTo(tx(u), 388); ctx.stroke();
    }

    // k-uzayı
    txt(manaL('k-uzayı', 'k-space'), GX0 + NC * CS / 2, 80, F15, lab, 'center');
    txt('ky ↑', GX0, 92, F12, dim); txt('kx →', GX0 + NC * CS, GY0 + NR * CS + 18, F12, dim, 'right');
    for (var r = 0; r < NR; r++) for (var c = 0; c < NC; c++) {
      var x = GX0 + c * CS, y = GY0 + (NR - 1 - r) * CS;
      var w = hold || r < n || (r === n && u >= TK[c]);
      if (w) {
        var br = Math.pow(mag(c - 5, r - 4), 0.6);
        ctx.fillStyle = 'rgba(255,226,170,' + (0.1 + 0.9 * br).toFixed(3) + ')';
      } else ctx.fillStyle = 'rgba(255,255,255,0.03)';
      ctx.fillRect(x + 1, y + 1, CS - 2, CS - 2);
      if (!hold && r === n && w) {
        var age = (u - TK[c]) * DUR[n];
        if (age < 0.35) {                                    // yeni yazılan hücre: parlar, örnekten çizgi gelir
          var al = 1 - age / 0.35;
          ctx.strokeStyle = 'rgba(255,211,138,' + al.toFixed(3) + ')'; ctx.lineWidth = 2.5; ctx.strokeRect(x + 1, y + 1, CS - 2, CS - 2);
          ctx.strokeStyle = 'rgba(255,211,138,' + (0.6 * al).toFixed(3) + ')'; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(tx(TK[c]), SY - 48 * mag(c - 5, n - 4)); ctx.lineTo(x + CS / 2, y + CS / 2); ctx.stroke();
        }
      }
    }
    ctx.setLineDash([3, 4]); ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1; ctx.beginPath();
    ctx.moveTo(kX(0), GY0); ctx.lineTo(kX(0), GY0 + NR * CS); ctx.moveTo(GX0, kY(0)); ctx.lineTo(GX0 + NC * CS, kY(0));
    ctx.stroke(); ctx.setLineDash([]);
    if (!hold) {
      ctx.strokeStyle = 'rgba(255,211,138,0.8)'; ctx.lineWidth = 1.6; ctx.strokeRect(GX0, kY(n - 4) - CS / 2, NC * CS, CS);
      ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(255,211,138,0.6)'; ctx.lineWidth = 1.4; ctx.beginPath();
      for (var v = 0; v <= u + 1e-9; v += 0.004) {
        var px = kX(kxAt(v)), py = kY(kyAt(v, n));
        if (v === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke(); ctx.setLineDash([]);
      var dx = kX(kxAt(u)), dy = kY(kyAt(u, n));
      ctx.save(); ctx.shadowColor = 'rgba(255,210,120,0.95)'; ctx.shadowBlur = 12;
      ctx.fillStyle = 'rgba(255,211,138,1)'; ctx.beginPath(); ctx.arc(dx, dy, 6, 0, TAU); ctx.fill(); ctx.restore();
    }
    txt(hold ? manaL('k-uzayı doldu: 9 / 9 satır', 'k-space full: 9 / 9 rows')
             : 'TR ' + (n + 1) + ' / 9 · ' + manaL('satır ' + (n + 1) + ' yazılıyor', 'writing row ' + (n + 1)),
        GX0 + NC * CS / 2, GY0 + NR * CS + 44, F13, hold ? 'rgba(255,211,138,1)' : lab, 'center');

    // adımlar (alttaki değişen açıklama satırı kullanıcı isteğiyle kaldırıldı)
    var PW = 207;
    for (var p = 0; p < 4; p++) {
      var pon = p === st, px0 = 20 + p * (PW + 12);
      rr(px0, 424, PW, 28, 14);
      ctx.fillStyle = pon ? 'rgba(255,211,138,0.16)' : 'rgba(255,255,255,0.04)'; ctx.fill();
      ctx.strokeStyle = pon ? 'rgba(255,211,138,0.9)' : 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1.2; ctx.stroke();
      txt((p + 1) + '  ' + manaL(PILL[p]), px0 + 14, 443, F13, pon ? 'rgba(255,211,138,1)' : 'rgba(255,255,255,0.6)');
    }

    // döngü başı ve sonu yumuşak geçiş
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
