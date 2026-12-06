"""T1 / T2 / T2* relaxation eğrileri ve T1 kestirimi (M10–M12, M24).

Birimler: t ve T1/T2 **aynı** birimde (ms ya da s); eğriler yalnız oranlara bağlıdır.
"""
import numpy as np
from scipy.optimize import curve_fit


def t1_recovery(t, T1, Mz0=0.0, M0=1.0):
    """Boyuna toparlanma: Mz(t) = M0 + (Mz0 − M0) e^{−t/T1}.

    Mz0 = 0 (90° sonrası) → M0 (1 − e^{−t/T1});  Mz0 = −M0 (180° sonrası) → M0 (1 − 2e^{−t/T1}).
    t = T1'de %63.2, 5T1'de %99.3 toparlanır.
    """
    t = np.asarray(t, float)
    return M0 + (Mz0 - M0) * np.exp(-t / T1)


def t2_decay(t, T2, Mxy0=1.0):
    """Enine bozunma: |Mxy(t)| = Mxy0 e^{−t/T2}."""
    return Mxy0 * np.exp(-np.asarray(t, float) / T2)


def t2star(T2, T2p):
    """Etkin enine bozunma süresi: 1/T2* = 1/T2 + 1/T2′  (T2′: alan inhomojenliği).

    T2* ≤ T2; T2′ → ∞ iken T2* → T2.
    """
    return 1.0 / (1.0 / T2 + 1.0 / T2p)


def ir_curve(t, T1, M0=1.0):
    """Inversion recovery (180° sonrası): Mz(TI) = M0 (1 − 2 e^{−TI/T1}).

    Sıfır geçişi TI = T1 ln 2 (``null_ti``)."""
    return t1_recovery(t, T1, Mz0=-M0, M0=M0)


def null_ti(T1):
    """IR'de Mz'nin sıfırlandığı TI: 1 − 2e^{−TI/T1} = 0 ⇒ TI_null = T1 ln 2 ≈ 0.693 T1."""
    return T1 * np.log(2.0)


def _ir_model(TI, T1, A):
    """|S| = A |1 − 2 e^{−TI/T1}|  (büyüklük görüntüsü, işaret bilgisi yok)."""
    return A * np.abs(1.0 - 2.0 * np.exp(-TI / T1))


def _sr_model(TI, T1, A):
    """Saturation recovery: S = A (1 − e^{−TI/T1})."""
    return A * (1.0 - np.exp(-TI / T1))


def fit_t1(TI, S, model="ir", p0=None):
    """Ölçülen S(TI) verisinden T1 kestirimi (scipy ``curve_fit``, en küçük kareler).

    model='ir' : S = A |1 − 2 e^{−TI/T1}|   (büyüklük IR verisi)
    model='sr' : S = A (1 − e^{−TI/T1})     (saturation recovery)

    Parametreler
    ------------
    TI : (N,) inversiyon/toparlanma süreleri (T1 ile aynı birim)
    S  : (N,) sinyal genlikleri (≥ 0)
    p0 : (T1, A) başlangıç tahmini; None → TI'nin medyanı ve max(S)

    Döndürür
    --------
    T1 : kestirim,  ci : (alt, üst) %95 güven aralığı (±1.96 σ, kovaryanstan)

    Not: gürültüsüz sentetik veride kestirim gerçek T1'i %1'den iyi bulur
    (tests/test_relax.py).
    """
    TI = np.asarray(TI, float)
    S = np.asarray(S, float)
    f = {"ir": _ir_model, "sr": _sr_model}[model]
    if p0 is None:
        p0 = (float(np.median(TI)) or 1.0, float(np.max(S)) or 1.0)
    popt, pcov = curve_fit(f, TI, S, p0=p0, bounds=([1e-9, 0.0], [np.inf, np.inf]), maxfev=20000)
    T1 = float(popt[0])
    sigma = float(np.sqrt(pcov[0, 0])) if np.isfinite(pcov[0, 0]) else np.inf
    return T1, (T1 - 1.96 * sigma, T1 + 1.96 * sigma)
