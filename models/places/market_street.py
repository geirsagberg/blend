"""Market street: dark workshops, stalls that all differ, one great steam main and the railway bridge across.

Everything faces -Y. The numbers that make things solid stand in `game/places/market-street/market-street.ts` and have to match."""

import math
import random
from functools import partial

from kit import PALETTE, Part, bezier, rounded_path
from mathutils import Vector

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
    part.box((x, 0.28, z + h * 0.42), (w, 0.08, h * 0.84), "timber")
    part.box((x, 0.3, z + h * 0.92), (w, 0.02, h * 0.16), "amber" if lit else "night")
    part.box((x, 0.22, z + h * 0.84), (w, 0.12, 0.08), "iron")
    for s in (-1, 1):
        part.box((x + s * (w / 2 + 0.12), -0.04, z + h / 2), (0.24, 0.3, h), "stone_dark")
    part.box((x, -0.06, z + h + 0.14), (w + 0.7, 0.36, 0.28), "stone_dark")
    part.box((x + w * 0.36, 0.22, z + 1.05), (0.05, 0.08, 0.2), "brass")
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
    part.box((0, -0.06, 0.45), (w, 0.36, 0.9), "stone_dark")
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
    part.box((0, -0.08, 0.5), (w, 0.4, 1.0), "stone_dark")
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
    for z, high, out in ((7.7, 0.4, 0.36), (7.35, 0.24, 0.2), (0.4, 0.8, 0.2)):
        course(part, w, z, high, out)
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
    part.box((0, -0.06, 0.4), (w, 0.34, 0.8), "stone_dark")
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
def canvas(part, x0, x1, back, front, drop, mats, seed, scallop=0.0, belly=0.07, stripe=0.36):
    """Wet canvas from a bar at `back` (y, z) down to one at `front`, with a hem that hangs over it. It sags between its ribs, heavy folds run down it, and its lengths are sewn together."""
    rng = random.Random(seed)
    w = x1 - x0
    ribs = max(2, round(w / 1.6))
    nx, ny = round(w / (stripe / 8 if scallop else 0.08)), 14
    # Broad folds first, and then sharp ones between them.
    folds = [(rng.uniform(0, w), rng.uniform(-0.6, 0.6), rng.uniform(0.12, 0.26), rng.uniform(-0.03, 0.07)) for _ in range(round(w * 1.3))]
    folds += [(rng.uniform(0, w), rng.uniform(-0.8, 0.8), rng.uniform(0.04, 0.07), rng.uniform(-0.028, 0.018)) for _ in range(round(w * 1.6))]
    phase = [rng.uniform(0, TAU) for _ in range(4)]

    def spot(x, t):
        u = x / w
        sag = 1.35 * belly * math.sin(math.pi * u * ribs) ** 2 * math.sin(math.pi * min(1, t * 1.05)) ** 0.7
        fold = sum(high * math.exp(-(((x - at - lean * t) / wide) ** 2)) for at, lean, wide, high in folds) * (0.35 + 0.65 * t)
        # Water has pulled it down in slack bands across.
        slack = 0.01 * math.sin(t * 21 + 1.6 * math.sin(x * 1.3 + phase[1]) + phase[2]) * math.sin(math.pi * t)
        return (x0 + x, back[0] + (front[0] - back[0]) * t, back[1] + (front[1] - back[1]) * t - 0.05 * math.sin(math.pi * t) - sag - fold + slack)

    verts, faces, colors = [], [], []
    for j in range(ny + 1):
        verts += [spot(w * i / nx, j / ny) for i in range(nx + 1)]
    hem = 5
    for j in range(1, hem + 1):
        t = j / hem
        for i in range(nx + 1):
            x = w * i / nx
            wave = (math.sin(x * 5.2 + phase[2]) * 0.12 + math.sin(x * 13 + phase[3]) * 0.07) * drop * t
            cut = scallop * abs(math.sin(math.pi * x / stripe)) ** 0.6 * t if scallop else (0.05 * math.sin(x * 2.1 + phase[1]) + 0.025 * math.sin(x * 7 + phase[0])) * t
            verts.append((x0 + x, front[0] - 0.07 * math.sin(math.pi * t / 2) + wave, verts[ny * (nx + 1) + i][2] - (drop - scallop) * t - cut))
    cols = nx + 1
    for j in range(ny + hem):
        for i in range(nx):
            a = j * cols + i
            faces.append((a, a + 1, a + cols + 1, a + cols))
            colors.append(mats[int((i + 0.5) / nx * w / stripe) % len(mats)])
    part.add(verts, faces, colors, True)
    # A seam stands up where two lengths meet, and one runs along the hem.
    for k in range(1, max(2, round(w / 1.15))):
        x = w * k / max(2, round(w / 1.15))
        part.tube([Vector(spot(x, j / 14)) + Vector((0, 0, 0.004)) for j in range(15)], 0.012, mats[int(x / stripe) % len(mats)], 3, caps=False)
    part.tube([Vector(spot(w * i / nx, 1)) + Vector((0, -0.004, 0.004)) for i in range(0, nx + 1, 2)], 0.012, mats[0], 3, caps=False)
    # The bars and ribs lie under the cloth.
    for (y, z), low in ((back, -0.02), (front, 0.16)):
        part.tube([(x0 + 0.03, y + low * 0.6, z - low), (x1 - 0.03, y + low * 0.6, z - low)], 0.03, "iron", 8)
    for i in range(ribs + 1):
        x = x0 + w * i / ribs
        part.tube([(x, back[0], back[1] - 0.12), (x, (back[0] + front[0]) / 2, (back[1] + front[1]) / 2 - 0.26), (x, front[0] + 0.08, front[1] - 0.16)], 0.022, "iron", 6)


