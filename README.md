# MR Ders Kiti — Atomdan T1‑Weighted Görüntüye

Bilgisayar mühendisliği lisansüstü öğrencileri için **112 adımlık, etkileşimli** MR fiziği ve görüntüleme dersi.
Hidrojen protonundan T1‑weighted görüntüye giden zinciri **aşama aşama** kurar: her modül ölçüm zincirinin tek bir aşamasıdır
ve yalnız bir sonraki aşamaya geçmek için gereken bilgiyi verir. Kavramlar ve simülasyonlar bir kez anlatılır; sonraki kullanımlar adıma atıf yapar.

| | |
|---|---|
| Adım | 112 (001–112, ardışık) |
| Modül | 27 (M00–M26), 8 bölüm (P1–P8) |
| Etkileşimli simülasyon | 24 bileşen; modüllerde 29 gömme, hepsi bir arada Simülasyon Laboratuvarı'nda |
| Tematik SVG şekil | 118 |
| Jupyter laboratuvarı | 27 defter (modül başına bir) |
| Python doğrulama testi | 51 (`pytest`) |

## Hızlı başlangıç

```bash
pip install -r requirements.txt
quarto render site          # → site/_site/index.html (öğrencinin kullanacağı ders)
pytest -q tests             # mrlab doğrulaması
jupyter lab notebooks       # matematik/fizik laboratuvarı
```

Dersi açmak için: `site/_site/index.html`. Tüm bağımlılıklar (Plotly, MathJax) proje içinde gömülüdür — **internet gerekmez**.

## Klasör düzeni

```
ARCHITECTURE.md          Mimari, bölüm/modül haritası, sayfa yapısı, kalite kuralları, konvansiyonlar
curriculum/
  curriculum.json            Makine‑okunur harita (bölüm → modül → adım); site modülleriyle birebir
site/                    Quarto sitesi (nihai interaktif ders)
  index.qmd                  Öğrenme haritası (112 adımın tamamına bağlantı)
  symbols.qmd                Sembol ve birim sözlüğü (her sembolün ilk tanımlandığı adım)
  simulations.qmd            24 simülasyon tek sayfada
  akis.qmd                   Akış: hastadan tek kesit görüntüsüne 7 aşama; girdi, çıktı, boyut; vücutta / bobinde / bilgisayarda
  esma.qmd                   Esmâ: 2 giriş + 14 sayfa, her sayfada tek hareketli görsel (tools/esma/js/*.js); ileri/geri
  favicon.svg, favicon.ico   Sekme simgesi (B₀ ekseni, presesyon yörüngesi, moment oku)
  modules/m00…m26.qmd        27 modül
  assets/js/mrsim/           Simülasyon motoru (mrsim.js) + 24 bileşen (sims-*.js)
  assets/js/sidebar-toggle.js  Sol öğrenme haritasını göster/gizle
  assets/js/nav-active.js    Üst menüde açık sayfanın bağlantısını aktif yapar
  assets/css/mrkit.css       Aşama şeridi, adım ve simülasyon stilleri
  assets/vendor/             Plotly, MathJax (çevrimdışı)
mrlab/                   Python laboratuvar paketi (14 modül)
notebooks/               27 Jupyter defteri (modül başına bir laboratuvar)
tests/                   51 pytest doğrulaması (analitik ↔ sayısal)
PDF/                     modüllerin PDF sürümü (tools/export_pdf.py ile üretilir)
tools/                   Üretim ve denetim araçları
```

## Öğrenme zinciri

```
proton → spin → μ → B₀ → Zeeman → M₀ → Larmor (ω₀=γB₀) → RF/B₁ → rezonans → Bloch
→ T₁/T₂/T₂* → Faraday → kompleks sinyal (I/Q) → ADC/Nyquist → spin echo → gradientler
→ faz φ=γ∫G·r dt → spatial encoding → k(t)=γ̄∫G dt → k‑uzayı → S(k)=∫ρe^{−i2πk·r}dr
→ DFT/FFT → 2D IFFT → görüntü → pulse sequence (TR,TE,α) → T1‑weighted kontrast
→ görüntü kalitesi, hızlı görüntüleme, donanım ve genel sinyal denklemi
```
Radon dönüşümü ve CT karşılaştırması M21'de, Fourier dilim teoremiyle k‑uzayına bağlanır.

## Bir modülün yapısı

Her modül sayfası aynı iskeleti izler:

