"""The football court and the sitting deck above the workshops."""
import random
from math import cos, sin, tau

from houses import bench_frame
from kit import Part
from mathutils import Vector
from train import lathe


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
    # Studded boots, tongues and crossed laces.
    for side in (-1, 1):
        p.at(12.02, -7.55 + side * .085, .01, rz=side * .14)
        for x in (-.1, .04, .1):
            for y in (-.033, .033):
                p.box((x, y, .012), (.018, .018, .024), "cream")
        p.blob((0, 0, .035), (.155, .056, .024), "ink", rings=4, sides=10)
        p.blob((0, 0, .064), (.15, .054, .04), "awning_gold", rings=6, sides=10)
        p.tube([(.075, 0, .06), (.083, 0, .135)], [.055, .046], "awning_gold", 10)
        p.tube([(.083, 0, .135), (.083, 0, .137)], .035, "ink", 10)
        for i in range(4):
            x = -.06 + i * .024
            p.beam((x, -.03, .097), (x + .016, .03, .098), .009, "cream")
    # Twelve pentagons around a leather ball.
    p.at(11.71, -5.73, .111)
    p.blob((0, 0, 0), (.11, .11, .11), "cream", rings=12, sides=20)
    for i in range(3):
        for a in (-1, 1):
            for b in (-1, 1):
                d = [0, a, 1.618 * b]
                n = Vector(d[i:] + d[:i]).normalized()
                u = n.orthogonal().normalized()
                v = n.cross(u)
                rim = [n * .106 + (cos(t * tau / 5) * u + sin(t * tau / 5) * v) * .036 for t in range(5)]
                p.add([n * .113, *rim], [(0, j + 1, (j + 1) % 5 + 1) for j in range(5)], "ink")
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


def lunch():
    p = Part("lunch")
    for x in (-.62, .62):
        for y in (-.31, .31):
            p.box((x, y, .36), (.07, .07, .72), "glaze")
        p.box((x, 0, .68), (.09, .81, .08), "glaze")
    for i in range(6):
        p.box((0, (i - 2.5) * .145, .75), (1.54, .14, .06), "wood")
    # A woven runner hangs over the ends.
    for x, w, mat in [(0, .33, "teal_cloth"), (-.18, .03, "cream"), (.18, .03, "cream")]:
        p.box((x, 0, .785), (w, .89, .01), mat)
        for side in (-1, 1):
            p.box((x, side * .44, .66), (w, .01, .25), mat)
    for side in (-1, 1):
        p.at(.39 * side, .17 * side, .78, rz=.4 * side)
        lathe(p, (0, 0, 0), (0, 0, 1), [(0, .09), (.01, .105), (.032, .145), (.034, .135), (.014, .1), (.014, 0)], "ceramic", 16)
        lathe(p, (.14, -.17, 0), (0, 0, 1), [(0, .036), (.11, .052), (.115, .047), (.09, .043)], "glaze", 12)
        p.tube([(.14, -.17, .09), (.14, -.17, .091)], .043, "ink", 12)
        p.tube([(.18, -.17, .09), (.215, -.17, .083), (.215, -.17, .042), (.18, -.17, .037)], .008, "glaze", 6)
        for i in range(3):
            p.blob((-.05 + i * .041, .021 * i, .022), (.018, .012, .009), "rope", rings=3, sides=6)
    p.at(0, .17, .79)
    lathe(p, (0, 0, 0), (0, 0, 1), [(0, .08), (.13, .175), (.135, .165), (.06, .112), (.06, 0)], "ceramic", 16)
    for i in range(5):
        p.blob((.1 * cos(i * tau / 5), .1 * sin(i * tau / 5), .127), (.052, .052, .05), "orange", rings=5, sides=8)
    p.at(-.07, -.17, .79)
    p.tube([(0, 0, h) for h in (0, .21, .26, .35)], [.06, .065, .024, .024], "glaze", 12)
    p.tube([(0, 0, .35), (0, 0, .37)], .027, "rope", 8)
    return p.build()


