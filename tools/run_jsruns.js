// qmd içindeki .js-run bloklarını Node'da çalıştırır: node tools/run_jsruns.js site/modules/mXX-*.qmd
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const stubEl = () => ({ dataset: {}, style: {}, classList: { add() {}, remove() {} }, append() {}, addEventListener() {}, setAttribute() {}, querySelectorAll: () => [], querySelector: () => null, getContext: () => null });
const window = { document: { readyState: 'complete', addEventListener() {}, querySelectorAll: () => [], createElement: stubEl, documentElement: stubEl() }, matchMedia: () => ({ matches: false }), performance: { now: () => 0 }, requestAnimationFrame() {}, setTimeout() {}, console };
window.window = window; const ctx = vm.createContext(window);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'site/assets/js/mrsim/mrsim.js'), 'utf8'), ctx);
const mrsim = ctx.mrsim; let bad = 0, n = 0;
for (const f of process.argv.slice(2)) {
  const txt = fs.readFileSync(f, 'utf8'); const re = /<div class="js-run"><pre>([\s\S]*?)<\/pre><\/div>/g; let m;
  while ((m = re.exec(txt))) { n++; const src = m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'); const out = [];
    const log = (...a) => out.push(a.map(x => typeof x === 'object' ? JSON.stringify(x) : String(x)).join(' '));
    try { new Function('mrsim', 'M', 'C', 'log', 'print', src)(mrsim, mrsim.math, mrsim.C, log, log); if (!out.length) { bad++; console.log(`UYARI ${path.basename(f)} blok ${n}: çıktı yok`); } if (out.some(o => /NaN|undefined/.test(o))) { bad++; console.log(`UYARI ${path.basename(f)} blok ${n}: NaN/undefined:`, out.join(' | ').slice(0, 200)); } }
    catch (e) { bad++; console.log(`HATA ${path.basename(f)} blok ${n}: ${e.message}\n  ${src.slice(0, 200)}`); } }
}
console.log(`${n} js-run bloğu, ${bad} sorun`); process.exit(bad ? 1 : 0);
