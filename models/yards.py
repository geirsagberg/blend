"""What stands on the ground between the ordinary houses, and the arch that carries a house over a lane. The solid parts are
repeated in `game/world/yards.ts` and have to match.

Everything stands at z = 0 with its back to a wall at y = 0, and faces -y."""

import math
import random

from houses import PALETTE, TAU, hoop
from kit import Part, rounded_path
from mathutils import Vector
from places.market_street import barrel

PALETTE |= {
    "soot": "#26231f",
    "canvas_moss": "#434831",
    "burlap": "#7d6a4a",
    "canvas_red": "#5a1c20",
    "glaze": "#557468",
    "stone_house": "#5a5850",
    "tar": "#2b2521",
    "polished": "#a8a49b",
    "cinders": "#6b6660",
    "sand_heap": "#6f6254",
    "straw": "#7b7036",
}


def flange(part, a, b, r, bolts=8):
    """A bolted joint around a pipe of radius `r`: two rings face to face, with a gasket between them."""
    a, b = Vector(a), Vector(b)
    way = (b - a).normalized()
    side = way.orthogonal().normalized()
    up = way.cross(side)
    part.tube([a, a + way * 0.006, b - way * 0.006, b], [r * 0.98, r * 1.24, r * 1.24, r * 0.98], "collar", 20, caps=False, smooth=False)
    middle = a.lerp(b, 0.5)
    part.tube([middle - way * 0.008, middle + way * 0.008], r * 1.255, "soot", 20, smooth=False)
    for i in range(bolts):
        at = (side * math.cos(TAU * i / bolts) + up * math.sin(TAU * i / bolts)) * r * 1.12
        part.tube([a + at - way * 0.018, b + at + way * 0.018], 0.018, "iron", 6)


def clamp(part, x, y, z, r, wide=0.07):
    """An iron band around a pipe along X, drawn tight by a bolt on top."""
    part.tube([(x - wide / 2, y, z), (x + wide / 2, y, z)], r + 0.012, "iron", 20, smooth=False)
    for s in (-1, 1):
        part.box((x, y + s * 0.022, z + r + 0.035), (wide, 0.014, 0.07), "iron")
    part.tube([(x, y - 0.06, z + r + 0.045), (x, y + 0.06, z + r + 0.045)], 0.011, "iron", 6)


def crate(part, x, y, z, size, turn=0.0):
    """A crate of slats with a frame around it."""
    w, d, h = size
    part.at(x, y, z, rz=turn)
    part.box((0, 0, h / 2), (w - 0.06, d - 0.06, h - 0.04), "wood")
    for s in (-1, 1):
        for t in (-1, 1):
            part.box((s * (w / 2 - 0.04), t * (d / 2 - 0.04), h / 2), (0.09, 0.09, h), "wood")
        for k in (0.07, 0.93):
            part.box((0, s * (d / 2 - 0.02), h * k), (w, 0.05, 0.1), "wood")
            part.box((s * (w / 2 - 0.02), 0, h * k), (0.05, d, 0.1), "wood")
        part.beam((-w / 2 + 0.08, s * (d / 2 - 0.02), 0.1), (w / 2 - 0.08, s * (d / 2 - 0.02), h - 0.1), 0.07, "wood")
    part.at()


def crates():
    part = Part("yard_crates")
    crate(part, -0.65, -0.65, 0, (1.2, 0.9, 0.85))
    crate(part, 0.7, -0.6, 0, (1.1, 0.9, 0.85), 0.06)
    crate(part, -0.5, -0.62, 0.85, (1.0, 0.8, 0.7), -0.1)
    crate(part, 1.75, -0.7, 0, (0.8, 0.8, 0.6), 0.3)
    return part.build()


def barrels():
    part = Part("yard_barrels")
    for x, y in ((-0.8, -0.45), (-0.08, -0.42), (0.62, -0.5), (-0.4, -1.1)):
        barrel(part, x, y, r=0.34, h=0.95)
    return part.build()


