"""The red trains: a car, a nose with a cab, and the same nose with tail lamps for the other end.

A car runs along +Y with the top of the rails at z = 0, and Pim runs on its roof at z = 3.7. Its glass is a model of its own, since it is
drawn over the finished picture. Sun on the cells of the roof drives it, and steam from the mains warms it."""

import math
import random

import bpy
from kit import PALETTE, Part, person, rounded_path
from mathutils import Vector
from skin import Plain, Skin, circle, grown, rounded, row

PALETTE |= {
    "coach": "#7d1517",
    "coach_dark": "#2b0d0f",
    "coach_line": "#cbb383",
    "coach_roof": "#54585a",
    "coach_trim": "#9da1a0",
    "coach_seal": "#141516",
    "coach_under": "#24262a",
    "coach_tire": "#8b8b88",
    "coach_wall": "#b08a5a",
    "coach_panel": "#5a3a22",
    "coach_seat": "#5b1d1a",
    "coach_rider": "#1b1518",
    "coach_cab": "#23201d",
    "coach_wind": "#0c1012",
    "coach_mirror": "#d8d6cf",
    "cells": "#141b2b",
    "headlamp": "#ffe9c0",
    "tail_lamp": "#ff2a1a",
    "coach_glass": "#ffffff",
    "coach_walk": "#4a443c",
    "coach_metal": "#83888a",
    "coach_floor": "#3a2a20",
    "coach_mask": "#101214",
    "sign": "#ffc46a",
}
Plain.same = {
    **dict.fromkeys(("coach_seal", "coach_mask", "coach_wind", "coach_dark", "coach_cab"), "coach_under"),
    **dict.fromkeys(("coach_trim", "coach_tire", "coach_mirror"), "coach_metal"),
    **dict.fromkeys(("coach_seat", "coach_rider", "coach_floor", "coach_walk"), "coach_panel"),
    "brass": "coach_line",
}
HALF, FLOOR, END = 1.5, 1.02, 8.86
# Half of the outline of a car, from under the floor up to the middle of the roof.
OUTLINE = [
    (1.36, 0.74), (1.425, 0.82), (1.47, 0.94), (1.495, 1.08), (1.5, 1.2), (1.5, 1.7), (1.5, 2.2), (1.5, 2.82), (1.494, 2.94), (1.472, 3.06), (1.43, 3.18),
    (1.365, 3.3), (1.275, 3.41), (1.155, 3.5), (1.0, 3.57), (0.8, 3.62), (0.55, 3.65), (0.28, 3.663), (0.0, 3.667),
]
LENGTHS = [0.0]
for p, q in zip(OUTLINE, OUTLINE[1:]):
    LENGTHS.append(LENGTHS[-1] + math.dist(p, q))
OVER = LENGTHS[-1]
GUTTER = 2.99
WINDOW = (1.72, 2.7)


def along_outline(b):
    """Out and up at a distance along the outline."""
    i = max(k for k in range(len(LENGTHS) - 1) if LENGTHS[k] <= b or k == 0)
    t = (b - LENGTHS[i]) / (LENGTHS[i + 1] - LENGTHS[i])
    return tuple(p + (q - p) * t for p, q in zip(OUTLINE[i], OUTLINE[i + 1]))


def up_to(z):
    """How far along the outline it reaches a height. Goes on below the edge."""
    for i in range(len(OUTLINE) - 1):
        if OUTLINE[i + 1][1] >= z or i == len(OUTLINE) - 2:
            return LENGTHS[i] + (z - OUTLINE[i][1]) / (OUTLINE[i + 1][1] - OUTLINE[i][1]) * (LENGTHS[i + 1] - LENGTHS[i])


def lift(loop):
    """An outline drawn with heights, on the sheet of the skin."""
    return [(a, up_to(z)) for a, z in loop]


# ---------------------------------------------------------------- the nose
FRONT = 5.55
REACH = 3.2


def reach(z):
    """How far the nose sticks out at a height. It leans back from the windshield up."""
    return REACH * (1 - 0.68 * max(0, min(1, (z - 1.5) / 2.17)) ** 2.5 - 0.02 * max(0, 1.2 - z))


def _corner(turn):
    return max(0, math.cos(turn)) ** (2 / 2.7), max(0, math.sin(turn)) ** (2 / 2.7)


_steps = [_corner(math.pi / 2 * i / 400) for i in range(401)]
_arc = [0.0]
for p, q in zip(_steps, _steps[1:]):
    _arc.append(_arc[-1] + math.hypot((q[0] - p[0]) * HALF, (q[1] - p[1]) * REACH))
CHEEK = _arc[-1]


def nose_at(a, b):
    """`a` runs around the nose from the middle of the front, to the right of someone who faces it from inside."""
    x, z = along_outline(max(0, min(OVER, b)))
    far = max(0, min(CHEEK, CHEEK - abs(a)))
    low, high = 0, 400
    while high - low > 1:
        mid = (low + high) // 2
        low, high = (mid, high) if _arc[mid] <= far else (low, mid)
    t = (far - _arc[low]) / (_arc[high] - _arc[low])
    cx, cy = (p + (q - p) * t for p, q in zip(_steps[low], _steps[high]))
    beyond = min(0, CHEEK - abs(a))
    return math.copysign(x * cx, a), FRONT + reach(z) * cy + beyond, z


# ---------------------------------------------------------------- parts of every car
def lathe(part, center, axis, rings, mat, sides=20, smooth=True):
    """Turns a profile of (distance along the axis, radius) around an axis."""
    if isinstance(part, Plain):
        if max(r for _, r in rings) < 0.12:
            return
        sides = 10
    axis = Vector(axis).normalized()
    side = axis.orthogonal().normalized()
    up = axis.cross(side)
    verts = [Vector(center) + axis * d + (side * math.cos(2 * math.pi * j / sides) + up * math.sin(2 * math.pi * j / sides)) * r for d, r in rings for j in range(sides)]
    faces = [(i * sides + j, i * sides + (j + 1) % sides, (i + 1) * sides + (j + 1) % sides, (i + 1) * sides + j) for i in range(len(rings) - 1) for j in range(sides)]
    part.add(verts, faces, mat, smooth)


