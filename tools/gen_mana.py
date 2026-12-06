"""Mana sayfasını (site/index.qmd: sitenin giriş sayfası) üretir.

Düzen:
  tools/gen_mana.py        slayt çerçevesi (SVG başlık, âyet bandı, canvas yuvası) ve build(): slaytların sırası,
                           başlıkları, erişilebilirlik metinleri ve âyetleri. Sıra değiştirmek = build()'de bir add() taşımak.
  tools/mana/js/<ad>.js    her slaydın hareketli görseli ayrı bir betik (ör. m0.js → canvas#mana-m0); deck.js gezinti.
                           Bir slaydın görselini değiştirmek için yalnız o dosya açılır.

Sayfa ileri/geri düğmeleriyle, ← → tuşlarıyla ve #h3 gibi doğrudan bağlantılarla gezilir; stiller tools/mana/mana.css'tedir
ve sayfaya <style> olarak gömülür (önbellekteki eski mrkit.css düzeni bozamaz). index.qmd elle düzenlenmez: bu dosyaları değiştirip yeniden çalıştır.

Kullanım:  python tools/gen_mana.py      (sonra: cd site && quarto render index.qmd)
"""
import html
import math
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
QMD = ROOT / "site" / "index.qmd"
JS_DIR = pathlib.Path(__file__).resolve().parent / "mana" / "js"   # her slaydın betiği ayrı bir .js dosyasında

W, H = 960, 600                           # slayt koordinatları
VX0, VY0, VX1, VY1 = 28, 84, 592, 446     # şekil alanı
CX0, CX1 = 616, 932                       # sağ sütun: denklem + hakikat
AR_FONT = "'Traditional Arabic','Amiri','Scheherazade New','Noto Naskh Arabic','Times New Roman',serif"
MID = ["m"]                               # o anki slaydın ok işaretçisi (id'ler sayfada tekil olmalı)


# ------------------------------------------------------------------ küçük SVG yardımcıları
def n(v):
    return f"{v:.1f}"


def esc(s):
    # yıldız &#42; olarak yazılır: check_coverage.py SVG metnindeki çıplak yıldızları sayar (pandoc vurgu tuzağı)
    return html.escape(s, quote=False).replace("*", "&#42;")


def parse(s, shift=0.0, scale=1.0, bold=False, col=None):
    """'_{..}' alt indis, '^{..}' üst indis, '!{..}' kalın, '#{..}' kalın ve vurgu renginde (var(--l-sim)).
    Parçalar: (metin, kayma, ölçek, kalın, renk)."""
    segs, buf, i = [], "", 0
    while i < len(s):
        if s[i] in "_^!#" and i + 1 < len(s) and s[i + 1] == "{":
            if buf:
                segs.append((buf, shift, scale, bold, col))
                buf = ""
            depth, j = 0, i + 1
            while True:
                if s[j] == "{":
                    depth += 1
                elif s[j] == "}":
                    depth -= 1
                    if depth == 0:
                        break
                j += 1
            inner = s[i + 2:j]
            if s[i] == "_":
                segs += parse(inner, shift + 0.28 * scale, scale * 0.72, bold, col)
            elif s[i] == "^":
                segs += parse(inner, shift - 0.42 * scale, scale * 0.72, bold, col)
            elif s[i] == "#":
                segs += parse(inner, shift, scale, True, "var(--l-sim)")
            else:
                segs += parse(inner, shift, scale, True, col)
            i = j + 1
        else:
            buf += s[i]
            i += 1
    if buf:
        segs.append((buf, shift, scale, bold, col))
    return segs


def rich(s, fs):
    out, cur = [], 0.0
    for t, sh, sc, b, c in parse(s):
        dy = (sh - cur) * fs
        cur = sh
        a = f' dy="{dy:.1f}"' if abs(dy) > 0.01 else ""
        if sc != 1.0:
            a += f' font-size="{fs * sc:.1f}"'
        if b:
            a += ' font-weight="700"'
        if c:
            a += f' fill="{c}"'
        out.append(f"<tspan{a}>{esc(t)}</tspan>" if a else esc(t))
    return "".join(out)


def width(s, fs, k=0.5):
    return sum(len(t) * k * fs * sc for t, _, sc, _, _ in parse(s))


