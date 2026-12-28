"""A Blender that stays open for the studio: it builds the scene once, then answers requests.

    blender -b -P live_hook.py -- SOURCE SCENE_PATH WORK_DIR

SOURCE holds the code to run (the scene with the values being tried; the scene file itself is not touched) and
SCENE_PATH is where that code lives, so relative paths in it keep working. One JSON request per stdin line, one
answer per stdout line starting with @@. Big answers are files in WORK_DIR. Ends when stdin closes.

    {"op": "space", "frame": F}   shapes, colours and places of everything that renders -> space.json + space.bin
    {"op": "pose", "frame": F}    only what moved -> pose.bin
    {"op": "extras", "frame": F, "camera": [keys]}     what `update` says about steam, pouring and wires at that frame
    {"op": "render", "frame": F, "camera": [keys of campath.py], "view": null | {"eye", "quat", "vfov"}, "cols", "rows", "cell", "sub", "samples",
     "hide": [object numbers]}    the passes the converter reads -> N.exr

The camera that "space" and "pose" tell is the one the scene's code places; the page lays the edited path over it.
"""
import json
import math
import sys
import time
import traceback
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

import scenekit

SOURCE, SCENE, WORK = (Path(p) for p in sys.argv[sys.argv.index("--") + 1:][:3])
SOLID = {"MESH", "CURVE", "SURFACE", "FONT", "META"}
MAX_TEXTURE = 2048
calls = {}                                              # object (its address: a scene may rename it later) -> lines of the scene that made it, innermost first
ready = {}                                              # what the scene handed to render_all


def answer(d):
    sys.__stdout__.write("@@" + json.dumps(d) + "\n")
    sys.__stdout__.flush()


# ---------------------------------------------------------------- the scene, with two functions replaced

_add = scenekit.add


def add(obj, *a, **k):
    got, at, f = _add(obj, *a, **k), [], sys._getframe(1)
    while f:
        if f.f_code.co_filename == str(SCENE):
            at.append(f.f_lineno)
        f = f.f_back
    calls[got.as_pointer()] = at
    return got


def render_all(scene, out, render, update, only=""):
    ready.update(scene=scene, render=render, update=update, aspect=(scene.render.pixel_aspect_x, scene.render.pixel_aspect_y))


scenekit.add, scenekit.render_all = add, render_all


def build():
    sys.argv = [str(SCENE), "--", "--out", str(WORK / "out")]
    exec(compile(SOURCE.read_text(encoding="utf-8"), str(SCENE), "exec"), {"__name__": "__main__", "__file__": str(SCENE)})
    if not ready:
        raise RuntimeError("the scene never called render_all")


def pose(frame, keys=None):
    """Put the scene at this frame -> the screen-space extras (or a function that makes them)."""
    t = (frame - 1) / ready["render"]["fps"]
    scenekit.edited.at(keys, t, ready["render"])
    info = ready["update"](frame, t)
    bpy.context.view_layer.update()
    return info


# ---------------------------------------------------------------- colours: a simple reading of the shader nodes

def value(sock, depth=0):
    """A number, or None when it depends on the place or the object."""
    if not sock.links:
        v = sock.default_value
        return float(v) if isinstance(v, (int, float)) else None
    n = sock.links[0].from_node
    if n.type == "VALUE":
        return n.outputs[0].default_value
    if n.type == "MATH" and depth < 12:
        a, b, c = [value(s, depth + 1) for s in (list(n.inputs) + [None] * 3)[:3] if s is not None] + [None] * (3 - len(n.inputs))
        if a is None or b is None:
            return None
        k = n.operation
        return (a + b if k == "ADD" else a - b if k == "SUBTRACT" else a * b if k == "MULTIPLY" else a / b if k == "DIVIDE" and b
                else min(a, b) if k == "MINIMUM" else max(a, b) if k == "MAXIMUM" else a * b + c if k == "MULTIPLY_ADD" and c is not None else None)
    return None


