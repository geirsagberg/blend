"""What floats over the city: lids that dance on chimney steam, lamps along the channel, combs that catch fog, and the mirror
over Market Street.
Each stands around the middle of what Pom holds on to. The sizes have to match `game/world/floats.ts`."""

import math
import random

from mathutils import Vector

from kit import PALETTE, Part, bezier

PALETTE.update(sun_glass="#cfe6e0", lid_hollow="#6a564a", tar="#231f1d", tar_red="#4a231c", tar_pale="#3d3731", rope="#7a6448", sailcloth="#cfc3a5", sail_patch="#b08a4e", verdigris="#4d6661", copper_worn="#8a4f33", comb_wire="#2f3a36", canvas_wine="#451f2c", timber="#262322", lantern="#ffb84c")
TAU = math.tau


def around(radius, z, count=48):
    """A closed ring as a path for `tube`."""
    return [(math.cos(TAU * i / count) * radius, math.sin(TAU * i / count) * radius, z) for i in range(count + 1)]


def turned(part, profile, sides, mat, shape=None):
    """Spins a profile of (radius, z) around the upright axis. `mat` is a name, or picks one from the row and the side.
    `shape` moves a corner, given its angle, row, radius and height."""
    verts, faces, mats = [], [], []
    for i, (r, z) in enumerate(profile):
        for j in range(sides):
            a = TAU * j / sides
            k, h = shape(a, i, r, z) if shape else (r, z)
            verts.append((math.cos(a) * k, math.sin(a) * k, h))
    for i in range(len(profile) - 1):
        for j in range(sides):
            a, b = i * sides + j, i * sides + (j + 1) % sides
            faces.append((a, b, b + sides, a + sides))
            mats.append(mat(i, j) if callable(mat) else mat)
    part.add(verts, faces, mats, True)


def rivet(part, x, y, z, out, mat, size=0.045):
    ox, oy, oz = out
    part.tube([(x, y, z), (x + ox * size * 0.7, y + oy * size * 0.7, z + oz * size * 0.7)], [size, size * 0.45], mat, 5)


def lid():
    """A riveted lid 6 m across on the rail that Pom holds, which lies 3.3 m from the middle at z = 0."""
    part = Part("float_lid")
    rise = lambda r: 0.32 + 1.62 * math.sqrt(max(0, 1 - (r / 2.82) ** 2)) ** 1.25
    radii = [2.82, 2.79, 2.7, 2.55, 2.32, 2.0, 1.58, 1.1, 0.55]
    turned(part, [(2.86, 0.02), (2.86, 0.32), *[(r, rise(r)) for r in radii], (0.4, rise(0.4))], 40, "riveted")
    # The hollow underneath.
    turned(part, [(2.86, 0.02), (2.76, 0.0), (2.72, 0.24), *[(r - 0.12, rise(r) - 0.13) for r in radii[1:]], (0.01, 1.78)], 40, "lid_hollow")
    part.tube(around(2.88, 0.08), 0.05, "iron", 6, caps=False)
    part.tube(around(2.86, 0.33), 0.035, "iron", 6, caps=False)
    for s in range(8):
        a = TAU * s / 8
        seam = [(math.cos(a) * r, math.sin(a) * r, rise(r) + 0.012) for r in [2.82, *radii[1:]]]
        part.tube(seam, 0.05, "iron", 4, caps=False, smooth=False)
        for side in (-1, 1):
            for r in (2.72, 2.5, 2.22, 1.92, 1.58, 1.2, 0.8):
                b = a + side * 0.14 / r
                k = math.sqrt(max(0, 1 - (r / 2.82) ** 2))
                rivet(part, math.cos(b) * r, math.sin(b) * r, rise(r), (math.cos(b) * (1 - k), math.sin(b) * (1 - k), k), "iron")
    for s in range(40):
        a = TAU * (s + 0.5) / 40
        rivet(part, math.cos(a) * 2.86, math.sin(a) * 2.86, 0.21, (math.cos(a), math.sin(a), 0), "iron", 0.04)
    # The cap and the ring it was once lifted by.
    part.tube([(0, 0, 1.86), (0, 0, 2.02), (0, 0, 2.06), (0, 0, 2.16)], [0.62, 0.58, 0.42, 0.4], "iron", 20, smooth=False)
    part.tube([(math.cos(t) * 0.17, 0, 2.3 + math.sin(t) * 0.17) for t in [TAU * i / 12 for i in range(13)]], 0.04, "iron", 6, caps=False)
    part.tube(around(3.3, 0, 56), 0.075, "rail", 8, caps=False)
    for s in range(10):
        a = TAU * (s + 0.5) / 10
        x, y = math.cos(a), math.sin(a)
        part.tube([(x * 2.84, y * 2.84, 0.22), (x * 3.2, y * 3.2, 0.2), (x * 3.3, y * 3.3, 0.0)], 0.036, "iron", 6)
        part.box((x * 2.86, y * 2.86, 0.2), (0.16, 0.16, 0.2), "iron")
    for s in range(3):
        a = TAU * s / 3 + 0.3
        part.tube([(math.cos(a) * 2.68 + math.cos(t) * 0.11, math.sin(a) * 2.68, 0.06 + math.sin(t) * 0.13) for t in [TAU * i / 8 for i in range(9)]], 0.035, "iron", 5, caps=False)
    return part.build()


