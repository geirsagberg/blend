"""The football court and the sitting deck above the workshops."""
from math import cos, sin, tau

from kit import Part


def touchline():
    p = Part("touchline")
    for x in (-11.4, 11.4):
        for y in (-15.6, 15.6):
            p.at(x, y, 0)
            p.tube([(0, 0, 0), (0, 0, 1.54)], .023, "ceramic", 7)
            p.tube([(0, 0, 0), (0, 0, .13)], [.114, .047], "steel", 8)
            v = [(0, 0, 1.52), (.2, -.09, 1.48), (.48, -.06, 1.4), (.2, -.11, 1.28), (0, 0, 1.21)]
            p.add(v, [(0, 1, 3, 4), (1, 2, 3), (4, 3, 1, 0), (3, 2, 1)], "awning")
    # The gate in the east fence is latched shut.
    p.at(12.74, -10.32, .01)
    for y in (-.81, .81):
        p.box((0, y, 1.03), (.074, .065, 2.06), "glaze")
    for z in (.11, 2):
        p.box((0, 0, z), (.074, 1.62, .075), "glaze")
    p.beam((0, -.8, .12), (0, .8, 2), .05, "glaze")
    p.box((-.054, .8, 1), (.08, .35, .083), "zinc")
    for z in (.35, 1.66):
        p.box((-.053, -.85, z), (.095, .28, .095), "zinc")
    # A patch of finer mesh, tied on with bright cord.
    p.at(12.8, -5.5, 1.04)
    for i in range(10):
        t = -.36 + i * .08
        p.box((0, t, 0), (.012, .012, .77), "zinc")
        p.box((0, 0, t), (.012, .77, .012), "zinc")
        if i % 3 == 0:
            for s in (-1, 1):
                p.box((0, t, .36 * s), (.12, .024, .12), "rope")
    # Bottles and two kit bags at the spare end of the bench.
    for i in range(3):
        p.at(12.22 - .08 * i, -8.36 + .14 * i, .48)
        p.tube([(0, 0, z) for z in (0, .18, .21, .24)], [.045, .045, .024, .024], "teal_cloth" if i else "orange", 9)
        p.tube([(0, 0, .24), (0, 0, .27)], .026, "cream", 8)
    for i in range(2):
        p.at(11.94, -6.97 + .74 * i, .02, rz=.32 - i * .48)
        p.tube([(0, t, .19) for t in (-.31, -.26, .26, .31)], [.13, .19, .19, .13], "awning" if i else "teal_cloth", 10)
        for s in (-1, 1):
            p.tube([(x, s * .15, z) for x, z in ((-.18, .12), (-.18, .29), (0, .47), (.18, .29), (.18, .12))], .021, "cream", 5)
    return p.build()


def shade():
    p = Part("shade")
    # A saddle of ochre canvas over the chess table.
    def point(u, v):
        return (u * 1.81, v * 2.46, 3.05 + .46 * u * v - .21 * (2 - u*u - v*v))

    for u in (-1, 1):
        for v in (-1, 1):
            x, y, z = point(u, v)
            p.tube([(x, y, 0), (x, y, z + .08)], .046, "steel", 8)
            p.box((x, y, .055), (.23, .23, .11), "zinc")
    verts = [point(i / 4 - 1, j / 4 - 1) for i in range(9) for j in range(9)]
    faces = [(k, k + 9, k + 10, k + 1) for k in range(72) if k % 9 < 8]
    p.add(verts, faces, "awning_gold", True)
    p.add(verts, [f[::-1] for f in faces], "awning_gold", True)
    for s in (-1, 1):
        p.tube([point(s, i / 4 - 1) for i in range(9)], .024, "cream", 6)
        p.tube([point(i / 4 - 1, s) for i in range(9)], .024, "cream", 6)
    p.tube([(0, 0, 0), (0, 0, .11), (0, 0, .16), (0, 0, .73)], [.32, .32, .104, .104], "steel")
    p.box((0, 0, .76), (.94, .94, .08), "wood")
    p.box((0, 0, .804), (.81, .81, .01), "cream")
    for i in range(8):
        for j in range(8):
            x, y = (i - 3.5) * .1, (j - 3.5) * .1
            if (i + j) % 2:
                p.box((x, y, .81), (.1, .1, .004), "glaze")
            if (i * 5 + j) % 4 == 0:
                h = .12 if i in (0, 7) else .075
                p.tube([(x, y, .812 + h * t) for t in (0, .21, .65, .88, 1)], [.033, .033, .013, .026, .015], "cream" if i < 4 else "ink", 7)
    for s in (-1, 1):
        p.box((0, s * .82, .23), (.32, .32, .46), "steel")
        p.box((0, s * .82, .46), (.47, .47, .07), "wood")
    return p.build()


def cycle():
    p = Part("cycle")
    for x in (-.53, .53):
        p.tube([(x + .33 * cos(i * tau / 24), 0, .35 + .33 * sin(i * tau / 24)) for i in range(25)], .025, "ink", 6)
        for i in range(8):
            p.beam((x, 0, .35), (x + .33 * cos(i * tau / 8), 0, .35 + .33 * sin(i * tau / 8)), .008, "zinc")
    for a, b in [((-.53, .35), (-.14, .86)), ((-.53, .35), (0, .31)), ((0, .31), (-.17, .93)), ((0, .31), (.4, .77)), ((-.14, .84), (.39, .8)), ((.53, .35), (.32, 1.02))]:
        p.beam((a[0], -.045, a[1]), (b[0], -.045, b[1]), .042, "livery")
    p.box((-.17, -.045, .95), (.25, .16, .062), "wood")
    p.box((.32, 0, 1.02), (.038, .6, .038), "zinc")
    p.tube([(0, -.101, .31), (0, .061, .31)], .096, "zinc", 12)
    p.beam((0, 0, .31), (.1, -.23, 0), .02, "steel")
    return p.build()


MODELS = {"touchline": touchline, "chess-shade": shade, "cycle": cycle}