def colour(sock, depth=0):
    """(r, g, b) linear, or the image node whose picture is projected or wrapped onto the surface."""
    if not sock.links or depth > 12:
        v = sock.default_value
        return tuple(v[:3]) if hasattr(v, "__len__") else (v, v, v)
    n = sock.links[0].from_node
    if n.type == "TEX_IMAGE" and n.image:
        return n
    if n.type == "MIX" and n.data_type == "RGBA":
        k, a, b = value(n.inputs[0]), colour(n.inputs[6], depth + 1), colour(n.inputs[7], depth + 1)
        if k is not None and (k < 0.02 or k > 0.98 or not (isinstance(a, tuple) and isinstance(b, tuple))):
            return a if k < 0.5 else b
        if not isinstance(b, tuple):
            return b
        if not isinstance(a, tuple):
            return a
        k = 0.5 if k is None else k
        return tuple(x + (y - x) * k for x, y in zip(a, b))
    if n.type == "VALTORGB":
        e = n.color_ramp.elements
        return tuple(sum(x.color[i] for x in e) / len(e) for i in range(3))
    if n.type == "RGB":
        return tuple(n.outputs[0].default_value[:3])
    return (0.5, 0.5, 0.5)


pictures = []                                           # image names already written, by number


def look_of(m):
    """[r, g, b, glow, picture]: picture is -1, or the number of the photo the surface carries."""
    if m is None:
        return [0.5, 0.5, 0.5, 0.0, -1]
    b = m.node_tree and next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if not b:
        return [*m.diffuse_color[:3], 0.0, -1]
    base, emit, power = colour(b.inputs["Base Color"]), colour(b.inputs["Emission Color"]), value(b.inputs["Emission Strength"])
    glow = 1.0 if power is None else min(max(power, 0.0), 1.0)
    if not isinstance(emit, tuple) and glow > 0.02:
        base = emit
    elif isinstance(emit, tuple) and glow > 0.02 and (power is None or power > 1.0 or max(emit) * power > 2 * max(base if isinstance(base, tuple) else (1,))):
        base = emit
    else:
        glow = 0.0
    if isinstance(base, tuple):
        return [*base, glow, -1]
    if base.image.name not in pictures:
        pictures.append(base.image.name)
    return [0.5, 0.5, 0.5, 1.0, pictures.index(base.image.name)]


def projection(m, node):
    """How a photo material finds its place in the picture: [a, b, c, d, eye z] with u = a x/y + b and
    v = c (z - eye)/y + d, or None when it uses the mesh's own coordinates. Read back from scenekit's nodes."""
    link = node.inputs["Vector"].links
    if not link or link[0].from_node.type != "COMBXYZ":
        return None

    def line(sock):                                     # value = k * q + c, followed down to the DIVIDE by y
        n, k, c = sock.links[0].from_node, 1.0, 0.0
        while n.type == "MATH" and n.operation == "MULTIPLY_ADD":
            c += k * n.inputs[2].default_value
            k *= n.inputs[1].default_value
            n = n.inputs[0].links[0].from_node
        return n, k, c
    try:
        comb = link[0].from_node
        _, a, b = line(comb.inputs[0])
        n, c, d = line(comb.inputs[1])
        return [a, b, c, d, n.inputs[0].links[0].from_node.inputs[1].default_value]
    except (IndexError, AttributeError):
        return None


# ---------------------------------------------------------------- shapes

space = {"objects": [], "shapes": "", "materials": [], "sky": set()}


def solids():
    return [o for o in ready["scene"].objects if o.type in SOLID]


def surround():
    """-> (names of the far surroundings, the middle of the rest). Surroundings are a sky, wide ground, a backdrop or a
    moon: whatever reaches much farther out than all the rest. Nobody goes round those or wants to see them from
    outside, so they must not count for where to look or how far."""
    bpy.context.view_layer.update()
    objs = [o for o in solids() if not o.hide_render]
    if not objs:
        return set(), None
    c = np.array([[o.matrix_world @ Vector(v) for v in o.bound_box] for o in objs])
    lo, hi = c.min(1), c.max(1)
    core = np.median((lo + hi) / 2, 0)
    reach = np.maximum(np.abs(lo - core), np.abs(hi - core)).max(1)
    order = np.argsort(-reach)
    for k in range(1, len(objs)):                       # the k that reach farthest, against all others
        out, rest = order[:k], order[k:]
        near, far = lo[rest].min(0), hi[rest].max(0)
        shell = ((lo[out] <= near) & (hi[out] >= far)).all(1).any()              # one of them lies round the rest
        if reach[order[k - 1]] > (3 if shell else 6) * max(reach[order[k]], 1e-6):
            return {objs[i].name for i in out}, Vector((near + far) / 2)
    return set(), Vector((lo.min(0) + hi.max(0)) / 2)


