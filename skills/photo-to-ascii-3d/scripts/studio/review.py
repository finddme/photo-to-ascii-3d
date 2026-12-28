"""What the agent found after a save, for the page: remarks about moments of the video, and suggestions the user can try
with one click. A suggestion is only a set of values for the page: nothing reaches the scene until the user saves it.

    out/studio/reviews/0001.json ...    in the order they came (run.py studio-review writes them, the studio reads them)
"""
import json
import math
import time
from pathlib import Path

from blender import campath
from studio import manifest, notes, session

CAMERA = "@camera"
PATIENCE = 20 * 60                                      # seconds after a save in which the agent may still be looking at it
CHANGES = ("save", "applied", "undone", "version")                 # events after which the scene is another one


KEPT = 20                                               # reviews that stay in the talk


def _read(path):
    try:
        return json.loads(Path(path).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


def _home(out):
    d, old = Path(out) / "studio" / "reviews", Path(out) / "studio" / "review.json"
    if old.is_file() and not d.is_dir():                # there used to be only the last one
        d.mkdir(parents=True)
        old.replace(d / "0001.json")
    return d


def _all(out):
    """Oldest first, each with its `id`."""
    got = [(int(p.stem), _read(p)) for p in sorted(_home(out).glob("[0-9]*.json"))]
    return [{**r, "id": n} for n, r in got if r]


def about(out, n):
    """What review n said, for the agent when the user goes on about it. None: there is none like that."""
    return next(({k: r[k] for k in ("text", "items", "suggest")} for r in _all(out) if type(n) is int and r["id"] == n), None)


def _number(v):
    return type(v) in (int, float) and math.isfinite(v)


def _text(v, name, most):
    if not isinstance(v, str) or not v.strip() or len(v) > most:
        raise SystemExit(f"not sent: `{name}` must be a text of 1 to {most} characters, in the user's language")
    return v.strip()


def _length(out):
    """Seconds of the video, from the frames that were rendered last."""
    found = [p for p in (Path(out) / d / "meta.json" for d in ("test/passes", "previz/passes", "passes")) if p.is_file()]
    if not found:
        raise SystemExit("not sent: there are no test frames yet (run.py test)")
    r = json.loads(max(found, key=lambda p: p.stat().st_mtime_ns).read_text())["render"]
    return r["frames"] / r["fps"]


def _values(values, knobs, seconds, name):
    if not isinstance(values, dict) or not values:
        raise SystemExit(f"not sent: `{name}.values` must name at least one knob, or {CAMERA}")
    for key, v in values.items():
        k = knobs.get(key)
        if key == CAMERA:
            bad = campath.wrong(v, seconds) if isinstance(v, list) else "must be a list of points"
        elif not k:
            bad = "is not a knob of studio.json"
        elif k["type"] == "color":
            bad = None if isinstance(v, list) and len(v) == 3 and all(_number(x) and 0 <= x <= 1 for x in v) else "must be three numbers from 0 to 1"
        else:
            bad = None if _number(v) and k["min"] <= v <= k["max"] else f"must be a number from {k['min']} to {k['max']}"
        if bad:
            raise SystemExit(f"not sent: `{name}.values`, {key}: {bad}")
    order = ("t", "move", "aim", "zoom", "dist")         # as in the code, so the page can tell that they are the same
    return {i: [{x: p[x] for x in order} for p in v] if i == CAMERA else v for i, v in values.items()}


def send(path, source):
    """run.py studio-review studio.json FILE: check what the agent wrote and show it on the page."""
    m = manifest.load(Path(path).resolve())
    d = _read(source)
    if not isinstance(d, dict):
        raise SystemExit(f"not sent: {source} is not a JSON object")
    seconds, knobs = _length(m["out"]), {k["id"]: k for k in m["knobs"]}
    items, tips = d.get("items", []), d.get("suggest", [])
    if not isinstance(items, list) or not isinstance(tips, list) or len(items) > 12 or len(tips) > 5 or not all(isinstance(x, dict) for x in [*items, *tips]):
        raise SystemExit("not sent: `items` (up to 12) and `suggest` (up to 5) must be lists of objects")
    got = {"text": _text(d.get("text"), "text", 600), "items": [], "suggest": []}
    for i, x in enumerate(items):
        a, b = x.get("from"), x.get("to", x.get("from"))
        if a is not None and not (_number(a) and _number(b) and 0 <= a <= b <= seconds):
            raise SystemExit(f"not sent: `items.{i}`: from and to are seconds, 0 to {seconds:g}")
        got["items"].append({"from": a, "to": b, "text": _text(x.get("text"), f"items.{i}.text", 400), "warn": x.get("warn") is True})
    for i, x in enumerate(tips):
        a, b = x.get("from", 0), x.get("to", seconds)
        if not (_number(a) and _number(b) and 0 <= a < b <= seconds):
            raise SystemExit(f"not sent: `suggest.{i}`: from and to are seconds, 0 to {seconds:g}")
        got["suggest"].append({"label": _text(x.get("label"), f"suggest.{i}.label", 80), "why": _text(x.get("why"), f"suggest.{i}.why", 400),
                               "from": a, "to": b, "values": _values(x.get("values"), knobs, seconds, f"suggest.{i}")})
    had, log = _all(m["out"]), session.events(m["out"])
    asked = session.asked(log, "review")
    asked = session.moment(log[asked]) if asked >= (had[-1]["event"] if had else 0) else None      # None: it came by itself, after a save
    home, n = _home(m["out"]), had[-1]["id"] + 1 if had else 1
    home.mkdir(parents=True, exist_ok=True)
    session.write_atomic(home / f"{n:04d}.json", json.dumps({**got, "event": len(log), "asked": asked, "at": time.time()}, ensure_ascii=False, indent=2) + "\n")
    for r in had[:-KEPT + 1]:
        (home / f"{r['id']:04d}.json").unlink(missing_ok=True)
    print("the studio shows it now. Wait for the user with: run.py studio-wait " + notes.whole(path))
    return 0


def ask(out):
    """The user wants a review now, of the scene as it is saved. Once is enough until it came."""
    now = current(out)
    if not (now["busy"] or now["waiting"]):
        session.record(out, {"event": "review"})


def cancel(out):
    now = current(out)
    if now["busy"] or now["waiting"]:
        session.record(out, {"event": "cancel", "what": "review"})


def current(out):
    """For the page. list: the reviews, oldest first; last: the newest. old: the scene was changed after the agent looked. waiting: the user asked for a review and the agent has
    not read that yet. busy: it has read that, or the last save, and may be looking since `since`."""
    every, log = _all(out), session.events(out)
    got = every[-1] if every else None
    last = max((i for i, e in enumerate(log) if e.get("event") in CHANGES), default=-1)
    old = bool(got) and last >= got["event"]
    due = last if last >= 0 and log[last]["event"] == "save" and log[last].get("next") == "render" and (not got or old) else -1
    asked = session.asked(log, "review")
    if any(e.get("event") == "cancel" and e.get("what") == "review" for e in log[due + 1:]):
        due = -1                                         # also takes back the look after a save
    if not got or asked >= got["event"]:
        due = max(due, asked)
    seen = (_read(Path(out) / "studio" / "read.json") or {}).get("events", 0)
    busy = 0 <= due < seen and time.time() - session.moment(log[due]) < PATIENCE
    waiting = due >= seen and due == asked >= 0
    every = [{**{k: r[k] for k in ("id", "text", "items", "suggest", "at")}, "asked": r.get("asked"), "old": last >= r["event"]} for r in every]
    return {"busy": busy, "waiting": waiting, "since": session.moment(log[due]) if busy else 0, "asked": session.moment(log[asked]) if (busy or waiting) and due == asked else None,
            "list": every, "last": every[-1] if every else None}
