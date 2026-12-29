"""What stands on the hills around the valley, with separate branches up close: woods, rocks and homes."""

import math
import random

from city import leaves
from kit import Part, bezier
from mathutils import Vector

TAU = 2 * math.pi


def roots(part, x, y, seed):
    """The flare and exposed toes of a trunk, tapering back into the ground."""
    rng = random.Random(seed)
    for i in range(6):
        a = i * 2.4 + rng.uniform(-0.3, 0.3)
        d = Vector((math.cos(a), math.sin(a), 0))
        foot = Vector((x, y, 0))
        part.tube([foot + Vector((0, 0, 1.45)), foot + d * 0.46 + Vector((0, 0, 0.66)),
                   foot + d * rng.uniform(0.85, 1.45) + Vector((0, 0, 0.2)), foot + d * 1.6 - Vector((0, 0, 0.4))],
                  [0.19, 0.16, 0.085, 0.015], "trunk", 5, caps=False)


def bough(part, root, center, size, mat, seed):
    """Fork from the trunk to a billow, then out to folded sprays of leaves."""
    rng = random.Random(seed)
    c = Vector(center)
    bend = Vector(root).lerp(c, 0.54) - Vector((0, 0, size[2] * 0.24))
    radius = min(0.14, size[0] * 0.055)
    part.tube([root, bend, c], [radius, radius * 0.72, radius * 0.38], "trunk", 5, caps=False)
    count = max(10, int(9 * size[0] * size[2]))
    limbs = []
    for i in range(count):
        z = (i + 0.5) * 2 / count - 1
        a = i * 2.4 + rng.random() * 0.5
        r = math.sqrt(1 - z * z)
        d = Vector((r * math.cos(a), r * math.sin(a), z))
        span = Vector(d[j] * size[j] for j in range(3))
        fork = c + span * rng.uniform(0.42, 0.68)
        # Fork from the nearest limb instead of radiating from a single knot.
        if i % 5 == 0:
            joint = c + span * 0.33
            part.tube([bend.lerp(c, rng.uniform(0.58, 1)), joint], [radius * 0.33, 0.014], "trunk", 4, caps=False)
            limbs.append(joint)
        joint = min(limbs, key=lambda end: (end - fork).length_squared)
        part.tube([joint, fork], [radius * 0.16, 0.006], "trunk", 3, caps=False)
        side = Vector((-math.sin(a), math.cos(a), 0))
        for j in (-1, 0, 1):
            tip = c + span * rng.uniform(0.85, 1.12) + side * j * min(0.48, size[0] * 0.3)
            along = tip - fork
            width = min(0.41, size[0] * 0.31) * rng.uniform(0.76, 1.16)
            across = along.cross(Vector((rng.random() - 0.5, rng.random() - 0.5, rng.random() - 0.5))).normalized() * width
            part.spray(fork, tip, across, mat, 0.066 if part.name == "hill-scrub" else 0.105)


def undergrowth():
    """A tuft of long grass: fine blades that arch outwards, and a few stems that carry ears."""
    part = Part("undergrowth")
    rng = random.Random(32)
    for i in range(30):
        a, stem = i * 2.4 + rng.uniform(-0.4, 0.4), i % 8 == 3
        out = Vector((math.cos(a), math.sin(a), 0))
        width = Vector((-out.y, out.x, 0)) * (0.003 if stem else rng.uniform(0.004, 0.009))
        foot = out * rng.uniform(0, 0.07)
        foot.z = -0.05
        high = rng.uniform(0.36, 0.46) if stem else rng.uniform(0.1, 0.33)
        reach = high * (rng.uniform(0.2, 0.35) if stem else rng.uniform(0.35, 0.95))
        knee = foot + out * reach * 0.36 + Vector((0, 0, high * (0.78 if stem else 0.72)))
        tip = foot + out * reach + Vector((0, 0, high))
        at = knee + width * 0.8, knee - width * 0.8
        uvs = [(i + 0.1, 1), (i + 0.9, 1), (i + 0.9, 0.35), (i + 0.1, 0.35), (i + 0.5, 0)]
        part.add([foot - width, foot + width, *at, tip], [(0, 1, 2, 3), (3, 2, 4)], "canopy_dry", uvs=uvs)
        if stem:
            ear, half = tip - knee, Vector((-out.y, out.x, 0)) * 0.011
            part.add([knee, knee + ear * 0.45 + half, tip + ear * 0.25, knee + ear * 0.45 - half], [(0, 1, 2, 3)], "canopy_dry", uvs=[(i + 0.5, -0.1)] * 4)
    return part.build()


