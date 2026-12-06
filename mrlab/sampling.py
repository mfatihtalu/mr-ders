"""ADC, örnekleme, Nyquist ve aliasing (M14).

Birimler: fs [Hz], dwell [s], N örnek sayısı (boyutsuz).
"""
import numpy as np


def adc(s_func, fs, N, t0=0.0):
    """Analog→sayısal dönüşüm: sürekli s(t)'yi fs hızında N noktada örnekler.

    t_n = t0 + n / fs,  s_n = s(t_n),  n = 0..N−1

    s_func : callable t(dizi) → s;  fs : [Hz];  N : örnek sayısı.
    Döndürür (t, s)."""
    t = t0 + np.arange(N) / fs
    return t, np.asarray(s_func(t))


def dwell(fs):
    """Dwell (örnekler arası) süre Δt = 1 / fs [s]."""
    return 1.0 / fs


def bandwidth(fs):
    """Alıcı bant genişliği BW = fs [Hz] (kompleks/kuadratür örnekleme: −fs/2 … +fs/2).

    Piksel başına bant genişliği için ``bandwidth(fs)/N``."""
    return float(fs)


def nyquist(fs):
    """Nyquist frekansı f_N = fs / 2 [Hz]: örtüşmesiz temsil edilebilen en yüksek |f|."""
    return fs / 2.0


def readout_duration(N, fs):
    """Okuma (readout) süresi T_read = N / fs = N·Δt [s]."""
    return N / fs


def alias_freq(f, fs):
    """Kompleks (kuadratür) örneklemede görünen (aliased) frekans [Hz].

    f_alias = ((f + fs/2) mod fs) − fs/2   ∈ [−fs/2, fs/2)

    Örnek: f = 0.9 fs → −0.1 fs;  f = 1.25 fs → 0.25 fs.
    Reel örnekleme için |f_alias| alınır (spektrum simetrik)."""
    f = np.asarray(f, float)
    return np.mod(f + fs / 2.0, fs) - fs / 2.0


def sinc_interp(t_samples, s, t):
    """Whittaker–Shannon geri kurma: s(t) = Σ s_n sinc((t − t_n) fs).

    Nyquist koşulu (|f| < fs/2) sağlanıyorsa örneklerden sürekli sinyali tam kurar."""
    t_samples = np.asarray(t_samples, float)
    fs = 1.0 / (t_samples[1] - t_samples[0])
    t = np.asarray(t, float)
    return np.sum(np.asarray(s)[None, :] * np.sinc((t[:, None] - t_samples[None, :]) * fs), axis=1)
