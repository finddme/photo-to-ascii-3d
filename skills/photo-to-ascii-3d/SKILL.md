---
name: photo-to-ascii-3d
description: Turn one photo into a short ASCII-art video with real 3D depth. Infers the space beyond the frame, builds it in Blender, and plans a motion that suits the subject (a short camera move plus an event for a scene, an action for an object). Use when a user hands over a photo and wants an ASCII 3D animation of it.
---

# photo-to-ascii-3d

> DRAFT. The steps, gates, scripts and references exist. Tested so far on
> night scenes and indoor objects in a 9:16 frame only; day scenes, tilted
> cameras and other aspect ratios are untested.

You turn one photo into an 8 to 16 second ASCII-art video (mp4). You do the
looking, measuring and planning. Blender renders passes (color, object id,
depth, normal). The converter turns the passes into a grid of characters.

Talk to the user in the user's language.

## Hard rules

1. **Numbers first.** Never model from a glance. Read pixel positions off a
   gridded enlargement of the photo and compute the camera and positions
   before any geometry exists.
2. **Motion before space.** Decide the motion first, then build only what the
   camera will see. A long route through invented space shows repetition; a
   short approach with a change of viewpoint shows depth.
3. **Check against the photo.** Render from the photo's viewpoint and compare
   with the photo before anything else is built on top.
4. **Test frames before the full render.** The full render is the slow step.
   Never start it without the user's approval of the test frames (gate B),
   and of the previz when one was made (gate P).
5. **No people by default, no sign text.** Leave people in the photo out of
   the 3D scene unless the user opts in. Sign text (kanji, logos) is not
   overlaid; the photo's own pixels carry it where it is projected.
6. **Never copy code from other ASCII-art projects.** The method is general;
   their code is not ours.
7. **Say what you did not check.** You look at still frames, not the playing
   video. Report that.

## Paths

`${CLAUDE_SKILL_DIR}` is substituted in this text by Claude Code. It is **not**
an environment variable in Bash, so write the expanded absolute path into every
command you run:

```
python3 ${CLAUDE_SKILL_DIR}/scripts/run.py <command> ...
```

Commands: `setup`, `grid`, `palette`, `check`, `test`, `previz`, `render`,
`convert`, `video`, `sheet`, `clean`, `studio`, `studio-wait`, `studio-ask`, `studio-stage`, `studio-step`, `studio-look`, `studio-review`, `studio-reply`,
`restyle`.
Write everything (photo copy, `analysis.md`, `scene.py`, outputs) in the
user's working directory, one folder per photo, never inside the skill folder.

## Pipeline

| # | Step | Output | Ask the user? |
|---|------|--------|---------------|
| 0 | First-run setup | working Blender, converter, ffmpeg | Gate S (first run only) |
| 1 | Read the photo | gridded enlargement, `palette.json`, scene/object call, hero | Only if the hero is unclear |
| 2 | Numbers first | `analysis.md` | No |
| 3 | Motion plan | storyboard table, format | **Gate A, always** |
| 4 | Extended space | list of what exists beyond the frame, only where the camera looks | No (assumptions are reported at gate B) |
| 5 | Build | `scenes/<name>.py` | No |
| 6 | Verify | `check.png`, `clay.png`, `sheet.png`, numeric checks | **Gate B, always** |
| 6b | Previz (optional) | `previz/<name>.mp4`: every 4th frame, rough | Gate P, when chosen at gate B |
| 7 | Render, convert, report | `<name>.mp4` | Cleanup question at the end |

## Questions to the user (the gates)

Ask only at the gates. Put everything for one gate in one message. If the
user says "just decide", skip gates A and the hero question, record each
choice as an assumption, and still stop at gate B.

When the project was started from a photo in the studio, the hero question and gates
A and B are asked on its page with `studio-ask`: "A first version" in
[references/studio.md](references/studio.md). Gate S stays here.

**Gate S: setup (first run only).** Setup downloads Blender (about 400 MB)
and a few Python packages. Say what will be downloaded and where, and ask
before starting. See "Setup".

**Hero question (step 1, conditional).** Ask only when the photo has two or
more plausible subjects, or when you cannot tell a scene from an object.
Otherwise state your reading in gate A and move on.

**Gate A: motion plan (step 3, always).** This is the taste decision, and it
is where rework comes from. Present:

- your reading: scene or object, the hero, the mood (time of day, weather);
- two or three motion options, each as one line of "approach, viewpoint
  change, event" (scene) or "action beats" (object), with your pick first;
- format: aspect ratio (9:16, 1:1, 16:9), length, loop or one-shot;
- opt-in: keep people.

Do not ask about things that do not change the result (cell size, sample
count, internal thresholds).

