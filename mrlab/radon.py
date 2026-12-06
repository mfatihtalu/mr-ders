"""Radon dönüşümü, geri izdüşüm, FBP ve Fourier dilim teoremi (M21 — CT ↔ MRI köprüsü).

Geometri (kspace.py ile aynı): piksel (i, j) → x = j − N//2, y = i − N//2 (Δ = 1 piksel).
İzdüşüm açısı θ için birim yön n̂ = (cos θ, sin θ):

    p_θ(s) = ∫ f(r) δ(s − r·n̂) dr        (Radon / çizgi integrali)
    P_θ(k) = ∫ p_θ(s) e^{−i2πks} ds = F(k cos θ, k sin θ)   (Fourier dilim teoremi)

Yani bir izdüşümün 1B FFT'si, 2B k‑uzayında θ açılı **bir çizgidir** — MRI'da
gradient yönünü döndürmek (radyal örnekleme) CT'deki izdüşümle aynı bilgiyi toplar.

FBP: f(r) ≈ (π/Nθ) Σ_θ [p_θ ⋆ h](r·n̂),  H(k) = |k| (Ram‑Lak).
"""
import numpy as np
from scipy import ndimage
from .fourier import fft1c, fft2c, freq_axis


def _rotate(img, angle_deg):
    """Görüntüyü angle_deg derece döndürür (scipy.ndimage.rotate; boyut korunur, bilineer).

    Bu geometride (x = sütun, y = satır) ``ndimage.rotate(img, +θ)`` görüntü içeriğini
    n̂ = (cos θ, sin θ) yönünden x̂ yönüne taşır (yani koordinatları −θ döndürür)."""
    return ndimage.rotate(img, angle_deg, reshape=False, order=1, mode="constant", cval=0.0, prefilter=False)


def radon(img, angles):
    """Sinogram: her θ için p_θ(s), s = sütun ekseni (x − N//2).

    Uygulama: görüntü içeriği n̂ → x̂ olacak şekilde döndürülür, satırlar (y) boyunca toplanır.
    img : (N,N);  angles : (Nθ,) [derece].  Döndürür (Nθ, N) sinogram."""
    img = np.asarray(img, float)
    angles = np.atleast_1d(np.asarray(angles, float))
    sino = np.zeros((len(angles), img.shape[1]))
    for a, th in enumerate(angles):
        sino[a] = _rotate(img, th).sum(axis=0)
    return sino


def backproject(sino, angles, N=None):
    """Geri izdüşüm (filtresiz): b(r) = (π/Nθ) Σ_θ p_θ(r·n̂).

    Her izdüşüm y boyunca "sürülür" (sabit satır), ters yönde döndürülür ve toplanır.
    Filtresiz sonuç 1/r ile bulanıktır (FBP için ``ramlak`` uygulayın)."""
    sino = np.asarray(sino, float)
    angles = np.atleast_1d(np.asarray(angles, float))
    N = sino.shape[1] if N is None else N
    out = np.zeros((N, N))
    for a, th in enumerate(angles):
        smear = np.tile(sino[a][None, :], (N, 1))
        out += _rotate(smear, -th)
    return out * np.pi / len(angles)


def ramlak(sino, pad_factor=2, window=None):
    """Ram‑Lak (rampa) süzgeci: her izdüşüm için P(k) → P(k)·|k|, k [1/piksel].

    window='hann' → |k|·(0.5+0.5cos(πk/k_max)) gürültüyü bastırır (Shepp‑Logan benzeri).
    Sıfır doldurma (pad_factor·N) dairesel evrişimi önler."""
    sino = np.asarray(sino, float)
    Nth, N = sino.shape
    Np = int(N * pad_factor)
    f = np.fft.fftfreq(Np)  # [döngü/piksel]
    H = np.abs(f)
    if window == "hann":
        H = H * (0.5 + 0.5 * np.cos(np.pi * f / f.max()))
    P = np.fft.fft(sino, n=Np, axis=1)
    filt = np.fft.ifft(P * H[None, :], axis=1).real[:, :N]
    return filt


def fbp(sino, angles, window=None):
    """Filtrelenmiş geri izdüşüm: fbp = backproject(ramlak(sino), angles)."""
    return backproject(ramlak(sino, window=window), angles)


def fourier_slice(img, angle, pad=2):
    """Fourier dilim teoremi karşılaştırması.

    Döndürür (P, L):
        P : izdüşümün merkezli 1B FFT'si  fft1c(p_θ)          — (N,) kompleks
        L : 2B k‑uzayı fft2c(img)'nin θ açılı çizgi boyunca (bilineer) örneklenmesi — (N,)
    Her ikisi de frekans ekseni ``fourier.freq_axis(N, 1)`` [döngü/piksel] üzerindedir:
    k_n = (n − N//2)/N,  (kx, ky) = k_n (cos θ, sin θ).  Teoriye göre P ≈ L
    (fark: döndürme/örnekleme interpolasyonu; pad: k‑uzayı ızgarasını pad kat sıklaştırmak
    için görüntü sıfırla doldurulur — pad=1 ile diyagonal açılarda hata ~%15–18, pad=2 ile ~%3)."""
    img = np.asarray(img, float)
    N = img.shape[0]
    th = np.deg2rad(angle)
    p = radon(img, [angle])[0]
    P = fft1c(p)
    M = N * pad
    big = np.zeros((M, M))
    o = M // 2 - N // 2
    big[o:o + N, o:o + N] = img
    K = fft2c(big)
    k = freq_axis(N, 1.0)  # [döngü/piksel]
    col = M // 2 + k * np.cos(th) * M
    row = M // 2 + k * np.sin(th) * M
    coords = np.vstack([row, col])
    L = (ndimage.map_coordinates(K.real, coords, order=1, mode="constant")
         + 1j * ndimage.map_coordinates(K.imag, coords, order=1, mode="constant"))
    return P, L
