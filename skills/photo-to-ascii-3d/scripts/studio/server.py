"""The studio's local web server. It knows nothing about ASCII: `open_project(path)` gives an object with
state(), preview(values, frame, fine), still(kind, frame), space(values, frame, shapes), look(values, frame, view),
save(values, frame), restyle_args(), out, note(...), review(...), note_picture(...), draft(id), merge(ids, back), rebase(id, why),
version(folder), become(texts), moment(frame), film_file(), files_of_scene(), close(), and errors that carry .code and .detail.

Only this machine may talk to it: it listens on 127.0.0.1, checks Host and Origin, and every /api call needs a token.
The token is written into the page itself, so the plain address always works. Another web site cannot read it: the
browser refuses to hand it a page of this origin, and a foreign Host or Origin gets nothing.
"""
import contextlib
import hashlib
import hmac
import json
import re
import secrets
import signal
import subprocess
import sys
import threading
import time
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

from studio import ask, done, film, first, given, making, manifest, mirror, notes, reel, review, room, session, shelf, versions
from studio.blender import BlenderError

WEB = Path(__file__).resolve().parent / "web"
PAGE, HOME, FIRST = ("index.html", "text/html"), ("home.html", "text/html"), ("first.html", "text/html")
STATIC = {"/base.js": ("base.js", "text/javascript"), "/shelf.js": ("shelf.js", "text/javascript"), "/home.js": ("home.js", "text/javascript"), "/record.js": ("record.js", "text/javascript"), "/trace.js": ("trace.js", "text/javascript"), "/clip.js": ("clip.js", "text/javascript"), "/first.js": ("first.js", "text/javascript"), "/app.js": ("app.js", "text/javascript"), "/space.js": ("space.js", "text/javascript"),
          "/look.js": ("look.js", "text/javascript"), "/memo.js": ("memo.js", "text/javascript"), "/given.js": ("given.js", "text/javascript"), "/way.js": ("way.js", "text/javascript"), "/chat.js": ("chat.js", "text/javascript"), "/review.js": ("review.js", "text/javascript"), "/film.js": ("film.js", "text/javascript"), "/done.js": ("done.js", "text/javascript"), "/split.js": ("split.js", "text/javascript"), "/versions.js": ("versions.js", "text/javascript"), "/reel.js": ("reel.js", "text/javascript"), "/style.css": ("style.css", "text/css")}
LOCAL = {"127.0.0.1", "localhost"}
STATIC |= {f"/{n}": (n, "font/woff2") for n in (f"Pretendard-{w}.subset.woff2" for w in ("Regular", "Medium", "SemiBold"))}
MAX_BODY, MAX_NOTE = 64 * 1024, 1024 * 1024               # a note lists the objects it is about
IDLE = 30 * 60


class Interrupted(Exception):
    """A comparison gave way to something the user asked for. The page asks for it again."""
    code, detail = "interrupted", ""


class Site:
    """The files of the page, as they were when the server started: a page must not be newer than its server."""

    def __init__(self):
        self.pages = {n: (WEB / n).read_bytes() for n, _ in (PAGE, HOME, FIRST, *STATIC.values())}
        self.files = self._files()
        self.version = hashlib.sha256(b"".join(self.pages.values())).hexdigest()[:12]

    @staticmethod
    def _files():
        """What the studio is made of. Another answer later: it was updated and wants a restart."""
        return {str(p): p.stat().st_mtime_ns for d in (WEB, WEB.parent) for p in d.iterdir() if p.is_file()}

    def facts(self):
        return {"version": self.version, "updated": self._files() != self.files}