def turf():
    """A mat of short grass, 80 cm across. Its blades lean every way, and stand lower towards its edge."""
    part = Part("turf")
    rng = random.Random(8)
    for i in range(48):
        a, out = i * 2.4, math.sqrt(rng.random()) * 0.42
        foot = Vector((math.cos(a) * out, math.sin(a) * out, -0.04))
        lean, high = rng.uniform(0, TAU), rng.uniform(0.04, 0.12) * (1 - out)
        tip = foot + Vector((math.cos(lean) * high * 0.6, math.sin(lean) * high * 0.6, 0.04 + high))
        width = Vector((-math.sin(lean), math.cos(lean), 0)) * rng.uniform(0.004, 0.008)
        part.add([foot - width, foot + width, tip], [(0, 1, 2)], "canopy", uvs=[(i + 0.1, 1), (i + 0.9, 1), (i + 0.5, 0)])
    return part.build()


def rosette():
    """A low herb with broad leaves that arch out from the root, some of them old and flat on the ground."""
    part = Part("rosette")
    rng = random.Random(15)
    for i in range(10):
        a, long = i * 2.4 + rng.uniform(-0.3, 0.3), rng.uniform(0.13, 0.25)
        rise = 0.35 + 0.09 * i
        d = Vector((math.cos(a), math.sin(a), 0))
        side = Vector((-d.y, d.x, 0)) * long * 0.21
        spine = lambda t: d * long * t + Vector((0, 0, long * (rise * t * 1.5 - rise * 1.25 * t * t) - 0.02))
        points, uvs = [spine(0.55)], [(i + 2.5, 0.45)]
        for s in (1, -1):
            for t, w in ((0, 0.12), (0.35, 0.7), (0.62, 1), (0.86, 0.6)) if s > 0 else ((1, 0), (0.86, 0.6), (0.62, 1), (0.35, 0.7)):
                points.append(spine(t) + side * s * w + Vector((0, 0, long * 0.07 * w)))
                uvs.append((i + 2.5 - s * 0.4 * w, 1 - t))
        part.add(points, [(0, 1 + (k + 1) % 8, 1 + k) for k in range(8)], "leaf", True, uvs)
    return part.build()


def shale():
    part = Part("shale")
    part.stone((0, 0, 0), (0.28, 0.19, 0.13), "limestone", 5, 8, 0.08)
    return part.build()


def crown(part, center, size, count, rng, mat="canopy", rings=4, sides=7, lobe=0.52, core=True, root=None):
    """A crown of foliage in billows. The game breaks up the surface and the edge into leaves."""
    c = Vector(center)
    if core and root is not None:
        rng.random()  # The far crown uses this for its solid center.
    elif core:
        part.blob(c, [s * 0.74 for s in size], mat, 0.25, 1.4, rng.random() * 9, rings, sides)
    for i in range(count):
        a = TAU * (i + rng.uniform(-0.3, 0.3)) / count * 1.618 * 1.0
        up = rng.uniform(-0.6, 0.9)
        flat = math.sqrt(max(0.1, 1 - up * up))
        k = lobe * rng.uniform(0.75, 1.15)
        at = c + Vector((math.cos(a) * flat * size[0] * 0.66, math.sin(a) * flat * size[1] * 0.66, up * size[2] * 0.7))
        radii = (size[0] * k, size[1] * k, size[2] * k * 0.95)
        seed = rng.random() * 9
        if root is not None:
            bough(part, root, at, radii, mat, seed)
            continue
        part.blob(at, radii, mat, 0.35, 1.8, seed, rings, sides)
        if not core:
            # Nobody sees woods from below.
            for faces in (part.faces, part.mats, part.smooth, part.uvs):
                del faces[-sides:]