def T(x, y, s, fs=13, anchor=None, fill="var(--ink)", weight=None, italic=False, family=None, extra=""):
    a = f'<text x="{n(x)}" y="{n(y)}" font-size="{fs}" fill="{fill}"'
    if anchor:
        a += f' text-anchor="{anchor}"'
    if weight:
        a += f' font-weight="{weight}"'
    if italic:
        a += ' font-style="italic"'
    if family:
        a += f' font-family="{family}"'
    return a + extra + f">{rich(s, fs)}</text>"


def _st(stroke, w, dash, op, arrow):
    a = f' stroke="{stroke}" stroke-width="{w}"'
    if dash:
        a += f' stroke-dasharray="{dash}"'
    if op is not None:
        a += f' stroke-opacity="{op}"'
    if arrow:
        a += f' marker-end="url(#{MID[0]})"'
    return a


def L(x1, y1, x2, y2, stroke="var(--muted)", w=1.4, dash=None, op=None, arrow=False):
    return f'<line x1="{n(x1)}" y1="{n(y1)}" x2="{n(x2)}" y2="{n(y2)}"{_st(stroke, w, dash, op, arrow)} stroke-linecap="round"/>'


def PG(pts, fill, fop=None, stroke="none", w=1):
    p = " ".join(f"{n(x)},{n(y)}" for x, y in pts)
    f = f' fill-opacity="{fop}"' if fop is not None else ""
    return f'<polygon points="{p}" fill="{fill}"{f} stroke="{stroke}" stroke-width="{w}"/>'


def R(x, y, w, h, rx=0, fill="none", stroke="none", sw=1.2, fop=None, dash=None, op=None):
    a = f'<rect x="{n(x)}" y="{n(y)}" width="{n(w)}" height="{n(h)}" rx="{rx}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"'
    if fop is not None:
        a += f' fill-opacity="{fop}"'
    if op is not None:
        a += f' stroke-opacity="{op}"'
    if dash:
        a += f' stroke-dasharray="{dash}"'
    return a + "/>"


def wrap(s, k):
    # yalnız düz boşlukta böler: bölünmez boşluk ( , ör. "2 100") satır sonunda ayrılmaz
    lines, cur = [], ""
    for w_ in [p for p in s.split(" ") if p]:
        if cur and len(cur) + 1 + len(w_) > k:
            lines.append(cur)
            cur = w_
        else:
            cur = (cur + " " + w_).strip()
    if cur:
        lines.append(cur)
    return lines


def ar_letters(s):
    return sum(1 for ch in s if not ("ً" <= ch <= "ٟ" or ch == "ٰ" or ch == " "))


# ------------------------------------------------------------------ slayt çerçevesi


def band_svg(sid, band):
    """İsimler şeridi: tıklayınca açılır/kapanır. Betik çalışınca kapalı başlar ve zeminiyle birlikte görünmez olur, yalnız
    tıklanabilir boş alan kalır (mrkit.css). Betik yoksa ya da yazdırılırken açık görünür."""
    o = []
    by, bh = 462, 118
    o.append('<g class="mana-band" role="button" tabindex="0" aria-expanded="false" '
             'aria-label="İsmi, âyeti ve Arapçasını göster ya da gizle">')
    o.append(R(28, by, 904, bh, 12, "var(--l-mana)", "var(--l-mana)", 1.4, fop=0.09))
    o.append('<g class="mana-reveal">')
    # Satırlar isim satırının taban çizgisine (nb) göre yerleşir: açıklama nb+23'ten 18.5 aralıkla, kaynak onun altında.
    # Blok şeritte dikeyde ortalanır.
    fsn = band.get("names_fs", 26)
    desc = wrap(band.get("desc", ""), band.get("desc_wrap", 74))
    ref_rel = 24 + 18.5 * len(desc)
    last_rel = ref_rel if band.get("ref") else (23 + 18.5 * (len(desc) - 1) if desc else 0)
    nb = by + bh / 2 - (last_rel + 4 - 0.75 * fsn) / 2
    o.append(T(48, nb, band["names"], fsn, weight=700))
    for k, ln in enumerate(desc):
        o.append(T(48, nb + 23 + 18.5 * k, ln, 14.5))
    if band.get("ref"):
        o.append(T(48, nb + ref_rel, band["ref"], 13, fill="var(--muted)", italic=True))
    last = nb + last_rel
    if last > by + bh - 7:
        print(f"UYARI {sid}: İsimler şeridi taştı")
    ar = band.get("ar") or []
    if ar:
        fs = band.get("ar_fs", 42)
        fs = min(fs, 320 / (0.52 * max(ar_letters(a) for a in ar)))
        lh = fs * 1.35
        y0 = by + bh / 2 - lh * (len(ar) - 1) / 2 + fs * 0.3
        for k, a in enumerate(ar):
            o.append(f'<text x="910" y="{n(y0 + k * lh)}" font-size="{fs:.1f}" text-anchor="end" fill="var(--l-mana)" '
                     f'font-family="{AR_FONT}" lang="ar">{esc(a)}</text>')
    o.append("</g></g>")          # .mana-reveal, .mana-band
    return o


