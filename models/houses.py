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
    "brick_soot": "#392a28",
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
    """A brick chimney, 2.6 m to the cap, with a step at its foot and clay pots. Smoke has blackened its crown. It goes 1.2 m into the roof."""
    part = Part("house_chimney")
    rng = random.Random(pots)
    part.box((0, 0, 0.7), (wide - 0.3, 0.72, 3.8), "brick")
    part.box((0, 0, 0.05), (wide, 0.92, 0.5), "brick")
    part.box((0, 0, 0.34), (wide + 0.06, 0.98, 0.09), "lead")
    for i, z in enumerate((2.02, 2.16, 2.3)):
        part.box((0, 0, z), (wide - 0.22 + i * 0.12, 0.8 + i * 0.12, 0.14), "brick_soot")
    part.box((0, 0, 2.44), (wide + 0.12, 1.12, 0.14), "house_coping")
    part.box((0, 0, 2.54), (wide - 0.3, 0.6, 0.12), "house_coping")
    for i in range(pots):
        pot(part, ((i + 0.5) / pots - 0.5) * (wide - 0.4), rng.uniform(-0.05, 0.05), 2.56, rng)
    return part.build()


def stack():
    """The tall chimney of a workshop: a square foot, then 15 m of round brick that narrows, held by iron hoops. A ring near the top takes Pom."""
    part = Part("house_stack")
    part.box((0, 0, 1.0), (2.2, 2.2, 2.1), "brick")
    part.box((0, 0, 2.12), (2.5, 2.5, 0.2), "house_coping")
    part.box((0, 0, 0.2), (2.4, 2.4, 0.4), "house_coping")
    for x, y, sx, sy in ((0, -1.1, 0.9, 0.06), (0, 1.1, 0.9, 0.06)):
        part.box((x, y, 0.85), (sx, sy, 1.1), "iron")
    part.tube([(0, 0, 2.2), (0, 0, 2.9), (0, 0, 13.6)], [0.98, 0.86, 0.62], "brick", 14, caps=False)
    part.tube([(0, 0, 13.6), (0, 0, 14.0), (0, 0, 14.3), (0, 0, 14.9), (0, 0, 15.0)], [0.62, 0.78, 0.84, 0.84, 0.74], "brick_soot", 14)
    part.tube([(0, 0, 14.85), (0, 0, 15.02)], [0.92, 0.88], "house_coping", 14, smooth=False)
    part.tube([(0, 0, 15.0), (0, 0, 15.04)], 0.5, "night", 14)
    for z in (4, 6.2, 8.4, 10.6, 12.6):
        hoop(part, 0, 0, z, 0.885 - (z - 2.9) * 0.0224 + 0.03, high=0.1)
    part.swing_ring(13.4, 1.6, 0.625, 12.6, 0.645, [TAU * i / 6 for i in range(6)])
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


def skylight(glass):
    """A ridge of glass on a low curb, 2 m by 3.2 m, over a room that has its lamps on or off."""
    part = Part("house_skylight")
    part.box((0, 0, 0.2), (2.0, 3.2, 0.44), "lead")
    for s in (-1, 1):
        # One unit of UV is one pane, counted from the curb. The export turns the second one over.
        corners = [(s * 0.95, -1.55, 0.42), (s * 0.95, 1.55, 0.42), (0, 1.55, 1.0), (0, -1.55, 1.0)]
        part.add(corners, [(0, 1, 2, 3) if s > 0 else (3, 2, 1, 0)], glass, uvs=[(9 * s, 1), (9 * s + 8, 1), (9 * s + 8, -1), (9 * s, -1)])
        for k in range(5):
            y = -1.55 + k * 0.775
            part.beam((s * 0.97, y, 0.44), (0, y, 1.03), 0.06, "lead")
        for k in range(8):
            y = -1.1625 + k * 0.3875
            if k % 2 == 0:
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
    """A cowl that the wind turns, on a lead box. Curved vanes stand around it under a domed cap."""
    part = Part("house_vent")
    part.box((0, 0, 0.2), (1.0, 1.0, 0.5), "lead", 0.9)
    part.box((0, 0, 0.47), (1.04, 1.04, 0.05), "lead")
    part.tube([(0, 0, 0.48), (0, 0, 0.72)], 0.24, "iron", 16)
    part.tube([(0, 0, 0.7), (0, 0, 0.74)], 0.4, "lead", 18, smooth=False)
    part.tube([(0, 0, 0.74), (0, 0, 1.04)], 0.27, "night", 12)
    for i in range(18):
        a, b = TAU * i / 18, TAU * (i + 0.8) / 18
        (ax, ay), (bx, by) = (0.39 * math.cos(a), 0.39 * math.sin(a)), (0.29 * math.cos(b), 0.29 * math.sin(b))
        part.add([(ax, ay, 0.73), (bx, by, 0.73), (bx, by, 1.05), (ax, ay, 1.05)], [(0, 1, 2, 3)], "lead")
    part.tube([(0, 0, 1.03), (0, 0, 1.07), (0, 0, 1.15), (0, 0, 1.2), (0, 0, 1.22)], [0.42, 0.41, 0.3, 0.15, 0.03], "lead", 18)
    return part.build()


