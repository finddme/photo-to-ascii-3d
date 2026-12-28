"""The questions of a first version: what the agent asks on the page, and what the user answers there.

    out/studio/asks/0001/ask.json   one question, with the frames it shows (run.py studio-ask; only the agent writes here)
    out/studio/first.json           the answers, after the photo and the wish (first.py; only the studio writes there)

One question is open at a time, and `frames` cannot be asked before the motion was answered: so nothing goes on without
the user. An answer is never changed. When something is asked again, the new answer counts and the old one stays in the record.
"""
import json
import math
import shutil
import time
from pathlib import Path

from studio import film, first, making, notes, session

KINDS = ("hero", "motion", "frames")
SHAPES, LENGTHS = ("9:16", "1:1", "16:9"), (8, 12, 16)
FORMAT = {"shape": "9:16", "seconds": 16, "loop": False}

THEN = {
    "hero": "The user said what the photo is about. Work out the motions for it and ask with run.py studio-ask {folder} FILE (kind motion). `auto`: they left it to you, take your pick.",
    "motion": "This is gate A. `chosen` is the plan, `text` what the user wrote about it or instead of it; `auto`: they left it to you, take your pick. When `text` leaves the motion unclear, ask motion again. Otherwise build the scene in the `shape`, `seconds` and `loop` given here, draw the test frames, look at them, then ask with run.py studio-ask {folder} FILE (kind frames).",
    "ok": "This is the yes of gate B for the first frames, not for the full render: do not start that. Pick the values and write {folder}/studio.json now (references/studio.md): the page turns into the studio. Then wait: requests and \"Make video\" come from there.",
    "change": "The user wants the first frames different: `text` says how. Change the scene, draw the test frames again, look, and ask frames again. When they want another motion, ask motion again first.",
}


def _all(home):
    """[(number, question)], oldest first"""
    d = Path(home) / "out" / "studio" / "asks"
    got = [(int(p.name), notes._read(p / "ask.json")) for p in sorted(d.glob("[0-9]*")) if p.name.isdigit()] if d.is_dir() else []
    return [(n, q) for n, q in got if q]


def _answers(home):
    return {e["ask"]: e for e in first.entries(home) if e.get("kind") == "answer"}


def pending(home):
    """(number, question) the user has not answered, or None. A newer question takes the place of an older one."""
    got = _all(home)
    return got[-1] if got and got[-1][0] not in _answers(home) else None


def title(home):
    return next((q["title"] for _, q in reversed(_all(home)) if q.get("title")), "")


# ---------------------------------------------------------------- the agent's side: run.py studio-ask

def _need(ok, what):
    if not ok:
        raise SystemExit(f"not sent: {what}")


def _text(d, key, most, where="", empty=False):
    v = d.get(key)
    if v is None and empty:
        return ""
    _need(isinstance(v, str) and (v.strip() or empty) and len(v) <= most, f"`{where}{key}` must be a text of 1 to {most} characters, in the user's language")
    return v.strip()


def _share(v):
    return type(v) in (int, float) and math.isfinite(v) and 0 <= v <= 1


def _options(d, least, most, read):
    o = d.get("options")
    _need(isinstance(o, list) and least <= len(o) <= most and all(isinstance(x, dict) for x in o), f"`options` needs {least} to {most} objects")
    pick = d.get("pick")
    _need(type(pick) is int and 0 <= pick < len(o), "`pick` must be the index of the option you would take (0 is the first)")
    return {"options": [read(x, f"options.{i}.") for i, x in enumerate(o)], "pick": pick, "why": _text(d, "why", 300)}


def _hero(d, home):
    def one(x, w):
        b = x.get("box")
        _need(isinstance(b, list) and len(b) == 4 and all(map(_share, b)) and b[0] < b[2] and b[1] < b[3], f"`{w}box` must be [left, top, right, bottom] as shares (0 to 1) of the photo")
        return {"label": _text(x, "label", 60, w), "box": b}
    return _options(d, 2, 4, one)


