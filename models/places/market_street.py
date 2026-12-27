"""Market street: dark workshops, stalls that all differ, one great steam main and the railway bridge across.

Everything faces -Y. The numbers that make things solid stand in `game/places/market-street/market-street.ts` and have to match."""

import math
import random
from functools import partial

from doors import entrance
from kit import PALETTE, Part, bezier, rounded_path
from mathutils import Vector
import stalls
from stalls import barrel

TAU = 2 * math.pi
PALETTE |= {
    "shutter": "#5b5248",
    "glazed": "#9b968a",
    "collar": "#b98232",
    "brick_soot": "#5a352c",
    "stone_dark": "#55544f",
    "timber": "#3b2e26",
    "oak": "#5a3d29",
    "oak_worn": "#8a6a48",
    "iron": "#23272b",
    "shingle": "#30373c",
    "canvas_gold": "#a8742a",
    "canvas_wine": "#5d1f2c",
    "canvas_red": "#7c2424",
    "canvas_cream": "#b9a47c",
    "canvas_moss": "#4d5238",
    "lantern": "#ffa042",
    "hearth": "#c8782c",
    "night": "#10181b",
    "amber": "#e8913a",
    "amber_dim": "#b0662a",
    "greens": "#4c6b2c",
    "pewter": "#6f6a62",
    "ashlar_wet": "#7a7567",
    "apple": "#9c2f1c",
}


# ---------------------------------------------------------------- walls and windows
def wall(part, x0, x1, z0, z1, holes, mat="brick", depth=0.4, y=0):
    """A wall in the plane y = 0 with rectangular holes, each given as (left, right, bottom, top)."""
    cuts = sorted({z0, z1, *(min(z1, max(z0, z)) for h in holes for z in h[2:])})
    for low, high in zip(cuts, cuts[1:]):
        if high - low < 1e-4:
            continue
        x = x0
        for left, right, *_ in sorted(h for h in holes if h[2] < high - 1e-4 and h[3] > low + 1e-4):
            if left > x + 1e-4:
                part.box(((x + left) / 2, y + depth / 2, (low + high) / 2), (left - x, depth, high - low), mat)
            x = max(x, right)
        if x1 > x + 1e-4:
            part.box(((x + x1) / 2, y + depth / 2, (low + high) / 2), (x1 - x, depth, high - low), mat)


def bars(part, x, z, w, h, columns, rows, y=0.22, thick=0.045, mat="iron"):
    """A steel window frame, w wide and h tall around its middle."""
    for s in (-1, 1):
        part.box((x + s * (w / 2 - 0.04), y, z), (0.08, 0.1, h), mat)
        part.box((x, y, z + s * (h / 2 - 0.04)), (w, 0.1, 0.08), mat)
    for i in range(1, columns):
        part.box((x + w * (i / columns - 0.5), y, z), (thick, 0.07, h), mat)
    for i in range(1, rows):
        part.box((x, y + 0.01, z + h * (i / rows - 0.5)), (w, 0.06, thick * 0.8), mat)


def stone_around(part, x, z, w, h, band=0.2, out=0.1, mat="stone_dark"):
    """A sill that throws the rain off, and a lintel."""
    part.box((x, -0.08, z - h / 2 - 0.09), (w + band * 2.4, 0.44, 0.18), mat)
    part.box((x, -0.02, z + h / 2 + 0.14), (w + band * 2, 0.24, 0.28), mat)


def lit_pane(part, x, y, z, w, h):
    """Lamplight on the glass: strongest low down, with something dark on the sill now and then."""
    rng = random.Random(round(x * 37 + z * 91 + w * 13))
    split = z + h * rng.uniform(0.05, 0.3)
    part.box((x, y, (z - h / 2 + split) / 2), (w, 0.02, split - z + h / 2), "amber")
    part.box((x, y, (z + h / 2 + split) / 2), (w, 0.02, z + h / 2 - split), "amber_dim")
    if rng.random() < 0.5:
        r = rng.uniform(0.1, 0.17)
        px = x + rng.uniform(-0.25, 0.25) * w
        part.blob((px, y - 0.03, z - h / 2 + r * 2.4), (r * 0.8, 0.02, r), "ink", rings=6, sides=10)
        part.blob((px, y - 0.03, z - h / 2 + r * 0.4), (r * 1.7, 0.02, r * 1.5), "ink", rings=6, sides=10)


def sash(part, x, z, w, h, lit=False, columns=3, rows=4, frame=True):
    """A window whose middle is at (x, z)."""
    if lit:
        lit_pane(part, x, 0.3, z, w, h)
    else:
        part.box((x, 0.3, z), (w, 0.02, h), "night")
    bars(part, x, z, w, h, columns, rows)
    if frame:
        stone_around(part, x, z, w, h)
    return (x - w / 2, x + w / 2, z - h / 2, z + h / 2)


def louvre(part, x, z, w, h, surround=0.0):
    """Slats that let the heat out."""
    part.box((x, 0.34, z), (w, 0.02, h), "night")
    count = round(h / 0.17)
    for i in range(count):
        c = z - h / 2 + (i + 0.5) * h / count
        part.add([(x - w / 2, 0.02, c - 0.1), (x + w / 2, 0.02, c - 0.1), (x + w / 2, 0.24, c + 0.07), (x - w / 2, 0.24, c + 0.07)], [(0, 1, 2, 3)], "iron")
    if surround:
        for s in (-1, 1):
            part.box((x + s * (w / 2 + surround / 2), -0.03, z), (surround, 0.26, h + surround), "stone_dark")
        stone_around(part, x, z, w, h, surround)
    else:
        stone_around(part, x, z, w, h)
    return (x - w / 2, x + w / 2, z - h / 2, z + h / 2)


def shutter(part, x, z, w, h, y=0.12, mat="shutter"):
    """A rolled steel shutter."""
    count = round(h / 0.11)
    for i in range(count):
        a, b = z - h / 2 + i * h / count, z - h / 2 + (i + 1) * h / count
        m = (a + b) / 2
        part.add([(x - w / 2, y, a), (x + w / 2, y, a), (x + w / 2, y - 0.045, m), (x - w / 2, y - 0.045, m), (x + w / 2, y, b), (x - w / 2, y, b)], [(0, 1, 2, 3), (3, 2, 4, 5)], mat)
    for s in (-1, 1):
        part.box((x + s * (w / 2 + 0.05), y - 0.04, z), (0.12, 0.2, h), mat)
    part.box((x, y - 0.1, z - h / 2 + 0.05), (w, 0.08, 0.1), mat)


def figure(part, x, y, z, turn=0.0, hat=True, size=1.0, lean=0.0):
    """Someone at work, seen as a silhouette against the light."""
    part.at(x, y, z, rz=turn, scale=size)
    for s in (-1, 1):
        part.tube([(s * 0.11, 0, 0), (s * 0.1, 0, 0.5), (s * 0.1, 0, 0.92)], [0.07, 0.08, 0.1], "ink", 8)
        part.tube([(s * 0.2, lean * 0.45, 1.42), (s * 0.27, -0.06 + lean * 0.3, 1.16), (s * 0.2, -0.3 + lean * 0.2, 1.1)], [0.075, 0.06, 0.045], "ink", 8)
    part.tube([(0, 0, 0.85), (0, lean * 0.2, 1.15), (0, lean * 0.45, 1.42), (0, lean * 0.5, 1.52)], [0.17, 0.17, 0.21, 0.08], "ink", 10)
    part.blob((0, lean * 0.6, 1.66), (0.1, 0.115, 0.135), "ink", rings=8, sides=10)
    if hat:
        part.tube([(0, lean * 0.6, 1.72), (0, lean * 0.6, 1.735)], 0.19, "ink", 14)
        part.tube([(0, lean * 0.6, 1.73), (0, lean * 0.6, 1.84)], [0.12, 0.1], "ink", 12)
    part.at()


def flywheel(part, x, y, z, r):
    """A great wheel in its bearing, turned a little away from the street."""
    c, s = math.cos(0.35), math.sin(0.35)
    on = lambda a, k: (x + math.cos(a) * k * c, y + math.cos(a) * k * s, z + math.sin(a) * k)
    part.tube([on(TAU * i / 36, r) for i in range(37)], 0.11, "ink", 6, caps=False)
    part.tube([on(TAU * i / 24, r * 0.2) for i in range(25)], 0.09, "ink", 6, caps=False)
    for i in range(3):
        part.beam(on(math.pi * i / 3 + 0.2, r), on(math.pi * i / 3 + 0.2 + math.pi, r), 0.11, "ink")
    part.box((x, y + 0.12, z - r * 0.75), (r * 0.7, 0.3, r * 1.5), "ink")
    part.tube([(x + r * 0.2, y + 0.1, z), (x + r * 1.7, y + 0.2, z - r * 0.35)], 0.09, "ink", 8)
    part.box((x + r * 1.6, y + 0.15, z - r * 0.9), (r * 0.8, 0.3, r * 0.9), "ink")


