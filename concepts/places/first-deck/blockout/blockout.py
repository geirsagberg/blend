# /// script
# requires-python = "==3.11.*"
# dependencies = ["bpy==5.0.1", "numpy<2"]
# ///
"""Gray block-outs of the First Deck. All numbers are game coordinates: meters, y up, sea at -z.

The city comes from out/city.json, which `bun dump.ts out/city.json` writes. render.sh makes every picture into out/.

uv run blockout.py <none|a|b|c|d> <view> [--scale 100] [--samples 128]
"""

import argparse
import json
import math
import time
from pathlib import Path

import bpy
from mathutils import Matrix, Quaternion
from mathutils import Vector as V
from mathutils.geometry import tessellate_polygon

from well import AFTERNOON as SUN
from well import WELL, around, chandelier, trackers

HERE = Path(__file__).parent
NAMES = {"none": "none", "a": "a-backstage", "b": "b-lido", "c": "c-mirror", "d": "d-court"}
GROUND, STEAM = -24.0, 14.0
UP = V((0, 1, 0))


def to_blender(p):
    """The only place where the game's y-up becomes Blender's z-up."""
    return V((p[0], -p[2], p[1]))


# ---------------------------------------------------------------- mesh pieces

meshes = []  # imported meshes that still need a material
parts = {m: ([], []) for m in ("clay", "steel", "steam", "mirror")}


def add(verts, faces, m):
    vs, fs = parts[m]
    n = len(vs)
    vs.extend(to_blender(v) for v in verts)
    fs.extend([tuple(i + n for i in f) for f in faces])


CUBE = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]


def obox(c, a, b, d, ha, hb, hd, m="clay"):
    """A box at c with unit axes a, b, d and half sizes."""
    c = V(c)
    add([c + a * (i * ha) + b * (j * hb) + d * (k * hd) for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)], CUBE, m)


def box(x0, x1, y0, y1, z0, z1, m="clay"):
    obox(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), V((1, 0, 0)), UP, V((0, 0, 1)),
         abs(x1 - x0) / 2, abs(y1 - y0) / 2, abs(z1 - z0) / 2, m)


def frame_of(p, q):
    a = (V(q) - V(p)).normalized()
    s = a.cross(UP)
    s = V((1, 0, 0)) if s.length < 1e-3 else s.normalized()
    return a, s, s.cross(a).normalized()


def beam(p, q, w, h=None, m="steel"):
    p, q = V(p), V(q)
    a, s, t = frame_of(p, q)
    obox((p + q) / 2, a, s, t, (q - p).length / 2, w / 2, (h or w) / 2, m)


def cyl(p, q, r, m="clay", n=16, r2=None):
    p, q = V(p), V(q)
    _, s, t = frame_of(p, q)
    r2 = r if r2 is None else r2
    ring = [s * math.cos(2 * math.pi * i / n) + t * math.sin(2 * math.pi * i / n) for i in range(n)]
    add([p + d * r for d in ring] + [q + d * r2 for d in ring],
        [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n)), tuple(range(n, 2 * n))], m)


def ball(c, r, m="clay", squash=1.0, n=20):
    c, rows = V(c), n // 2
    verts = [c + V((r * math.sin(math.pi * j / rows) * math.cos(2 * math.pi * i / n),
                    r * squash * math.cos(math.pi * j / rows),
                    r * math.sin(math.pi * j / rows) * math.sin(2 * math.pi * i / n)))
             for j in range(rows + 1) for i in range(n)]
    add(verts, [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i)
                for j in range(rows) for i in range(n)], m)


PLANES = {"xz": lambda u, v, w: (u, w, v), "zy": lambda u, v, w: (w, v, u), "xy": lambda u, v, w: (u, v, w)}


def extrude(plane, outer, holes, a, b, m="clay"):
    """A flat outline with holes, extruded from a to b along the axis the plane leaves out."""
    put, loops = PLANES[plane], [outer, *holes]
    flat = [p for loop in loops for p in loop]
    n = len(flat)
    tris = tessellate_polygon([[V((u, v, 0)) for u, v in loop] for loop in loops])
    faces = [tuple(t) for t in tris] + [tuple(i + n for i in t) for t in tris]
    start = 0
    for loop in loops:
        k = len(loop)
        faces += [(start + i, start + (i + 1) % k, start + (i + 1) % k + n, start + i + n) for i in range(k)]
        start += k
    add([put(u, v, a) for u, v in flat] + [put(u, v, b) for u, v in flat], faces, m)


def rect(u0, u1, v0, v1):
    return [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]


def circle(cx, cz, r, n=48):
    return [(cx + r * math.cos(2 * math.pi * i / n), cz + r * math.sin(2 * math.pi * i / n)) for i in range(n)]


def ring(cx, cz, r0, r1, y0, y1, m="clay", n=48):
    extrude("xz", circle(cx, cz, r1, n), [circle(cx, cz, r0, n)], y0, y1, m)


def lattice(p, q, w, d, panel, chord, m="steel"):
    """A box truss: four chords, struts and diagonals. w is the horizontal size, d the other."""
    p, q = V(p), V(q)
    _, s, t = frame_of(p, q)
    n = max(1, round((q - p).length / panel))
    corner = [s * (w / 2) + t * (d / 2), s * (-w / 2) + t * (d / 2), s * (-w / 2) - t * (d / 2), s * (w / 2) - t * (d / 2)]
    for c in corner:
        beam(p + c, q + c, chord, m=m)
    at = [p + (q - p) * (i / n) for i in range(n + 1)]
    for f in range(4):
        c0, c1 = corner[f], corner[(f + 1) % 4]
        for i in range(n + 1):
            beam(at[i] + c0, at[i] + c1, chord * 0.7, m=m)
            if i < n:
                a, b = (c0, c1) if i % 2 else (c1, c0)
                beam(at[i] + a, at[i + 1] + b, chord * 0.6, m=m)


# ---------------------------------------------------------------- things that give scale

def person(x, y, z, turn=0.0, stride=0.12, size=1.0):
    """1.7 m tall."""
    f = V((math.sin(turn), 0, -math.cos(turn)))
    s, o = V((f.z, 0, -f.x)), V((x, y, z))
    k = size
    for side in (-1, 1):
        cyl(o + s * (side * 0.1 * k) + f * (side * stride * k), o + s * (side * 0.09 * k) + UP * (0.82 * k), 0.065 * k, n=8, r2=0.09 * k)
        cyl(o + s * (side * 0.23 * k) + UP * (1.36 * k), o + s * (side * 0.29 * k) - f * (side * stride * k) + UP * (0.78 * k), 0.05 * k, n=8)
    cyl(o + UP * (0.78 * k), o + UP * (1.42 * k), 0.16 * k, n=10, r2=0.2 * k)
    cyl(o + UP * (1.4 * k), o + UP * (1.52 * k), 0.06 * k, n=8)
    ball(o + UP * (1.585 * k), 0.115 * k, n=10)


def railing(*pts, h=1.1):
    """Posts, a top rail and two bars, along a line of points at floor height."""
    for p, q in zip(pts, pts[1:]):
        p, q = V(p), V(q)
        n = max(1, round((q - p).length / 1.6))
        for i in range(n + 1):
            c = p + (q - p) * (i / n)
            beam(c, c + UP * h, 0.07)
        for k, w in ((h - 0.04, 0.09), (h * 0.66, 0.045), (h * 0.33, 0.045)):
            beam(p + UP * k, q + UP * k, w)


def door(x, y, z, facing, w=1.0, h=2.1):
    """A door on a wall face. Facing is '+x', '-x', '+z' or '-z'."""
    n = V(((1 if facing == "+x" else -1), 0, 0)) if facing[1] == "x" else V((0, 0, (1 if facing == "+z" else -1)))
    s, o = V((n.z, 0, -n.x)), V((x, y, z))
    obox(o + UP * (h / 2) + n * 0.02, s, UP, n, w / 2, h / 2, 0.03, "steel")
    for side in (-1, 1):
        obox(o + UP * (h / 2 + 0.06) + s * (side * (w / 2 + 0.07)) + n * 0.06, s, UP, n, 0.07, h / 2 + 0.06, 0.12)
    obox(o + UP * (h + 0.07) + n * 0.06, s, UP, n, w / 2, 0.07, 0.12)


def stair(p, q, width, rails=(-1, 1), m="clay"):
    """An open flight from p up to q, both at the middle of the flight."""
    p, q = V(p), V(q)
    run = V((q.x - p.x, 0, q.z - p.z))
    n = max(2, round((q.y - p.y) / 0.2))
    a, going, rise = run.normalized(), run.length / n, (q.y - p.y) / n
    s = a.cross(UP).normalized()
    for i in range(n):
        obox(p + a * (going * (i + 0.5)) + UP * (rise * (i + 1) - 0.05), a, UP, s, going / 2, 0.05, width / 2, m)
    for side in (-1, 1):
        e = s * (side * (width / 2 - 0.05))
        beam(p + e, q + e - UP * 0.1, 0.1, 0.3)
        if side in rails:
            railing(p + e, q + e)


def steps(x0, x1, z0, z1, y0, y1, n):
    """Solid steps that rise from z0 to z1."""
    d = (z1 - z0) / n
    for i in range(n):
        box(x0, x1, y0, y0 + (y1 - y0) * (i + 1) / n, z0 + d * i, z0 + d * (i + 1))


def tree(x, y, z, h=3.0):
    cyl((x, y, z), (x, y + h * 0.55, z), 0.09, n=8)
    ball((x, y + h * 0.7, z), h * 0.33, squash=0.9)
    ball((x + h * 0.16, y + h * 0.58, z + h * 0.1), h * 0.22)
    ball((x - h * 0.15, y + h * 0.6, z - h * 0.12), h * 0.22)


def planter(x, y, z, w=1.7, d=1.7, h=0.7, trees=1):
    box(x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2)
    for i in range(trees):
        tree(x, y + h, z + d * ((i + 0.5) / trees - 0.5), 2.4)


def bench(x, y, z, along="z", length=2.0):
    a, b = (0.25, length / 2) if along == "z" else (length / 2, 0.25)
    box(x - a, x + a, y + 0.37, y + 0.47, z - b, z + b)
    for k in (-0.75, 0.75):
        cx, cz = (x, z + b * k) if along == "z" else (x + a * k, z)
        box(cx - 0.18, cx + 0.18, y, y + 0.37, cz - 0.18, cz + 0.18)