def main():
    """A steam main that comes over the edge of a roof and dives down along the wall. The edge is at y = -2.5."""
    part = Part("house_main")
    path = rounded_path([(0, 2.5, -0.2), (0, 2.5, 0.8), (0, -2.95, 0.8), (0, -2.95, -9)], 0.8, 6)
    part.main(path, 0.5, "glazed", [(0, 1.32, 0.8), (0, -1.98, 0.8), (0, -2.95, -0.28), (0, -2.95, -4.48), (0, -2.95, -8.8)], 16)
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


def bench_frame(p):
    """A repairer's bench under a striped, sloping canvas."""
    for x in (-1.22, 1.22):
        for y, h in ((-.65, 1.95), (.65, 2.35)):
            p.box((x, y, .08), (.26, .26, .16), "lead")
            p.beam((x, y, 0), (x, y, h), .075, "wood")
        p.beam((x, -.8, 1.9), (x, .8, 2.4), .08, "wood")
        p.beam((x, .63, 1.54), (x, .08, 2.18), .055, "wood")
    for i in range(9):
        x = (i - 4) * .31
        p.at(x, 0, 2.2, rx=.3)
        p.box((0, 0, 0), (.31, 1.8, .036), "awning" if i % 3 else "house_coping")
        p.at()
        p.box((x, -.85, 1.86), (.31, .045, .18), "awning" if i % 3 else "house_coping")
    for x in (-.9, .9):
        for y in (-.17, .43):
            p.box((x, y, .42), (.09, .09, .84), "wood")
    for i in range(4):
        p.box((0, -.16 + i * .2, .85), (2.1, .19, .08), "wood")
    p.box((0, .14, .22), (1.9, .58, .06), "wood")
    for z in (.29, .36, .43):
        p.box((.25, .12, z), (1.22, .4, .065), "wood")


def bench():
    p = Part("roof_bench")
    bench_frame(p)
    for x, y, h in ((.73, .3, .33), (.43, .17, .18), (-.75, .32, .24)):
        p.tube([(x, y, .89), (x, y, .89 + h)], .13, "lead", 10)
        p.tube([(x, y, .91), (x, y, .86 + h)], .134, "awning", 10)
    return p.build()


def repairs():
    """Rolls of roofing felt, a tar pail and boards over a fresh patch."""
    p = Part("roof_repair")
    p.box((0, 0, .024), (2.5, 1.34, .055), "iron")
    for x in (-.92, -.57):
        p.tube([(x, -.55, .22), (x, .55, .22)], .17, "lead", 12)
        p.tube([(x, -.57, .22), (x, .57, .22)], .06, "wood", 8)
    p.tube([(.68, .28, .05), (.68, .28, .42)], [.15, .19], "lead", 12)
    p.tube([(.68, .28, .42), (.68, .28, .43)], .17, "iron", 12)
    p.tube([(.49, .28, .38), (.58, .28, .61), (.78, .28, .61), (.87, .28, .38)], .014, "iron", 5)
    for i in range(3):
        p.box((.43, -.52 + i * .18, .08), (1.48, .17, .06), "wood")
    return p.build()


def loft():
    p = Part("roof_loft")
    for x in (-.88, .88):
        for y in (-.35, .35):
            p.box((x, y, .39), (.1, .1, .8), "wood")
        p.beam((x, -.35, .06), (x, .35, .8), .07, "wood")
    p.box((0, 0, 1.22), (2, .9, 1.05), "wood")
    for z in (.86, 1.35):
        p.box((0, -.55, z), (2.14, .38, .055), "wood")
        for x in (-.72, -.24, .24, .72):
            p.box((x, -.46, z + .15), (.24, .03, .26), "iron")
            p.box((x, -.48, z + .32), (.32, .08, .04), "lead")
    for s in (-1, 1):
        p.at(0, s * .3, 1.91, rx=-s * .53)
        p.box((0, 0, 0), (2.24, .75, .085), "lead")
    p.at()
    for x in (-1, 1):
        p.add([(x, -.5, 1.72), (x, .5, 1.72), (x, 0, 2.08)], [(0, 1, 2) if x > 0 else (2, 1, 0)], "wood")
    return p.build()


