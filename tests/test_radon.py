import numpy as np
from mrlab import radon, phantom


def test_radon_point_geometry():
    """Nokta (x=0, y=−22) → θ=0'da s=x → merkez; θ=90°'de s=y → indeks 10."""
    N = 64
    im = np.zeros((N, N))
    im[10, 32] = 1.0
    assert np.argmax(radon.radon(im, [0])[0]) == 32
    assert np.argmax(radon.radon(im, [90])[0]) == 10
    # izdüşüm toplamı kütleyi korur (düzgün nesne; tek piksel için interpolasyon sapar)
    rho = phantom.tissue_maps(N)["rho"]
    assert np.isclose(radon.radon(rho, [37])[0].sum(), rho.sum(), rtol=0.01)


def test_fbp_reconstructs_phantom():
    N = 64
    img = phantom.tissue_maps(N)["rho"]
    angles = np.linspace(0, 180, 90, endpoint=False)
    sino = radon.radon(img, angles)
    assert sino.shape == (90, N)
    rec = radon.fbp(sino, angles)
    assert np.corrcoef(img.ravel(), rec.ravel())[0, 1] > 0.9
    # filtresiz geri izdüşüm daha bulanık (korelasyon daha düşük)
    bp = radon.backproject(sino, angles)
    assert np.corrcoef(img.ravel(), bp.ravel())[0, 1] < np.corrcoef(img.ravel(), rec.ravel())[0, 1]


def test_fourier_slice_theorem():
    img = phantom.tissue_maps(64)["rho"]
    for ang in (0, 30, 45, 90, 120, 170):
        P, L = radon.fourier_slice(img, ang)
        assert np.linalg.norm(P - L) / np.linalg.norm(P) < 0.15
