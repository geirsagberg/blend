"""Saltcourt's building kit: homes, transit, steam, sun and market life."""

import math
import random

from kit import Part, bezier, person, rounded_path
from mathutils import Vector

TAU = 2 * math.pi


def railing(part, a, b, height=1.0, mat="steel", spacing=1.2):
    a, b = Vector(a), Vector(b)
    up = Vector((0, 0, height))
    count = max(1, round((b - a).length / spacing))
    for i in range(count + 1):
        p = a.lerp(b, i / count)
        part.beam(p, p + up, 0.06, mat)
    for h in (1.0, 0.5):
        part.beam(a + up * h, b + up * h, 0.07 if h == 1 else 0.04, mat)


def shrub(part, x, y, z, size, mat="pine", seed=0):
    rng = random.Random(seed)
    for i in range(3):
        s = size * rng.uniform(0.55, 0.9)
        part.blob((x + rng.uniform(-1, 1) * size * 0.6, y + rng.uniform(-1, 1) * size * 0.4, z + s * 0.5), (s, s * 0.85, s * 0.7), mat, 0.5, 2.2, seed + i, 6, 9, smooth=False)


def house(seed, width, depth, floors):
    """Stacked concrete rooms with deep slabs and warm windows. The front faces -Y."""
    rng = random.Random(seed)
    part = Part(f"house_{seed}")
    z = 0
    for floor in range(floors):
        h = 3.2
        w = width * rng.uniform(0.72, 1.0)
        d = depth * rng.uniform(0.8, 1.0)
        x = (width - w) / 2 * rng.choice((-1, 0, 1))
        mat = rng.choice(("concrete", "concrete", "concrete_dark"))
        part.box((x, 0, z + h / 2), (w, d, h), mat)
        part.box((x, -0.35, z + h), (w + 0.9, d + 1.3, 0.32), "slab")
        for face in ("front", "left", "right"):
            span = w if face == "front" else d
            bays = max(1, int(span / 2.3))
            bay = span / bays
            for b in range(bays):
                if rng.random() < 0.36:
                    continue
                c = -span / 2 + bay * (b + 0.5)
                ww, wh = bay * 0.72, rng.choice((1.5, 1.5, 2.2))
                zc = z + 0.55 + wh / 2 + (0.2 if wh < 2 else 0)
                lit = "window" if rng.random() < 0.55 else "glass"
                if face == "front":
                    part.box((x + c, -d / 2 - 0.02, zc), (ww + 0.2, 0.1, wh + 0.2), "frame")
                    part.box((x + c, -d / 2 - 0.06, zc), (ww, 0.08, wh), lit)
                    part.box((x + c + ww * 0.12, -d / 2 - 0.1, zc), (0.07, 0.07, wh), "frame")
                    part.box((x + c, -d / 2 - 0.1, zc + wh * 0.18), (ww, 0.07, 0.07), "frame")
                else:
                    s = -1 if face == "left" else 1
                    part.box((x + s * (w / 2 + 0.02), c, zc), (0.1, ww + 0.2, wh + 0.2), "frame")
                    part.box((x + s * (w / 2 + 0.06), c, zc), (0.08, ww, wh), lit)
                    part.box((x + s * (w / 2 + 0.1), c, zc), (0.07, 0.07, wh), "frame")
        if floor and rng.random() < 0.6:
            y = -d / 2 - 1.5
            part.box((x, -d / 2 - 0.75, z + 0.06), (w * 0.8, 1.6, 0.22), "slab")
            railing(part, (x - w * 0.4, y, z + 0.15), (x + w * 0.4, y, z + 0.15))
            shrub(part, x + w * 0.3, y + 0.3, z + 0.2, 0.55, rng.choice(("pine", "blossom")), seed + floor)
        z += h + 0.16
    part.box((-width * 0.2, depth * 0.1, z + 0.6), (1.6, 1.4, 1.2), "concrete_dark")
    part.tube([(width * 0.2, 0, z), (width * 0.2, 0, z + 2.4)], 0.22, "ceramic", 8)
    shrub(part, width * 0.1, depth * 0.2, z, 1.1, "pine", seed)
    return part.build()


