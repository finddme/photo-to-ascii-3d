"""The user is done with a project, for now: a mark in the log, nothing else. (Deleting the working files with it is room.py.)
The mark counts until the project is worked on again: a change or a new request takes it away by itself."""
from pathlib import Path

from studio import session

REOPENS = ("save", "applied", "undone", "version", "note", "more", "review", "reopen")


def at(out, *files):
    """When it was finished (seconds since 1970), or None while it is being worked on. files: what the scene is made of, also changed by hand."""
    log = session.events(out)
    i = max((i for i, e in enumerate(log) if e.get("event") == "done"), default=-1)
    if i < 0 or any(e.get("event") in REOPENS for e in log[i + 1:]):
        return None
    when = session.moment(log[i])
    for p in map(Path, files):
        try:
            if p.stat().st_mtime > when:
                return None
        except OSError:
            pass
    return when


def finish(out):
    session.record(out, {"event": "done"})


def reopen(out):
    session.record(out, {"event": "reopen"})
