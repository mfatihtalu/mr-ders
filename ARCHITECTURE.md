# MR Ders Kiti — Mimari ve Modül Yapısı

**Ders:** MR Fiziği ve Görüntüleme — Atomdan T1‑Weighted Görüntüye
**Hedef kitle:** Bilgisayar Mühendisliği lisansüstü öğrencileri
**Kapsam:** 112 adım · 27 modül (M00–M26) · 8 bölüm (P1–P8)
**Harita:** `curriculum/curriculum.json` — `site/modules/*.qmd` ile birebir; her adımın `kaynak` alanı, dersin ilk sürümündeki
480 adımlık listede hangi adımları kapsadığını verir.

---

## 1. Öğrenme zinciri (tek omurga)

```
hidrojen protonu → spin → manyetik moment μ → B0 → Zeeman (ΔE=ħγB0) → Boltzmann → M0
→ Larmor (ω0=γB0) → rotating frame → RF/B1 → rezonans → flip angle (α=γB1τ)
→ Bloch denklemleri → T1 / T2 / T2* → Faraday indüksiyonu → kompleks sinyal (I/Q) → FID
→ ADC / Nyquist → spin echo (TE) → gradientler (B=B0+G·r) → faz birikimi φ=γ∫G·r dt
→ spatial encoding (slice / freq / phase) → k(t)=γ/2π ∫G dt → k‑space → S(k)=∫ρ(r)e^{-i2πk·r}dr
→ DFT/FFT → 2D IFFT → |görüntü| → pulse sequence (TR, TE, α) → T1‑weighted kontrast
→ gürültü/SNR → artefaktlar → hızlı görüntüleme (paralel, EPI, 3B) → donanım → genel sinyal denklemi → rekonstrüksiyon
```

**Algoritmik ilke:** her modül bu zincirin **tek bir aşamasıdır** ve yalnız bir sonraki aşamaya geçmek için gereken bilgiyi verir.
Bir kavram ve bir simülasyon dersin tek bir yerinde anlatılır; sonraki kullanımlar o adıma atıf yapar.
Bir adım yalnız daha önce tanımlanmış sembolleri kullanır (ilk tanımlar: `site/symbols.qmd`).
Radon/CT karşılaştırması (M21) zincirin yan dalıdır: Fourier dilim teoremi ile k‑uzayına bağlanır.

## 2. Bölümler ve modüller

| Bölüm | Modüller | Adımlar | Sonunda öğrenci ne yapabilir |
|---|---|---|---|
| **P1 Temeller: Matematik Dili** | M00 Vektörler ve kompleks sayılar · M01 Kalkülüs ve diferansiyel denklemler · M02 Atomdan görüntüye MR problemi | 001–016 | Nokta/çapraz çarpım, e^{iθ} ve fazörler, üstel ODE, Euler/RK4; MR zincirini bir cümleyle anlatır |
| **P2 Spin ve Denge Manyetizasyonu** | M03 Hidrojen çekirdeği · M04 Manyetik moment ve spin · M05 B₀ ve Zeeman · M06 Larmor ve dönen çerçeve · M07 Spin topluluğu ve faz | 017–034 | M₀'ı Boltzmann'dan türetir, Larmor frekansını hesaplar, faz dağılmasını açıklar |
| **P3 Uyarma ve Dinamik** | M08 RF/B₁ ve rezonans · M09 Bloch · M10 90°/180° sonrası · M11 T₁ · M12 T₂/T₂* | 035–054 | M'yi istenen açıyla yatırır, Bloch denklemini sayısal çözer, gevşeme eğrilerini üretir |
| **P4 Sinyal, Örnekleme, Echo** | M13 Faraday ve I/Q · M14 ADC ve Nyquist · M15 Spin echo | 055–067 | Kompleks FID üretir, aliasing'i gösterir, echo ile T₂'yi kurtarır |
| **P5 Uzamsal Kodlama ve k‑Uzayı** | M16 Gradient · M17 Spatial encoding · M18 k‑space | 068–081 | Gradient integralinden k‑uzayı koordinatı çıkarır, satır sırasının kontrastı nasıl belirlediğini söyler |
| **P6 Fourier, Rekonstrüksiyon, Radon** | M19 Fourier/FFT · M20 k‑uzayından görüntüye · M21 Radon/CT | 082–097 | 2D IFFT ile görüntü kurar, maske/Gibbs/hayaletleri açıklar, FBP ile CT'yi kurup MRI ile karşılaştırır |
| **P7 Sekanslar ve T1w Kontrast** | M22 Sekans ve kontrast düğmeleri (SE, GRE/Ernst, IR) · M23 Uçtan uca T1w görüntü | 098–103 | Phantom → sekans denklemi → k‑uzayı → görüntü zincirini kurar; TR, TE, α ile kontrastı seçer |
| **P8 Gerçek Görüntü: Kalite, Hız ve Cihaz** | M24 Gürültü, artefaktlar, genel sinyal denklemi · M25 Echo treni, paralel, EPI, 3B · M26 Donanım, rekonstrüksiyon zinciri, ileri konular | 104–112 | SNR bütçesini, artefaktları ve hızlanma bedellerini hesaplar; genel sinyal denklemini yazar ve rekonstrüksiyon zincirini gerekçelendirir |

