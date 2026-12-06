"""3B vektör işlemleri ve döndürme matrisleri (M00, M04, M06).

Tüm vektörler uzunluğu 3 olan numpy dizileridir; matrisler 3×3.
Döndürme matrisleri **sağ el** kuralına göre pozitif açı tanımlıdır:
rot_z(θ) x̂ = (cos θ, sin θ, 0).

Fiziksel presesyon (dM/dt = γ M×B) ise Ω = −γB açısal hız vektörüyle döner;
bu yüzden ``precess_step`` B̂ etrafında **−γ|B|dt** açısıyla döndürür.
"""
import numpy as np
from .constants import gamma


def cross(a, b):
    """Çapraz çarpım a × b (sağ el kuralı). Birim: [a]·[b]."""
    return np.cross(np.asarray(a, float), np.asarray(b, float))


def dot(a, b):
    """Nokta çarpım a · b = |a||b|cos θ."""
    return float(np.dot(np.asarray(a, float), np.asarray(b, float)))


def norm(a):
    """Öklid normu |a| = sqrt(a·a)."""
    return float(np.linalg.norm(np.asarray(a, float)))


def angle_between(a, b):
    """İki vektör arasındaki açı θ = arccos(a·b / |a||b|) [rad]."""
    na, nb = norm(a), norm(b)
    if na == 0 or nb == 0:
        return 0.0
    return float(np.arccos(np.clip(dot(a, b) / (na * nb), -1.0, 1.0)))


def rot_x(angle):
    """x ekseni etrafında sağ‑el döndürme matrisi (3×3), angle [rad].

    R_x(θ) = [[1, 0, 0], [0, cosθ, −sinθ], [0, sinθ, cosθ]]  → ẑ ↦ (0, −sinθ, cosθ).
    """
    c, s = np.cos(angle), np.sin(angle)
    return np.array([[1.0, 0.0, 0.0], [0.0, c, -s], [0.0, s, c]])


def rot_y(angle):
    """y ekseni etrafında sağ‑el döndürme matrisi (3×3), angle [rad].

    R_y(θ) = [[cosθ, 0, sinθ], [0, 1, 0], [−sinθ, 0, cosθ]]  → ẑ ↦ (sinθ, 0, cosθ).
    """
    c, s = np.cos(angle), np.sin(angle)
    return np.array([[c, 0.0, s], [0.0, 1.0, 0.0], [-s, 0.0, c]])


def rot_z(angle):
    """z ekseni etrafında sağ‑el döndürme matrisi (3×3), angle [rad].

    R_z(θ) = [[cosθ, −sinθ, 0], [sinθ, cosθ, 0], [0, 0, 1]]  → x̂ ↦ (cosθ, sinθ, 0).
    """
    c, s = np.cos(angle), np.sin(angle)
    return np.array([[c, -s, 0.0], [s, c, 0.0], [0.0, 0.0, 1.0]])


def rot_axis(axis, angle):
    """Keyfi birim eksen etrafında sağ‑el döndürme (Rodrigues), angle [rad].

    R = I cosθ + (1−cosθ) n nᵀ + [n]_× sinθ
    """
    n = np.asarray(axis, float)
    ln = np.linalg.norm(n)
    if ln == 0:
        return np.eye(3)
    n = n / ln
    K = np.array([[0, -n[2], n[1]], [n[2], 0, -n[0]], [-n[1], n[0], 0]])
    c, s = np.cos(angle), np.sin(angle)
    return np.eye(3) * c + (1 - c) * np.outer(n, n) + K * s


def precess_step(M, B, dt):
    """Tek adım saf presesyon (relaxation yok): M(t+dt) = R_B̂(−γ|B|dt) M(t).

    dM/dt = γ M×B denkleminin **tam** çözümü: M, B̂ ekseni etrafında
    Ω = −γB açısal hızıyla döner (saat yönü, +B'den bakınca).

    Parametreler
    ------------
    M : (3,) manyetizasyon (keyfi birim)
    B : (3,) alan [T]
    dt : zaman adımı [s]
    """
    B = np.asarray(B, float)
    nb = np.linalg.norm(B)
    if nb == 0:
        return np.asarray(M, float).copy()
    return rot_axis(B / nb, -gamma * nb * dt) @ np.asarray(M, float)
