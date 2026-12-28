"""What stands in the shop windows of Market Street, and in the lit room behind them.

The middle of the window is at x = 0 and the street lies at -Y. Goods stand in three distances: on the sill deck behind the glass,
hung or set on the floor in the middle of the room, and on shelves against the back wall."""

import math
import random

from kit import bezier

TAU = 2 * math.pi
DECK = 1.1  # the board behind the glass, from y = 0.1 to 0.6
BACK = 1.9  # the wall at the back of the room
LAMP = 1.05  # how far in the lamps hang


def lamps(w):
    """Where the lamps of a room behind a window `w` wide hang, from its middle."""
    return [0.0] if w < 4 else [-w * 0.25, w * 0.25]


def lamplight(part, w, x=0.0, top=2.75):
    """The light that falls on what is made next to these lamps. The lamps themselves belong to the house."""
    for dx in lamps(w):
        part.emit((x + dx, LAMP - 0.1, top - 0.25), radius=2.7, power=2.1 if w < 4 else 1.7)


def room(part, x, w, z_top, lamp, low=0.1, front=0.1):
    """The room behind a shop window: plastered walls, boards overhead, and enameled lamps that light it."""
    wide, high = w, z_top - low
    nx, nz = max(4, round(wide / 0.6)), 6
    # The back wall is cut up, so that the light can fade over it.
    grid = [(x - wide / 2 + wide * i / nx, BACK, low + high * j / nz) for j in range(nz + 1) for i in range(nx + 1)]
    part.add(grid, [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(nz) for i in range(nx)], "render")
    for s in (-1, 1):
        edge = x + s * wide / 2
        side = [(edge, y, low + high * j / nz) for j in range(nz + 1) for y in (front, 0.7, 1.3, BACK)]
        quads = [(j * 4 + i, j * 4 + i + 1, j * 4 + i + 5, j * 4 + i + 4) for j in range(nz) for i in range(3)]
        part.add(side, [q[::s] for q in quads], "render")
    part.box((x, 1.26, low), (wide, 1.3, 0.04), "oak")
    for i in range(6):
        part.box((x, 0.25 + i * 0.31, z_top - 0.045), (wide, 0.295, 0.05), "oak_worn")
    part.box((x, BACK - 0.03, low + 0.12), (wide, 0.04, 0.2), "timber")
    for dx in lamps(w):
        part.tube([(x + dx, LAMP, z_top - 0.05), (x + dx, LAMP, lamp)], 0.01, "iron", 4, caps=False)
        part.tube([(x + dx, LAMP, lamp + 0.05), (x + dx, LAMP, lamp), (x + dx, LAMP, lamp - 0.1)], [0.035, 0.07, 0.2], "girder", 12, caps=False)
        part.blob((x + dx, LAMP, lamp - 0.11), (0.06, 0.06, 0.075), "amber", rings=5, sides=8)
        part.emit((x + dx, LAMP - 0.1, lamp - 0.25), radius=3.0, power=1.9)


# ---------------------------------------------------------------- fittings
def shelves(part, x0, x1, heights, y=1.68, deep=0.34, mat="oak_worn", bays=None):
    """Boards against the back wall between uprights that stand on the floor."""
    top = heights[-1] + 0.42
    bays = bays or max(1, round((x1 - x0) / 1.2))
    for i in range(bays + 1):
        part.box((x0 + (x1 - x0) * i / bays, y, (0.1 + top) / 2), (0.045, deep, top - 0.1), "timber")
    for z in heights:
        part.box(((x0 + x1) / 2, y, z - 0.016), (x1 - x0, deep - 0.01, 0.032), mat)


def steps(part, x0, x1, rises, mat="oak_worn"):
    """Steps on the deck, each `rise` over it and further from the glass."""
    deep = 0.46 / (len(rises))
    for i, rise in enumerate(rises):
        if rise:
            part.box(((x0 + x1) / 2, 0.15 + deep * (i + 0.5), DECK + rise / 2), (x1 - x0, deep, rise), mat)
    return [(0.15 + deep * (i + 0.5), DECK + rise) for i, rise in enumerate(rises)]


def rail(part, x0, x1, y, z, mat="iron"):
    """A rod with a hanger up to the ceiling at each end."""
    part.tube([(x0, y, z), (x1, y, z)], 0.013, mat, 6)
    for x in (x0 + 0.05, x1 - 0.05):
        part.tube([(x, y, z), (x, y, 3.8)], 0.009, mat, 4, caps=False)


def curtain(part, x0, x1, y, z0, z1, mat, folds=5, gather=0.0):
    """Cloth in folds on a rod. `gather` pulls it in at the waist."""
    n = folds * 4
    verts = []
    for j, z in enumerate((z1, z1 - 0.12, (z0 + z1) * 0.5, z0 + 0.1, z0)):
        pull = gather * (0, 0.1, 1, 0.55, 0.5)[j]
        for i in range(n + 1):
            u = i / n
            verts.append((x0 + (x1 - x0) * u * (1 - pull), y + 0.035 * (0.6 + 0.12 * j) * math.sin(TAU * u * folds + 0.4 * j), z))
    part.add(verts, [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(4) for i in range(n)], mat, True)


def along(part, rng, x0, x1, y, z, goods, gap=0.05, bare=0.08):
    """Fills a shelf from left to right. `goods` are (width, make), never the same twice in a row, with a gap here and there where something was sold."""
    x, last = x0, None
    while True:
        wide, make = rng.choice([g for g in goods if g is not last or len(goods) == 1])
        if x + wide > x1:
            break
        if rng.random() > bare:
            make(part, rng, x + wide / 2, y + rng.uniform(-0.02, 0.02), z)
            last = (wide, make)
        x += wide + gap * rng.uniform(0.6, 1.5)


def turned(part, x, y, z, shape, mat, sides=10, fine=2):
    """Something thrown or blown: (radius, height) from the foot up, rounded between them."""
    out = []
    for i in range(len(shape) - 1):
        p0, p1, p2, p3 = shape[max(0, i - 1)], shape[i], shape[i + 1], shape[min(len(shape) - 1, i + 2)]
        for k in range(fine):
            t = k / fine
            out.append(tuple(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t**3) for a, b, c, d in zip(p0, p1, p2, p3)))
    out.append(shape[-1])
    part.tube([(x, y, z + h) for _, h in out], [max(0.004, r) for r, _ in out], mat, sides)


def good(shape, mats, sides=10, fine=2, vary=0.12):
    """A maker of turned goods in any of `mats`, no two quite the same size."""

    def make(part, rng, x, y, z):
        k = rng.uniform(1 - vary, 1 + vary)
        turned(part, x, y, z, [(r * k, h * k) for r, h in shape], rng.choice(mats), sides, fine)

    return make


