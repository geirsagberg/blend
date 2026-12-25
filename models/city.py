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
        part.tube([Vector(v) + Vector((0, 0.12, 0)) for v in rib], [0.22 - 0.13 * i / rows for i in range(rows + 1)], "ceramic", 6)
        if p == petals - 1:
            part.tube([Vector(verts[r * (cols + 1) + cols]) + Vector((0, 0.12, 0)) for r in range(rows + 1)], 0.12, "ceramic", 6)
    part.tube(bezier((0, 1.5, 0), (0, 2.0, 6), (0, 1.2, 10), (0, 0, 14.5), 12), [0.95 - 0.045 * i for i in range(13)], "ceramic", 10)
    for s in (-1, 1):
        part.tube(bezier((0, 1.3, 7), (s * 1.5, 1.0, 10), (s * 5, -0.4, 14), (s * 8, -1.3, 18), 10), [0.5 - 0.035 * i for i in range(11)], "ceramic", 8)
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
    # Folded bellows close the gap to the next car, high enough to walk over.
    for end, out in ((y0, -1),) if nose else ((y0, -1), (y1, 1)):
        for i in range(4):
            part.box((0, end + out * (0.04 + i * 0.09), 2.3), (2.5 - 0.1 * (i % 2), 0.09, 2.6 - 0.1 * (i % 2)), "glove")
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


def shell(part, profile, mat, lobes=0, depth=0.0, twist=0.0, sides=56, center=(0, 0), openings=None):
    """Sweep a (height, radius) profile into a shell. `openings(angle, z)` names a different material per face."""
    verts, faces, mats = [], [], []
    for z, r in profile:
        for j in range(sides):
            a = TAU * j / sides
            k = 1 + depth * math.cos(lobes * (a + twist * z)) if lobes else 1
            verts.append((center[0] + math.cos(a) * r * k, center[1] + math.sin(a) * r * k, z))
    for i in range(len(profile) - 1):
        z = (profile[i][0] + profile[i + 1][0]) / 2
        for j in range(sides):
            k = (j + 1) % sides
            faces.append((i * sides + j, i * sides + k, (i + 1) * sides + k, (i + 1) * sides + j))
            mats.append((openings and openings(TAU * (j + 0.5) / sides, z)) or mat)
    part.add(verts, faces, mats, True)


def curve(points, steps=60):
    """Smooth (height, radius) pairs through a few control points."""
    out = []
    for (z0, r0), (z1, r1) in zip(points, points[1:]):
        n = max(2, round(steps * abs(z1 - z0) / (points[-1][0] - points[0][0])))
        for i in range(n):
            t = i / n
            out.append((z0 + (z1 - z0) * t, r0 + (r1 - r0) * (t * t * (3 - 2 * t))))
    return [*out, points[-1]]


def garden(part, x, y, z, radius, seed, count=9):
    """Planting around a round deck, spilling over its edge."""
    rng = random.Random(seed)
    for i in range(count):
        a = TAU * (i + rng.random() * 0.7) / count
        leaf = rng.choice(("pine", "pine", "blossom", "leaf"))
        size = rng.uniform(0.5, 1.0) * min(1.6, radius * 0.22)
        shrub(part, x + math.cos(a) * radius, y + math.sin(a) * radius, z, size, leaf, seed + i)
        if i % 3 == 0:
            part.tube([(x + math.cos(a) * radius * k, y + math.sin(a) * radius * k, z + dz) for k, dz in ((1.0, 0.2), (1.09, -0.4), (1.1, -2.2 - 2 * rng.random()))], [0.3, 0.42, 0.06], leaf, 6)