def extruded(part, profile, x0, x1, mat, smooth=True):
    """A closed outline of (y, z), stretched from x0 to x1."""
    n = len(profile)
    verts = [(x, y, z) for x in (x0, x1) for y, z in profile]
    part.add(verts, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], mat, smooth)
    part.add(verts, [tuple(range(n))[::-1], tuple(range(n, 2 * n))], mat)


def slab(part, center, size, mat, edge=0.02):
    """A box with its edges taken off, so that they catch the light."""
    if isinstance(part, Plain):
        if max(size) > 0.3:
            part.box(center, size, mat)
        return
    x, y, z = (s / 2 for s in size)
    e = min(edge, x * 0.9, y * 0.9, z * 0.9)
    ring = lambda k, h: [(sx * (x - (e if n else 0) - k), sy * (y - (0 if n else e) - k), h) for sx, sy, n in ((1, -1, 0), (1, 1, 0), (1, 1, 1), (-1, 1, 1), (-1, 1, 0), (-1, -1, 0), (-1, -1, 1), (1, -1, 1))]
    verts = [tuple(c + v for c, v in zip(center, p)) for p in (*ring(e, -z), *ring(0, e - z), *ring(0, z - e), *ring(e, z))]
    faces = [(i * 8 + j, i * 8 + (j + 1) % 8, (i + 1) * 8 + (j + 1) % 8, (i + 1) * 8 + j) for i in range(3) for j in range(8)]
    part.add(verts, [*faces, tuple(range(8))[::-1], tuple(range(24, 32))], mat)


def bogie(part, y):
    """Two axles in a cast frame, sprung on coils."""
    mat = "coach_under"
    for dy in (-1.0, 1.0):
        lathe(part, (0, y + dy, 0.42), (1, 0, 0), [(-0.9, 0.0), (-0.9, 0.075), (0.9, 0.075), (0.9, 0.0)], mat, 10)
        for s in (-1, 1):
            wheel = [(0.0, 0.10), (0.03, 0.13), (0.03, 0.17), (0.0, 0.28), (0.02, 0.345), (0.055, 0.36)]
            lathe(part, (s * 0.72, y + dy, 0.42), (s, 0, 0), wheel, mat, 28)
            lathe(part, (s * 0.72, y + dy, 0.42), (s, 0, 0), [(0.055, 0.36), (0.06, 0.408), (0.05, 0.42), (-0.05, 0.425), (-0.065, 0.45), (-0.085, 0.45), (-0.09, 0.36), (-0.07, 0.12)], "coach_tire", 28)
            # The box around the end of the axle, with its round lid.
            slab(part, (s * 1.02, y + dy, 0.42), (0.2, 0.3, 0.28), mat, 0.04)
            lathe(part, (s * 1.12, y + dy, 0.42), (s, 0, 0), [(0, 0.115), (0.035, 0.11), (0.045, 0.085), (0.045, 0.0)], mat, 12)
            for k in range(4):
                a = math.pi / 4 + k * math.pi / 2
                part.box((s * 1.165, y + dy + 0.08 * math.cos(a), 0.42 + 0.08 * math.sin(a)), (0.02, 0.028, 0.028), "coach_tire")
            for side in (-0.25, 0.25):
                coil = [(s * 1.02 + 0.062 * math.cos(t), y + dy + side + 0.062 * math.sin(t), 0.36 + 0.27 * t / (2 * math.pi * 4)) for t in (i * math.pi / 5 for i in range(41))]
                part.tube(coil, 0.013, "coach_tire", 4, caps=False)
                slab(part, (s * 1.02, y + dy + side, 0.345), (0.17, 0.17, 0.035), mat, 0.008)
    for s in (-1, 1):
        top = [(-1.5, 0.66), (-1.44, 0.74), (-0.55, 0.74), (-0.38, 0.66), (0.38, 0.66), (0.55, 0.74), (1.44, 0.74), (1.5, 0.66), (1.44, 0.6), (0.62, 0.6), (0.42, 0.4), (0.3, 0.34), (-0.3, 0.34), (-0.42, 0.4), (-0.62, 0.6), (-1.44, 0.6)]
        extruded(part, [(y + a, z) for a, z in top[::-1]], s * 1.02 - 0.06, s * 1.02 + 0.06, mat, False)
        # Lightening holes, a damper, and the rubber cushion that carries the car.
        for a in (-0.16, 0.16):
            lathe(part, (s * 1.08, y + a, 0.48), (s, 0, 0), [(0, 0.075), (0.012, 0.07), (0.012, 0.045), (-0.02, 0.04), (-0.02, 0)], "coach_seal", 12)
        part.tube([(s * 1.14, y - 0.72, 0.68), (s * 1.14, y - 0.38, 0.5)], 0.034, "coach_trim", 8)
        part.tube([(s * 1.14, y - 0.38, 0.5), (s * 1.14, y - 0.18, 0.39)], 0.018, "coach_tire", 6)
        lathe(part, (s * 0.95, y, 0.68), (0, 0, 1), [(0, 0.2), (0.05, 0.24), (0.1, 0.2), (0.15, 0.24), (0.2, 0.2)], "coach_seal", 14)
        # A pipe that blows sand under the first wheel.
        part.tube(rounded_path([(s * 0.8, y + 1.5, 0.78), (s * 0.8, y + 1.52, 0.3), (s * 0.77, y + 1.38, 0.06)], 0.1, 4), 0.018, mat, 6)
    slab(part, (0, y, 0.6), (2.0, 0.5, 0.2), mat, 0.03)


def louvres(part, x, y0, y1, z0, z1, mat="coach_under"):
    if isinstance(part, Plain):
        return
    s = math.copysign(1, x)
    count = round((z1 - z0) / 0.045)
    for i in range(count):
        z = z0 + (z1 - z0) * (i + 0.5) / count
        verts = [(x, y0, z + 0.018), (x, y1, z + 0.018), (x + s * 0.03, y1, z - 0.014), (x + s * 0.03, y0, z - 0.014)]
        part.add(verts, [(0, 1, 2, 3)], mat)


