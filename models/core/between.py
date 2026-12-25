"""Between: dusk, a few meters out from the terrace edge. A garden above, bathhouses in the vaults beneath, and the mains between them."""

import math

import air
import land
import look
import numpy as np
import parts
import plants
from mesh import Mesh, Track, catmull, place, put, rounded
from people import figure
from textures import sky as texture_sky

SUN = look.direction(8, 5)
WATER = -52.0
BAY, FIRST, BAYS = 15.0, 6.0, 6
END = FIRST + BAY * BAYS
STREET = -21.0
GRADE = {"exposure": 1.25, "glow": 0.5, "glow_from": 1.6, "contrast": 0.2, "vignette": 0.22, "paint": 3.0, "paint_from": 90.0, "paint_full": 500.0}


def bank(x, y):
    """Our side: a rock face the vaults are built against. It turns away at the end of the terrace."""
    t = np.clip((x + 8 + np.maximum(0, y - END) * 0.35) / 14, 0, 1)
    return STREET - 0.9 + (WATER - 8 - STREET) * t**0.7


def other(x, y):
    """The far bank, across the gap."""
    edge = 150 + 0.10 * y + 14 * np.sin(y / 70)
    return WATER - 8 + 92 * np.clip((x - edge) / 170, 0, 1) ** 0.7


def build():
    look.set_air(reach=520, floor=WATER, height=38, color=(0.15, 0.165, 0.27), glow=(1.0, 0.47, 0.27), sun=SUN, focus=5)
    air.camera((17.5, -5, -2.0), turn=(-0.56, 1, -0.10), fov=80)
    if look.clay:
        air.plain_sky((0.8, 0.8, 0.8), 0.75)
        air.sun(look.direction(35, 24), 3.2, (1, 1, 1), 2.0)

    deck()
    vaults()
    mains()
    garden()
    if not look.clay:
        dusk()

    track = Track(catmull([(-30, 74, 8.5), (-14, 80, 8.5), (8, 90, 8.5), (50, 106, 8.5), (105, 122, 8.5), (170, 130, 8.5)], 14))
    v = Mesh("viaduct")
    ground = lambda x, y: 0.0 if x < -1 and y < END else max(WATER - 4, float(other(np.array(x), np.array(y))), float(bank(np.array(x), np.array(y))))
    parts.viaduct(v, track, [2, 14, 26, 72, 118, 158, 196], ground, "steel", rise=9, lamps=24)
    v.build()
    from solar import train

    train(track, 92, 3)

    land.water(WATER)
    land.terrain("bank", bank, -60, 70, -40, 420, 6, "rock")
    land.terrain("other", other, 100, 520, -80, 900, 12, "rock")
    spots = land.scatter(230, 140, 420, 90, 800, 15, 3, keep=lambda x, y: x > 158 + 0.10 * y)
    land.quarter("across", other, spots, green=0.7, face=lambda x, y: -math.pi / 2, seed=2, floors=(3, 7))
    land.ridge("shore", 1900, -2600, 2600, 190, 5, base=WATER)
    # A lower bridge and the piers of others show how deep the gap is.
    b = Mesh("bridges")
    for pts, step in (([(-6, 150, -16), (60, 160, -16), (130, 180, -16)], 32), ([(-20, 330, -4), (80, 300, -4), (190, 330, -4)], 40)):
        t = Track(catmull(pts, 10))
        parts.viaduct(b, t, list(np.arange(0, t.length + 1, t.length / round(t.length / step))), lambda x, y: WATER - 4, "arch", rise=11, rail=False, lamps=18)
    b.build()


def dusk():
    air.sky(texture_sky("belfast_sunset_puresky", "8k"), turn=-118, strength=0.5, horizon=(-0.03, 0.14, 0.85))
    air.sun(SUN, 7.0, (1.0, 0.45, 0.2), 1.0)
    # Lamplight in the vaults, one lamp to a floor.
    for i in range(-1, BAYS):
        y = FIRST + (i + 0.5) * BAY
        for x, z, watts in ((-3.5, STREET + 4.6, 700), (-5.0, -10.6, 500), (-6.0, -4.2, 350)):
            air.lamp((x, y + (i % 2) * 3 - 1.5, z), watts, (1, 0.47, 0.17), 0.25)
    # Two vents: the stack on the quay and the chimney in the garden. The last sun is behind them.
    rose, blue = (1.0, 0.50, 0.32), (0.20, 0.19, 0.30)
    for foot, height, lean, seed, opacity in (((*STACK, STREET + 7.0), 48, 0.3, 4, 0.95), ((-5.6, 72, 6.4), 30, 0.5, 2, 0.9)):
        air.steam(foot, height, lean, seed, sun=rose, sky=blue, light=(0.55, 0.75, 0.3), opacity=opacity)
    # Warm breath over the pools.
    for i in range(0, 4):
        air.steam((-3.0, FIRST + (i + 0.5) * BAY, STREET + 0.4), 9, 0.2, 10 + i, sun=(0.55, 0.25, 0.10), sky=(0.16, 0.10, 0.08), light=(-0.7, 0.5, 0.2), opacity=0.45, start=0.13)