SLIDES = []   # (id, kısa başlık, ilk isim) — dizin için


# ------------------------------------------------------------------ giriş: Dünya'nın manyetik alanı nasıl oluşur (hareketli)
GEO_BOX = (28, 84, 904, 496)          # canvas'ın slayttaki yeri (viewBox birimi); GEO_JS aynı 904 × 496 alanda çizer


def anim_slide(sid, short, title, aria, canvas_id, box=GEO_BOX, verse=None):
    """Numarasız, yalnız başlık ve hareketli görselden oluşan sayfa (isim, denklem, açıklama yok; görselde etkileşim
    yok). SVG yalnız çerçeveyi ve başlığı taşır; görsel, üstüne yerleşen canvas'tır (çizimi sayfanın sonundaki betik
    yapar). verse verilirse görselin altına tek satırlık bir şerit konur: diğer sayfalardaki İsimler şeridi gibi kapalı
    başlar, tıklanınca açılır ya da kapanır (aynı .mana-band davranışı). Bu sayfalar dizinde yer almaz; h1…
    bağlantılarını değiştirmez."""
    return (f'<div class="mana-slide" id="{sid}" data-title="{html.escape(short)}">\n'
            + anim_inner(sid, title, aria, canvas_id, box, verse=verse) + "\n</div>")


def hint_star(cx, cy, r=9.5):
    """Kapalı şeridin yerini gösteren beş köşeli yıldız (.mana-hint). Şerit kapalıyken hafifçe parlar; açılınca ya da
    betik yokken gizlenir (mrkit.css)."""
    pts = []
    for k in range(10):
        a = -math.pi / 2 + k * math.pi / 5
        rr = r if k % 2 == 0 else r * 0.45
        pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
    return f'<g class="mana-hint">{PG(pts, "var(--l-mana)", stroke="var(--l-mana)", w=1)}</g>'


def anim_inner(sid, title, aria, canvas_id, box, verse=None, band=None, verse_italic=True,
               verse_label="Âyeti göster ya da gizle", verse_max=350):
    """Hareketli sayfanın içi (slayt kabı hariç): SVG çerçeve + başlık + canvas; isteğe bağlı olarak başlığın sağında
    tıklanınca açılan tek satır (verse: âyet ya da İsim ve öz manası) ya da altta hakikat sayfalarındaki İsimler şeridi
    (band, band_svg ile aynı)."""
    top = 22
    x, y, w, h = box
    vh = H - top
    pos = (f"left:{100 * x / W:.4f}%;top:{100 * (y - top) / vh:.4f}%;"
           f"width:{100 * w / W:.4f}%;height:{100 * h / vh:.4f}%")
    o = ['<div class="mana-anim">',
         f'<svg viewBox="0 {top} {W} {vh}" width="100%" role="img" aria-label="{html.escape(aria)}">',
         R(1, top + 1, W - 2, vh - 2, 14, "var(--card)", "var(--line)", 1.5),
         T(28, 59, title, 23, weight=700),
         L(28, 72, 932, 72, "var(--line)", 1),
         R(x, y, w, h, 12, "#070d22")]
    if band:
        o += band_svg(sid, band)
    if verse:
        # âyet şeridi başlık satırının sağında: başlığın bittiği yerle sağ kenar arasında, tek satır, sağa yaslı
        fsv = 14 if verse_italic else 15
        bw, by, bh = min(verse_max, width(verse, fsv, 0.5) + 30), 34, 30   # şerit metne göre; en çok verse_max
        o += ['<g class="mana-band" role="button" tabindex="0" aria-expanded="false" '
              f'aria-label="{html.escape(verse_label)}">',
              R(932 - bw, by, bw, bh, 8, "var(--l-mana)", "var(--l-mana)", 1.4, fop=0.09),
              hint_star(932 - 18, by + bh / 2),   # kapalıyken görünen yıldız: "tıkla, gör"
              '<g class="mana-reveal">',
              T(932 - 10, by + bh / 2 + 5, verse, fsv, "end", "var(--ink)", italic=verse_italic),
              "</g></g>"]
    o += ["</svg>",
          f'<canvas id="{canvas_id}" aria-hidden="true" style="{pos}"></canvas>',
          "</div>"]
    return "\n".join(o)