def underframe(part, y0, y1, bogies):
    """What hangs under the floor: beams, tanks for the brakes, batteries for the sun, and the pipe for the steam."""
    mat = "coach_under"
    part.box((0, (y0 + y1) / 2, 0.9), (2.7, y1 - y0, 0.14), mat)
    for y in bogies:
        bogie(part, y)
    a, b = (y + s * 2.0 for y, s in zip(bogies, (1, -1)))
    rng = random.Random(3)
    for s in (-1, 1):
        y = a + 0.1
        for kind, long in (("battery", 1.5), ("tank", 1.45), ("cooler", 1.2), ("battery", 1.5), ("valves", 0.9)):
            if y + long > b:
                break
            m = y + long / 2
            if kind == "tank":
                lathe(part, (s * 1.0, y, 0.55), (0, 1, 0), [(0.0, 0), (0.02, 0.1), (0.07, 0.17), (0.14, 0.2), (long - 0.14, 0.2), (long - 0.07, 0.17), (long - 0.02, 0.1), (long, 0)], "coach_roof", 16)
                for k in (0.35, long - 0.35):
                    lathe(part, (s * 1.0, y + k, 0.55), (0, 1, 0), [(-0.025, 0.2), (-0.025, 0.212), (0.025, 0.212), (0.025, 0.2)], mat, 16)
                    part.box((s * 1.0, y + k, 0.79), (0.04, 0.05, 0.12), mat)
            else:
                slab(part, (s * 1.02, m, 0.56), (0.56, long - 0.08, 0.5), mat, 0.03)
                face = s * 1.302
                if kind == "battery":
                    for k in (-0.25, 0.25):
                        slab(part, (face, m + k * long, 0.56), (0.03, long * 0.42, 0.4), mat, 0.012)
                        part.box((face + s * 0.022, m + k * long, 0.72), (0.02, 0.09, 0.035), "coach_tire")
                        for h in (-0.16, 0.16):
                            part.box((face + s * 0.018, m + k * long + h, 0.375), (0.02, 0.07, 0.03), "coach_tire")
                elif kind == "cooler":
                    louvres(part, face, m - long * 0.4, m + long * 0.4, 0.36, 0.76)
                else:
                    for k in (-0.2, 0.05):
                        lathe(part, (face, m + k, 0.6), (s, 0, 0), [(0, 0.03), (0.05, 0.03), (0.05, 0.075), (0.065, 0.075), (0.065, 0)], "brass", 12)
                    part.tube([(face, m + 0.28, 0.4), (face, m + 0.28, 0.74)], 0.02, "brass", 6)
            y += long + rng.uniform(0.02, 0.08)
        part.tube([(s * 0.62, y0 + 0.2, 0.7), (s * 0.62, y1 - 0.2, 0.7)], 0.05, "brass" if s > 0 else mat, 8, caps=False)


def gangway(part, y, out):
    """Folded rubber between two cars, high enough to walk through, with a coupler and hoses under it."""
    s = 1 if out > 0 else -1
    loops = [[(x, z) for x, z in rounded(0, 2.05, 1.95 + wide, 2.5 + wide, 0.22)] for wide in (0.05, -0.05)]
    n = len(loops[0])
    folds = 9
    for i in range(folds):
        d0, d1 = (0.27 * k / folds for k in (i, i + 1))
        one, two = loops[i % 2], loops[(i + 1) % 2]
        verts = [(x, y + s * d0, z) for x, z in one] + [(x, y + s * d1, z) for x, z in two]
        part.add(verts, [(k, (k + 1) % n, n + (k + 1) % n, n + k)[:: -s] for k in range(n)], "coach_seal")
    # Without another car behind it, a door closes the way through.
    part.add([(x, y + s * 0.02, z) for x, z in loops[1]], [tuple(range(n))[::-s]], "coach_panel")
    coupler(part, y, s, 0.24)
    for x in (-1.3, 1.3):
        for z0, z1 in ((1.25, 2.6),):
            part.tube(rounded_path([(x, y, z0), (x, y + s * 0.07, z0), (x, y + s * 0.07, z1), (x, y, z1)], 0.03, 3), 0.014, "brass", 6)


def coupler(part, y, s, long):
    part.box((0, y + s * long * 0.4, 0.62), (0.16, long * 0.8, 0.2), "coach_under")
    slab(part, (0.03, y + s * long, 0.62), (0.3, 0.16, 0.3), "coach_under", 0.05)
    for x, mat in ((-0.42, "coach_seal"), (0.42, "coach_seal"), (0.55, "brass")):
        part.tube(rounded_path([(x, y - s * 0.05, 0.78), (x, y + s * long * 0.7, 0.74), (x, y + s * long * 0.9, 0.46), (x * 0.8, y + s * long * 1.0, 0.5)], 0.08, 5), 0.026, mat, 7)


def cells(part, roof, y0, y1):
    """Glass over the cells that drive the train, let into both shoulders of the roof between its ribs, and a walk of slats in the middle."""
    count = max(1, round((y1 - y0) / 1.22))
    each = (y1 - y0) / count
    for i in range(count + 1):
        y = y0 + i * each
        for s in (-1, 1):
            roof[s].line(y, up_to(3.03), y, OVER - 0.36, 0.05, 0.016, "coach_roof", 14)
    low, high = up_to(3.36), OVER - 0.42
    for i in range(count):
        y = y0 + (i + 0.5) * each
        for s in (-1, 1):
            loop = rounded(y, (low + high) / 2, each - 0.17, high - low, 0.035, 2)
            roof[s].band(loop, 0.0, 0.022, 0.014, "coach_trim").sheet(loop, [], "cells", 0.008, (0.4, 0.14))
            # Bolts, and the lead from one glass to the next.
            roof[s].rivets([(y + da, b) for da in (-each / 2 + 0.055, each / 2 - 0.055) for b in (low + 0.06, (low + high) / 2, high - 0.06)], "coach_trim", 0.012, 0.008)
    for x in (-0.24, 0.0, 0.24):
        slab(part, (x, (y0 + y1) / 2, 3.687), (0.2, y1 - y0 - 0.1, 0.026), "coach_walk", 0.008)
    for i in range(count * 2 + 1):
        part.box((0, y0 + 0.06 + (y1 - y0 - 0.12) * i / (count * 2), 3.668), (0.76, 0.05, 0.016), "coach_roof")