1. **Aşama şeridi:** bölümün aşamaları; bu modülün aşaması vurgulu.
2. **Girdi / Çıktı:** modülün önceki aşamalardan neyi aldığı ve neyi ürettiği.
3. **Adımlar:** her adım tek bir fikir; düz metin, denklem, tablo ve tematik şekil. Simülasyon varsa altında bir *Dene:* satırı.
4. **Modül kontrol listesi.** Önceki/sonraki modül bağlantıları sayfanın en altında (Quarto sayfa gezintisi).

Katman kutuları (Sezgi/Fizik/…), mini soru kutuları ve tarayıcıda çalışan kod deneyleri yoktur; hesaplamalı deneyler Jupyter defterlerindedir.
Ayrıntılar ve kurallar: `ARCHITECTURE.md`.

## Araç rolleri

| Rol | Araç | Çıktı |
|---|---|---|
| Öğretmen + müfredat tasarımcısı | Chat/Cowork | modül metinleri, `curriculum/curriculum.json` |
| Yazılım mühendisi + simülasyon geliştiricisi | Code | `site/assets/js/mrsim/`, `mrlab/`, `tests/` |
| Matematik/fizik laboratuvarı | Jupyter | `notebooks/` |
| Öğrencinin nihai interaktif dersi | Quarto/HTML | `site/_site/` |

## Denetim ve üretim araçları

```bash
python3 tools/check_coverage.py     # curriculum.json ↔ modüller ↔ defterler tutarlı mı? bağlantılar, SVG kuralları (temizken 0 sorun)
python3 tools/gen_index.py          # curriculum.json'dan index.qmd, simulations.qmd ve kenar çubuğunu üret
python3 tools/run_notebooks.py      # 27 defterin tamamı hatasız çalışıyor mu? (çıktıları yeniler)
python3 tools/check_sims.py         # 24 simülasyon başsız tarayıcıda monte oluyor mu?
python3 tools/gen_akis.py           # Akış sayfasının sayıları, görüntüleri (assets/img/akis) ve şekilleri (mrlab ile)
python3 tools/gen_esma.py           # Esmâ sayfası (esma.qmd): slayt çerçeveleri + tools/esma/js/*.js
python3 tools/check_site.py         # render edilmiş 31 sayfada konsol, simülasyon ve MathJax hatası var mı?
python3 tools/build_site.py         # hepsi birden: üreticiler → denetim → quarto render → sayfa denetimi (PDF hariç)
./yayinla.ps1 "açıklama"            # commit + push → GitHub Actions siteyi üretip GitHub Pages'e yayınlar (kurulum: YAYIN.md)
python3 tools/export_pdf.py         # 27 modülü PDF/ klasörüne yazdırır (render'dan sonra; simülasyonlar durağan görüntü)
node    tools/run_jsruns.js site/modules/*.qmd   # .js-run blokları (şu an sitede yok)
```

## Konvansiyonlar (tüm JS, Python ve metinlerde aynı)

- Presesyon: `dM/dt = γ M × B`, ω = −γB₀ (+z'den bakınca saat yönü)
- Dönen çerçeve: `B_eff,z = −Δω/γ`, Δω = ω_RF − ω₀
- Fourier çekirdeği: `e^{−i2πk·r}`; geri dönüş `fftshift(ifft2(ifftshift(·)))`
- γ = 2.6752218744×10⁸ rad·s⁻¹·T⁻¹, γ̄ = 42.577478518 MHz/T (3 T → 127.73 MHz)
- Frekanslar rad/s ve Hz olarak **ayrı** yazılır; doku değerleri 3 T içindir
- Adım atıfları: `(M17, adım 075)`; Türkçe ek sayının okunuşuna uyar (`adım 073'teki`)

## Kurulum notu: `mrlab` neden requirements.txt'te yok?

`mrlab` bir PyPI paketi **değildir** — bu projenin kendi yerel paketidir (kökteki `mrlab/` klasörü).
Ayrıca kurmanız gerekmez: her defterin ilk kod hücresi, bulunduğu dizinden yukarı doğru `mrlab/` klasörünü
arayıp proje kökünü `sys.path`'e ekler. Bu yüzden defterler Jupyter, JupyterLab, VS Code veya terminalden,
proje klasörü içindeki herhangi bir çalışma dizininden çalışır.

```bash
pip install -r requirements.txt   # numpy, scipy, matplotlib, jupyter, ipywidgets, pytest
jupyter lab notebooks             # veya: code .   (VS Code)
```

Kalıcı kurulum isterseniz (`sys.path` hilesi olmadan, her yerden `import mrlab`):

```bash
pip install -e .        # pyproject.toml projede hazır
```