def pergola(x0, x1, z0, z1, y, top=3.0, bay=4.0):
    """Two rows of columns along z, a beam on each and slats across."""
    n = max(1, round(abs(z1 - z0) / bay))
    for x in (x0, x1):
        for i in range(n + 1):
            z = z0 + (z1 - z0) * i / n
            box(x - 0.2, x + 0.2, y, y + top - 0.35, z - 0.2, z + 0.2)
        box(x - 0.15, x + 0.15, y + top - 0.35, y + top, z0 + 0.4, z1 - 0.4)
    k = round(abs(z1 - z0) / 1.0)
    for i in range(k + 1):
        z = z0 + (z1 - z0) * i / k
        box(x0 - 0.5, x1 + 0.5, y + top + 0.01, y + top + 0.2, z - 0.07, z + 0.07)


def crate(x, y, z, w=1.0, h=1.0, d=1.0):
    box(x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2)
    for sx in (-1, 1):
        for sz in (-1, 1):
            cx, cz = x + sx * w / 2, z + sz * d / 2
            box(cx - 0.05, cx + 0.05, y, y + h + 0.03, cz - 0.05, cz + 0.05)


def cart(x, y, z, turn=0.0):
    """A hand cart, its bed 1 m up."""
    a = V((math.sin(turn), 0, -math.cos(turn)))
    s, o = V((a.z, 0, -a.x)), V((x, y, z))
    obox(o + UP * 0.9, a, UP, s, 1.3, 0.1, 0.7)
    for side in (-1, 1):
        for k in (-0.75, 0.75):
            c = o + s * (side * 0.72) + a * k + UP * 0.45
            cyl(c, c + s * (side * 0.12), 0.45, "steel")
        beam(o + s * (side * 0.5) + a * 1.3 + UP * 0.9, o + s * (side * 0.5) + a * 2.2 + UP * 1.05, 0.08)


def coil(x, y, z, r=0.6, layers=3):
    for i in range(layers):
        ring(x, z, r * 0.45, r - 0.05 * (i % 2), y + 0.16 * i, y + 0.16 * (i + 1) - 0.02, n=20)


# ---------------------------------------------------------------- structure: concrete piers that widen into arches

EDGE = 11  # the middle of the piers under both long edges
MIDDLE_PIERS = (31, 18, 5, -8, -21, -34, -47)
HALL = 26.8  # the floor of the workshops in the top arches


def pier(x, z, y1, size=4.0, springs=(0, 30)):
    box(x - size / 2, x + size / 2, GROUND, y1, z - size / 2, z + size / 2)
    for y in springs:  # the band an arch springs from
        if y < y1:
            box(x - size / 2 - 0.2, x + size / 2 + 0.2, y - 0.5, y, z - size / 2 - 0.2, z + size / 2 + 0.2)


def arch(plane, u0, u1, spring, top, w0, w1, rise=None, t=20):
    """A wall with an arch cut out of its foot. Round, unless a rise makes it flatter. Top is a height, or one at each end."""
    half, mid = (u1 - u0) / 2, (u0 + u1) / 2
    rise = rise or half
    radius = (half**2 + rise**2) / (2 * rise)
    cy = spring + rise - radius
    side = math.asin(min(1, half / radius))
    side = math.pi - side if rise > half else side
    curve = lambda r: [(mid + r * math.sin(a), cy + r * math.cos(a)) for a in (-side + 2 * side * i / t for i in range(t + 1))]
    a, b = top if isinstance(top, tuple) else (top, top)
    inner = curve(radius)
    inner[0], inner[-1] = (u0, spring), (u1, spring)
    extrude(plane, [*inner, (u1, b), (u0, a)], [], w0, w1)
    # The arch itself stands out from the wall above it.
    outer = [(min(max(u, u0), u1), v) for u, v in curve(radius + 0.55)]
    extrude(plane, [*inner, *reversed(outer)], [], min(w0, w1) - 0.12, max(w0, w1) + 0.12)


def bay(side, z0, z1, top=37, size=(4, 4), spring=30, x=EDGE, rise=None, lower=True):
    """The arches on both floors between two piers of one long edge. z0 is the seaward pier, size theirs in the same order."""
    a, b = z0 + size[0] / 2, z1 - size[1] / 2
    w = (side * (x + 0.6), side * (x + 1.8))
    arch("zy", a, b, spring, top, min(w), max(w), rise)
    if lower:
        r = min((b - a) / 2, 6)
        arch("zy", a, b, 0, r + 1.8, min(w), max(w), r)
        box(side * x - 1.9, side * x + 1.9, r + 1.8, r + 2.3, a, b)


def cross(z, top=37, spring=30, rise=6.0, x0=-9.0, x1=9.0, lower=True):
    """The arches between the two piers of a pair."""
    arch("xy", x0, x1, spring, top, z - 0.6, z + 0.6, rise)
    if lower:
        arch("xy", x0, x1, 0, 8.5, z - 0.6, z + 0.6, 7)


def infill(side, z0, z1, top=37, size=(4, 4), floor=HALL, x=EDGE, with_door=True):
    """A brick workshop front inside an arch, with a gallery before it."""
    a, b = z0 + size[0] / 2, z1 - size[1] / 2
    face = side * (x - 0.3)
    w, count = (b - a), max(2, round((b - a) / 4.5))
    windows = []
    for i in range(count):
        c, h = a + w * (i + 0.5) / count, min(1.4, w / count / 2 - 0.35)
        c += 0.35 * (1 if i >= count / 2 else -1) if with_door else 0
        head = [(c + h * math.cos(math.pi * k / 10), floor + 4.2 + h * math.sin(math.pi * k / 10)) for k in range(11)]
        windows.append([(c - h, floor + 1.1), (c + h, floor + 1.1), *head])
        for k in (-1, 0, 1):
            beam((face, floor + 1.1, c + h * k / 2), (face, floor + 4.2 + h * math.sqrt(1 - k * k / 4), c + h * k / 2), 0.1)
        for y in (2.1, 3.15, 4.2):
            beam((face, floor + y, c - h), (face, floor + y, c + h), 0.1)
    extrude("zy", rect(a, b, floor, top), windows, face - 0.2, face + 0.2)
    if with_door:
        door(face + 0.2 * side, floor, (a + b) / 2, "+x" if side > 0 else "-x", 0.9)
    railing((side * (x + 1.85), floor, a), (side * (x + 1.85), floor, b))


def hall_floor(outline, holes=(), beams=()):
    extrude("xz", outline, list(holes), HALL - 0.6, HALL)
    for z in beams:
        box(-9, 9, HALL - 2, HALL - 0.601, z - 0.5, z + 0.5)


def middle_deck(holes=()):
    extrude("xz", [(-13, -59), (13, -59), (13, 34), (0, 34), (0, 36), (-13, 36)], list(holes), 37, 40)


def middle_arcade(no_cross=(), wide_west=False, workshops=((31, 18), (18, 5), (5, -8), (-8, -21), (-21, -34)), special=()):
    """Everything that holds up the middle, z 34 to -58. wide_west joins two of the western arches into one."""
    for z in MIDDLE_PIERS:
        for side in (-1, 1):
            pier(side * EDGE, z, 22.4 if wide_west and side < 0 and z == -21 else 37)
        if z not in no_cross and z not in special:
            cross(z)
    main_ends()
    line = (*MIDDLE_PIERS, -60)
    for side in (-1, 1):
        for z1, z0 in zip(line, line[1:]):
            joined = wide_west and side < 0 and -21 in (z0, z1)
            if joined:
                r = 4.5
                arch("zy", z0 + 2, z1 - 2, 0, r + 1.8, side * (EDGE + 1.8), side * (EDGE + 0.6), r)
                box(side * EDGE - 1.9, side * EDGE + 1.9, r + 1.8, r + 2.3, z0 + 2, z1 - 2)
            else:
                bay(side, z0, z1)
            if (z1, z0) in workshops and not joined:
                infill(side, z0, z1)
    if wide_west:
        bay(-1, -34, -8, rise=4.5, lower=False)
        infill(-1, -34, -8, floor=23, with_door=False)


def main_ends():
    """The steam mains of the neighboring decks reach the new piers."""
    beam((-15, 28.1, -33.6), (-12.9, 28.1, -33.6), 1.2, 1.4)
    beam((15, 22.5, -19.6), (12.9, 22.5, -19.6), 1.2, 1.4)


def crown(z0, x0=-13, x1=13, step=1.0):
    """The crown walk at y 41, with three broad steps up to it that start at z0."""
    steps(x0, x1, z0, z0 - 3 * step, 40, 41, 3)
    box(x0, x1, 40, 41, z0 - 3 * step, -59)


# ---------------------------------------------------------------- the decided parts

def headframe(z):
    lattice((-29.6, GROUND, z), (-29.6, 61, z), 3, 3, 3.2, 0.28)
    for s in (-1, 1):
        beam((-28.1, 59.5, z + s * 1.4), (-20.5, 40, z + s * 2.2), 0.45)
        beam((-24.3, 49.7, z + s * 1.8), (-28.1, 49.7, z + s * 1.4), 0.3)
        c = V((-29.6, 61.2, z + s * 0.8))
        extrude("xy", circle(c.x, c.y, 1.9, 32), [circle(c.x, c.y, 1.6, 32)], c.z - 0.12, c.z + 0.12, "steel")
        for i in range(4):
            a = math.pi * i / 4
            d = V((math.cos(a), math.sin(a), 0)) * 1.65
            beam(c - d, c + d, 0.1)
        cyl((-29.6, 61.2, z - 1.5), (-29.6, 61.2, z + 1.5), 0.15, "steel")
    box(-30.8, -28.4, 40, 42.7, z - 1.2, z + 1.2, "steel")
    beam((-29.6, 42.7, z), (-29.6, 61, z), 0.08)


