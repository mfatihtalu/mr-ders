"""Rekonstrüksiyon boru hattı: ham çok‑bobinli k‑uzayı → büyüklük görüntüsü (M37; paralel çözüm için bobin
hassasiyetleri M30). Adımların sırası ve gerekçesi: M37, adım 152 (doğrusal adımlar FFT'nin iki yanında yer
değiştirebilir; büyüklük ve SoS en sonda).

Adımlar (``pipeline``):
    1. dc        : DC offset çıkarma — her bobin için k‑uzayı köşe bölgesinin (sinyalsiz)
                   ortalaması çıkarılır. Sabit c ofset görüntü merkezinde c genlikli nokta
                   artefaktı yapar (ifft2c(c·1) = c·δ).
    2. prewhiten : Gürültü beyazlatma — köşe örneklerinden bobin gürültü kovaryansı Ψ
                   kestirilir, Ψ = L Lᴴ (Cholesky), veri L⁻¹ ile çarpılır ⇒ sanal bobinlerin
                   gürültüsü bağımsız ve birim varyanslı.
    3. ifft2c    : k‑uzayı → bobin görüntüleri.
    4. phase     : Bobin faz hizalama — her bobinin k‑uzayı merkez fazı θ_c çıkarılır
                   (koherent 'sum' birleştirme için gerekli; 'sos' faza duyarsızdır).
    5. combine   : 'sos' √Σ|I_c|²  |  'sum' |Σ I_c|  |  'coil0' |I_0|
    6. intensity : Yoğunluk (bias alanı) düzeltmesi — görüntü, kendi alçak‑geçiren
                   (Gauss, σ = N/8) sürümüne bölünür ve maks = 1'e ölçeklenir.

``synthetic_raw`` aynı bozulmaları (bobin hassasiyeti + sabit bobin fazı, ilintili gürültü, DC ofset) içeren
sentetik ham veri üretir; ``truth`` sözlüğü doğrulama için gerçek değerleri verir.
"""
import numpy as np
from scipy import ndimage
from .fourier import fft2c, ifft2c
from .phantom import tissue_maps
from .sequences import spin_echo_signal

DEFAULT_STEPS = dict(dc=True, phase=True, prewhiten=True, combine="sos", intensity=True)


def coil_sensitivities(N, n_coils, width=0.7, radius=1.1, phase_step=None):
    """Kompleks bobin hassasiyet haritaları (C, N, N).

    Bobin c, birim kare çevresinde (r=radius, açı 2πc/C) konumlu Gauss:
        |S_c(r)| = exp(−|r − r_c|² / 2w²),   arg S_c = θ_c = c·phase_step  (sabit faz)
    """
    phase_step = 2 * np.pi / n_coils * 0.7 if phase_step is None else phase_step
    c = (N - 1) / 2.0
    X = (np.arange(N)[None, :] - c) / c
    Y = -(np.arange(N)[:, None] - c) / c
    S = np.zeros((n_coils, N, N), complex)
    for k in range(n_coils):
        a = 2 * np.pi * k / n_coils
        xc, yc = radius * np.cos(a), radius * np.sin(a)
        S[k] = np.exp(-((X - xc) ** 2 + (Y - yc) ** 2) / (2 * width**2)) * np.exp(1j * k * phase_step)
    return S


def synthetic_raw(N=64, n_coils=4, sigma=0.02, rng=None, dc=0.5, correlation=0.3,
                  image=None, TR=500.0, TE=15.0):
    """Sentetik çok‑bobinli ham k‑uzayı (C, N, N) + gerçek değerler.

    image : (N,N) gerçek görüntü; None → phantom + spin echo (TR, TE ms) T1w, maks 1.
    sigma : **görüntü** alanındaki gürültü std'si (kanal başına); k‑uzayında σ_k = σ·N.
    dc    : her bobine eklenen kompleks DC ofset (görüntü merkezinde dc genlikli nokta).
    correlation : bobinler arası gürültü korelasyonu ρ (Ψ = σ_k²[(1−ρ)I + ρ 11ᵀ]).

    Döndürür (raw, truth); truth = dict(image, sens, coil_images, psi, dc, sigma_k).
    """
    rng = np.random.default_rng() if rng is None else rng
    if image is None:
        maps = tissue_maps(N)
        image = spin_echo_signal(maps["rho"], maps["T1"], maps["T2"], TR, TE)
        image = image / image.max()
    image = np.asarray(image, float)
    sens = coil_sensitivities(N, n_coils)
    coil_images = sens * image[None]
    raw = fft2c(coil_images)
    sigma_k = sigma * N
    psi = sigma_k**2 * ((1 - correlation) * np.eye(n_coils) + correlation * np.ones((n_coils, n_coils)))
    L = np.linalg.cholesky(psi)
    white = rng.standard_normal((n_coils, N * N)) + 1j * rng.standard_normal((n_coils, N * N))
    noise = (L @ white).reshape(n_coils, N, N)
    dc_vals = dc * np.exp(1j * 2 * np.pi * rng.random(n_coils))
    raw = raw + noise + dc_vals[:, None, None]
    return raw, dict(image=image, sens=sens, coil_images=coil_images, psi=psi, dc=dc_vals, sigma_k=sigma_k)


