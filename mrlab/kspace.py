"""k‑uzayı: sinyal denklemi, maskeler ve geri kurma (M18, M20, M29, M30).

Sinyal denklemi (2B, dönen çerçeve, relaxation ihmal):
    S(k) = ∫∫ ρ(x,y) e^{−i2π(kx x + ky y)} dx dy   ≈  Σ_piksel ρ e^{−i2π k·r}

Koordinat konvansiyonu (fft2c ile birebir):
    ρ[i, j] pikseli  →  x_j = (j − N//2) Δ,  y_i = (i − N//2) Δ,  Δ = FOV/N  [m]
    k ızgarası      →  kx_n = (n − N//2)/FOV, ky_m = (m − N//2)/FOV        [1/m]
Bu ızgarada signal_from_object(ρ, KX, KY) == fft2c(ρ) (tests/test_kspace.py).
Not: dizi satır indeksi i aşağı doğru artar; fiziksel "y yukarı" gösterimi için
görüntüyü ``origin='lower'`` ile çizin ya da ``np.flipud`` uygulayın.
"""
import numpy as np
from .fourier import fft2c, ifft2c, space_axis, freq_axis


def grid(N, FOV=1.0):
    """Piksel ve k‑uzayı ızgaraları: (x, y, kx, ky) 1B eksenler.

    x, y : (N,) [m] = (i − N//2)·FOV/N;  kx, ky : (N,) [1/m] = (n − N//2)/FOV."""
    dx = FOV / N
    x = space_axis(N, dx)
    k = freq_axis(N, 1.0 / dx)
    return x, x.copy(), k, k.copy()


def signal_from_object(rho, kx, ky, FOV=None):
    """Doğrudan toplamla k‑uzayı sinyali S(k) = Σ_{i,j} ρ[i,j] e^{−i2π(kx x_j + ky y_i)}.

    O(N²·K) — yalnız küçük N için (FFT'nin ne hesapladığını göstermek amaçlı).

    rho : (N,N) proton yoğunluğu/görüntü;  kx, ky : aynı şekilli k örnekleri [1/m]
    (skaler, (K,) ya da (N,N) ızgara);  FOV : [m] (None → N, yani Δ = 1 piksel).
    Döndürür kx ile aynı şekilde kompleks S."""
    rho = np.asarray(rho)
    N = rho.shape[0]
    FOV = float(N) if FOV is None else FOV
    x, y, _, _ = grid(N, FOV)
    kx = np.asarray(kx, float)
    ky = np.asarray(ky, float)
    shp = kx.shape
    kxf, kyf = kx.ravel(), ky.ravel()
    # E_x[K, j] = e^{−i2π kx x_j}, E_y[K, i] = e^{−i2π ky y_i};  S = Σ_i E_y[K,i] Σ_j ρ[i,j] E_x[K,j]
    Ex = np.exp(-2j * np.pi * np.outer(kxf, x))
    Ey = np.exp(-2j * np.pi * np.outer(kyf, y))
    S = np.einsum("ki,ij,kj->k", Ey, rho, Ex)
    return S.reshape(shp)


# ---------- maskeler (True = örneklenen) ----------

def _rr(N):
    """Merkeze (N//2) uzaklık ızgarası [piksel]."""
    i = np.arange(N) - N // 2
    return np.hypot(i[:, None], i[None, :])


def center(N, r):
    """Merkezi disk: |k| ≤ r piksel (düşük frekanslar = kontrast/kaba yapı)."""
    return _rr(N) <= r


def periphery(N, r):
    """Merkez dışı: |k| > r piksel (yüksek frekanslar = kenarlar/detay)."""
    return _rr(N) > r


def every_other_line(N, offset=0):
    """Her iki faz‑kodlama satırından biri (ky ekseni = satırlar) → FOV/2 katlanma (aliasing)."""
    m = np.zeros((N, N), bool)
    m[offset::2, :] = True
    return m


def truncate(N, keep):
    """Merkezi ``keep`` satır (ky) tutulur, dışı sıfır → çözünürlük kaybı + Gibs halkası."""
    m = np.zeros((N, N), bool)
    o = N // 2 - keep // 2
    m[o:o + keep, :] = True
    return m


def random(N, frac, rng=None, fully_sampled_center=0):
    """Rastgele satır seçimi (compressed sensing tarzı): satırların ``frac`` oranı tutulur.

    fully_sampled_center : merkezde her zaman tutulan satır sayısı."""
    rng = np.random.default_rng() if rng is None else rng
    m = np.zeros((N, N), bool)
    rows = rng.random(N) < frac
    if fully_sampled_center:
        o = N // 2 - fully_sampled_center // 2
        rows[o:o + fully_sampled_center] = True
    m[rows, :] = True
    return m


def apply_mask(k, mask):
    """Maskeyi uygular: k_masked = k · mask (örneklenmeyen noktalar 0)."""
    return np.asarray(k) * mask


def recon(k):
    """Büyüklük görüntüsü |ifft2c(k)|."""
    return np.abs(ifft2c(k))


def forward(rho):
    """Görüntü → k‑uzayı (fft2c kısayolu)."""
    return fft2c(rho)
