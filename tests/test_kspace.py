import numpy as np
from mrlab import kspace, fourier


def test_signal_from_object_matches_fft2c():
    N = 16
    rng = np.random.default_rng(0)
    rho = rng.random((N, N))
    x, y, kx, ky = kspace.grid(N, FOV=N)
    KX, KY = np.meshgrid(kx, ky)
    S = kspace.signal_from_object(rho, KX, KY, FOV=N)
    assert np.allclose(S, fourier.fft2c(rho), atol=1e-9)
    # FOV ölçeklemesi ve tek nokta
    assert np.isclose(kspace.signal_from_object(rho, 0.0, 0.0), rho.sum())


def test_masks():
    N = 32
    assert kspace.center(N, 4).sum() > 0 and not (kspace.center(N, 4) & kspace.periphery(N, 4)).any()
    assert kspace.every_other_line(N).sum() == N * N / 2
    assert kspace.truncate(N, 8).sum() == 8 * N
    m = kspace.random(N, 0.5, np.random.default_rng(0), fully_sampled_center=4)
    assert m[N // 2 - 2:N // 2 + 2].all()


def test_recon_and_aliasing():
    N = 32
    rng = np.random.default_rng(2)
    rho = np.zeros((N, N))
    rho[8:12, 10:20] = 1.0
    k = fourier.fft2c(rho)
    assert np.allclose(kspace.recon(k), rho, atol=1e-10)
    img = kspace.recon(kspace.apply_mask(k, kspace.every_other_line(N)))
    # her iki satırdan biri → FOV/2 katlanma: görüntü N/2 kaydırılmış kopyasıyla aynı
    assert np.allclose(img, np.roll(img, N // 2, axis=0), atol=1e-10)
    lowres = kspace.recon(kspace.apply_mask(k, kspace.truncate(N, 8)))
    assert lowres.shape == (N, N) and np.corrcoef(lowres.ravel(), rho.ravel())[0, 1] > 0.6
