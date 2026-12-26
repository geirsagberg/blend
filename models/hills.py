"""What stands on the hills around the valley, made to be seen from 30 m and further: woods, rocks and homes."""

import math
import random

from kit import Part, bezier
from mathutils import Vector

TAU = 2 * math.pi


def crown(part, center, size, count, rng, mat="canopy", rings=4, sides=7, lobe=0.52, core=True):
    """A crown of foliage in billows. The game breaks up the surface and the edge into leaves."""
    c = Vector(center)
    if core:
        part.blob(c, [s * 0.74 for s in size], mat, 0.25, 1.4, rng.random() * 9, rings, sides)
    for i in range(count):
        a = TAU * (i + rng.uniform(-0.3, 0.3)) / count * 1.618 * 1.0
        up = rng.uniform(-0.6, 0.9)
        flat = math.sqrt(max(0.1, 1 - up * up))
        k = lobe * rng.uniform(0.75, 1.15)
        at = c + Vector((math.cos(a) * flat * size[0] * 0.66, math.sin(a) * flat * size[1] * 0.66, up * size[2] * 0.7))
        part.blob(at, (size[0] * k, size[1] * k, size[2] * k * 0.95), mat, 0.35, 1.8, rng.random() * 9, rings, sides)
        if not core:
            # Nobody sees woods from below.
            for faces in (part.faces, part.mats, part.smooth, part.uvs):
                del faces[-sides:]


def oak(name, seed, mat="canopy"):
    """A broad tree about 9 m tall with its trunk in view."""
    part = Part(name)
    rng = random.Random(seed)
    lean = rng.uniform(-0.5, 0.5)
    part.tube(bezier((0, 0, -1), (0.1, 0, 1), (lean, 0.2, 2.2), (lean, 0.1, 4.4), 4), [0.42, 0.36, 0.3, 0.26, 0.2], "trunk", 6, caps=False)
    for i in range(3):
        a = TAU * i / 3 + rng.random()
        part.tube([(lean * 0.6, 0.1, 2.3), (math.cos(a) * 1.8, math.sin(a) * 1.8, 4.6)], [0.2, 0.08], "trunk", 5, caps=False)
    wide = 3.9 if seed % 2 else 4.6
    crown(part, (lean * 0.6, 0, 5.2), (wide, wide * 0.92, 4 if seed % 2 else 3.4), 9, rng, mat)
    return part.build()


def pine():
    """A stone pine 15 m tall, with a flat crown high over the rest."""
    part = Part("hill-pine")
    rng = random.Random(12)
    part.tube(bezier((0, 0, -1), (0.4, 0, 4), (-0.5, 0.2, 8), (0.3, 0, 12.5), 6), [0.4, 0.36, 0.32, 0.28, 0.24, 0.2, 0.14], "trunk", 6, caps=False)
    for i in range(5):
        a = TAU * i / 5 + rng.random()
        part.tube([(0, 0, 9.4 + i * 0.3), (math.cos(a) * 3, math.sin(a) * 3, 12.4)], [0.14, 0.06], "trunk", 4, caps=False)
    crown(part, (0.2, 0, 13), (4.8, 4.4, 1.5), 8, rng, "canopy_dark")
    return part.build()


def cypress():
    """A cypress 14 m tall."""
    part = Part("hill-cypress")
    part.tube([(0, 0, -1), (0, 0, 1.4)], [0.25, 0.2], "trunk", 5, caps=False)
    rng = random.Random(4)
    profile = [(0.8, 0.45), (2, 1.05), (4, 1.32), (6, 1.3), (8, 1.14), (10, 0.86), (12, 0.5), (13.4, 0.2), (14.2, 0.02)]
    for k in range(3):
        a = TAU * k / 3
        part.tube([(math.cos(a) * r * 0.32 + rng.uniform(-0.1, 0.1), math.sin(a) * r * 0.32 + rng.uniform(-0.1, 0.1), z * (1 - 0.07 * k)) for z, r in profile], [r * rng.uniform(0.72, 0.9) for _, r in profile], "canopy_dark", 7, caps=False)
    return part.build()


def wood(name, seed):
    """The tops of some trees that grow together, 16 m across."""
    part = Part(name)
    rng = random.Random(seed)
    for i in range(6):
        a = TAU * i / 5 + rng.uniform(-0.3, 0.3)
        r = rng.uniform(4.4, 6.6) if i else 0
        size = rng.uniform(3, 4.2)
        crown(part, (r * math.cos(a), r * math.sin(a), rng.uniform(3.6, 6.4) + (1.2 if i == 0 else 0)), (size, size, size * 0.8), 3, rng, "canopy" if i % 3 else "canopy_dark", 4, 6, 0.72, False)
    return part.build()