def tower_funnel():
    """A fluted stem that opens like a trumpet and carries a garden, 74 m from its base. The rim is at z = 0."""
    part = Part("tower_funnel")
    shell(part, curve([(-74, 9), (-52, 6.2), (-26, 5.2), (-9, 7.5), (-1.6, 14.5), (0, 15)]), "shell", 9, 0.07, 0.012, 72)
    shell(part, [(0, 15), (0.5, 14.6), (0.5, 0.01)], "slab", sides=72)
    garden(part, 0, 0, 0.5, 12.6, 5, 16)
    shell(part, curve([(0.5, 5.2), (5, 6.4), (8.5, 5.0), (10, 0.01)], 18), "ceramic", 5, 0.05, 0.1, 60)
    return part.build()


def tower_discs():
    """Homes as a leaning stack of lenses with gardens between them. The base is at z = -60."""
    part = Part("tower_discs")
    rng = random.Random(11)
    shell(part, curve([(-60, 4.2), (-20, 2.6), (40, 1.6), (52, 0.2)]), "concrete", 3, 0.1, 0.05, 30)
    z = -22
    for i in range(7):
        r = 10.5 - i * 0.75 + rng.uniform(-1.4, 1.4)
        a = i * 1.9
        x, y = math.cos(a) * 3.2, math.sin(a) * 3.2
        h = 4.4
        shell(part, curve([(z, 0.6), (z + 0.7, r * 0.72), (z + 1.7, r)], 8), "ceramic", center=(x, y))
        shell(part, [(z + 1.7, r), (z + 1.9, r * 0.9), (z + h, r * 0.84)], "concrete", center=(x, y), sides=64, openings=lambda a, zz, k=i: "window" if int(a / TAU * 64 / 3 + k) % 3 and (int(a / TAU * 21) * 7 + k * 5) % 3 else "glass")
        shell(part, [(z + h, r * 0.84), (z + h, r * 0.95), (z + h + 0.4, r * 0.95), (z + h + 0.4, 0.01)], "slab", center=(x, y))
        garden(part, x, y, z + h + 0.4, r * 0.84, i * 7, 9)
        z += h + 4.2
    return part.build()


def tower_loop():
    """An apartment building bent into a loop, with the sky in the middle. It stands on z = 0 and is 58 m tall."""
    part = Part("tower_loop")
    n, sides = 72, 22
    verts = []
    for i in range(n):
        a = TAU * i / n
        thick = 5.2 + 2.4 * math.cos(a + 2.2)
        c = Vector((math.sin(a) * 15 * (1 + 0.12 * math.cos(a)), 0, 27 - math.cos(a) * 24))
        out = Vector((math.sin(a) * 24, 0, -math.cos(a) * 15)).normalized()
        for j in range(sides):
            b = TAU * j / sides
            square = 1 / max(abs(math.cos(b)), abs(math.sin(b))) ** 0.55
            verts.append(c + out * math.cos(b) * thick * 0.72 * square + Vector((0, 1, 0)) * math.sin(b) * 5.2 * square)
    for i in range(n):
        for j in range(sides):
            k, m = (i + 1) % n, (j + 1) % sides
            face = [verts[i * sides + j], verts[i * sides + m], verts[k * sides + m], verts[k * sides + j]]
            side_wall = j in (4, 5, 6, 15, 16, 17)
            mat = ("window" if (i * 7 + j * 3) % 5 < 2 else "glass") if side_wall and i % 3 else "concrete"
            part.add(face, [(0, 1, 2, 3)], mat, False)
    for i, a in enumerate((0.9, 1.6, 2.4, 3.6, 4.4, 5.3)):
        c = Vector((math.sin(a) * 15, 0, 27 - math.cos(a) * 24))
        shrub(part, c.x * 1.0, -4.8, c.z + 1, 1.5, ("pine", "blossom", "leaf")[i % 3], i)
    part.box((0, 0, -20), (9, 9, 44), "concrete", taper=0.8)
    return part.build()