# ---------------------------------------------------------------- goods
JUG = [(0.06, 0), (0.1, 0.07), (0.105, 0.15), (0.06, 0.25), (0.07, 0.3)]
VASE = [(0.06, 0), (0.12, 0.13), (0.13, 0.22), (0.05, 0.36), (0.075, 0.42)]
JAR = [(0.07, 0), (0.085, 0.05), (0.085, 0.18), (0.055, 0.23), (0.06, 0.26)]
BOWL = [(0.05, 0), (0.06, 0.02), (0.12, 0.08), (0.14, 0.12)]
CARBOY = [(0.12, 0), (0.17, 0.08), (0.17, 0.26), (0.04, 0.4), (0.045, 0.5)]
FLASK = [(0.07, 0), (0.13, 0.06), (0.11, 0.14), (0.03, 0.24), (0.035, 0.36)]
BOTTLE = [(0.05, 0), (0.055, 0.02), (0.055, 0.19), (0.02, 0.26), (0.022, 0.33)]
GOBLET = [(0.05, 0), (0.012, 0.02), (0.012, 0.1), (0.05, 0.14), (0.055, 0.22)]


def boule(part, rng, x, y, z):
    r = rng.uniform(0.115, 0.14)
    part.blob((x, y, z + r * 0.52), (r, r * 0.95, r * 0.62), "bread_crust", bumps=0.08, freq=2.4, seed=rng.randrange(99), rings=5, sides=9)
    turn = rng.uniform(0, 3)
    for a in (turn, turn + math.pi / 2):
        c, s = math.cos(a) * r * 0.55, math.sin(a) * r * 0.55
        part.tube([(x - c, y - s, z + r * 0.96), (x, y, z + r * 1.13), (x + c, y + s, z + r * 0.96)], 0.011, "cream", 4)


def tin_loaf(part, rng, x, y, z):
    part.box((x, y, z + 0.065), (0.15, 0.26, 0.13), "bread_crust")
    part.tube([(x, y - 0.13, z + 0.13), (x, y + 0.13, z + 0.13)], 0.083, "bread_crust", 9)


def buns(part, rng, x, y, z):
    for i in range(7):
        a = TAU * i / 6
        dx, dy, dz = (0.075 * math.cos(a), 0.075 * math.sin(a), 0) if i < 6 else (0, 0, 0.05)
        part.blob((x + dx, y + dy, z + 0.035 + dz), (0.046, 0.046, 0.036), "bread_crust" if i % 3 else "canvas_gold", rings=4, sides=7)


def cake(part, rng, x, y, z):
    turned(part, x, y, z, [(0.09, 0), (0.02, 0.03), (0.02, 0.14), (0.15, 0.16), (0.155, 0.17)], "ceramic", 14, 2)
    mat = rng.choice(["coral", "cream", "bread_crust"])
    part.tube([(x, y, z + 0.17), (x, y, z + 0.27)], 0.115, mat, 14)
    for i in range(8):
        part.blob((x + 0.085 * math.cos(TAU * i / 8), y + 0.085 * math.sin(TAU * i / 8), z + 0.285), (0.02, 0.02, 0.02), "cream" if mat != "cream" else "apple", rings=3, sides=5)


def pretzel(part, x, y, z, r=0.1):
    """Hung over a rod at z."""
    ring = [(x + r * 1.15 * math.sin(TAU * i / 12), y, z - r + r * math.cos(TAU * i / 12)) for i in range(13)]
    part.tube(ring, 0.02, "bread_crust", 6, caps=False)
    for s in (-1, 1):
        part.tube(bezier((x + s * r * 0.8, y - 0.02, z - r * 1.6), (x + s * 0.02, y - 0.03, z - r * 1.4), (x - s * 0.02, y - 0.03, z - r * 0.8), (x - s * r * 0.7, y - 0.02, z - r * 0.35), 4), 0.016, "bread_crust", 5)


def basket(part, x, y, z, r, h, mat="straw"):
    part.tube([(x, y, z), (x, y, z + h)], [r * 0.8, r], mat, 12, caps=False)
    for k in range(1, 5):
        part.tube([(x, y, z + h * k / 4 - 0.012), (x, y, z + h * k / 4 + 0.012)], r * (0.8 + 0.05 * k) + 0.008, "rope" if k % 2 else mat, 12, caps=False)


def folded(part, rng, x, y, z):
    """Lengths of cloth, folded and piled."""
    mats = ["canvas_wine", "canvas_slate", "teal_cloth", "canvas_gold", "cream", "canvas_red", "indigo", "purple"]
    rng.shuffle(mats)
    for k in range(rng.randint(3, 5)):
        part.box((x + rng.uniform(-0.012, 0.012), y, z + 0.028 + k * 0.053), (0.32, 0.27, 0.048), mats[k])


def bolt_end(part, rng, x, y, z):
    """Rolled cloth on a shelf with its end to the street."""
    mats = ["canvas_wine", "canvas_slate", "teal_cloth", "canvas_gold", "cream", "canvas_red", "indigo", "purple"]
    for dx, dz in ((-0.075, 0.075), (0.075, 0.075), (0, 0.205)):
        part.tube([(x + dx, y - 0.16, z + dz), (x + dx, y + 0.15, z + dz)], 0.072, rng.choice(mats), 9)
        part.tube([(x + dx, y - 0.185, z + dz), (x + dx, y - 0.15, z + dz)], 0.02, "stall_pale", 6)


def dummy(part, x, y, z, coat, up=0.62):
    """A dressmaker's dummy in a half-made coat."""
    for i in range(3):
        a = TAU * i / 3 + 0.4
        part.tube([(x + 0.17 * math.cos(a), y + 0.17 * math.sin(a), z), (x, y, z + 0.14)], 0.013, "timber", 5)
    part.tube([(x, y, z + 0.1), (x, y, z + up)], 0.02, "oak_worn", 7)
    turned(part, x, y, z + up + 0.56, [(0.075, 0), (0.05, 0.05), (0.048, 0.13), (0.03, 0.15)], "linen", 12)
    turned(part, x, y + 0.012, z + up - 0.16, [(0.235, 0), (0.205, 0.2), (0.138, 0.43), (0.192, 0.62), (0.172, 0.715), (0.075, 0.765)], coat, 14)
    part.tube([(x - 0.01, y - 0.225, z + up - 0.12), (x, y - 0.13, z + up + 0.27), (x, y - 0.185, z + up + 0.5)], 0.008, "cream", 4)
    for k in range(4):
        part.blob((x + 0.035, y - 0.2 + 0.05 * min(k, 1.6), z + up - 0.02 + k * 0.1), (0.012, 0.012, 0.012), "brass", rings=3, sides=5)
    for s in (-1, 1):
        part.blob((x + s * 0.185, y, z + up + 0.5), (0.055, 0.075, 0.075), coat, rings=5, sides=8)