def bucket(p, x, y, z=0, tall=0.3, mat="zinc"):
    p.tube([(x, y, z), (x, y, z + tall)], [0.1, 0.145], mat, 14, caps=False)
    p.tube([(x, y, z + 0.01), (x, y, z + 0.02)], 0.1, mat, 14)
    p.tube([(x, y, z + tall * 0.8), (x, y, z + tall * 0.81)], 0.132, "night", 14)
    p.tube([(x - 0.145, y, z + tall), (x - 0.1, y + 0.1, z + tall + 0.02), (x + 0.1, y + 0.1, z + tall + 0.02), (x + 0.145, y, z + tall)], 0.008, "iron", 4)


def ladder(p, long=2.9):
    """Leans on a wall at y = 0, from a foot 0.75 m in front of it."""
    top = math.sqrt(long * long - 0.75 * 0.75)
    for x in (-0.2, 0.2):
        p.beam((x, -0.78, 0.05), (x, -0.05, top + 0.05), 0.065, "wood")
    for i in range(int(long / 0.3)):
        t = (i + 0.6) * 0.3 / long
        p.tube([(-0.2, -0.78 + 0.73 * t, top * t + 0.05), (0.2, -0.78 + 0.73 * t, top * t + 0.05)], 0.016, "wood", 6)


def pails(p):
    """Where people draw water: a tin tub, a bucket and a can beside the foot of a tank."""
    p.tube([(0, 0, 0), (0, 0, 0.26)], [0.29, 0.35], "zinc", 18, caps=False)
    p.tube([(0, 0, 0.19), (0, 0, 0.2)], 0.33, "night", 18)
    p.tube([(0, 0, 0.255), (0, 0, 0.275)], 0.36, "zinc", 18, smooth=False)
    bucket(p, 0.56, 0.12)
    p.tube([(-0.5, 0.2, 0), (-0.5, 0.2, 0.3)], 0.12, "hill_shutter", 14)
    p.tube(rounded_path([(-0.4, 0.2, 0.06), (-0.2, 0.2, 0.2), (-0.12, 0.2, 0.4)], 0.05, 3), 0.018, "hill_shutter", 6)


def leftovers(p):
    """What the slater left: slates on edge, a few bricks and the end of a roll of lead."""
    rng = random.Random(3)
    for i in range(9):
        y = i * 0.035
        p.add([(-0.25, y, 0), (0.25, y, 0), (0.25 + rng.uniform(-0.02, 0.02), y + 0.12, 0.44), (-0.25, y + 0.12, 0.44 + rng.uniform(-0.02, 0.02))] + [(-0.25, y + 0.014, 0), (0.25, y + 0.014, 0), (0.25, y + 0.134, 0.44), (-0.25, y + 0.134, 0.44)],
              [(0, 1, 2, 3), (7, 6, 5, 4), (3, 2, 6, 7), (1, 5, 6, 2), (4, 0, 3, 7)], "slates")
    for x, y, z in ((0.48, 0.1, 0), (0.48, 0.23, 0), (0.6, 0.16, 0.08), (0.83, 0.05, 0)):
        p.box((x + rng.uniform(-0.03, 0.03), y, z + 0.04), (0.23, 0.11, 0.075), "brick")
    p.tube([(-0.75, -0.2, 0.09), (-0.62, 0.3, 0.09)], 0.09, "lead", 14)
    p.box((-0.52, 0.04, 0.012), (0.34, 0.5, 0.012), "lead")


def sweep(p):
    """Brush, rods and an ash pail against the foot of a chimney at y = 0."""
    for i, (x, lean) in enumerate(((0.1, 0.2), (0.17, 0.28), (0.25, 0.23))):
        p.tube([(x, -lean, 0.02), (x + 0.12 - i * 0.06, -0.05, 1.5 + 0.1 * i)], 0.014, "wood", 5)
    for i in range(22):
        a = TAU * i / 22
        p.beam((0.2, -0.07, 1.58), (0.2 + 0.17 * math.cos(a), -0.07 + 0.05 * math.sin(a * 3), 1.6 + 0.17 * math.sin(a)), 0.012, "night")
    bucket(p, -0.28, -0.24, 0, 0.32, "iron")
    p.tube([(-0.28, -0.24, 0.25), (-0.28, -0.24, 0.36)], [0.125, 0.02], "lead", 9)


