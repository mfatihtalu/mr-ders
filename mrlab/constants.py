"""Fiziksel sabitler ve doku parametreleri (M04 Larmor, M05 Zeeman/Boltzmann/M₀, M27 doku tablosu;
mrsim.js ``mrsim.C`` ile birebir aynı).

Birim konvansiyonu (ARCHITECTURE.md §7):
    * γ  : rad/s/T   (açısal jiromanyetik oran)
    * γ̄  = γ/2π : Hz/T
    * Frekanslar Hz ve rad/s **ayrı** yazılır; ω = 2πf.
    * Doku tablosu T1, T2 **ms** cinsindendir (JS ile aynı); ρ göreli proton yoğunluğu (0–1).
"""
import numpy as np

#: Proton jiromanyetik oranı γ [rad/s/T]
gamma = 2.6752218744e8
#: γ̄ = γ / 2π [Hz/T]  (42.5774688 MHz/T)
gammabar = 42.577478518e6
#: İndirgenmiş Planck sabiti ħ [J·s]
hbar = 1.054571817e-34
#: Boltzmann sabiti k_B [J/K]
kB = 1.380649e-23
#: Proton manyetik momenti μ_p [J/T]
mu_p = 1.41060679736e-26

#: 3 T civarı tipik doku değerleri: T1 [ms], T2 [ms], rho [göreli, 0–1]
TISSUES = {
    "Beyaz cevher": {"T1": 830.0, "T2": 80.0, "rho": 0.70},
    "Gri cevher": {"T1": 1330.0, "T2": 110.0, "rho": 0.85},
    "BOS": {"T1": 4000.0, "T2": 2000.0, "rho": 1.00},
    "Yağ": {"T1": 380.0, "T2": 60.0, "rho": 0.95},
    "Kas": {"T1": 1400.0, "T2": 40.0, "rho": 0.80},
}


def larmor(B0):
    """Larmor frekansı.

    Formül: ω0 = γ B0 [rad/s],  f0 = ω0 / 2π = γ̄ B0 [Hz]

    Parametreler
    ------------
    B0 : float veya dizi
        Ana manyetik alan [T].

    Döndürür
    --------
    (omega0, f0) : (rad/s, Hz)
        Örnek: larmor(3.0) → (8.026e8 rad/s, 127.73 MHz).

    Not: Presesyon yönü ω = −γ B0 ẑ (saat yönü, +z'den bakınca); burada
    büyüklük döndürülür.
    """
    B0 = np.asarray(B0, dtype=float)
    omega0 = gamma * B0
    f0 = gammabar * B0
    return omega0, f0


def zeeman_split(B0):
    """Zeeman enerji farkı ΔE = ħ γ B0 [J] (spin‑½ için iki seviye arası)."""
    return hbar * gamma * np.asarray(B0, dtype=float)


def boltzmann_ratio(B0, T=310.0):
    """Üst/alt seviye nüfus oranı: N_down/N_up = exp(−ΔE / k_B T)  (boyutsuz).

    T: sıcaklık [K] (vücut ≈ 310 K)."""
    return np.exp(-zeeman_split(B0) / (kB * T))


def equilibrium_magnetization(B0, T=310.0, n=6.7e28):
    """Denge manyetizasyonu (yüksek sıcaklık yaklaşımı).

    Formül: M0 ≈ n γ² ħ² B0 / (4 k_B T)   [A/m]
    n: birim hacimdeki proton sayısı [1/m³] (su için ≈ 6.7e28)."""
    return n * gamma**2 * hbar**2 * np.asarray(B0, dtype=float) / (4 * kB * T)