def post(part, x, y, top, arm=0.0, thick=1.0):
    """A cast-iron post on a block, with a curved brace towards the front."""
    k = thick
    part.box((x, y, 0.18 * k), (0.32 * k, 0.32 * k, 0.36 * k), "iron")
    part.tube([(x, y, z) for z in (0.36 * k, 0.42 * k, 0.8 * k, 0.86 * k, 0.92 * k, top)], [r * k for r in (0.13, 0.1, 0.1, 0.13, 0.08, 0.075)], "iron", 10, smooth=False)
    part.tube([(x, y, top - 0.5 * k), (x, y, top - 0.42 * k)], 0.11 * k, "iron", 10, smooth=False)
    if arm:
        part.tube(bezier((x, y, top - 0.75 * k), (x, y - arm * 0.15, top - 0.35 * k), (x, y - arm * 0.5, top - 0.18), (x, y - arm, top - 0.12), 8), 0.035 * k, "iron", 6)


def crate(part, x, y, z, w, d, h, fruit, seed, turn=0.0):
    """A slatted crate, heaped with what it sells."""
    rng = random.Random(seed)
    part.at(x, y, z, rz=turn)
    boards = "wood" if fruit else "oak"
    rows = max(2, round(h / (0.16 if fruit else 0.3)))
    for k in range(rows):
        for s in (-1, 1):
            part.box((0, s * d / 2, (k + 0.5) * h / rows), (w, 0.03, h / rows - 0.02), boards)
            part.box((s * w / 2, 0, (k + 0.5) * h / rows), (0.03, d, h / rows - 0.02), boards)
    for sx in (-1, 1):
        for sy in (-1, 1):
            part.box((sx * (w / 2 - 0.02), sy * (d / 2 - 0.02), h / 2), (0.1, 0.1, h + 0.02), boards)
    part.box((0, 0, h - 0.14), (w - 0.04, d - 0.04, 0.04), "timber")
    if fruit == "greens":
        for i in range(round(w * d * 26)):
            part.blob((rng.uniform(-0.42, 0.42) * w, rng.uniform(-0.4, 0.4) * d, h + rng.uniform(-0.03, 0.14)), (0.12, 0.12, 0.09), "greens", 0.9, 3.0, seed + i, 4, 6, smooth=False)
    elif fruit:
        step = 0.13 if fruit != "bread" else 0.2
        for i in range(int(w / step)):
            for j in range(int(d / step)):
                px, py = (i + 0.5) * step - w / 2 + rng.uniform(-0.02, 0.05), (j + 0.5) * step - d / 2 + rng.uniform(-0.02, 0.05)
                heap = 0.13 * math.cos(px / w * 2.6) * math.cos(py / d * 2.6)
                r = 0.068 if fruit != "bread" else 0.11
                part.blob((px, py, h - 0.06 + heap + rng.uniform(-0.01, 0.03)), (r, r, r * 0.92), rng.choice(FRUIT[fruit]), rings=4, sides=6)
    part.at()