def lift_court():
    box(-28, 0, 37, 40, 36, 72)
    # The eastern piers stand 3 m in from the edge, because the railway curves close past the corner.
    line = (44, 57, 70)
    for z in line:
        for x in (-26, -5):
            pier(x, z, 37)
        cross(z, x0=-24, x1=-7)
    for z0, z1 in zip(line, line[1:]):
        bay(-1, z0, z1, x=26)
        bay(-1, z0, z1, x=5)
    headframe(62)
    headframe(46)
    box(-24, -18.5, 40, 46.5, 50, 58.5)
    extrude("xy", [(-24.4, 46.5), (-18.1, 46.5), (-21.25, 49.2)], [], 49.6, 58.9)
    door(-18.5, 40, 52, "+x", 1.4)
    for z in (54.4, 56.8):
        box(-18.5, -18.42, 41.2, 44.4, z - 0.7, z + 0.7, "steel")
    railing((-28, 40, 59.5), (-28, 40, 48.5))
    railing((-28, 40, 43.5), (-28, 40, 36.1), (-13, 40, 36.1))
    railing((-28, 40, 64.5), (-28, 40, 71.9), (-0.1, 40, 71.9), (-0.1, 40, 36.1))
    person(-15, 40, 54, 1.0)


def seating():
    for i in range(14):
        top, z = 41 - 0.43 * i, -59 - i
        box(-13, 13, top - 1.2, top, z - 1, z)
        for x in (-4.5, 4.5):  # the half steps of the two stair aisles
            box(x - 0.65, x + 0.65, top, top + 0.215, z - 0.5, z)
    for x in (-9, 0, 9):
        beam((x, 39.1, -59.2), (x, 33.25, -72.9), 1.2, 1.1, "clay")
    for side in (-1, 1):
        pier(side * EDGE, -60, 38.2)
        pier(side * EDGE, -73, 32.7)
        bay(side, -73, -60, (33.6, 38.6))
    cross(-60, 37.9)
    cross(-73, 32.7, 26, 5.5)
    for s in (-1, 1):
        railing((s * 12.9, 41, -59.2), (s * 12.9, 35.41, -72.9), (s * 10, 35.41, -72.9))
        railing((s * 4.5 - 0.8, 41, -59.6), (s * 4.5 - 0.8, 36.27, -70.6), h=0.95)


def orchestra_and_stage():
    box(-10, 10, 33.4, 35, -80, -73)
    box(-12, 12, 33.4, 38, -80.6, -80)  # the 3 m front above the orchestra
    box(-12, 12, 36.4, 38, -104.5, -80.6)
    box(-2, 2, 38, 38.1, -104.5, -104.1)
    for s in (-1, 1):
        steps(min(s * 8, s * 10), max(s * 8, s * 10), -76.4, -80, 35, 38, 9)
        railing((s * 9.95, 35, -73.1), (s * 9.95, 35, -76.4))
        railing((s * 11.9, 38, -80.2), (s * 11.9, 38, -82.8))
        railing((s * 11.9, 38, -85.2), (s * 11.9, 38, -100.8))
        railing((s * 11.9, 38, -103.2), (s * 11.9, 38, -104.4), (s * 2, 38, -104.4))
    for z in (-84, -102):
        for side in (-1, 1):
            pier(side * EDGE, z, 36.4, 5, (0, 29))
        cross(z, 36.4, 29, 6.5, -8.5, 8.5)
    for side in (-1, 1):
        # The orchestra is narrower than the piers, so its arches stand further in.
        arch("zy", -81.5, -75, 28.5, 33.4, side * 9.9, side * 9.1)
        arch("zy", -81.5, -75, 0, 6.3, side * 11.6, side * 12.8)
        bay(side, -102, -84, 36.4, (5, 5), 29)
        infill(side, -102, -84, 36.4, (5, 5))
    beam((-15, 22.5, -100.4), (-13.4, 22.5, -100.4), 1.2, 1.4)  # the ends of two steam mains
    beam((14, 20.5, -102.4), (13.4, 20.5, -102.2), 1.2, 1.4)
    # The scene dock.
    box(-12.95, 12.95, HALL - 0.6, HALL, -104.4, -81.6)
    for z in (-101.2, -84.8):
        box(-8.5, 8.5, HALL, 36.4, z - 0.2, z + 0.2)


def fly_tower():
    for x in (-11, 11):
        for z in (-84, -102):
            lattice((x, 38, z), (x, 58, z), 1.5, 1.5, 2, 0.26)
    for z in (-84, -102):
        lattice((-10.2, 56.9, z), (10.2, 56.9, z), 1.5, 2.2, 2.05, 0.24)
        railing((-11, 58.1, z + (0.8 if z == -84 else -0.8)), (11, 58.1, z + (0.8 if z == -84 else -0.8)))
    for x in (-11, 11):
        lattice((x, 56.9, -84.8), (x, 56.9, -101.2), 1.5, 2.2, 2.05, 0.24)
    for i in range(1, 10):  # the gridiron
        beam((-11 + 2.2 * i, 57.95, -84), (-11 + 2.2 * i, 57.95, -102), 0.25, 0.3)
    for z in (-87.5, -91, -94.5, -98):
        beam((-10.6, 57.8, z), (10.6, 57.8, z), 0.2, 0.3)
    for z, y in ((-87.5, 50), (-91, 53), (-94.5, 49), (-98, 53)):  # battens on their ropes
        cyl((-8.5, y, z), (8.5, y, z), 0.09, "steel", 8)
        for x in (-7.5, -2.5, 2.5, 7.5):
            beam((x, y, z), (x, 57.7, z), 0.05)
        if y == 53:  # a furled drop
            cyl((-8, y - 0.35, z), (8, y - 0.35, z), 0.32, n=12)
    for z in (-87.5, -91, -94.5, -98):  # counterweights
        box(-11.35, -10.85, 44, 45.2, z - 0.25, z + 0.25, "steel")
        beam((-11.1, 45.2, z), (-11.1, 56, z), 0.05)
    person(-3, 38, -90, 2.6)
    person(5, 38, -97, 0.4)


# ---------------------------------------------------------------- the city, from the game's own data

METAL = {"steel", "iron", "lead", "girder", "zinc", "slates", "lamp", "tunnel_walk", "rubber"}


def old_deck(b):
    """What the First Deck replaces: everything of the old terrace, pitch and gantry, with the piers and pipes under them."""
    (x, y, z), h = b["center"], b["half"]
    if b["kind"] == "train" or y + max(h) < 15 or b["center_to_track"] < 3:
        return False
    return (-14 < x < 14 and -106 < z < 34.5) or (abs(x) < 19.5 and -50 < z < -42)  # the second is the gantry's towers


def near_track(x, y, z, track):
    return min((math.hypot(x - p[0], z - p[2]) for p in track if 26 < y < p[1] + 1.5 and abs(p[2] - z) < 6), default=99)


def plants_and_fans(models):
    """The game's own low-poly models, one mesh each and an instance per place."""
    turn = Matrix([to_blender(a) for a in ((1, 0, 0), (0, 1, 0), (0, 0, 1))]).transposed().to_4x4()
    for name, places in models.items():
        bpy.ops.object.select_all(action="DESELECT")
        bpy.ops.import_scene.gltf(filepath=str(HERE.parents[3] / "models" / f"{name}.glb"))
        found = [o for o in bpy.context.selected_objects if o.type == "MESH"]
        for o in found:
            o.data.transform(o.matrix_world)
            o.data.materials.clear()
            o.data.polygons.foreach_set("material_index", [0] * len(o.data.polygons))
        for elements in places:
            m = Matrix([elements[i::4] for i in range(4)])
            x, y, z = m.translation
            if -14 < x < 14 and -106 < z < 34.5 and y > 30:
                continue
            for o in found:
                copy = bpy.data.objects.new(name, o.data)
                copy.matrix_world = turn @ m @ turn.inverted()
                bpy.context.scene.collection.objects.link(copy)
        meshes.extend((o.data, "steel" if "fan" in name else "clay") for o in found)
        for o in list(bpy.context.selected_objects):
            bpy.data.objects.remove(o)


def cut_main(b):
    """The two steam mains that end at the middle. Without a middle they would hang in the air."""
    (x, y, z), h = b["center"], b["half"]
    return -37 < z < -16 and 20 < y < 30 and 14 < abs(x) < 40 and max(h) < 3 and b["surface"] in ("steel", "ceramic") and b["center_to_track"] > 0.1


def car(b):
    """A train car around the game's own box."""
    c, turn = V(b["center"]), Quaternion((b["turn"][3], *b["turn"][:3]))
    wide, high, long = (turn @ V(a) for a in ((1, 0, 0), (0, 1, 0), (0, 0, 1)))

    def part(x, y, z, hx, hy, hz, m="steel"):
        obox(c + wide * x + high * y + long * z, wide, high, long, hx, hy, hz, m)

    part(0, 0.1, 0, 1.5, 1.35, 9.1, "clay")
    part(0, 1.6, 0, 1.25, 0.2, 9.0, "clay")
    for z in (-6, 6):
        part(0, -1.5, z, 1.2, 0.34, 1.6)
    for s in (-1, 1):
        for z in (-3, 3):
            part(s * 1.5, 0.05, z, 0.03, 1.05, 0.7)
        for z, h in ((-6.3, 2.2), (0, 1.9), (6.3, 2.2)):
            part(s * 1.5, 0.55, z, 0.03, 0.55, h)
        part(0, 0.55, s * 9.1, 1.1, 0.5, 0.03)