def coal():
    """A bin of planks against the wall, heaped with coal, and a shovel."""
    part = Part("yard_coal")
    rng = random.Random(3)
    for s in (-1, 1):
        for k in range(4):
            part.box((s * 1.5, -0.95, 0.16 + k * 0.28), (0.08, 1.9, 0.26), "wood")
        part.box((s * 1.5, -1.86, 0.6), (0.14, 0.14, 1.3), "wood")
    for k in range(2):
        part.box((0, -1.88, 0.16 + k * 0.28), (2.95, 0.08, 0.26), "wood")
    part.blob((0, -0.75, 0.25), (1.42, 1.15, 0.95), "soot", bumps=0.25, freq=2.5, seed=4, rings=8, sides=14, smooth=False)
    for _ in range(16):
        x, r = rng.uniform(-1.6, 1.6), rng.uniform(0.05, 0.12)
        part.blob((x, rng.uniform(-2.5, -1.95), r * 0.6), (r, r, r), "soot", rings=3, sides=5, smooth=False)
    part.beam((0.9, -1.0, 0.95), (1.15, -1.75, 1.6), 0.045, "wood")
    part.box((0.87, -0.9, 0.88), (0.28, 0.34, 0.03), "iron")
    return part.build()


def wheel(part, x, y, r):
    """A cart wheel in the plane x."""
    rim = [(x, y + r * math.cos(TAU * i / 16), r + r * math.sin(TAU * i / 16)) for i in range(17)]
    part.tube(rim, 0.05, "wood", 5, caps=False, smooth=False)
    part.tube([(x - 0.12, y, r), (x + 0.12, y, r)], 0.1, "iron", 8)
    for i in range(8):
        a = TAU * i / 8
        part.beam((x, y, r), (x, y + r * math.cos(a), r + r * math.sin(a)), 0.045, "wood")


def sack(part, x, y, z, turn, lean, seed, mat="burlap"):
    """A full sack that lies on its side, tied at the neck. Its corners stick out and its middle has settled."""
    rng = random.Random(seed)
    w, d, h = 0.27 * rng.uniform(0.92, 1.1), 0.42 * rng.uniform(0.92, 1.08), 0.19 * rng.uniform(0.9, 1.15)
    part.at(x, y, z, rz=turn, rx=lean)
    rows, sides, verts, uvs = 14, 18, [], []
    for i in range(rows + 1):
        t = i / rows
        # A blunt bottom, a full belly, then the neck and the frill above the string.
        if t < 0.14:
            full = 0.45 + 0.55 * math.sqrt(t / 0.14)
        elif t < 0.58:
            full = 1
        elif t < 0.86:
            full = 0.24 + 0.76 * (0.5 + 0.5 * math.cos(math.pi * (t - 0.58) / 0.28))
        else:
            full = 0.24 + 1.8 * (t - 0.86)
        wide, high = full, min(1, full * 1.05)
        for j in range(sides):
            a = TAU * j / sides
            c, s = math.cos(a), math.sin(a)
            pucker = 1 + 0.07 * math.sin(a * 6 + seed) * max(0, (t - 0.55) / 0.35)
            lump = 1 + 0.05 * math.sin(3 * a + 5 * t + seed) + 0.04 * math.sin(9 * t + 2 * a)
            px = w * wide * abs(c) ** 0.75 * (1 if c > 0 else -1) * pucker * lump
            pz = h * high * abs(s) ** 0.8 * (1 if s > 0 else -0.75) * pucker * lump
            verts.append((px, -d + 2 * d * t, pz + h * 0.75 - 0.25 * max(0, t - 0.7)))
            uvs.append((a * w, 2 * d * t))
    part.add(verts, [(i * sides + j, i * sides + (j + 1) % sides, (i + 1) * sides + (j + 1) % sides, (i + 1) * sides + j) for i in range(rows) for j in range(sides)] + [tuple(range(sides))[::-1]], mat, True)
    part.tube([(0, d * 0.70, h * 0.58), (0, d * 0.75, h * 0.56)], w * 0.25, "rope", 8)
    part.at()