STACK = (5.6, 58.0)


def deck():
    """The terrace: a slab over arches, with a planted edge, on piers every 15 m."""
    m = Mesh("deck", seed=2)
    y0, y1 = FIRST - 2 * BAY, END
    m.slab(-60, 0, y0, y1, -1.1, 0, "concrete")
    # The edge beam carries a planter along the whole terrace.
    m.slab(0, 0.35, y0, y1, -1.5, 0.75, "concrete", 0.04)
    m.slab(-1.5, -1.25, y0, y1, 0, 0.7, "concrete", 0.03)
    m.slab(-1.25, 0, y0, y1, 0.3, 0.55, "soil")
    m.slab(0.35, 0.5, y0, y1, -0.35, -0.15, "coping", 0.02)
    m.build()

    f = Mesh("arches", seed=3)
    for i in range(-2, BAYS):
        a = FIRST + i * BAY
        # Local x runs along the terrace, and the arch faces out over the drop.
        f.at(place(-0.1, a, 0, rz=math.pi / 2))
        parts.arch_wall(f, 1.3, BAY - 1.3, -9.0, -2.4, -1.1, 0, 1.4, "concrete")
        parts.arch_wall(f, 1.3, BAY - 1.3, -9.0, -2.4, -1.1, 1.4, 17, "brick_vault", ring=None)
        f.at()
    for i in range(-2, BAYS + 1):
        a = FIRST + i * BAY
        parts.pier(f, -0.9, a, -9.0, STREET - 2, 2.2, 2.6, head=1.2, flare=0.25)
        f.slab(-2.2, 0.2, a - 1.3, a + 1.3, -9.0, -1.1, "concrete", 0.05)
        # Walls divide the vaults, all the way to the rock.
        f.slab(-18, -2, a - 1.3, a + 1.3, STREET, -1.1, "brick_vault")
    f.build()


def pool(m, x0, x1, y0, y1, z):
    """A raised pool with a stone rim and steps. z is the floor around it."""
    r = 0.4
    for a, b, c, d in ((x0, x1, y0, y0 + r), (x0, x1, y1 - r, y1), (x0, x0 + r, y0, y1), (x1 - r, x1, y0, y1)):
        m.slab(a, b, c, d, z, z + 0.6, "tile", 0.04)
    m.slab(x0 + r, x1 - r, y0 + r, y1 - r, z - 0.2, z + 0.42, "bath_water")
    m.slab(x0 - 0.35, x0, y0 + 1, y0 + 2.6, z, z + 0.3, "stone", 0.02)


