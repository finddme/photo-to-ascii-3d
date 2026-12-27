"""What the agent is doing right now, for the page: its words, the tools it uses, the lines it changes.

`python3 mirror.py` is the hook (skills/studio/SKILL.md): Claude Code runs it beside every step, with the step as JSON
on stdin. It cuts the step down to what a viewer may see and hands it to the studio on this machine. Commands, results
and whole paths never leave the hook. It must never disturb Claude Code: no output, no failure, no waiting.

`Mirror` is the studio's side: it takes steps only while a request is being worked on, and drops everything else, so
that other work done in the same conversation does not show.
"""
import json
import os
import re
import sys
import tempfile
import threading
import time
from pathlib import Path

PORT, MOST, KEPT = 8765, 16 * 1024, 200                 # bytes of one step; steps kept of one request
KINDS = {"text", "do", "done", "ask", "stop"}


def _port_file():
    return Path(tempfile.gettempdir()) / f"photo-to-ascii-3d-studio-{os.getuid() if hasattr(os, 'getuid') else 'user'}.port"


def announce(port):
    """The studio listens somewhere else than usual: tell the hook. None: forget it."""
    try:
        _port_file().write_text(str(port)) if port and port != PORT else _port_file().unlink(missing_ok=True)
    except OSError:
        pass


# ---------------------------------------------------------------- the hook

ABOUT = r"(?:([^\\/\"'=]+)[\\/][^\\/]+[\\/]studio[\\/])?notes[\\/](\d{4,})[\\/]"      # PROJECT/out/studio/notes/0001/


def _which(about):
    """The request, and the name of the folder its project is in."""
    return {"note": int(about[2]), **({"project": about[1][:200]} if about[1] else {})}


def cut(d):
    """A step of Claude Code -> what the page may show of it, or None."""
    event, tool, given = d.get("hook_event_name"), d.get("tool_name") or "", d.get("tool_input") or {}
    if event == "MessageDisplay":
        return None if d.get("agent_id") or not d.get("delta") else {"kind": "text", "id": str(d.get("message_id")), "part": d.get("index") or 0, "text": d["delta"][:6000]}
    if event == "Stop":
        return {"kind": "stop"}
    if event == "PermissionRequest":
        return {"kind": "ask", "tool": tool}
    if event in ("PostToolUse", "PostToolUseFailure"):
        return {"kind": "done", "id": d.get("tool_use_id"), "ok": event == "PostToolUse"}
    if event != "PreToolUse":
        return None
    got = {"kind": "do", "id": d.get("tool_use_id"), "tool": tool}
    path = str(given.get("file_path") or given.get("path") or "") if isinstance(given, dict) else ""
    if path:
        got["file"] = re.split(r"[\\/]", path.rstrip("/\\"))[-1][:80]
        about = re.search(ABOUT + r"(draft[\\/])?", path)
        if about:
            got |= _which(about)
        if about and about[3] and tool in ("Edit", "Write"):         # only in the copy made for a request
            got["old"], got["new"] = str(given.get("old_string") or "")[:1500], str(given.get("new_string") or "")[:1500]
    if tool == "Bash":
        own = re.search(r"""\bstudio-(wait|step|look|reply|review|ask|stage)\b(?:\s+("[^"]+"|'[^']+'|\S+)(?:\s+(\d+))?)?""", str(given.get("command") or ""))
        place = re.search(r"([^\\/\"']+)[\\/]studio\.json", own[2] or "") if own else None
        if own and own[1] in ("ask", "stage"):
            return {"kind": "at", "project": re.split(r"[\\/]", (own[2] or "").strip("\"'").rstrip("/\\"))[-1][:200]}
        if own and own[1] in ("wait", "step", "reply"):              # the page shows these itself. Which project it is at, the studio wants to know
            return {"kind": "at", "project": place[1]} if place and own[1] != "wait" else None
        got["say"] = str(given.get("description") or "")[:200]
        if own:
            got["tool"] = "studio-" + own[1]
            if own[3]:
                got["note"] = int(own[3])
            if place:
                got["project"] = place[1]
        else:
            about = re.search(ABOUT, str(given.get("command") or ""))
            if about:
                got |= _which(about)
    elif isinstance(given, dict) and given.get("description"):
        got["say"] = str(given["description"])[:200]
    if d.get("agent_id"):
        got["helper"] = True
    return got