## 3. Modül sayfasının yapısı

Her modül `site/modules/mXX-*.qmd` dosyasıdır ve şu iskeleti izler:

```
---
title: "MXX · Başlık"
subtitle: "Adımlar AAA–BBB · Bölüm PX"
---

::: {.chain}                 ← aşama şeridi: bölümün aşamaları; bu modülünki <span class="on">…</span>
:::

**Girdi:** … **Çıktı:** …    ← modülün önceki aşamalardan aldığı ve ürettiği şey

## Adımlar

::: {.step}
### <span class="stepno">NNN</span> Başlık {#sNNN}
düz metin · denklem · tablo · tematik SVG · (gerekirse) simülasyon + *Dene:* satırı
:::
…
**Pn'in çıktısı:** …         ← yalnız bölümün son modülünde

## Modül kontrol listesi
```
Sayfa altındaki önceki/sonraki modül bağlantılarını Quarto üretir (`_quarto.yml`: `page-navigation: true`); modül metnine ayrıca "Sonraki modül" bölümü yazılmaz.

| Öğe | Biçim | Kural |
|---|---|---|
| Metin | kısa paragraflar, madde listeleri, sade Türkçe | yalnız o aşama için gereken bilgi; aynı açıklama başka modülde tekrarlanmaz |
| Denklem | `$$…$$` | her denklemin yanında ne anlama geldiği; semboller daha önce tanımlı |
| Şekil | satır içi `<svg role="img" aria-label="…">`, renkler `var(--l-sim)`, `var(--l-fizik)`, `var(--l-mat)`, `var(--l-kod)`, `var(--muted)`, `var(--ink)` | açık/koyu temada okunur; SVG içinde boş satır yok; metinlerde en çok bir çıplak `*` (gerekirse `&#42;`); etiketler çakışmaz |
| Yan yana şekil | `::: {.fig-row}` | iki küçük şekil için |
| Simülasyon | `<div class="mrsim" data-sim="…" data-params='{…}'></div>` + `*Dene:*` | her bileşen ait olduğu aşamada gömülür; aynı bileşen ancak farklı bir modla birkaç aşamada kullanılır (ör. `contrast`: IR, GRE); başka yerlerde adıma atıf |
| Atıf | `(M17, adım 075)`, `M25/107` | Türkçe ek sayının okunuşuna uyar (`adım 073'teki`, `adım 056'dan`) |
| Başlık | `### <span class="stepno">NNN</span> … {#sNNN}` | başlıkta `T₂*` → `T₂\*` yazılır, yoksa çapa bozulur |

**Kullanılmayanlar:** katman kutuları (Sezgi/Fizik/Matematik/…), mini soru ve tahmin/doğrulama kutuları, "Bu modülde" paragrafı,
tarayıcıda çalışan kod deneyleri. Hesaplamalı deneyler Jupyter defterlerindedir. `tools/check_coverage.py` bu kalıntıları yakalar.

**Numaralama:** adımlar 001'den 112'ye ardışıktır. Bir adım eklenir ya da çıkarılırsa sonraki bütün adımlar yeniden numaralanır ve
şunlar birlikte güncellenir: `stepno` ve `{#sNNN}`, alt başlık aralıkları, bütün `adım NNN` / `Mxx/NNN` / `#sNNN` atıfları (Türkçe ekleriyle),
`symbols.qmd`'nin "İlk tanım" sütunu, defter bölüm başlıkları ve `curriculum.json`. Ardından `tools/gen_index.py` ve `tools/check_coverage.py` çalıştırılır.

## 4. Araç rolleri ve klasör düzeni

