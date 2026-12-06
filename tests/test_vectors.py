import numpy as np
from mrlab import vectors, bloch, constants


def test_cross_right_hand():
    assert np.allclose(vectors.cross([1, 0, 0], [0, 1, 0]), [0, 0, 1])
    assert vectors.dot([1, 2, 3], [4, 5, 6]) == 32
    assert vectors.norm([3, 4, 0]) == 5


def test_rotations_right_handed():
    assert np.allclose(vectors.rot_z(np.pi / 2) @ [1, 0, 0], [0, 1, 0])
    assert np.allclose(vectors.rot_x(np.pi / 2) @ [0, 1, 0], [0, 0, 1])
    assert np.allclose(vectors.rot_y(np.pi / 2) @ [0, 0, 1], [1, 0, 0])
    assert np.allclose(vectors.rot_axis([0, 0, 1], 0.3), vectors.rot_z(0.3))


def test_precess_step_direction_and_vs_rk4():
    """Presesyon saat yönü: x̂ → −ŷ'ye doğru (ω = −γB0 ẑ); RK4 tek adımla uyumlu."""
    B = [0, 0, 1e-6]
    dt = 1e-5
    M1 = vectors.precess_step([1, 0, 0], B, dt)
    assert M1[1] < 0
    assert np.isclose(np.arctan2(M1[1], M1[0]), -constants.gamma * 1e-6 * dt)
    _, M = bloch.simulate([1, 0, 0], B, np.inf, np.inf, 1.0, dt, dt)
    assert np.allclose(M[-1], M1, atol=1e-9)
