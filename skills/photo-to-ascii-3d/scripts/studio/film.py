"""The finished video, asked for from the page: the agent renders it (run.py render), the page shows how far that is.
Nothing here starts a render. How long one takes is read from the times at which earlier frames were written."""
import statistics
import time
from pathlib import Path

from studio import session

PATIENCE = 30 * 60                                      # seconds without a new frame after which nobody seems to be rendering
QUICK = 0.2                                             # files closer together than that were copied, not rendered
_kept = {}                                              # folder -> (its time, seconds per frame)


def _times(d, kind):
    out = []
    for p in sorted(Path(d).glob(f"[0-9]*.{kind}")):
        try:
            out.append(p.stat().st_mtime)
        except OSError:                                 # a new render deletes them
            pass
    return out


def _pace(d, kind, least=0.0):
    """Seconds from one frame to the next, or None when that cannot be told."""
    try:
        sign = Path(d).stat().st_mtime_ns
    except OSError:
        return None
    if _kept.get((d, kind), (0,))[0] != sign or time.time() - sign / 1e9 < 5:      # just changed: the clock of files is too coarse to tell
        t = _times(d, kind)
        gaps = [b - a for a, b in zip(t, t[1:]) if b > a]
        pace = statistics.median(gaps) if gaps else None
        _kept[d, kind] = (sign, pace if pace and pace > least else None)
    return _kept[d, kind][1]


def seconds(out, frames):
    """How long a full render takes on this machine, going by the last frames made here. None: not known."""
    found = []
    for d in ("test", "."):
        p = Path(out) / d / "passes"
        if (p / "meta.json").is_file():
            found.append((((p / "meta.json").stat().st_mtime_ns), str(p), str(p.parent / "frames")))
    for _, passes, chars in sorted(found, reverse=True):
        pace = _pace(passes, "exr", QUICK)
        if pace:
            return round((pace + (_pace(chars, "png") or 0)) * frames)
    return None


def _asked(out):
    log = session.events(out)
    i = session.asked(log, "render")
    return i, session.moment(log[i]) if i >= 0 else 0


def current(out, mp4, frames, now=None):
    """state: idle, waiting (asked for, not read by the agent), busy, stopped (no new frame for a long time) or done."""
    out, now = Path(out), now or time.time()
    i, asked = _asked(out)
    made = mp4.stat().st_mtime if mp4.is_file() else None
    got = {"state": "idle", "frames": frames, "ready": 0, "left": None, "at": made, "file": f"{out.name}/{mp4.name}"}
    if i < 0:
        return {**got, "seconds": seconds(out, frames)}
    try:
        if (out / "passes" / "ready").stat().st_mtime > asked:      # run.py render came to its end
            return {**got, "state": "done", "seconds": seconds(out, frames)}
    except OSError:
        pass
    if made and made > asked and not (out / "passes").is_dir():     # tidied up since (run.py clean)
        return {**got, "state": "done", "seconds": seconds(out, frames)}
    if i >= session.seen(out):
        return {**got, "state": "waiting", "seconds": seconds(out, frames)}
    new = [t for t in _times(out / "passes", "exr") if t > asked]
    last = max([asked, *new, *_times(out / "frames", "png")])
    if now - last > PATIENCE:
        return {**got, "state": "stopped", "seconds": seconds(out, frames)}
    if len(new) > 2:
        got["left"] = max(0, round((max(new) - min(new)) / (len(new) - 1) * (frames - len(new))))
    return {**got, "state": "busy", "ready": min(len(new), frames), "seconds": None}


def ask(out, now):
    """The user wants the video of the scene as it is saved. Once is enough while it is on its way."""
    if now["state"] not in ("waiting", "busy"):
        session.record(out, {"event": "render"})


def cancel(out, now):
    """The user does not want it any more. The agent stops the render; frames made so far stay until the next one."""
    if now["state"] in ("waiting", "busy"):
        session.record(out, {"event": "cancel", "what": "render"})