def oak(name, seed, mat="canopy", near=False):
    """A broad tree about 9 m tall with its trunk in view."""
    part = Part(name)
    rng = random.Random(seed)
    lean = rng.uniform(-0.5, 0.5)
    if not near:
        part.tube(bezier((0, 0, -1), (0.1, 0, 1), (lean, 0.2, 2.2), (lean, 0.1, 4.4), 4), [0.42, 0.36, 0.3, 0.26, 0.2], "trunk", 6, caps=False)
    for i in range(3):
        a = TAU * i / 3 + rng.random()
        if not near:
            part.tube([(lean * 0.6, 0.1, 2.3), (math.cos(a) * 1.8, math.sin(a) * 1.8, 4.6)], [0.2, 0.08], "trunk", 5, caps=False)
    if near:
        roots(part, 0, 0, seed)
    wide = 3.9 if seed % 2 else 4.6
    crown(part, (lean * 0.6, 0, 5.2), (wide, wide * 0.92, 4 if seed % 2 else 3.4), 9, rng, mat, root=(lean, 0.1, 3.1) if near else None)
    return part.build()


def pine(near=False):
    """A stone pine 15 m tall, with a flat crown high over the rest."""
    part = Part("hill-pine")
    rng = random.Random(12)
    if not near:
        part.tube(bezier((0, 0, -1), (0.4, 0, 4), (-0.5, 0.2, 8), (0.3, 0, 12.5), 6), [0.4, 0.36, 0.32, 0.28, 0.24, 0.2, 0.14], "trunk", 6, caps=False)
    for i in range(5):
        a = TAU * i / 5 + rng.random()
        if not near:
            part.tube([(0, 0, 9.4 + i * 0.3), (math.cos(a) * 3, math.sin(a) * 3, 12.4)], [0.14, 0.06], "trunk", 4, caps=False)
    if near:
        roots(part, 0, 0, 12)
    crown(part, (0.2, 0, 13), (4.8, 4.4, 1.5), 8, rng, "canopy_dark", root=(0, 0, 10) if near else None)
    return part.build()


def cypress(near=False):
    """A cypress 14 m tall."""
    part = Part("hill-cypress")
    if not near:
        part.tube([(0, 0, -1), (0, 0, 1.4)], [0.25, 0.2], "trunk", 5, caps=False)
    rng = random.Random(4)
    profile = [(0.8, 0.45), (2, 1.05), (4, 1.32), (6, 1.3), (8, 1.14), (10, 0.86), (12, 0.5), (13.4, 0.2), (14.2, 0.02)]
    if near:
        roots(part, 0, 0, 4)
        part.tube([(0, 0, 1), (0, 0, 13.7)], [0.2, 0.025], "trunk", 6)
        for z, r in profile[1:-1]:
            bough(part, (0, 0, z - 1), (0, 0, z), (r, r, 1.55), "canopy_dark", z)
        return part.build()
    for k in range(3):
        a = TAU * k / 3
        part.tube([(math.cos(a) * r * 0.32 + rng.uniform(-0.1, 0.1), math.sin(a) * r * 0.32 + rng.uniform(-0.1, 0.1), z * (1 - 0.07 * k)) for z, r in profile], [r * rng.uniform(0.72, 0.9) for _, r in profile], "canopy_dark", 7, caps=False)
    return part.build()