def solar_fan():
    """A translucent fan of petals on a forked mast, about 26 m tall."""
    part = Part("solar_fan")
    petals, rows, cols = 9, 10, 4
    spread = math.radians(196)
    for p in range(petals):
        a0 = math.pi / 2 - spread / 2 + spread * p / petals
        a1 = a0 + spread / petals
        verts, uvs, faces = [], [], []
        for r in range(rows + 1):
            t = r / rows
            for c in range(cols + 1):
                s = c / cols
                a = a0 + (a1 - a0) * s
                scallop = 1 + 0.07 * math.sin(math.pi * s) * t
                rad = (1.2 + 16.5 * t) * scallop
                dish = 4.6 * t**1.7 - 0.5 * math.sin(math.pi * s) * t
                verts.append((rad * math.cos(a), -dish, 14 + rad * math.sin(a) * 0.86))
                uvs.append(((p + s) / petals, t))
        for r in range(rows):
            for c in range(cols):
                a = r * (cols + 1) + c
                faces.append((a, a + 1, a + cols + 2, a + cols + 1))
        part.add(verts, faces, "solar", True, uvs)
        rib = [verts[r * (cols + 1)] for r in range(rows + 1)]
        part.tube([Vector(v) + Vector((0, 0.12, 0)) for v in rib], [0.22 - 0.13 * i / rows for i in range(rows + 1)], "ceramic", 6)
        if p == petals - 1:
            part.tube([Vector(verts[r * (cols + 1) + cols]) + Vector((0, 0.12, 0)) for r in range(rows + 1)], 0.12, "ceramic", 6)
    part.tube(bezier((0, 1.5, 0), (0, 2.0, 6), (0, 1.2, 10), (0, 0, 14.5), 12), [0.95 - 0.045 * i for i in range(13)], "ceramic", 10)
    for s in (-1, 1):
        part.tube(bezier((0, 1.3, 7), (s * 1.5, 1.0, 10), (s * 5, -0.4, 14), (s * 8, -1.3, 18), 10), [0.5 - 0.035 * i for i in range(11)], "ceramic", 8)
    return part.build()


def canopy_truss():
    """The dark steel arm that holds a swing anchor. It reaches along +X; the anchor is at the origin."""
    part = Part("canopy_truss")
    n, bay = 9, 4.0
    def chord(i, side, top):
        x = 1.4 - i * bay
        lift = 1.6 + (i / n) ** 1.5 * 5.5
        return Vector((x, side * (0.8 + 0.12 * i), 0.7 + (lift if top else 0.0) - (i / n) ** 2 * 5))
    for side in (-1, 1):
        for i in range(n):
            part.beam(chord(i, side, True), chord(i + 1, side, True), 0.42, "steel")
            part.beam(chord(i, side, False), chord(i + 1, side, False), 0.46, "steel")
            part.beam(chord(i, side, False), chord(i, side, True), 0.26, "steel")
            a, b = (True, False) if i % 2 else (False, True)
            part.beam(chord(i, side, a), chord(i + 1, side, b), 0.24, "steel")
    for i in range(n + 1):
        for top in (True, False):
            part.beam(chord(i, -1, top), chord(i, 1, top), 0.22, "steel")
    part.box((0, 0, 0.42), (1.0, 1.9, 0.5), "steel")
    part.tube([(0, -0.18, 0), (0, 0.18, 0)], 0.42, "ceramic", 20, smooth=False)
    part.tube([(0, -0.24, 0), (0, 0.24, 0)], 0.16, "brass", 12, smooth=False)
    return part.build()


def viaduct():
    """24 m of elevated rail along +Y. The rail head is at z = 0."""
    part = Part("viaduct")
    length = 24
    part.box((0, 0, -0.55), (5.0, length, 0.5), "concrete")
    part.box((0, 0, -0.95), (3.8, length, 0.35), "concrete_dark")
    for s in (-1, 1):
        part.box((s * 2.55, 0, -0.35), (0.22, length, 0.85), "slab")
        part.box((s * 0.75, 0, -0.12), (0.14, length, 0.2), "steel")
        for i in range(8):
            y = -length / 2 + i * 3
            part.beam((s * 1.7, y, -1.1), (s * 1.7, y + 1.5, -2.9), 0.2, "steel")
            part.beam((s * 1.7, y + 1.5, -2.9), (s * 1.7, y + 3, -1.1), 0.2, "steel")
        part.box((s * 1.7, 0, -1.15), (0.36, length, 0.24), "steel")
        part.box((s * 1.7, 0, -2.95), (0.36, length, 0.3), "steel")
    for i in range(16):
        part.box((0, -length / 2 + 0.75 + i * 1.5, -0.26), (2.6, 0.35, 0.12), "wood")
    for i in range(5):
        part.box((0, -length / 2 + 2 + i * 5, -2.95), (3.4, 0.24, 0.24), "steel")
    return part.build()