**Gate B: test frames (step 6, always).** Show the contact sheet of about
eight test frames and the photo comparison. List the assumptions you made for
the space beyond the frame and anything that looks wrong to you. Give the
expected time for the full render. Start the full render only after a yes.

At gate B also offer a previz when the motion or timing is the risk: a
camera move of more than a short approach, an event timed against the camera
(lights coming on, a pour, a build order), or a full render expected to take
more than about 20 minutes. Say why you suggest it and the time it takes
(a tenth of the full render or less: 8 minutes against 102 for a 16-second
shot); the user decides. For a
short, simple shot say a previz adds little.

Offer the studio at gate B too, once per project: a page where the user turns
three to six values you picked, looks round the scene from any side, bends the
camera path, and draws a box on a part to say what should change. Open it only after a yes, never
because the skill was loaded. How to pick the values, wait for the user and
answer comments: [references/studio.md](references/studio.md). Values saved
there are the user's decision; the full render still needs its own yes (in the
studio: the button "Make video", which tells the time first).

**Gate P: previz (optional).** Show `previz/<name>.mp4` (and a contact
sheet of it, since you cannot watch it yourself). Say what it is for: camera
speed and path, the timing and order of events, what enters and leaves the
frame. It is not for colour, noise or detail (few samples, a quarter of the
frames). Ask: go, or what to change. Changes to motion or timing go back to
step 5 and a new previz if the change is large; then the full render.

**Cleanup (step 7).** The render passes are several GB. Ask whether to
delete them once the user has seen the video. With the studio open, do not
ask: the page offers it (*Finish*, or *Clean up* on the page with all projects).

## 1. Read the photo

- `run.py grid PHOTO --out DIR` makes the gridded enlargement (labels are
  photo pixels: x green, y yellow). Read it; read the bands (`-grid-1.png`,
  ...) when the full sheet is too small to read.
- `run.py palette PHOTO regions.json --out DIR` after step 2 has named the
  regions. It takes the bright and saturated pixels of each region, not the
  plain mean (lights blow out to white).
- Decide **scene** (a place with depth and a line of sight) or **object**
  (one thing, or a small group, on a surface). When neither fits (a
  landscape without ground lines, a flat lay from above), say so in gate A
  and say which method you adapt.
- Name the **hero**: where the eye lands (brightest, sharpest, most
  central, or where the lines of the picture lead).
- Note the camera: level or tilted. `PhotoCamera` handles level cameras
  only; a photo looking up or down needs its own camera code.

## 2. Numbers first

Write `analysis.md`. Template: [references/analysis-template.md](references/analysis-template.md).

Scene:

- Horizon: the row where heads of standing people line up, or where receding
  horizontal lines meet. Vertical lines that stay vertical mean a level camera.
- Camera: principal point on the horizon, focal length in pixels (assume a
  phone main camera when nothing fixes it), eye height.
- A pixel `(x, y)` points along `((x - cx) / f, 1, (hy - y) / f)`. Depth of a
  ground point: `eye_height * f / (y - hy)`.
- Planes (walls, ground), then every element that matters: pixel position,
  the computed 3D position, size.

Object:

- Proportions of every part against one reference dimension, the part list,
  materials, and what the object does when used.

## 3. Motion plan

Scene, three beats:

1. **Hold** at the photo's viewpoint (the video opens as the photo). This is
   the default, not a must: the user may choose another opening, such as the
   hero alone on black, unlit, with the place building up around it. The
   photo then serves only for measuring and colours.
2. **Short approach plus a change of viewpoint**: walk a few metres, then
   rise, tilt or orbit toward the hero. Stay out of the invented space.
3. **Event** at the hero that fits the place, the time of day and the
   weather the photo shows.

Object: the action the object exists for, as beats, with a slow orbit for
depth.