def chain():
    """A slack chain from the rim of a chimney at z = 0 to its lid 4.6 m above. It hangs out towards +X."""
    part = Part("float_chain")
    count, high = 10, 4.6
    for i in range(count):
        s = (i + 0.5) / count
        # Two halves of links, turned across each other.
        x, z = 2.4 * s * (1 - s), s * high
        lean = math.atan2(2.4 * (1 - 2 * s), high)
        loop = []
        for t in (0, 40, 90, 140, 180, 220, 270, 320, 360):
            a = math.radians(t)
            along = math.cos(a) * 0.13 + math.copysign(0.14, math.cos(a)) if t not in (90, 270) else 0
            loop.append((along, math.sin(a) * 0.105))
        points = []
        for along, side in loop:
            across, deep = (side, 0) if i % 2 else (0, side)
            points.append((x + math.sin(lean) * along + math.cos(lean) * across, deep, z + math.cos(lean) * along - math.sin(lean) * across))
        part.tube(points, 0.036, "iron", 5, caps=False)
    return part.build()


def chimney():
    """The top 8 m of a round brick stack, whose mouth is at z = 0."""
    part = Part("float_chimney")
    turned(part, [(1.3, -1.6), (1.3, 0.0), (1.72, 0.0), (1.72, -0.28), (1.82, -0.32), (1.82, -0.85), (1.7, -0.95), (1.62, -1.2), (1.58, -1.25), (1.74, -3.4), (2.0, -8.0)], 28, "brick")
    turned(part, [(0.01, -1.5), (1.3, -1.5)], 28, "soot")
    for z, r in ((-1.75, 1.63), (-4.2, 1.8), (-6.9, 1.95)):
        turned(part, [(r, z - 0.09), (r + 0.045, z - 0.08), (r + 0.045, z + 0.08), (r, z + 0.09)], 28, "iron")
        part.box((r + 0.08, 0, z), (0.16, 0.24, 0.12), "iron")
    for s in range(3):
        a = TAU * s / 3 + 0.3
        part.tube([(math.cos(a) * (1.86 + math.cos(t) * 0.1), math.sin(a) * (1.86 + math.cos(t) * 0.1), -0.45 + math.sin(t) * 0.13) for t in [TAU * i / 8 for i in range(9)]], 0.035, "iron", 5, caps=False)
    # Rungs up one side.
    for i in range(16):
        z = -7.7 + i * 0.42
        r = 1.58 + (2.0 - 1.58) * (-1.25 - z) / 6.75
        part.tube([(-r + 0.03, -0.2, z), (-r - 0.16, -0.2, z), (-r - 0.16, 0.2, z), (-r + 0.03, 0.2, z)], 0.018, "iron", 4)
    return part.build()