def city(file, option):
    started = time.perf_counter()
    data = json.loads(file.read_text())
    kept = 0
    for b in data["boxes"]:
        b["center_to_track"] = near_track(*b["center"], data["track"]) if abs(b["center"][0]) < 20 and -106 < b["center"][2] < 40 else 99
        # The strips of the orchard fan's collider would double its model.
        fan = b["surface"] == "steel" and b["center"][1] > 52 and -116 < b["center"][0] < -74 and b["half"][2] < 0.3
        if fan or old_deck(b) or (option == "none" and cut_main(b)):
            continue
        kept += 1
        if b["kind"] == "train":
            car(b)
            continue
        turn = Quaternion((b["turn"][3], *b["turn"][:3]))
        obox(b["center"], turn @ V((1, 0, 0)), turn @ UP, turn @ V((0, 0, 1)), *b["half"], "steel" if b["surface"] in METAL else "clay")
    for line in (data["track"], data["branch"]):
        pts = [V(p) for p in line]
        for p, q in zip(pts, pts[1:]):
            _, s, _ = frame_of(p, q)
            beam(p - UP * 0.27, q - UP * 0.27, 2.6, 0.24, "clay")
            for k in (-0.72, 0.72):
                beam(p + s * k - UP * 0.075, q + s * k - UP * 0.075, 0.1, 0.15)
    plants_and_fans(data["models"])
    land = data["land"]
    xs, zs, height = land["xs"], land["zs"], land["height"]
    w = len(xs)
    faces = [(k * w + i, k * w + i + 1, (k + 1) * w + i + 1, (k + 1) * w + i) for k in range(len(zs) - 1) for i in range(w - 1)
             if None not in (height[k][i], height[k][i + 1], height[k + 1][i], height[k + 1][i + 1])]
    add([(x, height[k][i] or 0, z) for k, z in enumerate(zs) for i, x in enumerate(xs)], faces, "clay")
    at = data["levels"]
    box(-120, 120, at["ground"] - 1, at["ground"] - 0.12, at["quay"], 400)
    add([(-9000, at["water"], 400), (9000, at["water"], 400), (9000, at["water"], -14000), (-9000, at["water"], -14000)], [(0, 1, 2, 3)], "clay")
    y = at["steam"]
    add([(-300, y, 390), (300, y, 390), (300, y, -455), (-300, y, -455)], [(0, 1, 2, 3)], "steam")
    print(f"city: {kept} of {len(data['boxes'])} boxes kept, built in {time.perf_counter() - started:.1f} s")


def shared(option):
    city(HERE / "out" / "city.json", option)
    lift_court()
    seating()
    orchestra_and_stage()
    fly_tower()


# ---------------------------------------------------------------- A. Backstage quarter

def option_a():
    slot = rect(-12.3, -10.3, -30.6, -11.4)
    middle_deck([slot])
    # The canvas is wider than one arch. On the west side a single wide arch spans the dock, and the pier under it ends at the dock's floor.
    middle_arcade(no_cross=(-21,), wide_west=True)
    dock = rect(-12.95, -5, -32, -10)
    hall_floor(rect(-12.95, 12.95, -35, 33.9), [[(u, v) for u, v in dock]], (31, 18, 5, -8, -34))
    crown(-40, x1=7, step=0.7)
    box(7, 13, 40, 41, -59, -46)
    scene_dock()
    paint_hall()
    paint_frame()
    rope_walk()
    puppet_shops()
    lane()
    railing((12.9, 40, 33.9), (12.9, 40, -45.9))
    railing((12.9, 41, -46.1), (12.9, 41, -59))
    railing((-12.9, 41, -42.2), (-12.9, 41, -59))
    railing((-12.9, 40, 20.2), (-12.9, 40, 35.9))
    railing((0.1, 40, 33.9), (12.9, 40, 33.9))
    person(2.6, 40, 21, 0.3)
    person(4.6, 40, 6, 2.4)
    person(1.2, 40, -13, 0.1)
    person(-4, 41, -51, 0.2)
    person(9, 43.5, -18, 0.0, 0.3)
    person(-10.1, 45, -18, 1.6 * math.pi)
    person(-6, 40, -22, 4.7)


def scene_dock():
    """Deep enough for the 15 m canvas to go down whole."""
    box(-12.95, -4.6, 22.4, 23, -32.4, -9.6)
    box(-5, -4.6, 23, 36.99, -32.4, -9.6)
    for z in (-32.2, -9.8):
        box(-10.9, -5, 23, 36.99, z - 0.2, z + 0.2)


def paint_hall():
    x0, x1, z0, z1, eave, tooth = -13, -1, 20, -40, 54, 6.0
    # Side walls end in the saw's profile: a slope that rises toward the sea, then the glazed face.
    top = []
    for i in range(10):
        z = z0 - tooth * i
        top += [(z, eave), (z - tooth + 0.8, eave + 3.2)]
    outline = [*top, (z1, eave), (z1, 40), (z0, 40)]
    big = [(4, 11), (-17, -24)]
    doors = [[(a, 40.001), (b, 40.001), (b, 49), (a, 49)] for a, b in big]
    # Wall panels sit between the big doors so an opening can reach the floor.
    extrude("zy", [(z0, 40), (11, 40), (11, 49), (4, 49), (4, 40), (-17, 40), (-17, 49), (-24, 49), (-24, 40), (z1, 40),
                   (z1, eave), *reversed(top)], [], x1 - 0.4, x1)
    windows = [rect(z0 - 6 * i - 4.8, z0 - 6 * i - 1.2, 47, 52.4) for i in range(10)]
    extrude("zy", outline, windows, x0, x0 + 0.4)
    for i in range(11):
        z = z0 - 6 * i
        zc = min(max(z, z1 + 0.35), z0 - 0.35)
        box(x0 - 0.25, x0, 39, eave, zc - 0.35, zc + 0.35)
        if not any(a - 0.3 < zc < b + 0.3 for b, a in [(b, a) for a, b in big]):
            box(x1, x1 + 0.25, 40, eave, zc - 0.35, zc + 0.35)
        if 0 < i < 10:
            box(x0 + 0.4, x1 - 0.4, eave - 0.7, eave - 0.05, z - 0.2, z + 0.2)
    for i in range(10):
        z = z0 - tooth * i
        for k in range(3):
            wz = z - 1.2 - 3.6 * (k + 0.5) / 3
            beam((x0 + 0.2, 47, wz + 0.6), (x0 + 0.2, 52.4, wz + 0.6), 0.1)
        beam((x0 + 0.2, 49.7, z - 1.2), (x0 + 0.2, 49.7, z - 4.8), 0.1)
        ridge = z - tooth + 0.8
        beam(((x0 + x1) / 2, eave + 0.12, z), ((x0 + x1) / 2, eave + 3.32, ridge), x1 - x0 + 0.5, 0.22, "clay")
        for k in range(9):  # the glazed face looks seaward
            x = x0 + 0.3 + (x1 - x0 - 0.6) * k / 8
            beam((x, eave + 3.2, ridge), (x, eave, z - tooth), 0.12)
        beam((x0, eave + 1.6, z - tooth + 0.4), (x1, eave + 1.6, z - tooth + 0.4), 0.12)
    # Inland gable: a tall, narrow door for flats. Seaward gable: open to the crown walk.
    extrude("xy", [(x0 + 0.4, 40), (-4.4, 40), (-4.4, 48.5), (-1.7, 48.5), (-1.7, 40), (x1 - 0.4, 40), (x1 - 0.4, eave), (x0 + 0.4, eave)],
            [], z0 - 0.4, z0)
    extrude("xy", [(x0 + 0.4, 40), (-12, 40), (-12, 50), (-2, 50), (-2, 40), (x1 - 0.4, 40), (x1 - 0.4, eave), (x0 + 0.4, eave)],
            [], z1, z1 + 0.4)
    # Sliding doors, run back along their rail.
    for a, b in big:
        beam((x1 + 0.35, 49.35, a - 4), (x1 + 0.35, 49.35, b + 4), 0.2, 0.25)
        for z in (b + 1.9, a - 1.9):
            box(x1 + 0.27, x1 + 0.43, 40.05, 49.25, z - 1.8, z + 1.8, "steel")
            for y in (40.3, 43, 46, 49):
                box(x1 + 0.43, x1 + 0.52, y - 0.12, y + 0.12, z - 1.8, z + 1.8, "steel")
    door(x1, 40, -9, "+x")
    door(x1, 40, -33, "+x")


def paint_frame():
    x, z0, z1 = -11.3, -30.0, -12.0
    for i in range(7):
        z = z0 + (z1 - z0) * i / 6
        beam((x - 0.25, 23, z), (x - 0.25, 53.6, z), 0.25)
    for y in (38, 43, 48, 53.4):
        beam((x - 0.25, y, z0 - 0.3), (x - 0.25, y, z1 + 0.3), 0.25)
    box(x - 0.08, x, 38, 53, z0, z1)
    for y in (45, 50):  # painters' bridges
        box(-10.9, -9.6, y - 0.15, y, z0 - 1.4, z1 + 1.4)
        railing((-9.65, y, z0 - 1.4), (-9.65, y, z1 + 1.4))
    for z in (z0 - 1.3, (z0 + z1) / 2, z1 + 1.3):
        beam((-9.75, 40, z), (-9.75, 53.6, z), 0.2)
    for z in (z0 - 1.3, z1 + 1.3):
        beam((-10.8, 40, z), (-10.8, 53.6, z), 0.2)
    # The painters' stair stands past the seaward end, so the canvas shows from the inland door.
    e = z0 - 1.9
    for a, b in ((40, 45), (45, 50)):
        stair((-9, a, e - 4.6), (-9, b, e), 0.9)
        box(-10.9, -8.5, b - 0.15, b, e, e + 0.5)
    for y, dz in ((50, 0.2), (45, -4.6)):
        beam((-8.6, 40, e + dz), (-8.6, y, e + dz), 0.15)
        beam((-9.4, 40, e + dz), (-9.4, y, e + dz), 0.15)
    box(-10.9, -8.5, 44.85, 45, e - 5.5, e - 4.5)  # the walk back to the foot of the second flight
    box(-10.9, -9.6, 44.85, 45, e - 4.5, e)
    railing((-10.25, 40, z0 - 0.7), (-10.25, 40, z1 + 0.7))
    box(-7.5, -5, 40, 40.9, -20, -17)  # paint table
    box(-7.4, -5.6, 40, 40.9, -29, -26)


def rope_walk(z0=30, z1=-45):
    box(6.6, 11.4, 43.2, 43.5, z1, z0)
    box(10.8, 11, 40, 41.1, z1, z0)
    box(10.8, 11, 42.6, 43.199, z1, z0)
    for i in range(26):
        z = z0 - 0.2 - (z0 - z1 - 0.4) * i / 25
        beam((7.1, 40, z), (7.1, 43.2, z), 0.22)
        box(10.78, 11.02, 41.1, 42.6, z - 0.12, z + 0.12)
        beam((7.1, 43.05, z), (10.8, 43.05, z), 0.2, 0.28)
    for x in (8.6, 9.2, 9.8):  # strands, from the hooks at one end to the sledge at the other
        cyl((x, 41.05, z0 - 2), (x, 41.05, z1 + 3), 0.06, n=8)
    box(8.2, 10.2, 40, 41.6, z0 - 2, z0 - 1.2, "steel")
    box(8.2, 10.2, 40, 41.5, z1 + 2, z1 + 3, "steel")
    for i in range(round((z0 - z1 - 12) / 7) + 1):
        z = z0 - 9 - 7 * i
        beam((8.2, 40.95, z), (10.2, 40.95, z), 0.12)
        for x in (8.3, 10.1):
            beam((x, 40, z), (x, 40.95, z), 0.12)
    door(11, 40, 26, "+x")


