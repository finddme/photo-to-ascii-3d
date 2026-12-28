"""The studio for photo-to-ascii-3d scenes: shows rendered passes through the converter with the values being tried,
and, with a Blender kept open, the scene itself from any side and at any moment.

    run.py studio studio.json [--port 8765] [--host 127.0.0.1] [--no-open]
"""
import argparse
import ast
import copy
import functools
import hashlib
import io
import json
import math
import re
import struct
import sys
import threading
from collections import OrderedDict
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageOps

from ascii3d import knobs
from ascii3d.convert import DEFAULT, Converter, load
from blender import campath
from studio import film, given, making, manifest, merge, notes, patch, review, room, session
from studio.blender import Blender, BlenderError

FOLDERS = ("test/passes", "previz/passes", "passes")    # where run.py leaves passes
FULL = "passes"
CHANNELS = ("Combined", "Object Index.X", "Glossy Direct", "Depth.Z", "Normal.X", "Normal.Y", "Normal.Z")
HOOK = Path(__file__).resolve().parent / "blender" / "live_hook.py"
SAMPLES = 2                                             # of a live picture; a sharp one has more points per cell instead
CELLS = 60000                                           # largest look-around picture, in characters
DIFFERS = 0.1                                           # a character this much brighter or of another colour has changed
CAMERA, PATH = "@camera", "RENDER.camera"               # the edited camera path: among the page's values, and in the code
PATH_NOTE = "camera path, edited in the studio: added to where update() puts the camera (seconds, metres)"
SHOWN = 0.02                                            # a trail weaker than this cannot be seen


class StudioError(Exception):
    """Shown to the user as it is. `code` lets the page say it in the user's language."""

    def __init__(self, code, detail=""):
        super().__init__(f"{code}: {detail}" if detail else code)
        self.code, self.detail = code, detail


MOTION = 1100                                           # pixels of the longer side of a picture of the motion
PLAYED = [2, 2]                                         # points per character while it plays: with one, lines are thin and the glow is weak beside the finished video


def knobs_kind(k):
    """The kind of a knob whose value stands in the code, else None."""
    try:
        return knobs.kind(Project._targets(k)[0])
    except ValueError:
        return None


def _read_value(src, target):
    try:
        return patch.read(src, target)
    except patch.PatchError:
        return None


def _dump(src):
    return ast.dump(ast.parse(src))


def _number(v):
    return type(v) in (int, float) and math.isfinite(v)


def _comments(src):
    """[(line, text)] of the comments that stand at the left edge: the scene's own headings."""
    out, last = [], None
    for i, line in enumerate(src.splitlines(), 1):
        if line.startswith("#"):
            text = re.sub(r"^#[\s\-=#]*|[\s\-=]*$", "", line)
            if text and last != i - 1:                  # only the first line of a block
                out.append((i, text))
            last = i
    return out