def tarp(p):
    """A sheet of tarred canvas over a leak, held down by bricks and a board."""
    rng = random.Random(8)
    n, m = 8, 7
    w, d = 1.9, 1.5
    verts = []
    for j in range(m + 1):
        for i in range(n + 1):
            edge = min(i, n - i, j, m - j)
            verts.append(((i / n - 0.5) * w + rng.uniform(-0.03, 0.03), (j / m - 0.5) * d + rng.uniform(-0.03, 0.03), 0.012 if edge == 0 else 0.03 + rng.uniform(0, 0.055)))
    p.add(verts, [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(m) for i in range(n)], "tar", True)
    for x, y in ((-0.82, -0.6), (0.84, -0.56), (0.8, 0.6)):
        p.box((x, y, 0.07), (0.23, 0.11, 0.075), "brick")
    p.box((-0.72, 0.1, 0.075), (0.16, 1.7, 0.03), "wood")


def small(name, draw):
    def build():
        p = Part(name.replace("-", "_"))
        draw(p)
        return p.build()
    return {name: build}


def garden():
    from city import leaves
    p = Part("roof_garden")
    rng = random.Random(4)
    for x, y in ((-.68, .26), (.56, .28), (-.33, -.48)):
        for s in (-1, 1):
            p.box((x + s * .54, y, .22), (.05, .62, .44), "wood")
            for i in range(3):
                p.box((x, y + s * .32, .08 + i * .145), (1.14, .05, .125), "wood")
        p.box((x, y, .37), (1.06, .6, .04), "iron")
        for dx in (-.32, 0, .32):
            leaves(p, (x + dx, y, .53), (.2, .21, .16), 18, "leaf", rng, .16)
    return p.build()


def washing():
    p = Part("roof_wash")
    for x in (-1.32, 1.32):
        p.box((x, 0, .12), (.34, .34, .24), "house_coping")
        p.beam((x, 0, .2), (x, 0, 2), .07, "wood")
    p.tube([(-1.32, 0, 1.94), (0, 0, 1.81), (1.32, 0, 1.94)], .016, "lead", 5)
    for i, mat in enumerate(("awning", "house_coping", "hill_shutter", "house_coping")):
        x = (i - 1.5) * .62
        high = 1.81 + abs(x) * .1
        for s in (-1, 1):
            p.box((x + s * .21, 0, high), (.034, .07, .14), "wood")
        for s in (-1, 1):
            p.at(x, 0, high, rz=math.copysign(.1, x), rx=.14 * s)
            p.box((0, 0, -.42), (.55, .02, .88), mat)
    return p.build()


def gallery():
    """Fire escape along a pair of upper floors. Doors open onto both landings, and a ladder slides down from the lower one."""
    p = Part("mill_gallery")
    for s in (-1, 1):
        x, z = s * 3.12, 1.6 + s * 1.6
        p.box((x, -.61, z - .09), (1.44, 1.28, .18), "lead")
        p.box((x, -.14, z + 1.12), (1.42, .28, 2.28), "iron")
        p.box((x, -.295, z + 1.08), (1.2, .06, 2.16), "awning")
        p.box((x, -.34, z + 1.52), (.8, .05, .64), "skylight")
        for dx in (-.64, .64):
            p.beam((x + dx, 0, z - 1.15), (x + dx, -1.17, z - .12), .1, "iron")
            p.beam((x + dx, -1.21, z), (x + dx, -1.21, z + 1.1), .065, "iron")
        for h in (.56, 1.08):
            p.beam((x - .72, -1.21, z + h), (x + .72, -1.21, z + h), .055, "iron")
            p.beam((x + s * .68, 0, z + h), (x + s * .68, -1.21, z + h), .055, "iron")
    for i in range(16):
        p.box((-2.25 + i * .3, -.62, .2 * i + .12), (.34, 1.18, .08), "lead")
    for y in (-.1, -1.17):
        p.beam((-2.46, y, -.12), (2.46, y, 3.16), .19, "iron")
    for h in (.56, 1.08):
        p.beam((-2.48, -1.21, h), (2.48, -1.21, 3.2 + h), .06, "iron")
    for i in range(1, 4):
        p.box(((i - 2) * 1.2, -1.21, .8 * i + .5), (.065, .065, 1.22), "iron")
    for x in (-3.98, -3.52):
        p.beam((x, -1.3, -2.5), (x, -1.3, 1.1), .05, "iron")
    for i in range(12):
        p.beam((-3.98, -1.3, -2.35 + i * .3), (-3.52, -1.3, -2.35 + i * .3), .032, "iron")
    return p.build()


