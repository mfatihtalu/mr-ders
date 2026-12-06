"""curriculum.json ile site/modules/*.qmd ve notebooks/*.ipynb'nin tutarlılığını denetler.

Adım yapısı: her modül bir aşamadır (şeritte tek `class="on"` aşama, bir "**Girdi:** … **Çıktı:** …" satırı);
adımlar 001'den başlayıp ardışık gider; katman kutuları (Sezgi/Fizik/…), quiz kutuları, "Bu modülde" paragrafı ve "Sonraki modül" bölümü yoktur.
"""
import json, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
c = json.load(open(ROOT / "curriculum/curriculum.json", encoding="utf-8"))
problems = []


def bad(kind, msg):
    problems.append(f"{kind}: {msg}")


# --- curriculum.json kendi içinde ---
ids = [s["id"] for m in c["modules"] for s in m["steps"]]
if ids != list(range(1, len(ids) + 1)):
    bad("NUMARA", "adım numaraları 1'den başlayıp ardışık gitmiyor")
if c.get("total_steps") != len(ids):
    bad("NUMARA", f"total_steps = {c.get('total_steps')}, gerçek adım sayısı {len(ids)}")
part_mods = sorted(mid for p in c["parts"] for mid in p["modules"])
if part_mods != sorted(m["id"] for m in c["modules"]):
    bad("BÖLÜM", "parts listesindeki modüller modül listesiyle örtüşmüyor")

# --- modül dosyaları ---
for m in c["modules"]:
    f = ROOT / "site" / m["file"]
    if not f.exists():
        bad("EKSİK DOSYA", m["file"]); continue
    txt = f.read_text(encoding="utf-8")
    a, b = m["step_range"]
    rng = f"Adımlar {a:03d}–{b:03d}" if a != b else f"Adım {a:03d}"
    if f'subtitle: "{rng} · Bölüm {m["part"]}"' not in txt:
        bad("ALT BAŞLIK", f'{m["file"]}: "{rng} · Bölüm {m["part"]}" bekleniyor')
    if txt.count('class="on"') != 1 or "::: {.chain}" not in txt:
        bad("ŞERİT", f'{m["file"]}: aşama şeridinde tek bir class="on" olmalı')
    if not re.search(r"^\*\*Girdi:\*\* .+ \*\*Çıktı:\*\* .+$", txt, flags=re.M):
        bad("GİRDİ/ÇIKTI", m["file"])
    for pat, name in ((r"\.layer \.", "katman kutusu"), (r'class="quiz"', "quiz kutusu"), (r"\*\*Bu modülde:\*\*", "'Bu modülde' paragrafı"),
                      (r"^## Sonraki modül", "'Sonraki modül' bölümü (sayfa gezintisini Quarto üretir)")):
        if re.search(pat, txt, flags=re.M):
            bad("ESKİ YAPI", f'{m["file"]}: {name} var')
    found = [int(x) for x in re.findall(r'<span class="stepno">(\d{3})</span>', txt)]
    if found != [s["id"] for s in m["steps"]]:
        bad("ADIM LİSTESİ", f'{m["file"]}: dosyada {found}, haritada {[s["id"] for s in m["steps"]]}')
    for s in m["steps"]:
        sid = f"s{s['id']:03d}"
        hm = re.search(r'### <span class="stepno">%03d</span> (.*?) \{#%s\}' % (s["id"], sid), txt)
        if not hm:
            bad("EKSİK ADIM", f'{sid} ({m["file"]})'); continue
        if hm.group(1).replace("\\*", "*") != s["text"]:
            bad("BAŞLIK FARKLI", f'{sid}: dosyada "{hm.group(1)}", haritada "{s["text"]}"')
    nb = ROOT / m["notebook"]
    if not nb.exists():
        bad("EKSİK DEFTER", m["notebook"])
    else:
        first = json.loads(nb.read_text(encoding="utf-8"))["cells"][0]["source"]
        first = "".join(first) if isinstance(first, list) else first
        if f"adımlar {a:03d}–{b:03d}" not in first:
            bad("DEFTER", f'{m["notebook"]}: ilk hücrede "adımlar {a:03d}–{b:03d}" yok')

# --- bağlantılar: (dosya.qmd#sNNN) hedefleri var mı ---
anchors = {}
for f in (ROOT / "site" / "modules").glob("*.qmd"):
    anchors[f.name] = set(re.findall(r"\{#(s\d{3})\}", f.read_text(encoding="utf-8")))
for f in sorted((ROOT / "site").rglob("*.qmd")):
    if "_site" in f.parts:
        continue
    for fn, a_ in re.findall(r"\((?:modules/)?(m\d\d-[a-z0-9-]+\.qmd)#(s\d{3})\)", f.read_text(encoding="utf-8")):
        if a_ not in anchors.get(fn, set()):
            bad("KIRIK BAĞLANTI", f"{f.relative_to(ROOT)} -> {fn}#{a_}")

# --- SVG içinde boş satır: pandoc ham HTML bloğunu boş satırda kapatır, görsel bölünür ---
# --- SVG <text> içinde çıplak yıldız: iki yıldız pandoc'ta vurgu çifti olur; &#42; kullan ---
for f in sorted((ROOT / "site").rglob("*.qmd")):
    if "_site" in f.parts:
        continue
    t = f.read_text(encoding="utf-8")
    for m in re.finditer(r"<svg\b.*?</svg>", t, re.S):
        line = t[:m.start()].count("\n") + 1
        if re.search(r"\n[ \t]*\n", m.group(0)):
            bad("SVG'DE BOŞ SATIR", f"{f.relative_to(ROOT)}:{line} (boş satırları kaldır)")
        stars = sum(tx.group(1).count("*") for tx in re.finditer(r"<text[^>]*>([^<]*)</text>", m.group(0)))
        if stars >= 2:
            bad(f"SVG METNİNDE {stars} YILDIZ", f"{f.relative_to(ROOT)}:{line} (&#42; kullan)")

for p in problems:
    print(p)
print(f"{len(c['modules'])} modül, {len(ids)} adım kontrol edildi, {len(problems)} sorun.")
sys.exit(1 if problems else 0)