def hook():
    import http.client
    try:
        step = cut(json.load(sys.stdin))
        if not step:
            return
        try:
            port = int(os.environ.get("ASCII_STUDIO_PORT") or _port_file().read_text())
        except (OSError, ValueError):
            port = PORT
        c = http.client.HTTPConnection("127.0.0.1", port, timeout=.5)
        c.request("POST", "/live", json.dumps({**step, "at": time.time()}), {"Content-Type": "application/json", "X-Studio-Live": "1"})
        c.getresponse().read()
    except Exception:                                   # the studio is closed, or anything else: not Claude Code's problem
        pass


# ---------------------------------------------------------------- the studio's side

class Mirror:
    def __init__(self, folder):
        """folder(n): where request n is kept."""
        self.folder, self.lock, self.log, self.last, self.said = folder, threading.Lock(), [], None, 0
        self.seq = 0

    def load(self, ids):
        """After a restart: what was kept."""
        for n in ids:
            try:
                lines = (self.folder(n) / "live.jsonl").read_text(encoding="utf-8").splitlines()[-(KEPT if n else 1500):]
            except OSError:
                continue
            for line in lines:
                try:
                    self.log.append(json.loads(line))
                except ValueError:
                    pass
        self.log.sort(key=lambda s: s.get("at", 0))
        for s in self.log:
            self.seq += 1
            s["seq"] = self.seq

    def take(self, d, working, looking, whole=False):
        """working: the requests the agent is at, oldest first. looking: it examines a saved scene (kept as request 0).
        whole: it makes the first version (request 0 too, and that is written down)."""
        if d.get("kind") not in KINDS or not (working or looking or whole):
            return False
        text = lambda k, n: d[k][:n] if isinstance(d.get(k), str) else None
        step = {"kind": d["kind"], "id": text("id", 80), "tool": text("tool", 80), "file": text("file", 80), "say": text("say", 200), "text": text("text", 6000),
                "old": text("old", 1500), "new": text("new", 1500), "part": d["part"] if type(d.get("part")) is int else None, "ok": d["ok"] if type(d.get("ok")) is bool else None,
                "helper": True if d.get("helper") is True else None}
        with self.lock:
            mine = next((s["note"] for s in reversed(self.log[-400:]) if s["id"] and s["id"] == step["id"]), None)      # the end of a step belongs to its beginning
            n = d["note"] if d.get("note") in working else mine if mine is not None else self.last if self.last in working else working[0] if working else 0
            if n in working or n == 0:
                self.last = n
            self.seq += 1
            at = d["at"] if type(d.get("at")) in (int, float) and abs(d["at"] - time.time()) < 60 else time.time()
            step = {k: v for k, v in step.items() if v is not None} | {"note": n, "at": round(at, 2), "seq": self.seq}
            step.setdefault("id", "")
            self.log.append(step)
            if len(self.log) > 3000:
                del self.log[:1000]
            if n or whole:
                p = self.folder(n) / "live.jsonl"
                p.parent.mkdir(parents=True, exist_ok=True)
                if not p.exists() or p.stat().st_size < (600_000 if n else 3_000_000):
                    with p.open("a", encoding="utf-8") as f:
                        f.write(json.dumps({k: v for k, v in step.items() if k != "seq"}, ensure_ascii=False) + "\n")
        return True

    def began(self, step):
        """Whether a step with this id is among those kept."""
        return bool(step) and any(s["id"] == step for s in reversed(self.log[-400:]))

    def after(self, seq):
        with self.lock:
            return {"now": time.time(), "seq": self.seq, "steps": [s for s in self.log if s["seq"] > seq]}


if __name__ == "__main__":
    hook()
