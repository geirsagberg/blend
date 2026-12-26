"""Saltcourt's building kit: homes, transit, steam, sun and market life."""

import math
import random

from kit import Part, bezier, person, rounded_path
from mathutils import Vector

TAU = 2 * math.pi


def shrub(part, x, y, z, size, mat="pine", seed=0):
    rng = random.Random(seed)
    for i in range(3):
        s = size * rng.uniform(0.55, 0.9)
        part.blob((x + rng.uniform(-1, 1) * size * 0.6, y + rng.uniform(-1, 1) * size * 0.4, z + s * 0.5), (s, s * 0.85, s * 0.7), mat, 0.5, 2.2, seed + i, 6, 9, smooth=False)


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
        part.tube([Vector(v) + Vector((0, 0.12, 0)) for v in rib], [0.22 - 0.13 * i / rows for i in range(rows + 1)], "steel", 6)
        if p == petals - 1:
            part.tube([Vector(verts[r * (cols + 1) + cols]) + Vector((0, 0.12, 0)) for r in range(rows + 1)], 0.12, "steel", 6)
    part.tube(bezier((0, 1.5, 0), (0, 2.0, 6), (0, 1.2, 10), (0, 0, 14.5), 12), [0.95 - 0.045 * i for i in range(13)], "steel", 10)
    for s in (-1, 1):
        part.tube(bezier((0, 1.3, 7), (s * 1.5, 1.0, 10), (s * 5, -0.4, 14), (s * 8, -1.3, 18), 10), [0.5 - 0.035 * i for i in range(11)], "steel", 8)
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

    shell(section, ["steel", "livery_dark", "livery"])
    shell(crown, ["livery", "livery", "roof", "roof"])
    bays = 6 if not nose else 5
    bay = (y1 - y0) / bays
    for s in (-1, 1):
        # Red wall stands between the windows, lined on the inside like the rest of the car.
        for b in range(bays + 1):
            a, z = max(y0, y0 + b * bay - 0.42), min(y1, y0 + b * bay + 0.42)
            part.box((s * (half - 0.03), (a + z) / 2, (low + high) / 2), (0.06, z - a, high - low), "livery")
            part.box((s * (half - 0.08), (a + z) / 2, (low + high) / 2), (0.04, z - a, high - low), "lining")
            for edge in (a, z):
                if y0 < edge < y1:
                    part.box((s * (half - 0.02), edge, (low + high) / 2), (0.1, 0.06, high - low), "steel")
        part.box((s * (half - 0.08), (y0 + y1) / 2, (1.0 + low) / 2), (0.04, y1 - y0, low - 1.0), "lining")
        part.box((s * (half - 0.1), (y0 + y1) / 2, high + 0.12), (0.04, y1 - y0, 0.26), "lining")
        part.box((s * (half + 0.012), (y0 + y1) / 2, low), (0.05, y1 - y0, 0.07), "steel")
        part.box((s * (half + 0.012), (y0 + y1) / 2, high), (0.05, y1 - y0, 0.07), "steel")
        # One pale line runs under the windows.
        part.box((s * (half + 0.004), (y0 + y1) / 2, 1.36), (0.02, y1 - y0, 0.07), "livery_line")
        # Sliding doors of bare metal, each leaf with a tall window.
        for y in (y0 + bay * 1.5, y1 - bay * 1.5):
            for leaf in (-1, 1):
                part.box((s * (half + 0.012), y + leaf * 0.37, 1.35), (0.05, 0.7, 0.72), "zinc")
                for edge in (0.07, 0.67):
                    part.box((s * (half + 0.012), y + leaf * edge, 2.22), (0.05, 0.1, 1.06), "zinc")
            for edge in (-0.9, 0.9):
                part.box((s * (half - 0.03), y + edge, (low + high) / 2), (0.06, 0.36, high - low), "livery")
                part.box((s * (half - 0.08), y + edge, (low + high) / 2), (0.04, 0.36, high - low), "lining")
            part.box((s * (half + 0.03), y, 1.88), (0.03, 0.03, 1.78), "ink")
    part.box((0, (y0 + y1) / 2, 0.98), (2.8, y1 - y0, 0.08), "wood")
    # Folded bellows close the gap to the next car, high enough to walk over.
    for end, out in ((y0, -1),) if nose else ((y0, -1), (y1, 1)):
        for i in range(4):
            part.box((0, end + out * (0.04 + i * 0.09), 2.3), (2.5 - 0.1 * (i % 2), 0.09, 2.6 - 0.1 * (i % 2)), "glove")
    part.box((0, (y0 + y1) / 2, 3.0), (2.5, y1 - y0, 0.06), "carriage")
    for y in (y0, y1):
        part.box((0, y, 2.0), (2.94, 0.12, 2.3), "livery")
        part.box((0, y + (0.08 if y == y0 else -0.08), 2.0), (2.8, 0.04, 2.0), "lining")
        part.add([(s * x, y, z) for s, points in ((-1, crown), (1, crown[-2::-1])) for x, z in points], [tuple(range(len(crown) * 2 - 1))], "livery")
    part.box((0, (y0 + y1) / 2, 3.72), (1.0, (y1 - y0) * 0.6, 0.22), "roof")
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
                    mat = "glass" if j == 2 and i > 1 else "livery"
                    side = [(s * x, y, z) for x, y, z in verts]
                    part.add(side, [(a, a + cols, a + cols + 1, a + 1)[::s]], mat, False)
            roof = [(s * verts[i * cols + cols - 1][0], *verts[i * cols + cols - 1][1:]) for i in range(steps + 1)]
            mid = [(0, y, z) for _, y, z in roof]
            for i in range(steps):
                part.add([roof[i], roof[i + 1], mid[i + 1], mid[i]], [(0, 1, 2, 3)[::s]], "roof")
        part.box((0, y1 + 3.2, 1.0), (1.5, 0.3, 0.14), "lamp")
    rng = random.Random(4 if nose else 11)
    for i in range(9 if nose else 12):
        side = rng.choice((-1, 1))
        y = y0 + 1 + (y1 - y0 - 2) * (i + rng.random() * 0.6) / 12
        sitting = rng.random() < 0.4
        person(part, side * (0.95 if sitting else rng.uniform(0.3, 0.9)), y, 1.02, rz=-side * math.pi / 2 + rng.uniform(-0.5, 0.5), sitting=sitting, seed=i + (50 if nose else 0))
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


def beam_bay():
    """4 m of the truss that Pom can catch, along +X, with a rail to bite on at z = 0."""
    part = Part("beam_bay")
    for y in (-0.55, 0.55):
        part.beam((-2, y, 1.7), (2, y, 1.7), 0.2, "steel")
        part.beam((-2, y, 0.42), (2, y, 0.42), 0.24, "steel")
        part.beam((-2, y, 0.42), (0, y, 1.7), 0.12, "steel")
        part.beam((0, y, 1.7), (2, y, 0.42), 0.12, "steel")
        part.beam((-2, y, 0.42), (-2, y, 1.7), 0.14, "steel")
    for x in (-2, 0):
        part.beam((x, -0.55, 0.42), (x, 0.55, 0.42), 0.12, "steel")
    part.tube([(-2, 0, 0.05), (2, 0, 0.05)], 0.18, "rail", 10)
    part.beam((-1, 0, 0.05), (-1, 0, 0.5), 0.1, "brass")
    part.beam((1, 0, 0.05), (1, 0, 0.5), 0.1, "brass")
    return part.build()