def wood(name, seed, near=False):
    """The tops of some trees that grow together, 16 m across."""
    part = Part(name)
    rng = random.Random(seed)
    for i in range(6):
        a = TAU * i / 5 + rng.uniform(-0.3, 0.3)
        r = rng.uniform(4.4, 6.6) if i else 0
        size = rng.uniform(3, 4.2)
        x, y = r * math.cos(a), r * math.sin(a)
        fork = (x, y, 2.25 + 0.14 * i)
        if near:
            lean = Vector((math.sin(a + seed), math.cos(a + seed), 0)) * (0.28 + i * 0.07)
            foot = Vector((x, y, 0)) - lean
            waist = foot + lean * 0.3 + Vector((0, 0, 1.45))
            part.tube([foot - Vector((0, 0, 7)), foot, foot + Vector((0, 0, 0.75)), waist, fork],
                      [0.36, 0.49, 0.35, 0.25, 0.17], "trunk", 8, caps=False)
            roots(part, foot.x, foot.y, seed * 17 + i)
            part.blob(waist + lean.normalized() * 0.21, (0.14, 0.15, 0.22), "trunk", 0.18, 2, i, 3, 6)
        crown(part, (x, y, rng.uniform(3.6, 6.4) + (1.2 if i == 0 else 0)), (size, size, size * 0.8), 3, rng, "canopy" if i % 3 else "canopy_dark", 4, 6, 0.72, False, fork if near else None)
    return part.build()


def scrub(near=False):
    """Low bushes 6 m across."""
    part = Part("hill-scrub")
    rng = random.Random(6)
    for i in range(6):
        a = TAU * i / 5
        r = rng.uniform(1.2, 2.3) if i else 0
        s = rng.uniform(1.1, 1.9)
        center = (r * math.cos(a), r * math.sin(a), s * 0.35)
        mat = "canopy" if i % 2 else "canopy_dry"
        if near:
            bough(part, (0, 0, -0.4), center, (s, s, s * 0.8), mat, i)
        else:
            part.blob(center, (s, s, s * 0.8), mat, 0.4, 1.8, i, 4, 7)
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
        part.stone((0, 0, high * 0.25), (rng.uniform(1.9, 2.9), rng.uniform(1.6, 2.3), high), "cliff", i * 3 + 1, 8, 0)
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
    part.beam(*ridge, 0.19, "roof_tiles")
    for i, end in enumerate((0, 1, 1, 0) if w >= d else (0, 0, 1, 1)):
        part.beam(v[i], ridge[end], 0.13, "roof_tiles")
        part.beam(v[i], v[(i + 1) % 4], 0.13, "lead")
    for s in (-1, 1):
        pipe = x + s * (w / 2 - 0.22)
        part.beam((pipe, y - b, z), (pipe, y - b + 0.42, z - 0.32), 0.12, "lead")
        part.beam((pipe, y - b + 0.42, z - 0.32), (pipe, y - b + 0.42, 0), 0.12, "lead")
    part.box((x, y, z - 0.08), (w + 0.9, d + 0.9, 0.16), "wood")


def chimney(part, x, y, z, high=1.6):
    part.box((x, y, z + high / 2), (0.7, 0.7, high), "hill_wall")
    part.box((x, y, z + high), (0.95, 0.95, 0.16), "limestone")


def base(part, w, door, deep=7):
    """The terrace a home stands on. Its wall goes down into the hill, and a gate in the parapet stands before the door."""
    part.box((0, (deep - 1.4) / 2, -7), (w + 1.4, deep + 1.6, 14), "drystone")
    rng = random.Random(int(w * 10))
    end, gate = w / 2 + 0.7, 0.6
    for a, b in ((-end, door - gate), (door + gate, end)):
        part.box(((a + b) / 2, -1.35, 0.45), (b - a, 0.4, 0.9), "drystone")
        part.box(((a + b) / 2, -1.35, 0.95), (b - a + 0.05, 0.56, 0.14), "limestone")
    for s in (-1, 1):
        # A post on each side of the gate, with a cap that sheds the rain and the iron pins of a gate long gone.
        x = door + s * (gate + 0.17)
        part.box((x, -1.35, 0.6), (0.34, 0.46, 1.2), "limestone")
        part.box((x, -1.35, 1.24), (0.44, 0.58, 0.1), "limestone")
        part.box((x, -1.35, 1.33), (0.34, 0.46, 0.1), "limestone", 0.55)
    for z in (0.35, 0.95):
        part.box((door - gate + 0.025, -1.35, z), (0.05, 0.05, 0.07), "iron")
    # Many feet have worn the sill of the gate.
    part.at(door, 0, 0.02)
    worn(part, -gate, gate, -1.56, -1.14, 0.05, 0.012, rng)
    part.at()
    for i in range(4):
        x = (i / 3 - .5) * (w - .6)
        # The boxes stand clear of the posts.
        if abs(x - door) < 1.45:
            x = door + math.copysign(1.45, x - door)
        part.box((x, -1.35, 1.13), (.86, .42, .27), "wood")
        leaves(part, (x, -1.36, 1.36), (.56, .33, .29), 54, "leaf", rng, .18)
    for i in range(6):
        x = -w / 2 + .42 + .23 * math.sin(i)
        part.beam((x, -1.58, 1.35 - i * .42), (x, -1.66, .89 - i * .42), .04, "trunk")
        leaves(part, (x, -1.69, 1.13 - i * .42), (.38, .2, .35), 34, "leaf", rng, .17)


