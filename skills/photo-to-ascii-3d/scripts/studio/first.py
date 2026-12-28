"""The first version of a project, from the photo on: taking the photo in, and what the user said about it.

    FOLDER/.studio/new/ID/    a photo that was chosen but not started yet (photo.jpg, about.json); thrown away after a day
    FOLDER/NAME/photo/        the photo of a project that was started here
    FOLDER/NAME/out/studio/first.json   what was asked and said, in order; entries are only ever added (studio)

The copy kept is upright, in sRGB, not larger than needed, and carries nothing but its pixels: no place, no camera, no date.
"""
import io
import json
import re
import secrets
import shutil
import time
from pathlib import Path

from studio import manifest, notes, session

MOST = 40 * 1024 * 1024                                 # bytes of a photo
SIDES = (200, 4096)                                     # pixels: the shorter side at least, the longer one of the copy at most
PIXELS = 120_000_000                                    # more than any camera; larger ones are made to fill the memory
KINDS = ("JPEG", "PNG", "WEBP")
DAY = 24 * 60 * 60


class FirstError(Exception):
    def __init__(self, code, detail=""):
        super().__init__(f"{code}: {detail}" if detail else code)
        self.code, self.detail = code, detail


# ---------------------------------------------------------------- the photo

def clean(data, least=SIDES[0]):
    """The bytes of a photo -> (bytes of the copy, "jpg" or "png"). least: pixels the shorter side needs"""
    from PIL import Image, ImageCms, ImageOps
    try:
        with Image.open(io.BytesIO(data), formats=KINDS) as im:
            if im.width * im.height > PIXELS:
                raise FirstError("photo-large")
            if min(im.size) < least:
                raise FirstError("photo-small", f"{im.width} x {im.height}")
            im.load()
            profile, clear = im.info.get("icc_profile"), im.has_transparency_data
            im = ImageOps.exif_transpose(im)
            if profile and im.mode in ("RGB", "RGBA", "L", "CMYK"):
                try:                                    # phones write wider colours than the renderer knows
                    im = ImageCms.profileToProfile(im, ImageCms.ImageCmsProfile(io.BytesIO(profile)), ImageCms.createProfile("sRGB"), outputMode="RGBA" if im.mode == "RGBA" else "RGB")
                except (ImageCms.PyCMSError, OSError, ValueError):
                    pass
            im = im.convert("RGBA" if clear else "RGB")
            im.thumbnail((SIDES[1], SIDES[1]), Image.LANCZOS)
            bare, out = Image.new(im.mode, im.size), io.BytesIO()      # what the file said beside its pixels stays behind
            bare.paste(im)
            bare.save(out, *(("PNG",) if clear else ("JPEG",)), **({} if clear else {"quality": 95, "subsampling": 0}))
            return out.getvalue(), "png" if clear else "jpg"
    except FirstError:
        raise
    except Exception as e:                              # a broken file fails in many ways
        raise FirstError("photo-bad") from e


def _waiting(folder):
    return Path(folder) / notes.SIGNS / "new"


def _draft(folder, n):
    d = _waiting(folder) / n if isinstance(n, str) and re.fullmatch(r"[0-9a-f]{12}", n) else None
    if not d or not (d / "about.json").is_file():
        raise FirstError("no-photo")
    return d, json.loads((d / "about.json").read_text(encoding="utf-8"))


def take(folder, data, name):
    """A chosen photo -> its id. It becomes a project with `start`."""
    data, kind = clean(data)
    for d in _waiting(folder).glob("*"):
        if d.is_dir() and time.time() - d.stat().st_mtime > DAY:
            shutil.rmtree(d, ignore_errors=True)
    n = secrets.token_hex(6)
    d = _waiting(folder) / n
    d.mkdir(parents=True)
    (d / f"photo.{kind}").write_bytes(data)
    session.write_atomic(d / "about.json", json.dumps({"name": str(name)[:200], "photo": f"photo.{kind}"}, ensure_ascii=False))
    return n


def _sent(p):
    return p.read_bytes(), "image/png" if p.suffix == ".png" else "image/jpeg"


def picture(folder, n):
    d, about = _draft(folder, n)
    return _sent(d / about["photo"])


