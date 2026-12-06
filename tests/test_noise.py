import numpy as np
from mrlab import noise


def test_complex_gaussian_std():
    n = noise.complex_gaussian(50000, 0.3, np.random.default_rng(0))
    assert abs(np.std(n.real) - 0.3) < 0.01 and abs(np.std(n.imag) - 0.3) < 0.01


def test_rician_pdf_normalized():
    x = np.linspace(0, 12, 4001)
    for nu in (0.0, 1.0, 4.0):
        assert abs(np.trapezoid(noise.rician_pdf(x, nu, 0.5), x) - 1) < 1e-4
    # ν = 0 → Rayleigh ortalaması σ√(π/2)
    assert abs(np.trapezoid(x * noise.rician_pdf(x, 0.0, 0.5), x) - noise.rayleigh_mean(0.5)) < 1e-3


def test_averaging_reduces_noise():
    rng = np.random.default_rng(1)
    s = np.ones(4000)
    for nex in (1, 4, 16):
        sd = np.std(noise.average(s, 0.5, nex, rng))
        assert abs(sd - 0.5 / np.sqrt(nex)) < 0.02
    assert np.allclose(noise.snr_vs_nex([1, 4, 9], 2.0), [2, 4, 6])