def shaft():
    """1 m of the stack below, to be stretched down to the street."""
    part = Part("float_shaft")
    turned(part, [(2.0, 0.0), (2.06, -1.0)], 28, "brick")
    return part.build()


def lamp():
    """A tarred bag of steam that carries a ship's lantern. Pom holds the rope ring around its neck, 1.4 m from the middle at z = 0."""
    part = Part("float_lamp")
    rng = random.Random(12)
    profile = [(0.5, 0.95), (0.56, 1.05), (0.52, 1.2), (0.55, 1.6), (0.7, 1.95), (1.02, 2.35), (1.5, 2.85), (2.05, 3.45), (2.62, 4.15), (3.12, 4.95), (3.5, 5.8), (3.68, 6.65), (3.62, 7.5), (3.3, 8.3), (2.72, 9.0), (1.95, 9.52), (1.05, 9.84), (0.35, 9.95), (0.02, 9.96)]
    cloth = {}
    for row in range(5):
        for gore in range(12):
            cloth[row, gore] = rng.choices(["tar", "tar_pale", "tar_red"], [6, 3, 2.4])[0]

    def patch(i, j):
        return cloth[min(4, i // 4), ((j + (i // 4) * 2) // 4) % 12]

    def shape(a, i, r, z):
        # Twelve gores belly out between the seams, and the cloth is gathered at the neck.
        belly = 1 + 0.028 * abs(math.sin(a * 6)) * min(1, r)
        fold = 0.075 * max(0, 1 - abs(z - 1.9) / 1.5) * math.cos(a * 16)
        sag = 0.05 * math.sin(a * 2 + 1) * r / 3.6
        return r * (belly + fold), z + sag

    turned(part, profile, 48, patch, shape)
    for s in range(12):
        a = TAU * s / 12
        part.tube([(math.cos(a) * (r + 0.015), math.sin(a) * (r + 0.015), z + 0.05 * math.sin(a * 2 + 1) * r / 3.6) for r, z in profile[5:17]], 0.022, "rope", 4, caps=False)
    for z, r in ((1.2, 0.56), (1.32, 0.57)):
        part.tube(around(r, z, 24), 0.05, "rope", 6, caps=False)
    part.tube(around(2.66, 4.15), 0.05, "rope", 6, caps=False)
    # The ring, bound with cord and shod where hooks have worn it bright.
    ring = [(math.cos(TAU * i / 96) * 1.4, math.sin(TAU * i / 96) * 1.4, 0) for i in range(97)]
    part.tube(ring, [0.105 + 0.017 * (i % 2) for i in range(97)], "rope", 8, caps=False)
    for s in range(6):
        part.tube([(math.cos(TAU * s / 6 + t) * 1.4, math.sin(TAU * s / 6 + t) * 1.4, 0) for t in (-0.1, -0.035, 0.035, 0.1)], 0.133, "rail", 10)
    for s in range(4):
        a = TAU * (s + 0.5) / 4
        x, y = math.cos(a), math.sin(a)
        for b in (-0.22, 0.22):
            part.tube([(x * 1.4, y * 1.4, 0.08), (math.cos(a + b) * 2.66, math.sin(a + b) * 2.66, 4.15)], 0.024, "rope", 5)
        part.blob((x * 1.4, y * 1.4, 0.13), (0.1, 0.1, 0.08), "rope", rings=5, sides=8)
    # The valve that lets steam in, and the lantern under it.
    part.tube([(0, 0, 0.98), (0, 0, 0.9), (0, 0, 0.88), (0, 0, 0.42), (0, 0, 0.4), (0, 0, 0.3)], [0.3, 0.3, 0.15, 0.15, 0.22, 0.22], "brass", 14)
    part.tube([(0, 0, 0.64), (0.66, 0, 0.64), (0.74, 0, 0.58), (0.74, 0, 0.4)], 0.055, "brass", 8)
    part.tube([(0.42, math.cos(t) * 0.13, 0.64 + math.sin(t) * 0.13) for t in [TAU * i / 12 for i in range(13)]], 0.022, "brass", 5, caps=False)
    for s in range(4):
        a = TAU * s / 4
        part.tube([(math.cos(a) * 0.2, math.sin(a) * 0.2, 0.35), (math.cos(a) * 1.32, math.sin(a) * 1.32, 0.0)], 0.022, "iron", 5)
    part.tube([(0, 0, 0.3), (0, 0, 0.1)], 0.03, "iron", 6)
    part.tube([(0, 0, 0.12), (0, 0, 0.0), (0, 0, -0.06), (0, 0, -0.14)], [0.08, 0.27, 0.33, 0.33], "brass", 16)
    part.tube([(0, 0, -0.14), (0, 0, -0.3), (0, 0, -0.82), (0, 0, -0.96)], [0.2, 0.25, 0.25, 0.2], "lantern", 12)
    part.tube([(0, 0, -0.95), (0, 0, -1.04), (0, 0, -1.1)], [0.31, 0.31, 0.16], "brass", 16)
    for s in range(8):
        a = TAU * s / 8
        part.tube([(math.cos(a) * r, math.sin(a) * r, z) for r, z in ((0.31, -0.12), (0.34, -0.35), (0.34, -0.8), (0.3, -0.98))], 0.016, "iron", 4)
    for z in (-0.4, -0.72):
        part.tube(around(0.345, z, 20), 0.016, "iron", 4, caps=False)
    return part.build()


def cord(name, long, bulge, strands):
    """Hoses and ropes `long` meters from z = 0 up to where they hang from, sagging out towards +X. A strand has a radius,
    a material, how much more it sags than the others, and how far to the side it hangs."""

    def build():
        part = Part(name.replace("-", "_"))
        for radius, mat, more, side in strands:
            path = []
            for i in range(25):
                s = i / 24
                path.append((bulge * more * 4 * s * (1 - s) * (1.25 - 0.5 * s), side * math.sin(math.pi * s), s * long))
            part.tube(path, radius, mat, 8)
            if radius > 0.06:
                for i in (0, 24):
                    x, y, z = path[i]
                    part.tube([(x, y, z - 0.2), (x, y, z + 0.2)], radius * 1.45, "brass", 10)
        return part.build()

    return build


def pile():
    """A mooring pile whose cleat is at z = 0. It stands on the bottom of the channel."""
    part = Part("float_pile")
    part.tube([(0.03, 0, -4.6), (0, 0, -2), (0, 0, 0.5), (0, 0, 0.62)], [0.36, 0.33, 0.3, 0.24], "timber", 12)
    part.tube([(1.5, 0.3, -4.4), (0.2, 0.05, -0.9)], 0.15, "timber", 8)
    for z in (-0.95, 0.38):
        part.tube([(0, 0, z - 0.06), (0, 0, z + 0.06)], 0.335, "iron", 12, smooth=False)
    for i in range(4):
        part.tube([(x * (1 + 0.02 * i), y, -0.18 + i * 0.09) for x, y, _ in around(0.35, 0, 16)], 0.045, "rope", 5, caps=False)
    part.tube([(0.2, -0.34, 0.12), (-0.2, -0.34, 0.12)], 0.04, "iron", 6)
    return part.build()


def drain():
    """The pipe that a hose empties into. It ends at z = 0, 60 cm over the floor that it stands on."""
    part = Part("float_drain")
    part.tube([(0, 0, -0.62), (0, 0, -0.55), (0, 0, -0.54), (0, 0, -0.08), (0, 0, -0.06), (0, 0, 0.04)], [0.36, 0.36, 0.17, 0.17, 0.22, 0.22], "verdigris", 14, smooth=False)
    for i in range(6):
        a = TAU * i / 6
        rivet(part, math.cos(a) * 0.28, math.sin(a) * 0.28, -0.55, (0, 0, 1), "iron", 0.04)
    part.blob((0, 0, 0.04), (0.2, 0.2, 0.16), "copper_worn", rings=6, sides=12)
    # The wheel that shuts it.
    part.tube([(0.15, 0, -0.3), (0.38, 0, -0.3)], 0.035, "brass", 6)
    part.tube([(0.38, math.cos(t) * 0.14, -0.3 + math.sin(t) * 0.14) for t in [TAU * i / 12 for i in range(13)]], 0.022, "brass", 5, caps=False)
    return part.build()


def comb():
    """Wires under a float 18 m long, which catch the fog and let it run down into a copper gutter. Pom holds the worn keel of
    the gutter, along X at z = 0."""
    part = Part("float_comb")
    # The gutter is a half pipe, green outside and still bright inside, and it narrows towards its ends.
    steps, arc = 20, 10
    for radius, mat, flip in ((0.5, "verdigris", 1), (0.455, "copper_worn", -1)):
        verts, faces = [], []
        for i in range(steps + 1):
            x = -8 + 16 * i / steps
            r = radius * (1 - 0.35 * abs(x / 8) ** 5)
            for j in range(arc + 1):
                a = math.pi * (1 + j / arc)
                verts.append((x, math.cos(a) * r, 0.52 + math.sin(a) * r))
        for i in range(steps):
            for j in range(arc):
                q = i * (arc + 1) + j
                faces.append((q, q + 1, q + arc + 2, q + arc + 1)[::flip])
        part.add(verts, faces, mat, True)
    for side in (-1, 1):
        part.tube([(x, side * 0.48 * (1 - 0.35 * abs(x / 8) ** 5), 0.53) for x in [-8 + 16 * i / steps for i in range(steps + 1)]], 0.035, "verdigris", 6)
    for x in (-5.6, -2.8, 0, 2.8, 5.6):
        part.tube([(x, math.cos(math.pi * (1 + j / 10)) * 0.515, 0.52 + math.sin(math.pi * (1 + j / 10)) * 0.515) for j in range(11)], 0.035, "verdigris", 5)
    part.tube([(-7.8, 0, 0.02), (7.8, 0, 0.02)], 0.06, "rail", 8)
    # The frame that holds the wires, and the wires.
    posts = (-7.3, -2.45, 2.45, 7.3)
    for x in posts:
        part.tube([(x, 0, 0.3), (x, 0, 6.9)], 0.075, "girder", 8)
        part.box((x, 0, 0.62), (0.2, 0.9, 0.1), "girder")
        part.tube([(x, -0.42, 0.62), (x, 0, 1.5), (x, 0.42, 0.62)], 0.03, "girder", 5)
    for z in (0.95, 6.75):
        part.tube([(-7.5, 0, z), (7.5, 0, z)], 0.055, "girder", 8)
    # The wires are thinner than a pixel from afar, so the game paints them on a sheet.
    part.add([(-7.3, 0, 0.95), (7.3, 0, 0.95), (7.3, 0, 6.75), (-7.3, 0, 6.75)], [(0, 1, 2, 3)], "comb_wire", False)
    # The float: sailcloth over hoops, sewn from ten gores.
    girth = lambda x: 1.5 * max(0, 1 - abs(x / 9) ** 2.2) ** 0.62
    rows, sides = 26, 30
    verts, faces, mats = [], [], []
    rng = random.Random(5)
    spots = {(rng.randrange(3, 22), rng.randrange(10)): "sail_patch" if n < 2 else "cream" for n in range(9)}
    for i in range(rows + 1):
        x = -9 * math.cos(math.pi * i / rows)
        for j in range(sides):
            a = TAU * j / sides
            r = girth(x) * (1 + 0.02 * abs(math.sin(a * 5)))
            verts.append((x, math.cos(a) * r, 8.35 + math.sin(a) * r))
    for i in range(rows):
        for j in range(sides):
            p, q = i * sides + j, i * sides + (j + 1) % sides
            faces.append((p, q, q + sides, p + sides))
            mats.append(spots.get((i // 2 * 2, j // 3), "sailcloth"))
    part.add(verts, faces, mats, True)
    for x in (-7.2, -4.8, -2.4, 0, 2.4, 4.8, 7.2):
        r = girth(x) + 0.012
        part.tube([(x, math.cos(TAU * i / 30) * r, 8.35 + math.sin(TAU * i / 30) * r) for i in range(31)], 0.028, "cream", 4, caps=False)
    for side in (-1, 1):
        part.blob((side * 9, 0, 8.35), (0.16, 0.13, 0.13), "brass", rings=6, sides=8)
    for x in posts:
        r = girth(x)
        for side in (-1, 1):
            part.tube([(x, 0, 6.85), (x, side * r * 0.72, 8.35 - r * 0.7)], 0.035, "girder", 5)
    return part.build()


def cut(shape, rim):
    """The part of a flat shape that lies inside a rim of points, which runs counterclockwise."""
    for (ax, ay), (bx, by) in zip(rim, rim[1:] + rim[:1]):
        inside = lambda p: (bx - ax) * (p[1] - ay) - (by - ay) * (p[0] - ax)
        kept = []
        for p, q in zip(shape, shape[1:] + shape[:1]):
            i, j = inside(p), inside(q)
            if i >= 0:
                kept.append(p)
            if i * j < 0:
                kept.append((p[0] + (q[0] - p[0]) * i / (i - j), p[1] + (q[1] - p[1]) * i / (i - j)))
        shape = kept
    return shape


def mirror():
    """A round mirror 6.4 m across that sends the sun down the well, under a dark balloon that the sun warms. Pom holds the bar
    under it, along X at z = 0. The glass faces -Y and 19 degrees down, halfway between the storm's sun and the foot of its beam."""
    part = Part("float_mirror")
    radius, high = 3.2, 4.2
    sin, cos = math.sin(math.radians(19)), math.cos(math.radians(19))
    out, up, middle = Vector((0, -cos, -sin)), Vector((0, -sin, cos)), Vector((0, 0, high))
    on = lambda a, r, off=0: middle + Vector((math.cos(a) * r, 0, 0)) + up * (math.sin(a) * r) + out * off
    # Flat square panes on a hollow iron plate that shows between them. Each lies a little off the next, so that they glint in turn.
    hollow = lambda x, y: -0.24 * (1 - (x * x + y * y) / radius ** 2)
    spot = lambda x, y, off: middle + Vector((x, 0, 0)) + up * y + out * off
    rng = random.Random(5)
    rim = [(math.cos(TAU * i / 48) * 3.06, math.sin(TAU * i / 48) * 3.06) for i in range(48)]
    wide, half = 1.14, 0.55
    for row in range(-3, 4):
        for column in range(-3, 4):
            x, y = column * wide, row * wide
            corners = cut([(x - half, y - half), (x + half, y - half), (x + half, y + half), (x - half, y + half)], rim)
            if len(corners) < 3:
                continue
            tip, lean = 0.48 * x / radius ** 2 + rng.uniform(-0.055, 0.055), 0.48 * y / radius ** 2 + rng.uniform(-0.055, 0.055)
            part.add([spot(u, v, hollow(x, y) + (u - x) * tip + (v - y) * lean) for u, v in corners], [tuple(range(len(corners)))], "sun_glass")
    ring = lambda r, off: [on(TAU * i / 48, r, off) for i in range(49)]
    for j in range(48):
        a, b = TAU * j / 48, TAU * (j + 1) / 48
        part.add([on(0, 0, -0.32), on(a, radius * 0.5, -0.26), on(b, radius * 0.5, -0.26), on(a, radius, -0.08), on(b, radius, -0.08)], [(0, 1, 2), (1, 3, 4, 2)], "iron")
    for j in range(48):
        a, b = TAU * j / 48, TAU * (j + 1) / 48
        part.add([on(0, 0, -0.55), on(b, radius, -0.14), on(a, radius, -0.14)], [(0, 1, 2)], "riveted")
    part.tube(ring(radius, -0.02), 0.17, "iron", 10, caps=False)
    # The yoke: a pivot at each side, and from it an arm down to the bar.
    for side in (-1, 1):
        pivot = Vector((side * 3.55, 0, high))
        part.tube([(side * 3.2, 0, high), pivot], 0.11, "iron", 8)
        part.tube([(side * 3.42, 0, high), (side * 3.68, 0, high)], 0.24, "brass", 12, smooth=False)
        part.tube([pivot, (side * 3.3, 0, 0)], 0.09, "girder", 8)
        part.tube([pivot - Vector((side * 0.06, 0, 1.3)), (side * 2.3, 0, 0)], 0.055, "girder", 6)
        part.box((side * 3.3, 0, 0), (0.26, 0.26, 0.26), "iron")
    part.tube([(-3.4, 0, 0), (3.4, 0, 0)], 0.09, "rail", 10)
    # The balloon, sewn from twelve gores, with a band of rope round its waist.
    centre, girth, deep = 15.0, 5.5, 3.1
    rng = random.Random(3)
    gores = [rng.choice(["tar", "tar", "tar_pale"]) for _ in range(12)]
    turned(part, [(girth * math.sin(math.pi * i / 16) + 0.01, centre - deep * math.cos(math.pi * i / 16)) for i in range(17)], 48,
           lambda i, j: gores[j // 4],
           lambda a, i, r, z: (r * (1 + 0.025 * abs(math.sin(a * 6))), z))
    part.tube(around(girth * 1.025 + 0.03, centre), 0.07, "rope", 6, caps=False)
    part.tube([(0, 0, centre - deep - 0.35), (0, 0, centre - deep + 0.05)], [0.3, 0.55], "brass", 14)
    for s in range(12):
        a = TAU * s / 12
        part.tube([(math.cos(a) * (girth * math.sin(math.pi * i / 16) + 0.05), math.sin(a) * (girth * math.sin(math.pi * i / 16) + 0.05), centre - deep * math.cos(math.pi * i / 16)) for i in range(1, 9)], 0.025, "rope", 4, caps=False)
    # It carries the yoke by its two pivots.
    for side in (-1, 1):
        pivot = (side * 3.55, 0, high)
        for y in (-1, 0, 1):
            a = math.atan2(y * 0.75, side)
            part.tube([pivot, (math.cos(a) * girth * 1.025, math.sin(a) * girth * 1.025, centre)], 0.035, "rope", 5)
    return part.build()


def winch():
    """A hand winch on a block at z = 0, for one of the mirror's ropes, which leaves the drum 1.4 m up."""
    part = Part("float_winch")
    part.box((0, 0, 0.3), (1.7, 1.3, 0.6), "concrete")
    for side in (-1, 1):
        for y in (-0.4, 0.4):
            part.tube([(side * 0.6, y, 0.6), (side * 0.6, 0, 1.2)], 0.06, "iron", 6)
        part.tube([(side * 0.55, 0, 1.2), (side * 0.66, 0, 1.2)], 0.16, "iron", 10, smooth=False)
    part.tube([(-0.55, 0, 1.2), (0.55, 0, 1.2)], 0.2, "rope", 14)
    part.tube([(-0.55, 0, 1.2), (0.95, 0, 1.2)], 0.05, "iron", 6)
    part.tube([(0.9, math.cos(TAU * i / 20) * 0.45, 1.2 + math.sin(TAU * i / 20) * 0.45) for i in range(21)], 0.035, "brass", 6, caps=False)
    for i in range(4):
        a = TAU * i / 4
        part.tube([(0.9, 0, 1.2), (0.9, math.cos(a) * 0.45, 1.2 + math.sin(a) * 0.45)], 0.022, "brass", 5)
    return part.build()


MODELS = {
    "float-lid": lid,
    "float-chain": chain,
    "float-chimney": chimney,
    "float-shaft": shaft,
    "float-lamp": lamp,
    "float-pile": pile,
    "float-lamp-hose": cord("float-lamp-hose", 22, 4, [(0.085, "tar", 1, 0), (0.03, "rope", 0.55, 0.35)]),
    "float-comb": comb,
    "float-drain": drain,
    "float-comb-hose": cord("float-comb-hose", 28, 5, [(0.1, "sailcloth", 1, 0)]),
    "float-mirror": mirror,
    "float-winch": winch,
    "float-mirror-rope": cord("float-mirror-rope", 44, 1.5, [(0.055, "rope", 1, 0)]),
}
