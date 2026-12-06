# Yayın: GitHub'da kaynak, GitHub Pages'te kalıcı link

## Düzen

Dersin kaynağı ve yayını GitHub'dadır. Depo herkese açıktır (`mr-ders`). Kalıcı link:

```
https://<kullanıcı-adın>.github.io/mr-ders/
```

Her gönderimde (push) GitHub siteyi kendi sunucusunda baştan üretir, denetler ve yayınlar. Bunu
`.github/workflows/yayin.yml` yapar; üretim için `tools/build_site.py` kullanılır. Süre 3–5 dakikadır. Bir hata
çıkarsa yayın yapılmaz, site önceki hâliyle kalır.

```
düzenle  →  ./yayinla.ps1  (ya da github.com'da düzenle)  →  aynı link güncellenir
```

### Depoya girmeyenler

`.gitignore` iki klasörü depo dışında tutar: `sinav/` (sorular ve cevap anahtarı) ve `PDF/`. Bunlar herkese açık
depoya **hiç** gönderilmez; yalnız bilgisayarında ya da Drive'da durur. Gizli kalması gereken yeni bir şey
eklersen onu da bu klasörlere koy ya da `.gitignore`'a ekle.

## Bir kerelik kurulum

1. **Depoyu oluştur:** <https://github.com/new> adresine git. Ayarlar:
   - Repository name: `mr-ders`
   - **Public**
   - README, .gitignore ve license **ekleme**; depo boş kalsın.

   Sonra **Create repository**'ye tıkla.
2. **İlk gönderim.** Proje klasöründe sırayla çalıştır:
   ```powershell
   git remote add origin https://github.com/<kullanıcı-adın>/mr-ders.git
   ```
   ```powershell
   git push -u origin main
   ```
   İlk seferde tarayıcı açılır; GitHub'a giriş yapıp izin ver.
3. **Pages'i aç:** depoda Settings → Pages → Build and deployment → Source: **GitHub Actions**.
4. **İlk yayını başlat:** depoda Actions → **Siteyi yayınla** → **Run workflow**. Pages ayarı yapılmadan önce
   başlayan ilk çalışma "yayinla" adımında hata vermiş olabilir; bu beklenen bir durumdur. Yeşil tik çıkınca site
   yayındadır.

## Günlük kullanım

**Bilgisayarda düzenlediysen:**

```powershell
./yayinla.ps1 "ne değişti"
```

Betik bütün değişiklikleri kaydeder (commit) ve GitHub'a gönderir. Açıklama yazmazsan tarihi kullanır.
Göndermeden önce siteyi kendi bilgisayarında da denetlemek istersen `-Denetle` ekle (yaklaşık 3 dakika).

**Tarayıcıda düzenlemek istersen** github.com/<kullanıcı-adın>/mr-ders adresine git:

- Dosyayı aç → kalem simgesi → düzenle → **Commit changes**.
- Dosya eklemek için: **Add file → Upload files**.
- Silmek için: dosyayı aç → **…** → **Delete file**.
- Depo sayfasında `.` tuşuna basarsan tam bir web editörü açılır.

Tarayıcıdan değişiklik yaptıysan, bilgisayarda çalışmaya başlamadan önce `git pull` ile o değişiklikleri al.
`yayinla.ps1` bunu kendisi de yapar.

**Yayının durumunu görmek için** depodaki Actions sekmesine bak:
- Yeşil tik: yayında.
- Kırmızı çarpı: hata var, site eski hâliyle duruyor. Hatanın kaydı orada.

**Geri almak için** depoda Commits listesinden değişikliği bul ya da `git revert <kayıt>` kullan. Her eski hâl
GitHub'da durur.

### Neyi nereye eklerim

| Ne | Nereye | Not |
|---|---|---|
| Modül ya da adım | `curriculum/curriculum.json` + `site/modules/` | içindekiler ve kenar çubuğu `gen_index.py` ile kendiliğinden üretilir |
| Simülasyon | `site/assets/js/mrsim/` | Simülasyon Laboratuvarı sayfasında görünmesi için `tools/gen_index.py`'deki `sims` listesine de ekle |
| Mana slaydı | `tools/mana/js/<ad>.js` + `tools/gen_mana.py` içindeki `build()` (stiller: `tools/mana/mana.css`) | sırayı `build()`'deki `add(...)` sırası belirler |
| Görsel | `site/assets/img/` | |

Elle düzenlenmeyen, her yayında yeniden üretilen dosyalar: `site/index.qmd` (Mana, giriş sayfası), `site/harita.qmd`,
`site/simulations.qmd`, `site/akis.qmd`. `site/_site/` depoya hiç girmez.

## Çalışma kopyasını Drive'dan çıkarmak (önerilir)

GitHub yedek, geçmiş ve her yerden düzenleme işini gördüğü için dersin kaynağını ayrıca Drive'da tutmaya gerek yok.
Drive git'in iç dosyalarını eşzamanlarken depoyu bozabilir. İlk gönderimden sonra:

1. Claude'u kapat.
2. GitHub'daki depoyu Drive dışına indir:
   ```powershell
   git clone https://github.com/<kullanıcı-adın>/mr-ders.git C:\Users\mftalu\Projeler\mr-ders
   ```
3. Drive'daki eski `MR` klasöründen `sinav/` ve `PDF/` klasörlerini Drive'da istediğin bir yere taşı; bunlar
   gizli kalmalı. Eski `MR` klasörünün geri kalanını sil; hepsi GitHub'da duruyor.
4. Claude'u yeni klasörde (`C:\Users\mftalu\Projeler\mr-ders`) aç.

## Başka bir bilgisayarda

Önce `git clone https://github.com/<kullanıcı-adın>/mr-ders.git` ile depoyu indir. Yalnız düzenleyip
göndereceksen git yeter.

Siteyi o bilgisayarda da üretmek ya da önizlemek istersen (`-Denetle`, ya da tools/ altındaki betikler) şunlar da
gerekir:
- Python 3, ardından:
  ```powershell
  pip install -r requirements.txt quarto-cli playwright
  ```
  ```powershell
  python -m playwright install chromium
  ```

## Dikkat

- Commit'lerde git'te ayarlı ad ve e-posta görünür; depo herkese açık olduğu için bunları herkes görebilir.
  E-postanı gizlemek istersen GitHub → Settings → Emails → "Keep my email addresses private" seçeneğini aç ve
  orada verilen `…@users.noreply.github.com` adresini şu komutla ayarla:
  ```powershell
  git config --global user.email "<o adres>"
  ```
- PDF üretimi (`tools/export_pdf.py`) yayın akışının parçası değildir.
- Betik çalışmazsa ("running scripts is disabled") şu komutu kullan:
  `pwsh -ExecutionPolicy Bypass -File yayinla.ps1`.
