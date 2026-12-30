"""The baths. Every model shares one frame: x is east, y is north towards the sea, and the origin lies on the street under the
front of the pool, at (100, -22, -266) in the game. The pool spans x from -8 to 11 and y from 0 to 31."""

import math
import random

import kit
import steam
from city import leaves
from kit import Part, bezier, rounded_path
from mathutils import Vector

TAU = 2 * math.pi
WEST, EAST, LONG = -8.0, 11.0, 31.0
MIDDLE, HALF = (WEST + EAST) / 2, (EAST - WEST) / 2
GLASS, DECK = 7.9, 10.95
"""The arches stand this far apart, and rest on piers whose caps are at `CAP`."""
ARCHES = [0, 6.2, 12.4, 18.6, 24.8, 31]
CAP = 4.25

kit.PALETTE |= {"pool_tile": "#1f6f8c", "pool_tile_white": "#cfd2c8", "capital": "#a39d92", "baths_glaze": "#c4c6c4", "seam": "#6a6c6a", "dressed": "#a39a88", "limestone": "#b3a68c", "parlor": "#f29a3e", "soil": "#33271d", "copper": "#5c7a74", "stoneware": "#6d645a", "riveted": "#46525a", "joinery": "#36424a", "bloom": "#d8d2bd", "coping": "#a49a8a", "canvas": "#6e2d2f", "baths_lamp": "#ff9d3f", "pink": "#c98a9c"}


def turned(x, y, rz):
    """Maps a wall's own (along, out, up) to the shared frame. A wall faces -Y before it is turned."""
    c, s = math.cos(rz), math.sin(rz)
    return lambda a, o, z: (x + a * c - o * s, y + a * s + o * c, z)