def scrub():
    """Low bushes 6 m across."""
    part = Part("hill-scrub")
    rng = random.Random(6)
    for i in range(6):
        a = TAU * i / 5
        r = rng.uniform(1.2, 2.3) if i else 0
        s = rng.uniform(1.1, 1.9)
        part.blob((r * math.cos(a), r * math.sin(a), s * 0.35), (s, s, s * 0.8), "canopy" if i % 2 else "canopy_dry", 0.4, 1.8, i, 4, 7)
    return part.build()


def crag():
    """Broken rock 8 m across and 6 m tall."""
    part = Part("hill-crag")
    rng = random.Random(21)
    for i in range(5):
        a = TAU * i / 4 + rng.uniform(-0.4, 0.4)
        r = rng.uniform(1.4, 2.8) if i else 0
        high = rng.uniform(1.4, 2.3) + (1.1 if i == 0 else 0)
        part.at(r * math.cos(a), r * math.sin(a), 0, rz=rng.random() * 6, rx=rng.uniform(-0.2, 0.2))
        part.blob((0, 0, high * 0.25), (rng.uniform(1.9, 2.9), rng.uniform(1.6, 2.3), high), "cliff", 0.75, 1.1, i * 3 + 1, 5, 7, smooth=False)
    return part.build()


def opening(part, x, y, z, w, h, kind="pane", shutters=None, turn=0):
    """A window or door with its sill at z, in a wall that faces -Y, or +X when turned."""
    def box(dx, dy, dz, size, mat):
        if turn:
            part.box((y - dy * turn, x + dx, z + dz), (size[1], size[0], size[2]), mat)
        else:
            part.box((x + dx, y + dy, z + dz), size, mat)
    box(0, 0, h / 2, (w + 0.36, 0.16, h + 0.36), "limestone")
    box(0, -0.06, h / 2, (w, 0.24, h), kind)
    box(0, -0.12, h / 2, (0.08, 0.28, h), "frame")
    if h > 1.2:
        box(0, -0.12, h * 0.62, (w, 0.28, 0.08), "frame")
    if shutters:
        for s in (-1, 1):
            box(s * (w * 0.75 + 0.1), -0.08, h / 2, (w * 0.46, 0.24, h), shutters)


def hip_roof(part, x, y, z, w, d, rise, mat="roof_tiles"):
    """A roof that slopes to all four sides, with its eaves 0.5 m out from the walls."""
    a, b, e = w / 2 + 0.5, d / 2 + 0.5, min(w, d) / 2 * 0.94
    ridge = [(x - max(0, a - e), y, z + rise), (x + max(0, a - e), y, z + rise)] if w >= d else [(x, y - max(0, b - e), z + rise), (x, y + max(0, b - e), z + rise)]
    v = [(x - a, y - b, z), (x + a, y - b, z), (x + a, y + b, z), (x - a, y + b, z), *ridge]
    faces = [(0, 1, 5, 4), (1, 2, 5), (2, 3, 4, 5), (3, 0, 4)] if w >= d else [(0, 1, 4), (1, 2, 5, 4), (2, 3, 5), (3, 0, 4, 5)]
    part.add(v, faces, mat)
    part.box((x, y, z - 0.08), (w + 0.9, d + 0.9, 0.16), "wood")


def chimney(part, x, y, z, high=1.6):
    part.box((x, y, z + high / 2), (0.7, 0.7, high), "hill_wall")
    part.box((x, y, z + high), (0.95, 0.95, 0.16), "limestone")


def base(part, w, deep=3):
    """The terrace a home stands on. Its wall goes down into the hill."""
    part.box((0, 1, -4.5), (w + 1.4, 5, 9), "drystone")
    part.box((0, -1.35, 0.45), (w + 1.4, 0.4, 0.9), "drystone")
    part.box((0, -1.35, 0.95), (w + 1.5, 0.56, 0.14), "limestone")
    rng = random.Random(int(w * 10))
    for i in range(3):
        x = (rng.random() - 0.5) * w
        part.blob((x, -1.3, 0.9), (rng.uniform(0.7, 1.5), 0.6, 0.75), "canopy", 0.4, 2, i, 4, 7)
    part.blob((-w / 2 + 0.4, -1.5, -0.6), (1.4, 0.5, 1.8), "canopy", 0.5, 2, 7, 5, 7)