class Job:
    """The one restyle of a project. It goes on when the user turns to another project."""

    def __init__(self):
        self.lock, self.process, self.state = threading.Lock(), None, {"state": "idle", "detail": ""}

    def running(self):
        return self.state["state"] == "running"

    def start(self, command):
        with self.lock:
            if self.running():
                return
            self.process = subprocess.Popen(command, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
            self.state = {"state": "running", "detail": ""}
        threading.Thread(target=self._watch, daemon=True).start()

    def _watch(self):
        out = self.process.communicate()[0].strip().splitlines()
        self.state = {"state": "failed" if self.process.returncode else "done", "detail": out[-1] if out else ""}

    def stop(self):
        if self.process and self.process.poll() is None:
            self.process.terminate()


class Studio:
    """The open project, reloaded when studio.json changes."""

    def __init__(self, open_project, path, run, site=None, job=None, talk=None, home=None):
        """home: the signs of life of the folder of projects this one is in. job and talk (its Mirror) outlive this object there."""
        self.open_project, self.path, self.run, self.home = open_project, Path(path).resolve(), run, home
        self.reloading, self.drawing, self.ticket_lock = threading.RLock(), threading.RLock(), threading.Lock()      # taken in this order
        self.tickets, self.revision, self.error = {}, 1, None
        self.behind, self.eager, self.eager_lock = threading.Lock(), 0, threading.Lock()      # how many wait to draw something that is wanted right now
        self.comparing, self.comparing_lock = None, threading.Lock()      # the comparison being drawn: {"ahead": nobody looks at it yet, "stop"}
        self.trial, self.trial_of = None, None          # the draft being looked at
        self.seen = None
        self.project = open_project(self.path)
        self.seen = self._signs()
        self.site, self.job = site or Site(), job or Job()
        self.closed = threading.Event()
        notes.settle(self.project.out, True)
        versions.settle(self.project.out, True)
        versions.ensure(self.project)
        self.filmed, self.filming = None, threading.Lock()      # the video that versions have been given already
        notes.beat(self.project.out)
        threading.Thread(target=self.beat, daemon=True).start()
        self.mirror = talk or self._talk()
        self.boot = secrets.token_hex(4)                # lets an open page notice that the server was restarted

    def _talk(self):
        got = mirror.Mirror(lambda n: notes.folder(self.project.out, n))
        got.load([s["id"] for s in notes.listing(self.project.out)])
        return got

    def _signs(self):
        def at(p):
            try:
                return p.stat().st_mtime_ns
            except OSError:
                return None
        return at(self.path), at(self.project.out / "test" / "ready"), at(self.project.out / "passes" / "scene.sha256")

    def refresh(self):
        """studio.json written again, a finished `run.py test`, or a full render that ended or began (that deletes the frames of the last one)."""
        if self.closed.is_set() or not self.reloading.acquire(blocking=False):  # it is being read, or a comment is going in: the last good state will do
            return
        try:
            now = self._signs()
            if now == self.seen or now[0] is None or now[1] is None and self.seen[1] and (now[0], now[2]) == (self.seen[0], self.seen[2]):      # a test is being made
                return
            self.seen = now
            try:
                new = self.open_project(self.path)
                with self.drawing:
                    if getattr(self.trial, "lent", None):      # it draws with the Blender of the scene as it was
                        self._end_trial()
                    old, self.project, self.error = self.project, new, None
                    if getattr(old, "blender", None) and getattr(new, "blender", None):      # it stays open: often the scene is the same
                        old.blender, new.blender = new.blender, old.blender
                old.close()
                self.revision += 1
            except Exception as e:                      # keep showing the last good state
                self.error = str(e)
        finally:
            self.reloading.release()

    def state(self):
        self.refresh()
        now = self.project.state()
        film_ = now["film"]
        self._share_film(film_)
        behind = {"kind": "render", "done": film_["ready"], "of": film_["frames"]} if film_["state"] == "busy" else making.behind(self.project.out)
        return {**now, "behind": behind, "room": room.size(self.project.out), "done": done.at(self.project.out, self.project.m["scene"], self.project.m["code"]), "first": ask.record(self.path.parent), "notes": notes.listing(self.project.out), "listening": self.listening(), "review": review.current(self.project.out), "versions": versions.listing(self.project), "revision": f"{self.boot}/{self.revision}", "error": self.error, "job": self.job.state, **self.site.facts()}

    def listening(self):
        got = [notes.listening(d) for d in (self.project.out, self.home) if d]
        return any(g is True for g in got) or ("busy" if "busy" in got else False)

    def newest(self, kind, work):
        """work(project), or None when a newer request of this kind came in while this one waited."""
        with self.ticket_lock:
            mine = self.tickets[kind] = self.tickets.get(kind, 0) + 1
        with self._first(ahead_only=True):
            if mine != self.tickets[kind]:
                return None
            return work(self.project)

    def still(self, kind, frame):
        """A picture that does not depend on the values being tried: "saved", "thumb" or "photo"."""
        if kind in ("photo", "thumb"):                  # no Blender needed: do not wait for it
            return self.project.still(kind, frame)
        with self.drawing:
            self._here()
            return self.project.still(kind, frame)

    @contextlib.contextmanager
    def _first(self, ahead_only=False):
        """Draw now. A comparison that is being drawn (`ahead_only`: one that nobody looks at yet) gives way instead of
        being waited for: that can take half a minute."""
        with self._eager():
            while not self.drawing.acquire(timeout=.1):
                with self.comparing_lock:
                    c = self.comparing
                    if c and (c["ahead"] or not ahead_only):
                        c["stop"] = True
                        for p in (self.trial,) if ahead_only else (self.trial, self.project):      # the project's own Blender is wanted next: let it finish
                            if p and getattr(p, "blender", None) and not (ahead_only and getattr(p, "lent", None)):
                                p.blender.stop()
        try:
            self._here()
            yield
        finally:
            self.drawing.release()

    @contextlib.contextmanager
    def _eager(self):
        with self.eager_lock:
            self.eager += 1
        try:
            yield
        finally:
            with self.eager_lock:
                self.eager -= 1

    @contextlib.contextmanager
    def _playing(self, ahead):
        """Draw a picture of the motion. The page asks for several at once while it plays (`ahead`): only one of them
        waits for Blender at a time, and lets whatever else is wanted go first."""
        if not ahead:
            with self._eager():
                self.drawing.acquire()
        else:
            with self.behind:
                while self.eager or not self.drawing.acquire(timeout=.1):
                    time.sleep(.01)
        try:
            self._here()
            yield
        finally:
            self.drawing.release()

    def _here(self):
        """While drawing: the user went to another project meanwhile, and Blender with them."""
        if self.closed.is_set():
            raise Interrupted

    def alone(self, work):
        """Something the user asked for."""
        with self._first():
            return work(self.project)

    def compare(self, n, ahead=False):
        """Before and after of comment n."""
        def draw(stop):
            def trial():
                if stop():
                    raise Interrupted
                return self.draft(n)
            return self.project.review(n, trial)
        return self._giving_way(draw, ahead)

    def _giving_way(self, draw, ahead):
        """draw(stop), which can take long: what the user asks for meanwhile goes first (`_first`)."""
        with self.drawing:
            self._here()
            c = self.comparing = {"ahead": ahead, "stop": False}
            try:
                return draw(lambda: c["stop"])
            except Exception:
                if c["stop"]:
                    raise Interrupted from None
                raise
            finally:
                with self.comparing_lock:
                    self.comparing = None

    def verdict(self, ids, word):
        """End comments. applied and undone change the scene. -> state, with `overlaps`: those that did not fit."""
        if not isinstance(ids, list) or not ids or len(set(map(str, ids))) != len(ids):
            raise notes.NoteError("note-gone")
        bad = {}
        if word not in ("applied", "undone"):           # only a mark in a folder: do not wait for a picture being drawn
            out = self.project.out
            for n in ids if word not in ("deleted", "restored") else []:
                notes.may(out, n, word)
            for n in ids:
                {"deleted": notes.delete, "restored": notes.restore}.get(word, lambda o, i: notes.judge(o, i, word))(out, n)
            if self.trial_of and self.trial_of[0] in ids:
                with self.drawing:
                    if self.trial_of and self.trial_of[0] in ids:
                        self._end_trial()
            return {**self.state(), "overlaps": []}
        with self.reloading, self._first():             # until the new scene is the open one: else a waiting picture would have Blender build the old one again
            p = self.project
            for n in ids:
                notes.may(p.out, n, word)
            versions.keep(p)
            bad = {n: why for n, why in p.merge(ids if word == "applied" else ids[::-1], word == "undone", self.trial).items() if why is not None}
            if word == "undone" and len(bad) == len(ids):
                raise notes.NoteError("undo-overlaps")
            for n in ids:
                if n not in bad:
                    notes.judge(p.out, n, word)
            if self.trial_of and self.trial_of[0] in ids:
                self._end_trial()
            if len(bad) < len(ids):
                self.seen = (0, 0, 0)                          # read again even within one tick of the file's clock
                self.refresh()
                versions.keep(self.project, word, [n for n in ids if n not in bad])
        if word == "applied":
            for n, why in bad.items():
                self.alone(lambda p: p.rebase(n, why))
        return {**self.state(), "overlaps": sorted(bad)}

    # ---- versions

    def save(self, values, frame):
        versions.keep(self.project)
        got = self.project.save(values, frame)
        versions.keep(self.project, "save", changes=got["changed"])
        return got

    def version(self, d):
        """What the user does with versions. -> state, with `made`: the id of a new one."""
        do, n, out, made = d.get("do"), d.get("id"), self.project.out, None
        if do == "open":
            self._become(n)
        elif do == "save":
            made = versions.save(self.project, d.get("name", ""))
        elif do == "rename":
            versions.rename(out, n, d.get("name", ""))
        elif do == "delete":
            versions.delete(out, n)
        elif do == "restore":
            versions.restore(out, n)
        else:
            raise versions.VersionError("bad-request", "do")
        return {**self.state(), "made": made}

    def _become(self, n):
        with self.reloading, self._first():             # as for a request that goes in
            p = self.project
            texts, about = versions.texts(p, n), next(v for v in versions.listing(p)["list"] if v["id"] == n)
            if not about["same"]:
                versions.keep(p)
                step = p.become(texts)
                versions.opened(p.out, n)
                session.record(p.out, {"event": "version", "id": n, "name": about["name"] or f"no. {about['no']}", "inside": about["notes"], "next": step, "changed": step != "none"})
                self._end_trial()
                self.seen = (0, 0, 0)
                self.refresh()
                if self.error:
                    raise versions.VersionError("not-opened", self.error)

    def _version(self, n, stop=lambda: False):
        """The project as version n. Like a draft, one is kept open. Call it while drawing."""
        key = ("version", n)
        if self.trial_of != key:
            self._end_trial()
            if stop():
                raise Interrupted
            self.trial, self.trial_of = self.project.version(versions.files(self.project.out, n)), key
        return self.trial

    def _meant(self, d):
        """The project that a picture is asked of: a version, the draft of a comment, or the scene."""
        if d.get("version") is not None:
            return self.project if versions.same(self.project, d["version"]) else self._version(d["version"])
        return self.project if d.get("draft") is None else self.draft(d["draft"])

    def motion(self, d):
        """One picture of the motion, for the preview the page plays. Each is drawn once: see reel.py."""
        frame, view, values, fine = d.get("frame"), d.get("view") or {"own": True}, d.get("values") or {}, bool(d.get("fine"))
        if type(frame) is not int or frame < 1 or not isinstance(view, dict):
            raise notes.NoteError("bad-request", "frame")
        p = self.project
        what = ["draft", d["draft"], p.mark(d["draft"])] if d.get("draft") is not None else versions.signed(p, d.get("version"))
        # 3: the way they are drawn. Count it up when that changes, or old pictures play among the new
        place = reel.place(p.out, [4, what, values, view, fine, versions.signed(p) if d.get("draft") is not None else ""], frame)
        if not place.is_file():
            with self._playing(bool(d.get("ahead"))):
                rest = None if place.is_file() else self._meant(d).motion(values, frame, view, fine)
            if rest:
                try:
                    data = rest()                       # the characters, while Blender draws the next one
                except BlenderError:                    # another scene was opened meanwhile, and this one still had a question
                    with self._playing(False):
                        data = self._meant(d).motion(values, frame, view, fine)()
                reel.keep(p.out, place, data)
        return place.read_bytes(), "image/jpeg"

    def poses(self, d):
        """As /api/space, for the same preview in 3D."""
        with self.drawing:
            self._here()
            p, frame = self._meant(d), d.get("frame")
            if p.is_draft and type(frame) is int:
                p._open({})
                frame = min(frame, p.render["frames"])
            if getattr(self.trial, "lent", None):
                (p.share(self.trial) if p is self.project else p.share(self.project))
            # twin: the page asks whether the shapes of the other side will do. Only out of the same Blender are they sure to be the same objects
            apart = d.get("twin") and p is not self.project and not getattr(p, "lent", None)
            return p.space(d.get("values") or {}, frame, None if apart else d.get("shapes"))

    def version_picture(self, n, frame, ahead=False):
        """A moment of a version. It is drawn once; while nobody waits for it (`ahead`) it gives way to anything else."""
        out = self.project.out
        if type(frame) is not int or frame < 1:
            raise versions.VersionError("bad-request", "frame")
        p = versions.shot(out, n, frame)
        if not p.is_file():
            def draw(stop):
                if p.is_file():
                    return
                if versions.same(self.project, n):
                    got = self.project.moment(frame)
                else:
                    got = self._version(n, stop).moment(frame)
                p.parent.mkdir(exist_ok=True)
                tmp = p.with_suffix(".part")
                tmp.write_bytes(got)
                tmp.replace(p)
            self._giving_way(draw, ahead)
        return shelf.jpeg(p) if ahead else (p.read_bytes(), "image/jpeg")

    def _share_film(self, now):
        """A video that was finished belongs to the versions that are this scene. Copied beside the answer: it can be large."""
        mp4 = None if now["state"] == "busy" or self.job.running() or not now["fresh"] else self.project.film_file()
        if not mp4 or not self.filming.acquire(blocking=False):
            return
        try:
            key = mp4.stat().st_mtime_ns, [(v["id"], v["same"]) for v in versions.listing(self.project)["list"]]
        except OSError:
            key = self.filmed
        if key == self.filmed:
            return self.filming.release()
        def copy(project):
            try:
                versions.take_film(project, mp4, [n for n, same in key[1] if same])       # not those that are the scene by now: it may have changed since
                self.filmed = key
            finally:
                self.filming.release()
        threading.Thread(target=copy, args=(self.project,), daemon=True).start()

    def live(self, d):
        """A step of the agent, from the hook in Claude Code. Shown only while it is at something of this studio."""
        out = self.project.out
        notes.sign(out)
        self.mirror.take(d, [s["id"] for s in notes.listing(out) if s["status"] in ("read", "working")], review.current(out)["busy"])

    def film(self):
        """The user pressed "Make the video": the agent does it, unless the studio is making one from the passes there are."""
        if not self.job.running():
            film.ask(self.project.out, self.project.state()["film"])
        return self.state()

    def finish(self, d):
        """The user is done with the project (`film`: and wants its video made), or takes that back. What is still open is closed: nothing of it goes into the scene."""
        out = self.project.out
        if d.get("do") == "reopen":
            done.reopen(out)
        elif d.get("do") == "done":
            if d.get("tidy") is True and d.get("film") is not True:      # first: when it cannot be done, nothing else has happened either
                self.tidy()
            if d.get("film") is True:
                self.film()
            for s in notes.listing(out):
                word = "withdrawn" if s["status"] in ("sent", "read", "working") else ("declined" if s["changed"] else "closed") if s["status"] == "replied" else None
                if word:
                    self.verdict([s["id"]], word)
            review.cancel(out)
            done.finish(out)
        else:
            raise notes.NoteError("bad-request", "do")
        return self.state()

    def tidy(self):
        """Delete the large working files. The project is read again: it may have been showing them."""
        if self.job.running():
            raise room.RoomError("room-busy")
        with self.reloading, self._first():
            p = self.project
            freed = room.tidy(p.out, self._mp4(), (p.m["scene"], p.m["code"]), p.state()["film"]["fresh"])
            self._end_trial()
            self.seen = (0, 0, 0)
            self.refresh()
        return freed

    def _mp4(self):
        return self.project.out / f"{self.project.m['scene'].stem}.mp4"

    def cancel(self, what):
        """The user takes back what a button asked of the agent."""
        if what == "render":
            film.cancel(self.project.out, self.project.state()["film"])
        elif what == "review":
            review.cancel(self.project.out)
        return self.state()

    def more(self, n, text, added=None):
        notes.more(self.project.out, n, text, given.claim(self.project.out, added))
        return self.state()

    def _end_trial(self):
        if self.trial:
            self.trial.close()
        self.trial = self.trial_of = None

    def draft(self, n):
        """The project as comment n would leave it. One is kept open. Call it while drawing."""
        if type(n) is not int or n < 1:
            raise notes.NoteError("note-gone")
        now = (n, self.project.mark(n))
        if self.trial_of != now:
            self._end_trial()
            self.trial, self.trial_of = self.project.draft(n), now
        return self.trial

    def seen_in(self, d, kind, work):
        """work(project), on the draft of a comment when the page asks for one."""
        n = d.get("draft")
        return self.newest(kind, work if n is None else lambda _: work(self.draft(n)))

    def beat(self):
        while not self.closed.wait(notes.BEAT):
            try:
                notes.beat(self.project.out)
            except OSError:
                pass
            try:
                notes.settle(self.project.out)
                versions.settle(self.project.out)
            except Exception as e:                      # whatever it is, the signs of life go on
                print(f"studio: {type(e).__name__}: {e}", file=sys.stderr, flush=True)

    def restyle(self):
        self.job.start([sys.executable, *self.run, *self.project.restyle_args()])

    def rest(self, heir):
        """The user goes to another project. Its Blender takes over the running one: only one is ever open."""
        with self.reloading, self._first():
            self.closed.set()
            old, new = self.project, heir.project
            if getattr(old, "blender", None) and getattr(new, "blender", None):
                old.blender, new.blender = new.blender, old.blender
            self._leave()

    def close(self):
        self.closed.set()
        self.job.stop()
        self._leave()

    def _leave(self):
        notes.settle(self.project.out, True)
        versions.settle(self.project.out, True)
        notes.gone(self.project.out)
        self._end_trial()
        self.project.close()


class Desk:
    """What the server has open: one project, or a folder of projects with at most one of them open."""

    def __init__(self, open_project, path, run):
        self.open_project, self.run, self.site = open_project, run, Site()
        self.last, self.closed = time.monotonic(), threading.Event()
        self.folder, self.turning = shelf.root(path), threading.RLock()
        self.answering = threading.Lock()
        self.jobs, self.talks, self.at, self.handed = {}, {}, None, 0      # at: the project the agent was at last
        if self.folder is None:
            path = Path(path)
            self.now = "", Studio(open_project, path / "studio.json" if path.is_dir() else path, run, self.site)
        else:
            self.now = "", None
            notes.beat(shelf.signs(self.folder))
            threading.Thread(target=self.beat, daemon=True).start()

    @property
    def studio(self):
        return self.now[1]

    def beat(self):
        while not self.closed.wait(notes.BEAT):
            try:
                notes.beat(shelf.signs(self.folder))
            except OSError:
                pass

    def busy(self):
        return any(j.running() for j in [*self.jobs.values(), *([self.studio.job] if self.studio else [])])

    def projects(self):
        if self.folder is None:
            raise shelf.ShelfError("no-project")
        return {"folder": self.folder.name, "open": self.now[0], "projects": shelf.listing(self.folder, [n for n, j in list(self.jobs.items()) if j.running()]), **self.site.facts()}

    def open(self, name):
        """Make this project the open one. When it cannot be opened, the one before stays."""
        with self.turning:
            if self.folder is None:
                raise shelf.ShelfError("no-project")
            if self.studio is None or name != self.now[0]:
                path = shelf.path(self.folder, name)
                try:
                    new = Studio(self.open_project, path, self.run, self.site, self.jobs.setdefault(name, Job()), self.talk(name), shelf.signs(self.folder))
                except Exception as e:
                    raise e if getattr(e, "code", None) else shelf.ShelfError("not-opened", str(e))
                if self.studio:
                    self.studio.rest(new)
                self.now = name, new
            return {"open": name}

    def page(self, path):
        """Which page an address shows, or None."""
        if path == "/":
            return PAGE if self.folder is None else HOME
        there = re.fullmatch(r"/(p|new)/([^/]+)/?", path) if self.folder is not None else None
        if not there:
            return None
        name = unquote(there[2])
        return FIRST if there[1] == "new" or name in shelf.names(self.folder) and first.going(self.folder / name) else PAGE

    def take(self, data, name):
        """A photo for a new project."""
        if self.folder is None:
            raise shelf.ShelfError("no-project")
        return {"photo": first.take(self.folder, data, name)}

    def chosen(self, d):
        """The photo itself: of a project that was started, or one chosen for a new one."""
        if "project" in d:
            return first.begun(shelf.path(self.folder, d["project"]).parent)
        return first.picture(self.folder, d.get("photo"))

    def begin(self, d):
        if self.folder is None:
            raise shelf.ShelfError("no-project")
        return {"project": first.start(self.folder, d.get("photo"), d.get("wish", ""))}

    def answer(self, d):
        with self.answering:                            # pressed twice: the second one finds the question answered
            ask.answer(shelf.path(self.folder, d.get("project")).parent, d)
        return self.first(d["project"], d.get("after"))

    def first(self, name, after=0):
        """A project that has no scene yet. It needs no Blender: the open one stays open. after: the last step of the agent the page has."""
        home = shelf.path(self.folder, name).parent
        return {**first.state(home, notes.listening(shelf.signs(self.folder))), **self.site.facts(), "making": making.state(home) if first.going(home) else None,
                "live": self.talk(name).after(after if type(after) is int else 0)}

    def wish(self, d):
        """What the user adds while the first version is being made."""
        first.wish(shelf.path(self.folder, d.get("project")).parent, d.get("text"))
        return self.first(d["project"], d.get("after"))

    def of(self, name):
        """The studio a page may talk to: a page of another project than the open one must not reach it."""
        at, studio = self.now
        if self.folder is not None and (studio is None or name != at):
            raise shelf.ShelfError("other-project" if studio else "not-open", studio.project.state()["title"] if studio else "")
        return studio

    def _out(self, name):
        return shelf.out(self.folder, name)

    def tidy(self, name):
        """Delete the large working files of a project, whether it is the open one or not."""
        path = shelf.path(self.folder, name)
        if first.going(path.parent):
            raise room.RoomError("room-busy")
        with self.turning:                              # nobody opens it meanwhile
            if self.studio and name == self.now[0]:
                return {"freed": self.studio.tidy()}
            if name in self.jobs and self.jobs[name].running():
                raise room.RoomError("room-busy")
            m = manifest.load(path)
            mp4 = m["out"] / f"{m['scene'].stem}.mp4"
            if room.busy(m["out"], mp4):
                raise room.RoomError("room-busy")
            fresh = False
            if mp4.is_file():
                try:
                    p = self.open_project(path)         # only it can tell whether the video shows the scene
                    fresh = p.state()["film"]["fresh"]
                    p.close()
                except Exception as e:                  # it does not open: the video then counts as an older one
                    print(f"studio: {type(e).__name__}: {e}", file=sys.stderr, flush=True)
            return {"freed": room.tidy(m["out"], mp4, (m["scene"], m["code"]), fresh)}

    def talk(self, name):
        """What the agent said and did in a project, also while another one is open."""
        with self.turning:
            if name not in self.talks:
                out = self._out(name)
                self.talks[name] = mirror.Mirror(lambda n: notes.folder(out, n) if n else out / "studio" / "making")
                self.talks[name].load([0, *(s["id"] for s in notes.listing(out))])
            return self.talks[name]

    def _work(self, name):
        """The requests the agent is at there, whether it looks at a saved scene, whether it makes the first version."""
        home = shelf.path(self.folder, name).parent
        if first.going(home):
            return [], False, first.busy(home)
        out = self._out(name)
        return [s["id"] for s in notes.listing(out) if s["status"] in ("read", "working")], review.current(out)["busy"], False

    def _about(self, d):
        """Which project a step of the agent belongs to: the one it names, else the one it was at last."""
        there = shelf.names(self.folder)
        if d.get("project") in there:
            self.at = d["project"]
        else:
            handed = notes.taken(shelf.signs(self.folder))
            if handed.get("at", 0) > self.handed:        # studio-wait gave it something since
                self.handed, self.at = handed["at"], handed.get("project")
        if d.get("kind") == "done":
            for name, talk in list(self.talks.items()):
                if talk.began(d.get("id")):
                    return name
        for name in dict.fromkeys([self.at, self.now[0], *there]):
            if name in there:
                try:
                    if any(self._work(name)):
                        return name
                except manifest.ManifestError:
                    pass
        return None

    def live(self, d):
        """A step of the agent, from the hook in Claude Code."""
        if self.folder is None:
            return self.studio.live(d)
        notes.sign(shelf.signs(self.folder))
        name = self._about(d)
        if name:
            self.talk(name).take(d, *self._work(name))

    def close(self):
        self.closed.set()
        for job in self.jobs.values():
            job.stop()
        if self.studio:
            self.studio.close()
        if self.folder is not None:
            notes.gone(shelf.signs(self.folder))


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    timeout = 60
    desk = token = None

    def log_message(self, *a):
        pass

    def _send(self, status, body=b"", kind="application/json", info=None):
        if isinstance(body, (dict, list)):
            body = json.dumps(body, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", f"{kind}; charset=utf-8" if kind.startswith(("text", "application")) else kind)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        if info is not None:
            self.send_header("X-Studio-Info", json.dumps(info))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header("Content-Security-Policy", "default-src 'none'; script-src 'self'; style-src 'self'; "
                         "img-src 'self' blob:; media-src blob:; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")
        try:
            self.end_headers()
            self.wfile.write(body)
        except (BrokenPipeError, ConnectionResetError):  # the page was closed or reloaded meanwhile
            self.close_connection = True

    def _refuse(self, status, code, detail=""):
        self.close_connection = True                    # the body was not read
        self._send(status, {"error": code, "detail": detail})

    def _local(self):
        def ok(netloc):
            return re.sub(r":\d+$", "", netloc or "") in LOCAL
        origin = self.headers.get("Origin")
        return ok(self.headers.get("Host")) and (origin is None or ok(urlsplit(origin).netloc))

    def _allowed(self):
        if not self._local():
            self._refuse(403, "not-local")
        elif not hmac.compare_digest(self.headers.get("X-Studio-Token", "").encode(), self.token.encode()):
            self._refuse(403, "token")
        else:
            self.desk.last = time.monotonic()
            return True
        return False

    def _answer(self, work):
        try:
            got = work()
        except Exception as e:
            code = getattr(e, "code", None)
            if code is None:
                print(f"studio: {type(e).__name__}: {e}", file=sys.stderr, flush=True)
            return self._send(400 if code else 500, {"error": code or "internal", "detail": getattr(e, "detail", "") or ("" if code else str(e))})
        if got is None:
            return self._send(204)
        if isinstance(got, tuple):
            return self._send(200, *got)
        return self._send(200, got)

    def do_GET(self):
        path, desk = urlsplit(self.path).path, self.desk
        page = STATIC.get(path) or desk.page(path)
        if page:
            if not self._local():
                return self._refuse(403, "not-local")
            name, kind = page
            return self._send(200, desk.site.pages[name].replace(b"{{token}}", self.token.encode()).replace(b"{{version}}", desk.site.version.encode()), kind)
        if path == "/favicon.ico":
            return self._send(204)
        if path == "/api/state":
            return self._allowed() and self._answer(lambda: self._studio().state())
        if path == "/api/projects":
            return self._allowed() and self._answer(desk.projects)
        if path == "/api/live":
            after = urlsplit(self.path).query.removeprefix("after=")
            return self._allowed() and self._answer(lambda: self._studio().mirror.after(int(after) if after.isdigit() else 0))
        self._send(404, {"error": "not-found"})

    def _studio(self):
        return self.desk.of(unquote(self.headers.get("X-Studio-Project", "")))

    def _live(self):
        """No token: the hook does not know it. A web site cannot send this header without asking first, and is refused then."""
        size = self.headers.get("Content-Length", "")
        if not self._local() or self.headers.get("X-Studio-Live") != "1" or not size.isdigit() or int(size) > mirror.MOST:
            return self._refuse(403, "not-local")
        try:
            d = json.loads(self.rfile.read(int(size)))
            if isinstance(d, dict):
                self.desk.live(d)
        except (ValueError, OSError, manifest.ManifestError, shelf.ShelfError):
            pass
        self._send(204)

    def do_POST(self):
        if urlsplit(self.path).path == "/live":
            return self._live()
        if not self._allowed():
            return
        size = self.headers.get("Content-Length", "")
        if self.path in ("/api/photo", "/api/given"):
            if not size.isdigit() or int(size) > first.MOST:
                return self._refuse(413, "photo-large")
            data = self.rfile.read(int(size))
            if self.path == "/api/given":
                return self._answer(lambda: {"given": given.take(self._studio().project.out, data)})
            return self._answer(lambda: self.desk.take(data, unquote(self.headers.get("X-Studio-Name", ""))))
        if not size.isdigit() or int(size) > (MAX_NOTE if self.path == "/api/note" else MAX_BODY):
            return self._refuse(413, "bad-request")
        try:
            d = json.loads(self.rfile.read(int(size)) or b"{}")
            assert isinstance(d, dict)
        except (ValueError, AssertionError):
            return self._send(400, {"error": "bad-request", "detail": "json"})
        path = urlsplit(self.path).path
        if path == "/api/open":
            return self._answer(lambda: self.desk.open(d.get("project")))
        if path == "/api/start":
            return self._answer(lambda: self.desk.begin(d))
        if path == "/api/chosen":
            return self._answer(lambda: self.desk.chosen(d) if self.desk.folder else None)
        if path == "/api/answer":
            return self._answer(lambda: self.desk.answer(d) if self.desk.folder else None)
        if path == "/api/ask-picture":
            return self._answer(lambda: ask.picture(shelf.path(self.desk.folder, d.get("project")).parent, d.get("ask"), d.get("frame"), bool(d.get("small"))) if self.desk.folder else None)
        if path == "/api/first":
            return self._answer(lambda: self.desk.first(d.get("project"), d.get("after")) if self.desk.folder else None)
        if path == "/api/wish":
            return self._answer(lambda: self.desk.wish(d) if self.desk.folder else None)
        if path == "/api/made-picture":
            return self._answer(lambda: making.picture(shelf.path(self.desk.folder, d.get("project")).parent, d.get("id"), bool(d.get("small"))) if self.desk.folder else None)
        if path == "/api/clip":
            return self._answer(lambda: making.clip_data(shelf.path(self.desk.folder, d.get("project")).parent, d.get("ask")) if self.desk.folder else None)
        if path == "/api/tidy":
            return self._answer(lambda: self.desk.tidy(d.get("project")) if self.desk.folder else None)
        if path == "/api/cover":
            return self._answer(lambda: shelf.cover(self.desk.folder, d.get("project")) if self.desk.folder else None)
        try:
            s = self._studio()
        except shelf.ShelfError as e:
            return self._send(400, {"error": e.code, "detail": e.detail})
        if path == "/api/preview":
            return self._answer(lambda: s.newest("preview", lambda p: p.preview(d.get("values", {}), d.get("frame"), bool(d.get("fine")))))
        if path == "/api/space":
            return self._answer(lambda: s.seen_in(d, "space", lambda p: p.space(d.get("values", {}), d.get("frame"), d.get("shapes"))))
        if path == "/api/motion":
            return self._answer(lambda: s.poses(d) if d.get("solid") else s.motion(d))
        if path == "/api/look":
            return self._answer(lambda: s.seen_in(d, "look", lambda p: p.look(d.get("values", {}), d.get("frame"), d.get("view"))))
        if path == "/api/still":
            return self._answer(lambda: s.still(d.get("kind"), d.get("frame")))
        if path == "/api/save":
            return self._answer(lambda: s.save(d.get("values", {}), d.get("frame")))
        if path == "/api/note":
            return self._answer(lambda: s.alone(lambda p: p.note(d)) and s.state())
        if path == "/api/more":
            return self._answer(lambda: s.more(d.get("id"), d.get("text"), d.get("given")))
        if path == "/api/review":
            return self._answer(lambda: s.compare(d.get("id"), bool(d.get("ahead"))))
        if path == "/api/note-picture":
            return self._answer(lambda: s.project.note_picture(d.get("id"), d.get("kind"), d.get("step")))
        if path == "/api/ask-review":
            return self._answer(lambda: review.ask(s.project.out) or s.state())
        if path == "/api/film":
            return self._answer(s.film)
        if path == "/api/cancel":
            return self._answer(lambda: s.cancel(d.get("what")))
        if path == "/api/done":
            return self._answer(lambda: s.finish(d))
        if path == "/api/verdict":
            return self._answer(lambda: s.verdict(d.get("ids"), d.get("verdict")))
        if path == "/api/versions":
            return self._answer(lambda: s.version(d))
        if path == "/api/version-picture":
            return self._answer(lambda: s.version_picture(d.get("id"), d.get("frame"), bool(d.get("small"))))
        if path == "/api/version-film":
            return self._answer(lambda: versions.film(s.project.out, d.get("id")))
        if path == "/api/restyle":
            return self._answer(lambda: s.restyle() or {"job": s.job.state})
        self._send(404, {"error": "not-found"})


def make(open_project, path, host, port, run, token=None):
    """-> (server, the open project or None, token). `server.desk` is all of it."""
    desk = Desk(open_project, path, run)
    handler = type("BoundHandler", (Handler,), {"desk": desk, "token": token or secrets.token_urlsafe(24)})
    ThreadingHTTPServer.daemon_threads = True
    httpd = ThreadingHTTPServer((host, port), handler)
    httpd.desk = desk
    return httpd, desk.studio, handler.token


def serve(open_project, path, host, port, open_browser, run):
    try:
        httpd = make(open_project, path, host, port, run)[0]
    except OSError as e:
        raise SystemExit(f"cannot listen on {host}:{port} ({e.strerror}). Another studio may be open: close it, or use --port.")
    except Exception as e:
        raise SystemExit(f"studio: {e}")
    desk = httpd.desk
    url = f"http://127.0.0.1:{httpd.server_port}/"
    print(f"studio: {url}", flush=True)
    mirror.announce(httpd.server_port)
    signal.signal(signal.SIGTERM, lambda *_: threading.Thread(target=httpd.shutdown).start())

    def idle():
        while time.monotonic() - desk.last < IDLE or desk.busy():
            time.sleep(15)
        print("studio: closed after 30 minutes without a page", flush=True)
        httpd.shutdown()
    threading.Thread(target=idle, daemon=True).start()
    if open_browser:
        threading.Thread(target=lambda: webbrowser.open(url), daemon=True).start()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        mirror.announce(None)
        desk.close()
        httpd.server_close()
