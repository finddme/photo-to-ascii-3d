# photo-to-ascii-3d

<p align="center">
  <img src="docs/images/hero-cake.webp" width="300" alt="ASCII video: a strawberry cake slice builds itself layer by layer while snow falls">
  &nbsp;
  <img src="docs/images/hero-tree.webp" width="300" alt="ASCII video: a hotel-lobby Christmas tree lights up from the bottom while the camera circles it">
</p>
<p align="center">
  <img src="docs/images/closeup.png" width="612" alt="close-up of one tree frame at 2x: every cell is a character">
  <br><sub>Each made from one photo. Close-up at 2×: every cell is a character.</sub>
</p>

A Claude Code skill that turns one photo into a short ASCII-art video (8 to 16
seconds, mp4) with real 3D depth. Claude reads the photo, measures it, infers
the space beyond the frame, builds it in Blender, and plans a motion that
suits the subject: a short camera move plus an event for a place, the action
it exists for (or its making) for an object. Blender renders the passes; a
converter turns them into a grid of characters.

The skill lives in [`skills/photo-to-ascii-3d/`](skills/photo-to-ascii-3d/);
[`SKILL.md`](skills/photo-to-ascii-3d/SKILL.md) is what Claude follows.
Status: draft. Tested on night scenes and indoor objects in a 9:16 frame;
day scenes, tilted cameras and other aspect ratios are untested.

## What you do

You hand over a photo and answer two questions. Everything else is Claude's.

| When | Claude asks | You answer |
|------|-------------|------------|
| First run only (gate S) | May it download Blender (about 400 MB) and a few Python packages, and where | yes / no |
| Only if the subject is unclear | Which thing in the photo is the hero | the hero |
| Always (gate A) | Its reading (place or object, hero, mood), two or three motion options with its pick first, format (9:16, 1:1, 16:9; length; loop or one-shot), opt-in (keep people) | pick, or "just decide" |
| Always (gate B) | About eight test frames, the photo next to the render from the photo's viewpoint, the assumptions it made about the space beyond the frame, anything that looks wrong, the expected render time, and whether a previz is worth it | go / previz first / what to change |
| Optional (gate P) | A rough preview video of the whole motion, to judge camera speed and the timing of events before the long render | go / what to change |
| At the end | The video path, what it checked (still frames) and did not, and whether to delete the render passes (several GB) | yes / no |

"Just decide" skips gate A (Claude records each choice as an assumption) but
never gate B: the full render does not start without a yes. Claude suggests
a previz when the motion or the timing is the risk (a big camera move,
lights or a pour timed against the camera, a render longer than about 20
minutes); you decide.

When you point at a fault in a result, Claude opens the photo and the latest
photo comparison first, says which reading of your words it fixed, then fixes
it.

## What happens inside

