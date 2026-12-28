"""Render passes (EXR) + meta.json -> character grid -> video frames (PNG). One converter for every scene.

    python3 -m ascii3d.convert --passes out/passes --out out/frames [--only 1,200] [--stats]

Steps
  1. Cells        many sub-pixels -> one character cell: coverage, object index (majority), colour, brightness,
                  depth, normal
  2. Line glyphs  cells on an outline (empty or a farther object next to them) or a crease -> - / | \\ _
                  by direction
  3. Fill glyphs  one of four brightness pools, a different glyph per cell, changing over time
  4. Overlays     what the scene passes in screen space (lines, emitters) + glints, background dust
  5. Picture      glyph atlas x colour, reveal and fade, motion trail, bloom

Colour comes straight from the render (the mean colour of the cell): change colour with Blender's materials
and lights.
"""
import argparse
import json
import math
from pathlib import Path

import numpy as np
import OpenEXR
from PIL import Image, ImageDraw, ImageFilter, ImageFont

FONT = str(Path(__file__).resolve().parents[2] / "assets" / "fonts" / "DejaVuSansMono-Bold.ttf")
POOLS = [".,:;'\"^`", "!i1l+=<>", "oacezsxv", "08#@%&$W"]      # dark -> bright, 8 glyphs per pool
CHARS = " -/|\\_*~()+.:;!'" + "".join(POOLS)
AT = {c: i for i, c in enumerate(CHARS)}
FILL = np.array([[AT[c] for c in p] for p in POOLS])
LUMA = np.array([0.2126, 0.7152, 0.0722], np.float32)
DEFAULT = {"exposure": 2.6, "gamma": 0.62, "floor": 0.26, "edge_min": 0.82, "crease_min": 0.5, "glint_at": 4.0,
           "saturation": 1.0, "fog": 0, "dust": 0, "reveal": 0, "fade_out": 0, "loop": True, "trail": 0.45,
           "gap": 0.04, "gap_rel": 0.03, "crease": 0.90, "font_px": 10, "dust_color": [0.5, 0.54, 0.72], "glow": 0, "glow_size": 60}
# dust: faint twinkling dots in empty background cells (a night sky). Off by default; night scenes set 60 to 90.
# glow: how strongly bright things light the empty air around them (fireworks, lamps in mist): 0 off, 1 strong;
# glow_size: how far that reaches, in pixels of the video.


def smooth(x):
    x = np.clip(x, 0.0, 1.0)
    return x * x * (3 - 2 * x)


