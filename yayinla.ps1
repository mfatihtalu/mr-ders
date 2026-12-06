# MR Ders: değişiklikleri GitHub'a gönderir; GitHub siteyi üretip yayınlar (3–5 dakika).
# Kullanım (proje kökünde):
#   ./yayinla.ps1                          tüm değişiklikleri kaydet ve gönder
#   ./yayinla.ps1 "Modül 12 düzeltildi"    kendi açıklamanla
#   ./yayinla.ps1 -Denetle                 göndermeden önce siteyi bu bilgisayarda da üret ve denetle (~3 dk)
# Kurulum ve ayrıntılar: YAYIN.md

param([string]$Mesaj = '', [switch]$Denetle)
Set-Location $PSScriptRoot

function Dur($metin) { Write-Host $metin -ForegroundColor Red; exit 1 }

if ($Denetle) {
    python tools/build_site.py
    if ($LASTEXITCODE -ne 0) { Dur 'Yerel üretim ya da denetim başarısız: hiçbir şey gönderilmedi.' }
}

git add -A
if (-not (git status --porcelain)) { Write-Host 'Gönderilecek değişiklik yok.'; exit 0 }
if (-not $Mesaj) { $Mesaj = 'Güncelleme ' + (Get-Date -Format 'yyyy-MM-dd HH:mm') }
git commit -q -m $Mesaj
if ($LASTEXITCODE -ne 0) { Dur 'Kayıt (commit) yapılamadı.' }

git pull --rebase -q                      # GitHub'da web'den yapılmış değişiklikler varsa önce onları al
if ($LASTEXITCODE -ne 0) { Dur 'GitHub''daki değişikliklerle çakışma var; "git status" ile bak ya da Claude''a sor.' }
git push -q
if ($LASTEXITCODE -ne 0) { Dur 'Gönderim (push) başarısız.' }

$url = git remote get-url origin
if ($url -match 'github\.com[:/]([^/]+)/([^/.]+)') {
    Write-Host "Gönderildi. Site birkaç dakika içinde güncellenir: https://$($Matches[1]).github.io/$($Matches[2])/" -ForegroundColor Green
    Write-Host "İlerleme: https://github.com/$($Matches[1])/$($Matches[2])/actions"
} else {
    Write-Host 'Gönderildi.' -ForegroundColor Green
}
