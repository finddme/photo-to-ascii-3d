"""Putting one change into code that has moved on since: base -> theirs is laid over ours, line by line."""
import difflib
import json


class Overlap(Exception):
    """Both sides changed the same lines. `line` is where, in ours."""

    def __init__(self, line=0):
        super().__init__(f"line {line}")
        self.line = line


def _hunks(a, b):
    return [(i1, i2, b[j1:j2]) for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes() if op != "equal"]


def text(base, ours, theirs):
    """Lines added by both at one place are both kept, ours first. Raises Overlap when they changed the same lines differently."""
    if ours == base or ours == theirs:
        return theirs
    if theirs == base:
        return ours
    b, o, t = (x.splitlines(keepends=True) for x in (base, ours, theirs))
    mine, other = _hunks(b, o), _hunks(b, t)
    out, at, moved = [], 0, 0                           # `moved`: how much further down a line of base is in ours
    while mine or other:
        if mine and other and mine[0] == other[0]:      # the same change on both sides
            other.pop(0)
            continue
        if mine and other:
            (a1, a2, _), (c1, c2, _) = mine[0], other[0]
            if max(a1, c1) < min(a2, c2) or a1 < c1 == c2 < a2 or c1 < a1 == a2 < c2:
                raise Overlap(max(a1, c1) + moved + 1)
        first = mine if mine and (not other or mine[0][:2] <= other[0][:2]) else other
        i1, i2, new = first.pop(0)
        out += b[at:i1] + new
        at = i2
        if first is mine:
            moved += len(new) - (i2 - i1)
    return "".join(out + b[at:])


def manifest(base, ours, theirs):
    """studio.json: as text when that works, so its layout stays; else entry by entry."""
    try:
        got = text(base, ours, theirs)
        json.loads(got)
        return got
    except (Overlap, ValueError):
        pass
    b, o, t = (json.loads(x) for x in (base, ours, theirs))
    for key in {*b, *t}:
        x, y, z = (d.get(key) for d in (b, o, t))
        if z == x or z == y:
            continue
        if any(isinstance(v, list) for v in (x, y, z)) and all(isinstance(v or [], list) for v in (x, y, z)):     # a list that is not there is empty
            o[key] = _entries(x or [], y or [], z or [])
        elif y != x:
            raise Overlap()
        elif z is None:
            del o[key]
        else:
            o[key] = z
    return json.dumps(o, ensure_ascii=False, indent=2) + "\n"


def _entries(base, ours, theirs):
    name = lambda e: e.get("id") if isinstance(e, dict) and "id" in e else json.dumps(e, sort_keys=True)
    b, t = {name(e): e for e in base}, {name(e): e for e in theirs}
    out = []
    for e in ours:
        k = name(e)
        if k in b and k not in t:                       # they took it out
            if e != b[k]:
                raise Overlap()
        elif k in b and t[k] != b[k]:                   # they changed it
            if e != b[k] and e != t[k]:
                raise Overlap()
            out.append(t[k])
        else:
            out.append(e)
    have = {name(e) for e in out}
    for i, e in enumerate(theirs):                      # what they added goes before the entry it stood before: the first match wins
        if name(e) in b or name(e) in have:
            continue
        after = next((j for f in theirs[i + 1:] for j, g in enumerate(out) if name(g) == name(f)), len(out))
        out.insert(after, e)
        have.add(name(e))
    return out
