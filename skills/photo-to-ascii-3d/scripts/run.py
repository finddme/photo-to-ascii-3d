#!/usr/bin/env python3
"""photo-to-ascii-3d command line. Standard library only: it finds the environment and hands work to it.

    run.py setup [--venv DIR]                         once per machine: venv + pinned packages + Blender
    run.py grid PHOTO --out DIR                       gridded enlargement for reading pixel positions
    run.py palette PHOTO REGIONS.json --out DIR       palette.json from named photo regions
    run.py check SCENE.py --out DIR [--photo PHOTO]   still from the photo's viewpoint, its grey clay twin (+ compare.png)
    run.py test SCENE.py --out DIR --frames 1,90,180  a few frames -> ASCII -> DIR/test/sheet.png (+ color.png)
    run.py previz SCENE.py --out DIR [--step 4] [--samples 4]
                                                      rough preview: every 4th frame, few samples -> DIR/previz/<scene>.mp4
    run.py render SCENE.py --out DIR                  all frames -> ASCII -> DIR/<scene>.mp4
    run.py restyle SCENE.py --out DIR [--force]       DIR/<scene>.mp4 again from the passes of the last render, with
                                                      the converter values now in the scene (no Blender)
    run.py studio FOLDER [--port 8765] [--host 127.0.0.1] [--no-open]
                                                      the studio in the browser: FOLDER (or its studio.json) is one project,
                                                      or a folder with several projects in it: then it opens on their list
    run.py studio-wait FOLDER [--limit SECONDS]       ends when the user saved values or sent a request, and prints it
    run.py studio-step studio.json ID "TEXT"          one line on the page: what you are doing about request ID
    run.py studio-look studio.json ID ["TEXT"] [--frames 60,180]
                                                      your draft for request ID from where it was made; the page shows it as a step
    run.py studio-review studio.json FILE             show what you found after a save, with suggestions the user can try
    run.py studio-reply studio.json ID "TEXT"         answer request ID: the studio shows before and after
    run.py studio-stage PROJECT "TEXT" [--picture FILE]
                                                      while a first version is being made: a sentence, and a picture, on the page
    run.py studio-ask PROJECT FILE                    a question about a first version (hero, motion, first frames): the page asks it
    run.py clean DIR                                  delete render passes and frames, test and previz folders (keeps the mp4; in a studio project the test frames too)

Environment: --venv DIR (any position) or ASCII3D_VENV, default <skill>/.venv. Blender: ASCII3D_BLENDER,
else the copy setup downloaded next to the venv, else `blender` on PATH.
"""
import hashlib
import os
import platform
import re
import shutil
import subprocess
import sys
import tarfile
import urllib.request
from pathlib import Path

SKILL = Path(__file__).resolve().parents[1]
SCRIPTS = SKILL / "scripts"
BLENDER_VERSION = "5.2.5"
BLENDER_URL = f"https://download.blender.org/release/Blender5.2/blender-{BLENDER_VERSION}-linux-x64.tar.xz"
BLENDER_SHA256 = "6a93f1316ea794dec3027129fbc05f48b368184be25a8f993dd0301a6020a204"
LINUX_LIBS = ("libx11-6 libxi6 libxxf86vm1 libxfixes3 libxrender1 libxkbcommon0 libsm6 libxext6 "
              "libgl1 libegl1 libglib2.0-0")
DOCKER_HELP = f"""Docker fallback (nothing is installed on the host):
  docker build -t photo-to-ascii-3d <repo>
  docker run --rm -u "$(id -u):$(id -g)" -v <repo>:/skill -v "$PWD":/work -w /work photo-to-ascii-3d \\
      python3 /skill/skills/photo-to-ascii-3d/scripts/run.py <command> ..."""


def fail(msg):
    raise SystemExit(msg)


def venv_dir(argv):
    if "--venv" in argv:
        i = argv.index("--venv")
        if i + 1 >= len(argv):
            fail("--venv needs a directory")
        d = argv[i + 1]
        del argv[i:i + 2]
        return Path(d).resolve()
    return Path(os.environ.get("ASCII3D_VENV") or SKILL / ".venv").resolve()