def corner_mask(N, frac=0.12):
    """k‑uzayı dört köşesinde (sinyalsiz kabul edilen) örnek maskesi; kenar uzunluğu frac·N."""
    m = int(max(2, round(frac * N)))
    mask = np.zeros((N, N), bool)
    mask[:m, :m] = mask[:m, -m:] = mask[-m:, :m] = mask[-m:, -m:] = True
    return mask


def estimate_dc(raw, mask=None):
    """Her bobin için DC ofset kestirimi: köşe örneklerinin ortalaması (C,) kompleks."""
    raw = np.asarray(raw)
    mask = corner_mask(raw.shape[-1]) if mask is None else mask
    return raw[:, mask].mean(axis=1)


def estimate_noise_cov(raw, mask=None):
    """Bobin gürültü kovaryansı Ψ_ij = E[n_i n_j*] (C×C), köşe örneklerinden."""
    raw = np.asarray(raw)
    mask = corner_mask(raw.shape[-1]) if mask is None else mask
    n = raw[:, mask]
    n = n - n.mean(axis=1, keepdims=True)
    return (n @ n.conj().T) / (n.shape[1] - 1)


def prewhiten(raw, psi):
    """Beyazlatma: raw_w = L⁻¹ raw, Ψ = L Lᴴ. Sonuçta E[n_w n_wᴴ] = I."""
    L = np.linalg.cholesky(psi)
    C = raw.shape[0]
    return np.linalg.solve(L, raw.reshape(C, -1)).reshape(raw.shape)


def combine_coils(imgs, method="sos"):
    """Bobin birleştirme: 'sos' √Σ|I_c|² | 'sum' |Σ I_c| | 'coil0' |I_0|."""
    if method == "sos":
        return np.sqrt(np.sum(np.abs(imgs) ** 2, axis=0))
    if method == "sum":
        return np.abs(np.sum(imgs, axis=0))
    if method == "coil0":
        return np.abs(imgs[0])
    raise ValueError(method)


def intensity_correction(img, sigma_frac=0.125, eps=0.05):
    """Homomorfik bias düzeltmesi: I / (G_σ ⋆ I + ε·max), sonra maks = 1."""
    N = img.shape[-1]
    low = ndimage.gaussian_filter(img, sigma_frac * N)
    out = img / (low + eps * img.max())
    return out / out.max()


def pipeline(raw, steps=None, return_all=False):
    """Ham (C, N, N) k‑uzayı → büyüklük görüntüsü (N, N). Adımlar için modül docstring'i.

    steps : dict(dc, phase, prewhiten : bool; combine : 'sos'|'sum'|'coil0'; intensity : bool)
    return_all=True → (magnitude, ara sonuçlar sözlüğü)."""
    st = dict(DEFAULT_STEPS)
    if steps:
        st.update(steps)
    raw = np.asarray(raw, complex)
    if raw.ndim == 2:
        raw = raw[None]
    out = {}
    if st.get("dc"):
        out["dc"] = estimate_dc(raw)
        raw = raw - out["dc"][:, None, None]
    if st.get("prewhiten"):
        out["psi"] = estimate_noise_cov(raw)
        raw = prewhiten(raw, out["psi"])
    imgs = ifft2c(raw)
    if st.get("phase"):
        N = raw.shape[-1]
        theta = np.angle(raw[:, N // 2, N // 2])
        out["theta"] = theta
        imgs = imgs * np.exp(-1j * theta)[:, None, None]
    out["coil_images"] = imgs
    mag = combine_coils(imgs, st.get("combine", "sos"))
    if st.get("intensity"):
        mag = intensity_correction(mag)
    return (mag, out) if return_all else mag
