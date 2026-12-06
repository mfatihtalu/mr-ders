"""Faraday indüksiyonu → kompleks sinyal, FID, demodülasyon, I/Q, gürültü, SNR (M13, M28).

Kompleks sinyal s(t) = I(t) + iQ(t) ≡ Mx′ + iMy′ (dönen çerçeve, demodülasyon sonrası).
Δf: demodülasyon sonrası görünen (off‑resonance) frekans farkı [Hz]; mrsim.js ``fid``
bileşeniyle aynı: s ∝ e^{+i2πΔf t}.

Birimler: t [s], T2* [s], f [Hz].
"""
import numpy as np


def fid(t, T2s, df=0.0, phi0=0.0, A=1.0):
    """Serbest indüksiyon bozunması (kompleks).

    s(t) = A e^{−t/T2*} e^{i(2πΔf t + φ0)}

    t : [s], T2s : T2* [s], df : Δf [Hz], phi0 : başlangıç fazı [rad], A : genlik.
    """
    t = np.asarray(t, float)
    return A * np.exp(-t / T2s) * np.exp(1j * (2 * np.pi * df * t + phi0))


def lab_signal(t, f0, T2s, df=0.0, phi0=0.0, A=1.0):
    """Laboratuvar çerçevesindeki gerçek (reel) bobin sinyali.

    s_lab(t) = A e^{−t/T2*} cos(2π(f0 + Δf) t + φ0)   (Faraday: −dΦ/dt ∝ ω0 Mxy)

    Demodüle edilmemiş ham sinyal; ``demodulate`` ile f0 kaldırılır.
    """
    t = np.asarray(t, float)
    return A * np.exp(-t / T2s) * np.cos(2 * np.pi * (f0 + df) * t + phi0)


def demodulate(s, f_lo, t):
    """Kuadratür demodülasyon: s_demod(t) = s(t) e^{−i2π f_lo t}.

    Reel giriş için 2× ölçek uygulanır (cos = ½(e^{iθ}+e^{−iθ}) → taşıyıcı
    bileşen tamamen kaldırılmaz; ardından alçak geçiren süzgeç gerekir; bkz.
    ``lowpass``). Kompleks giriş için tam frekans kaydırmadır.

    s : (N,), f_lo : yerel osilatör frekansı [Hz], t : [s].
    """
    s = np.asarray(s)
    t = np.asarray(t, float)
    scale = 2.0 if not np.iscomplexobj(s) else 1.0
    return scale * s * np.exp(-1j * 2 * np.pi * f_lo * t)


def lowpass(s, fs, fc):
    """Basit ideal alçak geçiren süzgeç (FFT tabanlı): |f| > fc bileşenleri sıfırlanır.

    fs : örnekleme frekansı [Hz], fc : kesim [Hz]."""
    S = np.fft.fft(s)
    f = np.fft.fftfreq(len(s), 1.0 / fs)
    S[np.abs(f) > fc] = 0
    out = np.fft.ifft(S)
    return out if np.iscomplexobj(s) else out.real


def iq(s):
    """Kompleks sinyalin I (in‑phase, reel) ve Q (quadrature, sanal) bileşenleri."""
    s = np.asarray(s)
    return s.real, s.imag


def add_noise(s, sigma, rng=None):
    """Sinyale kompleks Gauss gürültü ekler: n = σ(g1 + i g2), g ~ N(0,1).

    Her bileşenin std'si σ; |n| Rayleigh dağılımlıdır. Reel giriş için reel gürültü.
    rng : ``np.random.Generator`` (None → varsayılan)."""
    rng = np.random.default_rng() if rng is None else rng
    s = np.asarray(s)
    if np.iscomplexobj(s):
        return s + sigma * (rng.standard_normal(s.shape) + 1j * rng.standard_normal(s.shape))
    return s + sigma * rng.standard_normal(s.shape)


def snr(signal, noise):
    """Sinyal‑gürültü oranı SNR = mean|signal| / std(noise)  (boyutsuz).

    signal : sinyal bölgesi örnekleri; noise : yalnız gürültü içeren örnekler
    (kompleks ise reel bileşenin std'si kullanılır: σ tek kanal)."""
    noise = np.asarray(noise)
    sig = np.mean(np.abs(np.asarray(signal)))
    sd = np.std(noise.real) if np.iscomplexobj(noise) else np.std(noise)
    return float(sig / sd)


def spectrum(s, fs):
    """Merkezli spektrum: (f ekseni [Hz], |FFT|/N).  f = (k − N//2)·fs/N."""
    s = np.asarray(s)
    N = len(s)
    S = np.fft.fftshift(np.fft.fft(s)) / N
    f = (np.arange(N) - N // 2) * fs / N
    return f, S
