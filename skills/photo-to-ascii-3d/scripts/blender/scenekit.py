"""Helpers for scene scripts (runs inside Blender).

A scene script builds the scene, defines `update(f, t)` that poses everything
for time t (seconds), and calls `render_all`. Every object gets its own
pass_index, so the converter can draw line glyphs where two objects meet.

    from scenekit import *
    args = cli()
    scene = new_scene()
    ...
    if args.photo_check: photo.check(scene, cam, args.out)
    else: setup_render(scene, RENDER); render_all(scene, args.out, RENDER, update, args.only)
"""

import argparse
import json
import math
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Quaternion, Vector

import campath

__all__ = ["cli", "new_scene", "mat", "add", "box", "ball", "cyl", "strut", "smooth", "setup_render", "project",
           "render_all", "PhotoCamera", "night_world", "lathe", "set_power", "Switch", "Vector"]


def cli():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--only", default="")               # test: only these frames, e.g. "1,200"; previz: "every:4"
    ap.add_argument("--samples", type=int, default=0)
    ap.add_argument("--photo-check", action="store_true")   # one still from the photo's viewpoint
    return ap.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])


def new_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    return bpy.context.scene


def night_world(scene, color=(0.004, 0.005, 0.01)):
    scene.world = bpy.data.worlds.new("world")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes["Background"].inputs["Color"].default_value = (*color, 1)


_mat, _mesh, _count = {}, {}, [0]


def mat(color, emit=0.0, rough=0.5, metallic=0.0):
    """Cached material. `emit` > 0 makes it glow in its own color."""
    key = (tuple(round(c, 3) for c in color), emit, rough, metallic)
    if key not in _mat:
        m = bpy.data.materials.new(f"m{len(_mat)}")
        m.use_nodes = True
        b = m.node_tree.nodes["Principled BSDF"]
        b.inputs["Base Color"].default_value = (*color, 1)
        b.inputs["Roughness"].default_value = rough
        b.inputs["Metallic"].default_value = metallic
        if emit:
            b.inputs["Emission Color"].default_value = (*color, 1)
            b.inputs["Emission Strength"].default_value = emit
        _mat[key] = m
    return _mat[key]


def _unit(kind, material, sides=0):
    """One unit mesh per (shape, material), shared by all objects that use it."""
    key = (kind, material.name, sides)
    if key not in _mesh:
        bm = bmesh.new()
        if kind == "box":
            bmesh.ops.create_cube(bm, size=1)
        elif kind == "ball":
            bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1)
        else:
            bmesh.ops.create_cone(bm, cap_ends=True, segments=sides, radius1=1, radius2=1, depth=1)
        me = bpy.data.meshes.new(f"{kind}{len(_mesh)}")
        bm.to_mesh(me)
        bm.free()
        if kind == "ball" or sides > 10:
            for p in me.polygons:
                p.use_smooth = True
        me.materials.append(material)
        _mesh[key] = me
    return _mesh[key]


def add(obj, parent=None):
    """Link an object into the scene and give it a unique pass_index.
    To make several objects count as one (no lines between them), copy one pass_index to the others."""
    if obj.name not in bpy.context.scene.collection.objects:
        bpy.context.scene.collection.objects.link(obj)
    _count[0] += 1
    obj.pass_index = _count[0]
    if parent:
        obj.parent = parent
    return obj


def box(lo, hi, material, parent=None):
    lo, hi = Vector(lo), Vector(hi)
    o = bpy.data.objects.new("box", _unit("box", material))
    o.location, o.scale = (lo + hi) / 2, hi - lo
    return add(o, parent)


def ball(center, r, material, parent=None):
    o = bpy.data.objects.new("ball", _unit("ball", material))
    o.location = center
    o.scale = (r, r, r) if isinstance(r, (int, float)) else r
    return add(o, parent)


def cyl(center, r, h, material, sides=16, parent=None):
    o = bpy.data.objects.new("cyl", _unit("cyl", material, sides))
    o.location, o.scale = center, (r, r, h)
    return add(o, parent)


def strut(p1, p2, thick, material, parent=None):
    """A square bar between two points."""
    p1, p2 = Vector(p1), Vector(p2)
    o = bpy.data.objects.new("strut", _unit("box", material))
    o.location = (p1 + p2) / 2
    o.rotation_euler = (p2 - p1).to_track_quat("Z", "Y").to_euler()
    o.scale = (thick, thick, (p2 - p1).length)
    return add(o, parent)