def arch(part, x, sill, r, spring, columns=6, rows=6, machine=True, person=0.0):
    """A tall round-headed window in a stone ring, with a workshop behind the glass. Returns its hole; the corners over the arch are filled."""
    n = 20
    arc = [(x - r * math.cos(math.pi * i / n), spring + r * math.sin(math.pi * i / n)) for i in range(n + 1)]
    for (xa, za), (xb, zb) in zip(arc, arc[1:]):
        part.add([(xa, 0, za), (xb, 0, zb), (xb, 0, spring + r), (xa, 0, spring + r)], [(0, 1, 2, 3)], "brick")
        part.add([(xa, 0, za), (xb, 0, zb), (xb, 0.45, zb), (xa, 0.45, za)], [(0, 3, 2, 1)], "stone_dark")
    outline = [(x - r, sill), *arc, (x + r, sill)]
    band = 0.42
    for i, ((xa, za), (xb, zb)) in enumerate(zip(outline, outline[1:])):
        def out(px, pz):
            if pz <= spring:
                return px + math.copysign(band, px - x), pz
            k = 1 + band / r
            return x + (px - x) * k, spring + (pz - spring) * k
        (xc, zc), (xd, zd) = out(xb, zb), out(xa, za)
        lift = 0.1 if i % 2 else 0.13
        front = [(px, -lift, pz) for px, pz in ((xa, za), (xb, zb), (xc, zc), (xd, zd))]
        back = [(px, 0.05, pz) for px, _, pz in front]
        part.add(front + back, [(0, 1, 2, 3), (0, 4, 5, 1), (2, 6, 7, 3), (1, 5, 6, 2), (3, 7, 4, 0)], "stone_dark")
    part.box((x, -0.14, sill - 0.12), (2 * r + 1.3, 0.6, 0.24), "stone_dark")
    # The room behind is drawn on a pane that stands back from the frame, so the bars and whoever works there move against it.
    glass = [(x - r, sill), (x + r, sill), *reversed(arc)]
    part.add([(px, 1.0, pz) for px, pz in [(x - r - 1.2, sill - 0.4), (x + r + 1.2, sill - 0.4), (x + r + 1.2, spring + r + 0.6), (x - r - 1.2, spring + r + 0.6)]], [(0, 1, 2, 3)], "hall", uvs=[(-r - 1.2, 4.7), (r + 1.2, 4.7), (r + 1.2, 5.7 + spring + r - sill), (-r - 1.2, 5.7 + spring + r - sill)])
    if machine:
        flywheel(part, x + r * 0.3, 0.72, sill + r * 0.74, r * 0.56)
    if person:
        figure(part, x + person * r, 0.6, sill - 0.35, 0.5, size=1.0)
    for i in range(columns + 1):
        px = x - r + 2 * r * i / columns
        top = spring + math.sqrt(max(0, r * r - (px - x) ** 2))
        part.box((px, 0.26, (sill + top) / 2), (0.12 if i in (0, columns) else 0.055, 0.1, top - sill), "iron")
    for i in range(rows + 1):
        pz = sill + (spring + r - sill) * i / rows
        half = r if pz <= spring else math.sqrt(max(0, r * r - (pz - spring) ** 2))
        if half > 0.1:
            part.box((x, 0.27, pz), (half * 2, 0.08, 0.05), "iron")
    part.tube([(x + (px - x) * 0.985, 0.26, spring + (pz - spring) * 0.985) for px, pz in arc], 0.08, "iron", 4, caps=False, smooth=False)
    return (x - r, x + r, sill, spring + r)


def round_window(part, x, z, r):
    """A round window high in a gable. It sits on the wall, in a stone ring."""
    ring = [(x + math.cos(TAU * i / 24) * r, -0.04, z + math.sin(TAU * i / 24) * r) for i in range(25)]
    part.add([(px, -0.03, pz) for px, _, pz in ring[:-1]], [tuple(range(24))], "hearth")
    part.tube([(x + (px - x) * 1.12, y, z + (pz - z) * 1.12) for px, y, pz in ring], 0.15, "stone_dark", 6, caps=False)
    for k in (-0.36, 0.36):
        h = math.sqrt(1 - k * k) * r
        part.box((x + k * r, -0.05, z), (0.05, 0.05, 2 * h), "iron")
        part.box((x, -0.05, z + k * r), (2 * h, 0.05, 0.05), "iron")


def works_window(part, x, z, w, h, columns, rows, seed=0, busy=True):
    """A wide steel window into a workshop."""
    rng = random.Random(seed)
    part.add([(px, 0.9, pz) for px, pz in [(x - w / 2 - 1, z - h / 2 - 0.3), (x + w / 2 + 1, z - h / 2 - 0.3), (x + w / 2 + 1, z + h / 2 + 0.5), (x - w / 2 - 1, z + h / 2 + 0.5)]], [(0, 1, 2, 3)], "hall", uvs=[(-w / 2, 4.6 + seed), (w / 2, 4.6 + seed), (w / 2, 5.4 + h + seed), (-w / 2, 5.4 + h + seed)])
    if busy:
        bottom = z - h / 2
        part.box((x, 0.6, bottom + 0.35), (w, 0.3, 0.7), "ink")
        at = x - w / 2 + 0.5
        while at < x + w / 2 - 0.4:
            kind, size = rng.random(), rng.uniform(0.25, 0.5)
            if kind < 0.4:
                part.tube([(at - size, 0.6, bottom + 0.7 + size), (at + size * 1.6, 0.6, bottom + 0.7 + size)], size * 0.8, "ink", 12)
            elif kind < 0.7:
                part.box((at, 0.6, bottom + 0.7 + size), (size * 0.8, 0.2, size * 2), "ink")
                part.tube([(at, 0.6, bottom + 0.7 + size * 2), (at, 0.6, z + h / 2 + 0.3)], 0.04, "ink", 6)
            else:
                figure(part, at, 0.62, bottom - 0.45, rng.uniform(-1, 1), hat=rng.random() < 0.5)
            at += size * 2.6 + rng.uniform(0.4, 1.0)
    bars(part, x, z, w, h, columns, rows)
    stone_around(part, x, z, w, h)
    return (x - w / 2, x + w / 2, z - h / 2, z + h / 2)


def pottery_window(part, x, z, w, h):
    """A square bay with shelves of pots, which stands out from the wall."""
    rng = random.Random(12)
    part.box((x, 0.75, z), (w, 0.04, h), "hearth")
    for s in (-1, 1):
        part.box((x + s * w / 2, 0.36, z), (0.06, 0.8, h), "hearth")
    shelves = 4
    for i in range(shelves):
        low = z - h / 2 + 0.06 + i * h / shelves
        part.box((x, 0.44, low), (w, 0.44, 0.06), "timber")
        at = x - w / 2 + 0.26
        while at < x + w / 2 - 0.2:
            r, tall = rng.uniform(0.11, 0.19), rng.uniform(0.24, 0.5)
            shape = rng.choice([[0.6, 1, 0.95, 0.5, 0.62], [0.5, 0.9, 1, 0.7, 0.45], [0.8, 1, 1, 0.9, 0.95]])
            mat = rng.choice(["coral", "canvas_cream", "canvas_gold", "wood"])
            part.tube([(at, 0.42, low + 0.03 + tall * k / 4) for k in range(5)], [r * k for k in shape], mat, 9)
            at += r * 2 + rng.uniform(0.04, 0.16)
    bars(part, x, z, w, h, 8, 5, y=0.02)
    for s in (-1, 1):
        part.box((x + s * (w / 2 + 0.13), 0.0, z), (0.26, 0.5, h + 0.3), "timber")
    part.box((x, -0.06, z + h / 2 + 0.2), (w + 0.8, 0.62, 0.3), "timber")
    part.box((x, -0.12, z - h / 2 - 0.14), (w + 0.8, 0.6, 0.26), "stone_dark")
    return (x - w / 2, x + w / 2, z - h / 2, z + h / 2)


def door(part, x, w=1.3, h=2.5, z=0.0, lit=True):
    entrance(part, x, z, w, h, "home" if w < 2 else "works", lit)
    return (x - w / 2, x + w / 2, z, z + h)


# ---------------------------------------------------------------- houses
def shell(part, w, h, d, mat="brick"):
    """The sides and the back of a house whose front is the plane y = 0."""
    for s in (-1, 1):
        part.box((s * (w / 2 - 0.2), d / 2 + 0.2, h / 2), (0.4, d - 0.4, h), mat)
    part.box((0, d - 0.2, h / 2), (w - 0.8, 0.4, h), mat)


def course(part, w, z, high=0.3, out=0.16, mat="stone_dark"):
    part.box((0, 0.1 - out / 2, z), (w + out, 0.3 + out, high), mat)


def flat_roof(part, w, h, d, seed=0, tank=False):
    rng = random.Random(seed)
    part.box((0, d / 2, h - 0.1), (w - 0.2, d - 0.2, 0.2), "shingle")
    for s in (-1, 1):
        part.box((s * (w / 2 - 0.2), d / 2, h + 0.4), (0.42, d, 0.8), "brick")
        part.box((s * (w / 2 - 0.2), d / 2, h + 0.86), (0.6, d + 0.2, 0.14), "stone_dark")
        y = 0.2 if s < 0 else d - 0.2
        part.box((0, y, h + 0.4), (w - 0.8, 0.42, 0.8), "brick")
        part.box((0, y, h + 0.86), (w - 0.6, 0.6, 0.14), "stone_dark")
    for i in range(2 + seed % 2):
        x, y = rng.uniform(-w * 0.35, w * 0.35), rng.uniform(d * 0.35, d * 0.8)
        chimney(part, x, y, h, rng.uniform(2.2, 3.6), 2 + i % 2)
    # The front rises to a step in the middle, or at one end, and a great stack stands at the back.
    x, wide, rise = rng.choice((0, -w * 0.28, w * 0.28)), w * rng.uniform(0.26, 0.4), rng.uniform(1.0, 2.2)
    for k, up in ((1, rise * 0.55), (0.6, rise)):
        part.box((x, 0.2, h + 0.9 + up / 2), (wide * k, 0.4, up), "brick")
        part.box((x, 0.2, h + 0.96 + up), (wide * k + 0.3, 0.6, 0.14), "stone_dark")
    chimney(part, w * 0.4 * (-1 if seed % 2 else 1), d * 0.86, h, rng.uniform(5, 8), 3)
    if tank:
        for x, y in ((-1.2, -1.2), (1.2, -1.2), (-1.2, 1.2), (1.2, 1.2)):
            part.beam((w * 0.2 + x, d * 0.35 + y, h), (w * 0.2 + x, d * 0.35 + y, h + 2.6), 0.18, "iron")
        part.tube([(w * 0.2, d * 0.35, h + 2.6), (w * 0.2, d * 0.35, h + 5.2)], 1.7, "timber", 20, smooth=False)
        part.tube([(w * 0.2, d * 0.35, h + 5.2), (w * 0.2, d * 0.35, h + 6.3)], [1.85, 0.1], "shingle", 20, smooth=False)


def chimney(part, x, y, z, high, pots=2):
    part.box((x, y, z + high / 2), (0.5 + pots * 0.42, 0.9, high), "brick")
    part.box((x, y, z + high), (0.75 + pots * 0.42, 1.15, 0.2), "stone_dark")
    for i in range(pots):
        px = x + (i - (pots - 1) / 2) * 0.46
        part.tube([(px, y, z + high + 0.1), (px, y, z + high + 0.8)], [0.17, 0.13], "coral", 10)


