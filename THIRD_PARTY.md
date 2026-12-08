# Third-party material

## Bundled

### DejaVu Sans Mono Bold (Bitstream Vera license, public domain changes)

`skills/photo-to-ascii-3d/assets/fonts/DejaVuSansMono-Bold.ttf` is the DejaVu
font, used to draw the characters. Its license is next to it in
[`dejavu-LICENSE.txt`](skills/photo-to-ascii-3d/assets/fonts/dejavu-LICENSE.txt).
Source: https://dejavu-fonts.github.io/

## Downloaded at setup, not bundled

- **Blender 5.2 LTS** (GPL-2.0-or-later), from download.blender.org, checksum
  verified. It runs as a separate program; no Blender code is in this repository.
- **Python packages** pinned in
  [`requirements-lock.txt`](skills/photo-to-ascii-3d/requirements-lock.txt):
  numpy (BSD-3-Clause), Pillow (MIT-CMU), OpenEXR (BSD-3-Clause),
  imageio-ffmpeg (BSD-2-Clause; it ships an ffmpeg binary under the LGPL/GPL).