def lathe(profile, material, segments=48, parent=None):
    """Revolve a profile [(radius, z), ...] (bottom to top or any order) around the Z axis."""
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        if r <= 1e-6:
            rings.append([bm.verts.new((0, 0, z))])
        else:
            rings.append([bm.verts.new((r * math.cos(math.tau * i / segments), r * math.sin(math.tau * i / segments), z))
                          for i in range(segments)])
    for a, b in zip(rings[:-1], rings[1:]):
        for i in range(segments):
            j = (i + 1) % segments
            if len(a) == 1 and len(b) == 1:
                continue
            if len(a) == 1:
                bm.faces.new((a[0], b[j], b[i]))
            elif len(b) == 1:
                bm.faces.new((a[i], a[j], b[0]))
            else:
                bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("lathe")
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    me.materials.append(material)
    return add(bpy.data.objects.new("lathe", me), parent)


def set_power(material, k):
    """Scale the glow of a material made by PhotoCamera (layer, wrap) or mat(emit=...): 0 = off, 1 = as built."""
    b = material.node_tree.nodes["Principled BSDF"]
    if "gain" not in material:
        material["gain"] = b.inputs["Emission Strength"].default_value
    b.inputs["Emission Strength"].default_value = material["gain"] * k


def smooth(x):
    x = min(max(x, 0.0), 1.0)
    return x * x * (3 - 2 * x)


class Switch:
    """Lights that come on one by one, in an order you choose (bulbs climbing a tree, a hall's downlights
    spreading out from it). Built 3D scenes only; for lights painted in a projected photo see PhotoCamera.lamp.

    Every light has a key in 0..1, the moment it comes on while `front` (set each frame with `set`) sweeps
    from 0 to 1 and on. Emissive materials are gated in the shader, per object, so one shared material can
    hold hundreds of lights:
      - `gate(material)`: the key is the object's colour (red channel); give each object its key with
        `key(obj, k)`, computed in Python in any order (`outward` spreads them from a centre, jittered).
      - `gate(material, helix=(centre, height, a0, gamma[, turns]))`: the key is the object's height above
        `centre` as a fraction of `height`, tilted by gamma times its angle off a helix starting at angle `a0`
        that winds `turns` times (default 1) from bottom to top. Turn the camera that far round the centre
        while front goes 0 -> 1, starting at a0, and the band that comes on climbs bottom to top always on
        the side facing the camera. Half a turn (0.5) is calmer to watch than a full one.
    Blender lights (spots, areas, points) are gated in Python with `light(data, key)`.
    A light flashes briefly as it comes on (flash), over `width` of front.
    A lit point light reads on the grid as a * only if it is glossy: `gloss=S` makes it glossy when on
    (specular = emission strength / S), since the converter's * comes from the gloss pass, not brightness.
    """

    def __init__(self, width=0.03, flash=3.0):
        self.width, self.flash = width, flash
        self.nodes, self.lights = [], []

    @staticmethod
    def key(obj, k):
        obj.color = (k, 0.0, 0.0, 1.0)

    @staticmethod
    def outward(x, y, centre, reach, jitter, rng):
        """Key that grows with the distance from centre (reached at `reach` m), plus a random share `jitter`."""
        return (1 - jitter) * min(math.hypot(x - centre[0], y - centre[1]) / reach, 1.0) + jitter * rng.random()

    def gate(self, material, helix=None, gloss=None):
        n, link = material.node_tree.nodes, material.node_tree.links.new
        bsdf = n["Principled BSDF"]
        inp = bsdf.inputs["Emission Strength"]
        if inp.links:
            strength = inp.links[0].from_socket
        else:
            v = n.new("ShaderNodeValue")
            v.outputs[0].default_value = inp.default_value
            strength = v.outputs[0]

        def M(kind, a, b):
            k = n.new("ShaderNodeMath")
            k.operation = kind
            for i, x in enumerate((a, b)):
                if isinstance(x, (int, float)):
                    k.inputs[i].default_value = x
                else:
                    link(x, k.inputs[i])
            return k.outputs[0]

        info = n.new("ShaderNodeObjectInfo")
        if helix:
            centre, height, a0, gamma = helix[:4]
            turns = helix[4] if len(helix) > 4 else 1.0
            rel = n.new("ShaderNodeVectorMath")
            rel.operation = "SUBTRACT"
            link(info.outputs["Location"], rel.inputs[0])
            rel.inputs[1].default_value = tuple(centre)
            xyz = n.new("ShaderNodeSeparateXYZ")
            link(rel.outputs[0], xyz.inputs[0])
            ang = M("ARCTAN2", xyz.outputs["Y"], xyz.outputs["X"])
            a = M("FRACT", M("ADD", M("DIVIDE", M("SUBTRACT", ang, a0), math.tau), 1.0), 0.0)
            zf = M("MINIMUM", M("MAXIMUM", M("DIVIDE", xyz.outputs["Z"], height), 0.0), 1.0)
            if turns != 1.0:
                zf_turn = M("MULTIPLY", zf, turns)       # where the helix is at this height, in turns
            else:
                zf_turn = zf
            off = M("SUBTRACT", a, zf_turn)             # angle off the helix at this height, wrapped to -0.5..0.5
            off = M("SUBTRACT", off, M("FLOOR", M("ADD", off, 0.5), 0.0))
            if turns != 1.0:
                off = M("DIVIDE", off, turns)           # in units of the whole climb, like zf
            key = M("MINIMUM", M("MAXIMUM", M("ADD", zf, M("MULTIPLY", off, gamma)), 0.0), 1.0)
        else:
            sep = n.new("ShaderNodeSeparateColor")
            link(info.outputs["Color"], sep.inputs[0])
            key = sep.outputs[0]
        front = n.new("ShaderNodeValue")
        front.outputs[0].default_value = 0.0
        self.nodes.append(front)
        on = M("MINIMUM", M("MAXIMUM", M("DIVIDE", M("SUBTRACT", front.outputs[0], key), self.width), 0.0), 1.0)
        flash = M("ADD", on, M("MULTIPLY", M("MULTIPLY", on, M("SUBTRACT", 1.0, on)), self.flash))
        link(M("MULTIPLY", strength, flash), inp)
        if gloss:
            link(on, bsdf.inputs["Metallic"])
            link(M("SUBTRACT", 0.8, M("MULTIPLY", on, 0.65)), bsdf.inputs["Roughness"])
            link(M("MULTIPLY", on, M("DIVIDE", strength, float(gloss))), bsdf.inputs["Specular IOR Level"])

    def light(self, data, key, width=None):
        """Gate a Blender light: its energy as built is the 'on' energy."""
        self.lights.append((data, data.energy, key, width or self.width))
        data.energy = 0.0

    def set(self, front):
        for node in self.nodes:
            node.outputs[0].default_value = front
        for data, energy, key, w in self.lights:
            data.energy = energy * smooth((front - key) / w)


