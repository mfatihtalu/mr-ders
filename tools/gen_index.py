"""curriculum.json -> site/harita.qmd (öğrenme haritası), site/simulations.qmd ve _quarto.yml kenar çubuğu.

curriculum.json, site/modules/*.qmd'den üretilir (adım yapısı: modül başına aşama şeridi,
Girdi/Çıktı satırı, ardışık adım numaraları). Bu betik o haritadan gezinme sayfalarını kurar.
"""
import json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
c = json.load(open(ROOT / "curriculum/curriculum.json", encoding="utf-8"))
mods = {m["id"]: m for m in c["modules"]}
total = sum(len(m["steps"]) for m in c["modules"])

CHAIN = ("<span>proton</span><i>→</i><span>spin</span><i>→</i><span>μ</span><i>→</i><span>B₀</span><i>→</i><span>Zeeman</span>"
         "<i>→</i><span>M₀</span><i>→</i><span>Larmor</span><i>→</i><span>RF/B₁</span><i>→</i><span>rezonans</span><i>→</i>"
         "<span>Bloch</span><i>→</i><span>T₁/T₂/T₂*</span><i>→</i><span>sinyal</span><i>→</i><span>ADC</span><i>→</i>"
         "<span>gradient</span><i>→</i><span>spatial encoding</span><i>→</i><span>k‑uzayı</span><i>→</i><span>FFT</span>"
         "<i>→</i><span>görüntü</span><i>→</i><span>sekans</span><i>→</i><span>T1w</span>")

L = ['---', 'title: "Öğrenme Haritası"', f'subtitle: "{total} adım · {len(mods)} modül · {len(c["parts"])} bölüm"', '---', '',
     '::: {.chain}', CHAIN, ':::', '',
     '**Nasıl çalışılır:** Her modül ölçüm zincirinin bir aşamasıdır. Üstteki şerit aşamayı, **Girdi/Çıktı** satırı modülün neyi alıp '
     'neyi ürettiğini gösterir. Adımlar sırayla okunur; şekiller ve *Dene:* satırlı simülasyonlar sonucu gözle doğrulamak içindir. '
     'Jupyter laboratuvarı (`notebooks/`) aynı hesapları `mrlab` ile yapar.', '',
     'Mimari ve tasarım ilkeleri: `ARCHITECTURE.md`. Sembol sözlüğü: [Semboller](symbols.qmd). '
     'Tüm simülasyonlar tek sayfada: [Simülasyon Laboratuvarı](simulations.qmd).', '']
for p in c["parts"]:
    L += [f'## {p["id"]} · {p["title"]}', '', '| Modül | Adımlar | İçerik |', '|---|---|---|']
    for mid in p["modules"]:
        m = mods[mid]; a, b = m["step_range"]
        L.append(f'| [M{mid:02d} · {m["title"]}]({m["file"]}) | {a:03d}–{b:03d} ({len(m["steps"])}) | '
                 f'{m["steps"][0]["text"]} … {m["steps"][-1]["text"]} |')
    L.append('')
L += ['## Tüm adımlar', '']
for m in c["modules"]:
    L += [f'**M{m["id"]:02d} {m["title"]}** — ' + ' · '.join(f'[{s["id"]:03d}]({m["file"]}#s{s["id"]:03d})' for s in m["steps"]), '']
(ROOT / "site/harita.qmd").write_text('\n'.join(L[:-1]) + '\n', encoding="utf-8", newline="\n")

sims = [("phasor", "e^{iθ} fazör"), ("vec3", "Vektörler, nokta/çapraz çarpım"), ("ode", "Üstel ODE: Euler vs RK4"),
        ("zeeman", "Zeeman seviyeleri, Boltzmann, M₀"), ("precession", "Larmor presesyonu (lab / dönen çerçeve)"),
        ("ensemble", "Spin topluluğu, faz koherensi, dephasing"), ("rf", "RF/B₁, rezonans, flip açısı"), ("bloch", "Bloch denklemi çözücü"),
        ("relax", "T₁ / T₂ / T₂* / IR eğrileri"), ("fid", "Kompleks FID, I/Q, spektrum"), ("sampling", "ADC, Nyquist, aliasing"),
        ("spinecho", "Spin echo: faz yelpazesi ve echo"), ("gradient", "Gradient: B(x), yerel frekans, faz birikimi"),
        ("encoding", "Frekans / faz kodlama"), ("fft1d", "1D FFT gezgini"), ("kspace", "k‑uzayı ↔ görüntü, maskeler"),
        ("radon", "Radon, sinogram, FBP, Fourier slice ↔ k‑space"), ("sequence", "Pulse sequence zaman çizelgesi → k yörüngesi"),
        ("trajectory", "k‑uzayı doldurma stratejileri"), ("epi", "EPI: distortion, T₂* kaybı, ghost"), ("pipeline", "Rekonstrüksiyon pipeline"),
        ("contrast", "Sekans denklemi: T1w/T2w/PD, Ernst, steady‑state, IR"), ("t1wsim", "Uçtan uca T1w simülasyonu"),
        ("noise", "Gürültü, SNR, averaging, Rician")]
S = ['---', 'title: "Simülasyon Laboratuvarı"', 'subtitle: "Tüm etkileşimli bileşenler tek sayfada"', '---', '',
     'Her bileşen ilgili modülde adım bağlamıyla birlikte de yer alır; bu sayfa hızlı deney içindir.', '']
for n, t in sims:
    S += [f'## `{n}` — {t}', '', f'<div class="mrsim" data-sim="{n}"></div>', '']
(ROOT / "site/simulations.qmd").write_text('\n'.join(S[:-1]) + '\n', encoding="utf-8", newline="\n")
print("harita.qmd, simulations.qmd yazıldı")

# --- _quarto.yml kenar çubuğu (yalnız var olan dosyalar) ---
side = "  sidebar:\n    style: docked\n    collapse-level: 1\n    contents:\n      - harita.qmd\n"
for p in c["parts"]:
    side += f'      - section: "{p["id"]} · {p["title"]}"\n        contents:\n'
    for mid in p["modules"]:
        if (ROOT / "site" / mods[mid]["file"]).exists():
            side += f'          - {mods[mid]["file"]}\n'
yml = ROOT / "site/_quarto.yml"; y = yml.read_text(encoding="utf-8")
y = re.sub(r"  sidebar:.*?(?=\nformat:)", side.rstrip("\n"), y, flags=re.S)
yml.write_text(y, encoding="utf-8", newline="\n"); print("_quarto.yml kenar çubuğu güncellendi")
