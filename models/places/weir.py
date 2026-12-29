"""The tide basin. The rail deck runs along X, five metres above datum."""

import math
import random
from functools import partial

from city import leaves
from hills import crown
from kit import PALETTE, Part, bezier
from mathutils import Vector, noise
from railway import ballast, bed, open_track, track

PALETTE.update(weir_lime="#b6aca0", weir_rail="#2b2c2e", weir_flower="#cfcdbd", weir_rock="#85888c", weir_soffit="#a89070", weir_leaf="#8f9438", weir_leaf_dark="#5c6f2f")


# The top of the rails, which is the height of the line in `game/world/level.ts`, and the length of deck past the outer arches to the mouths of the tunnels.
HEAD, END = 5.05, 3.25


def edges(part, x0, x1, posts, sides=(-1, 1), railed=None):
    """What runs along the sides of the deck: a walk, the kerb that holds the ballast, and the railing, which runs as far as `railed`."""
    x, long = (x0 + x1) / 2, x1 - x0
    for s in sides:
        part.box((x, s * 3.255, 4.73), (long, 0.49, 0.06), "slab")
        part.box((x, s * 2.85, 4.79), (long, 0.32, 0.2), "concrete_dark")
        for z in (5.2, 5.78):
            part.tube([(x0, s * 3.36, z), (x1 if railed is None else railed, s * 3.36, z)], 0.046, "steel", 6)
        for at in posts:
            part.box((at, s * 3.36, 5.24), (0.07, 0.07, 1.1), "steel")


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
    part.box((0, 0, 4.32), (42, 7, 0.76), "slab")
    # Ballast from one kerb to the other, as in the tunnels. It lies a hair over that of the mouths, which reaches out onto the outer arches.
    part.at(0, 0, HEAD + 0.002, rz=math.pi / 2)
    ballast(part, (-21, bed(2.69)), (21, bed(2.69)))
    for x in range(-18, 19, 6):
        part.at(x, 0, HEAD, rz=math.pi / 2)
        open_track(part)
    part.at()
    edges(part, -21, 21, range(-20, 21, 2))
    for s in (-1, 1):
        part.box((s * 19.5, 0, -1.8), (3, 6.4, 12.4), "weir_lime")
        part.box((0, s * 3.46, 4.08), (42, 0.14, 0.18), "concrete_dark")
        part.tube([(x, s * 3, z - 0.09) for x, z in (rim(i) for i in range(5, 44))], 0.1, "rail", 8)
    # A narrow shadow line under the coping and the line where the form changes.
    for y in (-3.21, 3.21):
        for x in (-16, -12, -8, -4, 0, 4, 8, 12, 16):
            z = -8 + 10.78 * math.sqrt(1 - (x / 18.78) ** 2)
            part.box((x, y, (z + 4.3) / 2), (0.03, 0.04, 4.3 - z), "concrete_dark")
    return part.build()


def end(s):
    """The deck from an outer arch to the mouth of a tunnel. It runs along +X from the arch, over the ballast of the mouth.
    On side `s` three steps lead up to the walk through the tunnel, 0.84 m above the bridge's, and the railing climbs with them."""
    part = Part("weir_end")
    part.at(END / 2, 0, HEAD, rz=math.pi / 2)
    track(part, END, 4, "close_steel")
    part.at()
    edges(part, 0, END, (1, 3), (-s,))
    # The railing turns upward one tread before the first step.
    bend = END - 1.2
    edges(part, 0, END, (1, bend), (s,), bend)
    for k, up in enumerate((-0.08, 0.13, 0.34)):
        part.box((END - 0.75 + 0.3 * k, s * 2.84, HEAD + (up - 0.36) / 2), (0.3, 1.3, up + 0.36), "slab")
    for z in (5.2, 5.78):
        part.tube([(bend, s * 3.36, z), (END, s * 3.36, z + 0.84)], 0.046, "steel", 6)
    # The last post stands on the top tread.
    part.box((END - 0.1, s * 3.36, 5.91), (0.07, 0.07, 1.26), "steel")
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
        part.at(x, y, 0, rz=rng.uniform(-0.35, 0.35) + (k % 2) * 1.3, rx=rng.uniform(-0.12, 0.12), ry=rng.uniform(0.03, 0.12))
        # Exported as open to the sky, and bare rock.
        part.stone((0, 0, -1 + high / 2), (wide, deep, high / 2), "weir_rock", seed * 10 + k, 9, uv=lambda t: (0.45 + 0.5 * t, 2))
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
    "weir-end": partial(end, -1),
    "weir-end-back": partial(end, 1),
    "weir-post": post,
    "weir-oak": oak,
    "weir-shrub": shrub,
    "weir-socket": socket,
    **{f"weir-rock-{i}": lambda i=i: rock(f"weir_rock_{i}", 11 + 5 * i) for i in range(3)},
}