class Project:
    """One studio.json, opened. A new one is opened when the file changes."""

    def __init__(self, path, blender="", draft=None):
        """draft: a folder with other versions of the files, to be shown instead of those on disk."""
        self.path, self.exe, self.is_draft = Path(path).resolve(), blender, draft is not None
        read = lambda p: (draft / notes.kept(self.path.parent, p) if draft else p).read_bytes().decode("utf-8")
        m = self.m = manifest.load(self.path, read(self.path))
        self.lock = threading.RLock()
        self.src, self.text = read(m["code"]), read(m["scene"])
        if draft and m["code"] != m["scene"] and self.src != m["code"].read_text(encoding="utf-8"):
            raise StudioError("other-file", m["code"].name)
        found = [d for d in FOLDERS if (m["out"] / d / "meta.json").is_file() and any((m["out"] / d).glob("[0-9]*.exr"))]
        if not found:
            raise StudioError("no-passes", f"run `run.py test` first; nothing rendered in {m['out'].name}/")
        self.folder = max(found, key=lambda d: (m["out"] / d / "meta.json").stat().st_mtime_ns)
        src = m["out"] / self.folder
        meta = json.loads((src / "meta.json").read_text())
        self.render, self.per = meta["render"], {int(k): v for k, v in meta["per_frame"].items()}
        self.files = {int(p.stem): p for p in sorted(src.glob("[0-9]*.exr")) if int(p.stem) in self.per}
        # a test folder is small and `run.py test` deletes it: hold it in memory. Longer renders are read as needed.
        self.hold = self.folder == FOLDERS[0] and not draft
        self.cache = OrderedDict()
        if self.hold:
            for f in self.files:
                self._passes(f)
        self.blender = Blender(blender, HOOK) if blender else None
        self.lent = None                                # a version that differs in converter values only: `blender` is the scene's, and these are its values
        self.out = m["out"]
        self.groups, self.members, self.made = [], [], []   # what the scene is made of, known once Blender has it open
        self.sent = None                                # the key of the scene that this was sent for
        self.arts, self.stills = (None, {}), {}
        self.stale = self._stale()
        self.knobs = [self._knob(k) for k in m["knobs"]]
        self.camera, self.camera_lock = self._written_path()
        self.outdated = set() if draft else session.reasons(self.out, self.knobs, self._first)

    def close(self):
        if self.blender and not self.lent:
            self.blender.close()

    # ---- values

    @staticmethod
    def _targets(k):
        return [f"{k['target']}.{i}" for i in range(3)] if k["type"] == "color" else [k["target"]]

    def _knob(self, k):
        k = dict(k, locked=None, value=None)
        lock = lambda code, detail="", **more: dict(k, locked={"code": code, "detail": detail}, **more)
        targets, color = self._targets(k), k["type"] == "color"
        whole = lambda v: v if color else v[0]
        try:
            k["kind"] = knobs.kind(targets[0])
        except ValueError as e:
            return lock("not-a-knob", str(e), kind="none")
        try:
            written = [patch.read(self.src, t) for t in targets]
        except patch.PatchError as e:
            return lock("not-writable", str(e))
        if k["kind"] == "rebuild":
            if None in written or color and not all(0 <= v <= 1 for v in written):
                return lock("not-writable", k["target"])
            k["linear"] = color                         # Blender's colours are linear, the converter's are not
            if not self.blender:
                return lock("no-blender", value=whole(written))
            if self.m["code"] != self.m["scene"]:       # the code is run by another file: its text cannot be swapped
                return lock("other-file", self.m["scene"].name, value=whole(written))
            return dict(k, value=whole(written))
        name = k["target"].split(".")[1]
        default = DEFAULT.get(name) if k["target"].count(".") == 1 and not color else None
        used = [knobs.get(self.render, t) for t in targets]
        used, written = ([default if v is None else v for v in x] for x in (used, written))
        if any(type(v) not in (int, float) for v in used) or None in written:
            return lock("not-in-passes", k["target"])
        if color and not all(0 <= v <= 1 for v in used):
            return lock("not-writable", k["target"])
        if any(abs(a - b) > 1e-9 for a, b in zip(used, written)):
            return lock("differs", f"{whole(written)} / {whole(used)}", value=whole(used))
        if name == "trail" and not (self.folder == FULL and self.has_full()):
            return lock("needs-full", value=whole(used))
        return dict(k, value=whole(used))

    def _first(self, k):
        """The value of a knob before the studio changed the scene for the first time."""
        old = sorted((self.out / "studio" / "history").glob(f"[0-9]*-{self.m['code'].name}"))
        try:
            src = old[0].read_text(encoding="utf-8")
            v = [patch.read(src, t) for t in self._targets(k)]
        except (IndexError, OSError, ValueError, SyntaxError, patch.PatchError):
            return k["value"]
        return k["value"] if None in v else v if k["type"] == "color" else v[0]

    def _written_path(self):
        """-> (the camera path in the code, why it cannot be edited here or None)."""
        try:
            keys = patch.read_list(self.src, PATH)
        except patch.PatchError as e:
            return [], {"code": "not-writable", "detail": str(e)}
        bad = campath.wrong(keys, self.render["frames"] / self.render["fps"])
        if bad:
            return [], {"code": "not-writable", "detail": bad}
        return keys, {"code": "other-file", "detail": self.m["scene"].name} if self.m["code"] != self.m["scene"] else None

    def _path(self, values):
        """The camera path to use: the one being tried, else the one in the code."""
        if not isinstance(values, dict) or CAMERA not in values:
            return self.camera
        keys = values[CAMERA]
        bad = campath.wrong(keys, self.render["frames"] / self.render["fps"])
        if bad or self.camera_lock:
            raise StudioError("bad-request", bad or "camera")
        return keys

    def _checked(self, values):
        """{id: value} from the page -> {target: number}, inside each knob's range. Colours give three targets."""
        by, out = {k["id"]: k for k in self.knobs}, {}
        if not isinstance(values, dict):
            raise StudioError("bad-request", "values")
        for kid, v in values.items():
            if kid == CAMERA:                           # not a knob: _path reads it
                continue
            k = by.get(kid)
            if not k or k["locked"]:
                raise StudioError("bad-request", str(kid)[:80])
            if k["type"] == "color":
                if not isinstance(v, list) or len(v) != 3 or not all(_number(x) and 0 <= x <= 1 for x in v):
                    raise StudioError("bad-request", str(kid)[:80])
                out.update(zip(self._targets(k), v))
            elif not _number(v) or not (min(k["min"], k["value"]) <= v <= max(k["max"], k["value"])):
                raise StudioError("bad-request", str(kid)[:80])
            else:
                out[k["target"]] = knobs.tidy(k["target"], v)
        return out

    def _saved(self):
        return {t: v for k in self.knobs if not k["locked"] for t, v in zip(self._targets(k), k["value"] if k["type"] == "color" else [k["value"]])}

    def _split(self, values):
        """-> (converter changes, scene changes), without those equal to the saved value."""
        saved = self._saved()
        changes = {t: v for t, v in self._checked(values).items() if v != saved[t]}
        scene = {t: v for t, v in changes.items() if knobs.kind(t) == "rebuild"}
        return {t: v for t, v in changes.items() if t not in scene}, scene

    # ---- rendered passes

    def _stale(self, folder=None):
        """Whether the scene has changed since these passes were made, as far as we can know."""
        d = self.m["out"] / (folder or self.folder)
        for name in ("scene.sha256", "scene.assumed"):  # the second: what the code was when the studio first saved over it
            try:
                made, now = (d / name).read_text().split(), knobs.fingerprint(self.src).split()
            except (OSError, SyntaxError):
                continue
            if made[:1] == now[:1]:
                return made != now
        return False

    def _passes(self, f):
        if self.hold and f in self.cache:               # never thrown out: no need to wait for a picture being drawn
            return self.cache[f]
        with self.lock:
            if f in self.cache:
                self.cache.move_to_end(f)
                return self.cache[f]
            try:
                px = load(self.files[f])
            except Exception as e:                      # deleted, or being written by a new render
                raise StudioError("frame-gone", str(f)) from e
            px = {k: v for k, v in px.items() if k in CHANNELS}
            self.cache[f] = px
            while not self.hold and len(self.cache) > 8:
                self.cache.popitem(last=False)
            return px

    def state(self):
        fps = self.render["fps"]
        length = self.render["frames"] / fps
        return {"title": self.m["title"], "knobs": [{**k, "outdated": k["id"] in self.outdated} for k in self.knobs],
                "paths": [p for p in session.paths(self.out, self.camera) if not campath.wrong(p["keys"], length)], "folder": self.folder, "fps": fps,
                "frames": self.render["frames"], "moments": sorted(self.files), "full": self.has_full(),
                "file": self.m["code"].name, "photo": bool(self.m["photo"]), "grid": [self.render["cols"], self.render["rows"]],
                "size": [self.render["cols"] * self.render["cell"][0], self.render["rows"] * self.render["cell"][1]],
                "cell": self.render["cell"], "look": self.m["look"], "live": bool(self.blender), "stale": self.stale, "restyle": self._behind(),
                "camera": self.camera, "camera_lock": self.camera_lock, "loop": bool(self.render.get("loop")), "film": self._film()}

    def _with(self, changes):
        render = copy.deepcopy(self.render)
        for target, v in changes.items():
            knobs.put(render, target, v)
        return render

    def image(self, values, frame, trail=False):
        """The frame as `run.py convert --only` would draw it with these values (uint8 array). trail: as in the video."""
        if frame not in self.files:
            raise StudioError("bad-request", "frame")
        render = self._with(self._split(values)[0])
        cv = Converter(render)
        if not trail:
            return cv.finish(self._art(cv, frame))
        k, art = cv.c["trail"], None
        for f, a in self._before(cv, frame):
            art = a.astype(np.float32) if art is None else np.maximum(art * k, a)
        return cv.finish(art)

    def _art(self, cv, frame):
        char, lum, col, _ = cv.frame(frame, self._passes(frame), self.per)
        return cv.paint(char, lum, col)

    def _before(self, cv, frame):
        """The frames whose trail still shows in this one, oldest first. Kept, so moving only the trail is quick."""
        k = cv.c["trail"]
        n = 0 if k <= SHOWN else min(12, math.ceil(math.log(SHOWN) / math.log(min(k, 0.95))))
        want = [f for f in range(frame - n, frame + 1)]
        want = [(f - 1) % cv.total + 1 for f in want] if cv.c["loop"] else [f for f in want if f >= 1]
        key = json.dumps({a: b for a, b in cv.c.items() if a != "trail"}, sort_keys=True)
        old = self.arts[1] if self.arts[0] == key else {}
        self.arts = (key, {f: old[f] if f in old else self._art(cv, f).astype(np.float16) for f in want})
        return [(f, self.arts[1][f]) for f in want]

    # ---- pictures for the page

    def preview(self, values, frame, fine=False):
        """The original camera. When the scene itself differs from the passes, Blender draws it (rough, then fine)."""
        if frame not in self.files:
            raise StudioError("bad-request", "frame")
        if self.stale or self._split(values)[1] or self._path(values) != self.camera:
            return self.look(values, frame, {"own": True, "fine": fine})
        trail = fine and self.folder == FULL and self.has_full()
        return self._jpeg(Image.fromarray(self.image(values, frame, trail)), {"live": False, "fine": True, "trail": trail})

    def still(self, kind, frame):
        """saved: the frame with the values in the code. thumb: the same, small. photo: the picture the scene came from."""
        if kind == "photo" and self.m["photo"]:
            try:
                im = ImageOps.exif_transpose(Image.open(self.m["photo"])).convert("RGB")
            except OSError as e:
                raise StudioError("bad-photo", self.m["photo"].name) from e
            im.thumbnail((1920, 1920))
        elif kind == "saved" and self.stale and self.blender:
            if frame not in self.stills:                # going back and forth between two scenes is slow: keep it
                self.stills[frame] = self.look({}, frame, {"own": True, "fine": True})
            return self.stills[frame]
        elif kind == "fresh" and self.blender:          # a small picture of the scene as it is now
            if ("fresh", frame) not in self.stills:
                im = Image.fromarray(self._draw({}, frame, {"own": True})["image"])
                im.thumbnail((320, 200))
                self.stills["fresh", frame] = self._jpeg(im)
            return self.stills["fresh", frame]
        elif kind in ("saved", "thumb"):
            im = Image.fromarray(self.image({}, frame))
            if kind == "thumb":
                im.thumbnail((320, 200))
        else:
            raise StudioError("bad-request", "kind")
        return self._jpeg(im)

    @staticmethod
    def _jpeg(im, info=None):
        buf = io.BytesIO()
        im.save(buf, "JPEG", quality=92, subsampling=0)
        return buf.getvalue(), "image/jpeg", info

    # ---- the open scene

    def _open(self, values):
        """Blender with the scene as these values make it."""
        if not self.blender:
            raise StudioError("no-blender")
        changes = self._split(values)[1]
        source, scene = (self.src, self.m["scene"])
        if self.m["code"] != scene:
            source = self.text
        try:
            source = patch.apply(source, changes)
        except patch.PatchError as e:
            raise StudioError("not-writable", str(e)) from e
        key = knobs.fingerprint(source) + knobs.fingerprint(self.src)
        if self.lent and self.blender.key not in (None, key):       # the scene went on to something else: from now on a Blender of its own
            self.blender, self.lent = Blender(self.exe, HOOK), None
        if self.blender.open(key, source, scene):
            self.groups, self.members, self.made = [], [], []
        if self.is_draft:                               # the frames on disk are of the scene, not of the draft
            self.render = self.lent or self.blender.hello["render"]
        return self.blender

    def _frame(self, frame):
        if type(frame) is not int or not 1 <= frame <= self.render["frames"]:
            raise StudioError("bad-request", "frame")
        return frame

    def space(self, values, frame, shapes=None):
        """The scene as shapes for the browser: u32 length, JSON, then the binary parts it lists. When `shapes` (what
        the page already has) still holds, only the places of the objects are sent."""
        with self.lock:
            b = self._open(values)
            q = {"frame": self._frame(frame)}
            edit = self._path(values)
            got = b.ask(op="pose", **q) if self.members else None
            parts = []
            if got is None or got["shapes"] != shapes:
                got = b.ask(op="space", **q)
                head = json.loads(b.take("space.json"))
                made = list(zip(head.pop("names"), head.pop("calls"), head.pop("parts")))
                self._group([c for _, c, _ in made])
                self.made = made
                got.update(head, groups=self.groups, members=self.members, path=b.hello["path"], full=True)
                parts.append(("vertices", b.take("space.bin")))
                for i, (w, h) in enumerate(got["pictures"]):
                    im = Image.frombytes("RGB", (w, h), (b.dir / f"picture{i}.rgb").read_bytes())   # bottom row first, as WebGL wants it
                    parts.append((f"picture{i}", self._jpeg(im)[0]))
            parts.append(("pose", b.take("pose.bin")))
            got["edit"] = edit                          # the page lays it over `camera` and `path`
            if got.get("full"):
                self.middles = np.concatenate([np.repeat([[(x[0] + x[3]) / 2, (x[1] + x[4]) / 2, (x[2] + x[5]) / 2, 1]], x[7], 0) for x in got["boxes"]]) if got["boxes"] else np.zeros((0, 4))
            self.sent = b.key
            n = len(self.members)
            self.centers = np.einsum("nij,nj->ni", np.frombuffer(parts[-1][1][:n * 48], "<f4").reshape(n, 3, 4), self.middles)
            got["bytes"] = [[n, len(p)] for n, p in parts]
            head = json.dumps(got).encode()
            head += b" " * (-(len(head) + 4) % 4)
            body = b"".join(p + b"\0" * (-len(p) % 4) for _, p in parts)
            return struct.pack("<I", len(head)) + head + body, "application/octet-stream"

    def share(self, other):
        """Two projects with one Blender, a scene and its version: what one knows of the open scene, the other need not ask."""
        if self.blender and other.blender is self.blender and not self.members and other.members and other.sent == self.blender.key:
            self.groups, self.members, self.made, self.middles, self.sent = other.groups, other.members, other.made, other.middles, other.sent

    def _group(self, calls):
        """Sort thousands of objects into the parts a person would name: first by `parts` of studio.json (a piece of
        code that made them), else by the comment that heads the code that made them."""
        code = self.text
        lines, heads = code.splitlines(), _comments(code)
        starts = sorted(n.lineno for n in ast.parse(code).body)
        text = lambda n: lines[n - 1] if 0 < n <= len(lines) else ""

        @functools.lru_cache(None)
        def place(call):
            for i, p in enumerate(self.m["parts"]):
                if any(p["code"] in text(n) for n in call):
                    return i, p["label"], call[0]
            if not call:
                return 1e6, "?", 0
            top = max((s for s in starts if s <= call[-1]), default=call[-1])
            head = [h for h in heads if h[0] <= top]
            if not head:
                return 1000 + top, f"{self.m['scene'].name}:{top}", top
            label = re.split(r"(?<=\w)[:.(;]|, ", head[-1][1])[0].strip()
            return 1000 + head[-1][0], label[:48], call[0]

        found = {}
        self.members = []
        for call in calls:
            order, label, line = place(tuple(call))
            g = found.setdefault(label, {"label": label, "order": order, "count": 0, "lines": []})
            g["count"] += 1
            if line and line not in g["lines"]:
                g["lines"].append(line)
            self.members.append(label)
        self.groups = sorted(found.values(), key=lambda g: g["order"])
        at = {g["label"]: i for i, g in enumerate(self.groups)}
        self.members = [at[x] for x in self.members]
        for g in self.groups:
            g["lines"].sort()
            g["code"] = text(g["lines"][0]).strip()[:100] if g["lines"] else ""

    def look(self, values, frame, view):
        got = self._draw(values, frame, view)
        return self._jpeg(Image.fromarray(got["image"]), got["info"])

    def _draw(self, values, frame, view):
        with self.lock:
            return self._drawn(values, frame, view)()

    def _drawn(self, values, frame, view):
        """The scene from any camera, as characters. Blender's part is done now, the characters by the function that this
        returns: it needs no lock, so that Blender can go on with the next picture meanwhile. view: {"own": true} is the original camera, otherwise
        {"eye": [x, y, z], "quat": [w, x, y, z], "tan": tangent of half the height, "cols", "rows"}; plus "fine",
        "hide": [groups], "cut": [object numbers, walls in the way], "empty": show where nothing was built."""
        with self.lock:
            if self.is_draft:
                self._open(values)                      # its own size, length and converter values
            f, v = self._frame(frame), view if isinstance(view, dict) else {}
            own, fine = bool(v.get("own")), bool(v.get("fine"))
            render = self._with(self._split(values)[0])
            q = {"frame": f, "cols": render["cols"], "rows": render["rows"], "cell": render["cell"], "view": None, "camera": self._path(values),
                 "sub": render["sub"] if fine else [min(a, b) for a, b in zip(render["sub"], v["sub"] if v.get("sub") == PLAYED else [1, 1])], "samples": SAMPLES}
            if not own:
                eye, quat = v.get("eye"), v.get("quat")
                ok = all(isinstance(x, list) and len(x) == n and all(map(_number, x)) for x, n in ((eye, 3), (quat, 4)))
                if not ok or not _number(v.get("tan")) or not 0.01 <= v["tan"] <= 10 or max(map(abs, eye)) > 1e6 or not any(quat):
                    raise StudioError("bad-request", "view")
                if not all(type(v.get(k)) is int and 16 <= v[k] for k in ("cols", "rows")) or v["cols"] * v["rows"] > CELLS:
                    raise StudioError("bad-request", "size")
                q.update(cols=v["cols"], rows=v["rows"], view={"eye": eye, "quat": quat, "tan": v["tan"]})
            b = self._open(values)
            hide = {g for g in v.get("hide") or [] if type(g) is int}
            cut = {i for i in v.get("cut") or [] if type(i) is int} if not own else set()
            if (hide or cut) and self.members:
                q["hide"] = [i for i, g in enumerate(self.members) if g in hide or i in cut]
            asked = b.key, json.dumps(q, sort_keys=True)
            if b.drawn[0] != asked:                     # two versions side by side often differ in converter values only
                got = b.ask(op="render", **q)
                path = b.dir / got["file"]
                try:
                    b.drawn = asked, {k: a for k, a in load(path).items() if k in CHANNELS}, got
                finally:
                    path.unlink(missing_ok=True)
            _, px, got = b.drawn
            render.update(cols=q["cols"], rows=q["rows"], sub=q["sub"])
            per, off = b.past(q["camera"]), []
            per[f] = got["extras"]
            if not own:                                 # opening and closing fades would only leave the picture dark
                render.update(reveal=0, fade_out=0)
                keep = [e for e in render.get("emitters", []) if e["kind"] == "snow"]     # the others are tied to the original camera
                off = sorted({e["kind"] for e in render.get("emitters", [])} - {"snow"})
                render["emitters"] = keep
            if "lines" in render and "lines" not in per[f]:
                del render["lines"]
                off.append("lines")

        def characters():
            cv = Converter(render)
            char, lum, col, depth = cv.frame(f, px, per)
            img, void = cv.finish(cv.paint(char, lum, col)), np.isinf(depth)
            if v.get("empty") and not own:
                img = np.maximum(img, (np.repeat(np.repeat(void, cv.ch, 0), cv.cw, 1)[..., None] * 38).astype(np.uint8))
            return {"image": img, "info": {"live": True, "fine": fine, "empty": round(float(void.mean()), 3), "off": off}, "px": px, "cv": cv}
        return characters

    # ---- comments for the agent

    def note(self, d):
        """Keep a comment with everything the agent needs: what is meant, where in the code it is made, and pictures."""
        text, box, picks = d.get("text"), d.get("box"), d.get("picks", [])
        if not isinstance(text, str) or not text.strip() or len(text) > 4000:
            raise StudioError("bad-request", "text")
        if box is not None and not (isinstance(box, list) and len(box) == 4 and all(map(_number, box)) and 0 <= box[0] < box[2] <= 1 and 0 <= box[1] < box[3] <= 1):
            raise StudioError("bad-request", "box")
        view, on = d.get("view"), d.get("review")
        if not isinstance(view, dict):
            raise StudioError("bad-request", "view")
        if on is not None and not review.about(self.out, on):
            raise StudioError("bad-request", "review")
        added = given.claim(self.out, d.get("given"))
        with self.lock:
            files = {self.path, self.m["code"], self.m["scene"]}
            if self.m["code"].read_bytes().decode("utf-8") != self.src:
                raise StudioError("code-changed", self.m["code"].name)
            f, values = self._frame(d.get("frame")), d.get("values", {})
            self._open(values)
            if not self.members:
                self.space(values, f)
            if not isinstance(picks, list) or not all(type(i) is int and 0 <= i < len(self.members) for i in picks):
                raise StudioError("bad-request", "picks")
            self.space(values, f)                       # where everything is at this moment
            got = self._draw(values, f, {**view, "fine": True, "empty": True})
            cells = self._cells(got)
            inside, chosen = self._inside(box, cells["part"].shape), set(picks)
            mine, others = {self.made[i][2] for i in picks}, {m[2] for i, m in enumerate(self.made) if i not in chosen}
            here = np.isin(cells["part"], list(mine - others)) | np.isin(cells["part"], list(mine & others)) & inside    # some objects share a number
            size = lambda a: round(float(a.mean()), 3) if a.size else 0
            note = {"text": text.strip(), "review": on, "frame": f, "seconds": round((f - 1) / self.render["fps"], 2), "view": view, "box": box,
                    "camera": self._camera(view, box, cells, here & inside if (here & inside).any() else inside),
                    "parts": self._parts(picks, cells["part"], inside), "also": self._also(cells["part"], inside, mine) if box else [], "empty": size(cells["part"][inside] == 0),
                    "unsaved": [{"id": k["id"], "label": k["label"], "target": k["target"], "saved": k["value"], "tried": values[k["id"]]}
                                for k in self.knobs if k["id"] in values and values[k["id"]] != k["value"]]
                               + ([{"id": CAMERA, "label": "camera path", "target": PATH, "saved": self.camera, "tried": self._path(values)}] if self._path(values) != self.camera else []),
                    "cut_at": [[round(float(x), 4) for x in self.centers[i]] for i in view.get("cut") or [] if type(i) is int and 0 <= i < len(self.members)]}
            shot, colour = Image.fromarray(got["image"]), self._colour(got)
            pictures = {"ascii.png": self._png(shot), "marked.png": self._png(self._mark(colour, box, here)), "before.jpg": self._jpeg(shot)[0], "cells.npz": self._npz(cells, here)}
            return notes.create(self.out, note, self.path.parent, files, pictures, added)

    @staticmethod
    def _png(im):
        buf = io.BytesIO()
        im.save(buf, "PNG")
        return buf.getvalue()

    @staticmethod
    def _npz(cells, here):
        buf = io.BytesIO()
        np.savez_compressed(buf, tone=cells["tone"], part=cells["part"] > 0, here=here)
        return buf.getvalue()

    @staticmethod
    def _inside(box, shape):
        rows, cols = shape
        ok = np.ones(shape, bool)
        if box:
            y, x = (np.arange(rows) + .5) / rows, (np.arange(cols) + .5) / cols
            ok = ((y >= box[1]) & (y <= box[3]))[:, None] & ((x >= box[0]) & (x <= box[2]))
        return ok

    def _cells(self, got):
        """Per character: how bright and which colour the surface is (0..1), which object, how far."""
        c, cv = got["cv"].cells(got["px"]), got["cv"]
        lum = np.clip((c["lum"] / cv.c["exposure"]) ** cv.c["gamma"], 0, 1)
        return {"tone": (c["tone"] * lum[..., None] * (c["part"] > 0)[..., None]).astype(np.float32), "part": c["part"], "depth": c["depth"]}

    def _colour(self, got):
        """Blender's own colours, the size of the character picture: shapes are easier to tell there."""
        rgb = np.clip(got["px"]["Combined"][..., :3] / self.render.get("exposure", DEFAULT["exposure"]) * 0.7, 0, 1) ** (1 / 2.2)
        h, w = got["image"].shape[:2]
        return Image.fromarray((rgb * 255).astype(np.uint8)).resize((w, h), Image.BILINEAR)

    def _mark(self, im, box, here):
        im, (w, h) = im.copy(), im.size
        rows, cols = here.shape
        rim = here & ~(np.roll(here, 1, 0) & np.roll(here, -1, 0) & np.roll(here, 1, 1) & np.roll(here, -1, 1))
        d, a, b = ImageDraw.Draw(im), w / cols, h / rows
        for i, j in zip(*np.nonzero(rim)):
            d.rectangle([j * a, i * b, (j + 1) * a - 1, (i + 1) * b - 1], outline=(255, 150, 40))
        if box:
            d.rectangle([box[0] * w, box[1] * h, box[2] * w - 1, box[3] * h - 1], outline=(255, 255, 255), width=3)
        return im

    def _parts(self, picks, seen, inside):
        """What was picked, by part: how many of how many, how much of the box it fills, and the lines that make it
        (line number: code, from the call that made the object outwards)."""
        lines = self.text.splitlines()
        total = max(1, int(inside.sum()))
        by = {}
        for i in picks:
            by.setdefault(self.members[i], []).append(i)
        out = []
        for g, mine in sorted(by.items(), key=lambda x: -len(x[1])):
            made = {}
            for i in mine:
                made.setdefault(tuple(self.made[i][1]), []).append([round(float(x), 2) for x in self.centers[i]])
            out.append({"label": self.groups[g]["label"], "objects": len(mine), "of": self.groups[g]["count"],
                        "fills": round(int((np.isin(seen, [self.made[i][2] for i in mine]) & inside).sum()) / total, 3),
                        "made_by": [{"code": {str(k): lines[k - 1].strip()[:160] for k in c if 0 < k <= len(lines)}, "objects": len(at), "centers": at[:6]}
                                    for c, at in sorted(made.items(), key=lambda x: -len(x[1]))[:12]]})
        return sorted(out, key=lambda p: -p["fills"])

    def _also(self, seen, inside, mine):
        """What else can be seen in the box but was not picked: a box often leaves out what the text is about."""
        shown = set(np.unique(seen[inside]).tolist()) - {0} - mine
        found = self._parts([i for i, m in enumerate(self.made) if m[2] in shown], seen, inside)
        return [{**p, "made_by": [{**m, "centers": m["centers"][:3]} for m in p["made_by"][:3]]} for p in found if p["fills"] >= .01][:6]

    def _camera(self, view, box, cells, where):
        """The camera, and the place in the scene the comment is about (None when only empty space is there)."""
        eye, quat, tan = view.get("eye"), view.get("quat"), view.get("tan")
        ok = isinstance(eye, list) and isinstance(quat, list) and len(eye) == 3 and len(quat) == 4 and all(map(_number, [*eye, *quat, tan]))
        if not ok:
            return {"original": bool(view.get("own"))}
        w, *q = quat
        def turn(v):
            t = 2 * np.cross(q, v)
            return np.asarray(v) + w * t + np.cross(q, t)
        rows, cols = cells["part"].shape
        wide = view.get("wide") if _number(view.get("wide")) else 1             # see `camera` in live_hook.py
        shape = cols * self.render["cell"][0] / (rows * self.render["cell"][1]) * wide
        shift = view.get("shift") if isinstance(view.get("shift"), list) and len(view["shift"]) == 2 and all(map(_number, view["shift"])) else [0, 0]
        box = box or [0, 0, 1, 1]
        solid = where & (cells["part"] > 0)
        i, j = (np.median(x) for x in np.nonzero(solid)) if solid.any() else ((box[1] + box[3]) / 2 * rows - .5, (box[0] + box[2]) / 2 * cols - .5)
        ray = turn([((j + .5) / cols * 2 - 1) * tan * shape + 2 * shift[0] * tan, (1 - (i + .5) / rows * 2) * tan + 2 * shift[1] * tan, -1.0])
        r3 = lambda v: [round(float(x), 3) for x in v]
        depth = float(np.median(cells["depth"][solid])) if solid.any() else None
        return {"original": bool(view.get("own")), "eye": r3(eye), "toward": r3(ray / np.linalg.norm(ray)),
                "place": r3(np.asarray(eye) + ray * depth) if depth is not None and depth < 1e5 else None}

    def _noted(self, n):
        d = notes.folder(self.out, n) if type(n) is int and n > 0 else None
        if not d or not (d / "note.json").is_file():
            raise notes.NoteError("note-gone")
        return d, json.loads((d / "note.json").read_text(encoding="utf-8"))

    def note_picture(self, n, kind, k=None):
        d, _ = self._noted(n)
        p = d / {"before": "before.jpg", "after": "after.jpg", "changed": "changed.jpg"}.get(kind, "?")
        if kind == "before" and self._moved_on(d) and (d / "before-now.jpg").is_file():
            p = d / "before-now.jpg"
        if kind == "step" and type(k) is int and k > 0:
            p = d / "steps" / f"{k:03d}.jpg"
        if kind == "given" and type(k) is int and k > 0:
            p = given.path(d, k)
        if kind == "after" and not p.is_file() and p.with_suffix(".png").is_file():      # answers of the first version of the studio
            return p.with_suffix(".png").read_bytes(), "image/png"
        if not p.is_file():
            raise StudioError("bad-request", "kind")
        return p.read_bytes(), "image/jpeg"

    # ---- the drafts of the agent

    def draft(self, n):
        """The scene as comment n would leave it: another project, with a Blender of its own."""
        d, _ = self._noted(n)
        if not (d / "draft").is_dir():
            raise notes.NoteError("note-gone")
        return Project(self.path, blender=self.exe, draft=self._fitted(n, d))

    def version(self, folder):
        """The scene as the files in this folder make it: another project, with a Blender of its own unless only
        converter values differ. Then the one that is open will do."""
        p = Project(self.path, blender=self.exe, draft=folder)
        own = {t: v for k in p.knobs if knobs_kind(k) == "instant" for t in self._targets(k) for v in [_read_value(p.src, t)] if v is not None}
        here = {t: _read_value(self.src, t) for t in own}
        try:
            alike = None not in here.values() and _dump(patch.apply(p.src, here)) == _dump(self.src) and (p.m["code"] == p.m["scene"] or p.text == self.text)
        except (patch.PatchError, SyntaxError):
            alike = False
        if alike and self.blender and p.m["code"] == self.m["code"]:
            p.blender, p.lent = self.blender, self._with(own)
        return p

    def motion(self, values, frame, view, fine=False):
        """One of the pictures that make the page's preview of the motion, quickly. -> a function that gives the JPEG: as
        for _drawn, what is left to do then needs no Blender (or asks it for a word only)."""
        with self.lock:
            if self.is_draft:
                self._open({})                          # it knows how long it is only once it is open
                frame = max(1, min(frame, self.render["frames"]))
            characters = self._drawn(values, frame, {**view, "fine": fine, "sub": PLAYED})      # never from the test frames: both sides of a comparison are drawn the same way

        def picture():
            im = Image.fromarray(characters()["image"])
            if not fine:
                im.thumbnail((MOTION, MOTION), Image.Resampling.BILINEAR)
            buf = io.BytesIO()
            im.save(buf, "JPEG", quality=92 if fine else 82)
            return buf.getvalue()
        return picture

    def _moved_on(self, d):
        """Whether the scene has changed since the comment was made."""
        return any(p.read_bytes() != (d / "was" / notes.kept(self.path.parent, p)).read_bytes() for p in self.files_of_scene())

    def _fitted(self, n, d):
        """Folder with the scene as it would be with comment n in it: its draft, or, when others went in since, the draft
        laid over them. When the two do not fit, the draft alone."""
        if not self._moved_on(d):
            return d / "draft"
        try:
            texts = self._merged({p: p.read_bytes().decode("utf-8") for p in self.files_of_scene()}, n, False)
        except (merge.Overlap, manifest.ManifestError, SyntaxError):
            return d / "draft"
        (d / "fitted").mkdir(exist_ok=True)
        for p, text in texts.items():
            session.write_atomic(d / "fitted" / notes.kept(self.path.parent, p), text)
        return d / "fitted"

    def mark(self, n):
        """Changes whenever the draft does, or the scene under it."""
        d = self._noted(n)[0]
        if not self._moved_on(d):
            return notes.stamp(d)
        return notes.stamp(d) + "+" + hashlib.sha256(b"\0".join(p.read_bytes() for p in self.files_of_scene())).hexdigest()[:16]

    def _basis(self, d, note):
        """What to compare with: the scene as it is now, from where the comment was made. -> name of the kept cells"""
        if not self._moved_on(d) or self._fitted(note["id"], d).name == "draft":
            (d / "before-now.jpg").unlink(missing_ok=True)
            return "cells.npz"
        f = min(note["frame"], self.render["frames"])
        self.space({}, f)
        got = self._draw({}, f, self._stand(note))
        cells, here = self._cells(got), np.load(d / "cells.npz")["here"]
        (d / "before-now.jpg").write_bytes(self._jpeg(Image.fromarray(got["image"]))[0])
        (d / "cells-now.npz").write_bytes(self._npz(cells, here if here.shape == cells["part"].shape else np.zeros(cells["part"].shape, bool)))
        return "cells-now.npz"

    def _stand(self, note):
        """The view of a comment, for the scene that is open."""
        names, view, cut = {g["label"]: i for i, g in enumerate(self.groups)}, note["view"], np.asarray(note.get("cut_at") or np.zeros((0, 3)))
        cut = [i for i, c in enumerate(self.centers) if (np.abs(cut - c).max(-1) < 2e-3).any()] if len(cut) else []
        return {**view, "hide": [names[x] for x in view.get("hidden") or [] if x in names], "cut": cut, "fine": True, "empty": True}

    def compare(self, d, note, mark, cells="cells.npz"):
        """Called on a draft: the scene from where the comment was made, and how much changed that the user had not picked."""
        values = {k["id"]: k["tried"] for k in note["unsaved"] if any(k["id"] == x["id"] and not x["locked"] for x in self.knobs)}
        path = next((k["tried"] for k in note["unsaved"] if k["id"] == CAMERA), None)
        if path is not None and not self.camera_lock and self.camera == note["unsaved"][-1]["saved"] and not campath.wrong(path, self.render["frames"] / self.render["fps"]):
            values[CAMERA] = path                       # unless the draft itself changes the path
        if cells != "cells.npz":                        # the scene has moved on: only this change, on what is there now
            values = {}
        f = min(note["frame"], self.render["frames"])
        self.space(values, f)                           # names and numbers of the objects: they may have moved
        got = self._draw(values, f, self._stand(note))
        now, was = self._cells(got), np.load(d / cells)
        im = Image.fromarray(got["image"])
        info = {"outside": None, "inside": None, "picked": bool(was["here"].any()), "draft": mark, "frames": self.render["frames"]}
        if was["part"].shape == now["part"].shape:
            moved = np.abs(now["tone"] - was["tone"]).max(-1) > DIFFERS
            asked = was["here"] if was["here"].any() else self._inside(note["box"], moved.shape) if note["box"] else np.ones_like(moved)
            rest = moved & ~asked
            info.update(outside=round(float(rest.sum() / max(1, (~asked).sum())), 4), inside=round(float((moved & asked).sum() / max(1, asked.sum())), 4))
            dim = np.asarray(im) // 3
            big = lambda a: np.repeat(np.repeat(a, got["cv"].ch, 0), got["cv"].cw, 1)[..., None]
            shown = np.where(big(moved), np.maximum(np.asarray(im), np.where(big(rest), (150, 60, 40), (45, 50, 95))), dim)
            (d / "changed.jpg").write_bytes(self._jpeg(Image.fromarray(shown.astype(np.uint8)))[0])
        (d / "after.jpg").write_bytes(self._jpeg(im)[0])
        session.write_atomic(d / "review.json", json.dumps(info))      # last: it says the pictures are of this draft
        return info, im, self._colour(got)

    def glance(self, n, text="", frames=()):
        """For the agent: its draft from where the comment was made, and moments of the video when asked for."""
        d, note = self._noted(n)
        p = self.draft(n)
        try:
            info, im, colour = p.compare(d, note, self.mark(n), self._basis(d, note))
            im.save(d / "now.png")
            colour.save(d / "now-color.png")
            made = [d / "now.png", d / "now-color.png"]
            for f in map(p._frame, frames):             # the draft can be longer than the scene
                shot = p._draw({}, f, {"own": True, "fine": True})
                made.append(d / f"video-{f:04d}.png")
                Image.fromarray(shot["image"]).save(made[-1])
        finally:
            p.close()
        notes.step(self.path, n, text or "…", self._jpeg(im)[0])
        return {"id": n, "frame": note["frame"], "in_the_video": bool(note["view"].get("own")), "changed_outside": info["outside"],
                "changed_inside": info["inside"], "pictures": [str(x) for x in made]}

    def review(self, n, trial):
        """What changed, for the page. The pictures are there already when the agent looked at its last version; else `trial()` draws them."""
        d, note = self._noted(n)
        try:
            info = json.loads((d / "review.json").read_text())
        except (OSError, ValueError):
            info = {}
        mark = self.mark(n)
        if info.get("draft") != mark:
            cells = self._basis(d, note)
            info = trial().compare(d, note, mark, cells)[0]
        return {k: info.get(k) for k in ("outside", "inside", "picked", "frames")}      # frames: of the draft, which can be longer than the scene

    def files_of_scene(self):
        return sorted({self.path, self.m["code"], self.m["scene"]})

    def _merged(self, texts, n, back):
        """texts: {path: text}, with comment n laid over them (or, `back`, taken out again)."""
        d, out = notes.folder(self.out, n), {}
        for p, ours in texts.items():
            old, new = ((d / x / notes.kept(self.path.parent, p)).read_bytes().decode("utf-8") for x in ("was", "draft"))
            out[p] = (merge.manifest if p == self.path else merge.text)(*((new, ours, old) if back else (old, ours, new)))
        manifest.load(self.path, out[self.path])
        for p in out:
            if p != self.path:
                ast.parse(out[p])
        return out

    def _builds(self, texts, ready=None):
        """Merged code can fit together and still not run: have Blender try it. -> RENDER as the scene now has it, or None.
        ready: the draft that was compared last. When that is the very same scene, its Blender has it built: take that one."""
        if not self.blender:
            return None
        code, scene = texts[self.m["code"]], texts[self.m["scene"]]
        if self.m["code"] != self.m["scene"]:
            return None
        self.groups, self.members, self.made = [], [], []
        key = knobs.fingerprint(scene) + knobs.fingerprint(code)
        if ready and ready.blender and ready.blender.key == key:
            self.blender, ready.blender = ready.blender, self.blender
        if self.blender.open(key, scene, self.m["scene"]):
            return self.blender.hello["render"]
        now = knobs.written(scene)                      # it stood open already, perhaps since other converter values were in the code
        if now is None:
            self.blender.close()
            self.blender.open(key, scene, self.m["scene"])
            return self.blender.hello["render"]
        return {**{k: v for k, v in self.blender.hello["render"].items() if k not in knobs.INSTANT | knobs.OVERLAYS}, **now}

    def merge(self, ids, back=False, ready=None):
        """Take comments into the scene, in this order. -> {id: None, or why it could not go in}. Nothing is written when none could."""
        with self.lock:
            texts = start = {p: p.read_bytes().decode("utf-8") for p in self.files_of_scene()}
            wrong, render, went = {}, None, []
            for n in ids:
                self._noted(n)
                try:
                    texts, wrong[n] = self._merged(texts, n, back), None
                    went.append((n, texts))
                except (merge.Overlap, manifest.ManifestError, SyntaxError) as e:
                    wrong[n] = str(e)
            try:
                render = self._builds(texts, ready) if went else None
            except BlenderError as first:               # find out which one breaks it
                texts, tried = start, went
                went = []
                for n, _ in tried:
                    try:
                        if len(tried) == 1:
                            raise first
                        new = self._merged(texts, n, back)
                        render = self._builds(new)
                        texts = new
                        went.append((n, new))
                    except (BlenderError, merge.Overlap, manifest.ManifestError, SyntaxError) as e:
                        wrong[n] = str(e)
            for p in texts:
                if texts[p] != start[p]:
                    session.keep(self.out, p)
                    session.write_atomic(p, texts[p])
            if went and render:
                self._tell_converter(render)
            return wrong

    def _tell_converter(self, render):
        """The converter's values stand in the rendered frames too: bring them in line with the scene. -> whether they were others"""
        moved = False
        for folder in FOLDERS:
            p = self.out / folder / "meta.json"
            if p.is_file():
                meta = json.loads(p.read_text())
                old = json.dumps(meta["render"], sort_keys=True)
                for key in knobs.INSTANT | knobs.OVERLAYS:
                    meta["render"].pop(key, None)
                    if key in render:
                        meta["render"][key] = render[key]
                if json.dumps(meta["render"], sort_keys=True) != old:
                    moved = True
                    session.write_atomic(p, json.dumps(meta))
        return moved

    def become(self, texts):
        """Another version of the scene takes the place of this one. texts: {path: text}. -> what the video needs now."""
        with self.lock:
            m = manifest.load(self.path, texts.get(self.path))
            start = {p: p.read_bytes().decode("utf-8") if p.is_file() else None for p in texts}
            for p in texts:
                if p != self.path:
                    ast.parse(texts[p])
            render = self._builds(texts) if m["code"] == self.m["code"] and m["scene"] == self.m["scene"] else None
            if render is None and m["code"] in texts:   # no Blender to ask: the values that can be turned here can be read from the code
                render = copy.deepcopy(self.render)
                for t in (t for k in m["knobs"] for t in self._targets(k) if knobs.kind(t) == "instant"):
                    try:
                        v = patch.read(texts[m["code"]], t)
                    except patch.PatchError:
                        continue
                    if v is not None:
                        knobs.put(render, t, v)
            stamp = knobs.fingerprint(self.src)
            for d in FOLDERS:                           # passes without a stamp: remember which code we took them for
                p = self.out / d
                if p.is_dir() and not (p / "scene.sha256").is_file() and not (p / "scene.assumed").is_file():
                    session.write_atomic(p / "scene.assumed", stamp + "\n")
            for p in texts:
                if texts[p] != start[p]:
                    if start[p] is not None:
                        session.keep(self.out, p)
                    session.write_atomic(p, texts[p])
            other = render is not None and self._tell_converter(render)
            self.src = texts.get(m["code"], self.src)
            if self._stale():
                return "render"
            return "restyle" if other and self.has_full() else "none"

    def film_file(self):
        """The finished video, when it is whole and shows the scene as it is."""
        mp4, last = self.out / f"{self.m['scene'].stem}.mp4", self.out / FULL / f"{self.render['frames']:04d}.exr"
        try:
            return mp4 if self._film()["fresh"] and (not self.has_full() or mp4.stat().st_mtime >= last.stat().st_mtime) else None
        except OSError:
            return None

    def moment(self, frame):
        """JPEG of a moment of the video, sharp. For a version, whose frames were never rendered."""
        self._open({})                                  # it knows how long it is only once it is open
        return self._jpeg(Image.fromarray(self._draw({}, max(1, min(frame, self.render["frames"])), {"own": True, "fine": True})["image"]))[0]

    def rebase(self, n, why):
        """Comment n did not fit on the code as it is now: give it back to the agent, starting from that code."""
        d, note = self._noted(n)
        with self.lock:
            notes.redo(self.out, n, self.files_of_scene(), self.path.parent, why)
            try:                                        # `before` is now the scene with the others in it
                self.space({}, min(note["frame"], self.render["frames"]))
                names = {g["label"]: i for i, g in enumerate(self.groups)}
                got = self._draw({}, min(note["frame"], self.render["frames"]), {**note["view"], "hide": [names[x] for x in note["view"].get("hidden") or [] if x in names], "fine": True, "empty": True})
            except (StudioError, BlenderError):
                return
            cells, here = self._cells(got), np.load(d / "cells.npz")["here"]
            (d / "before.jpg").write_bytes(self._jpeg(Image.fromarray(got["image"]))[0])
            if here.shape == cells["part"].shape:
                (d / "cells.npz").write_bytes(self._npz(cells, here))

    # ---- saving

    def has_full(self):
        d = self.m["out"] / FULL
        return (d / "meta.json").is_file() and (d / f"{self.render['frames']:04d}.exr").is_file()

    def save(self, values, frame=None):
        with self.lock:
            code = self.m["code"]
            if self.is_draft or code.read_bytes().decode("utf-8") != self.src:
                raise StudioError("code-changed", code.name)
            instant, scene = self._split(values)
            changes = {**instant, **scene}
            path, was = self._path(values), self.camera
            if not changes and path == was:
                return {"changed": [], "next": "none"}
            try:
                new = patch.apply(self.src, changes)
                if path != was:
                    new = patch.put_list(new, PATH, path, PATH_NOTE)
            except patch.PatchError as e:
                raise StudioError("not-writable", str(e)) from e
            session.keep(self.m["out"], code)
            if scene or path != was:                                   # passes without a stamp: remember which code we took them for
                for d in FOLDERS:
                    p = self.m["out"] / d
                    if p.is_dir() and not (p / "scene.sha256").is_file() and not (p / "scene.assumed").is_file():
                        session.write_atomic(p / "scene.assumed", knobs.fingerprint(self.src) + "\n")
            session.write_atomic(code, new)
            self.src = new
            if code == self.m["scene"]:
                self.text = new
            for t, v in instant.items():
                knobs.put(self.render, t, v)
            for d in FOLDERS:                           # the converter reads meta.json, not the scene
                p = self.m["out"] / d / "meta.json"
                if instant and p.is_file():
                    meta = json.loads(p.read_text())
                    for t, v in instant.items():
                        knobs.put(meta["render"], t, v)
                    session.write_atomic(p, json.dumps(meta))
            changed = []
            for k in self.knobs:
                mine = [t for t in self._targets(k) if t in changes]
                if mine and not k["locked"]:
                    old = k["value"]
                    k["value"] = [changes.get(t, o) for t, o in zip(self._targets(k), old)] if k["type"] == "color" else changes[mine[0]]
                    changed.append({"id": k["id"], "label": k["label"], "target": k["target"], "before": old, "after": k["value"]})
            if path != was:
                self.camera = path
                changed.append({"id": CAMERA, "label": "camera path", "target": PATH, "before": was, "after": path})
            self.stale, self.stills = self._stale(), {}
            step = "render" if self.stale else "restyle" if self.has_full() else "none"
            session.record(self.m["out"], {"event": "save", "file": code.name, "frame": frame, "changed": changed, "next": step})
            self.outdated = session.reasons(self.out, self.knobs, self._first)
            return {"changed": changed, "next": step, "stale": self.stale, "paths": self.state()["paths"], "outdated": sorted(self.outdated)}

    def _film(self):
        """The finished video. fresh: it shows the scene as it is saved."""
        mp4 = self.m["out"] / f"{self.m['scene'].stem}.mp4"
        got = film.current(self.m["out"], mp4, self.render["frames"])
        if room.tidied(self.out) and not self.has_full():      # its frames were deleted since
            return {**got, "fresh": mp4.is_file() and room.shows(self.out, (self.m["scene"], self.m["code"]))}
        return {**got, "fresh": mp4.is_file() and self.has_full() and not self._stale(FULL) and not self._behind()}

    def _behind(self):
        """Converter values were saved after the video was made, and its passes are still good: it can be made again."""
        film = self.m["out"] / f"{self.m['scene'].stem}.mp4"
        if self.stale or not self.has_full() or not film.is_file():
            return False
        return any(e.get("event") in ("save", "version") and e.get("next") == "restyle" and e.get("changed") and session.moment(e) > film.stat().st_mtime for e in session.events(self.out))

    def restyle_args(self):
        return ["restyle", str(self.m["scene"]), "--out", str(self.m["out"])]


