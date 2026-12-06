import numpy as np
from mrlab import sampling


def test_alias_freq():
    fs = 1000.0
    assert np.isclose(sampling.alias_freq(900, fs), -100)
    assert np.isclose(sampling.alias_freq(1250, fs), 250)
    assert np.isclose(sampling.alias_freq(-600, fs), 400)
    assert np.isclose(sampling.alias_freq(100, fs), 100)


def test_basic_relations():
    fs, N = 50e3, 256
    assert sampling.nyquist(fs) == 25e3
    assert sampling.dwell(fs) == 1 / fs
    assert np.isclose(sampling.readout_duration(N, fs), N / fs)
    assert sampling.bandwidth(fs) == fs
    t, s = sampling.adc(lambda t: np.cos(2 * np.pi * 1e3 * t), fs, N)
    assert t.shape == (N,) and s.shape == (N,) and np.isclose(t[1], 1 / fs)


def test_sinc_interp_recovers_bandlimited():
    fs = 100.0
    ts = np.arange(200) / fs
    f = lambda t: np.sin(2 * np.pi * 7.0 * t)  # noqa: E731
    tf = np.linspace(0.5, 1.5, 50)
    assert np.max(np.abs(sampling.sinc_interp(ts, f(ts), tf) - f(tf))) < 0.02