def washing():
    """12 m of washing along +X, hung from z = 0. The cloth flaps in the game."""
    part = Part("washing")
    part.tube([(-6, 0, 0), (0, 0, -0.25), (6, 0, 0)], 0.035, "ink", 5)
    rng = random.Random(21)
    x = -5.4
    colors = ["awning", "awning_gold", "indigo", "coral", "teal_cloth", "purple", "cream", "cream"]
    color = None
    line = lambda at: -0.25 * (1 - (at / 6) ** 2) - 0.02
    while x < 5:
        w, h = rng.choice([(1.7, 1.9), (1.2, 1.5), (0.75, 1.0), (0.6, 0.75), (1.0, 1.25)])
        w, h = w * rng.uniform(0.9, 1.1), h * rng.uniform(0.9, 1.1)
        # Pegs hold the cloth, and between them its edge droops and gathers into folds that open towards the hem.
        spans = max(1, round(w / 0.55))
        rows, cols = 9, spans * 6
        slant, turn = rng.uniform(-0.05, 0.05), rng.uniform(0, 6)
        verts, uvs, faces = [], [], []
        for r in range(rows + 1):
            v = r / rows
            for c in range(cols + 1):
                u = c / cols
                between = math.sin(math.pi * u * spans) ** 2
                fold = math.sin(TAU * u * spans + turn) * 0.045 + math.sin(TAU * u * spans * 0.5 + turn * 2) * 0.05 * v
                at = x + w * (0.5 + (u - 0.5) * (1 - 0.07 * math.sin(math.pi * v)))
                drop = 0.085 * between * (1 - 0.6 * v) + slant * u * v + 0.03 * math.sin(TAU * u * spans + turn) * v
                verts.append((at, fold * min(1, 0.25 + v * 1.6), line(at) - h * v - drop))
                uvs.append((u, 1 - v))
        for r in range(rows):
            for c in range(cols):
                a = r * (cols + 1) + c
                faces.append((a, a + 1, a + cols + 2, a + cols + 1))
        color = rng.choice([c for c in colors if c != color])
        part.add(verts, faces, color, True, uvs)
        for k in range(spans + 1):
            at = x + w * k / spans
            part.box((at, 0, line(at) - 0.01), (0.025, 0.05, 0.11), "wood")
        x += w + rng.uniform(0.08, 0.4)
    return part.build()


def goal():
    """A football goal that faces +Y."""
    part = Part("goal")
    for x in (-2.2, 2.2):
        part.beam((x, 0, 0), (x, 0, 2.1), 0.11, "ceramic")
        part.beam((x, 0, 2.1), (x, -1.2, 0), 0.05, "ceramic")
    part.beam((-2.2, 0, 2.1), (2.2, 0, 2.1), 0.11, "ceramic")
    for i in range(13):
        x = -2.2 + 4.4 * i / 12
        part.beam((x, 0, 2.1), (x, -1.2, 0), 0.02, "cream")
    for i in range(1, 6):
        t = i / 6
        part.beam((-2.2, -1.2 * t, 2.1 * (1 - t)), (2.2, -1.2 * t, 2.1 * (1 - t)), 0.02, "cream")
    return part.build()


def rail_bay():
    """6 m of single track along +Y. The rail head is at z = 0."""
    part = Part("rail_bay")
    for x in (-0.75, 0.75):
        part.box((x, 0, -0.08), (0.12, 6.1, 0.16), "steel")
    for i in range(6):
        part.box((0, -2.5 + i, -0.24), (2.3, 0.24, 0.16), "concrete_dark")
    for x in (-1.1, 1.1):
        part.beam((x, -3, -0.55), (x, 3, -0.55), 0.36, "steel")
        part.beam((x, -3, -1.7), (x, 3, -1.7), 0.3, "steel")
        part.beam((x, -3, -1.7), (x, 0, -0.55), 0.16, "steel")
        part.beam((x, 0, -0.55), (x, 3, -1.7), 0.16, "steel")
        part.box((x, 0, -1.87), (0.2, 6, 0.05), "rail")
    part.beam((-1.1, -3, -1.7), (1.1, -3, -1.7), 0.16, "steel")
    return part.build()


BORE = [(-3, -0.32), (-3, 4.2)] + [(-3 * math.cos(math.pi * i / 10), 4.2 + 3 * math.sin(math.pi * i / 10)) for i in range(1, 10)] + [(3, 4.2), (3, -0.32)]


def tunnel_ring():
    """3 m of the branch inside the hill, along +Y, seen from within. The rail head is at z = 0."""
    part = Part("tunnel_ring")
    for (xa, za), (xb, zb) in zip(BORE, BORE[1:]):
        part.add([(xa, -1.5, za), (xa, 1.5, za), (xb, 1.5, zb), (xb, -1.5, zb)], [(3, 2, 1, 0)], "concrete_dark", abs(xa - xb) > 0.01)
    # Each ring ends in a rib.
    inner = [(x * 0.93, min(z, 4.2) + max(0, z - 4.2) * 0.93) for x, z in BORE]
    for (xa, za), (xb, zb), (ua, va), (ub, vb) in zip(BORE, BORE[1:], inner, inner[1:]):
        for y, way in ((-1.5, 1), (-1.14, -1)):
            part.add([(xa, y, za), (xb, y, zb), (ub, y, vb), (ua, y, va)], [(0, 1, 2, 3)[::way]], "concrete")
        part.add([(ua, -1.5, va), (ua, -1.14, va), (ub, -1.14, vb), (ub, -1.5, vb)], [(3, 2, 1, 0)], "concrete")
    part.box((0, 0, -0.42), (6, 3, 0.2), "gravel")
    for x in (-0.75, 0.75):
        part.box((x, 0, -0.08), (0.12, 3, 0.16), "steel")
    for y in (-1, 0, 1):
        part.box((0, y, -0.24), (2.3, 0.24, 0.16), "concrete_dark")
    # A walk along one side, and cables along the other.
    part.box((2.5, 0, 0.1), (1, 3, 0.84), "slab")
    for z in (2.2, 2.42, 2.64):
        part.tube([(-2.86, -1.5, z), (-2.86, 1.5, z)], 0.055, "steel", 5, caps=False)
    return part.build()


def tunnel_lamp():
    """A lamp behind a cage on the wall of a tunnel."""
    part = Part("tunnel_lamp")
    part.box((2.9, 0, 4.1), (0.2, 0.5, 0.34), "steel")
    part.box((2.74, 0, 4.1), (0.16, 0.36, 0.22), "lamp")
    return part.build()


def tunnel_mouth():
    """The stone front of a tunnel. It faces +Y, and the hill closes around the back of it."""
    part = Part("tunnel_mouth")
    front, back = 0.6, -3.4
    rim = [(-3.0, -3), *BORE[1:-1], (3.0, -3)]
    # The face runs from the opening to a square outline.
    square = [(-5.6, -3), (-5.6, 3.2), (-5.6, 5.4), (-5.6, 7.4), (-5.2, 9.4), (-2.4, 9.4), (0, 9.4), (2.4, 9.4), (5.2, 9.4), (5.6, 7.4), (5.6, 5.4), (5.6, 3.2), (5.6, -3)]
    for (xa, za), (xb, zb), (ua, va), (ub, vb) in zip(rim, rim[1:], square, square[1:]):
        part.add([(xa, front, za), (xb, front, zb), (ub, front, vb), (ua, front, va)], [(0, 1, 2, 3)], "ashlar")
        part.add([(xa, front, za), (xa, back, za), (xb, back, zb), (xb, front, zb)], [(0, 1, 2, 3)], "concrete_dark")
        part.add([(ua, front, va), (ub, front, vb), (ub, back, vb), (ua, back, va)], [(0, 1, 2, 3)], "ashlar")
    # Wedge-shaped stones around the opening, the one at the top the largest.
    for i in range(13):
        a = math.pi * (i + 0.5) / 13
        deep = 0.95 if i == 6 else 0.72
        x, z = (3 + deep / 2) * math.cos(a), 4.2 + (3 + deep / 2) * math.sin(a)
        part.at(x, front, z, ry=math.pi / 2 - a)
        part.box((0, 0.06, 0), (0.78, 0.3, deep), "limestone")
    part.at()
    part.box((0, front - 0.7, 9.55), (11.8, 1.9, 0.34), "limestone")
    part.box((0, front + 0.12, 8.75), (11.2, 0.3, 0.26), "limestone")
    for s in (-1, 1):
        part.box((s * 5.1, front + 0.18, 3.0), (1.1, 0.5, 12), "ashlar")
    return part.build()


def leaves(part, center, size, count, mat, rng, leaf=0.5):
    """A crown of leaf cards. The game cuts the shape of the leaves out of each card."""
    for _ in range(count):
        d = Vector((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, 1))).normalized()
        c = Vector(center) + Vector(d[i] * size[i] * rng.uniform(0.55, 1.0) for i in range(3))
        u = (d.cross(Vector((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, 1))))).normalized()
        v = (d + Vector((rng.gauss(0, 0.5), rng.gauss(0, 0.5), rng.gauss(0, 0.5)))).cross(u).normalized()
        s = leaf * rng.uniform(0.7, 1.2)
        quad = [c - u * s - v * s, c + u * s - v * s, c + u * s + v * s, c - u * s + v * s]
        part.add(quad, [(0, 1, 2, 3)], mat, False, [(0, 0), (1, 0), (1, 1), (0, 1)])


