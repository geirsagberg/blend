"""Wash Steps in world metres. Y goes north (-Z in the game), Z is height above the sea datum."""
from math import atan2, cos, hypot, pi, sin, tau
from random import Random

import kit
from kit import Part, rounded_path
from places.baths import lantern, rivet, stone, wall

kit.PALETTE.update(boards="#7f7a72", terrace="#8f877b", collar="#c48a38", glazed="#b1aa9c", iron="#303437", felt="#35322f", soot="#26231f")
TURN = atan2(-9, 14.6)
SPAN = hypot(14.6, 9)
FRONT = (31.6, 126.5)
BACK = (46.2, 117.5)


def edge(d, out):
    return (31.6 + d * cos(TURN) + out * sin(TURN), 126.5 + d * sin(TURN) - out * cos(TURN))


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
        ring = [arc(t, h) for t, h in ((a+.002, 0), (b-.002, 0), (b-.002, thick), (a+.002, thick))]
        out = depth + (.18 if key else .09 + .008 * (i % 3))
        p.add([(x, y, z) for y in (-out, out) for x, z in ring],
              [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], "capital" if key else "coping")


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
            for depth, z, h in ((1.45, 8.9, 1.4), (2.25, 10, .8), (3.45, 10.8, .8), (5.4, 11.6, 1)):
                p.box((0, -depth / 2, z), (1.22, depth, h), "boards")
            p.beam((0, -.8, 8), (0, -5.15, 11.75), .46, "girder")
            p.box((0, -5, 11.94), (1.46, .92, .32), "riveted")
    for z, spring, rise in ((22.4, 18.2, 3.4), (12.1, 7.5, 3.6)):
        for a, b in ((31.6, 37.4), (37.4, 46.2)):
            arch(p.at((a + b) / 2, 140), b - a - 1.6, spring, rise, z, .5)
        for a, b in ((126.5, 133.3), (133.3, 140)):
            arch(p.at(31.6, (a + b) / 2, rz=pi/2), b - a - 1.6, spring, rise, z, .5)
        high = 3.6 if z > 20 else 5
        arch(p.at(*edge(SPAN / 2, 0), rz=TURN), SPAN - 1.92, z - high - 1.2, high, z, .6)
    # The power truss sits in a saddle suspended from two straps over the keystone.
    p.at(38.45, 122.25, rz=TURN)
    for x in (-.82, .82):
        p.box((x, -.44, 20.85), (.23, 1.32, 3.1), "girder")
        p.box((x, -1.1, 20.85), (.36, .12, 3.12), "riveted")
        rivet(p, [(x, -1.165, z) for z in (19.45, 19.74, 21.7, 22.17)], (0, -1, 0), .057)
    p.box((0, -.45, 19.24), (2.14, 1.68, .32), "steel")
    p.box((0, -.45, 19.05), (2.28, 1.78, .09), "riveted")
    # Flanged bearers return into the edge beam beside the stairs.
    p.at()
    for y in (127, 130.5, 133.3, 136.6, 139):
        h = .9 if y == 130.5 else .43
        p.box((39.475, y, 12.1 - h/2), (14.95, .175, h), "girder")
        p.box((39.475, y, 12.15 - h), (14.95, .5, .1), "girder")
        for x in (32.45, 36, 39.45, 43, 46.6):
            p.box((x, y, 12.1 - h/2), (.08, .44, h), "riveted")
    p.box((34.3, 130.5, 11.21), (2.8, .52, .085), "rail")
    for x in (32.4, 36, 39.45, 43, 46.65):
        p.box((x, 133.5, 11.92), (.3, 14, .36), "boards")
    p.at(*FRONT, rz=TURN)
    for x in (.45, 3.65, 7, 10.2, 13.5, SPAN - .45):
        p.box((x, -2.66, 11.87), (.28, 5.3, .46), "girder")
    p.box((SPAN / 2, -5.25, 11.8), (SPAN, .34, .6), "girder")
    p.box((SPAN / 2, -5.25, 11.52), (SPAN, .45, .1), "steel")
    return p.build()


MODELS = {"wash-steps-hall": hall}