def pier():
    """A flared viaduct pier. Its top is at z = 0 and it is 60 m tall."""
    part = Part("pier")
    part.box((0, 0, -0.6), (5.4, 2.8, 1.2), "slab")
    part.box((0, 0, -4.2), (1.9, 1.8, 6.0), "concrete", taper=1.7)
    part.box((0, 0, -33), (3.2, 2.9, 54), "concrete", taper=0.62)
    for z in (-12, -26, -40):
        part.box((0, 0, z), (3.1, 2.8, 0.5), "concrete_dark")
    return part.build()


def train_car(nose):
    """An 18 m commuter car along +Y with its floor at z = 1, windows you can see through, and riders."""
    part = Part("train_nose" if nose else "train_car")
    length, half, low, high = 18.0, 1.5, 1.55, 2.75
    y0, y1 = -length / 2 + 0.25, length / 2 - 0.25
    if nose:
        y1 -= 3.4
    section = [(1.05, 0.35), (1.42, 0.6), (half, 1.0), (half, low)]
    crown = [(half, high), (1.46, 3.05), (1.25, 3.38), (0.8, 3.58), (0.0, 3.66)]

    def shell(points, mats):
        for s in (-1, 1):
            for (xa, za), (xb, zb), mat in zip(points, points[1:], mats):
                quad = [(s * xa, y0, za), (s * xa, y1, za), (s * xb, y1, zb), (s * xb, y0, zb)]
                part.add(quad, [(0, 1, 2, 3)[::s]], mat, False)

    shell(section, ["steel", "ceramic", "ceramic"])
    shell(crown, ["ceramic", "purple", "ceramic", "ceramic"])
    bays = 6 if not nose else 5
    bay = (y1 - y0) / bays
    for s in (-1, 1):
        for b in range(bays + 1):
            y = y0 + b * bay
            part.box((s * (half - 0.04), max(y0 + 0.16, min(y1 - 0.16, y)), (low + high) / 2), (0.1, 0.32, high - low), "steel")
        part.box((s * (half + 0.012), (y0 + y1) / 2, low), (0.05, y1 - y0, 0.07), "steel")
        part.box((s * (half + 0.012), (y0 + y1) / 2, high), (0.05, y1 - y0, 0.07), "steel")
        # The painted livery: a purple sweep with a coral edge.
        n = 24
        for lo, hi, mat, off in ((0.0, 1.0, "purple", 0.012), (1.0, 1.28, "coral", 0.014)):
            verts, faces = [], []
            for i in range(n + 1):
                t = i / n
                y = y0 + (y1 - y0) * t
                wave = 0.10 + 0.42 * (0.5 + 0.5 * math.sin(t * TAU - 0.9))
                for k in (lo, hi):
                    verts.append((s * (half + off), y, min(low - 0.05, 1.0 + wave * k)))
            for i in range(n):
                a = i * 2
                faces.append((a, a + 2, a + 3, a + 1)[::s])
            part.add(verts, faces, mat)
    part.box((0, (y0 + y1) / 2, 0.98), (2.8, y1 - y0, 0.08), "wood")
    part.box((0, (y0 + y1) / 2, 3.0), (2.5, y1 - y0, 0.06), "window")
    for x in (-0.6, 0.6):
        part.box((x, (y0 + y1) / 2, 2.94), (0.22, y1 - y0 - 0.6, 0.08), "lamp")
    for y in (y0, y1):
        part.box((0, y, 2.0), (2.94, 0.12, 2.3), "awning_gold")
    part.box((0, (y0 + y1) / 2, 3.72), (1.0, (y1 - y0) * 0.6, 0.22), "concrete_dark")
    for y in (y0 + 1.4, y1 - 1.4):
        part.box((0, y, 0.45), (2.0, 2.0, 0.5), "steel")
    if nose:
        profile = [(0.35, 0.86), (1.0, 1.0), (1.55, 1.0), (2.75, 0.98), (3.2, 0.86), (3.6, 0.5)]
        steps = 7
        verts, faces, mats = [], [], []
        for i in range(steps + 1):
            t = i / steps
            for j, (z, w) in enumerate(profile):
                sweep = math.sin(t * math.pi / 2)
                k = math.sqrt(max(0, 1 - (sweep * 0.93) ** 2.4))
                drop = 1 - 0.42 * sweep**2 * (z / 3.6) ** 2
                verts.append((half * w * k, y1 + 3.5 * sweep * (1 - 0.13 * z / 3.6 * sweep), 0.35 + (z - 0.35) * drop))
        cols = len(profile)
        for s in (-1, 1):
            for i in range(steps):
                for j in range(cols - 1):
                    a = i * cols + j
                    mat = "ink" if j == 2 and i > 1 else ("purple" if j == 1 else "ceramic")
                    side = [(s * x, y, z) for x, y, z in verts]
                    part.add(side, [(a, a + cols, a + cols + 1, a + 1)[::s]], mat, False)
            roof = [(s * verts[i * cols + cols - 1][0], *verts[i * cols + cols - 1][1:]) for i in range(steps + 1)]
            mid = [(0, y, z) for _, y, z in roof]
            for i in range(steps):
                part.add([roof[i], roof[i + 1], mid[i + 1], mid[i]], [(0, 1, 2, 3)[::s]], "ceramic")
        part.box((0, y1 + 3.2, 1.0), (1.5, 0.3, 0.14), "lamp")
    rng = random.Random(4 if nose else 11)
    for i in range(9 if nose else 12):
        side = rng.choice((-1, 1))
        y = y0 + 1 + (y1 - y0 - 2) * (i + rng.random() * 0.6) / 12
        sitting = rng.random() < 0.4
        person(part, side * (0.95 if sitting else rng.uniform(0.3, 0.9)), y, 1.02, rz=-side * math.pi / 2 + rng.uniform(-0.5, 0.5), sitting=sitting, seed=i + (50 if nose else 0))
    return part.build()


