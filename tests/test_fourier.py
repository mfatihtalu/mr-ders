import numpy as np
from mrlab import fourier


def test_dft_equals_fft():
    rng = np.random.default_rng(0)
    x = rng.standard_normal(64) + 1j * rng.standard_normal(64)
    assert np.allclose(fourier.dft(x), np.fft.fft(x))
    assert np.allclose(fourier.idft(fourier.dft(x)), x)


def test_fft2c_identity_and_delta():
    rng = np.random.default_rng(1)
    for N in (16, 17):  # çift ve tek N: shift sırası önemli
        x = rng.standard_normal((N, N))
        assert np.allclose(fourier.ifft2c(fourier.fft2c(x)), x)
        d = np.zeros((N, N))
        d[N // 2, N // 2] = 1.0
        assert np.allclose(fourier.fft2c(d), 1.0)          # merkez delta → sabit (faz 0)
        assert np.allclose(fourier.ifft2c(np.ones((N, N))), d)


def test_fft1c_and_freq_axis():
    fs, N = 1000.0, 128
    t = np.arange(N) / fs
    X = fourier.fft1c(np.exp(1j * 2 * np.pi * 250 * t))
    f = fourier.freq_axis(N, fs)
    assert f[N // 2] == 0 and np.isclose(f[np.argmax(np.abs(X))], 250.0)
    assert np.allclose(fourier.ifft1c(X), np.exp(1j * 2 * np.pi * 250 * t))


def test_zero_pad():
    k = np.ones((8, 8), complex)
    kp = fourier.zero_pad(k, 2)
    assert kp.shape == (16, 16) and kp[8, 8] == 1 and kp[0, 0] == 0
    assert np.allclose(fourier.crop_center(kp, 8), k)
