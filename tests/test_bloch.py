import numpy as np
import pytest
from mrlab import bloch, constants

gamma = constants.gamma


def test_rk4_vs_closed_form():
    """B = B0 ẑ: Mz = M0(1−e^{−t/T1}), |Mxy| = e^{−t/T2}, faz = −γB0 t."""
    B0, T1, T2 = 1e-6, 0.5, 0.1
    t, M = bloch.simulate([1, 0, 0], [0, 0, B0], T1, T2, 1.0, t_end=0.02, dt=1e-5)
    phase = np.unwrap(np.angle(M[:, 0] + 1j * M[:, 1]))
    assert np.max(np.abs(phase - (-gamma * B0 * t))) < 1e-6
    assert np.max(np.abs(np.hypot(M[:, 0], M[:, 1]) - np.exp(-t / T2))) < 1e-8
    assert np.max(np.abs(M[:, 2] - (1 - np.exp(-t / T1)))) < 1e-8


def test_euler_less_accurate_than_rk4():
    B0, T1, T2 = 1e-6, 0.5, 0.1
    args = ([1, 0, 0], [0, 0, B0], T1, T2, 1.0, 0.01, 2e-5)
    t, Mr = bloch.simulate(*args, method="rk4")
    _, Me = bloch.simulate(*args, method="euler")
    ref = np.exp(-t / T2)
    assert np.max(np.abs(np.hypot(Me[:, 0], Me[:, 1]) - ref)) > 10 * np.max(np.abs(np.hypot(Mr[:, 0], Mr[:, 1]) - ref))


def test_hard_pulse_convention():
    """x' etrafında 90°: (0,0,1) → (0,1,0); 180° → (0,0,−1); y' etrafında 90°: → (−1,0,0)."""
    assert np.allclose(bloch.hard_pulse([0, 0, 1], np.pi / 2), [0, 1, 0], atol=1e-12)
    assert np.allclose(bloch.hard_pulse([0, 0, 1], np.pi), [0, 0, -1], atol=1e-12)
    assert np.allclose(bloch.hard_pulse([0, 0, 1], np.pi / 2, np.pi / 2), [-1, 0, 0], atol=1e-12)
    M = bloch.hard_pulse(np.array([[0, 0, 1.0], [0, 0, 1.0]]), np.pi / 2)
    assert M.shape == (2, 3) and np.allclose(M[0], [0, 1, 0])


def test_flip_angle():
    tau = 1e-3
    B1 = (np.pi / 2) / (gamma * tau)
    assert np.isclose(bloch.flip_angle(B1, tau), np.pi / 2)
    assert np.isclose(bloch.b1_for_flip(np.pi / 2, tau), B1)


def test_pulse_simulation_matches_hard_pulse():
    """Dönen çerçevede B1 x̂′ ile τ süre → Bloch çözümü hard_pulse(α = γB1τ) ile aynı."""
    tau = 1e-4
    alpha = np.deg2rad(60)
    B1 = bloch.b1_for_flip(alpha, tau)
    B = bloch.rotating_frame_B(B1, 0.0, 0.0)
    _, M = bloch.simulate([0, 0, 1], B, np.inf, np.inf, 1.0, tau, tau / 200)
    assert np.allclose(M[-1], bloch.hard_pulse([0, 0, 1], alpha), atol=1e-6)
    assert np.allclose(M[-1], [0, np.sin(alpha), np.cos(alpha)], atol=1e-6)


def test_rotating_frame_offresonance_sign():
    """Bz_eff = −Δω/γ ⇒ dönen çerçevede presesyon +Δω (free_precession ile uyumlu)."""
    dw = 2 * np.pi * 100.0
    B = bloch.rotating_frame_B(0.0, 0.0, dw)
    assert np.isclose(B[2], -dw / gamma)
    t, M = bloch.simulate([1, 0, 0], B, np.inf, np.inf, 1.0, 1e-3, 1e-6)
    ana = bloch.free_precession([1, 0, 0], np.inf, np.inf, 1.0, t[-1], dw)
    assert np.allclose(M[-1], ana, atol=1e-6)