def spire_below():
    """A street of homes that hangs from the solar deck, roof down. The top is at z = 0 and the tip at z = -34."""
    part = Part("spire_below")
    rng = random.Random(4)
    z, w = 0.0, 15.0
    for i in range(8):
        h = rng.choice((3.4, 3.4, 6.8))
        d = w * rng.uniform(0.75, 1.0)
        x, y = rng.uniform(-0.8, 0.8), rng.uniform(-0.8, 0.8)
        part.box((x, y, z - h / 2), (w, d, h), "concrete_dark")
        part.box((x, y, z - h), (w + 0.8, d + 0.8, 0.3), "steel")
        for side in (-1, 1):
            for b in range(int(w / 2.6)):
                for f in range(round(h / 3.4)):
                    if rng.random() < 0.55:
                        bx, bz = x - w / 2 + 1.5 + b * 2.6, z - 1.7 - f * 3.4
                        part.box((bx, y + side * (d / 2 + 0.03), bz), (1.7, 0.1, 1.7), "window" if rng.random() < 0.6 else "glass")
                        if rng.random() < 0.6:
                            part.box((x + side * (w / 2 + 0.03), y - d / 2 + 1.5 + b * d / w * 2.6, bz), (0.1, 1.7, 1.7), "window")
        z -= h
        w *= 0.8
    part.tube([(0, 0, z), (0, 0, z - 4)], [0.5, 0.06], "brass", 10)
    part.blob((0, 0, z - 0.6), (0.9, 0.9, 0.9), "lamp")
    return part.build()


def garden_tree():
    """A broad tree with a few flat clouds of leaves, about 7 m tall."""
    part = Part("garden_tree")
    rng = random.Random(8)
    trunk = bezier((0, 0, 0), (0.5, 0.1, 1.6), (-0.5, 0.2, 2.8), (0.2, 0, 4.6), 9)
    part.tube(trunk, [0.32 - 0.022 * i for i in range(10)], "trunk", 8)
    for i in range(7):
        a = TAU * i / 7 + rng.uniform(-0.3, 0.3)
        r = rng.uniform(1.5, 2.7) if i else 0
        c = Vector((r * math.cos(a), r * math.sin(a), 4.6 + rng.uniform(-0.7, 1.4)))
        part.tube([trunk[6 + i % 3], c], 0.09, "trunk", 5)
        k = rng.uniform(1.2, 1.8)
        part.blob(c, (k, k, k * 0.5), ("pine", "leaf", "pine", "blossom")[i % 4], 0.45, 2.2, i, 8, 12, smooth=False)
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
    part.tube([(-2, 0, 0.05), (2, 0, 0.05)], 0.13, "rail", 10)
    part.beam((-1, 0, 0.05), (-1, 0, 0.5), 0.1, "brass")
    part.beam((1, 0, 0.05), (1, 0, 0.5), 0.1, "brass")
    return part.build()


def turbine():
    """The housing of a street-side turbine, 17 m across. It faces -Y; the rotor is a model of its own."""
    part = Part("turbine")
    part.tube([(0, 3.4, 0), (0, 1.5, 0), (0, -0.6, 0), (0, -1.6, 0)], [7.6, 8.5, 8.5, 8.0], "ceramic", 48, caps=False)
    part.tube([(0, -1.6, 0), (0, -1.4, 0), (0, 1.6, 0)], [8.0, 7.2, 6.6], "brass", 48, caps=False, smooth=False)
    part.tube([(0, 1.7, 0), (0, 1.9, 0)], 6.7, "lamp", 48)
    for i in range(24):
        a = TAU * i / 24
        part.box((math.cos(a) * 8.05, -1.62, math.sin(a) * 8.05), (0.3, 0.2, 0.3), "steel")
    for s in (-1, 1):
        part.tube(rounded_path([(s * 8.0, 0.6, -2), (s * 11, 0.6, -2), (s * 11, 0.6, -16)], 2.4, 8), 1.3, "ceramic", 20)
        for z in (-6, -11):
            part.tube([(s * 11, 0.6, z), (s * 11, 0.6, z - 0.5)], 1.5, "brass", 20, smooth=False)
    return part.build()


