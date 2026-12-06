"""Render edilmiş sitedeki modül sayfalarını başsız Chrome'da yazdırıp proje kökündeki PDF/ klasörüne kaydeder.

Kullanım:  python tools/export_pdf.py            # 39 modülün hepsi
           python tools/export_pdf.py m06 m17    # yalnız bu modüller
Önce `quarto render site` çalıştırılmış olmalı. Yazdırma görünümü mrkit.css'teki @media print kurallarından gelir
(üst çubuk, sayfa gezintisi ve simülasyon düğmeleri basılmaz). Simülasyonlar varsayılan ayarlarıyla durağan görüntü olarak basılır.
PDF'te başlıklar yer imi olur; modüller arası bağlantılar komşu PDF dosyasının ilgili adımına (GoToR) çevrilir,
PDF'i olmayan site sayfalarına (harita, semboller, simülasyon laboratuvarı) giden bağlantılar kaldırılır.
"""
import sys, os, re, html, pathlib, asyncio, subprocess, time
from urllib.parse import urlsplit

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE = ROOT / "site/_site"
OUT = ROOT / "PDF"
PORT = 8766
BASE = f"http://127.0.0.1:{PORT}/"
SCALE, WIDTH = 0.8, 860          # A4, 14 mm kenar boşluğu: 182 mm / 0.8 ≈ 860 px yerleşim genişliği (ekranla aynı)
MARGIN = {"top": "14mm", "bottom": "16mm", "left": "14mm", "right": "14mm"}
FOOTER = ('<div style="box-sizing:border-box; width:100%; padding:0 14mm; font-size:7.5px; color:#888; '
          'display:flex; justify-content:space-between;"><span>{title}</span>'
          '<span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>')


async def launch_browser(pw):
    """Sistemdeki Google Chrome'u başsız açar; Chrome yoksa Playwright'ın kendi Chromium'una düşer."""
    try:
        return await pw.chromium.launch(channel="chrome")
    except Exception:
        return await pw.chromium.launch()


async def export(pages):
    from playwright.async_api import async_playwright
    async with async_playwright() as pw:
        b = await launch_browser(pw)
        pg = await b.new_page(viewport={"width": WIDTH, "height": 1200}, device_scale_factor=2)
        await pg.emulate_media(color_scheme="light")
        for f in pages:
            await pg.goto(BASE + "modules/" + f.name, wait_until="networkidle")
            await pg.evaluate("async () => { if (window.MathJax?.startup?.promise) await MathJax.startup.promise; }")
            await pg.wait_for_timeout(2000)          # simülasyonlar monte olup ilk karelerini çizsin
            title = await pg.eval_on_selector("h1.title", "e => e.textContent.trim()")
            await pg.pdf(path=str(OUT / (f.stem + ".pdf")), format="A4", scale=SCALE, margin=MARGIN, print_background=True,
                         outline=True, tagged=True, display_header_footer=True, header_template="<span></span>",
                         footer_template=FOOTER.format(title=html.escape(title)))
            print(f"PDF   {f.stem}.pdf")
        await b.close()


def fix_links(stems, all_stems):
    """Yerel sunucuya giden bağlantıları PDF'ler arası bağlantıya çevirir (yoksa kaldırır)."""
    import pymupdf
    for stem in stems:
        path = OUT / (stem + ".pdf")
        doc = pymupdf.open(path)
        n_gotor = n_drop = 0
        for page in doc:
            for ln in page.get_links():
                uri = ln.get("uri") or ""
                if not uri.startswith(BASE):
                    continue
                u = urlsplit(uri)
                m = re.fullmatch(r"/modules/(.+)\.html", u.path)
                page.delete_link(ln)
                if m and m.group(1) in all_stems:
                    target = {"kind": pymupdf.LINK_GOTOR, "from": ln["from"], "file": m.group(1) + ".pdf", "page": 0}
                    if u.fragment:
                        target.update(page=-1, to=u.fragment)   # adım başlığının adlandırılmış hedefi (ör. s075)
                    page.insert_link(target); n_gotor += 1
                else:
                    n_drop += 1
        tmp = path.with_suffix(".tmp")
        doc.save(tmp, garbage=3, deflate=True); doc.close(); os.replace(tmp, path)
        if n_gotor or n_drop:
            print(f"BAĞ   {stem}.pdf: {n_gotor} modül bağlantısı, {n_drop} kaldırıldı")


def main():
    all_pages = sorted(SITE.glob("modules/m*.html"))
    if not all_pages:
        sys.exit("site/_site/modules boş: önce `quarto render site` çalıştırın.")
    want = [a for a in sys.argv[1:] if not a.startswith("-")]
    pages = [p for p in all_pages if not want or any(p.stem.startswith(w) for w in want)]
    OUT.mkdir(exist_ok=True)
    srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "-d", str(SITE)],
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1)
    try:
        asyncio.run(export(pages))
    finally:
        srv.terminate()
    fix_links([p.stem for p in pages], {p.stem for p in all_pages})
    print(f"{len(pages)} modül → {OUT}")


if __name__ == "__main__":
    main()