def body(part, x, y, w, d, floors, rows, rng, shutters="hill_shutter", door=True):
    """Walls with windows on the front and both sides. `rows` is how many windows the front has."""
    high = floors * 3.1 + 0.4
    part.box((x, y + d / 2, high / 2 - 0.5), (w, d, high + 1), "hill_wall")
    for floor in range(floors):
        for i in range(rows):
            at = x + ((i + 0.5) / rows - 0.5) * (w - 0.6)
            if floor == 0 and door and i == rows // 2:
                opening(part, at, y, 0.02, 1.15, 2.2, "wood")
            else:
                opening(part, at, y, floor * 3.1 + 0.95, 1.05, 1.5, "window" if rng.random() < 0.3 else "pane", shutters if rng.random() < 0.8 else None)
        for s in (-1, 1):
            if rng.random() < 0.75:
                opening(part, y + d * rng.uniform(0.35, 0.65), x + s * w / 2, floor * 3.1 + 0.95, 0.95, 1.4, "window" if rng.random() < 0.25 else "pane", None, s)
    return high


def villa():
    """Two floors under a hipped roof, 9 m wide."""
    part, rng = Part("hill-villa"), random.Random(2)
    base(part, 9)
    top = body(part, 0, 0, 9, 7, 2, 4, rng)
    part.box((0, 0, 3.2), (9.1, 0.16, 0.14), "limestone")
    hip_roof(part, 0, 3.5, top, 9, 7, 2.1)
    chimney(part, 2.6, 4.6, top + 0.6, 2)
    return part.build()


def cottage():
    """One floor and a pergola, 7 m wide."""
    part, rng = Part("hill-cottage"), random.Random(5)
    base(part, 7)
    top = body(part, 0, 0, 7, 6, 1, 3, rng)
    hip_roof(part, 0, 3, top, 7, 6, 1.9)
    chimney(part, -2, 3.8, top + 0.5, 1.8)
    for x in (-3.6, 0, 3.6):
        part.box((x, -1.4, 1.3), (0.16, 0.16, 2.6), "wood")
    part.box((0, -0.75, 2.66), (7.8, 1.7, 0.1), "wood")
    part.blob((1, -0.8, 2.85), (3, 1, 0.42), "canopy", 0.5, 1.6, 3, 4, 9)
    return part.build()


def long_house():
    """A long house of two floors with a lower wing, 13 m wide."""
    part, rng = Part("hill-long"), random.Random(9)
    base(part, 13)
    top = body(part, -2, 0, 9, 7, 2, 4, rng)
    low = body(part, 4.6, 0.8, 4, 6, 1, 1, rng, door=False)
    hip_roof(part, -2, 3.5, top, 9, 7, 1.9)
    hip_roof(part, 4.6, 3.8, low, 4, 6, 1.2)
    chimney(part, -5, 3.4, top + 0.6, 1.9)
    chimney(part, 1, 4.2, top + 0.6, 1.7)
    return part.build()


def stepped():
    """Flat-roofed rooms on top of each other with gardens on the roofs, 10 m wide."""
    part, rng = Part("hill-steps"), random.Random(14)
    base(part, 10)
    body(part, 0, 0, 10, 7, 1, 4, rng, None)
    body(part, 1.6, 0, 6.4, 7, 1, 2, rng, None, False)
    part.at(1.6, 2.4, 3.5)
    high = body(part, 0, 0, 6.4, 5, 1, 2, rng, None, False)
    part.box((0, 2.5, high), (6.8, 5.4, 0.3), "limestone")
    part.at()
    part.box((0, 0, 3.6), (10.3, 0.3, 0.8), "hill_wall")
    part.box((0, 3.4, 3.42), (10.2, 7.2, 0.2), "limestone")
    for x in (-4, -2.6, 0.4, 3.4):
        part.blob((x, 0.6, 3.9), (0.9, 0.6, 0.6), "canopy", 0.4, 2, x, 4, 7)
    return part.build()


def tower():
    """A narrow house of three floors, 6 m wide."""
    part, rng = Part("hill-tower"), random.Random(17)
    base(part, 6.4)
    top = body(part, 0, 0, 6.4, 6.4, 3, 2, rng)
    part.box((0, 3.2, 6.3), (6.55, 6.55, 0.14), "limestone")
    hip_roof(part, 0, 3.2, top, 6.4, 6.4, 1.7)
    chimney(part, 1.7, 4.4, top + 0.4, 1.7)
    return part.build()


MODELS = {
    "hill-oak-0": lambda: oak("hill-oak-0", 2),
    "hill-oak-1": lambda: oak("hill-oak-1", 7),
    "hill-blossom": lambda: oak("hill-blossom", 5, "canopy_pink"),
    "hill-pine": pine,
    "hill-cypress": cypress,
    "hill-wood-0": lambda: wood("hill-wood-0", 3),
    "hill-wood-1": lambda: wood("hill-wood-1", 8),
    "hill-scrub": scrub,
    "hill-crag": crag,
    "hill-villa": villa,
    "hill-cottage": cottage,
    "hill-long": long_house,
    "hill-steps": stepped,
    "hill-tower": tower,
}
