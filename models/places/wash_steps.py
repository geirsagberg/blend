"""Wash Steps in world metres. Y goes north (-Z in the game), Z is height above the sea datum."""
from math import atan2, cos, hypot, pi, sin, tau
from random import Random

import kit
import sail
import steam
from kit import Part, rounded_path
from places.baths import draped, lantern, rivet, stone, turned, wall

kit.PALETTE.update(boards="#7f7a72", terrace="#8f877b", collar="#c48a38", glazed="#b1aa9c", iron="#303437", felt="#35322f", soot="#26231f")
TURN = atan2(-9, 14.6)
SPAN = hypot(14.6, 9)
FRONT = (31.6, 126.5)
BACK = (46.2, 117.5)


def edge(d, out):
    return (31.6 + d * cos(TURN) + out * sin(TURN), 126.5 + d * sin(TURN) - out * cos(TURN))


# Two arches open the cut corner under the washing floor, a narrow one and a wide one. Above, the narrow one stands over the landing,
# and the covered walk fills the corner in front of the porch. A third arch stands in front of the stair.
# They spring at the same height. wash-steps.ts has the same numbers.
MID = 4.1
ARCHES = ((.96, 3.5), (4.7, 16.19))
SPRINGS = ((22.4, 16.4, ARCHES[:1]), (12.1, 5.9, ARCHES))
# The covered walk: its pier, how high its roof lies, and its two arches by the middle, the width and the rise.
WALK, WALK_ROOF = (35.1, 117.1), (21.7, 22.4)
WALK_CITY, WALK_LEAP = (120.625, 5.65, 3.6), (40.6, 9.6, 4.3)
# Lamps hang inside the arches, so that they glow towards the leap when the sky is dark. wash-steps.ts lights the same spots.
PENDANTS = [(33.3, 124.2, 18.4), (38.5, 124.4, 18.4), (43.4, 121.6, 18.4), (48.7, 117.2, 18)]
# The washroom at the back of the hall, under a roof of its own. Its lamps hang from that roof.
ROOF = 18.4
INSIDE = [(x, 136.3, 16.6) for x in (35.2, 40.2, 44.4)]
# The windows, by the wall they are in: middle, width, sill, spring, rise and kind. All of them can be seen through. `WINDOWS` in wash-steps.ts has the panes.
FACING = [(33.95, 2.1, 14.15, 16.2, 1.05, "glass"), (36.35, 1.4, 14.15, 16.2, .7, "glass"), (39.5, 3.5, 13, 15.9, 1.7, "open")]
WEST = [(128.65, 1.9, 14.15, 16.2, .95, "glass"), (131.15, 1.9, 14.15, 16.2, .95, "glass")]
WEST_ROOM = [(136.65, 2.9, 14.15, 16.2, 1.45, "glass")]
NORTH = [(34.5, 2.6, 14.15, 16.2, 1.3, "glass")]
NORTH_GATE = [(40.2, 3.4, 13, 16, 1.6, "open"), (43.7, 1.9, 14.15, 16.2, .95, "glass")]
# The floors, by x from and to, then y from and to: the hall with the washroom, the porch, the landing over the city and the head of the stair down.
FLOORS = ((30.6, 46.95, 126.5, 141), (40.5, 46.95, 115, 126.5), (30.6, 40.5, 121.9, 126.5), (46.95, 50.4, 115, 116.7))
# Lanterns on the piers light the front from the gallery and from below it: where each hangs and which way it faces.
OUTSIDE = [(31.6, 125.7, 16.32, 0), (34.5, 124, 15.7, -pi/2), (*edge(MID, .75), 3.6, TURN), (*edge(SPAN, 1.05), 3.6, TURN), (51.16, 114.7, 16.6, 0)]
# The two small washrooms beside the stair, by the height of their floors, and the lamp in each.
ALCOVES = (.65, 6.3)


def lit(p):
    """The warmth of the hanging lamps on a model."""
    p.at()
    for x, y, z in PENDANTS:
        p.emit((x, y, z), 14, 2.6)
    for spot in INSIDE:
        p.emit(spot, 9, 2.6)
    # The hall under the floor gets its light from the lanterns on the piers.
    for d in (2.2, 15):
        x, y = edge(d, -1)
        p.emit((x, y, 7.2), 13, 2.2)
    for x, y, z, turn in OUTSIDE:
        p.emit((x + .9*sin(turn), y - .9*cos(turn), z), 9.5, 2.1)
    for z in ALCOVES:
        p.emit((48.7, 118.9, z + 2.9), 6.5, 2.4)
        p.emit((48.7, 116.3, z + 3.2), 5, 1.5)


def low_wall(p, a, b, z, high=1.1):
    """Iron balustrade on flanged feet with a polished top rail."""
    dx, dy = b[0] - a[0], b[1] - a[1]
    steps = max(1, round(hypot(dx, dy) / 1.55))
    for i in range(steps + 1):
        x, y = a[0] + dx * i / steps, a[1] + dy * i / steps
        p.box((x, y, z + high / 2), (.064, .064, high), "iron")
        p.box((x, y, z + .046), (.15, .15, .092), "riveted")
        p.box((x, y, z + high - .08), (.085, .085, .085), "brass")
    for h in (.28, .62, high - .038):
        p.tube([(*a, z + h), (*b, z + h)], .038 if h > .7 else .019, "steel" if h < .7 else "iron", 7)


def arch(p, width, spring, rise, top, depth):
    """A continuous cast soffit, faced with tapered stones on both sides."""
    r = width / 2
    n = 2 * round((width + rise) / 1.45) + 1
    def arc(t, band=0):
        return -cos(t) * (r + band), spring + sin(t) * (rise + band)
    for i in range(n):
        a, b = pi * i / n, pi * (i + 1) / n
        x, z = arc(a)
        u, v = arc(b)
        p.add([(xx, y, zz) for y in (-depth, depth) for xx, zz in ((x, z), (u, v), (u, top), (x, top))],
              [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1)], ["boards", "boards", "slab"])
        key = i == n // 2
        thick = .63 if key else .48
        ring = [arc(t, h) for t, h in ((a+.002, -.025 if key else -.015), (b-.002, -.025 if key else -.015), (b-.002, thick), (a+.002, thick))]
        out = depth + (.18 if key else .09 + .008 * (i % 3))
        p.add([(x, y, z) for y in (-out, out) for x, z in ring],
              [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], "capital" if key else "coping")


def screen(p, x, y, rz, a0, a1, z0, z1, holes, depth, mat="brick", seed=1, plain=False):
    """A wall with two good faces, whose windows can be seen through. It faces as `wall` does, and the frames sit in the front half. A blind arch is a niche with brick at its back."""
    wall(p, x, y, rz, a0, a1, z0, z1, [(*size, "open" if kind == "blind" else kind) for *size, kind in holes], depth / 2, mat, seed)
    to = turned(x, y, rz)
    back = to(0, depth, 0)
    wall(p, back[0], back[1], rz + pi, -a1, -a0, z0, z1, [(-mid, *size, "open") for mid, *size, kind in holes if kind != "blind"], depth / 2, mat, seed + 1, plain)
    for mid, w, sill, spring, rise, kind in holes:
        if kind == "blind":
            at = to(mid, .45, 0)
            p.at(at[0], at[1], 0, rz=rz)
            p.box((0, 0, (sill + spring + rise)/2), (w + .1, .3, spring + rise - sill + .1), mat)
            p.at()


def console(p):
    """The shoulders of a pier that carry the floor in front of it."""
    for wide, side in ((1.1, [(0, 7.9), (.95, 7.9), (2.8, 11.05), (2.8, 11.58), (0, 11.58)]), (1.3, [(0, 11.58), (2.9, 11.58), (2.9, 12.1), (0, 12.1)])):
        n = len(side)
        p.add([(x * wide / 2, -out, z) for x in (-1, 1) for out, z in side],
              [tuple(range(n)), tuple(reversed(range(n, 2*n)))] + [(k, k+n, (k+1)%n+n, (k+1)%n) for k in range(n)], "boards")
    p.box((0, -.95, 7.82), (1.3, .5, .2), "capital")