def looks(names):
    got = []
    for n in names:
        m = bpy.data.materials.get(n)
        l = look_of(m)
        if n in space["sky"] and value(next((x for x in m.node_tree.nodes if x.type == "BSDF_PRINCIPLED"), None).inputs["Emission Strength"]) is None:
            l[:3] = [x * 0.08 for x in l[:3]]           # clouds or a glow painted on the sky: mostly dark, and what is in front must be seen
        got.append(l)
    return got


def fingerprint():
    """Changes when a mesh itself changes (moving objects do not change it)."""
    total = 0
    for me in {o.data.name: o.data for o in solids() if o.type == "MESH"}.values():
        co = np.empty(len(me.vertices) * 3, np.float32)
        me.vertices.foreach_get("co", co)
        total = (total * 31 + len(co) + int(np.abs(co).sum(dtype=np.float64) * 1e4) + int((co[::7] * 1e4).sum(dtype=np.float64))) % (1 << 52)
    return f"{total:x}"


def corners(me):
    """Triangles of a mesh, not indexed -> positions, normals, uv, material slot per triangle."""
    me.calc_loop_triangles()
    n = len(me.loop_triangles)
    loops, slots = np.empty(n * 3, np.int32), np.empty(n, np.int32)
    me.loop_triangles.foreach_get("loops", loops)
    me.loop_triangles.foreach_get("material_index", slots)
    vi, co = np.empty(len(me.loops), np.int32), np.empty(len(me.vertices) * 3, np.float32)
    me.loops.foreach_get("vertex_index", vi)
    me.vertices.foreach_get("co", co)
    no = np.empty(len(me.loops) * 3, np.float32)
    me.corner_normals.foreach_get("vector", no)
    uv = np.zeros((len(me.loops), 2), np.float32)
    if me.uv_layers.active:
        flat = uv.ravel()
        me.uv_layers.active.data.foreach_get("uv", flat)
        uv = flat.reshape(-1, 2)
    return co.reshape(-1, 3)[vi[loops]], no.reshape(-1, 3)[loops], uv[loops], slots


def make_space():
    """Objects that share a mesh are drawn together, so they are sorted by mesh; `draws` lists those runs."""
    graph = bpy.context.evaluated_depsgraph_get()
    byshape = {}
    for o in solids():
        plain = o.type == "MESH" and not o.modifiers and not (o.data.shape_keys)
        byshape.setdefault(("m", o.data.name) if plain else ("o", o.name), []).append(o)
    objects, draws, buffers, mats, first, boxes = [], [], [], {}, 0, []
    for key, objs in byshape.items():
        if key[0] == "m":
            me, held = objs[0].data, None
        else:
            held = objs[0].evaluated_get(graph)
            me = held.to_mesh()
        if me is None or not len(me.polygons):
            if held:
                held.to_mesh_clear()
            continue
        p, n, uv, slots = corners(me)
        order = np.argsort(slots, kind="stable")
        v = np.zeros(len(p), np.dtype([("p", "<f4", 3), ("n", "i1", 4), ("uv", "<f4", 2)]))
        pick = (order[:, None] * 3 + np.arange(3)).ravel()
        v["p"], v["uv"] = p[pick], uv[pick]
        v["n"][:, :3] = np.clip(np.rint(n[pick] * 127), -127, 127)
        for s in np.unique(slots):
            m = me.materials[min(s, len(me.materials) - 1)] if len(me.materials) else None
            name = m.name if m else ""
            mats.setdefault(name, len(mats))
            a, c = int(np.searchsorted(slots[order], s)), int((slots == s).sum())
            draws.append([first + a * 3, c * 3, mats[name], len(objects), len(objs)])
        boxes.append([*p.min(0).tolist(), *p.max(0).tolist(), len(objects), len(objs)])
        first += len(p)
        buffers.append(v.tobytes())
        objects += objs
        if held:
            held.to_mesh_clear()
    sky, _ = surround()
    space.update(objects=[o.name for o in objects], materials=list(mats),
                 sky={s.material.name for o in objects if o.name in sky for s in o.material_slots if s.material})
    seen, project = looks(mats), []
    for n, l in zip(mats, seen):                       # with its picture, a photo surface also needs the way onto it
        node = l[4] >= 0 and next(x for x in bpy.data.materials[n].node_tree.nodes if x.type == "TEX_IMAGE" and x.image and x.image.name == pictures[l[4]])
        project.append(projection(bpy.data.materials[n], node) if node else None)
    images = []
    for i, name in enumerate(pictures):
        im = bpy.data.images[name]
        w, h = im.size
        px = np.empty(w * h * 4, np.float32)
        im.pixels.foreach_get(px)
        k = max(1, math.ceil(max(w, h) / MAX_TEXTURE))
        small = (np.clip(px.reshape(h, w, 4)[::k, ::k, :3], 0, 1) * 255).astype(np.uint8)
        (WORK / f"picture{i}.rgb").write_bytes(small.tobytes())
        images.append([small.shape[1], small.shape[0]])
    cam = ready["scene"].camera
    (WORK / "space.bin").write_bytes(b"".join(buffers))
    head = {"shapes": fingerprint(), "vertices": first, "draws": draws, "boxes": boxes, "looks": seen, "projection": project, "pictures": images,
            "names": [o.name for o in objects], "calls": [calls.get(o.as_pointer(), []) for o in objects], "parts": [o.pass_index for o in objects],
            "sky": [i for i, o in enumerate(objects) if o.name in sky], "target": aim(cam)}
    (WORK / "space.json").write_text(json.dumps(head))