def intro_slide():
    """Destenin ilk sayfası. Görsel (GEO_JS): kendi ekseni etrafında dönen Dünya; sıvı dış çekirdekte konveksiyon
    döngüleri (iç çekirdeğin yanında ısınan demir yükselir, dışta soğuyup çöker; dönme döngüleri hafifçe burar); Dünya
    ile aynı hızda dönen lekesiz katı iç çekirdek; Dünya ile birlikte dönen manyetik alan çizgileri."""
    return anim_slide(
        "giris", "Manyetik alan nasıl oluşur?", "Dünyada manyetik alan nasıl oluşur?",
        "Dünyada manyetik alan nasıl oluşur? Hareketli görsel: Dünya kendi ekseni etrafında döner; sıvı dış "
        "çekirdekte iç çekirdeğin yanında ısınan demir yükselir, dışta soğuyup çöker; bu döngüler Dünya ile "
        "birlikte döner ve hafifçe burulur; manyetik alan çizgileri Dünya'yı sarar.", "mana-geo")


def wind_slide():
    """İkinci sayfa. Görsel (WIND_JS): solda Güneş; Güneş rüzgârı Dünya'nın manyetik alanının önünde yayılıp
    yanlardan dolaşır (yay şoku, manyetopoz, korunan boşluk); alan gündüz tarafında sıkışır, gece tarafında kuyruğa
    çekilir; kutup bölgelerinden sızan parçacıklar kutup ışıklarını yakar."""
    return anim_slide(
        "ruzgar", "Güneş rüzgârını saptırır", "Manyetik alan Güneş rüzgârını nasıl saptırır?",
        "Manyetik alan Güneş rüzgârını nasıl saptırır? Hareketli görsel: Güneş'ten gelen yüklü parçacıklar Dünya'nın "
        "manyetik alanının önünde yavaşlar ve yanlardan dolaşır; alan gündüz tarafında sıkışır, gece tarafında uzun "
        "bir kuyruğa çekilir; kutuplardan sızan az sayıda parçacık kutup ışıklarını yakar.", "mana-wind",
        verse="“Gökyüzünü de korunmuş bir tavan yaptık.” (Enbiyâ 32)")


# ------------------------------------------------------------------ hareketli görseller (tools/mana/js)
def js(name):
    """tools/mana/js/<name>.js betiğini sayfaya gömülecek <script> öğesi olarak döndürür."""
    return "<script>\n" + (JS_DIR / f"{name}.js").read_text(encoding="utf-8") + "</script>"


GEO_JS = js("geo")
WIND_JS = js("wind")
PROTON_JS = js("proton")
MR_JS = js("mr")
M0_JS = js("m0")
FARADAY_JS = js("faraday")
REZ_JS = js("rez")
BLOCH_JS = js("bloch")
ECHO_JS = js("echo")
GRAD_JS = js("grad")
KSPACE_JS = js("kspace")
FOURIER_JS = js("fourier")
T1_JS = js("t1")
UNITY_JS = js("unity")