```
DersKiti-MR-Proton-T1w/
├─ ARCHITECTURE.md                ← bu belge
├─ README.md                      ← kurulum/çalıştırma
├─ curriculum/
│  └─ curriculum.json             ← makine‑okunur harita (bölüm→modül→adım; aşama, Girdi/Çıktı, kaynak)
├─ site/                          ← Quarto (öğrencinin nihai interaktif dersi)
│  ├─ _quarto.yml                 ← kenar çubuğu gen_index.py ile üretilir
│  ├─ index.qmd                   ← Manâ (sitenin giriş sayfası): 2 giriş + 14 sayfa; her sayfa tek hareketli canvas görseli, ileri/geri gezinti (gen_mana.py + tools/mana/js/*.js + tools/mana/mana.css üretir, stiller sayfaya gömülür, elle düzenlenmez; eski esma.html adresi buraya yönlenir)
│  ├─ harita.qmd                  ← İçindekiler (öğrenme haritası; gen_index.py)
│  ├─ symbols.qmd                 ← sembol & birim sözlüğü (ilk tanım adımlarıyla)
│  ├─ simulations.qmd             ← 24 bileşen tek sayfada (gen_index.py)
│  ├─ akis.qmd                    ← TümSüreç: tek kesitin 7 aşaması, girdi/çıktı/boyut; vücutta / bobinde / bilgisayarda (gen_akis.py; görseller assets/img/akis)
│  ├─ favicon.svg, favicon.ico    ← sekme simgesi (_quarto.yml: favicon, resources)
│  ├─ modules/mXX-*.qmd           ← 27 modül sayfası
│  └─ assets/
│     ├─ js/mrsim/mrsim.js        ← çekirdek: bağlama, UI, FFT, RK4, Plotly sarmalayıcı
│     ├─ js/mrsim/sims-*.js       ← 24 bileşen (core, signal, contrast, recon)
│     ├─ js/lang.js               ← üst çubukta dil seçimi (Türkçe/English); yalnız Manâ sayfası iki dilli (gen_mana.py EN, betiklerde manaL)
│     ├─ js/sidebar-toggle.js     ← sol İçindekiler'i göster/gizle; site açılırken gizli, oturum boyunca hatırlanır
│     ├─ js/nav-active.js         ← üst menüde açık sayfanın bağlantısını aktif yapar (Quarto her sayfada haritayı işaretliyordu)
│     ├─ css/mrkit.css
│     └─ vendor/                  ← plotly.min.js, mathjax/
├─ mrlab/                         ← Python laboratuvar paketi (Jupyter'da kullanılan)
├─ notebooks/mXX-*.ipynb          ← her modül için matematik/fizik laboratuvarı
├─ tests/test_*.py                ← mrlab doğrulama (analitik ↔ sayısal)
├─ PDF/mXX-*.pdf                  ← modül sayfalarının PDF sürümü (export_pdf.py; simülasyonlar durağan)
└─ tools/                         ← check_coverage.py, gen_index.py, run_notebooks.py, check_sims.py, check_site.py, gen_akis.py, gen_mana.py (+ mana/js/: her Manâ slaydının betiği), export_pdf.py, run_jsruns.js, nb.py
```

**Defterler:** her defterin ilk hücresi "**Sitedeki karşılığı:**" satırıyla modül sayfasına ve adım aralığına bağlanır; bölüm başlıkları
sitedeki adım numaralarını taşır (başka modüldeki adım `Mxx/NNN` biçiminde). Yeni defter `tools/nb.py` ile üretilir.

| Rol | Araç | Üretilen şey |
|---|---|---|
| Öğretmen + müfredat tasarımcısı | Chat/Cowork | modül metinleri, `curriculum/curriculum.json`, `ARCHITECTURE.md` |
| Yazılım mühendisi + simülasyon geliştiricisi | Code | `site/assets/js/mrsim/*`, `mrlab/*`, `tests/*` |
| Matematik/fizik laboratuvarı | Jupyter | `notebooks/*.ipynb` (mrlab ile deneyler, fit, doğrulama) |
| Nihai interaktif ders | Quarto/HTML | `site/_site/` (`quarto render site`) |

## 5. Simülasyon bileşenleri (`mrsim`)

`<div class="mrsim" data-sim="AD" data-params='{...}'></div>` → sayfa yüklenince `mrsim.mount()` bileşeni kurar.
Bileşen `mrsim.register('AD', (root, p) => {...})` ile kaydolur; `p`, `data-params` JSON'udur.

