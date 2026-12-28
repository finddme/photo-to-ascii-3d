"""What the agent found after a save, for the page: remarks about moments of the video, and suggestions the user can try
with one click. A suggestion is only a set of values for the page: nothing reaches the scene until the user saves it.

    out/studio/review.json    the last one (run.py studio-review writes it, the studio reads it)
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


def _file(out):
    return Path(out) / "studio" / "review.json"


def _read(path):
    try:
        return json.loads(Path(path).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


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
    session.write_atomic(_file(m["out"]), json.dumps({**got, "event": session.count(m["out"]), "at": time.time()}, ensure_ascii=False, indent=2) + "\n")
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
    """For the page. old: the scene was changed after the agent looked. waiting: the user asked for a review and the agent has
    not read that yet. busy: it has read that, or the last save, and may be looking since `since`."""
    got, log = _read(_file(out)), session.events(out)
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
    return {"busy": busy, "waiting": due >= seen and due == asked >= 0, "since": session.moment(log[due]) if busy else 0, "last": got and {**{k: got[k] for k in ("text", "items", "suggest", "at")}, "old": old}}