def window(wall, glass, lining, y, wide, vent=True):
    low, high = WINDOW
    loop = lift(rounded(y, (low + high) / 2, wide, high - low, 0.15))
    wall.strip(loop, 0, loop, -0.07, "coach_seal")
    wall.band(loop, 0.035, 0.085, 0.012, "coach_trim").bead(grown(loop, 0.012), 0.024, "coach_seal", 0.004)
    lining.band(loop, 0.0, 0.05, 0.015, "coach_panel")
    glass.sheet(grown(loop, 0.004), [], "coach_glass", -0.028, (wide, 1))
    if vent:
        # The upper part tips open.
        z = up_to(high - 0.27)
        wall.part.tube([wall.off(y - wide / 2 + 0.01, z, -0.022), wall.off(y + wide / 2 - 0.01, z, -0.022)], 0.014, "coach_trim", 6)
        wall.part.tube([wall.off(y - 0.07, z + 0.05, -0.012), wall.off(y + 0.07, z + 0.05, -0.012)], 0.009, "brass", 5)
    return loop


DOOR = (1.5, 2.9)


def door(part, wall, glass, lining, y):
    """Two sliding leaves of bare metal, set back in their opening."""
    wide, high = DOOR
    loop = lift(rounded(y, (FLOOR + high) / 2, wide, high - FLOOR, (0.03, 0.13)))
    wall.strip(loop, 0, loop, -0.09, "coach_seal", smooth=False)
    wall.band(loop, 0.0, 0.05, 0.014, "coach_trim")
    for leaf in (-1, 1):
        middle = y + leaf * wide / 4
        edge = lift(rounded(middle, (FLOOR + high) / 2, wide / 2 - 0.004, high - FLOOR - 0.004, (0.01, 0.02) if leaf else 0, 2))
        pane = lift(rounded(middle - leaf * 0.012, 2.14, 0.44, 1.12, 0.09, 4))
        for up, back in ((-0.05, False), (-0.085, True)):
            wall.sheet(edge, [pane], "coach_metal", up, (0.4, 0.5), back)
        wall.strip(pane, -0.05, pane, -0.085, "coach_seal")
        wall.bead(pane, 0.016, "coach_seal", -0.046)
        glass.sheet(pane, [], "coach_glass", -0.066, (1, 1))
        # Pressed panels below the window, a kick plate and a grip.
        for z0, z1 in ((1.1, 1.24), (1.3, 1.52)):
            wall.band(lift(rounded(middle, (z0 + z1) / 2, 0.5, z1 - z0, 0.03, 2)), -0.012, 0.0, -0.044, "coach_metal")
        grip = [(y + leaf * 0.075, up_to(z)) for z in (1.75, 1.78, 2.12, 2.15)]
        wall.part.tube([wall.off(a, b, up) for (a, b), up in zip(grip, (-0.05, -0.02, -0.02, -0.05))], 0.011, "brass", 6)
        wall.part.tube([wall.off(y + leaf * 0.012, up_to(z), -0.046) for z in (FLOOR + 0.02, 2.0, high - 0.03)], 0.016, "coach_seal", 6)
    # The step, a button, a rail on each side, and a small lamp over the door.
    s = 1 if wall.at(y, 1)[0] > 0 else -1
    slab(part, (s * 1.49, y, FLOOR - 0.03), (0.2, wide + 0.06, 0.05), "coach_metal", 0.012)
    for k in range(5):
        part.box((s * (1.43 + 0.032 * k), y, FLOOR - 0.002), (0.012, wide, 0.006), "coach_seal")
    for side in (-1, 1):
        a = y + side * (wide / 2 + 0.12)
        path = [wall.off(a, up_to(z), up) for z, up in ((1.32, 0), (1.32, 0.055), (2.42, 0.055), (2.42, 0))]
        part.tube(rounded_path(path, 0.03, 3), 0.014, "brass", 7)
    spot = wall.off(y + wide / 2 + 0.2, up_to(1.62), 0)
    lathe(part, spot, (s, 0, 0), [(0, 0.045), (0.012, 0.045), (0.012, 0.03)], "brass", 12)
    lathe(part, spot, (s, 0, 0), [(0.012, 0.03), (0.02, 0.028), (0.02, 0)], "carriage", 12)
    lathe(part, wall.off(y, up_to(3.0), 0), (s, 0, 0.35), [(-0.02, 0.05), (0.03, 0.05), (0.03, 0.036)], "brass", 12)
    lathe(part, wall.off(y, up_to(3.0), 0), (s, 0, 0.35), [(0.03, 0.036), (0.042, 0.025), (0.046, 0)], "carriage", 12)
    return loop


def bench(part, x0, x1, y, way):
    """A seat for two with buttoned leather. The back is at `y`, and it looks along `way`."""
    seat = [(0.08, 0.36), (0.5, 0.36), (0.535, 0.4), (0.535, 0.45), (0.5, 0.485), (0.3, 0.475), (0.1, 0.45)]
    back = [(0.0, 0.38), (0.1, 0.4), (0.115, 0.7), (0.07, 1.06), (0.03, 1.13), (-0.02, 1.13), (-0.045, 1.08), (-0.03, 0.6)]
    for shape, mat in ((seat, "coach_seat"), (back, "coach_seat")):
        extruded(part, [(y + way * a, FLOOR + b) for a, b in (shape if way > 0 else shape[::-1])], x0 + 0.02, x1 - 0.02, mat)
    for x in (x0 + 0.02, x1 - 0.02):
        slab(part, (x, y + way * 0.24, FLOOR + 0.2), (0.04, 0.34, 0.36), "coach_panel", 0.01)
    part.tube(rounded_path([(x0 + 0.03, y, FLOOR + 1.1), (x0 + 0.03, y, FLOOR + 1.19), (x1 - 0.03, y, FLOOR + 1.19), (x1 - 0.03, y, FLOOR + 1.1)], 0.04, 3), 0.014, "brass", 6)