| `data-sim` | Ne gösterir | Parametreler (slider) | Gömüldüğü modül |
|---|---|---|---|
| `phasor` | e^{iθ} birim çember + sin/cos izdüşümü | ω, faz, genlik | M00 |
| `ode` | dy/dt=−(y−y∞)/τ: analitik vs Euler vs RK4 | τ, h, y(0), y∞ | M01 |
| `zeeman` | Enerji seviyeleri, Boltzmann oranı, M0 | B0, T | M05 |
| `precession` | Tek μ'nun B0 etrafında presesyonu (3B) + lab/dönen çerçeve | B0, açı, çerçeve | M06 |
| `ensemble` | N spin faz dağılımı → net M; dephasing | N, ΔB, T2 | M07 |
| `vec3` | 3B vektör, nokta/çapraz çarpım, sağ el kuralı | a, b bileşenleri | yalnız Simülasyonlar sayfası |
| `rf` | Dönen çerçevede B1, off‑resonance, flip açısı | B1, τ, Δω | M08 |
| `bloch` | Tam Bloch çözücü (RK4): 3B yörünge + Mx,My,Mz(t) | T1, T2, α, Δω | M09 |
| `relax` | T1 toparlanma / T2 sönüm / IR eğrileri | T1, T2, TI, M(0) | M10, M11, M12 |
| `fid` | Kompleks FID (I/Q), T2*, gürültü, spektrum | T2*, Δf, SNR | M13 |
| `sampling` | ADC, Nyquist, aliasing | fs, f | M14 |
| `spinecho` | Faz yelpazesi, 180° yeniden fazlama, echo(TE) | TE, T2, T2' | M15 |
| `gradient` | B(x)=B0+Gx, yerel frekans, faz birikimi | G, süre | M16 |
| `encoding` | 1D frekans/faz kodlama → sinyal → FFT | G, N, nesne | M17 |
| `sequence` | Zaman çizelgesi (RF/G/ADC) → k‑uzayı yörüngesi | TR, TE, G | M17 |
| `kspace` | 2D phantom ↔ k‑uzayı; maske (merkez/çevre/alt‑örnekleme/kesme) → IFFT | maske, N | M18, M20 |
| `trajectory` | Kartezyen (doğrusal/segmentli/centric/reverse), radyal, spiral, EPI | tip, N | M18 |
| `fft1d` | 1D sinyal → FFT, frekans ekseni, sıfır doldurma, fftshift | f, N, fs | M19 |
| `radon` | Sinogram, geri izdüşüm, FBP, Fourier dilim ↔ k‑uzayı | açı sayısı, filtre | M21 |
| `contrast` | S(TR,TE,α,TI) doku eğrileri, Ernst açısı, kararlı durum | TR, TE, α, TI | M11, M22 |
| `t1wsim` | Phantom → sekans denklemi → k‑uzayı → görüntü | TR, TE, α, gürültü | M23 |
| `noise` | Kompleks Gauss gürültü, NEX, voksel/BW ölçeklemesi, Rician | σ, NEX, voksel, BW | M24 |
| `epi` | Echo spacing, T2* bulanıklığı, distorsiyon, N/2 hayaleti | ESP, Δf, φe, δk | M25 |
| `pipeline` | Ham veri → DC → faz → prewhitening → IFFT → birleştirme → bias → \|I\| | adımlar aç/kapa | M26 |

Simülasyonların hepsi `site/simulations.qmd`'de bir aradadır; her biri yukarıdaki tabloda adı geçen modülde adım bağlamıyla gömülüdür.

## 6. Python paketi `mrlab` (Jupyter laboratuvarı)

