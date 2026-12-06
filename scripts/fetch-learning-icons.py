"""Descarga los iconos 3D de las tarjetas de Aprendizaje (spec 018).

Fuente: Fluent Emoji de Microsoft (https://github.com/microsoft/fluentui-emoji), licencia MIT.
Convierte cada PNG a WebP de 256 px y los guarda en apps/web/public/learning/.

Uso (desde la raíz):  python scripts/fetch-learning-icons.py
Requiere Pillow (pip install pillow). Solo hace falta para regenerar los iconos.
"""
import io
import sys
import urllib.parse
import urllib.request
from pathlib import Path

from PIL import Image

BASE = "https://raw.githubusercontent.com/microsoft/fluentui-emoji/main"
OUT = Path(__file__).resolve().parent.parent / "apps" / "web" / "public" / "learning"

# nombre de archivo local -> carpeta en el repositorio de Microsoft
ICONS = {
    # categorías
    "robot": "Robot",
    "gem-stone": "Gem stone",
    "high-voltage": "High voltage",
    "clapper-board": "Clapper board",
    "mobile-phone": "Mobile phone",
    "graduation-cap": "Graduation cap",
    "studio-microphone": "Studio microphone",
    "books": "Books",
    # tipos de fuente
    "play-button": "Play button",
    "musical-note": "Musical note",
    "camera": "Camera",
    "open-book": "Open book",
    "newspaper": "Newspaper",
    "closed-book": "Closed book",
    "memo": "Memo",
}


def fetch(folder: str) -> bytes:
    slug = folder.lower().replace(" ", "_")
    path = f"assets/{folder}/3D/{slug}_3d.png"
    url = f"{BASE}/{urllib.parse.quote(path)}"
    with urllib.request.urlopen(url, timeout=30) as res:  # noqa: S310 (URL fija de GitHub)
        return res.read()


def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    failed = []
    for name, folder in ICONS.items():
        try:
            img = Image.open(io.BytesIO(fetch(folder))).convert("RGBA")
            img.thumbnail((256, 256))
            target = OUT / f"{name}.webp"
            img.save(target, "WEBP", quality=88, method=6)
            print(f"ok   {name:20s} {target.stat().st_size / 1024:5.1f} KB")
        except Exception as exc:  # noqa: BLE001
            failed.append(name)
            print(f"FAIL {name:20s} {exc}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