def pipes():
    """Ceramic steam mains climbing a wall, with a turbine dome. The wall is at y = 0; the front is -Y."""
    part = Part("steam_mains")
    for x, r in ((-2.4, 1.0), (0.4, 0.85)):
        path = rounded_path([(x, -2, 0), (x, -2, 9), (x + 6, -2.6, 9), (x + 6, -2.6, 20), (x + 6, 2, 20)], 2.3, 8)
        part.tube(path, r, "ceramic", 18)
        for z in (2, 5.6):
            part.tube([(x, -2, z), (x, -2, z + 0.4)], r * 1.14, "brass", 18, smooth=False)
        for z in (12.5, 16.5):
            part.tube([(x + 6, -2.6, z), (x + 6, -2.6, z + 0.4)], r * 1.14, "brass", 18, smooth=False)
    part.tube([(-9, 0, 3.5), (-9, -4.5, 3.5)], 4.2, "ceramic", 32)
    part.tube([(-9, -4.5, 3.5), (-9, -4.9, 3.5)], [3.7, 3.4], "concrete_dark", 32, smooth=False)
    part.tube([(-9, -4.9, 3.5), (-9, -5.0, 3.5)], 2.9, "window", 32, smooth=False)
    for i in range(12):
        a = TAU * i / 12
        part.beam((-9 + 0.6 * math.cos(a), -5.1, 3.5 + 0.6 * math.sin(a)), (-9 + 3.1 * math.cos(a + 0.35), -5.1, 3.5 + 3.1 * math.sin(a + 0.35)), 0.26, "steel")
    part.tube([(-9, -4.9, 3.5), (-9, -5.4, 3.5)], 0.8, "brass", 16, smooth=False)
    for y in (-1.0, -3.4):
        part.tube([(-9, y, 3.5), (-9, y - 0.5, 3.5)], 4.4, "brass", 32, smooth=False)
    part.box((-3, -1.5, -0.3), (20, 7, 0.6), "concrete")
    return part.build()