def setup_render(scene, render, samples=0):
    """Cycles on CPU, multilayer EXR with the passes the converter reads. `render` is the RENDER dict."""
    r = scene.render
    r.engine = "CYCLES"
    r.resolution_x = render["cols"] * render["sub"][0]
    r.resolution_y = render["rows"] * render["sub"][1]
    r.resolution_percentage = 100
    r.film_transparent = True                           # alpha = where something exists
    r.use_persistent_data = True
    c = scene.cycles
    c.device, c.samples = "CPU", samples or render.get("samples", 8)
    c.use_denoising = c.use_adaptive_sampling = False
    c.sample_clamp_indirect = 4.0
    c.max_bounces = 3
    try:
        r.image_settings.media_type = "MULTI_LAYER_IMAGE"
    except (AttributeError, TypeError):
        pass
    r.image_settings.file_format = "OPEN_EXR_MULTILAYER"
    r.image_settings.color_depth = "32"
    vl = scene.view_layers[0]
    vl.use_pass_object_index = vl.use_pass_z = vl.use_pass_normal = vl.use_pass_glossy_direct = True


class Edited:
    """The camera path of the studio (RENDER["camera"], see campath.py) on top of the camera that `update` placed.
    `at` is told the frame before `update` runs; `put` moves the camera, `back` leaves it as `update` had it."""

    def __init__(self):
        self.edit, self.kept = campath.NONE, None

    def at(self, keys, t, render):
        self.edit = campath.at(keys or [], t, render["frames"] / render["fps"] if render.get("loop") else 0.0)

    def put(self, cam):
        if self.edit[:3] == campath.NONE[:3] or self.kept:
            return
        d, m = cam.data, cam.matrix_world.copy()
        held = [c for c in cam.constraints if not c.mute]
        self.kept = (cam, m, cam.location.copy(), cam.rotation_mode, cam.rotation_euler.copy(), cam.rotation_quaternion.copy(),
                     tuple(cam.rotation_axis_angle), cam.scale.copy(), d.lens, d.shift_x, d.shift_y, held)
        size = (d.sensor_height if d.sensor_fit == "VERTICAL" else d.sensor_width) / d.lens
        eye, quat = campath.moved(m.translation, m.to_quaternion(), (d.shift_x * size, d.shift_y * size, -1.0), self.edit)
        for c in held:
            c.mute = True
        new = Quaternion(quat).to_matrix().to_4x4()
        new.translation = eye
        cam.matrix_world = new
        zoom = self.edit[2]                             # about the middle of the picture, so the shift grows with it
        d.lens, d.shift_x, d.shift_y = d.lens * zoom, d.shift_x * zoom, d.shift_y * zoom

    def back(self):
        if not self.kept:
            return
        cam, m, loc, mode, euler, quat, axis, scale, lens, sx, sy, held = self.kept
        self.kept = None
        cam.matrix_world = m
        cam.location, cam.rotation_mode, cam.rotation_euler, cam.rotation_quaternion = loc, mode, euler, quat
        cam.rotation_axis_angle, cam.scale = axis, scale
        cam.data.lens, cam.data.shift_x, cam.data.shift_y = lens, sx, sy
        for c in held:
            c.mute = False