def hall():
    p = Part("wash_steps_hall")
    for x, y in (FRONT, BACK, (31.6, 133.3), (31.6, 140), (37.4, 140), (46.2, 140)):
        foot = -7.5 if (x, y) == FRONT else -24
        p.at(x, y)
        stone(p, -1.2, 1.2, -1.2, 1.2, foot, foot + .5, "ashlar", .085)
        stone(p, -.98, .98, -.98, .98, foot + .5, foot + 1.24, "capital", .09)
        stone(p, -.8, .8, -.8, .8, foot + 1.24, 22.4, "boards")
        for z in (-14, -5, 3, 7.5, 12, 18.2, 22.3):
            if z < foot:
                continue
            cap = z in (7.5, 18.2, 22.3)
            p.box((0, 0, z - .12), (1.66, 1.66, .24), "slab", 1.13 if cap else 1)
            p.box((0, 0, z), (2, 2, .13) if cap else (1.71, 1.71, .075), "capital")
        # The slab rests on a pair of shoulders where it projects over the lane.
        if (x, y) in (FRONT, BACK):
            p.at(x, y, rz=TURN)
            console(p)
    # The pier between the two arches of the corner stands on the boiler house, like the one beside it.
    p.at(*edge(MID, 0), rz=TURN)
    stone(p, -.95, .95, -1.1, 1.1, -7.5, -7, "ashlar", .085)
    stone(p, -.74, .74, -.9, .9, -7, -6.26, "capital", .09)
    stone(p, -.6, .6, -.75, .75, -6.26, 22.4, "boards")
    for z in (-2.5, 1.6, 9, 12.1, 19.4, 22.3):
        p.box((0, 0, z), (1.29, 1.6, .075), "capital")
    console(p)
    # The outer corner, where the garden wall meets the front.
    p.at(51.16, 115.36)
    stone(p, -1, .84, -.86, .8, -24, -22.8, "ashlar", .09)
    stone(p, -.81, .81, -.66, .66, -22.8, 22.4, "boards")
    for z in (-17, -11.7, -5.5, .65, 6.3, 12.1, 19.4, 22.3):
        p.box((0, 0, z), (1.7, 1.4, .09), "capital")
    for z, spring, rise in ((22.4, 18.2, 3.4), (12.1, 7.5, 3.6)):
        for a, b in ((31.6, 37.4), (37.4, 46.2)):
            arch(p.at((a + b) / 2, 140), b - a - 1.6, spring, rise, z, .5)
        for a, b in ((126.5, 133.3), (133.3, 140)):
            arch(p.at(31.6, (a + b) / 2, rz=pi/2), b - a - 1.6, spring, rise, z, .5)
    for top, spring, bays in SPRINGS:
        for a, b in bays:
            arch(p.at(*edge((a + b) / 2, 0), rz=TURN), b - a, spring, 5 if b - a > 5 else 1.9, top, .6)
        # A collar around each pier is wide enough for its foot.
        collars = [(*FRONT, 0, 1.6, 1.6), (*BACK, 0, 1.6, 1.6), (*edge(MID, 0), TURN, 1.2, 1.5)] + [(51.16, 115.36, 0, 1.62, 1.32)] * (top > 20)
        for x, y, turn, w, d in collars:
            p.at(x, y, rz=turn)
            for out, low, high, mat in ((.72, -.15, 0, "capital"), (.48, -.4, -.15, "boards"), (.24, -.52, -.4, "capital")):
                p.box((0, 0, spring + (low + high)/2), (w + out, d + out, high - low), mat)
    arch(p.at(48.68, 115.5), 3.36, 16.4, 1.9, 22.4, .42)
    # An arcade between the porch and the hall: a small arch from the landing and a great one. A deep beam under the floor carries it from pier to pier.
    p.at()
    p.box((38.9, 126.5, 11.55), (13, .8, 1.1), "boards")
    arch(p.at(33.3, 126.5), 1.8, 15.6, .9, 22.4, .5)
    arch(p.at(40.25, 126.5), 8.5, 16.6, 4.25, 22.4, .6)
    p.at()
    p.box((35.1, 125.8, 17.7), (1.8, 3, 9.4), "boards")
    p.box((45.75, 126.5, 17.7), (2.5, 1.6, 9.4), "boards")
    for x, y, w, d in ((35.1, 125.8, 2.05, 3.25), (45.75, 126.5, 2.75, 1.85)):
        p.box((x, y, 16.5), (w, d, .3), "capital")
    stone(p, 45.4, 47, 125.7, 127.3, -24, 12.1, "boards")
    stone(p, 45, 47.4, 125.3, 127.7, -24, -23.5, "ashlar", .085)
    # Beams under the edges of the porch and the landing, with a strut from the pier by the stair.
    p.box((40.7, 120.8, 11.75), (.4, 11.4, .7), "girder")
    p.box((35.65, 122.1, 11.75), (9.9, .4, .7), "girder")
    p.box((43, 117.5, 11.7), (4.9, .5, .8), "girder")
    p.beam((45.4, 117.5, 8.6), (41, 117.5, 11.4), .34, "girder")
    # Flanged bearers return into the edge beam beside the stairs.
    p.at()
    for y in (127, 130.5, 133.3, 136.6, 139):
        h = .9 if y == 130.5 else .43
        p.box((39.475, y, 12.1 - h/2), (14.95, .175, h), "girder")
        p.box((39.475, y, 12.15 - h), (14.95, .5, .1), "girder")
        for x in (32.45, 36, 39.45, 43, 46.6):
            p.box((x, y, 12.1 - h/2), (.08, .44, h - .08), "riveted")
    p.box((34.3, 130.5, 11.21), (2.8, .52, .085), "rail")
    for x in (32.4, 36, 39.45, 43, 46.65):
        p.box((x, 133.5, 11.92), (.3, 14, .36), "boards")
    walk(p)
    lit(p)
    return p.build()


def walk(p):
    """The covered walk in front of the porch. It stands on a pier of its own, and one arch opens to the city and one to the leap."""
    x, y = WALK
    low, high = WALK_ROOF
    p.at(x, y)
    stone(p, -1.1, 1.1, -1.1, 1.1, -7.5, -7, "ashlar", .085)
    stone(p, -.88, .88, -.88, .88, -7, -6.26, "capital", .09)
    stone(p, -.7, .7, -.7, .7, -6.26, low, "boards")
    for z in (-2.5, 1.6, 7.5, 12.1):
        p.box((0, 0, z), (1.55, 1.55, .13), "capital")
    p.at()
    p.box((x, 124, (13 + low)/2), (1.2, 1.1, low - 13), "boards")
    for y0, w, d in ((y, 1.4, 1.4), (124, 1.2, 1.1)):
        for out, z0, z1, mat in ((.5, 16.25, 16.4, "capital"), (.3, 16, 16.25, "boards"), (.16, 15.88, 16, "capital")):
            p.box((x, y0, (z0 + z1)/2), (w + out, d + out, z1 - z0), mat)
    middle, wide, rise = WALK_CITY
    arch(p.at(x, middle, rz=-pi/2), wide, 16.4, rise, low, .5)
    # Pom holds on to the rail that runs along the edge of this arch.
    at = lambda a, out=0: (34.72, middle + cos(a)*(wide/2 - .16 + out), 16.4 + sin(a)*(rise - .16 + out))
    p.at()
    p.tube([at(pi*(.15 + .7*i/24)) for i in range(25)], .075, "rail", 10)
    for i in range(6):
        a = pi*(.18 + .64*i/5)
        p.beam(at(a), at(a, .2), .07, "brass")
    middle, wide, rise = WALK_LEAP
    arch(p.at(middle, y), wide, 16.4, rise, low, .4)
    p.at()
    # The roof lies against the front of the garden, just under its planting.
    slab(p, [(34.3, 116.4), (47, 116.4), edge(SPAN + .6, .2), edge(3.3, .2)], low, high, "terrace")
    for x0, x1, y0, y1 in ((34.2, 47.05, 116.3, 116.7), (34.2, 34.6, 116.7, 124.5)):
        p.box(((x0 + x1)/2, (y0 + y1)/2, high + .1), (x1 - x0, y1 - y0, .28), "coping")
        p.box(((x0 + x1)/2, (y0 + y1)/2, high - .2), (x1 - x0 + .07, y1 - y0 + .07, .07), "copper")
    for y0, x1 in ((119.3, 43), (121.5, 39.4)):
        p.box(((34.9 + x1)/2, y0, low - .16), (x1 - 34.9, .32, .4), "boards")
    # A spout lets the rain off the roof, clear of the porch.
    p.box((38, 116.1, high - .02), (.56, .9, .1), "copper")
    for s in (-1, 1):
        p.box((38 + s*.25, 116.1, high + .1), (.06, .9, .2), "copper")


MODELS = {"wash-steps-hall": hall}


def slab(p, border, low, high, mat):
    n = len(border)
    p.add([(x, y, z) for z in (low, high) for x, y in border],
          [tuple(reversed(range(n))), tuple(range(n, n*2))] + [(i, (i+1)%n, n+(i+1)%n, n+i) for i in range(n)],
          ["boards", mat] + ["boards"] * n)


def cut(points, axis, bound, sign):
    """Clip a row of tiles to the oblique edge of the gallery."""
    clipped = []
    for a, b in zip(points, points[1:] + points[:1]):
        u, v = sign * (a[axis] - bound), sign * (b[axis] - bound)
        if u >= 0:
            clipped.append(a)
        if u * v < 0:
            clipped.append(tuple(x + (y - x) * u / (u - v) for x, y in zip(a, b)))
    return clipped


