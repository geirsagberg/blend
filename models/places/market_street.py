"""Market street: dark workshops, stalls that all differ, one great steam main and the railway bridge across.

Everything faces -Y. The numbers that make things solid stand in `game/places/market-street/market-street.ts` and have to match."""

import json
import math
import random
from functools import partial
from pathlib import Path

from doors import entrance
import displays
import fronts
from kit import PALETTE, Part, bezier, rounded_path
from mathutils import Vector
import stalls
import steam
from stalls import barrel

ROOFS = json.loads((Path(__file__).parents[2] / "game/places/market-street/roofs.json").read_text())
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
    "tar": "#2b2521",
    "tar_red": "#5a2a22",
    "tar_pale": "#4c4036",
    "felt": "#2b2521",
    "lead": "#4a4f55",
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
    """A projecting weathered sill that throws the rain off, and a stone lintel with keystone on lower floors."""
    part.box((x, -0.11, z - h / 2 - 0.09), (w + band * 2.5, 0.48, 0.18), mat)
    part.box((x, -0.04, z + h / 2 + 0.14), (w + band * 2.1, 0.3, 0.28), mat)
    if z < 16.0:
        part.box((x, -0.09, z + h / 2 + 0.14), (0.24, 0.14, 0.38), "ashlar_wet")


def lit_pane(part, x, y, z, w, h):
    """Lamplight on the glass: strongest low down, with something dark on the sill now and then."""
    rng = random.Random(round(x * 37 + z * 91 + w * 13))
    split = z + h * rng.uniform(0.05, 0.3)
    part.box((x, y, (z - h / 2 + split) / 2), (w, 0.02, split - z + h / 2), "amber")
    part.box((x, y, (z + h / 2 + split) / 2), (w, 0.02, z + h / 2 - split), "amber_dim")
    if rng.random() < 0.5:
        r = rng.uniform(0.1, 0.17)
        px = x + rng.uniform(-0.25, 0.25) * w
        part.blob((px, y - 0.03, z - h / 2 + r * 2.4), (r * 0.8, 0.02, r), "ink", rings=4, sides=7)
        part.blob((px, y - 0.03, z - h / 2 + r * 0.4), (r * 1.7, 0.02, r * 1.5), "ink", rings=4, sides=7)


def sash(part, x, z, w, h, lit=False, columns=3, rows=4, frame=True, shutters=None, box=False, cage=False, mended=False, seed=0):
    """A recessed window whose middle is at (x, z), with stepped sash rails, sill, lintel and optional life."""
    if lit:
        lit_pane(part, x, 0.32, z, w, h)
        part.emit((x, 0.08, z - h * 0.12), radius=max(2.1, w * 1.45), power=0.92, facing=(0, -1, 0))
    else:
        part.box((x, 0.32, z), (w, 0.02, h), "night")
    # Inner timber sash box and meeting rail give clear depth inside the wall reveal.
    bars(part, x, z, w, h, columns, rows, y=0.22)
    part.box((x, 0.19, z + 0.02), (w - 0.04, 0.07, 0.065), "timber")
    if mended:
        fronts.mended_pane(part, x, z, w, h, y=0.16)
    if frame:
        stone_around(part, x, z, w, h)
    if shutters:
        fronts.shutter_pair(part, x, z, w, h, mat=shutters, ajar=(0.45 if seed % 3 == 0 else 0.0))
    return (x - w / 2, x + w / 2, z - h / 2, z + h / 2)


def recessed_side_window(part, x, z, w, h, lit=False, columns=2, rows=3):
    """A window set inside a deep stone masonry surround on an end wall (never drawn flat on the brick)."""
    depth = 0.22
    part.box((x, -0.02, z), (w, 0.02, h), "amber_dim" if lit else "night")
    for s in (-1, 1):
        part.box((x + s * (w / 2 + 0.08), -depth / 2, z), (0.16, depth, h + 0.08), "stone_dark")
    part.box((x, -depth / 2 - 0.04, z - h / 2 - 0.09), (w + 0.44, depth + 0.16, 0.18), "stone_dark")
    part.box((x, -depth / 2 - 0.02, z + h / 2 + 0.12), (w + 0.4, depth + 0.1, 0.24), "stone_dark")
    bars(part, x, z, w, h, columns, rows, y=-0.09)
    if lit:
        part.emit((x, -0.14, z - h * 0.12), radius=max(1.8, w * 1.3), power=0.75, facing=(0, -1, 0))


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
    outline = [(x - r + 0.015, sill), *arc, (x + r - 0.015, sill)]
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
    part.emit((x, 0.02, sill + r * 0.65), radius=r * 1.85, power=1.0, facing=(0, -1, 0))
    return (x - r, x + r, sill, spring + r)


def round_window(part, x, z, r):
    """A round gable window recessed inside a deep projecting stone ring."""
    ring = [(x + math.cos(TAU * i / 20) * r, -0.1, z + math.sin(TAU * i / 20) * r) for i in range(21)]
    part.add([(px, -0.02, pz) for px, _, pz in ring[:-1]], [tuple(range(20))], "hearth")
    part.tube([(x + (px - x) * 1.12, y, z + (pz - z) * 1.12) for px, y, pz in ring], 0.16, "stone_dark", 6, caps=False)
    for k in (-0.36, 0.36):
        h = math.sqrt(1 - k * k) * r
        part.box((x + k * r, -0.09, z), (0.05, 0.06, 2 * h), "iron")
        part.box((x, -0.09, z + k * r), (2 * h, 0.06, 0.05), "iron")
    part.emit((x, -0.14, z), radius=r * 2.5, power=0.7, facing=(0, -1, 0))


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
    part.emit((x, 0.05, z - h * 0.14), radius=max(2.6, w * 0.9), power=0.95, facing=(0, -1, 0))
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
    part.emit((x, -0.05, z - h * 0.1), radius=max(2.6, w * 0.9), power=0.95, facing=(0, -1, 0))
    return (x - w / 2, x + w / 2, z - h / 2, z + h / 2)