def turbine_rotor():
    """Curved blades that turn about Y."""
    part = Part("turbine_rotor")
    for i in range(11):
        a = TAU * i / 11
        verts, faces = [], []
        for r in range(8):
            t = r / 7
            rad = 1.1 + 5.3 * t
            sweep = a + 0.55 * t * t
            for k in (-1, 1):
                b = sweep + k * (0.20 - 0.06 * t)
                verts.append((math.cos(b) * rad, k * 0.42 * (1 - t * 0.5), math.sin(b) * rad))
        for r in range(7):
            faces.append((r * 2, r * 2 + 1, r * 2 + 3, r * 2 + 2))
        part.add(verts, faces, "steel", True)
    part.blob((0, -0.3, 0), (1.5, 1.1, 1.5), "brass", rings=12, sides=24)
    return part.build()


def bath():
    """A tiled bowl of warm water with bathers. The water is at z = 0."""
    part = Part("bath")
    shell(part, curve([(-4.2, 0.8), (-3.4, 3.2), (-1.2, 6.2), (0.35, 7.0)], 14), "tile", sides=48)
    shell(part, [(0.35, 7.0), (0.42, 6.8), (0.35, 6.55), (-0.6, 6.4)], "brass", sides=48)
    shell(part, [(0, 6.6), (0.0, 0.01)], "teal", sides=48)
    part.tube([(0, 0, -4), (0, 0, -18)], [1.2, 0.8], "ceramic", 16)
    rng = random.Random(3)
    for i in range(7):
        a = TAU * i / 7 + rng.uniform(-0.3, 0.3)
        x, y = math.cos(a) * 5.4, math.sin(a) * 5.4
        skin = rng.choice(("skin", "skin_dark"))
        part.blob((x, y, 0.02), (0.26, 0.2, 0.34), skin, rings=8, sides=10)
        part.blob((x * 0.99, y * 0.99, 0.52), (0.12, 0.13, 0.16), skin, rings=8, sides=10)
        part.blob((x, y, 0.58), (0.14, 0.14, 0.14), "ink", 0.3, 2, i, 7, 9)
    return part.build()


def washing():
    """12 m of washing along +X, hung from z = 0. The cloth flaps in the game."""
    part = Part("washing")
    part.tube([(-6, 0, 0), (0, 0, -0.25), (6, 0, 0)], 0.035, "ink", 5)
    rng = random.Random(21)
    x = -5.4
    colors = ["awning", "awning_gold", "indigo", "coral", "teal_cloth", "purple", "cream"]
    while x < 5:
        w, h = rng.uniform(0.7, 1.6), rng.uniform(0.9, 1.9)
        sag = -0.25 * (1 - (x / 6) ** 2) - 0.04
        rows, cols = 6, 4
        verts, uvs, faces = [], [], []
        for r in range(rows + 1):
            for c in range(cols + 1):
                verts.append((x + w * c / cols, 0, sag - h * r / rows))
                uvs.append((c / cols, 1 - r / rows))
        for r in range(rows):
            for c in range(cols):
                a = r * (cols + 1) + c
                faces.append((a, a + 1, a + cols + 2, a + cols + 1))
        part.add(verts, faces, rng.choice(colors), True, uvs)
        x += w + rng.uniform(0.1, 0.5)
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


def players():
    """Six people mid-match, scattered over 16 by 20 m."""
    part = Part("players")
    for i, (x, y, rz) in enumerate(((-6, 7, 0.5), (4, 5, 2.4), (-2, 0, 3.6), (6, -3, 1.2), (-5, -7, 5.2), (2, -8, 0.2))):
        person(part, x, y, 0, rz, seed=i + 30, running=True)
    part.blob((-1, 1.4, 0.12), (0.12, 0.12, 0.12), "coral")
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
    part.beam((-1.1, -3, -1.7), (1.1, -3, -1.7), 0.16, "steel")
    return part.build()