# ------------------------------------------------------------------ içerik
def build():
    D = []   # (kısa başlık, ilk isim, üretici(sid, kicker)); sıra = sayfa sırası, numaralar otomatik

    def add(short, first, fn):
        D.append((short, first, fn))

    m = "modules/"
    # 1. hakikat: tek hareketli görsel (PROTON_JS). Alanın oluşumu ve kalkanı önceki iki sayfada; burada yalnız
    # denizdeki ve bedendeki protonların aynı hızla yalpalaması, ω = γB_Dünya ve "saniyede ≈ 2100 tur".
    # (Eski hâli: fotoğraf v_magnetic() + sağ sütunda denklem ve altı madde.)
    # Başlığın sağında, tıklanınca açılan âyet (Saf 1); kullanıcı isteğiyle el-Mukallib yerine (2026-12-02).
    add("Protonları döndürür", "", lambda sid, kk: anim_inner(
        sid, "Manyetik alan protonları döndürür (presesyon)",
        "Manyetik alan protonları döndürür (presesyon). Hareketli görsel: denizdeki ve insan bedenindeki bütün protonlar Dünya'nın "
        "manyetik alanı etrafında aynı hızla yalpalar; yanda tek bir protonun yakın planı, ω = γB_Dünya denklemi ve "
        "saniyede yaklaşık 2100 tur. Denizde 1 milimetre küplük bir su küpü işaretli: içinde 6.7 × 10 üzeri 19 proton "
        "vardır. Âyet: Göklerdeki ve yerdeki her şey Allah'ı tespih eder (Saf 1).",
        "mana-proton", GEO_BOX,
        verse="“Göklerdeki ve yerdeki her şey Allah’ı tespih eder.” (Saf, 1)", verse_max=362))
    # 2. hakikat: tek hareketli görsel (MR_JS). MR tünelinde yatan hasta; güçlü B₀ etrafında hızla dönen protonlar;
    # sağda ω₀ = γB₀ ve Dünya (≈ 2100 tur/s) ile MR (≈ 128 milyon tur/s) karşılaştırması.
    # (Eski hâli: v_mr() şekli + sağ sütunda denklem ve beş madde.)
    add("MR daha hızlı döndürür", "", lambda sid, kk: anim_inner(
        sid, "Güçlü mıknatıs (MR) protonları daha hızlı döndürür",
        "Güçlü mıknatıs (MR) protonları daha hızlı döndürür. Hareketli görsel: MR mıknatısının tünelinde yatan "
        "hastanın bedenindeki protonlar 3 teslalık B₀ alanı etrafında çok hızlı döner; yanda ω₀ = γB₀ denklemi, "
        "Dünya'nın alanında saniyede yaklaşık 2100 tur, MR'da saniyede yaklaşık 128 milyon tur: 60 000 kat hızlı.",
        "mana-mr", GEO_BOX))
    # Faraday: tek hareketli görsel (FARADAY_JS), denklem ve esmâ yok. Kullanıcı isteğiyle MR sayfasının (4.) hemen
    # ardında. Bedenin içinde dönen M; dışarıdaki bobin, M ona dönükken parlar; ekranda dönüşle eş zamanlı gerilim (sinüs).
    add("Bobinde gerilim", "", lambda sid, kk: anim_inner(
        sid, "Dönen protonlar bobinde gerilim üretir (Faraday)",
        "Dönen protonlar bobinde gerilim üretir (Faraday). Hareketli görsel: bedenin içinde protonların toplamı olan M oku "
        "döner; dışarıdaki bobin, M ona dönükken parlar; bobine bağlı ekranda dönüşle eş zamanlı bir sinüs "
        "gerilimi akar: içerideki dönüş dışarıda gerilim olarak okunur.", "mana-faraday", GEO_BOX))
    # 3. hakikat: tek hareketli görsel (M0_JS), denklem yok. Solda doku, üstünde alıcı bobin ve kabloyla bağlı ölçü
    # aleti (ibre); sağda dokudaki küçük bölgenin büyütülmüş kesiti: ısıyla çırpınan ↑/↓ oklar, birbirini götüren
    # çiftler, "milyonda yalnız 10 fazla" ↑ ve onların toplandığı M₀ oku. Çiftler birbirini götürürken ibre sıfırda
    # titrer; M₀ büyüyünce bobin parlar, kablodan ışık akar ve ibre kalkar. (1 mm³ küp, kullanıcı isteğiyle 1. sayfaya
    # taşındı.) (Eski hâli: v_m0() şekli + denklem + dört madde.)
    add("Milyonda 10 fazlalık", "", lambda sid, kk: anim_inner(
        sid, "Milyonda 10 fazlalık ölçülebilir bir sinyal doğurur",
        "Milyonda 10 fazlalık ölçülebilir bir sinyal doğurur. Hareketli görsel: solda bir doku parçası, üstünde MR'ın "
        "alıcı bobini ve ona bağlı bir ölçü aleti. Sağda dokudaki küçük bir bölgenin büyütülmüş kesiti: ısı protonları "
        "yukarı ve aşağı çırpındırır, yukarı ve aşağı bakanlar çift çift birbirini götürür; bu sırada ölçü aletinin "
        "ibresi sıfırda kalır. Milyonda yalnız 10 fazla yukarı bakan kalır, bunlar toplanınca tek bir M0 oku olur; "
        "bobin parlar ve ibre kalkar.", "mana-m0", GEO_BOX))
    # Rezonans: tek hareketli görsel (REZ_JS), esmâ yok. İki panel: RF protonun frekansında → M sarmal çizerek 90°
    # yatırılır ve yatay düzlemde döner; RF farklı frekansta → M yalnız titrer, yatmaz.
    # (Eski hâli: v_rez() şekli + iki denklem + dört madde + el-Mücîb · el-Vehhâb.)
    add("Rezonans", "", lambda sid, kk: anim_inner(
        sid, "RF dalgası yalnız kendi frekansında protonları yatırır",
        "RF dalgası yalnız kendi frekansında protonları yatırır. Hareketli görsel: iki panelde aynı anda RF gönderilir; "
        "solda RF protonun frekansındadır ve M sarmal çizerek 90 derece yatırılır, sonra yatay düzlemde döner; "
        "sağda RF farklı frekanstadır ve M yalnız hafifçe titrer, yatmaz.", "mana-rez", GEO_BOX))
    # Bloch denklemi: tek hareketli görsel (BLOCH_JS), esmâ yok. Üstte renkli terimleriyle denklem (döndürür, söndürür,
    # toparlar); solda 90° sonrası M'nin sarmalı, M_xy (yeşil) ve M_z (turuncu) payları; sağda M_xy salınımı ve M_z eğrisi.
    # (Eski hâli: v_bloch() şekli + denklem kutusu + üç madde + el-Kayyûm · el-Müdebbir.)
    add("Bloch denklemi", "", lambda sid, kk: anim_inner(
        sid, "Bloch denklemi M'nin her anını belirler",
        "Bloch denklemi M'nin her anını belirler. Hareketli görsel: üstte Bloch denklemi; birinci terim döndürür, ikinci "
        "terim M_xy'yi söndürür, üçüncü terim M_z'yi toparlar. Solda 90 derece darbeden sonra M dönerek sarmal çizer ve "
        "yukarı döner; yatay payı M_xy kısalır, dikey payı M_z uzar. Sağda M_xy'nin sönen salınımı ve M_z'nin toparlanma "
        "eğrisi aynı anda çizilir.", "mana-bloch", GEO_BOX))
    # (T₁ gevşemesi sayfası kullanıcı isteğiyle kaldırıldı; v_t1() kullanılmıyor.)
    # Spin echo: tek hareketli görsel (ECHO_JS), denklem ve esmâ yok. Solda yatay düzlemde renkli protonlar dağılır,
    # 180° hepsini aynalar, TE'de yeniden hizalanırlar; altın toplam ok söner ve geri büyür. Sağda 90°/180° darbeleri,
    # sönen FID ve TE'deki echo, eş zamanlı imleçle. (Eski hâli: v_echo() + iki denklem + dört madde + üç İsim.)
    add("Spin echo", "", lambda sid, kk: anim_inner(
        sid, "180° darbe dağılan fazları yeniden toplar",
        "180° darbe dağılan fazları yeniden toplar. Hareketli görsel: 90 derece darbeden sonra protonlar farklı "
        "hızlarda döndükleri için yatay düzlemde yelpaze gibi dağılır ve toplam sinyal (FID) söner; 180 derece darbe "
        "hepsini aynalar, hızlılar geride kalır ve TE anında hepsi yeniden aynı yöne gelir: echo. Sağda darbeler ve "
        "sinyal eş zamanlı çizilir.", "mana-echo", GEO_BOX))
    # T₁ kontrastı: tek hareketli görsel (T1_JS), denklem ve esmâ yok. Spin echo'nun ardında, Gradient'in önünde.
    # (Eski hâli v_contrast() sayfası, SNR ve Gaye sayfaları kullanıcı isteğiyle kaldırıldı; v_contrast, v_snr, v_end
    # kullanılmıyor.)
    # RF'ten sonra dört dokunun Mz toparlanma eğrileri çizilir; kısa TR (500 ms) ve uzun TR (2000 ms) anlarında okunan
    # değerler sağdaki iki kesit görüntüsünün parlaklığını verir: kısa TR'de fark büyük, uzun TR'de küçük.
    add("Kısa TR, T₁ farkı", "", lambda sid, kk: anim_inner(
        sid, "Kısa TR, T₁ farkını parlaklık farkına çevirir",
        "Kısa TR, T₁ farkını parlaklık farkına çevirir. Hareketli görsel: RF'ten sonra yağ, beyaz cevher, gri cevher ve "
        "BOS'un boyuna mıknatıslanması farklı hızlarda toparlanır. Kısa TR'de (500 ms) okununca değerler çok farklıdır ve "
        "üstteki kesitte dokular belirgin ayrılır; uzun TR'de (2000 ms) hepsi büyük ölçüde toparlanmıştır, alttaki "
        "kesitte farklar azalır.", "mana-t1", GEO_BOX))
    # Gradient: tek hareketli görsel (GRAD_JS), denklem ve esmâ yok. Önce gradient kapalı: alan her yerde aynı,
    # protonlar aynı hızda döner, sinyaller aynı, frekans ekseninde hepsi tek noktada. Sonra açılır: alan soldan sağa
    # artar, protonlar hızlanır, sinyal frekansı artar, her biri eksende kendi yerine yayılır (frekans = konum).
    # (Eski hâli: v_grad() şekli + denklem + dört madde + el-Alîm · er-Rakîb.)
    add("Gradient kodlama", "", lambda sid, kk: anim_inner(
        sid, "Gradient her zerreye bir adres verir",
        "Gradient her zerreye bir adres verir. Hareketli görsel: önce gradient kapalıdır; her yerde alan aynıdır, "
        "kesitteki protonlar aynı hızda döner, sinyalleri aynıdır ve frekans ekseninde hepsi tek noktada toplanır, "
        "yerleri ayırt edilemez. Sonra gradient açılır; alan soldan sağa artar, protonlar soldan sağa giderek hızlanır, "
        "sinyallerinin frekansı artar ve her biri frekans ekseninde kendi yerine yayılır: her konumun kendi frekansı var.",
        "mana-grad", GEO_BOX))
    # k-uzayı: tek hareketli görsel (KSPACE_JS), denklem ve esmâ yok. Solda bir TR'nin zamanlaması (RF, Gy merdiveni,
    # Gx(−)/Gx(+), sinyal, ADC örnekleri) ve imleç; sağda k-uzayında gezen nokta ve ADC örneği alındığı anda yazılan
    # hücre. 9 TR = 9 satır, satırda 11 örnek. (Eski hâli: v_kspace() + denklem + dört madde + el-Ehad · el-Vâhid.)
    add("k-uzayı", "", lambda sid, kk: anim_inner(
        sid, "Her TR'de bir satır: Gy seçer, Gx tarar, ADC yazar",
        "Her TR'de bir satır: Gy seçer, Gx tarar, ADC yazar. Hareketli görsel: solda bir TR'nin zamanlaması, sağda "
        "k-uzayı. 1) RF protonları yatırır, k-uzayındaki nokta merkezdedir. 2) Gy bu TR'nin basamağıyla açılıp satırı "
        "seçer, aynı anda ters Gx noktayı satırın soluna götürür; ADC kapalıdır, hiçbir hücreye yazılmaz. 3) Okuma "
        "Gx'i açıkken nokta satır boyunca kayar; ADC her örnekte sinyali ölçer ve o anki hücreye yazar. 4) Gradientler "
        "kapanır; sonraki TR'de Gy bir basamak değişir ve bir üst satır yazılır. 9 TR sonunda k-uzayı dolar.",
        "mana-kspace", GEO_BOX))
    # Fourier: tek hareketli görsel (FOURIER_JS), denklem ve esmâ yok. Bir fantomun 64 × 64 k-uzayı tarayıcıda hesaplanır;
    # hücreler merkezden dışa sırayla seçilir (k ve −k birlikte), ortada seçilen hücrenin çizgi deseni, sağda o ana kadarki
    # desenlerin toplamı: bulanık lekeden keskin görüntüye. (Eski hâli: v_fourier() kare dalga + denklem + üç madde +
    # el-Muhavvil.)
    add("Fourier", "", lambda sid, kk: anim_inner(
        sid, "Her k-hücresi bir desen; desenlerin toplamı görüntüdür",
        "Her k-hücresi bir desen; desenlerin toplamı görüntüdür. Hareketli görsel: solda k-uzayı; hücreler merkezden "
        "dışa doğru sırayla seçilir. Ortada seçilen hücrenin çizgi deseni; yönü ve sıklığı hücrenin yerinden gelir. Sağda "
        "o ana kadar eklenen desenlerin toplamı: önce bulanık bir leke, ince desenler eklendikçe keskin bir kesit "
        "görüntüsü belirir.", "mana-fourier", GEO_BOX))
    # Son sayfa: tek hareketli görsel (UNITY_JS), denklem ve esmâ yok. Zincirin altı aşaması küçük hareketli kutularda
    # (proton, milyonda 10, RF, bobin, gradient, k-uzayı), hepsi aynı anda etkin; sonda tek görüntü hep görünür;
    # altta her aşamanın ilmi (Kuantum, Termodinamik, Dinamik, Elektromanyetizma, Sinyal işleme).
    # Başlığın sağında, tıklanınca açılan âyet (Fussilet 53); kullanıcı isteğiyle (2026-12-02).
    add("Beş ilim, tek görüntü", "", lambda sid, kk: anim_inner(
        sid, "Beş ayrı ilim tek bir görüntüde buluşur",
        "Beş ayrı ilim tek bir görüntüde buluşur. Hareketli görsel: zincirin altı aşaması soldan sağa dizilidir: proton "
        "döner (Kuantum), milyonda 10 fazlalık (Termodinamik), RF yatırır (Dinamik), bobinde sinyal ve gradient adresi "
        "(Elektromanyetizma), k-uzayı dolar (Sinyal işleme). Bütün aşamalar aynı anda çalışır; zincirin sonunda tek bir "
        "kesit görüntüsü durur. Âyet: Onlara ufuklarda ve kendi nefislerinde âyetlerimizi göstereceğiz (Fussilet 53).",
        "mana-unity", GEO_BOX,
        verse="“Onlara ufuklarda ve kendi nefislerinde âyetlerimizi göstereceğiz.” (Fussilet, 53)", verse_max=490))
    # numaralar: h1…hN hakikatler (Gaye ve dizin sayfası kaldırıldı). Hareketli iki giriş sayfası (#giris,
    # #ruzgar) numarasızdır ve dizinde yer almaz; deste onlarla açılır, h1… bağlantıları değişmez.
    nh = len(D)
    SLIDES.extend((f"h{k}", short, first) for k, (short, first, _) in enumerate(D, start=1))
    out = [intro_slide(), wind_slide()]
    for k, (short, _, fn) in enumerate(D, start=1):
        sid = f"h{k}"
        MID[0] = f"e{sid}"
        out.append(f'<div class="mana-slide" id="{sid}" data-title="{html.escape(short)}">\n'
                   f'{fn(sid, f"HAKİKAT {k} / {nh}")}\n</div>')
    return out


