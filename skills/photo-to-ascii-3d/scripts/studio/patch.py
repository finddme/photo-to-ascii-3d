"""Change single numbers in a Python file and nothing else: comments, spacing and all other code stay.

    apply(source, {"RENDER.exposure": 2.4, "RENDER.emitters.0.n": 300, "GLOW": 0.5}) -> new source

A target is a top-level constant (`GLOW`), one part of a top-level tuple (`WOOD.0`), or a path into a dict literal (`RENDER.exposure`). Inside a dict
the number may stand in `RENDER = {...}` or in one `RENDER["key"] = ...` statement anywhere in the file.
Preview and save both go through here, so what was seen is what is written.
"""
import ast
import json


class PatchError(Exception):
    """The target cannot be changed safely; the message says why."""


def _number(node):
    """The value of a plain (possibly signed) number literal, else None."""
    sign = 1
    if isinstance(node, ast.UnaryOp) and isinstance(node.op, (ast.USub, ast.UAdd)):
        sign, node = (-1 if isinstance(node.op, ast.USub) else 1), node.operand
    if isinstance(node, ast.Constant) and type(node.value) in (int, float):
        return sign * node.value
    return None


def _key(node):
    return node.value if isinstance(node, ast.Constant) else None


def _constant(tree, name):
    stores = [n for n in ast.walk(tree) if isinstance(n, ast.Name) and n.id == name and isinstance(n.ctx, (ast.Store, ast.Del))]
    if not stores:
        raise PatchError(f"{name} is not set in this file")
    if len(stores) > 1 or any(isinstance(n, ast.Global) and name in n.names for n in ast.walk(tree)):
        raise PatchError(f"{name} is set in more than one place")
    for n in tree.body:
        if isinstance(n, ast.Assign) and len(n.targets) == 1 and n.targets[0] is stores[0]:
            return n.value
    raise PatchError(f"{name} is not a plain `{name} = number` line at the top level")


def _root(tree, name, key):
    """-> (container, node): `node` holds `key` (None: to be added to `container`, the dict literal)."""
    whole, single = [], []
    for n in ast.walk(tree):
        for t in (n.targets if isinstance(n, ast.Assign) else [n.target] if isinstance(n, (ast.AugAssign, ast.AnnAssign)) else []):
            if isinstance(t, ast.Name) and t.id == name:
                whole.append(n)
            elif isinstance(t, ast.Subscript) and isinstance(t.value, ast.Name) and t.value.id == name and _key(t.slice) == key:
                single.append(n)
    if len(whole) != 1 or not isinstance(whole[0], ast.Assign) or not isinstance(whole[0].value, ast.Dict):
        raise PatchError(f"{name} is not one `{name} = {{...}}` literal")
    box = whole[0].value
    found = _in_dict(box, key, name)
    if len(single) + (found is not None) > 1:
        raise PatchError(f"{name}.{key} is set in more than one place")
    if single:
        if not isinstance(single[0], ast.Assign):
            raise PatchError(f"{name}.{key} is computed, not written as a number")
        return box, single[0].value
    return box, found


def _in_dict(node, key, label):
    hits = [v for k, v in zip(node.keys, node.values) if k is not None and _key(k) == key]
    if len(hits) > 1:
        raise PatchError(f"{label}.{key} is written twice")
    if not hits and None in node.keys:
        raise PatchError(f"{label} is built from another dict (**), so {key} cannot be placed")
    return hits[0] if hits else None


def _find(tree, target):
    """-> (container, key, node): the number's node, or None when `key` is missing from the dict `container`."""
    name, *path = target.split(".")
    if not path:
        return None, name, _constant(tree, name)
    if len(path) == 1 and path[0].isdigit():
        node = _constant(tree, name)
        if not isinstance(node, (ast.List, ast.Tuple)) or int(path[0]) >= len(node.elts):
            raise PatchError(f"{name} is not a plain list of numbers with a part {path[0]}")
        return node, path[0], node.elts[int(path[0])]
    box, node = _root(tree, name, path[0])
    key, label = path[0], f"{name}.{path[0]}"
    for step in path[1:]:
        if isinstance(node, ast.Dict):
            box, key, node = node, step, _in_dict(node, step, label)
        elif isinstance(node, (ast.List, ast.Tuple)) and step.isdigit() and int(step) < len(node.elts):
            box, key, node = node, step, node.elts[int(step)]
        else:
            raise PatchError(f"{label} has no `{step}` written in this file")
        label += f".{step}"
    return box, key, node