def paving():
    p = Part("wash_steps_paving")
    rng = Random(43)
    colors = ["wash_blue", "wash_deep", "wash_green", "wash_blue"]
    kit.PALETTE.update(wash_worn="#6d8792", wash_patch="#7f7d74")
    # Everyone walks from the gate at the back past the tubs to the loading bay, and from the stair to the sink. There the glaze is gone.
    trails = [((40.2, 141), (39.5, 133.3), (39.3, 126.5), (42.6, 122), (44.2, 118), (47.6, 115.8)), ((39.4, 130), (36, 131.4), (33.2, 129), (33.3, 126.5), (33.2, 122.8), (40, 122.8))]

    def trodden(x, y):
        """How far a spot is from the nearest trail."""
        near = 9
        for trail in trails:
            for (ax, ay), (bx, by) in zip(trail, trail[1:]):
                t = min(1, max(0, ((x-ax)*(bx-ax) + (y-ay)*(by-ay)) / ((bx-ax)**2 + (by-ay)**2)))
                near = min(near, hypot(x - ax - t*(bx-ax), y - ay - t*(by-ay)))
        return near
    kit.PALETTE.update(dict.fromkeys(colors + ["wash_mend", "wash_grout"], "#456468"))
    for x0, x1, y0, y1 in FLOORS:
        slab(p, [(x0, y0), (x1, y0), (x1, y1), (x0, y1)], 12.1, 12.995, "wash_grout")
    # A tile that two floors share is cut where they meet.
    for i, j, border in ((i, j, [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]) for x0, x1, y0, y1 in FLOORS for j in range(int(y0/.3), int(y1/.3) + 1) for i in range(int(x0/.3), int(x1/.3) + 1)):
        x, y = i * .3, j * .3
        # What runs off the washing goes to a channel across the hall.
        if j == 441 and 121 <= i < 138:
            continue
        rim = border
        for axis, bound, sign in ((1, y + .007, 1), (1, y + .293, -1), (0, x + .007, 1), (0, x + .293, -1)):
            rim = cut(rim, axis, bound, sign)
        if len(rim) >= 3:
            mat = rng.choice(colors)
            if i in (106, 152) or j in (462, 415):
                mat = "wash_deep" if (i+j) % 3 else "wash_mend"
            if (x - 36.3)**2 + (y - 130)**2 < rng.uniform(.1, .46) or (x - 43.4)**2 + (y - 118)**2 < rng.uniform(.1, .31):
                mat = "wash_mend"
            worn = trodden(x + .15, y + .15)
            if rng.random() < .85 * max(0, 1 - worn / .75):
                mat = "wash_worn"
            # Tiles that came loose were bedded in cement, or left out and filled.
            if rng.random() < (.035 if worn < .9 else .012) or (i, j) in ((135, 428), (136, 428), (136, 429), (128, 453), (129, 453), (141, 446), (142, 446), (142, 447)):
                mat = "wash_patch"
            if len(rim) == 4 and rng.random() < (.16 if worn < .8 else .09):
                a, b, c, d = rim
                k = rng.uniform(.05, .24)
                rim = [(a[0] + k*(b[0]-a[0]), a[1] + k*(b[1]-a[1])), b, c, d, (a[0]+.08*(d[0]-a[0]), a[1]+.08*(d[1]-a[1]))]
            z = 13 + rng.uniform(0, .001)
            n = len(rim)
            p.add([(a, b, 12.9988) for a, b in rim] + [(a + (x+.15-a)*.06, b + (y+.15-b)*.06, z) for a, b in rim],
                  [tuple(range(n, 2*n))] + [(k, (k+1)%n, n+(k+1)%n, n+k) for k in range(n)], mat)
    for k in range(4):
        x = 36.3 + (k + .5) * 1.275
        p.box((x, 132.45, 12.995), (1.25, .2, .012), "grating")
        for s in (-1, 1):
            p.box((x, 132.45 + s*.122, 12.998), (1.27, .034, .012), "brass")
    # `RAILS` in wash-steps.ts has the same lines.
    for a, b in (((30.75, 125.6), (30.75, 122.05)), ((30.75, 122.05), (40.65, 122.05)), ((40.65, 122.05), (40.65, 115.14)), ((40.65, 115.14), (50.4, 115.14)),
                 ((46.87, 118.35), (46.87, 125.65)), ((48.7, 116.75), (50.3, 116.75)), ((42, 140.8), (45.5, 140.8))):
        low_wall(p, a, b, 13)
    p.box((40.2, 140.83, 13.016), (3.4, .22, .024), "brass")
    lit(p)
    return p.build()


MODELS["wash-steps-paving"] = paving


def rooms():
    p = Part("wash_steps_rooms")
    # The washroom: a wall towards the hall with two windows and an open bay, and a roof under the opening in the garden.
    screen(p, 0, 133.02, 0, 32.4, 46.95, 13, ROOF, FACING, .56, seed=3)
    p.box((39.65, 136.2, ROOF - .15), (14.5, 6.9, .3), "terrace")
    p.box((39.65, 133.02, ROOF + .02), (14.5, .3, .3), "coping")
    p.box((46.75, 136.4, 15.55), (.3, 5.7, 5.1), "brick")
    # The first bay of the open side is brick to where its arch springs. The wall of the washroom goes on up to the garden.
    screen(p, 31.88, 0, -pi/2, -132.5, -127.3, 13, 18.2, [(-mid, *rest) for mid, *rest in WEST], .56, seed=5)
    p.box((31.6, 129.9, 18.27), (.7, 5.2, .16), "coping")
    screen(p, 31.88, 0, -pi/2, -139.2, -134.1, 13, 22.4, [(-mid, *rest) for mid, *rest in WEST_ROOM], .56, seed=7)
    screen(p, 0, 139.55, 0, 32.4, 36.6, 13, 22.4, NORTH, .56, seed=9)
    screen(p, 0, 139.55, 0, 38.2, 45.4, 13, 18.25, NORTH_GATE, .56, seed=11)
    # The drying closet fills the corner between the stair and the stairwell. The landing of the stair passes through it.
    p.box((45.72, 129.6, 16.2), (2.45, 4.6, 6.4), "brick")
    p.box((45.72, 129.6, 19.45), (2.65, 4.8, .16), "coping")
    # The sail over the garden stands on a plinth here.
    p.box((36.57, 138.45, 13.9), (2.2, 2.1, 1.8), "boards")
    p.box((45.72, 132.45, 14.4), (2.45, 1.15, 2.8), "brick")
    # A fan of amber glass fills the arch above the back of the washroom. The low sun comes through as a glow.
    p.box((41.8, 139.83, 18.33), (7.3, .78, .2), "coping")
    rim = [(41.8 - 3.62*cos(pi*i/24), 18.4 + 3.24*sin(pi*i/24)) for i in range(25)]
    for y, way in ((139.8, 1), (139.86, -1)):
        p.add([(x, y, z) for x, z in rim], [tuple(range(25))[::way]], "amber_dim")
    for k in (.36, .7, .99):
        p.tube([(41.8 + (x-41.8)*k, 139.83, 18.4 + (z-18.4)*k) for x, z in rim], .05 if k < .9 else .08, "iron", 6, caps=False)
    for i in range(1, 12):
        x, z = 41.8 - 3.62*cos(pi*i/12), 18.4 + 3.24*sin(pi*i/12)
        near = .36 if i % 2 else 0
        p.tube([(41.8 + (x-41.8)*near, 139.83, 18.4 + (z-18.4)*near), (x, 139.83, z)], .035, "iron", 6)
    p.at()
    for x, y, z, turn in ((36, 126.85, 15.74, pi/2), (37.4, 139.2, 16.15, 0), (31.88, 129.9, 15.94, pi/2),
                          (45.4, 140, 16.2, -pi/2), (45.4, 117.5, 7.24, -pi/2),
                          (32.4, 133.3, 7.12, pi/2), (37.4, 139.2, 7.1, 0), (45.4, 140, -20.6, -pi/2)):
        lantern(p, x, y, z, turn)
        p.emit((x + .56*sin(turn), y - .56*cos(turn), z), 3.5, 2)
    for spot in OUTSIDE:
        lantern(p, *spot)
    for x, y, z in PENDANTS:
        p.at(x, y, z)
        p.tube([(0,0,22.4-z), (0,0,.42)], .02, "iron", 6)
        p.tube([(0,0,h) for h in (.44, .36, .22, .04, 0)], [.05, .1, .2, .42, .43], "riveted", 20, caps=False)
        p.tube([(0,0,h) for h in (.16, .02, -.1, -.15)], [.1, .15, .1, .03], "baths_lamp", 14)
    for x, y, z in INSIDE:
        p.at(x, y, z)
        p.tube([(0,0,ROOF-.3-z), (0,0,.42)], .02, "iron", 6)
        p.tube([(0,0,h) for h in (.44, .36, .22, .04, 0)], [.05, .1, .2, .42, .43], "riveted", 20, caps=False)
        p.tube([(0,0,h) for h in (.16, .02, -.1, -.15)], [.1, .15, .1, .03], "baths_lamp", 14)
    lit(p)
    return p.build()


MODELS["wash-steps-rooms"] = rooms


def alcoves():
    """Two small washrooms, one above the other, between the pier by the stair and the outer corner. Each has a balcony towards the leap."""
    p = Part("wash_steps_alcoves")
    rng = Random(88)
    kit.PALETTE.update(dict.fromkeys(["wash_blue", "wash_deep", "wash_green", "wash_mend"], "#456468"), wash_worn="#6d8792", wash_water="#78958b", wash_spout="#dfe9e6", stall_pale="#aa8e61")
    for k, z in enumerate(ALCOVES):
        p.at()
        # The floor runs from pier to wall, on two beams.
        p.box((48.7, 117.55, z - .15), (3.5, 4.9, .29), "terrace")
        for y in (115.4, 118.1):
            p.box((48.7, y, z - .5), (3.5, .34, .42), "boards")
        # Behind the pier the floor reaches out over the stair, on a brace from the pier and one along the wall.
        p.box((48.7, 119.86, z - .5), (3.5, .3, .42), "boards")
        for x in (46.86, 50.28):
            p.beam((x, 118.2, z - 2.1), (x, 119.86, z - .55), .24, "boards")
        p.box((48.7, 115.07, z - .06), (3.5, .16, .16), "coping")
        p.box((48.7, 115.06, z - .22), (3.5, .08, .05), "copper")
        for i in range(11):
            for j in range(9):
                p.box((47.17 + i*.3, 115.33 + j*.3, z + .003), (.285, .285, .012), rng.choice(["wash_blue", "wash_deep", "wash_green", "wash_mend" if (i+j) % 4 else "wash_worn"]))
        # The brick front, with one arch that lets the light out, and the walls behind it.
        for y, turn in ((118, 0), (118.4, pi)):
            wall(p, 48.68, y, turn, -1.72, 1.72, z, z + 4.1, [(0, 2.5, z, z + 1.9, 1.25, "open")], .21, "brick", 5 + k)
        p.box((47.06, 119.15, z + 2.05), (.24, 1.5, 4.1), "brick")
        p.box((48.68, 119.96, z + 2.05), (3.44, .24, 4.1), "brick")
        p.box((48.68, 119, z + 4.18), (3.5, 2.1, .2), "boards")
        p.box((48.68, 117.99, z + 4.14), (3.5, .3, .26), "coping")
        p.box((48.7, 119.05, z + .001), (3.1, 1.5, .01), "wash_blue")
        low_wall(p, (47, 115.2), (50.34, 115.2), z)
        low_wall(p, (47, 115.2), (47, 116.66), z)
        # A tub with its taps against the back wall, and folded linen on a shelf above it.
        tub(p.at(48.35, 119.28, z), rng, 2*k)
        p.at(48.7, 119.72, z)
        p.box((0, 0, 1.72), (2.6, .26, .045), "wood")
        for x in (-1.1, 0, 1.1):
            p.box((x, .02, 1.6), (.045, .22, .2), "iron")
        for x, count in ((-.95, 3), (-.25, 2), (.5, 4)):
            for i in range(count):
                p.stone((x + rng.uniform(-.02, .02), 0, 1.79 + i*.088), (.27, .12, .044), "linen" if i % 3 else "cream", i, 3, .2)
                p.box((x + .1, -.122, 1.79 + i*.088), (.022, .007, .07), "livery")
        # The lamp hangs in the arch, where both the tub and the balcony get its light.
        p.at(48.7, 118.75, z + 2.75)
        p.tube([(0, 0, 1.35), (0, 0, .3)], .016, "iron", 6)
        p.tube([(0, 0, h) for h in (.34, .28, .16, .02, 0)], [.04, .08, .16, .31, .32], "riveted", 18, caps=False)
        p.tube([(0, 0, h) for h in (.12, .02, -.08, -.13)], [.08, .12, .08, .02], "baths_lamp", 12)
        # Outside, a rail to dry on and a basket under it.
        p.at(48.35, 117.78, z)
        # Both brackets sit on the brick, and the rail reaches out past them.
        for x in (-1.26, -1):
            p.tube([(x, .23, 1.5), (x, -.12, 1.5)], .014, "iron", 6)
            p.box((x, .21, 1.5), (.07, .025, .13), "iron")
        p.tube([(-1.31, -.12, 1.5), (-.45, -.12, 1.5)], .013, "brass", 7)
        draped(p, -1.12, -.52, -.12, 1.51, .85, .6, "linen" if k else "teal_cloth", rng)
        basket(p.at(47.5, 116.98, z + .012, rz=.4 + k), rng, True)
        p.at(49.9, 115.75, z + .01, rz=.3)
        bucket(p, .15, .3)
    lit(p)
    return p.build()