edited = Edited()


def project(scene, cam, p):
    """World point -> [x, y, depth]; x, y in 0..1 from the top left; depth <= 0 is behind the camera."""
    here = cam == scene.camera and not edited.kept     # asked from inside `update`: look through the edited camera
    if here:
        edited.put(cam)
    v = world_to_camera_view(scene, cam, Vector(p))
    if here:
        edited.back()
    return [round(v.x, 5), round(1 - v.y, 5), round(v.z, 4)]


def render_all(scene, out, render, update, only=""):
    """Call update(f, t) for every frame, render the wanted ones, and write meta.json.
    update may return a dict (or a function returning one) of screen-space extras for the converter:
    {"lines": [[[x, y, depth], ...], ...], "<emitter>": {...}}.
    render["camera"], written by the studio, moves the camera away from where update put it (campath.py)."""
    wrong = campath.wrong(render.get("camera") or [], render["frames"] / render["fps"])
    if wrong:
        raise ValueError(f"RENDER camera: {wrong}")
    out = Path(out).resolve()
    out.mkdir(parents=True, exist_ok=True)
    total = render["frames"]
    if only.startswith("every:"):                       # previz: every Nth frame
        frames = list(range(1, total + 1, int(only[6:])))
    else:
        frames = [int(v) for v in only.split(",")] if only else list(range(1, total + 1))
    per = {}
    for f in range(1, total + 1):                       # extras are written for all frames (cheap without rendering)
        t = (f - 1) / render["fps"]
        edited.at(render.get("camera"), t, render)
        info = update(f, t)
        bpy.context.view_layer.update()
        edited.put(scene.camera)
        bpy.context.view_layer.update()
        per[f] = (info() if callable(info) else info) or {}
        if f in frames:
            scene.render.filepath = str(out / f"{f:04d}.exr")
            bpy.ops.render.render(write_still=True)
        edited.back()
    (out / "meta.json").write_text(json.dumps({"render": render, "per_frame": per}))
    print("done", len(frames), "frames ->", out)