def tree():
    """A broad citrus tree, about 5 m tall."""
    part = Part("tree")
    rng = random.Random(8)
    trunk = bezier((0, 0, -0.1), (0.2, 0.05, 0.9), (-0.2, 0.1, 1.6), (0.05, 0, 2.4), 8)
    part.tube(trunk, [0.17 - 0.009 * i for i in range(9)], "trunk", 9)
    for i in range(7):
        a = TAU * i / 7 + rng.uniform(-0.3, 0.3)
        r = rng.uniform(0.9, 1.6) if i else 0.1
        c = Vector((r * math.cos(a), r * math.sin(a), rng.uniform(2.9, 4.0) if i else 4.3))
        part.tube(bezier(trunk[5 + i % 3], trunk[8], (c.x * 0.6, c.y * 0.6, c.z - 0.6), c, 5), [0.08, 0.07, 0.06, 0.05, 0.035, 0.02], "trunk", 6)
        leaves(part, c, (1.05, 1.05, 0.8), 46, "leaf" if i % 3 else "pine", rng, 0.34)
    for _ in range(26):
        d = Vector((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, 0.7))).normalized()
        part.blob((d.x * 1.75, d.y * 1.75, 3.45 + d.z * 0.95), (0.075, 0.075, 0.075), "orange", rings=4, sides=7)
    return part.build()


def far_tree():
    """The same tree for hillsides, with fewer and larger leaves."""
    part = Part("far-tree")
    rng = random.Random(8)
    part.tube(bezier((0, 0, -0.1), (0.2, 0.05, 0.9), (-0.2, 0.1, 1.6), (0.05, 0, 2.9), 2), [0.17, 0.14, 0.09], "trunk", 4)
    for center, mat in (((0.9, 0.3, 3.3), "leaf"), ((-0.7, 0.8, 3.6), "pine"), ((-0.2, -0.9, 3.4), "leaf"), ((0.1, 0, 4.2), "pine")):
        leaves(part, center, (1.15, 1.15, 0.85), 19, mat, rng, 0.62)
    return part.build()


def bush():
    """A clump of planting 2 m wide that spills over whatever it stands on."""
    part = Part("bush")
    rng = random.Random(3)
    leaves(part, (0, 0, 0.25), (1.0, 0.42, 0.42), 52, "pine", rng, 0.24)
    leaves(part, (0.3, -0.35, -0.15), (0.6, 0.2, 0.5), 22, "leaf", rng, 0.2)
    return part.build()


def window(part, x, y, z, w, h, pane="pane", bars=1, frame="frame"):
    """A recessed window whose glass is 12 cm behind y."""
    part.box((x, y + 0.12, z), (w, 0.02, h), pane)
    for s in (-1, 1):
        part.box((x + s * (w / 2 - 0.03), y + 0.08, z), (0.06, 0.09, h), frame)
        part.box((x, y + 0.08, z + s * (h / 2 - 0.03)), (w, 0.09, 0.06), frame)
    for i in range(bars):
        part.box((x + w * ((i + 1) / (bars + 1) - 0.5), y + 0.09, z), (0.035, 0.05, h), frame)
    part.box((x, y + 0.09, z + h * 0.18), (w, 0.05, 0.035), frame)


def wall_around(part, w, h, holes, depth, mat):
    """A wall in the plane y = 0, w wide from the middle and h tall from z = 0, with rectangular holes in one row."""
    x = -w / 2
    for hx, hz, hw, hh in holes:
        part.box(((x + hx - hw / 2) / 2, depth / 2, h / 2), (hx - hw / 2 - x, depth, h), mat)
        part.box((hx, depth / 2, (hz - hh / 2) / 2), (hw, depth, hz - hh / 2), mat)
        part.box((hx, depth / 2, (hz + hh / 2 + h) / 2), (hw, depth, h - hz - hh / 2), mat)
        x = hx + hw / 2
    part.box(((x + w / 2) / 2, depth / 2, h / 2), (w / 2 - x, depth, h), mat)


def street_bay():
    """One window and one floor of a brick building, 3 m wide and 3.2 m tall. It faces -Y."""
    part = Part("street_bay")
    wall_around(part, 3, 3.2, [(0, 1.85, 1.3, 1.9)], 0.24, "brick")
    window(part, 0, 0.06, 1.85, 1.3, 1.9)
    part.box((0, -0.05, 0.84), (1.6, 0.3, 0.12), "slab")
    part.box((0, -0.01, 2.92), (1.7, 0.08, 0.26), "slab")
    part.box((-1.5, -0.03, 1.6), (0.34, 0.12, 3.2), "brick")
    part.box((0, -0.05, 0.06), (3, 0.12, 0.12), "brick_dark")
    return part.build()


def balcony_bay():
    """The same bay with an iron balcony."""
    part = Part("balcony_bay")
    wall_around(part, 3, 3.2, [(0, 1.3, 1.5, 2.5)], 0.24, "brick")
    window(part, 0, 0.06, 1.3, 1.5, 2.5)
    part.box((0, -0.01, 2.72), (1.8, 0.08, 0.26), "slab")
    part.box((-1.5, -0.03, 1.6), (0.34, 0.12, 3.2), "brick")
    part.box((0, -0.55, 0.0), (2.5, 1.1, 0.1), "steel")
    for x in (-1.0, 1.0):
        part.beam((x, -0.02, -0.75), (x, -0.95, -0.06), 0.07, "steel")
    part.box((0, -1.07, 1.02), (2.5, 0.05, 0.05), "steel")
    for x in (-1.23, 1.23):
        part.box((x, -0.55, 1.02), (0.05, 1.08, 0.05), "steel")
        part.box((x, -1.07, 0.52), (0.05, 0.05, 1.0), "steel")
    for i in range(13):
        part.box((-1.1 + i * 2.2 / 12, -1.07, 0.52), (0.022, 0.022, 0.96), "steel")
    return part.build()


def shop_bay():
    """A shop front at street level, 3 m wide and 3.2 m tall. It faces -Y."""
    part = Part("shop_bay")
    wall_around(part, 3, 3.2, [(0, 1.35, 2.4, 2.1)], 0.24, "render")
    window(part, 0, 0.06, 1.35, 2.4, 2.1, pane="window", bars=2)
    part.box((0, -0.08, 2.72), (2.8, 0.2, 0.42), "steel")
    part.box((0, -0.02, 3.1), (3, 0.16, 0.16), "slab")
    part.box((-1.5, -0.03, 1.5), (0.3, 0.12, 3.0), "slab")
    return part.build()


def home_bay():
    """One terraced home, 6 m wide, 3.2 m to the next floor and 7 m deep. It looks out over -Y; its front edge is at y = 0."""
    part = Part("home_bay")
    part.box((0, 3.5, -0.18), (6, 7, 0.36), "concrete")
    part.box((0, 0.09, 0.42), (6, 0.18, 0.86), "stucco")
    part.box((0, 0.42, 0.2), (6, 0.5, 0.42), "concrete_dark")
    for s in (-1, 1):
        part.box((s * 2.92, 4.0, 1.42), (0.16, 5.6, 2.84), "stucco")
    part.box((-2.1, 2.4, 1.42), (1.6, 0.3, 2.84), "stucco")
    part.box((0.75, 2.4, 2.72), (4.2, 0.3, 0.24), "stucco")
    for x in (-0.55, 0.85, 2.2):
        window(part, x, 2.3, 1.3, 1.34, 2.56, bars=0)
    part.box((0, 7, 1.42), (6, 0.2, 2.84), "render")
    return part.build()


def main_run():
    """12 m of ceramic steam main along +Y on two trestles. The ground is at z = 0 and the pipe's middle at z = 6."""
    part = Part("main_run")
    part.tube([(0, -6, 6), (0, 6, 6)], 0.95, "ceramic", 28, caps=False)
    for y in (-6, -2, 2):
        part.tube([(0, y - 0.02, 6), (0, y + 0.02, 6)], 0.965, "concrete_dark", 28, smooth=False)
    for y in (-4, 4):
        part.tube([(0, y - 0.2, 6), (0, y + 0.2, 6)], 1.06, "brass", 28, smooth=False)
        for s in (-1, 1):
            part.beam((s * 1.15, y, 0), (s * 1.15, y, 6.0), 0.2, "steel")
            part.box((s * 1.15, y, 0.04), (0.5, 0.5, 0.08), "steel")
        for z in (0.6, 4.75):
            part.beam((-1.15, y, z), (1.15, y, z), 0.16, "steel")
        part.beam((-1.15, y, 0.6), (1.15, y, 4.75), 0.08, "steel")
        part.beam((1.15, y, 0.6), (-1.15, y, 4.75), 0.08, "steel")
    return part.build()