def gables(part, spans, h, d, coping=True):
    """Roofs with their gable ends to the street. Each span is (middle, width, rise)."""
    for x, w, rise in spans:
        for y in (0, d - 0.4):
            part.add([(x - w / 2, y, h), (x + w / 2, y, h), (x, y, h + rise), (x - w / 2, y + 0.4, h), (x + w / 2, y + 0.4, h), (x, y + 0.4, h + rise)], [(0, 1, 2), (5, 4, 3), (0, 2, 5, 3), (1, 4, 5, 2)], "brick")
        for s in (-1, 1):
            slope = math.hypot(w / 2, rise)
            n = Vector((s * rise, 0, w / 2)) / slope
            low, high = Vector((x + s * (w / 2 + 0.25), 0, h - 0.5 * rise / w)), Vector((x, 0, h + rise))
            quad = [low + n * 0.14, high + n * 0.14, high + n * 0.02, low + n * 0.02]
            verts = [(v.x, y, v.z) for y in (0.38, d + 0.1) for v in quad]
            part.add(verts, [(0, 1, 5, 4), (3, 2, 6, 7), (0, 4, 7, 3)], "shingle")
            if coping:
                quad = [low + n * 0.3, high + n * 0.3, high - n * 0.05, low - n * 0.05]
                verts = [(v.x, y, v.z) for y in (-0.14, 0.46) for v in quad]
                part.add(verts, [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (3, 2, 6, 7), (0, 3, 7, 4)], "stone_dark")
        part.box((x, 0.16, h + rise + 0.28), (0.5, 0.62, 0.42), "stone_dark")


def saw_roof(part, w, h, d, teeth=3):
    deep = d / teeth
    for i in range(teeth):
        y = i * deep
        part.add([(-w / 2, y, h), (w / 2, y, h), (w / 2, y + 0.2, h + 2.8), (-w / 2, y + 0.2, h + 2.8)], [(0, 1, 2, 3)], "pane" if i == 0 else "night")
        for k in range(round(w / 1.4) + 1):
            x = -w / 2 + w * k / round(w / 1.4)
            part.beam((x, y - 0.03, h), (x, y + 0.17, h + 2.8), 0.08, "iron")
        part.add([(-w / 2, y + 0.1, h + 2.95), (w / 2, y + 0.1, h + 2.95), (w / 2, y + deep, h), (-w / 2, y + deep, h)], [(0, 1, 2, 3)], "shingle")
        for s in (-1, 1):
            part.add([(s * w / 2, y, h), (s * w / 2, y + 0.2, h + 2.85), (s * w / 2, y + deep, h)], [(0, 1, 2)], "brick")


def pipe_down(part, x, h, out=0.16):
    """Rainwater from the gutter to the street."""
    part.tube(rounded_path([(x, 0.1, h - 0.2), (x, -out, h - 0.7), (x, -out, 0.4), (x, -out - 0.3, 0.12)], 0.2, 3), 0.075, "iron", 8)
    for i in range(1, int(h / 3)):
        part.box((x, -out / 2, i * 3), (0.26, out + 0.1, 0.07), "iron")


def workshop_arches():
    """The low wing by the bridge, 30 m wide, with two great arched windows under gables."""
    part = Part("market_street_arches")
    w, h, d = 30, 15, 17
    holes = [
        arch(part, 7.0, 8.3, 4.1, 10.5, columns=8, rows=6, person=-0.6),
        arch(part, -3.5, 9.8, 2.7, 13.0, columns=7, rows=7, person=0.55),
        works_window(part, 10.4, 2.7, 6.2, 2.9, 9, 4, 1),
        works_window(part, 0.6, 2.9, 4.4, 2.6, 5, 5, 2),
        door(part, 5.2, 1.6, 2.7),
        door(part, -7.4, 2.6, 3.1, lit=False),
        sash(part, 12.9, 10.4, 1.1, 2.5, lit=True, columns=2, rows=5),
        sash(part, -11.6, 9.3, 1.5, 2.6, lit=True, columns=3, rows=5),
        louvre(part, -11.8, 3.2, 1.8, 1.9),
    ]
    wall(part, -w / 2, w / 2, 0, h, holes)
    shell(part, w, h, d)
    gables(part, [(7.5, 14.9, 5.2), (-7.5, 14.9, 4.2)], h, d)
    wall(part, -w / 2, w / 2, 0, 0.9, holes, "stone_dark", 0.36, -0.24)
    course(part, w, 6.9, 0.34, 0.2)
    # Riveted columns of painted steel carry the brick over the wide windows.
    for x in (14.6, 6.4, 3.4, -4.4, -9.4, -14.4):
        part.box((x, -0.14, 3.6), (0.5, 0.34, 6.4), "girder")
        for k in range(16):
            for s in (-1, 1):
                part.box((x + s * 0.17, -0.33, 0.6 + k * 0.4), (0.05, 0.05, 0.05), "girder")
    part.box((0, -0.12, 6.5), (w, 0.4, 0.42), "girder")
    for x in (-0.05, -14.7):
        pipe_down(part, x, h)
    # The flange where the main goes into the wall.
    part.tube([(-8.5, 0.05, 14.5), (-8.5, -0.14, 14.5)], 1.42, "stone_dark", 28, smooth=False)
    return part.build()


def workshop_tower():
    """The tall workshop that the service walk belongs to, 20.5 m wide and 32 m high."""
    part = Part("market_street_works")
    w, h, d = 20.5, 32, 17
    holes = [
        sash(part, -8.15, 9.95, 1.1, 2.6, lit=True, columns=2, rows=5),
        sash(part, -5.4, 9.95, 1.2, 2.6, lit=True, columns=3, rows=5),
        louvre(part, -1.1, 10.2, 1.7, 2.4, 0.34),
        door(part, 2.3, 1.4, 2.6, z=6.0),
        sash(part, 5.6, 9.2, 2.2, 2.4, columns=5, rows=4),
        sash(part, 8.6, 9.0, 1.0, 2.2, lit=True, columns=2, rows=4),
        sash(part, -8.6, 16.6, 1.25, 2.6, lit=True, columns=2, rows=5),
        louvre(part, -4.8, 16.2, 1.9, 1.9, 0.26),
        works_window(part, 2.6, 16.6, 5.4, 3.0, 8, 4, 3),
        sash(part, 8.2, 16.4, 1.2, 2.4, columns=2, rows=5),
        sash(part, -7.0, 22.8, 2.4, 2.4, columns=5, rows=4),
        sash(part, -2.6, 23.0, 1.1, 2.8, lit=True, columns=2, rows=5),
        louvre(part, 2.4, 22.8, 2.6, 1.6, 0.26),
        sash(part, 7.4, 23.0, 1.3, 2.8, columns=3, rows=5),
        sash(part, -6.4, 28.4, 1.2, 2.2, columns=2, rows=4),
        works_window(part, 2.0, 28.4, 6.4, 2.0, 10, 3, 4, busy=False),
        works_window(part, -4.6, 2.6, 4.0, 2.8, 6, 4, 6),
        door(part, -0.4, 1.4, 2.6),
        works_window(part, 5.6, 2.8, 6.4, 3.0, 9, 4, 7),
    ]
    wall(part, -w / 2, w / 2, 0, h, holes)
    shell(part, w, h, d)
    flat_roof(part, w, h, d, 3)
    for z in (6.0 - 0.5, 13.6, 20.0, 26.0):
        course(part, w, z, 0.26 if z > 6 else 0.4)
    wall(part, -w / 2, w / 2, 0, 1.0, holes, "stone_dark", 0.4, -0.28)
    for x in (-9.9, 9.9):
        part.box((x, -0.12, h / 2), (0.7, 0.36, h), "brick")
    pipe_down(part, -6.9, h, 0.2)
    return part.build()


def pottery():
    """The pottery across from it, 17 m wide, low under two gables on a stone foot."""
    part = Part("market_street_pottery")
    w, h, d = 17, 11.4, 8.6
    # The end that looks down the street is at -X.
    holes = [
        pottery_window(part, 3.3, 9.9, 4.2, 2.5),
        sash(part, 0.1, 9.9, 0.95, 2.5, lit=True, columns=2, rows=4),
        sash(part, 6.9, 9.7, 0.9, 2.2, lit=True, columns=2, rows=4),
        sash(part, -2.9, 9.8, 2.5, 2.2, columns=5, rows=3),
        sash(part, -6.3, 9.6, 1.0, 2.2, lit=True, columns=2, rows=4),
    ]
    wall(part, -w / 2, w / 2, 7.6, h, holes)
    lower = [door(part, -6.4, 1.3, 2.6), sash(part, -2.0, 3.4, 1.6, 1.9, lit=True, columns=3, rows=3), door(part, 2.8, 2.4, 3.0, lit=False), sash(part, 6.4, 3.6, 1.3, 1.7, columns=2, rows=3)]
    wall(part, -w / 2, w / 2, 0, 7.6, lower, "stone_dark", 0.5)
    for s in (-1, 1):
        part.box((s * (w / 2 - 0.2), d / 2, h / 2), (0.4, d, h), "brick")
    part.at(0, d, 0, rz=math.pi)
    back = [works_window(part, 4.2, 9.2, 4.6, 2.4, 7, 4, 5, busy=False), sash(part, -0.8, 9.2, 1.2, 2.2, lit=True, columns=2, rows=4), louvre(part, -5.2, 9.2, 2.2, 1.8, 0.24), door(part, -3.0, 2.2, 3.0), sash(part, 3.2, 3.6, 1.4, 1.9, columns=3, rows=3)]
    wall(part, -w / 2 + 0.4, w / 2 - 0.4, 0, h, back)
    course(part, w, 7.5, 0.3)
    # Windows in the end wall look down the street.
    part.at(-w / 2, d / 2, 0, rz=-math.pi / 2)
    for x, z, ww, hh, lit in ((-2.2, 9.6, 1.1, 2.3, True), (1.4, 9.6, 1.7, 2.3, False), (0.2, 3.6, 1.3, 2.0, False)):
        part.box((x, -0.03, z), (ww, 0.04, hh), "amber" if lit else "night")
        bars(part, x, z, ww, hh, 3, 4, y=-0.06)
        stone_around(part, x, z, ww, hh)
    part.at()
    for z, high, out in ((7.7, 0.4, 0.36), (7.35, 0.24, 0.2)):
        course(part, w, z, high, out)
    wall(part, -w / 2, w / 2, 0, 0.8, lower, "stone_dark", 0.5, -0.25)
    gables(part, [(-5.9, 5.2, 2.7), (0.6, 7.8, 4.3), (6.5, 4.0, 2.5)], h, d)
    round_window(part, 1.1, h + 1.6, 0.6)
    for i in range(5):
        part.box((6.5, -0.05, h + 0.4 + i * 0.17), (0.9, 0.08, 0.1), "iron")
    part.box((6.5, -0.02, h + 0.74), (1.0, 0.05, 0.95), "night")
    part.box((6.5, -0.08, h + 0.2), (1.3, 0.24, 0.16), "stone_dark")
    chimney(part, -3.3, 5.4, h, 4.4, 2)
    pipe_down(part, -3.3, h)
    pipe_down(part, 6.05, h)
    # The corner stones stand out from the brick.
    for s in (-1, 1):
        for i in range(6):
            part.box((s * (w / 2 - 0.25 - 0.1 * (i % 2)), -0.03, 8.2 + i * 0.6), (0.6 + 0.2 * (i % 2), 0.2, 0.46), "stone_dark")
    return part.build()