def _literal(value, old):
    if isinstance(value, bool) or not isinstance(value, (int, float)) or value != value or abs(value) == float("inf"):
        raise PatchError(f"{value!r} is not a number")
    value = round(value, 6)
    if float(value).is_integer() and (isinstance(old, int) or (old is None and isinstance(value, int))):
        return str(int(value))
    return repr(value if isinstance(value, int) and isinstance(old, int) else float(value))


def read(src, target):
    """The number written for `target`, or None when its key is not in the dict."""
    _, _, node = _find(ast.parse(src), target)
    if node is None:
        return None
    value = _number(node)
    if value is None:
        raise PatchError(f"{target} is computed or not a number, so it cannot be changed here")
    return value


def _one(src, target, value):
    data = src.encode()
    starts = [0]
    for line in data.splitlines(keepends=True):
        starts.append(starts[-1] + len(line))
    at = lambda line, col: starts[line - 1] + col                    # ast columns count UTF-8 bytes
    old = read(src, target)
    text = _literal(value, old)
    want = ast.parse(src)                                            # the tree the edit has to produce
    box, key, node = _find(want, target)
    new = ast.parse(text, mode="eval").body
    if node is not None:
        a, b = at(node.lineno, node.col_offset), at(node.end_lineno, node.end_col_offset)
        data = data[:a] + text.encode() + data[b:]
        for parent in ast.walk(want):
            for field, child in ast.iter_fields(parent):
                if child is node:
                    setattr(parent, field, new)
                elif isinstance(child, list):
                    child[:] = [new if c is node else c for c in child]
    else:
        if not isinstance(box, ast.Dict):
            raise PatchError(f"{target} is not in this file")
        if box.values:
            last = box.values[-1]
            a = at(last.end_lineno, last.end_col_offset)
            while data[a:a + 1] == b")":                             # a parenthesised value ends after its bracket
                a += 1
            data = data[:a] + f', "{key}": {text}'.encode() + data[a:]
        else:
            a = at(box.lineno, box.col_offset) + 1
            data = data[:a] + f'"{key}": {text}'.encode() + data[a:]
        box.keys.append(ast.Constant(key))
        box.values.append(new)
    out = data.decode()
    try:
        same = ast.dump(ast.parse(out)) == ast.dump(want)
    except SyntaxError:
        same = False
    if not same:
        raise PatchError(f"{target} could not be changed without touching other code")
    return out


def _place(src):
    data, starts = src.encode(), [0]
    for line in data.splitlines(keepends=True):
        starts.append(starts[-1] + len(line))
    return data, lambda line, col: starts[line - 1] + col


def read_list(src, target):
    """The plain list written for `target` (a key of a dict literal), [] when the key is missing."""
    _, _, node = _find(ast.parse(src), target)
    try:
        got = [] if node is None else ast.literal_eval(node)
    except ValueError:
        got = None
    if not isinstance(got, list):
        raise PatchError(f"{target} is computed or not a list, so it cannot be changed here")
    return got


def put_list(src, target, rows, comment=""):
    """Write a list of plain values, one to a line, as `target`, a key of a dict literal. Nothing else changes."""
    if read_list(src, target) == rows:
        return src
    want = ast.parse(src)
    box, key, node = _find(want, target)
    data, at = _place(src)
    nl = "\r\n" if "\r\n" in src else "\n"
    pad = " " * 4
    text = "[" + (f"  # {comment}" if comment else "") + nl + "".join(f"{pad}{json.dumps(r)},{nl}" for r in rows) + "]" if rows else "[]"
    new = ast.parse(json.dumps(rows), mode="eval").body
    if node is not None:
        a, b = at(node.lineno, node.col_offset), at(node.end_lineno, node.end_col_offset)
        data = data[:a] + text.encode() + data[b:]
        for parent in ast.walk(want):
            for field, child in ast.iter_fields(parent):
                if child is node:
                    setattr(parent, field, new)
                elif isinstance(child, list):
                    child[:] = [new if c is node else c for c in child]
    else:
        if not isinstance(box, ast.Dict) or not box.values:
            raise PatchError(f"{target} has no place in this file")
        last = box.values[-1]
        a = at(last.end_lineno, last.end_col_offset)
        while data[a:a + 1] == b")":
            a += 1
        data = data[:a] + f', "{key}": {text}'.encode() + data[a:]
        box.keys.append(ast.Constant(key))
        box.values.append(new)
    out = data.decode()
    try:
        same = ast.dump(ast.parse(out)) == ast.dump(want)
    except SyntaxError:
        same = False
    if not same:
        raise PatchError(f"{target} could not be changed without touching other code")
    return out


def apply(src, changes):
    for target, value in changes.items():
        src = _one(src, target, value)
    return src
