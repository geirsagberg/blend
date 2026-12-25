"""Solar: late afternoon on a rooftop terrace, with a fan, a viaduct and stepped housing above the estuary."""

import math

import air
import land
import look
import numpy as np
import parts
import plants
from mesh import Mesh, Track, catmull, place, put
from textures import sky as texture_sky

SUN = look.direction(-60, 20)
WATER = -62.0
GRADE = {"exposure": 1.0, "glow": 0.3, "glow_from": 2.5, "contrast": 0.22, "vignette": 0.2, "shadows": (0.012, 0.012, 0.016), "paint": 3.0, "paint_from": 120.0, "paint_full": 700.0}


def slope(x, y):
    """The bank climbs to the right."""
    return WATER - 3 + 100 * np.clip((x - 6 - 10 * np.sin(y / 95)) / 170, 0, 1) ** 0.8


def build():
    look.set_air(reach=2600, floor=WATER, height=60, color=(0.30, 0.34, 0.40), glow=(1.15, 0.66, 0.30), sun=SUN, focus=5)
    look.stone, look.lamps = 1.6, 0.25
    air.camera((0, 0, 1.65), turn=(0.0, 1, 0.055), fov=80)
    if look.clay:
        air.plain_sky((0.8, 0.8, 0.8), 0.6)
        air.sun(SUN, 4.0, (1, 1, 1), 1.0)
    else:
        def tint(g, color, v):
            # Gold around the sun, and a deeper blue away from it.
            near = g.vmath("DOT_PRODUCT", v, tuple(SUN), out="Value").max(0) ** 3
            return g.mix(near * 0.85, g.times(color, (0.80, 0.92, 1.05)), g.times(color, (1.25, 0.72, 0.36)))

        air.sky(texture_sky("evening_road_01_puresky", "8k"), turn=-39 - 150, strength=0.55, tint=tint, horizon=(-0.02, 0.2, 0.9))
        air.sun(SUN, 11.0, (1.0, 0.60, 0.29), 0.7)

    terrace()
    planters()
    housing()

    m = Mesh("fan")
    parts.solar_fan(m, radius=25, mast=19, yaw=math.radians(-140), petals=10)
    # The fan's own terrace, on piers.
    m.slab(-13, 13, -12, 13, -1.6, 0, "concrete", 0.05)
    parts.railing(m, [(13, -12, 0), (13, 13, 0), (-13, 13, 0), (-13, -12, 0), (13, -12, 0)])
    for x in (-9, 9):
        for y in (-8, 9):
            parts.pier(m, x, y, -1.6, WATER + 11, 3, 3)
    m.build(place(-30, 56, -10))

    v = Mesh("viaduct")
    track = Track(catmull([(-330, 210, 11), (-200, 178, 11), (-90, 152, 11), (0, 142, 11), (70, 148, 11), (130, 170, 11), (190, 200, 11)], 16))
    start = 24.0
    parts.viaduct(v, track, [start + i * 38 for i in range(14)], lambda x, y: max(WATER - 4, float(slope(np.array(x), np.array(y)))), "arch", rise=15, lamps=38, leg=(3, 3))
    v.build()
    train(track, 372, 4)

    land.water(WATER)
    land.terrain("bank", slope, 0, 420, -40, 760, 12, "ground")
    far(slope)


def train(track, s, cars):
    for i in range(cars):
        mid = s - i * (parts.CAR + 0.75)
        a, b = track.at(mid - 6.3), track.at(mid + 6.3)
        d = b - a
        c = (a + b) / 2
        put(parts_car(1 if i == 0 else -1 if i == cars - 1 else 0), place(c[0], c[1], c[2], rz=math.atan2(-d[0], d[1])))


_cars = {}


def parts_car(cab):
    if cab not in _cars:
        _cars[cab] = parts.car(cab).data()
    return _cars[cab]


TURN = math.radians(9)  # our terrace sits at an angle to the view