def main_end():
    """The main comes along +Y at z = 6, bends at the origin and goes down into the street."""
    part = Part("main_end")
    part.tube(rounded_path([(0, -2, 6), (0, 1.2, 6), (0, 1.2, 0)], 1.9, 9), 0.95, "ceramic", 28)
    part.tube([(0, 1.2, 0), (0, 1.2, 0.5)], 1.35, "concrete_dark", 28, smooth=False)
    part.tube([(0, 1.2, 1.3), (0, 1.2, 1.7)], 1.06, "brass", 28, smooth=False)
    return part.build()


def roof_top():
    """What stands on a roof 18 m by 21 m: a parapet, a water tank, vents and a stair hut. The roof is at z = 0."""
    part = Part("roof_top")
    parapet(part)
    part.box((-4.6, 5.4, 1.3), (3.4, 4.4, 2.6), "brick")
    part.box((-4.6, 5.4, 2.66), (3.8, 4.8, 0.14), "roof")
    part.box((-4.6, 3.18, 1.05), (0.95, 0.06, 2.1), "steel")
    for x, y in ((-1.4, -1.4), (1.4, -1.4), (-1.4, 1.4), (1.4, 1.4)):
        part.beam((4 + x, -4 + y, 0), (4 + x, -4 + y, 2.4), 0.16, "steel")
    part.box((4, -4, 2.45), (3.6, 3.6, 0.14), "steel")
    part.tube([(4, -4, 2.5), (4, -4, 5.2)], 1.65, "wood", 24, smooth=False)
    part.tube([(4, -4, 5.2), (4, -4, 6.1)], [1.8, 0.1], "roof", 24, smooth=False)
    for z in (3.0, 3.9, 4.8):
        part.tube([(4, -4, z), (4, -4, z + 0.06)], 1.68, "steel", 24, smooth=False)
    for x, y in ((3.2, 6.2), (5.4, 6.8)):
        part.box((x, y, 0.75), (1.1, 1.1, 1.5), "brick")
        part.tube([(x, y, 1.5), (x, y, 2.6)], [0.3, 0.26], "ceramic", 14)
    return part.build()


def street_lamp():
    """A lamp post 5 m tall that leans its light over the street along +X."""
    part = Part("street_lamp")
    part.tube([(0, 0, 0), (0, 0, 0.5), (0, 0, 0.55), (0, 0, 4.9)], [0.13, 0.12, 0.07, 0.05], "steel", 10)
    part.tube(bezier((0, 0, 4.5), (0, 0, 5.2), (0.4, 0, 5.3), (0.9, 0, 5.2), 8), 0.035, "steel", 8)
    part.tube([(0.9, 0, 5.22), (0.9, 0, 5.02)], [0.08, 0.3], "steel", 16, smooth=False)
    part.tube([(0.9, 0, 5.02), (0.9, 0, 4.98)], 0.24, "lamp", 16)
    return part.build()


def arched_window(part, w, h, hole, sill, spring, depth, panes=(5, 5), above=0):
    """A brick wall in the plane y = 0 with one round-headed window, framed in stone and divided by iron bars. It faces -Y.
    The glass keeps its place in meters, counted from `above` meters over the workshop floor, so the room behind can be drawn."""
    r, n = hole / 2, 16
    arc = [(-r * math.cos(math.pi * i / n), spring + r * math.sin(math.pi * i / n)) for i in range(n + 1)]
    for s in (-1, 1):
        part.box((s * (r + w / 2) / 2, depth / 2, h / 2), (w / 2 - r, depth, h), "brick")
    part.box((0, depth / 2, sill / 2), (hole, depth, sill), "brick")
    for (xa, za), (xb, zb) in zip(arc, arc[1:]):
        part.add([(xa, 0, za), (xb, 0, zb), (xb, 0, h), (xa, 0, h)], [(0, 1, 2, 3)], "brick")
        part.add([(xa, 0, za), (xb, 0, zb), (xb, depth, zb), (xa, depth, za)], [(0, 3, 2, 1)], "slab")
    # The stones around the opening.
    outline = [(-r, sill), *arc, (r, sill)]
    band = 0.09 * hole**0.5 + 0.08
    for (xa, za), (xb, zb) in zip(outline, outline[1:]):
        def out(x, z):
            if z <= spring:
                return x + math.copysign(band, x), z
            k = 1 + band / r
            return x * k, spring + (z - spring) * k
        (xc, zc), (xd, zd) = out(xb, zb), out(xa, za)
        front = [(x, -0.09, z) for x, z in ((xa, za), (xb, zb), (xc, zc), (xd, zd))]
        back = [(x, 0.02, z) for _, x, z in ((0, xa, za), (0, xb, zb), (0, xc, zc), (0, xd, zd))]
        part.add(front + back, [(0, 1, 2, 3), (0, 4, 5, 1), (2, 6, 7, 3)], "slab")
    part.box((0, -0.12, spring + r + band * 0.6), (band * 1.3, 0.2, band * 2.2), "slab")
    part.box((0, -0.1, sill - 0.08), (hole + band * 2.6, 0.4, 0.16), "slab")
    # Glass and bars.
    y = depth * 0.7
    glass = [(-r, sill), (r, sill), *reversed(arc)]
    part.add([(x, y, z) for x, z in glass], [tuple(range(n + 3))], "hall", uvs=[(x, z + above) for x, z in glass])
    columns, rows = panes
    for i in range(columns + 1):
        x = -r + hole * i / columns
        top = spring + math.sqrt(max(0, r * r - x * x))
        wide = 0.1 if i in (0, columns) else 0.05
        part.box((x, y - 0.04, (sill + top) / 2), (wide, 0.09, top - sill), "frame")
    for i in range(rows + 1):
        z = sill + (spring + r - sill) * i / rows
        half = r if z <= spring else math.sqrt(max(0, r * r - (z - spring) ** 2))
        if half > 0.1:
            part.box((0, y - 0.04, z), (half * 2, 0.09, 0.05), "frame")
    part.tube([(x * 0.98, y - 0.04, spring + (z - spring) * 0.98) for x, z in arc], 0.06, "frame", 4, caps=False, smooth=False)


def hall_bay():
    """One bay of a workshop, 7 m wide and as tall as three floors, 9.6 m. It faces -Y."""
    part = Part("hall_bay")
    arched_window(part, 7, 9.6, 4.4, 1.3, 5.5, 0.45, (7, 8))
    part.box((0, -0.12, 0.45), (7, 0.24, 0.9), "concrete")
    part.box((-3.5, -0.2, 4.3), (0.95, 0.5, 8.6), "concrete")
    part.box((-3.5, -0.2, 8.75), (1.2, 0.7, 0.3), "slab")
    part.box((0, -0.16, 9.35), (7, 0.42, 0.5), "slab")
    return part.build()


def arch_bay():
    """A small round-headed window in brick, 3 m wide and 3.4 m tall. It faces -Y."""
    part = Part("arch_bay")
    arched_window(part, 3, 3.4, 1.7, 0.75, 1.85, 0.24, (4, 4), above=4)
    return part.build()


def viaduct_arch():
    """An iron arch between two piers 30 m apart along +Y. It carries the rails, whose head is at z = 0."""
    part = Part("viaduct_arch")
    rib = lambda y, drop=0: -2.3 - drop - 7.6 * (y / 14.4) ** 2
    steps = 12
    ys = [-14.4 + 28.8 * i / steps for i in range(steps + 1)]
    for x in (-1.25, 1.25):
        for drop in (0, 0.9):
            part.tube([(x, y, rib(y, drop)) for y in ys], 0.24, "steel", 4, smooth=False)
        part.tube([(x, y, rib(y, 1.12)) for y in ys], 0.09, "rail", 6, smooth=False)
        for i, y in enumerate(ys):
            part.beam((x, y, rib(y, 0.9)), (x, y, -1.8), 0.17, "steel")
            if i < steps:
                part.beam((x, y, rib(y, 0.9)), (x, ys[i + 1], rib(ys[i + 1])), 0.1, "steel")
        part.box((x, 0, -1.95), (0.36, 30, 0.22), "steel")
    for i, y in enumerate(ys):
        part.beam((-1.25, y, rib(y, 0.9)), (1.25, y, rib(y, 0.9)), 0.14, "steel")
        if i < steps:
            part.beam((-1.25, y, rib(y, 0.9)), (1.25, ys[i + 1], rib(ys[i + 1], 0.9)), 0.08, "steel")
    return part.build()


