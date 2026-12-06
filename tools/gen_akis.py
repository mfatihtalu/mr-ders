"""TümSüreç sayfasının (site/akis.qmd) sayılarını, görüntülerini ve şekillerini üretir.

Tek bir T1-ağırlıklı 2B spin echo kesiti, dersin dijital hastasıyla (mrlab.phantom) baştan sona hesaplanır:
kararlı durumdaki dik pay → echo → k-uzayı (512² nesnenin merkezdeki 256²'si, gürültülü) → ifft2c → büyüklük.
Şekiller iki yeri ayrı tutar: vücuttaki fiziksel durum (oklar, şemalar; cihaz bunu görmez) ve bilgisayarın
elindeki ölçüm (k-uzayı tablosu, görüntü). Gri görüntü yalnız bilgisayardaki veri için kullanılır.

Çıktılar:
  site/assets/img/akis/*.png        k-uzayının tur tur dolması ve sonuç görüntüsü (256 × 256)
  site/akis.qmd içindeki <!-- gen:AD --> … <!-- /gen:AD --> bölgeleri: protokol tablosu ve satır içi SVG şekiller

Kullanım:  python tools/gen_akis.py      (sonra: quarto render site)
"""
import math, pathlib, sys

import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from mrlab import constants, fourier, noise, phantom  # noqa: E402

QMD = ROOT / "site" / "akis.qmd"
IMG = ROOT / "site" / "assets" / "img" / "akis"

# ---------------------------------------------------------------- protokol
B0, TEMP = 3.0, 310.0              # T, K
TR, TE = 500.0, 15.0               # ms
FOV, N, NOBJ = 0.240, 256, 512     # m, matris, "sürekli" nesnenin ızgarası
DZ = 0.005                         # kesit kalınlığı [m]
BW = 32e3                          # okuma bant genişliği [Hz] (±16 kHz)
TAU_RF, TBW = 4e-3, 4.0            # seçici darbe süresi [s], zaman–bant çarpımı
T_PE = 1e-3                        # faz kodlama darbesi süresi [s]
SIGMA_IMG = 0.006                  # görüntüdeki gürültü (her bileşen), ρ biriminde
GB = constants.gammabar

f0 = GB * B0
dk = 1 / FOV
kmax = N / 2 * dk
dt = 1 / BW
t_read = N * dt
bw_rf = TBW / TAU_RF
Gz = bw_rf / (GB * DZ)
Gx = BW / (GB * FOV)
dGy = dk / (GB * T_PE)
voxel = (FOV / N) ** 2 * DZ
n_water = 6.7e28
P = constants.gamma * constants.hbar * B0 / (2 * constants.kB * TEMP)
M0 = constants.equilibrium_magnetization(B0, TEMP, n_water)
scan = N * TR / 1000

NUM = dict(f0=f0, dk=dk, kmax=kmax, dt=dt, t_read=t_read, bw_rf=bw_rf, Gz=Gz, Gx=Gx, dGy=dGy, Gy_max=N / 2 * dGy,
           hz_mm_z=GB * Gz / 1000, hz_mm_x=GB * Gx / 1000, voxel_mm3=voxel * 1e9, protons=n_water * voxel,
           excess=n_water * voxel * P, P=P, M0=M0, scan=scan)


# ---------------------------------------------------------------- veri
def maps_at(n):
    m = phantom.tissue_maps(n, background_inf=True)
    with np.errstate(over="ignore"):
        e1 = np.exp(-TR / m["T1"])
        e1h = np.exp(-(TR - TE / 2) / m["T1"])
        e2 = np.exp(-TE / m["T2"])
    mxy_ss = m["rho"] * (1 - 2 * e1h + e1)          # 90° darbe sonrası, kararlı durum (spin echo, kesin)
    return m, mxy_ss, mxy_ss * e2


def coil_phase(n):
    c = (n - 1) / 2
    X = (np.arange(n)[None, :] - c) / c
    Y = -(np.arange(n)[:, None] - c) / c
    return np.exp(1j * (0.9 * X + 0.6 * Y ** 2))


maps512, mxy512, mte512 = maps_at(NOBJ)
obj512 = coil_phase(NOBJ) * mte512                       # bobinin gördüğü nesne, TE anında
K512 = fourier.fft2c(obj512)
S_clean = fourier.crop_center(K512, N) / (NOBJ / N) ** 2  # ölçülen 256 × 256 k-uzayı (sonlu k)
rng = np.random.default_rng(7)
KS = S_clean + noise.complex_gaussian((N, N), SIGMA_IMG * N, rng)   # bilgisayardaki tablo S
rho_hat = fourier.ifft2c(KS)
mag = np.abs(rho_hat)
logk = np.log1p(np.abs(KS) / (SIGMA_IMG * N * 3))       # k-uzayının gösterimi (şerit ve görüntüler aynı ölçek)
logk = logk / logk.max()

