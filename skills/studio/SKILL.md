---
name: studio
description: Open the studio for a photo-to-ascii-3d scene - a local page to turn a few values with live preview, look round the 3D scene in 360 degrees, and comment on a boxed area for a partial fix. Use when the user asks to open the studio, adjust or look around an ASCII 3D scene made with photo-to-ascii-3d, or asks you to look at their studio comment.
---

# studio

Works on a scene made with the `photo-to-ascii-3d` skill (a folder with
`scene.py` and test frames in `out/`). No such folder: say so, and offer to make
one from a photo with that skill.

1. Read [../photo-to-ascii-3d/references/studio.md](../photo-to-ascii-3d/references/studio.md)
   and follow it. The commands are in
   `../photo-to-ascii-3d/scripts/run.py` (relative to this file); setup and
   `--venv` are described in that skill's `SKILL.md`.
2. `studio.json` exists: open the studio with it. It does not: look at the test
   frames and the photo, pick the values, write it, then open.
3. The user says they left a comment: run `studio-wait --limit 1` and handle
   what it prints.