MODELS["wash-steps-alcoves"] = alcoves


def tub(p, rng, k):
    # A pressed and rolled lip over a narrower foot, with a rounded rectangle in section.
    def rim(w, d, z):
        return [(sx*(w-.135) + .135*cos(a), sy*(d-.135) + .135*sin(a), z)
                for i, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1)))
                for a in [pi*(i + j/4)/2 for j in range(5)]]
    profile = [(.74, .34, .19), (.82, .43, .33), (.92, .48, .81), (.95, .5, .84), (.945, .495, .89), (.9, .45, .91), (.85, .4, .87), (.78, .34, .39)]
    n = 20
    verts = [v for row in profile for v in rim(*row)]
    for row in range(len(profile)-1):
        rings = verts[row*n:(row+2)*n]
        p.add(rings, [(i, (i+1)%n, (i+1)%n+n, i+n) for i in range(n)], "glaze" if row < 2 and k%2 else "glazed", True)
    p.add(rim(.845, .396, .73 - .036*k), [tuple(range(n))], "wash_water")
    for x in (-.55, .55):
        p.box((x, 0, .13), (.14, .65, .26), "iron", .7)
        p.box((x, 0, .035), (.24, .78, .07), "riveted")
    p.tube([(0, 0, .2), (0, 0, 0)], .095, "brass", 9)
    for x in (-.46, .48):
        p.tube(rounded_path([(x, .53, 0), (x, .53, 1.14), (x, .24, 1.14), (x, .24, 1.04)], .08, 4), .031, "brass", 9)
        for z in (.06, .78, 1.14):
            p.tube([(x, .53, z-.053), (x, .53, z+.053)], .064, "brass", 8)
        p.tube([(x, .53, 1.18), (x, .53, 1.27)], .02, "polished", 7)
        p.tube([(x-.08, .53, 1.26), (x+.08, .53, 1.26)], .024, "livery" if x < 0 else "ceramic", 7)
    if k in (0, 2):
        draped(p, -.58, .11, -.45, .914, .22 + k*.13, .21, "cream" if k else "teal_cloth", rng)
        p.tube([(.48, .24, 1.045), (.48, .24, .9), (.48, .24, .7)], [.017, .012, .01], "wash_spout", 9)
        p.tube([(.48, .24, .738 - .036*k), (.48, .24, .748 - .036*k)], [.07, .02], "wash_spout", 14, caps=False)
    p.box((.06, 0, .92), (.38, 1.05, .044), "wood")
    p.stone((.04, -.27, .979), (.08, .056, .033), "cream", seed=k, cuts=5, worn=.01)
    for j in range(11):
        p.box((1.4, (j-5)*.128, .034), (.66, .105, .064), "wood" if j != k else "stall_pale")
    for side in (-1, 1):
        p.box((1.4+side*.22, 0, .012), (.04, 1.44, .025), "iron")


def basket(p, rng, full):
    """Split cane, in bands over upright ribs."""
    def ring(z, r):
        return [(cos(i*tau/18)*r, sin(i*tau/18)*r*.78, z) for i in range(19)]
    p.add(ring(0, .29)[:-1] + ring(.45, .39)[:-1], [tuple(range(18))] + [(i, (i+1)%18, 18+(i+1)%18, 18+i) for i in range(18)], "rope")
    for a, b in zip(ring(0, .29)[:-1], ring(.45, .39)):
        p.tube([a, b], .011, "wood", 4)
    for z in (.025, .11, .2, .29, .38, .45):
        p.tube(ring(z, .295+.22*z), .02 if z == .45 else .012, "stall_pale", 5, caps=False)
    for s in (-1, 1):
        p.tube([(s*.37, -.11*cos(i*pi/7), .43+.1*sin(i*pi/7)) for i in range(8)], .019, "rope", 6)
    if full:
        for i in range(3):
            p.blob((.13*cos(i*2.1), .1*sin(i*2.1), .43), (.19, .14, rng.uniform(.1, .2)), rng.choice(["linen", "cream", "teal_cloth"]), .36, 2.7, i, 6, 9)


def mangle(p, side):
    for s in (-1, 1):
        for y in (-.27, .27):
            p.beam((s*.57, y, 0), (s*.57, 0, 1.25), .078, "girder")
            p.box((s*.57, y, .04), (.16, .16, .08), "iron")
        p.box((s*.57, 0, 1.02), (.09, .23, .61), "girder")
        p.tube([(s*.57, 0, 1.24), (s*.57, 0, 1.45)], .033, "brass", 7)
        p.tube([(s*.57, -.096, 1.44), (s*.57, .096, 1.44)], .024, "iron", 7)
    for z in (.9, 1.13):
        p.tube([(-.53, 0, z), (.53, 0, z)], .114, "stall_pale", 16)
        p.tube([(-.68, 0, z), (.68, 0, z)], .049, "brass", 9)
    p.box((0, -.33, .74), (1.18, .6, .055), "wood")
    p.box((0, 0, .28), (1.2, .094, .095), "girder")
    x = side*.68
    p.tube([(x, .34*cos(i*tau/24), .9+.34*sin(i*tau/24)) for i in range(25)], .032, "iron", 7, caps=False)
    for i in range(5):
        p.tube([(x, 0, .9), (x, .34*cos(i*tau/5), .9+.34*sin(i*tau/5))], .02, "girder", 5)
    p.tube([(x, .34, .9), (x+side*.19, .34, .9)], .036, "wood", 8)


def sink(p, rng):
    # One bench holds clean linen above a shelf and a deep rinse basin.
    for x in (-1.29, 1.29):
        for y in (-.32, .32):
            p.box((x, y, .41), (.08, .08, .82), "wood")
        p.box((x, .32, 1.31), (.07, .07, .92), "wood")
    p.box((0, 0, .24), (2.65, .72, .055), "wood")
    p.box((.61, 0, .84), (1.57, .78, .085), "wood")
    p.box((-.78, 0, .67), (1.2, .76, .09), "glazed")
    for s in (-1, 1):
        p.box((-.78 + s*.57, 0, .81), (.084, .76, .23), "glazed")
        p.box((-.78, s*.34, .81), (1.13, .077, .23), "glazed")
    p.tube([(-.72, 0, 0), (-.72, 0, .73)], .05, "iron", 10)
    p.tube(rounded_path([(-.7, .37, 0), (-.7, .37, 1.18), (-.7, .06, 1.18), (-.7, .06, 1.09)], .11), .031, "brass")
    p.tube([(-.7, .37, 1.02), (-.7, .23, 1.02)], .036, "polished", 8)
    p.box((0, .32, 1.69), (2.76, .07, .16), "wood")
    for i in range(7):
        x = (i-3)*.38
        p.tube([(x,.29,1.7), (x,.15,1.65), (x,.12,1.74)], .018, "brass", 7)
    draped(p, .28, .87, .14, 1.74, .55, .4, "teal_cloth", rng)
    for x, z, count in ((.29, .89, 3), (1, .89, 2), (.68, .28, 4)):
        for i in range(count):
            dx = x + rng.uniform(-.024, .024)
            p.stone((dx, -.05, z+.04+i*.088), (.292, .25, .044), "linen" if i%3 else "cream", i, 3, .26)
            p.box((dx+.15, -.302, z+.04+i*.088), (.022, .007, .069), "livery")


