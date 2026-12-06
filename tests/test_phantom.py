import numpy as np
from mrlab import phantom, constants


def test_labels():
    N = 64
    L = phantom.shepp_logan_labels(N)
    assert L.shape == (N, N) and set(np.unique(L)) <= {0, 1, 2, 3, 4, 5}
    assert L[0, 0] == 0 and L[N // 2, N // 2] == 2          # merkez: beyaz cevher
    assert L[N // 2, 0] == 0 and L[4, N // 2] == 1           # üst kenar: yağ halkası
    # y yukarı pozitif: BOS ventrikülü (cy=+0.35) üst yarıda
    rows = np.where(L == 4)[0]
    assert rows.min() < N // 2


def test_tissue_maps():
    m = phantom.tissue_maps(32)
    assert set(m) == {"T1", "T2", "rho", "labels"}
    c = m["labels"] == 2
    assert np.all(m["T1"][c] == constants.TISSUES["Beyaz cevher"]["T1"])
    assert m["rho"][0, 0] == 0 and np.isinf(m["T1"][0, 0])
    assert phantom.tissue_maps(32, background_inf=False)["T1"][0, 0] == 0
