"""Pulse sekansı sinyal denklemleri, Ernst açısı, kararlı durum, kontrast (M22–M27, M35, M36).

Tüm süreler (TR, TE, TI, T1, T2, T2*) **aynı birimde** (ms önerilir; TISSUES ms).
Sinyaller ρ ile aynı birimde (göreli). Açılar [rad].

Kısaltmalar: E1 = e^{−TR/T1}, E2 = e^{−TE/T2}.
"""
import numpy as np


def _clean(S):
    """ρ = 0 & T = 0 (arka plan) kaynaklı NaN'ları 0 yapar; skaler girişte skaler döner."""
    S = np.nan_to_num(np.asarray(S, float), nan=0.0, posinf=0.0, neginf=0.0)
    return float(S) if S.ndim == 0 else S


def spin_echo_signal(rho, T1, T2, TR, TE, exact=False):
    """Spin echo (90°–180°) sinyali.

    Basit:  S = ρ (1 − e^{−TR/T1}) e^{−TE/T2}
    exact:  S = ρ (1 − 2e^{−(TR−TE/2)/T1} + e^{−TR/T1}) e^{−TE/T2}   (180°'nin Mz'yi
            ters çevirmesi dahil; TR ≫ TE için basit forma yaklaşır)

    T1w: kısa TR, kısa TE;  T2w: uzun TR, uzun TE;  PDw: uzun TR, kısa TE.
    """
    rho, T1, T2 = (np.asarray(a, float) for a in (rho, T1, T2))
    with np.errstate(divide="ignore", invalid="ignore"):
        E2 = np.exp(-TE / T2)
        if exact:
            S = rho * (1 - 2 * np.exp(-(TR - TE / 2) / T1) + np.exp(-TR / T1)) * E2
        else:
            S = rho * (1 - np.exp(-TR / T1)) * E2
    return _clean(S)


def gre_signal(rho, T1, T2s, TR, TE, alpha):
    """Spoiled gradient echo (FLASH) kararlı durum sinyali.

    S = ρ sin α (1 − E1) / (1 − E1 cos α) · e^{−TE/T2*},   E1 = e^{−TR/T1}

    T2* (T2 değil): gradient echo statik alan inhomojenliğini yeniden fazlamaz.
    """
    rho, T1, T2s = (np.asarray(a, float) for a in (rho, T1, T2s))
    with np.errstate(divide="ignore", invalid="ignore"):
        E1 = np.exp(-TR / T1)
        S = rho * np.sin(alpha) * (1 - E1) / (1 - E1 * np.cos(alpha)) * np.exp(-TE / T2s)
    return _clean(S)


def ir_signal(rho, T1, TR, TI, TE=0.0, T2=np.inf, magnitude=True):
    """Inversion recovery (180° – TI – 90° – TE/2 – 180° – TE/2 – echo) sinyali.

    S = ρ (1 − 2e^{−TI/T1} + e^{−TR/T1}) e^{−TE/T2}

    magnitude=True → |S| (büyüklük görüntüsü; işaret kaybolur, null noktası V şekli).
    TI = T1 ln2 (TR → ∞) dokuyu bastırır (STIR: yağ, FLAIR: BOS).
    """
    rho, T1 = np.asarray(rho, float), np.asarray(T1, float)
    T2 = np.asarray(T2, float)
    with np.errstate(divide="ignore", invalid="ignore"):
        S = rho * (1 - 2 * np.exp(-TI / T1) + np.exp(-TR / T1)) * np.exp(-TE / T2)
    S = _clean(S)
    return np.abs(S) if magnitude else S


def ernst_angle(TR, T1, deg=False):
    """Ernst açısı: spoiled GRE sinyalini maksimize eden flip açısı.

    cos α_E = e^{−TR/T1}  ⇒  α_E = arccos(e^{−TR/T1})   [rad]  (deg=True → derece)

    Kısa TR/T1 → küçük açı (örn. TR=10 ms, T1=830 ms → α_E ≈ 8.9°).
    """
    a = np.arccos(np.exp(-np.asarray(TR, float) / np.asarray(T1, float)))
    return np.rad2deg(a) if deg else a


def steady_state_mz(TR, T1, alpha, n_pulses=50, M0=1.0, Mz_init=None):
    """Tekrarlanan α darbeleri altında Mz'nin darbe **öncesi** değerleri (iteratif, spoiled).

    Her TR'de: darbe Mz⁺ = Mz⁻ cos α (enine kısım spoil edilir),
    ardından toparlanma Mz⁻_{n+1} = M0 + (Mz⁺ − M0) E1,  E1 = e^{−TR/T1}.

    Döndürür (n_pulses,) dizi: Mz⁻_n, n = 1..n_pulses (Mz⁻_1 = Mz_init, varsayılan M0).
    Kararlı durumda (n→∞) ``steady_state_analytic`` değerine yakınsar; sinyal S_n = Mz⁻_n sin α.
    """
    E1 = np.exp(-TR / T1)
    mz = np.empty(n_pulses)
    m = M0 if Mz_init is None else Mz_init
    for n in range(n_pulses):
        mz[n] = m
        m = M0 + (m * np.cos(alpha) - M0) * E1
    return mz


def steady_state_analytic(TR, T1, alpha, M0=1.0):
    """Spoiled kararlı durum (darbe öncesi) Mz: Mz_ss = M0 (1 − E1) / (1 − E1 cos α).

    Türetme: Mz = M0 + (Mz cos α − M0) E1 sabit nokta koşulundan.
    Sinyal: S_ss = Mz_ss sin α (→ ``gre_signal``, TE = 0)."""
    E1 = np.exp(-TR / T1)
    return M0 * (1 - E1) / (1 - E1 * np.cos(alpha))


def contrast(S1, S2):
    """Kontrast C = |S1 − S2| (mutlak sinyal farkı, ρ birimi)."""
    return np.abs(np.asarray(S1, float) - np.asarray(S2, float))


def cnr(S1, S2, sigma):
    """Kontrast‑gürültü oranı CNR = |S1 − S2| / σ  (σ: görüntü gürültü std'si, boyutsuz)."""
    return contrast(S1, S2) / sigma


def t1w_image(maps, TR, TE, alpha=None):
    """Doku haritalarından (phantom.tissue_maps) sekans denklemiyle görüntü.

    alpha=None → spin echo; alpha [rad] verilirse spoiled GRE (T2* yerine T2 kullanılır).
    Döndürür (N,N) sinyal görüntüsü."""
    if alpha is None:
        return spin_echo_signal(maps["rho"], maps["T1"], maps["T2"], TR, TE)
    return gre_signal(maps["rho"], maps["T1"], maps["T2"], TR, TE, alpha)
