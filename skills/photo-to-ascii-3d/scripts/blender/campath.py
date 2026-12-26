"""The camera path as edited in the studio: small changes laid over the camera that the scene's `update` places.

    RENDER["camera"] = [{"t": 2.5, "move": [0, 0, 0.4], "aim": [0, 0, 0], "zoom": 1.0, "dist": 7.6}, ...]

t      seconds
move   metres added to the camera's place
aim    metres added to the point it looks at: the middle of its picture, `dist` metres ahead
zoom   times the lens

Between two keys the change runs smoothly from one to the other, before the first and after the last it stays. So a
key of zeros keeps the original there, and moving one key bends the path only as far as its neighbours. The camera
turns to keep the point it looked at. Plain Python, no Blender. studio/web/way.js does the
same sums for the page: change both together.
"""
import math

NONE = ((0.0, 0.0, 0.0), (0.0, 0.0, 0.0), 1.0, 1.0)


def _flat(k):
    return [*k["move"], *k["aim"], k["zoom"], k["dist"]]


def _slope(h0, h1, d0, d1):
    """The tangent between two stretches (Fritsch and Carlson): never overshoots, flat where the change turns back."""
    if d0 * d1 <= 0:
        return 0.0
    a, b = 2 * h1 + h0, h1 + 2 * h0
    return (a + b) / (a / d0 + b / d1)


def at(keys, t, period=0.0):
    """-> (move, aim, zoom, dist) at time t. period: length of a video that loops, so that its end meets its start."""
    if not keys:
        return NONE
    pts = [(k["t"], _flat(k)) for k in keys]
    if period and pts[-1][0] - pts[0][0] > period - 1e-3:       # the end of a loop is its start again: the first key counts
        pts.pop()
    if period and len(pts) > 1:
        t %= period
        n = len(pts)
        ring = [pts[i % n] for i in range(-2, n + 2)]
        pts = [(p[0] + period * ((i - 2) // n), p[1]) for i, p in enumerate(ring)]
    if t <= pts[0][0]:
        v = pts[0][1]
    elif t >= pts[-1][0]:
        v = pts[-1][1]
    else:
        i = max(j for j, p in enumerate(pts) if p[0] <= t)
        (t0, a), (t1, b) = pts[i], pts[i + 1]
        h, v = t1 - t0, []
        u = (t - t0) / h
        for c in range(8):
            d = (b[c] - a[c]) / h
            m0 = m1 = 0.0
            if i > 0:
                g = t0 - pts[i - 1][0]
                m0 = _slope(g, h, (a[c] - pts[i - 1][1][c]) / g, d)
            if i + 2 < len(pts):
                g = pts[i + 2][0] - t1
                m1 = _slope(h, g, d, (pts[i + 2][1][c] - b[c]) / g)
            v.append((2 * u ** 3 - 3 * u ** 2 + 1) * a[c] + (u ** 3 - 2 * u ** 2 + u) * h * m0
                     + (3 * u ** 2 - 2 * u ** 3) * b[c] + (u ** 3 - u ** 2) * h * m1)
    return tuple(v[:3]), tuple(v[3:6]), v[6], v[7]


def _mul(a, b):
    (w, x, y, z), (p, q, r, s) = a, b
    return (w * p - x * q - y * r - z * s, w * q + x * p + y * s - z * r, w * r - x * s + y * p + z * q, w * s + x * r - y * q + z * p)


def turn(q, v):
    w, x, y, z = _mul(_mul(q, (0.0, *v)), (q[0], -q[1], -q[2], -q[3]))
    return x, y, z


def moved(eye, quat, middle, edit):
    """The camera after an edit -> (eye, quat). quat: (w, x, y, z). middle: where the middle of the picture lies in the
    camera's own axes, one metre ahead (x, y, -1); not straight ahead when the lens is shifted."""
    move, aim, _, dist = edit
    if not any(move) and not any(aim):
        return tuple(eye), tuple(quat)
    old = turn(quat, middle)
    k = dist / math.hypot(*old)
    old = [c * k for c in old]
    new = [o + a - m for o, a, m in zip(old, aim, move)]
    eye = tuple(e + m for e, m in zip(eye, move))
    if math.hypot(*new) < 1e-6:
        return eye, tuple(quat)
    ahead, side = turn(quat, (0, 0, -1)), turn(quat, (1, 0, 0))
    r = (ahead[1], -ahead[0]) if math.hypot(*ahead[:2]) > 1e-4 else side[:2]         # the level line to its right
    n = math.hypot(*r) or 1.0
    r = (r[0] / n, r[1] / n)
    along = old[1] * r[0] - old[0] * r[1]               # `old`, seen from the side: this far ahead, old[2] high
    b = math.asin(max(-1.0, min(1.0, new[2] / math.hypot(*new) * dist / (math.hypot(along, old[2]) or 1.0)))) - math.atan2(old[2], along)
    nod = (math.cos(b / 2), math.sin(b / 2) * r[0], math.sin(b / 2) * r[1], 0.0)      # first up or down, then round:
    old = turn(nod, old)                                                              # so the camera stays level
    level = min(math.hypot(*old[:2]), math.hypot(*new[:2])) > 1e-6 * dist             # not straight up or down
    a = math.atan2(new[1], new[0]) - math.atan2(old[1], old[0]) if level else 0.0
    return eye, _mul((math.cos(a / 2), 0.0, 0.0, math.sin(a / 2)), _mul(nod, tuple(quat)))


def wrong(keys, seconds):
    """What keeps `keys` from being a camera path, or "" when nothing does."""
    num = lambda v: type(v) in (int, float) and math.isfinite(v) and abs(v) <= 1e5
    vec = lambda v: isinstance(v, (list, tuple)) and len(v) == 3 and all(map(num, v))
    if not isinstance(keys, (list, tuple)) or len(keys) > 60:
        return "a list of at most 60 keys is needed"
    last = -1.0
    for i, k in enumerate(keys):
        if not isinstance(k, dict) or set(k) != {"t", "move", "aim", "zoom", "dist"}:
            return f"key {i + 1} needs t, move, aim, zoom and dist"
        if not (num(k["t"]) and vec(k["move"]) and vec(k["aim"]) and num(k["zoom"]) and num(k["dist"])):
            return f"key {i + 1} holds something that is not a number"
        if not last < k["t"] <= seconds or k["t"] < 0:
            return f"key {i + 1}: t must grow and stay inside the video"
        if not 0.1 <= k["zoom"] <= 10 or k["dist"] <= 0:
            return f"key {i + 1}: zoom must be 0.1 to 10, dist above 0"
        last = k["t"]
    return ""
