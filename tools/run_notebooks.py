"""Tüm notebook'ları çalıştırır (nbconvert --execute), hata varsa raporlar."""
import subprocess, sys, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
nbs = sorted((ROOT/"notebooks").glob("*.ipynb")) if len(sys.argv) < 2 else [pathlib.Path(a).resolve() for a in sys.argv[1:]]
bad = 0
for nb in nbs:
    r = subprocess.run([sys.executable, "-m", "jupyter", "nbconvert", "--to", "notebook", "--execute", "--inplace", "--ExecutePreprocessor.timeout=180", str(nb)], capture_output=True, text=True, cwd=ROOT/"notebooks")
    ok = r.returncode == 0; bad += (not ok)
    print(("OK   " if ok else "HATA ") + nb.name + ("" if ok else "\n" + r.stderr[-1500:]))
print(f"{len(nbs)} defter, {bad} hata"); sys.exit(1 if bad else 0)