def main():
    if sys.argv[1] == "look":                           # run.py studio-look: one picture, no server
        path, n, blender, text, frames = sys.argv[2:]
        try:
            notes._open(path, int(n))
            notes.drafts(Path(path).resolve(), notes.folder(manifest.load(path)["out"], int(n)))
            p = Project(Path(path), blender=blender)
            with making.looking(p.out):
                print(json.dumps(p.glance(int(n), text, [int(f) for f in frames.split(",") if f]), ensure_ascii=False, indent=2))
        except (StudioError, BlenderError, notes.NoteError) as e:
            raise SystemExit(f"studio-look: {e}")
        return
    from studio.server import serve
    ap = argparse.ArgumentParser(prog="run.py studio")
    ap.add_argument("manifest", metavar="FOLDER", help="a project (or its studio.json), or a folder with several projects")
    ap.add_argument("--port", type=int, default=8765)
    ap.add_argument("--host", default="127.0.0.1")
    ap.add_argument("--no-open", action="store_true")
    ap.add_argument("--run-py", required=True, help=argparse.SUPPRESS)
    ap.add_argument("--venv", required=True, help=argparse.SUPPRESS)
    ap.add_argument("--blender", default="", help=argparse.SUPPRESS)
    a = ap.parse_args()
    serve(functools.partial(Project, blender=a.blender), Path(a.manifest), a.host, a.port, not a.no_open, [a.run_py, "--venv", a.venv])


if __name__ == "__main__":
    main()