class Converter:
    def __init__(self, cfg):
        self.c = c = {**DEFAULT, **cfg}
        self.cols, self.rows = c["cols"], c["rows"]
        self.cw, self.ch = c["cell"]
        self.sx, self.sy = c["sub"]
        self.w, self.h = self.cols * self.cw, self.rows * self.ch
        self.total, self.fps = c["frames"], c["fps"]
        self.length = self.total / self.fps
        rng = np.random.default_rng(20261204)
        self.hash = rng.integers(0, 8, (self.rows, self.cols))
        self.order = rng.random((self.rows, self.cols))
        self.dust = rng.random((c["dust"], 4))          # drawn before `seed`: keep this order, or every emitter changes
        self.seed = rng.random((400, 6))                # per-particle random numbers
        font = ImageFont.truetype(FONT, c["font_px"])
        glyph = []
        for ch in CHARS:
            im = Image.new("L", (self.cw, self.ch))
            ImageDraw.Draw(im).text((self.cw / 2, self.ch / 2), ch, 255, font, anchor="mm")
            glyph.append(np.asarray(im, np.float32) / 255)
        self.glyph = np.stack(glyph)

    # 1. Cells

    def blocks(self, a):
        tail = a.shape[2:]
        a = a.reshape(self.rows, self.sy, self.cols, self.sx, *tail).swapaxes(1, 2)
        return a.reshape(self.rows, self.cols, self.sx * self.sy, *tail)

    def cells(self, px):
        alpha = self.blocks(px["Combined"][..., 3])
        cov = alpha.mean(-1)
        ids = self.blocks(np.rint(px["Object Index.X"]).astype(np.int32))
        votes = (ids[..., :, None] == ids[..., None, :]).sum(-1) * (ids > 0)     # how many sub-pixels share this index
        best = np.take_along_axis(ids, votes.argmax(-1)[..., None], -1)[..., 0]
        part = np.where(cov >= 0.4, best, 0)
        mine = ids == part[..., None]                                            # only the sub-pixels of the object that owns the cell
        n = np.maximum(mine.sum(-1), 1)
        weight = np.maximum(alpha.sum(-1), 1e-6)[..., None]
        rgb = np.maximum(self.blocks(px["Combined"][..., :3]).sum(2) / weight, 0)
        lum = rgb @ LUMA
        gloss = self.blocks(px["Glossy Direct"] @ LUMA).sum(-1) / weight[..., 0]
        depth = np.where(mine, self.blocks(px["Depth.Z"]), np.inf).min(-1)
        normal = np.stack([(self.blocks(px[f"Normal.{a}"]) * mine).sum(-1) / n for a in "XYZ"], -1)
        normal /= np.maximum(np.linalg.norm(normal, axis=-1, keepdims=True), 1e-6)
        tone = rgb / np.maximum(rgb.max(-1, keepdims=True), 1e-6)                # colour with its largest channel scaled to 1
        gray = (tone @ LUMA)[..., None]
        tone = np.clip(gray + (tone - gray) * self.c["saturation"], 0, 1)
        return dict(cov=cov, part=part, lum=lum, gloss=gloss, depth=depth, normal=normal, tone=tone)

    # 2. Line glyphs

    def line_letter(self, nx, ny):
        """(nx, ny) = direction pointing outward (pixels, y down). Picks the glyph of a line perpendicular to it."""
        ang = np.degrees(np.arctan2(-nx, -ny)) % 180
        out = np.full(np.shape(ang), AT["\\"])
        flat = (ang < 22.5) | (ang >= 157.5)
        out[flat] = np.where(ny[flat] > 0, AT["_"], AT["-"])        # outside below: _ sits on the cell's floor
        out[(ang >= 22.5) & (ang < 67.5)] = AT["/"]
        out[(ang >= 67.5) & (ang < 112.5)] = AT["|"]
        return out

    def shifted(self, a, dy, dx, fill):
        p = np.pad(a, [(1, 1), (1, 1)] + [(0, 0)] * (a.ndim - 2), constant_values=fill)
        return p[1 + dy:self.rows + 1 + dy, 1 + dx:self.cols + 1 + dx]

    def edges(self, c):
        part, depth, normal, cov = c["part"], c["depth"], c["normal"], c["cov"]
        sh, cw, ch = self.shifted, self.cw, self.ch
        body = part > 0
        edge, rim, crease = np.zeros_like(body), np.zeros_like(body), np.zeros_like(body)
        gx, gy, kx, ky = (np.zeros(part.shape) for _ in range(4))
        behind = depth * (1 + self.c["gap_rel"]) + self.c["gap"]
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if dx == dy == 0:
                    continue
                nb, nz = sh(part, dy, dx, 0), sh(depth, dy, dx, np.inf)
                out = body & ((nb == 0) | ((nb != part) & (nz > behind)))
                gx += dx * cw * out
                gy += dy * ch * out
                if dx == 0 or dy == 0:
                    edge |= out
                    rim |= body & (nb == 0)
                if dx > 0 or (dx == 0 and dy > 0):      # a crease is drawn on one side only
                    bend = body & (nb == part) & ((sh(normal, dy, dx, 0) * normal).sum(-1) < self.c["crease"])
                    kx += dx * cw * bend
                    ky += dy * ch * bend
                    crease |= bend
        # outer outlines take their direction from the coverage gradient (finer than a cell)
        sx = sh(cov, 0, 1, 0) - sh(cov, 0, -1, 0)
        sy = sh(cov, 1, 0, 0) - sh(cov, -1, 0, 0)
        for d in (-1, 1):
            sx += 0.5 * (sh(cov, d, 1, 0) - sh(cov, d, -1, 0))
            sy += 0.5 * (sh(cov, 1, d, 0) - sh(cov, -1, d, 0))
        gx = np.where(rim, -sx / cw, gx)
        gy = np.where(rim, -sy / ch, gy)
        crease &= ~edge
        return edge, crease, np.where(edge, self.line_letter(gx, gy), self.line_letter(kx, ky))

    # 3, 4. One character grid

    def frame(self, f, px, per):
        c, cfg = self.cells(px), self.c
        rows, cols = self.rows, self.cols
        t = (f - 1) / self.fps
        body = c["part"] > 0
        lum = np.clip((c["lum"] / cfg["exposure"]) ** cfg["gamma"], 0, 1.2)
        if cfg["fog"]:
            lum *= 0.4 + 0.6 * np.exp(-np.where(body, c["depth"], 0) / cfg["fog"])
        edge, crease, line = self.edges(c)
        level = np.clip((lum * 4).astype(int), 0, 3)
        char = FILL[level, (self.hash + int(t * 4)) % 8]            # glyphs change 4 times a second
        char = np.where(edge | crease, line, char)
        glint = body & (c["gloss"] > cfg["glint_at"]) if cfg["glint_at"] else np.zeros_like(body)
        char = np.where(glint, AT["*"], char)
        # dark surfaces are drawn sparsely: the darker, the more empty cells, so lit things stand out at night
        raw = np.clip((c["lum"] / cfg["exposure"]) ** cfg["gamma"], 0, 1)
        thin = body & ~edge & ~crease & (raw < cfg["floor"]) & (self.order > 0.12 + 0.6 * raw / cfg["floor"])
        char = np.where(body & ~thin, char, AT[" "])
        lum = np.where(edge, np.maximum(lum, np.minimum(cfg["edge_min"], lum * 2.2 + 0.2)),   # outlines of dark objects stay dimmer
                       np.where(crease, np.maximum(lum, min(cfg["crease_min"], cfg["edge_min"])), np.clip(lum, cfg["floor"], 1.0)))
        lum = np.where(glint, 1.0, lum) * (body & ~thin)
        col = np.where(glint[..., None], 1.0, c["tone"]) * body[..., None]
        depth = np.where(body, c["depth"], np.inf)

        if cfg["reveal"]:                               # reveal: characters gather, near things first
            far = np.clip(np.where(body, c["depth"], cfg["fog"] or 50) / (cfg["fog"] or 50), 0, 1)
            lead = t / cfg["reveal"] * 1.25 - (0.75 * far + 0.25 * self.order)
            lum = np.where(lead > 0, np.where((lead < 0.07) & body, 1.0, lum), 0)
            char = np.where(lead > 0, char, AT[" "])

        # background dust (stars): slow twinkle
        d = self.dust
        di, dj = (d[:, 0] * rows).astype(int), (d[:, 1] * cols).astype(int)
        tw = 0.5 + 0.5 * np.sin(np.pi * 2 * (1 + (d[:, 2] * 3).astype(int)) * t / self.length + d[:, 3] * 40)
        keep = ~body[di, dj]
        char[di[keep], dj[keep]] = np.where(tw > 0.8, AT["+"], AT["."])[keep]
        lum[di[keep], dj[keep]] = (0.18 + 0.5 * tw ** 3)[keep]
        col[di[keep], dj[keep]] = cfg["dust_color"]

        def put(i, j, ch, l, color, z):
            """Overlay glyphs: only on screen, with nothing nearer in front, and brighter than what is there."""
            ok = (i >= 0) & (i < rows) & (j >= 0) & (j < cols) & (l > 0.04)
            i, j, ch, l, z = i[ok], j[ok], ch[ok], l[ok], z[ok]
            show = (depth[i, j] > z * 0.985 - 0.03) & (lum[i, j] < l)
            char[i[show], j[show]], lum[i[show], j[show]] = ch[show], l[show]
            col[i[show], j[show]] = color

        # lines (wires): polylines drawn with direction glyphs
        if "lines" in cfg:
            for pts in per[f]["lines"]:
                p = np.array(pts)
                for a, b in zip(p[:-1], p[1:]):
                    if a[2] <= 0.2 or b[2] <= 0.2:
                        continue
                    dx, dy = (b[0] - a[0]) * self.w, (b[1] - a[1]) * self.h
                    n = max(2, int(max(abs(dx) / self.cw, abs(dy) / self.ch) * 1.5) + 1)
                    k = np.linspace(0, 1, n)
                    x, y = (a[0] + (b[0] - a[0]) * k) * cols, (a[1] + (b[1] - a[1]) * k) * rows
                    ch = self.line_letter(np.full(n, -dy), np.full(n, dx))
                    ch = np.where(ch == AT["_"], AT["-"], ch)
                    ch = np.where((ch == AT["-"]) & (y % 1 > 0.6), AT["_"], ch)   # passing through the lower part of the cell: _
                    put(np.floor(y).astype(int), np.floor(x).astype(int), ch, np.full(n, cfg["lines"]["lum"]),
                        cfg["lines"]["color"], a[2] + (b[2] - a[2]) * k)

        for n_e, e in enumerate(cfg.get("emitters", [])):
            s = self.seed[(np.arange(e["n"]) + 97 * n_e) % len(self.seed)]
            track = lambda key, fr: np.array([per[int(q)][e["name"]][key] for q in fr])
            if e["kind"] == "steam":
                # each particle starts where the source was when it was born, so a moving source trails its steam
                period = e.get("period", self.length / 2)
                age = (t / period + s[:, 0]) % 1.0
                born = (np.rint((t - age * period) * self.fps).astype(int) % self.total) + 1
                pos, rate = track("pos", born), track("rate", born)
                rise = age * period * e.get("rise", 7) * (1 + 0.85 * s[:, 1])
                x = pos[:, 0] * cols + (s[:, 2] - 0.5) * e.get("spread", 22) * age ** 1.3 + 1.6 * age * np.sin(age * 7 + s[:, 3] * 6.28)
                y = pos[:, 1] * rows - 1.5 - rise
                l = np.sin(np.pi * age) ** 0.8 * (0.4 + 0.6 * s[:, 4]) * smooth(age / 0.08) * rate
                young = np.where(s[:, 3] < 0.34, AT["("], np.where(s[:, 3] < 0.67, AT[")"], AT["~"]))
                ch = np.where(age < 0.35, young, np.where(age < 0.7, np.where(s[:, 3] < 0.5, AT["~"], AT["'"]), AT["."]))
                put(np.rint(y).astype(int), np.rint(x).astype(int), ch, l, e["color"], pos[:, 2])
            elif e["kind"] == "pour":
                # pour: leaves the spout, falls down the screen, disappears at the receiving row (floor)
                period = e.get("period", 1.0)
                age = (t / period + s[:, 0]) % 1.0
                tau = age * period
                born = (np.rint((t - tau) * self.fps).astype(int) % self.total) + 1
                pos, rate, vel = track("pos", born), track("rate", born), track("vel", born)
                x = pos[:, 0] * cols + vel[:, 0] * tau + (s[:, 2] - 0.5) * 1.2
                y = pos[:, 1] * rows + vel[:, 1] * tau + 0.5 * e["gravity"] * tau ** 2
                floor = per[f][e["name"]]["floor"] * rows
                l = np.where((y < floor) & (rate > s[:, 1] * 0.8), 0.75 + 0.25 * s[:, 4], 0)
                ch = np.where(s[:, 3] < 0.4, AT["|"], np.where(s[:, 3] < 0.6, AT["!"], np.where(s[:, 3] < 0.8, AT[":"], AT[";"])))
                put(np.rint(y).astype(int), np.rint(x).astype(int), ch, l, e["color"], pos[:, 2])
            elif e["kind"] == "snow":
                # Snow: falls across the whole screen with a slow sway and now and then a flake flashes.
                # Each flake has a camera depth, so flakes behind the subject are hidden by it. Near flakes are
                # bigger, faster and drawn as a soft disc of several cells (out-of-focus snow); far ones are a
                # single dot. Needs no per-frame data from the scene.
                q = np.random.default_rng(11 + n_e).random((e["n"], 9))
                near, far = e.get("depth", [1.5, 9.0])
                z = near + (far - near) * q[:, 0] ** 0.8
                k = (far - z) / (far - near)                        # 1 = nearest, 0 = farthest
                v = e.get("fall", 10) * (0.5 + 0.9 * k) * (0.8 + 0.4 * q[:, 1])   # rows per second
                span = rows + 10
                y = (q[:, 2] * span + v * t) % span - 5
                x = (q[:, 3] * cols + e.get("drift", 1.5) * t * (0.5 + k)
                     + e.get("sway", 2.0) * (0.4 + k) * np.sin(t * (0.8 + 0.8 * q[:, 4]) + q[:, 5] * 6.28)) % cols
                on = smooth((t - e.get("start", 0) - q[:, 6] * e.get("ramp", 1.5)) / 0.4)   # flakes join one by one
                beat = (t * (0.3 + 0.4 * q[:, 7]) + q[:, 4] * 7.3) % 1.0                     # each flake its own rhythm
                flash = np.clip(1 - np.abs(beat - 0.5) / 0.09, 0, 1) ** 1.5 * (q[:, 1] < e.get("sparkle", 0.35)) * on
                # Brightness tops out at 1 in paint(), so a flash only shows if plain flakes stay well below it;
                # the flash then goes past white in colour (glow), which the bloom spreads into a halo.
                glow = np.asarray(e.get("flash_color", [1.7, 1.7, 1.8]), np.float32)
                tint = np.asarray(e["color"], np.float32)
                # size in rows: mostly by nearness, with spread so equal depths still differ
                big = k * (0.35 + 0.9 * q[:, 8])
                size = np.digitize(big, e.get("sizes", [0.3, 0.6, 0.88]))   # 0 dot .. 3 largest disc
                l0 = np.maximum((0.3 + 0.3 * k) * on, flash)
                i0, j0 = np.rint(y).astype(int), np.rint(x).astype(int)
                bits = []
                radius = np.array([0, 0.6, 1.0, 1.4])                # disc radius in rows per size class
                for n_s, r in enumerate(radius):
                    m = size == n_s
                    if not m.any():
                        continue
                    if r == 0:
                        ch = np.where(flash[m] > 0.5, AT["*"], np.where(k[m] > 0.4, AT["+"], AT["."]))
                        bits.append((i0[m], j0[m], ch, l0[m], z[m], flash[m]))
                        continue
                    rx = r * self.ch / self.cw                      # cells are taller than wide: keep the disc round
                    for di in range(-int(r), int(r) + 1):
                        for dj in range(-int(rx), int(rx) + 1):
                            d = math.hypot(di / max(r, 1e-6), dj / max(rx, 1e-6))
                            if d > 1.0:
                                continue
                            w = 1 - 0.6 * d ** 1.5                  # soft edge
                            ch = AT["@" if d < 0.3 else "o" if d < 0.6 else ":" if d < 0.85 else "."]
                            ch = np.where(flash[m] > 0.5, AT["*"], ch) if di == 0 and dj == 0 else np.full(m.sum(), ch)
                            bits.append((i0[m] + di, j0[m] + dj, ch, l0[m] * w, z[m], flash[m] * w))
                hot = flash > 0.35                                  # a flashing flake throws a star: long - |, short / \
                reach = 2 + np.ceil(radius[size[hot]]).astype(int)     # bigger flakes throw longer rays
                for step in range(1, 6):
                    sel = step <= reach
                    w = flash[hot][sel] * (1.0 - step / (reach[sel] + 1.5))
                    hi, hj, hz = i0[hot][sel], j0[hot][sel], z[hot][sel]
                    rays = [(0, -step * 2, "-"), (0, step * 2, "-"), (-step, 0, "|"), (step, 0, "|")]
                    if step <= 2:
                        rays += [(-step, -step * 2, "\\"), (step, step * 2, "\\"), (-step, step * 2, "/"), (step, -step * 2, "/")]
                    for di, dj, ray in rays:
                        bits.append((hi + di, hj + dj, np.full(sel.sum(), AT[ray]), w * (0.7 if di and dj else 1), hz, w))
                for bi, bj, bc, bl, bz, bh in bits:                 # bh: how much of this cell is flash
                    ok = (bi >= 0) & (bi < rows) & (bj >= 0) & (bj < cols) & (bl > 0.04)
                    bi, bj, bc, bl, bz, bh = bi[ok], bj[ok], bc[ok], bl[ok], bz[ok], bh[ok]
                    show = (depth[bi, bj] > bz) & (lum[bi, bj] < bl + 0.25)   # in front; keeps the brighter core
                    bi, bj, bl, bh = bi[show], bj[show], bl[show], bh[show]
                    char[bi, bj], lum[bi, bj] = bc[show], np.maximum(lum[bi, bj], bl)
                    col[bi, bj] = tint + (glow - tint) * np.clip(bh * 1.4, 0, 1)[:, None]   # flash cells glow

        # rays: - and | from the few strongest glints
        score = np.where(glint, c["gloss"], 0)
        picked = []
        for idx in np.argsort(score.ravel())[::-1][:400]:
            if score.ravel()[idx] <= 0 or len(picked) == 3:
                break
            cy, cx = divmod(int(idx), cols)
            if all(abs(cy - py) + abs(cx - qx) > 16 for py, qx in picked):
                picked.append((cy, cx))
        for n, (cy, cx) in enumerate(picked):
            reach = 3 + int(3 * (0.5 + 0.5 * np.sin(np.pi * 2 * 8 * t / self.length + n * 2.1)))
            for k in range(1, reach + 1):
                fade = 1 - k / (reach + 1)
                for yy, xx, ch in ((cy, cx + k * 2, "-"), (cy, cx - k * 2, "-"), (cy + k, cx, "|"), (cy - k, cx, "|")):
                    if 0 <= yy < rows and 0 <= xx < cols and lum[yy, xx] < fade:
                        char[yy, xx], lum[yy, xx], col[yy, xx] = AT[ch], fade, 1.0

        if cfg["glow"]:
            char, lum, col = self.spill(char, lum, col, c, body)

        if cfg["fade_out"]:
            lum = lum * (1 - smooth((t - (self.length - cfg["fade_out"])) / cfg["fade_out"]))
        return char, lum.astype(np.float32), col.astype(np.float32), depth

    def soft(self, a, radius):
        """Gaussian blur of a grid of cells, radius in pixels; beyond the border it is dark."""
        py, px = (int(3 * radius / n) + 1 for n in (self.ch, self.cw))
        a = np.pad(a, [(0, py), (0, px), (0, 0)])
        fy, fx = np.fft.fftfreq(a.shape[0], self.ch)[:, None], np.fft.rfftfreq(a.shape[1], self.cw)
        k = np.exp(-2 * (np.pi * radius) ** 2 * (fy ** 2 + fx ** 2))[..., None]
        return np.fft.irfft2(np.fft.rfft2(a, axes=(0, 1)) * k, a.shape[:2], axes=(0, 1))[:self.rows, :self.cols]

    def spill(self, char, lum, col, c, body):
        """Light spreads into the air: near a bright thing dense letters, farther out fewer and dimmer ones."""
        cfg, size = self.c, self.c["glow_size"]
        light = c["tone"] * (np.minimum(c["lum"] / cfg["exposure"], 120) * c["cov"] * body)[..., None]
        air = np.maximum(sum(w * self.soft(light, size * r) for w, r in ((0.35, 0.25), (0.45, 1), (0.6, 3))), 0)
        top = air.max(-1)
        glow = 0.52 * (1 - np.exp(-cfg["glow"] * top ** 0.7))         # always dimmer than what gives the light, never a white sheet
        tone = air / np.maximum(top, 1e-6)[..., None]
        grain = self.order[::-1, ::-1]                               # letters of two pools mix where one turns into the next: no contour
        level = np.clip((glow * 4.2 + grain - 0.75).astype(int), 0, 2)
        weak = (glow > lum) & (self.order < np.clip(glow / 0.4, 0, 1) ** 0.8)       # fewer letters where the light runs out
        char = np.where(weak, FILL[level, self.hash], char)
        col = np.where(weak[..., None], tone, col)
        return char, np.where(weak, glow, np.minimum(lum + 0.35 * glow * (lum > 0), 1.2)), col

    # 5. Picture

    def paint(self, char, lum, col):
        mask = self.glyph[char].transpose(0, 2, 1, 3).reshape(self.h, self.w)
        k = np.clip(lum, 0, 1)[..., None]
        tint = col * (0.22 + 0.78 * k) * (k > 0)
        return mask[..., None] * np.repeat(np.repeat(tint, self.ch, 0), self.cw, 1)

    def blur(self, img, k, radius):
        im = Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8))
        small = im.resize((self.w // k, self.h // k), Image.BILINEAR).filter(ImageFilter.GaussianBlur(radius))
        return np.asarray(small.resize((self.w, self.h), Image.BILINEAR), np.float32) / 255

    def finish(self, img):
        """Bloom, then 8 bits: the last step of every frame."""
        img = img + 0.7 * self.blur(img, 4, 1.4) + 0.45 * self.blur(img, 8, 3.0)
        if self.c["glow"]:
            img = img + self.c["glow"] * 0.9 * self.blur(img, 8, self.c["glow_size"] / 8)
        return (np.clip(img, 0, 1) * 255).astype(np.uint8)


def load(path):
    out = {}
    for part in OpenEXR.File(str(path)).parts:
        for name, ch in part.channels.items():
            out[name.split(".", 1)[1]] = ch.pixels
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--passes", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--only", default="")
    ap.add_argument("--stats", action="store_true")
    a = ap.parse_args()
    src, dst = Path(a.passes), Path(a.out)
    dst.mkdir(parents=True, exist_ok=True)
    meta = json.loads((src / "meta.json").read_text())
    per = {int(k): v for k, v in meta["per_frame"].items()}
    cv = Converter(meta["render"])
    total = cv.total
    only = [int(v) for v in a.only.split(",")] if a.only else None
    warm = list(range(total - 7, total + 1)) if cv.c["loop"] else []     # a loop pre-fills the trail with its last 8 frames
    todo = only or (warm + list(range(1, total + 1)))
    trail = np.zeros((cv.h, cv.w, 3), np.float32)
    for n, f in enumerate(todo):
        px = load(src / f"{f:04d}.exr")
        if a.stats:
            c = cv.cells(px)
            b = c["part"] > 0
            print(f, "lum", np.percentile(c["lum"][b], [5, 25, 50, 75, 95, 99]).round(2),
                  "gloss", np.percentile(c["gloss"][b], [50, 90, 97, 99, 99.8]).round(2), "cover", round(float(b.mean()), 2))
        char, lum, col, depth = cv.frame(f, px, per)
        art = cv.paint(char, lum, col)
        trail = art if only else np.maximum(trail * cv.c["trail"], art)
        if not only and n < len(warm):
            continue
        Image.fromarray(cv.finish(trail)).save(dst / f"{f:04d}.png")
    print("done ->", dst)


if __name__ == "__main__":
    main()
