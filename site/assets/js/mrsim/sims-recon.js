/* mrsim rekonstrüksiyon simülasyonları: radon, sequence, trajectory, epi, pipeline
 * Bağımlılık: mrsim.js (çekirdek) + Plotly. Harici kütüphane yok.
 * Konvansiyon (ARCHITECTURE §7.6): k‑space kernel e^{−i2πk·r} (ileri: fft2c), görüntüye dönüş IFFT (ifft2c);
 * k(t) = γ̄ ∫G dt, γ̄ = 42.5775 MHz/T → k[1/m] = 42.5775 · G[mT/m] · t[ms].
 */
(function (mrsim) {
  'use strict';
  const { ui: UI, math: M, C, colors: K } = mrsim;
  const GB = C.gammabar * 1e-6; // 42.5775  (1/m) / (mT/m · ms)

  /* ---------- ortak yardımcılar ---------- */
  /** Gri tonlu görüntü kutusu (canvas, en‑yakın komşu büyütme). draw(z,{zmin,zmax,log}) → 2D context (üstüne çizim için) */
  const imgBox = (parent, title, size = 200) => {
    const wrap = UI.el('div', { style: 'display:flex;flex-direction:column;align-items:center;gap:2px;flex:0 0 auto' });
    const cap = UI.el('div', { style: `font-size:.78rem;color:var(--muted,#666);text-align:center;max-width:${size}px;line-height:1.2` }); cap.textContent = title;
    wrap.append(cap); const cv = UI.canvas(wrap, size, size); parent.append(wrap);
    const off = document.createElement('canvas');
    const draw = (z, o = {}) => {
      const h = z.length, w = z[0].length; off.width = w; off.height = h;
      const oc = off.getContext('2d'); const id = oc.createImageData(w, h);
      const f = o.log ? (v) => Math.log10(1 + Math.abs(v)) : (v) => v;
      let zmin = o.zmin, zmax = o.zmax;
      if (zmin === undefined || zmax === undefined) { let lo = Infinity, hi = -Infinity; for (const r of z) for (const v of r) { const fv = f(v); if (fv < lo) lo = fv; if (fv > hi) hi = fv; } if (zmin === undefined) zmin = lo; if (zmax === undefined) zmax = hi; }
      const d = Math.max(zmax - zmin, 1e-12);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const g = M.clamp((f(z[y][x]) - zmin) / d, 0, 1) * 255; const i = 4 * (y * w + x); id.data[i] = id.data[i + 1] = id.data[i + 2] = g; id.data[i + 3] = 255; }
      oc.putImageData(id, 0, 0);
      const c = cv.getContext('2d'); c.imageSmoothingEnabled = false; c.clearRect(0, 0, size, size); c.drawImage(off, 0, 0, size, size); return c;
    };
    return { cv, draw, setTitle: (t) => { cap.textContent = t; } };
  };
  /** Bilinear örnekleme: z[y][x], (x,y) sürekli piksel koordinatı; dış bölge 0 */
  const bilin = (z, x, y) => {
    const n = z.length, m = z[0].length; if (!(x >= 0 && y >= 0 && x <= m - 1 && y <= n - 1)) return 0;
    const x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(x0 + 1, m - 1), y1 = Math.min(y0 + 1, n - 1), fx = x - x0, fy = y - y0;
    return (1 - fx) * (1 - fy) * z[y0][x0] + fx * (1 - fy) * z[y0][x1] + (1 - fx) * fy * z[y1][x0] + fx * fy * z[y1][x1];
  };
  const rms = (a) => Math.sqrt(a.reduce((s, r) => s + r.reduce((q, v) => q + v * v, 0), 0) / (a.length * a[0].length));
  const arr = (t) => Array.from(t);

  /* =====================================================================
   * radon — Radon dönüşümü, sinogram, backprojection / FBP, Fourier dilim teoremi
   * data-params: theta (projeksiyon açısı °, 30), nAngles (8–180, 60), filter ('none'|'ramlak', 'ramlak')
   * ===================================================================== */
  mrsim.register('radon', (root, p) => {
    const { ctrl, view, info } = UI.panel(root);
    const N = 64, c = N / 2, rho = M.phantomMaps(N).rho;
    const theta = UI.slider(ctrl, { label: 'Projeksiyon açısı θ', min: 0, max: 179, step: 1, value: p.theta ?? 30, unit: '°' }, () => drawAngle());
    const nA = UI.slider(ctrl, { label: 'Açı sayısı n_θ (0–180°)', min: 8, max: 180, step: 1, value: p.nAngles ?? 60 }, () => recon());
    const filt = UI.select(ctrl, 'Geri projeksiyon', [{ value: 'none', label: 'Filtresiz BP (bulanık)' }, { value: 'ramlak', label: 'FBP: Ram‑Lak |ν| filtresi' }], p.filter ?? 'ramlak', () => recon());
    const imgPh = imgBox(view, 'Phantom ρ(x,y): s ekseni (turuncu) ve ışınlar (t yönü)', 200);
    const plProj = UI.plotDiv(view, 220);
    const plSino = UI.plotDiv(view, 250);
    const imgRec = imgBox(view, 'Rekonstrüksiyon', 200);
    const plFS = UI.plotDiv(view, 250);
    const rd = UI.readout(info, '');
    /* Radon: p_θ(s) = Σ_t ρ(s cosθ − t sinθ, s sinθ + t cosθ), (x,y) = (sütun−c, satır−c), Δt = 1 piksel */
    const project = (th) => { const ct = Math.cos(th), st = Math.sin(th), pr = new Array(N).fill(0);
      for (let i = 0; i < N; i++) { const s = i - c; let acc = 0; for (let j = 0; j < N; j++) { const t = j - c; acc += bilin(rho, s * ct - t * st + c, s * st + t * ct + c); } pr[i] = acc; } return pr; };
    /* Ram‑Lak |ν| filtresi (ν = döngü/piksel). Ayrık çekirdek (Kak & Slaney): h(0)=1/4, h(n tek)=−1/(πn)², h(n çift)=0;
     * H(ν) = FFT{h} ≈ |ν| (DC'de sıfır değil → doğru ölçek). 2N'e sıfır dolgu, frekans bölgesinde çarpım, IFFT. */
    const P = 2 * N, Hk = (() => { const h = new Array(P).fill(0), hi = new Array(P).fill(0); h[0] = 0.25; for (let n = 1; n < N; n += 2) { h[n] = h[P - n] = -1 / (Math.PI * n) ** 2; } M.fft(h, hi, -1); return h; })();
    const filterProj = (pr) => { const re = new Array(P).fill(0), im = new Array(P).fill(0); for (let i = 0; i < N; i++) re[i] = pr[i];
      M.fft(re, im, -1); for (let k = 0; k < P; k++) { re[k] *= Hk[k]; im[k] *= Hk[k]; } M.fft(re, im, +1); return re.slice(0, N); };
    /* Backprojection: ρ̂(x,y) = (π/n_θ) Σ_θ q_θ(x cosθ + y sinθ) — doğrusal interpolasyon */
    const backproject = (proj, ths) => { const img = M.zeros2(N), w = Math.PI / ths.length;
      for (let j = 0; j < ths.length; j++) { const ct = Math.cos(ths[j]), st = Math.sin(ths[j]), q = proj[j];
        for (let y = 0; y < N; y++) { const yy = (y - c) * st + c; for (let x = 0; x < N; x++) { const s = (x - c) * ct + yy; if (s < 0 || s > N - 1) continue; const i0 = Math.floor(s), f = s - i0, i1 = Math.min(i0 + 1, N - 1); img[y][x] += w * ((1 - f) * q[i0] + f * q[i1]); } } }
      return img; };
    /* Fourier dilim kıyası: F(kx,ky) = Σ ρ(x,y) e^{−i2π(kx·x+ky·y)/N} — çizgi üzerindeki 64 nokta için doğrudan DFT
     * (ızgara dışı noktalar; fft2c ızgarasını bilinear örneklemek k‑space'teki ince dalgalanmalar yüzünden %20 hata verir) */
    const nz = []; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (rho[y][x] !== 0) nz.push([x - c, y - c, rho[y][x]]);
    const Fline = (kx, ky) => { let re = 0, im = 0; for (const [x, y, v] of nz) { const ph = -2 * Math.PI * (kx * x + ky * y) / N; re += v * Math.cos(ph); im += v * Math.sin(ph); } return Math.hypot(re, im); };
    let fs = { err: 0 }, rec = { n: 0, rmse: 0, a: 1, ms: 0 }, sinoCache = { n: -1 };
    const drawAngle = () => {
      const th = M.rad(theta.get()), pr = project(th), ct = Math.cos(th), st = Math.sin(th);
      const c2 = imgPh.draw(rho, { zmin: 0, zmax: 1 }); const cx = 100, cy = 100; c2.save();
      c2.setLineDash([3, 3]); c2.strokeStyle = 'rgba(23,190,207,.9)'; c2.lineWidth = 1;
      for (let s = -80; s <= 80; s += 20) { const px = cx + s * ct, py = cy + s * st; c2.beginPath(); c2.moveTo(px + 110 * st, py - 110 * ct); c2.lineTo(px - 110 * st, py + 110 * ct); c2.stroke(); }
      c2.setLineDash([]); c2.strokeStyle = K.B1; c2.lineWidth = 2.5; c2.beginPath(); c2.moveTo(cx - 95 * ct, cy - 95 * st); c2.lineTo(cx + 95 * ct, cy + 95 * st); c2.stroke();
      c2.fillStyle = K.B1; c2.font = 'bold 13px sans-serif'; c2.fillText('s', cx + 88 * ct + 5, cy + 88 * st - 5); c2.restore();
      const s = M.range(N).map(i => i - c);
      UI.plot(plProj, [{ x: s, y: pr, name: `p_θ(s), θ = ${theta.get()}°`, line: { color: K.B1, width: 2 }, fill: 'tozeroy' }], { title: 'Projeksiyon (çizgi integrali)', xaxis: { title: 's (piksel)' }, yaxis: { title: 'p_θ(s)' }, margin: { l: 50, r: 10, t: 30, b: 40 } });
      /* Fourier dilim: FFT₁{p_θ}(k) ↔ F(k cosθ, k sinθ) */
      const re = M.ifftshift(pr), im = new Array(N).fill(0); M.fft(re, im, -1); const P = M.fftshift(re.map((r, i) => Math.hypot(r, im[i])));
      const F = s.map(k => Fline(k * ct, k * st));
      let e = 0, m = 0; for (let i = 0; i < N; i++) if (Math.abs(s[i]) <= 8) { e += Math.abs(P[i] - F[i]); m += F[i]; } fs = { err: e / m };
      UI.plot(plFS, [{ x: s, y: P, name: '|FFT₁{p_θ}(k)|  (projeksiyonun 1D FFT\'si)', line: { color: K.B1, width: 3 } }, { x: s, y: F, name: '|F(k·cosθ, k·sinθ)|  (2D k‑space, merkezden geçen çizgi; DFT)', line: { color: K.Mz, dash: 'dash', width: 2 } }],
        { title: 'Fourier dilim teoremi', xaxis: { title: 'k (1/N döngü/piksel birimi)' }, yaxis: { title: '|·|', type: 'log' }, legend: { orientation: 'v', x: 0.01, y: 0.99, bgcolor: 'rgba(128,128,128,.12)' }, margin: { l: 55, r: 10, t: 30, b: 40 } });
      readout(); };
    const recon = () => {
      const t0 = performance.now(), n = nA.get();
      if (sinoCache.n !== n) { const ths = M.range(n).map(j => j * Math.PI / n); sinoCache = { n, ths, sino: ths.map(project) }; }
      const { ths, sino } = sinoCache; const ramlak = filt.get() === 'ramlak';
      const img = backproject(ramlak ? sino.map(filterProj) : sino, ths); const ms = performance.now() - t0;
      let sxy = 0, sxx = 0, mx = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { sxy += img[y][x] * rho[y][x]; sxx += img[y][x] ** 2; mx = Math.max(mx, img[y][x]); }
      const a = sxy / sxx; const rmse = rms(img.map((r, y) => r.map((v, x) => a * v - rho[y][x])));
      rec = { n, rmse, a, ms, mx, ramlak };
      UI.plot(plSino, [{ z: sino, x: M.range(N).map(i => i - c), y: ths.map(M.deg), type: 'heatmap', colorscale: 'Greys', reversescale: true, showscale: false }],
        { title: `Sinogram p_θ(s) — ${n} açı`, xaxis: { title: 's (piksel)' }, yaxis: { title: 'θ (°)' }, margin: { l: 50, r: 10, t: 30, b: 40 } });
      imgRec.draw(img, ramlak ? { zmin: 0, zmax: 1 } : {}); imgRec.setTitle(ramlak ? `FBP (Ram‑Lak), ${n} açı` : `Filtresiz backprojection, ${n} açı`);
      readout(); };
    const readout = () => { const nyq = Math.ceil(Math.PI * N / 2);
      rd.set(`CT (Radon):   p_θ(s) = ∫ ρ(s·cosθ − t·sinθ, s·sinθ + t·cosθ) dt   → ölçüm = ρ'nun bir ÇİZGİ boyunca integrali (uzay bölgesi, projeksiyon uzayı)
MRI (Cartesian):   S(kx,ky) = Σ_x Σ_y ρ(x,y) e^{−i2π(kx·x + ky·y)/N}   → ölçüm = ρ'nun bir FOURIER KATSAYISI (k‑uzayı); görüntü = IFFT{S}
Fourier dilim teoremi:   FFT₁{p_θ}(k) = F(k·cosθ, k·sinθ)   → radyal MRI'da merkezden geçen her k‑çizgisi bir projeksiyonun FFT'sidir; CT'deki FBP ≡ radyal MRI rekonstrüksiyonu
θ = ${theta.get()}°: |FFT₁{p_θ}| ile |F| aynı çizgi üzerinde; |k| ≤ 8 için ortalama bağıl fark = %${(100 * fs.err).toFixed(2)} (projeksiyondaki bilinear örnekleme hatası) ${fs.err < 0.05 ? '✔' : '⚠'}
Rekon: n_θ = ${rec.n}, ${rec.ramlak ? 'FBP: q_θ = IFFT{|ν|·FFT{p_θ}},  ρ̂ = (π/n_θ) Σ_θ q_θ(x·cosθ + y·sinθ)  → ölçek a = ' + rec.a.toFixed(3) + ' (analitik 1)' : 'filtresiz BP = ρ ∗ (1/r): düşük frekanslar aşırı ağırlıklı → bulanık, ölçek a = ' + rec.a.toExponential(2)} · RMSE(a·ρ̂ − ρ) = ${rec.rmse.toFixed(3)} · süre ${rec.ms.toFixed(0)} ms
Açısal Nyquist: n_θ ≳ πN/2 = ${nyq};  ${rec.n < nyq ? 'n_θ küçük → nesne dışında yıldız/çizgi (streak) artefaktı' : 'açısal örnekleme yeterli'}`); };
    recon(); drawAngle(); return { project, filterProj, backproject };
  });

  /* =====================================================================
   * sequence — Pulse sequence zaman çizelgesi (RF, Gz, Gy, Gx, ADC) → k(t) yörüngesi
   * data-params: mode ('gre'|'se'), TE (ms), TR (ms), alpha (°), Gx (mT/m), Tread (ms), line (ky satırı 0..N−1),
   *              sample (ADC örneği 0..N−1), N (64), FOV (m, 0.24)
   * ===================================================================== */
  mrsim.register('sequence', (root, p) => {
    const { ctrl, view, info } = UI.panel(root);
    const N = p.N ?? 64, FOV = p.FOV ?? 0.24, tRF = 2, t180 = 2, tPE = 2, Gzs = 5, t0 = 0.5, tEx = t0 + tRF / 2;
    const DEF = { gre: { TE: 6, TR: 30, alpha: 30 }, se: { TE: 20, TR: 300, alpha: 90 } }; const d0 = DEF[p.mode ?? 'gre'] || DEF.gre;
    const mode = UI.select(ctrl, 'Sekans', [{ value: 'gre', label: 'Gradient echo (α, TR, TE)' }, { value: 'se', label: 'Spin echo (90°–180°, TE)' }], p.mode ?? 'gre', (v) => { TE.set(DEF[v].TE); TR.set(DEF[v].TR); alpha.set(DEF[v].alpha); draw(); });
    const TE = UI.slider(ctrl, { label: 'TE', min: 2, max: 120, step: 0.5, value: p.TE ?? d0.TE, unit: 'ms' }, () => draw());
    const TR = UI.slider(ctrl, { label: 'TR', min: 5, max: 1000, step: 1, value: p.TR ?? d0.TR, unit: 'ms' }, () => draw());
    const alpha = UI.slider(ctrl, { label: 'Flip açısı α', min: 1, max: 180, step: 1, value: p.alpha ?? d0.alpha, unit: '°' }, () => draw());
    const Gx = UI.slider(ctrl, { label: 'Okuma gradienti Gx', min: 0.5, max: 40, step: 0.1, value: p.Gx ?? 2, unit: 'mT/m' }, () => draw());
    const Tread = UI.slider(ctrl, { label: 'Okuma süresi T_oku', min: 0.2, max: 10, step: 0.1, value: p.Tread ?? 3.2, unit: 'ms' }, () => draw());
    const line = UI.slider(ctrl, { label: 'Faz kodlama satırı n (ky)', min: 0, max: N - 1, step: 1, value: p.line ?? N / 2 + 8 }, () => draw());
    const samp = UI.slider(ctrl, { label: 'ADC örneği i', min: 0, max: N - 1, step: 1, value: p.sample ?? 20 }, () => draw());
    const plSeq = UI.plotDiv(view, 340); const plK = UI.plotDiv(view, 340); const rd = UI.readout(info, '');
    const draw = () => {
      const te = TE.get(), tr = TR.get(), gx = Gx.get(), Tr = Tread.get(), n = line.get(), se = mode.get() === 'se', al = alpha.get();
      const dt = Math.max(0.01, tr / 3000), nt = Math.ceil(tr / dt) + 1, t = M.range(nt).map(i => i * dt);
      const RF = new Float64Array(nt), GZ = new Float64Array(nt), GY = new Float64Array(nt), GX = new Float64Array(nt), ADC = new Float64Array(nt);
      const rect = (a, tA, tB, amp) => { for (let i = 0; i < nt; i++) if (t[i] >= tA && t[i] < tB) a[i] += amp; };
      const sinc = (a, tA, tB, amp) => { for (let i = 0; i < nt; i++) if (t[i] >= tA && t[i] < tB) { const u = 3 * Math.PI * (t[i] - (tA + tB) / 2) / ((tB - tA) / 2); a[i] += amp * (Math.abs(u) < 1e-9 ? 1 : Math.sin(u) / u); } };
      /* zamanlama */
      const tEcho = tEx + te, t1 = t0 + 1.5 * tRF, tc = tEx + te / 2, tRO = tEcho - Tr / 2;
      const ky = (n - N / 2) / FOV, kxmax = GB * gx * Tr / 2, Gpre = gx * Tr / (2 * tPE), Gy = ky / (GB * tPE);
      sinc(RF, t0, t0 + tRF, al / 90); rect(GZ, t0, t0 + tRF, Gzs); rect(GZ, t0 + tRF, t1, -Gzs);                     // uyarma + dilim seçimi + rephaser (yarım alan)
      if (se) { sinc(RF, tc - t180 / 2, tc + t180 / 2, 2); rect(GZ, tc - t180 / 2, tc + t180 / 2, Gzs); rect(GX, t1, t1 + tPE, +Gpre); rect(GY, t1, t1 + tPE, -Gy); } // 180° k→−k: işaretler ters
      else { rect(GX, t1, t1 + tPE, -Gpre); rect(GY, t1, t1 + tPE, Gy); }
      rect(GX, tRO, tRO + Tr, gx); rect(ADC, tRO, tRO + Tr, 1); if (!se) rect(GY, tRO + Tr, tRO + Tr + tPE, -Gy); // okuma + ADC (+ GRE'de PE rewinder)
      /* k(t) = γ̄ ∫_{t_ex} G dt (180° anında k → −k) */
      const kx = new Float64Array(nt), kyA = new Float64Array(nt), tFlip = se ? tc : Infinity;
      for (let i = 1; i < nt; i++) { let a = kx[i - 1], b = kyA[i - 1]; if (t[i] >= tEx) { if (t[i - 1] < tFlip && t[i] >= tFlip) { a = -a; b = -b; } a += GB * GX[i] * dt; b += GB * GY[i] * dt; } kx[i] = a; kyA[i] = b; }
      const iEcho = Math.min(nt - 1, Math.round(tEcho / dt)), kxEchoNum = kx[iEcho];
      const TEmin = se ? Math.max(2 * tRF + 2 * tPE + t180, t180 + Tr) : tRF + tPE + Tr / 2, TRmin = tRO + Tr + (se ? 0 : tPE);
      /* zaman çizelgesi: ofsetli tek eksen */
      const Gmax = Math.max(Gzs, Math.abs(Gy), Gpre, gx, 1e-9); const sc = (a, m, off) => arr(a).map(v => off + 0.85 * v / m);
      const tr5 = [{ x: t, y: sc(RF, 2, 8), name: 'RF (B₁ zarfı)', line: { color: K.B1 } }, { x: t, y: sc(GZ, Gmax, 6), name: 'Gz dilim', line: { color: K.Mz } },
        { x: t, y: sc(GY, Gmax, 4), name: 'Gy faz', line: { color: K.My } }, { x: t, y: sc(GX, Gmax, 2), name: 'Gx okuma', line: { color: K.Mx } }, { x: t, y: sc(ADC, 1, 0), name: 'ADC', line: { color: K.M }, fill: 'tozeroy', fillcolor: 'rgba(148,103,189,.2)' }];
      const dwell = Tr / N, tS = tRO + (samp.get() + 0.5) * dwell; tr5.push({ x: [tS], y: [0.85], mode: 'markers', marker: { color: K.M, size: 9, symbol: 'diamond' }, name: `ADC örneği i=${samp.get()}` });
      const vline = (x, color, dash = 'dash') => ({ type: 'line', x0: x, x1: x, y0: -0.6, y1: 9, line: { color, width: 1, dash } });
      const shapes = [vline(tEx, K.B1, 'dot'), vline(tEcho, '#888')]; if (se) shapes.push(vline(tc, K.B1, 'dot'));
      const ann = [{ x: tEcho, y: 9.1, text: 'echo (TE)', showarrow: false, font: { size: 11 } }, { x: tEx, y: 9.1, text: se ? '90°' : `α=${al}°`, showarrow: false, font: { size: 11 } }]; if (se) ann.push({ x: tc, y: 9.1, text: '180°', showarrow: false, font: { size: 11 } });
      UI.plot(plSeq, tr5, { title: (se ? 'Spin echo' : 'Gradient echo') + ' zaman çizelgesi (bir TR)', xaxis: { title: 't (ms)', range: [0, tr] }, yaxis: { tickvals: [0, 2, 4, 6, 8], ticktext: ['ADC', 'Gx', 'Gy', 'Gz', 'RF'], range: [-0.6, 9.4], zeroline: false }, shapes, annotations: ann, showlegend: false, margin: { l: 45, r: 10, t: 30, b: 40 } });
      /* k‑space yörüngesi */
      const kymax = N / 2 / FOV; const grid = { x: [], y: [] }; for (let j = 0; j < N; j++) { const kj = (j - N / 2) / FOV; grid.x.push(-kxmax, kxmax, null); grid.y.push(kj, kj, null); }
      const i0 = Math.round(tEx / dt), kxs = arr(kx.slice(i0)), kys = arr(kyA.slice(i0));
      const ro = { x: [], y: [] }; for (let i = i0; i < nt; i++) if (ADC[i] > 0) { ro.x.push(kx[i]); ro.y.push(kyA[i]); }
      const kxS = GB * gx * (tS - tEcho);
      UI.plot(plK, [{ x: grid.x, y: grid.y, mode: 'lines', line: { color: 'rgba(128,128,128,.25)', width: 1 }, name: 'k‑space satırları', hoverinfo: 'skip' },
        { x: kxs, y: kys, mode: 'lines', name: 'k(t) = γ̄∫G dt', line: { color: K.M, width: 2 } }, { x: ro.x, y: ro.y, mode: 'lines', name: 'ADC açık (okuma)', line: { color: K.Mx, width: 5 } },
        { x: [0], y: [ky], mode: 'markers', marker: { color: '#888', size: 11, symbol: 'star' }, name: 'echo: kx=0' }, { x: [kxS], y: [ky], mode: 'markers', marker: { color: K.M, size: 10, symbol: 'diamond' }, name: `örnek i=${samp.get()}` }],
        { title: 'k‑space yörüngesi', xaxis: { title: 'kx (1/m)', range: [-kxmax * 1.25, kxmax * 1.25] }, yaxis: { title: 'ky (1/m)', range: [-kymax * 1.15, kymax * 1.15], scaleanchor: 'x' }, legend: { orientation: 'v', x: 0.01, y: 0.99, bgcolor: 'rgba(128,128,128,.12)', font: { size: 10 } }, margin: { l: 55, r: 10, t: 30, b: 40 } });
      const dkx = GB * gx * dwell;
      rd.set(`k(t) = γ̄ ∫_{t_ex}^{t} G(t′) dt′,  γ̄ = 42.5775 MHz/T  →  k[1/m] = 42.58 · G[mT/m] · t[ms]${se ? '   ;  180° darbesi anında k → −k (prephaser ve PE lobu bu yüzden ters işaretli)' : ''}
Okuma: Gx = ${gx} mT/m, T_oku = ${Tr} ms, N = ${N} → dwell = ${(dwell * 1e3).toFixed(1)} µs, Δkx = γ̄·Gx·dwell = ${dkx.toFixed(2)} 1/m → FOVx = 1/Δkx = ${(1e3 / dkx).toFixed(0)} mm, kx,max = ${kxmax.toFixed(1)} 1/m
Prephaser alanı = ½ okuma alanı = ${(Gpre * tPE).toFixed(2)} mT/m·ms (${Gpre.toFixed(2)} mT/m × ${tPE} ms)  → kx(TE) = ${kxEchoNum.toFixed(2)} 1/m (analitik 0) ${Math.abs(kxEchoNum) < 0.05 * kxmax ? '✔ echo anında kx = 0' : '⚠'}
Faz kodlama: satır n = ${n} → ky = (n − N/2)/FOV = ${ky.toFixed(2)} 1/m, Gy = ky/(γ̄·τ_PE) = ${Gy.toFixed(3)} mT/m (τ_PE = ${tPE} ms)${se ? ' (180° öncesi −Gy uygulanır → echo anında +ky)' : ' ; okuma sonrası rewinder −Gy ile ky → 0'}
Seçilen ADC örneği i = ${samp.get()}: t = ${tS.toFixed(2)} ms, (kx, ky) = (${kxS.toFixed(2)}, ${ky.toFixed(2)}) 1/m ;  Gz → kz (dilim seçimi, rephaser kz'yi sıfırlar; grafikte gösterilmez)
TE_min = ${TEmin.toFixed(1)} ms ${te < TEmin ? '⚠ TE < TE_min: darbeler çakışıyor' : '✔'} ;  TR_min = ${TRmin.toFixed(1)} ms ${tr < TRmin ? '⚠ TR < TR_min: okuma bir sonraki TR\'a taşar' : '✔'}${se ? '' : ` ;  α = ${al}°: TR ≪ T₁ için Ernst açısı ile sinyal en yüksek (bkz. contrast)`}`); };
    draw(); return {};
  });

  /* =====================================================================
   * trajectory — k‑space doldurma sırası (animasyon) + Gx(t), Gy(t) dalga formları
   * data-params: type ('linear'|'sequential'|'centric'|'reverse'|'radial'|'spiral'|'epi'), N (8–64), speed (1–200), running (bool)
   * ===================================================================== */
  mrsim.register('trajectory', (root, p) => {
    const { ctrl, view, info } = UI.panel(root);
    const typeSel = UI.select(ctrl, 'Yörünge', [{ value: 'linear', label: 'Cartesian – linear (−ky,max → +ky,max)' }, { value: 'sequential', label: 'Cartesian – ardışık/segmentli (çift, sonra tek satırlar)' }, { value: 'centric', label: 'Cartesian – centric (merkezden dışa)' }, { value: 'reverse', label: 'Cartesian – reverse‑centric (dıştan merkeze)' }, { value: 'radial', label: 'Radyal (spoke)' }, { value: 'spiral', label: 'Spiral (tek shot)' }, { value: 'epi', label: 'EPI – blipped (tek shot)' }], p.type ?? 'linear', () => rebuild());
    const Nl = UI.slider(ctrl, { label: 'Satır / spoke sayısı N', min: 8, max: 64, step: 2, value: p.N ?? 32 }, () => rebuild());
    const speed = UI.slider(ctrl, { label: 'Hız (örnek/kare)', min: 1, max: 200, step: 1, value: p.speed ?? 12 });
    const running = UI.toggle(ctrl, 'Oynat', p.running ?? true); UI.button(ctrl, 'Baştan ▶', () => { pos = 0; }); UI.button(ctrl, 'Sona ⏭', () => { pos = seq.length; });
    const cv = UI.canvas(view, 320, 320); const plG = UI.plotDiv(view, 320); const rd = UI.readout(info, '');
    let seq = [], gx = [], gy = [], tAx = [], shots = 0, pos = 0, center = null, lastPlot = 0;
    const build = () => {
      const n = Nl.get(), type = typeSel.get(); const pts = []; let shot = 0, tt = 0;
      const seg = (from, to, m, adc) => { for (let i = 0; i < m; i++) { const f = (i + 1) / m; pts.push({ kx: from[0] + (to[0] - from[0]) * f, ky: from[1] + (to[1] - from[1]) * f, adc, shot, t: tt++ }); } };
      const newShot = () => { if (pts.length) tt += 3; shot++; }; // 3 zaman birimi: yeni RF uyarması, k = 0'a döner
      const kyOf = (j) => (j - n / 2) / (n / 2);
      if (['linear', 'sequential', 'centric', 'reverse'].includes(type)) {
        let order = M.range(n);
        if (type === 'sequential') order = [...order.filter(j => j % 2 === 0), ...order.filter(j => j % 2 === 1)];
        if (type === 'centric') order.sort((a, b) => Math.abs(kyOf(a)) - Math.abs(kyOf(b)) || a - b);
        if (type === 'reverse') order.sort((a, b) => Math.abs(kyOf(b)) - Math.abs(kyOf(a)) || a - b);
        for (const j of order) { newShot(); const ky = kyOf(j); seg([0, 0], [-1, ky], 4, false); seg([-1, ky], [1, ky], n, true); }
      } else if (type === 'radial') {
        for (let j = 0; j < n; j++) { newShot(); const th = j * Math.PI / n, d = [Math.cos(th), Math.sin(th)]; seg([0, 0], [-d[0], -d[1]], 4, false); seg([-d[0], -d[1]], d, n, true); }
      } else if (type === 'spiral') {
        newShot(); const m = n * n / 2; for (let i = 0; i < m; i++) { const tau = (i + 1) / m, ph = 2 * Math.PI * (n / 2) * tau; pts.push({ kx: tau * Math.cos(ph), ky: tau * Math.sin(ph), adc: true, shot, t: tt++ }); }
      } else { // epi
        newShot(); seg([0, 0], [-1, kyOf(0)], 4, false);
        for (let j = 0; j < n; j++) { const ky = kyOf(j), d = j % 2 === 0 ? 1 : -1; seg([-d, ky], [d, ky], n, true); if (j < n - 1) seg([d, ky], [d, kyOf(j + 1)], 1, false); }
      }
      seq = pts; shots = shot; const T = tt; gx = new Array(T).fill(null); gy = new Array(T).fill(null); tAx = M.range(T);
      for (let i = 0; i < pts.length; i++) { const q = pts[i], prev = (i > 0 && pts[i - 1].shot === q.shot) ? pts[i - 1] : { kx: 0, ky: 0 }; gx[q.t] = q.kx - prev.kx; gy[q.t] = q.ky - prev.ky; }
      center = pts.find(q => q.adc && Math.hypot(q.kx, q.ky) <= 1 / n + 1e-9) || null;
    };
    const rebuild = () => { build(); pos = 0; plot(true); };
    const P = (kx, ky) => [160 + kx * 140, 160 - ky * 140];
    const drawCv = () => { const c = cv.getContext('2d'); c.clearRect(0, 0, 320, 320); const n = Nl.get();
      c.strokeStyle = '#bbb'; c.lineWidth = 1; c.strokeRect(20, 20, 280, 280); c.setLineDash([3, 3]); c.beginPath(); c.moveTo(20, 160); c.lineTo(300, 160); c.moveTo(160, 20); c.lineTo(160, 300); c.stroke(); c.setLineDash([]);
      c.fillStyle = '#888'; c.font = '12px sans-serif'; c.fillText('kx', 302, 164); c.fillText('ky', 152, 16);
      const upto = Math.min(Math.floor(pos), seq.length); const bigDots = n <= 24;
      for (let i = 0; i < upto; i++) { const q = seq[i]; const prev = (i > 0 && seq[i - 1].shot === q.shot) ? seq[i - 1] : { kx: 0, ky: 0 }; const a = P(prev.kx, prev.ky), b = P(q.kx, q.ky);
        c.strokeStyle = q.adc ? K.Mx : 'rgba(120,120,120,.6)'; c.lineWidth = q.adc ? 2 : 1; c.setLineDash(q.adc ? [] : [2, 3]); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
        if (q.adc && bigDots) { c.fillStyle = K.Mx; c.fillRect(b[0] - 1.5, b[1] - 1.5, 3, 3); } }
      c.setLineDash([]);
      if (upto > 0) { const q = seq[upto - 1], b = P(q.kx, q.ky); c.fillStyle = K.M; c.beginPath(); c.arc(b[0], b[1], 5, 0, 2 * Math.PI); c.fill(); c.fillStyle = '#444'; c.fillText(`shot ${q.shot}/${shots}  t=${q.t}`, 24, 314); }
      if (center) { const b = P(center.kx, center.ky); c.strokeStyle = K.My; c.lineWidth = 2; c.beginPath(); c.arc(b[0], b[1], 8, 0, 2 * Math.PI); c.stroke(); } };
    const plot = (force) => { const now = performance.now(); if (!force && now - lastPlot < 150) return; lastPlot = now;
      const upto = Math.min(Math.floor(pos), seq.length); const tCur = upto > 0 ? seq[upto - 1].t : 0;
      UI.plot(plG, [{ x: tAx, y: gx, name: 'Gx ∝ dkx/dt', line: { color: K.Mx } }, { x: tAx, y: gy, name: 'Gy ∝ dky/dt', line: { color: K.My } }],
        { title: 'Gradient dalga formları (k türevi)', xaxis: { title: 't (örnek birimi; boşluk = yeni RF uyarması)' }, yaxis: { title: 'G (Δk/örnek, kmax=1)' }, shapes: [{ type: 'line', x0: tCur, x1: tCur, y0: 0, y1: 1, yref: 'paper', line: { color: K.M, width: 1.5, dash: 'dash' } }], legend: { orientation: 'h', y: 1.02, yanchor: 'bottom' }, margin: { l: 55, r: 10, t: 68, b: 45 } }); };
    const readout = () => { const n = Nl.get(), type = typeSel.get(), upto = Math.min(Math.floor(pos), seq.length), adcDone = seq.slice(0, upto).filter(q => q.adc).length;
      const single = type === 'spiral' || type === 'epi'; const T = tAx.length;
      const when = center ? `${single ? 'tek shot içinde' : 'shot #' + center.shot + '/' + shots}, t = ${center.t} (toplam sürenin %${(100 * center.t / T).toFixed(0)}'i)` : '—';
      const expl = { linear: 'merkez satır dizinin ortasında (t ≈ %50): geçici (transient) sinyal sönmüş, steady‑state kontrastı; ilk satırlardaki yüksek sinyal dış k‑space\'e gider → hafif kenar vurgusu',
        sequential: 'segmentli sıra: merkez ilk segmentin ortasında; iki segment arasında sinyal farkı varsa (T2/geçici durum) k‑space\'te satır‑satır modülasyon → ghost benzeri artefakt',
        centric: 'merkez ilk alınır (t ≈ 0): görüntü kontrastı hazırlık anındaki sinyali yansıtır (IR/MP‑RAGE\'de T1 kontrastı en yüksek); geçici sinyal sönümü kenarlara gider → bulanma',
        reverse: 'merkez en son alınır (t ≈ %100): kontrast steady‑state; kenarlar geçici sinyalle → keskinlik/ringing değişir; hazırlık darbesinin etkisi kaybolur',
        radial: 'her spoke merkezden geçer: merkez her TR\'da yeniden örneklenir → harekete dayanıklı, kontrast tüm shot\'ların ortalaması; Fourier dilim teoremi ile projeksiyona eşdeğer',
        spiral: 'tek uyarma; merkez t = 0\'da (en yüksek sinyal, T2* sönümü kenarlarda → bulanma); dalga formları sinüzoidal, genlik dışa doğru artar',
        epi: 'tek uyarma; merkez satır t ≈ %50\'de (etkin TE = N·ESP/2); T2* sönümü satırdan satıra → PE yönünde bulanma; ters yönlü okuma → N/2 ghost riski' }[type];
      rd.set(`k(t) = γ̄ ∫G dt   ⇒   G(t) = (1/γ̄) dk/dt : gradient dalga formu = yörüngenin zaman türevi (sağ grafik). Prephaser (kesikli): ADC kapalı; okuma (kırmızı): ADC açık.
${type}: N = ${n}, ${shots} uyarma (shot), ${seq.filter(q => q.adc).length} ADC örneği, toplam ${T} zaman birimi · ilerleme: ${adcDone} örnek, ${upto > 0 ? 'shot ' + seq[upto - 1].shot : '—'}
k‑space MERKEZİ (|k| ≤ Δk/2, yeşil halka) alınma anı: ${when}
Kontrastla ilişki: merkez satır alınırken sinyal ne ise görüntü kontrastı odur → ${expl}`); };
    build(); plot(true);
    const anim = mrsim.animate((dt) => { if (running.get() && pos < seq.length) { pos = Math.min(pos + speed.get() * dt * 60, seq.length); plot(false); } drawCv(); readout(); });
    return { anim, build };
  });

  /* =====================================================================
   * epi — Echo spacing, T2* satır‑satır sönüm, Δf off‑resonance kayması, tek/çift echo faz hatası → N/2 ghost
   * data-params: N (32|64), ESP (ms), T2s (ms), df (Hz), phi (φ_e, °), dk (tek/çift kx kayması, örnek), FOV (mm)
   * ===================================================================== */
  mrsim.register('epi', (root, p) => {
    const { ctrl, view, info } = UI.panel(root);
    const Nsel = UI.select(ctrl, 'Matris N', [32, 64], p.N ?? 64, () => { cache = {}; draw(); });
    const ESP = UI.slider(ctrl, { label: 'Echo spacing ESP', min: 0.2, max: 3, step: 0.05, value: p.ESP ?? 0.8, unit: 'ms' }, () => draw());
    const T2s = UI.slider(ctrl, { label: 'T₂*', min: 5, max: 200, step: 1, value: p.T2s ?? 50, unit: 'ms' }, () => draw());
    const df = UI.slider(ctrl, { label: 'Off‑resonance Δf (B₀ inhomojenliği)', min: -100, max: 100, step: 1, value: p.df ?? 0, unit: 'Hz' }, () => draw());
    const phi = UI.slider(ctrl, { label: 'Tek/çift echo faz hatası φ_e', min: 0, max: 90, step: 1, value: p.phi ?? 0, unit: '°' }, () => draw());
    const dk = UI.slider(ctrl, { label: 'Tek/çift echo kx kayması δk', min: 0, max: 2, step: 0.1, value: p.dk ?? 0, unit: 'örnek' }, () => draw());
    const FOV = p.FOV ?? 240;
    const imgRef = imgBox(view, 'Referans |ρ|', 170); const imgOut = imgBox(view, 'EPI görüntüsü |IFFT{S′}|', 230); const imgK = imgBox(view, 'Modüle k‑space log|S′|', 170);
    const plW = UI.plotDiv(view, 250); const rd = UI.readout(info, '');
    let cache = {};
    const draw = () => {
      const N = +Nsel.get(); if (!cache.rho) { const maps = M.phantomMaps(N); cache.rho = maps.rho; cache.mask = maps.labels; const [R, I] = M.fft2c(maps.rho, M.zeros2(N)); cache.KR = R; cache.KI = I; imgRef.draw(maps.rho, { zmin: 0, zmax: 1 }); }
      const t0 = performance.now(), esp = ESP.get(), t2 = T2s.get(), f = df.get(), ph = M.rad(phi.get()), d = dk.get();
      /* satır k (echo k) zamanı t_k = k·ESP; w_k = e^{−t_k/T2*} · e^{i2πΔf t_k} · e^{±iφ_e}; ayrıca tek satırlarda kx kayması → e^{∓i2πδk·kx/N} */
      const R = M.zeros2(N), I = M.zeros2(N), amp = [], phs = [];
      for (let k = 0; k < N; k++) { const tk = k * esp, a = Math.exp(-tk / t2), sgn = k % 2 === 0 ? 1 : -1, th = 2 * Math.PI * f * tk * 1e-3 + sgn * ph; amp.push(a); phs.push(th);
        for (let x = 0; x < N; x++) { const thx = th - sgn * 2 * Math.PI * d * (x - N / 2) / N, cr = a * Math.cos(thx), ci = a * Math.sin(thx), sr = cache.KR[k][x], si = cache.KI[k][x]; R[k][x] = sr * cr - si * ci; I[k][x] = sr * ci + si * cr; } }
      const [ir, ii] = M.ifft2c(R, I); const img = M.mag2(ir, ii); const ms = performance.now() - t0;
      imgOut.draw(img, { zmin: 0, zmax: 1 }); imgK.draw(M.mag2(R, I), { log: true });
      UI.plot(plW, [{ x: M.range(N), y: amp, name: '|w_k| = e^{−k·ESP/T₂*}', line: { color: K.Mx, width: 2 } }, { x: M.range(N), y: phs.map(v => v / Math.PI), name: 'arg(w_k)/π', line: { color: K.Mz }, yaxis: 'y2' }],
        { title: 'Satır ağırlıkları w_k (k = echo sırası)', xaxis: { title: 'k (satır / echo no.)' }, yaxis: { title: '|w_k|', range: [0, 1.05] }, yaxis2: { title: 'faz/π', overlaying: 'y', side: 'right', showgrid: false }, margin: { l: 50, r: 50, t: 30, b: 40 } });
      /* sayısal kontroller */
      const cen = (z) => { let s = 0, w = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = z[y][x] ** 2; s += y * v; w += v; } return s / w; };
      const shiftPred = f * N * esp * 1e-3, shiftMeas = cen(img) - cen(cache.rho);
      const e = Math.max(1, Math.floor(N / 20)); let g = 0, gn = 0, mn = 0, mnn = 0; const cx0 = Math.round(N / 2 - 0.5 * N / 2), cx1 = Math.round(N / 2 + 0.5 * N / 2);
      for (let x = cx0; x < cx1; x++) { for (let y = 0; y < e; y++) { g += img[y][x] + img[N - 1 - y][x]; gn += 2; } for (let y = N / 2 - 2; y < N / 2 + 2; y++) { mn += img[y][x]; mnn++; } }
      const ghostMeas = (g / gn) / Math.max(mn / mnn, 1e-9), ghostPred = Math.tan(ph);
      rd.set(`Tek uyarma, ${N} echo: satır k, t_k = k·ESP → S′(k,kx) = S(k,kx) · e^{−t_k/T₂*} · e^{i2πΔf·t_k} · e^{±iφ_e}   (± : çift/tek echo)   → görüntü = IFFT₂{S′}   · süre ${ms.toFixed(0)} ms
Zamanlama: toplam okuma N·ESP = ${(N * esp).toFixed(1)} ms, etkin TE = N·ESP/2 = ${(N * esp / 2).toFixed(1)} ms, N·ESP/T₂* = ${(N * esp / t2).toFixed(2)} ${N * esp / t2 > 1 ? '⚠ > 1: PE yönünde belirgin bulanma (T₂* filtresi PE‑PSF\'yi genişletir)' : '(< 1: sönüm ılımlı)'}
Off‑resonance: PE yönünde piksel bant genişliği = 1/(N·ESP) = ${(1e3 / (N * esp)).toFixed(1)} Hz/piksel → kayma Δy = Δf·N·ESP = ${shiftPred.toFixed(2)} piksel = ${(shiftPred * FOV / N).toFixed(1)} mm (FOV ${FOV} mm)   |  ölçülen ağırlık‑merkezi kayması = ${(-shiftMeas).toFixed(2)} piksel ${Math.abs(Math.abs(shiftMeas) - Math.abs(shiftPred)) < 0.5 + 0.1 * Math.abs(shiftPred) ? '✔' : '(ghost/T₂* ile karışık)'}
   Okuma yönünde aynı Δf yalnızca Δf·dwell·N ≈ ${(f * esp / N * 1e-3 * N).toFixed(3)} piksel kaydırır (dwell ≈ ESP/N) → distortion EPI'de PE yönündedir.
N/2 ghost: w_k = cos φ_e ± i sin φ_e → görüntü = cos φ_e·ρ(y) + i sin φ_e·ρ(y − N/2)  ⇒ ghost/ana = tan φ_e = ${ghostPred.toFixed(3)}   |  ölçülen (kenar/merkez oranı) = ${ghostMeas.toFixed(3)}${d > 0 ? ' ; δk ≠ 0: doğrusal faz → ghost genliği x boyunca değişir' : ''}`); };
    draw(); return {};
  });

  /* =====================================================================
   * pipeline — sentetik ham veri → DC offset → faz düzeltme → prewhitening → coil IFFT → SoS → yoğunluk düzeltme → |I|
   * data-params: N (64), sigma (görüntü birimi gürültü, 0.05), dc (DC offset, görüntü birimi, 3), phi0 (global faz °, 40), phiE (tek satır fazı °, 25),
   *              dcRemove, phaseCorr, prewhite, combine, intensity, magnitude (bool, hepsi true)
   * ===================================================================== */
  mrsim.register('pipeline', (root, p) => {
    const { ctrl, view, info } = UI.panel(root);
    const N = p.N ?? 64; const maps = M.phantomMaps(N), rho = maps.rho;
    const sigma = UI.slider(ctrl, { label: 'Gürültü σ (görüntü birimi)', min: 0, max: 0.3, step: 0.01, value: p.sigma ?? 0.05 }, () => gen());
    const dcv = UI.slider(ctrl, { label: 'DC offset', min: 0, max: 10, step: 0.5, value: p.dc ?? 3 }, () => gen());
    const phi0 = UI.slider(ctrl, { label: 'Global alıcı fazı φ₀', min: 0, max: 180, step: 5, value: p.phi0 ?? 40, unit: '°' }, () => gen());
    const phiE = UI.slider(ctrl, { label: 'Tek satır faz hatası φ_e', min: 0, max: 90, step: 1, value: p.phiE ?? 25, unit: '°' }, () => gen());
    UI.button(ctrl, 'Yeni gürültü', () => gen());
    const tDC = UI.toggle(ctrl, '1 · DC offset kaldır', p.dcRemove ?? true, () => proc());
    const tPh = UI.toggle(ctrl, '2 · Faz düzeltme (φ₀, tek/çift satır)', p.phaseCorr ?? true, () => proc());
    const tPW = UI.toggle(ctrl, '3 · Gürültü prewhitening (1/σ_c)', p.prewhite ?? true, () => proc());
    const tCo = UI.toggle(ctrl, '5 · Coil birleştirme (SoS)', p.combine ?? true, () => proc());
    const tIn = UI.toggle(ctrl, '6 · Yoğunluk düzeltme (÷√ΣS²)', p.intensity ?? true, () => proc());
    const tMg = UI.toggle(ctrl, '7 · Büyüklük |I| (kapalı: Re I)', p.magnitude ?? true, () => proc());
    const imgK = imgBox(view, 'Ham k‑space log|S₁|', 140); const imgC1 = imgBox(view, 'Coil 1: |I₁| (4 · IFFT)', 140); const imgC2 = imgBox(view, 'Coil 2: |I₂|', 140);
    const imgS = imgBox(view, 'Hassasiyet √(S₁²+S₂²)', 140); const imgOut = imgBox(view, 'Sonuç', 240); const rd = UI.readout(info, '');
    /* coil hassasiyet haritaları: sol / sağ */
    const S = [0, 1].map(ci => M.range(N).map(y => M.range(N).map(x => { const X = (x - N / 2) / (N / 2), Y = (y - N / 2) / (N / 2); return Math.exp(-((X + (ci ? -1 : 1)) ** 2 + 0.5 * Y * Y) / 1.6); })));
    const sigC = [1, 3]; // coil 2 üç kat gürültülü
    imgS.draw(S[0].map((r, y) => r.map((v, x) => Math.hypot(v, S[1][y][x]))), { zmin: 0 });
    let raw = [];
    const gen = () => { const sk = sigma.get() * N, ph0 = M.rad(phi0.get()), phe = M.rad(phiE.get());
      raw = S.map((Sc, ci) => { const [R, I] = M.fft2c(rho.map((r, y) => r.map((v, x) => v * Sc[y][x])), M.zeros2(N));
        for (let k = 0; k < N; k++) { const th = ph0 + (k % 2 ? phe : 0), cr = Math.cos(th), si = Math.sin(th);
          for (let x = 0; x < N; x++) { const a = R[k][x], b = I[k][x]; R[k][x] = a * cr - b * si + dcv.get() + sk * sigC[ci] * M.gaussian(); I[k][x] = a * si + b * cr + sk * sigC[ci] * M.gaussian(); } }
        return { R, I }; });
      imgK.draw(M.mag2(raw[0].R, raw[0].I), { log: true }); proc(); };
    const corners = (R, I) => { let s1 = 0, s2 = 0, ss = 0, n = 0; const m = Math.max(4, N / 8);
      for (const [y0, x0] of [[0, 0], [0, N - m], [N - m, 0], [N - m, N - m]]) for (let y = y0; y < y0 + m; y++) for (let x = x0; x < x0 + m; x++) { s1 += R[y][x]; s2 += I[y][x]; ss += R[y][x] ** 2 + I[y][x] ** 2; n++; }
      const mr = s1 / n, mi = s2 / n; return { mr, mi, sigma: Math.sqrt(Math.max(ss / n - mr * mr - mi * mi, 1e-12) / 2) }; };
    const proc = () => { const t0 = performance.now(); const ph0 = M.rad(phi0.get()), phe = M.rad(phiE.get());
      const est = raw.map(d => corners(d.R, d.I));
      const data = raw.map((d, ci) => { const R = d.R.map(r => r.slice()), I = d.I.map(r => r.slice());
        if (tDC.get()) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { R[y][x] -= est[ci].mr; I[y][x] -= est[ci].mi; }
        if (tPh.get()) for (let k = 0; k < N; k++) { const th = -(ph0 + (k % 2 ? phe : 0)), cr = Math.cos(th), si = Math.sin(th); for (let x = 0; x < N; x++) { const a = R[k][x], b = I[k][x]; R[k][x] = a * cr - b * si; I[k][x] = a * si + b * cr; } }
        return { R, I }; });
      const w = est.map(e => tPW.get() ? 1 / e.sigma : 1);
      const imgs = data.map(d => M.ifft2c(d.R, d.I));
      imgC1.draw(M.mag2(...imgs[0]), { zmin: 0 }); imgC2.draw(M.mag2(...imgs[1]), { zmin: 0 });
      let out = M.zeros2(N); const comb = tCo.get();
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        let v;
        if (comb) v = Math.sqrt(imgs.reduce((s, im, ci) => s + (w[ci] ** 2) * (im[0][y][x] ** 2 + im[1][y][x] ** 2), 0));
        else v = tMg.get() ? w[0] * Math.hypot(imgs[0][0][y][x], imgs[0][1][y][x]) : w[0] * imgs[0][0][y][x];
        if (tIn.get()) { const corr = comb ? Math.sqrt(S.reduce((s, Sc, ci) => s + (w[ci] * Sc[y][x]) ** 2, 0)) : w[0] * S[0][y][x]; v /= corr + 0.08 * (comb ? Math.hypot(w[0], w[1]) : w[0]); }
        out[y][x] = v; }
      const mx = M.max2(out.map(r => r.map(Math.abs))); out = out.map(r => r.map(v => v / mx)); imgOut.draw(out, { zmin: 0, zmax: 1 });
      /* ölçümler: SNR = ortalama(nesne) / std(arka plan köşeleri), DC spike, ghost */
      let so = 0, no = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (maps.labels[y][x] > 0) { so += out[y][x]; no++; }
      let sb = 0, sb2 = 0, nb = 0; const m = N / 8; for (const [y0, x0] of [[0, 0], [0, N - m], [N - m, 0], [N - m, N - m]]) for (let y = y0; y < y0 + m; y++) for (let x = x0; x < x0 + m; x++) { sb += out[y][x]; sb2 += out[y][x] ** 2; nb++; }
      const bgStd = Math.sqrt(Math.max(sb2 / nb - (sb / nb) ** 2, 1e-12)), snr = (so / no) / bgStd; const spike = out[N / 2][N / 2];
      let gh = 0, gn = 0; for (let x = N / 4; x < 3 * N / 4; x++) for (let y = 0; y < 3; y++) { gh += out[y][x] + out[N - 1 - y][x]; gn += 2; }
      const ms = performance.now() - t0;
      rd.set(`Ham veri: S_c(k) = FFT₂{ρ·S_c} · e^{i(φ₀ + φ_e·[k tek])} + DC + n_c ,  σ₂ = 3σ₁ (coil 2 gürültülü) · N = ${N} · işlem ${ms.toFixed(0)} ms
1 DC offset: ${tDC.get() ? `✔ köşe ortalaması (${est[0].mr.toFixed(2)} + i${est[0].mi.toFixed(2)}) çıkarıldı → merkez pikseldeki DC spike gitti` : `✗ atlandı → k‑space'e eklenen sabit, IFFT'de merkez piksele delta: I(N/2,N/2) = ${spike.toFixed(2)} (normalize edilince görüntü kararır)`}
2 Faz düzeltme: ${tPh.get() ? '✔ e^{−iφ₀} ve tek satırlarda e^{−iφ_e} → N/2 ghost gitti; φ₀ yalnız Re/Im bileşenlerini etkiler, |I| için gereksiz' : `✗ atlandı → tek/çift satır fazı → N/2 ghost (kenar/ana ≈ tan φ_e = ${Math.tan(phe).toFixed(2)}; ölçülen kenar ort. ${(gh / gn).toFixed(3)}); φ₀ = ${phi0.get()}° → Re I, cos φ₀ = ${Math.cos(ph0).toFixed(2)} ile küçülür`}
3 Prewhitening: σ̂₁ = ${est[0].sigma.toFixed(2)}, σ̂₂ = ${est[1].sigma.toFixed(2)} (k‑space köşelerinden) ${tPW.get() ? '✔ her coil 1/σ̂_c ile ölçeklendi → SoS içinde gürültülü coil ağırlığı düşer (SNR ↑)' : '✗ atlandı → gürültülü coil 2 eşit ağırlıkla girer (SNR ↓)'}  (SoS'ta w_c = 1/σ̂_c)
4 Coil‑coil IFFT₂ (ifft2c) → I_c(x,y) = ρ·S_c + gürültü      5 Birleştirme: ${tCo.get() ? '✔ SoS = √Σ(w_c|I_c|)² → her iki tarafta sinyal' : '✗ yalnız coil 1 → sağ taraf karanlık (hassasiyet düşüşü)'}
6 Yoğunluk düzeltme: ${tIn.get() ? '✔ ÷ √Σ(w_c S_c)² → düz profil (bias field kaldırıldı)' : '✗ atlandı → coil profili (kenarlarda parlaklık/karanlık) kalır'}      7 ${tCo.get() ? 'SoS zaten büyüklük' : tMg.get() ? '✔ |I|' : '✗ Re I: faz hatası varsa sinyal kaybı / negatif bölgeler (sıfıra kırpıldı)'}
Sonuç SNR = ort(nesne)/std(arka plan) = ${snr.toFixed(1)}`); };
    gen(); return { gen, proc };
  });
})(window.mrsim);
