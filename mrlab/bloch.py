"""Bloch denklemleri ve sayısal çözücü (M08–M10).

Bloch denklemi (lab veya dönen çerçeve, B = [Bx, By, Bz] [T]):

    dM/dt = γ M×B − (Mx x̂ + My ŷ)/T2 − (Mz − M0)/T1 ẑ

İşaret konvansiyonu (ARCHITECTURE.md §7): dM/dt = γ M×B ⇒ B = B0 ẑ için
M, ẑ etrafında Ω = −γB0 ẑ ile döner (saat yönü, +z'den bakınca).
Dönen çerçevede B1 = B1 x̂′ ise (0,0,1) → (0, sin α, cos α): +y′'ye doğru döner.

Birimler: zaman [s], alan [T], T1/T2 [s] (∞ için ``np.inf``), M keyfi (M0 ile aynı).
"""
import numpy as np
from .constants import gamma
from .vectors import rot_axis


def bloch_rhs(M, B, T1, T2, M0=1.0):
    """Bloch sağ tarafı f(M) = dM/dt.

    dMx/dt = γ (M×B)_x − Mx/T2
    dMy/dt = γ (M×B)_y − My/T2
    dMz/dt = γ (M×B)_z − (Mz − M0)/T1

    M, B : (3,)  [keyfi], [T];  T1, T2 : [s];  M0 : denge manyetizasyonu.
    """
    M = np.asarray(M, float)
    c = np.cross(M, np.asarray(B, float))
    return np.array([gamma * c[0] - M[0] / T2,
                     gamma * c[1] - M[1] / T2,
                     gamma * c[2] - (M[2] - M0) / T1])


def _rk4_step(f, t, y, h):
    """Klasik 4. mertebe Runge–Kutta tek adımı (yerel hata O(h⁵))."""
    k1 = f(t, y)
    k2 = f(t + h / 2, y + h / 2 * k1)
    k3 = f(t + h / 2, y + h / 2 * k2)
    k4 = f(t + h, y + h * k3)
    return y + h / 6 * (k1 + 2 * k2 + 2 * k3 + k4)


def _euler_step(f, t, y, h):
    """İleri Euler tek adımı (yerel hata O(h²))."""
    return y + h * f(t, y)


def simulate(M_init, B_func, T1, T2, M0, t_end, dt, method="rk4"):
    """Bloch denklemini sayısal çözer.

    Parametreler
    ------------
    M_init : (3,) başlangıç manyetizasyonu
    B_func : callable t → [Bx, By, Bz] [T]  (ya da sabit (3,) dizi)
    T1, T2 : [s]  (np.inf → relaxation yok)
    M0     : denge manyetizasyonu
    t_end  : toplam süre [s]
    dt     : adım [s]
    method : 'rk4' | 'euler'

    Döndürür
    --------
    t : (N+1,) zaman [s],  M : (N+1, 3) manyetizasyon

    Doğrulama (tests/test_bloch.py): B = B0 ẑ için
        Mz(t) = M0 + (Mz(0) − M0) e^{−t/T1},  |Mxy(t)| = |Mxy(0)| e^{−t/T2},
        faz(t) = faz(0) − γ B0 t.
    """
    if not callable(B_func):
        Bc = np.asarray(B_func, float)
        B_func = lambda t: Bc  # noqa: E731
    step = {"rk4": _rk4_step, "euler": _euler_step}[method]
    n = int(np.ceil(t_end / dt - 1e-12))
    t = np.linspace(0.0, n * dt, n + 1)
    M = np.zeros((n + 1, 3))
    M[0] = np.asarray(M_init, float)
    f = lambda tt, y: bloch_rhs(y, B_func(tt), T1, T2, M0)  # noqa: E731
    for i in range(n):
        M[i + 1] = step(f, t[i], M[i], dt)
    return t, M


def rotating_frame_B(B1, phase=0.0, domega=0.0):
    """Dönen çerçevedeki etkin alan B_eff [T].

    B_eff = B1 (cos φ x̂′ + sin φ ŷ′) − (Δω/γ) ẑ,   Δω = ω_RF − ω0 [rad/s]

    Çerçeve RF frekansı ω_RF ile (presesyon yönünde) döner; rezonansta (Δω=0)
    yalnız B1 kalır ve M, B1 etrafında γB1 hızıyla döner. mrsim.js ``rf``
    bileşeniyle aynı işaret: Bz_eff = −Δω/γ.

    B1 : [T], phase : [rad], domega : [rad/s].
    """
    return np.array([B1 * np.cos(phase), B1 * np.sin(phase), -domega / gamma])


def flip_angle(B1, tau):
    """Flip (devirme) açısı α = γ B1 τ [rad]  (dikdörtgen darbe, rezonansta).

    B1 : [T], tau : [s]. Örnek: B1 = 5.87 µT, τ = 1 ms → α = π/2.
    """
    return gamma * B1 * tau


def b1_for_flip(alpha, tau):
    """α açısı için gereken B1 = α / (γ τ) [T]."""
    return alpha / (gamma * tau)


def hard_pulse(M, alpha, phase=0.0):
    """Anlık (hard) RF darbesi: M'yi dönen çerçevede B1 ekseni etrafında α kadar döndürür.

    B1 ekseni n̂ = (cos φ, sin φ, 0). dM/dt = γ M×B nedeniyle dönüş açısal hızı
    Ω = −γB1 n̂'dır; yani sağ‑el anlamında **−α** açısı: M' = R_n̂(−α) M.
    Sonuç: φ = 0, α = 90° için (0,0,1) → (0, 1, 0); α = 180° → (0,0,−1).

    M : (3,) veya (N,3);  alpha, phase : [rad].
    """
    R = rot_axis([np.cos(phase), np.sin(phase), 0.0], -alpha)
    M = np.asarray(M, float)
    return M @ R.T if M.ndim == 2 else R @ M


def free_precession(M, T1, T2, M0, t, domega=0.0):
    """Kapalı form serbest presesyon + relaxation (dönen çerçeve, Δω = ω_RF − ω0).

    Mxy(t) = Mxy(0) e^{−t/T2} e^{+iΔω t},  Mz(t) = M0 + (Mz(0) − M0) e^{−t/T1}

    (Bz_eff = −Δω/γ ⇒ presesyon Ω = +Δω ẑ.)  t, T1, T2 : [s]; domega : [rad/s].
    """
    M = np.asarray(M, float)
    mxy = (M[0] + 1j * M[1]) * np.exp(-t / T2) * np.exp(1j * domega * t)
    mz = M0 + (M[2] - M0) * np.exp(-t / T1)
    return np.array([mxy.real, mxy.imag, mz])