def tree(kind, seed):
    rng = random.Random(seed)
    part = Part(f"tree_{kind}")
    if kind == "cypress":
        part.tube([(0, 0, 0), (0, 0, 1)], 0.16, "trunk", 7)
        part.blob((0, 0, 4.2), (0.85, 0.85, 3.9), "pine", 0.35, 2.5, seed, 12, 10, smooth=False)
        return part.build()
    lean = rng.uniform(0.6, 1.2)
    trunk = bezier((0, 0, 0), (0.2, 0, 1.4), (lean, 0.2, 2.2), (lean * 1.1, 0.2, 4.0), 8)
    part.tube(trunk, [0.26 - 0.02 * i for i in range(9)], "trunk", 8)
    leaf = "blossom" if kind == "blossom" else "pine"
    for i in range(7 if kind == "blossom" else 5):
        a = TAU * i / 5 + rng.uniform(-0.4, 0.4)
        reach = rng.uniform(0.8, 2.1) if i else 0
        z = 3.2 + rng.uniform(0, 1.7)
        c = Vector((lean + reach * math.cos(a), reach * math.sin(a), z))
        part.tube([trunk[5], c], 0.08, "trunk", 5)
        flat = 0.42 if kind == "pine" else 0.72
        s = rng.uniform(1.1, 1.65)
        part.blob(c, (s, s * 0.9, s * flat), leaf, 0.55, 2.4, seed + i, 8, 12, smooth=False)
    return part.build()


def market_stall(seed, awning):
    """A noodle counter with a scalloped awning, a cook and regulars. Customers sit on the -Y side."""
    rng = random.Random(seed)
    part = Part(f"stall_{seed}")
    w = 5.4
    part.box((0, 1.9, 1.5), (w, 0.2, 3.0), "wood")
    part.box((0, 1.78, 1.7), (w - 0.5, 0.06, 1.6), "window")
    for i in range(6):
        part.box((-w / 2 + 0.7 + i * 0.8, 1.7, 1.7), (0.07, 0.08, 1.7), "frame")
    part.box((0, 0.2, 0.5), (w, 0.8, 1.0), "wood")
    part.box((0, 0.1, 1.04), (w + 0.2, 1.1, 0.1), "slab")
    for x in (-w / 2, w / 2):
        part.beam((x, -0.9, 0), (x, -0.9, 2.7), 0.12, "steel")
        part.beam((x, 1.9, 0), (x, 1.9, 3.4), 0.12, "steel")
    stripes = 12
    for i in range(stripes):
        x0, x1 = -w / 2 - 0.3 + (w + 0.6) * i / stripes, -w / 2 - 0.3 + (w + 0.6) * (i + 1) / stripes
        mat = awning if i % 2 or (seed == 3 and i % 6) else "cream"
        top, mid, low = (2.1, 3.5), (0.4, 3.02), (-1.5, 2.62)
        verts = [(x, y, z) for y, z in (top, mid, low) for x in (x0, x1)]
        part.add(verts, [(0, 1, 3, 2), (2, 3, 5, 4)], mat)
        m = (x0 + x1) / 2
        part.add([(x0, -1.5, 2.62), (x1, -1.5, 2.62), (x1, -1.52, 2.4), (m, -1.52, 2.27), (x0, -1.52, 2.4)], [(0, 1, 2, 3, 4)], mat)
    for i in range(4):
        x = -w / 2 + 0.6 + i * (w - 1.2) / 3
        part.beam((x, -1.2, 2.6), (x, -1.2, 2.2), 0.025, "ink")
        part.blob((x, -1.2, 1.98), (0.2, 0.2, 0.25), "lamp", rings=8, sides=12)
        part.box((x, -1.2, 2.22), (0.18, 0.18, 0.05), "awning")
        part.tube([(x, -0.95, 0), (x, -0.95, 0.5)], [0.18, 0.16], "awning", 10)
        if rng.random() < 0.85:
            person(part, x, -0.95, 0.02, sitting=True, seed=seed * 10 + i)
        part.tube([(x, 0.0, 1.09), (x, 0.0, 1.2)], [0.09, 0.16], "ceramic", 12)
    part.tube([(0.9, 0.45, 1.09), (0.9, 0.45, 1.5)], 0.3, "ceramic", 14)
    person(part, -0.4, 1.1, 0, rz=math.pi, seed=seed + 90)
    return part.build()


def people_group(name, seed, count, running=False):
    rng = random.Random(seed)
    part = Part(name)
    for i in range(count):
        a = TAU * i / count
        r = rng.uniform(0.5, 1.1)
        person(part, r * math.cos(a), r * math.sin(a), 0, rz=a + math.pi / 2 + rng.uniform(-0.5, 0.5), seed=seed + i, running=running)
    return part.build()