def sail_repair():
    p = Part("sail_repair")
    bench_frame(p)
    # One end of a sail still wound on the spindle. A batten weighs down the patch.
    p.tube([(-.65, -.44, 1.02), (-.65, .57, 1.02)], .041, "steel", 10)
    p.tube([(-.65, -.32, 1.02), (-.65, .51, 1.02)], .13, "awning_gold", 16)
    for i in range(5):
        y = -.24 + i * .166
        p.box((.02, y, .899), (1.37, .165, .017), "awning_gold")
        p.box((.02, y, .91), (1.37, .009, .006), "rope")
    p.box((.26, .06, .919), (.35, .31, .012), "cream")
    for i in range(8):
        p.box((.11 + .043 * i, -.09, .927), (.009, .035, .006), "ink")
    p.box((.54, .09, .94), (.058, .83, .058), "wood")
    for y in (.06, .31):
        p.tube([(.87, y, .89), (.87, y, 1.08)], .035, "wood", 8)
        p.tube([(.87, y, .91), (.87, y, 1.05)], .075, "rope", 12)
    return p.build()


def capstone(p, x0, x1, seed, mat="limestone", chips=(), lean=0.0, soft=.014):
    """A coping stone from x0 to x1 whose top edge is worn unevenly. `chips` says where along it, from -1 to 1, on which side and how far a piece is gone."""
    rng = random.Random(seed)
    n, half = 5, .25
    foot, rim, top = [], [], []
    for side in (-1, 1):
        for i in range(n + 1):
            k = i / n if side < 0 else 1 - i / n
            end = -1 if k == 0 else 1 if k == 1 else 0
            x = x0 + (x1 - x0) * k + (0 if end else rng.uniform(-.03, .03))
            gone = sum(d for at, s, d in chips if s == side and abs((k * 2 - 1) - at) < .21)
            back = soft * rng.uniform(.6, 1.5) + gone
            down = soft * rng.uniform(.5, 1.2) + gone * .55
            z = lean * (x - x0)
            foot.append((x, side * half, -.1 + z))
            rim.append((x - end * gone * .3, side * (half - gone * .35), -down + z))
            top.append((x - end * back, side * (half - back), z + rng.uniform(-.0015, .0015)))
    m = len(foot)
    faces = []
    for i in range(m):
        j = (i + 1) % m
        faces += [(i, j, m + j, m + i), (m + i, m + j, 2 * m + j, 2 * m + i)]
    faces += [tuple(range(2 * m, 3 * m)), tuple(reversed(range(m)))]
    p.add(foot + rim + top, faces, mat, False)


def coping(kind=""):
    """A meter of the coping on the low walls."""
    p = Part("coping")
    if kind == "chipped":
        capstone(p, -.495, .495, 3, chips=((1, -1, .07), (-.2, -1, .028), (-1, 1, .035)))
    elif kind == "cracked":
        # The two halves have settled apart, and one leans.
        capstone(p, -.495, .118, 5, chips=((1, -1, .03),))
        capstone(p, .13, .495, 6, chips=((-1, 1, .035),), lean=-.022)
    elif kind == "worn":
        capstone(p, -.49, .495, 7, soft=.026, chips=((.6, 1, .03),))
    elif kind == "cast":
        capstone(p, -.49, .49, 8, mat="concrete", soft=.007)
    else:
        capstone(p, -.495, .495, 4)
    return p.build()


def planter_rim():
    p = Part("planter_rim")
    for s in (-1, 1):
        for i in range(2):
            p.stone((i * .9 - .45, s * 2.41, -.05), (.444, .09, .05), "limestone", seed=i+s, cuts=2, worn=.08)
        for i in range(6):
            y = (i - 2.5) * 4.64 / 6
            p.stone((s * .81, y, -.05), (.09, .381, .05), "limestone", seed=i*s, cuts=i % 3, worn=.07)
    return p.build()


MODELS = {"terrace-coping": coping, **{f"terrace-coping-{kind}": (lambda kind=kind: coping(kind)) for kind in ("chipped", "cracked", "worn", "cast")}, "planter-rim": planter_rim, "touchline": touchline, "chess-shade": shade, "cycle": cycle, "terrace-lunch": lunch, "sail-repair": sail_repair}