JS = js("deck")
CSS = "<style>\n" + (JS_DIR.parent / "mana.css").read_text(encoding="utf-8") + "</style>"   # deste stilleri sayfanın içinde


def main():
    slides = build()
    page = [
        "---",
        'pagetitle: "Mana"',    # yalnız sekme adı ve arama; sayfada başlık bloğu yok
        "aliases:",             # eski adres (esma.html) bu sayfaya yönlenir
        "  - esma.html",
        "---",
        "",
        "<!-- Bu sayfa tools/gen_mana.py ile üretilir; elle düzenleme. Metni ya da şekli betikte değiştir, yeniden çalıştır. -->",
        "",
        "```{=html}",
        CSS,
        '<div class="mana-deck" id="mana-deck">',
        "\n".join(slides),
        '<div class="mana-bar">',
        '<button type="button" class="mana-btn mana-prev" aria-label="Önceki sayfa">← Önceki</button>',
        '<div class="mana-mid"><span class="mana-count">1 / 15</span></div>',
        '<button type="button" class="mana-btn mana-next" aria-label="Sonraki sayfa">Sonraki →</button>',
        "</div>",
        "</div>",
        JS,
        GEO_JS,
        WIND_JS,
        PROTON_JS,
        MR_JS,
        M0_JS,
        FARADAY_JS,
        REZ_JS,
        BLOCH_JS,
        ECHO_JS,
        GRAD_JS,
        KSPACE_JS,
        FOURIER_JS,
        T1_JS,
        UNITY_JS,
        "```",
        "",
    ]
    QMD.write_text("\n".join(page), encoding="utf-8", newline="\n")
    print(f"{QMD.relative_to(ROOT)} yazıldı: {len(slides)} sayfa")


if __name__ == "__main__":
    main()