def venv_python(venv):
    py = venv / "bin" / "python3"
    if not py.exists():
        fail(f"environment not ready: no Python at {py}. Run `run.py setup` (with the same --venv) first.")
    return str(py)


def find_blender(venv, required=True):
    for cand in (os.environ.get("ASCII3D_BLENDER"), venv.parent / f"blender-{BLENDER_VERSION}" / "blender",
                 shutil.which("blender")):
        if cand and Path(cand).exists():
            return str(cand)
    if required:
        fail("environment not ready: Blender not found. Run `run.py setup`, or set ASCII3D_BLENDER to a Blender "
             f"{BLENDER_VERSION[:3]} executable.")
    return None


def blender_starts(exe):
    try:
        p = subprocess.run([exe, "--version"], capture_output=True, text=True, timeout=120)
    except (OSError, subprocess.TimeoutExpired) as e:
        return False, str(e)
    return p.returncode == 0 and "Blender" in p.stdout, (p.stderr or p.stdout).strip()


def setup(venv):
    if sys.version_info < (3, 10):
        fail(f"Python 3.10+ is needed (this is {platform.python_version()}).\n{DOCKER_HELP}")
    print(f"venv: {venv}")
    if not (venv / "bin" / "python3").exists():
        try:
            subprocess.run([sys.executable, "-m", "venv", str(venv)], check=True)
        except subprocess.CalledProcessError:
            fail("could not create the venv (on Debian/Ubuntu: sudo apt install python3-venv).\n" + DOCKER_HELP)
    py = str(venv / "bin" / "python3")
    subprocess.run([py, "-m", "pip", "install", "--quiet", "--disable-pip-version-check",
                    "-r", str(SKILL / "requirements-lock.txt")], check=True)
    subprocess.run([py, "-c", "import numpy, PIL, OpenEXR, imageio_ffmpeg; imageio_ffmpeg.get_ffmpeg_exe()"], check=True)
    exe = find_blender(venv, required=False)
    if not exe:
        if not (sys.platform.startswith("linux") and platform.machine() in ("x86_64", "AMD64")):
            fail(f"Blender is downloaded automatically only on Linux x64. Install Blender {BLENDER_VERSION[:3]} LTS "
                 f"yourself and set ASCII3D_BLENDER to its executable, then run setup again.\n{DOCKER_HELP}")
        dest = venv.parent / f"blender-{BLENDER_VERSION}"
        archive = venv.parent / "blender.tar.xz"
        print(f"downloading Blender {BLENDER_VERSION} (about 400 MB) -> {dest}")
        h = hashlib.sha256()
        with urllib.request.urlopen(BLENDER_URL) as r, open(archive, "wb") as f:
            while chunk := r.read(1 << 20):
                h.update(chunk)
                f.write(chunk)
        if h.hexdigest() != BLENDER_SHA256:
            archive.unlink()
            fail("Blender download does not match the pinned checksum; nothing was installed.")
        tmp = venv.parent / "blender-unpack"
        shutil.rmtree(tmp, ignore_errors=True)
        with tarfile.open(archive) as t:
            t.extractall(tmp, filter="tar")
        shutil.rmtree(dest, ignore_errors=True)
        next(tmp.iterdir()).rename(dest)
        shutil.rmtree(tmp)
        archive.unlink()
        exe = str(dest / "blender")
    ok, why = blender_starts(exe)
    if not ok:
        fail(f"Blender is installed at {exe} but does not start:\n  {why}\n"
             f"It usually lacks system libraries. Ask the user to install them (Debian/Ubuntu/WSL):\n"
             f"  sudo apt install {LINUX_LIBS}\nthen run setup again.\n{DOCKER_HELP}")
    print(f"blender: {exe}")
    print("setup complete")


NOISE = re.compile(r"^(\d\d:\d\d\.\d+\s|Fra:|Saved:|Time:|\s*$|Blender \d|Read prefs|Rendering |Sample |.*DeprecationWarning|\s+scene\.)")