def terrace():
    """Our roof: paving, a low wall to vault, and the way down."""
    m = Mesh("terrace")
    # Kept simple in plan: the wall crosses at 9 m, and turns to run beside us on the right.
    m.slab(-16, 11, -8, 9.4, -0.12, 0, "paving")
    m.slab(-16.2, 11.2, -8, 9.6, -1.5, -0.12, "concrete", 0.04)
    parts.parapet(m, [(-16, 9.2, 0), (4.6, 9.2, 0)])
    parts.parapet(m, [(6.6, 9.2, 0), (10.8, 9.2, 0)])
    parts.parapet(m, [(10.8, 9.2, 0), (10.8, -8, 0)])
    parts.parapet(m, [(-15.8, -8, 0), (-15.8, 9.2, 0)])
    # A stair goes down through the gap in the wall to the next terrace.
    m.at(5.6, 9.4, 0, rz=0)
    n = 14
    for i in range(n):
        m.slab(-0.95, 0.95, 0.3 * i, 0.3 * i + 0.34, -0.17 * (i + 1) - 0.14, -0.17 * (i + 1), "concrete", 0.015)
    for s in (-1, 1):
        parts.railing(m, [(s * 0.95, 0.05, 0), (s * 0.95, 0.3 * n, -0.17 * n)], bars="plain")
    m.at()
    m.slab(-15, 20, 13.4, 30, -2.6, -2.4, "paving")
    m.slab(-15.2, 20.2, 13.4, 30.2, -4.0, -2.6, "concrete", 0.04)
    parts.parapet(m, [(-15, 30, -2.4), (20, 30, -2.4), (20, 13.6, -2.4)])
    parts.parapet(m, [(-15, 13.6, -2.4), (-15, 30, -2.4)])
    for x, y, top in ((-12, 5, -1.5), (0, 5, -1.5), (8, 5, -1.5), (-11, 26, -4), (3, 26, -4), (16, 26, -4), (-11, 16, -4), (16, 16, -4)):
        parts.pier(m, x, y, top, WATER + 2, 2.4, 2.4)
    m.build(place(rz=TURN))


def planters():
    m = Mesh("planters", seed=4)
    trees, herbs = [], []

    def planter(x0, x1, y0, y1, z=0.0, h=0.62, n=2, scale=1.0):
        t = 0.14
        for a, b, c, d in ((x0, x1, y0, y0 + t), (x0, x1, y1 - t, y1), (x0, x0 + t, y0 + t, y1 - t), (x1 - t, x1, y0 + t, y1 - t)):
            m.slab(a, b, c, d, z, z + h, "concrete", 0.02)
        m.slab(x0 + t, x1 - t, y0 + t, y1 - t, z, z + h - 0.08, "soil")
        long = y1 - y0 > x1 - x0
        for i in range(n):
            f = (i + 0.5) / n
            x, y = ((x0 + x1) / 2, y0 + (y1 - y0) * f) if long else (x0 + (x1 - x0) * f, (y0 + y1) / 2)
            trees.append((x, y, z + h - 0.1, scale))
        # Herbs fill the bed and spill over its edge.
        for f in np.arange(0.35, max(x1 - x0, y1 - y0), 0.42):
            for side in (0.28, 0.72):
                x, y = (x0 + (x1 - x0) * side, y0 + f) if long else (x0 + f, y0 + (y1 - y0) * side)
                herbs.append((x, y, z + h - 0.1, 0.5 + 0.35 * ((len(herbs) * 0.618) % 1)))

    planter(-4.4, -3.2, 5.4, 8.6, n=2, scale=0.95)
    planter(-14.5, -10.5, 7.2, 8.4, n=2)
    planter(5.9, 7.1, 2.4, 6.6, n=2, scale=0.95)
    planter(-10, -2, 27.4, 28.8, -2.4, n=4)
    planter(4, 14, 27.4, 28.8, -2.4, n=5)
    planter(15.5, 17, 15, 25, -2.4, n=5)
    # A bench with a watering can.
    m.slab(-0.6, 1.2, 8.15, 8.6, 0.4, 0.46, "timber", 0.01)
    for x in (-0.4, 1.0):
        m.slab(x - 0.05, x + 0.05, 8.2, 8.55, 0, 0.4, "steel_dark")
    m.build(place(rz=TURN))
    low = [plants.shrub(i).data() for i in range(3)]
    for i, (x, y, z, k) in enumerate(herbs):
        put(low[i % 3], place(rz=TURN) @ place(x, y, z, rz=i * 1.7, scale=k))
    protos = [plants.citrus(i).data() for i in range(3)]
    for i, (x, y, z, k) in enumerate(trees):
        put(protos[i % 3], place(rz=TURN) @ place(x, y, z, rz=i * 2.1, scale=k * (0.94 + 0.05 * (i % 4))))


