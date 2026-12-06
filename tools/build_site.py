"""Siteyi baştan üretir ve denetler: üreticiler → tutarlılık denetimi → quarto render → sayfa denetimi.

Bir adım hata verirse durur ve 1 ile çıkar; yayinla.ps1 bu durumda yayınlamaz, canlı site olduğu gibi kalır.
PDF üretmez (export_pdf.py bu akışın parçası değil).

Kullanım (proje kökünden):  python tools/build_site.py
"""
import os
import pathlib
import shutil
import subprocess
import sys
import time

ROOT = pathlib.Path(__file__).resolve().parent.parent
ENV = dict(os.environ, PYTHONIOENCODING="utf-8", PYTHONUTF8="1")
PY = sys.executable
QUARTO = shutil.which("quarto") or "quarto"

STEPS = [
    ("İçindekiler, kenar çubuğu, simülasyon listesi", [PY, "tools/gen_index.py"], ROOT),
    ("TümSüreç sayfası", [PY, "tools/gen_akis.py"], ROOT),
    ("Manâ sayfası (giriş)", [PY, "tools/gen_mana.py"], ROOT),
    ("Tutarlılık denetimi (müfredat, bağlantılar)", [PY, "tools/check_coverage.py"], ROOT),
    ("Quarto render", [QUARTO, "render"], ROOT / "site"),
    ("Sayfa denetimi (konsol, simülasyon, MathJax)", [PY, "tools/check_site.py"], ROOT),
]


def main():
    t_all = time.time()
    for k, (name, cmd, cwd) in enumerate(STEPS, 1):
        print(f"[{k}/{len(STEPS)}] {name} …", flush=True)
        t = time.time()
        r = subprocess.run(cmd, cwd=cwd, env=ENV)
        if r.returncode != 0:
            print(f"HATA: '{name}' adımı başarısız (çıkış kodu {r.returncode}). Yayın yapılmamalı.", flush=True)
            sys.exit(1)
        print(f"      tamam ({time.time() - t:.0f} s)", flush=True)
    print(f"Site hazır: site/_site  (toplam {time.time() - t_all:.0f} s)")


if __name__ == "__main__":
    main()