# merkez satırın sürekli sinyali s(t) ve örnekleri: projeksiyonun Fourier dönüşümü (fft2c ile aynı merkezleme)
dx_obj = FOV / NOBJ
x_obj = (np.arange(NOBJ) - NOBJ // 2) * dx_obj
proj = obj512.sum(axis=0) * dx_obj                       # ∫ dy (k_y = 0 satırı)


def s_of_k(kx):
    return np.exp(-2j * np.pi * np.outer(kx, x_obj)) @ proj


t_fine = np.linspace(TE - t_read * 1e3 / 2, TE + t_read * 1e3 / 2, 2001)          # ms
kx_fine = GB * Gx * (t_fine - TE) * 1e-3
s_fine = s_of_k(kx_fine)
n_idx = np.arange(N)
t_n = TE + (n_idx - N // 2) * dt * 1e3
s_n = s_of_k((n_idx - N // 2) * dk)
scale = np.abs(s_n).max()
s_fine, s_n = s_fine / scale, s_n / scale
row0 = KS[N // 2] / np.abs(KS[N // 2]).max()            # tablodaki j = 0 satırı (gürültülü), göreli

# kesitin kaba 9 × 9 görünümü: her hücrede bir ok, boyu |M_xy| (kararlı durum), şekil 2 ve 3 için.
# Satır sayısı tek: orta satır y = 0'dadır ve faz kodunda hiç dönmez. Açı = 360° · j · y / FOV (üst kenar +).
GRID = 9
_n = (NOBJ // GRID) * GRID
_o = (NOBJ - _n) // 2
blk = mxy512[_o:_o + _n, _o:_o + _n].reshape(GRID, _n // GRID, GRID, _n // GRID).mean(axis=(1, 3))
y_row = 0.5 - (np.arange(GRID) + 0.5) / GRID            # satır merkezleri, FOV biriminde; üst satır +, orta satır 0
x_col = (np.arange(GRID) + 0.5) / GRID - 0.5            # sütun merkezleri; sol sütun −, orta sütun 0


def grid_sum(j, m=0):
    """Faz kodu j ve frekans kodunun o anki adımı m iken bobinin gördüğü toplam (9 × 9 okun vektör toplamı)."""
    return (blk * np.exp(2j * np.pi * (j * y_row[:, None] + m * x_col[None, :]))).sum()


# ---------------------------------------------------------------- görüntüler (PNG): yalnız bilgisayardaki veri
SNAPS = (1, 64, 129, 256)          # k-uzayının gösterildiği turlar (satırlar üstten, j = −128'den başlayarak dolar)
EMPTY_ROW = 0.92                   # henüz ölçülmemiş satır: açık gri (koyu = zayıf sinyal ile karışmasın)
LO_W, HI_W = 0.04, 0.60            # pencere/düzey: BOS koyu, yağ parlak


def save_images():
    IMG.mkdir(parents=True, exist_ok=True)
    made = []
    for t in SNAPS:
        rgb = np.repeat(logk[:, :, None], 3, axis=2)
        rgb[t:] = EMPTY_ROW
        made.append(f"a6_k{t:03d}.png")
        plt.imsave(IMG / made[-1], np.clip(rgb, 0, 1))
    disp = np.clip((mag - LO_W) / (HI_W - LO_W), 0, 1) * 255
    made.append("a7_goruntu.png")
    plt.imsave(IMG / made[-1], disp.astype(np.uint8), cmap="gray", vmin=0, vmax=255)
    for p in IMG.glob("*.png"):            # klasör yalnız bu betiğin çıktısıdır; eski adlar silinir
        if p.name not in made:
            p.unlink()
    return made


# ---------------------------------------------------------------- SVG yardımcıları
f = lambda v: f"{v:.1f}"
SUBT = lambda a, b, rest="": f'{a}<tspan dy="3" font-size="0.75em">{b}</tspan><tspan dy="-3">{rest}</tspan>'


def svg_open(w, h, label, mk):
    return [f'<svg viewBox="0 0 {w} {h}" width="100%" style="max-width:{w}px;display:block;margin:.6rem auto .3rem" role="img" aria-label="{label}">',
            f'<defs><marker id="{mk}" markerWidth="5" markerHeight="5" refX="3.2" refY="2" orient="auto"><path d="M0,0 L4,2 L0,4 z" fill="context-stroke"/></marker></defs>',
            '  <g font-size="12" fill="var(--ink)">']


def svg_close(S):
    S += ['  </g>', '</svg>']
    out = "\n".join(S)
    assert "\n\n" not in out and out.count("*") <= 1
    return out


def line(x1, y1, x2, y2, col="var(--muted)", w=1.4, mk=None, extra=""):
    m = f' marker-end="url(#{mk})"' if mk else ""
    return f'<line x1="{f(x1)}" y1="{f(y1)}" x2="{f(x2)}" y2="{f(y2)}" stroke="{col}" stroke-width="{w}"{m}{extra}/>'


def poly(pts, col, w=2, extra=""):
    return f'<polyline points="{" ".join(f"{f(x)},{f(y)}" for x, y in pts)}" fill="none" stroke="{col}" stroke-width="{w}" stroke-linejoin="round" stroke-linecap="round"{extra}/>'


def text(x, y, s, size=12, col="var(--ink)", anchor="start", weight=None):
    w = f' font-weight="{weight}"' if weight else ""
    a = f' text-anchor="{anchor}"' if anchor != "start" else ""
    sz = f' font-size="{size}"' if size != 12 else ""
    fl = f' fill="{col}"' if col != "var(--ink)" else ""
    return f'<text x="{f(x)}" y="{f(y)}"{sz}{fl}{a}{w}>{s}</text>'


def arrow(x0, y0, L, th, col="var(--l-sim)", w=1.6):
    """(x0, y0)'dan başlayan, boyu L, açısı th (rad, saat yönünün tersine) olan ok: gövde + üçgen uç."""
    ux, uy = math.cos(th), -math.sin(th)
    x1, y1 = x0 + ux * L, y0 + uy * L
    h = min(5.0, 0.5 * L)
    bx, by = x1 - ux * h, y1 - uy * h
    nx, ny = -uy * h * 0.45, ux * h * 0.45
    return (line(x0, y0, bx, by, col, w) +
            f'<path d="M{f(x1)},{f(y1)} L{f(bx + nx)},{f(by + ny)} L{f(bx - nx)},{f(by - ny)} z" fill="{col}"/>')


def arrow_grid(S, gx, gy, cell, j=0, m=0):
    """Kesit, üstten: 9 × 9 hücre, her hücrede o bölgenin M_xy oku; faz kodu j satırları, frekans kodu m sütunları döndürür."""
    half = GRID * cell / 2
    cx, cy = gx + half, gy + half
    S.append(f'    <ellipse cx="{f(cx)}" cy="{f(cy)}" rx="{f(0.69 * half + 5)}" ry="{f(0.92 * half + 5)}" fill="var(--l-sim)" fill-opacity="0.06" stroke="var(--l-sim)" stroke-opacity="0.45" stroke-width="1.2"/>')
    for k in range(GRID + 1):
        S.append('    ' + line(gx + k * cell, gy, gx + k * cell, gy + 2 * half, "var(--line)", 1))
        S.append('    ' + line(gx, gy + k * cell, gx + 2 * half, gy + k * cell, "var(--line)", 1))
    vmax = blk.max()
    for r in range(GRID):
        for c in range(GRID):
            th = 2 * math.pi * (j * y_row[r] + m * x_col[c])
            if blk[r, c] < 0.03:
                continue
            L = blk[r, c] / vmax * cell * 0.82
            ux, uy = math.cos(th), -math.sin(th)
            S.append('    ' + arrow(gx + (c + 0.5) * cell - ux * L / 2, gy + (r + 0.5) * cell - uy * L / 2, L, th))


def kicon(cx, y, state):
    """Bilgisayardaki k-uzayı tablosunun küçük simgesi (6 satır): bos, satir, birikir, goruntu."""
    w, h, rows = 28, 18, 6
    x, rh = cx - w / 2, h / rows
    if state == "goruntu":
        return [f'<rect x="{f(x)}" y="{f(y)}" width="{w}" height="{h}" rx="2" fill="var(--ink)"/>',
                f'<ellipse cx="{f(cx)}" cy="{f(y + h / 2)}" rx="7" ry="8" fill="var(--card)" fill-opacity="0.85"/>',
                f'<ellipse cx="{f(cx)}" cy="{f(y + h / 2)}" rx="2.4" ry="3.2" fill="var(--ink)" fill-opacity="0.6"/>']
    fills = {"satir": {0: "eski", 1: "eski", 2: "yeni"}, "birikir": {0: "eski", 1: "eski", 2: "eski"}}.get(state, {})
    out = []
    for r, kind in fills.items():
        col, op = ("var(--l-mat)", 0.55) if kind == "eski" else ("var(--l-fizik)", 0.9)
        out.append(f'<rect x="{f(x)}" y="{f(y + r * rh)}" width="{w}" height="{f(rh)}" fill="{col}" fill-opacity="{op}"/>')
    for r in range(1, rows):
        out.append(line(x, y + r * rh, x + w, y + r * rh, "var(--line)", 0.8))
    out.append(f'<rect x="{f(x)}" y="{f(y)}" width="{w}" height="{h}" fill="none" stroke="var(--l-mat)" stroke-width="1"/>')
    return out


# ---------------------------------------------------------------- 1) algoritmanın tamamı: üç şerit
def svg_overview():
    mk = "ako"
    S = svg_open(680, 298, "Algoritmanın tamamı üç şeritte: vücutta olan fizik, bobindeki tek gerilim ve bilgisayarın elindeki veri. "
                 "Sinyal 2. aşamada doğar; bilgisayar veriyi ilk kez 5. aşamada ADC ile alır: iç döngü m, 256 örnek, tablonun bir satırı; "
                 "dış döngü j, 2 ile 6 arası, 256 kez tekrarlanır; görüntü 7. aşamada çıkar", mk)
    cw = 76
    xs = [96, 186, 267, 348, 429, 510, 600]
    cx = [x + cw / 2 for x in xs]
    xa, xb = xs[1] - 3, xs[5] + cw + 3
    S.append('    ' + text((xa + xb) / 2, 12, "dış döngü j: 2–6 · 256 tur · her tur bir TR = 500 ms", 10.5, anchor="middle", weight=700))
    S.append('    ' + poly([(xa, 25), (xa, 18), (xb, 18), (xb, 25)], "var(--l-fizik)", 1.4))
    for c, h in zip(cx, ("1 · mıknatıs", "2 · 90°", "3 · faz kodu", "4 · 180°", "5 · frekans kodu", "6 · bekle", "7 · görüntü")):
        S.append('    ' + text(c, 40, h, 11, anchor="middle", weight=700))
    for name, sub, ym in (("vücutta", "(cihaz göremez)", 84), ("bobinde", "(tek gerilim)", 158), ("bilgisayarda", "(ölçülen veri)", 228)):
        S.append('    ' + text(8, ym - 2, name, 11.5, weight=700))
        S.append('    ' + text(8, ym + 12, sub, 9.5, "var(--muted)"))
    for y in (125, 195):
        S.append('    ' + line(8, y, 676, y, "var(--line)", 1))
    # vücut şeridi
    body = (("her noktada", "M₀ ↑", "dik pay yok"), ("yalnız kesit", "yatar:", SUBT("M", "xy", " döner")),
            ("satırlar", "1 ms farklı", "hızda döner", "→ açı farkı"), ("fazlar", "yeniden", "toplanır"), ("her sütun", "kendi hızında", "döner"),
            (SUBT("M", "z", ", T₁ ile"), "toparlanır"), ("(ölçüm", "bitti)"))
    for i, rows_ in enumerate(body):
        S.append(f'    <rect x="{xs[i]}" y="50" width="{cw}" height="70" rx="6" fill="var(--card)" stroke="var(--line)" stroke-width="1.4"/>')
        y0 = 89 - (len(rows_) - 1) * 7
        for k, s in enumerate(rows_):
            S.append('    ' + text(cx[i], y0 + k * 14, s, 10.5, "var(--muted)" if i == 6 else "var(--ink)", "middle"))
    S.append('    ' + line(xs[0] + cw + 1, 85, xs[1] - 1, 85, mk=mk))
    # bobin şeridi: FID (2) ve echo (5); arada ve sonra sinyal yok
    yb, xf = 152, xs[1] + 8

    def coil(xv):
        v = 15 * math.exp(-abs(xv - cx[4]) / 11) * math.cos(2 * math.pi * (xv - cx[4]) / 6.5)
        if xv >= xf:
            v += 15 * math.exp(-(xv - xf) / 12) * math.cos(2 * math.pi * (xv - xf) / 6.5)
        return v

    pts, flat = [], False
    xv_all = np.arange(xs[0], xs[5] + cw + 0.01, 0.5)
    for k, xv in enumerate(xv_all):
        v = coil(xv)
        quiet = abs(v) < 0.05
        if quiet and flat and k < len(xv_all) - 1 and abs(coil(xv_all[k + 1])) < 0.05:
            continue
        pts.append((xv, yb - (0 if quiet else v)))
        flat = quiet
    S.append('    ' + poly(pts, "var(--l-kod)", 1.4))
    S.append('    ' + text(cx[0], 180, "sinyal yok", 9.5, "var(--muted)", "middle"))
    S.append('    ' + text(xs[1] + 50, 145, "FID", 9.5, "var(--muted)"))
    S.append('    ' + text(cx[1], 180, "sinyal doğar", 10, anchor="middle", weight=700))
    S.append('    ' + text(cx[1], 191, "kaydedilmez", 9.5, "var(--muted)", "middle"))
    S.append(f'    <rect x="{f(cx[4] - 36)}" y="132" width="72" height="38" rx="4" fill="var(--l-mat)" fill-opacity="0.08" stroke="var(--l-mat)" stroke-width="1.2" stroke-dasharray="4 3"/>')
    S.append('    ' + text(cx[4] + 14, 166, "echo", 9.5, "var(--muted)"))
    S.append('    ' + line(cx[4], 171, cx[4], 200, "var(--l-mat)", 1.6, mk=mk))
    S.append('    ' + text(cx[4] + 6, 189, "ADC", 10, weight=700))
    S.append('    ' + text(cx[4] - 6, 189, "iç döngü m: 256 örnek", 9.5, "var(--muted)", "end"))
    S.append('    ' + text(cx[6], 172, "256. turdan", 9.5, "var(--muted)", "middle"))
    S.append('    ' + text(cx[6], 184, "sonra", 9.5, "var(--muted)", "middle"))
    # bilgisayar şeridi
    comp = (("bos", "boş tablo", "256 × 256"), ("bekle", "bu turdan", "veri yok"), ("bekle", "bu turdan", "veri yok"),
            ("bekle", "bu turdan", "veri yok"), ("satir", "+1 satır:", "256 hücre"), ("birikir", "satırlar", "birikir"),
            ("goruntu", "görüntü", "256 × 256"))
    for i, (st, a, b) in enumerate(comp):
        dash = ' stroke-dasharray="4 3"' if st in ("bos", "bekle") else ""
        stroke = "var(--line)" if st == "bekle" else "var(--l-mat)"
        sw = 2 if st == "goruntu" else 1.4
        S.append(f'    <rect x="{xs[i]}" y="203" width="{cw}" height="56" rx="6" fill="var(--card)" stroke="{stroke}" stroke-width="{sw}"{dash}/>')
        if st == "bekle":
            S.append('    ' + text(cx[i], 228, a, 10, "var(--muted)", "middle"))
            S.append('    ' + text(cx[i], 241, b, 10, "var(--muted)", "middle"))
            continue
        S += ['    ' + e for e in kicon(cx[i], 209, st)]
        S.append('    ' + text(cx[i], 240, a, 10.5, anchor="middle", weight=700 if st in ("satir", "goruntu") else None))
        S.append('    ' + text(cx[i], 253, b, 10.5, anchor="middle"))
    S.append('    ' + line(xs[5] + cw + 1, 231, xs[6] - 1, 231, mk=mk))
    # döngünün dönüşü
    S.append(f'    <polyline points="{f(cx[5])},260 {f(cx[5])},272 {f(cx[1])},272 {f(cx[1])},262" fill="none" stroke="var(--l-fizik)" stroke-width="1.4" marker-end="url(#{mk})"/>')
    S.append('    ' + text((cx[1] + cx[5]) / 2, 290, "j ← j + 1 ve 2. aşamaya dön · 256 tur = 2 dk 8 s", 10.5, anchor="middle"))
    return svg_close(S)


# ---------------------------------------------------------------- 2) bir turun zaman çizelgesi
def svg_sequence():
    mk = "aks"
    S = svg_open(680, 318, "Döngünün bir turu: 90 derece B1 darbesi ve B z, B y faz kodlama tablosu, TE/2 de 180 derece B1 darbesi, "
                 "B x okuma ve ADC penceresi: iç döngü, m eksi 128 den 127 ye 256 örnek, TE de m sıfır; "
                 "bobinde önce kaydedilmeyen FID, sonra TE de kaydedilen echo; ardından TR ye kadar bekleme", mk)
    X = lambda t: 82 + (t + 3) * 19.2           # t: ms, −3 … 22
    rows = [(SUBT("B", "1"), "RF darbeleri", 62), (SUBT("B", "z"), "kesit seçimi", 114), (SUBT("B", "y"), "faz kodu", 162),
            (SUBT("B", "x"), "frekans kodu", 208), ("ADC", "kayıt", 248), ("sinyal", "bobinde", 286)]
    for lab, sub, y in rows:
        S.append('    ' + text(10, y + 1, lab, 12, weight=700))
        S.append('    ' + text(10, y + 13, sub, 9.5, "var(--muted)"))
        S.append('    ' + line(X(-3), y, X(22), y, "var(--line)", 1))
        S.append('    ' + line(620, y, 668, y, "var(--line)", 1))
    for t in (0, 7.5, 15):
        S.append('    ' + line(X(t), 24, X(t), 296, "var(--line)", 1, extra=' stroke-dasharray="3 3"'))

    def sinc_pulse(tc, amp, y, x_of=X, half=2.0):
        pts = []
        for k in range(81):
            u = -1 + 2 * k / 80
            v = np.sinc(2 * u) * (0.54 + 0.46 * math.cos(math.pi * u))
            pts.append((x_of(tc + u * half), y - amp * v))
        return poly(pts, "var(--l-fizik)", 2)

    S.append('    ' + sinc_pulse(0, 20, 62))
    S.append('    ' + sinc_pulse(7.5, 34, 62))
    S.append('    ' + text(X(0), 82, "90°", 10, "var(--muted)", "middle"))
    S.append('    ' + text(X(7.5), 82, "180°", 10, "var(--muted)", "middle"))

    def trap(t0, t1, h, y, col="var(--l-sim)", w=2, ramp=0.2, extra=""):
        return poly([(X(t0), y), (X(t0 + ramp), y - h), (X(t1 - ramp), y - h), (X(t1), y)], col, w, extra)

    gz = 114
    S.append('    ' + trap(-2.2, 2.2, 12, gz))
    S.append('    ' + trap(2.3, 3.6, -12, gz))
    S.append('    ' + trap(5.3, 9.7, 12, gz))
    gy = 162
    for lev in (-3, -2, -1, 1, 2, 3):
        S.append('    ' + trap(2.5, 4.5, lev * 5, gy, "var(--muted)", 1, extra=' stroke-dasharray="2 2"'))
    S.append('    ' + trap(2.5, 4.5, 10, gy))
    S.append('    ' + text(X(4.9), gy - 8, "j · ΔG", 10, "var(--muted)"))
    gx = 208
    S.append('    ' + trap(2.5, 5.5, 14, gx))
    S.append('    ' + trap(10.8, 19.2, 10.5, gx))
    adc = 248
    S.append(f'    <rect x="{f(X(11))}" y="{adc-9}" width="{f(X(19)-X(11))}" height="18" rx="3" fill="var(--l-mat)" fill-opacity="0.15" stroke="var(--l-mat)" stroke-width="1.4"/>')
    S.append('    ' + text((X(11) + X(19)) / 2, adc + 4, "256 örnek · Δt = 31.25 µs", 10, anchor="middle"))
    for x, lab, anc in ((X(11), "m = −128", "start"), (X(15) + 3, "m = 0", "start"), (X(19), "m = 127", "end")):
        S.append('    ' + text(x, adc - 14, lab, 9.5, "var(--muted)", anc))
    sig = 286
    fid = [(X(t), sig - 18 * math.exp(-(t - 2.2) / 1.0) * (0.6 + 0.4 * math.cos(2 * math.pi * 1.2 * (t - 2.2)))) for t in np.linspace(2.2, 6.5, 60)]
    S.append('    ' + poly(fid, "var(--ink)", 1.6))
    S.append('    ' + text(X(2.4), 263, "FID: kaydedilmez", 10, "var(--muted)"))
    echo = [(X(t), sig - 24 * math.exp(-abs(t - 15) / 0.9) * (0.75 + 0.25 * math.cos(2 * math.pi * 1.4 * (t - 15)))) for t in np.linspace(11, 19, 120)]
    S.append('    ' + poly(echo, "var(--ink)", 1.6))
    S.append('    ' + text(X(15) + 30, 272, "echo: kaydedilir", 10, "var(--muted)"))
    # bekleme ve sonraki tur
    S.append(f'    <rect x="{f(X(22)+6)}" y="30" width="{f(620-X(22)-12)}" height="262" fill="var(--line)" fill-opacity="0.45"/>')
    S.append('    ' + text((X(22) + 620) / 2, 168, "⋯", 16, "var(--muted)", "middle"))
    S.append('    ' + sinc_pulse(0, 20, 62, x_of=lambda t: 640 + t * 7, half=2.0))
    S.append('    ' + poly([(624, gz), (626, gz - 12), (654, gz - 12), (656, gz)], "var(--l-sim)", 2))
    S.append('    ' + text(640, 82, "j + 1", 10, "var(--muted)", "middle"))
    # zaman ekseni
    for t, lab in ((0, "0"), (7.5, "TE/2 = 7.5"), (15, "TE = 15 ms")):
        S.append('    ' + text(X(t), 312, lab, 10, "var(--muted)", "middle"))
    S.append('    ' + text(668, 312, "TR = 500 ms", 10, "var(--muted)", "end"))
    # aşama numaraları
    for x, lab in ((X(0), "② 90°"), (X(3.5) + 14, "③ faz kodu"), (X(7.5) + 8, "④ 180°"), (X(15), "⑤ frekans kodu · okuma"), ((X(22) + 620) / 2 + 8, "⑥ bekle")):
        S.append('    ' + text(x, 16, lab, 11, anchor="middle", weight=700))
    return svg_close(S)


# ---------------------------------------------------------------- 3) sinyal doğar: bobin bütün kesiti toplar
def svg_coil_sum():
    mk = "akb"
    S = svg_open(680, 244, "Sinyal doğar: yandan bakışta yalnız ince bir dilim yatar; üstten bakışta kesitin her noktasında bir ok vardır; "
                 "bobin bütün okları tek bir toplamda birleştirir; sonuç tek bir zaman sinyalidir, FID; görüntü değil", mk)
    # a) yandan: yalnız kesit yatar
    S.append('    ' + text(14, 18, "yandan", 12, weight=700))
    S.append('    <path d="M70,30 C97,30 113,49 113,72 C113,91 102,102 93,107 L93,122 L54,122 L54,109 C41,102 30,91 30,72 C30,48 45,30 70,30 Z" fill="var(--l-sim)" fill-opacity="0.10" stroke="var(--l-sim)" stroke-width="1.4"/>')
    S.append('    <rect x="22" y="68" width="98" height="8" fill="var(--l-fizik)" fill-opacity="0.45" stroke="var(--l-fizik)" stroke-width="1"/>')
    S.append('    ' + text(14, 146, "yalnız bu 5 mm'lik", 10.5))
    S.append('    ' + text(14, 160, "dilim yatar", 10.5))
    S.append('    ' + text(14, 174, "(" + SUBT("B", "z", " + ") + SUBT("B", "1", " darbesi)"), 10, "var(--muted)"))
    S.append('    ' + line(124, 72, 172, 100, "var(--muted)", 1.2, mk=mk, extra=' stroke-dasharray="3 3"'))
    # b) kesit, üstten: 8 × 8 ok
    gx, gy, cell = 178, 30, 19
    W = GRID * cell
    S.append('    ' + text(gx, 18, "aynı kesit, üstten", 12, weight=700))
    arrow_grid(S, gx, gy, cell, 0)
    S.append('    ' + text(gx + W / 2, gy + W + 18, "her hücrede bir ok: o bölgenin " + SUBT("M", "xy", ""), 10.5, anchor="middle"))
    S.append('    ' + text(gx + W / 2, gy + W + 32, f"(boyu dokuya göre; kaba bir {GRID} × {GRID} ızgara)", 9.5, "var(--muted)", "middle"))
    # c) bobin toplar
    sx, sy = 393, gy + W / 2
    for r in range(1, GRID - 1):
        S.append('    ' + line(gx + GRID * cell + 2, gy + (r + 0.5) * cell, sx - 15, sy, "var(--muted)", 1))
    S.append(f'    <circle cx="{sx}" cy="{f(sy)}" r="15" fill="var(--card)" stroke="var(--l-kod)" stroke-width="1.8"/>')
    S.append('    ' + text(sx, sy + 6, "Σ", 17, anchor="middle"))
    S.append('    ' + text(sx, sy + 34, "bobin", 10.5, anchor="middle", weight=700))
    S.append('    ' + text(sx, sy + 47, "hepsini", 10.5, anchor="middle"))
    S.append('    ' + text(sx, sy + 60, "toplar", 10.5, anchor="middle"))
    S.append('    ' + line(sx + 16, sy, sx + 44, sy, mk=mk))
    # d) bobindeki gerilim: tek bir sinyal (FID)
    x0, x1, yc = 446, 664, 104
    S.append('    ' + text(x0, 18, "bobindeki gerilim", 12, weight=700))
    S.append('    ' + line(x0, yc, x1, yc, "var(--line)", 1))
    S.append('    ' + text(x1, yc + 16, "t →", 10, "var(--muted)", "end"))
    fid = [(x, yc - 50 * math.exp(-(x - x0 - 2) / 42) * math.cos(2 * math.pi * (x - x0 - 2) / 15)) for x in np.arange(x0 + 2, x1, 0.75)]
    S.append('    ' + poly(fid, "var(--l-kod)", 1.8))
    S.append('    ' + text(x0, 184, "tek bir sinyal, görüntü değil", 11.5, weight=700))
    S.append('    ' + text(x0, 199, "FID: " + "T₂" + "<tspan dy=\"-4\" font-size=\"0.75em\">&#42;</tspan><tspan dy=\"4\"> ile söner</tspan>", 10.5, "var(--muted)"))
    S.append('    ' + text(x0, 213, "ADC kapalı: kaydedilmez", 10.5, "var(--muted)"))
    return svg_close(S)


# ---------------------------------------------------------------- 4a) faz kodu zamanla: G_y açıkken hız farkı, kapanınca açı farkı kalır
def dial(S, cx, cy, deg, r=17):
    """Bir satırın oku, f₀ ile dönen gözle (dönen çerçeve): daire, kesikli başlangıç yönü, ucun izi (yay) ve ok."""
    S.append(f'    <circle cx="{f(cx)}" cy="{f(cy)}" r="{r}" fill="var(--card)" stroke="var(--line)" stroke-width="1"/>')
    S.append('    ' + line(cx, cy, cx + r, cy, "var(--muted)", 0.8, extra=' stroke-dasharray="2 2"'))
    th, ra = math.radians(deg), r - 3
    if abs(deg) > 0.5:
        x1, y1 = cx + ra * math.cos(th), cy - ra * math.sin(th)
        S.append(f'    <path d="M{f(cx + ra)},{f(cy)} A{ra},{ra} 0 {int(abs(deg) > 180)} {int(deg < 0)} {f(x1)},{f(y1)}" fill="none" '
                 'stroke="var(--l-fizik)" stroke-width="2.6" stroke-opacity="0.55" stroke-linecap="round"/>')
    S.append('    ' + arrow(cx, cy, ra, th, "var(--l-sim)", 1.8))


def svg_phase_time():
    mk = "akh"
    S = svg_open(680, 372, "Faz kodu zamanla, j eşittir 1: kesitin beş satırından birer ok. B y açılmadan önce hepsi aynı yönü gösterir. "
                 "B y 1 ms açıkken üst satırlarda alan biraz güçlüdür, oklar daha hızlı döner ve öne geçer; alt satırlar yavaş döner ve geride kalır; "
                 "orta satır değişmez. B y kapanınca hızlar yine eşittir; açılar artık değişmez ama geri de gelmez: üst kenar artı 180, alt kenar eksi 180 derece", mk)
    j = 1
    rows = ((0.5, "üst kenar"), (0.25, ""), (0.0, "orta"), (-0.25, ""), (-0.5, "alt kenar"))     # y / FOV
    panels = ((200, (0.0,), "önce", "aynı yön"),
              (262, (0.25, 0.5, 0.75, 1.0), SUBT("B", "y", " açık"), "hızlar farklı → açılar ayrılır"),
              (466, (1.5, 2.0), SUBT("B", "y", " kapandı"), "hızlar yine eşit"))
    cw, yp0, yp1 = 48, 94, 326
    yc = [118 + r * 46 for r in range(len(rows))]
    S.append('    ' + text(8, 24, f"j = {j} · {129 + j}. tur", 12, weight=700))
    S.append('    ' + text(8, 40, SUBT("G", "y", f" = {j * dGy * 1e3:.3f} mT/m, {T_PE * 1e3:g} ms"), 10, "var(--muted)"))
    # G_y: önce kapalı, 1 ms açık, sonra kapalı (paneller arasındaki boşluk açılış/kapanış rampasıdır)
    lo, hi = 48, 26
    xa, xb = panels[1][0], panels[1][0] + 4 * cw
    S.append(f'    <rect x="{xa}" y="{hi}" width="{xb - xa}" height="{lo - hi}" fill="var(--l-fizik)" fill-opacity="0.18"/>')
    S.append('    ' + poly([(panels[0][0], lo), (xa - 14, lo), (xa, hi), (xb, hi), (xb + 12, lo), (panels[2][0] + 2 * cw, lo)], "var(--l-fizik)", 1.8))
    S.append('    ' + text(186, 41, SUBT("B", "y"), 12, anchor="end", weight=700))
    S.append('    ' + text((xa + xb) / 2, 41, f"açık · {T_PE * 1e3:g} ms", 10.5, anchor="middle", weight=700))
    for x0, n in ((panels[0][0], 1), (panels[2][0], 2)):
        S.append('    ' + text(x0 + n * cw / 2, 42, "kapalı", 10, "var(--muted)", "middle"))
    # sütun başlıkları
    S.append('    ' + text(8, 72, "kesitteki satır", 11, weight=700))
    S.append('    ' + text(186, 72, SUBT("B", "y", " açıkken"), 11, anchor="end", weight=700))
    S.append('    ' + text(186, 86, "alan → hız farkı", 10, "var(--muted)", "end"))
    S.append('    ' + text(574, 72, "kalan açı", 11, weight=700))
    for x0, ts, h1, h2 in panels:
        w = len(ts) * cw
        fill = 'fill="var(--l-fizik)" fill-opacity="0.06" stroke="var(--l-fizik)" stroke-opacity="0.5"' if len(ts) == 4 else 'fill="none" stroke="var(--line)"'
        S.append(f'    <rect x="{x0}" y="{yp0}" width="{w}" height="{yp1 - yp0}" rx="6" {fill} stroke-width="1"/>')
        S.append('    ' + text(x0 + w / 2, 72, h1, 11, anchor="middle", weight=700))
        S.append('    ' + text(x0 + w / 2, 86, h2, 10, "var(--muted)", "middle"))
        for k, t in enumerate(ts):
            S.append('    ' + text(x0 + (k + 0.5) * cw, 340, f"{t:g}", 10, "var(--muted)", "middle"))
    S.append('    ' + text(186, 340, "t (ms)", 10, "var(--muted)", "end"))
    # satırlar: alan farkı → hız farkı; ok her an; kalan açı
    for (yf, name), y in zip(rows, yc):
        dB = j * dGy * yf * FOV * 1e6                       # µT
        df = j * yf / T_PE                                  # Hz: γ̄ · G_y · y = j · y / (FOV · τ)
        deg = 360 * df * T_PE
        pos = f"y = {yf * FOV * 1e3:+.0f} mm" if yf else "y = 0"
        S.append('    ' + text(8, y + (-2 if name else 4), pos.replace("-", "−"), 11))
        if name:
            S.append('    ' + text(8, y + 12, name, 10, "var(--muted)"))
        S.append('    ' + text(186, y + 4, (f"{dB:+.0f} µT → {df:+.0f} Hz" if yf else "0 → 0").replace("-", "−"), 11, anchor="end"))
        for x0, ts, _, _ in panels:
            for k, t in enumerate(ts):
                dial(S, x0 + (k + 0.5) * cw, y, 360 * df * min(t, T_PE * 1e3) * 1e-3)
        S.append('    ' + text(574, y - 2, (f"{deg:+.0f}°" if yf else "0°").replace("-", "−"), 12, weight=700))
        turn = {0.5: "½", 0.25: "¼"}.get(abs(deg) / 360, "")
        S.append('    ' + text(574, y + 12, f"{turn} dönüş {'öne' if deg > 0 else 'geride'}" if yf else "değişmez", 10, "var(--muted)"))
    S.append('    ' + text(381, 360, "oklar " + SUBT("f", "0", " ile dönen bir gözle çizildi: tam ") + SUBT("f", "0", " ile dönen ok durgun görünür"), 10, "var(--muted)", "middle"))
    return svg_close(S)


# ---------------------------------------------------------------- 4) faz kodu: aynı oklar, satırlara göre döndürülmüş
def svg_phase():
    mk = "akf"
    S = svg_open(680, 282, "Faz kodlama: aynı oklar, bulundukları yere y ve turun faz kodu adımı j ye bağlı bir açı kadar döner; "
                 "orta satır hiç dönmez; j eşittir 1 de alt kenardan üst kenara 360 derece, j eşittir 2 de 720 derece; "
                 "okların toplamı, yani bobinin göreceği sinyal, giderek küçülür", mk)
    cell = 18
    W = GRID * cell
    s0 = grid_sum(0)
    gy = 48
    # y ekseni: okun yeri (yalnız ilk panelin solunda)
    S.append('    ' + line(18, gy + W, 18, gy + 2, mk=mk))
    S.append('    ' + text(23, gy + 10, "y", 11, "var(--muted)"))
    for p, j in enumerate((0, 1, 2)):
        gx = 34 + p * 218
        c = gx + W / 2
        S.append('    ' + text(c, 16, f"j = {j} · {129 + j}. tur", 12.5, anchor="middle", weight=700))
        sub = (SUBT("B", "y", " kapalı: açı yok"), "alt kenardan üst kenara 360°", "alt kenardan üst kenara 720°")[p]
        S.append('    ' + text(c, 32, sub, 10.5, "var(--muted)", "middle"))
        arrow_grid(S, gx, gy, cell, j)
        a = 180 * j                                   # kenarlardaki açı: 360° · j · (±FOV/2) / FOV
        for yy, lab in ((gy, f"+{a}°" if a else "0°"), (gy + W / 2, "0°"), (gy + W, f"−{a}°" if a else "0°")):
            S.append('    ' + text(gx + W + 6, yy + 4, lab, 10, "var(--muted)"))
        z = grid_sum(j) / s0
        S.append('    ' + text(c, gy + W + 22, "bobinin göreceği toplam", 10, "var(--muted)", "middle"))
        ox, oy = c - 45, gy + W + 40
        S.append(f'    <circle cx="{f(ox)}" cy="{f(oy)}" r="2.5" fill="var(--muted)"/>')
        S.append('    ' + arrow(ox, oy, abs(z) * 90, float(np.angle(z)), "var(--l-kod)", 2.4))
        S.append('    ' + text(c, gy + W + 64, f"büyüklük {abs(z):.2f}", 10.5, anchor="middle"))
    return svg_close(S)


# ---------------------------------------------------------------- 5a) frekans kodu: okuma sırasında sütunlar farklı hızda döner
def svg_freq():
    mk = "akq"
    S = svg_open(680, 302, "Frekans kodlama: okuma sırasında B x açıkken her sütun kendi frekansında döner ve sütunlar arasındaki açı farkı zamanla büyür; "
                 "t eşittir TE de büküm yok, m eşittir 0; 31 mikrosaniye sonra soldan sağa 360 derece, m eşittir 1; 62 mikrosaniye sonra 720 derece, "
                 "m eşittir 2; okların toplamı küçülür, yani echo tepesinden uzaklaştıkça sinyal düşer", mk)
    cell = 18
    W = GRID * cell
    s0 = grid_sum(0, 0)
    gy = 56
    # x ekseni: okun yeri (yalnız ilk panelin üstünde)
    S.append('    ' + line(40, gy - 9, 40 + W - 2, gy - 9, mk=mk))
    S.append('    ' + text(40 + W + 4, gy - 5, "x", 11, "var(--muted)"))
    for p, m in enumerate((0, 1, 2)):
        gx = 40 + p * 218
        c = gx + W / 2
        S.append('    ' + text(c, 16, f"m = {m} · " + ("t = TE", "TE + 31 µs", "TE + 62 µs")[p], 12.5, anchor="middle", weight=700))
        S.append('    ' + text(c, 32, ("büküm yok: echo tepesi", "soldan sağa 360°", "soldan sağa 720°")[p], 10.5, "var(--muted)", "middle"))
        arrow_grid(S, gx, gy, cell, 0, m)
        a = 180 * m                                   # kenarlardaki açı: 360° · m · (±FOV/2) / FOV
        for xx, lab, anc in ((gx, f"−{a}°" if a else "0°", "start"), (c, "0°", "middle"), (gx + W, f"+{a}°" if a else "0°", "end")):
            S.append('    ' + text(xx, gy + W + 15, lab, 10, "var(--muted)", anc))
        z = grid_sum(0, m) / s0
        S.append('    ' + text(c, gy + W + 36, "bobinin o anda gördüğü toplam", 10, "var(--muted)", "middle"))
        ox, oy = c - 45, gy + W + 54
        S.append(f'    <circle cx="{f(ox)}" cy="{f(oy)}" r="2.5" fill="var(--muted)"/>')
        S.append('    ' + arrow(ox, oy, abs(z) * 90, float(np.angle(z)), "var(--l-kod)", 2.4))
        S.append('    ' + text(c, gy + W + 78, f"büyüklük {abs(z):.2f}", 10.5, anchor="middle"))
    return svg_close(S)


# ---------------------------------------------------------------- 5) okuma: echo → 256 sayı = tablonun bir satırı
I_COL, Q_COL = "#2e6fa7", "#e76f51"       # dataviz denetiminden geçen çift (açık zemin)


def plot_frame(S, x0, x1, y0, y1, ylab_vals, ymap):
    for v in ylab_vals:
        y = ymap(v)
        S.append('    ' + line(x0, y, x1, y, "var(--line)", 1))
        S.append('    ' + text(x0 - 6, y + 4, f"{v:g}".replace("-", "−"), 10, "var(--muted)", "end"))
    S.append('    ' + line(x0, y1, x0, y0, "var(--line)", 1))


def legend(S, x, y):
    for i, (col, lab) in enumerate(((I_COL, "I (gerçek kısım)"), (Q_COL, "Q (sanal kısım)"))):
        S.append('    ' + line(x, y + i * 16 - 4, x + 20, y + i * 16 - 4, col, 2))
        S.append('    ' + text(x + 26, y + i * 16, lab, 11))


def svg_readout():
    mk = "akr"
    S = svg_open(680, 264, "Okuma: orta satırın echo sinyali s(t), I ve Q; ADC 8 ms'de 256 örnek alır; örnekler k-uzayı tablosunun bir satırı olur; "
                 "alttaki şeritte her hücre bir örnek; sütun bükümü m okumanın başında eksi 128, echo tepesinde 0, sonunda 127", mk)
    x0, x1, yt, yb = 64, 540, 20, 150
    tmin, tmax = t_fine[0], t_fine[-1]
    X = lambda t: x0 + (t - tmin) / (tmax - tmin) * (x1 - x0)
    lo = min(s_fine.real.min(), s_fine.imag.min())
    hi = max(s_fine.real.max(), s_fine.imag.max())
    lo, hi = math.floor(lo * 4) / 4, math.ceil(hi * 4) / 4
    Y = lambda v: yb - (v - lo) / (hi - lo) * (yb - yt)
    plot_frame(S, x0, x1, yt, yb, list(np.arange(math.ceil(lo * 2) / 2, hi + 1e-9, 0.5)), Y)
    S.append('    ' + text(18, (yt + yb) / 2, "göreli", 10, "var(--muted)", "middle"))
    step = 2
    S.append('    ' + poly([(X(t), Y(v)) for t, v in zip(t_fine[::step], s_fine.real[::step])], I_COL, 2))
    S.append('    ' + poly([(X(t), Y(v)) for t, v in zip(t_fine[::step], s_fine.imag[::step])], Q_COL, 2))
    k = int(np.argmax(np.abs(s_fine)))
    S.append('    ' + line(X(t_fine[k]) + 4, Y(s_fine.real[k]) + 2, X(t_fine[k]) + 40, Y(s_fine.real[k]) + 14, "var(--muted)", 1))
    S.append('    ' + text(X(t_fine[k]) + 44, Y(s_fine.real[k]) + 18, "echo tepesi: t = TE", 11))
    legend(S, 556, 40)
    # ADC: her örnek zamanında bir çentik
    ys0, ys1 = 158, 166
    S.append(f'    <path d="{"".join(f"M{f(X(t))},{ys0}V{ys1}" for t in t_n)}" stroke="var(--l-mat)" stroke-width="0.8"/>')
    S.append('    ' + text(552, 166, "ADC: 256 örnek", 11, weight=700))
    # tablonun satırı: 256 hücre, gri ton k-uzayı görüntüleriyle aynı ölçek
    sy0, sy1 = 174, 194
    wc = (x1 - x0) / N
    for n in range(N):
        g = int(round(logk[N // 2, n] * 255))
        tip = f"m = {n - N // 2} · t = {t_n[n]:.2f} ms · I = {row0[n].real:+.3f} · Q = {row0[n].imag:+.3f}".replace("-", "−")
        S.append(f'    <rect x="{f(X(t_n[n]) - wc / 2)}" y="{sy0}" width="{f(wc + 0.25)}" height="{sy1 - sy0}" fill="rgb({g},{g},{g})"><title>{tip}</title></rect>')
    S.append(f'    <rect x="{f(X(t_n[0]) - wc / 2)}" y="{sy0}" width="{f(N * wc)}" height="{sy1 - sy0}" fill="none" stroke="var(--muted)" stroke-width="1"/>')
    S.append('    ' + text(552, 180, "= tablonun j. satırı", 11))
    S.append('    ' + text(552, 193, "(j sabit, m değişir)", 10.5, "var(--muted)"))
    for n, lab in ((0, "m = −128"), (N // 2, "m = 0"), (N - 1, "m = 127")):
        S.append('    ' + text(X(t_n[n]), 208, lab, 10, anchor="middle"))
    for t in (11, 13, 15, 17, 19):
        S.append('    ' + text(X(t), 224, f"{t}", 10, "var(--muted)", "middle"))
    S.append('    ' + text((x0 + x1) / 2, 240, "t (ms) · okuma penceresi TE ± 4 ms · her hücre bir örnek, Δt = 31.25 µs", 10, "var(--muted)", "middle"))
    S.append('    ' + text((x0 + x1) / 2, 256, "hücrenin tonu: örneğin büyüklüğü (log ölçek; 6. aşamadaki k-uzayı ile aynı)", 10, "var(--muted)", "middle"))
    return svg_close(S)


# ---------------------------------------------------------------- 6) tablonun iki ekseni: j turdan tura, m bir okumanın içinde
def svg_table():
    mk = "akg"
    S = svg_open(680, 244, "k-uzayı tablosu: satır j, her tur bir satır, turdan tura değişir; sütun m, bir okumanın içinde soldan sağa taranır, 256 örnek; "
                 "1. tur en üst satırın 256 hücresinin hepsini doldurur; orta hücre, j ve m sıfırken, en güçlüsüdür", mk)
    labs = ("−128", "−127", "⋯", "0", "⋯", "126", "127")
    turns = ("1. tur", "2. tur", "⋮", "129. tur", "⋮", "255. tur", "256. tur")
    cw, ch, x0, y0 = 46, 22, 130, 58
    # sütun ekseni: m, bir okumanın içinde
    S.append('    ' + text(x0 + 3.5 * cw, 18, "m: sütun bükümü · bir okumada soldan sağa taranır (256 örnek, 8 ms)", 10.5, anchor="middle"))
    S.append('    ' + line(x0, 28, x0 + 7 * cw, 28, mk=mk))
    for c, lab in enumerate(labs):
        S.append('    ' + text(x0 + (c + 0.5) * cw, 50, lab, 10, "var(--muted)", "middle"))
    # satır ekseni: j, turdan tura
    S.append('    ' + text(8, 50, "j: satır bükümü", 10.5, weight=700))
    S.append('    ' + line(70, 62, 70, y0 + 7 * ch, mk=mk))
    S.append('    ' + text(8, 126, "her tur", 10.5))
    S.append('    ' + text(8, 140, "bir satır", 10.5))
    for r, lab in enumerate(labs):
        yc = y0 + (r + 0.5) * ch + 4
        S.append('    ' + text(x0 - 8, yc, "⋮" if lab == "⋯" else lab, 10, "var(--muted)", "end"))
        S.append('    ' + text(x0 + 7 * cw + 8, yc, turns[r], 10, "var(--ink)" if r == 0 else "var(--muted)", weight=700 if r == 0 else None))
    for r in range(7):
        for c in range(7):
            fill = 'fill="var(--l-fizik)" fill-opacity="0.3"' if r == 0 else 'fill="var(--card)"'
            dash = ' stroke-dasharray="2 2"' if "⋯" in (labs[r], labs[c]) else ""
            S.append(f'    <rect x="{x0 + c * cw}" y="{y0 + r * ch}" width="{cw}" height="{ch}" {fill} stroke="var(--muted)" stroke-opacity="0.5" stroke-width="1"{dash}/>')
    S.append('    ' + line(x0 + 6, y0 + ch / 2, x0 + 7 * cw - 6, y0 + ch / 2, "var(--l-fizik)", 1.8, mk=mk))
    S.append(f'    <circle cx="{f(x0 + 3.5 * cw)}" cy="{f(y0 + 3.5 * ch)}" r="4" fill="var(--ink)"/>')
    S.append('    ' + text(x0 + 3.5 * cw, y0 + 7 * ch + 20, "orta hücre (j = 0, m = 0): en güçlü toplam, 129. turun echo tepesi", 10.5, anchor="middle"))
    for k, s in enumerate(("bir hücre = bir örnek", "bir satır = bir tur", "tablo = 256 tur")):
        S.append('    ' + text(548, 104 + k * 20, s, 10.5))
    return svg_close(S)


# ---------------------------------------------------------------- 6a) x ekseni ile y ekseni: bir satır tek turda, bir sütun 256 turda
def svg_axes():
    mk = "ake"
    W, H = 680, 410
    S = svg_open(W, H, "x ekseni ile y ekseninin karşılaştırması. Üstte x ekseni: j = 0 turunun tek echo'su, B x okuma boyunca açık, "
                 "ADC art arda 256 örnek alır, Δt = 31.25 mikrosaniye arayla; örnekler tablonun j = 0 satırını doldurur. "
                 "Altta y ekseni: 1., 128., 129., 130. ve 256. turlar; her tur okumadan önce kendi B y darbesini alır, j eksi 128 den 127 ye; "
                 "her turun echo'sundan yalnız m = 0 örneği alınır, komşular arasında TR = 500 ms vardır; bu örnekler tablonun m = 0 sütununu doldurur. "
                 "Kenar turların echo'su merkezdekinden yaklaşık bin kat zayıftır", mk)
    ROW, COL = "var(--l-fizik)", "var(--l-sim)"
    gmax = np.abs(S_clean).max()

    def lane_label(y, lab, sub=None):
        S.append('    ' + text(10, y + 4, lab, 11.5, weight=700))
        if sub:
            S.append("    " + text(10, y + 19, sub, 9, "var(--muted)"))

    # ---------- A: x ekseni
    S.append('    ' + text(10, 18, "x ekseni = tablonun bir satırı: j sabit (burada j = 0, 129. tur), m değişir", 12, weight=700))
    xa0, xa1 = 80, 440
    tmin, tmax = t_fine[0], t_fine[-1]
    XA = lambda t: xa0 + (t - tmin) / (tmax - tmin) * (xa1 - xa0)
    yb = 50
    lane_label(yb - 4, SUBT("B", "x"), "açık")
    S.append('    ' + poly([(XA(tmin), yb), (XA(tmin + 0.15), yb - 12), (XA(tmax - 0.15), yb - 12), (XA(tmax), yb)], "var(--l-sim)", 2))
    S.append('    ' + text(xa1 + 6, yb - 3, "okuma boyunca", 9.5, "var(--muted)"))
    ys = 96
    lane_label(ys, "sinyal")
    S.append('    ' + line(xa0, ys, xa1, ys, "var(--line)", 1))
    sm = np.abs(s_fine).max()
    S.append('    ' + poly([(XA(t), ys - 32 * v / sm) for t, v in zip(t_fine[::4], s_fine.real[::4])], "var(--ink)", 1.5))
    S.append(f'    <path d="{"".join(f"M{f(XA(t))},116V122" for t in t_n)}" stroke="var(--l-mat)" stroke-width="0.8"/>')
    lane_label(117, "ADC")
    wc = (xa1 - xa0) / N
    for n in range(N):
        g = int(round(logk[N // 2, n] * 255))
        S.append(f'    <rect x="{f(XA(t_n[n]) - wc / 2)}" y="130" width="{f(wc + 0.25)}" height="12" fill="rgb({g},{g},{g})"/>')
    S.append(f'    <rect x="{f(XA(t_n[0]) - wc / 2)}" y="130" width="{f(N * wc)}" height="12" fill="none" stroke="{ROW}" stroke-width="2.2"/>')
    lane_label(134, "tablo")
    for n, lab, anc in ((0, "m = −128", "start"), (N // 2, "m = 0", "middle"), (N - 1, "m = 127", "end")):
        S.append('    ' + text(XA(t_n[n]), 156, lab, 9.5, "var(--muted)", anc))
    S.append('    ' + text((xa0 + xa1) / 2, 174, "tek echo'dan art arda 256 örnek · komşu hücreler arası Δt = 31.25 µs · toplam 8 ms", 10, anchor="middle"))
    S.append('    ' + text((xa0 + xa1) / 2, 188, f"sütun bükümü m, okuma sırasında {SUBT('B', 'x')} ile zamanla büyür", 10, "var(--muted)", "middle"))

    # ---------- B: y ekseni
    S.append('    ' + line(10, 202, xa1 + 20, 202, "var(--line)", 1))
    S.append('    ' + text(10, 222, "y ekseni = tablonun bir sütunu: m sabit (burada m = 0), j değişir", 12, weight=700))
    BW_, ECHO0 = 56, 18                         # blok genişliği; echo'nun bloktaki başlangıcı
    blocks = ((80, 1, -128), (164, 128, -1), (232, 129, 0), (300, 130, 1), (394, 256, 127))
    gaps = (148, 376)
    yg, ysig = 266, 314
    lane_label(yg - 4, SUBT("B", "y"), "okumadan önce")
    lane_label(ysig, "sinyal", "her tur 1 echo")
    S.append('    ' + line(xa0, ysig, 450, ysig, "var(--line)", 1))
    S.append('    ' + line(xa0, yg, 450, yg, "var(--line)", 1))
    dots = {}
    for bx, tur, j in blocks:
        # B_y darbesi: eğim j ile orantılı (kesik çizgiler: en büyük ±)
        for lev in (-1, 1):
            S.append('    ' + poly([(bx, yg), (bx + 2, yg - lev * 14), (bx + 12, yg - lev * 14), (bx + 14, yg)], "var(--muted)", 0.8, ' stroke-dasharray="2 2"'))
        h = 14 * j / 128
        if j != 0 and abs(h) < 2.5:
            h = 2.5 * np.sign(h)
        if j != 0:
            S.append('    ' + poly([(bx, yg), (bx + 2, yg - h), (bx + 12, yg - h), (bx + 14, yg)], "var(--l-sim)", 2))
        # o turun echo'su = tablonun j. satırı (gerçek veri, bütün tabloya göre ölçekli)
        row = S_clean[N // 2 + j] / gmax
        X0, X1 = bx + ECHO0, bx + BW_
        XB = lambda n: X0 + n / (N - 1) * (X1 - X0)
        S.append('    ' + poly([(XB(n), ysig - 30 * row[n].real) for n in range(0, N, 2)], "var(--ink)", 1.3))
        dx, dy = XB(N // 2), ysig - 30 * row[N // 2].real
        dots[tur] = (dx, dy)
        S.append(f'    <circle cx="{f(dx)}" cy="{f(dy)}" r="3.6" fill="{COL}" stroke="var(--card)" stroke-width="1.2"/>')
        S.append('    ' + text(bx + BW_ / 2, 356, f"{tur}. tur", 10, anchor="middle", weight=700 if tur == 129 else None))
        S.append('    ' + text(bx + BW_ / 2, 369, f"j = {j}".replace("-", "−"), 9.5, "var(--muted)", "middle"))
    for gx in gaps:
        S.append('    ' + text(gx, ysig + 4, "⋯", 14, "var(--muted)", "middle"))
    # TR aralığı: 129. ve 130. turun örnekleri arasında
    (ax_, _), (bx_, _) = dots[129], dots[130]
    S.append('    ' + line(ax_, 240, bx_, 240, "var(--muted)", 1))
    for xx in (ax_, bx_):
        S.append('    ' + line(xx, 235, xx, 245, "var(--muted)", 1))
    S.append('    ' + text((ax_ + bx_) / 2, 236, "TR = 500 ms", 9.5, "var(--muted)", "middle"))
    S.append('    ' + text(265, 388, "256 ayrı echo, her birinden yalnız m = 0 örneği · komşu hücreler arası TR = 500 ms · toplam 2 dk 8 s", 10, anchor="middle"))
    S.append('    ' + text(265, 402, f"satır bükümü j, her turda okumadan önce {SUBT('B', 'y')} darbesiyle bir kez kurulur; okuma boyunca sabit", 10, "var(--muted)", "middle"))

    # ---------- sağda: tablo, satır ve sütun işaretli
    labs = ("−128", "−127", "⋯", "0", "⋯", "126", "127")
    cw, ch, tx0, ty0 = 24, 22, 502, 116
    S.append('    ' + text(tx0 + 3.5 * cw, 84, "tablo S[j, m]", 11.5, anchor="middle", weight=700))
    S.append('    ' + text(tx0 + 3.5 * cw, 100, "m →", 10, "var(--muted)", "middle"))
    S.append('    ' + text(tx0 - 26, ty0 - 6, "j ↓", 10, "var(--muted)", "middle"))
    for c, lab in enumerate(labs):
        S.append('    ' + text(tx0 + (c + 0.5) * cw, ty0 - 4, lab, 8, "var(--muted)", "middle"))
    for r, lab in enumerate(labs):
        S.append('    ' + text(tx0 - 4, ty0 + (r + 0.5) * ch + 3, "⋮" if lab == "⋯" else lab, 8, "var(--muted)", "end"))
    for r in range(7):
        for c in range(7):
            if r == 3 and c == 3:
                fill = f'fill="var(--ink)" fill-opacity="0.75"'
            elif r == 3:
                fill = f'fill="{ROW}" fill-opacity="0.45"'
            elif c == 3:
                fill = f'fill="{COL}" fill-opacity="0.35"'
            else:
                fill = 'fill="var(--card)"'
            S.append(f'    <rect x="{tx0 + c * cw}" y="{ty0 + r * ch}" width="{cw}" height="{ch}" {fill} stroke="var(--muted)" stroke-opacity="0.5" stroke-width="1"/>')
    S.append(f'    <rect x="{tx0}" y="{ty0 + 3 * ch}" width="{7 * cw}" height="{ch}" fill="none" stroke="{ROW}" stroke-width="2.2"/>')
    S.append(f'    <rect x="{tx0 + 3 * cw}" y="{ty0}" width="{cw}" height="{7 * ch}" fill="none" stroke="{COL}" stroke-width="2.2"/>')
    # bağlantılar
    S.append('    ' + line(xa1 + 6, 136, tx0 - 30, ty0 + 3.5 * ch, ROW, 1.6, mk=mk))
    S.append('    ' + line(454, ysig - 4, tx0 + 3.5 * cw, ty0 + 7 * ch + 6, COL, 1.6, mk=mk))
    ly = ty0 + 7 * ch + 40
    for k, (col, a, b) in enumerate(((ROW, "satır = x ekseni", "1 tur, 1 echo"), (COL, "sütun = y ekseni", "256 tur, her turdan 1 örnek"))):
        y = ly + k * 34
        S.append(f'    <rect x="{tx0 - 6}" y="{y - 9}" width="12" height="12" fill="{col}" fill-opacity="0.45" stroke="{col}" stroke-width="1.6"/>')
        S.append('    ' + text(tx0 + 12, y + 1, a, 10.5, weight=700))
        S.append('    ' + text(tx0 + 12, y + 14, b, 9.5, "var(--muted)"))
    return svg_close(S)


# ---------------------------------------------------------------- protokol tablosu
def protocol_md():
    rows = [
        ("alan", "B₀ = 3 T", f"f₀ = γ̄B₀ = {f0/1e6:.2f} MHz"),
        ("sekans", "2B spin echo, T1-ağırlıklı", f"TR = {TR:g} ms, TE = {TE:g} ms"),
        ("görüş alanı (FOV)", "240 × 240 mm", f"Δk = 1/FOV = {dk:.2f} m⁻¹; k_maks = {kmax:.0f} m⁻¹"),
        ("matris", f"{N} × {N}", f"piksel {FOV/N*1e3:.2f} × {FOV/N*1e3:.2f} mm"),
        ("kesit kalınlığı", "Δz = 5 mm", f"voksel {voxel*1e9:.1f} mm³"),
        ("okuma bant genişliği", "BW = 32 kHz (±16 kHz)", f"Δt = {dt*1e6:.2f} µs, T_okuma = {t_read*1e3:.0f} ms, {BW/N:.0f} Hz/piksel"),
        ("tekrar ve bobin", "NEX = 1, tek kanallı alıcı bobin", f"süre {N} × {TR:g} ms = {scan:.0f} s ({int(scan//60)} dk {int(scan%60)} s)"),
    ]
    out = ["| parametre | değer | buradan çıkan |", "|---|---|---|"]
    out += [f"| {a} | {b} | {c} |" for a, b, c in rows]
    return "\n".join(out)


def put(txt, name, content):
    a, b = f"<!-- gen:{name} -->", f"<!-- /gen:{name} -->"
    i, j = txt.index(a) + len(a), txt.index(b)
    return txt[:i] + "\n" + content.strip("\n") + "\n" + txt[j:]


def main():
    made = save_images()
    t = QMD.read_text(encoding="utf-8")
    for name, content in (("protokol", protocol_md()), ("genel", svg_overview()), ("sekans", svg_sequence()),
                          ("bobin", svg_coil_sum()), ("fazzaman", svg_phase_time()), ("faz", svg_phase()), ("frekans", svg_freq()),
                          ("okuma", svg_readout()),
                          ("tablo", svg_table()), ("eksen", svg_axes())):
        t = put(t, name, content)
    QMD.write_text(t, encoding="utf-8")
    print("sayılar:")
    for k, v in NUM.items():
        print(f"  {k:10s} {v:.6g}")
    lab = phantom.shepp_logan_labels(NOBJ)
    for code, name in phantom.LABEL_TISSUE.items():
        sel = lab == code
        print(f"  {name:13s} Mxy_ss={mxy512[sel].mean():.3f}  e^(-TE/T2)={np.exp(-TE/constants.TISSUES[name]['T2']):.3f}")
    print(f"  faz kodu toplamları ({GRID} × {GRID}, j = 0'a göre):", ", ".join(f"j={j}: {abs(grid_sum(j) / grid_sum(0)):.3f}" for j in (0, 1, 2)))
    print(f"  frekans kodu toplamları (j = 0, m = 0'a göre):", ", ".join(f"m={m}: {abs(grid_sum(0, m) / grid_sum(0)):.3f}" for m in (0, 1, 2)))
    print("  gerçek k-uzayı |S[0, m]| / |S[0, 0]|:", ", ".join(f"m={m}: {abs(S_clean[N // 2, N // 2 + m] / S_clean[N // 2, N // 2]):.3f}" for m in (0, 1, 2)))
    row_max = np.abs(S_clean).max(axis=1) / np.abs(S_clean).max()
    print("  satır gücü (maks |S|, göreli): j=0 1, j=±8 %.3f, j=±64 %.4f, j=±128 %.4f" % (row_max[N // 2 + 8], row_max[N // 2 + 64], row_max[0]))
    print(f"  görüntü gürültüsü σ={SIGMA_IMG}, |ρ̂| maks={mag.max():.3f}")
    print("görüntüler:", ", ".join(made))


if __name__ == "__main__":
    main()