def ring(part, a, b, radius):
    part.tube([a, b], radius, "brass", 20, smooth=False)


def truss_main():
    """4 m of steam main along +X, resting on top of a truss whose rail is at z = 0."""
    part = Part("truss_main")
    part.tube([(-2, 0, 2.45), (2, 0, 2.45)], 0.6, "ceramic", 20, caps=False)
    ring(part, (-0.14, 0, 2.45), (0.14, 0, 2.45), 0.68)
    part.box((0, 0, 1.85), (0.34, 1.5, 0.22), "steel")
    for s in (-1, 1):
        part.beam((0, s * 0.7, 1.8), (0, s * 0.62, 2.5), 0.12, "steel")
    return part.build()


def truss_main_end():
    """The main leaves the truss along +X, passes the pier at the origin and turns down."""
    part = Part("truss_main_end")
    part.tube(rounded_path([(-0.1, 0, 2.45), (2.1, 0, 2.45), (2.1, 0, 0)], 1.4, 8), 0.6, "ceramic", 20, caps=False)
    ring(part, (0.45, 0, 2.45), (0.7, 0, 2.45), 0.68)
    ring(part, (2.1, 0, 0.95), (2.1, 0, 0.7), 0.68)
    return part.build()


def main_drop():
    """4 m of the same main standing up from the origin, held to a wall or a pier 2.1 m away along -X."""
    part = Part("main_drop")
    part.tube([(0, 0, 0), (0, 0, 4)], 0.6, "ceramic", 20, caps=False)
    ring(part, (0, 0, 1.9), (0, 0, 2.1), 0.68)
    part.beam((0, 0, 2), (-2.1, 0, 2), 0.16, "steel")
    return part.build()


def door_bay():
    """The same bay as `street_bay` with a door and a lamp over it, for floors that a footbridge leads to."""
    part = Part("door_bay")
    wall_around(part, 3, 3.2, [(0, 1.27, 1.5, 2.5)], 0.24, "brick")
    part.box((0, 0.2, 1.05), (1.5, 0.08, 2.1), "wood")
    window(part, 0, 0.06, 2.31, 1.5, 0.42, pane="window", bars=2)
    for s in (-1, 1):
        part.box((s * 0.8, -0.03, 1.27), (0.16, 0.12, 2.54), "slab")
    part.box((0, -0.05, 2.64), (1.9, 0.18, 0.22), "slab")
    part.box((0.55, 0.13, 1.05), (0.05, 0.08, 0.2), "brass")
    part.beam((0, -0.05, 2.95), (0, -0.4, 2.95), 0.05, "steel")
    part.blob((0, -0.4, 2.82), (0.13, 0.13, 0.15), "lamp", rings=6, sides=10)
    return part.build()


def rivets(part, points, mat="girder", size=0.045):
    for x, y, z in points:
        part.box((x, y, z), (size, size, size), mat)


def girder_bay():
    """4 m of riveted girder along +X. Its top is at z = 0, and the worn flange at z = -1 is what Pom holds on to."""
    part = Part("girder_bay")
    part.box((0, 0, -0.5), (4, 0.06, 0.9), "girder")
    part.box((0, 0, -0.03), (4, 0.46, 0.06), "girder")
    part.box((0, 0, -0.93), (4, 0.46, 0.06), "girder")
    part.box((0, 0, -0.98), (4, 0.4, 0.05), "rail")
    for s in (-1, 1):
        for z in (-0.12, -0.84):
            part.box((0, s * 0.09, z), (4, 0.12, 0.12), "girder")
        for x in (-1, 1):
            part.box((x, s * 0.13, -0.48), (0.09, 0.2, 0.84), "girder")
        # Two lengths meet under a plate.
        part.box((-2, s * 0.05, -0.48), (0.5, 0.05, 0.6), "girder")
        rivets(part, [(-2 + x, s * 0.085, -0.48 + z) for x in (-0.16, 0.16) for z in (-0.2, 0, 0.2)])
        rivets(part, [(x * 0.4 - 1.8, s * 0.155, z) for x in range(10) for z in (-0.12, -0.84)])
    return part.build()


def vault_bay():
    """A shallow brick vault under a floor, 4 m wide and 1 m long along +Y, resting on small steel beams. The floor is at z = 0."""
    part = Part("vault_bay")
    arc = [(x, -0.08 - 0.6 * (x / 2) ** 2) for x in (-2, -1.3, -0.45, 0.45, 1.3, 2)]
    for (xa, za), (xb, zb) in zip(arc, arc[1:]):
        part.add([(xa, -0.5, za), (xb, -0.5, zb), (xb, 0.5, zb), (xa, 0.5, za)], [(0, 1, 2, 3)], "brick_red")
        for y in (-0.5, 0.5):
            part.add([(xa, y, za), (xb, y, zb), (xb, y, 0), (xa, y, 0)], [(0, 1, 2, 3)], "brick_red")
    for x in (-2, 2):
        part.box((x, 0, -0.72), (0.26, 1, 0.05), "girder")
        part.box((x, 0, -0.5), (0.05, 1, 0.42), "girder")
    return part.build()


def tray_bay():
    """4 m of cable tray along +X. It lies at z = 0 and can hang from the hooks above it."""
    part = Part("tray_bay")
    for y in (-0.2, 0.2):
        part.box((0, y, 0.06), (4, 0.03, 0.12), "zinc")
    for i in range(8):
        part.box((-1.75 + i * 0.5, 0, 0.015), (0.06, 0.4, 0.03), "zinc")
    for y, r in ((-0.11, 0.05), (0, 0.035), (0.09, 0.045)):
        part.tube([(-2, y, 0.03 + r), (2, y, 0.03 + r)], r, "ink", 6, caps=False)
    for y in (-0.22, 0.22):
        part.box((-1, y, 0.28), (0.03, 0.03, 0.6), "zinc")
    part.box((-1, 0, -0.02), (0.05, 0.5, 0.04), "zinc")
    return part.build()


def hung_main():
    """4 m of steam main along +X, slung under a floor. It lies as high over the origin as `truss_main`, with a rail under it."""
    part = Part("hung_main")
    part.tube([(-2, 0, 2.45), (2, 0, 2.45)], 0.6, "ceramic", 20, caps=False)
    ring(part, (-0.1, 0, 2.45), (0.1, 0, 2.45), 0.68)
    ring(part, (-2, 0, 2.45), (-1.88, 0, 2.45), 0.66)
    for y in (-0.7, 0.7):
        part.box((0, y, 3.0), (0.12, 0.05, 1.3), "steel")
        part.beam((0, y, 2.5), (0, y * 0.2, 1.62), 0.07, "steel")
    part.box((0, 0, 3.6), (0.2, 1.7, 0.1), "steel")
    part.tube([(-2, 0, 1.6), (2, 0, 1.6)], 0.09, "rail", 8, caps=False)
    return part.build()