def puppet_shops():
    for i in range(4):
        z1 = 33.8 - 3.4 * i
        z0, h = z1 - 3.3, (3.7, 4.3, 3.9, 4.5)[i]
        # Three walls, a floor-to-sill front, a window recess and a roof.
        box(-11, -4.4, 40, 40 + h, z0, z0 + 0.2)
        box(-11, -4.4, 40, 40 + h, z1 - 0.2, z1)
        box(-11, -10.8, 40, 40 + h, z0 + 0.2, z1 - 0.2)
        front = [(z0, 40), (z0 + 0.3, 40), (z0 + 0.3, 42.1), (z0 + 1.3, 42.1), (z0 + 1.3, 40), (z1, 40), (z1, 40 + h), (z0, 40 + h)]
        extrude("zy", front, [rect(z0 + 1.6, z1 - 0.3, 40.8, 42.6)], -4.4, -4.1)
        box(-4.4, -4.34, 40, 42.1, z0 + 0.3, z0 + 1.3, "steel")
        box(-11.2, -3.9, 40 + h, 40.25 + h, z0 - 0.04, z1 + 0.04)
        box(-4.1, -3.95, 42.85, 43.35, z0 + 0.2, z1 - 0.2)  # signboard
        beam((-4.1, 42.8, (z0 + z1) / 2), (-3.0, 42.45, (z0 + z1) / 2), 3.0, 0.08, "clay")  # awning
        box(-5.6, -5.5, 40, 42.8, z0 + 1.5, z1 - 0.2)  # the back of the window
        for z in (z0 + 2.0, z0 + 2.6):  # marionettes on their strings
            person(-5.0, 41.1, z, 1.57, 0.2, 0.55)
            beam((-5.0, 42.0, z), (-5.0, 42.75, z), 0.02)
        box(-5.5, -4.4, 42.72, 42.78, z0 + 1.5, z1 - 0.2)
    bench(-3.6, 40, 23.2)
    crate(-9, 44.5, 25, 1.2, 0.9, 1.2)


def lane():
    # Up to the rope walk's roof: cart, crates, roof.
    cart(5.2, 40, 17, 0.1)
    crate(5.8, 40, 13.6, 1.4, 1.05, 1.4)
    crate(5.8, 40, 12.1, 1.4, 1.05, 1.4)
    crate(5.8, 41.08, 12.1, 1.3, 1.0, 1.3)
    # The first vault: battens stacked across the lane.
    for z in (2.6, 4.2):
        for x in (0.4, 3.0):
            box(x - 0.15, x + 0.15, 40, 40.25, z - 0.3, z + 0.3)
    box(-0.1, 3.6, 40.25, 40.95, 2.7, 4.1)
    cart(2.4, 40, -9, 1.2)
    cart(4.8, 40, -30, 0.2)
    for x, z in ((6.1, 24.5), (5.9, 7.5), (6.2, 0), (6.1, -5), (5.9, -21), (6.2, -37)):
        coil(x, 40, z)
        coil(x - 0.1, 40, z - 1.5, 0.5, 4)
    for x, z, h in ((0.2, -28.5, 1.2), (0.1, -30, 0.9), (5.9, -15, 1.0), (5.8, -16.3, 1.3), (5.4, -39, 1.0)):
        crate(x, 40, z, 1.2, h, 1.2)
    # Painted flats lean on the hall, foot on the deck and head on the wall.
    for z, w, h in ((16.6, 2.6, 4.6), (-0.2, 0, 0), (-4.6, 2.8, 5.2), (-12.6, 2.4, 4.4), (-36.8, 2.6, 5.0)):
        if w:
            foot, head = V((0.35, 40.03, z)), V((-0.7, 40 + h, z))
            _, s, t = frame_of(foot, head)
            beam(foot, head, w, 0.08, "clay")
            for k in (-1, 0, 1):
                beam(foot + s * (k * (w / 2 - 0.08)) + t * 0.07, head + s * (k * (w / 2 - 0.08)) + t * 0.07, 0.12)
    # A hoist beam over the first big door, a high catch.
    beam((-1.4, 51, 7.5), (4.6, 51, 7.5), 0.35, 0.5)
    beam((-1.1, 53.6, 7.5), (3.6, 51.2, 7.5), 0.18)
    beam((3.6, 50.8, 7.5), (3.6, 47.6, 7.5), 0.06)
    box(3.35, 3.85, 47.0, 47.6, 7.25, 7.75, "steel")


# ---------------------------------------------------------------- B. Lido

def option_b():
    main_hole = circle(-5.4, 25.5, 0.9, 20)
    middle_deck([rect(-7, 7, -28, 22), main_hole])
    # The rooms in the arches keep to the edges, so the tub shows between them from below.
    middle_arcade(special=(-21,))
    for side in (-1, 1):
        a, b = sorted((side * 8.2, side * 12.95))
        box(a, b, HALL - 0.6, HALL, -33, 33)
        a, b = sorted((side * 8.2, side * 8.5))
        box(a, b, HALL, 36.99, -33, 33)
    # The deep end hangs lower than an arch, so this one is lower too, and steps up beside the tub.
    arch("xy", -9, 9, 26, 33.69, -21.6, -20.4, 6)
    for a, b in ((-9, -7.4), (7.4, 9)):
        box(a, b, 33.69, 37, -21.6, -20.4)
    arch("xy", -9, 9, 0, 8.5, -21.6, -20.4, 7)
    crown(-40)
    pool()
    fountain()
    terraces()
    diving_tower()
    pergola(9.4, 12.3, 21, -27, 40)
    for i in range(6):
        planter(11.9, 40, 17 - 8 * i, 0.9, 2.2, 0.6, 0)
        bench(9.0, 40, 13 - 8 * i)
    box(-1.9, 3.1, 40, 40.9, 25.4, 25.9)  # the first vault
    for x in (-10.5, 10.5):
        planter(x, 40, 31, 2.2, 2.2, 0.8)
        planter(x, 40, -36, 2.2, 2.2, 0.8)
    railing((12.9, 40, 33.9), (12.9, 40, -40))
    railing((12.9, 41, -43), (12.9, 41, -59))
    railing((-12.9, 41, -43), (-12.9, 41, -59))
    railing((-12.9, 40, 20.1), (-12.9, 40, 35.9))
    railing((-12.9, 40, -12.1), (-12.9, 40, -40))
    railing((0.1, 40, 33.9), (12.9, 40, 33.9))
    person(3.4, 40, 23.2, 0.2)
    person(-7.8, 40, 10, 1.3)
    person(-7.7, 40, -14, 0.1, 0.3)
    person(8.2, 40, 2, 4.6)
    person(6.3, 43, -27.4, 0.0, 0.03)
    person(4.0, 50, -27.6, 0.0, 0.03)
    person(-13.3, 42, 6, 1.5)
    person(-3, 41, -50, 0.1)


def pool():
    x0, x1, zi, zs, zd = -7, 7, 22, -28, -16
    box(x0 - 0.4, x1 + 0.4, 36.4, 37.6, zd, zi + 0.4)  # shallow floor, 2 m under the water
    box(x0 - 0.4, x1 + 0.4, 33.7, 34.6, zs - 0.4, zd + 0.4)  # deep floor, 5 m under the water
    box(x0 - 0.4, x1 + 0.4, 34.6, 36.4, zd, zd + 0.4)
    for a, b in ((x0 - 0.4, x0), (x1, x1 + 0.4)):
        box(a, b, 34.6, 36.99, zs - 0.4, zd)
    box(x0, x1, 34.6, 36.99, zs - 0.4, zs)
    box(x0, x1, 39.55, 39.6, zs, zi, "steel")
    for x in (x0, x1):
        s = 1 if x > 0 else -1
        box(min(x, x + 0.45 * s), max(x, x + 0.45 * s), 40, 40.12, zs - 0.45, zi + 0.45)
    box(x0, x1, 40, 40.12, zi, zi + 0.45)
    box(x0, x1, 40, 40.12, zs - 0.45, zs)
    for i in range(1, 5):  # starting blocks
        box(-7 + 2.8 * i - 0.3, -7 + 2.8 * i + 0.3, 40.12, 40.6, zi + 0.02, zi + 0.42)
    for z in (16, -10):  # bath ladders
        for k in (-0.3, 0.3):
            beam((7.35, 40.1, z + k), (7.35, 40.9, z + k), 0.06)
            beam((7.35, 40.9, z + k), (6.9, 40.9, z + k), 0.06)
            beam((6.9, 40.9, z + k), (6.9, 38.6, z + k), 0.06)


def fountain():
    x, z = -5.4, 25.5
    cyl((x, 35.4, z), (x, 43.6, z), 0.5, "steel", 24)
    ball((x, 35.4, z), 0.55, "steel", 1.0, 20)
    # Under the deck it turns to the inner wall of the arches and climbs that, held by a clamp every 8 m.
    px, pz = -7.6, 28.4
    cyl((x, 35.4, z), (px, 35.4, pz), 0.5, "steel", 24)
    ball((px, 35.4, pz), 0.55, "steel", 1.0, 20)
    cyl((px, GROUND, pz), (px, 35.4, pz), 0.5, "steel", 24)
    for y in range(-18, 34, 8):
        cyl((px, y, pz), (px, y + 0.4, pz), 0.65, "steel", 24)
        beam((px, y + 0.2, pz), (-9.2, y + 0.2, 29.6), 0.3)
    for y in (40.0, 41.9, 43.2):
        cyl((x, y, z), (x, y + 0.22, z), 0.72, "steel", 24)
    ball((x, 43.6, z), 0.5, "steel", 1.0, 20)
    cyl((x, 43.1, z), (x, 43.1, 23.3), 0.4, "steel", 20)  # the spout over the basin
    cyl((x, 43.2, 23.3), (x, 42.2, 23.3), 0.4, "steel", 20)
    ring(x, z, 2.75, 3.1, 40, 40.55)
    ring(x, z, 0.72, 2.75, 40, 40.3, "steel")
    for dx in (-1, 1):  # valves
        c = V((x + dx * 0.95, 41.4, z))
        cyl((x, 41.4, z), c, 0.16, "steel")
        extrude("zy", circle(z, 41.4, 0.5, 24), [circle(z, 41.4, 0.4, 24)], c.x - 0.05, c.x + 0.05, "steel")
        for i in range(3):
            d = V((0, math.sin(math.pi * i / 3), math.cos(math.pi * i / 3))) * 0.45
            beam(c - d, c + d, 0.07)


