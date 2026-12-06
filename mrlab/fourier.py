"""DFT / FFT ve merkezli (fftshift‑doğru) 2B dönüşümler (M19, M20).

Tanım (ileri, kernel e^{−i2πkn/N}, k‑uzayı konvansiyonu e^{−i2πk·r} ile aynı):
    X[k] = Σ_n x[n] e^{−i2π k n / N}
Ters:
    x[n] = (1/N) Σ_k X[k] e^{+i2π k n / N}

Merkezli sürümler: uzay ve frekans eksenlerinin sıfırı dizi merkezinde (indeks N//2):
    fft2c(x)  = fftshift( fft2( ifftshift(x) ) )
    ifft2c(k) = fftshift( ifft2( ifftshift(k) ) )
(ifftshift önce: merkez pikseli 0 indeksine taşır; fftshift sonra: DC'yi merkeze getirir.
Tek N için sıralama önemlidir; çift N'de ikisi aynıdır.)
"""
import numpy as np


def dft(x):
    """Tanım gereği DFT, O(N²): X[k] = Σ_n x[n] e^{−i2πkn/N}.  (FFT ile kıyas için.)"""
    x = np.asarray(x)
    N = len(x)
    n = np.arange(N)
    W = np.exp(-2j * np.pi * np.outer(n, n) / N)
    return W @ x


def idft(X):
    """Tanım gereği ters DFT, O(N²): x[n] = (1/N) Σ_k X[k] e^{+i2πkn/N}."""
    X = np.asarray(X)
    N = len(X)
    n = np.arange(N)
    W = np.exp(2j * np.pi * np.outer(n, n) / N)
    return (W @ X) / N


def fft1c(x, axis=-1):
    """Merkezli 1B FFT: fftshift(fft(ifftshift(x))). Frekans ekseni ``freq_axis``."""
    return np.fft.fftshift(np.fft.fft(np.fft.ifftshift(x, axes=axis), axis=axis), axes=axis)


def ifft1c(X, axis=-1):
    """Merkezli 1B ters FFT: fftshift(ifft(ifftshift(X)))."""
    return np.fft.fftshift(np.fft.ifft(np.fft.ifftshift(X, axes=axis), axis=axis), axes=axis)


def fft2c(x):
    """Merkezli 2B FFT (görüntü → k‑uzayı): k = fftshift(fft2(ifftshift(x))).

    Son iki eksen dönüştürülür (çok bobinli (C,N,N) dizilerle uyumlu).
    Piksel (i,j) koordinatı r = (j − N//2, i − N//2)·Δ; k indeksi (m,n) → ((n − N//2), (m − N//2))/(NΔ).
    Ölçek: fft2 normalizasyonsuz (Σ ρ = k[merkez]); ifft2c 1/N² uygular ⇒ ifft2c(fft2c(x)) = x."""
    ax = (-2, -1)
    return np.fft.fftshift(np.fft.fft2(np.fft.ifftshift(x, axes=ax), axes=ax), axes=ax)


def ifft2c(k):
    """Merkezli 2B ters FFT (k‑uzayı → görüntü): x = fftshift(ifft2(ifftshift(k)))."""
    ax = (-2, -1)
    return np.fft.fftshift(np.fft.ifft2(np.fft.ifftshift(k, axes=ax), axes=ax), axes=ax)


def freq_axis(N, fs):
    """Merkezli frekans ekseni [Hz]: f_k = (k − N//2)·fs/N, k = 0..N−1  (fft1c çıktısıyla hizalı).

    Uzamsal kullanımda fs → 1/Δx verirse eksen [1/m] (k‑uzayı) olur."""
    return (np.arange(N) - N // 2) * fs / N


def space_axis(N, dx=1.0):
    """Merkezli uzay ekseni [m]: x_i = (i − N//2)·Δx  (ifft2c çıktısıyla hizalı)."""
    return (np.arange(N) - N // 2) * dx


def zero_pad(k, factor=2):
    """k‑uzayını merkezli sıfırla doldurur (zero‑fill / sinc interpolasyonu).

    Çıktı boyutu N·factor; görüntü uzayında piksel sayısı artar ama **çözünürlük**
    (k_max) değişmez. Son iki eksen doldurulur; merkez (N//2) korunur."""
    k = np.asarray(k)
    N1, N2 = k.shape[-2:]
    M1, M2 = int(N1 * factor), int(N2 * factor)
    out = np.zeros(k.shape[:-2] + (M1, M2), dtype=complex)
    o1, o2 = M1 // 2 - N1 // 2, M2 // 2 - N2 // 2
    out[..., o1:o1 + N1, o2:o2 + N2] = k
    return out


def crop_center(x, N):
    """Merkezli kırpma: son iki eksende N×N pencere (zero_pad'in tersi)."""
    x = np.asarray(x)
    M1, M2 = x.shape[-2:]
    o1, o2 = M1 // 2 - N // 2, M2 // 2 - N // 2
    return x[..., o1:o1 + N, o2:o2 + N]