class PhotoCamera:
    """The camera that took the photo, as measured in analysis.md. Level camera (no pitch, no roll).

    World: the camera sits at (0, 0, eye_height) looking along +Y; X is right, Z is up; units are metres.
    Photo pixel (px, py), y down, points along ((px - cx) / f, 1, (horizon_y - py) / f).
    """

    def __init__(self, image_path, focal_px, cx, horizon_y, eye_height):
        self.image = bpy.data.images.load(str(image_path))
        self.image.colorspace_settings.name = "Non-Color"   # use the photo's values as they are
        self.w, self.h = self.image.size
        self.back = None                                # copy of the photo with rebuilt objects cut out (see cut)
        self.waves = []
        self.lamps = []                                 # [(point, radius, [value nodes])], see lamp()
        self.f, self.cx, self.hy = float(focal_px), float(cx), float(horizon_y)
        self.eye = Vector((0, 0, eye_height))

    def ray(self, px, py):
        return Vector(((px - self.cx) / self.f, 1.0, (self.hy - py) / self.f))

    def at(self, px, py, depth):
        """The point `depth` metres ahead along the pixel's line of sight."""
        return self.eye + self.ray(px, py) * depth

    def on(self, px, py, point, normal):
        """Where the pixel's line of sight meets the plane through `point` with `normal`."""
        r, n = self.ray(px, py), Vector(normal)
        return self.eye + r * ((Vector(point) - self.eye).dot(n) / r.dot(n))

    def plane_depth(self, px, py, point, normal):
        """How far ahead (metres along +Y) the plane is at this pixel. An object placed at a pixel must be
        nearer than the wall behind it, or the wall hides it."""
        return self.on(px, py, point, normal).y

    def ground(self, px, py):
        """Where the pixel's line of sight meets the ground (py must be below the horizon)."""
        return self.on(px, py, (0, 0, 0), (0, 0, 1))

    def cut(self, x0, y0, x1, y1, ellipse=False, darken=0.3, fill="mean"):
        """Paint over a photo region in the copy used by `layer` (the original stays for `wrap`).
        Use it for everything you rebuild as a 3D object, so the wall behind it does not carry a painted
        ghost of the object once the camera moves. The fill is the mean color just outside the region, times
        `darken`. Once the camera moves, the filled region shows beside the object, so a dark fill on lit ground
        or a lit wall reads as a black box: use darken ~1 there. Keep it low only for glowing objects, whose
        surroundings are bright from their own glow.
        fill="rows": fill each row by blending from the color just left of the region to the color just right
        of it, shifted so it also meets the row above (left, right and top edges all join), with a little grain. Use it to remove a mark from ground or a wall: a flat fill, or texture
        copied from elsewhere, stays visible as a box on the character grid.
        fill="above": copy the rows just above the region, flipped, at the ring's brightness."""
        if self.back is None:
            self.back = self.image.copy()
            self.back.colorspace_settings.name = "Non-Color"
        px = np.empty(self.w * self.h * 4, np.float32)
        self.back.pixels.foreach_get(px)
        px = px.reshape(self.h, self.w, 4)[::-1]        # row 0 = top of the photo
        x0, y0, x1, y1 = (int(round(v)) for v in (max(x0, 0), max(y0, 0), min(x1, self.w), min(y1, self.h)))
        m = 8
        outer = px[max(y0 - m, 0):y1 + m, max(x0 - m, 0):x1 + m, :3]
        ring = (outer.sum((0, 1)) - px[y0:y1, x0:x1, :3].sum((0, 1))) / max(outer.shape[0] * outer.shape[1] - (y1 - y0) * (x1 - x0), 1)
        yy, xx = np.mgrid[y0:y1, x0:x1]
        inside = (((xx - (x0 + x1) / 2) / max((x1 - x0) / 2, 1)) ** 2 + ((yy - (y0 + y1) / 2) / max((y1 - y0) / 2, 1)) ** 2 <= 1) \
            if ellipse else np.ones(yy.shape, bool)
        if fill == "rows" and x0 >= 6 and x1 + 6 <= self.w:   # each row: blend from the color left of the region to the right
            left, right = px[y0:y1, x0 - 6:x0, :3].mean(1), px[y0:y1, x1:x1 + 6, :3].mean(1)
            kern = np.ones(15) / 15                     # smooth the side colors down the rows, or every row differs: streaks
            left = np.stack([np.convolve(np.pad(left[:, c], 7, mode="edge"), kern, "valid") for c in range(3)], 1)
            right = np.stack([np.convolve(np.pad(right[:, c], 7, mode="edge"), kern, "valid") for c in range(3)], 1)
            k = np.linspace(0, 1, x1 - x0)[None, :, None]
            band = left[:, None] * (1 - k) + right[:, None] * k
            if y0 >= 3:                                 # also meet the row above: add the top edge's offset from the
                top = px[y0 - 3:y0, x0:x1, :3].mean(0)  # side blend (zero at the corners), so all three sides join
                top = np.stack([np.convolve(np.pad(top[:, c], 7, mode="edge"), kern, "valid") for c in range(3)], 1)
                band = band + (top - band[0])[None]
            if y0 - (y1 - y0) >= 0:                     # and the fine grain of the rows above, flipped: a smooth fill
                band = band + self._detail(px[y0 - (y1 - y0):y0, x0:x1, :3][::-1])   # next to grain reads as an edge
            band *= 1 + 0.10 * (self._blotches(band.shape[0], band.shape[1], 5) - 0.5)
            px[y0:y1, x0:x1, :3][inside] = (band * darken)[inside]
        elif fill == "above" and y0 - (y1 - y0) >= 0:
            src = px[y0 - (y1 - y0):y0, x0:x1, :3][::-1]
            src = src * (ring / np.maximum(src.reshape(-1, 3).mean(0), 1e-4))   # texture from above, brightness of the ring
            px[y0:y1, x0:x1, :3][inside] = (src * darken)[inside]
        else:
            px[y0:y1, x0:x1, :3][inside] = ring * darken
        self.back.pixels.foreach_set(px[::-1].ravel())
        self.back.update()
        self.back.pack()

    @staticmethod
    def _detail(a, k=6, limit=0.08):
        """Fine texture of an image block (it minus its box blur), clipped: grain without the large shapes."""
        def box(x, axis):
            pad = [(0, 0)] * x.ndim
            pad[axis] = (k + 1, k)
            c = np.cumsum(np.pad(x, pad, mode="edge"), axis)
            n = x.shape[axis]
            return (np.take(c, range(2 * k + 1, 2 * k + 1 + n), axis) - np.take(c, range(0, n), axis)) / (2 * k + 1)
        return np.clip(a - box(box(a, 0), 1), -limit, limit)

    @staticmethod
    def _blotches(rows, cols, seed, size=14):
        """Soft random 0..1 blotches about `size` pixels across (bilinear upsampled noise)."""
        g = np.random.default_rng(seed).random((rows // size + 2, cols // size + 2))
        yi, xi = np.arange(rows) / size, np.arange(cols) / size
        y0, x0 = yi.astype(int), xi.astype(int)
        fy, fx = (yi - y0)[:, None], (xi - x0)[None, :]
        a, b = g[y0][:, x0], g[y0][:, x0 + 1]
        c, d = g[y0 + 1][:, x0], g[y0 + 1][:, x0 + 1]
        return ((a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy)[..., None]

    def _extended(self, image, rows):
        """The photo with `rows` made-up rows of ground below it. No photo content is copied there (a copy
        repeats bikes, cans and patches upside down, and its seams read as boxes on the character grid):
        each column starts at the photo's own bottom color and fades within about 150 rows into a widely
        smoothed mean of the bottom band, with a little grain."""
        key = (image.name, rows)
        if getattr(self, "_ext", None) and self._ext[0] == key:
            return self._ext[1]
        w, h = self.w, self.h
        px = np.empty(w * h * 4, np.float32)
        image.pixels.foreach_get(px)
        px = px.reshape(h, w, 4)[::-1]                  # row 0 = top
        def smooth_cols(a, k):
            pad = np.pad(a, ((k, k), (0, 0)), mode="edge")
            c = np.cumsum(pad, 0)
            return (c[2 * k:] - np.vstack([np.zeros((1, a.shape[1])), c[:-2 * k - 1]]))[:w] / (2 * k + 1)
        near = smooth_cols(px[h - 12:h, :, :3].mean(0), 10)
        far = smooth_cols(px[h - 12:h, :, :3].mean(0), 120)     # same rows, wider: keeps the edge's brightness (a
        k = np.clip(np.arange(rows) / 150.0, 0, 1)[:, None, None]   # brighter fill crosses the converter's floor
        k = k * k * (3 - 2 * k)                                       # and the edge reads as a line)
        made = near[None] * (1 - k) + far[None] * k
        made *= 1 + 0.12 * (self._blotches(rows, w, 3) - 0.5)       # grain at about the size of a character cell
        out = np.concatenate([px, np.concatenate([made, np.ones((rows, w, 1))], 2)], 0).astype(np.float32)
        ext = bpy.data.images.new(f"{image.name}-below", w, h + rows, float_buffer=True)
        ext.colorspace_settings.name = "Non-Color"
        ext.pixels.foreach_set(out[::-1].ravel())
        ext.pack()
        self._ext = (key, ext)
        return ext

    def _glow(self, image, vector, fallback, gain, wave, lamps=None, below=0):
        m = bpy.data.materials.new("photo")
        m.use_nodes = True
        n, link = m.node_tree.nodes, m.node_tree.links.new
        bsdf = n["Principled BSDF"]
        bsdf.inputs["Base Color"].default_value = (0.02, 0.02, 0.025, 1)

        def op(kind, a, b, c=None):
            k = n.new("ShaderNodeMath")
            k.operation = kind
            for i, v in enumerate((a, b, c)):
                if v is None:
                    continue
                if isinstance(v, (int, float)):
                    k.inputs[i].default_value = v
                else:
                    link(v, k.inputs[i])
            return k.outputs[0]

        pos = n.new("ShaderNodeSeparateXYZ")
        link(n.new("ShaderNodeNewGeometry").outputs["Position"], pos.inputs[0])
        tex = n.new("ShaderNodeTexImage")
        tex.image, tex.extension = image, "CLIP"
        if vector == "uv":
            src = n.new("ShaderNodeSeparateXYZ")
            link(n.new("ShaderNodeTexCoord").outputs["UV"], src.inputs[0])
            uu, vv = src.outputs["X"], src.outputs["Y"]
            link(n.new("ShaderNodeTexCoord").outputs["UV"], tex.inputs["Vector"])
        else:
            right = op("DIVIDE", pos.outputs["X"], pos.outputs["Y"])
            up = op("DIVIDE", op("SUBTRACT", pos.outputs["Z"], self.eye.z), pos.outputs["Y"])
            uu = op("MULTIPLY_ADD", right, self.f / self.w, self.cx / self.w)
            vv = op("MULTIPLY_ADD", up, self.f / self.h, 1 - self.hy / self.h)
            if below:                                   # sample the photo extended downward by `below` made-up rows
                tex.image = self._extended(image, below)
                vv = op("MULTIPLY_ADD", vv, self.h / (self.h + below), below / (self.h + below))
            uv = n.new("ShaderNodeCombineXYZ")
            link(uu, uv.inputs[0])
            link(vv, uv.inputs[1])
            link(uv.outputs[0], tex.inputs["Vector"])
        inside = op("MULTIPLY", op("MULTIPLY", op("GREATER_THAN", uu, 0.0), op("LESS_THAN", uu, 1.0)),
                    op("MULTIPLY", op("GREATER_THAN", vv, 0.0), op("LESS_THAN", vv, 1.0)))
        mix = n.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        link(inside, mix.inputs[0])
        mix.inputs[6].default_value = (*fallback, 1)
        link(tex.outputs["Color"], mix.inputs[7])
        link(mix.outputs[2], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = gain
        if wave is not None:                            # lit only where Y < wave front; `wave` = (dim level, softness in m)
            dim, soft = wave
            front = n.new("ShaderNodeValue")
            front.outputs[0].default_value = 1e6
            self.waves.append(front)
            k = n.new("ShaderNodeClamp")
            link(op("DIVIDE", op("SUBTRACT", front.outputs[0], pos.outputs["Y"]), soft), k.inputs[0])
            link(op("MULTIPLY", op("MULTIPLY_ADD", k.outputs[0], 1 - dim, dim), gain), bsdf.inputs["Emission Strength"])
        if lamps is not None:                           # lit by the lamps that are on; `lamps` = dim level when all are off
            total = 0.0
            for point, radius, nodes in self.lamps:
                level = n.new("ShaderNodeValue")
                level.outputs[0].default_value = 1.0
                nodes.append(level)
                d = n.new("ShaderNodeVectorMath")
                d.operation = "DISTANCE"
                link(n.new("ShaderNodeNewGeometry").outputs["Position"], d.inputs[0])
                d.inputs[1].default_value = point
                near = n.new("ShaderNodeClamp")         # 1 within 40% of the radius, fading to 0 at the radius
                link(op("DIVIDE", op("SUBTRACT", radius, d.outputs["Value"]), 0.6 * radius), near.inputs[0])
                total = op("MULTIPLY_ADD", near.outputs[0], level.outputs[0], total)
            k = n.new("ShaderNodeClamp")
            if not isinstance(total, float):
                link(total, k.inputs[0])
            link(op("MULTIPLY", op("MULTIPLY_ADD", k.outputs[0], 1 - lamps, lamps), gain), bsdf.inputs["Emission Strength"])
        return m

    def lamp(self, point, radius):
        """Declare a light source at a 3D point that lights photo surfaces within `radius` metres.
        Declare every lamp before making layers with `lamps=`. Returns its index for set_lamp."""
        self.lamps.append((tuple(point), float(radius), []))
        return len(self.lamps) - 1

    def set_lamp(self, index, k):
        """Switch a lamp: 0 = off, 1 = on. Surfaces lit by no lamp stay at the dim level."""
        for node in self.lamps[index][2]:
            node.outputs[0].default_value = k

    def set_wave(self, y):
        """Move the light front of every `wave` material: surfaces nearer than y (metres ahead) are lit."""
        for node in self.waves:
            node.outputs[0].default_value = y

    def material(self, fallback=(0.05, 0.04, 0.04), gain=2.6, wave=None, lamps=None, below=0):
        """Glows with the photo's color at the pixel each surface point was seen through (projection from
        the photo's viewpoint; for things that do not move). Outside the photo it uses `fallback`.
        below=N (pixels): past the photo's bottom edge, N made-up rows of ground continue the photo's bottom
        colors instead of the fallback (see _extended). Use it on the ground when a tall frame looks below what the photo shows."""
        return self._glow(self.back or self.image, "world", fallback, gain, wave, lamps, below)

    def layer(self, pixels, point, normal, fallback=(0.05, 0.04, 0.04), gain=2.6, wave=None, lamps=None, below=0):
        """Stand a polygon of the photo (pixel corners, in order) up on a plane and project the photo onto it.
        Call `cut` for rebuilt objects before making layers. Pixel corners may lie outside the photo."""
        me = bpy.data.meshes.new("layer")
        me.from_pydata([self.on(px, py, point, normal) for px, py in pixels], [], [list(range(len(pixels)))])
        me.materials.append(self.material(fallback, gain, wave, lamps, below))
        return add(bpy.data.objects.new("layer", me))

    def wrap(self, obj, fallback=(0.05, 0.04, 0.04), gain=2.6):
        """Stick the photo onto a 3D object that will move (a lantern that sways): the projection is baked
        into UVs at the object's current pose, so the picture travels with it. Returns the material
        (one per object; dim it with set_power)."""
        bpy.context.view_layer.update()
        me = obj.data.copy()
        obj.data = me
        uv = me.uv_layers.new(name="photo")
        mw = obj.matrix_world
        for loop in me.loops:
            p = mw @ me.vertices[loop.vertex_index].co
            y = max(p.y, 1e-3)
            uv.data[loop.index].uv = ((self.cx + self.f * p.x / y) / self.w,
                                      1 - (self.hy - self.f * (p.z - self.eye.z) / y) / self.h)
        m = self._glow(self.image, "uv", fallback, gain, None)
        me.materials.clear()
        me.materials.append(m)
        return m

    def camera(self, scene):
        """A Blender camera at the photo's viewpoint with the photo's horizontal field of view."""
        cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
        cam.data.sensor_fit, cam.data.sensor_width = "HORIZONTAL", 36.0
        cam.data.lens = 36.0 * self.f / self.w
        cam.data.clip_end = 1000
        cam.location = self.eye
        cam.rotation_euler = Vector((0, 1, 0)).to_track_quat("-Z", "Y").to_euler()
        scene.collection.objects.link(cam)
        scene.camera = cam
        return cam

    def check(self, scene, cam, out, samples=24, exposure=-1.4):
        """Render one still with the photo's exact framing -> <out>/check.png. Call after posing t = 0.
        Blender's shift is in units of the sensor-fit dimension (the width here)."""
        r = scene.render
        r.engine, r.resolution_x, r.resolution_y, r.film_transparent = "CYCLES", self.w, self.h, False
        r.resolution_percentage = 100
        scene.cycles.device, scene.cycles.samples, scene.cycles.use_denoising = "CPU", samples, False
        cam.data.shift_y = (self.hy - self.h / 2) / self.w
        cam.data.shift_x = -(self.cx - self.w / 2) / self.w
        scene.view_settings.view_transform = "Standard"
        scene.view_settings.exposure = exposure         # the glow gain is tuned for ASCII; bring it back to photo level
        r.image_settings.file_format = "PNG"
        r.filepath = str(Path(out).resolve() / "check.png")
        bpy.ops.render.render(write_still=True)
        print("check ->", r.filepath)