def dropped(p, rng, wide, long, mat, high=.09):
    """A cloth that slid off onto the floor. It lies bunched, with folds that run across it and one corner turned over."""
    n, m = 30, 22
    a, b, c = (rng.uniform(0, tau) for _ in range(3))
    verts, uvs = [], []
    for j in range(m + 1):
        for i in range(n + 1):
            u, v = i/n*2 - 1, j/m*2 - 1
            # The folds pull the cloth together, so its hems run in waves.
            fold = sin(u*8 + 2.2*sin(v*1.7 + a) + b)
            low = max(0, 1 - u*u*.55 - v*v*.45)
            x = wide*(u*(.72 + .2*sin(v*2.3 + c)) + .07*cos(u*8 + 2.2*sin(v*1.7 + a) + b))
            y = long*(v*(.86 + .13*sin(u*4 + a)) + .2*sin(u*2.2 + c) + .05*fold)
            z = .007 + high*(.5 + .5*fold)**1.7*low + .3*high*max(0, sin(v*7 + u*2 + c))*low
            if u + v > 1.25:
                k = u + v - 1.25
                x, y, z = x - 1.5*k*wide, y - 1.5*k*long, z + .02 + .03*k
            verts.append((x, y, z))
            uvs.append((u*wide, v*long))
    p.add(verts, [(j*(n+1)+i, j*(n+1)+i+1, (j+1)*(n+1)+i+1, (j+1)*(n+1)+i) for j in range(m) for i in range(n)], mat, True, uvs)


def bucket(p, r=.15, high=.3, water=True):
    p.tube([(0, 0, h) for h in (0, .012, high - .02, high)], [r*.74, r*.76, r, r*1.02], "zinc", 20, caps=False)
    p.tube([(0, 0, .004), (0, 0, .01)], r*.74, "zinc", 20)
    for h in (.05, high*.62, high):
        q = r*(.76 + .25*h/high)
        p.tube([(q*cos(t*tau/20), q*sin(t*tau/20), h) for t in range(21)], .006, "zinc", 5, caps=False)
    p.tube([(-r*1.04, 0, high - .03), (-r*.95, -.09, high - .012), (0, -r*1.25, high - .0), (r*.95, -.09, high - .012), (r*1.04, 0, high - .03)], .005, "iron", 5)
    if water:
        p.tube([(0, 0, high*.72), (0, 0, high*.725)], r*.93, "wash_water", 20)


def middle(p, rng):
    """What people leave where they wash, out on the open floor."""
    # Whoever mops the floor has parked the bucket by the drain, with the mop in the wringer.
    p.at(33.6, 130.6, 13, rz=.5)
    p.box((0, 0, .1), (.5, .3, .025), "iron")
    for x in (-.2, .2):
        for y in (-.13, .13):
            p.tube([(x, y - .012, .042), (x, y + .012, .042)], .042, "ink", 12)
            p.box((x, y, .075), (.03, .03, .05), "iron")
    p.at(33.6 - .1*cos(.5), 130.6 - .1*sin(.5), 13.11, rz=.5)
    bucket(p, .16, .32)
    p.at(33.6, 130.6, 13.11, rz=.5)
    p.box((.12, 0, .3), (.2, .26, .02), "iron")
    for y in (-.07, .07):
        p.tube([(.03, y, .36), (.21, y, .36)], .034, "stall_pale", 10)
    p.tube([(.12, 0, .3), (.12, 0, 0)], .016, "iron", 6)
    p.tube([(.22, .09, .36), (.3, .09, .36), (.33, .09, .5)], .011, "iron", 6)
    p.tube([(.1, 0, .34), (-.06, .05, 1.34)], .014, "wood", 8)
    for k in range(22):
        a, r = k*2.4, .012*k**.5
        x, y = .1 + r*cos(a), r*sin(a)*.6
        p.tube([(x*.98 + .002, y*.4, .42), (x, y, .3), (x + .02*cos(a), y*1.5, .13 + rng.uniform(0, .05))], .0085, "cream", 5)
    # The rinse tub stands by the foot of the stair with a washboard in it, a stool beside it and the soap within reach.
    p.at(40.9, 127.6, 13, rz=.25)
    staves = 20
    for k in range(staves):
        a, b = k*tau/staves, (k + .94)*tau/staves
        verts = [(r*cos(t), r*sin(t), z) for z, r in ((0, .4), (.4, .46)) for t in (a, b)] + [(r*cos(t), r*sin(t), z) for z, r in ((0, .375), (.4, .435)) for t in (a, b)]
        p.add(verts, [(0, 1, 3, 2), (5, 4, 6, 7), (2, 3, 7, 6), (1, 5, 7, 3), (4, 0, 2, 6)], "wood" if k % 6 else "stall_pale")
    for z in (.07, .3):
        r = .403 + .15*z
        p.tube([(r*cos(t*tau/40), r*sin(t*tau/40), z) for t in range(41)], .009, "iron", 5, caps=False)
    p.tube([(0, 0, .29), (0, 0, .295)], .42, "wash_water", 32)
    p.blob((-.13, .06, .29), (.2, .16, .07), "cream", .5, 3, 2, 8, 14)
    p.blob((.12, -.17, .285), (.13, .11, .05), "teal_cloth", .5, 3, 5, 8, 12)
    on = lambda u, h: (.16 + .2*h, u*cos(.2) + .05, .14 + .62*h)
    for u in (-.15, .15):
        p.beam(on(u, 0), on(u, 1), .028, "wood")
    for h in (.12, .74, .97):
        p.beam(on(-.15, h), on(.15, h), .026, "wood")
    for k in range(17):
        p.tube([on(-.14, .16 + k*.034), on(.14, .16 + k*.034)], .0095, "zinc", 6)
    p.box((-.42, -.2, .412), (.1, .16, .014), "stall_pale")
    p.stone((-.42, -.2, .437), (.036, .05, .018), "cream", 7, 5, .02)
    p.at(40.15, 127, 13, rz=.7)
    p.tube([(0, 0, .33), (0, 0, .365)], [.15, .155], "wood", 18, smooth=False)
    for k in range(3):
        a = k*tau/3
        p.tube([(.09*cos(a), .09*sin(a), .33), (.15*cos(a), .15*sin(a), 0)], .017, "wood", 7)
    p.at(40.95, 128.45, 13, rz=1.9)
    bucket(p, .14, .28)
    # What has been rinsed dries in the sun on a folding horse. One cloth slid off on the way there.
    p.at(34.2, 128.8, 13, rz=.35)
    for x in (-.72, .72):
        for s in (-1, 1):
            p.beam((x, -s*.36, 0), (x + .03*s, s*.3, 1.22), .03, "stall_pale")
        p.tube([(x - .03, 0, .6), (x + .03, 0, .6)], .012, "brass", 6)
    for y, z in ((-.295, 1.2), (.295, 1.2), (-.2, 1.0), (.2, 1.0), (-.25, .24), (.25, .24)):
        p.tube([(-.76, y, z), (.76, y, z)], .012, "stall_pale", 7)
    for x0, x1, y, front, back, mat in ((-.68, -.12, -.295, .62, .5, "cream"), (-.02, .3, -.295, .44, .52, "teal_cloth"), (.36, .69, -.295, .58, .4, "linen"), (-.6, .1, .295, .52, .6, "linen"), (.2, .66, .295, .5, .38, "cream")):
        draped(p, x0, x1, y, 1.214, front, back, mat, rng)
    p.at(35.6, 130.4, 13, rz=.9)
    dropped(p, rng, .42, .33, "cream")
    p.at(37.9, 135.6, 13, rz=2.2)
    dropped(p, rng, .24, .3, "teal_cloth", .06)
    # A scrubbing brush lies where the scrubbing stopped.
    p.at(37.4, 128.6, 13, rz=.6)
    p.box((0, 0, .045), (.2, .07, .025), "wood", .92)
    for x in range(9):
        for y in range(3):
            p.tube([(-.08 + x*.02, -.022 + y*.022, .035), (-.082 + x*.0205, -.025 + y*.025, .002)], .007, "rope", 4)
    p.at()


def laundry():
    p = Part("wash_steps_laundry")
    rng = Random(553)
    kit.PALETTE.update(wash_water="#78958b", wash_spout="#dfe9e6", stall_pale="#aa8e61")
    sink(p.at(46.28, 123.4, 13, rz=-pi/2), rng)
    middle(p, Random(77))
    # Two tubs stand in the hall under the windows, and four along the side walls of the washroom. A pipe behind each pair feeds it.
    for i, (x, y, turn) in enumerate(((33.6, 132.45, 0), (36.35, 132.45, 0), (32.98, 135.4, pi/2), (32.98, 137.8, pi/2), (46.05, 135.4, -pi/2), (46.05, 137.8, -pi/2))):
        tub(p.at(x, y, 13, rz=turn), rng, i % 4)
    p.at()
    for a, b in (((32.45, 132.95), (37.4, 132.95)), ((32.47, 134.1), (32.47, 139)), ((46.55, 134.1), (46.55, 139))):
        for z in (13.11, 13.34):
            p.tube([(*a, z), (*b, z)], .06, "copper", 10)
    for x, y, a, side in ((43.9, 134.4, 0, 1), (42.4, 116.1, pi, -1)):
        mangle(p.at(x, y, 13, rz=a), side)
        draped(p, -.41, .22, -.64, .8, .52, .2, "linen", rng)
    for x, y, z, full in ((32.5, 129.9, 13, True), (43.9, 116.4, 13, False), (43, 138.9, 13, True),
                          (50, 140.58, .65, False), (50, 140.58, .85, True), (50, 115.39, -11.7, True), (46.33, 138.65, -24, True)):
        basket(p.at(x, y, z + 0.004, rz=rng.uniform(-.3, .3)), rng, full)
    lit(p)
    return p.build()


MODELS["wash-steps-laundry"] = laundry