def terraces():
    z0, z1 = 20, -12
    # The deck reaches 3.5 m further west here, on the crossbeams of three bents.
    box(-16.5, -13, 37, 40, z1, z0)
    for z in (18, 5, -8):
        beam((-12.8, 32.2, z), (-16.0, 36.7, z), 1.2, 1.0, "clay")
    levels = ((-8.8, 40.67), (-10.8, 41.33), (-12.8, 42.0))
    for (x, y), x_next in zip(levels, (-10.8, -12.8, -16.5)):
        box(x_next, x, 40, y, z1, z0)
    for i in range(6):  # half steps in two flights
        x, y = levels[i % 3]
        z = 13.5 if i < 3 else -5.5
        box(x, x + 0.4, 40 if i % 3 == 0 else levels[i % 3 - 1][1], y - 0.33, z - 1, z + 1)
    for i in range(10):
        z = 17.6 - 3.0 * i
        box(-16.4, -13.9, 42, 44.5, z - 1, z + 1)
        extrude("zy", [(z - 1.15, 44.5), (z + 1.15, 44.5), (z, 45.2)], [], -16.5, -13.6)
        door(-13.9, 42, z, "+x", 0.8)
    for z in (17, 9, 6, 2, -1, -10):
        for x, y in ((-9.9, 40.67), (-11.9, 41.33)):
            box(x - 0.95, x + 0.95, y + 0.25, y + 0.37, z - 0.32, z + 0.32)  # loungers
            for k in (-0.75, 0.75):
                box(x + k - 0.1, x + k + 0.1, y, y + 0.25, z - 0.3, z + 0.3)
            beam((x - 0.4, y + 0.37, z), (x - 1.0, y + 0.8, z), 0.64, 0.08, "clay")
    railing((-13, 42, z0 - 0.1), (-16.4, 42, z0 - 0.1), (-16.4, 42, z1 + 0.1), (-13, 42, z1 + 0.1))
    railing((-8.9, 40.67, z0 - 0.1), (-10.8, 40.67, z0 - 0.1))
    railing((-10.9, 41.33, z0 - 0.1), (-12.8, 41.33, z0 - 0.1))


def diving_tower():
    for x in (2.5, 5.0):
        box(x, x + 0.5, 40, 49.7, -32, -30)
    box(3, 5, 46.5, 47, -31.4, -30.6)
    for y, a, b, tip in ((43, 5.5, 7.0, -26.6), (45, 1.0, 2.5, -26.6), (50, 2.5, 5.5, -26.4)):
        box(a, b, y - 0.3, y, -32, tip)
        box(a + 0.2, b - 0.2, y - 0.75, y - 0.301, -32, -29)
        railing((a + 0.05, y, -28), (a + 0.05, y, -31.9))
        railing((b - 0.05, y, -28), (b - 0.05, y, -31.9))
    za, zb = -32.75, -34.15  # two lanes of stairs behind the fins
    stair((1.0, 40, za), (5.5, 43, za), 1.2)
    stair((5.5, 43, zb), (2.5, 45, zb), 1.2)
    stair((2.5, 45, za), (5.5, 47.5, za), 1.2)
    stair((5.5, 47.5, zb), (2.5, 50, zb), 1.2)
    for y, a, b in ((43, 5.5, 7.0), (45, 1.0, 2.5), (47.5, 5.5, 7.0), (50, 1.0, 2.5)):
        box(a, b, y - 0.2, y, -34.8, -32)
        out = b - 0.05 if a > 4 else a + 0.05
        railing((out, y, -32), (out, y, -34.75), (a if a > 4 else b, y, -34.75))
    for x in (1.1, 6.9):
        for z in (-32.1, -34.7):
            beam((x, 40, z), (x, 49.8 if x < 4 else 47.4, z), 0.22)
    box(2.5, 3.0, 49.7, 50, -34.8, -32)


# ---------------------------------------------------------------- C. Mirror court

def option_c():
    cx, cz = WELL
    well = circle(cx, cz, 8)
    middle_deck([well])
    # Nothing crosses the shaft: the pair at z -8 has no arch between them and the ring beams tie the piers instead.
    middle_arcade(no_cross=(-8,))
    crown(-43)
    hall_with_shaft(well)
    ring_beams()
    well_rim()
    for i in range(12):
        heliostat(math.radians(15 + 30 * i))
    for x in (-8, -4, 4, 8):
        for z in (22, 16.5, 11):
            planter(x, 40, z)
        for z in (-29.5, -35, -40):
            if not (x == -8 and z == -29.5):
                planter(x, 40, z)
    for s in (-1, 1):
        pergola(s * 10.3, s * 12.3, 29, 7, 40)
        bench(s * 6, 40, 19, length=2.4)
        bench(s * 6, 40, -37.5, length=2.4)
    pergola(10.3, 12.3, -27, -42, 40)
    box(-2.6, 2.6, 40, 40.9, 7.2, 7.7)  # the first vault
    keepers_tower()
    railing((12.9, 40, 33.9), (12.9, 40, -43))
    railing((12.9, 41, -46), (12.9, 41, -59))
    railing((-12.9, 41, -46), (-12.9, 41, -59))
    railing((-12.9, 40, 35.9), (-12.9, 40, -24.6))
    railing((-12.9, 40, -31.4), (-12.9, 40, -43))
    railing((0.1, 40, 33.9), (12.9, 40, 33.9))
    person(1.6, 40, 17, 0.1, 0.3)
    person(-2.2, 40, 10, 2.0)
    person(0.7, 40, -2.9, 0.0, 0.05)
    person(9.6, 40, -12, 4.7)
    person(-6, 40, 14, 1.2)
    person(2, 41, -52, 0.2)
    person(-10.2, 56.8, -25.6, 2.4)


def well_rim():
    cx, cz = WELL
    ring(cx, cz, 8.0, 8.5, 40, 40.3)
    n = 40
    rim = [V((cx + 8.25 * math.cos(2 * math.pi * i / n), 40.3, cz + 8.25 * math.sin(2 * math.pi * i / n))) for i in range(n + 1)]
    for i in range(n):
        beam(rim[i], rim[i] + UP * 0.8, 0.08)
        for h in (0.27, 0.53):
            beam(rim[i] + UP * h, rim[i + 1] + UP * h, 0.05)
    ring(cx, cz, 8.15, 8.35, 41.02, 41.1, "steel")
    for r in (9.7, 10.3):
        ring(cx, cz, r - 0.06, r + 0.06, 40, 40.12, "steel", 64)


def hall_with_shaft(well):
    cx, cz = WELL
    hall_floor(rect(-12.95, 12.95, -35, 33.9), [well], (31, 18, 5, -21, -34))
    # The shaft's wall is an arcade, so the workshops get light from the well too.
    ring(cx, cz, 8, 8.4, HALL, 27.9)
    ring(cx, cz, 8, 8.4, 35.4, 36.99)
    for i in range(24):
        a = 2 * math.pi * (i + 0.5) / 24
        d = V((math.cos(a), 0, math.sin(a)))
        obox(V((cx, 31.65, cz)) + d * 8.2, d, UP, V((-d.z, 0, d.x)), 0.2, 3.75, 0.25)


def ring_beams():
    cx, cz = WELL
    for y in (32, 24, 16):
        ring(cx, cz, 7.55, 7.95, y - 0.25, y + 0.25, "steel")
    for i in range(8):
        a = math.radians(22.5 + 45 * i)
        x, z = cx + 7.75 * math.cos(a), cz + 7.75 * math.sin(a)
        beam((x, 15.8, z), (x, 37.2, z), 0.22)
    for y in (24, 16):
        for s in (-1, 1):
            beam((s * 6.6, y, -8.2), (s * 9.1, y, -8.2), 0.4)
            beam((s * 5.2, y, -18.0), (s * 9.1, y, -20.2), 0.4)


def heliostat(a):
    """A 3 x 5 m mirror that splits the angle between the sun and the bottom of the well."""
    cx, cz = WELL
    c = V((cx + 10 * math.cos(a), 44.9, cz + 10 * math.sin(a)))
    n = (SUN + (V((cx, STEAM, cz)) - c).normalized()).normalized()
    w = UP.cross(n).normalized()
    h = n.cross(w).normalized()
    obox(c, w, h, n, 1.5, 2.5, 0.05)
    post(c, w, h, n, 1.5, 2.5)


def post(c, w, h, n, hw, hh):
    """The iron back of a mirror on the deck, on a post with a carriage that runs on the ring of rails."""
    back = c - n * 0.18
    for k in (-0.94, -0.32, 0.32, 0.94):
        beam(back + h * (hh * k) - w * (hw - 0.05), back + h * (hh * k) + w * (hw - 0.05), 0.12)
    for k in (-1, 1):
        beam(back + w * (k * (hw - 0.1)) - h * (hh - 0.05), back + w * (k * (hw - 0.1)) + h * (hh - 0.05), 0.12)
    hub = c - n * 0.45
    beam(hub - w * 1.0, hub + w * 1.0, 0.24)
    for k in (-0.9, 0.9):
        beam(hub + w * k, back + w * k + h * 0.8, 0.12)
        beam(hub + w * k, back + w * k - h * 0.8, 0.12)
    d = V((c.x - WELL[0], 0, c.z - WELL[1])).normalized()
    foot = V((c.x, 40.12, c.z))
    obox(foot + UP * 0.18, d, UP, V((-d.z, 0, d.x)), 0.5, 0.14, 0.7, "steel")
    cyl(foot + UP * 0.3, hub, 0.17, "steel")