def football_pitch():
    """A cantilevered rooftop pitch, 34 by 22 m, attached at +X."""
    part = Part("football_pitch")
    part.box((0, 0, -0.4), (36, 24, 0.8), "slab")
    part.box((0, 0, 0.03), (34, 22, 0.08), "pitch")
    line = lambda c, s: part.box((*c, 0.09), (*s, 0.04), "cream")
    for x in (-16.4, 0, 16.4):
        line((x, 0), (0.16, 20.8))
    for y in (-10.4, 10.4):
        line((0, y), (32.8, 0.16))
    for i in range(28):
        a, b = TAU * i / 28, TAU * (i + 1) / 28
        part.beam((3.2 * math.cos(a), 3.2 * math.sin(a), 0.09), (3.2 * math.cos(b), 3.2 * math.sin(b), 0.09), 0.13, "cream")
    for x in (-16.3, 16.3):
        for y in (-1.8, 1.8):
            part.beam((x, y, 0), (x, y, 2.2), 0.14, "cream")
        part.beam((x, -1.8, 2.2), (x, 1.8, 2.2), 0.14, "cream")
    for a, b in (((-17.5, -11.5), (17.5, -11.5)), ((-17.5, 11.5), (17.5, 11.5)), ((-17.5, -11.5), (-17.5, 11.5))):
        railing(part, (*a, 0), (*b, 0), 3.0, "steel", 2.9)
    for x, y in ((-16, -11.6), (16, -11.6), (-16, 11.6), (16, 11.6)):
        part.beam((x, y, 0), (x, y, 9), 0.24, "steel")
        part.box((x, y * 0.97, 9), (2.6, 0.4, 0.7), "lamp")
    for i in range(6):
        y = -10 + i * 4
        part.tube(bezier((18, y, -13), (10, y, -11), (-6, y, -6), (-17, y, -0.8), 10), [0.7 - 0.04 * k for k in range(11)], "concrete", 8)
    rng = random.Random(3)
    for i in range(10):
        person(part, rng.uniform(-14, 14), rng.uniform(-9, 9), 0.06, rz=rng.uniform(0, TAU), seed=i + 200, running=True)
    return part.build()


def sky_pool():
    """A glass-bottomed pool, 16 by 7 m, cantilevered from +X."""
    part = Part("sky_pool")
    part.box((0, 0, 0), (16, 7, 2.4), "teal")
    for y in (-3.6, 3.6):
        part.box((0, y, 1.35), (16.6, 0.5, 0.5), "slab")
        part.box((0, y, -1.25), (16.6, 0.4, 0.35), "steel")
    part.box((-8.1, 0, 1.35), (0.5, 7.6, 0.5), "slab")
    part.box((-8.1, 0, -1.25), (0.4, 7.6, 0.35), "steel")
    for i in range(1, 6):
        part.box((-8 + i * 2.7, 0, -1.25), (0.16, 7.2, 0.2), "steel")
    part.box((11, 0, 0), (6, 9, 3.6), "concrete")
    rng = random.Random(6)
    for i in range(3):
        x, y = rng.uniform(-6, 5), rng.uniform(-2, 2)
        part.blob((x, y, -1.24), (0.75, 0.2, 0.05), "indigo", rings=6, sides=10)
        part.blob((x + 0.95, y, -1.24), (0.16, 0.14, 0.05), "indigo", rings=6, sides=8)
        part.beam((x + 0.5, y, -1.24), (x + 1.3, y + 0.5, -1.24), 0.1, "indigo")
    for i in range(4):
        person(part, -6 + i * 4, 3.6, 1.6, sitting=True, rz=math.pi, seed=i + 300)
    return part.build()