def interior(part, walls, linings, y0, y1, openings, doors, seats):
    """The warm room behind the windows."""
    part.box((0, (y0 + y1) / 2, FLOOR - 0.02), (2.8, y1 - y0, 0.04), "coach_floor")
    top = up_to(2.97)
    for s, lining in linings.items():
        edge = [(y0 + 0.05, up_to(FLOOR)), (y1 - 0.05, up_to(FLOOR)), (y1 - 0.05, top), (y0 + 0.05, top)]
        holes = openings[s]
        lining.sheet(edge, holes, "coach_wall", 0, (0.9, 0.6))
        spans = sorted([y - DOOR[0] / 2 for y in doors] + [y + DOOR[0] / 2 for y in doors] + [y0 + 0.05, y1 - 0.05])
        for a, b in zip(spans[::2], spans[1::2]):
            # Wood up to the windows, and a warm rail for the feet.
            lining.sheet([(a, up_to(FLOOR)), (b, up_to(FLOOR)), (b, up_to(1.6)), (a, up_to(1.6))], [], "coach_panel", 0.012, (1, 1))
            lining.line(a, up_to(1.61), b, up_to(1.61), 0.05, 0.03, "coach_panel")
            part.tube([(s * 1.36, a + 0.05, FLOOR + 0.1), (s * 1.36, b - 0.05, FLOOR + 0.1)], 0.035, "brass", 7)
            # A rack for bags over the windows.
            for x, z in ((1.12, 2.74), (1.24, 2.735), (1.36, 2.73)):
                part.tube([(s * x, a + 0.05, z), (s * x, b - 0.05, z)], 0.011, "brass", 5)
            for k in range(max(2, round((b - a) / 0.9)) + 1):
                y = a + 0.06 + (b - a - 0.12) * k / max(2, round((b - a) / 0.9))
                part.tube([(s * 1.41, y, 2.84), (s * 1.41, y, 2.73), (s * 1.11, y, 2.745)], 0.011, "brass", 5)
    # The ceiling, with a strip of light along each side and a row of vents.
    inner = [(x * 0.93, z - 0.13) for x, z in OUTLINE if z > 2.9]
    line = [(-x, z) for x, z in inner] + [(x, z) for x, z in inner[-2::-1]]
    verts = [(x, y, z) for x, z in line for y in (y0 + 0.05, y1 - 0.05)]
    part.add(verts, [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)[::-1] for i in range(len(line) - 1)], "coach_wall", True)
    for x in (-0.62, 0.62):
        slab(part, (x, (y0 + y1) / 2, 3.455), (0.2, y1 - y0 - 0.3, 0.05), "coach_panel", 0.012)
        part.box((x, (y0 + y1) / 2, 3.427), (0.13, y1 - y0 - 0.36, 0.012), "carriage")
    rng = random.Random(5)
    for y, way in seats:
        for s in (-1, 1):
            bench(part, *sorted((s * 0.42, s * 1.4)), y, way)
    for x in (-0.42, 0.42):
        part.tube([(x, y0 + 0.4, 2.98), (x, y1 - 0.4, 2.98)], 0.015, "brass", 6)
        for k in range(round((y1 - y0) / 1.3)):
            y = y0 + 0.8 + k * 1.3
            swing = rng.uniform(-0.03, 0.03)
            part.tube([(x, y, 2.97), (x + swing, y, 2.78)], 0.009, "coach_seat", 4)
            part.tube([(x + swing + 0.065 * math.sin(t), y, 2.72 - 0.065 * math.cos(t + math.pi)) for t in (i * math.pi / 4 for i in range(9))], 0.01, "coach_trim", 4, caps=False)
    for y in doors:
        for x in (-0.45, 0.45):
            part.tube([(x, y, FLOOR), (x, y, 3.42)], 0.019, "brass", 8)


def riders(part, seats, doors, seed):
    """Dark against the light, as in `concepts/studies/crosswind.webp`."""
    rng = random.Random(seed)
    first = len(part.mats)
    for y, way in seats:
        for x in (-1.14, -0.68, 0.68, 1.14):
            if rng.random() < 0.3:
                person(part, x, y + way * 0.2, FLOOR - 0.03, rz=0 if way > 0 else math.pi, sitting=True, seed=rng.randrange(99))
    for y in doors:
        if rng.random() < 0.7:
            person(part, rng.choice((-0.62, 0.62)), y + rng.uniform(-0.3, 0.3), FLOOR, rz=rng.uniform(0, 6), seed=rng.randrange(99))
    part.mats[first:] = ["coach_rider"] * (len(part.mats) - first)


def side_details(wall, y0, y1, openings, doors, windows):
    """Lines of cream, rails, seams and rivets on the outside of a wall."""
    spans = sorted([y - DOOR[0] / 2 - 0.055 for y in doors] + [y + DOOR[0] / 2 + 0.055 for y in doors] + [y0, y1])
    for a, b in zip(spans[::2], spans[1::2]):
        wall.line(a, up_to(1.52), b, up_to(1.52), 0.045, 0.004, "coach_line")
        wall.line(a, up_to(1.44), b, up_to(1.44), 0.014, 0.004, "coach_line")
        wall.line(a, up_to(2.8), b, up_to(2.8), 0.014, 0.004, "coach_line")
        wall.part.tube([wall.off(a, up_to(1.2), 0.004), wall.off(b, up_to(1.2), 0.004)], 0.028, "coach_dark", 8)
        wall.rivets([*row(a + 0.06, up_to(1.6), b - 0.06, up_to(1.6), 0.15), *row(a + 0.06, up_to(1.12), b - 0.06, up_to(1.12), 0.15), *row(a + 0.06, up_to(2.9), b - 0.06, up_to(2.9), 0.15)], "coach")
    # Between the windows two plates meet under a strip.
    for a, b in zip(windows, windows[1:]):
        if any(a[0] < y < b[0] for y in doors):
            continue
        y = (a[0] + a[1] / 2 + b[0] - b[1] / 2) / 2
        wall.line(y, up_to(0.8), y, up_to(2.93), 0.07, 0.006, "coach", 6)
        for k in (-0.022, 0.022):
            wall.rivets(row(y + k, up_to(0.9), y + k, up_to(2.86), 0.13), "coach", 0.01, 0.012)


