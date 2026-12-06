/* mrsim çekirdek simülasyonları: phasor, vec3, ode, zeeman, precession, ensemble, rf, bloch, relax, fid */
(function (mrsim) {
  'use strict';
  const { ui: UI, math: M, C, colors: K } = mrsim;

  /* ===== phasor: e^{iθ} birim çember ===== */
  mrsim.register('phasor', (root, p) => {
    const { ctrl, view, info } = UI.panel(root);
    const f = UI.slider(ctrl, { label: 'Frekans f', min: 0.1, max: 2, step: 0.05, value: p.f ?? 0.5, unit: 'Hz' });
    const A = UI.slider(ctrl, { label: 'Genlik A', min: 0.2, max: 1, step: 0.05, value: p.A ?? 1 });
    const phi0 = UI.slider(ctrl, { label: 'Başlangıç fazı φ₀', min: -180, max: 180, step: 5, value: p.phi0 ?? 0, unit: '°' });
    const run = UI.toggle(ctrl, 'Animasyon', true);
    const cv = UI.canvas(view, 260, 260); const pl = UI.plotDiv(view, 260); const rd = UI.readout(info, '');
    let t = 0; const XMAX = 5;   // zaman ekseni sabit 0–5 s (otomatik ölçek kaymasın)
    const draw = () => { const c = cv.getContext('2d'), R = 100, cx = 130, cy = 130; c.clearRect(0, 0, 260, 260);
      const ff = f.get(), nP = Math.floor(XMAX * ff), Tw = nP >= 1 ? nP / ff : 1 / ff, xr = Math.max(XMAX, Tw), T = M.linspace(0, xr, 500), tm = t % Tw;  // işaretçi tam periyot sonunda başa sarar
      c.strokeStyle = '#bbb'; c.beginPath(); c.arc(cx, cy, R, 0, 2 * Math.PI); c.stroke(); c.beginPath(); c.moveTo(cx - 120, cy); c.lineTo(cx + 120, cy); c.moveTo(cx, cy - 120); c.lineTo(cx, cy + 120); c.stroke();
      const th = 2 * Math.PI * f.get() * t + M.rad(phi0.get()); const x = A.get() * R * Math.cos(th), y = A.get() * R * Math.sin(th);
      c.strokeStyle = K.M; c.lineWidth = 3; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + x, cy - y); c.stroke(); c.lineWidth = 1;
      c.strokeStyle = K.Mx; c.setLineDash([4, 3]); c.beginPath(); c.moveTo(cx + x, cy - y); c.lineTo(cx + x, cy); c.stroke();
      c.strokeStyle = K.My; c.beginPath(); c.moveTo(cx + x, cy - y); c.lineTo(cx, cy - y); c.stroke(); c.setLineDash([]);
      c.fillStyle = '#666'; c.font = '12px sans-serif'; c.fillText('Re (cos)', cx + 70, cy + 14); c.fillText('Im (sin)', cx + 4, cy - 108);
      c.fillStyle = K.M; c.fillText(`θ = ${M.deg(th % (2 * Math.PI)).toFixed(0)}°`, 8, 16);
      const re = T.map(tt => A.get() * Math.cos(2 * Math.PI * f.get() * tt + M.rad(phi0.get()))), im = T.map(tt => A.get() * Math.sin(2 * Math.PI * f.get() * tt + M.rad(phi0.get())));
      UI.plot(pl, [{ x: T, y: re, name: 'Re = A cos(ωt+φ₀)', line: { color: K.Mx } }, { x: T, y: im, name: 'Im = A sin(ωt+φ₀)', line: { color: K.My } },
        { x: [tm], y: [A.get() * Math.cos(th)], mode: 'markers', marker: { color: K.Mx, size: 9 }, showlegend: false }, { x: [tm], y: [A.get() * Math.sin(th)], mode: 'markers', marker: { color: K.My, size: 9 }, showlegend: false }],
        { xaxis: { title: 't (s)', range: [0, xr], autorange: false }, yaxis: { range: [-1.1, 1.1] } });
      rd.set(`z(t) = A e^{i(ωt+φ₀)} = ${(A.get() * Math.cos(th)).toFixed(3)} + i·${(A.get() * Math.sin(th)).toFixed(3)}   |z| = ${A.get()}   ω = 2πf = ${(2 * Math.PI * f.get()).toFixed(3)} rad/s`); };
    const anim = mrsim.animate((dt) => { if (run.get()) { t += dt; draw(); } }); draw();
    return { anim };
  });

  /* ===== vec3: vektörler, nokta/çapraz çarpım ===== */
  mrsim.register('vec3', (root, p) => {
    const { ctrl, view, info } = UI.panel(root);
    const a = [UI.slider(ctrl, { label: 'aₓ', min: -1, max: 1, step: 0.1, value: p.a?.[0] ?? 1 }, () => draw()), UI.slider(ctrl, { label: 'a_y', min: -1, max: 1, step: 0.1, value: p.a?.[1] ?? 0 }, () => draw()), UI.slider(ctrl, { label: 'a_z', min: -1, max: 1, step: 0.1, value: p.a?.[2] ?? 0 }, () => draw())];
    const b = [UI.slider(ctrl, { label: 'bₓ', min: -1, max: 1, step: 0.1, value: p.b?.[0] ?? 0 }, () => draw()), UI.slider(ctrl, { label: 'b_y', min: -1, max: 1, step: 0.1, value: p.b?.[1] ?? 1 }, () => draw()), UI.slider(ctrl, { label: 'b_z', min: -1, max: 1, step: 0.1, value: p.b?.[2] ?? 0 }, () => draw())];
    const showCross = UI.toggle(ctrl, 'a × b göster', p.cross ?? true, () => draw()); const showSum = UI.toggle(ctrl, 'a + b göster', false, () => draw());
    const cv = UI.canvas(view, 420, 360); const c3 = new mrsim.Canvas3D(cv, { zoom: 0.3 }); const rd = UI.readout(info, '');
    const draw = () => { const A = a.map(s => s.get()), B = b.map(s => s.get()); c3.clear(); c3.axes(1.3); c3.arrow([0, 0, 0], A, K.Mx, 3, 'a'); c3.arrow([0, 0, 0], B, K.Mz, 3, 'b');
      const X = M.cross(A, B); if (showCross.get()) c3.arrow([0, 0, 0], X, K.My, 3, 'a×b'); if (showSum.get()) { c3.arrow([0, 0, 0], M.add(A, B), K.M, 2, 'a+b'); c3.line(A, M.add(A, B), K.Mz, 1, [3, 3]); c3.line(B, M.add(A, B), K.Mx, 1, [3, 3]); }
      const na = M.norm(A), nb = M.norm(B), d = M.dot(A, B), ang = na * nb > 0 ? M.deg(Math.acos(M.clamp(d / (na * nb), -1, 1))) : 0;
      rd.set(`|a| = ${na.toFixed(3)}  |b| = ${nb.toFixed(3)}  a·b = ${d.toFixed(3)} = |a||b|cosθ  →  θ = ${ang.toFixed(1)}°\na×b = (${X.map(v => v.toFixed(2)).join(', ')})  |a×b| = ${M.norm(X).toFixed(3)} = |a||b|sinθ ✔ (${(na * nb * Math.sin(M.rad(ang))).toFixed(3)})`); };
    c3.onRotate = draw; draw(); return {};
  });

  /* ===== ode: üstel azalma, Euler vs RK4 ===== */
  mrsim.register('ode', (root, p) => {
    const { ctrl, view, info } = UI.panel(root);
    const tau = UI.slider(ctrl, { label: 'Zaman sabiti τ', min: 0.2, max: 3, step: 0.1, value: p.tau ?? 1, unit: 's' }, () => draw());
    const h = UI.slider(ctrl, { label: 'Adım h', min: 0.05, max: 1.5, step: 0.05, value: p.h ?? 0.5, unit: 's' }, () => draw());
    const y0 = UI.slider(ctrl, { label: 'y(0)', min: -1, max: 1, step: 0.1, value: p.y0 ?? 1 }, () => draw());
    const yinf = UI.slider(ctrl, { label: 'Hedef y∞', min: -1, max: 1, step: 0.1, value: p.yinf ?? 0 }, () => draw());
    const pl = UI.plotDiv(view, 320); const rd = UI.readout(info, '');
    const draw = () => { const T = 6, f = (t, y) => [-(y[0] - yinf.get()) / tau.get()];
      const te = M.linspace(0, T, 300), ye = te.map(t => yinf.get() + (y0.get() - yinf.get()) * Math.exp(-t / tau.get()));
      const run = (step) => { const ts = [0], ys = [y0.get()]; let y = [y0.get()], t = 0; while (t < T - 1e-9) { y = step(f, t, y, h.get()); t += h.get(); ts.push(t); ys.push(y[0]); } return [ts, ys]; };
      const [tE, yE] = run(M.euler), [tR, yR] = run(M.rk4);
      UI.plot(pl, [{ x: te, y: ye, name: 'Analitik  y∞+(y₀−y∞)e^{−t/τ}', line: { color: K.Mz, width: 3 } }, { x: tE, y: yE, name: 'Euler', mode: 'lines+markers', line: { color: K.Mx } }, { x: tR, y: yR, name: 'RK4', mode: 'lines+markers', line: { color: K.My } }],
        { xaxis: { title: 't (s)' }, yaxis: { title: 'y' } });
      const errE = Math.max(...yE.map((v, i) => Math.abs(v - (yinf.get() + (y0.get() - yinf.get()) * Math.exp(-tE[i] / tau.get()))))), errR = Math.max(...yR.map((v, i) => Math.abs(v - (yinf.get() + (y0.get() - yinf.get()) * Math.exp(-tR[i] / tau.get())))));
      rd.set(`dy/dt = −(y − y∞)/τ.  t=τ'de kalan fark = e^{−1} = %36.8;  h/τ = ${(h.get() / tau.get()).toFixed(2)}${h.get() / tau.get() > 2 ? '  ⚠ Euler kararsız (h > 2τ)' : ''}\nmaks. hata: Euler ${errE.toExponential(2)}   RK4 ${errR.toExponential(2)}`); };
    draw(); return {};
  });

  /* ===== zeeman: enerji seviyeleri, Boltzmann, M0 ===== */
  mrsim.register('zeeman', (root, p) => {
    const { ctrl, view, info } = UI.panel(root);
    const B0 = UI.slider(ctrl, { label: 'B₀', min: 0, max: 11.7, step: 0.1, value: p.B0 ?? 3, unit: 'T' }, () => draw());
    const T = UI.slider(ctrl, { label: 'Sıcaklık T', min: 1, max: 400, step: 1, value: p.T ?? 310, unit: 'K' }, () => draw());
    const pl = UI.plotDiv(view, 300); const rd = UI.readout(info, '');
    const draw = () => { const b = B0.get(); const dE = C.hbar * C.gamma * b; const ratio = Math.exp(-dE / (C.kB * T.get())); const N = 1e6; const nUp = N / (1 + ratio), nDown = N - nUp; const excess = nUp - nDown;
      const Bs = M.linspace(0, 11.7, 50); const E = (s) => Bs.map(bb => s * 0.5 * C.hbar * C.gamma * bb / 1.602e-19 * 1e6); // µeV
      UI.plot(pl, [{ x: Bs, y: E(-1), name: 'E↑ (paralel, m=+½) = −½ħγB₀', line: { color: K.Mz } }, { x: Bs, y: E(+1), name: 'E↓ (antiparalel, m=−½) = +½ħγB₀', line: { color: K.Mx } },
        { x: [b, b], y: [-0.5 * C.hbar * C.gamma * b / 1.602e-19 * 1e6, 0.5 * C.hbar * C.gamma * b / 1.602e-19 * 1e6], mode: 'lines+markers', name: 'ΔE', line: { color: K.M, dash: 'dot' } }],
        { xaxis: { title: 'B₀ (T)' }, yaxis: { title: 'E (µeV)' } });
      rd.set(`ΔE = ħγB₀ = ${dE.toExponential(3)} J = ${(dE / 1.602e-19 * 1e6).toFixed(3)} µeV   →  f₀ = ΔE/h = ${(dE / (2 * Math.PI * C.hbar) / 1e6).toFixed(2)} MHz\nk_B T = ${(C.kB * T.get()).toExponential(3)} J   ΔE/k_BT = ${(dE / (C.kB * T.get())).toExponential(3)}\nN↓/N↑ = e^{−ΔE/k_BT} = ${ratio.toFixed(7)}   →  10⁶ spinde fazla: ${excess.toFixed(1)} spin (${(excess / N * 1e6).toFixed(1)} ppm)\nM₀ ∝ N γ²ħ²B₀/(4k_BT) → B₀ ile doğrusal, T ile ters`); };
    draw(); return {};
  });

  /* ===== precession: tek manyetik moment B0 etrafında ===== */
  mrsim.register('precession', (root, p) => {
    const { ctrl, view, info } = UI.panel(root);
    const B0 = UI.slider(ctrl, { label: 'B₀', min: 0, max: 7, step: 0.1, value: p.B0 ?? 1.5, unit: 'T' });
    const theta = UI.slider(ctrl, { label: 'Açı θ (μ ile B₀)', min: 0, max: 180, step: 0.1, value: p.theta ?? 30, unit: '°' }, () => reset());
    const speed = UI.slider(ctrl, { label: 'Zaman ölçeği', min: 0.05, max: 1, step: 0.05, value: p.speed ?? 0.3, fmt: v => v.toFixed(2) });
    const frame = UI.select(ctrl, 'Çerçeve', [{ value: 'lab', label: 'Laboratuvar' }, { value: 'rot', label: 'Dönen (ω = ω₀)' }], p.frame ?? 'lab');
    const showTorque = UI.toggle(ctrl, 'Tork μ×B göster', p.torque ?? true); const trail = UI.toggle(ctrl, 'İz göster', true);
    UI.button(ctrl, 'Sıfırla', () => reset());
    const cv = UI.canvas(view, 420, 380); const c3 = new mrsim.Canvas3D(cv); const pl = UI.plotDiv(view, 220); const rd = UI.readout(info, '');
    let phi = 0, hist = [], tt = 0, tHist = [], mxHist = [], myHist = [];
    const reset = () => { phi = 0; hist = []; tt = 0; tHist = []; mxHist = []; myHist = []; };
    // Görsel ölçek: gerçek ω0 (ör. 3T'de 128 MHz) çizilemez; slider "1 T → 1 tur/s" gibi ölçeklenir. Gerçek değer readout'ta.
    const step = (dt) => { const w = -C.gamma * B0.get() * 1e-8 * speed.get() * 2; // görsel açısal hız (rad/s)
      const wr = frame.get() === 'rot' ? 0 : w; phi += wr * dt; tt += dt;
      const th = M.rad(theta.get()); const mu = [Math.sin(th) * Math.cos(phi), Math.sin(th) * Math.sin(phi), Math.cos(th)];
      if (trail.get()) { hist.push(mu); if (hist.length > 400) hist.shift(); }
      tHist.push(tt); mxHist.push(mu[0]); myHist.push(mu[1]); if (tHist.length > 600) { tHist.shift(); mxHist.shift(); myHist.shift(); }
      return mu; };
    let mu = step(0);
    const draw = () => { c3.clear(); c3.sphere(1); c3.axes(1.3, { x: frame.get() === 'rot' ? "x'" : 'x', y: frame.get() === 'rot' ? "y'" : 'y', z: 'z' });
      c3.arrow([0, 0, 0], [0, 0, 1.2], K.B0, 4, 'B₀'); c3.circle([0, 0, mu[2]], 'z', Math.hypot(mu[0], mu[1]), '#999', 1, [2, 4]);
      if (trail.get()) c3.path(hist, K.M, 1.5, 0.5); c3.arrow([0, 0, 0], mu, K.M, 3.5, 'μ'); c3.line(mu, [0, 0, mu[2]], K.M, 1, [3, 3]); c3.line(mu, [mu[0], mu[1], 0], K.M, 1, [3, 3]);
      if (showTorque.get()) { const tq = M.scale(M.cross(mu, [0, 0, 1]), 0.6); if (M.norm(tq) > 1e-3) c3.arrow(mu, M.add(mu, tq), K.B1, 2.5, 'τ=μ×B'); }
      const w0 = C.gamma * B0.get(), f0 = C.gammabar * B0.get();
      rd.set(`ω₀ = γB₀ = ${w0.toExponential(4)} rad/s     f₀ = γB₀/2π = ${(f0 / 1e6).toFixed(3)} MHz     periyot = ${(1e9 / Math.max(f0, 1e-9)).toFixed(3)} ns\nμ_z = ${mu[2].toFixed(3)} (sabit)   |μ_xy| = ${Math.hypot(mu[0], mu[1]).toFixed(3)} (sabit)   faz φ(t) = −ω₀t${frame.get() === 'rot' ? "  → dönen çerçevede μ sabit görünür" : ''}\nEkrandaki dönüş gerçek hızın ~10⁻⁸ katı ölçeklidir.`);
      if (Math.floor(tt * 10) % 2 === 0) UI.plot(pl, [{ x: tHist, y: mxHist, name: 'μₓ(t)', line: { color: K.Mx } }, { x: tHist, y: myHist, name: 'μ_y(t)', line: { color: K.My } }], { xaxis: { title: 't (ölçekli s)' }, yaxis: { range: [-1.05, 1.05] }, margin: { l: 40, r: 10, t: 25, b: 35 } }); };
    const anim = mrsim.animate((dt) => { mu = step(dt); draw(); }); return { anim };
  });

  /* ===== ensemble: N spin, faz dağılımı → net M, dephasing ===== */
  mrsim.register('ensemble', (root, p) => {
    const { ctrl, view, info } = UI.panel(root);
    const N = UI.slider(ctrl, { label: 'Spin sayısı N', min: 4, max: 400, step: 1, value: p.N ?? 60 }, () => reset());
    const spread = UI.slider(ctrl, { label: 'Frekans yayılımı Δω (T₂′/inhomojenlik)', min: 0, max: 3, step: 0.05, value: p.spread ?? 0.6, unit: 'rad/s' }, () => reset());
    const T2 = UI.slider(ctrl, { label: 'T₂ (gerçek, geri dönüşsüz)', min: 0.5, max: 20, step: 0.5, value: p.T2 ?? 8, unit: 's' });
    const mode = UI.select(ctrl, 'Başlangıç', [{ value: 'coh', label: 'Koherent (90° sonrası)' }, { value: 'rand', label: 'Rastgele faz (denge)' }], p.mode ?? 'coh', () => reset());
    UI.button(ctrl, 'Sıfırla', () => reset()); UI.button(ctrl, '180° darbe (yeniden fazla)', () => { phases = phases.map(ph => -ph); });
    const cv = UI.canvas(view, 300, 300); const pl = UI.plotDiv(view, 300); const rd = UI.readout(info, '');
    let phases = [], dws = [], t = 0, hist = [], histT = [];
    const reset = () => { t = 0; hist = []; histT = []; const n = N.get(); phases = Array.from({ length: n }, () => mode.get() === 'coh' ? 0 : Math.random() * 2 * Math.PI); dws = Array.from({ length: n }, () => M.gaussian() * spread.get()); };
    reset();
    const draw = () => { const c = cv.getContext('2d'), cx = 150, cy = 150, R = 120; c.clearRect(0, 0, 300, 300);
      c.strokeStyle = '#ccc'; c.beginPath(); c.arc(cx, cy, R, 0, 2 * Math.PI); c.stroke(); let sx = 0, sy = 0;
      c.strokeStyle = 'rgba(31,119,180,.45)'; for (let i = 0; i < phases.length; i++) { const x = Math.cos(phases[i]), y = Math.sin(phases[i]); sx += x; sy += y; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + R * x, cy - R * y); c.stroke(); }
      const decay = Math.exp(-t / T2.get()); const mx = sx / phases.length * decay, my = sy / phases.length * decay;
      c.strokeStyle = K.M; c.lineWidth = 4; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + R * mx, cy - R * my); c.stroke(); c.lineWidth = 1;
      c.fillStyle = '#666'; c.font = '12px sans-serif'; c.fillText('x′', cx + R + 4, cy + 4); c.fillText('y′', cx - 4, cy - R - 6); c.fillStyle = K.M; c.fillText(`|M_xy|/M₀ = ${Math.hypot(mx, my).toFixed(3)}`, 8, 16);
      hist.push(Math.hypot(mx, my)); histT.push(t); if (hist.length > 800) { hist.shift(); histT.shift(); }
      UI.plot(pl, [{ x: histT, y: hist, name: '|M_xy(t)| / M₀ (ölçülen: T₂*)', line: { color: K.M } }, { x: histT, y: histT.map(tt => Math.exp(-tt / T2.get())), name: 'e^{−t/T₂} (yalnız gerçek T₂)', line: { color: K.Mz, dash: 'dot' } }], { xaxis: { title: 't (s)' }, yaxis: { range: [0, 1.05] }, margin: { l: 40, r: 10, t: 25, b: 35 } });
      const T2star = spread.get() > 0 ? 1 / (1 / T2.get() + spread.get() / 1.2) : T2.get();
      rd.set(`M = Σᵢ μᵢ : z bileşenleri aynı işaretle toplanır, xy bileşenleri faz farkıyla birbirini söndürür.\nFaz koherensi kaybı (dephasing) → |M_xy| ↓ ;  180° darbe fazları tersler → geri dönüşlü kısım toparlanır (echo), gerçek T₂ kısmı toparlanmaz.\nKabaca 1/T₂* = 1/T₂ + 1/T₂′ , burada T₂′ ≈ 1.2/Δω ≈ ${(1.2 / Math.max(spread.get(), 1e-6)).toFixed(2)} s → T₂* ≈ ${T2star.toFixed(2)} s`); };
    const anim = mrsim.animate((dt) => { t += dt; for (let i = 0; i < phases.length; i++) phases[i] += dws[i] * dt; draw(); }); return { anim };
  });

  /* ===== rf: dönen çerçevede B1, off‑resonance, flip angle ===== */
  mrsim.register('rf', (root, p) => {
    const { ctrl, view, info } = UI.panel(root);
    const B1 = UI.slider(ctrl, { label: 'B₁ genliği', min: 0, max: 30, step: 0.5, value: p.B1 ?? 10, unit: 'µT' }, () => reset());
    const tau = UI.slider(ctrl, { label: 'Darbe süresi τ', min: 0.1, max: 3, step: 0.05, value: p.tau ?? 1, unit: 'ms' }, () => reset());
    const dfz = UI.slider(ctrl, { label: 'Off‑resonance Δf = f_RF − f₀', min: -2000, max: 2000, step: 50, value: p.df ?? 0, unit: 'Hz' }, () => reset());
    const phase = UI.slider(ctrl, { label: 'B₁ fazı (x′ ekseninden)', min: 0, max: 360, step: 15, value: p.phase ?? 0, unit: '°' }, () => reset());
    UI.button(ctrl, 'Darbeyi uygula ▶', () => reset()); const cv = UI.canvas(view, 420, 380); const c3 = new mrsim.Canvas3D(cv); const pl = UI.plotDiv(view, 220); const rd = UI.readout(info, '');
    let Mv = [0, 0, 1], t = 0, path = [], TS = [], MZ = [], MXY = [];
    const reset = () => { Mv = [0, 0, 1]; t = 0; path = [[0, 0, 1]]; TS = [0]; MZ = [1]; MXY = [0]; };
    reset();
    const Beff = () => { const b1 = B1.get() * 1e-6, ph = M.rad(phase.get()); return [b1 * Math.cos(ph), b1 * Math.sin(ph), -2 * Math.PI * dfz.get() / C.gamma]; }; // rotating frame: Bz_eff = −Δω/γ (Δω = ω_rf − ω0)
    const draw = () => { c3.clear(); c3.sphere(1); c3.axes(1.3, { x: "x'", y: "y'", z: 'z' }); const B = Beff(); const nb = M.norm(B); if (nb > 0) c3.arrow([0, 0, 0], M.scale(B, 1.1 / nb), K.B1, 3, 'B_eff'); c3.path(path, K.M, 1.5, 0.6); c3.arrow([0, 0, 0], Mv, K.M, 3.5, 'M');
      UI.plot(pl, [{ x: TS, y: MZ, name: 'M_z', line: { color: K.Mz } }, { x: TS, y: MXY, name: '|M_xy|', line: { color: K.M } }], { xaxis: { title: 't (ms)' }, yaxis: { range: [-1.05, 1.05] }, margin: { l: 40, r: 10, t: 25, b: 35 } });
      const alpha = M.deg(C.gamma * B1.get() * 1e-6 * tau.get() * 1e-3); const wEff = C.gamma * M.norm(B);
      rd.set(`Dönen çerçevede: B_eff = B₁ x̂′ − (Δω/γ) ẑ ,  Δω = ω_RF − ω₀  →  B_eff,z = ${(B[2] * 1e6).toFixed(2)} µT.\nRezonansta (Δf=0) M yalnız B₁ etrafında döner: α = γB₁τ = ${alpha.toFixed(1)}°   (γ = 2.675e8 rad/s/T)\nOff‑resonance'da M, eğik B_eff etrafında döner; |B_eff| = ${(nb * 1e6).toFixed(2)} µT, etkin hız γ|B_eff| = ${(wEff / 2 / Math.PI).toFixed(0)} Hz → tam devrilme mümkün olmaz.\nSimülasyon zamanı: t = ${(t * 1e3).toFixed(2)} ms / τ = ${tau.get()} ms`); };
    const anim = mrsim.animate((dt) => { const tauS = tau.get() * 1e-3; if (t < tauS) { const B = Beff(); const h = Math.min(tauS - t, dt * 5e-4); let n = 0; while (t < tauS && n < 40) { Mv = M.rk4((tt, y) => { const c = M.cross(y, B); return [C.gamma * c[0], C.gamma * c[1], C.gamma * c[2]]; }, t, Mv, h); t += h; n++; }
      path.push(Mv.slice()); TS.push(t * 1e3); MZ.push(Mv[2]); MXY.push(Math.hypot(Mv[0], Mv[1])); } draw(); }); return { anim };
  });

  /* ===== bloch: tam Bloch çözücü (T1, T2, B1 darbesi, off‑resonance) ===== */
  mrsim.register('bloch', (root, p) => {
    const { ctrl, view, info } = UI.panel(root);
    const T1 = UI.slider(ctrl, { label: 'T₁', min: 50, max: 3000, step: 10, value: p.T1 ?? 800, unit: 'ms' }, () => solve());
    const T2 = UI.slider(ctrl, { label: 'T₂', min: 5, max: 2000, step: 5, value: p.T2 ?? 80, unit: 'ms' }, () => solve());
    const alpha = UI.slider(ctrl, { label: 'Flip açısı α', min: 0, max: 180, step: 5, value: p.alpha ?? 90, unit: '°' }, () => solve());
    const df = UI.slider(ctrl, { label: 'Off‑resonance Δf (dönen çerçeve)', min: -50, max: 50, step: 1, value: p.df ?? 5, unit: 'Hz' }, () => solve());
    const Tmax = UI.slider(ctrl, { label: 'Süre', min: 50, max: 4000, step: 50, value: p.Tmax ?? 1000, unit: 'ms' }, () => solve());
    const run = UI.toggle(ctrl, 'Animasyon', true); UI.button(ctrl, 'Baştan ▶', () => { k = 0; });
    const cv = UI.canvas(view, 400, 360); const c3 = new mrsim.Canvas3D(cv); const pl = UI.plotDiv(view, 300); const rd = UI.readout(info, '');
    let sol = [], k = 0; const N = 600;
    const solve = () => { // anlık (ideal) darbe: M = (0,0,1) → x' ekseni etrafında α; sonra dönen çerçevede off‑resonance + relaxation
      const a = M.rad(alpha.get()); let y = [0, Math.sin(a), Math.cos(a)]; // B1 x̂′ etrafında döndürme, dM/dt=γM×B: (0,0,1)×(1,0,0)=(0,1,0) → M_y′ = +sin α
      const t1 = T1.get() * 1e-3, t2 = T2.get() * 1e-3, Bz = -2 * Math.PI * df.get() / C.gamma; const h = Tmax.get() * 1e-3 / N; sol = [{ t: 0, M: y.slice() }];
      const f = (t, Y) => M.blochRHS(Y, [0, 0, Bz], t1, t2, 1, C.gamma);
      for (let i = 1; i <= N; i++) { y = M.rk4(f, (i - 1) * h, y, h); sol.push({ t: i * h, M: y.slice() }); } k = 0; };
    solve();
    const draw = () => { const cur = sol[Math.min(k, sol.length - 1)]; c3.clear(); c3.sphere(1); c3.axes(1.3, { x: "x'", y: "y'", z: 'z' }); c3.path(sol.slice(0, k + 1).map(s => s.M), K.M, 1.5, 0.7); c3.arrow([0, 0, 0], cur.M, K.M, 3.5, 'M');
      c3.line(cur.M, [cur.M[0], cur.M[1], 0], '#999', 1, [3, 3]); c3.line(cur.M, [0, 0, cur.M[2]], '#999', 1, [3, 3]);
      const ts = sol.map(s => s.t * 1e3); UI.plot(pl, [{ x: ts, y: sol.map(s => s.M[0]), name: "M_x′", line: { color: K.Mx } }, { x: ts, y: sol.map(s => s.M[1]), name: "M_y′", line: { color: K.My } }, { x: ts, y: sol.map(s => s.M[2]), name: 'M_z', line: { color: K.Mz, width: 3 } },
        { x: ts, y: sol.map(s => Math.hypot(s.M[0], s.M[1])), name: '|M_xy|', line: { color: K.M, dash: 'dot' } }, { x: [cur.t * 1e3, cur.t * 1e3], y: [-1, 1], mode: 'lines', line: { color: '#888', dash: 'dash' }, showlegend: false }], { xaxis: { title: 't (ms)' }, yaxis: { range: [-1.05, 1.05] }, margin: { l: 40, r: 10, t: 25, b: 35 } });
      const a = M.rad(alpha.get()); const anaZ = 1 - (1 - Math.cos(a)) * Math.exp(-cur.t / (T1.get() * 1e-3)), anaXY = Math.abs(Math.sin(a)) * Math.exp(-cur.t / (T2.get() * 1e-3));
      rd.set(`Bloch (dönen çerçeve, B_z,eff = −Δω/γ): dM_x′/dt = −Δω·M_y′ − M_x′/T₂ ,  dM_y′/dt = +Δω·M_x′ − M_y′/T₂ ,  dM_z/dt = −(M_z − M₀)/T₁\nt = ${(cur.t * 1e3).toFixed(0)} ms   M_z = ${cur.M[2].toFixed(4)}  (analitik ${anaZ.toFixed(4)})   |M_xy| = ${Math.hypot(cur.M[0], cur.M[1]).toFixed(4)}  (analitik ${anaXY.toFixed(4)})   ✔ RK4 ↔ kapalı form`); };
    const anim = mrsim.animate(() => { if (run.get()) k = Math.min(k + 3, N); draw(); }); return { anim, solve };
  });

  /* ===== relax: T1 recovery, T2 decay, IR ===== */
  mrsim.register('relax', (root, p) => {
    const { ctrl, view, info } = UI.panel(root);
    const mode = UI.select(ctrl, 'Mod', [{ value: 't1', label: 'T₁ toparlanma (90° sonrası)' }, { value: 'ir', label: 'Inversion recovery (180° sonrası)' }, { value: 't2', label: 'T₂ / T₂* bozunma' }, { value: 'both', label: 'T₁ ve T₂ birlikte' }], p.mode ?? 'both', () => draw());
    const T1 = UI.slider(ctrl, { label: 'T₁', min: 100, max: 4000, step: 10, value: p.T1 ?? 1000, unit: 'ms' }, () => draw());
    const T2 = UI.slider(ctrl, { label: 'T₂', min: 5, max: 2000, step: 5, value: p.T2 ?? 100, unit: 'ms' }, () => draw());
    const T2p = UI.slider(ctrl, { label: "T₂′ (inhomojenlik)", min: 5, max: 2000, step: 5, value: p.T2p ?? 60, unit: 'ms' }, () => draw());
    const Mz0 = UI.slider(ctrl, { label: 'M_z(0)/M₀ (IR modunda −1 sabit)', min: -1, max: 1, step: 0.05, value: p.Mz0 ?? 0 }, () => draw());
    const T1b = UI.slider(ctrl, { label: '2. doku T₁ (kıyas)', min: 100, max: 4000, step: 10, value: p.T1b ?? 300, unit: 'ms' }, () => draw());
    const pl = UI.plotDiv(view, 330); const rd = UI.readout(info, '');
    const draw = () => { const tmax = mode.get() === 't2' ? 5 * T2.get() : 5 * T1.get(); const t = M.linspace(0, tmax, 400); const tr = [];
      const m0 = mode.get() === 'ir' ? -1 : Mz0.get(); const mz = (T) => t.map(x => 1 - (1 - m0) * Math.exp(-x / T)); const T2s = 1 / (1 / T2.get() + 1 / T2p.get());
      if (mode.get() !== 't2') { tr.push({ x: t, y: mz(T1.get()), name: `M_z/M₀  (T₁=${T1.get()} ms)`, line: { color: K.Mz, width: 3 } }); tr.push({ x: t, y: mz(T1b.get()), name: `M_z/M₀  (T₁=${T1b.get()} ms)`, line: { color: K.Mz, dash: 'dot' } });
        [1, 2, 3, 4, 5].forEach(n => tr.push({ x: [n * T1.get()], y: [1 - (1 - m0) * Math.exp(-n)], mode: 'markers+text', text: [`${n}T₁: ${(100 * (1 - (1 - m0) * Math.exp(-n))).toFixed(1)}%`], textposition: 'bottom center', marker: { color: K.Mz }, showlegend: false })); }
      if (mode.get() === 't2' || mode.get() === 'both') { tr.push({ x: t, y: t.map(x => Math.exp(-x / T2.get())), name: `|M_xy|/M_xy(0)  (T₂=${T2.get()} ms)`, line: { color: K.M, width: 3 } }); tr.push({ x: t, y: t.map(x => Math.exp(-x / T2s)), name: `T₂* = ${T2s.toFixed(0)} ms`, line: { color: K.Mx, dash: 'dash' } }); }
      if (mode.get() === 'ir') { const tn = T1.get() * Math.LN2; tr.push({ x: [tn], y: [0], mode: 'markers+text', text: [`null: TI = T₁ ln2 = ${tn.toFixed(0)} ms`], textposition: 'top right', marker: { color: K.Mx, size: 10 }, showlegend: false }); }
      UI.plot(pl, tr, { xaxis: { title: 't (ms)' }, yaxis: { title: 'M / M₀', range: [mode.get() === 'ir' ? -1.05 : Math.min(0, m0) - 0.05, 1.1] } });
      rd.set(`M_z(t) = M₀ + (M_z(0) − M₀) e^{−t/T₁}   → M_z(0)=0: M₀(1−e^{−t/T₁});  M_z(0)=−M₀: M₀(1−2e^{−t/T₁})\n|M_xy(t)| = M_xy(0) e^{−t/T₂}   ;  1/T₂* = 1/T₂ + 1/T₂′ = 1/${T2.get()} + 1/${T2p.get()} → T₂* = ${T2s.toFixed(1)} ms\nt=T₁: %63.2 toparlanır (tam değil);  t=5T₁: %99.3`); };
    draw(); return {};
  });

  /* ===== fid: kompleks FID, I/Q, T2*, gürültü, spektrum ===== */
  mrsim.register('fid', (root, p) => {
    const { ctrl, view, info } = UI.panel(root);
    const T2s = UI.slider(ctrl, { label: 'T₂*', min: 2, max: 200, step: 1, value: p.T2s ?? 30, unit: 'ms' }, () => draw());
    const df = UI.slider(ctrl, { label: 'Demodülasyon sonrası Δf', min: -200, max: 200, step: 5, value: p.df ?? 50, unit: 'Hz' }, () => draw());
    const snr = UI.slider(ctrl, { label: 'SNR (genlik/σ)', min: 1, max: 100, step: 1, value: p.snr ?? 30 }, () => draw());
    const fs = UI.slider(ctrl, { label: 'Örnekleme fₛ = 1/dwell', min: 200, max: 4000, step: 100, value: p.fs ?? 2000, unit: 'Hz' }, () => draw());
    const Nn = UI.select(ctrl, 'Örnek sayısı N', [64, 128, 256, 512], p.N ?? 256, () => draw());
    UI.button(ctrl, 'Yeni gürültü', () => draw());
    const pl1 = UI.plotDiv(view, 260); const pl2 = UI.plotDiv(view, 260); const rd = UI.readout(info, '');
    const draw = () => { const N = +Nn.get(), dw = 1 / fs.get(); const t = M.range(N).map(i => i * dw); const sig = 1 / snr.get();
      const re = t.map(x => Math.exp(-x / (T2s.get() * 1e-3)) * Math.cos(2 * Math.PI * df.get() * x) + sig * M.gaussian()), im = t.map(x => Math.exp(-x / (T2s.get() * 1e-3)) * Math.sin(2 * Math.PI * df.get() * x) + sig * M.gaussian());
      const R = re.slice(), I = im.slice(); M.fft(R, I, -1); const mag = M.fftshift(R.map((r, i) => Math.hypot(r, I[i]))); const fax = M.fftshift(M.range(N).map(i => (i < N / 2 ? i : i - N) * fs.get() / N));
      UI.plot(pl1, [{ x: t.map(x => x * 1e3), y: re, name: 'I(t) = Re  (M_x′)', line: { color: K.Mx } }, { x: t.map(x => x * 1e3), y: im, name: 'Q(t) = Im  (M_y′)', line: { color: K.My } }, { x: t.map(x => x * 1e3), y: t.map(x => Math.exp(-x / (T2s.get() * 1e-3))), name: 'zarf e^{−t/T₂*}', line: { color: '#888', dash: 'dot' } }], { xaxis: { title: 't (ms)' }, yaxis: { title: 's(t)' } });
      UI.plot(pl2, [{ x: fax, y: mag, name: '|FFT{s}|', line: { color: K.M } }], { xaxis: { title: 'f (Hz)  — Nyquist ±fₛ/2 = ±' + (fs.get() / 2) + ' Hz' }, yaxis: { title: '|S(f)|' } });
      const fwhm = 1 / (Math.PI * T2s.get() * 1e-3);  // absorpsiyon çizgisi
      const fwhmMag = Math.sqrt(3) * fwhm;                     // büyüklük |S| çizgisi
      rd.set(`s(t) = M_xy(0) e^{−t/T₂*} e^{i2πΔf t} + n(t)   (I: gerçek, Q: sanal kanal; quadrature detection)\nSpektrum: Lorentzian, tepe Δf = ${df.get()} Hz. Absorpsiyon çizgisi FWHM = 1/(πT₂*) = ${fwhm.toFixed(1)} Hz; çizilen |S| büyüklük çizgisi √3 kat geniş = ${fwhmMag.toFixed(1)} Hz.  Okuma süresi N·dwell = ${(N * dw * 1e3).toFixed(1)} ms, Δf çözünürlüğü = fₛ/N = ${(fs.get() / N).toFixed(2)} Hz\n${Math.abs(df.get()) > fs.get() / 2 ? '⚠ |Δf| > fₛ/2 → aliasing: tepe yanlış frekansta görünür.' : 'Nyquist sağlandı: |Δf| < fₛ/2.'}`); };
    draw(); return {};
  });
})(window.mrsim);
