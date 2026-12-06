"""mrlab — MR fiziği laboratuvar paketi (Jupyter'da kullanılan; numpy + scipy).

Öğrenme zinciri sırasıyla alt modüller:
    constants → vectors → bloch → relax → signal → sampling → gradients
    → fourier → kspace → radon → sequences → phantom → noise → recon

Konvansiyonlar (ARCHITECTURE.md §7): dM/dt = γ M×B; presesyon ω = −γB0 ẑ;
k‑uzayı kernel e^{−i2πk·r}; fft2c = fftshift(fft2(ifftshift(x))); γ = 2.6752218744e8 rad/s/T.
"""
from . import (constants, vectors, bloch, relax, signal, sampling, gradients,
               fourier, kspace, radon, sequences, phantom, noise, recon)
from .constants import gamma, gammabar, hbar, kB, mu_p, TISSUES, larmor

__version__ = "0.1.0"
__all__ = ["constants", "vectors", "bloch", "relax", "signal", "sampling", "gradients",
           "fourier", "kspace", "radon", "sequences", "phantom", "noise", "recon",
           "gamma", "gammabar", "hbar", "kB", "mu_p", "TISSUES", "larmor", "__version__"]