def candles(part, rng, x, y, z):
    """Candles of one kind, in a cluster on a tin plate."""
    part.tube([(x, y, z + 0.004), (x, y, z + 0.016)], 0.125, "zinc", 12)
    mat, r = rng.choice([("cream", 0.03), ("cream", 0.04), ("canvas_gold", 0.034), ("coral", 0.034)])
    for i in range(5):
        a, d = TAU * i / 4, 0 if i == 4 else 0.075
        h = rng.uniform(0.12, 0.3)
        cx, cy = x + d * math.cos(a), y + d * math.sin(a)
        part.tube([(cx, cy, z + 0.01), (cx, cy, z + h), (cx, cy, z + h + 0.008)], [r, r, r * 0.7], mat, 9)
        part.tube([(cx, cy, z + h), (cx + 0.004, cy, z + h + 0.028)], 0.004, "ink", 4)


def taper_box(part, rng, x, y, z):
    """An open box of thin candles, tipped to the street."""
    part.box((x, y + 0.05, z + 0.06), (0.24, 0.03, 0.13), "stall_pale")
    part.box((x, y - 0.04, z + 0.03), (0.24, 0.2, 0.04), "stall_pale")
    for i in range(7):
        part.tube([(x - 0.09 + i * 0.03, y - 0.13, z + 0.062), (x - 0.09 + i * 0.03, y + 0.03, z + 0.085)], 0.0125, "cream", 6)


def dipping_frame(part, x, y, z, r=0.26):
    """A hoop of fresh tapers, hung to set."""
    for k in (1.0, 0.55):
        ring = [(x + r * k * math.cos(TAU * i / 14), y + r * k * math.sin(TAU * i / 14), z) for i in range(15)]
        part.tube(ring, 0.012, "oak_worn", 5, caps=False)
        for i in range(12 if k == 1 else 7):
            a = TAU * i / (12 if k == 1 else 7)
            px, py = x + r * k * math.cos(a), y + r * k * math.sin(a)
            part.tube([(px, py, z), (px, py, z - 0.05), (px, py, z - 0.34)], [0.003, 0.009, 0.016], "cream", 5)
    for i in range(3):
        a = TAU * i / 3
        part.tube([(x + r * math.cos(a), y + r * math.sin(a), z), (x, y, z + 0.35), (x, y, 3.8)], 0.006, "rope", 4, caps=False)


def carton(mats, w=0.2, h=0.2, label="cream"):
    def make(part, rng, x, y, z):
        k = rng.uniform(0.8, 1.15)
        part.box((x, y, z + h * k / 2), (w, 0.2, h * k), rng.choice(mats))
        part.box((x, y - 0.103, z + h * k * 0.52), (w * 0.55, 0.006, h * k * 0.4), label)

    return make


def caddy(part, rng, x, y, z):
    """A japanned tea tin with a round lid."""
    mat = rng.choice(["glaze", "canvas_red", "indigo", "girder", "ink", "canvas_wine"])
    part.box((x, y, z + 0.1), (0.16, 0.15, 0.2), mat)
    part.tube([(x, y, z + 0.2), (x, y, z + 0.235)], 0.058, "brass", 10)
    part.box((x, y - 0.079, z + 0.1), (0.085, 0.006, 0.085), "brass")


def teapot(part, rng, x, y, z):
    mat = rng.choice(["glaze", "coral", "ceramic", "indigo", "copper_worn"])
    turned(part, x, y, z, [(0.055, 0), (0.1, 0.05), (0.095, 0.11), (0.045, 0.155), (0.012, 0.165), (0.018, 0.19)], mat, 12)
    s = rng.choice([-1, 1])
    part.tube(bezier((x + s * 0.085, y, z + 0.05), (x + s * 0.14, y, z + 0.06), (x + s * 0.12, y, z + 0.13), (x + s * 0.17, y, z + 0.15), 5), [0.02, 0.018, 0.015, 0.013, 0.011, 0.01], mat, 7)
    part.tube(bezier((x - s * 0.085, y, z + 0.12), (x - s * 0.18, y, z + 0.14), (x - s * 0.16, y, z + 0.03), (x - s * 0.09, y, z + 0.045), 6), 0.01, mat, 5)


def cups(part, rng, x, y, z):
    mat = rng.choice(["ceramic", "glaze", "cream"])
    for k in range(rng.randint(2, 4)):
        turned(part, x, y, z + k * 0.034, [(0.028, 0), (0.05, 0.03), (0.056, 0.062)], mat, 10, 2)


def plate(part, rng, x, y, z):
    """A dish on its edge, leaning on the wall."""
    r, mat = rng.uniform(0.11, 0.15), rng.choice(["glaze", "coral", "ceramic", "cream", "indigo"])
    # It faces the street and a little upwards.
    at = lambda d: (x, y + 0.05 - 0.97 * d, z + r + 0.24 * d)
    part.tube([at(-0.025), at(0)], [r * 0.6, r], mat, 16)
    part.tube([at(0), at(0.003)], r * 0.62, "cream" if mat != "cream" else "coral", 14)


def valve(part, rng, x, y, z):
    """A gate valve standing on its flange, with a wheel on top."""
    body = rng.choice(["brass", "iron", "copper_worn"])
    part.tube([(x, y, z), (x, y, z + 0.025)], 0.1, "iron", 10, smooth=False)
    turned(part, x, y, z + 0.02, [(0.055, 0), (0.05, 0.05), (0.085, 0.11), (0.05, 0.18), (0.03, 0.22)], body, 10, 2)
    part.tube([(x - 0.13, y, z + 0.12), (x + 0.13, y, z + 0.12)], 0.045, body, 9)
    for s in (-1, 1):
        part.tube([(x + s * 0.11, y, z + 0.12), (x + s * 0.135, y, z + 0.12)], 0.075, "brass", 8, smooth=False)
    part.tube([(x, y, z + 0.22), (x, y, z + 0.33)], 0.012, "polished", 6)
    wheel(part, x, y, z + 0.32, rng.uniform(0.075, 0.1), rng.choice(["canvas_red", "girder"]), flat=True)