def cart():
    """A handcart that rests on its shafts, with sacks and a crate under a sheet of canvas."""
    part = Part("yard_cart")
    for s in (-1, 1):
        wheel(part, s * 0.72, -1.0, 0.52)
        part.beam((s * 0.42, 0.1, 0.78), (s * 0.36, -3.2, 0.1), 0.09, "wood")
        part.box((s * 0.6, -0.95, 0.98), (0.05, 2.0, 0.3), "wood")
    part.beam((-0.4, -3.1, 0.12), (0.4, -3.1, 0.12), 0.06, "wood")
    part.box((0, -1.0, 0.52), (1.4, 0.09, 0.09), "iron")
    for k in range(5):
        part.box((-0.48 + k * 0.24, -0.95, 0.8), (0.22, 2.0, 0.05), "wood")
    for x, y, z, turn, lean, seed in ((-0.29, -0.5, 0.83, 0.08, 0, 1), (0.27, -0.55, 0.83, -0.12, 0, 2), (-0.02, -0.52, 1.06, 0.2, 0.05, 3), (-0.24, -1.42, 0.83, 3.0, 0, 4), (0.28, -1.38, 0.83, 3.3, 0, 5)):
        sack(part, x, y, z, turn, lean, seed)
    return part.build()


def spares():
    """Lengths of main, stacked on timber until someone needs them."""
    part = Part("yard_spares")
    for x in (-1.1, 1.1):
        part.box((x, -0.85, 0.06), (0.16, 1.7, 0.12), "wood")
        part.box((x, -1.68, 0.2), (0.12, 0.12, 0.24), "wood")
    for y, z in ((-0.35, 0.37), (-0.87, 0.37), (-1.39, 0.37), (-0.61, 0.82), (-1.13, 0.82)):
        part.main([(-1.75, y, z), (1.75, y, z)], 0.25, "glazed", [(1.68, y, z)])
        part.tube([(-1.7, y, z), (1.7, y, z)], 0.2, "soot", 10)
        flange(part, (1.62, y, z), (1.74, y, z), 0.25)
    return part.build()


def run(mend=None):
    """A steam main along a wall, 4 m of it on an iron saddle. `mend` says how it has been repaired."""
    part = Part("yard_run")
    y, z = -0.55, 0.75
    joint = (0, y, z)
    if mend == "length":
        # A cracked length was cut out, and one of another make put in between two clamps.
        part.main([(-2, y, z), (0.5, y, z)], 0.3, "glazed", [joint, (0.5, y, z)])
        part.main([(0.5, y, z), (1.6, y, z)], 0.295, "glaze", [(0.5, y, z), (1.6, y, z)])
        part.main([(1.6, y, z), (2, y, z)], 0.3, "glazed", [(1.6, y, z)])
        for x in (0.5, 1.6):
            clamp(part, x, y, z, 0.3)
    elif mend == "sleeve":
        # Two half shells of iron plate, riveted along their edges over a crack.
        part.main([(-2, y, z), (2, y, z)], 0.3, "glazed", [(-1.35, y, z), (-0.75, y, z), joint])
        part.tube([(-1.35, y, z), (-0.75, y, z)], 0.318, "iron", 20, smooth=False)
        for s in (-1, 1):
            part.box((-1.05, y + s * 0.33, z), (0.6, 0.07, 0.05), "iron")
            for k in range(6):
                part.tube([(-1.3 + k * 0.1, y + s * 0.345, z - 0.045), (-1.3 + k * 0.1, y + s * 0.345, z + 0.045)], 0.014, "iron", 6)
    elif mend == "straps":
        # Tarred canvas wound around a leak and held by three straps.
        part.main([(-2, y, z), (2, y, z)], 0.3, "glazed", [joint, (1.0, y, z)])
        part.tube([(0.62, y, z), (0.68, y, z), (0.9, y, z), (1.1, y, z), (1.32, y, z), (1.38, y, z)], [0.3, 0.325, 0.33, 0.322, 0.33, 0.3], "tar", 20, caps=False)
        for x in (0.74, 1.0, 1.26):
            clamp(part, x, y, z, 0.328, 0.03)
    else:
        part.main([(-2, y, z), (2, y, z)], 0.3, "glazed", [joint])
    flange(part, (-0.07, -0.55, 0.75), (0.07, -0.55, 0.75), 0.3)
    part.tube([(-2, -0.16, 1.3), (2, -0.16, 1.3)], 0.07, "iron", 6, caps=False)
    part.box((0, -0.5, 0.24), (0.16, 0.5, 0.48), "iron")
    part.box((0, -0.5, 0.05), (0.4, 0.8, 0.1), "house_coping")
    return part.build()


