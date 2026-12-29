"""The line that the trains run on: its rails in the open, and the tunnels through the hill.

Everything runs along +Y with the top of the rails at z = 0. The solid parts are repeated in `game/world/shapes.ts` and have to match."""

import math
from functools import partial
import random

from kit import PALETTE, Part, rounded_path, swell
from mathutils import Vector
from skin import Skin, rounded, row
from train import lathe, slab

PALETTE |= {
    "tunnel_brick": "#5d4238",
    "tunnel_block": "#8f8572",
    "tunnel_stone": "#77705f",
    "tunnel_lime": "#a39a86",
    "sleeper": "#4a3a2e",
    "ballast": "#5b554c",
    "daylight": "#cfe4ee",
    "sleeper_iron": "#4b372c",
    "tunnel_walk": "#6a665c",
    "tunnel_plate": "#4a4d4c",
    "tunnel_main": "#6f685a",
    "tunnel_collar": "#6b4c28",
}

# ---------------------------------------------------------------- the track
# Where the planks of the wood texture lie across it, as shares of its width. One is as wide as a sleeper at the `tile` of that surface in `surfaces.ts`.
PLANKS = [at / 1024 for at in (117, 230, 346, 461, 575, 690, 804, 918)]
PLANK_TILE = 2.3


def timber(part, center, size, rng, grain=1.0):
    """A box cut from one plank, with the grain along its longest side. `grain` is how much longer it is in the game than here."""
    long = max(range(3), key=size.__getitem__)
    plank, start = rng.choice(PLANKS) * PLANK_TILE, rng.random() * PLANK_TILE
    half = [s / 2 for s in size]
    corners = [(sx, sy, sz) for sz in (-1, 1) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for face in ((3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
        varies = [a for a in range(3) if len({corners[i][a] for i in face}) > 1]
        across, along = sorted(varies, key=lambda a: a == long)
        verts = [tuple(center[a] + corners[i][a] * (half[a] + swell("sleeper")) for a in range(3)) for i in face]
        uvs = [(plank + corners[i][across] * half[across], start + corners[i][along] * half[along] * grain) for i in face]
        part.add(verts, [(0, 1, 2, 3)], "sleeper", uvs=uvs)


RAIL = [(-0.065, -0.16), (0.065, -0.16), (0.065, -0.148), (0.012, -0.132), (0.01, -0.045), (0.035, -0.032), (0.035, -0.008), (0.022, 0.0), (-0.022, 0.0), (-0.035, -0.008), (-0.035, -0.032), (-0.01, -0.045), (-0.012, -0.132), (-0.065, -0.148)]


def track(part, long, count, chair="sleeper_iron"):
    """Two rails in iron chairs on sleepers."""
    n = len(RAIL)
    for x in (-0.75, 0.75):
        verts = [(x + a, y, z) for y in (-long / 2 - 0.02, long / 2 + 0.02) for a, z in RAIL]
        part.add(verts, [(i, (i + 1) % n, n + (i + 1) % n, n + i)[::-1] for i in range(n) if i not in (6, 7, 8)], "sleeper_iron")
        part.add(verts, [(i, i + 1, n + i + 1, n + i)[::-1] for i in (6, 7, 8)], "coach_tire")
    rng = random.Random(count)
    for i in range(count):
        y = -long / 2 + long * (i + 0.5) / count
        timber(part, (rng.uniform(-0.03, 0.03), y, -0.25), (2.5, 0.24, 0.17), rng)
        for x in (-0.75, 0.75):
            # Its foot is inside the sleeper, so only five sides count.
            x0, x1, y0, y1, z0, z1 = x - 0.16, x + 0.16, y - 0.08, y + 0.08, -0.17, -0.09
            part.add([(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x - 0.07, y - 0.05, z1), (x + 0.07, y - 0.05, z1), (x + 0.07, y + 0.05, z1), (x - 0.07, y + 0.05, z1)], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)], chair)


def open_track(part):
    """Six metres of exposed track with bolted chairs and paired fishplates."""
    track(part, 6, 8, "close_steel")
    for x in (-0.75, 0.75):
        for i in range(8):
            y = (i - 3.5) * 0.75
            for side in (-1, 1):
                # The chair slopes down towards the sleeper.
                part.box((x + side * 0.117, y, -0.126), (0.044, 0.048, 0.065), "close_steel")
        part.box((x, 0, -0.084), (0.066, 0.6, 0.073), "close_steel")
        for y in (-0.22, -0.09, 0.09, 0.22):
            part.box((x, y, -0.084), (0.1, 0.037, 0.037), "close_steel")


def rail_track():
    """Open track without the bridge under it, for a place that has a bed of its own."""
    part = Part("rail_track")
    open_track(part)
    return part.build()


def truss(part, x, s):
    """One side of a bay: two rolled beams, the bars between them and the plates where they meet. `s` is the outer side."""
    for z0, z1, wide in ((-0.76, -0.39, 0.3), (-1.88, -1.58, 0.26)):
        # A rolled beam: two flanges and the web between them.
        a, b, t = wide / 2, 0.025, 0.05
        shape = [(-a, z0), (a, z0), (a, z0 + t), (b, z0 + t), (b, z1 - t), (a, z1 - t), (a, z1), (-a, z1), (-a, z1 - t), (-b, z1 - t), (-b, z0 + t), (-a, z0 + t)]
        faces = [(i, (i + 1) % 12, 12 + (i + 1) % 12, 12 + i)[::-1] for i in range(12)]
        part.add([(x + u, y, z) for y in (-3.01, 3.01) for u, z in shape], faces, "steel")
        # On the outside of a bend the beams part. A slightly smaller end reaches on into the gap, and into the next beam on the straight.
        a, b, t, z0, z1 = a - 0.004, b - 0.004, t - 0.008, z0 + 0.004, z1 - 0.004
        shape = [(-a, z0), (a, z0), (a, z0 + t), (b, z0 + t), (b, z1 - t), (a, z1 - t), (a, z1), (-a, z1), (-a, z1 - t), (-b, z1 - t), (-b, z0 + t), (-a, z0 + t)]
        for end in (-1, 1):
            part.add([(x + u, end * y, z) for y in (2.9, 3.26)[::end] for u, z in shape], faces, "steel")
    for y0, z0, y1, z1 in ((-3, -1.6, 0, -0.74), (0, -0.74, 3, -1.6)):
        part.beam((x, y0, z0), (x, y1, z1), 0.15, "steel")
    part.box((x, 0, -1.17), (0.12, 0.12, 0.9), "steel")
    for y, z, wide, high in ((0, -0.86, 0.72, 0.4), (-2.86, -1.5, 0.5, 0.36), (2.86, -1.5, 0.5, 0.36)):
        part.box((x + s * 0.1, y, z), (0.025, wide, high), "steel")
        for dy in (-0.14, 0.14):
            for dz in (-0.1, 0.1):
                part.box((x + s * 0.12, y + dy, z + dz), (0.035, 0.052, 0.052), "close_steel")
    part.box((x, 0, -1.945), (0.2, 5.1, 0.04), "rail")


def rail_bay():
    """6 m of single track on two trusses."""
    part = Part("rail_bay")
    open_track(part)
    for x in (-1.1, 1.1):
        truss(part, x, math.copysign(1, x))
    for y in (-3, 0):
        part.box((0, y, -1.69), (2.2, 0.055, 0.36), "steel")
        part.box((0, y, -1.83), (2.3, 0.23, 0.05), "sleeper_iron")
        for side in (-1, 1):
            part.beam((side * 1.1, y, -1.64), (side * 0.42, y, -0.56), 0.09, "steel")
            part.box((side * 0.99, y, -1.9), (0.39, 0.38, 0.04), "steel")
        part.beam((-1.1, y, -0.55), (1.1, y, -0.55), 0.16, "steel")
    part.beam((-1.1, -3, -1.72), (1.1, 0, -1.72), 0.07, "steel")
    part.beam((1.1, 0, -1.72), (-1.1, 3, -1.72), 0.07, "steel")
    return part.build()


# ---------------------------------------------------------------- the turnouts, which `game/world/turnout.ts` lays out
def rail_truss():
    part = Part("rail_truss")
    truss(part, 0, 1)
    part.box((0, 0, -0.365), (0.17, 6.02, 0.06), "steel")
    return part.build()


def rail_length(blade=False):
    """A meter of rail, with a narrow tip on the first segment of a switch blade."""
    part = Part("rail_blade" if blade else "rail_length")
    n = len(RAIL)
    tip = 0.08 if blade else 1
    verts = [(a * wide, y, z) for y, wide in ((-0.51, tip), (0.51, 1)) for a, z in RAIL]
    part.add(verts, [(i, (i + 1) % n, n + (i + 1) % n, n + i)[::-1] for i in range(n) if i not in (6, 7, 8)], "sleeper_iron")
    part.add(verts, [(i, i + 1, n + i + 1, n + i)[::-1] for i in (6, 7, 8)], "coach_tire")
    return part.build()


def rail_timber():
    """A meter of the long timbers under a turnout, lengthwise along +Y."""
    part = Part("rail_timber")
    # The game stretches it to about the length of a sleeper.
    timber(part, (0, 0, 0), (0.24, 1, 0.17), random.Random(3), 2.8)
    return part.build()


def rail_cross():
    """A meter of the beams across a turnout."""
    part = Part("rail_cross")
    part.box((0, 0, 0), (0.12, 1, 0.16), "steel")
    return part.build()


def rail_frog():
    """The casting under the crossing of two rails."""
    part = Part("rail_frog")
    part.box((0, 0, -0.15), (0.5, 1, 0.04), "close_steel")
    return part.build()


def rail_motor():
    """The machine that throws the blades, in its case beside the track."""
    part = Part("rail_motor")
    slab(part, (0, 0, -0.13), (0.42, 0.9, 0.18), "steel", 0.035)
    part.box((0, 0, -0.22), (0.46, 1, 0.06), "sleeper_iron")
    return part.build()


def rail_walk():
    """A cantilevered service walk with a covered cable trough at the toe."""
    part = Part("rail_walk")
    part.box((1.76, 0, -0.23), (0.83, 6.04, 0.09), "tunnel_walk")
    # On a bend the deck parts on one side of each joint, and these show there. On the straight they lie inside the next length's deck.
    for s in (-1, 1):
        part.box((1.76, s * 3.11, -0.235), (0.81, 0.22, 0.07), "tunnel_walk")
    part.box((2.11, 0, -0.105), (0.16, 6.04, 0.17), "steel")
    part.box((2.11, 0, -0.015), (0.19, 5.98, 0.03), "steel")
    for y in (-3, -1, 1):
        part.box((1.65, y, -0.34), (1.14, 0.11, 0.14), "steel")
        part.beam((1.1, y, -1.31), (2.1, y, -0.35), 0.085, "steel")
        part.box((2.15, y, 0.29), (0.065, 0.065, 1.36), "steel")
    for z in (0.41, 0.95):
        part.box((2.15, 0, z), (0.065, 6.12, 0.065), "steel")
    return part.build()


def rail_signal():
    part = Part("rail_signal")
    part.box((2.15, 0, 1.16), (0.13, 0.13, 2.9), "steel")
    slab(part, (2.15, 0, 2.6), (0.44, 0.26, 0.91), "steel", 0.07)
    for z, mat in ((2.42, "lamp"), (2.78, "ink")):
        part.tube([(2.15, 0.12, z), (2.15, 0.16, z)], 0.13, mat, 12)
        part.box((2.15, 0.21, z + 0.14), (0.34, 0.28, 0.035), "steel")
    return part.build()


def rail_foot():
    """Dress the 2.9 m plinth where it meets the paving and the pier shaft."""
    part = Part("rail_foot")
    slab(part, (0, 0, 0.045), (3.22, 3.22, 0.16), "tunnel_stone", 0.035)
    slab(part, (0, 0, 0.51), (2.94, 2.94, 0.15), "tunnel_block", 0.035)
    part.box((0, 0, 0.62), (2.64, 2.64, 0.09), "steel")
    part.box((0, 0, 0.78), (2.25, 2.25, 0.26), "steel", 0.91)
    for i in range(4):
        part.at(rz=i * math.pi / 2)
        for x in (-1.14, -0.48, 0.48):
            part.tube([(x, 1.18, 0.66), (x, 1.18, 0.76)], 0.085, "close_steel", 6, smooth=False)
            part.tube([(x, 1.18, 0.75), (x, 1.18, 0.8)], 0.045, "close_steel", 6)
    return part.build()


# ---------------------------------------------------------------- the tunnels
WIDE, SPRING, FOOT = 3.5, 4.5, -0.34
WALL = SPRING - FOOT
AROUND = 2 * WALL + math.pi * WIDE
STONE = 1.92
RING = 3.0
"""The outline of the opening, for whatever closes around it."""
# The ballast the line lies on, from wall to wall: how far out from the middle, and how far below the rail head.
BED = [(-WIDE, -0.3), (-2.25, -0.33), (-1.6, -0.2), (-1.25, -0.17), (1.25, -0.17), (1.6, -0.2), (2.25, -0.33), (WIDE, -0.3)]


def bed(half=WIDE):
    """The section of the ballast, out to `half` from the middle."""
    def height(x):
        (a, low), (b, high) = next(pair for pair in zip(BED, BED[1:]) if pair[0][0] <= x <= pair[1][0])
        return low + (high - low) * (x - a) / (b - a)

    return [(-half, height(-half)), *[point for point in BED if -half < point[0] < half], (half, height(half))]


def ballast(part, *rows):
    """A sheet of ballast through sections along the line, each a distance and its section."""
    n = len(rows[0][1])
    verts = [(x, y, z) for y, section in rows for x, z in section]
    part.add(verts, [(k * n + i, k * n + i + 1, k * n + n + i + 1, k * n + n + i) for k in range(len(rows) - 1) for i in range(n - 1)], "ballast", False)


BORE = [(-WIDE, FOOT)] + [(-WIDE * math.cos(math.pi * i / 20), SPRING + WIDE * math.sin(math.pi * i / 20)) for i in range(21)] + [(WIDE, FOOT)]


def bore(y, b, grow=0.0):
    """A spot on the lining: along the tunnel, and from the foot of the left wall over the crown to that of the right one."""
    r = WIDE + grow
    if b <= WALL:
        return (-r, y, FOOT + b)
    if b >= AROUND - WALL:
        return (r, y, FOOT + AROUND - b)
    t = (b - WALL) / WIDE
    return (-r * math.cos(t), y, SPRING + r * math.sin(t))


def lining(part, holes=()):
    """Stone up to the hip, and brick over that."""
    skin = Skin(part, bore, 1)
    half = RING / 2
    for low, high, mat in ((0, STONE, "tunnel_stone"), (STONE, AROUND - STONE, "tunnel_brick"), (AROUND - STONE, AROUND, "tunnel_stone")):
        cut = [hole for hole in holes if low < sum(b for _, b in hole) / len(hole) < high]
        skin.sheet([(-half, low), (half, low), (half, high), (-half, high)], cut, mat, 0, (3.04, 0.36))
    laps(part)
    return skin


def laps(part):
    """In a bend the rings part on the outside, and what lies a little further out shows there."""
    skin = Skin(part, bore, 1)
    for s in (-1, 1):
        for low, high, mat in ((0, STONE, "tunnel_stone"), (STONE, AROUND - STONE, "tunnel_brick"), (AROUND - STONE, AROUND, "tunnel_stone")):
            a, b = sorted((s * (RING / 2 - 0.05), s * (RING / 2 + 0.25)))
            skin.sheet([(a, low), (b, low), (b, high), (a, high)], [], mat, -0.02, (0.3, 0.72))


def floor(part):
    """Ballast between the feet of the walls, the track, a walk for the men who look after it, and what runs along the walls."""
    track(part, RING, 5)
    half = RING / 2 + 0.02
    ballast(part, (-half * 1.12, bed()), (half * 1.12, bed()))
    slab(part, (2.85, 0, 0.1), (1.34, RING + 0.02, 0.9), "tunnel_walk", 0.035)
    slab(part, (2.25, 0, 0.53), (0.24, RING + 0.02, 0.1), "tunnel_block", 0.03)
    # On a bend the walk parts on the outside, as the rings do.
    for s in (-1, 1):
        part.box((2.85, s * (half + 0.07), 0.095), (1.3, 0.34, 0.87), "tunnel_walk")
        part.box((2.25, s * (half + 0.07), 0.52), (0.21, 0.34, 0.07), "tunnel_block")


def along_walls(part, rail=True):
    # Cables hang in hooks on the left, and sag a little between them.
    for k, (z, r) in enumerate(((2.15, 0.045), (2.35, 0.032), (2.52, 0.055), (2.74, 0.03))):
        path = [(-WIDE + 0.13, y, z - 0.035 * math.cos(y / 0.75 * math.pi) ** 2 * (0.5 + k % 2)) for y in (i * 0.25 - 1.5 for i in range(13))]
        part.tube(path, r, "coach_seal", 6, caps=False)
    for y in (-1.125, 0.375):
        part.box((-WIDE + 0.03, y, 2.44), (0.05, 0.07, 0.86), "sleeper_iron")
        for z in (2.09, 2.31, 2.45, 2.7):
            part.box((-WIDE + 0.12, y, z), (0.18, 0.05, 0.025), "sleeper_iron")
    # The main that warms the station follows the right wall on brackets.
    part.tube([(WIDE - 0.24, -1.5, 3.5), (WIDE - 0.24, 1.5, 3.5)], 0.15, "tunnel_main", 14, caps=False)
    lathe(part, (WIDE - 0.24, -0.6, 3.5), (0, 1, 0), [(-0.07, 0.15), (-0.07, 0.19), (0.07, 0.19), (0.07, 0.15)], "tunnel_collar", 14, False)
    part.box((WIDE - 0.2, 0.7, 3.31), (0.4, 0.08, 0.05), "sleeper_iron")
    part.beam((WIDE - 0.36, 0.7, 3.3), (WIDE, 0.7, 2.98), 0.05, "sleeper_iron")
    if not rail:
        return
    # A rail for the hand over the walk.
    part.tube([(WIDE - 0.09, -1.5, 1.5), (WIDE - 0.09, 1.5, 1.5)], 0.02, "brass", 6, caps=False)
    for y in (-0.75, 0.75):
        part.tube([(WIDE, y, 1.46), (WIDE - 0.09, y, 1.46), (WIDE - 0.09, y, 1.5)], 0.012, "sleeper_iron", 5)


def ring():
    part = Part("tunnel_ring")
    lining(part)
    floor(part)
    along_walls(part)
    return part.build()


def niche():
    """A place to step aside when a train comes, washed with lime so that it shows in the dark."""
    part = Part("tunnel_niche")
    base = AROUND - (0.56 - FOOT)
    hole = [(-a, base - z) for a, z in rounded(0, 1.02, 1.5, 2.04, (0.02, 0.74), 7)][::-1]
    skin = Skin(part, bore, 1)
    half, top, hip = RING / 2, AROUND - 4.4, AROUND - STONE
    skin.sheet([(-half, 0), (half, 0), (half, STONE), (-half, STONE)], [], "tunnel_stone", 0, (3.04, 0.36))
    skin.sheet([(-half, STONE), (half, STONE), (half, top), (-half, top)], [], "tunnel_brick", 0, (3.04, 0.36))
    # The stone runs on to the niche at the height it has in the rings beside it.
    over, under = [sorted((p for p in hole if keep(p[1])), key=lambda p: math.atan2(p[0], hip - p[1])) for keep in (lambda b: b < hip, lambda b: b > hip)]
    skin.sheet([(-half, top), (half, top), (half, hip), (0.75, hip), *over[::-1], (-0.75, hip), (-half, hip)], [], "tunnel_brick", 0, (0.5, 0.36))
    skin.sheet([(-half, hip), (-0.75, hip), *sorted(under), (0.75, hip), (half, hip), (half, AROUND), (-half, AROUND)], [], "tunnel_stone", 0, (0.5, 0.36))
    skin.strip(hole, 0, hole, -0.75, "tunnel_lime")
    skin.sheet(hole, [], "tunnel_lime", -0.75, (0.5, 0.5))
    # Dressed stones around it, a bench, and a telephone in its box.
    for i in range(11):
        t = math.pi * i / 10
        y, z = 0.86 * math.cos(t), 1.84 + 0.86 * math.sin(t)
        part.at(WIDE, y, z, rx=t)
        slab(part, (0, 0, 0), (0.12, 0.26, 0.25), "tunnel_block", 0.02)
    for y in (-0.86, 0.86):
        for k in range(4):
            part.at(WIDE, y, 0.72 + k * 0.29)
            slab(part, (0, 0, 0), (0.12, 0.26 + 0.1 * (k % 2), 0.28), "tunnel_block", 0.02)
    part.at()
    laps(part)
    timber(part, (WIDE + 0.5, 0, 0.98), (0.4, 1.4, 0.06), random.Random(5))
    slab(part, (WIDE + 0.68, 0.32, 1.75), (0.14, 0.26, 0.4), "coach_dark", 0.03)
    lathe(part, (WIDE + 0.6, 0.32, 1.86), (-1, 0, 0), [(0, 0.07), (0.03, 0.065), (0.03, 0)], "brass", 12)
    floor(part)
    along_walls(part, rail=False)
    return part.build()


def shaft():
    """Air and daylight come down through the crown, from a tower on the hill."""
    part = Part("tunnel_shaft")
    middle = AROUND / 2
    hole = rounded(0, middle, 2.2, 2.2, 0.5, 5)
    skin = lining(part, [hole])
    skin.band(hole, 0.0, 0.22, 0.06, "tunnel_block")
    top = 14.0
    n = len(hole)
    foot = [Vector(skin.off(a, b)) for a, b in [*hole, hole[0]]]
    verts = [*foot, *(Vector((p.x, p.y, top)) for p in foot)]
    run = [0.0]
    for p, q in zip(foot, foot[1:]):
        run.append(run[-1] + math.hypot(q.x - p.x, q.y - p.y))
    part.add(verts, [(i, i + 1, n + i + 2, n + i + 1)[::-1] for i in range(n)], "tunnel_brick", True, [(d, p.z) for d, p in zip(run, foot)] + [(d, top) for d in run])
    part.add([(p.x, p.y, top) for p in foot[:-1]], [tuple(range(n))[::-1]], "daylight")
    for k in range(-2, 3):
        part.box((k * 0.42, 0, top - 0.25), (0.05, 2.2, 0.12), "sleeper_iron")
    # Rungs up one side.
    for k in range(18):
        z = 8.3 + k * 0.32
        part.tube(rounded_path([(-0.2, 1.1, z), (-0.2, 0.97, z), (0.2, 0.97, z), (0.2, 1.1, z)], 0.03, 2), 0.014, "sleeper_iron", 5)
    # A beam across the mouth, for hoisting whatever comes down the shaft. It has the same golden foot as the hoist, at the same height.
    low, high = 7.68, 7.82
    part.tube([(-1.3, 0, low), (1.3, 0, low)], 0.12, "rail", 10)
    part.box((0, 0, (low + high) / 2), (2.6, 0.03, high - low - 0.02), "sleeper_iron")
    slab(part, (0, 0, high - 0.01), (2.6, 0.15, 0.025), "sleeper_iron", 0.005)
    for s in (-1, 1):
        slab(part, (s * 1.3, 0, (low + high) / 2 - 0.01), (0.05, 0.4, 0.36), "girder", 0.012)
    floor(part)
    along_walls(part)
    return part.build()


def patched():
    """Here the brick has moved. Bent girders and plates hold it up."""
    part = Part("tunnel_patched")
    skin = lining(part)
    low, high = 2.4, AROUND - 2.4
    skin.sheet([(-1.36, low), (1.36, low), (1.36, high), (-1.36, high)], [], "tunnel_plate", 0.07, (0.9, 0.36))
    line = lambda y: [(y, low - 2.4 + (high - low + 4.8) * i / 60) for i in range(61)]
    for y in (-1.3, 0.0, 1.3):
        for wide, up0, up1 in ((0.2, 0.19, 0.22), (0.03, 0.06, 0.2)):
            path = line(y)
            for (a, b), (c, d) in (((-wide / 2, up1), (wide / 2, up1)), ((-wide / 2, up0), (-wide / 2, up1)), ((wide / 2, up1), (wide / 2, up0))):
                skin.strip([(p + a, q) for p, q in path], b, [(p + c, q) for p, q in path], d, "girder", closed=False)
    for y in (-0.65, 0.65):
        skin.rivets([(y + s * 0.5, b) for s in (-1, 1) for _, b in row(0, low + 0.2, 0, high - 0.2, 0.3)], "girder", 0.028, 0.09)
    floor(part)
    along_walls(part)
    return part.build()


def rib():
    """An arch of dressed stone that stands out where two lengths of brick meet."""
    part = Part("tunnel_rib")
    skin = Skin(part, bore, 1)
    path = [AROUND * i / 72 for i in range(73)]
    for (a, up_a), (b, up_b) in (((-0.24, 0.0), (-0.24, 0.13)), ((-0.24, 0.13), (-0.2, 0.16)), ((-0.2, 0.16), (0.2, 0.16)), ((0.2, 0.16), (0.24, 0.13)), ((0.24, 0.13), (0.24, 0.0))):
        verts = [skin.off(a, p, up_a) for p in path] + [skin.off(b, p, up_b) for p in path]
        part.add(verts, [(i, i + 1, 74 + i, 73 + i)[::-1] for i in range(72)], "tunnel_stone", True, [(a + up_a, p) for p in path] + [(b + up_b, p) for p in path])
    return part.build()


def end(way):
    """Where the lining stops: the main turns into the right wall through a flange, and the cables go into a box on the left."""
    part = Part("tunnel_end")
    x, z = WIDE - 0.24, 3.5
    part.tube(rounded_path([(x, -0.02 * way, z), (x, 0.3 * way, z), (WIDE + 0.12, 0.3 * way, z)], 0.17, 6), 0.15, "tunnel_main", 14, caps=False)
    lathe(part, (WIDE - 0.02, 0.3 * way, z), (-1, 0, 0), [(0, 0.15), (0, 0.27), (0.035, 0.27), (0.035, 0.18), (0.07, 0.165), (0.07, 0.15)], "tunnel_collar", 16, False)
    for k in range(8):
        t = math.tau * (k + 0.5) / 8
        lathe(part, (WIDE - 0.055, 0.3 * way + 0.225 * math.cos(t), z + 0.225 * math.sin(t)), (-1, 0, 0), [(-0.01, 0.018), (0.01, 0.018), (0.016, 0)], "sleeper_iron", 6)
    slab(part, (0.09 - WIDE, 0.17 * way, 2.44), (0.2, 0.36, 0.92), "sleeper_iron", 0.03)
    slab(part, (0.2 - WIDE, 0.17 * way, 2.44), (0.03, 0.3, 0.84), "coach_dark", 0.015)
    for side in (-1, 1):
        for up in (2.1, 2.78):
            lathe(part, (0.215 - WIDE, 0.17 * way + side * 0.12, up), (1, 0, 0), [(-0.01, 0.014), (0.01, 0.014), (0.016, 0)], "brass", 6)
    part.tube([(0.1 - WIDE, 0.17 * way, 1.99), (0.1 - WIDE, 0.17 * way, 0.1)], 0.05, "sleeper_iron", 8)
    return part.build()


def lamp():
    """A lamp in a cage under a tin shade, on the right wall."""
    part = Part("tunnel_lamp")
    x, z = WIDE - 0.02, 4.62
    slab(part, (x - 0.05, 0, z), (0.1, 0.22, 0.3), "sleeper_iron", 0.02)
    part.tube(rounded_path([(x - 0.06, 0, z + 0.08), (x - 0.42, 0, z + 0.2), (x - 0.5, 0, z + 0.02)], 0.12, 4), 0.022, "sleeper_iron", 7)
    c = (x - 0.5, 0, z)
    lathe(part, c, (0, 0, 1), [(0.06, 0.04), (0.04, 0.09), (-0.04, 0.24), (-0.055, 0.24), (0.02, 0.09)], "girder", 18)
    lathe(part, c, (0, 0, -1), [(0.0, 0.05), (0.06, 0.085), (0.14, 0.085), (0.2, 0.05), (0.22, 0.0)], "lamp", 14)
    for k in range(6):
        t = math.pi * k / 3
        part.tube([(c[0] + r * math.cos(t), r * math.sin(t), z - d) for d, r in ((0.02, 0.11), (0.16, 0.115), (0.24, 0.06), (0.26, 0))], 0.006, "sleeper_iron", 4, caps=False)
    part.tube([(c[0] + 0.115 * math.cos(t), 0.115 * math.sin(t), z - 0.12) for t in (k * math.pi / 6 for k in range(13))], 0.006, "sleeper_iron", 4, caps=False)
    part.tube([(x - 0.03, 0, z + 0.15), (x - 0.03, 0, z + 0.7)], 0.018, "sleeper_iron", 5, caps=False)
    return part.build()


def hoist():
    """A runway for the gang that mends the track: 6 m of iron beam under the crown, with a chain block drawn up at one end.
    Pom holds on to its worn foot, 7.7 m over the rails."""
    part = Part("tunnel_hoist")
    crown = SPRING + WIDE
    low, high = 7.68, 7.82
    part.box((0, 0, (low + high) / 2), (0.03, 6, high - low - 0.02), "sleeper_iron")
    slab(part, (0, 0, high - 0.01), (0.15, 6, 0.025), "sleeper_iron", 0.005)
    # Its foot is the same round, golden rail as on the trusses over the streets, so it shows against the dark vault.
    part.tube([(0, -3, low), (0, 3, low)], 0.12, "rail", 10)
    for y in (-2.99, 2.99):
        slab(part, (0, y, (low + high) / 2 - 0.03), (0.34, 0.04, 0.26), "sleeper_iron", 0.01)
    # Plates bolted to the brick carry it by a strap on each side. The rib in the middle stays clear.
    for y in (-2.5, -0.9, 0.9, 2.5):
        slab(part, (0, y, crown - 0.03), (0.5, 0.22, 0.05), "girder", 0.012)
        for s in (-1, 1):
            part.box((s * 0.09, y, (high + crown) / 2 - 0.03), (0.03, 0.12, crown - high + 0.03), "brass")
            lathe(part, (s * 0.19, y, crown - 0.055), (0, 0, -1), [(0, 0.028), (0.022, 0.028), (0.03, 0)], "sleeper_iron", 6)
    # The chain block: two wheels on the foot of the beam, a drum and a hook.
    y = -2.55
    for s in (-1, 1):
        slab(part, (s * 0.17, y, low - 0.05), (0.02, 0.26, 0.3), "brass", 0.008)
        for along in (-0.08, 0.08):
            lathe(part, (s * 0.155, y + along, low + 0.07), (-s, 0, 0), [(0, 0.035), (0.05, 0.035), (0.05, 0)], "sleeper_iron", 10)
    lathe(part, (-0.155, y, low - 0.16), (1, 0, 0), [(0, 0), (0, 0.075), (0.31, 0.075), (0.31, 0)], "brass", 14)
    part.tube([(0, y, low - 0.18), (0, y, low - 0.34)], 0.014, "sleeper_iron", 6)
    part.tube([(0, y, low - 0.34), (0, y + 0.05, low - 0.38), (0, y + 0.045, low - 0.44), (0, y - 0.02, low - 0.46), (0, y - 0.05, low - 0.42)], 0.014, "steel", 6)
    return part.build()


def mouth():
    """The stone front of a tunnel. It faces +Y, and its wings hold back the hill on both sides."""
    part = Part("tunnel_mouth")
    face = Skin(part, lambda a, b: (a, 0.5, b), -1)
    whole = [(-5.6, -3), (-WIDE, -3.0), *[(x, z) for x, _, z in (bore(0, AROUND * i / 48) for i in range(49))], (WIDE, -3.0), (5.6, -3), (5.6, 9.7), (-5.6, 9.7)]
    face.sheet(whole, [], "tunnel_stone", 0, (0.6, 0.6))
    # The edge of the lining covers the end of the brick, and lies clear of it. Then the sides of the wall.
    skin = Skin(part, bore, 1)
    skin.sheet([(-0.05, 0), (0.5, 0), (0.5, AROUND), (-0.05, AROUND)], [], "tunnel_stone", 0.02, (0.55, 0.36))
    for a, way in ((-0.05, 1), (0.5, -1)):
        edge = [(a, AROUND * i / 48) for i in range(49)][::way]
        skin.strip(edge, 0.0, edge, 0.02, "tunnel_stone", closed=False)
    for s in (-1, 1):
        part.add([(s * 5.6, 0.5, -3), (s * 5.6, -3.2, -3), (s * 5.6, -3.2, 9.7), (s * 5.6, 0.5, 9.7)], [(0, 1, 2, 3)[::s]], "tunnel_stone", False, [(0, 0), (3.7, 0), (3.7, 12.7), (0, 12.7)])
    slab(part, (0, 0.1, -1.7), (2 * WIDE + 0.1, 1.0, 2.7), "tunnel_block", 0.05)
    # Wedge-shaped stones, by turns long and short, and a key that carries the sun of the line.
    count = 19
    for i in range(count):
        t = math.pi * (i + 0.5) / count
        deep = 1.15 if i == count // 2 else (0.92 if i % 2 else 0.74)
        half = math.pi / count / 2 - 0.004
        out = 0.24 if i == count // 2 else 0.12
        corners = [(r * math.cos(t + s * half), SPRING + r * math.sin(t + s * half)) for r, s in ((WIDE, -1), (WIDE + deep, -1), (WIDE + deep, 1), (WIDE, 1))]
        verts = [(x, y, z) for y in (0.46, 0.5 + out) for x, z in corners]
        part.add(verts, [(4, 5, 6, 7)[::-1], (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], "limestone")
    lathe(part, (0, 0.74, SPRING + WIDE + 0.62), (0, 1, 0), [(0, 0.26), (0.03, 0.26), (0.05, 0.2), (0.05, 0)], "brass", 20)
    # Pilasters at the sides, two bands and a coping.
    for s in (-1, 1):
        for k in range(12):
            slab(part, (s * 5.05, 0.62, -2.4 + k * 0.93), (1.1 - 0.06 * (k % 2), 0.5, 0.9), "limestone", 0.04)
        slab(part, (s * 5.05, 0.66, 10.35), (1.3, 1.1, 0.5), "limestone", 0.06)
        slab(part, (s * 5.05, 0.66, 10.68), (0.9, 0.8, 0.2), "limestone", 0.06)
    slab(part, (0, 0.6, 8.98), (9.0, 0.34, 0.26), "limestone", 0.05)
    slab(part, (0, -0.4, 9.86), (11.6, 2.2, 0.34), "limestone", 0.06)
    # The wings step down with the hill.
    for s in (-1, 1):
        for k in range(4):
            x0, y0, high = 5.6 + k * 0.55, 0.5 + k * 1.7, 8.4 - k * 2.3
            part.at(s * (x0 + 0.3), y0 + 0.85, 0, rz=-s * 0.3)
            wide, long = 0.8, 1.95
            half = (wide / 2, long / 2)
            # The path cuts down to 15.4 m below rail level. Keep the ashlar courses
            # at their built height all the way to the foot, including the uphill face.
            foot = -18
            corners = [(-half[0], -half[1]), (half[0], -half[1]), (half[0], half[1]), (-half[0], half[1])]
            for i, a in enumerate(corners):
                b = corners[(i + 1) % 4]
                span = wide if i % 2 == 0 else long
                part.add([(*a, foot), (*b, foot), (*b, high), (*a, high)], [(0, 1, 2, 3)], "tunnel_stone", False,
                         [(0, foot), (span, foot), (span, high), (0, high)])
            slab(part, (0, 0, high + 0.1), (wide + 0.16, long + 0.1, 0.24), "limestone", 0.04)
    part.at()
    # Damp runs down from the coping, and a pipe takes the rest.
    for s in (-1, 1):
        part.tube(rounded_path([(s * 4.35, 0.62, 9.7), (s * 4.35, 0.62, 0.4), (s * 4.35, 0.95, 0.1)], 0.15, 4), 0.07, "sleeper_iron", 8)
        for z in (1.6, 4.6, 7.6):
            lathe(part, (s * 4.35, 0.62, z), (0, 0, 1), [(-0.05, 0.07), (-0.05, 0.09), (0.05, 0.09), (0.05, 0.07)], "sleeper_iron", 8, False)
    # The abutment: ballast between two copings on a stone bed, as far out as the land is cut away.
    # It carries on from where the ballast of the last ring ends, and runs out flat.
    ballast(part, (0.2, bed()), (8.1, bed()), (9.1, [(x, FOOT) for x, _ in bed()]))
    for s in (-1, 1):
        part.add([(s * 3.8, 0.5, -5), (s * 3.8, 9.3, -5), (s * 3.8, 9.3, -0.4), (s * 3.8, 0.5, -0.4)], [(0, 1, 2, 3)[::s]], "tunnel_stone", False, [(0, 0), (8.8, 0), (8.8, 4.6), (0, 4.6)])
        for k in range(5):
            slab(part, (s * 3.68, 1.4 + 1.76 * k, -0.3), (0.5, 1.74, 0.28), "tunnel_block", 0.035)
    part.add([(-3.8, 9.3, -5), (3.8, 9.3, -5), (3.8, 9.3, -0.4), (-3.8, 9.3, -0.4)], [(0, 1, 2, 3)[::-1]], "tunnel_stone", False, [(0, 0), (7.6, 0), (7.6, 4.6), (0, 4.6)])
    slab(part, (0, 9.2, -0.48), (6.9, 0.4, 0.28), "tunnel_block", 0.035)
    return part.build()


def vent():
    """The tower over a shaft: brick with an iron cap that keeps the rain out."""
    part = Part("tunnel_vent")
    lathe(part, (0, 0, 0), (0, 0, 1), [(-4, 1.9), (0.5, 1.8), (0.5, 1.66), (3.4, 1.6), (3.4, 1.78), (3.75, 1.78), (3.75, 1.35), (2.4, 1.3)], "tunnel_block", 20)
    lathe(part, (0, 0, 0), (0, 0, 1), [(0.52, 1.7), (3.38, 1.64)], "brick_dark", 20)
    for k in range(8):
        t = math.pi * k / 4
        part.box((1.5 * math.cos(t), 1.5 * math.sin(t), 4.05), (0.09, 0.09, 0.7), "sleeper_iron")
    lathe(part, (0, 0, 0), (0, 0, 1), [(4.32, 0.0), (4.36, 1.9), (4.44, 1.95), (4.62, 1.5), (4.95, 0.6), (5.05, 0.22), (5.3, 0.2), (5.4, 0)], "girder", 20)
    return part.build()


MODELS = {
    "rail-bay": rail_bay,
    "rail-track": rail_track,
    "rail-walk": rail_walk,
    "rail-signal": rail_signal,
    "rail-foot": rail_foot,
    "rail-truss": rail_truss,
    "rail-length": rail_length,
    "rail-blade": partial(rail_length, True),
    "rail-timber": rail_timber,
    "rail-cross": rail_cross,
    "rail-frog": rail_frog,
    "rail-motor": rail_motor,
    "tunnel-ring": ring,
    "tunnel-niche": niche,
    "tunnel-shaft": shaft,
    "tunnel-patched": patched,
    "tunnel-rib": rib,
    "tunnel-lamp": lamp,
    "tunnel-hoist": hoist,
    "tunnel-end": partial(end, 1),
    "tunnel-end-back": partial(end, -1),
    "tunnel-mouth": mouth,
    "tunnel-vent": vent,
}
