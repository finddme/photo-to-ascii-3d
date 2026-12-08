"""Contact sheets to look at before showing anything.

    sheet FRAMES_DIR --out sheet.png [--frames 1,60,120] [--cols 4] [--width 450]
    sheet --compare PHOTO CHECK.png --out compare.png      photo | render from the photo's viewpoint | 50% blend
    sheet --passes PASSES_DIR --out color.png              Blender's own color render of each pass file, before
                                                           the character grid: judge shape and proportion here
    sheet --level CLAY.png                                 rescale a grey clay still in place so its bright
                                                           end sits near white (used by `run.py check`)
"""
import argparse
from pathlib import Path

import numpy as np
from PIL import Image


def main(argv=None):
    ap = argparse.ArgumentParser(prog="sheet")
    ap.add_argument("frames", nargs="?")
    ap.add_argument("--out")
    ap.add_argument("--level")
    ap.add_argument("--frames", dest="only", default="")
    ap.add_argument("--cols", type=int, default=4)
    ap.add_argument("--width", type=int, default=450)
    ap.add_argument("--compare", nargs=2, metavar=("PHOTO", "CHECK"))
    ap.add_argument("--passes")
    a = ap.parse_args(argv)
    if a.level:
        g = np.asarray(Image.open(a.level).convert("RGB"), np.float32)
        top = max(np.percentile(g.mean(2), 99.5), 1.0)
        Image.fromarray(np.clip(g * (235 / top), 0, 255).astype(np.uint8)).save(a.level)
        return
    if not a.out:
        ap.error("--out is required")
    ims = None
    if a.passes:
        from .convert import load
        ims = []
        for f in sorted(Path(a.passes).glob("*.exr")):
            rgb = np.asarray(load(f)["Combined"], np.float32)[..., :3]
            ims.append(Image.fromarray((np.clip(rgb, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)))
        if not ims:
            raise SystemExit(f"{a.passes}: no pass files found")
    if a.compare:
        photo, check = (Image.open(p).convert("RGB") for p in a.compare)
        check = check.resize(photo.size)
        s = Image.new("RGB", (photo.width * 3, photo.height))
        for i, im in enumerate((photo, check, Image.blend(photo, check, 0.5))):
            s.paste(im, (photo.width * i, 0))
    else:
        if ims is None:
            files = sorted(Path(a.frames).glob("*.png"))
            if a.only:
                want = {int(v) for v in a.only.split(",")}
                files = [f for f in files if int(f.stem) in want]
            if not files:
                raise SystemExit(f"{a.frames}: no frames found")
            ims = [Image.open(f).convert("RGB") for f in files]
        h = round(a.width * ims[0].height / ims[0].width)
        rows = (len(ims) + a.cols - 1) // a.cols
        s = Image.new("RGB", (a.width * min(a.cols, len(ims)), h * rows))
        for i, im in enumerate(ims):
            s.paste(im.resize((a.width, h)), (a.width * (i % a.cols), h * (i // a.cols)))
    Path(a.out).parent.mkdir(parents=True, exist_ok=True)
    s.save(a.out)
    print(a.out)


if __name__ == "__main__":
    main()