def run_end(s):
    """Where the main dives into the ground, with a valve on it. The main ends at x = 0 and goes down at x = 0.9 to the side `s`."""
    part = Part("yard_run_end")
    part.box((s * 0.9, -0.55, 0.03), (0.91, 0.91, 0.08), "iron")
    for x in (-0.36, 0.36):
        for y in (-0.36, 0.36):
            part.tube([(s * 0.9 + x, y - 0.55, 0.07), (s * 0.9 + x, y - 0.55, 0.12)], 0.04, "collar", 6)
    part.main(rounded_path([(0, -0.55, 0.75), (s * 0.9, -0.55, 0.75), (s * 0.9, -0.55, -0.1)], 0.4, 4), 0.3, "glazed", [(s * 0.35, -0.55, 0.9), (s * 0.9, -0.55, 0.14)])
    part.tube([(s * 0.9, -0.55, 0), (s * 0.9, -0.55, 0.14)], 0.4, "collar", 12, smooth=False)
    part.tube([(s * 0.35, -0.55, 0.9), (s * 0.35, -0.55, 1.35)], 0.06, "iron", 8)
    ring = [(s * 0.35 + 0.24 * math.cos(TAU * i / 14), -0.55 + 0.24 * math.sin(TAU * i / 14), 1.35) for i in range(15)]
    # Hands have worn the paint off the rim.
    part.tube(ring, 0.03, "polished", 6, caps=False)
    for a in (0, math.pi / 2):
        x, y = 0.24 * math.cos(a), 0.24 * math.sin(a)
        part.beam((s * 0.35 - x, -0.55 - y, 1.35), (s * 0.35 + x, -0.55 + y, 1.35), 0.04, "canvas_red")
    return part.build()


SPAN, SPRING, CROWN, TOP, DEEP = 3.5, 2.6, 5.3, 8.4, 16.0


def arch():
    """A house stands over a lane on this: a brick vault 7 m wide and 5.3 m high, 16 m from end to end. Its middle is at y = 0 and
    its feet reach 2 m below the lane."""
    part = Part("yard_arch")
    half, steps = 4.2, 12
    curve = [(-SPAN * math.cos(math.pi * i / steps), SPRING + (CROWN - SPRING) * math.sin(math.pi * i / steps)) for i in range(steps + 1)]
    line = [(-SPAN, -2.0), *curve, (SPAN, -2.0)]
    for y, s in ((-DEEP / 2, 1), (DEEP / 2, -1)):
        for sx in (-1, 1):
            quad = [(sx * half, y, -2), (sx * SPAN, y, -2), (sx * SPAN, y, SPRING), (sx * half, y, SPRING)]
            part.add(quad, [(0, 1, 2, 3) if sx * s < 0 else (3, 2, 1, 0)], "brick")
        for (ax, az), (bx, bz) in zip(curve, curve[1:]):
            # The bricks over the arch, in strips up to the top.
            left, right = (-half if ax == curve[0][0] else ax), (half if bx == curve[-1][0] else bx)
            quad = [(ax, y, az), (bx, y, bz), (right, y, TOP), (left, y, TOP)]
            part.add(quad, [(0, 1, 2, 3) if s > 0 else (3, 2, 1, 0)], "brick")
        for sx in (-1, 1):
            tri = [(sx * SPAN, y, SPRING), (sx * half, y, SPRING), (sx * half, y, TOP)]
            part.add(tri, [(0, 1, 2) if sx * s > 0 else (2, 1, 0)], "brick")
        # Dressed stones around it, the one in the middle larger.
        for i in range(13):
            a = math.pi * (i + 0.5) / 13
            x, z = -(SPAN + 0.22) * math.cos(a), SPRING + (CROWN - SPRING + 0.22) * math.sin(a)
            tilt = math.atan2((CROWN - SPRING) * math.cos(a), SPAN * math.sin(a))
            part.at(x, y - s * 0.05, z, ry=-tilt)
            part.box((0, 0, 0), (0.78, 0.22, 0.75 if i == 6 else 0.5), "house_coping")
            part.at()
        for sx in (-1, 1):
            for k in range(9):
                part.box((sx * (SPAN + 0.24), y - s * 0.05, -1.75 + k * 0.51), (0.62 if k % 2 else 0.44, 0.22, 0.49), "house_coping")
    for (ax, az), (bx, bz) in zip(line, line[1:]):
        part.add([(ax, -DEEP / 2, az), (bx, -DEEP / 2, bz), (bx, DEEP / 2, bz), (ax, DEEP / 2, az)], [(0, 3, 2, 1)], "brick")
    # Ribs and a lamp under the vault.
    for y in (-4, 4):
        part.tube([(x * 0.985, y, z - 0.05) for x, z in curve], 0.13, "iron", 4, caps=False, smooth=False)
    part.beam((0, 0, CROWN), (0, 0, CROWN - 0.9), 0.04, "iron")
    part.tube([(0, 0, CROWN - 0.85), (0, 0, CROWN - 1.05)], [0.07, 0.34], "iron", 12, smooth=False)
    part.tube([(0, 0, CROWN - 1.02), (0, 0, CROWN - 1.16)], [0.15, 0.1], "lamp", 10)
    return part.build()