def hoist():
    p = Part("mill_hoist")
    for x in (-1.43, 1.43):
        p.beam((x, 0, 2.58), (x, -1.18, 3.47), .1, "iron")
        p.beam((x, 0, 3.65), (x, -1.36, 3.45), .13, "iron")
        p.box((x, -.25, .38), (.16, .5, .76), "wood")
    p.at(0, -.68, 3.61, rx=.15)
    p.box((0, 0, 0), (3.24, 1.5, .09), "lead")
    for i in range(-4, 5):
        p.box((i * .35, 0, .055), (.025, 1.5, .045), "iron")
    p.at()
    p.beam((0, 0, 4.2), (0, -1.87, 4.2), .19, "iron")
    p.beam((0, 0, 5.2), (0, -1.76, 4.26), .08, "iron")
    p.tube([(-.11, -1.71, 4), (.11, -1.71, 4)], .18, "awning", 10)
    p.tube([(0, -1.78, 4), (0, -1.78, 3.24), (0, -1.9, 3.16), (0, -1.98, 3.27)], .028, "iron", 5)
    return p.build()


def chair():
    """A slatted chair and a pot of herbs."""
    from city import leaves
    p = Part("roof_chair")
    for x in (-.25, .25):
        p.beam((x, -.24, 0), (x, -.24, .63), .06, "wood")
        p.beam((x, .19, 0), (x, .31, .99), .06, "wood")
        p.beam((x, -.28, .64), (x, .26, .64), .065, "wood")
    for i in range(5):
        p.box((0, -.24 + .11 * i, .43), (.58, .095, .055), "wood")
    for i in range(3):
        p.box((0, .255 + i * .014, .71 + .11 * i), (.58, .055, .095), "hill_shutter")
    p.tube([(.59, 0, 0), (.59, 0, .28)], [.12, .17], "clay", 10)
    leaves(p, (.59, 0, .41), (.22, .22, .22), 32, "leaf", random.Random(7), .14)
    return p.build()


def service_door():
    """Ribbed steel doors to a roof plant room, with a louvred intake."""
    p = Part("roof_service")
    p.box((0, -.05, 1.18), (2.06, .22, 2.36), "iron")
    for s in (-1, 1):
        p.box((s * .475, -.16, 1.14), (.93, .08, 2.22), "door_red")
        for x in (.23, .46, .69):
            p.box((s * x, -.208, .78), (.035, .035, 1.4), "door_red")
        p.box((s * .475, -.21, 1.81), (.7, .06, .5), "iron")
        for i in range(5):
            p.box((s * .475, -.25, 1.62 + i * .09), (.68, .07, .035), "lead")
        for z in (.25, 1.12, 2):
            p.box((s * .91, -.22, z), (.2, .05, .075), "iron")
        p.tube([(s * .1, -.18, .88), (s * .1, -.29, .88), (s * .1, -.29, 1.2), (s * .1, -.18, 1.2)], .024, "lead", 6)
    p.box((0, -.22, 2.4), (2.3, .56, .09), "lead")
    p.box((0, -.22, .035), (2.12, .55, .07), "lead")
    return p.build()


MODELS = {
    "roof-service": service_door,
    "roof-chair": chair,
    "mill-gallery": gallery, "mill-hoist": hoist,
    "roof-bench": bench, "roof-repair": repairs, "roof-loft": loft, "roof-garden": garden, "roof-wash": washing,
    "house-pipes": lambda: pipes(False),
    "house-pipes-top": lambda: pipes(True),
    "house-lamp": door_lamp,
    "house-tank": tank,
    "house-chimney": lambda: chimney(1.3, 2),
    "house-chimney-row": lambda: chimney(3.0, 6),
    "house-stack": stack,
    "house-flue": flue,
    "house-skylight": lambda: skylight("rooflight_dark"),
    "house-skylight-lit": lambda: skylight("rooflight"),
    **small("roof-ladder", ladder), **small("roof-pails", pails), **small("roof-leftovers", leftovers), **small("roof-sweep", sweep), **small("roof-tarp", tarp),
    "house-hut": hut,
    "house-vent": vent,
    "house-main": main,
}
