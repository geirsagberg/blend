"""Steam: a street in the lower city, at night in the rain, from a walkway 6 m up."""

import math

import air
import look
import numpy as np
import parts
from mesh import Mesh, Track, place, put, rounded
from people import figure

GRADE = {"exposure": 1.65, "glow": 0.6, "glow_from": 1.2, "contrast": 0.15, "shadows": (0.006, 0.010, 0.013), "vignette": 0.22, "paint": 2.5, "paint_from": 45.0, "paint_full": 200.0}
LEFT, RIGHT = -7.0, 7.0
WELL = (0.0, 96.0)  # where daylight comes down


def build():
    look.set_air(reach=95, floor=0, height=60, color=(0.030, 0.048, 0.060), glow=(0.085, 0.12, 0.125), sun=(0, 1, 0.05), focus=14)
    look.wet = 1.0
    eye = air.camera((-0.6, 0, 7.6), turn=(0.015, 1, -0.10), fov=76)
    if look.clay:
        look.set_air(reach=260, color=(0.55, 0.55, 0.55), glow=(0.75, 0.75, 0.75))
        air.plain_sky((0.8, 0.8, 0.8), 0.3)
        air.lamp((0, WELL[1], 30), 90000, (1, 1, 1), 4, spot=70)
        for y in (4, 20, 36, 54, 72):
            air.panel((0, y, 19), (0, 0.15, -1), 10, 14, 900, (1, 1, 1))

    street()
    houses()
    main_line()
    stalls()
    overhead()
    walkway()
    if not look.clay:
        night(eye)


def night(eye):
    air.plain_sky((0.10, 0.15, 0.18), 0.45)
    # Pale light falls down the well onto the square.
    pale = (0.72, 0.92, 1.0)
    air.lamp((0, WELL[1], 48), 60000, pale, 3, spot=36)
    air.shaft((0, WELL[1], 43), (0, WELL[1], 0), 6.5, 9.5, pale, 0.24)
    for y in (13, 31, 49, 67):
        air.lamp((RIGHT - 2.9, y, 4.1), 420, (1, 0.56, 0.24), 0.12)
    # Light from the walkway door behind us, on the rail and the nearest walls.
    air.lamp((-3.5, -0.9, 8.6), 110, (1, 0.6, 0.3), 0.3)
    for i, y in enumerate(STALLS):
        air.lamp((LEFT + 4.4, y, 2.25), 150, (1, 0.5, 0.18), 0.1)
    for y in (36.0, 41.2, 55.0):
        air.lamp((RIGHT - 3.9, y, 2.25), 150, (1, 0.5, 0.18), 0.1)
    air.rain(eye, 4200, wind=(-0.10, 0.02, -1.0), color=(0.62, 0.66, 0.64), strength=0.5, alpha=0.26)
    # Steam from the grates, the bathhouse and the kitchens.
    amber, slate = (0.50, 0.30, 0.15), (0.085, 0.105, 0.12)
    for foot, height, lean, seed, opacity in (((0.65, 24.3, 0), 9, 0.3, 4, 0.55), ((0.65, 46.3, 0), 14, -0.3, 2, 0.7), ((0.65, 68.3, 0), 17, 0.3, 3, 0.7), ((*STOVE, 4.3), 12, 0.35, 1, 0.65), ((RIGHT - 1.0, 64, 5.0), 17, -0.45, 5, 0.8)):
        air.steam(foot, height, lean, seed, sun=amber, sky=slate, light=(-0.8, -0.1, -0.35), opacity=opacity, start=0.035)