def wheel(part, x, y, z, r, mat, flat=False):
    """A handwheel, lying on its stem or hung facing the street."""
    at = (lambda c, s: (x + c, y + s, z)) if flat else (lambda c, s: (x + c, y, z + s))
    part.tube([at(r * math.cos(TAU * i / 14), r * math.sin(TAU * i / 14)) for i in range(15)], 0.1 * r + 0.004, mat, 6, caps=False)
    for i in range(5):
        a = TAU * i / 5 + r
        part.beam(at(0, 0), at(r * math.cos(a), r * math.sin(a)), 0.012 + r * 0.06, mat)
    a, b = ((x, y, z - 0.012), (x, y, z + 0.02)) if flat else ((x, y - 0.025, z), (x, y + 0.025, z))
    part.tube([a, b], 0.2 * r + 0.006, "brass", 8)


def gauge(part, rng, x, y, z, r=0.1):
    """A pressure gauge on a stub of pipe."""
    part.tube([(x, y, z), (x, y, z + 0.1)], 0.02, "brass", 7)
    c = z + 0.09 + r
    part.tube([(x, y + 0.035, c), (x, y - 0.035, c)], r, "brass", 16)
    part.tube([(x, y - 0.034, c), (x, y - 0.039, c)], r * 0.84, "cream", 16)
    a = rng.uniform(-0.4, 3.4)
    part.beam((x, y - 0.044, c), (x + r * 0.7 * math.cos(a), y - 0.044, c + r * 0.7 * math.sin(a)), 0.009, "ink")


def elbow(part, rng, x, y, z):
    mat = rng.choice(["copper_worn", "brass", "iron"])
    part.tube(bezier((x - 0.07, y, z), (x - 0.07, y, z + 0.14), (x - 0.02, y, z + 0.17), (x + 0.1, y, z + 0.17), 6), 0.045, mat, 9)
    part.tube([(x - 0.07, y, z), (x - 0.07, y, z + 0.03)], 0.07, "brass", 8, smooth=False)
    part.tube([(x + 0.08, y, z + 0.17), (x + 0.11, y, z + 0.17)], 0.07, "brass", 8, smooth=False)


def oil_lamp(part, rng, x, y, z, lit=None):
    """A table lamp: a font of brass or glass, a chimney, and in some a flame."""
    lit = rng.random() < 0.3 if lit is None else lit
    mat = rng.choice(["brass", "copper_worn", "glaze", "glass_green"])
    turned(part, x, y, z, [(0.075, 0), (0.03, 0.04), (0.035, 0.08), (0.08, 0.13), (0.06, 0.18), (0.03, 0.2)], mat, 12, 2)
    turned(part, x, y, z + 0.2, [(0.03, 0), (0.05, 0.05), (0.03, 0.12), (0.028, 0.18)], "amber" if lit else "crystal", 10, 2)
    if rng.random() < 0.5:
        part.tube([(x, y, z + 0.25), (x, y, z + 0.35)], [0.12, 0.05], rng.choice(["glass_green", "glass_amber", "cream"]), 14, caps=False)


def lantern(part, x, y, z, lit, size=1.0, up=3.8):
    """A railwayman's lantern that hangs from the ceiling on a chain. Its middle is at z."""
    k = size
    part.tube([(x, y, z + 0.2 * k), (x, y, up)], 0.007, "iron", 4, caps=False)
    turned(part, x, y, z + 0.1 * k, [(0.11 * k, 0), (0.1 * k, 0.02 * k), (0.04 * k, 0.07 * k), (0.03 * k, 0.11 * k)], "brass", 10, 1)
    part.tube([(x, y, z - 0.1 * k), (x, y, z + 0.1 * k)], [0.075 * k, 0.085 * k], "amber" if lit else "crystal", 10, caps=False)
    turned(part, x, y, z - 0.16 * k, [(0.06 * k, 0), (0.1 * k, 0.015 * k), (0.1 * k, 0.06 * k)], "brass", 10, 1)
    for i in range(4):
        a = TAU * i / 4 + 0.4
        part.beam((x + 0.095 * k * math.cos(a), y + 0.095 * k * math.sin(a), z - 0.1 * k), (x + 0.095 * k * math.cos(a), y + 0.095 * k * math.sin(a), z + 0.1 * k), 0.01 * k, "iron")
    if lit:
        part.emit((x, y, z), radius=1.0, power=0.8)


def books(part, rng, x, y, z):
    for k in range(rng.randint(3, 5)):
        part.box((x + rng.uniform(-0.015, 0.015), y, z + 0.022 + k * 0.044), (0.24 - 0.012 * k, 0.17, 0.04), ["canvas_wine", "girder", "oak_worn", "indigo", "canvas_moss"][k])


def clock(part, rng, x, y, z):
    """A mantel clock under an arched case."""
    part.box((x, y, z + 0.03), (0.3, 0.17, 0.06), "timber")
    part.box((x, y, z + 0.17), (0.23, 0.14, 0.24), "oak")
    part.tube([(x, y - 0.07, z + 0.29), (x, y + 0.07, z + 0.29)], 0.115, "oak", 14)
    part.tube([(x, y - 0.066, z + 0.25), (x, y - 0.082, z + 0.25)], 0.088, "brass", 14)
    part.tube([(x, y - 0.08, z + 0.25), (x, y - 0.086, z + 0.25)], 0.074, "cream", 14)
    for a, r in ((rng.uniform(0, 6), 0.045), (rng.uniform(0, 6), 0.06)):
        part.beam((x, y - 0.09, z + 0.25), (x + r * math.cos(a), y - 0.09, z + 0.25 + r * math.sin(a)), 0.007, "ink")


def picture(part, x, z, w, h, mat, frame="collar"):
    """A framed picture on the back wall: sky, a hill and something that stands on it."""
    y = BACK - 0.03
    part.box((x, y + 0.01, z), (w, 0.04, h), frame)
    part.box((x, y - 0.025, z), (w - 0.09, 0.02, h - 0.09), mat)
    part.box((x, y - 0.036, z - h * 0.2), (w - 0.09, 0.016, h * 0.3), "canvas_moss")
    part.box((x + w * 0.12, y - 0.045, z - h * 0.02), (w * 0.12, 0.014, h * 0.3), "linen")


def fiddle(part, x, y, z):
    """Hung by its scroll at z."""
    for dz, r in ((-0.52, 0.115), (-0.33, 0.09)):
        part.tube([(x, y - 0.025, z + dz), (x, y + 0.025, z + dz)], r, "copper_worn", 14)
    part.box((x, y, z - 0.43), (0.12, 0.048, 0.16), "copper_worn")
    part.beam((x, y - 0.03, z - 0.44), (x, y - 0.03, z), 0.026, "ink")
    part.blob((x, y - 0.03, z + 0.01), (0.022, 0.028, 0.03), "copper_worn", rings=4, sides=6)


