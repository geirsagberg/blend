"""What stands on the roofs of the ordinary houses. The solid parts are repeated in `game/world/houses.ts` and have to match.

Everything stands at z = 0. Some of it reaches a little below, so that it sinks into a sloping roof."""

import math
import random

from kit import PALETTE, Part, rounded_path

TAU = 2 * math.pi
PALETTE |= {
    "slates": "#30363c",
    "house_coping": "#7d7a70",
    "lead": "#4a4f55",
    "clay": "#6d4231",
    "iron": "#23272b",
    "skylight": "#d98a35",
    "night": "#10181b",
    "glazed": "#9b968a",
    "collar": "#b98232",
}


def hoop(part, x, y, z, radius, mat="iron", high=0.07, sides=14):
    part.tube([(x, y, z), (x, y, z + high)], radius, mat, sides, smooth=False)


def pot(part, x, y, z, rng):
    """A clay chimney pot. No two are the same height."""
    h, r = rng.uniform(0.5, 0.95), rng.uniform(0.13, 0.17)
    part.tube([(x, y, z), (x, y, z + h - 0.12), (x, y, z + h)], [r * 1.2, r * 0.86, r * 1.12], "clay", 7, caps=False)


def tank():
    """A water tank of staves on a braced timber stand, 6.7 m to the tip of its lid."""
    part = Part("house_tank")
    legs = [(x, y) for x in (-1.15, 1.15) for y in (-1.15, 1.15)]
    for x, y in legs:
        part.box((x, y, 0.12), (0.5, 0.5, 0.24), "house_coping")
        part.beam((x, y, 0.2), (x * 0.94, y * 0.94, 2.7), 0.22, "wood")
    for (ax, ay), (bx, by) in ((legs[0], legs[1]), (legs[1], legs[3]), (legs[3], legs[2]), (legs[2], legs[0])):
        part.beam((ax, ay, 0.45), (bx * 0.95, by * 0.95, 2.45), 0.11, "wood")
        part.beam((bx, by, 0.45), (ax * 0.95, ay * 0.95, 2.45), 0.11, "wood")
        part.beam((ax, ay, 2.6), (bx, by, 2.6), 0.2, "wood")
    part.box((0, 0, 2.78), (2.9, 2.9, 0.16), "wood")
    part.tube([(0, 0, 2.9), (0, 0, 5.4)], 1.4, "wood", 14, caps=False, smooth=False)
    for z in (3.05, 3.6, 4.3, 5.1):
        hoop(part, 0, 0, z, 1.46, sides=14)
    part.tube([(0, 0, 5.4), (0, 0, 5.5), (0, 0, 6.45)], [1.7, 1.66, 0.12], "lead", 14, smooth=False)
    for i in range(7):
        a = TAU * i / 7
        part.beam((1.66 * math.cos(a), 1.66 * math.sin(a), 5.52), (0.12 * math.cos(a), 0.12 * math.sin(a), 6.48), 0.06, "lead")
    part.tube([(0, 0, 6.4), (0, 0, 6.7)], [0.16, 0.03], "lead", 8)
    part.tube(rounded_path([(0.5, 1.2, 0), (0.5, 1.2, 2.2), (0.5, 0.6, 2.7)], 0.3, 4), 0.09, "iron", 8)
    return part.build()


def chimney(wide, pots):
    """A brick chimney, 2.6 m to the cap, with a step at its foot and clay pots. It goes 1.2 m into the roof."""
    part = Part("house_chimney")
    rng = random.Random(pots)
    part.box((0, 0, 0.7), (wide - 0.3, 0.72, 3.8), "brick")
    part.box((0, 0, 0.05), (wide, 0.92, 0.5), "brick")
    part.box((0, 0, 0.34), (wide + 0.06, 0.98, 0.09), "lead")
    for i, z in enumerate((2.02, 2.16, 2.3)):
        part.box((0, 0, z), (wide - 0.22 + i * 0.12, 0.8 + i * 0.12, 0.14), "brick")
    part.box((0, 0, 2.44), (wide + 0.12, 1.12, 0.14), "house_coping")
    part.box((0, 0, 2.54), (wide - 0.3, 0.6, 0.12), "house_coping")
    for i in range(pots):
        pot(part, ((i + 0.5) / pots - 0.5) * (wide - 0.4), rng.uniform(-0.05, 0.05), 2.56, rng)
    return part.build()