def rooftop():
    """The starting terrace, 14 m wide, running along +Y from 0 to 26 with a clear run through the middle."""
    part = Part("rooftop")
    part.box((0, 11, -1.0), (15, 30, 2.0), "concrete")
    part.box((0, 11, -8), (13.4, 28.6, 12), "concrete_dark")
    part.box((0, 11, -2.2), (15.8, 30.8, 0.5), "slab")
    for i in range(10):
        part.box((0, -2.5 + i * 3, 0.012), (14, 0.05, 0.03), "concrete_dark")
    for x in (-3.4, 0.0, 3.4):
        part.box((x, 11, 0.012), (0.05, 29.6, 0.03), "concrete_dark")
    for s in (-1, 1):
        part.box((s * 7.3, 11, 0.45), (0.45, 30, 0.9), "slab")
        for i in range(4):
            y = 1 + i * 6.6
            part.box((s * 5.9, y, 0.35), (1.6, 3.4, 0.7), "concrete_dark")
            shrub(part, s * 5.9, y - 0.8, 0.65, 0.8, "pine", i + 5 * s)
            shrub(part, s * 5.9, y + 0.8, 0.65, 0.7, "blossom" if (i + s) % 2 else "grass", i + 9 * s)
    # The waist-high wall Pim vaults, and the lip Pim leaps from.
    part.box((0, 13.2, 0.52), (9.4, 0.7, 1.04), "slab")
    part.box((0, 13.2, 1.1), (9.8, 0.95, 0.12), "ceramic")
    part.box((0, 25.6, 0.1), (15, 0.8, 0.24), "ceramic")
    part.box((-4.2, 19.5, 0.8), (2.4, 2.0, 1.6), "concrete_dark")
    part.tube([(-4.2, 19.5, 1.6), (-4.2, 19.5, 1.95)], 0.7, "steel", 16, smooth=False)
    part.tube(rounded_path([(4.4, 17, 0), (4.4, 17, 1.6), (4.4, 23, 1.6), (4.4, 23, 0)], 0.7), 0.32, "ceramic", 14)
    # Washing lines.
    for y in (8.5,):
        part.beam((-7, y, 0), (-7, y, 3.8), 0.12, "steel")
        part.beam((7, y, 0), (7, y, 3.8), 0.12, "steel")
        part.beam((-7, y, 3.7), (7, y, 3.7), 0.03, "ink")
        rng = random.Random(int(y * 10))
        for i in range(8):
            x = -6 + i * 1.65
            if abs(x) < 3:
                continue
            h = rng.uniform(0.7, 1.3)
            mat = rng.choice(("cream", "awning", "indigo", "coral", "teal", "awning_gold", "purple"))
            cloth = [(x - 0.55 + 1.1 * k / 4, y + 0.12 * math.sin(k * 1.7 + r), 3.7 - h * r / 2) for r in range(3) for k in range(5)]
            part.add(cloth, [(r * 5 + k, r * 5 + k + 1, r * 5 + k + 6, r * 5 + k + 5) for r in range(2) for k in range(4)], mat, True)
    return part.build()


def sea_farm():
    """A floating ring farm, 30 m across."""
    part = Part("sea_farm")
    part.tube([(0, 0, 0), (0, 0, 0.8)], 14, "grass", 40, smooth=False)
    ring = [(15 * math.cos(TAU * i / 48), 15 * math.sin(TAU * i / 48), 0.7) for i in range(49)]
    part.tube(ring, 0.8, "slab", 6, caps=False, smooth=False)
    for i in range(7):
        part.box((0, -9 + i * 3, 0.95), (20 - abs(i - 3) * 3, 0.9, 0.3), "pine")
    for a in (0.4, 2.6, 4.4):
        part.box((15 * math.cos(a), 15 * math.sin(a), 2), (1.6, 1.6, 3.4), "concrete")
        part.box((15 * math.cos(a), 15 * math.sin(a), 3), (1.7, 1.7, 0.5), "window")
    return part.build()


def grapple():
    """The claw at the end of Pom's cable, 9 cm long. The cable meets it at the origin and it flies along +Y."""
    part = Part("grapple")
    part.tube([(0, 0, 0), (0, 0.012, 0), (0, 0.05, 0), (0, 0.075, 0)], [0.006, 0.011, 0.012, 0.004], "brass", 12, smooth=False)
    for i in range(3):
        a = TAU * i / 3
        out = lambda r, y: (math.cos(a) * r, y, math.sin(a) * r)
        part.tube(bezier(out(0.008, 0.045), out(0.030, 0.090), out(0.056, 0.060), out(0.050, 0.018), 9), [0.0055 - 0.0005 * k for k in range(10)], "steel", 7)
    return part.build()


def bird():
    """A gull with a flat wing pose; the film flaps it."""
    part = Part("bird")
    part.blob((0, 0, 0), (0.09, 0.34, 0.08), "ink", rings=6, sides=8)
    for s in (-1, 1):
        verts = [(0, 0.14, 0.03), (0, -0.12, 0.03), (s * 0.5, 0.18, 0.16), (s * 0.5, -0.06, 0.16), (s * 1.1, -0.08, 0.02)]
        part.add(verts, [(0, 1, 3, 2), (2, 3, 4)], "ink")
    return part.build()