def aim(cam):
    """What the camera looks at: the first surface in the middle of its picture, else the point ahead that is nearest
    to the middle of the scene. The sky is no such surface."""
    eye, turn = cam.matrix_world.translation, cam.matrix_world.to_quaternion()
    ahead = turn @ Vector((0, 0, -1))
    sky, middle = surround()
    hit, at, _, _, what, _ = ready["scene"].ray_cast(bpy.context.evaluated_depsgraph_get(), eye + ahead * 0.05, ahead)
    if hit and what.name not in sky:
        return list(at)
    far = (middle - eye).dot(ahead) if middle else 0
    return list(eye + ahead * (far if far > 0.3 else 5))


def camera():
    cam, r = ready["scene"].camera, ready["render"]
    w, h = (r[n] * r["sub"][i] * ready["aspect"][i] for i, n in enumerate(("cols", "rows")))      # the picture as Blender frames it
    size = [r["cols"] * r["cell"][0], r["rows"] * r["cell"][1]]                                    # and as it is shown
    d = cam.data
    wide = d.sensor_fit == "HORIZONTAL" or (d.sensor_fit == "AUTO" and w >= h)
    reach = (d.sensor_height if d.sensor_fit == "VERTICAL" else d.sensor_width) / d.lens / 2
    half = reach * h / w if wide else reach             # tangent of half the vertical field of view
    m = cam.matrix_world
    return {"eye": list(m.translation), "quat": list(m.to_quaternion()), "tan": half, "shift": [d.shift_x * reach / half, d.shift_y * reach / half],
            "wide": w / h * size[1] / size[0], "size": size, "ortho": d.type == "ORTHO"}


def listed():
    """The objects in the order `space` was sent. (Looking names up one by one is slow: Blender searches a list.)"""
    by = {o.name: o for o in ready["scene"].objects}
    return [by[n] for n in space["objects"]]


def write_pose():
    """float32 3x4 matrix per object, then one byte per object: 1 = hidden."""
    objs = listed()
    a = np.array([o.matrix_world for o in objs], np.float32).reshape(-1, 4, 4)[:, :3] if objs else np.zeros((0, 3, 4), np.float32)
    (WORK / "pose.bin").write_bytes(a.tobytes() + bytes(1 if o.hide_render else 0 for o in objs))
    return {"camera": camera(), "looks": looks(space["materials"]), "shapes": fingerprint()}


# ---------------------------------------------------------------- pictures

shot = [0]