def jib_crane():
    """A crane on the wall of a workshop. Its arm reaches 7.5 m out along +X from the wall at x = 0, with its underside at z = 0."""
    part = Part("jib_crane")
    part.box((0.18, 0, 1.4), (0.3, 0.34, 4.4), "livery")
    for z in (-0.5, 3.3):
        part.box((0.06, 0, z), (0.12, 0.9, 0.5), "steel")
    part.box((3.9, 0, 0.46), (7.2, 0.3, 0.05), "livery")
    part.box((3.9, 0, 0.25), (7.2, 0.05, 0.4), "livery")
    part.box((3.9, 0, 0.03), (7.2, 0.3, 0.06), "rail")
    part.beam((0.3, 0, 3.4), (6.6, 0, 0.5), 0.09, "steel")
    part.beam((0.3, 0, 3.4), (3.4, 0, 0.5), 0.07, "steel")
    part.beam((0.3, 0, -0.6), (1.5, 0, 0.05), 0.12, "livery")
    # The hoist, with its hook drawn up out of the way.
    part.box((5.4, 0, -0.16), (0.7, 0.42, 0.3), "steel")
    part.tube([(5.4, -0.3, -0.16), (5.4, 0.3, -0.16)], 0.17, "brass", 12, smooth=False)
    part.beam((5.4, 0, -0.3), (5.4, 0, -1.2), 0.04, "ink")
    part.box((5.4, 0, -1.3), (0.22, 0.14, 0.26), "livery")
    part.tube(bezier((5.4, 0, -1.4), (5.65, 0, -1.6), (5.4, 0, -1.85), (5.25, 0, -1.62), 6), 0.035, "steel", 6)
    part.box((7.46, 0, 0.25), (0.08, 0.34, 0.5), "brass")
    return part.build()


def pier_walk():
    """An inspection walk 3 m wide on the face of a pier, with a service door and a lamp. It faces -Y; the pier's face is at y = 0."""
    part = Part("pier_walk")
    part.box((0, -0.5, -0.04), (3.4, 1, 0.08), "grating")
    for x in (-1.4, 0, 1.4):
        part.beam((x, -0.05, -0.1), (x, -1, -0.1), 0.1, "steel")
        if abs(x) < 1:
            part.beam((x, -0.05, -0.95), (x, -0.9, -0.15), 0.1, "steel")
    part.box((0, -0.06, -0.1), (3.4, 0.12, 0.2), "steel")
    for z in (0.55, 1.1):
        part.tube([(-1.68, -0.02, z), (-1.68, -0.97, z), (1.68, -0.97, z), (1.68, -0.02, z)], 0.025, "steel", 6, smooth=False)
    for x in (-1.68, -0.56, 0.56, 1.68):
        part.box((x, -0.97, 0.55), (0.05, 0.05, 1.1), "steel")
    part.box((0, -0.03, 1.08), (1.1, 0.08, 2.24), "steel")
    part.box((0, -0.08, 1.04), (0.9, 0.04, 2.06), "girder")
    part.box((0, -0.105, 1.6), (0.36, 0.02, 0.42), "window")
    part.box((0.34, -0.13, 1.0), (0.05, 0.08, 0.16), "brass")
    part.tube(rounded_path([(0.75, -0.03, 0.9), (0.75, -0.03, 2.75), (0.75, -0.5, 2.75), (0.75, -0.5, 2.6)], 0.12, 4), 0.025, "steel", 6)
    part.box((0.75, -0.05, 0.9), (0.22, 0.1, 0.34), "steel")
    part.tube([(0.75, -0.5, 2.62), (0.75, -0.5, 2.48)], [0.05, 0.2], "steel", 12, smooth=False)
    part.tube([(0.75, -0.5, 2.48), (0.75, -0.5, 2.45)], 0.15, "lamp", 12)
    return part.build()


def roof_light():
    """3 m of glazed roof light along +Y on a brick curb, 2 m wide. The roof is at z = 0."""
    part = Part("roof_light")
    for s in (-1, 1):
        part.box((s * 0.92, 0, 0.3), (0.16, 3, 0.6), "brick")
        part.box((s * 0.95, 0, 0.63), (0.3, 3, 0.06), "zinc")
        part.add([(s * 0.96, -1.5, 0.68), (s * 0.96, 1.5, 0.68), (0, 1.5, 1.3), (0, -1.5, 1.3)], [(0, 1, 2, 3)[::s]], "pane")
        for i in range(5):
            y = -1.5 + i * 0.75
            part.beam((s * 0.98, y, 0.69), (0, y, 1.33), 0.05, "frame")
    part.box((0, 0, 1.33), (0.22, 3, 0.05), "zinc")
    for y in (-1.5, 1.5):
        part.add([(-0.96, y, 0.6), (0.96, y, 0.6), (0, y, 1.3)], [(0, 1, 2)], "frame")
        part.box((0, y * 0.95, 0.3), (1.9, 0.14, 0.6), "brick")
    return part.build()


def bench():
    """A slatted bench 2 m long along +X, with its back at y = 0."""
    part = Part("bench")
    for y in (-0.12, -0.24, -0.36, -0.48):
        part.box((0, y, 0.45), (2, 0.1, 0.04), "wood")
    for z in (0.62, 0.76):
        part.box((0, -0.04, z), (2, 0.03, 0.1), "wood")
    for x in (-0.8, 0.8):
        part.box((x, -0.05, 0.42), (0.06, 0.05, 0.84), "steel")
        part.box((x, -0.46, 0.21), (0.06, 0.05, 0.42), "steel")
        part.box((x, -0.26, 0.41), (0.06, 0.46, 0.04), "steel")
    return part.build()


def line_pylon():
    """The head of a pylon on the orchard line. The two cables run along Y at x = -1.75 and 1.75, z = 0."""
    part = Part("line_pylon")
    part.box((0, 0, 0.5), (4.3, 0.22, 0.26), "girder")
    for s in (-1, 1):
        part.beam((0, 0, -1.4), (s * 1.6, 0, 0.42), 0.12, "girder")
        # Each cable lies in a shoe held from above, so whatever hangs from it can pass.
        part.box((s * 1.75, 0, 0.3), (0.12, 0.2, 0.3), "steel")
        part.box((s * 1.75, 0, 0.12), (0.2, 1.7, 0.12), "steel")
        for y in (-0.7, -0.25, 0.25, 0.7):
            part.tube([(s * 1.75 - 0.05, y, 0.1), (s * 1.75 + 0.05, y, 0.1)], 0.13, "brass", 10, smooth=False)
    part.box((0, 0, 0.75), (0.3, 0.3, 0.3), "steel")
    part.box((0, 0, 0.95), (0.18, 0.18, 0.12), "lamp")
    return part.build()


def line_wheel():
    """The great wheel at an end of the orchard line, which turns the cable around. The cables leave it as at `line_pylon`."""
    part = Part("line_wheel")
    rim = [(1.75 * math.cos(TAU * i / 28), 1.75 * math.sin(TAU * i / 28), 0) for i in range(29)]
    part.tube(rim, 0.14, "livery", 6, caps=False)
    for i in range(8):
        a = TAU * i / 8
        part.beam((0, 0, 0), (1.7 * math.cos(a), 1.7 * math.sin(a), 0), 0.1, "livery")
    part.tube([(0, 0, -0.3), (0, 0, 0.8)], 0.22, "brass", 14, smooth=False)
    part.box((0, 0, 0.6), (4.4, 0.4, 0.3), "girder")
    for s in (-1, 1):
        part.beam((0, 0, -2.4), (s * 2.1, 0, 0.5), 0.16, "girder")
    return part.build()


def crate(part, x, y, z, seed, w=1.2, d=0.8, h=0.5):
    """A slatted crate with its bottom at z, full of oranges."""
    rng = random.Random(seed)
    for k in range(3):
        for s in (-1, 1):
            part.box((x, y + s * d / 2, z + 0.09 + k * 0.17), (w, 0.03, 0.13), "wood")
            part.box((x + s * w / 2, y, z + 0.09 + k * 0.17), (0.03, d, 0.13), "wood")
    for sx in (-1, 1):
        for sy in (-1, 1):
            part.box((x + sx * (w / 2 - 0.03), y + sy * (d / 2 - 0.03), z + h / 2), (0.06, 0.06, h), "wood")
    part.box((x, y, z + 0.02), (w, d, 0.04), "wood")
    for i in range(6):
        for j in range(4):
            part.blob((x + (i - 2.5) * w / 6.4, y + (j - 1.5) * d / 4.5, z + h - 0.06 + rng.uniform(-0.03, 0.05)), (0.095, 0.095, 0.09), "orange", rings=4, sides=7)


def fruit_carrier():
    """A crate on its way along the orchard line, which runs along Y at the origin."""
    part = Part("fruit_carrier")
    for y in (-0.22, 0.22):
        part.tube([(-0.05, y, 0.1), (0.05, y, 0.1)], 0.1, "brass", 10, smooth=False)
    part.box((0.09, 0, 0.08), (0.05, 0.6, 0.12), "steel")
    part.tube([(0.09, 0, 0.05), (0.09, 0, -0.5), (0, 0, -0.7), (0, 0, -1.0)], 0.03, "steel", 6)
    for s in (-1, 1):
        part.beam((0, 0, -1.0), (0.36, s * 0.55, -1.75), 0.035, "steel")
        part.beam((0, 0, -1.0), (-0.36, s * 0.55, -1.75), 0.035, "steel")
    part.at(rz=math.pi / 2)
    crate(part, 0, 0, -2.2, 3)
    part.at()
    return part.build()


