"""Tüm kayıtlı simülasyonları başsız Chromium'da monte eder; konsol hatalarını raporlar.
Kullanım: python3 tools/check_sims.py [sim1 sim2 ...]"""
import sys, pathlib, json, re, asyncio
ROOT = pathlib.Path(__file__).resolve().parent.parent
JS = ROOT / "site/assets/js/mrsim"
def sims_in(path):
    return re.findall(r"mrsim\.register\('([\w-]+)'", path.read_text(encoding="utf-8"))
def all_sims():
    out = []
    for f in sorted(JS.glob("*.js")):
        if f.name != "mrsim.js": out += sims_in(f)
    return out
async def launch_browser(pw):
    """Sistemdeki Google Chrome'u başsız açar; Chrome yoksa Playwright'ın kendi Chromium'una düşer."""
    try:
        return await pw.chromium.launch(channel="chrome")
    except Exception:
        return await pw.chromium.launch()

async def main(names):
    from playwright.async_api import async_playwright
    scripts = [f"<script src='file://{ROOT}/site/assets/vendor/plotly.min.js'></script>", f"<script src='file://{JS}/mrsim.js'></script>"]
    scripts += [f"<script src='file://{f}'></script>" for f in sorted(JS.glob("*.js")) if f.name != "mrsim.js"]
    divs = "".join(f"<h3>{n}</h3><div class='mrsim' data-sim='{n}'></div>" for n in names)
    html = f"<html><head><meta charset=utf-8><link rel=stylesheet href='file://{ROOT}/site/assets/css/mrkit.css'>{''.join(scripts)}</head><body>{divs}</body></html>"
    page_path = ROOT / "tools/_simtest.html"; page_path.write_text(html, encoding="utf-8")
    errors = []
    async with async_playwright() as pw:
        b = await launch_browser(pw); pg = await b.new_page()
        pg.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        pg.on("pageerror", lambda e: errors.append(str(e)))
        await pg.goto(f"file://{page_path}"); await pg.wait_for_timeout(2500)
        missing = await pg.eval_on_selector_all(".mrsim-missing", "els => els.map(e => e.textContent)")
        mounted = await pg.eval_on_selector_all(".mrsim-root", "els => els.length")
        # slider'ları oynat
        await pg.evaluate("""() => document.querySelectorAll('input[type=range]').forEach(i => { i.value = (+i.min + +i.max)/2; i.dispatchEvent(new Event('input')); })""")
        await pg.wait_for_timeout(1500)
        await pg.screenshot(path=str(ROOT / "tools/_simtest.png"), full_page=True)
        await b.close()
    print(f"istenen {len(names)}, monte edilen {mounted}")
    for m in missing: print("EKSİK:", m)
    for e in errors: print("HATA:", e[:300])
    return 0 if not errors and not missing else 1
if __name__ == "__main__":
    names = sys.argv[1:] or all_sims()
    sys.exit(asyncio.run(main(names)))