def pump():
    """A cast pump with a long lever and a stone trough draining through an iron grid."""
    part = Part("yard_pump")
    for x in (-0.68, 0.68):
        part.box((x, -0.53, 0.14), (0.32, 0.92, 0.28), "stone_dark")
    part.box((0, -0.53, 0.29), (1.94, 1, 0.18), "stone_dark")
    for y in (-0.09, -0.97):
        part.box((0, y, 0.49), (1.94, 0.12, 0.3), "stone_dark")
    for x in (-0.91, 0.91):
        part.box((x, -0.53, 0.49), (0.12, 0.76, 0.3), "stone_dark")
    for i in range(9):
        part.box((-0.76 + i * 0.038, -0.53, 0.39), (0.02, 0.32, 0.03), "iron")
    x, y = 0.71, -0.53
    for z, r, h, mat in [(0.36, 0.17, 0.34, "iron"), (0.67, 0.115, 0.95, "iron"), (0.7, 0.14, 0.06, "collar"),
                         (1.18, 0.14, 0.07, "collar"), (1.57, 0.15, 0.08, "iron"), (1.65, 0.08, 0.06, "collar")]:
        hoop(part, x, y, z, r, mat, h)
    part.tube(rounded_path([(x, y, 1.21), (0.18, y, 1.21), (0.18, y, 1.01)], 0.12, 4), 0.06, "iron", 10)
    hoop(part, 0.18, y, 1, 0.073, "collar", 0.05)
    part.tube([(x, y - 0.17, 1.5), (x, y + 0.17, 1.5)], 0.055, "collar", 10)
    part.tube(rounded_path([(x, y, 1.5), (1.06, y, 1.62), (1.56, y, 1.11)], 0.14, 4), 0.037, "iron", 8)
    part.tube([(1.46, y, 1.21), (1.68, y, 0.99)], 0.048, "wood", 8)
    return part.build()


def ash():
    """Ash and clinker swept into a heap, with the broom left on it."""
    part = Part("yard_ash")
    rng = random.Random(9)
    part.blob((0, 0, -0.02), (0.62, 0.5, 0.3), "cinders", bumps=0.35, freq=3.2, seed=6, rings=9, sides=18)
    part.blob((0.5, -0.22, -0.03), (0.36, 0.28, 0.15), "cinders", bumps=0.4, freq=4, seed=2, rings=7, sides=14)
    for _ in range(26):
        a, d, r = rng.uniform(0, TAU), rng.uniform(0.45, 0.95), rng.uniform(0.014, 0.045)
        part.blob((d * math.cos(a), d * 0.8 * math.sin(a), r * 0.4), (r, r * 0.8, r * 0.7), rng.choice(["soot", "cinders"]), rings=3, sides=5, smooth=False)
    part.beam((-0.15, 0.1, 0.32), (-1.35, 0.55, 0.05), 0.032, "wood")
    part.box((-0.13, 0.09, 0.31), (0.1, 0.42, 0.08), "straw", 0.8)
    return part.build()


