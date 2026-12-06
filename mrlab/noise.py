"""Gürültü modelleri, averaging ve SNR (M28).

MR ham verisindeki gürültü her kanalda (I ve Q) bağımsız, sıfır ortalamalı Gauss'tur
(σ). Büyüklük görüntüsünde dağılım **Rician** olur (sinyalsiz bölgede Rayleigh).
"""
import numpy as np
from scipy.special import i0e


def complex_gaussian(shape, sigma=1.0, rng=None):
    """Kompleks Gauss gürültü n = σ(g₁ + i g₂), g ~ N(0,1) bağımsız.

    E|n|² = 2σ²;  std(Re n) = std(Im n) = σ."""
    rng = np.random.default_rng() if rng is None else rng
    return sigma * (rng.standard_normal(shape) + 1j * rng.standard_normal(shape))


def rician_pdf(x, nu, sigma):
    """Rician olasılık yoğunluğu (büyüklük görüntüsü pikseli):

    p(x) = (x/σ²) exp(−(x² + ν²)/2σ²) I₀(xν/σ²),  x ≥ 0
    ν: gerçek sinyal genliği, σ: kanal başına gürültü std'si.
    ν = 0 → Rayleigh;  ν ≫ σ → ≈ Gauss(ν, σ). (I₀ için ölçekli ``i0e`` kullanılır: taşma yok.)"""
    x = np.asarray(x, float)
    s2 = sigma**2
    z = x * nu / s2
    # i0e(z) = I0(z) e^{-z}  ⇒  I0(z) e^{-(x²+ν²)/2σ²} = i0e(z) e^{z − (x²+ν²)/2σ²} = i0e(z) e^{−(x−ν)²/2σ²}
    return np.where(x >= 0, (x / s2) * np.exp(-((x - nu) ** 2) / (2 * s2)) * i0e(z), 0.0)


def rayleigh_mean(sigma):
    """Sinyalsiz bölgede büyüklük ortalaması: E|n| = σ √(π/2) ≈ 1.2533 σ."""
    return sigma * np.sqrt(np.pi / 2)


def average(s_clean, sigma, nex, rng=None):
    """NEX kez bağımsız gürültülü ölçümün ortalaması (signal averaging).

    s̄ = (1/NEX) Σ (s + n_k)  ⇒  gürültü std'si σ/√NEX, SNR ∝ √NEX (süre ∝ NEX).
    s_clean : gürültüsüz sinyal (reel/kompleks); döndürür ortalama sinyal."""
    rng = np.random.default_rng() if rng is None else rng
    s_clean = np.asarray(s_clean)
    acc = np.zeros(s_clean.shape, dtype=complex if np.iscomplexobj(s_clean) else float)
    for _ in range(int(nex)):
        n = complex_gaussian(s_clean.shape, sigma, rng)
        acc += s_clean + (n if np.iscomplexobj(s_clean) else n.real)
    return acc / nex


def snr_vs_nex(nex, snr1=1.0):
    """SNR(NEX) = SNR₁ √NEX  (NEX: tekrar sayısı; tarama süresi NEX ile doğru orantılı)."""
    return snr1 * np.sqrt(np.asarray(nex, float))


def snr_scaling(voxel_volume=1.0, nex=1.0, bw=1.0, N_pe=1.0):
    """Genel SNR ölçeklemesi: SNR ∝ ΔV · √(NEX · N_pe / BW)  (göreli, boyutsuz)."""
    return voxel_volume * np.sqrt(nex * N_pe / bw)
