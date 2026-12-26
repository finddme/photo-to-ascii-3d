"""The studio's local web server. It knows nothing about ASCII: `open_project(path)` gives an object with
state(), preview(values, frame, fine), still(kind, frame), space(values, frame, shapes), look(values, frame, view),
save(values, frame), restyle_args(), out, note(...), review(...), note_picture(...), draft(id), merge(ids, back), rebase(id, why), close(), and errors that carry .code and .detail.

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
from urllib.parse import urlsplit

from studio import film, mirror, notes, review

WEB = Path(__file__).resolve().parent / "web"
STATIC = {"/": ("index.html", "text/html"), "/app.js": ("app.js", "text/javascript"), "/space.js": ("space.js", "text/javascript"),
          "/look.js": ("look.js", "text/javascript"), "/memo.js": ("memo.js", "text/javascript"), "/way.js": ("way.js", "text/javascript"), "/chat.js": ("chat.js", "text/javascript"), "/review.js": ("review.js", "text/javascript"), "/film.js": ("film.js", "text/javascript"), "/split.js": ("split.js", "text/javascript"), "/style.css": ("style.css", "text/css")}
LOCAL = {"127.0.0.1", "localhost"}
STATIC |= {f"/{n}": (n, "font/woff2") for n in (f"Pretendard-{w}.subset.woff2" for w in ("Regular", "Medium", "SemiBold"))}
MAX_BODY, MAX_NOTE = 64 * 1024, 1024 * 1024               # a note lists the objects it is about
IDLE = 30 * 60


class Interrupted(Exception):
    """A comparison gave way to something the user asked for. The page asks for it again."""
    code, detail = "interrupted", ""


class Studio:
    """The open project, reloaded when studio.json changes, and the one restyle job."""

    def __init__(self, open_project, path, run):
        self.open_project, self.path, self.run = open_project, Path(path).resolve(), run
        self.reloading, self.drawing, self.ticket_lock = threading.RLock(), threading.RLock(), threading.Lock()      # taken in this order
        self.tickets, self.revision, self.error = {}, 1, None
        self.comparing, self.comparing_lock = None, threading.Lock()      # the comparison being drawn: {"ahead": nobody looks at it yet, "stop"}
        self.trial, self.trial_of = None, None          # the draft being looked at
        self.seen = None
        self.project = open_project(self.path)
        self.seen = self._signs()
        self.job, self.job_state = None, {"state": "idle", "detail": ""}
        self.last = time.monotonic()
        self.closed = threading.Event()
        notes.settle(self.project.out, True)
        notes.beat(self.project.out)
        threading.Thread(target=self.beat, daemon=True).start()
        self.pages = {n: (WEB / n).read_bytes() for n, _ in STATIC.values()}      # kept as they are now: a page must not be newer than its server
        self.files = self._files()
        self.version = hashlib.sha256(b"".join(self.pages.values())).hexdigest()[:12]
        self.mirror = mirror.Mirror(lambda n: notes.folder(self.project.out, n))
        self.mirror.load([s["id"] for s in notes.listing(self.project.out)])
        self.boot = secrets.token_hex(4)                # lets an open page notice that the server was restarted

    @staticmethod
    def _files():
        """What the studio is made of. Another answer later: it was updated and wants a restart."""
        return {str(p): p.stat().st_mtime_ns for d in (WEB, WEB.parent) for p in d.iterdir() if p.is_file()}

    def _signs(self):
        def at(p):
            try:
                return p.stat().st_mtime_ns
            except OSError:
                return None
        return at(self.path), at(self.project.out / "test" / "ready"), at(self.project.out / "passes" / "scene.sha256")

    def refresh(self):
        """studio.json written again, a finished `run.py test`, or a full render that ended or began (that deletes the frames of the last one)."""
        if not self.reloading.acquire(blocking=False):  # it is being read, or a comment is going in: the last good state will do
            return
        try:
            now = self._signs()
            if now == self.seen or now[0] is None or now[1] is None and self.seen[1] and (now[0], now[2]) == (self.seen[0], self.seen[2]):      # a test is being made
                return
            self.seen = now
            try:
                new = self.open_project(self.path)
                with self.drawing:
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
        return {**self.project.state(), "notes": notes.listing(self.project.out), "listening": notes.listening(self.project.out), "review": review.current(self.project.out), "revision": f"{self.boot}/{self.revision}", "error": self.error, "job": self.job_state, "version": self.version, "updated": self._files() != self.files}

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
            return self.project.still(kind, frame)

    @contextlib.contextmanager
    def _first(self, ahead_only=False):
        """Draw now. A comparison that is being drawn (`ahead_only`: one that nobody looks at yet) gives way instead of
        being waited for: that can take half a minute."""
        while not self.drawing.acquire(timeout=.1):
            with self.comparing_lock:
                c = self.comparing
                if c and (c["ahead"] or not ahead_only):
                    c["stop"] = True
                    for p in (self.trial,) if ahead_only else (self.trial, self.project):      # the project's own Blender is wanted next: let it finish
                        if p and getattr(p, "blender", None):
                            p.blender.stop()
        try:
            yield
        finally:
            self.drawing.release()

    def alone(self, work):
        """Something the user asked for."""
        with self._first():
            return work(self.project)

    def compare(self, n, ahead=False):
        """Before and after of comment n."""
        def trial():
            if c["stop"]:
                raise Interrupted
            return self.draft(n)
        with self.drawing:
            c = self.comparing = {"ahead": ahead, "stop": False}
            try:
                return self.project.review(n, trial)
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
        if word == "applied":
            for n, why in bad.items():
                self.alone(lambda p: p.rebase(n, why))
        return {**self.state(), "overlaps": sorted(bad)}

    def live(self, d):
        """A step of the agent, from the hook in Claude Code. Shown only while it is at something of this studio."""
        out = self.project.out
        notes.sign(out)
        self.mirror.take(d, [s["id"] for s in notes.listing(out) if s["status"] in ("read", "working")], review.current(out)["busy"])

    def film(self):
        """The user pressed "Make the video": the agent does it, unless the studio is making one from the passes there are."""
        if self.job_state["state"] != "running":
            film.ask(self.project.out, self.project.state()["film"])
        return self.state()

    def cancel(self, what):
        """The user takes back what a button asked of the agent."""
        if what == "render":
            film.cancel(self.project.out, self.project.state()["film"])
        elif what == "review":
            review.cancel(self.project.out)
        return self.state()

    def more(self, n, text):
        notes.more(self.project.out, n, text)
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
                notes.settle(self.project.out)
            except OSError:
                pass

    def restyle(self):
        with self.ticket_lock:
            if self.job_state["state"] == "running":
                return
            self.job_state = {"state": "running", "detail": ""}
            self.job = subprocess.Popen([sys.executable, *self.run, *self.project.restyle_args()], stdout=subprocess.PIPE,
                                        stderr=subprocess.STDOUT, text=True)
        threading.Thread(target=self._watch, args=(self.job,), daemon=True).start()

    def _watch(self, job):
        out = job.communicate()[0].strip().splitlines()
        self.job_state = {"state": "failed" if job.returncode else "done", "detail": out[-1] if out else ""}

    def close(self):
        self.closed.set()
        notes.settle(self.project.out, True)
        notes.gone(self.project.out)
        if self.job and self.job.poll() is None:
            self.job.terminate()
        self._end_trial()
        self.project.close()


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    timeout = 60
    studio = token = None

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
                         "img-src 'self' blob:; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")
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
            self.studio.last = time.monotonic()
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
        path = urlsplit(self.path).path
        if path in STATIC:
            if not self._local():
                return self._refuse(403, "not-local")
            name, kind = STATIC[path]
            return self._send(200, self.studio.pages[name].replace(b"{{token}}", self.token.encode()).replace(b"{{version}}", self.studio.version.encode()), kind)
        if path == "/favicon.ico":
            return self._send(204)
        if path == "/api/state":
            return self._allowed() and self._answer(self.studio.state)
        if path == "/api/live":
            after = urlsplit(self.path).query.removeprefix("after=")
            return self._allowed() and self._answer(lambda: self.studio.mirror.after(int(after) if after.isdigit() else 0))
        self._send(404, {"error": "not-found"})

    def _live(self):
        """No token: the hook does not know it. A web site cannot send this header without asking first, and is refused then."""
        size = self.headers.get("Content-Length", "")
        if not self._local() or self.headers.get("X-Studio-Live") != "1" or not size.isdigit() or int(size) > mirror.MOST:
            return self._refuse(403, "not-local")
        try:
            d = json.loads(self.rfile.read(int(size)))
            if isinstance(d, dict):
                self.studio.live(d)
        except (ValueError, OSError):
            pass
        self._send(204)

    def do_POST(self):
        if urlsplit(self.path).path == "/live":
            return self._live()
        if not self._allowed():
            return
        size = self.headers.get("Content-Length", "")
        if not size.isdigit() or int(size) > (MAX_NOTE if self.path == "/api/note" else MAX_BODY):
            return self._refuse(413, "bad-request")
        try:
            d = json.loads(self.rfile.read(int(size)) or b"{}")
            assert isinstance(d, dict)
        except (ValueError, AssertionError):
            return self._send(400, {"error": "bad-request", "detail": "json"})
        s, path = self.studio, urlsplit(self.path).path
        if path == "/api/preview":
            return self._answer(lambda: s.newest("preview", lambda p: p.preview(d.get("values", {}), d.get("frame"), bool(d.get("fine")))))
        if path == "/api/space":
            return self._answer(lambda: s.seen_in(d, "space", lambda p: p.space(d.get("values", {}), d.get("frame"), d.get("shapes"))))
        if path == "/api/look":
            return self._answer(lambda: s.seen_in(d, "look", lambda p: p.look(d.get("values", {}), d.get("frame"), d.get("view"))))
        if path == "/api/still":
            return self._answer(lambda: s.still(d.get("kind"), d.get("frame")))
        if path == "/api/save":
            return self._answer(lambda: s.project.save(d.get("values", {}), d.get("frame")))
        if path == "/api/note":
            return self._answer(lambda: s.alone(lambda p: p.note(d)) and s.state())
        if path == "/api/more":
            return self._answer(lambda: s.more(d.get("id"), d.get("text")))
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
        if path == "/api/verdict":
            return self._answer(lambda: s.verdict(d.get("ids"), d.get("verdict")))
        if path == "/api/restyle":
            return self._answer(lambda: s.restyle() or {"job": s.job_state})
        self._send(404, {"error": "not-found"})


def make(open_project, path, host, port, run, token=None):
    studio = Studio(open_project, path, run)
    handler = type("BoundHandler", (Handler,), {"studio": studio, "token": token or secrets.token_urlsafe(24)})
    ThreadingHTTPServer.daemon_threads = True
    return ThreadingHTTPServer((host, port), handler), studio, handler.token


def serve(open_project, path, host, port, open_browser, run):
    try:
        httpd, studio, _ = make(open_project, path, host, port, run)
    except OSError as e:
        raise SystemExit(f"cannot listen on {host}:{port} ({e.strerror}). Another studio may be open: close it, or use --port.")
    except Exception as e:
        raise SystemExit(f"studio: {e}")
    url = f"http://127.0.0.1:{httpd.server_port}/"
    print(f"studio: {url}", flush=True)
    mirror.announce(httpd.server_port)
    signal.signal(signal.SIGTERM, lambda *_: threading.Thread(target=httpd.shutdown).start())

    def idle():
        while time.monotonic() - studio.last < IDLE or studio.job_state["state"] == "running":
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
        studio.close()
        httpd.server_close()