def door(part, x, w=1.3, h=2.5, z=0.0, lit=True):
    entrance(part, x, z, w, h, "home" if w < 2 else "works", lit)
    if z == 0.0:
        fronts.worn_step(part, x, w, z, lit=lit, scraper=(w < 2))
    return (x - w / 2, x + w / 2, z, z + h)


# ---------------------------------------------------------------- houses
def shell(part, w, h, d, mat="brick"):
    """The sides and the back of a house whose front is the plane y = 0."""
    for s in (-1, 1):
        part.box((s * (w / 2 - 0.2), d / 2 + 0.2, h / 2), (0.4, d - 0.4, h), mat)
    part.box((0, d - 0.2, h / 2), (w - 0.8, 0.4, h), mat)


def course(part, w, z, high=0.3, out=0.16, mat="stone_dark", holes=()):
    """A band of stone across the front. It stops at the frames of the doors and windows in its way."""
    x = -(w + out) / 2
    ways = sorted((x0 - 0.16, x1 + 0.16) for x0, x1, z0, z1 in holes if z0 < z + high / 2 and z1 > z - high / 2)
    for x0, x1 in [*ways, ((w + out) / 2, 0)]:
        if x0 > x:
            part.box(((x + x0) / 2, 0.1 - out / 2, z), (x0 - x, 0.3 + out, high), mat)
        x = max(x, x1)


def felted(part, w, h, d, seed, roof):
    """Tarred felt laid in strips that lap, turned up the walls under lead, with what a flat roof needs: outlets, skylights, a hatch and boards to walk on."""
    rng = random.Random(seed + 500)
    part.box((0, d / 2, h - 0.1), (w - 0.2, d - 0.2, 0.2), "felt")
    # One unit of UV is a meter, across the strips and along them. The shader lays the strips. No two roofs have the same.
    part.add([(-w / 2 + 0.4, 0.4, h + 0.02), (w / 2 - 0.4, 0.4, h + 0.02), (w / 2 - 0.4, d - 0.4, h + 0.02), (-w / 2 + 0.4, d - 0.4, h + 0.02)], [(0, 1, 2, 3)], "felt",
             uvs=[(40 * seed + x, 1 - y) for x, y in ((0, 0), (w - 0.8, 0), (w - 0.8, d - 0.8), (0, d - 0.8))])
    # It leaks where something stands through it, and there it is patched.
    leaks = [(x + s * 0.57, y + t * 0.53) for x, y, *_ in roof["flues"] + roof["stacks"][1:] for s, t in ((1, 1), (-1, -1))]
    leaks += [(-0.27 * w + rng.uniform(-1, 1), 1.75), (0.27 * w + rng.uniform(-0.4, 0.4), 3.5), (-0.02 * w + 1.9, 2.2)]
    for x, y in leaks:
        a, b = rng.uniform(0.45, 1.1), rng.uniform(0.4, 0.8)
        part.at(x, y, h + 0.024, rz=rng.uniform(-0.12, 0.12))
        part.box((0, 0, 0), (a + 0.09, b + 0.09, 0.008), "ink")
        part.box((0, 0, 0.008), (a, b, 0.008), rng.choice(("tar", "tar", "tar_pale", "tar_red")))
        part.at()
    for s in (-1, 1):
        part.box((s * (w / 2 - 0.43), d / 2, h + 0.13), (0.05, d - 0.8, 0.26), "lead")
        part.box((s * (w / 2 - 0.52), d / 2, h + 0.03), (0.2, d - 0.8, 0.03), "lead")
        y = 0.43 if s < 0 else d - 0.43
        part.box((0, y, h + 0.13), (w - 0.8, 0.05, 0.26), "lead")
        part.box((0, y - s * 0.09, h + 0.03), (w - 0.8, 0.2, 0.03), "lead")
        # Rain leaves through a grating in each back corner.
        part.tube([(s * (w / 2 - 0.85), d - 0.85, h + 0.02), (s * (w / 2 - 0.85), d - 0.85, h + 0.05)], 0.2, "lead", 14, smooth=False)
        for k in range(6):
            a = TAU * k / 6
            part.tube([(s * (w / 2 - 0.85) + 0.12 * math.cos(a), d - 0.85 + 0.12 * math.sin(a), h + 0.03), (s * (w / 2 - 0.85) + 0.05 * math.cos(a), d - 0.85 + 0.05 * math.sin(a), h + 0.2), (s * (w / 2 - 0.85), d - 0.85, h + 0.22)], 0.012, "iron", 5)
    # Skylights on kerbs, one with a pane propped open. `market-street.ts` has the same numbers.
    for n, x in enumerate((-0.27 * w, -0.02 * w)):
        y = 3
        part.box((x, y, h + 0.17), (3.1, 1.9, 0.34), "lead")
        for s in (-1, 1):
            quad = [(x - 1.5, y + s * 0.9, h + 0.34), (x + 1.5, y + s * 0.9, h + 0.34), (x + 1.5, y, h + 0.95), (x - 1.5, y, h + 0.95)]
            # One unit of UV is one pane, counted from the kerb. The export turns the second one over.
            part.add(quad, [(0, 1, 2, 3)[::-s]], "rooflight" if n == seed % 2 else "rooflight_dark", uvs=[(9 * s, 1), (9 * s + 5, 1), (9 * s + 5, 0), (9 * s, 0)])
            for k in range(6):
                bx = x - 1.5 + 0.6 * k
                part.beam((bx, y + s * 0.92, h + 0.36), (bx, y, h + 0.98), 0.05, "iron")
            part.add([(x + s * 1.49, y - 0.9, h + 0.34), (x + s * 1.49, y + 0.9, h + 0.34), (x + s * 1.49, y, h + 0.95)], [(0, 1, 2)[::s]], "lead")
        part.box((x, y, h + 0.98), (3.1, 0.16, 0.06), "lead")
    # The hatch, and boards from it past the skylights and along the roof.
    x = 0.27 * w
    part.box((x, 2.4, h + 0.13), (1.1, 1.3, 0.26), "lead")
    part.box((x, 2.4, h + 0.29), (1.2, 1.4, 0.06), "timber")
    for s in (-1, 1):
        part.box((x + s * 0.35, 2.4, h + 0.33), (0.08, 1.3, 0.03), "iron")
    part.tube([(x - 0.12, 1.85, h + 0.32), (x - 0.12, 1.85, h + 0.39), (x + 0.12, 1.85, h + 0.39), (x + 0.12, 1.85, h + 0.32)], 0.015, "iron", 5)
    for long, at in ((w * 0.62, (-0.04 * w, 4.7, 0)), (d - 6.6, (0.27 * w, (d + 3.0) / 2, math.pi / 2))):
        part.at(at[0], at[1], h, rz=at[2])
        for y in (-0.22, 0, 0.22):
            for k in range(int(long / 2.4)):
                part.box((-long / 2 + 1.2 + k * 2.4 + rng.uniform(-0.03, 0.03), y, 0.095), (2.36, 0.17, 0.035), "oak_worn")
        for k in range(int(long / 1.2) + 1):
            part.box((-long / 2 + 0.05 + k * 1.2, 0, 0.055), (0.09, 0.66, 0.05), "timber")
        part.at()
    # Pipes and cowls stand along the back wall.
    for k, (x, high) in enumerate(roof["pipes"]):
        y = d - 1.2
        part.tube([(x, y, h), (x, y, h + 0.08)], 0.22, "lead", 12, smooth=False)
        part.tube([(x, y, h), (x, y, h + high)], 0.085, "iron" if k % 2 else "lead", 10)
        part.tube([(x, y, h + high), (x, y, h + high + 0.05), (x, y, h + high + 0.17)], [0.19, 0.2, 0.04], "iron", 10, smooth=False)


