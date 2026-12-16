"""Prepara marcadores locales. Las ilustraciones externas son opcionales."""
from pathlib import Path
import argparse
import json
from io import BytesIO
from urllib.request import Request, urlopen
from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).resolve().parents[1]
art = root / "frontend" / "public" / "art"
sources = json.loads((art / "sources.json").read_text(encoding="utf-8"))
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--descargar", action="store_true", help="Obtener las referencias externas si se cuenta con autorización.")
args = parser.parse_args()

def placeholder(key, dest):
    image = Image.new("RGB", (800, 800), "#25221f")
    d = ImageDraw.Draw(image)
    d.rectangle((32, 32, 768, 768), outline="#8e795b", width=3)
    d.rectangle((48, 48, 752, 752), outline="#514338", width=1)
    d.polygon([(400, 130), (625, 400), (400, 670), (175, 400)], outline="#8e795b", width=4)
    d.ellipse((310, 310, 490, 490), outline="#b79f77", width=5)
    d.line((400, 340, 400, 460), fill="#b79f77", width=6)
    d.line((340, 400, 460, 400), fill="#b79f77", width=6)
    font = ImageFont.load_default(size=28)
    d.text((400, 710), key.upper(), anchor="mm", font=font, fill="#e4d5bb")
    image.save(dest, "WEBP", quality=85)

for key, url in sources.items():
    dest = art / (key + ".webp")
    if dest.exists() and not args.descargar:
        continue
    if args.descargar:
        try:
            req = Request(url, headers={"User-Agent": "Mozilla/5.0"})
            with urlopen(req, timeout=20) as response:
                img = Image.open(BytesIO(response.read())).convert("RGB")
            img.thumbnail((1400, 1400))
            img.save(dest, "WEBP", quality=88)
            print(key, "referencia obtenida")
            continue
        except Exception as exc:
            print(key, "no disponible:", exc)
            if dest.exists():
                continue
    placeholder(key, dest)
    print(key, "marcador creado")