**Camera pace.** Orbit at an even speed and a fixed distance, about 20
degrees per second, with eased start and end, and about half a turn in all
(250 degrees at most in a 16-second shot). A peak near 60 degrees per
second, a radius that changes during the orbit, or more than a full turn
reads as dizzy. Keep near objects (pillars) out of the path. When an event travels
round the hero (lights climbing a tree), turn the camera with it for the
whole event: a camera that follows for half of it and stops reads as giving
up. Fit the event to the turn, not the turn to the event: the tree's
lights climb over half a turn (`Switch` helix with `turns=0.5`). Tie the
two in code (the event's front is computed from the camera angle), not by
matching two timelines by hand.

When the object is something made (food, a craft, a build), the action is
its making, in the order a maker really works. Never drop the finished body
in whole. Whatever ends up on or around it arrives the way it really would
(poured, placed, spread), not appearing from inside. End the orbit on the
photo's viewpoint, so the last frame is the photo.

Worked examples (from the samples, not defaults):
[references/motion-catalog.md](references/motion-catalog.md).

## 4. Extended space

List only what the planned camera will see beyond the frame: above, below,
behind the far end, behind the camera. For each item say what it is and why
you assume it. Things seen close get built from parts (step 5); things seen
far can be simple lit shapes.

## 5. Build

Write `scene.py` on top of `scenekit` (`scripts/blender/scenekit.py`; `run.py`
puts it on Blender's path, so `from scenekit import *` works). `PhotoCamera`
holds the camera from step 2: `at`, `on`, `ground` turn photo pixels into 3D
points, `layer` stands a photo region up on a plane, `camera` and `check`
reproduce the photo's view.

- **What the photo shows on a flat face** (walls, signs): put a plane there
  and project the photo onto it from the photo's camera.
- **What needs depth or occlusion** (lamps, the hero, wires): real 3D objects
  at the computed positions, lit with palette colors.
- **Things that move** (a lantern that sways): build a simple 3D proxy at the
  computed position and `photo.wrap(obj)` it, so the photo's picture of the
  object travels with it. `photo.cut(...)` the same region first, or the wall
  behind keeps a painted ghost of the object once the camera moves.
- **Lights that switch on**: declare each light with `photo.lamp(point,
  radius)` before making layers, pass `lamps=<dim level>` to the layers, and
  switch them with `photo.set_lamp(i, k)`; each lamp lights only the photo
  surfaces around it. `set_power(material, k)` dims one wrapped object. Keep
  the dim level high enough (about 0.25) that the unlit scene is still
  readable: "dark" must not be a black screen. (`wave=` plus `set_wave(y)`
  is the simpler variant: one front that moves down the scene.)
- **Lights that switch on in a built 3D scene** (bulbs on a tree, a hall's
  downlights): `Switch`. Each light gets a key 0..1, the moment it comes on
  as `front` sweeps; `gate(material)` reads the key from the object's colour
  (set with `Switch.key(obj, k)`, `Switch.outward` spreads keys out from a
  centre with jitter), `gate(material, helix=...)` makes a band that climbs
  round the hero, `light(data, key)` gates Blender lights, `set(front)` each
  frame. To reveal a dark space light by light, give every fixture its own
  small pool of light (a spot under each downlight with the fixture's key);
  broad area lights light everything at once and the reveal jumps, so bring
  them last and faint. A lit point light reads as a `*` only when it is
  glossy: `gloss=` does that.
- **A dark opening** (when the user wants it): world strength 0 and room
  lights off until their moment, and a faint own glow on the hero (emission
  around 0.5 of its colour) so it reads on black.
- **The event** (fireworks, a passing train) is real 3D, so the hero
  occludes it correctly; converter effects below use the depth pass the same way.
- **Beyond the frame**: assemble new things from part types seen in the photo
  (window grid, awning, lantern, sign shape) with varied sizes and colors. Do
  not paste photo crops repeatedly.
- **Things that appear later**: `hide_render` them until their moment, and
  look at the first frames after any change to the build order.
- **Weather, steam, pours, wires**: converter effects, not Blender geometry
  (`snow`, `steam`, `pour` emitters and `lines`). They respect depth, and a
  variant can reuse a finished render's passes. Keys and limits:
  [references/effects.md](references/effects.md).
- **Background**: the converter leaves empty cells black. For a night sky
  add faint stars with `"dust": 60` to `90`. For a day or bright indoor
  scene build the sky or backdrop as geometry, so it is drawn in characters.
- Everything is a pure function of time `t`, so any frame can be rendered alone.

## 6. Verify

1. `run.py check scene.py --out out --photo PHOTO`: one render from the
   photo's viewpoint (`out/check.png`) and `out/compare.png` (photo, render,
   blend). Fix positions until landmarks line up. The same command also
   renders that still in plain grey clay (`out/clay.png`; no scene change
   needed): judge form there, because color and projected photo texture make
   a wrong shape read as right. Look for slabs where the photo implies
   depth, objects that should be separate merged into one, wrong heights
   and thicknesses, gaps and things floating. Objects too: add a
   `--photo-check` branch that poses the finished object and puts the camera
   where the photo was taken (no `PhotoCamera`; match lens and distance by
   eye), and end the motion on that view.
2. `run.py test scene.py --out out --frames 1,60,...`: about eight frames
   across the timeline as ASCII in `out/test/sheet.png`, and Blender's own
   color render of the same frames in `out/test/color.png`. Judge shape,
   proportion and placement on `color.png`: the character grid hides them (a
   low wide wedge seen from its end reads as a tall pillar in ASCII). Judge
   legibility and color on `sheet.png`. Look at both before showing anything.
3. Numeric checks for contact and collision (the lowest point of a moving
   object against the surface it rests on, over all frames).
   Colours: run `palette` on `check.png` with the photo's regions file and
   compare hue and saturation with the photo's `palette.json` (brightness
   depends on the check exposure). The grid reads darker and less saturated
   than Blender's colour, so judge the final look on `sheet.png`.

4. When the user points at a fault, open the photo and the latest
   `compare.png` before deciding what to change. Words like "the syrup" or
   "floating" can mean several things; pick the meaning the photo supports,
   and say which one you fixed. Fixing complaint by complaint without the
   photo drifts away from it while each fix looks right.

Then gate B.

5. Previz, when the user chose it at gate B:
   `run.py previz scene.py --out out` renders every 4th frame with 4
   samples (`--step`, `--samples` to change) and writes
   `out/previz/<scene>.mp4` at the same length as the final video. It is
   grainier and has no motion trail; camera speed and event timing match
   the final render. Make a contact sheet of `out/previz/frames` and look
   at it before gate P.

## 7. Render, convert, report

```
python3 ${CLAUDE_SKILL_DIR}/scripts/run.py render scene.py --out out
```

Writes `out/scene.mp4`. Run it in the background; it takes many minutes.

- One render per output folder. Before starting, make sure nothing else is
  rendering into it (`render` deletes `passes/` and `frames/` at start, so two
  runs overwrite each other's frames).
- Keep the id of what you start (container id or PID) and stop it by that id.
  Matching on a command line printed by `docker ps` fails silently: the
  column is truncated.
- The render is finished when its process exits, not when the mp4 appears:
  an older or parallel run may have written it.
`run.py clean out` deletes the passes, frames, `test/` and `previz/` after
the user agrees. In a studio project `test/` stays: the studio needs it.

Report: the video path, what you checked and how (still frames), what you did
not check, the assumptions, and the cleanup question.

## Setup

Needs Python 3.10+ with venv support and network access once. Linux x64 is
the tested platform. Setup creates a venv with pinned packages (numpy,
Pillow, OpenEXR, a bundled ffmpeg) and downloads a pinned Blender LTS (about
400 MB, checksum verified) next to the venv. Ask first (gate S), then run it
with a long timeout or in the background and wait for `setup complete`.

Plugin installs live in a versioned cache that changes on update, so keep the
environment in the plugin's data directory:

```
python3 ${CLAUDE_SKILL_DIR}/scripts/run.py setup --venv ${CLAUDE_PLUGIN_DATA}/venv
```

If `${CLAUDE_PLUGIN_DATA}` is not substituted (the skill folder was copied,
not installed as a plugin), run plain `run.py setup`; the environment then
lives inside the skill folder and is found automatically. When you used
`--venv`, pass the same `--venv DIR` on every later command, or export
`ASCII3D_VENV=DIR`.

- `environment not ready`: run `setup` again with the same `--venv`.
- Blender installed but does not start: system libraries are missing. Setup
  prints the `apt install` line; ask the user to run it (never run sudo
  yourself), then run setup again.
- Other platforms: install Blender 5.2 LTS, set `ASCII3D_BLENDER` to its
  executable, run setup again. Not tested.
- If setup cannot work, it prints the Docker fallback: build the repo's
  `Dockerfile` and run `run.py` in the container. Tell the user that is what
  you are doing.

## Pitfalls

All of them, with the sample each came from:
[references/pitfalls.md](references/pitfalls.md). The general ones that cost
the most time:

- Blender camera `shift_x/shift_y` are in units of the sensor-fit dimension.
- Blender 5.x writes multi-part EXR: read every part, not only the first.
- An object placed at a pixel must be nearer than the wall behind that pixel
  (`photo.plane_depth`), or the wall hides it. Assert it in the scene.
- Keep the camera where the photo covers most of the frame; whatever the
  photo does not cover (a `photo.cut` region seen from the side, ground
  below the photo's bottom edge) has to be filled, and fills show on the
  character grid as boxes and lines.
- Dark surfaces are drawn sparsely, so a brightness step inside a dark area
  reads as a sharp line, and line glyphs across a bright surface read as a
  dark border.
- Glossy large surfaces cross `glint_at` and turn into bright patches: check
  `convert --stats` and set their specular to 0. Floors under spotlights
  too: specular 0, roughness 0.7 or more.
- A camera that passes close under emissive fixtures (a low ceiling's
  downlights) sweeps large white panels across the frame; keep it at least
  about 1.5 m below them.
- One thing changing the framing at a time; a sub-cell camera wobble makes
  the whole picture ripple.