def flat_roof(part, w, h, d, seed, roof):
    felted(part, w, h, d, seed, roof)
    for s in (-1, 1):
        part.box((s * (w / 2 - 0.2), d / 2, h + 0.4), (0.42, d, 0.8), "brick")
        part.box((s * (w / 2 - 0.2), d / 2, h + 0.86), (0.6, d + 0.2, 0.14), "stone_dark")
        y = 0.2 if s < 0 else d - 0.2
        part.box((0, y, h + 0.4), (w - 0.8, 0.42, 0.8), "brick")
        part.box((0, y, h + 0.86), (w - 0.6, 0.6, 0.14), "stone_dark")
    # Low twin flues with the clay mouths set into the coping, clear of a vaulting hand.
    for x, y, high in roof["flues"]:
        part.box((x, y, h + 0.07), (1.08, 0.94, 0.14), "lead")
        part.box((x, y, h + high / 2), (0.94, 0.8, high - 0.16), "brick")
        part.box((x, y, h + high - 0.08), (1.04, 0.9, 0.16), "stone_dark")
        for dx in (-0.22, 0.22):
            at = (x + dx, y)
            part.tube([(*at, h + high), (*at, h + high + 0.02)], 0.17, "coral", 10)
            part.tube([(*at, h + high + 0.02), (*at, h + high + 0.023)], 0.13, "night", 10)
    # The front rises to a step in the middle, or at one end, and a great stack stands at the back.
    x, wide, rise = roof["front"]
    for k, up in ((1, rise * 0.55), (0.6, rise)):
        part.box((x, 0.2, h + 0.9 + up / 2), (wide * k, 0.4, up), "brick")
        part.box((x, 0.2, h + 0.96 + up), (wide * k + 0.3, 0.6, 0.14), "stone_dark")
    for x, y, high, pots in roof["stacks"]:
        chimney(part, x, y, h, high, pots)
    if roof["stacks"][0][0] > 0:
        for x, y in ((-1.2, -1.2), (1.2, -1.2), (-1.2, 1.2), (1.2, 1.2)):
            part.beam((w * 0.19 + x, d * 0.38 + y, h), (w * 0.19 + x, d * 0.38 + y, h + 2.6), 0.18, "iron")
        part.tube([(w * 0.19, d * 0.38, h + 2.6), (w * 0.19, d * 0.38, h + 5.2)], 1.7, "timber", 20, smooth=False)
        part.tube([(w * 0.19, d * 0.38, h + 5.2), (w * 0.19, d * 0.38, h + 6.3)], [1.85, 0.1], "shingle", 20, smooth=False)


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


def clear(holes, near, low, high, room, reach):
    """The spot closest to `near` where a pipe can run up the front from `low` to `high` without crossing a window, its sill or a door. `room` is half the width it needs, and `reach` how far from the middle it may stand."""
    taken = [(x0 - 0.25 - room, x1 + 0.25 + room) for x0, x1, z0, z1 in holes if z1 > low and z0 < high]
    spots = [near, *(x for span in taken for x in span)]
    return min((x for x in spots if abs(x) <= reach and not any(a + 1e-6 < x < b - 1e-6 for a, b in taken)), key=lambda x: abs(x - near), default=None)


def stovepipe(part, holes, near, low, h, reach, elbow=False):
    """A stovepipe up the front, out of the lowest spot from which it has a free way to the roof."""
    for start in (low, *sorted(z1 + 0.5 for *_, z1 in holes if low < z1 < h - 5)):
        x = clear(holes, near, start, h, 0.19, reach)
        if x is not None:
            fronts.stovepipe(part, x, start, h, elbow=elbow and clear(holes, x + 0.55, start + 2, h, 0.19, reach) == x + 0.55, out=0.42)
            return


def pipe_down(part, x, h, holes=(), x_eaves0=None, x_eaves1=None):
    """Rainwater from the eaves gutter through a hopper head to a street gutter channel, down the free wall closest to `x`."""
    free = clear(holes, x, 0, h, 0.14, 99)
    fronts.gutter_downpipe(part, x if free is None else free, h, x_eaves0, x_eaves1, out=0.34)


