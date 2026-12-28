"""A folder with several projects: what the home page and the project menu show of each.

A project is a direct subfolder with a studio.json, or one that was started here from a photo (first.py). Nothing deeper and nothing elsewhere is looked at. The folder itself
gets one hidden subfolder, `.studio`, with the signs of life of the studio and of the agent (notes.py)."""
import io
import json
import threading
import time
from pathlib import Path

from studio import ask, done, film, first, manifest, notes, room, session

PLACES = ("frames", "test/frames", "previz/frames")     # where run.py puts finished ASCII pictures
CHANGES = ("save", "applied", "undone", "version")
HEIGHT, KEPT = 640, 60                                  # of a cover; covers kept in memory
_covers, _sizes, _lock = {}, {}, threading.Lock()


class ShelfError(Exception):
    def __init__(self, code, detail=""):
        super().__init__(f"{code}: {detail}" if detail else code)
        self.code, self.detail = code, detail


def root(path):
    """The folder of projects that `path` names, or None when it is one project (a studio.json, or the folder that has one)."""
    path = Path(path).resolve()
    return path if path.is_dir() and not (path / "studio.json").is_file() else None


def signs(folder):
    return Path(folder) / notes.SIGNS


def names(folder):
    try:
        return sorted(p.name for p in Path(folder).iterdir() if not p.name.startswith(".") and ((p / "studio.json").is_file() or (p / "out" / "studio" / "first.json").is_file()))
    except OSError:
        return []


def path(folder, name):
    """The studio.json of a project. Only a name that `names` gives: nothing else can be reached through it."""
    if name not in names(folder):
        raise ShelfError("no-project", str(name)[:200])
    return Path(folder) / name / "studio.json"


def out(folder, name):
    """Where a project keeps what was made of it."""
    p = path(folder, name)
    return p.parent / "out" if first.going(p.parent) else manifest.load(p)["out"]


def _time(p):
    try:
        return p.stat().st_mtime
    except OSError:
        return 0


def _cover(m):
    """The picture that stands for a project: the newest ASCII one, from the later part of the video, else the photo."""
    found = [(_time(d), d) for d in (m["out"] / x for x in PLACES) if d.is_dir()]
    for _, d in sorted(found, reverse=True):
        pictures = sorted(d.glob("[0-9]*.png"))
        if pictures:
            return pictures[int(len(pictures) * .7)]
    return m["photo"]


def _size(p):
    """(width, height) as it will be shown, or None when it is no picture."""
    key = (str(p), _time(p))
    if key not in _sizes:
        from PIL import Image
        try:
            with Image.open(p) as im:
                turned = im.getexif().get(274, 1) >= 5
                _sizes[key] = im.size[::-1] if turned else im.size
        except (OSError, ValueError):
            _sizes[key] = None
    return _sizes[key]


def _length(out):
    found = [p for p in (out / d / "meta.json" for d in ("passes", "test/passes", "previz/passes")) if p.is_file()]
    try:
        return json.loads(max(found, key=_time).read_text())["render"]["frames"]
    except (OSError, ValueError, KeyError):
        return 0


def _status(m, making, finished):
    """One thing to say about a project. What waits for the user comes first."""
    out, log = m["out"], session.events(m["out"])
    answers = sum(s["status"] == "replied" and s["changed"] for s in notes.listing(out))
    if answers:
        return {"kind": "answers", "count": answers}
    if making:
        return {"kind": "making", "percent": None}
    mp4 = out / f"{m['scene'].stem}.mp4"
    if session.asked(log, "render") >= 0:
        frames = _length(out)
        now = film.current(out, mp4, frames)
        if now["state"] in ("waiting", "busy"):
            return {"kind": "making", "percent": round(100 * now["ready"] / frames) if now["ready"] and frames else None}
    if finished:
        return {"kind": "done", "at": finished}
    edited = max(_time(m["scene"]), _time(m["code"]), *(session.moment(e) for e in log if e.get("event") in CHANGES), 0)
    if not any((out / d).is_dir() for d in ("passes", "test/passes", "previz/passes")):
        return {"kind": "empty"}
    return {"kind": "ready", "at": _time(mp4)} if _time(mp4) >= edited else {"kind": "edited", "at": edited}


def entry(folder, name, making=False):
    p = Path(folder) / name / "studio.json"
    if first.going(p.parent):
        photo, made = first.photo(p.parent), p.parent / "out"
        size, log = photo and _size(photo), made / "studio" / "session.json"
        now = ask.pending(p.parent)
        status = {"kind": "asks", "about": now[1]["kind"]} if now else {"kind": "started" if session.seen(made) else "sent"}
        return {"name": name, "title": ask.title(p.parent), "status": status, "at": max(_time(log), now[1]["time"] if now else 0),
                "cover": f"{photo.name}@{_time(photo)}" if size else None, "size": size}
    try:
        m = manifest.load(p)
    except manifest.ManifestError as e:
        return {"name": name, "title": name, "status": {"kind": "broken", "why": str(e)}, "at": _time(p), "cover": None, "size": None}
    out, cover = m["out"], _cover(m)
    size = cover and _size(cover)
    finished = done.at(out, m["scene"], m["code"])
    at = max(map(_time, (p, m["scene"], m["code"], out / f"{m['scene'].stem}.mp4", out / "studio" / "session.json", out / "studio" / "review.json", out / "test" / "ready")))
    return {"name": name, "title": m["title"], "status": _status(m, making, finished), "done": finished, "at": at, "room": room.size(out),
            "cover": f"{cover.relative_to(p.parent.resolve())}@{_time(cover)}" if size else None, "size": size}


def listing(folder, making=()):
    """Every project, the one touched last first and broken ones at the end. making: those whose video the studio itself is making."""
    got = [entry(folder, n, n in making) for n in names(folder)]
    titles = [e["title"] for e in got]
    for e in got:
        e["twin"] = e["title"] != "" and titles.count(e["title"]) > 1        # the page adds the name of the folder
    return sorted(got, key=lambda e: (e["status"]["kind"] == "broken", -e["at"]))


def cover(folder, name):
    """-> (JPEG bytes, kind)"""
    p = path(folder, name)
    p = first.photo(p.parent) if first.going(p.parent) else _cover(manifest.load(p))
    if not p or not _size(p):
        raise ShelfError("no-picture")
    return jpeg(p)


def jpeg(p, height=HEIGHT):
    """A picture made small enough for the page -> (bytes, kind)"""
    from PIL import Image, ImageOps
    key = (str(p), _time(p), height)
    with _lock:
        if key not in _covers:
            with Image.open(p) as im:
                im = ImageOps.exif_transpose(im).convert("RGB")
                if im.height > height:
                    im = im.resize((max(1, round(im.width * height / im.height)), height), Image.LANCZOS)
                buf = io.BytesIO()
                im.save(buf, "JPEG", quality=86)
            while len(_covers) >= KEPT:
                _covers.pop(next(iter(_covers)))
            _covers[key] = buf.getvalue()
        return _covers[key], "image/jpeg"