FRUIT = {"orange": ["orange", "orange", "canvas_gold"], "apple": ["apple", "apple", "canvas_red", "orange"], "bread": ["canvas_gold", "wood"]}


def barrel(part, x, y, z=0.0, r=0.32, h=0.86, lid=True):
    shape = [(0, 0.82), (0.2, 0.95), (0.5, 1.0), (0.8, 0.95), (1, 0.82)]
    part.tube([(x, y, z + t * h) for t, _ in shape], [r * k for _, k in shape], "wood", 16, caps=False)
    for t, k in ((0.06, 0.88), (0.26, 0.985), (0.74, 0.985), (0.94, 0.88)):
        part.tube([(x, y, z + t * h - 0.03), (x, y, z + t * h + 0.03)], r * k + 0.012, "iron", 16, smooth=False, caps=False)
    part.tube([(x, y, z + h - 0.06), (x, y, z + h - 0.04)], r * 0.82, "wood" if lid else "night", 16)


def planks(part, x, y, z, w, h, d, mat="timber"):
    """A wall of boards with battens over some of the joints."""
    part.box((x, y, z + h / 2), (w, d, h), mat)
    along = w > d
    count = round((w if along else d) / 0.62)
    for i in range(count + 1):
        k = (i / count - 0.5) * (w if along else d)
        part.box((x + (k if along else 0), y + (0 if along else k), z + h / 2), (0.07 if along else w + 0.05, d + 0.05 if along else 0.07, h), mat)


def booth(part, w, d, h=2.75, sides=(True, True)):
    """The back and the sides of a stall. The front is at y = 0."""
    planks(part, 0, d - 0.06, 0, w, h, 0.1)
    for s, there in zip((-1, 1), sides):
        if there:
            planks(part, s * (w / 2 - 0.05), d / 2 + 0.3, 0, 0.1, h - 0.3, d - 0.7)
    for s in (-1, 1):
        part.box((s * (w / 2 - 0.09), d - 0.14, h / 2 + 0.2), (0.2, 0.2, h + 0.4), "timber")


