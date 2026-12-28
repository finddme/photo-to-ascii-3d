"""One Blender kept open for the studio. It is started when first needed, started again when the scene code
changes or when it has died, and stopped with the studio. Talks JSON lines with blender/live_hook.py."""
import json
import os
import queue
import shutil
import subprocess
import tempfile
import threading
from collections import deque
from pathlib import Path


class BlenderError(Exception):
    code = "blender"

    def __init__(self, detail):
        super().__init__(detail)
        self.detail = detail


class _Past(dict):
    def __init__(self, blender, camera):
        super().__init__()
        self.blender, self.camera, self.key = blender, camera, blender.key

    def __missing__(self, frame):
        with self.blender.turn:                         # asked for while characters are made, when another picture may be under way
            if self.blender.key != self.key:
                raise BlenderError("the scene has changed")
            if frame not in self:
                self[frame] = self.blender.ask(op="extras", frame=frame, camera=self.camera)["extras"]
        return self[frame]


class Blender:
    OPEN, ANSWER = 180, 90                              # seconds to wait before giving up

    def __init__(self, exe, hook):
        self.exe, self.hook = exe, Path(hook)
        self.process = self.key = self.dir = None
        self.hello, self._past = {}, None
        self.turn = threading.RLock()                   # one question at a time
        self.drawn = None, None, None                   # the last picture: what was asked, its channels, the answer

    def open(self, key, source, scene):
        """Have the code `source` of the file `scene` built and waiting. `key` tells whether it is the same scene.
        -> True when it was built anew."""
        with self.turn:
            return self._open(key, source, scene)

    def _open(self, key, source, scene):
        if self.process and self.process.poll() is None and self.key == key:
            return False
        self.close()
        self._past, self.drawn = None, (None, None, None)
        self.dir = Path(tempfile.mkdtemp(prefix="studio-"))
        code = self.dir / "scene.py"
        code.write_text(source, encoding="utf-8")
        self.lines, self.tail = queue.Queue(), deque(maxlen=40)
        try:
            self.process = subprocess.Popen(
                [self.exe, "-b", "--python-use-system-env", "-P", str(self.hook), "--", str(code), str(scene), str(self.dir)],
                stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding="utf-8", errors="replace",
                env=dict(os.environ, PYTHONPATH=str(self.hook.parent)))
        except OSError as e:
            raise BlenderError(str(e)) from e
        threading.Thread(target=self._read, args=(self.process, self.lines, self.tail), daemon=True).start()
        self.hello = self._answer(self.OPEN)
        self.key = key
        return True

    @staticmethod
    def _read(process, lines, tail):
        with process.stdout as out:
            for line in out:
                if line.startswith("@@"):
                    lines.put(line[2:])
                elif line.strip():
                    tail.append(line.strip())
        lines.put(None)

    def _answer(self, wait):
        try:
            line = self.lines.get(timeout=wait)
        except queue.Empty:
            self.close()
            raise BlenderError(f"no answer for {wait} seconds") from None
        if line is None:
            why = next((x for x in reversed(self.tail) if "Error" in x), self.tail[-1] if self.tail else "it stopped")
            self.close()
            raise BlenderError(why)
        got = json.loads(line)
        if not got["ok"]:
            if self.key is None:                        # the scene itself failed
                self.close()
            raise BlenderError(got["error"])
        return got

    def ask(self, **q):
        with self.turn:
            try:
                self.process.stdin.write(json.dumps(q) + "\n")
                self.process.stdin.flush()
            except (OSError, AttributeError):
                pass                                    # it has died: the reader says so below
            return self._answer(self.ANSWER)

    def past(self, camera):
        """-> {frame: what the scene says about its effects there}. Steam shows where its source was and how much it gave
        some frames ago, so those are asked for, of the scene that is open, when they are needed."""
        if self._past is None or self._past.camera != camera:
            self._past = _Past(self, camera)
        return self._past

    def take(self, name):
        """Read an answer file and delete it."""
        p = self.dir / name
        data = p.read_bytes()
        p.unlink()
        return data

    def stop(self):
        """For another thread: whoever waits for an answer gets a BlenderError at once. The next open() starts anew."""
        p = self.process
        if p:
            p.kill()
            p.wait()

    def close(self):
        p, self.process, self.key = self.process, None, None
        if p:
            p.kill()
            p.wait()
            try:
                p.stdin.close()
            except OSError:
                pass
        if self.dir:
            shutil.rmtree(self.dir, ignore_errors=True)
            self.dir = None