def begun(home):
    """The photo of a started project, for the page."""
    p = photo(home)
    if not p:
        raise FirstError("no-photo")
    return _sent(p)


def _name(folder, wanted):
    """A name for the new folder, after the file, that is not taken yet."""
    stem = re.sub(r"[^\w\- ]+", " ", re.sub(r"\.[^.]*$", "", re.split(r"[\\/]", wanted)[-1]))
    stem = re.sub(r"\s+", "-", stem.strip(" -_"))[:40].rstrip("-") or "project"
    if re.fullmatch(r"(?i)con|prn|aux|nul|com\d|lpt\d", stem):      # not a file name on Windows
        stem += "-1"
    n, name = 1, stem
    while (Path(folder) / name).exists():
        n, name = n + 1, f"{stem}-{n + 1}"
    return name


def start(folder, n, wish):
    """The user pressed "Start": the photo becomes a project. -> its name. The event comes last: it is what wakes the agent."""
    if not isinstance(wish, str) or len(wish) > 4000:
        raise FirstError("bad-request", "wish")
    d, about = _draft(folder, n)
    name = _name(folder, about["name"])
    home = Path(folder) / name
    home.mkdir()
    try:
        (home / "photo").mkdir()
        try:
            (d / about["photo"]).replace(home / "photo" / about["photo"])
        except FileNotFoundError:                       # pressed twice
            raise FirstError("no-photo") from None
        out = home / "out"
        (out / "studio").mkdir(parents=True)
        add(out, {"kind": "photo", "photo": f"photo/{about['photo']}", "wish": wish.strip()})
    except BaseException:
        shutil.rmtree(home, ignore_errors=True)
        raise
    session.record(out, {"event": "photo"})
    shutil.rmtree(d, ignore_errors=True)
    return name


# ---------------------------------------------------------------- the record

def _file(home):
    return Path(home) / "out" / "studio" / "first.json"


def entries(home):
    try:
        got = json.loads(_file(home).read_text(encoding="utf-8"))["entries"]
        return got if isinstance(got, list) else []
    except (OSError, ValueError, KeyError, TypeError):
        return []


def add(out, entry):
    p = Path(out) / "studio" / "first.json"
    session.write_atomic(p, json.dumps({"entries": [*entries(Path(out).parent), {**entry, "time": round(time.time(), 1)}]}, ensure_ascii=False, indent=2) + "\n")


def photo(home):
    """The photo of a project that was started here, or None."""
    for e in entries(home):
        p = e.get("kind") == "photo" and (Path(home) / e["photo"])
        if p and p.is_file():
            return p
    return None


def going(home):
    """Whether this project was started from a photo here and has no scene to open yet."""
    if not _file(home).is_file():
        return False
    try:
        manifest.load(Path(home) / "studio.json")
        return False
    except manifest.ManifestError:
        return True


def busy(home):
    """Whether the agent is at it: it took the photo or the last answer, and no question waits for the user."""
    from studio import ask
    return _taken(Path(home) / "out") and not ask.pending(home)


def _taken(out):
    """What the user adds while it works does not stop the work, so that does not count."""
    return all(e.get("event") == "wish" for e in session.events(out)[session.seen(out):])


def wish(home, text):
    """Something the user adds while the scene is being made."""
    if not isinstance(text, str) or not text.strip() or len(text) > 4000 or not going(home):
        raise FirstError("bad-request", "wish")
    add(Path(home) / "out", {"kind": "wish", "text": text.strip()})
    session.record(Path(home) / "out", {"event": "wish", "text": text.strip()})


def state(home, listening):
    """For the page. read: the agent has taken what the user sent last. ask: the question that waits for the user."""
    from studio import ask
    out, now = Path(home) / "out", ask.pending(home)
    return {"record": ask.record(home), "ask": now and {**now[1], "id": now[0]}, "title": ask.title(home), "read": _taken(out), "path": ask.way(home), "listening": listening, "going": going(home)}


def told(home, event):
    """What studio-wait prints about the photo."""
    e = next((e for e in entries(home) if e.get("kind") == "photo"), {})
    return {**event, "photo": str(Path(home) / e.get("photo", "")), "wish": e.get("wish", ""), "folder": str(home)}
