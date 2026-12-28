"""What happened in the studio, for the agent to read: out/studio/session.json, and the files saves replaced."""
import json
import os
import shutil
import tempfile
import time
from pathlib import Path


def write_atomic(path, text):
    """Replace a text file in one step, keeping its permissions and line endings."""
    path = Path(path)
    fd, tmp = tempfile.mkstemp(dir=path.parent, prefix=f".{path.name}.")
    try:
        with os.fdopen(fd, "wb") as f:
            f.write(text.encode("utf-8"))
        os.chmod(tmp, path.stat().st_mode & 0o777 if path.exists() else 0o644)
        os.replace(tmp, path)
    except BaseException:
        Path(tmp).unlink(missing_ok=True)
        raise


def keep(out, file):
    """Copy a file into out/studio/history before it is replaced."""
    d = Path(out) / "studio" / "history"
    d.mkdir(parents=True, exist_ok=True)
    stamp = time.strftime("%Y%m%d-%H%M%S")
    n, dst = 1, d / f"{stamp}-{Path(file).name}"
    while dst.exists():
        n, dst = n + 1, d / f"{stamp}-{n}-{Path(file).name}"
    shutil.copy2(file, dst)
    return dst


def events(out):
    try:
        log = json.loads((Path(out) / "studio" / "session.json").read_text(encoding="utf-8"))["events"]
        return log if isinstance(log, list) else []
    except (OSError, ValueError, KeyError, TypeError):
        return []


def moment(event):
    """Seconds since 1970 of an event. Older logs have only the text, in the time zone of the studio."""
    try:
        return event.get("time") or time.mktime(time.strptime(event["at"], "%Y-%m-%dT%H:%M:%S"))
    except (KeyError, ValueError):
        return 0


def asked(log, what):
    """Index of the last time the user pressed that button, -1 when never or when they took it back since."""
    i = max((i for i, e in enumerate(log) if e.get("event") == what), default=-1)
    return -1 if any(e.get("event") == "cancel" and e.get("what") == what for e in log[i + 1:]) else i


def paths(out, now, most=12):
    """The camera paths there have been, oldest first: [{"at": seconds or None for the first, "keys"}]. `now` is among them."""
    saves = [(e, c) for e in events(out) if e.get("event") == "save" for c in e.get("changed", []) if c.get("id") == "@camera"]
    got = [{"at": None, "keys": saves[0][1]["before"] if saves else now}]
    for e, c in saves:
        got = [g for g in got if g["at"] is None or g["keys"] != c["after"]]        # saved again: the later time counts
        if c["after"] != got[0]["keys"]:
            got.append({"at": moment(e), "keys": c["after"]})
    if all(g["keys"] != now for g in got):              # changed by a request, or by hand
        got.append({"at": 0, "keys": now})
    return got[:1] + got[1:][-most:]


def reasons(out, knobs, first):
    """Which `why` was written about another value than the one there is now. first(knob): the oldest value known.
    -> {id of the knob}. A `why` written anew counts from then on."""
    p = Path(out) / "studio" / "reasons.json"
    try:
        old = json.loads(p.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        old = {}
    now = {k["id"]: old[k["id"]] if old.get(k["id"], {}).get("why") == k["why"] else {"why": k["why"], "value": k["value"] if k["id"] in old else first(k)}
           for k in knobs if k["value"] is not None}
    if now != old:
        p.parent.mkdir(parents=True, exist_ok=True)
        write_atomic(p, json.dumps(now, ensure_ascii=False, indent=1) + "\n")
    return {k["id"] for k in knobs if k["id"] in now and now[k["id"]]["value"] != k["value"]}


def count(out):
    return len(events(out))


def seen(out):
    """How many of the events the agent has read (studio-wait keeps that)."""
    try:
        return json.loads((Path(out) / "studio" / "read.json").read_text(encoding="utf-8")).get("events", 0)
    except (OSError, ValueError, AttributeError):
        return 0


def count_since(out, n):
    """How often the studio itself wrote the scene since comment n was sent (or sent back)."""
    log = events(out)
    at = max((i for i, e in enumerate(log) if e.get("event") in ("note", "overlap", "more") and e.get("id") == n), default=-1)
    return sum(e.get("event") in ("save", "applied", "undone", "version") for e in log[at + 1:])


def record(out, event):
    p = Path(out) / "studio" / "session.json"
    p.parent.mkdir(parents=True, exist_ok=True)
    log = events(out)
    log.append({"at": time.strftime("%Y-%m-%dT%H:%M:%S"), "time": round(time.time(), 3), **event})
    write_atomic(p, json.dumps({"events": log}, ensure_ascii=False, indent=2) + "\n")
