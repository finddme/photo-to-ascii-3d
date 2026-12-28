"""Pictures the user adds to a message in the chat, as an example of what they mean (a typeface, a shape, a mood).

    out/studio/given/ID.jpg         added on the page but not sent yet; thrown away after a day
    out/studio/notes/0001/given/1.jpg   sent with a message about request 1, numbered over the whole talk

Like the photo of a project (first.py), the copy carries nothing but its pixels.
"""
import io
import re
import secrets
import time
from pathlib import Path

LEAST, MOST = 24, 4                                     # pixels of the shorter side; pictures with one message
DAY = 24 * 60 * 60


class GivenError(Exception):
    def __init__(self, code, detail=""):
        super().__init__(f"{code}: {detail}" if detail else code)
        self.code, self.detail = code, detail


def _home(out):
    return Path(out) / "studio" / "given"


def _solid(data):
    """A clear background is filled, light behind dark things and dark behind light ones: letters without one could not be read."""
    import numpy as np
    from PIL import Image
    im = Image.open(io.BytesIO(data)).convert("RGBA")
    a = np.asarray(im, np.float32)
    seen = a[..., 3:] / 255
    light = float((a[..., :3].mean(-1, keepdims=True) * seen).sum() / max(1, seen.sum()))
    back = Image.new("RGBA", im.size, (24, 24, 24, 255) if light > 127 else (255, 255, 255, 255))
    buf = io.BytesIO()
    Image.alpha_composite(back, im).convert("RGB").save(buf, "JPEG", quality=95, subsampling=0)
    return buf.getvalue()


def take(out, data):
    """An added picture -> its id, for `claim`."""
    from studio import first                            # not above: first needs notes, and notes needs this file
    data, kind = first.clean(data, LEAST)
    home = _home(out)
    home.mkdir(parents=True, exist_ok=True)
    for p in home.glob("*.jpg"):
        if time.time() - p.stat().st_mtime > DAY:
            p.unlink(missing_ok=True)
    n = secrets.token_hex(6)
    (home / f"{n}.jpg").write_bytes(_solid(data) if kind == "png" else data)
    return n


def claim(out, ids):
    """The files behind the ids of a message, all of them or GivenError."""
    if ids is None:
        return []
    if not isinstance(ids, list) or len(ids) > MOST or len(set(map(str, ids))) != len(ids):
        raise GivenError("bad-request", "given")
    files = [_home(out) / f"{n}.jpg" if isinstance(n, str) and re.fullmatch(r"[0-9a-f]{12}", n) else None for n in ids]
    if not all(p and p.is_file() for p in files):
        raise GivenError("given-gone")
    return files


def keep(d, files):
    """Into the folder d of a request -> their numbers there."""
    home, got = d / "given", []
    if files:
        home.mkdir(exist_ok=True)
    for p in files:
        k = 1 + sum(1 for _ in home.glob("*.jpg"))
        p.replace(home / f"{k}.jpg")
        got.append(k)
    return got


def path(d, k):
    return d / "given" / f"{k}.jpg"