| # | Step | Tool | Output |
|---|------|------|--------|
| 0 | Setup | `run.py setup` | venv with pinned packages, pinned Blender LTS (or the Docker image) |
| 1 | Read the photo | `run.py grid PHOTO`, `run.py palette PHOTO regions.json` | gridded enlargement to read pixel positions; `palette.json` |
| 2 | Numbers first | Claude | `analysis.md`: horizon, focal length, eye height, 3D position and size of every element (objects: part proportions, materials, use) |
| 3 | Motion plan | Claude, gate A | storyboard. Place: hold on the photo, short approach plus a change of viewpoint, an event at the hero. Object: its action, or its making in the real order, with a slow orbit ending on the photo's view |
| 4 | Extended space | Claude | list of what the planned camera sees beyond the frame, and why |
| 5 | Build | `scene.py` on `scenekit` | photo projected onto planes from the photo's camera (`PhotoCamera.layer`), rebuilt 3D objects where depth or motion matters (`wrap`, `lamp`, `cut`), lights that come on in order (`Switch`), everything a function of time `t` |
| 6 | Verify | `run.py check`, `run.py test`, gate B | `compare.png` (photo, render, blend), `clay.png` (the same still in grey: form only); `sheet.png` (ASCII) and `color.png` (Blender's color) of about eight frames |
| 6b | Previz (optional) | `run.py previz`, gate P | `out/previz/<scene>.mp4`: every 4th frame with few samples, same length as the final video |
| 7 | Render | `run.py render` | `out/<scene>.mp4` |
| | Clean | `run.py clean out` | deletes passes, frames, test and previz, keeps the mp4 |

`run.py render` runs this chain:

```
scene.py ──Blender 5.2, Cycles CPU──▶ passes/0001.exr …   one multi-part EXR per frame:
                                                          Combined, Object Index, Depth,
                                                          Normal, Glossy Direct
                                    ▶ passes/meta.json    render settings + per-frame screen-space
                                                          extras (wires, pour and steam origins)
        ──ascii3d.convert──▶ frames/0001.png …            per cell: sub-pixel brightness → one of four
                                                          glyph pools; part and crease edges → line
                                                          glyphs; glints → * with rays; dark surfaces
                                                          drawn sparsely; emitters (steam, pour, snow);
                                                          motion trail; bloom
        ──ascii3d.video (ffmpeg)──▶ <scene>.mp4
```

Effects drawn by the converter (snow, steam, a pour) need no Blender work: a
variant with snow can reuse a finished render's passes with a changed
`meta.json`, then `run.py convert` and `run.py video`.

### Walkthrough: the strawberry cake with snow

One photo of a cake slice. Claude reads positions off the gridded photo,
writes the sizes down, rebuilds the slice in Blender, and renders it from the
photo's viewpoint to check the match:

![photo with pixel grid, grey 3D rebuild, render laid over the photo](docs/images/cake-build.png)

Each video frame is rendered as passes. The converter reads the color, depth
and normal (plus object index and gloss, not shown) and picks a character for
every cell; the snow is drawn by the converter, not by Blender:

![color, depth and normal passes of one frame, and the character frame made from them](docs/images/cake-passes.png)

The motion is the cake's making in the real order: sponge and cream layers,
the side coat, the cream pour, syrup, strawberries, ending on the photo's view:

![six frames of the snow-cake video from 1.5 s to 10.8 s](docs/images/cake-snow-timeline.png)

### Walkthrough: the lobby Christmas tree

One photo of a tall tree in a hotel lobby. The user asked for
a dark start: an unlit tree on black, its lights coming on from the bottom up
while the camera moves round it, then the lobby's ceiling lights one by one,
each lit spot outward from the tree.

![six frames of the tree video from 0.5 s to 15 s](docs/images/tree-timeline.png)

Two things make it work. The light front is computed from the camera angle,
so the bulbs come on where the camera is looking, and the camera follows the
climb all the way to the top (`Switch` with a helix key). The climb takes
half a turn, at a steady 20° a second with a fixed radius, eased in and out.
Earlier versions turned more than once round the tree, and the user found
them dizzying.

## Previz

A full render of the 16-second tree took 102 minutes. A previz renders every
4th frame with 4 samples and plays them at a quarter of the frame rate, so it
runs the same 16 seconds; it took 8 minutes. Grainier and without the motion
trail, but camera speed and the timing of every light are the same as in the
final video, which is what gate P is for:

![previz and final frames side by side at 4, 8 and 12 seconds](docs/images/previz-vs-final.png)

## Install

**As a Claude Code plugin (recommended)**

```
/plugin marketplace add finddme/photo-to-ascii-3d
/plugin install photo-to-ascii-3d@photo-to-ascii-3d-marketplace
```

**Copy the skill folder only** (into your agent's skills folder, for example `~/.claude/skills/`)

```bash
cp -r skills/photo-to-ascii-3d ~/.claude/skills/
```

**Platform.** Linux x64 is tested (Windows via WSL). Other platforms: install
Blender 5.2 LTS yourself and set `ASCII3D_BLENDER` to its executable; untested.

**First run (once).** Needs Python 3.10+ with venv support and network access.
Setup creates a venv with the pinned packages and downloads Blender 5.2 LTS
(about 400 MB, checksum verified). Claude asks before running it (gate S).

```bash
# skill folder copy: the venv goes inside the skill folder; later commands find it
python3 skills/photo-to-ascii-3d/scripts/run.py setup
# plugin install: keeps the venv in the plugin data folder so it survives updates
python3 <skill>/scripts/run.py setup --venv ${CLAUDE_PLUGIN_DATA}/venv
```

If Blender does not start, setup prints the `apt install` line for the missing
system libraries.

**With Docker (optional).** If setup cannot work on your machine, it points
here. Mount the repo at `/skill` and the folder with your photo at `/work`:

```bash
docker build -t photo-to-ascii-3d <repo>
cd <working folder>   # where the photo is
docker run --rm -u "$(id -u):$(id -g)" -v <repo>:/skill -v "$PWD":/work -w /work \
  photo-to-ascii-3d python3 /skill/skills/photo-to-ascii-3d/scripts/run.py <command> ...
```

## Commands

| Command | Does |
|---------|------|
| `setup [--venv DIR]` | once per machine: venv + Blender |
| `grid PHOTO --out DIR` | gridded enlargement of the photo |
| `palette PHOTO REGIONS.json --out DIR` | colors of named photo regions |
| `check SCENE.py --out DIR [--photo PHOTO]` | still from the photo's viewpoint, the same in grey clay (`clay.png`), + `compare.png` |
| `test SCENE.py --out DIR --frames 1,90,180` | a few frames → `test/sheet.png` + `test/color.png` |
| `previz SCENE.py --out DIR [--step 4] [--samples 4]` | rough preview: every 4th frame → `DIR/previz/<scene>.mp4` |
| `render SCENE.py --out DIR` | all frames → `DIR/<scene>.mp4` |
| `convert --passes DIR --out DIR` | passes → character frames (rerun after changing `meta.json`) |
| `video FRAMES --out FILE.mp4 --fps N` | frames → mp4 |
| `sheet FRAMES --out FILE` | contact sheet of frames (`--passes DIR` for Blender's color) |
| `studio FOLDER [--port 8765]` | the studio page (below), on this machine only. FOLDER is one project, or a folder with several: then it opens on their list |
| `studio-wait FOLDER` | for Claude: ends when you saved values or sent a request, and prints it |
| `studio-ask FOLDER FILE` | for Claude: asks you about a new project on the page: the subject, the motion, the first frames |
| `studio-stage FOLDER "TEXT" [--picture FILE]` | for Claude: shows on the page how a new project is coming along |
| `studio-step studio.json ID "TEXT"` | for Claude: says on the page what it is doing |
| `studio-look studio.json ID` | for Claude: a picture of its draft, from where the request was made; also shown on the page |
| `studio-review studio.json FILE` | for Claude: shows what it found after a save, with suggestions you can try |
| `studio-reply studio.json ID "TEXT"` | for Claude: answers a request; the page shows before and after |
| `restyle SCENE.py --out DIR` | the mp4 again from the last full render's passes after converter values changed (no Blender) |
| `clean DIR` | delete passes, frames, `test/` and `previz/` |

## The studio

Ask Claude to "open the studio" once there are test frames. It looks at them,
picks three to six values that would help most, and opens a page on your
machine (`http://127.0.0.1:8765`):

With several projects side by side in one folder, ask for that folder: the studio then opens on a
page with all of them, says which ones wait for your answer, and lets you go from one to
another at the name on the top left. One is open at a time; a video being made goes on.
The same page starts a new one: drop a photo (an empty folder is fine), say what should happen in the video, and
press *Start*. Claude Code takes it from there and asks on the page: what the photo is about when
that is unclear, which of two or three motions, and whether the first frames are right. Pick one, write your own, or leave the
first two to it. While it works you see what it says and does, and the scene as it grows beside your photo; you can
add something at any time. Your decisions stay listed there, and the
project turns into the studio once you approve the first frames. The photo is copied into the new
project without its location and camera data.

The picture is either the *Video* or *Free view*: go round the scene from any
side and at any moment, as solid shapes drawn by the browser, or as characters,
drawn by Blender once the camera rests. Beside it, in a panel you can make wider or
narrower by its edge, are four tabs:

- **Adjust:** turn the values with the picture beside the photo or the saved
  version. *Save* changes only those numbers in `scene.py`.
- **Camera:** see the way the camera goes as a line, drag its points and
  what it looks at, and zoom, with the video picture beside it. Only the piece
  up to the neighbouring points bends; the full render follows the same path.
  *Preview* shows it through the video's camera, before or after saving.
  Every saved path stays in a list: play an older one, or go back to it.
- **Versions:** save the scene as it is under a name, as often as you like: with requests 1 and 2
  in it, and later once more with 1 to 5. Open a saved one to go on from there, set it beside the scene as it
  is now, or download its video. Each change is also recorded by itself for a while.
  Play a comparison and both sides run together, at the same moment, as characters or in 3D (the switch at the
  top). The pictures are drawn as it plays: a few at first, then smoother, and the next time at once.
- **Chat:** say what should change, for the whole picture, a box you draw (*Select area*, below the message) or an object
  you click in the picture; send as many as you like, and go on with "a bit more" after an answer.
  Add up to four pictures as an example of what you mean, a typeface or a mood say: with the picture button, by pasting,
  or by dropping them on the page. Like the photo they stay in the project folder, without their location and camera data, and Claude Code reads them.
  Claude works on a copy for each one, and you see it at work: what it says, the
  steps it takes, the lines it changes, and pictures on the way. Compare before and after, walk
  round in the draft, and apply only the ones you want: 1 and 4 of five, say.
  An applied one can be taken out again later without touching the others.
  Requests you no longer need can be deleted; the scene stays as it is.
- **AI review**, a button under the chat: Claude looks at the whole video, lists what it saw and suggests what
  would make it better; it also does so after you save a change to the camera or the scene. Click a time to play
  that part, try a suggestion with one click, then save it or undo it, or write back about the review.

The chat reaches the Claude Code session that opened the studio, so keep that one
open; permissions are still asked there. Its steps are shown by hooks that run only
in that session, and only while a request is open. The page talks only to a server
on your own machine. The page is in English; under *?* you can switch it to Korean. Claude answers in
the language you write in. *Make video*, at the top, tells
how long the full render takes, going by the last frames made on your machine, and hands it
to Claude once you confirm; the page then counts the frames.

## License

MIT, see [LICENSE](LICENSE). Third-party material: [THIRD_PARTY.md](THIRD_PARTY.md).