def run_blender(venv, scene, args, pre=()):
    exe = find_blender(venv)
    env = dict(os.environ, PYTHONPATH=str(SCRIPTS / "blender"))
    p = subprocess.Popen([exe, "-b", "--python-use-system-env", "--python-exit-code", "1", *[x for f in pre for x in ("-P", str(f))], "-P", str(scene), "--", *args],
                         env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    for line in p.stdout:
        if not NOISE.match(line):
            print(line, end="", flush=True)
    if p.wait():
        fail(f"{scene}: Blender exited with code {p.returncode}")


def tool(venv, name, args):
    env = dict(os.environ, PYTHONPATH=str(SCRIPTS))
    p = subprocess.run([venv_python(venv), "-m", f"ascii3d.{name}", *args], env=env)
    if p.returncode:
        raise SystemExit(p.returncode)


def opt(argv, name, default=None):
    if name in argv:
        i = argv.index(name)
        v = argv[i + 1]
        del argv[i:i + 2]
        return v
    if default is None:
        fail(f"{name} is required")
    return default


def scene_stamp(scene):
    """Fingerprint of the scene code, taken before a render starts; stored with its passes for `restyle`."""
    from ascii3d.knobs import fingerprint
    try:
        return fingerprint(scene.read_text(encoding="utf-8")) + "\n"
    except (OSError, SyntaxError, ValueError):
        return ""                                       # Blender reports what is wrong with the scene


def restyle(venv, scene, out, force):
    import json
    from ascii3d import knobs
    from studio import patch, session
    passes, mp4 = out / "passes", out / f"{scene.stem}.mp4"
    if not (passes / "meta.json").is_file():
        fail(f"no finished render in {passes}: run `run.py render` (restyle reuses its passes)")
    render = json.loads((passes / "meta.json").read_text())["render"]
    missing = [f for f in range(1, render["frames"] + 1) if not (passes / f"{f:04d}.exr").is_file()]
    if missing:
        fail(f"{len(missing)} of {render['frames']} frames are missing in {passes}: run `run.py render`")
    src = scene.read_text(encoding="utf-8")
    try:
        made = (passes / "scene.sha256").read_text().split()
    except OSError:
        made = []
    now = knobs.fingerprint(src).split()
    if made[:1] != now[:1]:                             # older passes, or another Python version wrote the stamp
        if not force:
            fail("cannot tell whether the scene changed since these passes were rendered. If it did not, add --force.")
    elif made != now:
        fail("the scene itself changed since these passes were rendered (not only converter values): run `run.py render`")
    for key in sorted(knobs.INSTANT):
        try:
            written = patch.read(src, f"RENDER.{key}")
        except patch.PatchError:
            continue
        if written is not None and written != render.get(key):
            fail(f"RENDER.{key} is {written} in {scene.name} but {render.get(key)} in {passes / 'meta.json'}. "
                 "Set it in the studio (it writes both), or render again.")
    if mp4.is_file():
        print("previous video kept:", session.keep(out, mp4))
    shutil.rmtree(out / "frames", ignore_errors=True)
    tool(venv, "convert", ["--passes", str(passes), "--out", str(out / "frames")])
    tool(venv, "video", [str(out / "frames"), "--out", str(mp4), "--fps", str(render["fps"])])


def main():
    argv = sys.argv[1:]
    venv = venv_dir(argv)
    if not argv or argv[0] in ("-h", "--help"):
        print(__doc__)
        return
    cmd, rest = argv[0], argv[1:]
    if cmd == "setup":
        setup(venv)
    elif cmd in ("grid", "palette", "sheet", "video", "convert"):
        tool(venv, cmd, rest)
    elif cmd == "studio":
        cmdline = [venv_python(venv), "-m", "studio_ascii3d", *rest, "--run-py", str(Path(__file__).resolve()), "--venv", str(venv),
                   "--blender", find_blender(venv, required=False) or ""]
        os.environ["PYTHONPATH"] = str(SCRIPTS)
        if os.name == "posix":                          # become the server, so stopping this process id stops it
            sys.stdout.flush()
            os.execv(cmdline[0], cmdline)
        raise SystemExit(subprocess.run(cmdline).returncode)
    elif cmd == "studio-look":
        frames = opt(rest, "--frames", "")
        if len(rest) not in (2, 3) or not rest[1].isdigit() or frames and not all(f.isdigit() for f in frames.split(",")):
            fail('usage: run.py studio-look studio.json ID ["what you are doing"] [--frames 60,180]')
        tool_env = dict(os.environ, PYTHONPATH=str(SCRIPTS))
        raise SystemExit(subprocess.run([venv_python(venv), "-m", "studio_ascii3d", "look", rest[0], rest[1], find_blender(venv), "".join(rest[2:]), frames], env=tool_env).returncode)
    elif cmd == "studio-review":
        if len(rest) != 2:
            fail("usage: run.py studio-review studio.json FILE.json")
        from studio import review
        raise SystemExit(review.send(*rest))
    elif cmd == "studio-ask":
        if len(rest) != 2:
            fail("usage: run.py studio-ask PROJECT_FOLDER FILE.json")
        from studio import ask
        raise SystemExit(ask.send(*rest))
    elif cmd == "studio-stage":
        picture = opt(rest, "--picture", "")
        if len(rest) != 2:
            fail('usage: run.py studio-stage PROJECT_FOLDER "TEXT" [--picture FILE]')
        from studio import making
        raise SystemExit(making.tell(*rest, picture or None))
    elif cmd in ("studio-wait", "studio-step", "studio-reply"):        # files only: no Blender, no packages, also from outside a container
        from studio import notes
        if cmd == "studio-wait":
            limit = opt(rest, "--limit", "")
            if len(rest) != 1:
                fail("usage: run.py studio-wait FOLDER [--limit SECONDS]")
            raise SystemExit(notes.wait(rest[0], float(limit) if limit else None))
        if len(rest) != 3 or not rest[1].isdigit():
            fail(f'usage: run.py {cmd} studio.json ID "' + ("what you are doing" if cmd == "studio-step" else "what you changed") + '"')
        if cmd == "studio-step":
            raise SystemExit(notes.step(rest[0], int(rest[1]), rest[2]))
        raise SystemExit(notes.reply(rest[0], int(rest[1]), rest[2]))
    elif cmd == "restyle":
        out = Path(opt(rest, "--out")).resolve()
        force = "--force" in rest
        rest = [x for x in rest if x != "--force"]
        if len(rest) != 1:
            fail("usage: run.py restyle SCENE.py --out DIR [--force]")
        restyle(venv, Path(rest[0]).resolve(), out, force)
    elif cmd in ("check", "test", "previz", "render"):
        out = Path(opt(rest, "--out")).resolve()
        photo = opt(rest, "--photo", "") if cmd == "check" else ""
        frames = opt(rest, "--frames") if cmd == "test" else ""
        step = int(opt(rest, "--step", "4")) if cmd == "previz" else 0
        samples = opt(rest, "--samples", "4") if cmd == "previz" else ""
        if len(rest) != 1:
            fail(f"usage: run.py {cmd} SCENE.py --out DIR ...")
        scene = Path(rest[0]).resolve()
        if cmd == "check":
            out.mkdir(parents=True, exist_ok=True)
            run_blender(venv, scene, ["--out", str(out), "--photo-check"])
            tmp = out / ".clay"                          # same still again in grey clay: form and proportion only
            shutil.rmtree(tmp, ignore_errors=True)
            run_blender(venv, scene, ["--out", str(tmp), "--photo-check"], pre=[SCRIPTS / "blender" / "clay_hook.py"])
            (tmp / "check.png").replace(out / "clay.png")
            shutil.rmtree(tmp)
            tool(venv, "sheet", ["--level", str(out / "clay.png")])
            if photo:
                tool(venv, "sheet", ["--compare", photo, str(out / "check.png"), "--out", str(out / "compare.png")])
        elif cmd == "test":
            shutil.rmtree(out / "test", ignore_errors=True)
            stamp = scene_stamp(scene)
            (out / "test").mkdir(parents=True)
            (out / "test" / "wanted.json").write_text('{"of": %d}' % len(frames.split(",")))      # an open studio tells how far it is
            run_blender(venv, scene, ["--out", str(out / "test" / "passes"), "--only", frames])
            (out / "test" / "passes" / "scene.sha256").write_text(stamp)
            tool(venv, "convert", ["--passes", str(out / "test" / "passes"), "--out", str(out / "test" / "frames"), "--only", frames])
            tool(venv, "sheet", [str(out / "test" / "frames"), "--out", str(out / "test" / "sheet.png")])
            tool(venv, "sheet", ["--passes", str(out / "test" / "passes"), "--out", str(out / "test" / "color.png")])
            (out / "test" / "ready").touch()             # an open studio reads the new frames now
        elif cmd == "previz":                           # motion and timing check before the full render
            import json
            pv = out / "previz"
            shutil.rmtree(pv, ignore_errors=True)
            pv.mkdir(parents=True)
            (pv / "wanted.json").write_text('{"step": %d}' % step)      # an open studio tells how far it is
            run_blender(venv, scene, ["--out", str(pv / "passes"), "--only", f"every:{step}", "--samples", samples])
            meta = json.loads((pv / "passes" / "meta.json").read_text())["render"]
            todo = list(range(1, meta["frames"] + 1, step))
            tool(venv, "convert", ["--passes", str(pv / "passes"), "--out", str(pv / "frames"), "--only", ",".join(map(str, todo))])
            seq = pv / "seq"                            # ffmpeg wants consecutive numbers
            seq.mkdir()
            for i, f in enumerate(todo, 1):
                shutil.copy(pv / "frames" / f"{f:04d}.png", seq / f"{i:04d}.png")
            tool(venv, "video", [str(seq), "--out", str(pv / f"{scene.stem}.mp4"), "--fps", str(meta["fps"] / step)])
            shutil.rmtree(seq)
        else:
            old = out / f"{scene.stem}.mp4"
            if old.is_file() and (out / "studio").is_dir():
                from studio import session
                print("previous video kept:", session.keep(out, old))
            for d in ("passes", "frames"):
                shutil.rmtree(out / d, ignore_errors=True)
            stamp = scene_stamp(scene)
            run_blender(venv, scene, ["--out", str(out / "passes")])
            (out / "passes" / "scene.sha256").write_text(stamp)
            tool(venv, "convert", ["--passes", str(out / "passes"), "--out", str(out / "frames")])
            import json
            fps = json.loads((out / "passes" / "meta.json").read_text())["render"]["fps"]
            tool(venv, "video", [str(out / "frames"), "--out", str(out / f"{scene.stem}.mp4"), "--fps", str(fps)])
            (out / "passes" / "ready").touch()           # an open studio says that the video is there
            from studio import room
            room.after_render(out)
    elif cmd == "clean":
        if len(rest) != 1:
            fail("usage: run.py clean DIR")
        out = Path(rest[0]).resolve()
        if (out / "studio").is_dir() and (out.parent / "studio.json").is_file():      # the studio still needs the test frames
            from studio import manifest, room
            m = manifest.load(out.parent / "studio.json")
            fails = "something is still being rendered in there" if room.busy(out, out / f"{m['scene'].stem}.mp4") else ""
            if fails:
                fail(fails)
            fresh = scene_stamp(m["code"]).split() == ((out / "passes" / "scene.sha256").read_text().split() if (out / "passes" / "scene.sha256").is_file() else [])
            print(f"removed {room.tidy(out, out / (m['scene'].stem + '.mp4'), (m['scene'], m['code']), fresh) / 1e9:.1f} GB of render passes and frames; the videos, test frames and studio stay")
            return
        for d in ("passes", "frames", "test", "previz"):
            if (Path(rest[0]) / d).is_dir():
                shutil.rmtree(Path(rest[0]) / d)
                print("removed", Path(rest[0]) / d)
    else:
        fail(f"unknown command '{cmd}'\n{__doc__}")


if __name__ == "__main__":
    main()
