/* mrsim kontrast simülasyonları: contrast, t1wsim, noise
 * Bağımlılık: yalnızca mrsim çekirdeği (mrsim.js) + Plotly.
 * Sekans denklemleri (ms cinsinden T1/T2, ρ göreli proton yoğunluğu):
 *   Spin echo    : S = ρ (1 − e^{−TR/T1}) e^{−TE/T2}
 *   Spoiled GRE  : S = ρ sinα (1−E1)/(1−E1 cosα) e^{−TE/T2*},  E1 = e^{−TR/T1},  cos α_E = E1
 *   Inversion rec: S = ρ |1 − 2e^{−TI/T1} + e^{−TR/T1}|,  null TI ≈ T1 ln2 (TR ≫ T1)
 */
(function (mrsim) {
  'use strict';
  const { ui: UI, math: M, C, colors: K } = mrsim;

  /* ---------- ortak yardımcılar ---------- */
  const TISSUE_NAMES = Object.keys(C.tissues);
  const TCOL = { 'Beyaz cevher': '#1f77b4', 'Gri cevher': '#ff7f0e', 'BOS': '#2ca02c', 'Yağ': '#d62728', 'Kas': '#9467bd' };
  const tcol = (name, i) => TCOL[name] || ['#8c564b', '#e377c2', '#7f7f7f'][i % 3];
  const E = (t, T) => Math.exp(-t / T);
  const sSE = (tis, TR, TE) => tis.rho * (1 - E(TR, tis.T1)) * E(TE, tis.T2);
  const sGRE = (tis, TR, TE, a, T2s) => { const E1 = E(TR, tis.T1); return tis.rho * Math.sin(a) * (1 - E1) / (1 - E1 * Math.cos(a)) * E(TE, T2s); };
  const sIR = (tis, TR, TI) => tis.rho * Math.abs(1 - 2 * E(TI, tis.T1) + E(TR, tis.T1));
  const T2star = (T2, T2p) => 1 / (1 / T2 + 1 / T2p);
  const ernst = (TR, T1) => M.deg(Math.acos(E(TR, T1)));
  const f3 = (v) => (+v).toFixed(3);
  /** başlık üstte, yatay legend hemen altında (çakışma yok) */
  const LAY = (title, o = {}) => Object.assign({ title: { text: title, y: 0.99, yanchor: 'top', font: { size: 13 } }, margin: { l: 55, r: 15, t: 62, b: 45 }, legend: { orientation: 'h', y: 1.17 } }, o);
  const vline = (x, y1 = 0, y2 = 1, color = '#888') => ({ x: [x, x], y: [y1, y2], mode: 'lines', line: { color, dash: 'dash', width: 1 }, showlegend: false, hoverinfo: 'skip' });
  /** ağırlık rejimi metni (kısa/uzun TR, kısa/uzun TE) */
  const median = (a) => { const b = a.slice().sort((x, y) => x - y); return b.length ? (b.length % 2 ? b[(b.length - 1) / 2] : (b[b.length / 2 - 1] + b[b.length / 2]) / 2) : NaN; };
  const regime = (TR, TE, list) => {
    const T1s = list.map(t => t.T1), T2s = list.map(t => t.T2);
    const minT1 = Math.min(...T1s), medT1 = median(T1s), medT2 = median(T2s);
    const trShort = 1.5 * minT1, trLong = 3 * medT1, teShort = 0.25 * medT2;
    let trS, teS, kind;
    if (TR < trShort) trS = `Kısa TR (TR < 1.5·T1_min = ${trShort.toFixed(0)} ms): (1−e^{−TR/T1}) dokuları T1'e göre ayırır → T1 etkisi GÜÇLÜ; kısa T1 (yağ, beyaz cevher) parlak.`;
    else if (TR > trLong) trS = `Uzun TR (TR > 3·T1_medyan = ${trLong.toFixed(0)} ms): 1−e^{−TR/T1} → 1 çoğu dokuda, T1 etkisi SİLİNİR (çok uzun T1'li BOS hâlâ tam doymamış olabilir).`;
    else trS = `Orta TR (${trShort.toFixed(0)}–${trLong.toFixed(0)} ms): T1 etkisi kısmen var.`;
    if (TE < teShort) teS = `Kısa TE (TE < T2_medyan/4 = ${teShort.toFixed(0)} ms): e^{−TE/T2} ≈ 1, T2 etkisi SİLİNİR.`;
    else teS = `Uzun TE (TE ≥ T2_medyan/4 = ${teShort.toFixed(0)} ms): e^{−TE/T2} dokuları T2'ye göre ayırır → T2 etkisi GÜÇLÜ; uzun T2 (BOS) parlak.`;
    const shortTR = TR < trShort, shortTE = TE < teShort;
    kind = shortTR && shortTE ? 'T1 ağırlıklı (T1w)' : !shortTR && !shortTE ? 'T2 ağırlıklı (T2w)' : !shortTR && shortTE ? 'Proton yoğunluğu (PD) ağırlıklı' : 'Karışık (kısa TR + uzun TE: T1 ve T2 birbirini söndürür, düşük sinyal)';
    return `${trS}\n${teS}\n→ Rejim: ${kind}`;
  };

  /* ===== contrast: S(TR,TE,α,TI) doku eğrileri, Ernst açısı, steady‑state, IR =====
   * data-params: mode ('se'|'gre'|'ss'|'ir'), TR, TE, alpha (°), TI, T2p (ms, T2′ inhomojenlik),
   *              tissues (dizi: gösterilecek dokular), A, B (kontrast çifti doku adları)
   */
  mrsim.register('contrast', (root, p) => {
    const { ctrl, view, info } = UI.panel(root);
    const mode = UI.select(ctrl, 'Mod', [{ value: 'se', label: 'Spin echo: S(TR,TE)' }, { value: 'gre', label: 'Spoiled GRE: S(α), Ernst açısı' }, { value: 'ss', label: 'Steady‑state iterasyonu (darbe darbe)' }, { value: 'ir', label: 'Inversion recovery: S(TI)' }], p.mode ?? 'se', () => draw());
    const TR = UI.slider(ctrl, { label: 'TR', min: 10, max: 6000, step: 10, value: p.TR ?? 500, unit: 'ms' }, () => draw());
    const TE = UI.slider(ctrl, { label: 'TE', min: 1, max: 300, step: 1, value: p.TE ?? 15, unit: 'ms' }, () => draw());
    const alpha = UI.slider(ctrl, { label: 'Flip açısı α (GRE)', min: 1, max: 90, step: 1, value: p.alpha ?? 30, unit: '°' }, () => draw());
    const TI = UI.slider(ctrl, { label: 'TI (IR)', min: 10, max: 4000, step: 10, value: p.TI ?? 600, unit: 'ms' }, () => draw());
    const T2p = UI.slider(ctrl, { label: "T₂′ (inhomojenlik, GRE için T₂*)", min: 5, max: 500, step: 5, value: p.T2p ?? 50, unit: 'ms' }, () => draw());
    const selA = UI.select(ctrl, 'Kontrast dokusu A', TISSUE_NAMES, p.A ?? 'Beyaz cevher', () => draw());
    const selB = UI.select(ctrl, 'Kontrast dokusu B', TISSUE_NAMES, p.B ?? 'BOS', () => draw());
    const shown = p.tissues || TISSUE_NAMES;
    const toggles = {}; TISSUE_NAMES.forEach(n => { toggles[n] = UI.toggle(ctrl, n, shown.includes(n), () => draw()); });
    const pl1 = UI.plotDiv(view, 300), pl2 = UI.plotDiv(view, 300), pl3 = UI.plotDiv(view, 260); const rd = UI.readout(info, '');
    const selected = () => TISSUE_NAMES.filter(n => toggles[n].get()).map((n, i) => ({ name: n, ...C.tissues[n], col: tcol(n, i) }));
    const sigAt = (tis, md) => { const a = M.rad(alpha.get()); const T2s = T2star(tis.T2, T2p.get());
      return md === 'se' ? sSE(tis, TR.get(), TE.get()) : md === 'ir' ? sIR(tis, TR.get(), TI.get()) : sGRE(tis, TR.get(), TE.get(), a, T2s); };
    const draw = () => {
      const md = mode.get(), list = selected(), a = M.rad(alpha.get());
      const A = { name: selA.get(), ...C.tissues[selA.get()] }, B = { name: selB.get(), ...C.tissues[selB.get()] };
      pl1.hidden = false; pl2.hidden = (md === 'ir'); pl3.hidden = false;
      let eq = '', extra = '';
      if (md === 'se') {
        const trs = M.linspace(10, 6000, 300), tes = M.linspace(0, 300, 300);
        const t1 = list.map(t => ({ x: trs, y: trs.map(x => sSE(t, x, TE.get())), name: t.name, line: { color: t.col, width: 2.5 } }));
        t1.push({ x: trs, y: trs.map(x => Math.abs(sSE(A, x, TE.get()) - sSE(B, x, TE.get()))), name: `|S_A−S_B| (${A.name}−${B.name})`, line: { color: '#555', dash: 'dot' } }, vline(TR.get()));
        UI.plot(pl1, t1, LAY(`Spin echo S(TR),  TE = ${TE.get()} ms`, { xaxis: { title: 'TR (ms)' }, yaxis: { title: 'S / M₀', range: [0, 1.05] } }));
        const t2 = list.map(t => ({ x: tes, y: tes.map(x => sSE(t, TR.get(), x)), name: t.name, line: { color: t.col, width: 2.5 } }));
        t2.push({ x: tes, y: tes.map(x => Math.abs(sSE(A, TR.get(), x) - sSE(B, TR.get(), x))), name: '|S_A−S_B|', line: { color: '#555', dash: 'dot' } }, vline(TE.get()));
        UI.plot(pl2, t2, LAY(`Spin echo S(TE),  TR = ${TR.get()} ms`, { xaxis: { title: 'TE (ms)' }, yaxis: { title: 'S / M₀', range: [0, 1.05] } }));
        eq = 'S = ρ (1 − e^{−TR/T1}) e^{−TE/T2}   [1−e^{−TR/T1}: TR sonunda toparlanan M_z;  e^{−TE/T2}: echo anına kadar kalan M_xy]';
        extra = list.map(t => `${t.name}: TR/T1=${(TR.get() / t.T1).toFixed(2)} → (1−E1)=${f3(1 - E(TR.get(), t.T1))},  TE/T2=${(TE.get() / t.T2).toFixed(2)} → e^{−TE/T2}=${f3(E(TE.get(), t.T2))},  S=${f3(sSE(t, TR.get(), TE.get()))}`).join('\n') + '\n' + regime(TR.get(), TE.get(), list);
      } else if (md === 'gre') {
        const als = M.linspace(0, 90, 181);
        const t1 = []; list.forEach(t => { const T2s = T2star(t.T2, T2p.get()); t1.push({ x: als, y: als.map(x => sGRE(t, TR.get(), TE.get(), M.rad(x), T2s)), name: t.name, line: { color: t.col, width: 2.5 } });
          const aE = ernst(TR.get(), t.T1); t1.push({ x: [aE], y: [sGRE(t, TR.get(), TE.get(), M.rad(aE), T2s)], mode: 'markers', marker: { color: t.col, size: 10, symbol: 'diamond' }, name: `α_E(${t.name}) = ${aE.toFixed(1)}°`, showlegend: false, hovertemplate: `Ernst α_E = ${aE.toFixed(1)}°` }); });
        t1.push(vline(alpha.get()));
        UI.plot(pl1, t1, LAY(`GRE S(α),  TR=${TR.get()} TE=${TE.get()} ms  (◆ α_E)`, { xaxis: { title: 'α (°)' }, yaxis: { title: 'S / M₀', rangemode: 'tozero' } }));
        const trs = M.linspace(5, 3000, 300);
        const t2 = list.map(t => ({ x: trs, y: trs.map(x => ernst(x, t.T1)), name: t.name, line: { color: t.col, width: 2.5 } })); t2.push(vline(TR.get(), 0, 90));
        UI.plot(pl2, t2, LAY('Ernst açısı α_E(TR) = arccos(e^{−TR/T1})', { xaxis: { title: 'TR (ms)' }, yaxis: { title: 'α_E (°)', range: [0, 92] } }));
        eq = 'S = ρ sinα (1−E1)/(1−E1 cosα) e^{−TE/T2*},  E1 = e^{−TR/T1}   [sinα: devrilen kısım; (1−E1)/(1−E1cosα): steady‑state M_z⁻/M₀;  T2* = (1/T2 + 1/T2′)⁻¹]';
        extra = list.map(t => { const E1 = E(TR.get(), t.T1), T2s = T2star(t.T2, T2p.get()); return `${t.name}: E1=${f3(E1)}  M_z,ss/M₀=${f3((1 - E1) / (1 - E1 * Math.cos(a)))}  T2*=${T2s.toFixed(0)} ms  α_E=${ernst(TR.get(), t.T1).toFixed(1)}°  S(α=${alpha.get()}°)=${f3(sGRE(t, TR.get(), TE.get(), a, T2s))}`; }).join('\n')
          + `\nErnst açısı: dS/dα = 0 → cos α_E = E1; α < α_E: az devrilme, α > α_E: M_z doyar (yeterince toparlanamaz).  Küçük α + kısa TR: PD/T2* ağırlığı; büyük α + kısa TR: T1 ağırlığı.`;
      } else if (md === 'ss') {
        const Npulse = 40, ns = M.range(Npulse + 1); const t1 = [], rows = [];
        list.forEach(t => { const E1 = E(TR.get(), t.T1); let mz = 1; const seq = [mz]; for (let n = 0; n < Npulse; n++) { const mzp = mz * Math.cos(a); mz = 1 + (mzp - 1) * E1; seq.push(mz); }
          const ss = (1 - E1) / (1 - E1 * Math.cos(a)); let n1 = seq.findIndex(v => Math.abs(v - ss) < 0.01 * Math.max(ss, 1e-9)); if (n1 < 0) n1 = '>' + Npulse;
          t1.push({ x: ns, y: seq, name: t.name, mode: 'lines+markers', line: { color: t.col }, marker: { size: 5 } }, { x: [0, Npulse], y: [ss, ss], mode: 'lines', line: { color: t.col, dash: 'dot', width: 1.5 }, name: `${t.name} analitik ${f3(ss)}`, showlegend: false });
          rows.push(`${t.name}: E1=${f3(E1)}  iterasyon M_z⁻(${Npulse})=${f3(seq[Npulse])}  analitik (1−E1)/(1−E1cosα)=${f3(ss)}  ${Math.abs(seq[Npulse] - ss) < 2e-3 ? '✔' : '≈'}   %1'e yakınsama: n=${n1}   S_ss=${f3(ss * Math.sin(a) * E(TE.get(), T2star(t.T2, T2p.get())))}`); });
        UI.plot(pl1, t1, LAY(`M_z⁻(n),  α=${alpha.get()}° TR=${TR.get()} ms  (noktalı: analitik)`, { xaxis: { title: 'darbe sayısı n' }, yaxis: { title: 'M_z⁻ / M₀', range: [0, 1.05] } }));
        const als = M.linspace(0, 90, 91); const t2 = list.map(t => { const E1 = E(TR.get(), t.T1); return { x: als, y: als.map(x => (1 - E1) / (1 - E1 * Math.cos(M.rad(x)))), name: t.name, line: { color: t.col, width: 2.5 } }; }); t2.push(vline(alpha.get()));
        UI.plot(pl2, t2, LAY('Steady‑state M_z⁻/M₀ = (1−E1)/(1−E1 cosα)', { xaxis: { title: 'α (°)' }, yaxis: { title: 'M_z⁻ / M₀', range: [0, 1.05] } }));
        eq = 'Darbe: M_z⁺ = M_z⁻ cosα ;  TR boyunca: M_z⁻(n+1) = M₀ + (M_z⁺ − M₀) E1.  Sabit nokta: M_z⁻ = M₀(1−E1)/(1−E1 cosα)   (geometrik dizi, oran E1 cosα < 1 → yakınsar)';
        extra = rows.join('\n') + '\nİlk darbeler (n küçük) "geçici rejim"dir; ölçüme ancak steady‑state\'te başlanır (dummy pulses).';
      } else { // ir
        const tis = M.linspace(0, 4000, 400); const t1 = [];
        list.forEach(t => { t1.push({ x: tis, y: tis.map(x => sIR(t, TR.get(), x)), name: t.name, line: { color: t.col, width: 2.5 } });
          const tn = nullTI(t.T1, TR.get()); t1.push({ x: [tn], y: [0], mode: 'markers', marker: { color: t.col, size: 10, symbol: 'x' }, showlegend: false, hovertemplate: `${t.name} null TI = ${tn.toFixed(0)} ms` }); });
        t1.push(vline(TI.get()));
        UI.plot(pl1, t1, LAY(`IR S(TI),  TR=${TR.get()} ms  (×: null TI)`, { xaxis: { title: 'TI (ms)' }, yaxis: { title: 'S / M₀ (magnitude)', range: [0, 1.05] } }));
        eq = 'S = ρ |1 − 2e^{−TI/T1} + e^{−TR/T1}|   [180°: M_z=−M₀; TI boyunca toparlanma; |·|: magnitude görüntü işareti kaybeder]   null: 1−2e^{−TI/T1}+e^{−TR/T1}=0 → TI_null = T1 ln[2/(1+e^{−TR/T1})] → TR≫T1: T1 ln2';
        extra = list.map(t => `${t.name}: T1 ln2 = ${(t.T1 * Math.LN2).toFixed(0)} ms,  TI_null(TR=${TR.get()}) = ${nullTI(t.T1, TR.get()).toFixed(0)} ms,  S(TI=${TI.get()}) = ${f3(sIR(t, TR.get(), TI.get()))}${Math.abs(TI.get() - nullTI(t.T1, TR.get())) < 0.05 * t.T1 ? '  ← bastırıldı (null)' : ''}`).join('\n')
          + '\nSTIR: yağın null TI\'sı (~' + (C.tissues['Yağ'].T1 * Math.LN2).toFixed(0) + ' ms) ile yağ baskılama;  FLAIR: BOS null (~' + (C.tissues['BOS'].T1 * Math.LN2).toFixed(0) + ' ms, TR ≫ T1 için).';
      }
      // çubuk grafik + kontrast
      const sA = sigAt(A, md), sB = sigAt(B, md);
      const bars = list.map(t => sigAt(t, md));
      UI.plot(pl3, [{ x: list.map(t => t.name), y: bars, type: 'bar', marker: { color: list.map(t => t.col) }, name: 'S', showlegend: false, text: bars.map(f3), textposition: 'outside' }],
        { title: `S @ ${md === 'se' ? `TR=${TR.get()}, TE=${TE.get()}` : md === 'ir' ? `TR=${TR.get()}, TI=${TI.get()}` : `TR=${TR.get()}, TE=${TE.get()}, α=${alpha.get()}°`}`, yaxis: { title: 'S / M₀', range: [0, 1.15] }, margin: { l: 50, r: 10, t: 35, b: 45 } });
      rd.set(`${eq}\n${extra}\nKontrast (A=${A.name}, B=${B.name}): S_A=${f3(sA)}  S_B=${f3(sB)}  fark S_A−S_B=${(sA - sB >= 0 ? '+' : '') + f3(sA - sB)}  oran S_A/S_B=${sB > 1e-9 ? (sA / sB).toFixed(2) : '∞'}  → ${sA > sB ? A.name + ' daha parlak' : sA < sB ? B.name + ' daha parlak' : 'eşit'}`);
    };
    function nullTI(T1, TRv) { return T1 * Math.log(2 / (1 + E(TRv, T1))); }
    draw(); return { draw };
  });

  /* ===== t1wsim: phantom → sekans denklemi → k‑space → gürültü → görüntü =====
   * data-params: N (64|128), seq ('se'|'gre'), TR, TE, alpha (°), T2p (ms), sigma (görüntü‑alanı gürültü σ, S/M₀ birimi)
   */
  mrsim.register('t1wsim', (root, p) => {
    const { ctrl, view, info } = UI.panel(root);
    const Nsel = UI.select(ctrl, 'Matris N', [64, 128], String(p.N ?? 64), () => run());
    const seq = UI.select(ctrl, 'Sekans', [{ value: 'se', label: 'Spin echo' }, { value: 'gre', label: 'Spoiled GRE' }], p.seq ?? 'se', () => run());
    const TR = UI.slider(ctrl, { label: 'TR', min: 10, max: 6000, step: 10, value: p.TR ?? 500, unit: 'ms' }, () => run());
    const TE = UI.slider(ctrl, { label: 'TE', min: 1, max: 300, step: 1, value: p.TE ?? 15, unit: 'ms' }, () => run());
    const alpha = UI.slider(ctrl, { label: 'α (GRE)', min: 1, max: 90, step: 1, value: p.alpha ?? 30, unit: '°' }, () => run());
    const T2p = UI.slider(ctrl, { label: "T₂′ (GRE için T₂*)", min: 5, max: 500, step: 5, value: p.T2p ?? 50, unit: 'ms' }, () => run());
    const sigma = UI.slider(ctrl, { label: 'Gürültü σ (görüntü, S/M₀)', min: 0, max: 0.3, step: 0.005, value: p.sigma ?? 0.03, fmt: v => v.toFixed(3) }, () => run());
    const preset = (tr, te) => { TR.set(tr); TE.set(te); seq.set('se'); run(); };
    UI.button(ctrl, 'T1w preset (TR 500 / TE 15)', () => preset(500, 15)); UI.button(ctrl, 'T2w preset (TR 4000 / TE 100)', () => preset(4000, 100)); UI.button(ctrl, 'PD preset (TR 4000 / TE 15)', () => preset(4000, 15));
    UI.button(ctrl, 'Yeni gürültü', () => run());
    const mk = () => { const d = UI.plotDiv(view, 250); d.style.flex = '1 1 200px'; d.style.minWidth = '180px'; return d; };
    const pA = mk(), pB = mk(), pC = mk(); const rd = UI.readout(info, '');
    const cache = {}; const maps = (n) => cache[n] || (cache[n] = M.phantomMaps(n));
    const sigOf = (tis) => { const a = M.rad(alpha.get()); return seq.get() === 'se' ? sSE(tis, TR.get(), TE.get()) : sGRE(tis, TR.get(), TE.get(), a, T2star(tis.T2, T2p.get())); };
    const run = () => {
      const n = +Nsel.get(), mp = maps(n), sg = sigma.get();
      // 1) sekans denklemi her voksele: kompleks görüntü (faz 0)
      const re = M.zeros2(n), im = M.zeros2(n);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (mp.T1[y][x] > 0) re[y][x] = sigOf({ T1: mp.T1[y][x], T2: mp.T2[y][x], rho: mp.rho[y][x] });
      // 2) k‑space
      const [kr, ki] = M.fft2c(re, im);
      // 3) kompleks Gauss gürültü: k‑uzayında σ_k = σ·N → görüntüde σ (ifft2c 1/N² ölçekler, N² bağımsız terim toplanır)
      const sk = sg * n; if (sg > 0) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { kr[y][x] += sk * M.gaussian(); ki[y][x] += sk * M.gaussian(); }
      // 4) ters FFT → magnitude
      const [ir, ii] = M.ifft2c(kr, ki); const mag = M.mag2(ir, ii);
      const logk = kr.map((r, y) => r.map((v, x) => Math.log10(1 + Math.hypot(v, ki[y][x]))));
      UI.heatmap(pA, mp.T1, 'T₁ haritası (ms)', { colorscale: 'Viridis', reverse: false });
      UI.heatmap(pB, logk, 'k‑uzayı  log₁₀(1+|S(k)|)', { colorscale: 'Greys', reverse: false });
      UI.heatmap(pC, mag, `Rekonstrüksiyon |IFFT| (${seq.get() === 'se' ? 'SE' : 'GRE'}), ölçek 0–1`, { colorscale: 'Greys', reverse: false, zmin: 0, zmax: 1 });
      // readout: doku sinyalleri, parlaklık sırası, SNR
      const sig = TISSUE_NAMES.map(nm => ({ name: nm, S: sigOf(C.tissues[nm]) })).sort((a, b) => b.S - a.S);
      const sWM = sig.find(s => s.name === 'Beyaz cevher').S, sCSF = sig.find(s => s.name === 'BOS').S, sGM = sig.find(s => s.name === 'Gri cevher').S;
      const lab = mp.labels; let sum = 0, cnt = 0, bsum = 0, bsum2 = 0, bcnt = 0;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { if (lab[y][x] === 2) { sum += mag[y][x]; cnt++; } else if (lab[y][x] === 0 && (x < n / 8 || x >= n - n / 8) && (y < n / 8 || y >= n - n / 8)) { bsum += mag[y][x]; bsum2 += mag[y][x] ** 2; bcnt++; } }
      const meanWM = sum / Math.max(cnt, 1), bgStd = Math.sqrt(Math.max(bsum2 / Math.max(bcnt, 1) - (bsum / Math.max(bcnt, 1)) ** 2, 0));
      const snrTheo = sg > 0 ? sWM / sg : Infinity, snrMeas = bgStd > 0 ? meanWM / (bgStd / 0.655) : Infinity;
      const list = TISSUE_NAMES.map(nm => C.tissues[nm]);
      const rejim = regime(TR.get(), TE.get(), list).split('\n').pop().replace('→ Rejim: ', '');
      const auto = `${sCSF > sWM ? 'BOS beyaz cevherden PARLAK' : 'BOS beyaz cevherden KOYU'} (S_BOS/S_BC = ${(sCSF / Math.max(sWM, 1e-9)).toFixed(2)});  ${sGM > sWM ? 'gri cevher > beyaz cevher' : 'beyaz cevher > gri cevher'}  → ${seq.get() === 'se' ? rejim : 'GRE: α=' + alpha.get() + '° (Ernst_BC=' + ernst(TR.get(), C.tissues['Beyaz cevher'].T1).toFixed(0) + '°), ' + rejim.replace('T2 ağırlıklı', 'T2* ağırlıklı')} görünümü.`;
      rd.set(`${seq.get() === 'se' ? 'S = ρ(1−e^{−TR/T1})e^{−TE/T2}' : 'S = ρ sinα(1−E1)/(1−E1cosα) e^{−TE/T2*}'}  her voksele uygulandı → fft2c → +N(0,σ_k²) kompleks → ifft2c → |·|   (N=${n}, σ_k = σ·N = ${(sg * n).toFixed(2)})\n`
        + 'Doku sinyalleri (parlaktan koyuya): ' + sig.map(s => `${s.name} ${f3(s.S)}`).join('  >  ') + `\n${auto}\nSNR (beyaz cevher): teorik S/σ = ${isFinite(snrTheo) ? snrTheo.toFixed(1) : '∞'};  ölçülen mean(BC)/[std(arka plan)/0.655] = ${isFinite(snrMeas) ? snrMeas.toFixed(1) : '∞'}   (magnitude arka planı Rayleigh: std = 0.655σ)`);
    };
    run(); return { run };
  });

  /* ===== noise: kompleks Gauss gürültü, NEX, Rician/Rayleigh, SNR ölçeklemesi =====
   * data-params: sigma, NEX (1–16), A (sinyal genliği), vox (mm, izotropik), bw (Hz/piksel), n (örnek sayısı)
   */
  mrsim.register('noise', (root, p) => {
    const { ctrl, view, info } = UI.panel(root);
    const A = UI.slider(ctrl, { label: 'Sinyal genliği A', min: 0, max: 5, step: 0.1, value: p.A ?? 1, fmt: v => v.toFixed(1) }, () => draw());
    const sig = UI.slider(ctrl, { label: 'Gürültü σ (kanal başına)', min: 0.05, max: 2, step: 0.05, value: p.sigma ?? 0.5, fmt: v => v.toFixed(2) }, () => draw());
    const NEX = UI.slider(ctrl, { label: 'NEX (ortalama sayısı)', min: 1, max: 16, step: 1, value: p.NEX ?? 1 }, () => draw());
    const vox = UI.slider(ctrl, { label: 'Voksel boyutu (izotropik)', min: 0.5, max: 3, step: 0.1, value: p.vox ?? 1, unit: 'mm', fmt: v => v.toFixed(1) }, () => draw());
    const bw = UI.slider(ctrl, { label: 'Okuma bant genişliği', min: 50, max: 1000, step: 10, value: p.bw ?? 200, unit: 'Hz/px' }, () => draw());
    UI.button(ctrl, 'Yeni gürültü', () => draw());
    const n = p.n ?? 4000;
    const pl1 = UI.plotDiv(view, 280), pl2 = UI.plotDiv(view, 280); const pl3 = UI.plotDiv(view, 250); pl3.style.flex = '0 1 250px'; pl3.style.minWidth = '200px'; const rd = UI.readout(info, '');
    /** I0(x)·e^{−x} (ölçekli değiştirilmiş Bessel, Abramowitz–Stegun 9.8.1–9.8.2) */
    const i0e = (x) => { x = Math.abs(x); if (x < 3.75) { const t = (x / 3.75) ** 2; return Math.exp(-x) * (1 + t * (3.5156229 + t * (3.0899424 + t * (1.2067492 + t * (0.2659732 + t * (0.0360768 + t * 0.0045813)))))); }
      const t = 3.75 / x; return (0.39894228 + t * (0.01328592 + t * (0.00225319 + t * (-0.00157565 + t * (0.00916281 + t * (-0.02057706 + t * (0.02635537 + t * (-0.01647633 + t * 0.00392377)))))))) / Math.sqrt(x); };
    const rician = (m, a, s) => m <= 0 ? 0 : m / (s * s) * Math.exp(-((m - a) ** 2) / (2 * s * s)) * i0e(m * a / (s * s));
    const gauss = (x, mu, s) => Math.exp(-((x - mu) ** 2) / (2 * s * s)) / (s * Math.sqrt(2 * Math.PI));
    const pm = M.phantomMaps(32);
    const draw = () => {
      const a = A.get(), s = sig.get(), nex = Math.round(NEX.get());
      // NEX ortalaması: her örnek NEX bağımsız kompleks ölçümün ortalaması
      const sample = (k) => { const re = new Array(n), im = new Array(n); for (let i = 0; i < n; i++) { let r = 0, q = 0; for (let j = 0; j < k; j++) { r += s * M.gaussian(); q += s * M.gaussian(); } re[i] = a + r / k; im[i] = q / k; } return [re, im]; };
      const [re, im] = sample(nex); const mag = re.map((r, i) => Math.hypot(r, im[i]));
      const stdRe = Math.sqrt(re.reduce((acc, v) => acc + (v - a) ** 2, 0) / n);
      // SNR vs NEX: ölçülen ve teorik
      const ks = M.range(16).map(i => i + 1); const meas = ks.map(k => { const [r] = sample(k); const sd = Math.sqrt(r.reduce((acc, v) => acc + (v - a) ** 2, 0) / n); return a / sd; });
      const theo = ks.map(k => a / s * Math.sqrt(k));
      UI.plot(pl1, [{ x: ks, y: theo, name: 'teorik  SNR = (A/σ)·√NEX', line: { color: K.Mz, width: 2.5 } }, { x: ks, y: meas, mode: 'markers', name: 'ölçülen  A / std(Re kanalı)', marker: { color: K.Mx, size: 8 } }, vline(nex, 0, Math.max(...theo) * 1.05)],
        LAY('SNR ∝ √NEX  (4× süre → 2× SNR)', { xaxis: { title: 'NEX' }, yaxis: { title: 'SNR', rangemode: 'tozero' } }));
      // histogramlar
      const sN = s / Math.sqrt(nex); const xs = M.linspace(Math.min(-4 * sN, a - 4 * sN), a + 5 * sN, 300);
      UI.plot(pl2, [{ x: re, type: 'histogram', histnorm: 'probability density', name: 'Re kanalı (I) örnekleri', marker: { color: 'rgba(214,39,40,.45)' }, nbinsx: 60 },
        { x: mag, type: 'histogram', histnorm: 'probability density', name: '|z| magnitude örnekleri', marker: { color: 'rgba(148,103,189,.45)' }, nbinsx: 60 },
        { x: xs, y: xs.map(x => gauss(x, a, sN)), name: 'Gauss N(A, σ_N²)', line: { color: K.Mx, width: 2 } },
        { x: xs, y: xs.map(x => rician(x, a, sN)), name: a / sN < 0.05 ? 'Rayleigh (A=0)' : 'Rician(A, σ_N)', line: { color: K.M, width: 2 } }],
        LAY(`Dağılımlar,  σ_N = σ/√NEX = ${sN.toFixed(3)}`, { xaxis: { title: 'değer' }, yaxis: { title: 'olasılık yoğunluğu' }, barmode: 'overlay' }));
      // phantom üzerinde gürültü örneği (NEX ortalamalı)
      const img = pm.rho.map(r => r.map(v => { let x = 0, y = 0; for (let j = 0; j < nex; j++) { x += s * M.gaussian(); y += s * M.gaussian(); } return Math.hypot(a * v + x / nex, y / nex); }));
      UI.heatmap(pl3, img, `|A·ρ + n|  (NEX=${nex})`, { colorscale: 'Greys', reverse: false, zmin: 0, zmax: Math.max(a, 1) * 1.2 });
      // SNR ölçeklemesi
      const relVox = vox.get() ** 3, relBW = Math.sqrt(200 / bw.get()), rel = relVox * relBW * Math.sqrt(nex);
      const snrN = a / sN, magMean = mag.reduce((x, y) => x + y, 0) / n, rayMean = sN * Math.sqrt(Math.PI / 2);
      rd.set(`z = A + (n_I + i n_Q),  n_I, n_Q ~ N(0, σ²) bağımsız (I/Q kanalları).  NEX ortalama: σ_N = σ/√NEX = ${sN.toFixed(3)}  → SNR = A/σ_N = ${snrN.toFixed(2)}  (ölçülen std(Re) = ${stdRe.toFixed(3)}, SNR_ölç = ${(a / stdRe).toFixed(2)})\n`
        + `Magnitude |z|: Rician; ${snrN < 1 ? 'SNR < 1 → Rayleigh benzeri: ortalama ≈ σ_N√(π/2) = ' + rayMean.toFixed(3) + ' (ölçülen ' + magMean.toFixed(3) + ') — sinyal olmasa da |z| > 0: gürültü tabanı!' : snrN > 3 ? 'SNR ≫ 1 → Gauss\'a yaklaşır, ortalama ≈ A (ölçülen ' + magMean.toFixed(3) + ')' : 'ara rejim: ortalama A\'dan büyük yanlı (ölçülen ' + magMean.toFixed(3) + ' > A=' + a.toFixed(2) + ')'}\n`
        + `Ölçekleme: SNR ∝ Δx·Δy·Δz · √(NEX / BW)  → referansa (1 mm³, 200 Hz/px, NEX 1) göre: voksel ${vox.get().toFixed(1)}³ = ${relVox.toFixed(2)}×,  bant genişliği √(200/${bw.get()}) = ${relBW.toFixed(2)}×,  √NEX = ${Math.sqrt(nex).toFixed(2)}×  → toplam ${rel.toFixed(2)}×\n`
        + `Ödünleşim: küçük voksel → çözünürlük ↑ SNR ↓ (hacimle);  yüksek BW → okuma kısa, kimyasal kayma/distorsiyon ↓ ama SNR ∝ 1/√BW;  NEX → süre ∝ NEX, SNR ∝ √NEX.`);
    };
    draw(); return { draw };
  });
})(window.mrsim);