def flight(p, x, y, low, high, run, rng, wide=1.6, braces=()):
    rise = high - low
    steps = round(rise / .18)
    dy, dz = run / steps, rise / steps
    p.at(x, y, low)
    for i in range(steps):
        h, t = (i + .5)*dz, (i + .5)*dy
        p.box((0, t, h-.145), (wide - .02, abs(dy), .28), "slab" if rng.random() > .16 else "capital")
        lip = t - .46*dy
        p.box((0, lip, h-.025), (wide - .04, .055, .055), "coping")
    # The steps are cast in one with the slab under them and a low curb on each side.
    side = [(0, -.42), (0, .1), (run, rise + .1), (run, rise - .42)]
    p.add([(x, t, z) for x in (.1 - wide/2, wide/2 - .1) for t, z in ((0, -.36), (run, rise - .36))], [(0, 1, 3, 2)], "boards")
    for s in (-1, 1):
        a = s*(wide/2 - .04)
        p.add([(a + w, t, z) for w in (-.08, .08) for t, z in side], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], "slab")
        for h in (.48, 1.06):
            p.tube([(a, 0, h), (a, run, rise+h)], .036 if h > .5 else .02, "iron", 7)
        posts = max(4, round(abs(run)/1.4))
        for i in range(posts + 1):
            t, z = run*i/posts, rise*i/posts
            p.box((a, t, z+.56), (.05, .05, 1), "iron")
            p.box((a, t, z+.13), (.11, .11, .1), "riveted")
            p.box((a, t, z+1.04), (.075, .075, .065), "brass")
    # A bulkhead lamp in the wall lights every other brace.
    for y0 in braces[1::2]:
        t = y0 - y
        p.emit((-.9, t, rise*t/run + 1.7), 7, 1.5)
    # The wall carries the stringers on knee braces.
    for y0 in braces:
        t = y0-y
        z, back = rise*t/run, 50.26-x
        p.box(((back-.88)/2, t, z-.5), (back+.88, .26, .3), "boards")
        p.box((back-.055, t, z-.98), (.12, .38, 1.5), "slab")
        p.beam((back, t, z-1.61), (-.59, t, z-.56), .2, "boards")


def stair():
    p = Part("wash_steps_stair")
    rng = Random(106)
    for i, (a, b) in enumerate(((13, .65), (.65, -11.7), (-11.7, -24))):
        # The inner flights reach the wall across the outer lane. By the back landing the next flight is close below, and the landing carries that end.
        braces = (119.2, 123.54, 128, 132.5) + ((136.8,) if i%2 else ())
        flight(p, 49.45 if i%2 else 47.75, 116.7 if i%2 else 139.3, b, a, 22.6 if i%2 else -22.6, rng, braces=braces)
    # From the washroom floor a broad flight climbs to a landing, and a second one goes back along the wall up to the garden.
    flight(p, 43, 126.5, 13, 16.2, 5.45, rng, 2.8)
    flight(p, 49.45, 131.95, 16.2, 25, -14.65, rng, braces=(119.2, 123.54, 128))
    p.at()
    p.add([(x, y, z) for x in (41.72, 44.28) for y, z in ((126.9, 13), (133, 13), (133, 15.9), (131.95, 15.9))], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], "brick")
    stone(p, 41.6, 50.4, 131.9, 133.02, 15.9, 16.2, "slab", .03)
    for a, b in (((41.68, 132), (41.68, 133)), ((46.95, 131.95), (48.62, 131.95)), ((46.95, 132.98), (50.3, 132.98))):
        low_wall(p, a, b, 16.2)
    for z, y, end in ((.65, 140.15, 140.9), (-11.7, 115.85, 115.1)):
        stone(p, 46.95, 50.4, y-.85, y+.85, z-.3, z, "slab", .03)
        p.box((48.65, y, z-.46), (3.56, .25, .34), "girder")
        p.beam((50.36, y, z-2.2), (47.35, y, z-.5), .24, "girder")
        low_wall(p, (47, end), (50.38, end), z)
        low_wall(p, (47, y-.8), (47, y+.8), z)
    # The wall along the stair, with a row of windows for each flight.
    for i, (lo, hi) in enumerate(((-24, -11.7), (-11.7, .65), (.65, 13), (13, 22.4))):
        bays = [117.1, 121.3, 125.75, 130.25, 134.7, 138.9]
        openings = []
        for k, y in enumerate(bays):
            wide = 2.12 if k in (0, 5) else 2.86
            sill = lo + .93 + (hi-lo-5.8) * ((5-k if i%2 == 0 else k) / 5)
            if i == 3:
                sill = lo + 1.08
            # A house stands against the foot of the wall, except where the street comes through. The arches there are filled with brick.
            openings.append((128-y, wide, sill, sill + (3.92 if i == 3 else 2.26), wide*.44, "blind" if i == 0 and k in (0, 3, 4, 5) else "glass"))
        if i == 2:
            # The front bay has a door to each of the two small washrooms.
            del openings[0]
            for z, top in zip(ALCOVES, (ALCOVES[1], hi)):
                wall(p, 50.4, 128, -pi/2, 8.8, 13, z, top, [(11.02, 1.35, z, z + 2.15, .6, "door")], .25, "brick", 71 + int(z))
        screen(p, 50.4, 128, -pi/2, -13, 8.8 if i == 2 else 13, lo, hi, openings, 1.56, "brick", 63+i, True)
        if i == 2:
            wall(p, 51.96, 128, pi/2, -13, -8.8, lo, hi, (), .25, "brick")
        p.box((51.18, 128, hi-.22), (1.75, 26.14, .44), "boards")
        for y in (115.09, 140.91):
            p.box((51.18, y, (lo+hi)/2), (1.14, .22, hi-lo), "brick")
        for y in [115.25, 119.2, 123.54, 128, 132.5, 136.8, 140.75]:
            p.box((51.2, y, (lo+hi)/2), (1.88, .41, hi-lo), "brick")
            p.box((51.2, y, hi-.55), (1.99, .59, .24), "coping")
    p.box((51.18, 128, 23.7), (1.56, 26, 2.6), "boards")
    for y, z in ((140, 3.18), (116, -9.24), (140, 15.74), (116, 15.74), (140, -21.27)):
        lantern(p, 50.4, y, z, -pi/2, .84)
        p.emit((49.9, y, z), 8, 2)
    for y in (119.2, 136.8):
        p.tube([(52.31, y, -24), (52.31, y, 24.6), (51.84, y, 24.6)], .105, "copper", 10)
        for z in range(-22, 25, 4):
            p.tube([(52.31, y, z-.08), (52.31, y, z+.08)], .135, "steel", 8)
            p.box((52.13, y, z), (.34, .2, .1), "steel")
    lit(p)
    return p.build()


MODELS["wash-steps-stair"] = stair


def bed(p, a, b, c, d):
    p.box(((a+b)/2, (c+d)/2, .185), (b-a, d-c, .37), "soil")
    for x in (a, b):
        p.box((x, (c+d)/2, .21), (.14, d-c+.14, .42), "ashlar")
    for y in (c, d):
        p.box(((a+b)/2, y, .21), (b-a-.14, .14, .42), "ashlar")
    p.tube([(a+.14, c+.12, .4), (a+.14, d-.12, .4)], .023, "copper", 7)


