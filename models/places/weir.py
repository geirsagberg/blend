"""The tide basin. The rail deck runs along X, five metres above datum."""

import math
import random

from city import leaves
from hills import crown
from kit import PALETTE, Part, bezier
from mathutils import Vector, noise
from railway import open_track

PALETTE.update(weir_lime="#b6aca0", weir_rail="#2b2c2e", weir_flower="#cfcdbd", weir_rock="#85888c", weir_soffit="#a89070", weir_leaf="#8f9438", weir_leaf_dark="#5c6f2f")


def arch():
    part = Part("weir_arch")
    # A vault between the faces of two piers. The darker lining follows the formwork.
    def rim(i, extra=0):
        a = math.pi * i / 48
        return (18 + extra) * math.cos(a), -8 + (10 + extra) * math.sin(a)

    for i in range(48):
        x, z = rim(i)
        u, v = rim(i + 1)
        part.add([(x, -3.2, z), (u, -3.2, v), (u, 3.2, v), (x, 3.2, z)], [(0, 1, 2, 3)], "weir_soffit", True)
        for side in (-1, 1):
            y = side * 3.2
            part.add([(x, y, z), (x, y, 4.4), (u, y, 4.4), (u, y, v)], [(0, 1, 2, 3)[::side]], "weir_lime")
            a, b = rim(i, 0.78)
            c, d = rim(i + 1, 0.78)
            part.add([(x, y * 1.01, z), (a, y * 1.01, b), (c, y * 1.01, d), (u, y * 1.01, v)], [(0, 1, 2, 3)], "weir_lime")
            e, f = rim(i, 0.88)
            g, h = rim(i + 1, 0.88)
            part.add([(a, y * 1.01, b), (e, y * 1.01, f), (g, y * 1.01, h), (c, y * 1.01, d)], [(0, 1, 2, 3)], "concrete_dark")
    part.box((0, 0, 4.62), (42, 7, 0.76), "slab")
    # Ballast up to the sleepers, from one kerb to the other.
    part.box((0, 0, 5.0), (42, 5.38, 0.03), "ballast")
    for x in range(-18, 19, 6):
        part.at(x, 0, 5.2, rz=math.pi / 2)
        open_track(part)
    part.at()
    for s in (-1, 1):
        part.box((s * 19.5, 0, -1.8), (3, 6.4, 12.4), "weir_lime")
        part.box((0, s * 2.85, 5.09), (42, 0.32, 0.18), "concrete_dark")
        part.box((0, s * 3.46, 4.38), (42, 0.14, 0.18), "concrete_dark")
        for z in (5.5, 6.08):
            part.tube([(-21, s * 3.36, z), (21, s * 3.36, z)], 0.046, "steel", 6)
        for i in range(21):
            part.box((-20 + 2 * i, s * 3.36, 5.54), (0.07, 0.07, 1.1), "steel")
        part.tube([(x, s * 3, z - 0.09) for x, z in (rim(i) for i in range(5, 44))], 0.1, "rail", 8)
    # A narrow shadow line under the coping and the line where the form changes.
    for y in (-3.21, 3.21):
        for x in (-16, -12, -8, -4, 0, 4, 8, 12, 16):
            z = -8 + 10.78 * math.sqrt(1 - (x / 18.78) ** 2)
            part.box((x, y, (z + 4.3) / 2), (0.03, 0.04, 4.3 - z), "concrete_dark")
    return part.build()


def post():
    """A flat post on a bolted foot, 1.1 m high from the path to the top of the rail."""
    part = Part("weir_post")
    part.box((0, 0, 0.015), (0.27, 0.25, 0.03), "weir_rail")
    for x in (-0.095, 0.095):
        for y in (-0.085, 0.085):
            part.tube([(x, y, 0.03), (x, y, 0.055)], 0.02, "zinc", 6, smooth=False)
    part.box((0, 0, 0.42), (0.075, 0.095, 0.78), "weir_rail", 0.9)
    for z, r in ((0.35, 0.034), (0.815, 0.053)):
        part.tube([(0, -0.06, z), (0, 0.06, z)], r, "weir_rail", 12)
    return part.build()