def stack():
    """The tall chimney of a workshop: a square foot, then 15 m of round brick that narrows, held by iron hoops."""
    part = Part("house_stack")
    part.box((0, 0, 1.0), (2.2, 2.2, 2.1), "brick")
    part.box((0, 0, 2.12), (2.5, 2.5, 0.2), "house_coping")
    part.box((0, 0, 0.2), (2.4, 2.4, 0.4), "house_coping")
    for x, y, sx, sy in ((0, -1.1, 0.9, 0.06), (0, 1.1, 0.9, 0.06)):
        part.box((x, y, 0.85), (sx, sy, 1.1), "iron")
    part.tube([(0, 0, 2.2), (0, 0, 2.9), (0, 0, 13.6)], [0.98, 0.86, 0.62], "brick", 14, caps=False)
    part.tube([(0, 0, 13.6), (0, 0, 14.0), (0, 0, 14.3), (0, 0, 14.9), (0, 0, 15.0)], [0.62, 0.78, 0.84, 0.84, 0.74], "brick", 14)
    part.tube([(0, 0, 14.85), (0, 0, 15.02)], [0.92, 0.88], "house_coping", 14, smooth=False)
    part.tube([(0, 0, 15.0), (0, 0, 15.04)], 0.5, "night", 14)
    for z in (4, 6.2, 8.4, 10.6, 12.6):
        hoop(part, 0, 0, z, 0.885 - (z - 2.9) * 0.0224 + 0.03, high=0.1)
    # Rungs for the sweep.
    for i in range(24):
        z = 2.6 + i * 0.46
        r = 0.87 - (z - 2.9) * 0.0224
        part.box((0, r + 0.09, z), (0.36, 0.03, 0.03), "iron")
        for s in (-1, 1):
            part.box((s * 0.17, r + 0.04, z), (0.03, 0.14, 0.03), "iron")
    return part.build()


def flue():
    """A thin iron flue with a hat, held by three stays."""
    part = Part("house_flue")
    part.tube([(0, 0, -0.4), (0, 0, 3.4)], 0.17, "iron", 10)
    for z in (0.1, 1.3, 2.5):
        hoop(part, 0, 0, z, 0.21, "lead", 0.08, 10)
    part.tube([(0, 0, 3.55), (0, 0, 3.85)], [0.38, 0.04], "lead", 10, smooth=False)
    for i in range(3):
        a = TAU * i / 3
        part.beam((0.13 * math.cos(a), 0.13 * math.sin(a), 3.3), (0.13 * math.cos(a), 0.13 * math.sin(a), 3.6), 0.03, "iron")
        part.beam((0.17 * math.cos(a), 0.17 * math.sin(a), 2.5), (1.3 * math.cos(a), 1.3 * math.sin(a), 0), 0.025, "iron")
    return part.build()


def skylight():
    """A ridge of glass on a low curb, 2 m by 3.2 m. A pane or two on each side is lit."""
    part = Part("house_skylight")
    part.box((0, 0, 0.2), (2.0, 3.2, 0.44), "lead")
    for s in (-1, 1):
        for k in range(4):
            y0, y1 = -1.55 + k * 0.775, -1.55 + (k + 1) * 0.775
            corners = [(s * 0.95, y0, 0.42), (s * 0.95, y1, 0.42), (0, y1, 1.0), (0, y0, 1.0)]
            part.add(corners, [(0, 1, 2, 3) if s > 0 else (3, 2, 1, 0)], "skylight" if k == (1 if s > 0 else 2) else "night")
        for k in range(5):
            y = -1.55 + k * 0.775
            part.beam((s * 0.97, y, 0.44), (0, y, 1.03), 0.06, "lead")
        for k in range(8):
            y = -1.356 + k * 0.3875
            part.beam((s * 0.96, y, 0.43), (0, y, 1.02), 0.03, "lead")
        part.beam((s * 0.48, -1.55, 0.725), (s * 0.48, 1.55, 0.725), 0.035, "lead")
    for y in (-1.56, 1.56):
        part.add([(-0.95, y, 0.42), (0.95, y, 0.42), (0, y, 1.0)], [(0, 1, 2)], "lead")
    part.box((0, 0, 1.03), (0.16, 3.24, 0.08), "lead")
    return part.build()


