"""Render edilmiş sitedeki her sayfayı başsız Chromium'da açar; konsol hataları, monte edilmemiş sim ve MathJax hatalarını raporlar."""
import sys, pathlib, asyncio, subprocess, time
ROOT = pathlib.Path(__file__).resolve().parent.parent / "site/_site"
async def launch_browser(pw):
    """Sistemdeki Google Chrome'u başsız açar; Chrome yoksa Playwright'ın kendi Chromium'una düşer."""
    try:
        return await pw.chromium.launch(channel="chrome")
    except Exception:
        return await pw.chromium.launch()

async def main(pages):
    from playwright.async_api import async_playwright
    bad = 0
    srv = subprocess.Popen([sys.executable, "-m", "http.server", "8765", "-d", str(ROOT)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as pw:
        b = await launch_browser(pw); pg = await b.new_page(viewport={"width": 1300, "height": 900})
        for p in pages:
            errs = []; pg.remove_listener
            h1 = lambda m: errs.append(m.text) if m.type == "error" else None; h2 = lambda e: errs.append(str(e))
            pg.on("console", h1); pg.on("pageerror", h2)
            await pg.goto("http://127.0.0.1:8765/" + str(p.relative_to(ROOT))); await pg.wait_for_timeout(2500)
            missing = await pg.eval_on_selector_all(".mrsim-missing", "els => els.map(e => e.textContent)")
            n_sim = await pg.eval_on_selector_all(".mrsim-root", "els => els.length")
            n_quiz = await pg.eval_on_selector_all(".quiz[data-mounted]", "els => els.length")
            n_run = await pg.eval_on_selector_all(".js-run[data-mounted]", "els => els.length")
            mj = await pg.eval_on_selector_all("mjx-merror, .MathJax_Error", "els => els.map(e => e.textContent)")
            errs = [e for e in errs if "favicon" not in e and "net::ERR_FILE_NOT_FOUND" not in e and "mathjax" not in e.lower() and "cdn" not in e.lower() and "ERR_TUNNEL" not in e]
            ok = not errs and not missing and not mj
            bad += (not ok)
            print(("OK   " if ok else "SORUN") + f" {p.name}: sim={n_sim} quiz={n_quiz} kod={n_run}" + (f" HATA={errs[:3]}" if errs else "") + (f" EKSİK={missing}" if missing else "") + (f" MATHJAX={mj[:3]}" if mj else ""))
            pg.remove_listener("console", h1); pg.remove_listener("pageerror", h2)
            if "--shot" in sys.argv: await pg.screenshot(path=str(ROOT.parent.parent/"tools"/f"_{p.stem}.png"), full_page=True)
        await b.close()
    srv.terminate()
    sys.exit(1 if bad else 0)
pages = [pathlib.Path(a).resolve() for a in sys.argv[1:] if not a.startswith("--")] or sorted(ROOT.glob("modules/*.html")) + [ROOT/"index.html", ROOT/"harita.html", ROOT/"simulations.html", ROOT/"symbols.html", ROOT/"akis.html"]
asyncio.run(main(pages))
