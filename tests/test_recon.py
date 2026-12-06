import numpy as np
from mrlab import recon, phantom


def _setup():
    rng = np.random.default_rng(0)
    raw, truth = recon.synthetic_raw(64, 4, 0.02, rng)
    mask = phantom.object_mask(64)
    bg = ~mask
    bg[16:48, 16:48] = False
    return raw, truth, mask, bg


def test_pipeline_shape():
    raw, truth, _, _ = _setup()
    out = recon.pipeline(raw)
    assert raw.shape == (4, 64, 64) and out.shape == (64, 64) and np.isreal(out).all()
    assert np.isclose(out.max(), 1.0)
    mag, extra = recon.pipeline(raw, return_all=True)
    assert extra["coil_images"].shape == (4, 64, 64)


def test_sos_improves_snr_over_single_coil():
    raw, truth, mask, bg = _setup()
    single = recon.pipeline(raw, dict(dc=True, phase=False, prewhiten=False, combine="coil0", intensity=False))
    sos = recon.pipeline(raw, dict(dc=True, phase=False, prewhiten=False, combine="sos", intensity=False))
    snr = lambda im: im[mask].mean() / im[bg].std()  # noqa: E731
    assert snr(sos) > 1.5 * snr(single)


def test_dc_step_removes_center_spike():
    raw, truth, _, _ = _setup()
    base = dict(phase=False, prewhiten=False, combine="coil0", intensity=False)
    with_dc = recon.pipeline(raw, dict(base, dc=True))
    no_dc = recon.pipeline(raw, dict(base, dc=False))
    ref = np.abs(truth["coil_images"][0])
    c = 32
    assert abs(with_dc[c, c] - ref[c, c]) < 0.3 * abs(no_dc[c, c] - ref[c, c])
    assert np.max(np.abs(recon.estimate_dc(raw) - truth["dc"])) < 0.5 * np.abs(truth["dc"]).max()


def test_prewhiten_whitens_noise():
    raw, truth, _, _ = _setup()
    psi = recon.estimate_noise_cov(raw - recon.estimate_dc(raw)[:, None, None])
    assert np.corrcoef(psi.real.ravel(), truth["psi"].ravel())[0, 1] > 0.9
    w = recon.prewhiten(raw - recon.estimate_dc(raw)[:, None, None], psi)
    assert np.allclose(recon.estimate_noise_cov(w), np.eye(4), atol=0.15)


def test_phase_alignment_helps_coherent_sum():
    raw, truth, mask, _ = _setup()
    im = truth["image"]
    err = lambda x: np.linalg.norm((x / x[mask].mean() * im[mask].mean() - im)[mask])  # noqa: E731
    aligned = recon.pipeline(raw, dict(dc=True, phase=True, prewhiten=False, combine="sum", intensity=False))
    unaligned = recon.pipeline(raw, dict(dc=True, phase=False, prewhiten=False, combine="sum", intensity=False))
    assert err(aligned) < 0.5 * err(unaligned)