def garden():
    p = Part("wash_steps_garden")
    # The main slab returns around two holes, for the sun and for the top flight.
    slab(p, [edge(0, .9), edge(SPAN, .9), (46.2, 115), (48.65, 115), (48.65, 127), (30, 127), (30, 126.5), FRONT], 22.4, 25, "terrace")
    for a, b, c, d in ((30, 35.1, 127, 141), (35.1, 48.4, 136.9, 141), (48.4, 48.65, 127, 141), (48.65, 50.4, 126, 141), (48.65, 50.4, 115, 117.3)):
        slab(p, [(a,c), (b,c), (b,d), (a,d)], 22.4, 25, "terrace")
    # Concrete ribs under the planting beds and over the stair.
    for x, a, b in ((32.9, 126, 141), (34.83, 125, 141), (46.67, 117, 126.9), (48.6, 115, 141)):
        p.box((x, (a+b)/2, 22.2), (.38, b-a, .42), "boards")
    for y, a, b in ((126.73, 31, 48.6), (137.17, 31, 48.6), (124, 36, 48.6), (121.8, 40, 48.6)):
        p.box(((a+b)/2, y, 22.18), (b-a, .32, .46), "boards")
    # A coping over the outer cornice. The rail is lower on top of the upstand.
    def coping(a, b):
        dx, dy = b[0]-a[0], b[1]-a[1]
        span = hypot(dx, dy)
        p.at(*a, 25, rz=atan2(dy, dx))
        p.box((span/2, 0, -.2), (span, .4, .46), "boards")
        p.box((span/2, 0, -2.42), (span, .34, .17), "coping")
        p.box((span/2, 0, -.46), (span, .47, .07), "copper")
        n = round(span/1.25)
        for i in range(n):
            stone(p, i*span/n+.008, (i+1)*span/n-.008, -.26, .26, .03, .22, "coping", .028)
        low_wall(p, (0, 0), (span, 0), .22, .88)
    outer = [edge(0,.8), edge(SPAN,.8), (46.3,115.13), (51.82,115.13), (51.82,140.85), (30.13,140.85), (30.13,126.58), edge(0,.8)]
    for a, b in zip(outer, outer[1:]):
        coping(a, b)
    p.at(z=25)
    for a, b in (((34.97,126.86),(48.53,126.86)), ((34.97,137.04),(48.53,137.04)),
                 ((34.97,126.86),(34.97,137.04)), ((48.53,126.86),(48.53,137.04)),
                 ((48.52,117.4),(48.52,126.12)), ((48.52,126.12),(50.54,126.12)), ((50.54,126.12),(50.54,117.4))):
        low_wall(p, a, b, 0)
    for a, b, inner in (((35.1,127),(48.4,127),(0,1)), ((35.1,136.9),(48.4,136.9),(0,-1)), ((35.1,127),(35.1,136.9),(1,0)), ((48.4,127),(48.4,136.9),(-1,0))):
        long = hypot(b[0]-a[0], b[1]-a[1])
        n = round(long/1.18)
        along = 0 if a[1] == b[1] else 1
        for i in range(n):
            t0, t1 = [a[along] + long*k/n + e for k, e in ((i,.006), (i+1,-.006))]
            across = sorted((a[1-along]-.3*inner[1-along], a[1-along]+.07*inner[1-along]))
            if along:
                stone(p, *across, t0, t1, -.02, .13, "coping", .025)
            else:
                stone(p, t0, t1, *across, -.02, .13, "coping", .025)
        mid = [(a[0]+b[0])/2, (a[1]+b[1])/2]
        for depth, wide, high, mat in ((.05,.1,.1,"copper"), (.95,.05,.06,"boards"), (1.75,.05,.06,"boards"), (2.5,.16,.2,"coping")):
            size = (wide, long, high) if along else (long, wide, high)
            p.box((mid[0]+inner[0]*wide/2, mid[1]+inner[1]*wide/2, -depth), size, mat)
        for i in range(1, round(long/2.65)):
            t = i*long/round(long/2.65)
            at = (a[0]+.02*inner[0], a[1]+t) if along else (a[0]+t, a[1]+.02*inner[1])
            p.box((*at, -1.35), (.06,.07,2.3) if along else (.07,.06,2.3), "coping")
    for bounds in ((30.65,32.66,128.2,137.85), (32.8,34.4,138.28,140.29), (42.3,45.9,138.28,140.29), (46.6,48.3,118,122)):
        bed(p, *bounds)
    p.at(*edge(0, .38), 25, rz=TURN)
    for a, b in ((2.7, 6.7), (8.8, 13.45)):
        bed(p, a, b, 0, .84)
    # Louvred cowls and ceramic collars where the hot air leaves the roof. Two flues come up through the wall beside the stair.
    for x, y, high in ((31.4, 139.43, 0), (51.02, 119.7, .9), (51.02, 123.6, .9)):
        p.at(x, y, 25)
        p.box((0, 0, .14), (1.32, 1.32, .28), "slab")
        p.tube([(0,0,z) for z in (.27,.4,1.17+high,1.29+high)], [.61,.48,.48,.6], "glazed", 20)
        for z in (.37, 1.15+high):
            p.tube([(0,0,z), (0,0,z+.075)], .54, "brass", 16)
        for z in (1.3,1.45,1.6):
            p.tube([(0,0,z+high), (0,0,z+high+.11)], [.65,.51], "copper", 20, caps=False)
        for i in range(6):
            a = i*tau/6
            p.box((.49*cos(a), .49*sin(a), 1.51+high), (.048, .048, .53), "iron")
        p.tube([(0,0,1.76+high), (0,0,1.92+high)], [.68,.14], "copper", 20)
    p.at(*FRONT, rz=TURN)
    p.box((1.25, -1.08, 24.63), (.56, .93, .12), "copper")
    for s in (-1, 1):
        p.box((1.25+s*.25, -1.08, 24.78), (.073, .93, .25), "steel")
    p.box((1.25, -.96, 24.78), (.42, .05, .2), "grating")
    lit(p)
    return p.build()


MODELS["wash-steps-garden"] = garden
# The sail of this garden stands low, on a plinth in the washroom, so it is a model of its own that `holdSails` leaves alone.
MODELS["wash-steps-fan"] = sail.solar_fan


# The rope of the long line, from the garden to the pier. draw.ts hangs the sheets on it.
SHEETS = (34.4, 123.55, 26.1, 24.4, 126.75, 24.3)


def hoist():
    p = Part("wash_steps_hoist")
    span = hypot(9.2, 16)
    p.at(34.2, 127, 25, rz=atan2(-16, -9.2))
    for z, w in ((.12, 1.18), (.31, .83), (.46, .58)):
        p.box((0, 0, z), (w, w, .23), "riveted")
    rivet(p, [(x,y,.25) for x in (-.48,.48) for y in (-.48,.48)], (0,0,1), .058, "brass")
    p.box((0, 0, 3.98), (.36, .36, 7.34), "girder")
    for z in (.58, 3.82, 5.82, 6.41, 7.52):
        p.box((0, 0, z), (.49, .49, .12), "riveted")
    p.box((span/2, 0, 6.15), (span, .14, .27), "girder")
    for h in (6.02, 6.3):
        p.box((span/2, 0, h), (span+.15, .31, .061), "steel")
    p.box((span-2.94, 0, 5.99), (5.27, .33, .056), "rail")
    p.beam((0,0,3.78), (3.6,0,6), .18, "girder")
    for i in range(12):
        d = (i+.5)*span/12
        p.box((d,0,6.16), (.068,.32,.32), "riveted")
    for s in (-1,1):
        p.tube([(span-.44,.09*s,6.31),(0,.2*s,7.58),(-2.68,s*1.14,.15)], .034, "steel", 7)
        p.box((-2.68,s*1.14,.12), (.44,.38,.24), "iron")
    p.at()
    p.beam((25,111,31.13), (23.78,111,31.13), .17, "girder")
    p.beam((23.78,111,31.13), (23.78,111,30.13), .14, "girder")
    p.beam((31.9,126.2,15.32), (30.86,124.84,15.32), .17, "girder")
    p.box((31.52,125.68,14.98), (.46,.07,1.15), "riveted")
    rivet(p, [(x,125.64,z) for x in (31.36,31.68) for z in (14.5,15.46)], (0,-1,0), .04, "brass")
    p.beam((31.9,126.2,14.3), (30.86,124.84,15.32), .1, "steel")
    p.beam((30.86,124.84,13), (30.86,124.84,15.32), .11, "girder")
    for x, y, z in ((23.78,111,30.13), (30.86,124.84,15.32)):
        p.at(x,y,z,rz=atan2(13.84,7.08))
        p.tube([(0,-.065,0),(0,.065,0)], .265, "brass", 20)
        for s in (-1,1):
            p.tube([(0,s*.062,0),(0,s*.079,0)], .31, "iron", 20)
        p.tube([(0,-.125,0),(0,.125,0)], .091, "brass", 10)
    p.at()
    # The long line runs from the rail of the garden to the pier of the main. Whoever hangs the sheets stands by the rail and reels them out.
    x0, y0, z0, x1, y1, z1 = SHEETS
    p.beam((34.62, 123.95, 25), (34.62, 123.95, 26.5), .09, "girder")
    p.beam((34.62, 123.95, 26.42), (x0, y0, 26.42), .08, "girder")
    p.beam((34.62, 123.95, 25.75), (x0, y0, 26.42), .05, "steel")
    p.beam((x1, 127.25, z1+.36), (x1, y1, z1+.36), .12, "girder")
    p.box((x1, 127.21, z1+.36), (.42,.06,.6), "riveted")
    for x, y, z in ((x0, y0, z0+.18), (x1, y1, z1+.18)):
        p.at(x,y,z,rz=atan2(y1-y0,x1-x0))
        p.tube([(0,-.045,0),(0,.045,0)], .18, "brass", 18)
        p.tube([(0,-.09,0),(0,.09,0)], .06, "iron", 8)
    p.at()
    for s in (0,1):
        p.tube([(x0+(x1-x0)*t, y0+(y1-y0)*t, z0+s*.36+(z1-z0)*t-(.4-.12*s)*sin(t*pi)) for t in [i/24 for i in range(25)]], .018, "rope", 6)
    # A third line crosses the lane, from the corner of the boiler house to the pier.
    p.beam((38.6,131.7,-9.64), (38.9,131.9,-9.64), .1, "girder")
    p.beam((45.85,139.25,-9.94), (45.6,138.95,-9.94), .1, "girder")
    p.box((45.85,139.19,-9.94), (.42,.06,.6), "riveted")
    for x, y, z in ((38.9,131.9,-9.82), (45.6,138.95,-10.12)):
        p.at(x,y,z,rz=atan2(7.05,6.7))
        p.tube([(0,-.045,0),(0,.045,0)], .18, "brass", 18)
        p.tube([(0,-.09,0),(0,.09,0)], .06, "iron", 8)
    p.at()
    for s in (0,1):
        p.tube([(38.9+6.7*t, 131.9+7.05*t, -10+s*.36-.3*t-(.45-.15*s)*sin(t*pi)) for t in [i/20 for i in range(21)]], .016, "rope", 6)
    for s in (-1,1):
        p.tube([(30.86-7.08*t, 124.84-13.84*t, 15.32+14.81*t+s*.36-.8*sin(t*pi)) for t in [i/30 for i in range(31)]], .021, "rope", 6)
    return p.build()


MODELS["wash-steps-hoist"] = hoist