def _motion(d, home):
    def one(x, w):
        p = x.get("path")
        _need(isinstance(p, list) and 2 <= len(p) <= 8 and all(isinstance(q, list) and len(q) == 2 and all(map(_share, q)) for q in p), f"`{w}path` must be 2 to 8 points [x, y], shares (0 to 1) of the photo: roughly where the look of the camera goes")
        return {"label": _text(x, "label", 80, w), **{k: _text(x, k, 120, w) for k in ("start", "move", "event")}, "note": _text(x, "note", 200, w, empty=True), "path": p}
    given = {**FORMAT, **{k: d[k] for k in FORMAT if k in d}}
    _format(given, lambda ok: _need(ok, f"`shape` is one of {', '.join(SHAPES)}, `seconds` one of {', '.join(map(str, LENGTHS))}, `loop` true or false"))
    return {**_options(d, 2, 3, one), **given}


def _format(v, need):
    need(v["shape"] in SHAPES and type(v["seconds"]) is int and v["seconds"] in LENGTHS and type(v["loop"]) is bool)


def _frames(d, home):
    test = home / "out" / "test"
    there = {int(p.stem): p for p in sorted((test / "frames").glob("[0-9]*.png")) if p.stem.isdigit()}
    _need(there and (test / "ready").is_file(), "there are no finished test frames in out/test (run.py test SCENE --out OUT --frames ...)")
    scene = home / "scene.py"
    _need(not scene.is_file() or scene.stat().st_mtime <= min(p.stat().st_mtime for p in there.values()), "scene.py is newer than the test frames: draw them again first")
    want = d.get("frames", sorted(there)[:12])
    _need(isinstance(want, list) and 1 <= len(want) <= 12 and all(type(f) is int and f in there for f in want), f"`frames` must be 1 to 12 of {sorted(there)}")
    want = sorted(set(want))
    show = d.get("show", want[int(len(want) * .7)])
    _need(show in want, "`show` must be one of `frames`")
    made = d.get("made_up", [])
    _need(isinstance(made, list) and len(made) <= 10 and all(isinstance(x, str) and 0 < len(x.strip()) <= 160 for x in made), "`made_up` lists up to 10 short texts: what the photo does not show and you built anyway")
    try:
        r = json.loads((test / "passes" / "meta.json").read_text(encoding="utf-8"))["render"]
        fps, whole = r["fps"], r["frames"]
    except (OSError, ValueError, KeyError):
        raise SystemExit("not sent: out/test/passes/meta.json is missing (run.py test)") from None
    return {"frames": [{"frame": f, "at": round(f / fps, 2)} for f in want], "show": show, "made_up": [x.strip() for x in made], "doubt": _text(d, "doubt", 400, empty=True),
            "render": film.seconds(home / "out", whole)}, {f: there[f] for f in want}


def send(folder, source):
    """run.py studio-ask PROJECT FILE: check a question and show it on the page."""
    home = Path(folder).resolve()
    _need(first.entries(home), f"{home.name} was not started from a photo in the studio; ask in Claude Code")
    _need(first.going(home), f"{home.name} has its studio.json already: the page is the studio now. Use the chat there")
    d = notes._read(source)
    _need(isinstance(d, dict), f"{source} is not a JSON object")
    kind = d.get("kind")
    _need(kind in KINDS, f"`kind` must be one of {', '.join(KINDS)}")
    asked, answers = _all(home), _answers(home)
    now = pending(home)
    _need(not now or now[1]["kind"] == kind, f"question {now and now[0]} ({now and now[1]['kind']}) is not answered yet: wait for the user with run.py studio-wait")
    _need(kind != "frames" or any(q["kind"] == "motion" and n in answers for n, q in asked), "ask the motion first (gate A): the user has not answered that")
    base = {"kind": kind, "text": _text(d, "text", 600), "title": _text(d, "title", 80, empty=True), "event": session.count(home / "out"), "time": time.time()}
    pictures = {}
    if kind == "frames":
        more, pictures = _frames(d, home)
    else:
        more = {"hero": _hero, "motion": _motion}[kind](d, home)
    if kind == "motion" and (home / "scene.py").is_file():      # another motion: the scene made for the last one is kept
        session.keep(home / "out", home / "scene.py")
    n = max([n for n, _ in asked], default=0) + 1
    at = home / "out" / "studio" / "asks" / f"{n:04d}"
    shutil.rmtree(at, ignore_errors=True)               # a half-written one, without its ask.json
    at.mkdir(parents=True)
    for f, p in pictures.items():
        shutil.copyfile(p, at / f"{f:04d}.png")
    moving = making.clip(home) if kind == "frames" else None
    if kind == "frames":
        for old in at.parent.glob("*/clip.mp4"):        # large, and only the open question plays one
            old.unlink()
        if moving:
            shutil.copyfile(moving, at / "clip.mp4")
        more["clip"] = bool(moving)
    notes._write(at / "ask.json", {**base, **more})
    notes.sign(home / "out")
    notes.sign(home.parent / notes.SIGNS)
    if kind == "frames" and not moving:
        print("without a video to play: there is no out/previz/scene.mp4 of scene.py as it is now. The user can judge the motion only from stills. Run `run.py previz scene.py --out out` and ask again.")
    print(f"question {n} is on the page. Do not go on with what it decides: wait for the answer with: run.py studio-wait {notes.whole(home / 'studio.json')}")
    return 0