def rock(name, seed):
    """A few leaning slabs of split bedrock, one metre across and one metre high. The game paints it like the hills."""
    part = Part(name)
    rng = random.Random(seed)
    slabs = [(0, 0, 1.0, 0.36, 0.3)] + [(rng.uniform(-0.3, 0.3), rng.uniform(-0.3, 0.3), rng.uniform(0.45, 0.85), rng.uniform(0.2, 0.32), rng.uniform(0.18, 0.28)) for _ in range(4)]
    for k, (x, y, high, wide, deep) in enumerate(slabs):
        turn, lean = rng.uniform(-0.35, 0.35) + (k % 2) * 1.3, rng.uniform(0.05, 0.16)
        verts, uvs, faces = [], [], []
        sides, rings = 9, 7
        for i in range(rings + 1):
            t = i / rings
            z = -1 + high * t if i < rings else -1 + high * 1.02
            # Upright walls that break off to a sloping top.
            round_ = 1 - 0.22 * t - 0.5 * max(0, t - 0.72) ** 1.3 * 2.6
            for j in range(sides):
                a = 2 * math.pi * j / sides
                square = 1 / max(abs(math.cos(a)), abs(math.sin(a))) ** 0.55
                n = noise.noise(Vector((math.cos(a) * 1.7, math.sin(a) * 1.7, t * 1.3 + seed + k * 7)))
                r = square * round_ * (1 + 0.42 * n)
                u, v = math.cos(a) * wide * r, math.sin(a) * deep * r
                verts.append((x + u * math.cos(turn) - v * math.sin(turn) + lean * t * 0.6, y + u * math.sin(turn) + v * math.cos(turn), z + 0.1 * n * t))
                uvs.append((0.45 + 0.5 * t + 0.3 * n, 2))  # exported as open to the sky, and bare rock
        for i in range(rings):
            for j in range(sides):
                p, q = i * sides + j, i * sides + (j + 1) % sides
                faces += [(p, q, q + sides), (p, q + sides, p + sides)]
        faces.append(tuple(range(rings * sides, (rings + 1) * sides)))
        part.add(verts, faces, "weir_rock", True, uvs)
    return part.build()


def oak():
    """An old oak 7 m tall that has grown in the wind. Its leaves can be seen one by one from the path."""
    part = Part("weir_oak")
    rng = random.Random(63)
    trunk = bezier((0, 0, -1), (0.1, 0, 0.9), (0.9, 0.1, 1.6), (0.7, 0, 3.2), 7)
    part.tube(trunk, [0.46, 0.36, 0.3, 0.27, 0.25, 0.22, 0.19, 0.15], "trunk", 8)
    for i in range(7):
        a = 2.4 * i
        reach = 2.9 - i * 0.24
        tip = Vector((0.7 + math.cos(a) * reach, math.sin(a) * reach, 3.5 + i * 0.36))
        start = Vector(trunk[3 + i % 5])
        part.tube(bezier(start, start + Vector((math.cos(a) * 0.7, math.sin(a) * 0.7, 0.1)), tip - Vector((0, 0, 0.9)), tip, 5), [0.15, 0.12, 0.1, 0.08, 0.06, 0.03], "trunk", 6)
        size = (1.45, 1.4, 0.92)
        crown(part, tip + Vector((0, 0, 0.15)), [s * 0.62 for s in size], 3, rng, "canopy", 4, 7, 0.6)
        leaves(part, tip, size, 38, "weir_leaf" if i % 3 else "weir_leaf_dark", rng, 0.34, stems=True)
    return part.build()


def shrub():
    """A low bush 2 m across, full of white flowers."""
    part = Part("weir_shrub")
    rng = random.Random(17)
    for i in range(4):
        a, r = 1.7 * i, 0.55 if i else 0
        center = (math.cos(a) * r, math.sin(a) * r, 0.45 + 0.16 * (i == 0))
        part.blob(center, (0.5, 0.48, 0.4), "canopy_dark", 0.4, 1.8, i, 5, 7)
        part.tube([(0, 0, -0.12), center], [0.04, 0.018], "trunk", 4, caps=False)
        leaves(part, center, (0.76, 0.74, 0.62), 62, "weir_leaf" if i % 2 else "weir_leaf_dark", rng, 0.19, stems=True)
        for _ in range(5):
            b = rng.uniform(0, 6.3)
            leaves(part, (center[0] + 0.55 * math.cos(b), center[1] + 0.55 * math.sin(b), center[2] + rng.uniform(0.15, 0.5)), (0.17, 0.17, 0.1), 7, "weir_flower", rng, 0.085)
    return part.build()


def socket():
    part = Part("weir_socket")
    part.box((0, 0, 0), (1.7, 0.65, 3.9), "concrete_dark")
    part.box((0, -0.34, 0), (1.4, 0.18, 3.45), "steel")
    part.box((0, -0.52, 0.45), (0.36, 0.4, 2.85), "zinc")
    for z in (-1.28, 1.28):
        for x in (-0.48, 0.48):
            part.tube([(x, -0.39, z), (x, -0.6, z)], 0.13, "brass", 6)
    return part.build()


MODELS = {
    "weir-arch": arch,
    "weir-post": post,
    "weir-oak": oak,
    "weir-shrub": shrub,
    "weir-socket": socket,
    **{f"weir-rock-{i}": lambda i=i: rock(f"weir_rock_{i}", 11 + 5 * i) for i in range(3)},
}