def vaults():
    """Bathhouses fill the vaults: a brick front set back in each, galleries before it, pools on the lowest floor."""
    m = Mesh("baths", seed=6)
    folk = []
    for i in range(-1, BAYS):
        a = FIRST + i * BAY
        m.at(place(-0.1, a, 0, rz=math.pi / 2))
        x0, x1 = 1.3, BAY - 1.3
        back = [7.5, 10.5, 8.5, 9.5, 8, 9][i % 6]
        levels = [(-14.6, back - 6.2), (-8.4, back - 3.4)]
        # The front of the bathhouse, three stories high.
        keep = m.matrix
        m.matrix = keep @ np.array(place(x0, back, STREET))
        parts.facade(m, x1 - x0, 1, "bath", bays=3, h=6.4)
        m.matrix = keep @ np.array(place(x0, back, STREET + 6.4))
        parts.facade(m, x1 - x0, 1, "bath", bays=3, h=6.2)
        m.matrix = keep @ np.array(place(x0, back, STREET + 12.6))
        parts.facade(m, x1 - x0, 2, "brick", bays=4, h=3.6)
        m.matrix = keep
        for z, front in levels:
            m.slab(x0, x1, front, back, z - 0.35, z, "stone", 0.03)
            m.slab(x0, x1, front + 0.1, front + 0.45, z - 0.9, z - 0.35, "steel_dark", 0.02)
            parts.railing(m, [(x0, front + 0.12, z), (x1, front + 0.12, z)], bars="upright")
            for x in (x0 + 0.4, x0 + 4.4, x1 - 4.4, x1 - 0.4):
                m.beam((x, front + 0.3, z - 0.6), (x, back, z - 3.4), 0.18, 0.22, "steel_dark")
            for x in (x0 + 2.1, x0 + 6.2, x0 + 10.3):
                parts.wall_lamp(m, (x, back, z + 2.9))
        m.slab(x0, x1, -0.6, back, STREET - 0.6, STREET, "stone")
        # A stair joins the galleries, against the side wall.
        side = x1 - 0.9 if i % 2 else x0 + 0.9
        run = 5.2
        m.matrix = keep @ np.array(place(side, back - 0.6 - run, -14.6))
        parts.stair(m, 0, 0, 0, 6.2, 1.3, tread=run / 36)
        m.matrix = keep
        if i % 2 == 0:
            pool(m, x0 + 1.8, x1 - 1.4, 0.4, back - 2.6, STREET)
            for q in range(5):
                folk.append(("bathe", keep @ np.array(place(x0 + 2.8 + q * 1.6, 1.4 + (q * 2.3) % 3.2, STREET + 0.42, rz=q * 1.9)), q))
        else:
            pool(m, x0 + 2.6, x1 - 1.0, back - 5.4, back - 2.0, -14.6)
            for q in range(4):
                folk.append(("bathe", keep @ np.array(place(x0 + 3.6 + q * 1.9, back - 4.4 + (q % 2) * 1.2, -14.6 + 0.42, rz=q * 2.2)), q))
            pool(m, x0 + 1.4, x0 + 7, 0.6, 5, STREET)
        folk.append(("rail", keep @ np.array(place(x0 + 3.0 + i % 3, levels[1][1] + 0.55, -8.4, rz=math.pi)), i))
        folk.append(("stand", keep @ np.array(place(x0 + 7.4, levels[0][1] + 1.0, -14.6, rz=2.6)), i + 3))
        folk.append(("walk", keep @ np.array(place(x0 + 9.0, levels[1][1] + 1.6, -8.4, rz=-1.6)), i + 5))
    m.at()
    # The quay along the foot of the vaults.
    m.slab(-0.6, 7.5, -30, END, STREET - 0.8, STREET, "paving_wet", 0.04)
    m.slab(5.0, 7.2, -30, END, WATER - 4, STREET - 0.8, "brick")
    m.slab(-18, 7.2, END - 1.5, END, WATER - 4, STREET - 0.8, "brick")
    for y in np.arange(-24, END, 7.5):
        m.slab(7.2, 7.9, y - 0.7, y + 0.7, WATER - 4, STREET - 1.6, "brick", 0.05)
    parts.chimney(m, *STACK, STREET, 7.0, 0.8)
    parts.railing(m, [(7.3, -30, STREET), (7.3, END, STREET)], bars="upright")
    for y in np.arange(4, END, 15):
        parts.street_lamp(m, 6.6, y, STREET, 4.4, rz=math.pi)
    m.build()
    for pose, where, seed in folk:
        put(figure(pose, seed % 4), where)


def mains():
    """Three mains drop from the heat exchangers under the garden to the boiler house on the quay."""
    m = Mesh("mains", seed=5)
    for i, r in ((0, 1.05), (1, 1.05), (2, 0.95), (4, 0.95)):
        y = FIRST + i * BAY + 0.0
        p = rounded([(-1.0, y, -1.6), (1.75, y, -1.6), (1.75, y, -9.5), (3.0, y + 2.2, -14.0), (3.0, y + 2.2, STREET + 0.2)], 2.3, 12)
        t = Track(p)
        parts.main(m, p, r, [2.1, t.length - 1.0, *np.arange(6.4, t.length - 2, 4.6)])
        # Brackets hold it off the pier, and it lands in a cast foot.
        for z in (-5.0, -8.6):
            m.slab(-0.2, 1.75, y - 0.22, y + 0.22, z - 0.2, z + 0.2, "steel_dark", 0.02)
            m.lathe([(r * 1.02, z - 0.16), (r * 1.09, z - 0.16), (r * 1.09, z + 0.16), (r * 1.02, z + 0.16)], "steel_dark", 32, (1.75, y, 0), smooth=False)
        m.lathe([(r * 1.7, STREET), (r * 1.7, STREET + 0.5), (r * 1.25, STREET + 0.9), (r * 1.1, STREET + 0.9)], "stone", 32, (3.0, y + 2.2, 0), smooth=False)
        # Up on the deck the main starts in a brick valve house.
        m.slab(-1.6, 0.9, y - r - 0.35, y + r + 0.35, -3.0, -0.5, "concrete", 0.05)
    m.build()