def fruit_crates():
    """Crates of oranges, stacked and ready to go."""
    part = Part("fruit_crates")
    crate(part, 0, 0, 0, 5)
    part.at(0.05, 0.02, 0.5, rz=0.12)
    crate(part, 0, 0, 0, 6)
    part.at(1.35, 0.1, 0, rz=-0.3)
    crate(part, 0, 0, 0, 7)
    part.at()
    return part.build()


def service_bay():
    """A walk 5 m wide on the face of a great pier, with a lit door, a valve, gauges and lamps. It faces -Y; the pier's face is at y = 0.
    The walk reaches past the pier at -X, where a steam main comes down at x = -2.4, y = 1.7."""
    part = Part("service_bay")
    left, right = -3.1, 1.75
    middle, wide = (left + right) / 2, right - left
    part.box((middle, -0.62, -0.04), (wide, 1.24, 0.08), "grating")
    for y in (-0.05, -1.22):
        part.box((middle, y, -0.12), (wide, 0.09, 0.24), "girder")
    for x in (-1.6, 0, 1.6):
        part.box((x, -0.62, -0.14), (0.1, 1.2, 0.2), "girder")
        part.box((x, -0.04, -0.75), (0.24, 0.08, 1.4), "girder")
        part.beam((x, -0.06, -1.35), (x, -1.12, -0.24), 0.13, "girder")
        rivets(part, [(x + s * 0.07, -0.09, z) for s in (-1, 1) for z in (-1.35, -1.1, -0.5, -0.3)])
    # The rail bends around both ends.
    for z in (0.12, 0.6, 1.1):
        r = 0.03 if z > 0.2 else 0.045
        part.tube(rounded_path([(right, -0.02, z), (right, -1.2, z), (left, -1.2, z), (left, 0.6, z)], 0.14, 4), r, "steel", 8)
    for x in (left, -1.95, -0.75, 0.5, right):
        part.box((x, -1.2, 0.55), (0.055, 0.055, 1.1), "steel")
    # The door stands in a deep frame, with a lit pane in it and one above.
    part.box((0.35, -0.05, 1.42), (1.5, 0.16, 2.84), "slab")
    part.box((0.35, -0.12, 1.33), (1.16, 0.08, 2.66), "steel")
    part.box((0.35, -0.15, 1.04), (1.0, 0.06, 2.06), "girder")
    part.box((0.35, -0.17, 2.36), (0.96, 0.04, 0.4), "window")
    part.box((0.35, -0.185, 1.55), (0.5, 0.02, 0.62), "window")
    for x in (0.1, 0.35, 0.6):
        part.box((x, -0.2, 1.55), (0.025, 0.02, 0.62), "steel")
    part.box((0.35, -0.19, 0.3), (0.86, 0.02, 0.4), "brass")
    part.box((0.74, -0.21, 1.02), (0.05, 0.08, 0.2), "brass")
    rivets(part, [(0.35 + s * 0.46, -0.185, 0.12 + k * 0.23) for s in (-1, 1) for k in range(9)], size=0.035)
    # A swan-neck lamp over the door.
    part.tube(rounded_path([(1.35, -0.05, 1.3), (1.35, -0.05, 3.5), (1.35, -0.75, 3.5), (1.35, -0.75, 3.25)], 0.2, 6), 0.03, "steel", 8)
    part.box((1.35, -0.07, 1.25), (0.3, 0.14, 0.46), "steel")
    part.tube([(1.35, -0.75, 3.28), (1.35, -0.75, 3.2), (1.35, -0.75, 3.04)], [0.06, 0.12, 0.34], "steel", 16)
    part.tube([(1.35, -0.75, 3.06), (1.35, -0.75, 3.0)], 0.17, "lamp", 14)
    # A branch from the main feeds the gauges, through a valve with a red wheel.
    part.tube(rounded_path([(-2.4, 1.2, 1.15), (-2.4, -0.35, 1.15), (-1.0, -0.35, 1.15), (-1.0, -0.35, 5.6)], 0.3, 6), 0.13, "ceramic", 14)
    for a, b in (((-2.4, 0.55, 1.15), (-2.4, 0.43, 1.15)), ((-1.85, -0.35, 1.15), (-1.73, -0.35, 1.15)), ((-1.0, -0.35, 2.2), (-1.0, -0.35, 2.32)), ((-1.0, -0.35, 4.2), (-1.0, -0.35, 4.32))):
        ring(part, a, b, 0.19)
    for z in (2.26, 4.26):
        part.box((-1.0, -0.12, z), (0.3, 0.24, 0.1), "steel")
    part.tube([(-1.5, -0.35, 1.15), (-1.5, -0.78, 1.15)], 0.035, "brass", 8)
    wheel = [(-1.5 + 0.24 * math.cos(TAU * i / 18), -0.78, 1.15 + 0.24 * math.sin(TAU * i / 18)) for i in range(19)]
    part.tube(wheel, 0.028, "livery", 6, caps=False)
    for i in range(3):
        c, s = 0.24 * math.cos(math.pi * i / 3), 0.24 * math.sin(math.pi * i / 3)
        part.beam((-1.5 - c, -0.78, 1.15 - s), (-1.5 + c, -0.78, 1.15 + s), 0.03, "livery")
    for x, z in ((-0.62, 1.75), (-0.62, 2.1)):
        part.tube([(x, -0.02, z), (x, -0.12, z)], 0.14, "brass", 16, smooth=False)
        part.tube([(x, -0.12, z), (x, -0.13, z)], 0.115, "cream", 16, smooth=False)
        part.beam((x, -0.135, z), (x + 0.06, -0.135, z + 0.07), 0.014, "ink")
    # A second lamp under the walk lights the brackets and the pier below.
    part.tube([(-0.8, -0.6, -0.16), (-0.8, -0.6, -0.36)], [0.06, 0.2], "steel", 14)
    part.tube([(-0.8, -0.6, -0.35), (-0.8, -0.6, -0.4)], 0.13, "lamp", 12)
    return part.build()


def loft_bay():
    """One floor of a warehouse, 5.25 m wide and 3.2 m tall, with a steel window from pier to pier. It faces -Y."""
    part = Part("loft_bay")
    wall_around(part, 5.25, 3.2, [(0, 1.72, 4.3, 2.1)], 0.3, "brick")
    window(part, 0, 0.1, 1.72, 4.3, 2.1, bars=6)
    for z in (1.25, 1.75):
        part.box((0, 0.19, z), (4.3, 0.05, 0.03), "frame")
    # The middle panes open for air.
    part.box((0, 0.1, 2.0), (1.2, 0.05, 0.05), "frame")
    part.box((0, -0.04, 0.6), (4.5, 0.26, 0.13), "slab")
    part.box((0, -0.02, 2.95), (5.25, 0.12, 0.3), "girder")
    rivets(part, [(-2.4 + i * 0.4, -0.09, z) for i in range(13) for z in (2.86, 3.04)], size=0.04)
    part.box((-2.62, -0.08, 1.6), (0.7, 0.26, 3.2), "brick")
    return part.build()


def tall_bay():
    """Two floors behind one tall window between slim piers, 2.625 m wide and 6.4 m tall. It faces -Y."""
    part = Part("tall_bay")
    wall_around(part, 2.625, 6.4, [(0, 3.2, 1.35, 5.0)], 0.3, "brick")
    window(part, 0, 0.12, 4.45, 1.35, 2.5)
    window(part, 0, 0.12, 1.7, 1.35, 2.0)
    part.box((0, 0.16, 2.95), (1.35, 0.1, 0.52), "glaze")
    part.box((0, -0.04, 0.63), (1.55, 0.26, 0.14), "slab")
    part.box((0, -0.03, 5.82), (1.6, 0.16, 0.24), "slab")
    part.box((-1.3125, -0.14, 3.2), (0.6, 0.36, 6.4), "brick")
    part.box((-1.3125, -0.18, 6.22), (0.74, 0.46, 0.2), "slab")
    part.box((0, -0.03, 6.25), (2.625, 0.14, 0.14), "brick_dark")
    return part.build()


