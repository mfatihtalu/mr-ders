"""pytest ayarları: proje kökünü sys.path'e ekler (mrlab kurulmadan da çalışsın)."""
import sys
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))