def garden():
    """Lawns, a pergola and trees on the terrace, with the fan behind them."""
    m = Mesh("garden", seed=9)
    m.slab(-60, -4.6, FIRST - 30, END, 0, 0.06, "grass")
    m.slab(-4.6, -1.5, FIRST - 30, END, 0, 0.03, "paving")
    # A pergola over the path to the bridge.
    for y in np.arange(40, 53, 3.0):
        for x in (-4.2, -1.9):
            m.slab(x - 0.09, x + 0.09, y - 0.09, y + 0.09, 0, 2.6, "timber", 0.01)
        m.slab(-4.7, -1.4, y - 0.05, y + 0.05, 2.6, 2.78, "timber", 0.01)
    for x in (-4.2, -1.9):
        m.slab(x - 0.05, x + 0.05, 39.6, 52.4, 2.45, 2.6, "timber", 0.01)
    # A tea house and a glasshouse, with their doors on the path.
    m.at(place(-6.2, 31, 0, rz=math.pi / 2))
    parts.facade(m, 9, 1, "steel", bays=3, h=3.4)
    m.slab(0, 9, 0.15, 5, 0, 3.3, "concrete")
    m.slab(-0.6, 9.6, -1.6, 5.4, 3.4, 3.65, "concrete", 0.04)
    for x in (0.2, 4.5, 8.8):
        m.slab(x - 0.07, x + 0.07, -1.4, -1.26, 0, 3.4, "steel_dark")
    m.at()
    # The vent that lets steam up through the garden.
    parts.chimney(m, -5.6, 72, 0, 6.5, 0.9)
    for y in (9, 17, 34, 57, 66):
        parts.street_lamp(m, -5.0, y, 0, 3.4)
    m.build()

    f = Mesh("fan")
    parts.solar_fan(f, radius=26, mast=17, tilt=58, yaw=math.radians(35), petals=10)
    f.build(place(-26, 44, 0))

    rng = np.random.default_rng(3)
    trees = [plants.tree(i, 6.0).data() for i in range(3)]
    for i, (x, y, k) in enumerate(((-9, 12, 0.9), (-14, 25, 1.0), (-8.5, 26, 0.85), (-16, 18, 1.1), (-12, 54, 1.0), (-9, 77, 0.8), (-20, 66, 1.2), (-24, 34, 1.2), (-7.5, 86, 0.8), (-18, 90, 1.1))):
        put(trees[i % 3], place(x, y, 0, rz=i * 1.3, scale=k))
    shrubs = [plants.shrub(i).data() for i in range(3)] + [plants.shrub(3, flower="petal_pink").data()]
    vines = [plants.vine(i, length=3.4 - i * 0.6, width=2.2, strands=26, flower="petal_pink" if i == 1 else None).data() for i in range(3)]
    y = -10.0
    while y < END - 1:
        put(shrubs[int(rng.integers(0, 4))], place(-0.6, y, 0.45, rz=rng.uniform(0, 6), scale=rng.uniform(0.8, 1.5)))
        if rng.random() < 0.42:
            put(vines[int(rng.integers(0, 3))], place(0.2, y, 0.72, rz=math.pi / 2, scale=rng.uniform(0.7, 1.25)))
        y += rng.uniform(0.7, 1.3)
    for i in range(60):
        put(shrubs[i % 4], place(rng.uniform(-22, -6.5), rng.uniform(4, END - 3), 0, rz=i, scale=rng.uniform(0.9, 1.9)))
    for pose, x, y, rz, s in (("rail", -1.75, 27, -1.4, 1), ("stand", -2.2, 28, -0.6, 2), ("walk", -3.2, 48, 0.1, 3), ("walk", -3.6, 45, 0.2, 0), ("rail", -1.75, 58, -1.7, 2), ("sit", -5.4, 35, -1.57, 1)):
        put(figure(pose, s), place(x, y, 0.03, rz=rz))