def glass(m):
    """A mirror from well.py: silvered glass in an iron rim."""
    corners = [m.at(i, j) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    add([p + m.n * 0.01 for p in corners], [(0, 1, 2, 3)], "mirror")
    add([p - m.n * k for k in (0, 0.1) for p in corners], CUBE_SIDES, "steel")
    for p, q in zip(corners, corners[1:] + corners[:1]):
        beam(p - m.n * 0.04, q - m.n * 0.04, 0.12)


CUBE_SIDES = [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
ARCH_Z = (-8.7, -20.4)  # over the piers at z -8 and -21
GIRDER_X, WALK = 3.3, 56.8


def arch_truss(z):
    """A riveted steel arch across the deck, from pier to pier. Its crown is at y 57.4."""
    n = 22
    outer, inner = ([V((r * math.cos(math.pi * i / n), 40 + rise * math.sin(math.pi * i / n), z)) for i in range(n + 1)]
                    for r, rise in ((12.4, 17.4), (11.6, 16.3)))
    for i in range(n):
        beam(outer[i], outer[i + 1], 0.5, 0.16)
        beam(inner[i], inner[i + 1], 0.5, 0.16)
        beam(outer[i], inner[i], 0.3, 0.12)
        beam(*((outer[i], inner[i + 1]) if i % 2 else (inner[i], outer[i + 1])), 0.12)
    for s in (-1, 1):
        box(s * 11.2, s * 12.7, 40, 40.35, z - 0.6, z + 0.6)


def chandelier_and_arches():
    """The fixed mirrors that face down the shaft, hung from two girders on two arches."""
    cx, cz = WELL
    # Its frame: an octagon outside, one inside, and a spoke between each pair of mirrors.
    ring_at = lambda r, y: [around(45 * i, r / math.cos(math.radians(22.5)), y) for i in range(9)]
    outer, inner = ring_at(7.0, 51.95), ring_at(2.95, 51.0)
    for i in range(8):
        beam(outer[i], outer[i + 1], 0.22, 0.3)
        beam(inner[i], inner[i + 1], 0.16, 0.22)
        beam(inner[i], outer[i], 0.16, 0.22)
    for m in chandelier():  # each hangs from the frame at its four corners
        glass(m)
        for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            p = m.at(i, j)
            beam(p, min(outer if j > 0 else inner, key=lambda q: (q - p).length), 0.08)
    for z in ARCH_Z:
        arch_truss(z)
    # The girders reach past the inland arch, to the edge of the chandelier.
    for s in (-1, 1):
        x = s * GIRDER_X
        lattice((x, 56.2, -5.6), (x, 56.2, ARCH_Z[1]), 0.6, 0.9, 1.2, 0.14)
        for z in (cz + 6.15, cz - 6.15):
            beam((x, 55.8, z), (x, 52.0, z), 0.14)
        beam((x, 55.8, cz), (s * 3.2, 51.1, cz), 0.14)
        beam((x, 55.8, cz + 3), (x, 52.0, cz + 6.15), 0.07)
        beam((x, 55.8, cz - 3), (x, 52.0, cz - 6.15), 0.07)
        # A tie between the arches on each side, high over the mirrors on the deck.
        beam((s * 9.75, 50.4, ARCH_Z[0]), (s * 9.75, 50.4, ARCH_Z[1]), 0.25, 0.35)
    for z in (-5.6, -14.4):
        beam((-GIRDER_X, 56.2, z), (GIRDER_X, 56.2, z), 0.2, 0.3)
    # The keepers walk along the west girder, over a bridge from their gallery, and climb down to clean the glass.
    x, w = -GIRDER_X, 0.55
    box(x - w, x + w, WALK - 0.1, WALK, -5.6, -21.0)
    a, b = V((-8.1, WALK, -25.3)), V((x, WALK, -20.7))
    beam(a - UP * 0.05, b - UP * 0.05, 1.1, 0.1, "clay")
    side = (b - a).cross(UP).normalized() * w
    for s in (-1, 1):
        beam(a + side * s - UP * 0.2, b + side * s - UP * 0.2, 0.1, 0.3)
        railing(a + side * s, b + side * s)
    railing((x - w, WALK, -19.9), (x - w, WALK, -5.6), (x + w, WALK, -5.6), (x + w, WALK, -11.2))
    railing((x + w, WALK, -12.8), (x + w, WALK, -21.0))
    for z in (-14.6, -15.0):
        beam((x + w, WALK, z), (x + w, 51.7, z), 0.05)
    for k in range(17):
        beam((x + w, 51.9 + 0.3 * k, -14.6), (x + w, 51.9 + 0.3 * k, -15.0), 0.035)


def keepers_tower(bridge=False):
    cx, cz, r, w = -10.1, -28.0, 1.7, 1.0
    box(cx - r, cx + r, 40, 56.6, cz - r, cz + r)
    q = r + w / 2
    corners = [(cx + q, cz + q), (cx + q, cz - q), (cx - q, cz - q), (cx - q, cz + q)]
    y = 40.0
    for i in range(7):
        (ax, az), (bx, bz) = corners[i % 4], corners[(i + 1) % 4]
        d = V((bx - ax, 0, bz - az)).normalized()
        a, b = V((ax, y, az)) + d * (w / 2), V((bx, y + 2.4, bz)) - d * (w / 2)
        stair(a, b, w * 0.96, rails=(1,) if d.cross(UP).dot(V((ax - cx, 0, az - cz))) > 0 else (-1,))
        y += 2.4
        if i < 6:
            box(bx - w / 2, bx + w / 2, y - 0.2, y, bz - w / 2, bz + w / 2)
            o = V((bx - cx, 0, bz - cz))
            sx, sz = (1 if o.x > 0 else -1), (1 if o.z > 0 else -1)
            ex, ez = bx + sx * (w / 2 - 0.05), bz + sz * (w / 2 - 0.05)
            railing((ex, y, bz - sz * w / 2), (ex, y, ez), (bx - sx * w / 2, y, ez))
            # Each landing rests on a bracket from the tower's corner.
            beam((cx + sx * (r - 0.1), y - 1.3, cz + sz * (r - 0.1)), (bx, y - 0.25, bz), 0.2, 0.25, "clay")
    # The keepers' room and its gallery, with a gap where the stair arrives.
    g = r + w
    (sx, sz), y = corners[3], 56.8
    box(cx - r, cx + g, 56.6, y, cz - g, cz + g)
    box(cx - g, cx - r, 56.6, y, cz + r, cz + g)
    box(cx - g, cx - r, 56.6, y, cz - g, cz - r)
    if bridge:
        railing((cx - g, y, cz + g - 0.05), (-8.75, y, cz + g - 0.05))
    railing((cx + g - 0.05 if bridge else cx - g, y, cz + g - 0.05), (cx + g - 0.05, y, cz + g - 0.05), (cx + g - 0.05, y, cz - g + 0.05), (cx - r, y, cz - g + 0.05))
    box(cx - 1.4, cx + 1.4, y, 57.6, cz - 1.4, cz + 1.4)
    for x in (-1.3, 0, 1.3):
        for z in (-1.3, 0, 1.3):
            if x or z:
                box(cx + x - 0.1, cx + x + 0.1, 57.6, 59.3, cz + z - 0.1, cz + z + 0.1)
    box(cx - 1.9, cx + 1.9, 59.3, 59.5, cz - 1.9, cz + 1.9)
    add([(cx - 1.9, 59.5, cz - 1.9), (cx + 1.9, 59.5, cz - 1.9), (cx + 1.9, 59.5, cz + 1.9), (cx - 1.9, 59.5, cz + 1.9), (cx, 60.2, cz)],
        [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], "clay")
    door(cx + 1.4, y, cz, "+x", 0.8)
    door(cx + r, 40, cz - 0.6, "+x")


# ---------------------------------------------------------------- D. Mirror court with workshops: C, with A's trades along the edges

def option_d():
    cx, cz = WELL
    well = circle(cx, cz, 8)
    middle_deck([well])
    middle_arcade(no_cross=(-8,))
    crown(-43)
    hall_with_shaft(well)
    ring_beams()
    well_rim()
    # Two arcs of mirrors follow the sun and throw it up to the chandelier, which throws it down the shaft.
    for m in trackers():
        glass(m)
        post(m.c, m.w, m.h, m.n, m.hi, m.half)
    chandelier_and_arches()
    keepers_tower(bridge=True)
    puppet_shops()
    workshop(-12.9, -4.6, 19.6, -1.6, 48.4)
    rope_walk(31, 1)
    # The lane: carts and crates up to the rope walk's roof, battens across the way.
    cart(5.2, 40, 17, 0.1)
    crate(5.8, 40, 13.6, 1.4, 1.05, 1.4)
    crate(5.8, 40, 12.1, 1.4, 1.05, 1.4)
    crate(5.8, 41.08, 12.1, 1.3, 1.0, 1.3)
    for z in (2.6, 4.2):
        for x in (0.4, 3.0):
            box(x - 0.15, x + 0.15, 40, 40.25, z - 0.3, z + 0.3)
    box(-0.1, 3.6, 40.25, 40.95, 2.7, 4.1)
    for x, z in ((6.1, 24.5), (5.9, 7.5)):
        coil(x, 40, z)
        coil(x - 0.1, 40, z - 1.5, 0.5, 4)
    for x, z, h in ((-3.6, 14.5, 1.2), (-3.7, 13.1, 0.9), (-3.4, 0.6, 1.0)):
        crate(x, 40, z, 1.2, h, 1.2)
    for z, w, h in ((16.2, 2.6, 4.6), (5.0, 2.8, 5.2)):  # painted flats lean on the workshop
        foot, head = V((-3.6, 40.03, z)), V((-4.55, 40 + h, z))
        beam(foot, head, w, 0.08, "clay")
    # The court: open around the well, shade at the seaward end.
    for x in (-8, -3.5, 3.5, 8):
        planter(x, 40, -38)
    for s in (-1, 1):
        bench(s * 7.5, 40, -25, length=2.4)
    pergola(10.3, 12.3, -27, -42, 40)
    railing((12.9, 40, 33.9), (12.9, 40, -43))
    railing((12.9, 41, -46), (12.9, 41, -59))
    railing((-12.9, 41, -46), (-12.9, 41, -59))
    railing((-12.9, 40, 35.9), (-12.9, 40, 19.8))
    railing((-12.9, 40, -1.8), (-12.9, 40, -24.6))
    railing((-12.9, 40, -31.4), (-12.9, 40, -43))
    railing((0.1, 40, 33.9), (12.9, 40, 33.9))
    person(1.6, 40, 17, 0.1, 0.3)
    person(-2.6, 40, 9, 2.0)
    person(4.4, 40, 22, 3.0)
    person(9.6, 40, -12, 4.7)
    person(-2.2, 40, -23.5, 0.3, 0.05)
    person(2, 41, -52, 0.2)
    person(-10.2, 56.8, -25.6, 2.4)
    person(-7.0, 48.4, 8.0, 1.57)


def workshop(x0, x1, z0, z1, eave, tooth=7.0):
    """Two floors of brick workshops along the lane at x1, under a saw-tooth roof whose glazing looks inland, away from the sun."""
    teeth = max(1, round((z0 - z1) / tooth))
    tooth = (z0 - z1) / teeth
    top = []
    for i in range(teeth):
        z = z0 - tooth * i
        top += [(z, eave), (z - 0.8, eave + 3.0)]
    top.append((z1, eave))
    # The lane front: a wide door for flats, two small doors, two rows of tall windows.
    big = (11.2, 6.2)
    holes = [rect(big[1], big[0], 40.001, 45.5)]
    n = teeth * 3
    for i in range(n):
        a = z0 - (z0 - z1) * (i + 0.18) / n
        b = z0 - (z0 - z1) * (i + 0.82) / n
        holes.append(rect(b, a, 46.0, 47.7))
        if not (big[1] - 1.2 < (a + b) / 2 < big[0] + 1.2):
            holes.append(rect(b, a, 41.0, 43.6))
    outline = [(z0, 40), (z0, eave), *top[1:], (z1, 40)]
    extrude("zy", outline, holes, x1 - 0.4, x1)
    for h in holes[1:]:
        (b, lo), (a, _), (_, hi), _ = h
        for k in (0.25, 0.5, 0.75):
            beam((x1 - 0.2, lo, b + (a - b) * k), (x1 - 0.2, hi, b + (a - b) * k), 0.08)
        box(x1 - 0.05, x1 + 0.25, lo - 0.18, lo, b - 0.1, a + 0.1)  # sill
    # Sliding doors, run back along their rail.
    beam((x1 + 0.35, 45.85, big[1] - 5), (x1 + 0.35, 45.85, big[0]), 0.2, 0.25)
    box(x1 + 0.27, x1 + 0.43, 40.05, 45.75, big[1] - 4.9, big[1] - 0.1, "steel")
    for y in (40.3, 43, 45.5):
        box(x1 + 0.43, x1 + 0.52, y - 0.12, y + 0.12, big[1] - 4.9, big[1] - 0.1, "steel")
    # Pilasters between the bays, and a string course at the upper floor.
    for i in range(n + 1):
        z = min(max(z0 - (z0 - z1) * i / n, z1 + 0.3), z0 - 0.3)
        box(x1, x1 + 0.3, 40, eave, z - 0.3, z + 0.3)
    box(x1, x1 + 0.22, 44.9, 45.2, z1, z0)
    box(x1, x1 + 0.3, eave - 0.4, eave, z1, z0)
    # Back wall on the deck edge, and the gables.
    extrude("zy", outline, [rect(z0 - (z0 - z1) * (i + 0.7) / n, z0 - (z0 - z1) * (i + 0.3) / n, 46, 47.5) for i in range(n)], x0, x0 + 0.4)
    extrude("xy", rect(x0, x1, 40, eave + 3.0), [rect(x0 + 2.5, x1 - 2.5, 46, 49.5)], z0 - 0.4, z0)
    extrude("xy", rect(x0, x1, 40, eave), [rect((x0 + x1) / 2 - 0.5, (x0 + x1) / 2 + 0.5, 40.001, 42.1)], z1, z1 + 0.4)
    for i in range(teeth):
        z = z0 - tooth * i
        ridge = z - 0.8
        # The slope of each tooth, and the glazed face on its inland side.
        beam(((x0 + x1) / 2, eave + 3.12, ridge), ((x0 + x1) / 2, eave + 0.12, z - tooth), x1 - x0 + 0.5, 0.22, "clay")
        for k in range(7):
            x = x0 + 0.3 + (x1 - x0 - 0.6) * k / 6
            beam((x, eave, z), (x, eave + 3.0, ridge), 0.12)
        beam((x0, eave + 1.5, z - 0.4), (x1, eave + 1.5, z - 0.4), 0.12)
    # The hoist beam over the big door: a high catch from the lane.
    hz = (big[0] + big[1]) / 2
    beam((x1 - 1.4, eave + 1.2, hz), (x1 + 4.6, eave + 1.2, hz), 0.35, 0.5)
    beam((x1 - 1.1, eave + 3.4, hz), (x1 + 3.6, eave + 1.4, hz), 0.18)
    beam((x1 + 3.6, eave + 1.0, hz), (x1 + 3.6, eave - 2.2, hz), 0.06)
    box(x1 + 3.35, x1 + 3.85, eave - 2.8, eave - 2.2, hz - 0.25, hz + 0.25, "steel")
    # An outside stair on the seaward gable, up to a gallery and the roof.
    stair((x0 + 1.2, 40, z1 - 5.6), (x0 + 1.2, 44.4, z1 - 0.9), 1.1, rails=(1,))
    box(x0 + 0.1, x1 - 0.1, 44.2, 44.4, z1 - 1.6, z1)
    railing((x0 + 2.0, 44.4, z1 - 1.55), (x1 - 0.15, 44.4, z1 - 1.55), (x1 - 0.15, 44.4, z1))
    for x in (x0 + 0.3, x1 - 0.3):
        beam((x, 40, z1 - 1.4), (x, 44.2, z1 - 1.4), 0.2)
    for y in range(45, int(eave) + 1):  # an iron ladder from the gallery to the roof
        beam((x1 - 1.3, y, z1 - 0.1), (x1 - 0.7, y, z1 - 0.1), 0.04)
    for x in (x1 - 1.3, x1 - 0.7):
        beam((x, 44.4, z1 - 0.1), (x, eave + 1.0, z1 - 0.1), 0.06)
    door(x1 - 1.5, 44.4, z1, "-z", 0.9)


# ---------------------------------------------------------------- picture

VIEWS = {
    "start": {"at": (0, 41.7, 30), "pitch": -0.08},
    "air": {"at": (40, 75, 40), "look": (0, 38, -40)},
    "side": {"at": (-42, 24, 34), "look": (-2, 27, -30)},  # the arches, from the west
    "under": {"at": (-6, -22.3, -12), "pitch": 1.3},
    "court": {"at": (2, 41.7, 3), "look": (-1, 42.5, -30)},  # out of the lane, onto the well
    "well": {"at": (-6, 46.1, -3.3), "look": (1, 45.0, -13)},  # from the workshop's gallery, over the well
    "lane": {"at": (1.5, 41.7, 1), "look": (-2.5, 44.5, 25)},  # back up the lane, the workshops on the right
}


def material(name, gray, alpha=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")
    if name == "mirror":
        silver = nodes.new("ShaderNodeBsdfGlossy")
        silver.inputs["Color"].default_value = (gray, gray, gray, 1)
        silver.inputs["Roughness"].default_value = 0
        links.new(silver.outputs[0], out.inputs[0])
        return m
    diffuse = nodes.new("ShaderNodeBsdfDiffuse")
    diffuse.inputs["Color"].default_value = (gray, gray, gray, 1)
    if alpha == 1:
        links.new(diffuse.outputs[0], out.inputs[0])
        return m
    clear, mix = nodes.new("ShaderNodeBsdfTransparent"), nodes.new("ShaderNodeMixShader")
    mix.inputs[0].default_value = alpha
    links.new(clear.outputs[0], mix.inputs[1])
    links.new(diffuse.outputs[0], mix.inputs[2])
    links.new(mix.outputs[0], out.inputs[0])
    return m


def picture(option, view, scale, samples):
    scene = bpy.context.scene
    # From below, the steam has to thin out or it hides the well.
    grays = {"clay": (0.5, 1), "steel": (0.27, 1), "mirror": (0.95, 1), "steam": (0.9, 0.35 if view == "under" else 0.88)}
    materials = {name: material(name, *gray) for name, gray in grays.items()}
    for mesh, name in meshes:
        mesh.materials.append(materials[name])
    for name, (verts, faces) in parts.items():
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(verts, [], faces)
        mesh.materials.append(materials[name])
        scene.collection.objects.link(bpy.data.objects.new(name, mesh))

    sun = bpy.data.lights.new("sun", "SUN")
    sun.energy, sun.angle = 3.6, math.radians(1.5)
    lamp = bpy.data.objects.new("sun", sun)
    lamp.rotation_mode = "QUATERNION"
    lamp.rotation_quaternion = to_blender(SUN).to_track_quat("Z", "Y")
    scene.collection.objects.link(lamp)
    world = bpy.data.worlds.new("sky")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.6, 0.6, 0.6, 1)
    scene.world = world

    v = VIEWS[view]
    cam = bpy.data.cameras.new("cam")
    cam.sensor_fit, cam.angle, cam.clip_end = "VERTICAL", math.radians(75), 20000
    eye = bpy.data.objects.new("cam", cam)
    eye.location = to_blender(v["at"])
    if "look" in v:
        eye.rotation_mode = "QUATERNION"
        eye.rotation_quaternion = (to_blender(v["look"]) - to_blender(v["at"])).to_track_quat("-Z", "Y")
    else:
        eye.rotation_euler = (math.pi / 2 + v["pitch"], 0, 0)
    scene.collection.objects.link(eye)
    scene.camera = eye

    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == "METAL"
    scene.cycles.device = "GPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 5
    scene.cycles.caustics_reflective = False
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.exposure = 0.9 if view == "under" else 0.0
    scene.render.resolution_x, scene.render.resolution_y = 2720, 1530
    scene.render.resolution_percentage = scale
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    folder = HERE / "out" if scale == 100 else HERE / "out" / "draft"
    scene.render.filepath = str(folder / f"{NAMES[option]}-{view}.png")
    bpy.ops.render.render(write_still=True)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("option", choices=NAMES)
    p.add_argument("view", choices=VIEWS)
    p.add_argument("--scale", type=int, default=100)
    p.add_argument("--samples", type=int, default=128)
    args = p.parse_args()
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    shared(args.option)
    {"none": lambda: None, "a": option_a, "b": option_b, "c": option_c, "d": option_d}[args.option]()
    picture(args.option, args.view, args.scale, args.samples)


main()
