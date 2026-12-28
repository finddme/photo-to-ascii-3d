"""A first version while it is being made: the pictures on the way, for the page.

    out/studio/made/made.json, 0001.jpg    copies of what the work leaves in out/ (check, clay, test frames); only the studio writes there
    out/studio/stages/0001/stage.json      a sentence and a picture the agent wants to show (run.py studio-stage); only the agent writes there

The studio looks for new pictures itself: the page shows how the scene grows also when the agent sends nothing.
"""
import contextlib
import json
import re
import threading
import time
from pathlib import Path

from studio import first, notes, session

KINDS = (("color", "check.png"), ("clay", "clay.png"))
RUN, MOST, SIDE = 12, 240, 1400                         # frames kept of one test, pictures of one project, pixels of the longer side
ALIVE = 3 * 60                                          # seconds without a new file: nothing goes on behind a turn that ended
QUIET = 15 * 60                                         # seconds without a new file: that test was broken off
_lock = threading.Lock()


def _home(home):
    return Path(home) / "out" / "studio" / "made"


def _known(home):
    got = notes._read(_home(home) / "made.json")
    return got["pictures"] if isinstance(got, dict) and isinstance(got.get("pictures"), list) else []


def _stamp(p):
    try:
        return p.stat().st_mtime_ns
    except OSError:
        return 0


def _new(home, known):
    """[(kind, file, stamp, frame, when)] of what lies in out/ and is not kept yet"""
    out, have = Path(home) / "out", {(e["kind"], e["stamp"]) for e in known}
    got = [(kind, out / name, s, None, s / 1e9) for kind, name in KINDS if (s := _stamp(out / name)) and (kind, s) not in have]
    s = _stamp(out / "test" / "ready")
    if s and ("frame", s) not in have:
        there = sorted(p for p in (out / "test" / "frames").glob("[0-9]*.png") if p.stem.isdigit())
        if len(there) > RUN:
            there = [there[round(i * (len(there) - 1) / (RUN - 1))] for i in range(RUN)]
        got += [("frame", p, s, int(p.stem), s / 1e9) for p in there]
    return sorted(got, key=lambda g: g[4])