def geranium(part, rng, x, y, z):
    turned(part, x, y, z, [(0.07, 0), (0.095, 0.13), (0.105, 0.14), (0.105, 0.17)], "coral", 12, 1)
    for i in range(9):
        a, d = i * 2.4, 0.04 + 0.012 * i
        part.blob((x + d * math.cos(a), y + d * math.sin(a), z + 0.3 - 0.009 * i), (0.055, 0.055, 0.022), "greens" if i % 3 else "greens_pale", bumps=0.4, freq=3, seed=i, rings=3, sides=7)
    for i in range(3):
        a = i * 2.1 + x
        part.tube([(x, y, z + 0.2), (x + 0.07 * math.cos(a), y + 0.07 * math.sin(a), z + 0.42)], 0.005, "greens", 4)
        part.blob((x + 0.07 * math.cos(a), y + 0.07 * math.sin(a), z + 0.43), (0.04, 0.04, 0.035), "apple", bumps=0.5, freq=6, seed=i, rings=4, sides=7)


# ---------------------------------------------------------------- windows
def bakery(part, rng, half):
    tiers = steps(part, -half, half * 0.52, [0.03, 0.17, 0.33], "stall_pale")
    for (y, z), goods in zip(tiers, ([(0.27, buns), (0.29, cake), (0.28, boule)], [(0.28, boule), (0.17, tin_loaf)], [(0.17, tin_loaf), (0.28, boule)])):
        along(part, rng, -half + 0.03, half * 0.52, y, z, goods, 0.03)
    # Long loaves stand in baskets.
    for x, r in ((half * 0.67, 0.17), (half * 0.92, 0.13)):
        basket(part, x, 0.36, DECK, r, 0.3)
        for i in range(7):
            a, d = TAU * i / 6, 0 if i == 6 else r * 0.55
            top = (x + d * 1.6 * math.cos(a), 0.36 + d * 1.6 * math.sin(a), DECK + rng.uniform(0.52, 0.66))
            part.tube([(x + d * math.cos(a), 0.36 + d * math.sin(a), DECK + 0.05), top, (top[0], top[1], top[2] + 0.05)], [0.036, 0.036, 0.014], "bread_crust", 7)
    rail(part, -half * 0.75, half * 0.3, 0.8, 2.36, "brass")
    for i in range(max(4, round(half * 3))):
        if i != 2:
            pretzel(part, -half * 0.68 + i * 0.27, 0.8, 2.375, rng.uniform(0.09, 0.105))
    shelves(part, -half, half, [1.0, 1.42, 1.84, 2.26])
    for z in (1.0, 1.42, 1.84):
        along(part, rng, -half + 0.08, half - 0.05, 1.6, z, [(0.28, boule), (0.17, tin_loaf), (0.27, buns)], 0.04, 0.16)
    along(part, rng, -half + 0.08, half - 0.05, 1.66, 2.26, [(0.3, good(BOWL, ["ceramic", "cream"], 10, 2)), (0.22, good(JAR, ["ceramic", "coral"], 9, 2))], 0.2, 0.2)


def glassblower(part, rng, half):
    glass = ["glass_amber", "glass_green", "crystal", "glass_green", "glass_amber"]
    front, middle, rear = steps(part, -half, half, [0, 0.12, 0.26], "timber")
    along(part, rng, -half + 0.03, half, *front, [(0.13, good(GOBLET, glass)), (0.28, good(BOWL, glass)), (0.15, good(BOTTLE, glass))], 0.05)
    along(part, rng, -half + 0.05, half, *middle, [(0.27, good(FLASK, glass)), (0.14, good(BOTTLE, glass)), (0.27, good(VASE, glass))], 0.05)
    along(part, rng, -half + 0.05, half, *rear, [(0.36, good(CARBOY, glass)), (0.27, good(VASE, glass))], 0.08)
    # Net floats and lamp globes hang at different depths.
    for i in range(round(half * 3.4)):
        x, y, z, r = -half * 0.88 + i * half * 1.76 / (round(half * 3.4) - 1), 0.72 + 0.17 * (i * 2 % 3), rng.uniform(2.0, 2.65), rng.uniform(0.085, 0.14)
        part.tube([(x, y, z + r), (x, y, 3.8)], 0.006, "rope", 4, caps=False)
        part.blob((x, y, z), (r, r, r), glass[i * 2 % 5], rings=8, sides=12)
        part.tube([(x, y, z + r * 0.9), (x, y, z + r * 1.15)], r * 0.25, "brass", 7)
    shelves(part, -half, half, [1.05, 1.5, 1.95], mat="oak")
    for z in (1.05, 1.5, 1.95):
        along(part, rng, -half + 0.08, half - 0.05, 1.66, z, [(0.14, good(BOTTLE, glass, 8, 2)), (0.26, good(FLASK, glass, 8, 2)), (0.24, good(JUG, glass, 8, 2)), (0.27, good(VASE, glass, 8, 2))], 0.05, 0.16)


def valves(part, rng, half):
    front, rear = steps(part, -half, half, [0, 0.16], "stall_wood")
    along(part, rng, -half + 0.03, half * 0.95, *front, [(0.3, valve), (0.24, elbow)], 0.09)
    along(part, rng, -half + 0.05, half * 0.95, *rear, [(0.22, gauge), (0.24, elbow), (0.3, valve)], 0.12, 0.2)
    # A small copper boiler stands on the shop floor.
    bx = half * 0.45
    turned(part, bx, 1.1, 0.12, [(0.3, 0), (0.31, 0.05), (0.31, 1.15), (0.22, 1.36), (0.08, 1.42), (0.08, 1.75)], "copper_worn", 18, 2)
    for z in (0.5, 0.95, 1.24):
        part.tube([(bx, 1.1, z), (bx, 1.1, z + 0.045)], 0.325, "brass", 18, smooth=False, caps=False)
    gauge(part, rng, bx - 0.02, 0.76, 1.2, 0.085)
    # The back wall is a board with a hook for every wheel.
    part.box((0, BACK - 0.03, 1.8), (half * 2, 0.03, 1.5), "girder")
    x, i = -half + 0.24, 0
    while x < half - 0.2:
        r = (0.19, 0.11, 0.15, 0.08)[i % 4]
        for z in (2.3 - 0.05 * (i % 2), 1.86, 1.42):
            if rng.random() < 0.85:
                wheel(part, x, BACK - 0.09, z + rng.uniform(-0.02, 0.02), r * rng.uniform(0.8, 1), rng.choice(["canvas_red", "iron", "collar", "canvas_red"]))
        x, i = x + 0.42, i + 1
    for i in range(5):
        px = -half + 0.12 + i * 0.13
        part.tube([(px, 1.35, 0.1), (px + 0.03, 1.8, rng.uniform(2.0, 2.7))], rng.choice([0.03, 0.045]), rng.choice(["copper_worn", "iron", "brass"]), 8)


