import numpy as np
from mrlab import constants


def test_larmor_3T():
    """f0 = γ̄ B0 → 3 T'de ≈ 127.73 MHz; ω0 = 2π f0."""
    w0, f0 = constants.larmor(3.0)
    assert abs(f0 - 127.73e6) < 0.01e6
    assert np.isclose(w0, 2 * np.pi * f0, rtol=1e-6)


def test_gamma_gammabar_consistent():
    assert np.isclose(constants.gamma / (2 * np.pi), constants.gammabar, rtol=1e-6)


def test_tissues_table():
    assert set(constants.TISSUES) == {"Beyaz cevher", "Gri cevher", "BOS", "Yağ", "Kas"}
    assert constants.TISSUES["Beyaz cevher"] == {"T1": 830.0, "T2": 80.0, "rho": 0.70}


def test_boltzmann_small_excess():
    """3 T, 310 K: ΔE/kT ≈ 2e-5 → nüfus oranı 1'e çok yakın."""
    r = constants.boltzmann_ratio(3.0, 310.0)
    assert 0.99997 < r < 1.0