def _noise(im):
    """A clay picture of a scene that is all light shows nothing but grain: gone when it is made small."""
    from PIL import Image, ImageStat
    im = im.convert("L")
    spread = lambda i: ImageStat.Stat(i).stddev[0]
    return spread(im.resize((max(1, im.width // 12), max(1, im.height // 12)), Image.BOX)) < .25 * spread(im)


def gather(home):
    """Keep a copy of every new picture. One that is still being written is taken the next time."""
    from PIL import Image
    with _lock:
        known = _known(home)
        fresh = _new(home, known)
        if not fresh or len(known) >= MOST:
            return
        d, broken = _home(home), set()
        d.mkdir(parents=True, exist_ok=True)
        for kind, p, stamp, frame, when in fresh:
            if (kind, stamp) in broken:
                continue
            n = max((e["n"] for e in known), default=0) + 1
            try:
                with Image.open(p) as im:
                    im = im.convert("RGB")
                if kind == "clay" and _noise(im):
                    known.append({"n": n, "kind": kind, "stamp": stamp, "at": round(when, 2), "skip": True})
                    continue
                im.thumbnail((SIDE, SIDE), Image.LANCZOS)
                im.save(d / f"{n:04d}.jpg", quality=88)
            except (OSError, ValueError, SyntaxError):
                known = [e for e in known if (e["kind"], e["stamp"]) != (kind, stamp)]      # a test counts as a whole
                broken.add((kind, stamp))
                continue
            known.append({"n": n, "kind": kind, "stamp": stamp, "at": round(when, 2), **({"frame": frame} if frame else {})})
        session.write_atomic(d / "made.json", json.dumps({"pictures": known}) + "\n")


def _fps(home):
    try:
        return json.loads((Path(home) / "out" / "test" / "passes" / "meta.json").read_text(encoding="utf-8"))["render"]["fps"]
    except (OSError, ValueError, KeyError, TypeError):
        return 24


def _stages(home):
    d = Path(home) / "out" / "studio" / "stages"
    got = [(int(p.name), notes._read(p / "stage.json")) for p in sorted(d.glob("[0-9]*")) if p.name.isdigit()] if d.is_dir() else []
    return [(n, s) for n, s in got if s]


def drawing(home):
    """{"done", "of"} while a test is being drawn, else None"""
    d = Path(home) / "out" / "test"
    want = notes._read(d / "wanted.json")
    if not isinstance(want, dict) or (d / "ready").exists():
        return None
    made = [*(d / "passes").glob("[0-9]*.exr")]
    if time.time() - max(map(_stamp, [d / "wanted.json", *made])) / 1e9 > QUIET:
        return None
    return {"done": min(len(made), want["of"]), "of": want["of"]}


@contextlib.contextmanager
def looking(out):
    """While run.py studio-look draws, an open studio can tell that by this file."""
    p = Path(out) / "studio" / "looking.json"
    session.write_atomic(p, "{}\n")
    try:
        yield
    finally:
        p.unlink(missing_ok=True)


def behind(out):
    """{"kind", "done", "of"} of a run that goes on by itself now, else None: the agent may have ended its turn and wait for it."""
    out = Path(out)
    if time.time() - _stamp(out / "studio" / "looking.json") / 1e9 < ALIVE:
        return {"kind": "look", "done": 0, "of": 0}
    for kind, over in (("previz", "scene.mp4"), ("test", "ready")):
        d = out / kind
        want = notes._read(d / "wanted.json")
        if not isinstance(want, dict) or (d / over).exists():
            continue
        raw, drawn = [*(d / "passes").glob("[0-9]*.exr")], [*(d / "frames").glob("[0-9]*.png")]
        if time.time() - max(map(_stamp, [d / "wanted.json", *raw, *drawn])) / 1e9 > ALIVE:
            continue
        of = want.get("of") or _of(out, want.get("step"))
        return {"kind": kind, "done": min((len(raw) + len(drawn)) // 2, of) if of else 0, "of": of}
    return None


def _of(out, step):
    """How many pictures a preview has, going by the last test: its own list is written only at the end."""
    try:
        return -(-json.loads((out / "test" / "passes" / "meta.json").read_text(encoding="utf-8"))["render"]["frames"] // step)
    except (OSError, ValueError, KeyError, TypeError, ZeroDivisionError):
        return 0


def clip(home):
    """The rough video of run.py previz, once it is finished. None when scene.py was changed after it was begun."""
    home = Path(home)
    p, scene, passes = home / "out" / "previz" / "scene.mp4", home / "scene.py", home / "out" / "previz" / "passes"
    begun = min(map(_stamp, passes.glob("[0-9]*.exr")), default=0) or _stamp(p)
    if not p.is_file() or (p.parent / "seq").exists() or _stamp(scene) > begun:      # seq: ffmpeg is still at it
        return None
    return p


def _clip_at(home):
    p = clip(home)
    return p and round(_stamp(p) / 1e9, 2)


def clip_data(home, n=None):
    """-> (mp4 bytes, kind): the one a question shows, or without n the newest"""
    p = clip(home) if n is None else Path(home) / "out" / "studio" / "asks" / f"{n:04d}" / "clip.mp4" if type(n) is int else None
    try:
        return p.read_bytes(), "video/mp4"
    except (OSError, AttributeError):
        raise first.FirstError("bad-request", "clip") from None


def state(home):
    """For the page: what was said with run.py studio-stage, every picture in order, and how far the test frames are."""
    gather(home)
    fps, known = _fps(home), _known(home)
    pictures = [{"id": f"m{e['n']}", "kind": e["kind"], "at": e["at"], **({"second": round((e["frame"] - 1) / fps, 2), "run": e["stamp"] // 1_000_000} if "frame" in e else {})} for e in known if not e.get("skip")]
    stages = [(n, s) for n, s in _stages(home)]
    pictures += [{"id": f"s{n}", "kind": "stage", "at": s["at"], "text": s["text"]} for n, s in stages if s.get("picture")]
    return {"pictures": sorted(pictures, key=lambda p: p["at"]), "stages": [{"text": s["text"], "at": s["at"]} for _, s in stages], "drawing": drawing(home), "clip": _clip_at(home), "behind": behind(Path(home) / "out")}


def picture(home, name, small):
    """-> (JPEG bytes, kind)"""
    from studio import shelf
    m = re.fullmatch(r"([ms])(\d{1,6})", name) if isinstance(name, str) else None
    p = m and (_home(home) / f"{int(m[2]):04d}.jpg" if m[1] == "m" else _home(home).parent / "stages" / f"{int(m[2]):04d}" / "picture")
    if not p or not p.is_file():
        raise first.FirstError("bad-request", "picture")
    return shelf.jpeg(p, 200 if small else SIDE)


def tell(folder, text, source=None):
    """run.py studio-stage PROJECT "TEXT" [--picture FILE]"""
    home = Path(folder).resolve()
    if not first.going(home):
        raise SystemExit(f"not shown: {home.name} is not a first version in the making")
    if not text.strip() or len(text) > 400:
        raise SystemExit("not shown: the text must have 1 to 400 characters")
    d = home / "out" / "studio" / "stages"
    n = max((int(p.name) for p in d.glob("[0-9]*") if p.name.isdigit()), default=0) + 1 if d.is_dir() else 1
    at = d / f"{n:04d}"
    at.mkdir(parents=True)
    if source:
        try:                                            # copied as it is: this side may have no Pillow
            data = Path(source).read_bytes()
        except OSError as e:
            data = str(e).encode()
        if not data.startswith((b"\x89PNG", b"\xff\xd8\xff")) or len(data) > 40 * 1024 * 1024:
            at.rmdir()
            raise SystemExit(f"not shown: {source} is not a PNG or JPEG picture")
        (at / "picture").write_bytes(data)
    notes._write(at / "stage.json", {"text": text.strip(), "picture": bool(source), "at": round(time.time(), 2)})
    notes.sign(home / "out")
    notes.sign(home.parent / notes.SIGNS)
    print("shown on the page")
    return 0
