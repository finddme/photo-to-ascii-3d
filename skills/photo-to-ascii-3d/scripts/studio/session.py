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


def count(out):
    return len(events(out))


def count_since(out, n):
    """How often the studio itself wrote the scene since comment n was sent (or sent back)."""
    log = events(out)
    at = max((i for i, e in enumerate(log) if e.get("event") in ("note", "overlap") and e.get("id") == n), default=-1)
    return sum(e.get("event") in ("save", "applied", "undone") for e in log[at + 1:])


def record(out, event):
    p = Path(out) / "studio" / "session.json"
    p.parent.mkdir(parents=True, exist_ok=True)
    log = events(out)
    log.append({"at": time.strftime("%Y-%m-%dT%H:%M:%S"), **event})
    write_atomic(p, json.dumps({"events": log}, ensure_ascii=False, indent=2) + "\n")