def body(name, y0, y1, windows, doors, seats, ends, bogies, seed, far):
    """Everything between two ends."""
    part, clear = (Plain if far else Part)(name), Part(f"{name}_glass")
    outline = [(y0, 0), (y1, 0), (y1, up_to(GUTTER)), (y0, up_to(GUTTER))]
    walls, linings, roof, openings = {}, {}, {}, {}
    for s in (-1, 1):
        at = lambda a, b, s=s: (s * along_outline(b)[0], a, along_outline(b)[1])
        walls[s] = Skin(part, at, s)
        linings[s] = Skin(part, lambda a, b, s=s: (s * (along_outline(b)[0] - 0.09), a, along_outline(b)[1]), -s)
        glass = Skin(clear, at, s)
        openings[s] = [window(walls[s], glass, linings[s], y, wide) for y, wide in windows] + [door(part, walls[s], glass, linings[s], y) for y in doors]
        walls[s].sheet(outline, openings[s], "coach", 0, (0.9, 0.12))
        side_details(walls[s], y0, y1, openings[s], doors, windows)
        roof[s] = walls[s]
        walls[s].sheet([(y0, up_to(GUTTER)), (y1, up_to(GUTTER)), (y1, OVER), (y0, OVER)], [], "coach_roof", 0, (4, 0.1))
        part.tube([walls[s].off(y0, up_to(GUTTER), 0.012), walls[s].off(y1, up_to(GUTTER), 0.012)], 0.022, "coach_trim", 7)
    cells(part, roof, y0 + 0.12, y1 - 0.12)
    interior(part, walls, linings, y0, y1, openings, doors, seats)
    riders(part, seats, doors, seed)
    underframe(part, y0, y1 if ends[1] else FRONT + 1.9, bogies)
    for y, there, s in ((y0, True, -1), (y1, ends[1], 1)):
        rim = [(x, z) for x, z in OUTLINE] + [(-x, z) for x, z in OUTLINE[-2::-1]]
        if there:
            part.add([(x, y, z) for x, z in rim], [tuple(range(len(rim)))[::-s]], "coach_dark")
            gangway(part, y, s)
    for y, way in ((y0 + 0.06, 1), (y1 - 0.06, -1)):
        part.add([(x, y, z) for x, z in ((-1.4, FLOOR), (1.4, FLOOR), (1.4, 3.0), (1.1, 3.36), (-1.1, 3.36), (-1.4, 3.0))], [(0, 1, 2, 3, 4, 5)[::-way]], "coach_wall")
        slab(part, (0, y + way * 0.02, 2.02), (0.84, 0.05, 1.98), "coach_panel", 0.012)
        slab(part, (0, y + way * 0.045, 2.4), (0.5, 0.02, 0.8), "coach_wind", 0.008)
        part.tube([(0.33, y + way * 0.07, 1.95), (0.33, y + way * 0.07, 2.2)], 0.012, "brass", 6)
    return part, clear, walls


def text_on(skin, words, a, b, high, up, mat):
    """Letters cut from sheet metal, centered on a spot."""
    if skin.plain:
        return
    curve = bpy.data.curves.new("words", "FONT")
    curve.body, curve.size, curve.align_x, curve.align_y, curve.space_character = words, high * 1.38, "CENTER", "CENTER", 1.12
    curve.resolution_u = 3
    thing = bpy.data.objects.new("words", curve)
    bpy.context.scene.collection.objects.link(thing)
    mesh = thing.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    skin.part.add([skin.off(a - v.co.x, b + v.co.y, up) for v in mesh.vertices], [tuple(p.vertices)[::-1] for p in mesh.polygons], mat)
    bpy.data.objects.remove(thing)


