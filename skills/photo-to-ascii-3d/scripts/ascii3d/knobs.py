"""Which numbers of a scene can be turned after the render, and the fingerprint of everything else.

instant  the converter reads it (meta.json): no new Blender render needed
rebuild  a constant of the scene itself: needs a new render
"""
import ast
import hashlib
import json
import sys

INSTANT = {"exposure", "gamma", "floor", "saturation", "edge_min", "crease_min", "crease", "gap", "gap_rel", "glint_at",
           "fog", "dust", "reveal", "fade_out", "trail", "glow", "glow_size"}
OVERLAYS = {"emitters", "lines", "dust_color"}          # their numbers are instant too
WHOLE = {"dust", "n"}                                   # counts: the converter needs whole numbers


def kind(target):
    name, *path = target.split(".")
    if not path or name != "RENDER" and len(path) == 1 and path[0].isdigit():     # GLOW, or one part of COLOUR = (r, g, b)
        return "rebuild"
    if name == "RENDER" and (len(path) == 1 and path[0] in INSTANT or len(path) > 1 and path[0] in OVERLAYS):
        return "instant"
    raise ValueError(f"{target} cannot be a knob (only converter values of RENDER and top-level constants can)")


def tidy(target, value):
    return int(round(value)) if target.split(".")[-1] in WHOLE else value


def _walk(render, target):
    """-> (container, key) of the value, or (None, None) when the way there does not exist."""
    path = target.split(".")[1:]
    at = render
    for i, step in enumerate(path):
        last = i == len(path) - 1
        if isinstance(at, list) and step.isdigit() and int(step) < len(at):
            step = int(step)
        elif not isinstance(at, dict) or not (last or step in at):
            return None, None
        if last:
            return at, step
        at = at[step]


def get(render, target):
    box, key = _walk(render, target)
    return None if box is None else box[key] if isinstance(box, list) else box.get(key)


def put(render, target, value):
    """Set the value in place; False when the path does not exist in this render."""
    box, key = _walk(render, target)
    if box is None:
        return False
    box[key] = tidy(target, value)
    return True


def written(src):
    """The converter's values of RENDER as they stand in this code, or None when one of them is computed."""
    got = {}

    def take(key, value):
        if key in INSTANT | OVERLAYS:
            got[key] = json.loads(json.dumps(ast.literal_eval(value)))      # tuples become lists, as in meta.json
    try:
        for n in ast.walk(ast.parse(src)):
            for t in n.targets if isinstance(n, ast.Assign) else [n.target] if isinstance(n, (ast.AugAssign, ast.AnnAssign)) else []:
                names = [x.id for x in ast.walk(t) if isinstance(x, ast.Name)]
                if "RENDER" not in names:
                    continue
                if isinstance(n, ast.Assign) and isinstance(t, ast.Name) and isinstance(n.value, ast.Dict):
                    for k, v in zip(n.value.keys, n.value.values):
                        take(ast.literal_eval(k), v)
                elif isinstance(n, ast.Assign) and isinstance(t, ast.Subscript) and isinstance(t.value, ast.Name):
                    take(ast.literal_eval(t.slice), n.value)
                else:
                    return None
            if isinstance(n, ast.Call) and isinstance(n.func, ast.Attribute) and isinstance(n.func.value, ast.Name) and n.func.value.id == "RENDER" and n.func.attr in ("update", "setdefault", "pop"):
                return None
    except (ValueError, TypeError):
        return None
    return got


class _Blank(ast.NodeTransformer):
    """Drops what the converter alone reads, so changing it keeps the fingerprint."""

    def visit_Assign(self, n):
        t = n.targets[0]
        if isinstance(t, ast.Name) and t.id == "RENDER" and isinstance(n.value, ast.Dict):
            keep = [(k, v) for k, v in zip(n.value.keys, n.value.values)
                    if not (isinstance(k, ast.Constant) and k.value in INSTANT)]
            n.value.keys = [k for k, _ in keep]
            n.value.values = [self._numbers(v) if isinstance(k, ast.Constant) and k.value in OVERLAYS else v for k, v in keep]
        elif isinstance(t, ast.Subscript) and isinstance(t.value, ast.Name) and t.value.id == "RENDER" and isinstance(t.slice, ast.Constant):
            if t.slice.value in INSTANT:
                return ast.Pass()
            if t.slice.value in OVERLAYS:
                n.value = self._numbers(n.value)
        return n

    def _numbers(self, node):
        class Zero(ast.NodeTransformer):
            def visit_Constant(self, c):
                return ast.Constant(0) if type(c.value) in (int, float) else c

            def visit_UnaryOp(self, u):
                return self.visit(u.operand) if isinstance(u.operand, ast.Constant) else self.generic_visit(u)
        return Zero().visit(node)


def fingerprint(src):
    """Changes when the scene changes, not when an instant value, a comment or the spacing does."""
    tree = _Blank().visit(ast.parse(src))
    return f"{sys.version_info[0]}.{sys.version_info[1]} {hashlib.sha256(ast.dump(tree).encode()).hexdigest()}"