def chandler(part, rng, half):
    tiers = steps(part, -half, half, [0, 0.13, 0.28], "stall_wood")
    for (y, z), goods in zip(tiers, ([(0.27, candles), (0.26, taper_box)], [(0.27, candles), (0.3, good([(0.05, 0), (0.02, 0.02), (0.015, 0.1), (0.05, 0.13), (0.03, 0.14)], ["brass", "pewter"]))], [(0.27, candles)])):
        along(part, rng, -half + 0.03, half, y, z, goods, 0.05)
    for i, x in enumerate([-half * 0.62, half * 0.1, half * 0.72]):
        dipping_frame(part, x, (1.0, 0.85, 1.15)[i], (2.3, 2.5, 2.2)[i], (0.26, 0.2, 0.25)[i])
    shelves(part, -half, half, [1.0, 1.4, 1.8, 2.2], mat="oak")
    for z in (1.0, 1.4, 1.8, 2.2):
        along(part, rng, -half + 0.08, half - 0.05, 1.64, z, [(0.27, candles), (0.21, carton(["indigo", "canvas_wine", "paper_wrap"])), (0.26, taper_box)] if z < 2 else [(0.21, carton(["paper_wrap", "stall_pale"], h=0.26))], 0.06, 0.15)


def tailor(part, rng, half):
    dummy(part, -half * 0.42, 0.36, DECK, "canvas_wine", 0.34)
    dummy(part, half * 0.5, 1.15, 0.12, "girder", 1.0)
    along(part, rng, -half + 0.02, -half * 0.42 - 0.24, 0.36, DECK, [(0.34, folded)], 0.04, 0)
    along(part, rng, -half * 0.42 + 0.27, half - 0.34, 0.4, DECK, [(0.34, folded)], 0.12, 0.1)
    # A length of cloth falls from a stand to the deck in the corner.
    x0, x1 = half - 0.36, half - 0.02
    part.tube([(x0 - 0.05, 0.42, 2.02), (x1 + 0.02, 0.42, 2.02)], 0.055, "teal_cloth", 10)
    for x in (x0 - 0.07, x1 + 0.03):
        part.tube([(x, 0.42, DECK), (x, 0.42, 2.08)], 0.014, "brass", 6)
    curtain(part, x0, x1, 0.36, DECK + 0.02, 2.05, "teal_cloth", 3)
    # Shears, chalk and reels in front.
    for s in (-1, 1):
        part.beam((-0.16, 0.18, DECK + 0.012), (0.1, 0.18 + s * 0.035, DECK + 0.012), 0.014, "polished")
        part.tube([(0.14 + 0.035 * math.cos(TAU * i / 8), 0.18 + s * 0.045 + 0.028 * math.sin(TAU * i / 8), DECK + 0.014) for i in range(9)], 0.007, "iron", 4, caps=False)
    for i in range(5):
        part.tube([(0.32 + i * 0.075, 0.17, DECK), (0.32 + i * 0.075, 0.17, DECK + 0.07)], 0.025, ("coral", "canvas_gold", "indigo", "cream", "canvas_red")[i], 8)
    shelves(part, -half, half * 0.45, [0.95, 1.38, 1.81, 2.24], mat="oak")
    for z in (0.95, 1.38, 1.81, 2.24):
        along(part, rng, -half + 0.06, half * 0.45, 1.68, z, [(0.3, bolt_end), (0.34, folded)], 0.05, 0.1)
    # The fitting room is behind a curtain.
    part.tube([(half * 0.5, 1.62, 2.52), (half, 1.62, 2.52)], 0.016, "brass", 6)
    curtain(part, half * 0.52, half, 1.62, 0.14, 2.52, "canvas_red", 6)


def pawnshop(part, rng, half):
    front, rear = steps(part, -half, half, [0, 0.2], "oak")
    small = [(0.3, clock), (0.25, books), (0.34, teapot), (0.27, good(VASE, ["glaze", "indigo", "coral"])), (0.2, good([(0.06, 0), (0.018, 0.03), (0.014, 0.16), (0.03, 0.19), (0.025, 0.22)], ["brass", "pewter"]))]
    along(part, rng, -half + 0.03, half, *front, small[1:], 0.05)
    along(part, rng, -half + 0.05, half, *rear, [small[0], small[3], small[1]], 0.08)
    rail(part, -half * 0.8, half * 0.8, 0.85, 2.62)
    for i, x in enumerate([-half * 0.7, -half * 0.32, half * 0.3, half * 0.66]):
        if i % 2:
            lantern(part, x, 0.85, 2.36, False, 0.9, 2.62)
        else:
            fiddle(part, x, 0.85, 2.6)
    # A tall clock and a chest of drawers stand along the back wall, and pictures hang over them.
    x = -half * 0.72
    part.box((x, 1.7, 1.1), (0.34, 0.26, 2.0), "oak")
    part.box((x, 1.7, 2.2), (0.46, 0.34, 0.42), "timber")
    part.tube([(x, 1.53, 2.2), (x, 1.515, 2.2)], 0.155, "cream", 16)
    part.beam((x, 1.51, 2.2), (x + 0.04, 1.51, 2.32), 0.012, "ink")
    part.beam((x, 1.51, 2.2), (x - 0.07, 1.51, 2.17), 0.014, "ink")
    part.box((x, 1.565, 1.2), (0.17, 0.02, 0.9), "night")
    part.tube([(x, 1.55, 0.95), (x, 1.54, 0.95)], 0.06, "brass", 12)
    part.box((half * 0.35, 1.62, 0.72), (half * 1.05, 0.46, 1.24), "oak_worn")
    for i in range(3):
        for s in (-1, 1):
            cx = half * 0.35 + s * half * 0.26
            part.box((cx, 1.385, 0.4 + i * 0.38), (half * 0.48, 0.02, 0.32), "oak")
            part.blob((cx, 1.36, 0.4 + i * 0.38), (0.022, 0.022, 0.022), "brass", rings=4, sides=7)
    along(part, rng, -half * 0.15, half * 0.86, 1.62, 1.35, small[2:] + small[:1], 0.08)
    for x, z, w, h, mat in ((-half * 0.28, 2.05, 0.5, 0.66, "canvas_slate"), (half * 0.12, 2.3, 0.42, 0.34, "canvas_cream"), (half * 0.44, 2.18, 0.5, 0.62, "coral"), (half * 0.8, 2.3, 0.4, 0.5, "canvas_slate")):
        picture(part, x, z, w, h, mat, "collar" if mat != "canvas_cream" else "timber")


