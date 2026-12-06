/* mrsim sinyal zinciri simülasyonları: sampling, spinecho, gradient, encoding, fft1d, kspace
 * Bağımlılık: yalnızca mrsim.js çekirdeği + Plotly (window.Plotly).
 * İşaret konvansiyonu (ARCHITECTURE §7.6): ω = −γB ẑ → faz φ = −γ∫B dt ;
 * k‑space kernel S(k) = Σ ρ(r) e^{−i2πk·r} ; geri dönüş IFFT (e^{+i2πk·r}). Tüm FFT'ler M.fft/M.fft2c ile.
 */
(function (mrsim) {
  'use strict';
  const { ui: UI, math: M, C, colors: K } = mrsim;
  const P = () => window.Plotly;
  /** kopya üzerinde FFT (girdi bozulmaz) */
  const fftc = (re, im, sign = -1) => M.fft(re.slice(), im.slice(), sign);
  /** N örnek, fₛ → fftshift'li frekans ekseni (k−N/2)·fₛ/N */
  const faxis = (N, fs) => M.range(N).map(k => (k - N / 2) * fs / N);
  /** Plotly dikey çizgi şekli (kâğıt koordinatında tam yükseklik) */
  const vline = (x, color = '#888', dash = 'dash') => ({ type: 'line', x0: x, x1: x, y0: 0, y1: 1, yref: 'paper', line: { color, dash, width: 1 } });
  const note = (x, text, color = '#666', xanchor = 'center') => ({ x, y: 0.98, yref: 'paper', text, showarrow: false, yanchor: 'top', xanchor, font: { color, size: 11 } });
  const argmax = (a) => { let k = 0; for (let i = 1; i < a.length; i++) if (a[i] > a[k]) k = i; return k; };
  const legendBottom = { orientation: 'h', y: -0.42, yanchor: 'top' };

  /* =====================================================================
   * sampling — analog sinüs + ADC örnekleme, Nyquist, aliasing
   * data-params: f (Hz, 7) · fs (Hz, 20) · Nexp (N = 2^Nexp, 5 → 32) · complex (true)
   * ===================================================================== */
  mrsim.register('sampling', (root, p) => {
    const { ctrl, view, info } = UI.panel(root);
    const f = UI.slider(ctrl, { label: 'Analog sinyal frekansı f', min: 0, max: 60, step: 0.5, value: p.f ?? 7, unit: 'Hz', fmt: v => v.toFixed(1) }, () => draw());
    const fs = UI.slider(ctrl, { label: 'Örnekleme frekansı fₛ = 1/dwell', min: 4, max: 60, step: 0.5, value: p.fs ?? 20, unit: 'Hz', fmt: v => v.toFixed(1) }, () => draw());
    const Ne = UI.slider(ctrl, { label: 'Örnek sayısı N', min: 3, max: 8, step: 1, value: p.Nexp ?? 5, fmt: v => String(2 ** v) }, () => draw());
    const cplx = UI.toggle(ctrl, 'Kompleks (I/Q, quadrature) örnekleme', p.complex ?? true, () => draw());
    const pl1 = UI.plotDiv(view, 280); const pl2 = UI.plotDiv(view, 280); const rd = UI.readout(info, '');
    const draw = () => {
      const F = f.get(), FS = fs.get(), N = 2 ** Ne.get(), dw = 1 / FS, T = N * dw;
      const tn = M.range(N).map(n => n * dw);
      const I = tn.map(t => Math.cos(2 * Math.PI * F * t)), Q = tn.map(t => cplx.get() ? Math.sin(2 * Math.PI * F * t) : 0);
      const m = Math.round(F / FS), d = F - m * FS;           // katlanmış (alias) frekans, işaretli: d ∈ [−fₛ/2, fₛ/2]
      const tt = M.linspace(0, T, 1200);
      const tr = [{ x: tt, y: tt.map(t => Math.cos(2 * Math.PI * F * t)), name: `analog cos(2πft), f = ${F} Hz`, line: { color: K.Mz, width: 1.5 } },
        { x: tn, y: I, mode: 'markers', name: 'ADC örnekleri (I kanalı)', marker: { color: K.Mx, size: 8 } }];
      if (m !== 0) tr.push({ x: tt, y: tt.map(t => Math.cos(2 * Math.PI * d * t)), name: `alias: cos(2π·${d.toFixed(1)}·t) — aynı örneklerden geçer`, line: { color: K.B1, width: 2.5, dash: 'dash' } });
      UI.plot(pl1, tr, { xaxis: { title: 't (s)' }, yaxis: { range: [-1.15, 1.15] }, legend: legendBottom, margin: { l: 45, r: 10, t: 20, b: 85 } });
      const [R, Im] = fftc(I, Q); const mag = M.fftshift(R.map((r, i) => Math.hypot(r, Im[i]) / N)); const fx = faxis(N, FS);
      const kpk = argmax(mag);
      UI.plot(pl2, [{ x: fx, y: mag, name: '|FFT{örnekler}| / N', type: 'bar', marker: { color: K.M } }],
        { xaxis: { title: `f (Hz) — Nyquist bandı [−fₛ/2, fₛ/2) = [${-FS / 2}, ${FS / 2})` }, yaxis: { title: '|S(f)|', range: [0, 1.12] }, margin: { l: 45, r: 10, t: 30, b: 45 },
          shapes: [vline(d, K.B1, 'dot'), vline(-FS / 2, '#999', 'dash'), vline(FS / 2, '#999', 'dash')],
          annotations: [note(d, `f_a = ${d.toFixed(1)} Hz`, K.B1)] });
      const ok = Math.abs(F) < FS / 2;
      rd.set(`dwell = 1/fₛ = ${(dw * 1e3).toFixed(2)} ms   okuma süresi T = N·dwell = ${N}·${(dw * 1e3).toFixed(2)} ms = ${(T * 1e3).toFixed(1)} ms   bant genişliği BW = fₛ = ${FS} Hz   frekans çözünürlüğü Δf = 1/T = fₛ/N = ${(FS / N).toFixed(3)} Hz
Nyquist koşulu |f| < fₛ/2 = ${FS / 2} Hz → ${ok ? 'sağlanıyor (alias yok)' : '⚠ İHLAL → aliasing'}.   Alias formülü: f_a = f − fₛ·round(f/fₛ) = ${F} − ${FS}·${m} = ${d.toFixed(2)} Hz
FFT tepe: ${fx[kpk].toFixed(2)} Hz  (en yakın bin; |hata| ≤ Δf/2 = ${(FS / N / 2).toFixed(3)} Hz) ✔   ${cplx.get() ? 'Kompleks örnekleme: f_a işaretiyle ayırt edilir (tek tepe).' : 'Gerçel örnekleme: spektrum simetrik, ±|f_a| tepeleri (her biri ½).'}`);
    };
    draw(); return { draw };
  });

  /* =====================================================================
   * spinecho — faz yelpazesi, 180° darbe (TE/2), echo (TE)
   * data-params: TE (ms, 60) · T2 (ms, 80) · T2p (ms, 25) · N (48) · speed (1)
   * ===================================================================== */
  mrsim.register('spinecho', (root, p) => {
    const { ctrl, view, info } = UI.panel(root);
    const TE = UI.slider(ctrl, { label: 'Echo zamanı TE', min: 10, max: 200, step: 2, value: p.TE ?? 60, unit: 'ms' }, () => reset());
    const T2 = UI.slider(ctrl, { label: 'T₂ (gerçek, geri dönüşsüz)', min: 10, max: 2000, step: 5, value: p.T2 ?? 80, unit: 'ms' }, () => reset());
    const T2p = UI.slider(ctrl, { label: 'T₂′ (inhomojenlik, geri dönüşlü)', min: 5, max: 200, step: 1, value: p.T2p ?? 25, unit: 'ms' }, () => reset());
    const N = UI.slider(ctrl, { label: 'Spin sayısı N', min: 5, max: 300, step: 1, value: p.N ?? 48 }, () => reset());
    const speed = UI.slider(ctrl, { label: 'Animasyon hızı', min: 0.2, max: 3, step: 0.1, value: p.speed ?? 1, fmt: v => v.toFixed(1) + '×' });
    const run = UI.toggle(ctrl, 'Animasyon', true); UI.button(ctrl, 'Baştan ▶', () => { t = 0; });
    const cv = UI.canvas(view, 300, 300); const pl = UI.plotDiv(view, 300); const rd = UI.readout(info, '');
    let t = 0, dws = [], tg = [], sim = [], tmax = 100, base = '', frame = 0;
    // Spin i fazı (dönen çerçeve, ω = −γB): t<TE/2 → −Δωᵢ t ; 180° sonrası faz → −faz ⇒ −Δωᵢ(t − TE)
    const phaseAt = (i, tt) => -dws[i] * (tt < TE.get() / 2 ? tt : tt - TE.get());
    const netAt = (tt) => { let sx = 0, sy = 0; for (let i = 0; i < dws.length; i++) { const ph = phaseAt(i, tt); sx += Math.cos(ph); sy += Math.sin(ph); } const a = Math.exp(-tt / T2.get()) / dws.length; return [sx * a, sy * a]; };
    const reset = () => {
      t = 0; const n = N.get(), g = 1 / T2p.get(), te = TE.get();
      // Lorentzian kuantilleri (yarı genişlik 1/T₂′): topluluk ortalaması e^{−t/T₂′} verir; kuyruklar kırpıldı
      dws = M.range(n).map(i => M.clamp(g * Math.tan(Math.PI * ((i + 0.5) / n - 0.5)), -15 * g, 15 * g));
      tmax = 1.6 * te; tg = M.linspace(0, tmax, 401); sim = tg.map(tt => { const [x, y] = netAt(tt); return Math.hypot(x, y); });
      const T2s = 1 / (1 / T2.get() + 1 / T2p.get());
      const ana = tg.map(tt => Math.exp(-tt / T2.get()) * Math.exp(-Math.abs(tt - (tt < te / 2 ? 0 : te)) / T2p.get()));
      const iTE = argmax(tg.map(tt => -Math.abs(tt - te))); const echoSim = sim[iTE], echoAna = Math.exp(-te / T2.get());
      UI.plot(pl, [{ x: tg, y: sim, name: `|M_xy(t)| (N=${n} spin toplamı)`, line: { color: K.M, width: 3 } },
        { x: tg, y: tg.map(tt => Math.exp(-tt / T2.get())), name: 'e^{−t/T₂}', line: { color: K.Mz, dash: 'dot' } },
        { x: tg, y: tg.map(tt => Math.exp(-tt / T2s)), name: 'e^{−t/T₂*} (FID zarfı)', line: { color: K.Mx, dash: 'dot' } },
        { x: tg, y: ana, name: 'analitik e^{−t/T₂}·e^{−|t−t_ref|/T₂′}', line: { color: '#888', dash: 'dash', width: 1 } },
        { x: [te], y: [echoAna], mode: 'markers+text', text: ['e^{−TE/T₂}'], textposition: 'top right', marker: { color: K.My, size: 10 }, showlegend: false }],
        { xaxis: { title: 't (ms)' }, yaxis: { range: [0, 1.08], title: '|M_xy| / M₀' }, legend: legendBottom, margin: { l: 45, r: 10, t: 20, b: 85 },
          shapes: [vline(0, '#555', 'solid'), vline(te / 2, K.B1, 'dash'), vline(te, K.My, 'dash')],
          annotations: [note(0, '90°', '#555', 'left'), note(te / 2, '180°', K.B1), note(te, 'echo', K.My)] });
      base = `1/T₂* = 1/T₂ + 1/T₂′ = 1/${T2.get()} + 1/${T2p.get()} → T₂* = ${T2s.toFixed(1)} ms.   φᵢ(t) = −Δωᵢ·t  (t < TE/2);  180° darbe: φᵢ → −φᵢ  ⇒  φᵢ(t) = −Δωᵢ·(t − TE) → t = TE'de tüm fazlar 0: ECHO.
Echo tepesi: simülasyon ${echoSim.toFixed(4)}  vs  analitik e^{−TE/T₂} = ${echoAna.toFixed(4)} ✔  (T₂′ kaybı geri gelir, T₂ kaybı gelmez; FID zarfı T₂* ile düşer)`;
    };
    reset();
    const draw = () => {
      const c = cv.getContext('2d'), cx = 150, cy = 150, R = 118; c.clearRect(0, 0, 300, 300);
      c.strokeStyle = '#ccc'; c.beginPath(); c.arc(cx, cy, R, 0, 2 * Math.PI); c.stroke();
      c.strokeStyle = 'rgba(31,119,180,.45)'; c.lineWidth = 1;
      for (let i = 0; i < dws.length; i++) { const ph = phaseAt(i, t); c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + R * Math.cos(ph), cy - R * Math.sin(ph)); c.stroke(); }
      const [mx, my] = netAt(t); const mag = Math.hypot(mx, my);
      c.strokeStyle = K.M; c.lineWidth = 4; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + R * mx, cy - R * my); c.stroke(); c.lineWidth = 1;
      c.fillStyle = '#666'; c.font = '12px sans-serif'; c.fillText('x′', cx + R + 4, cy + 4); c.fillText('y′', cx - 4, cy - R - 6);
      const te = TE.get(); const stage = t < te / 2 ? 'yelpaze açılıyor (dephasing)' : Math.abs(t - te) < 0.03 * te ? '★ ECHO — fazlar toplandı' : t < te ? '180° sonrası: yelpaze kapanıyor (rephasing)' : 'echo sonrası tekrar dephasing';
      c.fillStyle = K.M; c.font = 'bold 12px sans-serif'; c.fillText(`t = ${t.toFixed(1)} ms   |M_xy|/M₀ = ${mag.toFixed(3)}`, 8, 16); c.fillStyle = t >= te / 2 ? K.B1 : '#666'; c.font = '11px sans-serif'; c.fillText(stage, 8, 292);
      if (P() && pl.layout && frame % 2 === 0) P().relayout(pl, { 'shapes[0].x0': t, 'shapes[0].x1': t });
      if (frame % 6 === 0) rd.set(base + `\nt = ${t.toFixed(1)} ms   |M_xy| = ${mag.toFixed(4)}   e^{−t/T₂} = ${Math.exp(-t / T2.get()).toFixed(4)}`);
    };
    const anim = mrsim.animate((dt) => { frame++; if (run.get()) { t += dt * speed.get() * tmax / 8; if (t > tmax) t = 0; } draw(); });
    return { anim, reset };
  });

  /* =====================================================================
   * gradient — B(x) = B₀ + G·x, yerel frekans f(x), süre τ sonra faz φ(x)
   * data-params: G (mT/m, 10) · tau (ms, 0.5) · FOV (mm, 200) · B0 (T, 1.5) · Nx (ok sayısı, 21)
   * ===================================================================== */
  mrsim.register('gradient', (root, p) => {
    const { ctrl, view, info } = UI.panel(root);
    const G = UI.slider(ctrl, { label: 'Gradient G', min: -40, max: 40, step: 0.5, value: p.G ?? 10, unit: 'mT/m', fmt: v => v.toFixed(1) }, () => draw());
    const tau = UI.slider(ctrl, { label: 'Süre τ', min: 0, max: 5, step: 0.02, value: p.tau ?? 0.5, unit: 'ms', fmt: v => v.toFixed(2) }, () => draw());
    const FOV = UI.slider(ctrl, { label: 'FOV', min: 20, max: 400, step: 10, value: p.FOV ?? 200, unit: 'mm' }, () => draw());
    const B0 = UI.slider(ctrl, { label: 'B₀', min: 0.5, max: 7, step: 0.5, value: p.B0 ?? 1.5, unit: 'T', fmt: v => v.toFixed(1) }, () => draw());
    const Nx = M.clamp(p.Nx ?? 21, 3, 41);
    const cv = UI.canvas(view, 600, 210); const pl1 = UI.plotDiv(view, 230); const pl2 = UI.plotDiv(view, 230); const rd = UI.readout(info, '');
    const phi = (xmm) => -C.gamma * G.get() * 1e-3 * xmm * 1e-3 * tau.get() * 1e-3;   // rad  (φ = −γ G x τ)
    const dfx = (xmm) => C.gammabar * G.get() * 1e-3 * xmm * 1e-3;                     // Hz   (Δf = γ̄ G x)
    const draw = () => {
      const c = cv.getContext('2d'), W = cv.width, L = FOV.get(); c.clearRect(0, 0, W, 210);
      const xs = M.linspace(-L / 2, L / 2, Nx), px = (x) => 40 + (x + L / 2) / L * (W - 80);
      // Üst: B(x) = B₀ + Gx (abartılı ölçekli oklar)
      c.fillStyle = '#666'; c.font = '11px sans-serif'; c.fillText('B(x) = B₀ + G·x  (eğim abartılı)', 8, 12);
      c.strokeStyle = '#999'; c.beginPath(); c.moveTo(40, 75); c.lineTo(W - 40, 75); c.stroke();
      xs.forEach(x => { const rel = (G.get() * x) / (40 * 200); const h = 34 + 26 * rel, X = px(x);
        c.strokeStyle = K.B0; c.lineWidth = 1.5; c.beginPath(); c.moveTo(X, 75); c.lineTo(X, 75 - h); c.stroke();
        c.fillStyle = K.B0; c.beginPath(); c.moveTo(X, 75 - h - 4); c.lineTo(X - 3, 75 - h + 3); c.lineTo(X + 3, 75 - h + 3); c.closePath(); c.fill(); });
      // Orta: faz yelpazesi (her konumda M_xy fazörü)
      const cy = 140, r = Math.min(22, (W - 80) / Nx / 2 - 1);
      xs.forEach(x => { const ph = phi(x), X = px(x); const hue = (((ph % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI) * 360;
        c.strokeStyle = '#ddd'; c.lineWidth = 1; c.beginPath(); c.arc(X, cy, r, 0, 2 * Math.PI); c.stroke();
        c.strokeStyle = `hsl(${hue.toFixed(0)},70%,45%)`; c.lineWidth = 2.5; c.beginPath(); c.moveTo(X, cy); c.lineTo(X + r * Math.cos(ph), cy - r * Math.sin(ph)); c.stroke(); });
      c.fillStyle = '#666'; c.font = '11px sans-serif'; c.fillText('φ(x) = −γ·G·x·τ  (renk = faz)', 8, 100);
      c.textAlign = 'center'; [-L / 2, 0, L / 2].forEach(x => c.fillText(`${x} mm`, px(x), 200)); c.textAlign = 'left';
      c.fillText('x →', W - 30, 200);
      // Grafikler
      const xg = M.linspace(-L / 2, L / 2, 200);
      UI.plot(pl1, [{ x: xg, y: xg.map(x => dfx(x) / 1e3), name: 'Δf(x) = f(x) − f₀ = γ̄·G·x', line: { color: K.Mz, width: 2.5 } }, { x: xs, y: xs.map(x => dfx(x) / 1e3), mode: 'markers', marker: { color: K.Mz, size: 6 }, showlegend: false }],
        { xaxis: { title: 'x (mm)' }, yaxis: { title: 'Δf (kHz)' }, margin: { l: 55, r: 10, t: 30, b: 40 } });
      UI.plot(pl2, [{ x: xg, y: xg.map(phi), name: 'φ(x) = −γ·G·x·τ', line: { color: K.M, width: 2.5 } }, { x: xs, y: xs.map(phi), mode: 'markers', marker: { color: K.M, size: 6 }, showlegend: false }],
        { xaxis: { title: 'x (mm)' }, yaxis: { title: 'φ (rad)' }, margin: { l: 55, r: 10, t: 30, b: 40 } });
      const f0 = C.gammabar * B0.get(), dfe = dfx(L / 2), phe = phi(L / 2), k = C.gammabar * G.get() * 1e-3 * tau.get() * 1e-3;   // k: 1/m
      const turns = (phi(L / 2) - phi(-L / 2)) / (2 * Math.PI);
      rd.set(`B(x) = B₀ + G·x  →  f(x) = γ̄·B(x) = f₀ + γ̄·G·x ,   f₀ = γ̄B₀ = ${(f0 / 1e6).toFixed(3)} MHz   (γ̄ = 42.5775 MHz/T)
Kenarlarda x = ±FOV/2 = ±${L / 2} mm:  Δf = ±γ̄·G·FOV/2 = ±${(Math.abs(dfe) / 1e3).toFixed(3)} kHz  →  FOV boyunca frekans aralığı γ̄·G·FOV = ${(2 * Math.abs(dfe) / 1e3).toFixed(3)} kHz  (${(2 * Math.abs(dfe) / f0 * 1e6).toFixed(1)} ppm)
Faz: φ(x,τ) = −γ·G·x·τ  (ω = −γB konvansiyonu; büyüklük γGxτ)  →  kenarda φ(FOV/2) = ${phe.toFixed(2)} rad = ${(phe / (2 * Math.PI)).toFixed(3)} tur ;  dφ/dx = −γGτ = −2πk
k = γ̄·G·τ = ${(k * 1e-3).toExponential(3)} mm⁻¹  →  uzamsal periyot 1/k = ${Math.abs(k) > 1e-9 ? (1e3 / Math.abs(k)).toFixed(2) + ' mm' : '∞'} ;  FOV boyunca tur sayısı k·FOV = ${(k * L * 1e-3).toFixed(3)} ✔ (uçlar arası faz farkı/2π = ${(-turns).toFixed(3)})`);
    };
    draw(); return { draw };
  });

  /* =====================================================================
   * encoding — 1D nesne → frekans kodlama (k = γ̄Gt) / faz kodlama (N adım, k_y = γ̄G_yτ) → sinyal → IFFT
   * data-params: mode ('freq'|'phase', 'freq') · obj (1|2|3 kutu, 2) · w (mm, 12) · G (mT/m, 10)
   *              Nexp (N = 2^Nexp, 6 → 64) · dwell (µs, 20) · tau (ms, 1)
   * ===================================================================== */
  mrsim.register('encoding', (root, p) => {
    const { ctrl, view, info } = UI.panel(root);
    const mode = UI.select(ctrl, 'Kodlama', [{ value: 'freq', label: 'Frekans kodlama (okuma gradyanı, tek TR)' }, { value: 'phase', label: 'Faz kodlama (N adım, her adım bir TR)' }], p.mode ?? 'freq', () => draw());
    const obj = UI.select(ctrl, 'Nesne (1D profil)', [{ value: 1, label: 'Tek kutu' }, { value: 2, label: 'İki kutu' }, { value: 3, label: 'Üç kutu' }], String(p.obj ?? 2), () => draw());
    const w = UI.slider(ctrl, { label: 'Kutu genişliği', min: 2, max: 60, step: 1, value: p.w ?? 12, unit: 'mm' }, () => draw());
    const G = UI.slider(ctrl, { label: 'Gradient G (okuma / maks. faz‑kodlama)', min: 1, max: 30, step: 0.5, value: p.G ?? 10, unit: 'mT/m', fmt: v => v.toFixed(1) }, () => draw());
    const Ne = UI.slider(ctrl, { label: 'Örnek / adım sayısı N', min: 3, max: 7, step: 1, value: p.Nexp ?? 6, fmt: v => String(2 ** v) }, () => draw());
    const dwell = UI.slider(ctrl, { label: 'dwell (frekans kodlama)', min: 5, max: 50, step: 1, value: p.dwell ?? 20, unit: 'µs' }, () => draw());
    const tau = UI.slider(ctrl, { label: 'τ (faz‑kodlama gradyan süresi)', min: 0.2, max: 5, step: 0.1, value: p.tau ?? 1, unit: 'ms', fmt: v => v.toFixed(1) }, () => draw());
    const plS = UI.plotDiv(view, 270); const plR = UI.plotDiv(view, 270); const plH = UI.plotDiv(view, 270); const rd = UI.readout(info, '');
    const XL = 160, dx = 0.1; const xs = M.linspace(-XL, XL, Math.round(2 * XL / dx) + 1);   // ince ızgara (mm)
    const boxes = () => { const W = w.get(), n = +obj.get(); return n === 1 ? [{ c: 0, h: 1 }] : n === 2 ? [{ c: -1.2 * W, h: 1 }, { c: 1.2 * W, h: 0.6 }] : [{ c: -2 * W, h: 0.7 }, { c: 0, h: 1 }, { c: 2 * W, h: 0.5 }]; };
    const draw = () => {
      const N = 2 ** Ne.get(), W = w.get(), bx = boxes(), fe = mode.get() === 'freq';
      const rho = xs.map(x => bx.reduce((s, b) => s + (Math.abs(x - b.c) <= W / 2 ? b.h : 0), 0));
      // Δk: frekans kodlama = γ̄·G·dwell ; faz kodlama = γ̄·ΔG·τ , ΔG = 2G/N  (birim 1/m)
      const dk = fe ? C.gammabar * G.get() * 1e-3 * dwell.get() * 1e-6 : C.gammabar * (2 * G.get() / N) * 1e-3 * tau.get() * 1e-3;
      const kn = M.range(N).map(n => (n - N / 2) * dk); const FOVm = 1 / dk, pix = FOVm / N;   // m
      // s(k) = Σ ρ(x) e^{−i2πkx} Δx  (sayısal toplam, yalnız ρ>0 noktaları)
      const idx = []; rho.forEach((v, i) => { if (v > 0) idx.push(i); });
      const sr = new Array(N).fill(0), si = new Array(N).fill(0);
      for (let n = 0; n < N; n++) { let a = 0, b = 0; const k = kn[n]; for (const i of idx) { const ph = 2 * Math.PI * k * xs[i] * 1e-3; a += rho[i] * Math.cos(ph); b -= rho[i] * Math.sin(ph); } sr[n] = a * dx * 1e-3; si[n] = b * dx * 1e-3; }
      // Analitik: kutu → sinc.  s(k) = Σⱼ hⱼ·W·sinc(kW)·e^{−i2πk cⱼ}
      const sinc = (u) => Math.abs(u) < 1e-12 ? 1 : Math.sin(Math.PI * u) / (Math.PI * u);
      const sa = kn.map(k => { let a = 0, b = 0; for (const bb of bx) { const A = bb.h * W * 1e-3 * sinc(k * W * 1e-3), ph = -2 * Math.PI * k * bb.c * 1e-3; a += A * Math.cos(ph); b += A * Math.sin(ph); } return Math.hypot(a, b); });
      const s0 = Math.max(1e-12, ...sa, ...sr.map((r, i) => Math.hypot(r, si[i]))); const errMax = Math.max(...sr.map((r, i) => Math.abs(Math.hypot(r, si[i]) - sa[i]))) / s0;
      // Geri kazanım: ρ̂(x_m) = Δk Σ s(k_n) e^{+i2πk_n x_m}  →  fftshift(ifft(ifftshift(s)))·N·Δk
      const [RR, RI] = M.fft(M.ifftshift(sr), M.ifftshift(si), +1); const rec = M.fftshift(RR.map((r, i) => Math.hypot(r, RI[i]) * N * dk));
      const xm = M.range(N).map(m => (m - N / 2) * pix * 1e3);   // mm
      // Üst eksen: t (ms) ya da G_n (mT/m)
      const top = fe ? kn.map(k => k / (C.gammabar * G.get() * 1e-3) * 1e3) : kn.map(k => k / (C.gammabar * tau.get() * 1e-3) * 1e3);
      const kmm = kn.map(k => k * 1e-3);
      UI.plot(plS, [{ x: kmm, y: sr.map(v => v / s0), name: 'I = Re s(k)', line: { color: K.Mx }, mode: 'lines+markers', marker: { size: 4 } }, { x: kmm, y: si.map(v => v / s0), name: 'Q = Im s(k)', line: { color: K.My }, mode: 'lines+markers', marker: { size: 4 } },
        { x: kmm, y: sa.map(v => v / s0), name: 'analitik |s| (sinc toplamı)', line: { color: '#888', dash: 'dash' } }, { x: [top[0], top[N - 1]], y: [0, 0], xaxis: 'x2', mode: 'lines', opacity: 0, showlegend: false, hoverinfo: 'skip' }],
        { xaxis: { title: `k = ${fe ? 'γ̄·G·t' : 'γ̄·G_y·τ'}  (mm⁻¹)` }, yaxis: { title: 's(k) / s_max', range: [-1.1, 1.1] }, xaxis2: { overlaying: 'x', side: 'top', title: { text: fe ? 't (ms) — tek okuma' : 'G_y (mT/m) — adım başına bir TR', font: { size: 11 } }, range: [top[0], top[N - 1]], showgrid: false },
          legend: legendBottom, margin: { l: 55, r: 10, t: 40, b: 95 } });
      const R = Math.min(Math.max(80, FOVm * 1e3 / 2 * 1.05), 300);
      UI.plot(plR, [{ x: xs, y: rho, name: 'ρ(x) nesne', line: { color: K.Mz, width: 1.5 } }, { x: xm.filter(x => Math.abs(x) <= R), y: rec.filter((_, i) => Math.abs(xm[i]) <= R), name: `|ρ̂(x)| geri kazanılan (IFFT, piksel ${(pix * 1e3).toFixed(2)} mm)`, mode: 'lines+markers', line: { color: K.M }, marker: { size: 5 } }],
        { xaxis: { title: 'x (mm)', range: [-R, R] }, yaxis: { title: 'ρ' }, legend: legendBottom, margin: { l: 45, r: 10, t: 25, b: 95 },
          shapes: [{ type: 'rect', x0: -FOVm * 1e3 / 2, x1: FOVm * 1e3 / 2, y0: 0, y1: 1, yref: 'paper', fillcolor: 'rgba(69,123,157,.10)', line: { width: 0 } }], annotations: [note(0, `FOV = 1/Δk = ${(FOVm * 1e3).toFixed(1)} mm`, '#457b9d')] });
      // Kodlama matrisi: satır n (örnek / adım), sütun x: Re e^{−i2πk_n x}
      const xh = M.linspace(-FOVm * 1e3 / 2, FOVm * 1e3 / 2, 4 * N + 1);   // k_max·FOV = N/2 devir → ≥ 4N sütun (moiré yok)
      UI.plot(plH, [{ z: kn.map(k => xh.map(x => Math.cos(2 * Math.PI * k * x * 1e-3))), x: xh, y: M.range(N), type: 'heatmap', colorscale: 'RdBu', zmin: -1, zmax: 1, showscale: false, hovertemplate: 'x=%{x:.1f} mm, n=%{y}<extra></extra>' }],
        { title: { text: 'Kodlama deseni Re e^{−i2πk_n x} (FOV içinde)', font: { size: 12 } }, xaxis: { title: 'x (mm)' }, yaxis: { title: fe ? 'örnek n (t_n)' : 'adım n (TR_n)' }, margin: { l: 55, r: 10, t: 30, b: 40 } });
      const ext = Math.max(...bx.map(b => Math.abs(b.c) + W / 2));
      rd.set((fe ? `Frekans kodlama:  k(t) = γ̄·G·t ,  örnek n: t_n = (n − N/2)·dwell  (ön‑dephase lobu ile echo t=0'da)  →  Δk = γ̄·G·dwell = ${(dk * 1e-3).toExponential(3)} mm⁻¹   BW = 1/dwell = ${(1e3 / dwell.get()).toFixed(1)} kHz   okuma süresi N·dwell = ${(N * dwell.get() * 1e-3).toFixed(2)} ms`
        : `Faz kodlama:  adım n: G_y,n = (n − N/2)·ΔG , ΔG = 2G/N = ${(2 * G.get() / N).toFixed(3)} mT/m ;  k_y,n = γ̄·G_y,n·τ  →  Δk = γ̄·ΔG·τ = ${(dk * 1e-3).toExponential(3)} mm⁻¹   (her satır ayrı TR'de: toplam N TR)`)
        + `\nFOV = 1/Δk = ${(FOVm * 1e3).toFixed(1)} mm   piksel = FOV/N = 1/(N·Δk) = ${(pix * 1e3).toFixed(2)} mm   k_max = N·Δk/2 = ${(N * dk / 2 * 1e-3).toFixed(4)} mm⁻¹
s(k) = Σ ρ(x) e^{−i2πkx} Δx   ⇄   ρ̂(x) = Σ s(k) e^{+i2πkx} Δk (IFFT).   Analitik kontrol (kutu ↔ sinc): maks |‖s_num| − |s_ana‖ / s_max = ${errMax.toExponential(2)} ✔`
        + (ext > FOVm * 1e3 / 2 ? `\n⚠ Nesne (±${ext.toFixed(0)} mm) FOV dışına taşıyor → uzamsal katlanma (fold‑over/aliasing): dış kısım karşı kenardan girer.` : '')
        + (pix * 1e3 > W / 2 ? `\n⚠ piksel (${(pix * 1e3).toFixed(1)} mm) kutu genişliğinin yarısından büyük → çözünürlük yetersiz, kutular bulanır.` : ''));
    };
    draw(); return { draw };
  });

  /* =====================================================================
   * fft1d — 1D sinyal → FFT (büyüklük + faz), frekans ekseni fₛ/N, fftshift, sıfır doldurma, DC
   * data-params: type ('sin'|'cexp'|'box'|'gauss', 'sin') · f1 (Hz, 10) · f2 (Hz, 25) · A2 (0.5)
   *              Nexp (N = 2^Nexp, 6 → 64) · fs (Hz, 200) · dc (0) · W (ms; kutu genişliği / Gauss σ, 20) · zp (1) · shift (true)
   * ===================================================================== */
  mrsim.register('fft1d', (root, p) => {
    const { ctrl, view, info } = UI.panel(root);
    const type = UI.select(ctrl, 'Sinyal', [{ value: 'sin', label: 'Sinüs toplamı sin(2πf₁t) + A₂ sin(2πf₂t)' }, { value: 'cexp', label: 'Kompleks üstel e^{i2πf₁t}' }, { value: 'box', label: 'Kutu (genişlik W)' }, { value: 'gauss', label: 'Gauss (σ = W)' }], p.type ?? 'sin', () => draw());
    const f1 = UI.slider(ctrl, { label: 'f₁', min: 0, max: 100, step: 0.5, value: p.f1 ?? 10, unit: 'Hz', fmt: v => v.toFixed(1) }, () => draw());
    const f2 = UI.slider(ctrl, { label: 'f₂', min: 0, max: 100, step: 0.5, value: p.f2 ?? 25, unit: 'Hz', fmt: v => v.toFixed(1) }, () => draw());
    const A2 = UI.slider(ctrl, { label: 'A₂', min: 0, max: 1, step: 0.05, value: p.A2 ?? 0.5, fmt: v => v.toFixed(2) }, () => draw());
    const Ne = UI.slider(ctrl, { label: 'Örnek sayısı N', min: 4, max: 9, step: 1, value: p.Nexp ?? 6, fmt: v => String(2 ** v) }, () => draw());
    const fs = UI.slider(ctrl, { label: 'Örnekleme fₛ', min: 50, max: 500, step: 10, value: p.fs ?? 200, unit: 'Hz' }, () => draw());
    const dc = UI.slider(ctrl, { label: 'DC ofset', min: -1, max: 1, step: 0.05, value: p.dc ?? 0, fmt: v => v.toFixed(2) }, () => draw());
    const Wms = UI.slider(ctrl, { label: 'W (kutu genişliği / Gauss σ)', min: 1, max: 100, step: 1, value: p.W ?? 20, unit: 'ms' }, () => draw());
    const zp = UI.select(ctrl, 'Sıfır doldurma (×)', [1, 2, 4, 8], String(p.zp ?? 1), () => draw());
    const shift = UI.toggle(ctrl, 'fftshift (eksen −fₛ/2…fₛ/2)', p.shift ?? true, () => draw());
    const plT = UI.plotDiv(view, 230); const plM = UI.plotDiv(view, 230); const plP = UI.plotDiv(view, 230); const rd = UI.readout(info, '');
    const draw = () => {
      const N = 2 ** Ne.get(), FS = fs.get(), L = N * (+zp.get()), T = N / FS, ty = type.get(), Wn = M.clamp(Math.round(Wms.get() * 1e-3 * FS), 1, N), sig = Wms.get() * 1e-3;
      const t = M.range(N).map(n => n / FS); let re, im = new Array(N).fill(0);
      if (ty === 'sin') re = t.map(x => Math.sin(2 * Math.PI * f1.get() * x) + A2.get() * Math.sin(2 * Math.PI * f2.get() * x));
      else if (ty === 'cexp') { re = t.map(x => Math.cos(2 * Math.PI * f1.get() * x)); im = t.map(x => Math.sin(2 * Math.PI * f1.get() * x)); }
      else if (ty === 'box') re = t.map((x, n) => n < Wn ? 1 : 0);
      else re = t.map(x => Math.exp(-((x - T / 2) ** 2) / (2 * sig * sig)));
      re = re.map(v => v + dc.get());
      const R = re.concat(new Array(L - N).fill(0)), I = im.concat(new Array(L - N).fill(0)); M.fft(R, I, -1);
      let mag = R.map((r, i) => Math.hypot(r, I[i])), ph = R.map((r, i) => Math.atan2(I[i], r)), fx = M.range(L).map(k => k * FS / L);
      if (shift.get()) { mag = M.fftshift(mag); ph = M.fftshift(ph); fx = M.range(L).map(k => (k - L / 2) * FS / L); }
      const mx = Math.max(...mag); const phm = ph.map((v, i) => mag[i] > 0.02 * mx ? v : null);
      let ana = null, anaName = '';
      if (ty === 'box') { ana = fx.map(f => { const u = Math.PI * f / FS, d = Math.sin(u); return Math.abs(d) < 1e-9 ? Wn : Math.abs(Math.sin(u * Wn) / d); }); anaName = `analitik |sin(πfW_n/fₛ)/sin(πf/fₛ)|`; }
      if (ty === 'gauss') { ana = fx.map(f => FS * sig * Math.sqrt(2 * Math.PI) * Math.exp(-2 * Math.PI * Math.PI * sig * sig * f * f)); anaName = 'analitik fₛ·σ√(2π)·e^{−2π²σ²f²}'; }
      const trT = [{ x: t.map(x => x * 1e3), y: re, name: 'Re x[n]', mode: 'lines+markers', line: { color: K.Mx }, marker: { size: 4 } }];
      if (ty === 'cexp') trT.push({ x: t.map(x => x * 1e3), y: im, name: 'Im x[n]', mode: 'lines+markers', line: { color: K.My }, marker: { size: 4 } });
      UI.plot(plT, trT, { xaxis: { title: `t (ms) — N=${N}, dwell=${(1e3 / FS).toFixed(2)} ms, T=${(T * 1e3).toFixed(1)} ms` }, yaxis: { title: 'x(t)' }, margin: { l: 45, r: 10, t: 30, b: 45 } });
      const trM = [{ x: fx, y: mag, name: '|X[k]|', mode: 'lines+markers', line: { color: K.M }, marker: { size: 3 } }]; if (ana) trM.push({ x: fx, y: ana, name: anaName, line: { color: '#888', dash: 'dash' } });
      UI.plot(plM, trM, { xaxis: { title: `f (Hz)  —  ${shift.get() ? '(k−L/2)·fₛ/L' : 'k·fₛ/L'}, L = ${L}` }, yaxis: { title: '|X|' }, legend: legendBottom, margin: { l: 45, r: 10, t: 20, b: 90 }, shapes: shift.get() ? [] : [vline(FS / 2, '#999', 'dash')],
        annotations: shift.get() ? [] : [{ x: FS / 2, y: 0.5, yref: 'paper', text: 'fₛ/2 → sağı negatif frekanslar (k−L)·fₛ/L', showarrow: false, textangle: -90, xanchor: 'right', font: { color: '#666', size: 10 } }] });
      UI.plot(plP, [{ x: fx, y: phm, name: 'faz arg X[k] (|X| > %2 için)', mode: 'markers', marker: { color: K.acc, size: 4 } }], { xaxis: { title: 'f (Hz)' }, yaxis: { title: 'faz (rad)', range: [-3.3, 3.3] }, margin: { l: 45, r: 10, t: 30, b: 45 } });
      const kpk = argmax(mag), dcv = re.reduce((a, b) => a + b, 0);
      let chk = '';
      if (ty === 'sin') { const bins = f1.get() * T, leak = Math.abs(bins - Math.round(bins)) > 1e-6; chk = `Beklenen: tepe f₁=${f1.get()} Hz'de |X| = N/2 = ${N / 2}${A2.get() > 0 ? `, f₂'de A₂N/2 = ${(A2.get() * N / 2).toFixed(1)}` : ''} (gerçel sinyal → ±f simetrik).  f₁·T = ${bins.toFixed(2)} ${leak ? '→ tam sayı değil: sızıntı (leakage), tepe yayılır' : '→ tam sayı: sızıntı yok ✔'}`; }
      else if (ty === 'cexp') chk = `Beklenen: yalnız +f₁ = ${f1.get()} Hz'de |X| = N = ${N}; negatif tarafta tepe yok (kompleks sinyal simetrik değil).  ${f1.get() > FS / 2 ? '⚠ f₁ > fₛ/2 → alias: tepe ' + (f1.get() - FS * Math.round(f1.get() / FS)).toFixed(1) + ' Hz\'de görünür' : ''}`;
      else if (ty === 'box') chk = `Beklenen: |X(0)| = W_n = ${Wn}, ilk sıfır f = fₛ/W_n = 1/W = ${(FS / Wn).toFixed(1)} Hz (dar kutu ↔ geniş spektrum).`;
      else chk = `Beklenen: Gauss ↔ Gauss; spektral genişlik σ_f = 1/(2πσ) = ${(1 / (2 * Math.PI * sig)).toFixed(2)} Hz (dar zaman ↔ geniş frekans).`;
      rd.set(`Δf = fₛ/N = 1/T = ${(FS / N).toFixed(3)} Hz (gerçek çözünürlük)${+zp.get() > 1 ? `; sıfır doldurma ×${zp.get()} ekseni fₛ/L = ${(FS / L).toFixed(3)} Hz'e sıklaştırır ama çözünürlüğü artırmaz (interpolasyon)` : ''}.   Nyquist ±fₛ/2 = ±${FS / 2} Hz
X[k] = Σₙ x[n] e^{−i2πkn/L} ;  f_k = k·fₛ/L${shift.get() ? ' → fftshift: k → k − L/2' : ' (k > L/2 → negatif frekans f_k − fₛ)'}.   DC: X[0] = Σx = N·ortalama = ${dcv.toFixed(2)} (ofset ${dc.get().toFixed(2)} × ${N} = ${(dc.get() * N).toFixed(1)})
FFT tepe: f = ${fx[kpk].toFixed(2)} Hz, |X| = ${mag[kpk].toFixed(2)}.  ${chk}`);
    };
    draw(); return { draw };
  });

  /* =====================================================================
   * kspace — 2D phantom ↔ k‑space (fft2c), maske → ifft2c → |ρ̂| ve faz / Re / fark
   * data-params: N (64|128, 64) · mask ('full'|'center'|'outer'|'every2'|'trunc'|'point'|'line'|'random', 'full')
   *              r (yarıçap / yarı‑genişlik / ofset / oran, 8) · right ('phase'|'re'|'diff', 'phase')
   * ===================================================================== */
  mrsim.register('kspace', (root, p) => {
    const { ctrl, view, info } = UI.panel(root);
    const Nsel = UI.select(ctrl, 'Matris N', [64, 128], String(p.N ?? 64), () => build());
    const mask = UI.select(ctrl, 'k‑space maskesi', [{ value: 'full', label: 'Tam k‑space' }, { value: 'center', label: 'Yalnız merkez (|k| ≤ r)' }, { value: 'outer', label: 'Yalnız çevre (|k| > r)' }, { value: 'every2', label: 'Her 2. satır (k_y alt‑örnekleme)' },
      { value: 'trunc', label: 'Kesme: |k_x|,|k_y| ≤ r (truncation)' }, { value: 'point', label: 'Tek nokta (k_x = r, k_y = 0)' }, { value: 'line', label: 'Tek satır (k_y = r)' }, { value: 'random', label: 'Rastgele (oran r/(N/2))' }], p.mask ?? 'full', () => draw());
    const r = UI.slider(ctrl, { label: 'r', min: 0, max: 32, step: 1, value: p.r ?? 8 }, () => draw());
    const right = UI.select(ctrl, 'Sağ panel', [{ value: 'phase', label: 'faz(ρ̂)' }, { value: 're', label: 'Re(ρ̂)' }, { value: 'diff', label: 'fark |ρ̂| − ρ' }], p.right ?? 'phase', () => draw());
    UI.button(ctrl, 'Yeni rastgele', () => { seed++; draw(); });
    UI.readout(ctrl, 'k‑space panelinde bir noktaya tıkla → yalnız o nokta (tek düzlem dalga).');
    const mk = () => { const d = UI.plotDiv(view, 240); d.style.flex = '0 0 222px'; d.style.minWidth = '222px'; return d; };
    const plO = mk(), plK = mk(), plI = mk(), plR = mk(); const rd = UI.readout(info, '');
    let N = 64, rho, KR, KI, kmagLog, seed = 1, pt = null;
    const rng = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const build = () => { N = +Nsel.get(); rho = M.phantomMaps(N).rho; [KR, KI] = M.fft2c(rho, M.zeros2(N)); kmagLog = M.mag2(KR, KI).map(row => row.map(v => Math.log10(1 + v)));
      r.input.max = N / 2; if (r.get() > N / 2) r.set(N / 4); pt = null; draw(); };
    const maskFn = () => { const m = mask.get(), R = r.get(), rnd = rng(seed), frac = R / (N / 2), px = pt ? pt.x : R, py = pt ? pt.y : 0;
      return (kx, ky) => m === 'full' ? 1 : m === 'center' ? (kx * kx + ky * ky <= R * R ? 1 : 0) : m === 'outer' ? (kx * kx + ky * ky > R * R ? 1 : 0) : m === 'every2' ? ((ky + N / 2) % 2 === 0 ? 1 : 0)
        : m === 'trunc' ? (Math.abs(kx) <= R && Math.abs(ky) <= R ? 1 : 0) : m === 'point' ? (kx === px && ky === py ? 1 : 0) : m === 'line' ? (ky === R ? 1 : 0) : (rnd() < frac ? 1 : 0); };
    const draw = () => {
      const fn = maskFn(); const MR = M.zeros2(N), MI = M.zeros2(N), KL = M.zeros2(N); let kept = 0, eK = 0, eKall = 0;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const m = fn(x - N / 2, y - N / 2); const e = KR[y][x] ** 2 + KI[y][x] ** 2; eKall += e;
        if (m) { kept++; eK += e; MR[y][x] = KR[y][x]; MI[y][x] = KI[y][x]; KL[y][x] = kmagLog[y][x]; } }
      const [IR, II] = M.ifft2c(MR, MI); const mag = M.mag2(IR, II); const mmax = Math.max(M.max2(mag), 1e-12);
      const ph = IR.map((row, y) => row.map((v, x) => mag[y][x] > 0.02 * mmax ? Math.atan2(II[y][x], v) : 0));
      let eI = 0, se = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { eI += IR[y][x] ** 2 + II[y][x] ** 2; se += (mag[y][x] - rho[y][x]) ** 2; }
      const rmse = Math.sqrt(se / (N * N)), rmax = M.max2(rho);
      UI.heatmap(plO, rho, 'ρ(x,y) — phantom', { reverse: false, zmin: 0, zmax: rmax });
      UI.heatmap(plK, KL, 'log₁₀(1+|S(k)|) · maske', { reverse: false, colorscale: 'Viridis', zmin: 0, zmax: M.max2(kmagLog) });
      const flat = M.max2(mag) - mag.reduce((mn, row) => Math.min(mn, ...row), Infinity) < 1e-6 * mmax;   // tek nokta: |ρ̂| sabit
      UI.heatmap(plI, mag, flat ? '|ρ̂| = sabit (tek düzlem dalga)' : `|ρ̂| = |IFFT| (%${(100 * kept / N / N).toFixed(1)} örnek)`, { reverse: false, zmin: 0, zmax: flat ? 2 * mmax : (mask.get() === 'full' || mask.get() === 'center' || mask.get() === 'trunc' || mask.get() === 'random' ? rmax : mmax) });
      if (right.get() === 'phase') UI.heatmap(plR, ph, 'faz(ρ̂) (rad)', { reverse: false, colorscale: 'RdBu', zmin: -Math.PI, zmax: Math.PI });
      else if (right.get() === 're') { const a = M.max2(IR.map(row => row.map(Math.abs))); UI.heatmap(plR, IR, 'Re(ρ̂)', { reverse: false, colorscale: 'RdBu', zmin: -a, zmax: a }); }
      else UI.heatmap(plR, mag.map((row, y) => row.map((v, x) => v - rho[y][x])), '|ρ̂| − ρ (artefakt)', { reverse: false, colorscale: 'RdBu', zmin: -rmax, zmax: rmax });
      if (plK.on && !plK._mrsimClick) { plK._mrsimClick = true; plK.on('plotly_click', ev => { try { const q = ev.points[0]; pt = { x: Math.round(q.x) - N / 2, y: Math.round(q.y) - N / 2 }; mask.set('point'); draw(); } catch (e) { /* yok say */ } }); }
      const R = r.get(), expl = { full: 'Tam k‑space → tam geri kazanım (RMSE ≈ 0, faz ≈ 0).',
        center: `Yalnız merkez |k| ≤ ${R}: düşük frekanslar → kontrast/parlaklık ve kaba şekil korunur, kenarlar bulanır; keskin kenarlarda Gibbs salınımı. Etkin piksel ≈ FOV/(2r) = ${(N / (2 * Math.max(R, 1))).toFixed(1)} piksel.`,
        outer: `Yalnız çevre |k| > ${R}: kenarlar/ince detay kalır, düz alanlar (kontrast) sıfıra iner — kenar haritası gibi.`,
        every2: 'Her 2. k_y satırı → Δk_y iki kat → FOV_y = 1/Δk_y yarıya iner → görüntü kendi üzerine katlanır (fold‑over / aliasing), genlik ½.',
        trunc: `Kesme |k_x|,|k_y| ≤ ${R}: çözünürlük düşer (piksel ≈ N/(2r) = ${(N / (2 * Math.max(R, 1))).toFixed(1)} kat büyür), keskin kenarlarda Gibbs ringing (sinc yan lobları).`,
        point: `Tek nokta (k_x,k_y) = (${pt ? pt.x : R}, ${pt ? pt.y : 0}): görüntüye tek bir düzlem dalga e^{+i2π(k_x x + k_y y)/N} katar → |ρ̂| sabit, Re(ρ̂) FOV başına (${pt ? pt.x : R}, ${pt ? pt.y : 0}) devirlik çizgili desen (sağ panelde Re seçin).`,
        line: `Tek satır k_y = ${R}: x yönünde tam profil (tüm k_x) × y yönünde ${R} devirlik tek harmonik → yatay şeritli görüntü.`,
        random: `Rastgele %${(100 * R / (N / 2)).toFixed(0)} örnek: inkoherent (gürültü benzeri) artefakt — sıkıştırılmış algılamanın (CS) başlangıç noktası.` }[mask.get()];
      rd.set(`S(k) = Σ ρ(r) e^{−i2πk·r} (fft2c)   ⇄   ρ̂(r) = Σ S(k) e^{+i2πk·r} (ifft2c).   Merkez (küçük |k|) = kontrast/genel parlaklık ;  çevre (büyük |k|) = kenar/ince detay.
${expl}
Tutulan örnek: ${kept}/${N * N} (%${(100 * kept / N / N).toFixed(1)})   enerji payı Σ|S_maske|²/Σ|S|² = %${(100 * eK / Math.max(eKall, 1e-12)).toFixed(1)}   Parseval: Σ|ρ̂|² = ${eI.toExponential(4)}  ↔  Σ|S_maske|²/N² = ${(eK / N / N).toExponential(4)} ✔   RMSE(|ρ̂|, ρ) = ${rmse.toFixed(4)}`);
    };
    build(); return { draw, build };
  });
})(window.mrsim);
