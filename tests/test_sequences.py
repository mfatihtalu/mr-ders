import numpy as np
from mrlab import sequences, phantom


def test_ernst_vs_iterative():
    TR, T1 = 10.0, 830.0
    alphas = np.linspace(0.01, 1.2, 1500)
    S = np.array([sequences.steady_state_mz(TR, T1, a, 400)[-1] * np.sin(a) for a in alphas])
    a_num = alphas[np.argmax(S)]
    assert abs(a_num - sequences.ernst_angle(TR, T1)) < 0.01
    assert np.isclose(sequences.ernst_angle(TR, T1, deg=True), np.rad2deg(np.arccos(np.exp(-TR / T1))))


def test_steady_state_converges_to_analytic():
    TR, T1, a = 20.0, 1000.0, np.deg2rad(15)
    mz = sequences.steady_state_mz(TR, T1, a, 600)
    assert np.isclose(mz[-1], sequences.steady_state_analytic(TR, T1, a), atol=1e-6)
    assert mz[0] == 1.0 and mz[-1] < mz[0]
    assert np.isclose(sequences.gre_signal(1.0, T1, 50.0, TR, 0.0, a), mz[-1] * np.sin(a))


def test_signal_equations():
    assert np.isclose(sequences.spin_echo_signal(1.0, 830, 80, 500, 15), (1 - np.exp(-500 / 830)) * np.exp(-15 / 80))
    assert sequences.spin_echo_signal(1.0, 830, 80, 1e9, 0) == 1.0
    T1 = 380.0
    assert sequences.ir_signal(1.0, T1, 1e9, T1 * np.log(2)) < 1e-9     # yağ bastırma (STIR)
    assert sequences.ir_signal(1.0, T1, 1e9, 0.0, magnitude=False) == -1.0
    assert np.isclose(sequences.contrast(0.7, 0.4), 0.3) and np.isclose(sequences.cnr(0.7, 0.4, 0.1), 3.0)


def test_t1w_image_from_phantom():
    maps = phantom.tissue_maps(32)
    img = sequences.t1w_image(maps, 500, 15)
    assert img.shape == (32, 32) and np.isfinite(img).all() and img[0, 0] == 0.0
    yag, bos = img[maps["labels"] == 1].mean(), img[maps["labels"] == 4].mean()
    assert yag > bos  # T1w: yağ parlak, BOS koyu
