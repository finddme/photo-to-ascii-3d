"""The large working files of a project: what a full render and a motion preview leave behind (many GB). They are deleted only when the user
says so: with *Finish*, or on the page with all projects. What the studio needs stays: the videos, the test frames, `out/studio`, and in `passes` the
small files that tell what was rendered, with `tidied.json`: whether the video showed the scene, since the frames cannot tell that any more."""
import hashlib
import json
import re
import time
from pathlib import Path

from studio import film, session

HEAVY = (("passes", "exr"), ("frames", "png"), ("previz/passes", "exr"), ("previz/frames", "png"))
MARK = "tidied.json"
FEW = 8                                                 # frames that stay when there are no test frames of the same scene: without any the studio cannot open it
QUIET = 10 * 60                                         # seconds without a new file after which nothing seems to be writing
_sizes = {}


class RoomError(Exception):
    def __init__(self, code, detail=""):
        super().__init__(code)
        self.code, self.detail = code, detail


def _files(out, d, kind):
    """The numbered pictures in one of the folders. A folder that is only a link to another place is left alone."""
    d = Path(out) / d
    if any(p.is_symlink() for p in (d, d.parent)) or not d.is_dir():
        return []
    return sorted(p for p in d.iterdir() if re.fullmatch(rf"\d+\.{kind}", p.name) and (p.is_file() or p.is_symlink()))


def _stamp(p):
    try:
        return p.stat().st_mtime
    except OSError:
        return 0


def _text(p):
    try:
        return p.read_text(encoding="utf-8").strip()
    except OSError:
        return ""


def _stays(out):
    """The frames of the full render that must stay."""
    out = Path(out)
    test, full = out / "test" / "passes", out / "passes"
    if (test / "meta.json").is_file() and _files(out, "test/passes", "exr") and _text(test / "scene.sha256") == _text(full / "scene.sha256"):
        return set()
    if tidied(out):                                     # these are the ones that stayed
        return set(_files(out, "passes", "exr"))
    got = _files(out, "passes", "exr")[:-1]             # never the last one: with it the render would count as whole
    return {got[round(i * (len(got) - 1) / (FEW - 1))] for i in range(FEW)} if len(got) > FEW else set(got)


def heavy(out):
    """What can be deleted."""
    stays = _stays(out)
    return [p for d, kind in HEAVY for p in _files(out, d, kind) if p not in stays]


def size(out):
    """How many bytes that is. Asked for every few seconds: counted again only when files came or went."""
    out = Path(out)
    key = tuple(_stamp(out / d) for d in (*(d for d, _ in HEAVY), "test/passes"))
    if _sizes.get(str(out), (0,))[0] != key or time.time() - max(key) < 60:
        total = 0
        for p in heavy(out):
            try:
                total += p.lstat().st_size
            except OSError:
                pass
        _sizes[str(out)] = key, total
    return _sizes[str(out)][1]


def busy(out, mp4):
    """Whether something may be writing these files, or is about to read them."""
    from studio import making
    out = Path(out)
    if film.current(out, Path(mp4), 0)["state"] in ("waiting", "busy") or making.behind(out):
        return True
    last = max((_stamp(p) for d, kind in HEAVY[:2] for p in _files(out, d, kind)), default=0)      # a render started without the studio
    return last > _stamp(Path(mp4)) and time.time() - last < QUIET


def _digest(files):
    files = sorted({str(p) for p in files})
    return hashlib.sha256(b"\0".join(Path(p).read_bytes() for p in files)).hexdigest()


def tidy(out, mp4, files, fresh):
    """Delete them -> bytes. files: what the scene is made of; fresh: the video shows it as it is."""
    out = Path(out)
    if busy(out, mp4):
        raise RoomError("room-busy")
    gone, freed = heavy(out), 0
    if any(p.parent == out / "passes" for p in gone):   # first the mark: stopped half-way, the video still counts
        session.write_atomic(out / "passes" / MARK, json.dumps({"at": time.time(), "scene": _digest(files) if fresh else None}))
    for p in gone:
        try:
            n = p.lstat().st_size
            p.unlink()
            freed += n
        except FileNotFoundError:
            pass
        except OSError as e:
            raise RoomError("room-stuck", str(e)) from e
    for d, _ in HEAVY[1:]:                              # passes keeps its small files
        try:
            (out / d).rmdir()
        except OSError:                                 # not there, or something else is in it
            pass
    _sizes.pop(str(out), None)
    return freed


def tidied(out):
    return (Path(out) / "passes" / MARK).is_file()


def shows(out, files):
    """After tidying: whether the video still shows the scene."""
    try:
        was = json.loads((Path(out) / "passes" / MARK).read_text(encoding="utf-8")).get("scene")
        return was is not None and was == _digest(files)
    except (OSError, ValueError, AttributeError):
        return False


def after_render(out):
    """The preview of the motion has done its work once the full video is there. Its small video stays."""
    for d, kind in HEAVY[2:]:
        for p in _files(out, d, kind):
            p.unlink(missing_ok=True)
