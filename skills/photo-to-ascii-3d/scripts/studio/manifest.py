"""studio.json: what the agent wants the studio to show. `load` checks it and says exactly what is wrong."""
import json
from pathlib import Path

MAX_KNOBS, MAX_PARTS = 6, 40


class ManifestError(Exception):
    pass


def _need(ok, where, why):
    if not ok:
        raise ManifestError(f"{where}: {why}")


def _text(d, key, where):
    _need(isinstance(d.get(key), str) and d[key].strip(), f"{where}{key}", "a non-empty text is needed")
    return d[key]


def _num(v):
    return type(v) in (int, float) and abs(v) < 1e12


def _inside(root, value, where):
    _need(isinstance(value, str) and value, where, "a relative path is needed")
    p = (root / value).resolve()
    _need(p != root and p.is_relative_to(root), where, "must stay inside the folder of studio.json")
    return p


def load(path, text=None):
    """-> {title, scene, code, out (absolute paths), look, knobs, photo (path or None), parts}.
    text: read this instead of the file (a draft of it that lies elsewhere)."""
    path = Path(path).resolve()
    try:
        d = json.loads(path.read_text(encoding="utf-8") if text is None else text)
    except (OSError, ValueError) as e:
        raise ManifestError(f"{path.name}: {e}") from e
    _need(isinstance(d, dict), path.name, "must be an object")
    _need(d.get("version") == 1, "version", "must be 1")
    root = path.parent
    scene = _inside(root, d.get("scene"), "scene")
    code = _inside(root, d.get("code", d["scene"]), "code")
    for name, p in (("scene", scene), ("code", code)):
        _need(p.is_file(), name, f"no such file: {p.name}")
    photo = None if d.get("photo") is None else _inside(root, d["photo"], "photo")
    _need(photo is None or photo.is_file(), "photo", "no such file")
    look = d.get("look", {})
    _need(isinstance(look, dict) and look.get("mode", "walk") in ("walk", "orbit"), "look.mode", "must be walk or orbit")
    t = look.get("target")
    _need(t is None or (isinstance(t, list) and len(t) == 3 and all(map(_num, t))), "look.target", "must be [x, y, z]")
    knobs = d.get("knobs")
    _need(isinstance(knobs, list) and 1 <= len(knobs) <= MAX_KNOBS, "knobs", f"needs 1 to {MAX_KNOBS} entries")
    out, seen = [], set()
    for i, k in enumerate(knobs):
        w = f"knobs[{i}]."
        _need(isinstance(k, dict), w[:-1], "must be an object")
        kid = _text(k, "id", w)
        _need(kid not in seen, w + "id", f"`{kid}` is used twice")
        seen.add(kid)
        _need(k.get("type", "number") in ("number", "color"), w + "type", "must be number or color")
        if k.get("type") == "color":                    # three numbers 0..1 in the code: no range to give
            out.append({"id": kid, "type": "color", "label": _text(k, "label", w), "why": _text(k, "why", w), "target": _text(k, "target", w)})
            continue
        for key in ("min", "max", "step"):
            _need(_num(k.get(key)), w + key, "must be a number")
        _need(k["min"] < k["max"], w + "max", "must be larger than min")
        _need(0 < k["step"] <= k["max"] - k["min"], w + "step", "must be above 0 and fit the range")
        out.append({"id": kid, "type": "number", "label": _text(k, "label", w), "why": _text(k, "why", w), "target": _text(k, "target", w),
                    "min": k["min"], "max": k["max"], "step": k["step"], "invert": bool(k.get("invert", False))})
    _need(len({k["target"] for k in out}) == len(out), "knobs", "two entries change the same target")
    parts = d.get("parts", [])
    _need(isinstance(parts, list) and len(parts) <= MAX_PARTS, "parts", f"must be a list of at most {MAX_PARTS}")
    for i, p in enumerate(parts):
        _need(isinstance(p, dict), f"parts[{i}]", "must be an object")
        _text(p, "label", f"parts[{i}].")
        _text(p, "code", f"parts[{i}].")
    return {"title": _text(d, "title", ""), "scene": scene, "code": code, "out": _inside(root, d.get("out", "out"), "out"),
            "look": {"mode": look.get("mode", "walk"), "target": t}, "knobs": out, "photo": photo,
            "parts": [{"label": p["label"], "code": p["code"]} for p in parts]}