def housing():
    """Homes step up the bank on the right. Each block has its own offset, with stairs between blocks."""
    homes = [parts.home(k).data() for k in range(4)]
    rng = np.random.default_rng(5)
    shrubs = [plants.shrub(i).data() for i in range(3)] + [plants.shrub(3, flower="petal_pink").data()]
    vines = [plants.vine(i).data() for i in range(3)]
    trees = [plants.tree(i, 5.0, count=5000, leaf=0.22).data() for i in range(2)]
    m = Mesh("housing", seed=8)
    y = 24.0
    for b in range(9):
        units = int(rng.integers(3, 6))
        shift = 24 + 4 * math.sin(b * 1.7) + b * 2.0
        rows = int(rng.integers(8, 12))
        for k in range(rows):
            z = -14 + k * 3.2
            x = shift + k * 3.0
            lo, hi = (0, units) if k < rows - 2 else (int(rng.integers(0, 2)), units - int(rng.integers(0, 2)))
            for u in range(lo, hi):
                yy = y + u * 6.0
                jut = 0.0 if (u + k) % 3 else -0.9
                put(homes[int(rng.integers(0, 3))], place(x + jut, yy + 6.0, z, rz=-math.pi / 2))
                if rng.random() < 0.9:
                    for q in (1.0, 2.6, 4.3, 5.3):
                        s = rng.uniform(0.8, 1.6)
                        put(shrubs[int(rng.integers(0, 4))], place(x + jut + 0.35, yy + q, z + 0.6, rz=rng.uniform(0, 6), scale=s))
                if rng.random() < 0.85:
                    put(vines[int(rng.integers(0, 3))], place(x + jut + 0.1, yy + rng.uniform(1, 5), z + 0.8, rz=-math.pi / 2, scale=rng.uniform(0.9, 1.7)))
            # The roof of each row is the next one's terrace; the ends are solid walls.
            m.slab(x + 9, x + 14, y, y + units * 6, z - 0.3, z + 3.2, "concrete")
        x0, x1 = shift, shift + rows * 3.0
        m.slab(shift + 1, x1 + 14, y, y + units * 6, WATER, -14.3, "concrete", 0.05)
        top = -14 + rows * 3.2
        m.slab(x1 - 3.0 + 0.2, x1 + 12, y, y + units * 6, top - 0.3, top, "concrete", 0.03)
        parts.parapet(m, [(x1 - 2.8, y, top), (x1 - 2.8, y + units * 6, top)])
        for q in range(units):
            put(trees[(b + q) % 2], place(x1 + rng.uniform(0, 6), y + q * 6 + 3, top, rz=b + q * 2, scale=rng.uniform(0.6, 1.1)))
        # A public stair between blocks.
        gap = 5.0
        m.at(shift + 1, y + units * 6 + gap / 2, -14, rz=-math.pi / 2)
        parts.stair(m, 0, 0, 0, rows * 3.2 - 0.4, 2.6, tread=3.0 / 3.2 * 0.17 * 1.0)
        m.at()
        m.slab(x0 + 1, x1 + 14, y + units * 6, y + units * 6 + gap, WATER, -14.2, "concrete")
        y += units * 6 + gap
    m.build()


def far(height):
    land.ridge("shore", 2300, -3200, 3600, 210, 3, base=WATER)
    land.ridge("shore2", 3900, -5200, 5200, 420, 8, base=WATER)
    spots = land.scatter(260, 90, 400, 160, 740, 17, 2)
    land.quarter("up", height, spots, green=0.8, face=lambda x, y: -math.pi / 2, seed=4)
    # Fans on the far bank and up the hill keep the big one company.
    for x, y, z, r, yaw in ((190, 420, 40, 24, -140), (120, 560, 25, 24, -140), (-420, 900, -20, 30, -140), (-640, 1250, 0, 30, -140)):
        f = Mesh("fan_far")
        parts.solar_fan(f, radius=r, mast=22, yaw=math.radians(yaw), petals=8, rings=7, panes=3)
        f.slab(-8, 8, -8, 8, WATER - z - 5, 0, "concrete")
        f.build(place(x, y, z))