def slates(part, w, d, low, high, over=0.35):
    """A lean-to roof that falls towards the front, with a ridge of lead."""
    a, b = (-over, low), (d + 0.15, high)
    part.add([(-w / 2 - 0.2, a[0], a[1]), (w / 2 + 0.2, a[0], a[1]), (w / 2 + 0.2, b[0], b[1]), (-w / 2 - 0.2, b[0], b[1]), (-w / 2 - 0.2, a[0], a[1] - 0.09), (w / 2 + 0.2, a[0], a[1] - 0.09), (w / 2 + 0.2, b[0], b[1] - 0.09), (-w / 2 - 0.2, b[0], b[1] - 0.09)], [(0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (3, 2, 6, 7), (0, 3, 7, 4)], "shingle")
    for i in range(5):
        t = (i + 0.5) / 5
        y, z = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
        part.box((0, y, z + 0.015), (w + 0.42, 0.035, 0.03), "iron")
    part.box((0, b[0], b[1] + 0.03), (w + 0.5, 0.2, 0.08), "zinc")
    part.tube([(-w / 2 - 0.3, a[0] - 0.05, a[1] - 0.06), (w / 2 + 0.3, a[0] - 0.05, a[1] - 0.06)], 0.06, "iron", 8)


def lantern_arm(part, x, y, z, out=0.55):
    """An iron arm from a post at (x, y) that holds a lantern `out` in front. The lantern itself hangs at z - 0.1."""
    part.tube(bezier((x, y - 0.08, z - 0.35), (x, y - 0.12, z + 0.05), (x, y - out * 0.6, z + 0.12), (x, y - out, z), 8), 0.028, "iron", 6)
    part.box((x, y - 0.08, z - 0.38), (0.12, 0.05, 0.3), "iron")


def fruit_stall(tall):
    """Gold canvas over crates of greens and oranges: 7.6 m wide and high by the service walk, 5.8 m wide and low elsewhere."""
    part = Part("market_street_grocer" if tall else "market_street_fruit")
    w, d = 7.6 if tall else 5.8, 3.6
    down = 0 if tall else 2.25
    booth(part, w, d, 5.6 - down)
    canvas(part, -w / 2, w / 2, (d - 0.9, 6.8 - down * 1.25), (-0.6, 4.95 - down), 0.5, ["canvas_gold"], 2, belly=0.3 if tall else 0.14)
    planks(part, 0, d - 0.5, 5.4 - down, w, 1.3 - down * 0.25, 0.1)
    thick = 1.45 if tall else 1
    for x in (-3.7, -1.3, 1.5) if tall else (-2.8, 0.1, 2.8):
        post(part, x, 0.0, 4.86 - down, 0.55, thick)
        if tall:
            part.beam((x, 0, 4.0), (x + 0.75, 0, 4.8), 0.08, "iron")
    base = 1.0 if tall else 0.5
    move = 0 if tall else -1.45
    for x, y, ww, dd, h in ((0.25, 0.75, 1.9, 1.25, 1.25), (2.75, 0.7, 1.7, 1.2, 1.3), (-2.6, 0.75, 1.8, 1.25, 1.2)):
        if tall or x > 0:
            crate(part, x + move, y, 0, ww, dd, h * base, None, int(x * 10 + 40), 0.03 * math.sin(x * 5))
    for x, y, z, ww, dd, fruit in (
        (-0.2, 0.45, 1.22, 0.85, 0.62, "greens"), (0.72, 0.42, 1.22, 0.85, 0.6, "orange"), (-0.15, 1.1, 1.42, 0.9, 0.62, "orange"), (0.75, 1.1, 1.42, 0.8, 0.6, "greens"),
        (2.35, 0.42, 1.27, 0.75, 0.6, "apple"), (3.15, 0.45, 1.27, 0.78, 0.62, "orange"), (2.4, 1.05, 1.47, 0.8, 0.6, "orange"), (3.2, 1.05, 1.47, 0.7, 0.6, "apple"),
        (-3.0, 0.45, 1.17, 0.85, 0.62, "apple"), (-2.1, 0.45, 1.17, 0.8, 0.6, "greens"), (-2.6, 1.1, 1.37, 1.5, 0.6, "orange")):
        if tall or x > -1:
            crate(part, x + move, y, z * base, ww, dd, 0.24, fruit, int(x * 17 + y * 40), 0.05 * math.sin(x * 9))
    if tall:
        for x in (1.5, -3.7):
            lantern_arm(part, x + 0.12, -0.02, 3.72, 0.62)
    else:
        lantern_arm(part, -2.7, 0, 2.05)
        lantern_arm(part, 2.7, 0, 2.05)
    return part.build()


def shuttered(seed, w, mat, up=0.0):
    """A stall that has closed for the night, with its shutter down under wet canvas."""
    part = Part(f"market_street_shuttered_{seed}")
    d = 3.8
    booth(part, w, d, 2.8 + up)
    canvas(part, -w / 2 - 0.2, w / 2 + 0.2, (d * 0.62, 3.45 + up * 1.5), (-0.85, 2.5 + up), 0.4, [mat], seed, belly=0.12)
    planks(part, -w / 2 + 0.45, 0.35, 0, 0.9, 2.7 + up, 0.12)
    planks(part, w / 2 - 0.35, 0.35, 0, 0.7, 2.7 + up, 0.12)
    shutter(part, 0.1, 1.28 + up / 2, w - 1.75, 2.4 + up, y=0.3)
    part.box((0.1, 0.28, 2.62 + up), (w - 1.4, 0.24, 0.3), "timber")
    part.box((0.1, 0.2, 0.05), (w - 1.6, 0.3, 0.1), "stone_dark")
    post(part, w / 2 - 0.05, 0.0, 2.6 + up, 0.6)
    post(part, -w / 2 + 0.05, 0.0, 2.6 + up, 0.6)
    slates(part, w, d, 2.75 + up * 1.4, 3.4 + up * 1.5, -d * 0.6)
    lantern_arm(part, -w / 2 + 0.05, 0.0, 2.15 + up * 0.6)
    if seed % 2:
        barrel(part, w / 2 + 0.55, -0.15)
    return part.build()


def timber_booth(seed, w, h, lit, up=0.0):
    """A small shop of black boards under slates, with one window. `up` raises the window."""
    rng = random.Random(seed)
    part = Part(f"market_street_booth_{seed}")
    d = 3.6
    booth(part, w, d, h)
    ww, hh = w * rng.uniform(0.3, 0.42), rng.uniform(1.1, 1.4)
    x = -rng.uniform(0.04, 0.2) * w
    c = 1.65 + up
    lit_pane(part, x, 0.2, c, ww, hh) if lit else part.box((x, 0.2, c), (ww, 0.03, hh), "night")
    bars(part, x, c, ww, hh, 4, 3, y=0.12, mat="timber")
    left, right = x - ww / 2, x + ww / 2
    planks(part, (left - w / 2) / 2, 0.14, 0, left + w / 2, h, 0.12)
    planks(part, (right + w / 2) / 2, 0.14, 0, w / 2 - right, h, 0.12)
    planks(part, x, 0.14, 0, ww, c - hh / 2, 0.12)
    part.box((x, 0.14, (c + hh / 2 + h) / 2), (ww, 0.12, h - c - hh / 2), "timber")
    part.box((x, 0.0, c - hh / 2 - 0.05), (ww + 0.3, 0.34, 0.1), "timber")
    part.box((x, 0.04, c + hh / 2 + 0.05), (ww + 0.2, 0.16, 0.1), "timber")
    part.box((w * 0.36, 0.05, 1.02), (0.9, 0.1, 2.04), "timber")
    part.box((w * 0.36 + 0.3, -0.03, 1.0), (0.05, 0.08, 0.18), "brass")
    slates(part, w, d, h, h + 0.95, 0.45)
    if seed % 3 == 0:
        part.tube([(w * 0.3, d * 0.6, h), (w * 0.3, d * 0.6, h + 1.9)], 0.12, "iron", 10)
        part.tube([(w * 0.3, d * 0.6, h + 1.9), (w * 0.3, d * 0.6, h + 2.1)], [0.22, 0.05], "iron", 10)
    lantern_arm(part, -w * 0.47, 0.08, 2.1 + up)
    return part.build()


def awning_shop():
    """A shop on the corner by the service walk, shut under steep wine-red canvas. A lamp burns behind the window in its end."""
    part = Part("market_street_awning_shop")
    w, d = 3.5, 3.4
    booth(part, w, d, 4.6)
    canvas(part, -w / 2 - 0.1, w / 2 + 0.1, (0.75, 5.35), (-0.6, 4.2), 0.62, ["canvas_wine"], 31, belly=0.22)
    slates(part, w, d, 4.3, 5.3, -0.7)
    shutter(part, 0, 1.75, w - 1.0, 3.2, y=0.3)
    for s in (-1, 1):
        planks(part, s * (w / 2 - 0.26), 0.35, 0, 0.5, 4.2, 0.12)
        post(part, s * (w / 2 - 0.02), -0.05, 4.15, 0.5, 1.3)
    part.at(w / 2 + 0.03, 1.55, 0, rz=math.pi / 2)
    lit_pane(part, 0, 0.0, 2.3, 1.9, 2.4)
    bars(part, 0, 2.3, 1.9, 2.4, 5, 4, y=-0.05, mat="timber")
    part.box((0, -0.06, 1.05), (2.1, 0.2, 0.1), "timber")
    part.box((0, -0.06, 3.55), (2.1, 0.2, 0.1), "timber")
    part.at()
    return part.build()


def kitchen():
    """A cook shop under worn stripes, with a long counter and a kettle on the boil."""
    part = Part("market_street_kitchen")
    w, d, top = 6.6, 3.2, 1.3
    booth(part, w, d, 4.5, (True, False))
    canvas(part, -w / 2 - 0.1, w / 2 + 0.1, (d - 1.5, 5.25), (-0.55, 4.15), 0.5, ["canvas_gold", "canvas_cream"], 37, scallop=0.14, belly=0.1, stripe=0.4)
    slates(part, w, d, 4.7, 5.2, -1.6)
    planks(part, 0, 0.22, 0, w - 0.2, top - 0.1, 0.12)
    for s in (-1, 1):
        planks(part, s * (w / 2 - 0.15), 0.6, 0, 0.12, top - 0.1, 0.8)
        post(part, s * (w / 2 - 0.02), 0.02, 4.08, 0.45, 1.3)
        lantern_arm(part, s * (w / 2 - 0.02), -0.04, 3.15, 0.6)
    for y in (0.16, 0.44, 0.72, 1.0):
        part.box((0, y, top - 0.05), (w - 0.1, 0.27, 0.1), "oak")
    for x, r, tall in ((1.95, 0.42, 0.42), (-1.2, 0.3, 0.32)):
        part.tube([(x, 0.55, top), (x, 0.55, top + 0.06)], r * 0.9, "hearth", 20)
        part.tube([(x, 0.55, top + z) for z in (0.06, 0.1, tall - 0.03, tall, tall)], [r * 0.94, r, r, r * 1.07, r * 0.94], "pewter", 26, caps=False)
        part.tube([(x, 0.55, top + tall - 0.08), (x, 0.55, top + tall - 0.07)], r * 0.95, "canvas_gold", 22)
    for x, y in ((2.75, 0.3), (2.95, 0.62), (1.2, 0.3), (0.85, 0.5), (0.45, 0.28)):
        bowl(part, x, y, top, 1.5)
    for z in (1.9, 2.6, 3.3):
        part.box((0, d - 0.35, z), (w - 0.5, 0.42, 0.06), "timber")
        for i in range(11):
            r = 0.12 + 0.05 * (i * 7 % 3)
            part.tube([(-2.8 + i * 0.55, d - 0.35, z + 0.03), (-2.8 + i * 0.55, d - 0.35, z + 0.22 + 0.08 * (i * 5 % 4)), (-2.8 + i * 0.55, d - 0.35, z + 0.32 + 0.08 * (i * 5 % 4))], [r, r, r * 0.5], ["coral", "ceramic", "brass", "glaze"][(i * 3 + round(z)) % 4], 10)
    figure(part, 0.5, 1.7, 0, 0.2, hat=True, size=1.1)
    barrel(part, w / 2 + 0.5, 0.2, r=0.42, h=1.15, lid=False)
    return part.build()


def bowl(part, x, y, z, size=1.0):
    """A glazed soup bowl on its foot."""
    k = size
    part.tube([(x, y, z + t * k) for t in (0, 0.012, 0.014, 0.03, 0.06, 0.098, 0.1, 0.07, 0.035)], [r * k for r in (0.05, 0.052, 0.062, 0.092, 0.106, 0.112, 0.107, 0.095, 0.05)], "ceramic", 24, caps=False)


def counter_stall(seed, w, mats, goods):
    """An open counter under canvas, with shelves behind."""
    rng = random.Random(seed)
    part = Part(f"market_street_counter_{seed}")
    d = 3.7
    booth(part, w, d, sides=(seed % 2 == 0, True))
    canvas(part, -w / 2 - 0.2, w / 2 + 0.2, (d - 0.4, 3.5), (-0.55, 2.45), 0.36, mats, seed, scallop=0.12 if len(mats) > 1 else 0, belly=0.1)
    planks(part, 0, 0.42, 0, w - 0.3, 0.86, 0.1)
    part.box((0, 0.68, 0.92), (w - 0.1, 0.86, 0.1), "oak")
    for x in (-w / 2 + 0.08, w / 2 - 0.08):
        post(part, x, 0.1, 2.5, 0.55)
    for z in (1.25, 1.8, 2.35):
        part.box((0, d - 0.35, z), (w - 0.4, 0.4, 0.05), "oak")
        x = -w / 2 + 0.5
        while x < w / 2 - 0.4:
            r, tall = rng.uniform(0.08, 0.16), rng.uniform(0.18, 0.4)
            part.tube([(x, d - 0.35, z + 0.03), (x, d - 0.35, z + tall * 0.7), (x, d - 0.35, z + tall)], [r, r, r * 0.5], rng.choice(["coral", "glaze", "canvas_cream", "wood", "brass"]), 9)
            x += r * 2 + rng.uniform(0.06, 0.4)
    x = -w / 2 + 0.6
    for i, fruit in enumerate(goods):
        if fruit == "pot":
            part.tube([(x, 0.7, 0.97), (x, 0.7, 1.3)], 0.26, "zinc", 18)
            part.tube([(x, 0.7, 1.3), (x, 0.7, 1.31)], 0.23, "canvas_gold", 18)
        else:
            crate(part, x, 0.68, 0.97, 0.72, 0.6, 0.22, fruit, seed + i)
        x += (w - 1.2) / max(1, len(goods) - 1)
    if seed % 2:
        figure(part, 0.4, 1.7, 0, 0, hat=True)
    barrel(part, -w / 2 - 0.45, 0.35)
    lantern_arm(part, w / 2 - 0.08, 0.1, 2.05)
    lantern_arm(part, -w / 2 + 0.08, 0.1, 2.05)
    return part.build()


def soup_stall():
    """The soup counter. Its corner at the far end of the lane is the origin, and the counter runs along +X."""
    part = Part("market_street_soup")
    w, d, top = 4.3, 2.5, 0.9
    # The counter: thick oak with a rounded, worn edge on dark boards.
    planks(part, w / 2, 0.16, 0, w, top - 0.09, 0.12)
    planks(part, 0.06, 0.55, 0, 0.12, top - 0.09, 0.8)
    for y in (0.1, 0.32, 0.54, 0.76):
        part.box((w / 2, y, top - 0.045), (w + 0.1, 0.212, 0.09), "oak")
        part.box((-0.053, y, top - 0.012), (0.012, 0.2, 0.026), "oak_worn")
    # Elbows have worn the front edge round and pale.
    part.tube([(-0.05, 0, top - 0.045), (w + 0.05, 0, top - 0.045)], 0.045, "oak_worn", 10)
    # The post stands through it in an iron shoe.
    px, py = 1.38, 0.62
    part.box((px, py, 1.07), (0.2, 0.2, 1.94), "oak")
    part.box((px, py, top + 0.07), (0.27, 0.27, 0.14), "iron")
    for s in (-1, 1):
        for t in (-1, 1):
            part.blob((px + s * 0.08, py - 0.14, top + 0.07 + t * 0.03), (0.018, 0.014, 0.018), "iron", rings=4, sides=6)
            part.blob((px - 0.14, py + s * 0.08, top + 0.07 + t * 0.03), (0.014, 0.018, 0.018), "iron", rings=4, sides=6)
    part.box((3.9, py, 1.05), (0.18, 0.18, 1.9), "oak")
    # A curved arm holds the lantern over the pot.
    part.tube(bezier((px - 0.1, py, 1.44), (px - 0.13, py, 1.86), (px - 0.24, py, 2.02), (px - 0.5, py, 1.98), 12), [0.036 - 0.0008 * i for i in range(13)], "iron", 10)
    part.tube([(px - 0.5, py, 1.94), (px - 0.5, py, 2.03)], 0.05, "iron", 10)
    part.box((px - 0.12, py, 1.42), (0.04, 0.17, 0.3), "iron")
    for z in (1.33, 1.51):
        part.blob((px - 0.15, py, z), (0.02, 0.026, 0.026), "zinc", rings=4, sides=8)
    # The pot on its burner.
    x, y = 1.0, 0.33
    k = 0.9
    part.tube([(x, y, top), (x, y, top + 0.018)], 0.285, "iron", 28, smooth=False)
    part.tube([(x, y, top + 0.018), (x, y, top + 0.05)], 0.2, "amber", 28, caps=False)
    for i in range(14):
        a = TAU * i / 14
        part.box((x + math.cos(a) * 0.21, y + math.sin(a) * 0.21, top + 0.034), (0.03, 0.03, 0.034), "iron")
    shape = [(0.05, 0.235), (0.062, 0.25), (0.262, 0.252), (0.27, 0.268), (0.285, 0.268), (0.285, 0.243), (0.2, 0.24)]
    part.tube([(x, y, top + z * k) for z, _ in shape], [r * k for _, r in shape], "pewter", 32, caps=False)
    part.tube([(x, y, top + 0.235 * k), (x, y, top + 0.24 * k)], 0.243 * k, "canvas_gold", 24)
    for s in (-1, 1):
        part.tube(rounded_path([(x + s * dx * k, y + dy, top + 0.21 * k) for dx, dy in ((0.24, -0.05), (0.33, -0.05), (0.33, 0.05), (0.24, 0.05))], 0.04, 4), 0.014, "pewter", 8)
    # Bowls, stacked and single.
    for bx, by, n in ((0.12, 0.5, 1), (0.38, 0.4, 1), (1.45, 0.17, 1), (2.2, 0.3, 3), (2.6, 0.5, 2)):
        for i in range(n):
            bowl(part, bx, by, top + 0.035 * i, 0.95)
    # The hood: deep canvas in worn stripes, on iron arms.
    canvas(part, -0.05, w + 0.25, (1.25, 2.95), (-0.14, 2.14), 0.27, ["canvas_gold", "canvas_cream"], 9, scallop=0.08, belly=0.05, stripe=0.235)
    for x in (0.05, 3.9):
        part.tube(bezier((x, d - 0.1, 2.0), (x, d * 0.6, 2.5), (x, 0.7, 2.4), (x, -0.04, 1.92), 8), 0.03, "iron", 6)
    # An old wall behind keeps the wind out, with a ladle rack and shelves on it.
    wall(part, -1.5, w, 0, 2.75, [], "brick_soot", 0.3, d)
    part.box((w / 2 - 0.75, d + 0.15, 2.81), (w + 1.66, 0.46, 0.13), "stone_dark")
    planks(part, w, d / 2 + 0.3, 0, 0.1, 2.6, d - 0.7)
    for z in (1.3, 1.75):
        part.box((w / 2 + 0.8, d - 0.2, z), (w - 1.8, 0.3, 0.05), "oak")
        for i in range(9):
            part.tube([(1.6 + i * 0.27, d - 0.2, z + 0.03), (1.6 + i * 0.27, d - 0.2, z + 0.2 + 0.05 * (i % 3))], [0.09, 0.07], ["coral", "ceramic", "brass", "glaze"][i % 4], 10)
    figure(part, 2.6, 1.5, 0, 0.3, hat=True)
    barrel(part, w + 0.5, 0.45, lid=False)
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
    barrel(part, 0, 0)
    barrel(part, 0.75, 0.2, lid=False, h=0.78)
    crate(part, 0.3, 0.95, 0, 1.0, 0.7, 0.5, None, 3, 0.2)
    crate(part, 0.35, 0.95, 0.5, 0.8, 0.6, 0.4, "orange", 4, -0.1)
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
    **{f"market-street-walker-{i}": partial(walker, i) for i in range(3)},
}