def cab(part, clear, tail):
    """The front: two windshields behind a dark mask, a sun of brass over waves of steam, lamps, bumper, coupler and plow."""
    skin, glass = Skin(part, nose_at, -1), Skin(clear, nose_at, -1)
    lining = Skin(part, lambda a, b: Skin(part, nose_at, -1).off(a, b, -0.07), 1)
    panes = {s: lift([(s * a, z) for a, z in rounded(0.76, 2.36, 1.32, 0.84, (0.12, 0.2), 6)][::s]) for s in (-1, 1)}
    sides = {s: lift([(s * a, z) for a, z in rounded(2.2, 2.32, 0.72, 0.76, (0.1, 0.16))][::s]) for s in (-1, 1)}
    doors = {s: lift([(s * a, z) for a, z in rounded(3.12, 2.32, 0.5, 0.86, 0.1)][::s]) for s in (-1, 1)}
    holes = [*panes.values(), *sides.values(), *doors.values()]
    low, high = up_to(0.76), up_to(GUTTER)
    mask = lift(rounded(0, 2.37, 3.24, 1.08, (0.2, 0.34), 8))
    skin.sheet([(-CHEEK, low), (CHEEK, low), (CHEEK, high), (-CHEEK, high)], [mask, *sides.values(), *doors.values()], "coach", 0, (0.11, 0.1))
    skin.sheet([(-CHEEK, high), (CHEEK, high), (CHEEK, OVER), (-CHEEK, OVER)], [], "coach_roof", 0, (0.11, 0.09))
    lining.sheet([(-CHEEK, up_to(FLOOR)), (CHEEK, up_to(FLOOR)), (CHEEK, up_to(3.3)), (-CHEEK, up_to(3.3))], holes, "coach_cab", 0, (0.2, 0.2))
    skin.bead([(-CHEEK, high), *[(-CHEEK + 2 * CHEEK * i / 60, high) for i in range(1, 60)], (CHEEK, high)], 0.02, "coach_trim", 0.01, 7, closed=False)
    # The mask around the windshields.
    skin.sheet(mask, list(panes.values()), "coach_mask", 0, (0.1, 0.12)).bead(mask, 0.014, "coach_trim", 0.004, 6)
    for loop in holes:
        skin.strip(loop, 0, loop, -0.07, "coach_seal").bead(grown(loop, 0.01), 0.027, "coach_seal", 0.012)
        glass.sheet(grown(loop, 0.004), [], "coach_glass", -0.02, (0.15, 0.4))
    for s in (-1, 1):
        # A wiper lies across each pane.
        foot = (s * 0.7, up_to(1.88))
        lathe(part, skin.off(*foot, 0.0), skin.off(*foot, 0.1) - skin.off(*foot), [(0, 0.035), (0.04, 0.03), (0.05, 0)], "coach_trim", 10)
        arm = [(s * (0.7 + 0.5 * t), up_to(1.88 + 0.46 * t)) for t in (0, 0.33, 0.66, 1)]
        part.tube([skin.off(a, b, 0.05) for a, b in arm], 0.01, "coach_seal", 5)
        blade = [(s * (1.2 + 0.26 * t), up_to(2.34 + 0.32 * -t)) for t in (-1, -0.33, 0.33, 1)]
        part.tube([skin.off(a, b, 0.018) for a, b in blade], 0.012, "coach_seal", 5)
        # The way in for the driver.
        way_in = lift(rounded(s * 3.12, (0.98 + 2.88) / 2, 0.68, 1.9, 0.08, 4))
        skin.bead(way_in, 0.009, "coach_seal", 0.0, 5)
        for a in (-0.42, 0.42):
            path = [skin.off(s * 3.12 + a, up_to(z), up) for z, up in ((1.25, 0), (1.25, 0.06), (2.6, 0.06), (2.6, 0))]
            part.tube(rounded_path(path, 0.03, 3), 0.014, "brass", 7)
        lever = [skin.off(s * 3.12 + 0.24, up_to(1.62), up) for up in (0, 0.05)] + [skin.off(s * 3.12 + 0.12, up_to(1.62), 0.05)]
        part.tube(lever, 0.012, "brass", 6)
        for z in (0.55, 0.32):
            foot = skin.off(s * 3.12, 0, 0)
            slab(part, (s * 1.36, foot.y, z), (0.2, 0.46, 0.03), "coach_metal", 0.008)
            for a in (-0.22, 0.22):
                part.box((s * 1.36, foot.y + a, (z + 0.8) / 2), (0.03, 0.03, 0.8 - z), "coach_under")
        # Lines sweep down from the sides and meet under the sun.
        for wide, drop in ((0.045, 0.0), (0.014, 0.08)):
            path = [(s * (CHEEK * (1 - t)), up_to(1.52 - drop - 0.26 * max(0, min(1, (t - 0.42) / 0.5)) ** 2 * (3 - 2 * max(0, min(1, (t - 0.42) / 0.5))))) for t in (i / 36 for i in range(34))]
            for one, two in zip(path, path[1:]):
                skin.line(*one, *two, wide, 0.004, "coach_line")
        skin.rivets([(s * a, b) for a, b in [*row(1.75, up_to(1.62), 2.66, up_to(1.62), 0.13), *row(1.95, up_to(1.1), CHEEK - 0.1, up_to(1.1), 0.15), *row(3.62, up_to(0.9), 3.62, up_to(2.9), 0.13)]], "coach")
        # A lamp in a deep brass ring, and a small one beside it.
        for a, z, r, mat in ((1.12, 1.36, 0.15, "tail_lamp" if tail else "headlamp"), (1.5, 1.36, 0.075, "tail_lamp")):
            spot = Vector(nose_at(s * a, up_to(z))) + Vector((0, 0.09, 0))
            out = (Vector((0, 1, 0)) * 0.75 + (skin.off(s * a, up_to(z), 0.1) - spot).normalized() * 0.25).normalized()
            lathe(part, spot, out, [(-0.34, r * 1.0), (-0.1, r * 1.2), (0.02, r * 1.25), (0.05, r * 1.22), (0.062, r * 1.12), (0.05, r)], "brass", 24)
            lathe(part, spot, out, [(0.05, r), (-0.02, r * 0.8), (-0.05, r * 0.45), (-0.06, 0)], "coach_mirror", 24)
            lathe(part, spot, out, [(-0.045, r * 0.42), (-0.005, r * 0.4), (0.015, r * 0.26), (0.022, 0)], mat, 14)
            for k in range(3):
                h = (k - 1) * r * 0.55
                side = out.cross(Vector((0, 0, 1))).normalized()
                w = math.sqrt(max(0, r * r - h * h))
                part.tube([spot + out * 0.056 + Vector((0, 0, h)) + side * w * t for t in (-1, 1)], 0.005, "brass", 4)
        # A marker over each corner of the mask.
        for a in (1.36,):
            spot = Vector(nose_at(s * a, up_to(3.08)))
            lathe(part, spot, (0, 1, 0.25), [(-0.1, 0.05), (0.05, 0.05), (0.055, 0.036)], "brass", 12)
            lathe(part, spot, (0, 1, 0.25), [(0.05, 0.038), (0.065, 0.02), (0.068, 0)], "tail_lamp" if tail else "carriage", 12)
    # Where it goes, on a lit band over the windshields.
    band = lift(rounded(0, 3.12, 1.5, 0.2, 0.06, 3))
    skin.band(band, 0.0, 0.04, 0.02, "brass").sheet(band, [], "sign", 0.006, (0.15, 0.2))
    text_on(skin, "QUAY  ·  STATION" if not tail else "TERRACES", 0, up_to(3.12), 0.105, 0.012, "coach_seal")
    # Half a sun over the steam.
    rise = up_to(1.42)
    disc = [(0.17 * math.cos(t), rise + 0.17 * math.sin(t)) for t in (math.pi * i / 16 for i in range(17))]
    skin.sheet(disc, [], "brass", 0.03, (0.06, 0.06)).strip(disc, 0.0, disc, 0.03, "brass", closed=False)
    for i in range(9):
        t = math.pi * (i + 0.5) / 9
        long = 0.36 if i % 2 == 0 else 0.3
        skin.line(0.2 * math.cos(t), rise + 0.2 * math.sin(t), long * math.cos(t), rise + long * math.sin(t) * 0.82, 0.03, 0.024, "brass", 4)
    for k in range(3):
        wave = [((i / 24 - 0.5) * (0.8 - k * 0.16), rise - 0.05 - k * 0.055 + 0.014 * math.sin(i / 24 * 6 * math.pi)) for i in range(25)]
        skin.bead(wave, 0.013, "brass", 0.012, 6, closed=False)
    # A ribbed beam takes the bumps, and the plow hangs under it.
    for z, up in ((0.86, 0.05), (0.94, 0.07), (1.02, 0.05)):
        skin.bead([(-2.0 + 4.0 * i / 40, up_to(z)) for i in range(41)], 0.036, "coach_under", up, 8, closed=False)
    edge = [(a, nose_at(a, 0)) for a in (-1.9 + 3.8 * i / 20 for i in range(21))]
    verts = [(x * 0.97, y - 0.06, 0.78) for _, (x, y, _) in edge] + [(x * 0.86, y + 0.05 + 0.1 * (1 - abs(a) / 1.9), 0.17) for a, (x, y, _) in edge]
    part.add(verts, [(i, i + 1, 22 + i, 21 + i) for i in range(20)], "coach_under", True)
    for i in range(1, 20, 2):
        part.beam(Vector(verts[i]) + Vector((0, 0.015, 0)), Vector(verts[21 + i]) + Vector((0, 0.02, 0)), 0.035, "coach_under")
    part.tube([Vector(v) for v in verts[21:]], 0.03, "coach_tire", 6)
    coupler(part, FRONT + reach(0.76) + 0.02, 1, 0.3)
    # Two whistles beside each other in the roof.
    for x, long in ((-0.09, 0.3), (0.09, 0.38)):
        lathe(part, (x, FRONT + 0.72, 3.71), (0, 1, 0), [(0, 0.02), (long * 0.6, 0.028), (long * 0.9, 0.045), (long, 0.07), (long * 0.98, 0.05), (long * 0.5, 0.0)], "brass", 12)
    part.box((0, FRONT + 0.8, 3.68), (0.3, 0.08, 0.05), "coach_under")
    part.box((0, FRONT + 0.02, 2.2), (2.7, 0.03, 2.35), "coach_cab")
    # Behind the glass: a desk with dials, a wheel for the brake and a seat.
    part.box((0, FRONT + 1.0, FLOOR), (2.5, 2.6, 0.04), "coach_floor")
    desk = [(FRONT + 1.6, FLOOR), (FRONT + 2.5, FLOOR), (FRONT + 2.5, 1.75), (FRONT + 2.2, 1.84), (FRONT + 1.75, 1.72), (FRONT + 1.72, 1.6)]
    extruded(part, desk[::-1], -0.98, 0.98, "coach_panel", False)
    for i, x in enumerate((-0.66, -0.42, -0.18, 0.3, 0.52, 0.74)):
        r = (0.085, 0.085, 0.11, 0.06, 0.06, 0.06)[i]
        spot = (x, FRONT + 1.98, 1.79)
        lathe(part, spot, (0, -0.35, 1), [(-0.02, r), (0.03, r), (0.035, r * 0.86)], "brass", 14)
        lathe(part, spot, (0, -0.35, 1), [(0.03, r * 0.86), (0.03, 0)], "sign", 14)
    part.tube([(0.08, FRONT + 1.8, 1.72), (0.08, FRONT + 1.7, 1.98)], 0.018, "brass", 6)
    part.tube([(0.08 + 0.13 * math.cos(t), FRONT + 1.7 + 0.03 * math.sin(t), 1.98 + 0.13 * math.sin(t)) for t in (i * math.pi / 8 for i in range(17))], 0.013, "brass", 6, caps=False)
    bench(part, -0.75, -0.05, FRONT + 0.95, 1)
    if not tail:
        first = len(part.mats)
        person(part, -0.4, FRONT + 1.14, FLOOR - 0.03, sitting=True, seed=3)
        part.mats[first:] = ["coach_rider"] * (len(part.mats) - first)


