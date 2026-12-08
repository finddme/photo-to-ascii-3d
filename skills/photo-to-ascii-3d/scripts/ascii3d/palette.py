"""Pick scene colors from the photo: for each named region, the mean of its brightest-and-most-saturated
quarter of pixels. (Brightness alone picks blown-out pixels and the color washes out.)

    palette PHOTO REGIONS.json --out DIR

REGIONS.json: {"name": [x0, y0, x1, y1], ...} in photo pixels. Writes palette.json (sRGB 0..1, largest
channel scaled to 1) and palette.png (swatches to look at).
"""
import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw


def main(argv=None):
    ap = argparse.ArgumentParser(prog="palette")
    ap.add_argument("photo")
    ap.add_argument("regions")
    ap.add_argument("--out", required=True)
    a = ap.parse_args(argv)
    im = np.asarray(Image.open(a.photo).convert("RGB"), np.float32) / 255
    result = {}
    for name, (x0, y0, x1, y1) in json.loads(Path(a.regions).read_text()).items():
        px = im[y0:y1, x0:x1].reshape(-1, 3)
        if not len(px):
            raise SystemExit(f"{a.regions}: region '{name}' is empty or outside the photo")
        v = px.max(1)
        score = v * (v - px.min(1)) / np.maximum(v, 1e-6) ** 0.5
        c = px[score >= np.quantile(score, 0.75)].mean(0)
        result[name] = [round(float(k), 3) for k in c / max(c.max(), 1e-6)]
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    (out / "palette.json").write_text(json.dumps(result, indent=1))
    sw = Image.new("RGB", (220, 26 * len(result)), "black")
    d = ImageDraw.Draw(sw)
    for i, (name, c) in enumerate(result.items()):
        d.rectangle([0, 26 * i, 60, 26 * i + 24], fill=tuple(int(k * 255) for k in c))
        d.text((68, 26 * i + 6), name, fill="white")
    sw.save(out / "palette.png")
    print(out / "palette.json")


if __name__ == "__main__":
    main()