def workshop_arches():
    """The low wing by the bridge, 30 m wide, with two great arched windows under gables and layered ground-floor workshops."""
    part = Part("market_street_arches")
    w, h, d = 30, 15, 17
    holes = [
        arch(part, 7.0, 8.3, 4.1, 10.5, columns=8, rows=6, person=-0.6),
        arch(part, -3.5, 9.8, 2.7, 13.0, columns=7, rows=7, person=0.55),
        fronts.shop_bay(part, 10.4, 5.8, 1.02, 3.95, paint="door_blue", cols=7, rows=3),
        fronts.shop_bay(part, 0.6, 4.4, 1.02, 3.95, paint="girder", cols=5, rows=3),
        door(part, 5.2, 1.6, 2.7, lit=True),
        door(part, -7.4, 2.6, 3.1, lit=True),
        sash(part, 12.9, 10.4, 1.1, 2.5, lit=True, columns=2, rows=5, shutters="door_blue", box=True, seed=101),
        sash(part, -11.6, 9.3, 1.5, 2.6, lit=True, columns=3, rows=5, mended=True, cage=True, seed=102),
        louvre(part, -11.8, 3.2, 1.8, 1.9),
    ]
    wall(part, -w / 2, w / 2, 0, h, holes)
    shell(part, w, h, d)
    gables(part, [(7.5, 14.9, 5.2), (-7.5, 14.9, 4.2)], h, d)
    wall(part, -w / 2, w / 2, 0, 0.9, holes, "stone_dark", 0.36, -0.24)
    course(part, w, 6.9, 0.34, 0.2)
    # Layered shopfront fascia, molded cornice and riveted steel columns carrying the brick above.
    fronts.fascia_cornice(part, 3.6, 14.4, 3.95, paint="door_blue", brackets=(3.8, 6.8, 14.2))
    fronts.fascia_cornice(part, -9.2, 3.2, 3.95, paint="girder", brackets=(-9.0, -4.4, 3.0))
    for x in (14.6, 6.6, 3.4, -4.4, -9.4, -14.4):
        part.box((x, -0.14, 3.6), (0.5, 0.34, 6.4), "girder")
        for k in range(8):
            for s in (-1, 1):
                part.box((x + s * 0.17, -0.33, 0.7 + k * 0.8), (0.055, 0.05, 0.055), "girder")
    part.box((0, -0.12, 6.5), (w, 0.4, 0.42), "girder")
    fronts.cellar_grate(part, 10.4, 1.45)
    fronts.cellar_hatch(part, -2.6, 1.4)
    fronts.wall_lantern(part, 3.85, 3.35)
    fronts.wall_lantern(part, -9.0, 3.45)
    pipe_down(part, -0.05, h, holes, x_eaves0=-14.8, x_eaves1=0.2)
    pipe_down(part, 14.65, h, holes, x_eaves0=0.2, x_eaves1=14.8)
    # The flange where the main goes into the wall.
    part.tube([(-8.5, 0.05, 14.5), (-8.5, -0.14, 14.5)], 1.42, "stone_dark", 28, smooth=False)
    return part.build()


def workshop_tower():
    """The tall workshop that the service walk belongs to, 20.5 m wide and 32 m high."""
    part = Part("market_street_works")
    w, h, d = 20.5, 32, 17
    holes = [
        sash(part, -8.15, 9.95, 1.1, 2.6, lit=True, columns=2, rows=5, box=True, seed=201),
        sash(part, -5.4, 9.95, 1.2, 2.6, lit=True, columns=3, rows=5, shutters="door_tar", seed=202),
        louvre(part, -1.1, 10.2, 1.7, 2.4, 0.34),
        door(part, 2.3, 1.4, 2.6, z=6.0),
        sash(part, 5.6, 9.2, 2.2, 2.4, columns=5, rows=4, mended=True, seed=203),
        sash(part, 8.6, 9.0, 1.0, 2.2, lit=True, columns=2, rows=4, cage=True, seed=204),
        sash(part, -8.6, 16.6, 1.25, 2.6, lit=True, columns=2, rows=5, shutters="door_green", seed=205),
        louvre(part, -4.8, 16.2, 1.9, 1.9, 0.26),
        works_window(part, 2.6, 16.6, 5.4, 3.0, 8, 4, 3),
        sash(part, 8.2, 16.4, 1.2, 2.4, columns=2, rows=5, box=True, seed=206),
        sash(part, -7.0, 22.8, 2.4, 2.4, columns=5, rows=4),
        sash(part, -2.6, 23.0, 1.1, 2.8, lit=True, columns=2, rows=5),
        louvre(part, 2.4, 22.8, 2.6, 1.6, 0.26),
        sash(part, 7.4, 23.0, 1.3, 2.8, columns=3, rows=5),
        sash(part, -6.4, 28.4, 1.2, 2.2, columns=2, rows=4),
        works_window(part, 2.0, 28.4, 6.4, 2.0, 10, 3, 4, busy=False),
        fronts.shop_bay(part, -5.0, 4.4, 1.02, 3.9, paint="door_tar", cols=5, rows=3),
        door(part, -0.4, 1.5, 2.7, lit=True),
        fronts.shop_bay(part, 5.2, 5.8, 1.02, 3.9, paint="door_green", cols=7, rows=3),
    ]
    wall(part, -w / 2, w / 2, 0, h, holes)
    shell(part, w, h, d)
    flat_roof(part, w, h, d, 3, ROOFS["market-street-works"])
    for z in (6.0 - 0.5, 13.6, 20.0, 26.0):
        course(part, w, z, 0.26 if z > 6 else 0.4)
    wall(part, -w / 2, w / 2, 0, 1.0, holes, "stone_dark", 0.4, -0.28)
    for px in (-9.6, -2.4, 1.6, 9.6):
        fronts.pilaster(part, px, 0.0, 3.9, style="iron")
    fronts.fascia_cornice(part, -9.8, 1.4, 3.9, paint="door_tar", brackets=(-9.6, -2.4, 1.4))
    fronts.fascia_cornice(part, 1.7, 9.8, 3.9, paint="door_green", brackets=(1.8, 9.6))
    fronts.cellar_grate(part, 5.2, 1.4)
    fronts.cellar_hatch(part, -8.3, 1.35)
    fronts.wall_lantern(part, -1.7, 3.25)
    fronts.wall_lantern(part, 1.1, 3.25)
    # The shutters take room beside their windows.
    taken = [*holes, (-9.8, -7.4, 15.3, 17.9), (-6.6, -4.2, 8.6, 11.3)]
    stovepipe(part, taken, -3.5, 6.2, h, w / 2 - 0.9)
    for x in (-9.9, 9.9):
        part.box((x, -0.12, h / 2), (0.7, 0.36, h), "brick")
    pipe_down(part, -6.9, h, taken, x_eaves0=-10.0, x_eaves1=10.0)
    return part.build()