def house(name, w, h, seed, roof, ground="stone", floors=None, d=17, lit=0.3, doors=()):
    """A house whose windows never repeat side by side. `doors` are (x, z) that a footbridge leads to."""
    rng = random.Random(seed)
    part = Part(name)
    holes = []
    # Columns of windows, each of its own width.
    columns, x = [], -w / 2 + 1.1
    kinds = ["sash", "tall", "wide", "sash", "loft"]
    last = None
    while x < w / 2 - 1.8:
        kind = rng.choice([k for k in kinds if k != last])
        ww = {"sash": rng.uniform(1.0, 1.35), "tall": rng.uniform(0.75, 0.95), "wide": rng.uniform(2.0, 2.6), "loft": rng.uniform(3.4, 4.6)}[kind]
        if x + ww > w / 2 - 0.9:
            break
        columns.append((x + ww / 2, ww, kind))
        last = kind
        x += ww + rng.uniform(0.75, 1.9)
    slack = (w / 2 - 1.0 - (columns[-1][0] + columns[-1][1] / 2)) / 2
    columns = [(x + slack, ww, kind) for x, ww, kind in columns]
    # The ground floor: wide openings, a door, shutters.
    first = 4.6 if ground == "shops" else 5.6
    x = -w / 2 + 1.0
    turn = seed
    while x < w / 2 - 2.6:
        kind = ("window", "door", "shutter", "window", "louvre", "door")[turn % 6]
        ww = {"window": rng.uniform(3.0, 5.2), "door": rng.uniform(1.2, 1.6), "shutter": rng.uniform(2.4, 3.2), "louvre": 1.6}[kind]
        ww = min(ww, w / 2 - 0.9 - x)
        c = x + ww / 2
        if kind == "window":
            high = rng.uniform(2.2, 3.0)
            holes.append(works_window(part, c, 1.1 + high / 2, ww, high, round(ww / 0.62), 4, turn))
        elif kind == "door":
            holes.append(door(part, c, ww, 2.6, lit=turn % 2 == 0))
        elif kind == "shutter":
            shutter(part, c, 1.5, ww, 3.0, y=0.24)
            part.box((c, -0.06, 3.2), (ww + 0.6, 0.4, 0.4), "iron")
            holes.append((c - ww / 2, c + ww / 2, 0, 3.0))
        else:
            holes.append(louvre(part, c, 2.4, ww, 1.6, 0.2))
        x += ww + rng.uniform(0.7, 1.3)
        turn += 1
    levels = []
    z = first
    while z < h - 2.4:
        high = rng.choice([3.1, 3.3, 3.7])
        if z + high > h - 0.3:
            high = h - 0.3 - z
        levels.append((z, high))
        z += high
    for f, (z, high) in enumerate(levels):
        was = False
        for i, (x, ww, kind) in enumerate(columns):
            if any(abs(x - dx) < ww / 2 + 1.1 and dz - 0.4 < z + high and dz + 2.9 > z for dx, dz in doors):
                was = False
                continue
            on = not was and rng.random() < lit
            hh = {"tall": high - 0.7, "sash": high - 1.1, "wide": high - 1.3, "loft": high - 1.2}[kind]
            middle = z + 0.25 + (high - hh) / 2
            roll = rng.random()
            if kind == "loft" and on:
                holes.append(works_window(part, x, middle, ww, hh, round(ww / 0.55), 4, seed + f, busy=f % 2 == 0))
            elif roll < 0.08 and kind != "loft":
                holes.append(louvre(part, x, middle, ww, hh))
            elif roll < 0.16 and kind == "sash":
                # Bricked up long ago, and the stone is still there.
                stone_around(part, x, middle, ww, hh)
                part.box((x, 0.12, middle), (ww, 0.1, hh), "brick_dark")
                holes.append((x - ww / 2, x + ww / 2, middle - hh / 2, middle + hh / 2))
            else:
                holes.append(sash(part, x, middle, ww, hh, on, {"tall": 2, "sash": 2 + i % 2, "wide": 4, "loft": 7}[kind], 3 + (i + f) % 3))
            was = on
        if f % 3 == 0 or f == len(levels) - 1:
            course(part, w, z, 0.24, 0.12 + 0.08 * (f == 0))
    for x, z in doors:
        holes.append(door(part, x, 1.8, 2.5, z=z))
    wall(part, -w / 2, w / 2, 0, h, holes)
    shell(part, w, h, d)
    wall(part, -w / 2, w / 2, 0, 0.8, holes, "stone_dark", 0.34, -0.23)
    if ground == "stone":
        for x in (-w / 2 + 0.35, w / 2 - 0.35):
            for i in range(8):
                part.box((x, -0.05, 0.9 + i * 0.6), (0.7, 0.24, 0.5), "stone_dark")
    pipe_down(part, -w / 2 + 0.25, h)
    # The flue of a stove climbs the front and ends well over the roof.
    x = columns[len(columns) // 2][0] - columns[len(columns) // 2][1] / 2 - 0.4
    part.tube([(x, -0.2, first), (x, -0.2, h + 3)], 0.16, "iron", 10)
    part.tube([(x, -0.2, h + 3), (x, -0.2, h + 3.25)], [0.3, 0.06], "iron", 10)
    for z in range(int(first) + 1, int(h) + 1, 3):
        part.box((x, -0.1, z), (0.44, 0.24, 0.08), "iron")
    # A few windows in the ends, above the neighbors, on both sides of the chimney breast.
    for s in (-1, 1):
        part.at(s * w / 2, d / 2, 0, rz=s * math.pi / 2)
        part.box((0, -0.12, h / 2), (2.2, 0.3, h), "brick")
        for z in (first, h * 0.62):
            part.box((0, -0.16, z), (d - 0.6, 0.36, 0.22), "stone_dark")
        for f, (z, high) in enumerate(levels):
            for k in range(2):
                if rng.random() < 0.45:
                    x, ww = (k - 0.5) * 7 + rng.uniform(-1.4, 1.4), rng.uniform(0.9, 1.6)
                    part.box((x, -0.03, z + high / 2), (ww, 0.04, high - 1.2), "amber_dim" if rng.random() < 0.3 else "night")
                    bars(part, x, z + high / 2, ww, high - 1.2, 2 + k, 4, y=-0.06)
                    stone_around(part, x, z + high / 2, ww, high - 1.2)
        part.at()
    if roof == "flat":
        flat_roof(part, w, h, d, seed, tank=seed % 2 == 0)
    elif roof == "saw":
        saw_roof(part, w, h, d)
    elif roof == "gable":
        gables(part, [(0, w, w * 0.32)], h, d)
        round_window(part, 0, h + w * 0.13, 0.7)
    else:
        left = w * 0.58
        gables(part, [(-w / 2 + left / 2, left, left * 0.42), (w / 2 - (w - left) / 2, w - left, (w - left) * 0.36)], h, d)
    return part.build()


def cottage(seed, w, h, d, lit=2):
    """A low house up the street, of soot-black brick under slates."""
    rng = random.Random(seed)
    part = Part(f"market_street_cottage_{seed}")
    holes = []
    x, i = -w / 2 + 0.8, 0
    while x < w / 2 - 1.4:
        ww = rng.uniform(0.9, 1.7)
        if i % 3 == 1:
            holes.append(door(part, x + ww / 2, min(1.2, ww), 2.3, lit=False))
        else:
            holes.append(sash(part, x + ww / 2, 1.9, ww, 1.5, i % 3 == 0 and i < lit * 2, 2 + i % 2, 3))
        if h > 5.5 and i % 2 == 0:
            holes.append(sash(part, x + ww / 2 + 0.2, 4.7, ww * 0.9, 1.4, i % 4 == 2, 2, 3))
        x += ww + rng.uniform(0.8, 1.6)
        i += 1
    wall(part, -w / 2, w / 2, 0, h, holes, "timber" if seed % 2 else "brick", 0.35)
    shell(part, w, h, d, "timber" if seed % 2 else "brick")
    rise = d * 0.36
    for s, y in ((-1, 0), (1, d)):
        part.add([(-w / 2 - 0.3, y + s * 0.35, h - 0.2), (w / 2 + 0.3, y + s * 0.35, h - 0.2), (w / 2 + 0.3, d / 2, h + rise), (-w / 2 - 0.3, d / 2, h + rise)], [(0, 1, 2, 3)], "shingle")
        part.add([(s * w / 2, 0, h), (s * w / 2, d, h), (s * w / 2, d / 2, h + rise)], [(0, 1, 2)], "brick")
    part.box((0, d / 2, h + rise), (w + 0.6, 0.3, 0.14), "iron")
    # Windows in the ends look up and down the street.
    for s in (-1, 1):
        part.at(s * w / 2, d / 2, 0, rz=s * math.pi / 2)
        for x, z, on in ((-d * 0.22, 2.0, True), (d * 0.2, 2.1, seed % 2 == 0), (-d * 0.05, h + rise * 0.3 - 0.2, h > 5)):
            lit_pane(part, x, -0.02, z, 0.95, 1.3) if on else part.box((x, -0.02, z), (0.95, 0.02, 1.3), "night")
            bars(part, x, z, 0.95, 1.3, 2, 3, y=-0.05)
            stone_around(part, x, z, 0.95, 1.3, 0.14)
        part.at()
    chimney(part, w * 0.28, d * 0.6, h + rise * 0.4, 2.2, 2)
    return part.build()


# ---------------------------------------------------------------- the main
MAIN = 0.95
OFF = 2.6  # from the wall to its middle


def collar(part, a, b, rivets=True):
    """A brass collar with a raised lip at each side, between two points along a main."""
    a, b = Vector(a), Vector(b)
    way = (b - a).normalized()
    part.tube([a, b], MAIN + 0.09, "collar", 32, smooth=False)
    for end, s in ((a, 1), (b, -1)):
        part.tube([end, end + way * s * 0.07], MAIN + 0.17, "collar", 32, smooth=False)
    if rivets:
        side = way.orthogonal().normalized()
        up = way.cross(side)
        for i in range(22):
            t = TAU * i / 22
            c = (a + b) / 2 + (side * math.cos(t) + up * math.sin(t)) * (MAIN + 0.1)
            part.blob(c, (0.045, 0.045, 0.045), "collar", rings=4, sides=6)


def bracket(part, x):
    """An iron bracket under the main, from the wall."""
    wall_at = OFF
    part.box((x, 0.75, -MAIN - 0.12), (0.5, 3.6, 0.24), "iron")
    part.box((x, wall_at - 0.05, -MAIN - 1.1), (0.6, 0.12, 2.8), "iron")
    part.beam((x, -0.6, -MAIN - 0.24), (x, wall_at - 0.08, -MAIN - 2.2), 0.2, "iron")
    for s in (-1, 1):
        part.box((x, s * (MAIN + 0.25), -0.42), (0.46, 0.14, 1.5), "iron")
        for z in (0.14, -0.8):
            for dx in (-0.11, 0.11):
                part.blob((x + dx, s * (MAIN + 0.34), z), (0.06, 0.05, 0.06), "zinc", rings=4, sides=6)


def main_length():
    """6 m of the main along +X, its middle at the origin, on one bracket."""
    part = Part("market_street_main")
    part.tube([(-3, 0, 0), (3, 0, 0)], MAIN, "glazed", 36, caps=False)
    for x in (-3, -1.5, 1.7):
        part.tube([(x - 0.012, 0, 0), (x + 0.012, 0, 0)], MAIN + 0.006, "timber", 36, smooth=False, caps=False)
    collar(part, (-0.27, 0, 0), (0.27, 0, 0))
    bracket(part, 0)
    return part.build()


def main_rise():
    """The main comes from +X at z = 0, turns up at the origin and goes into the wall at y = OFF, 8 m higher."""
    part = Part("market_street_rise")
    up = 8.0
    part.tube(rounded_path([(2.0, 0, 0), (0, 0, 0), (0, 0, up), (0, OFF + 0.2, up)], 1.35, 9), MAIN, "glazed", 36, caps=False)
    collar(part, (1.4, 0, 0), (1.75, 0, 0))
    collar(part, (0, 0, 1.5), (0, 0, 1.85))
    collar(part, (0, 0, up - 1.9), (0, 0, up - 1.55))
    flange(part, up)
    part.box((0, OFF / 2, 4.0), (0.3, OFF, 0.2), "iron")
    return part.build()


def flange(part, z):
    part.tube([(0, OFF - 0.28, z), (0, OFF + 0.02, z)], MAIN + 0.34, "collar", 32, smooth=False)
    for i in range(16):
        t = TAU * i / 16
        part.blob((math.cos(t) * (MAIN + 0.22), OFF - 0.3, z + math.sin(t) * (MAIN + 0.22)), (0.06, 0.05, 0.06), "collar", rings=4, sides=6)


def main_in(side):
    """The main comes from `side` along X, turns at the origin and goes into the wall at y = OFF."""
    part = Part(f"market_street_socket_{side}")
    part.tube(rounded_path([(side * 2.0, 0, 0), (0, 0, 0), (0, OFF + 0.2, 0)], 1.2, 9), MAIN, "glazed", 36, caps=False)
    collar(part, (side * 1.4, 0, 0), (side * 1.9, 0, 0))
    bracket(part, side * 1.65)
    flange(part, 0)
    return part.build()


# ---------------------------------------------------------------- stalls
def lantern_arm(part, x, y, z, out=0.55):
    """An iron arm from a post at (x, y) that holds a lantern `out` in front. The lantern itself hangs at z - 0.1."""
    part.tube(bezier((x, y - 0.08, z - 0.35), (x, y - 0.12, z + 0.05), (x, y - out * 0.6, z + 0.12), (x, y - out, z), 8), 0.028, "iron", 6)
    part.box((x, y - 0.08, z - 0.38), (0.12, 0.05, 0.3), "iron")


def fruit_stall(tall):
    """Carpenter-framed produce & market hall: 7.6 m wide and high by the service walk, 5.8 m wide and low elsewhere.
    Primary awning uses `canvas_gold` so placement can swap canvas colors; wares are placed modularly on top."""
    part = Part("market_street_grocer" if tall else "market_street_fruit")
    w, d = 7.6 if tall else 5.8, 3.6
    down = 0 if tall else 2.25
    h = 5.6 - down
    dx, dw = stalls.framed_back(part, w, d, h, 41 if tall else 43, door_kind="dutch" if tall else "curtain", vent=True, curtain_mat="canvas_cream")
    stalls.framed_side(part, -w / 2 + 0.06, 0.08, d - 0.16, h, 47 if tall else 51, open_top=not tall)
    stalls.framed_side(part, w / 2 - 0.06, 0.08, d - 0.16, h, 49 if tall else 53, open_top=False)
    stalls.interior_fitout(part, w, d, h, 59 if tall else 61, door_x=dx, door_w=dw)
    # Upper gable/valance boarding between the back wall and the raised canvas ridge.
    stalls.framed_panel(part, -w / 2 + 0.08, w / 2 - 0.08, h - 0.15, 6.75 - down * 1.25, d - 0.5, 67 if tall else 71, horizontal=True)
    stalls.canvas_awning(
        part, -w / 2 - 0.1, w / 2 + 0.1,
        (d - 0.9, 6.8 - down * 1.25), (-0.6, 4.95 - down),
        0.46, ["canvas_gold"], 2 if tall else 12, sag=0.11 if tall else 0.075,
    )
    thick = 1.35 if tall else 1.0
    posts_x = (-3.7, -1.3, 1.5, 3.7) if tall else (-2.8, 0.0, 2.8)
    for x in posts_x:
        stalls.iron_post(part, x, 0.0, 4.86 - down, 0.55, thick)
        if x < w / 2 - 0.4:
            stalls.knee_brace(part, (x, 0.0, 4.1 - down), (x + 0.65, 0.0, 4.82 - down), 0.07, "stall_frame")
    # Heavy carpenter trestle stands carrying the display crates (matches `counter: [1.3, 1.3]` or `[0.75, 1.3]`).
    top = 1.3 if tall else 0.75
    stalls.carpenter_counter(part, -w / 2 + 0.25, w / 2 - 0.25, 0.08, 1.22, top, 73 if tall else 79)
    # Hanging trade sign board tucked cleanly under the front eaves purlin.
    sign_z = 4.6 - down if tall else 2.46
    part.box((-w * 0.24, -0.05, sign_z), (1.35, 0.05, 0.3), "stall_frame")
    part.box((-w * 0.24, -0.08, sign_z), (1.22, 0.02, 0.22), "chalk_slate")
    part.box((-w * 0.24, -0.095, sign_z + 0.02), (0.85, 0.01, 0.03), "cream")
    if tall:
        for x in (1.5, -3.7):
            lantern_arm(part, x + 0.12, -0.02, 3.72, 0.62)
    else:
        lantern_arm(part, -2.7, 0, 2.05)
        lantern_arm(part, 2.7, 0, 2.05)
    return part.build()


def shuttered(seed, w, mat, up=0.0):
    """A closed carpenter-framed shop stall with rolled shutter, sagging patched canvas, slate roof and working back doorway."""
    part = Part(f"market_street_shuttered_{seed}")
    d = 3.8
    h = 2.8 + up
    stalls.framed_back(part, w, d, h, seed * 19 + 3, door_kind="plank" if seed % 2 else "dutch", vent=True)
    stalls.framed_side(part, -w / 2 + 0.05, 0.36, d - 0.14, h, seed * 23 + 1)
    stalls.framed_side(part, w / 2 - 0.05, 0.36, d - 0.14, h, seed * 23 + 2)
    stalls.canvas_awning(part, -w / 2 - 0.2, w / 2 + 0.2, (d * 0.62, 3.45 + up * 1.5), (-0.85, 2.5 + up), 0.38, ["canvas_gold"], seed, sag=0.065)
    # Framed timber pilasters flanking the corrugated shutter.
    stalls.framed_panel(part, -w / 2 + 0.06, -w / 2 + 0.88, 0.1, h - 0.1, 0.34, seed + 11, horizontal=False)
    stalls.framed_panel(part, w / 2 - 0.72, w / 2 - 0.06, 0.1, h - 0.1, 0.34, seed + 13, horizontal=False)
    shutter(part, 0.08, 1.28 + up / 2, w - 1.72, 2.38 + up, y=0.3)
    # Shutter hood box, threshold stone and pull handle.
    part.box((0.08, 0.24, 2.6 + up), (w - 1.4, 0.28, 0.32), "stall_frame")
    part.box((0.08, 0.16, 0.06), (w - 1.56, 0.34, 0.12), "stone_dark")
    part.box((0.08, 0.2, 0.42), (0.34, 0.06, 0.06), "brass")
    # Small chalked hours board hung beside the shutter.
    part.box((-w / 2 + 0.46, 0.27, 1.65), (0.42, 0.03, 0.52), "stall_pale")
    part.box((-w / 2 + 0.46, 0.25, 1.65), (0.34, 0.02, 0.44), "chalk_slate")
    part.box((-w / 2 + 0.46, 0.235, 1.72), (0.22, 0.008, 0.02), "cream")
    part.box((-w / 2 + 0.46, 0.235, 1.62), (0.18, 0.008, 0.02), "cream")
    for sx in (-1, 1):
        px = sx * (w / 2 - 0.05)
        stalls.iron_post(part, px, 0.0, 2.6 + up, 0.6)
        stalls.knee_brace(part, (px, 0.0, 2.0 + up), (px - sx * 0.55, 0.0, 2.55 + up), 0.06, "stall_frame")
    stalls.slated_roof(part, w, d, 2.75 + up * 1.4, 3.4 + up * 1.5, -d * 0.6, seed=seed)
    lantern_arm(part, -w / 2 + 0.05, 0.0, 2.15 + up * 0.6)
    if seed % 2:
        stalls.barrel(part, w / 2 + 0.55, -0.15, lid=False, tilt_lid=True)
    return part.build()


def timber_booth(seed, w, h, lit, up=0.0):
    """A carpenter-built timber shop booth under a framed slate roof, with window display sill, framed door and back entry."""
    rng = random.Random(seed)
    part = Part(f"market_street_booth_{seed}")
    d = 3.6
    stalls.framed_back(part, w, d, h, seed * 29 + 5, door_kind="dutch" if seed % 2 else "plank", vent=True)
    stalls.framed_side(part, -w / 2 + 0.05, 0.14, d - 0.14, h, seed * 31 + 1)
    stalls.framed_side(part, w / 2 - 0.05, 0.14, d - 0.14, h, seed * 31 + 2)

    ww, hh = w * rng.uniform(0.32, 0.42), rng.uniform(1.1, 1.38)
    x = -rng.uniform(0.04, 0.18) * w
    c = 1.65 + up
    lit_pane(part, x, 0.22, c, ww, hh) if lit else part.box((x, 0.22, c), (ww, 0.03, hh), "night")
    bars(part, x, c, ww, hh, 4, 3, y=0.14, mat="stall_frame")
    left, right = x - ww / 2, x + ww / 2
    # Framed carpentry front (warm stall_wood & stall_frame, stone plinth).
    part.box((0, 0.12, 0.06), (w, 0.22, 0.12), "stone_dark")
    stalls.framed_panel(part, -w / 2 + 0.08, left, 0.12, h - 0.08, 0.14, seed + 1, horizontal=True)
    stalls.framed_panel(part, right, w / 2 - 0.08, 0.12, h - 0.08, 0.14, seed + 2, horizontal=True)
    stalls.framed_panel(part, left, right, 0.12, c - hh / 2, 0.14, seed + 3, horizontal=False)
    stalls.framed_panel(part, left, right, c + hh / 2, h - 0.08, 0.14, seed + 4, horizontal=True)
    for px in (-w / 2 + 0.07, left - 0.03, right + 0.03, w / 2 - 0.07):
        part.box((px, 0.12, h / 2), (0.1, 0.15, h), "stall_frame")
    # Wide display sill with wooden brackets and a couple of displayed jars/goods on the sill!
    part.box((x, -0.02, c - hh / 2 - 0.05), (ww + 0.34, 0.38, 0.09), "oak_worn")
    for sx in (-1, 1):
        stalls.knee_brace(part, (x + sx * (ww * 0.42), 0.1, c - hh / 2 - 0.34), (x + sx * (ww * 0.42), -0.14, c - hh / 2 - 0.08), 0.045, "stall_frame")
    for k in range(3):
        jx = x - ww * 0.32 + k * ww * 0.32
        part.tube([(jx, -0.04, c - hh / 2), (jx, -0.04, c - hh / 2 + 0.16 + (k % 2) * 0.06)], [0.055, 0.04], ["glass_amber", "glass_green", "glaze"][(seed + k) % 3], 7)
    # Sloped wooden rain-hood over the shop window.
    part.box((x, -0.02, c + hh / 2 + 0.06), (ww + 0.34, 0.32, 0.08), "stall_frame")
    # Real framed front shop door with Z-brace, strap hinges, brass handle & threshold.
    door_x = w * 0.34
    dw = min(0.92, w / 2 - right - 0.14)
    if dw > 0.55:
        part.box((door_x, 0.04, 0.07), (dw + 0.14, 0.28, 0.14), "stone_dark")
        stalls.framed_panel(part, door_x - dw / 2, door_x + dw / 2, 0.14, 2.08, 0.07, seed + 17, horizontal=False)
        stalls.knee_brace(part, (door_x - dw / 2 + 0.08, 0.03, 0.24), (door_x + dw / 2 - 0.08, 0.03, 1.88), 0.045, "stall_frame")
        for hz in (0.38, 1.78):
            part.box((door_x - dw / 2 + 0.16, 0.02, hz), (0.3, 0.02, 0.045), "iron")
        part.box((door_x + dw / 2 - 0.12, 0.0, 1.02), (0.04, 0.07, 0.16), "brass")
    # Hanging trade sign bracket out front on the left post.
    part.tube([(-w / 2 + 0.06, 0.05, h - 0.42), (-w / 2 + 0.06, -0.58, h - 0.42)], 0.018, "iron", 5)
    part.box((-w / 2 + 0.06, -0.32, h - 0.64), (0.04, 0.42, 0.3), "stall_pale")
    part.box((-w / 2 + 0.06, -0.32, h - 0.64), (0.05, 0.34, 0.22), "chalk_slate")
    stalls.slated_roof(part, w, d, h, h + 0.95, 0.45, seed=seed)
    if seed % 3 == 0:
        part.tube([(w * 0.3, d * 0.6, h), (w * 0.3, d * 0.6, h + 1.9)], 0.11, "iron", 8)
        part.tube([(w * 0.3, d * 0.6, h + 1.9), (w * 0.3, d * 0.6, h + 2.1)], [0.22, 0.05], "iron", 8)
    lantern_arm(part, -w * 0.47, 0.08, 2.1 + up)
    return part.build()


def awning_shop():
    """A shop on the corner by the service walk, shut under steep wine-red patched canvas with a warm side window."""
    part = Part("market_street_awning_shop")
    w, d, h = 3.5, 3.4, 4.6
    stalls.framed_back(part, w, d, h, 31, door_kind="plank", vent=True)
    stalls.framed_side(part, -w / 2 + 0.05, 0.36, d - 0.14, h, 32)
    stalls.framed_side(part, w / 2 - 0.05, 0.36, d - 0.14, h, 33)
    stalls.canvas_awning(part, -w / 2 - 0.1, w / 2 + 0.1, (0.75, 5.35), (-0.6, 4.2), 0.56, ["canvas_wine"], 31, sag=0.09, patch_mat="canvas_ochre")
    stalls.slated_roof(part, w, d, 4.3, 5.3, -0.7, seed=31)
    shutter(part, 0, 1.75, w - 1.0, 3.2, y=0.3)
    stalls.framed_panel(part, -w / 2 + 0.04, -w / 2 + 0.5, 0.1, 4.2, 0.34, 33, horizontal=False)
    stalls.framed_panel(part, w / 2 - 0.5, w / 2 - 0.04, 0.1, 4.2, 0.34, 35, horizontal=False)
    for s in (-1, 1):
        stalls.iron_post(part, s * (w / 2 - 0.02), -0.05, 4.15, 0.5, 1.25)
    part.at(w / 2 + 0.03, 1.55, 0, rz=math.pi / 2)
    lit_pane(part, 0, 0.0, 2.3, 1.9, 2.4)
    bars(part, 0, 2.3, 1.9, 2.4, 5, 4, y=-0.05, mat="stall_frame")
    part.box((0, -0.08, 1.05), (2.15, 0.26, 0.1), "oak_worn")
    part.box((0, -0.06, 3.55), (2.15, 0.24, 0.1), "stall_frame")
    part.at()
    return part.build()


def kitchen():
    """A cook shop under striped patched canvas, with a joiner's oak counter, steaming kettles and warm back entry."""
    part = Part("market_street_kitchen")
    w, d, h, top = 6.6, 3.2, 4.5, 1.3
    dx, dw = stalls.framed_back(part, w, d, h, 37, door_kind="dutch", vent=True)
    stalls.framed_side(part, -w / 2 + 0.05, 0.1, d - 0.14, h, 38, open_top=False)
    stalls.framed_side(part, w / 2 - 0.05, 0.1, d - 0.14, h, 39, open_top=True)
    stalls.interior_fitout(part, w, d, h, 40, door_x=dx, door_w=dw)
    stalls.canvas_awning(part, -w / 2 - 0.1, w / 2 + 0.1, (d - 1.5, 5.25), (-0.55, 4.15), 0.48, ["canvas_gold", "canvas_cream"], 37, scallop=0.12, sag=0.075, stripe=0.44)
    stalls.slated_roof(part, w, d, 4.7, 5.2, -1.6, seed=37)
    stalls.carpenter_counter(part, -w / 2 + 0.1, w / 2 - 0.1, 0.08, 1.02, top, 41)
    for s in (-1, 1):
        px = s * (w / 2 - 0.02)
        stalls.iron_post(part, px, 0.02, 4.08, 0.45, 1.25)
        stalls.knee_brace(part, (px, 0.02, 3.4), (px - s * 0.65, 0.02, 4.02), 0.07, "stall_frame")
        lantern_arm(part, px, -0.04, 3.15, 0.6)
    # Steaming kettle (matches POTS[1]) and second broth pot on glowing braziers.
    for x, r, tall in ((1.95, 0.4, 0.42), (-1.2, 0.28, 0.32)):
        part.tube([(x, 0.55, top), (x, 0.55, top + 0.06)], r * 0.9, "hearth", 16)
        part.tube([(x, 0.55, top + z) for z in (0.06, 0.1, tall - 0.03, tall, tall)], [r * 0.94, r, r, r * 1.07, r * 0.94], "pewter", 18, caps=False)
        part.tube([(x, 0.55, top + tall - 0.08), (x, 0.55, top + tall - 0.07)], r * 0.94, "canvas_gold", 16)
    for x, y, n in ((2.75, 0.32, 2), (2.92, 0.62, 1), (1.15, 0.34, 3), (0.78, 0.52, 1), (0.4, 0.3, 2)):
        for i in range(n):
            bowl(part, x, y, top + 0.04 * i, 1.35)
    # Chopping board with greens and resting ladle.
    part.box((-0.3, 0.45, top + 0.016), (0.44, 0.28, 0.032), "stall_pale")
    part.blob((-0.28, 0.45, top + 0.05), (0.12, 0.08, 0.035), "greens", bumps=0.4, freq=3, seed=42, rings=3, sides=5, smooth=False)
    figure(part, 0.5, 1.7, 0, 0.2, hat=True, size=1.1)
    stalls.barrel(part, w / 2 + 0.5, 0.2, r=0.4, h=1.1, lid=False, tilt_lid=True)
    return part.build()


def bowl(part, x, y, z, size=1.0):
    """A glazed soup bowl on its foot."""
    k = size
    part.tube([(x, y, z + t * k) for t in (0, 0.014, 0.035, 0.07, 0.1, 0.07, 0.035)], [r * k for r in (0.05, 0.062, 0.094, 0.108, 0.112, 0.096, 0.05)], "ceramic", 14, caps=False)


def counter_stall(seed, w, mats, goods):
    """A carpenter-built open market counter under sagging patched canvas, with framed back doorway, shelves, hooks and stool.
    Uses `canvas_gold` as primary awning color so placement can swap canvas colors; wares are placed modularly on top."""
    part = Part(f"market_street_counter_{seed}")
    d = 3.7
    h = 2.95
    door_kinds = ["dutch", "curtain", "plank", "curtain"]
    dx, dw = stalls.framed_back(part, w, d, h, seed * 17 + 3, door_kind=door_kinds[seed % 4], vent=True, curtain_mat="canvas_cream" if seed % 2 else "canvas_slate")
    stalls.framed_side(part, -w / 2 + 0.05, 0.14, d - 0.14, h, seed * 19 + 1, open_top=(seed % 2 == 1))
    stalls.framed_side(part, w / 2 - 0.05, 0.14, d - 0.14, h, seed * 19 + 2, open_top=(seed % 3 == 0))
    stalls.interior_fitout(part, w, d, h, seed * 23 + 5, door_x=dx, door_w=dw)
    # Primary canvas is `canvas_gold` (striped with `canvas_cream` on even seeds) so `variant/canvas_*` produces many combinations.
    stripe_mats = ["canvas_gold", "canvas_cream"] if len(mats) > 1 or seed % 2 == 0 else ["canvas_gold"]
    stalls.canvas_awning(
        part, -w / 2 - 0.2, w / 2 + 0.2,
        (d - 0.4, 3.5), (-0.55, 2.45),
        0.34, stripe_mats, seed, scallop=0.1 if len(stripe_mats) > 1 else 0.0, sag=0.065, stripe=0.42,
    )
    stalls.carpenter_counter(part, -w / 2 + 0.12, w / 2 - 0.12, 0.1, 0.86, 0.97, seed * 29)
    for sx in (-1, 1):
        px = sx * (w / 2 - 0.08)
        stalls.iron_post(part, px, 0.1, 2.5, 0.55)
        stalls.knee_brace(part, (px, 0.1, 1.95), (px - sx * 0.55, 0.1, 2.45), 0.06, "stall_frame")
    if seed % 2:
        figure(part, 0.35, 1.75, 0, 0.15, hat=True)
    lantern_arm(part, w / 2 - 0.08, 0.1, 2.05)
    lantern_arm(part, -w / 2 + 0.08, 0.1, 2.05)
    return part.build()


def soup_stall():
    """The soup counter. Its corner at the far end of the lane is the origin, and the counter runs along +X."""
    part = Part("market_street_soup")
    w, d, top = 4.3, 2.5, 0.9
    stalls.carpenter_counter(part, 0.0, w, 0.02, 0.84, top, 99)
    # The main post stands through the counter in an iron shoe with bolted plates.
    px, py = 1.38, 0.62
    part.box((px, py, 1.07), (0.19, 0.19, 1.94), "stall_frame")
    part.box((px, py, top + 0.07), (0.26, 0.26, 0.14), "iron")
    stalls.knee_brace(part, (px, py, 1.55), (px + 0.45, py, 2.05), 0.055, "stall_frame")
    part.box((3.9, py, 1.05), (0.17, 0.17, 1.9), "stall_frame")
    # Curved iron arm holding the lantern over the steaming soup pot.
    part.tube(bezier((px - 0.1, py, 1.44), (px - 0.13, py, 1.86), (px - 0.24, py, 2.02), (px - 0.5, py, 1.98), 10), [0.034 - 0.0008 * i for i in range(11)], "iron", 8)
    part.tube([(px - 0.5, py, 1.94), (px - 0.5, py, 2.03)], 0.048, "iron", 8)
    part.box((px - 0.12, py, 1.42), (0.04, 0.17, 0.3), "iron")
    # The soup pot on its glowing burner (matches POTS[0]).
    x, y = 1.0, 0.33
    k = 0.9
    part.tube([(x, y, top), (x, y, top + 0.018)], 0.285, "iron", 20, smooth=False)
    part.tube([(x, y, top + 0.018), (x, y, top + 0.05)], 0.2, "amber", 20, caps=False)
    for i in range(12):
        a = TAU * i / 12
        part.box((x + math.cos(a) * 0.21, y + math.sin(a) * 0.21, top + 0.034), (0.03, 0.03, 0.034), "iron")
    shape = [(0.05, 0.235), (0.062, 0.25), (0.262, 0.252), (0.27, 0.268), (0.285, 0.268), (0.285, 0.243), (0.2, 0.24)]
    part.tube([(x, y, top + z * k) for z, _ in shape], [r * k for _, r in shape], "pewter", 22, caps=False)
    part.tube([(x, y, top + 0.235 * k), (x, y, top + 0.24 * k)], 0.243 * k, "canvas_gold", 18)
    for s in (-1, 1):
        part.tube(rounded_path([(x + s * dx * k, y + dy, top + 0.21 * k) for dx, dy in ((0.24, -0.05), (0.33, -0.05), (0.33, 0.05), (0.24, 0.05))], 0.04, 3), 0.014, "pewter", 6)
    # Bowls, stacked and single, plus spice tins & wooden ladle.
    for bx, by, n in ((0.16, 0.48, 1), (0.42, 0.38, 1), (1.52, 0.18, 1), (2.2, 0.3, 3), (2.6, 0.5, 2)):
        for i in range(n):
            bowl(part, bx, by, top + 0.035 * i, 0.95)
    part.tube([(0.95, 0.34, top + 0.22), (1.24, 0.44, top + 0.46)], 0.012, "stall_pale", 5)
    # Chalk price slate propped on the right end of the counter.
    part.at(3.25, 0.36, top + 0.16, rz=-0.22, rx=0.25)
    part.box((0, 0, 0), (0.36, 0.024, 0.28), "stall_pale")
    part.box((0, -0.009, 0), (0.3, 0.016, 0.22), "chalk_slate")
    part.box((0, -0.019, 0.04), (0.2, 0.004, 0.012), "cream")
    part.box((-0.02, -0.019, -0.02), (0.16, 0.004, 0.012), "cream")
    part.at()
    # Patched striped hood on carpenter rafters and iron arms.
    stalls.canvas_awning(part, -0.05, w + 0.25, (1.25, 2.95), (-0.14, 2.14), 0.26, ["canvas_gold", "canvas_cream"], 9, scallop=0.08, sag=0.05, stripe=0.28)
    for rx in (0.05, 3.9):
        part.tube(bezier((rx, d - 0.1, 2.0), (rx, d * 0.6, 2.5), (rx, 0.7, 2.4), (rx, -0.04, 1.92), 7), 0.028, "iron", 6)
    # Brick back wall with stone coping, timber side partition with framed doorway, shelves, ladle rack, duckboard & stool.
    wall(part, -1.5, w, 0, 2.75, [], "brick_soot", 0.3, d)
    part.box((w / 2 - 0.75, d + 0.15, 2.81), (w + 1.66, 0.46, 0.13), "stone_dark")
    stalls.framed_side(part, w, 0.5, d - 0.05, 2.6, 98, open_top=False)
    stalls.duckboard(part, 2.2, 1.6, 2.2, 0.75)
    stalls.stool(part, 1.95, 1.65, 0, h=0.49, turn=0.6)
    for z in (1.3, 1.78):
        part.box((w / 2 + 0.65, d - 0.2, z), (w - 1.9, 0.32, 0.045), "stall_pale")
        for bx in (1.7, 2.8, 3.8):
            stalls.knee_brace(part, (bx, d - 0.04, z - 0.2), (bx, d - 0.34, z - 0.02), 0.03, "stall_frame")
        for i in range(6):
            if i == 3:
                continue
            sx = 1.65 + i * 0.38
            part.tube([(sx, d - 0.2, z + 0.025), (sx, d - 0.2, z + 0.22 + 0.06 * (i % 3))], [0.085, 0.065], ["coral", "ceramic", "brass", "glaze", "glass_green", "copper_worn"][i % 6], 8)
    # Hanging iron ladle rack & herb bundles above the top shelf.
    part.tube([(1.5, d - 0.2, 2.22), (3.9, d - 0.2, 2.22)], 0.014, "iron", 5)
    for hx in (1.85, 2.25, 2.65, 3.25):
        part.tube([(hx, d - 0.2, 2.22), (hx, d - 0.2, 1.92)], 0.009, "pewter", 5)
        part.blob((hx, d - 0.2, 1.9), (0.045, 0.03, 0.045), "pewter" if hx < 2.8 else "greens", rings=3, sides=5)
    figure(part, 2.6, 1.5, 0, 0.3, hat=True)
    stalls.barrel(part, w + 0.5, 0.45, lid=False, tilt_lid=True)
    return part.build()


def lantern():
    """A brass and iron lantern with six panes. It hangs from the origin and is 0.5 m tall."""
    part = Part("market_street_lantern")
    part.tube([(0, 0, 0), (0, 0, -0.06)], 0.012, "iron", 6)
    ring = [(0.03 * math.cos(TAU * i / 12), 0, -0.05 + 0.03 * math.sin(TAU * i / 12)) for i in range(13)]
    part.tube(ring, 0.007, "iron", 6, caps=False)
    part.tube([(0, 0, -0.08), (0, 0, -0.12), (0, 0, -0.13), (0, 0, -0.2), (0, 0, -0.215)], [0.025, 0.03, 0.07, 0.15, 0.155], "iron", 6, smooth=False)
    # Frosted panes. The glow of the flame behind them is drawn with the air.
    part.tube([(0, 0, -0.215), (0, 0, -0.44)], [0.128, 0.095], "amber", 6, smooth=False, caps=False)
    for i in range(6):
        a = TAU * i / 6
        # The panes lie between the same six corners.
        part.beam((0.135 * math.cos(a), 0.135 * math.sin(a), -0.21), (0.1 * math.cos(a), 0.1 * math.sin(a), -0.45), 0.016, "brass")
    for z, r in ((-0.27, 0.127), (-0.44, 0.105)):
        part.tube([(0, 0, z - 0.008), (0, 0, z + 0.008)], r, "brass", 6, smooth=False, caps=False)
    part.tube([(0, 0, -0.44), (0, 0, -0.47), (0, 0, -0.49), (0, 0, -0.52)], [0.105, 0.09, 0.035, 0.012], "iron", 6, smooth=False)
    return part.build()


# ---------------------------------------------------------------- iron things
def walk():
    """The service walk, 10.2 m long along +X and 1.4 m wide, with a riveted rail on both sides. Its floor is at z = 0.
    The rail at +Y stops short, where the stair begins."""
    part = Part("market_street_walk")
    whole = 10.2
    part.box((whole / 2, 0, -0.03), (whole, 1.4, 0.06), "grating")
    for s, length in ((-1, whole), (1, whole - 1.7)):
        y = s * 0.74
        part.box((length / 2, y, -0.12), (length, 0.1, 0.3), "iron")
        part.box((length / 2, y, 1.08), (length, 0.1, 0.07), "iron")
        part.box((length / 2, y, 1.03), (length, 0.05, 0.08), "iron")
        part.box((length / 2, y, 0.14), (length, 0.05, 0.05), "iron")
        for i in range(round(length / 0.17) + 1):
            part.box((i * 0.17, y, 0.58), (0.026, 0.026, 0.9), "iron")
        for i in range(round(length / 1.2) + 1):
            part.box((i * 1.2, y, 0.52), (0.07, 0.07, 1.08), "iron")
        for i in range(round(length / 0.3)):
            part.blob((0.15 + i * 0.3, y, 1.117), (0.02, 0.02, 0.011), "zinc", rings=4, sides=8)
    for i in range(5):
        part.box((0.4 + i * 2.2, 0, -0.2), (0.12, 1.5, 0.16), "iron")
    return part.build()


def girder():
    """6 m of the bridge along +Y, over `rail-bay`: riveted plates at both sides and a rail along the edge. The rail head is at z = 0."""
    part = Part("market_street_girder")
    for s in (-1, 1):
        x = s * 1.62
        part.box((x, 0, -1.0), (0.05, 6.1, 1.75), "night")
        for z, w in ((-0.1, 0.4), (-1.9, 0.44)):
            part.box((x, 0, z), (w, 6.1, 0.09), "steel")
        for z in (-0.2, -1.78):
            part.box((x + s * 0.06, 0, z), (0.14, 6.1, 0.16), "steel")
            for i in range(20):
                part.box((x + s * 0.135, -2.85 + i * 0.3, z), (0.04, 0.055, 0.055), "iron")
        for i in range(4):
            y = -2.25 + i * 1.5
            part.box((x + s * 0.1, y, -1.0), (0.22, 0.12, 1.6), "steel")
        for i in range(8):
            y = -3 + i * 0.75
            for a, b in ((-1.68, -0.28), (-0.28, -1.68)):
                part.beam((x + s * 0.08, y, a), (x + s * 0.08, y + 0.75, b), 0.07, "steel")
        for z in (0.55, 1.0):
            part.tube([(x + s * 0.1, -3.05, z), (x + s * 0.1, 3.05, z)], 0.028, "iron", 6)
        for i in range(4):
            part.box((x + s * 0.1, -2.25 + i * 1.5, 0.45), (0.06, 0.06, 1.12), "iron")
    for y in (-1.5, 1.5):
        part.box((0, y, -1.72), (3.2, 0.16, 0.2), "iron")
    return part.build()


def pier():
    """A stone pier under the bridge. Its top is at z = 0 and it goes 8.8 m down."""
    part = Part("market_street_pier")
    rng = random.Random(4)
    part.box((0, 0, -0.22), (4.5, 3.0, 0.44), "ashlar_wet")
    part.box((0, 0, -0.62), (4.0, 2.6, 0.36), "ashlar_wet")
    z = -0.8
    while z > -8.9:
        h = rng.uniform(0.6, 0.78)
        k = rng.uniform(-0.03, 0.03)
        part.box((k, -k, z - h / 2), (3.3 + k, 2.1 - k, h - 0.035), "ashlar_wet")
        part.box((0, 0, z - h / 2), (3.2, 2.0, h), "stone_dark")
        z -= h
    part.box((0, 0, -8.4), (3.9, 2.6, 1.0), "ashlar_wet")
    return part.build()


def drain():
    """A round cast drain in the paving."""
    part = Part("market_street_drain")
    part.tube([(0, 0, 0), (0, 0, 0.02)], [0.31, 0.3], "iron", 28, smooth=False)
    for i in range(16):
        a = TAU * i / 16
        c, s = math.cos(a), math.sin(a)
        part.at(c * 0.18, s * 0.18, 0.021, rz=a)
        part.box((0, 0, 0), (0.17, 0.028, 0.006), "night")
        part.at()
    part.tube([(0, 0, 0.02), (0, 0, 0.026)], 0.06, "iron", 14, smooth=False)
    return part.build()


def barrels():
    part = Part("market_street_barrels")
    stalls.barrel(part, 0, 0)
    stalls.barrel(part, 0.75, 0.2, lid=False, h=0.78, tilt_lid=True)
    stalls.crate_box(part, 0.3, 0.95, 0, 1.0, 0.7, 0.5, turn=0.2, mat="stall_wood")
    stalls.crate_box(part, 0.35, 0.95, 0.5, 0.8, 0.6, 0.34, turn=-0.1, mat="stall_pale", liner="paper_wrap")
    stalls.heap_fruit(part, 0.35, 0.95, 0.5, 0.8, 0.6, 0.34, ["orange", "orange", "citrus_lemon", "canvas_gold"], 401, radius=(0.046, 0.064), turn=-0.1, gap_side=1)
    return part.build()


def walker(seed):
    """Someone on their way home under an umbrella."""
    part = Part(f"market_street_walker_{seed}")
    coat = ["jacket", "canvas_moss", "timber"][seed]
    for s in (-1, 1):
        part.tube([(s * 0.09, s * 0.16, 0.03), (s * 0.09, s * 0.06, 0.5)], [0.05, 0.07], "ink", 8)
        part.blob((s * 0.09, s * 0.16 - 0.05, 0.045), (0.05, 0.12, 0.045), "ink", rings=5, sides=8)
    part.tube([(0, 0, 0.42), (0, 0, 0.75), (0, 0, 1.05), (0, 0, 1.38), (0, 0, 1.48)], [0.25, 0.2, 0.17, 0.2, 0.09], coat, 12)
    part.tube([(0.2, 0, 1.36), (0.24, -0.1, 1.1), (0.13, -0.24, 1.18)], [0.07, 0.06, 0.045], coat, 8)
    part.tube([(-0.2, 0, 1.36), (-0.25, 0.02, 1.08), (-0.23, -0.05, 0.84)], [0.07, 0.06, 0.045], coat, 8)
    part.blob((0, -0.01, 1.62), (0.1, 0.12, 0.14), "skin_dark" if seed == 1 else "skin", rings=8, sides=10)
    part.blob((0, 0.02, 1.66), (0.115, 0.125, 0.12), "ink", rings=7, sides=10)
    part.tube([(0.12, -0.24, 1.12), (0.08, -0.12, 2.12)], 0.012, "iron", 6)
    ribs = 8
    for i in range(ribs):
        a, b = TAU * i / ribs, TAU * (i + 1) / ribs
        rim = lambda t, r, z: (0.08 + math.cos(t) * r, -0.1 + math.sin(t) * r, z)
        part.add([rim(a, 0.58, 1.84), rim(b, 0.58, 1.84), rim(b, 0.36, 2.04), rim(a, 0.36, 2.04), (0.08, -0.1, 2.12)], [(0, 1, 2, 3), (3, 2, 4)], "night")
    return part.build()


DECK = 35.15  # how high over the street the footbridges meet the houses
MODELS = {
    "market-street-arches": workshop_arches,
    "market-street-works": workshop_tower,
    "market-street-pottery": pottery,
    "market-street-house-a": partial(house, "market_street_house_a", 22, 24, 11, "gables"),
    "market-street-house-b": partial(house, "market_street_house_b", 23, 41, 7, "flat", doors=[(-2.7, DECK)]),
    "market-street-house-c": partial(house, "market_street_house_c", 18, 14.5, 23, "saw", ground="shops", lit=0.4),
    "market-street-house-d": partial(house, "market_street_house_d", 21, 26, 31, "gable"),
    "market-street-house-e": partial(house, "market_street_house_e", 24, 19.5, 40, "flat", ground="shops"),
    "market-street-house-f": partial(house, "market_street_house_f", 23, 40, 52, "flat", doors=[(1.8, DECK)], lit=0.24),
    "market-street-house-g": partial(house, "market_street_house_g", 22, 21, 63, "saw"),
    "market-street-cottage-a": partial(cottage, 1, 11, 4.4, 7),
    "market-street-cottage-b": partial(cottage, 2, 9, 6.6, 7.5),
    "market-street-cottage-c": partial(cottage, 3, 13, 5.0, 8),
    "market-street-cottage-d": partial(cottage, 4, 12, 7.6, 9, 3),
    "market-street-main": main_length,
    "market-street-rise": main_rise,
    "market-street-socket-up": partial(main_in, -1),
    "market-street-socket-down": partial(main_in, 1),
    "market-street-fruit": partial(fruit_stall, False),
    "market-street-grocer": partial(fruit_stall, True),
    "market-street-shuttered-a": partial(shuttered, 5, 4.8, "canvas_wine"),
    "market-street-shuttered-b": partial(shuttered, 6, 5.6, "canvas_red"),
    "market-street-shuttered-c": partial(shuttered, 7, 4.8, "canvas_wine", 1.8),
    "market-street-booth-a": partial(timber_booth, 3, 4.6, 2.7, True),
    "market-street-booth-b": partial(timber_booth, 4, 3.4, 2.5, False),
    "market-street-booth-c": partial(timber_booth, 9, 5.4, 2.9, True),
    "market-street-booth-d": partial(timber_booth, 12, 3.0, 4.3, True, 1.0),
    "market-street-awning-shop": awning_shop,
    "market-street-kitchen": kitchen,
    "market-street-counter-a": partial(counter_stall, 21, 5.0, ["canvas_moss"], ["bread", "pot", "apple"]),
    "market-street-counter-b": partial(counter_stall, 22, 5.6, ["canvas_wine", "canvas_wine", "canvas_cream"], ["orange", "apple", "greens", "bread"]),
    "market-street-counter-c": partial(counter_stall, 23, 4.2, ["canvas_gold"], ["pot", "bread"]),
    "market-street-counter-d": partial(counter_stall, 26, 4.8, ["canvas_red"], ["greens", "orange", "pot"]),
    "market-street-soup": soup_stall,
    "market-street-lantern": lantern,
    "market-street-walk": walk,
    "market-street-girder": girder,
    "market-street-pier": pier,
    "market-street-drain": drain,
    "market-street-barrels": barrels,
    "market-street-ware-citrus": stalls.ware_citrus,
    "market-street-ware-greens": stalls.ware_greens,
    "market-street-ware-fish": stalls.ware_fish,
    "market-street-ware-bread": stalls.ware_bread,
    "market-street-ware-glass": stalls.ware_glass,
    "market-street-ware-fittings": stalls.ware_fittings,
    "market-street-ware-rope": stalls.ware_rope,
    "market-street-ware-tea": stalls.ware_tea,
    "market-street-ware-tools": stalls.ware_tools,
    "market-street-ware-cloth": stalls.ware_cloth,
    "market-street-ware-scale": stalls.ware_scale,
    "market-street-ware-cashbox": stalls.ware_cashbox,
    "market-street-ware-apron": stalls.ware_apron,
    "market-street-ware-shelf-food": stalls.ware_shelf_food,
    "market-street-ware-shelf-steam": stalls.ware_shelf_steam,
    "market-street-clutter-crates-food": partial(stalls.clutter_crates, "food"),
    "market-street-clutter-crates-steam": partial(stalls.clutter_crates, "steam"),
    "market-street-handcart": stalls.clutter_handcart,
    "market-street-tarp": stalls.clutter_tarp,
    "market-street-peelings": stalls.clutter_peelings,
    **{f"market-street-walker-{i}": partial(walker, i) for i in range(3)},
}
