"""Versions of a project: the scene as it was when the user saved it under a name. Everything is files in out/studio/versions:

    0001/files/...       a copy of studio.json and of the code, named as in a request's draft (notes.kept)
        /version.json    {id, no, name, at, notes, auto, files, sign}. no: its number among the saved ones, none for an automatic one
        /pictures/       moments of it, as far as somebody looked at them. They never go out of date: a version never changes
        /film.mp4        the finished video of this very scene, when there was one
        /deleted         taken off the list; for a few seconds it can be taken back, then the folder goes
    at                   the version that was saved or opened last

The first is made by itself, from the oldest files known. It can be deleted like the others, but one saved version always stays. Each change (a request goes in or out, values are saved)
is recorded as an automatic version: the scene after it, with what was changed. A scene that changed some other way, such as by
hand in the code, is kept right before the next change. A scene that is there already is not kept twice.
"""
import hashlib
import json
import shutil
import threading
import time
from pathlib import Path

from studio import manifest, notes, session

AUTOS = 20                                              # automatic ones that are kept, the newest
MOST = 100                                              # saved ones
NAME = 60
GRACE = 10                                              # seconds in which a deletion can be taken back
_lock = threading.RLock()


class VersionError(Exception):
    def __init__(self, code, detail=""):
        super().__init__(f"{code}: {detail}" if detail else code)
        self.code, self.detail = code, detail


def home(out):
    return Path(out) / "studio" / "versions"


def folder(out, n):
    d = home(out) / f"{n:04d}" if type(n) is int and n > 0 else None
    if not d or not (d / "version.json").is_file() or (d / "deleted").exists():
        raise VersionError("version-gone")
    return d


