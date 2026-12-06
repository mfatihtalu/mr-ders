import numpy as np
from mrlab import relax


def test_curves():
    assert np.isclose(relax.t1_recovery(830, 830), 1 - np.exp(-1))
    assert np.isclose(relax.t2_decay(80, 80), np.exp(-1))
    assert np.isclose(relax.t2star(100, 100), 50)
    assert np.isclose(relax.ir_curve(0, 500), -1)


def test_null_ti():
    T1 = 1000.0
    ti = relax.null_ti(T1)
    assert np.isclose(ti, T1 * np.log(2))
    assert abs(relax.ir_curve(ti, T1)) < 1e-12


def test_fit_t1_noise_free():
    T1 = 830.0
    TI = np.linspace(50, 3000, 20)
    S = 0.8 * np.abs(1 - 2 * np.exp(-TI / T1))
    est, (lo, hi) = relax.fit_t1(TI, S)
    assert abs(est - T1) / T1 < 0.01
    assert lo <= est <= hi


def test_fit_t1_noisy_and_sr():
    rng = np.random.default_rng(0)
    T1 = 1330.0
    TI = np.linspace(50, 4000, 30)
    S = np.abs(1 - 2 * np.exp(-TI / T1)) + 0.02 * rng.standard_normal(TI.size)
    est, _ = relax.fit_t1(TI, np.abs(S))
    assert abs(est - T1) / T1 < 0.08
    Ssr = 1 - np.exp(-TI / T1)
    est_sr, _ = relax.fit_t1(TI, Ssr, model="sr")
    assert abs(est_sr - T1) / T1 < 0.01