def worn(part, x0, x1, y0, y1, thick, dish, rng, mat="slab", nose=0.02, middle=0.0, spread=0.36):
    """A slab with its top at z 0, hollowed by feet along the middle, and with a rounded, chipped edge towards -Y."""
    columns, rows = max(3, round((x1 - x0) / 0.15)), max(2, round((y1 - y0) / 0.16))
    xs = [x0 + (x1 - x0) * i / columns for i in range(columns + 1)]
    chips = [rng.uniform(0, 0.012) + (rng.uniform(0.01, 0.035) if rng.random() < 0.18 else 0) for _ in xs]

    def low(x, t):
        return dish * math.exp(-(((x - middle) / spread) ** 2)) * (0.45 + 0.55 * t)

    lines = []
    for j in range(rows + 1):
        t = j / rows
        y = y1 + (y0 + nose - y1) * t
        lines.append([(x, y + (chip if j == rows else 0), -low(x, t) - rng.uniform(0, 0.002)) for x, chip in zip(xs, chips)])
    lines.append([(x, y0 + chip, -low(x, 1) - nose * 0.8 - chip * 0.6) for x, chip in zip(xs, chips)])
    lines.append([(x, y0 + 0.012, -thick) for x in xs])
    n = columns + 1
    verts = [v for line in lines for v in line]
    faces = [(j * n + i, (j + 1) * n + i, (j + 1) * n + i + 1, j * n + i + 1) for j in range(len(lines) - 1) for i in range(columns)]
    part.add(verts, faces, mat)
    for i, turn in ((0, 1), (columns, -1)):
        x = xs[i]
        rim = [line[i] for line in lines] + [(x, y1, -thick)]
        part.add(rim, [tuple(range(len(rim)))[::turn]], mat)


# The steps that `game/world/hill-steps.ts` lays from the gate down to the slope. Their size is `WIDE`, `TREAD` and `FOOT` there.
WIDE, TREAD, FOOT = 1.5, 0.28, 0.7


def tread(seed):
    """One stone step. It lies on the dry stone below it, reaches under the next and juts out over its own riser."""
    part, rng = Part(f"hill-tread-{seed}"), random.Random(40 + seed)
    y0, y1 = -TREAD / 2 - 0.035, TREAD / 2 + 0.03
    joint = (None, -0.22, 0.31)[seed]
    end = WIDE / 2 + 0.01
    ends = [(-end, end)] if joint is None else [(-end, joint - 0.006), (joint + 0.006, end)]
    for a, b in ends:
        worn(part, a, b, y0 + rng.uniform(0, 0.012), y1, 0.13, 0.026, rng, middle=(-0.05, 0.06, 0)[seed])
    return part.build()


