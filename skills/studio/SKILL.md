---
name: studio
description: Open the studio for a photo-to-ascii-3d scene - a local page to turn a few values with live preview, look round the 3D scene in 360 degrees, and comment on a boxed area for a partial fix. Use when the user asks to open the studio, adjust or look around an ASCII 3D scene made with photo-to-ascii-3d, or asks you to look at their studio comment.
hooks:
  PreToolUse:
    - hooks:
        - type: command
          command: python3 "${CLAUDE_PLUGIN_ROOT}/skills/photo-to-ascii-3d/scripts/studio/mirror.py"
          async: true
  PostToolUse:
    - hooks:
        - type: command
          command: python3 "${CLAUDE_PLUGIN_ROOT}/skills/photo-to-ascii-3d/scripts/studio/mirror.py"
          async: true
  PostToolUseFailure:
    - hooks:
        - type: command
          command: python3 "${CLAUDE_PLUGIN_ROOT}/skills/photo-to-ascii-3d/scripts/studio/mirror.py"
          async: true
  PermissionRequest:
    - hooks:
        - type: command
          command: python3 "${CLAUDE_PLUGIN_ROOT}/skills/photo-to-ascii-3d/scripts/studio/mirror.py"
          async: true
  MessageDisplay:
    - hooks:
        - type: command
          command: python3 "${CLAUDE_PLUGIN_ROOT}/skills/photo-to-ascii-3d/scripts/studio/mirror.py"
          async: true
  Stop:
    - hooks:
        - type: command
          command: python3 "${CLAUDE_PLUGIN_ROOT}/skills/photo-to-ascii-3d/scripts/studio/mirror.py"
          async: true
---

# studio

Works on scenes made with the `photo-to-ascii-3d` skill (a folder with
`scene.py` and test frames in `out/`). No such folder yet: open the studio on the
folder where the projects are to be, also when it is empty. The user puts a photo in on the
page, and you make the first version when `studio-wait` tells you. Ask its questions with
`studio-ask`, on the page, not here, and let the user watch: pictures into the project's `out`, a sentence before each step.

1. Read [../photo-to-ascii-3d/references/studio.md](../photo-to-ascii-3d/references/studio.md)
   and follow it. The commands are in
   `../photo-to-ascii-3d/scripts/run.py` (relative to this file); setup and
   `--venv` are described in that skill's `SKILL.md`.
2. `studio.json` exists: open the studio with its folder. It does not: look at the test
   frames and the photo, pick the values, write it, then open. The user has several
   projects in one folder, or asks for the list: open that folder, and wait on it too.
3. Keep `studio-wait` running in the background from then on: the user talks to
   you in the studio's chat, not here. Handle what it prints, start it again, and
   repeat until the studio is closed. Do not ask them to come back to this window.
4. While you work on a request the studio shows your words and steps as they
   happen (the hooks above; commands, results and paths are not sent). So say in
   a short sentence, in the user's language, what you are about to do and what you
   see in the pictures, and give each Bash call a `description` in their language.
