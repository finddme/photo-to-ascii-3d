# Converter effects

These are drawn by the converter on top of the character grid, not built in
Blender. They are declared in the scene's `RENDER` dict, which `render_all`
writes to `passes/meta.json`. Because they live in the converter, a variant
can reuse the passes of a finished render: link the EXRs into a new folder,
change its `meta.json`, then run `run.py convert` and `run.py video`.

Every overlaid character respects depth: it is drawn only where no object
is nearer, and only where it is brighter than what is there.

## Global settings (`RENDER` keys)

| Key | Default | Meaning |
|-----|---------|---------|
| `dust` | 0 | number of faint twinkling dots in empty background cells, a night sky; night scenes use 60 to 90 |
| `fog` | 0 | depth (scene units) over which far things dim; 0 = off |
| `reveal` | 0 | seconds over which characters gather at the start, near things first |
| `fade_out` | 0 | seconds of fade at the end |
| `loop` | true | whether the video is meant to loop |
| `crease` | 0.90 | normal-change threshold for crease lines; -2 turns creases off |
| `glint_at` | 4.0 | Glossy-pass value above which a cell becomes a `*` highlight |
| `glow` | 0 | how strongly bright things light the empty air around them, drawn as sparse letters: fireworks, lamps in mist. 0 = off, 0.9 = a sky full of light |
| `glow_size` | 60 | how far that light reaches, in pixels of the video |
| `exposure`, `gamma`, `floor` | 2.6, 0.62, 0.26 | brightness mapping; below `floor` surfaces are drawn sparsely |

The defaults were tuned on night scenes, where empty background is black.
Bright scenes (day sky, white backdrop) are untested: build the sky or
backdrop as geometry and check `sheet.png` early.

## `lines`: wires and thin strands

`RENDER["lines"] = {"lum": l, "color": [r, g, b]}`, and per frame the scene
returns `{"lines": [[(x, y, depth), ...], ...]}` (screen coordinates 0..1,
from `project`). Each polyline is drawn with direction glyphs `- | / \ _`.
Used for overhead wires; works for any strand too thin for the cell grid.

## Emitters

`RENDER["emitters"] = [{...}, ...]`. Each has a `kind`.

### `snow`

Needs nothing from the scene.

| Key | Example | Meaning |
|-----|---------|---------|
| `n` | 420 | flakes |
| `start`, `ramp` | 0.75, 1.6 | time the first flake appears; seconds until all have joined |
| `fall` | 11 | rows per second for a mid-depth flake |
| `sway`, `drift` | 2.0, 1.2 | sideways swing and steady sideways drift (cells) |
| `depth` | [1.4, 9.0] | near and far camera depth (scene units) |
| `sizes` | [0.3, 0.6, 0.88] | thresholds for dot, small, medium and large disc (near flakes up to about three cells) |
| `sparkle` | 0.35 | share of flakes that now and then flash as a white star |
| `color`, `flash_color` | [0.86, 0.92, 1.0], [1.7, 1.7, 1.8] | plain flake tint; flash colour past white |

Brightness is capped at 1 when painted, so a flash only reads if plain
flakes stay dim (about 0.6 at most) and the flash goes past white, which the
bloom turns into a glow. Judge flakes on a full-size frame; at sheet size
they disappear. Rain is not implemented; it would be the same emitter with
fast fall, no sway and `|` or `/` glyphs.

### `steam` and `pour`

Both need a track from the scene: per frame, under the emitter's `name`,
`{"pos": (x, y, depth), "rate": 0..1}` (plus `"vel"` and `"floor"` for a
pour). Particles start from where the source was when they were born, so a
moving source trails them.

- `steam`: `period`, `rise`, `spread`, `color`. Glyphs `( ) ~ ' .` as it ages.
- `pour`: `period`, `gravity`, `color`. Falls from the spout to `floor` (a
  screen row) and disappears there.

Made for a moka pot; any spout, chimney or vent works the same way.
