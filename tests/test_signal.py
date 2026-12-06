import numpy as np
from mrlab import signal, sampling


def test_fid_envelope_and_phase():
    t = np.linspace(0, 0.1, 1001)
    s = signal.fid(t, 0.05, df=10.0, phi0=0.3)
    assert np.isclose(s[0], np.exp(1j * 0.3))
    assert np.allclose(np.abs(s), np.exp(-t / 0.05))
    I, Q = signal.iq(s)
    assert np.allclose(I + 1j * Q, s)


def test_demodulate_recovers_baseband():
    """Lab sinyali (f0 + Δf) → demodülasyon (f0) + LPF ≈ fid(Δf)."""
    fs, f0, df, T2s = 20e3, 5e3, 50.0, 0.05
    t = np.arange(4000) / fs
    lab = signal.lab_signal(t, f0, T2s, df)
    base = signal.lowpass(signal.demodulate(lab, f0, t), fs, 1e3)
    ref = signal.fid(t, T2s, df)
    assert np.max(np.abs(base - ref)[100:-100]) < 0.05


def test_noise_and_snr():
    rng = np.random.default_rng(0)
    s = np.ones(20000, complex)
    n = signal.add_noise(np.zeros(20000, complex), 0.1, rng)
    assert abs(np.std(n.real) - 0.1) < 0.005
    assert abs(signal.snr(s, n) - 10) < 0.5


def test_spectrum_peak():
    fs = 1000.0
    t = np.arange(256) / fs
    f, S = signal.spectrum(np.exp(1j * 2 * np.pi * 125 * t), fs)
    assert np.isclose(f[np.argmax(np.abs(S))], 125.0)