def _read(p, default=None):
    try:
        return json.loads(Path(p).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return default


def _write(p, data):
    session.write_atomic(p, json.dumps(data, ensure_ascii=False, indent=1) + "\n")


def _all(out, gone=False):
    d = home(out)
    got = [_read(p / "version.json") for p in sorted(d.glob("[0-9]*")) if gone or not (p / "deleted").exists()] if d.is_dir() else []
    return [v for v in got if v]


def sign(files):
    """The same for the same scene. files: {name in the project's folder: bytes}"""
    h = hashlib.sha256()
    for name in sorted(files):
        h.update(name.encode() + b"\0" + hashlib.sha256(files[name]).digest())
    return h.hexdigest()[:20]


def now(project):
    root = project.path.parent
    return {p.relative_to(root).as_posix(): p.read_bytes() for p in project.files_of_scene()}


def _applied(out):
    """Which requests are in the scene."""
    return [n for n in notes.numbers(out) if (_read(notes.folder(out, n) / "verdict.json") or {}).get("verdict") == "applied"]


def _put(out, files, **about):
    """A new folder. version.json comes last: without it there is no version."""
    got = _all(out, True)
    n = max([int(p.name) for p in home(out).glob("[0-9]*")] if home(out).is_dir() else [0], default=0) + 1
    d = home(out) / f"{n:04d}"
    (d / "files").mkdir(parents=True)
    for name, data in files.items():
        (d / "files" / name.replace("/", "__")).write_bytes(data)
    no = None if about.get("auto") else max((v["no"] or 0 for v in got), default=0) + 1
    v = {"id": n, "no": no, "name": "", "at": time.time(), "notes": [], "auto": None, **about, "files": sorted(files), "sign": sign(files)}
    _write(d / "version.json", v)
    return v


def _at(out, n):
    _write(home(out) / "at", {"id": n})


def ensure(project):
    """The first version, once. What the scene was before the studio changed it for the first time is in out/studio/history."""
    with _lock:
        if project.is_draft or _all(project.out, True):
            return
        files, when, root = now(project), 0, project.path.parent
        for p in project.files_of_scene():
            old = sorted((Path(project.out) / "studio" / "history").glob(f"[0-9]*-{p.name}"))
            name = p.relative_to(root).as_posix()
            files[name], when = (old[0] if old else p).read_bytes(), max(when, (old[0] if old else p).stat().st_mtime)
        try:
            manifest.load(project.path, files[project.path.name].decode("utf-8"))
        except (manifest.ManifestError, UnicodeDecodeError, KeyError):
            files, when = now(project), time.time()
        same = sign(files) == sign(now(project))
        _put(project.out, files, at=when, first=True, notes=_applied(project.out) if same else [])
        if same:
            _at(project.out, 1)


def keep(project, why="other", ids=(), changes=()):
    """Hold on to the scene as it is. why: applied, undone, save, or other (nobody told the studio). Nothing happens when a version is the same already."""
    with _lock:
        files = now(project)
        if any(v["sign"] == sign(files) for v in _all(project.out)):
            return
        changes = [{"id": c["id"], "label": c["label"], **({} if isinstance(c["after"], dict) or c["id"].startswith("@") else {"before": c["before"], "after": c["after"]})} for c in changes]
        _put(project.out, files, auto={"why": why, "ids": list(ids), "changes": changes}, notes=_applied(project.out))
        for v in [v for v in _all(project.out) if v["auto"]][:-AUTOS]:
            shutil.rmtree(home(project.out) / f"{v['id']:04d}", ignore_errors=True)


def _name(name):
    if not isinstance(name, str) or len(name.strip()) > NAME:
        raise VersionError("bad-request", "name")
    return " ".join(name.split())


def save(project, name=""):
    """The scene as it is saved now, under a name. Its automatic version becomes the saved one. The same scene may stand there under two names."""
    with _lock:
        if sum(not v["auto"] for v in _all(project.out)) >= MOST:
            raise VersionError("too-many-versions", str(MOST))
        name, mine = _name(name), sign(now(project))
        v = next((v for v in _all(project.out) if v["auto"] and v["sign"] == mine), None)
        if v:
            rename(project.out, v["id"], name)
        else:
            v = _put(project.out, now(project), name=name, notes=_applied(project.out))
        _at(project.out, v["id"])
        return v["id"]


def rename(out, n, name):
    """Also makes an automatic one a saved one."""
    with _lock:
        d, name = folder(out, n), _name(name)
        v = _read(d / "version.json")
        if v["auto"]:
            v.update(auto=None, no=max((x["no"] or 0 for x in _all(out, True)), default=0) + 1)
        _write(d / "version.json", {**v, "name": name})


def delete(out, n):
    with _lock:
        d = folder(out, n)
        if not _read(d / "version.json")["auto"] and sum(not v["auto"] for v in _all(out)) < 2:
            raise VersionError("last-stays")
        _write(d / "deleted", {"until": time.time() + GRACE})


def restore(out, n):
    d = home(out) / f"{n:04d}" if type(n) is int and n > 0 else None
    with _lock:
        if not d or not (d / "deleted").is_file():
            raise VersionError("version-gone")
        (d / "deleted").unlink()


def settle(out, now=False):
    """Deletions that stay."""
    for p in home(out).glob("[0-9]*/deleted") if home(out).is_dir() else []:
        with _lock:
            if p.is_file() and (now or time.time() >= (_read(p) or {}).get("until", 0)):
                shutil.rmtree(p.parent, ignore_errors=True)


def texts(project, n):
    """{path: text} of version n, to be written over the scene."""
    d, root = folder(project.out, n), project.path.parent
    try:
        return {root / name: (d / "files" / name.replace("/", "__")).read_bytes().decode("utf-8") for name in _read(d / "version.json")["files"]}
    except (OSError, UnicodeDecodeError) as e:
        raise VersionError("version-gone") from e


def same(project, n):
    return _read(folder(project.out, n) / "version.json")["sign"] == sign(now(project))


def signed(project, n=None):
    """The sign of version n, or of the scene as it is."""
    return sign(now(project)) if n is None else _read(folder(project.out, n) / "version.json")["sign"]


def files(out, n):
    return folder(out, n) / "files"


def opened(out, n):
    """The scene is version n now: the requests in it count as applied, and those that are not as taken out. Open requests stay open."""
    inside, was = _read(folder(out, n) / "version.json")["notes"], _applied(out)
    for i in notes.numbers(out):
        verdict = (_read(notes.folder(out, i) / "verdict.json") or {}).get("verdict")
        want = "applied" if i in inside else "undone" if i in was else None
        if want and verdict in ("applied", "undone", "declined") and verdict != want:
            notes.mark(out, i, want)
    _at(out, n)


def listing(project):
    """For the page, the newest first."""
    out, mine = project.out, sign(now(project))
    got = [{**{k: v[k] for k in ("id", "no", "name", "at", "notes", "auto")}, "first": bool(v.get("first")), "same": v["sign"] == mine,
            "film": (home(out) / f"{v['id']:04d}" / "film.mp4").is_file(),
            "shots": sorted(int(p.stem) for p in (home(out) / f"{v['id']:04d}" / "pictures").glob("[0-9]*.jpg"))} for v in _all(out)]
    at = (_read(home(out) / "at") or {}).get("id")
    return {"list": got[::-1], "at": at if any(v["id"] == at for v in got) else None}


def shot(out, n, frame):
    """Where the picture of a moment of version n is kept."""
    return folder(out, n) / "pictures" / f"{frame:04d}.jpg"


def film(out, n):
    p = folder(out, n) / "film.mp4"
    if not p.is_file():
        raise VersionError("no-film")
    return p.read_bytes(), "video/mp4"


def take_film(project, mp4, ids):
    """The finished video shows the scene that versions `ids` are: they get a copy."""
    for v in _all(project.out):
        d = home(project.out) / f"{v['id']:04d}"
        if v["auto"] or v["id"] not in ids or (d / "film.mp4").is_file() and (d / "film.mp4").stat().st_mtime >= mp4.stat().st_mtime:
            continue
        tmp = d / ".film.mp4"
        try:
            shutil.copy2(mp4, tmp)
            tmp.replace(d / "film.mp4")
        except OSError:                                 # deleted meanwhile, or no room: the version is good without it
            tmp.unlink(missing_ok=True)