def flags(name, long, rows, seed):
    """Flagstones on a landing, laid in rows with open joints and hollowed where the way crosses them."""
    part, rng = Part(name), random.Random(seed)
    y = -long / 2 - 0.03
    for k, deep in enumerate(rows):
        y1 = y + deep * (long + 0.06)
        cut = (-0.18, 0.24, -0.05)[k % 3] + rng.uniform(-0.05, 0.05)
        for a, b in ((-WIDE / 2 - 0.02, cut), (cut, WIDE / 2 + 0.02)):
            drop = rng.uniform(0, 0.007)
            part.at(0, 0, -drop)
            worn(part, a + 0.007, b - 0.007, y + 0.007, y1 - 0.007, 0.13, 0.014, rng, nose=0.012)
        y = y1
    part.at()
    # Earth and moss fill the joints.
    part.box((0, 0, -0.1), (WIDE - 0.04, long - 0.04, 0.1), "drystone")
    return part.build()


def rail_post():
    """A post of the railing on the steps: square iron on a plate with four bolts, under the handrail."""
    part = Part("hill-post")
    part.box((0, 0, 0.535), (0.045, 0.045, 1.05), "homes_iron")
    part.box((0, 0, 0.012), (0.14, 0.14, 0.024), "homes_iron")
    part.box((0, 0, 0.045), (0.07, 0.07, 0.05), "homes_iron", 0.7)
    for x in (-0.048, 0.048):
        for y in (-0.048, 0.048):
            part.box((x, y, 0.03), (0.02, 0.02, 0.018), "homes_iron")
    return part.build()


def body(part, x, y, w, d, floors, rows, rng, shutters="hill_shutter", door=True, wall="hill_wall"):
    """Walls with windows on the front and both sides. `rows` is how many windows the front has."""
    high = floors * 3.1 + 0.4
    part.box((x, y + d / 2, high / 2 - 0.5), (w, d, high + 1), wall)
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


def apiary(p):
    for i, x in enumerate((-3.95, -3.12, -2.29)):
        for side in (-1, 1):
            p.box((x + side * .24, -.6, .15), (.09, .6, .3), "wood")
        for k in range(3 + i % 2):
            p.box((x, -.6, .38 + k * .2), (.65, .63, .19), "awning_gold" if k % 2 else "hill_wall")
            p.box((x, -.93, .38 + k * .2), (.26, .04, .035), "wood")
        p.box((x, -.6, .91 + i % 2 * .2), (.76, .75, .085), "lead")
        p.box((x, -.95, .29), (.65, .26, .05), "wood")


def easel(p):
    p.at(-1.78, -.63, 0, rz=.23)
    for x in (-.42, .42):
        p.beam((x, -.2, 0), (0, 0, 1.72), .055, "wood")
    p.beam((0, .38, 0), (0, 0, 1.55), .055, "wood")
    p.box((0, -.2, .69), (1, .23, .06), "wood")
    p.box((0, -.19, 1.12), (.87, .06, .81), "hill_wall")
    p.box((0, -.222, .97), (.78, .01, .39), "glaze")
    p.tube([(.19, -.22, 1.3), (.19, -.24, 1.3)], .109, "awning_gold", 14)
    p.at()


def swing(p):
    for x in (1.36, 2.48):
        p.beam((x, -.86, 2.65), (x, -.86, .56), .026, "wood")
    p.box((1.92, -.86, .55), (1.32, .42, .085), "wood")


def villa():
    """Two floors under a hipped roof, 9 m wide."""
    part, rng = Part("hill-villa"), random.Random(2)
    base(part, 9, 1.05)
    apiary(part)
    top = body(part, 0, 0, 9, 7, 2, 4, rng)
    part.box((0, 0, 3.2), (9.1, 0.16, 0.14), "limestone")
    hip_roof(part, 0, 3.5, top, 9, 7, 2.1)
    chimney(part, 2.6, 4.6, top + 0.6, 2)
    return part.build()


def cottage():
    """One floor and a pergola, 7 m wide."""
    part, rng = Part("hill-cottage"), random.Random(5)
    base(part, 7, 0, 6)
    swing(part)
    top = body(part, 0, 0, 7, 6, 1, 3, rng, "awning", wall="limestone")
    hip_roof(part, 0, 3, top, 7, 6, 1.9)
    chimney(part, -2, 3.8, top + 0.5, 1.8)
    for x in (-3.78, -0.77, 0.77, 3.78):
        low = 1.36 if abs(x) < 1 else 0
        part.box((x, -1.4, (2.6 + low) / 2), (0.16, 0.16, 2.6 - low), "wood")
    part.box((0, -0.75, 2.66), (7.8, 1.7, 0.1), "wood")
    leaves(part, (1, -.8, 2.85), (3, .9, .39), 330, "leaf", rng, .3)
    return part.build()


