# analysis.md template

Write this before any geometry exists. Every number comes from a pixel you
read on the gridded enlargement (`run.py grid`), or is marked as an
assumption with its reason.

## Reading

- Photo: file name, size in pixels, aspect.
- Kind: scene (a place with depth and a line of sight) or object (one thing,
  or a small group, on a surface). If neither fits (a landscape with no
  ground lines, a room seen from a corner, a flat lay seen from above), say
  so and say which of the two methods below you adapt.
- Hero: where the eye lands, and why (brightest, sharpest, most central, or
  where the lines of the picture lead).
- Mood: time of day, light sources, weather.

## Scene

| Item | Value | How it was found |
|------|-------|------------------|
| Horizon row `hy` | px | where receding horizontals meet / where standing heads line up |
| Principal point `cx` | px | image centre unless something says otherwise |
| Focal length `f` | px | from a known size, or assume a phone main camera: 26 mm equivalent, about 0.72 x the long side of the full uncropped image |
| Eye height | m | standing adult 1.5 to 1.6 unless the view says otherwise |
| Camera pitch / roll | deg | 0 if verticals stay vertical; `PhotoCamera` supports level cameras only, so a tilted photo needs its own camera code |

Planes (ground, each wall): the pixels that define them and the computed
point and normal.

Elements that matter (hero, lights, things that will move or occlude):

| Element | Pixels | 3D position (m) | Size (m) | Built as |
|---------|--------|-----------------|----------|----------|
| | | | | photo on a plane / 3D proxy + wrap / new 3D |

## Object

- Reference dimension (one part whose real size is known or assumed) and the
  proportions of every other part against it.
- Part list: shape, material, colour (from `palette.json`).
- Camera of the photo: viewing angle above the surface, rough lens and
  distance. Used for the `--photo-check` still.
- What the object does when used, or how it is made, in order.

## Beyond the frame

Filled in after the motion plan: only what the planned camera will see,
each item with what it is and why you assume it.