def works():
    p = Part("wash_steps_works")
    rng = Random(511)
    kit.PALETTE.update(close_steel="#333339", stall_pale="#a59067")
    # Two brick fronts lean against the back of the house on the market street: the way in for the laundry faces up the lane,
    # and the office and the stokehold face the paving.
    fronts = ((38.8, 122.2, pi/2, 18.2,
               [(-6.2, 2.1, 0, 2.17, .8, "door"), (-2.5, 2.7, 1.1, 3.2, 1.3, "window"), (1.5, 2.7, 1.1, 3.2, 1.3, "window"), (5.9, 2.4, 0, 2.48, 1.1, "door")],
               [(-6.2, 2.5), (-2.1, 2.9), (2.1, 2.9), (6.2, 2.5)]),
              (29.65, 131.75, pi, 18.3,
               # The pier of the garden stands before the brick between the door and the first window.
               [(-7, 2.5, 0, 2.6, 1.2, "door"), (2.2, 3.3, 1, 3.2, 1.6, "window"), (6.4, 2.6, 1, 3.3, 1.25, "window")],
               [(-6.2, 3), (2.2, 3.2), (6.4, 3)]))
    for i, (x, y, turn, length, holes, top) in enumerate(fronts):
        p.at(x,y,-24,rz=turn)
        # Leave five centimetres between the lit rooms and the market house foundation.
        wall(p, 0, 0, 0, -length/2, length/2, 0, 6.05, holes, .17, "brick", 482+i)
        wall(p, 0, 0, 0, -length/2, length/2, 6.05, 16.13,
             [(a, w, 7.4, 11.3, w/2, "window") for a, w in top], .22, "brick_red", 427+i)
        for a in (-length/2+.3, length/2-.3):
            p.box((a, -.08, 8), (.68,.36,16), "brick")
            p.box((a, -.09, .67), (.76,.49,1.34), "ashlar")
        for h, d, off, mat in ((5.85,.14,-.08,"brick_red"), (6.08,.28,-.04,"coping"), (14.82,.16,-.09,"brick"), (15.98,.32,-.04,"boards"), (16.27,.41,-.04,"copper")):
            p.box((0, off, h), (length+.34, d*2, d), mat)
        p.box((0, .37, 16.36), (length, .82, .28), "boards")
        for mid, w, sill, *_ in holes:
            if sill == 0:
                lantern(p, mid+w/2+.62, 0, 2.63, 0)
                p.emit((mid+w/2+.62,-.56,2.63), 3.2, 2.4)
                wide = w+.83
                p.add([(mid+x*wide/2, y, z+h) for h in (0, .05) for y, z in ((0, 4.72), (-1.24, 4.36)) for x in (-1, 1)],
                      [(0, 1, 3, 2), (4, 6, 7, 5), (0, 2, 6, 4), (1, 5, 7, 3), (2, 3, 7, 6)], "copper")
                for k in range(8):
                    x = mid - wide/2 + .04 + k*(wide-.08)/7
                    p.beam((x, 0, 4.785), (x, -1.25, 4.425), .045, "copper")
                p.tube([(mid-wide/2, -1.28, 4.35), (mid+wide/2, -1.28, 4.35)], .06, "copper", 10)
                for side in (-1,1):
                    p.beam((mid+side*w/2,0,3.75), (mid+side*w/2,-1.08,4.36), .06, "iron")
                    p.box((mid+side*w/2,-.03,4.1), (.1,.06,.9), "iron")
    p.at()
    # A sawn-off barrel with flowers stands by the corner.
    p.at(39.55, 132.5, -24)
    for i in range(22):
        a = i*tau/22
        p.beam((.4*cos(a), .4*sin(a), .02), (.5*cos(a), .5*sin(a), .74), .15, "wood")
    for h, w in ((.14,.5), (.58,.565)):
        p.tube([(0,0,h), (0,0,h+.05)], w, "iron", 30, caps=False)
    p.tube([(0,0,.6),(0,0,.68)], .47, "soil", 22)
    # The flue has a cleanout door, stays and bands to hold the hot brickwork together.
    p.at(22.53,126.68,-7.5)
    p.box((0,0,.32), (2.73,2.73,.64), "boards")
    p.tube([(0,0,z) for z in (.58, 1.22, 12.7, 13.19, 13.35)], [1.27, 1.08, .79, .95, .95], "brick", 24, caps=False)
    p.tube([(0,0,13.35),(0,0,12.86)], .78, "soot", 24)
    for z in (1.25, 3, 6.45, 10, 12.64, 13.35):
        r = 1.15-z*.025 if z < 13 else .99
        p.tube([(0,0,z-.061), (0,0,z+.061)], r, "iron", 24, caps=False)
    # The ring runs into the corner pier, so no arm points that way.
    p.swing_ring(11.9, 1.9, .81, 10, .86, [tau*(i/6+1/30) for i in range(6)])
    p.box((1.09,0,1.55), (.2,.91,1.33), "iron")
    p.box((1.21,0,1.55), (.08,.71,1.08), "soot")
    p.box((1.28,-.19,1.55), (.1,.08,.46), "brass")
    # The coal bunker is outside the stokehold, behind low planks and iron stanchions.
    p.at(25.4, 132.5, -24, rz=pi)
    for s in (-1,1):
        p.box((1.41*s,0,.44), (.09,1.29,.88), "iron")
        for i in range(4):
            p.box((0,s*.56,.12+i*.208), (2.87,.08,.18), "wood")
    for x in (-1.31, -.31, 1.29):
        p.box((x,-.63,.48), (.089,.082,.96), "iron")
    p.box((0,0,.59), (2.73,1.02,.38), "soot")
    for i in range(73):
        x, y = rng.uniform(-1.28,1.28), rng.uniform(-.41,.41)
        p.blob((x,y,.78+rng.uniform(.1,.34)*(1-abs(.71*x))), (.16,.135,.1), "soot" if i%4 else "iron", .45, 2., i, 3, 6, False)
    return p.build()


def mains():
    """One white main climbs from the lane to the garden outside the corner pier, and a branch heats the tubs."""
    p = Part("wash_steps_mains")
    kit.PALETTE.update(close_steel="#333339", wash_main="#d9d3c5")
    x, y = 29.6, 133.3
    stops = (-20.6, -15.2, -9.8, -4.4, 1, 6.4, 11.8, 17.2, 22.3)
    p.tube(rounded_path([(x,y,-24.05), (x,y,23.6), (31.41,y,23.6)], .9, 8), .41, "wash_main", 24)
    stone(p, x-.62, x+.62, y-.62, y+.62, -24, -23.72, "capital", .05)
    for z in stops:
        steam.flange(p, (x,y,z-.12), (x,y,z+.12), .47, pipe=.41, front=(-1,0,0))
    # Straps hold it to the pier, between the joints.
    for z in (-18, -7.2, 3.6, 14.4, 19.7):
        p.tube([(x,y,z-.09), (x,y,z+.09)], .44, "iron", 20)
        for s in (-1,1):
            p.box((30.3,y+s*.3,z), (1.1,.09,.16), "girder")
        p.box((30.77,y,z), (.08,.9,.5), "riveted")
    # A wide one climbs from the boilers past the corner pier. Its bend takes up the stretch when the steam comes on.
    ax, ay = 31.25, 123.95
    bx, by = 29.72, 125.5
    path = [(ax,ay,-7.55), (ax,ay,1), (bx,by,3.6), (bx,by,23.7), (31.3,by+1.1,23.7)]
    p.tube(rounded_path(path, 1.25, 9), .6, "wash_main", 28)
    stone(p, ax-.85, ax+.85, ay-.85, ay+.85, -7.5, -7.1, "capital", .06)
    for x_, y_, stops_ in ((ax, ay, (-6.6, -3.2, -.5)), (bx, by, (5.2, 9.2, 13.4, 17.6, 22))):
        for z in stops_:
            steam.flange(p, (x_,y_,z-.13), (x_,y_,z+.13), .68, pipe=.6, front=(-.4,-.9,0))
    for z in (7.2, 11.4, 15.5, 19.8):
        p.tube([(bx,by,z-.1), (bx,by,z+.1)], .635, "brass", 24)
        p.beam((bx+.3,by+.3,z), (31,126.1,z), .16, "girder")
        p.box((30.82,126.1,z), (.08,.5,.6), "riveted")
    # The one at the outer corner heats the drying rooms behind the stair, and turns in above the last balcony.
    cx, cy = 51.1, 113.85
    p.tube(rounded_path([(cx,cy,-24.05), (cx,cy,14.6), (cx,114.75,14.6)], .8, 8), .48, "wash_main", 26)
    steam.flange(p, (cx,114.5,14.6), (cx,114.68,14.6), .56)
    stone(p, cx-.7, cx+.7, cy-.7, cy+.7, -24, -23.6, "capital", .05)
    for z in (-19, -13.4, -7.8, -2.4, 3.4, 8.8, 13):
        steam.flange(p, (cx,cy,z-.12), (cx,cy,z+.12), .55, pipe=.48, front=(-.7,-.7,0))
    for z in (-16, -5, 1, 6, 11.2):
        p.tube([(cx,cy,z-.09), (cx,cy,z+.09)], .51, "brass", 22)
        for s in (-1,1):
            p.box((cx+s*.34,114.4,z), (.09,.75,.16), "girder")
        p.box((cx,114.67,z), (1,.08,.5), "riveted")
    p.tube([(x+.35,132.4,13.22), (x+.35,133,13.22)], .13, "steel", 12)
    p.tube(rounded_path([(x+.35,133,13.22), (x+.35,132.4,13.22), (32.5,132.4,13.22), (32.5,132.95,13.22)], .2), .085, "copper", 10)
    # The branch goes straight across to the pier, just above its foot, where someone on the paving reaches the wheel and reads the dial.
    p.at(x,y,-22.4,rz=-pi/2)
    steam.saddle(p, (0,0,0), (0,0,1), (0,1,0), .41, .13)
    p.tube([(0,.35,0), (0,1.2,0)], .13, "steel", 12)
    for a in (.55, 1.04):
        p.tube([(0,a,0), (0,a+.08,0)], .19, "brass", 12, smooth=False)
    p.box((0,1.17,0), (.62,.09,.62), "steel")
    steam.stop(p, .82, 0)
    p.tube(rounded_path([(-.38,0,0), (-.53,0,0), (-.53,0,.18)], .06, 4), .02, "brass", 8)
    p.tube([(-.39,0,0), (-.44,0,0)], .042, "brass", 6, smooth=False)
    steam.dial(p, (-.57,0,.33), .175, (-1,0,0), hand=3, back=.1)
    lit(p)
    return p.build()


MODELS["wash-steps-works"] = works
MODELS["wash-steps-mains"] = mains