def tearoom(part, rng, half):
    front, rear = steps(part, -half * 0.68, half * 0.68, [0, 0.17], "oak")
    along(part, rng, -half * 0.68, half * 0.7, *front, [(0.13, cups), (0.31, cake), (0.36, teapot)], 0.06)
    along(part, rng, -half * 0.66, half * 0.7, *rear, [(0.36, teapot), (0.18, caddy), (0.13, cups)], 0.06)
    part.tube([(-half, 0.62, 2.72), (half, 0.62, 2.72)], 0.014, "brass", 6)
    for s in (-1, 1):
        curtain(part, s * half, s * half * 0.62, 0.62, DECK + 0.02, 2.72, "linen", 5, 0.42)
        part.tube([(s * half, 0.6, 1.9), (s * half * 0.78, 0.56, 1.88)], 0.014, "canvas_red", 5)
    # The urn steams on the counter in front of the tins.
    part.box((0, 1.2, 0.66), (half * 1.3, 0.4, 1.06), "girder")
    part.box((0, 1.2, 1.2), (half * 1.36, 0.46, 0.045), "oak_worn")
    ux = -half * 0.34
    turned(part, ux, 1.2, 1.22, [(0.13, 0), (0.07, 0.05), (0.15, 0.14), (0.165, 0.36), (0.1, 0.47), (0.03, 0.5), (0.035, 0.56)], "copper_worn", 16)
    part.tube([(ux, 1.05, 1.36), (ux, 0.98, 1.36), (ux, 0.98, 1.31)], 0.014, "brass", 6)
    along(part, rng, -half * 0.12, half * 0.62, 1.2, 1.222, [(0.13, cups), (0.31, cake)], 0.08)
    shelves(part, -half * 0.95, half * 0.95, [1.42, 1.75, 2.08, 2.41])
    for z in (1.42, 1.75, 2.08, 2.41):
        along(part, rng, -half * 0.9, half * 0.92, 1.66, z, [(0.17, caddy), (0.12, cups), (0.17, caddy), (0.18, carton(["stall_pale"], 0.17, 0.19, "canvas_red"))], 0.04, 0.12)


def lamp_shop(part, rng, half):
    front, rear = steps(part, -half, half, [0, 0.18], "timber")
    along(part, rng, -half + 0.03, half, *front, [(0.2, oil_lamp), (0.19, good([(0.07, 0), (0.08, 0.02), (0.08, 0.1), (0.02, 0.14), (0.012, 0.22)], ["copper_worn", "zinc"])), (0.2, good([(0.05, 0), (0.09, 0.05), (0.05, 0.15), (0.045, 0.2)], ["crystal", "glass_amber"]))], 0.08)
    along(part, rng, -half + 0.05, half, *rear, [(0.26, oil_lamp)], 0.1, 0.12)
    n = round(half * 3.4)
    for i in range(n):
        lantern(part, -half * 0.88 + i * half * 1.76 / (n - 1), (0.55, 1.3, 0.8)[i % 3], rng.uniform(2.05, 2.6), i % 3 == 1, rng.uniform(0.85, 1.25))
    shelves(part, -half, half, [1.0, 1.45, 1.9], mat="oak")
    for z in (1.0, 1.45, 1.9):
        along(part, rng, -half + 0.08, half - 0.05, 1.66, z, [(0.2, oil_lamp), (0.21, carton(["indigo", "paper_wrap", "canvas_red"])), (0.18, good([(0.04, 0), (0.07, 0.07), (0.035, 0.2), (0.03, 0.28)], ["crystal", "glass_amber"], 8, 2))], 0.07, 0.15)


def pottery(part, rng, half):
    clay = ["coral", "glaze", "ceramic", "canvas_gold", "indigo"]
    front, middle, rear = steps(part, -half, half, [0, 0.13, 0.28], "stall_pale")
    along(part, rng, -half + 0.03, half, *front, [(0.29, good(BOWL, clay)), (0.13, cups), (0.36, teapot)], 0.05)
    along(part, rng, -half + 0.05, half, *middle, [(0.22, good(JUG, clay)), (0.19, good(JAR, clay))], 0.07)
    along(part, rng, -half + 0.05, half, *rear, [(0.28, good(VASE, clay)), (0.3, plate)], 0.08)
    # Too large for the window: two oil jars on the floor of the shop.
    for x, mat in ((-half * 0.45, "coral"), (half * 0.55, "glaze")):
        turned(part, x, 1.12, 0.12, [(0.15, 0), (0.27, 0.45), (0.3, 0.85), (0.16, 1.2), (0.2, 1.32)], mat, 18)
    shelves(part, -half, half, [1.05, 1.45, 1.85, 2.25], mat="stall_pale")
    for i, z in enumerate((1.05, 1.45, 1.85, 2.25)):
        along(part, rng, -half + 0.08, half - 0.05, 1.68, z, [(0.3, plate), (0.24, plate)] if i % 2 else [(0.22, good(JUG, clay, 8, 2)), (0.19, good(JAR, clay, 8, 2)), (0.29, good(BOWL, clay, 9, 2))], 0.05, 0.12)


def home(part, rng, half):
    """The front room of people who live here."""
    part.tube([(-half, 0.6, 2.66), (half, 0.6, 2.66)], 0.014, "brass", 6)
    for s in (-1, 1):
        curtain(part, s * half, s * half * 0.55, 0.6, DECK + 0.02, 2.66, "linen", 5, 0.35)
        part.tube([(s * half, 0.58, 1.86), (s * half * 0.76, 0.54, 1.84)], 0.013, "canvas_red", 5)
    for x in (-half * 0.4, half * 0.18):
        geranium(part, rng, x, 0.34, DECK)
    teapot(part, rng, half * 0.5, 0.3, DECK)
    # A table with supper things, with a chair pushed back, and a dresser behind.
    part.box((-0.1, 1.15, 0.86), (1.0, 0.62, 0.04), "oak_worn")
    part.box((-0.1, 1.15, 0.875), (0.55, 0.64, 0.02), "linen")
    for sx in (-0.52, 0.32):
        for y in (0.9, 1.4):
            part.box((sx, y, 0.48), (0.05, 0.05, 0.74), "timber")
    turned(part, -0.1, 1.15, 0.885, JUG, "glaze", 12)
    along(part, rng, 0.08, 0.4, 1.1, 0.885, [(0.13, cups), (0.12, good(BOWL, ["ceramic"], 10, 2))], 0.04, 0)
    for s in (-1, 1):
        part.box((0.72, 1.15 + s * 0.17, 0.72), (0.035, 0.035, 1.2), "timber")
    for z in (1.05, 1.17, 1.29):
        part.box((0.72, 1.15, z), (0.025, 0.34, 0.05), "timber")
    part.box((-half * 0.4, 1.68, 0.55), (half, 0.38, 0.9), "door_green")
    shelves(part, -half * 0.88, half * 0.08, [1.24, 1.62, 2.0], 1.74, 0.24)
    for i, z in enumerate((1.24, 1.62, 2.0)):
        along(part, rng, -half * 0.86, half * 0.06, 1.72, z, [(0.3, plate)] if i % 2 else [(0.13, cups), (0.22, good(JUG, ["ceramic", "coral", "glaze"], 9, 2)), (0.3, plate)], 0.05, 0.1)
    picture(part, half * 0.55, 1.85, 0.5, 0.64, "canvas_slate")
    picture(part, half * 0.55, 2.42, 0.3, 0.26, "canvas_cream", "timber")


