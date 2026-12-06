"""Shepp–Logan benzeri doku phantom'u (M27; P6–P8 defterlerinin ortak nesnesi;
mrsim.js ``M.phantomLabels`` ile birebir aynı elipsler).

Koordinatlar: X = (x − c)/c, Y = −(y − c)/c, c = (N−1)/2 → satır 0 üsttedir, **y yukarı pozitif**
(JS ile aynı; ``np.flipud`` uygulamadan ``imshow(origin='upper')`` ile doğru görünür).
Elips içi testi: ((X−cx)cosθ + (Y−cy)sinθ)²/a² + (−(X−cx)sinθ + (Y−cy)cosθ)²/b² ≤ 1.
Sonraki elipsler öncekilerin üzerine yazar (sıra önemli).

Etiket → doku: 1 Yağ, 2 Beyaz cevher, 3 Gri cevher, 4 BOS, 5 Kas (constants.TISSUES, ms).
"""
import numpy as np
from .constants import TISSUES

#: [cx, cy, a, b, açı(derece), etiket]
ELLIPSES = [
    [0, 0, 0.72, 0.9, 0, 1],
    [0, 0, 0.66, 0.84, 0, 2],
    [0.22, 0, 0.11, 0.31, -18, 3],
    [-0.22, 0, 0.16, 0.41, 18, 3],
    [0, 0.35, 0.21, 0.25, 0, 4],
    [0, 0.1, 0.046, 0.046, 0, 5],
    [0, -0.1, 0.046, 0.046, 0, 5],
    [-0.08, -0.6, 0.046, 0.023, 0, 4],
    [0, -0.6, 0.023, 0.023, 0, 4],
    [0.06, -0.6, 0.023, 0.046, 0, 4],
]

#: etiket → doku adı
LABEL_TISSUE = {1: "Yağ", 2: "Beyaz cevher", 3: "Gri cevher", 4: "BOS", 5: "Kas"}


def shepp_logan_labels(N):
    """N×N etiket haritası (0 = arka plan, 1–5 doku etiketleri)."""
    c = (N - 1) / 2.0
    idx = np.arange(N)
    X = (idx[None, :] - c) / c
    Y = -(idx[:, None] - c) / c
    L = np.zeros((N, N), dtype=int)
    for cx, cy, a, b, th, lab in ELLIPSES:
        t = np.deg2rad(th)
        dx, dy = X - cx, Y - cy
        xr = dx * np.cos(t) + dy * np.sin(t)
        yr = -dx * np.sin(t) + dy * np.cos(t)
        L[(xr / a) ** 2 + (yr / b) ** 2 <= 1] = lab
    return L


def tissue_maps(N, background_inf=True):
    """Etiket haritasından T1, T2 [ms] ve ρ haritaları.

    Döndürür dict(T1, T2, rho, labels). Arka plan: ρ = 0; T1 = T2 = ∞
    (background_inf=True; sekans denklemlerinde e^{−TR/∞} = 1 → sinyal 0) ya da 0 (JS gibi)."""
    L = shepp_logan_labels(N)
    bg = np.inf if background_inf else 0.0
    T1 = np.full((N, N), bg)
    T2 = np.full((N, N), bg)
    rho = np.zeros((N, N))
    for lab, name in LABEL_TISSUE.items():
        m = L == lab
        T1[m] = TISSUES[name]["T1"]
        T2[m] = TISSUES[name]["T2"]
        rho[m] = TISSUES[name]["rho"]
    return dict(T1=T1, T2=T2, rho=rho, labels=L)


def object_mask(N):
    """Phantom'un kapladığı bölge (etiket > 0)."""
    return shepp_logan_labels(N) > 0