def oriel_bay():
    """The same bay as `street_bay` with a glazed room that stands out from the wall."""
    part = Part("oriel_bay")
    part.box((0, 0.12, 1.6), (3, 0.24, 3.2), "brick")
    part.box((-1.5, -0.03, 1.6), (0.34, 0.12, 3.2), "brick")
    part.box((0, -0.42, 0.42), (2.3, 0.86, 0.84), "girder")
    part.box((0, -0.42, 3.02), (2.4, 0.92, 0.3), "girder")
    part.box((0, -0.42, 0.9), (2.4, 0.94, 0.1), "slab")
    part.box((0, -0.78, 1.9), (2.1, 0.02, 1.95), "pane")
    for s in (-1, 1):
        part.box((s * 1.08, -0.4, 1.9), (0.02, 0.76, 1.95), "pane")
        part.box((s * 1.09, -0.8, 1.9), (0.12, 0.12, 1.95), "frame")
    for x in (-0.36, 0.36):
        part.box((x, -0.8, 1.9), (0.07, 0.07, 1.95), "frame")
    part.box((0, -0.8, 2.3), (2.1, 0.06, 0.05), "frame")
    return part.build()


def parapet(part):
    """The low wall around a roof 18 m by 21 m, under coping stones."""
    for s in (-1, 1):
        part.box((s * 8.85, 0, 0.45), (0.3, 21, 0.9), "brick_dark")
        part.box((0, s * 10.35, 0.45), (18, 0.3, 0.9), "brick_dark")
        part.box((s * 8.85, 0, 0.94), (0.42, 21.1, 0.08), "slab")
        part.box((0, s * 10.35, 0.94), (18.1, 0.42, 0.08), "slab")


def chimneys(part, height):
    for x, y in ((3.2, 6.2), (5.4, 6.8)):
        part.box((x, y, height / 2), (1.1, 1.1, height), "brick")
        part.box((x, y, height), (1.3, 1.3, 0.16), "slab")
        part.tube([(x, y, height), (x, y, height + 1.1)], [0.3, 0.26], "ceramic", 14)


def sawtooth_roof():
    """A workshop roof of three teeth, 18 m by 21 m. Their glass faces -Y."""
    part = Part("sawtooth_roof")
    parapet(part)
    deep, high = 6.5, 3.4
    for k in range(3):
        y = -9.75 + k * deep
        slope = math.atan2(high, deep - 0.1)
        long = math.hypot(high, deep - 0.1)
        part.at(0, y + deep / 2, high / 2, rx=-slope)
        part.box((0, 0, 0), (16.6, long, 0.16), "corrugated")
        part.at()
        for s in (-1, 1):
            x = s * 8.15
            part.add([(x, y, 0), (x, y + deep - 0.1, 0), (x, y, high)], [(0, 1, 2)], "brick", False)
        part.box((0, y + 0.06, 0.4), (16.4, 0.2, 0.8), "brick")
        part.box((0, y + 0.08, 2.0), (16.3, 0.02, 2.5), "window")
        for i in range(14):
            part.box((-8.12 + i * 16.24 / 13, y + 0.03, 2.0), (0.09 if i % 3 else 0.2, 0.12, 2.5), "frame")
        for z in (0.82, 1.65, 2.45, 3.25):
            part.box((0, y + 0.03, z), (16.4, 0.12, 0.07), "frame")
        part.box((0, y - 0.05, high), (16.8, 0.4, 0.12), "zinc")
    chimneys(part, 4.2)
    return part.build()


def gable_roof():
    """Two steep roofs side by side, 18 m by 21 m, whose gables face the street at both ends of X."""
    part = Part("gable_roof")
    high, run = 4.6, 5.25
    slope, long = math.atan2(high, run), math.hypot(high, run)
    for y in (-5.25, 5.25):
        for s in (-1, 1):
            part.at(0, y + s * run / 2, high / 2 + 0.1, rx=-s * slope)
            part.box((0, 0, 0), (17.6, long + 0.1, 0.16), "roof")
            for k in range(9):
                part.box((-8.4 + k * 2.1, 0, 0.1), (0.05, long, 0.06), "zinc")
            part.at()
        part.box((0, y, high + 0.16), (17.7, 0.4, 0.14), "zinc")
        for s in (-1, 1):
            x = s * 8.8
            # The gable stands a little higher than the roof behind it, under a stepped coping.
            rim = 0.55
            for face in (x - 0.17, x + 0.17):
                part.add([(face, y - run, 0), (face, y + run, 0), (face, y + run, rim), (face, y + 0.5, high + rim), (face, y - 0.5, high + rim), (face, y - run, rim)], [(0, 1, 2, 3, 4, 5)], "brick", False)
            for t in (-1, 1):
                part.at(x, y + t * (run + 0.5) / 2, high / 2 + rim, rx=-t * math.atan2(high, run - 0.5))
                part.box((0, 0, 0.04), (0.5, math.hypot(high, run - 0.5) + 0.1, 0.12), "slab")
                part.at()
            part.box((x, y, high + rim + 0.05), (0.5, 1.2, 0.14), "slab")
            # A round window, and a beam to hoist goods by.
            out = x + s * 0.2
            part.tube([(out - s * 0.06, y, 2.2), (out + s * 0.02, y, 2.2)], 0.92, "slab", 24, smooth=False)
            part.tube([(out, y, 2.2), (out + s * 0.04, y, 2.2)], 0.74, "window", 24, smooth=False)
            part.box((out + s * 0.05, y, 2.2), (0.04, 0.06, 1.48), "frame")
            part.box((out + s * 0.05, y, 2.2), (0.04, 1.48, 0.06), "frame")
            part.box((x + s * 0.7, y, 3.7), (1.5, 0.16, 0.24), "girder")
    chimneys(part, 6.0)
    return part.build()


def works_roof():
    """A steam works on a roof 18 m by 21 m: a great riveted drum that stores pressure, with a gallery, a stack and pipes."""
    part = Part("works_roof")
    parapet(part)
    c = (-1.5, -3.2)
    part.tube([(*c, 0), (*c, 0.5)], 5.3, "concrete", 40, smooth=False)
    part.tube([(*c, 0.5), (*c, 5.2)], 4.8, "livery", 40)
    part.tube([(*c, 5.2), (*c, 5.9), (*c, 6.3)], [4.8, 3.4, 0.3], "livery", 40)
    for z in (0.6, 2.1, 3.6, 5.1):
        part.tube([(*c, z), (*c, z + 0.16)], 4.88, "brass" if z in (0.6, 5.1) else "steel", 40, smooth=False)
    for z in (1.0, 2.5, 4.0):
        for i in range(40):
            a = TAU * i / 40
            part.box((c[0] + 4.82 * math.cos(a), c[1] + 4.82 * math.sin(a), z), (0.09, 0.09, 0.09), "livery")
    # A gallery runs around the top.
    for z in (5.75, 6.25):
        part.tube([(c[0] + 4.7 * math.cos(TAU * i / 40), c[1] + 4.7 * math.sin(TAU * i / 40), z) for i in range(41)], 0.035, "steel", 6, caps=False)
    for i in range(20):
        a = TAU * i / 20
        part.box((c[0] + 4.7 * math.cos(a), c[1] + 4.7 * math.sin(a), 5.75), (0.05, 0.05, 1.0), "steel")
    part.tube(rounded_path([(*c, 6.2), (*c, 7.4), (c[0], 6.5, 7.4), (c[0], 6.5, 0)], 0.9, 8), 0.42, "ceramic", 18, caps=False)
    for a, b in (((c[0], 1.0, 7.4), (c[0], 1.2, 7.4)), ((c[0], 6.5, 3.4), (c[0], 6.5, 3.6)), ((c[0], 6.5, 0), (c[0], 6.5, 0.2))):
        ring(part, a, b, 0.52)
    part.box((-6.4, 7.6, 1.3), (3.0, 3.4, 2.6), "brick")
    part.box((-6.4, 7.6, 2.66), (3.4, 3.8, 0.14), "roof")
    part.box((-6.4, 5.88, 1.05), (0.95, 0.06, 2.1), "girder")
    chimneys(part, 3.4)
    return part.build()