def pottery():
    """The pottery across from it, 17 m wide, low under two gables on a stone foot with ground-floor ceramic shopfront."""
    part = Part("market_street_pottery")
    w, h, d = 17, 11.4, 8.6
    # The end that looks down the street is at -X.
    holes = [
        pottery_window(part, 3.3, 9.9, 4.2, 2.5),
        sash(part, 0.1, 9.9, 0.95, 2.5, lit=True, columns=2, rows=4, box=True, seed=301),
        sash(part, 6.9, 9.7, 0.9, 2.2, lit=True, columns=2, rows=4, shutters="door_red", seed=302),
        sash(part, -2.9, 9.8, 2.5, 2.2, columns=5, rows=3, mended=True, seed=303),
        sash(part, -6.3, 9.6, 1.0, 2.2, lit=True, columns=2, rows=4, cage=True, seed=304),
    ]
    wall(part, -w / 2, w / 2, 7.6, h, holes)
    lower = [
        door(part, -6.4, 1.35, 2.65, lit=True),
        fronts.shop_bay(part, -2.2, 3.8, 1.02, 3.65, paint="door_red", cols=5, rows=3),
        door(part, 2.8, 2.4, 3.0, lit=True),
        sash(part, 6.4, 2.4, 1.5, 2.1, lit=True, columns=3, rows=3, shutters="door_red", box=True, seed=305),
    ]
    wall(part, -w / 2, w / 2, 0, 7.6, lower, "stone_dark", 0.5)
    for px in (-8.1, -4.6, 0.4, 4.8, 8.1):
        fronts.pilaster(part, px, 0.0, 3.7, style="stone")
    fronts.fascia_cornice(part, -8.2, 8.2, 3.7, paint="door_red", brackets=(-8.1, -4.6, 0.4, 4.8, 8.1))
    fronts.cellar_grate(part, -2.2, 1.35)
    fronts.wall_lantern(part, -5.2, 3.2)
    fronts.wall_lantern(part, 4.5, 3.2)
    # Back wall and both end walls built with real recessed openings looking up and down the street.
    part.at(0, d, 0, rz=math.pi)
    back = [works_window(part, 4.2, 9.2, 4.6, 2.4, 7, 4, 5, busy=False), sash(part, -0.8, 9.2, 1.2, 2.2, lit=True, columns=2, rows=4), louvre(part, -5.2, 9.2, 2.2, 1.8, 0.24), door(part, -3.0, 2.2, 3.0), sash(part, 3.2, 3.6, 1.4, 1.9, columns=3, rows=3)]
    wall(part, -w / 2 + 0.4, w / 2 - 0.4, 0, h, back)
    course(part, w, 7.5, 0.3)
    for s in (-1, 1):
        part.at(s * w / 2, d / 2, 0, rz=s * math.pi / 2)
        end_holes = [
            sash(part, -2.1, 9.5, 1.15, 2.2, lit=True, columns=2, rows=4, shutters="door_red", seed=310 + s),
            sash(part, 1.5, 9.5, 1.55, 2.2, lit=(s > 0), columns=3, rows=4, seed=311 + s),
            sash(part, -1.5, 2.5, 1.4, 2.0, lit=True, columns=3, rows=3, shutters="door_red", seed=312 + s),
            sash(part, 1.8, 2.5, 1.35, 2.0, lit=(s < 0), columns=2, rows=3, shutters="door_red", seed=313 + s),
        ]
        wall(part, -d / 2, d / 2, 0, h, end_holes, "brick", 0.4)
        part.box((0, -0.1, 7.5), (d + 0.2, 0.34, 0.28), "stone_dark")
        part.box((0, -0.1, 0.4), (d + 0.2, 0.34, 0.8), "stone_dark")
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
    pipe_down(part, -3.3, h, holes + lower, x_eaves0=-8.3, x_eaves1=0.0)
    pipe_down(part, 6.05, h, holes + lower, x_eaves0=0.0, x_eaves1=8.3)
    # The corner stones stand out from the brick.
    for s in (-1, 1):
        for i in range(6):
            part.box((s * (w / 2 - 0.25 - 0.1 * (i % 2)), -0.03, 8.2 + i * 0.6), (0.6 + 0.2 * (i % 2), 0.2, 0.46), "stone_dark")
    return part.build()