def long_house():
    """A long house of two floors with a lower wing, 13 m wide."""
    part, rng = Part("hill-long"), random.Random(9)
    base(part, 13, -0.95)
    top = body(part, -2, 0, 9, 7, 2, 4, rng)
    low = body(part, 4.6, 0.8, 4, 6, 1, 1, rng, "wood", door=False, wall="drystone")
    hip_roof(part, -2, 3.5, top, 9, 7, 1.9)
    hip_roof(part, 4.6, 3.8, low, 4, 6, 1.2)
    chimney(part, -5, 3.4, top + 0.6, 1.9)
    chimney(part, 1, 4.2, top + 0.6, 1.7)
    return part.build()


def stepped():
    """Flat-roofed rooms on top of each other with gardens on the roofs, 10 m wide."""
    part, rng = Part("hill-steps"), random.Random(14)
    base(part, 10, 1.175)
    body(part, 0, 0, 10, 7, 1, 4, rng, None)
    body(part, 1.6, 0, 6.4, 7, 1, 2, rng, None, False)
    part.at(1.6, 2.4, 3.5)
    high = body(part, 0, 0, 6.4, 5, 1, 2, rng, None, False)
    part.box((0, 2.5, high), (6.8, 5.4, 0.3), "limestone")
    part.at(1.6, 7.4, 3.5, rz=math.pi)
    for x in (-1.55, 1.55):
        opening(part, x, 0, 0.85, 1.25, 1.6, "window", "hill_shutter")
    part.at()
    chimney(part, 3.7, 6.4, high + 3.5, 1.55)
    part.box((0, 0, 3.6), (10.3, 0.3, 0.8), "hill_wall")
    part.box((0, 3.4, 3.42), (10.2, 7.2, 0.2), "limestone")
    for x in (-4, -2.6, 0.4, 3.4):
        part.box((x, .65, 3.72), (1.15, .64, .4), "wood")
        leaves(part, (x, .65, 4.08), (.68, .42, .4), 85, "leaf", rng, .21)
    return part.build()


def tower():
    """A narrow house of three floors, 6 m wide."""
    part, rng = Part("hill-tower"), random.Random(17)
    base(part, 6.4, 1.45, 6.4)
    easel(part)
    top = body(part, 0, 0, 6.4, 6.4, 3, 2, rng, "glaze")
    part.box((0, 3.2, 6.3), (6.55, 6.55, 0.14), "limestone")
    hip_roof(part, 0, 3.2, top, 6.4, 6.4, 1.7)
    chimney(part, 1.7, 4.4, top + 0.4, 1.7)
    return part.build()


MODELS = {
    "undergrowth": undergrowth,
    "shale": shale,
    "rosette": rosette, "turf": turf,
    "hill-oak-0-near": lambda: oak("hill-oak-0", 2, near=True),
    "hill-oak-1-near": lambda: oak("hill-oak-1", 7, near=True),
    "hill-blossom-near": lambda: oak("hill-blossom", 5, "canopy_pink", True),
    "hill-pine-near": lambda: pine(True),
    "hill-cypress-near": lambda: cypress(True),
    "hill-wood-0-near": lambda: wood("hill-wood-0", 3, True),
    "hill-wood-1-near": lambda: wood("hill-wood-1", 8, True),
    "hill-scrub-near": lambda: scrub(True),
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
    **{f"hill-tread-{seed}": lambda seed=seed: tread(seed) for seed in range(3)},
    "hill-landing": lambda: flags("hill-landing", WIDE, (0.36, 0.3, 0.34), 5),
    "hill-foot": lambda: flags("hill-foot", FOOT, (0.55, 0.45), 9),
    "hill-post": rail_post,
}
