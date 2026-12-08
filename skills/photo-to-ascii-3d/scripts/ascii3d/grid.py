"""Enlarge a photo and draw a labelled pixel grid on it, so positions can be read as numbers.

    grid PHOTO --out DIR [--step 50] [--scale 2] [--split 2]

Writes <name>-grid.png and, with --split N, N horizontal bands (<name>-grid-1.png ...) for closer reading.
Labels are in the photo's own pixel coordinates.
"""
import argparse
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

FONT = str(Path(__file__).resolve().parents[2] / "assets" / "fonts" / "DejaVuSansMono-Bold.ttf")


def main(argv=None):
    ap = argparse.ArgumentParser(prog="grid")
    ap.add_argument("photo")
    ap.add_argument("--out", required=True)
    ap.add_argument("--step", type=int, default=50)
    ap.add_argument("--scale", type=float, default=2.0)
    ap.add_argument("--split", type=int, default=2)
    a = ap.parse_args(argv)
    src = Image.open(a.photo).convert("RGB")
    k = a.scale
    im = src.resize((round(src.width * k), round(src.height * k)), Image.LANCZOS)
    d = ImageDraw.Draw(im)
    font = ImageFont.truetype(FONT, 13)
    for x in range(0, src.width, a.step):
        major = x % (a.step * 2) == 0
        d.line([(x * k, 0), (x * k, im.height)], fill=(0, 255, 90) if major else (0, 150, 60), width=1)
        if major:
            for y in range(0, src.height, a.step * 4):
                d.text((x * k + 2, y * k + 2), str(x), fill=(0, 255, 90), font=font, stroke_width=2, stroke_fill=(0, 0, 0))
    for y in range(0, src.height, a.step):
        major = y % (a.step * 2) == 0
        d.line([(0, y * k), (im.width, y * k)], fill=(0, 255, 90) if major else (0, 150, 60), width=1)
        if major:
            for x in range(0, src.width, a.step * 4):
                d.text((x * k + 2, y * k + 16), str(y), fill=(255, 230, 0), font=font, stroke_width=2, stroke_fill=(0, 0, 0))
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    name = Path(a.photo).stem
    im.save(out / f"{name}-grid.png")
    print(out / f"{name}-grid.png", f"photo {src.width}x{src.height}, x labels green, y labels yellow")
    if a.split > 1:
        band = im.height // a.split
        for i in range(a.split):
            im.crop((0, i * band, im.width, min(im.height, (i + 1) * band + 20))).save(out / f"{name}-grid-{i + 1}.png")
            print(out / f"{name}-grid-{i + 1}.png")


if __name__ == "__main__":
    main()