def house(name, w, h, seed, roof, ground="stone", floors=None, d=17, lit=0.3, doors=()):
    """A house whose fronts are built in architectural layers, with varied upper floors and predictable trade bays.
    `doors` are (x, z) that a footbridge leads to."""
    rng = random.Random(seed)
    part = Part(name)
    holes = []
    paint = fronts.SHOP_PAINTS[seed % len(fronts.SHOP_PAINTS)]
    paint2 = fronts.SHOP_PAINTS[(seed + 3) % len(fronts.SHOP_PAINTS)]
    col_style = ("iron", "stone", "timber")[seed % 3]
    # Columns of upper windows, each of its own width.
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

    # Layered ground floor: deterministic primary trade bay on the left (-w*0.27), central entrance, varied right bay.
    first = 4.6 if ground == "shops" else 5.2
    fz = 3.82 if ground == "shops" else 4.0
    left_x = -w * 0.27
    left_w = min(4.6, w * 0.25)
    door_x = -w * 0.02
    holes.append(fronts.shop_bay(part, left_x, left_w, 1.02, fz - 0.08, paint))
    holes.append(door(part, door_x, 1.45, 2.68, lit=True))
    pilaster_xs = [-w / 2 + 0.42, left_x + left_w / 2 + 0.32, door_x + 1.05]

    right_mode = seed % 3
    if right_mode == 0:
        rx, rw = w * 0.22, min(4.4, w * 0.23)
        holes.append(fronts.shop_bay(part, rx, rw, 1.02, fz - 0.08, paint2))
        if w >= 21:
            holes.append(door(part, w * 0.42, 1.25, 2.55, lit=(seed % 2 == 0)))
        pilaster_xs += [rx + rw / 2 + 0.32, w / 2 - 0.42]
    elif right_mode == 1:
        holes.append(door(part, w * 0.17, 2.35, 2.95, lit=(seed % 2 == 1)))
        rx, rw = w * 0.37, min(3.2, w * 0.16)
        holes.append(fronts.shop_bay(part, rx, rw, 1.02, fz - 0.08, paint))
        pilaster_xs += [w * 0.27, w / 2 - 0.42]
    else:
        rx, rw = w * 0.18, min(3.8, w * 0.21)
        holes.append(fronts.shop_bay(part, rx, rw, 1.02, fz - 0.08, paint2))
        sx, sw = w * 0.39, min(2.5, w * 0.13)
        shutter(part, sx, 1.5, sw, 3.0, y=0.22)
        part.box((sx, -0.06, 3.2), (sw + 0.5, 0.38, 0.36), "iron")
        holes.append((sx - sw / 2, sx + sw / 2, 0.0, 3.0))
        pilaster_xs += [rx + rw / 2 + 0.3, w / 2 - 0.42]

    for px in pilaster_xs:
        fronts.pilaster(part, px, 0.0, fz - 0.06, style=col_style, paint=paint)
    fronts.fascia_cornice(part, -w / 2 + 0.24, w / 2 - 0.24, fz - 0.08, paint=paint, brackets=pilaster_xs)
    if seed % 2 == 0:
        fronts.cellar_grate(part, left_x, 1.35)
        fronts.cellar_hatch(part, w * 0.24 if right_mode != 1 else -w * 0.42, 1.3)
    else:
        fronts.cellar_hatch(part, left_x + 0.6, 1.35)
        fronts.cellar_grate(part, w * 0.22, 1.25)
    fronts.wall_lantern(part, door_x + 1.02, 3.22)
    fronts.wall_lantern(part, -w / 2 + 0.55, 3.22)

    # Upper floors with shutters, window boxes, mended sashes, birdcages, washing & hoist beams.
    levels = []
    z = first
    while z < h - 2.4:
        high = rng.choice([3.1, 3.3, 3.7])
        if z + high > h - 0.3:
            high = h - 0.3 - z
        levels.append((z, high))
        z += high
    shutter_mat = fronts.SHOP_PAINTS[(seed + 1) % len(fronts.SHOP_PAINTS)]
    # Where nothing else can go: shutters, and the railings of the bridges at the doors.
    beside = [(x - 1.5, x + 1.5, z - 0.4, z + 2.9) for x, z in doors]
    for f, (z, high) in enumerate(levels):
        was = False
        for i, (x, ww, kind) in enumerate(columns):
            if any(abs(x - dx) < ww / 2 + 1.1 and dz - 0.4 < z + high and dz + 2.9 > z for dx, dz in doors):
                was = False
                continue
            on = not was and rng.random() < max(lit, 0.36 if f == 0 else lit)
            hh = {"tall": high - 0.7, "sash": high - 1.1, "wide": high - 1.3, "loft": high - 1.2}[kind]
            middle = z + high / 2 + 0.05
            roll = rng.random()
            if kind == "loft" and on:
                holes.append(works_window(part, x, middle, ww, hh, round(ww / 0.55), 4, seed + f, busy=f % 2 == 0))
            elif roll < 0.08 and kind != "loft":
                holes.append(louvre(part, x, middle, ww, hh))
            elif roll < 0.15 and kind == "sash":
                stone_around(part, x, middle, ww, hh)
                part.box((x, 0.12, middle), (ww, 0.1, hh), "brick_dark")
                holes.append((x - ww / 2, x + ww / 2, middle - hh / 2, middle + hh / 2))
            else:
                use_shutters = shutter_mat if (f <= 1 and kind in ("sash", "tall") and (i + seed) % 3 == 0) else None
                if use_shutters:
                    beside.append((x - ww / 2 - 0.6, x + ww / 2 + 0.6, middle - hh / 2, middle + hh / 2))
                use_box = f <= 1 and kind in ("sash", "tall") and (i + f + seed) % 3 == 1
                use_cage = f == 0 and kind in ("sash", "tall") and i == (seed % max(1, len(columns)))
                use_mended = f == 1 and (i + seed) % 4 == 2
                holes.append(
                    sash(
                        part, x, middle, ww, hh, on,
                        {"tall": 2, "sash": 2 + i % 2, "wide": 4, "loft": 7}[kind],
                        min(4, 3 + (i + f) % 3) if f >= 3 else 3 + (i + f) % 3,
                        shutters=use_shutters, box=use_box, cage=use_cage, mended=use_mended, seed=seed + f * 13 + i,
                    )
                )
            was = on
    for x, z in doors:
        holes.append(door(part, x, 1.8, 2.5, z=z))
    for f, (z, high) in enumerate(levels):
        if f % 3 == 0 or f == len(levels) - 1:
            course(part, w, z, 0.24, 0.12 + 0.08 * (f == 0), holes=holes)
    wall(part, -w / 2, w / 2, 0, h, holes)
    shell(part, w, h, d)
    wall(part, -w / 2, w / 2, 0, 0.8, holes, "stone_dark", 0.34, -0.23)
    if ground == "stone":
        for x in (-w / 2 + 0.35, w / 2 - 0.35):
            for i in range(8):
                part.box((x, -0.05, 0.9 + i * 0.6), (0.7, 0.24, 0.5), "stone_dark")
    pipe_down(part, -w / 2 + 0.26, h, x_eaves0=-w / 2 + 0.1, x_eaves1=w / 2 - 0.1)
    # External stovepipe climbing the front, varied between straight and cranked elbow.
    sx = columns[len(columns) // 2][0] - columns[len(columns) // 2][1] / 2 - 0.42
    stovepipe(part, holes + beside, sx, first + 0.25, h, w / 2 - 0.9, elbow=(seed % 2 == 1))
    # Recessed end-wall windows inside stone masonry frames on both sides of the chimney breast.
    for s in (-1, 1):
        part.at(s * w / 2, d / 2, 0, rz=s * math.pi / 2)
        part.box((0, -0.12, h / 2), (2.2, 0.3, h), "brick")
        for z in (first, min((z for z, _ in levels), key=lambda z: abs(z - h * 0.62))):
            part.box((0, -0.16, z), (d - 0.6, 0.36, 0.22), "stone_dark")
        for f, (z, high) in enumerate(levels):
            for k in range(2):
                if rng.random() < 0.45:
                    ex, ww = (k - 0.5) * 7 + rng.uniform(-1.4, 1.4), rng.uniform(0.9, 1.6)
                    recessed_side_window(part, ex, z + high / 2, ww, high - 1.2, lit=rng.random() < 0.35, columns=2 + k, rows=4)
        part.at()
    if roof == "flat":
        flat_roof(part, w, h, d, seed, ROOFS[name.replace("_", "-")])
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
    """A low house up the street, with a layered ground-floor shop or home front, shutters, recessed windows and gutter."""
    rng = random.Random(seed)
    part = Part(f"market_street_cottage_{seed}")
    paint = fronts.SHOP_PAINTS[(seed * 2) % len(fronts.SHOP_PAINTS)]
    col_style = ("timber", "stone", "iron")[seed % 3]
    holes = []
    # Predictable trade/home bay on the left, framed door to the right, plus a shuttered parlor window when wide enough.
    bay_x = -w * 0.21
    bay_w = min(3.3, w * 0.33)
    door_x = w * 0.14 if w >= 11 else w * 0.22
    holes.append(fronts.shop_bay(part, bay_x, bay_w, 0.92, 2.75, paint, cols=4, rows=2))
    holes.append(door(part, door_x, 1.22, 2.38, lit=True))
    if w >= 11:
        holes.append(sash(part, w * 0.38, 1.85, 1.15, 1.45, lit=(seed % 2 == 0), columns=2, rows=3, shutters=paint, box=True, seed=seed + 50))
    p_xs = [-w / 2 + 0.34, bay_x + bay_w / 2 + 0.24, w / 2 - 0.34]
    for px in p_xs:
        fronts.pilaster(part, px, 0.0, 2.78, style=col_style, paint=paint)
    fronts.fascia_cornice(part, -w / 2 + 0.2, w / 2 - 0.2, 2.78, paint=paint, brackets=p_xs)
    if seed % 2 == 0:
        fronts.cellar_grate(part, bay_x, 1.15)
    else:
        fronts.cellar_hatch(part, bay_x, 1.15)
    fronts.wall_lantern(part, door_x - 0.85, 2.6)

    if h > 5.5:
        uxs = (-w * 0.28, 0.0, w * 0.28) if w >= 11 else (-w * 0.24, w * 0.24)
        for i, ux in enumerate(uxs):
            holes.append(
                sash(
                    part, ux, 5.15, 1.15, 1.55,
                    lit=(i + seed) % 2 == 0, columns=2, rows=3,
                    shutters=paint if i == 0 else None,
                    box=(i == len(uxs) - 1),
                    cage=(i == 0 and seed % 2 == 1),
                    mended=(i == 1 and seed % 2 == 0),
                    seed=seed * 17 + i,
                )
            )

    wall_mat = "timber" if seed % 2 else "brick"
    wall(part, -w / 2, w / 2, 0, h, holes, wall_mat, 0.38)
    # The back looks down on the lower road.
    part.at(0, d, 0, rz=math.pi)
    rear = [sash(part, x * w, 2.0, 1.0, 1.35, lit=(i + seed) % 2 == 0, columns=2, rows=3, seed=seed + 80 + i) for i, x in enumerate((-0.3, 0.02, 0.32))]
    if h > 5.5:
        rear += [sash(part, x * w, 5.1, 0.95, 1.3, lit=(i + seed) % 3 == 0, columns=2, rows=3, shutters=paint if i else None, seed=seed + 90 + i) for i, x in enumerate((-0.26, 0.24))]
    wall(part, -w / 2 + 0.4, w / 2 - 0.4, 0, h, rear, wall_mat, 0.4)
    pipe_down(part, w * 0.17, h, rear)
    part.at()
    wall(part, -w / 2, w / 2, 0, 0.65, holes, "stone_dark", 0.34, -0.2)
    pipe_down(part, -w / 2 + 0.22, h, x_eaves0=-w / 2 - 0.1, x_eaves1=w / 2 + 0.1)
    stovepipe(part, holes, w / 2 - 0.55, 3.5, h + 1.2, w / 2 - 0.4)
    rise = d * 0.36
    for s, y in ((-1, 0), (1, d)):
        part.add([(-w / 2 - 0.3, y + s * 0.35, h - 0.2), (w / 2 + 0.3, y + s * 0.35, h - 0.2), (w / 2 + 0.3, d / 2, h + rise), (-w / 2 - 0.3, d / 2, h + rise)], [(0, 1, 2, 3)], "shingle")
        part.add([(s * w / 2, 0, h), (s * w / 2, d, h), (s * w / 2, d / 2, h + rise)], [(0, 1, 2)], "brick")
    part.box((0, d / 2, h + rise), (w + 0.6, 0.3, 0.14), "iron")
    # Real recessed openings in both end walls looking up and down the street.
    for s in (-1, 1):
        part.at(s * w / 2, d / 2, 0, rz=s * math.pi / 2)
        end_holes = [
            sash(part, -d * 0.22, 2.0, 1.0, 1.35, lit=True, columns=2, rows=3, shutters=paint, seed=seed + 70),
            sash(part, d * 0.2, 2.05, 1.0, 1.35, lit=(seed % 2 == 0), columns=2, rows=3, box=True, seed=seed + 71),
        ]
        wall(part, -d / 2, d / 2, 0, h, end_holes, wall_mat, 0.38)
        if h > 5:
            recessed_side_window(part, -d * 0.05, h + rise * 0.34, 0.9, 1.1, lit=True, columns=2, rows=2)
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
    part.box((x, wall_at + 0.01, -MAIN - 1.1), (0.6, 0.12, 2.8), "iron")
    part.beam((x, -0.6, -MAIN - 0.24), (x, wall_at - 0.08, -MAIN - 2.2), 0.2, "iron")
    for s in (-1, 1):
        part.box((x, s * (MAIN + 0.25), -0.42), (0.46, 0.14, 1.5), "iron")
        for z in (0.14, -0.8):
            for dx in (-0.11, 0.11):
                part.blob((x + dx, s * (MAIN + 0.34), z), (0.06, 0.05, 0.06), "zinc", rings=4, sides=6)


def takeoff():
    part = Part("market_street_takeoff")
    steam.valve(part, MAIN, OFF)
    part.at(0.72, 0, 0)
    steam.bellows(part, MAIN)
    part.at()
    # Drain below the tee, with a square key and a downturned outlet.
    part.tube(rounded_path([(0, 0, -0.9), (0, 0, -1.23), (0, -0.45, -1.23), (0, -0.45, -1.46)], 0.09, 4), 0.045, "brass", 8)
    part.box((0, -0.24, -1.23), (0.15, 0.14, 0.15), "steel")
    part.box((0.12, -0.24, -1.23), (0.15, 0.06, 0.06), "brass")
    return part.build()


def main_length(mended=False):
    """6 m of the main along +X, its middle at the origin, on one bracket."""
    part = Part("market_street_main")
    if mended:
        steam.sleeve(part, (0.55, 0, 0), (1.45, 0, 0), MAIN, "iron")
    part.main([(-3, 0, 0), (3, 0, 0)], MAIN, "glazed", [(0, 0, 0)], 36)
    for x in (-3, -1.5, 1.7):
        part.tube([(x - 0.012, 0, 0), (x + 0.012, 0, 0)], MAIN + 0.006, "timber", 36, smooth=False, caps=False)
    collar(part, (-0.27, 0, 0), (0.27, 0, 0))
    bracket(part, 0)
    for side in (-1, 1):
        part.tube([(-0.31, side * 0.85, -0.75), (0.31, side * 0.85, -0.75)], 0.17, "zinc", 10)
    return part.build()


def main_rise():
    """The main comes from +X at z = 0, turns up at the origin and goes into the wall at y = OFF, 8 m higher."""
    part = Part("market_street_rise")
    up = 8.0
    part.main(rounded_path([(2.0, 0, 0), (0, 0, 0), (0, 0, up), (0, OFF + 0.2, up)], 1.35, 9), MAIN, "glazed", [(1.58, 0, 0), (0, 0, 1.68), (0, 0, up - 1.72), (0, OFF, up)], 36)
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
    part.main(rounded_path([(side * 2.0, 0, 0), (0, 0, 0), (0, OFF + 0.2, 0)], 1.2, 9), MAIN, "glazed", [(side * 1.65, 0, 0), (0, OFF, 0)], 36)
    collar(part, (side * 1.36, 0, 0), (side * 1.94, 0, 0))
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
    stalls.carpenter_counter(part, -w / 2 + 0.25, w / 2 - 0.25, 0.08, 1.22, top, 73 if tall else 79, "panels" if tall else "slats")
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
    if lit:
        displays.booth(part, {3: "glass", 9: "bakery"}.get(seed, "tea"), x, ww, c - hh / 2, c + hh / 2)
    else:
        part.box((x, 0.22, c), (ww, 0.03, hh), "night")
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
    stalls.carpenter_counter(part, -w / 2 + 0.1, w / 2 - 0.1, 0.08, 1.02, top, 41, "zinc")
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
    stalls.carpenter_counter(part, -w / 2 + 0.12, w / 2 - 0.12, 0.1, 0.86, 0.97, seed * 29, {21: "zinc", 22: "herringbone", 23: "cloth", 26: "panels"}[seed])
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
    stalls.carpenter_counter(part, 0.0, w, 0.02, 0.84, top, 99, "herringbone")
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
    # Boarded back and side with framed doorway, shelves, ladle rack, duckboard & stool.
    stalls.framed_panel(part, 0, w, 0, 2.6, d, 97)
    for x in (0, w * 0.36, w * 0.7, w):
        stalls.timber_post(part, x, d, 0, 2.72)
    part.box((w / 2, d, 2.68), (w + 0.2, 0.17, 0.1), "stall_frame")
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
    part.box((0, 0, -8.92), (4.3, 3.0, 0.36), "stone_dark", 0.94)
    for x in (-1.1, 1.1):
        part.box((x, 0, 0.045), (0.82, 1.3, 0.12), "iron")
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
    "market-street-main-mended": lambda: main_length(True),
    "market-street-takeoff": takeoff,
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
    **{f"market-street-ware-spread-{trade}": partial(stalls.ware_spread, trade) for trade in displays.SPREADS},
    **{f"market-street-ware-spread-{trade}-more": partial(stalls.ware_spread, trade, True) for trade in ("fish", "fittings", "bread", "glass", "rope", "tools", "cloth")},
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
    **fronts.MODELS,
    **{f"market-street-walker-{i}": partial(walker, i) for i in range(3)},
}