def car(glass=False, far=False):
    windows = [(-7.38, 1.5), (-3.18, 1.72), (-1.06, 1.72), (1.06, 1.72), (3.18, 1.72), (7.38, 1.5)]
    seats = [(-8.0, 1), (-6.75, -1), (-3.95, 1), (-2.2, -1), (-2.06, 1), (-0.1, -1), (0.1, 1), (2.06, -1), (2.2, 1), (3.95, -1), (6.75, 1), (8.0, -1)]
    part, clear, _ = body("train_car", -END, END, windows, [-5.3, 5.3], seats, (True, True), (-6.0, 6.0), 11, far)
    return (clear if glass else part).build()


def nose(tail=False, glass=False, far=False):
    windows = [(-7.38, 1.5), (-3.3, 1.56), (-1.42, 1.56), (0.46, 1.56), (2.34, 1.56)]
    seats = [(-8.0, 1), (-6.75, -1), (-4.0, 1), (-2.42, -1), (-2.28, 1), (-0.55, -1), (-0.41, 1), (1.3, -1), (1.44, 1), (3.05, -1)]
    part, clear, _ = body("train_tail" if tail else "train_nose", -END, FRONT, windows, [-5.3, 4.22], seats, (True, False), (-6.0, 6.0), 4, far)
    cab(part, clear, tail)
    return (clear if glass else part).build()


MODELS = {
    "train-car": car,
    "train-nose": nose,
    "train-tail": lambda: nose(tail=True),
    "train-car-far": lambda: car(far=True),
    "train-nose-far": lambda: nose(far=True),
    "train-tail-far": lambda: nose(tail=True, far=True),
    "train-car-glass": lambda: car(glass=True),
    "train-nose-glass": lambda: nose(glass=True),
}