def hut():
    """The hut over a stair, 2.8 m by 3.4 m, with a slate roof that leans back, a door and a lamp over it."""
    part = Part("house_hut")
    w, d = 1.4, 1.7
    part.add(
        [(-w, -d, 0), (w, -d, 0), (w, d, 0), (-w, d, 0), (-w, -d, 2.55), (w, -d, 2.55), (w, d, 1.9), (-w, d, 1.9)],
        [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)],
        "brick",
    )
    tilt = math.atan2(0.65, 2 * d)
    part.at(0, 0, 2.32, rx=-tilt)
    part.box((0, 0, 0), (3.2, 3.9, 0.14), "slates")
    part.box((0, -1.93, 0.02), (3.24, 0.08, 0.2), "lead")
    part.at()
    part.box((-0.35, -d - 0.03, 1.05), (1.0, 0.08, 2.1), "iron")
    part.box((-0.35, -d - 0.02, 2.16), (1.3, 0.14, 0.14), "house_coping")
    part.box((-0.35, -d - 0.2, 0.06), (1.4, 0.5, 0.12), "house_coping")
    part.box((-0.35, -d - 0.08, 1.5), (0.56, 0.03, 0.5), "skylight")
    part.box((-0.35, -d - 0.1, 1.5), (0.04, 0.03, 0.5), "iron")
    part.beam((0.62, -d, 2.1), (0.62, -d - 0.32, 2.14), 0.04, "iron")
    part.tube([(0.62, -d - 0.32, 2.12), (0.62, -d - 0.32, 1.98)], [0.05, 0.16], "iron", 10, smooth=False)
    part.tube([(0.62, -d - 0.32, 1.98), (0.62, -d - 0.32, 1.92)], 0.09, "lamp", 8)
    return part.build()


def vent():
    """A turning cowl on a lead box."""
    part = Part("house_vent")
    part.box((0, 0, 0.25), (1.1, 1.1, 0.6), "lead", 0.86)
    part.tube([(0, 0, 0.5), (0, 0, 0.8)], 0.26, "iron", 12)
    part.tube([(0, 0, 0.76), (0, 0, 0.9), (0, 0, 1.08), (0, 0, 1.2)], [0.34, 0.44, 0.4, 0.08], "lead", 12, smooth=False)
    return part.build()


def main():
    """A steam main that comes over the edge of a roof and dives down along the wall. The edge is at y = -2.5."""
    part = Part("house_main")
    path = rounded_path([(0, 2.5, -0.2), (0, 2.5, 0.8), (0, -2.95, 0.8), (0, -2.95, -9)], 0.8, 6)
    part.tube(path, 0.5, "glazed", 16)
    for a, b in (((0, 1.4, 0.8), (0, 1.25, 0.8)), ((0, -1.9, 0.8), (0, -2.05, 0.8)), ((0, -2.95, -0.2), (0, -2.95, -0.36)), ((0, -2.95, -4.4), (0, -2.95, -4.56)), ((0, -2.95, -8.7), (0, -2.95, -8.9))):
        part.tube([a, b], 0.6, "collar", 16, smooth=False)
    for y in (0.6, -1.3):
        part.box((0, y, 0.12), (0.8, 0.26, 0.4), "iron")
    return part.build()


def pipes(top):
    """Two pipes that climb a wall in the plane y = 0, one storey of 3.2 m. The last one bends over the edge of the roof, 1 m up."""
    part = Part("house_pipes")
    for x, r, mat, collar in ((-0.28, 0.17, "glazed", "collar"), (0.2, 0.1, "iron", "collar"), (0.5, 0.07, "iron", "iron")):
        y = -0.2 - r
        end = [(x, y, 1.25), (x, 1.3, 1.25), (x, 1.3, 0)] if top else [(x, y, 3.2)]
        part.tube(rounded_path([(x, y, 0), *end], 0.3, 3), r, mat, 7, caps=False)
        part.tube([(x, y, 0.1), (x, y, 0.22)], r * 1.35, collar, 7, caps=False, smooth=False)
    if not top:
        part.box((0.08, -0.06, 1.79), (1.3, 0.12, 0.12), "iron")
    return part.build()


def door_lamp():
    """A lamp with a tin shade on a bracket, for over a door. It hangs 0.75 m out from the wall at y = 0."""
    part = Part("house_lamp")
    part.box((0, -0.03, 0.1), (0.16, 0.06, 0.4), "iron")
    part.tube(rounded_path([(0, 0, 0.2), (0, -0.75, 0.3), (0, -0.75, 0)], 0.2, 4), 0.03, "iron", 6)
    part.tube([(0, -0.75, 0.05), (0, -0.75, -0.12)], [0.06, 0.27], "iron", 12, smooth=False)
    part.tube([(0, -0.75, -0.08), (0, -0.75, -0.2)], [0.12, 0.09], "lamp", 10)
    return part.build()


MODELS = {
    "house-pipes": lambda: pipes(False),
    "house-pipes-top": lambda: pipes(True),
    "house-lamp": door_lamp,
    "house-tank": tank,
    "house-chimney": lambda: chimney(1.3, 2),
    "house-chimney-row": lambda: chimney(3.0, 6),
    "house-stack": stack,
    "house-flue": flue,
    "house-skylight": skylight,
    "house-hut": hut,
    "house-vent": vent,
    "house-main": main,
}