# ---------------------------------------------------------------- the studio's side

def answer(home, d):
    """What the user pressed or wrote. Only the open question can be answered, and only once."""
    def need(ok):
        if not ok:
            raise first.FirstError("bad-request", "answer")
    now = pending(home)
    if not now or d.get("ask") != now[0]:
        raise first.FirstError("asked-again")
    n, q = now
    text, choice, auto, ok = d.get("text", ""), d.get("choice"), d.get("auto", False), d.get("ok", False)
    need(isinstance(text, str) and len(text) <= 4000 and type(auto) is bool and type(ok) is bool)
    text, got = text.strip(), {"kind": "answer", "ask": n, "about": q["kind"], "text": text}
    if q["kind"] == "frames":
        need(choice is None and not auto and (ok or text))
        got["ok"] = ok
    else:
        need(not ok and (choice is None or type(choice) is int and 0 <= choice < len(q["options"])))
        need(auto and choice is None or not auto and (choice is not None or text))
        got |= {"choice": q["pick"] if auto else choice, "auto": auto}
        if q["kind"] == "motion":
            form = {k: d.get(k, q[k]) for k in FORMAT}
            _format(form, need)
            got |= form
    out = Path(home) / "out"
    first.add(out, got)
    session.record(out, {"event": "answer", "ask": n})


def picture(home, n, frame, small):
    """A frame that a question shows -> (JPEG bytes, kind)"""
    from studio import shelf
    p = Path(home) / "out" / "studio" / "asks" / f"{n:04d}" / f"{frame:04d}.png" if type(n) is int and type(frame) is int else None
    if not p or not p.is_file():
        raise first.FirstError("bad-request", "frame")
    return shelf.jpeg(p, 200 if small else 1600)


def record(home):
    """What was decided, for the page: the wish, then each answered question. old: it was decided again later."""
    answers, rows = _answers(home), []
    for e in first.entries(home):
        if e.get("kind") == "photo":
            rows.append({"kind": "photo", "text": e.get("wish", ""), "time": e.get("time")})
        elif e.get("kind") == "wish":
            rows.append({"kind": "wish", "text": e.get("text", ""), "time": e.get("time")})
    for n, q in _all(home):
        a = answers.get(n)
        if a:
            chosen = q["options"][a["choice"]] if a.get("choice") is not None else None
            rows.append({"kind": q["kind"], "time": a.get("time"), "text": a["text"], "of": len(q.get("options", [])), "chosen": chosen and chosen["label"], "auto": a.get("auto", False),
                         "why": q["why"] if a.get("auto") else "", "ok": a.get("ok"), **{k: a[k] for k in FORMAT if k in a}})
    rows.sort(key=lambda r: r["time"] or 0)
    for i, r in enumerate(rows):
        r["old"] = r["kind"] in ("hero", "motion") and any(x["kind"] == r["kind"] for x in rows[i + 1:])
    return rows


def way(home):
    """The points of the motion that was chosen last, or None."""
    answers = _answers(home)
    last = next(((q, answers[n]) for n, q in reversed(_all(home)) if q["kind"] == "motion" and n in answers), None)
    return last[0]["options"][last[1]["choice"]]["path"] if last and last[1].get("choice") is not None else None


def told(home, event):
    """What studio-wait prints about an answer."""
    n = event.get("ask")
    q, a = dict(_all(home)).get(n), _answers(home).get(n)
    if not q or not a:
        return event
    then = THEN[q["kind"] if q["kind"] != "frames" else "ok" if a["ok"] else "change"]
    chosen = q["options"][a["choice"]] if a.get("choice") is not None else None
    return {**event, "about": q["kind"], **({"chosen": chosen} if q["kind"] != "frames" else {"ok": a["ok"]}), "text": a["text"], **{k: a[k] for k in ("auto", *FORMAT) if k in a}, "then": then}
