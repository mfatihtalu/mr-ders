"""Gradientler, faz birikimi ve k‑uzayı yörüngesi (M16–M18, M22, M30, M31).

    B(r, t) = B0 + G(t)·r        (gradient alanı, [T])
    ω(r, t) = γ (B0 + G·r)        (yerel Larmor, [rad/s])
    φ(r, t) = γ ∫₀ᵗ G(t′)·r dt′   (dönen çerçevede biriken faz, [rad])
    k(t)    = γ̄ ∫₀ᵗ G(t′) dt′     (k‑uzayı konumu, [1/m]),  γ̄ = γ/2π

Birimler: G [T/m], t [s], r [m], k [1/m].
"""
import numpy as np
from scipy.integrate import cumulative_trapezoid
from .constants import gamma, gammabar


def _cumint(y, t, method="trapz"):
    """Kümülatif integral (ilk eleman 0), eksen 0 boyunca.

    method='trapz' : yamuk kuralı (sürekli dalga biçimleri için)
    method='rect'  : sıfırıncı derece tutma (G[i] değeri [t_i, t_{i+1}) boyunca sabit;
                     ``cartesian_gradients`` gibi basamaklı dalga biçimleri için **tam**)."""
    y = np.asarray(y, float)
    t = np.asarray(t, float)
    if method == "trapz":
        return cumulative_trapezoid(y, t, axis=0, initial=0.0)
    dt = np.diff(t)
    inc = y[:-1] * (dt[:, None] if y.ndim == 2 else dt)
    out = np.zeros_like(y)
    out[1:] = np.cumsum(inc, axis=0)
    return out


def phase_accum(G, t, r, method="trapz"):
    """Biriken faz φ(t) = γ ∫₀ᵗ G(t′)·r dt′  [rad].

    G : (N,) tek eksen [T/m] ya da (N,3) [Gx,Gy,Gz];
    r : skaler [m] (tek eksen) ya da (3,) konum [m];  t : (N,) [s].
    Döndürür (N,) faz dizisi."""
    G = np.asarray(G, float)
    if G.ndim == 1:
        return gamma * float(r) * _cumint(G, t, method)
    return gamma * _cumint(G @ np.asarray(r, float), t, method)


def local_frequency(G, r, B0=0.0):
    """Yerel frekans f(r) = γ̄ (B0 + G·r) [Hz]  (B0 = 0 → dönen çerçevedeki kayma)."""
    return gammabar * (B0 + np.dot(np.asarray(G, float), np.asarray(r, float)))


def k_of_t(G, t, method="trapz"):
    """k‑uzayı konumu k(t) = γ̄ ∫₀ᵗ G(t′) dt′  [1/m].

    G : (N,) ya da (N,3); t : (N,) [s]. Aynı şekilde k döner.
    method : 'trapz' (sürekli) | 'rect' (basamaklı dalga biçimi, bkz. ``_cumint``)."""
    return gammabar * _cumint(G, t, method)


def trajectory_from_gradients(Gx, Gy, t, method="trapz"):
    """İki eksenli gradient dalga biçiminden k‑uzayı yörüngesi (kx(t), ky(t)) [1/m]."""
    return k_of_t(Gx, t, method), k_of_t(Gy, t, method)


def cartesian_gradients(N, FOV, T_read, n_pe=None):
    """Kartezyen (spin‑warp) okuma: prephaser + readout gradienti ve faz‑kodlama tablosu.

    Tasarım:
        Δk = 1/FOV,  k_max = (N/2) Δk,  Δt = T_read / N (dwell)
        Gx_read = Δk / (γ̄ Δt)                 (okuma sırasında kx, her örnekte Δk ilerler)
        Prephaser: −Gx_read, süre T_read/2     (kx'i −k_max'a taşır)
        Gy_n     = (n − N/2) Δk / (γ̄ T_pe),   T_pe = T_read/2  (n. satır ky = (n−N/2)Δk)

    Döndürür dict:
        t   : (M,) zaman ekseni [s] (prephaser + okuma, aynı ızgara)
        Gx  : (M,) dalga biçimi [T/m]
        Gy  : (n_pe, M) her faz‑kodlama satırı için dalga biçimi [T/m]
        Gy_amp : (n_pe,) tablo genlikleri [T/m]
        kx  : (N,) okuma sırasında örneklenen kx [1/m] = (i − N/2) Δk
        ky  : (n_pe,) satır ky değerleri [1/m]
        t_adc : (N,) ADC örnekleme anları [s]
        dk, kmax, G_read, dwell : tasarım büyüklükleri
    """
    n_pe = N if n_pe is None else n_pe
    dk = 1.0 / FOV
    dt = T_read / N
    G_read = dk / (gammabar * dt)
    T_pre = T_read / 2.0
    # Zaman ızgarası: prephaser N/2 örnek, okuma N örnek (Δt aralıklı), +1 son nokta
    n_pre = N // 2
    t = np.arange(n_pre + N + 1) * dt
    Gx = np.zeros_like(t)
    Gx[:n_pre] = -G_read
    Gx[n_pre:n_pre + N] = G_read
    ky = (np.arange(n_pe) - n_pe // 2) * dk
    Gy_amp = ky / (gammabar * T_pre)
    Gy = np.zeros((n_pe, len(t)))
    Gy[:, :n_pre] = Gy_amp[:, None]
    kx = (np.arange(N) - N // 2) * dk
    # ADC: okuma bloğunun her örneğinde (kx = −k_max'tan başlar)
    t_adc = t[n_pre:n_pre + N]
    return dict(t=t, Gx=Gx, Gy=Gy, Gy_amp=Gy_amp, kx=kx, ky=ky, t_adc=t_adc,
                dk=dk, kmax=N / 2 * dk, G_read=G_read, dwell=dt)


def gradient_area_for_k(k_target, duration):
    """Hedef k'ye ulaşmak için gereken sabit gradient: G = k / (γ̄ τ) [T/m]."""
    return k_target / (gammabar * duration)