WINDOWS = {"bakery": bakery, "glassblower": glassblower, "valves": valves, "chandler": chandler, "tailor": tailor, "pawnshop": pawnshop, "tearoom": tearoom, "lamps": lamp_shop, "pottery": pottery, "home": home}


def booth(part, kind, x, w, z0, z1, front=0.2):
    """The window of a market booth from z0 to z1: a small lit room with a counter behind the glass and two shelves at the back."""
    rng = random.Random(kind)
    glass = ["glass_amber", "glass_green", "crystal"]
    near, far = {
        "bakery": ([(0.28, boule), (0.17, tin_loaf), (0.27, buns)], [(0.17, tin_loaf), (0.28, boule)]),
        "glass": ([(0.27, good(FLASK, glass)), (0.15, good(BOTTLE, glass)), (0.13, good(GOBLET, glass))], [(0.15, good(BOTTLE, glass, 8)), (0.26, good(JUG, glass, 8))]),
        "tea": ([(0.36, teapot), (0.13, cups), (0.31, cake)], [(0.18, caddy), (0.13, cups)]),
    }[kind]
    room(part, x, w, z1, z1 - 0.25, z0, front)
    part.box((x, 0.42, z0 + 0.02), (w, 0.44, 0.05), "oak_worn")
    part.box((x, 0.55, z0 + 0.1), (w, 0.2, 0.12), "stall_wood")
    along(part, rng, x - w / 2 + 0.03, x + w / 2, 0.33, z0 + 0.045, near, 0.06)
    along(part, rng, x - w / 2 + 0.05, x + w / 2, 0.55, z0 + 0.16, near, 0.12, 0.2)
    for z in (z0 + 0.22, z0 + 0.62):
        part.box((x, 1.72, z - 0.016), (w, 0.32, 0.032), "oak_worn")
        along(part, rng, x - w / 2 + 0.05, x + w / 2, 1.68, z, far, 0.05, 0.12)


def punnet(mats, r=0.034):
    """A small basket, heaped with fruit or shellfish of one kind."""

    def make(part, rng, x, y, z):
        basket(part, x, y, z, 0.11, 0.085, "stall_pale")
        mat = rng.choice(mats)
        for i in range(13):
            a, d, up = (i * 2.4, 0.075, 0.09) if i < 8 else (i * 1.5, 0.036, 0.13) if i < 12 else (0, 0, 0.165)
            k = r * rng.uniform(0.9, 1.1)
            part.blob((x + d * math.cos(a), y + d * math.sin(a), z + up), (k, k, k * 0.9), mat, rings=4, sides=7)

    return make


GLASS = ["glass_amber", "glass_green", "crystal"]
OIL_CAN = good([(0.075, 0), (0.08, 0.02), (0.075, 0.1), (0.018, 0.15), (0.008, 0.27)], ["copper_worn", "zinc", "brass"])
# What lies between the large wares of a stall: small goods in front, and larger ones on a step behind.
SPREADS = {
    "citrus": ([(0.24, punnet(["orange", "citrus_lemon"])), (0.24, punnet(["apple"], 0.03)), (0.24, punnet(["greens_pale", "coral"]))], [(0.24, punnet(["orange", "apple"])), (0.19, good(JAR, ["glass_amber", "coral"]))]),
    "fish": ([(0.24, punnet(["ink"], 0.026)), (0.24, punnet(["coral"], 0.028)), (0.29, good(BOWL, ["zinc", "ceramic"]))], [(0.19, good(JAR, ["glass_green", "ceramic"])), (0.21, carton(["zinc", "canvas_red"], 0.2, 0.13))]),
    "fittings": ([(0.24, elbow), (0.3, valve)], [(0.22, gauge), (0.3, valve), (0.24, elbow)]),
    "bread": ([(0.27, buns), (0.28, boule)], [(0.17, tin_loaf), (0.31, cake), (0.28, boule)]),
    "glass": ([(0.13, good(GOBLET, GLASS)), (0.28, good(BOWL, GLASS)), (0.15, good(BOTTLE, GLASS))], [(0.27, good(FLASK, GLASS)), (0.27, good(VASE, GLASS)), (0.2, oil_lamp)]),
    "rope": ([(0.26, taper_box), (0.18, OIL_CAN), (0.27, candles)], [(0.2, oil_lamp), (0.21, carton(["indigo", "paper_wrap", "stall_pale"]))]),
    "tea": ([(0.13, cups), (0.36, teapot)], [(0.18, caddy), (0.36, teapot)]),
    "tools": ([(0.18, OIL_CAN), (0.24, elbow)], [(0.21, carton(["paper_wrap", "zinc", "canvas_red"])), (0.36, teapot), (0.2, oil_lamp)]),
    "cloth": ([(0.34, folded)], [(0.3, bolt_end), (0.34, folded)]),
}


def spread(part, trade, half=0.74, x=0.0, y=0.0, z=0.0, seed=""):
    """The small goods of a stall, on its counter around (x, y)."""
    rng = random.Random(trade + seed)
    front, rear = SPREADS[trade]
    part.box((x, y + 0.16, z + 0.075), (half * 2, 0.32, 0.15), "stall_wood")
    part.box((x, y + 0.16, z + 0.155), (half * 2 + 0.03, 0.35, 0.02), "oak_worn")
    along(part, rng, x - half, x + half + 0.04, y - 0.2, z, front, 0.05)
    along(part, rng, x - half, x + half + 0.04, y + 0.16, z + 0.165, rear, 0.06)


def dress(part, kind, wide):
    """Fills the window of a trade. Wide ones suit bays from 4.2 m, and the others bays from 3 m."""
    half = 2.0 if wide else 1.4
    lamplight(part, 4.6 if wide else 3)
    WINDOWS[kind](part, random.Random(f"{kind} {wide}"), half)