def stone(part, x0, x1, y0, y1, z0, z1, mat="dressed", chamfer=0.0):
    """A block between two corners. A chamfer cuts back its top edge."""
    if chamfer:
        verts = [(x, y, z0) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
        verts += [(x, y, z1 - chamfer) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
        k = chamfer
        verts += [(x, y, z1) for x, y in ((x0 + k, y0 + k), (x1 - k, y0 + k), (x1 - k, y1 - k), (x0 + k, y1 - k))]
        faces = [(3, 2, 1, 0), (8, 9, 10, 11)] + [(a + b, a + (b + 1) % 4, a + 4 + (b + 1) % 4, a + 4 + b) for a in (0, 4) for b in range(4)]
        return part.add(verts, faces, mat)
    return part.box(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (x1 - x0, y1 - y0, z1 - z0), mat)


def rivet(part, points, out, size=0.045, mat="riveted", sides=6):
    """Round heads on a face that looks along `out`."""
    n = Vector(out).normalized()
    u = n.orthogonal().normalized()
    v = n.cross(u)
    for p in points:
        p = Vector(p)
        rim = [p + (u * math.cos(TAU * i / sides) + v * math.sin(TAU * i / sides)) * size for i in range(sides)]
        mid = [p + n * size * 0.6 + (u * math.cos(TAU * i / sides) + v * math.sin(TAU * i / sides)) * size * 0.6 for i in range(sides)]
        part.add([*rim, *mid], [(i, (i + 1) % sides, sides + (i + 1) % sides, sides + i) for i in range(sides)] + [tuple(range(sides, 2 * sides))], mat, True)


def interior(part, to, x, z0, w, h, front, seed, plain=False):
    """A small lit room behind a window: a glowing wall, shelves and what the baths keep on them."""
    rng = random.Random(seed)
    quad = lambda verts, mat, uvs=None: part.add([to(*v) for v in verts], [(0, 1, 2, 3)], mat, False, uvs)
    l, r = x - w / 2, x + w / 2
    deep = front + 0.5
    quad([(l, deep, z0), (r, deep, z0), (r, deep, z0 + h), (l, deep, z0 + h)], "parlor", [(0, 0), (1, 0), (1, 1), (0, 1)])
    # The stone jambs already line the opening up to the inner face of the wall.
    for side in (l, r):
        quad([(side, front, z0), (side, deep, z0), (side, deep, z0 + h), (side, front, z0 + h)], "parlor", [(0.2, 0.1), (0.05, 0.1), (0.05, 0.9), (0.2, 0.9)])
    quad([(l, 0.2, z0), (r, 0.2, z0), (r, deep, z0), (l, deep, z0)], "wood")
    quad([(l, 0.2, z0 + h), (r, 0.2, z0 + h), (r, deep, z0 + h), (l, deep, z0 + h)], "wood")
    rows = max(1, int(h / 0.62))
    for k in range(rows):
        z = z0 + 0.35 + k * (h - 0.35) / rows
        if rng.random() < 0.15:
            continue
        a, b = l + rng.uniform(0, 0.25) * w, r - rng.uniform(0, 0.25) * w
        quad([(a, deep - 0.34, z), (b, deep - 0.34, z), (b, deep - 0.02, z), (a, deep - 0.02, z)], "wood")
        quad([(a, deep - 0.34, z - 0.04), (b, deep - 0.34, z - 0.04), (b, deep - 0.34, z), (a, deep - 0.34, z)], "wood")
        at = a + 0.1
        while at < b - 0.12 and not plain:
            size = rng.uniform(0.09, 0.17)
            kind = rng.random()
            if kind < 0.5:  # folded towels
                tall = 0.08 * rng.randint(1, 3)
                part.add([to(at + size + q * size * 0.9, deep - 0.2 + o * 0.12, z + h_) for h_ in (0.005, tall) for q, o in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (3, 0, 4, 7)], "cream")
            elif kind < 0.8:  # jars and jugs
                tall = rng.uniform(0.14, 0.32)
                part.tube([to(at + size, deep - 0.2, z), to(at + size, deep - 0.2, z + tall * 0.7), to(at + size, deep - 0.2, z + tall)], [size * 0.7, size * 0.8, size * 0.35], rng.choice(["glaze", "ceramic", "wood"]), 7)
            at += size * 2 + rng.uniform(0.03, 0.25)


def wall(part, x, y, rz, a0, a1, z0, z1, holes=(), depth=0.45, mat="dressed", seed=1, plain=False):
    """A stone wall that faces -Y before it is turned by `rz`, from `a0` to `a1` along itself, with arched openings side by side.
    A hole is (middle, width, sill, spring, rise, kind), where kind is `window`, `glass`, `door` or `open`. A `glass` one has no room painted behind it. A `plain` wall is one that nobody comes close to."""
    to = turned(x, y, rz)
    slab = lambda a, b, c, d: b - a > 0.01 and d - c > 0.01 and part.add(
        [to(p, o, q) for o in (0, depth) for p, q in ((a, c), (b, c), (b, d), (a, d))],
        [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], mat)
    at = a0
    for n, (mid, w, sill, spring, rise, kind) in enumerate(sorted(holes)):
        r, steps = w / 2, 8 if plain else 14
        slab(at, mid - r, z0, z1)
        slab(mid - r, mid + r, z0, sill)
        arc = [(mid - r * math.cos(math.pi * i / steps), spring + rise * math.sin(math.pi * i / steps)) for i in range(steps + 1)]
        for (pa, qa), (pb, qb) in zip(arc, arc[1:]):
            part.add([to(pa, 0, qa), to(pb, 0, qb), to(pb, 0, z1), to(pa, 0, z1)], [(0, 1, 2, 3)], mat)
            part.add([to(pa, 0, qa), to(pb, 0, qb), to(pb, depth, qb), to(pa, depth, qa)], [(0, 3, 2, 1)], "limestone")
        # Wedge-shaped stones over the opening and long ones up its sides, each a little apart from the next.
        band = 0.26 + 0.07 * w
        count = 2 * round((w * 1.2 + rise) / (1.6 if plain else 0.8)) + 1
        for i in range(count):
            t0, t1 = (math.pi * (i + e) / count for e in (0.03, 0.97))
            proud = 0.05 + (0.05 if i == count // 2 else 0)
            ring = [(mid - k * math.cos(t), spring + m * math.sin(t)) for t in (t0, (t0 + t1) / 2, t1) for k, m in ((r, rise), (r + band, rise + band))]
            order = [ring[j] for j in (0, 1, 3, 5, 4, 2)]
            part.add([to(p, -proud, q) for p, q in order] + [to(p, 0.04, q) for p, q in order], [tuple(range(6))] + [(j, 6 + j, 6 + (j + 1) % 6, (j + 1) % 6) for j in range(6)], "limestone")
        if kind in ("window", "glass"):
            part.add([to(p, o, q) for o in (-0.14, depth) for p, q in ((mid - r - 0.14, sill - 0.14), (mid + r + 0.14, sill - 0.14), (mid + r + 0.14, sill + 0.012), (mid - r - 0.14, sill + 0.012))],
                     [(0, 1, 2, 3), (0, 4, 5, 1), (3, 2, 6, 7)], "limestone")
        if kind != "open":
            joinery(part, to, mid, w, sill, spring, rise, depth * 0.55, kind, plain)
        if kind in ("window", "door"):
            interior(part, to, mid, sill + 0.02 if kind == "window" else z0 + 0.03, w, spring + rise - (sill if kind == "window" else z0), depth, seed * 31 + n, plain)
        at = mid + r
    slab(at, a1, z0, z1)


def joinery(part, to, mid, w, sill, spring, rise, back, kind, plain=False):
    """The frame of a window or a pair of doors, with panes about 35 cm wide."""
    r = w / 2
    top = lambda p: spring + rise * math.sqrt(max(0, 1 - ((p - mid) / r) ** 2))
    bar = lambda a, b, c, d, thick=0.08, mat="joinery": part.add(
        [to(p, o, q) for o in (back - thick / 2, back + thick / 2) for p, q in ((a, c), (b, c), (b, d), (a, d))],
        [(0, 1, 2, 3)] if plain else [(0, 1, 2, 3), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], mat)
    panel = 0.95 if kind == "door" else 0
    leaves_ = max(1, round(w / 0.85)) if kind == "door" else 1
    wide = w / leaves_
    for i in range(leaves_ + 1):
        p = mid - r + i * wide
        half = 0.055 if 0 < i < leaves_ else 0.05
        bar(p - half, p + half, sill, max(top(min(max(p, mid - r + 0.05), mid + r - 0.05)), sill + 0.3), 0.12)
    columns = max(2, round(wide / 0.44))
    for i in range(leaves_):
        for k in range(1, columns):
            p = mid - r + i * wide + wide * k / columns
            bar(p - 0.018, p + 0.018, sill + panel, top(p), 0.05)
        if panel:
            a, b = mid - r + i * wide + 0.05, mid - r + (i + 1) * wide - 0.05
            bar(a, b, sill, sill + panel, 0.06, "joinery")
            bar(a + 0.12, b - 0.12, sill + 0.14, sill + panel - 0.16, 0.1, "joinery")
            bar(a, b, sill + panel - 0.06, sill + panel + 0.06, 0.1)
            part.box(to((b - 0.06) if i % 2 == 0 else (a + 0.06), back - 0.09, sill + 1.12), (0.05, 0.05, 0.2), "brass")
    z = sill + panel
    rows = max(2, round((spring - z) / 0.42))
    for k in range(rows + 1):
        q = z + (spring - z) * k / rows
        bar(mid - r, mid + r, q - (0.05 if k == rows else 0.018), q + (0.05 if k == rows else 0.018), 0.12 if k == rows else 0.05)
    if rise > 0.7:
        q = spring + rise * 0.5
        half = r * math.sqrt(1 - 0.25)
        bar(mid - half, mid + half, q - 0.018, q + 0.018, 0.05)
    arc = [(mid - r * math.cos(math.pi * i / 14), spring + rise * math.sin(math.pi * i / 14)) for i in range(15)]
    part.tube([to(mid + (p - mid) * 0.98, back, spring + (q - spring) * 0.98) for p, q in arc], 0.075, "joinery", 3 if plain else 4, caps=False, smooth=False)


def lantern(part, x, y, z, rz, scale=1.0):
    """A caged lamp on an iron arm. The wall is at (x, y), and `z` is the height of the light."""
    to = turned(x, y, rz)
    at = lambda a, o, h: to(a * scale, o * scale, z + h * scale)
    for h0, h1, w in ((-0.05, 0.75, 0.09), (0.0, 0.7, 0.05)):
        part.add([at(a, o, h) for o in (0, -0.06 if w > 0.06 else -0.09) for a, h in ((-w, h0), (w, h0), (w, h1), (-w, h1))], [(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], "riveted")
    part.tube([at(0, *p) for p in ((-0.06, 0.55), (-0.2, 0.68), (-0.42, 0.68), (-0.56, 0.6), (-0.56, 0.42))], 0.032 * scale, "riveted", 8)
    part.tube([at(0, -0.06, 0.28), at(0, -0.24, 0.42), at(0, -0.3, 0.68)], 0.02 * scale, "riveted", 6)
    o = -0.56
    part.tube([at(0, o, h) for h in (0.44, 0.38, 0.33, 0.24, 0.2)], [r * scale for r in (0.05, 0.09, 0.15, 0.21, 0.245)], "riveted", 16)
    part.tube([at(0, o, 0.2), at(0, o, 0.165)], 0.245 * scale, "riveted", 16)
    part.tube([at(0, o, h) for h in (0.17, -0.05, -0.2, -0.26)], [r * scale for r in (0.165, 0.165, 0.12, 0.05)], "baths_lamp", 14)
    for i in range(8):
        a = TAU * i / 8
        rib = lambda r, h: at(math.cos(a) * r, o + math.sin(a) * r, h)
        part.tube([rib(0.19, 0.17), rib(0.19, -0.05), rib(0.14, -0.21), rib(0.04, -0.29)], 0.011 * scale, "riveted", 4)
    for h in (0.05, -0.07):
        part.tube([at(math.cos(TAU * i / 14) * 0.19, o + math.sin(TAU * i / 14) * 0.19, h) for i in range(15)], 0.011 * scale, "riveted", 4, caps=False)
    part.tube([at(0, o, -0.25), at(0, o, -0.31), at(0, o, -0.36)], [0.07 * scale, 0.05 * scale, 0.015 * scale], "riveted", 8)


def curve(t, spring, crown):
    """The height of an arch at `t`, from -1 at one foot to 1 at the other: steep at its feet and flat on top."""
    return spring + (crown - spring) * (0.5 * math.sqrt(max(0, 1 - t * t * 0.985)) + 0.5 * (1 - t * t))


def rib(part, y, spring, crown, thick=0.62, wide=0.24, bolt=0.06):
    """A riveted arch across the street: a web between two flanges. `crown` is the height of its underside in the middle."""
    n = 40
    half = HALF - 0.62
    points = []
    for i in range(n + 1):
        t = -math.cos(math.pi * i / n) * 0.35 + (2 * i / n - 1) * 0.65
        points.append(Vector((MIDDLE + t * half, y, curve(t, spring, crown))))
    normal = []
    for i in range(n + 1):
        d = (points[min(n, i + 1)] - points[max(0, i - 1)]).normalized()
        normal.append(Vector((-d.z, 0, d.x)))
    deep = [thick + 0.22 * abs(2 * i / n - 1) ** 2 for i in range(n + 1)]

    def strip(lo, hi, y0, y1, mat):
        verts, faces = [], []
        for i in range(n + 1):
            for k, w in ((lo, y0), (lo, y1), (hi, y1), (hi, y0)):
                verts.append(points[i] + normal[i] * (k(i) if callable(k) else k) + Vector((0, w, 0)))
        for i in range(n):
            for j in range(4):
                a, b = i * 4 + j, i * 4 + (j + 1) % 4
                faces.append((a, b, b + 4, a + 4))
        faces += [(0, 1, 2, 3), (n * 4 + 3, n * 4 + 2, n * 4 + 1, n * 4)]
        part.add(verts, faces, mat)

    strip(0.05, lambda i: deep[i] - 0.05, -0.1, 0.1, "riveted")
    strip(0, 0.06, -wide, wide, "riveted")
    strip(lambda i: deep[i] - 0.06, lambda i: deep[i], -wide, wide, "riveted")
    for s in (-1, 1):
        for i in range(1, n):
            p, m = points[i] + Vector((0, s * 0.1, 0)), normal[i]
            rivet(part, [p + m * (0.09 + bolt), p + m * (deep[i] - 0.09 - bolt)], (0, s, 0), bolt, sides=10 if bolt > 0.07 else 6)
    return points, normal, deep


def shoe(part, x, y, inward, top):
    """Where an arch meets its pier: a riveted box on the cap, and a post from there up to the frame of the pool."""
    wall_, s = x, inward
    part.box((wall_ + s * 0.55, y, CAP + 0.05), (1.06, 0.98, 0.1), "riveted")
    part.box((wall_ + s * 0.5, y, CAP + 0.55), (0.86, 0.72, 0.95), "riveted")
    for q in (-1, 1):
        part.box((wall_ + s * 0.52, y + q * 0.38, CAP + 0.55), (0.98, 0.04, 1.02), "riveted")
        rivet(part, [(wall_ + s * (0.52 + a), y + q * 0.40, CAP + 0.55 + b) for a, b in ((-0.36, 0.36), (0.36, 0.36), (-0.36, -0.36), (0.36, -0.36), (0, 0.38), (0, -0.38))], (0, q, 0), 0.06)
    part.box((wall_ + s * 1.02, y, CAP + 0.5), (0.05, 0.66, 0.9), "riveted")
    rivet(part, [(wall_ + s * 1.045, y + a, CAP + 0.5 + b) for a in (-0.22, 0.22) for b in (-0.3, 0.3)], (s, 0, 0), 0.055)
    for a, w in ((0.14, 0.05), (0.62, 0.05)):
        part.box((wall_ + s * a, y, (CAP + 1 + top) / 2), (w, 0.56, top - CAP - 1), "riveted")
    part.box((wall_ + s * 0.38, y, (CAP + 1 + top) / 2), (0.46, 0.1, top - CAP - 1), "riveted")
    for q in (-1, 1):
        for k in range(int((top - CAP - 1) / 0.42)):
            rivet(part, [(wall_ + s * a, y + q * 0.055, CAP + 1.25 + k * 0.42) for a in (0.24, 0.52)], (0, q, 0), 0.036)
    for k in range(int((top - CAP - 1) / 0.42)):
        rivet(part, [(wall_ + s * 0.65, y + a, CAP + 1.25 + k * 0.42) for a in (-0.18, 0.18)], (s, 0, 0), 0.036)


def pier(part, x, y, s, wide=1.25, out=1.0):
    """A stone pier against the wall, with a plinth and a heavy cap that the arch stands on."""
    a, b = sorted((x, x + s * out))
    grow = lambda k, z0, z1, cut=0.0, mat="dressed": stone(part, a - (k if s < 0 else 0), b + (k if s > 0 else 0), y - wide / 2 - k, y + wide / 2 + k, z0, z1, mat, cut)
    grow(0.16, -0.05, 0.95, 0.14)
    grow(0, 0.9, CAP - 0.95)
    # The capital is one block of limestone that leans out from the pier and carries the steel.
    low, high = [], []
    for ring, k, z in ((low, 0.0, CAP - 0.98), (high, 0.22, CAP - 0.68)):
        ring += [(p, q, z) for p, q in ((a - (k if s < 0 else 0), y - wide / 2 - k), (b + (k if s > 0 else 0), y - wide / 2 - k), (b + (k if s > 0 else 0), y + wide / 2 + k), (a - (k if s < 0 else 0), y + wide / 2 + k))]
    part.add(low + high, [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)], "capital")
    grow(0.22, CAP - 0.68, CAP, 0.06, "capital")


def arch():
    """One arch under the glass with the two shoes it stands in. It lies along x at y 0."""
    part = Part("baths_arch")
    rib(part, 0, CAP + 0.35, GLASS - 0.62)
    for x, s in ((WEST, 1), (EAST, -1)):
        shoe(part, x, 0, s, GLASS)
    part.box((MIDDLE, 0, GLASS - 0.03), (HALF * 2, 0.12, 0.05), "riveted")
    return part.build()


FRONT = 6.0
"""The first arch hangs lower than the ones behind it, since it also carries the end of the pool."""


def front():
    """The first arch: deep and heavy, with posts and braces up to the frame of the pool."""
    part = Part("baths_front")
    points, normal, deep = rib(part, 0, CAP + 0.35, FRONT, 0.9, 0.34, 0.085)
    for x, s in ((WEST, 1), (EAST, -1)):
        shoe(part, x, 0, s, GLASS)
        rivet(part, [(x + s * (0.52 + a), -0.40, CAP + 0.55 + b) for a in (-0.3, 0.3) for b in (-0.28, 0.28)], (0, -1, 0), 0.12, sides=12)
    fascia = GLASS - 0.55
    tops = [(p + m * d) for p, m, d in zip(points, normal, deep)]
    height = lambda x: next((a.lerp(b, (x - a.x) / max(1e-6, b.x - a.x)).z for a, b in zip(tops, tops[1:]) if a.x <= x <= b.x), fascia)
    for s in (-1, 1):
        xs = [MIDDLE + s * (HALF - d) for d in (0.75, 2.0, 3.3, 4.8)]
        for a in xs[1:]:
            part.box((a, 0, (height(a) + fascia) / 2), (0.2, 0.16, max(0.05, fascia - height(a) + 0.1)), "riveted")
        for a, b in zip(xs, xs[1:]):
            part.beam((a, 0, fascia), (b, 0, height(b) + 0.05), 0.15, "riveted")
    return part.build()


def end():
    """The frame around the window at one end of the pool, seen from the south."""
    part = Part("baths_end")
    part.box((MIDDLE, 0.26, GLASS - 0.27), (HALF * 2, 0.12, 0.55), "riveted")
    for z in (GLASS - 0.53, GLASS - 0.02):
        part.box((MIDDLE, 0.28, z), (HALF * 2, 0.6, 0.07), "riveted")
    rivet(part, [(WEST + 0.3 + k * 0.63, 0.195, GLASS - 0.27 + q) for k in range(30) for q in (-0.17, 0.17)], (0, -1, 0), 0.036)
    face = -0.06
    part.box((MIDDLE, face, GLASS + 0.12), (HALF * 2 + 0.1, 0.3, 0.26), "riveted")
    part.box((MIDDLE, face, DECK - 0.38), (HALF * 2 + 0.1, 0.3, 0.34), "riveted")
    rivet(part, [(WEST + 0.2 + k * 0.5, face - 0.15, DECK - 0.38) for k in range(38)], (0, -1, 0), 0.035)
    for x in (WEST + 0.17, WEST + HALF * 0.47, WEST + HALF * 1.41, EAST - 0.17):
        part.box((x, face, (GLASS + DECK) / 2 - 0.1), (0.34, 0.26, DECK - GLASS - 0.4), "riveted")
        part.box((x, face - 0.15, (GLASS + DECK) / 2 - 0.1), (0.2, 0.06, DECK - GLASS - 0.4), "riveted")
        rivet(part, [(x + q, face - 0.135, GLASS + 0.4 + k * 0.33) for k in range(7) for q in (-0.135, 0.135)], (0, -1, 0), 0.026)
    for x in (WEST + 0.17, EAST - 0.17):
        for z in (GLASS + 0.42, DECK - 0.7):
            part.box((x, face - 0.14, z), (0.5, 0.05, 0.4), "riveted")
    return part.build()


def pool():
    """The bars under the glass along the pool, and the beams that seat it on the walls."""
    part = Part("baths_pool")
    for x in (WEST + HALF * 2 / 3, WEST + HALF * 4 / 3):
        part.box((x, LONG / 2, GLASS - 0.03), (0.2, LONG, 0.05), "riveted")
        part.box((x, LONG / 2, GLASS - 0.11), (0.07, LONG, 0.16), "riveted")
    for x, s in ((WEST, 1), (EAST, -1)):
        part.box((x + s * 0.17, LONG / 2, GLASS - 0.04), (0.42, LONG, 0.08), "riveted")
        part.box((x + s * 0.05, LONG / 2, GLASS - 0.27), (0.1, LONG, 0.5), "riveted")
        part.box((x + s * 0.15, LONG / 2, GLASS - 0.52), (0.32, LONG, 0.07), "riveted")
        rivet(part, [(x + s * 0.105, 0.6 + k, GLASS - 0.27) for k in range(31)], (s, 0, 0), 0.035)
    return part.build()


def rail(part, path, posts, height=1.1, mat="riveted", bars=(0.38, 0.74)):
    """A round handrail along a path of points at floor level."""
    path = [Vector(p) for p in path]
    up = lambda h: [p + Vector((0, 0, h)) for p in path]
    part.tube(up(height), 0.042, mat, 8)
    for b in bars:
        part.tube(up(b), 0.024, mat, 6)
    for p in posts:
        p = Vector(p)
        part.tube([p, p + Vector((0, 0, height + 0.05))], 0.036, mat, 8)
        part.blob(tuple(p + Vector((0, 0, height + 0.08))), (0.055, 0.055, 0.055), mat, rings=5, sides=8)
        part.tube([p, p + Vector((0, 0, 0.05))], 0.07, mat, 8)


def deck():
    """The stone rim around the water, with railings where it ends over the street."""
    part = Part("baths_deck")
    # Slabs of coping, each a meter and a half long.
    for y0, y1 in ((-0.3, 1.25), (LONG - 1.25, LONG + 0.3)):
        for k in range(13):
            stone(part, WEST - 0.1 + k * 1.477, WEST - 0.1 + (k + 1) * 1.477 - 0.015, y0, y1, DECK - 0.2, DECK, "limestone", 0.03)
        edge = y0 + 0.14 if y0 < 1 else y1 - 0.14
        rail(part, [(WEST + 0.1, edge, DECK), (EAST - 0.1, edge, DECK)], [(WEST + 0.1 + (HALF * 2 - 0.2) * i / 9, edge, DECK) for i in range(10)])
    for x0, x1 in ((WEST - 1.6, WEST + 0.05), (EAST - 0.05, EAST + 1.4)):
        for k in range(20):
            a = 1.25 + k * (LONG - 2.5) / 20
            stone(part, x0, x1, a, a + (LONG - 2.5) / 20 - 0.015, DECK - 0.2, DECK, "limestone", 0.03)
    # A band of tiles runs around the water, and the slot beside it takes what splashes over.
    rng = random.Random(6)
    x0, x1, y0, y1 = WEST + 0.05, EAST - 0.05, 1.25, LONG - 1.25
    for a, b, at in ((x0, x1, lambda t, o: (t, y0 - o)), (x0, x1, lambda t, o: (t, y1 + o)), (y0, y1, lambda t, o: (x0 - o, t)), (y0, y1, lambda t, o: (x1 + o, t))):
        count = round((b - a) / 0.3)
        for k in range(count):
            t = a + (k + 0.5) * (b - a) / count
            (cx, cy), (dx, dy) = at(t, 0.13), at(t + 1, 0.13)
            along = abs(dx - cx) > 0.5
            mat = "pool_tile_white" if k % 6 == 3 else "pool_tile"
            part.box((cx, cy, DECK - 0.02 + rng.uniform(0.0, 0.004)), ((0.288, 0.25) if along else (0.25, 0.288)) + (0.06,), mat, 0.97)
        for k in range(math.ceil((b - a) / 1.5)):
            u, v = a + k * 1.5, min(b, a + (k + 1) * 1.5) - 0.02
            (ux, uy), (vx, vy) = at(u, 0.27), at(v, 0.39)
            part.box(((ux + vx) / 2, (uy + vy) / 2, DECK - 0.022), (abs(vx - ux), abs(vy - uy), 0.056), "grating")
    # Two ladders down into the water.
    for y in (9.0, 23.0):
        for q in (-0.25, 0.25):
            part.tube(rounded_path([(WEST - 0.5, y + q, DECK), (WEST - 0.5, y + q, DECK + 0.85), (WEST + 0.12, y + q, DECK + 0.85), (WEST + 0.12, y + q, DECK - 1)], 0.22, 5), 0.026, "zinc", 7)
    return part.build()


def passage():
    """The two walls under the pool, with their piers, one pair of doors on each side and a lamp beside them."""
    part = Part("baths_passage")
    # West. Along itself the wall runs north.
    wall(part, WEST, 0, math.pi / 2, 0, LONG, 0, GLASS - 0.5, [(3.25, 2.7, 0.02, 3.2, 1.1, "door")], 0.6, seed=3)
    # East. Along itself the wall runs south, so a door 3.1 m from the front is at -3.1.
    wall(part, EAST, 0, -math.pi / 2, -LONG, 0, 0, GLASS - 0.5, [(-2.9, 1.7, 0.02, 2.5, 0.85, "door")], 0.6, seed=8)
    for y in ARCHES:
        y = min(max(y, 0.62), LONG - 0.62)
        pier(part, WEST, y, 1)
        pier(part, EAST, y, -1)
    # A low plinth runs between the piers.
    for x, s, gaps in ((WEST, 1, (3.25, 1.5)), (EAST, -1, (2.9, 1.1))):
        for a, b in ((0, gaps[0] - gaps[1]), (gaps[0] + gaps[1], LONG)):
            if b - a > 0.2:
                stone(part, *sorted((x, x + s * 0.14)), a, b, 0, 0.8, "dressed", 0.08)
    lantern(part, WEST, 5.05, 3.55, math.pi / 2, 1.25)
    lantern(part, WEST, 21.7, 3.5, math.pi / 2, 1.1)
    return part.build()


def main_pipe():
    """The heating main: glazed ceramic with brass collars, around the corner of the west bathhouse and down into the plant room."""
    part = Part("baths_main")
    r, z = 1.0, 9.35
    out = -10.7 + 1.2
    beside = lambda y: out + 0.3 * (y + 9.55) / 8.6
    path = rounded_path([(-30, -9.55, z), (out, -9.55, z), (-9.2, -0.95, z), (-9.2, -0.95, 5.4)], 1.7, 12)
    part.tube(path, r, "baths_glaze", 32)
    # The main is made of curved plates. Seams run around it, and along it from ring to ring.
    along = [(Vector(b) - Vector(a)).normalized() for a, b in zip(path, path[1:])]
    side = [Vector((w.y, -w.x, 0)).normalized() if abs(w.z) < 0.9 else Vector((1, 0, 0)) for w in along]
    for k in range(8):
        a = TAU * (k + 0.5) / 8
        part.tube([Vector(p) + (s * math.cos(a) + w.cross(s) * math.sin(a)) * r * 0.995 for p, w, s in zip(path, along, side)], 0.014, "seam", 3, caps=False)
    joint = lambda a, b, k: part.tube([a, b], r * k, "seam", 32, caps=False)
    for x in [-29 + i * 1.1 for i in range(16)]:
        joint((x, -9.55, z), (x + 0.03, -9.55, z), 1.006)
    for y in [-7.4 + i * 1.1 for i in range(5)]:
        joint((beside(y), y, z), (beside(y), y + 0.03, z), 1.006)
    for h in (6.2, 7.0):
        joint((-9.2, -0.95, h), (-9.2, -0.95, h + 0.03), 1.006)

    def collar(at, way):
        at, way = Vector(at), Vector(way)
        for k in (-0.17, 0.17):
            part.tube([at + way * (k - 0.08), at + way * (k + 0.08)], r * 1.085, "brass", 24, smooth=False)
        part.tube([at - way * 0.2, at + way * 0.2], r * 1.045, "brass", 24, caps=False, smooth=False)
        u = way.orthogonal().normalized()
        v = way.cross(u)
        for i in range(18):
            d = u * math.cos(TAU * i / 18) + v * math.sin(TAU * i / 18)
            for k in (-0.17, 0.17):
                rivet(part, [at + way * k + d * r * 1.085], d, 0.04, "brass")

    part.at(-17, -9.55, z)
    steam.valve(part, r, 1.35)
    part.at(-20, -9.55, z)
    steam.bellows(part, r)
    part.at()
    steam.flange(part, (-30.06, -9.55, z), (-29.8, -9.55, z), 1.1)
    collar((-13.6, -9.55, z), (1, 0, 0))
    collar((-22, -9.55, z), (1, 0, 0))
    for y in (-7.25, -3.3):
        collar((beside(y), y, z), (0.035, 1, 0))
    # Iron brackets under the collars hold the main to the wall.
    for y in (-7.25, -3.3):
        face = -10.7
        part.box((face + 0.95, y, z - r - 0.16), (1.9, 0.42, 0.16), "riveted")
        part.box((face + 0.06, y, z - r - 0.95), (0.12, 0.42, 1.8), "riveted")
        part.tube(bezier((face + 0.1, y, z - r - 1.75), (face + 0.35, y, z - r - 1.1), (face + 0.9, y, z - r - 0.5), (face + 1.75, y, z - r - 0.24), 8), 0.13, "riveted", 4, smooth=False)
        part.box((face + 0.2, y, z - r - 1.72), (0.3, 0.5, 0.34), "riveted")
        rivet(part, [(face + 0.35, y + a, z - r - 1.72) for a in (-0.14, 0.14)], (1, 0, 0), 0.05)
        rivet(part, [(face + 1.7, y - 0.215, z - r - 0.16), (face + 0.3, y - 0.215, z - r - 0.16)], (0, -1, 0), 0.04)
    for x in (-13.6, -22):
        part.box((x, -8.9, z - r - 0.14), (0.42, 1.7, 0.16), "riveted")
        part.tube(bezier((x, -8.3, z - r - 1.6), (x, -8.6, z - r - 1), (x, -9, z - r - 0.5), (x, -9.7, z - r - 0.22), 8), 0.12, "riveted", 4, smooth=False)
    return part.build()


def hip_roof(part, x0, x1, y0, y1, z, rise, mat="copper", over=0.45, seam=0.6):
    """A hipped roof with standing seams and a gutter."""
    x0, x1, y0, y1 = x0 - over, x1 + over, y0 - over, y1 + over
    run = min(x1 - x0, y1 - y0) / 2 * 0.92
    a, b, c, d = Vector((x0, y0, z)), Vector((x1, y0, z)), Vector((x1, y1, z)), Vector((x0, y1, z))
    k = [Vector((x0 + run, y0 + run, z + rise)), Vector((x1 - run, y0 + run, z + rise)), Vector((x1 - run, y1 - run, z + rise)), Vector((x0 + run, y1 - run, z + rise))]
    for p, q, r, s in ((a, b, k[1], k[0]), (b, c, k[2], k[1]), (c, d, k[3], k[2]), (d, a, k[0], k[3])):
        part.add([p, q, r, s], [(0, 1, 2, 3)], mat)
        part.beam(p, s, 0.12, mat)
        long = (q - p).length
        along = (q - p) / long
        inward = Vector((-along.y, along.x, 0))
        for i in range(1, int(long / seam)):
            at = i * long / int(long / seam)
            t = min(1, at / run, (long - at) / run)
            foot = p + along * at
            part.beam(foot + Vector((0, 0, 0.03)), foot + inward * run * t + Vector((0, 0, rise * t + 0.03)), 0.05, mat)
        part.box(tuple((p + q) / 2 - inward * 0.08 + Vector((0, 0, -0.1))), (abs(along.x) * long + 0.2, abs(along.y) * long + 0.2, 0.22), "roof")
    part.add(k, [(0, 1, 2, 3)], mat)


def vent(part, x, y, z, size=1.0):
    """A cowl on a roof."""
    part.box((x, y, z), (0.9 * size, 0.9 * size, 0.7 * size), "copper")
    part.tube([(x, y, z + h * size) for h in (0.3, 0.42, 0.45, 1.1)], [r * size for r in (0.42, 0.42, 0.3, 0.3)], "roof", 16, smooth=False)
    part.tube([(x, y, z + h * size) for h in (1.08, 1.12, 1.24, 1.36, 1.42)], [r * size for r in (0.3, 0.52, 0.52, 0.3, 0.05)], "roof", 16)


def cornice(part, x0, x1, y0, y1, z, out=0.32, high=0.55):
    """The stone crown of a wall, stepped out in three courses."""
    for k, (o, h0, h1) in enumerate(((out * 0.35, 0, high * 0.36), (out * 0.7, high * 0.34, high * 0.62), (out, high * 0.6, high))):
        stone(part, x0 - o, x1 + o, y0 - o, y1 + o, z + h0, z + h1, "limestone")


def west_house():
    """The west bathhouse: tall doors under a red hood, and the main along its wall."""
    part = Part("baths_west")
    x, y0, y1, top = -10.7, -8.2, 0.0, 11.0
    # The wall towards the street, in two storeys. Along itself it runs north.
    face = math.pi / 2
    wall(part, x, 0, face, y0, -0.2, 0, 6.0, [(-4.45, 4.0, 0.02, 2.95, 0.42, "door")], 0.55, seed=11)
    wall(part, x, 0, face, y0, -0.2, 6.0, top, [(-5.15, 2.1, 6.55, 7.45, 0.75, "window")], 0.55, seed=12)
    # The wall towards the court, with three windows of their own size.
    wall(part, 0, y0, 0, -30, x, 0, 6.0, [(-15.6, 1.5, 1.2, 3.1, 0.75, "window"), (-20.4, 2.6, 0.02, 2.9, 0.9, "door"), (-25.6, 1.2, 1.4, 3.0, 0.6, "window")], 0.55, seed=13)
    wall(part, 0, y0, 0, -30, x, 6.0, top, [(-13.75, 1.7, 6.35, 7.6, 0.6, "window"), (-18.6, 1.3, 6.4, 7.5, 0.6, "window"), (-24.8, 2.2, 6.35, 7.4, 0.8, "window")], 0.55, seed=14)
    # The end wall, towards the brick houses.
    wall(part, -30, 0, -math.pi / 2, 0, 8.2, 0, top, [(4.3, 1.8, 1.2, 3.0, 0.9, "window")], 0.55, seed=15)
    stone(part, -30.04, x + 0.13, y0 - 0.13, -0.16, 5.86, 6.12, "limestone", 0.05)
    # Plinths, and a strip of large corner stones.
    for a, b in ((y0 - 0.16, -6.75), (-2.2, -0.9)):
        stone(part, x - 0.2, x + 0.2, a, b, 0, 1.25, "dressed", 0.12)
    for a, b in ((-30, -21.9), (-18.9, x + 0.19)):
        stone(part, a, b, y0 - 0.18, y0 + 0.2, 0, 1.25, "dressed", 0.12)
    cornice(part, -30, x, y0, -0.2, top)
    hip_roof(part, -30, x + 0.1, y0 - 0.1, 9, top + 0.72, 3.0)
    for vx, vy, size in ((-13.4, -5.2, 1.15), (-13.0, 1.6, 0.9), (-20, -3.5, 1.2)):
        vent(part, vx, vy, top + (2.2 if vx > -14 else 3.4), size)
    # The tower that takes the main down, at the corner of the pool.
    stone(part, -10.3, WEST + 0.05, -1.75, 0.05, 0, 5.15, "dressed")
    stone(part, -10.5, WEST + 0.25, -1.95, 0.0, 0, 1.0, "dressed", 0.14)
    stone(part, -10.5, WEST + 0.22, -1.95, 0.02, 4.85, 5.5, "limestone", 0.08)
    part.tube([(-9.2, -0.95, 5.5), (-9.2, -0.95, 5.75)], 1.1, "limestone", 28, smooth=False)
    # Between the tower and the pool the wall goes up to a low parapet.
    stone(part, x - 0.1, WEST - 0.0, -0.9, 0.0, 5.2, 11.9, "dressed")
    stone(part, x - 0.2, WEST + 0.12, -1.02, 0.1, 11.7, 12.0, "limestone", 0.05)
    hood(part, x, -7.05, -1.95, 5.65, 3.55, 2.5)
    lantern(part, x, -7.45, 3.75, face, 1.35)
    lantern(part, WEST + 0.05, -1.3, 3.3, face, 1.1)
    # Two more windows of the changing rooms look out over the roof.
    return part.build()


def hut():
    """The stairs from the changing rooms come up in this hut on the roof of the west wing. The origin is on the roof."""
    part = Part("baths_hut")
    wall(part, 0, -2.6, 0, -2.6, 2.6, 0, 8.4, [(-0.4, 1.3, 4.6, 6.4, 0.65, "window")], 0.4, seed=51)
    wall(part, 2.6, 0, math.pi / 2, -2.6, 2.6, 0, 8.4, [(0.3, 1.4, 0.02, 2.1, 0.7, "door")], 0.4, seed=52)
    wall(part, 0, 2.6, math.pi, -2.6, 2.6, 0, 8.4, [(0.7, 1.1, 5.0, 6.4, 0.55, "window")], 0.4, seed=53)
    wall(part, -2.6, 0, -math.pi / 2, -2.6, 2.6, 0, 8.4, seed=54)
    cornice(part, -2.6, 2.6, -2.6, 2.6, 8.4, 0.26, 0.42)
    hip_roof(part, -2.6, 2.6, -2.6, 2.6, 8.85, 1.5, "copper", 0.35, 0.5)
    vent(part, 0, 0, 10.4, 1.1)
    return part.build()


def hood(part, x, y0, y1, high, low, out, mat="canvas"):
    """A canvas hood on a folding frame, from `y0` to `y1` along a wall that faces east. The cloth sags between its ribs."""
    n, m = 24, 8
    verts, faces, uvs = [], [], []
    for i in range(n + 1):
        v = i / n
        for j in range(m + 1):
            u = j / m
            sag = 0.05 * math.sin(math.pi * u) * (0.4 + 0.6 * math.sin(math.pi * v * 4) ** 2) + 0.012 * math.sin(v * 60 + u * 3)
            verts.append((x + 0.05 + out * u, y0 + (y1 - y0) * v, high + (low - high) * u - sag))
            uvs.append((v, u))
    for i in range(n):
        for j in range(m):
            a = i * (m + 1) + j
            faces.append((a, a + 1, a + m + 2, a + m + 1))
    part.add(verts, faces, mat, True, uvs)
    # The valance hangs straight down, and its hem waves a little.
    verts, faces = [], []
    for i in range(n * 2 + 1):
        v = i / (n * 2)
        sway = 0.02 * math.sin(v * 41)
        verts += [(x + 0.05 + out, y0 + (y1 - y0) * v, low), (x + 0.07 + out + sway, y0 + (y1 - y0) * v, low - 0.42 - 0.03 * abs(math.sin(v * math.pi * 6)))]
        if i:
            faces.append((2 * i - 2, 2 * i - 1, 2 * i + 1, 2 * i))
    part.add(verts, faces, mat)
    for y in (y0, y1):
        part.beam((x + 0.03, y, high - 0.06), (x + out + 0.03, y, low - 0.05), 0.05, "riveted")
        part.beam((x + 0.03, y, low - 1.2), (x + out, y, low - 0.08), 0.06, "riveted")
        part.beam((x + 0.03, y, low - 0.08), (x + out, y, low - 0.08), 0.045, "riveted")
        part.box((x + 0.05, y, (high + low) / 2 - 0.75), (0.08, 0.12, high - low + 1.4), "riveted")
        part.box((x + 0.07, y, low - 1.2), (0.1, 0.2, 0.36), "riveted")
    part.tube([(x + 0.05 + out, y0, low - 0.02), (x + 0.05 + out, y1, low - 0.02)], 0.03, "riveted", 6)
    part.box((x + 0.08, (y0 + y1) / 2, high), (0.14, y1 - y0 + 0.2, 0.12), "riveted")


def east_house():
    """The east bathhouse: a cut corner with a round balcony, and one great window that looks down the approach."""
    part = Part("baths_east")
    top = 11.4
    # The plan, from the pool around the cut corner to the hill.
    a, b, c = (EAST, -2.6), (13.4, -5.4), (21.5, -5.4)
    cut = math.atan2(b[1] - a[1], b[0] - a[0])
    long = math.hypot(b[0] - a[0], b[1] - a[1])
    # Ground floor and first floor of the short wall beside the pool. It faces west, so along itself it runs south.
    wall(part, EAST, 0, -math.pi / 2, 0, 2.6, 0, 5.9, seed=21)
    wall(part, EAST, 0, -math.pi / 2, 0, 2.6, 5.9, top, seed=22)
    wall(part, *a, cut, 0, long, 0, 5.9, [(long / 2, 1.75, 0.02, 2.75, 0.88, "door")], 0.5, seed=23)
    wall(part, *a, cut, 0, long, 5.9, top, [(long / 2 - 0.1, 1.35, 6.3, 8.9, 0.68, "door")], 0.5, seed=24)
    wall(part, 0, b[1], 0, b[0], c[0], 0, 5.9, seed=25)
    wall(part, 0, b[1], 0, b[0], c[0], 5.9, top, [(16.35, 3.0, 6.75, 8.7, 1.5, "window")], 0.55, seed=26)
    outline = [(EAST, 0.0), a, b, c, (21.5, 0.0)]

    def ring(grow, z0, z1, mat="limestone"):
        # Every corner moves out along the average of the two walls that meet there.
        moved = []
        for i, p in enumerate(outline):
            q = Vector(p)
            n = Vector((0, 0))
            for u, v in ((outline[i - 1], p), (p, outline[(i + 1) % len(outline)])):
                d = (Vector(v) - Vector(u)).normalized()
                n += Vector((d.y, -d.x))
            moved.append(q + n * grow * 0.73)
        verts = [(p.x, p.y, z) for z in (z0, z1) for p in moved]
        k = len(moved)
        part.add(verts, [tuple(range(k))[::-1], tuple(range(k, 2 * k))] + [(i, (i + 1) % k, k + (i + 1) % k, k + i) for i in range(k)], mat)

    ring(-0.13, 5.78, 6.06)
    for g, z0, z1 in ((-0.12, top, top + 0.2), (-0.24, top + 0.18, top + 0.36), (-0.36, top + 0.34, top + 0.58)):
        ring(g, z0, z1)
    ring(-0.42, top + 0.56, top + 0.76, "roof")
    # The roof rises to a flat square with a cowl on it.
    peak = [(15.2, -1.2, top + 3.0), (15.2, -2.6, top + 3.0), (15.9, -3.3, top + 3.0), (18.5, -3.3, top + 3.0), (18.5, -1.2, top + 3.0)]
    eave = [(p[0] + g[0], p[1] + g[1], top + 0.74) for p, g in zip(outline, ((-0.5, 0.3), (-0.5, -0.2), (-0.2, -0.5), (0.4, -0.5), (0.4, 0.3)))]
    for i in range(5):
        p, q, r, s = Vector(eave[i]), Vector(eave[(i + 1) % 5]), Vector(peak[(i + 1) % 5]), Vector(peak[i])
        part.add([p, q, r, s], [(0, 1, 2, 3)], "copper")
        seams = max(2, round((q - p).length / 0.62))
        for k in range(seams + 1):
            t = k / seams
            part.beam(p.lerp(q, t) + Vector((0, 0, 0.03)), s.lerp(r, t) + Vector((0, 0, 0.03)), 0.055, "copper")
    part.add(peak, [tuple(range(5))], "copper")
    vent(part, 16.9, -2.2, top + 3.2, 1.35)
    vent(part, 13.4, -1.6, top + 2.1, 1.1)
    # A stack and a parapet where the house meets the pool.
    stone(part, EAST - 0.05, EAST + 2.4, -1.7, 2.8, DECK - 0.1, 12.6, "dressed")
    stone(part, EAST - 0.2, EAST + 2.55, -1.85, 2.95, 12.5, 12.8, "limestone", 0.06)
    # Plinth stones, and the great pier under the corner.
    stone(part, EAST - 0.16, EAST + 0.2, -2.7, 0, 0, 1.15, "dressed", 0.12)
    stone(part, 12.95, 14.75, -6.15, -5.2, 0, 4.9, "dressed", 0.1)
    stone(part, 12.75, 14.95, -6.35, -5.2, 0, 1.35, "dressed", 0.16)
    balcony(part, 12.35, -4.55, 6.05, 2.55, cut)
    lantern(part, EAST, -1.55, 3.7, -math.pi / 2, 1.3)
    return part.build()


def balcony(part, x, y, z, r, turn):
    """Two thirds of a round stone balcony on steel brackets. `turn` is the way the wall behind it runs."""
    n = 30
    # It bulges out from the wall, and both ends run back into the house.
    angle = lambda i: turn - math.pi - 0.42 + (math.pi + 0.84) * i / n
    spot = lambda i, k, h: (x + math.cos(angle(i)) * r * k, y + math.sin(angle(i)) * r * k, z + h)
    rows = [(0.0, 0.0), (1.0, 0.0), (1.0, -0.12), (0.965, -0.15), (0.965, -0.36), (0.9, -0.46), (0.74, -0.62), (0.5, -0.74), (0.0, -0.8)]
    verts = [spot(i, k, h) for k, h in rows for i in range(n + 1)]
    faces = [(a * (n + 1) + i, a * (n + 1) + i + 1, (a + 1) * (n + 1) + i + 1, (a + 1) * (n + 1) + i) for a in range(len(rows) - 1) for i in range(n)]
    part.add(verts, faces, ["limestone" if f // n < 4 else "dressed" for f in range(len(faces))])
    edge = [spot(i, 0.93, 0) for i in range(n + 1)]
    rail(part, edge, [edge[i] for i in range(0, n + 1, 3)], 1.12, "riveted", (0.2, 0.5, 0.8))
    # A curved bracket straight out from the wall and one to each side, down to the pier.
    for way, reach in ((turn - math.pi / 2, 2.2), (turn - math.pi / 2 - 0.85, 1.9), (turn - math.pi / 2 + 0.85, 1.9)):
        d = Vector((math.cos(way), math.sin(way), 0))
        base = Vector((x, y, 0)) + d * 0.25
        at = lambda k, h: tuple(base + d * k + Vector((0, 0, z + h)))
        part.tube([at(0, -0.72), at(reach * 0.92, -0.6)], 0.15, "riveted", 4, smooth=False)
        part.tube(bezier(at(0.0, -2.35), at(0.12, -1.6), at(reach * 0.45, -0.95), at(reach * 0.9, -0.7), 9), 0.17, "riveted", 4, smooth=False)
        part.tube([at(0, -2.5), at(0, -0.6)], 0.15, "riveted", 4, smooth=False)
        part.tube([at(0.2, -2.0), at(0.75, -0.75)], 0.07, "riveted", 4, smooth=False)
        part.box(at(0.02, -2.5), (0.42, 0.42, 0.3), "riveted")


def hanging(part, points, rng, size=0.17, count=60, spread=0.28, mats=("leaf", "pine", "leaf")):
    """Planting that trails down along a path."""
    points = [Vector(p) for p in points]
    for i in range(count):
        t = i / count * (len(points) - 1)
        k = min(int(t), len(points) - 2)
        c = points[k].lerp(points[k + 1], t - k)
        wide = spread * (1 - 0.55 * i / count)
        leaves(part, tuple(c), (wide, wide, 0.16), 2, rng.choice(mats), rng, size)


def planting():
    """What grows on the houses: ivy, trailing plants, and herbs in a trough."""
    part = Part("baths_planting")
    rng = random.Random(5)
    # Over the rail of the balcony.
    c = Vector((12.35, -4.55, 6.1))
    for a, long, count in ((-1.5, 3.9, 60), (-1.75, 1.3, 26)):
        out = Vector((math.cos(a), math.sin(a), 0))
        hanging(part, [c + out * 2.2 + Vector((0, 0, 0.55)), c + out * 2.62 + Vector((0, 0, 0.35)), c + out * 2.7 - Vector((0, 0, long * 0.4)), c + out * 2.55 - Vector((0, 0, long))], rng, 0.17, count, 0.42)
    leaves(part, tuple(c + Vector((math.cos(-1.6), math.sin(-1.6), 0)) * 2.35 + Vector((0, 0, 0.45))), (0.95, 0.5, 0.42), 80, "leaf", rng, 0.2)
    # Ivy down the wall towards the court.
    for x, z, long in ((-15.0, 6.0, 4.4), (-14.2, 6.1, 2.6), (-17.1, 6.0, 3.2), (-15.8, 6.2, 2.2), (-13.2, 6.0, 1.0)):
        hanging(part, [(x, -8.42, z + 0.2), (x + 0.1, -8.5, z - long * 0.5), (x + 0.45, -8.42, z - long)], rng, 0.19, 60, 0.5)
    # A stone trough in the corner of the court, with herbs and a few pink flowers.
    stone(part, -14.6, -8.3, -12.0, -11.0, -0.1, 1.4, "dressed")
    stone(part, -14.7, -8.2, -12.1, -10.9, 1.35, 1.52, "limestone", 0.04)
    for i in range(16):
        leaves(part, (-14.3 + i * 0.34, -11.45 + rng.uniform(-0.25, 0.25), 1.85 + rng.uniform(-0.1, 0.35)), (0.45, 0.45, 0.6), 34, rng.choice(["pine", "pine", "leaf"]), rng, 0.13)
    flowers(part, (-8.6, -11.4, 1.75), (0.45, 0.4, 0.3), 16, "pink", rng, 0.11)
    return part.build()


def flowers(part, center, size, count, mat, rng, head=0.13):
    """Round heads of small flowers on the outside of a bush. The game cuts petals out of each card, as it does with leaves."""
    for _ in range(count):
        d = Vector((rng.gauss(0, 1), rng.gauss(0, 1), abs(rng.gauss(0, 1)) * 0.9)).normalized()
        c = Vector(center) + Vector(d[i] * size[i] * rng.uniform(0.9, 1.08) for i in range(3))
        r = head * rng.uniform(0.75, 1.15)
        leaves(part, tuple(c), (r, r, r), 7, mat, rng, r * 0.72)


def pot():
    """A glazed stoneware pot of white hydrangea."""
    part = Part("baths_pot")
    rng = random.Random(1)
    part.tube([(0, 0, z) for z in (0, 0.05, 0.35, 0.7, 0.98, 1.08, 1.16, 1.16, 1.0)], [0.34, 0.37, 0.53, 0.58, 0.46, 0.42, 0.48, 0.40, 0.36], "stoneware", 24)
    part.tube([(0, 0, 1.03), (0, 0, 1.05)], 0.4, "soil", 16)
    leaves(part, (0, 0, 1.5), (0.78, 0.78, 0.5), 130, "pine", rng, 0.17)
    leaves(part, (0, 0, 1.62), (0.7, 0.7, 0.42), 46, "leaf", rng, 0.17)
    flowers(part, (0, 0, 1.62), (0.74, 0.74, 0.52), 17, "bloom", rng, 0.17)
    return part.build()


def shrub(name, heads):
    """A loose shrub about two meters wide, with or without pink flowers. Its origin is on top of the wall it grows behind."""
    part = Part(name)
    rng = random.Random(heads + 3)
    for x, y, z, size in ((0, 0, 0.35, 0.95), (0.35, 0.55, 0.2, 0.75), (-0.2, -0.6, 0.25, 0.8)):
        part.tube([(0, 0, -0.12), (x, y, z)], [0.04, 0.018], "trunk", 4, caps=False)
        leaves(part, (x, y, z), (size, size, size * 0.72), 62, "leaf" if y else "pine", rng, 0.2, stems=True)
        if heads:
            flowers(part, (x, y, z + 0.08), (size, size, size * 0.75), heads, "pink", rng, 0.17)
    return part.build()


def trail():
    """A plant that hangs three meters down the face of a wall. Its origin is on the edge, and it hangs to the south."""
    part = Part("baths_trail")
    rng = random.Random(7)
    hanging(part, [(0, 0.35, 0.22), (0, -0.12, 0.05), (0.08, -0.22, -1.2), (0.2, -0.16, -3.0)], rng, 0.18, 74, 0.5)
    return part.build()


SQUARE = -19.5
"""Where the upper walk ends."""


def approach():
    """The low wall that ends the upper walk, with chipped limestone on top, and the drain down the street."""
    part = Part("baths_approach")
    rng = random.Random(12)
    y, top = SQUARE - 0.35, 2.14
    spans = [(-36, -13.2, 0.0), (-13.2, -2.5, 0.09), (-2.5, -0.2, 0.0), (-0.2, 1.1, 0.07)]
    for a, b, up in spans:
        stone(part, a + 0.08, b - 0.08, y - 0.3, y + 0.3, 0, top - 0.25 + up, "dressed")
        cuts = [a] + sorted(a + (b - a) * (k + rng.uniform(-0.12, 0.12)) / max(1, round((b - a) / 2.3)) for k in range(1, max(1, round((b - a) / 2.3)))) + [b]
        for p, q in zip(cuts, cuts[1:]):
            stone(part, p + 0.008, q - 0.008, y - 0.44, y + 0.44, top - 0.27 + up, top + up + rng.uniform(-0.012, 0.012), "coping", 0.045)
    # An iron drain, with one slot every 9 cm.
    x = -7.2
    for s in (-1, 1):
        part.box((x + s * 0.2, (79 + SQUARE) / 2, 0.012), (0.07, 79 - SQUARE, 0.03), "riveted")
    for i in range(int((79 - SQUARE) / 0.18)):
        q = SQUARE + 0.1 + i * 0.18
        part.add([(x - 0.17, q, 0.02), (x + 0.17, q, 0.02), (x + 0.17, q + 0.075, 0.02), (x - 0.17, q + 0.075, 0.02)], [(0, 1, 2, 3)], "riveted")
    part.box((x, (79 + SQUARE) / 2, 0.004), (0.34, 79 - SQUARE, 0.004), "ink")
    return part.build()


def shop(part, y0, y1, high, seed, hood_=None, face=WEST, gable=False):
    """A narrow house on the street beyond the pool. Each has windows and a roof of its own."""
    rng = random.Random(seed)
    long = y1 - y0
    mat = rng.choice(["dressed", "lime", "dressed"])
    wall(part, face, 0, math.pi / 2, y0, y1, 0, 4.1, [(y0 + long * 0.3, long * rng.uniform(0.28, 0.36), 0.02, 2.6, rng.uniform(0.3, 0.6), "door"), (y0 + long * 0.75, long * rng.uniform(0.22, 0.3), 0.8, 2.5, rng.uniform(0.3, 0.6), "window")], 0.4, seed=seed, plain=True)
    floors = int((high - 4.1) / 3.1)
    for k in range(floors):
        count = rng.choice([2, 3]) if long > 7 else 2
        w = rng.uniform(0.95, 1.35)
        z = 4.1 + k * 3.1
        end = high if k == floors - 1 else z + 3.1
        wall(part, face, 0, math.pi / 2, y0, y1, z, end, [(y0 + long * (i + 0.5) / count, w, z + 0.75, z + 2.0, rng.choice([0.12, w / 2, 0.3]), "window") for i in range(count)], 0.35, mat, seed=seed * 7 + k, plain=True)
        stone(part, face - 0.2, face + 0.1, y0, y1, z - 0.1, z + 0.08, "limestone")
    # The back stands on the lower lane, two meters under the street, with a door for deliveries.
    back, foot = face - 10, -2.24
    for y in (y0, y1 - 0.4):
        stone(part, back + 0.4, face - 0.4, y, y + 0.4, foot, high, mat)
    wall(part, back, 0, -math.pi / 2, -y1, -y0, foot, 0.9, [(-y0 - long * 0.3, 1.3, foot + 0.22, -0.1, 0.3, "door"), (-y0 - long * 0.7, 1.0, -0.95, -0.2, 0.2, "window")], 0.4, seed=seed + 60, plain=True)
    stone(part, back - 0.5, back + 0.1, y0 + long * 0.3 - 0.9, y0 + long * 0.3 + 0.9, foot, foot + 0.2, "limestone")
    stone(part, back - 0.1, back + 0.1, y0, y1, 0.82, 1.0, "limestone")
    count = 3 if long > 8.5 else 2
    levels = [0.9 + (high - 0.9) * k / (floors + 1) for k in range(floors + 2)]
    for k, (z, end) in enumerate(zip(levels, levels[1:])):
        wall(part, back, 0, -math.pi / 2, -y1, -y0, z, end, [(-y0 - long * (i + 0.5) / count, 1.0, z + 0.8, z + 2.0, 0.14, "window") for i in range(count)], 0.35, mat, seed=seed * 9 + k, plain=True)
    cornice(part, face - 10, face, y0, y1, high, 0.28, 0.45)
    if gable:
        mid = (y0 + y1) / 2
        for x in (face, back):
            part.add([(x, y0, high + 0.45), (x, y1, high + 0.45), (x, mid, high + 3.2)], [(0, 1, 2)], mat)
        for a in (y0, y1):
            part.add([(face + 0.3, a, high + 0.4), (face - 10, a, high + 0.4), (face - 10, mid, high + 3.3), (face + 0.3, mid, high + 3.3)], [(0, 1, 2, 3)], "copper")
    else:
        hip_roof(part, face - 10, face, y0, y1, high + 0.5, 2.0, "copper", 0.3)
    part.box((face - 3, y0 + long * 0.2, high + 2.2), (0.8, 0.9, 3.6), "brick")
    if hood_:
        hood(part, face, y0 + long * 0.08, y1 - long * 0.08, 4.0, 2.95, 1.7, hood_)


def shops():
    """The street beyond the pool: small shops with their hoods out, on the way to the sea."""
    part = Part("baths_shops")
    shop(part, 32.2, 41.2, 10.6, 31, None)
    shop(part, 41.4, 49.4, 13.6, 32, "canvas", gable=True)
    shop(part, 49.6, 59.0, 11.0, 33, "canvas")
    shop(part, 59.2, 66.4, 14.2, 34, "coral", gable=True)
    shop(part, 66.6, 76.0, 10.8, 35, "canvas")
    return part.build()


def retaining():
    """The long wall that holds the hill back, in pours with a joint between them, and a stepped coping."""
    part = Part("baths_retaining")
    rng = random.Random(9)
    y = LONG + 0.02
    while y < 78:
        long = rng.uniform(3.4, 4.6)
        high = 5.6 + 0.02 * (y - LONG) + rng.uniform(-0.04, 0.04)
        stone(part, EAST + 0.02 * rng.random(), EAST + 0.8, y + 0.02, y + long - 0.02, 0, high, "concrete")
        stone(part, EAST - 0.12, EAST + 0.9, y + 0.01, y + long - 0.01, high - 0.02, high + 0.3, "limestone", 0.05)
        stone(part, EAST - 0.14, EAST + 0.3, y - 0.22, y + 0.22, 0, high - 0.25, "concrete")
        y += long
    # The walls of the garden beside the approach, one behind the other.
    for x, z, y0, y1 in ((14.15, 4.1, -40, -5.4), (17.6, 8.0, -40, -5.4)):
        cuts = [y0]
        while cuts[-1] < y1 - 3:
            cuts.append(cuts[-1] + rng.uniform(2.6, 3.8))
        cuts[-1] = y1
        stone(part, x, x + 0.7, y0, y1, 0, z - 0.3, "dressed")
        stone(part, x - 0.1, x + 0.3, y0, y1, 0, z - 3, "dressed", 0.08)
        for p, q in zip(cuts, cuts[1:]):
            stone(part, x - 0.14, x + 0.84, p + 0.01, q - 0.01, z - 0.32, z, "limestone", 0.05)
    return part.build()


def casing():
    """Riveted plates around the railway's pier, 25 m tall, that stand on the roof of the west wing."""
    part = Part("baths_casing")
    w, high = 1.55, 25.6
    for s in (-1, 1):
        for a in (-1, 1):
            part.box((s * w * 0.86, a * w * 0.93, high / 2), (0.5, 0.3, high), "riveted")
            part.box((s * w * 0.93, a * w * 0.86, high / 2), (0.3, 0.5, high), "riveted")
            rivet(part, [(s * w * 0.86 + q, a * (w * 0.93 + 0.15), 0.4 + k * 0.95) for k in range(26) for q in (-0.15, 0.15)], (0, a, 0), 0.04)
        part.box((s * (w - 0.12), 0, high / 2), (0.1, w * 1.7, high), "riveted")
        part.box((0, s * (w - 0.12), high / 2), (w * 1.7, 0.1, high), "riveted")
        part.box((0, s * (w - 0.03), high / 2), (0.16, 0.14, high), "riveted")
        part.box((s * (w - 0.03), 0, high / 2), (0.14, 0.16, high), "riveted")
    for k in range(6):
        part.box((0, 0, 0.2 + k * (high - 0.4) / 5), (w * 2.1, w * 2.1, 0.34), "riveted")
    return part.build()


def draped(part, x0, x1, y, z, front, back, mat, rng):
    """A towel over a rail that runs along X, with folds that open towards both hems."""
    cols, turn = 10, rng.uniform(0, TAU)
    rows = [(-1, back, 1.0), (-1, back * 0.55, 0.6), (-1, 0.03, 0.15), (0, -0.022, 0), (1, 0.03, 0.15), (1, front * 0.55, 0.6), (1, front, 1.0)]
    verts, uvs = [], []
    for s, drop, loose in rows:
        for c in range(cols + 1):
            u = c / cols
            fold = 0.02 * math.sin(TAU * u * 2 + turn) * loose
            verts.append((x0 + (x1 - x0) * u, y + s * 0.03 + fold, z - drop - 0.012 * loose * math.sin(TAU * u + turn)))
            uvs.append((u * (x1 - x0), z - drop * s))
    faces = [(r * (cols + 1) + c, r * (cols + 1) + c + 1, (r + 1) * (cols + 1) + c + 1, (r + 1) * (cols + 1) + c) for r in range(len(rows) - 1) for c in range(cols)]
    part.add(verts, faces, mat, True, uvs)


def towels():
    """An iron stand along X, 1.9 m wide, where bathers hang their towels to dry."""
    part = Part("baths_towels")
    rng = random.Random(4)
    for x in (-0.95, 0.95):
        part.tube([(x, 0, 0.04), (x, 0, 1.42)], 0.022, "riveted", 8)
        part.tube([(x, -0.3, 0.02), (x, -0.27, 0.05), (x, 0, 0.12), (x, 0.27, 0.05), (x, 0.3, 0.02)], 0.02, "riveted", 6)
        part.tube([(x, 0, 1.42), (x, 0, 1.47)], [0.034, 0.02], "brass", 8)
    for y, z in ((0, 1.36), (-0.14, 0.88)):
        part.tube([(-0.95, y, z), (0.95, y, z)], 0.017, "brass", 8)
        for x in (-0.95, 0.95):
            part.tube([(x, 0, z), (x, y, z)], 0.017, "riveted", 6)
    for x0, x1, y, z, front, back, mat in ((-0.86, -0.3, 0, 1.36, 0.72, 0.5, "linen"), (-0.2, 0.22, 0, 1.36, 0.46, 0.61, "teal_cloth"), (0.36, 0.84, 0, 1.36, 0.66, 0.44, "coral"), (-0.55, 0.05, -0.14, 0.88, 0.5, 0.36, "cream")):
        draped(part, x0, x1, y, z, front, back, mat, rng)
    return part.build()


def clogs():
    """A low shelf along X with the bathers' wooden clogs in pairs, its back at y = 0. One pair was kicked off in front."""
    part = Part("baths_clogs")
    rng = random.Random(9)
    for x in (-0.8, 0.8):
        part.box((x, -0.17, 0.25), (0.045, 0.32, 0.5), "wood")
    for z in (0.1, 0.36):
        for y in (-0.06, -0.17, -0.28):
            part.box((0, y, z), (1.6, 0.095, 0.022), "wood")
    part.box((0, -0.17, 0.505), (1.7, 0.36, 0.03), "wood")

    def clog(strap):
        part.box((0, 0, 0.035), (0.095, 0.25, 0.026), "wood", 0.96)
        for y in (-0.065, 0.075):
            part.box((0, y, 0.012), (0.085, 0.03, 0.026), "wood")
        arc = [(0.048 * math.cos(a), 0.035 + 0.055 * math.sin(a)) for a in (math.pi * k / 6 for k in range(7))]
        verts = [(x, y, 0.045 + (z - 0.035)) for x, z in arc for y in (-0.085, -0.02)]
        part.add(verts, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(6)], strap, True)

    for z in (0.112, 0.372):
        for i in range(6):
            if rng.random() < 0.3:
                continue
            strap = rng.choice(["indigo", "coral", "canvas", "ink"])
            for s in (-0.055, 0.055):
                part.at(-0.62 + i * 0.25 + s, -0.17 + rng.uniform(-0.02, 0.02), z, rz=rng.uniform(-0.12, 0.12))
                clog(strap)
    for x, y, rz in ((0.3, -0.62, 0.5), (0.46, -0.55, 0.15)):
        part.at(x, y, 0, rz=rz)
        clog("indigo")
    part.at()
    return part.build()


def foot_tap():
    """Where bathers rinse the street off their feet: a brass tap over a worn basin with a grating. Its back is at y = 0."""
    part = Part("baths_tap")
    stone(part, -0.42, 0.42, -0.26, 0, 0, 1.12, "dressed", 0.03)
    stone(part, -0.48, 0.48, -0.31, 0, 1.12, 1.22, "coping", 0.03)
    # The rim of the basin, and the water that stands in it.
    for x0, x1, y0, y1 in ((-0.62, 0.62, -1.15, -1.0), (-0.62, -0.47, -1.0, -0.26), (0.47, 0.62, -1.0, -0.26)):
        stone(part, x0, x1, y0, y1, 0, 0.2, "coping", 0.03)
    part.box((0, -0.63, 0.03), (0.94, 0.74, 0.06), "dressed")
    part.tube([(0, -0.63, 0.06), (0, -0.63, 0.068)], 0.13, "riveted", 14)
    for i in range(5):
        part.box((-0.08 + i * 0.04, -0.63, 0.0695), (0.014, 0.19, 0.004), "ink")
    for x in (-0.2, 0.2):
        part.tube([(x, -0.26, 0.74), (x, -0.27, 0.74)], 0.05, "brass", 12)
        part.tube(rounded_path([(x, -0.26, 0.74), (x, -0.46, 0.74), (x, -0.46, 0.62)], 0.06), 0.018, "brass", 8)
        part.tube([(x, -0.36, 0.74), (x, -0.36, 0.82)], 0.012, "brass", 6)
        for a in (0, math.pi / 2):
            part.beam((x - 0.05 * math.cos(a), -0.36 - 0.05 * math.sin(a), 0.82), (x + 0.05 * math.cos(a), -0.36 + 0.05 * math.sin(a), 0.82), 0.014, "brass")
    # A brush on a hook, and a cake of soap in its dish.
    part.box((0.3, -0.285, 0.93), (0.05, 0.03, 0.22), "wood")
    part.box((0.3, -0.31, 0.88), (0.05, 0.03, 0.1), "rope")
    part.box((-0.28, -0.32, 0.95), (0.15, 0.11, 0.02), "riveted")
    part.box((-0.28, -0.32, 0.975), (0.085, 0.055, 0.03), "cream", 0.85)
    return part.build()


def hamper():
    """The laundry cart of the attendants: a canvas bag in an iron frame on four wheels, full of used towels."""
    part = Part("baths_hamper")
    rng = random.Random(15)
    w, d = 0.5, 0.34
    ring = [(-w, -d), (w, -d), (w, d), (-w, d)]
    for x, y in ring:
        part.tube([(x, y, 0.14), (x, y, 0.9)], 0.016, "riveted", 6)
        part.tube([(x - 0.018, y, 0.07), (x + 0.018, y, 0.07)], 0.07, "ink", 12)
        part.box((x, y, 0.12), (0.055, 0.04, 0.06), "riveted")
    for z in (0.17, 0.9):
        for (x0, y0), (x1, y1) in zip(ring, ring[1:] + ring[:1]):
            part.tube([(x0, y0, z), (x1, y1, z)], 0.014, "riveted", 6)
    # The bag sags between its corners.
    n, rows = 24, [(0.9, 1.0, 0), (0.86, 1.02, 0), (0.6, 1.0, 0.03), (0.32, 0.94, 0.05), (0.2, 0.8, 0)]
    verts = []
    for z, wide, sag in rows:
        for i in range(n):
            t = i / n * 4
            (x0, y0), (x1, y1) = ring[int(t)], ring[(int(t) + 1) % 4]
            f = t % 1
            out = 1 - sag + sag * 2.4 * math.sin(math.pi * f)
            verts.append(((x0 + (x1 - x0) * f) * wide * out, (y0 + (y1 - y0) * f) * wide * out, z))
    part.add(verts, [(r * n + i, r * n + (i + 1) % n, (r + 1) * n + (i + 1) % n, (r + 1) * n + i) for r in range(len(rows) - 1) for i in range(n)], "linen", True)
    for x, y, z, size, mat, seed in ((-0.2, 0.02, 0.84, (0.27, 0.27, 0.15), "cream", 1), (0.2, -0.05, 0.86, (0.26, 0.23, 0.16), "teal_cloth", 2), (0.02, 0.12, 0.92, (0.24, 0.17, 0.11), "linen", 3)):
        part.blob((x, y, z), size, mat, 0.35, 2.6, seed)
    draped(part, 0.12, 0.4, -d, 0.915, 0.3, 0.14, "cream", rng)
    return part.build()


def baskets():
    """Two woven baskets and a tall one with a lid, as the shops along the street keep their goods in. They stand within 1.3 m along X."""
    part = Part("baths_baskets")
    rng = random.Random(21)

    def woven(x, y, foot, belly, mouth, high, rows, full=None):
        spokes = 16
        for r in range(rows):
            t = r / (rows - 1)
            wide = foot + (belly - foot) * math.sin(math.pi * min(t, 0.62) / 1.24) + (mouth - belly) * max(0, (t - 0.62) / 0.38)
            # Each round of cane goes in and out between the stakes, the other way around than the one below.
            ring = [(x + math.cos(TAU * i / spokes) * (wide + 0.008 * (-1) ** (i + r)), y + math.sin(TAU * i / spokes) * (wide + 0.008 * (-1) ** (i + r)), 0.015 + high * t) for i in range(spokes + 1)]
            part.tube(ring, high / rows * 0.56, "rope", 5, caps=False)
        part.tube([(x + math.cos(TAU * i / 18) * mouth, y + math.sin(TAU * i / 18) * mouth, high + 0.02) for i in range(19)], 0.024, "wood", 6, caps=False)
        part.tube([(x, y, 0.01), (x, y, 0.03)], foot, "wood", 14)
        if full:
            for i in range(16):
                a, out = i * 2.4, math.sqrt(i / 16) * mouth * 0.78
                size = rng.uniform(0.045, 0.06)
                part.blob((x + math.cos(a) * out, y + math.sin(a) * out, high - 0.02 + 0.09 * (1 - out / mouth)), (size, size, size), full, 0.08, 2, i, rings=5, sides=8)

    woven(-0.36, -0.02, 0.2, 0.29, 0.27, 0.42, 11, "orange")
    woven(0.24, -0.1, 0.17, 0.24, 0.23, 0.34, 9, "cream")
    woven(0.62, 0.16, 0.17, 0.25, 0.2, 0.68, 17)
    part.tube([(0.62, 0.16, 0.69), (0.62, 0.16, 0.72), (0.62, 0.16, 0.755)], [0.225, 0.2, 0.05], "rope", 16)
    part.tube([(0.62, 0.16, 0.75), (0.62, 0.16, 0.79)], 0.022, "wood", 8)
    return part.build()


def buoy():
    """A lifebuoy that hangs on a rail along X by its rope. The top of the ring is at z = 0, and it faces -Y."""
    part = Part("baths_buoy")
    ring = lambda a, r=0.3, y=-0.09: (r * math.sin(a), y, -0.37 + r * math.cos(a))
    for k in range(8):
        part.tube([ring(TAU * (k + i / 4) / 8) for i in range(5)], 0.07, "coral" if k % 2 else "cream", 9)
    for k in range(4):
        a = TAU * (k + 0.5) / 4
        part.tube([ring(a - TAU / 8 + TAU / 4 * i / 6, 0.385 + 0.035 * math.sin(math.pi * i / 6)) for i in range(7)], 0.011, "rope", 5)
    part.tube([(-0.05, -0.09, -0.02), (-0.03, -0.02, 0.05), (0.03, -0.02, 0.05), (0.05, -0.09, -0.02)], 0.014, "rope", 5)
    return part.build()


def lounger(name, towel):
    """A deck chair of wood and canvas that looks along -Y, with somebody's things beside it."""
    part = Part(name)
    rng = random.Random(len(towel))
    foot, seat, head = (0, -0.62, 0.3), (0, 0.08, 0.2), (0, 0.72, 0.94)
    for x in (-0.31, 0.31):
        part.beam((x, -0.66, 0.34), (x, 0.42, 0.03), 0.04, "wood")
        part.beam((x * 1.12, -0.5, 0.03), (x * 1.12, 0.76, 0.98), 0.04, "wood")
        part.beam((x * 1.2, 0.36, 0.6), (x * 1.2, 0.7, 0.05), 0.032, "wood")
    for y, z in ((-0.66, 0.34), (0.76, 0.98), (0.42, 0.04), (-0.5, 0.04)):
        part.tube([(-0.36, y, z), (0.36, y, z)], 0.018, "wood", 8)
    # The canvas hangs between the first and the last bar.
    rows, cols = 14, 6
    path = bezier((0, -0.66, 0.34), (0, -0.1, 0.02), (0, 0.3, 0.1), (0, 0.76, 0.98), rows)
    verts, uvs = [], []
    for r, (_, y, z) in enumerate(path):
        for c in range(cols + 1):
            u = c / cols
            verts.append(((u - 0.5) * 0.56, y, z - 0.03 * math.sin(math.pi * u) * math.sin(math.pi * r / (len(path) - 1))))
            uvs.append((u, r / rows * 2))
    part.add(verts, [(r * (cols + 1) + c, r * (cols + 1) + c + 1, (r + 1) * (cols + 1) + c + 1, (r + 1) * (cols + 1) + c) for r in range(len(path) - 1) for c in range(cols)], towel, True, uvs)
    draped(part, -0.24, 0.2, 0.76, 1.005, 0.42, 0.5, "linen", rng)
    # A glass and a book on the stone.
    part.tube([(0.56, -0.05, 0), (0.56, -0.05, 0.13)], [0.03, 0.037], "teal_cloth", 10)
    part.at(0.58, 0.2, 0, rz=0.4)
    part.box((0, 0, 0.018), (0.15, 0.21, 0.036), "canvas")
    part.box((0.004, 0, 0.018), (0.146, 0.2, 0.026), "cream")
    part.at()
    return part.build()


MODELS = {
    "baths-pool": pool,
    "baths-arch": arch,
    "baths-front": front,
    "baths-end": end,
    "baths-deck": deck,
    "baths-passage": passage,
    "baths-main": main_pipe,
    "baths-west": west_house,
    "baths-east": east_house,
    "baths-planting": planting,
    "baths-approach": approach,
    "baths-shops": shops,
    "baths-retaining": retaining,
    "baths-pot": pot,
    "baths-shrub": lambda: shrub("baths_shrub", 0),
    "baths-bloom": lambda: shrub("baths_bloom", 13),
    "baths-trail": trail,
    "baths-casing": casing,
    "baths-hut": hut,
    "baths-towels": towels,
    "baths-clogs": clogs,
    "baths-tap": foot_tap,
    "baths-hamper": hamper,
    "baths-baskets": baskets,
    "baths-buoy": buoy,
    "baths-lounger": lambda: lounger("baths_lounger", "awning_gold"),
    "baths-lounger-blue": lambda: lounger("baths_lounger_blue", "indigo"),
}