STOVE = (LEFT + 3.4, 27.0)  # its pipe rises between two stalls
STALLS = [8.0 + 5.1 * i + 2.3 * (i // 4) for i in range(12)]


def street():
    m = Mesh("street", seed=3)
    m.slab(LEFT, RIGHT, -20, 190, -0.4, 0, "setts")
    # The yards behind the houses, and the blocks across them.
    m.slab(-60, 60, -20, 190, -0.6, -0.02, "setts")
    for side in (-1, 1):
        m.slab(*sorted((side * 30, side * 42)), 0, 80, 0, 24, "far_stone")
    m.tube([(*STOVE, 0), (*STOVE, 4.3)], 0.13, "steel_dark", 14)
    m.lathe([(0.45, 0), (0.45, 0.9), (0.13, 1.1)], "steel_dark", 20, (*STOVE, 0), smooth=False)
    for x0, x1 in ((LEFT, LEFT + 1.6), (RIGHT - 1.6, RIGHT)):
        m.slab(x0, x1, -20, 88, 0, 0.14, "paving_wet", 0.03)
    # A gutter runs down the middle to iron grates.
    for y in np.arange(3, 90, 11):
        m.slab(0.35, 0.95, y, y + 0.6, 0.0, 0.015, "steel_dark")
    # The square under the well.
    m.slab(-15, 15, 86, 110, 0, 0.1, "paving_wet", 0.03)
    m.lathe([(2.6, 0.1), (2.6, 0.7), (2.3, 0.75), (2.2, 0.5), (0.01, 0.5)], "stone", 36, (0, 97, 0), smooth=False)
    m.lathe([(0.5, 0.5), (0.35, 1.6), (1.0, 2.0), (1.05, 2.1), (0.2, 2.0), (0.01, 2.6)], "stone", 20, (0, 97, 0))
    for y in (13, 31, 49, 67):
        parts.street_lamp(m, RIGHT - 1.9, y, 0.14, 4.4, rz=math.pi)
    m.build()


def houses():
    """Both sides of the street. Every block has a door on the pavement."""
    m = Mesh("houses", seed=11)
    kinds = [("brick", 5), ("works", 4), ("steel", 6), ("brick", 6), ("works", 5), ("steel", 5), ("brick", 5)]
    widths = [15, 12, 9, 15, 12, 12, 13]
    for side in (-1, 1):
        y = -14.0 if side < 0 else -8.0
        for i in range(8):
            kind, floors = kinds[(i * 2 + (3 if side > 0 else 0)) % 7]
            w = widths[(i + (2 if side > 0 else 0)) % 7]
            gap = (39.0, 50.0) if side < 0 else (28.0, 39.0)
            if y < gap[1] and y + w > gap[0]:
                # Make room for the viaduct.
                if gap[0] - y < 6:
                    y = gap[1]
                else:
                    w = gap[0] - y
            if y + w > 87:
                w = 87 - y
            if w < 5:
                break
            back = [0.0, 0.5, 0.0, 0.9][i % 4]
            if side < 0:
                m.at(place(LEFT - back, y, 0, rz=math.pi / 2))
            else:
                m.at(place(RIGHT + back, y + w, 0, rz=-math.pi / 2))
            h = parts.building(m, w, 9, floors, kind, "shop", seed=i * 3 + (side > 0), ground_h=4.0, mix=("steel",) if kind == "brick" else ())
            parts.downpipe(m, 0.35, 0, h - 0.6)
            parts.downpipe(m, w - 0.35, 0, h - 0.6)
            # Oriels and balconies break the wall line.
            if i % 2 == (side > 0):
                for f in range(1, min(4, floors - 1)):
                    z = 4.0 + (f - 1) * 3.2 + 0.05
                    a, b = w * 0.32, w * 0.68
                    m.slab(a, b, -1.15, 0, z - 0.14, z, "steel_dark", 0.01)
                    parts.railing(m, [(a, 0, z), (a, -1.12, z), (b, -1.12, z), (b, 0, z)], bars="upright")
                    for x in (a + 0.1, b - 0.1):
                        m.beam((x, -1.0, z - 0.12), (x, 0, z - 1.0), 0.08, 0.08, "steel_dark")
            if i % 3 == 0:
                parts.tank(m, w * 0.5, 4.5, h)
            else:
                parts.chimney(m, w * 0.3, 4, h, 3.6, 0.45)
            y += w
    m.at()
    # Beyond the square the street goes on.
    for side in (-1, 1):
        for i, y in enumerate((112, 126, 142, 160)):
            m.at(place(side * 15 if y < 126 else side * 9, y if side < 0 else y + 14, 0, rz=-side * math.pi / 2))
            parts.building(m, 14, 9, 5 + i % 2, "brick", None, seed=i + 40, sides=i == 0)
    m.at()
    for side in (-1, 1):
        m.at(place(side * 15, 86 if side < 0 else 112, 0, rz=-side * math.pi / 2))
        parts.building(m, 26, 9, 5, "works", "shop", seed=60 + side, ground_h=4.0)
    # It ends at a bathhouse.
    m.at(place(-12, 150, 0))
    parts.building(m, 24, 9, 7, "works", None, seed=70)
    m.at()
    m.build()


def main_line():
    """The main leaves the works on the right, runs down the street on brackets and drops into the bathhouse."""
    m = Mesh("main", seed=4)
    x, z, r = RIGHT - 1.55, 7.9, 0.72
    p = rounded([(x, -16, z), (x, 60, z), (x, 64, z), (x, 64, 3.0), (RIGHT + 0.6, 64, 3.0)], 1.7, 10)
    t = Track(p)
    parts.main(m, p, r, [*np.arange(6, 76, 6.0), t.length - 4.0, t.length - 1.0])
    for y in np.arange(-13, 60, 6.0):
        parts.bracket(m, (x, y, z), r, RIGHT + 0.05)
    # A branch feeds each boiler room.
    for y in (17, 41):
        b = rounded([(x, y, z), (x, y, z - 2.6), (RIGHT + 0.7, y, z - 2.6)], 0.9, 8)
        parts.main(m, b, 0.34, [1.1, Track(b).length - 1.0])
    # A valve you could turn.
    m.lathe([(0.12, z + r - 0.05), (0.12, z + r + 0.35), (0.04, z + r + 0.36), (0.04, z + r + 0.6)], "brass", 14, (x, 27, 0), smooth=False)
    ring = [(x + math.cos(a) * 0.32, 27 + math.sin(a) * 0.32, z + r + 0.58) for a in np.linspace(0, math.tau, 25)]
    m.tube(ring, 0.025, "door", 8, caps=False)
    for k in range(4):
        a = math.tau * k / 4
        m.rod((x, 27, z + r + 0.58), (x + math.cos(a) * 0.32, 27 + math.sin(a) * 0.32, z + r + 0.58), 0.016, "door")
    m.build()


def stalls():
    cloths = ["awning", "awning", "awning_dark"]
    made = {}
    for i, y in enumerate(STALLS):
        k = (i % 4, cloths[i % 3])
        if k not in made:
            made[k] = parts.stall(k[0], cloth=k[1]).data()
        put(made[k], place(LEFT + 4.35, y, 0.0, rz=math.pi / 2))
    for j, y in enumerate((36.0, 41.2, 55.0)):
        k = (1 + j % 2, "awning_dark")
        if k not in made:
            made[k] = parts.stall(k[0], cloth=k[1]).data()
        put(made[k], place(RIGHT - 3.9, y, 0.0, rz=-math.pi / 2))
    rng = np.random.default_rng(12)
    poses = ["walk", "stand", "walk", "read", "stand"]
    for i in range(34):
        y = rng.uniform(9, 100)
        x = rng.uniform(-0.8, 2.2) if y < 86 else rng.uniform(-8, 8)
        put(figure(poses[i % 5], i % 6), place(x, y, 0.0, rz=rng.uniform(0, 6.3) if poses[i % 5] != "walk" else rng.choice([0, math.pi]) + rng.normal(0, 0.2)))
    for i, y in enumerate((8.6, 13.4, 23.6, 34.0, 39.0)):
        put(figure("stand", i), place(LEFT + 3.1, y, 0.14, rz=-math.pi / 2))


def overhead():
    """The viaduct crosses the street through a gap in the houses. Above it all lies the underside of the terraces, with one well."""
    m = Mesh("viaduct", seed=5)
    track = Track([(70, 4.5, 15.6), (-70, 73.5, 15.6)])
    middle = 78.0
    parts.viaduct(m, track, [middle - 48, middle - 29, middle - 10, middle + 10, middle + 29, middle + 48], lambda x, y: 0.0, "lattice", rail=False, leg=(1.5, 1.8))
    m.build()
    from solar import train

    train(track, middle + 13, 3)

    c = Mesh("ceiling", seed=6)
    z = 34.0
    x0, x1, y0, y1 = -7.5, 7.5, WELL[1] - 8, WELL[1] + 9
    for a, b, d, e in ((-60, 60, -40, y0), (-60, 60, y1, 230), (-60, x0, y0, y1), (x1, 60, y0, y1)):
        c.slab(a, b, d, e, z, z + 2, "concrete")
    for y in np.arange(-30, 200, 12.0):
        for a, b in ((-60, x0 if y0 - 1 < y < y1 + 1 else 60), (x1, 60)):
            c.slab(a, b, y - 0.6, y + 0.6, z - 1.6, z, "concrete", 0.05)
    for a, b, d, e in ((x0 - 0.8, x0, y0 - 0.8, y1 + 0.8), (x1, x1 + 0.8, y0 - 0.8, y1 + 0.8), (x0, x1, y0 - 0.8, y0), (x0, x1, y1, y1 + 0.8)):
        c.slab(a, b, d, e, z - 2.2, z + 9, "concrete", 0.05)
    for x in (-26, 26):
        for y in np.arange(-18, 200, 24.0):
            parts.pier(c, x, y, z - 1.6, 0, 3.0, 3.0)
    c.build()


def walkway():
    """The footbridge we stand on, 6 m up, with a gate in the rail where a runner would go."""
    m = Mesh("walkway", seed=7)
    m.slab(LEFT, RIGHT, -1.4, 1.15, 5.86, 6.0, "steel_plate")
    for y in (-1.4, 1.1):
        m.ibeam([(LEFT, y, 5.72), (RIGHT, y, 5.72)], 0.18, 0.32, "steel_dark")
    parts.railing(m, [(LEFT, 1.1, 6.0), (RIGHT, 1.1, 6.0)], bars="wire")
    parts.railing(m, [(LEFT, -1.35, 6.0), (RIGHT, -1.35, 6.0)], bars="wire")
    m.build()
