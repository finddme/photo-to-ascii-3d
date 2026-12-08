"""Frames -> mp4 with ffmpeg (the copy bundled with imageio-ffmpeg, or the one on PATH).

    video FRAMES_DIR --out NAME.mp4 --fps 30
"""
import argparse
import shutil
import subprocess


def ffmpeg():
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        exe = shutil.which("ffmpeg")
        if not exe:
            raise SystemExit("ffmpeg not found: run setup again, or install ffmpeg")
        return exe


def main(argv=None):
    ap = argparse.ArgumentParser(prog="video")
    ap.add_argument("frames")
    ap.add_argument("--out", required=True)
    ap.add_argument("--fps", type=float, default=30)
    a = ap.parse_args(argv)
    subprocess.run([ffmpeg(), "-y", "-loglevel", "error", "-framerate", f"{a.fps:g}", "-i", f"{a.frames}/%04d.png",
                    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "15", "-movflags", "+faststart", a.out], check=True)
    print(a.out)


if __name__ == "__main__":
    main()
