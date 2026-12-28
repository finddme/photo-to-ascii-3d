# Pitfalls

Each entry says what goes wrong, why, and what to do. The tag in brackets is
the sample where it was found; entries marked **unproven** describe a fix
that was tried but never gave a clean result, so check its effect yourself.

## Blender and files

- Camera `shift_x/shift_y` are in units of the sensor-fit dimension (the
  width with `sensor_fit = "HORIZONTAL"`), not of the image height. [street]
- Blender 5.x writes multi-part EXR: read every part, not only the first.
- `bpy.ops.wm.read_factory_settings` (called by `new_scene`) clears
  non-persistent handlers; a handler loaded before the scene must be
  `@bpy.app.handlers.persistent`.

## Photo projection (scenes)

- An object placed at a pixel must be nearer than the wall behind that pixel
  (`photo.plane_depth`), or the wall hides it. Assert it in the scene. [street]
- Do not tilt or move the camera so far that most of the frame is outside
  what the photo covers; the hero should stay surrounded by photo detail. [street]
- Keep the `fallback` colour of layers (areas the photo does not cover)
  dark in a night scene, or it reads as a grey slab. In a bright scene pick
  it from the palette instead.
- Every `photo.cut` region shows beside its object once the camera moves.
  The default fill is dark, which reads as a black box on ground or a black
  disc on a wall. Check frames after the camera has moved, on `color.png`.
  **Unproven** [alley]: `fill="rows"` (each row blends from the colour left
  of the region to the colour right of it) with `darken` 0.9 to 1 hid the
  boxes on walls, but on a wet road the patch edges still read as lines.
- A tall frame (9:16) from a wide photo looks at ground nearer than the
  photo's bottom edge; with the fallback colour that ground is a black band.
  **Unproven** [alley]: extending the ground polygon toward the camera with
  `below=N` (each column's bottom colour, fading to a smoothed mean) removed
  the band, but the seam between photo and extension, and dark patches near
  the bottom edge, still showed as lines on the character grid. Prefer a
  framing that stays inside the photo's ground, or a wider photo.
- `below=N` does not copy photo content past the bottom edge (mirroring
  repeats bikes and cans upside down). A wrapped object that reaches below
  the photo needs a `fallback` in its own colour. [alley]
- Lamps that switch on (`lamps=`): keep the dim level near 0.25 so the unlit
  scene is still readable; "dark" must not be a black screen unless the user
  asked for a dark opening, and then the hero needs a faint own glow. [alley]

## Character grid

- Dark surfaces are drawn sparsely (below `floor`). Any brightness step
  inside a dark area therefore reads as a sharp line: a soft gradient in the
  photo can become an edge on the grid. [alley]
- Line glyphs carry less ink than fill glyphs, so an outline or crease drawn
  across a bright surface shows up as a dark border. For soft, bright things
  give the touching parts one `pass_index` and turn creases off
  (`"crease": -2`); let shading carry the shape. [cake]
- Large surfaces with a soft sheen (a table, a floor) can cross `glint_at`
  in the Glossy pass, and every such cell is painted as a highlight: hard
  bright patches. Check with `run.py convert --passes DIR --out /tmp/x
  --only F --stats` (gloss percentiles) and set the surface's
  `Specular IOR Level` to 0. [moka]
- Small bright points (fairy lights) are averaged with the dark cell around
  them and vanish; the converter's `*` comes from the Glossy pass, not from
  brightness. Make a lit bulb glossy (`Switch.gate(..., gloss=)`), and make
  it a little larger than real (6 cm). [tree]
- Floors under spotlights cross `glint_at` at grazing angles and under the
  cones: `*` patches that slide with the camera. Matte floor: specular 0,
  roughness 0.7. [tree]
- Deep, saturated colours come out near black on the grid. Set them a little
  brighter than the photo and confirm on `sheet.png`. [cake]
- Fast, near, bright objects leave ghost trails (`trail`); keep the camera
  away from lamps. [street]
- One thing changing the framing at a time; no walking bob, no idle sway. A
  sub-cell camera wobble makes the whole picture ripple. [street]
- `sub` in other proportions than `cell` (4x6 cells with 3x4) stretches the
  picture, there by 12.5 % in height. Keep them alike: 4x6 with 2x3, 6x10 with 3x5. [fireworks]
- An orbit with a 60 degrees per second peak and a radius swinging between
  4 and 8 m was dizzying; pillars inside the orbit swept across the frame.
  An even 36 degrees per second at a fixed 7.6 m, with nothing inside the
  path, was steadier, but a full turn and more (about 420 degrees in 16 s)
  was still too much turning. Half a turn while the lights climb, at 20
  degrees per second (about 220 degrees in all), was the fix. [tree]
- The camera passing about 1 m under a low ceiling's lit downlights shows
  them as big white panels sweeping across the top of the frame. [tree]
- Ending the move high above a lit tree (4.6 m, looking down) made it read
  dark: the branch tops hide the bulbs, and the bright floor that fills the
  frame at the same moment lowers it further by contrast. Frame brightness
  went up; the tree still looked darker. End at about the height of the
  tree's middle (2.5 m). [tree]
- At contact-sheet size small things (snow, wires) vanish; judge them on a
  full-size frame.

## Colour and light

- The palette picks saturated pixels. For a white or grey surface choose a
  region with nothing coloured in it. [cake]
- Saturated presents and boxes look louder on the grid than in the photo
  once lit by spotlights; desaturate them against the photo (measure, do not
  guess) and keep spots on them moderate. [tree]
- Revealing a dark room light by light: broad area lights over the hero
  light the whole room at once, and the reveal jumps from dark to done in a
  second. Give each fixture its own pool (a spot under each downlight, gated
  with its key) and bring broad fill last and faint. [tree]
- Strongly coloured surfaces bounce their colour onto white neighbours; set
  `visible_diffuse = False` on them if the photo shows white. [cake]
- The converter's brightness defaults were tuned on night scenes, where
  empty background is black. In a day scene build the sky as geometry and
  check the exposure on the first test sheet. Background stars (`dust`) are
  off unless set.

## Building over time

- Things that appear later: `hide_render` them until their moment. Tucking a
  not-yet-there part inside another part breaks as soon as the build order
  changes; after any change to the order, look at the first frames. [cake]
- A sweep around an object and a poured liquid: see motion-catalog.md. [cake]

## Render process

- `run.py test --out DIR` writes `DIR/test/`: pass the scene's output
  folder, not `.../test`, or the result lands in `test/test`. [tree]
- One render per output folder: `render` deletes `passes/` and `frames/` at
  start, so two runs overwrite each other.
- Keep the id of what you start (container id or PID) and stop it by that
  id. Matching on a command line printed by `docker ps` fails silently.
- The render is finished when its process exits, not when the mp4 appears.
