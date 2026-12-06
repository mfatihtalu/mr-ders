import numpy as np
from mrlab import gradients, constants


def test_phase_accum_constant_gradient():
    """φ = γ G x t (sabit G)."""
    t = np.linspace(0, 1e-3, 101)
    G = np.full_like(t, 10e-3)
    phi = gradients.phase_accum(G, t, 0.01)
    assert np.isclose(phi[-1], constants.gamma * 10e-3 * 0.01 * 1e-3)
    G3 = np.stack([G, 0 * G, 0 * G], 1)
    assert np.isclose(gradients.phase_accum(G3, t, [0.01, 0.5, 0.5])[-1], phi[-1])


def test_k_of_t():
    t = np.linspace(0, 2e-3, 201)
    G = np.full_like(t, 5e-3)
    k = gradients.k_of_t(G, t)
    assert np.isclose(k[-1], constants.gammabar * 5e-3 * 2e-3)
    kx, ky = gradients.trajectory_from_gradients(G, -G, t)
    assert np.allclose(kx, -ky)


def test_cartesian_gradients_reproduce_grid():
    N, FOV, T = 16, 0.2, 4e-3
    g = gradients.cartesian_gradients(N, FOV, T)
    kx = gradients.k_of_t(g["Gx"], g["t"], method="rect")
    i0 = N // 2
    assert np.allclose(kx[i0:i0 + N], g["kx"])
    assert np.isclose(g["kx"][0], -N / 2 / FOV) and np.isclose(g["dk"], 1 / FOV)
    for n in (0, 3, N - 1):
        ky = gradients.k_of_t(g["Gy"][n], g["t"], method="rect")
        assert np.isclose(ky[i0], g["ky"][n])
    assert np.isclose(g["dwell"], T / N)