- `constants`: γ, γ/2π, ħ, k_B, doku tablosu (T1, T2, ρ; 3 T); `larmor`, `zeeman_split`, `boltzmann_ratio`, `equilibrium_magnetization`
- `vectors`: `cross`, `dot`, `norm`, `angle_between`, `rot_x/rot_y/rot_z`, `rot_axis`, `precess_step`
- `bloch`: `simulate` (RK4), `bloch_rhs`, `hard_pulse`, `free_precession`, `rotating_frame_B`, `flip_angle`, `b1_for_flip`
- `relax`: `t1_recovery`, `t2_decay`, `t2star`, `ir_curve`, `null_ti`, `fit_t1`
- `signal`: `fid`, `lab_signal`, `demodulate`, `lowpass`, `iq`, `spectrum`, `add_noise`, `snr`
- `sampling`: `adc`, `nyquist`, `alias_freq`, `dwell`, `bandwidth`, `readout_duration`, `sinc_interp`
- `gradients`: `local_frequency`, `phase_accum`, `k_of_t`, `gradient_area_for_k`, `cartesian_gradients`, `trajectory_from_gradients`
- `kspace`: `grid`, `forward`, `recon`, `signal_from_object`, `apply_mask`, `center`, `periphery`, `every_other_line`, `random`, `truncate`
- `fourier`: `dft`, `idft`, `fft1c`, `ifft1c`, `fft2c`, `ifft2c` (fftshift‑doğru), `freq_axis`, `space_axis`, `zero_pad`, `crop_center`
- `radon`: `radon`, `backproject`, `ramlak`, `fbp`, `fourier_slice`
- `sequences`: `spin_echo_signal`, `gre_signal`, `ir_signal`, `ernst_angle`, `steady_state_mz`, `steady_state_analytic`, `contrast`, `cnr`, `t1w_image`
- `phantom`: `tissue_maps` (T1, T2, ρ haritaları), `shepp_logan_labels`, `object_mask`
- `noise`: `complex_gaussian`, `average`, `snr_vs_nex`, `snr_scaling`, `rician_pdf`, `rayleigh_mean`
- `recon`: `synthetic_raw`, `coil_sensitivities`, `corner_mask`, `estimate_dc`, `estimate_noise_cov`, `prewhiten`, `combine_coils`, `intensity_correction`, `pipeline`

Her modül `tests/` altında analitik karşılığı ile doğrulanır; ayrıntılı API: `mrlab/README.md`.

## 7. Kalite kuralları ve konvansiyonlar

1. **Bir modül = bir aşama:** Girdi/Çıktı satırı modülün yerini söyler; içerik yalnız o aşamayı ilerletir.
2. **Tekrar yok:** her kavram, şekil ve simülasyon bir kez; sonraki kullanımlar adıma atıf yapar.
3. **Sıçrama yok:** bir adımda kullanılan her sembol daha önceki bir adımda tanımlanmıştır.
4. **Denklem = fizik:** her denklemin yanında terimlerin ne anlama geldiği yazılır.
5. **Sade ve görsel:** düz Türkçe, kısa adımlar, tematik şekiller; quiz, katman kutusu ve kod deneyi yok.
6. **Sayısal ↔ analitik:** her simülasyon ve `mrlab` fonksiyonu en az bir kapalı formla test edilir (ör. RK4 çözümü vs M0(1−e^{−t/T1})).
7. **Birimler:** SI; frekanslar Hz ve rad/s **ayrı** yazılır; γ = 2.675e8 rad/s/T, γ/2π = 42.5775 MHz/T; doku değerleri 3 T içindir.
8. **İşaret konvansiyonu:** presesyon yönü ω = −γB0 ẑ (saat yönü, +z'den bakınca); dönen çerçevede B_eff,z = −Δω/γ;
   k‑uzayı çekirdeği e^{−i2πk·r}; geri dönüş `fftshift(ifft2(ifftshift(·)))`. Bu konvansiyon tüm JS ve Python kodunda aynıdır.

## 8. Çalıştırma ve denetim

```
pip install -r requirements.txt          # numpy scipy matplotlib jupyter pytest
pytest tests                             # mrlab doğrulama
quarto render site                       # → site/_site/index.html
jupyter lab notebooks                    # laboratuvar

python tools/check_coverage.py           # harita ↔ modüller ↔ defterler, bağlantılar, SVG kuralları (temizken 0 sorun)
python tools/gen_index.py                # curriculum.json → harita.qmd, simulations.qmd, kenar çubuğu
python tools/run_notebooks.py            # 27 defteri çalıştırır ve çıktıları yeniler
python tools/check_sims.py               # simülasyonlar başsız tarayıcıda monte oluyor mu?
python tools/gen_akis.py                # TümSüreç sayfası: protokol tablosu, SVG şekiller, k-uzayının dolması ve sonuç görüntüsü (mrlab phantom'u)
python tools/gen_mana.py                # Manâ sayfası (giriş, index.qmd): slayt çerçeveleri + tools/mana/js/*.js betikleri
python tools/check_site.py               # render edilmiş sayfalarda konsol/MathJax/simülasyon hatası var mı?
python tools/export_pdf.py               # 27 modül sayfasını PDF/ klasörüne yazdırır (A4, yer imli; bağlantılar PDF'ler arası)
```
