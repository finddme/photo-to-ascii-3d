"""The pictures the page plays as a preview of the motion, kept so that each is drawn once:

    out/studio/motion/<what it shows>/0001.jpg ...

What it shows is a hash of the scene, the values and the camera, so a folder never goes out of date; the oldest go.
"""
import hashlib
import json
import shutil
import threading
from pathlib import Path

KEPT = 16                                               # folders


def home(out):
    return Path(out) / "studio" / "motion"


def place(out, what, frame):
    return home(out) / hashlib.sha256(json.dumps(what, sort_keys=True).encode()).hexdigest()[:20] / f"{frame:04d}.jpg"


def keep(out, p, data):
    if not p.parent.is_dir():
        p.parent.mkdir(parents=True, exist_ok=True)
        for old in sorted((d for d in home(out).iterdir() if d.is_dir()), key=lambda d: d.stat().st_mtime)[:-KEPT]:
            shutil.rmtree(old, ignore_errors=True)
    tmp = p.with_suffix(f".{threading.get_ident()}.part")      # several are made at the same time
    tmp.write_bytes(data)
    tmp.replace(p)