def setts():
    """A repair in the paving, half done: a bed of sand, the first new rows, and the rest of the stones in a stack."""
    part = Part("yard_setts")
    rng = random.Random(12)
    part.blob((0, 0, -0.015), (1.02, 0.72, 0.05), "sand_heap", bumps=0.25, freq=2.2, seed=3, rings=6, sides=20)
    stone = lambda x, y, z, turn=0.0: (part.at(x, y, z, rz=turn, rx=rng.uniform(-0.04, 0.04), ry=rng.uniform(-0.04, 0.04)), part.box((0, 0, 0), (0.27, 0.16, 0.13), "stone_house", 0.9))
    for row in range(3):
        for k in range(5 - row):
            stone(-0.72 + k * 0.285 + (row % 2) * 0.14, -0.42 + row * 0.175, 0.012)
    for layer in range(3):
        for k in range(4 - layer):
            for n in range(2):
                stone(1.32 + n * 0.29, -0.35 + k * 0.175 + layer * 0.08, 0.065 + layer * 0.132, rng.uniform(-0.05, 0.05))
    for x, y, a in ((0.55, 0.5, 0.7), (0.95, 0.62, 2.0), (-0.95, 0.55, 1.2)):
        stone(x, y, 0.06, a)
    part.at()
    part.beam((-0.2, 0.32, 0.07), (0.32, 0.18, 0.07), 0.035, "wood")
    part.box((0.36, 0.17, 0.08), (0.12, 0.2, 0.1), "iron")
    return part.build()


def planks():
    """Boards laid over a hole in the paving, held down by two stones, with a trestle at the end."""
    part = Part("yard_planks")
    rng = random.Random(4)
    for k in range(6):
        part.at(-0.62 + k * 0.25, rng.uniform(-0.06, 0.06), 0.075 + rng.uniform(0, 0.012), rz=rng.uniform(-0.03, 0.03))
        part.box((0, 0, 0), (0.225, 2.0 + rng.uniform(-0.15, 0.15), 0.04), "wood")
    part.at()
    for y in (-0.75, 0.75):
        part.box((0, y, 0.03), (1.6, 0.1, 0.06), "wood")
    for x, y in ((-0.5, 0.72), (0.55, -0.7)):
        part.at(x, y, 0.16, rz=rng.uniform(0, 3))
        part.box((0, 0, 0), (0.28, 0.17, 0.13), "stone_house", 0.9)
    part.at()
    for x in (-0.6, 0.6):
        for s in (-1, 1):
            part.beam((x, 1.3 + s * 0.22, 0), (x, 1.3, 0.72), 0.05, "wood")
    part.box((0, 1.3, 0.74), (1.5, 0.05, 0.16), "wood")
    return part.build()


def hose():
    """A canvas hose coiled on the ground, with its brass end lying out."""
    part = Part("yard_hose")
    path = []
    for i in range(121):
        t = i / 120
        a = TAU * 4.2 * t
        r = 0.42 - 0.05 * (4.2 * t % 1.7) + 0.015 * math.sin(a * 3)
        path.append((r * math.cos(a), r * math.sin(a), 0.035 + 0.05 * min(3, int(4.2 * t)) * 0.9))
    path += [(0.55, 0.25, 0.1), (0.85, -0.05, 0.035), (1.3, -0.2, 0.035)]
    part.tube(path, 0.032, "burlap", 7)
    part.tube([(1.28, -0.195, 0.035), (1.5, -0.25, 0.03)], [0.04, 0.02], "collar", 10)
    return part.build()


MODELS = {
    "yard-pump": pump,
    "yard-crates": crates,
    "yard-barrels": barrels,
    "yard-coal": coal,
    "yard-cart": cart,
    "yard-spares": spares,
    "yard-run": run,
    "yard-run-length": lambda: run("length"),
    "yard-run-sleeve": lambda: run("sleeve"),
    "yard-run-straps": lambda: run("straps"),
    "yard-ash": ash,
    "yard-setts": setts,
    "yard-planks": planks,
    "yard-hose": hose,
    "yard-run-end": lambda: run_end(1),
    "yard-run-start": lambda: run_end(-1),
    "yard-arch": arch,
}
