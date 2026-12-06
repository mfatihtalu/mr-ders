/* mrsim — MR Ders Kiti simülasyon çekirdeği
 * Bağımlılık: Plotly (window.Plotly, 2D grafikler için). 3B çizimler kendi canvas motorunu kullanır.
 * Kullanım: <div class="mrsim" data-sim="precession" data-params='{"B0":3}'></div>
 * Konvansiyon: presesyon dM/dt = γ M × B  (ω = −γB0 ẑ: +z'den bakınca saat yönü)
 */
(function (global) {
  'use strict';
  const mrsim = { registry: {}, instances: [] };

  /* ---------- Sabitler ---------- */
  mrsim.C = {
    gamma: 2.6752218744e8,        // rad/s/T  (proton)
    gammabar: 42.577478518e6,       // Hz/T
    hbar: 1.054571817e-34,        // J s
    kB: 1.380649e-23,             // J/K
    mu_p: 1.41060679736e-26,      // J/T
    tissues: {                    // 3 T civarı tipik değerler (ms)
      'Beyaz cevher': { T1: 830, T2: 80, rho: 0.70 },
      'Gri cevher':   { T1: 1330, T2: 110, rho: 0.85 },
      'BOS':          { T1: 4000, T2: 2000, rho: 1.00 },
      'Yağ':          { T1: 380, T2: 60, rho: 0.95 },
      'Kas':          { T1: 1400, T2: 40, rho: 0.80 },
    }
  };

  /* ---------- Matematik ---------- */
  const M = mrsim.math = {};
  M.linspace = (a, b, n) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));
  M.range = (n) => Array.from({ length: n }, (_, i) => i);
  M.clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  M.deg = (r) => r * 180 / Math.PI;
  M.rad = (d) => d * Math.PI / 180;
  M.cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  M.dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  M.norm = (a) => Math.hypot(a[0], a[1], a[2]);
  M.add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  M.scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  M.gaussian = () => { // Box–Muller
    let u = 0, v = 0; while (u === 0) u = Math.random(); while (v === 0) v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  /** RK4 tek adım: y' = f(t, y), y dizi */
  M.rk4 = (f, t, y, h) => {
    const k1 = f(t, y);
    const k2 = f(t + h / 2, y.map((yi, i) => yi + h / 2 * k1[i]));
    const k3 = f(t + h / 2, y.map((yi, i) => yi + h / 2 * k2[i]));
    const k4 = f(t + h, y.map((yi, i) => yi + h * k3[i]));
    return y.map((yi, i) => yi + h / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
  };
  M.euler = (f, t, y, h) => { const k = f(t, y); return y.map((yi, i) => yi + h * k[i]); };
  /** Bloch sağ tarafı. B: [Bx,By,Bz] (T, rotating veya lab frame), zaman birimleri s. */
  M.blochRHS = (Mv, B, T1, T2, M0, gamma) => {
    const c = M.cross(Mv, B);
    return [gamma * c[0] - Mv[0] / T2, gamma * c[1] - Mv[1] / T2, gamma * c[2] - (Mv[2] - M0) / T1];
  };
  /** Yerinde radix‑2 FFT (N = 2^k). sign=-1 ileri, +1 ters (1/N ölçeklemesi uygulanır). */
  M.fft = (re, im, sign = -1) => {
    const n = re.length; if (n & (n - 1)) throw new Error('FFT: N 2^k olmalı');
    for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit;
      if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
    for (let len = 2; len <= n; len <<= 1) {
      const ang = sign * 2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
      for (let i = 0; i < n; i += len) { let cr = 1, ci = 0;
        for (let j = 0; j < len / 2; j++) {
          const ur = re[i + j], ui = im[i + j];
          const vr = re[i + j + len / 2] * cr - im[i + j + len / 2] * ci;
          const vi = re[i + j + len / 2] * ci + im[i + j + len / 2] * cr;
          re[i + j] = ur + vr; im[i + j] = ui + vi; re[i + j + len / 2] = ur - vr; im[i + j + len / 2] = ui - vi;
          const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } }
    if (sign > 0) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
    return [re, im];
  };
  M.fftshift = (a) => { const n = a.length, h = Math.floor(n / 2); return a.slice(h).concat(a.slice(0, h)); };
  M.ifftshift = (a) => { const n = a.length, h = Math.ceil(n / 2); return a.slice(h).concat(a.slice(0, h)); };
  /** 2D FFT: re, im  N×N (dizi dizisi). sign=-1 ileri, +1 ters. Merkezli (fftshift'li) sürüm: fft2c */
  M.fft2 = (re, im, sign = -1) => {
    const n = re.length; const R = re.map(r => r.slice()), I = im.map(r => r.slice());
    for (let y = 0; y < n; y++) M.fft(R[y], I[y], sign);
    for (let x = 0; x < n; x++) { const cr = R.map(r => r[x]), ci = I.map(r => r[x]); M.fft(cr, ci, sign);
      for (let y = 0; y < n; y++) { R[y][x] = cr[y]; I[y][x] = ci[y]; } }
    return [R, I];
  };
  M.fftshift2 = (a) => M.fftshift(a.map(r => M.fftshift(r)));
  M.ifftshift2 = (a) => M.ifftshift(a.map(r => M.ifftshift(r)));
  /** merkezli ileri: k = fftshift(fft2(ifftshift(x))) */
  M.fft2c = (re, im) => { const [R, I] = M.fft2(M.ifftshift2(re), M.ifftshift2(im), -1); return [M.fftshift2(R), M.fftshift2(I)]; };
  M.ifft2c = (re, im) => { const [R, I] = M.fft2(M.ifftshift2(re), M.ifftshift2(im), +1); return [M.fftshift2(R), M.fftshift2(I)]; };
  M.mag2 = (re, im) => re.map((r, y) => r.map((v, x) => Math.hypot(v, im[y][x])));
  M.phase2 = (re, im) => re.map((r, y) => r.map((v, x) => Math.atan2(im[y][x], v)));
  M.zeros2 = (n, m = n) => Array.from({ length: n }, () => new Array(m).fill(0));
  M.max2 = (a) => a.reduce((mx, r) => Math.max(mx, ...r), -Infinity);
  /** Basit Shepp–Logan benzeri phantom: doku etiketleri (0 arka plan,1..k) N×N */
  M.phantomLabels = (n) => {
    const L = M.zeros2(n); const c = (n - 1) / 2;
    const ell = [ // [cx, cy, a, b, angle(deg), label]
      [0, 0, 0.72, 0.9, 0, 1], [0, 0, 0.66, 0.84, 0, 2], [0.22, 0, 0.11, 0.31, -18, 3], [-0.22, 0, 0.16, 0.41, 18, 3],
      [0, 0.35, 0.21, 0.25, 0, 4], [0, 0.1, 0.046, 0.046, 0, 5], [0, -0.1, 0.046, 0.046, 0, 5],
      [-0.08, -0.6, 0.046, 0.023, 0, 4], [0, -0.6, 0.023, 0.023, 0, 4], [0.06, -0.6, 0.023, 0.046, 0, 4]];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const X = (x - c) / c, Y = -(y - c) / c;
      for (const [cx, cy, a, b, th, lab] of ell) { const t = M.rad(th), dx = X - cx, dy = Y - cy;
        const xr = dx * Math.cos(t) + dy * Math.sin(t), yr = -dx * Math.sin(t) + dy * Math.cos(t);
        if ((xr / a) ** 2 + (yr / b) ** 2 <= 1) L[y][x] = lab; } }
    return L;
  };
  /** Etiket haritasından T1/T2/ρ haritaları (ms). Etiket→doku eşlemesi. */
  M.phantomMaps = (n) => {
    const L = M.phantomLabels(n); const T = mrsim.C.tissues;
    const tab = { 1: T['Yağ'], 2: T['Beyaz cevher'], 3: T['Gri cevher'], 4: T['BOS'], 5: T['Kas'] };
    const T1 = M.zeros2(n), T2 = M.zeros2(n), rho = M.zeros2(n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const t = tab[L[y][x]]; if (t) { T1[y][x] = t.T1; T2[y][x] = t.T2; rho[y][x] = t.rho; } }
    return { labels: L, T1, T2, rho };
  };

  /* ---------- UI yardımcıları ---------- */
  const UI = mrsim.ui = {};
  UI.el = (tag, attrs = {}, ...children) => { const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) { if (k === 'class') e.className = v; else if (k === 'style') e.style.cssText = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v); }
    for (const c of children) e.append(c); return e; };
  UI.panel = (root) => { root.classList.add('mrsim-root');
    const ctrl = UI.el('div', { class: 'mrsim-ctrl' }); const view = UI.el('div', { class: 'mrsim-view' });
    const info = UI.el('div', { class: 'mrsim-info' }); root.append(ctrl, view, info); return { ctrl, view, info }; };
  /** slider: {label,min,max,step,value,unit,fmt} → {get, set, onChange} */
  UI.slider = (parent, o, onChange) => {
    const id = 'sl' + Math.random().toString(36).slice(2, 8);
    const out = UI.el('span', { class: 'mrsim-val' });
    const inp = UI.el('input', { type: 'range', id, min: o.min, max: o.max, step: o.step ?? 'any', value: o.value });
    const lab = UI.el('label', { for: id }, o.label + ' '); lab.append(out);
    const row = UI.el('div', { class: 'mrsim-row' }, lab, inp); parent.append(row);
    const fmt = o.fmt || ((v) => (Math.abs(v) >= 100 || Number.isInteger(v) ? v.toFixed(0) : v.toPrecision(3)));
    const show = () => { out.textContent = fmt(+inp.value) + (o.unit ? ' ' + o.unit : ''); };
    inp.addEventListener('input', () => { show(); onChange && onChange(+inp.value); }); show();
    return { get: () => +inp.value, set: (v) => { inp.value = v; show(); }, input: inp };
  };
  UI.select = (parent, label, options, value, onChange) => {
    const sel = UI.el('select'); for (const o of options) { const opt = UI.el('option', { value: o.value ?? o }, o.label ?? o); sel.append(opt); }
    sel.value = value; sel.addEventListener('change', () => onChange && onChange(sel.value));
    parent.append(UI.el('div', { class: 'mrsim-row' }, UI.el('label', {}, label + ' '), sel)); return { get: () => sel.value, set: (v) => { sel.value = v; } };
  };
  UI.button = (parent, label, onClick, cls = '') => { const b = UI.el('button', { class: 'mrsim-btn ' + cls, type: 'button', onclick: onClick }, label); parent.append(b); return b; };
  UI.toggle = (parent, label, value, onChange) => {
    const cb = UI.el('input', { type: 'checkbox' }); cb.checked = value; cb.addEventListener('change', () => onChange && onChange(cb.checked));
    parent.append(UI.el('div', { class: 'mrsim-row' }, UI.el('label', {}, cb, ' ' + label))); return { get: () => cb.checked, set: (v) => { cb.checked = v; } };
  };
  UI.readout = (parent, html) => { const d = UI.el('div', { class: 'mrsim-readout' }); d.innerHTML = html; parent.append(d); return { set: (h) => { d.innerHTML = h; } }; };
  UI.canvas = (parent, w = 420, h = 360) => { const c = UI.el('canvas', { width: w, height: h, class: 'mrsim-canvas' }); parent.append(c); return c; };
  UI.plotDiv = (parent, h = 300) => { const d = UI.el('div', { class: 'mrsim-plot', style: `height:${h}px` }); parent.append(d); return d; };
  /** Plotly sarmalayıcı: tema‑uyumlu, hafif */
  UI.plot = (div, traces, layout = {}, config = {}) => {
    if (!global.Plotly) { div.textContent = 'Plotly yüklenemedi.'; return; }
    const dark = !!document.body && document.body.classList.contains('quarto-dark');   // mrkit.css ile aynı ölçüt: sayfanın kendi teması
    const base = { margin: { l: 55, r: 15, t: 30, b: 45 }, paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)',
      font: { size: 12, color: dark ? '#ddd' : '#222' }, legend: { orientation: 'h', y: 1.12 }, hovermode: 'closest',
      xaxis: { gridcolor: dark ? '#444' : '#e5e5e5', zerolinecolor: dark ? '#666' : '#bbb' }, yaxis: { gridcolor: dark ? '#444' : '#e5e5e5', zerolinecolor: dark ? '#666' : '#bbb' } };
    const L = Object.assign({}, base, layout); if (layout.xaxis) L.xaxis = Object.assign({}, base.xaxis, layout.xaxis); if (layout.yaxis) L.yaxis = Object.assign({}, base.yaxis, layout.yaxis);
    global.Plotly.react(div, traces, L, Object.assign({ displayModeBar: false, responsive: true }, config));
  };
  UI.heatmap = (div, z, title = '', opts = {}) => UI.plot(div, [{ z, type: 'heatmap', colorscale: opts.colorscale || 'Greys', reversescale: opts.reverse ?? true, showscale: false, zmin: opts.zmin, zmax: opts.zmax }],
    { title, xaxis: { visible: false, scaleanchor: 'y' }, yaxis: { visible: false, autorange: 'reversed' }, margin: { l: 5, r: 5, t: 28, b: 5 } });
  mrsim.colors = { Mx: '#d62728', My: '#2ca02c', Mz: '#1f77b4', M: '#9467bd', B0: '#111', B1: '#ff7f0e', acc: '#17becf' };

  /* ---------- Canvas 3B motoru ---------- */
  class Canvas3D {
    constructor(canvas, opts = {}) {
      this.cv = canvas; this.ctx = canvas.getContext('2d'); this.az = opts.az ?? -0.6; this.el = opts.el ?? 0.35; this.zoom = opts.zoom ?? 0.36;
      let drag = null;
      canvas.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
      canvas.addEventListener('pointermove', e => { if (!drag) return; this.az += (e.clientX - drag[0]) * 0.01; this.el = M.clamp(this.el + (e.clientY - drag[1]) * 0.01, -1.5, 1.5); drag = [e.clientX, e.clientY]; if (this.onRotate) this.onRotate(); });
      canvas.addEventListener('pointerup', () => drag = null); canvas.addEventListener('pointercancel', () => drag = null);
    }
    /** 3B → 2B (z yukarı). Dönen: [px, py, derinlik] */
    proj(v) { const [x, y, z] = v; const ca = Math.cos(this.az), sa = Math.sin(this.az), ce = Math.cos(this.el), se = Math.sin(this.el);
      const x1 = x * ca - y * sa, y1 = x * sa + y * ca; const y2 = y1 * ce - z * se, z2 = y1 * se + z * ce; // y1 derinlik ekseni
      const s = Math.min(this.cv.width, this.cv.height) * this.zoom; return [this.cv.width / 2 + x1 * s, this.cv.height / 2 - z2 * s, y2]; }
    clear() { this.ctx.clearRect(0, 0, this.cv.width, this.cv.height); }
    line(a, b, color = '#888', w = 1, dash = []) { const c = this.ctx, p = this.proj(a), q = this.proj(b); c.save(); c.strokeStyle = color; c.lineWidth = w; c.setLineDash(dash); c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.stroke(); c.restore(); }
    arrow(from, to, color, w = 2.5, label) { const c = this.ctx, p = this.proj(from), q = this.proj(to); const ang = Math.atan2(q[1] - p[1], q[0] - p[0]);
      c.save(); c.strokeStyle = color; c.fillStyle = color; c.lineWidth = w; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.stroke();
      const h = 9 + w; c.beginPath(); c.moveTo(q[0], q[1]); c.lineTo(q[0] - h * Math.cos(ang - 0.4), q[1] - h * Math.sin(ang - 0.4)); c.lineTo(q[0] - h * Math.cos(ang + 0.4), q[1] - h * Math.sin(ang + 0.4)); c.closePath(); c.fill();
      if (label) { c.font = 'bold 13px sans-serif'; c.fillText(label, q[0] + 6, q[1] - 6); } c.restore(); }
    text(v, s, color = '#666', font = '12px sans-serif') { const c = this.ctx, p = this.proj(v); c.save(); c.fillStyle = color; c.font = font; c.fillText(s, p[0] + 4, p[1] - 4); c.restore(); }
    path(pts, color, w = 1.5, alpha = 1) { if (pts.length < 2) return; const c = this.ctx; c.save(); c.globalAlpha = alpha; c.strokeStyle = color; c.lineWidth = w; c.beginPath();
      pts.forEach((p, i) => { const q = this.proj(p); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); }); c.stroke(); c.restore(); }
    circle(center, normal, r, color = '#bbb', w = 1, dash = []) { // normal: 'z'|'x'|'y'
      const pts = []; for (let i = 0; i <= 64; i++) { const t = 2 * Math.PI * i / 64, a = r * Math.cos(t), b = r * Math.sin(t);
        pts.push(normal === 'z' ? [center[0] + a, center[1] + b, center[2]] : normal === 'x' ? [center[0], center[1] + a, center[2] + b] : [center[0] + a, center[1], center[2] + b]); }
      const c = this.ctx; c.save(); c.setLineDash(dash); c.strokeStyle = color; c.lineWidth = w; c.beginPath(); pts.forEach((p, i) => { const q = this.proj(p); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); }); c.stroke(); c.restore(); }
    axes(len = 1.25, labels = { x: 'x', y: 'y', z: 'z' }) { const g = '#999';
      this.line([-len, 0, 0], [len, 0, 0], g, 1, [4, 4]); this.line([0, -len, 0], [0, len, 0], g, 1, [4, 4]); this.line([0, 0, -len], [0, 0, len], g, 1, [4, 4]);
      this.text([len, 0, 0], labels.x, g, 'italic 13px serif'); this.text([0, len, 0], labels.y, g, 'italic 13px serif'); this.text([0, 0, len], labels.z, g, 'italic 13px serif'); }
    sphere(r = 1, color = '#cfd8dc') { this.circle([0, 0, 0], 'z', r, color, 1); this.circle([0, 0, 0], 'x', r, color, 1, [3, 3]); this.circle([0, 0, 0], 'y', r, color, 1, [3, 3]);
      // dış çevre (görsel silüet)
      const c = this.ctx, p = this.proj([0, 0, 0]); c.save(); c.strokeStyle = color; c.beginPath(); c.arc(p[0], p[1], r * Math.min(this.cv.width, this.cv.height) * this.zoom, 0, 2 * Math.PI); c.stroke(); c.restore(); }
  }
  mrsim.Canvas3D = Canvas3D;

  /* ---------- Animasyon döngüsü ---------- */
  mrsim.animate = (fn) => { let running = true, last = performance.now();
    const loop = (now) => { if (!running) return; const dt = Math.min(0.05, (now - last) / 1000); last = now; fn(dt, now / 1000); requestAnimationFrame(loop); };
    requestAnimationFrame(loop); return { stop: () => running = false, start: () => { if (!running) { running = true; last = performance.now(); requestAnimationFrame(loop); } }, get running() { return running; } }; };

  /* ---------- Kayıt & montaj ---------- */
  mrsim.register = (name, fn) => { mrsim.registry[name] = fn; };
  mrsim.mount = (root = document) => {
    root.querySelectorAll('.mrsim:not([data-mounted])').forEach(el => {
      const name = el.dataset.sim; let params = {}; try { params = JSON.parse(el.dataset.params || '{}'); } catch (e) { console.warn('mrsim params JSON hatalı', el); }
      el.dataset.mounted = '1'; const fn = mrsim.registry[name];
      if (!fn) { el.innerHTML = `<div class="mrsim-missing">Simülasyon bulunamadı: <code>${name}</code></div>`; return; }
      try { const inst = fn(el, params); mrsim.instances.push({ name, el, inst }); } catch (e) { console.error('mrsim', name, e); el.innerHTML = `<div class="mrsim-missing">Hata (${name}): ${e.message}</div>`; }
    });
    mrsim.mountQuizzes(root); mrsim.mountRunners(root);
  };

  /* ---------- Mini soru / doğrulama ---------- */
  mrsim.mountQuizzes = (root) => {
    root.querySelectorAll('.quiz:not([data-mounted])').forEach(q => { q.dataset.mounted = '1';
      const explain = q.dataset.explain || ''; const fb = UI.el('div', { class: 'quiz-fb' });
      if (q.dataset.numeric !== undefined) { // sayısal cevap
        const ans = +q.dataset.numeric, tol = +(q.dataset.tol ?? Math.abs(ans) * 0.02 + 1e-9);
        const inp = UI.el('input', { type: 'text', class: 'quiz-num', placeholder: 'tahminin' + (q.dataset.unit ? ' (' + q.dataset.unit + ')' : '') });
        const btn = UI.el('button', { class: 'mrsim-btn', type: 'button' }, 'Kontrol et');
        btn.onclick = () => { const v = parseFloat(inp.value.replace(',', '.')); const ok = Math.abs(v - ans) <= tol;
          fb.className = 'quiz-fb ' + (ok ? 'ok' : 'no'); fb.innerHTML = (ok ? '✅ Doğru. ' : `❌ Beklenen ≈ ${ans}${q.dataset.unit ? ' ' + q.dataset.unit : ''}. `) + explain; };
        q.append(UI.el('div', { class: 'quiz-row' }, inp, btn), fb);
      } else { const correct = (q.dataset.answer || '').trim().toUpperCase(); const opts = q.querySelectorAll('.opt');
        opts.forEach(o => { o.addEventListener('click', () => { const ok = o.dataset.key.toUpperCase() === correct; opts.forEach(x => x.classList.remove('sel'));
          o.classList.add('sel'); fb.className = 'quiz-fb ' + (ok ? 'ok' : 'no'); fb.innerHTML = (ok ? '✅ Doğru. ' : '❌ Tekrar düşün. ') + (ok || q.dataset.showOnWrong === '1' ? explain : ''); }); });
        q.append(fb); }
    });
  };
  /* ---------- Tarayıcıda çalışan JS kod deneyleri ---------- */
  mrsim.mountRunners = (root) => {
    root.querySelectorAll('.js-run:not([data-mounted])').forEach(box => { box.dataset.mounted = '1';
      const code = box.querySelector('pre, code, textarea'); const src = code ? code.textContent : box.textContent;
      const ta = UI.el('textarea', { class: 'js-src', spellcheck: 'false' }); ta.value = src.trim(); ta.rows = Math.min(18, ta.value.split('\n').length + 1);
      const out = UI.el('pre', { class: 'js-out' }); const btn = UI.el('button', { class: 'mrsim-btn', type: 'button' }, '▶ Çalıştır');
      btn.onclick = () => { out.textContent = ''; const log = (...a) => { out.textContent += a.map(x => typeof x === 'number' ? (Number.isInteger(x) ? x : +x.toPrecision(6)) : typeof x === 'object' ? JSON.stringify(x) : String(x)).join(' ') + '\n'; };
        try { new Function('mrsim', 'M', 'C', 'log', 'print', ta.value)(mrsim, M, mrsim.C, log, log); } catch (e) { out.textContent += 'Hata: ' + e.message; } };
      box.innerHTML = ''; box.append(ta, btn, out); });
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => mrsim.mount()); else setTimeout(() => mrsim.mount(), 0);
  global.mrsim = mrsim;
})(window);
