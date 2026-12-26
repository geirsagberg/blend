"""The tide basin. The rail deck runs along X, five metres above datum."""

import math
import random

from city import leaves
from kit import PALETTE, Part

PALETTE.update(weir_foliage="#253f31", weir_lime="#b6aca0", weir_stone="#454748", weir_deep="#222a2b")


def arch():
    part = Part("weir_arch")
    # A vault between the faces of two piers. The darker lining follows the formwork.
    def rim(i, extra=0):
        a = math.pi * i / 48
        return (18 + extra) * math.cos(a), -8 + (10 + extra) * math.sin(a)

    for i in range(48):
        x, z = rim(i)
        u, v = rim(i + 1)
        part.add([(x, -3.2, z), (u, -3.2, v), (u, 3.2, v), (x, 3.2, z)], [(0, 1, 2, 3)], "concrete_dark", True)
        for side in (-1, 1):
            y = side * 3.2
            part.add([(x, y, z), (x, y, 4.4), (u, y, 4.4), (u, y, v)], [(0, 1, 2, 3)[::side]], "weir_lime")
            a, b = rim(i, 0.78)
            c, d = rim(i + 1, 0.78)
            part.add([(x, y * 1.01, z), (a, y * 1.01, b), (c, y * 1.01, d), (u, y * 1.01, v)], [(0, 1, 2, 3)], "slab")
    part.box((0, 0, 4.62), (42, 7, 0.76), "slab")
    for s in (-1, 1):
        part.box((s * 19.5, 0, -1.8), (3, 6.4, 12.4), "weir_lime")
        part.box((0, s * 0.84, 5.1), (42, 0.13, 0.2), "steel")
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
    part = Part("weir_post")
    part.box((0, 0, 0.02), (0.24, 0.22, 0.04), "steel")
    for x in (-0.085, 0.085):
        for y in (-0.075, 0.075):
            part.tube([(x, y, 0.04), (x, y, 0.066)], 0.021, "zinc", 6, smooth=False)
    part.box((0, 0, 0.428), (0.103, 0.105, 0.78), "steel", 0.82)
    for z, r in ((0.35, 0.044), (0.815, 0.074)):
        part.tube([(0, -0.074, z), (0, 0.074, z)], r, "steel", 12)
    return part.build()


def rock():
    """Fractured bedrock with a flat crown, one metre across and one metre high."""
    part = Part("weir_rock")
    rng = random.Random(432)
    corners = [(-0.5, -0.29), (-0.36, -0.5), (0.27, -0.5), (0.5, -0.38),
               (0.5, 0.35), (0.32, 0.5), (-0.37, 0.5), (-0.5, 0.21)]
    verts = []
    for z, k in ((-1, 1), (-0.37, 1), (-0.07, 0.93), (0, 0.81)):
        for x, y in corners:
            verts.append((x * k + rng.uniform(-0.06, 0.06), y * k + rng.uniform(-0.05, 0.05), z * rng.uniform(0.65, 1.25)))
    faces = []
    for i in range(24):
        j = i + 1 if i % 8 != 7 else i - 7
        faces += [(i, j, j + 8), (j + 8, i + 8, i)]
    part.add(verts, faces + [tuple(range(24, 32))], "weir_stone")
    return part.build()


def oak():
    """Compact masses of leaves in shadow, sprays of small leaves on the outside."""
    part = Part("weir_oak")
    rng = random.Random(63)
    part.tube([(0, 0, -0.6), (0.23, 0, 1.6), (0, 0, 3.7)], [0.31, 0.24, 0.14], "trunk", 6)
    for i in range(8):
        a = 2.4 * i
        reach = 1.9 - i * 0.2
        x, y, z = math.cos(a) * reach, math.sin(a) * reach, 3.4 + i * 0.32
        part.tube([(0.18, 0, 1.35 + i * 0.24), (x * 0.7, y * 0.7, z - 1), (x, y, z)], [0.14, 0.08, 0.04], "trunk", 5)
        part.blob((x, y, z), (1.72, 1.6, 1.36), "weir_foliage", bumps=0.4, freq=3, seed=i, rings=5, sides=7)
        leaves(part, (x, y, z + 0.3), (1.82, 1.73, 1.34), 28, "pine" if i % 3 else "leaf", rng, 0.5)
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


MODELS = {"weir-arch": arch, "weir-rock": rock, "weir-post": post, "weir-oak": oak, "weir-socket": socket}