def render(q):
    scene, cam = ready["scene"], ready["scene"].camera
    info = pose(q["frame"], None if q.get("view") else q.get("camera"))
    if not q.get("view"):
        scenekit.edited.put(cam)
    r, d, view = scene.render, cam.data, q.get("view")
    keep = (cam.matrix_world.copy(), d.lens, d.shift_x, d.shift_y, d.sensor_fit, d.clip_start, d.type)
    objs = listed() if q.get("hide") else []
    hidden = [objs[i] for i in q.get("hide", []) if i < len(objs) and not objs[i].hide_render]
    try:
        for o in hidden:
            o.hide_render = True
        if view:
            cam.matrix_world = Matrix.LocRotScale(Vector(view["eye"]), Quaternion(view["quat"]), Vector((1, 1, 1)))
            d.type, d.sensor_fit, d.shift_x, d.shift_y = "PERSP", "VERTICAL", 0.0, 0.0
            d.lens, d.clip_start = d.sensor_height / (2 * view["tan"]), min(d.clip_start, 0.02)
        bpy.context.view_layer.update()
        extras = (info() if callable(info) else info if not view else {}) or {}
        r.resolution_x, r.resolution_y = q["cols"] * q["sub"][0], q["rows"] * q["sub"][1]
        # a character covers what it covers in the render, from every side: where `sub` has other proportions than `cell`, all is a little stretched
        ax, ay = (a * whole / now for a, whole, now in zip(ready["aspect"], ready["render"]["sub"], q["sub"]))
        r.pixel_aspect_x, r.pixel_aspect_y = ax / min(ax, ay), ay / min(ax, ay)
        scene.cycles.samples = q["samples"]
        shot[0] += 1
        path = WORK / f"{shot[0]}.exr"
        r.filepath = str(path)
        bpy.ops.render.render(write_still=True)
        return {"file": path.name, "extras": extras}
    finally:
        for o in hidden:
            o.hide_render = False
        cam.matrix_world, d.lens, d.shift_x, d.shift_y, d.sensor_fit, d.clip_start, d.type = keep
        scenekit.edited.back()


def extras(q):
    try:
        info = pose(q["frame"], q.get("camera"))
        scenekit.edited.put(ready["scene"].camera)
        bpy.context.view_layer.update()
        return {"extras": (info() if callable(info) else info) or {}}
    finally:
        scenekit.edited.back()


def path_of_camera(budget=2.5):
    """The camera over the whole piece, at 9 moments, then at those between them, as often as there is time.
    `dist`: how far away the thing in the middle of its picture is, null when nothing is there."""
    total, out, sky, t0 = ready["render"]["frames"], {}, None, time.time()
    for n in (8, 16, 32, 64, 128):
        todo = [f for f in (1 + round(i * (total - 1) / n) for i in range(n + 1)) if f not in out]
        if n > 8 and (time.time() - t0) * (1 + len(todo) / len(out)) > budget:
            break
        for f in dict.fromkeys(todo):
            pose(f)
            sky = surround()[0] if sky is None else sky
            c = camera()
            ahead = Quaternion(c["quat"]) @ Vector((2 * c["shift"][0] * c["tan"], 2 * c["shift"][1] * c["tan"], -1)).normalized()
            hit, at, _, _, what, _ = ready["scene"].ray_cast(bpy.context.evaluated_depsgraph_get(), Vector(c["eye"]) + ahead * 0.05, ahead)
            hit = hit and what.name not in sky
            out[f] = {"frame": f, **{k: [round(v, 5) for v in c[k]] for k in ("eye", "quat", "shift")}, "tan": round(c["tan"], 5),
                      "dist": round((at - Vector(c["eye"])).length, 3) if hit else None}
    return [out[f] for f in sorted(out)]


def handle(q):
    if q["op"] == "render":
        return render(q)
    if q["op"] == "extras":
        return extras(q)
    pose(q["frame"])
    if q["op"] == "space":
        make_space()
    return write_pose()


def main():
    try:
        build()
        answer({"ok": True, "path": path_of_camera(), "render": ready["render"]})
    except BaseException as e:
        traceback.print_exc()
        return answer({"ok": False, "error": f"{type(e).__name__}: {e}"})
    for line in sys.stdin:
        try:
            answer({"ok": True, **handle(json.loads(line))})
        except Exception as e:
            traceback.print_exc()
            answer({"ok": False, "error": f"{type(e).__name__}: {e}"})


main()
